# Module 18: Advanced Server-Side Edge Cases — EL/XSLT/SSI, SSE, GraphQL Federation, HTTP/3 & Client-Side Desync

Once you are comfortable with core OWASP classes, you will occasionally encounter **exotic backend features** where standard guides go completely silent. This module gives you accurate, practical mental models for those exact edge cases using Burp Suite.

---

## 18.1 Expression Language (EL, SpEL, OGNL), XSLT & SSI Injection

Modern enterprise Java apps, XML/PDF pipelines, and legacy Nginx/Apache pages sometimes evaluate **expressions or transforms** rather than plain SQL or HTML templates.

### 1. Safe Detection Matrix (Authorized Labs Only)
| Engine / Context | Where It Hides | Safe Arithmetic Canary | Hardened Fix |
| :--- | :--- | :--- | :--- |
| **Java EL / JSP** | Legacy JSF/JSP apps, error/message tags | `${7*7}` (look for `49`) | Escape/never interpolate untrusted strings into EL expressions |
| **Spring SpEL** | Spring custom annotations, notification rules, sort/filter expressions | `${7*7}` or `#{7*7}` | Use `SimpleEvaluationContext` (read-only/restricted) instead of `StandardEvaluationContext` |
| **OGNL** | Older Apache Struts / Jira-style apps | `%{7*7}` | Keep framework patched; never pass request data into OGNL |
| **XSLT Transforms** | XML-to-HTML/PDF invoice or report generators | Harmless XSLT function probe (e.g., `xsl:value-of select="system-property('xsl:vendor')"`) | Disable external entities/extension functions; avoid user-supplied stylesheets |
| **SSI (Server-Side Includes)** | Legacy `.shtml` / Apache / Nginx SSI pages | `<!--#echo var="DATE_LOCAL" -->` | Disable SSI on user-influenced paths; escape `<` and `>` |

*Safety rule:* Always stop at **harmless arithmetic or vendor-property confirmation** in authorized tests — never attempt file tampering or disruptive command chains!

---

## 18.2 Server-Sent Events (SSE) & Streaming Endpoints

Real-time dashboards, notification feeds, and ticker UIs increasingly use **Server-Sent Events** (`Content-Type: text/event-stream`) instead of WebSockets.

### How SSE Looks in Burp Suite
```http
GET /api/events?channel=org-104 HTTP/1.1
Host: app.target.test
Accept: text/event-stream
Cookie: session=<USER_A_SESSION>
```
```http
HTTP/1.1 200 OK
Content-Type: text/event-stream
Cache-Control: no-cache

event: notification
data: {"orgId":"org-104","message":"Invoice #882 paid"}

event: ping
data: {}
```

### High-Value Bugs to Check on SSE Endpoints
1. **Channel / Tenant IDOR:** Swap `?channel=org-104` → `org-105` or `?userId=...` inside Repeater (note: cancel/time-out streaming responses cleanly in Repeater after confirming the first chunk!).
2. **Auth Check Only at Connect Time:** Does a stream keep delivering private events for **hours** after the user logs out or gets removed from the org?
3. **Tokens Leaked in Query Strings:** Because native browser `EventSource` cannot send custom `Authorization:` headers, devs often pass `?access_token=eyJ...` in the URL — leaking tokens into server access logs, proxies, and monitoring dashboards!
4. **DOM XSS on Client Event Handlers:** Check how the frontend parses `event.data` — `element.innerHTML = JSON.parse(e.data).message` is instant stored/reflected XSS!
5. **Proxy / CDN Buffering & Caching:** Confirm `Cache-Control: no-store, no-cache` and ensure CDNs never buffer/share SSE responses between tenants.

---

## 18.3 GraphQL Federation & Micrograph Boundaries

Large companies stitch multiple team GraphQL services behind **Apollo Federation / Router** (a supergraph gateway fronting subgraphs like `users`, `billing`, `orders`).

### Subtle Federation Security Bugs
- **Inconsistent `@auth` / Directive Enforcement Across Subgraphs:** Querying `me { invoices { secretNote } }` may be blocked on the `users` resolver yet reachable directly via `node(id: "...") { ... on Invoice { secretNote } }` or a federated `_entities` lookup!
- **Forgotten Internal Subgraph URLs:** Sometimes subgraphs are exposed directly on internal/staging hosts without the gateway's authentication middleware or query-depth limits.
- **Cross-Subgraph DoS / N+1 Cost Amplification:** Verify whether the router enforces **depth limiting**, **complexity scoring**, and **alias caps** rather than trusting clients.
- **Field-Level Privacy Leaks via `@shareable` / Key Fields:** Inspect whether querying federated key fields exposes internal UUIDs, emails, or tenant metadata across teams.

---

## 18.4 HTTP/3 (QUIC) & Burp Suite Realities

Modern CDNs (Cloudflare, Fastly, Google) advertise HTTP/3 via:
```http
Alt-Svc: h3=":443"; ma=86400
```
**What every tester needs to know accurately:**
- Standard Burp Suite Proxy intercepts **HTTP/1.1 and HTTP/2 over TCP/TLS** — it does **not** natively proxy UDP-based QUIC/HTTP/3 through standard browser HTTP proxy settings (and Chromium automatically falls back cleanly to HTTP/2 over TCP when proxied through Burp!).
- **Why HTTP/3 still matters during testing:**
  1. Check whether edge rate-limits, WAF policies, or logging rules behave *identically* on HTTP/3 vs HTTP/2 (when testing in an authorized environment with an HTTP/3 client like `curl --http3` against your lab).
  2. Never assume a header-smuggling issue found over HTTP/2→HTTP/1.1 downgrade disappears under HTTP/3 without verifying how the edge translates HTTP/3 to the upstream HTTP/1.1 origin!
  3. Notice `0-RTT` early data replay considerations on non-idempotent endpoints (`POST`, `PUT`, `DELETE`) — RFC 8470 warns servers to reject `Early-Data: 1` requests for unsafe state-changing methods with `425 Too Early`.

---

## 18.5 Client-Side Desync (CSD) & Pause-Based Desync (Conceptual)

In Module 8 you learned classic server-to-server request smuggling (CL.TE, TE.CL, H2.CL, H2.TE). Two modern cousins worth knowing conceptually:

1. **Client-Side Desync (CSD):**
   Even when a server sits directly on the internet with **no vulnerable proxy behind it**, if it ignores `Content-Length` on a request (for example, returning a `301`/`302` redirect or static page *without reading the POST body*) while keeping the **TCP connection alive**, a victim's browser reusing that connection can have leftover bytes parsed as the start of the *next* request!
   - *Burp Repeater check (safe local lab):* Send two requests over **one single connection** using Repeater's **"Send group in sequence (single connection)"** — if request #1 contains a body the server ignores, inspect whether request #2 receives an unexpected `404` or `405` prefix mismatch.
2. **Pause-Based Desync:**
   Some reverse proxies time out while forwarding a partial request body and **respond early** while leaving the upstream connection open and out-of-sync. Always report protocol-framing anomalies observed in authorized labs with exact **Logger** byte transcripts — never spray speculative desync probes at live production users!

---

## 18.6 Teacher's Corner: Staying Calm When You Hit Weird Tech

Every veteran bug hunter remembers the first time they saw `text/event-stream`, `Alt-Svc: h3=":443"`, or a federated GraphQL `_entities` query and thought *"Uh-oh, I've never seen this before — I should move on."*

**Don't move on! Celebrate!**
When a feature looks slightly unfamiliar, 90% of other beginners *skip it* — which means **way less competition for you.** Just slow down, open Burp **Repeater**, and ask the same 4 timeless questions:
1. Who is allowed to call this? (Swap/remove auth + swap tenant/channel ID.)
2. Does it stop trusting me the moment I log out? (Replay old stream/token.)
3. What happens if I hand unexpected types, quotes, or math expressions?
4. Where do the output bytes actually land in the browser or next service?

---

## Practical Labs

### Lab 18.1: Auditing an SSE Stream for Auth & Revocation Parity
- **Environment:** Local Express/Fastify app with `/api/events?channel=...`.
- **Steps:**
  1. Capture the `GET /api/events` request in **Burp Proxy → HTTP history**.
  2. Test accessing another user's channel (`channel=user-b`) inside **Repeater** using User A's cookie.
  3. Confirm auth checks run **both** on connection open **and** before pushing sensitive events after user logout/deactivation.

### Lab 18.2: Checking Single-Connection Framing Hygiene (Lab Only)
- **Your Mission:** Practice Repeater's **Send group in sequence (single connection)** on a local reverse-proxy lab without risking live users.
- **Steps:**
  1. Create a Repeater tab group with Tab 1 (`POST /redirect-test` with a harmless 10-byte body) and Tab 2 (`GET /health`).
  2. Send using **single connection** and inspect **Logger** to confirm exact byte framing and whether the server drains the body cleanly or closes the connection on mismatch.

---

## Go Do This Before Moving On

1. **Watch one [DEF CON Conference](https://www.youtube.com/@DEFCONConference) talk** on GraphQL Federation, HTTP desync, or browser/server edge cases — pick something slightly outside your comfort zone and take 5 bullet notes.
2. **Inspect one live SSE stream (`text/event-stream`)** on a local demo or public read-only site in your browser DevTools Network tab (`EventStream` filter) so you immediately recognize streaming frames the next time they appear in Burp!

