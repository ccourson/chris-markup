#!/bin/sh
set -eu
cd "$(dirname "$0")"
for path in index.html style.css app.js vendor/marked.js vendor/marked-LICENSE.md; do
  test -s "$path" || { printf 'Missing: %s\n' "$path" >&2; exit 1; }
done
printf 'Required application assets: OK\n'
if command -v node >/dev/null 2>&1; then
  node --check app.js
  node --check vendor/marked.js
  node tests/source-alignment.test.cjs
  node tests/visual-toolbar.test.cjs
  node - <<'NODE'
const assert = require('node:assert/strict');
const { marked } = require('./vendor/marked.js');
const html = marked.parse('# Heading\n\n**bold** and *italic*.\n\n- [x] Done\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\n~~~js\nconst x = 1;\n~~~', {gfm:true});
for (const fragment of ['<h1>Heading</h1>', '<strong>bold</strong>', '<em>italic</em>', 'checked=', '<table>', 'language-js']) {
  assert.ok(html.includes(fragment), 'Missing: ' + fragment);
}
console.log('JavaScript syntax and Markdown parser smoke test: OK');
NODE
else
  printf 'Node.js not installed; skipped optional JavaScript checks.\n'
fi
