import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Vitest runs without globals, so Testing Library can't register its own cleanup.
afterEach(() => {
  cleanup();
});

// jsdom has <dialog> but not its methods. These open and close it the way a
// browser does, minus the top layer and the inert page behind it, which the
// end-to-end tests cover in real browsers.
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
