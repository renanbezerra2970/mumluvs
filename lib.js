/* MumLuvs: shared helpers (Supabase RPC, Pix BR Code, phonetic name key, CPF). Loaded after config.js. */
const MUM = window.MUM_CFG;

async function rpc(fn, args) {
  const r = await fetch(`${MUM.url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: MUM.key, Authorization: `Bearer ${MUM.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args || {})
  });
  const txt = await r.text();
  const data = txt ? JSON.parse(txt) : null;
  if (!r.ok) { const e = new Error((data && data.message) || 'erro'); e.code = data && data.message; throw e; }
  return data;
}

/* origin of the visit (?c=ig_coment_g2), kept for the whole visit */
const ORIGEM = (() => {
  const c = new URLSearchParams(location.search).get('c');
  if (c) sessionStorage.setItem('mum_c', c.slice(0, 60));
  return sessionStorage.getItem('mum_c') || (document.referrer ? new URL(document.referrer).hostname.slice(0, 60) : null);
})();
function evento(ev, nome, detalhe) { rpc('mumluvs_evento', { p_evento: ev, p_nome: nome || null, p_origem: ORIGEM, p_detalhe: detalhe || null }).catch(() => {}); }

/* ---------- names ---------- */
const semAcento = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
function chave(nome) {
  let s = ' ' + semAcento(String(nome).toLowerCase()).replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim() + ' ';
  const R = [[/ph/g, 'f'], [/th/g, 't'], [/y/g, 'i'], [/w/g, 'v'], [/k/g, 'c'], [/qu([ei])/g, 'c$1'], [/q/g, 'c'], [/sh/g, 'x'], [/ch/g, 'x'],
    [/lh/g, 'li'], [/nh/g, 'ni'], [/c([ei])/g, 's$1'], [/gu([ei])/g, 'g$1'], [/z/g, 's'], [/h/g, ''], [/(.)\1+/g, '$1'], [/m /g, 'n '], [/e /g, 'i '], [/o /g, 'u ']];
  R.forEach(([a, b]) => { s = s.replace(a, b); });
  return s.trim();
}
function distancia(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
/* exact (same spelling), igual (same sound: Eitor = Heitor), parecido (one sound off: suggestion only) */
function procurar(nome, catalogo) {
  const n = semAcento(nome.trim().toLowerCase()), k = chave(nome);
  const exato = catalogo.find(m => semAcento(m.nome.toLowerCase()) === n);
  if (exato) return { tipo: 'exato', musica: exato };
  const igual = catalogo.find(m => chave(m.nome) === k);
  if (igual) return { tipo: 'igual', musica: igual };
  if (k.length >= 4) {
    const perto = catalogo.map(m => ({ m, d: distancia(chave(m.nome), k) })).filter(x => x.d === 1).sort((a, b) => a.d - b.d)[0];
    if (perto) return { tipo: 'parecido', musica: perto.m };
  }
  return { tipo: 'nenhum' };
}
const bonito = s => s.trim().replace(/\s+/g, ' ').toLowerCase().replace(/(^|\s)(\p{L})/gu, (a, b, c) => b + c.toUpperCase()).slice(0, 40);
const para = m => (m.genero === 'm' ? 'Para seu ' : 'Para sua ') + m.nome;

/* ---------- CPF / phone ---------- */
const digitos = s => String(s || '').replace(/\D/g, '');
function cpfValido(c) {
  c = digitos(c);
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += +c[i] * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === +c[9] && dv(10) === +c[10];
}
function mascaraCPF(el) { el.addEventListener('input', () => { const d = digitos(el.value).slice(0, 11); el.value = d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2'); }); }
function mascaraTel(el) { el.addEventListener('input', () => { const d = digitos(el.value).slice(0, 11); el.value = d.length > 10 ? d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3') : d.replace(/(\d{2})(\d{0,4})(\d{0,4})/, (a, x, y, z) => `(${x}) ${y}${z ? '-' + z : ''}`); }); }

/* ---------- Pix BR Code (static, EMV) ---------- */
function crc16(s) {
  let c = 0xFFFF;
  for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i) << 8; for (let j = 0; j < 8; j++) c = c & 0x8000 ? ((c << 1) ^ 0x1021) & 0xFFFF : (c << 1) & 0xFFFF; }
  return c.toString(16).toUpperCase().padStart(4, '0');
}
const tlv = (id, v) => id + String(v.length).padStart(2, '0') + v;
function pixCodigo(valor, txid) {
  const conta = tlv('00', 'br.gov.bcb.pix') + tlv('01', MUM.pix.chave);
  let p = tlv('00', '01') + tlv('26', conta) + tlv('52', '0000') + tlv('53', '986');
  if (valor) p += tlv('54', valor.toFixed(2));
  p += tlv('58', 'BR') + tlv('59', MUM.pix.nome) + tlv('60', MUM.pix.cidade) + tlv('62', tlv('05', (txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***'));
  p += '6304';
  return p + crc16(p);
}
function qrSVG(texto) { const q = qrcode(0, 'M'); q.addData(texto); q.make(); return q.createSvgTag({ cellSize: 6, margin: 0, scalable: true }); }
function montarPix(el, valor, txid, ev) {
  const cod = pixCodigo(valor, txid);
  el.innerHTML = `<div class="qr" role="img" aria-label="QR Code do Pix">${qrSVG(cod)}</div>
  <div><p class="small">Abra o app do seu banco, escolha <b>Pix › Ler QR Code</b>, ou copie o código:</p>
  <div class="copia"></div><div class="row"><button type="button" class="btn alt" data-copiar>Copiar código Pix</button></div></div>`;
  el.querySelector('.copia').textContent = cod;
  const b = el.querySelector('[data-copiar]');
  b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(cod); b.textContent = 'Copiado ✓'; } catch { b.textContent = 'Selecione e copie acima'; } if (ev) evento(ev, null, txid); });
}
const wa = texto => `https://wa.me/${MUM.whatsapp}?text=${encodeURIComponent(texto)}`;
