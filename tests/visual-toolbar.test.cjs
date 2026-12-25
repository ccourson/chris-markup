'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const js=fs.readFileSync('app.js','utf8');
const html=fs.readFileSync('index.html','utf8');
// Both panels have toolbars regardless of which view is selected.
assert.equal((html.match(/class="toolbar" role="toolbar"/g)||[]).length,2);
assert.doesNotMatch(html,/class="toolbar"[^>]*\bhidden\b/);
assert.match(js,/p\.toolbar\.hidden=false/);
assert.match(js,/if\(state\.modes\[p\.format\]==='visual'\)\{applyVisualCommand\(p,cmd\);return;\}/);
assert.match(js,/if\(p\.visual\.innerHTML!==before\)update\(p\.format,'visual'\)/);
// Verify the HTML insertion templates treat selected text as literal content.
const esc=js.match(/const escapeHtml = [^\n]+/)[0];
const fn=js.match(/function visualInsertMarkup\(cmd,selected\)\{[\s\S]*?\n\}/)[0];
const insert=vm.runInNewContext(esc+'\n'+fn+'\nvisualInsertMarkup');
assert.equal(insert('code','<x> & y'),'<code>&lt;x&gt; &amp; y</code>');
assert.equal(insert('pre','a\nb'),'<pre><code>a\nb</code></pre>');
assert.match(insert('task','<First>\nSecond'),/<li><input type="checkbox" contenteditable="false"> &lt;First&gt;<\/li><li><input type="checkbox" contenteditable="false"> Second<\/li>/);
assert.match(insert('table',''),/<thead><tr><th>Column 1<\/th><th>Column 2<\/th>/);
assert.equal(insert('unknown',''),null);
assert.match(js,/range\.cloneRange\(\)/);
assert.match(js,/r\.deleteContents\(\)/);
assert.match(js,/tailRange\.extractContents\(\)/);
assert.match(js,/replacedBlocks[\s\S]*?oldBlock\.remove\(\)/);
assert.equal(insert('hr',''),'<hr>');

console.log('Visual toolbar routing and insertion templates: OK');
