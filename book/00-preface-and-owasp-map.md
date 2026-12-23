# Preface

*A Complete, Non-AI Technical Handbook for Web Security Testers and Bug Bounty Hunters — From First Intercept to Advanced Exploit Chaining*

*Unofficial educational guide — not affiliated with, sponsored by, or endorsed by PortSwigger Ltd. or the OWASP Foundation. For authorized security testing and legal training labs only.*

---

## Why This Guide Exists (And Why No AI Features?)

Modern Burp Suite releases include optional AI assistants, yet **every great web security tester and top bug bounty hunter succeeds because of manual intuition, protocol fluency, and disciplined methodology**. Automated prompts miss nuanced authorization flaws, subtle state-machine bugs, chained parser differentials, and business logic weaknesses that only appear when you truly understand HTTP.

This book covers the **latest Burp Suite architecture (Community and Professional)** using strictly **classic, deterministic, repeatable features**:

- **Proxy**, **Target**, **Repeater**, **Intruder**, **Decoder**, **Comparer**, **Sequencer**, **Logger**, and **Organizer** (including Organizer response timing and collection notes)
- **HTTP/2 multiplexing** and **Single-Packet Attacks** in Repeater tab groups
- **Bambdas** and the **Bambda Library**, plus **Repeater Custom Actions**
- **BChecks** and the unified **Custom Scan Checks** workflow
- **Burp Collaborator** (Out-of-Band Application Security Testing / OAST)
- **Montoya API** (modern Java extension development, including native mock responses and Organizer retrieval)

Every technique, payload, lab, and bypass in this book works cleanly in air-gapped labs, strict NDA client engagements, and zero-AI environments.

---

## Who This Book Is For

| Reader Profile | Where to Focus | Outcome |
| :--- | :--- | :--- |
| **Complete Beginner** | Modules 1 → 4, all foundational labs | Safely configure Burp, read raw HTTP, find real access control & injection bugs |
| **Aspiring Bug Hunter** | Modules 3 → 8, Module 10 | Move beyond scanners to find high/critical bugs, bypass WAFs, write triage-proof reports |
| **Professional Pentester** | Modules 2, 5, 7, 8, 9, 10 | Standardize scoping, build custom BChecks/Bambdas, chain findings, deliver executive-ready reports |

---

## Ethics, Legal Boundaries, and Safe Lab Setup

> **Golden Rule:** Never intercept, scan, fuzz, or test any system without **explicit, written authorization** from the asset owner. Unauthorized testing violates computer crime laws worldwide (e.g., CFAA, Computer Misuse Act, GDPR-related mandates).

### Recommended Legal Practice Environments

Before touching a live bug bounty target, run every practical lab in this book against legal environments you own or have explicit permission to test:

1. **PortSwigger Web Security Academy** (`portswigger.net/web-security`) — Free, browser-hosted labs matching nearly every vulnerability class in Modules 4–8.
2. **OWASP Juice Shop** (Docker: `docker run --rm -p 3000:3000 bkimminich/juice-shop`) — Modern SPA + REST API target ideal for Modules 1–6.
3. **OWASP crAPI / DVWA / WebGoat** — Local API and classic web vulnerability labs.
4. **Your own local Docker apps** — Required whenever practicing aggressive fuzzing, race conditions, or request smuggling.

### Engagement Safety Rules

- **Verify Scope First:** Configure Burp Target Scope *before* browsing a single URL.
- **Throttle Destructive Tools:** Always put Intruder and Scanner inside a rate-limited **Resource Pool**.
- **Minimal Proof of Concept:** Prove access with `id` / `whoami` / your *own second test account*, never dump real customer databases or modify production records.
- **Stop on Sensitive Data:** If you accidentally hit real PII, credentials, or internal secrets, stop immediately, capture the minimal redacted proof, and report it promptly.

---

## Complete OWASP Top 10:2025 ↔ 2021 Master Map

The **OWASP Top 10:2025** reshapes web risk categories significantly — notably **incorporating SSRF into A01**, introducing **A03: Software Supply Chain Failures**, and adding **A10: Mishandling of Exceptional Conditions**.

| 2025 ID | OWASP Top 10:2025 Category | Key 2021 Relationship | Primary Vulnerabilities Covered | Book Module |
| :--- | :--- | :--- | :--- | :--- |
| **A01:2025** | **Broken Access Control** | Expanded — now absorbs **A10:2021 SSRF** | IDOR/BOLA, BFLA, Vertical/Horizontal PrivEsc, CORS, CSRF, Path Traversal, SSRF | Modules 4, 6, 7, 15, 17, 20 |
| **A02:2025** | **Security Misconfiguration** | Rose from A05:2021 | Default creds, verbose stack traces, open cloud buckets, missing headers, debug endpoints, XML/XXE | Modules 3, 5, 8, 15, 17 |
| **A03:2025** | **Software Supply Chain Failures** | New / expanded from A06:2021 | Vulnerable components, exposed lockfiles, missing SRI, dependency confusion, untrusted 3rd-party JS | Modules 3, 8, 15 |
| **A04:2025** | **Cryptographic Failures** | Rose/shifted from A02:2021 | Weak TLS, hardcoded keys in JS, ECB/CBC padding flaws, weak PRNG tokens, plaintext storage | Modules 1, 2, 4, 8, 12 |
| **A05:2025** | **Injection** | Shifted from A03:2021 | SQLi, NoSQLi, OS Command Injection, SSTI, XSS (Reflected/Stored/DOM/mXSS), LDAP/XPath/CRLF | Modules 5, 6, 16, 18 |
| **A06:2025** | **Insecure Design** | Shifted from A04:2021 | Business logic flaws, workflow skipping, race conditions, trust boundary failures, coupon abuse | Modules 7, 8, 13, 14, 17, 20 |
| **A07:2025** | **Authentication Failures** | Refocused A07:2021 | Brute-force/lockout bypass, MFA bypass, JWT/OAuth/SAML/Passkey flaws, session fixation, reset poisoning | Modules 4, 11, 17 |
| **A08:2025** | **Software or Data Integrity Failures** | Unchanged slot | Insecure deserialization, unsigned updates, prototype pollution, CI/CD integrity | Modules 6, 7, 8, 13, 15 |
| **A09:2025** | **Security Logging and Alerting Failures** | Unchanged slot | Missing audit trails, unlogged auth/admin actions, CRLF log forging | Module 8 |
| **A10:2025** | **Mishandling of Exceptional Conditions** | **Brand new category** | Fail-open exceptions, unhandled parser errors, partial transaction commits, type confusion | Modules 7, 8, 14, 17 |

---

## How to Study: A Practical 22-Week Roadmap

1. **Weeks 1–2 (Foundations):** Complete Modules 1 & 2. Master raw HTTP, Burp Scope, Repeater, Match & Replace, and write your first 2 Bambdas.
2. **Weeks 3–4 (Recon & Access Control):** Complete Modules 3 & 4. Spend 80% of your lab time testing multi-user authorization, IDOR, JWT, and OAuth.
3. **Weeks 5–6 (Injection & Client-Side):** Complete Modules 5 & 6. Practice manual SQLi, Command Injection, SSTI, XXE, context-aware XSS, and CSP bypasses.
4. **Weeks 7–8 (Server-Side & Logic):** Complete Module 7. Drill SSRF bypasses, polyglot uploads, path traversal, and business logic chains.
5. **Weeks 9–10 (Modern & Elite):** Complete Module 8. Master GraphQL, WebSockets, HTTP Request Smuggling, Single-Packet Race Conditions, and Cache Poisoning.
6. **Weeks 11–12 (Enterprise & Protocol Mastery):** Complete Modules 11–14. Deepen expertise in SAML 2.0/OIDC/SCIM, applied cryptography & timing side channels, mobile/gRPC/API gateways, and multi-layer parser differentials.
7. **Weeks 13–14 (Stacks & Deep Browser Security):** Complete Modules 15 & 16. Learn real Next.js, Express, Django, Spring Boot, Rails, Laravel, XS-Leaks, DOM Clobbering, mXSS, and Service Workers.
8. **Weeks 15–16 (Supporting Surfaces & Edge Cases):** Complete Modules 17 & 18. Practice email/reset flows, Passkeys, S3 presigned URLs, edge workers, EL/XSLT/SSI, SSE, GraphQL Federation, and HTTP/3 realities.
9. **Weeks 17–18 (Custom Tooling & Automation):** Complete Modules 9 & 19. Write custom YAML BChecks, Repeater Custom Actions, and build/unit-test the full `TenantScope Guard` Montoya Java extension.
10. **Weeks 19–20 (First Paid Bounty Launch):** Complete Modules 10 & 20. Study the 5 worked case studies, follow the 7-day single-target hunt plan on one healthy multi-tenant BBP, and submit clean, triage-ready reports.
11. **Weeks 21–22 (Continuous Research & External Practice):** Complete Modules 21 & 22. Build your Google dorking & disclosed-report habit, use external AI chatbots safely for study/red-teaming reports, and drill paired **PortSwigger Academy / Juice Shop / crAPI** labs and videos.

---

## Conventions Used in This Book

- **Raw HTTP blocks** preserve exact headers and CRLF structure (`\r\n` mentally at every line end).
- **Lab callouts** describe **Objective**, **Target Concept**, **Step-by-Step Burp Execution**, and **Expected Evidence** so you can verify mastery empirically.
- **Payloads** are educational proof-of-concept strings (such as `sleep(5)`, `whoami`, `alert(document.domain)`, or Collaborator DNS callbacks) designed for authorized verification only.
- **Edition tags** note `[Community & Pro]` or `[Pro Only]` where features differ (such as Scanner, Collaborator, and active BChecks).

---

## A Quick Note From Your Mentor Before You Begin

Let me be completely honest with you for a moment. When most people first open Burp Suite, they feel slightly overwhelmed. There are twenty tabs, cryptic hexadecimal panels, walls of headers, and everyone online seems to toss around acronyms like *SSRF*, *IDOR*, *BOLA*, *H2.TE*, and *SSTI* as if you were born knowing them.

Take a deep breath. **Every single expert you admire once stared at their first intercepted `GET /` request and wondered what half those headers meant.**

Here is the secret nobody tells beginners: web security testing is not magic, and it is not about memorizing a thousand scary payloads. It is simply learning to ask **one polite, curious question** about every piece of data you see moving through Burp:

> *"Hey server — you assumed this value would behave nicely. What happens if I gently test that assumption?"*

### How to Read Each Module Like a Student Who Actually Remembers Things
1. **Read slowly with Burp open beside you.** Reading about HTTP headers is like reading about swimming; five minutes of actually watching `Cookie:` and `Set-Cookie:` bounce back and forth in Proxy History teaches you more than five hours of memorizing slides.
2. **Pause at every table and ask "why?"** Don't just memorize that `SameSite=Lax` allows top-level `GET` requests — picture clicking a link inside an email and asking whether the browser *should* keep you logged into your bank when you open that link. Suddenly it clicks!
3. **Celebrate boring bugs.** Beginners chase movie-style remote code execution on day one and get discouraged. Professionals pay the rent and earn massive bounties by patiently comparing User A's response against User B's response in Repeater.
4. **Keep a messy notebook.** Whether you use Burp's **Organizer** notes or a plain Markdown file, write down what you tried, what looked weird, and *why* you moved on. That habit alone will put you ahead of most testers within six months.
5. **Double-check every single fact yourself.** Even this guide encourages healthy skepticism: whenever you read a rule about a cookie, a BCheck field, or a Montoya method, test it in a safe local lab and confirm with your own eyes how *your* exact version of Burp and *your* exact target respond.

---

## Go Do This Right Now (Before Reading Module 1)

1. **Create one dedicated folder on your computer** called `bug-hunting-notes` (plain Markdown, Obsidian, or VS Code) so every command, header quirk, and lesson you learn lives in one searchable place.
2. **Bookmark [PortSwigger Web Security Academy](https://portswigger.net/web-security/alllabs)** and register a free account — that is where you will do most of your hands-on practice alongside this book.
3. **Commit to a small, realistic rhythm** (for example: 45 minutes a day, 5 days a week — 1/3 reading, 2/3 hands-on in Burp Suite). Write that schedule down where you will see it tomorrow!

