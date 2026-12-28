import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type ShortcutVariant = 'single' | 'sequence' | 'chord';

const MODIFIERS: readonly string[] = ['Ctrl', 'Control', 'Command', 'Cmd', 'Alt', 'Option', 'Shift', 'Meta', '⌘', '⌃', '⌥', '⇧'];

// Keys drawn as symbols, which screen readers leave out or read badly.
const NAMES: Readonly<Record<string, string>> = {
  '⌘': 'Command',
  '⌃': 'Control',
  '⌥': 'Option',
  '⇧': 'Shift',
  '↵': 'Enter',
  '⌫': 'Backspace',
  '↑': 'Up arrow',
  '↓': 'Down arrow',
  '←': 'Left arrow',
  '→': 'Right arrow',
  '?': 'Question mark',
  '/': 'Slash',
  '#': 'Number sign',
  '!': 'Exclamation mark',
};

/**
 * `<tm-shortcut [keys]="['E']">Archive</tm-shortcut>`: an action and the keys that run it. Several keys are a
 * chord (held together) when the first is a modifier and a sequence (one after another) otherwise; `variant`
 * says which when that guess is wrong. Leave the content empty beside a control that already names the action.
 *
 * It only shows the keys. The host listens for them, turns single keys off when asked to, and ignores them
 * while the person is typing (TM-041, L2-048).
 */
@Component({
  selector: 'tm-shortcut',
  templateUrl: './shortcut.html',
  styleUrl: './shortcut.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "'shortcut shortcut--' + kind()" },
})
export class Shortcut {
  /** The key caps' words or symbols, in the order pressed. */
  readonly keys = input.required<readonly string[]>();
  readonly variant = input<ShortcutVariant>();

  protected readonly kind = computed<ShortcutVariant>(() => {
    const keys = this.keys();
    return this.variant() ?? (keys.length < 2 ? 'single' : MODIFIERS.includes(keys[0]) ? 'chord' : 'sequence');
  });
  protected readonly caps = computed(() => this.keys().map((key) => ({ key, name: NAMES[key] })));
}
