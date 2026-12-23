import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMarkdown,
  extractToc,
  extractLabsFromChapters,
  sanitizeHref,
  searchDocuments,
  slugifyHeading,
} from './markdown';

test('slugifyHeading normalizes titles and strips inline markdown', () => {
  assert.equal(slugifyHeading('1.1 `HTTP/2` & Security!'), '11-http2-security');
  assert.equal(slugifyHeading('Lab 4.1: Multi-Tenant IDOR'), 'lab-41-multi-tenant-idor');
});

test('sanitizeHref blocks dangerous and protocol-relative protocols and allows safe links', () => {
  assert.equal(sanitizeHref('https://portswigger.net'), 'https://portswigger.net');
  assert.equal(sanitizeHref('#section-1'), '#section-1');
  assert.equal(sanitizeHref('./appendix.md'), './appendix.md');
  assert.equal(sanitizeHref('/modules'), '/modules');
  assert.equal(sanitizeHref('//evil.com/phish'), null);
  assert.equal(sanitizeHref('\\\\evil.com'), null);
  assert.equal(sanitizeHref('javascript:alert(1)'), null);
  assert.equal(sanitizeHref('data:text/html,<script>alert(1)</script>'), null);
});

test('parseMarkdown handles nested variable-length code fences', () => {
  const md = [
    '````markdown',
    '## Report',
    '```http',
    'GET / HTTP/1.1',
    '```',
    '````',
  ].join('\n');
  const blocks = parseMarkdown(md);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, 'code');
  if (blocks[0].type === 'code') {
    assert.equal(blocks[0].lang, 'markdown');
    assert.ok(blocks[0].code.includes('GET / HTTP/1.1'));
  }
});

test('parseMarkdown handles indented fenced code blocks cleanly', () => {
  const md = [
    '1. **Probe:**',
    '   ```json',
    '   {"query":"{ __schema }"}',
    '   ```',
  ].join('\n');
  const blocks = parseMarkdown(md);
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0].type, 'list');
  assert.equal(blocks[1].type, 'code');
  if (blocks[1].type === 'code') {
    assert.equal(blocks[1].lang, 'json');
    assert.equal(blocks[1].code, '{"query":"{ __schema }"}');
  }
});

test('parseMarkdown parses bold and inline code nested inside italic spans', () => {
  const blocks = parseMarkdown('*(Check **field suggestions** via `{"a":"b"}`!)*');
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, 'paragraph');
  if (blocks[0].type === 'paragraph') {
    assert.equal(blocks[0].tokens.length, 1);
    assert.equal(blocks[0].tokens[0].type, 'em');
    if (blocks[0].tokens[0].type === 'em') {
      assert.ok(blocks[0].tokens[0].children.some((t) => t.type === 'strong'));
      assert.ok(blocks[0].tokens[0].children.some((t) => t.type === 'code'));
    }
  }
});

test('parseMarkdown extracts unique slugs for duplicate headings and builds TOC', () => {
  const md = '## Notes\n\nParagraph.\n\n## Notes\n\n### Sub Note';
  const blocks = parseMarkdown(md);
  const toc = extractToc(blocks);
  assert.deepEqual(toc, [
    { id: 'notes', level: 2, text: 'Notes' },
    { id: 'notes-2', level: 2, text: 'Notes' },
    { id: 'sub-note', level: 3, text: 'Sub Note' },
  ]);
});

test('parseMarkdown parses GFM tables and task lists', () => {
  const md = [
    '| Tool | Purpose |',
    '| :--- | :---: |',
    '| Repeater | Manual |',
    '',
    '- [x] Scope set',
    '- [ ] Test IDOR',
  ].join('\n');
  const blocks = parseMarkdown(md);
  assert.equal(blocks[0].type, 'table');
  assert.equal(blocks[1].type, 'list');
  if (blocks[1].type === 'list') {
    assert.equal(blocks[1].items[0].checked, true);
    assert.equal(blocks[1].items[1].checked, false);
  }
});

test('extractLabsFromChapters finds Lab X.Y headings and summaries', () => {
  const labs = extractLabsFromChapters([
    {
      id: 'mod-1',
      title: 'Foundations',
      markdown: '## Practical Labs\n\n### Lab 1.1: Intercept Login\n- **Objective:** Capture a login POST.\n- **Steps:** Toggle Intercept.',
    },
  ]);
  assert.equal(labs.length, 1);
  assert.equal(labs[0].title, 'Lab 1.1: Intercept Login');
  assert.equal(labs[0].headingId, 'lab-11-intercept-login');
  assert.ok(labs[0].summary.includes('Capture a login POST'));
});

test('searchDocuments ranks title matches and returns heading anchors', () => {
  const results = searchDocuments(
    [
      { id: 'a', title: 'Race Conditions', shortTitle: 'Races', markdown: '## Single-Packet Attack\nUse HTTP/2 single-packet attack.' },
      { id: 'b', title: 'Intro', shortTitle: 'Intro', markdown: 'Just a mention of single-packet later.' },
    ],
    'single-packet'
  );
  assert.equal(results.length, 2);
  assert.equal(results[0].chapterId, 'a');
  assert.equal(results[0].headingId, 'single-packet-attack');
});

test('searchDocuments ignores headings inside fenced code blocks', () => {
  const results = searchDocuments(
    [
      {
        id: 'mod',
        title: 'Template',
        shortTitle: 'Template',
        markdown: '## Real Section\n\n```bash\n# Fake Comment Heading\necho special-token\n```\n',
      },
    ],
    'special-token'
  );
  assert.equal(results.length, 1);
  assert.equal(results[0].headingId, 'real-section');
  assert.equal(results[0].headingText, 'Real Section');
});

test('parseMarkdown preserves 3 table columns with literal backslash in inline code', () => {
  const md = [
    '| A | B | C |',
    '| :--- | :--- | :--- |',
    '| probe | Backslash `\\` note | target |',
  ].join('\n');
  const blocks = parseMarkdown(md);
  assert.equal(blocks[0].type, 'table');
  if (blocks[0].type === 'table') {
    assert.equal(blocks[0].rows[0].length, 3);
  }
});
