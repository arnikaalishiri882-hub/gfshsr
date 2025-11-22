// MathLab — mobile-friendly, multiple sets, venn & axis (ASCII-like) display
let sets = []; // { id, type: 'numbers'|'symbolic'|'text'|'empty', raw, list[] }
const resultEl = () => document.getElementById('result');
const stepEl = () => document.getElementById('step');
const vennEl = () => document.getElementById('venn');
const vennContainer = () => document.getElementById('vennContainer');

function changeTheme(){
  const t = document.getElementById('themeSelector').value;
  document.body.className = t;
}

/* ---------- Keyboard handlers (touch-friendly) ---------- */
const keyboard = document.getElementById('keyboard');
const keyboardBtn = document.getElementById('keyboardBtn');

function toggleKeyboard(){
  if(keyboard.style.display === 'block'){ keyboard.style.display = 'none'; keyboard.setAttribute('aria-hidden','true'); }
  else { keyboard.style.display = 'block'; keyboard.setAttribute('aria-hidden','false'); }
}
keyboardBtn.addEventListener('click', toggleKeyboard);
keyboard.addEventListener('click', function(e){
  const btn = e.target.closest('button[data-ch]');
  if(!btn) return;
  const ch = btn.dataset.ch;
  const active = document.activeElement;
  if(active && (active.tagName==='INPUT' || active.tagName==='TEXTAREA')){
    const s = active.selectionStart || 0;
    active.value = active.value.slice(0,s) + (ch===' ' ? ' ' : ch) + active.value.slice(active.selectionEnd || s);
    active.selectionStart = active.selectionEnd = s + (ch===' ' ? 1 : ch.length);
    active.focus();
  }
});
document.getElementById('kbd-space').addEventListener('click', ()=> {
  const active = document.activeElement;
  if(active && (active.tagName==='INPUT' || active.tagName==='TEXTAREA')) active.value += ' ';
});
document.getElementById('kbd-back').addEventListener('click', ()=> {
  const active = document.activeElement;
  if(active && (active.tagName==='INPUT' || active.tagName==='TEXTAREA')){
    const pos = active.selectionStart || active.value.length;
    if(pos>0){
      active.value = active.value.slice(0,pos-1) + active.value.slice(active.selectionEnd || pos);
      active.selectionStart = active.selectionEnd = pos-1;
    }
    active.focus();
  }
});
document.getElementById('kbd-close').addEventListener('click', ()=>{ keyboard.style.display='none'; });

/* ---------- Step flow: ask count, get sets ---------- */
function startCount(){
  stepEl().innerHTML = `
    <p>تعداد مجموعه‌ها را وارد کنید (حداکثر 6):</p>
    <input id="countInput" type="number" min="1" max="6" value="2" />
    <div style="margin-top:10px"><button onclick="getSets()">ثبت تعداد</button></div>
  `;
}

function getSets(){
  const n = Math.max(0, Math.min(6, Number(document.getElementById('countInput').value || 0)));
  if(n<=0) return;
  let html = `<p>برای هر مجموعه: نوع را انتخاب و محتوا را وارد کنید</p>`;
  for(let i=0;i<n;i++){
    html += `<div class="card" style="margin-bottom:8px">
      <p><b>مجموعه ${i+1}</b></p>
      <select id="type${i}">
        <option value="numbers">اعضای عددی (مثال: 1,2,3)</option>
        <option value="symbolic">نمادین (مثال: {x | 2 &lt; x &lt; 12})</option>
        <option value="text">عبارتی/کلامی (مثال: اعداد زوج بین 2 تا 20)</option>
      </select>
      <div style="height:8px"></div>
      <input id="val${i}" placeholder="محتوا..." autocomplete="off" />
    </div>`;
  }
  html += `<div><button onclick="saveSets(${n})">ثبت مجموعه‌ها</button></div>`;
  stepEl().innerHTML = html;
  // focus first input for mobile keyboard
  setTimeout(()=>document.getElementById('val0')?.focus(),120);
}

function saveSets(n){
  sets = [];
  for(let i=0;i<n;i++){
    const type = document.getElementById('type'+i).value;
    const raw = (document.getElementById('val'+i).value || '').trim();
    sets.push(parseSet(raw, type, i));
  }
  stepEl().innerHTML = `<p>✅ مجموعه‌ها ثبت شدند. اکنون از بخش عملیات استفاده کنید.</p>
    <div class="action-row"><button onclick="showOperations()">نمایش عملیات</button></div>`;
  resultEl().innerHTML = '';
  vennContainer().style.display = 'none';
}

/* ---------- parsing helper ---------- */
function parseSet(raw, type, id){
  if(!raw) return {id,type:'empty',raw:'∅',list:[]};
  if(type==='numbers'){
    // try to parse numeric list or range like 2-10 or 2..10
    const list = raw.split(',').map(s=>s.trim()).filter(Boolean);
    // convert numeric tokens to numbers if possible
    const parsedList = list.map(t=>{
      const num = Number(t);
      return isFinite(num) ? String(num) : t;
    });
    return {id,type:'numbers',raw, list:parsedList};
  }
  if(type==='symbolic'){
    return {id,type:'symbolic',raw, list:[]};
  }
  // text (natural language): try quick patterns: even/odd or range "بین X تا Y"
  // we'll store raw and try to extract list on demand
  return {id,type:'text',raw, list:[]};
}

/* ---------- show operations ---------- */
function showOperations(){
  if(sets.length===0){ stepEl().innerHTML = `<p>ابتدا مجموعه‌ها را وارد کنید.</p><div><button onclick="startCount()">وارد کردن مجموعه‌ها</button></div>`; return; }
  stepEl().innerHTML = `
    <p>عملیات را انتخاب کنید (برای عملیات چندمجموعه‌ای، چند مجموعه را انتخاب کنید):</p>
    <div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:8px">
      <button onclick="opMulti('union')">∪ اجتماع</button>
      <button onclick="opMulti('inter')">∩ اشتراک</button>
      <button onclick="opMulti('diff')">− تفاضل (A \\ B)</button>
      <button onclick="opSingle('subset')">⊂ زیرمجموعه‌ها</button>
      <button onclick="opMulti('venn')">🔵 نمودار ون</button>
      <button onclick="opMulti('axis')">📈 نمایش روی محور</button>
      <button onclick="showSets()">نمایش مجموعه‌ها</button>
    </div>
    <div id="selectArea"></div>
  `;
  renderSelectArea();
}

function renderSelectArea(){
  const area = document.getElementById('selectArea');
  if(!area) return;
  let html = `<p>مجموعه‌ها: (برای انتخاب چندتایی تیک بزنید)</p><div style="display:flex;flex-direction:column;gap:6px">`;
  sets.forEach((s,i)=>{
    html += `<label style="display:flex;gap:8px;align-items:center">
      <input type="checkbox" data-index="${i}" class="set-checkbox"/> مجموعه ${i+1}: <span style="margin-inline-start:6px;color:#333">${escapeHtml(s.raw||'∅')}</span>
    </label>`;
  });
  html += `</div>`;
  area.innerHTML = html;
  // make checkboxes touch-friendly
  document.querySelectorAll('.set-checkbox').forEach(cb=>{
    cb.addEventListener('touchstart', ()=>{ cb.checked = !cb.checked; });
  });
}

/* ---------- operations helpers ---------- */
function getCheckedIndexes(){
  return Array.from(document.querySelectorAll('.set-checkbox:checked')).map(el=>Number(el.dataset.index));
}

/* multi-set operations (union/inter/diff/venn/axis) */
function opMulti(op){
  const idxs = getCheckedIndexes();
  if(idxs.length < (op==='venn' ? 2 : 2)){ // require at least 2
    resultEl().innerHTML = `<p>لطفاً حداقل دو مجموعه را انتخاب کنید.</p>`; return;
  }
  if(op==='union') return doUnion(idxs);
  if(op==='inter') return doInter(idxs);
  if(op==='diff') return doDiff(idxs); // interpret as A \ B where first two selected used
  if(op==='venn') return doVenn(idxs);
  if(op==='axis') return doAxis(idxs);
}

function opSingle(op){
  if(op==='subset') {
    // ask user which single set
    let html = `<p>کدام مجموعه را برای زیرمجموعه‌ها می‌خواهید؟</p><div style="display:flex;flex-direction:column;gap:6px">`;
    sets.forEach((s,i)=> html += `<button onclick="showSubsets(${i})">مجموعه ${i+1}</button>`);
    html += `</div>`;
    resultEl().innerHTML = html;
  }
}

/* parse / expand helpers for text symbolic sets (basic) */
function expandIfText(s){
  // if already has list return
  if(s.list && s.list.length) return s.list;
  if(s.type==='numbers' && s.list) return s.list;
  if(s.type==='symbolic') return []; // symbolic: cannot enumerate
  if(s.type==='text'){
    // try quick patterns: "اعداد زوج بین X تا Y" or "زوج بین X و Y"
    const t = s.raw;
    const mEven = t.match(/زوج.*?(\d+).*?(\d+)/);
    if(mEven){
      const a = Number(mEven[1]), b = Number(mEven[2]);
      const arr = [];
      for(let i=Math.min(a,b); i<=Math.max(a,b); i++) if(i%2===0) arr.push(String(i));
      return arr;
    }
    const mOdd = t.match(/فرد.*?(\d+).*?(\d+)/);
    if(mOdd){
      const a = Number(mOdd[1]), b = Number(mOdd[2]);
      const arr = [];
      for(let i=Math.min(a,b); i<=Math.max(a,b); i++) if(i%2!==0) arr.push(String(i));
      return arr;
    }
    const mRange = t.match(/(\d+)\s*[\-–]\s*(\d+)/) || t.match(/(\d+)\s*تا\s*(\d+)/);
    if(mRange){
      const a=Number(mRange[1]), b=Number(mRange[2]);
      const arr=[]; for(let i=Math.min(a,b); i<=Math.max(a,b); i++) arr.push(String(i));
      return arr;
    }
    // fallback: try comma-separated numbers inside
    const rawList = s.raw.split(',').map(x=>x.trim()).filter(Boolean);
    const onlyNums = rawList.every(x=>!isNaN(Number(x)));
    if(onlyNums) return rawList.map(x=>String(Number(x)));
    return []; // can't expand
  }
  return [];
}

/* ---------- implementation: union / inter / diff ---------- */
function doUnion(idxs){
  const setLists = idxs.flatMap(i=> expandIfText(sets[i]) || []);
  const uniq = Array.from(new Set(setLists));
  showResultSymbolic(uniq, `اجتماع (${idxs.map(i=>'S'+(i+1)).join(',')})`);
}
function doInter(idxs){
  if(idxs.length===0) return;
  let common = expandIfText(sets[idxs[0]]) || [];
  for(let k=1;k<idxs.length;k++){
    const listk = expandIfText(sets[idxs[k]]) || [];
    common = common.filter(x=> listk.includes(x));
  }
  showResultSymbolic(common, `اشتراک (${idxs.map(i=>'S'+(i+1)).join(',')})`);
}
function doDiff(idxs){
  // interpret A \ (B∪C∪...)
  const A = expandIfText(sets[idxs[0]]) || [];
  const rest = idxs.slice(1).flatMap(i=> expandIfText(sets[i]) || []);
  const restSet = new Set(rest);
  const res = A.filter(x=> !restSet.has(x));
  showResultSymbolic(res, `تفاضل S${idxs[0]+1} \\ {${idxs.slice(1).map(i=>'S'+(i+1)).join(',')}}`);
}

/* ---------- subsets (power set) ---------- */
function showSubsets(index){
  const arr = expandIfText(sets[index]) || [];
  const subs = [[]];
  for(const el of arr){
    const len = subs.length;
    for(let i=0;i<len;i++) subs.push([...subs[i], el]);
  }
  const mapped = subs.map(s=>`{${s.join(', ')}}`);
  resultEl().innerHTML = `<h3>زیرمجموعه‌ها S${index+1}</h3><pre>${mapped.join('\n')}</pre>`;
}

/* ---------- venn drawing (supports up to 3 sets) ---------- */
function doVenn(idxs){
  const svg = vennEl();
  svg.innerHTML = '';
  vennContainer().style.display = 'block';

  // limit to 3 sets visually
  const chosen = idxs.slice(0,3);
  const colors = ['rgba(255,0,0,0.25)','rgba(0,0,255,0.25)','rgba(0,200,0,0.25)'];
  const positions = [{cx:120,cy:100},{cx:210,cy:100},{cx:165,cy:60}];

  // draw circles
  chosen.forEach((i,idx)=>{
    const c = document.createElementNS('http://www.w3.org/2000/svg','circle');
    c.setAttribute('cx', positions[idx].cx);
    c.setAttribute('cy', positions[idx].cy);
    c.setAttribute('r', 70);
    c.setAttribute('fill', colors[idx]);
    svg.appendChild(c);
  });

  // compute compartments text
  const lists = chosen.map(i=> expandIfText(sets[i]) || []);
  // show labels under diagram: S1: {...}
  let labels = '';
  chosen.forEach((i,idx)=> labels += `S${i+1}: {${(lists[idx].length?lists[idx].join(', '):'...')}}\n`);

  // put textual summary under venn
  resultEl().innerHTML = `<h3>نمودار ون (خلاصه)</h3><pre>${labels}</pre>`;
}

/* ---------- axis display (ASCII-like) ---------- */
function doAxis(idxs){
  // combine all expanded numbers if numeric
  const points = idxs.flatMap(i => expandIfText(sets[i]) || []).map(x=>Number(x)).filter(n=>!isNaN(n));
  if(points.length===0){
    resultEl().innerHTML = `<p>نمایش محور برای این مجموعه‌ها ممکن نیست (نیاز به اعضای عددی یا بازه مشخص).</p>`;
    return;
  }
  const mn = Math.min(...points), mx = Math.max(...points);
  // build simple ASCII axis
  const width = Math.min(60, Math.max(20, mx - mn + 1));
  const scale = (mx - mn) === 0 ? 1 : (width-1) / (mx - mn);
  let axis = '';
  // axis line with positions marked
  for(let x = 0; x <= width; x++){
    axis += '-';
  }
  axis += '\n';
  // markers
  let marks = new Array(width+1).fill(' ');
  points.forEach(p=>{
    const pos = Math.round((p - mn) * scale);
    marks[pos] = '*';
  });
  axis += marks.join('') + '\n';
  axis += `${mn}`.padEnd(10,' ') + `${mx}`.padStart(10,' ');
  resultEl().innerHTML = `<h3>نمایش روی محور</h3><pre style="font-family:monospace">${axis}</pre>`;
}

/* ---------- show sets ---------- */
function showSets(){
  let html = '<h3>مجموعه‌ها ثبت شده</h3>';
  sets.forEach((s,i)=> html += `<p><b>S${i+1}:</b> ${escapeHtml(s.raw||'∅')} — نوع: ${s.type}</p>`);
  resultEl().innerHTML = html;
}

/* ---------- utilities ---------- */
function escapeHtml(s){ return String(s).replace(/[&<>"]/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;' }[c])); }

/* initialize small demo if needed */
window.addEventListener('load', ()=>{ /* nothing auto */ });
