/**
 * Smart viewport visibility helper for dropdowns and comboboxes.
 *
 * When a dropdown opens downward, checks if there is enough vertical room
 * below the trigger inside the viewport (or nearest scrollable parent container).
 * - If there IS enough room (e.g. large monitor or trigger is high on screen): does nothing.
 * - If there is NOT enough room (e.g. smaller screen or trigger is low on page):
 *   smoothly scrolls just enough so the full dropdown menu is comfortably visible.
 */
export function ensureDropdownVisible(
  triggerOrContainer: HTMLElement | null,
  estimatedMenuHeight = 360,
  bottomMargin = 24
): void {
  if (typeof window === "undefined" || !triggerOrContainer) return;

  window.requestAnimationFrame(() => {
    if (!triggerOrContainer || !triggerOrContainer.isConnected) return;

    // Locate nearest vertically scrollable ancestor (e.g. inside a Dialog or Drawer)
    let scrollParent: HTMLElement | null = triggerOrContainer.parentElement;
    while (scrollParent && scrollParent !== document.body && scrollParent !== document.documentElement) {
      const style = window.getComputedStyle(scrollParent);
      const overflowY = style.overflowY;
      if (
        (overflowY === "auto" || overflowY === "scroll") &&
        scrollParent.scrollHeight > scrollParent.clientHeight + 4
      ) {
        break;
      }
      scrollParent = scrollParent.parentElement;
    }

    const isContainerScroll =
      Boolean(scrollParent) &&
      scrollParent !== document.body &&
      scrollParent !== document.documentElement;

    // Measure trigger (first button/input inside container if container was passed)
    const triggerEl =
      triggerOrContainer.tagName === "BUTTON" || triggerOrContainer.tagName === "INPUT"
        ? triggerOrContainer
        : (triggerOrContainer.querySelector("button, input") as HTMLElement | null) ??
          triggerOrContainer;

    const triggerRect = triggerEl.getBoundingClientRect();

    // Also measure actual rendered dropdown popup if already mounted
    const popupEl =
      (triggerOrContainer.querySelector(
        '[data-dropdown-panel="true"], [role="listbox"]'
      ) as HTMLElement | null) ?? null;
    const measuredMenuHeight = popupEl
      ? Math.max(popupEl.getBoundingClientRect().height + 80, estimatedMenuHeight)
      : estimatedMenuHeight;

    // Clamp menu height so we never scroll trigger above the sticky header (~88px)
    const stickyHeaderOffset = 92;

    if (isContainerScroll && scrollParent) {
      const parentRect = scrollParent.getBoundingClientRect();
      const spaceBelow = parentRect.bottom - triggerRect.bottom;
      const needed = Math.min(measuredMenuHeight, parentRect.height - 96);
      if (spaceBelow >= needed) return;

      const delta = needed - spaceBelow + bottomMargin;
      const maxUpwardMove = Math.max(0, triggerRect.top - (parentRect.top + 16));
      const scrollAmount = Math.min(delta, maxUpwardMove);
      if (scrollAmount > 8) {
        scrollParent.scrollBy({ top: scrollAmount, behavior: "smooth" });
      }
      return;
    }

    const viewportHeight = window.innerHeight;
    const spaceBelow = viewportHeight - triggerRect.bottom;
    const needed = Math.min(measuredMenuHeight, viewportHeight - stickyHeaderOffset - 48);

    // Already enough space on screen — do not scroll!
    if (spaceBelow >= needed) return;

    const delta = needed - spaceBelow + bottomMargin;
    const maxUpwardMove = Math.max(0, triggerRect.top - stickyHeaderOffset);
    const scrollAmount = Math.min(delta, maxUpwardMove);

    if (scrollAmount > 8) {
      window.scrollBy({ top: scrollAmount, behavior: "smooth" });
    }
  });
}
