/* ============================================================================
 * EP38 《金属强力旋压成型：火箭燃料箱与轻量化轮毂的“工业拉胚术”》
 * EP38 "Metal Flow Forming: How Rocket Tanks & Lightweight Wheels Are Spun"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Aerospace-Graphite & Forged-Silver / Molten-Gold Studio PBR + 15 CadQuery 2.8 B-Rep GLBs
 * 7-Layer Hardcore Metal-Forming Storytelling (156.00s @ 60 fps = 9,360 frames)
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

  /* ==================== 1. Three.js 1.5x 超采样航空锻银暖金影棚渲染器 ==================== */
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
    new THREE.MeshBasicMaterial({ color: 0x2A2622, side: THREE.BackSide })
  ));
  const addSoftbox = (pos, sz, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envSc.add(m);
  };
  addSoftbox([14, 18, 14], [18, 12], 0xFFF4E0);
  addSoftbox([-18, 12, 10], [16, 12], 0xC4E2FF);
  addSoftbox([2, 6, 22], [20, 12], 0xFFF2DC);
  addSoftbox([0, 14, -18], [22, 10], 0xFFE2B4);
  addSoftbox([0, -14, 6], [24, 18], 0x4C443C);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xFFF7EC, 0x3E362E, 1.45));
  const keyLight = new THREE.DirectionalLight(0xFFF3DE, 2.85);
  keyLight.position.set(12, 18, 14);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xA4D6FF, 1.55);
  rimLight.position.set(-14, 10, -10);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xFFE8C8, 1.30);
  fillLight.position.set(-2, 5, 18);
  threeScene.add(fillLight);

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
    headstock: new THREE.MeshStandardMaterial({ color: 0x525C68, metalness: 0.78, roughness: 0.36 }),
    mandrelSteel: new THREE.MeshStandardMaterial({ color: 0x7A8A9C, metalness: 0.88, roughness: 0.24 }),
    aeroSilver: new THREE.MeshStandardMaterial({ color: 0xDCE6F2, metalness: 0.94, roughness: 0.16 }),
    rollerGold: new THREE.MeshStandardMaterial({ color: 0xF0A652, metalness: 0.88, roughness: 0.20 }),
    blankAl: new THREE.MeshStandardMaterial({ color: 0xB8C6D6, metalness: 0.86, roughness: 0.26 }),
    wheelForged: new THREE.MeshStandardMaterial({ color: 0xE2ECF6, metalness: 0.94, roughness: 0.14 }),
    wheelCast: new THREE.MeshStandardMaterial({ color: 0x84909C, metalness: 0.72, roughness: 0.42 }),
    wrinkleRed: new THREE.MeshStandardMaterial({ color: 0xD67862, metalness: 0.76, roughness: 0.34 }),
  };

  const PART_MAT_MAP = {
    spindle_headstock: MATS.headstock,
    steel_mandrel_core: MATS.mandrelSteel,
    tailstock_clamp_pad: MATS.headstock,
    spun_rocket_shell: MATS.aeroSilver,
    flow_roller_a: MATS.rollerGold,
    flow_roller_b: MATS.rollerGold,
    flow_roller_c: MATS.rollerGold,
    blank_flat_disc: MATS.blankAl,
    conv_spun_cup: MATS.wheelCast,
    flow_formed_cone: MATS.aeroSilver,
    wheel_cast_preform: MATS.wheelCast,
    wheel_flow_barrel: MATS.wheelForged,
    wheel_roller_pair: MATS.rollerGold,
    wrinkled_rim_blank: MATS.wrinkleRed,
    sine_law_cone_good: MATS.aeroSilver,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x1A1816, transparent: true, opacity: 0.26 });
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
          fill: i === idx ? '#FFD479' : (i < idx ? '#B89862' : '#4E463C'),
        });
      }
      fr.text(L(`第${idx}层`, `STAGE ${idx}`), rx, 50, { font: 'mono', size: 22, align: 'r', color: '#E8CA8A' });
      fr.text(L(cnTitle, enTitle), rx, 82, { font: isEN() ? 'sansm' : 'serif', size: 24, align: 'r', color: '#F6F2EA', shadow: 0.7 });
      if (cnSub || enSub) {
        fr.text(L(cnSub, enSub), rx, 110, { font: 'sansm', size: 18, align: 'r', color: '#BDB4A6' });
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
    const fillCol = o.fill || '#1D1812';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.4, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  /* ==================== 4. 双语字幕节奏表（严格单行大字） ==================== */
  const SUBTITLES = [
    // 开场钩子 (0 - 15s)
    [0.3,  3.2, '火箭整流罩、超大型燃料箱底、还有豪车超轻轮毂，居然没有一条焊缝！', '没有一条焊缝', 'Rocket domes, propellant tanks, and sports wheels—with ZERO weld seams!', 'ZERO weld seams'],
    [3.3,  6.2, '既不是昂贵的整块掏空，也不靠万吨巨型冲压机，而是像陶艺“拉胚”一样转出来', '像陶艺拉胚一样', 'Not milled from giant blocks or stamped—they are spun like metallic pottery!', 'metallic pottery'],
    [6.4,  9.8, '一块实心厚铝板，被三颗金色数控旋轮边转边碾压，瞬间拉成航空级无缝薄壳', '航空级无缝薄壳', 'Three CNC rollers squeeze spinning metal straight into a seamless rocket cone', 'seamless rocket cone'],
    [9.9, 12.2, '材料利用率狂飙 95%，强度媲美锻造，轮毂还能凭空减重 20%！', '媲美锻造减重 20%', '95% material yield, forged-like grain flow, and 20% lighter alloy wheels!', '20% lighter'],
    [12.3,15.0, '今天拆透航天与性能车背后的金属塑性神技：强力旋压成型', '强力旋压成型', 'Inside Metal Flow Forming: Spinning Rocket Tanks & Lightweight Wheels', 'Metal Flow Forming'],

    // 第 1 层 (15 - 34s): 三轮数控强力旋压机核心构造
    [15.4,19.6, '把一台航天级三轮数控强力旋压机剖开，核心结构极简却力大无穷', '三轮数控强力旋压机', 'Cut open an aerospace 3-roller CNC flow-former—simple yet insanely powerful', '3-roller CNC'],
    [19.8,24.4, '正中是高硬度锥形钢芯模，金属坯料被液压尾顶死死压紧跟着主轴狂转', '锥形钢芯模', 'A hardened conical mandrel clamps the blank tight with a hydraulic tailstock', 'conical mandrel'],
    [24.6,29.2, '外围三颗金色硬质合金旋轮呈 120° 均匀包夹，彻底抵消径向侧推力', '三颗旋轮 120° 包夹', 'Three hardened rollers spaced 120° apart cancel radial deflection forces', '120° apart'],
    [29.4,33.6, '旋轮沿编程轨迹一路强力碾压，金属在局部高压下像橡皮泥般贴合芯模流动！', '像橡皮泥般流动', 'Under localized pressure, solid metal flows smoothly along the mandrel like clay!', 'flows smoothly'],

    // 第 2 层 (34 - 58s): 普通旋压 vs 强力剪切旋压（正弦定律 t₁ = t₀ · sin α！）
    [34.4,39.4, '旋压分两种绝活！把两种成型件切开看壁厚，差别直接决定它是锅碗还是火箭', '壁厚决定命运', 'Metal spinning splits into two worlds—cut both open to see the wall-thickness secret', 'wall-thickness secret'],
    [39.6,44.6, '左边普通旋压只是多道次弯曲贴模，壁厚基本不变，专做锅具与灯罩', '壁厚基本不变', 'Left: Conventional spinning bends sheet over passes—wall thickness stays constant', 'stays constant'],
    [44.8,50.8, '右边强力旋压一刀强力剪切变薄，壁厚严格服从铁律：t₁ = t₀ × sin(α)！', 't₁ = t₀ × sin(α)', 'Right: Shear Flow Forming thins walls strictly by the Sine Law: t₁ = t₀ · sin(α)!', 'Sine Law'],
    [51.0,57.6, '金属越压越薄、晶粒被强行压碎拉长，航天壳体强度瞬间暴涨 30% 以上！', '强度暴涨 30%', 'Thinning crushes & stretches the metal grains—boosting strength by 30%+!', 'strength by 30%+'],

    // 第 3 层 (58 - 84s): 汽车旋压轮毂黑科技（为什么比普通铸造轮毂轻 20%？）
    [58.4,64.2, '为什么保时捷、性能电车全把“旋压轮毂”当卖点？直接看轮辋拉薄全过程！', '旋压轮毂卖点', 'Why do sports cars brag about Flow-Formed wheels? Watch the barrel stretch!', 'Flow-Formed wheels'],
    [64.4,70.2, '先用低成本低压铸造做出轮辐中心和一圈肥厚粗短的圆筒毛坯', '低压铸造肥厚毛坯', 'First, low-pressure casting forms the spoked hub plus a thick, stubby barrel', 'thick, stubby barrel'],
    [70.4,76.8, '把轮坯加热软化上主轴狂转，双旋轮贴着桶壁一路强力推挤拉长一倍！', '强力推挤拉长一倍', 'Next, twin rollers press and stretch the hot spinning barrel to full width!', 'stretch the hot spinning'],
    [77.0,83.6, '原本松散的铸造轮辋瞬间变薄 30% 且致密如锻造，簧下质量狂减 20%！', '簧下质量狂减 20%', 'Porous cast metal turns 30% thinner & forged-dense—slashing unsprung weight 20%!', 'unsprung weight 20%'],

    // 第 4 层 (84 - 110s): 金属晶粒微观流线对比 + 强力旋压四大优势
    [84.4,90.4, '显微镜下放大一千倍，普通铸造金属内部全是疏松等轴晶与微小气孔', '疏松等轴晶气孔', 'At 1,000× zoom, cast metal is packed with coarse grains and micro-pores', 'coarse grains'],
    [90.6,96.8, '经过旋轮万吨局部滚压，气孔彻底压合、晶粒拉成致密纤维流线，抗疲劳翻倍！', '致密纤维流线', 'Intense roller shear seals pores into fibrous grain flow—doubling fatigue life!', 'fibrous grain flow'],
    [97.4,103.6, '四大硬核优势，让强力旋压成为航天储箱与轻量化轮毂的终极密码：', '四大硬核优势', 'Four industrial superpowers make Flow Forming unstoppable for aero & EVs:', 'Four industrial superpowers'],
    [103.8,109.6, '零焊缝整体承压、材料利用率 95%、局部点压省万吨模具、减重媲美锻造', '材料利用率 95%', 'Seamless strength, 95% yield, low-tonnage tooling, and forged-like light weight', '95% yield'],

    // 第 5 层 (110 - 128s): 旋压两大翻车噩梦（法兰起皱 vs 过度拉薄撕裂）
    [110.4,115.6, '强力旋压看着像拉陶胚般丝滑，参数错一点就会当场翻车成废铁！', '参数错一点就翻车', 'Flow forming looks effortless—yet one bad parameter ruins the part instantly!', 'ruins the part'],
    [115.8,119.6, '进给太慢或压下量不对，外圈金属受压失稳瞬间卷成波浪“起皱”，过薄直接拉裂', '失稳起皱或拉裂', 'Wrong feed or roller gap buckles the flange into waves—or tears the wall open!', 'buckles the flange'],
    [119.8,127.6, '破局铁律：死守正弦定律控壁厚，半锥角卡死 25°–60° 区间一次平滑成型！', '半锥角 25°–60°', 'The fix: obey the Sine Law strictly and keep half-cone angle α in 25°–60°!', '25°–60°'],

    // 第 6 层 (128 - 143s): 三大回转体成型工艺对照表 + 旋压三红线
    [128.4,135.8, '百万小件用冲压，复杂异形用五轴，大尺寸无缝薄壁回转体必选强力旋压', '必选强力旋压', 'Mass small shells: Stamp · Complex: 5-Axis CNC · Seamless cones: Flow Form', 'Flow Form'],
    [136.2,142.6, '旋压三红线：死守正弦定律、半锥角不低于 25°、三轮对称抵消径向力', '三轮对称抵消径向力', '3 flow-form rules: obey Sine Law, α ≥ 25°, and 3 balanced rollers at 120°', 'obey Sine Law'],

    // 第 7 层 (143 - 156s): 6 行避坑速查表 — 截图留着
    [143.4,149.4, '把这六条航天与轮毂强力旋压成型硬核设计准则直接存好', '六条旋压成型准则', 'Save these six Metal Spinning & Flow Forming engineering rules', 'six Metal Spinning'],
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
          drawSeg(pre, xStart, '#F7F3EC');
          drawSeg(mid, xStart + wPre, '#FFD479');
          drawSeg(post, xStart + wPre + wMid, '#F7F3EC');
        } else {
          drawSeg(str, xStart, '#F7F3EC');
        }
        x.restore();
      });
      return;
    }
  }

  /* ==================== 5. 异步加载全部 15 个 CadQuery GLB 并注册主影片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([n, m]) => loadPart(n, m))).then(() => {
    const CUTS = [0, 6.2, 12.2, 15.0, 24.6, 34.0, 44.8, 58.0, 70.4, 84.0, 97.2, 110.0, 119.6, 128.0, 136.0, 143.0, 156.0];

    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.024,
      meta: {
        episode: 'ep38_metal_flow_forming',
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

        /* ==================== 开场钩子 (0.0 - 15.0s): 平板坯料 → 无缝火箭整流罩 → 3 旋轮数控旋压机 → 片名卡 ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.3, 'caliper_ping', { pitch: 'E6', pan: -0.35 });
          fr.sfx(3.3, 'roller_flow', { dur: 2.8 });
          fr.sfx(6.4, 'roller_flow', { dur: 3.4 });
          fr.sfx(12.2, 'chord', { gain: 0.9 });
          if (collecting) return;

          if (t < 6.2) {
            const yaw = lerp(-0.26, 0.24, seg(t, 0.0, 6.2));
            if (need3D) {
              useThree = true;
              setOrtho(4.65, [17.5 * Math.sin(yaw), 6.2, 17.5 * Math.cos(yaw)], [0.0, 1.45, 0.0]);
              PARTS.blank_flat_disc.visible = true;
              PARTS.blank_flat_disc.position.set(-3.4, 0, 1.0);
              PARTS.blank_flat_disc.rotation.set(0, 0, t * 2.2);

              PARTS.sine_law_cone_good.visible = true;
              PARTS.sine_law_cone_good.position.set(3.2, 0, 0.0);
              PARTS.sine_law_cone_good.rotation.set(0, 0, t * 2.2);
            }
            const pL = snappyWindow(f, Math.round(0.35 * FPS), Math.round(6.0 * FPS));
            const pR = snappyWindow(f, Math.round(3.15 * FPS), Math.round(6.0 * FPS));
            const [lx] = projCQ(-3.4, 0, 1.5);
            const [rx] = projCQ(3.2, 0, 1.5);
            drawFormulaPill(fr, lx, 148, '起点 · 实心平板合金圆坯', 'Start: Solid Flat Alloy Disc', pL, { color: '#C8D6E6', fill: '#1A1F26' });
            drawFormulaPill(fr, rx, 148, '旋压成型 · 零焊缝航空薄壁锥壳！', 'Flow-Formed: Zero-Weld Aero Cone!', pR, { color: '#FFD479', fill: '#221A10' });
            fr.g({ a: pL.a }, () => {
              fr.text(L('无需万吨压机 · 无需昂贵整块切削', 'No 10k-ton press · No wasteful CNC milling'), lx, 824, { font: 'sansm', size: 30, color: '#D8DEE8', shadow: 0.85 });
            });
            fr.g({ a: pR.a }, () => {
              fr.text(L('材料利用率 95% · 晶粒致密媲美锻造', '95% yield · Forged-dense grain flow'), rx, 824, { font: 'sansm', size: 30, color: '#FFD479', shadow: 0.85 });
            });
          } else if (t < 12.2) {
            const yaw = lerp(-0.48, 0.45, seg(t, 6.2, 12.2));
            const u = (Math.sin(t * 1.4) * 0.5 + 0.5);
            const rz = 0.55 + 2.85 * u;
            const r_cone = 2.52 + (1.56 - 2.52) * ((rz - 0.06) / 3.88);
            const rr = r_cone + 0.92;
            const spin = t * 4.5;
            if (need3D) {
              useThree = true;
              setOrtho(5.65, [20 * Math.sin(yaw), 8.2, 20 * Math.cos(yaw)], [0.0, 2.0, 0.0]);
              PARTS.spindle_headstock.visible = true; PARTS.spindle_headstock.rotation.set(0, 0, spin);
              PARTS.steel_mandrel_core.visible = true; PARTS.steel_mandrel_core.rotation.set(0, 0, spin);
              PARTS.spun_rocket_shell.visible = true; PARTS.spun_rocket_shell.rotation.set(0, 0, spin);
              PARTS.tailstock_clamp_pad.visible = true; PARTS.tailstock_clamp_pad.rotation.set(0, 0, spin);
              PARTS.flow_roller_a.visible = true; PARTS.flow_roller_a.position.set(rr, 0, rz); PARTS.flow_roller_a.rotation.set(0, 0, -spin * 2);
              PARTS.flow_roller_b.visible = true; PARTS.flow_roller_b.position.set(-rr, 0, rz); PARTS.flow_roller_b.rotation.set(0, 0, -spin * 2);
              PARTS.flow_roller_c.visible = true; PARTS.flow_roller_c.position.set(0, rr, rz); PARTS.flow_roller_c.rotation.set(0, 0, -spin * 2);
            }
            const pMod = snappyWindow(f, Math.round(6.45 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 138, '航天级三轮数控强力旋压机 · 金属的“工业拉胚术”！', 'Aerospace 3-Roller CNC Flow Forming · Metallic Pottery!', pMod, { color: '#FFD479', fill: '#221A10' });
          } else {
            const pT = snappyWindow(f, Math.round(12.2 * FPS), Math.round(15.0 * FPS));
            fr.g({ a: pT.a, s: pT.s, at: [W * 0.5, H * 0.45] }, () => {
              fr.text(L('金属强力旋压成型', 'METAL FLOW FORMING'), 0, -40, {
                font: 'serif', size: isEN() ? 96 : 114, track: 6, color: '#FAF5EC', shadow: 0.9,
              });
              fr.line(-380, 48, 380, 48, { color: '#FFD479', w: 2.6, a: 0.85 });
              fr.text(L('零焊缝火箭壳体 · 95% 利用率 · 旋压轮毂减重 20%', 'Seamless Rocket Shells · 95% Yield · 20% Lighter Wheels'), 0, 114, {
                font: 'sansm', size: isEN() ? 34 : 40, track: 2, color: '#E8D8BC', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 三轮数控强力旋压机核心结构拆解 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(17.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(18.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(19.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(20.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(21.2, 'witness_tick', { pan: 0.0 });
          fr.sfx(25.2, 'roller_flow', { dur: 3.6 });
          fr.sfx(30.0, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '三轮旋压机五大核心', '5-Part CNC Flow-Former', '', '', sk);

          const u = seg(t, 15.0, 34.0);
          const feed = (t < 24.6) ? 0.55 : (0.15 + 0.75 * Math.abs(Math.sin((t - 24.6) * 0.9)));
          const rz = 0.55 + 2.85 * feed;
          const r_cone = 2.52 + (1.56 - 2.52) * ((rz - 0.06) / 3.88);
          const rr = r_cone + 0.92;
          const yaw = lerp(0.42, 0.16, u);
          const spin = t * 4.2;

          if (need3D) {
            useThree = true;
            setOrtho(5.75, [21 * Math.sin(yaw), 8.2, 21 * Math.cos(yaw)], [0.0, 2.05, 0.0]);
            PARTS.spindle_headstock.visible = true; PARTS.spindle_headstock.rotation.set(0, 0, spin);
            PARTS.steel_mandrel_core.visible = true; PARTS.steel_mandrel_core.rotation.set(0, 0, spin);
            PARTS.spun_rocket_shell.visible = true; PARTS.spun_rocket_shell.rotation.set(0, 0, spin);
            PARTS.tailstock_clamp_pad.visible = true; PARTS.tailstock_clamp_pad.rotation.set(0, 0, spin);
            PARTS.flow_roller_a.visible = true; PARTS.flow_roller_a.position.set(rr, 0, rz); PARTS.flow_roller_a.rotation.set(0, 0, -spin * 2);
            PARTS.flow_roller_b.visible = true; PARTS.flow_roller_b.position.set(-rr, 0, rz); PARTS.flow_roller_b.rotation.set(0, 0, -spin * 2);
            PARTS.flow_roller_c.visible = true; PARTS.flow_roller_c.position.set(0, rr, rz); PARTS.flow_roller_c.rotation.set(0, 0, -spin * 2);
          }

          if (t < 24.6) {
            const p1 = snappyWindow(f, Math.round(17.2 * FPS), Math.round(24.2 * FPS));
            const p2 = snappyWindow(f, Math.round(18.2 * FPS), Math.round(24.2 * FPS));
            const p3 = snappyWindow(f, Math.round(19.2 * FPS), Math.round(24.2 * FPS));
            const p4 = snappyWindow(f, Math.round(20.2 * FPS), Math.round(24.2 * FPS));
            const p5 = snappyWindow(f, Math.round(21.2 * FPS), Math.round(24.2 * FPS));

            const [tX, tY] = projCQ(0.8, 0.0, 4.65);
            const [sX, sY] = projCQ(-1.6, 0.0, 3.25);
            const [rX, rY] = projCQ(rr, 0.0, rz);
            const [mX, mY] = projCQ(0.7, 0.0, 1.60);
            const [hX, hY] = projCQ(-2.2, 0.0, -0.75);

            drawBareLeader(fr, tX, tY, 1425, 190, '液压尾顶（死锁坯料）', 'Hydraulic Tailstock Clamp', p1, { align: 'l', color: '#C8D8E8' });
            drawBareLeader(fr, sX, sY, 445, 290, '无缝金属塑性流动薄壳', 'Seamless Flow-Formed Shell', p2, { align: 'r', color: '#F6F2EA' });
            drawBareLeader(fr, rX, rY, 1445, 440, '120° 三向对称数控旋轮', '3× Balanced CNC Rollers', p3, { align: 'l', color: '#FFD479' });
            drawBareLeader(fr, mX, mY, 1435, 625, '高硬钢质锥形芯模 (Mandrel)', 'Hardened Conical Mandrel', p4, { align: 'l', color: '#9EE6F8' });
            drawBareLeader(fr, hX, hY, 440, 715, '大扭矩数控主轴卡盘', 'High-Torque Lathe Spindle', p5, { align: 'r', color: '#FFA874' });
          } else {
            const pRun = snappyWindow(f, Math.round(25.2 * FPS), Math.round(33.5 * FPS));
            drawFormulaPill(fr, W * 0.5, 144, '局部点接触超高压塑性流动 · 所需设备吨位比冲压降十倍！', 'Localized Shear Flow — 10× Lower Press Tonnage Than Stamping!', pRun, { color: '#FFD479', fill: '#221A10' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 普通旋压 vs 强力剪切旋压（正弦定律壁厚解剖！） ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(45.0, 'step_chime', { idx: 3, pan: 0.45 });
          fr.sfx(51.4, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '正弦定律：普通 vs 强力旋压', 'Sine Law: Spin vs. Flow', 't₁ = t₀ · sin(α)', 'Wall-Thinning Physics', sk);

          const yaw2 = lerp(-0.24, 0.24, seg(t, 34.0, 58.0));
          if (need3D) {
            useThree = true;
            setOrtho(4.65, [17.5 * Math.sin(yaw2), 5.6, 17.5 * Math.cos(yaw2)], [0.0, 1.50, 0.0]);
            PARTS.conv_spun_cup.visible = true;
            PARTS.conv_spun_cup.position.set(-3.3, 0, 0.2);

            PARTS.flow_formed_cone.visible = true;
            PARTS.flow_formed_cone.position.set(3.3, 0, 0.0);
          }

          const [lx] = projCQ(-3.3, 0, 1.6);
          const [rx] = projCQ(3.3, 0, 1.6);
          const pL = snappyPop(f, Math.round(35.0 * FPS));
          const pR = snappyPop(f, Math.round(44.8 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('普通旋压 (Conventional)', 'Conventional Spinning'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#C8D6E6', shadow: 0.88 });
            fr.text(L('多道次弯曲贴模 · 壁厚基本不变 (t₁ ≈ t₀)', 'Multi-pass bending · Wall thickness stays t₁ ≈ t₀'), lx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#E8DFD2', shadow: 0.85 });
            fr.text(L('适合：灯罩、锅具、风口喇叭等民用壳体', 'Best for: Cookware, lamp shades, air ducts'), lx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#C8D6E6', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('强力旋压 (Shear Flow Forming)', 'Shear Flow Forming'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#FFD479', shadow: 0.88 });
            fr.text(L('强力剪切拉薄 · 严格服从 t₁ = t₀ · sin(α)', 'Intense shear thinning · Exact t₁ = t₀ · sin(α)'), rx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#E8DFD2', shadow: 0.85 });
            fr.text(L('✓ 冷作硬化强度暴涨 +30% · 火箭与轮毂专属', '✓ +30% work-hardened strength · Aero & EV rims'), rx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#8CF0C4', shadow: 0.88 });
            if (t >= 51.4) {
              const pc = snappyPop(f, Math.round(51.4 * FPS));
              drawCheck(fr, rx + (isEN() ? 225 : 336), 162, 20, '#8CF0C4', pc.a);
            }
          });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 轻量化旋压轮毂（铸造厚坯 → 强力拉薄 30% 媲美锻造！） ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.4, 'step_chime', { idx: 0 });
          fr.sfx(70.4, 'roller_flow', { dur: 3.4 });
          fr.sfx(77.2, 'confirm_chime', {});
          if (collecting) return;

          const step = t < 64.4 ? 1 : (t < 70.4 ? 2 : (t < 77.0 ? 3 : 4));
          drawLayerHUD(fr, 3, '旋压轮毂减重 20% 秘密', 'Flow-Formed Alloy Wheels', '铸造价买到锻造级强度', 'Forged Strength, Cast Cost', sk);

          const yaw = lerp(-0.35, 0.35, seg(t, 58.0, 84.0));
          const spin = t * 3.8;
          const rZ = 0.55 + 1.85 * ((t * 0.45) % 1.0);
          if (need3D) {
            useThree = true;
            setOrtho(4.85, [2.55 + 15.5 * Math.sin(yaw), 7.4, 15.5 * Math.cos(yaw)], [2.55, 1.35, 0.0]);
            if (step < 3) {
              PARTS.wheel_cast_preform.visible = true;
              PARTS.wheel_cast_preform.position.set(0.3, 0, 0.55);
              PARTS.wheel_cast_preform.rotation.set(0, 0, spin);
            } else {
              PARTS.wheel_flow_barrel.visible = true;
              PARTS.wheel_flow_barrel.position.set(0.3, 0, 0.0);
              PARTS.wheel_flow_barrel.rotation.set(0, 0, spin);
              PARTS.wheel_roller_pair.visible = true;
              PARTS.wheel_roller_pair.position.set(-3.02, 0, rZ);
              PARTS.wheel_roller_pair.rotation.set(0, 0, -spin * 2.5);
            }
          }

          const steps = [
            { id: 1, y: 175, col: '#C8D6E6', cnT: '01 低压铸造粗厚短桶坯', enT: '01 Low-P Cast Stubby Preform', cnD: '先铸造精巧轮辐造型 + 肥厚短小的轮辋毛坯', enD: 'Cast spoked face with a thick, short rim blank' },
            { id: 2, y: 335, col: '#FFA874', cnT: '02 加热 380℃ 装夹狂转', enT: '02 Heat to 380 °C & Spin Fast', cnD: '铝合金适度预热提升塑性，装上心轴高速旋转', enD: 'Pre-heat aluminum for ductility on lathe chuck' },
            { id: 3, y: 495, col: '#FFD479', cnT: '03 双旋轮强力拉薄拉长一倍', enT: '03 Rollers Stretch Barrel 2×', cnD: '高压旋轮紧贴滚压，将肥厚桶壁拉薄 30% 至全宽', enD: 'Rollers squeeze barrel 30% thinner to full width' },
            { id: 4, y: 655, col: '#8CF0C4', cnT: '04 致密如锻 · 簧下减重 20%', enT: '04 Forged-Dense · −20% Weight', cnD: '消除铸造缩孔，比传统铸造轮毂轻 2 kg、加速更猛！', enD: 'Seals cast pores — cuts 2 kg per wheel easily!' },
          ];
          steps.forEach((s) => {
            const active = (s.id === step);
            const bx = 1085, bw = 770, bh = 136;
            fr.g({ a: active ? 1.0 : 0.40 }, () => {
              fr.rect(bx, s.y, bw, bh, { r: 18, fill: active ? '#211B13' : '#16120E', a: 0.94 });
              fr.rect(bx, s.y, bw, bh, { r: 18, color: active ? s.col : '#5C5040', w: active ? 3.0 : 1.5 });
              fr.text(L(s.cnT, s.enT), bx + 30, s.y + 48, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 36, align: 'l', color: active ? s.col : '#B8AEA0' });
              fr.text(L(s.cnD, s.enD), bx + 30, s.y + 98, { font: 'sansm', size: isEN() ? 26 : 30, align: 'l', color: active ? '#F6F2EA' : '#948B7E' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 金相晶粒流线对比 + 强力旋压四大王牌优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isMicro = (t < 97.2);
          drawLayerHUD(fr, 4, isMicro ? '金相晶粒流线强化' : '强力旋压四大王牌优势', isMicro ? 'Fibrous Grain Strengthening' : '4 Flow-Form Superpowers', '', '', sk);

          if (isMicro) {
            const cols2 = [
              {
                cx: 525, trig: 84.8, col: '#FF9478', isFlow: false,
                cnT: '普通铸造金属（1000× 金相）', enT: 'Cast Alloy (1,000× Grains)',
                cnM: '粗大等轴晶 + 微观缩松气孔 → 裂纹易扩展', enM: 'Coarse equiaxed grains + micro-pores crack fast',
                cnA: '× 只能靠堆厚壁保安全 → 又重又耗能', enA: '× Forces heavy thick walls for safety',
              },
              {
                cx: 1395, trig: 88.2, col: '#8CF0C4', isFlow: true,
                cnT: '强力旋压金属（1000× 金相）', enT: 'Flow-Formed Alloy (1,000×)',
                cnM: '高压剪切压合气孔 → 晶粒拉成细密连续纤维流线！', enM: 'High shear seals pores into aligned fibrous flow!',
                cnA: '✓ 屈服强度 +30% · 抗疲劳冲击寿命翻倍！', enA: '✓ +30% yield strength · 2× fatigue resistance!',
              },
            ];
            cols2.forEach((c) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 800, ch = 540, cy = 485;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A1611', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: c.col, w: 2.4 });
                fr.text(L(c.cnT, c.enT), 0, -206, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: c.col });
                fr.line(-cw * 0.43, -158, cw * 0.43, -158, { color: '#6E5E48', w: 1.5, a: 0.65 });

                fr.rect(-310, -125, 620, 200, { r: 12, fill: '#12100E', color: '#564B3C', w: 1.6 });
                const x = fr.x;
                x.save();
                if (!c.isFlow) {
                  // 疏松等轴晶圆块 + 黑点微孔
                  for (let r = 0; r < 3; r++) {
                    for (let k = 0; k < 7; k++) {
                      const gx = -240 + k * 80 + (r % 2 ? 22 : -12);
                      const gy = -80 + r * 58;
                      x.strokeStyle = 'rgba(255,148,120,0.68)'; x.lineWidth = 2.4;
                      x.beginPath(); x.arc(gx, gy, 24, 0, Math.PI * 2); x.stroke();
                      if ((r + k) % 3 === 0) {
                        x.fillStyle = '#FF5840'; x.beginPath(); x.arc(gx + 14, gy + 8, 5, 0, Math.PI * 2); x.fill();
                      }
                    }
                  }
                } else {
                  // 致密细长纤维晶粒流线！
                  for (let r = 0; r < 8; r++) {
                    const gy = -102 + r * 22;
                    x.strokeStyle = r % 2 === 0 ? '#8CF0C4' : '#FFD479'; x.lineWidth = 3.0;
                    x.beginPath();
                    for (let k = 0; k <= 24; k++) {
                      const px = lerp(-285, 285, k / 24);
                      const py = gy + Math.sin(k * 0.6 + r) * 3.5;
                      if (k === 0) x.moveTo(px, py); else x.lineTo(px, py);
                    }
                    x.stroke();
                  }
                }
                x.restore();

                fr.text(L(c.cnM, c.enM), 0, 134, { font: 'sansm', size: isEN() ? 27 : 32, color: '#F6F2EA' });
                fr.text(L(c.cnA, c.enA), 0, 198, { font: 'sansm', size: isEN() ? 27 : 32, color: c.col });
              });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '100% 无焊缝整体承压', enT: '100% Seamless Pressure Hull', cnD: '告别拼焊薄弱区，火箭液氢燃料箱耐超高压绝不炸裂', enD: 'Eliminates weld failure zones in rocket cryo tanks', cnS: '航天级极端振动与超低温稳如铁', enS: 'Survives extreme launch vibration & cryo', col: '#FFD479' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '材料利用率狂飙 95%+', enT: '95%+ Near-Zero Scrap Yield', cnD: '几乎零切屑浪费，钛合金与高温合金成本立省一半', enD: 'Virtually zero chips — huge savings on Titanium/Inconel', cnS: '比整块五轴掏空省料 70% 以上', enS: 'Saves 70%+ raw billet vs. 5-axis milling', col: '#8CF0C4' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '单芯模低成本 · 省万吨压机', enT: 'Single Mandrel · 10× Less Force', cnD: '局部点接触滚压只需普通液压，模具费仅为冲压 1/5', enD: 'Point contact cuts tooling cost to 1/5th of deep-draw', cnS: '小批量航天与定制件极速交付', enS: 'Fast, agile tooling for aero & custom rims', col: '#FFA874' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '旋压轮毂减重 20% 媲美锻造', enT: '20% Lighter Forged-Like Rims', cnD: '轮辋致密纤维流线，降低簧下质量提升刹车与续航', enD: 'Fibrous barrel cuts unsprung mass for sharper handling', cnS: '价格却不到全锻造轮毂的一半', enS: 'Half the price of full monoblock forged', col: '#9EE6F8' },
            ];
            advs.forEach((a) => {
              const pop = snappyPop(f, Math.round(a.trig * FPS));
              const cw = 800, ch = 280;
              fr.g({ at: [a.cx, a.cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, fill: '#1A1611', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, color: a.col, w: 2.4 });
                fr.text(a.tag, -cw * 0.5 + 48, -74, { font: 'mono', size: 46, align: 'l', color: a.col });
                fr.text(L(a.cnT, a.enT), -cw * 0.5 + 132, -74, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 43, align: 'l', color: '#FAF5EC' });
                fr.line(-cw * 0.44, -22, cw * 0.44, -22, { color: '#6E5E48', w: 1.5, a: 0.65 });
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: '#E8E0D4' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 两大工艺翻车坑（法兰起皱 vs 严格正弦定律镜面良件） ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'warn_impact', {});
          fr.sfx(119.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 5, '旋压两大翻车噩梦', 'Two Flow-Forming Traps', '法兰起皱 vs 正弦定律良件', 'Flange Wrinkling vs. Sine Law', sk);

          const yaw5 = lerp(-0.24, 0.24, seg(t, 110.0, 128.0));
          const spin = t * 1.8;
          if (need3D) {
            useThree = true;
            setOrtho(4.65, [17.5 * Math.sin(yaw5), 6.2, 17.5 * Math.cos(yaw5)], [0.0, 1.45, 0.0]);
            PARTS.wrinkled_rim_blank.visible = true;
            PARTS.wrinkled_rim_blank.position.set(-3.3, 0, 0.5);
            PARTS.wrinkled_rim_blank.rotation.set(0, 0, spin);

            PARTS.sine_law_cone_good.visible = true;
            PARTS.sine_law_cone_good.position.set(3.3, 0, 0.0);
            PARTS.sine_law_cone_good.rotation.set(0, 0, spin);
          }

          const [lx] = projCQ(-3.3, 0, 1.5);
          const [rx] = projCQ(3.3, 0, 1.5);
          const pL = snappyPop(f, Math.round(110.6 * FPS));
          const pR = snappyPop(f, Math.round(119.6 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('翻车：外缘失稳起皱 / 过薄拉裂', 'Fail: Flange Wrinkling / Tearing'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 37 : 41, color: '#FF9478', shadow: 0.88 });
            fr.text(L('进给率或间隙失调 → 法兰环向压屈成波浪废铁', 'Bad feed or gap buckles flange into wavy scrap'), lx, 212, { font: 'sansm', size: isEN() ? 28 : 32, color: '#E8DFD2', shadow: 0.85 });
            fr.text(L('× 锥角 < 25° 强拉直接撕断报废', '× Angle α < 25° over-thins & tears wall'), lx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#FF8470', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('良件：死守正弦定律一次成型', 'Pass: Exact Sine-Law Control'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 37 : 41, color: '#8CF0C4', shadow: 0.88 });
            fr.text(L('严格设定间隙 t₁ = t₀·sin(α) · α 控在 25°–60°', 'Match roller gap t₁ = t₀·sin(α) · α in 25°–60°'), rx, 212, { font: 'sansm', size: isEN() ? 28 : 32, color: '#E8DFD2', shadow: 0.85 });
            fr.text(L('✓ 壁厚公差 ±0.05 mm · 航空级光洁镜面', '✓ ±0.05 mm tolerance · Mirror aerospace finish'), rx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#8CF0C4', shadow: 0.88 });
            drawCheck(fr, rx + (isEN() ? 265 : 295), 162, 20, '#8CF0C4', pR.a);
          });
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三大回转成型工艺对照表 + 旋压三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '三大回转成型工艺对比' : '强力旋压三红线', isTbl ? 'Shell Forming Trade-Offs' : 'Flow-Form Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Flow Forming', 'Deep-Draw Stamp', '5-Axis CNC Mill']
              : ['对比维度', '强力旋压成型', '重型冲压拉伸', '五轴整块掏空'];
            const rows = isEN() ? [
              ['Material Yield', '95%+ (Near-Zero Scrap)', '70%–80% (Trim)',      '15%–30% (Heavy Chips)'],
              ['Tooling Cost',   'Low (1 Mandrel)',        'Very High (Matched)', 'Zero (Slow Time)'],
              ['Grain Strength', 'Fibrous (+30% Forged)',  'Moderate Work-Hard',  'Cuts Grain Lines'],
              ['Best Use',       'Rocket Tanks / EV Rims', '1M+ Small Cans',      'Complex Non-Round'],
            ] : [
              ['材料利用率',   '95%+（近零废屑）',       '70%–80%（切边）',    '15%–30%（狂切削）'],
              ['模具投入',     '极低（单芯模）',         '天价（大型凹凸模）',  '免模（机时极贵）'],
              ['组织强度',     '纤维流线（强度 +30%）',  '中等冷作硬化',        '切断金属晶粒流线'],
              ['最佳战场',     '火箭储箱 / 轻量化轮毂',  '百万级小家电壳体',    '非对称复杂异形件'],
            ];

            const pBox = snappyWindow(f, Math.round(128.2 * FPS), Math.round(135.8 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#1A1611', a: 0.94 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#FFD479', w: 2.4 });
              fr.rect(cols[1], y0 + 2, cols[2] - cols[1], hdrH + 4 * rowH - 4, { fill: '#2B2214', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#261E14', a: 0.90 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40,
                  color: c === 1 ? '#8CF0C4' : '#FFE094',
                });
                if (c > 0) fr.line(cols[c], y0 + 18, cols[c], y0 + hdrH + 4 * rowH - 18, { color: '#6E5E48', w: 1.5, a: 0.6 });
              }

              rows.forEach((r, ri) => {
                const rp = snappyPop(f, Math.round((128.4 + ri * 0.7) * FPS));
                const ry = y0 + hdrH + ri * rowH;
                fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#6E5E48', w: 1.4, a: 0.55 * rp.a });
                fr.g({ a: rp.a }, () => {
                  for (let c = 0; c < 4; c++) {
                    const cx = (cols[c] + cols[c + 1]) * 0.5;
                    fr.text(r[c], cx, ry + rowH * 0.5, {
                      font: c === 0 ? (isEN() ? 'sansm' : 'serif') : 'sansm',
                      size: isEN() ? 30 : 34,
                      color: c === 0 ? '#F2CA78' : (c === 1 ? '#9EF5CE' : '#F4EEE6'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 136.4,
                cnT: '死守正弦定律控间隙', enT: 'Obey Exact Sine Law',
                cnB: '违背正弦率导致法兰起皱或拉断', enB: 'Bad gap causes waves or tears',
                cnG: '数控间隙精准匹配 t₁ = t₀·sin(α)', enG: 'Lock CNC gap to t₁ = t₀·sin(α)',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '半锥角严控 25°–60°', enT: 'Keep Half-Angle 25°–60°',
                cnB: '半锥角过小减薄率超 75% 必撕裂', enB: 'α < 25° exceeds 75% thinning limit',
                cnG: '超陡锥筒分两道次退火接力旋压', enG: 'Use 2-pass + anneal for steep cones',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '三轮 120° 对称平衡', enT: '3-Roller 120° Balance',
                cnB: '单轮重载压弯芯轴壁厚偏心超差', enB: '1 roller bends mandrel out of round',
                cnG: '三轮错位对称抵消径向侧推力', enG: 'Staggered 3 rollers cancel side load',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A1611', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#FFD479', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 38, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#24201C', color: '#685B48', w: 1.6 });
                if (i === 0) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#142E24', color: '#8CF0C4', w: 2.8 });
                  fr.text('t₁ = t₀ · sin(α)', 0, -72, { font: 'mono', size: 28, color: '#9EF5CE' });
                } else if (i === 1) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#221C12', color: '#FFD479', w: 2.8 });
                  fr.text('25° ≤ α ≤ 60°', 0, -72, { font: 'mono', size: 28, color: '#FFE094' });
                } else {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#14242E', color: '#9EE6F8', w: 2.8 });
                  fr.text('3× Rollers @ 120°', 0, -72, { font: 'mono', size: 27, color: '#AEF0FF' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#6E5E48', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#8CF0C4', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#9EF5CE' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '强力旋压速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Principle',   'CNC rollers press spinning metal onto a mandrel via localized shear flow'],
            ['Sine Law',    'Shear flow-forming wall thickness strictly obeys t₁ = t₀ · sin(α)'],
            ['EV Wheels',   'Stretches thick cast barrel 30% thinner → forged-dense & 20% lighter'],
            ['Grain Flow',  'Seals cast micro-pores into aligned fibers → +30% strength & 2× fatigue'],
            ['95% Yield',   'Seamless aero shells with 95% yield & 10× lower tonnage than stamping'],
            ['3 Red Lines', 'Obey Sine Law gap, keep half-cone α in 25°–60°, use 3× balanced rollers'],
          ] : [
            ['核心原理', '数控旋轮局部高压滚压旋转金属坯料，像工业拉胚般贴合芯模流动'],
            ['正弦定律', '强力剪切旋压壁厚严格服从 t₁ = t₀ · sin(α)，壁厚精准可控'],
            ['旋压轮毂', '铸造粗坯经旋轮拉薄拉长 30%，致密媲美锻造、簧下质量猛减 20%'],
            ['流线强化', '高压压合铸造微孔并拉长纤维晶粒，屈服强度 +30%、抗疲劳翻倍'],
            ['省料无缝', '100% 零焊缝整体承压，材料利用率飙至 95%，模具省万吨压机'],
            ['三条红线', '死守正弦间隙防起皱、半锥角控在 25°–60° 防拉裂、三轮 120° 平衡'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A1611', a: 0.94 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#FFD479', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#282015', a: 0.90 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（金属强力旋压成型实战速查表）', 'Remember This — Metal Flow Forming Engineering Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#6E5E48', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#6E5E48', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#FFD479' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 30 : 34, align: 'l', color: '#F8F3EB' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#8CF0C4', rp.a);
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

        /* 航空石墨暖金锻银影棚地平线光带 + 中央柔光背晕 + 1.5x 超采样 WebGL 合成 */
        fr.look.under = (!collecting) ? ((out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(22, 20, 18, 0.42)');
          bgG.addColorStop(0.42, 'rgba(46, 39, 31, 0.58)');
          bgG.addColorStop(0.54, 'rgba(64, 54, 42, 0.68)');
          bgG.addColorStop(0.76, 'rgba(40, 34, 27, 0.54)');
          bgG.addColorStop(1.00, 'rgba(16, 14, 12, 0.48)');
          out.fillStyle = bgG;
          out.fillRect(0, 0, W, H);

          const halo = out.createRadialGradient(W * 0.5, H * 0.47, 40, W * 0.5, H * 0.47, 760);
          halo.addColorStop(0.0, `rgba(232, 192, 118, ${0.22 * dip})`);
          halo.addColorStop(0.55, `rgba(148, 134, 112, ${0.12 * dip})`);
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
