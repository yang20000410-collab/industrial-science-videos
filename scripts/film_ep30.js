/* ============================================================================
 * EP30 《扁线电机（Hairpin）：为什么现代电动车全换上了发卡扁铜线？》
 * EP30 "Hairpin EV Motors: Why Modern EVs Switched to Flat Copper Hairpins"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Warm-Bronze Studio PBR (exposure 1.48) + 16 CadQuery 2.8 B-Rep GLBs
 * 7-Layer Hardcore EV Powertrain Storytelling (156.00s @ 60 fps = 9,360 frames)
 * ============================================================================ */
(() => {
  const { film, scene, E, seg, fade, lerp, clamp, rgba } = VK;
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

  /* ==================== 1. Three.js 1.5x 超采样明亮暖棕影棚渲染器 ==================== */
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
    new THREE.MeshBasicMaterial({ color: 0x3C3022, side: THREE.BackSide })
  ));
  const addSoftbox = (pos, sz, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envSc.add(m);
  };
  addSoftbox([14, 18, 14], [18, 12], 0xFFF2DC);
  addSoftbox([-18, 12, 10], [16, 12], 0xC8E2FF);
  addSoftbox([2, 6, 22], [20, 12], 0xFFECD2);
  addSoftbox([0, 14, -18], [22, 10], 0xFFE0B4);
  addSoftbox([0, -14, 6], [24, 18], 0x5C4834);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xFFF4E4, 0x4E3C2A, 1.45));
  const keyLight = new THREE.DirectionalLight(0xFFF1DA, 2.85);
  keyLight.position.set(12, 18, 14);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xC2DEFF, 1.50);
  rimLight.position.set(-14, 10, -10);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xFFE4BE, 1.30);
  fillLight.position.set(-2, 4, 18);
  threeScene.add(fillLight);

  const weldLight = new THREE.PointLight(0x98EEFF, 0.0, 14, 1.6);
  threeScene.add(weldLight);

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
    siliconSteel: new THREE.MeshStandardMaterial({ color: 0x627082, metalness: 0.84, roughness: 0.30 }),
    rotorSteel: new THREE.MeshStandardMaterial({ color: 0x8C9AAA, metalness: 0.86, roughness: 0.26 }),
    copperBright: new THREE.MeshStandardMaterial({ color: 0xF5965A, metalness: 0.86, roughness: 0.24 }),
    copperMessy: new THREE.MeshStandardMaterial({ color: 0xCE7240, metalness: 0.78, roughness: 0.38 }),
    weldGlow: new THREE.MeshStandardMaterial({ color: 0xFFE294, emissive: 0xFF9838, emissiveIntensity: 0.45, metalness: 0.88, roughness: 0.16 }),
    ndfebMag: new THREE.MeshStandardMaterial({ color: 0x3FA0B8, metalness: 0.78, roughness: 0.24 }),
    shaftSteel: new THREE.MeshStandardMaterial({ color: 0xDCE6F2, metalness: 0.94, roughness: 0.16 }),
    oilRingMat: new THREE.MeshStandardMaterial({ color: 0x4EA6B8, metalness: 0.76, roughness: 0.28 }),
    slotSteel: new THREE.MeshStandardMaterial({ color: 0x7A8A9E, metalness: 0.82, roughness: 0.28 }),
  };

  const PART_MAT_MAP = {
    stator_laminated_core: MATS.siliconSteel,
    round_wire_bulky_end: MATS.copperMessy,
    hairpin_copper_crown: MATS.copperBright,
    laser_weld_tips: MATS.weldGlow,
    ipm_rotor_core: MATS.rotorSteel,
    ipm_magnets_v: MATS.ndfebMag,
    motor_rotor_shaft: MATS.shaftSteel,
    slot_steel_shell: MATS.slotSteel,
    slot_round_wires: MATS.copperMessy,
    slot_flat_hairpins_6: MATS.copperBright,
    hero_hairpin_u: MATS.copperBright,
    hero_hairpin_pair_b: MATS.copperMessy,
    slot_flat_4layer: MATS.copperMessy,
    slot_flat_8layer: MATS.copperBright,
    slot_steel_shell_b: MATS.slotSteel,
    oil_cooling_ring: MATS.oilRingMat,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x221A12, transparent: true, opacity: 0.30 });
  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const g = gltf.scene;
        const addEdges = !name.includes('round_wires');
        g.traverse((o) => {
          if (o.isMesh) {
            o.material = mat;
            o.geometry.computeVertexNormals();
            if (addEdges) o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 28), edgeMat));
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
    weldLight.intensity = 0;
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
          fill: i === idx ? '#FFD479' : (i < idx ? '#B89A64' : '#584B3C'),
        });
      }
      fr.text(L(`第${idx}层`, `STAGE ${idx}`), rx, 50, { font: 'mono', size: 22, align: 'r', color: '#E8CC8C' });
      fr.text(L(cnTitle, enTitle), rx, 82, { font: isEN() ? 'sansm' : 'serif', size: 24, align: 'r', color: '#F6ECD8', shadow: 0.7 });
      if (cnSub || enSub) {
        fr.text(L(cnSub, enSub), rx, 110, { font: 'sansm', size: 18, align: 'r', color: '#BFB39E' });
      }
    });
  }

  function drawBareLeader(fr, tx, ty, lx, ly, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const col = o.color || '#FFD479';
    const font = o.font || (isEN() ? 'sansm' : 'serif');
    const size = o.size || (isEN() ? 35 : 39);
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
    const size = o.size || (isEN() ? 35 : 40);
    const tw = measureW(fr, text, font, size);
    const pw = Math.max(o.minW || 210, tw + 64);
    const ph = o.h || 74;
    const safeCx = clamp(cx, pw * 0.5 + 26, W - pw * 0.5 - 26);
    const col = o.color || '#FFD479';
    const fillCol = o.fill || '#1F170F';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.4, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  function drawForceArrow(fr, x0, y0, x1, y1, col, a, w) {
    if (a <= 0.01) return;
    const ang = Math.atan2(y1 - y0, x1 - x0);
    const head = 19;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.fillStyle = col;
    x.lineWidth = w || 4.6; x.lineCap = 'round';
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
    [0.3,  3.2, '过去一百年，电机定子里塞的全是细细的圆铜线', '细细的圆铜线', 'For a century, electric motors used loose round copper wires', 'round copper wires'],
    [3.3,  6.2, '圆线之间空隙高达 55%，既白白占体积又闷住热量散不出去', '空隙高达 55%', 'Round wires waste 55% of slot space as heat-trapping air gaps', '55% of slot space'],
    [6.4,  9.8, '如今小米 SU7、特斯拉与保时捷全换上了「扁线发卡电机」', '扁线发卡电机', 'Modern flagship EVs switched to Flat-Wire Hairpin Motors', 'Hairpin Motors'],
    [9.9, 12.2, '矩铜条像砌砖一样塞满定子槽，功率密度飙升 30%，轻松跑上两万转', '功率密度飙升 30%', 'Brick-tight flat copper boosts power density 30% past 20,000 RPM', 'power density 30%'],
    [12.3,15.0, '今天拆透新能源汽车心脏：扁线电机（Hairpin）黑科技', '扁线电机', 'Inside Hairpin EV Motors: Flat Copper Wire Revolution', 'Hairpin EV Motors'],

    // 第 1 层 (15 - 34s): 3D 爆炸拆解扁线永磁同步电机 (PMSM) 五大件
    [15.4,19.6, '把一台 800V 扁线永磁电机切开，核心由五大高精度模块组成', '五大高精度模块', 'Explode an 800V EV Hairpin motor—five core modules power the drive', 'five core modules'],
    [19.8,24.4, '外圈是薄硅钢片叠成的定子铁芯，槽里插满整齐的 U 型扁铜发卡', 'U 型扁铜发卡', 'Laminated silicon steel holds ordered U-shaped flat copper hairpins', 'U-shaped flat copper'],
    [24.6,29.2, '顶部一圈整齐的激光焊冠把绕组连通，上方再罩上直接油冷喷淋环', '直接油冷喷淋环', 'Laser-welded tips join the coils under a direct oil-cooling spray ring', 'direct oil-cooling'],
    [29.4,33.6, '最内圈是内置 V 型钕铁硼永磁转子，靠磁场拉动输出狂暴扭矩', 'V 型永磁转子', 'Inside spins a V-shaped NdFeB permanent magnet rotor for huge torque', 'permanent magnet rotor'],

    // 第 2 层 (34 - 58s): 180° 定子槽微观横截面 — 圆线 45% vs 扁线 72% 槽满率
    [34.4,39.4, '把单个定子槽切开放大，一眼看穿扁线碾压圆线的底层秘密', '定子槽切开放大', 'Zoom into one stator slot to see why flat wire crushes round wire', 'one stator slot'],
    [39.6,44.6, '左侧传统圆线怎么塞都是圆挨圆，纯铜槽满率只有 45% 左右', '槽满率只有 45%', 'Left: round wires leave dead pockets—only ~45% pure copper fill', 'only ~45%'],
    [44.8,50.8, '右侧矩形扁铜条严丝合缝贴紧槽壁，纯铜槽满率直接飙到 72%！', '直接飙到 72%', 'Right: flat rectangular hairpins pack like bricks—hitting 72% fill!', 'hitting 72% fill!'],
    [51.0,57.6, '同尺寸多塞 30% 铜料，电阻骤降、热量直贴铁芯散出，热阻暴跌 40%', '热阻暴跌 40%', '30% more copper slashes resistance and cuts thermal barrier by 40%', 'cuts thermal barrier 40%'],

    // 第 3 层 (58 - 84s): 发卡扁线四大精密工艺（折弯 → 插线 → 扭头 → 激光焊）
    [58.4,64.2, '既然扁线这么好，为什么十几年前的电动车不用？因为太难造！', '因为太难造！', 'If flat wire is so good, why didn’t early EVs use it? Manufacturing!', 'Manufacturing!'],
    [64.4,70.2, '先把粗方铜线折成 U 型发卡，再由机械手零刮伤轴向插入铁芯槽', '折成 U 型发卡', 'First bend rigid copper into U-hairpins and insert without scratching enamel', 'bend rigid copper'],
    [70.4,76.8, '最变态的是「精密扭头」：把上百根铜脚反向拧弯却绝不能拧裂漆皮', '精密扭头', 'Next, twist 100+ rigid legs in opposing directions with zero cracks', 'twist 100+ rigid legs'],
    [77.0,83.6, '最后振镜激光毫秒级焊牢上百对焊点，公差必须死锁在 0.2 mm 内', '激光毫秒级焊牢', 'Finally, galvo lasers weld 100+ pairs in milliseconds within 0.2 mm', 'galvo lasers weld'],

    // 第 4 层 (84 - 110s): 端部缩短 25% 对比 + 扁线电机四大核心优势
    [84.4,90.4, '除了槽里塞得满，把两台电机端部摆在一起，高低立判', '端部高低立判', 'Beyond slot fill, compare the wasted copper end-turns side by side', 'copper end-turns'],
    [90.6,96.8, '圆线散绕端部又胖又长白耗铜，扁线整齐紧贴端部直接缩短 25%！', '端部缩短 25%', 'Bulky round coils waste copper; neat hairpins shrink end-turns 25%', 'shrink end-turns 25%'],
    [97.4,103.6, '扁线电机凭四大硬核优势，成了 800V 碳化硅高压电驱的黄金搭档', '800V 黄金搭档', 'Four superpowers make Hairpins the partner of 800V SiC inverters:', 'Four superpowers'],
    [103.8,109.6, '72% 高槽满率、超低热阻配油冷、短端减重、刚性翻倍降啸叫', '72% 高槽满率', '72% fill, low thermal barrier, 25% shorter ends, quieter stiff stator', '72% fill'],

    // 第 5 层 (110 - 128s): 20,000 RPM 隐形杀手 — 高频趋肤效应（4 层 vs 8 层扁线！）
    [110.4,115.6, '扁线并非完美！电机飙到两万转时，高频交流电会触发「趋肤效应」', '趋肤效应', 'One catch: at 20,000 RPM, high-frequency AC triggers the Skin Effect', 'Skin Effect'],
    [115.8,119.6, '电流全挤在粗铜条薄薄表面，4 层粗扁线中心白费还疯狂发烫', '4 层粗扁线发烫', 'Current crowds the outer skin—making fat 4-layer bars overheat fast', 'fat 4-layer bars'],
    [119.8,127.6, '破局必杀技：把粗铜劈成 8 层超薄扁线！彻底压死高频交流涡流损耗', '劈成 8 层超薄扁线', 'The fix: split fat bars into 8 ultra-thin layers—crushing AC losses!', '8 ultra-thin layers'],

    // 第 6 层 (128 - 143s): 三代电机绕组对照表 + 800V 电驱设计三红线
    [128.4,135.8, '低价小电机用圆线，主流高速电车选 8 层扁线，极致紧凑选 X-Pin', '主流选 8 层扁线', 'Budget: Round · Mainstream EVs: 8-Layer Hairpin · Ultra-compact: X-Pin', '8-Layer Hairpin'],
    [136.2,142.6, '800V 电驱三红线：必上 8 层抑趋肤、直喷油冷控温、焊点 100% 视觉检', '必上 8 层抑趋肤', '800V rules: 8-layer skin control, direct oil cooling, 100% weld scan', '8-layer skin control'],

    // 第 7 层 (143 - 156s): 6 行实战速查表 — 截图留着
    [143.4,149.4, '把这六条新能源汽车扁线电机硬核准则直接存好', '六条扁线电机准则', 'Save these six Hairpin EV Motor engineering & design rules', 'six Hairpin EV Motor'],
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

  /* ==================== 5. 加载全部 16 个 CadQuery B-Rep .glb 并启动主片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.026,
      meta: { episode: 'ep30_hairpin_ev_motor', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
      draw(fr, t) {
        const collecting = !!fr.collecting;
        const f = fr.frame;
        const dip = dips(t, [12.2, 15.0, 34.0, 58.0, 84.0, 110.0, 128.0, 143.0], 0.35);
        fr.look.bgo = { warm: 1.25, pool: 1.45 * dip, floor: 0.72 * dip, horizon: 0.58 * dip, dust: 1.05 };

        const need3D = !collecting && (Math.abs(t - LAST_3D_T) > 1e-6);
        let useThree = need3D ? false : LAST_USE_THREE;
        if (need3D) hideAllParts();

        /* ==================== 开场痛点钩子 (0.0 - 15.0s, 分拍居中对比!) ==================== */
        scene(fr, t, 0.0, 15.0, (_lt, sk) => {
          fr.sfx(0.4, 'chord', { gain: 0.9 });
          fr.sfx(2.6, 'warn_impact', {});
          fr.sfx(6.4, 'hinge_slide', {});
          fr.sfx(7.0, 'ev_whine', { dur: 4.2 });
          fr.sfx(11.2, 'confirm_chime', {});
          fr.sfx(12.25, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              // 前半拍：纯反例居中 — 肥厚臃肿的传统圆线散绕定子！
              useThree = true;
              const yaw = lerp(-0.35, 0.32, t / 6.2);
              setOrtho(5.6, [18 * Math.sin(yaw), 8.2, 18 * Math.cos(yaw)], [0.0, 1.65, 0.0]);
              PARTS.stator_laminated_core.visible = true;
              PARTS.round_wire_bulky_end.visible = true;
            } else if (t < 12.2) {
              // 后半拍：反例隐藏，紧凑整齐的扁线发卡定子 + 高速飞旋 V 型永磁转子！
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const yaw = lerp(-0.40, 0.38, E.io3(p));
              setOrtho(5.6, [18 * Math.sin(yaw), 9.6, 18 * Math.cos(yaw)], [0.0, 1.85, 0.0]);
              PARTS.stator_laminated_core.visible = true;
              PARTS.hairpin_copper_crown.visible = true;
              PARTS.laser_weld_tips.visible = true;
              PARTS.ipm_rotor_core.visible = true;
              PARTS.ipm_magnets_v.visible = true;
              PARTS.motor_rotor_shaft.visible = true;
              const spin = (t - 6.2) * 4.8;
              PARTS.ipm_rotor_core.rotation.set(0, 0, spin);
              PARTS.ipm_magnets_v.rotation.set(0, 0, spin);
              PARTS.motor_rotor_shaft.rotation.set(0, 0, spin);
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(2.4 * FPS), Math.round(6.0 * FPS));
            const [ex, ey] = projCQ(2.8, 0.0, 3.9);
            if (pBad.a > 0.01) {
              fr.circle(ex, ey, 88 * pBad.s, { color: '#FF5440', w: 4.2, a: pBad.a, glow: 14 });
              drawBareLeader(fr, ex + 55, ey, 1390, 290, '臃肿绕组端部 + 55% 空气缝隙', 'Bulky End-Turns + 55% Air Void', pBad, { align: 'l', color: '#FF8470', size: isEN() ? 31 : 35 });
              drawFormulaPill(fr, W * 0.5, 148, '传统圆线散绕电机：槽满率仅 45% · 电阻高易过热！', 'Round-Wire Motor: Only 45% Copper Fill · Runs Hot!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(7.2 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 148, '扁线发卡电机 (Hairpin)：72% 满槽砌砖 · 功率密度 +30%！', 'Hairpin EV Motor: 72% Brick-Tight Fill · +30% Power Density!', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('扁线发卡电机黑科技', 'HAIRPIN EV MOTORS'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 108 : 130, track: isEN() ? 6 : 12, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 350, 548, W * 0.5 + 350, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('72% 极高槽满率 · 激光焊冠 · 8 层扁线破 25,000 RPM', '72% Slot Fill · Laser-Welded Crown · 8-Layer 25,000 RPM'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 33 : 39, track: 2, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 爆炸拆解 800V 扁线电机五大模块 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(17.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(18.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(19.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(20.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(21.2, 'witness_tick', { pan: 0.0 });
          fr.sfx(25.2, 'ev_whine', { dur: 4.2 });
          fr.sfx(30.0, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '扁线电机五大核心模块', '5 Core EV Motor Modules', '', '', sk);

          const ex = (t < 24.6)
            ? E.io3(seg(t, 15.4, 18.2))
            : lerp(1.0, 0.0, E.io3(seg(t, 24.6, 28.4)));
          const yaw = lerp(0.55, 0.24, seg(t, 15.0, 34.0));
          const spin = t * 2.8;

          if (need3D) {
            useThree = true;
            setOrtho(6.45, [20 * Math.sin(yaw), 9.2, 20 * Math.cos(yaw)], [0.0, 2.3, 0.0]);
            PARTS.stator_laminated_core.visible = true;
            PARTS.hairpin_copper_crown.visible = true;
            PARTS.laser_weld_tips.visible = true;
            PARTS.laser_weld_tips.position.set(0, 0, 1.15 * ex);
            PARTS.oil_cooling_ring.visible = true;
            PARTS.oil_cooling_ring.position.set(0, 0, 1.85 * ex);
            PARTS.ipm_rotor_core.visible = true;
            PARTS.ipm_rotor_core.position.set(0, 0, -1.75 * ex);
            PARTS.ipm_rotor_core.rotation.set(0, 0, spin);
            PARTS.ipm_magnets_v.visible = true;
            PARTS.ipm_magnets_v.position.set(0, 0, -1.75 * ex);
            PARTS.ipm_magnets_v.rotation.set(0, 0, spin);
            PARTS.motor_rotor_shaft.visible = true;
            PARTS.motor_rotor_shaft.position.set(0, 0, -1.75 * ex);
          }

          if (t < 24.6) {
            const p1 = snappyWindow(f, Math.round(17.2 * FPS), Math.round(24.2 * FPS));
            const p2 = snappyWindow(f, Math.round(18.2 * FPS), Math.round(24.2 * FPS));
            const p3 = snappyWindow(f, Math.round(19.2 * FPS), Math.round(24.2 * FPS));
            const p4 = snappyWindow(f, Math.round(20.2 * FPS), Math.round(24.2 * FPS));
            const p5 = snappyWindow(f, Math.round(21.2 * FPS), Math.round(24.2 * FPS));

            const [ox, oy] = projCQ(2.8, 0.0, 4.6 + 1.85 * ex);
            const [wx, wy] = projCQ(-2.4, 0.0, 4.1 + 1.15 * ex);
            const [hx, hy] = projCQ(3.0, 0.0, 3.6);
            const [sx, sy] = projCQ(-3.6, 0.0, 1.6);
            const [rx, ry] = projCQ(1.8, 0.0, 0.8 - 1.75 * ex);

            drawBareLeader(fr, wx, wy, 420, 185, '顶部振镜激光焊冠', 'Laser-Welded Tip Crown', p1, { align: 'r', color: '#FFD479' });
            drawBareLeader(fr, ox, oy, 1440, 185, '定子直接油冷喷淋环', 'Direct Oil-Cooling Spray Ring', p2, { align: 'l', color: '#8EF0FF' });
            drawBareLeader(fr, hx, hy, 1465, 420, 'U 型扁铜发卡绕组 (Hairpin)', 'Flat Copper Hairpin Bars', p3, { align: 'l', color: '#FFA874' });
            drawBareLeader(fr, sx, sy, 410, 560, '超薄硅钢片定子铁芯', 'Silicon-Steel Stator Core', p4, { align: 'r', color: '#C8D6E6' });
            drawBareLeader(fr, rx, ry, 1430, 775, '内置 V 型钕铁硼永磁转子', 'V-Shaped NdFeB IPM Rotor', p5, { align: 'l', color: '#8CF0C4' });
          } else {
            const pRun = snappyWindow(f, Math.round(25.2 * FPS), Math.round(33.5 * FPS));
            drawFormulaPill(fr, W * 0.5, 148, '定子直接油冷 + 扁线满槽 + V 型永磁 = 25,000 RPM 狂暴电驱', 'Oil-Cooled Hairpin Stator + V-IPM Rotor = 25,000 RPM Drive', pRun, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 定子槽微观对比（圆线 45% vs 扁线 72%） ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(45.0, 'step_chime', { idx: 3, pan: 0.45 });
          fr.sfx(51.4, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '定子槽满率硬核对比', 'Slot Fill Factor Cutaway', '180° 定子槽放大剖面', '180° Macro Slot Section', sk);

          const yaw2 = lerp(-0.20, 0.20, seg(t, 34.0, 58.0));
          if (need3D) {
            useThree = true;
            setOrtho(4.85, [18.5 * Math.sin(yaw2), 4.6, 18.5 * Math.cos(yaw2)], [0.0, 1.90, 0.0]);
            PARTS.slot_steel_shell.visible = true;
            PARTS.slot_steel_shell.position.set(-3.45, 0, 0);
            PARTS.slot_round_wires.visible = true;
            PARTS.slot_round_wires.position.set(-3.45, 0, 0);

            PARTS.slot_steel_shell_b.visible = true;
            PARTS.slot_steel_shell_b.position.set(3.45, 0, 0);
            PARTS.slot_flat_hairpins_6.visible = true;
            PARTS.slot_flat_hairpins_6.position.set(3.45, 0, 0);
          }

          const [lx] = projCQ(-3.45, 0, 2.1);
          const [rx] = projCQ(3.45, 0, 2.1);
          const pL = snappyPop(f, Math.round(35.0 * FPS));
          const pR = snappyPop(f, Math.round(44.8 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('传统圆线散绕 (Round)', 'Round-Wire Winding'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#FF9478', shadow: 0.88 });
            fr.text(L('纯铜槽满率仅 ~45% · 满槽空气缝隙', 'Copper Fill ~45% · Huge Air Voids'), lx, 212, { font: 'sansm', size: isEN() ? 30 : 34, color: '#E8D8C4', shadow: 0.85 });
            fr.text(L('× 铜阻偏大 · 热量被空气隔绝难散出', '× High Resistance · Trapped Heat'), lx, 824, { font: 'sansm', size: isEN() ? 30 : 34, color: '#FF8470', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('扁线发卡绕组 (Hairpin)', 'Flat Hairpin Winding'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#8CF0C4', shadow: 0.88 });
            fr.text(L('纯铜槽满率飙至 72% · 严丝合缝贴槽壁', 'Copper Fill 72% · Brick-Tight Fit'), rx, 212, { font: 'sansm', size: isEN() ? 30 : 34, color: '#E8D8C4', shadow: 0.85 });
            fr.text(L('✓ 电阻暴降 30% · 热阻狂降 40%', '✓ −30% Resistance · −40% Thermal Barrier'), rx, 824, { font: 'sansm', size: isEN() ? 30 : 34, color: '#8CF0C4', shadow: 0.88 });
            if (t >= 51.4) {
              const pc = snappyPop(f, Math.round(51.4 * FPS));
              drawCheck(fr, rx + (isEN() ? 225 : 255), 162, 20, '#7CE6B8', pc.a);
            }
          });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 四步发卡极难工艺（折弯 → 插线 → 扭头 → 激光焊） ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.4, 'step_chime', { idx: 0 });
          fr.sfx(70.4, 'hinge_slide', {});
          fr.sfx(77.2, 'laser_zap', { dur: 2.8 });
          fr.sfx(80.8, 'confirm_chime', {});
          if (collecting) return;

          const step = t < 64.4 ? 1 : (t < 70.4 ? 2 : (t < 77.0 ? 3 : 4));
          drawLayerHUD(fr, 3, '扁线四大精密工艺', '4-Step Hairpin Process', '制造难度全拆解', 'Why It Took Decades', sk);

          const yaw = lerp(0.58, -0.42, seg(t, 58.0, 84.0));
          if (need3D) {
            useThree = true;
            // 把 3D 扁铜发卡稳稳放在左半屏 (lookAt x=+2.1)，3/4 立体斜视展示倒角与厚度！
            setOrtho(4.65, [2.1 + 14 * Math.sin(yaw), 5.6, 14 * Math.cos(yaw)], [2.1, 1.85, 0.0]);
            PARTS.hero_hairpin_u.visible = true;
            PARTS.hero_hairpin_pair_b.visible = (step >= 3);
            PARTS.hero_hairpin_pair_b.position.set(0.32, 0.65, 0.0);
            if (step === 4) {
              weldLight.position.set(0.0, 0.0, 2.5);
              weldLight.intensity = 8.5 * (0.6 + 0.4 * Math.sin(t * 50.0));
            }
          }

          if (step === 4) {
            // 底部铜脚振镜激光束 + 等离子焊花！
            const [wX, wY] = projCQ(-1.25, 0.0, -0.55);
            const [wX2, wY2] = projCQ(1.25, 0.0, -0.55);
            const fl = 0.5 + 0.5 * Math.sin(t * 48.0);
            const actX = fl > 0.5 ? wX : wX2;
            const actY = fl > 0.5 ? wY : wY2;
            fr.line(actX - 90, 95, actX, actY, { color: '#74F0FF', w: 7.0, a: 0.45, glow: 18 });
            fr.line(actX - 90, 95, actX, actY, { color: '#FFFFFF', w: 2.6, a: 0.95 });
            fr.glow(wX, wY, 82, '#8CF2FF', 0.90 * fl);
            fr.circle(wX, wY, 15 * fl + 6, { fill: '#FFFFFF', a: 0.92 });
            fr.glow(wX2, wY2, 82, '#FFE084', 0.90 * (1 - fl));
            fr.circle(wX2, wY2, 15 * (1 - fl) + 6, { fill: '#FFFFFF', a: 0.92 });
          }

          const steps = [
            { id: 1, y: 175, col: '#FFD479', cnT: '01 精密 3D 折弯成型', enT: '01 Precision 3D Bending', cnD: '矩形铜线折成 U 型发卡 · 绝不能拉裂绝缘漆', enD: 'Form rigid bars into U-pins with intact enamel' },
            { id: 2, y: 335, col: '#FFA874', cnT: '02 自动化轴向插线', enT: '02 Automated Slot Insert', cnD: '上百根铜条同步零刮伤插入硅钢片槽内', enD: 'Insert 100+ bars smoothly into stator slots' },
            { id: 3, y: 495, col: '#9EE6F8', cnT: '03 高难双向精密扭头', enT: '03 Opposing Leg Twisting', cnD: '内外层铜脚反向拧弯对齐 · 极易爆漆报废', enD: 'Twist inner/outer legs opposite without cracking' },
            { id: 4, y: 655, col: '#8CF0C4', cnT: '04 振镜激光毫秒焊接', enT: '04 Galvo Laser Welding', cnD: '0.2 mm 公差焊牢百对焊点 · 严控气孔飞溅', enD: 'Weld 100+ pairs in ms within 0.2 mm tolerance' },
          ];
          steps.forEach((s) => {
            const active = (s.id === step);
            const bx = 1090, bw = 765, bh = 136;
            fr.g({ a: active ? 1.0 : 0.40 }, () => {
              fr.rect(bx, s.y, bw, bh, { r: 18, fill: active ? '#221A11' : '#16110C', a: 0.94 });
              fr.rect(bx, s.y, bw, bh, { r: 18, color: active ? s.col : '#665640', w: active ? 3.0 : 1.5 });
              fr.text(L(s.cnT, s.enT), bx + 30, s.y + 48, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 36, align: 'l', color: active ? s.col : '#BFB4A2' });
              fr.text(L(s.cnD, s.enD), bx + 30, s.y + 98, { font: 'sansm', size: isEN() ? 26 : 30, align: 'l', color: active ? '#F6EEE2' : '#9A8F7E' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 端部缩短 25% 对比 + 四大王牌优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isEndCmp = (t < 97.2);
          drawLayerHUD(fr, 4, isEndCmp ? '端部绕组缩短 25%' : '扁线电机四大优势', isEndCmp ? '25% Shorter End-Turns' : '4 Core EV Advantages', '', '', sk);

          if (isEndCmp) {
            // 左右直观卡片对比：左 圆线臃肿废铜端部 vs 右 扁线整齐短端（高对比深古铜底 + 清晰白字！）
            const cols2 = [
              {
                cx: 525, trig: 84.8, col: '#FF9478',
                cnT: '传统圆线端部 (Round End-Turns)', enT: 'Round-Wire End-Turns',
                cnM: '圆线交叉堆叠，端部向外暴凸 45–60 mm', enM: 'Crossed loops bulge 45–60 mm beyond core',
                cnA: '不产生任何有效扭矩 · 纯粹白烧铜损与占地', enA: 'Produces ZERO torque — pure waste & heat',
                barH: 135, barCol: '#8C401D',
              },
              {
                cx: 1395, trig: 88.2, col: '#8CF0C4',
                cnT: '扁线整齐短端 (Hairpin / X-Pin)', enT: 'Hairpin / X-Pin Short Ends',
                cnM: '发卡紧贴铁芯折弯，端部高度骤降 25%–40%', enM: 'Ordered bends slash end-turn height 25%–40%',
                cnA: '每台电机省铜 1.5 kg · 轴向更短更好塞底盘', enA: 'Saves 1.5 kg copper · Ultra-compact e-axle',
                barH: 76, barCol: '#984F1E',
              },
            ];
            cols2.forEach((c) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 800, ch = 540, cy = 485;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A140E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: c.col, w: 2.4 });
                fr.text(L(c.cnT, c.enT), 0, -206, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: c.col });
                fr.line(-cw * 0.43, -158, cw * 0.43, -158, { color: '#786240', w: 1.5, a: 0.65 });
                // 示意铁芯 + 端部高度柱状图
                fr.rect(-260, -10, 520, 74, { r: 8, fill: '#4E5C6E' });
                fr.text(L('定子铁芯 (有效段)', 'Stator Core (Active)'), 0, 27, { font: 'sansm', size: 28, color: '#FFFFFF', shadow: 0.8 });
                fr.rect(-230, -10 - c.barH, 460, c.barH, { r: 10, fill: c.barCol, color: c.col, w: 2.4 });
                fr.text(c.barH > 100 ? L('臃肿废铜端部 (45–60 mm)', 'Bulky Waste (45–60 mm)') : L('紧凑短端 (−25% ~ −40%)', 'Compact End (−25%~40%)'), 0, -10 - c.barH * 0.5, { font: 'sansm', size: 28, color: '#FFFBF2', shadow: 0.92 });
                fr.text(L(c.cnM, c.enM), 0, 128, { font: 'sansm', size: isEN() ? 27 : 32, color: '#F6EEE2' });
                fr.text(L(c.cnA, c.enA), 0, 194, { font: 'sansm', size: isEN() ? 27 : 32, color: c.col });
              });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '72% 超高槽满率降铜损', enT: '72% Slot Fill Factor', cnD: '同体积塞入多 30% 纯铜，低速大扭矩效率飙升', enD: '30% more copper slashes DC copper heat losses', cnS: '整车 CLTC 续航轻松多跑 5%–8%', enS: 'Boosts real EV range by 5%–8%', col: '#FFD479' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '超低热阻配直接油冷', enT: 'Direct Oil Cooling Ready', cnD: '扁铜紧贴铁芯，配合油冷直喷端部绕组立降 30 °C', enD: 'Oil sprays directly on ordered copper ends (−30 °C)', cnS: '连续十次地板油零热衰减', enS: 'Zero thermal derating on track laps', col: '#8CF0C4' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '端部缩 25% 极致紧凑', enT: '25% Shorter End-Turns', cnD: '电机轴向长度大幅压缩，更易塞进多合一电驱桥', enD: 'Shorter stack fits compact 8-in-1 e-axles easily', cnS: '单台省铜减重 1.5 kg 以上', enS: 'Saves 1.5+ kg copper per motor', col: '#FFA874' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '刚性翻倍抑制电磁啸叫', enT: 'Stiff & Quiet Stator', cnD: '粗方铜条灌封后如钢铁一体，大幅压制高频啸叫', enD: 'Rigid copper bars suppress high-RPM whine NVH', cnS: '800V 高压电驱座舱更安静', enS: 'Whisper-quiet 800V EV cabin NVH', col: '#9EE6F8' },
            ];
            advs.forEach((a) => {
              const pop = snappyPop(f, Math.round(a.trig * FPS));
              const cw = 800, ch = 280;
              fr.g({ at: [a.cx, a.cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, fill: '#1B150E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, color: a.col, w: 2.4 });
                fr.text(a.tag, -cw * 0.5 + 48, -74, { font: 'mono', size: 46, align: 'l', color: a.col });
                fr.text(L(a.cnT, a.enT), -cw * 0.5 + 132, -74, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 44, align: 'l', color: '#FFF6E4' });
                fr.line(-cw * 0.44, -22, cw * 0.44, -22, { color: '#786240', w: 1.5, a: 0.65 });
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: '#E8DEC8' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 高频趋肤效应（4 层粗扁线 vs 8 层超薄扁线！） ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'skin_hum', { dur: 4.0 });
          fr.sfx(119.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 5, '高频趋肤效应：4 层 vs 8 层', 'Skin Effect: 4 vs. 8 Layers', '20,000 RPM 交流损耗', 'High-RPM AC Losses', sk);

          const yaw5 = lerp(-0.20, 0.20, seg(t, 110.0, 128.0));
          if (need3D) {
            useThree = true;
            setOrtho(4.85, [18.5 * Math.sin(yaw5), 4.6, 18.5 * Math.cos(yaw5)], [0.0, 1.90, 0.0]);
            PARTS.slot_steel_shell.visible = true;
            PARTS.slot_steel_shell.position.set(-3.45, 0, 0);
            PARTS.slot_flat_4layer.visible = true;
            PARTS.slot_flat_4layer.position.set(-3.45, 0, 0);

            PARTS.slot_steel_shell_b.visible = true;
            PARTS.slot_steel_shell_b.position.set(3.45, 0, 0);
            PARTS.slot_flat_8layer.visible = true;
            PARTS.slot_flat_8layer.position.set(3.45, 0, 0);
          }

          const [lx] = projCQ(-3.45, 0, 2.1);
          const [rx] = projCQ(3.45, 0, 2.1);
          const p4 = snappyPop(f, Math.round(110.6 * FPS));
          const p8 = snappyPop(f, Math.round(119.6 * FPS));

          // 左侧 4 层粗扁线：高频趋肤效应导致表皮发红滚烫，中心暗黑无电流！
          fr.g({ a: p4.a }, () => {
            fr.text(L('4 层粗扁线 (老代方案)', '4-Layer Fat Bars'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#FF9478', shadow: 0.88 });
            fr.text(L('20,000 RPM 电流全挤表皮 · 交流铜损爆表', 'AC Crowds Skin at 20k RPM · Overheats!'), lx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#E8D8C4', shadow: 0.85 });
            const pulse = 0.65 + 0.35 * Math.sin(t * 18.0);
            for (let r = 0; r < 4; r++) {
              const cz = 0.68 + r * 0.86;
              const [tL, tTop] = projCQ(-3.45 - 0.96, -0.63, cz + 0.74);
              const [tR, tBot] = projCQ(-3.45 + 0.96, -0.63, cz);
              fr.rect(tL, tTop, tR - tL, tBot - tTop, { color: '#FF4E38', w: r === 3 ? 5.2 : 3.4, a: pulse * (r === 3 ? 1.0 : 0.72), glow: r === 3 ? 16 : 8 });
            }
            fr.text(L('× 中心无电流白费铜 · 高速效率暴跌', '× Dead Copper Core · High-RPM Drop'), lx, 824, { font: 'sansm', size: isEN() ? 29 : 34, color: '#FF8470', shadow: 0.88 });
          });

          // 右侧 8 层超薄扁线全截面均匀通流！
          fr.g({ a: p8.a }, () => {
            fr.text(L('8 层超薄扁线 (旗舰 800V)', '8-Layer Thin Bars (800V)'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#8CF0C4', shadow: 0.88 });
            fr.text(L('铜厚减半 · 彻底压死高频涡流与邻近效应', 'Half-Thick Bars Crush Eddy & Skin Losses'), rx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#E8D8C4', shadow: 0.85 });
            fr.text(L('✓ 25,000 RPM 照样保持 97%+ 峰值效率', '✓ Sustains 97%+ Peak Eff. at 25k RPM'), rx, 824, { font: 'sansm', size: isEN() ? 29 : 34, color: '#8CF0C4', shadow: 0.88 });
            drawCheck(fr, rx + (isEN() ? 240 : 265), 162, 20, '#7CE6B8', p8.a);
          });
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三代绕组对照表 + 800V 电驱三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '三代电机绕组路线对比' : '800V 电驱三红线', isTbl ? 'Winding Tech Trade-Offs' : '800V EV Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', '8-Layer Hairpin', 'Round Wire', 'X-Pin / Wave']
              : ['对比维度', '8 层扁线 Hairpin', '传统圆线散绕', 'X-Pin 超短端扁线'];
            const rows = isEN() ? [
              ['Slot Fill',   '70% – 73% (High)',      '42% – 48% (Low)',     '72% – 75% (Peak)'],
              ['End-Turns',   '25% Shorter',           'Bulky & Long',        '40% Shorter (Ultra)'],
              ['High RPM',    '20k–27k RPM (Low AC)',  'Best < 14k RPM',      '25k+ RPM Compact'],
              ['Best Use',    '800V Flagship EVs',     'Low-Cost / Fans',     'Next-Gen E-Axles'],
            ] : [
              ['纯铜槽满率', '70% – 73%（极高）',     '42% – 48%（空隙多）', '72% – 75%（极致）'],
              ['端部高度',   '缩短 25%（整齐）',      '臃肿肥厚废铜',        '缩短 40%（无直线段）'],
              ['高速能力',   '20k–27k RPM 低交流损',  '14k RPM 以下经济',    '25k+ RPM 极致紧凑'],
              ['最佳场景',   '800V 旗舰电车主力',     '低成本工业/家电电机', '下一代超薄多合一电驱'],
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
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40,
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
                      size: isEN() ? 30 : 34,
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
                cnT: '高速必上 8 层薄扁线', enT: 'Use 8 Layers Above 18k RPM',
                cnB: '4 层粗扁线高速趋肤疯狂发烫', enB: 'Fat 4-layer bars overheat at 20k',
                cnG: '8 层薄扁线压死交流涡流损耗', enG: '8 thin layers crush AC eddy loss',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '直喷油冷 + 耐电晕漆', enT: 'Oil Cooling + 800V Enamel',
                cnB: '800V 碳化硅高压击穿普通漆皮', enB: '800V SiC spikes puncture standard coat',
                cnG: 'PEEK 耐电晕绝缘 + 端部油冷降 30°C', enG: 'PEEK coat + oil spray drops 30 °C',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '焊点 100% 3D 视觉检', enT: '100% 3D Laser Weld Scan',
                cnB: '一根铜脚虚焊整台电机报废', enB: '1 bad weld kills entire EV motor',
                cnG: '激光焊后全检熔深、气孔与飞溅', enG: 'Scan every pin for depth & porosity',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A140E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#D4A85C', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 39, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#222630', color: '#685B48', w: 1.6 });
                if (i === 0) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#143026', color: '#7CE6B8', w: 2.8 });
                  fr.text('8-Layer · 25k RPM', 0, -72, { font: 'mono', size: 27, color: '#8CF0C4' });
                } else if (i === 1) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#1B1812', color: '#FFD479', w: 2.8 });
                  fr.text('800V PEEK + Oil', 0, -72, { font: 'mono', size: 27, color: '#FFE094' });
                } else {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#152530', color: '#8EF0FF', w: 2.8 });
                  fr.text('100% 3D Weld AOI', 0, -72, { font: 'mono', size: 26, color: '#9EF2FF' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#786240', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#7CE6B8', pop.a);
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

          drawLayerHUD(fr, 7, '扁线电机速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Slot Fill',   'Flat hairpins boost copper fill from ~45% → 72% (+30% power)'],
            ['Cooling',     'Flat bars hug slot walls (−40% thermal barrier) + direct oil spray'],
            ['Compact',     'Ordered U-bends shrink wasted copper end-turns by 25%–40%'],
            ['4-Step Mfg',  '3D bend → Zero-scratch insert → Opposing twist → Galvo laser weld'],
            ['Skin Effect', 'Split fat 4-layer bars into 8 thin layers to crush 20k RPM AC loss'],
            ['800V Safety', 'Require PEEK corona-proof enamel & 100% 3D laser-weld AOI scan'],
          ] : [
            ['高槽满率', '矩形扁铜砌砖排布，槽满率从 45% 飙至 72%，功率密度 +30%'],
            ['超低热阻', '扁铜紧贴铁芯热阻降 40%，配直接油冷直喷端部再降 30 °C'],
            ['短端减重', '发卡有序折弯使废铜端部缩短 25%–40%，每台省铜 1.5 kg'],
            ['四大难关', '3D 折弯 → 零刮伤插线 → 反向扭头防爆漆 → 0.2 mm 激光焊'],
            ['破趋肤坑', '2 万转以上必用 8 层超薄扁线取代 4 层粗铜，压死高频涡流'],
            ['800V 防线', '耐电晕 PEEK 漆皮防局部放电，激光焊点 100% 3D 视觉全检'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（新能源汽车扁线电机实战速查表）', 'Remember This — Hairpin EV Motor Engineering Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#7A6440', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#7A6440', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#F2CA78' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 30 : 34, align: 'l', color: '#F8F2E8' });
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
