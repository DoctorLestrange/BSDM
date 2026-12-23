# Module 8: Modern Protocols, APIs & Elite Attacks

This module covers the advanced, high-bounty attack classes that distinguish senior penetration testers and top bug bounty hunters: **GraphQL, WebSockets, HTTP Request Smuggling, Single-Packet Race Conditions, Web Cache Poisoning/Deception, Server-Side Prototype Pollution, and the remaining OWASP Top 10:2025 categories (A02, A03, A04, A09, A10)**.

---

## 8.1 REST & GraphQL API Security (OWASP API Top 10 Aligned)

### GraphQL Testing Playbook
Send a POST to `/graphql`, `/api/graphql`, `/v1/graphql`, or `/query` using `InQL` (BApp Store) or raw Repeater:

1. **Introspection Check:**
   ```json
   {"query":"{ __schema { types { name fields { name args { name type { name } } } } } }"}
   ```
   *(If blocked, look for **field suggestions** — send `{"query":"{ use }"}` and read `"Did you mean user, users?"`! Also test GET requests, WebSockets, or `\n`/`#` comments before `__schema` to bypass naive regex blockers.)*
2. **Aliased Query Brute-Force (Rate-Limit Bypass!):**
   Instead of sending 100 HTTP requests to verify a 2FA code or password, pack 100 aliases into **one HTTP request**:
   ```graphql
   mutation {
     a1: verifyOtp(code: "0001") { ok token }
     a2: verifyOtp(code: "0002") { ok token }
     a3: verifyOtp(code: "0003") { ok token }
   }
   ```
3. **Query Batching:** Send a JSON array `[{"query":"..."},{"query":"..."}]` to bypass per-request rate limits.
4. **BOLA / BFLA in Mutations & Nested Resolvers:** Many teams lock down `user(id: 2)` at the root resolver but forget authorization on nested edges (`org { members { invoices { pdfUrl } } }`)!
5. **Injection via Arguments:** GraphQL typing does *not* stop SQLi, NoSQLi, SSRF, or Command Injection inside `String` arguments (`filter`, `sortBy`, `search`).
6. **Circular / Deeply Nested Queries (DoS Indicator):** Do *not* crash production — simply report missing depth/cost limits safely with a tiny 5-level test demonstrating unthrottled expansion.

---

## 8.2 WebSockets Security

1. **Cross-Site WebSocket Hijacking (CSWSH):** Replay the `GET /ws` Upgrade handshake in Repeater with `Origin: https://evil.example`. If the server still returns `101 Switching Protocols` and relies *only* on ambient cookies (no CSRF token in handshake or first frame), any site can open a live WebSocket as the victim!
2. **Message-Level Attacks:** In **Proxy → WebSockets history**, send JSON frames to Repeater. Test every vulnerability class you know: XSS in chat messages, IDOR (`{"channelId": 999}`), SQLi in live search, privilege escalation (`{"action":"delete","role":"admin"}`).
3. **Encoding/Automation:** Remember **Match and Replace** in Burp natively supports WebSocket rules!

---

## 8.3 HTTP Request Smuggling (CL.TE, TE.CL, TE.TE, H2.CL, H2.TE)

When a **front-end** proxy/CDN and a **back-end** origin disagree on where one HTTP request ends and the next begins, an attacker can prepend arbitrary bytes onto the *next user's request* — stealing cookies/auth headers, poisoning caches, bypassing WAFs, or reaching internal `/admin` endpoints.

> **Safety warning:** Never blindly launch destructive smuggling attacks on live production! Use **safe timing-based detection probes** targeting only your own connection or dedicated lab environments.

### Core HTTP/1.1 Desync Types
- **CL.TE:** Front-end uses **`Content-Length`**, Back-end uses **`Transfer-Encoding`**.
- **TE.CL:** Front-end uses **`Transfer-Encoding`**, Back-end uses **`Content-Length`**.
- **TE.TE:** Both support `Transfer-Encoding`, but one can be tricked into ignoring it via obfuscation:
  - `Transfer-Encoding: xchunked`
  - `Transfer-Encoding : chunked` (space before colon)
  - `Transfer-Encoding: chunked` + `Transfer-Encoding: x` (duplicate)
  - Leading tab or space: ` Transfer-Encoding: chunked`
  - Wrapped line / vertical tab `\x0b`

### Safe Timing Detection in Burp Repeater
1. **Disable** `Update Content-Length` in Repeater's request editor hamburger menu!
2. Switch **Inspector → Protocol** to **HTTP/1.1**.
3. **CL.TE Timing Probe** (expects a timeout/hang if vulnerable because back-end waits for the missing `0\r\n\r\n` terminator):
   ```http
   POST / HTTP/1.1
   Host: lab.example.test
   Transfer-Encoding: chunked
   Content-Length: 4

   1
   A
   X
   ```
   *(Byte-by-byte math: `1\r\nA\r\nX` is 7 bytes, so `Content-Length: 4` tells the front-end to forward only **`1\r\nA`** — `1`(1), `\r`(2), `\n`(3), `A`(4). The back-end reads chunk size `1`, chunk data `A`, and then hangs waiting for the trailing `\r\n` and `0\r\n\r\n` terminator!)*
4. **TE.CL Timing Probe** (back-end reads `Content-Length: 6`, sees incomplete body when front-end stops at `0\r\n\r\n`):
   ```http
   POST / HTTP/1.1
   Host: lab.example.test
   Transfer-Encoding: chunked
   Content-Length: 6

   0

   X
   ```
   *(Byte-by-byte math: `0\r\n\r\n` is 5 bytes. A chunked front-end stops right after `0\r\n\r\n` and drops/excludes `X`, leaving the back-end waiting for the 6th byte promised by `Content-Length: 6`!)*

### HTTP/2 Request Smuggling (H2.CL & H2.TE)
Even though HTTP/2 framing avoids `Content-Length` ambiguity natively, front-ends that **downgrade H2 → H1.1** are frequently vulnerable:
- **H2.TE:** Send an HTTP/2 request containing an explicit `transfer-encoding: chunked` header via Repeater's **Inspector**!
- **HTTP/2 CRLF Header Injection:** Add a header name/value in Inspector containing `\r\n` (`Shift+Enter` inside Inspector value box) to inject extra HTTP/1.1 headers or a smuggled request body directly after downgrade!
- **Request Tunnelling / Client-Side Desync (CSD):** Even single-connection keep-alive mismatches between browser and server let attackers poison the victim's own browser socket.

---

## 8.4 Race Conditions & Burp's Single-Packet Attack

Race conditions happen when multiple concurrent requests read shared state *before* either finishes writing (Time-of-Check to Time-of-Use / TOCTOU). Classic targets:
- Single-use coupon codes, gift cards, and referral bonuses (**limit-overrun**)
- Balance withdrawals & transfers
- Invite limits, free-trial activations, voting/liking counters
- Password-reset / OTP verification lockouts
- Multi-endpoint races (e.g., adding an expensive item to cart *while* checkout completes payment for a cheap item!)

### Executing a Single-Packet Attack in Burp Repeater (Zero AI, Works on Community & Pro!)
1. Capture the target `POST` request (e.g., `POST /cart/coupon`).
2. Confirm in **Inspector → Request attributes → Protocol** that the server supports **HTTP/2**.
3. Duplicate the Repeater tab **15–20 times** (`Right-click tab → Duplicate`).
4. Group all duplicates: `Right-click → Add tab to group → Create tab group` (name it `Race`).
5. Click the dropdown arrow beside **Send** and choose **`Send group in parallel (single-packet attack)`**.
6. Burp withholds the final byte of all 20 HTTP/2 streams, then flushes them inside **one single TCP packet** — collapsing 200 ms of internet jitter into **<1 ms arrival variance**!
7. **Warm-up Tip:** If the first attempt lands slightly staggered (cold database pool or TLS ticket), send a harmless `GET /` right before the group or include 1 warm-up tab inside the group.

---

## 8.5 Web Cache Poisoning & Web Cache Deception

### Web Cache Poisoning (Attacking Other Users)
CDNs and reverse-proxy caches (Varnish, Cloudflare, Akamai, Fastly) identify cached objects using a **cache key** (usually path + `Host` + selected query params). Everything *excluded* from the key is **unkeyed**.

**Testing Workflow (Use a Cache-Buster!):**
Always append a unique query parameter like `?cb=1234` while testing so you **never poison real users**.
1. Check response headers for cache hits: `X-Cache: HIT`, `CF-Cache-Status: HIT`, `Age: 42`, `Cache-Control: public, max-age=3600`.
2. Probe **unkeyed headers** (manually or via **Param Miner → Guess headers**):
   - `X-Forwarded-Host: canary.example`
   - `X-Forwarded-Scheme: nothttps` (triggers forced HTTP redirect poisoning loop!)
   - `X-Original-URL: /admin`
   - `X-Host`, `X-Forwarded-Server`, `Origin`, `Accept-Language`
3. If `canary.example` reflects inside the HTML/script URL *and* persists on a second request **without** the header (same `?cb=1234`), you proved **unkeyed reflection → cache poisoning**!
4. Also test **Fat GET** (body params accepted on a `GET` request) and **Parameter Cloaking** (`?utm_content=a;callback=evil` where cache strips `utm_content` but Rails/Express splits on `;`!).

### Web Cache Deception (Stealing Victim Private Data)
Trick an authenticated victim into visiting a URL that contains sensitive dynamic data *plus* a static-looking suffix:
- `https://target.test/api/profile/nonexistent.css`
- `https://target.test/my-account;x.js` (delimiter discrepancy!)
- `https://target.test/my-account%2f..%2fstatic/x.css` (normalization discrepancy!)

If the origin server ignores `/nonexistent.css` and returns the victim's private JSON/HTML, while the CDN sees `.css` and **caches it publicly**, any unauthenticated attacker requesting that exact URL reads the victim's cached profile!

---

## 8.6 Server-Side Prototype Pollution (Node.js)

Unlike client-side pollution, **server-side** pollution corrupts the running Node.js backend process (`Object.prototype`) — often leading to auth bypass (`isAdmin: true`) or RCE via `child_process` gadget options (`env`/`shell`).

### Safe Non-Destructive Detection Oracles
Never pollute keys that break production (`toString`, `valueOf`, `status=500` on global routes). Prefer harmless **behavioral oracles** on a copy/staging target:
- **JSON Spaces override (Express):** Send `{"__proto__":{"json spaces":10}}`, then send a clean `GET` JSON response. If output suddenly becomes pretty-printed with 10-space indentation → **confirmed!**
- **Status code override:** Send `{"__proto__":{"status":418}}` and trigger a harmless validation error. Watch for HTTP `418`!
- **CORS Header / Charset override:** `{"__proto__":{"exposedHeaders":["X-PP-Test"]}}` or `{"__proto__":{"content-type":"application/json; charset=utf-7"}}`.

---

## 8.7 Rounding Out OWASP Top 10:2025 (A02, A03, A04, A09, A10)

| OWASP 2025 | What to Actively Hunt in Burp Suite |
| :--- | :--- |
| **A02:2025 Security Misconfiguration** | Exposed `.env`/`.git`/Actuator/Swagger, default creds, missing `Strict-Transport-Security` / `CSP` / `X-Content-Type-Options`, overly verbose stack traces, public S3/GCS buckets with listing enabled, HTTP `TRACE` enabled |
| **A03:2025 Software Supply Chain Failures** *(New)* | Exposed `package.json`/`package-lock.json`/`composer.json`/`requirements.txt`, outdated JS libs with known CVEs, missing **Subresource Integrity (`integrity="sha384-..."`)** on third-party `<script>` tags, private scoped package names in sourcemaps (dependency confusion indicator), untrusted external scripts |
| **A04:2025 Cryptographic Failures** | Plaintext HTTP forms/cookies missing `Secure`, weak TLS ciphers (test with external `testssl.sh`), hardcoded secrets/keys in `.js` bundles, predictable tokens (verify via **Sequencer**), ECB cookie replay/block shuffling, CBC padding error oracle differentials |
| **A09:2025 Security Logging & Alerting Failures** | CRLF/newline injection (`%0d%0a`) in login/search fields to forge fake log entries, missing alerts/throttling during authorized credential/OTP tests, sensitive tokens/passwords echoed inside URL query strings (which get leaked to proxy/CDN access logs and `Referer` headers!) |
| **A10:2025 Mishandling of Exceptional Conditions** *(New!)* | **Fail-open auth checks** (triggering an exception in JWT/role verification grants access instead of denying!), sending unexpected types (`[]`, `null`, `{}`, `999999999999999999`, `\u0000`, invalid UTF-8), malformed JSON bodies, triggering partial DB writes when step 2 throws an exception, oversized numbers causing integer wraparound or NaN pricing! |

---

## Practical Labs

### Lab 8.1: Limit-Overrun Coupon Race Condition (Single-Packet Attack)
- **Environment:** PortSwigger Academy — Limit overrun race conditions.
- **Steps:**
  1. Log in, add an item to cart, apply a valid single-use coupon code once with Intercept **off**, inspect the `POST /cart/coupon` request.
  2. Remove the coupon (or reset cart), send `POST /cart/coupon` to Repeater, confirm **HTTP/2** protocol in Inspector.
  3. Duplicate the tab 15×, group them into a tab group, click **Send group in parallel (single-packet attack)**.
  4. Refresh your cart — verify the single-use discount applied **multiple times**, dropping the total below the balance.

### Lab 8.2: Safe CL.TE Timing Detection in Repeater
- **Environment:** PortSwigger Academy — HTTP request smuggling, confirming a CL.TE vulnerability via differential responses.
- **Steps:**
  1. Disable **Update Content-Length** in Repeater's request editor menu.
  2. Switch protocol to **HTTP/1.1**.
  3. Send the CL.TE timing probe from §8.3 and record response duration (look for consistent 5–10s hang vs ~200ms baseline).

### Lab 8.3: Unkeyed Header Web Cache Poisoning
- **Environment:** PortSwigger Academy — Web cache poisoning with an unkeyed header.
- **Steps:**
  1. Request `GET /?cb=test1` twice; verify `X-Cache: miss` then `X-Cache: hit`.
  2. Add `X-Forwarded-Host: exploit-test.example` to `GET /?cb=test2`. Check if it reflects in `<script src="//exploit-test.example/...">`.
  3. Remove the `X-Forwarded-Host` header and resend `GET /?cb=test2`. Verify the poisoned URL persists from the cache!

### Lab 8.4: GraphQL Introspection & Alias Brute-Force
- **Steps:**
  1. Send the introspection query in Repeater to map mutations and arguments.
  2. Craft a single aliased mutation containing 5 test guesses (`a1:` through `a5:`) and confirm the server executes all 5 inside one HTTP response without triggering the per-request rate limit.

---

## 8.8 GraphQL Security Hardening & Deep Audit Matrix

GraphQL shifts API testing from *many endpoints* to *one schema graph* — which creates unique authorization, batching, and denial-of-service risks:

| Audit Area | What to Inspect in Burp / InQL | Hardened Control |
| :--- | :--- | :--- |
| **Schema Exposure** | Introspection query + field suggestion error messages | Disable introspection *and* production field suggestions for unauthenticated callers |
| **Per-Resolver Auth** | Root query `org(id: ...)` vs nested edges `org { members { apiKeys } }` | Enforce authorization in the **data/service layer**, not only at top-level resolvers |
| **Query Depth & Complexity** | Nested relational queries (e.g., `user → posts → author → posts`) | Enforce max query depth, complexity cost scoring, and persisted queries |
| **Aliases & Batching** | Multiple aliased mutations inside one request or JSON array batching | Per-operation rate limiting + cap alias/batch counts per HTTP request |
| **Subscriptions (WebSockets)** | Auth check during `connection_init` AND per-event tenant filtering | Verify Origin, require token on handshake, re-check permissions on every pushed event |
| **Mutation Input Validation** | Extra input fields on `updateUser(input: {...})` | Explicit GraphQL `InputObjectType` allowlists without blind ORM spreading |

---

## 8.9 Race Condition Taxonomy: Beyond Simple Coupon Reuse

Single-packet HTTP/2 attacks uncover **three distinct categories** of concurrency bugs (not just limit-overruns!):

1. **Limit-Overrun Races (Classic):** Spending a $100 gift card 4 times or applying a single-use coupon 8 times simultaneously before the DB row updates `used = true`.
2. **Multi-Endpoint State Races:** Two *different* endpoints share the same session/cart object — e.g., sending `POST /checkout/confirm` (for an existing $10 cart) in the exact same packet as `POST /cart/add` (adding a $500 item) so the order commits with the $500 item at the $10 paid total!
3. **Partial Construction / Read-Uncommitted Races:** A new user registration writes the user row *with default/temporary token or `confirmed=true`* during step 1, then updates/clears it in step 2 — a racing request reads or exploits the half-constructed intermediate record!

### Repeater Single-Packet Troubleshooting Tips
- **HTTP/1.1 fallback:** If the target only supports HTTP/1.1 (no `h2` ALPN), Repeater automatically falls back to **last-byte synchronization** (holding the final byte across separate sockets). Still effective on local/low-jitter networks, though less tight than HTTP/2 single-packet.
- **Database connection pooling / locks:** If 20 identical requests arrive in 1 packet and all fail cleanly with `409 Conflict` or `SerializationFailure`, verify that no **partial state** (duplicate emails, ledger mismatch, negative balances) was committed!
- **Warm-up stream:** Always send a harmless `GET /robots.txt` or `GET /` on the same Repeater tab group immediately prior to firing your race group so TCP congestion window (`cwnd`) and TLS tickets are already warmed up.
- **Remediation:** Use **database-level unique constraints**, atomic conditional updates (`UPDATE coupons SET used = true WHERE code = $1 AND used = false RETURNING *`), or pessimistic `SELECT ... FOR UPDATE` row locks inside a single transaction!

---

## 8.10 Systematic Testing Checklist for OWASP A10:2025 (Mishandling of Exceptional Conditions)

Because **A10:2025** is brand new in OWASP Top 10:2025, most teams are still learning how to test it systematically in Burp:

1. **Fail-Open Authentication & Authorization:**
   - Send malformed/truncated JWTs, invalid Base64, duplicate `Authorization` headers, or null cookie values — verify the server *always fails closed* (`401`/`403`), never granting fallback access inside a `catch` block!
2. **Type Confusion & Boundary Fuzzing:**
   - Replace expected strings with `null`, `true`, `false`, `[]`, `{}`, `0`, `-1`, `99999999999999999999`, `"NaN"`, `"Infinity"`, empty strings `""`, or invalid UTF-8 bytes inside JSON bodies in Repeater.
   - Watch for unhandled `500` responses leaking framework internals, file paths, DB table names, or raw environment variables.
3. **Partial Transaction / Multi-Step Failure States:**
   - In multi-step operations (create resource → validate → charge → notify), trigger a harmless validation error in step 2 or 3 (e.g., invalid secondary email format) and check whether step 1 already persisted permanently without rolling back!
4. **File / Encoding / Content-Type Edge Cases:**
   - Send mismatched `Content-Type` headers, malformed JSON (`{"a":`), or unexpected `Accept` headers to verify consistent generic error handling (`400`/`415`).
5. **Client-Side Exception Handling:**
   - Use a **Montoya API mock response** (Module 9) or Proxy response edit to return `500`/`502`/empty JSON on an auth-check endpoint (`/api/me`) and inspect whether the frontend incorrectly renders privileged UI or crashes while exposing cached state.

### Lab 8.5: Multi-Endpoint Race Analysis & A10:2025 Fail-Closed Audit
- **Environment:** PortSwigger Academy — Multi-endpoint race conditions lab + local demo API.
- **Steps:**
  1. In Repeater, place a **checkout request** and an **add-to-cart request** inside the same **HTTP/2 Tab Group**.
  2. Click **Send group in parallel (single-packet attack)** and compare resulting order total vs items fulfilled inside order history.
  3. On a local API lab, send type-confusion probes (`null`, `[]`, `{}`) and a malformed JWT to 3 protected endpoints; verify every exception fails closed (`400`/`401`/`403`) with zero leaked stack traces.

---

## 8.11 Teacher's Corner: Making "Scary" Advanced Attacks Feel Simple

Don't let the fancy names in Module 8 intimidate you. Every single one is just an everyday concept wearing a tuxedo:

- **HTTP Request Smuggling:** Picture two clerks passing letters across a counter. Clerk A counts letters by **number of pages** (`Content-Length`). Clerk B stops whenever they see the phrase **"THE END"** (`Transfer-Encoding: chunked`). If you write "THE END" halfway through your letter, Clerk A hands the *whole* stack over while Clerk B thinks the next letter already started!
- **Race Conditions (Single-Packet Attack):** Imagine twenty friends all pressing *"Redeem $10 Gift Card"* on the exact same millisecond before the store clerk can cross the code off the clipboard. Burp's HTTP/2 single-packet attack is simply holding everyone's hands together and saying *"1... 2... 3... GO!"*
- **Web Cache Poisoning vs Deception:**
  - *Poisoning:* Writing a prank note on the **shared bulletin board** so everyone walking past reads it (usually via an unkeyed header).
  - *Deception:* Tricking a VIP into pinning **their own private diary page** onto the shared bulletin board because the clerk mistook `.css` at the end for a public poster!
- **GraphQL Alias Brute-Force:** Asking a waiter *"Can I check 100 PIN codes at once?"* — instead of walking to the front door 100 times (and getting stopped after 5 knocks), you hand the waiter one single menu order with 100 aliased questions!

### Why Slowing Down Wins Here
Students sometimes try to learn Request Smuggling before they can comfortably spot an IDOR or explain `SameSite=Lax`. Don't rush! Once HTTP headers and status codes feel like your native language, every single attack in Module 8 suddenly makes effortless sense.

---

## 8.12 Annotated Modern Protocol Walkthrough: GraphQL Nested BOLA

```http
POST /graphql HTTP/1.1
Host: app.target.test
Authorization: Bearer <USER_A_ORG_104_TOKEN>
Content-Type: application/json

{"query":"query { project(id: \"proj_104\") { name organization { id invoices(first: 5) { id totalCents } } } }"}
```
**Why nested GraphQL bugs happen so often:**
The developer checked ownership on the **root** field (`project(id:)`), then assumed every **child resolver** (`organization → invoices`) could trust the parent object unconditionally — OR allowed fetching `invoice(id: "inv_999")` directly with zero tenant check. **Always test authorization per resolver, not just at the gateway URL `/graphql`!**

---

## Go Do This Before Moving On

Pick **two** topics from this module to drill deeply this week (don't try all six in one night!):
1. **Race Conditions:** Open Repeater on a **[PortSwigger Race Condition lab](https://portswigger.net/web-security/alllabs)**, duplicate your tab 10 times into a Tab Group, and run **Send group in parallel (single-packet attack)**. Watch how different it feels from sending requests sequentially!
2. **GraphQL:** Complete **2 GraphQL API labs** (introspection + alias/batching) and save one working query in **Organizer**.
3. **Web Cache Poisoning / Deception:** Solve **1 Web Cache Poisoning lab** using a unique `?cb=` cache-buster every single time — build that safe habit right now so you never accidentally poison real users later.
4. **Watch one [PortSwigger TV](https://www.youtube.com/@PortSwiggerTV) research talk** on HTTP Request Smuggling or Single-Packet Attacks to see how the researchers who discovered these bugs think.



