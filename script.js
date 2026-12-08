const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v) => Math.min(1, Math.max(0, v));

// Sorteio com semente: o cenário é igual a cada visita
let seed = 7;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function rect(parent, x, y, width, height, cls, rx) {
  const el = document.createElementNS(NS, 'rect');
  Object.entries({ x, y, width, height, rx: rx || 0 }).forEach(([k, v]) => el.setAttribute(k, v));
  if (cls) el.setAttribute('class', cls);
  parent.appendChild(el);
}

// Prédios
function city(svg, minH, maxH) {
  for (let x = -10; x < 1450;) {
    const w = 40 + rand() * 80;
    const h = minH + rand() * (maxH - minH);
    rect(svg, x, 400 - h, w, h);
    for (let wy = 412 - h; wy < 385; wy += 18)
      for (let wx = x + 9; wx < x + w - 10; wx += 15)
        if (rand() < 0.13) rect(svg, wx, wy, 5, 7, 'win');
    x += w + rand() * 8;
  }
}
city($('.city-far'), 130, 340);
city($('.city-near'), 50, 210);

// Quarteirões do mapa
for (let y = -100; y < 900; y += 110)
  for (let x = -100; x < 1300; x += 150)
    rect($('#mapBack'), x + rand() * 14, y + rand() * 14, 112 + rand() * 18, 76 + rand() * 16,
      rand() < 0.08 ? 'park' : '', 10);

// Estrelas
const canvas = $('#stars');
function drawStars() {
  const w = (canvas.width = canvas.clientWidth);
  const h = (canvas.height = canvas.clientHeight);
  const ctx = canvas.getContext('2d');
  seed = 99;
  for (let i = 0; i < 170; i++) {
    ctx.fillStyle = `rgba(255,255,255,${0.15 + rand() * 0.7})`;
    ctx.fillRect(rand() * w, rand() * h * 0.85, rand() * 1.8, rand() * 1.8);
  }
}

// Manifesto palavra por palavra
const words = $('#words');
words.innerHTML = words.textContent.trim().split(/\s+/).map((w) => `<span>${w}</span>`).join(' ');
const spans = $$('#words span');

// Rota e paradas
const route = $('#route');
const total = route.getTotalLength();
route.style.strokeDasharray = total;
const steps = $$('.steps li');
const stops = steps.map((_, i) => {
  const p = route.getPointAtLength((total * i) / (steps.length - 1));
  const c = document.createElementNS(NS, 'circle');
  c.setAttribute('cx', p.x); c.setAttribute('cy', p.y); c.setAttribute('r', 13);
  $('#stops').appendChild(c);
  return c;
});

const hero = $('.hero');
const journey = $('.journey');
const mouse = { x: 0, y: 0, tx: 0 };
let queued = false;

function render() {
  queued = false;
  const y = scrollY;
  const vh = innerHeight;
  const max = document.documentElement.scrollHeight - vh;

  $('.progress').style.transform = `scaleX(${max ? y / max : 0})`;
  $('.nav').classList.toggle('solid', y > 40);

  // Hero: cada camada desce numa velocidade diferente
  if (!calm && y < hero.offsetHeight) {
    $$('[data-depth]').forEach((el) => {
      const mx = mouse.x * (el.dataset.mouse || 0);
      el.style.transform = `translate3d(${mx}px, ${y * el.dataset.depth}px, 0)`;
    });
    $('[data-fade]').style.opacity = 1 - clamp(y / (vh * 0.65));
  }

  // Manifesto
  const m = words.getBoundingClientRect();
  const lit = clamp((vh * 0.85 - m.top) / (m.height + vh * 0.3)) * spans.length;
  spans.forEach((s, i) => s.classList.toggle('on', i < lit));

  // Jornada
  const j = journey.getBoundingClientRect();
  const raw = clamp(-j.top / (j.height - vh));
  const p = clamp((raw - 0.04) / 0.9);
  const at = total * p;
  const pt = route.getPointAtLength(at);
  const next = route.getPointAtLength(Math.min(total, at + 2));
  const prev = route.getPointAtLength(Math.max(0, at - 2));
  const angle = (Math.atan2(next.y - prev.y, next.x - prev.x) * 180) / Math.PI;
  route.style.strokeDashoffset = total - at;
  $('#car').setAttribute('transform', `translate(${pt.x} ${pt.y}) rotate(${angle})`);
  const active = Math.round(p * (steps.length - 1));
  steps.forEach((li, i) => li.classList.toggle('on', i === active));
  stops.forEach((c, i) => c.classList.toggle('on', i <= active));

  // Em telas estreitas o mapa é cortado, então a "câmera" segue o carro
  const narrow = innerWidth / vh < 1.2;
  const camX = narrow ? 600 - pt.x : 0;
  const camY = narrow ? (330 - pt.y) * 0.7 : 0;
  $('#mapMain').setAttribute('transform', `translate(${camX} ${camY})`);
  $('#mapBack').setAttribute('transform',
    `translate(${camX * 0.4 - (calm ? 0 : p * 70)} ${camY * 0.4 + (calm ? 0 : p * 60)})`);

  if (calm) return;

  // Faixas de texto
  const mq = $('.marquee').getBoundingClientRect();
  const mp = clamp((vh - mq.top) / (vh + mq.height));
  $$('[data-slide]').forEach((el) => {
    const dir = Number(el.dataset.slide);
    const range = Math.max(0, el.scrollWidth - innerWidth);
    el.style.transform = `translate3d(${-range * (dir < 0 ? mp : 1 - mp)}px,0,0)`;
  });

  // Demais elementos: deslocamento em relação ao centro da tela
  $$('[data-drift]').forEach((el) => {
    // mede o pai, que não se move, para o efeito não realimentar a si mesmo
    const r = el.parentElement.getBoundingClientRect();
    if (r.bottom < -200 || r.top > vh + 200) return;
    const offset = r.top + r.height / 2 - vh / 2;
    el.style.transform = `translate3d(0, ${offset * el.dataset.drift}px, 0)`;
  });
}

const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };

addEventListener('scroll', schedule, { passive: true });
addEventListener('resize', () => { drawStars(); schedule(); });
if (!calm && matchMedia('(pointer: fine)').matches)
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; schedule(); });

drawStars();
render();
