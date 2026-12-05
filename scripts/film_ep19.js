/* -*- coding: utf-8 -*-
 * EP19 《丝网印刷 / Screen Printing》— Ultra-HD Bilingual Single-Pass PBR Master
 * 1. 一核建模：100% 加载 CadQuery 2.8 B-Rep 精密导出之 26 个 .glb 零件，全网格经 toCreasedNormals(30°) + EdgesGeometry(28°)
 * 2. 一渲双混（宪法 2.3）：同一时间戳 t 下 1.5x 超采样 WebGL (2880×1620) 仅渲染 1 次，缓存帧直接复用绘制 CN / EN 两套 2D 矢量叠层
 * 3. 严守《制片宪法》全部红线与 27 条避坑圣经：
 *    - 零外部水印、11 帧 snappyPop 音画同源单表、开场分拍居中 (坑 26)、零锡纸法线 (坑 25)、
 *    - 移动端 390px 大字号与中英自适应防越界钳制 (坑 11/16)、矢量 ✓/× 零豆腐块 (坑 13)
 */
(function () {
  'use strict';
  const { W, H, clamp, lerp, seg, smooth, ss, E, fade, hash, rgba, film, scene } = VK;
  const { flash, ripple, titleGilt, dips } = VKit;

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

  /* ==================== 2. Ultra-HD 1.5x 超采样 PBR + RoomEnvironment ==================== */
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(W, H, false);
  renderer.setPixelRatio(1.5); // 2880×1620 超采样，丝网细丝与棱边极度锐利
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.48; // 对标标杆视频亮度：通透明亮、绝不发黑发闷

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
  const keyLight = new THREE.DirectionalLight(0xFFF2DC, 2.25);
  keyLight.position.set(9.0, 15.0, 12.0);
  const fillLight = new THREE.DirectionalLight(0xC2D8F2, 1.22);
  fillLight.position.set(-11.0, 5.0, 11.0);
  const rimLight = new THREE.DirectionalLight(0xFFD27D, 1.55);
  rimLight.position.set(2.0, 10.0, -12.0);
  const uvPointLight = new THREE.PointLight(0xB498FF, 0.0, 14.0, 1.4);
  threeScene.add(ambLight, keyLight, fillLight, rimLight, uvPointLight);

  // CadQuery (Z up, Y back) -> Three.js (Y up, Z front) 统一根变换
  const cadRoot = new THREE.Group();
  cadRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cadRoot);

  const MATS = {
    platenDark:  new THREE.MeshPhysicalMaterial({ color: 0x5C6472, roughness: 0.40, metalness: 0.52, clearcoat: 0.22 }),
    steelPin:    new THREE.MeshPhysicalMaterial({ color: 0xDDE5EE, roughness: 0.18, metalness: 0.88, clearcoat: 0.28 }),
    glassDark:   new THREE.MeshPhysicalMaterial({ color: 0x283242, roughness: 0.12, metalness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.06 }),
    inkWhite:    new THREE.MeshPhysicalMaterial({ color: 0xFAF6EE, emissive: 0x3A3224, emissiveIntensity: 0.28, roughness: 0.22, metalness: 0.04, clearcoat: 0.68 }),
    inkGold:     new THREE.MeshPhysicalMaterial({ color: 0xF8C662, emissive: 0x8F5E16, emissiveIntensity: 0.48, roughness: 0.20, metalness: 0.62, clearcoat: 0.58 }),
    inkSmear:    new THREE.MeshPhysicalMaterial({ color: 0xB2B8C2, roughness: 0.65, metalness: 0.04, transparent: true, opacity: 0.78 }),
    alumFrame:   new THREE.MeshPhysicalMaterial({ color: 0xBCC8D6, roughness: 0.28, metalness: 0.74, clearcoat: 0.22 }),
    emulsion:    new THREE.MeshPhysicalMaterial({ color: 0x2E98AA, roughness: 0.36, metalness: 0.10, clearcoat: 0.38 }),
    emulsionG:   new THREE.MeshPhysicalMaterial({ color: 0x3CAE98, roughness: 0.36, metalness: 0.10, clearcoat: 0.38 }),
    meshWire:    new THREE.MeshPhysicalMaterial({ color: 0xF4E2B0, roughness: 0.28, metalness: 0.38, clearcoat: 0.30 }),
    puBlade:     new THREE.MeshPhysicalMaterial({ color: 0xEA983C, roughness: 0.34, metalness: 0.08, clearcoat: 0.50 }),
    puBladeRed:  new THREE.MeshPhysicalMaterial({ color: 0xEB6E5C, roughness: 0.34, metalness: 0.08, clearcoat: 0.45 }),
    puBladeGold: new THREE.MeshPhysicalMaterial({ color: 0x4EC8A6, roughness: 0.32, metalness: 0.10, clearcoat: 0.52 }),
    floodSteel:  new THREE.MeshPhysicalMaterial({ color: 0xD2DDE8, roughness: 0.22, metalness: 0.80 }),
    filmPlate:   new THREE.MeshPhysicalMaterial({ color: 0xA8CCF0, roughness: 0.12, metalness: 0.10, clearcoat: 0.90, transparent: true, opacity: 0.46 }),
    uvHousing:   new THREE.MeshPhysicalMaterial({ color: 0x4E5768, roughness: 0.32, metalness: 0.68, clearcoat: 0.26 }),
    uvLens:      new THREE.MeshPhysicalMaterial({ color: 0xD4C0FF, emissive: 0x9C76FF, emissiveIntensity: 2.05, roughness: 0.14 }),
  };

  const edgeGoldMat = new THREE.LineBasicMaterial({ color: 0xE8C882, transparent: true, opacity: 0.52 });
  const edgeDarkMat = new THREE.LineBasicMaterial({ color: 0x100E0C, transparent: true, opacity: 0.80 });

  const uvCurtainGeo = new THREE.BoxGeometry(1.0, 1.0, 1.0);
  const uvCurtainMat = new THREE.MeshBasicMaterial({
    color: 0x9E78FF, transparent: true, opacity: 0.24,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const uvCurtain = new THREE.Mesh(uvCurtainGeo, uvCurtainMat);
  uvCurtain.visible = false;
  threeScene.add(uvCurtain);

  const PART_MAT_MAP = {
    vacuum_platen:        MATS.platenDark,
    reg_pin_pair:         MATS.steelPin,
    glass_panel_full:     MATS.glassDark,
    ink_graphic_white:    MATS.inkWhite,
    ink_graphic_gold:     MATS.inkGold,
    inkjet_smear_blobs:   MATS.inkSmear,
    screen_frame_full:    MATS.alumFrame,
    emulsion_stencil_full:MATS.emulsion,
    emulsion_stencil_gold:MATS.emulsionG,
    squeegee_blade_full:  MATS.puBlade,
    squeegee_holder_full: MATS.alumFrame,
    flood_bar_full:       MATS.floodSteel,
    film_positive_plate:  MATS.filmPlate,
    uv_cure_head:         MATS.uvHousing,
    uv_lens_strip:        MATS.uvLens,
    cut_substrate:        MATS.glassDark,
    cut_mesh_grid:        MATS.meshWire,
    cut_emulsion_block:   MATS.emulsion,
    cut_squeegee_blade:   MATS.puBlade,
    cut_squeegee_clamp:   MATS.alumFrame,
    cut_flood_bar:        MATS.floodSteel,
    mesh_slab_120:        MATS.meshWire,
    mesh_slab_250:        MATS.meshWire,
    mesh_slab_350:        MATS.meshWire,
    angle_base_slab:      MATS.glassDark,
    angle_blade_unit:     MATS.puBladeGold,
  };

  const PARTS = {};
  const CLONES = {};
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
        const skipGold = (name === 'ink_graphic_white' || name === 'ink_graphic_gold' || name === 'uv_lens_strip' || name === 'inkjet_smear_blobs');
        const holder = buildHolderFromGltf(gltf, mat, skipGold);
        holder.name = name;
        cadRoot.add(holder);
        PARTS[name] = holder;

        if (name === 'angle_base_slab') {
          CLONES.baseL = holder.clone(); CLONES.baseL.visible = false; cadRoot.add(CLONES.baseL);
          CLONES.baseR = holder.clone(); CLONES.baseR.visible = false; cadRoot.add(CLONES.baseR);
        }
        if (name === 'angle_blade_unit') {
          const bL = buildHolderFromGltf(gltf, MATS.puBladeRed, false);
          const bR = buildHolderFromGltf(gltf, MATS.puBladeRed, false);
          bL.visible = false; bR.visible = false;
          cadRoot.add(bL); cadRoot.add(bR);
          CLONES.bladeL = bL; CLONES.bladeR = bR;
        }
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
    for (const k of Object.keys(CLONES)) {
      CLONES[k].visible = false;
      CLONES[k].position.set(0, 0, 0);
      CLONES[k].rotation.set(0, 0, 0);
      CLONES[k].scale.set(1, 1, 1);
    }
    uvCurtain.visible = false;
    uvPointLight.intensity = 0;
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
      if (sub) {
        fr.text(sub, rx, topY + 38, { font: 'sansm', size: isEN() ? 26 : 28, align: 'r', color: '#D4C8B4', shadow: 0.65 });
      }
      if (note) {
        fr.text(note, rx, topY + 72, { font: 'sansm', size: 26, align: 'r', color: '#9E9382', shadow: 0.6 });
      }
    });
  }

  // 宪法 T3 · 无框裸字引线（fr.g 使用 at: [x, y]，并按坑 16 自动左右边界钳制！）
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

  // 宪法 T2 · 唯一核心公式金框胶囊（自动测宽 + 防越界钳制 + fr.g({ at: ... })）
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
    const fillCol = o.fill || '#1B140C';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.90 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.5, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  function drawForceArrow(fr, x0, y0, x1, y1, col, a, w) {
    if (a <= 0.01) return;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const head = 22;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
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

  function drawCadVertDim(fr, x, yTop, yBot, cnLabel, enLabel, pop, sideDir) {
    if (!pop || pop.a <= 0.01) return;
    const dir = sideDir || 1;
    const label = L(cnLabel, enLabel);
    const xCtx = fr.x;
    fr.g({ a: pop.a }, () => {
      xCtx.save();
      xCtx.strokeStyle = 'rgba(255,244,218,0.68)';
      xCtx.lineWidth = 2.0;
      xCtx.setLineDash([7, 6]);
      xCtx.beginPath();
      xCtx.moveTo(x - dir * 56, yTop); xCtx.lineTo(x + dir * 22, yTop);
      xCtx.moveTo(x - dir * 56, yBot); xCtx.lineTo(x + dir * 22, yBot);
      xCtx.stroke();
      xCtx.setLineDash([]);
      xCtx.restore();

      fr.line(x, yTop, x, yBot, { color: '#FFD479', w: 2.8 });
      drawForceArrow(fr, x, (yTop + yBot) * 0.5, x, yTop, '#FFD479', pop.a, 3.0);
      drawForceArrow(fr, x, (yTop + yBot) * 0.5, x, yBot, '#FFD479', pop.a, 3.0);
      const midY = (yTop + yBot) * 0.5;
      const font = isEN() ? 'sansm' : 'serif';
      const sz = isEN() ? 34 : 38;
      const tw = measureW(fr, label, font, sz);
      let lx = x + dir * 22;
      const al = dir > 0 ? 'l' : 'r';
      if (al === 'l') lx = Math.min(lx, W - 32 - tw);
      else lx = Math.max(lx, 32 + tw);
      fr.g({ at: [lx, midY], s: pop.s }, () => {
        fr.text(label, 0, 0, { font, size: sz, align: al, color: '#FFE094', shadow: 0.85, shadowY: 3 });
      });
    });
  }

  /* ==================== 4. 双语单行大字幕引擎（自动防溢出 + 核心金词染色） ==================== */
  const SUBTITLES = [
    [0.3,  3.2, '玻璃和金属面板上的白字', '白字', 'Why do legends on glass panels', 'glass panels'],
    [3.3,  6.2, '普通喷墨薄且发灰，一擦就花', '一擦就花', 'smudge and fade with inkjet,', 'smudge and fade'],
    [6.4,  9.5, '丝网印刷厚实锐利、抠都抠不掉', '厚实锐利', 'yet stay thick and razor-sharp', 'thick and razor-sharp'],
    [9.6, 12.2, '全靠一张绷紧的网和橡胶刮刀', '绷紧的网', 'with just a taut mesh and squeegee?', 'taut mesh'],
    [12.3,15.6, '今天拆透工业涂装主力：丝网印刷', '丝网印刷', 'Inside industrial Screen Printing', 'Screen Printing'],

    [16.2,19.6, '一套丝印总成只有五个核心件', '五个核心件', 'One press uses five core parts:', 'five core parts'],
    [19.7,23.2, '网框绷紧丝网，刮刀在上方压墨', '网框绷紧丝网', 'Frame, mesh, stencil, squeegee, bed', 'Frame, mesh'],
    [23.5,27.0, '把丝网放大，就像一把细厨房筛子', '细厨房筛子', 'Zoom in: mesh acts like a fine sieve', 'fine sieve'],
    [27.2,31.2, '不想漏墨的地方，用感光胶糊死', '感光胶糊死', 'Blue emulsion blocks non-print zones', 'Blue emulsion'],
    [31.4,35.6, '紫外线晒版冲洗后，露出透墨网孔', '透墨网孔', 'UV exposure opens only graphic pores', 'graphic pores'],

    [36.4,40.4, '切开正前剖面，看油墨如何印上去', '正前剖面', 'Cut in half to trace one ink stroke', 'one ink stroke'],
    [40.6,45.8, '第一步回墨：回墨刀轻铺填满网孔', '回墨', 'Step 1 — Flood: pre-fill pores gently', 'Flood'],
    [46.0,49.4, '此时丝网悬空不碰玻璃，绝不沾脏', '悬空不碰', 'Screen floats clear—zero early touch', 'floats clear'],
    [49.6,54.2, '第二步刮印：刮刀 75° 下压推进', '75° 下压', 'Step 2 — Print: 75° squeegee presses down', '75° squeegee'],
    [54.4,59.6, '油墨受剪切瞬间变稀，挤出 15 μm 实层', '剪切瞬间变稀', 'Shear thinning pushes ink through 42 μm pores', 'Shear thinning'],

    [60.4,64.8, '为什么留道缝？先看零网距的后果', '零网距', 'Why leave a gap? Watch 0 mm flat contact', '0 mm flat contact'],
    [65.0,69.8, '整版同时往上揭，湿墨拉丝糊边报废', '拉丝糊边', 'Lifting flat stretches wet ink into smears!', 'stretches wet ink'],
    [70.2,75.0, '留 2.5 mm 网距，配 22 N/cm 鼓面张力', '2.5 mm 网距', 'Add 2.5 mm off-contact at 22 N/cm tension', '2.5 mm off-contact'],
    [75.2,79.6, '刮刀刚滑过，丝网以 3° 角瞬时弹起', '瞬时弹起', 'Mesh snaps up right behind the blade edge', 'snaps up'],
    [79.8,83.6, '面接触变线剥离，字边如刀切锐利', '线剥离', 'Line peel shears ink cleanly—razor edges!', 'Line peel'],

    [84.4,89.6, '目数是每英寸孔数，决定墨厚与精度', '目数', 'Mesh count (threads/inch) sets ink depth', 'Mesh count'],
    [89.8,95.6, '120 目厚但锯齿，350 易堵，250 最均衡', '250 最均衡', '120 jagged, 350 clogs—250 mesh wins balance', '250 mesh'],
    [96.4,101.8, '刮刀角度同样关键：看 55°/75°/85° 对比', '55°/75°/85°', 'Squeegee angle test: 55° vs 75° vs 85°', '55° vs 75° vs 85°'],
    [102.0,107.6, '太躺溢墨，太立漏白，75° 才是黄金角', '75° 才是黄金角', '55° floods, 85° starves—75° hits sweet spot', '75° hits sweet spot'],

    [108.4,113.4, '每印完一色，365 nm UV 光 1.5 秒固化', 'UV 光 1.5 秒固化', 'Cure Pass 1 under 365 nm UV in 1.5 seconds', '365 nm UV'],
    [113.6,118.4, '套印第二色暖金环，偏 0.35 mm 就重影', '偏 0.35 mm', 'Pass 2 gold ring: 0.35 mm drift shows ghosting', '0.35 mm drift'],
    [118.6,125.6, '定位销锁死 ±0.05 mm，百格 5B 抠不掉', '±0.05 mm', 'Pin lock holds ±0.05 mm—5B scratch-proof bond', '±0.05 mm'],

    [126.4,134.0, '平面厚色选丝印，曲面移印，背光镭雕', '平面厚色选丝印', 'Flat thick: Screen · 3D: Pad · Backlit: Laser', 'Screen · 3D: Pad'],
    [134.5,141.6, '画图守住三红线：台阶、线宽与达因值', '三红线', 'Three DFM red lines: steps, line width, dyne', 'Three DFM red lines'],

    [142.4,148.5, '把这六条丝网印刷硬核参数装进口袋', '六条丝网印刷', 'Keep these six screen-printing rules handy', 'six screen-printing rules'],
    [148.8,155.8, '截图留着', '截图留着', 'Screenshot This', 'Screenshot This'],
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

  function drawCutawayInkRoll(fr, px, py, radius, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    const g = x.createRadialGradient(px - radius * 0.25, py - radius * 0.25, radius * 0.1, px, py, radius);
    g.addColorStop(0, '#FFFDF7');
    g.addColorStop(0.65, '#EAE2D2');
    g.addColorStop(1, '#BEB29B');
    x.fillStyle = g;
    x.beginPath();
    x.arc(px, py, radius, 0, Math.PI * 2);
    x.fill();
    x.strokeStyle = 'rgba(255,232,175,0.6)';
    x.lineWidth = 2;
    x.stroke();
    x.restore();
  }

  /* ==================== 5. 加载全部 26 个 CadQuery B-Rep .glb 后启动影片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.030,
      meta: { episode: 'ep19_screen_printing', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
      draw(fr, t) {
        const collecting = !!fr.collecting;
        const f = fr.frame;
        const dip = dips(t, [12.2, 16.0, 36.0, 60.0, 84.0, 108.0, 126.0, 142.0], 0.35);
        fr.look.bgo = { warm: 1.25, pool: 1.45 * dip, floor: 0.72 * dip, horizon: 0.58 * dip, dust: 1.05 };

        // 宪法 2.3 一渲双混：同一时间戳 t（CN -> EN 切换）零重复 3D 渲染！
        const need3D = !collecting && (Math.abs(t - LAST_3D_T) > 1e-6);
        let useThree = need3D ? false : LAST_USE_THREE;
        if (need3D) hideAllParts();

        /* ==================== 开场痛点钩子 (0.0 - 16.0s, 坑 26 分拍居中！) ==================== */
        scene(fr, t, 0.0, 16.0, (_lt, sk) => {
          fr.sfx(0.40, 'chord', { gain: 0.9 });
          fr.sfx(3.30, 'warn_impact', { pan: 0.0 });
          fr.sfx(6.40, 'confirm_chime', { pan: 0.0 });
          fr.sfx(9.60, 'hinge_slide', {});
          fr.sfx(12.25, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              useThree = true;
              const yaw = lerp(-0.32, 0.24, t / 6.2);
              const R = 16.0;
              setOrtho(4.3, [R * Math.sin(yaw), 8.2, R * Math.cos(yaw)], [0.0, 0.9, 0.0]);
              PARTS.glass_panel_full.visible = true;
              PARTS.inkjet_smear_blobs.visible = true;
            } else if (t < 12.2) {
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const pull = E.io3(seg(t, 8.6, 12.0));
              const yaw = lerp(-0.28, 0.42, E.io3(p));
              const halfH = lerp(4.3, 6.3, pull);
              const R = 19.0;
              setOrtho(halfH, [R * Math.sin(yaw), lerp(8.2, 10.6, pull), R * Math.cos(yaw)], [0.0, lerp(1.0, 2.0, pull), 0.0]);

              PARTS.vacuum_platen.visible = (pull > 0.05);
              PARTS.vacuum_platen.position.set(0, 0, lerp(-1.8, 0, pull));
              PARTS.glass_panel_full.visible = true;
              PARTS.ink_graphic_white.visible = true;
              PARTS.ink_graphic_gold.visible = true;

              if (pull > 0.12) {
                const desc = E.out3(seg(t, 9.0, 11.8));
                PARTS.screen_frame_full.visible = true;
                PARTS.emulsion_stencil_full.visible = true;
                PARTS.squeegee_blade_full.visible = true;
                PARTS.squeegee_holder_full.visible = true;
                const dz = lerp(4.2, 0.0, desc);
                PARTS.screen_frame_full.position.set(0, 0, dz);
                PARTS.emulsion_stencil_full.position.set(0, 0, dz);
                PARTS.squeegee_blade_full.position.set(-1.2 + 2.2 * desc, 0, dz + 0.2);
                PARTS.squeegee_holder_full.position.set(-1.2 + 2.2 * desc, 0, dz + 0.2);
              }
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(3.1 * FPS), Math.round(6.1 * FPS));
            if (pBad.a > 0.01) {
              const [gx, gy] = projCQ(-0.3, 0.0, 1.32);
              fr.circle(gx, gy, 148 * pBad.s, { color: '#F55C4D', w: 4.0, a: pBad.a, glow: 12 });
              drawFormulaPill(fr, W * 0.5, 178, '喷墨：薄 · 发灰 · 一擦就花', 'Inkjet: Thin · Faded · Smears', pBad, { color: '#FF7E6B', fill: '#22100E' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(6.4 * FPS), Math.round(9.4 * FPS));
            if (pOk.a > 0.01) {
              const [gx, gy] = projCQ(-0.3, 0.0, 1.38);
              fr.circle(gx, gy, 152 * pOk.s, { color: '#FFD479', w: 3.6, a: pOk.a, glow: 10 });
              drawFormulaPill(fr, W * 0.5, 178, '丝印：15 μm 厚实 · 锐利耐磨', 'Screen Print: 15 μm · Crisp & Tough', pOk, { color: '#8CF0C4', fill: '#0E2019' });
            }
          } else {
            const pT = fade(t, 12.2, 16.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('丝网印刷', 'SCREEN PRINTING'), W * 0.5, 442, {
                font: isEN() ? 'lora' : 'serif',
                size: isEN() ? 124 : 162,
                track: isEN() ? 8 : 18,
                color: '#FFE296',
                shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 320, 550, W * 0.5 + 320, 550, { color: '#C89B54', w: 2.2, a: 0.78 });
              fr.text(L('网孔漏墨 · 2.5 mm 灵魂回弹 · 多色精密套印', 'Woven Mesh · 2.5 mm Snap-Off · Precision Curing'), W * 0.5, 616, {
                font: 'sansm', size: isEN() ? 36 : 40, track: 3, color: '#D8CCB8', shadow: 0.7,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (16.0 - 36.0s): 五大件拆解 + 筛子微距 + UV 晒版 ==================== */
        scene(fr, t, 16.0, 36.0, (_lt, sk) => {
          fr.sfx(16.6, 'witness_tick', { pan: -0.35 });
          fr.sfx(17.3, 'witness_tick', { pan: 0.35 });
          fr.sfx(18.0, 'witness_tick', { pan: -0.25 });
          fr.sfx(18.7, 'witness_tick', { pan: 0.30 });
          fr.sfx(19.4, 'witness_tick', { pan: 0.0 });
          fr.sfx(23.5, 'hinge_slide', {});
          fr.sfx(31.4, 'uv_cure', { dur: 2.8 });
          fr.sfx(34.3, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 1, '网版结构与晒版', 'Screen Anatomy', t >= 23.4 && t < 27.4 ? '放大示意' : '', t >= 23.4 && t < 27.4 ? 'Enlarged View' : '', sk);

          if (need3D) {
            useThree = true;
            if (t < 23.4) {
              const ex = E.io3(seg(t, 16.1, 17.6)) * (1 - 0.35 * E.io3(seg(t, 21.6, 23.3)));
              const yaw = lerp(0.54, 0.36, seg(t, 16.0, 23.4));
              setOrtho(6.6, [19 * Math.sin(yaw), 11.4, 19 * Math.cos(yaw)], [0.0, 2.35, 0.0]);

              PARTS.vacuum_platen.visible = true;
              PARTS.reg_pin_pair.visible = true;
              PARTS.glass_panel_full.visible = true;
              PARTS.glass_panel_full.position.set(0, 0, 0.35 * ex);
              PARTS.ink_graphic_white.visible = true;
              PARTS.ink_graphic_white.position.set(0, 0, 0.35 * ex);

              PARTS.screen_frame_full.visible = true;
              PARTS.emulsion_stencil_full.visible = true;
              PARTS.screen_frame_full.position.set(0, 0, 1.35 * ex);
              PARTS.emulsion_stencil_full.position.set(0, 0, 1.35 * ex);

              PARTS.squeegee_blade_full.visible = true;
              PARTS.squeegee_holder_full.visible = true;
              PARTS.squeegee_blade_full.position.set(-1.5, 0, 2.05 * ex);
              PARTS.squeegee_holder_full.position.set(-1.5, 0, 2.05 * ex);
              PARTS.flood_bar_full.visible = true;
              PARTS.flood_bar_full.position.set(-0.6, 0, 2.05 * ex);
            } else if (t < 27.4) {
              const p = seg(t, 23.4, 27.4);
              const yaw = lerp(-0.35, 0.35, E.io3(p));
              setOrtho(3.15, [14 * Math.sin(yaw), 6.2, 14 * Math.cos(yaw)], [0.0, 1.62, 0.0]);
              PARTS.cut_mesh_grid.visible = true;
              PARTS.cut_emulsion_block.visible = true;
            } else {
              const pFilm = E.out3(seg(t, 27.6, 29.4));
              const pLift = E.io3(seg(t, 33.4, 34.8));
              const yaw = lerp(0.44, 0.22, seg(t, 27.4, 36.0));
              setOrtho(5.6, [18 * Math.sin(yaw), 11.2, 18 * Math.cos(yaw)], [0.0, 2.4, 0.0]);

              PARTS.screen_frame_full.visible = true;
              PARTS.emulsion_stencil_full.visible = true;
              PARTS.film_positive_plate.visible = (pLift < 0.96);
              PARTS.film_positive_plate.position.set(0, 0, lerp(2.2, 0.0, pFilm) + 3.2 * pLift);

              const uvP = seg(t, 31.2, 34.0);
              if (uvP > 0 && uvP < 1) {
                const env = Math.sin(uvP * Math.PI);
                uvCurtain.visible = true;
                uvCurtain.position.set(lerp(-4.5, 4.5, uvP), 3.6, 0.0);
                uvCurtain.scale.set(2.2, 3.0, 7.2);
                uvCurtainMat.opacity = 0.32 * env;
                uvPointLight.position.set(lerp(-4.5, 4.5, uvP), 4.6, 0.0);
                uvPointLight.intensity = 6.5 * env;
              }
            }
          }

          if (t < 23.4) {
            const p1 = snappyWindow(f, Math.round(16.6 * FPS), Math.round(23.1 * FPS));
            const p2 = snappyWindow(f, Math.round(17.3 * FPS), Math.round(23.1 * FPS));
            const p3 = snappyWindow(f, Math.round(18.0 * FPS), Math.round(23.1 * FPS));
            const p4 = snappyWindow(f, Math.round(18.7 * FPS), Math.round(23.1 * FPS));
            const p5 = snappyWindow(f, Math.round(19.4 * FPS), Math.round(23.1 * FPS));

            const ex = E.io3(seg(t, 16.1, 17.6)) * (1 - 0.35 * E.io3(seg(t, 21.6, 23.3)));
            const [sx, sy] = projCQ(-1.2, 0, 4.6 + 2.05 * ex);
            const [fx, fy] = projCQ(4.8, 0, 2.7 + 1.35 * ex);
            const [exP, eyP] = projCQ(-3.2, 1.4, 2.25 + 1.35 * ex);
            const [gx, gy] = projCQ(3.6, -1.6, 1.15 + 0.35 * ex);
            const [px, py] = projCQ(-4.6, -2.5, 0.5);

            drawBareLeader(fr, sx, sy, 390, 175, '聚氨酯刮刀', 'PU Squeegee', p1, { align: 'r' });
            drawBareLeader(fr, fx, fy, 1525, 255, '铝合金网框', 'Aluminum Frame', p2, { align: 'l' });
            drawBareLeader(fr, exP, eyP, 355, 435, '感光胶版', 'Emulsion Stencil', p3, { align: 'r', color: '#8AE4F0' });
            drawBareLeader(fr, gx, gy, 1515, 585, '玻璃面板', 'Glass Panel', p4, { align: 'l' });
            drawBareLeader(fr, px, py, 355, 695, '真空吸盘台', 'Vacuum Platen', p5, { align: 'r', color: '#D4C8B4' });
          } else if (t < 27.4) {
            const pM1 = snappyWindow(f, Math.round(24.0 * FPS), Math.round(27.2 * FPS));
            const pM2 = snappyWindow(f, Math.round(24.8 * FPS), Math.round(27.2 * FPS));
            const [ox, oy] = projCQ(0.0, 0.0, 1.68);
            const [bx, by] = projCQ(-3.4, 0.0, 1.78);
            drawBareLeader(fr, bx, by, 370, 240, '感光胶封死', 'Emulsion Blocked', pM1, { align: 'r', color: '#8AE4F0' });
            drawBareLeader(fr, ox, oy, 1465, 240, '微米透墨网孔', 'Open Mesh Pores', pM2, { align: 'l', color: '#FFE094' });
            drawFormulaPill(fr, W * 0.5, 765, '丝网 = 极细工业筛子', 'Mesh = Precision Industrial Sieve', pM2);
          } else {
            const pF = snappyWindow(f, Math.round(28.0 * FPS), Math.round(33.2 * FPS));
            const pU = snappyWindow(f, Math.round(31.4 * FPS), Math.round(34.2 * FPS));
            const pO = snappyWindow(f, Math.round(34.3 * FPS), Math.round(35.8 * FPS));
            const [flx, fly] = projCQ(-3.6, 0, 3.2);
            const [apx, apy] = projCQ(-1.35, 0, 2.28);
            drawBareLeader(fr, flx, fly, 385, 220, '菲林底片遮光', 'Film Positive Mask', pF, { align: 'r', color: '#B4D4F5' });
            if (pU.a > 0.01) {
              drawFormulaPill(fr, W * 0.5, 146, '365 nm 紫外光固化非图文区', '365 nm UV Cures Non-Print Zones', pU, { color: '#C8B0FF', fill: '#1A1328' });
            }
            if (pO.a > 0.01) {
              drawBareLeader(fr, apx, apy, 1475, 360, '冲洗露出透墨网孔 ✓', 'Washed Open Pores ✓', pO, { align: 'l', color: '#8CF0C4' });
            }
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (36.0 - 60.0s): 正前 180° 剖面 · 回墨 + 刮印 + 剪切变稀 ==================== */
        scene(fr, t, 36.0, 60.0, (_lt, sk) => {
          fr.sfx(36.8, 'witness_tick', { pan: -0.35 });
          fr.sfx(37.4, 'witness_tick', { pan: 0.35 });
          fr.sfx(38.0, 'witness_tick', { pan: 0.0 });
          fr.sfx(41.2, 'flood_glide', { dur: 3.8 });
          fr.sfx(49.2, 'press_stamp', {});
          fr.sfx(49.8, 'squeegee_sweep', { dur: 5.2, dir: 1.0 });
          fr.sfx(55.4, 'snap_off', {});
          fr.sfx(56.0, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          drawLayerHUD(fr, 2, '覆墨与刮印', 'Two-Stroke Cycle', '放大示意 · 正交剖面', 'Enlarged · Side Ortho', sk);

          const floodP = E.io3(seg(t, 41.2, 45.6));
          const printP = E.io3(seg(t, 49.8, 55.4));
          const pressIn = E.out3(seg(t, 49.0, 49.8));
          const pressOut = 1 - E.out3(seg(t, 55.2, 56.1));
          const press = pressIn * pressOut;

          let sqX = -3.6, sqZ = 0.28, fbX = 1.6, fbZ = 0.25, meshZ = 0.0;
          if (t < 47.0) {
            sqX = -3.8; sqZ = 0.32;
            fbX = lerp(1.6, -4.6, floodP);
            fbZ = lerp(0.30, 0.04, Math.sin(floodP * Math.PI));
            meshZ = 0.0;
          } else {
            fbX = lerp(-4.6, 2.3, E.io3(seg(t, 47.0, 48.8)));
            fbZ = 0.38;
            sqX = lerp(-3.6, 3.6, printP);
            meshZ = -0.60 * press;
            sqZ = lerp(0.32, -0.60, press);
          }

          if (need3D) {
            useThree = true;
            setOrtho(4.45, [0.0, 2.45, 22.0], [0.0, 1.95, 0.0]);
            PARTS.cut_substrate.visible = true;
            PARTS.cut_mesh_grid.visible = true;
            PARTS.cut_emulsion_block.visible = true;
            PARTS.cut_squeegee_blade.visible = true;
            PARTS.cut_squeegee_clamp.visible = true;
            PARTS.cut_flood_bar.visible = true;

            PARTS.cut_mesh_grid.position.set(0, 0, meshZ);
            PARTS.cut_emulsion_block.position.set(0, 0, meshZ);
            PARTS.cut_squeegee_blade.position.set(sqX, 0, sqZ);
            PARTS.cut_squeegee_clamp.position.set(sqX, 0, sqZ);
            PARTS.cut_flood_bar.position.set(fbX, 0, fbZ);
          }

          const [subL, subTopY] = projCQ(-2.15, -1.6, 0.80);
          const [subR] = projCQ(2.15, -1.6, 0.80);
          const [mL, mY] = projCQ(-2.15, -1.6, 1.64 + meshZ);
          const [mR] = projCQ(2.15, -1.6, 1.64 + meshZ);

          if (floodP > 0.02) {
            const floodLeadX = projCQ(fbX + 2.80, -1.6, 1.64)[0];
            const fillL = clamp(floodLeadX, mL, mR);
            const fillW = Math.max(0, mR - fillL);
            if (fillW > 2) {
              fr.rect(fillL, mY - 12, fillW, 24, { r: 4, fill: '#F4EFE4', a: 0.72 * (1 - 0.55 * printP) });
            }
            if (t < 46.5) {
              drawCutawayInkRoll(fr, floodLeadX - 18, mY - 26, 20, fade(t, 41.0, 46.2, 0.25, 0.35));
            }
          }

          if (t >= 48.8) {
            const [tipX, tipY] = projCQ(sqX + 0.02, -1.6, 1.84 + sqZ);
            if (press > 0.15) {
              drawCutawayInkRoll(fr, tipX + 24, tipY - 16, 26, press);
            }
            const depR = clamp(tipX, subL, subR);
            const depW = Math.max(0, depR - subL);
            if (depW > 2) {
              fr.rect(subL, subTopY - 13, depW, 13, { r: 3, fill: '#F7F3EA', a: 0.96 });
              fr.line(subL, subTopY - 13, subL + depW, subTopY - 13, { color: '#FFE6A8', w: 2.2, a: 0.85 });
            }
          }

          if (t < 40.8) {
            const p1 = snappyWindow(f, Math.round(36.8 * FPS), Math.round(40.5 * FPS));
            const p2 = snappyWindow(f, Math.round(37.4 * FPS), Math.round(40.5 * FPS));
            const p3 = snappyWindow(f, Math.round(38.0 * FPS), Math.round(40.5 * FPS));
            const [qx, qy] = projCQ(-3.3, -1.6, 3.6);
            const [bx, by] = projCQ(4.3, -1.6, 3.1);
            const [gx, gy] = projCQ(0.0, -1.6, 0.42);
            drawBareLeader(fr, qx, qy, 355, 195, '聚氨酯刮刀 75°', '75° PU Squeegee', p1, { align: 'r' });
            drawBareLeader(fr, bx, by, 1525, 235, '回墨刀', 'Flood Bar', p2, { align: 'l', color: '#D0DCE8' });
            drawBareLeader(fr, gx, gy, 1505, 760, '玻璃基板', 'Glass Substrate', p3, { align: 'l', color: '#B4C6D8' });
            const [dimX] = projCQ(4.8, -1.6, 1.2);
            const [, yMesh] = projCQ(4.8, -1.6, 1.56);
            const [, ySub] = projCQ(4.8, -1.6, 0.78);
            drawCadVertDim(fr, dimX + 26, yMesh, ySub, '网距 2.5 mm', '2.5 mm Gap', p3, 1);
          }

          if (t >= 41.0 && t < 47.2) {
            const pFl = snappyWindow(f, Math.round(41.2 * FPS), Math.round(46.8 * FPS));
            const [fx2, fy2] = projCQ(fbX + 2.6, -1.6, 3.8);
            drawForceArrow(fr, fx2 + 40, fy2 - 20, fx2 - 115, fy2 - 20, '#8AE4F0', pFl.a, 5.0);
            drawFormulaPill(fr, 440, 195, '第 1 步 · 回墨轻铺（无压力）', 'Step 1 · Flood Stroke (No Pressure)', pFl, { color: '#8AE4F0', fill: '#0E2026' });
          }

          if (t >= 49.0) {
            const pPr = snappyWindow(f, Math.round(49.4 * FPS), Math.round(59.6 * FPS));
            const [tx2, ty2] = projCQ(sqX + 0.4, -1.6, 3.8 + sqZ);
            if (press > 0.15) {
              drawForceArrow(fr, tx2, ty2 - 120, tx2, ty2 - 18, '#FF9B52', press, 5.2);
              drawForceArrow(fr, tx2 + 30, ty2 + 12, tx2 + 165, ty2 + 12, '#FFD479', press, 5.2);
              fr.text(L('↓ 下压 0.35 MPa', '↓ 0.35 MPa'), tx2 - 18, ty2 - 78, { font: 'sansm', size: 32, align: 'r', color: '#FFB074', a: press, shadow: 0.85 });
              fr.text(L('→ 剪切推墨', '→ Shear Push'), tx2 + 175, ty2 + 12, { font: 'sansm', size: 32, align: 'l', color: '#FFE094', a: press, shadow: 0.85 });
            }

            const pct = Math.round(printP * 100);
            const visc = press > 0.1 ? Math.round(lerp(80, 6, press)) : 80;
            const thick = (printP * 15.0).toFixed(1);
            fr.g({ a: pPr.a }, () => {
              const bx = 68, by = 138, bw = isEN() ? 465 : 415, bh = 236;
              fr.rect(bx, by, bw, bh, { r: 20, fill: '#15100B', a: 0.88 });
              fr.rect(bx, by, bw, bh, { r: 20, color: '#C89B54', w: 2.2 });
              fr.text(L('剪切变稀实时状态', 'Shear-Thinning Live'), bx + 26, by + 40, { font: isEN() ? 'sansm' : 'serif', size: 34, align: 'l', color: '#FFE094' });
              fr.line(bx + 22, by + 70, bx + bw - 22, by + 70, { color: '#6E5838', w: 1.4, a: 0.7 });
              fr.text(L(`黏度：${visc} Pa·s`, `Viscosity: ${visc} Pa·s`), bx + 26, by + 112, { font: 'mono', size: 34, align: 'l', color: visc < 20 ? '#8CF0C4' : '#E8DCC8' });
              fr.text(L(`墨厚：${thick} μm`, `Ink Film: ${thick} μm`), bx + 26, by + 158, { font: 'mono', size: 34, align: 'l', color: '#FFD479' });
              fr.text(L(`行程：${pct}%`, `Stroke: ${pct}%`), bx + 26, by + 204, { font: 'mono', size: 34, align: 'l', color: '#D4C8B4' });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (60.0 - 84.0s): 灵魂缝隙 — 零网距拉丝翻车 vs 2.5mm 回弹剥离 ==================== */
        scene(fr, t, 60.0, 84.0, (_lt, sk) => {
          fr.sfx(61.0, 'squeegee_sweep', { dur: 3.2, dir: 1.0 });
          fr.sfx(65.0, 'warn_impact', { pan: 0.0 });
          fr.sfx(70.5, 'hinge_slide', {});
          fr.sfx(72.6, 'squeegee_sweep', { dur: 4.2, dir: 1.0 });
          fr.sfx(76.8, 'snap_off', {});
          fr.sfx(79.2, 'confirm_chime', { pan: 0.0 });
          if (collecting) return;

          drawLayerHUD(fr, 3, '网距与瞬时回弹', 'Off-Contact & Snap-Off', '放大示意 · 剥离角', 'Enlarged · Peel Angle', sk);

          const isBadPhase = (t < 70.0);
          let meshZ = 0.0, sqX = -3.4, sqZ = 0.0, peelP = 0.0, badLift = 0.0;

          if (isBadPhase) {
            const sw = E.io3(seg(t, 60.8, 64.2));
            badLift = E.io3(seg(t, 64.6, 68.4));
            meshZ = lerp(-0.66, 0.42, badLift);
            sqX = lerp(-3.4, 2.2, sw);
            sqZ = meshZ + 0.04;
          } else {
            peelP = E.io3(seg(t, 72.4, 78.6));
            const press = E.out3(seg(t, 71.8, 72.4)) * (1 - E.out3(seg(t, 78.5, 79.4)));
            sqX = lerp(-3.4, 2.6, peelP);
            meshZ = lerp(0.0, -0.58, press);
            sqZ = lerp(0.28, -0.58, press);
          }

          if (need3D) {
            useThree = true;
            setOrtho(4.45, [0.4, 2.35, 22.0], [0.4, 1.85, 0.0]);
            PARTS.cut_substrate.visible = true;
            PARTS.cut_mesh_grid.visible = true;
            PARTS.cut_emulsion_block.visible = true;
            PARTS.cut_squeegee_blade.visible = true;
            PARTS.cut_squeegee_clamp.visible = true;

            PARTS.cut_mesh_grid.position.set(0, 0, meshZ);
            PARTS.cut_emulsion_block.position.set(0, 0, meshZ);
            PARTS.cut_squeegee_blade.position.set(sqX, 0, sqZ);
            PARTS.cut_squeegee_clamp.position.set(sqX, 0, sqZ);
          }

          const [subL, subTopY] = projCQ(-2.15, -1.6, 0.80);
          const [subR] = projCQ(2.15, -1.6, 0.80);
          const [, mBotY] = projCQ(-2.15, -1.6, 1.56 + meshZ);

          if (isBadPhase) {
            const sw = E.io3(seg(t, 60.8, 64.2));
            const depW = (subR - subL) * sw;
            if (depW > 2) {
              fr.rect(subL - 14 * badLift, subTopY - 14, depW + 28 * badLift, 14, { r: 5, fill: '#E8DFCF', a: 0.90 });
            }
            if (badLift > 0.04) {
              const xCtx = fr.x;
              xCtx.save();
              xCtx.strokeStyle = 'rgba(244, 238, 224, 0.88)';
              for (let k = 0; k < 9; k++) {
                const ux = lerp(subL + 24, subR - 24, k / 8);
                const sway = Math.sin(k * 2.1 + t * 3.0) * 14 * badLift;
                xCtx.lineWidth = lerp(8.5, 2.8, badLift);
                xCtx.beginPath();
                xCtx.moveTo(ux, subTopY - 8);
                xCtx.quadraticCurveTo(ux + sway, (subTopY + mBotY) * 0.5, ux + sway * 0.4, mBotY + 4);
                xCtx.stroke();
              }
              xCtx.restore();
            }

            const pBad = snappyWindow(f, Math.round(64.8 * FPS), Math.round(69.7 * FPS));
            if (pBad.a > 0.01) {
              fr.circle(W * 0.5, (subTopY + mBotY) * 0.5, 165 * pBad.s, { color: '#F55C4D', w: 4.2, a: pBad.a, glow: 14 });
              drawFormulaPill(fr, 690, 182, '0 mm 零网距：整版粘连拉丝！', '0 mm Flat: Wet Ink Strings & Smears!', pBad, { color: '#FF7E6B', fill: '#26100E' });
            }
          } else {
            const [tipX] = projCQ(sqX + 0.02, -1.6, 1.84 + sqZ);
            const [restLX, restY] = projCQ(-4.6, -1.6, 1.58);
            const [restRX] = projCQ(4.6, -1.6, 1.58);

            const depR = clamp(tipX, subL, subR);
            const depW = Math.max(0, depR - subL);
            if (depW > 2) {
              fr.rect(subL, subTopY - 13, depW, 13, { r: 2, fill: '#F7F3EA', a: 0.98 });
              fr.line(subL, subTopY - 13, subL + depW, subTopY - 13, { color: '#7CE6B8', w: 2.6, a: 0.90 });
            }

            const triA = fade(t, 71.8, 83.4, 0.25, 0.35);
            const contactX = clamp(tipX, restLX + 40, restRX - 40);
            const contactY = lerp(restY, subTopY - 14, E.out3(seg(t, 71.8, 72.5)) * (1 - E.out3(seg(t, 78.6, 79.4))));
            fr.g({ a: triA }, () => {
              fr.line(restLX, restY, contactX, contactY, { color: '#FFD479', w: 4.0, glow: 10 });
              fr.line(contactX, contactY, restRX, restY, { color: '#FFD479', w: 3.4, a: 0.72 });
              if (peelP > 0.12 && peelP < 0.96) {
                const snapX = contactX - 115;
                drawForceArrow(fr, snapX, contactY + 2, snapX, restY - 46, '#7CE6B8', triA, 4.8);
                fr.text(L('↑ 瞬时回弹', '↑ Instant Snap'), snapX - 20, restY - 54, { font: 'sansm', size: 32, align: 'r', color: '#8CF0C4', shadow: 0.85 });
              }
            });

            const pDim = snappyWindow(f, Math.round(70.5 * FPS), Math.round(83.5 * FPS));
            const [dimX] = projCQ(5.75, -1.6, 1.2);
            drawCadVertDim(fr, dimX + 26, restY, subTopY, '网距 2.5 mm', '2.5 mm Gap', pDim, 1);

            const pMath = snappyWindow(f, Math.round(74.8 * FPS), Math.round(83.5 * FPS));
            drawFormulaPill(fr, 445, 190, '张力 22 N/cm · 剥离角 3°', 'Tension 22 N/cm · Peel 3°', pMath, { color: '#FFD479', fill: '#1A130B' });

            const pOk = snappyWindow(f, Math.round(79.2 * FPS), Math.round(83.6 * FPS));
            if (pOk.a > 0.01) {
              drawFormulaPill(fr, W * 0.5, 760, '线剥离 · 边缘刀切般锐利 ✓', 'Line Peel · Razor-Sharp Edge ✓', pOk, { color: '#8CF0C4', fill: '#0E2019' });
            }
          }
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 108.0s): 目数三档实景 + 刮刀三角度同步对比 ==================== */
        scene(fr, t, 84.0, 108.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(86.2, 'step_chime', { idx: 2, pan: 0.0 });
          fr.sfx(87.6, 'step_chime', { idx: 4, pan: 0.45 });
          fr.sfx(91.0, 'confirm_chime', { pan: 0.0 });
          fr.sfx(96.6, 'hinge_slide', {});
          fr.sfx(97.8, 'squeegee_sweep', { dur: 4.8, dir: 1.0 });
          fr.sfx(102.6, 'confirm_chime', { pan: 0.0 });
          if (collecting) return;

          const isMeshPart = (t < 96.0);
          drawLayerHUD(
            fr, 4,
            isMeshPart ? '目数决定墨厚' : '刮刀角度窗口',
            isMeshPart ? 'Mesh Count Effect' : 'Squeegee Angle',
            isMeshPart ? '放大示意 · 同屏对比' : '放大示意 · 垂线基准',
            isMeshPart ? 'Enlarged · 3-Way' : 'Enlarged · Angle Ref',
            sk
          );

          if (isMeshPart) {
            const rot = Math.sin(seg(t, 84.0, 96.0) * Math.PI) * 0.24;
            if (need3D) {
              useThree = true;
              setOrtho(4.75, [0.0, 9.6, 14.5], [0.0, 0.2, 0.0]);
              PARTS.mesh_slab_120.visible = true;
              PARTS.mesh_slab_250.visible = true;
              PARTS.mesh_slab_350.visible = true;
              PARTS.mesh_slab_120.position.set(-4.35, 0, 0.4);
              PARTS.mesh_slab_250.position.set(0.0, 0, 0.4);
              PARTS.mesh_slab_350.position.set(4.35, 0, 0.4);
              PARTS.mesh_slab_120.rotation.set(rot, 0, 0.18);
              PARTS.mesh_slab_250.rotation.set(rot, 0, 0.18);
              PARTS.mesh_slab_350.rotation.set(rot, 0, 0.18);
            }

            const items = [
              { cx: -4.35, trig: 84.8, cnT: '120 目 (粗孔)', enT: '120 Mesh (Coarse)', th: '28 μm', barW: 152, cnV: '厚重 · 边缘锯齿', enV: 'Thick · Jagged Edge', col: '#FF9A68', ok: false },
              { cx:  0.00, trig: 86.2, cnT: '250 目 (主力)', enT: '250 Mesh (Ideal)',  th: '15 μm', barW: 96,  cnV: '清晰锐利 · 工业主力', enV: 'Crisp · Balanced', col: '#8CF0C4', ok: true },
              { cx:  4.35, trig: 87.6, cnT: '350 目 (极细)', enT: '350 Mesh (Fine)',   th: '8 μm',  barW: 54,  cnV: '极细字 · 易堵网', enV: 'Hairline · Clogs', col: '#E8C882', ok: false },
            ];
            items.forEach((it) => {
              const p = snappyPop(f, Math.round(it.trig * FPS));
              const [sx] = projCQ(it.cx, 0, 0.4);
              fr.g({ a: p.a }, () => {
                fr.text(L(it.cnT, it.enT), sx, 204, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 42, color: it.ok ? '#8CF0C4' : '#FFE094', shadow: 0.85 });
                const barY = 715;
                fr.rect(sx - 150, barY - 22, 300, 44, { r: 10, fill: '#1A140E', a: 0.90 });
                fr.rect(sx - 150, barY - 22, it.barW * p.p, 44, { r: 10, fill: it.col, a: 0.88 });
                fr.text(it.th, sx + 136, barY, { font: 'mono', size: 32, align: 'r', color: '#FFFFFF', shadow: 0.85 });
                fr.text(L(it.cnV, it.enV), sx, 792, { font: 'sansm', size: isEN() ? 32 : 36, color: it.ok ? '#8CF0C4' : '#E8D8C4', shadow: 0.85 });
                if (it.ok && t >= 91.0) {
                  const pc = snappyPop(f, Math.round(91.0 * FPS));
                  fr.rect(sx - 232, 156, 464, 678, { r: 24, color: '#7CE6B8', w: 3.0, a: 0.72 * pc.a });
                  drawCheck(fr, sx + 194, 204, 20, '#7CE6B8', pc.a);
                }
              });
            });
          } else {
            const sw = E.io3(seg(t, 97.6, 102.6));
            const dx = lerp(-0.85, 0.85, sw);

            if (need3D) {
              useThree = true;
              setOrtho(4.45, [0.0, 2.2, 22.0], [0.0, 1.3, 0.0]);
              CLONES.baseL.visible = true; CLONES.baseL.position.set(-4.2, 0, 0);
              PARTS.angle_base_slab.visible = true; PARTS.angle_base_slab.position.set(0.0, 0, 0);
              CLONES.baseR.visible = true; CLONES.baseR.position.set(4.2, 0, 0);

              CLONES.bladeL.visible = true;
              CLONES.bladeL.position.set(-4.2 + dx, 0, 0.48);
              CLONES.bladeL.rotation.set(0, 35 * Math.PI / 180, 0);

              PARTS.angle_blade_unit.visible = true;
              PARTS.angle_blade_unit.position.set(0.0 + dx, 0, 0.48);
              PARTS.angle_blade_unit.rotation.set(0, 15 * Math.PI / 180, 0);

              CLONES.bladeR.visible = true;
              CLONES.bladeR.position.set(4.2 + dx, 0, 0.48);
              CLONES.bladeR.rotation.set(0, 5 * Math.PI / 180, 0);
            }

            const angUnits = [
              { cx: -4.2, deg: 55, thPx: 22, cnT: '55° 过躺', enT: '55° Too Flat', cnV: '24 μm · 溢墨糊边', enV: '24 μm · Ink Bleed', col: '#FF7E6B', ok: false },
              { cx:  0.0, deg: 75, thPx: 12, cnT: '75° 黄金角', enT: '75° Sweet Spot', cnV: '15 μm · 锐利饱满', enV: '15 μm · Crisp Fill', col: '#8CF0C4', ok: true },
              { cx:  4.2, deg: 85, thPx: 5,  cnT: '85° 过立', enT: '85° Too Steep', cnV: '7 μm · 漏白发虚', enV: '7 μm · Starved Thin', col: '#FF9A68', ok: false },
            ];
            const pA = snappyPop(f, Math.round(96.8 * FPS));
            angUnits.forEach((u) => {
              const [sx, baseY] = projCQ(u.cx, -1.0, 0.42);
              const [tipX, tipY] = projCQ(u.cx + dx, -1.0, 0.48);
              const [leftX] = projCQ(u.cx - 0.85, -1.0, 0.42);

              const depW = Math.max(0, tipX - leftX);
              if (depW > 2) {
                fr.rect(leftX, baseY - u.thPx, depW, u.thPx, { r: 2, fill: u.deg === 85 ? '#C4BEB4' : '#F7F3EA', a: u.deg === 85 ? 0.65 : 0.96 });
              }

              const xCtx = fr.x;
              fr.g({ a: pA.a }, () => {
                xCtx.save();
                xCtx.strokeStyle = 'rgba(255,244,218,0.62)';
                xCtx.lineWidth = 2.0;
                xCtx.setLineDash([7, 5]);
                xCtx.beginPath();
                xCtx.moveTo(tipX, tipY);
                xCtx.lineTo(tipX + 125, tipY);
                xCtx.stroke();
                xCtx.setLineDash([]);
                xCtx.strokeStyle = u.col;
                xCtx.lineWidth = 3.2;
                xCtx.beginPath();
                xCtx.arc(tipX, tipY, 58, -u.deg * Math.PI / 180, 0);
                xCtx.stroke();
                xCtx.restore();

                fr.text(`${u.deg}°`, tipX + 76, tipY - 34, { font: 'mono', size: 34, align: 'l', color: u.col, shadow: 0.85 });
                fr.text(L(u.cnT, u.enT), sx, 204, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: u.ok ? '#8CF0C4' : '#FFE094', shadow: 0.85 });
                fr.text(L(u.cnV, u.enV), sx, 770, { font: 'sansm', size: isEN() ? 32 : 36, color: u.col, shadow: 0.85 });
                if (u.ok && t >= 102.6) {
                  const pc = snappyPop(f, Math.round(102.6 * FPS));
                  drawCheck(fr, sx + 162, 204, 20, '#7CE6B8', pc.a);
                }
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (108.0 - 126.0s): 多色套印 + 定位销纠偏 + UV 固化 ==================== */
        scene(fr, t, 108.0, 126.0, (_lt, sk) => {
          fr.sfx(109.2, 'uv_cure', { dur: 3.4 });
          fr.sfx(114.2, 'hinge_slide', {});
          fr.sfx(115.6, 'warn_impact', { pan: 0.0 });
          fr.sfx(119.2, 'press_stamp', {});
          fr.sfx(119.6, 'confirm_chime', { pan: 0.0 });
          if (collecting) return;

          drawLayerHUD(fr, 5, '固化与多色套印', 'Curing & Registration', '', '', sk);

          const uvP = seg(t, 109.0, 113.0);
          const goldDrop = E.out3(seg(t, 113.8, 115.2));
          const alignFix = E.io3(seg(t, 118.4, 119.5));
          const driftX = lerp(0.55, 0.0, alignFix);
          const driftY = lerp(-0.32, 0.0, alignFix);

          if (need3D) {
            useThree = true;
            const yaw = lerp(0.38, -0.18, seg(t, 108.0, 126.0));
            setOrtho(5.65, [19 * Math.sin(yaw), 11.4, 19 * Math.cos(yaw)], [0.0, 1.5, 0.0]);

            PARTS.vacuum_platen.visible = true;
            PARTS.reg_pin_pair.visible = true;
            PARTS.glass_panel_full.visible = true;
            PARTS.ink_graphic_white.visible = true;

            if (t < 113.8) {
              const ux = lerp(-5.0, 5.0, uvP);
              PARTS.uv_cure_head.visible = true;
              PARTS.uv_lens_strip.visible = true;
              PARTS.uv_cure_head.position.set(ux, 0, 0.1);
              PARTS.uv_lens_strip.position.set(ux, 0, 0.1);

              const env = Math.sin(clamp(uvP, 0, 1) * Math.PI);
              if (env > 0.02) {
                uvCurtain.visible = true;
                uvCurtain.position.set(ux, 2.4, 0.0);
                uvCurtain.scale.set(1.1, 2.3, 6.4);
                uvCurtainMat.opacity = 0.34 * env;
                uvPointLight.position.set(ux, 3.2, 0.0);
                uvPointLight.intensity = 7.2 * env;
              }
            } else {
              PARTS.ink_graphic_gold.visible = true;
              PARTS.ink_graphic_gold.position.set(driftX, driftY, lerp(1.2, 0.0, goldDrop));

              // 第二色网版在 113.8 - 115.6s 下压印出暖金后立刻迅速抬起退出画幅，让观众 100% 无遮挡看清错位与定位销纠偏！
              if (t < 115.7) {
                const lift = E.io3(seg(t, 114.6, 115.65));
                PARTS.screen_frame_full.visible = true;
                PARTS.emulsion_stencil_gold.visible = true;
                PARTS.screen_frame_full.position.set(driftX, driftY, 0.85 + 5.2 * lift);
                PARTS.emulsion_stencil_gold.position.set(driftX, driftY, 0.85 + 5.2 * lift);
              }
            }
          }

          if (t < 113.6) {
            const pUV = snappyWindow(f, Math.round(109.2 * FPS), Math.round(113.3 * FPS));
            drawFormulaPill(fr, 440, 190, '365 nm UV · 1.5s 交联固化', '365 nm UV · 1.5s Flash Cure', pUV, { color: '#C8B0FF', fill: '#1A1328' });
          } else if (t < 118.4) {
            const pDrift = snappyWindow(f, Math.round(115.6 * FPS), Math.round(118.2 * FPS));
            const [gx, gy] = projCQ(-1.2 + driftX, driftY, 1.42);
            if (pDrift.a > 0.01) {
              fr.circle(gx, gy, 136 * pDrift.s, { color: '#F55C4D', w: 4.2, a: pDrift.a, glow: 14 });
              drawFormulaPill(fr, W * 0.5, 178, '套印偏 0.35 mm：明显重影', '0.35 mm Drift: Visible Ghosting', pDrift, { color: '#FF7E6B', fill: '#26100E' });
            }
          } else {
            const pPin = snappyWindow(f, Math.round(119.2 * FPS), Math.round(125.6 * FPS));
            const [plx, ply] = projCQ(-4.85, 0, 1.42);
            const [prx, pry] = projCQ(4.85, 0, 1.42);
            drawBareLeader(fr, plx, ply, 330, 300, '精密定位销', 'Registration Pin', pPin, { align: 'r', color: '#8CF0C4' });
            drawBareLeader(fr, prx, pry, 1580, 300, '双销锁死', 'Dual-Pin Lock', pPin, { align: 'l', color: '#8CF0C4' });
            drawFormulaPill(fr, W * 0.5, 178, '定位精度 ±0.05 mm · 百格 5B', 'Pin Lock ±0.05 mm · 5B Bond', pPin, { color: '#8CF0C4', fill: '#0E2019' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (126.0 - 142.0s): 三工艺对照表 + 三条 DFM 红线卡 ==================== */
        scene(fr, t, 126.0, 142.0, (_lt, sk) => {
          fr.sfx(126.4, 'step_chime', { idx: 0 });
          fr.sfx(127.1, 'step_chime', { idx: 1 });
          fr.sfx(127.8, 'step_chime', { idx: 2 });
          fr.sfx(128.5, 'step_chime', { idx: 3 });
          fr.sfx(134.8, 'caliper_ping', { pitch: 'E6', pan: -0.45 });
          fr.sfx(135.4, 'caliper_ping', { pitch: 'G6', pan: 0.0 });
          fr.sfx(136.0, 'caliper_ping', { pitch: 'A6', pan: 0.45 });
          if (collecting) return;

          const isTbl = (t < 134.5);
          drawLayerHUD(fr, 6, isTbl ? '工艺选型对比' : 'DFM 避坑红线', isTbl ? 'Process Trade-Offs' : 'DFM Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 410, 880, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Screen Print', 'Pad Print', 'Laser Etch']
              : ['对比维度', '丝网印刷', '移印工艺', '喷漆镭雕'];
            const rows = isEN() ? [
              ['Surface',  'Flat / Cylinder',  '3D Complex Curves', 'Backlit Keycaps'],
              ['Ink Depth','10–30 μm (Thick)', '3–8 μm (Thin)',     'Ablated Glow'],
              ['Strength', 'High Opacity',     'Conforms to 3D',    'Never Wears Off'],
              ['Limit',    'No Step Drops',    'Small Area Only',   'Higher Unit Cost'],
            ] : [
              ['适用表面', '平面 / 规则圆柱', '复杂 3D 曲面',   '背光透光按键'],
              ['墨层厚度', '10–30 μm（最厚）','3–8 μm（较薄）', '透光无凸起'],
              ['核心优势', '遮盖力强 · 成本低','贴合异形凹凸',  '耐磨永不掉字'],
              ['主要短板', '怕台阶落差',       '图案面积受限',  '单件成本较高'],
            ];

            const pBox = snappyWindow(f, Math.round(126.2 * FPS), Math.round(134.3 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#140F0A', a: 0.92 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#C89B54', w: 2.4 });
              fr.rect(cols[1], y0 + 2, cols[2] - cols[1], hdrH + 4 * rowH - 4, { fill: '#2B2012', a: 0.62 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#241A0F', a: 0.85 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 44,
                  color: c === 1 ? '#8CF0C4' : '#FFE094',
                });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#6E5838', w: 1.5, a: 0.6 });
              }

              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((126.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#6E5838', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 4; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, {
                      font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm',
                      size: isEN() ? 34 : 38,
                      color: c === 0 ? '#F2CA78' : (c === 1 ? '#9EF5CE' : '#EDE4D6'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 134.8,
                cnT: '远离台阶凸筋', enT: 'Clear of Steps',
                cnB: '挨着台阶网布架空', enB: 'Mesh tents & blurs',
                cnG: '距台阶 ≥ 3.0 mm', enG: 'Keep ≥ 3.0 mm away',
              },
              {
                cx: 960, trig: 135.4,
                cnT: '最细线宽红线', enT: 'Min Line Width',
                cnB: '< 0.1 mm 易断线堵网', enB: '< 0.1 mm clogs mesh',
                cnG: '线宽 ≥ 0.15 mm', enG: 'Line width ≥ 0.15 mm',
              },
              {
                cx: 1570, trig: 136.0,
                cnT: '基材表面预处理', enT: 'Surface Energy',
                cnB: 'PP/PE 未处理易掉墨', enB: 'Raw PP/PE peels off',
                cnG: '达因值 ≥ 38 mN/m', enG: 'Dyne ≥ 38 mN/m',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 560, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#15100B', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#C89B54', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -218, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#FFE094' });

                fr.rect(-210, -148, 420, 148, { r: 12, fill: '#1E222A', color: '#5A5046', w: 1.6 });
                if (i === 0) {
                  fr.rect(-185, -110, 70, 92, { fill: '#4E5866' });
                  fr.rect(-115, -56, 300, 38, { fill: '#353C48' });
                  fr.line(-115, -110, 40, -58, { color: '#FF7058', w: 3.4 });
                  fr.line(40, -58, 175, -58, { color: '#7CE6B8', w: 4.5 });
                  fr.text('≥ 3.0 mm', 92, -96, { font: 'mono', size: 30, color: '#7CE6B8' });
                } else if (i === 1) {
                  const xCtx = fr.x;
                  xCtx.save();
                  xCtx.strokeStyle = '#FF7058'; xCtx.lineWidth = 3.0;
                  xCtx.setLineDash([14, 10]);
                  xCtx.beginPath(); xCtx.moveTo(-160, -88); xCtx.lineTo(-30, -88); xCtx.stroke();
                  xCtx.setLineDash([]);
                  xCtx.restore();
                  fr.text('0.08', -95, -40, { font: 'mono', size: 30, color: '#FF8470' });
                  fr.line(25, -88, 165, -88, { color: '#FFE296', w: 8.0 });
                  fr.text('≥ 0.15', 95, -40, { font: 'mono', size: 30, color: '#8CF0C4' });
                } else {
                  fr.line(-185, -46, 185, -46, { color: '#6E7A8C', w: 4.0 });
                  fr.circle(-100, -78, 30, { fill: '#FF7E6B', a: 0.85 });
                  fr.text('< 32', -100, -124, { font: 'mono', size: 28, color: '#FF8470' });
                  fr.rect(25, -62, 130, 16, { r: 8, fill: '#7CE6B8', a: 0.92 });
                  fr.text('≥ 38', 90, -104, { font: 'mono', size: 30, color: '#8CF0C4' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 32 : 35, align: 'l', color: '#F2D8D0' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#6E5838', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#7CE6B8', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 33 : 37, align: 'l', color: '#9EF5CE' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (142.0 - 156.0s): 6 行避坑总表 — 截图留着 ==================== */
        scene(fr, t, 142.0, 156.0, (_lt, sk) => {
          fr.sfx(142.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(142.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '设计速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 470 : 480, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Mesh Count',  '200–250 mesh standard; 350 mesh for fine legends'],
            ['Off-Contact', 'Keep 2–3 mm gap + ≥ 20 N/cm tension for clean snap'],
            ['Squeegee',    '75° print angle; 65–75 Shore A polyurethane blade'],
            ['Registration','Use precision pins (±0.05 mm) + flash cure per pass'],
            ['DFM Limits',  'Line width ≥ 0.15 mm; stay ≥ 3.0 mm from step walls'],
            ['Pre-Treat',   'Plasma/flame PP & PE to ≥ 38 mN/m for 5B adhesion'],
          ] : [
            ['目数选择', '常规 200–250 目最均衡；极细小字再上 350 目'],
            ['灵魂网距', '留足 2–3 mm 离网 + ≥ 20 N/cm 张力，线剥离不拉丝'],
            ['刮刀参数', '75° 黄金刮印角，聚氨酯硬度选 65–75 Shore A'],
            ['多色套印', '印完一色即 UV/热风固化，靠定位销锁死 ±0.05 mm'],
            ['图面红线', '最小线宽 ≥ 0.15 mm，图案距台阶凸筋 ≥ 3.0 mm'],
            ['附着保障', 'PP/PE 等低能塑件先火焰/等离子处理至 ≥ 38 mN/m'],
          ];

          const pBox = snappyPop(f, Math.round(142.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#130E09', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#C29D5B', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#261C11', a: 0.88 });
            fr.text(L('工艺项', 'Parameter'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（丝网印刷实战速查表）', 'Remember This — Screen Printing Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#705A38', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((142.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#6E5838', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#F2CA78' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 33 : 36, align: 'l', color: '#F6F0E4' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#7CE6B8', rp.a);
              });
            });
          });
        }, 0.35, 0.50);

        /* 统一执行 3D 单次渲染并缓存时间戳（实现一渲双混！） */
        if (need3D) {
          if (useThree) {
            renderer.render(threeScene, orthoCam);
          }
          LAST_3D_T = t;
          LAST_USE_THREE = useThree;
        }

        /* 对标标杆视频：暖棕琥珀影棚地平线光带 + 中央柔光背晕 + 1.5x 超采样 WebGL 合成 */
        fr.look.under = (!collecting) ? ((out) => {
          // 1. 标杆同款暖棕影棚台面与琥珀中心柔光池（彻底消除画面死黑发闷！）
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

          // 2. 1.5x 超采样 WebGL 模型锐利缩绘到 1920x1080 主画布
          if (useThree) {
            out.imageSmoothingEnabled = true;
            out.imageSmoothingQuality = 'high';
            out.drawImage(renderer.domElement, 0, 0, W, H);
          }
        }) : null;

        /* 底部安全区柔和暖暗保护（保留标杆通透感 + 字幕高对比） */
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
