import { useEffect } from 'react';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import {
  THEMES,
  type ContentWidth,
  type ParagraphSpacing,
  type ReaderSettings,
  type ReadingFontFamily,
  type ThemeId,
} from '../lib/progress';

interface SettingsDrawerProps {
  open: boolean;
  theme: ThemeId;
  settings: ReaderSettings;
  onClose: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onUpdateSettings: (patch: Partial<ReaderSettings>) => void;
  onResetSettings: () => void;
}

const FONT_OPTIONS: Array<{ id: ReadingFontFamily; label: string; sample: string; stack: string }> = [
  { id: 'serif', label: 'Serif', sample: 'Aa', stack: '"Lora", Georgia, serif' },
  { id: 'sans', label: 'Sans', sample: 'Aa', stack: '"Schibsted Grotesk", system-ui, sans-serif' },
  { id: 'mono', label: 'Mono', sample: 'Aa', stack: '"JetBrains Mono", monospace' },
];

const LINE_HEIGHT_PRESETS: Array<{ value: number; label: string }> = [
  { value: 1.55, label: 'Compact' },
  { value: 1.78, label: 'Comfort' },
  { value: 1.98, label: 'Airy' },
];

const SPACING_OPTIONS: Array<{ id: ParagraphSpacing; label: string }> = [
  { id: 'tight', label: 'Tight' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'airy', label: 'Airy' },
];

const WIDTH_OPTIONS: Array<{ id: ContentWidth; label: string }> = [
  { id: 'narrow', label: 'Narrow' },
  { id: 'standard', label: 'Standard' },
  { id: 'wide', label: 'Wide' },
  { id: 'full', label: 'Full' },
];

export function SettingsDrawer({
  open,
  theme,
  settings,
  onClose,
  onSelectTheme,
  onUpdateSettings,
  onResetSettings,
}: SettingsDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Appearance and reading settings"
    >
      <div
        className="fixed inset-0 anim-fade-in backdrop-blur-[2px]"
        style={{ backgroundColor: 'var(--bg-backdrop)' }}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className="relative z-10 w-[370px] max-w-[92vw] h-full flex flex-col border-l anim-drawer-right"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          boxShadow: 'var(--shadow-elevated)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <h2
              className="font-display text-base font-semibold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Appearance & Reading
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
              Saved automatically to this browser
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="p-1.5 rounded-md cursor-pointer focus-accent btn-ghost border border-transparent"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto thin-scroll px-5 py-4 space-y-5">
          {/* Theme selector */}
          <section>
            <div className="flex items-baseline justify-between mb-2">
              <h3 className="text-xs font-semibold tracking-wide uppercase" style={{ color: 'var(--text-muted)' }}>
                Color Theme
              </h3>
              <span className="text-xs font-mono" style={{ color: 'var(--accent)' }}>
                {THEMES.find((t) => t.id === theme)?.label}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-1.5">
              {THEMES.map((item) => {
                const active = item.id === theme;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTheme(item.id)}
                    aria-pressed={active}
                    className="w-full text-left flex items-center gap-3 px-2.5 py-2 rounded-lg border cursor-pointer focus-accent transition-all"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    {/* Mini UI swatch preview */}
                    <span
                      aria-hidden="true"
                      className="w-14 h-9 rounded-md border shrink-0 p-1.5 flex flex-col justify-between overflow-hidden"
                      style={{
                        backgroundColor: item.swatch.canvas,
                        borderColor: item.swatch.border,
                      }}
                    >
                      <span
                        className="block h-1.5 w-8 rounded-full"
                        style={{ backgroundColor: item.swatch.text, opacity: 0.85 }}
                      />
                      <span className="flex items-center gap-1">
                        <span
                          className="block h-1.5 flex-1 rounded-full"
                          style={{ backgroundColor: item.swatch.text, opacity: 0.25 }}
                        />
                        <span
                          className="block h-2 w-2 rounded-full shrink-0"
                          style={{ backgroundColor: item.swatch.accent }}
                        />
                      </span>
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className="block text-sm font-semibold leading-tight"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {item.label}
                      </span>
                      <span className="block text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {item.subtitle}
                      </span>
                    </span>

                    <span
                      aria-hidden="true"
                      className="w-3.5 h-3.5 rounded-full border shrink-0 flex items-center justify-center"
                      style={{
                        borderColor: active ? 'var(--accent)' : 'var(--border-strong)',
                        backgroundColor: active ? 'var(--accent)' : 'transparent',
                      }}
                    >
                      {active && (
                        <span
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: 'var(--accent-fg)' }}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font family */}
          <section>
            <h3 className="text-xs font-semibold tracking-wide uppercase mb-3" style={{ color: 'var(--text-muted)' }}>
              Reading Typeface
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {FONT_OPTIONS.map((opt) => {
                const active = settings.fontFamily === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ fontFamily: opt.id })}
                    aria-pressed={active}
                    className="py-2.5 px-2 rounded-lg border text-center cursor-pointer focus-accent transition-all"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                    }}
                  >
                    <span
                      className="block text-lg font-medium leading-none mb-1"
                      style={{ fontFamily: opt.stack, color: active ? 'var(--accent)' : 'var(--text-primary)' }}
                    >
                      {opt.sample}
                    </span>
                    <span
                      className="block text-xs font-medium"
                      style={{ color: active ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                    >
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Font size */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <label
                htmlFor="settings-font-size"
                className="text-xs font-semibold tracking-wide uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Body Font Size
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ fontSize: Math.max(14, settings.fontSize - 1) })}
                  aria-label="Decrease body font size"
                  className="w-6 h-6 rounded border flex items-center justify-center cursor-pointer btn-ghost focus-accent"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span
                  className="font-mono text-xs tabular-nums w-9 text-center font-medium"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {settings.fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ fontSize: Math.min(22, settings.fontSize + 1) })}
                  aria-label="Increase body font size"
                  className="w-6 h-6 rounded border flex items-center justify-center cursor-pointer btn-ghost focus-accent"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>
            <input
              id="settings-font-size"
              type="range"
              min={14}
              max={22}
              step={1}
              value={settings.fontSize}
              onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
              className="settings-slider"
            />
          </section>

          {/* Line height */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <label
                htmlFor="settings-line-height"
                className="text-xs font-semibold tracking-wide uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Line Spacing
              </label>
              <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {settings.lineHeight.toFixed(2)}×
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 mb-3">
              {LINE_HEIGHT_PRESETS.map((preset) => {
                const active = Math.abs(settings.lineHeight - preset.value) < 0.04;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onUpdateSettings({ lineHeight: preset.value })}
                    aria-pressed={active}
                    className="py-1.5 text-xs font-medium rounded-md border cursor-pointer focus-accent transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <input
              id="settings-line-height"
              type="range"
              min={1.45}
              max={2.05}
              step={0.02}
              value={settings.lineHeight}
              onChange={(e) => onUpdateSettings({ lineHeight: Number(e.target.value) })}
              className="settings-slider"
            />
          </section>

          {/* Paragraph spacing */}
          <section>
            <h3 className="text-xs font-semibold tracking-wide uppercase mb-2.5" style={{ color: 'var(--text-muted)' }}>
              Paragraph Gap
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {SPACING_OPTIONS.map((opt) => {
                const active = settings.paragraphSpacing === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ paragraphSpacing: opt.id })}
                    aria-pressed={active}
                    className="py-1.5 text-xs font-medium rounded-md border cursor-pointer focus-accent transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Reading width */}
          <section>
            <h3 className="text-xs font-semibold tracking-wide uppercase mb-2.5" style={{ color: 'var(--text-muted)' }}>
              Page Width
            </h3>
            <div className="grid grid-cols-4 gap-1.5">
              {WIDTH_OPTIONS.map((opt) => {
                const active = settings.contentWidth === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ contentWidth: opt.id })}
                    aria-pressed={active}
                    className="py-1.5 text-xs font-medium rounded-md border cursor-pointer focus-accent transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--accent)' : 'var(--border-subtle)',
                      color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* Code block font size */}
          <section>
            <div className="flex items-center justify-between mb-2.5">
              <label
                htmlFor="settings-code-size"
                className="text-xs font-semibold tracking-wide uppercase"
                style={{ color: 'var(--text-muted)' }}
              >
                Code Font Size
              </label>
              <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {settings.codeFontSize}px
              </span>
            </div>
            <input
              id="settings-code-size"
              type="range"
              min={12}
              max={16}
              step={1}
              value={settings.codeFontSize}
              onChange={(e) => onUpdateSettings({ codeFontSize: Number(e.target.value) })}
              className="settings-slider"
            />
          </section>

          {/* Live sample preview */}
          <section>
            <h3 className="text-xs font-semibold tracking-wide uppercase mb-2.5" style={{ color: 'var(--text-muted)' }}>
              Live Preview
            </h3>
            <div
              className="rounded-lg border p-3.5"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <p
                className="reading-prose"
                style={{
                  fontSize: `${Math.min(18, Math.max(13, settings.fontSize - 1))}px`,
                  lineHeight: settings.lineHeight,
                }}
              >
                Send the request to Repeater and compare{' '}
                <code
                  className="font-mono rounded px-1 py-0.5"
                  style={{
                    fontSize: `${Math.max(11, settings.codeFontSize - 1)}px`,
                    backgroundColor: 'var(--inline-code-bg)',
                    color: 'var(--text-primary)',
                  }}
                >
                  X-Tenant-Id
                </code>{' '}
                across both user sessions.
              </p>
            </div>
          </section>

          {/* Behavior toggles */}
          <section className="space-y-3 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <ToggleRow
              label="Reading progress line"
              description="Show scroll progress along the top edge"
              checked={settings.showProgressBar}
              onChange={(next) => onUpdateSettings({ showProgressBar: next })}
            />
            <ToggleRow
              label="Reduce motion"
              description="Minimize page and drawer transitions"
              checked={settings.reduceMotion}
              onChange={(next) => onUpdateSettings({ reduceMotion: next })}
            />
          </section>
        </div>

        {/* Footer */}
        <div
          className="px-5 py-3.5 border-t flex items-center justify-between"
          style={{ borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={onResetSettings}
            className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer focus-accent rounded px-2 py-1 btn-ghost border border-transparent"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset defaults</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-md btn-accent cursor-pointer focus-accent"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}

interface ToggleRowProps {
  label: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

function ToggleRow({ label, description, checked, onChange }: ToggleRowProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-3 py-1 text-left cursor-pointer focus-accent rounded"
    >
      <span className="min-w-0">
        <span className="block text-sm font-medium" style={{ color: 'var(--text-primary)' }}>
          {label}
        </span>
        <span className="block text-xs" style={{ color: 'var(--text-muted)' }}>
          {description}
        </span>
      </span>
      <span
        aria-hidden="true"
        className="w-9 h-5 rounded-full p-0.5 transition-colors shrink-0 flex items-center"
        style={{
          backgroundColor: checked ? 'var(--accent)' : 'var(--border-strong)',
        }}
      >
        <span
          className="w-4 h-4 rounded-full transition-transform duration-150"
          style={{
            backgroundColor: checked ? 'var(--accent-fg)' : 'var(--bg-surface)',
            transform: checked ? 'translateX(16px)' : 'translateX(0)',
          }}
        />
      </span>
    </button>
  );
}
