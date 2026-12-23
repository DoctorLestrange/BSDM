import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CornerDownLeft, FileCode2, FlaskConical, Search, X } from 'lucide-react';
import type { BookChapterMeta } from '../data/book';
import { searchDocuments, type LabEntry } from '../lib/markdown';

interface QuickJumpModalProps {
  open: boolean;
  chapters: BookChapterMeta[];
  labs: LabEntry[];
  onClose: () => void;
  onSelectChapter: (chapterId: string, headingId?: string) => void;
}

type FilterScope = 'all' | 'files' | 'labs';

interface JumpItem {
  key: string;
  kind: 'file' | 'lab' | 'match';
  chapterId: string;
  headingId?: string;
  title: string;
  subtitle: string;
  badge: string;
}

export function QuickJumpModal({
  open,
  chapters,
  labs,
  onClose,
  onSelectChapter,
}: QuickJumpModalProps) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<FilterScope>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLLIElement | null>>([]);

  useEffect(() => {
    if (open) {
      setQuery('');
      setScope('all');
      setActiveIndex(0);
      const t = setTimeout(() => inputRef.current?.focus(), 20);
      return () => clearTimeout(t);
    }
  }, [open]);

  const items = useMemo<JumpItem[]>(() => {
    const q = query.trim().toLowerCase();

    if (!q) {
      const fileItems: JumpItem[] = chapters.map((ch) => ({
        key: `file-${ch.id}`,
        kind: 'file',
        chapterId: ch.id,
        title: ch.title,
        subtitle: ch.filename,
        badge: ch.numberLabel,
      }));
      const labItems: JumpItem[] = labs.slice(0, 12).map((lab) => ({
        key: `lab-${lab.id}`,
        kind: 'lab',
        chapterId: lab.chapterId,
        headingId: lab.headingId,
        title: lab.title,
        subtitle: lab.chapterTitle,
        badge: 'Lab',
      }));
      if (scope === 'files') return fileItems;
      if (scope === 'labs') return labs.map((lab) => ({
        key: `lab-${lab.id}`,
        kind: 'lab',
        chapterId: lab.chapterId,
        headingId: lab.headingId,
        title: lab.title,
        subtitle: lab.chapterTitle,
        badge: 'Lab',
      }));
      return [...fileItems, ...labItems];
    }

    const result: JumpItem[] = [];

    if (scope !== 'labs') {
      const directFiles = chapters.filter(
        (ch) =>
          ch.title.toLowerCase().includes(q) ||
          ch.filename.toLowerCase().includes(q) ||
          ch.owaspTags.some((tag) => tag.toLowerCase().includes(q)) ||
          ch.description.toLowerCase().includes(q)
      );
      for (const ch of directFiles) {
        result.push({
          key: `file-${ch.id}`,
          kind: 'file',
          chapterId: ch.id,
          title: ch.title,
          subtitle: ch.filename,
          badge: ch.numberLabel,
        });
      }

      const fullText = searchDocuments(
        chapters.map((c) => ({
          id: c.id,
          title: c.title,
          shortTitle: c.shortTitle,
          markdown: c.markdown,
        })),
        query
      );
      for (const match of fullText.slice(0, 10)) {
        if (directFiles.some((f) => f.id === match.chapterId) && !match.headingId) continue;
        result.push({
          key: `match-${match.chapterId}-${match.headingId ?? 'top'}`,
          kind: 'match',
          chapterId: match.chapterId,
          headingId: match.headingId,
          title: match.headingText || match.shortTitle,
          subtitle: match.snippet,
          badge: match.shortTitle,
        });
      }
    }

    if (scope !== 'files') {
      for (const lab of labs) {
        if (
          lab.title.toLowerCase().includes(q) ||
          lab.summary.toLowerCase().includes(q) ||
          lab.chapterTitle.toLowerCase().includes(q)
        ) {
          result.push({
            key: `lab-${lab.id}`,
            kind: 'lab',
            chapterId: lab.chapterId,
            headingId: lab.headingId,
            title: lab.title,
            subtitle: lab.chapterTitle,
            badge: 'Lab',
          });
        }
      }
    }

    return result.slice(0, 30);
  }, [chapters, labs, query, scope]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, scope]);

  useEffect(() => {
    if (!open) return;
    itemRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [open, activeIndex, items.length]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === 'Enter' && items[activeIndex]) {
        e.preventDefault();
        const chosen = items[activeIndex];
        onSelectChapter(chosen.chapterId, chosen.headingId);
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, items, activeIndex, onSelectChapter, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Browse Markdown files and labs"
    >
      <div
        className="fixed inset-0 anim-fade-in backdrop-blur-[2px]"
        style={{ backgroundColor: 'var(--bg-backdrop)' }}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className="relative z-10 w-full max-w-2xl rounded-xl border overflow-hidden anim-modal-pop flex flex-col max-h-[75vh]"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-elevated)',
        }}
      >
        {/* Search input */}
        <div
          className="flex items-center gap-3 px-4 py-3.5 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a .md file, payload, OWASP ID, or lab..."
            className="flex-1 bg-transparent text-sm outline-none"
            style={{ color: 'var(--text-primary)' }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="p-1 rounded cursor-pointer btn-ghost"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <kbd
            className="hidden sm:inline-block font-mono text-[11px] px-1.5 py-0.5 rounded border"
            style={{
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-muted)',
              backgroundColor: 'var(--bg-recessed)',
            }}
          >
            Esc
          </kbd>
        </div>

        {/* Scope tabs */}
        <div
          className="flex items-center gap-1.5 px-4 py-2 border-b text-xs"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          {([
            { id: 'all', label: 'All' },
            { id: 'files', label: `Markdown Files (${chapters.length})` },
            { id: 'labs', label: `Labs (${labs.length})` },
          ] as Array<{ id: FilterScope; label: string }>).map((tab) => {
            const active = scope === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setScope(tab.id)}
                className="px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--accent)' : 'var(--text-muted)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto thin-scroll p-2">
          {items.length === 0 ? (
            <p className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No files, headings, or labs match &ldquo;{query}&rdquo;.
            </p>
          ) : (
            <ul role="listbox" aria-label="Matching handbook entries" className="space-y-0.5">
              {items.map((item, idx) => {
                const selected = idx === activeIndex;
                return (
                  <li
                    key={item.key}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    role="option"
                    aria-selected={selected}
                  >
                    <button
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        onSelectChapter(item.chapterId, item.headingId);
                        onClose();
                      }}
                      className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-lg cursor-pointer transition-colors"
                      style={{
                        backgroundColor: selected ? 'var(--accent-soft)' : 'transparent',
                      }}
                    >
                      <span
                        className="w-7 h-7 rounded-md flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: selected ? 'var(--accent)' : 'var(--bg-recessed)',
                          color: selected ? 'var(--accent-fg)' : 'var(--text-muted)',
                        }}
                      >
                        {item.kind === 'lab' ? (
                          <FlaskConical className="w-3.5 h-3.5" />
                        ) : (
                          <FileCode2 className="w-3.5 h-3.5" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className="block text-sm font-medium truncate"
                          style={{ color: 'var(--text-primary)' }}
                        >
                          {item.title}
                        </span>
                        <span
                          className="block text-xs truncate font-mono mt-0.5"
                          style={{ color: 'var(--text-muted)' }}
                        >
                          {item.subtitle}
                        </span>
                      </span>
                      <span
                        className="font-mono text-[11px] shrink-0 hidden sm:inline"
                        style={{ color: selected ? 'var(--accent)' : 'var(--text-muted)' }}
                      >
                        {item.badge}
                      </span>
                      {selected && (
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--accent)' }} />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer keyboard hints */}
        <div
          className="px-4 py-2 border-t flex items-center justify-between text-[11px]"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
            color: 'var(--text-muted)',
          }}
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="font-mono px-1 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>↑</kbd>
              <kbd className="font-mono px-1 rounded border" style={{ borderColor: 'var(--border-subtle)' }}>↓</kbd>
              navigate
            </span>
            <span className="inline-flex items-center gap-1">
              <CornerDownLeft className="w-3 h-3" />
              open
            </span>
          </div>
          <span className="font-mono tabular-nums">{items.length} shown</span>
        </div>
      </div>
    </div>
  );
}
