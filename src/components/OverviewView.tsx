import { useState } from 'react';
import { ArrowRight, Bookmark, Check, Search, SlidersHorizontal } from 'lucide-react';
import type { BookChapterMeta, ChapterLevel } from '../data/book';
import { TOTAL_READ_MINUTES } from '../data/book';
import { computeCompletionPercent, THEMES, type ThemeId } from '../lib/progress';

interface OverviewViewProps {
  chapters: BookChapterMeta[];
  totalLabs: number;
  completedChapters: string[];
  bookmarkedChapters: string[];
  completedLabs: string[];
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  onOpenSettings: () => void;
  onOpenQuickJump: () => void;
  onOpenChapter: (chapterId: string, headingId?: string) => void;
  onOpenLabs: () => void;
}

const LEVELS: Array<'All' | ChapterLevel> = [
  'All',
  'Foundation',
  'Intermediate',
  'Advanced',
  'Reference',
];

const OWASP_2025_MAP: Array<{
  code: string;
  name: string;
  chapterId: string;
  note: string;
}> = [
  { code: 'A01:2025', name: 'Broken Access Control', chapterId: 'module-04', note: 'IDOR, BFLA, CORS, CSRF, and SSRF' },
  { code: 'A02:2025', name: 'Security Misconfiguration', chapterId: 'module-08', note: 'Headers, debug endpoints, exposed metadata' },
  { code: 'A03:2025', name: 'Software Supply Chain Failures', chapterId: 'module-03', note: 'Lockfiles, sourcemaps, SRI, third-party JS' },
  { code: 'A04:2025', name: 'Cryptographic Failures', chapterId: 'module-01', note: 'TLS, cookies, weak secrets, PRNG entropy' },
  { code: 'A05:2025', name: 'Injection', chapterId: 'module-05', note: 'SQLi, NoSQLi, OS command, SSTI, XXE, XSS' },
  { code: 'A06:2025', name: 'Insecure Design', chapterId: 'module-07', note: 'Business logic, workflow skipping, race windows' },
  { code: 'A07:2025', name: 'Authentication Failures', chapterId: 'module-04', note: 'MFA bypass, JWT forgery, OAuth 2.0 flaws' },
  { code: 'A08:2025', name: 'Software or Data Integrity Failures', chapterId: 'module-07', note: 'Deserialization, prototype pollution' },
  { code: 'A09:2025', name: 'Security Logging & Alerting Failures', chapterId: 'module-08', note: 'CRLF log injection, unlogged actions' },
  { code: 'A10:2025', name: 'Mishandling of Exceptional Conditions', chapterId: 'module-08', note: 'Fail-open errors, type confusion, partial commits' },
];

export function OverviewView({
  chapters,
  totalLabs,
  completedChapters,
  bookmarkedChapters,
  completedLabs,
  theme,
  onSelectTheme,
  onOpenSettings,
  onOpenQuickJump,
  onOpenChapter,
  onOpenLabs,
}: OverviewViewProps) {
  const [selectedLevel, setSelectedLevel] = useState<'All' | ChapterLevel>('All');

  const filteredChapters =
    selectedLevel === 'All'
      ? chapters
      : chapters.filter((c) => c.level === selectedLevel);

  const percent = computeCompletionPercent(completedChapters, chapters.length);
  const firstUnread =
    chapters.find((c) => !completedChapters.includes(c.id)) ?? chapters[0];

  return (
    <main className="max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 anim-page-enter">
      {/* Editorial Hero */}
      <section className="pb-12 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex flex-wrap items-center justify-between gap-4 mb-7">
          <p className="text-xs font-medium font-mono" style={{ color: 'var(--text-muted)' }}>
            Non-AI Technical Handbook · OWASP Top 10:2025
          </p>

          <div className="flex flex-wrap items-center gap-2">
            {/* Compact theme swatch selector */}
            <div
              role="group"
              aria-label="Quick theme switcher"
              className="inline-flex items-center gap-1 p-1 rounded-md border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              {THEMES.map((item) => {
                const active = item.id === theme;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={`${item.label} — ${item.subtitle}`}
                    aria-label={`Switch to ${item.label} theme`}
                    aria-pressed={active}
                    onClick={() => onSelectTheme(item.id)}
                    className="w-5 h-5 rounded-sm border transition-transform cursor-pointer focus-accent flex items-center justify-center hover:scale-110"
                    style={{
                      backgroundColor: item.swatch.canvas,
                      borderColor: active ? item.swatch.accent : item.swatch.border,
                      boxShadow: active ? `0 0 0 1px ${item.swatch.accent}` : 'none',
                    }}
                  >
                    <span
                      aria-hidden="true"
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: item.swatch.accent }}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenQuickJump}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md btn-ghost cursor-pointer focus-accent whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Browse files</span>
              <kbd
                className="hidden sm:inline font-mono text-[10px] px-1 rounded border ml-0.5"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
              >
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium border rounded-md btn-ghost cursor-pointer focus-accent whitespace-nowrap shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Customize</span>
            </button>
          </div>
        </div>

        <h1
          className="font-display font-semibold text-4xl sm:text-5xl lg:text-[3.75rem] tracking-[-0.032em] leading-[1.06] max-w-3xl headline-balance"
          style={{ color: 'var(--text-primary)' }}
        >
          Web Security Testing with Burp Suite
        </h1>

        <p
          className="mt-5 reading-prose text-lg sm:text-[1.18rem] max-w-2xl"
          style={{ color: 'var(--text-secondary)' }}
        >
          A structured, beginner-to-advanced guide written in pure Markdown. Master manual HTTP
          analysis, Bambdas, BChecks, HTTP/2 single-packet attacks, advanced bypasses, practical
          labs, and professional bug reporting — without relying on AI assistants inside Burp.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3.5">
          <button
            type="button"
            onClick={() => onOpenChapter(firstUnread.id)}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md btn-accent cursor-pointer whitespace-nowrap shrink-0 focus-accent group"
          >
            <span>{completedChapters.length > 0 ? 'Continue Reading' : 'Start Reading'}</span>
            <ArrowRight className="w-4 h-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          </button>

          <button
            type="button"
            onClick={onOpenLabs}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium border rounded-md btn-ghost cursor-pointer whitespace-nowrap shrink-0 focus-accent"
          >
            <span>Explore {totalLabs} Practical Labs</span>
          </button>
        </div>

        {/* Full-width quiet facts row */}
        <dl
          className="mt-11 pt-8 border-t grid grid-cols-2 sm:grid-cols-3 gap-6"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <dt className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              Markdown Files
            </dt>
            <dd
              className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {chapters.length}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              Reading Time
            </dt>
            <dd
              className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {TOTAL_READ_MINUTES} min
            </dd>
          </div>
          <div>
            <dt className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              Your Progress
            </dt>
            <dd
              className="mt-1 font-display text-2xl sm:text-3xl font-semibold tracking-tight tabular-nums"
              style={{ color: 'var(--text-primary)' }}
            >
              {percent}%
              <span className="block mt-0.5 text-xs font-mono font-normal" style={{ color: 'var(--text-muted)' }}>
                {completedChapters.length}/{chapters.length} modules · {completedLabs.length}/{totalLabs} labs
              </span>
            </dd>
          </div>
        </dl>
      </section>

      {/* Curriculum Table of Contents */}
      <section className="py-12 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2
              className="font-display text-2xl sm:text-3xl font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Curriculum Modules
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              Ordered from foundational HTTP literacy to advanced protocol exploitation and reporting.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter modules by level"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-recessed)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {LEVELS.map((level) => {
              const active = selectedLevel === level;
              return (
                <button
                  key={level}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedLevel(level)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer focus-accent"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: active ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  {level}
                </button>
              );
            })}
          </div>
        </div>

        <div
          key={selectedLevel}
          className="border-t border-b anim-content-swap"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {filteredChapters.map((chapter, idx) => {
            const isCompleted = completedChapters.includes(chapter.id);
            const isBookmarked = bookmarkedChapters.includes(chapter.id);
            return (
              <button
                key={chapter.id}
                type="button"
                onClick={() => onOpenChapter(chapter.id)}
                className="w-full text-left py-5 px-3 -mx-3 rounded-lg transition-colors duration-150 flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-6 cursor-pointer group focus-accent border-t"
                style={{
                  borderColor: idx === 0 ? 'transparent' : 'var(--border-subtle)',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'transparent';
                }}
              >
                <span
                  className="font-mono text-sm tabular-nums shrink-0 w-10 font-medium transition-colors"
                  style={{ color: isCompleted ? 'var(--success)' : 'var(--accent)' }}
                >
                  {chapter.numberLabel}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h3
                      className="font-display text-base font-semibold transition-colors"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {chapter.title}
                    </h3>
                    {isCompleted && (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-medium"
                        style={{ color: 'var(--success)' }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        Done
                      </span>
                    )}
                    {isBookmarked && (
                      <span
                        className="inline-flex items-center gap-1 text-xs font-medium"
                        style={{ color: 'var(--accent-alt)' }}
                      >
                        <Bookmark className="w-3.5 h-3.5 fill-current" />
                        Saved
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                    {chapter.description}
                  </p>
                  <p className="mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                    <span>{chapter.level}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="tabular-nums">{chapter.readMinutes} min read</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{chapter.owaspTags.join(' / ')}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span className="font-mono break-all">{chapter.filename}</span>
                  </p>
                </div>

                <span
                  className="text-xs font-medium whitespace-nowrap shrink-0 self-start sm:self-center inline-flex items-center gap-1 transition-transform duration-150 group-hover:translate-x-0.5"
                  style={{ color: 'var(--accent)' }}
                >
                  Read
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* OWASP Top 10:2025 Direct Mapping */}
      <section className="pt-12">
        <h2
          className="font-display text-2xl sm:text-3xl font-semibold tracking-tight"
          style={{ color: 'var(--text-primary)' }}
        >
          OWASP Top 10:2025 Coverage
        </h2>
        <p className="mt-1 text-sm mb-6" style={{ color: 'var(--text-secondary)' }}>
          Jump directly to the module covering each 2025 risk category, including the updated A01 SSRF merge and new A03 / A10 additions.
        </p>

        <div
          className="grid grid-cols-1 md:grid-cols-2 gap-x-10 border-t"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          {OWASP_2025_MAP.map((item) => (
            <button
              key={item.code}
              type="button"
              onClick={() => onOpenChapter(item.chapterId)}
              className="text-left py-4 border-b px-2.5 -mx-2.5 rounded transition-colors flex items-baseline gap-4 cursor-pointer group focus-accent"
              style={{ borderColor: 'var(--border-subtle)' }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = 'var(--bg-surface-hover)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
              }}
            >
              <span
                className="font-mono text-xs tabular-nums shrink-0 w-20 font-medium"
                style={{ color: 'var(--accent)' }}
              >
                {item.code}
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className="block font-display text-sm font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.name}
                </span>
                <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  {item.note}
                </span>
              </span>
            </button>
          ))}
        </div>
      </section>
    </main>
  );
}
