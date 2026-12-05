/* -*- coding: utf-8 -*-
 * EP21 《模具设计：做电极（铜公）与电火花放电 / Mold Design: EDM Electrodes & Electrical Discharge Machining》
 * 4K60 BT.709 Bilingual Single-Pass Hardware-L4 PBR Master (Updated Constitution 6 Hard Gates!)
 * 1. 一核建模：100% 加载 CadQuery 2.8 B-Rep 精密导出之 19 个 .glb 零件，全网格经 toCreasedNormals(30°) + EdgesGeometry(28°)
 * 2. 一渲双混：NVIDIA L4 真硬件 EGL WebGL (1.5x 超采样 2880×1620) 单次渲染复用绘制 CN/EN，一步 FFmpeg 升频出厂 4K60 BT.709 抗二压母带
 * 3. 标杆级明亮暖棕影棚光效 (exposure=1.48 + 暖棕琥珀影棚地平线与中心背晕)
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

  /* ==================== 2. 标杆级明亮影棚 PBR + RoomEnvironment (1.5x 超采样) ==================== */
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1.5); // L4 真硬件 GPU 上 2880×1620 仅需数毫秒，4K60 源头锐度拉满！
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
  const sparkLight = new THREE.PointLight(0xFFC862, 0.0, 10.0, 1.5);
  threeScene.add(ambLight, keyLight, fillLight, rimLight, sparkLight);

  const cadRoot = new THREE.Group();
  cadRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cadRoot);

  // 标杆级明亮物理材质库（淬硬模具钢 / 亮紫铜 / 高密石墨 / EROWA 精密夹头 / 重铸白层）
  const MATS = {
    moldSteel:   new THREE.MeshPhysicalMaterial({ color: 0x8A94A2, roughness: 0.34, metalness: 0.72, clearcoat: 0.24 }),
    steelCut:    new THREE.MeshPhysicalMaterial({ color: 0x7E8898, roughness: 0.38, metalness: 0.64, clearcoat: 0.20 }),
    carbideMill: new THREE.MeshPhysicalMaterial({ color: 0xD2D8E0, roughness: 0.22, metalness: 0.88, clearcoat: 0.26 }),
    copperRich:  new THREE.MeshPhysicalMaterial({ color: 0xE6804A, emissive: 0x3D1808, emissiveIntensity: 0.16, roughness: 0.24, metalness: 0.86, clearcoat: 0.36 }),
    copperBad:   new THREE.MeshPhysicalMaterial({ color: 0xE86250, emissive: 0x4A120A, emissiveIntensity: 0.22, roughness: 0.28, metalness: 0.76, clearcoat: 0.30 }),
    copperWorn:  new THREE.MeshPhysicalMaterial({ color: 0xCF784A, roughness: 0.42, metalness: 0.76, clearcoat: 0.18 }),
    copperSharp: new THREE.MeshPhysicalMaterial({ color: 0xF09258, emissive: 0x3A1A08, emissiveIntensity: 0.18, roughness: 0.20, metalness: 0.88, clearcoat: 0.42 }),
    graphite:    new THREE.MeshPhysicalMaterial({ color: 0x4C525C, roughness: 0.56, metalness: 0.28, clearcoat: 0.14 }),
    erowaSteel:  new THREE.MeshPhysicalMaterial({ color: 0xBCC6D2, roughness: 0.24, metalness: 0.84, clearcoat: 0.24 }),
    tankSlate:   new THREE.MeshPhysicalMaterial({ color: 0x465260, roughness: 0.44, metalness: 0.48, clearcoat: 0.18 }),
    nozzleBrass: new THREE.MeshPhysicalMaterial({ color: 0xDFB664, roughness: 0.26, metalness: 0.84 }),
    hazAmber:    new THREE.MeshPhysicalMaterial({ color: 0xD48A46, roughness: 0.42, metalness: 0.45 }),
    whiteLayer:  new THREE.MeshPhysicalMaterial({ color: 0xECEEF2, emissive: 0x262C36, emissiveIntensity: 0.25, roughness: 0.18, metalness: 0.65, clearcoat: 0.75 }),
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xF0D28C, transparent: true, opacity: 0.48 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x12100E, transparent: true, opacity: 0.80 });

  const PART_MAT_MAP = {
    steel_cnc_block:         MATS.moldSteel,
    cnc_endmill:             MATS.carbideMill,
    cnc_tip_broken:          MATS.copperBad,
    steel_master_core:       MATS.moldSteel,
    copper_electrode_master: MATS.copperRich,
    erowa_chuck_head:        MATS.erowaSteel,
    edm_oil_tank:            MATS.tankSlate,
    flushing_nozzle:         MATS.nozzleBrass,
    cut_steel_cavity:        MATS.steelCut,
    cut_cu_electrode:        MATS.copperRich,
    cut_steel_oversize:      MATS.steelCut,
    cut_cu_bad_1to1:         MATS.copperBad,
    cut_cu_rough_worn:       MATS.copperWorn,
    cut_cu_finish_sharp:     MATS.copperSharp,
    cmp_copper_elec:         MATS.copperRich,
    cmp_graphite_elec:       MATS.graphite,
    wl_steel_base:           MATS.steelCut,
    wl_haz_layer:            MATS.hazAmber,
    wl_white_skin:           MATS.whiteLayer,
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
        const holder = buildHolderFromGltf(gltf, mat, false);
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
    sparkLight.intensity = 0;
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
    x.lineWidth = w || 4.8; x.lineCap = 'round';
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

  function drawCadHorizDim(fr, xLeft, xRight, y, cnLabel, enLabel, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const label = L(cnLabel, enLabel);
    const col = o.color || '#FF8470';
    const fillCol = o.fill || '#261210';
    const font = isEN() ? 'sansm' : 'serif';
    const size = isEN() ? 32 : 36;
    const tw = measureW(fr, label, font, size);
    const pw = tw + 44, ph = 56;
    const xCtx = fr.x;
    fr.g({ a: pop.a }, () => {
      xCtx.save();
      xCtx.strokeStyle = 'rgba(255,130,110,0.82)';
      xCtx.lineWidth = 2.4;
      xCtx.setLineDash([7, 5]);
      xCtx.beginPath();
      xCtx.moveTo(xLeft, y - 56); xCtx.lineTo(xLeft, y + 12);
      xCtx.moveTo(xRight, y - 56); xCtx.lineTo(xRight, y + 12);
      xCtx.stroke();
      xCtx.setLineDash([]);
      xCtx.restore();
      fr.line(xLeft, y, xRight, y, { color: col, w: 3.2 });
      const midX = (xLeft + xRight) * 0.5;
      fr.g({ at: [midX, y + 42], s: pop.s }, () => {
        fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
        fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.2 });
        fr.text(label, 0, 0, { font, size, color: col, shadow: 0.65 });
      });
    });
  }

  // 坑 5 平滑 sin(pi*p) 脉冲微火花与油中气泡粒子（零瞬移闪烁！）
  function drawSparkBurst(fr, x0, x1, yFloor, yTop, t, intensity, colCore, colHalo) {
    if (intensity <= 0.02) return;
    const x = fr.x;
    x.save();
    x.globalCompositeOperation = 'lighter';
    // 底部放电等离子光带（保证 390px 手机端一眼看见 10,000 °C 微火花！）
    const pulse = 0.65 + 0.35 * Math.sin(t * 44.0);
    fr.glow((x0 + x1) * 0.5, yFloor - 6, Math.max(85, (x1 - x0) * 0.72), colHalo || '#FFAE38', 0.42 * intensity * pulse);
    for (let i = 0; i < 34; i++) {
      const rate = 3.4 + hash(i * 7.3) * 4.2;
      const ph = (t * rate + hash(i * 19.1)) % 1.0;
      const env = Math.sin(Math.PI * ph) * intensity;
      if (env <= 0.02) continue;
      const seed = Math.floor(t * rate) * 13.7 + i * 3.1;
      const sx = lerp(x0, x1, hash(seed));
      const sy = lerp(yFloor, yTop, ph * 0.52);
      const rad = (2.8 + hash(seed + 1.9) * 5.2) * env;
      const haloCol = (i % 4 === 0) ? '#9EEBFF' : (colHalo || '#FFAE38');
      fr.glow(sx, sy, rad * 5.8, haloCol, 0.64 * env);
      x.fillStyle = rgba(i % 3 === 0 ? '#FFFFFF' : (colCore || '#FFE694'), 0.96 * env);
      x.beginPath();
      x.arc(sx, sy, rad, 0, Math.PI * 2);
      x.fill();
    }
    x.restore();
  }

  /* ==================== 4. 双语单行直体粗衬线大字幕引擎 ==================== */
  const SUBTITLES = [
    // 开场痛点钩子 (0 - 15s)
    [0.3,  3.2, '模具钢里的锐利直角和深窄筋槽', '深窄筋槽', 'Sharp 90° corners and deep thin rib slots—', 'deep thin rib slots'],
    [3.3,  6.2, '圆铣刀清不出尖角，一深铣直接断刀', '直接断刀', 'round endmills leave fillets and snap under load', 'snap under load'],
    [6.4,  9.8, '模具厂靠“做电极 + 电火花放电”破局', '做电极 + 电火花放电', 'Mold shops solve this with EDM Electrodes', 'EDM Electrodes'],
    [9.9, 12.2, '全程不碰钢料，万度电火花精准蚀出型腔', '全程不碰钢料', 'Zero contact—10,000 °C sparks erode hard steel', '10,000 °C sparks'],
    [12.3,15.0, '今天拆透模具核心工艺：做电极与放电', '做电极与放电', 'Inside Mold Design: Electrodes & Sinker EDM', 'Electrodes & Sinker EDM'],

    // 第 1 层 (15 - 34s): 啥叫“做电极（拆铜公）”？
    [15.4,19.6, '所谓“做电极”，就是把凹槽反做成凸印章', '反做成凸印章', 'An electrode is a convex mirror-stamp of the slot', 'convex mirror-stamp'],
    [19.8,24.4, '模具钢上凹下去的窄筋，用紫铜铣出凸起筋条', '紫铜铣出凸起', 'Soft copper is milled easily into raised thin ribs', 'Soft copper'],
    [24.6,29.2, '顶部留分中基准台，装上 EROWA 快换夹头', '分中基准台', 'A datum base and EROWA chuck lock exact origin', 'datum base'],
    [29.4,33.6, '把电极对准模仁，凹槽的形状就能 1:1 复刻', '1:1 复刻', 'Lower the stamp—every concave feature mirrors 1:1', 'mirrors 1:1'],

    // 第 2 层 (34 - 58s): 啥叫“放电”？微米火花如何零接触啃硬钢
    [34.4,39.4, '切开正前剖面：模仁完全浸在绝缘火花油里', '绝缘火花油', 'Side cutaway: steel submerges in dielectric oil', 'dielectric oil'],
    [39.6,44.6, '电极逼近钢料，刻意留出 0.05 mm 放电间隙', '0.05 mm 放电间隙', 'The electrode stops 0.05 mm shy—never touching', '0.05 mm shy'],
    [44.8,50.8, '高压击穿油膜，每秒爆发上万次万度微电火花', '万度微电火花', 'High voltage fires 10,000 °C micro-sparks per second', '10,000 °C micro-sparks'],
    [51.0,57.6, '局部熔化汽化并由火花油冲走，切削力彻底归零', '切削力彻底归零', 'Oil flushes debris away—with zero cutting force!', 'zero cutting force'],

    // 第 3 层 (58 - 84s): 减火花位 + 粗公精公双电极
    [58.4,63.8, '新手最大坑：按图纸 1:1 做电极会发生什么？', '1:1 做电极', 'Rookie trap: what if you machine a 1:1 electrode?', '1:1 electrode'],
    [64.0,69.6, '加上两侧放电间隙，槽宽直接超差 +0.30 mm 报废', '超差 +0.30 mm', 'Side spark gaps widen the slot by +0.30 mm—scrap!', '+0.30 mm—scrap!'],
    [70.0,76.8, '正解是单边“减火花位”，并配粗公、精公两把电极', '减火花位', 'Fix: undersize the electrode and split Rough + Finish', 'undersize'],
    [77.0,83.6, '粗公大电流快蚀但烧钝尖角，精公微脉冲修出镜面', '精公微脉冲修出镜面', 'Rougher wears round; Finisher restores razor corners', 'razor corners'],

    // 第 4 层 (84 - 110s): 紫铜 vs 石墨 + 放电四大优势
    [84.4,90.4, '电极主要有两种材料：高纯紫铜与高密等静压石墨', '紫铜与石墨', 'Two electrode materials: pure Copper vs. Graphite', 'Copper vs. Graphite'],
    [90.6,96.8, '紫铜适合精密镜面小筋，石墨耐 3650°C、大型腔快 3 倍', '大型腔快 3 倍', 'Copper wins mirror detail; Graphite cuts 3× faster', 'cuts 3× faster'],
    [97.4,103.6, '放电加工凭四大优势，至今在模具界无可替代', '四大优势', 'Four reasons Sinker EDM remains irreplaceable:', 'Four reasons'],
    [103.8,109.6, '无视 HRC 60 硬度、零切削力、绝对清角、自带火花纹', '无视 HRC 60 硬度', 'Ignores HRC 60, zero force, sharp corners, VDI texture', 'Ignores HRC 60'],

    // 第 5 层 (110 - 128s): 积碳拉弧 + 跳刀排渣 + 重铸白层
    [110.4,115.2, '深窄槽如果排渣不畅，铁屑堆积立刻引发积碳拉弧', '积碳拉弧', 'Trapped debris triggers destructive carbon arcing', 'carbon arcing'],
    [115.4,119.6, '靠周期性“跳刀抽油”把废渣抽净，才不会烧出麻坑', '跳刀抽油', 'Periodic jump-flushing pumps slag out cleanly', 'jump-flushing'],
    [119.8,127.6, '放电表层会留 5–15 μm 脆硬白层，精密模必做省模抛光', '脆硬白层', 'Sparks leave a 5–15 μm white layer—polish precision molds', '5–15 μm white layer'],

    // 第 6 层 (128 - 143s): 三工艺选型表 + DFM 降本三红线
    [128.4,135.8, '大面开粗靠 CNC，通孔斜度找慢走丝，深窄清角盲腔靠放电', '深窄清角盲腔靠放电', 'Bulk: CNC · Through-cuts: Wire · Blind ribs: Sinker EDM', 'Blind ribs: Sinker EDM'],
    [136.2,142.6, '省钱三红线：能倒 R 角不硬清角、超深筋拆镶件、同特征拼电极', '省钱三红线', 'Save cost: add fillets, split deep inserts, gang electrodes', 'Save cost'],

    // 第 7 层 (143 - 156s): 实战速查表 — 截图留着
    [143.4,149.4, '把这六条模具电极与放电硬核准则装进口袋', '六条模具电极', 'Keep these six Mold EDM electrode rules handy', 'six Mold EDM'],
    [149.6,155.8, '截图留着', '截图留着', 'Screenshot This', 'Screenshot This'],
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

  /* ==================== 5. 加载全部 19 个 CadQuery B-Rep .glb 并启动主片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.026,
      meta: { episode: 'ep21_mold_edm_electrode', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
      draw(fr, t) {
        const collecting = !!fr.collecting;
        const f = fr.frame;
        const dip = dips(t, [12.2, 15.0, 34.0, 58.0, 84.0, 110.0, 128.0, 143.0], 0.35);
        fr.look.bgo = { warm: 1.25, pool: 1.45 * dip, floor: 0.72 * dip, horizon: 0.58 * dip, dust: 1.05 };

        const need3D = !collecting && (Math.abs(t - LAST_3D_T) > 1e-6);
        let useThree = need3D ? false : LAST_USE_THREE;
        if (need3D) hideAllParts();

        /* ==================== 开场痛点钩子 (0.0 - 15.0s, 坑 26 分拍居中!) ==================== */
        scene(fr, t, 0.0, 15.0, (_lt, sk) => {
          fr.sfx(0.4, 'chord', { gain: 0.9 });
          fr.sfx(3.2, 'cnc_chatter', { dur: 2.3 });
          fr.sfx(6.4, 'hinge_slide', {});
          fr.sfx(7.6, 'edm_spark', { dur: 3.8 });
          fr.sfx(11.4, 'confirm_chime', {});
          fr.sfx(12.25, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              // 前半拍：纯反例居中 — CNC 细铣刀试图清深窄直角槽，高频弹刀并在 4.85s 断裂！
              useThree = true;
              const yaw = lerp(-0.34, 0.24, t / 6.2);
              setOrtho(4.6, [18 * Math.sin(yaw), 9.6, 18 * Math.cos(yaw)], [0.0, 1.85, 0.0]);
              PARTS.steel_cnc_block.visible = true;
              const snapped = (t >= 4.85);
              const vib = (!snapped && t >= 3.2) ? Math.sin(t * 72.0) * 0.09 : 0.0;
              PARTS.cnc_endmill.visible = true;
              PARTS.cnc_endmill.position.set(lerp(-1.1, 0.4, clamp(t / 4.8, 0, 1)) + vib, 0, snapped ? 0.55 : lerp(0.4, -0.95, seg(t, 0.8, 3.6)));
              PARTS.cnc_endmill.rotation.set(0, 0, t * 22.0);
              if (snapped) {
                const fall = E.out3(seg(t, 4.85, 5.4));
                PARTS.cnc_tip_broken.visible = true;
                PARTS.cnc_tip_broken.position.set(0.4 + 0.35 * fall, -0.2 * fall, -0.25 * fall);
                PARTS.cnc_tip_broken.rotation.set(0.55 * fall, 0.42 * fall, 0.2);
              }
            } else if (t < 12.2) {
              // 后半拍：反例彻底隐藏，母体模仁 + 紫铜印章电极 + 火花油槽居中登场！
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const sink = E.io3(seg(t, 7.2, 11.4));
              const yaw = lerp(-0.36, 0.34, E.io3(p));
              setOrtho(5.75, [19 * Math.sin(yaw), 10.6, 19 * Math.cos(yaw)], [0.0, 2.25, 0.0]);
              PARTS.edm_oil_tank.visible = true;
              PARTS.steel_master_core.visible = true;
              PARTS.flushing_nozzle.visible = true;
              PARTS.copper_electrode_master.visible = true;
              PARTS.erowa_chuck_head.visible = true;
              const dz = lerp(0.60, -1.05, sink);
              PARTS.copper_electrode_master.position.set(0, 0, dz);
              PARTS.erowa_chuck_head.position.set(0, 0, dz);
              if (t >= 7.6 && t <= 11.6) {
                sparkLight.position.set(0, 1.4, 0);
                sparkLight.intensity = 6.5 * (0.65 + 0.35 * Math.sin(t * 48.0));
              }
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(3.2 * FPS), Math.round(6.0 * FPS));
            const [cx, cy] = projCQ(0.4, 0.0, 1.85);
            if (pBad.a > 0.01) {
              fr.circle(cx, cy, 136 * pBad.s, { color: '#FF5E4D', w: 4.2, a: pBad.a, glow: 14 });
              drawFormulaPill(fr, W * 0.5, 170, 'CNC 细铣刀：留圆角 · 深铣弹刀断刀', 'Round Endmill: Leaves Fillets & Snaps Deep', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(7.6 * FPS), Math.round(12.0 * FPS));
            const [sx, sy] = projCQ(0.0, 0.0, 1.55);
            if (t >= 7.6 && t <= 11.6) {
              drawSparkBurst(fr, sx - 160, sx + 160, sy + 20, sy - 90, t, 0.95, '#FFF2B2', '#FFAE38');
            }
            drawFormulaPill(fr, W * 0.5, 170, '紫铜电极 + 10,000 °C 脉冲电火花 · 零接触蚀钢', 'Copper Electrode + 10,000 °C Sparks · Zero Force', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('做电极与放电加工', 'MOLD EDM ELECTRODES'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 108 : 138, track: isEN() ? 6 : 12, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 320, 548, W * 0.5 + 320, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('凹凸镜像拆铜公 · 0.05 mm 万度火花 · 粗精双电极', 'Mirror Copper Stamp · 0.05 mm Spark Gap · Rough & Finish'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 35 : 40, track: 3, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 啥叫“做电极（拆铜公）”？ ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'witness_tick', { pan: -0.35 });
          fr.sfx(17.0, 'witness_tick', { pan: 0.35 });
          fr.sfx(18.0, 'witness_tick', { pan: -0.35 });
          fr.sfx(19.0, 'witness_tick', { pan: 0.35 });
          fr.sfx(20.0, 'witness_tick', { pan: 0.0 });
          fr.sfx(24.6, 'hinge_slide', {});
          fr.sfx(29.4, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 1, '啥叫拆铜公做电极', 'What Is an Electrode', '', '', sk);

          const isMatch = (t >= 24.4);
          const matchP = E.io3(seg(t, 24.6, 29.2));
          const dz = isMatch ? lerp(0.85, -1.02, matchP) : 0.85;
          const yaw = lerp(0.50, 0.22, seg(t, 15.0, 34.0));

          if (need3D) {
            useThree = true;
            setOrtho(6.35, [19 * Math.sin(yaw), 10.6, 19 * Math.cos(yaw)], [0.0, 2.55, 0.0]);
            PARTS.edm_oil_tank.visible = true;
            PARTS.steel_master_core.visible = true;
            PARTS.flushing_nozzle.visible = true;
            PARTS.copper_electrode_master.visible = true;
            PARTS.erowa_chuck_head.visible = true;
            PARTS.copper_electrode_master.position.set(0, 0, dz);
            PARTS.erowa_chuck_head.position.set(0, 0, dz);
          }

          if (!isMatch) {
            const p1 = snappyWindow(f, Math.round(16.0 * FPS), Math.round(24.1 * FPS));
            const p2 = snappyWindow(f, Math.round(17.0 * FPS), Math.round(24.1 * FPS));
            const p3 = snappyWindow(f, Math.round(18.0 * FPS), Math.round(24.1 * FPS));
            const p4 = snappyWindow(f, Math.round(19.0 * FPS), Math.round(24.1 * FPS));
            const p5 = snappyWindow(f, Math.round(20.0 * FPS), Math.round(24.1 * FPS));

            const [cx, cy] = projCQ(0.0, 0.0, 5.4 + dz);
            const [dx, dy] = projCQ(2.7, 0.0, 4.0 + dz);
            const [bx, by] = projCQ(-2.1, -1.0, 2.55 + dz);
            const [nx, ny] = projCQ(4.9, 0.0, 2.75);
            const [sx, sy] = projCQ(-3.6, -2.6, 1.3);

            drawBareLeader(fr, cx, cy, 385, 165, 'EROWA 快换夹头', 'EROWA Quick Chuck', p1, { align: 'r', color: '#D6E0EC' });
            drawBareLeader(fr, dx, dy, 1520, 235, '分中基准台 (基准角)', 'Datum Reference Base', p2, { align: 'l', color: '#FFD479' });
            drawBareLeader(fr, bx, by, 355, 430, '紫铜电极 (凸模印章)', 'Copper Rib Stamp', p3, { align: 'r', color: '#FFA874' });
            drawBareLeader(fr, nx, ny, 1560, 445, '火花油冲液喷嘴', 'Dielectric Oil Nozzle', p4, { align: 'l', color: '#9AEBFF' });
            drawBareLeader(fr, sx, sy, 355, 695, '淬硬模具钢模仁 (凹腔)', 'Hardened Mold Core', p5, { align: 'r', color: '#C8D4E2' });
          } else {
            const pM = snappyWindow(f, Math.round(25.0 * FPS), Math.round(33.5 * FPS));
            const [ax, ay] = projCQ(0.0, 0.0, 3.6 + dz);
            drawForceArrow(fr, ax, ay - 120, ax, ay - 24, '#FFD479', pM.a * (1 - 0.5 * matchP), 5.2);
            drawFormulaPill(fr, W * 0.5, 178, '凹槽反拆成凸电极 · 阴阳 1:1 精准复刻', 'Concave Slot → Convex Stamp · 1:1 Mirror', pM, { color: '#FFD479', fill: '#1F170F' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 啥叫“放电”？微米火花零接触蚀钢 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'witness_tick', { pan: -0.35 });
          fr.sfx(36.0, 'witness_tick', { pan: 0.35 });
          fr.sfx(37.0, 'witness_tick', { pan: 0.0 });
          fr.sfx(40.8, 'caliper_ping', { pitch: 'E6' });
          fr.sfx(44.8, 'edm_spark', { dur: 6.2 });
          fr.sfx(51.4, 'oil_flush', { dur: 2.2 });
          fr.sfx(54.0, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '微米火花放电原理', 'Spark Erosion Physics', '放大示意 · 180° 剖面', 'Enlarged · Side Ortho', sk);

          const descend = E.io3(seg(t, 38.0, 41.2));
          const sparkOn = (t >= 44.2);
          const dz = lerp(0.55, -0.32, descend);

          if (need3D) {
            useThree = true;
            setOrtho(4.45, [0.0, 2.05, 22.0], [0.0, 1.65, 0.0]);
            PARTS.cut_steel_cavity.visible = true;
            PARTS.cut_cu_electrode.visible = true;
            PARTS.cut_cu_electrode.position.set(0, 0, dz);
            if (sparkOn) {
              sparkLight.position.set(0, 0.9, 1.8);
              sparkLight.intensity = 7.5 * (0.6 + 0.4 * Math.sin(t * 54.0));
            }
          }

          // 淡琥珀半透绝缘火花油池叠层（精确锁定 3D 剖面高度！）
          const [oL, oTop] = projCQ(-5.4, -1.4, 2.52);
          const [oR, oBot] = projCQ(5.4, -1.4, 0.0);
          fr.rect(oL, oTop, oR - oL, oBot - oTop, { fill: '#D8A24A', a: 0.14 });
          fr.line(oL, oTop, oR, oTop, { color: '#F2C978', w: 2.2, a: 0.55 });

          const [gL, gFloor] = projCQ(-0.72, -1.4, 0.62);
          const [gR, gElecBot] = projCQ(0.72, -1.4, 1.05 + dz);
          const [wallL] = projCQ(-0.90, -1.4, 1.2);
          const [wallR] = projCQ(0.90, -1.4, 1.2);

          if (t < 43.8) {
            const p1 = snappyWindow(f, Math.round(35.0 * FPS), Math.round(43.4 * FPS));
            const p2 = snappyWindow(f, Math.round(36.0 * FPS), Math.round(43.4 * FPS));
            const p3 = snappyWindow(f, Math.round(37.0 * FPS), Math.round(43.4 * FPS));
            const [ex, ey] = projCQ(-1.6, -1.4, 3.2 + dz);
            const [sx, sy] = projCQ(3.5, -1.4, 0.72);
            drawBareLeader(fr, ex, ey, 355, 220, '紫铜电极 (负极 -)', 'Copper Electrode (-)', p1, { align: 'r', color: '#FFA874' });
            drawBareLeader(fr, oR - 110, oTop + 8, 1520, 260, '绝缘火花油池', 'Dielectric Oil Bath', p2, { align: 'l', color: '#F2CA78' });
            // 锚到暗色背景区（钢块底边下方），彻底避免白字压灰钢发虚！
            drawBareLeader(fr, sx, sy, 1340, 818, '淬硬模具钢 (正极 +)', 'Hardened Steel (+)', p3, { align: 'l', color: '#D6E2F0' });

            if (t >= 40.5) {
              const pGap = snappyWindow(f, Math.round(40.8 * FPS), Math.round(43.6 * FPS));
              drawFormulaPill(fr, W * 0.5, 174, '不碰钢料！刻意保持 0.05 mm 放电间隙', 'Zero Contact! Precise 0.05 mm Spark Gap', pGap, { color: '#FFD479', fill: '#1F170F' });
            }
          }

          if (sparkOn) {
            // 底部与两侧间隙爆发 10,000 °C 脉冲电火花 + 冲油排渣微粒上浮！
            drawSparkBurst(fr, gL - 18, gR + 18, gFloor, gElecBot - 40, t, 1.0, '#FFF5C2', '#FFAE38');

            // 冲油排渣流向矢量（沿两侧狭窄油缝向上冲出铁屑！）
            const flA = fade(t, 49.0, 57.6, 0.35, 0.35);
            if (flA > 0.02) {
              drawForceArrow(fr, wallL - 10, gFloor - 18, wallL - 10, oTop - 16, '#7CE6F5', flA, 4.6);
              drawForceArrow(fr, wallR + 10, gFloor - 18, wallR + 10, oTop - 16, '#7CE6F5', flA, 4.6);
              // 上浮微熔渣粒子
              for (let k = 0; k < 6; k++) {
                const ph = (t * 1.45 + k * 0.17) % 1.0;
                const dy = lerp(gFloor - 12, oTop - 22, ph);
                const sideX = (k % 2 === 0) ? (wallL - 10) : (wallR + 10);
                fr.circle(sideX + Math.sin(ph * 9 + k) * 5, dy, 4.2, { fill: '#A8F2FF', a: Math.sin(Math.PI * ph) * flA });
              }
              // 移入深色背景区的深青高对比药丸，手机 390px 一眼秒读！
              drawFormulaPill(fr, wallR + 215, oTop - 52, '↑ 高压冲油排渣', '↑ Oil Flushes Slag', { a: flA, s: 1.0 }, {
                color: '#8EF0FF', fill: '#0D2228', size: isEN() ? 30 : 32, h: 60, minW: 240,
              });
            }

            // 左侧实时硬核物理看板
            const pDash = snappyWindow(f, Math.round(45.2 * FPS), Math.round(57.6 * FPS));
            const pulseFreq = Math.round(18 + 6 * Math.sin(t * 7.0));
            fr.g({ a: pDash.a }, () => {
              const bx = 68, by = 148, bw = isEN() ? 465 : 425, bh = 278;
              fr.rect(bx, by, bw, bh, { r: 20, fill: '#1B150E', a: 0.90 });
              fr.rect(bx, by, bw, bh, { r: 20, color: '#D2A658', w: 2.2 });
              fr.text(L('电火花放电实测参数', 'EDM Spark Live Data'), bx + 26, by + 40, { font: isEN() ? 'sansm' : 'serif', size: 34, align: 'l', color: '#FFE094' });
              fr.line(bx + 22, by + 70, bx + bw - 22, by + 70, { color: '#786240', w: 1.4, a: 0.7 });
              fr.text(L('峰值温度：10,000 °C', 'Spark Temp: 10,000 °C'), bx + 26, by + 112, { font: 'mono', size: 33, align: 'l', color: '#FFAE52' });
              fr.text(L('机械切削力：0 N', 'Cutting Force: 0 N'), bx + 26, by + 158, { font: 'mono', size: 33, align: 'l', color: '#8CF0C4' });
              fr.text(L('放电间隙：0.05 mm', 'Spark Gap: 0.05 mm'), bx + 26, by + 204, { font: 'mono', size: 33, align: 'l', color: '#FFD479' });
              fr.text(L(`脉冲频率：${pulseFreq} kHz`, `Pulse Rate: ${pulseFreq} kHz`), bx + 26, by + 250, { font: 'mono', size: 33, align: 'l', color: '#D4C8B4' });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 减火花位翻车 vs 粗公精公双电极 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(60.0, 'edm_spark', { dur: 3.4 });
          fr.sfx(64.2, 'warn_impact', {});
          fr.sfx(70.2, 'hinge_slide', {});
          fr.sfx(72.0, 'step_chime', { idx: 1, pan: -0.4 });
          fr.sfx(76.4, 'step_chime', { idx: 4, pan: 0.4 });
          fr.sfx(79.6, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isBad = (t < 70.0);
          drawLayerHUD(
            fr, 3,
            isBad ? '1:1 做电极超差翻车' : '粗公 + 精公减火花位',
            isBad ? '1:1 Oversize Trap' : 'Undersize: Rough & Finish',
            '放大示意 · 间隙公差',
            'Enlarged · Spark Gap',
            sk
          );

          if (need3D) {
            useThree = true;
            if (isBad) {
              setOrtho(4.45, [0.0, 2.0, 22.0], [0.0, 1.55, 0.0]);
              PARTS.cut_steel_oversize.visible = true;
              PARTS.cut_cu_bad_1to1.visible = true;
              PARTS.cut_cu_bad_1to1.position.set(0, 0, lerp(0.4, -0.32, E.io3(seg(t, 58.6, 62.6))));
            } else {
              // 左右同屏对比：左 粗公（大火花位、角部烧钝） vs 右 精公（小火花位、清角锐利！）
              setOrtho(4.45, [0.0, 2.3, 22.0], [0.0, 2.1, 0.0]);
              PARTS.cut_cu_rough_worn.visible = true;
              PARTS.cut_cu_rough_worn.position.set(-3.4, 0, 0.0);
              PARTS.cut_cu_finish_sharp.visible = true;
              PARTS.cut_cu_finish_sharp.position.set(3.4, 0, 0.0);
            }
          }

          if (isBad) {
            const pErr = snappyWindow(f, Math.round(64.0 * FPS), Math.round(69.7 * FPS));
            const [slL, slY] = projCQ(-1.22, -1.4, 1.25);
            const [elL] = projCQ(-0.90, -1.4, 1.25);
            const [elR] = projCQ(0.90, -1.4, 1.25);
            const [slR] = projCQ(1.22, -1.4, 1.25);
            const [, botY] = projCQ(0.0, -1.4, 0.55);
            const [, steelBotY] = projCQ(0.0, -1.4, 0.0);
            const [, steelTopY] = projCQ(0.0, -1.4, 2.35);
            if (t >= 60.0 && t < 64.0) {
              drawSparkBurst(fr, elL - 10, elR + 10, botY, slY, t, 0.85, '#FFCC78', '#FF6852');
            }
            if (pErr.a > 0.01) {
              // 双侧超差红带高亮 + 左右双侧 +0.15 mm 间隙引线标注！
              fr.rect(slL, steelTopY, elL - slL, botY - steelTopY, { fill: '#FF5040', a: 0.52 * pErr.a });
              fr.rect(elR, steelTopY, slR - elR, botY - steelTopY, { fill: '#FF5040', a: 0.52 * pErr.a });
              drawBareLeader(fr, (slL + elL) * 0.5, steelTopY + 12, 620, 315, '左侧间隙 +0.15 mm', 'Left Gap +0.15 mm', pErr, { align: 'r', color: '#FF8A78', size: isEN() ? 31 : 34 });
              drawBareLeader(fr, (elR + slR) * 0.5, steelTopY + 12, 1300, 315, '右侧间隙 +0.15 mm', 'Right Gap +0.15 mm', pErr, { align: 'l', color: '#FF8A78', size: isEN() ? 31 : 34 });
              // 放在钢块底边下方的暗色区高对比红底药丸，100% 清晰无白灰碰撞！
              drawCadHorizDim(fr, slL, slR, steelBotY + 26, '实打槽宽超差 +0.30 mm！', 'Oversized Slot +0.30 mm!', pErr, { color: '#FF8470', fill: '#261210' });
              drawFormulaPill(fr, W * 0.5, 174, '1:1 不减火花位：两侧各宽 0.15 mm 报废', 'No Undersize: +0.15 mm/Side → Scrap!', pErr, { color: '#FF7E6B', fill: '#261210' });
            }
          } else {
            const pR = snappyPop(f, Math.round(71.2 * FPS));
            const pF = snappyPop(f, Math.round(76.2 * FPS));
            const [lx, lBotY] = projCQ(-3.4, -1.4, 1.15);
            const [rx, rBotY] = projCQ(3.4, -1.4, 1.10);

            fr.g({ a: pR.a }, () => {
              fr.text(L('粗公 (Roughing)', 'Roughing Electrode'), lx, 196, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#FFA468', shadow: 0.88 });
              fr.text(L('单边减 0.25 mm · 大电流快蚀 90%', '−0.25 mm/side · Fast 90% Removal'), lx, 250, { font: 'sansm', size: isEN() ? 32 : 35, color: '#E8D8C4', shadow: 0.85 });
              fr.circle(lx - 72, lBotY - 12, 52, { color: '#FF6E58', w: 4.2, glow: 12 });
              fr.text(L('角部损耗烧钝 · Ra 6.3', 'Corners Wear Round · Ra 6.3'), lx, 756, { font: 'sansm', size: isEN() ? 33 : 36, color: '#FF9478', shadow: 0.88 });
            });

            fr.g({ a: pF.a }, () => {
              fr.text(L('精公 (Finishing)', 'Finishing Electrode'), rx, 196, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#8CF0C4', shadow: 0.88 });
              fr.text(L('单边减 0.06 mm · 微脉冲精修', '−0.06 mm/side · Fine Micro-Pulse'), rx, 250, { font: 'sansm', size: isEN() ? 32 : 35, color: '#E8D8C4', shadow: 0.85 });
              fr.circle(rx + 88, rBotY - 8, 52, { color: '#7CE6B8', w: 4.2, glow: 12 });
              fr.text(L('清角锐利 R0.05 · 镜面 Ra 0.4', 'Razor R0.05 Corner · Ra 0.4'), rx, 756, { font: 'sansm', size: isEN() ? 33 : 36, color: '#8CF0C4', shadow: 0.88 });
              if (t >= 79.6) {
                const pc = snappyPop(f, Math.round(79.6 * FPS));
                drawCheck(fr, rx + 215, 196, 20, '#7CE6B8', pc.a);
              }
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 紫铜 vs 石墨 + 放电加工四大王牌优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isMatCmp = (t < 97.2);
          drawLayerHUD(
            fr, 4,
            isMatCmp ? '紫铜 vs 石墨电极' : '放电加工四大优势',
            isMatCmp ? 'Copper vs. Graphite' : '4 Core EDM Advantages',
            '', '', sk
          );

          if (isMatCmp) {
            const rot = Math.sin(seg(t, 84.0, 97.2) * Math.PI) * 0.35;
            if (need3D) {
              useThree = true;
              setOrtho(4.4, [0.0, 7.6, 15.5], [0.0, 0.85, 0.0]);
              PARTS.cmp_copper_elec.visible = true;
              PARTS.cmp_copper_elec.position.set(-3.4, 0, 0);
              PARTS.cmp_copper_elec.rotation.set(0, 0, 0.30 + rot);

              PARTS.cmp_graphite_elec.visible = true;
              PARTS.cmp_graphite_elec.position.set(3.4, 0, 0);
              PARTS.cmp_graphite_elec.rotation.set(0, 0, -0.30 - rot);
            }

            const pCu = snappyPop(f, Math.round(84.8 * FPS));
            const pGr = snappyPop(f, Math.round(88.2 * FPS));
            const [lx] = projCQ(-3.4, 0, 0.8);
            const [rx] = projCQ(3.4, 0, 0.8);

            fr.g({ a: pCu.a }, () => {
              fr.text(L('高纯紫铜电极 (红铜)', 'Pure Copper (C11000)'), lx, 188, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#FFA874', shadow: 0.88 });
              fr.text(L('镜面 Ra 0.2 · 韧性好不崩角', 'Mirror Ra 0.2 · Tough Fine Ribs'), lx, 742, { font: 'sansm', size: isEN() ? 33 : 36, color: '#F2E6D4', shadow: 0.88 });
              fr.text(L('适合：光学镜面 · 精密小筋', 'Best: Optics & Precision Slots'), lx, 792, { font: 'sansm', size: isEN() ? 32 : 34, color: '#FFD479', shadow: 0.88 });
            });

            fr.g({ a: pGr.a }, () => {
              fr.text(L('等静压石墨电极', 'Isostatic Graphite'), rx, 188, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#8CF0C4', shadow: 0.88 });
              fr.text(L('耐 3650°C · 损耗 <0.5% · 铣削快 3×', '3650 °C · <0.5% Wear · 3× Faster CNC'), rx, 742, { font: 'sansm', size: isEN() ? 33 : 36, color: '#F2E6D4', shadow: 0.88 });
              fr.text(L('适合：汽车保险杠 · 大型深腔', 'Best: Auto & Large Deep Cavities'), rx, 792, { font: 'sansm', size: isEN() ? 32 : 34, color: '#8CF0C4', shadow: 0.88 });
            });
          } else {
            // Part B (97.2 - 110.0s): 2x2 高密大字「放电加工四大不可替代优势」矩阵！
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '无视材料硬度', enT: 'Ignores Hardness', cnD: 'HRC 60 淬硬钢、硬质合金照打不误', enD: 'Cuts HRC 60 hardened steel & carbide', cnS: '热处理后精修 · 零变形', enS: 'Post-heat-treat · Zero warp', col: '#FFD479' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '零机械切削力', enT: 'Zero Cutting Force', cnD: '非接触放电，30:1 极薄深筋不弹刀', enD: 'Non-contact: 30:1 thin ribs never flex', cnS: '彻底告别振纹与断刀', enS: 'Zero chatter · Zero tool snap', col: '#8CF0C4' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '清角与异形盲腔', enT: 'Sharp Blind Cavities', cnD: 'CNC 圆刀够不到的 R0.05 尖角一次成型', enD: 'R0.05 inner corners impossible for CNC', cnS: '窄筋、异形盲槽一击搞定', enS: 'Deep blind geometry in 1 sink', col: '#FFA874' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '自带可控火花纹', enT: 'Built-In VDI Texture', cnD: '微米凹坑形成均匀 VDI 哑光磨砂面', enD: 'Uniform micro-matte VDI surface finish', cnS: '防塑件粘模 · 省去二次喷砂', enS: 'Aids mold release · No blasting', col: '#9EE6F8' },
            ];
            advs.forEach((a) => {
              const pop = snappyPop(f, Math.round(a.trig * FPS));
              const cw = 800, ch = 280;
              fr.g({ at: [a.cx, a.cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, fill: '#1B150E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, color: a.col, w: 2.4 });
                fr.text(a.tag, -cw * 0.5 + 48, -74, { font: 'mono', size: 46, align: 'l', color: a.col });
                fr.text(L(a.cnT, a.enT), -cw * 0.5 + 132, -74, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 42 : 46, align: 'l', color: '#FFF6E4' });
                fr.line(-cw * 0.44, -22, cw * 0.44, -22, { color: '#786240', w: 1.5, a: 0.65 });
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 33 : 36, align: 'l', color: '#E8DEC8' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 33 : 36, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 积碳拉弧跳刀排渣 + 重铸白层剖面 ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'arc_short', { dur: 3.6 });
          fr.sfx(115.2, 'oil_flush', { dur: 2.6 });
          fr.sfx(118.2, 'confirm_chime', {});
          fr.sfx(120.2, 'hinge_slide', {});
          fr.sfx(122.0, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          const isArcPhase = (t < 119.6);
          drawLayerHUD(
            fr, 5,
            isArcPhase ? '积碳拉弧与跳刀排渣' : '重铸白层与省模',
            isArcPhase ? 'Arcing & Jump Flush' : 'Recast White Layer',
            '放大示意 · 剖面',
            'Enlarged · Micro Cutaway',
            sk
          );

          if (isArcPhase) {
            const isJump = (t >= 115.0);
            const jumpWave = isJump ? Math.abs(Math.sin(seg(t, 115.0, 119.4) * Math.PI * 2.5)) : 0.0;
            const dz = -0.32 + 0.85 * jumpWave;

            if (need3D) {
              useThree = true;
              setOrtho(4.45, [0.0, 2.05, 22.0], [0.0, 1.65, 0.0]);
              PARTS.cut_steel_cavity.visible = true;
              PARTS.cut_cu_electrode.visible = true;
              PARTS.cut_cu_electrode.position.set(0, 0, dz);
            }

            const [gL, gFloor] = projCQ(-0.72, -1.4, 0.62);
            const [gR, gBot] = projCQ(0.72, -1.4, 1.05 + dz);
            const [wallL, topY] = projCQ(-0.90, -1.4, 2.30);
            const [wallR] = projCQ(0.90, -1.4, 2.30);

            if (!isJump) {
              // 积碳拉弧：槽底淤积黑渣 + 刺眼红橙短路电弧！
              fr.rect(gL - 12, gFloor - 26, (gR - gL) + 24, 26, { r: 6, fill: '#221814', a: 0.92 });
              drawSparkBurst(fr, gL, gR, gFloor - 10, gBot, t, 1.25, '#FF7852', '#FF3820');
              const pArc = snappyWindow(f, Math.round(110.6 * FPS), Math.round(114.8 * FPS));
              fr.circle(W * 0.5, gFloor - 16, 114 * pArc.s, { color: '#FF4E3D', w: 4.4, a: pArc.a, glow: 14 });
              drawBareLeader(fr, W * 0.5 + 88, gFloor - 12, 1340, 818, '铁屑碳渣堆积 · 短路拉弧', 'Trapped Carbon · Short Arc', pArc, { align: 'l', color: '#FF8A78', size: isEN() ? 32 : 36 });
              drawFormulaPill(fr, W * 0.5, 174, '废渣排不出 → 短路积碳拉弧烧伤模仁！', 'Trapped Slag → Carbon Arcing Burns Cavity!', pArc, { color: '#FF7E6B', fill: '#261210' });
            } else {
              // 周期性跳刀抽油排渣！
              const pJ = snappyWindow(f, Math.round(115.2 * FPS), Math.round(119.4 * FPS));
              drawForceArrow(fr, W * 0.5, gBot - 150, W * 0.5, gBot - 255, '#8CF0C4', pJ.a, 5.4);
              drawForceArrow(fr, wallL - 12, gFloor - 15, wallL - 12, topY - 52, '#7CE6F5', pJ.a, 4.8);
              drawForceArrow(fr, wallR + 12, gFloor - 15, wallR + 12, topY - 52, '#7CE6F5', pJ.a, 4.8);
              for (let k = 0; k < 8; k++) {
                const ph = (t * 1.8 + k * 0.125) % 1.0;
                const dy = lerp(gFloor - 12, topY - 58, ph);
                const sx = (k % 2 === 0) ? (wallL - 12) : (wallR + 12);
                fr.circle(sx + Math.sin(ph * 10 + k) * 5, dy, 4.8, { fill: '#A2F5FF', a: Math.sin(Math.PI * ph) * pJ.a });
              }
              drawFormulaPill(fr, wallR + 225, topY - 66, '↑ 跳刀泵吸排渣', '↑ Jump Pumps Slag', pJ, { color: '#8EF0FF', fill: '#0D2228', size: isEN() ? 30 : 32, h: 60, minW: 240 });
              drawFormulaPill(fr, W * 0.5, 174, '周期性跳刀抽油 · 彻底排净废渣防拉弧', 'Jump Flushing Pumps Debris Out Cleanly', pJ, { color: '#8CF0C4', fill: '#0F221A' });
            }
          } else {
            // Part B (119.6 - 128.0s): 重铸白层 (5-15 μm) + 热影响区微观剖面（拉远留足左右暗区，杜绝白字压灰钢！）
            const ex = E.io3(seg(t, 120.0, 122.0));
            if (need3D) {
              useThree = true;
              setOrtho(4.65, [0.0, 2.2, 18.0], [0.0, 1.15, 0.0]);
              PARTS.wl_steel_base.visible = true;
              PARTS.wl_haz_layer.visible = true;
              PARTS.wl_haz_layer.position.set(0, 0, 0.35 * ex);
              PARTS.wl_white_skin.visible = true;
              PARTS.wl_white_skin.position.set(0, 0, 0.78 * ex);
            }

            const p1 = snappyWindow(f, Math.round(121.0 * FPS), Math.round(127.6 * FPS));
            const p2 = snappyWindow(f, Math.round(122.2 * FPS), Math.round(127.6 * FPS));
            const p3 = snappyWindow(f, Math.round(123.4 * FPS), Math.round(127.6 * FPS));
            const [wx, wy] = projCQ(3.3, -1.3, 1.65 + 0.78 * ex);
            const [hx, hy] = projCQ(-4.5, -1.3, 1.43 + 0.35 * ex);
            const [bx, by] = projCQ(4.5, -1.3, 0.65);

            drawBareLeader(fr, wx, wy, 1410, 290, '重铸白层 5–15 μm (脆硬)', 'Recast White Layer 5–15 μm', p1, { align: 'l', color: '#FFFFFF', size: isEN() ? 33 : 36 });
            drawBareLeader(fr, hx, hy, 405, 505, '热影响区 (HAZ)', 'Heat-Affected Zone', p2, { align: 'r', color: '#FFB068', size: isEN() ? 33 : 36 });
            drawBareLeader(fr, bx, by, 1505, 690, '原淬硬模具钢基体', 'Hardened Steel Base', p3, { align: 'l', color: '#D6E2F0', size: isEN() ? 33 : 36 });
            drawFormulaPill(fr, W * 0.5, 170, '光学/高寿命模必经「省模抛光」去除白层', 'Polish Off Brittle White Layer on Precision Molds', p3, { color: '#FFD479', fill: '#1F170F' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三工艺对照表 + DFM 降本三红线 ==================== */
        scene(fr, t, 128.0, 143.0, (_lt, sk) => {
          fr.sfx(128.4, 'step_chime', { idx: 0 });
          fr.sfx(129.1, 'step_chime', { idx: 1 });
          fr.sfx(129.8, 'step_chime', { idx: 2 });
          fr.sfx(130.5, 'step_chime', { idx: 3 });
          fr.sfx(136.4, 'caliper_ping', { pitch: 'E6', pan: -0.45 });
          fr.sfx(137.0, 'caliper_ping', { pitch: 'G6', pan: 0.0 });
          fr.sfx(137.6, 'caliper_ping', { pitch: 'A6', pan: 0.45 });
          if (collecting) return;

          const isTbl = (t < 136.0);
          drawLayerHUD(fr, 6, isTbl ? '模具加工选型对比' : 'DFM 降本三红线', isTbl ? 'Mold Process Trade-Offs' : 'DFM Cost Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 410, 880, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Sinker EDM', 'CNC Milling', 'Wire EDM']
              : ['对比维度', '电火花放电 (EDM)', 'CNC 高速铣削', '慢走丝线切割'];
            const rows = isEN() ? [
              ['Best Shape', 'Blind Ribs / Sharp 90°', 'Open 3D Surfaces',  'Through Profiles'],
              ['Hardness',   'Any (HRC 60+)',          'Best < HRC 52',     'Any (HRC 60+)'],
              ['Speed',      'Slow (+ Electrode)',     'Fastest Bulk',      'Medium (Unmanned)'],
              ['Surface',    'Uniform VDI Matte',      'Tool Marks',        'Mirror ±0.002 mm'],
            ] : [
              ['拿手特征', '深窄盲槽 / 锐利清角', '大面 3D 曲面开粗', '通孔 / 镶件直壁'],
              ['材料硬度', '无视硬度 (HRC 60+)',  '过硬刀具磨损剧烈', '无视硬度 (HRC 60+)'],
              ['加工效率', '较慢 (另需做电极)',   '效率最高主力',     '中等 (可无人夜跑)'],
              ['表面效果', '均匀 VDI 防粘火花纹', '留刀纹需省模',     '极高精 ±0.002 mm'],
            ];

            const pBox = snappyWindow(f, Math.round(128.2 * FPS), Math.round(135.8 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#D4A85C', w: 2.4 });
              fr.rect(cols[1], y0 + 2, cols[2] - cols[1], hdrH + 4 * rowH - 4, { fill: '#2B2214', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#281E12', a: 0.88 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42,
                  color: c === 1 ? '#8CF0C4' : '#FFE094',
                });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#786240', w: 1.5, a: 0.6 });
              }

              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((128.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#786240', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 4; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, {
                      font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm',
                      size: isEN() ? 33 : 36,
                      color: c === 0 ? '#F2CA78' : (c === 1 ? '#9EF5CE' : '#F2EAE0'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 136.4,
                cnT: '能倒 R 角别硬清角', enT: 'Add Internal Fillets',
                cnB: '画死 R0 直角逼着做电极', enB: 'Zero-radius forces EDM',
                cnG: '内角给 R1.5 直接 CNC 铣完', enG: 'R1.5 lets CNC finish fast',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '超深窄筋拆镶件', enT: 'Split Deep Rib Inserts',
                cnB: '整块深腔放电耗 10 小时', enB: 'Deep blind EDM takes 10h',
                cnG: '拆镶件改磨床/线割快 5 倍', enG: 'Inserts cut 5× faster',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '同特征拼组合电极', enT: 'Gang Multi-Rib Stamps',
                cnB: '逐个筋位单打耗时易偏位', enB: 'Single stamps drift & drag',
                cnG: '一板组合铜公同步一次打完', enG: 'One gang stamp sinks all',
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
                  // 左尖角标红 vs 右 R1.5 圆角标绿
                  fr.line(-165, -110, -165, -38, { color: '#FF7058', w: 4.5 });
                  fr.line(-165, -38, -75, -38, { color: '#FF7058', w: 4.5 });
                  fr.text('R0', -120, -82, { font: 'mono', size: 30, color: '#FF8470' });
                  fr.rect(35, -115, 130, 78, { r: 22, color: '#7CE6B8', w: 4.5 });
                  fr.text('R1.5', 100, -76, { font: 'mono', size: 30, color: '#8CF0C4' });
                } else if (i === 1) {
                  // 拆开两半镶件示意（中间加宽独立可拆镶件块，文字完全居中不碰分隔线！）
                  fr.rect(-178, -118, 102, 92, { r: 6, fill: '#6E7A8C' });
                  fr.rect(76, -118, 102, 92, { r: 6, fill: '#6E7A8C' });
                  fr.rect(-62, -118, 124, 92, { r: 8, fill: '#143026', color: '#7CE6B8', w: 3.2 });
                  fr.text(L('独立镶件', 'Insert'), 0, -72, { font: isEN() ? 'mono' : 'sansm', size: isEN() ? 24 : 26, color: '#8CF0C4' });
                } else {
                  // 组合多齿铜公
                  fr.rect(-155, -120, 310, 30, { r: 4, fill: '#E6804A' });
                  for (const rx of [-110, -36, 36, 110]) {
                    fr.rect(rx - 10, -90, 20, 58, { fill: '#F09A60' });
                  }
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

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '模具放电速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Electrode',  'Convex mirror-stamp of deep blind slots & sharp 90°'],
            ['Spark Gap',  'Undersize: Rough −0.25 mm/side, Finish −0.06 mm/side'],
            ['Material',   'Copper for mirror/fine ribs; Graphite for large fast jobs'],
            ['4 Strengths','HRC 60+, zero force, sharp blind corners, VDI texture'],
            ['Slag & Arc', 'Use periodic jump-flushing to prevent carbon arcing'],
            ['Save Cost',  'Add R fillets or split deep inserts before calling EDM'],
          ] : [
            ['电极本质', '凹进去的深窄槽与尖角，反拆成凸出来的铜/石墨印章'],
            ['减火花位', '粗公单边减 0.20–0.30 mm，精公减 0.05–0.08 mm 清角'],
            ['选材口诀', '精密小筋/镜面选紫铜；大型深腔/快铣低损选石墨'],
            ['四大优势', '无视 HRC 60、零切削力、清角盲腔、自带防粘火花纹'],
            ['质量防坑', '深槽开跳刀排渣防拉弧；高寿命精密模必抛除白层'],
            ['降本铁律', '能倒 R 角别硬清角，超深窄筋优先拆镶件免放电'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('工艺项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（模具做电极与放电实战速查表）', 'Remember This — Mold EDM Electrodes Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#7A6440', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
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

        /* 标杆级明亮暖棕琥珀影棚地平线光带 + 中央柔光背晕 + 1.5x 超采样 WebGL 合成 */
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
