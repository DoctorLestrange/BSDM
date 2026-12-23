import { useCallback, useEffect, useState } from 'react';
import {
  BOOK_CHAPTERS,
  BOOK_LABS,
  buildFullBookMarkdown,
} from './data/book';
import {
  DEFAULT_PROGRESS,
  DEFAULT_READER_SETTINGS,
  deserializeProgress,
  getContentWidthCss,
  getFontFamilyCss,
  getNextTheme,
  getParagraphGapCss,
  isDarkTheme,
  PROGRESS_STORAGE_KEY,
  TERMS_VERSION,
  THEMES,
  toggleId,
  type ReaderSettings,
  type ReadingProgressState,
  type ThemeId,
} from './lib/progress';
import { downloadMarkdownFile } from './utils/download';
import { TopBar, type AppView } from './components/TopBar';
import { OverviewView } from './components/OverviewView';
import { ReaderView } from './components/ReaderView';
import { LabsView } from './components/LabsView';
import { SettingsDrawer } from './components/SettingsDrawer';
import { QuickJumpModal } from './components/QuickJumpModal';
import { TermsModal } from './components/TermsModal';
import { SITE } from './lib/site';

const VALID_CHAPTER_IDS = new Set(BOOK_CHAPTERS.map((c) => c.id));
const VALID_LAB_IDS = new Set(BOOK_LABS.map((l) => l.id));

function loadInitialState(): ReadingProgressState {
  try {
    const state = deserializeProgress(window.localStorage.getItem(PROGRESS_STORAGE_KEY));
    return {
      ...state,
      completedChapters: state.completedChapters.filter((id) => VALID_CHAPTER_IDS.has(id)),
      bookmarkedChapters: state.bookmarkedChapters.filter((id) => VALID_CHAPTER_IDS.has(id)),
      completedLabs: state.completedLabs.filter((id) => VALID_LAB_IDS.has(id)),
    };
  } catch {
    return { ...DEFAULT_PROGRESS, settings: { ...DEFAULT_READER_SETTINGS } };
  }
}

export default function App() {
  const [progress, setProgress] = useState<ReadingProgressState>(loadInitialState);
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [activeChapterId, setActiveChapterId] = useState<string>('preface');
  const [pendingHeadingId, setPendingHeadingId] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [termsViewerOpen, setTermsViewerOpen] = useState(false);

  const hasAcceptedTerms = progress.acceptedTermsVersion === TERMS_VERSION;

  // Sync active theme, .dark class, motion preference, and live reading CSS tokens onto <html>
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', progress.theme);
    root.classList.toggle('dark', isDarkTheme(progress.theme));
    root.setAttribute('data-reduce-motion', progress.settings.reduceMotion ? 'true' : 'false');

    root.style.setProperty('--reader-font', getFontFamilyCss(progress.settings.fontFamily));
    root.style.setProperty('--reader-font-size', `${progress.settings.fontSize}px`);
    root.style.setProperty('--reader-line-height', String(progress.settings.lineHeight));
    root.style.setProperty('--reader-paragraph-gap', getParagraphGapCss(progress.settings.paragraphSpacing));
    root.style.setProperty('--reader-max-width', getContentWidthCss(progress.settings.contentWidth));
    root.style.setProperty('--code-font-size', `${progress.settings.codeFontSize}px`);

    const themeMeta = THEMES.find((t) => t.id === progress.theme);
    const metaEl = document.querySelector('meta[name="theme-color"]');
    if (themeMeta && metaEl) {
      metaEl.setAttribute('content', themeMeta.swatch.canvas);
    }
  }, [progress.theme, progress.settings]);

  // Persist reading state & customization settings to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // Ignore storage quota errors in restricted frames
    }
  }, [progress]);

  // Global Ctrl+K / Cmd+K quick-jump modal shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        if (!hasAcceptedTerms) return;
        e.preventDefault();
        setSettingsOpen(false);
        setTermsViewerOpen(false);
        setQuickJumpOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hasAcceptedTerms]);

  const activeChapter =
    BOOK_CHAPTERS.find((c) => c.id === activeChapterId) ?? BOOK_CHAPTERS[0];

  const handleNavigate = useCallback((view: AppView) => {
    if (view === 'cheatsheets') {
      setActiveChapterId('appendix');
      setPendingHeadingId(null);
      setActiveView('cheatsheets');
      window.scrollTo({ top: 0, behavior: 'auto' });
      return;
    }
    setActiveView(view);
    if (view === 'overview' || view === 'labs') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleOpenChapter = useCallback((chapterId: string, headingId?: string) => {
    setActiveChapterId(chapterId);
    setPendingHeadingId(headingId ?? null);
    setActiveView(chapterId === 'appendix' ? 'cheatsheets' : 'reader');
    if (!headingId) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, []);

  const handleClearPendingHeading = useCallback(() => {
    setPendingHeadingId(null);
  }, []);

  const handleToggleComplete = useCallback((chapterId: string) => {
    setProgress((prev) => ({
      ...prev,
      completedChapters: toggleId(prev.completedChapters, chapterId),
    }));
  }, []);

  const handleToggleBookmark = useCallback((chapterId: string) => {
    setProgress((prev) => ({
      ...prev,
      bookmarkedChapters: toggleId(prev.bookmarkedChapters, chapterId),
    }));
  }, []);

  const handleToggleLab = useCallback((labId: string) => {
    setProgress((prev) => ({
      ...prev,
      completedLabs: toggleId(prev.completedLabs, labId),
    }));
  }, []);

  const handleSelectTheme = useCallback((theme: ThemeId) => {
    setProgress((prev) => ({ ...prev, theme }));
  }, []);

  const handleCycleTheme = useCallback(() => {
    setProgress((prev) => ({ ...prev, theme: getNextTheme(prev.theme) }));
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<ReaderSettings>) => {
    setProgress((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  }, []);

  const handleResetSettings = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      theme: DEFAULT_PROGRESS.theme,
      settings: { ...DEFAULT_READER_SETTINGS },
    }));
  }, []);

  const handleDownloadFullBook = useCallback(() => {
    downloadMarkdownFile(SITE.downloadFilename, buildFullBookMarkdown());
  }, []);

  const handleAcceptTerms = useCallback(() => {
    setProgress((prev) => ({
      ...prev,
      acceptedTermsVersion: TERMS_VERSION,
    }));
    setTermsViewerOpen(false);
  }, []);

  const mobileNavItems: Array<{ view: AppView; label: string }> = [
    { view: 'overview', label: 'Overview' },
    { view: 'reader', label: 'Modules' },
    { view: 'labs', label: 'Labs' },
    { view: 'cheatsheets', label: 'Cheatsheets' },
  ];

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ color: 'var(--text-primary)' }}
    >
      <TopBar
        activeView={activeView}
        theme={progress.theme}
        onNavigate={handleNavigate}
        onDownloadFullBook={handleDownloadFullBook}
      />

      {/* Compact mobile section switcher */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-b px-4 py-2 flex items-center gap-4 overflow-x-auto thin-scroll text-xs font-medium"
        style={{
          borderColor: 'var(--border-subtle)',
          backgroundColor: 'var(--bg-canvas)',
        }}
      >
        {mobileNavItems.map((item) => {
          const isActive = activeView === item.view;
          return (
            <button
              key={item.view}
              type="button"
              onClick={() => handleNavigate(item.view)}
              className="whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer"
              style={{
                color: isActive ? 'var(--text-primary)' : 'var(--text-muted)',
                borderColor: isActive ? 'var(--accent)' : 'transparent',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className="flex-1">
        {activeView === 'overview' && (
          <OverviewView
            chapters={BOOK_CHAPTERS}
            totalLabs={BOOK_LABS.length}
            completedChapters={progress.completedChapters}
            bookmarkedChapters={progress.bookmarkedChapters}
            completedLabs={progress.completedLabs}
            theme={progress.theme}
            onSelectTheme={handleSelectTheme}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenQuickJump={() => setQuickJumpOpen(true)}
            onOpenChapter={handleOpenChapter}
            onOpenLabs={() => handleNavigate('labs')}
          />
        )}

        {activeView === 'labs' && (
          <LabsView
            labs={BOOK_LABS}
            completedLabs={progress.completedLabs}
            onToggleLab={handleToggleLab}
            onOpenLabInChapter={handleOpenChapter}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        )}

        {(activeView === 'reader' || activeView === 'cheatsheets') && (
          <ReaderView
            chapters={BOOK_CHAPTERS}
            activeChapter={activeChapter}
            pendingHeadingId={pendingHeadingId}
            onClearPendingHeading={handleClearPendingHeading}
            completedChapters={progress.completedChapters}
            bookmarkedChapters={progress.bookmarkedChapters}
            theme={progress.theme}
            showProgressBar={progress.settings.showProgressBar}
            onCycleTheme={handleCycleTheme}
            onOpenSettings={() => setSettingsOpen(true)}
            onOpenQuickJump={() => setQuickJumpOpen(true)}
            onSelectChapter={handleOpenChapter}
            onToggleComplete={handleToggleComplete}
            onToggleBookmark={handleToggleBookmark}
          />
        )}
      </div>

      <footer
        className="border-t py-8 mt-12 transition-colors duration-200"
        style={{ borderColor: 'var(--border-subtle)' }}
      >
        <div
          className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs"
          style={{ color: 'var(--text-muted)' }}
        >
          <p className="max-w-2xl leading-relaxed">
            {SITE.fullName} — By{' '}
            <a
              href={SITE.githubProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-4 hover:opacity-100 opacity-90 focus-accent rounded"
              style={{ color: 'var(--text-secondary)' }}
            >
              {SITE.author}
            </a>
            . Unofficial educational guide for authorized testing and legal labs only. Not affiliated with or endorsed by PortSwigger Ltd. or OWASP. MIT License.
          </p>
          <div className="flex flex-wrap items-center gap-4 shrink-0">
            <a
              href={SITE.githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:opacity-100 opacity-85 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-accent rounded"
              style={{ color: 'var(--text-secondary)' }}
            >
              GitHub Repository
            </a>
            <button
              type="button"
              onClick={() => setTermsViewerOpen(true)}
              className="hover:opacity-100 opacity-85 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-accent rounded"
              style={{ color: 'var(--text-secondary)' }}
            >
              Terms & Disclaimer
            </button>
            <button
              type="button"
              onClick={handleDownloadFullBook}
              className="hover:opacity-100 opacity-85 underline underline-offset-4 cursor-pointer whitespace-nowrap shrink-0 focus-accent rounded"
              style={{ color: 'var(--text-secondary)' }}
            >
              Download full book (.md)
            </button>
          </div>
        </div>
      </footer>

      <SettingsDrawer
        open={settingsOpen}
        theme={progress.theme}
        settings={progress.settings}
        onClose={() => setSettingsOpen(false)}
        onSelectTheme={handleSelectTheme}
        onUpdateSettings={handleUpdateSettings}
        onResetSettings={handleResetSettings}
      />

      <QuickJumpModal
        open={quickJumpOpen}
        chapters={BOOK_CHAPTERS}
        labs={BOOK_LABS}
        onClose={() => setQuickJumpOpen(false)}
        onSelectChapter={handleOpenChapter}
      />

      <TermsModal
        open={!hasAcceptedTerms || termsViewerOpen}
        hasAccepted={hasAcceptedTerms}
        onAccept={handleAcceptTerms}
        onClose={() => setTermsViewerOpen(false)}
      />
    </div>
  );
}
