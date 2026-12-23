import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

// Dates show in the visitor's time zone; tests pin one so they pass anywhere.
process.env.TZ = 'UTC';

// Vitest runs without globals, so Testing Library can't register its own cleanup.
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// jsdom has <dialog> but not its methods. These open and close it the way a
// browser does, minus the top layer and the inert page behind it, which the
// end-to-end tests cover in real browsers. The UI kit's tests stand in the same way.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement): void {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement): void {
    if (!this.open) {
      return;
    }
    this.removeAttribute('open');
    // Browsers fire close in a later task, not during the call.
    queueMicrotask(() => this.dispatchEvent(new Event('close')));
  };
}
