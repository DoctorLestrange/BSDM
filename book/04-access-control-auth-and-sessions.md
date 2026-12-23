# Module 4: Access Control, Authentication & Session Security (OWASP A01 & A07)

**Broken Access Control (A01:2025)** has held the #1 spot on the OWASP Top 10 for good reason: **automated scanners cannot understand business permissions.** A scanner does not know that User A belongs to Company X and must not download Invoice #9041 belonging to Company Y. Master this module and you will immediately stand out from 90% of beginners.

---

## 4.1 Systematic Access Control Testing

### Types of Broken Access Control
1. **Horizontal (IDOR / BOLA):** User A reads, edits, or deletes User B's resource at the *same* privilege level.
2. **Vertical (Privilege Escalation / BFLA):** Low-privilege User calls an Admin endpoint (`/api/admin/users`) or triggers an admin action (`DELETE /api/users/99`).
3. **Cross-Tenant Isolation Failure:** Org A reads or mutates resources inside Org B by swapping `tenant_id`, `orgId`, or subdomain headers.
4. **Context-Dependent / Multi-Step:** Skipping step 2 (payment or approval) and jumping straight to step 3 (`/checkout/confirm`).

### The 3-Account Matrix Method
Always maintain **three sessions** in isolated browser containers (or Repeater tabs):
- **Admin / Owner** (highest privilege)
- **User A (Attacker)** (low privilege, Org 1)
- **User B (Victim)** (low privilege, Org 2 — *your own test account!*)

For **every** state-changing or data-returning request captured from **Admin** or **User B**:
1. Replay it in Repeater with **User A's cookies/Authorization header**.
2. Replay it with **no authentication at all** (strip `Cookie` and `Authorization`).
3. Check **every** identifier — not just path IDs (`/users/102`), also JSON body fields (`"account_id": 102`), GraphQL variables, headers (`X-Tenant-Id`), and even base64-encoded cursor tokens!

> **Pro tip:** Install **Autorize** (BApp Store) to automate passive replay of User A's cookie + unauthenticated requests as you browse as Admin/User B. **Never trust Autorize blindly** — always reproduce flagged green/orange items manually in Repeater to rule out harmless public data.

### Mass Assignment (Auto-Binding Vulnerabilities)
Modern frameworks (Rails, Spring, Express/Mongoose, Django DRF, .NET) sometimes bind entire incoming JSON objects directly to database models.
When you see a profile update:
```http
PUT /api/v1/profile HTTP/1.1
Content-Type: application/json

{"displayName":"Alex","bio":"Tester"}
```
First inspect the matching `GET /api/v1/profile` response! Copy privileged-looking fields returned by the server (`role`, `isAdmin`, `permissions`, `plan`, `verified`, `balance`, `orgId`, `emailVerified`) and inject them into the `PUT`/`POST`/`PATCH`:
```json
{"displayName":"Alex","bio":"Tester","role":"admin","isAdmin":true,"emailVerified":true}
```
Even if the endpoint returns `200 OK` with no change in the response, **re-fetch the `GET` endpoint** to verify whether the database updated silently.

---

## 4.2 Advanced Access Control & Reverse-Proxy Bypasses

When a reverse proxy (Nginx, Apache, Envoy, Cloudflare, Kong) sits in front of an application server (Tomcat, Spring, Express, Flask), **path normalization mismatches** let attackers sneak past deny rules like `location /admin { deny all; }`.

| Bypass Technique | Original Blocked Path | Mutated Request to Test |
| :--- | :--- | :--- |
| **Trailing slash / dot** | `/admin` | `/admin/`, `/admin/.`, `/./admin` |
| **Tomcat / Spring semicolon** | `/admin/users` | `/..;/admin/users`, `/api/..;/admin/users`, `/public/;/../admin/users` |
| **Case variation** | `/admin` | `/Admin`, `/ADMIN`, `/aDmIn` |
| **URL / double encoding** | `/admin` | `/%61dmin`, `/%2561dmin`, `/admin%2f` |
| **Extension confusion** | `/admin` | `/admin.json`, `/admin.css`, `/admin.html`, `/admin%20` |
| **Path rewrite headers** | `/public` | Add header: `X-Original-URL: /admin` or `X-Rewrite-URL: /admin` or `X-Custom-IP-Authorization: 127.0.0.1` |
| **HTTP verb tampering** | `GET /admin/export` | `POST`, `HEAD`, `PUT`, `PATCH`, `GET` with `X-HTTP-Method-Override: DELETE` |
| **HTTP Parameter Pollution** | `?userId=101` | `?userId=101&userId=102` or `?userId=102&userId=101` |
| **JSON ID type confusion** | `{"userId": 102}` | `{"userId": "102"}`, `{"userId": [102]}`, `{"userId": 101, "userId": 102}` (duplicate JSON key — proxies read first, app reads last!) |
| **Unpredictable UUID Hunting** | `/docs/c8a2...` | Check if UUID leaks via public profile API, email invite, referral link, WS message, Referer header, or archive endpoint |

---

## 4.3 Authentication Flaws & MFA Bypasses (OWASP A07)

### Brute-Force & Lockout Bypass Techniques
- **Header spoofing:** Rotate `X-Forwarded-For: 1.2.3.§1§`, `X-Real-IP`, `X-Originating-IP`, `True-Client-IP`, `CF-Connecting-IP`.
- **Username canonicalization:** `admin`, `Admin`, ` admin `, `admin%00`.
- **Batching passwords in JSON array:** Some endpoints accept `{"password": ["pass1", "pass2", "pass3"]}` or GraphQL aliased login mutations (Module 8).
- **Resetting failure counter:** Some flawed apps reset failed attempts on every *valid* login — use **Intruder Pitchfork** to interleave 1 valid credential login every 3–5 attempts against the target account.
- **Race-conditioned lockout:** Send 15 password guesses in a single **HTTP/2 Single-Packet Attack** before the DB increments the attempt counter!

### MFA / 2FA Bypass Checklist
1. **Direct forced browsing:** After completing step 1 (password), simply request `/dashboard` or `/api/v1/account` directly in Repeater with the half-authenticated cookie.
2. **Response manipulation:** Intercept the `POST /verify-otp` response; change `{"valid":false}` → `{"valid":true}` or `401` → `200 OK` (only proves a real bug if the server actually grants a valid post-MFA session!).
3. **Skip step 1 ↔ step 2 binding:** Submit *your own* account's valid 6-digit OTP while supplying the *victim's* username/cookie parameter (`verify-account` cookie swap).
4. **Brute-force 4–6 digit OTP:** Check for missing rate limits or race conditions; also test `000000`, `123456`, null `""`, or array `["000000","000001",...]`.
5. **Recovery/CSRF flaws:** Check whether disabling MFA requires password confirmation + valid CSRF token, or whether backup codes fail to invalidate on reuse.

### Password Reset Poisoning
Send a reset request with a modified `Host` header:
```http
POST /forgot-password HTTP/1.1
Host: attacker.example
Content-Type: application/x-www-form-urlencoded

email=victim@target.test
```
Also test `X-Forwarded-Host: attacker.example` and `X-Host: attacker.example`. If the emailed link points to `https://attacker.example/reset?token=SECRET`, clicking it leaks the victim's reset token directly to your server/Collaborator. *(Also test duplicate `email=victim@test&email=attacker@test` or JSON array `["victim@test","attacker@test"]`!)*

---

## 4.4 JWT Deep Dive (JSON Web Tokens)

A JWT has three Base64URL-encoded parts: `header.payload.signature`.

Inspect and tamper with JWTs cleanly inside Burp using **Inspector** or the **JWT Editor** BApp Store extension:

1. **`alg: none` Attack:** Set header to `{"alg":"none","typ":"JWT"}`, change `"role":"user"` to `"role":"admin"`, and keep the trailing dot with an empty signature (`header.payload.`). Test variants: `None`, `NONE`, `nOnE`.
2. **Weak HMAC Secret Cracking:** If `alg` is `HS256`/`HS384`/`HS512`, extract the token and test offline against a targeted wordlist (`hashcat -a 0 -m 16500 jwt.txt wordlist.txt`).
3. **RS256 → HS256 Key Confusion:** If the server verifies RSA tokens using a *public* key you can obtain (e.g., `/jwks.json`, `/.well-known/openid-configuration`, TLS cert), change header `alg` from `RS256` to `HS256` and **sign the forged token using the server's public key bytes as the HMAC secret**.
4. **`kid` (Key ID) Header Injection:**
   - **Path Traversal:** `"kid": "../../../../dev/null"` and sign with an **empty string** `""`!
   - **SQLi in `kid`:** `"kid": "nonexistent' UNION SELECT 'mysecret'--"` and sign with `mysecret`!
5. **Embedded `jwk` / `jku` Injection:** Supply your own RSA public key inside the header's `"jwk"` object, or point `"jku"` to your Collaborator/controlled URL hosting a spoofed JWKS JSON.
6. **Missing Signature Verification:** Simply change a byte in the payload without modifying the signature — you'd be shocked how often microservices decode claims without calling `verify()`.

---

## 4.5 OAuth 2.0 & OIDC Testing Checklist

1. **`redirect_uri` Validation Bypasses:**
   - Subdomain / suffix / prefix: `https://target.com.evil.com`, `https://evil-target.com`
   - Open redirect chaining on trusted host: `https://target.com/redirect?url=https://evil.com`
   - Path traversal: `https://target.com/callback/../../open-redirect?url=https://evil.com`
   - Parser differentials: `https://target.com@evil.com`, `https://evil.com#@target.com`, `https://evil.com\.target.com`
   - Goal: steal authorization `code` or implicit `access_token` via `Referer` or redirect!
2. **Missing/Unbound `state` Parameter (Login CSRF):** Force a victim's browser to link *your* social login to *their* existing account (`attacker-binds-to-victim` Account Takeover).
3. **Authorization Code Reuse / Missing PKCE:** Test replaying a used `code`, or stripping `code_verifier` during token exchange.
4. **Scope Escalation:** Modify `scope=read` → `scope=read write admin` in the authorization request.
5. **Flawed Implicit / Token Binding:** Check if changing `email` in the `POST /oauth/social-login` request logs you into another user's account without verifying the provider's signed `id_token`!

> **Deepening OAuth 2.0:** For enterprise identity extensions, see **Module 11** (*SAML 2.0, OIDC & SCIM*) and **Module 17.2** (*Device Flow & Token Exchange*).

---

## Practical Labs

### Lab 4.1: Multi-Tenant IDOR + Mass Assignment
- **Your Mission:** Access User B's record from User A's session, then elevate User A's role via JSON mass assignment.
- **Steps:**
  1. Log in as User A and User B in two isolated Firefox containers (or incognito + normal).
  2. Capture `GET /api/orders/{id}` from User B; copy the order ID.
  3. Replay that request in Repeater using User A's `Cookie`/`Authorization` header. Record whether `200 OK` returns User B's data (horizontal IDOR).
  4. Send User A's `PUT /api/profile` to Repeater. Add `"role":"admin"` and `"isAdmin":true` to the JSON body. Verify via a subsequent `GET /api/profile`.

### Lab 4.2: MFA Rate-Limit Bypass via Paired Attacks
- **Your Mission:** Verify whether an OTP verification endpoint allows unbounded guesses via header rotation or batching.
- **Steps:**
  1. Capture a wrong 4-digit OTP request in Repeater.
  2. Send to **Intruder** using **Pitchfork** (Payload 1: `0000`–`9999` numeric; Payload 2: rotating `X-Forwarded-For` values).
  3. Put the attack in a throttled local **Resource Pool** (lab environment only!) and add Grep-Match for the success redirect/token.

### Lab 4.3: JWT Forgery (`alg: none` & `kid` Traversal)
- **Environment:** PortSwigger JWT labs.
- **Your Mission:** Escalate `"sub":"wiener"` → `"sub":"administrator"` and load `/admin`.
- **Steps:**
  1. Install **JWT Editor** from BApp Store (or use Burp's built-in **Inspector**).
  2. Intercept `/my-account`, send to Repeater, decode the session JWT in the **JWT Editor** tab.
  3. Test `Attack → "none" signing algorithm`, updating `"sub":"administrator"`. Observe response.
  4. If rejected, generate a symmetric key with Base64 secret `AA==` (null byte) or empty string, set header `"kid":"../../../../dev/null"`, re-sign, and send.

---

## Real-World Vulnerability Scenarios

- **Case Study A (IDOR via GraphQL / Export Job):** Direct `GET /invoices/902` returned `403`, but `POST /api/export/pdf` with `{"invoiceId": 902}` triggered an internal microservice using a service account token and emailed the victim's PDF to the attacker. *Lesson: Always test secondary/export endpoints.*
- **Case Study B (JWT Confusion → Full Admin):** Public key exposed at `/.well-known/jwks.json`; backend accepted `alg` from the untrusted JWT header, allowing anyone to forge `HS256` admin tokens signed with the PEM public key.
- **Case Study C (OAuth Open Redirect Chaining):** Strict `redirect_uri` matched prefix `https://app.example.com/*`, allowing `https://app.example.com/logout?next=https://attacker.test` to leak the victim's `code` in the redirect chain.

---

## 4.6 Authorization Models: RBAC, ABAC & ReBAC Failure Modes

To spot broken authorization quickly, recognize *which* authorization model the app implements — each fails in its own signature way:

| Model | How Decisions Work | Signature Failure Mode |
| :--- | :--- | :--- |
| **RBAC** (Role-Based) | `user.role ∈ ['admin', 'editor']` | Endpoint forgets role check entirely, or checks role only on UI/GET but not on PUT/DELETE/export |
| **ABAC** (Attribute-Based) | `user.orgId === resource.orgId && resource.status === 'draft'` | Checks *one* attribute (`orgId`) while missing *another* (`departmentId`, `projectId`, `isPublished`) |
| **ReBAC** (Relationship-Based) | Graph edges (`alice` is `member` of `team:7`, which owns `doc:99`) | Inherited permissions persist after removing a user from a parent group/team, or indirect list/search APIs skip edge traversal |

### Real-World Vulnerable vs Hardened Code Comparison (Access Control)

**Vulnerable handler (classic IDOR + missing tenant check):**
```javascript
app.get('/api/v2/invoices/:id', requireAuth, async (req, res) => {
  // Flaw: authenticates WHO the user is, never checks WHETHER they own invoice :id!
  const invoice = await db.invoices.findById(req.params.id);
  if (!invoice) return res.status(404).json({ error: 'Not found' });
  return res.json(invoice);
});
```

**Hardened handler (scoped query + defense-in-depth):**
```javascript
app.get('/api/v2/invoices/:id', requireAuth, async (req, res) => {
  const invoice = await db.invoices.findOne({
    where: {
      id: req.params.id,
      orgId: req.session.orgId, // Server-derived from verified session, NEVER from req.body!
    },
  });
  // Returning 404 (not 403) also prevents confirming whether another tenant's ID exists.
  if (!invoice) return res.status(404).json({ error: 'Not found' });
  return res.json(invoice);
});
```

---

## 4.7 Complete Authentication Lifecycle Audit Checklist

Rather than testing only `POST /login`, audit **every single transition** across a user's lifetime:

1. **Account Registration & Email Ownership:**
   - Can you register with leading/trailing whitespace or mixed case (`Alice@corp.test`) to collide with an existing account?
   - Does the server enforce email verification *before* issuing privileged cookies or joining an org?
   - Does changing email later re-verify the *new* email and invalidate old verification links?
2. **Login & Session Issuance:**
   - **Session Fixation:** Compare the pre-login `session` cookie with the post-login `Set-Cookie`. **It MUST rotate** upon login and upon privilege elevation (e.g., entering sudo mode or admin dashboard).
   - **Remember-Me Tokens:** Inspect long-lived tokens with **Sequencer** — confirm ≥128 bits entropy, hashed storage (no raw DB token leaks), and revocation on password change.
3. **Password Change & Account Recovery:**
   - Does changing the password require the **current password**?
   - Does resetting or changing the password immediately **revoke all other active sessions & refresh tokens**? (Test by holding Session B in Repeater, resetting password via Session A, then replaying Session B!)
   - Does the reset token expire promptly (e.g., 15–60 min), invalidate immediately after **one use**, and invalidate older tokens when a new reset is requested?
4. **Account Deletion, Ban & Logout:**
   - Click Logout, then replay the captured cookie/JWT in Repeater. Client-side cookie deletion without server-side session invalidation leaves hijacked tokens usable indefinitely!
5. **Admin "Impersonate User" Features:**
   - Verify low-priv users cannot invoke the impersonation endpoint directly, and confirm exiting impersonation properly restores state without leaving mixed privileges.

---

## 4.8 Worked Example: Step-by-Step JWT Verification Checklist in Burp

When you encounter `Authorization: Bearer eyJhbGciOi...`:

```text
Step 1: Decode header & payload (Burp Inspector or JWT Editor)
        ├─ Record: alg, typ, kid, jku, jwk, x5u, iss, aud, sub, role, exp, iat, nbf
        └─ Check: Does payload leak sensitive PII, internal emails, or password hashes?

Step 2: Structural & Expiry Checks (Repeater)
        ├─ Replay an expired token (exp < now) → Does API reject it?
        ├─ Modify a claim character WITHOUT changing signature → Still accepted? (Missing verify!)
        └─ Strip the Authorization header completely → Fallback to anon/default?

Step 3: Algorithm & Key Handling Checks
        ├─ Does server reject alg: "none" (and case variants "None", "NONE")?
        ├─ Is signing algorithm pinned server-side (preventing RS256 -> HS256 key confusion)?
        ├─ If kid exists: verify strict allowlist lookup (no path traversal or SQL string concat!)
        └─ Check jku / jwk / x5u: server MUST ignore untrusted inline keys or arbitrary URLs!

Step 4: Cross-Environment & Cross-Service Claims
        ├─ Confirm aud (audience) binds token to THIS API service (not another microservice!)
        ├─ Confirm iss (issuer) matches the trusted auth server strictly
        └─ Check revocation / logout behavior for long-lived JWTs (>15 min access tokens)
```

### Lab 4.4: Session Fixation, Logout Replay & Multi-Session Revocation Audit
- **Environment:** OWASP Juice Shop / DVWA / PortSwigger Authentication Labs.
- **Your Mission:** Prove whether sessions rotate on login and revoke cleanly across devices on password change and logout.
- **Steps:**
  1. Capture a fresh unauthenticated request (record initial cookie, if any) and the subsequent `POST /login` response. Compare cookies side-by-side.
  2. Open **two separate sessions** (`Session A` and `Session B`) for your own test user. Capture an authenticated `GET /profile` request from `Session B` inside **Repeater**.
  3. In `Session A`, click **Log out** (or change password).
  4. Immediately replay `Session B`'s `GET /profile` inside Repeater. Record whether the server properly returns `401 Unauthorized` or continues serving `200 OK`.

---

## 4.9 Teacher's Corner: Everyday Analogies That Make Auth & Access Control Click Forever

If you ever mix up **authentication**, **authorization**, **JWT**, and **OAuth**, picture checking into a hotel:

- **Authentication (A07)** is showing your passport at the front desk so the clerk confirms *you really are Alex*.
- **Authorization (A01)** is the magnetic keycard deciding *which doors open* — Room 304 yes, Room 305 no, Manager's Office definitely no! An **IDOR** happens when the lock checks *"Is this a real hotel keycard?"* without checking *"Is it assigned to Room 305?"*
- **A JWT** is a **tamper-evident wristband**. Instead of walking back to the front desk every time you want to enter the pool, the staff reads the date and room tier printed right on your wristband and checks the hologram sticker (the **cryptographic signature**).
  - `alg: none` is erasing the hologram and claiming *"Oh, this wristband doesn't need one!"*
  - Weak HMAC secret is using a hologram stamp anyone can buy online and print at home.
  - Missing signature check is a lifeguard who reads `"VIP: true"` without ever glancing at the hologram!
- **OAuth 2.0** is a **valet car key**. You let a third-party app park your car (read your calendar or email) without handing over your house keys (your password). The `redirect_uri` is *which driveway* the valet drives the car back to — and if an attacker tricks the valet into delivering it to *their* driveway, they grab the key!

### The Honest Accuracy Check on Access Control & JWT
- **Are UUIDs a fix for IDOR?** *No.* UUIDv4 makes guessing harder, which is helpful defense-in-depth, **not** authorization. If a UUID ever appears in an email, screenshot, URL log, or GraphQL response, the missing ownership check is still wide open.
- **Does `alg: none` still work everywhere?** On modern maintained libraries (like current `jsonwebtoken`, `PyJWT`, `jose`), `alg: none` is rejected by default unless a developer explicitly disabled verification or allowed it. Treat it as a quick sanity check, not a guaranteed silver bullet.
- **Does changing a response from `403` to `200` in Proxy Intercept hack the server?** Almost never! Students love flipping `{"isAdmin":false}` to `{"isAdmin":true}` in a browser response and cheering when the admin menu appears. Remember my rule: **changing what *your* browser displays proves nothing unless the *server* actually returns secret data or performs the admin action when you click a button.**

---

## 4.10 Annotated Code Comparison: Why Access Control Fails in Practice

```http
# User A (org_id=104) requests User B's (org_id=105) team invite link in Repeater:
POST /api/orgs/105/invites HTTP/1.1
Host: app.target.test
Authorization: Bearer <USER_A_ORG_104_TOKEN>
Content-Type: application/json

{"email":"my-alt-test@example.test","role":"admin"}
```

```js
// VULNERABLE: Checked authentication (requireAuth), forgot tenant + role authorization!
app.post('/api/orgs/:orgId/invites', requireAuth, async (req, res) => {
  const invite = await db.invites.create({
    data: { orgId: Number(req.params.orgId), email: req.body.email, role: req.body.role }
  });
  return res.status(201).json(invite);
});

// FIXED: Verify caller actually belongs to :orgId AND holds ADMIN/OWNER role server-side!
app.post('/api/orgs/:orgId/invites', requireAuth, async (req, res) => {
  const targetOrgId = Number(req.params.orgId);
  if (req.user.orgId !== targetOrgId || !['ADMIN', 'OWNER'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  const safeRole = req.body.role === 'member' ? 'member' : 'viewer'; // allowlist assignable roles
  const invite = await db.invites.create({
    data: { orgId: targetOrgId, email: String(req.body.email), role: safeRole }
  });
  return res.status(201).json(invite);
});
```
*(See Module 20 for 5 complete end-to-end worked case studies combining Burp Repeater diffs with backend patches.)*

---

## 4.11 Cookie Manipulation & Cookie Security Flaws

Whenever an application trusts a cookie's **value** to decide *who you are*, *what role you have*, or *what price you pay* — without verifying a cryptographic signature or looking it up on the server — you have **cookie manipulation**.

### 5 Classic Cookie Manipulation Patterns (Test in Repeater + Decoder)
1. **Plaintext Privilege / Identity Cookies:**
   - Look for cookies like `admin=false`, `role=user`, `userId=1042`, `isLoggedIn=0`, or `plan=free`.
   - Change `admin=false` → `admin=true` or `userId=1042` → `userId=1043` in Repeater and check if the response changes!
2. **Encoded Cookies (Base64 / URL / Hex / JSON):**
   - Highlight the cookie value in Burp and check the **Inspector** panel (or send to **Decoder** → Smart Decode).
   - Example: `profile=eyJ1c2VyIjoiYWxpY2UiLCJyb2xlIjoidXNlciJ9` decodes cleanly to `{"user":"alice","role":"user"}`. Try swapping `"role":"admin"`, re-encoding, and sending!
   - *Watch out for serialization prefixes* (`O:4:"User"...` in PHP, `rO0AB...` in Java) — those point toward **Insecure Deserialization** (Module 7.4).
3. **Weak or Forged Signed Cookies / JWTs:**
   - If a cookie has three dot-separated parts (`eyJ... . eyJ... . sig`), it's likely a JWT — audit it with §4.4!
   - If a cookie uses a short HMAC/hash, test whether modifying the payload while keeping the old signature is rejected (or whether removing the signature parameter still passes).
4. **Session Fixation & Stale Cookie Reuse:**
   - Compare the session cookie *before* and *after* login — if it stays identical, an attacker who plants a cookie before login can hijack the account after login!
   - After logging out, replay the old cookie in Repeater. If it still returns `200 OK` with private data, the server only cleared the browser cookie without revoking the session server-side.
5. **Cookie Tossing & Overly Broad `Domain` / Missing Flags:**
   - If an app sets cookies with `Domain=.example.com`, any compromised subdomain (`blog.example.com`) can read or plant colliding cookies into `app.example.com` (cookie tossing).
   - Always check `Set-Cookie` for missing `HttpOnly`, `Secure`, and `SameSite` flags (see the table in **Module 1.8**).

### Quick Worked Example: Why Unsigned Cookies Fail
```http
GET /admin/dashboard HTTP/1.1
Host: lab.example.test
Cookie: session=k9X2pLm7; role=YWRtaW4=
```
Here `YWRtaW4=` is simply Base64 for `admin`. **Base64 is encoding, NOT encryption or security!** Anyone can produce it in one second.

**How developers fix cookie manipulation properly:**
- Store sensitive state (user ID, role, cart price, permissions) **on the server** tied to a high-entropy random opaque session ID (128+ bits of randomness).
- If a cookie *must* carry data on the client, sign it with a server-side secret (**HMAC-SHA256 / JWT**) or authenticated encryption — and **always verify the signature** before trusting a single byte.
- Rotate the session ID on login/privilege change, invalidate it server-side on logout, and set `Secure; HttpOnly; SameSite=Lax` (or `Strict` for high-security apps).

---

## Go Do This Before Moving On

Access control bugs pay the single highest share of beginner bounties — **put in real reps right now**:
1. **Go finish at least 6 Access Control labs** (Apprentice + Practitioner) on **[PortSwigger Web Security Academy](https://portswigger.net/web-security/alllabs)** *without* peeking at the solution first. Set a 20-minute timer before reading a hint!
2. **Do 3 JWT labs and 2 OAuth labs** in the same portal so decoding claims and checking `redirect_uri`/`state` becomes completely automatic.
3. **Install the `Autorize` extension** (BApp Store) on a local **[OWASP crAPI](https://github.com/OWASP/crAPI)** or Juice Shop instance, log in as User A + User B, and watch how fast cross-user endpoints light up when you browse normally.
4. **Log out of your lab app and replay your last Repeater request.** Write down whether the server revoked the session immediately or kept accepting the old cookie/JWT.


