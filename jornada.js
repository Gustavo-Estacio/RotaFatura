{
/* Jornada da fatura: tudo é função da posição de scroll, então rolar para trás desfaz cada passo.
   Cada .cena fica presa na tela (sticky) enquanto p vai de 0 a 1. A fatura segue o trilho (SVG)
   e estaciona na .doca [data-dock] de cada tela. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const lim = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;
const suave = t => t * t * (3 - 2 * t);
const faixa = (p, a, b) => suave(lim((p - a) / (b - a)));
const calmo = matchMedia('(prefers-reduced-motion:reduce)');
const largo = matchMedia('(min-width:1000px)');

/* ---------- o que a pessoa escolhe ---------- */
const PADRAO = 'Cooperativa MOVE';     // nome que o botão escreve se o campo estiver vazio
const VIRA = .42;                      // nas bifurcações: antes disso anda a via automática, depois a manual
const APERTA = .024;                   // quanto da cena o mouse fica apertando cada opção
const estado = {nome: ''};
try { estado.nome = String(JSON.parse(localStorage.getItem('jornada-fatura') || '{}').nome || ''); } catch {}

/* ---------- a fatura e a cópia das bifurcações ---------- */
const invA = $('#inv');
$('.barras', invA).innerHTML = [70, 78, 82, 66, 58, 44, 38, 42, 55, 68, 80, 92].map(h => `<i style="height:${h}%"></i>`).join('');
const invB = invA.cloneNode(true);
invB.removeAttribute('id');
invB.style.visibility = 'hidden';
invA.after(invB);
const faturas = [invA, invB].map(el => ({el, selos: $$('.selos i', el), carimbo: $('.carimbo', el)}));

/* ---------- cenas ---------- */
const lePar = s => s.split(',').map(Number);
const cenas = $$('.cena').map((el, i) => ({
  i, el, palco: $('.palco', el), fork: el.classList.contains('fork'),
  foto: el.dataset.foto, fotoB: el.dataset.fotoB,
  svg: $('.trilho', el), bases: $$('.base', el), feitos: $$('.feito', el), vias: $$('.via', el),
  docas: $$('[data-dock]', el),
  ats: $$('[data-at],[data-clique]', el).map(e => ({e, at: +(e.dataset.at ?? e.dataset.clique)})),
  entres: $$('[data-entre]', el).map(e => ({e, f: lePar(e.dataset.entre)})),
  cliques: $$('[data-clique]', el).map(e => ({e, at: +e.dataset.clique})).sort((a, b) => a.at - b.at),
  tipos: $$('[data-type]', el).map(e => ({e, f: lePar(e.dataset.type), txt: e.textContent})),
  barras: $$('[data-barra]', el).map(e => ({e, f: lePar(e.dataset.barra)})),
  feixe: $('.feixe', el), lente: $('.lente', el)
}));
const ultimo = cenas.length - 1;
const fotos = $$('#fundo img').map(el => ({el, chave: el.dataset.foto}));
const navs = $$('.topo nav a').map(a => ({a, c: cenas.find(c => '#' + c.el.id === a.hash)}));

/* marcos: cena, p em que a via A e a via B carimbam, p em que o carimbo sai, texto (e texto da via B) */
const MARCOS = [
  {c: 1, a: .37, b: .87, ate: .94, t: 'Coletada'},
  {c: 2, a: .72, b: .72, ate: .9, t: 'Lida'},
  {c: 3, a: .34, b: .87, ate: .94, t: 'Na planilha', tb: 'Ajustada'},
  {c: 4, a: .36, b: .88, ate: .95, t: 'Boletada'},
  {c: 5, a: .31, b: .82, ate: 1.1, t: 'Entregue'}
];

function aplica() {
  const nome = estado.nome.trim();
  for (const {el} of faturas) $('.v-nome', el).textContent = nome || 'Colaborador Move';
  $('#fim-nome').textContent = nome || 'Você';
  try { localStorage.setItem('jornada-fatura', JSON.stringify(estado)); } catch {}
}

/* ---------- geometria: trilho e paradas de cada cena ---------- */
let W, H, passo;                       // passo = escala da fatura caminhando
const INI = .2, FIM = .84;             // altura (fração da tela) em que ela entra e sai da cena
const curva = (a, b) => `C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}`;

function mede() {
  W = document.documentElement.clientWidth;
  H = cenas[0].palco.clientHeight;
  passo = largo.matches ? lim(H / 1300, .42, .6) : lim(W / 1500, .26, .36);
  for (const c of cenas) {
    c.a = c.el.offsetTop;
    c.b = c.a + c.el.offsetHeight - H;
    c.svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const r0 = c.palco.getBoundingClientRect();
    const docas = c.docas.map(d => {
      const r = d.getBoundingClientRect(), some = 'some' in d.dataset;
      return {x: r.left - r0.left + r.width / 2, y: r.top - r0.top + r.height / 2, s: some ? .1 : Math.min(r.width / 240, r.height / 336) * (d.classList.contains('nua') ? 1 : .95), some};
    });
    const cx = W / 2, ini = {x: cx, y: H * INI, s: passo}, fim = {x: cx, y: H * FIM, s: passo};
    const rotas = [];
    if (c.i === 0) rotas.push([{...docas[0], p: 0}, {...docas[0], p: .18}, {...fim, p: 1}]);
    else if (c.i === ultimo) rotas.push([{...ini, p: 0}, {...docas[0], p: .6}, {...docas[0], p: 1}]);
    else if (c.fork && largo.matches) for (const d of docas) rotas.push([{...ini, p: 0}, {...d, p: .1}, {...d, p: .9}, {...fim, p: 1}]);
    else if (c.fork) rotas.push([{...ini, p: 0}, {...docas[0], p: .1}, {...docas[0], p: VIRA - .02}, {...docas[1], p: VIRA + .05}, {...docas[1], p: .92}, {...fim, p: 1}]);
    else rotas.push([{...ini, p: 0}, {...docas[0], p: .22}, {...docas[0], p: .84}, {...fim, p: 1}]);
    c.rotas = rotas.map((nos, k) => {
      const path = c.bases[k];
      let d = c.i === 0 ? `M${nos[0].x} ${nos[0].y}` : `M${cx} 0L${cx} ${nos[0].y}`;
      path.setAttribute('d', d);
      nos[0].l = c.i === 0 ? 0 : nos[0].y;
      for (let n = 1; n < nos.length; n++) {
        const parado = nos[n].x === nos[n - 1].x && nos[n].y === nos[n - 1].y;
        if (!parado) { d += curva(nos[n - 1], nos[n]); path.setAttribute('d', d); }
        nos[n].l = parado ? nos[n - 1].l : path.getTotalLength();
      }
      if (c.i !== ultimo) { d += `L${cx} ${H}`; path.setAttribute('d', d); }
      c.feitos[k].setAttribute('d', d);
      const total = path.getTotalLength() || 1;
      c.feitos[k].style.strokeDasharray = `${total} ${total + 20}`;
      return {nos, path, feito: c.feitos[k], total};
    });
    c.miras = c.cliques.map(({e, at}) => {
      const r = e.getBoundingClientRect(), campo = e.matches('.cp,.cx');
      return {at, x: r.left - r0.left + r.width * (campo ? .72 : .6), y: r.top - r0.top + r.height * (campo ? .74 : .6)};
    });
    c.bases.slice(rotas.length).concat(c.feitos.slice(rotas.length)).forEach(x => x.removeAttribute('d'));
  }
}

function naRota(r, p) {
  const n = r.nos;
  let k = 0;
  while (k < n.length - 2 && p > n[k + 1].p) k++;
  const a = n[k], b = n[k + 1], t = suave(lim((p - a.p) / (b.p - a.p)));
  const l = mix(a.l, b.l, t), pt = r.path.getPointAtLength(l), some = a.some && b.some;
  const andando = a.l === b.l ? 0 : Math.sin(Math.PI * t);
  return {x: pt.x, y: pt.y, s: mix(a.s, b.s, t), l, andando, some: some ? 1 : a.some ? 1 - lim(t * 4) : b.some ? lim((t - .75) * 4) : 0, dir: Math.sign(b.x - a.x) * andando};
}

/* ---------- desenho de um quadro ---------- */
const pinta = (c, p) => {
  if (c.p === p) return;
  c.p = p;
  for (const x of c.ats) x.e.classList.toggle('on', p >= x.at);
  for (const x of c.entres) x.e.classList.toggle('on', p >= x.f[0] && p < x.f[1]);
  for (const x of c.cliques) x.e.classList.toggle('tocado', p >= x.at && p < x.at + APERTA);
  for (const x of c.tipos) {
    const n = Math.round(lim((p - x.f[0]) / (x.f[1] - x.f[0])) * x.txt.length), s = x.txt.slice(0, n) || ' ';
    if (x.e.textContent !== s) x.e.textContent = s;
  }
  for (const x of c.barras) x.e.style.setProperty('--v', lim((p - x.f[0]) / (x.f[1] - x.f[0])));
  if (c.fork) {
    const emB = p >= VIRA, meio = largo.matches && (p < .05 || p > .94);
    c.vias[0].classList.toggle('longe', emB && !meio);
    c.vias[1].classList.toggle('longe', !emB && !meio);
  }
};

const poe = (f, q) => {
  const anda = calmo.matches ? 0 : q.andando;
  f.el.style.visibility = q.some >= 1 ? 'hidden' : 'visible';
  f.el.style.opacity = 1 - q.some;
  f.el.style.transform = `translate3d(${q.x}px,${q.y}px,0) scale(${q.s}) rotate(${calmo.matches ? 0 : (q.dir || 0) * -7}deg)`;
  f.el.style.setProperty('--a', anda * Math.sin(scrollY / 26) * 30 + 'deg');
  f.el.style.setProperty('--pe', q.pe ?? mix(.12, 1, Math.min(1, anda * 3)));
  f.el.style.setProperty('--ox', (q.dir || 0) * 5 + 'px');
  f.el.style.setProperty('--oy', anda * 5 + 'px');
};

const carimba = (f, via, i, p) => {
  let texto = null;
  MARCOS.forEach((m, k) => {
    const x = via ? m.b : m.a, so = cenas[m.c].fork && !largo.matches;   // no celular a mesma fatura passa pelas duas vias
    f.selos[k].classList.toggle('on', i > m.c || (i === m.c && p >= x));
    if (i !== m.c) return;
    if (so) { if (p >= m.a && p < VIRA + .02) texto = m.t; else if (p >= m.b && p < m.ate) texto = m.tb || m.t; }
    else if (p >= x && p < m.ate) texto = via && m.tb || m.t;
  });
  if (texto) f.carimbo.textContent = texto;
  f.carimbo.classList.toggle('on', !!texto);
};

function quadro() {
  const y = scrollY;
  let i = 0;
  while (i < ultimo && y >= cenas[i + 1].a) i++;
  const c = cenas[i], prox = cenas[i + 1];
  let p = lim((y - c.a) / Math.max(1, c.b - c.a));
  let t = prox ? lim((y - c.b) / H) : 0;          // passagem desta cena para a próxima
  if (calmo.matches) { p = c.fork ? (p < VIRA ? .39 : .89) : .83; t = t > .5 ? 1 : 0; if (c.i === 0) p = 0; if (c.i === ultimo) p = 1; }

  /* conteúdo das telas */
  for (const s of cenas) pinta(s, s.i < i ? 1 : s.i > i ? 0 : p);

  /* trilho percorrido e posição da fatura */
  const qs = c.rotas.map(r => naRota(r, p));
  for (const s of cenas) s.rotas.forEach((r, k) => {
    let l = s.i < i ? r.total : s.i > i ? 0 : qs[k].l;
    if (t > 0 && s.i === i) l = Math.min(r.total, r.nos.at(-1).l + t * H * (1 - FIM + INI));
    if (t > 0 && s.i === i + 1) l = lim(t * H * (1 - FIM + INI) - H * (1 - FIM), 0, H * INI);
    r.feito.style.strokeDashoffset = r.total - l;
    r.feito.style.visibility = l > .5 ? 'visible' : 'hidden';
  });
  if (t > 0) {
    const yy = mix(H * FIM, H * INI, t);
    poe(faturas[0], {x: W / 2, y: yy, s: passo, andando: 1, some: 0, dir: 0, pe: 1});
    invB.style.visibility = 'hidden';
  } else {
    const fimRolagem = i === ultimo ? Math.max(0, y - c.b) : 0;   // no rodapé, a fatura sobe junto com a página
    qs.forEach(q => q.y -= fimRolagem);
    poe(faturas[0], qs[0]);
    if (qs[1] && p > .005 && p < .995) poe(faturas[1], qs[1]); else invB.style.visibility = 'hidden';
  }
  carimba(faturas[0], 0, i, p);
  carimba(faturas[1], 1, i, p);

  /* feixe do scanner e lente da LUPA */
  if (c.feixe) feixe.forca(lim((p - .24) / .46));
  if (c.lente) {
    const v = lim((p - .725) / .1), r = v * Math.PI * 4;
    lente.mostra(c, v, r);
  }
  if (!c.feixe) feixe.forca(-1);
  if (!c.lente) lente.mostra(null);

  fundo(c, prox, p, t);
  rato.mostra(c, p, t);
  const [s, q] = t > .5 ? [prox, 0] : [c, p], ponta = s.i === 0 || s.i === ultimo, emB = s.fork && q >= VIRA;
  margens[0].classList.toggle('acesa', ponta || !emB);
  margens[1].classList.toggle('acesa', ponta || emB);
  botao.hidden = !anda && (i === 0 || i === ultimo);
  navs.forEach(n => {
    n.a.style.setProperty('--c', n.c.i < i ? 1 : n.c.i > i ? 0 : p);
    n.a.classList.toggle('agora', n.c.i === i);
  });
}

/* O mouse das partes manuais: sai da faixa MANUAL, vai de opção em opção e volta para a faixa. */
const margens = $$('.margem'), botao = $('#auto');
const rato = (() => {
  const e = $('#mouse'), onda = $('#onda');
  let cena = null, ultimoP = 0;
  return {mostra(c, p, t) {
    const on = c.fork && t === 0 && p > VIRA + .005 && p < .935 && !calmo.matches;
    e.style.visibility = on ? 'visible' : 'hidden';
    if (!on) { cena = null; return; }
    const porta = {x: W - margens[1].offsetWidth / 2, y: H * .56};
    const nos = [{...porta, at: VIRA - APERTA}, ...c.miras, {...porta, at: .935}];
    let k = 0;
    while (k < nos.length - 2 && p >= nos[k + 1].at) k++;
    const a = nos[k], b = nos[k + 1], sai = a.at + APERTA, q = suave(lim((p - sai) / Math.max(.01, b.at - .008 - sai)));
    const longe = Math.hypot(b.x - a.x, b.y - a.y);
    e.style.transform = `translate3d(${mix(a.x, b.x, q) - 5}px,${mix(a.y, b.y, q) - Math.sin(Math.PI * q) * Math.min(26, longe * .12) - 3}px,0)`;
    e.classList.toggle('aperta', k > 0 && p < sai);
    if (cena === c && k > 0 && ultimoP < a.at) {            // clicou agora
      const onde = `translate(${a.x}px,${a.y}px)`;
      onda.animate([{transform: onde + ' scale(.15)', opacity: 1}, {transform: onde + ' scale(1.25)', opacity: 0}], {duration: 520, easing: 'ease-out'});
    }
    cena = c; ultimoP = p;
  }};
})();

/* O feixe e a lente passam por cima da fatura, então moram dentro dela. */
const feixe = (() => {
  const e = document.createElement('i');
  e.style.cssText = 'position:absolute;z-index:3;left:-12px;right:-12px;margin:0;height:7px;border-radius:4px;background:#ff8a3d;box-shadow:0 0 22px 8px rgba(240,127,58,.65);top:0;visibility:hidden';
  invA.append(e);
  const luz = document.createElement('i');
  luz.style.cssText = 'position:absolute;z-index:2;left:0;right:0;top:0;height:100%;margin:0;background:linear-gradient(rgba(240,127,58,0) 40%,rgba(240,127,58,.28));transform-origin:50% 0;visibility:hidden';
  invA.append(luz);
  return {forca(v) {
    const on = v > 0 && v < 1 && !calmo.matches;
    e.style.visibility = luz.style.visibility = on ? 'visible' : 'hidden';
    if (on) { e.style.transform = `translateY(${v * 330}px)`; luz.style.transform = `scaleY(${v})`; }
  }};
})();
const lente = (() => {
  const e = $('.lente').cloneNode(true);
  $('.lente').remove();
  e.removeAttribute('data-at');
  e.style.cssText = 'position:absolute;z-index:3;width:132px;left:20px;top:20px;opacity:1;visibility:hidden';
  return {mostra(c, v, r) {
    const on = c && v > 0 && v < 1 && !calmo.matches;
    e.style.visibility = on ? 'visible' : 'hidden';
    if (!on) return;
    const dono = largo.matches ? invB : invA;
    if (e.parentNode !== dono) dono.append(e);
    e.style.transform = `translate(${40 + Math.sin(r) * 58}px,${v * 200 - 20}px)`;
  }};
})();

/* ---------- fotos de fundo ---------- */
function fundo(c, prox, p, t) {
  const entra = faixa(t, .15, .85);
  const usa = new Map();
  const bota = (s, op, pp) => {
    let corte = .5;
    if (s.fork) corte = largo.matches
      ? mix(mix(mix(.5, .64, faixa(pp, .02, .1)), .36, faixa(pp, VIRA - .04, VIRA + .05)), .5, faixa(pp, .9, .98))
      : 1 - faixa(pp, VIRA - .04, VIRA + .05);
    for (const f of fotos) {
      const lado = f.chave === s.foto ? 'a' : s.fotoB && f.chave === s.fotoB ? 'b' : null;
      if (lado) usa.set(f, {op, pp, z: s.i, lado, corte: s.fork ? corte : null});
    }
  };
  bota(c, 1, p);
  if (prox && t > 0) bota(prox, entra, 0);
  for (const f of fotos) {
    const u = usa.get(f), st = f.el.style;
    if (!u) { if (st.visibility !== 'hidden') { st.visibility = 'hidden'; st.opacity = 0; } continue; }
    st.visibility = 'visible';
    st.opacity = u.op;
    st.zIndex = u.z;
    st.transform = calmo.matches ? 'none' : `translate3d(0,${mix(2.4, -2.4, u.pp)}%,0) scale(${mix(1.02, 1.08, u.pp)})`;
    if (u.corte === null) st.clipPath = 'none';
    else if (largo.matches) {
      const k = u.corte * 100, i = 9;      // corte inclinado, como as placas do símbolo da Move
      st.clipPath = u.lado === 'a' ? `polygon(0 0,${k + i}% 0,${k - i}% 100%,0 100%)` : `polygon(${k + i}% 0,100% 0,100% 100%,${k - i}% 100%)`;
    } else {
      const k = u.corte * 130 - 15;
      st.clipPath = u.lado === 'a' ? `polygon(0 0,100% 0,100% ${k - 15}%,0 ${k + 15}%)` : `polygon(0 ${k + 15}%,100% ${k - 15}%,100% 100%,0 100%)`;
    }
  }
}
$('.veu').style.zIndex = 99;

/* ---------- ligações ---------- */
let pedido = 0;
const pede = () => { pedido ||= requestAnimationFrame(() => { pedido = 0; quadro(); }); };
const refaz = () => { cenas.forEach(c => c.p = undefined); mede(); pede(); };
const campoNome = $('#nome');
campoNome.value = estado.nome;
campoNome.addEventListener('input', () => { estado.nome = campoNome.value; aplica(); });

/* "COMEÇAR ETAPAS": escreve o nome se faltar e rola devagar até o fim; qualquer gesto da pessoa devolve o controle.
   O botão do topo só aparece depois da abertura, para pausar e continuar. */
let anda = 0, pos = 0, antes = 0, letra = 0;
const poeNome = v => { campoNome.value = estado.nome = v; aplica(); };
const rotulo = () => {
  botao.setAttribute('aria-pressed', String(!!anda));
  $('span', botao).textContent = anda ? 'Pausar' : 'Continuar';
  botao.setAttribute('aria-label', anda ? 'Pausar' : 'Continuar');
};
const para = () => { cancelAnimationFrame(anda); anda = 0; rotulo(); pede(); };
const segue = agora => {
  pos += Math.min(50, agora - antes) / 1000 * H * .32;
  antes = agora;
  scrollTo(0, pos);
  if (pos >= cenas[ultimo].b) return para();
  anda = requestAnimationFrame(segue);
};
const parte = () => {
  if (anda) return;
  pos = scrollY >= cenas[ultimo].b - 4 ? 0 : scrollY;
  antes = performance.now();
  anda = requestAnimationFrame(segue);
  rotulo();
};
const largaNome = () => { clearInterval(letra); letra = 0; campoNome.classList.remove('digita'); };
const escreve = depois => {
  let n = 0;
  campoNome.classList.add('digita');
  letra = setInterval(() => {
    poeNome(PADRAO.slice(0, ++n));
    if (n < PADRAO.length) return;
    largaNome();
    setTimeout(depois, 450);
  }, calmo.matches ? 0 : 65);
};
$('#comecar').addEventListener('click', () => {
  if (letra || anda) return;
  if (campoNome.value.trim()) parte(); else escreve(parte);
});
campoNome.addEventListener('pointerdown', () => letra && largaNome());
botao.addEventListener('click', () => anda ? para() : parte());
for (const ev of ['wheel', 'touchstart']) addEventListener(ev, () => anda && para(), {passive: true});
addEventListener('keydown', e => { if (anda && e.target !== botao) para(); });
$$('a[href^="#"]').forEach(a => a.addEventListener('click', () => anda && para()));

addEventListener('scroll', pede, {passive: true});
const olha = new ResizeObserver(refaz);
olha.observe(document.documentElement);
olha.observe(cenas[0].palco);
largo.addEventListener('change', refaz);
calmo.addEventListener('change', refaz);
document.fonts?.ready.then(refaz);
addEventListener('load', refaz);

const quente = window.claude?.hot;
quente?.snapshot?.(() => ({...estado, y: scrollY}));
quente?.ready?.(d => {
  if (!d) return;
  poeNome(String(d.nome || ''));
  refaz();
  if (d.y) scrollTo(0, d.y);
});

aplica();
mede();
quadro();
}
