/* ============================================================================
 * EP36 《涡旋压缩机：为什么新能源热泵与顶级空调都抛弃活塞改用双涡旋盘？》
 * EP36 "Scroll Compressors: Why EV Heat Pumps Ditched Pistons for Orbiting Spirals"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Warm-Titanium & Glacial-Teal / Molten-Amber Studio PBR + 15 CadQuery 2.8 B-Rep GLBs
 * 7-Layer Hardcore Thermal-Machinery Storytelling (156.00s @ 60 fps = 9,360 frames)
 * ============================================================================ */
(() => {
  const { film, scene, E, seg, fade, lerp, clamp } = VK;
  const dips = (t, cuts, w) => {
    const hw = w || 0.35;
    let m = 1.0;
    for (const c of cuts) {
      const d = Math.abs(t - c);
      if (d < hw) m = Math.min(m, 0.25 + 0.75 * (d / hw));
    }
    return m;
  };
  const W = 1920, H = 1080, FPS = 60, DUR = 156.0;
  const R_ORB = 0.30;
  const R_ORB_MAC = 0.375;

  const isEN = () => (window.LANG === 'en');
  const L = (cn, en) => (isEN() ? en : cn);

  /* ==================== 1. Three.js 1.5x 超采样钛银青金影棚渲染器 ==================== */
  const SS = 1.5;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(W * SS, H * SS, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.48;

  const threeScene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envSc = new THREE.Scene();
  envSc.add(new THREE.Mesh(
    new THREE.SphereGeometry(40, 24, 16),
    new THREE.MeshBasicMaterial({ color: 0x263138, side: THREE.BackSide })
  ));
  const addSoftbox = (pos, sz, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envSc.add(m);
  };
  addSoftbox([14, 18, 14], [18, 12], 0xFFF4E4);
  addSoftbox([-18, 12, 10], [16, 12], 0x9EEEF5);
  addSoftbox([2, 6, 22], [20, 12], 0xF0F8FA);
  addSoftbox([0, 14, -18], [22, 10], 0xFFE6BE);
  addSoftbox([0, -14, 6], [24, 18], 0x3D4952);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xF6FAFF, 0x323E48, 1.45));
  const keyLight = new THREE.DirectionalLight(0xFFF6EA, 2.85);
  keyLight.position.set(12, 18, 14);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x7EEEF5, 1.55);
  rimLight.position.set(-14, 10, -10);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xE8F4FA, 1.32);
  fillLight.position.set(-2, 5, 18);
  threeScene.add(fillLight);

  const coreHeatLight = new THREE.PointLight(0xFF9444, 0.0, 12, 1.6);
  threeScene.add(coreHeatLight);

  const orthoCam = new THREE.OrthographicCamera(-5, 5, 5 * H / W, -5 * H / W, 0.1, 100);
  const setOrtho = (halfH, pos, look) => {
    const asp = W / H;
    orthoCam.left = -halfH * asp; orthoCam.right = halfH * asp;
    orthoCam.top = halfH; orthoCam.bottom = -halfH;
    orthoCam.position.set(...pos);
    orthoCam.lookAt(...look);
    orthoCam.updateProjectionMatrix();
    orthoCam.updateMatrixWorld();
  };

  /* ==================== 2. 材质库与 15 个 CadQuery B-Rep 模型加载 ==================== */
  const MATS = {
    fixedSteel: new THREE.MeshStandardMaterial({ color: 0x7A8EA0, metalness: 0.86, roughness: 0.24 }),
    orbitGold: new THREE.MeshStandardMaterial({ color: 0xE6A45C, metalness: 0.88, roughness: 0.20 }),
    oldhamTeal: new THREE.MeshStandardMaterial({ color: 0x42C8D0, metalness: 0.78, roughness: 0.24 }),
    crankSteel: new THREE.MeshStandardMaterial({ color: 0xD4E2EE, metalness: 0.94, roughness: 0.16 }),
    housingAl: new THREE.MeshStandardMaterial({ color: 0x5D6D7E, metalness: 0.80, roughness: 0.30 }),
    copperCoil: new THREE.MeshStandardMaterial({ color: 0xDC7A44, metalness: 0.84, roughness: 0.28 }),
    domeCap: new THREE.MeshStandardMaterial({ color: 0x92A4B6, metalness: 0.86, roughness: 0.24 }),
    pistonIron: new THREE.MeshStandardMaterial({ color: 0x626C76, metalness: 0.74, roughness: 0.38 }),
    pistonHead: new THREE.MeshStandardMaterial({ color: 0xC8D4E0, metalness: 0.88, roughness: 0.22 }),
    ptfeSeal: new THREE.MeshStandardMaterial({ color: 0xF5F8FC, emissive: 0x42C8D0, emissiveIntensity: 0.22, metalness: 0.15, roughness: 0.32 }),
    complianceRing: new THREE.MeshStandardMaterial({ color: 0x56D8B8, metalness: 0.76, roughness: 0.26 }),
  };

  const PART_MAT_MAP = {
    fixed_scroll_wrap: MATS.fixedSteel,
    orbiting_scroll_wrap: MATS.orbitGold,
    oldham_coupling_ring: MATS.oldhamTeal,
    eccentric_crankshaft: MATS.crankSteel,
    ev_stator_motor_ring: MATS.copperCoil,
    compressor_housing_cut: MATS.housingAl,
    discharge_reed_valve: MATS.domeCap,
    piston_cylinder_cut: MATS.pistonIron,
    piston_head_block: MATS.pistonHead,
    piston_conrod: MATS.crankSteel,
    piston_valve_plate: MATS.copperCoil,
    scroll_macro_fixed: MATS.fixedSteel,
    scroll_macro_orbit: MATS.orbitGold,
    tip_seal_strip: MATS.ptfeSeal,
    compliance_back_chamber: MATS.complianceRing,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x121A22, transparent: true, opacity: 0.28 });
  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const g = gltf.scene;
        g.traverse((o) => {
          if (o.isMesh) {
            o.material = mat;
            o.geometry.computeVertexNormals();
            o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 28), edgeMat));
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
    coreHeatLight.intensity = 0;
  }

  function projCQ(x, y, z) {
    const v = new THREE.Vector3(x, z, -y);
    v.project(orthoCam);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
  }

  /* ==================== 3. 2D 工业视觉组件库 ==================== */
  let LAST_3D_T = -999;
  let LAST_USE_THREE = false;

  function snappyPop(f, fStart, dur) {
    const d = dur || 14;
    const u = clamp((f - fStart) / d);
    if (u <= 0) return { a: 0, s: 0.86, p: 0 };
    const p = 1 - Math.pow(1 - u, 3);
    const s = u < 0.72 ? lerp(0.86, 1.03, u / 0.72) : lerp(1.03, 1.0, (u - 0.72) / 0.28);
    return { a: clamp(u * 2.5), s, p };
  }

  function snappyWindow(f, fStart, fEnd) {
    if (f < fStart || f > fEnd) return { a: 0, s: 0.9, p: 0 };
    const pop = snappyPop(f, fStart, 14);
    const out = clamp((fEnd - f) / 14);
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
    x.strokeStyle = col; x.lineWidth = 3.6; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath();
    x.moveTo(cx - r * 0.55, cy + r * 0.02);
    x.lineTo(cx - r * 0.12, cy + r * 0.48);
    x.lineTo(cx + r * 0.62, cy - r * 0.42);
    x.stroke();
    x.restore();
  }

  function drawCross(fr, cx, cy, r, col, a) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.lineWidth = 3.6; x.lineCap = 'round';
    x.beginPath();
    x.moveTo(cx - r * 0.45, cy - r * 0.45); x.lineTo(cx + r * 0.45, cy + r * 0.45);
    x.moveTo(cx + r * 0.45, cy - r * 0.45); x.lineTo(cx - r * 0.45, cy + r * 0.45);
    x.stroke();
    x.restore();
  }

  function drawLayerHUD(fr, idx, cnTitle, enTitle, cnSub, enSub, a) {
    if (a <= 0.01) return;
    fr.g({ a }, () => {
      const rx = W - 46;
      for (let i = 1; i <= 7; i++) {
        const dx = rx - 150 - (7 - i) * 18;
        fr.circle(dx, 50, i === idx ? 5.2 : 3.2, {
          fill: i === idx ? '#FFD479' : (i < idx ? '#56B8C4' : '#3E4C58'),
        });
      }
      fr.text(L(`第${idx}层`, `STAGE ${idx}`), rx, 50, { font: 'mono', size: 22, align: 'r', color: '#8AE8F0' });
      fr.text(L(cnTitle, enTitle), rx, 82, { font: isEN() ? 'sansm' : 'serif', size: 24, align: 'r', color: '#F4F8FC', shadow: 0.7 });
      if (cnSub || enSub) {
        fr.text(L(cnSub, enSub), rx, 110, { font: 'sansm', size: 18, align: 'r', color: '#A4B6C6' });
      }
    });
  }

  function drawBareLeader(fr, tx, ty, lx, ly, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const col = o.color || '#FFD479';
    const font = o.font || (isEN() ? 'sansm' : 'serif');
    const size = o.size || (isEN() ? 34 : 38);
    const align = o.align || (lx >= tx ? 'l' : 'r');
    const tw = measureW(fr, text, font, size);

    let safeLx = lx;
    if (align === 'l') safeLx = Math.min(lx, W - 36 - tw);
    else if (align === 'r') safeLx = Math.max(lx, 36 + tw);
    else safeLx = clamp(lx, 36 + tw * 0.5, W - 36 - tw * 0.5);

    const endX = lerp(tx, safeLx, pop.p);
    const endY = lerp(ty, ly, pop.p);

    fr.g({ a: pop.a }, () => {
      fr.circle(tx, ty, 6.2, { fill: col });
      fr.circle(tx, ty, 11.2, { color: col, w: 1.8, a: 0.45 });
      fr.line(tx, ty, endX, endY, { color: col, w: 2.5 });
      const textX = align === 'l' ? safeLx + 12 : (align === 'r' ? safeLx - 12 : safeLx);
      fr.g({ at: [textX, ly], s: pop.s }, () => {
        fr.text(text, 0, 0, { font, size, align, color: col, shadow: 0.92, shadowY: 3 });
      });
    });
  }

  function drawFormulaPill(fr, cx, cy, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const font = o.font || (isEN() ? 'sansm' : 'serif');
    const size = o.size || (isEN() ? 34 : 39);
    const tw = measureW(fr, text, font, size);
    const pw = Math.max(o.minW || 210, tw + 64);
    const ph = o.h || 74;
    const safeCx = clamp(cx, pw * 0.5 + 26, W - pw * 0.5 - 26);
    const col = o.color || '#FFD479';
    const fillCol = o.fill || '#14222B';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.4, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  /* ==================== 4. 双语字幕节奏表（严格单行大字） ==================== */
  const SUBTITLES = [
    // 开场钩子 (0 - 15s)
    [0.3,  3.2, '传统活塞压缩机全靠活塞疯狂往复撞击，零件几十个、噪音震天响', '往复撞击', 'Old piston compressors slam back and forth—dozens of rattling parts', 'slam back and forth'],
    [3.3,  6.2, '现代新能源汽车热泵与高端空调全抛弃活塞，换上两片蚊香般的涡旋盘', '双涡旋盘', 'Modern EV heat pumps ditched pistons for two interlocking spiral scrolls', 'spiral scrolls'],
    [6.4,  9.8, '一根进气阀片都没有，零件砍掉 70%，噪音直降 10 分贝丝滑得像电扇', '零件砍掉 70%', 'Zero suction valves, 70% fewer parts, and 10 dB quieter continuous flow', '70% fewer parts'],
    [9.9, 12.2, '更神奇的是：动涡旋盘拼命画圆挤压气体，自己却从来不旋转！', '从来不旋转', 'Even crazier: the orbiting scroll sweeps in circles without ever spinning!', 'without ever spinning'],
    [12.3,15.0, '今天拆透新能源热泵心脏：阿基米德双涡旋压缩机黑科技', '双涡旋压缩机', 'Inside Scroll Compressors: The Orbital Spiral Heart of EV Heat Pumps', 'Scroll Compressors'],

    // 第 1 层 (15 - 34s): 800V 电动涡旋压缩机五大核心模块爆炸拆解
    [15.4,19.6, '把一台 800V 新能源热泵电动涡旋压缩机剖开，核心只有五大件', '只有五大件', 'Cut open an 800V EV electric scroll compressor—just five core modules', 'five core modules'],
    [19.8,24.4, '顶部是焊死不动的静涡旋盘，下方嵌套一片完全镜像的金色动涡旋盘', '镜像动涡旋盘', 'At top sits a Fixed Scroll nested into an identical Orbiting Scroll below', 'Orbiting Scroll'],
    [24.6,29.2, '底部集成 800V 永磁电机与偏心主轴，中夹一片灵魂零件：十字滑环', '十字滑环', 'Below spins an 800V motor & eccentric shaft locked by an Oldham Ring', 'Oldham Ring'],
    [29.4,33.6, '冷媒从外圈源源不断吸入，一路被卷向中心，从顶盖排气口高压喷出', '一路卷向中心', 'Refrigerant enters the rim, spirals inward, and blasts out the center port', 'spirals inward'],

    // 第 2 层 (34 - 58s): 阿基米德双螺线实时平动挤压月牙腔
    [34.4,39.4, '切到顶视剖面，亲眼看阿基米德螺线如何不用阀片完成连续压缩！', '不用阀片连续压缩', 'Top view: watch two Archimedean spirals compress gas without any valves!', 'without any valves'],
    [39.6,44.6, '动涡旋盘每画一圈，外圈就对称咬合出一对蓝色的冷媒“月牙气腔”', '对称月牙气腔', 'Every circular orbit seals twin crescent pockets of cool gas at the outer rim', 'twin crescent pockets'],
    [44.8,50.8, '随着继续画圆，月牙腔一路往圆心收紧、体积越挤越小、温度压力飙升！', '体积越挤越小', 'As orbiting continues, each crescent shrinks inward—spiking pressure & heat!', 'shrinks inward'],
    [51.0,57.6, '外圈吸气、中圈压缩、中心排气三件事同时发生，效率狂飙 95% 以上！', '三件事同时发生', 'Suction, compression, and discharge run simultaneously—hitting 95%+ eff.!', 'run simultaneously'],

    // 第 3 层 (58 - 84s): 灵魂机构揭秘 — 十字滑环（Oldham Ring）如何锁死自转？
    [58.4,64.2, '最拍案叫绝的机构藏在底部：偏心轴拼命转，为什么动盘不会跟着自转？', '动盘绝不自转', 'How does a spinning eccentric shaft make the scroll orbit without spinning?', 'orbit without spinning'],
    [64.4,70.2, '全靠中间这片青色“十字滑环”：上下两面各带一对互成 90 度的凸键！', '互成 90 度凸键', 'Meet the cyan Oldham Coupling: two sets of keys set 90° apart top and bottom!', '90° apart'],
    [70.4,76.8, '底面只许沿 X 轴左右滑，顶面只许沿 Y 轴前后滑，合成完美的平动画圆', '完美平动画圆', 'Bottom slides strictly in X, top strictly in Y—combining into a pure circle!', 'pure circle'],
    [77.0,83.6, '像用手端着筛子画圈摇米，动盘纹丝不自转，两个螺旋壁永远严丝合缝！', '端筛子画圈平动', 'Like swirling a frying pan—zero self-spin keeps both spirals sealed tight!', 'zero self-spin'],

    // 第 4 层 (84 - 110s): 扭矩脉动波形对比 + 涡旋压缩机四大王牌优势
    [84.4,90.4, '对比力矩曲线更震撼！活塞一冲一停，扭矩剧烈尖峰脉动，震得支架发麻', '剧烈尖峰脉动', 'Compare torque curves: pistons hammer with violent pressure spikes & buzz', 'violent pressure spikes'],
    [90.6,96.8, '涡旋压缩机多腔同时接力，力矩平滑如直线，振动直降 80%、静音 10 分贝！', '振动直降 80%', 'Multi-pocket scroll torque is smooth as silk—80% less shake & −10 dB noise!', '80% less shake'],
    [97.4,103.6, '四大碾压级优势，直接让涡旋盘统治了电动车热泵与高端中央空调：', '四大碾压级优势', 'Four decisive advantages made Scrolls king of EV heat pumps & HVAC:', 'Four decisive advantages'],
    [103.8,109.6, '零件砍 70%、无进气阀高能效、超静音低振动、天生柔性抗液击不炸缸', '柔性抗液击不炸缸', '70% fewer parts, 95% eff., whisper quiet, and compliant liquid-slug safety', 'liquid-slug safety'],

    // 第 5 层 (110 - 128s): 涡旋盘的微米级秘密 — PTFE 顶封条与柔性抗液击！
    [110.4,115.6, '可万一液态冷媒没蒸发完冲进压缩腔，普通活塞会瞬间“液击”撞断连杆！', '瞬间液击撞断', 'What if liquid refrigerant floods the chamber? Pistons snap their rods fast!', 'snap their rods'],
    [115.8,119.6, '而且动静涡旋盘不碰壁怎么防漏气？靠两招微米绝技：顶封条 + 柔性退让！', '顶封条 + 柔性退让', 'Scrolls survive liquid slugs AND stay sealed via Tip Seals + Compliance!', 'Tip Seals + Compliance'],
    [119.8,127.6, '齿顶嵌自润滑 PTFE 封条贴合，遇液击动盘瞬间让开 0.5 毫米泄压保命！', '瞬间让开 0.5 毫米', 'PEEK/PTFE tip seals stop leaks, while axial/radial compliance yields 0.5 mm!', 'yields 0.5 mm'],

    // 第 6 层 (128 - 143s): 三大压缩机对照表 + 涡旋工程三红线
    [128.4,135.8, '廉价小型机用活塞，几百千瓦工业冷机用双螺杆，电动车热泵与家用高端必选涡旋', '电动车热泵必选涡旋', 'Cheap units: Piston · Mega chillers: Twin-Screw · EV Heat Pumps: Scroll', 'EV Heat Pumps: Scroll'],
    [136.2,142.6, '涡旋工程三红线：严禁反转烧盘、五轴型线死守 5 微米公差、标配背压柔性退让', '严禁反转烧盘', '3 scroll rules: never run reverse, 5 μm 5-axis CNC wrap, compliant back-seal', '5 μm 5-axis CNC'],

    // 第 7 层 (143 - 156s): 6 行避坑速查表 — 截图留着
    [143.4,149.4, '把这六条涡旋压缩机原理与新能源热泵选型硬核准则直接存好', '六条涡旋压缩机准则', 'Save these six Scroll Compressor & EV Heat Pump engineering rules', 'six Scroll Compressor'],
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
      let size = isEN() ? 64 : 74;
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
          x.fillStyle = 'rgba(0,0,0,0.80)';
          x.fillText(txt, sx + 2, cy + 4);
          x.fillStyle = col;
          x.fillText(txt, sx, cy);
        };

        if (gIdx >= 0) {
          const pre = str.slice(0, gIdx);
          const mid = str.slice(gIdx, gIdx + gold.length);
          const post = str.slice(gIdx + gold.length);
          const wPre = x.measureText(pre).width;
          const wMid = x.measureText(mid).width;
          drawSeg(pre, xStart, '#F6F9FC');
          drawSeg(mid, xStart + wPre, '#FFD479');
          drawSeg(post, xStart + wPre + wMid, '#F6F9FC');
        } else {
          drawSeg(str, xStart, '#F6F9FC');
        }
        x.restore();
      });
      return;
    }
  }

  /* ==================== 5. 异步加载全部 15 个 CadQuery GLB 并注册主影片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([n, m]) => loadPart(n, m))).then(() => {
    const CUTS = [0, 6.2, 12.2, 15.0, 24.6, 34.0, 58.0, 84.0, 97.2, 110.0, 119.6, 128.0, 136.0, 143.0, 156.0];

    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.024,
      meta: {
        episode: 'ep36_scroll_compressor',
        bilingual: true,
        bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a',
      },
      draw(fr, t) {
        const collecting = !!fr.collecting;
        const f = fr.frame;
        const need3D = (!collecting) && (Math.abs(t - LAST_3D_T) > 1e-6);
        let useThree = need3D ? false : LAST_USE_THREE;
        if (need3D) hideAllParts();

        const dip = dips(t, CUTS, 0.34);

        /* ==================== 开场钩子 (0.0 - 15.0s): 活塞撞击 vs 双涡旋平动 → 800V 电动涡旋压缩机 → 片名卡 ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.3, 'piston_clatter', { dur: 2.6 });
          fr.sfx(3.3, 'scroll_hum', { dur: 2.8 });
          fr.sfx(6.4, 'scroll_hum', { dur: 3.4 });
          fr.sfx(12.2, 'chord', { gain: 0.9 });
          if (collecting) return;

          if (t < 6.2) {
            const yaw = lerp(-0.26, 0.22, seg(t, 0.0, 6.2));
            const st = 0.44 * Math.sin(t * 14.0);
            const phi = t * 4.2;
            const ox = R_ORB_MAC * Math.cos(phi);
            const oy = R_ORB_MAC * Math.sin(phi);
            if (need3D) {
              useThree = true;
              setOrtho(4.95, [18.0 * Math.sin(yaw), 9.6, 18.0 * Math.cos(yaw)], [0.0, 1.35, 0.0]);
              PARTS.piston_cylinder_cut.visible = true; PARTS.piston_cylinder_cut.position.set(-3.6, 0, 0);
              PARTS.piston_head_block.visible = true; PARTS.piston_head_block.position.set(-3.6, 0, st);
              PARTS.piston_conrod.visible = true; PARTS.piston_conrod.position.set(-3.6, 0, st);
              PARTS.piston_valve_plate.visible = true; PARTS.piston_valve_plate.position.set(-3.6, 0, 0);

              PARTS.scroll_macro_fixed.visible = true; PARTS.scroll_macro_fixed.position.set(3.2, 0, 0.7);
              PARTS.scroll_macro_orbit.visible = true; PARTS.scroll_macro_orbit.position.set(3.2 + ox, oy, 0.7);
            }
            const pL = snappyWindow(f, Math.round(0.35 * FPS), Math.round(6.0 * FPS));
            const pR = snappyWindow(f, Math.round(3.15 * FPS), Math.round(6.0 * FPS));
            const [lx] = projCQ(-3.6, 0, 1.8);
            const [rx] = projCQ(3.2, 0, 1.4);
            drawFormulaPill(fr, lx, 148, '活塞式 · 往复猛撞 · 阀片狂响！', 'Piston: Reciprocating Slam & Clatter!', pL, { color: '#FF9478', fill: '#261414' });
            drawFormulaPill(fr, rx, 148, '涡旋式 · 平动连续压缩 · 静音 −10 dB！', 'Scroll: Continuous Orbital Squeeze (−10 dB)!', pR, { color: '#7AE8F0', fill: '#0E2428' });
            fr.g({ a: pL.a }, () => {
              fr.text(L('数十零件剧烈往复 · 脉动噪音大', 'Dozens of parts · Harsh pulsing vibration'), lx, 824, { font: 'sansm', size: 30, color: '#FFA490', shadow: 0.85 });
            });
            fr.g({ a: pR.a }, () => {
              fr.text(L('无进气阀片 · 零件砍 70% · 丝滑静音', 'Zero suction valves · 70% fewer parts'), rx, 824, { font: 'sansm', size: 30, color: '#7AE8F0', shadow: 0.85 });
            });
          } else if (t < 12.2) {
            const yaw = lerp(-0.48, 0.44, seg(t, 6.2, 12.2));
            const phi = t * 5.0;
            const ox = R_ORB * Math.cos(phi), oy = R_ORB * Math.sin(phi);
            if (need3D) {
              useThree = true;
              setOrtho(5.65, [20 * Math.sin(yaw), 8.2, 20 * Math.cos(yaw)], [0.0, 0.2, 0.0]);
              PARTS.compressor_housing_cut.visible = true;
              PARTS.ev_stator_motor_ring.visible = true;
              PARTS.eccentric_crankshaft.visible = true; PARTS.eccentric_crankshaft.rotation.set(0, 0, phi);
              PARTS.oldham_coupling_ring.visible = true; PARTS.oldham_coupling_ring.position.set(ox * 0.5, 0, 0);
              PARTS.orbiting_scroll_wrap.visible = true; PARTS.orbiting_scroll_wrap.position.set(ox, oy, 0);
              PARTS.fixed_scroll_wrap.visible = true;
              PARTS.discharge_reed_valve.visible = true;
            }
            const pMod = snappyWindow(f, Math.round(6.45 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 138, '800V 新能源热泵电动涡旋压缩机 · 95%+ 容积效率！', '800V EV Heat-Pump Electric Scroll Compressor · 95%+ Eff.!', pMod, { color: '#FFD479', fill: '#1F180E' });
          } else {
            const pT = snappyWindow(f, Math.round(12.2 * FPS), Math.round(15.0 * FPS));
            fr.g({ a: pT.a, s: pT.s, at: [W * 0.5, H * 0.45] }, () => {
              fr.text(L('涡旋压缩机黑科技', 'SCROLL COMPRESSORS'), 0, -40, {
                font: 'serif', size: isEN() ? 98 : 114, track: 6, color: '#F6FAFC', shadow: 0.9,
              });
              fr.line(-380, 48, 380, 48, { color: '#FFD479', w: 2.6, a: 0.85 });
              fr.text(L('阿基米德双螺线 · 十字滑环防自转 · 柔性抗液击', 'Archimedean Dual Spirals · Oldham Ring · Liquid-Slug Proof'), 0, 114, {
                font: 'sansm', size: isEN() ? 34 : 40, track: 2, color: '#8AE8F0', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 800V 电动涡旋压缩机五大核心模块爆炸拆解 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(17.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(18.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(19.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(20.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(21.2, 'witness_tick', { pan: 0.0 });
          fr.sfx(25.2, 'scroll_hum', { dur: 3.6 });
          fr.sfx(30.0, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '涡旋压缩机五大核心', '5 Core Scroll Modules', '', '', sk);

          const ex = (t < 24.6)
            ? E.io3(seg(t, 15.4, 18.2))
            : lerp(1.0, 0.0, E.io3(seg(t, 24.6, 28.4)));
          const yaw = lerp(0.45, 0.16, seg(t, 15.0, 34.0));
          const phi = t * 4.5;
          const ox = R_ORB * Math.cos(phi), oy = R_ORB * Math.sin(phi);

          if (need3D) {
            useThree = true;
            setOrtho(6.45, [22 * Math.sin(yaw), 8.8, 22 * Math.cos(yaw)], [0.0, 0.45, 0.0]);
            PARTS.compressor_housing_cut.visible = true;
            PARTS.discharge_reed_valve.visible = true; PARTS.discharge_reed_valve.position.set(0, 0, 1.55 * ex);
            PARTS.fixed_scroll_wrap.visible = true; PARTS.fixed_scroll_wrap.position.set(0, 0, 0.85 * ex);
            PARTS.orbiting_scroll_wrap.visible = true; PARTS.orbiting_scroll_wrap.position.set(ox, oy, 0.0);
            PARTS.oldham_coupling_ring.visible = true; PARTS.oldham_coupling_ring.position.set(ox * 0.5, 0, -0.75 * ex);
            PARTS.eccentric_crankshaft.visible = true; PARTS.eccentric_crankshaft.position.set(0, 0, -1.25 * ex); PARTS.eccentric_crankshaft.rotation.set(0, 0, phi);
            PARTS.ev_stator_motor_ring.visible = true; PARTS.ev_stator_motor_ring.position.set(0, 0, -1.25 * ex);
          }

          if (t < 24.6) {
            const p1 = snappyWindow(f, Math.round(17.2 * FPS), Math.round(24.2 * FPS));
            const p2 = snappyWindow(f, Math.round(18.2 * FPS), Math.round(24.2 * FPS));
            const p3 = snappyWindow(f, Math.round(19.2 * FPS), Math.round(24.2 * FPS));
            const p4 = snappyWindow(f, Math.round(20.2 * FPS), Math.round(24.2 * FPS));
            const p5 = snappyWindow(f, Math.round(21.2 * FPS), Math.round(24.2 * FPS));

            const [dX, dY] = projCQ(1.8, 0.0, 2.7 + 1.55 * ex);
            const [fX, fY] = projCQ(-2.1, 0.0, 1.85 + 0.85 * ex);
            const [oX, oY] = projCQ(2.1, 0.0, 0.75);
            const [rX, rY] = projCQ(-1.9, 0.0, -0.35 - 0.75 * ex);
            const [mX, mY] = projCQ(2.2, 0.0, -1.85 - 1.25 * ex);

            drawBareLeader(fr, dX, dY, 1425, 195, '顶部高压排气盖', 'High-Pressure Discharge Cap', p1, { align: 'l', color: '#FF9E64' });
            drawBareLeader(fr, fX, fY, 440, 270, '固定静涡旋盘 (Fixed Scroll)', 'Fixed Spiral Scroll', p2, { align: 'r', color: '#D0DCE8' });
            drawBareLeader(fr, oX, oY, 1445, 440, '平动金涡旋盘 (不自转！)', 'Orbiting Scroll (No Spin!)', p3, { align: 'l', color: '#FFD479' });
            drawBareLeader(fr, rX, rY, 435, 595, '防自转十字滑环 (Oldham)', 'Oldham Anti-Spin Ring', p4, { align: 'r', color: '#7AE8F0' });
            drawBareLeader(fr, mX, mY, 1430, 740, '800V 电机 + 偏心主轴', '800V Motor & Eccentric Shaft', p5, { align: 'l', color: '#FFA874' });
          } else {
            const pRun = snappyWindow(f, Math.round(25.2 * FPS), Math.round(33.5 * FPS));
            drawFormulaPill(fr, W * 0.5, 144, '外圈冷吸气 → 月牙腔旋进加压 → 中心高温高压直喷！', 'Cool Rim Suction → Orbital Crescent Squeeze → Hot Center Blast!', pRun, { color: '#FFD479', fill: '#1F180E' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 顶视阿基米德双螺线实时平动挤压月牙气腔 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'scroll_hum', { dur: 4.5 });
          fr.sfx(45.0, 'caliper_ping', { pitch: 'E6', pan: 0.3 });
          fr.sfx(51.4, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '阿基米德双螺线连续压缩', 'Live Orbital Crescent Squeeze', '外吸 · 中压 · 芯排同步', '3 Phases Simultaneously', sk);

          const phi = (t - 34.0) * 2.6;
          const ox = R_ORB_MAC * Math.cos(phi), oy = R_ORB_MAC * Math.sin(phi);
          if (need3D) {
            useThree = true;
            // 左半屏俯视 3D 双涡旋实时平动啮合，右侧展示清晰三阶段压比看板！
            setOrtho(4.65, [2.15, 16.5, 5.2], [2.15, 0.5, 0.0]);
            PARTS.scroll_macro_fixed.visible = true;
            PARTS.scroll_macro_orbit.visible = true;
            PARTS.scroll_macro_orbit.position.set(ox, oy, 0.0);
            coreHeatLight.position.set(0, 1.5, 0);
            coreHeatLight.intensity = 6.5 * (0.7 + 0.3 * Math.sin(phi * 2.0));
          }

          // 冷媒气体粒子从外圈（青蓝低温）沿螺旋一路向圆心收紧升温（橙红高压）！
          for (let k = 0; k < 2; k++) {
            const ph = ((t * 0.32 + k * 0.5) % 1.0);
            const th = lerp(4.1 * Math.PI, 0.7 * Math.PI, ph);
            const r = 0.22 * th;
            const sgn = k === 0 ? 1 : -1;
            const [gx, gy] = projCQ(sgn * r * Math.cos(th), sgn * r * Math.sin(th), 0.7);
            const col = ph < 0.35 ? '#7AE8F0' : (ph < 0.72 ? '#FFD479' : '#FF6844');
            fr.glow(gx, gy, 56 - ph * 18, col, 0.52);
            fr.circle(gx, gy, 11 - ph * 3, { fill: col, a: 0.90 });
          }
          const [cx, cy] = projCQ(0, 0, 0.9);
          fr.glow(cx, cy, 85, '#FF7638', 0.45 + 0.25 * Math.sin(phi * 2.0));

          const stage = t < 41.5 ? 1 : (t < 49.5 ? 2 : 3);
          const cards = [
            { id: 1, y: 195, col: '#7AE8F0', cnT: '01 外圈低温吸气 (Suction)', enT: '01 Outer Rim Suction', cnD: '动盘平动打开外缘入口 · 无需进气阀片零压损', enD: 'Orbit opens rim intake cleanly — zero valve loss' },
            { id: 2, y: 395, col: '#FFD479', cnT: '02 月牙气腔旋进挤压 (Squeeze)', enT: '02 Shrinking Crescent Pockets', cnD: '对称双月牙一路向圆心收紧 · 容积暴减压力飙升', enD: 'Twin crescents tighten inward — boosting pressure' },
            { id: 3, y: 595, col: '#FF9468', cnT: '03 中心高温高压直排 (Discharge)', enT: '03 Center High-P Discharge', cnD: '高压热气从正中圆孔持续喷出 · 三阶段永不停歇！', enD: 'Hot compressed gas blasts from center nonstop!' },
          ];
          cards.forEach((s) => {
            const active = (s.id === stage) || (t >= 51.0);
            const bx = 1090, bw = 765, bh = 166;
            fr.g({ a: active ? 1.0 : 0.42 }, () => {
              fr.rect(bx, s.y, bw, bh, { r: 18, fill: active ? '#15222C' : '#0F171E', a: 0.94 });
              fr.rect(bx, s.y, bw, bh, { r: 18, color: active ? s.col : '#445664', w: active ? 3.0 : 1.5 });
              fr.text(L(s.cnT, s.enT), bx + 32, s.y + 56, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 37, align: 'l', color: active ? s.col : '#9CB0BE' });
              fr.text(L(s.cnD, s.enD), bx + 32, s.y + 114, { font: 'sansm', size: isEN() ? 26 : 30, align: 'l', color: active ? '#F2F7FA' : '#7E92A0' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 十字滑环 (Oldham Ring) 防自转神级机构 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.4, 'step_chime', { idx: 0 });
          fr.sfx(70.4, 'hinge_slide', {});
          fr.sfx(77.2, 'confirm_chime', {});
          if (collecting) return;

          const step = t < 64.4 ? 1 : (t < 70.4 ? 2 : (t < 77.0 ? 3 : 4));
          drawLayerHUD(fr, 3, '防自转灵魂：十字滑环', 'Oldham Anti-Spin Ring', '动盘画圆为何不自转？', 'Pure Circular Translation', sk);

          const phi = (t - 58.0) * 3.2;
          const ox = R_ORB * Math.cos(phi), oy = R_ORB * Math.sin(phi);
          const yaw = lerp(-0.35, 0.35, seg(t, 58.0, 84.0));
          if (need3D) {
            useThree = true;
            setOrtho(4.65, [2.15 + 15.5 * Math.sin(yaw), 6.2, 15.5 * Math.cos(yaw)], [2.15, 0.1, 0.0]);
            PARTS.orbiting_scroll_wrap.visible = true;
            PARTS.orbiting_scroll_wrap.position.set(ox, oy, 0.75);
            PARTS.oldham_coupling_ring.visible = true;
            PARTS.oldham_coupling_ring.position.set(ox * 0.5, 0, -0.05);
            PARTS.eccentric_crankshaft.visible = true;
            PARTS.eccentric_crankshaft.position.set(0, 0, -0.65);
            PARTS.eccentric_crankshaft.rotation.set(0, 0, phi);
          }

          const steps = [
            { id: 1, y: 175, col: '#FFA874', cnT: '01 偏心曲轴画圆甩动', enT: '01 Eccentric Crankpin Drive', cnD: '主轴高速旋转，偏心销带动动涡旋盘中心画圆', enD: 'Offset crankpin pushes scroll center in a circle' },
            { id: 2, y: 335, col: '#7AE8F0', cnT: '02 十字滑环 90° 正交双键', enT: '02 90° Orthogonal Oldham Keys', cnD: '环体上下两面凸键互相垂直，彻底锁死旋转自由度', enD: 'Perpendicular top & bottom keys kill all rotation' },
            { id: 3, y: 495, col: '#FFD479', cnT: '03 X 滑 + Y 滑 = 完美平动', enT: '03 X-Slide + Y-Slide = Pure Orbit', cnD: '底键沿 X 滑、顶键沿 Y 滑，合成 0° 自转圆周平动', enD: 'Decoupled X & Y sliding yields zero-spin orbit' },
            { id: 4, y: 655, col: '#6AF0D0', cnT: '04 双螺旋永不打架零磨损', enT: '04 Sealed Spirals Never Clash', cnD: '像端筛子摇米，螺旋壁始终微米贴合连续压气！', enD: 'Like swirling a pan—walls track within microns!' },
          ];
          steps.forEach((s) => {
            const active = (s.id === step);
            const bx = 1085, bw = 770, bh = 136;
            fr.g({ a: active ? 1.0 : 0.40 }, () => {
              fr.rect(bx, s.y, bw, bh, { r: 18, fill: active ? '#15222C' : '#0F171E', a: 0.94 });
              fr.rect(bx, s.y, bw, bh, { r: 18, color: active ? s.col : '#445664', w: active ? 3.0 : 1.5 });
              fr.text(L(s.cnT, s.enT), bx + 30, s.y + 48, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 36, align: 'l', color: active ? s.col : '#9EB2C0' });
              fr.text(L(s.cnD, s.enD), bx + 30, s.y + 98, { font: 'sansm', size: isEN() ? 26 : 30, align: 'l', color: active ? '#F2F7FA' : '#7E92A0' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 扭矩脉动波形对比 + 涡旋压缩机四大优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isWave = (t < 97.2);
          drawLayerHUD(fr, 4, isWave ? '振动直降 80% 秘密' : '涡旋压缩机四大优势', isWave ? '−80% Torque Vibration' : '4 Core Scroll Advantages', '', '', sk);

          if (isWave) {
            const cols2 = [
              {
                cx: 525, trig: 84.8, col: '#FF9478', isScroll: false,
                cnT: '活塞式：剧烈脉动尖峰扭矩', enT: 'Piston: Harsh Torque Spikes',
                cnM: '单腔间歇猛压 → 每转两次暴力冲击波', enM: 'Intermittent slams hammer bearings twice per rev',
                cnA: '× 噪音震耳 · 电机电流波动大 · 支架狂抖', enA: '× Loud clatter · High vibration & wear',
              },
              {
                cx: 1395, trig: 88.2, col: '#7AE8F0', isScroll: true,
                cnT: '涡旋式：丝滑平滑连续扭矩', enT: 'Scroll: Silky Smooth Torque',
                cnM: '三对月牙腔错峰接力 → 力矩脉动暴降 80%！', enM: 'Overlapping pockets cut torque ripple by 80%!',
                cnA: '✓ 噪音直降 10 dB · 新能源静谧座舱标配', enA: '✓ 10 dB quieter · Whisper EV cabin comfort',
              },
            ];
            cols2.forEach((c) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 800, ch = 540, cy = 485;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#121B22', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: c.col, w: 2.4 });
                fr.text(L(c.cnT, c.enT), 0, -206, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: c.col });
                fr.line(-cw * 0.43, -158, cw * 0.43, -158, { color: '#3F5464', w: 1.5, a: 0.65 });

                fr.rect(-320, -130, 640, 215, { r: 12, fill: '#0A1016', color: '#344956', w: 1.6 });
                const x = fr.x;
                x.save();
                x.strokeStyle = 'rgba(130,175,195,0.16)'; x.lineWidth = 1.2;
                for (let gy = -80; gy <= 60; gy += 45) {
                  x.beginPath(); x.moveTo(-300, gy); x.lineTo(300, gy); x.stroke();
                }
                x.strokeStyle = c.col; x.lineWidth = 4.8; x.lineCap = 'round';
                x.beginPath();
                for (let i = 0; i <= 120; i++) {
                  const u = i / 120;
                  const px = lerp(-295, 295, u);
                  let py;
                  if (!c.isScroll) {
                    const s = Math.sin(u * Math.PI * 6.0);
                    py = 42 - Math.pow(Math.max(0, s), 2.2) * 86 + Math.sin(u * 38) * 7;
                  } else {
                    py = -8 + Math.sin(u * Math.PI * 8.0) * 12;
                  }
                  if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
                }
                x.stroke();
                x.restore();
                fr.text(c.isScroll ? L('极低力矩波动 (−80% 振动)', 'Flat Torque Ripple (−80% Shake)') : L('剧烈冲击尖峰 (High Ripple)', 'Violent Torque Spikes'), 0, -104, { font: 'sansm', size: 24, color: c.col, shadow: 0.9 });

                fr.text(L(c.cnM, c.enM), 0, 134, { font: 'sansm', size: isEN() ? 27 : 32, color: '#F0F7FA' });
                fr.text(L(c.cnA, c.enA), 0, 198, { font: 'sansm', size: isEN() ? 27 : 32, color: c.col });
              });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '零件暴减 70% · 无进气阀', enT: '70% Fewer Parts · No Valves', cnD: '取消活塞环、连杆与脆弱进气阀片，可靠性飙升', enD: 'Eliminates piston rings, rods & brittle intake reeds', cnS: '设计寿命轻松突破 15 年以上', enS: 'Easily runs 15+ years trouble-free', col: '#FFD479' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '容积效率破 95% · 极省电', enT: '95%+ Volumetric Efficiency', cnD: '零余隙容积反复膨胀，新能源冬季热泵多跑 15% 续航', enD: 'Zero re-expansion waste boosts winter EV heat-pump COP', cnS: '同冷量耗电比老活塞省 20%+', enS: 'Cuts power draw 20%+ vs. pistons', col: '#7AE8F0' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '噪音骤降 10 dB · 丝滑静音', enT: '−10 dB Whisper-Quiet Cabin', cnD: '多月牙腔连续接力无气阀拍击，电动车静止几乎无声', enD: 'Continuous compression kills harsh valve slap noise', cnS: '800V 变频转速宽至 8,000 RPM', enS: 'Wide inverter range up to 8,000 RPM', col: '#6AF0D0' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '轴向/径向柔性退让抗液击', enT: 'Compliant Liquid-Slug Proof', cnD: '遇液态冷媒回流，动涡旋盘瞬间退让泄压绝不炸缸', enD: 'Scroll separates 0.5 mm on liquid slugs—zero shatter!', cnS: '极端低温热泵工况稳如磐石', enS: 'Bulletproof in freezing −20 °C heat pumps', col: '#FFA874' },
            ];
            advs.forEach((a) => {
              const pop = snappyPop(f, Math.round(a.trig * FPS));
              const cw = 800, ch = 280;
              fr.g({ at: [a.cx, a.cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, fill: '#121B22', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, color: a.col, w: 2.4 });
                fr.text(a.tag, -cw * 0.5 + 48, -74, { font: 'mono', size: 46, align: 'l', color: a.col });
                fr.text(L(a.cnT, a.enT), -cw * 0.5 + 132, -74, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 43, align: 'l', color: '#F6FAFC' });
                fr.line(-cw * 0.44, -22, cw * 0.44, -22, { color: '#3F5464', w: 1.5, a: 0.65 });
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: '#DCE8F0' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 微米级密封绝技（PTFE 顶封条 + 柔性抗液击背压腔） ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'warn_impact', {});
          fr.sfx(119.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 5, '顶封条与柔性抗液击绝技', 'Tip Seals & Compliance', '微米密封兼顾保命泄压', 'Tight Seal + Slug Escape', sk);

          const isFix = (t >= 119.6);
          const yaw5 = lerp(-0.38, 0.38, seg(t, 110.0, 128.0));
          const lift = isFix ? 0.35 + 0.14 * Math.sin(t * 4.5) : 0.10;
          if (need3D) {
            useThree = true;
            setOrtho(4.85, [18.5 * Math.sin(yaw5), 8.2, 18.5 * Math.cos(yaw5)], [0.0, 0.65, 0.0]);
            PARTS.scroll_macro_orbit.visible = true;
            PARTS.tip_seal_strip.visible = true;
            PARTS.tip_seal_strip.position.set(0, 0, lift);
            PARTS.compliance_back_chamber.visible = true;
            PARTS.compliance_back_chamber.position.set(0, 0, isFix ? -0.35 : 0.0);
          }

          if (!isFix) {
            const p1 = snappyWindow(f, Math.round(110.4 * FPS), Math.round(119.3 * FPS));
            drawFormulaPill(fr, W * 0.5, 146, '难题：间隙太大会漏气降效 · 锁死遇液态回流瞬间炸毁！', 'Challenge: Loose Gap Leaks Gas — Rigid Lock Shatters on Liquid!', p1, { color: '#FF9478', fill: '#281414' });
            const [tX, tY] = projCQ(1.8, 0.0, 1.50);
            const [bX, bY] = projCQ(-1.8, 0.0, -0.75);
            drawBareLeader(fr, tX, tY, 1435, 360, '齿顶间隙超 20 μm → 高压冷媒倒窜', '>20 μm Tip Gap → Back-Leakage Loss', p1, { align: 'l', color: '#FF9478' });
            drawBareLeader(fr, bX, bY, 430, 620, '不可压缩液滴闯入 → 刚性结构脆断', 'Liquid Slug Impact → Rigid Fracture', p1, { align: 'r', color: '#FFD479' });
          } else {
            const p2 = snappyWindow(f, Math.round(119.6 * FPS), Math.round(127.7 * FPS));
            drawFormulaPill(fr, W * 0.5, 146, '绝技：PEEK/PTFE 自润滑顶封条 + 背压腔 0.5 mm 柔性退让！', 'Solution: Self-Lube PTFE Tip Seal + 0.5 mm Compliant Escape!', p2, { color: '#7AE8F0', fill: '#0E2428' });
            const [tX, tY] = projCQ(1.8, 0.0, 1.55 + lift);
            const [bX, bY] = projCQ(-1.8, 0.0, -1.05);
            drawBareLeader(fr, tX, tY, 1435, 340, '螺旋 PTFE 顶封条 · 零泄漏贴合', 'PTFE Spiral Tip Seal · Zero Leak', p2, { align: 'l', color: '#7AE8F0' });
            drawBareLeader(fr, bX, bY, 430, 620, '背压腔柔性托浮 · 遇液击秒退保命', 'Back-Pressure Float · Safe Slug Yield', p2, { align: 'r', color: '#6AF0D0' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三大压缩机对照表 + 涡旋工程三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '三大压缩机路线对比' : '涡旋压缩机三红线', isTbl ? 'Compressor Trade-Offs' : 'Scroll Design Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Orbital Scroll', 'Reciprocating Piston', 'Twin-Screw']
              : ['对比维度', '双涡旋式 Scroll', '传统活塞式 Piston', '工业双螺杆 Screw'];
            const rows = isEN() ? [
              ['Moving Parts', '70% Fewer (No Valves)', 'Dozens (Rings/Rods)',  'Low (Helical Rotors)'],
              ['Noise / Vibe', '−10 dB Whisper Quiet',  'Harsh Pulsing Slam',   'Medium-Low Hum'],
              ['Liquid Slug',  'Compliant Yield (Safe)','Breaks Valves / Rods', 'High Tolerance'],
              ['Best Use',     'EV Heat Pumps / HVAC',  'Small Fridges / Air',  'Mega Factory Chillers'],
            ] : [
              ['运动零件',   '猛砍 70%（无进气阀）',  '数十个（阀片连杆）',   '少（阴阳转子）'],
              ['噪音振动',   '静音 −10 dB 丝滑平稳',  '往复撞击抖动刺耳',     '中低频工业轰鸣'],
              ['抗液击性',   '柔性退让不炸缸（强）',  '极易撞断阀片连杆',     '较强（重载型）'],
              ['最佳战场',   '电动车热泵 / 顶级空调', '小冰箱 / 便携打气泵',  '大型商场工业冷机'],
            ];

            const pBox = snappyWindow(f, Math.round(128.2 * FPS), Math.round(135.8 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#121B22', a: 0.94 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#FFD479', w: 2.4 });
              fr.rect(cols[1], y0 + 2, cols[2] - cols[1], hdrH + 4 * rowH - 4, { fill: '#142A30', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#1A252E', a: 0.90 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40,
                  color: c === 1 ? '#7AE8F0' : '#FFE094',
                });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#3F5464', w: 1.5, a: 0.6 });
              }

              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((128.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#3F5464', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 4; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, {
                      font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm',
                      size: isEN() ? 30 : 34,
                      color: c === 0 ? '#FFE094' : (c === 1 ? '#8AF0F6' : '#EDF4F8'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 136.4,
                cnT: '严禁逆相反转烧毁', enT: 'Never Run in Reverse',
                cnB: '三相接反抽真空干磨瞬间抱死', enB: 'Reverse phase draws vacuum & fries',
                cnG: '标配相序保护 + 止回阀防倒转', enG: 'Phase relay + check valve lock',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '五轴精铣型线 ≤ 5 μm', enT: '5-Axis CNC Wrap ≤ 5 μm',
                cnB: '阿基米德螺线偏 20 μm 效率暴跌', enB: '20 μm spiral error ruins COP',
                cnG: '恒温五轴精铣 + 三坐标全检配对', enG: '5-axis CNC + CMM profile match',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '耐高温 POE 绝缘冷冻油', enT: 'Dielectric POE Oil for EVs',
                cnB: '普通润滑油导电引发 800V 漏电', enB: 'Standard oil shorts 800V stator',
                cnG: '高绝缘 POE 油同步润滑与冷电机', enG: 'High-ohm POE cools 800V motor',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#121B22', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#FFD479', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 38, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#19242C', color: '#455866', w: 1.6 });
                if (i === 0) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#281614', color: '#FF9478', w: 2.8 });
                  fr.text('FWD Orbit Only', 0, -72, { font: 'mono', size: 28, color: '#FFA48C' });
                } else if (i === 1) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#112A30', color: '#7AE8F0', w: 2.8 });
                  fr.text('5-Axis ≤ 5 μm', 0, -72, { font: 'mono', size: 28, color: '#8AF0F6' });
                } else {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#122A22', color: '#6AF0D0', w: 2.8 });
                  fr.text('800V POE Oil', 0, -72, { font: 'mono', size: 28, color: '#7CF8DC' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#3F5464', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#7AE8F0', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#8AF0F6' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '涡旋压缩机速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Dual Spirals', 'Fixed + 180° Orbiting Archimedean wraps squeeze twin crescent pockets'],
            ['Oldham Ring',  '90° orthogonal keys block self-spin → pure circular translation only'],
            ['Continuous',   'Suction, squeeze & discharge run simultaneously → 95%+ eff. & −10 dB'],
            ['70% Simpler',  'Eliminates piston rings, rods & intake valves → 15+ year reliability'],
            ['Slug Proof',   'PTFE tip seals + axial/radial compliance yield 0.5 mm on liquid slugs'],
            ['3 Red Lines',  'Block reverse spin, 5 μm 5-axis CNC wraps, dielectric POE oil for 800V'],
          ] : [
            ['双涡旋挤压', '动静双阿基米德螺线咬合出对称月牙腔，由外向心连续加压喷出'],
            ['十字滑环',   '90° 正交双键彻底锁死动盘自转，把偏心旋转化为完美平动画圆'],
            ['静音高效',   '吸气/压缩/排气三阶同步无间歇，容积效率破 95%、噪音直降 10 dB'],
            ['极简可靠',   '砍掉 70% 运动零件与脆弱进气阀片，轻松服役 15 年以上'],
            ['柔性抗液击', '齿顶 PTFE 封条零泄漏 + 背压腔遇液击瞬间让开 0.5 mm 绝不炸缸'],
            ['三条红线',   '严禁逆相反转、五轴精铣型线 ≤ 5 μm、800V 必用高绝缘 POE 冷冻油'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#121B22', a: 0.94 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#FFD479', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#1A2630', a: 0.90 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（涡旋压缩机与新能源热泵实战速查表）', 'Remember This — Scroll Compressor Engineering Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#3F5464', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#3F5464', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#FFD479' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 30 : 34, align: 'l', color: '#F2F8FC' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#7AE8F0', rp.a);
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

        /* 钛银青金冷热影棚地平线光带 + 中央柔光背晕 + 1.5x 超采样 WebGL 合成 */
        fr.look.under = (!collecting) ? ((out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(16, 22, 28, 0.42)');
          bgG.addColorStop(0.42, 'rgba(30, 44, 54, 0.58)');
          bgG.addColorStop(0.54, 'rgba(42, 60, 72, 0.68)');
          bgG.addColorStop(0.76, 'rgba(26, 38, 46, 0.54)');
          bgG.addColorStop(1.00, 'rgba(13, 18, 23, 0.48)');
          out.fillStyle = bgG;
          out.fillRect(0, 0, W, H);

          const halo = out.createRadialGradient(W * 0.5, H * 0.47, 40, W * 0.5, H * 0.47, 760);
          halo.addColorStop(0.0, `rgba(122, 232, 240, ${0.18 * dip})`);
          halo.addColorStop(0.55, `rgba(218, 168, 92, ${0.12 * dip})`);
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
          drawBilingualSub(fr, t);
        }
      },
    });

    window.READY = true;
  });
})();
