# Changelog

All notable changes to **BSDM (Burp Suite Documentation & Manual)** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project uses version tags corresponding to its releases (`v1.0`, `v2.0`, etc.).

## [2.0.0] - 2026-12-23 (`v2.0`)

### Added
- **Module 01 — Web Foundations & Setup** (`book/01-foundations-and-burp-setup.md`):
  - **§1.8 HTTP Fundamentals Quick Reference:** Methods matrix (including method overrides), essential request/response headers, status codes with testing clues, all 8 input parameter surfaces, and cookie security attributes at a glance.
  - **§1.9 HTML Basics for Bug Hunting:** HTML element anatomy, security-sensitive tags, entity escaping, and raw HTTP response vs. DevTools DOM guidance.
  - **§1.10 JavaScript Basics for Bug Hunting:** Decision-point reading, DOM sources & sinks, `fetch()`/`localStorage`/`postMessage` auditing, regex/prototype pitfalls, and surviving minified bundles & source maps.
  - **§1.11 XML Basics for Bug Hunting:** XML document anatomy, DTDs, internal/external/parameter entities, and hidden XML attack surfaces (SVG, Office archives, `Content-Type` switching).
- **Module 03 — Recon & Surface Mapping** (`book/03-recon-discovery-and-mapping.md`):
  - **§3.9 Information Gathering, Endpoint Discovery & Hidden Paths Discovery:** Passive vs. active recon, API version drift, OpenAPI/GraphQL discovery, and throttled hidden-path checks with soft-404 baselining.
  - **§3.10 Information Disclosure Vulnerabilities:** Informational noise vs. reportable impact matrix, top 10 leak locations checklist, and safe impact-verification guidelines.
  - **§3.11 Practical Code Analysis for Bug Hunters:** 4-step source-to-sink workflow, dangerous sinks matrix across layers, and a 12-line worked Express example uncovering SQLi, IDOR, and path traversal.
- **Module 04 — Access Control, Auth & Sessions** (`book/04-access-control-auth-and-sessions.md`):
  - **§4.11 Cookie Manipulation & Cookie Security Flaws:** 5 classic cookie manipulation patterns (plaintext, encoded, forged/JWT, fixation/stale reuse, cookie tossing), Base64 worked example, and proper server-side remediations.
  - Cross-reference callout under **§4.5 OAuth 2.0** pointing to **Module 11** (*SAML 2.0, OIDC & SCIM*) and **Module 17.2** (*Device Flow & Token Exchange*).
- **Module 05 — Injection Deep Dive** (`book/05-injection-masterclass.md`):
  - **§5.12 Blind Command Injection (Complete Guide):** Time-based probes (Linux/macOS/Windows) with alternating latency verification, OAST/Collaborator DNS & HTTP callbacks, lab-only redirection notes, and common pitfalls.
  - **§5.13 Filtering Methods: Blocklists vs Allowlists & Bypass Guide:** 4 layers of input defense, blocklist vs. allowlist trade-offs, 10-row filter-bypass matrix, methodical Repeater probing steps, and secure allowlist guidance.
- **Module 06 — Client-Side: XSS, CSRF & CORS** (`book/06-client-side-attacks-xss-csrf-cors.md`):
  - **Reflected, Stored & DOM-Based XSS at a Glance** comparison table and severity note under **§6.1**.
  - **§6.10 HTML Injection (And How It Differs From XSS):** Phishing, dangling markup, forced redirects, spoofing, email/PDF escalation, safe probes, and remediation guidance.
- **Module 07 — SSRF, Files & Logic Flaws** (`book/07-server-side-ssrf-files-deserialization.md`):
  - **§7.10 Blind SSRF Deep Dive:** Hidden surfaces, OAST verification workflow, safe impact escalation boundaries, and egress/redirect remediation controls.
- Repository **Changelog** (`CHANGELOG.md`) and bundled changelog inclusion in downloadable release archives.

### Changed
- **Module 06 (§6.3 CSRF):** Clarified the introduction to contrast client-triggered CSRF with server-triggered SSRF.
- **Overview module cards (`src/data/book.ts`):** Updated descriptions for Modules 01, 03, 04, 05, 06, and 07 to reflect the new fundamentals and deep-dive sections.
- **Version & release metadata:** Bumped package version from `1.0.0` to `2.0.0`, updated `README.md` download instructions to `v2.0`, and updated default `release.yml` dispatch tag to `v2.0`.
- **`.gitignore`:** Ignored local `updates/` staging directory.

### Fixed
- **Module 01 (§1.9 HTML diagram):** Aligned ASCII carets accurately to `type="text"`, `name="username"`, and `USER_INPUT`, and labeled the HTML comment line cleanly.
- **Module 04 (§4.5 cross-reference):** Corrected the pointer to **Module 17.2** (*Device Flow & Token Exchange*) rather than attributing PKCE edge cases to Module 17.

## [1.0.0] - 2026-12-23 (`v1.0`)

### Added
- Initial public GitHub release of **BSDM (Burp Suite Documentation & Manual)** web reader app.
- 24 pure-Markdown handbook modules covering OWASP Top 10:2025, Burp Suite workflows, modern APIs, identity federation, cryptography, framework security, Montoya extensions, and curated resources.
- 54 hands-on lab checklists with local progress tracking (`localStorage`).
- Quick Jump (`Ctrl+K` / `⌘K`), keyboard chapter paging (`[` / `]`), full-book Markdown export, 5 reading themes (Paper, Sepia, Slate, Operator, Arctic), and self-hosted fonts.
- GitHub Actions workflows for CI (`ci.yml`), GitHub Pages deployment (`deploy-pages.yml`), and downloadable release archives (`release.yml`).
- Responsible-use disclaimer (`DISCLAIMER.md`) and MIT License (`LICENSE`).

[2.0.0]: https://github.com/DoctorLestrange/BSDM/compare/v1.0...v2.0
[1.0.0]: https://github.com/DoctorLestrange/BSDM/releases/tag/v1.0
