import { Download, Terminal } from 'lucide-react';
import type { ThemeId } from '../lib/progress';
import { SITE } from '../lib/site';

export type AppView = 'overview' | 'reader' | 'labs' | 'cheatsheets';

interface TopBarProps {
  activeView: AppView;
  theme: ThemeId;
  onNavigate: (view: AppView) => void;
  onDownloadFullBook: () => void;
}

const NAV_ITEMS: Array<{ view: AppView; label: string }> = [
  { view: 'overview', label: 'Overview' },
  { view: 'reader', label: 'Modules' },
  { view: 'labs', label: 'Labs' },
  { view: 'cheatsheets', label: 'Cheatsheets' },
];

export function TopBar({ activeView, theme, onNavigate, onDownloadFullBook }: TopBarProps) {
  const isHacker = theme === 'hacker';

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200"
      style={{
        backgroundColor: 'var(--bg-header)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="max-w-[1440px] mx-auto h-14 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 sm:gap-8">
        <button
          type="button"
          onClick={() => onNavigate('overview')}
          title={SITE.fullName}
          aria-label={SITE.fullName}
          className="inline-flex items-center gap-2 font-display text-[16px] font-semibold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-accent rounded"
          style={{ color: 'var(--text-primary)' }}
        >
          {isHacker && (
            <Terminal className="w-4 h-4 shrink-0" style={{ color: 'var(--accent)' }} />
          )}
          <span>{SITE.shortName}</span>
          <span
            className="hidden xl:inline text-xs font-sans font-normal pl-2 ml-0.5 border-l"
            style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}
          >
            {SITE.subtitle}
          </span>
        </button>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.view;
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => onNavigate(item.view)}
                className="relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-accent rounded"
                style={{
                  color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                }}
              >
                {item.label}
                <span
                  aria-hidden="true"
                  className="absolute left-0 right-0 -bottom-[17px] h-[2px] origin-left transition-transform duration-200"
                  style={{
                    backgroundColor: 'var(--accent)',
                    transform: isActive ? 'scaleX(1)' : 'scaleX(0)',
                  }}
                />
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={SITE.githubRepoUrl}
            target="_blank"
            rel="noopener noreferrer"
            title={`View ${SITE.shortName} on GitHub (${SITE.githubRepoUrl})`}
            aria-label={`View ${SITE.shortName} repository on GitHub`}
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 btn-ghost focus-accent"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              fill="currentColor"
              className="w-3.5 h-3.5 shrink-0"
            >
              <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
            </svg>
            <span className="hidden sm:inline">GitHub</span>
          </a>

          <button
            type="button"
            onClick={onDownloadFullBook}
            className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 text-xs font-semibold rounded-md whitespace-nowrap shrink-0 cursor-pointer btn-accent focus-accent"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download .md</span>
          </button>
        </div>
      </div>
    </header>
  );
}
