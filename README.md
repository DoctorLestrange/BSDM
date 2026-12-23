# BSDM (Burp Suite Documentation & Manual)

A structured, beginner-to-advanced, non-AI web security testing and bug bounty handbook built around the latest Burp Suite features, OWASP Top 10:2025 coverage, and 54 practical labs.

- **Live Web App:** [https://doctorlestrange.github.io/BSDM/](https://doctorlestrange.github.io/BSDM/)
- **Releases & Downloads:** [GitHub Releases](https://github.com/DoctorLestrange/BSDM/releases)
- **Changelog:** [CHANGELOG.md](./CHANGELOG.md)
- **Author:** [DoctorLestrange](https://github.com/DoctorLestrange)
- **Repository:** [https://github.com/DoctorLestrange/BSDM](https://github.com/DoctorLestrange/BSDM)
- **License:** [MIT License](./LICENSE)
- **Responsible Use:** See [DISCLAIMER.md](./DISCLAIMER.md)

## Features

- 24 pure-Markdown modules stored under `book/` (rendered in-browser or viewable/downloadable as raw Markdown)
- 54 hands-on lab checklists with local progress tracking
- Quick Jump (`Ctrl+K` / `⌘K`), keyboard chapter paging (`[` / `]`), and full-book Markdown export
- 5 reading themes (Paper, Sepia, Slate, Operator, Arctic) and customizable typography settings
- Self-hosted fonts with zero external font CDN calls
- Relative Vite asset paths (`base: './'`) ready for GitHub Pages and offline/self-hosted deployments

## Download & Run a Release (`v2.0`)

Pre-built static bundles are published under [GitHub Releases](https://github.com/DoctorLestrange/BSDM/releases) as:

- `BSDM-v2.0-web.zip` (Windows, macOS, Linux)
- `BSDM-v2.0-web.tar.gz` (macOS, Linux)
- `SHA256SUMS.txt` (SHA-256 checksums for verification)

Extract the archive and serve the folder over HTTP (browsers block ES modules over `file://`):

```bash
# Option 1: Python 3
python3 -m http.server 8080

# Option 2: Node.js
npx serve .
```

Then open `http://localhost:8080` (or the URL printed by `serve`).

## Local Development

```bash
npm ci
npm run dev
```

## Verification & Production Build

```bash
npm run lint
npm test
npm run build
npm run preview
```

The static production bundle is emitted to `dist/` and can be deployed directly to GitHub Pages.

## Disclaimer

This is an **unofficial, independent educational guide** for **authorized security testing and legal training labs only**. It is not affiliated with, sponsored by, or endorsed by PortSwigger Ltd. or the OWASP Foundation. Read [DISCLAIMER.md](./DISCLAIMER.md) before using any technique in this manual.
