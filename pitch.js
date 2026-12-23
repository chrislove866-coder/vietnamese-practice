/* 音高分析（YIN 簡化版）。輸入單聲道取樣，回傳每 10ms 的音高（半音，相對中位數；沒聲音為 null），已去頭尾空白 */
window.pitchLine = function (x, sr) {
  const step = Math.max(1, Math.floor(sr / 11025)), n = Math.floor(x.length / step), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < step; j++) s += x[i * step + j]; y[i] = s / step; }
  const r = sr / step, hop = Math.round(r / 100), win = Math.round(r * .03), lo = Math.floor(r / 420), hi = Math.ceil(r / 65);
  const rms = []; let peak = 0;
  for (let p = 0; p + win + hi < n; p += hop) { let e = 0; for (let i = 0; i < win; i++) e += y[p + i] ** 2; e = Math.sqrt(e / win); rms.push(e); peak = Math.max(peak, e); }
  let out = rms.map((e, k) => {
    if (e < Math.max(.004, peak * .08)) return null;
    const p = k * hop, d = new Float32Array(hi + 2); let run = 0; d[0] = 1;
    for (let t = 1; t <= hi; t++) { let s = 0; for (let i = 0; i < win; i++) { const q = y[p + i] - y[p + i + t]; s += q * q; } run += s; d[t] = run ? s * t / run : 1; }
    for (let t = lo; t < hi; t++) if (d[t] < .3) {
      while (t + 1 < hi && d[t + 1] < d[t]) t++;
      const a = d[t - 1], b = d[t], c = d[t + 1], z = a - 2 * b + c;
      return 12 * Math.log2(r / (t + (z ? (a - c) / 2 / z : 0)));
    }
    return null;
  });
  const v = out.filter(q => q !== null).sort((a, b) => a - b);
  if (v.length < 8) return null;
  const mid = v[v.length >> 1];
  out = out.map(q => q === null || Math.abs(q - mid) > 11 ? null : q - mid);
  out = out.map((q, i) => { if (q === null) return null; const w = out.slice(Math.max(0, i - 2), i + 3).filter(k => k !== null).sort((a, b) => a - b); return w.length < 3 ? null : w[w.length >> 1]; });
  const a = out.findIndex(q => q !== null); let b = out.length - 1; while (b > a && out[b] === null) b--;
  return a < 0 ? null : out.slice(a, b + 1);
};
