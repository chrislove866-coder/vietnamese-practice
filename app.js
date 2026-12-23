const $ = (s, p = document) => p.querySelector(s), $$ = (s, p = document) => [...p.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const L = window.LESSONS, app = $('#app'), CFG = window.CFG || {}, TTS = !!CFG.tts, KEY = CFG.key || 'vnlearn';
const tx = (x, v = st.v) => v === 'S' && x.viS || x.vi; // 依腔調取用詞
const SENTS = L.flatMap(l => l.sents.map(s => ({ ...s, l }))), WORDS = L.flatMap(l => l.words.map(w => ({ ...w, l })));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0;[a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------- 進度（只存這個瀏覽器） ---------- */
// done: 句子 id→1 會了／0 再練；srs: 單字 id→[等級, 下次複習時間]；days: 日期→練習次數；quiz: [答對, 總題數]
const blank = () => ({ v: 'N', r: 1, last: '', done: {}, srs: {}, days: {}, quiz: [0, 0] });
const num = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi;
function clean(o) { // 讀檔與還原都只收認得的欄位
  const c = blank(); if (!o || typeof o !== 'object') return c;
  const sid = new Set(SENTS.map(s => s.id)), wid = new Set(WORDS.map(s => s.id));
  if (o.v === 'S') c.v = 'S'; if ([.6, .8, 1].includes(o.r)) c.r = o.r; if (sid.has(o.last)) c.last = o.last;
  for (const [k, v] of Object.entries(o.done || {})) if (sid.has(k) && (v === 0 || v === 1)) c.done[k] = v;
  for (const [k, v] of Object.entries(o.srs || {})) if (wid.has(k) && Array.isArray(v) && Number.isInteger(v[0]) && num(v[0], 0, 6) && num(v[1], 0, 1e14)) c.srs[k] = [v[0], v[1]];
  for (const [k, v] of Object.entries(o.days || {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && Number.isInteger(v) && num(v, 0, 1e5)) c.days[k] = v;
  if (Array.isArray(o.quiz) && num(o.quiz[0], 0, 1e7) && num(o.quiz[1], o.quiz[0], 1e7)) c.quiz = [o.quiz[0] | 0, o.quiz[1] | 0];
  return c;
}
let st = blank(); try { st = clean(JSON.parse(localStorage.getItem(KEY))); } catch (e) { }
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); return true; } catch (e) { return false; } };
const act = () => { const d = today(); st.days[d] = (st.days[d] || 0) + 1; keep(); };

/* ---------- 聲音 ---------- */
const au = new Audio(); let token = 0, loop = false, ctx = null;
const getCtx = () => ctx || (ctx = new (window.AudioContext || window.webkitAudioContext)());
const file = (id, v = st.v) => `audio/${v}${id}.mp3`, snd = (x, v = st.v) => TTS ? { t: tx(x, v) } : file(x.id, v);
const viVoice = () => window.speechSynthesis && speechSynthesis.getVoices().find(x => /^vi/i.test(x.lang));
const NOVOICE = '這台裝置沒有越南語發音，請改用手機，或在電腦用 Edge 開啟。'; let utter = null;
const say = t => { const m = $('.msg'); if (m) m.textContent = t; };
function speak(t, rate) {
  return new Promise((ok, no) => {
    const v = viVoice(); if (!v) return no(new Error(NOVOICE));
    const u = utter = new SpeechSynthesisUtterance(t); u.voice = v; u.lang = v.lang; u.rate = rate;
    const w = setTimeout(ok, 6000 + t.length * 250 / rate); // 少數手機不會通知唸完
    const t0 = Date.now(); let begun = false; u.onstart = () => begun = true;
    u.onend = () => { clearTimeout(w); !begun && Date.now() - t0 < 150 ? no(new Error('這個瀏覽器唸不出聲音，請改用 Safari、Chrome 或 Edge 開啟，不要在 LINE 裡面直接開。')) : ok(); };
    u.onerror = e => { clearTimeout(w); /cancel|interrupt/.test(e.error) ? ok() : no(new Error('發音失敗，請再按一次。')); };
    speechSynthesis.speak(u);
  });
}
function playOne(src, rate, me) {
  if (src.t) return speak(src.t, rate);
  return new Promise((ok, no) => {
    au.onended = ok; au.onerror = () => no(new Error('聲音檔打不開'));
    au.src = src; au.preservesPitch = au.webkitPreservesPitch = true; au.defaultPlaybackRate = au.playbackRate = rate;
    au.play().catch(e => me === token ? no(e) : ok());
  });
}
async function play(list) {
  halt(); const me = token;
  try {
    do for (const [src, rate = st.r] of list) {
      await playOne(src, rate, me); if (me !== token) return;
      await new Promise(r => setTimeout(r, 350)); if (me !== token) return;
    } while (loop);
  } catch (e) { if (me === token) say(src0(list) ? e.message : '播放失敗：' + e.message); }
}
const src0 = l => !!l[0][0].t;
const halt = () => { token++; au.pause(); if (window.speechSynthesis) speechSynthesis.cancel(); };
function tts(t) { // 沒有真人錄音時用裝置內建越南語
  play([[{ t }]]);
}

/* ---------- 首頁 ---------- */
const due = () => WORDS.filter(w => st.srs[w.id] && st.srs[w.id][1] <= Date.now()), fresh = () => WORDS.filter(w => !st.srs[w.id]);
const known = () => SENTS.filter(s => st.done[s.id] === 1).length;
function home() {
  const n = st.days[today()] || 0, again = SENTS.filter(s => st.done[s.id] === 0).length;
  app.innerHTML = `<h1>今天練習 ${n} 次</h1><p class="sub">建議順序：先複習單字，再跟讀新句，最後做測驗。</p>
  <section class="box"><ul class="todo">
  <li><span>單字卡<span class="sub"> 到期 ${due().length} 個，還沒學 ${fresh().length} 個</span></span><button class="go" data-go="card">開始複習</button></li>
  <li><span>跟讀<span class="sub"> 會了 ${known()}／${SENTS.length} 句，要再練 ${again} 句</span></span><button data-go="lesson">${st.last ? '接續上次' : '開始跟讀'}</button></li>
  <li><span>測驗<span class="sub"> 聽力、聲調、排句子</span></span><button data-go="quiz">做 10 題</button></li></ul></section>
  <h2>課程</h2><section class="box"><ul class="todo">${L.map(l => { const k = l.sents.filter(s => st.done[s.id] === 1).length; return `<li><span>${esc(l.title)}<span class="sub"> ${l.sents.length} 句，${l.words.length} 個單字，會了 ${k} 句</span></span><button data-les="${esc(l.id)}">練習</button></li>`; }).join('')}</ul></section>`;
  $$('[data-go]').forEach(b => b.onclick = () => location.hash = b.dataset.go);
  $$('[data-les]').forEach(b => b.onclick = () => { st.last = L.find(l => l.id === b.dataset.les).sents[0].id; keep(); location.hash = 'lesson'; });
}

/* ---------- 跟讀 ---------- */
let mr = null, stream = null, stopT = 0, mineUrl = null, mineLine = null, teachLine = null, hz = false, hv = false;
const curS = () => SENTS.find(s => s.id === st.last) || SENTS[0];
const line = async buf => { const a = await getCtx().decodeAudioData(buf); return pitchLine(a.getChannelData(0), a.sampleRate); };
function clearMine() { if (mineUrl) URL.revokeObjectURL(mineUrl); mineUrl = mineLine = null; }
function lesson() {
  const s = curS(), i = s.l.sents.findIndex(x => x.id === s.id);
  app.innerHTML = `<select id="les" aria-label="選課程">${L.map(l => `<option value="${esc(l.id)}" ${l === s.l ? 'selected' : ''}>${esc(l.title)}</option>`).join('')}</select>
  <p class="sub">第 ${i + 1}／${s.l.sents.length} 句</p>
  <section class="box"><p class="vi ${hv ? 'hide' : ''}" lang="vi">${esc(tx(s))}</p><p class="zh ${hz ? 'hide' : ''}">${esc(s.zh)}</p><p class="sub ${hz ? 'hide' : ''}">${esc(s.note)}</p>
  <div class="row"><button id="hv" aria-pressed="${hv}">遮住越文</button><button id="hz" aria-pressed="${hz}">遮住中文</button></div>
  <h2>1. ${TTS ? '先聽發音（電腦發音）' : '先聽老師'}</h2><div class="row"><button id="play" class="go">播放</button><button id="nsp">南北輪流聽</button><button id="loop" aria-pressed="${loop}">重複播放</button></div>
  <div class="row">${[[.6, '慢 0.6'], [.8, '稍慢 0.8'], [1, '正常']].map(([r, t]) => `<button data-r="${r}" aria-pressed="${st.r === r}">${t}</button>`).join('')}</div>
  <h2>2. 換你唸</h2><div class="row"><button id="rec" class="rec">${mineUrl ? '重新錄音' : '開始錄音'}</button><button id="mine" ${mineUrl ? '' : 'disabled'}>聽我的</button><button id="ab" ${mineUrl ? '' : 'disabled'}>${TTS ? '示範和我輪流' : '老師和我輪流'}</button></div><p class="msg" role="status"></p>
  <h2>3. ${TTS ? '看你的聲調高低' : '看聲調高低'}</h2><div class="sub key">${TTS ? '' : '<i style="background:var(--main)"></i>老師'}<i style="background:var(--mine)"></i>我　線往上＝音變高</div><canvas id="cv" role="img" aria-label="聲調高低線"></canvas></section>
  <div class="row"><button id="prev">上一句</button><button id="hard" aria-pressed="${st.done[s.id] === 0}">再練</button><button id="ok" aria-pressed="${st.done[s.id] === 1}">會了</button><button id="next">下一句</button></div>`;
  const all = SENTS.findIndex(x => x.id === s.id), nr = f => () => mr ? say('請先停止錄音。') : f();
  const to = x => { halt(); clearMine(); st.last = x.id; keep(); lesson(); scrollTo(0, 0); };
  $('#prev').disabled = !all; $('#next').disabled = all === SENTS.length - 1;
  $('#prev').onclick = nr(() => to(SENTS[all - 1])); $('#next').onclick = nr(() => to(SENTS[all + 1]));
  $('#les').onchange = e => { if (mr) { e.target.value = s.l.id; return say('請先停止錄音。'); } to(L.find(l => l.id === e.target.value).sents[0]); };
  const mark = d => () => { st.done[s.id] = d; act(); $('#ok').setAttribute('aria-pressed', d === 1); $('#hard').setAttribute('aria-pressed', d === 0); };
  $('#ok').onclick = mark(1); $('#hard').onclick = mark(0);
  $('#play').onclick = nr(() => play([[snd(s)]])); $('#nsp').onclick = nr(() => play([[snd(s, 'N')], [snd(s, 'S')]]));
  $('#mine').onclick = nr(() => play([[mineUrl, 1]])); $('#ab').onclick = nr(() => play([[snd(s)], [mineUrl, 1]]));
  $('#loop').onclick = e => { loop = !loop; e.target.setAttribute('aria-pressed', loop); };
  $('#hv').onclick = e => { hv = !hv; e.target.setAttribute('aria-pressed', hv); $('.vi').classList.toggle('hide', hv); };
  $('#hz').onclick = e => { hz = !hz; e.target.setAttribute('aria-pressed', hz); $('.zh').classList.toggle('hide', hz); $('.zh').nextElementSibling.classList.toggle('hide', hz); };
  $$('[data-r]').forEach(b => b.onclick = () => { st.r = +b.dataset.r; au.playbackRate = st.r; keep(); $$('[data-r]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('#rec').onclick = rec; loadTeacher(s);
}
async function loadTeacher(s) {
  const f = file(s.id); teachLine = null; draw(); if (TTS) return;
  try { const l = await line(await (await fetch(f)).arrayBuffer()); if (f === file(curS().id)) { teachLine = l; draw(); } } catch (e) { say('老師的聲調線畫不出來。'); }
}
function draw() {
  const c = $('#cv'); if (!c) return;
  const k = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight, g = c.getContext('2d'), css = getComputedStyle(document.documentElement);
  c.width = w * k; c.height = h * k; g.scale(k, k);
  const Y = q => h / 2 - Math.max(-10, Math.min(10, q)) * (h / 2 - 8) / 10;
  g.strokeStyle = css.getPropertyValue('--line'); g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
  for (const [l, col] of [[teachLine, '--main'], [mineLine, '--mine']]) {
    if (!l) continue;
    g.strokeStyle = css.getPropertyValue(col); g.lineWidth = 3.5; g.lineCap = g.lineJoin = 'round'; g.beginPath(); let pen = false;
    l.forEach((q, i) => { if (q === null) { pen = false; return; } const x = 4 + i / Math.max(1, l.length - 1) * (w - 8); pen ? g.lineTo(x, Y(q)) : g.moveTo(x, Y(q)); pen = true; });
    g.stroke();
  }
}
async function rec() {
  if (mr) { if (mr.state === 'recording') mr.stop(); return; }
  halt(); const btn = $('#rec'), sid = curS().id;
  if (!navigator.mediaDevices || !window.MediaRecorder) return say('這個瀏覽器不能錄音，請改用 Edge 或 Chrome 開啟。');
  btn.disabled = true; let sm;
  try { sm = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch (e) { btn.disabled = false; return say(e.name === 'NotFoundError' ? '找不到麥克風，請接上麥克風或耳機。' : '沒有麥克風權限，請在瀏覽器允許使用麥克風。'); }
  if (!btn.isConnected) return sm.getTracks().forEach(t => t.stop());
  stream = sm; const parts = []; mr = new MediaRecorder(sm);
  mr.ondataavailable = e => e.data.size && parts.push(e.data);
  mr.onstop = async () => {
    clearTimeout(stopT); sm.getTracks().forEach(t => t.stop());
    const b = new Blob(parts, { type: mr.mimeType }); mr = null;
    if (!btn.isConnected || curS().id !== sid) return;
    btn.textContent = '重新錄音'; btn.classList.remove('on'); clearMine(); mineUrl = URL.createObjectURL(b); $('#mine').disabled = $('#ab').disabled = false; act();
    let l = null; try { l = await line(await b.arrayBuffer()); } catch (e) { }
    if (!btn.isConnected) return; mineLine = l;
    say(l ? (TTS ? '錄好了。按「示範和我輪流」比較，再看下面你的線。' : '錄好了。按「老師和我輪流」比較，再看下面兩條線。') : '錄到的聲音太小，畫不出聲調線，請靠近麥克風再錄一次。'); draw();
  };
  mr.start(); btn.disabled = false; btn.textContent = '停止錄音'; btn.classList.add('on'); say('錄音中，唸完請按「停止錄音」。');
  stopT = setTimeout(() => mr && mr.state === 'recording' && mr.stop(), 20000);
}

/* ---------- 單字卡：忘記→今天再出現；記得→1、3、7、14、30、60 天後 ---------- */
const GAP = [0, 1, 3, 7, 14, 30, 60]; let deck = null;
function card() {
  if (!deck) deck = [...shuffle(due()), ...fresh().slice(0, 10)].slice(0, 30);
  if (!deck.length) { const next = Math.min(...Object.values(st.srs).map(x => x[1])); app.innerHTML = `<section class="box"><h1>單字複習完了</h1><p class="sub">${Number.isFinite(next) && next > Date.now() ? '下次複習：' + new Date(next).toLocaleDateString('zh-TW') : ''}</p><div class="row"><button class="go" id="more" ${fresh().length || due().length ? '' : 'disabled'}>再學 10 個新字</button></div></section>`; $('#more').onclick = () => { deck = null; card(); }; return; }
  const w = deck[0];
  app.innerHTML = `<p class="sub">剩 ${deck.length} 張${st.srs[w.id] ? '' : '，新單字'}</p><section class="box"><p class="vi" lang="vi">${esc(tx(w))}</p><p class="zh hide">${esc(w.zh)}${w.viS ? `<span class="sub">（北越 ${esc(w.vi)}，南越 ${esc(w.viS)}）</span>` : ''}</p>
  <div class="row"><button id="p" class="go">聽發音</button><button id="nsp">南北輪流聽</button></div><p class="msg" role="status">先聽、跟著唸，想一想意思。</p>
  <div class="row" id="a"><button id="see">看答案</button></div></section>
  <div class="row"><button id="wp" ${deck.length < 2 ? 'disabled' : ''}>上一個</button><button id="wn" ${deck.length < 2 ? 'disabled' : ''}>下一個</button></div>
  <p class="sub">「上一個／下一個」只是翻看。看答案後按「記得」，才算學會這個字，並排進之後的複習。</p>`;
  $('#wp').onclick = () => { deck.unshift(deck.pop()); halt(); card(); };
  $('#wn').onclick = () => { deck.push(deck.shift()); halt(); card(); };
  $('#p').onclick = () => play([[snd(w)]]); $('#nsp').onclick = () => play([[snd(w, 'N')], [snd(w, 'S')]]);
  $('#see').onclick = () => {
    $('.zh').classList.remove('hide'); $('#a').innerHTML = '<button id="no">忘記了</button><button id="yes" class="go">記得</button>';
    $('#no').onclick = () => { st.srs[w.id] = [0, Date.now()]; act(); deck.push(deck.shift()); halt(); card(); };
    $('#yes').onclick = () => { const n = Math.min(6, (st.srs[w.id] ? st.srs[w.id][0] : 0) + 1), d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + GAP[n]); st.srs[w.id] = [n, +d]; act(); deck.shift(); halt(); card(); };
    $('#yes').focus();
  };
}

/* ---------- 測驗 ---------- */
const TONE = ['', '\u0300', '\u0301', '\u0309', '\u0303', '\u0323'], VOW = /[aeiouyăâêôơư]/i;
function tones(word) { // 把其中一個音節換成別的聲調
  const syl = word.split(' '), k = Math.random() * syl.length | 0, d = syl[k].normalize('NFD'), m = d.match(/[\u0300\u0301\u0309\u0303\u0323]/);
  const bare = d.replace(/[\u0300\u0301\u0309\u0303\u0323]/, ''); let at = m ? d.indexOf(m[0]) : -1;
  if (at < 0) { const u = bare.normalize('NFC'); let p = [...u].findIndex(c => VOW.test(c)); if (p < 0) return []; if (/^(qu|gi)./i.test(u) && VOW.test(u[p + 1] || '')) p++; const sp = [...u].findIndex(c => /[ăâêôơư]/i.test(c)); if (sp >= 0) p = [...u].reduce((z, c, i) => /[ăâêôơư]/i.test(c) ? i : z, sp); at = u.slice(0, p + 1).normalize('NFD').length; }
  const stop = /(c|ch|p|t)$/i.test(bare), HN = ['\u0309', '\u0303'];
  // 南越音的問聲、跌聲念法相同，不能互考
  const pool = (stop ? ['\u0301', '\u0323'] : TONE).filter(t => !(st.v === 'S' && m && HN.includes(m[0]) && HN.includes(t)));
  return pool.map(t => { const x = [...syl]; x[k] = (bare.slice(0, at) + t + bare.slice(at)).normalize('NFC'); return x.join(' '); }).filter(x => x !== word.normalize('NFC'));
}
let qz = null;
function makeQ(kind) {
  if (kind === 'tone') { for (let i = 0; i < 40; i++) { const w = shuffle(WORDS)[0], t = shuffle(tones(tx(w))).slice(0, 3); if (t.length) return { kind, x: w, right: tx(w), opts: shuffle([tx(w), ...t]) }; } kind = 'listen'; }
  if (kind === 'order') { const s = shuffle(SENTS.filter(s => { const n = tx(s).split(' ').length; return n >= 4 && n <= 10; }))[0]; if (s) return { kind, x: s, right: tx(s) }; kind = 'listen'; }
  const pool = Math.random() < .5 && WORDS.length > 3 ? WORDS : SENTS, x = shuffle(pool)[0], o = [...new Set(shuffle(pool).map(y => y.zh))].filter(z => z !== x.zh).slice(0, 3);
  return { kind, x, right: x.zh, opts: shuffle([x.zh, ...o]) };
}
const QM = { listen: '看越南文，選出中文意思', tone: '看中文，選出正確的寫法', order: '看中文，把句子排好' }; // 裝置沒有越南語發音時
const QT = { listen: '聽聲音，選出中文意思', tone: '聽聲音，選出聲調正確的寫法', order: '聽聲音，把句子排好' };
function quiz() {
  if (!qz) {
    app.innerHTML = `<h1>測驗 10 題</h1><section class="box"><ul class="todo">${[['mix', '綜合練習', '三種題目輪流出'], ['listen', '聽力', '聽越南語選中文'], ['tone', '聲調', '分辨六個聲調'], ['order', '排句子', '練習語序']].map(q => `<li><span>${q[1]}<span class="sub"> ${q[2]}</span></span><button data-q="${q[0]}">開始</button></li>`).join('')}</ul></section>`;
    $$('[data-q]').forEach(b => b.onclick = () => { const t = b.dataset.q; qz = { n: 0, ok: 0, list: Array.from({ length: 10 }, (_, i) => makeQ(t === 'mix' ? ['listen', 'tone', 'order'][i % 3] : t)) }; quiz(); }); return;
  }
  if (qz.n >= qz.list.length) { app.innerHTML = `<section class="box"><h1>答對 ${qz.ok}／${qz.list.length} 題</h1><p class="sub">${qz.ok >= 8 ? '很好，可以進下一課。' : '建議回到跟讀，把答錯的再聽幾次。'}</p><div class="row"><button class="go" id="again">再做一次</button></div></section>`; qz = null; $('#again').onclick = quiz; return; }
  const q = qz.list[qz.n], hear = () => play([[q.kind === 'listen' ? snd(q.x) : TTS ? { t: q.right } : file(q.x.id)]]), mute = TTS && !viVoice();
  app.innerHTML = `<p class="sub">第 ${qz.n + 1}／${qz.list.length} 題，答對 ${qz.ok} 題</p><section class="box"><h1>${mute ? QM[q.kind] : QT[q.kind]}</h1>${mute ? `<p class="vi">${esc(q.kind === 'listen' ? tx(q.x) : q.x.zh)}</p>` : ''}<div class="row"><button class="go" id="p">播放聲音</button></div><div id="b"></div><p class="msg" role="status"></p><div class="row" id="nx"></div></section>`;
  $('#p').onclick = hear; loop = false; if (mute) $('#p').parentNode.remove(); else hear();
  const end = ok => {
    qz.ok += ok; st.quiz[0] += ok; st.quiz[1]++; act(); say((ok ? '答對了。' : '答錯了，正確是：') + (ok && q.kind === 'listen' ? '' : ' ' + q.right) + (q.kind === 'listen' ? `（${tx(q.x)}）` : `（${q.x.zh}）`));
    $('#nx').innerHTML = '<button class="go">下一題</button>'; const n = $('#nx button'); n.onclick = () => { halt(); qz.n++; quiz(); }; n.focus();
  };
  if (q.kind !== 'order') {
    $('#b').innerHTML = `<div class="ans">${q.opts.map(o => `<button>${esc(o)}</button>`).join('')}</div>`;
    const bs = $$('#b button'); bs.forEach((b, i) => b.onclick = () => { bs.forEach((x, j) => { x.disabled = true; if (q.opts[j] === q.right) x.classList.add('yes'); }); const ok = q.opts[i] === q.right; if (!ok) b.classList.add('no'); end(+ok); });
  } else {
    const ws = shuffle(q.right.split(' ')), pick = [];
    const paint = () => {
      $('#b').innerHTML = `<p class="vi" lang="vi" style="min-height:40px">${esc(pick.map(i => ws[i]).join(' '))}</p><div class="row">${ws.map((w, i) => `<button data-i="${i}" ${pick.includes(i) ? 'disabled' : ''}>${esc(w)}</button>`).join('')}</div><div class="row"><button id="un" ${pick.length ? '' : 'disabled'}>退回一個</button></div>`;
      $$('[data-i]').forEach(b => b.onclick = () => { pick.push(+b.dataset.i); paint(); if (pick.length === ws.length) { $$('#b button').forEach(x => x.disabled = true); end(+(pick.map(i => ws[i]).join(' ') === q.right)); } });
      $('#un').onclick = () => { pick.pop(); paint(); };
    }; paint();
  }
}

/* ---------- 南北用詞 ---------- */
function ns() {
  app.innerHTML = `<h1>南北用詞對照</h1><p class="sub">按越南文可以聽。這一頁是電腦發音，不是真人錄音，聲音也不分南北。</p><p class="msg" role="status"></p><section class="box"><table><thead><tr><th>中文</th><th>北越</th><th>南越</th></tr></thead><tbody>${NS_WORDS.map(r => `<tr><td>${esc(r[0])}${r[3] ? `<small>${esc(r[3])}</small>` : ''}</td><td><button lang="vi">${esc(r[1])}</button></td><td><button lang="vi">${esc(r[2])}</button></td></tr>`).join('')}</tbody></table></section>`;
  $$('td button').forEach(b => b.onclick = () => tts(b.textContent));
}

/* ---------- 進度與備份 ---------- */
let pending = null;
function me() {
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; return [`${d.getMonth() + 1}/${d.getDate()}`, st.days[k] || 0]; });
  const mx = Math.max(1, ...days.map(d => d[1])), lw = Object.values(st.srs).filter(x => x[0] >= 3).length;
  app.innerHTML = `<h1>學習進度</h1><section class="box">${[['會了的句子', known(), SENTS.length], ['記熟的單字', lw, WORDS.length], ['測驗答對', st.quiz[0], st.quiz[1]]].map(r => `<div>${r[0]} ${r[1]}／${r[2]}</div><div class="bar"><i style="width:${r[2] ? r[1] / r[2] * 100 : 0}%"></i></div>`).join('')}</section>
  <h2>最近 7 天練習次數</h2><section class="box">${days.map(d => `<div style="display:flex;gap:10px;align-items:center"><span style="width:52px">${d[0]}</span><div class="bar" style="flex:1"><i style="width:${d[1] / mx * 100}%"></i></div><span style="width:36px;text-align:right">${d[1]}</span></div>`).join('')}</section>
  <h2>跟 ${CFG.ai || 'MUSE'} 練對話</h2><section class="box"><p class="sub" style="margin-top:0">複製下面內容貼給 ${CFG.ai || 'MUSE'}，就會用你學過的句子和你對話。</p><div class="row"><button id="muse">複製練習內容</button></div></section>
  <h2>備份</h2><section class="box"><p class="sub" style="margin-top:0">進度只存在這個瀏覽器。清除瀏覽資料會不見，請偶爾下載備份。</p><div class="row"><button id="out">下載備份</button></div><input type="file" id="in" accept=".json,application/json" aria-label="選擇備份檔還原"><div class="row" id="cf"></div><p class="msg" role="status"></p></section>`;
  $('#out').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: KEY, data: st })], { type: 'application/json' })); a.download = `${CFG.file || '越南語進度'}_${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('#in').onchange = async e => {
    pending = null; $('#cf').innerHTML = ''; try { const o = JSON.parse(await e.target.files[0].text()); if (o.app !== KEY) throw 0; pending = clean(o.data); } catch (x) { return say('這不是本平台的備份檔。'); }
    say(`備份內有會了的句子 ${Object.values(pending.done).filter(x => x === 1).length} 句、單字 ${Object.keys(pending.srs).length} 個。還原會取代現在的進度。`);
    $('#cf').innerHTML = '<button>確定還原</button>'; $('#cf button').onclick = () => { st = pending; pending = deck = null; const ok = keep(); route(); say(ok ? '還原完成。' : '還原後存不進瀏覽器，請檢查空間。'); };
  };
  $('#muse').onclick = async () => {
    const seen = SENTS.filter(s => s.id in st.done), hard = seen.filter(s => st.done[s.id] === 0), forgot = WORDS.filter(w => st.srs[w.id] && st.srs[w.id][0] === 0), use = [...hard, ...seen.filter(s => st.done[s.id] === 1).slice(-10)].slice(0, 20);
    const t = `請當我的越南語會話老師，用${st.v === 'S' ? '南越' : '北越'}腔和用詞，遇到南北不同的詞兩種都告訴我。我會字母和聲調，程度初中級。一次只說一句，等我回答，再用繁體中文糾正。\n要練的句子：\n${(use.length ? use : curS().l.sents.slice(0, 10)).map(s => `- ${tx(s)}（${s.zh}）`).join('\n')}${forgot.length ? '\n我常忘記的單字：' + forgot.map(w => `${tx(w)}（${w.zh}）`).join('、') : ''}`;
    try { await navigator.clipboard.writeText(t); say(`已複製，可以貼給 ${CFG.ai || 'MUSE'}。`); } catch (e) { say('複製失敗，請再按一次。'); }
  };
}

/* ---------- 使用心得（只在畫面上，按複製才帶走） ---------- */
const FQ = [['用什麼手機或電腦？', ['iPhone', 'Android 手機', 'Windows 電腦', '其他']], ['聽得到越南語發音嗎？', ['聽得到', '聽不到', '有時候']], ['錄音可以用嗎？', ['可以', '不行', '沒試']], ['聲調線看得懂嗎？', ['看得懂，有幫助', '看得懂，沒幫助', '看不懂', '沒看']], ['最常用哪個功能？', ['跟讀', '單字卡', '測驗', '南北用詞']], ['內容難度', ['太簡單', '剛好', '太難']]];
const fb = { a: {}, t: '' };
function feedback() {
  app.innerHTML = `<h1>使用心得</h1><p class="sub">填完按「複製心得」，貼到班上的 LINE 群組。這裡不會自動傳送任何資料。</p><section class="box">${FQ.map((q, i) => `<h2>${i + 1}. ${q[0]}</h2><div class="row">${q[1].map((o, j) => `<button data-f="${i}-${j}" aria-pressed="${fb.a[i] === j}">${o}</button>`).join('')}</div>`).join('')}<h2><label for="ft">${FQ.length + 1}. 哪裡有錯、哪裡不好用，或想學什麼？</label></h2><textarea id="ft" rows="4" maxlength="1000">${esc(fb.t)}</textarea><div class="row"><button class="go" id="fc">複製心得</button></div><p class="msg" role="status"></p></section>`;
  $$('[data-f]').forEach(b => b.onclick = () => { const [i, j] = b.dataset.f.split('-').map(Number); fb.a[i] = fb.a[i] === j ? undefined : j; $$(`[data-f^="${i}-"]`).forEach((x, k) => x.setAttribute('aria-pressed', fb.a[i] === k)); });
  $('#ft').oninput = e => fb.t = e.target.value;
  $('#fc').onclick = async () => {
    const t = '【越南語練習網頁心得】\n' + FQ.map((q, i) => `${i + 1}. ${q[0]} ${fb.a[i] === undefined ? '沒填' : q[1][fb.a[i]]}`).join('\n') + `\n${FQ.length + 1}. 建議：${fb.t.trim() || '沒填'}`;
    try { await navigator.clipboard.writeText(t); say('已複製，請貼到 LINE 群組。'); } catch (e) { say('複製失敗，請再按一次。'); }
  };
}

/* ---------- 切換頁面 ---------- */
const PAGES = { home, lesson, card, quiz, ns, me, ...(CFG.feedback ? { feedback } : {}) };
function route() {
  let h = location.hash.slice(1); if (!PAGES[h]) h = 'home';
  halt(); loop = false; if (mr && mr.state === 'recording') mr.stop(); if (h !== 'lesson') clearMine(); if (h === 'card') deck = null;
  $$('#tabs a').forEach(a => { const on = a.hash === '#' + h; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  $$('[data-v]').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === st.v)); PAGES[h](); scrollTo(0, 0);
}
$$('[data-v]').forEach(b => b.onclick = () => { if (mr) return say('請先停止錄音。'); halt(); st.v = b.dataset.v; keep(); $$('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (['', '#home', '#lesson'].includes(location.hash)) PAGES[location.hash.slice(1) || 'home'](); });
addEventListener('hashchange', route); addEventListener('resize', draw); if (window.speechSynthesis) speechSynthesis.getVoices(); route();
