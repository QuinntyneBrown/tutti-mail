// Traces to: L2-047
import { Probe } from './probe';
import { press, render } from './testing';

describe('test helpers', () => {
  it('render with inputs, change them and hear outputs, without zone.js (TM-041)', async () => {
    const heard: unknown[] = [];
    const view = await render(Probe, { inputs: { label: 'Send' }, outputs: { chosen: (v) => heard.push(v) } });
    const button = view.get<HTMLButtonElement>('button');
    expect(button.textContent?.trim()).toBe('Send');
    button.click();
    expect(heard).toEqual(['Send']);

    await view.set({ label: 'Save' });
    expect(button.textContent?.trim()).toBe('Save');
    await expect(view.set({ other: 1 })).rejects.toThrow('render()');
    expect(() => view.get('input')).toThrow('0 elements');
  });

  it('send keys and report when one was taken (TM-041)', () => {
    const element = document.createElement('div');
    element.addEventListener('keydown', (event) => event.key === 'Escape' && event.preventDefault());
    expect(press(element, 'Escape')).toBe(false);
    expect(press(element, 'a', { ctrlKey: true })).toBe(true);
  });
});
