/* ============================================================================
 * EP32 《碳化硅 SiC 功率芯片：800V 电车的“续命”心脏》
 * EP32 "SiC Power Chips: Why 800V EVs Ditched Silicon IGBTs for Silicon Carbide"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Cleanroom-Indigo & Copper Studio PBR (exposure 1.48) + 16 CadQuery 2.8 B-Rep GLBs
 * 7-Layer Hardcore Power Semiconductor Storytelling (156.00s @ 60 fps = 9,360 frames)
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

  /* ==================== 1. Three.js 1.5x 超采样明亮洁净影棚渲染器 ==================== */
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
    new THREE.MeshBasicMaterial({ color: 0x222D3C, side: THREE.BackSide })
  ));
  const addSoftbox = (pos, sz, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envSc.add(m);
  };
  addSoftbox([14, 18, 14], [18, 12], 0xFFF5E6);
  addSoftbox([-18, 12, 10], [16, 12], 0xB8E6FF);
  addSoftbox([2, 6, 22], [20, 12], 0xE6F4FF);
  addSoftbox([0, 14, -18], [22, 10], 0xC4F6E4);
  addSoftbox([0, -14, 6], [24, 18], 0x36465A);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xF0F7FF, 0x2C3A4E, 1.45));
  const keyLight = new THREE.DirectionalLight(0xFFF6EA, 2.85);
  keyLight.position.set(12, 18, 14);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x8EE4FF, 1.60);
  rimLight.position.set(-14, 10, -10);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xDCEEFF, 1.30);
  fillLight.position.set(-2, 5, 18);
  threeScene.add(fillLight);

  const furnaceLight = new THREE.PointLight(0xFF8C36, 0.0, 14, 1.5);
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

  /* ==================== 2. 材质库与 16 个 CadQuery B-Rep 模型加载 ==================== */
  const MATS = {
    coolerAl: new THREE.MeshStandardMaterial({ color: 0x5B6F84, metalness: 0.84, roughness: 0.30 }),
    copperPin: new THREE.MeshStandardMaterial({ color: 0xEC8E52, metalness: 0.88, roughness: 0.22 }),
    copperClip: new THREE.MeshStandardMaterial({ color: 0xF6A264, metalness: 0.90, roughness: 0.18 }),
    ceramicAMB: new THREE.MeshStandardMaterial({ color: 0xDCE3EC, metalness: 0.18, roughness: 0.34 }),
    nanoSilver: new THREE.MeshStandardMaterial({ color: 0xE8F0F8, metalness: 0.96, roughness: 0.14 }),
    sicCrystal: new THREE.MeshStandardMaterial({ color: 0x3AD6B4, emissive: 0x0C4A3C, emissiveIntensity: 0.35, metalness: 0.62, roughness: 0.14 }),
    housingPPS: new THREE.MeshStandardMaterial({ color: 0x354252, metalness: 0.26, roughness: 0.44 }),
    siliconDark: new THREE.MeshStandardMaterial({ color: 0x627286, metalness: 0.78, roughness: 0.28 }),
    alMetal: new THREE.MeshStandardMaterial({ color: 0xCFDCE8, metalness: 0.92, roughness: 0.20 }),
    graphite: new THREE.MeshStandardMaterial({ color: 0x434B56, metalness: 0.42, roughness: 0.56 }),
    powderHot: new THREE.MeshStandardMaterial({ color: 0xFF8C42, emissive: 0xE64C12, emissiveIntensity: 0.68, metalness: 0.22, roughness: 0.65 }),
    sicWafer: new THREE.MeshStandardMaterial({ color: 0x5EEAD4, emissive: 0x105848, emissiveIntensity: 0.28, metalness: 0.72, roughness: 0.10 }),
  };

  const PART_MAT_MAP = {
    copper_cooling_channels: MATS.coolerAl,
    copper_pinfin_baseplate: MATS.copperPin,
    amb_ceramic_substrate: MATS.ceramicAMB,
    silver_sinter_layer: MATS.nanoSilver,
    sic_mosfet_dies_6: MATS.sicCrystal,
    copper_clip_busbars: MATS.copperClip,
    module_housing_frame: MATS.housingPPS,
    si_igbt_thick_drift: MATS.siliconDark,
    si_igbt_top_metal: MATS.alMetal,
    sic_substrate_base: MATS.siliconDark,
    sic_thin_drift: MATS.sicCrystal,
    sic_trench_gate_top: MATS.copperClip,
    pvt_graphite_crucible: MATS.graphite,
    sic_powder_source: MATS.powderHot,
    sic_crystal_boule: MATS.sicCrystal,
    sic_8inch_wafer_stack: MATS.sicWafer,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x141E2B, transparent: true, opacity: 0.28 });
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
          fill: i === idx ? '#6AF0D0' : (i < idx ? '#4EA89C' : '#3C4D62'),
        });
      }
      fr.text(L(`第${idx}层`, `STAGE ${idx}`), rx, 50, { font: 'mono', size: 22, align: 'r', color: '#8EE8DA' });
      fr.text(L(cnTitle, enTitle), rx, 82, { font: isEN() ? 'sansm' : 'serif', size: 24, align: 'r', color: '#EEF6FF', shadow: 0.7 });
      if (cnSub || enSub) {
        fr.text(L(cnSub, enSub), rx, 110, { font: 'sansm', size: 18, align: 'r', color: '#9EB4CC' });
      }
    });
  }

  function drawBareLeader(fr, tx, ty, lx, ly, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const col = o.color || '#6AF0D0';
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
    const col = o.color || '#6AF0D0';
    const fillCol = o.fill || '#11222C';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.4, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  /* ==================== 4. 双语字幕节奏表（严格单行大字） ==================== */
  const SUBTITLES = [
    // 开场钩子 (0 - 15s)
    [0.3,  3.2, '同样要扛住 1200 伏高压，传统硅 IGBT 必须做得像砖头一样厚', '传统硅 IGBT', 'To block 1,200 volts, a silicon IGBT must be built thick as a brick', 'silicon IGBT'],
    [3.3,  6.2, '而碳化硅 SiC 只需十分之一厚度，却耐得住三倍高温与十倍电场', '十分之一厚度', 'Silicon Carbide needs just 1/10th the thickness at 10× the electric field', '1/10th the thickness'],
    [6.4,  9.8, '为什么小米、特斯拉、保时捷的 800V 旗舰全抛弃硅改用碳化硅？', '800V 旗舰', 'Why did flagship 800V EVs replace Silicon with SiC power chips?', '800V EVs'],
    [9.9, 12.2, '充电十分钟补能 400 公里、续航凭空多出 10%，全靠这颗功率心脏', '续航凭空多出 10%', '10-minute ultra-fast charging and +10% EV range start right here', '+10% EV range'],
    [12.3,15.0, '今天彻底拆透 800V 电车续命心脏：碳化硅 SiC 功率芯片', '碳化硅 SiC 功率芯片', 'Inside SiC Power Chips: The Semiconductor Heart of 800V EVs', 'SiC Power Chips'],

    // 第 1 层 (15 - 34s): 800V 车规级碳化硅功率模块爆炸拆解
    [15.4,19.6, '把一台 800V 主驱碳化硅模块轴向拉爆，里面藏着六层尖端封装', '六层尖端封装', 'Explode an 800V EV SiC power module—six precision layers do the work', 'six precision layers'],
    [19.8,24.4, '中间六颗翠绿芯片就是 SiC 裸片，上方不用铝丝改用重型铜夹互联', 'SiC 裸片', 'Six emerald SiC bare dies sit beneath heavy planar copper-clip busbars', 'SiC bare dies'],
    [24.6,29.2, '芯片底部用纳米银烧结死死焊在氮化硅陶瓷板上，导热又绝不漏电', '纳米银烧结', 'Nano-silver sintering bonds each die onto Si3N4 ceramic for brutal heat flow', 'Nano-silver sintering'],
    [29.4,33.6, '最底下布满 24 根铜针翅直接泡进防冻液，瞬间带走上千瓦废热', '直接泡进防冻液', '24 copper pin-fins sit straight inside coolant to dump kilowatts of heat', 'copper pin-fins'],

    // 第 2 层 (34 - 58s): 物理底层密码 — 3 倍禁带宽度 × 10 倍击穿场强
    [34.4,39.4, '为什么碳化硅能吊打用了半个世纪的硅？切开芯片漂移层一眼秒懂', '芯片漂移层', 'Zoom into the drift layer to see why SiC crushes 50-year-old Silicon', 'drift layer'],
    [39.6,44.6, '左边的硅芯片耐压弱，扛 1200V 得堆 120 微米厚，电阻大又疯狂发热', '120 微米厚', 'Left: Silicon needs a fat 120 μm drift block—high resistance & heat', '120 μm drift block'],
    [44.8,50.8, '右边的碳化硅原子键牢不可破，击穿场强翻 10 倍，12 微米薄就扛住！', '击穿场强翻 10 倍', 'Right: SiC handles 10× field strength—only 12 μm blocks 1,200 volts!', '10× field strength'],
    [51.0,57.6, '芯片薄十倍，导通电阻暴降、导热率翻 3 倍，彻底告别高温热失控', '导热率翻 3 倍', '10× thinner drift slashes resistance while conducting heat 3× faster', '3× faster'],

    // 第 3 层 (58 - 84s): 碳化硅为什么贵得离谱？2300℃ 盲盒长晶四大炼狱
    [58.4,64.2, '既然碳化硅这么神，为什么至今还是贵得像黄金？全卡在长晶炉里！', '全卡在长晶炉里', 'If SiC is this good, why does it cost like gold? Look inside the furnace!', 'inside the furnace'],
    [64.4,70.2, '硅可以熔化拉单晶，碳化硅没有液态，必须 2300℃ 升华气相沉积', '2300℃ 升华', 'SiC never melts—it sublimates at 2,300 °C inside a sealed graphite box', '2,300 °C'],
    [70.4,76.8, '炉子整整烧七天，顶上晶锭才长出两厘米厚，比硅慢整整两百倍', '七天仅长两厘米', 'Seven nonstop days grow just 20 mm of crystal—200× slower than silicon', '200× slower'],
    [77.0,83.6, '长好后硬度高达莫氏 9.5 级仅次金刚石，切一片晶圆要磨十几个小时', '莫氏 9.5 级', 'At Mohs 9.5 hardness—just below diamond—slicing one wafer takes hours', 'Mohs 9.5 hardness'],

    // 第 4 层 (84 - 110s): 关断拖尾电流对比 + 800V 碳化硅四大王牌优势
    [84.4,90.4, '更狠的是开关速度！对比示波器波形，传统硅 IGBT 关断自带长拖尾', '关断自带长拖尾', 'Now watch the oscilloscope: Silicon IGBTs suffer a huge turn-off tail current', 'turn-off tail current'],
    [90.6,96.8, '碳化硅是单极器件零拖尾，切开关快 5 倍，逆变器开关损耗暴降 70%！', '开关损耗暴降 70%', 'SiC switches cleanly with ZERO tail—slashing inverter switching loss 70%!', 'switching loss 70%'],
    [97.4,103.6, '四大硬核红利，直接让 800V 碳化硅成为高端电动车的必选项：', '四大硬核红利', 'Four real-world gains make 800V SiC mandatory on flagship EVs:', 'Four real-world gains'],
    [103.8,109.6, '续航多跑 5%–10%、10 分钟超充、电控减半、耐 175℃ 不降频', '续航多跑 5%–10%', '+5–10% range, 10-min 800V charging, half-size inverter, 175 °C rating', '+5–10% range'],

    // 第 5 层 (110 - 128s): 800V 碳化硅两大隐形大坑（寄生电感振铃 + 锡焊开裂）
    [110.4,115.6, '碳化硅虽猛却暗藏两大工程深坑！第一坑：开关太快引发电压过冲', '开关太快电压过冲', 'SiC has two brutal traps! Trap #1: ultra-fast edges trigger voltage ringing', 'voltage ringing'],
    [115.8,119.6, '微秒级 800V 飙升会让普通焊线震出千伏尖峰，直接击穿芯片栅极', '直接击穿芯片栅极', 'Tiny stray inductance causes 1,000V spikes that blow out the thin gate oxide', '1,000V spikes'],
    [119.8,127.6, '破局必杀技：叠层超低感母排压到 10 纳亨，配纳米银烧结抗热震十倍', '纳米银烧结抗热震', 'The fix: <10 nH copper-clip busbars + nano-silver sintering for 10× cycle life', '<10 nH copper-clip'],

    // 第 6 层 (128 - 143s): 三代功率半导体对照表 + 800V 碳化硅三红线
    [128.4,135.8, '手机快充选氮化镓，平价 400V 选硅 IGBT，800V 旗舰主驱必选碳化硅', '800V 必选碳化硅', 'Phone chargers: GaN · Budget 400V EVs: Si IGBT · 800V Flagships: SiC', '800V Flagships: SiC'],
    [136.2,142.6, '800V 逆变器三红线：杂散电感低于 10nH、银烧结配氮化硅、负压关断', '杂散电感低于 10nH', '800V rules: <10 nH stray L, Ag-sinter + Si3N4 AMB, −4V gate turn-off', '<10 nH stray L'],

    // 第 7 层 (143 - 156s): 6 行硬核速查表 — 截图留着
    [143.4,149.4, '把这六条 800V 碳化硅 SiC 功率芯片硬核准则直接存好', '六条碳化硅准则', 'Save these six 800V SiC Power MOSFET engineering & design rules', 'six 800V SiC'],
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
          drawSeg(pre, xStart, '#F6F9FF');
          drawSeg(mid, xStart + wPre, '#6AF0D0');
          drawSeg(post, xStart + wPre + wMid, '#F6F9FF');
        } else {
          drawSeg(str, xStart, '#F6F9FF');
        }
        x.restore();
      });
      return;
    }
  }

  /* ==================== 5. 异步加载全部 16 个 CadQuery GLB 并注册主影片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([n, m]) => loadPart(n, m))).then(() => {
    const CUTS = [0, 6.2, 12.2, 15.0, 24.6, 34.0, 44.8, 58.0, 77.0, 84.0, 97.2, 110.0, 119.6, 128.0, 136.0, 143.0, 156.0];

    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.024,
      meta: {
        episode: 'ep32_sic_power_mosfet',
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

        /* ==================== 开场钩子 (0.0 - 15.0s): Si 砖块 vs SiC 薄片 → 800V 碳化硅模块 → 片名卡 ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.3, 'warn_impact', {});
          fr.sfx(3.3, 'caliper_ping', { pitch: 'G6', pan: 0.35 });
          fr.sfx(6.4, 'sic_pulse', { dur: 3.2 });
          fr.sfx(12.2, 'chord', { gain: 0.9 });
          if (collecting) return;

          if (t < 6.2) {
            const yaw = lerp(-0.32, 0.25, seg(t, 0.0, 6.2));
            if (need3D) {
              useThree = true;
              setOrtho(4.65, [17.0 * Math.sin(yaw), 5.6, 17.0 * Math.cos(yaw)], [0.0, 1.55, 0.0]);
              PARTS.si_igbt_thick_drift.visible = true;
              PARTS.si_igbt_thick_drift.position.set(-3.1, 0, 0);
              PARTS.si_igbt_top_metal.visible = true;
              PARTS.si_igbt_top_metal.position.set(-3.1, 0, 0);

              PARTS.sic_substrate_base.visible = true;
              PARTS.sic_substrate_base.position.set(3.1, 0, 0);
              PARTS.sic_thin_drift.visible = true;
              PARTS.sic_thin_drift.position.set(3.1, 0, 0);
              PARTS.sic_trench_gate_top.visible = true;
              PARTS.sic_trench_gate_top.position.set(3.1, 0, 0);
            }
            const pSi = snappyWindow(f, Math.round(0.35 * FPS), Math.round(6.0 * FPS));
            const pSic = snappyWindow(f, Math.round(3.15 * FPS), Math.round(6.0 * FPS));
            const [lx, ly] = projCQ(-3.1, 0, 3.6);
            const [rx, ry] = projCQ(3.1, 0, 1.6);
            drawFormulaPill(fr, lx, 148, '硅 IGBT · 1200V 需 120 μm 巨厚硅砖', 'Si IGBT: 120 μm Thick Drift Brick', pSi, { color: '#FF9478', fill: '#261414' });
            drawFormulaPill(fr, rx, 148, '碳化硅 SiC · 仅 12 μm（1/10 薄！）', 'SiC MOSFET: Only 12 μm (1/10th!)', pSic, { color: '#6AF0D0', fill: '#0E2422' });
            fr.g({ a: pSi.a }, () => {
              fr.text(L('高电阻 · 慢拖尾 · 易发烫', 'High Rds · Slow Tail · Hot'), lx, 824, { font: 'sansm', size: 32, color: '#FFA490', shadow: 0.85 });
            });
            fr.g({ a: pSic.a }, () => {
              fr.text(L('10× 击穿场强 · 3× 导热率', '10× Breakdown Field · 3× Thermal'), rx, 824, { font: 'sansm', size: 32, color: '#6AF0D0', shadow: 0.85 });
            });
          } else if (t < 12.2) {
            const yaw = lerp(-0.55, 0.52, seg(t, 6.2, 12.2));
            if (need3D) {
              useThree = true;
              setOrtho(5.20, [19.5 * Math.sin(yaw), 9.6, 19.5 * Math.cos(yaw)], [0.0, 0.5, 0.0]);
              PARTS.copper_cooling_channels.visible = true;
              PARTS.copper_pinfin_baseplate.visible = true;
              PARTS.amb_ceramic_substrate.visible = true;
              PARTS.silver_sinter_layer.visible = true;
              PARTS.sic_mosfet_dies_6.visible = true;
              PARTS.copper_clip_busbars.visible = true;
              PARTS.module_housing_frame.visible = true;
            }
            const pMod = snappyWindow(f, Math.round(6.45 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 138, '800V 车规级碳化硅 SiC 主驱逆变器模块 · 续航 +10%！', '800V Automotive SiC Inverter Module · +10% EV Range!', pMod, { color: '#6AF0D0', fill: '#0E2422' });
          } else {
            const pT = snappyWindow(f, Math.round(12.2 * FPS), Math.round(15.0 * FPS));
            fr.g({ a: pT.a, s: pT.s, at: [W * 0.5, H * 0.45] }, () => {
              fr.text(L('碳化硅 SiC 功率芯片', 'SiC POWER CHIPS'), 0, -40, {
                font: 'serif', size: isEN() ? 106 : 114, track: 6, color: '#EEF8FF', shadow: 0.9,
              });
              fr.line(-380, 48, 380, 48, { color: '#6AF0D0', w: 2.6, a: 0.85 });
              fr.text(L('3× 禁带宽度 · 10× 击穿场强 · 800V 超充心脏', '3× Bandgap · 10× Breakdown Field · 800V EV Heart'), 0, 114, {
                font: 'sansm', size: isEN() ? 34 : 40, track: 2, color: '#9EE8DC', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 800V 碳化硅功率模块六层爆炸拆解 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(17.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(18.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(19.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(20.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(21.2, 'witness_tick', { pan: 0.0 });
          fr.sfx(25.2, 'sic_pulse', { dur: 3.5 });
          fr.sfx(30.0, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '800V SiC 模块六层封装', '6-Layer 800V SiC Module', '', '', sk);

          const ex = (t < 24.6)
            ? E.io3(seg(t, 15.4, 18.2))
            : lerp(1.0, 0.0, E.io3(seg(t, 24.6, 28.4)));
          const yaw = lerp(0.56, 0.28, seg(t, 15.0, 34.0));

          if (need3D) {
            useThree = true;
            setOrtho(6.15, [21 * Math.sin(yaw), 10.4, 21 * Math.cos(yaw)], [0.0, 1.35, 0.0]);
            PARTS.copper_cooling_channels.visible = true;
            PARTS.copper_cooling_channels.position.set(0, 0, -1.2 * ex);
            PARTS.copper_pinfin_baseplate.visible = true;
            PARTS.copper_pinfin_baseplate.position.set(0, 0, -0.5 * ex);
            PARTS.amb_ceramic_substrate.visible = true;
            PARTS.amb_ceramic_substrate.position.set(0, 0, 0.25 * ex);
            PARTS.silver_sinter_layer.visible = true;
            PARTS.silver_sinter_layer.position.set(0, 0, 0.78 * ex);
            PARTS.sic_mosfet_dies_6.visible = true;
            PARTS.sic_mosfet_dies_6.position.set(0, 0, 1.35 * ex);
            PARTS.copper_clip_busbars.visible = true;
            PARTS.copper_clip_busbars.position.set(0, 0, 2.05 * ex);
            PARTS.module_housing_frame.visible = true;
            PARTS.module_housing_frame.position.set(0, 0, 2.85 * ex);
          }

          if (t < 24.6) {
            const p1 = snappyWindow(f, Math.round(17.2 * FPS), Math.round(24.2 * FPS));
            const p2 = snappyWindow(f, Math.round(18.2 * FPS), Math.round(24.2 * FPS));
            const p3 = snappyWindow(f, Math.round(19.2 * FPS), Math.round(24.2 * FPS));
            const p4 = snappyWindow(f, Math.round(20.2 * FPS), Math.round(24.2 * FPS));
            const p5 = snappyWindow(f, Math.round(21.2 * FPS), Math.round(24.2 * FPS));

            const [cX, cY] = projCQ(1.8, 0.0, 1.15 + 2.05 * ex);
            const [dX, dY] = projCQ(-1.6, 0.0, 0.95 + 1.35 * ex);
            const [aX, aY] = projCQ(2.1, 0.0, 0.55 + 0.25 * ex);
            const [pX, pY] = projCQ(-2.4, 0.0, -0.20 - 0.5 * ex);
            const [wX, wY] = projCQ(2.3, 0.0, -1.18 - 1.2 * ex);

            drawBareLeader(fr, cX, cY, 1425, 225, '重型铜夹超低感母排', 'Low-L Copper-Clip Busbars', p1, { align: 'l', color: '#FFB478' });
            drawBareLeader(fr, dX, dY, 445, 290, '6 颗 1200V SiC 裸片', '6× 1200V SiC MOSFET Dies', p2, { align: 'r', color: '#6AF0D0' });
            drawBareLeader(fr, aX, aY, 1445, 480, '纳米银烧结 + Si3N4 陶瓷板', 'Nano-Silver + Si3N4 AMB', p3, { align: 'l', color: '#E8F2FF' });
            drawBareLeader(fr, pX, pY, 435, 625, '24 根直冷针翅铜底板', '24-Pin Direct Copper Cooler', p4, { align: 'r', color: '#FFA468' });
            drawBareLeader(fr, wX, wY, 1430, 745, '集成水道外壳（直冲散热）', 'Direct Liquid-Cooling Jacket', p5, { align: 'l', color: '#8EE4FF' });
          } else {
            const pRun = snappyWindow(f, Math.round(25.2 * FPS), Math.round(33.5 * FPS));
            drawFormulaPill(fr, W * 0.5, 144, '铜夹母排 + SiC 裸片 + 纳米银烧结 + 针翅直冷 = 800V 狂暴电控', 'Copper-Clip + SiC Dies + Ag-Sinter + Pin-Fin = 800V Inverter', pRun, { color: '#6AF0D0', fill: '#0E2422' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 物理底层对比（Si 120μm vs SiC 12μm 漂移层） ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(45.0, 'step_chime', { idx: 3, pan: 0.45 });
          fr.sfx(51.4, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '10× 击穿场强底层密码', '10× Breakdown Field Secret', '1200V 漂移层厚度直击', '1200V Drift Layer Cutaway', sk);

          const yaw2 = lerp(-0.24, 0.24, seg(t, 34.0, 58.0));
          if (need3D) {
            useThree = true;
            setOrtho(4.65, [17.5 * Math.sin(yaw2), 5.2, 17.5 * Math.cos(yaw2)], [0.0, 1.55, 0.0]);
            PARTS.si_igbt_thick_drift.visible = true;
            PARTS.si_igbt_thick_drift.position.set(-3.3, 0, 0);
            PARTS.si_igbt_top_metal.visible = true;
            PARTS.si_igbt_top_metal.position.set(-3.3, 0, 0);

            PARTS.sic_substrate_base.visible = true;
            PARTS.sic_substrate_base.position.set(3.3, 0, 0);
            PARTS.sic_thin_drift.visible = true;
            PARTS.sic_thin_drift.position.set(3.3, 0, 0);
            PARTS.sic_trench_gate_top.visible = true;
            PARTS.sic_trench_gate_top.position.set(3.3, 0, 0);
          }

          const [lx] = projCQ(-3.3, 0, 1.7);
          const [rx] = projCQ(3.3, 0, 1.7);
          const pL = snappyPop(f, Math.round(35.0 * FPS));
          const pR = snappyPop(f, Math.round(44.8 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('传统硅 Si IGBT (1200V)', 'Silicon Si IGBT (1200V)'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#FF9478', shadow: 0.88 });
            fr.text(L('禁带宽度 1.1 eV · 漂移层被迫厚达 120 μm', '1.1 eV Bandgap · Fat 120 μm Drift Layer'), lx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('× 导通电阻大 · 导热率仅 150 W/m·K', '× High Rds(on) · Only 150 W/m·K Thermal'), lx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#FF8470', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('碳化硅 SiC MOSFET (1200V)', 'SiC MOSFET (1200V)'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#6AF0D0', shadow: 0.88 });
            fr.text(L('禁带宽度 3.26 eV · 仅需 12 μm 超薄漂移层！', '3.26 eV Bandgap · Ultra-Thin 12 μm Drift!'), rx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('✓ 厚度缩 10 倍 · 导热飙至 490 W/m·K (3×)', '✓ 10× Thinner · 490 W/m·K Thermal (3×!)'), rx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#6AF0D0', shadow: 0.88 });
            if (t >= 51.4) {
              const pc = snappyPop(f, Math.round(51.4 * FPS));
              drawCheck(fr, rx + (isEN() ? 252 : 308), 162, 20, '#6AF0D0', pc.a);
            }
          });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 2300℃ PVT 长晶炉与莫氏 9.5 级切割四大炼狱 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.4, 'pvt_furnace', { dur: 3.6 });
          fr.sfx(70.4, 'step_chime', { idx: 2 });
          fr.sfx(77.2, 'wire_slice', { dur: 2.8 });
          fr.sfx(80.8, 'confirm_chime', {});
          if (collecting) return;

          const step = t < 64.4 ? 1 : (t < 70.4 ? 2 : (t < 77.0 ? 3 : 4));
          drawLayerHUD(fr, 3, '碳化硅制造四大炼狱', '4 Brutal SiC Hurdles', '为什么贵得像黄金？', 'Why SiC Costs Like Gold', sk);

          const yaw = lerp(-0.35, 0.35, seg(t, 58.0, 84.0));
          if (need3D) {
            useThree = true;
            // 左半屏 3D 展示：前 3 步为 2300°C PVT 石墨升华长晶炉，第 4 步切为 8 英寸超硬碳化硅晶圆片栈！
            setOrtho(4.65, [2.15 + 15.5 * Math.sin(yaw), 5.6, 15.5 * Math.cos(yaw)], [2.15, 2.05, 0.0]);
            if (step < 4) {
              PARTS.pvt_graphite_crucible.visible = true;
              PARTS.sic_powder_source.visible = true;
              PARTS.sic_crystal_boule.visible = true;
              PARTS.sic_crystal_boule.rotation.set(0, 0, t * 1.1);
              furnaceLight.position.set(0.0, 1.5, 1.0);
              furnaceLight.intensity = 7.2 * (0.75 + 0.25 * Math.sin(t * 8.0));
            } else {
              PARTS.sic_8inch_wafer_stack.visible = true;
              PARTS.sic_8inch_wafer_stack.position.set(0, 0, 0.6);
              PARTS.sic_8inch_wafer_stack.rotation.set(0, 0, t * 0.9);
            }
          }

          if (step < 4) {
            // 2300°C 气相升华微粒由底部红热粉源袅袅上升至顶部晶锭！
            for (let p = 0; p < 12; p++) {
              const phase = ((t * 0.65 + p * 0.19) % 1.0);
              const px = Math.sin(p * 2.3 + t * 1.8) * 1.15;
              const pz = lerp(1.15, 2.65, phase);
              const [sx, sy] = projCQ(px, 0.0, pz);
              const al = Math.sin(phase * Math.PI);
              fr.circle(sx, sy, 4.5 + 2.5 * al, { fill: phase > 0.65 ? '#6AF0D0' : '#FFAE5C', a: 0.72 * al });
            }
            const [fx, fy] = projCQ(0, 0, 0.78);
            fr.glow(fx, fy, 95, '#FF7828', 0.36);
          }

          const steps = [
            { id: 1, y: 175, col: '#FF9E64', cnT: '01 2300℃ 盲盒升华长晶', enT: '01 2,300 °C Sublimation', cnD: 'SiC 无液态，密封石墨坩埚内黑盒气相沉积', enD: 'No liquid phase—vapor grows blind in graphite' },
            { id: 2, y: 335, col: '#FFD479', cnT: '02 龟速生长：7 天仅 2 厘米', enT: '02 7 Days → Just 20 mm', cnD: '长晶速度仅 0.2 mm/小时，比拉单晶硅慢 200 倍', enD: '0.2 mm/hr growth—200× slower than Silicon' },
            { id: 3, y: 495, col: '#9EE6F8', cnT: '03 晶型严苛 · 零微管外延', enT: '03 Pure 4H-SiC Polytype', cnD: '200 多种晶型只要 4H 型，一颗微管整片报废', enD: 'Only 4H polytype works; 1 defect kills a die' },
            { id: 4, y: 655, col: '#6AF0D0', cnT: '04 莫氏 9.5 级金刚线极难切', enT: '04 Mohs 9.5 Wafer Slicing', cnD: '硬度仅次金刚石，切一片 8 英寸晶圆耗十余小时', enD: 'Near-diamond hardness; laser/wire slicing takes hrs' },
          ];
          steps.forEach((s) => {
            const active = (s.id === step);
            const bx = 1085, bw = 770, bh = 136;
            fr.g({ a: active ? 1.0 : 0.40 }, () => {
              fr.rect(bx, s.y, bw, bh, { r: 18, fill: active ? '#14202D' : '#0E151E', a: 0.94 });
              fr.rect(bx, s.y, bw, bh, { r: 18, color: active ? s.col : '#42556B', w: active ? 3.0 : 1.5 });
              fr.text(L(s.cnT, s.enT), bx + 30, s.y + 48, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 36, align: 'l', color: active ? s.col : '#9FB2C6' });
              fr.text(L(s.cnD, s.enD), bx + 30, s.y + 98, { font: 'sansm', size: isEN() ? 26 : 30, align: 'l', color: active ? '#F2F7FF' : '#7D90A6' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 开关拖尾损耗波形对比 + 800V 四大王牌优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isWave = (t < 97.2);
          drawLayerHUD(fr, 4, isWave ? '开关损耗直降 70%' : '800V 碳化硅四大红利', isWave ? '−70% Switching Losses' : '4 Core 800V EV Gains', '', '', sk);

          if (isWave) {
            const cols2 = [
              {
                cx: 525, trig: 84.8, col: '#FF9478', isSiC: false,
                cnT: '传统硅 IGBT 关断波形', enT: 'Si IGBT Turn-Off Wave',
                cnM: '双极少子复合慢 → 关断拖出巨大“尾电流”', enM: 'Slow bipolar carriers drag huge tail current',
                cnA: '× 每次开关都在白烧热能 · 频率卡死 10 kHz', enA: '× Massive switching heat · Stuck <10 kHz',
              },
              {
                cx: 1395, trig: 88.2, col: '#6AF0D0', isSiC: true,
                cnT: '碳化硅 SiC MOSFET 关断波形', enT: 'SiC MOSFET Turn-Off Wave',
                cnM: '单极多数载流子 → 刀切般瞬间归零无拖尾！', enM: 'Unipolar snap-off — razor-sharp ZERO tail!',
                cnA: '✓ 开关损耗暴降 70% · 飙上 50 kHz+ 超高频', enA: '✓ −70% switching loss · 50 kHz+ frequency',
              },
            ];
            cols2.forEach((c) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 800, ch = 540, cy = 485;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#121A24', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: c.col, w: 2.4 });
                fr.text(L(c.cnT, c.enT), 0, -206, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: c.col });
                fr.line(-cw * 0.43, -158, cw * 0.43, -158, { color: '#3F546C', w: 1.5, a: 0.65 });

                // 示波器窗口
                fr.rect(-320, -130, 640, 215, { r: 12, fill: '#0A1018', color: '#34495E', w: 1.6 });
                const x = fr.x;
                x.save();
                // 坐标网格线
                x.strokeStyle = 'rgba(130,170,210,0.16)';
                x.lineWidth = 1.2;
                for (let gy = -80; gy <= 60; gy += 45) {
                  x.beginPath(); x.moveTo(-300, gy); x.lineTo(300, gy); x.stroke();
                }
                // 电流关断曲线
                x.lineCap = 'round'; x.lineJoin = 'round';
                if (!c.isSiC) {
                  // 红色拖尾损耗阴影区域
                  x.fillStyle = 'rgba(255, 92, 68, 0.34)';
                  x.beginPath();
                  x.moveTo(-80, -85); x.lineTo(-40, -10); x.quadraticCurveTo(45, 25, 215, 58); x.lineTo(-80, 58); x.closePath();
                  x.fill();
                  // IGBT 电流曲线
                  x.strokeStyle = '#FF866E'; x.lineWidth = 5.0;
                  x.beginPath();
                  x.moveTo(-290, -85); x.lineTo(-80, -85); x.lineTo(-40, -10); x.quadraticCurveTo(45, 25, 215, 58); x.lineTo(295, 58);
                  x.stroke();
                } else {
                  // SiC 极窄损耗阴影 + 刀切方波
                  x.fillStyle = 'rgba(106, 240, 208, 0.25)';
                  x.fillRect(-80, -85, 18, 143);
                  x.strokeStyle = '#6AF0D0'; x.lineWidth = 5.0;
                  x.beginPath();
                  x.moveTo(-290, -85); x.lineTo(-80, -85); x.lineTo(-64, 58); x.lineTo(295, 58);
                  x.stroke();
                }
                x.restore();
                fr.text(c.isSiC ? L('零拖尾 · 极速归零 (−70%)', 'Zero Tail · Instant (−70%)') : L('拖尾热损耗区 (Tail Loss)', 'Wasted Tail Heat Loss'), c.isSiC ? -34 : -26, -64, { font: 'sansm', size: 24, align: 'l', color: c.col, shadow: 0.9 });

                fr.text(L(c.cnM, c.enM), 0, 134, { font: 'sansm', size: isEN() ? 27 : 32, color: '#EEF5FF' });
                fr.text(L(c.cnA, c.enA), 0, 198, { font: 'sansm', size: isEN() ? 27 : 32, color: c.col });
              });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '整车续航凭空暴涨 5%–10%', enT: '+5% to +10% Real EV Range', cnD: '逆变器全工况效率破 99%，城市拥堵低载更省电', enD: '99%+ inverter efficiency shines in city stop-and-go', cnS: '同续航可省下几千块电池包成本', enS: 'Saves battery pack size & cost per EV', col: '#6AF0D0' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '解锁 800V 10 分钟极速超充', enT: '10-Min 800V Ultra Charging', cnD: '1200V 高耐压稳稳撑起 800V 平台，电流减半线更细', enD: '1200V rating powers 800V packs at half the current', cnS: '充电 10 分钟狂补 400 公里续航', enS: 'Adds 400 km range in 10 minutes flat', col: '#8EE4FF' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '电控与电感体积重量砍半', enT: 'Half-Size E-Drive Inverter', cnD: '50 kHz 超高开关频率让滤波电容电感大幅瘦身', enD: '50 kHz switching shrinks bulky filter inductors', cnS: '轻松塞进超薄多合一电驱桥', enS: 'Fits ultra-compact 8-in-1 e-axles', col: '#FFD479' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '耐 175℃+ 高温零热衰减', enT: '175 °C+ High-Temp Muscle', cnD: '3× 硅导热率 + 高结温上限，赛道连续弹射不降频', enD: '3× thermal conductivity eliminates track derating', cnS: '高负载散热水冷系统更轻更稳', enS: 'Lighter, simpler thermal cooling loop', col: '#FFA874' },
            ];
            advs.forEach((a) => {
              const pop = snappyPop(f, Math.round(a.trig * FPS));
              const cw = 800, ch = 280;
              fr.g({ at: [a.cx, a.cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, fill: '#121A24', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, color: a.col, w: 2.4 });
                fr.text(a.tag, -cw * 0.5 + 48, -74, { font: 'mono', size: 46, align: 'l', color: a.col });
                fr.text(L(a.cnT, a.enT), -cw * 0.5 + 132, -74, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 43, align: 'l', color: '#F4F9FF' });
                fr.line(-cw * 0.44, -22, cw * 0.44, -22, { color: '#3F546C', w: 1.5, a: 0.65 });
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: '#DCE6F4' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 800V 碳化硅两大隐形工程深坑 ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'warn_impact', {});
          fr.sfx(119.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 5, '800V 碳化硅两大工程深坑', 'Two Brutal 800V SiC Traps', '超快开关电压尖峰与热震', 'Ringing Spikes & Thermal Shock', sk);

          const isFix = (t >= 119.6);
          const yaw5 = lerp(-0.42, 0.42, seg(t, 110.0, 128.0));
          if (need3D) {
            useThree = true;
            setOrtho(5.25, [19.0 * Math.sin(yaw5), 9.6, 19.0 * Math.cos(yaw5)], [0.0, 0.65, 0.0]);
            PARTS.copper_pinfin_baseplate.visible = true;
            PARTS.amb_ceramic_substrate.visible = true;
            PARTS.silver_sinter_layer.visible = true;
            PARTS.sic_mosfet_dies_6.visible = true;
            PARTS.copper_clip_busbars.visible = true;
            PARTS.copper_clip_busbars.position.set(0, 0, isFix ? 0.35 : 0.75);
          }

          if (!isFix) {
            const p1 = snappyWindow(f, Math.round(110.4 * FPS), Math.round(119.3 * FPS));
            drawFormulaPill(fr, W * 0.5, 146, '大坑：dV/dt 飙破 50 V/ns → 寄生电感炸出 1000V 电压尖峰！', 'Trap: 50 V/ns dV/dt Triggers 1,000V Stray-Inductance Spikes!', p1, { color: '#FF8A72', fill: '#281414' });
            const [sX, sY] = projCQ(0.0, 0.0, 1.35);
            const fl = 0.55 + 0.45 * Math.sin(t * 28.0);
            fr.glow(sX, sY, 120, '#FF4E38', 0.55 * fl);
            drawBareLeader(fr, sX, sY, 1445, 360, '传统铝丝寄生电感大 → 震穿栅极', 'High-L Bond Wires → Gate Breakdown', p1, { align: 'l', color: '#FF9478' });
            const [bX, bY] = projCQ(-1.6, 0.0, 0.72);
            drawBareLeader(fr, bX, bY, 445, 635, '普通锡焊 175℃ 热循环极易开裂', 'Tin Solder Cracks at 175 °C Cycles', p1, { align: 'r', color: '#FFD479' });
          } else {
            const p2 = snappyWindow(f, Math.round(119.6 * FPS), Math.round(127.7 * FPS));
            drawFormulaPill(fr, W * 0.5, 146, '破局：重型铜夹 (<10 nH) + 纳米银烧结 + 氮化硅 AMB 陶瓷！', 'Fix: <10 nH Copper-Clip + Nano-Silver Sinter + Si3N4 AMB!', p2, { color: '#6AF0D0', fill: '#0E2422' });
            const [cX, cY] = projCQ(1.2, 0.0, 1.50);
            const [agX, agY] = projCQ(-1.4, 0.0, 0.76);
            drawBareLeader(fr, cX, cY, 1440, 355, '铜夹母排压低电感 < 10 nH', 'Copper-Clip Busbar (<10 nH)', p2, { align: 'l', color: '#6AF0D0' });
            drawBareLeader(fr, agX, agY, 445, 625, '纳米银烧结 · 抗热震寿命 ×10 倍', 'Nano-Silver Sinter · 10× Cycle Life', p2, { align: 'r', color: '#8EE4FF' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三代功率芯片对照表 + 800V 碳化硅三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '三代功率半导体对比' : '800V 碳化硅三红线', isTbl ? 'Power Semi Trade-Offs' : '800V SiC Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'SiC MOSFET', 'Silicon IGBT', 'GaN HEMT']
              : ['对比维度', '碳化硅 SiC', '传统硅 IGBT', '氮化镓 GaN'];
            const rows = isEN() ? [
              ['Voltage',     '800V – 1700V (King)',  '400V – 1200V',        '100V – 650V'],
              ['Switch Freq', '20 – 100 kHz (Low L)', '5 – 15 kHz (Tail)',   '200 kHz – 2 MHz'],
              ['Thermal',     '490 W/m·K (3× Si)',    '150 W/m·K',           '130 W/m·K (Lateral)'],
              ['Best Use',    '800V EV Main Drive',   'Budget 400V EVs',     'Phone / OBC Chargers'],
            ] : [
              ['耐压区间',   '800V – 1700V（王者）',  '400V – 1200V',        '100V – 650V'],
              ['开关频率',   '20 – 100 kHz（零拖尾）','5 – 15 kHz（拖尾热）', '200 kHz – 2 MHz'],
              ['导热能力',   '490 W/m·K（硅的 3 倍）','150 W/m·K',           '130 W/m·K（横向）'],
              ['最佳战场',   '800V 旗舰电车主驱',     '平价 400V 电车/工业',  '手机快充头 / 车载 OBC'],
            ];

            const pBox = snappyWindow(f, Math.round(128.2 * FPS), Math.round(135.8 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#121A24', a: 0.94 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#6AF0D0', w: 2.4 });
              fr.rect(cols[1], y0 + 2, cols[2] - cols[1], hdrH + 4 * rowH - 4, { fill: '#142C2B', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#182433', a: 0.90 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40,
                  color: c === 1 ? '#6AF0D0' : '#FFE094',
                });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#3F546C', w: 1.5, a: 0.6 });
              }

              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((128.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#3F546C', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 4; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, {
                      font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm',
                      size: isEN() ? 30 : 34,
                      color: c === 0 ? '#FFE094' : (c === 1 ? '#7CF8DC' : '#ECF4FF'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 136.4,
                cnT: '杂散电感死压 <10 nH', enT: 'Stray L Strictly < 10 nH',
                cnB: '高寄生电感炸出千伏振铃尖峰', enB: 'High stray L causes 1kV spikes',
                cnG: '叠层母排 + 铜夹互联 + 开尔文源极', enG: 'Laminated bus + Kelvin source',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '银烧结 + 氮化硅 AMB', enT: 'Ag-Sinter + Si3N4 AMB',
                cnB: '传统锡焊 175℃ 热疲劳爆裂', enB: 'Tin solder cracks at 175 °C',
                cnG: '纳米银烧结配针翅水冷稳跑十倍', enG: 'Nano-Ag + pin-fin → 10× life',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '门极 −4V 负压防误导通', enT: '−4V Negative Gate Drive',
                cnB: '米勒效应极易引发桥臂直通炸管', enB: 'Miller dV/dt triggers shoot-thru',
                cnG: '+18V 开通 / −4V 负压关断锁死', enG: '+18V ON / −4V OFF locks gate',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#121A24', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#6AF0D0', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 38, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#192432', color: '#455A70', w: 1.6 });
                if (i === 0) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#112A28', color: '#6AF0D0', w: 2.8 });
                  fr.text('L_stray < 10 nH', 0, -72, { font: 'mono', size: 28, color: '#7CF8DC' });
                } else if (i === 1) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#152432', color: '#8EE4FF', w: 2.8 });
                  fr.text('Ag-Sinter + Si3N4', 0, -72, { font: 'mono', size: 27, color: '#9EEAFF' });
                } else {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#221E14', color: '#FFD479', w: 2.8 });
                  fr.text('+18V / -4V Gate', 0, -72, { font: 'mono', size: 28, color: '#FFE094' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#3F546C', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#6AF0D0', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#7CF8DC' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '碳化硅 SiC 速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Physics',     '3× bandgap (3.26 eV) & 10× breakdown field → 1/10th drift thickness'],
            ['Switching',   'Unipolar MOSFET eliminates IGBT tail current → −70% switching loss'],
            ['EV Gains',    'Boosts real EV range 5%–10% & unlocks 10-min 800V ultra-fast charging'],
            ['Why Costly',  '2,300 °C PVT vapor growth (20 mm/week) + Mohs 9.5 hard wafer slicing'],
            ['Packaging',   'Nano-silver sintering + Si3N4 AMB ceramic + 24-pin direct liquid cooling'],
            ['800V Rules',  'Keep stray L < 10 nH (copper clips) & drive gate with +18V / −4V'],
          ] : [
            ['物理密码', '3× 禁带宽度 + 10× 击穿场强，1200V 漂移层厚度直砍为硅的 1/10'],
            ['零拖尾损', '单极开关零尾电流，逆变器开关损耗暴降 70%，频率飙上 50 kHz+'],
            ['电车红利', '整车真实续航凭空多跑 5%–10%，稳撑 800V 十分钟补能 400 公里'],
            ['贵在长晶', '2300℃ 升华盲盒七天仅长 2 厘米 + 莫氏 9.5 级超硬晶圆慢切'],
            ['车规封装', '纳米银烧结 + 氮化硅 AMB 陶瓷 + 铜针翅直冷，抗热震寿命翻 10 倍'],
            ['设计红线', '铜夹母排压杂散电感 < 10 nH，门极必用 +18V / −4V 负压防误导通'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#121A24', a: 0.94 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#6AF0D0', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#182636', a: 0.90 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（800V 碳化硅 SiC 功率芯片实战速查表）', 'Remember This — 800V SiC Power MOSFET Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#3F546C', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#3F546C', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#6AF0D0' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 30 : 34, align: 'l', color: '#F2F8FF' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#6AF0D0', rp.a);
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

        /* 洁净冷青蓝宝石影棚地平线光带 + 中央柔光背晕 + 1.5x 超采样 WebGL 合成 */
        fr.look.under = (!collecting) ? ((out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(14, 21, 32, 0.40)');
          bgG.addColorStop(0.42, 'rgba(26, 40, 58, 0.58)');
          bgG.addColorStop(0.54, 'rgba(34, 56, 78, 0.68)');
          bgG.addColorStop(0.76, 'rgba(22, 34, 50, 0.54)');
          bgG.addColorStop(1.00, 'rgba(11, 16, 24, 0.48)');
          out.fillStyle = bgG;
          out.fillRect(0, 0, W, H);

          const halo = out.createRadialGradient(W * 0.5, H * 0.47, 40, W * 0.5, H * 0.47, 760);
          halo.addColorStop(0.0, `rgba(90, 224, 200, ${0.20 * dip})`);
          halo.addColorStop(0.55, `rgba(60, 148, 198, ${0.12 * dip})`);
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
