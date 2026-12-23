# Module 19: Building a Complete Non-AI Montoya Extension From Scratch

In Module 9 you learned **BChecks** and **Bambdas** for quick automation. Now let's build a **real, complete, production-ready Java extension** using Burp's modern **Montoya API** — zero AI, zero legacy `IBurpExtender`, cleanly architected so you can compile a `.jar`, load it into Burp Suite **Community or Professional**, and even unit-test your logic outside Burp!

### What We Are Building: **"TenantScope Guard"**
A practical bug-hunting & pentest helper extension that:
1. Adds a **Swing settings tab** inside Burp where you enter your own test tenant IDs / canary headers (e.g., `X-Tenant-Id: org-104`).
2. Runs a **custom `HttpHandler`** that passively watches responses in scope and highlights potential cross-tenant or missing-security-header anomalies in Burp's **Event Log / Output** (never altering live traffic unless you enable an optional custom header tag!).
3. Adds a **custom HTTP request editor tab** (`"JWT QuickView"`) that decodes Base64URL JWT headers and payloads cleanly right inside Repeater/Proxy whenever a Bearer token is present.
4. Registers a **passive `ScanCheck`** (`[Pro Only]` Scanner integration) flagging sensitive API responses missing `Cache-Control: no-store`.

---

## 19.1 Project Structure & Gradle Build

Create a folder named `tenantscope-guard/`:

```text
tenantscope-guard/
├── build.gradle.kts
├── settings.gradle.kts
└── src/
    ├── main/java/com/fieldguide/tenantscope/
    │   ├── TenantScopeExtension.java
    │   ├── TenantLogic.java
    │   ├── TenantHttpHandler.java
    │   ├── JwtQuickViewProvider.java
    │   ├── CacheHeaderPassiveCheck.java
    │   └── SettingsPanel.java
    └── test/java/com/fieldguide/tenantscope/
        └── TenantLogicTest.java
```

### `settings.gradle.kts`
```kotlin
rootProject.name = "tenantscope-guard"
```

### `build.gradle.kts`
```kotlin
plugins {
    java
}

group = "com.fieldguide"
version = "1.0.0"

java {
    toolchain {
        languageVersion.set(JavaLanguageVersion.of(21))
    }
}

repositories {
    mavenCentral()
}

dependencies {
    // Provided by Burp Suite at runtime — compileOnly keeps the JAR tiny and clean!
    compileOnly("net.portswigger.burp.extensions:montoya-api:2026.7")

    // Pure JUnit 5 for testing our helper logic outside Burp
    testImplementation("org.junit.jupiter:junit-jupiter:5.11.4")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.test {
    useJUnitPlatform()
}
```
*Pro accuracy tip:* Using `compileOnly` for `montoya-api` is crucial — Burp already ships the Montoya classes inside itself! If you bundle an older/conflicting copy into a fat JAR, loading can throw classpath conflicts. *(Note: if your installed Burp is older than `2026.7`, match the API version shown in **Extensions → APIs**.)*

---

## 19.2 Pure Logic Layer (Unit-Testable Without Burp!)

Always separate **parsing/detection logic** from Burp API objects. That makes debugging 10× faster because you don't have to reload Burp after every tiny regex tweak.

### `TenantLogic.java`
```java
package com.fieldguide.tenantscope;

import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Optional;

public final class TenantLogic {
    private TenantLogic() {}

    public static Optional<String> extractBearerToken(String authorizationHeader) {
        if (authorizationHeader == null) return Optional.empty();
        String trimmed = authorizationHeader.trim();
        if (!trimmed.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return Optional.empty();
        }
        String token = trimmed.substring(7).trim();
        String[] parts = token.split("\\.");
        return parts.length == 3 ? Optional.of(token) : Optional.empty();
    }

    public static String decodeJwtSection(String jwt, int index) {
        String[] parts = jwt.split("\\.");
        if (index < 0 || index >= parts.length) return "";
        byte[] decoded = Base64.getUrlDecoder().decode(parts[index]);
        return new String(decoded, StandardCharsets.UTF_8);
    }

    public static boolean containsForeignTenant(String body, String expectedTenant, String foreignTenant) {
        if (body == null || foreignTenant == null || foreignTenant.isBlank()) return false;
        return body.contains(foreignTenant) && !foreignTenant.equals(expectedTenant);
    }

    public static boolean isMissingNoStore(String cacheControlHeader) {
        if (cacheControlHeader == null || cacheControlHeader.isBlank()) return true;
        String lower = cacheControlHeader.toLowerCase();
        return !lower.contains("no-store") && !lower.contains("private");
    }
}
```

---

## 19.3 Main Entry Point (`BurpExtension`)

### `TenantScopeExtension.java`
```java
package com.fieldguide.tenantscope;

import burp.api.montoya.BurpExtension;
import burp.api.montoya.MontoyaApi;
import burp.api.montoya.scanner.scancheck.ScanCheckType;

public class TenantScopeExtension implements BurpExtension {
    @Override
    public void initialize(MontoyaApi api) {
        api.extension().setName("TenantScope Guard");

        SettingsPanel settings = new SettingsPanel();
        api.userInterface().registerSuiteTab("TenantScope", settings.getRoot());

        // Passive HTTP traffic monitor (all Burp tools)
        api.http().registerHttpHandler(new TenantHttpHandler(api, settings));

        // Custom Request Editor tab for inspecting JWTs cleanly
        api.userInterface().registerHttpRequestEditorProvider(
            creationContext -> new JwtQuickViewProvider(api)
        );

        // Passive ScanCheck (runs inside Burp Pro Scanner; requires ScanCheckType)
        api.scanner().registerPassiveScanCheck(
            new CacheHeaderPassiveCheck(api),
            ScanCheckType.PER_REQUEST
        );

        api.logging().logToOutput("TenantScope Guard loaded cleanly (non-AI Montoya API).");
    }
}
```
*API Accuracy Note:* In newer Montoya API releases, `registerPassiveScanCheck(check, ScanCheckType)` and `registerActiveScanCheck(check, ScanCheckType)` supersede the older deprecated `registerScanCheck` method. Always confirm exact `ScanCheckType` enum values and package names in your installed Burp's **Extensions → APIs → Javadoc**.

---

## 19.4 HTTP Handler, Custom Editor Tab & Passive ScanCheck

### `TenantHttpHandler.java`
```java
package com.fieldguide.tenantscope;

import burp.api.montoya.MontoyaApi;
import burp.api.montoya.http.handler.*;

public class TenantHttpHandler implements HttpHandler {
    private final MontoyaApi api;
    private final SettingsPanel settings;

    public TenantHttpHandler(MontoyaApi api, SettingsPanel settings) {
        this.api = api;
        this.settings = settings;
    }

    @Override
    public RequestToBeSentAction handleHttpRequestToBeSent(HttpRequestToBeSent req) {
        return RequestToBeSentAction.continueWith(req);
    }

    @Override
    public ResponseReceivedAction handleHttpResponseReceived(HttpResponseReceived res) {
        if (!res.initiatingRequest().isInScope()) {
            return ResponseReceivedAction.continueWith(res);
        }

        String expected = settings.getExpectedTenant();
        String foreign = settings.getForeignTenant();
        String body = res.bodyToString();

        if (TenantLogic.containsForeignTenant(body, expected, foreign)) {
            api.logging().logToOutput(
                "[POTENTIAL CROSS-TENANT] " + res.initiatingRequest().url()
                    + " contained foreign marker '" + foreign + "'!"
            );
            return ResponseReceivedAction.continueWith(
                res,
                res.annotations().withNotes("TenantScope: foreign tenant marker observed")
            );
        }
        return ResponseReceivedAction.continueWith(res);
    }
}
```

### `SettingsPanel.java` (Minimal Swing UI)
```java
package com.fieldguide.tenantscope;

import javax.swing.*;
import java.awt.*;

public class SettingsPanel {
    private final JPanel root = new JPanel(new GridLayout(0, 2, 8, 8));
    private final JTextField expectedField = new JTextField("org-104");
    private final JTextField foreignField = new JTextField("org-105");

    public SettingsPanel() {
        root.setBorder(BorderFactory.createEmptyBorder(16, 16, 16, 16));
        root.add(new JLabel("Your Active Test Tenant Marker:"));
        root.add(expectedField);
        root.add(new JLabel("Other Test Tenant Marker (to watch for):"));
        root.add(foreignField);
    }

    public JComponent getRoot() { return root; }
    public String getExpectedTenant() { return expectedField.getText().trim(); }
    public String getForeignTenant() { return foreignField.getText().trim(); }
}
```

### `JwtQuickViewProvider.java` (Custom Request Editor Tab)
```java
package com.fieldguide.tenantscope;

import burp.api.montoya.MontoyaApi;
import burp.api.montoya.core.ByteArray;
import burp.api.montoya.http.message.HttpRequestResponse;
import burp.api.montoya.http.message.requests.HttpRequest;
import burp.api.montoya.ui.Selection;
import burp.api.montoya.ui.editor.RawEditor;
import burp.api.montoya.ui.editor.extension.ExtensionProvidedHttpRequestEditor;

import java.awt.*;
import java.util.Optional;

public class JwtQuickViewProvider implements ExtensionProvidedHttpRequestEditor {
    private final RawEditor editor;
    private HttpRequestResponse current;

    public JwtQuickViewProvider(MontoyaApi api) {
        this.editor = api.userInterface().createRawEditor();
    }

    @Override
    public HttpRequest getRequest() {
        return current != null ? current.request() : null;
    }

    @Override
    public void setRequestResponse(HttpRequestResponse reqRes) {
        this.current = reqRes;
        String auth = reqRes.request().headerValue("Authorization");
        Optional<String> token = TenantLogic.extractBearerToken(auth);
        if (token.isPresent()) {
            String summary = "=== HEADER ===\n"
                + TenantLogic.decodeJwtSection(token.get(), 0)
                + "\n\n=== PAYLOAD ===\n"
                + TenantLogic.decodeJwtSection(token.get(), 1);
            editor.setContents(ByteArray.byteArray(summary));
        } else {
            editor.setContents(ByteArray.byteArray("No Bearer JWT found."));
        }
    }

    @Override
    public boolean isEnabledFor(HttpRequestResponse reqRes) {
        return TenantLogic.extractBearerToken(reqRes.request().headerValue("Authorization")).isPresent();
    }

    @Override public String caption() { return "JWT QuickView"; }
    @Override public Component uiComponent() { return editor.uiComponent(); }
    @Override public Selection selectedData() { return editor.selection().orElse(null); }
    @Override public boolean isModified() { return false; }
}
```

### `CacheHeaderPassiveCheck.java`
```java
package com.fieldguide.tenantscope;

import burp.api.montoya.MontoyaApi;
import burp.api.montoya.http.message.HttpRequestResponse;
import burp.api.montoya.scanner.AuditResult;
import burp.api.montoya.scanner.audit.issues.*;
import burp.api.montoya.scanner.scancheck.*;

import java.util.List;

public class CacheHeaderPassiveCheck implements PassiveScanCheck {
    private final MontoyaApi api;

    public CacheHeaderPassiveCheck(MontoyaApi api) {
        this.api = api;
    }

    @Override public String checkName() { return "TenantScope Missing Cache-Control"; }

    @Override
    public AuditResult doCheck(HttpRequestResponse base) {
        String path = base.request().pathWithoutQuery();
        boolean hasAuth = base.request().hasHeader("Authorization") || base.request().hasHeader("Cookie");
        String cacheControl = base.response().headerValue("Cache-Control");

        if (hasAuth && path.startsWith("/api/") && TenantLogic.isMissingNoStore(cacheControl)) {
            // Confirm exact AuditIssue.auditIssue(...) overload against your bundled Montoya Javadoc
            // (9-arg omits typicalSeverity; 10-arg includes typicalSeverity before requestResponses).
            AuditIssue issue = AuditIssue.auditIssue(
                "Authenticated API Missing Cache-Control: no-store",
                "Endpoint returned an authenticated API response without `no-store` or `private`.",
                "Return `Cache-Control: no-store, private` on authenticated API responses.",
                base.request().url(),
                AuditIssueSeverity.INFORMATION,
                AuditIssueConfidence.FIRM,
                "Shared proxies or browser caches may store sensitive data.",
                "Add strict cache prevention headers at middleware level.",
                AuditIssueSeverity.LOW,
                base
            );
            return AuditResult.auditResult(List.of(issue));
        }
        return AuditResult.auditResult(List.of());
    }
}
```

---

## 19.5 Unit Tests, Building & Hot-Reloading Inside Burp

### `TenantLogicTest.java`
```java
package com.fieldguide.tenantscope;

import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class TenantLogicTest {
    @Test
    void extractsValidJwtBearerToken() {
        var token = TenantLogic.extractBearerToken("Bearer aaa.bbb.ccc");
        assertTrue(token.isPresent());
        assertEquals("aaa.bbb.ccc", token.get());
    }

    @Test
    void detectsForeignTenantOnlyWhenDifferent() {
        assertTrue(TenantLogic.containsForeignTenant("{\"org\":\"org-105\"}", "org-104", "org-105"));
        assertFalse(TenantLogic.containsForeignTenant("{\"org\":\"org-104\"}", "org-104", "org-104"));
    }

    @Test
    void flagsMissingNoStoreHeader() {
        assertTrue(TenantLogic.isMissingNoStore(null));
        assertTrue(TenantLogic.isMissingNoStore("public, max-age=300"));
        assertFalse(TenantLogic.isMissingNoStore("no-store, private"));
    }
}
```

### Build & Load Steps
1. Run `gradle test jar` — produces `build/libs/tenantscope-guard-1.0.0.jar`.
2. In Burp Suite, open **Extensions → Installed → Add**.
3. Set **Extension type: Java**, pick your `.jar`, and click **Next**.
4. **Pro Reload Tip:** Hold **`Ctrl` (or `Cmd` on macOS)** and click the checkbox next to your extension inside **Extensions → Installed** to unload & reload your newly compiled JAR instantly without restarting Burp!

---

## 19.6 Teacher's Corner: When a 60-Line Extension Pays For Itself

You do not need to write massive frameworks. Think about your very own first paid bounty: suppose a target wraps every API body in custom Base64/JSON or uses a quirky `X-Tenant-Id` header across 200 endpoints. Writing **one tiny Montoya editor tab or passive alert** lets you read that target 5× faster and cleaner than every other hunter staring at raw blobs!

---

## Practical Lab

### Lab 19.1: Build, Unit-Test & Load `TenantScope Guard`
- **Your Mission:** Compile the Gradle project, pass all 3 JUnit tests, load the `.jar` into Burp Suite, and confirm **JWT QuickView** renders on a captured Bearer request.
- **Expected Evidence:**
  - `gradle test` reports `3 passed, 0 failed`.
  - Burp **Extensions → Installed → Output** prints `"TenantScope Guard loaded cleanly"`.
  - Opening any request containing `Authorization: Bearer <header>.<payload>.<sig>` displays the **JWT QuickView** tab beside **Pretty / Raw**.

---

## Go Do This Before Moving On

1. **Actually compile and load `TenantScope Guard` into Burp** — don't stop at reading the Java code! Seeing your own custom **JWT QuickView** tab appear inside Repeater is a massive confidence boost.
2. **Upgrade it with ONE small feature of your own:** for example, highlight expired JWTs (`exp` in the past) or flag responses missing `X-Content-Type-Options: nosniff` — write one JUnit test for your new helper, rebuild with `gradle test jar`, and hot-reload with `Ctrl/Cmd + Click` in **Extensions → Installed**.
3. **Keep the [Montoya API Javadoc](https://portswigger.net/burp/extender/montoya-api/javadoc) pinned** while you experiment so you build zero reliance on guesswork.

