# Module 2: Mastering the Core Burp Suite Workbench

Beginners live in Proxy Intercept. Professionals keep **Intercept off 95% of the time** and work seamlessly across **HTTP History → Repeater → Organizer → Intruder → Logger → Bambdas**. This module turns every core tool in the latest non-AI Burp Suite into muscle memory.

---

## 2.1 Proxy: Beyond Simple Interception

### Match and Replace Rules (Passive Exploitation Powerhouse)

Located at **Settings → Tools → Proxy → Match and replace rules** (and usable per-message via HTTP/WebSocket options), Match and Replace rewrites requests or responses on the fly *without* pausing traffic.

High-value everyday rules (toggle on only when needed):
- **Strip caching headers** (forces fresh server responses, revealing hidden headers/auth checks): Remove request header `^If-None-Match:.*$` and `^If-Modified-Since:.*$`.
- **Reveal disabled UI controls**: Replace response body `disabled="disabled"` or `disabled` cautiously on a scoped target (remember: *never* confuse unlocking a button with a real bug — you only have a vulnerability if the *server* accepts the request!).
- **Flip client-side role flags (to expose hidden admin routes)**: Replace `"isAdmin":false` with `"isAdmin":true` in **Response body** so the SPA renders the admin menu and calls hidden backend endpoints you can then audit properly.
- **Test IP-spoofing headers**: Add request header `X-Forwarded-For: 127.0.0.1`.
- **WebSocket Match and Replace**: Rewrite outgoing JSON frames in real time (e.g., `"role":"user"` → `"role":"admin"`).

### WebSockets History

When apps use `wss://` (chat, live dashboards, collaborative editors, trading platforms), every frame appears under **Proxy → WebSockets history**. Right-click any frame → **Send to Repeater** to replay or mutate frames interactively, even reconnecting with modified handshake headers (`Origin`, `Cookie`).

---

## 2.2 Repeater: Your Surgical Scalpel

Repeater is where 80% of real vulnerabilities are discovered and proven.

### Non-Obvious Repeater Power Features

1. **Request Inspector (Right Panel):**
   - Cleanly edits URL-decoded query params, cookies, body params, and HTTP/2 pseudo-headers without counting bytes or corrupting URL encoding.
   - Hovering over encoded text shows instant decoded Base64 / URL / JWT / Gzip previews.
2. **Protocol Control & Auto-Update `Content-Length`:**
   - Via the hamburger menu inside the Repeater message editor, you can disable **Update Content-Length** (mandatory for HTTP Request Smuggling labs) and disable **Normalize line endings** (`\r\n` vs `\n`).
   - Switch between **HTTP/1.1** and **HTTP/2** per tab via **Inspector → Request attributes → Protocol**.
3. **Tab Groups & Parallel Send (Single-Packet Attack):**
   - Right-click any Repeater tab → **Add tab to group → Create tab group**.
   - Click the dropdown arrow next to **Send** and choose:
     - **Send group in sequence (separate connections)** — useful for multi-step stateful chains (login → fetch CSRF → submit action).
     - **Send group in sequence (single connection)** — essential for Client-Side Desync and HTTP/1.1 pipelining tests.
     - **Send group in parallel (single-packet attack)** — fires up to ~20–30 HTTP/2 requests in a single TCP packet to expose race conditions with near-zero network jitter!
4. **Custom Actions (Repeater Scripting — Zero AI):**
   - Burp's **Custom Actions** panel sits alongside Repeater's Inspector. You write short Java scripts (using Montoya API objects) that execute **directly on the active request/response** inside Repeater without building a standalone JAR extension.
   - Examples: re-compute an HMAC-SHA256 signature header after you edit a JSON body, extract a JWT and dump its decoded claims + expiry, run quick regex extraction on a 500 KB JS response, or convert a request into a clean `curl` / Python snippet.
   - Save reusable Custom Actions straight to your **Bambda Library**.

---

## 2.3 Intruder: Precision Fuzzing Without Burning the Target

**Do not treat Intruder as a noisy brute-force hammer.** Treat it as a surgical hypothesis tester.

### The 4 Attack Types (Know Exactly When to Use Each)

| Attack Type | Payload Sets | Behavior | Classic Use Case |
| :--- | :---: | :--- | :--- |
| **Sniper** | 1 | Places each payload into one marker at a time (`§pos1§`, then `§pos2§`) | Testing SQLi/XSS/SSRF across 10 parameters cleanly |
| **Battering Ram** | 1 | Places the *same* payload into *all* markers simultaneously | Matching password + confirm-password, or mirroring header & body |
| **Pitchfork** | Multiple (1 per marker) | Iterates lists **in lockstep** (row 1 with row 1, row 2 with row 2) | Known `username:password` pairs; testing paired `userId` + `sessionToken` |
| **Cluster Bomb** | Multiple (1 per marker) | **Cartesian product** (every combination) | Credential spraying small lists; fuzzing `endpoint × HTTP method` |

### Essential Intruder Settings for Real Engagements

- **Resource Pools (Critical):** Always assign your attack to a custom Resource Pool (e.g., `Max concurrent requests: 5`, `Delay between requests: 250ms` for sensitive targets). This avoids triggering IP bans, WAF challenges, or accidental DoS.
- **Grep - Match:** Flag responses containing keywords (`SQL syntax`, `root:x:0:0`, `admin`, `Traceback`, `NullPointerException`).
- **Grep - Extract:** Pull exact dynamic values (like leaked usernames, balances, or CSRF tokens) into their own sortable results column.
- **Payload Processing Rules:** Transform payloads automatically before sending — e.g., prefix `"id="`, Base64-encode, URL-encode, or SHA-256 hash.
- **Uncheck "URL-encode these characters"** when sending raw syntax intentionally (like `<`, `>`, `'`, `"`, or double-encoded `%252e`).

---

## 2.4 Decoder, Comparer, Sequencer, Logger & Organizer

- **Decoder:** Chain transformations (`Smart decode`, URL, HTML, Base64, ASCII Hex, Octal, Gzip, Hashing). *Tip:* Burp's Inspector is faster for one-off checks; Decoder excels at multi-layer transforms (`URL → Base64 → Gzip`).
- **Comparer:** Byte-by-byte or word-by-word diff between two responses. Perfect for **Blind Boolean SQLi**, **authorization diffs** (User A vs User B), and **hidden parameter discovery** (baseline vs added param).
- **Sequencer:** Collects hundreds to thousands of session cookies, CSRF tokens, or password-reset codes and performs statistical FIPS-style randomness tests (character-level & bit-level entropy). *Caution:* Never run Sequencer against live production password-reset endpoints that email real users!
- **Logger:** Records **every single message sent by all Burp tools** (Proxy, Repeater, Intruder, Scanner, Extensions). Essential when auditing whether your extension leaked traffic out of scope or inspecting exact modified bytes sent by Intruder.
- **Organizer:** Your personal evidence vault. Send interesting requests/responses with **Ctrl+O** (`Cmd+O` on macOS). Modern Organizer tracks **response timing data** automatically (invaluable for blind timing anomalies), supports status labels (`New`, `In progress`, `Postponed`, `Ignored`, `Done`), and includes **collection-level notes** so you can document hypotheses, findings, and proof-of-concept steps cleanly for your final report.

---

## 2.5 Bambdas & The Bambda Library (Game-Changing Non-AI Feature)

**Bambdas** are short inline Java expressions/scripts backed by the **Montoya API** that replace rigid checkbox filters and let you add custom columns across **Proxy HTTP History, WebSockets History, Logger, and Target Site Map**. Burp's **Bambda Library** stores, categorizes, and lets you import/export reusable scripts across engagements.

### Production-Ready Bambda Filter Recipes

Paste these under **Proxy → HTTP history → Filter → Bambda mode** (verify minor method names against your Burp release's built-in autocomplete):

#### 1. Hunt JSON Endpoints Accepting State-Changing Methods (IDOR/BOLA Targets)
```java
var req = requestResponse.request();
var method = req.method();
var isStateChange = method.equals("POST") || method.equals("PUT")
    || method.equals("PATCH") || method.equals("DELETE");
var hasJson = req.contentType() == ContentType.JSON
    || (requestResponse.hasResponse() && requestResponse.response().statedMimeType() == MimeType.JSON);
return requestResponse.request().isInScope() && isStateChange && hasJson;
```

#### 2. Spot Potential SSRF, Open Redirect, or File Parameters
```java
var keywords = List.of("url", "uri", "redirect", "next", "dest", "return", "callback",
    "file", "path", "doc", "template", "proxy", "webhook", "fetch", "img");
return requestResponse.request().parameters().stream()
    .map(p -> p.name().toLowerCase())
    .anyMatch(name -> keywords.stream().anyMatch(name::contains));
```

#### 3. Catch Potential Misconfigured CORS Responses
```java
if (!requestResponse.hasResponse()) return false;
var resp = requestResponse.response();
var acao = resp.headerValue("Access-Control-Allow-Origin");
var acac = resp.headerValue("Access-Control-Allow-Credentials");
return acao != null && (acao.equals("*") || (acac != null && acac.equalsIgnoreCase("true")));
```

#### 4. Find Slow Responses (Timing Side-Channel / Heavy Queries / DoS Indicators)
```java
if (!requestResponse.hasResponse()) return false;
// On ProxyHttpRequestResponse (HTTP History), timingData() returns TimingData directly.
// Note: on generic HttpRequestResponse objects (e.g., some Logger/extension APIs),
// timingData() can return Optional<TimingData> instead — use Burp's autocomplete!
var td = requestResponse.timingData();
return td != null && td.timeBetweenRequestSentAndEndOfResponse().toMillis() > 1500;
```

#### 5. Custom Column Bambda: Extract Missing Security Headers
Add a custom column in **HTTP history → Column picker → Add Bambda column**:
```java
if (!requestResponse.hasResponse()) return "";
var r = requestResponse.response();
var missing = new ArrayList<String>();
if (!r.hasHeader("Content-Security-Policy")) missing.add("CSP");
if (!r.hasHeader("Strict-Transport-Security")) missing.add("HSTS");
if (!r.hasHeader("X-Content-Type-Options")) missing.add("XCTO");
if (!r.hasHeader("X-Frame-Options") && (r.headerValue("Content-Security-Policy") == null
    || !r.headerValue("Content-Security-Policy").contains("frame-ancestors"))) {
    missing.add("FRAME");
}
return String.join(",", missing);
```

---

## Practical Labs

### Lab 2.1: Building a Bambda Filter for High-Value API Traffic
- **Your Mission:** Filter a noisy 500+ request session down to state-changing, in-scope JSON endpoints carrying numeric or UUID identifiers.
- **Steps:**
  1. Browse OWASP Juice Shop thoroughly (register, log in, search, basket, checkout, feedback).
  2. Open **Proxy → HTTP history → Filter bar → Bambda mode**.
  3. Paste Recipe #1 above and save it to your **Bambda Library** as `State-Changing JSON (In-Scope)`.
  4. Send the top 5 most interesting endpoints to **Organizer** (`Ctrl+O`) and add a collection note documenting what authorization assumption each endpoint makes.

### Lab 2.2: Response Diffing with Comparer & Token Entropy with Sequencer
- **Your Mission:** Spot subtle authorization diffs and verify session token randomness.
- **Steps:**
  1. Capture two authenticated requests for the same profile endpoint (one valid, one with a bogus ID) in **Repeater**.
  2. Right-click each response → **Send to Comparer** → run **Words** diff to isolate the exact changed fields, headers, or error messages.
  3. Right-click a login response that sets a `Set-Cookie: session=...` (in a local lab only) → **Send to Sequencer**.
  4. Select the cookie parameter, click **Start live capture**, gather at least 500 tokens, and click **Analyze now**. Inspect **Summary**, **Character-level**, and **Bit-level** entropy graphs — confirm whether the server uses a CSPRNG (typically >100+ bits effective entropy) or a predictable pattern.

---

## 2.6 Inside Burp's Exact Message Processing Pipeline

When a request leaves your browser and passes through multiple Burp features simultaneously, **execution order matters** — understanding this prevents hours of confusing "why didn't my Match & Replace show up?" debugging:

```text
Incoming Browser Request
  1. Proxy Listener (TLS termination + Invisible proxy host resolution)
  2. Proxy Intercept (manual pause/edit if Intercept is ON)
  3. Proxy Match & Replace rules (standard + regex + script rules)
  4. Extensions: ProxyRequestHandler (Montoya API / legacy)
  5. Recorded in Proxy → HTTP History
  6. Outgoing HTTP Pipeline: Session Handling Rules & Macros
  7. Extensions: HttpHandler (runs for ALL tools: Proxy, Repeater, Intruder, Scanner!)
  8. Recorded in Logger (exact final bytes transmitted on wire!)
  9. Upstream Network Socket → Target Server
```

**Practical consequences:**
- **Proxy History** shows what passed through the browser (before Session Handling Rules or `HttpHandler` extensions modified headers!).
- **Logger** shows the **true ground-truth bytes** sent over the socket across *every* Burp tool. Whenever an authorization macro or signing script behaves strangely, open **Logger** first — never guess!
- **Match & Replace** applies only to **Proxy** (and WebSockets), *not* directly to requests you edit and re-send inside Repeater (unless you build a Session Handling Rule, Repeater Custom Action, or Montoya `HttpHandler`!).

---

## 2.7 Advanced Intruder Engineering: Grep-Extract, Payloads & Resource Pools

### Sizing Resource Pools Without Causing Outages
Before launching *any* automated Intruder run:
- **Public Bug Bounty / Shared Staging:** `Max concurrent requests: 3–5`, `Delay: 200–500 ms` (with random jitter if available).
- **Rate-Limited Login/OTP Endpoints:** Always test lockout behavior manually with 3 requests first. Never point 50 threads at an account you don't own!
- **Local Docker Labs:** `Max concurrent requests: 10–25`, `Delay: 0 ms` is safe on your own machine.

### Power Intruder Payload Types Beyond "Simple List"
| Payload Type | Best Real-World Use Case | Example |
| :--- | :--- | :--- |
| **Simple list** | Endpoints, parameters, usernames, IDs, headers | Curated API wordlist |
| **Numbers** | Sequential IDOR enumeration (own test range) | `1000` to `1050`, step `1` |
| **Dates** | Predictable backup filenames or report exports | `2026-01-01` to `2026-06-30` |
| **Brute forcer** | Exhaustive short-code verification (local labs) | `a–z0–9`, min 3 max 3 |
| **Null payloads** | Race/lockout timing verification, CSRF checks, cache probing | Send identical request 25× |
| **Character substitution / Case modification** | WAF & validation filter edge-case checks | `admin` → `AdMiN`, `4dm1n` |
| **Recursive grep** | Chaining paginated tokens or multi-step IDs (single-threaded!) | Extract `nextCursor` → feed next request |

### Using Grep-Extract With Precision Regexes
Instead of opening 200 responses one by one:
1. Open **Intruder → Settings → Grep - Extract → Add**.
2. Click **Fetch response**, highlight the dynamic text (e.g., `"email":"alice@test.com"`), and let Burp generate start/end anchors — or switch to regex mode (`"email"\s*:\s*"([^"]+)"`).
3. Every row in the Intruder results table now displays the extracted value in its own sortable column — exportable cleanly to CSV for reporting!

---

## 2.8 Five More Production Bambda Recipes (Bambda Library Ready)

#### 6. Detect Responses Containing Potential Secrets / High-Value Keys
```java
if (!requestResponse.hasResponse()) return false;
var body = requestResponse.response().bodyToString();
var pattern = java.util.regex.Pattern.compile(
    "(AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|ghp_[0-9A-Za-z]{36}|-----BEGIN [A-Z ]*PRIVATE KEY-----)"
);
return requestResponse.request().isInScope() && pattern.matcher(body).find();
```

#### 7. Isolate GraphQL Operations by Type (Queries vs Mutations)
Add as a custom **HTTP History column** to label every `/graphql` request immediately:
```java
var req = requestResponse.request();
if (!req.path().toLowerCase().contains("graphql")) return "";
var body = req.bodyToString();
var m = java.util.regex.Pattern.compile("\\\"operationName\\\"\\s*:\\s*\\\"([^\\\"]+)\\\"").matcher(body);
String op = m.find() ? m.group(1) : "(anonymous)";
String kind = body.contains("mutation ") ? "MUTATION" : (body.contains("subscription ") ? "SUB" : "QUERY");
return kind + ": " + op;
```

#### 8. Surface Set-Cookie Attributes Missing `HttpOnly`, `Secure`, or `SameSite`
```java
if (!requestResponse.hasResponse()) return false;
return requestResponse.response().headers().stream()
    .filter(h -> h.name().equalsIgnoreCase("Set-Cookie"))
    .map(h -> h.value().toLowerCase())
    .anyMatch(v -> !v.contains("httponly") || !v.contains("secure") || !v.contains("samesite"));
```

#### 9. Find 401 / 403 Responses Worth Testing for Access Control & Method Bypasses
```java
if (!requestResponse.hasResponse()) return false;
int code = requestResponse.response().statusCode();
return requestResponse.request().isInScope() && (code == 401 || code == 403);
```

#### 10. Highlight Potential Cacheable Authenticated Endpoints (Web Cache Deception Leads)
```java
if (!requestResponse.hasResponse()) return false;
var req = requestResponse.request();
var res = requestResponse.response();
boolean hasAuth = req.hasHeader("Cookie") || req.hasHeader("Authorization");
var cc = res.headerValue("Cache-Control");
boolean cacheHeader = cc != null && (cc.toLowerCase().contains("public") || cc.toLowerCase().contains("max-age"));
boolean cdnHit = res.hasHeader("X-Cache") || res.hasHeader("CF-Cache-Status") || res.hasHeader("Age");
return hasAuth && (cacheHeader || cdnHit);
```

---

## 2.9 Professional Organizer Triage Workflow

Treat **Organizer** as your active engineering lab notebook (not just a screenshot dump):
1. **Standardize status labels across every engagement:**
   - `New` → Interesting request spotted during walkthrough, not tested yet.
   - `In progress` → Actively probing in Repeater/Intruder.
   - `Postponed` → Needs second account, admin access, or chained bug.
   - `Done` → Verified finding (ready for report) OR verified secure.
   - `Ignored` → False positive / dead end (keep with a 1-line note so you *never waste 20 minutes re-testing it tomorrow!*).
2. **Use Organizer collection-level notes** to maintain a running list of:
   - Discovered tenant IDs / account roles
   - Observed JWT `kid` / signing algorithm details
   - Unresolved hypotheses ("Check if `/v1/export` validates `orgId` after async worker finishes")
3. **Inspect Organizer's timing column:** Sort items by response time to instantly spotlight heavy SQL joins, SSRF timeouts, or user-enumeration latency differences.

### Lab 2.3: Pipeline Tracing & Custom GraphQL Column Bambda
- **Your Mission:** Verify execution order between Proxy History and Logger, and build a reusable Bambda column.
- **Steps:**
  1. Add a harmless Proxy Match & Replace request header rule (`X-Guide-Test: 1`).
  2. Browse your local lab and confirm the header appears in **Logger** and upstream traffic.
  3. Add Bambda Recipe #8 (missing cookie flags) in **Proxy → HTTP history → Filter** and Recipe #7 as a custom column to triage API traffic rapidly.

---

## 2.10 Teacher's Mental Model: Which Burp Tool Do I Open Right Now?

When students ask me *"I see a weird request — which tab do I send it to?"*, I tell them to think of Burp Suite like a tidy workshop bench:

- **Proxy → HTTP History** is your **security camera footage**. It passively records everything your browser did. Start here whenever you want to understand how a feature works.
- **Repeater (`Ctrl+R`)** is your **magnifying glass and tweezers**. Whenever you want to ask *"what happens if I change just this one parameter from `101` to `102`?"*, you open Repeater.
- **Comparer** is your **spot-the-difference game**. Humans are terrible at squinting at two 400-line JSON responses. Send both to Comparer and let it highlight the *exact single word* that changed!
- **Organizer (`Ctrl+O`)** is your **lab notebook / evidence locker**. If you open 60 Repeater tabs, you will lose your mind. Keep Repeater tidy (5–10 active tabs) and archive interesting clues into Organizer with short notes explaining *why* you saved them.
- **Intruder (`Ctrl+I`)** is your **patient assistant** that tries a list of hypotheses for you (always inside a polite, rate-limited Resource Pool!).
- **Decoder** is your **Swiss Army knife** for peeling layers of URL, Base64, Hex, or Gzip encoding — though for quick peeks, highlighting text and reading the **Inspector** on the right is even faster!
- **Sequencer** is your **math teacher** who checks whether tokens are genuinely unpredictable instead of trusting your eyes.
- **Logger** is your **flight data recorder**. Whenever a macro, extension, or Bambda behaves strangely and you say *"Wait, what did Burp actually send?"*, Logger tells you the absolute truth.

### A Friendly Tip on Bambdas
If Java syntax makes you nervous, do not worry — you do **not** need to be a Java developer to use Bambdas. Start by copying one recipe from this book, pasting it into the Bambda filter box, reading it almost like English (`isInScope && isStateChange && hasJson`), and changing one single keyword (like adding `"invoice"` to the parameter list). Within a week you'll be tweaking Bambdas effortlessly!

### Common Accuracy Gotcha in Burp
Remember: **HTTP History does NOT show modifications made later by Session Handling Rules or Montoya `HttpHandler` extensions.** Always verify final transmitted headers inside **Logger** before concluding a header wasn't sent.

---

## Go Do This Before Moving On

Do not just admire the Bambda snippets — **run them with your own hands**:
1. **Open Proxy → HTTP history** on a local lab (like **[OWASP Juice Shop](https://github.com/juice-shop/juice-shop)** or a PortSwigger Academy lab), switch the filter to **Bambda mode**, paste one filter from Section 2.5, and hit **Apply**. Intentionally break one line, read the compiler error, and fix it.
2. **Save 3 interesting requests into Organizer**, rename them clearly, and write a 1-line hypothesis note on each one (*"Check if user B can read this invoice ID"*).
3. **Open Sequencer** on a session cookie inside your local lab, capture **500+ samples**, and read both the Summary entropy score and the Character-level bars yourself.
4. **Practice 5 keyboard shortcuts** until you stop right-clicking: `Ctrl+R` (Repeater), `Ctrl+I` (Intruder), `Ctrl+O` (Organizer), `Ctrl+Space` (Send in Repeater), and `Ctrl+U` (URL-encode).


