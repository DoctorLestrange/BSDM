# Appendix: Master Cheatsheets, Payload Matrix & Quick Reference

*Bookmark this appendix during active assessments and lab sessions. All probes and payloads are strictly for authorized security testing.*

---

## A.1 Burp Suite Keyboard Shortcuts Reference

| Action | Windows / Linux | macOS |
| :--- | :--- | :--- |
| Send to **Repeater** | `Ctrl + R` | `Cmd + R` |
| Send to **Intruder** | `Ctrl + I` | `Cmd + I` |
| Send to **Organizer** | `Ctrl + O` | `Cmd + O` |
| Forward intercepted message (in Proxy → Intercept) | `Ctrl + F` | `Cmd + F` |
| Search inside current view / editor | `Ctrl + F` | `Cmd + F` |
| Toggle Proxy Intercept | `Ctrl + T` | `Cmd + T` |
| Issue Repeater request | `Ctrl + Space` | `Cmd + Space` |
| URL-encode selection (key characters) | `Ctrl + U` | `Cmd + U` |
| URL-decode selection | `Ctrl + Shift + U` | `Cmd + Shift + U` |
| Base64-encode selection | `Ctrl + B` | `Cmd + B` |
| Base64-decode selection | `Ctrl + Shift + B` | `Cmd + Shift + B` |
| Switch to **Target** / **Proxy** / **Repeater** / **Intruder** | `Ctrl + Shift + T / P / R / I` | `Cmd + Shift + T / P / R / I` |
| Quick Search (tabs, commands, settings) | `Ctrl + K` | `Cmd + K` |
| Command Palette (incl. project-wide search) | `Ctrl + Shift + K` | `Cmd + Shift + K` |

*Note: Burp lets you inspect or customize any hotkey under **Settings → User interface → Hotkeys**. For full project-wide text search, you can also use **Burp → Search** from the top menu bar.*

---

## A.2 HTTP Security Header Audit Checklist

| Header | Recommended Hardened Value | Risk When Missing / Weak |
| :--- | :--- | :--- |
| `Strict-Transport-Security` | `max-age=31536000; includeSubDomains; preload` | Plaintext downgrade / SSL stripping |
| `Content-Security-Policy` | `default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'` | Unmitigated XSS, clickjacking, base hijacking |
| `X-Content-Type-Options` | `nosniff` | MIME-type confusion XSS on uploads/APIs |
| `X-Frame-Options` | `DENY` or `SAMEORIGIN` *(supplemented by CSP `frame-ancestors`)* | Clickjacking on state-changing pages |
| `Referrer-Policy` | `strict-origin-when-cross-origin` or `no-referrer` | Leaking sensitive URL tokens via `Referer` |
| `Cache-Control` *(sensitive APIs)* | `no-store, private` | Shared proxy/CDN caching of private data |
| `Set-Cookie` | `HttpOnly; Secure; SameSite=Lax` (or `Strict`) | XSS theft, plaintext leak, CSRF |

---

## A.3 Quick Detection Polyglots (Authorized Labs Only)

| Class | Safe Detection Probe | What to Look For |
| :--- | :--- | :--- |
| **XSS / Reflection Canary** | `bfg7x"'<>()` | Raw unencoded reflection context in response |
| **SQLi Quick Probe** | `' " \ ') "))` / `1' AND '1'='1` vs `1' AND '1'='2` | SQL error, status/length diff (check Comparer) |
| **SQLi Arithmetic** | `5` vs `6-1` (numeric) | Identical returned item for expression |
| **SSTI Polyglot** | `${{<%[%'"}}%\.` | Template syntax error or `49` / `7777777` |
| **Command Injection (Unix)** | `; sleep 5 #` / `$(sleep 5)` | Repeatable 5s delay (verify 3×) |
| **Command Injection (Win)** | `& ping -n 6 127.0.0.1 &` | Repeatable 5s delay |
| **XXE / SSRF (OAST)** | `http://<COLLAB>/test` | DNS/HTTP hit in Collaborator / interactsh |
| **Path Traversal** | `../../../etc/hostname` / `....//....//etc/hostname` | File read or distinctive canonicalization error |
| **CRLF Injection** | `%0d%0aX-Test: 1` | Header `X-Test: 1` injected in response |
| **Prototype Pollution** | `?__proto__[bfg]=1` / `{"__proto__":{"json spaces":10}}` | `Object.prototype.bfg` or pretty-printed JSON |

---

## A.4 Bypass Encoding Quick Matrix

| Character | Plain | URL | Double URL | HTML Entity | JSON Unicode | Hex |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `'` | `'` | `%27` | `%2527` | `&#39;` | `\u0027` | `\x27` |
| `"` | `"` | `%22` | `%2522` | `&quot;` | `\u0022` | `\x22` |
| `<` | `<` | `%3c` | `%253c` | `&lt;` | `\u003c` | `\x3c` |
| `>` | `>` | `%3e` | `%253e` | `&gt;` | `\u003e` | `\x3e` |
| `/` | `/` | `%2f` | `%252f` | `&#47;` | `\u002f` | `\x2f` |
| `.` | `.` | `%2e` | `%252e` | `&#46;` | `\u002e` | `\x2e` |
| `\n` | LF | `%0a` | `%250a` | `&#10;` | `\u000a` | `\x0a` |
| `\r` | CR | `%0d` | `%250d` | `&#13;` | `\u000d` | `\x0d` |

---

## A.5 Master Web Security Testing Checklist

### Phase 1: Setup & Recon
- [ ] Written scope & Rules of Engagement confirmed
- [ ] Burp Target Scope configured with anchored regex + logout exclusions
- [ ] Resource Pool rate limits configured for Intruder & Scanner
- [ ] 3 isolated accounts created (Admin, User A, User B)
- [ ] Full manual walkthrough completed with Intercept OFF
- [ ] JS bundles & `.js.map` files inspected for hidden API routes, GraphQL ops, and secrets
- [ ] Standard metadata checked (`robots.txt`, `sitemap.xml`, `openapi.json`, `.well-known/*`, `/.git/HEAD`, `package.json`)

### Phase 2: Authentication, Sessions & Access Control (A01, A07)
- [ ] Every object-level endpoint tested across User A ↔ User B ↔ Unauthenticated
- [ ] Vertical admin/manager endpoints tested from low-priv role
- [ ] Reverse-proxy bypasses tested (`..;/`, `X-Original-URL`, verb tampering, double encoding)
- [ ] Mass assignment tested on `POST`/`PUT`/`PATCH` profile, org, and billing endpoints
- [ ] Password reset poisoning (`Host` / `X-Forwarded-Host`), token entropy, expiry & reuse
- [ ] MFA bypasses (forced browse, cookie swap, rate-limit/race bypass, backup codes)
- [ ] JWT tests (`alg: none`, RS256→HS256 confusion, `kid`, `jwk`/`jku`, weak secret)
- [ ] OAuth 2.0 tests (`redirect_uri` bypass, missing `state`, PKCE, code reuse)
- [ ] Session cookie flags (`HttpOnly`, `Secure`, `SameSite`) & logout invalidation

### Phase 3: Injection & Server-Side (A01 SSRF, A05, A06, A08, A10)
- [ ] SQLi (error, boolean, time-based, OAST, second-order, JSON/header points)
- [ ] NoSQLi (`$ne`, `$regex`, `$where`, query array coercion)
- [ ] OS Command Injection (separators, `${IFS}`, quote splitting, OAST)
- [ ] SSTI (`${{<%[%'"}}%\.`, `{{7*'7'}}`, sandbox filter checks)
- [ ] XXE (SOAP/SAML/SVG/DOCX/content-type switch, XInclude, blind DTD)
- [ ] SSRF (Collaborator, loopback, decimal/octal/IPv6, 302 redirect, cloud metadata)
- [ ] File Upload (alternate ext, double ext, `.htaccess`, MIME, magic bytes, SVG, ZIP Slip)
- [ ] Path Traversal & LFI (`../`, `....//`, double encoding, PHP filter wrappers)
- [ ] Deserialization indicators (Java `rO0AB`, PHP `O:`, .NET `AAEAAAD`, Pickle)
- [ ] Business logic (negative qty, price tamper, coupon reuse, workflow skipping)
- [ ] Race conditions (HTTP/2 single-packet attack on coupons/withdrawals/limits/OTP)
- [ ] Exceptional conditions / A10:2025 (fail-open errors, null/array/overflow inputs)

### Phase 4: Client-Side & Modern Protocols
- [ ] XSS (HTML/attr/JS string/template/URL/DOM via DOM Invader/Blind XSS)
- [ ] CSP analysis (`unsafe-inline`, JSONP gadgets, missing `base-uri`, dangling markup)
- [ ] CSRF (omit token, swap token, `GET` switch, `text/plain` JSON CSRF, `SameSite`)
- [ ] CORS (arbitrary `Origin` reflection, `null`, prefix/suffix regex + credentials)
- [ ] Clickjacking & `postMessage` origin validation & Open Redirect chains
- [ ] GraphQL (introspection, suggestions, alias brute force, batching, nested BOLA)
- [ ] WebSockets (CSWSH `Origin` check + frame injection/IDOR)
- [ ] HTTP Request Smuggling (safe CL.TE / TE.CL / H2.CL / H2.TE timing probes)
- [ ] Web Cache Poisoning (unkeyed headers with `?cb=` cache-buster) & Cache Deception
- [ ] Supply chain (`A03:2025`) — exposed lockfiles, vulnerable libs, missing SRI

---

## A.6 Concise Glossary (A–Z)

- **Bambda:** Short inline Java snippet powered by Burp's Montoya API used for custom filters, columns, and Repeater Custom Actions.
- **BCheck:** YAML-based custom scan check run natively inside Burp Scanner's Custom Scan Checks tab.
- **BFLA / BOLA:** Broken Function-Level Authorization (vertical) / Broken Object-Level Authorization (horizontal IDOR).
- **CSWSH:** Cross-Site WebSocket Hijacking — exploiting missing `Origin`/CSRF validation during a `ws://`/`wss://` handshake.
- **DOM Invader:** Burp's built-in Chromium tool that traces client-side JavaScript Sources → Sinks for DOM XSS and prototype pollution.
- **IDOR:** Insecure Direct Object Reference — accessing another user's object by manipulating an identifier without server-side ownership checks.
- **Montoya API:** Burp Suite's modern Java extension API replacing legacy `IBurpExtender`.
- **OAST:** Out-of-Band Application Security Testing — detecting blind bugs via external DNS/HTTP/SMTP callbacks (e.g., Burp Collaborator).
- **Organizer:** Burp's built-in workspace vault for storing interesting requests/responses with status labels, timing data, and collection notes.
- **Single-Packet Attack:** Dispatching multiple HTTP/2 requests simultaneously inside one TCP packet to trigger race conditions with sub-millisecond precision.
- **TOCTOU:** Time-of-Check to Time-of-Use — race condition window between reading state and updating it.

---

## A.7 Extended Glossary (Enterprise, Crypto & Protocol Terms)

- **ABAC / RBAC / ReBAC:** Attribute-Based, Role-Based, and Relationship-Based Access Control authorization models.
- **ACS (Assertion Consumer Service):** The SP endpoint (`POST /saml/acs`) that receives and validates signed SAML 2.0 assertions.
- **AEAD:** Authenticated Encryption with Associated Data (e.g., `AES-256-GCM`, `ChaCha20-Poly1305`) combining confidentiality and integrity.
- **ALPN:** Application-Layer Protocol Negotiation — TLS extension selecting `h2` (HTTP/2) vs `http/1.1` during the handshake.
- **BFF:** Backend-for-Frontend — an intermediary API tailored specifically for a web SPA or mobile client.
- **c14n:** XML Canonicalization — normalizing XML formatting before computing/verifying digital signatures (critical in SAML 2.0).
- **Cache Key:** The subset of request attributes (typically scheme, host, path, selected query params) a CDN uses to identify a cached response.
- **eTLD+1:** Effective Top-Level Domain plus one label (registrable domain, e.g., `target.example`) used by browsers for `SameSite` cookie scope.
- **HPACK:** HTTP/2 header compression algorithm using static/dynamic tables and Huffman encoding.
- **Idempotency Key:** A client-supplied unique token allowing servers to safely reject or deduplicate retried state-changing requests.
- **IMDSv2:** AWS Instance Metadata Service v2 — requires a session-token `PUT` header before metadata `GET` queries succeed, hardening against simple SSRF.
- **mTLS:** Mutual TLS — both server and client present cryptographic certificates during the TLS handshake.
- **NFKC / IDNA:** Unicode normalization standards that can transform visually distinct characters into ASCII delimiters after naive input checks.
- **Parser Differential:** Security flaw where two components in a request pipeline (proxy vs app, validator vs client) interpret the same input bytes differently.
- **SCIM 2.0:** System for Cross-domain Identity Management — REST protocol used by enterprises to provision and deprovision user accounts automatically.
- **SLO:** Single Logout — enterprise SSO logout propagation across an IdP and connected Service Providers.
- **SRI:** Subresource Integrity (`integrity="sha384-..."`) — browser hash verification protecting against tampered third-party scripts (OWASP A03:2025).
- **XSW:** XML Signature Wrapping — structural XML attack where signature verification and identity extraction reference different DOM nodes.

---

## A.8 HTTP Status Codes Every Security Tester Should Interpret Carefully

| Code | Standard Meaning | Security Testing Signal |
| :---: | :--- | :--- |
| `200` | OK | Check **response body & byte length** — some apps return `200 OK` wrapping `{"error":"Unauthorized"}`! |
| `204` | No Content | Common on `DELETE`/`PATCH` — always re-fetch the resource via `GET` to confirm whether action succeeded |
| `301` / `302` / `307` / `308` | Redirect | Note **`307`/`308` preserve HTTP method & body** (crucial in SSRF/CSRF redirects!); check `Location` header for open redirects or leaked tokens |
| `400` | Bad Request | Often exposes schema, JSON parser, or WAF rule differentiation |
| `401` | Unauthorized | Unauthenticated / invalid token — test missing, expired, malformed, or stripped header behavior |
| `403` | Forbidden | Authenticated but denied — prime target for role/tenant/method/path normalization audits |
| `404` | Not Found | Compare length/timing between real-ID-denied (`404`) and fake-ID (`404`) to test enumeration leaks |
| `405` | Method Not Allowed | Inspect `Allow` header — reveals hidden `PUT`, `PATCH`, `DELETE` handlers |
| `409` | Conflict | Good sign during race testing — indicates optimistic/unique constraint enforcement |
| `415` | Unsupported Media Type | Confirms strict `Content-Type` checking (test switching `form`/`json`/`xml` cautiously) |
| `418` | I'm a teapot *(non-standard / playful)* | Occasionally returned by custom WAFs, bot filters, or lab challenges — inspect headers/body rather than assuming a real rate limit |
| `429` | Too Many Requests | Rate limit triggered — check scope (IP vs account vs path vs GraphQL alias/batch!) |
| `500` / `502` / `503` | Server / Gateway Error | Watch for stack traces, DB errors, upstream timeouts, or **A10:2025 fail-open** behavior |

---

## A.9 Updated Master Checklist Additions (Identity, Crypto, Mobile & Caching)

### Phase 5: Enterprise SSO, Crypto, Mobile & Multi-Layer Architecture
- [ ] SAML 2.0: Signature enforcement, XSW/comment-splitting resilience, replay cache, `Issuer`/`Audience`/`Recipient`, `RelayState`
- [ ] OIDC: `email_verified`, multi-tenant `iss`/`tid` isolation, `state` & `nonce` binding, account-linking pre-hijack, SLO revocation
- [ ] SCIM 2.0: Per-tenant token scoping, `active: false` immediate revocation, `filter=` injection checks
- [ ] Crypto & Tokens: Sequencer ≥128-bit entropy, deterministic ciphertext (ECB) check, unauthenticated CBC/padding error diffs, interleaved timing enumeration
- [ ] Microservices & API Gateways: Internal header stripping (`X-User-Id`, `X-Tenant-Id`), async worker auth parity, gRPC-Web/Protobuf field checks, webhook HMAC + replay window
- [ ] Parser Differentials & Caching: URL `@`/`\`/Unicode checks, duplicate JSON keys, CDN cache keys with `?cb=`, cache-deception delimiter consistency

---

## A.10 A Final Word From Your Mentor

You made it all the way to the back of the book — and that already puts you ahead of most people who only collect PDFs and bookmark threads without ever slowing down to understand *why* things break.

Remember three simple habits whenever you open Burp Suite:
1. **Stay curious, not rushed.** One deeply understood application will teach you ten times more than blindly scanning fifty targets.
2. **Test safely and honestly.** Reproduce the *minimum proof needed* to demonstrate impact, protect real users with cache-busters and your own test accounts, and never exaggerate severity in a report.
3. **Keep returning to the basics.** Even senior researchers earning top bug bounties spend most of their day doing plain, thoughtful work inside **Proxy**, **Repeater**, **Comparer**, and **Organizer** — reading every response line by line and asking: *"Wait... why did the server trust that?"*

Go build your lab, keep this cheatsheet open beside Burp, and enjoy the craft. Every great security engineer started right where you are standing now.

