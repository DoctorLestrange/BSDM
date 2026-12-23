# Module 20: The First Paid Bug Bounty Playbook & Worked End-to-End Case Studies

This is the bridge between *"I finished reading a book"* and **"I just got my first bounty payout email."**

Many smart people study web security for a year and still get zero bounties — not because they lack intelligence, **but because they pick overcrowded targets, bounce every 20 minutes, stop short of proving real impact, or miss how real bugs actually look in Burp.** Let's fix all four habits permanently right now.

---

## 20.1 Picking a Program Where You Can Actually Win Your First Bounty

Avoid spending your first month hammering **Google, Apple, Meta, or top-5 public programs** that have absorbed 20,000+ researcher submissions for a decade.

### Smart Target-Selection Checklist
- **Look for newly launched or freshly updated scopes** (a company just added a new subdomain, mobile app, billing dashboard, or API v2!).
- **Look for multi-tenant B2B SaaS** offering a free trial where you can create **2 separate organizations** (`Org A` with 2 roles: Admin + Member, and `Org B` with 1 Admin). *Multi-role SaaS = IDOR/BOLA heaven!*
- **Check response speed & triage health:** On HackerOne, Bugcrowd, Intigriti, or YesWeHack, look for **fast time-to-first-response (< 7 days)**, clear **in-scope wildcard or named assets**, and **fair duplicate/bounty ratio**.
- **Read the Out-of-Scope section TWICE:** Never waste 6 hours hunting missing SPF records, clickjacking on static login pages, self-XSS, or rate-limit bugs explicitly excluded!
- **Start with 1–2 VDPs (Vulnerability Disclosure Programs) for confidence** (optional), then commit **14 full days** to one paid BBP (Bug Bounty Program) with rich features!

---

## 20.2 The 7-Day Single-Target Hunt Plan (With Burp Suite)

| Day | Exact Goal | Burp Tools Used | What Success Looks Like |
| :---: | :--- | :--- | :--- |
| **Day 1** | Read scope, create **3 accounts** (`Org A Admin`, `Org A Member`, `Org B Admin`), configure Burp Scope + exclusions | Target → Scope, Proxy (**Intercept OFF**) | Clean sitemap with zero out-of-scope noise |
| **Day 2** | Click **every single feature** like a paying customer: uploads, exports, invites, webhooks, billing, search, SSO | Proxy History, Organizer, Logger | 15–30 interesting endpoints saved to **Organizer** with notes |
| **Day 3** | Map **JavaScript bundles** + hidden routes/roles/feature flags | Proxy History filter (`.js`), Search, LinkFinder | Full list of undocumented API routes & parameters |
| **Day 4** | **Horizontal & Vertical Access Control Day:** Test every object ID (`id`, `uuid`, `slug`, `key`) across Org A ↔ Org B ↔ Member ↔ Logged Out | Repeater, Autorize / Auth Analyzer | Complete matrix of checked endpoints |
| **Day 5** | **Workflow, Billing & Logic Day:** Negative quantities, state skips, email/invite flows, presigned URLs, race conditions | Repeater (**Send group in sequence**), Comparer | Every state-changing flow stress-tested safely |
| **Day 6** | **Injection, SSRF, XSS & Client-Side Day:** Target *only* custom params, PDF/export generators, webhooks, search, rich text | Repeater, Collaborator, DOM Invader | Verified contexts without noisy mass scanning |
| **Day 7** | **Stop hunting. Audit your notes.** Chain Low findings, re-verify reproductions from scratch, write 1–2 crisp reports | Organizer, Comparer | Clean, minimal, triage-proof report submitted |

---

## 20.3 Five Complete Worked End-to-End Case Studies (Fictionalized Training Scenarios)

Every scenario below traces **the exact journey from normal browsing → Burp discovery → vulnerable backend code → root-cause fix → paid report framing.**

---

### Case Study 1: Cross-Tenant Invoice Export IDOR (`High` — Classic First Paid Bounty!)

#### 1. How You Notice It in Burp
While walking a B2B SaaS app ("Ledgerly") on **Day 2**, you click **Export PDF** on Invoice `#4102` inside **Org A**:
```http
POST /api/v2/exports/invoice HTTP/1.1
Host: app.ledgerly.test
Authorization: Bearer <ORG_A_TOKEN>
Content-Type: application/json

{"invoiceId":4102,"format":"pdf"}
```
Response:
```http
HTTP/1.1 200 OK
Content-Type: application/json

{"downloadUrl":"https://app.ledgerly.test/api/v2/downloads/exp_9f8a1c"}
```
Notice how `GET /api/v2/invoices/4102` properly returned `403 Forbidden` when you swapped IDs earlier — **so most hunters stopped checking invoices!** You didn't stop: you checked the **export endpoint** too!

#### 2. The Repeater Test (Org A → Org B's Invoice `#4105`)
```http
POST /api/v2/exports/invoice HTTP/1.1
Host: app.ledgerly.test
Authorization: Bearer <ORG_A_TOKEN>
Content-Type: application/json

{"invoiceId":4105,"format":"pdf"}
```
**Unexpected Result:** `200 OK` with a fresh `downloadUrl` containing **Org B's** billing address, line items, and totals!

#### 3. What the Developer Actually Wrote Wrong (vs. The Fix)
```js
// VULNERABLE: Looked up invoice by primary key without checking session.orgId!
app.post('/api/v2/exports/invoice', requireAuth, async (req, res) => {
  const invoice = await db.invoices.findUnique({ where: { id: Number(req.body.invoiceId) } });
  if (!invoice) return res.status(404).json({ error: 'Not found' });
  const exportJob = await renderPdfAndSave(invoice);
  return res.json({ downloadUrl: `/api/v2/downloads/${exportJob.id}` });
});

// FIXED: Scope query strictly to BOTH invoiceId AND req.user.orgId!
app.post('/api/v2/exports/invoice', requireAuth, async (req, res) => {
  const invoice = await db.invoices.findFirst({
    where: { id: Number(req.body.invoiceId), orgId: req.user.orgId }
  });
  if (!invoice) return res.status(404).json({ error: 'Not found' });
  const exportJob = await renderPdfAndSave(invoice);
  return res.json({ downloadUrl: `/api/v2/downloads/${exportJob.id}` });
});
```
**Why it paid out:** Real cross-tenant PII & financial data leak, clean 2-account proof (`Org A` reading `Org B`'s dummy test invoice), zero real customer records touched!

---

### Case Study 2: Password-Reset Token Leak via `X-Forwarded-Host` (`High`)

#### 1. How You Notice It in Burp
You send `POST /auth/reset-password` for **your own test account** (`hunter+a@example.test`) in Repeater and add a synthetic header:
```http
POST /auth/reset-password HTTP/1.1
Host: app.acme.test
X-Forwarded-Host: canary-9f2.collab.example
Content-Type: application/json

{"email":"hunter+a@example.test"}
```
#### 2. What Arrives in Your Own Inbox
```text
Click to reset your password:
https://canary-9f2.collab.example/reset?token=7b9e41d0f2a...
```
#### 3. Vulnerable Code vs. Fix
```python
# VULNERABLE: Trusts attacker-controlled proxy header for link generation
host = request.headers.get("X-Forwarded-Host", request.host)
reset_url = f"https://{host}/reset?token={token}"

# FIXED: Canonical configured origin ONLY
reset_url = f"{settings.PUBLIC_APP_URL}/reset?token={token}"
```
**Key Triage Tip:** Prove it works using **only your own email account** + include a redacted screenshot of the received email link. Explain clearly how one click by a target leaks the single-use reset token enabling full account takeover (ATO).

---

### Case Study 3: Free-Plan Privilege Escalation via Next.js Server Action / Mass Assignment (`High`)

#### 1. How You Notice It in Burp
You invite yourself as a **Viewer** into **Org A** and update your own display name inside Profile Settings. In **Proxy → HTTP history**, you spot:
```http
PATCH /api/v1/members/me HTTP/1.1
Host: app.teamhub.test
Cookie: session=<VIEWER_COOKIE>
Content-Type: application/json

{"displayName":"Sam Viewer"}
```
Response returns the full user object — **including `"role":"viewer"` and `"canManageBilling":false`!**
#### 2. The Repeater Test
```http
PATCH /api/v1/members/me HTTP/1.1
Host: app.teamhub.test
Cookie: session=<VIEWER_COOKIE>
Content-Type: application/json

{"displayName":"Sam Viewer","role":"admin","canManageBilling":true}
```
Response: `200 OK` with `"role":"admin","canManageBilling":true`! Replaying `DELETE /api/v1/projects/12` (previously `403 Forbidden`) now succeeds!

#### 3. Vulnerable Code vs. Fix
```ts
// VULNERABLE: Passed raw request body into ORM update!
await prisma.member.update({ where: { id: session.memberId }, data: req.body });

// FIXED: Explicit allowlist DTO / Zod schema containing ONLY user-editable fields
const safe = z.object({ displayName: z.string().min(1).max(80) }).parse(req.body);
await prisma.member.update({ where: { id: session.memberId }, data: safe });
```

---

### Case Study 4: Stored XSS via SVG Upload on Same-Origin Storage (`Medium` → `High`)

#### 1. How You Notice It in Burp
Avatar upload restricts extensions to `.png`/`.jpg` in the UI `<input accept="image/*">`. In Repeater, you test a harmless `.svg` containing minimal text marker + probe script on **your own test workspace**:
```http
POST /api/uploads/avatar HTTP/1.1
Host: app.collabnote.test
Cookie: session=<USER_A_COOKIE>
Content-Type: multipart/form-data; boundary=----B

------B
Content-Disposition: form-data; name="file"; filename="test.svg"
Content-Type: image/svg+xml

<svg xmlns="http://www.w3.org/2000/svg" onload="alert(document.domain)"/>
------B--
```
The server accepts it (`201 Created`) and serves it directly from `https://app.collabnote.test/uploads/test-8f2a.svg` with:
```http
HTTP/1.1 200 OK
Content-Type: image/svg+xml
# Notice: NO Content-Disposition: attachment and NO nosniff!
```
#### 2. Vulnerable Code vs. Fix
```js
// VULNERABLE: Trusted client Content-Type and served active SVG inline on main origin
// FIXED:
// 1. Validate magic bytes on server (allowlist raster PNG/JPEG/WebP only — re-encode via Sharp!)
// 2. Store with random UUID filename on an isolated cookieless domain (e.g., usercontent.example)
// 3. Send Content-Disposition: attachment + X-Content-Type-Options: nosniff
```

---

### Case Study 5: Single-Packet Coupon Double-Redemption Race Condition (`Medium` / `High`)

#### 1. How You Notice It in Burp
Applying promo code `WELCOME10` grants `$10` credit once, then returns `409 Conflict: Already redeemed`.
#### 2. The Repeater Test
1. Duplicate the `POST /api/credits/redeem` tab **10 times** inside a Repeater Tab Group.
2. Select **Send group in parallel (single-packet attack)** over HTTP/2.
3. Result: **6 of 10** requests return `200 OK` and your test balance jumps from `$0` to `$60`!
#### 3. Vulnerable Code vs. Fix
```sql
-- VULNERABLE (Check-then-act race window in app code):
-- SELECT count(*) FROM redemptions WHERE user_id=10 AND code='WELCOME10';  -- sees 0!
-- INSERT INTO redemptions ...;
-- UPDATE wallets SET balance = balance + 10 WHERE user_id=10;

-- FIXED (Unique DB constraint + single atomic transaction!):
-- ALTER TABLE redemptions ADD CONSTRAINT uq_user_code UNIQUE (user_id, code);
-- Wrap INSERT + UPDATE inside one DB transaction; on unique violation -> rollback & return 409!
```

---

## 20.4 Guided Lab Verification Key (Self-Check Your Practice!)

Use this answer key across the book's core labs to confirm you didn't fall for a false positive:

| Lab Series | What Real Proof Looks Like | Common Beginner False Positive |
| :--- | :--- | :--- |
| **Modules 1–2 (Setup & Workflow)** | Intercept OFF while mapping; Scope excludes `/logout`; Bambda filters live without errors | Accidentally testing an out-of-scope CDN/analytics host or losing your session hitting `/logout` |
| **Module 3 (Recon)** | Valid hidden API route returning `401`/`403`/`200` JSON or genuine internal secret | Reporting a **public client-side Firebase/Maps/Stripe publishable key** as a "Critical secret leak" |
| **Module 4 (Access Control / JWT / OAuth)** | `Org A` session reading/modifying **Org B's actual dummy data**; `alg: none` accepted with modified `sub` | Reporting a `404` vs `403` difference with zero data leaked, or a **non-exploitable self-IDOR** |
| **Module 5 (Injection)** | Repeatable boolean length/body diff (`AND '1'='1'` vs `'1'='2'`) OR 3× interleaved 5s delay OR Collaborator DNS hit | Reporting a single 5s slow network spike as "Blind SQLi" or a generic `400 Bad Request` WAF block |
| **Module 6 (Client-Side)** | Script actually executes in target **origin** (not `sandbox` iframe or `text/plain`), or CORS reflects `evil.example` **with** `Credentials: true` | Reporting **Self-XSS**, or `ACAO: *` with `Allow-Credentials: false` as "Account Takeover" |
| **Module 7 (Server-Side & Logic)** | Collaborator hit proving server fetched your URL, or actual cross-user balance/state violation | Reporting a `200 OK` upload response where the server silently renamed `.svg` to `.png` or returned `attachment` |
| **Module 8 (Modern Protocols)** | Clean HTTP/2 `single-packet` double-spend; Cache `MISS` → clean-request `HIT` with `?cb=` | Forgetting `?cb=` cache-buster (testing on real users!) or trusting Repeater without checking **Logger** |
| **Modules 11–14 (SSO, Crypto, Mobile, Parsers)** | Replayed SAML/OIDC assertion minting a new session; identical 16B ECB blocks across 2 controlled inputs; median timing gap over 5–10 interleaved pairs | Claiming Base64 is "weak encryption", claiming 1 single slow request is a timing bug, or mistaking Android 7+ CA distrust for a broken proxy |
| **Modules 15–19 (Stacks, Browser, Cloud, Montoya)** | Cross-tenant Server Action/presigned URL confirmed with 2 test accounts; `window.appConfig` visibly clobbered; `TenantScope Guard` JUnit tests `3/3` green | Downloading massive real heapdumps/buckets instead of stopping at minimal harmless PoC verification |

---

## 20.5 Your Final First-Bounty Checklist Before Hitting "Submit"

- [ ] **In Scope?** Asset matches the program's exact allowed domain/wildcard list.
- [ ] **Minimal Harm?** Tested strictly with your own test accounts and harmless PoC markers (`?cb=`, `org-b` dummy record, benign canary).
- [ ] **Reproducible Cold?** Re-ran every step from a clean browser/Repeater tab and confirmed identical behavior.
- [ ] **Exact Impact?** One clear sentence explaining *what an attacker gains* (don't inflate Low to Critical!).
- [ ] **Copy-Paste HTTP Evidence?** Included raw request + response (with your own tokens redacted!).
- [ ] **Root-Cause Fix?** One brief, accurate paragraph explaining *how developers should fix it* (devs love helpful reports!).
- [ ] **Patience & Professionalism:** Wait calmly for triage; reply politely with extra logs if asked — never argue angrily over severity!

Now close the study tab, open Burp Suite, pick **one** healthy multi-tenant program, and start **Day 1**. Your first paid bug is waiting behind a boring button nobody else bothered to inspect.
