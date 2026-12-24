(() => {
  'use strict';

  const CARTA = {
    titulo: 'Feliz Navidad',
    para: 'Para ti:',
    parrafos: [
      'Este año quise regalarte algo hecho con calma: unas palabras dobladas con cariño, como estas figuras de papel.',
      'Gracias por estar, por las risas, por los días buenos y por acompañarme en los no tan buenos. Eres uno de mis mejores regalos.',
      'Que esta Navidad te llene de luz, de abrazos y de momentos bonitos, y que el año nuevo nos traiga muchas aventuras más.'
    ],
    firma: 'Con todo mi cariño ♥'
  };

  const canvas = document.getElementById('scene');
  const hint = document.getElementById('hint');
  const letterWrap = document.getElementById('letterWrap');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isSmall = Math.min(innerWidth, innerHeight) < 600;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
  const camTarget = new THREE.Vector3(0, 2.1, 0);

  const col = hex => new THREE.Color(hex).convertSRGBToLinear();
  const dummy = new THREE.Object3D();
  const rand = (a, b) => a + Math.random() * (b - a);
  const hash = (x, y, z) => {
    const s = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453;
    return s - Math.floor(s);
  };

  // ---------- Papel ----------
  function paperTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 256, 256);
    const img = x.getImageData(0, 0, 256, 256);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 255 - Math.random() * 18;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    }
    x.putImageData(img, 0, 0);
    x.globalAlpha = 0.06;
    x.strokeStyle = '#776';
    for (let i = 0; i < 140; i++) {
      x.beginPath();
      const px = Math.random() * 256, py = Math.random() * 256, a = Math.random() * 6.28, l = rand(6, 26);
      x.moveTo(px, py);
      x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l);
      x.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }
  const paperTex = paperTexture();

  const paper = (hex, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({
    color: col(hex), map: paperTex, roughness: 0.92, metalness: 0, flatShading: true
  }, extra));

  function fold(geo, amt, keepY = false) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = Math.round(x * 100) / 100, l = Math.round(y * 100) / 100, m = Math.round(z * 100) / 100;
      p.setXYZ(i,
        x + (hash(k, l, m) - 0.5) * amt,
        keepY ? y : y + (hash(l, m, k) - 0.5) * amt * 0.6,
        z + (hash(m, k, l) - 0.5) * amt);
    }
    g.computeVertexNormals();
    return g;
  }

  function twoTone(geo, hexA, hexB) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const n = g.attributes.position.count, colors = new Float32Array(n * 3);
    const a = col(hexA), b = col(hexB);
    for (let f = 0; f < n / 3; f++) {
      const c = f % 2 ? a : b;
      for (let v = 0; v < 3; v++) colors.set([c.r, c.g, c.b], (f * 3 + v) * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }

  const mesh = (geo, mat, shadow = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = shadow;
    m.receiveShadow = true;
    return m;
  };

  function glowSprite(hex, size, opacity = 1) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.2, 'rgba(255,255,255,.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 128, 128);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(c), color: col(hex), transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false
    }));
    s.scale.set(size, size, 1);
    return s;
  }

  // ---------- Cielo ----------
  (function sky() {
    const c = document.createElement('canvas');
    c.width = 16; c.height = 512;
    const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0, '#0b1533');
    g.addColorStop(0.55, '#1d2f5c');
    g.addColorStop(1, '#3c4f82');
    x.fillStyle = g;
    x.fillRect(0, 0, 16, 512);
    const t = new THREE.CanvasTexture(c);
    t.encoding = THREE.sRGBEncoding;
    scene.background = t;
    scene.fog = new THREE.Fog(col('#2f4373'), 18, 40);

    const n = 260, pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI * 0.9, Math.PI * 0.9) - Math.PI / 2, r = rand(28, 34);
      pos.set([Math.cos(a) * r, rand(6, 26), Math.sin(a) * r], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff4d6, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.8, fog: false }));
    scene.add(stars);

    const moon = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 9), new THREE.MeshBasicMaterial({ color: col('#fff3d1'), fog: false }));
    const bite = new THREE.Mesh(new THREE.CircleGeometry(1.45, 9), new THREE.MeshBasicMaterial({ color: col('#14224a'), fog: false }));
    bite.position.set(0.75, 0.35, 0.01);
    moon.add(disc, bite, glowSprite('#ffe7b0', 9, 0.35));
    moon.position.set(-11, 15, -26);
    moon.lookAt(0, 4, 12);
    scene.add(moon);
  })();

  // ---------- Luces ----------
  scene.add(new THREE.HemisphereLight(col('#a9bfff'), col('#3a2f4f'), 0.75));
  const moonLight = new THREE.DirectionalLight(col('#d6e2ff'), 0.9);
  moonLight.position.set(-6, 11, 6);
  moonLight.castShadow = true;
  moonLight.shadow.mapSize.set(isSmall ? 1024 : 2048, isSmall ? 1024 : 2048);
  Object.assign(moonLight.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
  moonLight.shadow.bias = -0.0008;
  moonLight.shadow.radius = 4;
  scene.add(moonLight);
  const fill = new THREE.DirectionalLight(col('#ffe3c4'), 0.55);
  fill.position.set(3, 4, 12);
  scene.add(fill);
  const warm = new THREE.PointLight(col('#ffc77a'), 1.3, 9, 1.6);
  warm.position.set(0, 2.6, 1.6);
  scene.add(warm);

  // ---------- Suelo nevado ----------
  (function ground() {
    const geo = new THREE.PlaneGeometry(22, 22, 26, 26).toNonIndexed();
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), d = Math.hypot(x, y);
      const k = Math.round(x * 10) / 10, l = Math.round(y * 10) / 10;
      let h = (hash(k, l, 1) - 0.5) * 0.22 + Math.sin(x * 0.6) * Math.cos(y * 0.5) * 0.15;
      if (d > 7) h -= (d - 7) * (d - 7) * 0.35;
      p.setZ(i, h);
    }
    geo.computeVertexNormals();
    const m = mesh(geo, paper('#eef3ff', { color: col('#eaf0ff') }), false);
    m.rotation.x = -Math.PI / 2;
    scene.add(m);

    for (let i = 0; i < 9; i++) {
      const a = rand(0, Math.PI * 2), r = rand(3.6, 6.2);
      const mound = mesh(fold(new THREE.IcosahedronGeometry(rand(0.5, 1.1), 0), 0.12), paper('#f4f7ff'));
      mound.scale.y = rand(0.3, 0.5);
      mound.position.set(Math.cos(a) * r, -0.1, Math.sin(a) * r);
      scene.add(mound);
    }
  })();

  // ---------- Árbol ----------
  function pleatedCone(r, h, pleats, depth, hexA, hexB) {
    const geo = new THREE.ConeGeometry(r, h, pleats * 2, 1, true);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < 0) {
        const x = p.getX(i), z = p.getZ(i);
        const a = Math.atan2(z, x);
        const idx = Math.round(((a + Math.PI) / (Math.PI * 2)) * pleats * 2);
        const k = idx % 2 ? 1 - depth : 1;
        p.setXYZ(i, x * k, y - (idx % 2 ? 0.08 : 0), z * k);
      }
    }
    return twoTone(geo, hexA, hexB);
  }

  const treeRoot = new THREE.Group();
  const tree = new THREE.Group();
  treeRoot.add(tree);
  scene.add(treeRoot);

  const greenMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: paperTex, roughness: 0.9, flatShading: true, side: THREE.DoubleSide });
  const tiers = [
    { r: 2.15, h: 2.0, y: 1.55, a: '#2e7a4e', b: '#3c9161' },
    { r: 1.75, h: 1.8, y: 2.6, a: '#338356', b: '#45a06b' },
    { r: 1.32, h: 1.5, y: 3.55, a: '#3a8c5d', b: '#4fac74' },
    { r: 0.88, h: 1.2, y: 4.4, a: '#40955f', b: '#5bb87d' }
  ];
  tiers.forEach((t, i) => {
    const m = mesh(pleatedCone(t.r, t.h, 8, 0.16, t.a, t.b), greenMat);
    m.position.y = t.y;
    m.rotation.y = i * 0.2;
    tree.add(m);
  });
  const trunk = mesh(fold(new THREE.CylinderGeometry(0.28, 0.36, 0.8, 6), 0.03), paper('#8a5a3b'));
  trunk.position.y = 0.4;
  tree.add(trunk);
  const skirt = mesh(fold(new THREE.CylinderGeometry(1.0, 1.25, 0.18, 10), 0.05), paper('#c8323f'));
  skirt.position.y = 0.09;
  tree.add(skirt);

  function starShape(R, r, n = 5) {
    const s = new THREE.Shape();
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2 + Math.PI / 2, rr = i % 2 ? r : R;
      const x = Math.cos(a) * rr, y = Math.sin(a) * rr;
      i ? s.lineTo(x, y) : s.moveTo(x, y);
    }
    return s;
  }
  const starGeo = new THREE.ExtrudeGeometry(starShape(0.5, 0.22), {
    depth: 0.06, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.06, bevelSegments: 1
  });
  starGeo.center();
  const star = mesh(starGeo, new THREE.MeshStandardMaterial({
    color: col('#f6c445'), emissive: col('#f2b632'), emissiveIntensity: 0.55, roughness: 0.45, metalness: 0.35, flatShading: true
  }));
  star.position.y = 5.25;
  tree.add(star);
  const starGlow = glowSprite('#ffd36b', 2.4, 0.7);
  starGlow.position.y = 5.25;
  tree.add(starGlow);
  const starLight = new THREE.PointLight(col('#ffd27a'), 0.9, 6, 1.8);
  starLight.position.y = 5.2;
  tree.add(starLight);

  const ornamentCols = ['#d64045', '#f2c14e', '#f4f1ea', '#4f86c6', '#d64045', '#f2c14e'];
  const ornaments = [];
  tiers.forEach((t, ti) => {
    const n = [7, 6, 5, 3][ti];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ti * 0.7;
      const f = rand(0.72, 0.86);
      const y = t.y - t.h / 2 + t.h * (1 - f) + 0.02;
      const r = t.r * f + 0.06;
      const hex = ornamentCols[(i + ti) % ornamentCols.length];
      const o = mesh(new THREE.IcosahedronGeometry(0.13, 0), new THREE.MeshStandardMaterial({
        color: col(hex), roughness: 0.4, metalness: hex === '#f2c14e' ? 0.5 : 0.1, flatShading: true
      }));
      o.position.set(Math.cos(a) * r, y - 0.12, Math.sin(a) * r);
      o.rotation.set(rand(0, 3), rand(0, 3), 0);
      tree.add(o);
      ornaments.push(o);
    }
  });

  // ---------- Luces de colores ----------
  const LIGHT_COLS = ['#b45cff', '#ff3b4e', '#38e070', '#3b8bff', '#ffd23b'].map(col);
  const dotTex = (() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.15, 'rgba(255,255,255,.8)');
    g.addColorStop(0.4, 'rgba(255,255,255,.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const strings = [];
  const bulbGeo = new THREE.IcosahedronGeometry(1, 0);

  function lightString(points, parent, opt = {}) {
    const n = points.length, size = opt.size || 0.055;
    const bulbs = new THREE.InstancedMesh(bulbGeo, new THREE.MeshBasicMaterial({ toneMapped: false }), n);
    const pos = new Float32Array(n * 3), glowCol = new Float32Array(n * 3);
    const base = [], ph = [], sp = [];
    points.forEach((p, i) => {
      dummy.position.copy(p);
      dummy.rotation.set(rand(0, 3), rand(0, 3), 0);
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      bulbs.setMatrixAt(i, dummy.matrix);
      bulbs.setColorAt(i, LIGHT_COLS[0]);
      pos.set([p.x, p.y, p.z], i * 3);
      base.push(LIGHT_COLS[(((i + (opt.offset || 0)) % LIGHT_COLS.length) + LIGHT_COLS.length) % LIGHT_COLS.length]);
      ph.push(rand(0, 6.28));
      sp.push(rand(1.8, 4.2));
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(glowCol, 3));
    const glows = new THREE.Points(geo, new THREE.PointsMaterial({
      size: opt.glow || 0.9, map: dotTex, vertexColors: true, transparent: true,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false
    }));
    parent.add(bulbs, glows);
    strings.push({ bulbs, glows, base, ph, sp, mode: opt.mode || 0 });
  }

  function updateLights(t) {
    const c = new THREE.Color();
    for (const st of strings) {
      const arr = st.glows.geometry.attributes.color.array;
      for (let i = 0; i < st.base.length; i++) {
        let k;
        if (reduce) k = 0.8;
        else if (st.mode === 1) k = 0.5 + 0.5 * Math.sin(t * 4 - i * 0.55);
        else k = 0.5 + 0.5 * Math.sin(t * st.sp[i] + st.ph[i]);
        k = 0.15 + 0.85 * k * k;
        c.copy(st.base[i]).multiplyScalar(0.35 + 1.4 * k);
        st.bulbs.setColorAt(i, c);
        arr[i * 3] = st.base[i].r * k;
        arr[i * 3 + 1] = st.base[i].g * k;
        arr[i * 3 + 2] = st.base[i].b * k;
      }
      st.bulbs.instanceColor.needsUpdate = true;
      st.glows.geometry.attributes.color.needsUpdate = true;
    }
  }

  const coneRadius = y => {
    let r = 0;
    for (const t of tiers) {
      const top = t.y + t.h / 2, bot = t.y - t.h / 2;
      if (y >= bot && y <= top) r = Math.max(r, t.r * (top - y) / t.h);
    }
    return r;
  };
  [0, 2.1, 4.2].forEach((off, sIdx) => {
    const pts = [], N = 58;
    for (let i = 0; i < N; i++) {
      const k = i / N, y = 0.65 + k * 4.2;
      const a = k * Math.PI * 2 * 5 + off;
      const r = coneRadius(y) + 0.07;
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
    }
    lightString(pts, tree, { offset: sIdx * 2, mode: sIdx === 1 ? 1 : 0 });
  });
  tiers.forEach((t, ti) => {
    const pts = [], N = Math.round(t.r * 11);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2 + ti;
      const r = t.r * 0.97 + 0.05;
      pts.push(new THREE.Vector3(Math.cos(a) * r, t.y - t.h / 2 - 0.02, Math.sin(a) * r));
    }
    lightString(pts, tree, { offset: ti, size: 0.05, glow: 0.6 });
  });

  const colorLights = ['#b45cff', '#3b8bff', '#ff3b4e', '#38e070'].map((hex, i) => {
    const l = new THREE.PointLight(col(hex), 0.8, 4.5, 2);
    l.userData = { a: i * Math.PI / 2, y: 1.2 + i * 0.9 };
    tree.add(l);
    return l;
  });

  // ---------- Pinos del fondo y casita ----------
  function smallPine(s, x, z) {
    const g = new THREE.Group();
    const m1 = mesh(pleatedCone(0.9 * s, 1.3 * s, 6, 0.18, '#245f42', '#2f7653'), greenMat);
    m1.position.y = 0.85 * s;
    const m2 = mesh(pleatedCone(0.65 * s, 1.0 * s, 6, 0.18, '#2a6a49', '#37845c'), greenMat);
    m2.position.y = 1.5 * s;
    const tk = mesh(new THREE.CylinderGeometry(0.1 * s, 0.13 * s, 0.4 * s, 5), paper('#6e4a33'));
    tk.position.y = 0.2 * s;
    g.add(m1, m2, tk);
    const pts = [], N = Math.round(18 * s);
    for (let i = 0; i < N; i++) {
      const k = i / N, y = (0.3 + k * 1.6) * s;
      let r = 0;
      if (y >= 0.2 * s && y <= 1.5 * s) r = Math.max(r, 0.9 * s * (1.5 * s - y) / (1.3 * s));
      if (y >= 1.0 * s && y <= 2.0 * s) r = Math.max(r, 0.65 * s * (2.0 * s - y) / s);
      const a = k * Math.PI * 2 * 3.2;
      pts.push(new THREE.Vector3(Math.cos(a) * (r + 0.05), y, Math.sin(a) * (r + 0.05)));
    }
    lightString(pts, g, { offset: (x * 7) | 0, size: 0.045, glow: 0.55 });
    g.position.set(x, 0, z);
    g.rotation.y = rand(0, 6);
    scene.add(g);
  }
  [[-5.6, -3.2, 1.2], [-4.2, -5.2, 1.5], [-6.4, -0.8, 0.9], [4.8, -4.4, 1.4], [6.2, -2.2, 1.1], [3.4, -6.2, 1.7], [-2.2, -6.6, 1.3], [1.2, -7, 1.1]]
    .forEach(([x, z, s]) => smallPine(s, x, z));

  (function house() {
    const g = new THREE.Group();
    const body = mesh(fold(new THREE.BoxGeometry(1.5, 1.1, 1.2), 0.03), paper('#d9a273'));
    body.position.y = 0.55;
    const tri = (w, h) => {
      const sh = new THREE.Shape();
      sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.lineTo(-w / 2, 0);
      return sh;
    };
    const roofGeo = new THREE.ExtrudeGeometry(tri(1.85, 0.8), { depth: 1.45, bevelEnabled: false });
    roofGeo.translate(0, 0, -0.725);
    const roof = mesh(fold(roofGeo, 0.02), paper('#b8363f'));
    roof.position.y = 1.1;
    const snowGeo = new THREE.ExtrudeGeometry(tri(0.9, 0.39), { depth: 1.52, bevelEnabled: false });
    snowGeo.translate(0, 0, -0.76);
    const snow = mesh(fold(snowGeo, 0.015), paper('#f4f7ff'));
    snow.position.y = 1.1 + 0.43;
    const winMat = new THREE.MeshStandardMaterial({ color: col('#ffd98a'), emissive: col('#ffb84d'), emissiveIntensity: 1.4 });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.36), winMat);
    win.position.set(0, 0.6, 0.605);
    const door = mesh(new THREE.PlaneGeometry(0.32, 0.55), paper('#7a4a2e'), false);
    door.position.set(0.48, 0.28, 0.606);
    const chimney = mesh(new THREE.BoxGeometry(0.22, 0.5, 0.22), paper('#9c6b4d'));
    chimney.position.set(-0.45, 1.6, -0.2);
    const glow = glowSprite('#ffb84d', 1.6, 0.6);
    glow.position.set(0, 0.6, 0.7);
    const l = new THREE.PointLight(col('#ffb45a'), 0.8, 4, 2);
    l.position.set(0, 0.7, 1.1);
    g.add(body, roof, snow, win, door, chimney, glow, l);
    const eave = [];
    for (let i = 0; i <= 8; i++) {
      const k = i / 8;
      eave.push(new THREE.Vector3(-0.95 + k * 0.95, 1.08 + k * 0.82, 0.76));
      if (i) eave.push(new THREE.Vector3(k * 0.95, 1.9 - k * 0.82, 0.76));
    }
    for (let i = 0; i <= 7; i++) eave.push(new THREE.Vector3(0.96, 1.08, 0.72 - i * 0.205));
    lightString(eave, g, { size: 0.045, glow: 0.55, mode: 1 });
    g.position.set(-4.3, 0, -2.4);
    g.rotation.y = 0.6;
    scene.add(g);
  })();

  // ---------- Regalo ----------
  const gift = new THREE.Group();
  const lid = new THREE.Group();
  const giftBox = new THREE.Group();
  (function buildGift() {
    const red = paper('#c8323f'), gold = paper('#f2c14e', { roughness: 0.6, metalness: 0.2 });
    const box = mesh(fold(new THREE.BoxGeometry(0.9, 0.72, 0.9), 0.015), red);
    box.position.y = 0.36;
    const rb1 = mesh(new THREE.BoxGeometry(0.16, 0.73, 0.92), gold);
    rb1.position.y = 0.36;
    const rb2 = mesh(new THREE.BoxGeometry(0.92, 0.73, 0.16), gold);
    rb2.position.y = 0.36;
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.86), new THREE.MeshStandardMaterial({ color: col('#5a1018'), roughness: 1 }));
    inside.rotation.x = -Math.PI / 2;
    inside.position.y = 0.7;
    giftBox.add(box, rb1, rb2, inside);

    const top = mesh(fold(new THREE.BoxGeometry(0.98, 0.2, 0.98), 0.012), red);
    const lr1 = mesh(new THREE.BoxGeometry(0.17, 0.21, 1.0), gold);
    const lr2 = mesh(new THREE.BoxGeometry(1.0, 0.21, 0.17), gold);
    const loopGeo = fold(new THREE.ConeGeometry(0.16, 0.38, 4, 1), 0.02);
    const l1 = mesh(loopGeo, gold);
    l1.rotation.z = Math.PI / 2 + 0.5;
    l1.position.set(-0.17, 0.2, 0);
    const l2 = mesh(loopGeo, gold);
    l2.rotation.z = -Math.PI / 2 - 0.5;
    l2.position.set(0.17, 0.2, 0);
    const knot = mesh(new THREE.IcosahedronGeometry(0.08, 0), gold);
    knot.position.y = 0.14;
    lid.add(top, lr1, lr2, l1, l2, knot);
    lid.position.y = 0.8;
    gift.add(giftBox, lid);
  })();
  gift.position.set(1.95, 0, 1.75);
  gift.rotation.y = -0.45;
  scene.add(gift);
  const giftGlow = glowSprite('#ffd27a', 2.2, 0);
  giftGlow.position.set(0, 1, 0);
  gift.add(giftGlow);

  const envelope = new THREE.Group();
  (function buildEnvelope() {
    const m = paper('#fbf3e3');
    m.side = THREE.DoubleSide;
    const base = mesh(new THREE.PlaneGeometry(0.7, 0.46), m);
    const flapGeo = new THREE.BufferGeometry();
    flapGeo.setAttribute('position', new THREE.Float32BufferAttribute([-0.35, 0.23, 0.003, 0.35, 0.23, 0.003, 0, -0.02, 0.003], 3));
    flapGeo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0.5], 2));
    flapGeo.computeVertexNormals();
    const flap = mesh(flapGeo, paper('#efe3cb', { side: THREE.DoubleSide }));
    const seal = mesh(new THREE.CircleGeometry(0.06, 8), new THREE.MeshStandardMaterial({ color: col('#b42a37'), roughness: 0.5 }));
    seal.position.set(0, 0.0, 0.006);
    envelope.add(base, flap, seal);
    envelope.visible = false;
    envelope.position.set(0, 0.5, 0);
    gift.add(envelope);
  })();

  // ---------- Hámster ----------
  const hamster = new THREE.Group();
  const hm = {};
  (function buildHamster() {
    const fur = paper('#e8a862'), cream = paper('#fff3e0', { emissive: col('#3a2a1a'), emissiveIntensity: 0.25 }), pink = paper('#f2a3a8'), dark = new THREE.MeshStandardMaterial({ color: col('#1d1512'), roughness: 0.35 });
    const body = mesh(fold(new THREE.IcosahedronGeometry(0.55, 1), 0.05), fur);
    body.scale.set(1, 0.86, 1.05);
    body.position.y = 0.5;
    const belly = mesh(fold(new THREE.IcosahedronGeometry(0.4, 1), 0.04), cream);
    belly.scale.set(0.95, 0.85, 0.55);
    belly.position.set(0, 0.45, 0.33);

    const head = new THREE.Group();
    head.position.set(0, 0.92, 0.18);
    const skull = mesh(fold(new THREE.IcosahedronGeometry(0.42, 1), 0.04), fur);
    skull.scale.set(1.05, 0.9, 0.95);
    const muzzle = mesh(fold(new THREE.IcosahedronGeometry(0.22, 0), 0.02), cream);
    muzzle.scale.set(1.25, 0.8, 0.9);
    muzzle.position.set(0, -0.1, 0.3);
    const cheekL = mesh(fold(new THREE.IcosahedronGeometry(0.17, 0), 0.02), cream);
    cheekL.position.set(-0.26, -0.1, 0.2);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.26;
    const nose = mesh(new THREE.IcosahedronGeometry(0.045, 0), pink);
    nose.position.set(0, -0.04, 0.47);

    const eyes = [];
    [-1, 1].forEach(s => {
      const e = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), dark);
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.02, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      shine.position.set(0.02 * s, 0.025, 0.05);
      e.add(ball, shine);
      e.position.set(0.16 * s, 0.05, 0.36);
      head.add(e);
      eyes.push(e);
    });

    const ears = [];
    [-1, 1].forEach(s => {
      const ear = new THREE.Group();
      const outer = mesh(fold(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 6), 0.01), fur);
      outer.rotation.x = Math.PI / 2;
      const inner = mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.052, 6), pink);
      inner.rotation.x = Math.PI / 2;
      inner.position.z = 0.012;
      ear.add(outer, inner);
      ear.position.set(0.25 * s, 0.3, 0.02);
      ear.rotation.z = -0.35 * s;
      head.add(ear);
      ears.push(ear);
    });

    const hat = new THREE.Group();
    const cone = mesh(fold(new THREE.ConeGeometry(0.27, 0.55, 7, 1), 0.02), paper('#c8323f'));
    cone.position.y = 0.28;
    cone.rotation.z = -0.25;
    const brim = mesh(new THREE.TorusGeometry(0.26, 0.065, 4, 10), paper('#f7f3ea'));
    brim.rotation.x = Math.PI / 2;
    const pom = mesh(new THREE.IcosahedronGeometry(0.085, 0), paper('#f7f3ea'));
    pom.position.set(0.14, 0.52, 0);
    hat.add(cone, brim, pom);
    hat.position.set(0.04, 0.32, -0.04);
    hat.rotation.set(-0.15, 0, -0.2);

    head.add(skull, muzzle, cheekL, cheekR, nose, hat);

    const pawGeo = new THREE.IcosahedronGeometry(0.075, 0);
    const pawL = mesh(pawGeo, pink);
    pawL.position.set(-0.13, 0.62, 0.52);
    const pawR = mesh(pawGeo, pink);
    pawR.position.set(0.13, 0.62, 0.52);
    const seed = mesh(fold(new THREE.IcosahedronGeometry(0.07, 0), 0.01), paper('#3b3028'));
    seed.scale.set(0.7, 1.3, 0.6);
    seed.position.set(0, 0.68, 0.58);
    const footL = mesh(pawGeo, pink);
    footL.scale.set(1.2, 0.6, 1.5);
    footL.position.set(-0.24, 0.05, 0.38);
    const footR = footL.clone();
    footR.position.x = 0.24;
    const tail = mesh(new THREE.IcosahedronGeometry(0.07, 0), fur);
    tail.position.set(0, 0.32, -0.56);

    hamster.add(body, belly, head, pawL, pawR, seed, footL, footR, tail);
    Object.assign(hm, { body, head, eyes, ears, pawL, pawR, seed });
  })();
  hamster.position.set(-2.0, 0, 1.9);
  hamster.rotation.y = 0.35;
  hamster.scale.setScalar(1.15);
  scene.add(hamster);

  const heart = glowSprite('#ff7a8a', 0.01, 0);
  (function heartSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#ff5a6e';
    x.beginPath();
    x.moveTo(64, 108);
    x.bezierCurveTo(10, 70, 14, 22, 44, 22);
    x.bezierCurveTo(56, 22, 62, 30, 64, 38);
    x.bezierCurveTo(66, 30, 72, 22, 84, 22);
    x.bezierCurveTo(114, 22, 118, 70, 64, 108);
    x.fill();
    heart.material.map = new THREE.CanvasTexture(c);
    heart.material.color = new THREE.Color(1, 1, 1);
    heart.material.blending = THREE.NormalBlending;
    heart.scale.set(0.45, 0.45, 1);
  })();
  scene.add(heart);

  // ---------- Mariposas ----------
  const butterflies = [];
  function wingGeo(pts, hexA, hexB, lift) {
    const pos = [];
    for (let i = 1; i < pts.length - 1; i++) {
      pos.push(pts[0][0], 0, pts[0][1], pts[i][0], i === 1 ? 0 : lift, pts[i][1], pts[i + 1][0], i + 1 === pts.length - 1 ? 0 : lift, pts[i + 1][1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const uv = [];
    for (let i = 0; i < pos.length / 3; i++) uv.push(pos[i * 3] * 2, pos[i * 3 + 2] * 2);
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return twoTone(g, hexA, hexB);
  }
  function butterfly(hexA, hexB) {
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: paperTex, roughness: 0.85, flatShading: true, side: THREE.DoubleSide });
    const upper = wingGeo([[0, 0.02], [0.18, 0.2], [0.44, 0.3], [0.4, 0.04], [0, -0.03]], hexA, hexB, 0.04);
    const lower = wingGeo([[0, -0.03], [0.32, -0.06], [0.3, -0.24], [0.12, -0.3], [0, -0.1]], hexB, hexA, 0.03);
    const wings = [1, -1].map(side => {
      const w = new THREE.Group();
      const u = mesh(upper, mat), l = mesh(lower, mat);
      w.add(u, l);
      w.scale.x = side;
      g.add(w);
      return w;
    });
    const body = mesh(new THREE.CylinderGeometry(0.025, 0.018, 0.36, 5), paper('#2b2233'));
    body.rotation.x = Math.PI / 2;
    body.position.z = -0.05;
    const antA = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.16, 3), paper('#2b2233'));
    antA.position.set(0.03, 0.05, 0.17);
    antA.rotation.set(1.0, 0, -0.35);
    const antB = antA.clone();
    antB.position.x = -0.03;
    antB.rotation.z = 0.35;
    g.add(body, antA, antB);
    g.scale.setScalar(rand(0.85, 1.2));
    return { g, wings };
  }
  [['#9b5de5', '#cfa8ff'], ['#f15bb5', '#ffb3de'], ['#4cc9f0', '#b5ecff'], ['#fee440', '#fff6b0'],
   ['#ff8c42', '#ffd0a8'], ['#7b6cf6', '#c9c2ff'], ['#ff5d73', '#ffc2cb'], ['#3ddc97', '#b8f5da']]
    .slice(0, isSmall ? 6 : 8)
    .forEach(([a, b], i) => {
      const bf = butterfly(a, b);
      Object.assign(bf, {
        r: innerHeight > innerWidth ? rand(1.7, 3.0) : rand(2.6, 4.6), h: rand(1.2, 4.4), w: rand(0.25, 0.45) * (i % 2 ? 1 : -1),
        a: rand(0, 6.28), ph: rand(0, 6.28), flap: rand(9, 13), prev: new THREE.Vector3()
      });
      scene.add(bf.g);
      butterflies.push(bf);
    });

  function butterflyPos(b, t, out) {
    const a = b.a + t * b.w;
    const r = b.r + Math.sin(t * 0.5 + b.ph) * 0.8;
    out.set(
      Math.cos(a) * r + Math.sin(t * 0.9 + b.ph) * 0.4,
      b.h + Math.sin(t * 1.4 + b.ph) * 0.45 + Math.sin(t * 0.37 + b.ph * 2) * 0.6,
      Math.sin(a) * r * 0.85 + 0.6
    );
    return out;
  }
  const tmpV = new THREE.Vector3(), tmpN = new THREE.Vector3();
  function updateButterflies(t, dt) {
    for (const b of butterflies) {
      butterflyPos(b, t, tmpV);
      butterflyPos(b, t + 0.05, tmpN);
      b.g.position.copy(tmpV);
      b.g.lookAt(tmpN);
      const glide = 0.5 + 0.5 * Math.sin(t * 0.6 + b.ph);
      const amp = reduce ? 0.3 : 0.35 + 0.75 * (glide > 0.85 ? 0.15 : 1);
      const flap = Math.sin(t * b.flap + b.ph) * amp;
      b.wings[0].rotation.z = flap + 0.2;
      b.wings[1].rotation.z = -flap - 0.2;
      b.g.rotateZ(Math.sin(t * 1.3 + b.ph) * 0.15);
      b.g.position.y += Math.max(0, flap) * 0.03;
    }
  }

  // ---------- Nieve y confeti ----------
  const SNOW = isSmall ? 220 : 380;
  const snow = new THREE.InstancedMesh(new THREE.CircleGeometry(0.06, 6), new THREE.MeshBasicMaterial({ color: col('#ffffff'), side: THREE.DoubleSide, transparent: true, opacity: 0.9 }), SNOW);
  const flakes = [];
  for (let i = 0; i < SNOW; i++) {
    flakes.push({ x: rand(-12, 12), y: rand(0, 14), z: rand(-10, 7), s: rand(0.5, 1.3), v: rand(0.35, 0.8), ph: rand(0, 6.28), r: rand(0, 6.28), rv: rand(-1.5, 1.5) });
  }
  scene.add(snow);

  const CONF = 140;
  const confetti = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.09, 0.06), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8, flatShading: true }), CONF);
  const confCols = ['#d64045', '#f2c14e', '#ffffff', '#4f86c6', '#5bb87d'].map(col);
  const bits = [];
  for (let i = 0; i < CONF; i++) {
    confetti.setColorAt(i, confCols[i % confCols.length]);
    bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), rv: new THREE.Vector3(), life: 0 });
  }
  confetti.instanceColor.needsUpdate = true;
  confetti.visible = false;
  scene.add(confetti);

  // ---------- Carta HTML ----------
  (function fillLetter() {
    const html = `<h2>${esc(CARTA.titulo)}</h2><p class="para">${esc(CARTA.para)}</p>` +
      CARTA.parrafos.map(p => `<p>${esc(p)}</p>`).join('') +
      `<p class="firma">${esc(CARTA.firma)}</p><span class="sello">✻</span>`;
    document.querySelectorAll('.letter .content').forEach((c, i) => {
      c.innerHTML = html;
      if (i) c.setAttribute('aria-hidden', 'true');
    });
    function esc(s) { return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])); }
  })();

  // ---------- Estado de animaciones ----------
  const state = {
    rotY: 0, vel: 0, dragging: false, downX: 0, downY: 0, lastX: 0, moved: 0, lastInput: 0,
    giftOpen: false, giftT: 0, hover: null,
    hop: 0, heartT: 0, blinkT: 2, earT: 1.5, nibbleT: 3,
    px: 0, py: 0
  };
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hits = ray.intersectObjects([gift, hamster, tree], true);
    if (!hits.length) return null;
    let o = hits[0].object;
    while (o) {
      if (o === gift) return 'gift';
      if (o === hamster) return 'hamster';
      if (o === tree) return 'tree';
      o = o.parent;
    }
    return null;
  }

  canvas.addEventListener('pointerdown', e => {
    state.dragging = true;
    state.downX = state.lastX = e.clientX;
    state.downY = e.clientY;
    state.moved = 0;
    state.vel = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', e => {
    state.px = (e.clientX / innerWidth - 0.5) * 2;
    state.py = (e.clientY / innerHeight - 0.5) * 2;
    if (state.dragging) {
      const dx = e.clientX - state.lastX;
      state.lastX = e.clientX;
      state.moved += Math.abs(dx);
      if (state.moved > 6) {
        canvas.classList.add('grabbing');
        state.rotY += dx * 0.011;
        state.vel = dx * 0.011 * 60;
        state.lastInput = performance.now();
        hint.classList.add('hide');
      }
    } else {
      state.hover = pick(e);
      canvas.classList.toggle('pointer', state.hover === 'gift' || state.hover === 'hamster');
    }
  });
  const endDrag = e => {
    if (!state.dragging) return;
    state.dragging = false;
    canvas.classList.remove('grabbing');
    if (state.moved <= 6) click(pick(e));
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', () => { state.dragging = false; canvas.classList.remove('grabbing'); });

  function click(what) {
    if (what === 'gift' && !state.giftOpen) openGift();
    else if (what === 'hamster') hamsterHop();
    else if (what === 'tree') state.vel += 4;
  }

  function hamsterHop() {
    if (state.hop <= 0) state.hop = 1;
    state.heartT = 1.6;
  }

  function openGift() {
    state.giftOpen = true;
    state.giftT = 0;
    hint.classList.add('hide');
    confetti.visible = true;
    const origin = new THREE.Vector3();
    gift.getWorldPosition(origin);
    origin.y += 0.8;
    bits.forEach(b => {
      b.p.copy(origin);
      const a = rand(0, Math.PI * 2), s = rand(1.5, 3.8);
      b.v.set(Math.cos(a) * s * 0.6, rand(3.5, 6.5), Math.sin(a) * s * 0.6);
      b.r.set(rand(0, 6), rand(0, 6), rand(0, 6));
      b.rv.set(rand(-8, 8), rand(-8, 8), rand(-8, 8));
      b.life = rand(2.5, 4);
    });
    setTimeout(hamsterHop, 500);
    setTimeout(() => {
      fitLetter();
      letterWrap.classList.add('open');
      letterWrap.setAttribute('aria-hidden', 'false');
      setTimeout(() => letterWrap.classList.add('unfold'), 700);
      setTimeout(() => document.getElementById('closeLetter').focus(), 2000);
    }, 1900);
  }

  document.getElementById('closeLetter').addEventListener('click', () => {
    letterWrap.classList.remove('unfold');
    setTimeout(() => {
      letterWrap.classList.remove('open');
      letterWrap.setAttribute('aria-hidden', 'true');
      state.giftOpen = false;
      state.giftT = 0;
      hint.textContent = 'Toca el regalo para leer la carta otra vez';
      hint.classList.remove('hide');
    }, 1100);
  });

  function fitLetter() {
    const c = document.querySelector('.p1 .content');
    let lh = 32;
    do {
      letterWrap.style.setProperty('--lh', lh + 'px');
      letterWrap.style.setProperty('--fs', Math.round(lh * 0.72) + 'px');
      lh -= 1;
    } while (c.scrollHeight > c.clientHeight + 1 && lh > 16);
  }
  if (document.fonts) document.fonts.ready.then(fitLetter);
  addEventListener('resize', fitLetter);
  fitLetter();

  const ease = t => 1 - Math.pow(1 - t, 3);
  const clamp01 = t => Math.max(0, Math.min(1, t));

  // ---------- Cámara y tamaño ----------
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const portrait = h > w;
    camera.fov = portrait ? 48 : 36;
    camera.updateProjectionMatrix();
    camera.userData.base = portrait ? new THREE.Vector3(0, 4.6, 15) : new THREE.Vector3(0, 4.6, 13.6);
    camTarget.set(0, portrait ? 3.0 : 2.75, 0);
  }
  addEventListener('resize', resize);
  resize();

  // ---------- Bucle ----------
  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    if (!state.dragging) {
      state.rotY += state.vel * dt;
      state.vel *= Math.pow(0.06, dt);
      if (!reduce && performance.now() - state.lastInput > 5000 && Math.abs(state.vel) < 0.2) state.rotY += dt * 0.12;
    }
    tree.rotation.y = state.rotY;
    star.rotation.y = -state.rotY + t * 0.6;
    starGlow.material.opacity = 0.55 + 0.15 * Math.sin(t * 2.2);
    updateLights(t);
    colorLights.forEach((l, i) => {
      const a = l.userData.a + t * 0.7;
      l.position.set(Math.cos(a) * 2.6, l.userData.y, Math.sin(a) * 2.6);
      l.intensity = reduce ? 0.6 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.4 + i * 1.7));
    });
    updateButterflies(t, dt);
    ornaments.forEach((o, i) => { o.rotation.y += dt * 0.3 * (i % 2 ? 1 : -1); });

    const base = camera.userData.base;
    camera.position.set(base.x + state.px * 0.6, base.y - state.py * 0.35, base.z);
    camera.lookAt(camTarget);

    // regalo
    if (!state.giftOpen && state.hover === 'gift' && !reduce) {
      gift.position.y = Math.abs(Math.sin(t * 6)) * 0.05;
      gift.rotation.z = Math.sin(t * 12) * 0.03;
    } else {
      gift.position.y *= 0.85;
      gift.rotation.z *= 0.85;
    }
    if (state.giftOpen) {
      state.giftT += dt;
      const k = ease(clamp01(state.giftT / 0.9));
      lid.position.set(-0.75 * k, 0.8 + Math.sin(k * Math.PI) * 1.1 - 0.62 * k, 0.15 * k);
      lid.rotation.set(-0.3 * Math.sin(k * Math.PI), 0, 1.1 * k);
      const e = ease(clamp01((state.giftT - 0.5) / 1.2));
      envelope.visible = state.giftT > 0.45;
      envelope.position.set(0, 0.5 + e * 1.4, e * 0.25);
      envelope.rotation.set(-0.25 * (1 - e), Math.sin(t * 2) * 0.15 * e, Math.sin(t * 3) * 0.05);
      giftGlow.material.opacity = Math.min(0.85, state.giftT * 1.2) * (0.8 + 0.2 * Math.sin(t * 5));
    } else {
      lid.position.lerp(new THREE.Vector3(0, 0.8, 0), 0.12);
      lid.rotation.x *= 0.88; lid.rotation.z *= 0.88;
      envelope.visible = false;
      giftGlow.material.opacity *= 0.9;
    }

    if (confetti.visible) {
      let alive = 0;
      bits.forEach((b, i) => {
        if (b.life > 0) {
          b.life -= dt;
          b.v.y -= 6.5 * dt;
          b.v.multiplyScalar(Math.pow(0.55, dt));
          b.p.addScaledVector(b.v, dt);
          if (b.p.y < 0.03) { b.p.y = 0.03; b.v.set(0, 0, 0); b.rv.set(0, 0, 0); }
          b.r.x += b.rv.x * dt; b.r.y += b.rv.y * dt; b.r.z += b.rv.z * dt;
          alive++;
        }
        dummy.position.copy(b.p);
        dummy.rotation.copy(b.r);
        dummy.scale.setScalar(b.life > 0 ? Math.min(1, b.life) : 0);
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      });
      confetti.instanceMatrix.needsUpdate = true;
      if (!alive) confetti.visible = false;
    }

    // hámster
    hm.body.scale.y = 0.86 + Math.sin(t * 3.2) * 0.015;
    let jump = 0;
    if (state.hop > 0) {
      state.hop -= dt * 1.6;
      const h = 1 - Math.max(0, state.hop);
      jump = Math.sin(h * Math.PI) * 0.55 * (state.hop > 0 ? 1 : 0);
    }
    hamster.position.y = jump;
    const look = new THREE.Vector3(state.px * 3, 1 - state.py * 1.5, 8);
    const ang = Math.atan2(look.x - hamster.position.x, look.z - hamster.position.z) - hamster.rotation.y;
    hm.head.rotation.y += (Math.max(-0.6, Math.min(0.6, ang)) - hm.head.rotation.y) * 0.08;
    hm.head.rotation.x = state.py * 0.15;

    state.blinkT -= dt;
    const blink = state.blinkT < 0.12 && state.blinkT > 0 ? 0.1 : 1;
    if (state.blinkT < 0) state.blinkT = rand(2, 5);
    hm.eyes.forEach(e => { e.scale.y = blink; });

    state.earT -= dt;
    const tw = state.earT < 0.25 && state.earT > 0 ? Math.sin(state.earT * 50) * 0.25 : 0;
    if (state.earT < 0) state.earT = rand(1.5, 4);
    hm.ears[0].rotation.x = tw;
    hm.ears[1].rotation.x = -tw * 0.6;

    state.nibbleT -= dt;
    const nib = state.nibbleT < 1.2 && state.nibbleT > 0 ? Math.abs(Math.sin(state.nibbleT * 22)) * 0.03 : 0;
    if (state.nibbleT < 0) state.nibbleT = rand(3, 6);
    hm.head.position.y = 0.92 - nib;
    hm.pawL.position.y = hm.pawR.position.y = 0.62 + nib * 0.6;
    hm.seed.position.y = 0.68 + nib * 0.6;

    if (state.heartT > 0) {
      state.heartT -= dt;
      const k = 1 - state.heartT / 1.6;
      heart.position.set(hamster.position.x + 0.2, 1.7 + k * 1.1, hamster.position.z);
      heart.material.opacity = Math.sin(Math.min(1, k) * Math.PI);
      const s = 0.3 + 0.25 * Math.sin(Math.min(1, k * 2) * Math.PI / 2);
      heart.scale.set(s, s, 1);
    } else heart.material.opacity = 0;

    // nieve
    flakes.forEach((f, i) => {
      if (!reduce) {
        f.y -= f.v * dt;
        f.x += Math.sin(t * 0.6 + f.ph) * 0.2 * dt;
        f.r += f.rv * dt;
        if (f.y < 0) { f.y = 14; f.x = rand(-12, 12); }
      }
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(f.r, f.r * 0.7, 0);
      dummy.scale.setScalar(f.s);
      dummy.updateMatrix();
      snow.setMatrixAt(i, dummy.matrix);
    });
    snow.instanceMatrix.needsUpdate = true;

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(() => {
    frame();
    document.getElementById('loader').classList.add('done');
  });
})();
