/* MumLuvs public site: name → gift, suggestion, order, Pix, my orders. */
const $ = id => document.getElementById(id);
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const VIEWS = ['inicio', 'presente', 'sugestao', 'falta', 'completa', 'encomenda', 'pagar', 'pedidos'];
let CATALOGO = [], atual = null, digitado = '';

function mostrar(v) {
  VIEWS.forEach(x => { $('v-' + x).hidden = x !== v; });
  window.scrollTo(0, 0); requestAnimationFrame(() => window.scrollTo(0, 0));   /* every page opens at the top, also on the back button */
  if (v !== 'presente') document.querySelectorAll('audio, video').forEach(m => m.pause());   /* leaving the song stops it */
}
document.addEventListener('click', e => {
  const a = e.target.closest('[data-ir]'); if (!a) return;
  e.preventDefault(); const v = a.dataset.ir;
  history.pushState({ v }, '', v === 'inicio' ? '/' : '/#' + v); mostrar(v);
  if (v === 'pedidos') evento('meus_pedidos_abrir');
});
/* back button: a hash is a page (#completa, #pedidos…); a name in the path (/heitor) is that song's gift page */
const nomeDaUrl = () => { const n = decodeURIComponent(location.pathname.slice(1)).replace(/-/g, ' ').replace(/\.html$/, ''); return n && n !== 'index' ? n : ''; };
/* leaving guard: the visit's first history entry is marked "base"; on the first tap we put one entry above it.
   Coming back down to "base" (the back button) opens the "já vai?" card instead of leaving the site. */
let CARREGANDO = true;
history.replaceState({ ...(history.state || {}), base: true }, '');
const armar = () => { if (history.state && history.state.base) history.pushState({ guarda: true }, '', location.href); };
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, armar, { once: true, capture: true }));
function abrirSaida() {
  const d = $('saida');
  $('saida-txt').textContent = atual && !$('v-presente').hidden
    ? `Você já baixou ${para(atual).replace(/^Para s/, 's').replace(/^seu /, 'a canção do seu ').replace(/^sua /, 'a canção da sua ')}? Ela é sua, de presente, e fica aqui sempre que quiser voltar.`
    : 'Que tal ouvir a canção do seu pequeno antes de ir? Ela pode estar esperando por vocês aqui.';
  if (!d.open) d.showModal();
}
$('saida-ficar').addEventListener('click', () => { $('saida').close(); history.pushState({ guarda: true }, '', location.href); evento('saida_ficou', atual && atual.nome); });
$('saida').addEventListener('cancel', e => { e.preventDefault(); $('saida-ficar').click(); });
$('saida-sair').addEventListener('click', () => { evento('saida_saiu', atual && atual.nome); $('saida').close(); history.back(); });
window.addEventListener('popstate', e => {
  if (e.state && e.state.base) setTimeout(abrirSaida, 50);
  else if ($('saida').open) $('saida').close();
  const h = location.hash.slice(1);
  if (VIEWS.includes(h)) return mostrar(h);
  const n = nomeDaUrl(), r = n ? procurar(n, CATALOGO) : null;
  if (r && r.musica && r.tipo !== 'parecido') return presente(r.musica, false);
  mostrar('inicio');
});

/* only one player at a time: starting the song pauses the video, and the other way round */
document.addEventListener('play', e => document.querySelectorAll('audio, video').forEach(m => { if (m !== e.target) m.pause(); }), true);

/* ---------- catalogue ---------- */
async function carregar() {
  try { CATALOGO = await rpc('mumluvs_catalogo'); } catch { CATALOGO = []; }
  const ch = $('chips'); ch.innerHTML = '';
  CATALOGO.forEach(m => { const b = document.createElement('button'); b.type = 'button'; b.className = 'chip'; b.textContent = m.nome; b.onclick = () => { $('nome').value = m.nome; buscar(m.nome); }; ch.appendChild(b); });
}

function buscar(nome) {
  nome = bonito(nome); if (!nome) return;
  digitado = nome; evento('busca', nome);
  const r = procurar(nome, CATALOGO);
  if (r.tipo === 'exato' || r.tipo === 'igual') return presente(r.musica);
  if (r.tipo === 'parecido') {
    $('s-nome').textContent = r.musica.nome; $('s-nome2').textContent = r.musica.nome;
    $('s-sim').onclick = () => { evento('sugestao_sim', nome, r.musica.nome); presente(r.musica); };
    $('s-nao').onclick = () => { evento('sugestao_nao', nome, r.musica.nome); falta(nome); };
    evento('sugestao', nome, r.musica.nome); return mostrar('sugestao');
  }
  falta(nome);
}
$('f-nome').addEventListener('submit', e => { e.preventDefault(); buscar($('nome').value); });

/* ---------- gift ---------- */
function presente(m, empilhar = true) {
  atual = m; if (empilhar) evento('presente', m.nome);
  $('p-titulo').textContent = para(m);
  $('p-texto').textContent = `Esta canção foi escrita para ${m.genero === 'm' ? 'o' : 'a'} ${m.nome}. Ouça, baixe e guarde: ela é sua.`;
  const a = $('audio'); a.src = m.audio_url;
  const md = $('midia'); md.innerHTML = '';
  if (m.video_url) {
    const v = document.createElement('video'); v.src = m.video_url + '#t=2.5'; v.controls = true; v.playsInline = true; v.preload = 'metadata';
    v.addEventListener('play', () => evento('play_video', m.nome));
    md.appendChild(v);
  } else {
    const d = document.createElement('div'); d.className = 'disc'; d.textContent = m.nome; md.appendChild(d);
    a.onplay = () => d.classList.add('tocando'); a.onpause = () => d.classList.remove('tocando');
  }
  a.addEventListener('play', () => evento('play', m.nome), { once: true });
  const bx = $('b-baixar'); bx.href = m.audio_url; bx.setAttribute('download', `MumLuvs - ${m.nome}.mp3`);
  bx.onclick = async e => {
    evento('download', m.nome); e.preventDefault();
    try { const blob = await (await fetch(m.audio_url)).blob(); const u = URL.createObjectURL(blob); const t = document.createElement('a'); t.href = u; t.download = `MumLuvs - ${m.nome}.mp3`; document.body.appendChild(t); t.click(); t.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
    catch { location.href = m.audio_url; }
  };
  montarPix($('pix-doar'), 0, 'DOACAO', 'doar_copiar');
  const url = '/' + encodeURIComponent(m.nome.toLowerCase().replace(/\s+/g, '-')) + location.search;
  if (empilhar) CARREGANDO ? history.replaceState({ base: true, v: 'presente' }, '', url) : history.pushState({ v: 'presente' }, '', url);
  mostrar('presente');
}
$('b-compartilhar').addEventListener('click', async () => {
  const url = location.origin + '/' + encodeURIComponent(atual.nome.toLowerCase().replace(/\s+/g, '-')) + '?c=compartilhado';
  const txt = `${para(atual)}: uma canção com o nome ${atual.genero === 'm' ? 'dele' : 'dela'} ♡`;
  evento('compartilhar', atual.nome);
  if (navigator.share) { try { await navigator.share({ title: 'MumLuvs', text: txt, url }); } catch { } }
  else location.href = 'https://wa.me/?text=' + encodeURIComponent(txt + ' ' + url);
});
$('b-quero').addEventListener('click', () => completa(atual));

/* ---------- full version of a catalogue song ---------- */
function completa(m, empilhar = true) {
  atual = m; $('k-titulo').textContent = para(m); $('k-msg').textContent = '';
  if (!empilhar) return mostrar('completa');
  evento('completa_abrir', m.nome);
  history.pushState({ v: 'completa' }, '', location.pathname + '#completa'); mostrar('completa');
}
$('k-outras').addEventListener('click', () => encomendar('', 'completa'));
$('m-nova').addEventListener('click', () => encomendar('', 'meus_pedidos'));
$('f-completa').addEventListener('submit', async e => {
  e.preventDefault(); const msg = $('k-msg'); msg.textContent = '';
  const p = { homenageado: atual.nome, ocasiao: 'Versão completa (catálogo)', ritmo: 'Canção do catálogo', observacoes: $('k-obs').value.trim(),
    cliente_nome: $('k-cli').value.trim(), cpf: $('k-cpf').value, telefone: $('k-tel').value, origem: ORIGEM };
  if (!p.cliente_nome) return (msg.textContent = 'Falta o seu nome.', $('k-cli').focus());
  if (!cpfValido(p.cpf)) return (msg.textContent = 'Confira o CPF.', $('k-cpf').focus());
  if (digitos(p.telefone).length < 10) return (msg.textContent = 'Confira o WhatsApp, com DDD.', $('k-tel').focus());
  if (!$('k-ok').checked) return (msg.textContent = 'Marque a concordância com o uso dos dados.', $('k-ok').focus());
  const b = $('k-enviar'); b.disabled = true; b.textContent = 'Enviando…';
  try { const n = await rpc('mumluvs_criar_pedido', { p }); evento('encomenda_criada', p.homenageado, 'completa ' + n); pagar(n, p); }
  catch (err) { msg.textContent = err.code === 'muitos_pedidos' ? 'Muitos pedidos seguidos com este telefone. Tente mais tarde.' : 'Não conseguimos registrar agora. Tente de novo em instantes.'; }
  finally { b.disabled = false; b.textContent = 'Fazer o pedido'; }
});

/* ---------- not in the catalogue ---------- */
function falta(nome) {
  ['f-nome1', 'f-nome2', 'f-nome3'].forEach(i => { $(i).textContent = nome; });
  $('f-ok').textContent = ''; $('f-pedir').disabled = false;
  evento('nao_encontrou', nome); mostrar('falta');
}
$('f-pedir').addEventListener('click', async () => {
  $('f-pedir').disabled = true;
  try { await rpc('mumluvs_pedir_nome', { p_nome: digitado }); $('f-ok').textContent = 'Pedido anotado ♡'; evento('pedir_catalogo', digitado); }
  catch { $('f-ok').textContent = 'Não deu agora, tente de novo.'; $('f-pedir').disabled = false; }
});
$('f-encomendar').addEventListener('click', () => encomendar(digitado, 'falta'));

/* ---------- order ---------- */
function encomendar(nome, de) {
  $('e-hom').value = nome || ''; $('e-msg').textContent = '';
  evento('encomenda_abrir', nome, de);
  history.pushState({ v: 'encomenda' }, '', '/#encomenda'); mostrar('encomenda');
}
mascaraCPF($('e-cpf')); mascaraTel($('e-tel')); mascaraCPF($('k-cpf')); mascaraTel($('k-tel')); mascaraCPF($('m-cpf')); mascaraTel($('m-tel'));
$('f-pedido').addEventListener('submit', async e => {
  e.preventDefault(); const msg = $('e-msg'); msg.textContent = '';
  const p = { homenageado: bonito($('e-hom').value), ocasiao: $('e-oca').value, idade: $('e-idade').value.trim(), ritmo: $('e-ritmo').value, tema: $('e-tema').value.trim(),
    observacoes: $('e-obs').value.trim(), cliente_nome: $('e-cli').value.trim(), cpf: $('e-cpf').value, telefone: $('e-tel').value, origem: ORIGEM };
  if (!p.homenageado) return (msg.textContent = 'Falta o nome de quem vai ganhar a canção.', $('e-hom').focus());
  if (!p.cliente_nome) return (msg.textContent = 'Falta o seu nome.', $('e-cli').focus());
  if (!cpfValido(p.cpf)) return (msg.textContent = 'Confira o CPF.', $('e-cpf').focus());
  if (digitos(p.telefone).length < 10) return (msg.textContent = 'Confira o WhatsApp, com DDD.', $('e-tel').focus());
  if (!$('e-ok').checked) return (msg.textContent = 'Marque a concordância com o uso dos dados.', $('e-ok').focus());
  const b = $('e-enviar'); b.disabled = true; b.textContent = 'Enviando…';
  try {
    const n = await rpc('mumluvs_criar_pedido', { p });
    evento('encomenda_criada', p.homenageado, String(n));
    pagar(n, p);
  } catch (err) {
    msg.textContent = err.code === 'muitos_pedidos' ? 'Muitos pedidos seguidos com este telefone. Tente mais tarde.' : 'Não conseguimos registrar agora. Tente de novo em instantes.';
  } finally { b.disabled = false; b.textContent = 'Fazer o pedido · R$ 100'; }
});
function pagar(n, p) {
  $('g-num').textContent = n;
  montarPix($('pix-pedido'), 100, 'MUMLUVS' + n, 'pix_copiar');
  const g = $('g-wa');
  g.href = wa(`Olá! Fiz o pedido nº ${n} na MumLuvs (${p.ocasiao.startsWith('Versão completa') ? 'versão completa da canção de ' + p.homenageado : 'canção para ' + p.homenageado + ', ' + p.ocasiao}). Segue o comprovante do Pix de R$ 100.`);
  g.onclick = () => evento('whatsapp', p.homenageado, String(n));
  history.pushState({ v: 'pagar' }, '', '/#pagar'); mostrar('pagar');
}

/* ---------- my orders ---------- */
const STATUS = { aguardando_pagamento: 'Aguardando pagamento', pago: 'Pago · em produção', em_producao: 'Em produção', pronto: 'Pronto ♡', cancelado: 'Cancelado' };
$('f-meus').addEventListener('submit', async e => {
  e.preventDefault(); const msg = $('m-msg'), lista = $('m-lista'); msg.textContent = ''; lista.innerHTML = '';
  if (!$('m-nome').value.trim() || !cpfValido($('m-cpf').value) || digitos($('m-tel').value).length < 10) { msg.textContent = 'Confira nome, CPF e WhatsApp.'; return; }
  try {
    const r = await rpc('mumluvs_meus_pedidos', { p_nome: $('m-nome').value, p_cpf: $('m-cpf').value, p_telefone: $('m-tel').value });
    evento('meus_pedidos', null, String(r.length));
    if (!r.length) { msg.textContent = 'Não achamos pedidos com esses dados. Use o mesmo nome, CPF e WhatsApp do pedido.'; return; }
    r.forEach(x => {
      const d = document.createElement('div'); d.className = 'pedido';
      const h = document.createElement('h3'); h.textContent = `Nº ${x.id} · ${x.homenageado}`; d.appendChild(h);
      const s = document.createElement('p'); s.className = 'small'; s.textContent = `${x.ocasiao} · ${new Date(x.criado_em).toLocaleDateString('pt-BR')} `;
      const st = document.createElement('span'); st.className = 'st ' + x.status; st.textContent = STATUS[x.status] || x.status; s.appendChild(st); d.appendChild(s);
      if (x.drive_url && /^https:\/\//.test(x.drive_url)) { const a = document.createElement('a'); a.className = 'btn'; a.href = x.drive_url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Baixar meus vídeos'; a.onclick = () => evento('baixar_pedido', x.homenageado, String(x.id)); d.appendChild(a); }
      else if (x.status === 'aguardando_pagamento') { const a = document.createElement('a'); a.className = 'btn wa'; a.target = '_blank'; a.rel = 'noopener'; a.href = wa(`Olá! Segue o comprovante do Pix do pedido nº ${x.id} (canção para ${x.homenageado}).`); a.textContent = 'Enviar comprovante no WhatsApp'; d.appendChild(a); }
      else { const p = document.createElement('p'); p.textContent = 'Estamos preparando. O link aparece aqui assim que ficar pronto.'; d.appendChild(p); }
      lista.appendChild(d);
    });
  } catch { msg.textContent = 'Não conseguimos consultar agora. Tente de novo em instantes.'; }
});

/* ---------- start: /helena, /?n=Helena or #pedidos ---------- */
(async () => {
  evento('visita');
  await carregar();
  const h = location.hash.slice(1);
  const n = new URLSearchParams(location.search).get('n') || nomeDaUrl();
  if (n && h === 'completa') { const r = procurar(n, CATALOGO); if (r.musica) { presente(r.musica, false); CARREGANDO = false; return completa(r.musica, false); } }
  if (n) { $('nome').value = bonito(n); buscar(n); }
  else if (h === 'pedidos') mostrar('pedidos');
  CARREGANDO = false;
})();
