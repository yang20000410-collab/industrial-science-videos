/* ============================================================================
 * EP34 《空气轴承与气浮主轴：5 微米空气膜如何托起数吨工件？》
 * EP34 "Aerostatic Air Bearings: How 5 Microns of Air Float Tons at 10 nm"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Platinum-Slate & Luminous Sky-Cyan Studio PBR + 16 CadQuery 2.8 B-Rep GLBs
 * 7-Layer Hardcore Ultra-Precision Storytelling (156.00s @ 60 fps = 9,360 frames)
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

  /* ==================== 1. Three.js 1.5x 超采样铂银洁净室影棚渲染器 ==================== */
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
    new THREE.MeshBasicMaterial({ color: 0x24303E, side: THREE.BackSide })
  ));
  const addSoftbox = (pos, sz, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envSc.add(m);
  };
  addSoftbox([14, 18, 14], [18, 12], 0xF5FAFF);
  addSoftbox([-18, 12, 10], [16, 12], 0xA8E4FF);
  addSoftbox([2, 6, 22], [20, 12], 0xEAF6FF);
  addSoftbox([0, 14, -18], [22, 10], 0xD8F2FF);
  addSoftbox([0, -14, 6], [24, 18], 0x3A4A5C);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xF2FAFF, 0x2F3F52, 1.45));
  const keyLight = new THREE.DirectionalLight(0xFFFFFF, 2.85);
  keyLight.position.set(12, 18, 14);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x7EE4FF, 1.65);
  rimLight.position.set(-14, 10, -10);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xDFF2FF, 1.32);
  fillLight.position.set(-2, 5, 18);
  threeScene.add(fillLight);

  const airGlowLight = new THREE.PointLight(0x64E6FF, 0.0, 14, 1.5);
  threeScene.add(airGlowLight);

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
    stainless: new THREE.MeshStandardMaterial({ color: 0x9BB0C4, metalness: 0.88, roughness: 0.24 }),
    mirrorShaft: new THREE.MeshStandardMaterial({ color: 0xE2EEFA, metalness: 0.96, roughness: 0.12 }),
    porousGraphite: new THREE.MeshStandardMaterial({ color: 0x454D58, metalness: 0.35, roughness: 0.62 }),
    thrustBronze: new THREE.MeshStandardMaterial({ color: 0xD8A866, metalness: 0.84, roughness: 0.26 }),
    anodizedBlue: new THREE.MeshStandardMaterial({ color: 0x3DA6DC, metalness: 0.78, roughness: 0.24 }),
    waferChuck: new THREE.MeshStandardMaterial({ color: 0xC6D4E4, metalness: 0.86, roughness: 0.20 }),
    bearingSteel: new THREE.MeshStandardMaterial({ color: 0x7A8B9E, metalness: 0.86, roughness: 0.28 }),
    chromeBall: new THREE.MeshStandardMaterial({ color: 0xEEF5FC, metalness: 0.96, roughness: 0.10 }),
    blackGranite: new THREE.MeshStandardMaterial({ color: 0x323A44, metalness: 0.18, roughness: 0.36 }),
    orificeBrass: new THREE.MeshStandardMaterial({ color: 0xD69454, metalness: 0.82, roughness: 0.28 }),
  };

  const PART_MAT_MAP = {
    spindle_outer_housing: MATS.stainless,
    porous_graphite_liner: MATS.porousGraphite,
    thrust_stator_plates: MATS.thrustBronze,
    rotor_spindle_shaft: MATS.mirrorShaft,
    wafer_chuck_platen: MATS.waferChuck,
    air_supply_manifold: MATS.anodizedBlue,
    ball_race_outer: MATS.bearingSteel,
    ball_race_inner: MATS.bearingSteel,
    steel_balls_row: MATS.chromeBall,
    granite_guideway: MATS.blackGranite,
    air_pad_graphite_face: MATS.porousGraphite,
    air_pad_al_body: MATS.anodizedBlue,
    orifice_nozzle_pad: MATS.orificeBrass,
    porous_carbon_block: MATS.porousGraphite,
    granite_base_left: MATS.blackGranite,
    granite_base_right: MATS.blackGranite,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x101A26, transparent: true, opacity: 0.28 });
  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const g = gltf.scene;
        const addEdges = !name.includes('steel_balls');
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
    airGlowLight.intensity = 0;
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
          fill: i === idx ? '#7AE8FF' : (i < idx ? '#489AB8' : '#3A4B60'),
        });
      }
      fr.text(L(`第${idx}层`, `STAGE ${idx}`), rx, 50, { font: 'mono', size: 22, align: 'r', color: '#8AE8FF' });
      fr.text(L(cnTitle, enTitle), rx, 82, { font: isEN() ? 'sansm' : 'serif', size: 24, align: 'r', color: '#F0F7FF', shadow: 0.7 });
      if (cnSub || enSub) {
        fr.text(L(cnSub, enSub), rx, 110, { font: 'sansm', size: 18, align: 'r', color: '#9EB6CE' });
      }
    });
  }

  function drawBareLeader(fr, tx, ty, lx, ly, cnText, enText, pop, opts) {
    if (!pop || pop.a <= 0.01) return;
    const o = opts || {};
    const text = L(cnText, enText);
    const col = o.color || '#7AE8FF';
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
    const col = o.color || '#7AE8FF';
    const fillCol = o.fill || '#10202E';

    fr.g({ at: [safeCx, cy], s: pop.s, a: pop.a }, () => {
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, fill: fillCol, a: 0.92 });
      fr.rect(-pw * 0.5, -ph * 0.5, pw, ph, { r: ph * 0.5, color: col, w: 2.4, glow: 8 });
      fr.text(text, 0, 0, { font, size, color: col, shadow: 0.65 });
    });
  }

  /* ==================== 4. 双语字幕节奏表（严格单行大字） ==================== */
  const SUBTITLES = [
    // 开场钩子 (0 - 15s)
    [0.3,  3.2, '钢珠轴承再精密，金属硬碰硬照样会磨损、发烫、抖动三微米', '金属硬碰硬', 'Even top steel ball bearings suffer metal wear, heat, and 3 μm runout', 'metal wear'],
    [3.3,  6.2, '光刻机晶圆台与纳米车床根本不用钢珠，而是靠 5 微米空气托起几吨重物', '5 微米空气', 'Lithography stages ditch balls—floating multi-ton loads on 5 μm of air', '5 μm of air'],
    [6.4,  9.8, '一滴润滑油都不加，转十万转零摩擦、精度干到十纳米不带抖', '精度干到十纳米', 'Zero oil, 100,000 RPM, zero friction, and 10-nanometer runout accuracy', '10-nanometer'],
    [9.9, 12.2, '一根头发丝十六分之一厚的气膜，居然比实心钢板还稳、还硬！', '比实心钢板还稳', 'An air film 1/16th as thin as a hair feels stiffer than solid steel!', 'stiffer than solid steel'],
    [12.3,15.0, '今天彻底拆透超精密工业皇冠：静压空气轴承与气浮主轴', '静压空气轴承', 'Inside Aerostatic Air Bearings: Floating Tons on 5 Microns of Air', 'Aerostatic Air Bearings'],

    // 第 1 层 (15 - 34s): 气浮主轴六大精密结构爆炸拆解
    [15.4,19.6, '把一台光刻级气浮主轴剖开来看，整根转轴竟完全悬空不碰外壳', '完全悬空不碰外壳', 'Cut open a lithography air spindle—the rotor shaft floats with zero touch', 'floats with zero touch'],
    [19.8,24.4, '外侧通入 0.6 兆帕洁净压缩空气，穿过多孔石墨轴套均匀渗入微缝', '多孔石墨轴套', '0.6 MPa clean air diffuses through a porous graphite sleeve into the gap', 'porous graphite sleeve'],
    [24.6,29.2, '上下两片青铜止推盘锁死轴向，把高速旋转的镜面转子牢牢托在中央', '上下止推盘锁死', 'Upper & lower thrust plates lock axial play around the mirror-lapped shaft', 'thrust plates'],
    [29.4,33.6, '顶上真空晶圆吸盘十万转飙车，没有一处金属接触，零摩擦零热膨胀', '零摩擦零热膨胀', 'The top vacuum wafer chuck spins at 100k RPM with zero contact or wear', 'zero contact or wear'],

    // 第 2 层 (34 - 58s): 滚珠轴承 vs 5 微米空气气膜微观对比
    [34.4,39.4, '把传统滚珠轴承和气浮滑块并排放大，一眼看穿纳米精度的底层秘密', '纳米精度底层秘密', 'Compare a ball bearing and an air pad side by side to see the nano secret', 'the nano secret'],
    [39.6,44.6, '左边滚珠靠几个点硬扛载荷，滚道稍微不平，主轴就跟着跳动几微米', '主轴跳动几微米', 'Left: steel balls copy every tiny raceway bump straight into spindle wobble', 'spindle wobble'],
    [44.8,50.8, '右边气浮块悬在花岗岩上方 5 微米，整片高压气膜把微观坑洼全“抹平”！', '把微观坑洼抹平', 'Right: a 5 μm air film averages out surface bumps—called Error Averaging!', 'Error Averaging'],
    [51.0,57.6, '这就是传奇的“误差均化效应”：旋转跳动直接压进 10 纳米级，比滚珠精百倍', '误差均化效应', 'Error Averaging cuts runout below 10 nm—100× smoother than steel balls', 'below 10 nm'],

    // 第 3 层 (58 - 84s): 小孔节流 vs 多孔质石墨（千万纳米微孔革命！）
    [58.4,64.2, '同是空气轴承，为什么顶级光刻机全用昂贵的“多孔质石墨”？', '多孔质石墨', 'Why do elite lithography machines pay extra for Porous Graphite pads?', 'Porous Graphite'],
    [64.4,70.2, '左边老式小孔节流只靠几个针眼喷气，气压不均，还极易引发高频“气锤啸叫”', '高频气锤啸叫', 'Left: orifice jets spray from tiny holes—causing uneven lift & air hammer', 'air hammer'],
    [70.4,76.8, '右边多孔石墨全身布满数百万纳米微孔，整面像透气海绵一样均匀托举', '数百万纳米微孔', 'Right: millions of nanopores diffuse uniform air across 100% of the face', 'millions of nanopores'],
    [77.0,83.6, '万一车间突然断气，石墨自带干润滑保护滑块平安着陆，绝不拉伤百万导轨！', '石墨干润滑保护', 'Even if air supply fails, solid graphite self-lubricates a safe landing!', 'safe landing'],

    // 第 4 层 (84 - 110s): 为什么空气膜按不下去？（负反馈刚度原理）+ 四大王牌优势
    [84.4,90.4, '很多人疑惑：空气软绵绵的，凭什么能稳稳托起几吨机床纹丝不动？', '凭什么托起几吨', 'Wait—air feels squishy! How does 5 microns of air hold multi-ton loads?', 'multi-ton loads'],
    [90.6,96.8, '秘诀在“自动负反馈”：重物往下压扁气膜 → 漏气变慢 → 膜内气压暴涨顶回去！', '自动负反馈', 'Self-correcting feedback: heavier load shrinks gap → pressure spikes back up!', 'pressure spikes back up'],
    [97.4,103.6, '四大逆天特性，让空气轴承统治了光刻机、三坐标与超精密光学车床：', '四大逆天特性', 'Four physics superpowers make air bearings rule ultra-precision machines:', 'Four physics superpowers'],
    [103.8,109.6, '零磨损无限寿命、10 纳米级精度、无油百级洁净室、零爬行纳米微动', '10 纳米级精度', 'Infinite zero-wear life, 10 nm runout, oil-free cleanrooms, zero stick-slip', 'zero stick-slip'],

    // 第 5 层 (110 - 128s): 空气轴承的两大隐形致命死穴（脏气堵孔 + 断气炸轴）
    [110.4,115.6, '空气轴承也有两大致命死穴！第一坑：压缩空气哪怕混进一微米油雾水汽', '油雾水汽堵微孔', 'Two fatal traps can kill an air spindle! Trap #1: 1 μm oil or water mist', 'oil or water mist'],
    [115.8,119.6, '几天就能把纳米石墨微孔彻底糊死，或者突然断气让十万转主轴当场抱死报废！', '当场抱死报废', 'Oil clogs nanopores fast—and sudden pressure loss crashes a 100k RPM shaft!', 'crashes a 100k RPM shaft'],
    [119.8,127.6, '破局铁律：必须配 0.01 微米三级精密滤芯 + 压力开关 + 储气罐保命！', '三级精密滤芯', 'The fix: 0.01 μm 3-stage dry filtration + pressure interlock + reserve tank!', '0.01 μm 3-stage'],

    // 第 6 层 (128 - 143s): 三大超精密轴承对照表 + 气浮主轴三红线
    [128.4,135.8, '重载切削用陶瓷滚珠，真空涡轮用磁悬浮，纳米光刻与检测必选静压空气轴承', '必选静压空气轴承', 'Heavy cuts: Ceramic Balls · Vacuum: MagLev · 10 nm Metrology: Air Bearings', 'Air Bearings'],
    [136.2,142.6, '气浮设计三红线：ISO 一级洁净干气、配蓄能保压罐、严禁偏载硬撞破坏 5 微米膜', 'ISO 一级洁净干气', '3 air-bearing rules: ISO Class 1 dry air, reserve tank, zero side shock', 'ISO Class 1 dry air'],

    // 第 7 层 (143 - 156s): 6 行避坑速查表 — 截图留着
    [143.4,149.4, '把这六条超精密空气轴承与气浮主轴硬核选型准则直接存好', '六条空气轴承准则', 'Save these six Aerostatic Air Bearing & Spindle engineering rules', 'six Aerostatic Air'],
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
          drawSeg(pre, xStart, '#F4F9FF');
          drawSeg(mid, xStart + wPre, '#7AE8FF');
          drawSeg(post, xStart + wPre + wMid, '#F4F9FF');
        } else {
          drawSeg(str, xStart, '#F4F9FF');
        }
        x.restore();
      });
      return;
    }
  }

  /* ==================== 5. 异步加载全部 16 个 CadQuery GLB 并注册主影片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([n, m]) => loadPart(n, m))).then(() => {
    const CUTS = [0, 6.2, 12.2, 15.0, 24.6, 34.0, 44.8, 58.0, 70.4, 84.0, 97.2, 110.0, 119.6, 128.0, 136.0, 143.0, 156.0];

    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.024,
      meta: {
        episode: 'ep34_air_bearing_spindle',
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

        /* ==================== 开场钩子 (0.0 - 15.0s): 滚珠 vs 气浮块 → 气浮主轴悬空飙车 → 片名卡 ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.3, 'warn_impact', {});
          fr.sfx(3.3, 'air_hiss', { dur: 2.6 });
          fr.sfx(6.4, 'spindle_whir', { dur: 3.4 });
          fr.sfx(12.2, 'chord', { gain: 0.9 });
          if (collecting) return;

          if (t < 6.2) {
            const yaw = lerp(-0.28, 0.24, seg(t, 0.0, 6.2));
            const hov = 0.08 * Math.sin(t * 5.0);
            if (need3D) {
              useThree = true;
              setOrtho(4.65, [17.0 * Math.sin(yaw), 5.6, 17.0 * Math.cos(yaw)], [0.0, 1.55, 0.0]);
              PARTS.ball_race_inner.visible = true; PARTS.ball_race_inner.position.set(-3.2, 0, 0);
              PARTS.ball_race_outer.visible = true; PARTS.ball_race_outer.position.set(-3.2, 0, 0);
              PARTS.steel_balls_row.visible = true; PARTS.steel_balls_row.position.set(-3.2, 0, 0);

              PARTS.granite_guideway.visible = true; PARTS.granite_guideway.position.set(3.2, 0, 0);
              PARTS.air_pad_graphite_face.visible = true; PARTS.air_pad_graphite_face.position.set(3.2, 0, hov);
              PARTS.air_pad_al_body.visible = true; PARTS.air_pad_al_body.position.set(3.2, 0, hov);
            }
            const pL = snappyWindow(f, Math.round(0.35 * FPS), Math.round(6.0 * FPS));
            const pR = snappyWindow(f, Math.round(3.15 * FPS), Math.round(6.0 * FPS));
            const [lx] = projCQ(-3.2, 0, 2.0);
            const [rx] = projCQ(3.2, 0, 1.1);
            // 5 微米高压气膜微粒流（右）
            for (let p = 0; p < 10; p++) {
              const ph = (t * 1.4 + p * 0.23) % 1.0;
              const side = (p % 2 === 0 ? 1 : -1);
              const [px, py] = projCQ(3.2 + side * ph * 1.65, 0, 1.12);
              fr.circle(px, py, 4.2, { fill: '#7AE8FF', a: 0.78 * (1 - ph) });
            }
            drawFormulaPill(fr, lx, 148, '钢珠轴承 · 金属点接触磨损抖动', 'Steel Balls: Contact Wear & Wobble', pL, { color: '#FF9478', fill: '#261414' });
            drawFormulaPill(fr, rx, 148, '空气轴承 · 5 μm 高压气膜悬空托举！', 'Air Bearing: 5 μm Air Cushion Lift!', pR, { color: '#7AE8FF', fill: '#0E2230' });
            fr.g({ a: pL.a }, () => {
              fr.text(L('滚道微凸起直接放大为 3 μm 跳动', 'Race bumps amplify into 3 μm runout'), lx, 824, { font: 'sansm', size: 30, color: '#FFA490', shadow: 0.85 });
            });
            fr.g({ a: pR.a }, () => {
              fr.text(L('零金属接触 · 旋转精度干到 10 纳米', 'Zero contact · 10 nm smooth accuracy'), rx, 824, { font: 'sansm', size: 30, color: '#7AE8FF', shadow: 0.85 });
            });
          } else if (t < 12.2) {
            const yaw = lerp(-0.52, 0.45, seg(t, 6.2, 12.2));
            const spin = t * 5.2;
            if (need3D) {
              useThree = true;
              setOrtho(5.25, [19.5 * Math.sin(yaw), 8.2, 19.5 * Math.cos(yaw)], [0.0, 2.4, 0.0]);
              PARTS.spindle_outer_housing.visible = true;
              PARTS.porous_graphite_liner.visible = true;
              PARTS.thrust_stator_plates.visible = true;
              PARTS.air_supply_manifold.visible = true;
              PARTS.rotor_spindle_shaft.visible = true; PARTS.rotor_spindle_shaft.rotation.set(0, 0, spin);
              PARTS.wafer_chuck_platen.visible = true; PARTS.wafer_chuck_platen.rotation.set(0, 0, spin);
              airGlowLight.position.set(1.5, 2.2, 2.0);
              airGlowLight.intensity = 4.5;
            }
            const pMod = snappyWindow(f, Math.round(6.45 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 138, '100,000 RPM 零接触静压气浮主轴 · 旋转跳动 < 10 纳米！', '100,000 RPM Zero-Contact Air Spindle · <10 nm Runout!', pMod, { color: '#7AE8FF', fill: '#0E2230' });
          } else {
            const pT = snappyWindow(f, Math.round(12.2 * FPS), Math.round(15.0 * FPS));
            fr.g({ a: pT.a, s: pT.s, at: [W * 0.5, H * 0.45] }, () => {
              fr.text(L('空气轴承与气浮主轴', 'AEROSTATIC AIR BEARINGS'), 0, -40, {
                font: 'serif', size: isEN() ? 92 : 112, track: 6, color: '#F0F8FF', shadow: 0.9,
              });
              fr.line(-380, 48, 380, 48, { color: '#7AE8FF', w: 2.6, a: 0.85 });
              fr.text(L('5 微米气膜托起数吨 · 10 纳米级跳动 · 零摩擦无限寿命', '5 μm Air Film · 10 nm Accuracy · Infinite Zero-Wear Life'), 0, 114, {
                font: 'sansm', size: isEN() ? 34 : 40, track: 2, color: '#9EEAFF', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 光刻级气浮主轴爆炸拆解 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(17.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(18.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(19.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(20.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(21.2, 'witness_tick', { pan: 0.0 });
          fr.sfx(25.2, 'spindle_whir', { dur: 3.6 });
          fr.sfx(30.0, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '气浮主轴核心构造', 'Aerostatic Spindle Anatomy', '', '', sk);

          const ex = (t < 24.6)
            ? E.io3(seg(t, 15.4, 18.2))
            : lerp(1.0, 0.0, E.io3(seg(t, 24.6, 28.4)));
          const yaw = lerp(0.42, 0.16, seg(t, 15.0, 34.0));
          const spin = t * 4.5;

          if (need3D) {
            useThree = true;
            setOrtho(5.65, [20 * Math.sin(yaw), 8.2, 20 * Math.cos(yaw)], [0.0, 2.75, 0.0]);
            PARTS.spindle_outer_housing.visible = true;
            PARTS.porous_graphite_liner.visible = true;
            PARTS.thrust_stator_plates.visible = true;
            PARTS.air_supply_manifold.visible = true;
            PARTS.air_supply_manifold.position.set(-1.15 * ex, 0, 0);
            PARTS.rotor_spindle_shaft.visible = true;
            PARTS.rotor_spindle_shaft.rotation.set(0, 0, spin);
            PARTS.wafer_chuck_platen.visible = true;
            PARTS.wafer_chuck_platen.position.set(0, 0, 1.25 * ex);
            PARTS.wafer_chuck_platen.rotation.set(0, 0, spin);
            airGlowLight.position.set(1.5, 2.4, 2.2);
            airGlowLight.intensity = 4.2;
          }

          if (t < 24.6) {
            const p1 = snappyWindow(f, Math.round(17.2 * FPS), Math.round(24.2 * FPS));
            const p2 = snappyWindow(f, Math.round(18.2 * FPS), Math.round(24.2 * FPS));
            const p3 = snappyWindow(f, Math.round(19.2 * FPS), Math.round(24.2 * FPS));
            const p4 = snappyWindow(f, Math.round(20.2 * FPS), Math.round(24.2 * FPS));
            const p5 = snappyWindow(f, Math.round(21.2 * FPS), Math.round(24.2 * FPS));

            const [wX, wY] = projCQ(1.9, 0.0, 4.85 + 1.25 * ex);
            const [rX, rY] = projCQ(0.8, 0.0, 3.3);
            const [gX, gY] = projCQ(2.1, 0.0, 2.95);
            const [tX, tY] = projCQ(2.2, 0.0, 2.08);
            const [mX, mY] = projCQ(-3.8 - 1.15 * ex, 0.0, 2.1);

            drawBareLeader(fr, wX, wY, 1425, 190, '真空晶圆吸盘 / 镜面工作台', 'Vacuum Wafer Chuck Platen', p1, { align: 'l', color: '#E8F4FF' });
            drawBareLeader(fr, rX, rY, 455, 260, '镜面研磨全悬空钢转子', 'Mirror-Lapped Floating Rotor', p2, { align: 'r', color: '#7AE8FF' });
            drawBareLeader(fr, gX, gY, 1440, 420, '多孔质石墨均压气浮衬套', 'Porous Graphite Diffuser Sleeve', p3, { align: 'l', color: '#C8D8E8' });
            drawBareLeader(fr, tX, tY, 1435, 625, '轴向气浮止推盘（锁死窜动）', 'Axial Thrust Air-Bearing Disc', p4, { align: 'l', color: '#FFD479' });
            drawBareLeader(fr, mX, mY, 440, 625, '0.6 MPa 洁净干气供气阀组', '0.6 MPa Clean Dry Air Manifold', p5, { align: 'r', color: '#8EE4FF' });
          } else {
            const pRun = snappyWindow(f, Math.round(25.2 * FPS), Math.round(33.5 * FPS));
            drawFormulaPill(fr, W * 0.5, 144, '全周 5 微米高压气膜托举 · 零接触 · 零油污 · 零热膨胀', 'Full 5 μm Air Cushion · Zero Contact · Zero Oil · Zero Drift', pRun, { color: '#7AE8FF', fill: '#0E2230' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 误差均化效应（滚珠点接触 vs 5 μm 空气膜） ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(45.0, 'air_hiss', { dur: 2.5 });
          fr.sfx(51.4, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '误差均化效应底层密码', 'Error Averaging Secret', '为什么比滚珠精百倍？', '100× Smoother Than Balls', sk);

          const yaw2 = lerp(-0.22, 0.22, seg(t, 34.0, 58.0));
          const hov = 0.08 * Math.sin(t * 4.2);
          if (need3D) {
            useThree = true;
            setOrtho(4.65, [17.5 * Math.sin(yaw2), 5.4, 17.5 * Math.cos(yaw2)], [0.0, 1.55, 0.0]);
            PARTS.ball_race_inner.visible = true; PARTS.ball_race_inner.position.set(-3.35, 0, 0);
            PARTS.ball_race_outer.visible = true; PARTS.ball_race_outer.position.set(-3.35, 0, 0);
            PARTS.steel_balls_row.visible = true; PARTS.steel_balls_row.position.set(-3.35, 0, 0);

            PARTS.granite_guideway.visible = true; PARTS.granite_guideway.position.set(3.35, 0, 0);
            PARTS.air_pad_graphite_face.visible = true; PARTS.air_pad_graphite_face.position.set(3.35, 0, hov);
            PARTS.air_pad_al_body.visible = true; PARTS.air_pad_al_body.position.set(3.35, 0, hov);
          }

          const [lx] = projCQ(-3.35, 0, 1.7);
          const [rx] = projCQ(3.35, 0, 1.7);
          const pL = snappyPop(f, Math.round(35.0 * FPS));
          const pR = snappyPop(f, Math.round(44.8 * FPS));

          // 右侧气膜高压蓝色气垫光带
          for (let p = 0; p < 14; p++) {
            const ph = (t * 1.3 + p * 0.17) % 1.0;
            const side = (p % 2 === 0 ? 1 : -1);
            const [px, py] = projCQ(3.35 + side * ph * 1.75, 0, 1.14);
            fr.circle(px, py, 4.5, { fill: '#7AE8FF', a: 0.80 * (1 - ph) });
          }

          fr.g({ a: pL.a }, () => {
            fr.text(L('滚珠轴承 (金属点接触)', 'Steel Ball Bearing'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#FF9478', shadow: 0.88 });
            fr.text(L('载荷全压在几个钢球微点 · 逐一复印滚道凹凸', 'Point-contact loads copy every micro-bump'), lx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#DCE8F4', shadow: 0.85 });
            fr.text(L('× 跳动 1–5 μm · 必加润滑脂 · 高速发烫磨损', '× 1–5 μm runout · Needs grease · High-RPM wear'), lx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#FF8470', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('静压空气轴承 (5 μm 气膜)', 'Aerostatic Air Bearing'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#7AE8FF', shadow: 0.88 });
            fr.text(L('整片气膜跨过微观坑洼 · 误差自动“均化抹平”', 'Continuous 5 μm cushion averages out defects'), rx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#DCE8F4', shadow: 0.85 });
            fr.text(L('✓ 跳动 < 10 nm · 零摩擦无磨损 · 无需一滴油', '✓ <10 nm runout · Zero wear · Zero oil needed'), rx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#7AE8FF', shadow: 0.88 });
            if (t >= 51.4) {
              const pc = snappyPop(f, Math.round(51.4 * FPS));
              drawCheck(fr, rx + (isEN() ? 235 : 292), 162, 20, '#7AE8FF', pc.a);
            }
          });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 小孔节流 vs 多孔质石墨（千万纳米微孔革命！） ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.4, 'warn_impact', {});
          fr.sfx(70.4, 'air_hiss', { dur: 2.8 });
          fr.sfx(78.0, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 3, '小孔节流 vs 多孔质石墨', 'Orifice vs. Porous Graphite', '光刻机气浮核心机密', 'Lithography Pad Secret', sk);

          const yaw3 = lerp(-0.22, 0.22, seg(t, 58.0, 84.0));
          const vib = 0.14 * Math.sin(t * 36.0); // 左侧小孔气锤高频微震
          if (need3D) {
            useThree = true;
            setOrtho(4.65, [17.5 * Math.sin(yaw3), 5.4, 17.5 * Math.cos(yaw3)], [0.0, 1.50, 0.0]);
            PARTS.granite_base_left.visible = true; PARTS.granite_base_left.position.set(-3.35, 0, 0);
            PARTS.orifice_nozzle_pad.visible = true; PARTS.orifice_nozzle_pad.position.set(-3.35, 0, vib);

            PARTS.granite_base_right.visible = true; PARTS.granite_base_right.position.set(3.35, 0, 0);
            PARTS.porous_carbon_block.visible = true; PARTS.porous_carbon_block.position.set(3.35, 0, 0.05);
          }

          const [lx] = projCQ(-3.35, 0, 1.5);
          const [rx] = projCQ(3.35, 0, 1.5);
          const pL = snappyPop(f, Math.round(59.0 * FPS));
          const pR = snappyPop(f, Math.round(70.4 * FPS));

          // 左侧 2 个集中小孔高压紊流喷柱（橙红不稳定）
          for (const ox of [-0.72, 0.72]) {
            const [jx0, jy0] = projCQ(-3.35 + ox, 0, 1.38 + vib);
            const [jx1, jy1] = projCQ(-3.35 + ox, 0, 0.74);
            fr.line(jx0, jy0, jx1, jy1, { color: '#FF9478', w: 5.5, a: 0.75, glow: 10 });
          }
          // 右侧均匀透出数十股柔和细腻的青蓝纳米微孔气流！
          for (let k = -5; k <= 5; k++) {
            const [px0, py0] = projCQ(3.35 + k * 0.24, 0, 1.40);
            const [px1, py1] = projCQ(3.35 + k * 0.24, 0, 0.76);
            fr.line(px0, py0, px1, py1, { color: '#7AE8FF', w: 2.6, a: 0.78 });
          }

          fr.g({ a: pL.a }, () => {
            fr.text(L('传统小孔节流 (Orifice)', 'Orifice Jet Air Pad'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#FF9478', shadow: 0.88 });
            fr.text(L('仅靠几个微孔喷气 · 局部气压陡降易气锤自激', 'Discrete jet holes cause pressure drops & hammer'), lx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#DCE8F4', shadow: 0.85 });
            fr.text(L('× 断气金属直接硬啃导轨 · 瞬间刮毁报废', '× Crashes metal-on-granite on air loss!'), lx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#FF8470', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('多孔质石墨 (Porous Carbon)', 'Porous Graphite Air Pad'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 39 : 43, color: '#7AE8FF', shadow: 0.88 });
            fr.text(L('百万纳米微孔整面匀压出气 · 彻底消灭气锤', 'Millions of nanopores give uniform lift & damping'), rx, 212, { font: 'sansm', size: isEN() ? 29 : 33, color: '#DCE8F4', shadow: 0.85 });
            fr.text(L('✓ 断气石墨自带干润滑平安着陆 · 不伤导轨', '✓ Self-lubricating graphite lands safely on failure'), rx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#7AE8FF', shadow: 0.88 });
            if (t >= 78.0) {
              const pc = snappyPop(f, Math.round(78.0 * FPS));
              drawCheck(fr, rx + (isEN() ? 245 : 300), 162, 20, '#7AE8FF', pc.a);
            }
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 负反馈刚度原理图 + 空气轴承四大王牌优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isStiff = (t < 97.2);
          drawLayerHUD(fr, 4, isStiff ? '负反馈超高刚度密码' : '空气轴承四大王牌优势', isStiff ? 'Self-Stabilizing Stiffness' : '4 Core Air-Bearing Gains', '', '', sk);

          if (isStiff) {
            const cols2 = [
              {
                cx: 525, trig: 84.8, col: '#FFD479', isLoaded: false,
                cnT: '空载平衡态（气膜 8 μm）', enT: 'Balanced Gap (8 μm Film)',
                cnM: '进气流量 = 边缘排气流量 → 气压稳态 0.3 MPa', enM: 'Inflow = Edge Exhaust → Steady 0.3 MPa lift',
                cnA: '滑块轻盈悬空 · 一根手指即可推走几吨工件', enA: 'One finger effortlessly glides multi-ton stages',
              },
              {
                cx: 1395, trig: 88.2, col: '#7AE8FF', isLoaded: true,
                cnT: '重载突压态（气膜压扁至 4 μm）', enT: 'Heavy Load (Gap Shrinks to 4 μm)',
                cnM: '缝隙变窄 → 边缘排气骤阻 → 腔内气压狂飙 0.55 MPa！', enM: 'Narrow gap chokes exhaust → Pressure spikes to 0.55 MPa!',
                cnA: '✓ 越压反抗力越猛 · 刚度堪比实心钢铁弹簧！', enA: '✓ Auto negative-feedback pushes back like steel!',
              },
            ];
            cols2.forEach((c) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 800, ch = 540, cy = 485;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#121B26', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: c.col, w: 2.4 });
                fr.text(L(c.cnT, c.enT), 0, -206, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40, color: c.col });
                fr.line(-cw * 0.43, -158, cw * 0.43, -158, { color: '#3F546C', w: 1.5, a: 0.65 });

                // 物理示意图：多孔滑块 + 高压气膜 + 花岗岩基座
                const gapH = c.isLoaded ? 26 : 56;
                const padY = 12 - gapH - 76;
                fr.rect(-230, padY, 460, 76, { r: 10, fill: '#3A4A5E', color: '#8EE4FF', w: 2.0 });
                fr.text(c.isLoaded ? L('外部重载 ↓ ↓ ↓', 'HEAVY LOAD ↓ ↓ ↓') : L('多孔石墨气浮滑块', 'Porous Air-Bearing Pad'), 0, padY + 38, { font: 'sansm', size: 27, color: '#FFFFFF', shadow: 0.8 });
                // 气膜发光带
                fr.rect(-225, 12 - gapH, 450, gapH, { r: 4, fill: c.isLoaded ? '#196A88' : '#124258', color: c.col, w: 2.0 });
                fr.text(c.isLoaded ? '0.55 MPa ↑↑↑ (4 μm)' : '0.30 MPa ↑ (8 μm)', 0, 12 - gapH * 0.5, { font: 'mono', size: c.isLoaded ? 20 : 24, color: '#FFFFFF' });
                // 花岗岩基座
                fr.rect(-270, 12, 540, 58, { r: 8, fill: '#28303A', color: '#5A6A7C', w: 1.6 });
                fr.text(L('超平花岗岩导轨基座', 'Ultra-Flat Granite Guideway'), 0, 41, { font: 'sansm', size: 25, color: '#DCE8F4' });

                fr.text(L(c.cnM, c.enM), 0, 134, { font: 'sansm', size: isEN() ? 26 : 31, color: '#F0F7FF' });
                fr.text(L(c.cnA, c.enA), 0, 198, { font: 'sansm', size: isEN() ? 27 : 31, color: c.col });
              });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '零接触磨损 · 寿命近乎无限', enT: 'Zero Wear · Infinite Life', cnD: '金属部件永不触碰，连转十年精度丝毫不衰减', enD: 'Zero mechanical touch means decades without drift', cnS: '无需更换轴承与停机保养', enS: 'Eliminates bearing rebuild downtime', col: '#7AE8FF' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '10 纳米级旋转跳动精度', enT: '10 nm Ultra-Smooth Runout', cnD: '高压气膜自动均化微观表面误差，比滚珠精百倍', enD: 'Error averaging cuts wobble 100× below steel balls', cnS: '单点金刚石光学车床唯一标配', enS: 'Essential for diamond optical turning', col: '#6AF0D0' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '十万转不发烫 · 百级无油洁净', enT: '100k RPM · Oil-Free Cleanroom', cnD: '空气粘滞阻力仅为润滑油千分之一，温升极低', enD: 'Air viscosity is 1/1000th of oil—virtually zero heat', cnS: '半导体光刻机与晶圆切割绝佳拍档', enS: 'Zero oil vapor inside chip fabs', col: '#FFD479' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '零静摩擦 · 彻底消灭爬行效应', enT: 'Zero Stiction & Stick-Slip', cnD: '启动阻力为零，纳米级微步进指令指哪打哪', enD: 'Zero static friction unlocks true nanometer steps', cnS: '三坐标测量机与激光干涉仪核心', enS: 'Powers CMMs & wafer inspection stages', col: '#FFA874' },
            ];
            advs.forEach((a) => {
              const pop = snappyPop(f, Math.round(a.trig * FPS));
              const cw = 800, ch = 280;
              fr.g({ at: [a.cx, a.cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, fill: '#121B26', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, color: a.col, w: 2.4 });
                fr.text(a.tag, -cw * 0.5 + 48, -74, { font: 'mono', size: 46, align: 'l', color: a.col });
                fr.text(L(a.cnT, a.enT), -cw * 0.5 + 132, -74, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 43, align: 'l', color: '#F4F9FF' });
                fr.line(-cw * 0.44, -22, cw * 0.44, -22, { color: '#3F546C', w: 1.5, a: 0.65 });
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: '#DCE8F4' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 两大致命死穴（脏气堵孔 + 断气抱死） ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'warn_impact', {});
          fr.sfx(119.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 5, '空气轴承两大致命死穴', 'Two Fatal Air-Bearing Traps', '脏气堵微孔与突然断气', 'Contamination & Air Loss', sk);

          const isFix = (t >= 119.6);
          const yaw5 = lerp(-0.35, 0.35, seg(t, 110.0, 128.0));
          if (need3D) {
            useThree = true;
            setOrtho(5.40, [19.5 * Math.sin(yaw5), 8.0, 19.5 * Math.cos(yaw5)], [0.0, 2.55, 0.0]);
            PARTS.spindle_outer_housing.visible = true;
            PARTS.porous_graphite_liner.visible = true;
            PARTS.thrust_stator_plates.visible = true;
            PARTS.air_supply_manifold.visible = true;
            PARTS.rotor_spindle_shaft.visible = true;
            PARTS.rotor_spindle_shaft.rotation.set(0, 0, isFix ? t * 4.2 : 0.4 * Math.sin(t * 24.0));
            PARTS.wafer_chuck_platen.visible = true;
            PARTS.wafer_chuck_platen.rotation.set(0, 0, isFix ? t * 4.2 : 0.4 * Math.sin(t * 24.0));
          }

          if (!isFix) {
            const p1 = snappyWindow(f, Math.round(110.4 * FPS), Math.round(119.3 * FPS));
            drawFormulaPill(fr, W * 0.5, 146, '死穴：油雾水汽糊死纳米孔 · 突然断气十万转瞬间抱死！', 'Fatal Trap: Oil Mist Clogs Nanopores & Air Loss Crashes Shaft!', p1, { color: '#FF8A72', fill: '#281414' });
            const [mX, mY] = projCQ(-3.8, 0.0, 2.1);
            const [gX, gY] = projCQ(1.9, 0.0, 2.9);
            const fl = 0.55 + 0.45 * Math.sin(t * 24.0);
            fr.glow(mX, mY, 96, '#FF4E38', 0.52 * fl);
            drawBareLeader(fr, mX, mY, 410, 445, '1 μm 油水杂质堵死微孔', '1 μm Oil/Water Clogs Pores', p1, { align: 'r', color: '#FF9478' });
            drawBareLeader(fr, gX, gY, 1430, 390, '5 μm 气膜塌陷 → 金属高速拉伤报废', '5 μm Film Collapse → Instant Seizure', p1, { align: 'l', color: '#FFD479' });
          } else {
            const p2 = snappyWindow(f, Math.round(119.6 * FPS), Math.round(127.7 * FPS));
            drawFormulaPill(fr, W * 0.5, 146, '破局铁律：0.01 μm 三级滤芯 + 压力联锁 + 储气罐保命！', 'Fix: 0.01 μm 3-Stage Dry Filter + Interlock + Reserve Tank!', p2, { color: '#7AE8FF', fill: '#0E2230' });
            const [mX, mY] = projCQ(-3.8, 0.0, 2.1);
            const [gX, gY] = projCQ(1.9, 0.0, 2.9);
            drawBareLeader(fr, mX, mY, 410, 445, '0.01 μm 干气滤芯 + 储气罐', '0.01 μm Filter + Air Tank', p2, { align: 'r', color: '#7AE8FF' });
            drawBareLeader(fr, gX, gY, 1430, 390, '多孔石墨自润滑 · 断电平安软着陆', 'Porous Graphite Safe Dry Landing', p2, { align: 'l', color: '#6AF0D0' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三大超精密轴承对照表 + 气浮设计三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '三大超精密轴承对比' : '气浮主轴三红线', isTbl ? 'Ultra-Precision Bearings' : 'Air-Bearing Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Aerostatic Air', 'Ceramic Ball', 'Active MagLev']
              : ['对比维度', '静压空气轴承', '陶瓷混合滚珠', '主动磁悬浮'];
            const rows = isEN() ? [
              ['Runout',    '< 10–25 nm (King)',    '1–3 μm (Contact)',     '1–5 μm (Control)'],
              ['Friction',  'Zero (No Wear)',       'Rolling Heat & Wear',  'Zero (Vacuum OK)'],
              ['Load Cap',  'Medium (No Shock)',    'Very High (Cutting)',  'Medium (Power)'],
              ['Best Use',  'Lithography / CMM',    'Heavy CNC Milling',    'Turbo / Vacuum Pump'],
            ] : [
              ['旋转精度', '10 – 25 纳米（王者）',  '1 – 3 微米（接触）',   '1 – 5 微米（伺服）'],
              ['摩擦寿命', '零接触零磨损无限寿命',  '高速发热定期更换',     '零接触（可真空）'],
              ['抗冲击力', '中等（严禁偏载硬撞）',  '极强（重载金属切削）', '中等（依赖控制）'],
              ['最佳战场', '光刻机 / 三坐标 / 光学','重载加工中心主轴',     '分子泵 / 离心压气机'],
            ];

            const pBox = snappyWindow(f, Math.round(128.2 * FPS), Math.round(135.8 * FPS));
            fr.g({ a: pBox.a }, () => {
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, fill: '#121B26', a: 0.94 });
              fr.rect(x0, y0, x1 - x0, hdrH + 4 * rowH, { r: 24, color: '#7AE8FF', w: 2.4 });
              fr.rect(cols[1], y0 + 2, cols[2] - cols[1], hdrH + 4 * rowH - 4, { fill: '#132A38', a: 0.65 });
              fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, hdrH, { r: 22, fill: '#182534', a: 0.90 });

              for (let c = 0; c < 4; c++) {
                const cx = (cols[c] + cols[c + 1]) * 0.5;
                fr.text(headers[c], cx, y0 + hdrH * 0.5, {
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40,
                  color: c === 1 ? '#7AE8FF' : '#FFE094',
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
                      color: c === 0 ? '#FFE094' : (c === 1 ? '#8EEEFF' : '#ECF4FF'),
                    });
                  }
                });
              });
            });
          } else {
            const cards = [
              {
                cx: 350, trig: 136.4,
                cnT: '气源必达 ISO 一级干气', enT: 'ISO Class 1 Clean Dry Air',
                cnB: '微米级油水杂质糊死石墨孔', enB: 'Oil & water mist clogs nanopores',
                cnG: '冷干机 + 0.01 μm 三级精密过滤', enG: 'Dryer + 0.01 μm 3-stage filter',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '蓄能罐 + 压力联锁急停', enT: 'Reserve Tank + Interlock',
                cnB: '车间断气十万转主轴当场抱死', enB: 'Air cut seizes 100k RPM spindle',
                cnG: '低压秒切停机 · 蓄能罐保压软停', enG: 'Low-P trigger + tank safe coast',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '严禁偏载硬撞保 5 μm 膜', enT: 'Guard 5 μm Film vs. Shock',
                cnB: '侧向猛撞挤破气膜直接啃死轴', enB: 'Side shock breaks 5 μm air film',
                cnG: '柔性联轴器隔离 + 多孔石墨垫', enG: 'Flex coupling + porous graphite',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#121B26', a: 0.94 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#7AE8FF', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 38, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#192534', color: '#455A70', w: 1.6 });
                if (i === 0) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#112A36', color: '#7AE8FF', w: 2.8 });
                  fr.text('0.01 μm · ISO Class 1', 0, -72, { font: 'mono', size: 25, color: '#8EEEFF' });
                } else if (i === 1) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#112B28', color: '#6AF0D0', w: 2.8 });
                  fr.text('0.6 MPa + Air Tank', 0, -72, { font: 'mono', size: 26, color: '#7CF8DC' });
                } else {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#221E14', color: '#FFD479', w: 2.8 });
                  fr.text('5–8 μm Air Cushion', 0, -72, { font: 'mono', size: 26, color: '#FFE094' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#3F546C', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#7AE8FF', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#8EEEFF' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '空气轴承速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['5 μm Lift',    '0.6 MPa pressurized air floats multi-ton stages with zero metal contact'],
            ['10 nm Magic',  'Error Averaging smooths out micro-bumps — 100× tighter than steel balls'],
            ['Porous Pad',   'Millions of graphite nanopores kill air-hammer & allow safe dry landings'],
            ['Stiffness',    'Negative-feedback cushion: thinner gap chokes flow → pressure spikes back'],
            ['Superpowers',  'Zero wear, 100k RPM cool spin, oil-free cleanrooms, zero stiction steps'],
            ['3 Red Lines',  'ISO Class 1 (0.01 μm) dry air + reserve tank interlock + zero side shock'],
          ] : [
            ['五微米气浮', '0.6 MPa 压缩空气建立 5–8 μm 高压气膜，零接触稳稳托起数吨工件'],
            ['误差均化',   '高压气膜抹平导轨与轴颈微观坑洼，旋转跳动压至 10 纳米级'],
            ['多孔石墨',   '数百万纳米微孔整面匀压出气，消灭气锤且断气自带干润滑着陆'],
            ['负反馈刚度', '重物压扁气膜 → 排气受阻气压暴涨反顶，刚度堪比钢铁弹簧'],
            ['四大红利',   '零磨损无限寿命、十万转无油洁净室、零静摩擦彻底消灭爬行'],
            ['三条红线',   '0.01 μm 三级干气过滤 + 蓄能储气罐联锁急停 + 严禁偏载硬撞'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#121B26', a: 0.94 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#7AE8FF', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#182636', a: 0.90 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（超精密空气轴承与气浮主轴实战速查表）', 'Remember This — Aerostatic Air Bearing Engineering Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#3F546C', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#3F546C', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#7AE8FF' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 30 : 34, align: 'l', color: '#F2F8FF' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#7AE8FF', rp.a);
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

        /* 铂银洁净室天蓝地平线光带 + 中央柔光背晕 + 1.5x 超采样 WebGL 合成 */
        fr.look.under = (!collecting) ? ((out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(15, 22, 32, 0.42)');
          bgG.addColorStop(0.42, 'rgba(28, 44, 62, 0.58)');
          bgG.addColorStop(0.54, 'rgba(38, 62, 86, 0.68)');
          bgG.addColorStop(0.76, 'rgba(24, 38, 54, 0.54)');
          bgG.addColorStop(1.00, 'rgba(12, 18, 26, 0.48)');
          out.fillStyle = bgG;
          out.fillRect(0, 0, W, H);

          const halo = out.createRadialGradient(W * 0.5, H * 0.47, 40, W * 0.5, H * 0.47, 760);
          halo.addColorStop(0.0, `rgba(122, 232, 255, ${0.20 * dip})`);
          halo.addColorStop(0.55, `rgba(68, 162, 212, ${0.12 * dip})`);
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
