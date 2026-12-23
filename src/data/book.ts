import prefaceMd from '../../book/00-preface-and-owasp-map.md?raw';
import mod01Md from '../../book/01-foundations-and-burp-setup.md?raw';
import mod02Md from '../../book/02-core-burp-workflow-and-modern-features.md?raw';
import mod03Md from '../../book/03-recon-discovery-and-mapping.md?raw';
import mod04Md from '../../book/04-access-control-auth-and-sessions.md?raw';
import mod05Md from '../../book/05-injection-masterclass.md?raw';
import mod06Md from '../../book/06-client-side-attacks-xss-csrf-cors.md?raw';
import mod07Md from '../../book/07-server-side-ssrf-files-deserialization.md?raw';
import mod08Md from '../../book/08-modern-protocols-apis-and-advanced-attacks.md?raw';
import mod09Md from '../../book/09-automation-bchecks-bambdas-montoya-api.md?raw';
import mod10Md from '../../book/10-bug-bounty-professional-methodology-and-reporting.md?raw';
import mod11Md from '../../book/12-sso-saml-and-identity-federation.md?raw';
import mod12Md from '../../book/13-cryptography-tokens-and-timing-analysis.md?raw';
import mod13Md from '../../book/14-mobile-api-gateways-and-microservices.md?raw';
import mod14Md from '../../book/15-parser-differentials-caching-and-protocol-internals.md?raw';
import mod15Md from '../../book/16-framework-and-stack-security.md?raw';
import mod16Md from '../../book/17-advanced-browser-xs-leaks-and-dom.md?raw';
import mod17Md from '../../book/18-email-passkeys-and-cloud-edge-attacks.md?raw';
import mod18Md from '../../book/19-server-side-edge-cases-and-http3.md?raw';
import mod19Md from '../../book/20-building-a-complete-montoya-extension.md?raw';
import mod20Md from '../../book/21-first-paid-bounty-playbook-and-lab-solutions.md?raw';
import mod21Md from '../../book/22-research-dorking-external-ai-and-resources.md?raw';
import mod22Md from '../../book/23-curated-labs-videos-and-reading-library.md?raw';
import appendixMd from '../../book/11-appendices-cheatsheets-and-payloads.md?raw';
import { countWords, estimateReadingMinutes, extractLabsFromChapters, type LabEntry } from '../lib/markdown';
import { SITE } from '../lib/site';

export type ChapterLevel = 'Foundation' | 'Intermediate' | 'Advanced' | 'Reference';

export interface BookChapterMeta {
  id: string;
  filename: string;
  numberLabel: string;
  shortTitle: string;
  title: string;
  description: string;
  level: ChapterLevel;
  owaspTags: string[];
  markdown: string;
  wordCount: number;
  readMinutes: number;
}

const RAW_CHAPTERS: Array<Omit<BookChapterMeta, 'wordCount' | 'readMinutes'>> = [
  {
    id: 'preface',
    filename: '00-preface-and-owasp-map.md',
    numberLabel: '00',
    shortTitle: 'Preface & OWASP Map',
    title: 'Preface, Ethics & OWASP Top 10:2025 Map',
    description: 'Non-AI philosophy, legal lab setup, complete OWASP 2025 to 2021 cross-map, and 22-week roadmap.',
    level: 'Foundation',
    owaspTags: ['OWASP 2025', 'Roadmap'],
    markdown: prefaceMd,
  },
  {
    id: 'module-01',
    filename: '01-foundations-and-burp-setup.md',
    numberLabel: '01',
    shortTitle: 'Web Foundations & Setup',
    title: 'Web Foundations & Setting Up Burp Suite',
    description: 'HTTP/1.1 vs HTTP/2 anatomy, editions matrix, memory tuning, CA certificates, strict scoping, and HTTP/HTML/JS/XML fundamentals.',
    level: 'Foundation',
    owaspTags: ['A02:2025', 'A04:2025'],
    markdown: mod01Md,
  },
  {
    id: 'module-02',
    filename: '02-core-burp-workflow-and-modern-features.md',
    numberLabel: '02',
    shortTitle: 'Core Workbench & Bambdas',
    title: 'Mastering the Core Burp Suite Workbench',
    description: 'Proxy Match & Replace, Repeater Custom Actions, Single-Packet tab groups, Intruder Resource Pools, Organizer, and Bambdas.',
    level: 'Foundation',
    owaspTags: ['Workbench', 'Bambdas'],
    markdown: mod02Md,
  },
  {
    id: 'module-03',
    filename: '03-recon-discovery-and-mapping.md',
    numberLabel: '03',
    shortTitle: 'Recon & Surface Mapping',
    title: 'Reconnaissance, Mapping & Content Discovery',
    description: 'Walking apps, mining JS bundles, hidden path discovery, information disclosure, source-to-sink code analysis, and ROI prioritization.',
    level: 'Foundation',
    owaspTags: ['A02:2025', 'A03:2025'],
    markdown: mod03Md,
  },
  {
    id: 'module-04',
    filename: '04-access-control-auth-and-sessions.md',
    numberLabel: '04',
    shortTitle: 'Access Control, Auth & JWT',
    title: 'Access Control, Authentication & Sessions',
    description: 'IDOR/BOLA, mass assignment, reverse-proxy bypasses, MFA bypasses, JWT forgery, OAuth 2.0, cookie manipulation, and real-world case studies.',
    level: 'Intermediate',
    owaspTags: ['A01:2025', 'A07:2025'],
    markdown: mod04Md,
  },
  {
    id: 'module-05',
    filename: '05-injection-masterclass.md',
    numberLabel: '05',
    shortTitle: 'Injection Deep Dive',
    title: 'Injection Vulnerabilities Deep Dive',
    description: 'SQLi, NoSQLi, OS & blind command injection, SSTI, XXE, CRLF, LDAP/XPath, and blocklist vs allowlist filter bypass playbooks.',
    level: 'Intermediate',
    owaspTags: ['A05:2025', 'A02:2025'],
    markdown: mod05Md,
  },
  {
    id: 'module-06',
    filename: '06-client-side-attacks-xss-csrf-cors.md',
    numberLabel: '06',
    shortTitle: 'Client-Side: XSS, CSRF & CORS',
    title: 'Client-Side Attacks — XSS, CSRF & CORS',
    description: 'Reflected/Stored/DOM XSS, HTML injection, DOM Invader, CSP bypasses, SameSite CSRF bypasses, CORS exploitation, Clickjacking, and postMessage.',
    level: 'Intermediate',
    owaspTags: ['A01:2025', 'A05:2025'],
    markdown: mod06Md,
  },
  {
    id: 'module-07',
    filename: '07-server-side-ssrf-files-deserialization.md',
    numberLabel: '07',
    shortTitle: 'SSRF, Files & Logic Flaws',
    title: 'Server-Side Attacks & Business Logic Flaws',
    description: 'In-band & blind SSRF, polyglot file uploads, path traversal/LFI, insecure deserialization, and checkout logic abuse.',
    level: 'Advanced',
    owaspTags: ['A01:2025', 'A06:2025', 'A08:2025'],
    markdown: mod07Md,
  },
  {
    id: 'module-08',
    filename: '08-modern-protocols-apis-and-advanced-attacks.md',
    numberLabel: '08',
    shortTitle: 'Modern APIs & Elite Attacks',
    title: 'Modern Protocols, APIs & Elite Attacks',
    description: 'GraphQL, WebSockets, HTTP Request Smuggling, Single-Packet Race Conditions, Cache Poisoning, Prototype Pollution, and A10:2025.',
    level: 'Advanced',
    owaspTags: ['A03:2025', 'A09:2025', 'A10:2025'],
    markdown: mod08Md,
  },
  {
    id: 'module-09',
    filename: '09-automation-bchecks-bambdas-montoya-api.md',
    numberLabel: '09',
    shortTitle: 'BChecks, Bambdas & Montoya',
    title: 'Scaling With Scanner, BChecks & Montoya API',
    description: 'Safe Scanner tuning, Collaborator OAST, custom YAML BChecks, Repeater Custom Actions, and modern Montoya API extensions.',
    level: 'Advanced',
    owaspTags: ['BChecks', 'Montoya API'],
    markdown: mod09Md,
  },
  {
    id: 'module-10',
    filename: '10-bug-bounty-professional-methodology-and-reporting.md',
    numberLabel: '10',
    shortTitle: 'Methodology & Reporting',
    title: 'Bug Hunting Workflow & High-Impact Reporting',
    description: 'End-to-end 8-hour engagement workflow, vulnerability chaining, avoiding N/A closures, retesting, copy-paste report template, and career prep.',
    level: 'Advanced',
    owaspTags: ['Reporting', 'Career'],
    markdown: mod10Md,
  },
  {
    id: 'module-11',
    filename: '12-sso-saml-and-identity-federation.md',
    numberLabel: '11',
    shortTitle: 'SSO, SAML 2.0 & SCIM',
    title: 'Enterprise Identity Federation — SAML 2.0, OIDC & SCIM',
    description: 'SAML XML signature/canonicalization verification, XSW resilience, multi-tenant OIDC trust checks, account linking, and SCIM provisioning audits.',
    level: 'Advanced',
    owaspTags: ['A07:2025', 'A01:2025'],
    markdown: mod11Md,
  },
  {
    id: 'module-12',
    filename: '13-cryptography-tokens-and-timing-analysis.md',
    numberLabel: '12',
    shortTitle: 'Cryptography & Side Channels',
    title: 'Applied Cryptography, Token Analysis & Timing',
    description: 'Artifact profiling in Decoder, ECB/CBC misuse patterns, padding error signals, deep Sequencer entropy analysis, and interleaved timing methodology.',
    level: 'Advanced',
    owaspTags: ['A04:2025', 'Sequencer'],
    markdown: mod12Md,
  },
  {
    id: 'module-13',
    filename: '14-mobile-api-gateways-and-microservices.md',
    numberLabel: '13',
    shortTitle: 'Mobile, Gateways & gRPC',
    title: 'Mobile Backends, API Gateways & Microservices',
    description: 'Gateway trust boundaries, internal header stripping, gRPC-Web/Protobuf inspection, webhook HMAC and replay windows, and mobile CA setup.',
    level: 'Advanced',
    owaspTags: ['A01:2025', 'A02:2025'],
    markdown: mod13Md,
  },
  {
    id: 'module-14',
    filename: '15-parser-differentials-caching-and-protocol-internals.md',
    numberLabel: '14',
    shortTitle: 'Parsers & Multi-Layer Caching',
    title: 'Deep Protocol Internals, Parsers & Caching',
    description: 'URL parser comparison (RFC 3986 vs WHATWG), HTTP/2 translation hazards, JSON/HTML quirks, CDN cache keys, and cache-deception delimiters.',
    level: 'Advanced',
    owaspTags: ['A02:2025', 'A06:2025'],
    markdown: mod14Md,
  },
  {
    id: 'module-15',
    filename: '16-framework-and-stack-security.md',
    numberLabel: '15',
    shortTitle: 'Frameworks & Stack Security',
    title: 'Framework & Stack-Specific Security Testing',
    description: 'Stack-specific mistakes across Next.js Server Actions, Express/Node, Django, Spring Boot Actuator, Rails, Laravel, ASP.NET, and WordPress.',
    level: 'Intermediate',
    owaspTags: ['A01:2025', 'A02:2025', 'A05:2025'],
    markdown: mod15Md,
  },
  {
    id: 'module-16',
    filename: '17-advanced-browser-xs-leaks-and-dom.md',
    numberLabel: '16',
    shortTitle: 'XS-Leaks, DOM Clobbering & mXSS',
    title: 'Advanced Browser Security — XS-Leaks, DOM Clobbering & mXSS',
    description: 'COOP/CORP isolation, cross-origin side-channel leaks, DOM Clobbering, foreign-content mXSS, dangling markup, and Service Worker storage.',
    level: 'Advanced',
    owaspTags: ['A05:2025', 'Browser'],
    markdown: mod16Md,
  },
  {
    id: 'module-17',
    filename: '18-email-passkeys-and-cloud-edge-attacks.md',
    numberLabel: '17',
    shortTitle: 'Email, Passkeys & Cloud Storage',
    title: 'Email Flows, Passkeys, Cloud Storage & Edge Workers',
    description: 'Reset/invite Host poisoning, OAuth Device Flow & Token Exchange, WebAuthn checks, S3/GCS presigned URL flaws, and edge-worker fail-open risks.',
    level: 'Advanced',
    owaspTags: ['A07:2025', 'A02:2025', 'A10:2025'],
    markdown: mod17Md,
  },
  {
    id: 'module-18',
    filename: '19-server-side-edge-cases-and-http3.md',
    numberLabel: '18',
    shortTitle: 'EL/XSLT, SSE, Fed. & HTTP/3',
    title: 'Advanced Server-Side Edge Cases & HTTP/3',
    description: 'EL/SpEL/OGNL, XSLT & SSI detection, Server-Sent Events (SSE), GraphQL Federation boundaries, HTTP/3 Burp realities, and Client-Side Desync concepts.',
    level: 'Advanced',
    owaspTags: ['A05:2025', 'A06:2025'],
    markdown: mod18Md,
  },
  {
    id: 'module-19',
    filename: '20-building-a-complete-montoya-extension.md',
    numberLabel: '19',
    shortTitle: 'Build a Montoya Extension',
    title: 'Building a Complete Non-AI Montoya Extension',
    description: 'End-to-end Gradle Java project: HttpHandler, custom JWT editor tab, passive ScanCheck, Swing settings panel, JUnit tests, and hot-reloading.',
    level: 'Advanced',
    owaspTags: ['Montoya API', 'Automation'],
    markdown: mod19Md,
  },
  {
    id: 'module-20',
    filename: '21-first-paid-bounty-playbook-and-lab-solutions.md',
    numberLabel: '20',
    shortTitle: 'First Paid Bounty Playbook',
    title: 'First Paid Bug Bounty Playbook & Worked Case Studies',
    description: 'Program selection, 7-day hunt plan, 5 complete worked case studies with vulnerable vs fixed code, and Guided Lab Verification Key.',
    level: 'Intermediate',
    owaspTags: ['Bug Bounty', 'Case Studies'],
    markdown: mod20Md,
  },
  {
    id: 'module-21',
    filename: '22-research-dorking-external-ai-and-resources.md',
    numberLabel: '21',
    shortTitle: 'Dorking, Research & External AI',
    title: 'Google Dorking, OSINT Research & Smart External AI Use',
    description: 'Verified Google dorks (with cache: deprecation note), crt.sh, Wayback Machine, disclosed reports, and safe external AI study prompts.',
    level: 'Intermediate',
    owaspTags: ['Research', 'Dorking'],
    markdown: mod21Md,
  },
  {
    id: 'module-22',
    filename: '23-curated-labs-videos-and-reading-library.md',
    numberLabel: '22',
    shortTitle: 'Labs, Videos & Online Library',
    title: 'Curated Permanent Library — Labs, Videos, Docs & Books',
    description: 'Verified directory of free labs, official Burp/OWASP/MDN docs, high-signal YouTube channels, research archives, and study pairings.',
    level: 'Reference',
    owaspTags: ['Labs', 'Videos', 'Links'],
    markdown: mod22Md,
  },
  {
    id: 'appendix',
    filename: '11-appendices-cheatsheets-and-payloads.md',
    numberLabel: 'A',
    shortTitle: 'Cheatsheets & Payloads',
    title: 'Appendix: Master Cheatsheets & Quick Reference',
    description: 'Keyboard shortcuts, HTTP status codes, security header audit table, detection polyglots, encoding matrix, testing checklist, and extended glossary.',
    level: 'Reference',
    owaspTags: ['Shortcuts', 'Checklist'],
    markdown: appendixMd,
  },
];

export const BOOK_CHAPTERS: BookChapterMeta[] = RAW_CHAPTERS.map((chapter) => ({
  ...chapter,
  wordCount: countWords(chapter.markdown),
  readMinutes: estimateReadingMinutes(chapter.markdown),
}));

export const BOOK_LABS: LabEntry[] = extractLabsFromChapters(
  BOOK_CHAPTERS.map((c) => ({ id: c.id, title: c.shortTitle, markdown: c.markdown }))
);

export const TOTAL_WORD_COUNT = BOOK_CHAPTERS.reduce((sum, c) => sum + c.wordCount, 0);
export const TOTAL_READ_MINUTES = BOOK_CHAPTERS.reduce((sum, c) => sum + c.readMinutes, 0);

export function buildFullBookMarkdown(): string {
  const header = [
    `# ${SITE.fullName}`,
    '',
    `*Comprehensive, non-AI guide to web security testing, bug bounty hunting, and professional penetration testing using the latest Burp Suite features.*`,
    '',
    `*By [${SITE.author}](${SITE.githubProfileUrl}) · Repository: [${SITE.githubRepoUrl}](${SITE.githubRepoUrl})*`,
    '',
    '---',
    '',
    '## Table of Contents',
    '',
    ...BOOK_CHAPTERS.map((c) => `- **${c.numberLabel}.** ${c.title} (\`${c.filename}\`)`),
    '',
    '---',
    '',
  ].join('\n');

  return header + BOOK_CHAPTERS.map((c) => c.markdown.trim()).join('\n\n---\n\n') + '\n';
}
