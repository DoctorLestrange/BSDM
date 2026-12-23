# Module 13: Mobile Backends, API Gateways & Microservices Testing

Real-world web security testing rarely stops at a single monolith web server. Modern platforms route traffic from **iOS/Android mobile apps**, **React SPAs**, **partner webhooks**, and **BFF (Backend-for-Frontend) layers** through **API gateways** (Kong, Envoy, AWS API Gateway, Apigee, Nginx) into dozens of internal microservices speaking REST, GraphQL, or **gRPC / Protobuf**.

---

## 13.1 Architectural Trust Boundaries in Microservices

The #1 bug pattern across microservices is **implicit trust of upstream layers**:

```text
[Browser / Mobile App]
         │  (HTTPS + External Auth Token)
         ▼
   [API Gateway / CDN]  ── validates JWT, rate-limits, injects internal headers:
         │                  X-User-Id: 104, X-Tenant-Id: 7, X-Auth-Role: viewer
         ▼
 [Internal Microservices] ── often skip re-validating auth or trust spoofed X-* headers!
   ├── billing-service
   ├── export-worker (async queue / PDF renderer)
   └── legacy-v1-service
```

### High-Value Trust Boundary Questions to Ask With Burp
1. **Can client-supplied internal headers slip past the gateway?**
   Test whether the gateway *strips and overwrites* headers such as `X-User-Id`, `X-Tenant-Id`, `X-Forwarded-User`, `X-Role`, `X-Internal`, `X-Admin`, `X-Api-Key` — or blindly appends/passes them through if absent!
2. **Are internal/legacy versions still routed?**
   Gateways frequently protect `/api/v2/users/*` with modern OAuth middleware while leaving `/v1/users/*` or `/internal/health` routed directly to older containers.
3. **Async worker consistency:**
   Synchronous `GET /reports/42` enforces tenant ownership, whereas `POST /reports/42/export` pushes `{ "reportId": 42, "notifyEmail": "me@test.com" }` onto a message queue processed by a background worker with admin DB credentials and zero caller-context check!
4. **Gateway timeout & retry logic:**
   If a gateway times out after 5 seconds and automatically **retries** a non-idempotent `POST /transfers`, subtle duplicate execution bugs can occur unless the service enforces **idempotency keys** (`Idempotency-Key` header).
5. **Rate-limit key mismatches:**
   Does the gateway rate-limit by `IP + full URL path`? Adding harmless query noise (`?_=1`), trailing slashes (`/login/`), or varying casing (`/Login`) sometimes places requests in a separate rate-limit bucket while routing to the same handler!

---

## 13.2 Inspecting gRPC-Web & Binary Protobuf APIs in Burp

Many high-performance web apps (SaaS consoles, Google/Cloud-style UIs, fintech dashboards) replace JSON with **gRPC-Web** or **Protocol Buffers (Protobuf)** over HTTP/2 (`Content-Type: application/grpc-web+proto` or `application/x-protobuf`).

### How to Recognize & Inspect Them
- In **Proxy → HTTP history**, responses look like compact binary blobs prefixed with a 5-byte frame header (`1 byte compression flag + 4 byte big-endian message length`).
- Install **Blackbox Protobuf** (open-source NCC Group Python/Jython extension from GitHub: `nccgroup/blackboxprotobuf`) — or BApp Store alternatives such as **Protobuf Decoder** / **ProtoBurp** — to inspect wire-format field numbers, strings, varints, and nested messages inside Burp's **Message Editor** tab, even *without* `.proto` schema files!
- **Key rule:** Do not break the 5-byte frame header when manually editing raw hex in Repeater; let Blackbox Protobuf re-serialize length prefixes automatically.
- Test the exact same authorization & logic vulnerabilities inside Protobuf messages:
  - Swapping integer/string user IDs (`field_1: 104` → `105`) for IDOR/BOLA.
  - Injecting unexpected enum values (e.g., `role: 0` or `role: 99`) or negative quantities (`amount: -10`).
  - Checking **gRPC reflection** exposure on authorized staging endpoints (similar conceptually to GraphQL introspection).

---

## 13.3 Webhook Security & Replay Analysis

Webhooks flow in *both* directions — and both directions have rich bug classes:

### Outbound Webhooks (App Sends POST to Customer URL)
- **SSRF Surface:** Point the webhook URL in an authorized lab to your controlled callback / **Burp Collaborator**. Check whether the sender validates resolved IPs *at connection time* (protecting against redirects and DNS rebinding) and blocks loopback/RFC 1918/metadata destinations (Module 7).
- **Information Leakage:** Inspect exact headers and JSON fields sent to the webhook — verify no internal stack traces, session tokens, or cross-tenant records leak.
- **Response Reflection:** If the app displays the webhook's HTTP response body inside the admin UI ("Last delivery log"), confirm HTML/JS is properly encoded (otherwise reflected/stored XSS inside admin views!).

### Inbound Webhooks (App Receives POST from Stripe / GitHub / Slack / Partner)
- **Missing or Bypassable Signature Check:** Capture an inbound webhook request in a staging lab. Test stripping the signature header (`Stripe-Signature`, `X-Hub-Signature-256`), sending an empty value, or changing 1 byte in the JSON body.
- **Replay Window Missing:** Verify the endpoint parses the signed **timestamp** header and rejects events older than ~5 minutes (preventing captured payment/upgrade events from being replayed later!).
- **Raw Body vs Parsed JSON:** Hardened HMAC verification computes the signature over the **exact raw request bytes**, *not* over a re-serialized `JSON.stringify(req.body)` (whitespace or key-ordering differences break strict verification or allow subtle canonicalization mismatches).
- **Event-Type State Confusion:** Check whether switching `"event": "invoice.payment_failed"` → `"invoice.paid"` without proper signature enforcement or state transition checks grants free upgrades!

---

## 13.4 Mobile Backend Testing Setup With Burp Suite

Mobile apps talk to REST/GraphQL/gRPC backends that frequently carry **weaker rate limits, older API versions, and looser WAF rules** than the web frontend (because teams assume "nobody will inspect app traffic").

### Architecture Checklist for Authorized Mobile Assessments
1. **Dedicated LAN Listener:** Bind Burp Proxy (`Settings → Tools → Proxy → Proxy listeners`) to your local lab interface (`192.168.x.x:8080`) with **Invisible proxying** enabled if the app ignores system HTTP proxy settings.
2. **Android 7+ Trust Store Setup:**
   - Debug builds or apps declaring `<certificates src="user"/>` inside `res/xml/network_security_config.xml` trust user-installed Burp CAs automatically.
   - For release builds during an authorized pentest on your own emulator/rooted test device, install the PEM-formatted Burp CA into the system store (hashed `<subject_hash_old>.0`).
3. **iOS Trust Setup:**
   - Download `cacert.der` via Safari from `http://burpsuite`, install the configuration profile, AND toggle **Settings → General → About → Certificate Trust Settings → Enable full trust**.
4. **Certificate Pinning Awareness:**
   - If browser traffic works through Burp but the mobile app fails TLS handshakes with `"Certificate pinning"` or alert `certificate_unknown` in Burp **Event Log**, the app uses TLS pinning (e.g., OkHttp `CertificatePinner`, TrustKit, BoringSSL in Flutter).
   - For authorized white-box assessments, ask the engineering team for a **debug/QA build without pinning** (fastest and cleanest!).
5. **High-Value Mobile-Only API Findings:**
   - Exposed API version prefixes (`/api/mobile/v1/...`) lacking web CSRF/bot checks or enforcing looser input validation.
   - Hardcoded staging URLs, feature flags, or third-party credentials embedded in app resources.
   - Deep link / Universal Link / App Link hijacking (`myapp://oauth-callback?code=...`) missing strict scheme/domain verification (`assetlinks.json` / `apple-app-site-association`).
   - Biometric authentication implemented purely **client-side** (unlocking a locally stored static token rather than binding cryptographic key material to a server challenge).

---

## 13.5 API Gateway Rate-Limiting & Header Checklist

| Test Category | What to Compare in Burp Repeater | Expected Hardened Result |
| :--- | :--- | :--- |
| **Header Stripping** | Send `X-User-Id`, `X-Forwarded-For`, `X-Original-URL` | Gateway strips/overwrites untrusted client headers |
| **Path Normalization** | `/api/v2/admin` vs `/api/v2/admin/`, `/api/v2/./admin`, `/%61pi/v2/admin` | Consistent `401`/`403` across all encodings |
| **Content-Type Handling** | `application/json` vs `text/plain` vs `application/xml` | Strict rejection (`415 Unsupported Media Type`) |
| **Method Override** | `GET` + `X-HTTP-Method-Override: DELETE` | Disabled or checked against same auth rules |
| **CORS Preflight vs Actual** | Compare `OPTIONS` headers vs `GET`/`POST` headers | Matching strict allowlist without wildcards + credentials |
| **Error Parity** | Trigger validation error at gateway vs downstream service | Generic JSON errors; no internal Kubernetes/service hostnames leaked |

---

## Practical Labs

### Lab 13.1: Auditing Gateway Header Normalization & Legacy API Parity
- **Environment:** Local Docker reverse-proxy + API lab (e.g., Nginx fronting Express/Flask).
- **Your Mission:** Compare how Nginx routes encoded paths and handles untrusted client-supplied identity headers.
- **Steps:**
  1. Capture a valid protected API request in **Proxy → HTTP history** and send it to **Repeater**.
  2. Add synthetic marker headers (`X-Debug-Test: 1`, `X-Forwarded-User: lab-admin`, `X-Tenant-Id: 999`) and observe whether downstream logs or responses reflect them.
  3. Test trailing-slash, `/./`, case variation, and `v1` vs `v2` paths; compare responses side-by-side in **Comparer**.

### Lab 13.2: Auditing Webhook Signature & Replay Behavior
- **Environment:** Local Node/Python webhook receiver lab.
- **Steps:**
  1. Capture a valid signed webhook `POST` inside your local lab in **Repeater**.
  2. Test: (a) omitting the signature header, (b) modifying 1 character in the JSON body, (c) replaying the exact signed request twice with an old timestamp.
  3. Confirm the server enforces HMAC verification over raw bytes AND rejects stale timestamps.

---

## Real-World Architecture Lessons

- **Why Mobile APIs Often Yield Faster Criticals:** Many engineering teams apply strict bot protection, CSP, and modern auth checks to their browser SPA, while leaving mobile endpoints on an older gateway route sharing the exact same production database. Always compare web vs mobile API traffic side-by-side in Burp.
- **Idempotency Saves Money:** Any fintech/commerce endpoint handling money, credits, or seat allocation must enforce atomic database transactions *and* server-verified idempotency keys rather than trusting gateway retry timers.

---

## 13.6 Teacher's Corner: Why Microservices Break in the Hallways Between Rooms

Think of an old monolith web app like a **one-room studio apartment**: one lock on the front door, one kitchen, one set of rules. Modern microservices apps are more like a **50-room hotel**:
- The **API Gateway** is the receptionist at the lobby desk.
- The **Internal Services** (`billing-service`, `export-worker`, `legacy-v1-service`) are the staff rooms behind the lobby.

Here is the secret that turns you into an immediately stronger tester: **most engineers lock the lobby door tightly, and then assume everyone already inside the hallway must be friendly!**

That is why:
- Adding `X-User-Id: 1` or `X-Role: admin` from outside sometimes works if the receptionist forgets to scrub those sticky notes off your jacket before letting you into the hallway.
- A background **export worker** behaves like a helpful bellhop carrying a ticket (`{"reportId": 42}`) straight to the vault without double-checking whether *you* actually own Room 42.
- A **mobile API** (`/api/mobile/v1/...`) is like the side service entrance built two years ago — it connects to the exact same hotel rooms, yet nobody updated its lock when they renovated the main lobby!
- A **webhook** works like a delivery driver dropping off packages marked *"PAID!"* If the mailroom forgets to verify the driver's cryptographic stamp *and* check the timestamp on the label, anyone can photocopy yesterday's slip and hand it over again.

### Quick Accuracy Check for Your Notes
- **Does `Blackbox Protobuf` install with one click from the BApp Store?** Not always — the official NCC Group `blackboxprotobuf` Burp extension is typically loaded manually via GitHub using Jython (requiring Python dependencies). If you prefer one-click BApp Store installs, check **Protobuf Decoder** or **ProtoBurp** directly inside Burp's **Extensions → BApp Store**.
- **Is `gRPC` over raw HTTP/2 the same as `gRPC-Web`?** Close, not identical. Browsers cannot expose raw HTTP/2 trailer frames directly to standard JavaScript `fetch`, so **gRPC-Web** wraps payloads with `Content-Type: application/grpc-web+proto` (or base64-encoded `grpc-web-text`). Keep an eye out for `grpc-web-text` — Base64-decode first before inspecting the 5-byte frame header!
- **Does Android trust user-installed Burp CAs automatically?** Only on **Android 6 and older**, or on apps targeting older API levels / explicitly opting into `<certificates src="user"/>` inside `network_security_config.xml`. On Android 7+, release builds ignore user CAs by default — so when an app shows `"No internet connection"` only while proxying through Burp, that's usually **CA trust or pinning**, not a broken Wi-Fi cable!

---

## Go Do This Before Moving On

1. **Spin up [OWASP crAPI](https://github.com/OWASP/crAPI)** locally (it models a realistic multi-service API app!) and map how requests flow between web routes, mobile/v2 endpoints, and background actions.
2. **Practice capturing one request from your phone** on a **controlled local test site** using a dedicated LAN Burp listener so you actually solve the Android/iOS certificate-trust step once *before* you ever need it on a real engagement.
3. **Build a 10-header Repeater snippet** (`X-User-Id`, `X-Tenant-Id`, `X-Original-URL`, `X-Forwarded-For`, etc.) inside your notes so you can run gateway header-stripping checks in seconds.


