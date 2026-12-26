// The photograph and the harbour, both painted in code.
{
  const $ = s => document.querySelector(s);
  const random = s => () => (s = s * 16807 % 2147483647) / 2147483647;
  const noise = (seed, n = 512) => {             // smooth 1D noise in 0..1
    const r = random(seed), v = Array.from({ length: n }, r);
    return x => { const i = Math.floor(x), f = x-i, u = f*f*(3-2*f), a = v[((i%n)+n)%n], b = v[(((i+1)%n)+n)%n]; return a+(b-a)*u; };
  };
  const speckle = (c, w, h, amount) => {         // film grain burnt into the picture
    const d = c.getImageData(0, 0, w, h), r = random(99);
    for (let i = 0; i < d.data.length; i += 4) { const n = (r()-.5)*amount; d.data[i] += n; d.data[i+1] += n; d.data[i+2] += n; }
    c.putImageData(d, 0, 0);
  };

  // Moving grain over the whole page
  const g = document.createElement('canvas'); g.width = g.height = 180;
  const gc = g.getContext('2d'), gd = gc.createImageData(180, 180), gr = random(5);
  for (let i = 0; i < gd.data.length; i += 4) { gd.data[i] = gd.data[i+1] = gd.data[i+2] = gr()*255; gd.data[i+3] = 255; }
  gc.putImageData(gd, 0, 0); $('#grain').style.background = `url(${g.toDataURL()})`;

  // ---------- The photograph ----------
  // A pinhole camera 14 m up, so the shadows really do match a sun 14 degrees above the horizon.
  const F = 800, EYE = 14, HORIZON = 600, SUN = [1050, 400];
  const P = (x, y, z) => [800 + F*x/z, HORIZON - F*(y-EYE)/z];
  const away = [-.298, -.954];                   // ground direction pointing away from the sun
  const ridge = (seed, base, amp, scale) => { const n = noise(seed); return x => base - amp*(n(x/scale)*.62 + n(x/scale*2.7+9)*.25 + n(x/scale*7+3)*.13); };
  const peaks = x => 455 - 175*Math.exp(-(((x-520)/150)**2)) - 105*Math.exp(-(((x-760)/95)**2)) - 85*Math.exp(-(((x-255)/130)**2)) - ridge(12, 0, -34, 48)(x);
  const TOWER = { x: -52, z: 230, h: 34, w: 9 }, POLE = { x: 4, z: 82, h: 8 };
  {
    const c = $('#scene').getContext('2d', { willReadFrequently: true }); c.scale(1.5, 1.5);
    const poly = (pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.fill(); };
    const grad = (y0, y1, ...stops) => { const q = c.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => q.addColorStop(i/(stops.length-1), s)); return q; };
    const glow = (x, y, r, col, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.slice(0, 7)+'00'); c.globalAlpha = a; c.fillStyle = q; c.fillRect(x-r, y-r, 2*r, 2*r); c.globalAlpha = 1; };
    c.fillStyle = grad(0, 620, '#020a1f', '#0a2a66', '#3f7fd6', '#b9d8ff'); c.fillRect(0, 0, 1600, 900);
    // thin cloud
    const r = random(31);
    for (let i = 0; i < 80; i++) { const y = 60+r()*330, x = r()*1700-50, w = 120+r()*420; c.save(); c.translate(x, y); c.scale(1, .035+r()*.03); glow(0, 0, w, r() > .45 ? '#cfe4ff' : '#0a2355', .05+r()*.13); c.restore(); }
    glow(...SUN, 640, '#7db5ff', .6); glow(...SUN, 230, '#e8f3ff', .85); glow(...SUN, 48, '#ffffff', 1); glow(...SUN, 34, '#ffffff', 1);
    const range = (fn, top, bottom) => { const pts = [[0, 900]]; for (let x = 0; x <= 1600; x += 3) pts.push([x, fn(x)]); pts.push([1600, 900]); poly(pts, grad(270, 640, top, bottom)); };
    range(peaks, '#1f4f9c', '#8fbcf5');
    // faint gullies on the lit side of the peaks
    c.save(); c.globalAlpha = .08; c.lineWidth = 1.4;
    for (let i = 0; i < 170; i++) { const x = 90+r()*820, y = peaks(x)+2; c.strokeStyle = r() > .5 ? '#0a2a66' : '#d7e8ff'; c.beginPath(); c.moveTo(x, y); c.lineTo(x+(r()-.35)*40, y+20+r()*70); c.stroke(); } c.restore();
    range(ridge(44, 520, 95, 170), '#153c80', '#6a9fe6');
    range(ridge(71, 570, 90, 120), '#0c2a60', '#3f74bd');
    c.fillStyle = grad(520, 620, '#a9ceff00', '#a9ceff70'); c.fillRect(0, 500, 1600, 120);
    // valley floor
    c.fillStyle = grad(596, 900, '#5588cf', '#143a78', '#061835', '#020a1a'); c.fillRect(0, 600, 1600, 300);
    glow(SUN[0], 610, 520, '#a8ccff', .35);
    for (let i = 0; i < 2600; i++) { const z = 24+Math.pow(r(), 2)*700, x = (r()-.5)*z*2.2, [px, py] = P(x, 0, z), s = 60/z; c.fillStyle = r() > .6 ? '#8db9f51c' : '#00061530'; c.fillRect(px, py, 14*s+3, 1.2*s+.6); }
    // field edges
    [120, 170, 250, 360, 500].forEach(z => { c.strokeStyle = '#04122c80'; c.lineWidth = 300/z; c.beginPath(); c.moveTo(...P(-z*1.1, 0, z*.96)); c.lineTo(...P(z*1.1, 0, z*1.06)); c.stroke(); });
    const shadow = (x, z, h, w) => {
      const L = h*4, a = [x-w/2, z], b = [x+w/2, z], q = ([X, Z]) => P(X, 0, Math.max(Z, 12));
      poly([q(a), q(b), q([b[0]+away[0]*L, z+away[1]*L]), q([a[0]+away[0]*L, z+away[1]*L])], '#010716b0');
    };
    const box = (x, z, w, h, fill = '#030d22') => { poly([P(x-w/2, 0, z), P(x-w/2, h, z), P(x+w/2, h, z), P(x+w/2, 0, z)], fill); };
    // woodland and village, far to near
    for (let i = 0; i < 260; i++) { const z = 270+r()*260, x = (r()-.5)*z*2.1; if (Math.abs(x-z*.05) < 14) continue; const h = 7+r()*9; poly([P(x-h*.24, 0, z), P(x, h, z), P(x+h*.24, 0, z)], z > 400 ? '#1a4687' : '#0c2857'); }
    [[-100, 250, 14], [-84, 238, 10], [-72, 262, 13], [-32, 240, 12], [-18, 255, 10], [-2, 246, 13], [30, 262, 12], [48, 250, 15], [-118, 244, 11], [66, 270, 11]].forEach(([x, z, w]) => {
      const h = 5+r()*3; shadow(x, z, h+3, w); box(x, z, w, h, '#051631');
      poly([P(x-w*.58, h, z), P(x-w*.3, h+4.5, z), P(x+w*.3, h+4.5, z), P(x+w*.58, h, z)], '#0a2450');
      c.strokeStyle = '#bcd9ff'; c.lineWidth = 1; c.beginPath(); c.moveTo(...P(x-w*.3, h+4.5, z)); c.lineTo(...P(x+w*.3, h+4.5, z)); c.stroke();
      const [wx, wy] = P(x+(r()-.5)*w*.5, h*.5, z); c.fillStyle = '#dcecff'; c.fillRect(wx, wy, 2.6, 3.2);
    });
    { const { x, z, h, w } = TOWER; shadow(x, z, h, w); box(x+11, z, 20, 9, '#04122b'); poly([P(x+1, 9, z), P(x+4, 15, z), P(x+19, 15, z), P(x+22, 9, z)], '#0a2450');
      box(x, z, w, h*.64, '#030e24'); poly([P(x-w*.6, h*.64, z), P(x, h, z), P(x+w*.6, h*.64, z)], '#06193a');
      c.strokeStyle = '#cfe3ff'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(...P(x+w/2, 0, z)); c.lineTo(...P(x+w/2, h*.64, z)); c.moveTo(...P(x+w*.6, h*.64, z)); c.lineTo(...P(x, h, z)); c.stroke();
      const [bx, by] = P(x, h*.52, z); c.fillStyle = '#5c93dd'; c.fillRect(bx-2.5, by-5, 5, 9); }
    // road, running to the village
    const mid = z => 13*Math.sin(z/95)+z*.02, road = [], back = [];
    for (let z = 21; z < 330; z += 3) { road.push(P(mid(z)-3.4, 0, z)); back.unshift(P(mid(z)+3.4, 0, z)); }
    poly([...road, ...back], grad(620, 900, '#9cc4fa', '#3a6cb5', '#14356e'));
    for (let z = 24; z < 200; z += 9) poly([P(mid(z)-.1, 0, z), P(mid(z)+.1, 0, z), P(mid(z+4)+.1, 0, z+4), P(mid(z+4)-.1, 0, z+4)], '#e4f0ff90');
    // poles with wire
    const poles = [POLE.z+150, POLE.z+100, POLE.z+50, POLE.z].map(z => [z === POLE.z ? POLE.x : mid(z)-6.5, z]);
    poles.forEach(([x, z]) => { shadow(x, z, POLE.h, .34); });
    poles.forEach(([x, z], i) => {
      box(x, z, .3, POLE.h, '#020a1c'); poly([P(x-1.1, 7.3, z), P(x-1.1, 7.5, z), P(x+1.1, 7.5, z), P(x+1.1, 7.3, z)], '#020a1c');
      if (i) [-1, 1].forEach(s => { const [px, pz] = poles[i-1], a = P(px+s, 7.5, pz), b = P(x+s, 7.5, z); c.strokeStyle = '#020a1cc0'; c.lineWidth = 1; c.beginPath(); c.moveTo(...a); c.quadraticCurveTo((a[0]+b[0])/2, (a[1]+b[1])/2+14, ...b); c.stroke(); });
    });
    // road sign, close to the camera
    box(12.1, 27, .14, 11.4, '#010714'); box(16.9, 27, .14, 11.4, '#010714');
    { const [x0, y0] = P(11.4, 11.8, 27), [x1, y1] = P(17.6, 9.4, 27);
      c.fillStyle = '#0b2f73'; c.fillRect(x0, y0, x1-x0, y1-y0); c.strokeStyle = '#d9e9ff'; c.lineWidth = 2; c.strokeRect(x0+4, y0+4, x1-x0-8, y1-y0-8);
      c.fillStyle = '#eaf3ff'; c.font = '600 34px Helvetica,Arial,sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'center'; c.fillText('Hořice', (x0+x1)/2, (y0+y1)/2+1);
      // wind-packed snow hides all of the name but one letter
      const rs = random(23); c.save(); c.beginPath(); c.rect(x0, y0-9, x1-x0, y1-y0+9); c.clip();
      const mx = (x0+x1)/2-1, blob = (x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, q, q*.8, 0, 0, 7); c.fill(); };
      ['#7fa9e4', '#c4dbfb'].forEach((col, k) => { for (let i = 0; i < 130; i++) { const s = i%2 ? 1 : -1, q = 5+rs()*7; blob(mx+s*(10+q+rs()*62)-k, y0+4+rs()*(y1-y0-6)-k*2, q, col); } });
      for (let x = x0; x < x1; x += 5) blob(x, y0, 4+rs()*4, '#dceaff'); c.restore(); }
    // foreground bank and grass
    const bank = x => 872 - 26*noise(8)(x/210) + Math.max(0, 40-Math.abs(x-880)*.12);
    const pts = [[0, 900]]; for (let x = 0; x <= 1600; x += 8) pts.push([x, bank(x)]); pts.push([1600, 900]); poly(pts, '#010613');
    c.strokeStyle = '#010613'; for (let i = 0; i < 1100; i++) { const x = r()*1600, y = bank(x)+4, h = 6+r()*24; c.lineWidth = .8+r(); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x, y-h*.6, x+(r()-.4)*13, y-h); c.stroke(); }
    // lens: glare, then darkened corners
    c.globalCompositeOperation = 'screen'; glow(...SUN, 420, '#5f9dff', .4); c.save(); c.translate(...SUN); c.scale(1, .012); glow(0, 0, 900, '#9cc6ff', .8); c.restore(); c.globalCompositeOperation = 'source-over';
    const v = c.createRadialGradient(800, 430, 420, 800, 450, 1000); v.addColorStop(0, '#00030900'); v.addColorStop(1, '#000309e0'); c.fillStyle = v; c.fillRect(0, 0, 1600, 900);
    speckle(c, 2400, 1350, 20);
  }

  const line = (a, b, cls = '') => `<path class="${cls}" d="M${a}L${b}"/>`;
  const box = (x0, y0, x1, y1) => { const k = 14; return `<path d="M${x0} ${y0+k}V${y0}H${x0+k}M${x1-k} ${y0}H${x1}V${y0+k}M${x1} ${y1-k}V${y1}H${x1-k}M${x0+k} ${y1}H${x0}V${y1-k}"/>`; };
  let sky = 'M'; for (let x = 130; x <= 930; x += 4) sky += `${x} ${peaks(x).toFixed(1)}L`; sky = sky.slice(0, -1);
  const [sx0, sy0] = P(11.4, 11.8, 27), [sx1, sy1] = P(17.6, 9.4, 27);
  const top = P(POLE.x, POLE.h, POLE.z), foot = P(POLE.x, 0, POLE.z), tip = P(POLE.x+away[0]*32, 0, POLE.z+away[1]*32);
  const spire = P(TOWER.x, TOWER.h, TOWER.z), church = P(TOWER.x, 0, TOWER.z);

  // x, y, zoom: where the camera looks in the picture
  const STEPS = [
    { x: 800, y: 450, zoom: 1, title: 'Somebody posts a photograph', text: 'No caption, no location, and the metadata has been stripped. All you have is what the lens let in.', left: '149,000,000 km²', mark: '' },
    { x: (sx0+sx1)/2, y: (sy0+sy1)/2+40, zoom: 2.3, title: 'Start with one letter', text: 'Snow hides the road sign, except for an ř. It belongs to Czech and almost nothing else. One character removes the rest of the world.', left: '78,900 km²', mark: box(sx0-14, sy0-14, sx1+14, sy1+14) },
    { x: 520, y: 400, zoom: 1.6, title: 'Trace the skyline', text: 'Mountains don’t move. Compare the ridge with public elevation data and only a few valleys see it in this shape.', left: '210 km²', mark: `<path class="soft" d="${sky}"/><path d="${sky}"/>` },
    { x: spire[0]+20, y: spire[1]-70, zoom: 1.6, title: 'Line things up', text: 'The spire sits below the dip between two summits. Draw that line on a map and the photographer was standing somewhere on it.', left: '40 m of roadside', mark: line([spire[0], 285], [church[0], church[1]+70], 'dash') + box(spire[0]-34, spire[1]-12, spire[0]+34, church[1]+10) },
    { x: (foot[0]+tip[0])/2, y: 735, zoom: 2.4, title: 'Read the shadow', text: 'The shadow is four times as long as the pole is tall, so the sun was 14° up. Its height and direction give the hour, and leave two possible dates.', label: 'When it was taken', left: 'about 8 am\n3 March or 10 October', mark: line(foot, tip, 'soft') + line(foot, tip) + line(foot, top) + line(top, tip, 'dash') },
  ];
  $('.steps').innerHTML = STEPS.map(s => `<div><h2>${s.title}</h2><p>${s.text}</p></div>`).join('');
  $('#marks').innerHTML = STEPS.map(s => `<g>${s.mark}</g>`).join('');
  const photo = $('.photo'), plate = $('.plate'), words = [...$('.steps').children], marks = [...$('#marks').children];
  let step = -1, now = null, awake = false;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const place = () => {
    const r = photo.getBoundingClientRect(), W = innerWidth, H = innerHeight;
    const t = Math.max(0, Math.min(.9999, -r.top/(r.height-H))), i = Math.floor(t*STEPS.length), s = STEPS[i];
    if (i !== step) {
      step = i; [words, marks].forEach(l => l.forEach((el, k) => el.classList.toggle('on', k === i)));
      $('#left').textContent = s.left; $('#leftLabel').textContent = s.label || 'Area left to search';
    }
    const goal = [s.x, s.y, Math.max(1, s.zoom*(W < H ? .75 : 1)) * (calm ? 1 : 1 + .07*(t*STEPS.length-i))];
    now = now && !calm ? now.map((v, k) => v+(goal[k]-v)*.055) : goal;
    const k = Math.max(W/1600, H/900)*now[2];
    // keep the subject above the caption, and never show past the picture's edge
    const x = Math.min(0, Math.max(W-1600*k, W/2-now[0]*k)), y = Math.min(0, Math.max(H*.72-900*k, H*.4-now[1]*k));
    plate.style.transform = `translate(${x}px,${y}px) scale(${k})`;
    if (awake && !calm) requestAnimationFrame(place);
  };
  const photoWatch = new IntersectionObserver(([e]) => { const was = awake; awake = e.isIntersecting; if (awake && !was) requestAnimationFrame(place); });
  photoWatch.observe(photo); place();
  if (calm) ['scroll', 'resize'].forEach(n => addEventListener(n, place, { passive: true }));

  // ---------- The harbour from above ----------
  const harbour = (id, later) => {
    const c = $(id).getContext('2d', { willReadFrequently: true }), r = random(17);
    const quay = x => 560 + 26*Math.sin(x/310) + 16*noise(3)(x/60);
    const rect = (x, y, w, h, col) => { c.fillStyle = col; c.fillRect(x, y, w, h); };
    const cast = (x, y, w, h, s) => rect(x+s, y+s*.6, w, h, '#000309a8');
    const sea = c.createLinearGradient(0, 520, 0, 1000); sea.addColorStop(0, '#0b3476'); sea.addColorStop(.4, '#06204f'); sea.addColorStop(1, '#020d26'); c.fillStyle = sea; c.fillRect(0, 0, 2000, 1000);
    for (let i = 0; i < 5000; i++) { const x = r()*2000, y = 540+r()*460; c.fillStyle = r() > .5 ? '#6ea8ff12' : '#00061a22'; c.fillRect(x, y, 8+r()*34, 1.3); }
    // land
    c.beginPath(); c.moveTo(0, 0); for (let x = 0; x <= 2000; x += 5) c.lineTo(x, quay(x)); c.lineTo(2000, 0); c.closePath();
    c.save(); c.shadowColor = '#7fb4ff90'; c.shadowBlur = 26; c.fillStyle = '#12294f'; c.fill(); c.restore(); c.save(); c.clip();
    for (let i = 0; i < 1500; i++) { const q = 20+r()*110; c.fillStyle = r() > .5 ? '#2b518c14' : '#02081a1c'; c.beginPath(); c.ellipse(r()*2000, r()*620, q, q*.6, r()*3, 0, 7); c.fill(); }
    // roads
    c.strokeStyle = '#4f7fc4'; c.lineWidth = 11; c.beginPath(); c.moveTo(0, 90); c.bezierCurveTo(500, 40, 760, 130, 1010, 92); c.lineTo(2000, 60); c.moveTo(1010, 92); c.lineTo(1025, 520); c.moveTo(0, 505); c.lineTo(2000, 500); c.stroke();
    c.strokeStyle = '#0a1c3e'; c.lineWidth = 1.5; c.setLineDash([12, 10]); c.stroke(); c.setLineDash([]);
    // town blocks and warehouses
    for (let x = 30; x < 960; x += 62) for (let y = 145; y < 460; y += 56) { if (r() < .16) continue; const w = 22+r()*28, h = 18+r()*26; cast(x, y, w, h, 7); rect(x, y, w, h, ['#3e69aa', '#5b8bd0', '#274c86', '#86b0ea'][r()*4|0]); rect(x, y, w, 2, '#d0e4ff80'); }
    for (let i = 0; i < 5; i++) { const x = 1090+i*172; cast(x, 418, 142, 50, 9); rect(x, 418, 142, 50, '#6d9add'); for (let k = 6; k < 142; k += 9) rect(x+k, 418, 1.4, 50, '#2f5a9c'); }
    c.restore();
    // floating-roof tanks: the inner shadow grows as the roof sinks
    [[1140, 205], [1300, 205], [1460, 205], [1620, 205], [1780, 205], [1220, 335], [1380, 335], [1540, 335], [1700, 335], [1860, 335]].forEach(([x, y], i) => {
      const R = 56, sink = later && i !== 4 && i !== 9 ? 25+(i*7%9) : 5+(i*5%6);
      c.fillStyle = '#000309a8'; c.beginPath(); c.ellipse(x+13, y+8, R, R, 0, 0, 7); c.fill();
      c.fillStyle = '#d5e6ff'; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
      c.save(); c.beginPath(); c.arc(x, y, R-4, 0, 7); c.clip(); rect(x-R, y-R, 2*R, 2*R, '#010a20');
      c.fillStyle = '#7ca9ea'; c.beginPath(); c.arc(x+sink, y+sink*.6, R-4, 0, 7); c.fill(); c.strokeStyle = '#a9caf8'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x+sink*.5, y+sink*.3); c.lineTo(x+R, y+R*.5); c.stroke(); c.restore();
    });
    // jetty and pipes
    cast(1400, 545, 22, 215, 8); rect(1400, 545, 22, 215, '#88b2ec'); cast(1180, 748, 460, 20, 8); rect(1180, 748, 460, 20, '#9cc2f6'); rect(1409, 400, 3, 350, '#e2eeff');
    [1235, 1330, 1490, 1585].forEach(x => { cast(x, 762, 16, 16, 6); rect(x, 762, 16, 16, '#d5e6ff'); });
    const ship = (x, y, L, B, deck, a = 0) => {
      c.save(); c.translate(x, y); c.rotate(a); const hull = () => { c.beginPath(); c.moveTo(-L/2, -B/2); c.lineTo(L*.38, -B/2); c.quadraticCurveTo(L*.48, -B*.4, L/2, 0); c.quadraticCurveTo(L*.48, B*.4, L*.38, B/2); c.lineTo(-L/2, B/2); c.closePath(); c.fill(); };
      c.save(); c.translate(9, 6); c.fillStyle = '#000309a8'; hull(); c.restore(); c.fillStyle = deck; hull();
      rect(-L*.33, -1.5, L*.66, 3, '#d9e8ff'); for (let k = -.26; k < .36; k += .1) rect(L*k, -B*.36, 1.5, B*.72, '#0c2450');
      rect(-L*.46, -B*.4, L*.08, B*.8, '#eef5ff'); rect(-L*.43, -B*.14, L*.03, B*.28, '#0c2450'); c.restore();
    };
    if (!later) ship(1410, 812, 420, 66, '#2b5599');
    [[260, 620], [310, 634], [520, 606], [565, 618], [720, 612]].forEach(([x, y], i) => ship(x+(later ? i*9-14 : 0), y+(later ? i*3 : 0), 46, 13, '#7faaea', .2+i*.5));
    const [ux, uy] = later ? [420, 860] : [820, 905];    // a small boat under way
    const wake = c.createLinearGradient(ux-300, 0, ux, 0); wake.addColorStop(0, '#bcd9ff00'); wake.addColorStop(1, '#bcd9ffb0'); c.fillStyle = wake;
    c.beginPath(); c.moveTo(ux, uy); c.lineTo(ux-300, uy-32); c.lineTo(ux-230, uy); c.lineTo(ux-300, uy+32); c.fill(); ship(ux, uy, 74, 18, '#a9caf8');
    // thin cloud on the second pass
    if (later) for (let i = 0; i < 16; i++) { const x = 1650+r()*420, y = 720+r()*300, q = 60+r()*130, k = c.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, '#cfe3ff16'); k.addColorStop(1, '#cfe3ff00'); c.fillStyle = k; c.fillRect(x-q, y-q, 2*q, 2*q); }
    speckle(c, 2000, 1000, 26);
  };
  harbour('#before', false); harbour('#after', true);

  // The divider sweeps by itself until someone takes hold of it
  const wipe = $('#wipe'), compare = $('.compare');
  let held = calm, sweeping = false;
  const set = v => compare.style.setProperty('--x', v + '%');
  ['pointerdown', 'keydown', 'input'].forEach(n => wipe.addEventListener(n, () => { held = true; set(wipe.value); }));
  const sweep = t => { if (held || !sweeping) return; const v = 60 + 24*Math.sin(t/1900); wipe.value = v; set(v); requestAnimationFrame(sweep); };
  const wipeWatch = new IntersectionObserver(([e]) => { const was = sweeping; sweeping = e.isIntersecting; if (sweeping && !was) requestAnimationFrame(sweep); });
  wipeWatch.observe(compare);
}
