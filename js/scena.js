/* Scena 3D procesu: jedna maszyna przechodząca przez kolejne etapy.
   p – pozycja w procesie: 0 = ekran startowy, 1..7 = etapy, t – czas w sekundach.
   Kolory etapów i maszyny można zmienić w obiektach TLO i KOLOR poniżej. */
(function () {
  const T = window.THREE;

  const TLO = ['#dfeaf6', '#f8e6df', '#faf3e0', '#e0ebf8', '#eceef8', '#e3edf0', '#f9ebdd', '#e0f0e9'];
  const KOLOR = {
    robot: '#f8f6f1', przegub: '#f5a35c', przenosnik: '#a9bfe6', rolki: '#eef2fa', szafa: '#a8d5c5',
    ogrodzenie: '#f3cf7d', szklo: '#bcd9f2', paleta: '#e6c49c', karton: '#efc99d', tasma: '#fbe9d2',
    plyta: '#cfd8ec', chwytak: '#8f9fc4', ciemny: '#5a6b8c', skora: '#eebf9f', granat: '#7f95c4',
    kask: '#f7c65e', mieta: '#8fc9b4', sciana: '#f3f6fb', surowy: '#aebcd1'
  };
  const OLOWEK = '#625b6b', CAD = '#4a6fb5', TUSZ = '#33456b';

  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const span = (p, a, b) => ease((p - a) / (b - a));
  // wartość z tablicy etapów: stała w trakcie etapu, płynna między etapami
  const key = (p, v) => {
    const i = clamp(Math.floor(p), 0, 7), j = Math.min(7, i + 1);
    return lerp(v[i], v[j], span(p - i, .55, .98));
  };

  window.SynergyScena = function (canvas) {
    const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-1, 1, 1, -1, .1, 80);
    const bg = new T.Color(), paper = new T.Color(), c1 = new T.Color(), c2 = new T.Color();
    scene.background = bg;

    const hemi = new T.HemisphereLight('#ffffff', '#dfe3f3', 2.05);
    const sun = new T.DirectionalLight('#fff3e2', 1.75);
    sun.position.set(-5, 10, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 30 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 5;
    scene.add(hemi, sun);

    /* ---------- klocki ---------- */
    const mats = [];
    let owner = null;
    const mat = (hex, o = {}) => {
      const m = new T.MeshLambertMaterial({ transparent: !!o.opacity, opacity: o.opacity || 1, side: o.side || T.FrontSide });
      m.userData = { base: new T.Color(hex), raw: o.raw !== false, part: owner, op: o.opacity || 1 };
      if (o.opacity) m.depthWrite = false;
      mats.push(m); return m;
    };
    const rgeo = (w, h, d, r) => {
      r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
      const x = w / 2 - r, y = h / 2 - r, s = new T.Shape();
      s.moveTo(-x, -y - 0); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
      const g = new T.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 2 });
      g.translate(0, 0, -(d - 2 * r) / 2); return g;
    };
    const add = (parent, geo, m, x = 0, y = 0, z = 0, line) => {
      const o = new T.Mesh(geo, m);
      o.position.set(x, y, z);
      const glass = m.transparent;
      o.castShadow = !glass; o.receiveShadow = !glass;
      if (line) o.userData.line = line;
      parent.add(o); return o;
    };
    const box = (parent, m, w, h, d, x, y, z, r = .03) =>
      add(parent, r ? rgeo(w, h, d, r) : new T.BoxGeometry(w, h, d), m, x, y, z, new T.EdgesGeometry(new T.BoxGeometry(w, h, d)));
    const cyl = (parent, m, r, h, x, y, z, axis = 'y', r2 = r, seg = 28) => {
      const g = new T.CylinderGeometry(r2, r, h, seg), l = new T.EdgesGeometry(new T.CylinderGeometry(r2, r, h, 16, 1), 50);
      if (axis === 'x') { g.rotateZ(Math.PI / 2); l.rotateZ(Math.PI / 2); }
      if (axis === 'z') { g.rotateX(Math.PI / 2); l.rotateX(Math.PI / 2); }
      const c = add(parent, g, m, x, y, z, l); c.userData.cyl = [axis, r, r2, h]; return c;
    };
    const cap = (parent, m, r, l, x, y, z) => add(parent, new T.CapsuleGeometry(r, l, 6, 14), m, x, y, z);

    /* ---------- maszyna z części ---------- */
    const machine = new T.Group(); scene.add(machine);
    const parts = [];
    const part = (name, pos, ex, rot, order, parent = machine) => {
      const g = new T.Group(); g.position.set(...pos); parent.add(g);
      const p = { name, g, home: new T.Vector3(...pos), ex: new T.Vector3(...ex), rot: rot || [0, 0, 0], order, e: 0, top: parent === machine };
      parts.push(p); owner = p; return g;
    };

    // płyta bazowa
    let g = part('plyta', [.55, 0, -.55], [0, .0, -.1], null, 0);
    box(g, mat(KOLOR.plyta), 1.5, .1, 1.5, 0, .05, 0);

    // przenośnik rolkowy
    const L = 3.7, CX = -2.45, CZ = .4;
    g = part('rama', [CX, 0, CZ], [-.35, 0, 1.35], null, 1);
    const mR = mat(KOLOR.przenosnik);
    box(g, mR, L, .16, .07, 0, .66, .4); box(g, mR, L, .16, .07, 0, .66, -.4);
    for (const x of [-1.6, 0, 1.6]) {
      box(g, mR, .08, .6, .08, x, .3, .4); box(g, mR, .08, .6, .08, x, .3, -.4);
      box(g, mR, .06, .06, .74, x, .24, 0, .02);
    }
    box(g, mat(KOLOR.ciemny), .42, .24, .26, 1.0, .42, .2);
    g = part('rolki', [CX, .69, CZ], [-.35, .7, 1.35], null, 2);
    const mRol = mat(KOLOR.rolki), rolki = [];
    for (let i = 0; i < 15; i++) rolki.push(cyl(g, mRol, .06, .72, -1.68 + i * .24, 0, 0, 'z'));

    // robot
    const RX = .55, RZ = -.55, H0 = .98, A1 = 1.2, A2 = 1.25, TOOL = .42;
    g = part('podstawa', [RX, .1, RZ], [0, 0, 0], null, 3);
    let m = mat(KOLOR.robot), o = mat(KOLOR.przegub);
    cyl(g, mat(KOLOR.ciemny), .4, .08, 0, .04, 0);
    cyl(g, m, .34, .34, 0, .25, 0, 'y', .27);
    const base = part('obrotnica', [0, .42, 0], [0, .55, 0], null, 4, g);
    m = mat(KOLOR.robot); o = mat(KOLOR.przegub);
    cyl(base, o, .29, .1, 0, .05, 0);
    box(base, m, .46, .42, .46, 0, .28, 0, .09);
    cyl(base, o, .17, .56, 0, H0 - .52, 0, 'z');
    const upper = part('ramie', [0, H0 - .52, 0], [-.55, .75, 0], null, 5, base);
    m = mat(KOLOR.robot); o = mat(KOLOR.przegub);
    box(upper, m, A1, .24, .22, A1 / 2, 0, 0, .1);
    box(upper, o, .34, .05, .24, A1 / 2, 0, 0, .02);
    const fore = part('przedramie', [A1, 0, 0], [.35, .5, 0], null, 6, upper);
    m = mat(KOLOR.robot); o = mat(KOLOR.przegub);
    cyl(fore, o, .155, .42, 0, 0, 0, 'z');
    box(fore, m, A2 - .1, .18, .17, A2 / 2, 0, 0, .08);
    const wrist = part('nadgarstek', [A2, 0, 0], [.35, .1, 0], null, 7, fore);
    cyl(wrist, mat(KOLOR.przegub), .1, .26, 0, 0, 0, 'z');
    const tool = part('chwytak', [0, 0, 0], [.35, -.35, .1], null, 8, wrist);
    m = mat(KOLOR.chwytak); o = mat(KOLOR.ciemny);
    cyl(tool, m, .06, .24, 0, -.18, 0);
    box(tool, m, .5, .06, .34, 0, -.32, 0, .02);
    for (const x of [-.17, .17]) for (const z of [-.1, .1]) cyl(tool, o, .045, .07, x, -.385, z, 'y', .03);

    // szafa sterownicza
    g = part('szafa', [-1.35, 0, -1.75], [-1.75, 0, -.5], null, 3);
    m = mat(KOLOR.szafa);
    box(g, m, .86, 1.6, .44, 0, .88, 0, .04); box(g, mat(KOLOR.ciemny), .8, .1, .4, 0, .05, 0, .02);
    const door = part('drzwi', [-.4, .88, .235], [-.15, .1, .95], null, 9, g);
    m = mat('#bfe2d5');
    box(door, m, .8, 1.5, .04, .4, 0, 0, .015);
    box(door, mat(KOLOR.ciemny), .4, .28, .03, .4, .36, .03, .01);
    const ekran = box(door, mat('#d5ecfb', { raw: false }), .34, .22, .02, .4, .36, .045, 0);
    cyl(door, mat(KOLOR.przegub), .035, .04, .26, .08, .03, 'z');
    cyl(door, mat(KOLOR.szafa), .035, .04, .4, .08, .03, 'z');
    cyl(door, mat(KOLOR.robot), .035, .04, .54, .08, .03, 'z');
    const lamp = part('kolumna', [.25, 1.68, 0], [.15, .65, 0], null, 10, g);
    cyl(lamp, mat(KOLOR.ciemny), .025, .2, 0, .1, 0);
    const lampy = ['#f0a79c', '#f7d58a', '#86cfae'].map((c, i) => cyl(lamp, mat(c, { raw: false }), .065, .12, 0, .26 + (2 - i) * .125, 0));

    // stanowisko palety
    const PX = 2.15, PZ = .35;
    g = part('stacja', [PX, 0, PZ], [1.0, 0, 1.2], null, 4);
    m = mat(KOLOR.plyta);
    box(g, m, 1.5, .05, 1.25, 0, .025, 0, .015);
    for (const z of [-.6, .6]) box(g, mat(KOLOR.ogrodzenie), 1.5, .14, .07, 0, .1, z, .02);

    // ogrodzenie
    const fence = (name, x, z, w, ry, ex, ord) => {
      const f = part(name, [x, 0, z], ex, null, ord); f.rotation.y = ry;
      const a = mat(KOLOR.ogrodzenie), s = mat(KOLOR.szklo, { opacity: .42, side: T.DoubleSide, raw: false });
      box(f, a, .07, 1.95, .07, -w / 2, .975, 0, .015); box(f, a, .07, 1.95, .07, w / 2, .975, 0, .015);
      box(f, a, w, .05, .05, 0, 1.9, 0, .015); box(f, a, w, .05, .05, 0, .2, 0, .015);
      box(f, s, w - .08, 1.64, .02, 0, 1.05, 0, 0);
    };
    fence('p1', .2, -2.35, 1.9, 0, [-.1, 0, -.75], 11);
    fence('p2', 2.15, -2.35, 1.9, 0, [.6, 0, -.75], 12);
    fence('p3', 3.2, -1.3, 1.95, Math.PI / 2, [1.15, 0, -.5], 13);
    fence('p4', 3.2, .65, 1.75, Math.PI / 2, [1.15, 0, 1.2], 14);
    owner = null;

    /* ---------- krawędzie: szkic i rysunek ---------- */
    // pozycja robota
    const IK = { yaw: 0, r: 1.5, y: 1.6 };
    const poseRobot = (yaw, r, y, boxYaw) => {
      base.rotation.y = -yaw;
      const dy = y + TOOL - H0 - .1 + .1, d = clamp(Math.hypot(r, dy), .3, A1 + A2 - .01);
      const a = Math.atan2(dy, r) + Math.acos(clamp((A1 * A1 + d * d - A2 * A2) / (2 * A1 * d), -1, 1));
      const b = -(Math.PI - Math.acos(clamp((A1 * A1 + A2 * A2 - d * d) / (2 * A1 * A2), -1, 1)));
      upper.rotation.z = a; fore.rotation.z = b; wrist.rotation.z = -(a + b);
      tool.rotation.y = boxYaw === undefined ? 0 : boxYaw + yaw;
    };
    poseRobot(IK.yaw, IK.r, IK.y);
    machine.updateMatrixWorld(true);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const segs = [], silC = [], silS = [];
    machine.traverse(n => {
      if (!n.userData.line) return;
      const a = n.userData.line.attributes.position;
      for (let i = 0; i < a.count; i += 2) segs.push([
        new T.Vector3().fromBufferAttribute(a, i).applyMatrix4(n.matrixWorld),
        new T.Vector3().fromBufferAttribute(a, i + 1).applyMatrix4(n.matrixWorld)]);
      if (n.userData.cyl) { // tworzące walców
        const [ax, r, r2, h] = n.userData.cyl;
        const gen = (a, to) => {
          const c = Math.cos(a), s = Math.sin(a), q = (y, k) => (ax === 'y' ? new T.Vector3(c * k, y, s * k) : new T.Vector3(c * k, s * k, y)).applyMatrix4(n.matrixWorld);
          to.push([q(-h / 2, r), q(h / 2, r2)]);
        };
        if (ax === 'y') { for (const a of [0, 1, 2, 3]) gen(a * Math.PI / 2, silC); gen(.5, silS); gen(.5 + Math.PI, silS); }
        else { gen(Math.PI / 2, silC); gen(-Math.PI / 2, silC); gen(1.2, silS); gen(1.2 + Math.PI, silS); }
        segs.push(...silS.splice(0).map(q => (q.szkic = 1, q)));
      }
    });
    const lines = (list, w, color) => {
      const im = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), new T.MeshBasicMaterial({ color, transparent: true }), list.length);
      const d = new T.Vector3(), x = new T.Vector3(1, 0, 0), q = new T.Quaternion(), mx = new T.Matrix4(), mid = new T.Vector3(), s = new T.Vector3();
      list.forEach(([a, b, k = 1], i) => {
        d.subVectors(b, a); const l = d.length(); d.normalize(); q.setFromUnitVectors(x, d);
        mx.compose(mid.addVectors(a, b).multiplyScalar(.5), q, s.set(l + w, w * k, w * k)); im.setMatrixAt(i, mx);
      });
      im.frustumCulled = false; scene.add(im); return im;
    };
    const clean = lines(segs.filter(q => !q.szkic).concat(silC), .014, CAD);
    const sk = [];
    segs.forEach(([a, b]) => {
      const len = a.distanceTo(b), n = Math.max(1, Math.round(len / .35)), j = Math.min(.016, len * .1);
      for (let pass = 0; pass < (len > .3 ? 2 : 1); pass++) {
        const d = new T.Vector3().subVectors(b, a).normalize().multiplyScalar(len > .3 ? .03 + rnd() * .05 : 0);
        let prev = a.clone().sub(d);
        for (let i = 1; i <= n; i++) {
          const q = i === n ? b.clone().add(d) : a.clone().lerp(b, i / n);
          q.x += (rnd() - .5) * 2 * j; q.y += (rnd() - .5) * 2 * j; q.z += (rnd() - .5) * 2 * j;
          sk.push([prev, q, .6 + rnd() * .7]); prev = q.clone();
        }
      }
    });
    const sketch = lines(sk, .017, OLOWEK);

    // ołówek
    const pencil = new T.Group(); scene.add(pencil);
    {
      const gg = new T.Group(); pencil.add(gg);
      const a = (geo, c, y) => { const o = add(gg, geo, mat(c, { raw: false }), 0, y, 0); o.material.userData.noflat = true; };
      a(new T.ConeGeometry(.035, .09, 12).rotateX(Math.PI), OLOWEK, .045);
      a(new T.CylinderGeometry(.1, .035, .2, 6), '#f3dcbf', .19);
      a(new T.CylinderGeometry(.1, .1, 1.15, 6), '#f7b26e', .865);
      a(new T.CylinderGeometry(.103, .103, .1, 12), KOLOR.plyta, 1.49);
      a(new T.CylinderGeometry(.09, .09, .13, 12), '#efa9a4', 1.6);
      gg.rotation.set(.5, 0, -.55);
    }

    /* ---------- hala ---------- */
    const slabM = mat('#e8edf7', { raw: false });
    const slab = add(scene, rgeo(9.6, .18, 6.2, .06), slabM, -.45, -.09, -.05); slab.castShadow = false;
    const plane = add(scene, new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.ShadowMaterial({ color: '#4d5c8a', opacity: .13 }), 0, -.185, 0);
    plane.castShadow = false; plane.receiveShadow = true;

    const hall = new T.Group(); scene.add(hall);
    {
      const w = mat(KOLOR.sciana, { raw: false }), f = mat('#c9d6ec', { raw: false }), gl = mat('#d3e8f8', { raw: false });
      box(hall, w, 9.6, 2.7, .12, -.45, 1.35, -3.09, .02);
      box(hall, w, .12, 2.7, 6.2, 4.29, 1.35, -.05, .02);
      for (const x of [-3.7, -1.55, .6, 2.75]) {
        box(hall, f, 1.6, .95, .06, x, 1.85, -3.02, .02); box(hall, gl, 1.46, .81, .04, x, 1.85, -2.99, 0);
        box(hall, f, .05, .81, .05, x, 1.85, -2.975, 0);
      }
      box(hall, mat('#e7ecf6', { raw: false }), .06, 2.1, 1.7, 4.21, 1.05, .9, .02);
      for (let i = 0; i < 5; i++) box(hall, f, .03, .02, 1.6, 4.17, .4 + i * .36, .9, 0);
      // regał
      const rk = new T.Group(); rk.position.set(-4.2, 0, -2.35); hall.add(rk);
      const rm = mat(KOLOR.przenosnik, { raw: false }), kb = mat(KOLOR.karton, { raw: false });
      for (const x of [-.65, .65]) for (const z of [-.3, .3]) box(rk, rm, .06, 2.1, .06, x, 1.05, z, .01);
      [.35, 1.0, 1.65].forEach((y, i) => {
        box(rk, rm, 1.36, .06, .66, 0, y, 0, .01);
        for (let k = 0; k < 3 - (i === 2 ? 1 : 0); k++) box(rk, kb, .36, .32 - .05 * ((i + k) % 2), .42, -.42 + k * .42, y + .19 - .025 * ((i + k) % 2), 0, .02);
      });
    }

    /* ---------- kartony ---------- */
    const kM = mat(KOLOR.karton, { raw: false }), tM = mat(KOLOR.tasma, { raw: false });
    const kGeo = rgeo(.52, .34, .42, .025), tGeo = new T.BoxGeometry(.525, .345, .07);
    const karton = parent => { const q = new T.Group(); add(q, kGeo, kM); add(q, tGeo, tM); parent.add(q); return q; };
    const paletaM = mat(KOLOR.paleta, { raw: false });
    const paleta = parent => {
      const q = new T.Group(); parent.add(q);
      for (const z of [-.42, -.14, .14, .42]) box(q, paletaM, 1.2, .035, .2, 0, .135, z, .008);
      for (const z of [-.4, 0, .4]) box(q, paletaM, 1.2, .1, .1, 0, .065, z, .008);
      return q;
    };
    const run = new T.Group(); scene.add(run);
    const belt = Array.from({ length: 5 }, () => karton(run)), held = karton(run);
    const pal = new T.Group(); run.add(pal); pal.position.set(PX, .05, PZ); paleta(pal);
    const N = 12, slot = i => [(i % 2 ? .29 : -.29), .15 + .175 + Math.floor(i / 4) * .35, (i % 4 < 2 ? -.235 : .235)];
    const stack = Array.from({ length: N }, (_, i) => { const q = karton(pal); q.position.set(...slot(i)); return q; });

    /* ---------- ludzie ---------- */
    const person = (kombinezon, spodnie, kask) => {
      const q = new T.Group(); scene.add(q);
      const M = (c) => mat(c, { raw: false }), b = M(kombinezon), t = M(spodnie), s = M(KOLOR.skora), body = new T.Group(); q.add(body);
      const leg = x => { const l = new T.Group(); l.position.set(x, .84, 0); q.add(l); cap(l, t, .085, .6, 0, -.38, 0); box(l, M(KOLOR.ciemny), .14, .09, .26, 0, -.79, .04, .035); return l; };
      const l1 = leg(-.1), l2 = leg(.1);
      cap(body, b, .19, .36, 0, 1.12, 0);
      box(body, M('#fdf3dc'), .39, .05, .39, 0, 1.06, 0, .02);
      cap(body, s, .06, .06, 0, 1.47, 0); add(body, new T.SphereGeometry(.135, 24, 18), s, 0, 1.62, 0);
      add(body, new T.SphereGeometry(.155, 24, 12, 0, 6.3, 0, Math.PI / 2), M(kask), 0, 1.65, 0);
      add(body, new T.CylinderGeometry(.165, .165, .02, 24), M(kask), 0, 1.65, .03);
      const arm = x => { const a = new T.Group(); a.position.set(x, 1.33, 0); body.add(a); cap(a, b, .058, .22, 0, -.14, 0); const f = new T.Group(); f.position.y = -.3; a.add(f); cap(f, b, .052, .18, 0, -.1, 0); add(f, new T.SphereGeometry(.062, 14, 10), s, 0, -.25, 0); a.f = f; return a; };
      const a1 = arm(-.245), a2 = arm(.245);
      return Object.assign(q, { l1, l2, a1, a2, body });
    };
    const arms = (q, up, fore, sp = 0) => { q.a1.rotation.set(-up, 0, -sp); q.a2.rotation.set(-up, 0, sp); q.a1.f.rotation.x = q.a2.f.rotation.x = -fore; };
    const walk = (q, f, amp = .45) => { q.l1.rotation.x = Math.sin(f) * amp; q.l2.rotation.x = -Math.sin(f) * amp; q.body.position.y = Math.abs(Math.cos(f)) * .02; };

    // etap 1: praca ręczna
    const need = new T.Group(); scene.add(need);
    const w1 = person(KOLOR.granat, KOLOR.ciemny, KOLOR.kask), w2 = person(KOLOR.mieta, KOLOR.ciemny, KOLOR.kask), w3 = person('#e9a28f', KOLOR.ciemny, KOLOR.robot);
    {
      const tb = mat(KOLOR.przenosnik, { raw: false });
      box(need, tb, 1.9, .07, .9, -3.2, .8, -.9, .02);
      for (const x of [-4.05, -2.35]) for (const z of [-1.27, -.53]) box(need, tb, .08, .78, .08, x, .39, z, .015);
      [[-3.75, 1.005, -.9, .1], [-3.1, 1.005, -1.0, -.12], [-3.5, 1.355, -.95, .3], [-2.6, 1.005, -.85, .05]].forEach(k => { const q = karton(need); q.position.set(k[0], k[1], k[2]); q.rotation.y = k[3]; });
      const pp = paleta(need); pp.position.set(2.1, 0, -.6);
      [[-.29, 0, -.23, .06], [.3, 0, -.22, -.09], [-.27, 0, .25, .12], [.31, 0, .24, 0], [-.22, 1, -.2, .22], [.33, 1, -.16, -.1], [-.24, 1, .26, -.16], [-.12, 2, -.02, .5]].forEach(k => { const q = karton(need); q.position.set(2.1 + k[0], .33 + k[1] * .35, -.6 + k[2]); q.rotation.y = k[3]; });
      const p2 = paleta(need); p2.position.set(-.4, 0, -2.1);
      [[-.28, 0, -.2], [.3, 0, -.2], [-.28, 0, .24], [.3, 0, .24], [-.28, 1, -.2], [.3, 1, -.2], [-.28, 1, .24], [.3, 1, .24], [-.28, 2, -.2], [.28, 2, .2]].forEach((k, i) => { const q = karton(need); q.position.set(-.4 + k[0], .33 + k[1] * .35, -2.1 + k[2]); q.rotation.y = Math.sin(i * 9) * .1; });
      const q = karton(need); q.position.set(.9, .17, 1.5); q.rotation.y = .6;
    }
    const c1b = karton(w1), c2b = karton(w2);
    c1b.position.set(0, 1.08, .42); c2b.position.set(0, .98, .44);
    // tablet inżyniera
    const tab = new T.Group(); w3.add(tab); box(tab, mat(KOLOR.ciemny, { raw: false }), .34, .02, .25, 0, 0, 0, .01); box(tab, mat('#d5ecfb', { raw: false }), .3, .012, .21, 0, .012, 0, 0);
    tab.position.set(0, 1.12, .36); tab.rotation.x = .55;

    /* ---------- etap 3: przestrzeń robocza i siatka ---------- */
    const cad = new T.Group(); scene.add(cad);
    const cadM = [];
    const cm = (c, op) => { const q = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, side: T.DoubleSide }); q.userData.op = op; cadM.push(q); return q; };
    {
      const R = A1 + A2;
      const dome = new T.Mesh(new T.SphereGeometry(R, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), cm('#f5a35c', .1)); dome.position.set(RX, .02, RZ); cad.add(dome);
      const ring = new T.Mesh(new T.TorusGeometry(R, .014, 6, 90).rotateX(Math.PI / 2), cm('#ee8f3d', .9)); ring.position.set(RX, .02, RZ); cad.add(ring);
      for (const r of [0, Math.PI / 2]) { const h = new T.Mesh(new T.TorusGeometry(R, .008, 6, 60, Math.PI).rotateY(r), cm('#ee8f3d', .55)); h.position.copy(ring.position); cad.add(h); }
      const gm = cm('#9db6de', .5);
      for (let x = -5; x <= 4; x++) { const q = new T.Mesh(new T.BoxGeometry(.012, .004, 6), gm); q.position.set(x - .2, .004, -.05); cad.add(q); }
      for (let z = -2.5; z <= 2.5; z++) { const q = new T.Mesh(new T.BoxGeometry(9.4, .004, .012), gm); q.position.set(-.45, .004, z); cad.add(q); }
      [['#e98b7f', [1, 0, 0]], ['#74c39d', [0, 1, 0]], ['#6f97dd', [0, 0, 1]]].forEach(([c, d]) => {
        const v = new T.Vector3(...d), q = new T.Group(), mm = cm(c, 1); mm.depthWrite = true;
        const s = new T.Mesh(new T.CylinderGeometry(.02, .02, .6), mm); s.position.y = .3;
        const e = new T.Mesh(new T.ConeGeometry(.055, .16, 14), mm); e.position.y = .66; q.add(s, e);
        q.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v); q.position.set(-4.7, .03, 2.2); cad.add(q);
      });
    }

    /* ---------- etap 5: wycinarka laserowa ---------- */
    const laser = new T.Group(); scene.add(laser); laser.position.set(.95, 0, 1.25);
    const lb = mat('#b9c8e6', { raw: false }), lw = mat(KOLOR.robot, { raw: false }), lo = mat(KOLOR.przegub, { raw: false });
    box(laser, lb, 2.5, .5, 1.3, 0, .3, 0, .05); box(laser, mat(KOLOR.ciemny, { raw: false }), 2.3, .06, 1.1, 0, .56, 0, .01);
    const sheet = box(laser, mat('#dfe6f0', { raw: false }), 2.1, .03, .94, 0, .61, 0, 0);
    const gantry = new T.Group(); laser.add(gantry);
    box(gantry, lw, .22, .62, .12, 0, .72, .66, .03); box(gantry, lw, .22, .62, .12, 0, .72, -.66, .03); box(gantry, lw, .24, .2, 1.44, 0, 1.08, 0, .05);
    const head = new T.Group(); gantry.add(head); box(head, lo, .2, .32, .22, .14, 1.0, 0, .04); cyl(head, mat(KOLOR.ciemny, { raw: false }), .02, .14, .14, .79, 0, 'y', .05);
    const beam = new T.Mesh(new T.CylinderGeometry(.012, .012, .12), new T.MeshBasicMaterial({ color: '#ff8a3c' })); beam.position.set(.14, .68, 0); head.add(beam);
    // ścieżka cięcia (uchwyt z otworami)
    const cut = []; {
      const P = (x, z) => cut.push(new T.Vector2(x, z)), arc = (cx, cz, r, a0, a1, n) => { for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); P(cx + r * Math.cos(a), cz + r * Math.sin(a)); } };
      for (const k of [-.5, .5]) { cut.push(null); arc(k + .3, -.2, .12, -Math.PI / 2, 0, 6); arc(k + .3, .2, .12, 0, Math.PI / 2, 6); arc(k - .3, .2, .12, Math.PI / 2, Math.PI, 6); arc(k - .3, -.2, .12, Math.PI, Math.PI * 1.5, 6); P(k + .3, -.32); cut.push(null); arc(k, 0, .15, 0, Math.PI * 2, 20); for (const x of [-.29, .29]) { cut.push(null); arc(k + x, 0, .05, 0, Math.PI * 2, 10); } }
    }
    const cutSeg = []; for (let i = 1; i < cut.length; i++) if (cut[i] && cut[i - 1]) cutSeg.push([new T.Vector3(cut[i - 1].x, .628, cut[i - 1].y), new T.Vector3(cut[i].x, .628, cut[i].y)]);
    const cutL = lines(cutSeg, .02, '#e8853a'); scene.remove(cutL); laser.add(cutL);
    const spN = 46, spG = new T.BufferGeometry(); spG.setAttribute('position', new T.BufferAttribute(new Float32Array(spN * 3), 3));
    const sparks = new T.Points(spG, new T.PointsMaterial({ color: '#f59a3e', size: 4, sizeAttenuation: false })); sparks.frustumCulled = false; laser.add(sparks);

    /* ---------- grupy pojawiające się ---------- */
    const pop = (grp, k) => { grp.visible = k > .002; if (grp.visible) grp.scale.setScalar(Math.max(.001, k)); };
    const popY = (grp, k) => { grp.visible = k > .002; if (grp.visible) grp.scale.set(1, Math.max(.001, k), 1); };
    const kids = (grp, p, a, b) => grp.children.forEach((c, i) => { const n = grp.children.length, s = i / n * .5; pop(c, span((p - a) / (b - a), s, s + .5)); });

    /* ---------- etykiety w przestrzeni ---------- */
    const V = (x, y, z) => new T.Vector3(x, y, z), wp = o => { const v = new T.Vector3(); return () => o.getWorldPosition(v); }, fix = v => () => v;
    const anchors = [
      { s: 1, t: 'Ręczne układanie', at: fix(V(2.1, 2.75, -.6)) },
      { s: 1, t: 'Dźwiganie przez całą zmianę', at: () => c1b.getWorldPosition(new T.Vector3()).add(V(0, 1.2, 0)) },
      { s: 3, t: 'Zasięg robota', at: fix(V(RX, 2.5, RZ)) },
      { s: 3, t: 'Strefa odkładania', at: fix(V(PX, .3, PZ + .6)) },
      { s: 5, t: 'Wycinanie laserem', at: fix(V(.95, 1.35, 1.25)) },
      { s: 5, t: 'Rolki i rama', at: wp(rolki[7]) },
      { s: 5, t: 'Chwytak', at: wp(tool) },
      { s: 5, t: 'Szafa sterownicza', at: () => door.getWorldPosition(new T.Vector3()).add(V(.4, .95, 0)) },
      { s: 6, t: 'Montaż i okablowanie', at: fix(V(-1.35, 2.35, -1.75)) },
      { s: 7, t: 'Praca automatyczna', at: () => lamp.getWorldPosition(new T.Vector3()).add(V(0, .75, 0)) },
      { s: 4, t: '3 700', at: fix(V(CX, -.42, 2)), dim: 1 }, { s: 4, t: '1 950', at: fix(V(3.72, .97, 2)), dim: 2 }, { s: 4, t: '1 500', at: fix(V(PX, -.42, 2)), dim: 1 }
    ];
    const dims = []; const D = (x1, y1, x2, y2) => dims.push([V(x1, y1, 2), V(x2, y2, 2), .8]);
    const hd = (a, b, y) => { D(a, y, b, y); for (const x of [a, b]) { D(x, y + .3, x, y - .08); D(x - .05, y - .05, x + .05, y + .05); } };
    hd(CX - L / 2, CX + L / 2, -.3); hd(PX - .75, PX + .75, -.3);
    D(3.55, 0, 3.55, 1.95); for (const y of [0, 1.95]) { D(3.25, y, 3.62, y); D(3.5, y - .05, 3.6, y + .05); }
    const dimL = lines(dims, .013, '#e07a24');

    /* ---------- kadry ---------- */
    //        start  1     2     3     4    5     6     7
    const K = {
      az: [-.62, -.55, -.5, -.72, 0, -.42, -.7, -.6], el: [.5, .47, .5, .5, 0, .66, .48, .5],
      x: [-.45, -.45, -.4, -.3, -.6, -.15, -.5, -.45], y: [.75, .5, .7, .75, 1.0, .35, .75, .75], z: [-.2, -.2, -.2, -.2, 0, .1, -.3, -.2],
      w: [11.7, 11.4, 9.2, 10.8, 14, 11, 10.8, 11.7], h: [7.9, 7.8, 6.6, 7.6, 8.6, 8.2, 6.9, 7.9],
      ox: [0, 0, 0, 0, -.172, 0, 0, 0], oy: [0, 0, 0, 0, .245, 0, 0, 0]
    };
    const flatK = [0, 0, 1, .12, 1, 0, 0, 0];
    const bgs = TLO.map(c => new T.Color(c)), raw = new T.Color(KOLOR.surowy), black = new T.Color(0);
    let vw = 1, vh = 1, area = { x: 0, y: 0, w: 1, h: 1 };
    const view = { ppu: 1, labels: [], bg: '' };

    const ruch = (t) => { // cykl paletyzacji
      const C = 3.4, tot = C * N + 3, tt = ((t % tot) + tot) % tot, i = Math.min(N, Math.floor(tt / C)), u = i < N ? (tt - i * C) / C : 0;
      const pk = [-.95, .75 + .34, CZ], s = slot(Math.min(i, N - 1)), pl = [PX + s[0], .05 + s[1] + .17, PZ + s[2]];
      const pol = q => [Math.atan2(q[2] - RZ, q[0] - RX), Math.hypot(q[0] - RX, q[2] - RZ), q[1]];
      let A = pol(pk), B = pol(pl); const hi = 1.72, Y = [];
      let yaw, r, y;
      if (u < .12) { yaw = A[0]; r = A[1]; y = lerp(1.45, A[2], ease(u / .12)); }
      else if (u < .24) { yaw = A[0]; r = A[1]; y = lerp(A[2], hi, ease((u - .12) / .12)); }
      else if (u < .5) { const k = ease((u - .24) / .26); yaw = lerp(A[0], B[0], k); r = lerp(A[1], B[1], k); y = hi; }
      else if (u < .62) { yaw = B[0]; r = B[1]; y = lerp(hi, B[2], ease((u - .5) / .12)); }
      else if (u < .74) { yaw = B[0]; r = B[1]; y = lerp(B[2], hi, ease((u - .62) / .12)); }
      else { const k = ease((u - .74) / .26); yaw = lerp(B[0], A[0], k); r = lerp(B[1], A[1], k); y = lerp(hi, 1.45, k); }
      if (i >= N) { yaw = A[0]; r = A[1]; y = 1.45; }
      return { i, u, yaw, r, y, out: i >= N ? (tt - N * C) / 3 : 0, C };
    };

    function render(p, t, opt = {}) {
      p = clamp(p, 0, 7.6);
      const pl = clamp(p, 0, 7);
      /* tło i światło */
      const i0 = Math.floor(pl), k0 = span(pl - i0, .5, .95);
      bg.copy(bgs[i0]).lerp(bgs[Math.min(7, i0 + 1)], k0);
      paper.copy(bg).lerp(c1.set('#ffffff'), .55 * key(pl, [0, 0, 0, 0, 1, 0, 0, 0]));
      if (key(pl, [0, 0, 0, 0, 1, 0, 0, 0]) > 0) bg.copy(paper);
      const flat = key(pl, flatK);
      plane.material.opacity = .13 * (1 - flat);

      /* widoczność maszyny */
      const live = Math.max(1 - span(pl, .5, .85), span(pl, 1.86, 1.9));
      const drawing = pl > 1.5 && pl < 4.9;
      const eOut = pl > 4.5, asm = (pl - 5.72) / .72;
      let running = Math.max(1 - span(pl, .45, .6), span(pl, 6.55, 6.95));
      parts.forEach(q => {
        let e = 0;
        if (eOut) { const dl = q.order / 14 * .35; e = pl < 5.6 ? span((pl - 4.55) / .42, dl, dl + .65) : 1 - span(asm, q.order / 14 * .78, q.order / 14 * .78 + .22); }
        if (opt.assembled) e = 0;
        q.e = e;
        q.g.position.set(q.home.x + q.ex.x * e, q.home.y + q.ex.y * e + (pl > 5.6 ? Math.sin(e * Math.PI) * .25 : 0), q.home.z + q.ex.z * e);
        if (q.top) { const d = q.order / 14 * .4; pop(q.g, pl < 1.4 ? 1 - span((pl - .5) / .38, d, d + .6) : live > .5 ? 1 : 0); }
      });

      /* materiały */
      mats.forEach(q => {
        const u = q.userData; let rf = 0;
        if (u.part && u.raw && !opt.assembled) rf = (pl > 4.5 && pl < 7) ? .55 * (pl < 5.6 ? span(pl, 4.6, 4.9) : u.part.e) : 0;
        c1.copy(u.base).lerp(raw, rf);
        const f = u.noflat ? 0 : flat;
        q.color.copy(c1).lerp(black, f); q.emissive.copy(paper).multiplyScalar(f);
        if (q.transparent) q.opacity = u.op * (1 - f * .85);
      });

      /* szkic, linie */
      const dr = span(pl, 1.85, 2.5) * .15 + clamp((pl - 1.85) / .7) * .85;
      const skOp = 1 - span(pl, 2.62, 2.9);
      sketch.visible = pl > 1.85 && skOp > .01; sketch.count = Math.floor(sk.length * clamp(dr)); sketch.material.opacity = skOp;
      const clOp = Math.min(span(pl, 2.62, 2.9), 1 - span(pl, 4.5, 4.62));
      clean.visible = clOp > .01; clean.material.opacity = clOp * lerp(.8, 1, key(pl, [0, 0, 0, 0, 1, 0, 0, 0]));
      clean.material.color.set(CAD).lerp(c2.set(TUSZ), key(pl, [0, 0, 0, 0, 1, 1, 1, 1]));
      const pk = Math.min(span(pl, 1.78, 1.9), 1 - span(pl, 2.55, 2.7)); pop(pencil, pk);
      if (pk > 0) { const q = sk[clamp(sketch.count - 1, 0, sk.length - 1)][1]; pencil.position.lerp(q, opt.still ? 1 : .35); }
      const dOp = Math.min(span(pl, 3.9, 4.05), 1 - span(pl, 4.45, 4.55)); dimL.visible = dOp > .01; dimL.material.opacity = dOp;

      /* CAD */
      const co = Math.min(span(pl, 2.75, 3), 1 - span(pl, 3.5, 3.7)); cad.visible = co > .01; cadM.forEach(q => q.opacity = q.userData.op * co);

      /* robot i kartony */
      const c = ruch(t), hx = [0, 1.5, 1.6];
      const R = running;
      poseRobot(lerp(hx[0], c.yaw, R), lerp(hx[1], c.r, R), lerp(hx[2], c.y, R), R > .5 ? 0 : undefined);
      if (R <= .5) tool.rotation.y = 0;
      const boxesK = pl < 1.5 ? 1 - span(pl, .45, .7) : span(pl, 6.7, 6.95);
      run.visible = boxesK > .002;
      if (run.visible) {
        const adv = c.i >= N ? 1 : ease((c.u - .16) / .5);
        belt.forEach((q, i) => {
          const x = -.95 - (i + 1 - adv) * .78, gone = i === 0 && c.i < N && c.u < .12;
          q.position.set(x, .75 + .17, CZ); const s = boxesK * clamp((x + 4.45) * 4); pop(q, i === 0 && !gone && adv < .02 && c.u >= .12 ? 1 * s : s);
        });
        // karton pobierany: do u=.12 leży na przenośniku
        const has = c.i < N && c.u < .62;
        pop(held, has ? boxesK : 0);
        if (c.u < .12) held.position.set(-.95, .92, CZ);
        else held.position.set(RX + Math.cos(c.yaw) * c.r, c.y - .17, RZ + Math.sin(c.yaw) * c.r);
        const sl = c.out;
        pal.position.set(PX, .05, PZ); pop(pal, boxesK * (sl ? (sl < .5 ? 1 - ease(sl * 2.4) : 1) : 1));
        stack.forEach((q, i) => q.visible = sl ? sl < .5 : i < c.i || (i === c.i && c.u >= .62));
        rolki.forEach(q => q.rotation.z = -(c.u > .16 && c.u < .66 ? t * 6 : 0));
      }
      const on = R > .9;
      lampy.forEach((q, i) => { const w = q.material; if (on && i === 2) w.emissive.set('#2fae7a').multiplyScalar(.45 + .15 * Math.sin(t * 3)); });

      /* hala, ludzie */
      popY(hall, Math.max(1 - span(pl, 1.5, 1.8), span(pl, 6.55, 6.9)));
      need.visible = pl > .55 && pl < 1.95;
      if (need.visible) kids(need, pl < 1.4 ? pl : 3.35 - pl, .62, 1);
      const np = pl < 1.4 ? span(pl, .75, .98) : 1 - span(pl, 1.55, 1.78);
      const fit = Math.min(span(pl, 5.68, 5.85), 1 - span(pl, 6.55, 6.75));
      const en = Math.max(1 - span(pl, .4, .6), span(pl, 6.75, 6.98));
      c1b.visible = c2b.visible = np > 0; tab.visible = en > 0;
      if (np > 0) {
        const T1 = 7, u = (t % T1) / T1, go = u < .5, k = go ? u / .5 : (u - .5) / .5;
        w1.position.set(go ? lerp(-2.0, 1.15, k) : lerp(1.15, -2.0, k), 0, .55); w1.rotation.y = go ? Math.PI / 2 : -Math.PI / 2; walk(w1, t * 6.5, .5);
        c1b.visible = go; if (go) arms(w1, .75, .85, -.05); else { arms(w1, 0, .25); w1.a1.rotation.x = Math.sin(t * 6.5) * -.4; w1.a2.rotation.x = Math.sin(t * 6.5) * .4; }
        w1.body.rotation.x = go ? -.1 : 0; pop(w1, np);
        const b = .5 + .5 * Math.sin(t * 1.3); w2.position.set(2.15, 0, .75); w2.rotation.y = Math.PI; w2.body.rotation.x = b * .5; w2.body.position.y = 0; walk(w2, 0, 0); w2.l1.rotation.x = -.12; w2.l2.rotation.x = .12; arms(w2, 1.0 - b * .1, .5); c2b.position.set(0, 1.03 - b * .22, .5 + b * .16); pop(w2, np);
      } else if (fit > 0) {
        c1b.visible = c2b.visible = false;
        w1.position.set(-1.1, 0, -.95); w1.rotation.y = Math.PI + .1; walk(w1, 0, 0); w1.body.rotation.x = .08; arms(w1, 1.2 + Math.sin(t * 3) * .08, .35); pop(w1, fit);
        w2.position.set(-2.3, 0, 1.35); w2.rotation.y = Math.PI - .3; walk(w2, 0, 0); w2.body.rotation.x = .28; arms(w2, .75 + Math.sin(t * 4 + 1) * .1, .6); pop(w2, fit);
      } else { w1.visible = w2.visible = false; }
      if (en > 0) { w3.position.set(-.35, 0, 2.15); w3.rotation.y = Math.PI * .86 + Math.sin(t * .5) * .12; walk(w3, 0, 0); w3.l2.rotation.x = -.1; arms(w3, .45, 1.15, -.18); w3.body.rotation.x = .04; pop(w3, en); } else w3.visible = false;

      /* laser */
      const la = Math.min(span(pl, 4.78, 5), 1 - span(pl, 5.58, 5.74)); pop(laser, la);
      if (la > 0) {
        const u = (t * .075) % 1, n = Math.floor(u * cutSeg.length), sg = cutSeg[n], f = u * cutSeg.length - n;
        const x = lerp(sg[0].x, sg[1].x, f), z = lerp(sg[0].z, sg[1].z, f);
        gantry.position.x = x - .14; head.position.z = z; cutL.count = n;
        const a = spG.attributes.position;
        for (let i = 0; i < spN; i++) { const l = ((t * 1.7 + i * .137) % 1), an = i * 2.399, v = .25 + (i % 7) * .07; a.setXYZ(i, x + Math.cos(an) * v * l, .64 + (1.1 * l - 1.5 * l * l) * (.3 + (i % 5) * .1), z + Math.sin(an) * v * l); }
        a.needsUpdate = true;
      }
      if (opt.hook) opt.hook();

      /* kamera */
      const az = opt.az ?? key(pl, K.az) + (pl > 2.6 && pl < 3.7 ? Math.sin(clamp((pl - 2.75) / .85) * Math.PI) * -.0 + (clamp((pl - 2.95) / .5) * .5) * (1 - span(pl, 3.5, 3.95)) : 0);
      const el = opt.el ?? key(pl, K.el), need_w = opt.w || key(pl, K.w), need_h = opt.h || key(pl, K.h);
      const at = opt.at ? c2 && new T.Vector3(...opt.at) : V(key(pl, K.x), key(pl, K.y), key(pl, K.z));
      const ppu = Math.min(area.w / need_w, area.h / need_h);
      const cx = area.x + area.w * (.5 + (opt.at ? 0 : key(pl, K.ox) * need_w * ppu / area.w)), cy = area.y + area.h * (.5 - (opt.at ? 0 : key(pl, K.oy) * need_h * ppu / area.h));
      camera.left = -cx / ppu; camera.right = (vw - cx) / ppu; camera.top = cy / ppu; camera.bottom = -(vh - cy) / ppu;
      camera.position.set(at.x + 30 * Math.sin(az) * Math.cos(el), at.y + 30 * Math.sin(el), at.z + 30 * Math.cos(az) * Math.cos(el));
      if (el > 1.55) camera.up.set(0, 0, -1); else camera.up.set(0, 1, 0);
      camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      renderer.render(scene, camera);

      view.ppu = ppu; view.cx = cx; view.cy = cy; view.bg = '#' + bg.getHexString();
      view.labels = anchors.map(a => {
        const near = 1 - clamp((Math.abs(pl - (a.s + (a.s === 7 ? 0 : .22))) - .2) * 9);
        if (near <= 0) return { o: 0 };
        const v = a.at().clone().project(camera);
        return { o: near, x: (v.x + 1) / 2 * vw, y: (1 - v.y) / 2 * vh };
      });
      return view;
    }

    return {
      anchors, render, view,
      resize(w, h, box, dpr) { vw = w; vh = h; area = box; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); },
      _: { T, scene, machine, parts, hall, slab, plane, need, run, w1, w2, w3, laser, clean, dimL, camera, renderer, tool, sketch, pencil, cad }
    };
  };
})();
