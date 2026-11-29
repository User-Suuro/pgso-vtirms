/**
 * Next.js server instrumentation hook.
 * Defines spec-compliant ArrayBuffer.prototype.detached on Node.js < 21
 * so React 19 RSC streaming avoids performance fallback console errors.
 */
export function register() {
  if (
    typeof ArrayBuffer !== "undefined" &&
    typeof Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, "detached") ===
      "undefined"
  ) {
    Object.defineProperty(ArrayBuffer.prototype, "detached", {
      configurable: true,
      get(this: ArrayBuffer) {
        try {
          new DataView(this);
          return false;
        } catch {
          return true;
        }
      },
    });
  }
}
