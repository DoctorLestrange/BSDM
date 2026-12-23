# Module 7: Server-Side Attacks — SSRF, Files, Path Traversal, Deserialization & Logic Flaws

When server-side flaws hit, the blast radius jumps from a single user browser straight to **internal networks, cloud IAM credentials, source code, and remote code execution**.

---

## 7.1 Server-Side Request Forgery (SSRF — Now OWASP A01:2025)

Any feature where the server fetches a URL, renders HTML/PDF, checks a webhook, parses an SVG/XML, imports an avatar, or connects to a user-specified host is a prime SSRF surface.

### Testing Progression
1. **External callback (Blind SSRF):** Point the parameter at your **Burp Collaborator** domain `[Pro Only]` (or `interactsh`). Confirm DNS/HTTP hit and record the source IP + `User-Agent` (e.g., `HeadlessChrome`, `curl`, `Java`, `python-requests`).
2. **Loopback probe:** Test `http://127.0.0.1:80`, `http://localhost/admin`, `http://127.0.0.1:8080`.
3. **Cloud Metadata Endpoints** *(always stop at minimal non-sensitive verification like instance metadata keys — never steal real IAM credentials in production!)*:
   - **AWS IMDSv1:** `http://169.254.169.254/latest/meta-data/` *(IMDSv2 requires a `PUT` token with `X-aws-ec2-metadata-token-ttl-seconds: 21600`, which blocks simple GET SSRF unless CRLF/header control exists!)*
   - **GCP:** `http://metadata.google.internal/computeMetadata/v1/` *(requires header `Metadata-Flavor: Google`)*
   - **Azure:** `http://169.254.169.254/metadata/instance?api-version=2021-02-01` *(requires header `Metadata: true`)*
   - **Internal Kubernetes / Consul / Redis:** `10.x.x.x`, `172.16.x.x`, `192.168.x.x`, `http://127.0.0.1:6379`

### Advanced SSRF Filter Bypasses

| Filter Strategy | Bypass Technique |
| :--- | :--- |
| **Blocks `127.0.0.1` string** | Decimal `http://2130706433/`, Hex `http://0x7f000001/`, Octal `http://0177.0.0.1/`, Shortened `http://127.1/`, IPv6 `http://[::1]/`, `http://[::ffff:127.0.0.1]/`, or `http://127.0.0.1.nip.io/` |
| **Allowlist checks `target.com` substring** | `http://target.com@127.0.0.1/`, `http://127.0.0.1#target.com`, `http://target.com.attacker.test/`, backslash confusion `http://127.0.0.1\@target.com/` |
| **Blocks internal IPs via initial DNS resolve** | **HTTP 302 Redirect Chaining:** point to your server returning `302 Location: http://127.0.0.1/admin` (if validator only checks first URL!). **DNS Rebinding:** domain resolves first to public IP, then TTL=0 flips to `127.0.0.1` |
| **Blocks `http://` only or allows custom schemes** | `file:///etc/hostname`, `dict://127.0.0.1:6379/info`, `gopher://127.0.0.1:6379/...` (raw TCP smuggling to Redis/Memcached/SMTP!) |
| **Double URL decoding bug** | `127.0.0.1` → `%31%32%37%2e%30%2e%30%2e%31` or `%25%33%31...` |
| **PDF Renderer (wkhtmltopdf / Headless Chrome)** | Inject `<iframe src="http://169.254.169.254/latest/meta-data/"></iframe>` or `<script>` inside HTML invoice/resume fields! |

---

## 7.2 Insecure File Upload

File upload vulnerabilities span **Stored XSS, XXE, SSRF, Path Traversal (ZIP Slip), DoS, and Remote Code Execution (RCE)**.

### Complete Upload Bypass Playbook (Repeater)
1. **Extension Blacklist Bypasses:**
   - Alternate PHP/exec extensions: `.phtml`, `.php5`, `.php7`, `.phar`, `.pht`, `.shtml`, `.jsp`, `.jspx`, `.asp`, `.aspx`, `.ashx`
   - Case tricks: `.pHp`, `.PhP`
   - Double extensions / trailing chars: `shell.php.jpg`, `shell.php%00.jpg` (legacy), `shell.php.`, `shell.php ` (Windows strips trailing dots/spaces!)
   - Server config override: Upload **`.htaccess`** containing `AddType application/x-httpd-php .abc` (Apache) or `web.config` (IIS), then upload harmless `poc.abc`!
2. **MIME-Type Spoofing:** Change `Content-Type: application/x-php` → `Content-Type: image/jpeg` or `image/png`.
3. **Magic-Byte Polyglot:** Prepend valid image header bytes (`GIF89a;` for GIF, or valid PNG header) before your harmless proof-of-concept marker/script!
4. **Filename Path Traversal:** Set `filename="../../../var/www/html/test.txt"` or `filename="..\\..\\test.txt"` (writes outside the non-executable `/uploads` directory!).
5. **SVG Upload → Stored XSS & XXE:**
   ```xml
   <svg xmlns="http://www.w3.org/2000/svg" onload="alert(document.domain)"></svg>
   ```
   *(Only executes XSS if served inline with `image/svg+xml` rather than `Content-Disposition: attachment` or `X-Content-Type-Options: nosniff` on a separate sandbox domain!)*
6. **ZIP Slip (Archive Extraction):** Craft an archive containing an entry named `../../../../tmp/poc.txt`. When extracted without canonical path checks, it overwrites arbitrary paths.
7. **ImageMagick / FFmpeg / ExifTool Metadata:** Check library versions if images are resized/converted server-side (historic ImageTragick/ExifTool RCE & SSRF via MVG/MSL files).

---

## 7.3 Path Traversal & Local File Inclusion (LFI)

Whenever you see `?file=invoice.pdf`, `?template=dark`, `?lang=en`, or `/assets?path=logo.png`:

### Bypass Sequence
1. Basic: `../../../etc/hostname` (Linux) or `..\..\..\windows\win.ini` (Windows)
2. Absolute path override (when `../` is blocked): `/etc/hostname`
3. Non-recursive stripping bypass: `....//....//....//etc/hostname` or `..././..././etc/hostname`
4. Encoding bypasses:
   - URL-encoded: `%2e%2e%2f%2e%2e%2fetc%2fhostname`
   - Double-encoded: `%252e%252e%252fetc%252fhostname`
   - Overlong UTF-8 (legacy servers): `%c0%af`, `%e0%80%af`
5. Bypassing mandatory suffix (`.png`): legacy null byte `%00.png` (rare on modern runtimes, still worth a quick check on old C/PHP binaries).
6. **PHP Wrappers (LFI → Source Code Read):** `php://filter/convert.base64-encode/resource=index.php` — reads raw backend PHP code without executing it!

---

## 7.4 Insecure Deserialization (OWASP A08:2025)

How to spot serialized objects in cookies, hidden form inputs, API fields, or cache headers:

| Runtime | Classic Signature in Burp | Encoding Hint |
| :--- | :--- | :--- |
| **Java** | `rO0AB` (Base64) or `ac ed 00 05` (Hex) | Raw binary / Base64 / URL-encoded / Gzip (`H4sIA`) |
| **PHP** | `O:4:"User":2:{s:4:"name";s:3:"bob";s:7:"isAdmin";b:0;}` | Plaintext or Base64 |
| **.NET (BinaryFormatter / ViewState)** | `AAEAAAD/////` or `__VIEWSTATE` starting with `/wEP` | Base64 (check if MAC validation disabled!) |
| **Python Pickle** | `gASV...` (Base64 protocol 3+) or `cos\nsystem` | Base64 |
| **Node.js (`node-serialize`)** | `{"rce":"_$$ND_FUNC$$_function (){...}()"}` | JSON |

**Safe Testing Strategy:**
- For **PHP/logic objects**, mutate simple fields like `s:7:"isAdmin";b:0;` → `b:1;` and update string length counts (`s:5:"admin"`).
- For **Java/.NET/Python**, *never* fire destructive RCE gadgets against production! Use harmless **DNS/Collaborator lookup** gadgets (e.g., `URLDNS` in Java) to safely prove insecure deserialization.

---

## 7.5 Business Logic Flaws & Insecure Design (OWASP A06:2025)

Scanners have **zero** business logic awareness. Professionals make careers out of these bugs:

- **Price / Quantity / Discount Tampering:** Send `"price": 0.01`, `"quantity": -5` (can negate another expensive item's total!), `"discount": 100`.
- **Floating-Point & Currency Rounding:** Buy fractional units (`0.0001` shares/crypto) or transfer `0.004` repeatedly where rounding favors the attacker.
- **Coupon & Referral Abuse:** Apply same coupon twice, chain incompatible promos, invite yourself with `+alias` email tricks (`alex+1@gmail.com`).
- **Workflow Skipping / State-Machine Desync:** Capture the final `POST /checkout/confirm` request from a valid $1 test order, start a $500 cart, and replay the confirm request skipping payment!
- **Trusting Client-Side Calculations:** Hidden form fields containing `tax`, `shipping`, `total`, `currency` (`USD` → `JPY` where 100 JPY ≈ $0.65!), or `subscription_tier`.
- **Excessive Trust in Email Verification:** Register `victim@company.com` when signup skips verification, or swap email during pending verification to match an SSO domain.

---

## Practical Labs

### Lab 7.1: Bypassing an SSRF Denylist via Decimal IP & Redirect
- **Environment:** PortSwigger Academy — SSRF with blacklist-based input filter.
- **Steps:**
  1. Intercept a stock-check request referencing an internal URL parameter (`stockApi=...`).
  2. Test `http://127.0.0.1/admin` (confirm blocked).
  3. Test `http://127.1/admin`, `http://2130706433/admin`, and double-encode `admin` → `%2561dmin`.
  4. Verify `200 OK` returns the internal admin panel inside the lab.

### Lab 7.2: Polyglot File Upload + `.htaccess` Execution Control
- **Environment:** PortSwigger Academy — Web shell upload via Content-Type / `.htaccess` bypass.
- **Steps:**
  1. Intercept `POST /my-account/avatar`, send to Repeater.
  2. Test changing `Content-Type` to `image/jpeg` with a harmless filename `.php` or uploading `.htaccess` mapping a custom extension to PHP.
  3. Confirm behavior by requesting the uploaded file path in Repeater and verifying server interpretation.

### Lab 7.3: Multi-Step Checkout Price / Workflow Flaw
- **Environment:** PortSwigger Academy — Business logic labs.
- **Steps:**
  1. Walk through a full purchase of a cheap item with Intercept **off**.
  2. Inspect every request in **HTTP History**, send the `add-to-cart`, `apply-coupon`, and `checkout` steps to a **Repeater Tab Group**.
  3. Test negative quantities (`quantity=-2`), tampered prices, and skipping the payment step entirely. Document the server's exact invariant violation.

---

## 7.6 Deep Defense Analysis: Why SSRF & File Upload Fixes Often Fail

### SSRF Remediation Pitfalls (What to Check During Retests!)
When an engineering team patches an SSRF finding, they frequently make one of four mistakes:
1. **Validating the URL string with a regex instead of parsing it** (`!url.includes('127.0.0.1')` misses decimal, hex, octal, IPv6, DNS aliases, and redirects).
2. **Checking DNS *once* before calling `fetch()`** (vulnerable to **TOCTOU DNS rebinding** and HTTP `301`/`302`/`307`/`308` redirects to internal IPs!).
3. **Allowing private IPv4 ranges (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.169.254/32`) while forgetting IPv6** (`::1`, `fc00::/7`, `fe80::/10`, and IPv4-mapped `::ffff:169.254.169.254`).
4. **Skipping Cloud Metadata hardening:** On AWS EC2, migrating from **IMDSv1 → IMDSv2** with `http-put-response-hop-limit=1` blocks almost all SSRF metadata exposure in containers and proxies!

### Safe File Upload Storage Architecture (What "Good" Looks Like)
- Serve user-uploaded files from a **completely separate cookieless domain** (e.g., `usercontent.target-cdn.net`) — prevents Stored XSS / SVG XSS from stealing session cookies or calling app APIs under the same origin!
- Rename files server-side to random **UUIDv4 + validated allowlisted extension** (never trust `filename` from `Content-Disposition`!).
- Always inspect **magic bytes** *and* re-encode images (stripping metadata/EXIF/polyglot payloads).
- Send **`Content-Disposition: attachment`** and **`X-Content-Type-Options: nosniff`** for untrusted document types (PDF/HTML/SVG/XML).
- Enforce maximum upload size, uncompressed archive size, and entry count (mitigating **ZIP bombs** and **ZIP Slip**).

---

## 7.7 Expanded Business Logic Threat Matrix (Where Real Bounties Hide)

Walk through these **10 non-scanner questions** on every SaaS, fintech, e-commerce, and marketplace application:

| # | Business Invariant Question | How to Verify Safely in Burp Repeater |
| :--- | :--- | :--- |
| 1 | Can a numeric quantity, transfer amount, or tip be `0`, negative, or fractional (`0.0001`)? | Test on your own test cart/wallet in Repeater; check total & balance updates |
| 2 | Does changing currency (`USD` → `JPY`/`EUR`) recompute price server-side? | Swap currency field while keeping item price constant |
| 3 | Can an expired/revoked invite link or magic link still be redeemed? | Capture invite URL, revoke in UI, replay in Repeater |
| 4 | Does removing a team member immediately block their open API calls / downloads? | Keep Member B's session in Repeater; remove Member B from Admin UI; replay |
| 5 | Can a free-tier user trigger paid/enterprise features by calling the API directly? | Compare Starter vs Pro plan API traffic in HTTP History |
| 6 | Can step 3 of a multi-step wizard be called *before* step 2 (approval/MFA/payment)? | Save Step 3 request in Repeater and replay inside a brand-new flow |
| 7 | Does editing an email/phone after KYC/verification reset the `verified: true` flag? | Inspect profile JSON before and after email change |
| 8 | Can the same user accept their own referral bonus via `+alias` or casing variants? | Test `you+test@domain.test` on staging/own lab |
| 9 | Are discount/tax/shipping totals recalculated cleanly if cart items change right before checkout? | Open two Repeater tabs: modify cart + confirm order |
| 10 | Do bulk endpoints (`POST /bulk-delete`, `POST /batch-export`) validate ownership on **every** ID, not just `ids[0]`? | Submit `[ownId, otherTestUserId]` inside array payload |

### Lab 7.4: Bulk-Endpoint Authorization & Path Traversal Retest Drill
- **Your Mission:** Verify per-item ownership on batch APIs and confirm canonicalized file-path checks.
- **Steps:**
  1. On a local lab (or Juice Shop / crAPI), inspect any endpoint accepting an array of IDs (`{"ids":[1,2]}`) or filename (`?file=`).
  2. Test mixing one authorized ID and one unauthorized test-account ID inside the same array — verify whether the server rejects the whole request or leaks partial records.
  3. On a file-download lab, test `../`, `....//`, URL-encoded `%2e%2e%2f`, and absolute path `/etc/hostname` while recording exact error messages and lengths in **Organizer**.

---

## 7.8 Teacher's Corner: Thinking Like the Server Behind the Curtain

Up until now you mostly thought about **users** and **browsers**. Module 7 asks you to step *behind the reception desk* and imagine how the server talks to **other machines, disk files, and money**.

### Easy Analogies for Every Server-Side Bug
- **SSRF (Server-Side Request Forgery):** Imagine calling the receptionist inside a locked building and saying, *"Hey, could you walk into the back server room, read the sticky note on cabinet `169.254.169.254`, and read it back to me over the phone?"* The receptionist is **allowed** inside that room even though you aren't!
- **Path Traversal:** Asking the librarian for a book named `../../../etc/hostname`. Instead of staying inside the `/public-books/` shelf, the librarian blindly walks out the back door into the private filing room.
- **Insecure File Upload:** Accepting a "photo" from a stranger and placing it right on the stage where the server *executes* scripts — instead of locking it inside a plain photo album on a separate static domain.
- **Insecure Deserialization:** Handing a chef a sealed box of "frozen leftovers" (`rO0AB...` or PHP `O:...`) that automatically runs recipes on arrival without checking who packed the box!
- **Business Logic Flaws:** A vending machine that accepts `-2` sodas and *hands you two dollars back*. No fancy exploit syntax needed — just asking *"Wait, did the programmer remember to forbid negative numbers?"*

### One Accuracy Check Students Love
- **AWS IMDSv1 vs IMDSv2:** Older tutorials tell you *"Just fetch `169.254.169.254/latest/meta-data/` and win instant AWS keys!"* On modern EC2 instances configured with **IMDSv2 (now default in many templates)**, a simple `GET` request fails with `401 Unauthorized` because IMDSv2 requires first sending a `PUT` request with a custom header (`X-aws-ec2-metadata-token-ttl-seconds`). Always verify whether IMDSv2 is enforced rather than assuming a blind SSRF equals instant cloud compromise!
- **SVG XSS nuance:** Uploading an SVG containing `<script>` or `onload=` is **not** automatically exploitable if the app downloads it as `Content-Disposition: attachment`, converts it to PNG/WebP server-side, or serves it from a separate cookieless CDN domain. Check the *actual response headers* in Repeater before reporting!

---

## 7.9 Side-by-Side Code: SSRF & Negative-Quantity Business Logic

```js
// 1. SSRF ON WEBHOOK / PREVIEW FETCHER (Node)
// VULNERABLE: checks string prefix once, follows 302 redirects into internal IPs!
const res = await fetch(req.body.url);
// FIXED: enforce https:, resolve DNS + block private/loopback/link-local/metadata IPs
// at socket-connect time, AND disable automatic redirect following (`redirect: 'error'`).

// 2. BUSINESS LOGIC: NEGATIVE QUANTITY REFUND (Express + SQL)
// VULNERABLE: blindly multiplies price * qty without validating positive integer qty
const total = product.priceCents * req.body.quantity;
await wallet.charge(req.user.id, total); // quantity = -5 CREDITS the wallet!
// FIXED: strict server-side schema validation + positive integer bounds + server price lookup
const qty = Number(req.body.quantity);
if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
  return res.status(400).json({ error: 'Quantity must be between 1 and 50' });
}
const total = product.priceCents * qty;
```

---

## 7.10 Blind SSRF Deep Dive

In **regular (in-band) SSRF**, the server fetches your URL and hands the response body right back to you — like an image fetcher that returns raw bytes or error text. In **Blind SSRF**, the server *does* make the outbound request you asked for, **yet never shows you what came back**.

### Where Blind SSRF Loves to Hide
- **Webhook & callback URLs** (`POST /api/webhooks/test`)
- **HTTP headers** logged by analytics or link-preview engines (`Referer`, `X-Forwarded-Host`, `User-Agent`)
- **Email/PDF/export generators** that silently fetch remote stylesheets, fonts, or avatars
- **Health checks & "Import from URL"** features that only reply `{"status":"queued"}`

### Step-by-Step Verification Workflow
1. **Plant unique OAST markers:** Generate a **Burp Collaborator** domain `[Pro Only]` (or `interactsh` URL) and give *each* injection point a distinct label:
   - `Referer: https://ref-header.YOUR-COLLAB/`
   - `{"webhookUrl": "https://wh-01.YOUR-COLLAB/"}`
2. **Wait and inspect the hit:** Background workers and PDF queues often take **5–60 seconds** to fire! When a hit arrives, inspect:
   - **DNS vs HTTP:** Only a DNS query means egress HTTP may be firewalled (or only DNS resolution happened). An HTTP request proves the server actually connected!
   - **Source IP:** Confirms whether the request came from the target's cloud infrastructure (and not your own browser or a security scanner!).
   - **`User-Agent` & Headers:** Often reveals the exact library (`python-requests`, `Go-http-client`, `HeadlessChrome`, `Apache-HttpClient`) — super valuable for knowing which redirect or parser behaviors apply.
3. **Optional timing check (Community Edition friendly):** Compare response times when pointing at a fast public host vs an unreachable IP or closed internal port (stay strictly non-disruptive — *never* sweep internal subnets!).

### Turning a "Just a DNS Ping" Into Real Impact (Safely!)
By itself, *"the server made a GET request to my Collaborator domain"* is often triaged as **Low / Informational** unless you prove meaningful internal impact **without** harming production:
- **Check redirect behavior:** Host a tiny endpoint returning `302 Location: https://redirect-check.YOUR-COLLAB/` — confirms the fetcher follows redirects.
- **Check protocol & port restrictions:** Note whether non-standard ports work (e.g., `http://portcheck.YOUR-COLLAB:8080/`).
- **Identify known downstream software:** In *authorized labs* or clearly scoped engagements, Blind SSRF can sometimes chain into unauthenticated internal endpoints (like triggering a known GET-based health/action endpoint) or **Shellshock/RCE/PDF rendering** flaws.
- **Stop responsibly on live targets:** Never scan internal port ranges (`10.0.0.0/8`), never touch production cloud metadata IAM credentials, and clearly document whether the finding is standalone Blind SSRF or confirmed internal reachability.

### How Developers Fix Blind SSRF
Enforce the exact same defenses as regular SSRF: **allowlist** approved destination domains, resolve DNS right before connecting and block private/loopback/link-local/metadata IP ranges (`127.0.0.0/8`, `10.0.0.0/8`, `169.254.169.254`, `::1`), **disable HTTP redirects** (or re-validate every hop!), and isolate outbound fetchers inside a restricted egress network/proxy.

---

## Go Do This Before Moving On

Go hunt server-side flaws inside safe labs before ever trying them on live bounties:
1. **Solve 3 SSRF labs, 2 File Upload labs, and 2 Path Traversal labs** on **[PortSwigger Web Security Academy](https://portswigger.net/web-security/alllabs)**. Pay close attention to response headers (`Content-Type`, `Content-Disposition`) on every upload!
2. **Solve 3 Business Logic labs** — force yourself to *read* the checkout flow slowly in **Proxy History** like a skeptic trying to break a store register with `-1`, `$0`, or skipped steps.
3. **Practice one real patch:** Take one vulnerable file-upload or negative-quantity handler in your own local script, fix it, and re-run your exact Repeater attack to watch it fail cleanly with `400`/`403`.


