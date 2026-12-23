# Module 9: Scaling Yourself — Scanner, BChecks, Bambdas & Montoya API

Once your manual fundamentals are sharp, you scale your coverage **without relying on AI**. Modern Burp Suite gives you four deterministic, repeatable automation layers: **Scanner tuning**, **BChecks / Custom Scan Checks**, **Bambdas / Repeater Custom Actions**, and the **Montoya API**.

---

## 9.1 Burp Scanner Tuning `[Pro Only]`

Default "Audit" scans are noisy and slow on modern SPAs. Tune your scan configurations explicitly:

1. **Always bind scans to a Resource Pool** (e.g., `5–10 concurrent requests`, optional delay) for live bug bounty programs and fragile client staging servers.
2. **Disable unnecessary insertion points** when targeting REST/JSON APIs (e.g., skip fuzzing `User-Agent`, `Referer`, or `Origin` unless specifically hunting header injection / blind XSS).
3. **Use Targeted Audits:** Right-click a single interesting request in HTTP History or Repeater → **Scan** → **Audit selected items** (or select only the specific parameter using **Extensions → Active Scan++** / manual insertion point).
4. **Separate Crawl vs Audit:** Crawl thoroughly using your authenticated **recorded login sequence**, verify the Site Map looks complete, *then* kick off Audit — so you don't waste hours fuzzing unauthenticated login redirects!
5. **Burp Collaborator (OAST):** Configure **Settings → Project → Collaborator** to use either PortSwigger's default server or a private Collaborator instance (mandatory when NDA engagements prohibit sending DNS metadata to third-party servers).

---

## 9.2 BChecks & the Unified Custom Scan Checks Tab

**BChecks** are concise YAML-based custom scan checks that run inside Burp Scanner under the unified **Extensions → Custom scan checks** tab (alongside Java-based custom checks). Instead of compiling a full JAR extension to test a new CVE or recurring client bug pattern, write 15 lines of YAML!

### BCheck 1: Exposed `.git/HEAD` Check (Host-Level)
```yaml
metadata:
    language: v2-beta
    name: "Exposed .git/HEAD Repository"
    description: "Detects publicly accessible Git metadata."
    author: "Field Guide"

given host then
    send request called check:
        method: "GET"
        path: "/.git/HEAD"

    if {check.response.status_code} is "200" and {check.response.body} matches "ref:\s+refs/" then
        report issue:
            severity: high
            confidence: certain
            detail: "The server exposed /.git/HEAD containing a Git reference."
            remediation: "Block HTTP access to dotfiles and remove .git directories from web roots."
    end if
```

### BCheck 2: CORS Arbitrary Origin Reflection + Credentials (Per-Request)
```yaml
metadata:
    language: v2-beta
    name: "CORS Arbitrary Origin Reflection"
    description: "Tests whether Origin headers are reflected with Allow-Credentials: true."
    author: "Field Guide"

given request then
    send request called probe:
        replacing headers:
            "Origin": "https://cors-probe.example"

    if {probe.response.headers} matches "(?i)access-control-allow-origin:\s*https://cors-probe\.example"
        and {probe.response.headers} matches "(?i)access-control-allow-credentials:\s*true" then
        report issue:
            severity: high
            confidence: firm
            detail: "Server reflected arbitrary Origin alongside Access-Control-Allow-Credentials: true."
            remediation: "Validate Origin against an explicit, anchored allowlist."
    end if
```

### BCheck 3: Out-of-Band SSRF Probe Using Collaborator
```yaml
metadata:
    language: v2-beta
    name: "OAST SSRF Insertion Probe"
    description: "Injects a Collaborator URL into insertion points to detect blind SSRF."
    author: "Field Guide"

given insertion point then
    send payload called oast:
        appending: "http://{generate_collaborator_address()}"

    if dns interactions or http interactions then
        report issue:
            severity: high
            confidence: firm
            detail: "Out-of-band interaction triggered by Collaborator payload."
            remediation: "Enforce strict outbound allowlists and reject internal/untrusted destinations."
    end if
```

### BCheck 4: Exposed Stack Trace Passive Audit (Safe for Every Engagement)
```yaml
metadata:
    language: v2-beta
    name: "Exposed Stack Trace / Debug Mode"
    description: "Passively flags common debug stack trace leaks."
    author: "Field Guide"

given response then
    if {latest.response.body} matches "(Traceback \(most recent call last\)|at org\.springframework\.|SQLSTATE\[|Fatal error: Uncaught)" then
        report issue:
            severity: low
            confidence: firm
            detail: "Application response leaked internal exception or stack trace details."
            remediation: "Disable debug mode in production and return generic error responses."
    end if
```

---

## 9.3 Advanced Bambdas & Repeater Custom Actions

In the latest Burp Suite releases, **Custom Actions** inside Repeater use Java/Montoya snippets saved directly to your **Bambda Library** — no Gradle build, no reload cycle.

### Repeater Custom Action: Auto-Sign Requests with HMAC-SHA256
Whenever an API rejects edited Repeater requests because an `X-Signature` header no longer matches the JSON body:

```java
// Repeater Custom Action example — verify API signatures against your own test key
String secret = "REPLACE_WITH_YOUR_TEST_KEY";
String body = requestResponse.request().bodyToString();

var mac = javax.crypto.Mac.getInstance("HmacSHA256");
var keySpec = new javax.crypto.spec.SecretKeySpec(
    secret.getBytes(java.nio.charset.StandardCharsets.UTF_8),
    "HmacSHA256"
);
mac.init(keySpec);
byte[] digest = mac.doFinal(body.getBytes(java.nio.charset.StandardCharsets.UTF_8));
String sig = java.util.HexFormat.of().formatHex(digest);

var signed = requestResponse.request().withUpdatedHeader("X-Signature", sig);
logging().logToOutput("Updated X-Signature: " + sig);
// Apply via http().sendRequest(signed) or copy to output pane
var resp = http().sendRequest(signed);
logging().logToOutput("Status: " + resp.response().statusCode());
```

### Match & Replace Script Mode & Logger Filtering
Use Bambdas in **Logger** to answer surgical questions instantly mid-engagement:
- *"Show every single request sent by Intruder/Extensions that returned `500` or took `>3s`"*
- *"List all unique `Set-Cookie` names missing `HttpOnly` or `Secure`"*
- *"Find every JSON response containing `"email":` or `"ssn":` or `"token":` across the entire session"*

---

## 9.4 Montoya API: Modern Extension Architecture

PortSwigger's **Montoya API** replaces the deprecated legacy `IBurpExtender` interfaces with a clean, strongly typed Java API covering Proxy, Repeater, Intruder, Scanner, Site Map, **Organizer**, and HTTP handlers.

Key modern capabilities (strictly non-AI):
1. **Native Interception & Synthetic/Mock Responses:** Extensions can now stop requests completely and return a **generated mock HTTP response directly inside Burp** — ideal for testing client-side error handling (OWASP A10:2025), reproducing flaky backend failures, or bypassing client-side license/feature gates cleanly without standing up a local mock server!
2. **Programmatic Organizer Access:** Retrieve, inspect, and export **Organizer** items (including notes and response timing data) straight to Markdown, Jira, or custom report generators.
3. **Custom Scan Checks in Java:** When a check needs stateful multi-step logic or cryptographic math beyond BChecks YAML, register a `ScanCheck` alongside your BChecks inside **Custom scan checks**.

Minimal Montoya API skeleton (`build.gradle` depends on `net.portswigger.burp.extensions:montoya-api:2025.+`):
```java
import burp.api.montoya.BurpExtension;
import burp.api.montoya.MontoyaApi;
import burp.api.montoya.http.handler.*;

public class DemoHeaderTagger implements BurpExtension {
    @Override
    public void initialize(MontoyaApi api) {
        api.extension().setName("Field Guide Demo Header Tagger");
        api.http().registerHttpHandler(new HttpHandler() {
            @Override
            public RequestToBeSentAction handleHttpRequestToBeSent(HttpRequestToBeSent req) {
                if (req.isInScope()) {
                    return RequestToBeSentAction.continueWith(
                        req.withAddedHeader("X-Security-Assessment", "authorized")
                    );
                }
                return RequestToBeSentAction.continueWith(req);
            }

            @Override
            public ResponseReceivedAction handleHttpResponseReceived(HttpResponseReceived res) {
                return ResponseReceivedAction.continueWith(res);
            }
        });
    }
}
```

---

## 9.5 Essential Non-AI BApp Store Extensions

| Extension | Core Superpower | Best Paired With |
| :--- | :--- | :--- |
| **Autorize** | Passive horizontal/vertical access control replay | Module 4 (IDOR/BOLA) |
| **AuthMatrix** | Matrix-based multi-role authorization regression testing | Enterprise pentests |
| **Param Miner** | High-speed hidden parameter & unkeyed header discovery | Modules 3 & 8 (Cache Poisoning) |
| **Turbo Intruder** | Ultra-fast Python-scripted HTTP/1 & HTTP/2 single-packet racing | Module 8 (Race Conditions) |
| **JWT Editor** | Interactive signing, `alg: none`, `kid`, JWK/JKU confusion | Module 4 (JWT) |
| **Hackvertor** | Nested tag-based encoding (`<@base64><@urlencode>...`) | Module 5 (WAF Bypasses) |
| **InQL** | GraphQL schema introspection, query builder & scanner | Module 8 (GraphQL) |
| **HTTP Request Smuggler** | Safe CL.TE/TE.CL/H2.CL/H2.TE timing & desync probes | Module 8 (Smuggling) |
| **Active Scan++** | Extra host-header, cache, XML, and edge-case checks | Module 9 (Scanner) |
| **Backslash Powered Scanner** | Finds blind server-side parsing flaws via safe syntax pairs | Module 5 (Blind Injection) |
| **Logger++** | Ultra-granular multi-tool logging with regex & export | Modules 2 & 9 |
| **Upload Scanner** | Automated file-upload parser/polyglot/metadata matrix | Module 7 (File Upload) |

---

## Practical Labs

### Lab 9.1: Write & Import a Custom BCheck
- **Your Mission:** Build a zero-code-compilation vulnerability check that flags exposed metadata or missing protections automatically.
- **Steps:**
  1. Open **Extensions → Custom scan checks** (or **BChecks** tab on slightly older versions).
  2. Click **New** → paste **BCheck 1 (`.git/HEAD`)** or **BCheck 2 (CORS)**.
  3. Click **Validate** to verify zero syntax errors, then **Save**.
  4. Run an **Audit selected items** scan on your local Juice Shop / PortSwigger lab target and confirm the check fires inside **Dashboard → Issue activity**.

### Lab 9.2: Repeater Custom Action (Bambda Library)
- **Your Mission:** Save a reusable Custom Action that inspects a response's JWT or security headers in one click inside Repeater.
- **Steps:**
  1. Open any Repeater tab with a JSON or authenticated response.
  2. Open **Custom actions** in the right-side Inspector pane → click **New**.
  3. Write a short Java snippet that parses the `Authorization: Bearer ...` header, splits on `.`, Base64URL-decodes the payload, and logs the JSON claims cleanly to output.
  4. Save it into your **Bambda Library** for instant reuse across future engagements.

---

## 9.6 Two More Production BChecks (API & Supply Chain Checks)

### BCheck 5: Exposed OpenAPI / Swagger Documentation (Host-Level)
```yaml
metadata:
    language: v2-beta
    name: "Exposed OpenAPI / Swagger Specification"
    description: "Checks common documentation endpoints for publicly exposed API schemas."
    author: "Field Guide"

given host then
    send request called spec:
        method: "GET"
        path: "/openapi.json"

    if {spec.response.status_code} is "200" and {spec.response.body} matches "\"openapi\"\s*:\s*\"" then
        report issue:
            severity: info
            confidence: certain
            detail: "Public OpenAPI specification exposed at /openapi.json. Review for undocumented or privileged endpoints."
            remediation: "Restrict API documentation endpoints to authenticated internal networks if not intentionally public."
    end if
```

### BCheck 6: Exposed `package.json` (OWASP A03:2025 Supply Chain Indicator)
```yaml
metadata:
    language: v2-beta
    name: "Exposed package.json Manifest"
    description: "Detects web-accessible Node package manifests revealing dependency versions and internal package names."
    author: "Field Guide"

given host then
    send request called manifest:
        method: "GET"
        path: "/package.json"

    if {manifest.response.status_code} is "200" and {manifest.response.body} matches "\"dependencies\"\s*:\s*\{" then
        report issue:
            severity: low
            confidence: firm
            detail: "The server exposed /package.json, revealing dependency versions and potential internal package names."
            remediation: "Configure the web server to serve only compiled build output directories."
    end if
```

---

## 9.7 Montoya API Deep Patterns: Native Mock Responses & Organizer Export

Latest Montoya API releases introduce **direct synthetic/mock responses inside HTTP interception** and **programmatic Organizer access** — both strictly deterministic and non-AI.

### Pattern A: Intercepting & Dropping / Holding Traffic in `ProxyRequestHandler` (Plus Native Mock Notes)
```java
import burp.api.montoya.BurpExtension;
import burp.api.montoya.MontoyaApi;
import burp.api.montoya.proxy.http.InterceptedRequest;
import burp.api.montoya.proxy.http.ProxyRequestHandler;
import burp.api.montoya.proxy.http.ProxyRequestReceivedAction;
import burp.api.montoya.proxy.http.ProxyRequestToBeSentAction;

public class EntitlementsProxyGuard implements BurpExtension {
    @Override
    public void initialize(MontoyaApi api) {
        api.extension().setName("Entitlements Proxy Guard");
        api.proxy().registerRequestHandler(new ProxyRequestHandler() {
            @Override
            public ProxyRequestReceivedAction handleRequestReceived(InterceptedRequest req) {
                if (req.isInScope() && req.path().contains("/api/auth/entitlements")) {
                    // Option 1: Force manual review in Proxy Intercept
                    return ProxyRequestReceivedAction.intercept(req);
                    // Option 2: Block entirely with ProxyRequestReceivedAction.drop();
                }
                return ProxyRequestReceivedAction.continueWith(req);
            }

            @Override
            public ProxyRequestToBeSentAction handleRequestToBeSent(InterceptedRequest req) {
                return ProxyRequestToBeSentAction.continueWith(req);
            }
        });
    }
}
```
*(In newer 2025/2026 Montoya API releases, PortSwigger also expanded native synthetic/mock response support so extensions can answer requests directly without contacting the upstream server — always check your installed Burp's bundled Montoya Javadoc under **Extensions → Montoya API docs** for the exact factory method in your release.)*

### Pattern B: Exporting Organizer Items + Notes Into Markdown Evidence
```java
// Inside a Montoya UI action or Bambda-assisted workflow:
var items = api.organizer().items();
var sb = new StringBuilder("# Engagement Evidence Export\n\n");
for (var item : items) {
    sb.append("## ").append(item.request().method())
      .append(" ").append(item.request().path()).append("\n");
    sb.append("- Status: ").append(item.status()).append("\n");
    if (item.hasResponse()) {
        sb.append("- HTTP Status: ").append(item.response().statusCode()).append("\n");
    }
    if (item.annotations().hasNotes()) {
        sb.append("- Notes: ").append(item.annotations().notes()).append("\n");
    }
    sb.append("\n");
}
api.logging().logToOutput(sb.toString());
```

### Repeater Custom Action: Nested JWT + Expiry Inspector
```java
var auth = requestResponse.request().headerValue("Authorization");
if (auth == null || !auth.startsWith("Bearer ")) {
    logging().logToOutput("No Bearer JWT found on active request.");
} else {
    String[] parts = auth.substring(7).split("\\.");
    if (parts.length >= 2) {
        var decoder = java.util.Base64.getUrlDecoder();
        String header = new String(decoder.decode(parts[0]), java.nio.charset.StandardCharsets.UTF_8);
        String payload = new String(decoder.decode(parts[1]), java.nio.charset.StandardCharsets.UTF_8);
        logging().logToOutput("=== JWT Header ===\n" + header);
        logging().logToOutput("=== JWT Payload ===\n" + payload);
    }
}
```

### Lab 9.3: Building a Personal Engagement Extension Starter
- **Your Mission:** Scaffold a tiny Montoya API extension in Gradle/Java that tags in-scope traffic or exports Organizer items cleanly to Markdown.
- **Steps:**
  1. Generate a Gradle project referencing `net.portswigger.burp.extensions:montoya-api`.
  2. Implement `BurpExtension` and log every `Organizer` item path + note to Burp's **Extensions → Output** pane.
  3. Build the JAR (`./gradlew jar`), load via **Extensions → Installed → Add**, and verify zero errors in the **Errors** tab.

---

## 9.8 Teacher's Corner: When Should You Automate (And When Should You Not)?

Students love asking: *"When should I write a BCheck vs a Bambda vs a full Montoya extension?"* Think of it like cooking tools in a kitchen:

- **Bambda:** A quick **paring knife** — takes 30 seconds to write directly inside Burp's filter/column box or Repeater Custom Actions. No compiling, zero project boilerplate!
- **BCheck:** A **recipe card** for Burp Scanner — simple readable YAML (`given host/request/insertion point then ... report issue:`). Remember one tiny syntax rule we double-checked for you: **`severity:` belongs inside `report issue:`, NOT inside `metadata:`!** Always click **Validate** inside the Custom scan checks tab before running.
- **Montoya Extension:** A full **stand mixer** — save this for stateful, multi-step workflows, custom binary protocol tabs, or reusable team-wide tooling shared across dozens of engagements.

### The Golden Rule of Automation
Never automate a bug class you haven't found **manually at least once**. If you understand *why* a CORS reflection or `.git/HEAD` leak matters, your BCheck will have zero false positives and crystal-clear remediation guidance.

---

## Go Do This Before Moving On

Go turn one thing you already do manually into a tiny reusable tool:
1. **Browse [github.com/PortSwigger/BChecks](https://github.com/PortSwigger/BChecks)** and read **3 real community BChecks** line by line. Notice how every `severity:` belongs inside `report issue:`, never `metadata:`.
2. **Import one BCheck from this module** into Burp (Pro) — or save **2 Bambdas** inside Burp Community's **Proxy → HTTP history → Bambda mode** — and test them against your local Juice Shop / DVWA lab.
3. **Check [github.com/PortSwigger/Bambdas](https://github.com/PortSwigger/Bambdas)** and adapt *one* Repeater Custom Action or HTTP History column to highlight something **you** personally care about (e.g., `Set-Cookie` missing `HttpOnly`, or `X-Tenant-Id` headers).


