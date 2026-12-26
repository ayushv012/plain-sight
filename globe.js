// The planet behind the page: plain WebGL, no libraries. Scroll position picks the camera shot.
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
{
  // lat, lon face the camera; d is camera distance in Earth radii; x, y shift the globe on screen.
  // show = brightness of [aircraft, ships, satellites, cities]
  const SHOTS = {
    hero:   { lat: 30, lon: 12,  d: 1.75, x: .42,  y: -.42, show: [.55, .25, .2, 1] },
    air:    { lat: 40, lon: -28, d: 1.7,  x: .4,   y: -.25, show: [1.5, 0, 0, .7] },
    sea:    { lat: 14, lon: 72,  d: 1.62, x: -.68, y: -.1,  show: [0, 1.7, 0, .35] },
    orbit:  { lat: 8,  lon: 125, d: 2.45, x: .5,   y: 0,    show: [0, 0, 2.4, .5] },
    ground: { lat: 47, lon: 372, d: 1.38, x: -.95, y: -.3,  show: [.12, .1, 0, 1.6] },
    care:   { lat: 2,  lon: 565, d: 1.5,  x: .3,   y: -1.0, show: [.12, .1, .05, .45] },
    end:    { lat: 24, lon: 650, d: 1.25, x: 0,    y: -2.3, show: [.3, .2, 0, .8] },
  };
  const CITIES = [[51.5,-.1],[48.9,2.3],[40.4,-3.7],[52.5,13.4],[41.9,12.5],[50.1,14.4],[59.3,18.1],[55.8,37.6],[41,29],[30,31.2],[6.5,3.4],[-1.3,36.8],[-26.2,28],[25.2,55.3],[24.7,46.7],[35.7,51.4],[28.6,77.2],[19.1,72.9],[13.1,80.3],[23.8,90.4],[13.8,100.5],[1.35,103.8],[-6.2,106.8],[14.6,121],[22.3,114.2],[31.2,121.5],[39.9,116.4],[37.6,127],[35.7,139.7],[-33.9,151.2],[-37.8,145],[-36.8,174.8],[21.3,-157.9],[34,-118.2],[37.8,-122.4],[47.6,-122.3],[39.7,-105],[41.9,-87.6],[29.8,-95.4],[33.7,-84.4],[25.8,-80.2],[40.7,-74],[43.7,-79.4],[19.4,-99.1],[4.7,-74.1],[-12,-77],[-33.4,-70.7],[-34.6,-58.4],[-23.5,-46.6],[-8,-34.9],[64.1,-21.9],[38.7,-9.1],[53.3,-6.3],[60.2,24.9],[50.5,30.5],[33.6,-7.6],[14.7,-17.5],[9,38.7],[-33.9,18.4],[61.2,-149.9]];
  const FLIGHTS = [[0,41],[1,41],[2,40],[3,37],[0,42],[51,41],[50,0],[52,41],[0,13],[13,16],[13,21],[21,29],[28,33],[28,34],[27,35],[25,34],[24,0],[8,13],[8,20],[41,48],[2,47],[33,32],[32,28],[29,31],[12,0],[12,13],[37,1],[40,44],[44,46],[33,43],[41,33],[16,24],[56,49],[10,0],[59,28],[42,3],[39,4],[53,25],[20,28],[21,22],[41,50],[50,6],[36,0]];
  const LANES = [
    [[51.9,3.8],[50.5,0],[48.8,-5.5],[43.5,-10],[36,-9.8],[35.95,-5.6],[37.5,3],[37.3,11],[34.5,21],[31.6,32.3],[29.8,32.6],[27,34.5],[20,38.7],[12.6,43.3],[12.3,51],[6,73],[5.7,81],[6,95],[2.8,101],[1.2,104],[8,109],[16,114],[21.8,114.5],[25,120.3],[31,122.8]],
    [[26.5,52],[26.4,56.6],[24.5,59],[17,65],[7.5,76],[5.7,81]],
    [[26.4,56.6],[22,61],[10,56],[-8,46],[-26,37],[-35.5,22],[-34,17],[-15,3],[8,-17],[22,-19],[36,-11],[43.5,-10]],
    [[31,122.8],[32,130],[38,145],[46,170],[48,190],[44,215],[37,236],[33.6,241.6]],
    [[40.3,-73.5],[42,-60],[47,-35],[49.3,-10],[48.8,-5.5]],
    [[-24.2,-46],[-15,-36],[-6,-33],[10,-27],[28,-18],[36,-11]],
    [[29,-94],[24.5,-83],[25,-79.5],[32,-70],[40,-50],[49.3,-10]],
    [[-32.2,152.5],[-25,154.5],[-11,150],[5,143],[20,137],[34,139.5]],
  ];

  const canvas = document.getElementById('globe');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  const rad = Math.PI / 180;
  const vec = (lat, lon, r = 1) => [r*Math.cos(lat*rad)*Math.sin(lon*rad), r*Math.sin(lat*rad), r*Math.cos(lat*rad)*Math.cos(lon*rad)];
  const slerp = (a, b, t) => {
    const w = Math.acos(Math.min(1, a[0]*b[0]+a[1]*b[1]+a[2]*b[2])) || 1e-5, s = Math.sin(w);
    const p = Math.sin((1-t)*w)/s, q = Math.sin(t*w)/s;
    return [a[0]*p+b[0]*q, a[1]*p+b[1]*q, a[2]*p+b[2]*q];
  };
  let seed = 7;
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

  // Every dot: x, y, z, kind, phase, size. Kinds: 0 land, 1 aircraft, 2 ships, 3 satellites, 4 cities
  const dots = [];
  const mask = Uint8Array.from(atob(LAND), c => c.charCodeAt(0));
  const N = innerWidth < 760 ? 90000 : 170000;
  for (let i = 0; i < N; i++) {
    const y = 1 - 2*(i+.5)/N, lon = (i*137.50776405) % 360 - 180, lat = Math.asin(y)/rad;
    const k = Math.min(359, Math.floor((90-lat)*2))*720 + Math.min(719, Math.floor((lon+180)*2));
    if (mask[k>>3] >> (k&7) & 1) dots.push(...vec(lat, lon), 0, rnd(), 1.15 + rnd()*.6);
  }
  CITIES.forEach(([lat, lon]) => {
    dots.push(...vec(lat, lon, 1.002), 4, rnd(), 6);
    for (let i = 0; i < 90; i++) {
      const r = Math.pow(rnd(), 2)*3.2, a = rnd()*6.283;
      dots.push(...vec(lat + r*Math.sin(a), lon + r*Math.cos(a)/Math.cos(lat*rad), 1.001), 4, rnd(), .7 + rnd()*1.5);
    }
  });
  FLIGHTS.forEach(([i, j]) => {
    const a = vec(...CITIES[i]), b = vec(...CITIES[j]), off = rnd();
    const len = Math.acos(a[0]*b[0]+a[1]*b[1]+a[2]*b[2]), n = Math.round(len*420);
    for (let k = 0; k <= n; k++) {
      const t = k/n, p = slerp(a, b, t), h = 1 + Math.sin(Math.PI*t)*len*.09;
      dots.push(p[0]*h, p[1]*h, p[2]*h, 1, t + off, 1.5);
    }
  });
  LANES.forEach(lane => {
    const off = rnd(); let travelled = 0;
    lane.slice(1).forEach((to, i) => {
      const a = vec(...lane[i]), b = vec(...to), len = Math.acos(Math.min(1, a[0]*b[0]+a[1]*b[1]+a[2]*b[2]));
      const n = Math.ceil(len*260);
      for (let k = 0; k < n; k++) {
        const p = slerp(a, b, k/n), j = () => (rnd()-.5)*.009;
        dots.push(p[0]*1.002+j(), p[1]*1.002+j(), p[2]*1.002+j(), 2, off + travelled + len*k/n, 1.7);
      }
      travelled += len;
    });
  });
  for (let o = 0; o < 9; o++) {              // near-polar orbits, like most imaging satellites
    const node = o*20*rad, inc = 98.6*rad, off = rnd();
    for (let k = 0; k < 900; k++) {
      const u = k/900*6.28318, r = 1.123;
      const x = Math.cos(u), y = Math.sin(u)*Math.sin(inc), z = Math.sin(u)*Math.cos(inc);
      dots.push(r*(x*Math.cos(node)+z*Math.sin(node)), r*y, r*(z*Math.cos(node)-x*Math.sin(node)), 3, k/900 + off, 1.4);
    }
  }

  const camera = `
    uniform vec2 res, shift; uniform float d, f, time; uniform vec3 sun;`;
  const SPHERE = `precision highp float; ${camera}
    float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
    void main(){
      vec2 uv=(gl_FragCoord.xy*2.-res)/res.y;
      vec3 rd=normalize(vec3((uv-shift)/f,-1.)), ro=vec3(0,0,d);
      float b=dot(ro,rd), h=b*b-(d*d-1.);
      vec3 near=ro-rd*b; float miss=length(near);
      vec3 col=vec3(0.,.004,.014);
      // stars
      vec2 g=gl_FragCoord.xy/res.y*170.; vec2 id=floor(g); float s=hash(id);
      if(s>.982){vec2 c=fract(g)-.5; float tw=.65+.35*sin(time*1.3+s*900.);
        col+=vec3(.55,.72,1.)*smoothstep(.3,.0,length(c))*tw*(s-.982)*44.*smoothstep(1.02,1.3,miss);}
      vec3 n=normalize(near); float side=dot(n,sun);
      float lit=smoothstep(-.55,1.,side);
      if(h>0.&&b<0.){
        vec3 p=ro+rd*(-b-sqrt(h)); float fres=1.-max(0.,dot(p,-rd));
        float day=smoothstep(-.12,.5,dot(p,sun));
        col=vec3(.0,.007,.024)+vec3(.004,.03,.1)*day;
        col+=vec3(.04,.2,.75)*pow(fres,3.2)*(.12+1.1*lit);
        col+=vec3(.5,.75,1.)*pow(fres,11.)*lit*1.5;
        float e=smoothstep(.0,.5,dot(p,sun)); col+=vec3(.05,.2,.6)*e*.5*fres;
      }else{
        float a=max(0.,miss-1.);
        col+=vec3(.06,.27,1.)*exp(-a*13.)*(.09+1.1*lit);
        col+=vec3(.55,.78,1.)*exp(-a*75.)*lit*1.2;
        col+=vec3(.02,.1,.42)*exp(-a*3.2)*lit*.55;
      }
      col=1.-exp(-col*1.35);
      col+=(hash(gl_FragCoord.xy*.713+fract(time))-.5)/160.;
      gl_FragColor=vec4(col,1.);
    }`;
  const DOT_V = `precision highp float; attribute vec3 pos; attribute vec3 meta; ${camera}
    uniform vec2 turn; uniform vec4 show; uniform float px; varying vec4 c;
    void main(){
      float kind=meta.x, ph=meta.y;
      float cl=cos(turn.y), sl=sin(turn.y); vec3 p=vec3(pos.x*cl-pos.z*sl, pos.y, pos.x*sl+pos.z*cl);
      float ct=cos(turn.x), st=sin(turn.x); p=vec3(p.x, p.y*ct-p.z*st, p.y*st+p.z*ct);
      vec3 ro=vec3(0,0,d), v=p-ro; float len=length(v); vec3 rd=v/len;
      float b=dot(ro,rd), h=b*b-(d*d-1.);
      float vis=(h>0.&&-b-sqrt(h)<len-.012)?0.:1.;
      vec2 q=p.xy*f/(d-p.z)+shift;
      float light=smoothstep(-.15,.7,dot(normalize(p),sun)), a=0., grow=1.; vec3 col=vec3(.2,.48,1.);
      float edge=smoothstep(0.,.3,dot(normalize(p),-rd));
      if(kind<.5){ a=(.7+.5*light)*(.35+.65*edge)*(.75+.25*ph); col=mix(vec3(.13,.38,1.),vec3(.5,.74,1.),light); }
      else if(kind<1.5){ float t=fract(ph*1.-time*.045); float tail=pow(t,14.); a=show.x*(.13+tail); grow=1.+tail*1.6; col=mix(col,vec3(.9,.96,1.),tail); }
      else if(kind<2.5){ float t=fract(ph*3.-time*.05); float tail=pow(t,9.); a=show.y*(.2+tail*.9); grow=1.+tail*1.3; col=mix(vec3(.1,.42,1.),vec3(.8,.93,1.),tail); }
      else if(kind<3.5){ float t=fract(ph-time*.03); float tail=pow(t,26.); a=show.z*(.14+tail); grow=1.+tail*2.6; col=mix(col,vec3(1.),tail); }
      else { a=show.w*(.42+.2*sin(time*1.5+ph*40.)); col=mix(vec3(.4,.68,1.),vec3(1.),ph*.6); if(meta.z>5.) a*=.5; }
      c=vec4(col,a*vis);
      float s=meta.z*grow*px*f*1.05/(d-p.z);
      gl_PointSize=max(s,1.3); if(s<1.3) c.a*=s/1.3;
      gl_Position=vis<.5?vec4(2,2,2,1):vec4(q.x*res.y/res.x,q.y,0,1);
    }`;
  const DOT_F = `precision mediump float; varying vec4 c;
    void main(){ float r=length(gl_PointCoord-.5); gl_FragColor=vec4(c.rgb,1.)*c.a*smoothstep(.5,.12,r); }`;

  const build = (v, f) => {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(([type, src]) => {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    });
    gl.linkProgram(p);
    const cache = {};
    return { p, at: n => gl.getAttribLocation(p, n), u: n => cache[n] ??= gl.getUniformLocation(p, n) };
  };

  if (gl) {
    const sphere = build('attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}', SPHERE), points = build(DOT_V, DOT_F);
    const fill = data => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW); return b; };
    const tri = fill([-1,-1,3,-1,-1,3]), cloud = fill(dots), count = dots.length/6;
    gl.blendFunc(gl.ONE, gl.ONE);
    const sun = [.42, .8, -.12], m = Math.hypot(...sun); sun.forEach((v, i) => sun[i] = v/m);

    let W, H, ratio, stops = [], cam = null, mouse = [0, 0], drift = [0, 0], view = null;
    const measure = () => {
      ratio = Math.min(devicePixelRatio || 1, 1.75); W = innerWidth; H = innerHeight;
      canvas.width = W*ratio; canvas.height = H*ratio; gl.viewport(0, 0, canvas.width, canvas.height);
      stops = [...document.querySelectorAll('[data-shot]')].map(el => {
        const r = el.getBoundingClientRect(); return { y: r.top + scrollY + r.height/2, s: SHOTS[el.dataset.shot] };
      });
    };
    const flat = s => [s.lat, s.lon, s.d, s.x, s.y, ...s.show];
    const target = () => {
      const y = scrollY + H/2; let i = stops.findIndex(s => s.y > y);
      if (i < 0) return flat(stops[stops.length-1].s);
      if (i === 0) return flat(stops[0].s);
      const a = stops[i-1], b = stops[i]; let t = (y-a.y)/(b.y-a.y); t = t*t*(3-2*t);
      const p = flat(a.s), q = flat(b.s); return p.map((v, k) => v + (q[k]-v)*t);
    };
    const uniforms = (pr, t) => {
      gl.uniform2f(pr.u('res'), canvas.width, canvas.height); gl.uniform2f(pr.u('shift'), view.x, view.y);
      gl.uniform1f(pr.u('d'), view.d); gl.uniform1f(pr.u('f'), view.f); gl.uniform1f(pr.u('time'), t);
      gl.uniform3fv(pr.u('sun'), sun);
    };
    let last = 0;
    const frame = now => {
      const t = still ? 12 : now/1000, dt = Math.min(.1, (now-last)/1000); last = now;
      const goal = target(), ease = still || !cam ? 1 : 1 - Math.exp(-dt*3.2);
      cam = cam ? cam.map((v, i) => v + (goal[i]-v)*ease) : goal;
      drift = drift.map((v, i) => v + (mouse[i]-v)*(1-Math.exp(-dt*2)));
      const aspect = W/H, tall = aspect < .9;
      const enter = still ? 0 : Math.exp(-t*.9);         // slow push in on load
      view = {
        lat: cam[0] + drift[1]*2.5, lon: cam[1] + drift[0]*4 + (still ? 0 : t*.55), d: cam[2] + enter*.9,
        x: cam[3]*aspect*(tall ? .5 : 1), y: tall ? cam[4]*.35 + .12 : cam[4], f: 1.7*(tall ? .62 : Math.min(1, aspect/1.35)),
      };
      // the photograph and harbour cover the canvas completely; don't draw under them
      const hidden = cover.some(el => { const r = el.getBoundingClientRect(); return r.top <= 0 && r.bottom >= H; });
      if (!hidden) {
        gl.disable(gl.BLEND); gl.useProgram(sphere.p); gl.bindBuffer(gl.ARRAY_BUFFER, tri);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(sphere.at('a'), 2, gl.FLOAT, false, 0, 0);
        uniforms(sphere, t); gl.drawArrays(gl.TRIANGLES, 0, 3);
        gl.enable(gl.BLEND); gl.useProgram(points.p); gl.bindBuffer(gl.ARRAY_BUFFER, cloud);
        ['pos', 'meta'].forEach((n, i) => { const l = points.at(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, i*12); });
        uniforms(points, t); gl.uniform2f(points.u('turn'), view.lat*rad, view.lon*rad);
        gl.uniform4f(points.u('show'), ...cam.slice(5)); gl.uniform1f(points.u('px'), ratio*H/900*1.25);
        gl.drawArrays(gl.POINTS, 0, count);
      }
      if (!still) requestAnimationFrame(frame);
    };
    const cover = [...document.querySelectorAll('.photo,.passes')];
    measure();
    new ResizeObserver(() => { measure(); if (still) frame(0); }).observe(document.body);
    addEventListener('resize', () => { measure(); if (still) frame(0); });
    if (still) addEventListener('scroll', () => frame(0), { passive: true });

    // Real latitude and longitude of the point under the cursor
    const out = document.getElementById('coords');
    addEventListener('pointermove', e => {
      mouse = [e.clientX/W*2-1, 1-e.clientY/H*2];
      if (!view || e.pointerType === 'touch') return;
      const x = (mouse[0]*W/H - view.x)/view.f, y = (mouse[1]-view.y)/view.f, l = Math.hypot(x, y, 1);
      const r = [x/l, y/l, -1/l], b = view.d*r[2], h = b*b - view.d*view.d + 1;
      if (h < 0 || !e.target.closest('[data-shot],body') || e.target.closest('.photo,.passes')) { out.textContent = ''; return; }
      const s = -b - Math.sqrt(h), p = [r[0]*s, r[1]*s, view.d + r[2]*s], a = view.lat*rad;
      const lat = Math.asin(Math.max(-1, Math.min(1, p[1]*Math.cos(a) + p[2]*Math.sin(a))))/rad;
      let lon = Math.atan2(p[0], p[2]*Math.cos(a) - p[1]*Math.sin(a))/rad + view.lon;
      lon = ((lon + 180) % 360 + 360) % 360 - 180;
      out.textContent = `${Math.abs(lat).toFixed(2)}° ${lat < 0 ? 'S' : 'N'}  ${Math.abs(lon).toFixed(2)}° ${lon < 0 ? 'W' : 'E'}`;
    }, { passive: true });
    requestAnimationFrame(frame);
  }
}
