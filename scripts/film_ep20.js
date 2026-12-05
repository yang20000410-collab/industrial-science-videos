/* -*- coding: utf-8 -*-
 * EP20 《PCBA 为什么分两层、四层、六层？ / Why Do PCBs Have 2, 4, 6+ Layers?》
 * Ultra-HD Bilingual Single-Pass PBR Master (Benchmark-Calibrated Bright Warm-Gold Studio!)
 * 1. 一核建模：100% 加载 CadQuery 2.8 B-Rep 精密导出之 28 个 .glb 零件，全网格经 toCreasedNormals(30°) + EdgesGeometry(28°)
 * 2. 一渲双混（宪法 2.3）：同一时间戳 t 下 1.35x 超采样 WebGL (2592×1458) 仅渲染 1 次，直接复用绘制 CN / EN 两套 2D 矢量叠层
 * 3. 标杆级通透明亮光效：exposure=1.48 + 暖棕琥珀影棚地平线与中心背晕 + 明亮金属/铜箔/翠绿 FR-4 反照率
 * 4. 全部亮点全量收录：BGA 扇出死锁立体立交桥 + 高频回流镜像电流 + 6层双地法拉第隧道 + 跨分割翻车 + 90Ω 特性阻抗几何直观对比 + 通孔/盲孔/埋孔 HDI 剖面 + DFM 成本硬账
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
  renderer.setPixelRatio(1.35); // 2592×1458 超采样：边缘刀切锐利且 L4 多路并发极速！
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

  // 标杆级通透明亮影棚三点主光 + 补光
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

  // 标杆级明亮物理材质库（铜箔暖金 / FR-4 翡翠深绿 / PP 半透琥珀 / 焊锡亮银 / 芯片暖炭灰）
  const MATS = {
    pcbGreen:    new THREE.MeshPhysicalMaterial({ color: 0x24624C, roughness: 0.34, metalness: 0.10, clearcoat: 0.55, clearcoatRoughness: 0.18 }),
    fr4Core:     new THREE.MeshPhysicalMaterial({ color: 0x357A5C, roughness: 0.42, metalness: 0.08, clearcoat: 0.25 }),
    prepreg:     new THREE.MeshPhysicalMaterial({ color: 0x9E8E5A, roughness: 0.36, metalness: 0.06, clearcoat: 0.35, transparent: true, opacity: 0.82 }),
    copperSig:   new THREE.MeshPhysicalMaterial({ color: 0xF2B95E, roughness: 0.24, metalness: 0.82, clearcoat: 0.30 }),
    copperGnd:   new THREE.MeshPhysicalMaterial({ color: 0x48B8A2, roughness: 0.26, metalness: 0.68, clearcoat: 0.30 }), // 语义青铜绿区分完整 GND 地平面
    copperPwr:   new THREE.MeshPhysicalMaterial({ color: 0xE67E56, roughness: 0.26, metalness: 0.72, clearcoat: 0.30 }), // 语义琥珀橙区分 PWR 电源层
    copperVia:   new THREE.MeshPhysicalMaterial({ color: 0xF8C66A, emissive: 0x52340A, emissiveIntensity: 0.28, roughness: 0.20, metalness: 0.88, clearcoat: 0.35 }),
    solderBall:  new THREE.MeshPhysicalMaterial({ color: 0xDCE4EE, roughness: 0.16, metalness: 0.92, clearcoat: 0.30 }),
    chipPkg:     new THREE.MeshPhysicalMaterial({ color: 0x3B424E, roughness: 0.38, metalness: 0.22, clearcoat: 0.28 }),
    usbcMetal:   new THREE.MeshPhysicalMaterial({ color: 0xC6D2DE, roughness: 0.22, metalness: 0.86, clearcoat: 0.22 }),
    mlccTan:     new THREE.MeshPhysicalMaterial({ color: 0xD2A66E, roughness: 0.34, metalness: 0.18, clearcoat: 0.35 }),
    padTrapped:  new THREE.MeshPhysicalMaterial({ color: 0xF26A58, emissive: 0x6A160E, emissiveIntensity: 0.42, roughness: 0.28, metalness: 0.45 }),
    dielCutHost: new THREE.MeshPhysicalMaterial({ color: 0x3C6E58, roughness: 0.44, metalness: 0.10, clearcoat: 0.22 }),
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xF0D28C, transparent: true, opacity: 0.50 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x12100E, transparent: true, opacity: 0.80 });

  const PART_MAT_MAP = {
    pcb_2l_core:       MATS.pcbGreen,
    pcb_top_traces:    MATS.copperSig,
    bga_solder_balls:  MATS.solderBall,
    bga_chip_pkg:      MATS.chipPkg,
    dram_chip_pkg:     MATS.chipPkg,
    usbc_receptacle:   MATS.usbcMetal,
    smd_caps_array:    MATS.mlccTan,
    st_l6_sig:         MATS.copperSig,
    st_pp_56:          MATS.prepreg,
    st_l5_gnd:         MATS.copperGnd,
    st_core_45:        MATS.fr4Core,
    st_l4_pwr:         MATS.copperPwr,
    st_l4_pwr_split:   MATS.copperPwr,
    st_pp_34:          MATS.prepreg,
    st_l3_sig:         MATS.copperSig,
    st_core_23:        MATS.fr4Core,
    st_l2_gnd:         MATS.copperGnd,
    st_pp_12:          MATS.prepreg,
    st_l1_sig:         MATS.copperSig,
    fanout_base:       MATS.pcbGreen,
    fanout_outer_ring: MATS.copperSig,
    fanout_inner_pads: MATS.padTrapped,
    fanout_inner_vias: MATS.copperVia,
    imp_2l_diel:       MATS.fr4Core,
    imp_2l_cu:         MATS.copperPwr,
    imp_4l_diel:       MATS.fr4Core,
    imp_4l_cu:         MATS.copperGnd,
    imp_6l_diel:       MATS.fr4Core,
    imp_6l_cu:         MATS.copperSig,
    via_cut_host:      MATS.dielCutHost,
    via_through_cu:    MATS.copperPwr,
    via_blind_cu:      MATS.copperGnd,
    via_buried_cu:     MATS.copperVia,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();

  function buildHolderFromGltf(gltf, mat, skipGoldEdge) {
    const holder = new THREE.Group();
    gltf.scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        let geo = obj.geometry;
        if (geo.index) geo = geo.toNonIndexed();
        const crispGeo = THREE.toCreasedNormals(geo, Math.PI / 6);
        holder.add(new THREE.Mesh(crispGeo, mat));
        const edges = new THREE.EdgesGeometry(crispGeo, 28);
        holder.add(new THREE.LineSegments(edges, edgeDarkMat));
        if (!skipGoldEdge) {
          const gL = new THREE.LineSegments(edges, edgeGoldMat);
          gL.scale.setScalar(1.0012);
          holder.add(gL);
        }
      }
    });
    holder.visible = false;
    return holder;
  }

  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const skipGold = (name === 'bga_solder_balls' || name === 'fanout_inner_pads');
        const holder = buildHolderFromGltf(gltf, mat, skipGold);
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
          fill: active ? '#FFD479' : (passed ? '#B89452' : '#584E40'),
          a: active ? 1 : (passed ? 0.85 : 0.44),
        });
      }
      fr.text(labelStr, rx, topY, { font: isEN() ? 'mono' : 'serif', size: 30, align: 'r', color: '#F5D68E', shadow: 0.72 });
      if (sub) fr.text(sub, rx, topY + 38, { font: 'sansm', size: isEN() ? 26 : 28, align: 'r', color: '#DDD0BC', shadow: 0.65 });
      if (note) fr.text(note, rx, topY + 72, { font: 'sansm', size: 26, align: 'r', color: '#A89B88', shadow: 0.6 });
    });
  }

  function drawBareLeader(fr, tx, ty, lx, ly, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const col = o.color || '#FFD479';
    const font = o.font || (isEN() ? 'sansm' : 'serif');
    const size = o.size || (isEN() ? 36 : 40);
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
    const size = o.size || (isEN() ? 36 : 42);
    const tw = measureW(fr, text, font, size);
    const pw = Math.max(o.minW || 210, tw + 68);
    const ph = o.h || 78;
    const safeCx = clamp(cx, pw * 0.5 + 28, W - pw * 0.5 - 28);
    const col = o.color || '#FFD479';
    const fillCol = o.fill || '#1F170F';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.90 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.5, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  function drawForceArrow(fr, x0, y0, x1, y1, col, a, w) {
    if (a <= 0.01) return;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const head = 20;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.fillStyle = col;
    x.lineWidth = w || 5.0; x.lineCap = 'round';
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

  /* ==================== 4. 双语单行直体粗衬线大字幕引擎 ==================== */
  const SUBTITLES = [
    // 开场痛点钩子 (0 - 15s)
    [0.3,  3.2, '同样是 1.6 毫米厚的电路板', '1.6 毫米厚', 'Same 1.6 mm thick circuit board—', '1.6 mm thick'],
    [3.3,  6.2, '2 层板跑高速，电磁辐射直接爆表', '电磁辐射爆表', '2-layer boards radiate massive EMI at speed', 'massive EMI'],
    [6.4,  9.8, '手机和显卡却在 1.6 mm 里压进 6 层铜', '压进 6 层铜', 'Phones pack 6+ copper layers inside 1.6 mm', '6+ copper layers'],
    [9.9, 12.2, '层数翻倍，到底解决哪三大死穴？', '三大死穴', 'What three fatal problems do extra layers fix?', 'three fatal problems'],
    [12.3,15.0, '今天剖开主板看透：四层与六层 PCB', '四层与六层 PCB', 'Inside 4-Layer & 6-Layer Multilayer PCBs', '4-Layer & 6-Layer'],

    // 第 1 层 (15 - 34s): 剖开 1.6mm 叠层真相
    [15.4,19.2, '很多人误以为层数越多、板子越厚', '板子越厚', 'Myth: more layers make a thicker board', 'thicker board'],
    [19.4,23.6, '其实总厚仍是 1.6 mm，只是把介质压更薄', '介质压更薄', 'Total stays 1.6 mm—dielectrics press thinner', 'press thinner'],
    [23.8,28.8, '35 μm 铜箔层与芯板、半固化片交替压合', '交替压合', '35 μm copper alternates with Core & Prepreg', 'Core & Prepreg'],
    [29.0,33.6, '就像把平面路口升级成多层立体立交桥', '多层立体立交桥', 'Turning flat roads into a multi-level highway', 'multi-level highway'],

    // 第 2 层 (34 - 58s): BGA 扇出死锁 -> 过孔立交桥
    [34.4,39.2, '第一大刚需：高密 BGA 芯片根本走不出去', '根本走不出去', 'Reason 1: Dense BGA pins deadlock flat routing', 'deadlock'],
    [39.4,44.4, '最外圈焊盘刚拉出去，就把内圈彻底堵死', '内圈彻底堵死', 'Outer pins seal off every inner solder ball', 'seal off'],
    [44.6,50.8, '解药是向内圈打过孔，垂直钻进内层走线', '垂直钻进内层', 'Fix: drop vertical vias into inner layers', 'vertical vias'],
    [51.0,57.6, '立体分层扇出，几百个引脚瞬间丝滑疏通', '立体分层扇出', 'Multi-layer fanout routes hundreds of pins cleanly', 'Multi-layer fanout'],

    // 第 3 层 (58 - 84s): 4 层板核心灵魂 — 高频镜像回流与 EMI
    [58.4,63.6, '第二大刚需也是 4 层板灵魂：高频回流路径', '高频回流路径', 'Reason 2 (4-Layer soul): High-speed return path', 'return path'],
    [63.8,69.6, '2 层板地线被切碎，电流被迫绕大圈成天线', '绕大圈成天线', '2-layer split ground forces huge radiating loops', 'radiating loops'],
    [70.0,76.8, '4 层板把整片完整地平面紧贴在 0.15 mm 下方', '完整地平面', '4-layer places solid GND just 0.15 mm below', 'solid GND'],
    [77.0,83.6, '回流电流寸步不离锁死磁场，EMI 直降 90%', 'EMI 直降 90%', 'Mirror return locks E-field—cutting EMI 90%', 'cutting EMI 90%'],

    // 第 4 层 (84 - 112s): 为什么 4 层还不够？6 层双地隧道 + 跨分割 + 90Ω 阻抗
    [84.4,90.4, '4 层只有 2 个布线层，高速线跨电源分割立刻振铃', '跨电源分割', '4 layers: crossing a split power plane breaks return', 'split power plane'],
    [90.6,97.6, '6 层把敏感线埋进双地夹心，构成法拉第隧道', '双地夹心', '6 layers bury fast lines in a dual-GND Faraday tunnel', 'dual-GND'],
    [98.2,104.4, '还有 90Ω 阻抗：2 层板介质太厚，线要 2.8 mm 宽', '线要 2.8 mm 宽', '90Ω impedance: thick 2L core forces giant 2.8 mm traces', '2.8 mm traces'],
    [104.6,111.6, '4/6 层介质仅 0.15 mm，细至 0.22 mm 精准控阻', '精准控阻', 'Thin 0.15 mm prepreg hits 90Ω with sleek 0.22 mm pairs', '0.22 mm pairs'],

    // 第 5 层 (112 - 130s): 通孔 vs 盲孔 vs 埋孔 (HDI)
    [112.4,117.8, '层数一多，过孔也分三六九等：通孔、盲孔、埋孔', '通孔、盲孔、埋孔', 'Three via types: Through, Blind, and Buried', 'Through, Blind, and Buried'],
    [118.0,123.6, '通孔打穿全板最便宜，但白白占掉无关层空间', '占掉无关层空间', 'Through vias are cheap but block every middle layer', 'block every middle layer'],
    [123.8,129.6, '激光盲埋孔只连指定楼层，省出空间但工艺翻倍', '激光盲埋孔', 'Laser blind/buried vias save space—at 3× the cost', '3× the cost'],

    // 第 6 层 (130 - 144s): 成本硬账选型表 + DFM 降本三红线
    [130.4,137.0, '小家电 2 层够用，无线主控上 4 层，BGA 内存上 6 层', 'BGA 内存上 6 层', 'Simple: 2L · USB/RF: 4L · BGA/DDR: 6L · Phones: HDI', '2L · USB/RF: 4L · BGA/DDR: 6L'],
    [137.4,143.6, '记住工程铁律：能 4 层绝不盲目 6 层，严禁跨地分割', '绝不盲目 6 层', 'Rule of thumb: never over-spec layers; never cross splits', 'never cross splits'],

    // 第 7 层 (144 - 156s): 实战速查表 — 截图留着
    [144.4,149.8, '把这六条 PCB 多层板选型硬核铁律装进口袋', '六条 PCB 多层板', 'Keep these six multilayer PCB design rules handy', 'six multilayer PCB'],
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
      let size = isEN() ? 66 : 90;

      let tw = measureW(fr, str, font, size);
      if (tw > 1760) {
        size = Math.max(52, Math.floor(size * 1760 / tw));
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

  // 绘制脉冲电流发光节点（用于第 3/4 层高频信号与镜像回流动画！）
  function drawFlowPulses(fr, pts, phase, col, count, radius, a) {
    if (a <= 0.01 || pts.length < 2) return;
    // Compute cumulative segment lengths
    const lens = [0];
    let tot = 0;
    for (let i = 1; i < pts.length; i++) {
      tot += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      lens.push(tot);
    }
    if (tot < 1) return;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    // Faint guide wire
    x.strokeStyle = col;
    x.lineWidth = 4.2;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) x.lineTo(pts[i][0], pts[i][1]);
    x.stroke();
    // Moving bright energy beads
    for (let k = 0; k < count; k++) {
      const u = ((phase + k / count) % 1.0 + 1.0) % 1.0;
      const dist = u * tot;
      let segIdx = 0;
      while (segIdx < lens.length - 2 && lens[segIdx + 1] < dist) segIdx++;
      const d0 = lens[segIdx], d1 = lens[segIdx + 1];
      const frac = d1 > d0 ? (dist - d0) / (d1 - d0) : 0;
      const px = lerp(pts[segIdx][0], pts[segIdx + 1][0], frac);
      const py = lerp(pts[segIdx][1], pts[segIdx + 1][1], frac);
      const env = Math.sin(Math.PI * u);
      fr.glow(px, py, radius * 2.8, col, 0.72 * env * a);
      fr.circle(px, py, radius * (0.65 + 0.35 * env), { fill: '#FFFDF5', a: env * a });
    }
    x.restore();
  }

  /* ==================== 5. 加载全部 CadQuery B-Rep .glb 并启动主片 ==================== */
  const STACK_KEYS = [
    'st_l6_sig', 'st_pp_56', 'st_l5_gnd', 'st_core_45',
    'st_l4_pwr', 'st_pp_34', 'st_l3_sig', 'st_core_23',
    'st_l2_gnd', 'st_pp_12', 'st_l1_sig',
  ];

  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.028,
      meta: { episode: 'ep20_pcb_multilayer', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
      draw(fr, t) {
        const collecting = !!fr.collecting;
        const f = fr.frame;
        const dip = dips(t, [12.2, 15.0, 34.0, 58.0, 84.0, 112.0, 130.0, 144.0], 0.35);
        fr.look.bgo = { warm: 1.25, pool: 1.45 * dip, floor: 0.72 * dip, horizon: 0.58 * dip, dust: 1.05 };

        const need3D = !collecting && (Math.abs(t - LAST_3D_T) > 1e-6);
        let useThree = need3D ? false : LAST_USE_THREE;
        if (need3D) hideAllParts();

        /* ==================== 开场痛点钩子 (0.0 - 15.0s, 坑 26 分拍居中!) ==================== */
        scene(fr, t, 0.0, 15.0, (_lt, sk) => {
          fr.sfx(0.4, 'chord', { gain: 0.9 });
          fr.sfx(3.3, 'emi_buzz', { dur: 2.6 });
          fr.sfx(6.4, 'hinge_slide', {});
          fr.sfx(6.8, 'confirm_chime', {});
          fr.sfx(12.25, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              // 前半拍：2 层主板单独居中 -> 跑高速时周围爆出刺眼红色 EMI 辐射环！
              useThree = true;
              const yaw = lerp(-0.34, 0.28, t / 6.2);
              setOrtho(4.8, [18 * Math.sin(yaw), 9.4, 18 * Math.cos(yaw)], [0.0, 0.85, 0.0]);
              PARTS.pcb_2l_core.visible = true;
              PARTS.pcb_top_traces.visible = true;
              PARTS.bga_solder_balls.visible = true;
              PARTS.bga_chip_pkg.visible = true;
              PARTS.dram_chip_pkg.visible = true;
              PARTS.usbc_receptacle.visible = true;
              PARTS.smd_caps_array.visible = true;
            } else if (t < 12.2) {
              // 后半拍：2 层主板隐藏，同厚度 1.6mm 六层叠层居中竖向炸开，展现内部 6 层暖金铜箔！
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const ex = E.io3(seg(t, 6.8, 10.6));
              const yaw = lerp(-0.38, 0.34, E.io3(p));
              setOrtho(lerp(4.9, 6.4, ex), [19 * Math.sin(yaw), lerp(8.5, 11.2, ex), 19 * Math.cos(yaw)], [0.0, lerp(0.85, 2.3, ex), 0.0]);
              STACK_KEYS.forEach((k, idx) => {
                PARTS[k].visible = true;
                PARTS[k].position.set(0, 0, idx * 0.28 * ex);
              });
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(3.1 * FPS), Math.round(6.1 * FPS));
            const [cx, cy] = projCQ(0.4, 0.0, 1.35);
            if (pBad.a > 0.01) {
              // 脉冲扩大的红色 EMI 辐射波环
              for (let rIdx = 0; rIdx < 3; rIdx++) {
                const ph = ((t * 1.15 + rIdx / 3) % 1.0);
                fr.circle(cx, cy, lerp(80, 320, ph), { color: '#FF5E4D', w: 3.4 * (1 - ph * 0.6), a: pBad.a * Math.sin(Math.PI * ph) * 0.9 });
              }
              drawFormulaPill(fr, W * 0.5, 172, '2 层板跑高速：EMI 辐射爆表', '2-Layer at Speed: Massive EMI Radiation', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(7.4 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 172, '同样 1.6 mm：内部压进 6 层铜箔高速公路', 'Same 1.6 mm: 6 Copper Layers Packed Inside', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('四层与六层 PCB', 'MULTILAYER PCBs'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 120 : 148, track: isEN() ? 8 : 14, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 320, 548, W * 0.5 + 320, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('BGA 立交桥 · 镜像回流 · 90Ω 控阻 · HDI 盲埋孔', 'BGA Fanout · Mirror Return · 90Ω Control · HDI Vias'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 36 : 40, track: 3, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 剖开 1.6mm 六层叠构真相 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(18.5, 'witness_tick', { pan: -0.35 });
          fr.sfx(20.0, 'witness_tick', { pan: 0.35 });
          fr.sfx(21.5, 'witness_tick', { pan: -0.35 });
          fr.sfx(23.0, 'witness_tick', { pan: 0.35 });
          fr.sfx(25.0, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 1, '1.6 mm 内部叠构', '1.6 mm Stackup', '放大示意 · 竖向展开', 'Enlarged · Exploded', sk);

          const ex = E.io3(seg(t, 15.8, 18.2)) * (1 - 0.55 * E.io3(seg(t, 30.8, 33.4)));
          const yaw = lerp(0.46, 0.20, seg(t, 15.0, 34.0));
          if (need3D) {
            useThree = true;
            setOrtho(6.55, [19 * Math.sin(yaw), 10.6, 19 * Math.cos(yaw)], [0.0, 2.05, 0.0]);
            STACK_KEYS.forEach((k, idx) => {
              PARTS[k].visible = true;
              PARTS[k].position.set(0, 0, idx * 0.28 * ex);
            });
          }

          const p1 = snappyWindow(f, Math.round(18.5 * FPS), Math.round(33.2 * FPS));
          const p2 = snappyWindow(f, Math.round(20.0 * FPS), Math.round(33.2 * FPS));
          const p3 = snappyWindow(f, Math.round(21.5 * FPS), Math.round(33.2 * FPS));
          const p4 = snappyWindow(f, Math.round(23.0 * FPS), Math.round(33.2 * FPS));
          const p5 = snappyWindow(f, Math.round(25.0 * FPS), Math.round(33.2 * FPS));

          const [l1x, l1y] = projCQ(-4.2, 0, 1.65 + 10 * 0.28 * ex);
          const [ppx, ppy] = projCQ(4.3, 0, 1.52 + 9 * 0.28 * ex);
          const [g2x, g2y] = projCQ(-4.2, 0, 1.39 + 8 * 0.28 * ex);
          const [crx, cry] = projCQ(4.3, 0, 1.18 + 7 * 0.28 * ex);
          const [p4x, p4y] = projCQ(-4.2, 0, 0.71 + 4 * 0.28 * ex);

          drawBareLeader(fr, l1x, l1y, 350, 225, 'L1 外层铜箔 (35 μm)', 'L1 Signal Cu (35 μm)', p1, { align: 'r' });
          drawBareLeader(fr, ppx, ppy, 1545, 290, 'PP 半固化片 (0.15 mm)', 'Prepreg (0.15 mm)', p2, { align: 'l', color: '#E8DCA0' });
          drawBareLeader(fr, g2x, g2y, 350, 425, 'L2 完整地平面 (GND)', 'L2 Solid GND Plane', p3, { align: 'r', color: '#8CF0C4' });
          drawBareLeader(fr, crx, cry, 1545, 510, 'FR-4 玻纤芯板 (Core)', 'FR-4 Core Laminate', p4, { align: 'l', color: '#9EE6C4' });
          drawBareLeader(fr, p4x, p4y, 350, 625, 'L4 电源铜层 (PWR)', 'L4 Power Plane', p5, { align: 'r', color: '#FFA47A' });
          drawFormulaPill(fr, W * 0.5, 108, '总厚仍是 1.6 mm · 介质压薄装进 6 层', 'Still 1.6 mm Total · Thinner Dielectrics', p5);
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): BGA 逃逸扇出死锁 -> 过孔立体立交桥 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'witness_tick', {});
          fr.sfx(39.6, 'warn_impact', {});
          fr.sfx(44.8, 'via_drill', { dur: 2.2 });
          fr.sfx(51.2, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, 'BGA 扇出立交桥', 'BGA Fanout Overpass', '', '', sk);

          const isEscape = (t >= 44.6);
          const tiltP = E.io3(seg(t, 44.6, 48.2)); // 从俯视死锁平滑俯仰切到 3/4 立体看底部过孔与内层扇出！
          const viaDrop = E.out3(seg(t, 45.2, 49.4));

          if (need3D) {
            useThree = true;
            const camY = lerp(16.5, 7.6, tiltP);
            const camZ = lerp(4.2, 16.2, tiltP);
            setOrtho(lerp(4.4, 5.1, tiltP), [lerp(0.0, 5.2, tiltP), camY, camZ], [0.0, lerp(0.3, -0.25, tiltP), 0.0]);
            PARTS.fanout_base.visible = true;
            PARTS.fanout_outer_ring.visible = true;
            PARTS.fanout_inner_pads.visible = true;
            if (isEscape) {
              PARTS.fanout_inner_vias.visible = true;
              PARTS.fanout_inner_vias.position.set(0, 0, lerp(0.35, -0.15, viaDrop));
            }
          }

          if (!isEscape) {
            const pBlk = snappyWindow(f, Math.round(39.4 * FPS), Math.round(44.3 * FPS));
            const [cx, cy] = projCQ(0.0, 0.0, 0.44);
            if (pBlk.a > 0.01) {
              fr.circle(cx, cy, 178 * pBlk.s, { color: '#FF5E4D', w: 4.2, a: pBlk.a, glow: 14 });
              drawFormulaPill(fr, W * 0.5, 174, '平面走线：外圈把内 16 颗焊球彻底堵死！', 'Flat Routing: Outer Ring Traps All 16 Inner Pins!', pBlk, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pVia = snappyWindow(f, Math.round(47.2 * FPS), Math.round(57.6 * FPS));
            const [vx, vy] = projCQ(1.0, -0.8, -0.55);
            const [bx, by] = projCQ(-2.8, 0.3, -1.20);
            drawBareLeader(fr, vx, vy, 1510, 420, '内圈垂直接通微孔', 'Vertical Inner Vias', pVia, { align: 'l', color: '#FFD479' });
            drawBareLeader(fr, bx, by, 355, 650, '内层独立逃逸总线', 'Inner-Layer Escape Bus', pVia, { align: 'r', color: '#8CF0C4' });
            drawFormulaPill(fr, W * 0.5, 174, '立体分层过孔 · 几百脚一次疏通', 'Multi-Layer Vias · Zero Deadlock', pVia, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 4 层板核心灵魂 — 镜像回流与 EMI 降 90% ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(60.0, 'signal_pulse', { dur: 3.2 });
          fr.sfx(64.0, 'emi_buzz', { dur: 3.6 });
          fr.sfx(70.2, 'hinge_slide', {});
          fr.sfx(72.0, 'signal_pulse', { dur: 4.0 });
          fr.sfx(77.4, 'confirm_chime', {});
          if (collecting) return;

          const is4L = (t >= 70.0);
          drawLayerHUD(
            fr, 3,
            is4L ? '4 层板镜像回流' : '2 层板回流绕大圈',
            is4L ? '4L Mirror Return' : '2L Radiating Loop',
            '放大示意 · 180° 侧剖',
            'Enlarged · Side Cutaway',
            sk
          );

          if (need3D) {
            useThree = true;
            setOrtho(3.85, [0.0, 2.0, 22.0], [0.0, 0.88, 0.0]);
            if (!is4L) {
              // 2 层板厚 FR-4 + 顶层信号铜
              PARTS.pcb_2l_core.visible = true;
              PARTS.pcb_top_traces.visible = true;
            } else {
              // 4 层板正交剖面 (L1 信号 / PP 0.15mm / L2 完整 GND / Core / L4 PWR / L6 SIG)
              PARTS.st_l1_sig.visible = true;
              PARTS.st_pp_12.visible = true;
              PARTS.st_l2_gnd.visible = true;
              PARTS.st_core_23.visible = true;
              PARTS.st_l4_pwr.visible = true;
              PARTS.st_pp_56.visible = true;
              PARTS.st_l6_sig.visible = true;
            }
          }

          if (!is4L) {
            // 2 层板：顶层信号往右冲，底层地被切碎 -> 回流被迫向下绕巨大红色闭合环路！
            const [lx, topY] = projCQ(-4.2, -3.4, 1.06);
            const [rx] = projCQ(4.2, -3.4, 1.06);
            const [, botY] = projCQ(0.0, -3.4, -0.05);
            const loopY = botY + 150;

            drawFlowPulses(fr, [[lx, topY - 10], [rx, topY - 10]], t * 0.55, '#FFD479', 5, 10, 1.0);
            drawFlowPulses(fr, [[rx, topY + 6], [rx, loopY], [lx, loopY], [lx, topY + 6]], t * 0.45, '#FF6858', 7, 10, fade(t, 62.5, 69.8, 0.3, 0.25));

            // 巨大红色环路面积半透明高亮（文字落于 PCB 底边与红色回流线之间的宽敞净空中央！）
            const loopA = fade(t, 63.6, 69.8, 0.3, 0.25);
            if (loopA > 0.02) {
              fr.rect(lx + 10, topY + 8, rx - lx - 20, loopY - topY - 14, { r: 12, fill: '#FF4E3E', a: 0.16 * loopA });
              fr.text(L('巨大闭合环路面积 = 隐形 EMI 发射天线！', 'Huge Loop Area = Hidden EMI Antenna!'), W * 0.5, (botY + loopY) * 0.5, {
                font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: '#FFA494', a: loopA, shadow: 0.9,
              });
            }
            const pBad = snappyWindow(f, Math.round(63.8 * FPS), Math.round(69.7 * FPS));
            drawFormulaPill(fr, W * 0.5, 178, '2 层板无完整地：回流绕远 · 辐射爆表', '2-Layer No Solid GND: Wide Loop · High EMI', pBad, { color: '#FF7E6B', fill: '#261210' });
          } else {
            // 4 层板：完整 L2 GND 紧贴 L1 下方仅 0.15 mm -> 蓝绿镜像回流寸步不离锁死电磁场！
            const [lx, l1Y] = projCQ(-4.2, -2.6, 1.66);
            const [rx] = projCQ(4.2, -2.6, 1.66);
            const [, gndY] = projCQ(0.0, -2.6, 1.39);

            drawFlowPulses(fr, [[lx, l1Y - 8], [rx, l1Y - 8]], t * 0.62, '#FFD479', 6, 9, 1.0);
            drawFlowPulses(fr, [[rx, gndY + 4], [lx, gndY + 4]], t * 0.62, '#6CEAC0', 6, 9, 1.0);

            // 极窄夹缝电磁场锁死柔光带
            fr.rect(lx, l1Y - 2, rx - lx, gndY - l1Y + 6, { fill: '#7CE6B8', a: 0.24 });

            const pG = snappyWindow(f, Math.round(71.2 * FPS), Math.round(83.5 * FPS));
            const pOk = snappyWindow(f, Math.round(77.2 * FPS), Math.round(83.6 * FPS));
            drawBareLeader(fr, rx - 140, l1Y - 8, 1360, 290, 'L1 高速信号向前', 'L1 Signal Forward', pG, { align: 'l', color: '#FFD479' });
            drawBareLeader(fr, rx - 140, gndY + 6, 1290, 710, 'L2 镜像回流贴身返回', 'L2 Mirror Return (0.15 mm)', pG, { align: 'l', color: '#8CF0C4' });
            drawFormulaPill(fr, W * 0.5, 178, '环路压缩至 0.15 mm · EMI 辐射直降 90%', 'Loop Locked to 0.15 mm · EMI Down 90%', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 112.0s): 6 层双地隧道 + 跨分割翻车 + 90Ω 阻抗对比 ==================== */
        scene(fr, t, 84.0, 112.0, (_lt, sk) => {
          fr.sfx(84.6, 'emi_buzz', { dur: 2.8 });
          fr.sfx(91.0, 'hinge_slide', {});
          fr.sfx(92.4, 'confirm_chime', {});
          fr.sfx(98.6, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(100.2, 'step_chime', { idx: 2, pan: 0.0 });
          fr.sfx(101.8, 'step_chime', { idx: 4, pan: 0.45 });
          fr.sfx(105.0, 'confirm_chime', { pan: 0.0 });
          if (collecting) return;

          const isImpPart = (t >= 98.0);
          drawLayerHUD(
            fr, 4,
            isImpPart ? '90Ω 特性阻抗几何' : (t < 90.8 ? '4 层跨分割翻车' : '6 层双地屏蔽隧道'),
            isImpPart ? '90Ω Impedance Geometry' : (t < 90.8 ? 'Split-Plane Failure' : '6L Faraday Tunnel'),
            '放大示意',
            'Enlarged View',
            sk
          );

          if (!isImpPart) {
            // Part A (84 - 98s): 先演 4 层跨电源分割回流断裂 -> 再亮 6 层 L2/L5 双地夹心带状线 + 电源地紧耦合！
            const is6L = (t >= 90.8);
            const ex = is6L ? E.io3(seg(t, 90.8, 93.2)) * 0.22 : 0.16;
            if (need3D) {
              useThree = true;
              setOrtho(4.45, [3.2, 5.2, 20.0], [0.0, 1.35, 0.0]);
              if (!is6L) {
                PARTS.st_l3_sig.visible = true; PARTS.st_l3_sig.position.set(0, 0, 0.65);
                PARTS.st_l4_pwr_split.visible = true; PARTS.st_l4_pwr_split.position.set(0, 0, 0.0);
                PARTS.st_l6_sig.visible = true; PARTS.st_l6_sig.position.set(0, 0, -0.35);
              } else {
                // 6 层黄金叠层：L2 GND + L3 内层高速线 + L4 PWR + L5 GND 双地夹心 + 紧耦合电容！
                PARTS.st_l2_gnd.visible = true; PARTS.st_l2_gnd.position.set(0, 0, 1.4 + ex);
                PARTS.st_l3_sig.visible = true; PARTS.st_l3_sig.position.set(0, 0, 0.72);
                PARTS.st_l4_pwr.visible = true; PARTS.st_l4_pwr.position.set(0, 0, 0.08);
                PARTS.st_l5_gnd.visible = true; PARTS.st_l5_gnd.position.set(0, 0, -0.26 - ex * 0.4);
              }
            }

            if (!is6L) {
              const [sl, sy] = projCQ(-4.0, -2.4, 1.62);
              const [sr] = projCQ(4.0, -2.4, 1.62);
              const [gx, gy] = projCQ(0.0, -2.4, 0.72);
              drawFlowPulses(fr, [[sl, sy], [sr, sy]], t * 0.6, '#FFD479', 5, 9, 1.0);
              // 遇到中间电源槽缝被迫绕回流 + 红圈爆裂
              const pSp = snappyWindow(f, Math.round(85.0 * FPS), Math.round(90.5 * FPS));
              if (pSp.a > 0.01) {
                fr.circle(gx, gy, 118 * pSp.s, { color: '#FF5E4D', w: 4.2, a: pSp.a, glow: 14 });
                drawFormulaPill(fr, W * 0.5, 178, '4 层多电压切碎电源层：跨缝立刻振铃！', '4L Split Power Plane: Crossing Causes Ringing!', pSp, { color: '#FF7E6B', fill: '#261210' });
              }
            } else {
              const p6 = snappyWindow(f, Math.round(91.6 * FPS), Math.round(97.7 * FPS));
              const [l2x, l2y] = projCQ(-4.0, -2.4, 2.8 + ex);
              const [l3x, l3y] = projCQ(4.0, -2.4, 1.68);
              const [p4x, p4y] = projCQ(-4.0, -2.4, 0.76);
              const [l5x, l5y] = projCQ(4.0, -2.4, 0.06);

              drawBareLeader(fr, l2x, l2y, 355, 250, 'L2 上层屏蔽地', 'L2 Upper GND Shield', p6, { align: 'r', color: '#8CF0C4' });
              drawBareLeader(fr, l3x, l3y, 1525, 420, 'L3 内埋高速带状线', 'L3 Buried Stripline', p6, { align: 'l', color: '#FFD479' });
              drawBareLeader(fr, p4x, p4y, 355, 580, 'L4/L5 电源地紧耦合电容', 'L4/L5 Tight Decoupling Cap', p6, { align: 'r', color: '#FFA47A' });
              drawBareLeader(fr, l5x, l5y, 1525, 670, 'L5 下层完整地', 'L5 Lower Solid GND', p6, { align: 'l', color: '#8CF0C4' });
              drawFormulaPill(fr, W * 0.5, 174, '6 层双地夹心法拉第隧道 · 零外露辐射', '6-Layer Dual-GND Faraday Tunnel · Zero Leak', p6, { color: '#8CF0C4', fill: '#0F221A' });
            }
          } else {
            // Part B (98 - 112s): 90Ω 特性阻抗几何对比（水管粗细配介质厚度！）
            const rot = Math.sin(seg(t, 98.0, 112.0) * Math.PI) * 0.16;
            if (need3D) {
              useThree = true;
              setOrtho(4.65, [0.0, 6.2, 18.0], [0.0, 0.72, 0.0]);
              PARTS.imp_2l_diel.visible = true; PARTS.imp_2l_cu.visible = true;
              PARTS.imp_2l_diel.position.set(-4.3, 0, 0); PARTS.imp_2l_cu.position.set(-4.3, 0, 0);
              PARTS.imp_2l_diel.rotation.set(0, 0, rot); PARTS.imp_2l_cu.rotation.set(0, 0, rot);

              PARTS.imp_4l_diel.visible = true; PARTS.imp_4l_cu.visible = true;
              PARTS.imp_4l_diel.position.set(0.0, 0, 0); PARTS.imp_4l_cu.position.set(0.0, 0, 0);
              PARTS.imp_4l_diel.rotation.set(0, 0, rot); PARTS.imp_4l_cu.rotation.set(0, 0, rot);

              PARTS.imp_6l_diel.visible = true; PARTS.imp_6l_cu.visible = true;
              PARTS.imp_6l_diel.position.set(4.3, 0, 0); PARTS.imp_6l_cu.position.set(4.3, 0, 0);
              PARTS.imp_6l_diel.rotation.set(0, 0, rot); PARTS.imp_6l_cu.rotation.set(0, 0, rot);
            }

            const cols = [
              { cx: -4.3, trig: 98.6,  cnT: '2 层 (H = 1.5 mm)', enT: '2L (H = 1.5 mm)', cnV: 'W = 2.8 mm · 太宽放不下', enV: 'W = 2.8 mm · Way Too Wide', col: '#FF8470', ok: false },
              { cx:  0.0, trig: 100.2, cnT: '4 层 (H = 0.15 mm)', enT: '4L (H = 0.15 mm)', cnV: 'W = 0.22 mm · 精准 90Ω', enV: 'W = 0.22 mm · Crisp 90Ω', col: '#8CF0C4', ok: true },
              { cx:  4.3, trig: 101.8, cnT: '6 层双地夹心',       enT: '6L Dual-GND Shield', cnV: '全封闭控阻 · 抗干扰拉满', enV: 'Shielded Stripline · Max SI', col: '#FFD479', ok: true },
            ];
            cols.forEach((c) => {
              const p = snappyPop(f, Math.round(c.trig * FPS));
              const [sx] = projCQ(c.cx, 0, 0.7);
              const tStr = L(c.cnT, c.enT);
              const tFont = isEN() ? 'sansm' : 'serif';
              const tSz = isEN() ? 36 : 40;
              const tw = measureW(fr, tStr, tFont, tSz);
              fr.g({ a: p.a }, () => {
                fr.text(tStr, sx, 206, { font: tFont, size: tSz, color: c.col, shadow: 0.85 });
                fr.text(L(c.cnV, c.enV), sx, 768, { font: 'sansm', size: isEN() ? 31 : 35, color: c.col, shadow: 0.85 });
                if (c.ok && t >= 105.0) {
                  const pc = snappyPop(f, Math.round(105.0 * FPS));
                  drawCheck(fr, sx + tw * 0.5 + 26, 206, 18, '#7CE6B8', pc.a);
                }
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (112.0 - 130.0s): 通孔 vs 盲孔 vs 埋孔 180° 剖面 ==================== */
        scene(fr, t, 112.0, 130.0, (_lt, sk) => {
          fr.sfx(113.0, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(116.5, 'via_drill', { dur: 1.6 });
          fr.sfx(118.2, 'step_chime', { idx: 2, pan: 0.0 });
          fr.sfx(122.4, 'step_chime', { idx: 4, pan: 0.45 });
          fr.sfx(124.8, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 5, '通孔 · 盲孔 · 埋孔', 'Through · Blind · Buried', '放大示意 · 180° 剖切', 'Enlarged · Cutaway', sk);

          if (need3D) {
            useThree = true;
            setOrtho(4.45, [0.0, 2.2, 22.0], [0.0, 1.25, 0.0]);
            PARTS.via_cut_host.visible = true;
            PARTS.via_through_cu.visible = true;
            PARTS.via_blind_cu.visible = true;
            PARTS.via_buried_cu.visible = true;
          }

          const vias = [
            { cx: -3.3, dx: -32, trig: 113.0, cnT: '通孔 (Through)', enT: 'Through Via', cnS: 'L1 贯通至 L6', enS: 'Pierces L1 to L6', cnV: '便宜 · 占满全部中间层', enV: 'Cheap · Blocks L2–L5', col: '#FF9A68' },
            { cx:  0.0, dx:   0, trig: 118.2, cnT: '激光盲孔 (Blind)', enT: 'Laser Blind Via', cnS: '仅连 L1 → L2', enS: 'Only L1 → L2', cnV: '下方 L3–L6 随便走线', enV: 'Frees L3–L6 · 2–3× Cost', col: '#8CF0C4' },
            { cx:  3.3, dx:  32, trig: 122.4, cnT: '埋孔 (Buried)', enT: 'Buried Via (HDI)', cnS: '隐藏于 L3 ↔ L4', enS: 'Hidden L3 ↔ L4', cnV: '高密手机主板专属', enV: 'High-Density Phones', col: '#FFD479' },
          ];
          vias.forEach((v) => {
            const p = snappyPop(f, Math.round(v.trig * FPS));
            const [sx] = projCQ(v.cx, -1.1, 1.2);
            const lx = sx + v.dx;
            fr.g({ a: p.a }, () => {
              fr.text(L(v.cnT, v.enT), lx, 198, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: v.col, shadow: 0.85 });
              fr.text(L(v.cnS, v.enS), lx, 248, { font: 'mono', size: 30, color: '#E8DEC8', shadow: 0.85 });
              fr.text(L(v.cnV, v.enV), lx, 780, { font: 'sansm', size: isEN() ? 32 : 36, color: v.col, shadow: 0.85 });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (130.0 - 144.0s): 4 档层数硬账表 + 3 条 DFM 降本红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '层数成本对照' : 'DFM 降本三红线', isTbl ? 'Layer Cost Matrix' : 'DFM Cost Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 100, x1 = 1820, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 360, 740, 1110, 1465, x1];
            const headers = isEN()
              ? ['Factor', '2-Layer', '4-Layer', '6-Layer', '8L+ HDI']
              : ['选型维度', '2 层板', '4 层板', '6 层板', '8 层+ HDI'];
            const rows = isEN() ? [
              ['Best For',  'Simple MCU',    'USB / Wi-Fi',    'BGA / DDR',      'Phones / GPUs'],
              ['EMI Pass',  'Hard',          'Easy ✓',         'Shielded ✓✓',    'Extreme ✓✓'],
              ['Impedance', 'Unusable',      'Crisp 90Ω',      'Dual-GND 90Ω',   'Micro-Trace'],
              ['Cost (1×)', '1× Baseline',   '~1.8× Best ROI', '~3.2× Mid-High', '8×+ Blind/Buried'],
            ] : [
              ['主力场景', '小家电 / 电源', 'USB / 无线主控', 'BGA / DDR 内存', '手机 / 显卡主板'],
              ['EMC 过检', '较难',          '轻松过检 ✓',     '双地强屏蔽 ✓✓',  '极致抗干扰'],
              ['阻抗控制', '极难控窄',      '精准 90Ω',       '全封闭带状线',   '极细微米控阻'],
              ['打样成本', '1× 基准',       '约 1.8× 性价比', '约 3.2× 进阶',   '8×+ 激光盲埋孔'],
            ];

            const pBox = snappyWindow(f, Math.round(130.2 * FPS), Math.round(137.0 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#D4A85C', w: 2.4 });
              fr.rect(cols[2], y0 + 2, cols[3] - cols[2], hdrH + 4 * rowH - 4, { fill: '#2B2214', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#281E12', a: 0.88 });

              for (let c = 0; c < 5; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 40,
                  color: c === 2 ? '#8CF0C4' : '#FFE094',
                });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#786240', w: 1.5, a: 0.6 });
              }

              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((130.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#786240', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 5; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, {
                      font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm',
                      size: isEN() ? 31 : 35,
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
                cnT: '能 4 层绝不盲目 6 层', enT: 'Right-Size Layers',
                cnB: '盲目加层成本直接翻倍', enB: 'Over-spec doubles cost',
                cnG: '按引脚与速率精准定层', enG: 'Match pins & speed',
              },
              {
                cx: 960, trig: 138.0,
                cnT: '高速线绝不跨地分割', enT: 'Never Cross Splits',
                cnB: '跨缝回流绕圈触发振铃', enB: 'Split slot causes ringing',
                cnG: '下方保证连续完整地平面', enG: 'Keep solid GND beneath',
              },
              {
                cx: 1570, trig: 138.6,
                cnT: '参考层紧贴信号层', enT: 'Tight Plane Spacing',
                cnB: '介质太厚难控 90Ω 阻抗', enB: 'Thick core widens traces',
                cnG: '半固化片 H ≤ 0.20 mm', enG: 'Keep Prepreg ≤ 0.20 mm',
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
                  fr.rect(-175, -110, 95, 76, { r: 8, fill: '#48B8A2', a: 0.85 });
                  fr.text('4L', -127, -72, { font: 'mono', size: 34, color: '#0E1A16' });
                  fr.rect(-45, -122, 95, 88, { r: 8, fill: '#FFD479', a: 0.85 });
                  fr.text('6L', 2, -78, { font: 'mono', size: 34, color: '#1E1508' });
                  fr.rect(85, -134, 95, 100, { r: 8, fill: '#FF8470', a: 0.85 });
                  fr.text('HDI', 132, -84, { font: 'mono', size: 32, color: '#240E0A' });
                } else if (i === 1) {
                  fr.rect(-175, -62, 140, 26, { fill: '#48B8A2' });
                  fr.rect(35, -62, 140, 26, { fill: '#48B8A2' });
                  fr.line(-160, -96, 160, -96, { color: '#FF7058', w: 5.5 });
                  fr.circle(0, -62, 34, { color: '#FF5E4D', w: 3.4 });
                } else {
                  fr.rect(-170, -118, 340, 14, { fill: '#FFD479' });
                  fr.rect(-170, -48, 340, 20, { fill: '#48B8A2' });
                  fr.text('H ≤ 0.20 mm', 0, -76, { font: 'mono', size: 30, color: '#9EF5CE' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 32 : 34, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#786240', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#7CE6B8', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 32 : 35, align: 'l', color: '#9EF5CE' });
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
            ['2-Layer PCB', 'Low-speed control & power boards (< 10 MHz)'],
            ['4-Layer PCB', 'SIG-GND-PWR-SIG: best ROI for MCU, USB & Wi-Fi'],
            ['6-Layer PCB', 'Dual-GND Faraday tunnel for BGA, DDR & multi-rail'],
            ['Impedance',   'Keep Prepreg H ≤ 0.20 mm for crisp 90Ω/100Ω pairs'],
            ['Return Path', 'Never route fast signals across a split GND/PWR slot'],
            ['Via Choice',  'Use Through vias first; HDI blind/buried only if dense'],
          ] : [
            ['2 层适用', '低速单片机、电源板与开关控制（无高速差分）'],
            ['4 层主力', 'SIG-GND-PWR-SIG：带 USB / 无线 / 电机首选，EMC 稳过'],
            ['6 层进阶', '密集 BGA、DDR 内存、多核电与强屏蔽双地法拉第隧道'],
            ['阻抗秘诀', '半固化片 H ≤ 0.20 mm，细至 0.22 mm 精准控 90Ω/100Ω'],
            ['回流红线', '高速信号正下方必有完整地平面，严禁跨电源分割缝'],
            ['过孔省钱', '能通孔绝不盲埋孔；手机级极高密再上激光 HDI'],
          ];

          const pBox = snappyPop(f, Math.round(144.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('选型项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（PCB 多层板实战速查表）', 'Remember This — Multilayer PCB Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#7A6440', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((144.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#7A6440', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#F2CA78' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 33 : 35, align: 'l', color: '#F8F2E8' });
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
