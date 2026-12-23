# Module 11: Enterprise Identity Federation — SAML 2.0, OIDC & SCIM Testing

Modern enterprise SaaS applications rarely authenticate users with a standalone email-and-password table. Instead, they delegate trust to **Identity Providers (IdPs)** using **SAML 2.0**, **OpenID Connect (OIDC)**, and **SCIM** provisioning APIs. Every handoff between an IdP, a Service Provider (SP), a browser, and a backend session store introduces a subtle trust boundary that automated scanners consistently miss.

---

## 11.1 SAML 2.0 Architecture & Wire Format

SAML 2.0 moves signed XML assertions through the user's browser between an IdP (Okta, Entra ID, Ping, OneLogin, Keycloak) and an SP (the web application you are testing).

### Two Flow Models
- **SP-Initiated SSO:** The user visits `https://app.target.test/login`, gets redirected to `https://idp.example/sso?SAMLRequest=...`, authenticates, and the IdP submits an HTML auto-POST form containing `SAMLResponse` (Base64-encoded XML) to the SP's **Assertion Consumer Service (ACS)** endpoint (`POST /saml/acs`).
- **IdP-Initiated SSO:** The user clicks an app tile inside the IdP dashboard and lands directly on `POST /saml/acs` with no prior `InResponseTo` request ID. *Architectural risk:* IdP-initiated flows lack built-in request binding, increasing **Login CSRF** exposure if the SP fails to bind the session carefully.

### Anatomy of a Decoded `SAMLResponse` (Viewed in Burp Inspector / SAML Raider)
```xml
<samlp:Response ID="_resp_91a2" InResponseTo="_req_44f1" Destination="https://app.target.test/saml/acs">
  <saml:Issuer>https://idp.enterprise.example</saml:Issuer>
  <saml:Assertion ID="_assert_77b3" IssueInstant="2026-06-01T12:00:00Z">
    <saml:Issuer>https://idp.enterprise.example</saml:Issuer>
    <ds:Signature>
      <ds:SignedInfo>
        <ds:CanonicalizationMethod Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/>
        <ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/>
        <ds:Reference URI="#_assert_77b3">
          <ds:DigestValue>...</ds:DigestValue>
        </ds:Reference>
      </ds:SignedInfo>
      <ds:SignatureValue>...</ds:SignatureValue>
    </ds:Signature>
    <saml:Subject>
      <saml:NameID Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress">
        alice@enterprise.example
      </saml:NameID>
      <saml:SubjectConfirmation Method="urn:oasis:names:tc:SAML:2.0:cm:bearer">
        <saml:SubjectConfirmationData NotOnOrAfter="2026-06-01T12:05:00Z"
          Recipient="https://app.target.test/saml/acs"/>
      </saml:SubjectConfirmation>
    </saml:Subject>
    <saml:Conditions NotBefore="2026-06-01T11:55:00Z" NotOnOrAfter="2026-06-01T12:05:00Z">
      <saml:AudienceRestriction>
        <saml:Audience>https://app.target.test/metadata</saml:Audience>
      </saml:AudienceRestriction>
    </saml:Conditions>
    <saml:AttributeStatement>
      <saml:Attribute Name="role">
        <saml:AttributeValue>viewer</saml:AttributeValue>
      </saml:Attribute>
      <saml:Attribute Name="tenant_id">
        <saml:AttributeValue>org-104</saml:AttributeValue>
      </saml:Attribute>
    </saml:AttributeStatement>
  </saml:Assertion>
</samlp:Response>
```

### Core SAML Verification Controls to Audit in Burp
1. **Signature Requirement & Placement:** Does the ACS endpoint enforce signature validation at all, or only validate when `<ds:Signature>` happens to be present? Test removing signature elements strictly against your own test tenant.
2. **XML Signature Wrapping (XSW) Resilience (Conceptual):** Historically, XML-based SSO parsers failed when the cryptographic verifier checked *one* signed node referenced by `<ds:Reference URI="#...">` while application code read identity claims (`NameID`, `role`) from a *different* DOM node selected via loose XPath (`//NameID`). Verify whether the SP checks strictly that the signed element *is* the exact element extracted for identity.
3. **XML Canonicalization (`c14n`) & Comment Splitting:** Some older XML libraries stopped reading a text node at an embedded XML comment (`<!-- -->`) during identity lookup while canonicalization preserved the full signed value during signature validation — allowing `alice@corp.test<!-- comment -->.attacker.test` to look like `alice@corp.test` to one layer and `alice@corp.test.attacker.test` to another. Modern hardened parsers strip/reject comments inside `NameID`.
4. **Replay Protection:** Capture a valid `SAMLResponse` from your own test login in **Repeater** and replay it 20 seconds later (and after logging out). Does the SP cache seen `Assertion/@ID` values until `NotOnOrAfter`?
5. **Audience & Recipient Validation:** Check whether a signed assertion issued for **staging** (`staging.target.test`) or **Tenant A** is accepted by **production** (`app.target.test`) or **Tenant B** — a classic cross-tenant SSO confusion defect.
6. **XML Parsing Hardening (XXE / XSLT):** Because `SAMLResponse` is raw XML, confirm that the SP disables DTDs, external entities, and XSLT transforms during decoding (Module 5).
7. **`RelayState` Redirect Handling:** Check whether `RelayState` (passed alongside `SAMLRequest` / `SAMLResponse`) is strictly allowlisted to internal paths rather than allowing open redirects post-authentication.

---

## 11.2 OpenID Connect (OIDC) & Enterprise Multi-Tenant SSO

OIDC layers an identity layer (`id_token` JWT + `/userinfo` endpoint) on top of OAuth 2.0.

### Subtle Multi-Tenant Trust Failures
| Check | What to Inspect in Burp Proxy / Repeater | Security Impact |
| :--- | :--- | :--- |
| **Email Domain Verification** | Compare `email` vs `email_verified` claims inside `id_token` | Unverified emails at third-party IdPs can hijack pre-created accounts |
| **Tenant / Issuer Binding (`iss`, `tid`)** | On multi-tenant Entra ID / Auth0 / Okta apps, verify SP validates `iss` and `tid` against the *specific customer's* configured tenant | Users from any external tenant can log into another company's workspace |
| **Account Linking Pre-Hijacking** | Register a local password account with an SSO user's email *before* they first log in via SSO; check whether SSO auto-merges without invalidating the pre-existing password/sessions | Persistent unauthorized access after SSO onboarding |
| **Session Lifetime & SLO** | Test Single Logout (SLO): after logging out of the IdP, replay the SP's session cookie in Repeater | Stale enterprise sessions persist after employee offboarding |
| **`nonce` & `state` Binding** | Inspect `/authorize` and callback requests; verify `state` is high-entropy and bound to browser cookie, and `nonce` matches inside `id_token` | Login CSRF or ID token replay |
| **Dynamic Client Registration / Discovery** | Check `/.well-known/openid-configuration` for exposed endpoints, overly broad grant types (`password`, `implicit`), or weak signing algorithms | Weakened authentication posture |

### Practical Workflow in Burp Suite
1. Install **SAML Raider** (BApp Store) for inspecting, decoding, and formatting SAML XML cleanly alongside Burp's **Inspector**.
2. Map the entire login dance with **Intercept off**: record request 1 (SP redirect) → request 2 (IdP auth) → request 3 (callback with `SAMLResponse` or `code`/`id_token`) → request 4 (SP `Set-Cookie`).
3. Send the callback request to **Organizer** with a collection note documenting: `Issuer`, `Audience`, `Assertion ID`, `NotOnOrAfter`, `email_verified`, `state`, and `nonce`.
4. Test **one invariant at a time** inside Repeater:
   - Replay identical callback after session logout (replay check).
   - Change `RelayState` to a harmless external canary domain (open redirect check).
   - Check cross-tenant issuer/audience acceptance using two separate test tenants.
   - Check if `email` matching merges with existing unverified local accounts.

---

## 11.3 SCIM 2.0 Provisioning APIs

Enterprises sync employees, groups, and deprovisioning events over **SCIM 2.0** (`/scim/v2/Users`, `/scim/v2/Groups`). Common audit findings include:
- **Shared or non-expiring Bearer tokens** scoped globally across tenants instead of per-organization.
- **Mass assignment / privilege mapping:** Creating or patching a SCIM user with unexpected `roles` or `userType: "Admin"` attributes.
- **Missing tenant scoping on `PATCH`/`DELETE /scim/v2/Users/{id}`:** Org A's SCIM token reading or modifying Org B's directory entries.
- **Filter injection:** Unsanitized SCIM `filter=` query syntax (`userName eq "alice"`) passed into backend SQL or LDAP queries.
- **Deprovisioning lag:** Setting `active: false` via SCIM while the user's active JWTs or API keys continue returning `200 OK` in Repeater.

---

## Practical Labs

### Lab 11.1: Mapping & Replay-Testing an SSO Callback
- **Environment:** Local Keycloak / Auth0 dev tenant + sample SP app.
- **Your Mission:** Capture a complete OIDC/SAML callback sequence, document all trust claims, and verify replay/expiry enforcement.
- **Steps:**
  1. Walk through a full SP-initiated SSO login with Burp Intercept **off**.
  2. Locate the `/saml/acs` or `/oauth/callback` request in **Proxy → HTTP history** and send it to **Repeater** and **Organizer**.
  3. Decode `SAMLResponse` (Inspector or SAML Raider) or `id_token` (JWT Editor); record `iss`, `aud`, `exp`/`NotOnOrAfter`, `state`, `nonce`, and `InResponseTo`.
  4. Wait until after logging out of the app, then replay the exact callback in Repeater. Confirm whether the SP rejects the reused assertion/authorization code (`400`/`401`/`403`) or erroneously issues a fresh session.

### Lab 11.2: Auditing Cross-Tenant Email Linking & SCIM Deprovisioning
- **Your Mission:** Verify account-linking boundaries and immediate session revocation when a user is deactivated.
- **Steps:**
  1. Using two test accounts you own inside a local lab, test pre-existing local account registration with an unverified email before authenticating via SSO.
  2. Issue an API request in Repeater with the active user session, deactivate the user via the admin/SCIM API, and replay the Repeater request immediately and again after 5 minutes to measure revocation latency.

---

## Real-World Architecture Lessons

- **Why "Valid Signature" Isn't Enough:** Multiple widely reported SaaS incidents involved cryptographically *valid* SAML assertions signed by the legitimate IdP — yet issued for a completely different customer tenant because the SP looked up the user by email without verifying `Issuer` matched that customer's registered IdP entity ID.
- **Remediation Blueprint:** Always validate (1) exact cryptographic signature on the *parsed assertion node used for identity*, (2) `Issuer`, `Audience`, and `Recipient`, (3) `NotBefore`/`NotOnOrAfter` with minimal clock skew, (4) one-time assertion ID cache, and (5) strict `email_verified` + per-tenant isolation.

---

## 11.4 Teacher's Corner: Understanding SSO Like a Passport Control Desk

If SAML XML made your eyes glaze over for a second, do not worry — it does that to *everyone* at first. Let's shrink it down to a real-world story you already understand.

Imagine walking into an **international airport** (the **Service Provider**, like a SaaS app). Instead of checking your apartment lease or asking you to create a brand-new identity inside the airport, the border officer says: *"We trust your home country's Passport Office."* That Passport Office is your **Identity Provider (IdP)** — Okta, Entra ID, Keycloak, or Google Workspace.

So the whole SSO dance is really just a **stamped, tamper-evident letter carried in your pocket (your browser)**:
1. **SP-Initiated SSO** = You walk up to the airport first, they hand you a numbered request slip (*"Tell them you're asking about Request `#44f1`"*), you visit the Passport Office, and you walk back with a signed letter referencing `#44f1`.
2. **IdP-Initiated SSO** = You walk straight into the airport holding a signed letter *without* any numbered slip. That's why it's trickier to defend against **Login CSRF** — the airport didn't ask for that specific letter first.

Now every single "advanced" SAML bug suddenly sounds completely obvious:
- **Signature stripping:** What if you erase the official wax seal and the officer only checks the seal *when one is present*?
- **XML Signature Wrapping (XSW):** Picture a real letter signed at the bottom reading `"Alice, Tourist"`, with a *second* loose sticky note stapled inside reading `"Alice, Airport Director"`. If the wax-seal inspector checks the bottom paragraph, while the desk clerk reads the first name they spot from the top, they trust *different* pieces of paper!
- **Comment splitting:** Imagine writing `alice@corp.test` with a transparent Post-it note taped in the middle followed by `.attacker.test`. One reader ignores the Post-it note and stops at the edge (`alice@corp.test`); the other peels it away and reads the whole line (`alice@corp.test.attacker.test`).
- **Cross-tenant confusion:** Your company's letter is genuinely signed by Okta — *zero forgery!* — except it was issued for **Company B**, not **Company A**. If the clerk forgets to read the `"Audience"` and `"Issuer"` lines, you just walked into the wrong building with a valid passport.
- **Account-linking pre-hijacking:** Someone walks into the app first and opens an unverified local locker under your email address. Later, when you arrive with your real passport, the app cheerfully hands you the keys to *their* pre-created locker — **without erasing the old password they set!**

### Quick Accuracy Check for Your Notes
- **Does `SAMLResponse` always live inside a URL query string?** No! Almost all real SAML 2.0 browser logins use the **HTTP-POST binding** (Base64-encoded XML in a `POST` form body to `/saml/acs`), because signed XML assertions are far too large for URL limits. Only the initial `SAMLRequest` commonly uses HTTP-Redirect (deflated + Base64 + URL-encoded).
- **Is `email` in an OIDC `id_token` always trustworthy?** Never assume so unless you also inspect **`email_verified: true`** *and* confirm the IdP actually enforces ownership of that domain (some consumer/social IdPs allow unverified email claims!).
- **Does disabling a user in SCIM immediately kill JWTs?** Only if the app checks a server-side revocation list, rotates keys, or keeps access tokens **very short-lived** (e.g., 5–15 minutes) with revocable refresh tokens. Never claim "SCIM revocation is instant" until you replay the old token in Repeater and prove it!

---

## Go Do This Before Moving On

1. **Read the [OWASP SAML Security Cheat Sheet](https://github.com/OWASP/CheatSheetSeries)** and compare every checklist item against your notes from Section 11.1.
2. **Install `SAML Raider` from the BApp Store** (or spin up a free local Keycloak container) and decode *one* real sample `SAMLResponse` so `<ds:Signature>`, `NameID`, `Audience`, and `NotOnOrAfter` feel familiar instead of intimidating.
3. **Run this exact research search** — `site:hackerone.com/reports "SAML" OR "OIDC" "SSO"` — and read **2 disclosed SSO reports** to spot how real multi-tenant bugs showed up in practice.


