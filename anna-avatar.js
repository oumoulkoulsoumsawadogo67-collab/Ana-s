/* anna-avatar.js — Anna AI : animation 2D en direct à partir de Anna.JPG
   Photo + points du visage (MediaPipe) + visèmes français.
   Aucun serveur, aucun coût. Se branche tout seul sur speechSynthesis. */
(() => {
'use strict';
const MP = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MODEL = 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';
const MAXW = 720;   // largeur de travail (plus petit = plus fluide)
const U = 0.075;    // durée d'une unité de phonème (secondes)

/* ---------- 1. Texte français -> formes de bouche [ouverture, largeur] ---------- */
const V = { A:[.9,1], E:[.5,1.1], I:[.25,1.25], O:[.6,.7], U:[.3,.6], EU:[.45,.8],
            M:[0,1], F:[.12,1], S:[.15,1.15], CH:[.2,.75], C:[.2,1], R:[.25,1], _:[.04,1] };
const VOW = 'aeiouyàâäéèêëîïôöùûüœ';
const NAS = { an:'A', am:'A', en:'A', em:'A', on:'O', om:'O', in:'E', im:'E', un:'EU' };
const ONE = { a:'A', à:'A', â:'A', ä:'A', é:'E', è:'E', ê:'E', ë:'E', i:'I', î:'I', ï:'I', y:'I',
              o:'O', ô:'O', ö:'O', u:'U', ù:'U', û:'U', ü:'U', œ:'EU' };
const isLetter = ch => /[a-zà-ÿœ]/.test(ch);

function toVisemes(text) {
  const t = text.toLowerCase(), out = [];
  const add = (k, d, ci) => out.push({ k, d, ci });
  for (let i = 0; i < t.length;) {
    const c = t[i], c2 = t.substr(i, 2), c3 = t.substr(i, 3), nx = t[i + 2] || ' ';
    if (c === ' ') { add('_', .5, i); i++; }
    else if (',;:'.includes(c)) { add('_', 3, i); i++; }
    else if ('.!?…\n'.includes(c)) { add('_', 5, i); i++; }
    else if (c3 === 'eau') { add('O', 1.8, i); i += 3; }
    else if (c2 === 'ou') { add('U', 1.6, i); i += 2; }
    else if (c2 === 'au') { add('O', 1.6, i); i += 2; }
    else if (c2 === 'eu' || c2 === 'œu') { add('EU', 1.6, i); i += 2; }
    else if (c2 === 'oi') { add('O', .7, i); add('A', 1.2, i); i += 2; }
    else if (c2 === 'ai' || c2 === 'ei') { add('E', 1.6, i); i += 2; }
    else if (c2 === 'ch') { add('CH', 1, i); i += 2; }
    else if (NAS[c2] && !VOW.includes(nx) && nx !== 'n' && nx !== 'm') { add(NAS[c2], 1.8, i); i += 2; }
    else if (c === 'e') {
      const e1 = t[i + 1] || ' ';
      const fin = !isLetter(e1) || (e1 === 's' && !isLetter(t[i + 2] || ' '));
      add(fin ? '_' : 'EU', fin ? .5 : 1, i); i++;
    }
    else if (ONE[c]) { add(ONE[c], 1.6, i); i++; }
    else {
      if ('mbp'.includes(c)) add('M', .8, i);
      else if ('fv'.includes(c)) add('F', .8, i);
      else if ('szx'.includes(c)) add('S', .8, i);
      else if (c === 'j') add('CH', .9, i);
      else if (c === 'r') add('R', .8, i);
      else if ('tdnlkqgwc'.includes(c)) add('C', .7, i);
      i++;
    }
  }
  return out;
}

/* ---------- 2. Écoute de speechSynthesis (ton code de voix reste inchangé) ---------- */
let cur = null; // phrase en cours
function attach(u) {
  const items = toVisemes(u.text || '');
  let t = 0; items.forEach(v => { v.t0 = t; t += v.d; v.t1 = t; });
  const sp = { items, total: t, rate: u.rate || 1, start: 0, limit: Infinity, text: u.text || '' };
  u.addEventListener('start', () => { sp.start = performance.now(); cur = sp; });
  u.addEventListener('boundary', e => {
    if (e.name && e.name !== 'word') return;
    let k = items.findIndex(v => v.ci >= e.charIndex);
    if (k < 0) k = items.length - 1;
    if (k < 0) return;
    sp.start = performance.now() - items[k].t0 * U / sp.rate * 1000;
    const s = sp.text.indexOf(' ', e.charIndex);
    const nxt = s < 0 ? null : items.find(v => v.ci > s);
    sp.limit = nxt ? nxt.t0 - 0.01 : Infinity;
  });
  const stop = () => { if (cur === sp) cur = null; };
  u.addEventListener('end', stop);
  u.addEventListener('error', stop);
}
const ss = window.speechSynthesis;
if (ss && !ss.__annaWrapped) {
  const orig = ss.speak.bind(ss);
  ss.speak = function (u) { try { attach(u); } catch (e) { console.warn('Anna:', e); } return orig(u); };
  ss.__annaWrapped = true;
}

/* ---------- 3. Points du visage (MediaPipe, une seule fois) ---------- */
async function detect(canvas) {
  const { FaceLandmarker, FilesetResolver } = await import(MP + '/vision_bundle.mjs');
  const fs = await FilesetResolver.forVisionTasks(MP + '/wasm');
  const fl = await FaceLandmarker.createFromOptions(fs, {
    baseOptions: { modelAssetPath: MODEL, delegate: 'CPU' }, runningMode: 'IMAGE', numFaces: 1 });
  const r = fl.detect(canvas);
  if (fl.close) fl.close();
  return r.faceLandmarks && r.faceLandmarks[0] ? r.faceLandmarks[0] : null;
}

/* ---------- 4. Rendu ---------- */
function setup(img) {
  const W = Math.min(img.naturalWidth, MAXW);
  const H = Math.round(img.naturalHeight * W / img.naturalWidth);
  const src = document.createElement('canvas'); src.width = W; src.height = H;
  const sg = src.getContext('2d', { willReadFrequently: true });
  sg.drawImage(img, 0, 0, W, H);

  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const cs = getComputedStyle(img);
  const bw = img.getBoundingClientRect().width;
  cv.className = img.className;
  cv.style.display = cs.display === 'none' ? 'block' : cs.display;
  cv.style.width = bw ? bw + 'px' : '100%';
  cv.style.maxWidth = '100%'; cv.style.height = 'auto';
  cv.style.borderRadius = cs.borderRadius;
  img.parentNode.insertBefore(cv, img);
  img.style.display = 'none';
  g.drawImage(src, 0, 0);

  const mk = () => document.createElement('canvas');
  const pm = mk(), pq = mk();
  const fit = (c, w, h) => { if (c.width !== w) c.width = w; if (c.height !== h) c.height = h; return c.getContext('2d'); };

  let L = null; // repères du visage
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function skinAt(x, y) {
    const d = sg.getImageData(Math.max(0, Math.round(x) - 2), Math.max(0, Math.round(y) - 2), 5, 5).data;
    let r = 0, gg = 0, b = 0; const n = d.length / 4;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; gg += d[i + 1]; b += d[i + 2]; }
    return [Math.round(r / n), Math.round(gg / n), Math.round(b / n)];
  }

  function build(lm) {
    const P = i => ({ x: lm[i].x * W, y: lm[i].y * H });
    const a = P(61), b = P(291);
    const eye = ([o, i, t, bt]) => {
      const O = P(o), I = P(i), T = P(t), B = P(bt);
      const e = { x: (O.x + I.x) / 2, y: (T.y + B.y) / 2, w: dist(O, I), h: dist(T, B) };
      e.skin = skinAt(e.x, e.y + e.w * .75);
      return e;
    };
    const eyes = [eye([33, 133, 159, 145]), eye([263, 362, 386, 374])];
    const brows = [P(105), P(334)];
    const nose = P(1);
    return { mx: (a.x + b.x) / 2, mw: dist(a, b), my: (P(13).y + P(14).y) / 2, chin: P(152).y,
             eyes, brows, nx: nose.x, ny: nose.y };
  }

  function mask(p, w, h, inner) {
    p.globalCompositeOperation = 'destination-in';
    p.save(); p.translate(w / 2, h / 2); p.scale(w / 2, h / 2);
    const gr = p.createRadialGradient(0, 0, inner, 0, 0, 1);
    gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    p.fillStyle = gr; p.fillRect(-1, -1, 2, 2); p.restore();
    p.globalCompositeOperation = 'source-over';
  }

  function drawMouth(o, w) {
    const { mx, mw, my, chin } = L;
    const dy = o * mw * .42;
    if (dy < .6 && Math.abs(w - 1) < .02) return;
    const x0 = Math.max(0, Math.round(mx - mw)), x1 = Math.min(W, Math.round(mx + mw));
    const y0 = Math.max(0, Math.round(my - mw * .5)), y1 = Math.min(H, Math.round(chin + mw * .3));
    const pw = x1 - x0, ph = y1 - y0, sy = my - y0, cx = mx - x0;
    if (pw < 4 || ph < 8) return;
    const p = fit(pm, pw, ph); p.clearRect(0, 0, pw, ph);
    p.save();
    p.translate(cx, 0); p.scale(w, 1); p.translate(-cx, 0);
    p.drawImage(src, x0, y0, pw, sy, 0, 0, pw, sy);                    // lèvre du haut : fixe
    if (dy > .6) p.drawImage(src, x0, my - 1, pw, 2, 0, sy, pw, dy + 1); // comblement de la bouche
    const lh = ph - sy - dy;
    if (lh > 1) p.drawImage(src, x0, my, pw, lh, 0, sy + dy, pw, lh);   // mâchoire qui descend
    if (dy > 1.5) {
      const ex = cx, ey = sy + dy / 2, rx = mw * .42, ry = dy / 2 + 1;
      p.save(); p.beginPath(); p.ellipse(ex, ey, rx, ry, 0, 0, Math.PI * 2); p.clip();
      p.fillStyle = '#2a0f12'; p.fillRect(ex - rx, ey - ry, rx * 2, ry * 2);
      p.fillStyle = '#a8505a'; p.fillRect(ex - rx, ey + ry * .25, rx * 2, ry);                 // langue
      p.fillStyle = 'rgba(240,236,228,.95)'; p.fillRect(ex - rx, ey - ry, rx * 2, ry * .55);   // dents
      p.restore();
    }
    p.restore();
    mask(p, pw, ph, .62);
    g.drawImage(pm, x0, y0);
  }

  function drawBrow(bx, by, ew, raise) {
    const rx = ew * .8, ry = ew * .3, dy = -raise * ew * .07;
    if (Math.abs(dy) < .3) return;
    const x0 = Math.max(0, Math.round(bx - rx)), y0 = Math.max(0, Math.round(by - ry));
    const w = Math.min(W - x0, Math.round(rx * 2)), h = Math.min(H - y0, Math.round(ry * 2));
    if (w < 4 || h < 4) return;
    const q = fit(pq, w, h); q.clearRect(0, 0, w, h);
    q.drawImage(src, x0, y0, w, h, 0, 0, w, h);
    mask(q, w, h, .55);
    g.drawImage(pq, x0, y0 + dy);
  }

  function drawBlink(e, b) {
    if (b < .05) return;
    const hh = Math.max(e.h / 2, e.w * .08), rx = e.w * .58, ry = hh * 1.3 * b;
    if (ry < .5) return;
    const [r, gr, bl] = e.skin;
    g.save(); g.translate(e.x, e.y); g.scale(rx, ry);
    const gd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gd.addColorStop(0, `rgba(${r},${gr},${bl},1)`);
    gd.addColorStop(.72, `rgba(${r},${gr},${bl},1)`);
    gd.addColorStop(1, `rgba(${r},${gr},${bl},0)`);
    g.fillStyle = gd; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill(); g.restore();
    g.strokeStyle = `rgba(30,20,18,${.55 * b})`; g.lineWidth = Math.max(1, e.w * .035);
    g.beginPath(); g.moveTo(e.x - e.w * .48, e.y);
    g.quadraticCurveTo(e.x, e.y + hh * .55 * b, e.x + e.w * .48, e.y); g.stroke();
  }

  /* boucle d'animation */
  let last = performance.now(), mo = 0, mwd = 1, sm = 0, brow = 0, blinkT = -1;
  let nextBlink = last + 1500;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    let to = .02, tw = 1, speaking = false;
    if (cur) {
      speaking = true;
      let u = Math.max(0, Math.min((now - cur.start) / 1000 * cur.rate / U, cur.limit));
      const v = cur.items.find(x => u < x.t1);
      if (v) { to = V[v.k][0]; tw = V[v.k][1]; } else { to = .12 + .1 * Math.sin(now / 90); }
    }
    const k = 1 - Math.exp(-dt * 22);
    mo += (to - mo) * k; mwd += (tw - mwd) * k;
    sm += ((speaking ? 1 : 0) - sm) * (1 - Math.exp(-dt * 4));
    brow += ((speaking ? .2 + .8 * Math.max(0, mo - .45) : 0) - brow) * (1 - Math.exp(-dt * 6));

    if (now > nextBlink && blinkT < 0) blinkT = 0;
    if (blinkT >= 0) {
      blinkT += dt / .18;
      if (blinkT >= 1) { blinkT = -1; nextBlink = now + (Math.random() < .15 ? 250 : 2200 + Math.random() * 4000); }
    }
    const b = blinkT >= 0 ? Math.sin(Math.PI * blinkT) : 0;

    const t = now / 1000, cx = L ? L.nx : W / 2, cy = L ? L.ny : H / 2;
    const rot = (Math.sin(t * .7) * .008 + Math.sin(t * 1.9) * .004) * (1 + sm * 1.5) + sm * Math.sin(t * 2.7) * .006;
    const tx = Math.sin(t * .5) * W * .002 * (1 + sm);
    const ty = Math.sin(t * .9 + 1) * H * .0015 + sm * mo * H * .002;
    const sc = 1.03 + Math.sin(t * .8) * .003;

    g.clearRect(0, 0, W, H);
    g.save();
    g.translate(cx, cy); g.rotate(rot); g.translate(tx, ty); g.scale(sc, sc); g.translate(-cx, -cy);
    g.drawImage(src, 0, 0);
    if (L) {
      L.brows.forEach((p, i) => drawBrow(p.x, p.y, L.eyes[i].w, brow));
      L.eyes.forEach(e => drawBlink(e, b));
      drawMouth(mo, mwd);
    }
    g.restore();
  }
  requestAnimationFrame(frame);

  detect(src).then(lm => {
    if (lm) { L = build(lm); console.log('Anna : visage détecté, animation complète'); }
    else console.warn('Anna : visage non détecté, mouvements de tête seulement');
  }).catch(e => console.warn('Anna : MediaPipe indisponible', e));
}

function init() {
  const img = document.querySelector('img[src*="anna" i]') || document.querySelector('img');
  if (!img) { console.warn('Anna : aucune image trouvée'); return; }
  const go = () => setup(img);
  if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true });
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
