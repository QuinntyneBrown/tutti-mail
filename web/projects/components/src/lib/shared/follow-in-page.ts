/**
 * For a click on a link to an element of this page: the element, ready to take focus, and the click held back so
 * the address stays put (under a `<base href>` a bare `#id` would load the start page instead). A target that
 * cannot take focus gets `tabindex="-1"`. Null when the click is the browser's: one for a new tab or window, or
 * one whose target is not there.
 */
export function followInPage(event: MouseEvent, document: Document, id: string): HTMLElement | null {
  if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return null;
  const target = document.getElementById(id);
  if (!target) return null;
  event.preventDefault();
  if (!target.hasAttribute('tabindex') && target.tabIndex < 0) target.setAttribute('tabindex', '-1');
  return target;
}
