/* -*- coding: utf-8 -*-
 * EP23 《均热板 VC：0.4 mm 薄铜片，凭什么把手机芯片压凉 20℃？ / Vapor Chamber (VC): How a 0.4 mm Copper Foil Cools Flagship Chips?》
 * Ultra-HD Bilingual Single-Pass PBR Master (Scheme A: 1080p60 L4 GPU WebGL2 -> 4K60 BT.709 Final Master)
 * - 100% CadQuery 2.8 B-Rep 17-part .glb assembly + toCreasedNormals(30°) + EdgesGeometry(28°)
 * - Benchmark-calibrated bright warm-amber studio lighting (exposure=1.48) + RoomEnvironment PBR reflections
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
  const keyLight = new THREE.DirectionalLight(0xFFF2DC, 2.20);
  keyLight.position.set(9.0, 15.0, 12.0);
  const fillLight = new THREE.DirectionalLight(0xC2D8F2, 1.24);
  fillLight.position.set(-11.0, 5.0, 11.0);
  const rimLight = new THREE.DirectionalLight(0xFFD27D, 1.58);
  rimLight.position.set(2.0, 10.0, -12.0);
  threeScene.add(ambLight, keyLight, fillLight, rimLight);

  const cadRoot = new THREE.Group();
  cadRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cadRoot);

  // 语义化热工材质库（纯紫铜箔 / 烧结多孔吸液芯 / 翠绿主板 / 炽热 SoC / 石墨炭黑 / 塌陷警报红铜）
  const MATS = {
    pcbDark:     new THREE.MeshPhysicalMaterial({ color: 0x26644E, roughness: 0.36, metalness: 0.12, clearcoat: 0.45 }),
    socHot:      new THREE.MeshPhysicalMaterial({ color: 0xE85A42, emissive: 0x8F1C0C, emissiveIntensity: 0.65, roughness: 0.28, metalness: 0.35 }),
    solidCu:     new THREE.MeshPhysicalMaterial({ color: 0xCE7E4C, roughness: 0.34, metalness: 0.78, clearcoat: 0.22 }),
    vcCopper:    new THREE.MeshPhysicalMaterial({ color: 0xE6945A, roughness: 0.24, metalness: 0.84, clearcoat: 0.30 }),
    vcCopperTop: new THREE.MeshPhysicalMaterial({ color: 0xF0AC6C, roughness: 0.22, metalness: 0.86, clearcoat: 0.34 }),
    wickTeal:    new THREE.MeshPhysicalMaterial({ color: 0x42B8A0, roughness: 0.52, metalness: 0.42, clearcoat: 0.16 }), // 语义青绿区分多孔毛细吸液芯
    pillarGold:  new THREE.MeshPhysicalMaterial({ color: 0xF4CA68, roughness: 0.20, metalness: 0.88, clearcoat: 0.32 }), // 暖金微蚀刻支撑柱
    collapseRed: new THREE.MeshPhysicalMaterial({ color: 0xE66454, roughness: 0.32, metalness: 0.56, clearcoat: 0.25 }), // 真空塌陷警报红
    graphite:    new THREE.MeshPhysicalMaterial({ color: 0x48505E, roughness: 0.30, metalness: 0.50, clearcoat: 0.28 }),
    heatpipeCu:  new THREE.MeshPhysicalMaterial({ color: 0xDC8C54, roughness: 0.24, metalness: 0.84, clearcoat: 0.30 }),
    vcHeroTeal:  new THREE.MeshPhysicalMaterial({ color: 0x4AC2A4, roughness: 0.24, metalness: 0.68, clearcoat: 0.34 }),
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xF0D28C, transparent: true, opacity: 0.48 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x12100E, transparent: true, opacity: 0.80 });

  const PART_MAT_MAP = {
    vc_pcb_base:          MATS.pcbDark,
    vc_soc_chip:          MATS.socHot,
    solid_copper_plate:   MATS.solidCu,
    vc_bottom_plate:      MATS.vcCopper,
    vc_wick_layer:        MATS.wickTeal,
    vc_micro_pillars:     MATS.pillarGold,
    vc_seal_wall:         MATS.vcCopper,
    vc_top_cover:         MATS.vcCopperTop,
    cut_vc_bottom:        MATS.vcCopper,
    cut_vc_soc:           MATS.socHot,
    cut_vc_wick:          MATS.wickTeal,
    cut_vc_pillars:       MATS.pillarGold,
    cut_vc_endwalls:      MATS.vcCopper,
    cut_vc_top_flat:      MATS.vcCopperTop,
    cut_vc_top_collapsed: MATS.collapseRed,
    king_graphite:        MATS.graphite,
    king_heatpipe:        MATS.heatpipeCu,
    king_vc_unit:         MATS.vcHeroTeal,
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
    [0.3,  3.1, '旗舰手机芯片满载 15 瓦，为什么用纯铜压不住？', '纯铜压不住', 'Why can solid copper not cool a 15 W phone chip?', 'solid copper'],
    [3.2,  6.2, '实心铜导热慢半拍，芯片局部飙上 95 度直接降频', '飙上 95 度', 'Solid copper traps a 95°C hotspot—throttling the CPU', '95°C hotspot'],
    [6.4,  9.5, '而换上 0.4 毫米超薄均热板，全板半秒瞬时均温', '半秒瞬时均温', 'Swap to a 0.4 mm Vapor Chamber: instant even spread', '0.4 mm Vapor Chamber'],
    [9.6, 12.2, '等效导热率高达纯铜 15 倍，而且零耗电零噪音', '纯铜 15 倍', '15× copper conductivity—zero power, zero noise', '15× copper'],
    [12.3,15.0, '今天剖开 0.4 mm 薄铜片：均热板 VC', '均热板 VC', 'Inside the 0.4 mm copper foil: Vapor Chamber (VC)', 'Vapor Chamber'],

    [15.6,19.4, '切开这片薄铜，里面竟藏着一套微型相变工厂', '微型相变工厂', 'Slice open 0.4 mm copper: a micro phase-change factory', 'phase-change factory'],
    [19.6,23.6, '上下是 0.08 mm 铜箔，四周激光扩散焊死成真空腔', '真空腔', '0.08 mm copper foils, laser-bonded into a vacuum cavity', 'vacuum cavity'],
    [23.8,28.4, '内壁铺满烧结铜粉微孔吸液芯，并灌入几滴纯水', '吸液芯', 'Sintered copper-powder wick lines the walls with pure water', 'Sintered copper-powder'],
    [28.6,33.6, '中央布满微蚀刻铜支撑柱，撑起中空蒸汽高速通道', '微蚀刻铜支撑柱', 'Micro-etched copper pillars hold open the vapor tunnel', 'Micro-etched copper pillars'],

    [34.6,38.8, '看透 180° 侧剖：四步相变循环一秒把热搬走', '四步相变循环', '180° side cutaway: four-step phase-change loop', 'four-step phase-change'],
    [39.0,43.8, '第一步蒸发：真空下水 35 度就沸腾，狂吞汽化潜热', '35 度就沸腾', 'Step 1 — Boil: vacuum drops boiling point to 35°C!', '35°C'],
    [44.0,48.8, '第二步扩散：热蒸汽以近音速冲向整板低温角落', '近音速冲向', 'Step 2 — Spread: vapor rushes across the empty cavity', 'vapor rushes'],
    [49.0,53.6, '第三步冷凝：蒸汽碰顶壳放热液化，热量铺满整机', '放热液化', 'Step 3 — Condense: vapor dumps heat into the cool lid', 'dumps heat'],
    [53.8,57.8, '第四步毛细回流：吸液芯零耗电吸回芯片，永动循环', '毛细回流', 'Step 4 — Wick back: capillary force pulls liquid home', 'capillary force'],

    [58.6,63.8, '为什么必须抽真空？又为什么绝不能省支撑柱？', '绝不能省支撑柱', 'Why pull a vacuum—and why never skip inner pillars?', 'never skip inner pillars'],
    [64.0,69.8, '腔内真空腔外大气压，每平米要扛 10 吨重压！', '10 吨重压', 'Atmospheric pressure crushes a vacuum at 10 tons/m²!', '10 tons/m²'],
    [70.2,76.4, '少了微米铜柱，0.08 mm 铜箔瞬间抽瘪堵死蒸汽道', '瞬间抽瘪', 'Without pillars, 0.08 mm foil buckles flat and dies!', 'buckles flat'],
    [76.6,83.4, '抽至 5 kPa 真空 + 柱阵顶住，35°C 秒启热交换', '5 kPa 真空', '5 kPa vacuum + pillar array unlocks 35°C rapid cooling', '5 kPa vacuum'],

    [84.6,90.6, '均热板最怕哪种翻车？芯片过猛把热区瞬间烧干！', '瞬间烧干', 'Worst VC failure? Dry-out when heat outruns liquid return', 'Dry-out'],
    [90.8,97.4, '单层粗网毛细力太弱，水来不及回流，热端干烧飙温', '热端干烧飙温', 'Coarse mesh starves the hotspot—temperature skyrockets!', 'temperature skyrockets'],
    [98.2,104.8, '解药是铜网 + 烧结铜粉复合芯：粗道跑水、细孔强吸', '复合芯', 'Cure: mesh + sintered powder composite wick boosts flow', 'composite wick'],
    [105.0,111.6, '配毫克级精准注水与 10^-9 级激光封尾，十年不失效', '毫克级精准注水', 'Milligram dosing + laser pinch-off lasts 10+ years', 'Milligram dosing'],

    [112.6,118.2, '石墨片、铜热管、均热板，三大散热方案怎么选？', '三大散热方案', 'Graphite vs Heat Pipe vs Vapor Chamber: how to choose?', 'how to choose'],
    [118.4,124.2, '石墨最薄但只扛几瓦，热管是一维线传，专攻笔电', '一维线传', 'Graphite: ultra-thin low watt · Heat Pipe: 1D line cool', '1D line cool'],
    [124.4,129.8, '均热板是二维面扩散，0.4 mm 超薄轻松压住旗舰芯', '二维面扩散', 'Vapor Chamber spreads heat in 2D across 0.4 mm foils', '2D across 0.4 mm'],

    [130.6,137.0, '四行硬账看懂：导热率、厚度、功率上限与成本', '四行硬账', 'Four metrics: conductivity, thickness, power, cost', 'Four metrics'],
    [137.4,143.6, '用好 VC 守住三条红线：防折压、控漏率、排气泡', '三条红线', 'Three rules: no bend crush, zero leak, bubble-free TIM', 'Three rules'],

    [144.4,149.8, '把这六条均热板 VC 热设计硬核铁律装进口袋', '六条均热板', 'Keep these six Vapor Chamber thermal design rules', 'six Vapor Chamber'],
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
      meta: { episode: 'ep23_vapor_chamber', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
      draw(fr, t) {
        const f = fr.frame;
        const collecting = !!fr.collecting;
        const dip = dips(t, [15.0, 34.0, 58.0, 84.0, 112.0, 130.0, 144.0], 0.42);
        const need3D = (!collecting && t !== LAST_3D_T);
        let useThree = (!collecting && t === LAST_3D_T) ? LAST_USE_THREE : false;
        if (need3D) {
          hideAllParts();
          keyLight.intensity = 2.20;
          keyLight.position.set(9.0, 15.0, 12.0);
          ambLight.intensity = 0.92;
        }

        /* ==================== 开场钩子 (0.0 - 15.0s): 纯铜热点 vs 均热板瞬时均温 ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.6, 'boil_hiss', { dur: 2.8 });
          fr.sfx(3.2, 'warn_impact', {});
          fr.sfx(6.6, 'vapor_whoosh', { dur: 3.0 });
          fr.sfx(7.4, 'confirm_chime', {});
          fr.sfx(12.2, 'chord', { gain: 0.92 });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              useThree = true;
              keyLight.intensity = 1.25;
              keyLight.position.set(14.0, 8.5, 11.0);
              ambLight.intensity = 0.72;
              const yaw = lerp(-0.28, 0.22, E.io3(seg(t, 0.0, 6.2)));
              setOrtho(4.7, [18 * Math.sin(yaw), 11.5, 18 * Math.cos(yaw)], [0.0, 0.1, 0.0]);
              PARTS.vc_pcb_base.visible = true;
              PARTS.vc_soc_chip.visible = true;
              PARTS.solid_copper_plate.visible = true;
            } else if (t < 12.2) {
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const ex = E.io3(seg(t, 6.8, 10.6));
              keyLight.intensity = lerp(1.25, 2.05, ex);
              keyLight.position.set(lerp(14.0, 9.0, ex), lerp(8.5, 15.0, ex), 12.0);
              ambLight.intensity = lerp(0.72, 0.90, ex);
              const yaw = lerp(-0.35, 0.30, E.io3(p));
              setOrtho(lerp(4.9, 5.8, ex), [18 * Math.sin(yaw), 11.2, 18 * Math.cos(yaw)], [0.0, 0.55, 0.0]);
              PARTS.vc_pcb_base.visible = true;    PARTS.vc_pcb_base.position.set(0, 0, -0.45 * ex);
              PARTS.vc_soc_chip.visible = true;    PARTS.vc_soc_chip.position.set(0, 0, -0.22 * ex);
              PARTS.vc_bottom_plate.visible = true;
              PARTS.vc_wick_layer.visible = true;  PARTS.vc_wick_layer.position.set(0, 0, 0.45 * ex);
              PARTS.vc_micro_pillars.visible = true; PARTS.vc_micro_pillars.position.set(0, 0, 0.95 * ex);
              PARTS.vc_seal_wall.visible = true;   PARTS.vc_seal_wall.position.set(0, 0, 0.95 * ex);
              PARTS.vc_top_cover.visible = true;   PARTS.vc_top_cover.position.set(0, 0, 1.55 * ex);
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(3.0 * FPS), Math.round(6.1 * FPS));
            const [hx, hy] = projCQ(-2.2, 0.0, 0.78);
            if (pBad.a > 0.01) {
              for (let r = 0; r < 3; r++) {
                const ph = ((t * 1.1 + r / 3) % 1.0);
                fr.circle(hx, hy, lerp(48, 220, ph), { color: '#FF5A42', w: 3.6 * (1 - ph * 0.55), a: pBad.a * Math.sin(Math.PI * ph) * 0.9 });
              }
              fr.text('95°C', hx, hy, { font: 'mono', size: 48, color: '#FFE0C8', shadow: 0.95, a: pBad.a });
              drawFormulaPill(fr, W * 0.5, 148, '纯铜导热 400 W/m·K：局部聚热 95°C 降频！', 'Solid Copper (400 W/m·K): 95°C Hotspot Throttles!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(7.4 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 128, '0.4 mm 均热板 VC：等效 5,000+ W/m·K 瞬时均温', '0.4 mm Vapor Chamber: 5,000+ W/m·K Instant Spread', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('均热板 VC', 'VAPOR CHAMBER'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 124 : 154, track: isEN() ? 8 : 16, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 320, 548, W * 0.5 + 320, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('真空相变 · 烧结吸液芯 · 微蚀刻支撑柱 · 零耗电超导热', 'Vacuum Phase-Change · Sintered Wick · Micro-Pillars'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 35 : 40, track: 3, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 拆解 0.4mm 五层真空三明治 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(19.6, 'witness_tick', { pan: -0.35 });
          fr.sfx(23.8, 'witness_tick', { pan: 0.35 });
          fr.sfx(28.6, 'witness_tick', { pan: -0.35 });
          fr.sfx(30.4, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 1, '0.4 mm 内部五层结构', '0.4 mm 5-Layer Stack', '放大示意 · 竖向展开', 'Enlarged · Exploded', sk);

          const ex = E.io3(seg(t, 15.8, 18.8)) * (1 - 0.45 * E.io3(seg(t, 31.0, 33.5)));
          const yaw = lerp(0.45, 0.18, seg(t, 15.0, 34.0));
          if (need3D) {
            useThree = true;
            setOrtho(6.1, [18 * Math.sin(yaw), 10.8, 18 * Math.cos(yaw)], [0.0, 0.95, 0.0]);
            PARTS.vc_pcb_base.visible = true;      PARTS.vc_pcb_base.position.set(0, 0, -0.50 * ex);
            PARTS.vc_soc_chip.visible = true;      PARTS.vc_soc_chip.position.set(0, 0, -0.22 * ex);
            PARTS.vc_bottom_plate.visible = true;
            PARTS.vc_wick_layer.visible = true;    PARTS.vc_wick_layer.position.set(0, 0, 0.55 * ex);
            PARTS.vc_micro_pillars.visible = true; PARTS.vc_micro_pillars.position.set(0, 0, 1.15 * ex);
            PARTS.vc_seal_wall.visible = true;     PARTS.vc_seal_wall.position.set(0, 0, 1.15 * ex);
            PARTS.vc_top_cover.visible = true;     PARTS.vc_top_cover.position.set(0, 0, 1.85 * ex);
          }

          const p1 = snappyWindow(f, Math.round(19.6 * FPS), Math.round(33.2 * FPS));
          const p2 = snappyWindow(f, Math.round(23.8 * FPS), Math.round(33.2 * FPS));
          const p3 = snappyWindow(f, Math.round(28.6 * FPS), Math.round(33.2 * FPS));
          const p4 = snappyWindow(f, Math.round(30.4 * FPS), Math.round(33.2 * FPS));

          const [topX, topY] = projCQ(-4.4, 0, 1.10 + 1.85 * ex);
          const [pilX, pilY] = projCQ(3.2, 0, 0.72 + 1.15 * ex);
          const [wckX, wckY] = projCQ(-4.0, 0, 0.34 + 0.55 * ex);
          const [tailX, tailY] = projCQ(5.5, 0, 0.08);
          const [socX, socY] = projCQ(-2.2, 0, -0.30 - 0.22 * ex);

          drawBareLeader(fr, topX, topY, 360, 225, '0.08 mm 蚀刻铜上盖', '0.08 mm Copper Lid', p1, { align: 'r', color: '#FFD479' });
          drawBareLeader(fr, pilX, pilY, 1525, 290, '微蚀刻铜支撑柱阵', 'Etched Micro-Pillars', p3, { align: 'l', color: '#FFE094' });
          drawBareLeader(fr, wckX, wckY, 360, 445, '烧结铜粉毛细吸液芯', 'Sintered Capillary Wick', p2, { align: 'r', color: '#8CF0C4' });
          drawBareLeader(fr, tailX, tailY, 1525, 560, '真空抽气激光封尾', 'Vacuum Laser Pinch-Off', p1, { align: 'l', color: '#FFA47A' });
          drawBareLeader(fr, socX, socY, 360, 665, '旗舰 SoC 热源芯片', 'Flagship SoC Heat Source', p2, { align: 'r', color: '#FF8470' });
          drawFormulaPill(fr, W * 0.5, 108, '总厚仅 0.4 mm · 内藏 5 kPa 真空相变微腔', 'Only 0.4 mm Thick · 5 kPa Vacuum Phase-Change Cavity', p4);
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 180° 正交侧剖 — 四步相变循环 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(39.0, 'boil_hiss', { dur: 3.0 });
          fr.sfx(44.0, 'vapor_whoosh', { dur: 3.8 });
          fr.sfx(49.2, 'caliper_ping', { pitch: 'E6', pan: 0.35 });
          fr.sfx(53.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '四步相变传热循环', '4-Step Phase-Change Loop', '180° 正交侧剖', '180° Side Cutaway', sk);

          if (need3D) {
            useThree = true;
            setOrtho(3.9, [0.0, 2.2, 22.0], [0.0, 0.92, 0.0]);
            PARTS.cut_vc_soc.visible = true;
            PARTS.cut_vc_bottom.visible = true;
            PARTS.cut_vc_wick.visible = true;
            PARTS.cut_vc_pillars.visible = true;
            PARTS.cut_vc_endwalls.visible = true;
            PARTS.cut_vc_top_flat.visible = true;
          }

          const [evX, evY] = projCQ(-3.1, 0.2, 0.72);
          const [vpLX, vpY] = projCQ(-3.1, 0.2, 1.56);
          const [vpRX] = projCQ(4.1, 0.2, 1.56);
          const [wkRX, wkY] = projCQ(4.1, 0.2, 0.53);
          const [wkLX] = projCQ(-3.1, 0.2, 0.53);

          // 1. 蒸汽上升与高速向右铺开（金红热蒸汽流）
          const vapA = fade(t, 38.8, 57.6, 0.3, 0.3);
          if (vapA > 0.02) {
            drawFlowPulses(fr, [[evX, evY], [vpLX, vpY], [vpRX, vpY]], t * 0.65, '#FF9664', 7, 9.5, vapA);
          }
          // 2. 冷凝下降 + 吸液芯青绿毛细回流（向右端冷凝 -> 沿底芯吸回热端！）
          const liqA = fade(t, 48.8, 57.6, 0.3, 0.3);
          if (liqA > 0.02) {
            drawFlowPulses(fr, [[vpRX, vpY + 8], [wkRX, wkY], [wkLX, wkY]], t * 0.48, '#6CEAC0', 7, 8.5, liqA);
          }

          const p1 = snappyWindow(f, Math.round(39.0 * FPS), Math.round(57.4 * FPS));
          const p2 = snappyWindow(f, Math.round(44.0 * FPS), Math.round(57.4 * FPS));
          const p3 = snappyWindow(f, Math.round(49.0 * FPS), Math.round(57.4 * FPS));
          const p4 = snappyWindow(f, Math.round(53.8 * FPS), Math.round(57.4 * FPS));

          drawBareLeader(fr, evX, evY - 22, 420, 265, '① 35°C 真空沸腾吸潜热', '1. 35°C Vacuum Boiling', p1, { align: 'r', color: '#FF9A68' });
          drawBareLeader(fr, (vpLX + vpRX) * 0.5, vpY - 24, 1280, 255, '② 热蒸汽近音速扩散', '2. Rapid Vapor Spread', p2, { align: 'l', color: '#FFD479' });
          drawBareLeader(fr, wkRX, wkY + 28, 1405, 745, '③ 碰冷壳冷凝放热', '3. Condense & Dump Heat', p3, { align: 'l', color: '#8CF0C4' });
          drawBareLeader(fr, (wkLX + wkRX) * 0.5 + 80, wkY + 22, 980, 795, '④ 烧结芯毛细力零耗电回流', '4. Capillary Liquid Return', p4, { align: 'c', color: '#7CE6B8' });
          drawFormulaPill(fr, W * 0.5, 128, '汽化潜热 2260 kJ/kg · 传热效率碾压纯铜 15×', 'Latent Heat 2260 kJ/kg · 15× Faster than Copper', p4, { color: '#8CF0C4', fill: '#0F221A' });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 大气压 10 吨/㎡ 抽瘪翻车 -> 微铜柱顶住解药 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.2, 'crush_thud', {});
          fr.sfx(70.4, 'warn_impact', {});
          fr.sfx(76.4, 'hinge_slide', {});
          fr.sfx(77.4, 'confirm_chime', {});
          if (collecting) return;

          const isFixed = (t >= 76.2);
          drawLayerHUD(
            fr, 3,
            isFixed ? '微铜柱顶住 10 吨重压' : '省掉支撑柱：真空抽瘪！',
            isFixed ? 'Micro-Pillars Hold 10t/m²' : 'No Pillars: Vacuum Collapse!',
            '180° 正交侧剖',
            '180° Side Cutaway',
            sk
          );

          if (need3D) {
            useThree = true;
            setOrtho(3.9, [0.0, 2.2, 22.0], [0.0, 0.92, 0.0]);
            PARTS.cut_vc_soc.visible = true;
            PARTS.cut_vc_bottom.visible = true;
            PARTS.cut_vc_wick.visible = true;
            PARTS.cut_vc_endwalls.visible = true;
            if (!isFixed) {
              PARTS.cut_vc_top_collapsed.visible = true;
            } else {
              PARTS.cut_vc_pillars.visible = true;
              PARTS.cut_vc_top_flat.visible = true;
            }
          }

          if (!isFixed) {
            const pBad = snappyWindow(f, Math.round(64.0 * FPS), Math.round(75.8 * FPS));
            const [cx, topY] = projCQ(0.0, 0.2, 1.35);
            if (pBad.a > 0.01) {
              // 3 道粗红大气压向下挤压箭头！
              drawForceArrow(fr, cx - 220, 248, cx - 220, topY - 40, '#FF5E4D', pBad.a, 6.2);
              drawForceArrow(fr, cx,       248, cx,       topY + 10, '#FF5E4D', pBad.a, 6.8);
              drawForceArrow(fr, cx + 220, 248, cx + 220, topY - 40, '#FF5E4D', pBad.a, 6.2);
              fr.text(L('大气压 101 kPa ≈ 10 吨/m² 往下压！', '101 kPa Atmosphere = 10 tons/m² Crush!'), cx, 206, {
                font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FF9484', a: pBad.a, shadow: 0.9,
              });
              drawFormulaPill(fr, W * 0.5, 118, '无支撑柱：0.08 mm 铜箔抽瘪堵死蒸汽通道！', 'No Pillars: 0.08 mm Foil Collapses & Blocks Vapor!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pOk = snappyWindow(f, Math.round(76.6 * FPS), Math.round(83.5 * FPS));
            const [px, py] = projCQ(1.8, 0.2, 1.28);
            if (pOk.a > 0.01) {
              fr.circle(px, py, 56 * pOk.s, { color: '#7CE6B8', w: 4.0, a: pOk.a, glow: 12 });
              drawBareLeader(fr, px + 34, py - 24, 1385, 290, '微蚀刻铜柱阵硬顶大气压', 'Micro-Pillar Support Grid', pOk, { align: 'l', color: '#FFE094' });
              drawFormulaPill(fr, W * 0.5, 128, '5 kPa 真空 + 柱阵支撑 · 35°C 秒启热交换', '5 kPa Vacuum + Pillars · Instant 35°C Phase Change', pOk, { color: '#8CF0C4', fill: '#0F221A' });
            }
          }
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 112.0s): 烧干 Dry-Out 翻车 -> 复合吸液芯 + 毫克注水 ==================== */
        scene(fr, t, 84.0, 112.0, (_lt, sk) => {
          fr.sfx(85.0, 'boil_hiss', { dur: 3.2 });
          fr.sfx(90.8, 'warn_impact', {});
          fr.sfx(98.2, 'hinge_slide', {});
          fr.sfx(104.8, 'confirm_chime', {});
          if (collecting) return;

          const isCure = (t >= 98.0);
          drawLayerHUD(
            fr, 4,
            isCure ? '复合吸液芯 + 毫克注水' : '最大翻车：热区烧干 Dry-Out',
            isCure ? 'Composite Wick + mg Dose' : 'Failure: Hotspot Dry-Out',
            '180° 正交侧剖',
            '180° Side Cutaway',
            sk
          );

          if (need3D) {
            useThree = true;
            setOrtho(3.9, [0.0, 2.2, 22.0], [0.0, 0.92, 0.0]);
            PARTS.cut_vc_soc.visible = true;
            PARTS.cut_vc_bottom.visible = true;
            PARTS.cut_vc_wick.visible = true;
            PARTS.cut_vc_pillars.visible = true;
            PARTS.cut_vc_endwalls.visible = true;
            PARTS.cut_vc_top_flat.visible = true;
          }

          const [hx, hy] = projCQ(-3.1, 0.2, 0.54);
          const [rx, ry] = projCQ(3.8, 0.2, 0.54);

          if (!isCure) {
            const pDry = snappyWindow(f, Math.round(90.6 * FPS), Math.round(97.7 * FPS));
            // 仅右半边有青绿液流，左半边热端彻底干涸爆红！
            drawFlowPulses(fr, [[rx, ry], [(hx + rx) * 0.55, ry]], t * 0.32, '#6CEAC0', 4, 8, 0.85);
            if (pDry.a > 0.01) {
              fr.circle(hx, hy, 78 * pDry.s, { color: '#FF5A42', w: 4.5, a: pDry.a, glow: 14 });
              drawBareLeader(fr, hx, hy - 52, 460, 270, '回流断供 → 芯片区干烧！', 'Dry Zone -> Temp Spike!', pDry, { align: 'r', color: '#FF8470' });
              drawFormulaPill(fr, W * 0.5, 128, '单层粗网毛细力不足：高功耗下触发烧干失效', 'Coarse Mesh Starves Under High Heat Flux (Dry-Out)', pDry, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pOk = snappyWindow(f, Math.round(98.6 * FPS), Math.round(111.5 * FPS));
            drawFlowPulses(fr, [[hx, hy - 140], [rx, hy - 140]], t * 0.72, '#FFD479', 6, 9, 1.0);
            drawFlowPulses(fr, [[rx, ry], [hx, ry]], t * 0.72, '#6CEAC0', 8, 9, 1.0);
            if (pOk.a > 0.01) {
              drawBareLeader(fr, (hx + rx) * 0.5 + 160, ry + 26, 1160, 795, '铜网粗道高速输水 + 烧结铜粉微孔强吸液', 'Mesh Highway + Sintered Powder High-Capillary Pull', pOk, { align: 'c', color: '#8CF0C4' });
              drawFormulaPill(fr, W * 0.5, 128, '复合吸液芯 + ±5 mg 精准注水 · 十年零失效', 'Composite Wick + ±5 mg Precision Dosing · 10+ Yr', pOk, { color: '#8CF0C4', fill: '#0F221A' });
            }
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (112.0 - 130.0s): 三大散热方案同屏对比 ==================== */
        scene(fr, t, 112.0, 130.0, (_lt, sk) => {
          fr.sfx(113.2, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(118.4, 'step_chime', { idx: 2, pan: 0.0 });
          fr.sfx(124.2, 'step_chime', { idx: 4, pan: 0.45 });
          fr.sfx(126.4, 'confirm_chime', { pan: 0.45 });
          if (collecting) return;

          drawLayerHUD(fr, 5, '三大散热方案对比', '3 Thermal Solutions', '同屏对比 · 结构形态', 'Side-by-Side', sk);

          const rot = Math.sin(seg(t, 112.0, 130.0) * Math.PI) * 0.18;
          if (need3D) {
            useThree = true;
            setOrtho(4.75, [0.0, 10.5, 15.5], [0.0, 0.25, 0.0]);
            PARTS.king_graphite.visible = true; PARTS.king_graphite.position.set(-4.5, 0, 0); PARTS.king_graphite.rotation.set(0, 0, rot);
            PARTS.king_heatpipe.visible = true; PARTS.king_heatpipe.position.set(0.0, 0, 0);  PARTS.king_heatpipe.rotation.set(0, 0, rot);
            PARTS.king_vc_unit.visible = true;  PARTS.king_vc_unit.position.set(4.5, 0, 0);  PARTS.king_vc_unit.rotation.set(0, 0, rot);
          }

          const kings = [
            { cx: -4.5, dx: -24, trig: 113.2, cnT: '石墨导热片', enT: 'Graphite Sheet', cnS: '0.05 mm · 仅扛 3 W', enS: '0.05 mm · ~3 W Cap', cnV: '超薄便宜 · 中低端机', enV: 'Ultra-Thin · Low Power', col: '#D4D8E0', ok: false },
            { cx:  0.0, dx:   0, trig: 118.4, cnT: '铜热管 Heat Pipe', enT: 'Copper Heat Pipe', cnS: '1D 线传 · 2–4 mm', enS: '1D Line · 2–4 mm', cnV: '点到点搬热 · 笔电显卡', enV: 'Point-to-Point · Laptops', col: '#FFA47A', ok: false },
            { cx:  4.5, dx:  24, trig: 124.2, cnT: '均热板 VC', enT: 'Vapor Chamber', cnS: '2D 面传 · 0.4 mm', enS: '2D Plane · 0.4 mm', cnV: '5000+ W/m·K · 旗舰首选', enV: '5000+ W/m·K · Flagships', col: '#8CF0C4', ok: true },
          ];
          kings.forEach((k) => {
            const p = snappyPop(f, Math.round(k.trig * FPS));
            const [sx] = projCQ(k.cx, 0, 0.2);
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
              fr.text(L(k.cnV, k.enV), lx, 780, { font: 'sansm', size: isEN() ? 31 : 35, color: k.col, shadow: 0.85 });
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

          const isTbl = (t < 137.15);
          drawLayerHUD(fr, 6, isTbl ? '散热指标对照' : 'VC 工程三红线', isTbl ? 'Thermal Matrix' : '3 VC DFM Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 100, x1 = 1820, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 380, 860, 1340, x1];
            const headers = isEN()
              ? ['Metric', 'Graphite Sheet', 'Heat Pipe (1D)', 'Vapor Chamber (2D)']
              : ['硬核维度', '石墨导热片', '铜热管 (1D)', '均热板 VC (2D 主角)'];
            const rows = isEN() ? [
              ['Conductivity', '1,200 – 1,800 W/m·K', '3,000 – 8,000 W/m·K', '5,000 – 15,000 W/m·K'],
              ['Thickness',    '0.03 – 0.10 mm',      '1.5 – 4.0 mm',        '0.30 – 0.45 mm Ultra-Thin'],
              ['Heat Flow',    '2D Passive Spread',   '1D Linear Tube',      '2D Omni Phase-Change'],
              ['Best Device',  'Mid-Range Phones',    'Laptops / Towers',    'Flagship SoCs / AI GPUs'],
            ] : [
              ['等效导热', '1,200 – 1,800 W/m·K', '3,000 – 8,000 W/m·K', '5,000 – 15,000 W/m·K'],
              ['典型厚度', '0.03 – 0.10 mm',      '1.5 – 4.0 mm',        '0.30 – 0.45 mm 极薄'],
              ['传热维度', '二维平面传导',        '一维点到点线传',    '二维全向相变均温'],
              ['主力场景', '轻薄低功耗手机',      '笔记本 / 显卡散热', '旗舰手机 / AI 算力卡'],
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
                cnT: '严禁折弯压塌腔体', enT: 'Never Bend or Crush',
                cnB: '压瘪蒸汽通道立刻丧失相变', enB: 'Crushed core kills vapor flow',
                cnG: '全平面刚性贴合中框避让', enG: 'Keep flat on rigid midframe',
              },
              {
                cx: 960, trig: 137.75,
                cnT: '氦检漏率 < 10^-9', enT: 'Helium Leak < 10^-9',
                cnB: '微漏进空气直接堵死冷端', enB: 'Tiny air leak stalls cooling',
                cnG: '扩散焊封边 + 真空老化全检', enG: 'Diffusion weld + burn-in QA',
              },
              {
                cx: 1570, trig: 138.30,
                cnT: '热界面严禁夹气泡', enT: 'Zero Air Gaps in TIM',
                cnB: '空气热阻比硅脂高 200 倍', enB: 'Air blocks heat 200× worse',
                cnG: '高导热硅脂均匀满覆芯片', enG: 'Uniform TIM coverage on die',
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
                  fr.rect(-175, -102, 350, 22, { r: 4, fill: '#48B8A2' });
                  fr.text('0.40 mm FLAT', 0, -56, { font: 'mono', size: 28, color: '#FFE094' });
                } else if (i === 1) {
                  fr.rect(-170, -108, 340, 70, { r: 10, fill: '#1B2A26', color: '#48B8A2', w: 2.5 });
                  fr.text('5 kPa VACUUM', 0, -73, { font: 'mono', size: 30, color: '#8CF0C4' });
                } else {
                  fr.rect(-160, -118, 320, 16, { fill: '#FFD479' });
                  fr.rect(-160, -48, 320, 22, { fill: '#E85A42' });
                  fr.text('TIM FULL CONTACT', 0, -75, { font: 'mono', size: 26, color: '#9EF5CE' });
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
            ['Core Physics', 'Vacuum drops boiling point to 35°C; latent heat carries 15× copper'],
            ['4-Step Loop',  'Boil at die -> Rapid vapor spread -> Condense -> Wick return'],
            ['Micro-Pillars','Internal etched copper columns resist 10 tons/m² air crush'],
            ['Anti Dry-Out', 'Mesh + sintered powder composite wick + ±5 mg precision water'],
            ['When to Pick', 'Flagship phones & AI GPUs needing 0.4 mm 2D rapid spreading'],
            ['3 Red Lines',  'Never crush cavity, pass 10^-9 leak test, zero TIM air bubbles'],
          ] : [
            ['核心原理', '5 kPa 真空让水 35°C 沸腾，汽化潜热等效导热超纯铜 15 倍'],
            ['四步闭环', '热端沸腾吸热 → 近音速扩散 → 顶壳冷凝放热 → 毛细零耗电回流'],
            ['防塌支撑', '内部微蚀刻铜支撑柱阵硬顶 10 吨/m² 大气压，绝不抽瘪'],
            ['防烧干解药', '铜网 + 烧结铜粉复合吸液芯 + ±5 mg 毫克级精准注水'],
            ['选型分工', '低功耗选石墨、一维远传选热管、0.4 mm 高功耗旗舰必选 VC'],
            ['工程红线', '严禁弯折压塌腔体、氦检漏率 <10^-9、导热硅脂排净气泡'],
          ];

          const pBox = snappyPop(f, Math.round(144.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（均热板 VC 热设计速查表）', 'Remember This — Vapor Chamber Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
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
