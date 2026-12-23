# Module 17: Email Flows, Passkeys (WebAuthn), Cloud Storage & Edge Workers

Real bug bounties disproportionately hide in **supporting features** that companies build quickly around their main app: invite emails, password resets, magic links, new Passkey logins, S3/GCS file downloads, and Cloudflare Workers / Lambda@Edge scripts.

---

## 17.1 Email Flow Attacks: Reset, Invite & Magic-Link Chains

Every SaaS app sends transactional emails — and **almost every one contains a high-value capability token**.

### 1. Password Reset & Invite Host-Header Poisoning
**Vulnerable Flow in Burp:**
```http
POST /api/auth/forgot-password HTTP/1.1
Host: app.target.test
X-Forwarded-Host: canary.collaborator.example
Content-Type: application/json

{"email":"my-test-account@target.test"}
```
If the backend constructs reset links via `https://${req.headers['x-forwarded-host'] || req.headers.host}/reset?token=...`, the victim's email receives a real reset link pointing to the attacker's domain — leaking the single-use token the moment the victim clicks!
- *Safe rule:* **Only ever test this against your own test email account!** Never poison a real user's inbox.
- *Fix:* Hardcode the canonical frontend origin from environment config (`process.env.APP_URL`), never from HTTP request headers.

### 2. Email Address Normalization & Duplicate-Account Confusion
Test *strictly with two addresses you own* in a lab or program sandbox:
- **Case sensitivity:** `Alice@target.test` vs `alice@target.test`
- **Subaddressing:** `alice+test@target.test` vs `alice@target.test`
- **Trailing whitespace / control chars:** `"alice@target.test "`
- **Unicode homoglyphs / Punycode:** `xn--...` domain confusion or non-ASCII dots/letters lowercasing unpredictably (e.g., Turkish dotless `ı` / Kelvin `K` folding in certain runtimes).
- **Multiple email comma/array injection:** `{"email": ["attacker@me.test", "victim@corp.test"]}` — some mail wrappers send to both or validate element `[0]` while storing `[1]`!

### 3. Invite-Link & Domain Auto-Join Flaws
Many B2B apps offer *"Anyone with `@company.com` can automatically join our workspace!"*
- Check whether email ownership is **actually verified** *before* auto-joining (not just string-checking the signup input!).
- Check whether **removing a user** invalidates pending invite links they already copied.
- Check whether changing email from `alice@personal.test` → `alice@targetcorp.com` triggers automatic promotion into the corporate org **prior** to clicking the verification link!

### 4. Email Header Injection & HTML Injection in Emails
- On contact/invite forms storing `"displayName"`, test benign HTML (`<b>test</b>`) or CRLF (`%0d%0aBcc:`) strictly targeting your own inbox.
- **Note:** Modern SMTP SDKs reject raw CR/LF in header fields automatically — verify empirically rather than assuming! HTML injection inside emails can still enable convincing phishing or tracking-pixel leaks.

---

## 17.2 Modern OAuth Extensions: Device Flow & Token Exchange

Beyond standard Authorization Code + PKCE (Module 4), modern SaaS & CLI tools use:

### OAuth 2.0 Device Authorization Grant (RFC 8628)
Used by CLIs, smart TVs, and dev tools (`gh auth login`, AWS SSO): user visits `https://app.target.test/device` and types a short `user_code` like `WDJB-MJHT`.
- **What to audit:**
  - Does `/device` rate-limit and lock out guessed `user_code` values?
  - Is the confirmation screen crystal clear about **which client, scopes, and IP/device** is requesting access (prevents **device-code phishing**)?
  - Does `user_code` expire rapidly (5–15 minutes) and invalidate after **one single use**?
  - Does CSRF protection guard the final *"Approve Device"* `POST` button?

### OAuth 2.0 Token Exchange (RFC 8693)
Used when an app exchanges one token (say a user JWT or partner assertion) for a scoped internal token.
- Audit **audience restriction** (`aud`), **scope down-scoping** (can a `read` token exchange into `write`/`admin`?), and **subject validation**.

---

## 17.3 WebAuthn / Passkeys Testing Checklist

Passkeys eliminate classic phishing — **yet sloppy WebAuthn server implementations still have critical bugs!**

| Audit Point | What to Inspect in Burp Repeater | Risk When Broken |
| :--- | :--- | :--- |
| **Challenge Uniqueness & Reuse** | Replay a captured assertion response (`POST /webauthn/login/verify`) | Stale passkey assertions grant repeat sessions |
| **Challenge Bound to Session** | Complete `begin` on Browser A, submit `verify` on Browser B | Cross-session auth / login CSRF |
| **`origin` & `rpId` Verification** | Confirm server validates exact expected `origin` (`https://app.target.test`) and `rpIdHash` | Cross-origin or subdomain credential confusion |
| **User Verification (`uv`) Flag** | Check whether high-risk actions require `userVerification: "required"` (not `"discouraged"`) | Silent presence-only check where biometric/PIN was expected |
| **Fallback Downgrade** | After enrolling a Passkey, can the attacker simply bypass it using a weak legacy SMS/email OTP or forgotten security question? | Strong factor neutralized by weakest recovery path |
| **Multi-Account Registration** | Try registering a credential ID tied to User A onto User B's account | Account binding / confusion bugs |

---

## 17.4 Cloud Storage & Presigned URL Security (AWS S3, GCS, Azure Blob)

Signed URLs (`?X-Amz-Signature=...` or `?GoogleAccessId=...`) give **temporary** access to private buckets without requiring bucket-wide public access.

### Real-World Bugs You Can Spot Right in Burp History
1. **Path Traversal / Key Prefix Confusion When Generating Signed URLs:**
   If the app calls `GET /api/files/sign?key=org-104/invoice.pdf`, test requesting `org-105/invoice.pdf` or `org-104/../org-105/invoice.pdf` — **the app blindly signs any key you ask for!**
2. **Excessive Expiration & Wildcard Upload Policies:**
   Look at `X-Amz-Expires=604800` (7 days!) or overly broad POST policy conditions (`starts-with $key ""` allowing upload of arbitrary `.html` / `.svg` files onto a shared customer domain!).
3. **Active HTML/SVG Served From Same-Domain Bucket:**
   If user uploads are served from `files.target.test` (same eTLD+1 as `app.target.test`!) **without** `Content-Disposition: attachment`, uploading a harmless test SVG/HTML file tests stored XSS against cookies scoped to `.target.test`!
4. **Public Buckets Referenced in JS / Responses:**
   Watch for `s3.amazonaws.com`, `storage.googleapis.com`, or `blob.core.windows.net` URLs in JSON responses and JS bundles — check whether sensitive internal files or listings (`?list-type=2`) are accidentally exposed. *(Never download/dump other users' private data — verify minimal metadata and report immediately!)*

---

## 17.5 Edge Workers & Serverless Traps (Cloudflare Workers, Lambda@Edge)

Edge functions run *in front of* origin servers to handle auth checks, redirects, A/B tests, and header injection.
- **Fail-open `try/catch` (OWASP A10:2025):** Sending malformed UTF-8, oversized headers, or unexpected JSON triggers an exception in the edge worker — check whether the worker returns `500` (safe) or silently calls `fetch(request)` forwarding the unauthenticated request straight to origin (**fail-open bypass**!).
- **Cache-Key Mutation Inside Workers:** Edge workers that strip query strings or cookies *before* calling `caches.default` can accidentally cache authenticated user responses globally!
- **Internal Secret Leakage / Debug Headers:** Check response headers for `X-Worker-Version`, `X-Edge-Trace`, or debug query flags (`?__edge_debug=1` — strictly non-destructive inspection).

---

## 17.6 Teacher's Corner: Why "Boring" Features Pay the Best Bounties

Every beginner rushes straight to `/login` and `/search?q=` — where **500 other hunters** and every automated scanner on earth already hammered away for years.

Meanwhile, right down the hall sits:
- *"Invite a teammate"* (Host header poisoning, unverified auto-join, org ID swap)
- *"Download invoice PDF"* (presigned URL key confusion, S3 prefix traversal)
- *"Approve CLI login"* (Device Flow phishing/rate limits)
- *"Register a Passkey"* (missing fallback enforcement, challenge reuse)

**Boring workflows pay real bounties** because engineers build them fast under deadline pressure and almost nobody tests them carefully with Burp Repeater!

---

## Practical Labs

### Lab 17.1: Testing Presigned URL Authorization Parity
- **Environment:** Local MinIO / S3-compatible Docker bucket + small API app.
- **Steps:**
  1. Capture the `GET /api/files/sign?key=...` request issued when clicking **Download** for your own file in **Proxy → HTTP history**.
  2. Send it to **Repeater** and request a synthetic file key owned by Test User B (`user-b/sample.txt`) and a traversal key (`user-a/../user-b/sample.txt`).
  3. Confirm the backend rejects cross-tenant keys **before** generating the signature (`403 Forbidden`) rather than trusting the client `key` string.

### Lab 17.2: Safe Password-Reset Link Verification
- **Environment:** Local Docker app with Mailpit / MailHog local inbox.
- **Steps:**
  1. Trigger a password reset for your own test user, capturing `POST /forgot-password` in Repeater.
  2. Test adding `X-Forwarded-Host: lab-canary.test` and changing `Host:` (with Repeater's target host unchanged!).
  3. Inspect the captured email inside Mailpit to see which origin was inserted into the link — and confirm single-use + short expiry (`<= 15–60 min`) by replaying the reset link twice.

---

## Go Do This Before Moving On

1. **Create a throwaway test workspace on any authorized lab or free-tier sandbox you own**, trigger a password reset *and* a team invite, and examine every URL parameter and email header side by side inside Burp History.
2. **Search `site:hackerone.com/reports "presigned" OR "X-Forwarded-Host" "reset"`** and read 2 real disclosed reports so you recognize the exact bug patterns instantly on your next live target.
3. **Double-check one safety habit:** Confirm you always test email-flow bugs strictly with **email addresses you control** — never target another user's inbox!

