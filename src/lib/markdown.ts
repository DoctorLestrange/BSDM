export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: InlineToken[] }
  | { type: 'em'; children: InlineToken[] }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string; children: InlineToken[] };

export type TableAlign = 'left' | 'center' | 'right';

export interface ListItem {
  children: InlineToken[];
  checked?: boolean;
  subItems?: ListItem[];
}

export type BlockNode =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string; id: string; tokens: InlineToken[] }
  | { type: 'paragraph'; tokens: InlineToken[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'blockquote'; blocks: BlockNode[] }
  | { type: 'list'; ordered: boolean; items: ListItem[] }
  | { type: 'table'; headers: InlineToken[][]; aligns: TableAlign[]; rows: InlineToken[][][] }
  | { type: 'hr' };

export interface TocHeading {
  id: string;
  level: 2 | 3;
  text: string;
}

export interface LabEntry {
  id: string;
  chapterId: string;
  chapterTitle: string;
  title: string;
  headingId: string;
  summary: string;
}

export interface SearchDocument {
  id: string;
  title: string;
  shortTitle: string;
  markdown: string;
}

export interface SearchResult {
  chapterId: string;
  chapterTitle: string;
  shortTitle: string;
  headingId?: string;
  headingText?: string;
  snippet: string;
  score: number;
}

export function slugifyHeading(raw: string): string {
  const cleaned = raw
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
  return cleaned || 'section';
}

export function sanitizeHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Disallow protocol-relative URLs (e.g. //evil.com) and backslash tricks
  if (trimmed.startsWith('//') || trimmed.includes('\\')) return null;
  if (trimmed.startsWith('#') || trimmed.startsWith('/') || trimmed.startsWith('./')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return trimmed;
    }
    return null;
  } catch {
    return null;
  }
}

export function stripInlineMarkdown(raw: string): string {
  return raw
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .trim();
}

export function parseInline(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let i = 0;
  let buffer = '';

  const flush = () => {
    if (buffer) {
      tokens.push({ type: 'text', value: buffer });
      buffer = '';
    }
  };

  while (i < input.length) {
    // Inline code span
    if (input[i] === '`') {
      const end = input.indexOf('`', i + 1);
      if (end !== -1) {
        flush();
        tokens.push({ type: 'code', value: input.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }

    // Link [label](url)
    if (input[i] === '[') {
      const closeBracket = input.indexOf(']', i + 1);
      if (closeBracket !== -1 && input[closeBracket + 1] === '(') {
        let depth = 1;
        let j = closeBracket + 2;
        while (j < input.length && depth > 0) {
          if (input[j] === '(') depth++;
          else if (input[j] === ')') depth--;
          j++;
        }
        if (depth === 0) {
          const label = input.slice(i + 1, closeBracket);
          const href = input.slice(closeBracket + 2, j - 1);
          const safeHref = sanitizeHref(href);
          flush();
          if (safeHref) {
            tokens.push({ type: 'link', href: safeHref, children: parseInline(label) });
          } else {
            tokens.push({ type: 'text', value: label });
          }
          i = j;
          continue;
        }
      }
    }

    // Strong **text**
    if (input[i] === '*' && input[i + 1] === '*') {
      const end = input.indexOf('**', i + 2);
      if (end !== -1 && end > i + 2) {
        flush();
        tokens.push({ type: 'strong', children: parseInline(input.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }

    // Emphasis *text* (skips nested **...** strong markers and inline code spans)
    if (input[i] === '*' && input[i + 1] !== '*') {
      let end = -1;
      let k = i + 1;
      while (k < input.length) {
        if (input[k] === '`') {
          const closeCode = input.indexOf('`', k + 1);
          k = closeCode === -1 ? input.length : closeCode + 1;
          continue;
        }
        if (input[k] === '*' && input[k + 1] === '*') {
          k += 2;
          continue;
        }
        if (input[k] === '*') {
          end = k;
          break;
        }
        k++;
      }
      if (end !== -1 && end > i + 1 && input[i + 1] !== ' ') {
        flush();
        tokens.push({ type: 'em', children: parseInline(input.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }

    buffer += input[i];
    i++;
  }

  flush();
  return tokens;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells: string[] = [];
  let current = '';
  let inCode = false;

  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i++;
    } else if (ch === '`') {
      inCode = !inCode;
      current += ch;
    } else if (ch === '|' && !inCode) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function parseTableAligns(line: string): TableAlign[] {
  return splitTableRow(line).map((cell) => {
    const starts = cell.startsWith(':');
    const ends = cell.endsWith(':');
    if (starts && ends) return 'center';
    if (ends) return 'right';
    return 'left';
  });
}

function isListLine(line: string): { ordered: boolean; indent: number; content: string; checked?: boolean } | null {
  const match = line.match(/^(\s*)(?:([-*+])|(\d+)\.)\s+(.*)$/);
  if (!match) return null;
  const indent = match[1].length;
  const ordered = Boolean(match[3]);
  let content = match[4];
  let checked: boolean | undefined;

  if (!ordered) {
    const taskMatch = content.match(/^\[([ xX])\]\s+(.*)$/);
    if (taskMatch) {
      checked = taskMatch[1].toLowerCase() === 'x';
      content = taskMatch[2];
    }
  }

  return { ordered, indent, content, checked };
}

export function parseMarkdown(markdown: string): BlockNode[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: BlockNode[] = [];
  const usedSlugs = new Map<string, number>();

  const uniqueSlug = (raw: string): string => {
    const base = slugifyHeading(raw);
    const count = usedSlugs.get(base) ?? 0;
    usedSlugs.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // Skip empty lines
    if (!line.trim()) {
      i++;
      continue;
    }

    // Fenced code block (supports variable backtick length >= 3 and leading indentation inside lists)
    const fenceMatch = line.match(/^(\s*)(`{3,})([^`]*)$/);
    if (fenceMatch) {
      const baseIndent = fenceMatch[1].length;
      const fence = fenceMatch[2];
      const lang = fenceMatch[3].trim();
      const codeLines: string[] = [];
      i++;
      while (i < lines.length) {
        const closeMatch = lines[i].match(/^\s*(`{3,})\s*$/);
        if (closeMatch && closeMatch[1].length >= fence.length) {
          i++;
          break;
        }
        const rawLine = lines[i];
        if (baseIndent > 0 && rawLine.startsWith(' '.repeat(baseIndent))) {
          codeLines.push(rawLine.slice(baseIndent));
        } else {
          codeLines.push(rawLine);
        }
        i++;
      }
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }

    // ATX Heading
    const headingMatch = line.match(/^(#{1,6})\s+(.+?)\s*$/);
    if (headingMatch) {
      const level = headingMatch[1].length as 1 | 2 | 3 | 4 | 5 | 6;
      const rawText = headingMatch[2];
      const cleanText = stripInlineMarkdown(rawText);
      blocks.push({
        type: 'heading',
        level,
        text: cleanText,
        id: uniqueSlug(rawText),
        tokens: parseInline(rawText),
      });
      i++;
      continue;
    }

    // Blockquote
    if (line.trimStart().startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trimStart().startsWith('>')) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ''));
        i++;
      }
      blocks.push({ type: 'blockquote', blocks: parseMarkdown(quoteLines.join('\n')) });
      continue;
    }

    // GFM Table
    if (line.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(line).map((cell) => parseInline(cell));
      const aligns = parseTableAligns(lines[i + 1]);
      i += 2;
      const rows: InlineToken[][][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        rows.push(splitTableRow(lines[i]).map((cell) => parseInline(cell)));
        i++;
      }
      blocks.push({ type: 'table', headers, aligns, rows });
      continue;
    }

    // List (with single-level nesting)
    const firstList = isListLine(line);
    if (firstList) {
      const ordered = firstList.ordered;
      const baseIndent = firstList.indent;
      const items: ListItem[] = [];

      while (i < lines.length) {
        const parsed = isListLine(lines[i]);
        if (!parsed) break;
        if (parsed.indent > baseIndent && items.length > 0) {
          const parent = items[items.length - 1];
          if (!parent.subItems) parent.subItems = [];
          parent.subItems.push({
            children: parseInline(parsed.content),
            checked: parsed.checked,
          });
          i++;
          continue;
        }
        if (parsed.ordered !== ordered) break;
        items.push({
          children: parseInline(parsed.content),
          checked: parsed.checked,
        });
        i++;
      }
      blocks.push({ type: 'list', ordered, items });
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].match(/^\s*`{3,}/) &&
      !lines[i].match(/^#{1,6}\s+/) &&
      !lines[i].trimStart().startsWith('>') &&
      !/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(lines[i]) &&
      !isListLine(lines[i]) &&
      !(lines[i].includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: 'paragraph', tokens: parseInline(paraLines.join(' ')) });
    }
  }

  return blocks;
}

export function extractToc(blocks: BlockNode[]): TocHeading[] {
  const toc: TocHeading[] = [];
  for (const block of blocks) {
    if (block.type === 'heading' && (block.level === 2 || block.level === 3)) {
      toc.push({ id: block.id, level: block.level, text: block.text });
    }
  }
  return toc;
}

export function extractLabsFromChapters(
  chapters: Array<{ id: string; title: string; markdown: string }>
): LabEntry[] {
  const labs: LabEntry[] = [];
  for (const chapter of chapters) {
    const blocks = parseMarkdown(chapter.markdown);
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (b.type === 'heading' && b.level === 3 && /^Lab\s+\d+\.\d+/i.test(b.text)) {
        let summary = '';
        const next = blocks[i + 1];
        if (next && next.type === 'list' && next.items.length > 0) {
          const objItem = next.items.find((it) =>
            it.children.map((t) => ('value' in t ? t.value : '')).join('').toLowerCase().includes('objective')
          ) ?? next.items[0];
          summary = objItem.children
            .map((t) => {
              if (t.type === 'text' || t.type === 'code') return t.value;
              if ('children' in t) {
                return t.children.map((c) => ('value' in c ? c.value : '')).join('');
              }
              return '';
            })
            .join('')
            .replace(/^(Your Mission|Objective|Environment|Steps):\s*/i, '')
            .trim();
        }
        labs.push({
          id: `${chapter.id}::${b.id}`,
          chapterId: chapter.id,
          chapterTitle: chapter.title,
          title: b.text,
          headingId: b.id,
          summary,
        });
      }
    }
  }
  return labs;
}

export function countWords(markdown: string): number {
  const stripped = markdown
    .replace(/`{3,}[\s\S]*?`{3,}/g, ' ')
    .replace(/[#>*_`|~\[\]()-]/g, ' ');
  return stripped.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingMinutes(markdown: string): number {
  return Math.max(1, Math.ceil(countWords(markdown) / 210));
}

export function searchDocuments(docs: SearchDocument[], query: string, limit = 18): SearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: SearchResult[] = [];
  for (const doc of docs) {
    let score = 0;
    const titleLower = doc.title.toLowerCase();
    if (titleLower.includes(q)) score += 30;
    if (doc.shortTitle.toLowerCase().includes(q)) score += 20;

    const lines = doc.markdown.replace(/\r\n/g, '\n').split('\n');
    let currentHeadingText = doc.title;
    let currentHeadingId: string | undefined;
    const usedSlugs = new Map<string, number>();

    let bestMatchLine = '';
    let bestHeadingText: string | undefined;
    let bestHeadingId: string | undefined;
    let bestLineScore = 0;
    let occurrences = 0;

    let activeFenceLen: number | null = null;

    for (const line of lines) {
      // Track fenced code blocks so "# comments" or template headings inside fences
      // never corrupt heading anchors or usedSlugs.
      if (activeFenceLen === null) {
        const openFence = line.match(/^\s*(`{3,})([^`]*)$/);
        if (openFence) {
          activeFenceLen = openFence[1].length;
          continue;
        }
      } else {
        const closeFence = line.match(/^\s*(`{3,})\s*$/);
        if (closeFence && closeFence[1].length >= activeFenceLen) {
          activeFenceLen = null;
          continue;
        }
      }

      const hMatch = activeFenceLen === null ? line.match(/^(#{1,3})\s+(.+?)\s*$/) : null;
      if (hMatch) {
        const clean = stripInlineMarkdown(hMatch[2]);
        const base = slugifyHeading(hMatch[2]);
        const c = usedSlugs.get(base) ?? 0;
        usedSlugs.set(base, c + 1);
        currentHeadingId = c === 0 ? base : `${base}-${c + 1}`;
        currentHeadingText = clean;
      }

      const lower = line.toLowerCase();
      if (lower.includes(q)) {
        occurrences++;
        const isHeading = Boolean(hMatch);
        const lineScore = isHeading ? 12 : 4;
        if (lineScore > bestLineScore) {
          bestLineScore = lineScore;
          bestMatchLine = line;
          bestHeadingText = currentHeadingText;
          bestHeadingId = currentHeadingId;
        }
      }
    }

    if (occurrences > 0 || score > 0) {
      score += Math.min(occurrences * 2, 24) + bestLineScore;
      let snippet = bestMatchLine.replace(/^#+\s+/, '').replace(/[`*_]/g, '').trim();
      if (snippet.length > 120) {
        const idx = snippet.toLowerCase().indexOf(q);
        const start = Math.max(0, idx - 36);
        snippet = `${start > 0 ? '…' : ''}${snippet.slice(start, start + 120).trim()}${start + 120 < snippet.length ? '…' : ''}`;
      }
      if (!snippet) snippet = `Matches in ${doc.title}`;

      results.push({
        chapterId: doc.id,
        chapterTitle: doc.title,
        shortTitle: doc.shortTitle,
        headingId: bestHeadingId,
        headingText: bestHeadingText,
        snippet,
        score,
      });
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, limit);
}
