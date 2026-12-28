// Traces to: TM-041, TM-042, L2-046, L2-048
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Container, type ContainerVariant } from './container';

@Component({
  imports: [Container],
  templateUrl: './container.spec.html',
  styleUrl: './container.spec.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class Host {
  readonly variant = signal<ContainerVariant>('container');
  readonly columns = signal(false);
  readonly native = signal(false);
}

const VARIANTS = ['container', 'grid', 'stack', 'cluster'] as const;

async function open(native = false) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.native.set(native);
  await fixture.whenStable();
  const root = fixture.nativeElement as HTMLElement;
  document.body.append(root);
  return {
    held: fixture.componentInstance,
    box: root.firstElementChild as HTMLElement,
    settle: () => fixture.whenStable(),
  };
}

const classes = (element: Element) => [...element.classList].sort();
const words = (box: Element) => [...box.querySelectorAll('button')].map((button) => button.textContent!.trim());

describe('Container', () => {
  afterEach(() => document.body.replaceChildren());

  it('is the bounded container unless told otherwise, and takes each variant (TM-042, L2-046)', async () => {
    const { box, held, settle } = await open();
    expect(classes(box)).toEqual(['container', 'container--container']);
    for (const variant of VARIANTS) {
      held.variant.set(variant);
      await settle();
      expect(classes(box), variant).toEqual(['container', `container--${variant}`]);
    }
  });

  it('keeps the children in document order, with no wrapper or tab stop of its own (TM-041, L2-048)', async () => {
    const { box, held, settle } = await open();
    for (const variant of VARIANTS) {
      held.variant.set(variant);
      await settle();
      expect(words(box), variant).toEqual(['Inbox', 'Starred', 'Sent']);
      expect([...box.children].map((child) => child.tagName), variant).toEqual(['BUTTON', 'BUTTON', 'BUTTON']);
      expect(box.hasAttribute('tabindex'), variant).toBe(false);
      expect(box.hasAttribute('role'), variant).toBe(false);
    }
  });

  it('never reorders what is read and tabbed through (TM-041, L2-048)', async () => {
    const { box, held, settle } = await open();
    for (const variant of VARIANTS) {
      held.variant.set(variant);
      held.columns.set(variant === 'grid');
      await settle();
      const style = getComputedStyle(box);
      expect(style.flexDirection, variant).not.toContain('reverse');
      expect(style.flexWrap, variant).not.toContain('reverse');
      expect(style.gridAutoFlow, variant).not.toContain('dense');
      for (const child of box.children) expect(['', '0'], variant).toContain(getComputedStyle(child).order);
    }
  });

  it('lays out a stack as a column and a cluster as a wrapping row (TM-042, L2-046)', async () => {
    const { box, held, settle } = await open();
    held.variant.set('stack');
    await settle();
    expect(getComputedStyle(box).display).toBe('flex');
    expect(getComputedStyle(box).flexDirection).toBe('column');
    held.variant.set('cluster');
    await settle();
    expect(getComputedStyle(box).display).toBe('flex');
    expect(getComputedStyle(box).flexWrap).toBe('wrap');
  });

  it('uses the page’s columns for a grid only when asked (TM-042, L2-046)', async () => {
    const { box, held, settle } = await open();
    held.variant.set('grid');
    await settle();
    expect(getComputedStyle(box).display).toBe('grid');
    expect(box.classList).not.toContain('container--columns');
    held.columns.set(true);
    await settle();
    expect(box.classList).toContain('container--columns');
    held.variant.set('stack');
    await settle();
    expect(box.classList).not.toContain('container--columns');
  });

  it('can be a native list, keeping its semantics (TM-041, L2-048)', async () => {
    const { box, held, settle } = await open(true);
    held.variant.set('cluster');
    await settle();
    expect(box.tagName).toBe('UL');
    expect(classes(box)).toEqual(['container', 'container--cluster']);
    expect([...box.children].map((child) => child.tagName)).toEqual(['LI', 'LI']);
    expect(words(box)).toEqual(['Archive', 'Label']);
  });

  it('lets the page’s own class size and place a child (TM-042, L2-046)', async () => {
    const page = document.createElement('style');
    page.textContent = '.wide { max-width: 50%; grid-column-start: span 8; }';
    document.head.prepend(page);
    const { box, held, settle } = await open();
    const child = box.firstElementChild!;
    child.classList.add('wide');
    held.variant.set('grid');
    held.columns.set(true);
    await settle();
    expect(getComputedStyle(child).maxWidth).toBe('50%');
    expect(getComputedStyle(child).gridColumnStart).toBe('span 8');
    page.remove();
  });

  it('stays hidden when it is hidden (TM-041)', async () => {
    const { box, held, settle } = await open();
    box.hidden = true;
    for (const variant of VARIANTS) {
      held.variant.set(variant);
      await settle();
      expect(getComputedStyle(box).display, variant).toBe('none');
    }
  });
});
