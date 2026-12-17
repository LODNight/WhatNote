import { describe, expect, it } from 'vitest';
import { renderInlineCode } from './inline-code';

describe('renderInlineCode', () => {
  it('converts backtick spans to styled code tags', () => {
    const out = renderInlineCode('Trả đúng `GET/POST/PATCH/DELETE` và `Cache-Control`.');
    expect(out).toBe(
      'Trả đúng <code class="wn-inline-code">GET/POST/PATCH/DELETE</code> và <code class="wn-inline-code">Cache-Control</code>.'
    );
  });

  it('escapes HTML tags to prevent XSS', () => {
    const out = renderInlineCode('Thẻ `<main>` và <script>alert(1)</script>');
    expect(out).toContain('<code class="wn-inline-code">&lt;main&gt;</code>');
    expect(out).not.toContain('<script>');
  });
});
