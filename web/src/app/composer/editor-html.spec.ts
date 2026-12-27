import { toEditor } from './editor-html';

describe('the composer editor', () => {
  it('keeps formatting and drops whatever could run or load', () => {
    const html = toEditor(
      '<p onclick="x()"><b>Bold</b><script>x()</script><img src="/elsewhere.png"><a href="javascript:x()">no</a></p>' +
        '<form><input></form><img src="cid:one">',
      () => 'blob:one',
    );
    expect(html).toContain('<b>Bold</b>');
    expect(html).toContain('<img src="blob:one" alt="" data-cid="one">');
    expect(html).not.toMatch(/onclick|script|elsewhere|javascript|<form|<input/);
  });
});
