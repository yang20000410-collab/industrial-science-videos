/* -*- coding: utf-8 -*-
 * EP24 《航空发动机单晶涡轮叶片：1700°C 燃气里凭什么不融化？ / Single-Crystal Turbine Blades: How Do They Survive 1700°C Jet Gas?》
 * Ultra-HD Bilingual Single-Pass PBR Master (Scheme A: 1080p60 L4 GPU WebGL2 -> Zero-Download GPU scale_cuda 4K60 BT.709 Master)
 * - 100% CadQuery 2.8 B-Rep 18-part .glb assembly + toCreasedNormals(30°) + EdgesGeometry(28°)
 * - Benchmark-calibrated warm-amber museum studio PBR lighting + RoomEnvironment
 * - All 6 Constitution Hard Gates enforced by design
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

  /* ==================== 2. Ultra-HD 明亮影棚 PBR + RoomEnvironment ==================== */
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

  const ambLight = new THREE.AmbientLight(0xFFF6E8, 0.88);
  const keyLight = new THREE.DirectionalLight(0xFFF2DC, 2.05);
  keyLight.position.set(10.0, 12.0, 14.0);
  const fillLight = new THREE.DirectionalLight(0xB8D4F4, 1.18);
  fillLight.position.set(-12.0, 4.0, 10.0);
  const rimLight = new THREE.DirectionalLight(0xFFD27D, 1.55);
  rimLight.position.set(2.0, 10.0, -12.0);
  threeScene.add(ambLight, keyLight, fillLight, rimLight);

  // EP24 B-Rep CAD is natively Y-up!
  const cadRoot = new THREE.Group();
  threeScene.add(cadRoot);

  // 语义化航发单晶材质库
  const MATS = {
    sxNickel:    new THREE.MeshPhysicalMaterial({ color: 0xD2D8E2, roughness: 0.22, metalness: 0.88, clearcoat: 0.32 }),
    firtreeAlloy:new THREE.MeshPhysicalMaterial({ color: 0xCFA466, roughness: 0.26, metalness: 0.84, clearcoat: 0.26 }),
    platformMat: new THREE.MeshPhysicalMaterial({ color: 0xB8986E, roughness: 0.28, metalness: 0.82, clearcoat: 0.24 }),
    coolTeal:    new THREE.MeshPhysicalMaterial({ color: 0x42C2AA, roughness: 0.30, metalness: 0.48, clearcoat: 0.34 }),
    tbcCeramic:  new THREE.MeshPhysicalMaterial({ color: 0xDAC7A2, roughness: 0.48, metalness: 0.08, clearcoat: 0.16 }),
    rotorDisk:   new THREE.MeshPhysicalMaterial({ color: 0x526070, roughness: 0.32, metalness: 0.78, clearcoat: 0.22 }),
    chillCopper: new THREE.MeshPhysicalMaterial({ color: 0xE69056, roughness: 0.24, metalness: 0.86, clearcoat: 0.30 }),
    moldCeramic: new THREE.MeshPhysicalMaterial({ color: 0x9E8A74, roughness: 0.56, metalness: 0.12, clearcoat: 0.10 }),
    starterPoly: new THREE.MeshPhysicalMaterial({ color: 0xC67854, roughness: 0.36, metalness: 0.65, clearcoat: 0.18 }),
    helixGold:   new THREE.MeshPhysicalMaterial({ color: 0xF5CA66, roughness: 0.20, metalness: 0.90, clearcoat: 0.36 }),
    polyRed:     new THREE.MeshPhysicalMaterial({ color: 0xDE6854, roughness: 0.34, metalness: 0.62, clearcoat: 0.20 }),
    colAmber:    new THREE.MeshPhysicalMaterial({ color: 0xDCA85C, roughness: 0.28, metalness: 0.76, clearcoat: 0.24 }),
    burnCrimson: new THREE.MeshPhysicalMaterial({ color: 0xE85A42, emissive: 0x6E1608, emissiveIntensity: 0.45, roughness: 0.34, metalness: 0.58 }),
    laserBlue:   new THREE.MeshPhysicalMaterial({ color: 0x62B4E8, roughness: 0.24, metalness: 0.82, clearcoat: 0.34 }),
    wheelSteel:  new THREE.MeshPhysicalMaterial({ color: 0x9AA6B8, roughness: 0.26, metalness: 0.86, clearcoat: 0.28 }),
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xF0D28C, transparent: true, opacity: 0.44 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x12100E, transparent: true, opacity: 0.78 });

  const PART_MAT_MAP = {
    blade_root_firtree:     MATS.firtreeAlloy,
    blade_platform:         MATS.platformMat,
    blade_airfoil_shell:    MATS.sxNickel,
    blade_airfoil_cutaway:  MATS.sxNickel,
    blade_serpentine_core:  MATS.coolTeal,
    blade_tbc_coat:         MATS.tbcCeramic,
    blade_disk_sector:      MATS.rotorDisk,
    selector_chill_plate:   MATS.chillCopper,
    selector_furnace_mold:  MATS.moldCeramic,
    selector_starter:       MATS.starterPoly,
    selector_helix_pigtail: MATS.helixGold,
    selector_blade_grown:   MATS.sxNickel,
    grain_poly_blade:       MATS.polyRed,
    grain_columnar_blade:   MATS.colAmber,
    grain_sx_blade:         MATS.sxNickel,
    blade_burnthrough:      MATS.burnCrimson,
    laser_drill_head:       MATS.laserBlue,
    turbine_wheel_mini:     MATS.wheelSteel,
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

  function drawFlowPulses(fr, pts, phase, col, count, rad, a) {
    if (a <= 0.01 || pts.length < 2) return;
    const segs = [];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dy = pts[i + 1][1] - pts[i][1];
      const len = Math.hypot(dx, dy);
      segs.push({ a: pts[i], b: pts[i + 1], len, s0: total });
      total += len;
    }
    const x = fr.x;
    x.save(); x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.lineWidth = 4.2; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(pts[0][0], pts[0][1]);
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
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const head = 22;
    const x = fr.x;
    x.save(); x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.fillStyle = col;
    x.lineWidth = w || 5.2; x.lineCap = 'round';
    x.beginPath();
    x.moveTo(x0, y0);
    x.lineTo(x1 - Math.cos(ang) * 14, y1 - Math.sin(ang) * 14);
    x.stroke();
    x.beginPath();
    x.moveTo(x1, y1);
    x.lineTo(x1 - head * Math.cos(ang - 0.44), y1 - head * Math.sin(ang - 0.44));
    x.lineTo(x1 - head * Math.cos(ang + 0.44), y1 - head * Math.sin(ang + 0.44));
    x.closePath();
    x.fill();
    x.restore();
  }

  /* ==================== 4. 双语单行大字幕引擎（自动防溢出 + 金词染色） ==================== */
  const SUBTITLES = [
    [0.3,  3.4, '航空发动机燃烧室冲出 1700°C 烈焰，比合金熔点还高 350 度！', '高 350 度', 'Jet exhaust hits 1700°C—350°C ABOVE the blade melting point!', '350°C ABOVE'],
    [3.6,  7.0, '每片巴掌大的叶片以 12000 转狂飙，要扛住 20 吨离心拉力', '20 吨离心拉力', 'Each palm-sized blade spins at 12,000 RPM under 20 tons of pull', '20 tons of pull'],
    [7.2, 11.8, '相当于叶片尖上吊着一辆满载公交车，在火山口里狂转不化！', '满载公交车', 'Like hanging a full city bus inside a furnace—and never melting!', 'full city bus'],
    [12.2,14.8, '今天拆穿现代工业皇冠上的明珠：单晶涡轮叶片', '单晶涡轮叶片', 'Inside the crown jewel of jet engines: Single-Crystal Blades', 'Single-Crystal Blades'],

    [15.4,19.2, '把一片高压涡轮叶片竖向拆开，里面竟藏着五重保命铠甲', '五重保命铠甲', 'Explode a high-pressure blade to reveal five survival layers', 'five survival layers'],
    [19.4,24.0, '底部四齿枞树形榫头死死咬住涡轮盘，硬扛 20 吨离心撕扯', '枞树形榫头', 'A 4-tooth fir-tree root locks into the rotor under 20-ton pull', 'fir-tree root'],
    [24.2,29.0, '叶身是精密空心扭转翼型，内部暗藏三折蛇形冷却迷宫', '空心扭转翼型', 'The hollow twisted airfoil hides a 3-pass serpentine cooling maze', 'serpentine cooling'],
    [29.2,33.6, '表面喷涂 0.2 mm 氧化锆陶瓷热障涂层，激光打出数百道气膜孔', '氧化锆陶瓷', 'Coated in 0.2 mm YSZ ceramic and drilled with 300+ film holes', '0.2 mm YSZ ceramic'],

    [34.6,39.2, '1350°C 熔点的金属凭什么在 1700°C 烈焰里不融化？看剖面！', '凭什么不融化', 'How does 1350°C metal survive 1700°C fire? Look inside!', 'survive 1700°C'],
    [39.4,44.4, '第一道防线：600°C 高压冷气从榫头灌入，在蛇形迷宫狂扫内壁', '蛇形迷宫', 'Defense 1: 600°C bleed air blasts through internal serpentine ducts', 'serpentine ducts'],
    [44.6,50.8, '第二道绝杀：冷气从数百个 0.3 mm 微孔喷出，贴面结成气膜铠甲！', '气膜铠甲', 'Defense 2: Air jets from 0.3 mm holes wrap the blade in film armor!', 'film armor'],
    [51.0,57.6, '再叠加陶瓷涂层隔掉 150°C，金属本尊稳压在 1100°C 安全区', '稳压 1100°C', 'Add 150°C ceramic shielding and the alloy stays safe below 1100°C', 'below 1100°C'],

    [58.6,64.2, '冷下来还不够！普通多晶金属在高温 20 吨拉力下会直接拉断！', '直接拉断', 'Cooling is not enough—normal polycrystal metal rips apart at red heat!', 'rips apart'],
    [64.4,70.2, '罪魁祸首是横向晶界：高温下晶粒沿晶界滑移开裂，触发蠕变断裂', '横向晶界滑移', 'Horizontal grain boundaries slide open under heat and centrifugal creep', 'grain boundaries'],
    [70.6,76.8, '天才解药叫「螺旋选晶器」：铜板激冷定向凝固，晶粒冲进螺旋弯道', '螺旋选晶器', 'The genius cure: a helical pig-tail selector inside a Bridgman furnace', 'helical pig-tail'],
    [77.0,83.6, '几十颗晶粒在 3 mm 螺旋弯道里疯狂内卷，最终只剩 1 颗单晶胜出！', '只剩 1 颗单晶', 'Dozens of grains race the corkscrew—only ONE monocrystal exits!', 'ONE monocrystal'],

    [84.6,90.6, '单晶叶片最怕哪种制造翻车？内部陶芯只要偏心 0.15 mm！', '陶芯偏心', 'Worst casting nightmare? Internal ceramic core shifts by 0.15 mm!', 'shifts by 0.15 mm'],
    [90.8,97.4, '壁厚从 0.8 mm 磨薄到 0.4 mm，上机 60 秒就会被烈焰烧穿报废', '60 秒烧穿', 'Thin walls burn straight through in 60 seconds of jet combustion!', 'burn straight through'],
    [98.2,104.8, '解药是石英陶芯定位 + 碱煮脱芯 + 五轴超快激光零裂纹打微孔', '超快激光打孔', 'Cure: precision quartz core + caustic leach + ultrafast laser drilling', 'ultrafast laser'],
    [105.0,111.6, '每片出厂前还要过工业 X 射线 CT 扫描，壁厚误差锁死 ±0.05 mm', '±0.05 mm', 'Every blade gets X-ray CT wall audit locked within ±0.05 mm', '±0.05 mm'],

    [112.6,118.2, '等轴多晶、定向柱晶、镍基单晶，三代航发叶片进化有多狠？', '三代航发叶片', 'Equiaxed vs Columnar vs Single-Crystal: three generations compared', 'three generations'],
    [118.4,124.2, '第一代等轴晶耐温仅 900°C；定向柱晶消除横晶界冲上 1050°C', '消除横晶界', 'Equiaxed tops at 900°C; Columnar deletes cross seams to hit 1050°C', 'hit 1050°C'],
    [124.4,129.8, '单晶彻底清零所有晶界，配合气膜和涂层硬扛 1700°C，寿命暴涨 12 倍', '寿命暴涨 12 倍', 'Single Crystal eliminates ALL seams—12× rupture life in 1700°C gas', '12× rupture life'],

    [130.6,137.0, '四行硬账看懂：耐温上限、离心载荷、微孔数量与单片黄金身价', '单片黄金身价', 'Four hard numbers: gas temp, pull load, micro-holes, and gold value', 'Four hard numbers'],
    [137.4,143.6, '造出合格单晶守住三条铁律：零晶界缺陷、严控壁厚、气流量全检', '三条铁律', 'Three strict rules: zero grain defects, ±0.05 mm wall, 100% flow QA', 'Three strict rules'],

    [144.4,149.8, '把这六条航空发动机单晶叶片核心铁律收好', '单晶叶片核心铁律', 'Save these six Single-Crystal Turbine Blade engineering rules', 'Single-Crystal'],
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
      let size = isEN() ? 62 : 84;

      let tw = measureW(fr, str, font, size);
      if (tw > 1760) {
        size = Math.max(48, Math.floor(size * 1760 / tw));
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
          x.shadowColor = 'rgba(0,0,0,0.92)';
          x.shadowBlur = 14;
          x.shadowOffsetY = 3;
          x.fillStyle = col;
          x.fillText(txt, sx, cy);
        };

        if (gIdx >= 0) {
          const pre = str.slice(0, gIdx);
          const mid = str.slice(gIdx, gIdx + gold.length);
          const post = str.slice(gIdx + gold.length);
          const wPre = pre ? x.measureText(pre).width : 0;
          const wMid = x.measureText(mid).width;
          drawSeg(pre, xStart, '#F8F4EC');
          drawSeg(mid, xStart + wPre, '#FFD479');
          drawSeg(post, xStart + wPre + wMid, '#F8F4EC');
        } else {
          drawSeg(str, xStart, '#F8F4EC');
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
      meta: { episode: 'ep24_single_crystal_blade', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
      draw(fr, t) {
        const f = fr.frame;
        const collecting = !!fr.collecting;
        const dip = dips(t, [15.0, 34.0, 58.0, 84.0, 112.0, 130.0, 144.0], 0.42);
        const need3D = (!collecting && t !== LAST_3D_T);
        let useThree = (!collecting && t === LAST_3D_T) ? LAST_USE_THREE : false;
        if (need3D) {
          hideAllParts();
          keyLight.intensity = 2.05;
          keyLight.position.set(10.0, 12.0, 14.0);
          ambLight.intensity = 0.88;
        }

        /* ==================== 开场钩子 (0.0 - 15.0s): 1700°C 烈焰 vs 1350°C 熔点悖论 ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.4, 'jet_spool', { dur: 3.4 });
          fr.sfx(3.6, 'warn_impact', {});
          fr.sfx(7.4, 'air_curtain', { dur: 2.8 });
          fr.sfx(12.2, 'chord', { gain: 0.94 });
          if (collecting) return;

          if (need3D) {
            if (t < 12.2) {
              useThree = true;
              const p = seg(t, 0.0, 12.2);
              const yaw = lerp(-0.55, 0.48, E.io3(p));
              setOrtho(4.4, [18 * Math.sin(yaw), 4.2, 18 * Math.cos(yaw)], [0.0, 1.55, 0.0]);
              PARTS.blade_disk_sector.visible = true;
              PARTS.blade_root_firtree.visible = true;
              PARTS.blade_platform.visible = true;
              PARTS.blade_airfoil_shell.visible = true;
              PARTS.blade_tbc_coat.visible = true;
              // Mini spinning turbine wheel floating behind left-top accent
              PARTS.turbine_wheel_mini.visible = true;
              PARTS.turbine_wheel_mini.position.set(-5.2, 2.2, -3.5);
              PARTS.turbine_wheel_mini.scale.setScalar(0.68);
              PARTS.turbine_wheel_mini.rotation.set(0.18, 0.42, t * 2.2);
            }
          }

          if (t < 12.2) {
            // Left flame jets rushing into the leading edge!
            const [leX, leY] = projCQ(-1.2, 2.8, 0.0);
            const flA = fade(t, 0.3, 11.8, 0.3, 0.3);
            if (flA > 0.02) {
              drawFlowPulses(fr, [[leX - 420, leY - 120], [leX - 40, leY - 95]], t * 1.15, '#FF6838', 5, 10, flA);
              drawFlowPulses(fr, [[leX - 440, leY],       [leX - 30, leY]],       t * 1.25, '#FF9248', 5, 10, flA);
              drawFlowPulses(fr, [[leX - 420, leY + 120], [leX - 40, leY + 95]], t * 1.10, '#FF6838', 5, 10, flA);
            }
            const pParadox = snappyWindow(f, Math.round(1.0 * FPS), Math.round(6.8 * FPS));
            drawFormulaPill(fr, W * 0.5, 128, '燃气 1700°C > 合金熔点 1350°C · 高出整整 350°C！', '1700°C Jet Gas > 1350°C Melting Point (+350°C Over!)', pParadox, { color: '#FF8468', fill: '#28120E' });

            const pLoad = snappyWindow(f, Math.round(7.2 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 128, '12,000 RPM · 单片扛 20 吨离心力 = 挂一辆公交车！', '12,000 RPM · 20-Ton Pull = Hanging a Full City Bus!', pLoad, { color: '#FFE094', fill: '#1E160C' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('单晶涡轮叶片', 'SINGLE-CRYSTAL BLADE'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 114 : 148, track: isEN() ? 6 : 16, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 340, 548, W * 0.5 + 340, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('气膜冷却 · 蛇形微通道 · 螺旋选晶 · 氧化锆热障涂层', 'Film Cooling · Serpentine Ducts · Helical Selector · YSZ TBC'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 35 : 40, track: 3, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 拆解五重保命铠甲（竖向+轴向爆炸） ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(19.6, 'witness_tick', { pan: -0.35 });
          fr.sfx(24.2, 'witness_tick', { pan: 0.35 });
          fr.sfx(29.0, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 1, '叶片五重保命结构', '5-Layer Blade Stack', '竖向爆炸拆解', 'Exploded View', sk);

          const ex = E.io3(seg(t, 15.8, 19.2)) * (1 - 0.35 * E.io3(seg(t, 31.0, 33.5)));
          const yaw = lerp(0.50, 0.16, seg(t, 15.0, 34.0));
          if (need3D) {
            useThree = true;
            setOrtho(5.2, [20 * Math.sin(yaw), 4.0, 20 * Math.cos(yaw)], [0.0, 1.85, 0.0]);
            PARTS.blade_disk_sector.visible = true;     PARTS.blade_disk_sector.position.set(0, 0.0, -2.40 * ex);
            PARTS.blade_root_firtree.visible = true;    PARTS.blade_root_firtree.position.set(0, 0.0, 0.0);
            PARTS.blade_platform.visible = true;        PARTS.blade_platform.position.set(0, 0.35 * ex, 0.0);
            PARTS.blade_airfoil_cutaway.visible = true; PARTS.blade_airfoil_cutaway.position.set(0, 0.95 * ex, 0.0);
            PARTS.blade_serpentine_core.visible = true; PARTS.blade_serpentine_core.position.set(0, 0.95 * ex, 2.05 * ex);
            PARTS.blade_tbc_coat.visible = true;        PARTS.blade_tbc_coat.position.set(-1.40 * ex, 0.95 * ex, 0.0);
          }

          const p1 = snappyWindow(f, Math.round(19.6 * FPS), Math.round(33.2 * FPS));
          const p2 = snappyWindow(f, Math.round(24.2 * FPS), Math.round(33.2 * FPS));
          const p3 = snappyWindow(f, Math.round(27.4 * FPS), Math.round(33.2 * FPS));

          const [tbcX, tbcY]   = projCQ(-1.25 - 1.40 * ex, 3.6 + 0.95 * ex, 0.20);
          const [airX, airY]   = projCQ(0.85, 4.1 + 0.95 * ex, -0.28);
          const [coreX, coreY] = projCQ(0.25, 2.5 + 0.95 * ex, -0.10 + 2.05 * ex);
          const [rootX, rootY] = projCQ(-0.95, -1.1, 0.0);
          const [dskX, dskY]   = projCQ(2.1, -1.5, -2.40 * ex);

          drawBareLeader(fr, tbcX, tbcY, 440, 225, '0.2 mm 氧化锆热障涂层', '0.2 mm YSZ Ceramic TBC', p3, { align: 'r', color: '#FFF0CC' });
          drawBareLeader(fr, airX, airY, 1445, 240, '空心扭转叶身 + 气膜孔', 'Hollow Airfoil + Film Holes', p2, { align: 'l', color: '#E2ECFA' });
          drawBareLeader(fr, coreX, coreY, 1445, 465, '三折蛇形冷却通道 + 扰流柱', '3-Pass Serpentine Cooling', p2, { align: 'l', color: '#8CF0C4' });
          drawBareLeader(fr, rootX, rootY, 440, 620, '四齿枞树形榫头 (扛20吨)', '4-Tooth Fir-Tree Root (20 t)', p1, { align: 'r', color: '#FFD479' });
          drawBareLeader(fr, dskX, dskY, 1445, 735, '高压涡轮盘榫槽', 'HP Turbine Rotor Disk', p1, { align: 'l', color: '#B4C8E2' });
          drawFormulaPill(fr, W * 0.44, 108, '五层精密嵌套 · 巴掌叶片造价媲美豪车', '5-Layer Precision Stack · $10,000+ Per Blade', p3);
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 180° 正交侧剖 — 三级气膜保命循环 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(39.4, 'air_curtain', { dur: 3.4 });
          fr.sfx(44.8, 'air_curtain', { dur: 3.6 });
          fr.sfx(51.2, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '三级空气铠甲冷却', '3-Stage Air-Armor Cooling', '180° 正交剖视', '180° Cutaway', sk);

          if (need3D) {
            useThree = true;
            setOrtho(4.2, [0.0, 1.9, 22.0], [0.0, 1.75, 0.0]);
            PARTS.blade_root_firtree.visible = true;
            PARTS.blade_platform.visible = true;
            PARTS.blade_airfoil_cutaway.visible = true;
            PARTS.blade_serpentine_core.visible = true;
            PARTS.blade_tbc_coat.visible = true;
          }

          const [inX, inY]     = projCQ(-0.45, -1.9, 0.0);
          const [c1TopX, c1TopY] = projCQ(-0.52, 4.4, 0.25);
          const [c2BotX, c2BotY] = projCQ(-0.02, 1.05, 0.25);
          const [c3TopX, c3TopY] = projCQ(0.48, 4.3, 0.25);
          const [leX, leY]     = projCQ(-1.25, 2.7, 0.0);
          const [tbcX, tbcY]   = projCQ(-1.55, 3.8, 0.0);

          // 1. 600°C 压缩冷气从榫头底槽直冲三折蛇形通道！
          const ductA = fade(t, 38.8, 57.6, 0.3, 0.3);
          if (ductA > 0.02) {
            drawFlowPulses(fr, [
              [inX, inY], [c1TopX, c1TopY], [c2BotX, c2BotY], [c3TopX, c3TopY],
            ], t * 0.72, '#5EEAC8', 10, 9.0, ductA);
          }

          // 2. 300+ 微孔喷出形成贴面气膜铠甲，挡住左侧 1700°C 烈焰！（烈焰流位于中下部，与上方文字零交错）
          const filmA = fade(t, 44.4, 57.6, 0.3, 0.3);
          if (filmA > 0.02) {
            // Left blazing 1700°C gas stopped outside the air curtain (kept below y=470, zero label overlap!)
            drawFlowPulses(fr, [[leX - 360, leY + 95],  [leX - 95, leY + 90]],  t * 1.25, '#FF6838', 4, 9.5, filmA);
            drawFlowPulses(fr, [[leX - 380, leY + 195], [leX - 95, leY + 190]], t * 1.30, '#FF8848', 4, 9.5, filmA);
            // Turquoise film air curtain hugging leading edge vertically!
            drawFlowPulses(fr, [[leX - 24, leY + 210], [leX - 42, leY + 10], [leX - 18, leY - 195]], t * 0.95, '#86F8DF', 7, 8.5, filmA);
          }

          const p1 = snappyWindow(f, Math.round(39.4 * FPS), Math.round(57.4 * FPS));
          const p2 = snappyWindow(f, Math.round(44.8 * FPS), Math.round(57.4 * FPS));
          const p3 = snappyWindow(f, Math.round(51.2 * FPS), Math.round(57.4 * FPS));

          drawBareLeader(fr, c3TopX + 26, c3TopY + 90, 1345, 315, '① 600°C 冷气蛇形对流吸热', '1. 600°C Internal Serpentine', p1, { align: 'l', color: '#7CE6B8' });
          drawBareLeader(fr, leX - 36, leY - 50, 520, 325, '② 0.3 mm 微孔喷出气膜铠甲', '2. 0.3 mm Film Cooling Curtain', p2, { align: 'r', color: '#86F8DF' });
          drawBareLeader(fr, tbcX, tbcY - 40, 520, 215, '③ 氧化锆涂层再隔 150°C', '3. YSZ TBC Drops 150°C', p3, { align: 'r', color: '#FFE8B0' });
          drawBareLeader(fr, inX + 20, inY - 20, 1345, 745, '高压压气机引气入口', 'Bleed Air Inlet Through Root', p1, { align: 'l', color: '#FFD479' });
          drawFormulaPill(fr, W * 0.44, 118, '1700°C 燃气 -> 气膜 + 涂层 + 蛇形内冷 -> 稳压 1100°C', '1700°C Gas -> Film + TBC + Ducts -> Safe <1100°C', p3, { color: '#8CF0C4', fill: '#0F221A' });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 多晶晶界滑移翻车 -> 螺旋选晶器长出 1 颗单晶 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.2, 'creep_crack', {});
          fr.sfx(70.8, 'crystal_grow', { dur: 3.2 });
          fr.sfx(77.4, 'confirm_chime', {});
          if (collecting) return;

          const isHelix = (t >= 70.4);
          drawLayerHUD(
            fr, 3,
            isHelix ? '螺旋选晶器：只留 1 颗单晶' : '高温蠕变：多晶沿晶界撕裂！',
            isHelix ? 'Helical Selector: 1 Crystal' : 'Creep Rupture at Grain Seams',
            isHelix ? '布里奇曼定向凝固' : '20 吨离心拉伸',
            isHelix ? 'Bridgman Furnace' : '20-Ton Centrifugal Pull',
            sk
          );

          if (need3D) {
            useThree = true;
            if (!isHelix) {
              const yaw = lerp(-0.32, 0.28, seg(t, 58.0, 70.4));
              setOrtho(3.6, [15 * Math.sin(yaw), 2.7, 15 * Math.cos(yaw)], [0.0, 2.38, 0.0]);
              PARTS.grain_poly_blade.visible = true;
            } else {
              const yaw = lerp(-0.42, 0.38, seg(t, 70.4, 84.0));
              setOrtho(4.6, [19 * Math.sin(yaw), 1.6, 19 * Math.cos(yaw)], [0.0, 0.55, 0.0]);
              PARTS.selector_chill_plate.visible = true;
              PARTS.selector_furnace_mold.visible = true;
              PARTS.selector_starter.visible = true;
              PARTS.selector_helix_pigtail.visible = true;
              PARTS.selector_blade_grown.visible = true;
            }
          }

          if (!isHelix) {
            const pBad = snappyWindow(f, Math.round(64.0 * FPS), Math.round(70.1 * FPS));
            const [topX, topY] = projCQ(0.0, 4.05, 0.0);
            const [crX, crY]   = projCQ(-0.4, 2.05, 0.3);
            if (pBad.a > 0.01) {
              drawForceArrow(fr, topX, topY - 16, topX, 185, '#FF5E4D', pBad.a, 7.0);
              fr.text(L('20 吨离心拉力 ↑', '20-Ton Pull ↑'), topX + 165, 224, { font: isEN() ? 'sansm' : 'serif', size: 36, color: '#FF9484', a: pBad.a, shadow: 0.9 });
              fr.circle(crX, crY, 64 * pBad.s, { color: '#FF5A42', w: 4.2, a: pBad.a, glow: 14 });
              drawBareLeader(fr, crX + 40, crY, 1345, 500, '横向晶界高温滑移开裂！', 'Horizontal Grain Seam Cracks!', pBad, { align: 'l', color: '#FF8470' });
              drawFormulaPill(fr, W * 0.42, 112, '普通多晶致命伤：高温下晶界先软化撕裂', 'Polycrystal Flaw: Grain Seams Melt & Rip First!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pHel = snappyWindow(f, Math.round(71.0 * FPS), Math.round(83.5 * FPS));
            const pWin = snappyWindow(f, Math.round(77.0 * FPS), Math.round(83.5 * FPS));
            const [chX, chY] = projCQ(2.0, -2.85, 0.0);
            const [stX, stY] = projCQ(-0.85, -2.10, 0.0);
            const [hxX, hxY] = projCQ(0.45, -0.60, 0.0);
            const [blX, blY] = projCQ(-0.70, 2.60, 0.0);

            // Animated upward golden single-crystal solidification front inside helix!
            const growA = fade(t, 71.2, 83.4, 0.3, 0.3);
            if (growA > 0.02) {
              drawFlowPulses(fr, [[stX + 60, stY], [hxX, hxY], [blX + 55, blY]], t * 0.55, '#FFE084', 6, 9, growA);
            }
            drawBareLeader(fr, chX, chY, 1365, 775, '水冷铜激冷板 (3 mm/min)', 'Copper Chill Plate (3 mm/min)', pHel, { align: 'l', color: '#FFA47A', size: isEN() ? 33 : 36 });
            drawBareLeader(fr, stX, stY, 540, 725, '底部多晶竞相向上生长', 'Competing Polycrystal Grains', pHel, { align: 'r', color: '#E8A882', size: isEN() ? 33 : 36 });
            drawBareLeader(fr, hxX + 26, hxY, 1365, 540, '3 mm 螺旋选晶器：弯道淘汰', '3 mm Helical Crystal Selector', pHel, { align: 'l', color: '#FFE094', size: isEN() ? 33 : 36 });
            drawBareLeader(fr, blX, blY, 540, 310, '仅 1 颗单晶胜出长成叶片', '1 Winning Monocrystal Grows!', pWin, { align: 'r', color: '#8CF0C4', size: isEN() ? 33 : 36 });
            drawFormulaPill(fr, W * 0.44, 112, '整片叶片 = 1 颗完整大晶体 · 消灭 100% 晶界！', 'Entire Blade = 1 Single Crystal · ZERO Grain Seams!', pWin, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 112.0s): 陶芯偏心烧穿翻车 -> 超快激光微孔 + X射线CT全检 ==================== */
        scene(fr, t, 84.0, 112.0, (_lt, sk) => {
          fr.sfx(90.8, 'warn_impact', {});
          fr.sfx(98.2, 'hinge_slide', {});
          fr.sfx(105.0, 'confirm_chime', {});
          if (collecting) return;

          const isCure = (t >= 98.0);
          drawLayerHUD(
            fr, 4,
            isCure ? '超快激光打孔 + CT 锁死壁厚' : '最狠翻车：陶芯偏心 60 秒烧穿',
            isCure ? 'Ultrafast Laser + CT Audit' : 'Core Shift: 60s Burn-Through',
            isCure ? '±0.05 mm 精密质检' : '0.15 mm 壁厚失控',
            isCure ? '±0.05 mm Wall QA' : '0.15 mm Shift Failure',
            sk
          );

          if (need3D) {
            useThree = true;
            setOrtho(3.5, [0.0, 2.2, 18.0], [0.0, 2.15, 0.0]);
            if (!isCure) {
              PARTS.blade_burnthrough.visible = true;
              PARTS.blade_burnthrough.rotation.set(0, lerp(-0.22, 0.18, seg(t, 84.0, 98.0)), 0);
            } else {
              PARTS.blade_airfoil_shell.visible = true;
              PARTS.blade_airfoil_shell.position.set(0.55, -0.35, 0.0);
              PARTS.laser_drill_head.visible = true;
              const scanY = 0.65 * Math.sin(t * 2.2);
              PARTS.laser_drill_head.position.set(-0.35, scanY, 0.0);
            }
          }

          if (!isCure) {
            const pBad = snappyWindow(f, Math.round(90.6 * FPS), Math.round(97.7 * FPS));
            const [bhX, bhY] = projCQ(-0.82, 2.25, 0.0);
            if (pBad.a > 0.01) {
              for (let r = 0; r < 3; r++) {
                const ph = ((t * 1.2 + r / 3) % 1.0);
                fr.circle(bhX, bhY, lerp(36, 165, ph), { color: '#FF5A42', w: 3.5 * (1 - ph * 0.5), a: pBad.a * Math.sin(Math.PI * ph) });
              }
              drawBareLeader(fr, bhX, bhY, 470, 340, '壁厚磨薄至 0.4 mm -> 60 秒烧穿！', '0.4 mm Thin Wall -> Burns in 60s!', pBad, { align: 'r', color: '#FF8470' });
              drawFormulaPill(fr, W * 0.42, 112, '陶芯偏移 0.15 mm · 十万元单晶叶片直接报废！', '0.15 mm Ceramic Core Shift Scraps a $10k Blade!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pOk = snappyWindow(f, Math.round(98.6 * FPS), Math.round(111.5 * FPS));
            const scanY = 0.65 * Math.sin(t * 2.2);
            const [tipX, tipY] = projCQ(-2.08, 2.25 + scanY, 0.0);
            const [hitX, hitY] = projCQ(-0.52, 2.25 + scanY, 0.0);
            // Bright cyan ultrafast laser pulse beam drilling micro film holes!
            drawFlowPulses(fr, [[tipX, tipY], [hitX, hitY]], t * 2.6, '#76EEFF', 4, 8.5, 1.0);
            if (pOk.a > 0.01) {
              drawBareLeader(fr, tipX - 100, tipY - 30, 560, 285, '五轴超快激光钻 0.3 mm 微孔', 'Ultrafast Laser 0.3 mm Holes', pOk, { align: 'r', color: '#86E8FF', size: isEN() ? 33 : 36 });
              drawBareLeader(fr, hitX + 180, hitY + 20, 1365, 580, '工业 X-CT 全检壁厚 ±0.05 mm', 'X-Ray CT Wall QA ±0.05 mm', pOk, { align: 'l', color: '#8CF0C4', size: isEN() ? 33 : 36 });
              drawFormulaPill(fr, W * 0.44, 112, '石英陶芯定位 + 碱煮脱芯 + 超快激光 + CT 全检', 'Quartz Core + Caustic Leach + Ultrafast Laser + CT', pOk, { color: '#8CF0C4', fill: '#0F221A' });
            }
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (112.0 - 130.0s): 三代航发叶片同屏对比 ==================== */
        scene(fr, t, 112.0, 130.0, (_lt, sk) => {
          fr.sfx(113.2, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(118.4, 'step_chime', { idx: 2, pan: 0.0 });
          fr.sfx(124.2, 'confirm_chime', { pan: 0.45 });
          if (collecting) return;

          drawLayerHUD(fr, 5, '三代涡轮叶片进化', '3 Blade Generations', '同屏对比 · 耐温跃迁', 'Side-by-Side', sk);

          if (need3D) {
            useThree = true;
            const rot = lerp(-0.35, 0.35, seg(t, 112.0, 130.0));
            setOrtho(4.3, [0.0, 2.3, 18.0], [0.0, 2.0, 0.0]);
            PARTS.grain_poly_blade.visible = true;     PARTS.grain_poly_blade.position.set(-4.3, 0.0, 0.0);     PARTS.grain_poly_blade.rotation.set(0, rot, 0);
            PARTS.grain_columnar_blade.visible = true; PARTS.grain_columnar_blade.position.set(0.0, 0.0, 0.0);  PARTS.grain_columnar_blade.rotation.set(0, rot, 0);
            PARTS.grain_sx_blade.visible = true;       PARTS.grain_sx_blade.position.set(4.3, 0.0, 0.0);        PARTS.grain_sx_blade.rotation.set(0, rot, 0);
          }

          const items = [
            { cx: -4.3, trig: 113.2, cnT: '一代 · 等轴多晶', enT: 'Gen 1 · Equiaxed', cnS: '晶界密布 · 900°C', enS: 'Many Seams · 900°C', cnB: '早期喷气机 · 1× 寿命', enB: 'Early Jets · 1× Life', col: '#FF9484' },
            { cx:  0.0, trig: 118.4, cnT: '二代 · 定向柱晶', enT: 'Gen 2 · Columnar DS', cnS: '消除横晶界 · 1050°C', enS: 'Vertical Only · 1050°C', cnB: '中代军民机 · 4× 寿命', enB: 'Mid-Gen · 4× Life', col: '#FFD479' },
            { cx:  4.3, trig: 124.2, cnT: '三代 · 镍基单晶', enT: 'Gen 3 · Single Crystal', cnS: '零晶界 + 气膜 · 1700°C', enS: '0 Seams + Film · 1700°C', cnB: '现代旗舰航发 · 12× 寿命', enB: 'Modern Flagship · 12× Life', col: '#8CF0C4' },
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

        /* ==================== 第 6 层 (130.0 - 144.0s): 4 行硬账对照表 + 3 条制造红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '航发叶片硬账' : '单晶制造三铁律', isTbl ? 'Blade Ledger' : '3 SX Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 100, x1 = 1820, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 380, 860, 1340, x1];
            const headers = isEN()
              ? ['Metric', 'Equiaxed Poly', 'Columnar DS', 'Single Crystal SX']
              : ['硬核维度', '等轴多晶 (一代)', '定向柱晶 (二代)', '镍基单晶 (主角)'];
            const rows = isEN() ? [
              ['Gas Temp',    '900 – 1,050°C',   '1,150 – 1,350°C', '1,550 – 1,700°C (+Film)'],
              ['Boundaries',  'Dense 3D Seams',  'Vertical Only',   'ZERO Grain Boundaries'],
              ['Creep Life',  '1× Baseline',     '4× Longer',       '12×+ Extreme Endurance'],
              ['Unit Value',  '$500 – $1,200',   '$2,500 – $4,000', '$10,000+ (Gold-Grade)'],
            ] : [
              ['耐受燃气', '900 – 1,050°C',  '1,150 – 1,350°C', '1,550 – 1,700°C (+气膜)'],
              ['晶界缺陷', '密布三维晶界',   '仅剩纵向晶界',    '0 晶界 (整片单晶体)'],
              ['高温寿命', '1× 基准寿命',    '4× 蠕变寿命',     '12×+ 极限持久寿命'],
              ['单片身价', '数千元级',       '2 – 3 万元',      '5 – 10 万元 (比黄金贵)'],
            ];

            const pBox = snappyWindow(f, Math.round(130.2 * FPS), Math.round(137.15 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#D4A85C', w: 2.4 });
              fr.rect(cols[3], y0 + 2, cols[4] - cols[3], hdrH + 4 * rowH - 4, { fill: '#2B2214', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#281E12', a: 0.88 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 40,
                  color: c === 3 ? '#8CF0C4' : '#FFE094',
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
                      size: isEN() ? 31 : 35,
                      color: c === 0 ? '#F2CA78' : (c === 3 ? '#9EF5CE' : '#F2EAE0'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 137.20,
                cnT: '严控零杂晶缺陷', enT: 'Zero Stray Grains',
                cnB: '哪怕混入 1 颗杂晶立刻报废', enB: 'One stray grain scraps part',
                cnG: '拉曼/劳厄 X 射线晶向全检', enG: 'Laue X-ray crystal check',
              },
              {
                cx: 960, trig: 137.75,
                cnT: '壁厚锁死 ±0.05 mm', enT: 'Wall ±0.05 mm Max',
                cnB: '陶芯偏移 0.15 mm 必烧穿', enB: '0.15 mm shift burns blade',
                cnG: '工业 CT 全叶身三维测厚', enG: '3D X-ray CT wall audit',
              },
              {
                cx: 1570, trig: 138.30,
                cnT: '300+ 微孔流量全检', enT: '100% Airflow Test',
                cnB: '堵死 2 个微孔局部飙温熔毁', enB: '2 blocked holes melt edge',
                cnG: '超快激光钻孔 + 红外通气检', enG: 'Ultrafast laser + IR flow',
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
                  fr.rect(-175, -102, 350, 56, { r: 8, fill: '#1E2A26', color: '#48B8A2', w: 2.2 });
                  fr.text('[001] SINGLE CRYSTAL', 0, -74, { font: 'mono', size: 25, color: '#8CF0C4' });
                } else if (i === 1) {
                  fr.rect(-170, -102, 340, 56, { r: 8, fill: '#282016', color: '#FFD479', w: 2.2 });
                  fr.text('WALL 0.80 ± 0.05 mm', 0, -74, { font: 'mono', size: 26, color: '#FFE094' });
                } else {
                  fr.rect(-170, -102, 340, 56, { r: 8, fill: '#182630', color: '#68C4F0', w: 2.2 });
                  fr.text('300+ HOLES · 100% PASS', 0, -74, { font: 'mono', size: 24, color: '#86E8FF' });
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

          drawLayerHUD(fr, 7, '航发单晶速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['350°C Paradox', '1700°C gas > 1350°C alloy melt point; blade pulls 20 tons at 12k RPM'],
            ['Air-Armor 3×',  '600°C serpentine ducts + 0.3 mm film curtain + 0.2 mm YSZ ceramic'],
            ['Why Single?',   'Deletes 100% of horizontal grain seams that cause creep rupture'],
            ['Helix Trick',   '3 mm pig-tail selector forces 1 winning crystal at 3 mm/min pull'],
            ['Core Failure',  '0.15 mm core shift thins wall and burns through in 60 seconds'],
            ['3 Red Lines',   'Laue zero-stray crystal, X-ray CT ±0.05 mm wall, 100% IR airflow'],
          ] : [
            ['350°C 悖论', '燃气 1700°C 高出合金熔点 350°C，12000 转下扛 20 吨离心力'],
            ['三级保命',   '600°C 蛇形内冷 + 0.3 mm 气膜铠甲 + 0.2 mm 氧化锆涂层隔热'],
            ['为何单晶',   '彻底清零横向晶界，杜绝高温高应力下的晶界滑移蠕变断裂'],
            ['螺旋选晶',   '水冷铜激冷定向拉晶 + 3 mm 螺旋弯道淘汰杂晶，只留 1 颗单晶'],
            ['烧穿红线',   '内部陶芯偏移 0.15 mm 即刻壁厚失控，上机 60 秒烧穿报废'],
            ['出厂三检',   '劳厄 X 射线晶向零杂晶、CT 壁厚 ±0.05 mm、红外微孔流量全检'],
          ];

          const pBox = snappyPop(f, Math.round(144.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（单晶涡轮叶片硬核速查表）', 'Remember This — Single-Crystal Blade Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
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
          LAST_3D_T = t;
          LAST_USE_THREE = useThree;
        }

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
