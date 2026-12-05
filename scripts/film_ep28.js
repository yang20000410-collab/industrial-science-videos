/* ============================================================================
 * EP28 《行星减速器：为什么电机、机器人与电动车都离不开它？》
 * EP28 "Planetary Gearboxes: Why Motors, Robots & EVs Rely on Coaxial Power"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Warm-Bronze Studio PBR (exposure 1.48) + 15 CadQuery 2.8 B-Rep GLBs
 * True Mathematically Locked Planetary Gear Kinematics (Z_s=12, Z_p=12, Z_r=36)
 * 7-Layer Hardcore Precision Mechanics Storytelling (156.00s @ 60 fps = 9,360 frames)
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
  addSoftbox([0, 14, -18], [22, 10], 0xFFE0B4);
  addSoftbox([0, -14, 6], [24, 18], 0x5C4834);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xFFF4E4, 0x4E3C2A, 1.35));
  const keyLight = new THREE.DirectionalLight(0xFFF1DA, 2.75);
  keyLight.position.set(12, 18, 14);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0xC2DEFF, 1.45);
  rimLight.position.set(-14, 10, -10);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xFFE0B8, 0.95);
  fillLight.position.set(-4, -6, 15);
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
    sunGold: new THREE.MeshStandardMaterial({ color: 0xEE9848, metalness: 0.90, roughness: 0.20 }),
    planetSteel: new THREE.MeshStandardMaterial({ color: 0xCED8E4, metalness: 0.88, roughness: 0.22 }),
    ringSteel: new THREE.MeshStandardMaterial({ color: 0x5D6E82, metalness: 0.84, roughness: 0.28 }),
    carrierTeal: new THREE.MeshStandardMaterial({ color: 0x4EA8B4, metalness: 0.78, roughness: 0.26 }),
    housingDark: new THREE.MeshStandardMaterial({ color: 0x3E4652, metalness: 0.65, roughness: 0.42 }),
    spurGrey: new THREE.MeshStandardMaterial({ color: 0xA8B4C2, metalness: 0.82, roughness: 0.30 }),
    helicalBright: new THREE.MeshStandardMaterial({ color: 0xDCE6F2, metalness: 0.92, roughness: 0.18 }),
    servoBlack: new THREE.MeshStandardMaterial({ color: 0x2B3038, metalness: 0.42, roughness: 0.54 }),
  };

  const PART_MAT_MAP = {
    spur_pinion_small: MATS.sunGold,
    spur_wheel_huge: MATS.spurGrey,
    sun_gear_master: MATS.sunGold,
    planet_gear_unit: MATS.planetSteel,
    ring_gear_master: MATS.ringSteel,
    planet_carrier_plate: MATS.carrierTeal,
    housing_back_flange: MATS.housingDark,
    cmp_spur_gear: MATS.spurGrey,
    cmp_helical_gear: MATS.helicalBright,
    stage2_ring_housing: MATS.housingDark,
    input_servo_flange: MATS.servoBlack,
    output_key_shaft: MATS.planetSteel,
    planet_slot_0: MATS.planetSteel,
    planet_slot_1: MATS.planetSteel,
    planet_slot_2: MATS.planetSteel,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  // 注意：行星齿轮系天然在 XY 平面正对观众，我们直接沿 Z 轴朝前（无需 X 翻转！）
  const cqRoot = new THREE.Group();
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x1E1710, transparent: true, opacity: 0.32 });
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

  // 直接把 CadQuery (x, y, z) 投影到 2D 屏幕坐标！
  function proj3(x, y, z) {
    const v = new THREE.Vector3(x, y, z);
    v.project(orthoCam);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
  }

  // 通用精确行星运动学放置助手：给定 sunAngle、carrierAngle、ringAngle 与轴向爆炸偏置！
  function posePlanetary(thSun, thCar, thRing, thPlSelf, zSun, zPl, zRing, zCar, showCarrier) {
    const R_ORBIT = 2.24;
    PARTS.sun_gear_master.visible = true;
    PARTS.sun_gear_master.position.set(0, 0, zSun || 0);
    PARTS.sun_gear_master.rotation.set(0, 0, thSun);

    PARTS.ring_gear_master.visible = true;
    PARTS.ring_gear_master.position.set(0, 0, zRing || 0);
    PARTS.ring_gear_master.rotation.set(0, 0, thRing);

    for (let k = 0; k < 3; k++) {
      const pName = `planet_slot_${k}`;
      const ang = thCar + (k * 2.0 * Math.PI) / 3.0;
      PARTS[pName].visible = true;
      PARTS[pName].position.set(R_ORBIT * Math.cos(ang), R_ORBIT * Math.sin(ang), zPl || 0);
      PARTS[pName].rotation.set(0, 0, thPlSelf);
    }

    if (showCarrier) {
      PARTS.planet_carrier_plate.visible = true;
      PARTS.planet_carrier_plate.position.set(0, 0, zCar || 0);
      PARTS.planet_carrier_plate.rotation.set(0, 0, thCar);
    }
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

  function drawCurvedArrow(fr, cx, cy, r, aStart, aEnd, col, a, w) {
    if (a <= 0.01) return;
    const x = fr.x;
    x.save();
    x.globalAlpha *= clamp(a);
    x.strokeStyle = col; x.fillStyle = col; x.lineWidth = w || 4.4; x.lineCap = 'round';
    const ccw = aEnd < aStart;
    x.beginPath();
    x.arc(cx, cy, r, aStart, aEnd, ccw);
    x.stroke();
    // Arrowhead at aEnd
    const tx = cx + r * Math.cos(aEnd);
    const ty = cy + r * Math.sin(aEnd);
    const dir = ccw ? (aEnd - Math.PI * 0.5) : (aEnd + Math.PI * 0.5);
    const head = 17;
    x.beginPath();
    x.moveTo(tx, ty);
    x.lineTo(tx - head * Math.cos(dir - 0.45), ty - head * Math.sin(dir - 0.45));
    x.lineTo(tx - head * Math.cos(dir + 0.45), ty - head * Math.sin(dir + 0.45));
    x.closePath();
    x.fill();
    x.restore();
  }

  /* ==================== 4. 双语单行直体粗衬线大字幕引擎 ==================== */
  const SUBTITLES = [
    // 开场痛点钩子 (0 - 15s)
    [0.3,  3.2, '想把高速电机降速增扭，最朴素的方法是小齿轮带大齿轮', '小齿轮带大齿轮', 'To boost motor torque, the simplest way is two spur gears', 'two spur gears'],
    [3.3,  6.2, '但双轴偏心占满空间，而且全靠 1 颗齿硬扛，重载极易断齿', '全靠 1 颗齿硬扛', 'Yet shafts sit offset, bulky, and 1 single tooth takes all load', '1 single tooth'],
    [6.4,  9.8, '机器人腿部、伺服电机与电动车全靠「行星减速器」破局', '行星减速器', 'Robots, servos, and EVs solve this with Planetary Gearboxes', 'Planetary Gearboxes'],
    [9.9, 12.2, '三颗行星轮环绕太阳轮分摊扭矩，体积缩到三分之一、输入输出完美同轴', '输入输出完美同轴', 'Three planets share the torque—1/3 the size, perfectly coaxial', 'perfectly coaxial'],
    [12.3,15.0, '今天拆透工业动力放大器：行星减速器的同轴魔法', '行星减速器', 'Inside Planetary Gearboxes: Coaxial Torque Multiplication', 'Planetary Gearboxes'],

    // 第 1 层 (15 - 34s): 3D 爆炸拆解行星减速器四大核心构件
    [15.4,19.6, '把一台行星减速器轴向拉爆，核心其实只有四个齿轮构件', '只有四个齿轮构件', 'Explode a planetary stage—only four core parts do all the work', 'four core parts'],
    [19.8,24.4, '正中心接电机的叫太阳轮，外圈三颗围着它转的叫行星轮', '太阳轮与行星轮', 'Center Sun Gear drives three surrounding Planet Gears evenly', 'Sun Gear'],
    [24.6,29.2, '最外圈固定不动的内齿圈把它们包紧，前端由行星架汇总输出', '内齿圈与行星架', 'An outer Internal Ring locks around them; the Carrier outputs torque', 'Internal Ring'],
    [29.4,33.6, '电机输入轴与减速输出轴严丝合缝在同一条中轴线上', '同一条中轴线', 'Input motor shaft and output hub share one single centerline', 'one single centerline'],

    // 第 2 层 (34 - 58s): 2D 正视剖面看透「公转 + 自转」与速比公式
    [34.4,39.4, '切到正前视图：内齿圈锁死不动，中心太阳轮高速旋转', '太阳轮高速旋转', 'Front view: lock the outer Ring Gear and spin the Sun fast', 'lock the outer Ring'],
    [39.6,44.6, '三颗行星轮一边反向自转，一边沿着内齿圈缓缓公转', '一边自转一边公转', 'All three planets spin in place while orbiting inside the ring', 'spin while orbiting'],
    [44.8,50.8, '它们背着行星架一起慢转，输出扭矩瞬间放大四倍以上', '扭矩瞬间放大', 'Carrying the output spider slowly, torque multiplies fourfold', 'multiplies fourfold'],
    [51.0,57.6, '记住黄金速比公式：i = 1 + 内齿圈齿数 ÷ 太阳轮齿数', 'i = 1 + Zr ÷ Zs', 'Golden gear ratio formula: i = 1 + Z_ring ÷ Z_sun', 'i = 1 + Z_ring ÷ Z_sun'],

    // 第 3 层 (58 - 84s): 定一输二 — 一套齿轮变出三种变速箱模式！
    [58.4,63.8, '行星齿轮最神奇的绝活，是同一套齿轮能变出三种截然不同的挡位', '变出三种挡位', 'The wildest trick: one identical gearset yields three distinct modes', 'three distinct modes'],
    [64.0,69.6, '模式一锁死内齿圈：太阳轮进、行星架出，就是大扭矩减速增扭', '锁内齿圈 = 减速增扭', 'Lock the Ring: Sun in, Carrier out → High-torque Reducer', 'High-torque Reducer'],
    [70.0,76.8, '模式二锁死行星架：太阳轮正转，外齿圈立刻反转，汽车倒挡靠它！', '锁行星架 = 倒挡反转', 'Lock the Carrier: Sun forward spins Ring backward → Reverse Gear!', 'Reverse Gear!'],
    [77.0,83.6, '模式三锁死太阳轮：行星架慢推，外齿圈反而飞速飙升——超速增速挡！', '锁太阳轮 = 超速增速', 'Lock the Sun: slow Carrier drives fast Ring → Overdrive!', 'Overdrive!'],

    // 第 4 层 (84 - 110s): 直齿 vs 斜齿 + 行星减速器四大王牌优势
    [84.4,90.4, '选行星减速器常见两类齿形：经济直齿与精密研磨斜齿', '直齿 vs 研磨斜齿', 'Two tooth profiles dominate: economical Spur vs. quiet Helical', 'Spur vs. quiet Helical'],
    [90.6,96.8, '斜齿多齿同时渐进啮合，承载高 30%，噪音狂降 10 分贝', '斜齿噪音降 10 dB', 'Helical teeth engage gradually—+30% torque & 10 dB quieter', '+30% torque & 10 dB'],
    [97.4,103.6, '行星减速器凭四大硬核优势，统治了 90% 的工业伺服与电驱系统', '四大硬核优势', 'Four strengths make planetary gearboxes rule 90% of servo drives:', 'Four strengths'],
    [103.8,109.6, '同轴极省空间、多轮均载零径向力、97% 效率、积木式多级串联', '97% 效率', 'Coaxial, balanced radial loads, 97% efficient, stackable stages', '97% efficient'],

    // 第 5 层 (110 - 128s): 两大隐藏工程坑（均载失效偏载 + 齿隙点蚀）
    [110.4,115.6, '第一大隐藏坑「均载失效」：哪怕差 5 微米，也会变成 1 颗行星轮独扛全载', '均载失效', 'Trap #1 Load Imbalance: a 5 μm error forces 1 planet to take all load', 'Load Imbalance'],
    [115.8,119.6, '高精行星箱的解法叫「浮动太阳轮」：允许中心轮微量自定心，三轮平分重担', '浮动太阳轮', 'The fix: a Floating Sun Gear self-centers to split torque 33/33/33', 'Floating Sun Gear'],
    [119.8,127.6, '第二大坑「背隙与点蚀」：重载冲击震松普通齿，高精级必做渗碳 HRC 60 磨齿', '渗碳磨齿 HRC 60', 'Trap #2 Backlash & Pitting: precision stages require HRC 60 ground teeth', 'HRC 60 ground teeth'],

    // 第 6 层 (128 - 143s): 三大机器人减速器对照表 + 工程师选型三红线
    [128.4,135.8, '高转速大性价比选行星，轻载零背隙腕部选谐波，重载大臂基座选 RV', '行星 vs 谐波 vs RV', 'Fast+value: Planetary · Light wrists: Harmonic · Heavy bases: RV', 'Planetary · Harmonic · RV'],
    [136.2,142.6, '设计师三红线：必算同心装配条件、静音重载选斜齿、多级串联盯紧末级扭矩', '盯紧末级扭矩', 'Three red lines: check (Zs+Zr)/N integer, pick helical, verify peak torque', '(Zs+Zr)/N integer'],

    // 第 7 层 (143 - 156s): 6 行实战速查表 — 截图留着
    [143.4,149.4, '把这六条行星减速器原理与选型硬核准则直接存好', '六条硬核准则', 'Save these six Planetary Gearbox engineering & sizing rules', 'six Planetary Gearbox'],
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

  /* ==================== 5. 加载全部 15 个 CadQuery B-Rep .glb 并启动主片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.026,
      meta: { episode: 'ep28_planetary_gearbox', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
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
          fr.sfx(2.8, 'spur_clatter', { dur: 2.8 });
          fr.sfx(6.4, 'hinge_slide', {});
          fr.sfx(7.2, 'planet_whir', { dur: 4.0 });
          fr.sfx(11.2, 'confirm_chime', {});
          fr.sfx(12.25, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              // 前半拍：纯反例居中 — 庞大偏心 2 齿直齿轮减速器，全靠 1 颗啮合齿硬扛！
              useThree = true;
              const yaw = lerp(-0.34, 0.26, t / 6.2);
              setOrtho(4.8, [18 * Math.sin(yaw), 4.5, 18 * Math.cos(yaw)], [0.0, 0.0, 0.4]);
              PARTS.spur_pinion_small.visible = true;
              PARTS.spur_pinion_small.position.set(-1.95, 0, 0);
              PARTS.spur_pinion_small.rotation.set(0, 0, t * 3.6);
              PARTS.spur_wheel_huge.visible = true;
              PARTS.spur_wheel_huge.position.set(1.85, 0, 0);
              PARTS.spur_wheel_huge.rotation.set(0, 0, -t * 1.2);
            } else if (t < 12.2) {
              // 后半拍：反例隐藏，紧凑同轴行星减速器 3 轮均载居中飞旋！
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const yaw = lerp(-0.42, 0.34, E.io3(p));
              setOrtho(5.95, [19 * Math.sin(yaw), 5.0, 19 * Math.cos(yaw)], [0.0, 0.2, 0.5]);
              const thCar = t * 0.85;
              posePlanetary(thCar * 4.0, thCar, 0.0, -thCar * 3.0, 0, 0, 0, 0, true);
              PARTS.housing_back_flange.visible = true;
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(2.4 * FPS), Math.round(6.0 * FPS));
            const [mx, my] = proj3(-1.05, 0.0, 0.45);
            if (pBad.a > 0.01) {
              fr.circle(mx, my, 82 * pBad.s, { color: '#FF5440', w: 4.2, a: pBad.a, glow: 14 });
              drawBareLeader(fr, mx, my + 58, 520, 795, '全靠 1 个啮合点硬扛重载！', '1 Single Tooth Takes All Load!', pBad, { align: 'r', color: '#FF8470', size: isEN() ? 31 : 35 });
              drawFormulaPill(fr, W * 0.5, 148, '普通双齿轮减速：偏心占地大 · 单点受力极易断齿！', 'Simple Spur Pair: Bulky, Offset & Single-Tooth Overload!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(7.2 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 138, '行星减速器：3 颗行星轮平摊扭矩 · 体积缩 2/3 · 完美同轴！', 'Planetary Gearbox: 3 Planets Share Torque · 1/3 Size · Coaxial!', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('行星减速器同轴魔法', 'PLANETARY GEARBOXES'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 104 : 130, track: isEN() ? 6 : 12, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 350, 548, W * 0.5 + 350, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('太阳轮 · 行星轮 · 内齿圈 · 行星架 · 1 箱变 3 挡', 'Sun · Planets · Ring · Carrier · One Gearset, Three Modes'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 33 : 39, track: 2, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 轴向爆炸拆解四大核心构件 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(17.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(18.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(19.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(20.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(25.0, 'planet_whir', { dur: 4.5 });
          fr.sfx(29.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '行星减速器四大构造', '4 Core Gear Components', '', '', sk);

          const ex = (t < 24.6)
            ? E.io3(seg(t, 15.4, 18.0))
            : lerp(1.0, 0.0, E.io3(seg(t, 24.6, 28.4)));
          const yaw = lerp(0.88, 0.56, seg(t, 15.0, 34.0));
          const thCar = t * 0.55;

          if (need3D) {
            useThree = true;
            setOrtho(6.2, [21 * Math.sin(yaw), 4.6, 21 * Math.cos(yaw)], [0.0, 0.0, 0.5]);
            posePlanetary(thCar * 4.0, thCar, 0.0, -thCar * 3.0, -0.55 * ex, 0.25 * ex, -0.20 * ex, 2.25 * ex, true);
            PARTS.housing_back_flange.visible = true;
            PARTS.housing_back_flange.position.set(0, 0, -2.0 * ex);
          }

          if (t < 24.6) {
            const p1 = snappyWindow(f, Math.round(17.2 * FPS), Math.round(24.2 * FPS));
            const p2 = snappyWindow(f, Math.round(18.2 * FPS), Math.round(24.2 * FPS));
            const p3 = snappyWindow(f, Math.round(19.2 * FPS), Math.round(24.2 * FPS));
            const p4 = snappyWindow(f, Math.round(20.2 * FPS), Math.round(24.2 * FPS));

            const [sx, sy] = proj3(0.0, 0.7, -0.55 * ex);
            const [px, py] = proj3(2.24 * Math.cos(thCar), 2.24 * Math.sin(thCar), 0.25 * ex);
            const [rx, ry] = proj3(0.0, 3.85, -0.20 * ex);
            const [cx, cy] = proj3(0.0, 1.35, 1.55 + 2.25 * ex);

            drawBareLeader(fr, rx, ry, 420, 178, '固定外圈内齿圈 (Ring Gear)', 'Fixed Internal Ring Gear', p1, { align: 'r', color: '#C8D6E6' });
            drawBareLeader(fr, cx, cy, 1455, 225, '同轴输出行星架 (Carrier)', 'Coaxial Planet Carrier', p2, { align: 'l', color: '#8EF0FF' });
            drawBareLeader(fr, sx, sy, 415, 765, '中心高速太阳轮 (Sun Gear)', 'Center Input Sun Gear', p3, { align: 'r', color: '#FFD479' });
            drawBareLeader(fr, px, py, 1450, 740, '3 颗均载行星轮 (Planets)', '3 Load-Sharing Planets', p4, { align: 'l', color: '#FFFFFF' });
          } else {
            const pCo = snappyWindow(f, Math.round(25.2 * FPS), Math.round(33.5 * FPS));
            // 画出一条穿过太阳轮输入轴与行星架输出轴的发光同轴中心虚线！
            const [aL, aLy] = proj3(0, 0, -2.5);
            const [aR, aRy] = proj3(0, 0, 3.6);
            const x = fr.x;
            x.save();
            x.strokeStyle = 'rgba(255, 212, 121, 0.85)'; x.lineWidth = 3.0; x.setLineDash([12, 8]);
            x.beginPath(); x.moveTo(aL, aLy); x.lineTo(aR, aRy); x.stroke();
            x.restore();
            drawFormulaPill(fr, W * 0.5, 160, '输入轴与输出轴完美共线 · 紧凑同轴零偏心！', 'Input & Output Share One Exact Axis — Perfectly Coaxial!', pCo, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 正前视图公转自转 + 速比公式 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'planet_whir', { dur: 6.5 });
          fr.sfx(45.2, 'caliper_ping', { pitch: 'G6' });
          fr.sfx(51.4, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '公转自转与速比公式', 'Orbit, Spin & Gear Ratio', '正前运动学视图', 'Front Kinematic View', sk);

          // 锁死内齿圈，太阳轮高速旋转 (4x)，行星架慢速同向公转 (1x)，行星轮反向自转 (-3x)！
          const thCar = (t - 34.0) * 0.55;
          const thSun = thCar * 4.0;
          const thPlSelf = -thCar * 3.0;

          if (need3D) {
            useThree = true;
            // 把齿轮系稳稳放于左半屏 (x≈110..990)，与右侧 1120..1855 看板保持 130px 干净暗区间距！
            setOrtho(6.15, [2.75, 0.0, 20.0], [2.75, 0.0, 0.0]);
            posePlanetary(thSun, thCar, 0.0, thPlSelf, 0, 0, 0, 0, false);
          }

          const [cX, cY] = proj3(0, 0, 0.6);
          const [orbR_x] = proj3(2.24, 0, 0.6);
          const orbPx = Math.abs(orbR_x - cX);

          // 画出太阳轮高速旋转橙金箭头 + 行星公转翠绿大圆轨道箭头！
          const aKin = fade(t, 34.6, 57.6, 0.3, 0.3);
          drawCurvedArrow(fr, cX, cY, orbPx * 0.34, -0.8 + thSun * 0.2, 1.4 + thSun * 0.2, '#FFA468', aKin, 4.4);
          drawCurvedArrow(fr, cX, cY, orbPx, thCar + 0.35, thCar + 1.55, '#8CF0C4', aKin * 0.92, 4.6);

          // 右侧干净暗区实时速比公式看板 (x = 1140..1850，绝对不遮挡齿轮系！)
          const pBoard = snappyWindow(f, Math.round(35.0 * FPS), Math.round(57.5 * FPS));
          fr.g({ a: pBoard.a }, () => {
            const bx = 1135, by = 188, bw = 720, bh = 560;
            fr.rect(bx, by, bw, bh, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(bx, by, bw, bh, { r: 24, color: '#D2A658', w: 2.4 });
            fr.text(L('实时运动学与黄金速比', 'Live Kinematics & Ratio'), bx + 36, by + 54, { font: isEN() ? 'sansm' : 'serif', size: 36, align: 'l', color: '#FFE094' });
            fr.line(bx + 28, by + 90, bx + bw - 28, by + 90, { color: '#786240', w: 1.5, a: 0.65 });

            fr.text(L('太阳轮 (输入)：400 RPM · Zs = 12', 'Sun Input:    400 RPM · Zs = 12'), bx + 36, by + 148, { font: 'mono', size: 31, align: 'l', color: '#FFA874' });
            fr.text(L('内齿圈 (锁死)：  0 RPM · Zr = 36', 'Ring Fixed:     0 RPM · Zr = 36'), bx + 36, by + 206, { font: 'mono', size: 31, align: 'l', color: '#C8D6E6' });
            fr.text(L('行星架 (输出)：100 RPM · 扭矩 ×4', 'Carrier Out:  100 RPM · Torque ×4'), bx + 36, by + 264, { font: 'mono', size: 31, align: 'l', color: '#8CF0C4' });

            // 黄金公式框（45.0s 后弹亮！）
            const fA = fade(t, 45.0, 57.6, 0.3, 0.3);
            fr.g({ a: Math.max(0.22, fA) }, () => {
              fr.rect(bx + 32, by + 324, bw - 64, 198, { r: 18, fill: '#261D12', color: '#FFD479', w: 2.4 });
              fr.text('i = 1 + Zr / Zs', bx + bw * 0.5, by + 388, { font: 'mono', size: 46, color: '#FFE094' });
              fr.text(L('= 1 + 36 ÷ 12 = 4.0 : 1', '= 1 + 36 ÷ 12 = 4.0 : 1'), bx + bw * 0.5, by + 464, { font: 'mono', size: 36, color: '#8CF0C4' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 一套齿轮变三挡（减速 / 倒挡 / 超速） ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.0, 'mode_shift', {});
          fr.sfx(70.0, 'mode_shift', {});
          fr.sfx(77.0, 'mode_shift', {});
          fr.sfx(80.5, 'confirm_chime', {});
          if (collecting) return;

          const mode = t < 70.0 ? 1 : (t < 77.0 ? 2 : 3);
          drawLayerHUD(
            fr, 3,
            mode === 1 ? '模式一：锁齿圈 → 减速增扭' : (mode === 2 ? '模式二：锁行星架 → 倒挡反转' : '模式三：锁太阳轮 → 超速增速'),
            mode === 1 ? 'Mode 1: High-Torque Reducer' : (mode === 2 ? 'Mode 2: Reverse Gear!' : 'Mode 3: Overdrive Speed-Up'),
            '定一输二 · 一箱三用',
            '1 Gearset · 3 Modes',
            sk
          );

          let thSun = 0, thCar = 0, thRing = 0, thPl = 0;
          if (mode === 1) {
            thCar = (t - 58.0) * 0.55; thSun = thCar * 4.0; thRing = 0.0; thPl = -thCar * 3.0;
          } else if (mode === 2) {
            // 锁死行星架：太阳轮正转 -> 行星轮反转 -> 外内齿圈倒转！
            thCar = 0.0; thSun = (t - 70.0) * 2.4; thPl = -thSun; thRing = -thSun / 3.0;
          } else {
            // 锁死太阳轮：行星架慢推 -> 内齿圈更高速同向超速转！
            thSun = 0.0; thCar = (t - 77.0) * 1.1; thRing = thCar * (4.0 / 3.0); thPl = thCar * 1.0;
          }

          if (need3D) {
            useThree = true;
            setOrtho(6.15, [2.75, 0.0, 20.0], [2.75, 0.0, 0.0]);
            posePlanetary(thSun, thCar, thRing, thPl, 0, 0, 0, 0, false);
          }

          const [cX, cY] = proj3(0, 0, 0.6);
          const [ringOutX] = proj3(4.55, 0, 0.6);
          const ringPx = Math.abs(ringOutX - cX);

          // 依模式高亮外齿圈旋转方向箭头！
          if (mode === 2) {
            drawCurvedArrow(fr, cX, cY, ringPx, 0.6, -0.9, '#FF8470', 0.92, 5.2);
          } else if (mode === 3) {
            drawCurvedArrow(fr, cX, cY, ringPx, -0.8, 1.1, '#8EF0FF', 0.92, 5.2);
          } else {
            drawCurvedArrow(fr, cX, cY, ringPx * 0.48, -0.5, 0.9, '#8CF0C4', 0.92, 5.0);
          }

          // 右侧三模式状态卡片堆叠（当前激活模式高亮发光！）
          const modes = [
            { id: 1, y: 210, col: '#8CF0C4', cnT: '01 锁内齿圈 → 减速增扭', enT: '01 Lock Ring → Torque Reducer', cnD: '太阳轮进 · 行星架出（伺服 / 机器人）', enD: 'Sun In · Carrier Out (Servos & Robots)' },
            { id: 2, y: 420, col: '#FF8470', cnT: '02 锁行星架 → 倒挡反转', enT: '02 Lock Carrier → Reverse Gear', cnD: '太阳轮进 · 外齿圈反转（自动变速箱倒挡）', enD: 'Sun In · Ring Reverses (AT Reverse)' },
            { id: 3, y: 630, col: '#8EF0FF', cnT: '03 锁太阳轮 → 超速增速', enT: '03 Lock Sun → Overdrive Speed', cnD: '行星架进 · 外齿圈提速（风电 / 高速挡）', enD: 'Carrier In · Ring Speeds Up (Overdrive)' },
          ];
          modes.forEach((m) => {
            const active = (m.id === mode);
            const bx = 1135, bw = 720, bh = 176;
            fr.g({ a: active ? 1.0 : 0.42 }, () => {
              fr.rect(bx, m.y, bw, bh, { r: 20, fill: active ? '#221A11' : '#16110C', a: 0.94 });
              fr.rect(bx, m.y, bw, bh, { r: 20, color: active ? m.col : '#665640', w: active ? 3.2 : 1.6 });
              fr.text(L(m.cnT, m.enT), bx + 34, m.y + 62, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 39, align: 'l', color: active ? m.col : '#BFB4A2' });
              fr.text(L(m.cnD, m.enD), bx + 34, m.y + 124, { font: 'sansm', size: isEN() ? 28 : 32, align: 'l', color: active ? '#F6EEE2' : '#9A8F7E' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 直齿 vs 斜齿 + 四大硬核优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isTooth = (t < 97.2);
          drawLayerHUD(
            fr, 4,
            isTooth ? '直齿 vs 精密研磨斜齿' : '行星减速器四大优势',
            isTooth ? 'Spur vs. Helical Teeth' : '4 Core Strengths',
            '', '', sk
          );

          if (isTooth) {
            const spin = t * 1.1;
            if (need3D) {
              useThree = true;
              setOrtho(4.8, [0.0, -5.2, 16.5], [0.0, -0.3, 0.65]);
              PARTS.cmp_spur_gear.visible = true;
              PARTS.cmp_spur_gear.position.set(-3.4, 0.25, 0.0);
              PARTS.cmp_spur_gear.rotation.set(1.15, 0.0, spin);

              PARTS.cmp_helical_gear.visible = true;
              PARTS.cmp_helical_gear.position.set(3.4, 0.25, 0.0);
              PARTS.cmp_helical_gear.rotation.set(1.15, 0.0, -spin);
            }

            const [lx] = proj3(-3.4, 0.25, 0.6);
            const [rx] = proj3(3.4, 0.25, 0.6);
            const pL = snappyPop(f, Math.round(84.8 * FPS));
            const pR = snappyPop(f, Math.round(88.2 * FPS));

            fr.g({ a: pL.a }, () => {
              fr.text(L('直齿行星 (Spur Gear)', 'Spur Planetary'), lx, 188, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#FFA874', shadow: 0.88 });
              fr.text(L('无轴向推力 · 性价比高 · 背隙 5–8 弧分', 'Zero Axial Thrust · Economical · 5–8 arcmin'), lx, 742, { font: 'sansm', size: isEN() ? 29 : 34, color: '#F2E6D4', shadow: 0.88 });
              fr.text(L('适合：搬运模组 · 电动工具 · 通用伺服', 'Best: General Servos & Power Tools'), lx, 792, { font: 'sansm', size: isEN() ? 29 : 33, color: '#FFD479', shadow: 0.88 });
            });

            fr.g({ a: pR.a }, () => {
              fr.text(L('精密斜齿行星 (Helical)', 'Precision Helical'), rx, 188, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#8CF0C4', shadow: 0.88 });
              fr.text(L('多齿渐进啮合 · 扭矩 +30% · 噪音降 10 dB', 'Gradual Mesh · +30% Torque · −10 dB Noise'), rx, 742, { font: 'sansm', size: isEN() ? 29 : 34, color: '#F2E6D4', shadow: 0.88 });
              fr.text(L('适合：高精机床 · 机器人腿部 · 背隙 < 3 弧分', 'Best: CNC & Humanoid Legs (< 3 arcmin)'), rx, 792, { font: 'sansm', size: isEN() ? 29 : 33, color: '#8CF0C4', shadow: 0.88 });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '同轴极致高扭矩密度', enT: 'Coaxial Torque Density', cnD: '同扭矩下，体积重量仅为普通齿轮箱的三分之一', enD: 'Delivers identical torque in 1/3 the size & weight', cnS: '输入输出共轴，直连伺服电机极省空间', enS: 'Inline coaxial shaft mounts straight on servos', col: '#FFD479' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '多轮均载抵消径向力', enT: 'Balanced Radial Loads', cnD: '3–4 颗行星轮对称咬合，径向推力两两完全抵消', enD: '3–4 symmetric planets cancel radial shaft forces', cnS: '轴承寿命倍增 · 输出轴极高刚性', enS: 'Doubles bearing life & maximizes rigidity', col: '#8CF0C4' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '单级 97% 超高传动效率', enT: '97% Single-Stage Eff.', cnD: '纯滚动啮合损耗极小，远高于蜗轮蜗杆与谐波', enD: 'Minimal meshing loss beats worm & harmonic drives', cnS: '发热极低 · 可支持 6,000 RPM 高速输入', enS: 'Cool running up to 6,000 RPM input', col: '#FFA874' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '积木式多级串联速比', enT: 'Modular Multi-Stage', cnD: '两级串联 5×5 = 25:1，三级轻松做到 100:1 以上', enD: 'Stack 2 stages for 25:1, or 3 for 100:1+ inline', cnS: '同一外径无限叠加 · 工业标准化神机', enS: 'Same housing diameter scales ratio effortlessly', col: '#9EE6F8' },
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
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 29 : 31, align: 'l', color: '#E8DEC8' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 均载失效 vs 浮动太阳轮 + 渗碳磨齿防点蚀 ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'warn_impact', {});
          fr.sfx(115.8, 'confirm_chime', {});
          fr.sfx(120.2, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          const isFloat = (t < 119.6);
          const isFixed = (t >= 115.6);
          drawLayerHUD(
            fr, 5,
            isFloat ? '均载失效与浮动太阳轮' : '渗碳 HRC 60 磨齿抗点蚀',
            isFloat ? 'Load Split & Floating Sun' : 'HRC 60 Ground Teeth',
            '工程防坑剖析',
            'Reliability Engineering',
            sk
          );

          const thCar = (t - 110.0) * 0.45;
          if (need3D) {
            useThree = true;
            setOrtho(6.05, [0.0, 0.25, 20.0], [0.0, 0.25, 0.0]);
            posePlanetary(thCar * 4.0, thCar, 0.0, -thCar * 3.0, 0, 0, 0, 0, false);
          }

          if (isFloat) {
            const pF = snappyWindow(f, Math.round(110.6 * FPS), Math.round(119.4 * FPS));
            const [p0x, p0y] = proj3(2.24 * Math.cos(thCar), 2.24 * Math.sin(thCar), 0.6);
            const [p1x, p1y] = proj3(2.24 * Math.cos(thCar + 2.094), 2.24 * Math.sin(thCar + 2.094), 0.6);
            const [p2x, p2y] = proj3(2.24 * Math.cos(thCar + 4.189), 2.24 * Math.sin(thCar + 4.189), 0.6);
            const [cX, cY] = proj3(0, 0, 0.6);

            fr.g({ a: pF.a }, () => {
              if (!isFixed) {
                // 偏载：1 颗行星轮过载标红 100%，引线指向右侧干净暗区绝不碰顶部药丸！
                fr.circle(p0x, p0y, 88, { color: '#FF5040', w: 4.8, glow: 14 });
                drawBareLeader(fr, p0x + 62, p0y, 1375, 315, '单轮独扛 100% 过载断齿！', '1 Planet Takes 100% Load!', pF, { align: 'l', color: '#FF8470', size: isEN() ? 32 : 35 });
                drawFormulaPill(fr, W * 0.5, 138, '加工偏差 5 μm → 3 轮变 1 轮独扛载荷，瞬间崩齿！', '5 μm Pitch Error → 1 Planet Takes 100% Load & Snaps!', pF, { color: '#FF7E6B', fill: '#261210' });
              } else {
                // 浮动太阳轮自定心：三颗均分 33% / 33% / 33% 翠绿圆环！
                fr.circle(cX, cY, 80, { color: '#FFD479', w: 4.4, glow: 14 });
                for (const [qx, qy] of [[p0x, p0y], [p1x, p1y], [p2x, p2y]]) {
                  fr.circle(qx, qy, 84, { color: '#8CF0C4', w: 4.2, glow: 12 });
                }
                drawFormulaPill(fr, W * 0.5, 138, '浮动太阳轮微量自定心 → 三颗行星轮完美 33% / 33% / 33% 均载！', 'Floating Sun Gear Self-Centers → Perfect 33% / 33% / 33% Split!', pF, { color: '#8CF0C4', fill: '#0F221A' });
              }
            });
          } else {
            const pP = snappyWindow(f, Math.round(120.0 * FPS), Math.round(127.6 * FPS));
            const [cX, cY] = proj3(0, 0, 0.6);
            fr.g({ a: pP.a }, () => {
              fr.circle(cX, cY, 128, { color: '#FFD479', w: 4.0, glow: 14 });
              drawBareLeader(fr, cX + 100, cY - 35, 1380, 315, '表面渗碳淬硬 HRC 60 + 精密磨齿', 'Carburized HRC 60 + Precision Ground', pP, { align: 'l', color: '#FFD479', size: isEN() ? 31 : 35 });
              drawBareLeader(fr, cX - 110, cY + 45, 520, 775, '心部保持韧性 · 抗冲击不断齿', 'Tough Core Absorbs Shock Loads', pP, { align: 'r', color: '#8CF0C4', size: isEN() ? 31 : 35 });
              drawFormulaPill(fr, W * 0.5, 152, '重载防背隙防点蚀：外硬 HRC 60 耐磨 + 内韧抗冲击 + 长效润滑脂', 'Beat Pitting & Backlash: HRC 60 Hard Case + Tough Core + Grease', pP, { color: '#FFD479', fill: '#1F170F' });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三大机器人减速器对比表 + 选型三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '三大精密减速器选型对比' : '工程师选型三红线', isTbl ? 'Precision Reducer Trade-Offs' : 'Sizing Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Planetary', 'Harmonic Drive', 'RV Cycloidal']
              : ['对比维度', '精密行星减速器', '谐波减速器', 'RV 摆线减速器'];
            const rows = isEN() ? [
              ['Ratio / Stage', '3:1 – 10:1 (Stackable)', '50:1 – 160:1 (1-Stage)', '30:1 – 200:1'],
              ['Backlash',      '1 – 5 arcmin',           '< 1 arcmin (Zero Play)', '< 1 arcmin'],
              ['Efficiency',    '95% – 97% (Highest)',    '75% – 85%',              '85% – 90%'],
              ['Best Use',      'Servos / EVs / Robot Legs','Light Robot Wrists',    'Heavy Robot Bases'],
            ] : [
              ['单级速比', '3:1 – 10:1（可多级串联）', '50:1 – 160:1（超大）', '30:1 – 200:1'],
              ['背隙精度', '1 – 5 弧分（高性价比）',   '< 1 弧分（近零背隙）', '< 1 弧分（极高刚性）'],
              ['传动效率', '95% – 97%（效率王者）',    '75% – 85%',            '85% – 90%'],
              ['最佳场景', '伺服 / 电车 / 人形腿关节', '协作臂轻载小腕部',     '六轴重载工业大臂'],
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
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40,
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
                cnT: '必满足同心装配条件', enT: 'Assembly Integer Rule',
                cnB: '乱选齿数 3 颗行星轮根本装不进', enB: 'Bad tooth count jams assembly',
                cnG: '(Zs + Zr) ÷ 行星轮数 = 整数', enG: '(Zs + Zr) ÷ N must be integer',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '高精静音首选斜齿', enT: 'Pick Helical for Precision',
                cnB: '直齿高速飙转尖叫且背隙偏大', enB: 'Spur whines loud at high RPM',
                cnG: '斜齿多齿啮合安静且背隙 < 3′', enG: 'Helical runs silent & < 3 arcmin',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '多级串联盯紧末级扭矩', enT: 'Check Output Stage Torque',
                cnB: '只算速比忽略末级急停峰值断轴', enB: 'E-stop peak torque shears last stage',
                cnG: '按急停峰值扭矩留 1.5× 安全余量', enG: 'Size output stage ≥ 1.5× peak load',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A140E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#D4A85C', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 39, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#222630', color: '#685B48', w: 1.6 });
                if (i === 0) {
                  fr.rect(-175, -110, 350, 76, { r: 10, fill: '#143026', color: '#7CE6B8', w: 2.8 });
                  fr.text('(Zs + Zr) / N ∈ ℤ', 0, -72, { font: 'mono', size: 28, color: '#8CF0C4' });
                } else if (i === 1) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#1B1812', color: '#FFD479', w: 2.8 });
                  fr.text('Helical < 3 arcmin', 0, -72, { font: 'mono', size: 26, color: '#FFE094' });
                } else {
                  fr.rect(-168, -110, 336, 76, { r: 10, fill: '#152530', color: '#8EF0FF', w: 2.8 });
                  fr.text('T_out ≥ 1.5 × T_peak', 0, -72, { font: 'mono', size: 25, color: '#9EF2FF' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 28 : 32, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#786240', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#7CE6B8', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 28 : 32, align: 'l', color: '#9EF5CE' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '行星减速器速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['4 Parts',     'Sun + 3–4 Planets + Internal Ring + Carrier on 1 coaxial axis'],
            ['Ratio Rule',  'Fixed Ring ratio: i = 1 + Z_ring ÷ Z_sun (stack stages for 100:1)'],
            ['3 Modes',     'Lock Ring = Reducer · Lock Carrier = Reverse · Lock Sun = Overdrive'],
            ['Load Split',  'Floating Sun Gear self-centers to split torque 33/33/33 evenly'],
            ['Tooth Pick',  'Precision ground Helical (HRC 60) adds +30% torque & −10 dB noise'],
            ['Sizing Rule', 'Verify (Zs+Zr)/N integer & size output stage ≥ 1.5× peak torque'],
          ] : [
            ['四大构件', '太阳轮 + 3–4 颗行星轮 + 固定内齿圈 + 同轴输出行星架'],
            ['黄金速比', '锁内齿圈速比 i = 1 + Zr ÷ Zs，多级串联轻松破 100:1'],
            ['一箱三挡', '锁齿圈减速增扭 · 锁行星架倒挡反转 · 锁太阳轮超速增速'],
            ['均载法宝', '采用浮动太阳轮微量自定心，防止单轮独扛载荷提前断齿'],
            ['齿形选型', '重载静音高精优先选渗碳 HRC 60 精密研磨斜齿（< 3 弧分）'],
            ['设计铁律', '必校核 (Zs+Zr)/N 整数装配条件，末级留足 1.5× 急停扭矩'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（行星减速器原理与选型实战速查表）', 'Remember This — Planetary Gearbox Engineering Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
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
