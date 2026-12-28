/** Keep a manual top-layer panel aligned to its trigger until the render effect cleans up. */
export function anchorPanel(
  host: HTMLElement,
  trigger: HTMLElement,
  panel: HTMLElement,
  close: () => void,
) {
  panel.showPopover?.();
  position(host, trigger, panel);
  // Resizing the trigger also changes the observed panel. Write outside observer delivery.
  let frame: number | undefined;
  const place = () => {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      position(host, trigger, panel);
    });
  };
  const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);
  observer?.observe(trigger);
  observer?.observe(panel);
  const listeners = new AbortController();
  const options = { capture: true, signal: listeners.signal };
  const dismiss = (event: Event) => {
    if (!event.composedPath().includes(host)) close();
  };
  document.addEventListener('focusin', dismiss, options);
  document.addEventListener('click', dismiss, options);
  document.addEventListener('scroll', place, options);
  window.addEventListener('resize', place, options);
  return () => {
    if (frame !== undefined) cancelAnimationFrame(frame);
    observer?.disconnect();
    listeners.abort();
  };
}

function position(host: HTMLElement, trigger: HTMLElement, panel: HTMLElement) {
  const rect = trigger.getBoundingClientRect();
  const viewport = document.documentElement;
  const gap = parseFloat(getComputedStyle(host).rowGap);
  const below = viewport.clientHeight - rect.bottom - gap;
  const above = rect.top - gap;
  // Measure the full content even if the previous placement required scrolling.
  panel.style.width = rect.width + 'px';
  const height = panel.scrollHeight + panel.offsetHeight - panel.clientHeight;
  const flip = height > below && above > below;
  const available = Math.max(0, flip ? above : below);
  panel.style.maxHeight = available + 'px';
  const top = flip ? above - Math.min(height, available) : rect.bottom + gap;
  panel.style.top = Math.max(0, Math.min(top, viewport.clientHeight - panel.offsetHeight)) + 'px';
  panel.style.left = Math.max(0, Math.min(rect.left, viewport.clientWidth - panel.offsetWidth)) + 'px';
}
