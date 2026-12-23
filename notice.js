/* 使用說明與版權聲明：第一次使用要同意，之後可從頁尾再看 */
(() => {
  const C = window.CFG || {}, KEY = (C.key || 'vnlearn') + '-notice', VER = '1';
  const BOOK = '';
  const agreed = () => { try { return localStorage.getItem(KEY) === VER; } catch (e) { return false; } };
  const d = document.createElement('dialog');
  d.id = 'notice'; d.setAttribute('aria-labelledby', 'nt');
  d.innerHTML = `<h1 id="nt">使用前請先看</h1><ol>${C.notice || BOOK}</ol>
  <div class="row"><button class="go" id="ntok"></button></div>`;
  document.body.append(d);
  const open = () => { document.getElementById('ntok').textContent = agreed() ? '關閉' : (C.agree || '我了解並同意遵守'); if (!d.open) d.showModal(); d.scrollTop = 0; };
  d.addEventListener('cancel', e => { if (!agreed()) e.preventDefault(); });
  d.addEventListener('close', () => { if (!agreed()) open(); });
  document.getElementById('ntok').onclick = () => {
    try { localStorage.setItem(KEY, VER); } catch (e) { }
    if (agreed()) d.close(); else d.remove(); // 瀏覽器不能存資料時，這次先放行，下次再問
  };
  const f = document.createElement('footer');
  f.innerHTML = `<p>${C.foot || '僅供班內試用，請勿轉傳。教材課文與錄音的著作權屬原權利人。'}</p><button type="button">使用說明與版權聲明</button>`;
  f.querySelector('button').onclick = () => { if (!d.isConnected) document.body.append(d); open(); };
  document.body.append(f);
  if (!agreed()) open();
})();
