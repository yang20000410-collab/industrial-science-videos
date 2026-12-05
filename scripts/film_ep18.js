/* -*- coding: utf-8 -*-
 * EP18 《镭雕喷漆透光符号：按键摸着纯平、晚上发暖光，字是怎么刻进黑漆里的？》
 * Ultra-HD 电影级 PBR 渲染版本：
 *  1. 1.5x 超采样 WebGL (2880×1620 -> 1920×1080) + RoomEnvironment PMREM 棚拍软箱环境反射 + MeshPhysicalMaterial 物理清漆高光
 *  2. 一核建模：100% 加载 CadQuery 2.8 B-Rep 精密导出之 21 个 .glb 模型（含真实 3D 布尔镂空 ⏻ 电源透光窗），全网格经 toCreasedNormals(30°) + EdgesGeometry(28°)
 *  3. 严守《制片宪法》全部 27 条避坑圣经：坑 26 开场分拍居中、坑 25 零锡纸纹、坑 24 11帧零延迟秒弹、坑 11/13 移动端 390px 大字号与矢量 ✓/×、单表同源音效驱动
 */
(function () {
  'use strict';
  const { W, H, clamp, lerp, seg, smooth, ss, E, fade, hash, rgba, film, scene } = VK;
  const { subs, flash, ripple, titleGilt, dips } = VKit;

  const DUR = 150.0;
  const FPS = 60;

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

  /* ==================== 2. Ultra-HD 1.5x 超采样 PBR + RoomEnvironment 引擎 ==================== */
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1.5); // 2880×1620 超采样离屏缓冲，边缘与斜线如视网膜屏般锐利！
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;

  const threeScene = new THREE.Scene();
  // 棚拍软箱 HDR 环境反射（赋予 UV 耐磨清漆、拉丝铝振镜激光头、哑光黑车键电影级立体反光，且零光追噪点！）
  const pmremGen = new THREE.PMREMGenerator(renderer);
  const envTex = pmremGen.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
  threeScene.environment = envTex;
  pmremGen.dispose();

  const ASPECT = W / H;
  const orthoCam = new THREE.OrthographicCamera(-5 * ASPECT, 5 * ASPECT, 5, -5, 0.1, 140);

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

  // 三点式暖金暗场摄影棚主光 + LED 背光点光源 + 激光焦点光
  const ambLight = new THREE.AmbientLight(0xFFF4E4, 0.42);
  const keyLight = new THREE.DirectionalLight(0xFFEBD0, 1.85);
  keyLight.position.set(9.0, 14.0, 11.0);
  const fillLight = new THREE.DirectionalLight(0x8EB2DF, 0.72);
  fillLight.position.set(-10.0, 2.0, 9.0);
  const rimLight = new THREE.DirectionalLight(0xF5B95A, 1.25);
  rimLight.position.set(2.0, 9.0, -11.0);
  const ledPointLight = new THREE.PointLight(0xFFBE58, 0.0, 8.0, 1.5);
  const laserPointLight = new THREE.PointLight(0xFFE07A, 0.0, 7.0, 1.6);
  threeScene.add(ambLight, keyLight, fillLight, rimLight, ledPointLight, laserPointLight);

  // CadQuery (Z up, Y back) -> Three.js (Y up, Z front) 统一根变换
  const cadRoot = new THREE.Group();
  cadRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cadRoot);

  // 电影级 MeshPhysicalMaterial 物理材质库（清漆 / 乳白扩散 PC / 哑光黑手感漆 / 拉丝铝光学头）
  const MATS = {
    pcbDark:      new THREE.MeshPhysicalMaterial({ color: 0x1E463B, roughness: 0.48, metalness: 0.25, clearcoat: 0.35 }),
    smdPkg:       new THREE.MeshPhysicalMaterial({ color: 0xDDD6C8, roughness: 0.42, metalness: 0.15 }),
    smdGlow:      new THREE.MeshPhysicalMaterial({ color: 0xFFE59E, emissive: 0xFFAE38, emissiveIntensity: 2.2, roughness: 0.18 }),
    pcMilky:      new THREE.MeshPhysicalMaterial({ color: 0xD8E6EE, emissive: 0x5A3F18, emissiveIntensity: 0.35, roughness: 0.34, metalness: 0.04, clearcoat: 0.45 }),
    pcMilkyLit:   new THREE.MeshPhysicalMaterial({ color: 0xFFF2D6, emissive: 0xFFB84D, emissiveIntensity: 0.72, roughness: 0.30, metalness: 0.02, clearcoat: 0.5 }),
    pcBurnt:      new THREE.MeshPhysicalMaterial({ color: 0xB8935A, emissive: 0x6E3B10, emissiveIntensity: 0.25, roughness: 0.78, metalness: 0.05 }),
    paintPrimer:  new THREE.MeshPhysicalMaterial({ color: 0x4E5868, roughness: 0.56, metalness: 0.26 }),
    paintBlack:   new THREE.MeshPhysicalMaterial({ color: 0x1E2128, roughness: 0.36, metalness: 0.22, clearcoat: 0.58, clearcoatRoughness: 0.24 }),
    uvClearcoat:  new THREE.MeshPhysicalMaterial({ color: 0x9BD8F5, roughness: 0.08, metalness: 0.10, clearcoat: 1.0, clearcoatRoughness: 0.06, transparent: true, opacity: 0.46 }),
    symbolLit:    new THREE.MeshPhysicalMaterial({ color: 0xFFF6DC, emissive: 0xFFB642, emissiveIntensity: 1.55, roughness: 0.22 }),
    galvoAlum:    new THREE.MeshPhysicalMaterial({ color: 0x8F9BA8, roughness: 0.26, metalness: 0.82, clearcoat: 0.2 }),
    lensGold:     new THREE.MeshPhysicalMaterial({ color: 0xC89648, roughness: 0.18, metalness: 0.88 }),
    silkFlake:    new THREE.MeshPhysicalMaterial({ color: 0xE8E2D4, roughness: 0.65, metalness: 0.05 }),
    residualFilm: new THREE.MeshPhysicalMaterial({ color: 0x5B5F66, roughness: 0.82, metalness: 0.10 }),
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xE8C882, transparent: true, opacity: 0.56 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x100E0C, transparent: true, opacity: 0.82 });

  // 3D 体积脉冲激光束对象（用于开场与第 2 层实时扫描）
  const beamGroup = new THREE.Group();
  const beamCoreGeo = new THREE.CylinderGeometry(0.028, 0.014, 1.0, 16);
  const beamHaloGeo = new THREE.CylinderGeometry(0.11, 0.05, 1.0, 16);
  const beamCoreMat = new THREE.MeshBasicMaterial({ color: 0xFFF7D6, transparent: true, opacity: 0.96 });
  const beamHaloMat = new THREE.MeshBasicMaterial({ color: 0xFFAE38, transparent: true, opacity: 0.34, blending: THREE.AdditiveBlending, depthWrite: false });
  const beamCore = new THREE.Mesh(beamCoreGeo, beamCoreMat);
  const beamHalo = new THREE.Mesh(beamHaloGeo, beamHaloMat);
  beamGroup.add(beamCore, beamHalo);
  beamGroup.visible = false;
  threeScene.add(beamGroup);

  // 将 3D 激光束精确架设在两个 CadQuery 点 (pTop -> pBot) 之间！
  const _pA = new THREE.Vector3(), _pB = new THREE.Vector3(), _mid = new THREE.Vector3(), _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  function setLaserBeamCQ(ax, ay, az, bx, by, bz, active) {
    if (!active) { beamGroup.visible = false; return; }
    cadRoot.updateMatrixWorld(true);
    _pA.set(ax, ay, az).applyMatrix4(cadRoot.matrixWorld);
    _pB.set(bx, by, bz).applyMatrix4(cadRoot.matrixWorld);
    _mid.addVectors(_pA, _pB).multiplyScalar(0.5);
    _dir.subVectors(_pB, _pA);
    const len = _dir.length();
    if (len < 0.01) { beamGroup.visible = false; return; }
    beamGroup.visible = true;
    beamGroup.position.copy(_mid);
    beamGroup.scale.set(1, len, 1);
    beamGroup.quaternion.setFromUnitVectors(_up, _dir.normalize());
  }

  const PART_MAT_MAP = {
    pcb_base:            MATS.pcbDark,
    smd_led_pkg:         MATS.smdPkg,
    smd_led_dome:        MATS.smdGlow,
    keycap_pc_full:      MATS.pcMilky,
    paint_coat_solid:    MATS.paintBlack,
    paint_coat_etched:   MATS.paintBlack,
    symbol_glow_inlay:   MATS.symbolLit,
    silk_keycap:         MATS.paintBlack,
    silk_flake_a:        MATS.silkFlake,
    silk_flake_b:        MATS.silkFlake,
    keycap_pc_cutaway:   MATS.pcMilkyLit,
    paint_base_cutaway:  MATS.paintPrimer,
    paint_top_cutaway:   MATS.paintBlack,
    uv_coat_cutaway:     MATS.uvClearcoat,
    paint_solid_cutaway: MATS.paintBlack,
    galvo_laser_head:    MATS.galvoAlum,
    f_theta_lens:        MATS.lensGold,
    slab_pc_ok:          MATS.pcMilkyLit,
    slab_pc_burnt:       MATS.pcBurnt,
    slab_paint_etched:   MATS.paintBlack,
    slab_residual_film:  MATS.residualFilm,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();

  // 第 3 层三工况同场对比需要克隆两套额外实体（左 12% 过低 / 中 22% 正常 / 右 45% 过高）
  const SLAB_CLONES = {};

  function buildHolderFromGltf(gltf, mat, skipGoldEdge) {
    const holder = new THREE.Group();
    gltf.scene.traverse((obj) => {
      if (obj.isMesh && obj.geometry) {
        let geo = obj.geometry;
        if (geo.index) geo = geo.toNonIndexed();
        // 坑 25 铁律：30° 硬边切分法线，彻底消灭平面“锡纸纹”！
        const crispGeo = THREE.toCreasedNormals(geo, Math.PI / 6);
        const mesh = new THREE.Mesh(crispGeo, mat);
        holder.add(mesh);

        const edges = new THREE.EdgesGeometry(crispGeo, 28);
        holder.add(new THREE.LineSegments(edges, edgeDarkMat));
        if (!skipGoldEdge) {
          const goldL = new THREE.LineSegments(edges, edgeGoldMat);
          goldL.scale.setScalar(1.0012);
          holder.add(goldL);
        }
      }
    });
    holder.visible = false;
    return holder;
  }

  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const skipGold = (name === 'symbol_glow_inlay' || name === 'smd_led_dome');
        const holder = buildHolderFromGltf(gltf, mat, skipGold);
        holder.name = name;
        cadRoot.add(holder);
        PARTS[name] = holder;

        // 为第 3 层三工况同场对比克隆左/右对比件（共用几何体零显存冗余）
        if (name === 'slab_pc_ok') {
          const clL = holder.clone(); clL.visible = false; cadRoot.add(clL); SLAB_CLONES.pcLow = clL;
        }
        if (name === 'slab_paint_etched') {
          const clL = holder.clone(); clL.visible = false; cadRoot.add(clL); SLAB_CLONES.paintLow = clL;
          const clR = holder.clone(); clR.visible = false; cadRoot.add(clR); SLAB_CLONES.paintHigh = clR;
        }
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
    for (const k in SLAB_CLONES) {
      const p = SLAB_CLONES[k];
      p.visible = false;
      p.position.set(0, 0, 0);
      p.rotation.set(0, 0, 0);
    }
    beamGroup.visible = false;
    ledPointLight.intensity = 0;
    laserPointLight.intensity = 0;
  }

  const _v3 = new THREE.Vector3();
  function projectCQ(cqX, cqY, cqZ) {
    _v3.set(cqX, cqY, cqZ);
    cadRoot.updateMatrixWorld(true);
    _v3.applyMatrix4(cadRoot.matrixWorld);
    _v3.project(orthoCam);
    return [(_v3.x * 0.5 + 0.5) * W, (-_v3.y * 0.5 + 0.5) * H];
  }

  /* ==================== 3. 2D 移动端优先大字号矢量工程组件 ==================== */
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
        fr.circle(dx, topY, on ? 5.8 : 4.2, { fill: on ? '#F5CB74' : '#5A4E40', a: on ? 1.0 : 0.6 });
      }
      if (subNote) {
        fr.text(subNote, rightX, topY + 42, {
          font: 'sans', size: 28, track: 2, align: 'r', color: '#C2B49F', shadow: 0.85
        });
      }
    });
  }

  function drawBareLeader(fr, anchorXY, elbowXY, endXY, textStr, pop, o = {}) {
    if (!pop || pop.a <= 0.01) return;
    const col = o.color || '#FFD884';
    const [ax, ay] = anchorXY, [ex, ey] = elbowXY, [lx, ly] = endXY;
    const alignRight = lx >= ex;
    fr.g({ a: pop.a }, () => {
      fr.circle(ax, ay, 13, { fill: col, a: 0.22, add: true });
      fr.circle(ax, ay, 6.2, { fill: col });
      fr.poly([[ax, ay], [ex, ey], [lx, ly]], { color: col, w: 2.6, a: 0.92, k: pop.p });
      const tx = alignRight ? lx + 14 : lx - 14;
      fr.g({ at: [tx, ly], s: pop.s }, () => {
        fr.text(textStr, 0, -2, {
          font: 'serif', size: o.size || 40, track: 2,
          align: alignRight ? 'l' : 'r', color: o.textColor || col, shadow: 0.95
        });
      });
    });
  }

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
        const mx = (x0 + x1) * 0.5 + (o.dx || 0), my = (y0 + y1) * 0.5 + (o.dy || -34);
        fr.g({ at: [mx, my], s: pop.s }, () => {
          fr.text(label, 0, 0, {
            font: 'sansh', size: o.size || 40, track: 2,
            align: o.align || 'c', color: col, shadow: 0.92
          });
        });
      }
    });
  }

  function drawFormulaPill(fr, cx, cy, textStr, pop, o = {}) {
    if (!pop || pop.a <= 0.01) return;
    const sz = o.size || 44;
    const tw = fr.measure(textStr, { font: 'serif', size: sz, track: 3 });
    const pw = tw + 80, ph = 82;
    const safeCx = clamp(cx, pw * 0.5 + 32, W - pw * 0.5 - 32);
    fr.g({ a: pop.a, at: [safeCx, cy], s: pop.s }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: 41, fill: '#150F09', a: 0.90 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: 41, color: o.border || '#EBC06A', w: 2.6, a: 0.96, glow: 10 });
      fr.text(textStr, 0, 1, { font: 'serif', size: sz, track: 3, color: o.color || '#FFE6A8' });
    });
  }

  // 激光烧蚀微汽化火花与羽烟（坑 5 sin(pi*p) 平滑包络，零瞬移闪跳！）
  function drawLaserPlume(fr, cx, cy, t, intensity, colorCore, colorOuter) {
    if (intensity <= 0.02) return;
    const x = fr.x;
    fr.glow(cx, cy, 92 * intensity, colorOuter || '#FFB648', 0.58 * intensity);
    fr.glow(cx, cy, 34 * intensity, colorCore || '#FFFDF0', 0.92 * intensity);
    x.save();
    x.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 20; i++) {
      const rate = 2.8 + hash(i * 4.7) * 3.0;
      const ph = (t * rate + hash(i * 13.3)) % 1.0;
      const env = Math.sin(Math.PI * ph) * intensity;
      if (env <= 0.02) continue;
      // 向上喷射的激光汽化羽流 (角度围绕 -PI/2 扇形扩散)
      const ang = -Math.PI * 0.5 + (hash(i * 17.9 + Math.floor(t * rate)) - 0.5) * 1.45;
      const dist = (16 + hash(i * 8.1) * 95) * ph;
      const px = cx + Math.cos(ang) * dist;
      const py = cy + Math.sin(ang) * dist;
      const rad = (2.0 + hash(i * 2.9) * 3.2) * env;
      x.fillStyle = rgba(i % 3 === 0 ? '#FFFFFF' : (colorOuter || '#FFD078'), env * 0.90);
      x.beginPath(); x.arc(px, py, rad, 0, Math.PI * 2); x.fill();
    }
    x.restore();
  }

  /* ==================== 4. 底部 92px 单行大白话衬线底幕（全片严格 <= 14 字！） ==================== */
  const SUBTITLES = [
    // 开场痛点钩子 (0 - 12s)
    { a: 0.30,  b: 5.85,  zh: '丝印按键摸久了，字就{!掉漆发花}',       big: 2, y: 954 },
    { a: 6.45,  b: 11.70, zh: '车键怎么做到，{摸着纯平还发光}？',       big: 2, y: 954 },
    // 第 1 层：四层叠构 (16.5 - 35.0s)
    { a: 16.90, b: 22.30, zh: '透光按键其实由{四层结构}叠出来',         big: 2, y: 954 },
    { a: 22.70, b: 28.60, zh: '底层是乳白 PC，外面裹两层{黑漆}',        big: 2, y: 954 },
    { a: 29.00, b: 34.65, zh: '最上面再罩一层防汗的{UV 清漆}',          big: 2, y: 954 },
    // 第 2 层：激光精准剥漆 (35.0 - 55.0s)
    { a: 35.45, b: 41.30, zh: '激光扫过，瞬间汽化{20 微米黑漆}',       big: 2, y: 954 },
    { a: 41.70, b: 48.10, zh: '黑漆吸光烧掉，乳白基材{反光不伤}',       big: 2, y: 954 },
    { a: 48.50, b: 54.65, zh: '揭开透光窗，底部暖光{直接透出}',         big: 2, y: 954 },
    // 第 3 层：激光功率红线对比 (55.0 - 76.0s)
    { a: 55.45, b: 61.80, zh: '功率太低打不透，亮灯{!暗淡发灰}',         big: 2, y: 954 },
    { a: 62.20, b: 68.70, zh: '功率太高烧进 PC，边缘{!发黄起泡}',        big: 2, y: 954 },
    { a: 69.10, b: 75.65, zh: '卡准工艺窗口，才够{通透锐利}',             big: 2, y: 954 },
    // 第 4 层：乳白 PC 匀光秘密 (76.0 - 95.0s)
    { a: 76.45, b: 83.40, zh: '纯透明 PC，中心会出{!刺眼亮斑}',          big: 2, y: 954 },
    { a: 83.80, b: 94.65, zh: '乳白扩散 PC，光线散开{每笔都匀}',         big: 2, y: 954 },
    // 第 5 层：耐磨封口与工艺对比 (95.0 - 116.0s)
    { a: 95.45, b: 104.50, zh: '雕完再喷 UV 清漆，十万次{磨不花}',       big: 2, y: 954 },
    { a: 105.20, b: 115.65, zh: '比双色省模费，比丝印{耐造十倍}',        big: 2, y: 954 },
    // 第 6 层：线条、孤岛与漏光红线 (116.0 - 134.0s)
    { a: 116.45, b: 124.80, zh: '线太细会烧糊，漆桥太窄会{!整片翘皮}',   big: 2, y: 954 },
    { a: 125.20, b: 133.65, zh: '侧壁漆层喷够厚，边缘才{绝不漏光}',      big: 2, y: 954 },
    // 第 7 层：片尾避坑总表 (134.0 - 150.0s)
    { a: 134.45, b: 149.65, zh: '{截图留着}',                             big: 2, y: 954 },
  ];

  /* ==================== 5. 主影片渲染器（加载全部 21 个 CadQuery B-Rep .glb 后启动！） ==================== */
  Promise.all(Object.keys(PART_MAT_MAP).map((k) => loadPart(k, PART_MAT_MAP[k]))).then(() => {
    VK.film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.032, // 细微胶片质感，保留超高码率画质洁净度！
      meta: { root: 0, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },

      draw(fr, t) {
        const f = fr.frame;
        const collecting = !!fr.collecting;
        if (!collecting) hideAllParts();

        const dip = dips(t, [12.0, 16.5, 35.0, 55.0, 76.0, 95.0, 116.0, 134.0], 0.35);
        fr.look.bgo = { warm: 1, pool: 0.94 * dip, floor: 0.32 * dip, horizon: 0.22 * dip, dust: 0.85 };

        let useThree = false;

        /* ==================== S0 (0.0 - 12.0s): 开场痛点双拍居中分场（严格遵守坑 26！） ==================== */
        scene(fr, t, 0.0, 12.0, (lt) => {
          fr.sfx(0.45, 'witness_tick', { pitch: 'E6' });
          fr.sfx(2.60, 'warn_impact', { pan: 0.0 });
          fr.sfx(6.60, 'hinge_slide', {});
          fr.sfx(7.05, 'laser_scan', { dur: 3.2 });
          fr.sfx(9.90, 'confirm_chime', { pan: 0.0 });
          if (collecting) return;

          useThree = true;
          if (lt < 6.2) {
            // 前拍 (0..6.2s)：仅居中展示丝印按键油墨起边脱落（母体总成全部隐藏！）
            setOrtho(3.35, [2.4, 5.2, 11.2], [0.0, 1.05, 0.0]);
            const sk = PARTS.silk_keycap, fa = PARTS.silk_flake_a, fb = PARTS.silk_flake_b;
            sk.visible = true; fa.visible = true; fb.visible = true;

            const peelP = E.io3(seg(lt, 1.6, 3.8));
            fa.position.set(-0.08 * peelP, 0.05 * peelP, 0.14 * peelP);
            fa.rotation.set(0.28 * peelP, -0.35 * peelP, 0.12 * peelP);
            fb.position.set(0.18 * peelP, -0.10 * peelP, 0.32 * peelP);
            fb.rotation.set(-0.35 * peelP, 0.42 * peelP, -0.22 * peelP);
            renderer.render(threeScene, orthoCam);

            const capPx = projectCQ(1.6, -0.6, 1.75);
            const flakePx = projectCQ(0.35, 0.05, 1.95);
            const pCap = snappyWindow(f, Math.round(0.45 * FPS), Math.round(5.8 * FPS));
            drawBareLeader(fr, capPx, [capPx[0] + 85, capPx[1] - 105], [capPx[0] + 175, capPx[1] - 105],
              '普通丝印油墨', pCap, { color: '#E8D5B8' });

            if (lt >= 2.5) {
              const pErr = snappyWindow(f, Math.round(2.6 * FPS), Math.round(5.9 * FPS));
              fr.circle(flakePx[0], flakePx[1], 56, { color: '#FF5B49', w: 3.6, a: pErr.a });
              drawBareLeader(fr, [flakePx[0] - 42, flakePx[1] - 32], [flakePx[0] - 115, flakePx[1] - 132], [flakePx[0] - 195, flakePx[1] - 132],
                '磨损起边掉字', pErr, { color: '#FF6E5A', size: 42 });
              drawCross(fr, flakePx[0] - 485, flakePx[1] - 134, 22, '#FF6452', pErr.a);
            }
          } else {
            // 后拍 (6.2..12.0s)：反例隐藏，高端车键母体居中登场 + 1064nm 激光实时刻亮 ⏻ 暖金透光图标！
            setOrtho(3.75, [2.2, 5.4, 12.2], [0.0, 1.55, 0.0]);
            const scanP = E.io3(seg(lt, 7.0, 10.1));
            const litK = ss(lt, 7.6, 10.2);

            PARTS.pcb_base.visible = true;
            PARTS.smd_led_pkg.visible = true;
            PARTS.smd_led_dome.visible = true;
            PARTS.keycap_pc_full.visible = true;
            PARTS.galvo_laser_head.visible = true;
            PARTS.f_theta_lens.visible = true;

            // 激光开始扫描后切换为真实 B-Rep 布尔镂空 ⏻ 漆壳 + 渐亮暖金透光符号
            const etched = lt >= 7.3;
            PARTS.paint_coat_solid.visible = !etched;
            PARTS.paint_coat_etched.visible = etched;
            PARTS.symbol_glow_inlay.visible = etched;
            MATS.symbolLit.emissiveIntensity = lerp(0.15, 1.85, litK);

            const scanAng = scanP * Math.PI * 1.65 - Math.PI * 0.25;
            const sx = Math.cos(scanAng) * 0.64;
            const sy = Math.sin(scanAng) * 0.64;
            const scanning = lt >= 7.05 && lt <= 10.25;
            setLaserBeamCQ(0, 0, 3.02, sx, sy, 1.78, scanning);

            ledPointLight.position.set(0, 0.4, 0);
            ledPointLight.intensity = 4.5 * litK;
            laserPointLight.position.set(sx, 2.0, -sy);
            laserPointLight.intensity = scanning ? 5.5 : 0;

            renderer.render(threeScene, orthoCam);

            const lensPx = projectCQ(0, 0, 3.15);
            const hitPx = projectCQ(sx, sy, 1.78);
            const symPx = projectCQ(0, 0, 1.78);
            if (scanning) {
              drawLaserPlume(fr, hitPx[0], hitPx[1], t, 0.95, '#FFFFFF', '#FFBC4C');
            }
            if (litK > 0.05) {
              fr.glow(symPx[0], symPx[1], 110, '#FFBA4A', 0.42 * litK);
            }
            ripple(fr, t, 9.90, symPx[0], symPx[1], { r0: 24, r1: 280, dur: 0.9, color: '#FFE090' });

            const pHead = snappyWindow(f, Math.round(7.1 * FPS), Math.round(11.6 * FPS));
            drawBareLeader(fr, [lensPx[0] + 95, lensPx[1] - 42], [lensPx[0] + 195, lensPx[1] - 72], [lensPx[0] + 295, lensPx[1] - 72],
              '1064nm 激光振镜', pHead, { color: '#FFE094' });
            const pPill = snappyWindow(f, Math.round(9.9 * FPS), Math.round(11.7 * FPS));
            drawFormulaPill(fr, 445, 768, '激光剥漆 · 透光纯平耐磨', pPill);
          }
        }, 0.25, 0.40);

        /* ==================== 鎏金片头 (12.0 - 16.5s) ==================== */
        scene(fr, t, 12.0, 16.5, (lt) => {
          fr.sfx(12.10, 'chord', { root: 0, gain: 0.95 });
          fr.sfx(12.40, 'arc_glow', {});
          if (collecting) return;
          titleGilt(fr, lt, {
            la: 'LASER-ETCHED BACKLIT SYMBOLS',
            zh: '镭雕喷漆',
            tag: '透明骨架穿黑衣，激光揭开透光窗',
            size: 176,
            track: 46,
            cy: 445,
            tagDy: 222,
          });
        }, 0.40, 0.40);

        /* ==================== 第 1 层 (16.5 - 35.0s): 180° 正交前剖面四层爆炸叠构 ==================== */
        scene(fr, t, 16.5, 35.0, (lt, sk) => {
          fr.sfx(17.10, 'hinge_slide', {});
          fr.sfx(18.60, 'witness_tick', { pitch: 'C6' });
          fr.sfx(22.90, 'witness_tick', { pitch: 'D6' });
          fr.sfx(25.20, 'witness_tick', { pitch: 'E6' });
          fr.sfx(29.20, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          useThree = true;
          // 纯正交前剖视角（微抬让底幕保持纯净深黑！）
          setOrtho(3.75, [0.0, 0.95, 16.0], [0.0, 0.85, 0.0]);

          // 0.6..2.6s 四层平滑上下爆炸拉开，保持展开便于逐层认零件，最后 2s 微回拢展示贴合关系
          const expOpen = E.io3(seg(lt, 0.6, 2.5));
          const expClose = E.io3(seg(lt, 15.8, 17.8));
          const exp = expOpen * (1 - 0.65 * expClose);

          PARTS.pcb_base.visible = true;            PARTS.pcb_base.position.z = -0.35 * exp;
          PARTS.smd_led_pkg.visible = true;         PARTS.smd_led_pkg.position.z = -0.35 * exp;
          PARTS.smd_led_dome.visible = true;        PARTS.smd_led_dome.position.z = -0.35 * exp;
          PARTS.keycap_pc_cutaway.visible = true;   PARTS.keycap_pc_cutaway.position.z = 0.0;
          PARTS.paint_base_cutaway.visible = true;  PARTS.paint_base_cutaway.position.z = 0.58 * exp;
          PARTS.paint_top_cutaway.visible = true;   PARTS.paint_top_cutaway.position.z = 1.18 * exp;
          PARTS.uv_coat_cutaway.visible = true;     PARTS.uv_coat_cutaway.position.z = 1.78 * exp;

          ledPointLight.position.set(0, 0.35, 0.6);
          ledPointLight.intensity = 4.6;
          renderer.render(threeScene, orthoCam);

          drawLayerHUD(fr, 1, '四层叠构', '180° 正交剖切', sk);

          // 底部 LED 暖金背光向上照亮乳白 PC 骨架
          const ledPx = projectCQ(0, 0, 0.25 - 0.35 * exp);
          fr.glow(ledPx[0], ledPx[1], 115, '#FFB84A', 0.42);

          const pcPx   = projectCQ(-2.45, 0, 0.85);
          const basePx = projectCQ(2.45, 0, 1.35 + 0.58 * exp);
          const topPx  = projectCQ(-2.45, 0, 1.52 + 1.18 * exp);
          const uvPx   = projectCQ(2.45, 0, 1.68 + 1.78 * exp);
          const ledLPx = projectCQ(-0.35, 0, 0.15 - 0.35 * exp);

          drawBareLeader(fr, pcPx, [pcPx[0] - 85, pcPx[1] + 15], [pcPx[0] - 180, pcPx[1] + 15],
            '乳白透光 PC', snappyPop(f, Math.round(18.6 * FPS)), { color: '#9EF0FF' });
          drawBareLeader(fr, ledLPx, [ledLPx[0] - 165, ledLPx[1] + 58], [ledLPx[0] - 265, ledLPx[1] + 58],
            '贴片 LED 背光', snappyPop(f, Math.round(19.6 * FPS)), { color: '#FFE094' });
          drawBareLeader(fr, basePx, [basePx[0] + 85, basePx[1] + 32], [basePx[0] + 185, basePx[1] + 32],
            '遮光底漆 8μm', snappyPop(f, Math.round(22.9 * FPS)), { color: '#C2D0E6' });
          drawBareLeader(fr, topPx, [topPx[0] - 85, topPx[1] - 22], [topPx[0] - 180, topPx[1] - 22],
            '哑光黑面漆 15μm', snappyPop(f, Math.round(25.2 * FPS)), { color: '#FFD884' });
          const uvY = Math.max(uvPx[1] + 18, 215);
          drawBareLeader(fr, uvPx, [uvPx[0] + 62, uvY], [uvPx[0] + 130, uvY],
            'UV 耐磨清漆 12μm', snappyPop(f, Math.round(29.2 * FPS)), { color: '#9BE4FF' });
        }, 0.40, 0.40);

        /* ==================== 第 2 层 (35.0 - 55.0s): 1064nm 选择性激光汽化剥漆特写 ==================== */
        scene(fr, t, 35.0, 55.0, (lt, sk) => {
          fr.sfx(35.80, 'laser_scan', { dur: 7.5 });
          fr.sfx(42.00, 'caliper_ping', { pitch: 'E6' });
          fr.sfx(48.60, 'confirm_chime', { pan: 0.0 });
          if (collecting) return;

          useThree = true;
          // 正交特写放大聚焦 20μm 漆层剥离窗口
          setOrtho(3.35, [0.0, 1.55, 16.0], [0.0, 1.45, 0.0]);

          const scanP = E.io3(seg(lt, 0.8, 8.2));
          const lx = lerp(-0.62, 0.62, scanP);
          const scanning = lt >= 0.8 && lt <= 8.5;
          const revealed = lt >= 4.2;

          PARTS.keycap_pc_cutaway.visible = true;
          PARTS.paint_base_cutaway.visible = revealed;
          PARTS.paint_top_cutaway.visible = revealed;
          PARTS.paint_solid_cutaway.visible = !revealed;
          PARTS.galvo_laser_head.visible = true; PARTS.galvo_laser_head.position.set(lx * 0.45, 0, -0.35);
          PARTS.f_theta_lens.visible = true;     PARTS.f_theta_lens.position.set(lx * 0.45, 0, -0.35);
          PARTS.smd_led_pkg.visible = true;
          PARTS.smd_led_dome.visible = true;

          setLaserBeamCQ(lx * 0.45, 0, 2.68, lx, 0, revealed ? 1.28 : 1.58, scanning);
          laserPointLight.position.set(lx, 1.65, 1.2);
          laserPointLight.intensity = scanning ? 6.0 : 0;
          const glowUp = ss(lt, 13.0, 14.5);
          ledPointLight.position.set(0, 0.45, 0.8);
          ledPointLight.intensity = 2.2 + 5.5 * glowUp;

          renderer.render(threeScene, orthoCam);
          drawLayerHUD(fr, 2, '精准剥漆', '放大示意', sk);

          const hitPx = projectCQ(lx, 0, revealed ? 1.28 : 1.58);
          const winPx = projectCQ(0, 0, 1.32);
          if (scanning) {
            drawLaserPlume(fr, hitPx[0], hitPx[1], t, 1.0, '#FFFFFF', '#FFBE4C');
          }

          // 左上角实时激光物理参数跳数看板
          const pCard = snappyPop(f, Math.round(35.6 * FPS));
          const depthUm = Math.round(lerp(0, 20, ss(lt, 0.9, 6.5)));
          fr.g({ a: pCard.a, at: [298, 175], s: pCard.s }, () => {
            fr.rect(-220, -96, 440, 192, { r: 20, fill: '#140F0A', a: 0.88 });
            fr.rect(-220, -96, 440, 192, { r: 20, color: '#9C7E4D', w: 2.0 });
            fr.text('激光波长', -190, -52, { font: 'sans', size: 32, align: 'l', color: '#D2C2A8' });
            fr.text('1064 nm', 192, -52, { font: 'mono', size: 34, align: 'r', color: '#FFE094' });
            fr.text('剥漆深度', -190, 2,   { font: 'sans', size: 32, align: 'l', color: '#D2C2A8' });
            fr.text(`${depthUm} μm`, 192, 2, { font: 'mono', size: 36, align: 'r', color: '#7CE6B8' });
            fr.text('脉冲宽度', -190, 56,  { font: 'sans', size: 32, align: 'l', color: '#D2C2A8' });
            fr.text('100 ns', 192, 56,  { font: 'mono', size: 34, align: 'r', color: '#84DCFF' });
          });

          // 42.0s 点出“黑漆吸光 >90% 汽化” & “乳白 PC 反射停手”
          if (lt >= 7.0) {
            const pRefl = snappyPop(f, Math.round(42.0 * FPS));
            drawBareLeader(fr, [winPx[0] + 24, winPx[1] + 8], [winPx[0] + 155, winPx[1] - 92], [winPx[0] + 245, winPx[1] - 92],
              '乳白 PC 反射不伤', pRefl, { color: '#8CF0C4', size: 40 });
          }

          // 48.6s 底部暖金光束向上穿透透光窗！
          if (glowUp > 0.02) {
            for (let k = -2; k <= 2; k++) {
              const rx = winPx[0] + k * 28;
              fr.line(rx, winPx[1] + 45, rx + k * 8, winPx[1] - 180 * glowUp, {
                color: '#FFD270', w: 4.5, a: 0.72 * glowUp, add: true
              });
            }
            fr.glow(winPx[0], winPx[1] - 20, 145, '#FFB84A', 0.55 * glowUp);
            const pPill = snappyPop(f, Math.round(48.6 * FPS));
            drawFormulaPill(fr, 1420, 772, '选择性汽化 · 精准剥漆 20 μm', pPill);
          }
        }, 0.40, 0.40);

        /* ==================== 第 3 层 (55.0 - 76.0s): 三工况功率红线同场 3D 剖切对比 ==================== */
        scene(fr, t, 55.0, 76.0, (lt, sk) => {
          fr.sfx(55.50, 'warn_impact', { pan: -0.45 });
          fr.sfx(62.40, 'warn_impact', { pan: 0.45 });
          fr.sfx(69.20, 'confirm_chime', { pan: 0.0 });
          fr.sfx(70.00, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          useThree = true;
          // 宽正交镜头：左(12% 功率过低残膜发灰) · 中(22% 黄金窗口通透锐利) · 右(45% 功率过高烧穿起泡发黄)！
          setOrtho(3.35, [0.0, 0.55, 16.0], [0.0, 0.35, 0.0]);

          const xl = -3.45, xm = 0.0, xr = 3.45;
          SLAB_CLONES.pcLow.visible = true;      SLAB_CLONES.pcLow.position.set(xl, 0, 0);
          SLAB_CLONES.paintLow.visible = true;   SLAB_CLONES.paintLow.position.set(xl, 0, 0);
          PARTS.slab_residual_film.visible = true; PARTS.slab_residual_film.position.set(xl, 0, 0);

          PARTS.slab_pc_ok.visible = true;       PARTS.slab_pc_ok.position.set(xm, 0, 0);
          PARTS.slab_paint_etched.visible = true; PARTS.slab_paint_etched.position.set(xm, 0, 0);

          PARTS.slab_pc_burnt.visible = true;    PARTS.slab_pc_burnt.position.set(xr, 0, 0);
          SLAB_CLONES.paintHigh.visible = true;  SLAB_CLONES.paintHigh.position.set(xr, 0, 0);

          ledPointLight.position.set(0, 0.3, 1.5);
          ledPointLight.intensity = 4.2;
          renderer.render(threeScene, orthoCam);

          drawLayerHUD(fr, 3, '功率红线', '放大示意', sk);

          const pL = projectCQ(xl, 0, 0.92), pM = projectCQ(xm, 0, 0.92), pR = projectCQ(xr, 0, 0.80);

          // 三列顶部大字标题 (42px + 矢量 × / ✓)
          const pH1 = snappyPop(f, Math.round(55.4 * FPS));
          const pH2 = snappyPop(f, Math.round(69.1 * FPS));
          const pH3 = snappyPop(f, Math.round(62.2 * FPS));

          fr.g({ a: pH1.a }, () => {
            fr.text('功率过低 12%', pL[0] - 18, 210, { font: 'serif', size: 42, color: '#C8B8A8', shadow: 0.9 });
            drawCross(fr, pL[0] + 138, 210, 20, '#FF6452', pH1.a);
            fr.glow(pL[0], pL[1] - 18, 80, '#8A8C94', 0.32);
            fr.circle(pL[0], pL[1] - 4, 6.2, { fill: '#FF8470' });
            fr.line(pL[0], pL[1] - 4, pL[0], 635, { color: '#FF8470', w: 2.6, a: 0.9 });
            fr.g({ at: [pL[0], 668], s: pH1.s }, () => {
              fr.text('留残膜 · 暗淡发灰', 0, 0, { font: 'serif', size: 38, color: '#FF8470', shadow: 0.95 });
            });
          });

          fr.g({ a: pH3.a }, () => {
            fr.text('功率过高 45%', pR[0] - 18, 210, { font: 'serif', size: 42, color: '#FF9875', shadow: 0.9 });
            drawCross(fr, pR[0] + 138, 210, 20, '#FF6452', pH3.a);
            fr.glow(pR[0], pR[1] - 10, 95, '#FF8832', 0.44);
            fr.circle(pR[0], pR[1] + 16, 46, { color: '#FF5B49', w: 3.4, a: pH3.a });
            fr.line(pR[0], pR[1] + 62, pR[0], 635, { color: '#FF785E', w: 2.6, a: 0.9 });
            fr.g({ at: [pR[0], 668], s: pH3.s }, () => {
              fr.text('烧进 PC · 发黄起泡', 0, 0, { font: 'serif', size: 38, color: '#FF785E', shadow: 0.95 });
            });
          });

          fr.g({ a: pH2.a }, () => {
            fr.text('黄金窗口 22%', pM[0] - 18, 210, { font: 'serif', size: 42, color: '#FFE296', shadow: 0.9 });
            drawCheck(fr, pM[0] + 138, 210, 22, '#7CE6B8', pH2.a);
            // 中间通透暖金垂直透光柱
            for (let k = -2; k <= 2; k++) {
              fr.line(pM[0] + k * 20, pM[1] + 14, pM[0] + k * 24, pM[1] - 135, {
                color: '#FFDC84', w: 4.0, a: 0.65 * pH2.a, add: true
              });
            }
            fr.glow(pM[0], pM[1] - 32, 125, '#FFC254', 0.58 * pH2.a);
            drawFormulaPill(fr, W * 0.5, 768, '窗口铁律：剥净黑漆 · 基材零碳化', snappyPop(f, Math.round(70.0 * FPS)));
          });
        }, 0.40, 0.40);

        /* ==================== 第 4 层 (76.0 - 95.0s): 全透明 PC 亮斑 vs 乳白扩散 PC 匀光光路模拟 ==================== */
        scene(fr, t, 76.0, 95.0, (lt, sk) => {
          fr.sfx(76.60, 'warn_impact', { pan: -0.45 });
          fr.sfx(84.20, 'confirm_chime', { pan: 0.45 });
          fr.sfx(86.00, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 4, '乳白匀光', '光路剖面示意', sk);

          const lx = 505, rx = 1415, baseY = 660, topY = 395, slabW = 540;
          const pL = snappyPop(f, Math.round(76.5 * FPS));
          const pR = snappyPop(f, Math.round(84.0 * FPS));

          // 顶部双栏大字标题
          fr.g({ a: pL.a }, () => {
            fr.text('全透明 PC（雾度 < 2%）', lx - 16, 170, { font: 'serif', size: 42, color: '#FF8A75', shadow: 0.9 });
            drawCross(fr, lx + 235, 170, 21, '#FF6452', pL.a);
          });
          fr.g({ a: pR.a }, () => {
            fr.text('乳白扩散 PC（雾度 85%）', rx - 16, 170, { font: 'serif', size: 42, color: '#FFE094', shadow: 0.9 });
            drawCheck(fr, rx + 250, 170, 23, '#7CE6B8', pR.a);
          });

          function drawOpticalBox(cx, isMilky, pop) {
            if (pop.a <= 0.01) return;
            fr.g({ a: pop.a }, () => {
              // PC 透明/乳白基板剖面
              fr.rect(cx - slabW * 0.5, topY, slabW, baseY - topY, {
                r: 14, fill: isMilky ? '#2D3C46' : '#111920', color: isMilky ? '#C4DFEE' : '#6A8296', w: 2.2
              });
              // 上方两片黑漆层（中间留出 260px 宽透光符号窗口！）
              fr.rect(cx - slabW * 0.5, topY - 30, 140, 30, { r: 6, fill: '#1C1F26', color: '#E8C882', w: 1.8 });
              fr.rect(cx + slabW * 0.5 - 140, topY - 30, 140, 30, { r: 6, fill: '#1C1F26', color: '#E8C882', w: 1.8 });

              // 底部居中 SMD LED
              fr.rect(cx - 28, baseY + 12, 56, 26, { r: 5, fill: '#D8D0C0' });
              fr.circle(cx, baseY + 10, 14, { fill: '#FFCC66', glow: 14 });
              fr.glow(cx, baseY + 8, 85, '#FFBA48', 0.65);

              if (!isMilky) {
                // 反例：光线直线穿过全透明 PC -> 正中心刺眼热点、两侧发暗！
                for (let k = -2; k <= 2; k++) {
                  const tx = cx + k * 24;
                  fr.line(cx, baseY + 4, tx, topY - 125, { color: '#FFE496', w: 4.5 - Math.abs(k) * 0.6, a: 0.85, add: true });
                }
                fr.glow(cx, topY - 30, 90, '#FFFFFF', 0.88);
                fr.text('亮斑刺眼', cx, topY - 155, { font: 'sansh', size: 38, color: '#FF7C64' });
                fr.text('两侧发暗', cx - 120, topY - 68, { font: 'sans', size: 32, color: '#8C8882' });
                fr.text('两侧发暗', cx + 120, topY - 68, { font: 'sans', size: 32, color: '#8C8882' });
              } else {
                // 正解：内部乳白扩散微粒多次漫反射散射 -> 全窗口每一笔亮度绝对均匀！
                for (let i = 0; i < 32; i++) {
                  const px = cx - slabW * 0.44 + hash(i * 7.1) * slabW * 0.88;
                  const py = topY + 26 + hash(i * 13.7) * (baseY - topY - 52);
                  fr.circle(px, py, 3.2, { fill: '#E8F4FA', a: 0.42 });
                }
                // 内部折线漫反射光路
                const rayEnds = [-115, -60, 0, 60, 115];
                rayEnds.forEach((dx, idx) => {
                  const bx = cx + dx * 0.55, by = lerp(baseY - 35, topY + 55, (idx % 2) * 0.45 + 0.25);
                  fr.poly([[cx, baseY + 4], [bx, by], [cx + dx, topY - 110]], { color: '#FFD884', w: 3.4, a: 0.65, add: true });
                });
                // 柔和均匀的整段暖金辉光条
                for (let gx = -110; gx <= 110; gx += 22) {
                  fr.glow(cx + gx, topY - 22, 68, '#FFC45C', 0.42);
                }
                fr.text('整字柔和均匀', cx, topY - 148, { font: 'sansh', size: 38, color: '#8CF0C4' });
              }
            });
          }

          drawOpticalBox(lx, false, pL);
          drawOpticalBox(rx, true, pR);

          const pCap = snappyPop(f, Math.round(86.0 * FPS));
          drawFormulaPill(fr, W * 0.5, 782, '匀光核心：乳白扩散 PC（雾度 80 ~ 90%）', pCap);
        }, 0.40, 0.40);

        /* ==================== 第 5 层 (95.0 - 116.0s): UV 罩光封口 + 三大透光工艺 4 行对比表 ==================== */
        scene(fr, t, 95.0, 116.0, (lt, sk) => {
          fr.sfx(95.80, 'hinge_slide', {});
          fr.sfx(99.50, 'confirm_chime', { pan: 0.0 });
          fr.sfx(105.40, 'caliper_ping', { pitch: 'E6' });
          for (let r = 0; r < 4; r++) fr.sfx(106.0 + r * 0.35, 'step_chime', { idx: r });
          if (collecting) return;

          drawLayerHUD(fr, 5, lt < 10.0 ? 'UV 封口耐磨' : '工艺对比', '', sk);

          if (lt < 10.0) {
            // 上半拍：3D 剖面展示“激光雕完 -> 顶部落下 UV 耐磨清漆完整封住凹槽与侧壁”！
            useThree = true;
            setOrtho(3.55, [0.0, 1.05, 16.0], [0.0, 0.95, 0.0]);
            const dropP = E.io3(seg(lt, 1.0, 4.4));

            PARTS.keycap_pc_cutaway.visible = true;
            PARTS.paint_base_cutaway.visible = true;
            PARTS.paint_top_cutaway.visible = true;
            PARTS.uv_coat_cutaway.visible = true;
            PARTS.uv_coat_cutaway.position.z = lerp(1.55, 0.0, dropP);
            PARTS.smd_led_pkg.visible = true;
            PARTS.smd_led_dome.visible = true;
            ledPointLight.position.set(0, 0.4, 0.8);
            ledPointLight.intensity = 4.6;
            renderer.render(threeScene, orthoCam);

            const uvPx = projectCQ(1.85, 0, 1.72 + lerp(1.55, 0.0, dropP));
            const winPx = projectCQ(0, 0, 1.55);
            if (lt < 4.5) {
              drawVector(fr, winPx[0], uvPx[1] - 115, winPx[0], uvPx[1] - 25, '罩光 UV 封口', snappyPop(f, Math.round(96.0 * FPS)), { dx: 155, dy: 0, color: '#9BE4FF' });
            } else {
              fr.glow(winPx[0], winPx[1], 130, '#FFCC66', 0.45);
              drawBareLeader(fr, uvPx, [uvPx[0] + 85, uvPx[1] - 85], [uvPx[0] + 185, uvPx[1] - 85],
                '封住漆边 · 防汗防划', snappyPop(f, Math.round(99.5 * FPS)), { color: '#9BE4FF', size: 40 });
              drawFormulaPill(fr, W * 0.5, 768, '标准流程：底漆 → 黑面漆 → 镭雕 → UV 罩光', snappyPop(f, Math.round(100.2 * FPS)));
            }
          } else {
            // 下半拍：4 行大字对比表（丝印 vs 镭雕喷漆 vs 双色注塑，字号 >= 36px！）
            const x0 = 110, x1 = 1810, c1 = 410, c2 = 850, c3 = 1340, y0 = 148, rowH = 136;
            const rows = [
              ['模具成本',   '最低（免改模）',     '中（单色模+喷涂治具）', '极高（双色精密模具）'],
              ['背光均匀度', '不透光 / 易漏边',     '极佳（微米边缘锐利）',   '极佳（立体一体透光）'],
              ['耐磨寿命',   '差（半年易掉字）',    '优秀（10 万次不掉字）',  '终身永不磨损'],
              ['适用场景',   '低价家电 / 标识牌',   '汽车中控 / 键盘 / 旋钮', '百万级旗舰量产键'],
            ];
            const pT = snappyPop(f, Math.round(105.3 * FPS));
            fr.g({ a: pT.a }, () => {
              fr.rect(x0, y0, x1 - x0, 108 + 4 * rowH, { r: 24, fill: '#130E09', a: 0.90 });
              fr.rect(x0, y0, x1 - x0, 108 + 4 * rowH, { r: 24, color: '#BD995A', w: 2.4 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 104, { r: 22, fill: '#261C11', a: 0.88 });
              fr.text('维度', (x0 + c1) * 0.5, y0 + 54, { font: 'serif', size: 42, color: '#E8D5B8' });
              fr.text('普通丝印', (c1 + c2) * 0.5, y0 + 54, { font: 'serif', size: 44, color: '#C8A888' });
              fr.text('镭雕喷漆（主力）', (c2 + c3) * 0.5, y0 + 54, { font: 'serif', size: 44, color: '#FFE094' });
              fr.text('双色注塑', (c3 + x1) * 0.5, y0 + 54, { font: 'serif', size: 44, color: '#8CF0C4' });
              [c1, c2, c3].forEach((cx) => fr.line(cx, y0 + 20, cx, y0 + 108 + 4 * rowH - 20, { color: '#705A38', w: 1.6, a: 0.65 }));
              rows.forEach((r, idx) => {
                const rp = snappyPop(f, Math.round((106.0 + idx * 0.35) * FPS));
                const ry = y0 + 108 + idx * rowH;
                fr.line(x0 + 22, ry, x1 - 22, ry, { color: '#6E5838', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  fr.text(r[0], (x0 + c1) * 0.5, ry + rowH * 0.5, { font: 'serif', size: 38, color: '#F2CA78' });
                  fr.text(r[1], (c1 + c2) * 0.5, ry + rowH * 0.5, { font: 'sansm', size: 34, color: '#D6C9B8' });
                  fr.text(r[2], (c2 + c3) * 0.5, ry + rowH * 0.5, { font: 'sansm', size: 36, color: '#FFF0C2' });
                  fr.text(r[3], (c3 + x1) * 0.5, ry + rowH * 0.5, { font: 'sansm', size: 34, color: '#A8F2D2' });
                });
              });
            });
          }
        }, 0.40, 0.40);

        /* ==================== 第 6 层 (116.0 - 134.0s): 三大结构设计红线（线宽 / 漆桥 / 侧壁防漏光） ==================== */
        scene(fr, t, 116.0, 134.0, (lt, sk) => {
          fr.sfx(116.60, 'warn_impact', { pan: -0.4 });
          fr.sfx(120.20, 'warn_impact', { pan: 0.0 });
          fr.sfx(125.40, 'warn_impact', { pan: 0.4 });
          fr.sfx(128.00, 'confirm_chime', { pan: 0.0 });
          if (collecting) return;

          drawLayerHUD(fr, 6, '设计红线', '放大示意', sk);

          const cards = [
            { title: '线宽红线', bad: '< 0.25mm 烧糊粘连', ok: '最小线宽 ≥ 0.35 mm', trig: 116.6 },
            { title: '漆桥红线', bad: '孤岛间距窄必翘皮', ok: '漆层间距 ≥ 0.45 mm', trig: 120.2 },
            { title: '侧壁防漏光', bad: '侧面漆薄边缘刺眼', ok: '侧壁漆厚 ≥ 15 μm', trig: 125.4 },
          ];
          const cw = 528, gap = 42, sx = (W - (3 * cw + 2 * gap)) * 0.5;

          cards.forEach((c, i) => {
            const pop = snappyPop(f, Math.round(c.trig * FPS));
            if (pop.a <= 0.01) return;
            const bx = sx + i * (cw + gap), by = 185, bh = 560;
            fr.g({ a: pop.a, at: [bx + cw * 0.5, by + bh * 0.5], s: pop.s }, () => {
              fr.rect(-cw * 0.5, -bh * 0.5, cw, bh, { r: 24, fill: '#15100B', a: 0.92 });
              fr.rect(-cw * 0.5, -bh * 0.5, cw, bh, { r: 24, color: '#C89B54', w: 2.2 });
              fr.text(c.title, 0, -210, { font: 'serif', size: 46, color: '#FFE094' });

              // 中部简洁清晰的图形示意图
              if (i === 0) {
                // 线宽对比：细线发红模糊 vs 粗线暖金清晰
                fr.rect(-185, -135, 160, 125, { r: 10, fill: '#1D2027', color: '#5A5046', w: 1.5 });
                fr.line(-145, -72, -65, -72, { color: '#FF6A52', w: 3.0, glow: 14 });
                fr.text('0.2', -105, -38, { font: 'mono', size: 32, color: '#FF8470' });
                fr.rect(25, -135, 160, 125, { r: 10, fill: '#1D2027', color: '#E8C882', w: 1.8 });
                fr.line(60, -72, 150, -72, { color: '#FFE296', w: 9.0, glow: 8 });
                fr.text('0.35', 105, -38, { font: 'mono', size: 32, color: '#8CF0C4' });
              } else if (i === 1) {
                // 字母 "8" 内部孤岛漆桥间距示意（文字留足净空不擦圈！）
                fr.rect(-175, -138, 350, 128, { r: 10, fill: '#1D2027', color: '#E8C882', w: 1.6 });
                fr.circle(-74, -62, 26, { color: '#FFE296', w: 6.5 });
                fr.circle(74, -62, 26, { color: '#FFE296', w: 6.5 });
                fr.line(-38, -62, 38, -62, { color: '#7CE6B8', w: 3.4 });
                fr.text('≥ 0.45 mm', 0, -108, { font: 'mono', size: 30, color: '#7CE6B8' });
              } else {
                // 按键侧壁漏光对比示意
                fr.rect(-165, -125, 330, 105, { r: 12, fill: '#26343E', color: '#1A1D24', w: 10.0 });
                fr.line(-169, -118, -169, -28, { color: '#FF7052', w: 5.0, glow: 14 }); // 左侧漏光警告
                fr.line(169, -118, 169, -28, { color: '#7CE6B8', w: 5.0 });             // 右侧厚漆锁光
                fr.text('漏光', -115, -72, { font: 'sansm', size: 32, color: '#FF8470' });
                fr.text('严密锁光', 85, -72, { font: 'sansm', size: 32, color: '#8CF0C4' });
              }

              drawCross(fr, -196, 62, 20, '#FF6452', pop.a);
              fr.text(c.bad, -155, 62, { font: 'sansm', size: 36, align: 'l', color: '#F5DAD2' });
              fr.line(-cw * 0.42, 125, cw * 0.42, 125, { color: '#6E5838', w: 1.6, a: 0.6 });
              drawCheck(fr, -196, 192, 20, '#7CE6B8', pop.a);
              fr.text(c.ok, -155, 192, { font: 'sansm', size: 38, align: 'l', color: '#9EF5CE' });
            });
          });
        }, 0.40, 0.40);

        /* ==================== 第 7 层 (134.0 - 150.0s): 6 行大白话避坑速查总表 — 截图留着 ==================== */
        scene(fr, t, 134.0, 150.0, (lt, sk) => {
          fr.sfx(134.20, 'chord', { root: 5, gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(134.65 + i * 0.24, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '设计速查表', '', sk);

          const x0 = 140, x1 = 1780, xSplit = 520, y0 = 128, rowH = 98;
          const rows = [
            ['基材选型', '必选乳白扩散 PC（雾度 80~90%），别用全透明'],
            ['漆膜总厚', '遮光底漆 + 黑面漆控制在 18 ~ 25 μm 最好雕'],
            ['功率窗口', '打透黑漆即停；太低发灰，太高烧黄起泡'],
            ['最小线宽', '字符笔画 ≥ 0.35 mm，漆桥间距 ≥ 0.45 mm'],
            ['防漏光',   '按键侧壁漆厚 ≥ 15 μm，锁死边缘杂光'],
            ['耐磨封口', '雕完必罩 10~15 μm UV 清漆，十万次不掉字'],
          ];
          const pBox = snappyPop(f, Math.round(134.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#130E09', a: 0.90 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#C29D5B', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#261C11', a: 0.88 });
            fr.text('工艺项', (x0 + xSplit) * 0.5, y0 + 46, { font: 'serif', size: 42, track: 3, color: '#FFE094' });
            fr.text('记住这个（镭雕喷漆透光符号避坑表）', xSplit + 50, y0 + 46, { font: 'serif', size: 42, track: 2, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#705A38', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((134.65 + idx * 0.24) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#6E5838', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: 'serif', size: 38, color: '#F2CA78' });
                fr.text(v, xSplit + 50, ry + rowH * 0.5, { font: 'sansm', size: 36, align: 'l', color: '#F6F0E4' });
                drawCheck(fr, x1 - 62, ry + rowH * 0.5, 18, '#7CE6B8', rp.a);
              });
            });
          });
        }, 0.40, 0.55);

        /* 1.5x 超采样 WebGL 锐利缩绘到 1920x1080 主画布（BG.gilt 之上、2D HUD 之下） */
        fr.look.under = (!collecting && useThree) ? ((out) => {
          out.imageSmoothingEnabled = true;
          out.imageSmoothingQuality = 'high';
          out.drawImage(renderer.domElement, 0, 0, W, H);
        }) : null;

        /* 底部安全区极淡暗场渐变保护 + 92px 单行衬线字幕 */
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
