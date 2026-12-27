import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  it('names the product in its main heading', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toBe('Tutti Mail');
  });
});
