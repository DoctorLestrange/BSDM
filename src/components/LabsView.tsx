import { useState } from 'react';
import { ArrowRight, Check, SlidersHorizontal } from 'lucide-react';
import type { LabEntry } from '../lib/markdown';
import { computeCompletionPercent } from '../lib/progress';

interface LabsViewProps {
  labs: LabEntry[];
  completedLabs: string[];
  onToggleLab: (labId: string) => void;
  onOpenLabInChapter: (chapterId: string, headingId: string) => void;
  onOpenSettings: () => void;
}

type LabFilter = 'all' | 'remaining' | 'completed';

export function LabsView({
  labs,
  completedLabs,
  onToggleLab,
  onOpenLabInChapter,
  onOpenSettings,
}: LabsViewProps) {
  const [filter, setFilter] = useState<LabFilter>('all');

  const filtered = labs.filter((lab) => {
    const done = completedLabs.includes(lab.id);
    if (filter === 'remaining') return !done;
    if (filter === 'completed') return done;
    return true;
  });

  const doneIds = labs.filter((l) => completedLabs.includes(l.id)).map((l) => l.id);
  const doneCount = doneIds.length;
  const pct = computeCompletionPercent(doneIds, labs.length);

  return (
    <main className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-12 anim-page-enter">
      <div
        className="pb-8 border-b flex flex-col sm:flex-row sm:items-end justify-between gap-5"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <p className="text-xs font-medium mb-2" style={{ color: 'var(--text-muted)' }}>
            Hands-On Curriculum · Authorized Training Targets Only
          </p>
          <h1
            className="font-display text-3xl sm:text-4xl font-semibold tracking-tight headline-balance"
            style={{ color: 'var(--text-primary)' }}
          >
            Practical Labs Directory
          </h1>
          <p className="mt-2 text-sm max-w-xl" style={{ color: 'var(--text-secondary)' }}>
            Every lab extracted directly from the Markdown handbook. Track your completion locally as you practice on PortSwigger Web Security Academy, OWASP Juice Shop, or your own Docker labs.
          </p>
        </div>

        <div className="flex flex-col items-start sm:items-end gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono tabular-nums" style={{ color: 'var(--text-muted)' }}>
              {doneCount}/{labs.length} ({pct}%)
            </span>
            <button
              type="button"
              onClick={onOpenSettings}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border btn-ghost cursor-pointer focus-accent"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>
          </div>
          <div
            role="tablist"
            aria-label="Filter practical labs"
            className="inline-flex items-center gap-1 p-1 rounded-lg border"
            style={{
              backgroundColor: 'var(--bg-recessed)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            {(['all', 'remaining', 'completed'] as LabFilter[]).map((key) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(key)}
                  className="px-3 py-1.5 text-xs font-medium rounded-md capitalize transition-all whitespace-nowrap shrink-0 cursor-pointer focus-accent"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-muted)',
                    boxShadow: active ? 'var(--shadow-card)' : 'none',
                  }}
                >
                  {key}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-16 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {filter === 'completed'
            ? 'No labs marked completed yet. Check off any lab after reproducing it in your safe environment.'
            : 'Every practical lab is complete.'}
        </div>
      ) : (
        <div className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          {filtered.map((lab, idx) => {
            const done = completedLabs.includes(lab.id);
            return (
              <div
                key={lab.id}
                className="py-5 flex flex-col sm:flex-row sm:items-start gap-4 border-t transition-colors"
                style={{ borderColor: idx === 0 ? 'transparent' : 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => onToggleLab(lab.id)}
                  aria-label={done ? `Mark ${lab.title} incomplete` : `Mark ${lab.title} complete`}
                  aria-pressed={done}
                  className="mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-all cursor-pointer focus-accent"
                  style={{
                    backgroundColor: done ? 'var(--accent)' : 'transparent',
                    borderColor: done ? 'var(--accent)' : 'var(--border-strong)',
                    color: 'var(--accent-fg)',
                  }}
                >
                  {done && <Check className="w-3.5 h-3.5 stroke-[2.5] anim-check-pop" />}
                </button>

                <div className="min-w-0 flex-1">
                  <h2
                    className={`font-display text-base font-semibold transition-opacity ${
                      done ? 'line-through opacity-60' : ''
                    }`}
                    style={{ color: done ? 'var(--text-muted)' : 'var(--text-primary)' }}
                  >
                    {lab.title}
                  </h2>
                  {lab.summary && (
                    <p className="mt-1 text-sm max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
                      {lab.summary}
                    </p>
                  )}
                  <p className="mt-1.5 text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
                    {lab.chapterTitle}
                    {done && ' · Completed'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenLabInChapter(lab.chapterId, lab.headingId)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline underline-offset-4 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer focus-accent rounded group"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>Open lab</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
