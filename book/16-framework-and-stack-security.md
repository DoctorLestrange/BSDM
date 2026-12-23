# Module 15: Framework & Stack-Specific Security Testing

Generic vulnerability checklists get you halfway to a finding. **What actually earns paid bug bounties** is recognizing the exact stack behind a target in 30 seconds — Next.js, Django, Spring Boot, Ruby on Rails, Laravel, ASP.NET Core, Express, or WordPress — and immediately knowing the subtle mistakes developers *actually make* in that specific framework.

Think of this like being a mechanic. Every car has brakes and an engine (OWASP Top 10), yet a veteran mechanic knows *which exact bolt* tends to loosen on a Toyota versus a Subaru.

---

## 15.1 Next.js & Modern React Full-Stack Apps

Modern SaaS apps increasingly run on **Next.js (App Router or Pages Router)** combining client components, API routes, Edge Middleware, and React Server Components (RSC).

### What to Look For in Burp Suite
1. **Middleware Authorization Assumptions:**
   Teams frequently protect `/admin/*` using `middleware.ts` checking a cookie *presence* or matching exact path prefixes — while forgetting that **internal sub-request headers**, trailing slashes, URL encoding, or direct **API Route / Server Action** endpoints may bypass middleware or execute outside the layout check.
   - *Rule:* Test every protected API route (`/api/*`) and every **Server Action** (`POST` carrying `Next-Action:` header) directly in Repeater with a low-privilege session and **no session** at all.
2. **Server Actions Exposed as Public HTTP Endpoints:**
   In Burp Proxy → HTTP history, filter for `Next-Action`. Every Server Action is effectively a public `POST` RPC endpoint! Even if a button is hidden in the React UI for `"viewer"` users, **can a viewer replay the `Next-Action` request in Repeater?**
   ```http
   POST /settings/billing HTTP/1.1
   Host: app.target.test
   Next-Action: 7f8a1c92e4b30192837465ab1234567890abcdef
   Content-Type: text/plain;charset=UTF-8
   Cookie: session=<VIEWER_SESSION>

   [{"orgId":"org_992","plan":"enterprise"}]
   ```
   **Vulnerable Pattern (No Role Check Inside Action):**
   ```ts
   'use server';
   export async function updatePlan(input: { orgId: string; plan: string }) {
     // BUG: Assumed only the admin UI renders the button that calls this!
     return db.orgs.update({ where: { id: input.orgId }, data: { plan: input.plan } });
   }
   ```
   **Fixed Pattern (AuthZ + Tenant Check Inside Every Action):**
   ```ts
   'use server';
   export async function updatePlan(input: { orgId: string; plan: string }) {
     const session = await requireSession();
     if (session.orgId !== input.orgId || session.role !== 'OWNER') {
       throw new Error('Forbidden');
     }
     return db.orgs.update({ where: { id: session.orgId }, data: { plan: validatePlan(input.plan) } });
   }
   ```
3. **`NEXT_PUBLIC_*` & `__NEXT_DATA__` Secret Leakage:**
   Check page HTML for `<script id="__NEXT_DATA__">` (Pages Router) and search bundled JS chunks (`/_next/static/chunks/*.js`) for `NEXT_PUBLIC_`, internal hostnames, admin flags, or accidental server-only tokens.
4. **Image Optimizer (`/_next/image`) Abuse:**
   Inspect `GET /_next/image?url=...&w=640&q=75`. Verify `remotePatterns` in Next.js config strictly allowlists trusted hostnames rather than allowing arbitrary external hosts (SSRF/open image proxy risk in misconfigured deployments).
5. **Client-Side Router Cache & Data Leakage:**
   After logging out of a Next.js app in a shared browser lab, check whether hitting the **Back** button or requesting RSC flight payloads (`?_rsc=...` or `RSC: 1` header) still reveals cached tenant data via CDN misconfiguration (`Cache-Control`).

---

## 15.2 Node.js / Express & Fastify

JavaScript backends are fast to build and easy to misconfigure subtly.

### Classic Paid Bounty Patterns
| Pattern | How It Appears in Burp | Why Developers Miss It |
| :--- | :--- | :--- |
| **Mass Assignment via Spread (`{...req.body}`)** | `PATCH /api/profile` accepts `"role":"admin"`, `"isVerified":true`, `"orgId":99` | Developers pass raw JSON straight into Mongoose/Prisma/Sequelize `update()` |
| **Loose Type Coercion / Query Arrays** | `?token[]=abc` or `{"password":{"$ne":""}}` or `"admin":"false"` | `qs` parses nested query brackets into objects/arrays automatically |
| **Unsafe `res.send()` / Open Template Rendering** | `res.render(req.query.view)` or reflected HTML via `res.send(msg)` | Express `res.send(string)` defaults `Content-Type` to `text/html`! |
| **Missing `trust proxy` or Over-Trusting `X-Forwarded-For`** | Rate limit resets when rotating `X-Forwarded-For: 1.2.3.x` | Express reads leftmost client IP when `app.set('trust proxy', true)` is enabled |
| **Path Traversal via `path.join()`** | `GET /files?name=../../.env` | `path.join('/uploads', '../../.env')` resolves *outside* `/uploads`! |
| **Prototype Pollution in `lodash.merge` / custom deep merge** | `{"__proto__":{"polluted":"yes"}}` | Unsanitized recursive object assignment |

**Vulnerable Express File Handler vs. Hardened Fix:**
```js
// VULNERABLE: path.join allows escaping the base directory
app.get('/api/download', (req, res) => {
  const filePath = path.join('/srv/uploads', String(req.query.file || ''));
  return res.sendFile(filePath);
});

// FIXED: resolve + strict trailing-separator prefix verification
app.get('/api/download', (req, res) => {
  const baseDir = path.resolve('/srv/uploads');
  const requested = path.basename(String(req.query.file || '')); // disallow slashes entirely if flat
  const filePath = path.resolve(baseDir, requested);
  if (!filePath.startsWith(baseDir + path.sep)) {
    return res.status(400).json({ error: 'Invalid file name' });
  }
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.sendFile(filePath);
});
```

---

## 15.3 Django (Python)

Django ships strong defaults (auto-escaping templates, CSRF middleware, parameterized ORM). Bugs appear wherever engineers **opt out** of those defaults.

- **Django REST Framework (DRF) Missing `permission_classes` / Object Permissions:**
  Check whether `get_queryset()` returns `Model.objects.all()` instead of filtering by `request.user` or `request.user.org` — classic IDOR even when `IsAuthenticated` is enabled!
- **ORM `.extra()`, `RawSQL()`, `.raw()`:** Still vulnerable to SQLi when formatted with f-strings or `%`.
- **Unsafe `mark_safe()` / `|safe` Filter:** XSS inside emails, admin previews, or profile bios.
- **`DEBUG = True` in Staging/Prod:** Triggers full yellow traceback pages leaking `settings.py` keys, SQL queries, and local filesystem paths.
- **QuerySet Lookup Injection (Filter Key Abuse):** If an API passes user JSON straight into `Model.objects.filter(**request.data)`, an attacker can traverse **relations** (`author__password__startswith=pbkdf2_sha256$260000$a`) to exfiltrate fields byte-by-byte via boolean filtering! Always allowlist filter keys.
- **Unprotected Django Admin (`/admin/`):** Test weak/reused creds or missing MFA/IP restriction in authorized assessments.

---

## 15.4 Spring Boot (Java)

Spring Boot dominates enterprise SaaS, banking, and fintech bounties.

### High-Value Burp Checks
1. **Spring Boot Actuator Exposure:**
   By default, Spring Boot limits HTTP exposure to `/actuator/health` (never `env` or `heapdump`). *However*, teams occasionally ship `management.endpoints.web.exposure.include=*` in dev/staging or misconfigured Kubernetes ingresses.
   - Check gently in Burp: `/actuator`, `/actuator/health`, `/actuator/info`, `/actuator/mappings`, `/actuator/env`, `/actuator/beans`, `/actuator/configprops`, `/actuator/threaddump`, `/actuator/heapdump` (DO NOT download giant heap dumps blindly on live targets — confirm HTTP headers/size on authorized scope and stop!).
2. **Path Matching & Trailing-Slash / Matrix Variable Differentials:**
   Compare `/admin`, `/admin/`, `/admin;foo=bar`, `/admin.json`, and `/./admin` when Spring Security guards routes with literal ant matchers rather than method-level `@PreAuthorize`.
3. **SpEL (Spring Expression Language) Injection:**
   Watch user-controlled parameters passed into custom annotations, notification templates, or dynamic sorting/filtering (covered in depth in Module 18).
4. **JPQL / HQL Injection & Sort-Parameter Injection:**
   `Sort.by(userParam)` or string-concatenated Hibernate queries. Always check `?sort=`, `?order=`, `?direction=` parameters!
5. **Default `X-Forwarded-Host` Handling:**
   Check whether password-reset or HATEOAS `_links` URLs blindly reflect `Host` or `X-Forwarded-Host` headers when `server.forward-headers-strategy` is misconfigured.

---

## 15.5 Ruby on Rails

Rails popularized convention-over-configuration — and most Rails bugs come from bypassing strong parameters or unsafe metaprogramming.

- **Strong Parameters Misuse (`params.permit!`):** Calling `.permit!` or permitting `:role`, `:admin`, `:account_id` re-introduces classic mass assignment.
- **Dynamic Method Dispatch (`send` / `public_send` / `constantize`):** Watch endpoints taking a parameter like `type=User` or `action=export`.
- **SQL Fragments in ActiveRecord:** `User.where("email = '#{params[:email]}'")` or `.order(params[:sort])` (parameterize hash syntax `where(email: params[:email])` and allowlist `.order`).
- **YAML / Marshal Deserialization:** Check cookies or hidden fields for `BAh7...` (Base64-encoded Ruby Marshal header `\x04\x08`) — classic **A08:2025** finding!
- **Open Redirect via `redirect_to params[:url]`:** Fixed in newer Rails (`allow_other_host: false` default in Rails 7+), still frequent in older codebases or explicit `allow_other_host: true`.

---

## 15.6 Laravel (PHP)

- **Exposed `.env` / Debug Mode (`APP_DEBUG=true`):** Triggers **Ignition / Whoops** error pages showing DB passwords, `APP_KEY`, and environment variables. Never stop at confirming a 500 — note the exact exposure carefully without touching live DBs.
- **Known `APP_KEY` + Encrypted Cookies:** Laravel encrypts session/cookie data using `APP_KEY` (AES-CBC + HMAC). If `APP_KEY` leaks publicly (e.g., via `.env` or Git), report it immediately as **Critical** (allows forging cookies and in some PHP chains reaching deserialization).
- **Mass Assignment (`$guarded = []`):** Models using empty `$guarded` instead of explicit `$fillable` allow attackers to inject `is_admin=1` or `email_verified_at=...`.
- **Raw Eloquent Queries (`DB::raw`, `whereRaw`, `orderByRaw`):** Direct SQLi when concatenated with request inputs.
- **Signed URL Tampering & Missing `signature` Check:** Check whether routes intended to require `signed` middleware accept requests when `?signature=` is stripped or altered.

---

## 15.7 ASP.NET Core & Classic ASP.NET

- **`__VIEWSTATE` Security (Classic ASP.NET):** Prefixed with `/wEP` or `/wED`. Confirm `enableViewStateMac="true"` and encryption are enforced — never assume missing MAC is harmless (deserialization risk!).
- **Over-Posting (Model Binding):** In ASP.NET MVC/Core, accepting an Entity model directly inside `[HttpPost] public IActionResult Update(User user)` without a dedicated DTO lets attackers overwrite `IsAdmin` or `TenantId`.
- **Reverse-Proxy Case Sensitivity & Path Quirks:** Windows IIS treats `/Admin`, `/admin`, and `/ADMIN` identically, while an upstream Linux Nginx proxy rule blocking `/admin` may miss `/Admin`!
- **Exposed Swagger / OpenAPI:** Check `/swagger`, `/swagger/v1/swagger.json`, and `/elmah.axd` (classic error log viewer).

---

## 15.8 WordPress & CMS Targets

Many beginner bounties allow WordPress sites on marketing subdomains — **and marketing subdomains often share cookies or SSO with the main app!**

- **Read-only checks first:** `wp-json/wp/v2/users` (user enumeration), `xmlrpc.php` (`system.multicall` amplification/brute-force risk), `wp-config.php.bak` / `wp-content/debug.log` exposure, directory indexing on `/wp-content/uploads/`.
- **Plugin attack surface:** Most WordPress Criticals live in **third-party plugins**, not WordPress core — check versions passively via readme/asset query strings (`?ver=1.2.3`) and verify against known CVEs only within program rules.
- **Rest API custom routes:** Inspect `GET /wp-json/` to map custom `/wp-json/myplugin/v1/*` endpoints that frequently miss `permission_callback`!

---

## 15.9 Teacher's Corner: Why Stack Knowledge Multiplies Your First Bounty Odds

When a brand-new hunter lands on a target, they often throw the exact same 10 SQLi/XSS payloads at every box. When an experienced hunter lands on a target, they look at three headers + one JS file, whisper *"Oh! Next.js App Router + Supabase/Prisma + Nginx"*, and **immediately know the top 5 places tired engineers drop keys on that exact stack.**

Build yourself a personal **"Stack Cheat Card"** inside your notes: every time you recognize a framework on a real target, open your card and test those 5 specific mistakes first!

---

## Practical Labs

### Lab 15.1: Auditing a Server Action / API Route Bypass in Next.js or Express
- **Environment:** Local lab app (Next.js or Express + SQLite/Postgres).
- **Your Mission:** Identify and fix an endpoint that relies solely on hidden UI buttons or layout middleware instead of handler-level authorization.
- **Steps:**
  1. Walk the app as **Admin** with Intercept **off**; capture an administrative `POST` (or `Next-Action`) request in **Proxy → HTTP history**.
  2. Send it to **Repeater**, swap the cookie/token to **Low-Privilege User B**, and replay.
  3. Confirm whether the server returns `200 OK` (vulnerable) or `403 Forbidden` (protected), then patch the handler to check both session role and `orgId` server-side.

### Lab 15.2: Detecting Django Filter-Key Injection & Express Path Traversal Safely
- **Your Mission:** Compare vulnerable dynamic ORM filters / `path.join()` handlers against allowlisted/resolved equivalents.
- **Steps:**
  1. In a local lab endpoint like `GET /api/items?search=test` or `GET /api/download?file=report.txt`, inspect how the handler builds the query or file path.
  2. Test a safe path-normalization probe (`../` or `..%2f` targeting a benign local lab file like `hostname` or a dummy file outside `/uploads`).
  3. Verify the fix rejects traversal with `400`/`403` and sets `X-Content-Type-Options: nosniff`.

---

## Go Do This Before Moving On

1. **Build 3 personal "Stack Cheat Cards"** inside your `bug-hunting-notes/stacks/` folder right now — pick the 3 frameworks you see most on targets you like (for example: `nextjs.md`, `express.md`, `spring-boot.md`).
2. **Go search [HackerOne Hacktivity](https://hackerone.com/hacktivity) or Google** for **one real disclosed report** on each of those 3 frameworks and add the exact endpoint/mistake pattern straight onto your card.
3. **The next time you open an unfamiliar app**, spend 60 seconds fingerprinting its stack first and open the matching card *before* touching Repeater!

