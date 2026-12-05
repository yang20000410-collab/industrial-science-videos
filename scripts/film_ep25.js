/* -*- coding: utf-8 -*-
 * EP25 《碳纤维复材：轻过铝合金，凭什么扛起波音机翼与超跑单体壳？ / Carbon Fiber Composites: Lighter Than Aluminum, Stronger Than Steel?》
 * Ultra-HD Bilingual Single-Pass PBR Master (Scheme A: 1080p60 L4 GPU WebGL2 -> Zero-Download GPU scale_cuda 4K60 BT.709 Master)
 */
(function () {
  'use strict';
  const { W, H, clamp, lerp, seg, smooth, ss, E, fade, hash, rgba, film, scene } = VK;
  const { dips } = VKit;

  const DUR = 156.0;
  const FPS = 60;

  let CUR_LANG = 'cn';
  let LAST_3D_T = -1;
  let LAST_USE_THREE = false;
  window.setLang = (l) => { CUR_LANG = (l === 'en') ? 'en' : 'cn'; };
  const isEN = () => CUR_LANG === 'en';
  const L = (cn, en) => (CUR_LANG === 'en' ? en : cn);

  function snappyPop(frame, trigF, durF) {
    const df = durF || 11;
    if (frame < trigF) return { a: 0, s: 0.84, p: 0 };
    const u = clamp((frame - trigF) / df, 0, 1);
    const a = clamp((frame - trigF) / 5, 0, 1);
    const s = u < 0.64 ? lerp(0.84, 1.03, E.out3(u / 0.64)) : lerp(1.03, 1.00, E.io3((u - 0.64) / 0.36));
    return { a, s, p: E.out3(u) };
  }

  function snappyWindow(frame, trigF, endF, durIn, durOut) {
    const pop = snappyPop(frame, trigF, durIn || 11);
    if (pop.a <= 0) return pop;
    if (endF != null && frame > endF - (durOut || 8)) {
      const outA = clamp((endF - frame) / (durOut || 8), 0, 1);
      return { a: pop.a * outA, s: lerp(0.95, pop.s, outA), p: pop.p };
    }
    return pop;
  }

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1.35);
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.42;

  const threeScene = new THREE.Scene();
  const pmremGen = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGen.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
  threeScene.environment = envTex;
  pmremGen.dispose();

  const ASPECT = W / H;
  const orthoCam = new THREE.OrthographicCamera(-5 * ASPECT, 5 * ASPECT, 5, -5, 0.1, 150);

  function setOrtho(halfH, pos, target) {
    orthoCam.left = -halfH * ASPECT;
    orthoCam.right = halfH * ASPECT;
    orthoCam.top = halfH;
    orthoCam.bottom = -halfH;
    orthoCam.position.set(pos[0], pos[1], pos[2]);
    orthoCam.lookAt(target[0], target[1], target[2]);
    orthoCam.updateProjectionMatrix();
    orthoCam.updateMatrixWorld();
  }

  const ambLight = new THREE.AmbientLight(0xFFF6E8, 0.90);
  const keyLight = new THREE.DirectionalLight(0xFFF2DC, 2.00);
  keyLight.position.set(10.0, 13.0, 14.0);
  const fillLight = new THREE.DirectionalLight(0xB8D6F4, 1.20);
  fillLight.position.set(-12.0, 5.0, 10.0);
  const rimLight = new THREE.DirectionalLight(0xFFD27D, 1.54);
  rimLight.position.set(2.0, 10.0, -12.0);
  threeScene.add(ambLight, keyLight, fillLight, rimLight);

  const cadRoot = new THREE.Group();
  threeScene.add(cadRoot);

  // 语义化航空复合材料 PBR 材质库（高辨识度铺层角度配色）
  const MATS = {
    ply0:     new THREE.MeshPhysicalMaterial({ color: 0x3E4654, roughness: 0.24, metalness: 0.45, clearcoat: 0.45 }),
    plyP45:   new THREE.MeshPhysicalMaterial({ color: 0x4E687E, roughness: 0.24, metalness: 0.48, clearcoat: 0.42 }),
    plyM45:   new THREE.MeshPhysicalMaterial({ color: 0x42A898, roughness: 0.26, metalness: 0.44, clearcoat: 0.40 }),
    ply90:    new THREE.MeshPhysicalMaterial({ color: 0x565E6E, roughness: 0.22, metalness: 0.50, clearcoat: 0.48 }),
    nomex:    new THREE.MeshPhysicalMaterial({ color: 0xE6B85C, roughness: 0.42, metalness: 0.20, clearcoat: 0.16 }), // 暖金蜂窝芯
    moldInv:  new THREE.MeshPhysicalMaterial({ color: 0x8692A2, roughness: 0.30, metalness: 0.82, clearcoat: 0.24 }),
    domeStl:  new THREE.MeshPhysicalMaterial({ color: 0x627082, roughness: 0.34, metalness: 0.78, clearcoat: 0.20 }),
    delamRed: new THREE.MeshPhysicalMaterial({ color: 0xE4604E, roughness: 0.32, metalness: 0.46, clearcoat: 0.22 }),
    gfGlass:  new THREE.MeshPhysicalMaterial({ color: 0x6EE0C2, roughness: 0.28, metalness: 0.18, clearcoat: 0.45 }), // 青绿玻璃纤维绝缘层
    al7075:   new THREE.MeshPhysicalMaterial({ color: 0xCFD6E0, roughness: 0.24, metalness: 0.88, clearcoat: 0.28 }),
    tiBolt:   new THREE.MeshPhysicalMaterial({ color: 0xE6C472, roughness: 0.22, metalness: 0.90, clearcoat: 0.32 }),
    tiBeam:   new THREE.MeshPhysicalMaterial({ color: 0xC2AA8A, roughness: 0.26, metalness: 0.84, clearcoat: 0.28 }),
    cfHero:   new THREE.MeshPhysicalMaterial({ color: 0x3C4452, roughness: 0.20, metalness: 0.52, clearcoat: 0.52 }),
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xF0D28C, transparent: true, opacity: 0.46 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x12100E, transparent: true, opacity: 0.80 });

  const PART_MAT_MAP = {
    ply_0deg:         MATS.ply0,
    ply_p45deg:       MATS.plyP45,
    honeycomb_core:   MATS.nomex,
    ply_m45deg:       MATS.plyM45,
    ply_90deg:        MATS.ply90,
    autoclave_mold:   MATS.moldInv,
    autoclave_dome:   MATS.domeStl,
    delam_half_a:     MATS.delamRed,
    delam_half_b:     MATS.delamRed,
    joint_cf_plate:   MATS.cfHero,
    joint_gf_barrier: MATS.gfGlass,
    joint_al_plate:   MATS.al7075,
    joint_ti_bolt:    MATS.tiBolt,
    beam_al7075:      MATS.al7075,
    beam_ti_tc4:      MATS.tiBeam,
    beam_cf_t800:     MATS.cfHero,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();

  function buildHolderFromGltf(gltf, mat) {
    const holder = new THREE.Group();
    gltf.scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        let geo = obj.geometry;
        if (geo.index) geo = geo.toNonIndexed();
        const crispGeo = THREE.toCreasedNormals(geo, Math.PI / 6);
        holder.add(new THREE.Mesh(crispGeo, mat));
        const edges = new THREE.EdgesGeometry(crispGeo, 28);
        holder.add(new THREE.LineSegments(edges, edgeDarkMat));
        const gL = new THREE.LineSegments(edges, edgeGoldMat);
        gL.scale.setScalar(1.0012);
        holder.add(gL);
      }
    });
    holder.visible = false;
    return holder;
  }

  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const holder = buildHolderFromGltf(gltf, mat);
        holder.name = name;
        cadRoot.add(holder);
        PARTS[name] = holder;
        resolve();
      }, undefined, reject);
    });
  }

  function hideAllParts() {
    for (const k of Object.keys(PARTS)) {
      PARTS[k].visible = false;
      PARTS[k].position.set(0, 0, 0);
      PARTS[k].rotation.set(0, 0, 0);
      PARTS[k].scale.set(1, 1, 1);
    }
  }

  const _projV = new THREE.Vector3();
  function projCQ(x, y, z) {
    cadRoot.updateMatrixWorld(true);
    _projV.set(x, y, z).applyMatrix4(cadRoot.matrixWorld);
    _projV.project(orthoCam);
    return [(_projV.x * 0.5 + 0.5) * W, (-_projV.y * 0.5 + 0.5) * H];
  }

  function measureW(fr, txt, font, size) { return fr.measure(txt, { font, size }); }

  function drawCheck(fr, cx, cy, r, col, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save(); x.globalAlpha *= clamp(a);
    x.strokeStyle = col || '#7CE6B8'; x.lineWidth = Math.max(3.6, r * 0.24);
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(cx - r * 0.56, cy + r * 0.04);
    x.lineTo(cx - r * 0.14, cy + r * 0.46);
    x.lineTo(cx + r * 0.62, cy - r * 0.44);
    x.stroke(); x.restore();
  }

  function drawCross(fr, cx, cy, r, col, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save(); x.globalAlpha *= clamp(a);
    x.strokeStyle = col || '#F55C4D'; x.lineWidth = Math.max(3.6, r * 0.24);
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(cx - r * 0.46, cy - r * 0.46); x.lineTo(cx + r * 0.46, cy + r * 0.46);
    x.moveTo(cx + r * 0.46, cy - r * 0.46); x.lineTo(cx - r * 0.46, cy + r * 0.46);
    x.stroke(); x.restore();
  }

  function drawLayerHUD(fr, layerIdx, cnSub, enSub, cnNote, enNote, a) {
    if (a <= 0.01) return;
    const sub = L(cnSub, enSub), note = L(cnNote || '', enNote || '');
    const rx = 1860, topY = 58, dotR = 5.5, gap = 18;
    const labelStr = L(`第${layerIdx}层`, `STAGE ${layerIdx}`);
    const lw = measureW(fr, labelStr, isEN() ? 'mono' : 'serif', 30);
    const dotsRight = rx - lw - 18;
    fr.g({ a }, () => {
      for (let i = 0; i < 7; i++) {
        const dx = dotsRight - (6 - i) * gap;
        const active = (i + 1 === layerIdx), passed = (i + 1 < layerIdx);
        fr.circle(dx, topY, active ? dotR + 1.4 : dotR, { fill: active ? '#FFD479' : (passed ? '#B89452' : '#52493D'), a: active ? 1 : (passed ? 0.82 : 0.42) });
      }
      fr.text(labelStr, rx, topY, { font: isEN() ? 'mono' : 'serif', size: 30, align: 'r', color: '#F3D289', shadow: 0.7 });
      if (sub) fr.text(sub, rx, topY + 38, { font: 'sansm', size: isEN() ? 26 : 28, align: 'r', color: '#D4C8B4', shadow: 0.65 });
      if (note) fr.text(note, rx, topY + 72, { font: 'sansm', size: 26, align: 'r', color: '#9E9382', shadow: 0.6 });
    });
  }

  function drawBareLeader(fr, tx, ty, lx, ly, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText), col = o.color || '#FFD479';
    const font = o.font || (isEN() ? 'sansm' : 'serif'), size = o.size || (isEN() ? 35 : 40);
    const align = o.align || (lx >= tx ? 'l' : 'r');
    const tw = measureW(fr, text, font, size);
    let safeLx = lx;
    if (align === 'l') safeLx = Math.min(lx, W - 36 - tw);
    else if (align === 'r') safeLx = Math.max(lx, 36 + tw);
    else safeLx = clamp(lx, 36 + tw * 0.5, W - 36 - tw * 0.5);
    const endX = lerp(tx, safeLx, pop.p), endY = lerp(ty, ly, pop.p);
    fr.g({ a: pop.a }, () => {
      fr.circle(tx, ty, 6.5, { fill: col });
      fr.circle(tx, ty, 11.5, { color: col, w: 1.8, a: 0.45 });
      fr.line(tx, ty, endX, endY, { color: col, w: 2.6 });
      const textX = align === 'l' ? safeLx + 12 : (align === 'r' ? safeLx - 12 : safeLx);
      fr.g({ at: [textX, ly], s: pop.s }, () => { fr.text(text, 0, 0, { font, size, align, color: col, shadow: 0.90, shadowY: 3 }); });
    });
  }

  function drawFormulaPill(fr, cx, cy, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText), font = o.font || (isEN() ? 'sansm' : 'serif');
    const size = o.size || (isEN() ? 35 : 42);
    const tw = measureW(fr, text, font, size), pw = Math.max(o.minW || 210, tw + 68), ph = o.h || 76;
    const safeCx = clamp(cx, pw * 0.5 + 28, W - pw * 0.5 - 28);
    const col = o.color || '#FFD479', fillCol = o.fill || '#1B140C';
    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.5, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  function drawFlowPulses(fr, pts, phase, col, count, rad, a) {
    if (a <= 0.01 || pts.length < 2) return;
    const segs = []; let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const len = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      segs.push({ a: pts[i], b: pts[i + 1], len, s0: total }); total += len;
    }
    const x = fr.x;
    x.save(); x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.lineWidth = 4.2; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath(); x.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
    x.stroke();
    for (let k = 0; k < count; k++) {
      let d = (((phase + k / count) % 1) + 1) % 1 * total;
      for (const s of segs) {
        if (d <= s.s0 + s.len || s === segs[segs.length - 1]) {
          const u = clamp((d - s.s0) / Math.max(s.len, 0.001), 0, 1);
          const px = lerp(s.a[0], s.b[0], u), py = lerp(s.a[1], s.b[1], u);
          fr.circle(px, py, rad * 1.85, { fill: col, a: 0.30 * a });
          fr.circle(px, py, rad, { fill: '#FFFDF6', a });
          break;
        }
      }
    }
    x.restore();
  }

  function drawForceArrow(fr, x0, y0, x1, y1, col, a, w) {
    if (a <= 0.01) return;
    const ang = Math.atan2(y1 - y0, x1 - x0), head = 22;
    const x = fr.x;
    x.save(); x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w || 5.2; x.lineCap = 'round';
    x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1 - Math.cos(ang) * 14, y1 - Math.sin(ang) * 14); x.stroke();
    x.beginPath(); x.moveTo(x1, y1);
    x.lineTo(x1 - head * Math.cos(ang - 0.44), y1 - head * Math.sin(ang - 0.44));
    x.lineTo(x1 - head * Math.cos(ang + 0.44), y1 - head * Math.sin(ang + 0.44));
    x.closePath(); x.fill(); x.restore();
  }

  const SUBTITLES = [
    [0.3,  3.4, '比钢轻五倍、抗拉强度却高五倍，波音 787 半架机身都靠它！', '轻五倍、强五倍', '5× lighter than steel yet 5× stronger—half of a Boeing 787 is made of it!', '5× stronger'],
    [3.6,  7.0, '但它不是「黑金属」，而是一万两千根 7 微米碳丝泡在树脂里！', '7 微米碳丝', 'It is not black metal—it is 12,000 7-um carbon filaments locked in epoxy!', '7-um carbon filaments'],
    [7.2, 11.8, '顺着纤维拉能吊起卡车，可铺错方向一掰就会像脆饼干当场崩裂', '一掰就崩裂', 'Pull along fibers to lift trucks—bend across them and it snaps like glass!', 'snaps like glass'],
    [12.2,14.8, '今天拆穿航空与超跑的轻量化之王：碳纤维复合材料', '碳纤维复合材料', 'Inside the lightweight king of jets & supercars: Carbon Fiber Composites', 'Carbon Fiber Composites'],

    [15.4,19.2, '把一块航空级碳纤维夹芯板竖向拆开，里面藏着精密交错矩阵', '精密交错矩阵', 'Explode an aerospace carbon sandwich panel to see its ply matrix', 'ply matrix'],
    [19.4,24.0, '单层预浸料厚仅 0.125 mm，必须按 0° / +45° / 90° / -45° 交错铺层', '0° / ±45° / 90°', 'Each 0.125 mm prepreg ply is stacked across 0°, +45°, 90°, and -45°', '0°, +45°, 90°, and -45°'],
    [24.2,29.0, '中间夹入六角蜂窝 Nomex 芯材，重量不变却把抗弯刚度拉爆 8 倍！', '抗弯刚度拉爆 8 倍', 'A hexagonal Nomex honeycomb core boosts bending stiffness 8× at zero weight!', 'stiffness 8×'],
    [29.2,33.6, '所有铺层叠在因瓦合金模具上，送进高压热压罐彻底融为一体', '高压热压罐', 'Stacked on an Invar steel mold and fused inside a pressurized autoclave', 'pressurized autoclave'],

    [34.6,39.2, '松散的预浸布怎么变成防弹级的单体壳？看热压罐真空固化！', '热压罐真空固化', 'How do limp fabric sheets fuse into a monocoque? Autoclave curing!', 'Autoclave curing'],
    [39.4,44.6, '第一步抽真空：真空袋死死抽走层间微气泡，空隙率压到 1% 以下', '空隙率 < 1%', 'Step 1 — Vacuum bag sucks out trapped micro-air below 1% void rate', 'below 1% void'],
    [44.8,50.8, '第二步充 7 bar 高压氮气并升温 180°C，环氧树脂彻底交联咬死碳丝', '7 bar · 180°C', 'Step 2 — 7 bar nitrogen + 180°C cross-links epoxy tightly around fibers', '7 bar nitrogen'],
    [51.0,57.6, '一旦气孔超 2% 强度瞬间腰斩，这也是航空热压罐动辄亿元的原因', '气孔超 2% 强度腰斩', 'Above 2% voids, strength halves—explaining million-dollar autoclaves!', 'strength halves'],

    [58.6,64.2, '碳纤维最隐蔽的翻车叫各向异性劈裂与「表面无伤、内部脱层」！', '内部脱层', 'Two silent killers: anisotropic splitting and hidden internal delamination!', 'delamination'],
    [64.4,70.2, '纤维如果全顺着 0° 铺，横向受剪瞬间沿树脂劈成两半', '瞬间劈成两半', 'Align all plies at 0° and transverse shear splits the part right in two!', 'splits the part'],
    [70.6,76.8, '解药是 0° 扛拉压、±45° 扛扭转、90° 扛横向的准各向同性对称铺层', '准各向同性铺层', 'Cure: Quasi-isotropic 0°/±45°/90° symmetric stacking handles all loads!', 'Quasi-isotropic'],
    [77.0,83.6, '哪怕被扳手砸中表面完好，出厂与检修也必须靠超声波 C 扫抓暗伤', '超声波 C 扫', 'Even if an impact looks clean outside, ultrasonic C-scan hunts hidden cracks!', 'ultrasonic C-scan'],

    [84.6,90.6, '航空装配另一大禁忌：千万别把碳纤维和 7075 铝合金直接拧一起！', '别直接拧一起', 'Another aerospace taboo: NEVER bolt raw carbon straight to aluminum!', 'straight to aluminum'],
    [90.8,97.4, '碳导电且电位极高，遇潮气会和铝构成原电池，把铝件腐蚀穿孔！', '电偶腐蚀穿孔', 'Conductive carbon turns aluminum into a battery anode—corroding it away!', 'corroding it away'],
    [98.2,104.8, '工业铁律：结合面必垫一层绝缘玻璃纤维布，紧固件改用钛合金螺栓', '玻璃纤维绝缘层', 'Aerospace rule: insert a fiberglass insulator ply and use titanium bolts!', 'fiberglass insulator'],
    [105.0,111.6, '彻底切断电偶腐蚀通路，大飞机服役三十年机身接头依然滴水不漏', '服役三十年', 'Break the galvanic circuit and airframe joints stay rock-solid for 30+ years', '30+ years'],

    [112.6,118.2, '7075 航空铝、TC4 钛合金、T800 碳纤维，轻量化三巨头怎么选？', '轻量化三巨头', '7075 Aluminum vs TC4 Titanium vs T800 Carbon: how engineers choose', 'how engineers choose'],
    [118.4,124.2, '航空铝便宜好加工；钛合金耐高温抗腐蚀但难切削且密度 4.4', '便宜好加工', 'Aluminum is cheap and easy; Titanium takes heat & corrosion at 4.4 g/cm³', 'takes heat'],
    [124.4,129.8, '碳纤维密度仅 1.55，比强度碾压金属，专攻大飞机主翼与超跑车身', '密度仅 1.55', 'Carbon at just 1.55 g/cm³ crushes metals in specific strength for wings & F1', '1.55 g/cm³'],

    [130.6,137.0, '四行硬账看懂：密度、比强度、损伤模式与成型造价', '四行硬账', 'Four metrics: density, specific strength, failure mode, and tooling cost', 'Four metrics'],
    [137.4,143.6, '用好碳纤维守住三条红线：对称铺层防翘、异种金属隔离、超声全检', '三条红线', 'Three rules: symmetric plies, galvanic barrier, 100% ultrasonic C-scan', 'Three rules'],

    [144.4,149.8, '把这六条航空碳纤维复材硬核铁律装进口袋', '碳纤维复材硬核铁律', 'Save these six Carbon Fiber Composite engineering rules', 'Carbon Fiber Composite'],
    [150.0,155.8, '截图留着', '截图留着', 'Screenshot This', 'Screenshot This'],
  ];

  function drawBilingualSub(fr, t) {
    for (let i = 0; i < SUBTITLES.length; i++) {
      const [a, b, cnS, cnG, enS, enG] = SUBTITLES[i];
      if (t < a || t > b) continue;
      const al = fade(t, a, b, 0.14, 0.14);
      if (al <= 0.01) return;
      const str = isEN() ? enS : cnS, gold = isEN() ? enG : cnG;
      const font = 'serif';
      let size = isEN() ? 62 : 84;
      let tw = measureW(fr, str, font, size);
      if (tw > 1760) { size = Math.max(48, Math.floor(size * 1760 / tw)); tw = measureW(fr, str, font, size); }
      const cy = 964, xStart = W * 0.5 - tw * 0.5, gIdx = gold ? str.indexOf(gold) : -1, x = fr.x;
      fr.g({ a: al }, () => {
        x.save(); fr._font({ font, size }); x.textAlign = 'left'; x.textBaseline = 'middle';
        const drawSeg = (txt, sx, col) => {
          if (!txt) return;
          x.shadowColor = 'rgba(0,0,0,0.92)'; x.shadowBlur = 14; x.shadowOffsetY = 3;
          x.fillStyle = col; x.fillText(txt, sx, cy);
        };
        if (gIdx >= 0) {
          const pre = str.slice(0, gIdx), mid = str.slice(gIdx, gIdx + gold.length), post = str.slice(gIdx + gold.length);
          const wPre = pre ? x.measureText(pre).width : 0, wMid = x.measureText(mid).width;
          drawSeg(pre, xStart, '#F8F4EC'); drawSeg(mid, xStart + wPre, '#FFD479'); drawSeg(post, xStart + wPre + wMid, '#F8F4EC');
        } else { drawSeg(str, xStart, '#F8F4EC'); }
        x.restore();
      });
      return;
    }
  }

  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR, fps: FPS, theme: 'gilt', bloom: 0.22, grain: 0.025,
      meta: { episode: 'ep25_carbon_fiber', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
      draw(fr, t) {
        const f = fr.frame, collecting = !!fr.collecting;
        const dip = dips(t, [15.0, 34.0, 58.0, 84.0, 112.0, 130.0, 144.0], 0.42);
        const need3D = (!collecting && t !== LAST_3D_T);
        let useThree = (!collecting && t === LAST_3D_T) ? LAST_USE_THREE : false;
        if (need3D) {
          hideAllParts();
          keyLight.intensity = 2.00; keyLight.position.set(10.0, 13.0, 14.0); ambLight.intensity = 0.90;
        }

        /* ==================== 开场钩子 (0.0 - 15.0s) ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.6, 'hinge_slide', {});
          fr.sfx(3.6, 'caliper_ping', { pitch: 'G6' });
          fr.sfx(7.4, 'fiber_snap', {});
          fr.sfx(12.2, 'chord', { gain: 0.94 });
          if (collecting) return;

          if (need3D && t < 12.2) {
            useThree = true;
            const yaw = lerp(-0.45, 0.40, E.io3(seg(t, 0.0, 12.2)));
            const ex = E.io3(seg(t, 2.0, 6.2)) * 0.72;
            setOrtho(4.4, [16 * Math.sin(yaw), 8.2, 16 * Math.cos(yaw)], [0.0, 0.45, 0.0]);
            PARTS.ply_0deg.visible = true;       PARTS.ply_0deg.position.set(0, -0.25 * ex, 0);
            PARTS.ply_p45deg.visible = true;     PARTS.ply_p45deg.position.set(0, 0.08 * ex, 0);
            PARTS.honeycomb_core.visible = true; PARTS.honeycomb_core.position.set(0, 0.50 * ex, 0);
            PARTS.ply_m45deg.visible = true;     PARTS.ply_m45deg.position.set(0, 0.96 * ex, 0);
            PARTS.ply_90deg.visible = true;      PARTS.ply_90deg.position.set(0, 1.32 * ex, 0);
          }

          if (t < 12.2) {
            const p1 = snappyWindow(f, Math.round(1.0 * FPS), Math.round(6.8 * FPS));
            drawFormulaPill(fr, W * 0.5, 124, '密度仅 1.55 g/cm³ · 抗拉强度 5× 碾压优质钢！', 'Density 1.55 g/cm³ · 5× Tensile Strength of Steel!', p1, { color: '#8CF0C4', fill: '#0F221A' });
            const p2 = snappyWindow(f, Math.round(7.2 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 124, '极强各向异性：顺丝吊卡车 · 错向一掰当场崩裂！', 'Extreme Anisotropy: Lift Trucks Along · Snap Across!', p2, { color: '#FF8468', fill: '#28120E' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('碳纤维复材', 'CARBON FIBER'), W * 0.5, 442, { font: 'serif', size: isEN() ? 124 : 154, track: isEN() ? 8 : 16, color: '#FFE49A', shadow: 0.9, shadowY: 6 });
              fr.line(W * 0.5 - 340, 548, W * 0.5 + 340, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('交错铺层 · 蜂窝夹芯 · 热压罐固化 · 防电偶腐蚀', 'Multi-Angle Plies · Honeycomb Core · Autoclave Cure'), W * 0.5, 614, { font: 'sansm', size: isEN() ? 35 : 40, track: 3, color: '#E2D6C2', shadow: 0.72 });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 五层准各向同性夹芯爆炸 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(19.6, 'witness_tick', { pan: -0.35 });
          fr.sfx(24.2, 'witness_tick', { pan: 0.35 });
          fr.sfx(29.2, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 1, '航空夹芯五层结构', '5-Layer Sandwich Stack', '0°/±45°/90° 爆炸', 'Exploded Layup', sk);
          const ex = E.io3(seg(t, 15.8, 19.2)) * (1 - 0.30 * E.io3(seg(t, 31.0, 33.5)));
          const yaw = lerp(0.46, 0.16, seg(t, 15.0, 34.0));
          if (need3D) {
            useThree = true;
            setOrtho(4.8, [18 * Math.sin(yaw), 8.2, 18 * Math.cos(yaw)], [0.0, 0.65, 0.0]);
            PARTS.autoclave_mold.visible = true; PARTS.autoclave_mold.position.set(0, -0.45 * ex, 0);
            PARTS.ply_0deg.visible = true;       PARTS.ply_0deg.position.set(0, -0.25 * ex, 0);
            PARTS.ply_p45deg.visible = true;     PARTS.ply_p45deg.position.set(0,  0.10 * ex, 0);
            PARTS.honeycomb_core.visible = true; PARTS.honeycomb_core.position.set(0,  0.55 * ex, 0);
            PARTS.ply_m45deg.visible = true;     PARTS.ply_m45deg.position.set(0,  1.10 * ex, 0);
            PARTS.ply_90deg.visible = true;      PARTS.ply_90deg.position.set(0,  1.50 * ex, 0);
          }

          const p1 = snappyWindow(f, Math.round(19.6 * FPS), Math.round(33.2 * FPS));
          const p2 = snappyWindow(f, Math.round(24.2 * FPS), Math.round(33.2 * FPS));
          const p3 = snappyWindow(f, Math.round(27.6 * FPS), Math.round(33.2 * FPS));

          const [t90X, t90Y] = projCQ(-2.6, 0.92 + 1.50 * ex, 0);
          const [tmX, tmY]   = projCQ( 2.6, 0.68 + 1.10 * ex, 0);
          const [hcX, hcY]   = projCQ(-2.6, 0.24 + 0.55 * ex, 0);
          const [tpX, tpY]   = projCQ( 2.6, -0.22 + 0.10 * ex, 0);
          const [mdX, mdY]   = projCQ(-2.8, -0.90 - 0.45 * ex, 0);

          drawBareLeader(fr, t90X, t90Y, 440, 215, '90° 横向抗撕裂预浸层', '90° Transverse Prepreg Ply', p1, { align: 'r', color: '#E2ECFA' });
          drawBareLeader(fr, tmX,  tmY, 1440, 290, '±45° 抗扭剪交错铺层', '±45° Torsion & Shear Plies', p1, { align: 'l', color: '#8CF0C4' });
          drawBareLeader(fr, hcX,  hcY,  440, 470, '六角 Nomex 蜂窝芯 (刚度 8×)', 'Nomex Honeycomb Core (8× Stiff)', p2, { align: 'r', color: '#FFE094' });
          drawBareLeader(fr, tpX,  tpY, 1440, 580, '0° 主承力拉压碳纤维层', '0° Primary Tension/Comp Ply', p1, { align: 'l', color: '#9CC8F0' });
          drawBareLeader(fr, mdX,  mdY,  440, 725, '低膨胀因瓦合金成型模具', 'Zero-Drift Invar Tool Mold', p3, { align: 'r', color: '#C8D0DC' });
          drawFormulaPill(fr, W * 0.44, 106, '0.125 mm 预浸料 × 交错铺层 + 蜂窝芯 = 单体壳', '0.125 mm Prepreg Plies + Honeycomb = F1 Tub', p3);
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 热压罐真空袋固化 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(39.4, 'vacuum_pull', { dur: 3.4 });
          fr.sfx(45.0, 'caliper_ping', { pitch: 'E6', pan: 0.3 });
          fr.sfx(51.2, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '热压罐 7 bar 高压固化', '7-Bar Autoclave Cure', '真空脱泡 + 180°C 交联', 'Vacuum + 180°C Cure', sk);
          if (need3D) {
            useThree = true;
            setOrtho(4.7, [0.0, 1.8, 20.0], [0.0, 0.75, 0.0]);
            PARTS.autoclave_dome.visible = true;
            PARTS.autoclave_mold.visible = true;
            PARTS.ply_0deg.visible = true;
            PARTS.ply_p45deg.visible = true;
            PARTS.honeycomb_core.visible = true;
            PARTS.ply_m45deg.visible = true;
            PARTS.ply_90deg.visible = true;
          }

          const [cx, topY] = projCQ(0.0, 1.15, 0.0);
          const [rX, rY]   = projCQ(2.9, 0.25, 0.0);
          const vacA = fade(t, 38.8, 57.6, 0.3, 0.3);
          if (vacA > 0.02) {
            // Vacuum air bubbles sucked out to right manifold (teal)
            drawFlowPulses(fr, [[rX - 40, rY], [rX + 240, rY]], t * 0.85, '#7CE6B8', 5, 8.5, vacA);
          }
          const prsA = fade(t, 44.6, 57.6, 0.3, 0.3);
          if (prsA > 0.02) {
            drawForceArrow(fr, cx - 220, 260, cx - 220, topY - 40, '#FF9A54', prsA, 6.2);
            drawForceArrow(fr, cx,       260, cx,       topY - 40, '#FF9A54', prsA, 6.8);
            drawForceArrow(fr, cx + 220, 260, cx + 220, topY - 40, '#FF9A54', prsA, 6.2);
          }

          const p1 = snappyWindow(f, Math.round(39.4 * FPS), Math.round(57.4 * FPS));
          const p2 = snappyWindow(f, Math.round(45.0 * FPS), Math.round(57.4 * FPS));
          const p3 = snappyWindow(f, Math.round(51.2 * FPS), Math.round(57.4 * FPS));

          drawBareLeader(fr, rX + 180, rY, 1465, 480, '① 真空袋抽微气泡 (<1%)', '1. Vacuum Pull (<1% Voids)', p1, { align: 'l', color: '#8CF0C4', size: isEN() ? 31 : 35 });
          drawBareLeader(fr, cx - 220, 290, 510, 265, '② 7 bar 氮气 + 180°C 交联', '2. 7 bar N2 + 180°C Cure', p2, { align: 'r', color: '#FFB068', size: isEN() ? 31 : 35 });
          drawFormulaPill(fr, W * 0.44, 114, '高压消泡铁律：空隙率 <1% 航空达标 · >2% 强度腰斩！', 'Autoclave Law: <1% Voids Aero-Spec · >2% Halves Strength!', p3, { color: '#8CF0C4', fill: '#0F221A' });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 各向异性劈裂翻车 -> 准各向同性铺层 + 超声C扫 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.2, 'fiber_snap', {});
          fr.sfx(70.8, 'hinge_slide', {});
          fr.sfx(77.4, 'confirm_chime', {});
          if (collecting) return;

          const isFixed = (t >= 70.4);
          drawLayerHUD(fr, 3, isFixed ? '准各向同性 + 超声 C 扫' : '翻车：顺向铺层一掰就劈！', isFixed ? 'Quasi-Isotropic + C-Scan' : 'Failure: Anisotropic Split!', isFixed ? '无损暗伤全检' : '0° 单向横向崩裂', isFixed ? 'Ultrasonic NDT' : '0° Shear Split', sk);

          if (need3D) {
            useThree = true;
            if (!isFixed) {
              setOrtho(4.1, [0.0, 6.2, 16.0], [0.0, 0.0, 0.0]);
              const sp = E.out3(seg(t, 63.8, 66.5)) * 0.45;
              PARTS.delam_half_a.visible = true; PARTS.delam_half_a.position.set(-sp, 0, 0);
              PARTS.delam_half_b.visible = true; PARTS.delam_half_b.position.set( sp, 0, 0);
            } else {
              const yaw = lerp(-0.35, 0.35, seg(t, 70.4, 84.0));
              setOrtho(4.5, [17 * Math.sin(yaw), 8.2, 17 * Math.cos(yaw)], [0.0, 0.35, 0.0]);
              PARTS.ply_0deg.visible = true;
              PARTS.ply_p45deg.visible = true;
              PARTS.honeycomb_core.visible = true;
              PARTS.ply_m45deg.visible = true;
              PARTS.ply_90deg.visible = true;
            }
          }

          if (!isFixed) {
            const pBad = snappyWindow(f, Math.round(64.0 * FPS), Math.round(70.1 * FPS));
            const [cx, cy] = projCQ(0.0, 0.1, 0.0);
            if (pBad.a > 0.01) {
              drawForceArrow(fr, cx - 80, cy, cx - 260, cy, '#FF5E4D', pBad.a, 6.5);
              drawForceArrow(fr, cx + 80, cy, cx + 260, cy, '#FF5E4D', pBad.a, 6.5);
              drawBareLeader(fr, cx, cy - 30, 520, 270, '全 0° 铺层横向无纤维，瞬间劈裂！', 'All-0° Plies Split Sideways!', pBad, { align: 'r', color: '#FF8470' });
              drawFormulaPill(fr, W * 0.43, 114, '只靠树脂扛横向拉力：强度不足顺丝方向的 1/20！', 'Resin Alone Sideways: Less Than 1/20th Axial Strength!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pOk = snappyWindow(f, Math.round(71.0 * FPS), Math.round(83.5 * FPS));
            const scanX = lerp(520, 1400, (t * 0.32) % 1.0);
            fr.line(scanX, 240, scanX, 760, { color: '#76F0D8', w: 3.5, a: 0.80 * pOk.a, glow: 12 });
            drawBareLeader(fr, scanX, 340, 1445, 290, '超声 C 扫透视抓内部脱层', 'Ultrasonic C-Scan Delam QA', pOk, { align: 'l', color: '#8CF0C4', size: isEN() ? 32 : 36 });
            drawFormulaPill(fr, W * 0.44, 114, '0° / ±45° / 90° 对称交错铺层 + 超声 C 扫 100% 全检', 'Symmetric 0°/±45°/90° Layup + 100% Ultrasonic C-Scan', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 112.0s): 电偶腐蚀穿孔 -> 玻纤绝缘层 + 钛螺栓 ==================== */
        scene(fr, t, 84.0, 112.0, (_lt, sk) => {
          fr.sfx(90.8, 'warn_impact', {});
          fr.sfx(98.2, 'hinge_slide', {});
          fr.sfx(105.0, 'confirm_chime', {});
          if (collecting) return;

          const isCure = (t >= 98.0);
          drawLayerHUD(fr, 4, isCure ? '玻纤隔离层 + 钛合金螺栓' : '禁忌：碳铝直连电偶腐蚀！', isCure ? 'Fiberglass Barrier + Ti Bolt' : 'Taboo: Galvanic Corrosion!', isCure ? '彻底切断腐蚀电池' : '铝件被碳当电池吃穿', isCure ? 'Zero Galvanic Circuit' : 'Aluminum Anode Rot', sk);

          if (need3D) {
            useThree = true;
            const yaw = lerp(-0.30, 0.28, seg(t, 84.0, 112.0));
            const ex = isCure ? E.io3(seg(t, 98.0, 100.5)) * 0.90 : 0.15;
            setOrtho(4.1, [16 * Math.sin(yaw), 6.2, 16 * Math.cos(yaw)], [0.0, 0.15, 0.0]);
            PARTS.joint_al_plate.visible = true;   PARTS.joint_al_plate.position.set(0, -0.35 * ex, 0);
            PARTS.joint_cf_plate.visible = true;   PARTS.joint_cf_plate.position.set(0,  0.40 * ex, 0);
            PARTS.joint_ti_bolt.visible = true;    PARTS.joint_ti_bolt.position.set(0,   0.85 * ex, 0);
            if (isCure) {
              PARTS.joint_gf_barrier.visible = true;
            }
          }

          if (!isCure) {
            const pBad = snappyWindow(f, Math.round(90.6 * FPS), Math.round(97.7 * FPS));
            const [jx, jy] = projCQ(0.0, -0.25, 0.0);
            if (pBad.a > 0.01) {
              fr.circle(jx, jy, 78 * pBad.s, { color: '#FF5A42', w: 4.5, a: pBad.a, glow: 14 });
              drawBareLeader(fr, jx + 50, jy, 1445, 515, '碳铝电位差 >1V 腐蚀穿孔！', 'Carbon-Al >1V Corrodes Al!', pBad, { align: 'l', color: '#FF8470', size: isEN() ? 33 : 36 });
              drawFormulaPill(fr, W * 0.43, 114, '导电碳纤维 + 7075 铝合金直连 = 剧烈电偶腐蚀！', 'Raw Carbon + 7075 Aluminum = Severe Galvanic Cell!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pOk = snappyWindow(f, Math.round(98.6 * FPS), Math.round(111.5 * FPS));
            const [gfX, gfY] = projCQ(-2.4, 0.08, 0.0);
            const [btX, btY] = projCQ(0.3, 1.45, 0.0);
            drawBareLeader(fr, gfX, gfY, 470, 510, '中间夹一层绝缘玻纤隔离布', 'Insulating Fiberglass Ply', pOk, { align: 'r', color: '#8CF0C4', size: isEN() ? 33 : 36 });
            drawBareLeader(fr, btX, btY, 1435, 275, '紧固件全换电化学匹配钛螺栓', 'Chemically Matched Ti Bolt', pOk, { align: 'l', color: '#FFE094', size: isEN() ? 33 : 36 });
            drawFormulaPill(fr, W * 0.44, 114, '玻纤绝缘隔离 + 钛螺栓 · 航空接头 30 年零腐蚀', 'Fiberglass Barrier + Ti Bolts · 30+ Yr Zero Corrosion', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (112.0 - 130.0s): 轻量化三巨头同屏对比 ==================== */
        scene(fr, t, 112.0, 130.0, (_lt, sk) => {
          fr.sfx(113.2, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(118.4, 'step_chime', { idx: 2, pan: 0.0 });
          fr.sfx(124.2, 'confirm_chime', { pan: 0.45 });
          if (collecting) return;

          drawLayerHUD(fr, 5, '轻量化三巨头对比', '3 Lightweight Kings', '同屏对比 · 比强度跃迁', 'Side-by-Side', sk);
          if (need3D) {
            useThree = true;
            const rot = lerp(-0.32, 0.32, seg(t, 112.0, 130.0));
            setOrtho(4.4, [0.0, 2.2, 18.0], [0.0, 0.0, 0.0]);
            PARTS.beam_al7075.visible = true;  PARTS.beam_al7075.position.set(-4.3, 0, 0); PARTS.beam_al7075.rotation.set(0, rot, 0);
            PARTS.beam_ti_tc4.visible = true;  PARTS.beam_ti_tc4.position.set( 0.0, 0, 0); PARTS.beam_ti_tc4.rotation.set(0, rot, 0);
            PARTS.beam_cf_t800.visible = true; PARTS.beam_cf_t800.position.set(4.3, 0, 0); PARTS.beam_cf_t800.rotation.set(0, rot, 0);
          }

          const items = [
            { cx: -4.3, trig: 113.2, cnT: '7075 航空铝', enT: '7075 Aluminum', cnS: '2.81 g/cm³ · 性价比高', enS: '2.81 g/cm³ · Value', cnB: '机身框肋 · 易机加', enB: 'Frames · Easy CNC', col: '#D0DCE8' },
            { cx:  0.0, trig: 118.4, cnT: 'TC4 钛合金', enT: 'TC4 Titanium', cnS: '4.43 g/cm³ · 耐热抗蚀', enS: '4.43 g/cm³ · Heat/Corr', cnB: '起落架 · 航发接头', enB: 'Landing Gear · Bolts', col: '#F0CE84' },
            { cx:  4.3, trig: 124.2, cnT: 'T800 碳纤维', enT: 'T800 Carbon Fiber', cnS: '1.55 g/cm³ · 比强度王', enS: '1.55 g/cm³ · Top Ratio', cnB: '大飞机机翼 · 超跑壳', enB: '787 Wings · F1 Tubs', col: '#8CF0C4' },
          ];
          items.forEach((it) => {
            const pop = snappyPop(f, Math.round(it.trig * FPS));
            const [sx] = projCQ(it.cx, 0, 0);
            fr.g({ at: [sx, 212], s: pop.s, a: pop.a }, () => {
              fr.text(L(it.cnT, it.enT), 0, 0, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: it.col, shadow: 0.9 });
              fr.text(L(it.cnS, it.enS), 0, 48, { font: 'mono', size: isEN() ? 27 : 30, color: '#D8CFC0', shadow: 0.8 });
            });
            fr.g({ at: [sx, 825], s: pop.s, a: pop.a }, () => {
              fr.text(L(it.cnB, it.enB), 0, 0, { font: 'sansm', size: isEN() ? 31 : 34, color: it.col, shadow: 0.85 });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (130.0 - 144.0s): 4 行硬账 + 3 条红线 ==================== */
        scene(fr, t, 130.0, 144.0, (_lt, sk) => {
          fr.sfx(130.4, 'step_chime', { idx: 0 });
          fr.sfx(131.1, 'step_chime', { idx: 1 });
          fr.sfx(131.8, 'step_chime', { idx: 2 });
          fr.sfx(132.5, 'step_chime', { idx: 3 });
          fr.sfx(137.2, 'caliper_ping', { pitch: 'E6', pan: -0.45 });
          fr.sfx(137.8, 'caliper_ping', { pitch: 'G6', pan: 0.0 });
          fr.sfx(138.4, 'caliper_ping', { pitch: 'A6', pan: 0.45 });
          if (collecting) return;

          const isTbl = (t < 137.15);
          drawLayerHUD(fr, 6, isTbl ? '轻量化硬账表' : '复材工程三红线', isTbl ? 'Material Matrix' : '3 Composite Rules', '', '', sk);

          if (isTbl) {
            const x0 = 100, x1 = 1820, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 380, 860, 1340, x1];
            const headers = isEN() ? ['Metric', '7075 Aluminum', 'TC4 Titanium', 'T800 Carbon (Hero)'] : ['硬核维度', '7075 航空铝', 'TC4 钛合金', 'T800 碳纤维 (主角)'];
            const rows = isEN() ? [
              ['Density',      '2.81 g/cm³',      '4.43 g/cm³',       '1.55 g/cm³ (Ultra-Light)'],
              ['Spec. Strength','1× Baseline',    '1.3× Strong',      '4.5× – 6× Champion'],
              ['Failure Mode', 'Bends / Yields',  'Tough Ductile',    'Brittle Delamination'],
              ['Cost & Tool',  'Low · Easy CNC',  'High · Hard Cut',  'Highest · Autoclave'],
            ] : [
              ['材料密度', '2.81 g/cm³',      '4.43 g/cm³',       '1.55 g/cm³ (极致轻量)'],
              ['比强度比', '1× 基准水平',     '1.3× 高强耐温',    '4.5× – 6× 断层冠军'],
              ['破坏方式', '先弯曲屈服预警',  '高韧抗疲劳冲击',   '无屈服预警 · 脆断分层'],
              ['成型造价', '低 · 易于机加工', '高 · 极难切削',    '最高 · 热压罐长周期'],
            ];
            const pBox = snappyWindow(f, Math.round(130.2 * FPS), Math.round(137.15 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#D4A85C', w: 2.4 });
              fr.rect(cols[3], y0 + 2, cols[4] - cols[3], hdrH + 4 * rowH - 4, { fill: '#2B2214', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#281E12', a: 0.88 });
              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 40, color: c === 3 ? '#8CF0C4' : '#FFE094' });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#786240', w: 1.5, a: 0.6 });
              }
              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((130.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#786240', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 4; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, { font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm', size: isEN() ? 31 : 35, color: c === 0 ? '#F2CA78' : (c === 3 ? '#9EF5CE' : '#F2EAE0') });
                  }
                });
              });
            });
          } else {
            const cards = [
              { cx: 350, trig: 137.20, cnT: '对称均衡铺层防翘曲', enT: 'Symmetric Plies Only', cnB: '不对称铺层出罐直接翘成麻花', enB: 'Asymmetric plies warp badly', cnG: '严格镜面对称 0°/±45°/90°', enG: 'Mirror-symmetric 0°/±45°/90°' },
              { cx: 960, trig: 137.75, cnT: '碳铝接头必隔玻纤', enT: 'Isolate Carbon & Alum', cnB: '直接贴合引发剧烈电偶腐蚀', enB: 'Direct contact corrodes Al', cnG: '夹玻纤绝缘布 + 钛合金螺栓', enG: 'Fiberglass barrier + Ti bolts' },
              { cx: 1570, trig: 138.30, cnT: '超声 C 扫全检抓脱层', enT: '100% Ultrasonic C-Scan', cnB: '肉眼看不见内部冲击分层暗伤', enB: 'Internal delam is invisible', cnG: '空隙 <1% + 超声相控阵全检', enG: '<1% voids + phased-array NDT' },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A140E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#D4A85C', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#222630', color: '#685B48', w: 1.6 });
                if (i === 0) {
                  fr.rect(-175, -102, 350, 56, { r: 8, fill: '#1E2A26', color: '#48B8A2', w: 2.2 });
                  fr.text('[0 / +45 / 90 / -45]s', 0, -74, { font: 'mono', size: 25, color: '#8CF0C4' });
                } else if (i === 1) {
                  fr.rect(-170, -102, 340, 56, { r: 8, fill: '#282216', color: '#FFD479', w: 2.2 });
                  fr.text('GFRP BARRIER + Ti BOLT', 0, -74, { font: 'mono', size: 24, color: '#FFE094' });
                } else {
                  fr.rect(-170, -102, 340, 56, { r: 8, fill: '#182630', color: '#68C4F0', w: 2.2 });
                  fr.text('VOIDS < 1.0% · C-SCAN', 0, -74, { font: 'mono', size: 24, color: '#86E8FF' });
                }
                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 31 : 34, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#786240', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#7CE6B8', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 31 : 35, align: 'l', color: '#9EF5CE' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (144.0 - 156.0s): 6 行实战速查总表 ==================== */
        scene(fr, t, 144.0, 156.0, (_lt, sk) => {
          fr.sfx(144.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(144.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '碳纤维速查表', 'Cheat Sheet', '', '', sk);
          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Core Essence',  '12k 7-um carbon filaments in epoxy: 1.55 g/cm³ & 5× steel tensile'],
            ['Ply Stacking',  'Symmetric 0° / ±45° / 90° + Nomex honeycomb = 8× bending stiffness'],
            ['Autoclave Cure','Vacuum bag + 7 bar nitrogen + 180°C crushes voids below 1%'],
            ['Silent Killer', 'Impacts cause hidden delamination—only ultrasonic C-scan catches it'],
            ['Metal Joints',  'Never bolt bare carbon to Al—insert fiberglass ply + titanium bolts'],
            ['When to Pick',  'Airliner wings, F1 monocoques, and extreme stiffness-to-weight parts'],
          ] : [
            ['核心本质', '12K 束 7 um 碳丝 + 环氧树脂，密度仅 1.55、抗拉强度超钢 5 倍'],
            ['铺层密码', '对称 0°/±45°/90° 交错扛全向载荷 + 蜂窝夹芯抗弯刚度暴涨 8 倍'],
            ['高压固化', '真空袋抽泡 + 热压罐 7 bar / 180°C，死锁空隙率 <1% 不腰斩'],
            ['隐蔽暗伤', '无金属屈服预警，撞击易内部脱层，全靠超声波 C 扫无损抓伤'],
            ['防电腐蚀', '严禁碳纤维直连 7075 铝，结合面必垫玻纤隔离布 + 钛合金螺栓'],
            ['选材边界', '追求极致轻量化与刚度选碳纤维；耐高温耐冲击交由钛合金'],
          ];
          const pBox = snappyPop(f, Math.round(144.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（航空碳纤维复材速查表）', 'Remember This — Carbon Fiber Composite Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#7A6440', w: 1.6, a: 0.65 });
            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((144.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#7A6440', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#F2CA78' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 31 : 35, align: 'l', color: '#F8F2E8' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#7CE6B8', rp.a);
              });
            });
          });
        }, 0.35, 0.50);

        if (need3D) {
          if (useThree) renderer.render(threeScene, orthoCam);
          LAST_3D_T = t; LAST_USE_THREE = useThree;
        }

        fr.look.under = (!collecting) ? ((out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(26, 20, 14, 0.35)');
          bgG.addColorStop(0.42, 'rgba(54, 40, 26, 0.56)');
          bgG.addColorStop(0.54, 'rgba(78, 58, 36, 0.68)');
          bgG.addColorStop(0.76, 'rgba(48, 35, 22, 0.52)');
          bgG.addColorStop(1.00, 'rgba(18, 13, 9, 0.45)');
          out.fillStyle = bgG; out.fillRect(0, 0, W, H);
          const halo = out.createRadialGradient(W * 0.5, H * 0.47, 40, W * 0.5, H * 0.47, 760);
          halo.addColorStop(0.0, `rgba(218, 172, 102, ${0.24 * dip})`);
          halo.addColorStop(0.55, `rgba(155, 114, 62, ${0.12 * dip})`);
          halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
          out.fillStyle = halo; out.fillRect(0, 0, W, H);
          if (useThree) {
            out.imageSmoothingEnabled = true; out.imageSmoothingQuality = 'high';
            out.drawImage(renderer.domElement, 0, 0, W, H);
          }
        }) : null;

        if (!collecting) {
          const bx = fr.x;
          const sg = bx.createLinearGradient(0, 860, 0, 1080);
          sg.addColorStop(0, 'rgba(14, 10, 6, 0)');
          sg.addColorStop(0.42, 'rgba(12, 9, 6, 0.52)');
          sg.addColorStop(1, 'rgba(10, 7, 4, 0.78)');
          bx.fillStyle = sg; bx.fillRect(0, 860, W, 220);
          drawBilingualSub(fr, t);
        }
      },
    });
  });
})();
