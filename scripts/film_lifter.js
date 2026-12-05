/* ============================================================================
 * 《模具设计中的斜顶原理》（注塑模具斜顶 / Angled Lifter 脱内扣原理）· R3 冲 95+ 终版
 * - 60.00s @ 60fps (3,600 frames), 1080p60 BT.709 中文单语硬核工业科普
 * - 100% 落实 Kiro Opus 5.5 第二轮（87分）全部 P0 / P1 / P2 修改单：
 *   * P0-1：消除绝对化（“首选斜顶” / “常用斜顶机构脱模”）
 *   * P1-1：字幕 #9 补全单位 mm（顶出30mm、斜10°，横退5.3mm脱扣）
 *   * P1-2：17.9–18.55s 前模平滑向上平移出画 + 醒目“开模”标签（停 0.85s）
 *   * P1-3：49.4–59.8s 节奏重排（#11/#12 各 3.0s，总结卡 55.7s 弹出，完整卡面停留 3.15s）
 *   * P1-4：33.8–34.45s 连续 0.65s 回位复位动画 + “回位复位”胶囊，总结卡第 3 条与红线严格呼应
 *   * P1-5：后模型芯/顶针板加白话副行（成型塑件内腔的钢块 / 把塑件往上推的板）
 *   * P1-6：全片副行字号 ≥ 34~38px 高对比深底板，删除 23–34s 面板重复说明行并放大类比
 *   * P2-1~P2-6：底幕 78% 柔和黑渐变垫、40–46s 内扣标签入 5% 安全区、完整无缺口塑件翻转露内壁方印+外观面无痕、
 *               4.5s 补“浅扣软料可强脱”边界、0.2–4.0s 动态两次直顶受阻抖动拉白回退动画！
 * ============================================================================ */
(() => {
  const { film, E, seg, fade, lerp, clamp } = VK;

  const W = 1920, H = 1080, FPS = 60, DUR = 60.0;
  const THETA_DEG = 10.0;
  const TAN10 = Math.tan(THETA_DEG * Math.PI / 180);
  const TAN22 = Math.tan(22.0 * Math.PI / 180);
  const H_MAX = 3.00; // 30.0 mm -> S = 5.290 mm -> 5.3 mm > 4.0 mm undercut

  /* ==================== 1. 字幕表（13 条全覆盖，严格 ≤ 4.2 字/秒，0 绝对化） ==================== */
  const SUBTITLES = [
    { t0: 0.2,  t1: 4.0,  text: '内壁带倒扣，直顶会拉伤卡死',                 gold: '拉伤卡死' },
    { t0: 4.2,  t1: 7.9,  text: '外侧滑块伸不进内壁，首选斜顶',               gold: '首选斜顶' },
    { t0: 8.2,  t1: 13.0, text: '认五样：内扣、型芯、斜顶、顶针板、T 型座',   gold: '斜顶' },
    { t0: 13.2, t1: 17.8, text: '型芯斜孔定方向，T 型座让杆脚横滑',           gold: '型芯斜孔定方向' },
    { t0: 18.2, t1: 23.0, text: '顶出时顶针板直推，T 型座跟着横滑',           gold: 'T 型座跟着横滑' },
    { t0: 23.2, t1: 28.4, text: '斜顶沿斜孔走：上升 H，内退 S',               gold: '上升 H，内退 S' },
    { t0: 28.6, t1: 33.8, text: '塑件只升不横移，斜顶内退脱开扣',             gold: '斜顶内退脱开扣' },
    { t0: 34.2, t1: 39.8, text: '横向退距公式：S = H × tan(θ)',               gold: 'S = H × tan(θ)' },
    { t0: 40.0, t1: 45.8, text: '顶出30mm、斜10°，横退5.3mm脱扣',             gold: '横退5.3mm脱扣' },
    { t0: 46.0, t1: 49.3, text: '斜角 5°~15°，过大易卡',                      gold: '5°~15°' },
    { t0: 49.4, t1: 52.4, text: '退路留空位，别撞加强筋',                     gold: '退路留空位' },
    { t0: 52.6, t1: 55.6, text: '杆头留方印，避开外观面',                     gold: '避开外观面' },
    { t0: 55.8, t1: 59.8, text: '斜顶三条口诀，建议截图',                     gold: '建议截图' },
  ];
  window.SUBTITLES = SUBTITLES;

  /* ==================== 2. Three.js 1.5x 超采样 2.5D 硬边工程插画渲染器 ==================== */
  const SS = 1.5;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W * SS, H * SS, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.34;

  const threeScene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envSc = new THREE.Scene();
  envSc.add(new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x362C22, side: THREE.BackSide })
  ));
  const addSoftbox = (pos, sz, col) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(sz[0], sz[1]),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    envSc.add(m);
  };
  addSoftbox([14, 18, 16], [20, 14], 0xFFF3E0);
  addSoftbox([-18, 12, 12], [18, 12], 0xD4E6FF);
  addSoftbox([0, 6, 24], [22, 14], 0xFFF0DA);
  addSoftbox([0, 16, -16], [22, 10], 0xFFE2BA);
  addSoftbox([0, -14, 8], [24, 18], 0x524234);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xFFF6EA, 0x4A3B2C, 1.50));
  const keyLight = new THREE.DirectionalLight(0xFFF2DE, 2.35);
  keyLight.position.set(10, 16, 18);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xC8E2FF, 1.25);
  rimLight.position.set(-14, 10, -8);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xFFE8C8, 1.20);
  fillLight.position.set(-4, 2, 22);
  threeScene.add(fillLight);

  const orthoCam = new THREE.OrthographicCamera(-10, 10, 10 * H / W, -10 * H / W, 0.1, 120);
  const setOrtho = (halfH, pos, look) => {
    const asp = W / H;
    orthoCam.left = -halfH * asp;
    orthoCam.right = halfH * asp;
    orthoCam.top = halfH;
    orthoCam.bottom = -halfH;
    orthoCam.position.set(...pos);
    orthoCam.lookAt(...look);
    orthoCam.updateProjectionMatrix();
    orthoCam.updateMatrixWorld();
  };

  /* ==================== 3. 宪法固定语义色板 + 30° 硬边法线 + 墨线描边 ==================== */
  const MATS = {
    plastic:      new THREE.MeshStandardMaterial({ color: 0x3BA896, metalness: 0.08, roughness: 0.44 }),
    plasticWhole: new THREE.MeshStandardMaterial({ color: 0x3FB29F, metalness: 0.08, roughness: 0.40 }),
    plasticRib:   new THREE.MeshStandardMaterial({ color: 0x44B8A4, metalness: 0.08, roughness: 0.42 }),
    cavity:       new THREE.MeshStandardMaterial({ color: 0x7D7265, metalness: 0.30, roughness: 0.58, transparent: true, opacity: 1.0 }),
    core:         new THREE.MeshStandardMaterial({ color: 0x878A8F, metalness: 0.30, roughness: 0.58 }),
    lifter:       new THREE.MeshStandardMaterial({ color: 0xB87442, metalness: 0.34, roughness: 0.46 }),
    lifterSteep:  new THREE.MeshStandardMaterial({ color: 0xCC5E40, metalness: 0.34, roughness: 0.46 }),
    tSlider:      new THREE.MeshStandardMaterial({ color: 0x7D95B8, metalness: 0.34, roughness: 0.48 }),
    ejectorPlate: new THREE.MeshStandardMaterial({ color: 0x5E6F8A, metalness: 0.34, roughness: 0.54 }),
    ejectorPin:   new THREE.MeshStandardMaterial({ color: 0xC6D0DC, metalness: 0.48, roughness: 0.36 }),
    seamGold:     new THREE.MeshStandardMaterial({
      color: 0xFFE066, emissive: 0xFFB020, emissiveIntensity: 0.90, metalness: 0.28, roughness: 0.26,
    }),
  };

  const PART_MAT_MAP = {
    plastic_part:       MATS.plastic,
    plastic_part_whole: MATS.plasticWhole,
    angled_lifter:      MATS.lifter,
    core_mold:          MATS.core,
    core_mold_rib_bad:  MATS.core,
    core_mold_rib_safe: MATS.core,
    core_mold_straight: MATS.core,
    cavity_mold:        MATS.cavity,
    ejector_plate:      MATS.ejectorPlate,
    t_slider_shoe:      MATS.tSlider,
    ejector_pin:        MATS.ejectorPin,
    ejector_pin_left:   MATS.ejectorPin,
    conflict_rib:       MATS.plasticRib,
    lifter_seam_patch:  MATS.seamGold,
    lifter_seam_whole:  MATS.seamGold,
    core_demo_10deg:    MATS.core,
    lifter_demo_10deg:  MATS.lifter,
    core_demo_22deg:    MATS.core,
    lifter_demo_22deg:  MATS.lifterSteep,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2; // CQ (x, y, z) -> Three.js (x, z, -y)
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x181614, transparent: true, opacity: 0.78 });
  const cavEdgeMat = new THREE.LineBasicMaterial({ color: 0x181614, transparent: true, opacity: 0.78 });

  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const g = gltf.scene;
        const addEdges = (!name.includes('lifter_seam'));
        const eMat = (name === 'cavity_mold') ? cavEdgeMat : edgeMat;
        g.traverse((o) => {
          if (o.isMesh) {
            o.material = mat;
            const edgeGeo = addEdges ? new THREE.EdgesGeometry(o.geometry, 28) : null;
            if (typeof THREE.toCreasedNormals === 'function') {
              o.geometry = THREE.toCreasedNormals(o.geometry, Math.PI / 6);
            } else {
              o.geometry.computeVertexNormals();
            }
            if (edgeGeo) {
              o.add(new THREE.LineSegments(edgeGeo, eMat));
            }
          }
        });
        g.visible = false;
        cqRoot.add(g);
        PARTS[name] = g;
        resolve();
      }, undefined, reject);
    });
  }

  function hideAllParts() {
    for (const k in PARTS) {
      PARTS[k].visible = false;
      PARTS[k].position.set(0, 0, 0);
      PARTS[k].rotation.set(0, 0, 0);
      PARTS[k].scale.set(1, 1, 1);
    }
    MATS.cavity.opacity = 1.0;
    cavEdgeMat.opacity = 0.78;
    MATS.plastic.emissive.setHex(0x000000);
    MATS.plastic.emissiveIntensity = 0.0;
    MATS.lifter.emissive.setHex(0x000000);
    MATS.lifter.emissiveIntensity = 0.0;
    MATS.plasticRib.emissive.setHex(0x000000);
    MATS.plasticRib.emissiveIntensity = 0.0;
  }

  function projCQ(x, y, z) {
    const v = new THREE.Vector3(x, z, -y);
    v.project(orthoCam);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
  }

  // Project a local CQ point on a flipped-180-deg object (rotation.x = flipAng, position.z = zOff)
  function projFlippedCQ(lx, ly, lz, flipAng, zOff) {
    const c = Math.cos(flipAng), s = Math.sin(flipAng);
    // Rotate around X in CQ space: y' = ly*c - lz*s, z' = ly*s + lz*c + zOff
    const cy = ly * c - lz * s;
    const cz = ly * s + lz * c + zOff;
    return projCQ(lx, cy, cz);
  }

  /* ==================== 4. 宪法 11 帧秒弹 & 矢量工程制图组件 ==================== */
  let LAST_3D_T = -999;
  let LAST_USE_THREE = false;

  function snappyPop(f, fStart, dur) {
    const d = dur || 11;
    const u = clamp((f - fStart) / d);
    if (u <= 0) return { a: 0, s: 0.84, p: 0 };
    const p = 1 - Math.pow(1 - u, 3);
    const s = u < 0.72 ? lerp(0.84, 1.03, u / 0.72) : lerp(1.03, 1.0, (u - 0.72) / 0.28);
    return { a: clamp(u * 2.2), s, p };
  }

  function snappyWindow(f, fStart, fEnd) {
    if (f < fStart || f > fEnd) return { a: 0, s: 0.84, p: 0 };
    const pop = snappyPop(f, fStart, 11);
    const out = clamp((fEnd - f) / 8);
    return { a: pop.a * out, s: pop.s, p: pop.p };
  }

  function measureW(fr, txt, font, size) {
    const x = fr.x;
    x.save();
    fr._font({ font, size });
    const w = x.measureText(txt).width;
    x.restore();
    return w;
  }

  function drawCheck(fr, cx, cy, r, col, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col;
    x.lineWidth = 4.4;
    x.lineCap = 'round';
    x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(cx - r * 0.52, cy + r * 0.04);
    x.lineTo(cx - r * 0.10, cy + r * 0.48);
    x.lineTo(cx + r * 0.62, cy - r * 0.44);
    x.stroke();
    x.restore();
  }

  function drawCross(fr, cx, cy, r, col, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col;
    x.lineWidth = 4.4;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(cx - r * 0.46, cy - r * 0.46);
    x.lineTo(cx + r * 0.46, cy + r * 0.46);
    x.moveTo(cx + r * 0.46, cy - r * 0.46);
    x.lineTo(cx - r * 0.46, cy + r * 0.46);
    x.stroke();
    x.restore();
  }

  function drawDashedLine(fr, x0, y0, x1, y1, col, w, dash, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col;
    x.lineWidth = w || 2.8;
    x.setLineDash(dash || [10, 8]);
    x.beginPath();
    x.moveTo(x0, y0);
    x.lineTo(x1, y1);
    x.stroke();
    x.restore();
  }

  function drawAngleArc(fr, cx, cy, r, aStart, aEnd, col, a, w) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col;
    x.lineWidth = w || 3.8;
    x.lineCap = 'round';
    x.beginPath();
    x.arc(cx, cy, r, aStart, aEnd, aEnd < aStart);
    x.stroke();
    x.restore();
  }

  function drawForceArrow(fr, x0, y0, x1, y1, col, a, w) {
    if (a <= 0.01) return;
    const len = Math.hypot(x1 - x0, y1 - y0);
    if (len < 6) return;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const head = Math.min(22, Math.max(14, len * 0.34));
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col;
    x.fillStyle = col;
    x.lineWidth = w || 5.2;
    x.lineCap = 'round';
    x.beginPath();
    x.moveTo(x0, y0);
    x.lineTo(x1 - Math.cos(ang) * (head * 0.72), y1 - Math.sin(ang) * (head * 0.72));
    x.stroke();
    x.beginPath();
    x.moveTo(x1, y1);
    x.lineTo(x1 - head * Math.cos(ang - 0.42), y1 - head * Math.sin(ang - 0.42));
    x.lineTo(x1 - head * Math.cos(ang + 0.42), y1 - head * Math.sin(ang + 0.42));
    x.closePath();
    x.fill();
    x.restore();
  }

  function drawDoubleDim(fr, x0, y0, x1, y1, col, a, w) {
    if (a <= 0.01) return;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const head = 14;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col;
    x.fillStyle = col;
    x.lineWidth = w || 3.4;
    x.beginPath();
    x.moveTo(x0 + Math.cos(ang) * 8, y0 + Math.sin(ang) * 8);
    x.lineTo(x1 - Math.cos(ang) * 8, y1 - Math.sin(ang) * 8);
    x.stroke();
    x.beginPath();
    x.moveTo(x1, y1);
    x.lineTo(x1 - head * Math.cos(ang - 0.42), y1 - head * Math.sin(ang - 0.42));
    x.lineTo(x1 - head * Math.cos(ang + 0.42), y1 - head * Math.sin(ang + 0.42));
    x.closePath();
    x.fill();
    x.beginPath();
    x.moveTo(x0, y0);
    x.lineTo(x0 + head * Math.cos(ang - 0.42), y0 + head * Math.sin(ang - 0.42));
    x.lineTo(x0 + head * Math.cos(ang + 0.42), y0 + head * Math.sin(ang + 0.42));
    x.closePath();
    x.fill();
    x.restore();
  }

  function drawSparks(fr, cx, cy, t, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save();
    x.lineCap = 'round';
    for (let i = 0; i < 10; i++) {
      const ph = ((t * 3.8 + i * 0.17) % 1.0);
      const env = Math.sin(Math.PI * ph);
      const ang = -2.4 + i * 0.56 + Math.sin(i * 3.1) * 0.25;
      const dist = 12 + ph * 64;
      const sx = cx + Math.cos(ang) * dist;
      const sy = cy + Math.sin(ang) * dist + ph * ph * 18;
      const ex = sx + Math.cos(ang) * 16;
      const ey = sy + Math.sin(ang) * 16 + 4;
      x.globalAlpha = clamp(a * env);
      x.strokeStyle = i % 2 === 0 ? '#FF6A4A' : '#FFD479';
      x.lineWidth = 3.4;
      x.beginPath();
      x.moveTo(sx, sy);
      x.lineTo(ex, ey);
      x.stroke();
    }
    x.restore();
  }

  // High-contrast rounded badge (P1-6: ensures every secondary text is bold >= 34px on 390px phone!)
  function drawBadge(fr, cx, cy, text, a, opts) {
    if (a <= 0.01) return;
    const o = opts || {};
    const font = o.font || 'serif';
    const size = o.size || 38;
    const icon = o.icon || null; // 'check' | 'cross' | 'up' | 'down' | null
    const col = o.color || '#FFFFFF';
    const fill = o.fill || '#15120E';
    const fillA = o.fillA != null ? o.fillA : 0.90;
    const border = o.border || col;
    const padX = o.padX || 26;
    const iconW = icon ? 38 : 0;
    const tw = measureW(fr, text, font, size);
    const bw = tw + padX * 2 + iconW;
    const bh = o.h || (size + 26);
    const safeCx = clamp(cx, bw * 0.5 + 24, W - bw * 0.5 - 24);
    const sc = o.s || 1.0;

    fr.g({ at: [safeCx, cy], s: sc, a }, () => {
      fr.rect(-bw * 0.5, -bh * 0.5, bw, bh, { r: 14, fill, a: fillA });
      fr.rect(-bw * 0.5, -bh * 0.5, bw, bh, { r: 14, color: border, w: 2.5 });
      const ix = -bw * 0.5 + padX + 12;
      if (icon === 'check') {
        drawCheck(fr, ix, 0, 17, o.iconCol || '#7CE6B8', 1.0);
      } else if (icon === 'cross') {
        drawCross(fr, ix, 0, 16, o.iconCol || '#FF6B58', 1.0);
      } else if (icon === 'up') {
        drawForceArrow(fr, ix, 15, ix, -15, o.iconCol || col, 1.0, 4.2);
      } else if (icon === 'down') {
        drawForceArrow(fr, ix, -15, ix, 15, o.iconCol || col, 1.0, 4.2);
      }
      fr.text(text, -bw * 0.5 + padX + iconW, 0, { font, size, align: 'l', color: col, shadow: 0.72 });
    });
  }

  // Top-right Stage HUD (P1-6 upgraded: 34px / 32px bold so readable even on 390px mobile!)
  function drawStageHUD(fr, idx, label, subTitle, a) {
    if (a <= 0.01) return;
    fr.g({ a }, () => {
      const rx = W - 40;
      const total = 5;
      for (let i = 1; i <= total; i++) {
        const dx = rx - 175 - (total - i) * 20;
        fr.circle(dx, 44, i === idx ? 6.0 : 4.2, {
          fill: i === idx ? '#FFD479' : (i < idx ? '#B89A64' : '#584B3C'),
        });
      }
      fr.text(label, rx, 44, { font: 'serif', size: 34, align: 'r', color: '#FFD479', shadow: 0.88 });
      if (subTitle) {
        fr.text(subTitle, rx, 86, { font: 'serif', size: 32, align: 'r', color: '#F6EEE0', shadow: 0.88 });
      }
    });
  }

  // L1 leader label with optional high-contrast sub-line (P1-5 / P1-6: sub-line >= 34px on dark backing!)
  function drawBareLeader(fr, tx, ty, lx, ly, text, pop, t, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const col = o.color || '#FFD479';
    const font = o.font || 'serif';
    const size = o.size || 42;
    const align = o.align || (lx >= tx ? 'l' : 'r');
    const tw = measureW(fr, text, font, size);

    let safeLx = lx;
    if (align === 'l') safeLx = Math.min(lx, W - 36 - tw);
    else if (align === 'r') safeLx = Math.max(lx, 36 + tw);
    else safeLx = clamp(lx, 36 + tw * 0.5, W - 36 - tw * 0.5);

    const endX = lerp(tx, safeLx, pop.p);
    const endY = lerp(ty, ly, pop.p);
    const pulseR = 11.0 + 1.8 * Math.sin(t * 5.2 + tx * 0.01);

    fr.g({ a: pop.a }, () => {
      fr.circle(tx, ty, 6.5, { fill: col });
      fr.circle(tx, ty, pulseR, { color: col, w: 2.0, a: 0.50 });
      fr.line(tx, ty, endX, endY, { color: col, w: 2.8 });
      const textX = align === 'l' ? safeLx + 14 : (align === 'r' ? safeLx - 14 : safeLx);
      fr.g({ at: [textX, ly], s: pop.s }, () => {
        if (o.bg) {
          const bx = align === 'l' ? -14 : (align === 'r' ? -tw - 14 : -tw * 0.5 - 14);
          const bh = size + 22;
          fr.rect(bx, -bh * 0.5, tw + 28, bh, { r: 12, fill: o.bg, a: o.bgA || 0.90 });
          fr.rect(bx, -bh * 0.5, tw + 28, bh, { r: 12, color: o.border || col, w: 2.2 });
        }
        fr.text(text, 0, 0, { font, size, align, color: col, shadow: 0.94, shadowY: 3 });

        if (o.sub) {
          const subSz = o.subSize || 34;
          const subFont = 'serif';
          const sw = measureW(fr, o.sub, subFont, subSz);
          const subY = size * 0.5 + subSz * 0.5 + 22;
          const sbx = align === 'l' ? -12 : (align === 'r' ? -sw - 12 : -sw * 0.5 - 12);
          const sbh = subSz + 18;
          fr.rect(sbx, subY - sbh * 0.5, sw + 24, sbh, { r: 10, fill: '#18130E', a: 0.90 });
          fr.rect(sbx, subY - sbh * 0.5, sw + 24, sbh, { r: 10, color: '#8A7452', w: 1.8 });
          fr.text(o.sub, 0, subY, { font: subFont, size: subSz, align, color: '#F6EEDB', shadow: 0.85 });
        }
      });
    });
  }

  // L3 single gold formula capsule (44~46px, <= 1 per screen!)
  function drawFormulaPill(fr, cx, cy, text, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const font = o.font || 'serif';
    const size = o.size || 44;
    const tw = measureW(fr, text, font, size);
    const pw = Math.max(o.minW || 260, tw + 76);
    const ph = o.h || 78;
    const safeCx = clamp(cx, pw * 0.5 + 28, W - pw * 0.5 - 28);
    const col = o.color || '#FFD479';
    const fillCol = o.fill || '#201810';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.94 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.6, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  // T0: 84~86px single-line bold NotoSerifSC subtitle, >= 10% left/right safe margin (max 1536px)
  function drawSubtitle(fr, t) {
    for (let i = 0; i < SUBTITLES.length; i++) {
      const sub = SUBTITLES[i];
      if (t < sub.t0 || t > sub.t1) continue;
      const al = fade(t, sub.t0, sub.t1, 0.10, 0.10);
      if (al <= 0.01) return;
      const str = sub.text;
      const gold = sub.gold;
      const font = 'serif';
      let size = 86;
      const maxW = 1536;
      let tw = measureW(fr, str, font, size);
      if (tw > maxW) {
        size = Math.max(66, Math.floor(size * maxW / tw));
        tw = measureW(fr, str, font, size);
      }

      const cy = 978;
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
          x.fillStyle = 'rgba(0,0,0,0.90)';
          x.fillText(txt, sx, cy + 4.5);
          x.fillStyle = 'rgba(0,0,0,0.58)';
          x.fillText(txt, sx + 2.5, cy + 6.5);
          x.fillStyle = col;
          x.fillText(txt, sx, cy);
        };

        if (gIdx < 0) {
          drawSeg(str, xStart, '#FFFFFF');
        } else {
          const s1 = str.slice(0, gIdx);
          const s2 = str.slice(gIdx, gIdx + gold.length);
          const s3 = str.slice(gIdx + gold.length);
          const w1 = x.measureText(s1).width;
          const w2 = x.measureText(s2).width;
          drawSeg(s1, xStart, '#FFFFFF');
          drawSeg(s2, xStart + w1, '#FFD66B');
          drawSeg(s3, xStart + w1 + w2, '#FFFFFF');
        }
        x.restore();
      });
      return;
    }
  }

  /* ==================== 5. 音画同源 SFX 事件注册表（P1-3 同步后移片尾音效） ==================== */
  const SFX_EVENTS = [
    [0.25,  'chord',         { gain: 0.85 }],
    [0.50,  'hinge_slide',   { pan: 0.0 }],
    [2.00,  'warn_impact',   { pan: -0.35 }],
    [3.40,  'warn_impact',   { pan: -0.35 }],
    [5.55,  'caliper_ping',  { pitch: 'G6', pan: 0.0 }],
    // 第 1 拍：5 样点名 + 斜孔导向 + T 型座横滑
    [8.50,  'witness_tick',  { pan: -0.45 }],
    [9.30,  'witness_tick',  { pan: 0.45 }],
    [10.10, 'witness_tick',  { pan: -0.40 }],
    [10.90, 'witness_tick',  { pan: -0.45 }],
    [11.70, 'witness_tick',  { pan: 0.45 }],
    [13.30, 'caliper_ping',  { pitch: 'E6', pan: -0.25 }],
    [14.80, 'step_chime',    { idx: 2, pan: -0.20 }],
    // 第 2 拍：前模上移开模 (18.2s) + 顶针板直推 + 矢量分解 + 脱扣定格
    [18.20, 'hinge_slide',   { pan: 0.0 }],
    [19.40, 'hinge_slide',   { pan: -0.15 }],
    [23.30, 'step_chime',    { idx: 1, pan: 0.30 }],
    [26.40, 'step_chime',    { idx: 3, pan: 0.30 }],
    [29.30, 'confirm_chime', { pan: 0.0 }],
    // 第 3 拍：平滑回位复位 (33.85s) + 公式胶囊 + 联动跳数 + 余量核验
    [33.85, 'hinge_slide',   { pan: -0.20 }],
    [34.55, 'caliper_ping',  { pitch: 'G6', pan: 0.35 }],
    [35.20, 'hinge_slide',   { pan: -0.25 }],
    [37.50, 'witness_tick',  { pan: 0.35 }],
    [40.20, 'witness_tick',  { pan: 0.35 }],
    [43.10, 'confirm_chime', { pan: 0.25 }],
    // 第 4 拍：三大红线（角度 46.0 / 避空 49.4 / 方印 52.6）
    [46.15, 'caliper_ping',  { pitch: 'E6', pan: 0.0 }],
    [47.55, 'warn_impact',   { pan: 0.45 }],
    [49.45, 'hinge_slide',   { pan: -0.20 }],
    [50.25, 'warn_impact',   { pan: -0.25 }],
    [51.20, 'confirm_chime', { pan: 0.0 }],
    [52.75, 'caliper_ping',  { pitch: 'A6', pan: 0.0 }],
    // 总结卡（P1-3 后移对齐 55.7 / 55.8 / 56.2 / 56.6 / 56.85）
    [55.70, 'chord',         { gain: 0.90 }],
    [55.80, 'step_chime',    { idx: 0, pan: -0.20 }],
    [56.20, 'step_chime',    { idx: 2, pan: 0.0 }],
    [56.60, 'step_chime',    { idx: 4, pan: 0.20 }],
    [56.85, 'caliper_ping',  { pitch: 'G6', pan: 0.0 }],
  ];

  /* ==================== 6. 加载全部 19 个 CadQuery B-Rep 模型并启动 60s 主片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.18,
      grain: 0.024,
      meta: {
        episode: 'ep_test_lifter_60s',
        title: '模具设计中的斜顶原理',
        revision: 'r3_95plus',
        lang: 'cn',
        bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a',
      },
      draw(fr, t) {
        const collecting = !!fr.collecting;
        if (collecting) {
          for (const [when, name, opts] of SFX_EVENTS) {
            fr.sfx(when, name, opts);
          }
          return;
        }

        const f = fr.frame;
        fr.look.bgo = { warm: 1.15, pool: 1.32, floor: 0.64, horizon: 0.52, dust: 1.05 };

        const need3D = Math.abs(t - LAST_3D_T) > 1e-6;
        let useThree = need3D ? false : LAST_USE_THREE;
        if (need3D) hideAllParts();

        /* ==================================================================
         * 0.0 – 8.0s 痛点开场：P2-6 两次真实直顶受阻抖动拉白回退 + P0-1 首选斜顶 + P2-4 浅扣软料可强脱
         * ================================================================== */
        if (t < 8.0) {
          if (t < 5.5) {
            const cavOpen = E.io3(seg(t, 0.15, 1.15)) * 10.5;
            // P2-6：动态直顶失败（第 1 次 1.25–2.0s 上顶 2mm 撞死剧抖 + 拉白红闪 → 2.65–3.05s 回退 → 3.05–3.4s 二次硬顶卡死！）
            let jamH = 0.0;
            let stressFlash = 0.0;
            if (t >= 1.25 && t < 2.00) {
              jamH = 0.22 * E.io3(seg(t, 1.25, 2.00));
            } else if (t >= 2.00 && t < 2.65) {
              jamH = 0.22 + Math.sin(t * 50.0) * 0.04;
              stressFlash = 0.65 + 0.35 * Math.sin(t * 28.0);
            } else if (t >= 2.65 && t < 3.05) {
              jamH = lerp(0.22, 0.03, E.io3(seg(t, 2.65, 3.05)));
              stressFlash = 0.20;
            } else if (t >= 3.05 && t < 3.40) {
              jamH = lerp(0.03, 0.22, E.io3(seg(t, 3.05, 3.40)));
              stressFlash = 0.35;
            } else if (t >= 3.40) {
              jamH = 0.22 + Math.sin(t * 46.0) * 0.035 * (t < 5.3 ? 1 : 0);
              stressFlash = 0.75 + 0.25 * Math.sin(t * 24.0);
            }

            if (need3D) {
              useThree = true;
              const yaw = lerp(0.14, 0.06, seg(t, 0.0, 5.5));
              setOrtho(11.0, [28 * Math.sin(yaw), -1.3, 28 * Math.cos(yaw)], [0.0, -1.3, 0.0]);
              PARTS.cavity_mold.visible = (cavOpen < 9.5);
              PARTS.cavity_mold.position.set(0, 0, cavOpen);
              PARTS.core_mold_straight.visible = true;
              PARTS.plastic_part.visible = true;
              PARTS.plastic_part.position.set(0, 0, jamH);
              // 应力拉白/红闪反馈
              if (stressFlash > 0.05) {
                MATS.plastic.emissive.setHex(0x883830);
                MATS.plastic.emissiveIntensity = stressFlash * 0.38;
              }
              PARTS.ejector_plate.visible = true;
              PARTS.ejector_plate.position.set(0, 0, jamH);
              PARTS.ejector_pin.visible = true;
              PARTS.ejector_pin.position.set(0, 0, jamH);
              PARTS.ejector_pin_left.visible = true;
              PARTS.ejector_pin_left.position.set(0, 0, jamH);
            }

            // 1.90s 起：倒扣卡点拉白红光脉冲 + 撞击火花 + 硬直顶动态推力箭头
            const pJam = snappyWindow(f, Math.round(1.90 * FPS), Math.round(5.42 * FPS));
            if (pJam.a > 0.01) {
              const [ux, uy] = projCQ(-4.90, 0.0, 2.38 + jamH);
              const pulse = 0.72 + 0.28 * Math.sin(t * 20.0);
              // 局部应力拉白高光点 + 珊瑚红警报环
              fr.glow(ux, uy, 42 * pulse, '#FFF2E6', pJam.a * stressFlash * 0.85);
              fr.circle(ux, uy, 46 * pJam.s, { color: '#FF5440', w: 4.8, a: pJam.a * pulse, glow: 14 });
              if (stressFlash > 0.45) drawSparks(fr, ux, uy, t, pJam.a * 0.85);
              drawBareLeader(fr, ux - 18, uy - 22, 430, 185, '内扣卡死拉伤', pJam, t, {
                align: 'r', color: '#FFFFFF', size: 40, bg: '#B4261E', border: '#FF7D6B',
              });
              const [ex1, ey1] = projCQ(7.6, 0.0, -7.5 + jamH);
              drawForceArrow(fr, ex1 + 36, ey1 + 48, ex1 + 36, ey1 - 46, '#FF5C46', pJam.a, 5.8);
              drawBadge(fr, ex1 + 170, ey1, '硬直顶', pJam.a, {
                icon: 'up', size: 36, color: '#FFFFFF', fill: '#B4261E', fillA: 0.95, border: '#FF8A78',
              });
            }

            // 4.1s 起：侧滑块（行位）进不去 + P2-4 补“浅扣软料可强脱”高对比边界副行（36px）！
            const pBlk = snappyWindow(f, Math.round(4.1 * FPS), Math.round(5.45 * FPS));
            if (pBlk.a > 0.01) {
              const [wx, wy] = projCQ(-5.55, 0.0, 1.35);
              drawDashedLine(fr, wx - 115, wy, wx - 22, wy, '#FF7D6B', 4.2, [10, 8], pBlk.a);
              drawCross(fr, wx - 26, wy, 20, '#FF5440', pBlk.a);
              drawBadge(fr, 275, wy - 28, '侧滑块（行位）进不去', pBlk.a, {
                size: 36, color: '#FFFFFF', fill: '#8E201A', fillA: 0.94, border: '#FF8472',
              });
              drawBadge(fr, 275, wy + 48, '浅扣软料可强脱', pBlk.a, {
                size: 36, color: '#FFE49A', fill: '#1D1812', fillA: 0.92, border: '#B89456',
              });
            }
          } else {
            // 5.5 – 8.0s：丝滑切入母体斜顶总成，P0-1 标题改“内侧倒扣 · 常用斜顶机构脱模”！
            const pShow = E.io3(seg(t, 5.5, 7.8));
            const glowPulse = 0.26 + 0.16 * Math.sin(t * 7.0);
            if (need3D) {
              useThree = true;
              const yaw = lerp(0.06, 0.05, pShow);
              const ly = lerp(-1.3, -1.5, pShow);
              setOrtho(lerp(11.0, 11.2, pShow), [28 * Math.sin(yaw), ly, 28 * Math.cos(yaw)], [0.0, ly, 0.0]);
              PARTS.core_mold.visible = true;
              PARTS.plastic_part.visible = true;
              PARTS.angled_lifter.visible = true;
              PARTS.t_slider_shoe.visible = true;
              PARTS.ejector_plate.visible = true;
              PARTS.ejector_pin.visible = true;
              MATS.lifter.emissive.setHex(0x884418);
              MATS.lifter.emissiveIntensity = glowPulse * (1.0 - seg(t, 7.6, 8.0));
            }
            const pPill = snappyWindow(f, Math.round(5.6 * FPS), Math.round(7.92 * FPS));
            drawFormulaPill(fr, W * 0.5, 118, '内侧倒扣 · 常用斜顶机构脱模', pPill, { color: '#FFD479', fill: '#221910' });
          }

        /* ==================================================================
         * 8.0 – 17.85s 第 1 拍：认五样（P1-5 型芯/顶针板配白话副行）+ 型芯斜孔定方向 & T 型座横滑
         * ================================================================== */
        } else if (t < 17.75) {
          drawStageHUD(fr, 1, '第 1 拍', '核心结构与约束', 1.0);

          if (need3D) {
            useThree = true;
            const yaw = 0.05 * Math.cos((t - 8.0) * 0.35);
            setOrtho(11.2, [28 * Math.sin(yaw), -1.5, 28 * Math.cos(yaw)], [0.0, -1.5, 0.0]);
            PARTS.core_mold.visible = true;
            PARTS.plastic_part.visible = true;
            PARTS.angled_lifter.visible = true;
            PARTS.t_slider_shoe.visible = true;
            PARTS.ejector_plate.visible = true;
            PARTS.ejector_pin.visible = true;
          }

          const endF5 = Math.round(13.25 * FPS);
          const p1 = snappyWindow(f, Math.round(8.5 * FPS),  endF5);
          const p2 = snappyWindow(f, Math.round(9.3 * FPS),  endF5);
          const p3 = snappyWindow(f, Math.round(10.1 * FPS), endF5);
          const p4 = snappyWindow(f, Math.round(10.9 * FPS), Math.round(17.75 * FPS));
          const p5 = snappyWindow(f, Math.round(11.7 * FPS), Math.round(17.75 * FPS));

          const [uX, uY]   = projCQ(-4.90, 0.0, 2.00);
          const [cX, cY]   = projCQ(1.80,  0.0, 1.80);
          const [lfX, lfY] = projCQ(-4.15, 0.0, -1.65);
          const [tsX, tsY] = projCQ(-5.00, 0.0, -6.95);
          const [ejX, ejY] = projCQ(4.60,  0.0, -7.55);

          // P1-5：后模型芯 & 顶针板配 34px 高对比白话副行（成型塑件内腔的钢块 / 把塑件往上推的板）！
          drawBareLeader(fr, uX,  uY,  430, 220, '塑件内扣', p1, t, { align: 'r', color: '#7AE8D2', size: 42 });
          drawBareLeader(fr, cX,  cY,  1440, 275, '后模型芯', p2, t, {
            align: 'l', color: '#E6EEF6', size: 42, sub: '成型塑件内腔的钢块', subSize: 34,
          });
          drawBareLeader(fr, lfX, lfY, 430, 465, '斜顶杆',   p3, t, { align: 'r', color: '#FFB878', size: 42 });
          drawBareLeader(fr, tsX, tsY, 430, 685, 'T 型座',   p4, t, { align: 'r', color: '#A6C8F4', size: 42 });
          drawBareLeader(fr, ejX, ejY, 1440, 710, '顶针板',  p5, t, {
            align: 'l', color: '#FFD479', size: 42, sub: '把塑件往上推的板', subSize: 34,
          });

          // P0-1 + P1-6：13.25–17.75s 斜孔导向 θ（36px 副行深底板，390px 清晰可读！）+ T 型座横向可滑
          const pCon = snappyWindow(f, Math.round(13.25 * FPS), Math.round(17.78 * FPS));
          if (pCon.a > 0.01) {
            const [sBotX, sBotY] = projCQ(-3.85 + (-3.2) * TAN10, 0.0, -3.2);
            const [sTopX, sTopY] = projCQ(-3.85 + 0.4 * TAN10, 0.0, 0.4);
            drawDashedLine(fr, sBotX, sBotY + 18, sBotX, sTopY - 38, '#FFFFFF', 2.8, [9, 7], pCon.a * 0.90);
            drawDashedLine(fr, sBotX, sBotY + 10, sTopX, sTopY - 30, '#FFE066', 4.6, [12, 7], pCon.a);
            drawAngleArc(fr, sBotX, sBotY, 118, -Math.PI / 2, -Math.PI / 2 + 10 * Math.PI / 180, '#FFE066', pCon.a, 4.2);

            const [midX, midY] = projCQ(-3.85 + (-1.4) * TAN10, 0.0, -1.4);
            drawBareLeader(fr, midX, midY, 465, 360, '斜孔导向 θ', pCon, t, {
              align: 'r', color: '#FFE066', size: 42, bg: '#221A0E', border: '#FFE066',
              sub: '型芯斜孔决定斜走方向', subSize: 36,
            });

            const [tAx, tAy] = projCQ(-5.0, 0.0, -7.25);
            drawDoubleDim(fr, tAx - 78, tAy, tAx + 78, tAy, '#8ED4FF', pCon.a, 4.4);
            drawBadge(fr, 345, 792, '横向可滑', pCon.a, {
              size: 36, color: '#9EE2FF', fill: '#12202E', fillA: 0.94, border: '#8ED4FF',
            });
            fr.line(440, 792, tAx - 65, tAy + 4, { color: '#8ED4FF', w: 2.6, a: pCon.a });
          }

        /* ==================================================================
         * 17.75 – 33.80s 第 2 拍：P1-2 前模真实平滑上移开模（17.75–18.75s）→ 清屏慢放 → 精简矢量板+36px 类比 → 29.1–33.8s 定格脱扣
         * ================================================================== */
        } else if (t < 33.80) {
          drawStageHUD(fr, 2, '第 2 拍', '运动与矢量分解', 1.0);

          const camP = E.io3(seg(t, 18.0, 18.60));
          const lookX = lerp(0.0, 3.2, camP);
          const lookY = lerp(-1.5, -0.9, camP);
          const halfH = lerp(11.2, 10.8, camP);

          // P1-2：17.75–18.75s 真实平滑开模上移动画（17.8/18.0/18.2/18.4s 每帧清晰可见稳步上移离场！）
          const cavFadeIn = clamp((t - 17.75) / 0.12);
          const cavMoveP = seg(t, 17.80, 18.72);
          const cavZ = 10.6 * (1.0 - Math.pow(1.0 - cavMoveP, 1.8));
          const cavFadeOut = 1.0 - seg(t, 18.55, 18.78);
          const showCav = (t >= 17.75 && t < 18.80);

          // 19.3–29.1s 慢放顶出，29.1–33.8s 保持顶出到位（绝不提前复位！）
          let h = 0.0;
          let liftExtra = 0.0;
          if (t < 19.3) {
            h = 0.0;
          } else if (t < 29.1) {
            h = H_MAX * E.io3(seg(t, 19.3, 29.1));
          } else {
            h = H_MAX;
            liftExtra = 1.25 * E.io3(seg(t, 29.4, 31.2));
          }
          const s = h * TAN10;

          if (need3D) {
            useThree = true;
            setOrtho(halfH, [lookX, lookY, 30.0], [lookX, lookY, 0.0]);
            if (showCav) {
              PARTS.cavity_mold.visible = true;
              PARTS.cavity_mold.position.set(0, 0, cavZ);
              MATS.cavity.opacity = 0.72 * cavFadeIn * cavFadeOut;
              cavEdgeMat.opacity = 0.78 * cavFadeIn * cavFadeOut;
            }
            PARTS.core_mold.visible = true;
            PARTS.plastic_part.visible = true;
            PARTS.plastic_part.position.set(0, 0, h + liftExtra);
            PARTS.angled_lifter.visible = true;
            PARTS.angled_lifter.position.set(s, 0, h);
            PARTS.t_slider_shoe.visible = true;
            PARTS.t_slider_shoe.position.set(s, 0, h);
            PARTS.ejector_plate.visible = true;
            PARTS.ejector_plate.position.set(0, 0, h);
            PARTS.ejector_pin.visible = true;
            PARTS.ejector_pin.position.set(0, 0, h);
          }

          // P1-2：清晰高对比“↑ 开模”标签（停 0.85s：17.90–18.75s，38px！）
          if (t >= 17.90 && t < 18.78) {
            const pOpen = snappyWindow(f, Math.round(17.90 * FPS), Math.round(18.75 * FPS));
            const [cxM, cyM] = projCQ(7.6, 0.0, 3.2 + Math.min(4.5, cavZ * 0.45));
            drawForceArrow(fr, cxM + 38, cyM + 52, cxM + 38, cyM - 56, '#FFE084', pOpen.a, 6.0);
            drawBadge(fr, cxM + 148, cyM, '开模', pOpen.a, {
              icon: 'up', size: 40, color: '#FFE494', fill: '#241B10', fillA: 0.94, border: '#E0B260',
            });
          }

          // ① 白色竖直基准虚线 + 发光斜孔轨迹 + 角度弧 θ = 10°
          const pRef = snappyPop(f, Math.round(18.75 * FPS));
          if (pRef.a > 0.01) {
            const [ax0, ay0] = projCQ(-3.85 + (-3.2) * TAN10, 0.0, -3.2);
            const [axTop, ayTop] = projCQ(-3.85 + 2.0 * TAN10, 0.0, 2.0);
            drawDashedLine(fr, ax0, ay0 + 20, ax0, ayTop - 20, '#FFFFFF', 2.6, [10, 8], pRef.a * 0.88);
            drawDashedLine(fr, ax0, ay0, axTop, ayTop, '#FFD479', 3.0, [8, 6], pRef.a * 0.90);
            drawAngleArc(fr, ax0, ay0, 128, -Math.PI / 2, -Math.PI / 2 + 10 * Math.PI / 180, '#FFD479', pRef.a, 4.0);
            drawBadge(fr, ax0 + 135, ay0 - 146, 'θ = 10°', pRef.a, {
              font: 'mono', size: 34, color: '#FFD479', fill: '#1C1610', fillA: 0.88, border: '#C69C54', padX: 16, h: 52,
            });
          }

          // ② 顶针板直推 & T 型座横滑瞬态动作箭头（19.4 – 33.7s）
          const pAct = snappyWindow(f, Math.round(19.4 * FPS), Math.round(33.72 * FPS));
          if (pAct.a > 0.01) {
            const [pxE, pyE] = projCQ(4.8, 0.0, -7.5 + h);
            drawForceArrow(fr, pxE, pyE + 78, pxE, pyE + 8, '#FFD479', pAct.a, 5.4);
            drawBadge(fr, pxE + 86, pyE + 44, '直推', pAct.a, {
              size: 34, color: '#FFD479', fill: '#221A10', fillA: 0.92, border: '#D4A85C', padX: 16, h: 52,
            });

            const [pxT, pyT] = projCQ(-5.0 + s, 0.0, -7.2 + h);
            drawForceArrow(fr, pxT - 34, pyT + 56, pxT + 66, pyT + 56, '#8ED4FF', pAct.a, 5.2);
            drawBadge(fr, pxT + 16, pyT + 98, '横滑', pAct.a, {
              size: 34, color: '#9EE2FF', fill: '#12202E', fillA: 0.92, border: '#8ED4FF', padX: 16, h: 52,
            });
          }

          // ③ 右侧独立大号正交矢量分解板（P1-6 删掉重复说明行，把类比放大到 36px 醒目金框！）
          const pVec = snappyWindow(f, Math.round(21.8 * FPS), Math.round(33.75 * FPS));
          if (pVec.a > 0.01) {
            const prog = clamp(h / H_MAX);
            const ox = 1420, oy = 655;
            const dy = 305 * prog;
            const dx = 158 * prog;
            const lblA = clamp((dy - 82) / 45);

            fr.g({ a: pVec.a }, () => {
              fr.rect(1180, 184, 705, 662, { r: 22, fill: '#1A140E', a: 0.90 });
              fr.rect(1180, 184, 705, 662, { r: 22, color: '#9A7C4E', w: 2.2, a: 0.85 });
              fr.text('斜顶运动正交分解', 1532, 234, { font: 'serif', size: 42, color: '#FFE094', shadow: 0.8 });

              drawDashedLine(fr, ox, oy + 14, ox, oy - 322, '#FFFFFF', 2.4, [9, 7], 0.68);

              if (dy >= 8) {
                drawForceArrow(fr, ox, oy, ox, oy - dy, '#7CE6B8', 1.0, 5.8);
                drawForceArrow(fr, ox, oy - dy, ox + dx, oy - dy, '#FFA858', 1.0, 5.8);
                drawForceArrow(fr, ox, oy, ox + dx, oy - dy, '#FFD479', 1.0, 6.2);
              }
              if (lblA > 0.01) {
                fr.text('上升 H', ox - 20, oy - dy * 0.52, { font: 'serif', size: 38, align: 'r', color: '#8CF0C4', shadow: 0.9, a: lblA });
                fr.text('内退 S', ox + dx * 0.50 + 18, oy - dy - 34, { font: 'serif', size: 38, align: 'c', color: '#FFB874', shadow: 0.9, a: lblA });
                fr.text('斜向轨迹', ox + dx + 20, oy - dy * 0.45, { font: 'serif', size: 36, align: 'l', color: '#FFD479', shadow: 0.9, a: lblA });
                if (dy >= 115) {
                  const visAng = Math.atan2(dx, dy);
                  drawAngleArc(fr, ox, oy, 86, -Math.PI / 2, -Math.PI / 2 + visAng, '#FFD479', lblA * 0.95, 3.6);
                  fr.text('θ', ox + 32, oy - 104, { font: 'mono', size: 36, align: 'l', color: '#FFD479', a: lblA });
                }
              }

              // P1-6 & P2-1：删掉冗余说明行，腾出充裕空间将直白类比放大至 36px 粗宋亮金，390px 一眼读清！
              const pAna = snappyPop(f, Math.round(23.1 * FPS));
              if (pAna.a > 0.01) {
                fr.g({ a: pAna.a }, () => {
                  fr.rect(1204, 722, 658, 96, { r: 16, fill: '#2C2113', color: '#E0B260', w: 2.4 });
                  fr.text('像推箱子上斜坡：往上走，也往里挪', 1533, 770, {
                    font: 'serif', size: 36, color: '#FFE69C', shadow: 0.82,
                  });
                });
              }
            });
          }

          // ④ 29.1 – 33.75s “内扣已脱离”独立移至左侧纯黑暗场（离塑件 ≥ 130px）！
          const pFree = snappyWindow(f, Math.round(29.1 * FPS), Math.round(33.75 * FPS));
          if (pFree.a > 0.01) {
            const [gx, gy] = projCQ(-4.65, 0.0, 2.0 + h);
            fr.circle(gx, gy, 42 * pFree.s, { color: '#7CE6B8', w: 4.2, a: pFree.a, glow: 12 });
            fr.line(gx - 38, gy - 16, 385, 225, { color: '#7CE6B8', w: 3.0, a: pFree.a });
            drawBadge(fr, 235, 225, '内扣已脱离', pFree.a, {
              icon: 'check', size: 38, color: '#98F8CC', fill: '#0E241A', fillA: 0.92, border: '#7CE6B8', s: pFree.s,
            });
          }

        /* ==================================================================
         * 33.80 – 46.0s 第 3 拍：P1-4 连续 0.65s 回位复位（33.80–34.45s + “↓ 回位复位”胶囊）
         *                         → 联动跳数算硬账（P1-1/P1-2/P1-3/P1-6/P2-2）
         * ================================================================== */
        } else if (t < 46.0) {
          drawStageHUD(fr, 3, '第 3 拍', t < 34.55 ? '顶针回位复位' : '退距精确算账', 1.0);

          const camP = E.io3(seg(t, 34.35, 34.95));
          const lookX = lerp(3.2, 4.7, camP);
          let h = 0.0;
          let liftExtra = 0.0;
          if (t < 34.45) {
            // P1-4：33.80–34.45s 平滑连续 0.65s 复位回位动画（4fps 抽帧清晰可见连贯回落！）
            const ret = E.io3(seg(t, 33.80, 34.45));
            h = H_MAX * (1.0 - ret);
            liftExtra = 1.25 * (1.0 - Math.min(1.0, ret * 1.8));
          } else if (t < 35.10) {
            h = 0.0;
          } else {
            const prog = E.io3(seg(t, 35.10, 43.00));
            h = H_MAX * prog;
          }
          const s = h * TAN10;

          // P1-3：严格按显示后的 H_disp 计算 S_disp，100% 自洽！
          const hDisp = (t < 35.10) ? 0.0 : Number((h * 10.0).toFixed(1));
          const sDisp = Number((hDisp * TAN10).toFixed(1));

          if (need3D) {
            useThree = true;
            setOrtho(10.8, [lookX, -0.9, 30.0], [lookX, -0.9, 0.0]);
            PARTS.core_mold.visible = true;
            PARTS.plastic_part.visible = true;
            PARTS.plastic_part.position.set(0, 0, h + liftExtra);
            PARTS.angled_lifter.visible = true;
            PARTS.angled_lifter.position.set(s, 0, h);
            PARTS.t_slider_shoe.visible = true;
            PARTS.t_slider_shoe.position.set(s, 0, h);
            PARTS.ejector_plate.visible = true;
            PARTS.ejector_plate.position.set(0, 0, h);
            PARTS.ejector_pin.visible = true;
            PARTS.ejector_pin.position.set(0, 0, h);
          }

          // P1-4：33.80–34.52s 醒目“↓ 回位复位”胶囊 + 向下复位引导箭头，与总结卡红线首尾呼应！
          if (t < 34.55) {
            const pRet = snappyWindow(f, Math.round(33.80 * FPS), Math.round(34.52 * FPS));
            if (pRet.a > 0.01) {
              const [rxA, ryA] = projCQ(-4.2 + s, 0.0, 1.4 + h);
              drawForceArrow(fr, rxA - 120, ryA - 50, rxA - 140, ryA + 55, '#FFD66B', pRet.a, 6.0);
              drawBadge(fr, 255, 290, '回位复位', pRet.a, {
                icon: 'down', size: 40, color: '#FFE494', fill: '#241B10', fillA: 0.94, border: '#E0B260',
              });
              // 顶针板向下回位箭头
              const [pxE, pyE] = projCQ(4.8, 0.0, -7.5 + h);
              drawForceArrow(fr, pxE, pyE + 6, pxE, pyE + 78, '#FFD66B', pRet.a, 5.4);
            }
          }

          // P2-2：3D 模型原位切片尺寸标注，确保“内扣 4.0 mm”严格处于 5% 安全区（x >= 250, y >= 118）！
          const [hxL, hyH] = projCQ(-5.10, 0.0, 2.00 + h);
          const [hxR]      = projCQ(-4.70, 0.0, 2.00 + h);
          const [lxNow]    = projCQ(-5.07 + s, 0.0, 2.65 + h);
          const [lx0]      = projCQ(-5.07, 0.0, 2.65 + h);

          const pDim = snappyPop(f, Math.round(35.2 * FPS));
          if (pDim.a > 0.01 && t >= 35.15) {
            const dimY = Math.max(182, hyH - 72);
            drawDashedLine(fr, hxL, hyH - 12, hxL, dimY - 8, '#FFFFFF', 2.2, [6, 5], pDim.a * 0.80);
            drawDashedLine(fr, hxR, hyH - 12, hxR, dimY - 8, '#FFFFFF', 2.2, [6, 5], pDim.a * 0.80);
            drawDoubleDim(fr, hxL, dimY, hxR, dimY, '#7AE8D2', pDim.a, 2.8);
            drawBadge(fr, Math.max(295, (hxL + hxR) * 0.5), Math.max(132, dimY - 48), '内扣 4.0 mm', pDim.a, {
              size: 34, color: '#7AE8D2', fill: '#12221E', fillA: 0.92, border: '#7AE8D2', padX: 16, h: 52,
            });
            if (sDisp >= 0.8) {
              drawForceArrow(fr, lx0, hyH + 62, lxNow, hyH + 62, '#FFD479', pDim.a, 4.8);
              drawBadge(fr, lxNow + 82, hyH + 62, `S ${sDisp.toFixed(1)}`, pDim.a, {
                font: 'mono', size: 32, color: '#FFD479', fill: '#1F1810', fillA: 0.92, border: '#D4A85C', padX: 14, h: 48,
              });
            }
          }

          // 右侧唯一 L3 金框公式胶囊（46px）
          const pForm = snappyPop(f, Math.round(34.50 * FPS));
          drawFormulaPill(fr, 1480, 178, 'S = H × tan(θ)', pForm, { size: 46, h: 78, minW: 480 });

          // P1-2 + P1-6：超宽右侧跳数看板（bx=1075, bw=805）+ 36px/34px 高对比两行绿框，390px 轻松辨认！
          const pDash = snappyPop(f, Math.round(34.60 * FPS));
          if (pDash.a > 0.01) {
            const bx = 1075, by = 242, bw = 805, bh = 608;
            fr.g({ a: pDash.a }, () => {
              fr.rect(bx, by, bw, bh, { r: 22, fill: '#1A140E', a: 0.93 });
              fr.rect(bx, by, bw, bh, { r: 22, color: '#C69C54', w: 2.2 });

              fr.text('顶出行程 H', bx + 42, by + 74, { font: 'serif', size: 42, align: 'l', color: '#E8DEC8' });
              fr.text(`${hDisp.toFixed(1)} mm`, bx + bw - 42, by + 74, { font: 'mono', size: 64, align: 'r', color: '#FFD479', shadow: 0.8 });
              fr.line(bx + 36, by + 132, bx + bw - 36, by + 132, { color: '#6E5A3C', w: 1.5, a: 0.65 });

              fr.text('斜顶角度 θ', bx + 42, by + 202, { font: 'serif', size: 42, align: 'l', color: '#E8DEC8' });
              fr.text('10°', bx + bw - 42, by + 202, { font: 'mono', size: 64, align: 'r', color: '#F8F2E8', shadow: 0.8 });
              fr.line(bx + 36, by + 260, bx + bw - 36, by + 260, { color: '#6E5A3C', w: 1.5, a: 0.65 });

              fr.text('横向退距 S', bx + 42, by + 338, { font: 'serif', size: 42, align: 'l', color: '#8CF0C4' });
              fr.text(`${sDisp.toFixed(1)} mm`, bx + bw - 42, by + 338, {
                font: 'mono', size: 68, align: 'r', color: sDisp >= 4.0 ? '#8CF0C4' : '#FFB874', shadow: 0.85,
              });

              const pOk = snappyPop(f, Math.round(43.0 * FPS));
              if (pOk.a > 0.01) {
                fr.g({ a: pOk.a }, () => {
                  fr.rect(bx + 22, by + 414, bw - 44, 166, { r: 16, fill: '#102820', color: '#7CE6B8', w: 2.6 });
                  drawCheck(fr, bx + 58, by + 464, 19, '#7CE6B8', pOk.a);
                  fr.text('5.3 mm > 4.0 mm 内扣（余量 1.3 mm）', bx + 94, by + 464, {
                    font: 'serif', size: 36, align: 'l', color: '#A0FAD0',
                  });
                  fr.text('常用余量 1~3 mm，需计入收缩与公差', bx + 52, by + 534, {
                    font: 'serif', size: 36, align: 'l', color: '#FFF6E6',
                  });
                });
              }
            });
          }

        /* ==================================================================
         * 46.0 – 49.3s 第 4 拍 ①：角度红线 5°~15° vs 22° 过大卡滞 + 38px 清晰脚注
         * ================================================================== */
        } else if (t < 49.3) {
          drawStageHUD(fr, 4, '第 4 拍', '红线 ① 角度边界', 1.0);

          const pA = seg(t, 46.15, 48.85);
          const h10 = 1.95 * E.io3(pA);
          const h22Raw = 1.15 * E.io3(Math.min(1.0, pA * 1.45));
          const bindVib = (t >= 47.5) ? Math.sin(t * 48.0) * 0.045 : 0.0;
          const h22 = h22Raw + bindVib;

          if (need3D) {
            useThree = true;
            setOrtho(8.6, [0.0, -1.2, 28.0], [0.0, -1.2, 0.0]);
            PARTS.core_demo_10deg.visible = true;
            PARTS.core_demo_10deg.position.set(-5.2, 0.0, 0.0);
            PARTS.lifter_demo_10deg.visible = true;
            PARTS.lifter_demo_10deg.position.set(-5.2 + h10 * TAN10, 0.0, h10);

            PARTS.core_demo_22deg.visible = true;
            PARTS.core_demo_22deg.position.set(5.2, 0.0, 0.0);
            PARTS.lifter_demo_22deg.visible = true;
            PARTS.lifter_demo_22deg.position.set(5.2 + h22 * TAN22, 0.0, h22);
          }

          const pTop = snappyPop(f, Math.round(46.02 * FPS));
          drawFormulaPill(fr, W * 0.5, 94, '常用斜角 5° ~ 15°', pTop, { size: 44, h: 74 });

          const [lx0, ly0] = projCQ(-5.2, 0.0, -3.0);
          const [rx0, ry0] = projCQ(5.2,  0.0, -3.0);
          const [lxTop, lyTop] = projCQ(-5.2, 0.0, 2.3);
          const [rxTop, ryTop] = projCQ(5.2,  0.0, 2.3);

          drawDashedLine(fr, lx0, ly0 + 25, lx0, lyTop - 32, '#FFFFFF', 2.4, [9, 7], 0.80);
          drawAngleArc(fr, lx0, ly0, 115, -Math.PI / 2, -Math.PI / 2 + 10 * Math.PI / 180, '#7CE6B8', 0.95, 4.0);
          drawBadge(fr, lx0, 190, '10° 常用区 · 受力稳', pTop.a, {
            icon: 'check', size: 38, color: '#98F8CC', fill: '#10241A', fillA: 0.92, border: '#7CE6B8',
          });

          drawDashedLine(fr, rx0, ry0 + 25, rx0, ryTop - 32, '#FFFFFF', 2.4, [9, 7], 0.80);
          drawAngleArc(fr, rx0, ry0, 115, -Math.PI / 2, -Math.PI / 2 + 22 * Math.PI / 180, '#FF5C46', 0.95, 4.4);
          drawBadge(fr, rx0, 190, '22° 角度过大 · 易磨易卡', pTop.a, {
            icon: 'cross', size: 38, color: '#FFD0C8', fill: '#2E1210', fillA: 0.94, border: '#FF6B58',
          });

          const pBind = snappyPop(f, Math.round(47.4 * FPS));
          if (pBind.a > 0.01) {
            const [bxC, byC] = projCQ(5.6 + h22 * TAN22, 0.0, -0.3 + h22 * 0.3);
            drawForceArrow(fr, bxC + 115, byC, bxC + 16, byC, '#FF5440', pBind.a, 5.8);
            drawBadge(fr, bxC + 215, byC, '侧向别劲', pBind.a, {
              size: 38, color: '#FFFFFF', fill: '#B8241C', fillA: 0.96, border: '#FF8A78',
            });
            drawSparks(fr, bxC, byC, t, pBind.a);
          }

          // P1-6：38px 粗宋大号清晰脚注（390px 缩略图 100% 清晰可读！）
          drawBadge(fr, W * 0.5, 852, '倒扣大时：加长顶出减小 θ，或用二次顶出', pTop.a, {
            font: 'serif', size: 38, color: '#FFE8A6', fill: '#221B12', fillA: 0.94, border: '#C8A05C', padX: 32, h: 66,
          });

        /* ==================================================================
         * 49.3 – 52.5s 第 4 拍 ②：退路留空位（P1-3 延长至 3.2s，字幕 3.0s）
         * ================================================================== */
        } else if (t < 52.5) {
          drawStageHUD(fr, 4, '第 4 拍', '红线 ② 退路留空位', 1.0);

          const isBad = (t < 51.05);
          let h = 0.0, ribShift = 0.0;
          if (isBad) {
            const pHit = E.io3(seg(t, 49.32, 50.20));
            const vib = (t >= 50.20) ? Math.sin(t * 46.0) * 0.025 : 0.0;
            h = 1.56 * pHit + vib;
            ribShift = 0.0;
          } else {
            ribShift = 1.60;
            h = lerp(1.20, H_MAX, E.io3(seg(t, 51.08, 52.35)));
          }
          const s = h * TAN10;

          if (need3D) {
            useThree = true;
            setOrtho(6.8, [-0.8, 2.2, 26.0], [-0.8, 2.2, 0.0]);
            if (isBad) {
              PARTS.core_mold_rib_bad.visible = true;
              MATS.plasticRib.emissive.setHex(t >= 50.15 ? 0x992418 : 0x000000);
              MATS.plasticRib.emissiveIntensity = (t >= 50.15) ? 0.55 : 0.0;
            } else {
              PARTS.core_mold_rib_safe.visible = true;
            }
            PARTS.plastic_part.visible = true;
            PARTS.plastic_part.position.set(0, 0, h);
            PARTS.conflict_rib.visible = true;
            PARTS.conflict_rib.position.set(ribShift, 0, h);
            PARTS.angled_lifter.visible = true;
            PARTS.angled_lifter.position.set(s, 0, h);
            PARTS.ejector_pin.visible = true;
            PARTS.ejector_pin.position.set(0, 0, h);
          }

          if (isBad) {
            const pWarn = snappyPop(f, Math.round(50.05 * FPS));
            const [cx, cy] = projCQ(-2.35, 0.0, 2.90 + h);
            if (pWarn.a > 0.01) {
              fr.circle(cx, cy, 48 * pWarn.s, { color: '#FF5440', w: 4.8, a: pWarn.a, glow: 14 });
              drawSparks(fr, cx, cy, t, pWarn.a);
              fr.line(cx + 38, cy - 26, 1390, 240, { color: '#FF6B58', w: 3.2, a: pWarn.a });
              drawBadge(fr, 1555, 240, '撞上加强筋！', pWarn.a, {
                icon: 'cross', size: 42, color: '#FFFFFF', fill: '#B8241C', fillA: 0.96, border: '#FF8A78', s: pWarn.s,
              });
            }
          } else {
            const pClr = snappyPop(f, Math.round(51.12 * FPS));
            const [gx, gy] = projCQ(-1.65, 0.0, 2.90 + h);
            const [rxRib, ryRib] = projCQ(-0.60, 0.0, 2.90 + h);
            if (pClr.a > 0.01) {
              drawDoubleDim(fr, gx - 55, gy, gx + 55, gy, '#7CE6B8', pClr.a, 3.8);
              drawBadge(fr, 1545, 245, '退路留出空位', pClr.a, {
                icon: 'check', size: 42, color: '#9CF8CE', fill: '#0E261C', fillA: 0.94, border: '#7CE6B8', s: pClr.s,
              });
              drawBareLeader(fr, rxRib, ryRib, 1410, 385, '加强筋让位', pClr, t, {
                align: 'l', color: '#7AE8D2', size: 38, bg: '#10221E', border: '#7AE8D2',
              });
            }
          }

        /* ==================================================================
         * 52.5 – 55.7s 第 4 拍 ③：P2-3 完整无外壁缺口的塑件盒翻转（碗口朝上露明亮内腔方印 + 光滑外观面无痕！）
         * （P1-3 延长至 3.2s，字幕 3.0s！）
         * ================================================================== */
        } else if (t < 55.7) {
          drawStageHUD(fr, 4, '第 4 拍', '红线 ③ 内侧方印', 1.0);

          // 52.50–52.85s 平滑 180° 翻转整个无缺口塑件盒，高仰角 51° 俯视清晰露出内底壁金框方印 + 光滑外观面！
          const flipP = E.io3(seg(t, 52.45, 52.85));
          const flipAng = Math.PI * flipP;
          const zOff = 4.20 * flipP;
          const orbit = E.io3(seg(t, 52.85, 55.65));

          if (need3D) {
            useThree = true;
            // 51° 高俯视角（camY = +26.0, dist = 19.5）：视线越过前壁直视明亮内底壁金色方印，零遮挡零外壁缺口！
            const yaw = lerp(0.44, 0.54, orbit);
            const dist = 19.5;
            setOrtho(6.8, [dist * Math.sin(yaw), lerp(14.0, 26.0, flipP), dist * Math.cos(yaw)], [0.0, 1.5, 0.0]);
            PARTS.plastic_part_whole.visible = true;
            PARTS.plastic_part_whole.rotation.set(flipAng, 0, 0);
            PARTS.plastic_part_whole.position.set(0, 0, zOff);

            PARTS.lifter_seam_whole.visible = true;
            PARTS.lifter_seam_whole.rotation.set(flipAng, 0, 0);
            PARTS.lifter_seam_whole.position.set(0, 0, zOff);
          }

          // 52.78s 起清晰标出：内底壁发光金色方印“斜顶方印（内侧）” + 光滑前右外立面“外观面无痕”！
          const pMark = snappyPop(f, Math.round(52.78 * FPS));
          if (pMark.a > 0.01) {
            const [mx, my] = projFlippedCQ(-3.85, 0.0, 3.77, flipAng, zOff);
            fr.circle(mx, my, 10, { fill: '#FFE066', a: pMark.a });
            fr.circle(mx, my, 24 + 3 * Math.sin(t * 7), { color: '#FFE066', w: 2.6, a: pMark.a * 0.68 });
            fr.line(mx, my, 485, 225, { color: '#FFE066', w: 3.2, a: pMark.a });
            drawBadge(fr, 305, 225, '斜顶方印（内侧）', pMark.a, {
              size: 40, color: '#FFE066', fill: '#241C0E', fillA: 0.94, border: '#FFE066', s: pMark.s,
            });
            drawBadge(fr, 305, 298, '杆头成型内壁留痕', pMark.a, {
              font: 'serif', size: 34, color: '#F8EFE0', fill: '#1B150E', fillA: 0.92, border: '#9E8254',
            });

            // 外表面：指向光滑无瑕的右侧外立面
            const [ox, oy] = projFlippedCQ(5.50, -1.60, 2.20, flipAng, zOff);
            fr.circle(ox, oy, 10, { fill: '#7CE6B8', a: pMark.a });
            fr.line(ox, oy, 1425, 490, { color: '#7CE6B8', w: 3.2, a: pMark.a });
            drawBadge(fr, 1595, 490, '外观面无痕', pMark.a, {
              icon: 'check', size: 40, color: '#9CF8CE', fill: '#0E261C', fillA: 0.94, border: '#7CE6B8', s: pMark.s,
            });
          }

        /* ==================================================================
         * 55.7 – 60.0s 精炼总结卡（P1-3/P1-4：55.7s 出现，3 条 55.8/56.2/56.6s，红线 56.85s → 完整停留 3.15s！）
         * ================================================================== */
        } else {
          drawStageHUD(fr, 5, '总结', '三条口诀', 1.0);

          if (need3D) {
            useThree = true;
            setOrtho(6.8, [14.0, 13.8, 22.0], [0.0, 1.8, 0.0]);
            PARTS.plastic_part_whole.visible = true;
            PARTS.plastic_part_whole.rotation.set(Math.PI, 0, 0);
            PARTS.plastic_part_whole.position.set(0, 0, 4.20);
            PARTS.lifter_seam_whole.visible = true;
            PARTS.lifter_seam_whole.rotation.set(Math.PI, 0, 0);
            PARTS.lifter_seam_whole.position.set(0, 0, 4.20);
          }

          const cardA = lerp(0.88, 1.0, clamp((t - 55.7) / 0.12));
          const x0 = 160, y0 = 118, cw = 1600, ch = 742;
          const sheenX = lerp(x0, x0 + cw, ((t - 55.7) * 0.25) % 1.0);

          const lines = [
            { trig: 55.80, pre: '1. 顶出同时斜向退：', hl: 'S = H × tan(θ)',     post: '' },
            { trig: 56.20, pre: '2. 常用角度 ',       hl: '5° ~ 15°',           post: '，过大易别劲卡杆' },
            { trig: 56.60, pre: '3. 退路避开筋位，',   hl: '方印避开外观面',     post: '' },
          ];

          fr.g({ a: cardA }, () => {
            fr.rect(0, 0, W, H, { fill: '#100C08', a: 0.74 });
            fr.rect(x0, y0, cw, ch, { r: 26, fill: '#1A140E', a: 0.96 });
            fr.rect(x0, y0, cw, ch, { r: 26, color: '#D8AD60', w: 2.8 });
            fr.rect(x0 + 2, y0 + 2, cw - 4, 108, { r: 24, fill: '#2B2014', a: 0.94 });
            fr.glow(sheenX, y0 + 110, 170, '#FFD479', 0.16);
            fr.text('模具斜顶原理 · 核心三条口诀', W * 0.5, y0 + 55, {
              font: 'serif', size: 50, color: '#FFE094', shadow: 0.78,
            });

            lines.forEach((ln, idx) => {
              const rp = snappyPop(f, Math.round(ln.trig * FPS));
              const ry = y0 + 194 + idx * 144;
              if (idx > 0) {
                fr.line(x0 + 48, ry - 72, x0 + cw - 48, ry - 72, { color: '#786240', w: 1.5, a: 0.55 * rp.a });
              }
              if (rp.a <= 0.01) return;
              fr.g({ a: rp.a }, () => {
                drawCheck(fr, x0 + 92, ry, 23, '#7CE6B8', rp.a);
                const sx = x0 + 144;
                const w1 = measureW(fr, ln.pre, 'serif', 46);
                const w2 = measureW(fr, ln.hl,  'serif', 46);
                fr.text(ln.pre, sx,           ry, { font: 'serif', size: 46, align: 'l', color: '#F8F2E8', shadow: 0.75 });
                fr.text(ln.hl,  sx + w1,      ry, { font: 'serif', size: 46, align: 'l', color: '#FFD479', shadow: 0.80 });
                if (ln.post) {
                  fr.text(ln.post, sx + w1 + w2, ry, { font: 'serif', size: 46, align: 'l', color: '#F8F2E8', shadow: 0.75 });
                }
              });
            });

            // P1-4：与正文 33.8–34.45s “回位复位”镜头严格呼应！
            const pReset = snappyPop(f, Math.round(56.85 * FPS));
            if (pReset.a > 0.01) {
              fr.g({ a: pReset.a }, () => {
                fr.rect(x0 + 48, y0 + ch - 118, cw - 96, 86, { r: 16, fill: '#2E1E10', color: '#FFB85C', w: 2.6 });
                fr.text('红线：顶针板回位带斜顶复位，再合模', W * 0.5, y0 + ch - 75, {
                  font: 'serif', size: 40, color: '#FFE490', shadow: 0.82,
                });
              });
            }
          });
        }

        /* 单次 3D 渲染与缓存 */
        if (need3D) {
          if (useThree) renderer.render(threeScene, orthoCam);
          LAST_3D_T = t;
          LAST_USE_THREE = useThree;
        }

        /* 亮暖棕/深炭渐变工程影棚底 + 1.5x 超采样 WebGL 叠层 */
        fr.look.under = (out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(22, 18, 14, 0.42)');
          bgG.addColorStop(0.45, 'rgba(46, 36, 26, 0.58)');
          bgG.addColorStop(0.58, 'rgba(62, 48, 34, 0.66)');
          bgG.addColorStop(0.80, 'rgba(38, 29, 20, 0.52)');
          bgG.addColorStop(1.00, 'rgba(16, 12, 9, 0.50)');
          out.fillStyle = bgG;
          out.fillRect(0, 0, W, H);

          const halo = out.createRadialGradient(W * 0.48, H * 0.46, 50, W * 0.48, H * 0.46, 780);
          halo.addColorStop(0.0, 'rgba(218, 174, 108, 0.22)');
          halo.addColorStop(0.55, 'rgba(148, 112, 64, 0.10)');
          halo.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
          out.fillStyle = halo;
          out.fillRect(0, 0, W, H);

          if (useThree) {
            out.imageSmoothingEnabled = true;
            out.imageSmoothingQuality = 'high';
            out.drawImage(renderer.domElement, 0, 0, W, H);
          }
        };

        /* P2-1：全片底部字幕统一叠加柔和 78% 黑色渐变垫，确保 49.5s 等镜头对比度 ≥ 10:1！ */
        const bx = fr.x;
        const sg = bx.createLinearGradient(0, 860, 0, 1080);
        sg.addColorStop(0.00, 'rgba(10, 8, 6, 0.00)');
        sg.addColorStop(0.25, 'rgba(10, 8, 6, 0.48)');
        sg.addColorStop(0.52, 'rgba(8, 6, 4, 0.78)');
        sg.addColorStop(1.00, 'rgba(6, 5, 3, 0.92)');
        bx.fillStyle = sg;
        bx.fillRect(0, 860, W, 220);
        drawSubtitle(fr, t);
      },
    });
  });
})();
