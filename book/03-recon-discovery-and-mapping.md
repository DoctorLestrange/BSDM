# Module 3: Reconnaissance, Attack Surface Mapping & Content Discovery

Most bugs are found **before** you send a single exploit payload. Testers who rush straight into SQLi payloads miss the forgotten `/api/v1/legacy/export`, the undocumented GraphQL mutation inside a Webpack bundle, or the hidden `debug=true` parameter waiting right in plain sight.

---

## 3.1 The "Walk the App Like a Power User" Workflow

1. **Map every role separately.** Create accounts for Anonymous, Low-Privilege User, Manager/Editor, and Admin (in pentests).
2. **Exercise every single feature** while Intercept is **off**: signup, login, SSO, password reset, MFA setup, profile edits, file uploads, exports (PDF/CSV/JSON), search, filtering, invitations, billing, webhooks, API key generation, delete/archive flows.
3. **Never skip boring forms.** Feedback widgets, CSV imports, invoice notes, avatar croppers, and support ticket replies routinely contain Stored XSS, SSTI, XXE, and SSRF.
4. **Build a mental Threat Model in Organizer.** Keep short notes:
   - What technology stack is running? (`X-Powered-By`, cookie names like `PHPSESSID`, `JSESSIONID`, `connect.sid`, `_rails_session`, `csrftoken`)
   - Where is data stored and processed? (SQL vs MongoDB vs Elasticsearch; S3/GCS buckets; PDF renderer like wkhtmltopdf/Puppeteer)
   - What trust boundaries exist? (Multi-tenant org IDs, microservices, CDN/WAF vs origin server, internal admin portals)

---

## 3.2 Extracting Hidden Endpoints & Secrets From JavaScript

Modern React, Angular, Vue, and Next.js SPAs ship their entire API surface straight to the browser inside `.js` bundles and sometimes `.js.map` source maps.

### What to Hunt in JS Files
- Internal/deprecated paths: `/api/v1/`, `/internal/`, `/admin/`, `/graphql`, `/debug/`, `/metrics`, `/swagger`, `/openapi.json`
- Feature flags and hidden parameters: `isAdmin`, `beta`, `impersonate`, `role`, `tenantId`, `redirect_url`
- Third-party integrations & exposed keys (note: public Firebase/Stripe *publishable* keys are usually intentional; **private** keys, AWS `AKIA...`, Slack/GitHub tokens, or unauthenticated S3 buckets are real findings)
- Source maps (`.js.map`): Check if requesting `main.abc123.js.map` returns original TypeScript/JSX source code! *(OWASP A02/A03)*

### Using Burp to Mine JS (No External Scripts Needed)
1. In **Target → Site map**, right-click your in-scope host → **Engagement tools → Find scripts** (Pro) or **Search** (`Ctrl+Shift+F`).
2. Search regex patterns across **Response body** of in-scope items:
   - API routes: `["'`](/api/|/v[0-9]+/|/graphql|/admin/|/internal/)[a-zA-Z0-9_/?=&{}:-]+["'`]`
   - Dangerous DOM sinks: `(innerHTML|outerHTML|document\.write|eval\(|dangerouslySetInnerHTML|postMessage)`
   - Secret patterns: `(AKIA[0-9A-Z]{16}|sk_live_[0-9a-zA-Z]+|ghp_[0-9a-zA-Z]+|-----BEGIN [A-Z ]+ PRIVATE KEY-----)`
3. Use a **Bambda filter** to list only `.js` and `.json` responses with `statusCode() == 200` so you can systematically review bundle files without missing lazy-loaded chunks.

---

## 3.3 Content, Route & Parameter Discovery

### Standard Files & Metadata Endpoints
Always check manually or via a small targeted Intruder list:
- `/robots.txt`, `/sitemap.xml`, `/.well-known/security.txt`, `/.well-known/openid-configuration`, `/.well-known/assetlinks.json`
- `/swagger-ui.html`, `/api-docs`, `/openapi.json`, `/graphql`, `/graphiql`
- `/actuator`, `/actuator/env`, `/actuator/heapdump` (Spring Boot)
- `/.env`, `/.git/HEAD`, `/.git/config`, `/backup.zip`, `/web.config`, `/server-status`
- `package.json`, `package-lock.json`, `composer.json` *(OWASP A03: Software Supply Chain Failures — reveals exact dependency versions and internal private package names susceptible to dependency confusion)*

### Hidden Parameter Discovery (Why It Prints Bounties)
An endpoint like `GET /api/users/me` might accept undocumented parameters such as `?debug=1`, `?fields=*`, `?include=roles`, `?admin=true`, or `?callback=foo`.

**Manual + Intruder Methodology:**
1. Send a clean baseline request to **Repeater** and record its exact **status code, byte length, and word count**.
2. Send to **Intruder** (Sniper) using a query parameter injection point: `GET /endpoint?§param§=1 HTTP/1.1` (or inside a JSON body `{"§param§":"test"}`).
3. Use a curated wordlist (or the **Param Miner** BApp Store extension, which automatically batches parameters via cache-busting and detects structural anomalies safely).
4. Sort Intruder results by **Length**, **Status**, and **Time**. Any deviation gets verified manually in Repeater!

### Content-Type & HTTP Method Switching
Servers often enforce validation or auth only on one representation:
- Change `POST` → `PUT`, `PATCH`, `GET`, `HEAD`, `OPTIONS` (sometimes `HEAD` bypasses auth middleware while executing handler logic).
- Change `Content-Type: application/x-www-form-urlencoded` → `application/json` (or `application/xml` to surface unexpected XXE parsers!).
- Check **API versioning downgrades**: if `/api/v3/users/profile` fixes a bug or adds rate limiting, test `/api/v2/users/profile` or `/api/v1/users/profile`.

---

## 3.4 Attack Surface Prioritization Matrix

Not all endpoints deserve equal time. Spend your hours where impact is highest:

| Priority | Endpoint / Feature Type | First Bugs to Test |
| :--- | :--- | :--- |
| **Tier 1 (Highest ROI)** | Object-level APIs (`/orders/123`, `/docs/{uuid}`), Multi-tenant workspaces, Role/Invite endpoints | IDOR/BOLA, BFLA, Mass Assignment, Cross-tenant leak |
| **Tier 1** | Auth, MFA, Password Reset, SSO/OAuth/SAML | Account Takeover, OAuth `redirect_uri`, JWT flaws, Reset poisoning |
| **Tier 1** | File uploads, PDF/CSV exporters, Webhooks, URL importers | SSRF, XXE, Stored XSS, Path Traversal, RCE |
| **Tier 2** | Search, Report builders, Sort/Filter APIs, Dynamic templates | SQLi, NoSQLi, SSTI, Reflected/DOM XSS |
| **Tier 2** | Checkout, Wallet, Coupons, Voting, Redeem endpoints | Race Conditions (Single-Packet), Negative/Tampered values |
| **Tier 3** | Static marketing pages, health checks | Cache poisoning, HTTP smuggling, Header misconfigs |

---

## Practical Labs

### Lab 3.1: Mining an SPA JavaScript Bundle for Undocumented Routes
- **Environment:** OWASP Juice Shop (`http://localhost:3000`).
- **Your Mission:** Locate at least three routes not linked directly in the top navigation bar (e.g., `/score-board`, `/administration`, internal `/rest/` or `/api/` endpoints).
- **Steps:**
  1. Browse Juice Shop with Burp capturing traffic.
  2. Filter **Proxy → HTTP history** to show `.js` files (check `main.js` and lazy chunks).
  3. Use **Target → Search** or the HTTP response search bar to search for `score-board`, `administration`, `/api/`, and `/rest/`.
  4. Send matching routes to **Repeater** to check which enforce authentication versus which expose data to unauthenticated callers.
- **Expected Evidence:** A clean Organizer list containing discovered hidden routes, HTTP status codes, and auth requirements.

### Lab 3.2: Hidden Parameter & Method Fuzzing
- **Your Mission:** Discover whether an endpoint responds differently to alternate HTTP methods or hidden query parameters.
- **Steps:**
  1. Send a baseline `GET` API request to **Intruder** (Sniper).
  2. Place markers around the HTTP method (`§GET§ /api/target HTTP/1.1`) and test `GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD, TRACE`. Note `Allow` headers on `OPTIONS`.
  3. Repeat on a clean query parameter (`?§param§=test`) with a 200-word parameter list (`debug`, `admin`, `role`, `id`, `redirect`, `callback`, `format`, `export`, `filter`, `include`, `expand`, `fields`).
  4. Compare anomalous responses in **Comparer** to rule out generic 404/WAF noise.

---

## 3.5 Comprehensive Technology Fingerprinting Matrix

Knowing the exact stack behind a target saves hours of irrelevant testing (never burn time testing PHP wrappers against a Spring Boot app or Jinja2 syntax against ASP.NET Razor!).

| Signal Observed in Burp | Likely Technology | Immediate Architectural Focus |
| :--- | :--- | :--- |
| `PHPSESSID`, `X-Powered-By: PHP` | PHP (Laravel / Symfony / WordPress) | Type juggling, wrappers, Twig/Blade templates, file upload handling, Laravel `APP_KEY` |
| `JSESSIONID`, `Whitelabel Error Page` | Java (Spring Boot / Tomcat / Struts) | `;` matrix params (`..;/`), Actuator endpoints, SpEL expressions, Java deserialization, XXE |
| `connect.sid`, `X-Powered-By: Express` | Node.js / Express | Prototype pollution, NoSQLi (MongoDB), SSRF, JSON precision & loose truthiness, JWT libs |
| `csrftoken`, `sessionid`, `Server: gunicorn` | Python (Django / Flask / FastAPI) | Jinja2 SSTI, mass assignment via serializers, OpenAPI `/docs` exposure, pickle cookies |
| `_rails_session`, `X-Runtime` | Ruby on Rails | Mass assignment (older strong params gaps), ERB SSTI, parameter cloaking `;`, YAML parsing |
| `ASP.NET_SessionId`, `__VIEWSTATE`, `X-AspNet-Version` | .NET / ASP.NET | ViewState MAC validation, IIS path/tilde quirks, Razor/XML parsing, OData filter injection |
| `CF-RAY`, `CF-Cache-Status` | Cloudflare CDN/WAF | Cache keys, origin exposure, HTTP/2 translation, normalization parity |
| `X-Amz-Cf-Id`, `X-Amzn-Trace-Id` | AWS CloudFront / ALB / API Gateway | Header stripping, S3/GCS bucket permissions, IMDSv1 vs v2 on SSRF |
| `next/static/chunks/`, `__NEXT_DATA__` | Next.js (React SSR/RSC) | Server Actions auth checks, `/_next/data/` route leaks, SSRF in image optimizer (`/_next/image`), open redirects |

---

## 3.6 Deep JavaScript Bundle & Webpack/Vite Source Analysis

Modern SPAs often split code across 20–100 lazy-loaded chunks (`chunk-vendors.js`, `482.abc123.js`). Most testers only read `main.js` and miss every admin route tucked inside lazy chunks!

### 4-Step Complete JS Audit Workflow Inside Burp
1. **Trigger lazy chunks:** Click *every* tab, modal, settings drawer, and role menu while Intercept is **off**. If permitted, visit routes referenced inside JS router arrays to force the browser to load their chunk bundles.
2. **Check for `.js.map` source maps:** In **Repeater**, append `.map` to the main bundle URL (e.g., `/static/js/main.82ab12.js.map`). A `200 OK` JSON response containing `"sourcesContent"` restores the full readable original codebase — exposing comments, internal ticket IDs, unused endpoints, and validation assumptions! *(Report as Info/Low A02/A03 depending on what secrets/logic leak.)*
3. **Mine the 5 highest-value patterns across all in-scope `.js` responses** (`Target → Search`, regex checked):
   - **Router definitions:** `(path\s*:\s*["']/[a-zA-Z0-9_/:.-]+["']|href\s*:\s*["']/[a-zA-Z0-9_/:.-]+["'])`
   - **REST & GraphQL calls:** `(fetch|axios\.(get|post|put|patch|delete))\s*\([^)]{0,120}`
   - **Client-side validation / role gates:** `(isAdmin|hasPermission|canEdit|featureFlag|betaUser|roles\.includes)`
   - **Dangerous DOM sinks:** `(dangerouslySetInnerHTML|v-html|\[innerHTML\]|outerHTML|document\.write|eval\(|new Function)`
   - **Hidden hostnames & cloud buckets:** `https?://[a-zA-Z0-9.-]+\.(s3\.amazonaws\.com|storage\.googleapis\.com|blob\.core\.windows\.net|internal|staging)`
4. **Verify client-only guards on the server:** Every time you see `if (user.role === 'admin') { fetch('/api/admin/audit') }`, immediately copy `/api/admin/audit` into **Repeater** and request it with a **standard user token**! Client-side hiding is *never* authorization.

---

## 3.7 Reconstructing API Schemas & Multi-Tenant Role Worksheets

### Hunting Forgotten OpenAPI / Swagger / GraphQL Specifications
When an organization publishes API docs in staging or accidentally leaves them enabled in production, every endpoint, parameter type, enum, and deprecated route lands in your lap:
- `/openapi.json`, `/openapi.yaml`, `/swagger.json`, `/swagger/v1/swagger.json`, `/api-docs`, `/v3/api-docs`, `/redoc`, `/scalar`
- **Action:** Import discovered OpenAPI specs into Postman or **OpenAPI Parser** (BApp Store) to populate Burp's Site Map cleanly with valid request templates — then audit every `POST`/`PUT`/`PATCH`/`DELETE` across your 3 test accounts!

### Example Multi-Tenant Threat-Modeling Worksheet (Keep in Organizer Notes)
```text
Target: app.example.test  |  Stack: Next.js + Express + PostgreSQL + S3 + Stripe
Roles:  Anon  |  Viewer (Org A)  |  Editor (Org A)  |  Admin (Org A)  |  Admin (Org B)

Core Assets & Object IDs:
- /api/orgs/{orgId}/projects/{projectId}       -> Test Org A <-> Org B isolation
- /api/invoices/{invoiceId}/download           -> Test PDF job worker auth + SSRF in notes
- /api/users/invite                            -> Test role escalation & email verification
- /api/webhooks                                -> Test outbound SSRF + delivery log XSS
- /api/billing/apply-coupon                    -> Test Single-Packet race + negative qty
```

### Lab 3.3: Full-Stack Fingerprinting & Source Map Audit
- **Environment:** OWASP Juice Shop or your own React/Next.js/Express demo app.
- **Your Mission:** Produce a complete stack profile and Organizer threat-model worksheet covering at least 10 endpoints, 3 object IDs, and 2 role boundaries.
- **Steps:**
  1. Capture the initial document response and 3 API calls in **Proxy → HTTP history**.
  2. Identify framework cookies, headers, error formats, and frontend bundler chunk patterns using §3.5.
  3. Test appending `.map` to the primary `.js` bundle URL in Repeater; check whether source maps are exposed.
  4. Document your prioritized Tier 1 / Tier 2 / Tier 3 test list inside an **Organizer** collection note.

---

## 3.8 Teacher's Walkthrough: How to Walk an App Like a Detective (Not a Tourist)

When a tourist visits a house, they glance at the living room, admire the kitchen, and leave. When a security tester walks an application, they gently check **every light switch, every hallway door, every basement closet, and every delivery window**.

### What "Thorough Mapping" Actually Looks Like
Let me show you the exact mindset shift using a simple fictional app, *NoteFlow* (a team note-taking SaaS):

- **A tourist** logs in, creates one note, edits the title, logs out, and starts running scanners.
- **A detective** asks five questions while browsing with Intercept off:
  1. *"When I typed that note, did the app autosave via REST (`PATCH /api/notes/42`) or over a WebSocket? Wait — why is there also an unused `v1` endpoint mentioned in `app.js`?"*
  2. *"What happens if I invite a teammate? Does the invite link contain a short code, a UUID, or a signed JWT? Can a 'Viewer' somehow click the 'Export Workspace' feature?"*
  3. *"Ooh, there is an 'Import from URL' and an 'Export to PDF' button! Anytime a server reaches out to fetch something or renders HTML to PDF, I put a giant star next to it in Organizer."*
  4. *"Look at the response when I loaded my profile: it returned `"plan":"free"`, `"orgId":12`, and `"betaFeatures":[]`. I didn't send those fields when saving my profile — I wonder if the backend ignores them or accepts them?"*
  5. *"Let me check the little gray footer links too: Support ticket, Status page, API docs, Feedback form. Engineers rush the helper features far more often than the main login page!"*

### Quick Accuracy Check on Recon & Secrets
- **Not every key inside JavaScript is a vulnerability!** Public client-side identifiers (such as a Stripe *publishable* key `pk_live_...`, Google Maps browser key restricted by HTTP referrer, or Firebase client config `apiKey`) are *designed* to be visible in the browser. Always check what permissions the key actually grants before reporting anything — reporting an intentional public key as a "Critical secret leak" immediately damages credibility.
- **Never exclude `.js` files** from your HTTP History display filter. Excluding images (`.png`, `.svg`, `.woff2`) clears visual clutter; excluding JavaScript blinds you to half the modern web!

---

## 3.9 Information Gathering, Endpoint Discovery & Hidden Paths Discovery

Recon has two clear halves: **information gathering** (learning everything publicly known about the target before touching it aggressively) and **endpoint / hidden paths discovery** (finding every route, API version, and forgotten file the app actually serves).

### 1. Passive vs Active Information Gathering
- **Passive (zero extra traffic sent to the target):**
  - Check **scope rules** first so you never probe out-of-scope subsidiaries or third-party SaaS vendors!
  - Review public documentation, GitHub repos, job postings (they name the exact backend stack!), mobile app store descriptions, status pages, and public certificate transparency logs (`crt.sh`) for subdomains.
  - Browse the normal site slowly with **Burp Proxy Intercept OFF** so HTTP history builds a complete map for free.
- **Active (direct requests to in-scope assets):**
  - Inspect response headers, cookies, HTML comments, error messages, and `robots.txt` / `sitemap.xml` / `/.well-known/security.txt`.
  - Check DNS records and TLS certificate Subject Alternative Names (SANs) for staging/dev/internal hostnames inside scope.

### 2. Endpoint Discovery (Finding Every API & Action)
Not every endpoint is linked to a button you can click:
1. **Mine JavaScript bundles & source maps:** Search `.js` files in Burp for `/api/`, `/v1/`, `/v2/`, `/graphql`, `/internal/`, `fetch(`, `axios.`, and route tables.
2. **Test API version drift:** If the UI calls `/api/v2/users/me`, check whether `/api/v1/users/me` or `/api/beta/users/me` still exists — older versions frequently lack newer authorization checks or rate limits!
3. **Inspect non-UI flows:** Password resets, email verification links, webhooks, CSV/PDF exports, mobile API routes (`/mobile/api/`), and support widgets.
4. **Watch OpenAPI / GraphQL docs:** Check `/swagger.json`, `/openapi.json`, `/api-docs`, `/graphql` (check if introspection is enabled).

### 3. Hidden Paths Discovery (Safe, Throttled Workflow)
Sometimes useful routes simply aren't referenced anywhere in the frontend:
- **High-value categories to check** (using curated wordlists inside **Burp Intruder** or a throttled CLI tool like `ffuf` inside authorized scope):
  - Admin & internal portals: `/admin`, `/dashboard`, `/internal`, `/panel`, `/console`
  - Debug, health & metrics: `/debug`, `/metrics`, `/actuator`, `/actuator/env`, `/server-status`, `/health`
  - Config, VCS & backups: `/.git/HEAD`, `/.env`, `/backup.zip`, `/config.json`, `/web.config`, `/*.bak`
  - Old staging or test pages: `/test`, `/staging`, `/old`, `/demo`, `/phpinfo.php`
- **Stay smart and polite:** Always throttle requests (respect program rate limits), establish a **baseline 404 length/status** first so custom "soft 404" pages don't bury you in fake hits, and check **status + response length + content type** together.
- **Stop responsibly:** If you uncover an exposed `.env` or `.git`, confirm only the minimum proof required (for example, `/.git/HEAD` returning `ref: refs/heads/main` — do *not* dump production credentials or user databases!).

---

## 3.10 Information Disclosure Vulnerabilities

**Information disclosure** happens when an application reveals sensitive technical details, credentials, internal topology, or another person's data to someone who shouldn't see it.

### Noise vs Real Impact (Crucial for Bug Bounty!)
| Usually Informational (Low/No Payout) | Real Security Impact (Reportable!) |
| :--- | :--- |
| Server banner like `nginx/1.24` or `X-Powered-By: Express` | Exposed `.git/`, `.env`, `backup.sql`, or private API keys/tokens |
| Standard `404` page without stack traces | Full stack traces with absolute file paths, SQL queries, or secret env vars |
| Public Firebase client `apiKey` or Stripe `pk_live_` key | Exposed Spring Boot `/actuator/env`, `/actuator/heapdump`, or live `sk_live_` secret key |
| Generic `"Invalid username or password"` | **User enumeration** on sensitive apps (reveals exact valid accounts/emails) |
| Intentional public docs or robots rules listing `/login` | API **over-fetching** returning other users' emails, hashes, SSNs, or internal flags |

### Top 10 Places Information Leaks Hide (Burp Checklist)
1. **Verbose error messages & stack traces:** Send a malformed value (`'`, `[]`, `null`, wrong JSON type) in Repeater and inspect the response body for SQL errors, framework traces, or internal library versions.
2. **Debug & diagnostic endpoints:** `/actuator`, `/graphql`, `/debug/vars`, `/_profiler`, `/elmah.axd`, `/metrics`, `/phpinfo.php`.
3. **Hidden files & backups:** `.git/HEAD`, `.env`, `.DS_Store`, `config.php.bak`, `app.js.map`, `docker-compose.yml`.
4. **HTML & JS comments:** Search raw responses for `<!--`, `TODO`, `FIXME`, `password`, `secret`, `staging`, `internal`.
5. **API excessive data exposure:** Compare what the UI displays vs the *full JSON response* in Burp! Apps often fetch `passwordHash`, `ssn`, `isAdmin`, `internalNote`, or `apiToken` and simply hide them with CSS/JS.
6. **Hardcoded secrets in JS / source maps:** Check for private tokens (`sk_live_`, `AKIA`, `ghp_`, `xoxb-`) — and verify safely whether the secret is actually active without abusing it.
7. **HTTP headers:** Internal IPs (`10.x.x.x`, `172.16.x.x`), internal proxy hostnames, or verbose debug headers (`X-Debug-Token`, `X-Backend-Server`).
8. **Response timing & status differentials:** Different errors/timing for valid vs invalid emails during login or password reset.
9. **Directory listings:** Folders like `/uploads/` or `/static/` displaying `"Index of /"` with downloadable private files.
10. **Document metadata:** Uploaded/exported PDFs or Office docs leaking internal usernames, software versions, or file server paths (EXIF/PDF metadata).

### How to Prove Impact Safely
Never download gigabytes of customer data or log into leaked production credentials. Capture one clean, redacted screenshot/snippet proving the exposure, stop immediately, and write a concise report explaining *what* is exposed, *who* can reach it, and *how* to fix it (disable debug mode, block dotfiles at the web server, filter API DTO responses, and rotate any exposed secret immediately).

---

## 3.11 Practical Code Analysis for Bug Hunters

Whether you're reading client-side JavaScript bundles, exposed source maps, an open-source repo on GitHub, or doing a white-box code review, **manual code analysis** lets you find bugs in minutes that blind black-box fuzzing could miss for weeks.

### The 4-Step Source-to-Sink Workflow
1. **Pick a high-value entry point (Source):** Start where untrusted HTTP input enters — `req.query`, `req.body`, `req.params`, `req.headers`, `req.cookies`, `$_GET`, `$_POST`, `request.args`, `location.hash`, `event.data`.
2. **Trace the data forward:** Follow that variable through helper functions, middleware, and type conversions. Ask: *"Is it validated? Escaped? Parameterized? Or just glued into a string?"*
3. **Check authorization along the way:** Before the code reads/updates/deletes a database row, ask:
   - *Does it verify **who** you are (authentication)?*
   - *Does it verify **you own** this exact object/org (authorization / IDOR)?*
   - *Does it allowlist **which fields** you're allowed to modify (mass assignment)?*
4. **Inspect the final Sink:** Check where the data ends up:

| Language / Layer | Dangerous Sinks to Search For Immediately |
| :--- | :--- |
| **SQL / Databases** | String concatenation / template literals in `query(`, `execute(`, `$where`, `ORDER BY` |
| **Shell / OS Commands** | `exec(`, `execSync(`, `system(`, `popen(`, `os.system(`, `subprocess.*(shell=True)` |
| **File System** | `fs.readFile(`, `path.join(dir, userInput)` without checking `startsWith(resolvedDir)`, `include(`, `open(` |
| **Templates / HTML** | `innerHTML`, `dangerouslySetInnerHTML`, `render_template_string(`, `res.send(userInput)` |
| **Outbound Requests (SSRF)** | `fetch(`, `axios.get(`, `requests.get(`, `curl_exec(`, `http.get(` using a user URL |
| **XML / Deserialization** | `pickle.loads(`, `unserialize(`, `yaml.load(`, `ObjectInputStream`, XML parsers with external entities enabled |
| **Auth / Crypto** | `===` on secrets (timing), `Math.random()` for tokens, `jwt.decode()` instead of `jwt.verify()`, hardcoded keys |

### Worked Example: Reading 12 Lines Like a Bug Hunter
```javascript
app.get('/api/reports/download', requireAuth, async (req, res) => {
  const file = req.query.file;                       // 1. SOURCE: user controls `file`
  if (file.includes('..')) {                         // 2. Weak blocklist! What about URL encoding or backslashes?
    return res.status(400).send('Invalid file');
  }
  const report = await db.query(                     // 3. No check that req.user owns this report! (IDOR)
    `SELECT path FROM reports WHERE name = '${file}'`// 4. SQLi sink! Direct string interpolation
  );
  res.sendFile('/var/app/reports/' + report.path);   // 5. Path Traversal sink! No path.resolve() boundary check
});
```
In just **12 lines**, calm source-to-sink reading uncovered **three separate bugs** (SQL Injection, missing ownership check/IDOR, and Path Traversal risk) plus a weak `includes('..')` blocklist! Pair every code suspicion with a **quick, safe Repeater verification** in your lab — code tells you *where* to look, and a live response proves whether the bug is actually reachable.

---

## Go Do This Before Moving On

Go map a real app cleanly — **without sending a single exploit payload**:
1. **Spin up [OWASP Juice Shop](https://github.com/juice-shop/juice-shop)** locally (or pick a free lab app) and walk *every* button, menu, profile screen, and checkout page with Intercept **off**.
2. **Download or open the main `.js` bundle** in Burp's **HTTP history** and search for `/api/`, `/rest/`, `admin`, `role`, `debug`, and `token`. Write down at least **5 routes** you never clicked in the UI.
3. **Check `robots.txt` and `sitemap.xml`**, then build a quick Markdown worksheet listing every role (`Guest`, `Customer`, `Admin`) and every object ID (`basketId`, `userId`, `productId`) you spotted.
4. **Pick your top 3 highest-ROI endpoints** and explain in one sentence why each deserves manual Repeater testing first.

