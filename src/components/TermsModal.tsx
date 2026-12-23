import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, FileText, ShieldCheck, X } from 'lucide-react';
import disclaimerMd from '../../DISCLAIMER.md?raw';
import { parseMarkdown } from '../lib/markdown';
import { MarkdownRenderer } from './MarkdownRenderer';
import { SITE } from '../lib/site';

interface TermsModalProps {
  open: boolean;
  hasAccepted: boolean;
  onAccept: () => void;
  onClose: () => void;
}

const KEY_POINTS: Array<{ title: string; body: string }> = [
  {
    title: 'Authorized & legal testing only',
    body: 'Use these techniques only on systems you own, intentionally vulnerable labs, or targets where you hold explicit prior written permission within defined scope.',
  },
  {
    title: 'Provided as-is, no liability',
    body: `This handbook is educational material with no warranty. ${SITE.author} and any contributors are not responsible or liable for misuse, damages, or legal consequences.`,
  },
  {
    title: 'You remain responsible',
    body: 'You are solely responsible for following applicable laws, platform terms, and program rules of engagement before running any test or payload.',
  },
  {
    title: 'Unofficial independent guide',
    body: 'Not affiliated with, sponsored by, or endorsed by PortSwigger Ltd. (Burp Suite) or the OWASP Foundation. Published under the MIT License.',
  },
];

export function TermsModal({ open, hasAccepted, onAccept, onClose }: TermsModalProps) {
  const [tab, setTab] = useState<'summary' | 'full'>('summary');

  const disclaimerBlocks = useMemo(() => parseMarkdown(disclaimerMd), []);

  useEffect(() => {
    if (open) setTab('summary');
  }, [open]);

  useEffect(() => {
    if (!open || !hasAccepted) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, hasAccepted, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="terms-modal-title"
    >
      <div
        className="fixed inset-0 anim-fade-in backdrop-blur-[4px]"
        style={{ backgroundColor: 'var(--bg-backdrop)' }}
        onClick={hasAccepted ? onClose : undefined}
        aria-hidden="true"
      />

      <div
        className="relative z-10 w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl border overflow-hidden anim-modal-pop"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          boxShadow: 'var(--shadow-elevated)',
        }}
      >
        {/* Header */}
        <div
          className="px-6 pt-6 pb-4 border-b flex items-start justify-between gap-4"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div className="min-w-0">
            <div className="inline-flex items-center gap-2 mb-2">
              <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
              <span
                className="font-mono text-[11px] font-medium uppercase tracking-wider"
                style={{ color: 'var(--accent)' }}
              >
                Responsible Use & Notice
              </span>
            </div>
            <h2
              id="terms-modal-title"
              className="font-display text-2xl font-semibold tracking-tight headline-balance"
              style={{ color: 'var(--text-primary)' }}
            >
              {hasAccepted ? 'Disclaimer & Terms of Use' : `Welcome to ${SITE.fullName}`}
            </h2>
            <p className="mt-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
              {hasAccepted
                ? 'Reference copy of the responsible-use notice, liability disclaimer, and trademark statement.'
                : 'Please read this brief responsible-use notice before entering the handbook.'}
            </p>
          </div>

          {hasAccepted && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close terms and disclaimer"
              className="p-1.5 rounded-md cursor-pointer focus-accent btn-ghost border border-transparent shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Summary / Full Terms switcher */}
        <div
          className="px-6 py-2.5 border-b flex items-center gap-1.5"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          <button
            type="button"
            onClick={() => setTab('summary')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors focus-accent"
            style={{
              backgroundColor: tab === 'summary' ? 'var(--accent-soft)' : 'transparent',
              color: tab === 'summary' ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Summary</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('full')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md cursor-pointer transition-colors focus-accent"
            style={{
              backgroundColor: tab === 'full' ? 'var(--accent-soft)' : 'transparent',
              color: tab === 'full' ? 'var(--accent)' : 'var(--text-muted)',
            }}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Full Terms & Disclaimer</span>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto thin-scroll px-6 py-5">
          {tab === 'summary' ? (
            <div key="summary" className="space-y-4 anim-content-swap">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {KEY_POINTS.map((point) => (
                  <div
                    key={point.title}
                    className="rounded-lg border p-3.5"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <h3
                      className="font-display text-sm font-semibold mb-1"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {point.title}
                    </h3>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {point.body}
                    </p>
                  </div>
                ))}
              </div>

              <p
                className="text-xs leading-relaxed pt-1"
                style={{ color: 'var(--text-muted)' }}
              >
                By proceeding to read or download this handbook, you acknowledge and unconditionally accept the{' '}
                <button
                  type="button"
                  onClick={() => setTab('full')}
                  className="underline underline-offset-4 cursor-pointer focus-accent rounded"
                  style={{ color: 'var(--accent)' }}
                >
                  Terms of Use & Disclaimer
                </button>
                . This notice is stored locally in your browser so you are only greeted once.
              </p>
            </div>
          ) : (
            <div
              key="full"
              className="anim-content-swap text-sm [&_h1]:text-xl [&_h1]:mb-3 [&_h2]:text-base [&_h2]:mt-6 [&_h2]:mb-2 [&_h2]:pb-1.5 [&_p]:text-[0.875rem] [&_p]:leading-relaxed [&_p]:mb-3 [&_ul]:text-[0.875rem] [&_ul]:leading-relaxed [&_ul]:my-2"
            >
              <MarkdownRenderer blocks={disclaimerBlocks} />
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="px-6 py-4 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-canvas)',
          }}
        >
          <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
            MIT License · By{' '}
            <a
              href={SITE.githubProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 focus-accent rounded"
              style={{ color: 'var(--text-secondary)' }}
            >
              {SITE.author}
            </a>
          </span>

          {hasAccepted ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md btn-accent cursor-pointer focus-accent whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Close</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onAccept}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold rounded-md btn-accent cursor-pointer focus-accent whitespace-nowrap shrink-0 group"
            >
              <span>I Understand & Accept</span>
              <ArrowRight className="w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
