import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// jsdom lacks a few browser APIs that Radix positioning and pointer handling call.
// Tests that run in the node environment (tokens) have no DOM, so this only applies under jsdom.
if (typeof Element !== 'undefined') {
  globalThis.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
  Object.defineProperties(Element.prototype, {
    hasPointerCapture: { value: () => false, configurable: true },
    releasePointerCapture: { value: () => undefined, configurable: true },
    scrollIntoView: { value: () => undefined, configurable: true },
  });

  afterEach(() => {
    cleanup();
  });
}
