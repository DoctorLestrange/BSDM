# Module 10: Bug Hunting Workflow, Professional Pentesting & High-Impact Reporting

Technical skill gets you **to** the bug. Methodology, chaining, ethics, and crisp communication turn that bug into **bounties, promotions, and trusted client relationships**.

---

## 10.1 End-to-End Professional Engagement Workflow

```text
1. Pre-Engagement & Scoping
   └─ Written authorization, ROE, out-of-scope exclusions, test accounts (Admin / User A / User B)
2. Passive Walkthrough & Mapping
   └─ Intercept OFF, walk every role & workflow, mine JS bundles, save Organizer notes
3. Targeted Automated Baseline (Optional)
   └─ Throttled Resource Pool, BChecks, Autorize, Param Miner, passive checks
4. Deep Manual Testing (80% of your hours!)
   └─ Auth/JWT/OAuth → Access Control/IDOR → Logic/Races → Injection → Client-Side → SSRF/Files → Smuggling/Cache
5. Vulnerability Chaining & Impact Escalation
   └─ Prove realistic maximum business impact with minimal harmless PoC
6. Verification & Clean Report Drafting
   └─ Re-run exact HTTP request from a clean state; redact secrets/PII; record remediation
7. Retest & Sign-Off
   └─ Verify fix + bypass variants (case/encoding/alternate method/v1 API!)
```

### Bug Bounty vs Enterprise Penetration Testing

| Dimension | Bug Bounty Hunting | Professional Web Pentest |
| :--- | :--- | :--- |
| **Goal** | Find *novel, high-impact, unique* vulnerabilities quickly | Achieve *broad, systematic coverage* across every in-scope asset |
| **Low-Severity Findings** | Often Informative / N/A unless chained | Always documented with remediation guidance & defense-in-depth |
| **Scope Changes** | Strict program policy; avoid duplicates by digging deeper | Fixed SOW dates, kickoff call, direct slack/email with engineers |
| **Key Metric** | Impact × Uniqueness (depth over breadth!) | Completeness × Reproducibility × Clear Risk Prioritization |

---

## 10.2 The Vulnerability Chaining Playbook (Low + Low = Critical)

Experienced hunters rarely submit standalone "Informational" findings. They chain two modest behaviors into a dramatic, undeniable **Account Takeover (ATO)** or **Remote Takeover**:

- **Open Redirect** *(Low)* + **OAuth `redirect_uri` Prefix Check** *(Medium)* → **1-Click Account Takeover** *(Critical)*
- **CORS `null` Origin** *(Medium)* + **Missing CSRF on Profile Read** → **Cross-Site API Key / PII Theft** *(High)*
- **Self-XSS** *(N/A)* + **CSRF on Profile Edit** *(Medium)* → **Stored XSS Affecting Any Visitor** *(High)*
- **Subdomain Takeover** *(Medium)* + **Wildcard Cookie Scope / OAuth Trust** → **Full Session Hijacking** *(Critical)*
- **Information Disclosure (Internal Route / Stack Trace)** *(Low)* + **Blind SSRF** *(Medium)* → **Verified Internal Admin Panel / Metadata Read** *(Critical)*
- **CRLF Header Injection** *(Low)* + **Cache Poisoning** *(High)* → **Persistent Site-Wide Stored XSS** *(Critical)*
- **IDOR on Reset Token Generation** + **Host Header Poisoning** → **Zero-Interaction Admin ATO** *(Critical)*

---

## 10.3 Top 10 Mistakes That Get Bug Reports Closed as N/A / Duplicate

1. **Submitting scanner output verbatim** without proving real exploitability or understanding business impact.
2. **Claiming "Clickjacking" or "Missing CSP/HSTS" or "DMARC"** on static/low-impact pages.
3. **Theoretical findings with no PoC:** "This parameter *might* be vulnerable to SQLi because I got a 500 error." (Wait: a real crash might be A10:2025, not SQLi — prove what actually happened!)
4. **Testing Self-XSS or Logout CSRF** without a cross-user delivery vector.
5. **Leaking real user data** in screenshots instead of creating two of your own test accounts (`hunter-a@`, `hunter-b@`).
6. **Forgetting to include the *exact* raw HTTP request** (triagers need to copy-paste straight into Repeater and reproduce in 60 seconds!).
7. **Overstating severity** (calling an open redirect "Critical" hurts credibility with triage teams).
8. **Missing the target's actual remediation context** — e.g., reporting a published client-side Firebase key with locked Firestore rules as a "Critical secret leak."
9. **Not stripping personal/auth cookies** or exposing your own session tokens in public writeups.
10. **Running aggressive automated fuzzers** that degrade availability and violate program Rules of Engagement.

---

## 10.4 Triage-Proof Professional Report Template (Copy-Paste Markdown)

````markdown
## [Severity: Critical/High/Medium/Low] Short Clear Title (Impact + Root Cause)

### Metadata
- **Asset / Endpoint:** `POST https://app.target.example/api/v2/invoices/export`
- **Vulnerability Class:** Broken Access Control / IDOR (CWE-639 · OWASP A01:2025)
- **CVSS v3.1 / v4.0:** 8.1 High (`CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:N`)
- **Affected Roles:** Any authenticated standard user

### Summary
One concise paragraph stating what is broken, who can exploit it, and the concrete business impact in plain English.

### Root Cause
Explain *why* the vulnerability exists (e.g., "The endpoint fetches the invoice by client-supplied `invoiceId` without verifying that `invoice.orgId === session.orgId`.").

### Steps to Reproduce (Minimal Safe PoC)
1. Create two separate test accounts: **User A** (`org_id: 101`) and **User B** (`org_id: 202`).
2. As **User B**, create a dummy invoice containing non-sensitive marker text `POC_TEST_B` and note its ID (`10482`).
3. As **User A**, send the following request (replace `<USER_A_TOKEN>` with User A's session token):

```http
POST /api/v2/invoices/export HTTP/1.1
Host: app.target.example
Authorization: Bearer <USER_A_TOKEN>
Content-Type: application/json

{"invoiceId": 10482, "format": "json"}
```

### Observed Result
HTTP `200 OK` returns User B's invoice data across tenant boundaries:

```json
{"invoiceId": 10482, "orgId": 202, "note": "POC_TEST_B"}
```

### Expected Result
HTTP `403 Forbidden` (or `404 Not Found` to prevent ID enumeration) without returning cross-tenant data.

### Business Impact
Any authenticated user can read invoices belonging to other organizations by iterating numeric `invoiceId` values (or supplying leaked UUIDs), leading to large-scale confidentiality loss.

### Remediation
1. Enforce server-side object-level authorization on every read/write/export handler (`WHERE id = ? AND org_id = ?`).
2. Apply consistent authorization checks across all API versions (`/v1/`, `/v2/`, GraphQL, export jobs).
3. Add automated multi-tenant authorization integration tests in CI.
4. *(Defense-in-depth)* Migrate sequential integer IDs to UUIDv4 (not a replacement for authorization!).

### Retest Checklist
- [ ] User A receives `403`/`404` on `/v2/invoices/export`
- [ ] Check `/v1/`, `GET`, `HEAD`, and alternate `Content-Type` representations
- [ ] Verify batch export endpoints enforce per-item ownership
````

---

## 10.5 Career Readiness Roadmap

### Industry Certifications Worth Considering
- **BSCP (Burp Suite Certified Practitioner)** — Practical, hands-on PortSwigger exam directly matching Modules 2–8. Best ROI certification for web testing!
- **eWPTX / CBBH (HTB)** — Strong applied exploitation practice across modern APIs and bypasses.
- **OSWE / WEB-300** — White-box source-code auditing + advanced exploit chaining (ideal step after mastering black-box Burp testing).

### Building a Hiring-Ready Portfolio
1. Maintain **sanitized lab writeups** (PortSwigger, HTB, CTFs, or publicly disclosed HackerOne reports) demonstrating methodology, Burp screenshots, and remediation insight — *never* publish confidential client data.
2. Open-source 2–3 original **BChecks** or **Bambdas** solving real-world testing friction.
3. Practice **explaining vulnerabilities in 2 sentences to a non-technical executive**: impact first, fix second, zero jargon!

### Common Technical Interview Questions
- *"Walk me through how you would test an API endpoint `POST /api/v1/transfer` from scratch."*
- *"Explain the exact difference between Same-Origin Policy, CORS, and CSRF."*
- *"How do `SameSite=Lax` cookies still allow certain CSRF attacks?"*
- *"Why does HTTP/2 downgrade enable request smuggling even when HTTP/2 frames bodies explicitly?"*
- *"How do you prove a Blind Time-Based SQLi safely without causing DoS or relying on a single slow packet?"*
- *"If a client fixes an IDOR on `/api/v2/users/{id}`, what bypasses do you test during retest?"*

---

## Practical Lab

### Lab 10.1: Writing a Chained Critical Report
- **Your Mission:** Combine two medium/low findings from your lab work (e.g., an IDOR or CORS flaw + missing CSRF or Open Redirect + OAuth) into one executive-ready Markdown report using the template in §10.4.
- **Acceptance Criteria:**
  1. Triager can reproduce using only your pasted raw HTTP requests and steps.
  2. Severity rating accurately matches real-world business impact.
  3. Remediation fixes the *root cause*, not just the symptom/payload.
  4. Includes a concrete retest checklist covering bypass variants.

---

## 10.6 Time-Boxing & Anti-Burnout Methodology for Real Hunts

Most beginners fail at bug bounty hunting not because they lack payload knowledge, but because they spend 10 hours running noisy scanners on the same homepage every other hunter checks.

### The 8-Hour Deep Target Routine
| Time Block | Focus | Burp Tool Used |
| :--- | :--- | :--- |
| **Hour 1** | Scope verification, create Admin/User-A/User-B, walk *every* feature | Proxy (Intercept OFF), Organizer |
| **Hour 2** | JavaScript bundle & source-map mining, OpenAPI/GraphQL discovery | Target Search, Bambdas |
| **Hour 3–4** | Multi-account **IDOR/BOLA, BFLA, Mass Assignment, Cross-Tenant** | Repeater, Autorize, Comparer |
| **Hour 5** | Auth lifecycle, MFA, Reset, **JWT / OAuth / SAML** | Repeater, JWT Editor, SAML Raider |
| **Hour 6** | **Business logic, Checkout, Bulk ops, Single-Packet Race Conditions** | Repeater Tab Groups |
| **Hour 7** | Targeted **Injection, SSTI, XXE, SSRF, Uploads, Client-Side (XSS/CORS/CSRF)** | Repeater, DOM Invader, Collaborator |
| **Hour 8** | Chaining, re-verifying PoCs from scratch, cleaning & writing crisp reports | Repeater, Organizer → Markdown |

### How to Pick Uncrowded Attack Surface on Bug Bounty Programs
1. **Newly launched features & acquisitions** (check changelogs, release notes, mobile app updates!).
2. **B2B / Multi-tenant SaaS workspaces** (requires creating 2 free orgs — filters out 80% of lazy automation hunters!).
3. **Complex integrations:** Webhooks, PDF/CSV exporters, SSO/SCIM settings, GraphQL APIs, mobile backends.
4. **Old forgotten subdomains & `v1` APIs** referenced inside JS bundles rather than main docs.

---

## 10.7 Retesting & Executive Communication Playbook

A professional pentester is judged twice: once on the initial report, and **again during retest**.

### Retest Discipline (Never Rubber-Stamp a Fix!)
When a developer says *"Fixed in commit `a91c2f` — please retest"*:
1. Re-send the **exact original PoC request** first — confirm it now fails safely (`401`/`403`/`404` or sanitized output).
2. Immediately test **5 bypass variants** depending on the vulnerability class:
   - Access Control → alternate HTTP method (`GET`/`HEAD`/`PUT`), `/v1/` path, `..;/` normalization, bulk endpoint, export worker.
   - SSRF → decimal/IPv6/redirect, uppercase scheme, alternate DNS alias.
   - XSS → alternate attribute/JS context, entity encoding, DOM sink variant.
   - CSRF → omit token, swap token across test accounts, `GET` method switch, `text/plain` JSON form.
   - Race Condition → re-run **HTTP/2 Single-Packet Attack** (20 parallel streams) — confirm DB constraint blocks duplicate commits!
3. Confirm the fix didn't **break another layer** (e.g., returning `403` with sensitive JSON body still attached!).

### Writing a 2-Sentence Executive Summary (Board / VP Ready)
> *Weak:* "We found CWE-639 in `/api/v2/invoices/export` where `invoiceId` lacked a JPA ownership predicate."
>
> *Strong:* "Any authenticated customer could download other organizations' PDF invoices simply by changing an invoice number in an API request. Restricting export lookups to the caller's verified organization eliminates this cross-tenant data exposure across all API versions."

### Lab 10.2: Full 8-Hour Mock Assessment Simulation (Self-Graded)
- **Environment:** OWASP Juice Shop or OWASP crAPI (local Docker).
- **Your Mission:** Run the full workflow end-to-end as a simulated client engagement.
- **Deliverables:**
  1. Target Scope config + Organizer threat-model worksheet.
  2. At least **3 verified findings** across different OWASP Top 10:2025 categories (each backed by exact raw HTTP request/response evidence).
  3. One **1-page executive summary** prioritizing findings by business risk and concrete remediation order.

---

## 10.8 Teacher's Corner: Your First Real Bug (And Dealing With Impostor Syndrome)

I want to finish Module 10 with a conversation every web security tester needs to hear.

Your **first duplicate** stings. Your **first N/A** makes you wonder if you're actually cut out for this. And scrolling social media seeing people post massive bounties every week can convince you that everyone else finds critical bugs effortlessly while you stare at `403 Forbidden` pages for four hours.

**Here is the truth:** Every single respected hunter and senior pentester spends **most** of their hours hitting dead ends, reading boring JavaScript bundles, testing assumptions that turn out to be properly secured, and patiently taking notes. The difference between someone who quits in week 3 and someone who builds a great career is simply **staying curious through the boring hours**.

### Writing Reports Engineers Actually Thank You For
When a developer reads your report on a busy Tuesday morning, imagine you are sitting next to them offering help — never lecturing, never bragging:
1. Start with **plain English impact** (*"Any signed-in customer can export another customer's PDF invoice"*).
2. Hand them **one copy-pasteable HTTP request** that reproduces the issue in under a minute.
3. Explain **why** it happened in one or two calm sentences.
4. Suggest the **smallest clean fix** that solves the root cause (plus any bypass variants they should check before closing the ticket).

### Quick Accuracy Check on Severity Ratings
- Always verify **CVSS v3.1 vs v4.0** calculator inputs honestly (never inflate `PR:N` when authentication is actually required, or `S:C` when scope doesn't change!). Triagers respect conservative, accurate ratings far more than exaggerated "Critical" labels.

---

## 10.9 Complete Worked Example: What a Paid Report Actually Looks Like

Here is a realistic, concise report styled strictly on our fictional training app (`Ledgerly`) from Module 20:

> **Title:** Cross-Tenant IDOR in `POST /api/v2/exports/invoice` Allows Authenticated Users to Export Any Organization's Invoices
>
> **Severity:** High *(CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:N/A:N — 6.5 Medium–High depending on program PII policy; let the program confirm final rating!)*
>
> **Summary:**
> An authenticated user belonging to Organization A (`org_104`) can supply an `invoiceId` belonging to Organization B (`org_105`) inside `POST /api/v2/exports/invoice`. The endpoint verifies authentication but omits an `orgId` ownership check, returning a downloadable PDF export containing Organization B's billing data.
>
> **Steps to Reproduce:**
> 1. Sign in as **Test Account A** (`org_104`) and export your own invoice (`#4102`), capturing `POST /api/v2/exports/invoice` in Burp Proxy.
> 2. Send the request to Repeater and replace `"invoiceId": 4102` with **Test Account B's** invoice ID (`4105`, created inside `org_105`).
> 3. Observe the server returns `200 OK` with a fresh `downloadUrl` serving **Test Account B's** dummy invoice PDF.
>
> **Impact:**
> Any authenticated user on any plan can read financial and billing details of other organizations by requesting their invoice IDs through the PDF export endpoint.
>
> **Recommended Fix:**
> Enforce tenant scoping inside the database lookup before generating the export job (`WHERE id = $invoiceId AND org_id = $sessionOrgId`), returning `404` or `403` when no match exists for the caller's organization.

*Notice how calm, short, factual, and undeniable that report is!* A triager can verify it in **90 seconds flat** — that is how you get fast payouts and great private-program invites.

---

## Go Do This Before Moving On

Practice writing **before** your first real bounty depends on it:
1. **Find one bug inside [OWASP Juice Shop](https://github.com/juice-shop/juice-shop) or [crAPI](https://github.com/OWASP/crAPI)** and write a full, clean report using Section 10.4's template — redacted evidence, clear reproduction steps, honest CVSS, and exact root-cause fix.
2. **Open [HackerOne Hacktivity](https://hackerone.com/hacktivity)** and read **3 disclosed reports** side-by-side with yours. Notice how short and factual paid reports actually are!
3. **Run an honest self-audit** on your draft report: delete every word of hype (*"catastrophic"*, *"easily pwned"*) and make sure a tired engineer could reproduce it in under 2 minutes.
4. **Save your finished report in a portfolio folder** — it doubles as proof of real skill for junior AppSec/pentesting job interviews!


