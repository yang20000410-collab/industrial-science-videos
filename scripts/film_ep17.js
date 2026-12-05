/* -*- coding: utf-8 -*-
 * EP17 《线切割：一根铜丝，凭什么切开淬火模具钢？》
 * 严格遵照《硬核工业科普视频全自动制片宪法（一核双擎 + 27 大避坑圣经）》：
 *  1. 一核建模：100% 加载 CadQuery 2.8 B-Rep 精密导出之 17 个 .glb 模型（零 Three.js 手搓粗糙件）
 *  2. 坑 25 零锡纸纹：全部网格强制经 THREE.toCreasedNormals(geo, Math.PI/6) 30° 锐边切分法线 + EdgesGeometry(geo, 28°) 硬边描边
 *  3. 坑 26 前后居中分场：0~6.2s 仅展示居中铣刀崩刃反例（母体隐藏）；6.2s 后反例隐藏、线切割母体居中登场
 *  4. 坑 24 零延迟 11 帧秒弹：全片所有指示框/引线/胶囊/表格行采用 60fps 整数帧 snappyPop(f, trig_f, 11)，0.84->1.03->1.00 预成型切入，零死区
 *  5. 坑 11/13 移动端 390px 大字号 & 零豆腐块：主力裸字 38~44px、胶囊 42~46px（同屏<=1枚）、表格 >=36px、底幕 92px，✓/× 全矢量路径绘制
 *  6. 音画同源单表驱动：所有视觉触发帧同时通过 fr.sfx(trig_f/60, ...) 导出至 audio/events.json 驱动 v3_sfx_engine.py
 */
(function () {
  'use strict';
  const { W, H, clamp, lerp, seg, smooth, ss, E, fade, hash, rng, rgba, mix, film, scene } = VK;
  const { subs, flash, ripple, titleGilt, dips } = VKit;

  const DUR = 150.0;
  const FPS = 60;

  /* ==================== 1. 宪法 5.4 · 11 帧零延迟秒弹引擎（杜绝拖泥带水！） ==================== */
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

  /* ==================== 2. Three.js 正交硬边剖切引擎 (CadQuery .glb + toCreasedNormals) ==================== */
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1);
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const threeScene = new THREE.Scene();
  const ASPECT = W / H;
  const orthoCam = new THREE.OrthographicCamera(-5 * ASPECT, 5 * ASPECT, 5, -5, 0.1, 120);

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

  // 三点式暖金暗场摄影棚布光（低反光零噪点）
  const ambLight = new THREE.AmbientLight(0xFFF3DF, 0.72);
  const keyLight = new THREE.DirectionalLight(0xFFEAC8, 1.52);
  keyLight.position.set(8.0, 12.0, 11.0);
  const fillLight = new THREE.DirectionalLight(0x98B2D8, 0.56);
  fillLight.position.set(-10.0, -4.0, 8.0);
  const rimLight = new THREE.DirectionalLight(0xF2B85E, 0.95);
  rimLight.position.set(2.0, 8.0, -10.0);
  const sparkPointLight = new THREE.PointLight(0x74DCFF, 0.0, 7.0, 1.5);
  threeScene.add(ambLight, keyLight, fillLight, rimLight, sparkPointLight);

  // CadQuery (Z up, Y back) -> Three.js (Y up, Z front) 统一根变换
  const cadRoot = new THREE.Group();
  cadRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cadRoot);

  // 45° 机械制图剖面斜纹程序贴图
  function makeHatchTex(hexBase, hexLine, alpha) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = hexBase;
    x.fillRect(0, 0, 128, 128);
    x.strokeStyle = rgba(hexLine || '#14110D', alpha == null ? 0.18 : alpha);
    x.lineWidth = 2.0;
    for (let k = -128; k < 256; k += 18) {
      x.beginPath(); x.moveTo(k, 0); x.lineTo(k + 128, 128); x.stroke();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2.2, 2.2);
    if ('colorSpace' in tex) tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // 宪法 4.1 固定语义哑光材质色板
  const MATS = {
    steelWork: new THREE.MeshStandardMaterial({ color: 0x3BA896, roughness: 0.56, metalness: 0.26 }),    // 青翠色淬火模具钢
    steelCut:  new THREE.MeshStandardMaterial({ map: makeHatchTex('#3BA896', '#0E332C', 0.22), roughness: 0.60, metalness: 0.24 }),
    steelSlug: new THREE.MeshStandardMaterial({ color: 0x2F8B7C, roughness: 0.58, metalness: 0.28 }),    // 略深青翠内废料块
    nozzleUp:  new THREE.MeshStandardMaterial({ color: 0x7D7265, roughness: 0.60, metalness: 0.30 }),    // 暖灰褐上喷嘴
    guideLow:  new THREE.MeshStandardMaterial({ color: 0x878A8F, roughness: 0.58, metalness: 0.32 }),    // 冷中灰下导丝座
    uvBlue:    new THREE.MeshStandardMaterial({ color: 0x687894, roughness: 0.54, metalness: 0.36 }),    // 钢蓝灰 U/V 滑块
    ruby:      new THREE.MeshStandardMaterial({ color: 0xC84654, roughness: 0.32, metalness: 0.18, emissive: 0x421018 }), // 红宝石导丝眼
    brassWire: new THREE.MeshStandardMaterial({ color: 0xEBB354, roughness: 0.28, metalness: 0.72, emissive: 0x52340B }), // 黄铜电极丝
    cutter:    new THREE.MeshStandardMaterial({ color: 0xA8B0BC, roughness: 0.34, metalness: 0.68 }),    // 硬质合金铣刀
    warnAmber: new THREE.MeshStandardMaterial({ color: 0xC98243, roughness: 0.56, metalness: 0.28 }),    // 反例琥珀橙
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xE8C882, transparent: true, opacity: 0.62 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x16120E, transparent: true, opacity: 0.85 });

  // 17 个 CadQuery .glb 零件表及对应材质
  const PART_MAT_MAP = {
    hook_steel:       MATS.steelWork,
    mill_body:        MATS.cutter,
    mill_chip:        MATS.warnAmber,
    wp_left:          MATS.steelCut,
    wp_right:         MATS.steelCut,
    wp_outer_frame:   MATS.steelWork,
    wp_inner_slug:    MATS.steelSlug,
    upper_nozzle:     MATS.nozzleUp,
    ruby_guide_upper: MATS.ruby,
    lower_guide:      MATS.guideLow,
    table_clamp_L:    MATS.guideLow,
    table_clamp_R:    MATS.guideLow,
    uv_carriage:      MATS.uvBlue,
    taper_die_L:      MATS.steelCut,
    taper_die_R:      MATS.steelCut,
    corner_die_plate: MATS.steelWork,
    brass_wire:       MATS.brassWire,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();

  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const holder = new THREE.Group();
        holder.name = name;
        gltf.scene.traverse((obj) => {
          if (obj.isMesh && obj.geometry) {
            // 宪法 4.3 & 坑 25 强制硬边切分法线 (30°)，彻底消灭带孔/圆角平面的“揉皱锡纸纹”！
            let geo = obj.geometry;
            if (geo.index) geo = geo.toNonIndexed();
            const crispGeo = THREE.toCreasedNormals(geo, Math.PI / 6);
            const mesh = new THREE.Mesh(crispGeo, mat);
            holder.add(mesh);

            // 宪法 1.2.2 标志性 28° 硬边墨线 + 细暖金轮廓线
            const edges = new THREE.EdgesGeometry(crispGeo, 28);
            const darkL = new THREE.LineSegments(edges, edgeDarkMat);
            const goldL = new THREE.LineSegments(edges, edgeGoldMat);
            goldL.scale.setScalar(1.0015);
            holder.add(darkL, goldL);
          }
        });
        holder.visible = false;
        cadRoot.add(holder);
        PARTS[name] = holder;
        resolve(holder);
      }, undefined, reject);
    });
  }

  function hideAllParts() {
    for (const k in PARTS) {
      const p = PARTS[k];
      p.visible = false;
      p.position.set(0, 0, 0);
      p.rotation.set(0, 0, 0);
      p.scale.set(1, 1, 1);
    }
    sparkPointLight.intensity = 0;
  }

  // 将 CadQuery 坐标系点 (cqX, cqY, cqZ) 实时投影到 1920×1080 2D 画布（0.0px 零脱靶跟随！）
  const _v3 = new THREE.Vector3();
  function projectCQ(cqX, cqY, cqZ) {
    _v3.set(cqX, cqY, cqZ);
    cadRoot.updateMatrixWorld(true);
    _v3.applyMatrix4(cadRoot.matrixWorld);
    _v3.project(orthoCam);
    return [(_v3.x * 0.5 + 0.5) * W, (-_v3.y * 0.5 + 0.5) * H];
  }

  /* ==================== 3. 2D 移动端优先大字号矢量工程制图组件 ==================== */
  // 矢量对勾 ✓ 与叉号 ×（根治坑 13 Linux 缺字豆腐块 ⌧）
  function drawCheck(fr, cx, cy, r, color, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save(); x.globalAlpha *= a;
    x.strokeStyle = rgba(color || '#7CE6B8', 1);
    x.lineWidth = Math.max(3.8, r * 0.24);
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(cx - r * 0.52, cy + r * 0.04);
    x.lineTo(cx - r * 0.12, cy + r * 0.46);
    x.lineTo(cx + r * 0.58, cy - r * 0.42);
    x.stroke(); x.restore();
  }

  function drawCross(fr, cx, cy, r, color, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save(); x.globalAlpha *= a;
    x.strokeStyle = rgba(color || '#FF6452', 1);
    x.lineWidth = Math.max(3.8, r * 0.24);
    x.lineCap = 'round';
    const d = r * 0.44;
    x.beginPath();
    x.moveTo(cx - d, cy - d); x.lineTo(cx + d, cy + d);
    x.moveTo(cx + d, cy - d); x.lineTo(cx - d, cy + d);
    x.stroke(); x.restore();
  }

  // 右上角 7 层进度 HUD（T5：第1行 32px + 第2行 28px，无外框裸浮右上角）
  function drawLayerHUD(fr, stepIdx, layerTitle, subNote, a) {
    if (a <= 0.01) return;
    fr.g({ a }, () => {
      const rightX = W - 74, topY = 62;
      const titleStr = `第 ${stepIdx} 层 · ${layerTitle}`;
      const tw = fr.text(titleStr, rightX, topY, {
        font: 'sansm', size: 32, track: 2, align: 'r', color: '#F2D299', shadow: 0.9
      });
      const dotRight = rightX - tw - 26;
      for (let i = 7; i >= 1; i--) {
        const dx = dotRight - (7 - i) * 20;
        const on = i <= stepIdx;
        fr.circle(dx, topY, on ? 5.8 : 4.2, {
          fill: on ? '#F5CB74' : '#5A4E40', a: on ? 1.0 : 0.6
        });
      }
      if (subNote) {
        fr.text(subNote, rightX, topY + 42, {
          font: 'sans', size: 28, track: 2, align: 'r', color: '#C2B49F', shadow: 0.85
        });
      }
    });
  }

  // L1 裸字引线标注（40px 粗宋无框大字，11 帧秒弹，自动安全边距防出界）
  function drawBareLeader(fr, anchorXY, elbowXY, endXY, textStr, pop, o = {}) {
    if (!pop || pop.a <= 0.01) return;
    const col = o.color || '#FFD884';
    const [ax, ay] = anchorXY;
    const [ex, ey] = elbowXY;
    const [lx, ly] = endXY;
    const alignRight = lx >= ex;
    fr.g({ a: pop.a }, () => {
      fr.circle(ax, ay, 13, { fill: col, a: 0.22, add: true });
      fr.circle(ax, ay, 6.2, { fill: col });
      fr.poly([[ax, ay], [ex, ey], [lx, ly]], { color: col, w: 2.6, a: 0.92, k: pop.p });
      const tx = alignRight ? lx + 14 : lx - 14;
      fr.g({ at: [tx, ly], s: pop.s }, () => {
        fr.text(textStr, 0, -2, {
          font: 'serif', size: o.size || 40, track: 2,
          align: alignRight ? 'l' : 'r',
          color: o.textColor || col, shadow: 0.95
        });
      });
    });
  }

  // L2 正交方向矢量粗箭头 + 极短动作签（40px，5px 箭杆）
  function drawVector(fr, x0, y0, x1, y1, label, pop, o = {}) {
    if (!pop || pop.a <= 0.01) return;
    const col = o.color || '#FFE094';
    const ex = lerp(x0, x1, pop.p), ey = lerp(y0, y1, pop.p);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const hl = 19, hw = 10.5;
    const sx = ex - Math.cos(ang) * (hl * 0.7), sy = ey - Math.sin(ang) * (hl * 0.7);
    const pL = [ex - Math.cos(ang) * hl + Math.sin(ang) * hw, ey - Math.sin(ang) * hl - Math.cos(ang) * hw];
    const pR = [ex - Math.cos(ang) * hl - Math.sin(ang) * hw, ey - Math.sin(ang) * hl + Math.cos(ang) * hw];
    fr.g({ a: pop.a }, () => {
      fr.line(x0, y0, sx, sy, { color: col, w: 5.0 });
      fr.poly([[ex, ey], pL, pR], { fill: col, close: true });
      if (label) {
        const mx = (x0 + x1) * 0.5 + (o.dx || 0);
        const my = (y0 + y1) * 0.5 + (o.dy || -34);
        fr.g({ at: [mx, my], s: pop.s }, () => {
          fr.text(label, 0, 0, {
            font: 'sansh', size: o.size || 40, track: 2,
            align: o.align || 'c', color: col, shadow: 0.92
          });
        });
      }
    });
  }

  // L3 唯一核心公式金框胶囊（同屏最多 1 枚！44px，框高 82px，11 帧 0.84->1.03->1.00 秒弹）
  function drawFormulaPill(fr, cx, cy, textStr, pop, o = {}) {
    if (!pop || pop.a <= 0.01) return;
    const sz = o.size || 44;
    const tw = fr.measure(textStr, { font: 'serif', size: sz, track: 3 });
    const pw = tw + 80, ph = 82;
    const safeCx = clamp(cx, pw * 0.5 + 32, W - pw * 0.5 - 32);
    const borderCol = o.border || '#EBC06A';
    fr.g({ a: pop.a, at: [safeCx, cy], s: pop.s }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: 41, fill: '#150F09', a: 0.90 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: 41, color: borderCol, w: 2.6, a: 0.96, glow: 10 });
      fr.text(textStr, 0, 1, { font: 'serif', size: sz, track: 3, color: o.color || '#FFE6A8' });
    });
  }

  // CAD 虚线延伸双向尺寸线（宪法 4.2 原位切片标注）
  function drawCadDimH(fr, x1, x2, yAnchor, yDim, label, pop, o = {}) {
    if (!pop || pop.a <= 0.01) return;
    const col = o.color || '#FFE094';
    fr.g({ a: pop.a }, () => {
      fr.line(x1, yAnchor, x1, yDim, { color: '#EAE2D2', w: 2.0, dash: [7, 6], a: 0.78 });
      fr.line(x2, yAnchor, x2, yDim, { color: '#EAE2D2', w: 2.0, dash: [7, 6], a: 0.78 });
      fr.line(x1, yDim, x2, yDim, { color: col, w: 2.8 });
      // 双向小箭头
      fr.poly([[x1, yDim], [x1 + 14, yDim - 7], [x1 + 14, yDim + 7]], { fill: col, close: true });
      fr.poly([[x2, yDim], [x2 - 14, yDim - 7], [x2 - 14, yDim + 7]], { fill: col, close: true });
      fr.g({ at: [(x1 + x2) * 0.5, yDim + (o.dy || -34)], s: pop.s }, () => {
        fr.text(label, 0, 0, { font: 'serif', size: o.size || 40, track: 2, color: col, shadow: 0.95 });
      });
    });
  }

  // 程序化电火花微粒子（遵循坑 5：sin(pi*p) 平滑缩放包络，按帧号确定性随机，绝不瞬移闪跳！）
  function drawSparkBurst(fr, cx, cy, t, intensity, colorCore, colorOuter) {
    if (intensity <= 0.02) return;
    const x = fr.x;
    fr.glow(cx, cy, 85 * intensity, colorOuter || '#4CC8FF', 0.55 * intensity);
    fr.glow(cx, cy, 32 * intensity, colorCore || '#FFFFFF', 0.85 * intensity);
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const rate = 2.6 + hash(i * 5.3) * 2.8;
      const ph = (t * rate + hash(i * 11.7)) % 1.0;
      const env = Math.sin(Math.PI * ph) * intensity;
      if (env <= 0.02) continue;
      const ang = hash(i * 19.1 + Math.floor(t * rate)) * Math.PI * 2;
      const dist = (14 + hash(i * 7.7) * 78) * ph;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist + 24 * ph * ph;
      const rad = (2.2 + hash(i * 3.1) * 3.2) * env;
      x.fillStyle = rgba(i % 3 === 0 ? '#FFFFFF' : (colorOuter || '#78DCFF'), env * 0.92);
      x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.fill();
    }
    x.restore();
  }

  /* ==================== 4. 底部 92px 单行大白话衬线主讲底幕（全片精简 <=14 字，零左右贴边！） ==================== */
  const SUBTITLES = [
    // 开场钩子 (0 - 12s)
    { a: 0.30,  b: 5.85,  zh: '62 度淬火钢，铣刀一碰就{!崩刃}',       big: 2, y: 954 },
    { a: 6.45,  b: 11.70, zh: '换根细铜丝，反倒{切如豆腐}？',          big: 2, y: 954 },
    // 第 1 层：火花蚀除 (16.5 - 36.0s)
    { a: 16.90, b: 21.10, zh: '铜丝从头到尾，根本{不碰工件}',          big: 2, y: 954 },
    { a: 21.50, b: 26.20, zh: '隔着两丝间隙，高压击穿{工作液}',        big: 2, y: 954 },
    { a: 26.60, b: 31.10, zh: '一万度电火花，把钢铁{逐点汽化}',        big: 2, y: 954 },
    { a: 31.50, b: 35.75, zh: '零切削力，再硬的钢也{照切不误}',        big: 2, y: 954 },
    // 第 2 层：内孔穿丝 (36.0 - 54.0s)
    { a: 36.45, b: 41.30, zh: '切封闭内孔，铜丝怎么{伸进去}？',        big: 2, y: 954 },
    { a: 41.70, b: 47.40, zh: '先打穿丝孔，上下导丝器{拉紧}',          big: 2, y: 954 },
    { a: 47.80, b: 53.65, zh: '切完一圈，中间废料{整块掉落}',          big: 2, y: 954 },
    // 第 3 层：丝径偏移补偿 (54.0 - 73.0s)
    { a: 54.45, b: 59.50, zh: '铜丝有粗细，火花还会{扩一圈}',          big: 2, y: 954 },
    { a: 59.90, b: 65.70, zh: '照图纸直切，内孔必{!大一圈报废}',       big: 2, y: 954 },
    { a: 66.10, b: 72.65, zh: '丝心向里退让，尺寸才{刚刚好}',          big: 2, y: 954 },
    // 第 4 层：拐角滞后与清角 (73.0 - 93.0s)
    { a: 73.45, b: 79.30, zh: '高速冲液下，细铜丝会被{!吹弯}',         big: 2, y: 954 },
    { a: 79.70, b: 85.40, zh: '丝肚子拖后腿，直角被{!切塌}',           big: 2, y: 954 },
    { a: 85.80, b: 92.65, zh: '拐角降速停顿，等铜丝{拉直再走}',        big: 2, y: 954 },
    // 第 5 层：一割三修与快慢对比 (93.0 - 115.0s)
    { a: 93.45, b: 98.80, zh: '首刀满是火坑，还要{再修三刀}',          big: 2, y: 954 },
    { a: 99.20, b: 104.70, zh: '能量逐级调小，磨出{0.2 镜面}',         big: 2, y: 954 },
    { a: 105.20, b: 114.65, zh: '快走丝切粗活，慢走丝{做微米}',        big: 2, y: 954 },
    // 第 6 层：U/V 锥度切割 (115.0 - 131.0s)
    { a: 115.45, b: 122.40, zh: '上导丝头横移，铜丝就能{斜着切}',      big: 2, y: 954 },
    { a: 122.80, b: 130.65, zh: '切出 5 度斜口，废料{绝不卡模}',       big: 2, y: 954 },
    // 第 7 层：高阶 DFM 避坑与速查表 (131.0 - 150.0s)
    { a: 131.45, b: 139.65, zh: '盲孔切不通、全标镜面工时{!翻三倍}',   big: 2, y: 954 },
    { a: 140.40, b: 149.65, zh: '{截图留着}',                          big: 2, y: 954 },
  ];

  /* ==================== 5. 主影片渲染器（等全部 17 个 CadQuery .glb 加载完毕后启动！） ==================== */
  Promise.all(Object.keys(PART_MAT_MAP).map((k) => loadPart(k, PART_MAT_MAP[k]))).then(() => {
    VK.film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.24,
      grain: 0.04,
      meta: { root: 0, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },

      draw(fr, t) {
        const f = fr.frame;
        const collecting = !!fr.collecting;
        if (!collecting) hideAllParts();

        const dip = dips(t, [12.0, 16.5, 36.0, 54.0, 73.0, 93.0, 115.0, 131.0, 140.0], 0.35);
        fr.look.bgo = { warm: 1, pool: 0.94 * dip, floor: 0.30 * dip, horizon: 0.22 * dip, dust: 0.90 };

        let useThree = false;

        /* ==================== S0 (0.0 - 12.0s): 开场痛点双拍居中分场（严格遵守坑 26！） ==================== */
        scene(fr, t, 0.0, 12.0, (lt) => {
          // 音画同源触发帧登记（0.0ms 精准咬合）
          fr.sfx(0.45, 'witness_tick', { pitch: 'E6' });
          fr.sfx(2.85, 'warn_impact', { pan: 0.0 });
          fr.sfx(6.60, 'hinge_slide', {});
          fr.sfx(7.20, 'edm_spark_burst', { dur: 4.2 });
          fr.sfx(8.40, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          useThree = true;
          if (lt < 6.2) {
            // 前拍 (0..6.2s)：仅居中展示铣刀碰 HRC62 淬火钢崩刃！母体全部保持 visible=false！
            setOrtho(3.7, [0.8, 1.8, 14.0], [0.0, 0.35, 0.0]);
            const hs = PARTS.hook_steel, mb = PARTS.mill_body, mc = PARTS.mill_chip;
            hs.visible = true; mb.visible = true;
            hs.position.set(0, 0, -0.35);

            const hitP = E.io3(seg(lt, 0.8, 2.85));
            const broke = lt >= 2.85;
            const brK = broke ? E.out3(seg(lt, 2.85, 3.65)) : 0;

            // 铣刀高速自转靠近淬火钢顶面，在 2.85s 瞬间碰撞崩飞碎屑
            mb.position.set(lerp(-2.2, 0.0, hitP), 0, lerp(2.25, 1.80, hitP) + brK * 0.42);
            mb.rotation.z = lt * 16.0;
            if (broke) {
              mc.visible = true;
              mc.position.set(0.35 + brK * 1.45, 0.1, 0.95 + brK * 1.1 - brK * brK * 1.6);
              mc.rotation.set(brK * 3.8, brK * 2.5, brK * 4.2);
            }
            renderer.render(threeScene, orthoCam);

            const steelPx = projectCQ(1.8, 0, 0.85);
            const tipPx = projectCQ(0.0, 0, 0.95);
            const pSteel = snappyWindow(f, Math.round(0.45 * FPS), Math.round(5.8 * FPS));
            drawBareLeader(fr, steelPx, [steelPx[0] + 65, steelPx[1] - 115], [steelPx[0] + 150, steelPx[1] - 115],
              'HRC 62 淬火钢', pSteel, { color: '#FFD884' });

            if (broke) {
              flash(fr, t, 2.85, { color: '#FF7052', peak: 0.40, fall: 0.32 });
              ripple(fr, t, 2.85, tipPx[0], tipPx[1], { r0: 22, r1: 310, dur: 0.85, color: '#FF6A52' });
              drawSparkBurst(fr, tipPx[0], tipPx[1], lt, Math.exp(-(lt - 2.85) * 2.6), '#FFF2D0', '#FF6842');
              const pErr = snappyWindow(f, Math.round(2.85 * FPS), Math.round(5.9 * FPS));
              fr.circle(tipPx[0], tipPx[1], 52, { color: '#FF5B49', w: 3.6, a: pErr.a });
              drawBareLeader(fr, [tipPx[0] - 35, tipPx[1] - 32], [tipPx[0] - 105, tipPx[1] - 138], [tipPx[0] - 185, tipPx[1] - 138],
                '崩刃报废', pErr, { color: '#FF6B57', size: 44 });
              drawCross(fr, tipPx[0] - 405, tipPx[1] - 140, 22, '#FF6452', pErr.a);
            }
          } else {
            // 后拍 (6.2..12.0s)：反例件彻底隐藏，线切割母体总成居中震撼登场（整体微抬，底部留出纯净字幕暗区！）
            setOrtho(5.05, [0.0, -0.45, 16.0], [0.0, -0.75, 0.0]);
            const cutP = E.io3(seg(lt, 6.6, 11.4));
            PARTS.wp_left.visible = true;
            PARTS.wp_right.visible = true;
            PARTS.upper_nozzle.visible = true;
            PARTS.ruby_guide_upper.visible = true;
            PARTS.lower_guide.visible = true;
            PARTS.table_clamp_L.visible = true;
            PARTS.table_clamp_R.visible = true;
            PARTS.brass_wire.visible = true;

            // 工件向左微进给穿过静止拉紧的黄铜丝
            const shiftX = lerp(0.18, -0.18, cutP);
            PARTS.wp_left.position.x = shiftX;
            PARTS.wp_right.position.x = shiftX;
            PARTS.table_clamp_L.position.x = shiftX;
            PARTS.table_clamp_R.position.x = shiftX;
            sparkPointLight.position.set(0, 0, 1.4);
            sparkPointLight.intensity = 4.2 * (0.7 + 0.3 * Math.sin(t * 45));
            renderer.render(threeScene, orthoCam);

            const wirePx = projectCQ(0, 0, 0.15);
            const kerfPx = projectCQ(0, 0, 0.0);
            drawSparkBurst(fr, kerfPx[0], kerfPx[1], t, 0.95 * ss(lt, 6.7, 7.1), '#FFFFFF', '#5ED4FF');

            const pWire = snappyWindow(f, Math.round(7.1 * FPS), Math.round(11.6 * FPS));
            drawBareLeader(fr, [wirePx[0] + 8, wirePx[1] - 245], [wirePx[0] + 95, wirePx[1] - 290], [wirePx[0] + 195, wirePx[1] - 290],
              'Ø 0.25mm 黄铜丝', pWire, { color: '#FFE094' });
            const pPill = snappyWindow(f, Math.round(8.4 * FPS), Math.round(11.6 * FPS));
            drawFormulaPill(fr, 445, 768, '不靠硬碰硬 · 零接触切割', pPill);
          }
        }, 0.25, 0.40);

        /* ==================== 鎏金片头 (12.0 - 16.5s) ==================== */
        scene(fr, t, 12.0, 16.5, (lt) => {
          fr.sfx(12.10, 'chord', { root: 0, gain: 0.95 });
          fr.sfx(12.40, 'arc_glow', {});
          if (collecting) return;
          titleGilt(fr, lt, {
            la: 'WIRE EDM MACHINING',
            zh: '线切割',
            tag: '不靠硬碰硬，靠电火花烧穿钢铁',
            size: 186,
            track: 52,
            cy: 445,
            tagDy: 222,
          });
        }, 0.40, 0.40);

        /* ==================== 第 1 层 (16.5 - 36.0s): 电火花蚀除原理与 0.02mm 放电间隙 ==================== */
        scene(fr, t, 16.5, 36.0, (lt, sk) => {
          fr.sfx(16.95, 'witness_tick', { pitch: 'C6' });
          fr.sfx(17.55, 'witness_tick', { pitch: 'E6' });
          fr.sfx(18.15, 'witness_tick', { pitch: 'G6' });
          fr.sfx(21.60, 'caliper_ping', { pitch: 'E6' });
          fr.sfx(26.60, 'edm_spark_burst', { dur: 8.6 });
          fr.sfx(31.50, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          useThree = true;
          // 16.5..21.2s 母体中景；21.2..36.0s 平滑推镜至切缝正交特写，整体微抬让底幕区保持纯净深黑！
          const zoomP = E.io3(seg(lt, 4.4, 5.9));
          setOrtho(lerp(5.05, 3.05, zoomP), [0.0, lerp(-0.55, -0.45, zoomP), 16.0], [0.0, lerp(-0.75, -0.50, zoomP), 0.0]);

          PARTS.wp_left.visible = true;
          PARTS.wp_right.visible = true;
          PARTS.upper_nozzle.visible = true;
          PARTS.ruby_guide_upper.visible = true;
          PARTS.lower_guide.visible = true;
          PARTS.table_clamp_L.visible = true;
          PARTS.table_clamp_R.visible = true;
          PARTS.brass_wire.visible = true;

          const firing = lt >= 10.0; // t = 26.5s 开始高压脉冲击穿放电！
          const fireK = firing ? ss(lt, 10.0, 10.45) : 0;
          sparkPointLight.position.set(0, 0, 1.5);
          sparkPointLight.intensity = fireK * (4.6 + 1.8 * Math.sin(t * 58));

          renderer.render(threeScene, orthoCam);
          drawLayerHUD(fr, 1, '火花蚀除', zoomP > 0.3 ? '放大示意' : '', sk);

          // 第 1 拍 (0.4..4.4s)：静帧三连点名（先认零件，清屏再放动作！）
          const pN1 = snappyWindow(f, Math.round(16.95 * FPS), Math.round(20.9 * FPS));
          const pN2 = snappyWindow(f, Math.round(17.55 * FPS), Math.round(20.9 * FPS));
          const pN3 = snappyWindow(f, Math.round(18.15 * FPS), Math.round(20.9 * FPS));
          const upPx = projectCQ(0.85, 0, 2.3);
          const wireMid = projectCQ(0.04, 0, 0.35);
          const steelMid = projectCQ(-2.1, 0, 0.65);
          drawBareLeader(fr, upPx, [upPx[0] + 95, upPx[1] - 42], [upPx[0] + 195, upPx[1] - 42], '上喷嘴 / 工作液', pN1, { color: '#E8D5B8' });
          drawBareLeader(fr, wireMid, [wireMid[0] + 95, wireMid[1] + 185], [wireMid[0] + 185, wireMid[1] + 185], '黄铜电极丝', pN2, { color: '#FFE094' });
          drawBareLeader(fr, steelMid, [steelMid[0] - 50, steelMid[1] - 125], [steelMid[0] - 140, steelMid[1] - 125], '淬火模具钢', pN3, { color: '#8CF0C4' });

          // 第 2 拍 (5.1..19.0s)：正交放大原位标出 0.02mm 放电间隙 + 去离子水冲液流线
          if (lt >= 5.0) {
            const wireEdgeL = projectCQ(-0.045, 0, 0.85);
            const steelWallL = projectCQ(-0.20, 0, 0.85);
            // 去离子水冲液蓝色细流线（上喷嘴向下冲洗切缝）
            const jetA = ss(lt, 5.2, 5.8) * 0.55;
            for (let j = -1; j <= 1; j += 2) {
              const jx = (wireEdgeL[0] + steelWallL[0]) * 0.5 + (j > 0 ? 110 : 0);
              const dashOff = -t * 165;
              fr.line(jx, 240, jx, 760, { color: '#64C8FF', w: 3.2, dash: [14, 14], dashOff, a: jetA });
            }
            const pGap = snappyWindow(f, Math.round(21.6 * FPS), Math.round(35.6 * FPS));
            drawCadDimH(fr, steelWallL[0], wireEdgeL[0], steelWallL[1], steelWallL[1] - 135, '放电间隙 0.02 mm', pGap, { color: '#FFE094', dy: -36 });
          }

          // 第 3 拍 (10.0..19.5s)：电火花击穿闪弧 + 左侧实时跳数看板 + 唯一结论胶囊
          if (firing) {
            const spY = projectCQ(0, 0, Math.sin(t * 7.5) * 0.65);
            drawSparkBurst(fr, spY[0] - 28, spY[1], t, fireK, '#FFFFFF', '#5CE0FF');
            drawSparkBurst(fr, spY[0] + 28, spY[1] + 34, t + 0.37, fireK * 0.85, '#FFF2C8', '#FFAA4C');

            // 左上角动态物理硬账看板
            const pCard = snappyPop(f, Math.round(26.7 * FPS));
            const tempDisp = Math.round(lerp(800, 10000, ss(lt, 10.1, 11.4)));
            const freqDisp = Math.round(lerp(5, 50, ss(lt, 10.1, 11.4)));
            fr.g({ a: pCard.a, at: [295, 170], s: pCard.s }, () => {
              fr.rect(-218, -86, 436, 172, { r: 20, fill: '#140F0A', a: 0.88 });
              fr.rect(-218, -86, 436, 172, { r: 20, color: '#9C7E4D', w: 2.0, a: 0.8 });
              fr.text('瞬间火花温度', -188, -36, { font: 'sans', size: 32, align: 'l', color: '#D2C2A8' });
              fr.text(`${tempDisp} °C`, 192, -36, { font: 'mono', size: 36, align: 'r', color: '#FF9E64' });
              fr.text('脉冲放电频率', -188, 36, { font: 'sans', size: 32, align: 'l', color: '#D2C2A8' });
              fr.text(`${freqDisp} kHz`, 192, 36, { font: 'mono', size: 36, align: 'r', color: '#78DCFF' });
            });

            // 结论金框胶囊（31.5s 秒弹！）
            const pEnd = snappyPop(f, Math.round(31.5 * FPS));
            drawFormulaPill(fr, 1445, 768, '零切削力 · 硬软钢通吃', pEnd);
          }
        }, 0.40, 0.40);

        /* ==================== 第 2 层 (36.0 - 54.0s): 内孔穿丝与废料脱落 ==================== */
        scene(fr, t, 36.0, 54.0, (lt, sk) => {
          fr.sfx(36.60, 'witness_tick', { pitch: 'D6' });
          fr.sfx(41.80, 'hinge_slide', {});
          fr.sfx(43.20, 'edm_spark_burst', { dur: 5.5 });
          fr.sfx(49.20, 'press_stamp', {});
          fr.sfx(50.20, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          useThree = true;
          // 略俯视等轴正交视角，清晰看见钢板内型腔、Ø6 穿丝孔、铜丝沿闭合轮廓走完一圈、中间废料“咔哒”掉落！
          setOrtho(4.45, [3.2, 8.2, 11.5], [0.0, -0.1, 0.0]);

          const frameP = PARTS.wp_outer_frame;
          const slugP = PARTS.wp_inner_slug;
          const wireP = PARTS.brass_wire;
          frameP.visible = true;
          slugP.visible = true;
          wireP.visible = true;

          // 动作时间轴：
          // 0..5.2s: 铜丝垂直穿进中心 Ø6 穿丝孔 (0,0)
          // 5.2..12.8s: 铜丝沿内方腔间隙 (1.72 x 1.32) 顺滑切完一整圈
          // 12.8..18.0s: 切断瞬间，中间废料块在重力下干脆掉落 (z: 0 -> -2.4)！
          let wx = 0, wy = 0, wz = 0, slugZ = 0, cutting = false;
          if (lt < 5.2) {
            const dropIn = E.io3(seg(lt, 1.4, 4.4));
            wz = lerp(4.8, 0.0, dropIn);
          } else if (lt < 12.8) {
            cutting = true;
            const p = seg(lt, 5.2, 12.8);
            if (p < 0.10) {
              const q = p / 0.10; wx = lerp(0, -1.72, q); wy = lerp(0, 1.32, q);
            } else {
              const c = (p - 0.10) / 0.90;
              if (c < 0.25)      { const q = c / 0.25;         wx = lerp(-1.72, 1.72, q); wy = 1.32; }
              else if (c < 0.50) { const q = (c - 0.25) / 0.25; wx = 1.72; wy = lerp(1.32, -1.32, q); }
              else if (c < 0.75) { const q = (c - 0.50) / 0.25; wx = lerp(1.72, -1.72, q); wy = -1.32; }
              else               { const q = (c - 0.75) / 0.25; wx = -1.72; wy = lerp(-1.32, 1.32, q); }
            }
          } else {
            wx = -1.72; wy = 1.32;
            const dropK = seg(lt, 13.0, 14.3);
            slugZ = -1.45 * dropK * dropK;
          }

          wireP.position.set(wx, wy, wz);
          slugP.position.set(0, 0, slugZ);
          sparkPointLight.position.set(wx, 1.0, -wy);
          sparkPointLight.intensity = cutting ? 4.4 : 0;

          renderer.render(threeScene, orthoCam);
          drawLayerHUD(fr, 2, '内孔穿丝', '', sk);

          const holePx = projectCQ(0, 0, 1.0);
          const wireTipPx = projectCQ(wx, wy, 1.0);
          const slugPxRaw = projectCQ(0.4, -0.5, slugZ - 0.35);
          const slugPx = [slugPxRaw[0], Math.min(slugPxRaw[1], 735)];

          // 第 1 拍 (0.6..5.2s)：标注 Ø6 穿丝孔 + 向下穿丝矢量箭头
          const pHole = snappyWindow(f, Math.round(36.6 * FPS), Math.round(41.2 * FPS));
          drawBareLeader(fr, holePx, [holePx[0] + 125, holePx[1] - 125], [holePx[0] + 225, holePx[1] - 125],
            '先钻穿丝孔 Ø 6', pHole, { color: '#FFE094' });
          if (lt >= 1.5 && lt <= 5.1) {
            const pDown = snappyWindow(f, Math.round(37.5 * FPS), Math.round(41.1 * FPS));
            drawVector(fr, holePx[0] - 58, holePx[1] - 185, holePx[0] - 58, holePx[1] - 52, '垂直穿丝', pDown, { dx: -102, dy: 0 });
          }

          // 第 2 拍 (5.2..12.8s)：火花沿轮廓切割 + X/Y 进给箭头
          if (cutting) {
            drawSparkBurst(fr, wireTipPx[0], wireTipPx[1], t, 0.92, '#FFFFFF', '#5CE0FF');
            const pMove = snappyWindow(f, Math.round(42.2 * FPS), Math.round(48.6 * FPS));
            drawBareLeader(fr, wireTipPx, [wireTipPx[0] + 115, wireTipPx[1] - 95], [wireTipPx[0] + 205, wireTipPx[1] - 95],
              '沿轮廓切割', pMove, { color: '#78DCFF' });
          }

          // 第 3 拍 (13.0..18.0s)：废料整块掉落 + 向下矢量 + 结论胶囊
          if (lt >= 13.0) {
            const pDrop = snappyPop(f, Math.round(49.2 * FPS));
            drawVector(fr, slugPx[0], slugPx[1] - 55, slugPx[0], slugPx[1] + 55, '废料掉落', pDrop, { dx: 122, dy: 0, color: '#8CF0C4' });
            const pCap = snappyPop(f, Math.round(50.2 * FPS));
            drawFormulaPill(fr, 475, 765, '封闭内腔 · 必先打穿丝孔', pCap);
          }
        }, 0.40, 0.40);

        /* ==================== 第 3 层 (54.0 - 73.0s): 丝径与间隙偏移补偿（双工况正交俯视对比！） ==================== */
        scene(fr, t, 54.0, 73.0, (lt, sk) => {
          fr.sfx(54.50, 'witness_tick', { pitch: 'E6' });
          fr.sfx(60.20, 'warn_impact', { pan: -0.45 });
          fr.sfx(66.30, 'confirm_chime', { pan: 0.45 });
          fr.sfx(67.20, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 3, '丝径补偿', '放大示意', sk);

          // 清晰纯正交俯视工程图板（彻底消除视角误差，同屏左右对比 无补偿 vs 偏置补偿！）
          const leftCx = 505, rightCx = 1415, cy = 468, boxW = 360, boxH = 260;
          const kerfPx = 38; // 放大示意：半丝径 + 放电间隙 = 0.145mm

          // 左右双标题 (44px + 矢量 × / ✓)
          const pHead = snappyPop(f, Math.round(54.4 * FPS));
          fr.g({ a: pHead.a }, () => {
            fr.text('无偏移补偿', leftCx - 16, 166, { font: 'serif', size: 44, track: 2, color: '#FF8A75', shadow: 0.9 });
            drawCross(fr, leftCx + 128, 166, 22, '#FF6452', pHead.a);
            fr.text('自动偏移补偿', rightCx - 16, 166, { font: 'serif', size: 44, track: 2, color: '#FFE094', shadow: 0.9 });
            drawCheck(fr, rightCx + 148, 166, 24, '#7CE6B8', pHead.a);
          });

          // 绘制钢板底块 + 虚线图纸目标线 + 实际切出的孔 + 正在走的黄铜丝圆截面
          const cutU = E.io3(seg(lt, 1.2, 11.5));
          function drawOffsetCase(cx, isGood) {
            // 外围青翠钢板
            fr.rect(cx - 285, cy - 210, 570, 420, { r: 16, fill: '#265E54', color: '#E8C882', w: 2.0, a: 0.92 });
            // 实际被火花烧空的内腔（反例向外扩了 kerfPx 整整一圈报废！正解刚好等于图纸尺寸！）
            const actualW = isGood ? boxW : boxW + kerfPx * 2;
            const actualH = isGood ? boxH : boxH + kerfPx * 2;
            fr.rect(cx - actualW * 0.5, cy - actualH * 0.5, actualW, actualH, {
              r: 10, fill: '#0C0907', color: isGood ? '#7CE6B8' : '#FF5B49', w: 3.2
            });
            // 反例珊瑚红过切废料带高亮
            if (!isGood && lt >= 5.8) {
              const errA = snappyPop(f, Math.round(60.0 * FPS)).a * 0.28;
              fr.rect(cx - actualW * 0.5, cy - actualH * 0.5, actualW, actualH, { r: 10, fill: '#FF4B3A', a: errA });
              fr.rect(cx - boxW * 0.5, cy - boxH * 0.5, boxW, boxH, { r: 8, fill: '#0C0907', a: 1.0 });
            }
            // 白色虚线图纸设计基准线（目标孔尺寸！）
            fr.rect(cx - boxW * 0.5, cy - boxH * 0.5, boxW, boxH, {
              r: 8, color: '#FFFFFF', w: 2.6, dash: [10, 8], a: 0.92
            });

            // 丝中心轨迹路径（反例走图纸线；正解向内缩进 kerfPx！）
            const pathW = isGood ? boxW - kerfPx * 2 : boxW;
            const pathH = isGood ? boxH - kerfPx * 2 : boxH;
            if (isGood) {
              fr.rect(cx - pathW * 0.5, cy - pathH * 0.5, pathW, pathH, {
                r: 6, color: '#FFE094', w: 2.2, dash: [6, 6], a: 0.85
              });
            }
            // 计算当前黄铜丝在轨迹上的位置
            const per = cutU;
            let wx, wy;
            if (per < 0.25)      { const q = per / 0.25;         wx = lerp(-pathW/2, pathW/2, q); wy = -pathH/2; }
            else if (per < 0.50) { const q = (per - 0.25) / 0.25; wx = pathW/2; wy = lerp(-pathH/2, pathH/2, q); }
            else if (per < 0.75) { const q = (per - 0.50) / 0.25; wx = lerp(pathW/2, -pathW/2, q); wy = pathH/2; }
            else                 { const q = (per - 0.75) / 0.25; wx = -pathW/2; wy = lerp(pathH/2, -pathH/2, q); }

            // 放电火花包络圈 + 实心黄铜丝圆截面
            fr.circle(cx + wx, cy + wy, kerfPx, { fill: '#5CE0FF', a: 0.26, color: '#78DCFF', w: 2.2 });
            fr.circle(cx + wx, cy + wy, kerfPx * 0.56, { fill: '#F2C063', color: '#FFF2CE', w: 1.8 });
          }

          drawOffsetCase(leftCx, false);
          drawOffsetCase(rightCx, true);

          // 60.0s 左反例报错标注
          if (lt >= 6.0) {
            const pBad = snappyPop(f, Math.round(60.1 * FPS));
            drawBareLeader(fr, [leftCx + boxW * 0.5 + 18, cy - 20], [leftCx + 245, cy + 255], [leftCx + 150, cy + 255],
              '内孔大 0.29mm 报废', pBad, { color: '#FF7560', size: 38 });
          }
          // 66.2s 右正解补偿尺寸标注 + 唯一公式胶囊
          if (lt >= 12.1) {
            const pGood = snappyPop(f, Math.round(66.2 * FPS));
            drawBareLeader(fr, [rightCx - boxW * 0.5 + 18, cy], [rightCx - 230, cy + 255], [rightCx - 135, cy + 255],
              '精准落寸 ±0.002 mm', pGood, { color: '#8CF0C4', size: 38 });
            const pPill = snappyPop(f, Math.round(67.2 * FPS));
            drawFormulaPill(fr, W * 0.5, 792, '偏移量 = 丝半径 + 放电间隙 ≈ 0.145 mm', pPill);
          }
        }, 0.40, 0.40);

        /* ==================== 第 4 层 (73.0 - 93.0s): 拐角滞后塌角翻车 -> 降速清角拉直 ==================== */
        scene(fr, t, 73.0, 93.0, (lt, sk) => {
          fr.sfx(73.60, 'witness_tick', { pitch: 'E6' });
          fr.sfx(79.60, 'warn_impact', { pan: -0.35 });
          fr.sfx(86.20, 'confirm_chime', { pan: 0.35 });
          fr.sfx(87.20, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          useThree = true;
          // 3D 展示 CadQuery 90° 内直角模具板（俯视略斜 2.5D 正交），直观看到铜丝被冲液吹成弓形拖后腿！
          setOrtho(3.75, [2.6, 5.2, 12.5], [0.2, 0.2, 0.0]);
          PARTS.corner_die_plate.visible = true;
          renderer.render(threeScene, orthoCam);

          drawLayerHUD(fr, 4, '拐角滞后', '放大示意', sk);

          // 用精确 2D 矢量在 3D 拐角上叠加“导丝头位置 vs 弓形滞后铜丝 vs 切塌圆角/清角锐角”
          // 前半拍 (0..12.6s)：高速走丝，丝肚子滞后 0.045mm，切塌直角！
          // 后半拍 (12.6..20.0s)：自动降速 + 拐角停顿拉直，切出锋利 90° 直角！
          const isFix = lt >= 12.5;
          const p0 = projectCQ(2.8, 0.55, 0.9);
          const pCorner = projectCQ(0.16, 0.55, 0.9);
          const pEnd = projectCQ(0.16, 2.55, 0.9);
          const pCornerBot = projectCQ(0.16, 0.55, -0.9);

          // 理想直角虚线轨迹
          fr.poly([p0, pCorner, pEnd], { color: '#FFFFFF', w: 2.6, dash: [9, 7], a: 0.85 });

          // 模拟导丝头沿 L 形路径行走
          const runU = isFix ? E.io3(seg(lt, 12.8, 18.8)) : E.io3(seg(lt, 0.8, 10.2));
          let headXY, lagOffset;
          if (runU < 0.5) {
            const q = runU / 0.5;
            headXY = [lerp(p0[0], pCorner[0], q), lerp(p0[1], pCorner[1], q)];
            lagOffset = isFix ? 6 * (1 - q) : 72;
          } else {
            const q = (runU - 0.5) / 0.5;
            headXY = [lerp(pCorner[0], pEnd[0], q), lerp(pCorner[1], pEnd[1], q)];
            lagOffset = isFix ? 4 : lerp(72, 48, q);
          }

          // 画出弓形弯曲的黄铜丝（上下导丝点在 headXY 上下，中间丝肚子向后鼓出 lagOffset！）
          const wireTop = [headXY[0], headXY[1] - 135];
          const wireBot = [headXY[0], headXY[1] + 145];
          const wireMid = [headXY[0] + lagOffset, headXY[1] + (runU >= 0.5 ? 42 : 6)];
          const x = fr.x;
          x.save();
          x.strokeStyle = rgba(isFix ? '#FFE094' : '#FF725A', 0.96);
          x.lineWidth = 6.2;
          x.lineCap = 'round';
          x.beginPath();
          x.moveTo(wireTop[0], wireTop[1]);
          x.quadraticCurveTo(wireMid[0], wireMid[1], wireBot[0], wireBot[1]);
          x.stroke();
          x.restore();
          fr.circle(wireTop[0], wireTop[1], 8, { fill: '#E8C882' });
          fr.circle(wireBot[0], wireBot[1], 8, { fill: '#E8C882' });

          // 左上角实时滞后挠度跳数看板
          const lagMM = isFix ? lerp(0.012, 0.002, ss(lt, 13.0, 15.6)).toFixed(3) : lerp(0.005, 0.045, ss(lt, 1.2, 6.2)).toFixed(3);
          const feedVal = isFix ? '1.8 mm/min' : '6.5 mm/min';
          const pCard = snappyPop(f, Math.round(73.4 * FPS));
          fr.g({ a: pCard.a, at: [305, 175], s: pCard.s }, () => {
            fr.rect(-225, -86, 450, 172, { r: 20, fill: '#140F0A', a: 0.88 });
            fr.rect(-225, -86, 450, 172, { r: 20, color: isFix ? '#7CE6B8' : '#FF6B55', w: 2.0, a: 0.82 });
            fr.text('进给速度', -195, -36, { font: 'sans', size: 32, align: 'l', color: '#D2C2A8' });
            fr.text(feedVal, 198, -36, { font: 'mono', size: 34, align: 'r', color: isFix ? '#7CE6B8' : '#FFE094' });
            fr.text('丝腹滞后', -195, 36, { font: 'sans', size: 32, align: 'l', color: '#D2C2A8' });
            fr.text(`${lagMM} mm`, 198, 36, { font: 'mono', size: 36, align: 'r', color: isFix ? '#7CE6B8' : '#FF6B55' });
          });

          if (!isFix && lt >= 6.4) {
            // 翻车诊断：红圈标出塌角
            const pBad = snappyWindow(f, Math.round(79.6 * FPS), Math.round(85.3 * FPS));
            fr.circle(pCorner[0] + 24, pCorner[1] + 22, 46, { color: '#FF5B49', w: 3.6, a: pBad.a });
            drawBareLeader(fr, [pCorner[0] + 55, pCorner[1] - 12], [pCorner[0] + 150, pCorner[1] - 120], [pCorner[0] + 235, pCorner[1] - 120],
              '丝腹拖弯 · 直角切塌', pBad, { color: '#FF7058', size: 40 });
          }
          if (isFix) {
            const pOk = snappyPop(f, Math.round(86.2 * FPS));
            fr.circle(pCorner[0], pCorner[1], 42, { color: '#7CE6B8', w: 3.4, a: pOk.a });
            const lblStr = '清角拉直 · 90° 锐角';
            drawBareLeader(fr, [pCorner[0] + 35, pCorner[1] - 25], [pCorner[0] + 135, pCorner[1] - 125], [pCorner[0] + 215, pCorner[1] - 125],
              lblStr, pOk, { color: '#8CF0C4', size: 40 });
            const lblW = fr.measure(lblStr, { font: 'serif', size: 40, track: 2 });
            drawCheck(fr, pCorner[0] + 215 + 14 + lblW + 28, pCorner[1] - 127, 22, '#7CE6B8', pOk.a);
            const pCap = snappyPop(f, Math.round(87.2 * FPS));
            drawFormulaPill(fr, 1410, 775, '防塌角铁律：拐角降速 + 清角停顿', pCap);
          }
        }, 0.40, 0.40);

        /* ==================== 第 5 层 (93.0 - 115.0s): 一割三修镜面演化 + 慢走丝 vs 快走丝 4 行对比大表 ==================== */
        scene(fr, t, 93.0, 115.0, (lt, sk) => {
          fr.sfx(93.60, 'step_chime', { idx: 0 });
          fr.sfx(96.10, 'step_chime', { idx: 1 });
          fr.sfx(98.60, 'step_chime', { idx: 2 });
          fr.sfx(101.10, 'step_chime', { idx: 3 });
          fr.sfx(105.40, 'caliper_ping', { pitch: 'E6' });
          for (let r = 0; r < 4; r++) fr.sfx(106.0 + r * 0.35, 'step_chime', { idx: r });
          if (collecting) return;

          drawLayerHUD(fr, 5, lt < 12.0 ? '一割三修' : '快慢走丝对比', lt < 12.0 ? '微观剖面示意' : '', sk);

          if (lt < 12.0) {
            // 上半拍 (0..12s)：4 阶阶梯粗糙度剖面直观演进（主割 Ra 3.2 -> 1修 1.2 -> 2修 0.6 -> 3修 0.2 镜面！）
            const stages = [
              { name: '主割 (第 1 刀)', ra: 'Ra 3.2 μm', amp: 24, col: '#D4883A', trig: 93.6, note: '大能量 · 灰暗重铸层' },
              { name: '1 修 (第 2 刀)', ra: 'Ra 1.2 μm', amp: 12, col: '#DDBD74', trig: 96.1, note: '修平大坑' },
              { name: '2 修 (第 3 刀)', ra: 'Ra 0.6 μm', amp: 5.5, col: '#8CE0C0', trig: 98.6, note: '去除白层' },
              { name: '3 修 (第 4 刀)', ra: 'Ra 0.2 μm', amp: 1.2, col: '#94F2FF', trig: 101.1, note: '微能量镜面' },
            ];
            const cardW = 380, gap = 36, startX = (W - (4 * cardW + 3 * gap)) * 0.5;
            stages.forEach((st, idx) => {
              const pop = snappyPop(f, Math.round(st.trig * FPS));
              if (pop.a <= 0.01) return;
              const bx = startX + idx * (cardW + gap), by = 185, bh = 560;
              fr.g({ a: pop.a, at: [bx + cardW * 0.5, by + bh * 0.5], s: pop.s }, () => {
                fr.rect(-cardW * 0.5, -bh * 0.5, cardW, bh, { r: 22, fill: '#15100B', a: 0.90 });
                fr.rect(-cardW * 0.5, -bh * 0.5, cardW, bh, { r: 22, color: st.col, w: 2.2, a: 0.85 });
                fr.text(st.name, 0, -bh * 0.5 + 56, { font: 'serif', size: 38, color: '#F5EFE2' });
                // 锯齿状微观表面轮廓（振幅从 24px 逐级磨平到 1.2px 镜面！）
                const pts = [];
                const yMid = 10;
                for (let k = 0; k <= 36; k++) {
                  const u = k / 36;
                  const px = lerp(-cardW * 0.42, cardW * 0.42, u);
                  const jag = (hash(idx * 41 + k * 7.3) - 0.5) * 2 * st.amp;
                  pts.push([px, yMid + jag]);
                }
                const fillPts = [...pts, [cardW * 0.42, 130], [-cardW * 0.42, 130]];
                fr.poly(fillPts, { fill: '#27665B', close: true, a: 0.85 });
                fr.poly(pts, { color: st.col, w: 4.0 });
                // 视觉锤大数字 Ra
                fr.text(st.ra, 0, 185, { font: 'mono', size: 46, color: st.col });
                fr.text(st.note, 0, 240, { font: 'sansm', size: 34, color: '#D4C7B2' });
              });
            });
          } else {
            // 下半拍 (12..22s)：4 行大字对比表（宪法 T4 标准：表头 48px、正文 40px！）
            const x0 = 140, x1 = 1780, c1 = 500, c2 = 1140, y0 = 148, rowH = 136;
            const rows = [
              ['电极丝与走丝', 'Ø 0.18 钼丝 · 高速往复复用', 'Ø 0.25 黄铜丝 · 单向走丝不复用'],
              ['加工精度',     '±0.01 ~ 0.02 mm（常规结构件）', '±0.002 mm（精密冲压/注塑模仁）'],
              ['表面粗糙度',   'Ra 1.6 ~ 3.2 μm（明显条纹）',   'Ra 0.2 ~ 0.4 μm（镜面级光洁）'],
              ['单价与适用',   '便宜 3~5 倍 · 粗活/治具首选',   '贵但极准 · 精密配合/窄缝必选'],
            ];
            const pTbl = snappyPop(f, Math.round(105.3 * FPS));
            fr.g({ a: pTbl.a }, () => {
              fr.rect(x0, y0, x1 - x0, 108 + 4 * rowH, { r: 24, fill: '#130E09', a: 0.90 });
              fr.rect(x0, y0, x1 - x0, 108 + 4 * rowH, { r: 24, color: '#BD995A', w: 2.4 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 104, { r: 22, fill: '#261C11', a: 0.88 });
              fr.text('对比维度', (x0 + c1) * 0.5, y0 + 54, { font: 'serif', size: 44, color: '#E8D5B8' });
              fr.text('快走丝 / 中走丝', (c1 + c2) * 0.5, y0 + 54, { font: 'serif', size: 46, color: '#D49A5A' });
              fr.text('慢走丝（精工主力）', (c2 + x1) * 0.5, y0 + 54, { font: 'serif', size: 46, color: '#7CE6B8' });
              fr.line(c1, y0 + 20, c1, y0 + 108 + 4 * rowH - 20, { color: '#705A38', w: 1.6, a: 0.65 });
              fr.line(c2, y0 + 20, c2, y0 + 108 + 4 * rowH - 20, { color: '#705A38', w: 1.6, a: 0.65 });
              rows.forEach((r, idx) => {
                const rp = snappyPop(f, Math.round((106.0 + idx * 0.35) * FPS));
                const ry = y0 + 108 + idx * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#6E5838', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  fr.text(r[0], (x0 + c1) * 0.5, ry + rowH * 0.5, { font: 'serif', size: 38, color: '#F2CA78' });
                  fr.text(r[1], (c1 + c2) * 0.5, ry + rowH * 0.5, { font: 'sansm', size: 36, color: '#E6D8C5' });
                  fr.text(r[2], (c2 + x1) * 0.5, ry + rowH * 0.5, { font: 'sansm', size: 36, color: '#9EF5CE' });
                });
              });
            });
          }
        }, 0.40, 0.40);

        /* ==================== 第 6 层 (115.0 - 131.0s): U/V 锥度切割 + 白色竖直虚线 5° 量角器（坑 12！） ==================== */
        scene(fr, t, 115.0, 131.0, (lt, sk) => {
          fr.sfx(115.80, 'hinge_slide', {});
          fr.sfx(117.50, 'edm_spark_burst', { dur: 7.5 });
          fr.sfx(121.20, 'arc_glow', {});
          fr.sfx(124.20, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          useThree = true;
          // 严格正交前剖视图：放宽视野 halfH=5.35 确保顶部 U 轴横移与底部下导丝座全部 100% 在安全框内零切边！
          setOrtho(5.35, [0.0, -0.25, 16.0], [0.0, -0.35, 0.0]);

          const tiltP = E.io3(seg(lt, 1.2, 6.4));
          const ang = (5.2 * Math.PI / 180) * tiltP;
          const wxPivot = 1.6 * Math.sin(ang);
          const wzPivot = -1.6 * (1.0 - Math.cos(ang));
          const uxNozzle = 3.6 * Math.sin(ang);

          PARTS.taper_die_L.visible = true; PARTS.taper_die_L.position.set(-0.22, 0, 0);
          PARTS.taper_die_R.visible = true; PARTS.taper_die_R.position.set(+0.32, 0, 0);
          PARTS.upper_nozzle.visible = true; PARTS.upper_nozzle.position.set(uxNozzle, 0, 0);
          PARTS.ruby_guide_upper.visible = true; PARTS.ruby_guide_upper.position.set(uxNozzle, 0, 0);
          PARTS.uv_carriage.visible = true; PARTS.uv_carriage.position.set(uxNozzle, 0, 0);
          PARTS.lower_guide.visible = true;
          PARTS.brass_wire.visible = true;
          PARTS.brass_wire.position.set(wxPivot, 0, wzPivot);
          PARTS.brass_wire.rotation.y = ang;

          sparkPointLight.position.set(wxPivot, 0, 1.4);
          sparkPointLight.intensity = tiltP > 0.15 ? 4.2 : 0;
          renderer.render(threeScene, orthoCam);

          drawLayerHUD(fr, 6, '锥度切割', '正交剖切', sk);

          const pivotPx = projectCQ(0, 0, -1.6);
          const upHeadPx = projectCQ(uxNozzle, 0, 4.10);
          const vertTopPx = projectCQ(0, 0, 4.10);
          const wireMidPx = projectCQ(wxPivot, 0, 0.0);

          if (tiltP > 0.15) {
            drawSparkBurst(fr, wireMidPx[0], wireMidPx[1], t, 0.85, '#FFFFFF', '#5CE0FF');
          }

          // 坑 12 强制规范：白色竖直虚线基准线 + 发光 5° 量角弧，绝不让观众盲猜夹角！
          const pVert = snappyPop(f, Math.round(116.2 * FPS));
          fr.line(pivotPx[0], pivotPx[1], vertTopPx[0], vertTopPx[1] - 12, {
            color: '#FFFFFF', w: 2.6, dash: [10, 8], a: 0.88 * pVert.a
          });
          if (tiltP > 0.25) {
            // 放在钢蓝灰 U 轴滑块右侧净空区，绝不触顶裁切！
            const pU = snappyPop(f, Math.round(117.2 * FPS));
            drawVector(fr, upHeadPx[0] + 195, upHeadPx[1] + 8, upHeadPx[0] + 340, upHeadPx[1] + 8, 'U 轴横移', pU, { dy: -36 });
          }
          if (lt >= 6.0) {
            const pAng = snappyPop(f, Math.round(121.2 * FPS));
            fr.arc(pivotPx[0], pivotPx[1], 245, -Math.PI * 0.5, -Math.PI * 0.5 + ang * 2.2, {
              color: '#FFE08A', w: 5.2, a: pAng.a, glow: 12
            });
            // 引向右侧纯黑天空区，完全避开绿色钢板！
            drawBareLeader(fr, [pivotPx[0] + 28, pivotPx[1] - 245], [pivotPx[0] + 160, pivotPx[1] - 320], [pivotPx[0] + 265, pivotPx[1] - 320],
              '落料斜度 5°', pAng, { color: '#FFE094', size: 44 });
            const pCap = snappyPop(f, Math.round(124.2 * FPS));
            drawFormulaPill(fr, 475, 768, '上直下斜 · 废料顺畅不卡模', pCap);
          }
        }, 0.40, 0.40);

        /* ==================== 第 7 层 (131.0 - 150.0s): 高阶 DFM 避坑三连 + 片尾大白话速查表（截图留着） ==================== */
        scene(fr, t, 131.0, 150.0, (lt, sk) => {
          fr.sfx(131.50, 'warn_impact', { pan: -0.4 });
          fr.sfx(133.50, 'warn_impact', { pan: 0.0 });
          fr.sfx(135.50, 'warn_impact', { pan: 0.4 });
          fr.sfx(140.20, 'chord', { root: 5, gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(140.55 + i * 0.22, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, lt < 9.0 ? '高阶 DFM 避坑' : '设计速查表', '', sk);

          if (lt < 9.0) {
            // 前拍 (131..140s)：三大线切割烧钱坑并排可视化对比卡（每张均 >= 36px 大字！）
            const traps = [
              { title: '坑 1 · 画盲槽',   bad: '铜丝必须上下贯通',   fix: '不通槽改电火花打电极', trig: 131.5 },
              { title: '坑 2 · 内角 R 0', bad: '铜丝自身有直径',     fix: '内直角最小留 R 0.15', trig: 133.5 },
              { title: '坑 3 · 全标镜面', bad: '1割3修工时翻 3 倍',  fix: '只给配合面标 Ra 0.4', trig: 135.5 },
            ];
            const cw = 520, gap = 48, sx = (W - (3 * cw + 2 * gap)) * 0.5;
            traps.forEach((tr, i) => {
              const pop = snappyPop(f, Math.round(tr.trig * FPS));
              if (pop.a <= 0.01) return;
              const bx = sx + i * (cw + gap), by = 195, bh = 540;
              fr.g({ a: pop.a, at: [bx + cw * 0.5, by + bh * 0.5], s: pop.s }, () => {
                fr.rect(-cw * 0.5, -bh * 0.5, cw, bh, { r: 24, fill: '#16100B', a: 0.92 });
                fr.rect(-cw * 0.5, -bh * 0.5, cw, bh, { r: 24, color: '#D67A5A', w: 2.4, a: 0.88 });
                fr.text(tr.title, 0, -188, { font: 'serif', size: 46, color: '#FF9078' });
                drawCross(fr, -185, -35, 22, '#FF6452', pop.a);
                fr.text(tr.bad, -140, -35, { font: 'sansm', size: 38, align: 'l', color: '#F5DDD5' });
                fr.line(-cw * 0.42, 48, cw * 0.42, 48, { color: '#6E5838', w: 1.6, a: 0.6 });
                drawCheck(fr, -185, 138, 22, '#7CE6B8', pop.a);
                fr.text(tr.fix, -140, 138, { font: 'sansm', size: 38, align: 'l', color: '#9EF5CE' });
              });
            });
          } else {
            // 后拍 (140..150s)：片尾 6 行无框大白话口诀总表（字体 36px 严守 >=32px 死线！）+ 底幕 {截图留着}
            const x0 = 150, x1 = 1770, xSplit = 540, y0 = 128, rowH = 98;
            const rows = [
              ['适用材料',   '只要导电就能切，再硬的淬火钢也不怕崩刀'],
              ['封闭内孔',   '必先预钻穿丝孔（常用 Ø 4 ~ Ø 6 mm）'],
              ['最小内角',   '铜丝有半径，内转角至少留 R 0.15 mm'],
              ['尺寸补偿',   '按 丝半径 + 放电间隙 偏置，绝不压线直切'],
              ['表面精度',   '1 割 3 修可达 Ra 0.2 镜面，但工时翻 3 倍'],
              ['降本铁律',   '盲孔切不通；能上快走丝绝不乱标慢走丝'],
            ];
            const pBox = snappyPop(f, Math.round(140.2 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#130E09', a: 0.90 });
              fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#C29D5B', w: 2.4 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#261C11', a: 0.88 });
              fr.text('工艺项', (x0 + xSplit) * 0.5, y0 + 46, { font: 'serif', size: 42, track: 3, color: '#FFE094' });
              fr.text('记住这个（线切割避坑总表）', xSplit + 52, y0 + 46, { font: 'serif', size: 42, track: 2, align: 'l', color: '#FFE094' });
              fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#705A38', w: 1.6, a: 0.65 });

              rows.forEach(([k, v], idx) => {
                const rp = snappyPop(f, Math.round((140.55 + idx * 0.22) * FPS));
                const ry = y0 + 92 + idx * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#6E5838', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: 'serif', size: 38, color: '#F2CA78' });
                  fr.text(v, xSplit + 52, ry + rowH * 0.5, { font: 'sansm', size: 36, align: 'l', color: '#F6F0E4' });
                  drawCheck(fr, x1 - 62, ry + rowH * 0.5, 18, '#7CE6B8', rp.a);
                });
              });
            });
          }
        }, 0.40, 0.55);

        /* WebGL 底片合成到 BG.gilt 之上、2D HUD 之下 */
        fr.look.under = (!collecting && useThree) ? ((out) => out.drawImage(renderer.domElement, 0, 0, W, H)) : null;

        /* 底部安全区极淡暗场渐变保护（确保 92px 字幕在任意镜头下都拥有 >14:1 对比度！） */
        if (!collecting) {
          const bx = fr.x;
          const sg = bx.createLinearGradient(0, 825, 0, 1080);
          sg.addColorStop(0, 'rgba(6, 4, 2, 0)');
          sg.addColorStop(0.35, 'rgba(6, 4, 2, 0.72)');
          sg.addColorStop(1, 'rgba(6, 4, 2, 0.94)');
          bx.fillStyle = sg;
          bx.fillRect(0, 825, W, 255);
          subs(fr, t, SUBTITLES, 'gilt');
        }
      },
    });
  });
})();
