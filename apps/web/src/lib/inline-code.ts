/**
 * Escapes HTML special characters and renders inline backtick code spans (`code`)
 * as styled <code class="wn-inline-code"> elements safely (XSS-proof).
 */
export function renderInlineCode(raw: string): string {
  const escaped = raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  return escaped.replace(/`([^`]+)`/g, '<code class="wn-inline-code">$1</code>');
}
