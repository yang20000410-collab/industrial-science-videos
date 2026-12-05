/* ============================================================================
 * EP42 《热等静压 HIP 与粉末冶金：1200℃ + 2000 倍大气压，如何抹掉金属内部最后 0.1% 微孔？》
 * EP42 "Hot Isostatic Pressing (HIP): Healing Internal Metal Pores at 2,000 Bar"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * High-Pressure Argon-Cyan & Furnace-Forge-Amber / Brushed-Titanium Studio PBR + 15 CadQuery 2.8 B-Rep GLBs
 * 7-Layer Hardcore Aerospace Metallurgy Storytelling (156.00s @ 60 fps = 9,360 frames)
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

  const isEN = () => (window.LANG === 'en');
  const L = (cn, en) => (isEN() ? en : cn);

  /* ==================== 1. Three.js 1.5x 超采样高压氩蓝炽炉影棚渲染器 ==================== */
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
    new THREE.MeshBasicMaterial({ color: 0x1E2836, side: THREE.BackSide })
  ));
  const addSoftbox = (pos, sz, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envSc.add(m);
  };
  addSoftbox([14, 18, 14], [18, 12], 0xFFF2E0);
  addSoftbox([-18, 12, 10], [16, 12], 0x9AD8FF);
  addSoftbox([2, 6, 22], [20, 12], 0xEAF4FF);
  addSoftbox([0, 14, -18], [22, 10], 0xFFD8A8);
  addSoftbox([0, -14, 6], [24, 18], 0x344252);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xF0F7FF, 0x283546, 1.45));
  const keyLight = new THREE.DirectionalLight(0xFFF4E4, 2.85);
  keyLight.position.set(12, 18, 14);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x78D8FF, 1.65);
  rimLight.position.set(-14, 10, -10);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xDEECFF, 1.32);
  fillLight.position.set(-2, 5, 18);
  threeScene.add(fillLight);

  const furnaceLight = new THREE.PointLight(0xFF7A28, 0.0, 12, 1.6);
  threeScene.add(furnaceLight);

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
    yokeSteel: new THREE.MeshStandardMaterial({ color: 0x4C5C70, metalness: 0.82, roughness: 0.30 }),
    vesselSteel: new THREE.MeshStandardMaterial({ color: 0x7A90A8, metalness: 0.86, roughness: 0.24 }),
    closureSteel: new THREE.MeshStandardMaterial({ color: 0x567696, metalness: 0.84, roughness: 0.26 }),
    heaterMoly: new THREE.MeshStandardMaterial({ color: 0xFF9444, emissive: 0xD84C0E, emissiveIntensity: 0.42, metalness: 0.72, roughness: 0.28 }),
    titaniumPart: new THREE.MeshStandardMaterial({ color: 0xD6E4F0, metalness: 0.92, roughness: 0.18 }),
    argonCyan: new THREE.MeshStandardMaterial({ color: 0x58E2FF, emissive: 0x1688B0, emissiveIntensity: 0.38, metalness: 0.45, roughness: 0.22 }),
    porousRed: new THREE.MeshStandardMaterial({ color: 0xC87E6A, metalness: 0.70, roughness: 0.42 }),
    healedMint: new THREE.MeshStandardMaterial({ color: 0x66ECC2, emissive: 0x145E48, emissiveIntensity: 0.20, metalness: 0.84, roughness: 0.18 }),
    canisterSteel: new THREE.MeshStandardMaterial({ color: 0x5D88B0, metalness: 0.80, roughness: 0.28 }),
    powderGold: new THREE.MeshStandardMaterial({ color: 0xE8B468, metalness: 0.72, roughness: 0.48 }),
    turbineTi: new THREE.MeshStandardMaterial({ color: 0xDCEAF6, metalness: 0.94, roughness: 0.15 }),
    trapWarn: new THREE.MeshStandardMaterial({ color: 0xCF7660, metalness: 0.72, roughness: 0.36 }),
    leakRed: new THREE.MeshStandardMaterial({ color: 0xFF5A48, emissive: 0xB82012, emissiveIntensity: 0.42, metalness: 0.45, roughness: 0.25 }),
  };

  const PART_MAT_MAP = {
    hip_yoke_frame: MATS.yokeSteel,
    hip_pressure_vessel: MATS.vesselSteel,
    hip_bottom_closure: MATS.closureSteel,
    hip_top_closure: MATS.closureSteel,
    hip_moly_heater_cage: MATS.heaterMoly,
    hip_workload_stack: MATS.titaniumPart,
    hip_argon_nozzle_ring: MATS.argonCyan,
    porous_cast_block: MATS.porousRed,
    hip_healed_block: MATS.healedMint,
    pm_steel_canister: MATS.canisterSteel,
    pm_superalloy_powder: MATS.powderGold,
    pm_turbine_disc_final: MATS.turbineTi,
    trap_surface_pore_part: MATS.trapWarn,
    trap_argon_leak_arrow: MATS.leakRed,
    hip_pass_aerospace_blade: MATS.turbineTi,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x101822, transparent: true, opacity: 0.28 });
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
    furnaceLight.intensity = 0;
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
          fill: i === idx ? '#FFB868' : (i < idx ? '#58D8EE' : '#3C4B5C'),
        });
      }
      fr.text(L(`第${idx}层`, `STAGE ${idx}`), rx, 50, { font: 'mono', size: 22, align: 'r', color: '#8AE2FF' });
      fr.text(L(cnTitle, enTitle), rx, 82, { font: isEN() ? 'sansm' : 'serif', size: 24, align: 'r', color: '#F2F7FF', shadow: 0.7 });
      if (cnSub || enSub) {
        fr.text(L(cnSub, enSub), rx, 110, { font: 'sansm', size: 18, align: 'r', color: '#9EB4CA' });
      }
    });
  }

  function drawBareLeader(fr, tx, ty, lx, ly, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const col = o.color || '#FFB868';
    const font = o.font || (isEN() ? 'sansm' : 'serif');
    const size = o.size || (isEN() ? 33 : 37);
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
    const size = o.size || (isEN() ? 33 : 38);
    const tw = measureW(fr, text, font, size);
    const pw = Math.max(o.minW || 210, tw + 64);
    const ph = o.h || 74;
    const safeCx = clamp(cx, pw * 0.5 + 26, W - pw * 0.5 - 26);
    const col = o.color || '#FFB868';
    const fillCol = o.fill || '#14202C';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.4, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  /* ==================== 4. 双语字幕节奏表（严格单行大字，零截断） ==================== */
  const SUBTITLES = [
    // 开场钩子 (0 - 15s)
    [0.3,  3.2, '金属铸件与 3D 打印件看似完美，内部却暗藏致命微米级气孔！', '暗藏致命微米气孔', 'Metal castings and 3D prints look solid—yet hide lethal micro-pores!', 'lethal micro-pores'],
    [3.3,  6.2, '只要发动机一高速运转，哪怕 0.1% 的空洞都会瞬间撕裂疲劳裂纹', '瞬间撕裂疲劳裂纹', 'Under jet-engine loads, even 0.1% porosity sparks instant fatigue cracks!', '0.1% porosity'],
    [6.4,  9.8, '把它塞进超高压钢罐：1200℃ 炽热 + 2000 倍大气压氩气四面猛压', '1200℃ + 2000 倍气压', 'Seal it in a furnace at 1,200 °C + 2,000-bar argon from every angle!', '2,000-bar argon'],
    [9.9, 12.2, '内部微孔瞬间被压死焊合，致密度飙升到 99.99%，疲劳寿命翻十倍！', '致密度飙升 99.99%', 'Every void crushes shut to 99.99% density—multiplying fatigue life 10×!', '99.99% density'],
    [12.3,15.0, '今天拆透航发与金属 3D 打印的终极外挂：热等静压（HIP）', '热等静压（HIP）', 'Inside Hot Isostatic Pressing (HIP): Healing Solid Metal From Within', 'Hot Isostatic Pressing'],

    // 第 1 层 (15 - 34s): 200 MPa 热等静压机五大核心结构剖解
    [15.4,19.6, '剖开一台 200 兆帕航发级热等静压机，结构就像一座深海高压核反应堆', '200 兆帕高压反应堆', 'Slice open a 200 MPa aerospace HIP press—built like a deep-sea vault', '200 MPa aerospace HIP'],
    [19.8,24.4, '外层巨型钢丝缠绕机架扛住万吨轴向推力，内层厚壁锻钢缸锁死超高压', '钢丝缠绕机架扛万吨', 'A massive wire-wound yoke holds back 10,000-ton forces on the vessel', 'wire-wound yoke'],
    [24.6,29.2, '中心钼丝炉膛飙升至 1200℃ 把合金烤软，同时泵入 2000 倍大气压高纯氩气', '1200℃ + 2000 倍氩气', 'Molybdenum heaters soften metal at 1,200 °C while argon hits 2,000 bar', '2,000 bar'],
    [29.4,33.6, '气体向 360 度各向同性均匀施压：零件不压扁不变形，只把内部空洞挤灭！', '360 度均匀压灭空洞', 'Gas presses equally from all 360°—zero crushing, closing ONLY voids!', 'all 360°'],

    // 第 2 层 (34 - 58s): 原始铸件/打印件 vs HIP 愈合致密件微观剖面对决
    [34.4,39.4, '切开两块同款钛合金件放大看内部，一眼看穿热等静压的“自愈神力”', '内部自愈神力', 'Slice two titanium aerospace parts open to witness HIP’s healing power', 'healing power'],
    [39.6,44.6, '左边普通铸件与 3D 打印件布满缩松、氢气孔与未熔合缝隙，一拉就脆断', '缩松气孔与未熔合', 'Left: raw cast or 3D-printed metal traps shrinkage pores & fusion gaps', 'shrinkage pores'],
    [44.8,50.8, '右边经过 HIP 高温高压蠕变与原子扩散，微孔壁贴紧焊死成 100% 实心！', '高温蠕变原子扩散', 'Right: creep + atomic diffusion welds every pore wall 100% shut!', 'atomic diffusion'],
    [51.0,57.6, '外形等比例微缩不到 2% 却完全保真，力学性能直接反超传统模锻件！', '性能反超传统模锻', 'Uniform shrinkage stays under 2%—yet strength rivals forged superalloys!', 'rivals forged'],

    // 第 3 层 (58 - 84s): 粉末冶金近净成型（PM-HIP）直造航发涡轮盘实战
    [58.4,64.2, '热等静压更逆天的玩法：直接把一罐金属粉末，一步压成航发涡轮盘！', '金属粉末直压涡轮盘', 'Even wilder: PM-HIP turns loose metal powder straight into turbine discs!', 'loose metal powder'],
    [64.4,70.2, '先用气体雾化造出微米级圆球超合金粉末，装进薄壁钢包套彻底抽真空封焊', '装入钢包套抽真空', 'Atomized spherical superalloy powder fills a thin steel vacuum canister', 'steel vacuum canister'],
    [70.4,76.8, '送入 HIP 炉 1200℃ + 200 MPa 保压四小时，亿万粉粒直接固态扩散成整体', '固态扩散烧成整体', 'Four hours at 1,200 °C and 200 MPa fuses billions of grains into one solid', 'billions of grains'],
    [77.0,83.6, '酸洗剥掉外层钢皮，零偏析、各向同性、材料利用率 90% 的航发盘件出炉！', '零偏析利用率 90%', 'Pickle off the steel shell—out comes a zero-segregation 90%-yield disc!', '90%-yield disc'],

    // 第 4 层 (84 - 110s): 等静压致密曲线对照 + 热等静压四大硬核优势
    [84.4,90.4, '对比常压烧结与热等静压：常压加热只能做到 95% 致密，残余微孔去不掉', '常压烧结留残余微孔', 'Normal furnace sintering stalls near 95% density—leaving stubborn pores', 'stalls near 95%'],
    [90.6,96.8, '热等静压叠加 200 MPa 均匀高压，瞬间跨过最后 0.1% 致密天堑达 99.99%！', '跨过最后 0.1% 达 99.99%', 'Adding 200 MPa argon leaps the last 0.1% wall straight to 99.99% dense!', '99.99% dense'],
    [97.4,103.6, '四大硬核神技，让热等静压成为航空发动机、火箭与医疗钛骨的必经门槛：', '航发与火箭必经门槛', 'Four breakthroughs made HIP mandatory for jets, rockets, and implants:', 'mandatory for jets'],
    [103.8,109.6, '100% 愈合闭孔、寿命暴涨十倍、一步近净成型、彻底消除合金成分偏析！', '寿命暴涨十倍零偏析', '100% void healing, 10× fatigue life, near-net powder parts, zero segregation!', '10× fatigue life'],

    // 第 5 层 (110 - 128s): HIP 致命死穴（开口表面孔压不死！）与破局方案
    [110.4,115.6, '但热等静压有一条致命死穴：只治“内部闭孔”，绝治不了“开口表面孔”！', '绝治不了开口表面孔', 'Yet HIP has one fatal blind spot: it NEVER heals surface-connected pores!', 'surface-connected pores'],
    [115.8,119.6, '只要裂纹连通外表面，高压氩气顺着洞钻进内部，内外压抵消根本挤不动！', '氩气钻入内外压抵消', 'High-pressure argon leaks straight inside—equalizing pressure so it stays open!', 'equalizing pressure'],
    [119.8,127.6, '破局铁律：先用真空电子束封焊或金属包套封死表面，HIP 瞬间把内孔彻底抹平！', '先封焊表面再做 HIP', 'The fix: vacuum-seal or encapsulate the skin first—then HIP wipes voids out!', 'vacuum-seal'],

    // 第 6 层 (128 - 143s): 三大金属致密工艺对比表 + HIP 工程三红线
    [128.4,135.8, '大批常规件用模锻，廉价低载件用常压烧结，航发钛骨与金属 3D 打印必上 HIP', '3D 打印与航发必上 HIP', 'Mass auto parts: Forging · Low-load: Sintering · Aero & 3D Metal: HIP', 'Aero & 3D Metal: HIP'],
    [136.2,142.6, 'HIP 三红线：只闭内孔先封口、防过温晶粒粗大、严控包套真空度防氧化夹杂', '先封口控晶粒抽真空', '3 HIP rules: seal surface pores, cap temp vs. grain growth, high-vac cans', 'seal surface pores'],

    // 第 7 层 (143 - 156s): 6 行避坑速查表 — 截图留着
    [143.4,149.4, '把这六条热等静压（HIP）与粉末冶金航发级工程准则直接存好', '六条 HIP 工程准则', 'Save these six Hot Isostatic Pressing (HIP) & PM metallurgy guidelines', 'six Hot Isostatic'],
    [149.6,155.8, '截图留着', '截图留着', 'Screenshot This', 'Screenshot This'],
  ];

  function drawBilingualSub(fr, t) {
    let cur = null;
    for (let i = 0; i < SUBTITLES.length; i++) {
      if (t >= SUBTITLES[i][0] && t <= SUBTITLES[i][1]) { cur = SUBTITLES[i]; break; }
    }
    if (!cur) return;
    const text = isEN() ? cur[4] : cur[2];
    const hl = isEN() ? cur[5] : cur[3];
    const a = clamp((t - cur[0]) / 0.16) * clamp((cur[1] - t) / 0.16);
    if (a <= 0.01) return;

    const font = isEN() ? 'sansm' : 'serif';
    const isFinal = (cur[2] === '截图留着');
    let size = isFinal ? 68 : (isEN() ? 45 : 53);
    const maxW = W - 120;
    let tw = measureW(fr, text, font, size);
    if (tw > maxW) {
      size = Math.max(36, Math.floor(size * maxW / tw));
      tw = measureW(fr, text, font, size);
    }

    const sy = H - 84;
    fr.g({ a }, () => {
      if (!hl || text.indexOf(hl) < 0) {
        fr.text(text, W * 0.5, sy, {
          font, size, color: isFinal ? '#FFD479' : '#F4F8FF', shadow: 0.95, shadowY: 3,
        });
      } else {
        const idx = text.indexOf(hl);
        const pre = text.slice(0, idx);
        const post = text.slice(idx + hl.length);
        const wPre = measureW(fr, pre, font, size);
        const wHl = measureW(fr, hl, font, size);
        const x0 = (W - tw) * 0.5;
        if (pre) fr.text(pre, x0, sy, { font, size, align: 'l', color: '#F4F8FF', shadow: 0.95, shadowY: 3 });
        fr.text(hl, x0 + wPre, sy, { font, size, align: 'l', color: '#FFB868', shadow: 0.95, shadowY: 3 });
        if (post) fr.text(post, x0 + wPre + wHl, sy, { font, size, align: 'l', color: '#F4F8FF', shadow: 0.95, shadowY: 3 });
      }
    });
  }

  /* ==================== 5. 异步加载 15 个 GLB 并注册 156 秒双语工业电影 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([k, m]) => loadPart(k, m))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.024,
      meta: {
        title: 'EP42 热等静压 HIP 与粉末冶金 / Hot Isostatic Pressing (HIP)',
        bilingual: true,
      },
      draw(fr, t) {
        const collecting = !!fr.collecting;
        const f = fr.frame;
        const dip = dips(t, [15.0, 34.0, 58.0, 84.0, 110.0, 128.0, 143.0], 0.36);
        const need3D = !collecting && (Math.abs(t - LAST_3D_T) > 1e-4);
        let useThree = (!need3D) ? LAST_USE_THREE : false;

        if (need3D) hideAllParts();

        /* ==================== 开场钩子 (0.0 - 15.0s) ==================== */
        scene(fr, t, 0.0, 15.0, (_lt, sk) => {
          fr.sfx(0.4, 'pore_crack', { dur: 2.0 });
          fr.sfx(6.4, 'argon_pressure', { dur: 3.6 });
          fr.sfx(12.2, 'chord', { gain: 0.9 });
          if (collecting) return;

          if (t < 6.3) {
            const yaw = lerp(-0.24, 0.24, seg(t, 0.0, 6.3));
            if (need3D) {
              useThree = true;
              setOrtho(4.2, [15.5 * Math.sin(yaw), 5.6, 15.5 * Math.cos(yaw)], [0.0, 0.95, 0.0]);
              PARTS.porous_cast_block.visible = true;
              PARTS.porous_cast_block.position.set(-2.9, 0, 0.0);
              PARTS.hip_healed_block.visible = true;
              PARTS.hip_healed_block.position.set(2.9, 0, 0.0);
            }
            const [lx] = projCQ(-2.9, 0, 0.9);
            const pL = snappyWindow(f, 18, Math.round(6.0 * FPS));
            drawFormulaPill(fr, lx, 148, '铸件 / 3D 打印暗藏 0.1% 微孔！', 'Cast / 3D Metal: Hidden 0.1% Pores!', pL, { color: '#FF9478', fill: '#261414' });
            fr.g({ a: pL.a }, () => {
              fr.text(L('高速应力下微孔瞬间撕裂成疲劳裂纹', 'Micro-voids spark lethal fatigue cracks'), lx, 824, { font: 'sansm', size: 30, color: '#FFA490', shadow: 0.85 });
            });
          } else if (t < 12.1) {
            const u = seg(t, 6.3, 12.1);
            const yaw = lerp(-0.34, 0.34, u);
            const pulse = 1.0 + 0.04 * Math.sin(t * 7.0);
            if (need3D) {
              useThree = true;
              setOrtho(5.15, [19.0 * Math.sin(yaw), 6.2, 19.0 * Math.cos(yaw)], [0.0, 0.35, 0.0]);
              PARTS.hip_yoke_frame.visible = true;
              PARTS.hip_pressure_vessel.visible = true;
              PARTS.hip_bottom_closure.visible = true;
              PARTS.hip_top_closure.visible = true;
              PARTS.hip_moly_heater_cage.visible = true;
              PARTS.hip_workload_stack.visible = true;
              PARTS.hip_workload_stack.rotation.set(0, 0, t * 0.9);
              PARTS.hip_argon_nozzle_ring.visible = true;
              PARTS.hip_argon_nozzle_ring.rotation.set(0, 0, -t * 1.4);
              PARTS.hip_argon_nozzle_ring.scale.set(pulse, pulse, 1.0);
              furnaceLight.position.set(0, 0.4, 2.2);
              furnaceLight.intensity = 3.2;
            }
            const pH = snappyWindow(f, Math.round(6.5 * FPS), Math.round(11.9 * FPS));
            drawFormulaPill(fr, W * 0.5, 118, '1200℃ + 200 MPa 氩气各向同性猛压 → 99.99% 致密！', '1,200 °C + 200 MPa Argon → 99.99% Solid Metal!', pH, { color: '#58E2FF', fill: '#112230' });
          } else {
            const pT = snappyWindow(f, Math.round(12.2 * FPS), Math.round(14.9 * FPS));
            fr.g({ at: [W * 0.5, H * 0.45], s: pT.s, a: pT.a }, () => {
              fr.text(L('热等静压 HIP', 'HOT ISOSTATIC PRESSING'), 0, -34, {
                font: 'serif', size: isEN() ? 86 : 114, color: '#F6FAFF', shadow: 0.92,
              });
              fr.line(-380, 42, 380, 42, { color: '#FFB868', w: 2.6, a: 0.88 });
              fr.text(L('1200℃ 炽热 · 2000 倍气压 · 抹平金属最后 0.1% 微孔', '1,200 °C Heat · 2,000-Bar Argon · 99.99% Zero-Void Density'), 0, 96, {
                font: 'sansm', size: isEN() ? 34 : 38, color: '#8AE2FF', shadow: 0.8,
              });
            });
          }
        }, 0.10, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 200 MPa 热等静压机五大核心结构 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(15.6, 'hinge_slide', {});
          fr.sfx(19.9, 'witness_tick', { pan: -0.4 });
          fr.sfx(21.0, 'witness_tick', { pan: -0.25 });
          fr.sfx(22.1, 'witness_tick', { pan: 0.35 });
          fr.sfx(23.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(24.6, 'argon_pressure', { dur: 3.8 });
          if (collecting) return;

          drawLayerHUD(fr, 1, '热等静压机五大核心', '5 Core HIP Components', '200 MPa 氩气 + 1200℃ 炉膛', '200 MPa Argon + 1,200 °C', sk);

          const u = seg(t, 15.0, 34.0);
          const yaw = lerp(-0.36, 0.36, u);
          const lidLift = (t < 19.5) ? 0.16 * (1 - E.io3(seg(t, 15.4, 19.2))) : 0.0;
          const isPress = (t >= 24.4);
          const pulse = isPress ? (1.0 - 0.05 * Math.sin((t - 24.4) * 5.0)) : 1.0;

          if (need3D) {
            useThree = true;
            setOrtho(5.15, [19.2 * Math.sin(yaw), 6.2, 19.2 * Math.cos(yaw)], [0.0, 0.35, 0.0]);
            PARTS.hip_yoke_frame.visible = true;
            PARTS.hip_pressure_vessel.visible = true;
            PARTS.hip_bottom_closure.visible = true;
            PARTS.hip_top_closure.visible = true;
            PARTS.hip_top_closure.position.set(0, 0, lidLift);
            PARTS.hip_moly_heater_cage.visible = true;
            PARTS.hip_workload_stack.visible = true;
            PARTS.hip_workload_stack.rotation.set(0, 0, t * 0.7);
            PARTS.hip_argon_nozzle_ring.visible = true;
            PARTS.hip_argon_nozzle_ring.rotation.set(0, 0, -t * (isPress ? 1.8 : 0.6));
            PARTS.hip_argon_nozzle_ring.scale.set(pulse, pulse, 1.0);
            furnaceLight.position.set(0, 0.35, 2.0);
            furnaceLight.intensity = isPress ? 4.0 : 2.2;
          }

          if (t >= 18.8 && t <= 24.4) {
            const p1 = snappyWindow(f, Math.round(19.0 * FPS), Math.round(24.3 * FPS));
            const p2 = snappyWindow(f, Math.round(19.8 * FPS), Math.round(24.3 * FPS));
            const p3 = snappyWindow(f, Math.round(20.6 * FPS), Math.round(24.3 * FPS));
            const p4 = snappyWindow(f, Math.round(21.4 * FPS), Math.round(24.3 * FPS));
            const p5 = snappyWindow(f, Math.round(22.2 * FPS), Math.round(24.3 * FPS));

            const [yX, yY] = projCQ(-3.65, 0.0, 2.10);
            const [vX, vY] = projCQ(-2.45, 0.0, 0.15);
            const [tX, tY] = projCQ(1.30, 0.0, 2.72);
            const [hX, hY] = projCQ(1.65, 0.0, 0.85);
            const [wX, wY] = projCQ(0.85, 0.0, -0.55);

            drawBareLeader(fr, yX, yY, 470, 235, '预应力钢丝缠绕机架（扛万吨力）', 'Wire-Wound Safety Yoke', p1, { color: '#9EC8EE', align: 'r' });
            drawBareLeader(fr, vX, vY, 470, 505, '厚壁锻钢高压缸（200 MPa）', 'Forged 200 MPa Vessel', p2, { color: '#C8DCF0', align: 'r' });
            drawBareLeader(fr, tX, tY, 1425, 215, '高压氩气顶盖密封阀', 'High-Pressure Argon Cap', p3, { color: '#58E2FF', align: 'l' });
            drawBareLeader(fr, hX, hY, 1425, 455, '1200℃ 钼丝辐射加热炉膛', '1,200 °C Molybdenum Heater', p4, { color: '#FFB868', align: 'l' });
            drawBareLeader(fr, wX, wY, 1425, 695, '360° 等静压工件堆叠架', '360° Pressed Aero Stack', p5, { color: '#66ECC2', align: 'l' });
          }

          if (t >= 24.8) {
            const pP = snappyWindow(f, Math.round(25.0 * FPS), Math.round(33.6 * FPS));
            drawFormulaPill(fr, W * 0.5, 132, '1200℃ 软化蠕变 + 2000 倍大气压氩气 = 360° 零变形挤灭内孔', '1,200 °C Creep + 2,000-Bar Argon = Zero-Warp Pore Collapse', pP, { color: '#58E2FF', fill: '#102230' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 铸件微孔 vs HIP 愈合实心剖面对决 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(34.6, 'hinge_slide', {});
          fr.sfx(39.8, 'warn_impact', { pan: -0.45 });
          fr.sfx(45.2, 'confirm_chime', { pan: 0.45 });
          if (collecting) return;

          drawLayerHUD(fr, 2, '剖面对决：气孔件 vs HIP', 'Cutaway: Porous vs. HIP', '内部缩松如何瞬间焊死', 'How Internal Voids Heal', sk);

          const yaw2 = lerp(-0.24, 0.24, seg(t, 34.0, 58.0));
          const healU = E.io3(seg(t, 44.8, 50.8));
          const scHeal = lerp(1.04, 1.0, healU);

          if (need3D) {
            useThree = true;
            setOrtho(4.45, [16.8 * Math.sin(yaw2), 5.6, 16.8 * Math.cos(yaw2)], [0.0, 0.85, 0.0]);
            PARTS.porous_cast_block.visible = true;
            PARTS.porous_cast_block.position.set(-3.15, 0, 0.0);
            PARTS.hip_healed_block.visible = true;
            PARTS.hip_healed_block.position.set(3.15, 0, 0.0);
            PARTS.hip_healed_block.scale.set(scHeal, scHeal, scHeal);
          }

          const [lx] = projCQ(-3.15, 0, 1.1);
          const [rx] = projCQ(3.15, 0, 1.1);
          const pL = snappyPop(f, Math.round(35.2 * FPS));
          const pR = snappyPop(f, Math.round(45.0 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('原始铸件 / 3D 打印件', 'Raw Casting / 3D Metal'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FF9478', shadow: 0.88 });
            fr.text(L('凝固收缩留微米气孔 · 成为疲劳断口起裂源', 'Shrinkage voids & fusion gaps spark fatigue failure'), lx, 212, { font: 'sansm', size: isEN() ? 27 : 31, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('× 疲劳寿命离散大 · 高危航发件无法装机', '× Unpredictable fatigue life · Fails aerospace spec'), lx, 824, { font: 'sansm', size: isEN() ? 27 : 31, color: '#FFA08A', shadow: 0.85 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('热等静压 HIP 愈合件', 'HIP Densified Metal'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#66ECC2', shadow: 0.88 });
            fr.text(L('1200℃ + 200 MPa 蠕变扩散 · 微孔原子级焊合！', 'Creep + diffusion welds internal void walls shut!'), rx, 212, { font: 'sansm', size: isEN() ? 27 : 31, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('✓ 致密度 99.99% · 疲劳寿命飙升 5–10 倍！', '✓ 99.99% theoretical density · 5–10× fatigue life!'), rx, 824, { font: 'sansm', size: isEN() ? 27 : 31, color: '#66ECC2', shadow: 0.88 });
          });
          if (t >= 51.0) {
            const pOk = snappyPop(f, Math.round(51.0 * FPS));
            drawCheck(fr, rx + (isEN() ? 215 : 235), 162, 18, '#66ECC2', pOk.a);
          }
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 粉末冶金 PM-HIP 一步直造航发涡轮盘 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(58.8, 'step_chime', { idx: 0 });
          fr.sfx(64.8, 'step_chime', { idx: 1 });
          fr.sfx(70.8, 'argon_pressure', { dur: 3.4 });
          fr.sfx(77.2, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 3, '粉末冶金 PM-HIP 实战', 'PM-HIP Turbine Disc', '金属粉一步变航发盘件', 'Powder to Jet Disc', sk);

          const yaw3 = lerp(-0.32, 0.38, seg(t, 58.0, 84.0));
          const isFinal = (t >= 76.5);
          const pwdLift = (t < 64.5) ? 0.32 * (1 - E.io3(seg(t, 58.4, 64.0))) : 0.0;
          const compScale = (t >= 70.2 && t < 76.5) ? lerp(1.0, 0.90, E.io3(seg(t, 70.2, 76.0))) : 1.0;

          if (need3D) {
            useThree = true;
            setOrtho(4.65, [17.2 * Math.sin(yaw3), 7.8, 17.2 * Math.cos(yaw3)], [1.75, 0.65, 0.0]);
            if (!isFinal) {
              PARTS.pm_steel_canister.visible = true;
              PARTS.pm_steel_canister.position.set(-1.35, 0, 0.0);
              PARTS.pm_steel_canister.scale.set(compScale, compScale, compScale);
              PARTS.pm_superalloy_powder.visible = true;
              PARTS.pm_superalloy_powder.position.set(-1.35, 0, pwdLift);
              PARTS.pm_superalloy_powder.scale.set(compScale, compScale, compScale);
              furnaceLight.position.set(-1.35, 1.2, 1.8);
              furnaceLight.intensity = (t >= 70.2) ? 3.0 : 0.0;
            } else {
              PARTS.pm_turbine_disc_final.visible = true;
              PARTS.pm_turbine_disc_final.position.set(-1.35, 0, 0.45);
              PARTS.pm_turbine_disc_final.rotation.set(0, 0, (t - 76.5) * 1.1);
            }
          }

          const steps = [
            { trig: 58.6, end: 64.4, tag: '01', cnT: '气雾化微米超合金球粉', enT: 'Gas-Atomized Superalloy Powder', cnD: '每颗粉粒化学成分完全一致，彻底消灭铸锭宏观偏析', enD: 'Uniform micro-spheres eliminate macro-segregation', col: '#8AE2FF' },
            { trig: 64.4, end: 70.4, tag: '02', cnT: '薄壁钢包套封装抽真空', enT: 'Fill Steel Canister & Vacuum Seal', cnD: '按零件近净轮廓焊制钢包套，高真空脱气彻底除氧', enD: 'Near-net steel capsule is degassed & welded air-tight', col: '#FFD479' },
            { trig: 70.4, end: 76.8, tag: '03', cnT: '1200℃ + 200 MPa 固态烧结', enT: '1,200 °C + 200 MPa Solid-State Fuse', cnD: '高压氩气从四面把粉粒挤实并扩散焊合为 100% 实心', enD: '4 hours of isotropic argon pressure fuses grains 100%', col: '#FFB868' },
            { trig: 76.8, end: 84.0, tag: '04', cnT: '酸洗剥皮得航发涡轮盘', enT: 'Pickle Shell → 90%-Yield Jet Disc', cnD: '直接获得细晶无偏析近净盘件，省掉 70% 难加工切削！', enD: 'Fine-grain isotropic turbine disc saves 70% CNC waste!', col: '#66ECC2' },
          ];
          steps.forEach((st, i) => {
            const active = (t >= st.trig && t < st.end);
            const past = (t >= st.end);
            const y = 215 + i * 164;
            const pop = snappyPop(f, Math.round((58.4 + i * 0.25) * FPS));
            fr.g({ at: [1375, y], s: active ? 1.03 : 0.98, a: pop.a * (active ? 1.0 : (past ? 0.52 : 0.34)) }, () => {
              fr.rect(-425, -62, 850, 124, { r: 18, fill: active ? '#152230' : '#0F1620', a: 0.94 });
              fr.rect(-425, -62, 850, 124, { r: 18, color: active ? st.col : '#35485C', w: active ? 2.6 : 1.4 });
              fr.text(`${st.tag} ${L(st.cnT, st.enT)}`, -392, -16, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 31 : 35, align: 'l', color: active ? st.col : '#D6E2EE' });
              fr.text(L(st.cnD, st.enD), -392, 28, { font: 'sansm', size: isEN() ? 23 : 25, align: 'l', color: active ? '#EDF5FF' : '#96AABE' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 致密窗口对照 + HIP 四大硬核优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.6, 'step_chime', { idx: 0 });
          fr.sfx(90.8, 'confirm_chime', {});
          fr.sfx(97.6, 'caliper_ping', { pitch: 'E6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'G6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'A6', pan: -0.4 });
          fr.sfx(102.4, 'caliper_ping', { pitch: 'C7', pan: 0.4 });
          if (collecting) return;

          const isDens = (t < 97.2);
          drawLayerHUD(fr, 4, isDens ? '跨越最后 0.1% 致密天堑' : '热等静压四大硬核优势', isDens ? 'Crossing the Last 0.1% Void Wall' : '4 Core HIP Advantages', '', '', sk);

          if (isDens) {
            const cols2 = [
              {
                cx: 525, trig: 84.8, col: '#FF9478',
                cnT: '常压烧结 / 常规铸造（1 bar）', enT: 'Normal Sinter / Casting (1 bar)',
                cnM: '仅靠表面张力收缩 → 停滞于 ~95% 致密', enM: 'Heat alone stalls near ~95% density',
                cnA: '× 残余微孔去不掉 · 高周疲劳骤降 80%', enA: '× Stubborn pores slash fatigue life 80%',
                barW: 335, barCol: '#9E3824', lbl: '~95.0% (Residual Pores)',
              },
              {
                cx: 1395, trig: 88.2, col: '#66ECC2',
                cnT: '热等静压 HIP（2,000 bar 氩气）', enT: 'Hot Isostatic Pressing (2,000 bar)',
                cnM: '高温软化 + 200 MPa 猛压 → 直抵 99.99%！', enM: 'Heat + 200 MPa argon → 99.99% solid!',
                cnA: '✓ 抹平最后 0.1% 微孔 · 寿命暴涨 5–10 倍', enA: '✓ Erases final 0.1% voids · 5–10× life',
                barW: 545, barCol: '#1C6E58', lbl: '99.99% (Zero-Void Solid!)',
              },
            ];
            cols2.forEach((c) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 800, ch = 540, cy = 485;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#121A24', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: c.col, w: 2.4 });
                fr.text(L(c.cnT, c.enT), 0, -206, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40, color: c.col });
                fr.line(-cw * 0.43, -158, cw * 0.43, -158, { color: '#3F546A', w: 1.5, a: 0.65 });

                // 99.9% 航发致密红线（文字放在竖线上方，绝不穿字！）
                fr.rect(-300, -110, 600, 175, { r: 12, fill: '#0A1018', color: '#34495E', w: 1.6 });
                const threshX = -280 + 495;
                fr.text(L('▼ 航发 99.9% 红线', '▼ 99.9% Aero Spec'), threshX - 38, -82, { font: 'mono', size: 21, color: '#FFD479' });
                fr.line(threshX, -58, threshX, 52, { color: '#FFD479', w: 2.6, a: 0.9 });
                fr.rect(-280, -32, c.barW, 58, { r: 8, fill: c.barCol, color: c.col, w: 2.2 });
                fr.text(c.lbl, -280 + c.barW * 0.5, -3, { font: 'mono', size: 21, color: '#FFFFFF', shadow: 0.85 });

                fr.text(L(c.cnM, c.enM), 0, 134, { font: 'sansm', size: isEN() ? 27 : 32, color: '#F0F7FF' });
                fr.text(L(c.cnA, c.enA), 0, 198, { font: 'sansm', size: isEN() ? 27 : 32, color: c.col });
              });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '100% 愈合内部闭孔', enT: '100% Internal Void Healing', cnD: '彻底消除铸件缩松与金属 3D 打印未熔合微缺陷', enD: 'Eliminates casting porosity & LPBF 3D-print lack-of-fusion', cnS: '钛合金植入骨与航发机匣必经工序', enS: 'Standard for jet casings & Ti implants', col: '#66ECC2' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '疲劳寿命暴涨 5–10 倍', enT: '5–10× Higher Fatigue Life', cnD: '消灭内部裂纹源并释放残余拉应力，强度直追模锻', enD: 'Wipes out crack starters & relieves stress to forged levels', cnS: '显著缩小性能离散、安心减重', enS: 'Tightens scatter so wings & discs fly lighter', col: '#8AE2FF' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '粉末一步近净成型', enT: 'PM-HIP Near-Net Shapes', cnD: '复杂空腔超合金零件用包套直接压成，省料 70%', enD: 'Turns superalloy powder straight into complex near-net parts', cnS: '省去昂贵模锻与漫长五轴掏空', enS: 'Cuts 70% titanium & Inconel machining waste', col: '#FFB868' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '零偏析各向同性组织', enT: 'Zero-Segregation Isotropic', cnD: '粉粒微区均匀凝固，三个方向力学性能高度一致', enD: 'Uniform fine grains deliver equal strength in X, Y, and Z', cnS: '跨界扩散连接异种超合金利器', enS: 'Even diffusion-bonds dissimilar alloys together', col: '#FFD479' },
            ];
            advs.forEach((a) => {
              const pop = snappyPop(f, Math.round(a.trig * FPS));
              const cw = 800, ch = 280;
              fr.g({ at: [a.cx, a.cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, fill: '#121A24', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, color: a.col, w: 2.4 });
                fr.text(a.tag, -cw * 0.5 + 48, -74, { font: 'mono', size: 46, align: 'l', color: a.col });
                fr.text(L(a.cnT, a.enT), -cw * 0.5 + 132, -74, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 43, align: 'l', color: '#F4F9FF' });
                fr.line(-cw * 0.44, -22, cw * 0.44, -22, { color: '#3F546A', w: 1.5, a: 0.65 });
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#DCE6F4' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 致命死穴（开口孔压不死） vs 先封口破局 ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'warn_impact', {});
          fr.sfx(119.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 5, '致命死穴：开口孔压不死', 'Blind Spot: Open Surface Pores', '氩气钻进裂纹内外压抵消', 'Why Open Pores Never Close', sk);

          const yaw5 = lerp(-0.24, 0.24, seg(t, 110.0, 128.0));
          const bob = 0.22 * Math.sin(t * 4.2);
          if (need3D) {
            useThree = true;
            setOrtho(4.6, [17.4 * Math.sin(yaw5), 6.2, 17.4 * Math.cos(yaw5)], [0.0, 0.95, 0.0]);
            PARTS.trap_surface_pore_part.visible = true;
            PARTS.trap_surface_pore_part.position.set(-3.2, 0, 0.0);
            PARTS.trap_argon_leak_arrow.visible = true;
            PARTS.trap_argon_leak_arrow.position.set(-3.2, 0, Math.abs(bob));

            PARTS.hip_pass_aerospace_blade.visible = true;
            PARTS.hip_pass_aerospace_blade.position.set(3.2, 0, 0.25);
            PARTS.hip_pass_aerospace_blade.rotation.set(0, 0, t * 0.85);
          }

          const [lx] = projCQ(-3.2, 0, 1.2);
          const [rx] = projCQ(3.2, 0, 1.2);
          const pL = snappyPop(f, Math.round(110.6 * FPS));
          const pR = snappyPop(f, Math.round(119.6 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('翻车：开口表面孔 / 贯通裂纹', 'Fail: Surface-Connected Pore'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: '#FF7860', shadow: 0.88 });
            fr.text(L('200 MPa 氩气钻进洞内 · 内外压平衡根本挤不动！', '200 MPa argon leaks inside · Zero pressure drop!'), lx, 212, { font: 'sansm', size: isEN() ? 27 : 31, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('× HIP 只能闭“内部孤立闭孔”，开口孔压不死', '× HIP ONLY heals sealed internal pores, never open ones'), lx, 824, { font: 'sansm', size: isEN() ? 26 : 30, color: '#FFA08A', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('破局：先封皮隔离再上 HIP', 'Fix: Seal Skin Before HIP'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: '#66ECC2', shadow: 0.88 });
            fr.text(L('真空电子束封焊 / 金属包套 / 等离子涂覆先隔绝氩气', 'Vacuum E-beam weld, steel can, or coating seals skin'), rx, 212, { font: 'sansm', size: isEN() ? 27 : 31, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('✓ 建立 200 MPa 压差 · 内部空洞瞬间 100% 弥合！', '✓ Restores 200 MPa pressure drop → 100% solid!'), rx, 824, { font: 'sansm', size: isEN() ? 27 : 31, color: '#66ECC2', shadow: 0.88 });
          });
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三大金属致密路线对比 + HIP 三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '三大金属致密工艺对比' : '热等静压三红线', isTbl ? 'Metal Densification Trade-Offs' : 'HIP Engineering Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Hot Isostatic (HIP)', 'Vacuum Sintering', 'Closed-Die Forging']
              : ['对比维度', '热等静压 HIP', '常压真空烧结', '传统重型模锻'];
            const rows = isEN() ? [
              ['Final Density', '99.99% Zero-Void',     '94%–97% Residual Pores', '99.8% Directional'],
              ['Shape Freedom', 'Complex / 3D / Hollow', 'Complex Small Parts',    'Simple Thick Blanks'],
              ['Fatigue Life',  '5–10× vs. Raw Cast',    'Low–Moderate',           'Very High (Anisotropic)'],
              ['Best Use',      'Jet Discs / 3D Metal',  'Low-Load PM Gears',      'Mass Auto Shafts'],
            ] : [
              ['最终致密度',   '99.99% 零闭孔',        '94%–97% 残余微孔',     '99.8% 沿流线致密'],
              ['造型自由度',   '复杂空腔 / 3D 打印件', '中小复杂异形件',       '简单厚壁毛坯为主'],
              ['疲劳寿命',     '较铸件暴涨 5–10 倍',   '中低载荷适用',         '极高（具方向性）'],
              ['最佳战场',     '航发盘 / 钛骨 / 3D件', '低成本粉末齿轮',       '大批汽车曲轴连杆'],
            ];

            const pBox = snappyWindow(f, Math.round(128.2 * FPS), Math.round(135.8 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#121A24', a: 0.94 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#FFB868', w: 2.4 });
              fr.rect(cols[1], y0 + 2, cols[2] - cols[1], hdrH + 4 * rowH - 4, { fill: '#142C28', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#182433', a: 0.90 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40,
                  color: c === 1 ? '#66ECC2' : '#FFE094',
                });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#3F546A', w: 1.5, a: 0.6 });
              }

              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((128.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#3F546A', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 4; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, {
                      font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm',
                      size: isEN() ? 29 : 34,
                      color: c === 0 ? '#FFE094' : (c === 1 ? '#7CF5D0' : '#ECF4FF'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 136.4,
                cnT: '只闭内孔 · 开口先封', enT: 'Seal Open Pores First',
                cnB: '氩气钻进表面裂纹直接压不死', enB: 'Argon leaks in — open pore stays',
                cnG: '入炉前探伤并电子束封焊表面', enG: 'NDT inspect & vacuum-seal skin',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '严控温度防晶粒粗大', enT: 'Cap Temp vs. Coarse Grains',
                cnB: '盲目超温保压导致屈服强度跌落', enB: 'Overheating coarsens metal grains',
                cnG: '按合金相变点精准配温度与快冷', enG: 'Tune temp + rapid quench cycle',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '包套检漏 · 高真空除氧', enT: 'Leak-Test Vacuum Cans',
                cnB: '针孔漏气引入氩泡与脆性氧化膜', enB: 'Pinhole leaks trap gas & oxides',
                cnG: '氦质谱 100% 检漏 + 预留收缩余量', enG: '100% He leak-check + shrink model',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#121A24', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#FFB868', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 38, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#192432', color: '#455A70', w: 1.6 });
                if (i === 0) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#152534', color: '#58E2FF', w: 2.8 });
                  fr.text('Closed Pores Only', 0, -72, { font: 'mono', size: 25, color: '#8AE8FF' });
                } else if (i === 1) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#241B12', color: '#FFB868', w: 2.8 });
                  fr.text('0.7–0.85 × T_melt', 0, -72, { font: 'mono', size: 25, color: '#FFD08E' });
                } else {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#112A24', color: '#66ECC2', w: 2.8 });
                  fr.text('100% He Leak Test', 0, -72, { font: 'mono', size: 25, color: '#7CF5D0' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 26 : 31, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#3F546A', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#66ECC2', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 26 : 31, align: 'l', color: '#7CF5D0' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '热等静压速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Core Physics', '1,200 °C heat + 200 MPa (2,000-bar) argon collapses internal voids 360°'],
            ['Pore Healing', 'Creep + atomic diffusion welds shrinkage & 3D-print pores to 99.99%'],
            ['PM-HIP Discs', 'Vacuum-sealed superalloy powder sinters into zero-segregation jet discs'],
            ['Fatigue Leap', 'Eliminating micro-voids boosts fatigue life 5–10× and matches forging'],
            ['Fatal Trap',   'Never heals open surface pores (argon leaks in) — seal skin before HIP'],
            ['3 Red Lines',  'Seal open cracks, cap temp + rapid quench, 100% He leak-check cans'],
          ] : [
            ['核心机理',   '1200℃ 高温软化 + 200 MPa（2000 气压）高纯氩气 360° 等静压挤灭内孔'],
            ['致密愈合',   '高温蠕变与原子扩散焊合铸件缩松及 3D 打印微缺陷，致密度达 99.99%'],
            ['粉末直造',   '雾化球粉装真空钢包套一步烧成零偏析航发涡轮盘，材料利用率 90%'],
            ['寿命暴涨',   '抹掉疲劳裂纹源并消除残余应力，抗疲劳寿命暴增 5–10 倍直追模锻'],
            ['致命死穴',   '绝治不了开口表面孔（氩气钻入内外压平衡），必须先封焊或包套隔离'],
            ['三条红线',   '只闭内孔先封口、精准控温快冷防粗晶、包套 100% 氦检防氧化漏气'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#121A24', a: 0.94 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#FFB868', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#182433', a: 0.90 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（热等静压 HIP 与粉末冶金工程速查表）', 'Remember This — Hot Isostatic Pressing (HIP) Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#3F546A', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#3F546A', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#FFB868' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 30 : 34, align: 'l', color: '#F2F8FF' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#66ECC2', rp.a);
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

        /* 高压氩蓝炽炉暖金影棚地平线光带 + 中央柔光背晕 + 1.5x 超采样 WebGL 合成 */
        fr.look.under = (!collecting) ? ((out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(13, 18, 28, 0.42)');
          bgG.addColorStop(0.42, 'rgba(24, 38, 56, 0.58)');
          bgG.addColorStop(0.54, 'rgba(34, 52, 74, 0.68)');
          bgG.addColorStop(0.76, 'rgba(20, 32, 46, 0.54)');
          bgG.addColorStop(1.00, 'rgba(10, 14, 22, 0.48)');
          out.fillStyle = bgG;
          out.fillRect(0, 0, W, H);

          const halo = out.createRadialGradient(W * 0.5, H * 0.47, 40, W * 0.5, H * 0.47, 760);
          halo.addColorStop(0.0, `rgba(255, 168, 92, ${0.18 * dip})`);
          halo.addColorStop(0.55, `rgba(88, 210, 255, ${0.13 * dip})`);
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
