'use strict';

const $ = (selector, root=document) => root.querySelector(selector);
const $$ = (selector, root=document) => [...root.querySelectorAll(selector)];
const escapeHtml = value => String(value).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
const example = [
  '# Welcome to Chris Markup',
  '',
  'An editor for the way **you** work. Edit Markdown or HTML, and see your changes on the other side.',
  '',
  '## Try it out',
  '',
  '- [x] GitHub-flavored Markdown',
  '- [x] Two-way HTML conversion',
  '- [ ] Your next great project',
  '',
  '> Good tools make the work feel a little more like play.',
  '',
  '## A little code',
  '',
  '```javascript',
  'const message = "Hello, world!";',
  'console.log(message);',
  '```',
  '',
  '## Project notes',
  '',
  '| Feature | Status |',
  '| --- | --- |',
  '| Markdown | Ready |',
  '| HTML | Ready |',
  '| Visual editing | Ready |',
  '',
  'Try switching either panel to **Source** or **Visual**.',
  ''
].join('\n');
const STORAGE = 'chris-markup-v1';
const markedOptions = { gfm:true, breaks:false, async:false };
function markdownToHtml(md) {
  return marked.parse(md, markedOptions);
}
const allowedTags = new Set('a abbr b blockquote br caption code dd del details div dl dt em h1 h2 h3 h4 h5 h6 hr i img input kbd li mark ol p pre s samp small span strike strong sub summary sup table tbody td th thead tfoot tr u ul var wbr'.split(' '));
const dropTags = new Set('script style iframe object embed link meta title head base form button select option textarea audio video source svg math canvas template'.split(' '));
const safeAttrs = new Set('href src alt title start reversed colspan rowspan align class type checked disabled open'.split(' '));
function safeUrl(value, isImage=false) {
  const clean=String(value).replace(/[\u0000-\u0020\u007f]+/g,'');
  if (!clean) return false;
  if (/^\/\//.test(clean)) return true;
  const scheme = clean.match(/^([a-z][a-z0-9+.-]*):/i);
  if (!scheme) return !clean.startsWith('\\');
  return (isImage ? /^https?$/i : /^(https?|mailto|tel)$/i).test(scheme[1]);
}
function sanitizeHtml(html) {
  const t=document.createElement('template');
  // Parse in an inert template; no untrusted markup is inserted before filtering.
  t.innerHTML=html;
  for(const el of [...t.content.querySelectorAll('*')]){
    if (!t.content.contains(el)) continue;
    const name=el.localName.toLowerCase();
    if(dropTags.has(name) || el.namespaceURI!=='http://www.w3.org/1999/xhtml'){el.remove();continue;}
    if(!allowedTags.has(name)){el.replaceWith(...el.childNodes);continue;}
    if(name==='input' && el.getAttribute('type')?.toLowerCase()!=='checkbox'){el.remove();continue;}
    for(const attr of [...el.attributes]){
      const k=attr.name.toLowerCase();
      if(!safeAttrs.has(k) || (k==='href' && (name!=='a'||!safeUrl(attr.value))) || (k==='src' && (name!=='img'||!safeUrl(attr.value,true))) || (k==='class' && !(name==='code' && /^language-[\w+-]+$/.test(attr.value))) || (['type','checked','disabled'].includes(k) && name!=='input')) el.removeAttribute(attr.name);
    }
    if(name==='img'){el.setAttribute('referrerpolicy','no-referrer');el.setAttribute('loading','lazy');}
    if(name==='input'){el.removeAttribute('disabled');el.setAttribute('contenteditable','false');}
    if(name==='a')el.removeAttribute('target');
  }
  return t.innerHTML;
}
const blockTags=new Set('address article aside blockquote details dialog div dl fieldset figure figcaption footer form h1 h2 h3 h4 h5 h6 header hr main nav ol p pre section table ul'.split(' '));
const escMd = s => String(s).replace(/([\\`*_{}\[\]<>])/g,'\\$1').replace(/~~/g,'\\~\\~');
const codeInline = s => {
  const max=Math.max(0,...[...s.matchAll(/`+/g)].map(m=>m[0].length));
  const fence='`'.repeat(max+1);
  const pad=/^[` ]|[` ]$/.test(s)?' ':'';
  return fence+pad+s+pad+fence;
};
const destination = s => /[\s()<>]/.test(s) ? '<'+s.replace(/>/g,'%3E')+'>' : s;
const mdTitle = s => s ? ' "'+s.replace(/"/g,'\\"')+'"' : '';
function htmlToMarkdown(html) {
  const t=document.createElement('template');
  // For whole HTML documents convert only the body (document metadata is not Markdown).
  if(/<!doctype\s|<html[\s>]|<body[\s>]/i.test(html)){
    const d=new DOMParser().parseFromString(html,'text/html');t.innerHTML=d.body.innerHTML;
  } else t.innerHTML=html;
  const ctx={};
  function children(node, c=ctx){return [...node.childNodes].map(n=>convert(n,c)).join('');}
  function inline(node){return children(node,{inline:true}).trim();}
  function raw(node,c){return c.inline?node.outerHTML:'\n\n'+node.outerHTML+'\n\n';}
  function hasExtra(el,allowed=[]){return [...el.attributes].some(a=>!allowed.includes(a.name.toLowerCase()));}
  function wrap(node,c,prefix,suffix=prefix){
    const s=children(node,{...c,inline:true});
    if(!s.trim())return s;
    const lead=s.match(/^\s*/)[0],trail=s.match(/\s*$/)[0];
    return lead+prefix+s.trim()+suffix+trail;
  }
  function list(el){
    const ordered=el.localName==='ol';let number=Number(el.getAttribute('start')||1)||1;
    if(el.hasAttribute('reversed'))return raw(el,ctx);
    return '\n\n'+[...el.children].filter(n=>n.localName==='li').map(li=>{
      if(hasExtra(li,['class']))return raw(li,ctx).trim();
      let task='';const parts=[];
      for(const node of li.childNodes){
        if(node.nodeType===1 && node.localName==='input' && node.type==='checkbox'){
          task=node.checked||node.hasAttribute('checked')?'[x] ':'[ ] ';continue;
        }
        if(node.nodeType===1 && node.localName==='p' && node.firstElementChild?.localName==='input' && node.firstElementChild.type==='checkbox'){
          const copy=node.cloneNode(true),ch=copy.firstElementChild;task=ch.hasAttribute('checked')?'[x] ':'[ ] ';ch.remove();parts.push(convert(copy,{}));continue;
        }
        parts.push(convert(node,{}));
      }
      const lead=ordered?(number++)+'. ':'- ';
      const desc=task+parts.join('').trim();
      return lead+desc.split('\n').map((s,i)=>i?' '.repeat(lead.length)+s:s).join('\n');
    }).join('\n')+'\n\n';
  }
  function table(el,c) {
    const rows=[...el.querySelectorAll('tr')];
    if(!rows.length || el.querySelector('caption, [rowspan], [colspan]') || hasExtra(el))return raw(el,c);
    const cells=rows.map(r=>[...r.children].filter(n=>/^(td|th)$/.test(n.localName)));
    const count=cells[0].length;
    if(!count || cells.some(r=>r.length!==count) || cells[0].some(n=>n.localName!=='th') || cells.slice(1).some(r=>r.some(n=>n.localName!=='td')) || el.querySelector('td p, td div, td ul, td ol, td table, th p'))return raw(el,c);
    const textCell=n=>inline(n).replace(/\|/g,'\\|').replace(/\n/g,'<br>');
    const result=[cells[0].map(textCell),cells[0].map(n=>{
      switch(n.getAttribute('align')||n.style.textAlign){case'center':return ':---:';case'right':return '---:';case'left':return ':---';default:return '---';}
    }),...cells.slice(1).map(r=>r.map(textCell))];
    return '\n\n'+result.map(r=>'| '+r.join(' | ')+' |').join('\n')+'\n\n';
  }
  function convert(node,c={}){
    if(node.nodeType===8)return c.inline?'<!--'+node.data+'-->':'\n\n<!--'+node.data+'-->\n\n';
    if(node.nodeType===3){
      if(!c.inline && /^\s*$/.test(node.nodeValue) && /\n/.test(node.nodeValue))return '';
      return escMd(node.nodeValue.replace(/[\t\n\r ]+/g,' '));
    }
    if(node.nodeType!==1)return '';
    const tag=node.localName.toLowerCase(),s=()=>children(node,c), para=()=> '\n\n'+inline(node)+'\n\n';
    if(/^h[1-6]$/.test(tag))return hasExtra(node)?raw(node,c):'\n\n'+'#'.repeat(+tag[1])+' '+inline(node)+'\n\n';
    switch(tag){
      case'p':return hasExtra(node)?raw(node,c):para();
      case'div':return hasExtra(node)?raw(node,c):'\n\n'+children(node,{}).trim()+'\n\n';
      case'strong':case'b':return hasExtra(node)?raw(node,c):wrap(node,c,'**');
      case'em':case'i':return hasExtra(node)?raw(node,c):wrap(node,c,'*');
      case's':case'strike':case'del':return hasExtra(node)?raw(node,c):wrap(node,c,'~~');
      case'span':return node.attributes.length?raw(node,c):s();
      case'br':return '  \n';
      case'hr':return hasExtra(node)?raw(node,c):'\n\n---\n\n';
      case'a': {
        const href=node.getAttribute('href');if(href===null||hasExtra(node,['href','title']))return raw(node,c);
        return '['+inline(node)+']('+destination(href)+mdTitle(node.getAttribute('title'))+')';
      }
      case'img': {
        if(hasExtra(node,['src','alt','title','loading','referrerpolicy']))return raw(node,c);
        return '!['+escMd(node.getAttribute('alt')||'')+']('+destination(node.getAttribute('src')||'')+mdTitle(node.getAttribute('title'))+')';
      }
      case'code':return hasExtra(node)?raw(node,c):codeInline(node.textContent);
      case'pre': {
        const code=node.firstElementChild?.localName==='code'?node.firstElementChild:null;
        if(hasExtra(node) || (code&&hasExtra(code,['class'])))return raw(node,c);
        const content=(code||node).textContent.replace(/\n$/,'');const lang=code?.className.match(/(?:^|\s)language-([\w+-]+)/)?.[1]||'';
        const max=Math.max(2,...[...content.matchAll(/`+/g)].map(m=>m[0].length));const fence='`'.repeat(max+1);
        return '\n\n'+fence+lang+'\n'+content+'\n'+fence+'\n\n';
      }
      case'blockquote':return hasExtra(node)?raw(node,c):'\n\n'+children(node,{}).trim().split('\n').map(x=>x?'> '+x:'>').join('\n')+'\n\n';
      case'ul':case'ol':return hasExtra(node,['start','class','reversed'])?raw(node,c):list(node);
      case'table':return table(node,c);
      case'input':return raw(node,c);
      default:return raw(node,c);
    }
  }
  const nodes=[...t.content.childNodes];
  let md=nodes.map(n=>convert(n,{})).join('').trim();
  // Collapse redundant blank lines without altering fenced code or raw HTML internals.
  let isFence=false,fenceChar='',fenceLength=0, blanks=0;
  md=md.split('\n').filter(line=>{
    const m=line.match(/^\s*(`{3,}|~{3,})/);
    if(m){const f=m[1];if(!isFence){isFence=true;fenceChar=f[0];fenceLength=f.length;}else if(f[0]===fenceChar&&f.length>=fenceLength){isFence=false;}blanks=0;return true;}
    if(isFence)return true;
    if(line.trim()===''){blanks++;return blanks<=1;}blanks=0;return true;
  }).join('\n');
  return md?md+'\n':'';
}
function highlightCode(text,format){
  const span=(kind,s)=>'<span class="tok-'+kind+'">'+escapeHtml(s)+'</span>';
  if(format==='html'){
    const re=/<!--[\s\S]*?(?:-->|$)|<![^>]*>|<\/?[\w:-]+(?:\s+(?:"[^"]*"|'[^']*'|[^>"'])*?)?\s*\/?>|&(?:#\d+|#x[\da-f]+|\w+);/gi;
    let out='',last=0;
    for(const m of text.matchAll(re)){
      out+=escapeHtml(text.slice(last,m.index));const token=m[0];last=m.index+token.length;
      if(token.startsWith('<!--')){out+=span('comment',token);continue;}
      if(token.startsWith('&')){out+=span('code',token);continue;}
      const tags=token.match(/^(<\/?[\w:!-]+)([\s\S]*?)(\/?>)$/);
      if(!tags){out+=span('mark',token);continue;}
      out+=span('mark',tags[1]);
      let rest=tags[2],p=0;
      for(const a of rest.matchAll(/("[^"]*"|'[^']*')|([\w:-]+)(?=\s*=)/g)){
        out+=escapeHtml(rest.slice(p,a.index))+span(a[1]?'string':'key',a[0]);p=a.index+a[0].length;
      }
      out+=escapeHtml(rest.slice(p))+span('mark',tags[3]);
    }
    return out+escapeHtml(text.slice(last));
  }
  let fence=null;
  return text.split('\n').map(line=>{
    const f=line.match(/^\s*(`{3,}|~{3,})/);
    if(f){if(!fence)fence=f[1];else if(f[1][0]===fence[0]&&f[1].length>=fence.length)fence=null;return span('key',line);}
    if(fence)return span('code',line);
    if(/^\s*#{1,6}\s/.test(line))return span('mark',line);
    if(/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line))return span('mark',line);
    const re=/(<!--.*?-->)|(`+[^`]+`+)|(!?\[[^\]]*\]\([^)]*\))|(\*\*[^*]+\*\*|__[^_]+__|\*[^*]+\*|_[^_]+_|~~[^~]+~~)|(^\s*(?:[-+*]|\d+[.)])\s+(?:\[[ xX]\]\s*)?|^\s*>+\s?|\|)/g;
    let out='',last=0;
    for(const m of line.matchAll(re)){out+=escapeHtml(line.slice(last,m.index))+span(m[1]?'comment':m[2]?'code':m[3]?'link':m[4]?'key':'mark',m[0]);last=m.index+m[0].length;}
    return out+escapeHtml(line.slice(last));
  }).join('\n');
}
const state={md:example,html:markdownToHtml(example),modes:{md:'source',html:'visual'},name:'untitled',theme:'light',split:50,last:'',};
try{const saved=JSON.parse(localStorage.getItem(STORAGE)||'null');if(saved&&typeof saved.md==='string'&&typeof saved.html==='string'){Object.assign(state,saved);state.modes={md:saved.modes?.md==='visual'?'visual':'source',html:saved.modes?.html==='source'?'source':'visual'};}}catch{}
const panels={};
let saveTimer,toastTimer;
function toast(message){const el=$('#toast');el.textContent=message;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{el.hidden=true;},2200);}
function save(){clearTimeout(saveTimer);try{localStorage.setItem(STORAGE,JSON.stringify(state));$('#save-state').textContent='Draft saved locally';}catch{$('#save-state').textContent='Local autosave unavailable';}}
function scheduleSave(){clearTimeout(saveTimer);$('#save-state').textContent='Saving draft…';saveTimer=setTimeout(save,220);}
window.addEventListener('pagehide',save);
function stats(){
  for(const format of ['md','html']){
    const p=panels[format];const lines=state[format].split('\n').length;
    p.stats.textContent=lines+' '+(lines===1?'line':'lines')+' · '+state[format].length.toLocaleString()+' chars';
  }
  const template=document.createElement('template');template.innerHTML=sanitizeHtml(state.html);
  const words=template.content.textContent.trim().split(/\s+/).filter(Boolean).length;
  $('#document-stats').textContent=words.toLocaleString()+' '+(words===1?'word':'words');
}
function alignScroll(p){
  // The textarea owns scrolling. Translate the other layers rather than
  // scrolling them independently (their native scroll ranges can differ).
  const x=p.input.scrollLeft, y=p.input.scrollTop;
  const content=p.highlight.firstElementChild;
  if(content)content.style.transform='translate('+(-x)+'px, '+(-y)+'px)';
  p.numbers.firstElementChild.style.transform='translateY('+(-y)+'px)';
}
function updateSource(p){
  if(p.input.value!==state[p.format])p.input.value=state[p.format];
  p.highlight.innerHTML='<span class="highlight-content">'+highlightCode(p.input.value,p.format)+'\n</span>';
  p.numbers.firstElementChild.textContent=Array.from({length:p.input.value.split('\n').length},(_,i)=>i+1).join('\n')+'\n';
  alignScroll(p);
}
function updateVisual(p){
  const html=p.format==='md'?markdownToHtml(state.md):state.html;
  let content=html;
  if(/<!doctype\s|<html[\s>]|<body[\s>]/i.test(html))content=new DOMParser().parseFromString(html,'text/html').body.innerHTML;
  p.visual.innerHTML=sanitizeHtml(content);
  p.visualRange=null;
  refreshVisualToolbar(p);
}
function renderPanel(p){
  const mode=state.modes[p.format];
  p.source.hidden=mode!=='source';p.visual.hidden=mode!=='visual';
  p.toolbar.hidden=false;
  p.toolbar.setAttribute('aria-label',(p.format==='md'?'Markdown':'HTML')+' '+mode+' formatting');
  if(mode==='source')refreshVisualToolbar(p);
  $$('[data-mode]',p.root).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
  $('.footer-mode',p.root).textContent=(p.format==='md'?'Markdown':'HTML')+' '+mode+(mode==='visual'?' · Editable':'');
  if(mode==='source')updateSource(p);else updateVisual(p);
}
function update(format,mode,source){
  if(mode==='visual'){
    const visual=panels[format].visual;
    for(const input of $$('input[type=checkbox]',visual))input.toggleAttribute('checked',input.checked);
    source=sanitizeHtml(visual.innerHTML);
    if(format==='md')source=htmlToMarkdown(source);
  }
  state[format]=source;
  const other=format==='md'?'html':'md';
  try{state[other]=format==='md'?markdownToHtml(source):htmlToMarkdown(source);}
  catch(err){$('#sync-detail').textContent='· Conversion paused';console.error(err);scheduleSave();return;}
  const active=panels[format], target=panels[other];
  if(mode==='source')updateSource(active);
  if(state.modes[other]==='source')updateSource(target);else updateVisual(target);
  state.last=format;
  $('#sync-detail').textContent='· '+(format==='md'?'Markdown':'HTML')+' updated';
  stats();scheduleSave();
}
const actions=[
 ['h1','H1','Heading 1'],['h2','H2','Heading 2'],['h3','H3','Heading 3'],'|',
 ['bold','B','Bold (Ctrl+B)'],['italic','I','Italic (Ctrl+I)'],['strike','S','Strikethrough'],'|',
 ['ul','• List','Bulleted list'],['ol','1.','Numbered list'],['task','☑','Task list'],['quote','❞','Blockquote'],'|',
 ['code','`x`','Inline code'],['pre','{ }','Code block'],['link','↗','Link'],['image','▧','Image'],['table','▦','Table'],['hr','—','Horizontal rule']
];
// Source and visual views use the same toolbar, but operate on different
// representations. Remember each pane's own DOM selection independently.
const visualToggleCommands={bold:'bold',italic:'italic',strike:'strikeThrough',ul:'insertUnorderedList',ol:'insertOrderedList'};
const visualBlockCommands={h1:'h1',h2:'h2',h3:'h3',quote:'blockquote'};
function isVisualRange(p,range){
  return !!range && p.visual.contains(range.startContainer) && p.visual.contains(range.endContainer);
}
function currentVisualRange(p){
  const sel=window.getSelection();
  if(!sel||!sel.rangeCount)return null;
  const range=sel.getRangeAt(0);
  return isVisualRange(p,range)?range:null;
}
function rememberVisualSelection(p){
  const range=currentVisualRange(p);
  if(range)p.visualRange=range.cloneRange();
}
function restoreVisualSelection(p,preferred=null){
  let range=preferred||currentVisualRange(p)||p.visualRange;
  if(isVisualRange(p,range))range=range.cloneRange();
  else{range=document.createRange();range.selectNodeContents(p.visual);range.collapse(false);}
  p.visual.focus({preventScroll:true});
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
  p.visualRange=range.cloneRange();
  return range;
}
function refreshVisualToolbar(p){
  const visual=state.modes[p.format]==='visual';
  const range=visual?currentVisualRange(p):null;
  for(const [id,command] of Object.entries(visualToggleCommands)){
    const button=$('[data-command="'+id+'"]',p.toolbar);
    if(!button)continue;
    if(!visual){button.removeAttribute('aria-pressed');continue;}
    let active=false;
    if(range){try{active=document.queryCommandState(command);}catch{}}
    button.setAttribute('aria-pressed',String(active));
  }
}
function runVisualCommand(p,command,value=null,range=null){
  if(state.modes[p.format]!=='visual')return;
  restoreVisualSelection(p,range);
  const before=p.visual.innerHTML;
  p.formatting=true;
  try{
    // Prefer semantic tags rather than inline styles so Markdown can round-trip.
    document.execCommand('styleWithCSS',false,false);
    document.execCommand(command,false,value);
  }catch(err){console.error(err);toast('This formatting action could not be applied.');}
  finally{p.formatting=false;}
  if(p.visual.innerHTML!==before)update(p.format,'visual');
  rememberVisualSelection(p);refreshVisualToolbar(p);
}
// Native insertHTML can turn <code> into a styled span or put a list inside
// a heading. Insert semantic elements directly, splitting paragraph/heading
// ancestors when a block element is inserted.
function insertVisualElements(p,markup,range,block=false){
  if(state.modes[p.format]!=='visual')return;
  const r=restoreVisualSelection(p,range);
  const template=document.createElement('template');
  template.innerHTML=sanitizeHtml(markup);
  const fragment=template.content;
  const first=fragment.firstElementChild,last=fragment.lastChild;
  if(!last)return;
  // A selection covering a complete heading may collapse outside that
  // heading after deletion. Track intersected text blocks for cleanup.
  const replacedBlocks=block?$$('p,h1,h2,h3,h4,h5,h6,pre',p.visual).filter(el=>r.intersectsNode(el)):[];
  r.deleteContents();
  function hasContent(element){
    return !!element.textContent.trim()||!!element.querySelector('img,input,hr,table,ul,ol,pre');
  }
  const node=r.startContainer.nodeType===1?r.startContainer:r.startContainer.parentElement;
  const wrapper=block?node?.closest('p,h1,h2,h3,h4,h5,h6,pre'):null;
  if(wrapper&&wrapper!==p.visual&&p.visual.contains(wrapper)){
    const tailRange=document.createRange();
    tailRange.selectNodeContents(wrapper);
    tailRange.setStart(r.startContainer,r.startOffset);
    const tail=wrapper.cloneNode(false);
    tail.append(tailRange.extractContents());
    const parent=wrapper.parentNode,after=wrapper.nextSibling;
    parent.insertBefore(fragment,after);
    if(hasContent(tail))parent.insertBefore(tail,after);
    if(!hasContent(wrapper))wrapper.remove();
  }else r.insertNode(fragment);
  for(const oldBlock of replacedBlocks){
    if(p.visual.contains(oldBlock)&&!hasContent(oldBlock))oldBlock.remove();
  }
  const caret=document.createRange();
  // Place the caret where further editing is useful.
  const editTarget=first?.matches('table')?first.querySelector('td'):
    first?.matches('ul,ol')?first.querySelector('li'):
    first?.matches('pre')?first.querySelector('code')||first:null;
  if(editTarget){caret.selectNodeContents(editTarget);caret.collapse(false);}
  else if(first?.matches('hr')){
    const paragraph=document.createElement('p');paragraph.append(document.createElement('br'));
    last.after(paragraph);caret.selectNodeContents(paragraph);caret.collapse(true);
  }else{caret.setStartAfter(last);caret.collapse(true);}
  const sel=window.getSelection();sel.removeAllRanges();sel.addRange(caret);
  update(p.format,'visual');rememberVisualSelection(p);refreshVisualToolbar(p);
}
function visualInsertMarkup(cmd,selected){
  const text=escapeHtml(selected||'');
  switch(cmd){
    case'code':return '<code>'+(text||'code')+'</code>';
    case'pre':return '<pre><code>'+(text||'code')+'</code></pre>';
    case'task':return '<ul>'+(selected||'Item').split(/\r?\n/).map(line=>'<li><input type="checkbox" contenteditable="false"> '+escapeHtml(line||'Item')+'</li>').join('')+'</ul>';
    case'table':return '<table><thead><tr><th>Column 1</th><th>Column 2</th></tr></thead><tbody><tr><td>Value</td><td>Value</td></tr></tbody></table>';
    case'hr':return '<hr>';
    default:return null;
  }
}
let insertContext=null;
function openVisualInsert(p,cmd,range){
  const isImage=cmd==='image';
  insertContext={p,cmd,range:range.cloneRange(),selected:range.toString()};
  const title=isImage?'Insert image':'Insert link';
  $('#insert-title').textContent=title;
  $('#insert-submit').textContent=title;
  $('#insert-label-title').textContent=isImage?'Alternative text':'Link text';
  $('#insert-url').value='';
  $('#insert-url').placeholder=isImage?'https://example.com/image.png':'https://example.com';
  $('#insert-label').value=insertContext.selected;
  $('#insert-label').placeholder=isImage?'Describe the image':'Text to display';
  $('#insert-error').hidden=true;
  $('#insert-dialog').showModal();
  $('#insert-url').focus();
}
function closeVisualInsert(){
  const context=insertContext;insertContext=null;
  $('#insert-dialog').close();
  if(context&&state.modes[context.p.format]==='visual')restoreVisualSelection(context.p,context.range);
}
$('#insert-cancel').addEventListener('click',closeVisualInsert);
$('#insert-cancel-top').addEventListener('click',closeVisualInsert);
$('#insert-dialog').addEventListener('cancel',e=>{e.preventDefault();closeVisualInsert();});
$('#insert-form').addEventListener('submit',e=>{
  e.preventDefault();
  if(!insertContext)return;
  const {p,cmd,range,selected}=insertContext;
  const isImage=cmd==='image',url=$('#insert-url').value.trim(),label=$('#insert-label').value;
  if(!safeUrl(url,isImage)){
    $('#insert-error').textContent='Enter a safe '+(isImage?'image URL (HTTPS, HTTP or a relative path).':'URL (HTTPS, HTTP, mailto, tel or a relative path).');
    $('#insert-error').hidden=false;
    return;
  }
  insertContext=null;$('#insert-dialog').close();
  if(!isImage&&selected&&label===selected){
    runVisualCommand(p,'createLink',url,range);
  }else{
    const html=isImage?'<img src="'+escapeHtml(url)+'" alt="'+escapeHtml(label)+'">':'<a href="'+escapeHtml(url)+'">'+escapeHtml(label||url)+'</a>';
    insertVisualElements(p,html,range);
  }
});
function applyVisualCommand(p,cmd){
  const range=restoreVisualSelection(p);
  if(Object.hasOwn(visualToggleCommands,cmd)){
    runVisualCommand(p,visualToggleCommands[cmd],null,range);return;
  }
  if(Object.hasOwn(visualBlockCommands,cmd)){
    runVisualCommand(p,'formatBlock',visualBlockCommands[cmd],range);return;
  }
  if(cmd==='link'||cmd==='image'){openVisualInsert(p,cmd,range);return;}
  const html=visualInsertMarkup(cmd,range.toString());
  if(html!==null)insertVisualElements(p,html,range,cmd!=='code');
}
document.addEventListener('selectionchange',()=>{
  for(const p of Object.values(panels)){
    if(state.modes[p.format]==='visual'){
      if(currentVisualRange(p))rememberVisualSelection(p);
      refreshVisualToolbar(p);
    }
  }
});
function applyCommand(p,cmd){
  if(state.modes[p.format]==='visual'){applyVisualCommand(p,cmd);return;}
  const el=p.input;el.focus();const start=el.selectionStart,end=el.selectionEnd;
  const selected=el.value.slice(start,end);
  let result='',selectFrom=null,selectTo=null;
  let a=start,b=end;
  const wrap=(pre,post,placeholder='text')=>{let s=selected||placeholder;result=pre+s+post;selectFrom=pre.length;selectTo=pre.length+s.length;};
  const block=(str)=>{result=(start>0&&!el.value.slice(0,start).endsWith('\n')?'\n':'')+str+(end<el.value.length&&!el.value.slice(end).startsWith('\n')?'\n':'');};
  if(p.format==='md'){
    switch(cmd){
      case'h1':case'h2':case'h3': {
        a=el.value.lastIndexOf('\n',start-1)+1;b=el.value.indexOf('\n',end);if(b===-1)b=el.value.length;
        const prefix='#'.repeat(+cmd[1])+' ';const old=el.value.slice(a,b).replace(/^#{1,6}\s+/,'')||'Heading';result=prefix+old;selectFrom=prefix.length;selectTo=result.length;break;
      }
      case'bold':wrap('**','**','bold text');break;
      case'italic':wrap('*','*','italic text');break;
      case'strike':wrap('~~','~~','strikethrough');break;
      case'code':wrap('`','`','code');break;
      case'pre':block('```\n'+(selected||'code')+'\n```');break;
      case'ul':case'ol':case'task':case'quote': {
        a=el.value.lastIndexOf('\n',start-1)+1;b=el.value.indexOf('\n',end);if(b===-1)b=el.value.length;
        const lines=el.value.slice(a,b)||'Item';result=lines.split('\n').map((s,i)=>(cmd==='ul'?'- ':cmd==='ol'?(i+1)+'. ':cmd==='task'?'- [ ] ':'> ')+s).join('\n');break;
      }
      case'link':wrap('[','](https://example.com)','link text');break;
      case'image':wrap('![','](https://example.com/image.png)','alt text');break;
      case'table':block('| Column 1 | Column 2 |\n| --- | --- |\n| Value | Value |');break;
      case'hr':block('\n---\n');break;
    }
  }else{
    switch(cmd){
      case'h1':case'h2':case'h3':wrap('<'+cmd+'>','</'+cmd+'>','Heading');break;
      case'bold':wrap('<strong>','</strong>','bold text');break;
      case'italic':wrap('<em>','</em>','italic text');break;
      case'strike':wrap('<del>','</del>','strikethrough');break;
      case'code':wrap('<code>','</code>','code');break;
      case'pre':wrap('<pre><code>','</code></pre>','code');break;
      case'ul':case'ol': {
        const li=(selected||'Item').split('\n').map(s=>'  <li>'+s+'</li>').join('\n');block('<'+cmd+'>\n'+li+'\n</'+cmd+'>');break;
      }
      case'task':block('<ul>\n  <li><input type="checkbox"> '+(selected||'Item')+'</li>\n</ul>');break;
      case'quote':wrap('<blockquote>','</blockquote>','Quote');break;
      case'link':wrap('<a href="https://example.com">','</a>','link text');break;
      case'image':result='<img src="https://example.com/image.png" alt="'+escapeHtml(selected||'alt text')+'">';break;
      case'table':block('<table>\n  <thead>\n    <tr><th>Column 1</th><th>Column 2</th></tr>\n  </thead>\n  <tbody>\n    <tr><td>Value</td><td>Value</td></tr>\n  </tbody>\n</table>');break;
      case'hr':block('<hr>');break;
    }
  }
  if(!result)return;
  el.setRangeText(result,a,b,'end');
  if(selectFrom!==null)el.setSelectionRange(a+selectFrom,a+selectTo);
  update(p.format,'source',el.value);
}
for(const format of ['md','html']){
  const root=$('#panel-'+format);
  const p=panels[format]={format,root,source:$('.source-view',root),input:$('.source-input',root),highlight:$('.highlight',root),numbers:$('.line-numbers',root),visual:$('.visual-content',root),toolbar:$('.toolbar',root),visualRange:null,formatting:false,stats:$('.stats',root)};
  for(const action of actions){
    if(action==='|'){const sep=document.createElement('span');sep.className='toolbar-sep';p.toolbar.append(sep);continue;}
    const [id,label,tip]=action;const button=document.createElement('button');button.type='button';button.dataset.command=id;button.textContent=label;button.title=tip;button.setAttribute('aria-label',tip);button.addEventListener('mousedown',e=>{if(state.modes[format]==='visual')rememberVisualSelection(p);e.preventDefault();});button.addEventListener('click',()=>applyCommand(p,id));p.toolbar.append(button);
  }
  $$('[data-mode]',root).forEach(btn=>btn.addEventListener('click',()=>{const target=btn.dataset.mode;if(state.modes[format]===target)return;state.modes[format]=target;renderPanel(p);scheduleSave();}));
  p.input.addEventListener('input',()=>update(format,'source',p.input.value));
  p.input.addEventListener('scroll',()=>alignScroll(p));
  p.input.addEventListener('keydown',e=>{
    if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();p.input.setRangeText('  ',p.input.selectionStart,p.input.selectionEnd,'end');update(format,'source',p.input.value);}
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&['b','i'].includes(e.key.toLowerCase())){e.preventDefault();applyCommand(p,e.key.toLowerCase()==='b'?'bold':'italic');}
  });
  p.visual.addEventListener('input',()=>{if(!p.formatting)update(format,'visual');rememberVisualSelection(p);refreshVisualToolbar(p);});
  p.visual.addEventListener('focus',()=>refreshVisualToolbar(p));
  p.visual.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&!e.altKey&&['b','i'].includes(e.key.toLowerCase())){
      e.preventDefault();applyVisualCommand(p,e.key.toLowerCase()==='b'?'bold':'italic');
    }
  });
  p.visual.addEventListener('change',e=>{if(e.target.matches('input[type=checkbox]'))update(format,'visual');});
  p.visual.addEventListener('click',e=>{if(e.target.closest('a'))e.preventDefault();});
  p.visual.addEventListener('drop',e=>{e.preventDefault();toast('Paste content to edit the preview.');});
  p.visual.addEventListener('paste',e=>{
    e.preventDefault();const html=e.clipboardData?.getData('text/html');const text=e.clipboardData?.getData('text/plain')||'';
    if(html)document.execCommand('insertHTML',false,sanitizeHtml(html));else document.execCommand('insertText',false,text);
    update(format,'visual');
  });
  $('.copy',root).addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(state[format]);toast((format==='md'?'Markdown':'HTML')+' copied');}
    catch{const t=document.createElement('textarea');t.value=state[format];document.body.append(t);t.select();const ok=document.execCommand('copy');t.remove();toast(ok?'Copied to clipboard':'Unable to copy');}
  });
}
function load(format,text,name){
  state[format]=text;state[format==='md'?'html':'md']=format==='md'?markdownToHtml(text):htmlToMarkdown(text);
  state.name=name;state.last=format;$('#filename').value=name;
  for(const p of Object.values(panels))renderPanel(p);
  $('#sync-detail').textContent='· Document loaded';stats();save();
}
function safeName(){return (state.name.trim()||'untitled').replace(/[<>:"/\\|?*\u0000-\u001F]/g,'-').replace(/\.(md|markdown|html?|txt)$/i,'')||'untitled';}
function download(format){
  const ext=format==='md'?'md':'html';let data=state[format];
  const blob=new Blob([data],{type:format==='md'?'text/markdown;charset=utf-8':'text/html;charset=utf-8'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=safeName()+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Exported '+a.download);
}
let confirmCallback=null;
function confirmReplace(title,text,callback){
  if(!state.md.trim()&&!state.html.trim()){callback();return;}
  const d=$('#confirm-dialog');$('#confirm-title').textContent=title;$('#confirm-text').textContent=text;confirmCallback=callback;d.showModal();
}
$('#confirm-action').addEventListener('click',()=>{const cb=confirmCallback;confirmCallback=null;$('#confirm-dialog').close();cb?.();});
$$('[data-cancel]').forEach(b=>b.addEventListener('click',()=>{$('#confirm-dialog').close();confirmCallback=null;}));
$('#new-document').addEventListener('click',()=>confirmReplace('New document?','This replaces the current draft. Export your work first if you want to keep a copy.',()=>load('md','','untitled')));
$('#example').addEventListener('click',()=>confirmReplace('Load example?','This replaces the current draft with the sample document.',()=>load('md',example,'untitled')));
$('#open-document').addEventListener('click',()=>$('#file-input').click());
$('#file-input').addEventListener('change',async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  if(f.size>2*1024*1024){toast('Please open a text file smaller than 2 MB.');return;}
  try{const text=await f.text();const fmt=/\.html?$/i.test(f.name)||(!/\.(md|markdown)$/i.test(f.name)&&/^\s*(<!doctype html|<html|<body|<h[1-6]>|<p>)/i.test(text))?'html':'md';
    confirmReplace('Open '+f.name+'?','This replaces the current draft with the selected file.',()=>load(fmt,text,f.name.replace(/\.[^.]+$/,'')));
  }catch{toast('Could not open this file.');}
});
$('#filename').addEventListener('input',e=>{state.name=e.target.value;scheduleSave();});
$('#export-toggle').addEventListener('click',()=>{const menu=$('#export-menu');menu.hidden=!menu.hidden;$('#export-toggle').setAttribute('aria-expanded',String(!menu.hidden));});
$$('[data-export]').forEach(b=>b.addEventListener('click',()=>{download(b.dataset.export);$('#export-menu').hidden=true;$('#export-toggle').setAttribute('aria-expanded','false');}));
document.addEventListener('click',e=>{if(!e.target.closest('.menu-anchor')){$('#export-menu').hidden=true;$('#export-toggle').setAttribute('aria-expanded','false');}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){$('#export-menu').hidden=true;$('#export-toggle').setAttribute('aria-expanded','false');}});
function setTheme(theme){state.theme=theme==='dark'?'dark':'light';document.documentElement.dataset.theme=state.theme;$('#theme-toggle').textContent=state.theme==='dark'?'☀':'☾';$('#theme-toggle').title=state.theme==='dark'?'Switch to light theme':'Switch to dark theme';scheduleSave();}
$('#theme-toggle').addEventListener('click',()=>setTheme(state.theme==='dark'?'light':'dark'));
$('#help').addEventListener('click',()=>$('#help-dialog').showModal());
$$('[data-close]').forEach(b=>b.addEventListener('click',()=>$('#help-dialog').close()));
function setSplit(value){state.split=Math.max(25,Math.min(75,Number(value)||50));$('#panes').style.setProperty('--split',state.split+'%');$('#splitter').setAttribute('aria-valuenow',String(Math.round(state.split)));}
$('#reset-layout').addEventListener('click',()=>{setSplit(50);scheduleSave();});
const splitter=$('#splitter');let resizing=false;
splitter.addEventListener('pointerdown',e=>{if(e.button!==0)return;resizing=true;splitter.setPointerCapture(e.pointerId);document.body.style.userSelect='none';});
splitter.addEventListener('pointermove',e=>{if(!resizing)return;const rect=$('#panes').getBoundingClientRect();setSplit((e.clientX-rect.left)/rect.width*100);});
function finishResize(){if(!resizing)return;resizing=false;document.body.style.userSelect='';scheduleSave();}
splitter.addEventListener('pointerup',finishResize);splitter.addEventListener('pointercancel',finishResize);splitter.addEventListener('lostpointercapture',finishResize);
splitter.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setSplit(state.split+(e.key==='ArrowRight'?2:-2));scheduleSave();}});
$('#filename').value=state.name||'untitled';setTheme(state.theme);setSplit(state.split);Object.values(panels).forEach(renderPanel);stats();save();
