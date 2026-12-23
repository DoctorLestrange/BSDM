# Module 21: Real-World Research Skills — Google Dorking, OSINT, Disclosed Reports & Using External AI Chatbots Intelligently

No single book can memorize every framework quirk, new CVE, or undocumented endpoint released next month. What separates a *stuck* beginner from a self-sufficient bug hunter is **knowing how to hunt for knowledge fast**: finding real disclosed reports, digging up forgotten authorized-scope docs via Google dorking, mining Certificate Transparency and archives, and using **external AI chatbots** (strictly *outside* Burp Suite!) as a sharp study partner without leaking secrets or trusting hallucinations.

---

## 21.1 Google Dorking: Research & Authorized-Scope Discovery

**Google dorking** means using search operators to narrow millions of noisy pages down to the *exact* documentation, disclosed bug report, or authorized-scope asset you need.

### Core Google Search Operators (Verified Current Behavior)
| Operator | Example | What It Returns |
| :--- | :--- | :--- |
| `site:` | `site:hackerone.com/reports "IDOR" "export"` | Restricts results to one domain or URL path |
| `inurl:` | `inurl:/api/v1/ site:target.test` | Matches text inside the URL itself |
| `intitle:` | `intitle:"index of" site:target.test` | Matches text inside the HTML `<title>` |
| `filetype:` / `ext:` | `filetype:pdf site:target.test "api"` | Filters for PDFs, docs, XML, TXT, JSON, YAML |
| `intext:` | `intext:"swagger" site:target.test` | Matches text strictly inside the page body |
| `"exact phrase"` | `"X-Forwarded-Host" "password reset"` | Forces exact phrasing instead of fuzzy synonyms |
| `-exclude` | `site:target.test -www -blog` | Removes noisy marketing or main subdomains |
| `OR` / `( ... )` | `site:target.test (inurl:dev OR inurl:staging)` | Combines alternatives cleanly |
| `after:` / `before:` | `after:2024-01-01 "Next.js" "Server Action" bypass` | Limits results to recent research |

> **Accuracy Check — `cache:` Is Retired:** Older guides tell you to use `cache:example.com` inside Google Search. Google officially **deprecated and disabled the `cache:` operator in 2024** (retiring cache links in early 2024 and removing the operator in September 2024). Today, view historical snapshots using the **[Wayback Machine](https://web.archive.org)** or Google's *"About this result"* three-dot menu link!

### Category A: Research Dorks (Use These Every Single Day!)
These never touch a target — they find **real bug-bounty knowledge** in seconds:
```text
# 1. Find real disclosed HackerOne reports on a bug class you are studying:
site:hackerone.com/reports "cross-tenant" "IDOR" bounty

# 2. Find write-ups for a specific framework you just spotted in Burp:
"Spring Boot" "actuator" "heapdump" OR "mappings" bug bounty writeup after:2023-01-01

# 3. Study how a specific library recommends fixing a flaw:
site:owasp.org OR site:cheatsheetseries.owasp.org "SAML" "canonicalization"

# 4. Find disclosed reports specifically for the SAME feature you're testing (e.g. webhooks / PDF / SAML):
site:hackerone.com/reports ("webhook" OR "export pdf" OR "presigned") SSRF

# 5. Find PortSwigger Research deep dives on obscure protocol bugs:
site:portswigger.net/research "cache deception" OR "parser"
```

### Category B: Authorized-Scope Asset Discovery Dorks
*Legal rule:* **Only** use `site:` dorks against domains explicitly listed inside a program's written **In-Scope** policy (or your own lab!). Never access or download private customer data if a forgotten file turns up — take the minimum proof (metadata/URL) and report immediately.
```text
# Discover subdomains indexed by search engines (wildcard scope only!):
site:*.target.test -www.target.test -blog.target.test

# Spot forgotten staging / sandbox / docs / Swagger instances:
site:target.test (inurl:staging OR inurl:sandbox OR inurl:swagger OR inurl:openapi OR inurl:api-docs)

# Check exposed login/admin/portal routes:
site:target.test (inurl:admin OR inurl:dashboard OR inurl:internal OR inurl:graphql)

# Locate public API manuals, old PDFs, or config documentation mentioning endpoints:
site:target.test (filetype:pdf OR filetype:yaml OR filetype:json OR filetype:txt) "api"
```

---

## 21.2 Beyond Google: 5 Permanent Passive Research Sources

1. **Certificate Transparency Logs — [crt.sh](https://crt.sh):**
   Search `%.target.test` on `crt.sh` to passively see hostnames issued TLS certificates (including old `dev-`, `qa-`, `partner-`, and `sso-` subdomains). *Always double-check every discovered subdomain is actually in scope before sending a single Burp request!*
2. **Internet Archive — [Wayback Machine](https://web.archive.org):**
   Search an in-scope target URL to discover **legacy `/api/v1/` endpoints, old JS bundles, or removed admin documentation** that may still be running quietly on production servers!
3. **GitHub Code & Security Advisories:**
   Search official open-source dependencies your target uses (`package.json`, WordPress plugins, Docker images) inside **[GitHub Advisories](https://github.com/advisories)** and **[PayloadsAllTheThings](https://github.com/swisskyrepo/PayloadsAllTheThings)** — reading *how a patch fixed a bug* teaches you 10× more than copying payloads!
4. **Disclosed Bounty Feeds — [HackerOne Hacktivity](https://hackerone.com/hacktivity):**
   Read **5 disclosed reports per week** in your chosen target category (SaaS, API, Fintech, E-commerce). Focus on three questions:
   - *Where did the hunter click first?*
   - *What assumption did the developer break?*
   - *How did they prove impact cleanly without touching real user data?*
5. **Annual Research Classics — [PortSwigger Top 10 Web Hacking Techniques](https://portswigger.net/research/top-10-web-hacking-techniques):**
   Every year the security community votes on the sharpest new web research papers. Reading even 3 entries a month keeps you years ahead of static checklists.

---

## 21.3 Using External AI Chatbots Intelligently (Outside Burp Suite!)

Let's be crystal clear: **this guide keeps Burp Suite itself completely non-AI** — you still build real human instincts in Proxy, Repeater, Comparer, and Organizer.

*Outside* Burp Suite, however, general-purpose AI chatbots can act like an **incredibly patient 24/7 private tutor, code reader, and report editor** — **if** you use them safely and verify every single claim!

### Hard Safety & Privacy Rules (Never Break These!)
1. **NEVER paste live target secrets or customer data** — no real session cookies, Bearer JWTs, API keys, private-program URLs/hostnames, customer emails/PII, or confidential NDA source code!
2. **Always sanitize & abstract first:** Replace `app.client-company.com` with `app.example.test`, replace real tokens with `<REDACTED_TOKEN>`, and strip real customer identifiers before asking a question.
3. **Treat every AI answer as a *hypothesis*, NOT proof:** Chatbots routinely hallucinate Java/Montoya method names, invent HTTP headers, claim theoretical bugs are "Critical," or fabricate fake CVEs. **Always verify technical details against official docs or Burp Repeater!**
4. **Never ask AI to write automated mass-scanning/exploit spam** — use it to *understand concepts, read complex code faster, brainstorm edge cases to test manually, and polish clear reports*.

### 5 High-Leverage Prompt Patterns That Actually Make You Faster

#### 1. Explain a Confusing Protocol / Header / Error Like a Mentor
> *"Explain why `Cross-Origin-Opener-Policy: same-origin` matters for XS-Leaks using an everyday analogy, then give me one tiny safe HTML snippet I can run on localhost to see the difference myself."*

#### 2. Deconstruct Sanitized Minified JavaScript / Unfamiliar Backend Code
> *"Below is a sanitized snippet from a frontend bundle (`example.test` placeholder). Summarize (a) what API endpoints and query parameters it builds, (b) what client-side validation it performs, and (c) which server-side authorization checks I should verify manually in Burp Repeater. Do not assume the server is vulnerable."*

#### 3. Brainstorm Test Cases for a Specific Feature (Before You Open Repeater)
> *"I am auditing a multi-tenant B2B SaaS 'Invoice PDF Export + Team Invite' workflow in an authorized test environment. List the top 10 subtle authorization, business-logic, parser, and caching hypotheses I should verify manually across Org A, Org B, Viewer, and Admin."*

#### 4. Debug Your Own Bambda / BCheck / Montoya Snippet (Then Verify in Javadoc!)
> *"Review this Java helper class for edge cases and write 5 JUnit 5 unit tests covering null inputs, malformed Base64URL, and trailing spaces. Flag any Burp Montoya method signature you are not 100% certain about so I can check official Javadoc."*

#### 5. Red-Team Your Draft Bug Report Like a Skeptical Triager
> *"Act as a strict, fair bug bounty triager reading this redacted draft report. Tell me: (a) is any reproduction step ambiguous, (b) did I accidentally exaggerate severity or impact, (c) what obvious objection or 'Informative / N/A' reason might a developer raise, and (d) how can I make the fix recommendation sharper?"*

---

## 21.4 Building Your Own Permanent Playbook (Stop Losing What You Learn!)

Every pro tester keeps a **personal, searchable Markdown notebook** (Obsidian, VS Code, or Git repo) organized in 4 tiny folders:
- `/stacks/` — Your personal cheat card per framework (`nextjs.md`, `django.md`, `spring-boot.md`)
- `/patterns/` — Tricks that actually worked for you (`idor-export-jobs.md`, `oauth-state.md`, `saml-notes.md`)
- `/bambdas/` — Your reusable Burp Bambdas, BChecks, and Matcher notes
- `/reports/` — Redacted templates of your best reports & lessons learned from duplicates or N/A closures

> **Mentor Rule:** Spend **10 minutes after every single hunting session** writing down *one new thing you learned* — even on days when you found zero bugs. Six months from now, your own notebook will be worth more than ten random Twitter threads!

---

## Practical Lab

### Lab 21.1: Disclosed-Report Research Sprint + AI Red-Team Exercise
- **Your Mission:** Build real research muscle without touching any unauthorized host.
- **Steps:**
  1. Run this exact Google research dork: `site:hackerone.com/reports "export" "IDOR"` and read **2 real disclosed reports**.
  2. Write a 5-line summary of the root cause and fix in your own notes.
  3. Paste a **fictionalized, redacted draft** of one of Module 20's case studies into an external AI chatbot using Prompt Pattern #5 ("Red-Team Your Draft Report"), then verify every single criticism yourself — notice where the chatbot helped vs. where it invented assumptions!
