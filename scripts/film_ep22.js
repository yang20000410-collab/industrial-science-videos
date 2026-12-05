/* -*- coding: utf-8 -*-
 * EP22 《谐波减速器：三个零件，凭什么扛起人形机器人关节？ / Harmonic Drive: How 3 Parts Power Humanoid Robot Joints?》
 * Ultra-HD Bilingual Single-Pass PBR Master (Scheme A: 1080p60 L4 GPU WebGL2 -> 4K60 BT.709 Final Master)
 * - 100% CadQuery 2.8 B-Rep 18-part .glb assembly + toCreasedNormals(30°) + EdgesGeometry(28°)
 * - Benchmark-calibrated bright warm-amber studio lighting (exposure=1.48) + RoomEnvironment PBR reflections
 * - All 6 Constitution Hard Gates: zero watermarks, 11-frame snappyPop, 390px mobile legibility, dynamic label clamping
 */
(function () {
  'use strict';
  const { W, H, clamp, lerp, seg, smooth, ss, E, fade, hash, rgba, film, scene } = VK;
  const { dips } = VKit;

  const DUR = 156.0;
  const FPS = 60;

  /* ==================== 0. 双语单渲引擎状态 (CN / EN) ==================== */
  let CUR_LANG = 'cn';
  let LAST_3D_T = -1;
  let LAST_USE_THREE = false;
  window.setLang = (l) => { CUR_LANG = (l === 'en') ? 'en' : 'cn'; };
  const isEN = () => CUR_LANG === 'en';
  const L = (cn, en) => (CUR_LANG === 'en' ? en : cn);

  /* ==================== 1. 宪法 5.4 · 11 帧零延迟秒弹引擎 ==================== */
  function snappyPop(frame, trigF, durF) {
    const df = durF || 11;
    if (frame < trigF) return { a: 0, s: 0.84, p: 0 };
    const u = clamp((frame - trigF) / df, 0, 1);
    const a = clamp((frame - trigF) / 5, 0, 1);
    const s = u < 0.64
      ? lerp(0.84, 1.03, E.out3(u / 0.64))
      : lerp(1.03, 1.00, E.io3((u - 0.64) / 0.36));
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

  /* ==================== 2. Ultra-HD 标杆级明亮影棚 PBR + RoomEnvironment ==================== */
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1.35);
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.48;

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

  const ambLight = new THREE.AmbientLight(0xFFF6E8, 0.92);
  const keyLight = new THREE.DirectionalLight(0xFFF2DC, 2.25);
  keyLight.position.set(9.0, 15.0, 12.0);
  const fillLight = new THREE.DirectionalLight(0xC2D8F2, 1.24);
  fillLight.position.set(-11.0, 5.0, 11.0);
  const rimLight = new THREE.DirectionalLight(0xFFD27D, 1.58);
  rimLight.position.set(2.0, 10.0, -12.0);
  threeScene.add(ambLight, keyLight, fillLight, rimLight);

  // CadQuery (Z up, Y back) -> Three.js (Y up, Z front)
  const cadRoot = new THREE.Group();
  cadRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cadRoot);

  // 语义化工业金属材质库（高辨识度语义色板，防灰钢反光糊成一团！）
  const MATS = {
    rigidSteel:   new THREE.MeshPhysicalMaterial({ color: 0x6A7A92, roughness: 0.34, metalness: 0.72, clearcoat: 0.24 }), // 刚轮：冷钢蓝灰
    flexEmerald:  new THREE.MeshPhysicalMaterial({ color: 0x3EB89A, roughness: 0.28, metalness: 0.56, clearcoat: 0.35 }), // 柔轮：翡翠薄壁钢
    waveGold:     new THREE.MeshPhysicalMaterial({ color: 0xF0BA58, roughness: 0.22, metalness: 0.84, clearcoat: 0.32 }), // 波发生器：暖金合金钢
    chromeBall:   new THREE.MeshPhysicalMaterial({ color: 0xE6EEF6, roughness: 0.12, metalness: 0.94, clearcoat: 0.35 }), // 轴承滚珠：镜面轴承钢
    shaftSteel:   new THREE.MeshPhysicalMaterial({ color: 0xC6D2DE, roughness: 0.22, metalness: 0.86, clearcoat: 0.24 }), // 电机输入轴
    outputCopper: new THREE.MeshPhysicalMaterial({ color: 0xD2864E, roughness: 0.30, metalness: 0.68, clearcoat: 0.28 }), // 关节输出法兰：暖铜棕
    spurBadA:     new THREE.MeshPhysicalMaterial({ color: 0xB86A54, roughness: 0.36, metalness: 0.62, clearcoat: 0.22 }), // 普通直齿轮 A
    spurBadB:     new THREE.MeshPhysicalMaterial({ color: 0x7A8494, roughness: 0.38, metalness: 0.64, clearcoat: 0.22 }), // 普通直齿轮 B
    cupBadRed:    new THREE.MeshPhysicalMaterial({ color: 0xE26A58, roughness: 0.34, metalness: 0.52, clearcoat: 0.25 }), // 尖角应力反例杯
    cupGoodTeal:  new THREE.MeshPhysicalMaterial({ color: 0x42BE9E, roughness: 0.28, metalness: 0.58, clearcoat: 0.34 }), // 大圆角 S 齿正解杯
    rvSteel:      new THREE.MeshPhysicalMaterial({ color: 0x8C7E70, roughness: 0.36, metalness: 0.70, clearcoat: 0.24 }), // RV 摆线重载钢
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xF0D28C, transparent: true, opacity: 0.48 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x12100E, transparent: true, opacity: 0.80 });

  const PART_MAT_MAP = {
    hd_circular_spline:   MATS.rigidSteel,
    hd_cs_ring_ortho:     MATS.rigidSteel,
    hd_flexspline_cup:    MATS.flexEmerald,
    hd_flexspline_ellip:  MATS.flexEmerald,
    hd_wave_cam:          MATS.waveGold,
    hd_wave_balls:        MATS.chromeBall,
    hd_input_shaft:       MATS.shaftSteel,
    hd_output_flange:     MATS.outputCopper,
    spur_gear_a:          MATS.spurBadA,
    spur_gear_b:          MATS.spurBadB,
    cup_sharp_bad:        MATS.cupBadRed,
    cup_fillet_good:      MATS.cupGoodTeal,
    king_planetary_ring:  MATS.rigidSteel,
    king_planetary_gears: MATS.outputCopper,
    king_harmonic_ring:   MATS.rigidSteel,
    king_harmonic_core:   MATS.flexEmerald,
    king_rv_housing:      MATS.rvSteel,
    king_rv_disc:         MATS.waveGold,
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

  /* ==================== 3. 宪法第五章 · 移动端大字号 + 双语防越界绘图工具 ==================== */
  function measureW(fr, txt, font, size) {
    return fr.measure(txt, { font, size });
  }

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
    x.stroke();
    x.restore();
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
    x.stroke();
    x.restore();
  }

  function drawLayerHUD(fr, layerIdx, cnSub, enSub, cnNote, enNote, a) {
    if (a <= 0.01) return;
    const sub = L(cnSub, enSub);
    const note = L(cnNote || '', enNote || '');
    const rx = 1860, topY = 58;
    const dotR = 5.5, gap = 18;
    const labelStr = L(`第${layerIdx}层`, `STAGE ${layerIdx}`);
    const lw = measureW(fr, labelStr, isEN() ? 'mono' : 'serif', 30);
    const dotsRight = rx - lw - 18;
    fr.g({ a }, () => {
      for (let i = 0; i < 7; i++) {
        const dx = dotsRight - (6 - i) * gap;
        const active = (i + 1 === layerIdx);
        const passed = (i + 1 < layerIdx);
        fr.circle(dx, topY, active ? dotR + 1.4 : dotR, {
          fill: active ? '#FFD479' : (passed ? '#B89452' : '#52493D'),
          a: active ? 1 : (passed ? 0.82 : 0.42),
        });
      }
      fr.text(labelStr, rx, topY, { font: isEN() ? 'mono' : 'serif', size: 30, align: 'r', color: '#F3D289', shadow: 0.7 });
      if (sub) fr.text(sub, rx, topY + 38, { font: 'sansm', size: isEN() ? 26 : 28, align: 'r', color: '#D4C8B4', shadow: 0.65 });
      if (note) fr.text(note, rx, topY + 72, { font: 'sansm', size: 26, align: 'r', color: '#9E9382', shadow: 0.6 });
    });
  }

  function drawBareLeader(fr, tx, ty, lx, ly, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const col = o.color || '#FFD479';
    const font = o.font || (isEN() ? 'sansm' : 'serif');
    const size = o.size || (isEN() ? 35 : 40);
    const align = o.align || (lx >= tx ? 'l' : 'r');
    const tw = measureW(fr, text, font, size);

    let safeLx = lx;
    if (align === 'l') safeLx = Math.min(lx, W - 36 - tw);
    else if (align === 'r') safeLx = Math.max(lx, 36 + tw);
    else safeLx = clamp(lx, 36 + tw * 0.5, W - 36 - tw * 0.5);

    const endX = lerp(tx, safeLx, pop.p);
    const endY = lerp(ty, ly, pop.p);

    fr.g({ a: pop.a }, () => {
      fr.circle(tx, ty, 6.5, { fill: col });
      fr.circle(tx, ty, 11.5, { color: col, w: 1.8, a: 0.45 });
      fr.line(tx, ty, endX, endY, { color: col, w: 2.6 });
      const textX = align === 'l' ? safeLx + 12 : (align === 'r' ? safeLx - 12 : safeLx);
      fr.g({ at: [textX, ly], s: pop.s }, () => {
        fr.text(text, 0, 0, { font, size, align, color: col, shadow: 0.90, shadowY: 3 });
      });
    });
  }

  function drawFormulaPill(fr, cx, cy, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const font = o.font || (isEN() ? 'sansm' : 'serif');
    const size = o.size || (isEN() ? 35 : 42);
    const tw = measureW(fr, text, font, size);
    const pw = Math.max(o.minW || 210, tw + 68);
    const ph = o.h || 76;
    const safeCx = clamp(cx, pw * 0.5 + 28, W - pw * 0.5 - 28);
    const col = o.color || '#FFD479';
    const fillCol = o.fill || '#1B140C';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.5, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  function drawArcArrow(fr, cx, cy, r, a0, a1, col, a, w) {
    if (a <= 0.01) return;
    const x = fr.x;
    const ccw = a1 < a0;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.fillStyle = col;
    x.lineWidth = w || 5.0; x.lineCap = 'round';
    x.beginPath();
    x.arc(cx, cy, r, a0, a1, ccw);
    x.stroke();
    // Arrowhead tangent at a1
    const tx = cx + r * Math.cos(a1);
    const ty = cy + r * Math.sin(a1);
    const tang = a1 + (ccw ? -Math.PI / 2 : Math.PI / 2);
    const head = 20;
    x.beginPath();
    x.moveTo(tx, ty);
    x.lineTo(tx - head * Math.cos(tang - 0.45), ty - head * Math.sin(tang - 0.45));
    x.lineTo(tx - head * Math.cos(tang + 0.45), ty - head * Math.sin(tang + 0.45));
    x.closePath();
    x.fill();
    x.restore();
  }

  /* ==================== 4. 双语单行大字幕引擎（自动防溢出 + 金词染色） ==================== */
  const SUBTITLES = [
    [0.3,  3.1, '为什么普通齿轮装上机械臂，一停就抖？', '一停就抖', 'Why do spur-gear robot arms jitter on stop?', 'jitter on stop'],
    [3.2,  6.2, '因为直齿轮必留齿隙，来回空程来回晃', '必留齿隙', 'Spur gears need clearance—creating backlash', 'creating backlash'],
    [6.4,  9.5, '而人形机器人关节里，只靠三个核心零件', '三个核心零件', 'Yet humanoid joints use just three core parts', 'three core parts'],
    [9.6, 12.2, '巴掌大就能减速 100 倍，而且几乎零背隙', '几乎零背隙', 'Palm-sized, 100:1 ratio, virtually zero backlash', 'zero backlash'],
    [12.3,15.0, '今天拆透机器人关节心脏：谐波减速器', '谐波减速器', 'Inside the robot joint heart: Harmonic Drive', 'Harmonic Drive'],

    [15.6,19.4, '拧开外壳你会惊呆：全机居然没有齿轮箱', '没有齿轮箱', 'Open it up: no multi-stage gearbox inside', 'no multi-stage gearbox'],
    [19.6,23.6, '最外圈是不动的刚轮，内壁刻着 102 个齿', '102 个齿', 'Outer Circular Spline: fixed ring, 102 teeth', '102 teeth'],
    [23.8,28.4, '中间是 0.5 mm 极薄钢杯柔轮，只少 2 个齿', '只少 2 个齿', 'Middle Flexspline: 0.5 mm steel cup, 100 teeth', '100 teeth'],
    [28.6,33.6, '核心塞进一颗椭圆波发生器，把圆杯撑成椭圆', '撑成椭圆', 'Center elliptical Wave Generator flexes the cup', 'flexes the cup'],

    [34.6,38.8, '正前方看透灵魂原理：椭圆撑出上下双啮合', '上下双啮合', 'Front cutaway: ellipse engages top & bottom', 'top & bottom'],
    [39.0,43.8, '长轴处严丝合缝咬死，短轴处完全脱开留缝', '长轴处严丝合缝', 'Major axis locks tight; minor axis clears free', 'Major axis locks'],
    [44.0,49.4, '椭圆顺时针转一整圈，柔轮因为少 2 齿', '少 2 齿', 'One full 360° clockwise cam spin shifts the cup', '360° clockwise'],
    [49.6,54.2, '被迫反向倒退整整 2 齿，完成 50 比 1 减速', '反向倒退整整 2 齿', 'backward by exactly 2 teeth—a 50:1 reduction!', 'exactly 2 teeth'],
    [54.4,57.8, '换成 200 对 202 齿，单级就是 100 比 1！', '100 比 1', 'With 200 vs 202 teeth: 100:1 in a single stage!', '100:1'],

    [58.6,63.4, '凭什么它巴掌大，扭矩却比直齿轮大几倍？', '扭矩却比直齿轮大几倍', 'How does one tiny cup beat giant spur gears?', 'beat giant spur gears'],
    [63.6,69.6, '普通直齿轮永远只靠 1 到 2 个齿硬扛载荷', '1 到 2 个齿', 'Spur gears put all load on just 1–2 teeth', '1–2 teeth'],
    [70.2,76.0, '谐波减速器上下对称，同时咬合超过 30% 齿数', '超过 30% 齿数', 'Harmonic drives mesh over 30% of teeth at once', 'over 30% of teeth'],
    [76.2,83.4, '弹性柔轮自带径向预压，把背隙死死压到 1 弧分内', '压到 1 弧分内', 'Elastic preload crushes backlash under 1 arcmin', 'under 1 arcmin'],

    [84.6,90.4, '但它有个致命死穴：柔轮每秒反复弯折 100 次', '反复弯折 100 次', 'The hidden enemy: 100 flex cycles every second', '100 flex cycles'],
    [90.6,97.4, '杯底若留尖直角，应力集中很快疲劳断杯！', '疲劳断杯', 'Sharp cup roots concentrate stress and fatigue-crack!', 'fatigue-crack'],
    [98.2,104.8, '解药是真空冶炼弹簧钢 + 杯底大圆角应力释放', '杯底大圆角', 'Cure: ultra-clean alloy steel + large stress fillet', 'large stress fillet'],
    [105.0,111.6, '配合 IH 双圆弧 S 齿形，寿命冲破一万小时', '双圆弧 S 齿形', 'Paired with double-arc S-teeth: 10,000+ hour life', '10,000+ hour life'],

    [112.6,118.2, '工业机器人三大减速器，到底怎么分工？', '三大减速器', 'How do the three robot reducer kings divide work?', 'three robot reducer kings'],
    [118.4,124.2, '行星便宜跑得快，谐波极轻零背隙专攻灵巧臂', '专攻灵巧臂', 'Planetary: fast · Harmonic: light, zero-backlash arms', 'zero-backlash arms'],
    [124.4,129.8, '重型工业机械臂底座大腰，还得靠 RV 摆线扛冲击', 'RV 摆线扛冲击', 'Heavy industrial robot waists rely on rugged RV drives', 'rugged RV drives'],

    [130.6,137.0, '四行硬账一眼分清：精度、速比、刚性与成本', '四行硬账', 'Four metrics decide: backlash, ratio, torque, cost', 'Four metrics decide'],
    [137.4,143.6, '用好谐波三条铁律：防冲击、控同轴、加专用脂', '三条铁律', 'Three rules: no shock, <0.02 mm alignment, EP grease', 'Three rules'],

    [144.4,149.8, '把这六条谐波减速器选型硬核铁律装进口袋', '六条谐波减速器', 'Keep these six Harmonic Drive engineering rules', 'six Harmonic Drive'],
    [150.0,155.8, '截图留着', '截图留着', 'Screenshot This', 'Screenshot This'],
  ];

  function drawBilingualSub(fr, t) {
    for (let i = 0; i < SUBTITLES.length; i++) {
      const [a, b, cnS, cnG, enS, enG] = SUBTITLES[i];
      if (t < a || t > b) continue;
      const al = fade(t, a, b, 0.14, 0.14);
      if (al <= 0.01) return;
      const str = isEN() ? enS : cnS;
      const gold = isEN() ? enG : cnG;
      const font = 'serif';
      let size = isEN() ? 64 : 88;

      let tw = measureW(fr, str, font, size);
      if (tw > 1760) {
        size = Math.max(50, Math.floor(size * 1760 / tw));
        tw = measureW(fr, str, font, size);
      }

      const cy = 964;
      const xStart = W * 0.5 - tw * 0.5;
      const gIdx = gold ? str.indexOf(gold) : -1;
      const x = fr.x;

      fr.g({ a: al }, () => {
        x.save();
        fr._font({ font, size });
        x.textAlign = 'left';
        x.textBaseline = 'middle';

        const drawSeg = (txt, sx, col) => {
          if (!txt) return;
          x.fillStyle = 'rgba(0,0,0,0.78)';
          x.fillText(txt, sx, cy + 4);
          x.fillStyle = 'rgba(0,0,0,0.46)';
          x.fillText(txt, sx + 2, cy + 5.5);
          x.fillStyle = col;
          x.fillText(txt, sx, cy);
        };

        if (gIdx < 0) {
          drawSeg(str, xStart, '#F7F1E6');
        } else {
          const s1 = str.slice(0, gIdx);
          const s2 = str.slice(gIdx, gIdx + gold.length);
          const s3 = str.slice(gIdx + gold.length);
          const w1 = x.measureText(s1).width;
          const w2 = x.measureText(s2).width;
          drawSeg(s1, xStart, '#F7F1E6');
          drawSeg(s2, xStart + w1, '#FFD479');
          drawSeg(s3, xStart + w1 + w2, '#F7F1E6');
        }
        x.restore();
      });
      return;
    }
  }

  /* ==================== 5. 加载全部 18 个 CadQuery B-Rep .glb 后启动影片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.025,
      meta: { episode: 'ep22_harmonic_drive', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
      draw(fr, t) {
        const f = fr.frame;
        const collecting = !!fr.collecting;
        const dip = dips(t, [15.0, 34.0, 58.0, 84.0, 112.0, 130.0, 144.0], 0.42);
        const need3D = (!collecting && t !== LAST_3D_T);
        let useThree = (!collecting && t === LAST_3D_T) ? LAST_USE_THREE : false;
        if (need3D) {
          hideAllParts();
          keyLight.intensity = 2.25;
          ambLight.intensity = 0.92;
        }

        /* ==================== 开场钩子 (0.0 - 15.0s): 分拍居中 (坑 26) ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.6, 'backlash_rattle', { dur: 3.4 });
          fr.sfx(3.2, 'warn_impact', {});
          fr.sfx(6.6, 'hinge_slide', {});
          fr.sfx(7.4, 'confirm_chime', {});
          fr.sfx(12.2, 'chord', { gain: 0.92 });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              // 前半拍：普通直齿轮单独居中，演示齿隙来回抖动！
              useThree = true;
              const jiggle = Math.sin(t * 16.0) * 0.14 * (t > 2.2 ? 1.0 : 0.4);
              setOrtho(3.6, [0.0, 12.0, 12.0], [0.0, 0.1, 0.0]);
              PARTS.spur_gear_a.visible = true;
              PARTS.spur_gear_b.visible = true;
              PARTS.spur_gear_a.position.set(-1.96, 0, 0);
              PARTS.spur_gear_b.position.set(1.96, 0, 0);
              PARTS.spur_gear_a.rotation.set(0, 0, t * 0.65);
              PARTS.spur_gear_b.rotation.set(0, 0, -t * 0.65 * (14 / 22) + jiggle);
            } else if (t < 12.2) {
              // 后半拍：普通齿轮完全隐藏，3 件谐波减速器母体总成居中展开亮相！
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const ex = E.io3(seg(t, 6.8, 10.6));
              const yaw = lerp(-0.35, 0.35, E.io3(p));
              setOrtho(lerp(5.2, 6.1, ex), [18 * Math.sin(yaw), 10.5, 18 * Math.cos(yaw)], [0.0, 0.1, 0.0]);
              PARTS.hd_output_flange.visible = true; PARTS.hd_output_flange.position.set(0, 0, -1.2 * ex);
              PARTS.hd_flexspline_cup.visible = true; PARTS.hd_flexspline_cup.position.set(0, 0, -0.35 * ex);
              PARTS.hd_circular_spline.visible = true; PARTS.hd_circular_spline.position.set(0, 0, 0.15 * ex);
              PARTS.hd_wave_balls.visible = true; PARTS.hd_wave_balls.position.set(0, 0, 1.05 * ex);
              PARTS.hd_wave_cam.visible = true; PARTS.hd_wave_cam.position.set(0, 0, 1.55 * ex);
              PARTS.hd_input_shaft.visible = true; PARTS.hd_input_shaft.position.set(0, 0, 2.05 * ex);
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(3.0 * FPS), Math.round(6.1 * FPS));
            const [mx, my] = projCQ(-0.35, 0.0, 0.35);
            if (pBad.a > 0.01) {
              fr.circle(mx, my, 92 * pBad.s, { color: '#FF5E4D', w: 4.2, a: pBad.a, glow: 14 });
              drawFormulaPill(fr, W * 0.5, 148, '普通齿轮必留齿隙：停机 ±0.5° 来回晃', 'Spur Gear Backlash: ±0.5° Jitter on Stop', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(7.4 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 132, '仅 3 个核心零件：单级 100:1 · 几乎零背隙', 'Only 3 Parts: 100:1 Ratio · Zero Backlash', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('谐波减速器', 'HARMONIC DRIVE'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 124 : 154, track: isEN() ? 8 : 16, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 320, 548, W * 0.5 + 320, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('3 件极简 · 2 齿差减速 · 30% 多齿咬合 · S 齿防疲劳', '3 Parts · 2-Tooth Shift · 30% Tooth Mesh · S-Profile'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 35 : 40, track: 3, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 拆解三大核心零件 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(19.6, 'witness_tick', { pan: -0.35 });
          fr.sfx(23.8, 'witness_tick', { pan: 0.35 });
          fr.sfx(28.6, 'witness_tick', { pan: -0.35 });
          fr.sfx(30.4, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 1, '三大核心件拆解', '3-Part Anatomy', '放大示意 · 轴向爆炸', 'Enlarged · Exploded', sk);

          const ex = E.io3(seg(t, 15.8, 18.8)) * (1 - 0.50 * E.io3(seg(t, 31.2, 33.6)));
          const yaw = lerp(0.50, 0.16, seg(t, 15.0, 34.0));
          if (need3D) {
            useThree = true;
            setOrtho(6.4, [18 * Math.sin(yaw), 11.2, 18 * Math.cos(yaw)], [0.0, 0.35, 0.0]);
            PARTS.hd_output_flange.visible = true;   PARTS.hd_output_flange.position.set(0, 0, -1.45 * ex);
            PARTS.hd_flexspline_cup.visible = true;  PARTS.hd_flexspline_cup.position.set(0, 0, -0.45 * ex);
            PARTS.hd_circular_spline.visible = true; PARTS.hd_circular_spline.position.set(0, 0, 0.10 * ex);
            PARTS.hd_wave_balls.visible = true;      PARTS.hd_wave_balls.position.set(0, 0, 1.15 * ex);
            PARTS.hd_wave_cam.visible = true;        PARTS.hd_wave_cam.position.set(0, 0, 1.75 * ex);
            PARTS.hd_input_shaft.visible = true;     PARTS.hd_input_shaft.position.set(0, 0, 2.30 * ex);
          }

          const p1 = snappyWindow(f, Math.round(19.6 * FPS), Math.round(33.2 * FPS));
          const p2 = snappyWindow(f, Math.round(23.8 * FPS), Math.round(33.2 * FPS));
          const p3 = snappyWindow(f, Math.round(28.6 * FPS), Math.round(33.2 * FPS));
          const p4 = snappyWindow(f, Math.round(30.4 * FPS), Math.round(33.2 * FPS));

          const [csx, csy] = projCQ(-3.8, 0, 0.25 + 0.10 * ex);
          const [fsx, fsy] = projCQ(2.9, 0, -0.45 - 0.45 * ex);
          const [wgx, wgy] = projCQ(-2.1, 0, 0.10 + 1.75 * ex);
          const [blx, bly] = projCQ(2.3, 0, 0.0 + 1.15 * ex);

          drawBareLeader(fr, wgx, wgy, 370, 240, '1. 椭圆波发生器 (输入)', '1. Wave Generator (Input)', p3, { align: 'r', color: '#FFD479' });
          drawBareLeader(fr, blx, bly, 1525, 295, '薄壁柔性滚珠轴承', 'Thin Flex Bearing', p3, { align: 'l', color: '#E8EEF5' });
          drawBareLeader(fr, csx, csy, 370, 495, '2. 外圈刚轮 (固定 · 102齿)', '2. Circular Spline (102T)', p1, { align: 'r', color: '#A8C4E0' });
          drawBareLeader(fr, fsx, fsy, 1525, 620, '3. 柔轮薄壁钢杯 (100齿)', '3. Flexspline Cup (100T)', p2, { align: 'l', color: '#8CF0C4' });
          drawFormulaPill(fr, W * 0.5, 108, '柔轮永远比刚轮少 2 个齿（100 vs 102）', 'Flexspline Always Has 2 Fewer Teeth (100 vs 102)', p4);
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 正前方透视 — 椭圆双点啮合 + 2齿差实时跳数 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'witness_tick', {});
          fr.sfx(39.0, 'caliper_ping', { pitch: 'E6' });
          fr.sfx(44.2, 'harmonic_hum', { dur: 6.2 });
          fr.sfx(50.2, 'confirm_chime', {});
          fr.sfx(54.4, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 2, '椭圆变形与 2 齿差', 'Elliptical 2-Tooth Shift', '纯正交前视 · 慢动作', 'Pure Front Ortho', sk);

          // 34-44s 静态认长短轴；44-56s 椭圆波发生器顺时针匀速转 1 整圈（360°），实时看板倒退 2.0 齿！
          const spinU = E.io3(seg(t, 44.0, 54.0));
          const camAng = -spinU * Math.PI * 2.0; // 顺时针旋转一整圈！

          if (need3D) {
            useThree = true;
            // 柔和侧顶光避免纯正交平顶过曝发白，完整呈现冷钢刚轮 + 翡翠柔轮 + 暖金椭圆凸轮金属质感！
            keyLight.intensity = 1.28;
            ambLight.intensity = 0.72;
            setOrtho(5.05, [0.0, 22.0, 2.8], [0.0, 0.0, 0.0]);
            PARTS.hd_cs_ring_ortho.visible = true;
            PARTS.hd_flexspline_ellip.visible = true;
            PARTS.hd_wave_balls.visible = true;
            PARTS.hd_wave_cam.visible = true;
            PARTS.hd_flexspline_ellip.rotation.set(0, 0, camAng);
            PARTS.hd_wave_balls.rotation.set(0, 0, camAng);
            PARTS.hd_wave_cam.rotation.set(0, 0, camAng);
          }

          const [cx, cy] = projCQ(0, 0, 0);
          const [topX, topY] = projCQ(0, 3.16, 0);
          const [botX, botY] = projCQ(0, -3.16, 0);
          const [rgtX, rgtY] = projCQ(2.96, 0, 0);

          // 34-44s：标注长轴双啮合区 vs 短轴脱开区
          if (t < 44.2) {
            const pAxis = snappyWindow(f, Math.round(36.0 * FPS), Math.round(44.0 * FPS));
            if (pAxis.a > 0.01) {
              fr.circle(topX, topY, 56 * pAxis.s, { color: '#7CE6B8', w: 4.0, a: pAxis.a, glow: 12 });
              fr.circle(botX, botY, 56 * pAxis.s, { color: '#7CE6B8', w: 4.0, a: pAxis.a, glow: 12 });
              fr.circle(rgtX, rgtY, 46 * pAxis.s, { color: '#FFD479', w: 3.4, a: pAxis.a });
              drawBareLeader(fr, topX + 32, topY, 1370, 235, '长轴上下：严丝合缝啮合', 'Major Axis: Full Mesh', pAxis, { align: 'l', color: '#8CF0C4' });
              drawBareLeader(fr, rgtX + 26, rgtY, 1370, 520, '短轴左右：完全脱开留缝', 'Minor Axis: Clear Gap', pAxis, { align: 'l', color: '#FFD479' });
              drawBareLeader(fr, botX + 32, botY, 1370, 760, '对称双点同时传力', 'Symmetric Dual-Lobe Mesh', pAxis, { align: 'l', color: '#8CF0C4' });
            }
          } else {
            // 44-58s：旋转方向箭头 + 左侧动态跳数看板（输入 360° -> 柔轮反退 2.0 齿！）
            const pSpin = snappyWindow(f, Math.round(44.2 * FPS), Math.round(57.6 * FPS));
            if (pSpin.a > 0.01) {
              drawArcArrow(fr, cx, cy, 175, -Math.PI * 0.72, -Math.PI * 0.28, '#FFD479', pSpin.a, 5.2);
              drawArcArrow(fr, cx, cy, 385, -Math.PI * 0.25, -Math.PI * 0.48, '#8CF0C4', pSpin.a, 5.2);

              // 左侧实时机械跳数看板（绝不遮挡居中减速器！）
              const bx = 76, by = 225, bw = 445, bh = 315;
              const degIn = (spinU * 360.0).toFixed(0);
              const shiftTeeth = (spinU * 2.0).toFixed(2);
              const degOut = (spinU * 7.2).toFixed(1);
              fr.g({ a: pSpin.a }, () => {
                fr.rect(bx, by, bw, bh, { r: 20, fill: '#1A140E', a: 0.90 });
                fr.rect(bx, by, bw, bh, { r: 20, color: '#D4A85C', w: 2.2 });
                fr.text(L('实时传动跳数看板', 'LIVE KINEMATICS'), bx + 28, by + 44, { font: isEN() ? 'mono' : 'serif', size: 30, align: 'l', color: '#FFE094' });
                fr.line(bx + 24, by + 76, bx + bw - 24, by + 76, { color: '#786240', w: 1.5, a: 0.7 });
                fr.text(L(`波发生器输入: +${degIn}°`, `Input Cam: +${degIn}°`), bx + 28, by + 126, { font: 'mono', size: 31, align: 'l', color: '#FFD479' });
                fr.text(L(`柔轮反向错位: -${shiftTeeth} 齿`, `Cup Shift: -${shiftTeeth} teeth`), bx + 28, by + 186, { font: 'mono', size: 31, align: 'l', color: '#8CF0C4' });
                fr.text(L(`输出仅转: -${degOut}°`, `Output Turn: -${degOut}°`), bx + 28, by + 246, { font: 'mono', size: 31, align: 'l', color: '#F6EEE0' });
              });

              // 右侧减速比公式金框胶囊（50.2s 弹出！）
              const pForm = snappyWindow(f, Math.round(50.2 * FPS), Math.round(57.6 * FPS));
              drawFormulaPill(fr, 1625, 480, '速比 i = 100 / 2 = 50:1', 'Ratio = 100 / 2 = 50:1', pForm, { color: '#8CF0C4', fill: '#0F221A', minW: 420 });
            }
          }
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 1-2 齿单挑 vs 30% 多齿同步咬合 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(59.5, 'backlash_rattle', { dur: 3.0 });
          fr.sfx(64.0, 'warn_impact', {});
          fr.sfx(70.2, 'hinge_slide', {});
          fr.sfx(72.0, 'harmonic_hum', { dur: 3.6 });
          fr.sfx(76.4, 'confirm_chime', {});
          if (collecting) return;

          const isHD = (t >= 70.0);
          drawLayerHUD(
            fr, 3,
            isHD ? '30% 多齿同步咬合' : '普通齿轮 1–2 齿硬扛',
            isHD ? '30% Multi-Tooth Mesh' : 'Spur 1–2 Tooth Load',
            '放大对比 · 扭矩真相',
            'Enlarged · Torque',
            sk
          );

          if (need3D) {
            useThree = true;
            if (!isHD) {
              // 宪法 5.3 偏心暗场留白：齿轮组向左微偏，右侧留出宽敞纯暗净空落放两条红字引线！
              const ang = (t - 58.0) * 0.55;
              const jiggle = Math.sin(t * 14.0) * 0.08;
              setOrtho(3.75, [1.55, 14.0, 8.5], [1.55, 0.1, 0.0]);
              PARTS.spur_gear_a.visible = true;
              PARTS.spur_gear_b.visible = true;
              PARTS.spur_gear_a.position.set(-1.96, 0, 0);
              PARTS.spur_gear_b.position.set(1.96, 0, 0);
              PARTS.spur_gear_a.rotation.set(0, 0, ang);
              PARTS.spur_gear_b.rotation.set(0, 0, -ang * (14 / 22) + jiggle);
            } else {
              const ang = -(t - 70.0) * 0.35;
              keyLight.intensity = 1.55;
              setOrtho(4.65, [0.0, 19.0, 6.5], [0.0, 0.25, 0.0]);
              PARTS.hd_cs_ring_ortho.visible = true;
              PARTS.hd_flexspline_ellip.visible = true;
              PARTS.hd_wave_balls.visible = true;
              PARTS.hd_wave_cam.visible = true;
              PARTS.hd_flexspline_ellip.rotation.set(0, 0, ang);
              PARTS.hd_wave_balls.rotation.set(0, 0, ang);
              PARTS.hd_wave_cam.rotation.set(0, 0, ang);
            }
          }

          if (!isHD) {
            const pBad = snappyWindow(f, Math.round(63.6 * FPS), Math.round(69.7 * FPS));
            const [mx, my] = projCQ(-0.35, 0.0, 0.2);
            if (pBad.a > 0.01) {
              fr.circle(mx, my, 76 * pBad.s, { color: '#FF5E4D', w: 4.5, a: pBad.a, glow: 14 });
              drawBareLeader(fr, mx + 24, my - 46, 1345, 315, '仅 1–2 个齿点接触承力', 'Only 1–2 Teeth Carry Load', pBad, { align: 'l', color: '#FF8470' });
              drawBareLeader(fr, mx + 24, my + 46, 1345, 675, '必须留齿隙 · 极易断齿', 'Backlash Gap · Easy Shear', pBad, { align: 'l', color: '#FF8470' });
              drawFormulaPill(fr, W * 0.5, 138, '普通直齿轮：单点承力 · 背隙 5–15 弧分', 'Spur Gear: 1–2 Teeth · 5–15 arcmin Backlash', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pOk = snappyWindow(f, Math.round(71.5 * FPS), Math.round(83.5 * FPS));
            const pPre = snappyWindow(f, Math.round(76.2 * FPS), Math.round(83.5 * FPS));
            const [cx, cy] = projCQ(0, 0, 0);
            if (pOk.a > 0.01) {
              // 上下双弧高亮显示 30% 齿数同时咬合区域！
              drawArcArrow(fr, cx, cy, 345, -Math.PI * 0.72, -Math.PI * 0.28, '#7CE6B8', pOk.a, 6.0);
              drawArcArrow(fr, cx, cy, 345, Math.PI * 0.28, Math.PI * 0.72, '#7CE6B8', pOk.a, 6.0);
              drawBareLeader(fr, cx + 220, cy - 260, 1385, 290, '上下对称：30+ 齿同时咬死', '30+ Teeth Meshed at Once', pOk, { align: 'l', color: '#8CF0C4' });
              drawBareLeader(fr, cx - 220, cy + 250, 520, 710, '柔轮径向弹性预压消隙', 'Radial Elastic Preload', pPre, { align: 'r', color: '#FFD479' });
              drawFormulaPill(fr, W * 0.5, 128, '同时咬合 > 30% 齿数 · 背隙 < 1 弧分', '> 30% Teeth Engaged · Backlash < 1 arcmin', pOk, { color: '#8CF0C4', fill: '#0F221A' });
            }
          }
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 112.0s): 柔轮疲劳断杯翻车 -> 大圆角 + S 齿形解药 ==================== */
        scene(fr, t, 84.0, 112.0, (_lt, sk) => {
          fr.sfx(85.0, 'harmonic_hum', { dur: 4.5 });
          fr.sfx(91.0, 'fatigue_crack', {});
          fr.sfx(98.2, 'hinge_slide', {});
          fr.sfx(105.0, 'confirm_chime', {});
          if (collecting) return;

          const isCure = (t >= 98.0);
          drawLayerHUD(
            fr, 4,
            isCure ? '大圆角 + S 齿形解药' : '致命死穴：疲劳断杯',
            isCure ? 'Fillet + S-Tooth Cure' : 'Enemy: Cup Fatigue Crack',
            '180° 剖面对比',
            '180° Cutaway Compare',
            sk
          );

          if (need3D) {
            useThree = true;
            setOrtho(3.85, [0.0, 4.2, 18.0], [0.0, -0.55, 0.0]);
            if (!isCure) {
              // 反例：尖角薄壁杯高速高频微颤，杯底内角红光闪烁开裂！
              const vib = Math.sin(t * 26.0) * 0.035;
              PARTS.cup_sharp_bad.visible = true;
              PARTS.cup_sharp_bad.scale.set(1 + vib, 1 - vib, 1);
            } else {
              // 左右同屏对比：左反例尖角杯 vs 右正解大圆角加强杯！稍抬高杯体为底部标注留足暗场空间
              setOrtho(4.65, [0.0, 4.4, 18.0], [0.0, -0.78, 0.0]);
              PARTS.cup_sharp_bad.visible = true;
              PARTS.cup_sharp_bad.position.set(-3.4, 0, 0);
              PARTS.cup_fillet_good.visible = true;
              PARTS.cup_fillet_good.position.set(3.4, 0, 0);
            }
          }

          if (!isCure) {
            const pBad = snappyWindow(f, Math.round(90.6 * FPS), Math.round(97.7 * FPS));
            const [rx1, ry1] = projCQ(-2.32, 0, -1.35);
            const [rx2, ry2] = projCQ(2.32, 0, -1.35);
            if (pBad.a > 0.01) {
              fr.circle(rx1, ry1, 60 * pBad.s, { color: '#FF5E4D', w: 4.5, a: pBad.a, glow: 14 });
              fr.circle(rx2, ry2, 60 * pBad.s, { color: '#FF5E4D', w: 4.5, a: pBad.a, glow: 14 });
              drawBareLeader(fr, rx2 + 34, ry2, 1380, 620, '尖直角 → 疲劳裂纹！', 'Sharp Root -> Crack!', pBad, { align: 'l', color: '#FF8470' });
              drawFormulaPill(fr, W * 0.5, 142, '3000 RPM = 每秒反复弯折 100 次！', '3000 RPM = 100 Flex Cycles / Second!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pGood = snappyWindow(f, Math.round(98.6 * FPS), Math.round(111.5 * FPS));
            const [lx] = projCQ(-3.4, 0, 0);
            const [rx] = projCQ(3.4, 0, 0);
            const [fx, fy] = projCQ(3.4 + 2.15, 0, -1.22);
            if (pGood.a > 0.01) {
              const tBad = L('尖直角 · 易疲劳断杯', 'Sharp Root · Cracks Early');
              const tGood = L('大圆角 + IH 双圆弧 S 齿', 'Large Fillet + S-Tooth Profile');
              const fnt = isEN() ? 'sansm' : 'serif';
              const sz = isEN() ? 35 : 40;
              const twG = measureW(fr, tGood, fnt, sz);
              fr.g({ a: pGood.a }, () => {
                fr.text(tBad, lx, 224, { font: fnt, size: sz, color: '#FF8470', shadow: 0.85 });
                fr.text(tGood, rx, 224, { font: fnt, size: sz, color: '#8CF0C4', shadow: 0.85 });
                drawCheck(fr, rx + twG * 0.5 + 26, 224, 18, '#7CE6B8', pGood.a);
              });
              fr.circle(fx, fy, 48 * pGood.s, { color: '#7CE6B8', w: 3.8, a: pGood.a, glow: 12 });
              drawBareLeader(fr, fx, fy + 38, rx, 780, 'R 大圆角平滑卸力', 'Stress-Relief Fillet', pGood, { align: 'c', color: '#FFD479' });
              drawFormulaPill(fr, W * 0.5, 126, '40CrNiMoA 真空钢 + S 齿形 · 寿命 > 10,000 小时', 'Vacuum Alloy Steel + S-Tooth · 10,000+ Hr Life', pGood, { color: '#8CF0C4', fill: '#0F221A' });
            }
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (112.0 - 130.0s): 三大机器人减速器同屏对比 ==================== */
        scene(fr, t, 112.0, 130.0, (_lt, sk) => {
          fr.sfx(113.2, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(118.4, 'step_chime', { idx: 2, pan: 0.0 });
          fr.sfx(124.2, 'step_chime', { idx: 4, pan: 0.45 });
          fr.sfx(126.4, 'confirm_chime', { pan: 0.0 });
          if (collecting) return;

          drawLayerHUD(fr, 5, '三大减速器分工', '3 Reducer Kings', '同屏对比 · 剖视结构', 'Side-by-Side Cutaway', sk);

          const ang = (t - 112.0) * 0.75;
          if (need3D) {
            useThree = true;
            setOrtho(4.8, [0.0, 15.5, 11.5], [0.0, 0.0, 0.0]);
            PARTS.king_planetary_ring.visible = true;  PARTS.king_planetary_ring.position.set(-4.6, 0, 0);
            PARTS.king_planetary_gears.visible = true; PARTS.king_planetary_gears.position.set(-4.6, 0, 0); PARTS.king_planetary_gears.rotation.set(0, 0, ang);

            PARTS.king_harmonic_ring.visible = true;   PARTS.king_harmonic_ring.position.set(0.0, 0, 0);
            PARTS.king_harmonic_core.visible = true;   PARTS.king_harmonic_core.position.set(0.0, 0, 0);   PARTS.king_harmonic_core.rotation.set(0, 0, -ang * 0.8);

            PARTS.king_rv_housing.visible = true;      PARTS.king_rv_housing.position.set(4.6, 0, 0);
            PARTS.king_rv_disc.visible = true;         PARTS.king_rv_disc.position.set(4.6, 0, 0);         PARTS.king_rv_disc.rotation.set(0, 0, ang * 0.25);
          }

          const kings = [
            { cx: -4.6, dx: -24, trig: 113.2, cnT: '行星减速器', enT: 'Planetary', cnS: '背隙 3–10 弧分', enS: '3–10 arcmin', cnV: '便宜高速 · 移动底盘', enV: 'Fast & Cheap · AGV', col: '#FFA47A', ok: false },
            { cx:  0.0, dx:   0, trig: 118.4, cnT: '谐波减速器', enT: 'Harmonic Drive', cnS: '背隙 < 1 弧分', enS: '< 1 arcmin', cnV: '极轻零隙 · 人形手腕', enV: 'Ultralight · Humanoid', col: '#8CF0C4', ok: true },
            { cx:  4.6, dx:  24, trig: 124.2, cnT: 'RV 摆线减速器', enT: 'RV Cycloidal', cnS: '高刚性抗冲击', enS: 'Max Shock Load', cnV: '重载耐用 · 机械臂底座', enV: 'Heavy Waist · 6-Axis', col: '#FFD479', ok: false },
          ];
          kings.forEach((k) => {
            const p = snappyPop(f, Math.round(k.trig * FPS));
            const [sx] = projCQ(k.cx, 0, 0);
            const lx = sx + k.dx;
            const tStr = L(k.cnT, k.enT);
            const tFont = isEN() ? 'sansm' : 'serif';
            const tSz = isEN() ? 38 : 42;
            const tw = measureW(fr, tStr, tFont, tSz);
            fr.g({ a: p.a }, () => {
              fr.text(tStr, lx, 198, { font: tFont, size: tSz, color: k.col, shadow: 0.85 });
              if (k.ok && t >= 126.4) {
                const pc = snappyPop(f, Math.round(126.4 * FPS));
                drawCheck(fr, lx + tw * 0.5 + 26, 198, 18, '#7CE6B8', pc.a);
              }
              fr.text(L(k.cnS, k.enS), lx, 248, { font: 'mono', size: 29, color: '#E8DEC8', shadow: 0.85 });
              fr.text(L(k.cnV, k.enV), lx, 780, { font: 'sansm', size: isEN() ? 32 : 36, color: k.col, shadow: 0.85 });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (130.0 - 144.0s): 4 行硬账对照表 + 3 条装配红线 ==================== */
        scene(fr, t, 130.0, 144.0, (_lt, sk) => {
          fr.sfx(130.4, 'step_chime', { idx: 0 });
          fr.sfx(131.1, 'step_chime', { idx: 1 });
          fr.sfx(131.8, 'step_chime', { idx: 2 });
          fr.sfx(132.5, 'step_chime', { idx: 3 });
          fr.sfx(137.4, 'caliper_ping', { pitch: 'E6', pan: -0.45 });
          fr.sfx(138.0, 'caliper_ping', { pitch: 'G6', pan: 0.0 });
          fr.sfx(138.6, 'caliper_ping', { pitch: 'A6', pan: 0.45 });
          if (collecting) return;

          const isTbl = (t < 137.2);
          drawLayerHUD(fr, 6, isTbl ? '核心指标对照' : '使用三大红线', isTbl ? 'Reducer Matrix' : '3 Usage Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 100, x1 = 1820, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 380, 860, 1340, x1];
            const headers = isEN()
              ? ['Metric', 'Planetary', 'Harmonic (Hero)', 'RV Cycloidal']
              : ['硬核维度', '行星减速器', '谐波减速器 (主角)', 'RV 摆线减速器'];
            const rows = isEN() ? [
              ['Single Ratio', '3:1 – 10:1',        '50:1 – 160:1',       '30:1 – 200:1'],
              ['Backlash',     '3 – 10 arcmin',     '< 1 arcmin (Zero)',  '< 1 arcmin'],
              ['Weight/Size',  'Medium',            'Ultralight / Flat',  'Heavy & Bulky'],
              ['Best Joint',   'AGV / Linear Axis', 'Humanoid / Cobot',   'Heavy Robot Base'],
            ] : [
              ['单级速比', '3:1 – 10:1',       '50:1 – 160:1',      '30:1 – 200:1'],
              ['回程背隙', '3 – 10 弧分',      '< 1 弧分（近零）',  '< 1 弧分'],
              ['体积重量', '中等',             '极轻极薄（胜出）',  '笨重庞大'],
              ['主力工位', 'AGV / 电动工具',   '人形机器人 / 协作臂', '重载机械臂大底座'],
            ];

            const pBox = snappyWindow(f, Math.round(130.2 * FPS), Math.round(137.0 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#D4A85C', w: 2.4 });
              fr.rect(cols[2], y0 + 2, cols[3] - cols[2], hdrH + 4 * rowH - 4, { fill: '#2B2214', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#281E12', a: 0.88 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40,
                  color: c === 2 ? '#8CF0C4' : '#FFE094',
                });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#786240', w: 1.5, a: 0.6 });
              }

              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((130.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#786240', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 4; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, {
                      font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm',
                      size: isEN() ? 32 : 36,
                      color: c === 0 ? '#F2CA78' : (c === 2 ? '#9EF5CE' : '#F2EAE0'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 137.4,
                cnT: '严禁过载硬冲击', enT: 'Avoid Shock Loads',
                cnB: '瞬间碰撞极易打滑跳齿', enB: 'Impacts cause ratcheting',
                cnG: '峰值扭矩严守手册上限', enG: 'Stay under peak torque',
              },
              {
                cx: 960, trig: 138.0,
                cnT: '同轴度严控 0.02 mm', enT: '0.02 mm Alignment',
                cnB: '偏心装配加剧柔轮断裂', enB: 'Misalignment snaps cup',
                cnG: '配交叉滚子轴承精准定心', enG: 'Pair crossed-roller bearing',
              },
              {
                cx: 1570, trig: 138.6,
                cnT: '专用极压润滑脂', enT: 'Dedicated EP Grease',
                cnB: '普通黄油导致微动磨损', enB: 'Standard grease frets teeth',
                cnG: '加注谐波专用抗磨润滑脂', enG: 'Use harmonic-grade grease',
              },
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
                  fr.rect(-175, -110, 140, 76, { r: 8, fill: '#48B8A2', a: 0.85 });
                  fr.text('SAFE', -105, -72, { font: 'mono', size: 30, color: '#0E1A16' });
                  fr.rect(35, -124, 140, 90, { r: 8, fill: '#FF7660', a: 0.85 });
                  fr.text('SHOCK!', 105, -79, { font: 'mono', size: 28, color: '#240E0A' });
                } else if (i === 1) {
                  fr.circle(-98, -72, 42, { color: '#48B8A2', w: 4.0 });
                  fr.circle(-98, -72, 20, { color: '#FFD479', w: 3.2 });
                  fr.circle(-98, -72, 4, { fill: '#FFE49A' });
                  fr.text('≤ 0.02 mm', 66, -72, { font: 'mono', size: 28, color: '#F8F2E8' });
                } else {
                  fr.rect(-160, -116, 320, 16, { fill: '#FFD479' });
                  fr.rect(-160, -48, 320, 20, { fill: '#48B8A2' });
                  fr.text('EP-2 GREASE', 0, -75, { font: 'mono', size: 28, color: '#9EF5CE' });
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

        /* ==================== 第 7 层 (144.0 - 156.0s): 6 行实战速查总表 — 截图留着 ==================== */
        scene(fr, t, 144.0, 156.0, (_lt, sk) => {
          fr.sfx(144.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(144.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '选型速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['3 Core Parts', 'Wave Generator (cam) + Flexspline (cup) + Circular Spline'],
            ['Ratio Rule',   'Flexspline has 2 fewer teeth -> i = Z_f / 2 (e.g. 50–160:1)'],
            ['Zero Backlash','>30% teeth engaged simultaneously with radial elastic preload'],
            ['Life Secret',  'Vacuum alloy steel + large cup fillet + double-arc S-teeth'],
            ['When to Pick', 'Humanoid limbs, cobot wrists, optics—light & ultra-precise'],
            ['3 Red Lines',  'Avoid shock ratcheting, keep <0.02 mm concentricity, EP grease'],
          ] : [
            ['三大零件', '椭圆波发生器（输入）+ 薄壁钢杯柔轮 + 外圈刚轮（固定）'],
            ['速比口诀', '柔轮比刚轮永远少 2 齿 → 速比 = 柔轮齿数 ÷ 2（50–160:1）'],
            ['零背隙秘诀', '上下长轴同时咬合 >30% 齿数，弹性预压死锁 <1 弧分'],
            ['抗疲劳核心', '40CrNiMoA 真空弹簧钢 + 杯底大圆角 + IH 双圆弧 S 齿'],
            ['黄金工位', '人形机器人关节、协作臂手腕、精密转台首选（重载用 RV）'],
            ['装配红线', '严禁碰撞冲击跳齿、同轴度 ≤0.02 mm、必加专用极压脂'],
          ];

          const pBox = snappyPop(f, Math.round(144.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（谐波减速器工程速查表）', 'Remember This — Harmonic Drive Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#7A6440', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((144.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#7A6440', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#F2CA78' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 32 : 35, align: 'l', color: '#F8F2E8' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#7CE6B8', rp.a);
              });
            });
          });
        }, 0.35, 0.50);

        /* 单次 3D 渲染并缓存时间戳（一渲双混） */
        if (need3D) {
          if (useThree) renderer.render(threeScene, orthoCam);
          LAST_3D_T = t;
          LAST_USE_THREE = useThree;
        }

        /* 标杆级明亮暖棕琥珀影棚地平线光带 + 中央柔光背晕 + 超采样 WebGL 合成 */
        fr.look.under = (!collecting) ? ((out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(26, 20, 14, 0.35)');
          bgG.addColorStop(0.42, 'rgba(54, 40, 26, 0.56)');
          bgG.addColorStop(0.54, 'rgba(78, 58, 36, 0.68)');
          bgG.addColorStop(0.76, 'rgba(48, 35, 22, 0.52)');
          bgG.addColorStop(1.00, 'rgba(18, 13, 9, 0.45)');
          out.fillStyle = bgG;
          out.fillRect(0, 0, W, H);

          const halo = out.createRadialGradient(W * 0.5, H * 0.47, 40, W * 0.5, H * 0.47, 760);
          halo.addColorStop(0.0, `rgba(218, 172, 102, ${0.24 * dip})`);
          halo.addColorStop(0.55, `rgba(155, 114, 62, ${0.12 * dip})`);
          halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
          out.fillStyle = halo;
          out.fillRect(0, 0, W, H);

          if (useThree) {
            out.imageSmoothingEnabled = true;
            out.imageSmoothingQuality = 'high';
            out.drawImage(renderer.domElement, 0, 0, W, H);
          }
        }) : null;

        if (!collecting) {
          const bx = fr.x;
          const sg = bx.createLinearGradient(0, 860, 0, 1080);
          sg.addColorStop(0, 'rgba(14, 10, 6, 0)');
          sg.addColorStop(0.42, 'rgba(12, 9, 6, 0.52)');
          sg.addColorStop(1, 'rgba(10, 7, 4, 0.78)');
          bx.fillStyle = sg;
          bx.fillRect(0, 860, W, 220);
          drawBilingualSub(fr, t);
        }
      },
    });
  });
})();
