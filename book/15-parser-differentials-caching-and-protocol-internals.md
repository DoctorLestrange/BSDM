# Module 14: Deep Protocol Internals, Parser Differentials & Multi-Layer Caching

Many of the most sophisticated vulnerabilities ever discovered on major platforms — request smuggling, cache poisoning, cache deception, SSRF allowlist bypasses, WAF evasions, and broken access rules — come from a single computer-science problem: **two components in the request pipeline parse the same bytes differently.**

This module gives you the exact mental models to recognize parser differentials systematically using Burp Suite.

---

## 14.1 URL Parser Differentials (RFC 3986 vs WHATWG vs Libraries)

When an application accepts a URL (for OAuth `redirect_uri`, webhooks, avatars, CORS checks, or SSRF allowlists), **Validator A** parses it differently from **HTTP Client B**:

| Input URL Pattern | Ambiguity / Disagreement | Security Layer Affected |
| :--- | :--- | :--- |
| `http://trusted.test@internal.test/` | Userinfo (`trusted.test@`) vs Host (`internal.test`); some regexes read `trusted.test` as the host | SSRF, OAuth `redirect_uri`, Open Redirect |
| `http://internal.test\@trusted.test/` | Backslash `\` treated as path separator `/` by browsers/WHATWG, but literal authority char by older RFC 3986 parsers | OAuth, SSRF, Redirect allowlists |
| `http://trusted.test:80@internal.test/` | Port handling + `@` confusion across `curl`, Python `urllib`, Java `URI`, Go `net/url` | SSRF |
| `http://internal.test#trusted.test` | Fragment (`#`) vs authority/host regex matching | Open Redirect, Allowlists |
| `http://internal.test%2f@trusted.test` | Percent-encoded delimiter decoded *after* host check | SSRF, Reverse Proxy |
| `https:trusted.test` or `///evil.test` | Scheme-relative / missing-slash normalization differences | Open Redirect, CSP, OAuth |
| Full-width Unicode dots `１２７。０。０。１` | NFKC/IDNA normalization after filter check converts Unicode to ASCII `127.0.0.1` | SSRF, Email/Domain validation |

### Systematic Testing Habit in Burp Repeater
Whenever an input looks like a URL:
1. Send a **harmless baseline** URL you own (`https://example.com/ok`). Record exact status + error message.
2. Probe **authority ambiguity** (`@`, `#`, `?`, `\`, port `:80`, trailing dot `example.com.`).
3. Probe **scheme ambiguity** (`http`, `https`, uppercase `HTTP`, whitespace/control trimming).
4. Observe **which layer rejected it**: did the front-end edge return a fast `403` HTML error, or did the backend JSON parser return `400 Invalid URL` with a stack-specific wording?

---

## 14.2 HTTP Message Framing & Multi-Hop Translation Hazards

Every modern web request typically crosses **2 to 4 HTTP implementations** before hitting your code:

```text
Client (Browser / Burp)
   ──[HTTP/2 over TLS]──► Edge CDN (Cloudflare / Akamai / Fastly)
   ──[HTTP/1.1 Keep-Alive]──► Reverse Proxy / Load Balancer (ALB / Nginx / HAProxy)
   ──[HTTP/1.1 or uWSGI]──► App Runtime (Node / Gunicorn / Tomcat / Puma / Kestrel)
```

### Where Framing Ambiguities Occur
1. **`Content-Length` vs `Transfer-Encoding` Priority:**
   - RFC 9112 mandates rejecting ambiguous messages containing *both* headers (or prioritizing `Transfer-Encoding`).
   - Legacy or custom proxies may fall back to `Content-Length` when `Transfer-Encoding` contains unexpected casing, whitespace, tabs, duplicate values, or obfuscation.
2. **HTTP/2 → HTTP/1.1 Downgrade Translation:**
   - HTTP/2 carries header names and values as binary length-prefixed strings — it does not inherently ban `\r`, `\n`, or `:` inside raw framing unless strictly validated.
   - If a CDN converts an HTTP/2 header into HTTP/1.1 plaintext without rejecting CR/LF/NUL/spaces, extra headers or body framing tokens can leak across the hop boundary.
3. **Header-Name Folding & Space Handling:**
   - Differences in trimming `Header : value`, leading whitespace, duplicate `Content-Length` headers (`CL: 10` and `CL: 20`), or duplicate `Host` headers (`Host: public.test` + `Host: internal.test`).
4. **Connection Reuse Scope:**
   - Request smuggling is *only* observable when the intermediary **pools/reuses a single upstream TCP connection** across sequential requests. If the upstream opens a brand-new connection per request, desyncs stay isolated to that single request (still worth reporting as protocol violation / tunnelling risk where applicable!).

### Burp Repeater Inspection Checklist (Safe Lab Verification)
- Toggle **Inspector → Request attributes → Protocol** between `HTTP/1.1` and `HTTP/2`.
- Use **Logger** to confirm the *exact* bytes Burp transmitted (remember Repeater's `Update Content-Length` and `Normalize line endings` options alter what goes on the wire!).
- Note upstream server banners, timing deltas, and connection behavior (`Connection: keep-alive` vs `close`, `Alt-Svc: h3=...`).

---

## 14.3 JSON, XML & HTML Parser Quirks

### JSON Parser Differentials
| Quirk | Example | Risk When Middleware & Backend Disagree |
| :--- | :--- | :--- |
| **Duplicate Object Keys** | `{"role":"user","role":"admin"}` | One parser takes **first** key (middleware checks `"user"`); another takes **last** key (backend reads `"admin"`)! |
| **Integer Precision & BigInt** | `{"amount": 9007199254740993}` | JavaScript `IEEE 754` rounds `2^53+1` silently to `9007199254740992` while Python/Go store exact precision |
| **Unicode Escape Sequences** | `{"\u0072ole":"admin"}` | Naive regex filters looking for literal `"role"` miss `\u0072ole`, while `JSON.parse` decodes it seamlessly |
| **Type Coercion** | `"admin": "false"` vs `false` vs `[]` vs `0` | Loose truthiness (`if (req.body.admin)`) treats string `"false"` or empty array `[]` as **truthy**! |
| **Trailing Commas / Comments** | `{"a":1, /* comment */}` | Non-strict parsers (JSON5, Python wrappers) accept syntax that strict JSON WAF inspectors skip |
| **Prototype Keys** | `"__proto__"`, `"constructor"`, `"prototype"` | Unsafe deep-merge utilities pollute prototype chains in JavaScript runtimes |

### HTML / Browser Parser Quirks (Why Mutation XSS Happens)
HTML sanitizers often parse user markup into a DOM tree, strip unsafe tags/attributes, then serialize it back to an HTML string — and the browser **re-parses** that serialized string.
- Context shifts across `<svg>`, `<math>`, `<style>`, `<noscript>`, `<template>`, and `<textarea>` **foreign content namespaces** cause serializers and browsers to disagree on where text ends and active markup begins.
- **Golden remediation rule:** Never run regexes against HTML. Use an actively maintained, browser-aligned sanitizer (**DOMPurify** configured strictly) AND render sanitized output with proper CSP.

---

## 14.4 Deep Multi-Layer Caching Mechanics

Understanding **cache keys**, **normalization**, and **delimiter rules** unlocks both **Web Cache Poisoning** and **Web Cache Deception** across Cloudflare, Akamai, Fastly, Varnish, CloudFront, and Nginx `proxy_cache`.

### Cache Key Anatomy
```text
Typical Default Key = (Scheme, Host, Path, Query String)
```
Wait — what is commonly **excluded** from the default key?
- Request headers (`X-Forwarded-Host`, `X-Forwarded-Scheme`, `X-Original-URL`, `Accept-Language`, `Origin`, `Referer`, `User-Agent`)
- Request body on `GET` requests (*Fat GET*)
- Cookies (unless explicitly added via `Vary: Cookie`)
- Sometimes **specific query parameters** (analytics params like `utm_source`, `utm_campaign`, `fbclid`, `gclid` are stripped from cache keys by CDNs!)

### Delimiter & Normalization Discrepancies (Cache Deception Root Cause)
| Path Pattern Sent | Origin Framework Behavior | CDN Cache Rule Behavior |
| :--- | :--- | :--- |
| `/profile/foo.css` | Some frameworks treat `/foo.css` as unused path segment and serve `/profile` | CDN sees `.css` extension → **caches private response!** |
| `/profile;x.js` | Java Spring/Tomcat strips `;x.js` matrix parameter → serves `/profile` | CDN sees literal path ending in `.js` → caches! |
| `/profile%23.css` | Origin decodes `%23` as `#` (fragment) → serves `/profile` | CDN ignores encoding and matches `.css` → caches! |
| `/profile%3f.css` | Origin decodes `%3f` as `?` (query) → serves `/profile` | CDN treats whole string as static path ending in `.css` |
| `/static/..%2fprofile` | Origin normalizes `..%2f` to `/profile` (authenticated data!) | CDN matches `/static/` prefix rule → caches private page! |

### Safe Cache Testing Rules (Always Protect Real Users!)
1. **Always append a unique cache-buster** (`?cb=bfg9182` or unique `Origin`/`Accept` when keyed) while testing poisoning vectors so real visitors never receive modified content.
2. Inspect response headers rigorously: `Cache-Control`, `Age`, `X-Cache`, `X-Cache-Hits`, `CF-Cache-Status`, `Surrogate-Control`, `Vary`, `ETag`.
3. Verify caching **in two steps**:
   - Step 1: Send the test request with your header/modifier + cache-buster; confirm `MISS`.
   - Step 2: Send a *clean* request (remove your modifier!) with the **same cache-buster**; confirm `HIT` + reflected value persisted!
4. **Defensive Fix for Cache Deception:** Never cache based solely on URL file extensions or `/static/` prefixes; honor explicit `Cache-Control: no-store, private` headers from origin, and ensure **identical path normalization** between CDN and origin server!

---

## Practical Labs

### Lab 14.1: Comparing JSON Parser Behavior (Duplicate Keys & Unicode Escapes)
- **Environment:** Local API lab (e.g., Node/Express proxy in front of Python/Go backend).
- **Your Mission:** Prove whether an intermediary validator and backend service parse duplicate keys or Unicode escapes identically.
- **Steps:**
  1. Capture a `POST` request carrying a JSON object (e.g., `{"action":"read","scope":"self"}`) in **Repeater**.
  2. Send a duplicate-key probe (`{"action":"read","action":"update"}`) and observe which value each layer logs/enforces.
  3. Send a Unicode-escaped key (`{"\u0061ction":"read"}`) and record whether validation treats it equivalently to `"action"`.

### Lab 14.2: Mapping CDN/Proxy Cache-Key Normalization
- **Environment:** PortSwigger Academy — Web Cache Deception & Web Cache Poisoning labs.
- **Steps:**
  1. Pick a dynamic endpoint with a unique cache-buster `?cb=lab101`.
  2. Record baseline `Cache-Control`, `Vary`, `Age`, and `X-Cache` headers across two consecutive requests.
  3. Test delimiter handling (`;`, `%2f`, `%3f`, `%23`) against `/my-account` using **Comparer** to map exactly where the proxy's path rule diverges from the origin router.
  4. Test **Param Miner → Guess headers** against the `?cb=lab101` URL to locate unkeyed headers reflected in the response.

---

## 14.5 Teacher's Corner: The "Game of Telephone" Behind Elite Web Bugs

If you ever read a breathtaking security write-up and thought *"How on earth did the researcher even think to try `/profile%3f.css` or `{"role":"user","role":"admin"}`?"*, here is the comforting truth: **they weren't guessing randomly.** They were playing one simple game in their head:

> **"How many computers are going to read this exact same message, and could two of them disagree about what it means?"**

That's the entire theory of **parser differentials** in one sentence — it's literally a **game of telephone**:
- **URL parsers:** Imagine mailing a postcard addressed to `https://bank.com@attacker.com/`. One postal clerk glances at the start and shouts *"Looks like bank.com — approved!"* The actual delivery driver reads past the `@` symbol and drives straight to `attacker.com`!
- **Duplicate JSON keys:** Imagine handing a form to a security guard that says:
  `role: visitor` on line 1, and `role: manager` on line 2. The guard stops reading after line 1 (*"Visitor — go ahead!"*). The payroll desk at the end of the hall keeps reading and uses the *last* line (*"Manager — here's the vault key!"*).
- **Web Cache Deception:** Imagine a coat-check attendant (**CDN**) whose only rule is *"Hang anything ending in `.css` on the public rack out front!"* Meanwhile, the tailor in the back room (**origin app**) looks at `/account/anything.css`, shrugs off `anything.css`, and hands back your **private account page**. Because the URL ended in `.css`, the attendant proudly hangs your private profile on the public rack for the next stranger who asks for that URL!
- **HTTP Smuggling / Framing:** Think of two warehouse workers unloading unmarked boxes. Worker 1 counts *by weight* (`Content-Length`). Worker 2 reads *labels taped inside each box* (`Transfer-Encoding: chunked`). Sooner or later, half of Customer A's crate accidentally gets taped onto the front of Customer B's delivery.

Once you start looking at every web request as **multiple parsers playing telephone**, you will stop feeling like advanced bugs are magic tricks — they become calm, logical engineering puzzles.

### Quick Accuracy Check for Your Notes
- **Is `2^53 - 1` really `9007199254740991`?** Yes! That is JavaScript's `Number.MAX_SAFE_INTEGER` (IEEE 754 double-precision float). Above it, adjacent integers collide — `9007199254740993` silently rounds to `9007199254740992` in standard JS `JSON.parse()` unless parsed as a string or `BigInt`.
- **Does `Cache-Control: private` guarantee zero caching?** Almost always at compliant shared CDNs — *however*, misconfigured custom CDN edge rules (such as aggressive *"Cache Everything"* rules keyed on file extension) can occasionally override origin headers. Always verify empirically using `Age`, `X-Cache`, or `CF-Cache-Status` with your own `?cb=` cache-buster!
- **Why can't you trust Repeater blindly when testing smuggling or weird headers?** Remember two Burp Repeater defaults: **Update Content-Length** and **Normalize line endings (LF → CRLF)**. Before sending any protocol-framing test in a lab, open **Burp's Logger** (or Repeater's Inspector/menu toggles) so you confirm the *exact* raw bytes that actually left your machine.

---

## Go Do This Before Moving On

1. **Complete 2 Web Cache Deception labs** on **[PortSwigger Web Security Academy](https://portswigger.net/web-security/alllabs)** and inspect `Cache-Control`, `Age`, and `X-Cache` on every single request.
2. **Open Node.js in your terminal** and run `JSON.parse('{"role":"user","role":"admin"}')` and `JSON.parse('{"n":9007199254740993}')` with your own eyes — seeing the output live locks parser differentials into memory forever!
3. **Read one recent article from [PortSwigger Top 10 Web Hacking Techniques](https://portswigger.net/research/top-10-web-hacking-techniques)** involving URL/cache/HTTP parser disagreements and summarize the mismatch in 3 lines in your notebook.


