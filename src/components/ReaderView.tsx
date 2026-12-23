import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  FileText,
  Menu,
  Palette,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import type { BookChapterMeta } from '../data/book';
import {
  extractToc,
  parseMarkdown,
  searchDocuments,
} from '../lib/markdown';
import {
  computeCompletionPercent,
  THEMES,
  type ThemeId,
} from '../lib/progress';
import { downloadMarkdownFile } from '../utils/download';
import { copyToClipboard } from '../utils/clipboard';
import { MarkdownRenderer } from './MarkdownRenderer';

interface ReaderViewProps {
  chapters: BookChapterMeta[];
  activeChapter: BookChapterMeta;
  pendingHeadingId: string | null;
  onClearPendingHeading: () => void;
  completedChapters: string[];
  bookmarkedChapters: string[];
  theme: ThemeId;
  showProgressBar: boolean;
  onCycleTheme: () => void;
  onOpenSettings: () => void;
  onOpenQuickJump: () => void;
  onSelectChapter: (chapterId: string, headingId?: string) => void;
  onToggleComplete: (chapterId: string) => void;
  onToggleBookmark: (chapterId: string) => void;
}

const CHAPTER_GROUPS: Array<{ id: string; label: string; chapterIds: string[] }> = [
  {
    id: 'foundations',
    label: 'Foundations',
    chapterIds: ['preface', 'module-01', 'module-02', 'module-03'],
  },
  {
    id: 'core',
    label: 'Core Testing',
    chapterIds: ['module-04', 'module-05', 'module-06', 'module-07'],
  },
  {
    id: 'protocols',
    label: 'Protocols & Identity',
    chapterIds: ['module-08', 'module-11', 'module-12', 'module-13', 'module-14'],
  },
  {
    id: 'stacks',
    label: 'Stacks, Browser & Cloud',
    chapterIds: ['module-15', 'module-16', 'module-17', 'module-18'],
  },
  {
    id: 'tooling',
    label: 'Tooling & Bounty Launch',
    chapterIds: ['module-09', 'module-10', 'module-19', 'module-20', 'module-21'],
  },
  {
    id: 'reference',
    label: 'Reference & Library',
    chapterIds: ['module-22', 'appendix'],
  },
];

export function ReaderView({
  chapters,
  activeChapter,
  pendingHeadingId,
  onClearPendingHeading,
  completedChapters,
  bookmarkedChapters,
  theme,
  showProgressBar,
  onCycleTheme,
  onOpenSettings,
  onOpenQuickJump,
  onSelectChapter,
  onToggleComplete,
  onToggleBookmark,
}: ReaderViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);
  const [viewMode, setViewMode] = useState<'rendered' | 'markdown'>('rendered');
  const [copiedSource, setCopiedSource] = useState<'idle' | 'copied' | 'failed'>('idle');
  const copyTimerRef = useRef<number | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeHeadingId, setActiveHeadingId] = useState<string>('');
  const [readProgress, setReadProgress] = useState(0);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const blocks = useMemo(
    () => parseMarkdown(activeChapter.markdown),
    [activeChapter.markdown]
  );

  const toc = useMemo(() => extractToc(blocks), [blocks]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return searchDocuments(
      chapters.map((c) => ({
        id: c.id,
        title: c.title,
        shortTitle: c.shortTitle,
        markdown: c.markdown,
      })),
      searchQuery
    );
  }, [chapters, searchQuery]);

  const activeIndex = chapters.findIndex((c) => c.id === activeChapter.id);
  const prevChapter = activeIndex > 0 ? chapters[activeIndex - 1] : null;
  const nextChapter = activeIndex >= 0 && activeIndex < chapters.length - 1 ? chapters[activeIndex + 1] : null;
  const isCompleted = completedChapters.includes(activeChapter.id);
  const isBookmarked = bookmarkedChapters.includes(activeChapter.id);
  const completionPct = computeCompletionPercent(completedChapters, chapters.length);
  const themeLabel = THEMES.find((t) => t.id === theme)?.label ?? 'Theme';

  // Ensure the group containing the active chapter stays expanded
  useEffect(() => {
    const owner = CHAPTER_GROUPS.find((g) => g.chapterIds.includes(activeChapter.id));
    if (owner) {
      setCollapsedGroups((prev) => (prev[owner.id] ? { ...prev, [owner.id]: false } : prev));
    }
  }, [activeChapter.id]);

  // Clear copy feedback timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Keyboard chapter paging with [ and ] or Alt+ArrowLeft / Alt+ArrowRight
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || target?.isContentEditable) return;
      if (document.querySelector('[role="dialog"]')) return;
      if (e.metaKey || e.ctrlKey) return;

      if ((e.key === '[' || (e.altKey && e.key === 'ArrowLeft')) && prevChapter) {
        e.preventDefault();
        onSelectChapter(prevChapter.id);
      } else if ((e.key === ']' || (e.altKey && e.key === 'ArrowRight')) && nextChapter) {
        e.preventDefault();
        onSelectChapter(nextChapter.id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prevChapter, nextChapter, onSelectChapter]);

  // Scroll to target heading when navigating from search or labs
  useEffect(() => {
    if (pendingHeadingId) {
      setViewMode('rendered');
      const timer = setTimeout(() => {
        const el = document.getElementById(pendingHeadingId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          setActiveHeadingId(pendingHeadingId);
        }
        onClearPendingHeading();
      }, 60);
      return () => clearTimeout(timer);
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      setActiveHeadingId(toc[0]?.id ?? '');
    }
  }, [activeChapter.id, pendingHeadingId, onClearPendingHeading]);

  // Track reading scroll progress and active heading
  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setReadProgress(pct);

      if (viewMode !== 'rendered') return;
      let current = toc[0]?.id ?? '';
      for (const h of toc) {
        const el = document.getElementById(h.id);
        if (el && el.getBoundingClientRect().top <= 130) {
          current = h.id;
        }
      }
      if (current) setActiveHeadingId(current);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, [toc, viewMode]);

  const handleJumpToHeading = (id: string) => {
    if (viewMode !== 'rendered') {
      setViewMode('rendered');
      setTimeout(() => {
        const el = document.getElementById(id);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    setActiveHeadingId(id);
  };

  const handleCopyMarkdown = async () => {
    const ok = await copyToClipboard(activeChapter.markdown);
    setCopiedSource(ok ? 'copied' : 'failed');
    if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedSource('idle'), 1800);
  };

  const chapterById = useMemo(() => {
    const map = new Map<string, BookChapterMeta>();
    for (const c of chapters) map.set(c.id, c);
    return map;
  }, [chapters]);

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const renderChapterButton = (ch: BookChapterMeta, onPicked?: () => void) => {
    const active = ch.id === activeChapter.id;
    const done = completedChapters.includes(ch.id);
    const saved = bookmarkedChapters.includes(ch.id);
    return (
      <button
        key={ch.id}
        type="button"
        onClick={() => {
          onSelectChapter(ch.id);
          onPicked?.();
        }}
        className="w-full text-left px-2.5 py-1.5 rounded-md transition-colors flex items-center gap-2 text-[13px] cursor-pointer focus-accent"
        style={{
          backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
          color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
          fontWeight: active ? 600 : 400,
        }}
      >
        <span
          className="font-mono text-[11px] tabular-nums w-5 shrink-0"
          style={{ color: active ? 'var(--accent)' : 'var(--text-muted)' }}
        >
          {ch.numberLabel}
        </span>
        <span className="min-w-0 flex-1 truncate">{ch.shortTitle}</span>
        {saved && (
          <Bookmark
            aria-label="Bookmarked"
            className="w-3 h-3 shrink-0 fill-current"
            style={{ color: 'var(--accent-alt)' }}
          />
        )}
        {done && (
          <Check
            aria-label="Completed"
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: 'var(--success)' }}
          />
        )}
      </button>
    );
  };

  const renderSidebarContent = (onPicked?: () => void) => {
    const savedChapters = chapters.filter((c) => bookmarkedChapters.includes(c.id));

    return (
      <div className="flex flex-col h-full">
        {/* Search box */}
        <div className="relative mb-4">
          <label htmlFor="book-search" className="sr-only">
            Search handbook
          </label>
          <Search
            className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--text-muted)' }}
          />
          <input
            id="book-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter chapters, payloads..."
            className="w-full pl-8 pr-8 py-2 text-xs border rounded-md focus-accent transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
              style={{ color: 'var(--text-muted)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Progress readout + saved filter */}
        {!searchQuery.trim() && (
          <div className="mb-4 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between text-xs mb-2" style={{ color: 'var(--text-muted)' }}>
              <span className="font-mono tabular-nums">
                {completedChapters.length}/{chapters.length} ({completionPct}%)
              </span>
              <button
                type="button"
                onClick={() => setOnlyBookmarked((v) => !v)}
                className="font-medium transition-colors cursor-pointer focus-accent rounded"
                style={{ color: onlyBookmarked ? 'var(--accent)' : 'var(--text-secondary)' }}
              >
                {onlyBookmarked ? 'Show all' : `Saved (${bookmarkedChapters.length})`}
              </button>
            </div>
            <div
              className="h-1 w-full rounded-full overflow-hidden"
              style={{ backgroundColor: 'var(--border-subtle)' }}
            >
              <div
                className="h-full transition-transform duration-300 origin-left"
                style={{
                  backgroundColor: 'var(--accent)',
                  transform: `scaleX(${completionPct / 100})`,
                }}
              />
            </div>
          </div>
        )}

        {/* Search results or collapsible grouped .md tree */}
        <div className="flex-1 overflow-y-auto thin-scroll pr-1">
          {searchQuery.trim() ? (
            searchResults.length === 0 ? (
              <p className="py-6 text-xs" style={{ color: 'var(--text-muted)' }}>
                No matches found for &ldquo;{searchQuery}&rdquo;.
              </p>
            ) : (
              <div className="space-y-2 anim-content-swap">
                <p className="text-xs pb-1 font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
                  {searchResults.length} matching {searchResults.length === 1 ? 'chapter' : 'chapters'}
                </p>
                {searchResults.map((res) => (
                  <button
                    key={`${res.chapterId}-${res.headingId ?? 'top'}`}
                    type="button"
                    onClick={() => {
                      onSelectChapter(res.chapterId, res.headingId);
                      onPicked?.();
                    }}
                    className="w-full text-left p-2.5 rounded-md border transition-colors cursor-pointer focus-accent btn-ghost"
                  >
                    <span className="block text-xs font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                      {res.shortTitle}
                    </span>
                    {res.headingText && (
                      <span className="block text-[11px] truncate mt-0.5" style={{ color: 'var(--accent)' }}>
                        {res.headingText}
                      </span>
                    )}
                    <span className="block text-[11px] line-clamp-2 mt-1" style={{ color: 'var(--text-muted)' }}>
                      {res.snippet}
                    </span>
                  </button>
                ))}
              </div>
            )
          ) : onlyBookmarked ? (
            savedChapters.length === 0 ? (
              <p className="py-6 text-xs" style={{ color: 'var(--text-muted)' }}>
                No saved chapters yet. Click Save on any chapter to bookmark it here.
              </p>
            ) : (
              <nav aria-label="Bookmarked chapters" className="space-y-0.5">
                {savedChapters.map((ch) => renderChapterButton(ch, onPicked))}
              </nav>
            )
          ) : (
            <nav aria-label="Book chapters" className="space-y-4">
              {CHAPTER_GROUPS.map((group) => {
                const isCollapsed = !!collapsedGroups[group.id];
                const groupChapters = group.chapterIds
                  .map((id) => chapterById.get(id))
                  .filter((c): c is BookChapterMeta => Boolean(c));
                const doneInGroup = groupChapters.filter((c) => completedChapters.includes(c.id)).length;

                return (
                  <div key={group.id}>
                    <button
                      type="button"
                      onClick={() => toggleGroup(group.id)}
                      aria-expanded={!isCollapsed}
                      className="w-full flex items-center justify-between px-1.5 py-1 text-[11px] font-semibold uppercase tracking-wider cursor-pointer focus-accent rounded transition-colors"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {isCollapsed ? (
                          <ChevronRight className="w-3 h-3" />
                        ) : (
                          <ChevronDown className="w-3 h-3" />
                        )}
                        <span>{group.label}</span>
                      </span>
                      <span className="font-mono text-[10px] tabular-nums opacity-75">
                        {doneInGroup}/{groupChapters.length}
                      </span>
                    </button>
                    {!isCollapsed && (
                      <div className="mt-1 space-y-0.5">
                        {groupChapters.map((ch) => renderChapterButton(ch, onPicked))}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="relative anim-fade-in">
      {/* Hairline reading progress indicator */}
      {showProgressBar && (
        <div
          aria-hidden="true"
          className="fixed top-14 left-0 right-0 h-[2px] z-30 bg-transparent pointer-events-none"
        >
          <div
            className="h-full origin-left transition-transform duration-100"
            style={{
              backgroundColor: 'var(--accent)',
              transform: `scaleX(${readProgress / 100})`,
            }}
          />
        </div>
      )}

      {/* Mobile slide-over drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 anim-fade-in backdrop-blur-[2px]"
            style={{ backgroundColor: 'var(--bg-backdrop)' }}
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="relative w-80 max-w-[85vw] border-r h-full p-4 flex flex-col anim-drawer-left"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-elevated)',
            }}
          >
            <div className="flex items-center justify-between mb-4">
              <span className="font-display text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Contents & Search
              </span>
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(false)}
                aria-label="Close chapters drawer"
                className="p-1.5 rounded-md cursor-pointer btn-ghost"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              {renderSidebarContent(() => setMobileDrawerOpen(false))}
            </div>
          </aside>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-[268px_minmax(0,1fr)] xl:grid-cols-[268px_minmax(0,1fr)_224px] gap-8 lg:gap-12">
        {/* Left Sidebar (Desktop) */}
        <aside
          className="hidden lg:block sticky top-14 h-[calc(100vh-3.5rem)] py-8 pr-4 border-r"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {renderSidebarContent()}
        </aside>

        {/* Center Reading Column */}
        <main className="min-w-0 py-8 sm:py-10">
          {/* Chapter utility toolbar */}
          <div
            className="mb-8 pb-4 border-b flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open chapters menu"
                className="lg:hidden inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md btn-ghost cursor-pointer whitespace-nowrap shrink-0 focus-accent"
              >
                <Menu className="w-3.5 h-3.5" />
                <span>Contents</span>
              </button>

              {/* Rendered vs raw Markdown toggle */}
              <div
                role="tablist"
                aria-label="Chapter view format"
                className="inline-flex items-center gap-0.5 p-0.5 rounded-md border"
                style={{
                  backgroundColor: 'var(--bg-recessed)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'rendered'}
                  onClick={() => setViewMode('rendered')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-all whitespace-nowrap shrink-0 cursor-pointer focus-accent"
                  style={{
                    backgroundColor: viewMode === 'rendered' ? 'var(--bg-surface)' : 'transparent',
                    color: viewMode === 'rendered' ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: viewMode === 'rendered' ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  <FileText className="w-3 h-3" />
                  <span>Reader</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={viewMode === 'markdown'}
                  onClick={() => setViewMode('markdown')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-all whitespace-nowrap shrink-0 cursor-pointer focus-accent"
                  style={{
                    backgroundColor: viewMode === 'markdown' ? 'var(--bg-surface)' : 'transparent',
                    color: viewMode === 'markdown' ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: viewMode === 'markdown' ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  <Code2 className="w-3 h-3" />
                  <span>Markdown</span>
                </button>
              </div>

              <button
                type="button"
                onClick={onOpenQuickJump}
                aria-label="Quick jump to any Markdown file or lab"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md btn-ghost cursor-pointer whitespace-nowrap shrink-0 focus-accent"
              >
                <Search className="w-3 h-3" />
                <span className="font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  ⌘K
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => onToggleBookmark(activeChapter.id)}
                aria-pressed={isBookmarked}
                aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark chapter'}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-accent"
                style={{
                  backgroundColor: isBookmarked ? 'var(--accent-soft)' : 'transparent',
                  borderColor: isBookmarked ? 'var(--accent-border)' : 'var(--border-subtle)',
                  color: isBookmarked ? 'var(--accent-alt)' : 'var(--text-secondary)',
                }}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-current anim-check-pop' : ''}`} />
                <span>{isBookmarked ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleComplete(activeChapter.id)}
                aria-pressed={isCompleted}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-accent"
                style={{
                  backgroundColor: isCompleted ? 'var(--success-soft)' : 'transparent',
                  borderColor: isCompleted ? 'var(--success-border)' : 'var(--border-subtle)',
                  color: isCompleted ? 'var(--success)' : 'var(--text-secondary)',
                }}
              >
                <Check className={`w-3.5 h-3.5 ${isCompleted ? 'anim-check-pop' : ''}`} />
                <span>{isCompleted ? 'Completed' : 'Mark complete'}</span>
              </button>

              <button
                type="button"
                onClick={() => downloadMarkdownFile(activeChapter.filename, activeChapter.markdown)}
                aria-label={`Download ${activeChapter.filename}`}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border btn-ghost whitespace-nowrap shrink-0 cursor-pointer focus-accent"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">.md</span>
              </button>

              <button
                type="button"
                onClick={onCycleTheme}
                title={`Theme: ${themeLabel} (click to cycle)`}
                aria-label={`Switch theme (currently ${themeLabel})`}
                className="inline-flex items-center justify-center p-1.5 rounded-md border btn-ghost cursor-pointer focus-accent"
              >
                <Palette className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                aria-label="Open appearance and reading settings"
                className="inline-flex items-center justify-center p-1.5 rounded-md border btn-ghost cursor-pointer focus-accent"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Animated chapter & viewMode container */}
          <div key={`${activeChapter.id}-${viewMode}`} className="anim-content-swap">
            {/* Unboxed chapter metadata line */}
            <p
              className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs mb-4"
              style={{ color: 'var(--text-muted)' }}
            >
              <span className="font-mono whitespace-nowrap" style={{ color: 'var(--accent)' }}>
                {activeChapter.numberLabel === 'A'
                  ? 'Appendix'
                  : activeChapter.numberLabel === '00'
                  ? 'Preface'
                  : `Module ${activeChapter.numberLabel}`}
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">{activeChapter.level}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums whitespace-nowrap">{activeChapter.readMinutes} min read</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono break-all min-w-0">{activeChapter.filename}</span>
            </p>

            {/* Main Content: Rendered Book OR Raw Markdown Source */}
            {viewMode === 'rendered' ? (
              <MarkdownRenderer
                blocks={blocks}
                onCopyHeadingLink={handleJumpToHeading}
              />
            ) : (
              <section aria-label="Raw Markdown source">
                <div
                  className="rounded-lg border overflow-hidden"
                  style={{
                    backgroundColor: 'var(--bg-code)',
                    borderColor: 'var(--border-subtle)',
                    boxShadow: 'var(--shadow-card)',
                  }}
                >
                  <div
                    className="flex items-center justify-between gap-3 px-4 py-2.5 border-b"
                    style={{
                      backgroundColor: 'var(--bg-code-header)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <span className="font-mono text-xs truncate min-w-0" style={{ color: 'var(--text-secondary)' }}>
                      book/{activeChapter.filename}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyMarkdown}
                      className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-accent rounded"
                      style={{
                        color:
                          copiedSource === 'copied'
                            ? 'var(--success)'
                            : copiedSource === 'failed'
                            ? 'var(--accent-alt)'
                            : 'var(--accent)',
                      }}
                    >
                      {copiedSource === 'copied' ? (
                        <>
                          <Check className="w-3.5 h-3.5 anim-check-pop" />
                          <span>Copied Markdown</span>
                        </>
                      ) : copiedSource === 'failed' ? (
                        <span>Copy failed</span>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy full chapter</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre
                    className="p-5 overflow-x-auto thin-scroll font-mono code-block-text leading-relaxed whitespace-pre"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    <code>{activeChapter.markdown}</code>
                  </pre>
                </div>
              </section>
            )}
          </div>

          {/* Previous / Next Chapter navigation */}
          <nav
            aria-label="Chapter pagination"
            className="mt-14 pt-8 border-t flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4"
            style={{ borderColor: 'var(--border-subtle)' }}
          >
            {prevChapter ? (
              <button
                type="button"
                onClick={() => onSelectChapter(prevChapter.id)}
                className="text-left group flex items-center gap-3 px-4 py-3 rounded-lg border btn-ghost cursor-pointer sm:max-w-[48%] focus-accent"
              >
                <ArrowLeft
                  className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:-translate-x-0.5"
                  style={{ color: 'var(--accent)' }}
                />
                <div className="min-w-0">
                  <span className="block text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                    Previous · [
                  </span>
                  <span
                    className="block font-display text-sm font-semibold truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {prevChapter.shortTitle}
                  </span>
                </div>
              </button>
            ) : (
              <span />
            )}

            {nextChapter && (
              <button
                type="button"
                onClick={() => onSelectChapter(nextChapter.id)}
                className="text-right group flex items-center justify-end gap-3 px-4 py-3 rounded-lg border btn-ghost cursor-pointer sm:max-w-[48%] ml-auto focus-accent"
              >
                <div className="min-w-0">
                  <span className="block text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                    Next · ]
                  </span>
                  <span
                    className="block font-display text-sm font-semibold truncate"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {nextChapter.shortTitle}
                  </span>
                </div>
                <ArrowRight
                  className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
                  style={{ color: 'var(--accent)' }}
                />
              </button>
            )}
          </nav>
        </main>

        {/* Right Outline Column ("On this page") */}
        <aside className="hidden xl:block sticky top-14 h-[calc(100vh-3.5rem)] py-10 pl-4">
          {toc.length > 0 && (
            <div className="h-full flex flex-col">
              <p
                className="font-mono text-[11px] font-semibold uppercase tracking-wider mb-3"
                style={{ color: 'var(--text-muted)' }}
              >
                On this page
              </p>
              <nav
                aria-label="On this page"
                className="flex-1 overflow-y-auto thin-scroll space-y-1.5 pr-1"
              >
                {toc.map((heading) => {
                  const isActive = activeHeadingId === heading.id;
                  return (
                    <button
                      key={heading.id}
                      type="button"
                      onClick={() => handleJumpToHeading(heading.id)}
                      className={`block w-full text-left text-xs leading-snug transition-colors cursor-pointer focus-accent rounded ${
                        heading.level === 3 ? 'pl-3' : ''
                      }`}
                      style={{
                        color: isActive ? 'var(--accent)' : 'var(--text-muted)',
                        fontWeight: isActive ? 600 : 400,
                      }}
                    >
                      {heading.text}
                    </button>
                  );
                })}
              </nav>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
