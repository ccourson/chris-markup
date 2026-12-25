'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const css = fs.readFileSync('style.css', 'utf8');
const js = fs.readFileSync('app.js', 'utf8');
// Lock all three layers to the same whole-pixel height; don't alter glyph weight.
assert.match(css, /--source-line-height:\s*\d+px/);
assert.match(css, /\.source-input,\.highlight\{[^}]*line-height:var\(--source-line-height\)/);
assert.match(css, /\.line-numbers div\{[^}]*line-height:var\(--source-line-height\)/);
assert.doesNotMatch(css, /\.tok-mark\{[^}]*font-weight:/);
assert.match(js, /class="highlight-content"/);

// Exercise the shared source-scroll function without requiring a browser.
const fn = js.match(/function alignScroll\(p\)\{[\s\S]*?\n\}/);
assert.ok(fn);
const align = vm.runInNewContext('(' + fn[0] + ')');
for (const format of ['md', 'html']) {
  const content = {style: {}};
  const gutter = {style: {}};
  const p = {format, input: {scrollTop: 4800, scrollLeft: 240},
    highlight: {firstElementChild: content},
    numbers: {firstElementChild: gutter}};
  align(p);
  assert.equal(content.style.transform, 'translate(-240px, -4800px)');
  assert.equal(gutter.style.transform, 'translateY(-4800px)');
  p.input.scrollTop = 0;
  p.input.scrollLeft = 0;
  align(p);
  assert.equal(content.style.transform, 'translate(0px, 0px)');
  assert.equal(gutter.style.transform, 'translateY(0px)');
}
console.log('Source alignment metrics and scroll synchronization: OK');
