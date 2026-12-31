import 'fake-indexeddb/auto';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, vi } from 'vitest';
import { db } from '@/lib/db';

// Pages show their skeleton for a moment the first time they are opened. Only Reveal.test.jsx waits for that.
vi.mock('@/ui/useHold', () => ({ useHold: () => false }));

beforeEach(async () => {
  await Promise.all(db.tables.map((table) => table.clear()));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// jsdom has <dialog> but not its modal behaviour. This covers what the app relies on: focus and Escape.
const openers = new WeakMap();
HTMLDialogElement.prototype.showModal = function showModal() {
  openers.set(this, document.activeElement);
  this.open = true;
  this.querySelector('button, input, select, textarea, a[href]')?.focus();
};
HTMLDialogElement.prototype.close = function close() {
  if (!this.open) return;
  this.open = false;
  openers.get(this)?.focus();
  this.dispatchEvent(new Event('close'));
};
document.addEventListener('keydown', (event) => {
  const dialog = event.key === 'Escape' ? document.querySelector('dialog[open]') : null;
  if (dialog?.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
});
