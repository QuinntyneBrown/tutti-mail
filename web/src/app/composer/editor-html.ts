// The composer's own HTML: a small allow list, so that nothing pasted or stored can run or load.
const KEEP = new Set(['A', 'B', 'BLOCKQUOTE', 'BR', 'DIV', 'EM', 'I', 'IMG', 'LI', 'OL', 'P', 'STRONG', 'U', 'UL']);
const DROP = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'HEAD', 'TITLE', 'NOSCRIPT']);

export const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const textToHtml = (text: string): string => escapeHtml(text).replace(/\r?\n/g, '<br>');

/**
 * Stored draft HTML, made safe to put in the editor. Images carried in the message are marked with their
 * content id and given the address of the local copy, if there is one.
 */
export function toEditor(html: string, images: (contentId: string) => string | undefined): string {
  const document = new DOMParser().parseFromString(html, 'text/html');
  clean(document.body, (element) => {
    if (element.tagName !== 'IMG') return;
    const source = element.getAttribute('src') ?? '';
    const contentId = source.startsWith('cid:') ? source.slice(4) : element.getAttribute('data-cid');
    if (!contentId) return element.remove();
    element.setAttribute('data-cid', contentId);
    const url = images(contentId);
    if (url) element.setAttribute('src', url);
    else element.removeAttribute('src');
  });
  return document.body.innerHTML;
}

export interface Edited {
  /** Null when there is nothing but plain words, which are then sent as plain text. */
  html: string | null;
  text: string;
  inline: string[];
}

export function fromEditor(editor: HTMLElement): Edited {
  const copy = editor.cloneNode(true) as HTMLElement;
  const inline: string[] = [];
  for (const image of copy.querySelectorAll('img')) {
    const contentId = image.getAttribute('data-cid');
    if (!contentId) image.remove();
    else {
      inline.push(contentId);
      image.setAttribute('src', `cid:${contentId}`);
      image.removeAttribute('data-cid');
    }
  }
  const formatted = !!copy.querySelector('a, b, blockquote, em, i, img, ol, strong, u, ul');
  const text = editor.innerText.replace(/\u00a0/g, ' ').replace(/\n$/, '');
  return { html: formatted ? copy.innerHTML : null, text, inline };
}

function clean(parent: Element, image: (element: Element) => void): void {
  for (const node of [...parent.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE) continue;
    if (node.nodeType !== Node.ELEMENT_NODE) {
      node.remove();
      continue;
    }
    const element = node as Element;
    const tag = element.tagName.toUpperCase();
    if (DROP.has(tag)) {
      element.remove();
      continue;
    }
    clean(element, image);
    if (!KEEP.has(tag)) {
      element.replaceWith(...element.childNodes);
      continue;
    }
    const href = element.getAttribute('href');
    const src = element.getAttribute('src');
    const cid = element.getAttribute('data-cid');
    const alt = element.getAttribute('alt');
    for (const attribute of [...element.attributes]) element.removeAttribute(attribute.name);
    if (tag === 'A' && href && /^(https?:|mailto:)/i.test(href)) element.setAttribute('href', href);
    if (tag === 'IMG') {
      if (src) element.setAttribute('src', src);
      if (cid) element.setAttribute('data-cid', cid);
      element.setAttribute('alt', alt ?? '');
      image(element);
    }
  }
}
