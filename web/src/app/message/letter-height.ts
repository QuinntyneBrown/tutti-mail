// How tall an HTML letter will be at a width. Nothing runs in its frame and it shares no origin with the app,
// so the frame cannot be measured: the sanitised document is read without being shown, and laid out roughly as
// a browser lays out its own defaults (system font at 16 px). Erring tall leaves a little space; the frame can
// still be dragged.

const BLOCKS = new Set(
  'ADDRESS ARTICLE ASIDE BLOCKQUOTE CAPTION CENTER DD DETAILS DIV DL DT FIGCAPTION FIGURE FOOTER H1 H2 H3 H4 H5 H6 HEADER HR LI MAIN NAV OL P PRE SECTION SUMMARY TABLE UL'.split(' '),
);
const SIZES: Record<string, number> = { H1: 32, H2: 24, H3: 19, H5: 13, H6: 11, SMALL: 13 };
const MARGINS: Record<string, number> = { P: 16, UL: 16, OL: 16, DL: 16, PRE: 16, BLOCKQUOTE: 16, FIGURE: 16, H1: 21, H2: 20, H3: 19, H4: 21, H5: 22, H6: 25, HR: 8 };
const BOLD = /^(B|STRONG|TH|H\d)$/;

let pen: CanvasRenderingContext2D | null = null;
function widthOf(text: string, size: number, bold: boolean): number {
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = `${bold ? 700 : 400} ${size}px system-ui, sans-serif`;
  return pen.measureText(text).width;
}

/** A CSS length in pixels, where it is one that can be known here. */
function length(value: string | null | undefined, size: number): number | undefined {
  const found = /^([\d.]+)(px|pt|em|rem)?$/.exec(value?.trim() ?? '');
  if (!found) return undefined;
  const unit = { px: 1, pt: 4 / 3, em: size, rem: 16 }[found[2] ?? 'px']!;
  return Number(found[1]) * unit;
}

interface Font {
  size: number;
  bold: boolean;
  line?: string;
}

function fontOf(element: HTMLElement, outer: Font): Font {
  const size = length(element.style.fontSize, outer.size) ?? SIZES[element.tagName] ?? outer.size;
  return { size, bold: outer.bold || BOLD.test(element.tagName), line: element.style.lineHeight || outer.line };
}

// The server's page sets 1.45; `normal` differs from one system font to the next.
function lineOf({ size, line }: Font): number {
  if (!line) return size * 1.45;
  if (line === 'normal') return size * 1.35;
  if (/^[\d.]+$/.test(line)) return Number(line) * size;
  if (line.endsWith('%')) return (parseFloat(line) / 100) * size;
  return length(line, size) ?? size * 1.45;
}

/** The height of what is inside a node laid out in `width`, and the margin it leaves below. */
function contents(node: Element, width: number, font: Font, pre: boolean): number {
  let height = 0;
  let margin = 0;
  let used = 0;
  let tallest = 0;
  const endLine = (): void => {
    if (tallest) {
      height += margin + tallest;
      margin = 0;
    }
    used = 0;
    tallest = 0;
  };
  const words = (text: string, at: Font): void => {
    const parts = pre ? text.split(/(\n)/) : text.split(/(\s+)/);
    for (const part of parts) {
      if (!part) continue;
      if (pre && part === '\n') {
        tallest ||= lineOf(at);
        endLine();
        continue;
      }
      const space = !part.trim();
      if (space && !used) continue;
      const long = widthOf(space && !pre ? ' ' : part, at.size, at.bold);
      if (used && !space && used + long > width) endLine();
      // A single word longer than the line is broken across lines of its own.
      for (let over = long; over > width; over -= width) {
        tallest = Math.max(tallest, lineOf(at));
        endLine();
      }
      used += long % width;
      tallest = Math.max(tallest, lineOf(at));
    }
  };
  const walk = (parent: Node, at: Font): void => {
    for (const child of parent.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) words(child.textContent ?? '', at);
      if (!(child instanceof HTMLElement) || child.style.display === 'none') continue;
      const inner = fontOf(child, at);
      if (child.tagName === 'BR') {
        tallest ||= lineOf(at);
        endLine();
      } else if (child.tagName === 'IMG') {
        const wanted = length(child.getAttribute('width'), at.size) ?? length(child.style.width, at.size);
        const high = length(child.getAttribute('height'), at.size) ?? length(child.style.height, at.size);
        const wide = Math.min(wanted ?? 320, width);
        // An image with no stated shape is taken to be a photograph four to three.
        const tall = high ? (wanted && wanted > width ? (high * width) / wanted : high) : child.getAttribute('src')?.startsWith('data:') ? wide * 0.75 : lineOf(at);
        if (used && used + wide > width) endLine();
        used += wide;
        tallest = Math.max(tallest, tall);
      } else if (BLOCKS.has(child.tagName)) {
        endLine();
        const own = length(child.style.marginTop, inner.size) ?? MARGINS[child.tagName] ?? 0;
        const inside = block(child, width, inner, pre || child.tagName === 'PRE');
        if (inside || child.tagName === 'HR') {
          // Margins that meet count once; the body's own first margin still takes room.
          height += Math.max(margin, own) + inside;
          margin = length(child.style.marginBottom, inner.size) ?? MARGINS[child.tagName] ?? 0;
        }
      } else walk(child, inner);
    }
  };
  walk(node, font);
  endLine();
  return height + margin;
}

function block(element: HTMLElement, width: number, font: Font, pre: boolean): number {
  const padding = (side: 'paddingTop' | 'paddingBottom' | 'paddingLeft' | 'paddingRight') => length(element.style[side], font.size) ?? 0;
  const indent = element.tagName === 'UL' || element.tagName === 'OL' ? 40 : element.tagName === 'BLOCKQUOTE' || element.tagName === 'FIGURE' ? 80 : 0;
  const inner = Math.max(40, Math.min(width, length(element.style.width, font.size) ?? width) - indent - padding('paddingLeft') - padding('paddingRight'));
  const height = element.tagName === 'TABLE' ? table(element as HTMLTableElement, inner, font) : element.tagName === 'HR' ? 2 : contents(element, inner, font, pre);
  return Math.max(height + padding('paddingTop') + padding('paddingBottom'), length(element.style.height, font.size) ?? 0);
}

/** Columns share the width by how much they have to say, as automatic table layout does. */
function table(element: HTMLTableElement, width: number, font: Font): number {
  const spacing = length(element.getAttribute('cellspacing'), font.size) ?? (element.style.borderCollapse === 'collapse' ? 0 : 2);
  const cellPad = length(element.getAttribute('cellpadding'), font.size) ?? 1;
  const rows = [...element.rows];
  const wants: number[] = [];
  for (const row of rows)
    [...row.cells].forEach((cell, i) => {
      const said = widthOf(cell.textContent?.replace(/\s+/g, ' ').trim() ?? '', font.size, cell.tagName === 'TH') + 2 * cellPad;
      wants[i] = Math.max(wants[i] ?? 0, length(cell.getAttribute('width'), font.size) ?? said);
    });
  const total = wants.reduce((sum, want) => sum + want, 0) || 1;
  const share = Math.min(1, (width - spacing * (wants.length + 1)) / total);
  let height = spacing;
  for (const row of rows) {
    let tallest = 0;
    [...row.cells].forEach((cell, i) => {
      const at = fontOf(cell, font);
      const pad = (length(cell.style.paddingTop, at.size) ?? cellPad) + (length(cell.style.paddingBottom, at.size) ?? cellPad);
      const room = cell.colSpan > 1 || rows.length === 1 ? Math.max(40, width / row.cells.length) : Math.max(24, wants[i] * share - 2 * cellPad + 1);
      tallest = Math.max(tallest, contents(cell, room, at, false) + pad + (cell.style.border || cell.style.borderTop ? 2 : 0));
    });
    height += tallest + spacing;
  }
  return height + (element.caption ? contents(element.caption, width, font, false) : 0);
}

/** `width` is the frame's; the server's page gives its body 8 px of padding. */
export function letterHeight(html: string, width: number): number {
  const page = new DOMParser().parseFromString(html, 'text/html');
  // A little narrower and taller than measured: a clipped line is worse than a little space.
  return Math.ceil(contents(page.body, Math.max(80, width - 24), { size: 16, bold: false }, false) * 1.04) + 28;
}
