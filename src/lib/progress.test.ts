import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_READER_SETTINGS,
  computeCompletionPercent,
  deserializeProgress,
  getNextTheme,
  isDarkTheme,
  normalizeSettings,
  normalizeTheme,
  toggleId,
} from './progress';

test('deserializeProgress falls back safely on invalid JSON', () => {
  const state = deserializeProgress('{bad json');
  assert.deepEqual(state.completedChapters, []);
  assert.deepEqual(state.bookmarkedChapters, []);
  assert.deepEqual(state.completedLabs, []);
  assert.equal(state.theme, 'paper');
  assert.deepEqual(state.settings, DEFAULT_READER_SETTINGS);
  assert.equal(state.acceptedTermsVersion, null);
});

test('deserializeProgress deduplicates IDs, migrates legacy dark theme, and keeps acceptedTermsVersion', () => {
  const raw = JSON.stringify({
    completedChapters: ['a', 'a', 'b', 42],
    bookmarkedChapters: ['b'],
    completedLabs: ['lab-1'],
    theme: 'dark',
    acceptedTermsVersion: '2026-12',
  });
  const state = deserializeProgress(raw);
  assert.deepEqual(state.completedChapters, ['a', 'b']);
  assert.deepEqual(state.bookmarkedChapters, ['b']);
  assert.deepEqual(state.completedLabs, ['lab-1']);
  assert.equal(state.theme, 'slate');
  assert.equal(state.acceptedTermsVersion, '2026-12');
});

test('normalizeTheme preserves modern themes and falls back for unknown values', () => {
  assert.equal(normalizeTheme('hacker'), 'hacker');
  assert.equal(normalizeTheme('sepia'), 'sepia');
  assert.equal(normalizeTheme('nord'), 'nord');
  assert.equal(normalizeTheme('light'), 'paper');
  assert.equal(normalizeTheme('matrix-neon'), 'paper');
  assert.equal(isDarkTheme('hacker'), true);
  assert.equal(isDarkTheme('sepia'), false);
  assert.equal(getNextTheme('nord'), 'paper');
});

test('normalizeSettings clamps numeric bounds and validates enums', () => {
  const normalized = normalizeSettings({
    fontFamily: 'mono',
    fontSize: 99,
    lineHeight: 0.4,
    paragraphSpacing: 'airy',
    contentWidth: 'huge',
    codeFontSize: 8,
    reduceMotion: true,
    showProgressBar: false,
  });
  assert.equal(normalized.fontFamily, 'mono');
  assert.equal(normalized.fontSize, 22);
  assert.equal(normalized.lineHeight, 1.45);
  assert.equal(normalized.paragraphSpacing, 'airy');
  assert.equal(normalized.contentWidth, 'standard');
  assert.equal(normalized.codeFontSize, 12);
  assert.equal(normalized.reduceMotion, true);
  assert.equal(normalized.showProgressBar, false);
});

test('toggleId adds missing IDs and removes existing ones', () => {
  assert.deepEqual(toggleId(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggleId(['a', 'b'], 'a'), ['b']);
});

test('computeCompletionPercent handles empty and duplicate lists', () => {
  assert.equal(computeCompletionPercent([], 0), 0);
  assert.equal(computeCompletionPercent(['a', 'a', 'b'], 4), 50);
  assert.equal(computeCompletionPercent(['a', 'b', 'c'], 2), 100);
});
