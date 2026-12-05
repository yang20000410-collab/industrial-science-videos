/* ============================================================================
 * EP24 《滚珠丝杠：机床与机器人微米级零间隙传动的秘密》
 * EP24 "Ball Screws: How Machines Achieve Micron-Level Zero-Backlash Motion"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Warm-Bronze Studio PBR (exposure 1.48) + 16 CadQuery 2.8 B-Rep GLBs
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

  /* ==================== 2. 材质库与 16 个 CadQuery B-Rep 模型加载 ==================== */
  const MATS = {
    chromeShaft: new THREE.MeshStandardMaterial({ color: 0xD4DCE6, metalness: 0.92, roughness: 0.18 }),
    rolledSteel: new THREE.MeshStandardMaterial({ color: 0x9CA6B4, metalness: 0.78, roughness: 0.42 }),
    bronzeNut: new THREE.MeshStandardMaterial({ color: 0xD89E54, metalness: 0.84, roughness: 0.30 }),
    nutSteel: new THREE.MeshStandardMaterial({ color: 0x627084, metalness: 0.84, roughness: 0.28 }),
    nutSteelB: new THREE.MeshStandardMaterial({ color: 0x52647A, metalness: 0.84, roughness: 0.26 }),
    mirrorBall: new THREE.MeshStandardMaterial({ color: 0xF4F8FF, metalness: 0.98, roughness: 0.08 }),
    returnTube: new THREE.MeshStandardMaterial({ color: 0xE68854, metalness: 0.88, roughness: 0.22 }),
    goldSpacer: new THREE.MeshStandardMaterial({ color: 0xF0B852, metalness: 0.90, roughness: 0.20 }),
    wiperRubber: new THREE.MeshStandardMaterial({ color: 0x30343B, metalness: 0.12, roughness: 0.72 }),
    gothicSteel: new THREE.MeshStandardMaterial({ color: 0xB8C6D6, metalness: 0.82, roughness: 0.26 }),
    gothicNut: new THREE.MeshStandardMaterial({ color: 0x7A8CA2, metalness: 0.82, roughness: 0.28 }),
  };

  const PART_MAT_MAP = {
    trap_lead_screw: MATS.rolledSteel,
    trap_bronze_nut: MATS.bronzeNut,
    bs_shaft_master: MATS.chromeShaft,
    bs_nut_flange_cut: MATS.nutSteel,
    bs_steel_balls: MATS.mirrorBall,
    bs_return_tube: MATS.returnTube,
    bs_wiper_seal: MATS.wiperRubber,
    ortho_gothic_shaft: MATS.gothicSteel,
    ortho_gothic_nut: MATS.gothicNut,
    ortho_ball_single: MATS.mirrorBall,
    dn_shaft_center: MATS.chromeShaft,
    dn_nut_left: MATS.nutSteel,
    dn_preload_spacer: MATS.goldSpacer,
    dn_nut_right: MATS.nutSteelB,
    cmp_rolled_c7: MATS.rolledSteel,
    cmp_ground_c3: MATS.chromeShaft,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2; // CadQuery Z-up -> Three.js Y-up
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x221A12, transparent: true, opacity: 0.34 });
  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const g = gltf.scene;
        const addEdges = !name.includes('ball');
        g.traverse((o) => {
          if (o.isMesh) {
            o.material = mat;
            o.geometry.computeVertexNormals();
            if (addEdges) {
              const eg = new THREE.EdgesGeometry(o.geometry, 28);
              o.add(new THREE.LineSegments(eg, edgeMat));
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
  }

  function projCQ(x, y, z) {
    const v = new THREE.Vector3(x, z, -y);
    v.project(orthoCam);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
  }

  /* ==================== 3. 2D 工业视觉组件库（零重叠 / 高对比暗底保护） ==================== */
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
    [0.3,  3.2, '普通梯形丝杠靠金属死硬干磨，效率只有 30%', '效率只有 30%', 'Standard lead screws rub metal-on-metal at 30% efficiency', '30% efficiency'],
    [3.3,  6.2, '更致命的是换向瞬间有 0.15 mm 空回旷量，铣圆直接变椭圆', '0.15 mm 空回旷量', 'Worse: 0.15 mm reversal backlash turns milled circles oval', '0.15 mm reversal backlash'],
    [6.4,  9.8, '数控机床与机器人全靠「滚珠丝杠」破局', '滚珠丝杠', 'CNC mills and robots solve this with Ball Screws', 'Ball Screws'],
    [9.9, 12.2, '几十颗镜面钢珠滚着走，效率飙到 92%，定位准到 2 微米', '定位准到 2 微米', 'Rolling chrome balls hit 92% efficiency & 2 μm accuracy', '2 μm accuracy'],
    [12.3,15.0, '今天拆透工业传动心脏：滚珠丝杠如何做到零间隙', '滚珠丝杠', 'Inside Ball Screws: Micron-Level Zero-Backlash Motion', 'Ball Screws'],

    // 第 1 层 (15 - 34s): 3D 剖切拆解滚珠丝杠五大核心构造
    [15.4,19.6, '把滚珠螺母切开 135°，里面其实是一座精密微型轴承', '精密微型轴承', 'Slice the nut open 135°—inside is a helical ball bearing', 'helical ball bearing'],
    [19.8,24.4, '研磨丝杠轴配圆弧滚道，中间填满 HRC 62 高碳铬钢滚珠', 'HRC 62 铬钢滚珠', 'Ground raceways hold hardened HRC 62 chrome steel balls', 'HRC 62 chrome steel balls'],
    [24.6,29.2, '顶部这根弯管叫「回珠插管」，两端再锁上防尘刮屑片', '回珠插管', 'On top sits the return tube; rubber wipers guard both ends', 'return tube'],
    [29.4,33.6, '把旋转运动零损耗变成直线进给，全靠这五件精密咬合', '旋转变直线', 'These five parts turn motor torque into micron linear motion', 'micron linear motion'],

    // 第 2 层 (34 - 58s): 两大核心物理原理（哥特式尖拱滚动 + 无限循环回珠）
    [34.4,39.4, '切开微观剖面：滚珠不是在平槽里滚，而是卡在哥特式尖拱里', '哥特式尖拱', 'Micro cutaway: balls ride inside Gothic-Arch 45° grooves', 'Gothic-Arch 45°'],
    [39.6,44.6, '点接触替代面摩擦，摩擦系数从 0.15 暴跌 50 倍到 0.003', '暴跌 50 倍', 'Rolling contact slashes friction 50×—from 0.15 down to 0.003', 'slashes friction 50×'],
    [44.8,50.8, '关键问题：钢珠一路滚到螺母尽头，难道不会掉出来吗？', '难道不会掉出来吗', 'Key question: why don’t the balls fall out the far end?', 'fall out the far end'],
    [51.0,57.6, '秘密就在回珠立交桥：钢珠滚到头立刻爬进弯管，循环送回起点', '循环送回起点', 'The return tube scoops balls up and loops them back endlessly', 'loops them back'],

    // 第 3 层 (58 - 84s): 单螺母背隙死区 vs 双螺母预压彻底归零
    [58.4,63.8, '单颗螺母哪怕加工再准，滚珠与滚道间仍会留有微米间隙', '微米间隙', 'Even a precision single nut leaves tiny axial ball clearance', 'axial ball clearance'],
    [64.0,69.6, '电机一换向，丝杠先空转 0.05 mm 才顶到钢珠——这就是背隙', '这就是背隙', 'On reversal, the shaft idles 0.05 mm—classic backlash error', 'backlash error'],
    [70.0,76.8, '高精机床的终极解法：用双螺母，中间塞一片研磨「预压垫片」', '双螺母 + 预压垫片', 'The fix: twin nuts wedged apart by a ground preload spacer', 'preload spacer'],
    [77.0,83.6, '左右两颗螺母反向咬死滚珠双侧，换向旷量瞬间彻底归零', '旷量彻底归零', 'Both flanks lock simultaneously—zeroing backlash to 0.000 mm', '0.000 mm'],

    // 第 4 层 (84 - 110s): 轧制 C7 vs 研磨 C3 选型 + 四大硬核优势（含不自锁警告！）
    [84.4,90.4, '同样叫滚珠丝杠，便宜的轧制 C7 与昂贵的研磨 C3 差在哪？', '轧制 C7 vs 研磨 C3', 'How do cheap Rolled C7 and pricey Ground C3 screws differ?', 'Rolled C7 and pricey Ground C3'],
    [90.6,96.8, '冷轧 C7 适合搬运自动化；精密研磨 C3 专攻微米级光刻与机床', '精密研磨 C3', 'Rolled C7 fits automation; Ground C3 powers micron CNCs', 'Ground C3'],
    [97.4,103.6, '滚珠丝杠凭四大优势称霸工业界，但有一个特性千万要小心', '称霸工业界', 'Four superpowers make ball screws king—with one huge catch:', 'one huge catch'],
    [103.8,109.6, '效率 92%、零背隙、长寿命、高响应——但因为太顺滑，绝不自锁！', '绝不自锁！', '92% efficient, zero backlash, long life—zero self-locking!', 'zero self-locking!'],

    // 第 5 层 (110 - 128s): 两大现场致命坑（细长轴临界转速甩动 + 粉尘断油拉伤）
    [110.4,115.6, '现场第一坑：细长丝杠转太快触发临界转速，整根轴像跳绳一样剧烈甩动', '临界转速甩动', 'Trap #1 Critical Speed: long fast shafts whip like jump ropes', 'Critical Speed'],
    [115.8,119.6, '正解是采用一端固定、一端支撑（BK/BF）轴承布置并限制转速', 'BK/BF 轴承布置', 'Fix: lock fixed-supported bearings (BK/BF) and cap RPM', 'fixed-supported bearings'],
    [119.8,127.6, '第二坑：金属切屑钻进螺母或忘记打油脂，硬渣立刻压碎滚珠报废全轴', '压碎滚珠报废', 'Trap #2 Grit & Dry Run: chips crush balls unless wiped & greased', 'wiped & greased'],

    // 第 6 层 (128 - 143s): 三大直线传动选型对照表 + 工程师避坑三红线
    [128.4,135.8, '要大力重载高精度选滚珠丝杠，要自锁省钱选梯形，要极速选直线电机', '重载高精选滚珠', 'High load+precision: Ball · Self-lock: Lead · Max speed: Linear', 'High load+precision'],
    [136.2,142.6, '设计师三红线：竖直轴必配刹车、长轴算临界转速、固定端锁角接触轴承', '竖直轴必配刹车', 'Three red lines: brake Z-axes, check whip RPM, lock fixed end', 'brake Z-axes'],

    // 第 7 层 (143 - 156s): 6 行实战速查表 — 截图留着
    [143.4,149.4, '把这六条滚珠丝杠结构与设计硬核准则装进口袋', '六条滚珠丝杠准则', 'Keep these six Ball Screw engineering rules in your pocket', 'six Ball Screw'],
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
      meta: { episode: 'ep24_ball_screw', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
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
          fr.sfx(2.8, 'lead_scrape', { dur: 2.8 });
          fr.sfx(6.4, 'hinge_slide', {});
          fr.sfx(7.2, 'ball_roll', { dur: 3.8 });
          fr.sfx(11.2, 'confirm_chime', {});
          fr.sfx(12.25, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              // 前半拍：纯反例居中 — 梯形丝杠 + 青铜螺母滑摩发热与换向旷量！
              useThree = true;
              const yaw = lerp(-0.34, 0.24, t / 6.2);
              setOrtho(4.4, [18 * Math.sin(yaw), 8.2, 18 * Math.cos(yaw)], [0.0, 0.1, 0.0]);
              PARTS.trap_lead_screw.visible = true;
              PARTS.trap_lead_screw.rotation.set(t * 5.2, 0, 0);
              PARTS.trap_bronze_nut.visible = true;
              const jitter = (t >= 3.2) ? Math.sin(t * 24.0) * 0.18 : 0.0;
              PARTS.trap_bronze_nut.position.set(lerp(-1.2, 0.8, seg(t, 0.4, 3.2)) + jitter, 0, 0);
            } else if (t < 12.2) {
              // 后半拍：反例隐藏，滚珠丝杠剖切总成居中丝滑进给！
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const yaw = lerp(-0.36, 0.30, E.io3(p));
              setOrtho(4.7, [18 * Math.sin(yaw), 8.6, 18 * Math.cos(yaw)], [0.0, 0.25, 0.0]);
              const dx = lerp(-1.5, 1.5, E.io3(seg(t, 6.6, 11.6)));
              PARTS.bs_shaft_master.visible = true;
              PARTS.bs_shaft_master.rotation.set(t * 7.5, 0, 0);
              for (const k of ['bs_nut_flange_cut', 'bs_steel_balls', 'bs_return_tube', 'bs_wiper_seal']) {
                PARTS[k].visible = true;
                PARTS[k].position.set(dx, 0, 0);
              }
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(2.6 * FPS), Math.round(6.0 * FPS));
            const [nx, ny] = projCQ(0.8, 0.0, 0.9);
            if (pBad.a > 0.01) {
              fr.circle(nx, ny, 126 * pBad.s, { color: '#FF5A48', w: 4.2, a: pBad.a, glow: 14 });
              drawBareLeader(fr, nx + 75, ny + 40, 1340, 775, '换向空转死区 0.15 mm！', '0.15 mm Backlash Dead Zone!', pBad, { align: 'l', color: '#FF8A78', size: isEN() ? 32 : 35 });
              drawFormulaPill(fr, W * 0.5, 164, '普通梯形丝杠：面接触干磨 (效率 30%) + 换向旷量！', 'Lead Screw: 30% Sliding Efficiency + Backlash!', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(7.2 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 164, '滚珠丝杠：镜面钢珠滚动 (效率 92%+) · 重复定位 ±2 μm', 'Ball Screw: Rolling Chrome Balls (92%+) · ±2 μm Accuracy', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('滚珠丝杠零间隙传动', 'BALL SCREW PRECISION'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 104 : 132, track: isEN() ? 6 : 12, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 350, 548, W * 0.5 + 350, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('哥特式尖拱滚动 · 循环回珠立交桥 · 双螺母预压消隙', 'Gothic-Arch Rolling · Recirculating Return Tube · Double-Nut Preload'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 33 : 39, track: 2, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 剖切拆解滚珠丝杠五大构造 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'witness_tick', { pan: -0.4 });
          fr.sfx(17.0, 'witness_tick', { pan: 0.4 });
          fr.sfx(18.0, 'witness_tick', { pan: -0.4 });
          fr.sfx(19.0, 'witness_tick', { pan: 0.4 });
          fr.sfx(20.0, 'witness_tick', { pan: 0.0 });
          fr.sfx(24.6, 'ball_roll', { dur: 4.5 });
          fr.sfx(29.6, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '滚珠丝杠五大核心构造', '5 Core Parts Inside', '', '', sk);

          const travel = (t >= 24.4) ? lerp(0.0, 1.45, Math.sin(seg(t, 24.4, 33.8) * Math.PI)) : 0.0;
          const yaw = lerp(0.46, 0.22, seg(t, 15.0, 34.0));

          if (need3D) {
            useThree = true;
            setOrtho(5.1, [19 * Math.sin(yaw), 9.4, 19 * Math.cos(yaw)], [0.0, 0.25, 0.0]);
            PARTS.bs_shaft_master.visible = true;
            PARTS.bs_shaft_master.rotation.set(t * 4.2, 0, 0);
            for (const k of ['bs_nut_flange_cut', 'bs_steel_balls', 'bs_return_tube', 'bs_wiper_seal']) {
              PARTS[k].visible = true;
              PARTS[k].position.set(travel, 0, 0);
            }
          }

          if (t < 24.4) {
            const p1 = snappyWindow(f, Math.round(16.0 * FPS), Math.round(24.1 * FPS));
            const p2 = snappyWindow(f, Math.round(17.0 * FPS), Math.round(24.1 * FPS));
            const p3 = snappyWindow(f, Math.round(18.0 * FPS), Math.round(24.1 * FPS));
            const p4 = snappyWindow(f, Math.round(19.0 * FPS), Math.round(24.1 * FPS));
            const p5 = snappyWindow(f, Math.round(20.0 * FPS), Math.round(24.1 * FPS));

            const [tx, ty] = projCQ(0.0, 0.0, 2.38);
            const [fx, fy] = projCQ(-1.6, 0.0, 2.15);
            const [bx, by] = projCQ(0.2, -1.08, 0.2);
            const [wx, wy] = projCQ(2.0, -0.5, 1.35);
            const [sx, sy] = projCQ(-4.1, 0.0, -0.8);

            drawBareLeader(fr, fx, fy, 420, 170, '法兰盘滚珠螺母 (135° 剖切)', 'Flanged Ball Nut (Cutaway)', p1, { align: 'r', color: '#C8D6E6' });
            drawBareLeader(fr, tx, ty, 1460, 185, '外循环回珠插管 (Return Tube)', 'External Ball Return Tube', p2, { align: 'l', color: '#FFA874' });
            drawBareLeader(fr, bx, by, 1320, 805, 'HRC 62 高碳铬钢滚珠 (SUJ2)', 'HRC 62 Chrome Steel Balls', p3, { align: 'l', color: '#FFFFFF' });
            drawBareLeader(fr, wx, wy, 1495, 395, '双唇防尘刮屑片 (Wiper Seal)', 'Double-Lip Dust Wiper Seal', p4, { align: 'l', color: '#8EF0FF' });
            drawBareLeader(fr, sx, sy, 430, 745, '精密研磨圆弧丝杠轴', 'Precision Ground Screw Shaft', p5, { align: 'r', color: '#FFD479' });
          } else {
            const pRun = snappyWindow(f, Math.round(24.8 * FPS), Math.round(33.5 * FPS));
            const [ax, ay] = projCQ(travel, 0.0, 2.85);
            drawForceArrow(fr, ax - 90, ay - 35, ax + 110, ay - 35, '#8CF0C4', pRun.a, 5.0);
            drawFormulaPill(fr, W * 0.5, 168, '旋转运动 → 微米级丝滑直线进给 · 几乎零摩擦损耗', 'Motor Rotation → Frictionless Micron Linear Feed', pRun, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 哥特式尖拱滚动 + 无限循环回珠立交桥 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'caliper_ping', { pitch: 'E6' });
          fr.sfx(40.2, 'step_chime', { idx: 2 });
          fr.sfx(45.2, 'hinge_slide', {});
          fr.sfx(46.2, 'ball_roll', { dur: 6.0 });
          fr.sfx(54.2, 'confirm_chime', {});
          if (collecting) return;

          const isGothic = (t < 45.0);
          drawLayerHUD(
            fr, 2,
            isGothic ? '哥特式尖拱滚道 (45° 接触)' : '外循环回珠立交桥原理',
            isGothic ? 'Gothic-Arch 45° Contact' : 'Endless Recirculation Loop',
            isGothic ? '180° 微观剖面' : '闭环钢珠回流',
            isGothic ? '180° Macro Cutaway' : 'Closed-Loop Ball Flow',
            sk
          );

          if (isGothic) {
            if (need3D) {
              useThree = true;
              setOrtho(4.45, [0.0, 1.72, 22.0], [0.0, 1.72, 0.0]);
              PARTS.ortho_gothic_shaft.visible = true;
              PARTS.ortho_gothic_nut.visible = true;
              PARTS.ortho_ball_single.visible = true;
              // 3 颗钢珠稳稳居中卡在 3 个哥特式滚道槽内（禁止绕原点公转飞出槽外！）
              PARTS.ortho_ball_single.position.set(0, 0, 0);
              PARTS.ortho_ball_single.rotation.set(0, 0, 0);
            }

            const [cx, cy] = projCQ(0.0, 0.0, 1.725);
            const [sx, sy] = projCQ(-3.4, 0.0, 0.55);
            const [nx, ny] = projCQ(3.4, 0.0, 2.85);
            const p1 = snappyWindow(f, Math.round(35.0 * FPS), Math.round(44.6 * FPS));

            // 画出清晰的 45° 双点/四点接触法向力矢 + 中心钢珠自转指示弧！
            fr.g({ a: p1.a }, () => {
              fr.circle(cx, cy, 88, { color: '#FFD479', w: 3.4, glow: 10 });
              drawForceArrow(fr, cx - 56, cy + 56, cx + 56, cy - 56, '#8CF0C4', p1.a, 4.4);
              drawForceArrow(fr, cx + 56, cy + 56, cx - 56, cy - 56, '#8EF0FF', p1.a * 0.72, 3.6);
              // 中心圆弧旋转动效标点
              const spinA = t * 4.0;
              fr.circle(cx + Math.cos(spinA) * 88, cy + Math.sin(spinA) * 88, 6.5, { fill: '#FFFFFF', glow: 8 });
              // 全部标在暗色背景上下方！绝不遮挡亮灰钢块！
              drawBareLeader(fr, nx, ny, 1400, 232, '螺母哥特式圆弧滚道', 'Nut Gothic-Arch Groove', p1, { align: 'l', color: '#D6E2F0', size: isEN() ? 32 : 35 });
              drawBareLeader(fr, sx, sy, 540, 818, '丝杠轴滚道（45° 点接触）', 'Shaft Raceway (45° Contact)', p1, { align: 'r', color: '#FFD479', size: isEN() ? 32 : 35 });
            });

            if (t >= 39.6) {
              const pF = snappyWindow(f, Math.round(39.8 * FPS), Math.round(44.7 * FPS));
              drawFormulaPill(fr, W * 0.5, 166, '滑动摩擦 0.15 → 滚动摩擦 0.003（阻力暴跌 50 倍！）', 'Sliding μ=0.15 → Rolling μ=0.003 (50× Less Friction!)', pF, { color: '#8CF0C4', fill: '#0F221A' });
            }
          } else {
            // Part B (45.0 - 58.0s): 循环回珠立交桥可视化！
            if (need3D) {
              useThree = true;
              setOrtho(4.65, [0.0, 6.2, 18.0], [0.0, 0.45, 0.0]);
              PARTS.bs_shaft_master.visible = true;
              PARTS.bs_shaft_master.rotation.set(t * 6.0, 0, 0);
              PARTS.bs_nut_flange_cut.visible = true;
              PARTS.bs_steel_balls.visible = true;
              PARTS.bs_return_tube.visible = true;
            }

            // 沿着回珠管外部画一串高速循环流动的发光钢珠循环轨迹！
            const [pL_x, pL_y] = projCQ(-1.10, 0.0, 2.34);
            const [pR_x, pR_y] = projCQ(1.10, 0.0, 2.34);
            const [bL_x, bL_y] = projCQ(-1.10, -1.08, 0.0);
            const [bR_x, bR_y] = projCQ(1.10, -1.08, 0.0);

            const pLoop = snappyWindow(f, Math.round(45.8 * FPS), Math.round(57.6 * FPS));
            fr.g({ a: pLoop.a }, () => {
              // 顶部弯管回流方向箭头（左返）+ 底部工作段推力方向（右进）
              drawForceArrow(fr, pR_x + 15, pR_y - 46, pL_x - 15, pL_y - 46, '#FFA874', pLoop.a, 5.0);
              drawForceArrow(fr, bL_x - 15, bL_y + 92, bR_x + 15, bR_y + 92, '#8CF0C4', pLoop.a, 5.0);

              // 12 颗发光循环钢珠沿着闭环赛道永动滑行！
              for (let i = 0; i < 12; i++) {
                const ph = (t * 0.45 + i / 12.0) % 1.0;
                let gx, gy, col;
                if (ph < 0.40) {
                  const u = ph / 0.40;
                  gx = lerp(bL_x, bR_x, u); gy = bL_y + 28; col = '#8CF0C4';
                } else if (ph < 0.50) {
                  const u = (ph - 0.40) / 0.10;
                  gx = bR_x; gy = lerp(bR_y + 28, pR_y, u); col = '#FFD479';
                } else if (ph < 0.90) {
                  const u = (ph - 0.50) / 0.40;
                  gx = lerp(pR_x, pL_x, u); gy = pR_y; col = '#FFA874';
                } else {
                  const u = (ph - 0.90) / 0.10;
                  gx = pL_x; gy = lerp(pL_y, bL_y + 28, u); col = '#FFD479';
                }
                fr.glow(gx, gy, 24, col, 0.55);
                fr.circle(gx, gy, 8.5, { fill: '#FFFFFF', color: col, w: 2.2 });
              }

              drawFormulaPill(fr, W * 0.5, 166, '循环回珠立交桥：钢珠滚到头爬进弯管，无限送回起点！', 'Return Tube Highway: Scoops Balls Back to Start Endlessly!', pLoop, { color: '#FFD479', fill: '#1F170F' });
              drawBareLeader(fr, pR_x, pR_y, 1465, 315, '回珠弯管回送通道', 'Return Tube Loop-Back', pLoop, { align: 'l', color: '#FFA874', size: isEN() ? 32 : 35 });
              drawBareLeader(fr, bR_x, bR_y + 28, 1465, 760, '工作承载滚道段', 'Load-Bearing Raceway', pLoop, { align: 'l', color: '#8CF0C4', size: isEN() ? 32 : 35 });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 单螺母背隙 vs 双螺母预压彻底归零 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(60.0, 'warn_impact', {});
          fr.sfx(64.4, 'lead_scrape', { dur: 2.2 });
          fr.sfx(70.4, 'hinge_slide', {});
          fr.sfx(76.4, 'preload_lock', {});
          fr.sfx(79.6, 'confirm_chime', {});
          if (collecting) return;

          const isSingle = (t < 70.0);
          drawLayerHUD(
            fr, 3,
            isSingle ? '单螺母换向背隙陷阱' : '双螺母定压预紧消隙',
            isSingle ? 'Single-Nut Backlash Trap' : 'Double-Nut Preload Fix',
            isSingle ? '换向死区剖析' : '旷量彻底归零',
            isSingle ? 'Reversal Clearance' : 'Zero-Backlash Lock',
            sk
          );

          if (isSingle) {
            // 180° 微观滚道剖面演示：电机换向时滚珠左右晃出 0.05 mm 死区间隙！
            const sway = Math.sin(seg(t, 58.6, 69.6) * Math.PI * 5.0) * 0.24;
            if (need3D) {
              useThree = true;
              setOrtho(4.45, [0.0, 1.72, 22.0], [0.0, 1.72, 0.0]);
              PARTS.ortho_gothic_shaft.visible = true;
              PARTS.ortho_gothic_nut.visible = true;
              PARTS.ortho_gothic_nut.position.set(sway, 0, 0);
              PARTS.ortho_ball_single.visible = true;
              PARTS.ortho_ball_single.position.set(sway * 0.45, 0, 0);
            }

            const pErr = snappyWindow(f, Math.round(62.2 * FPS), Math.round(69.6 * FPS));
            const [bx, by] = projCQ(sway * 0.45, 0.0, 1.725);
            fr.g({ a: pErr.a }, () => {
              fr.circle(bx, by, 98 * pErr.s, { color: '#FF5440', w: 4.4, glow: 14 });
              drawForceArrow(fr, bx - 130, by - 140, bx - 40, by - 140, '#FF7058', pErr.a, 4.6);
              drawForceArrow(fr, bx + 130, by - 140, bx + 40, by - 140, '#FF7058', pErr.a, 4.6);
              drawBareLeader(fr, bx + 75, by + 35, 1340, 818, '换向空转死区 0.05 mm（背隙）', '0.05 mm Reversal Play (Backlash)', pErr, { align: 'l', color: '#FF8470', size: isEN() ? 31 : 35 });
              drawFormulaPill(fr, W * 0.5, 166, '单螺母未预压：一换向就空转 0.05 mm，CNC 铣圆变椭圆！', 'Unpreloaded Single Nut: 0.05 mm Play Ruins Roundness!', pErr, { color: '#FF7E6B', fill: '#261210' });
            });
          } else {
            // 双螺母 + 中间精密研磨金色预压垫片合拢锁紧！
            const clampP = E.io3(seg(t, 71.0, 76.2));
            const spread = lerp(0.55, 0.0, clampP);
            if (need3D) {
              useThree = true;
              setOrtho(4.85, [0.0, 7.6, 18.5], [0.0, 0.25, 0.0]);
              PARTS.dn_shaft_center.visible = true;
              PARTS.dn_shaft_center.rotation.set(t * 3.8, 0, 0);
              PARTS.dn_nut_left.visible = true;
              PARTS.dn_nut_left.position.set(-spread, 0, 0);
              PARTS.dn_preload_spacer.visible = true;
              PARTS.dn_nut_right.visible = true;
              PARTS.dn_nut_right.position.set(spread, 0, 0);
            }

            const pPre = snappyWindow(f, Math.round(71.0 * FPS), Math.round(83.6 * FPS));
            const [lX, lY] = projCQ(-1.7 - spread, 0.0, 1.85);
            const [sX, sY] = projCQ(0.0, 0.0, 1.95);
            const [rX, rY] = projCQ(1.7 + spread, 0.0, 1.85);

            fr.g({ a: pPre.a }, () => {
              // 双向顶紧预压力箭头（垫片把左右两颗螺母向外顶紧！）
              if (t >= 75.8) {
                const aLock = fade(t, 75.8, 83.6, 0.25, 0.25);
                drawForceArrow(fr, sX - 35, sY + 155, lX - 55, sY + 155, '#FFD479', aLock, 5.2);
                drawForceArrow(fr, sX + 35, sY + 155, rX + 55, sY + 155, '#FFD479', aLock, 5.2);
                drawFormulaPill(fr, W * 0.5, 816, '双向预压咬死滚珠两侧 → 换向旷量 = 0.000 mm！', 'Opposing Flanks Locked Tight → Backlash = 0.000 mm!', { a: aLock, s: 1.0 }, { color: '#8CF0C4', fill: '#0F221A', size: isEN() ? 33 : 37, h: 66 });
              }
              drawBareLeader(fr, lX, lY, 450, 286, '左螺母（顶死左侧滚道）', 'Left Nut (Locks Left Flank)', pPre, { align: 'r', color: '#D6E2F0', size: isEN() ? 31 : 35 });
              drawBareLeader(fr, sX, sY, 960, 286, '精密研磨预压垫片 (Spacer)', 'Ground Preload Spacer', pPre, { align: 'c', color: '#FFD479', size: isEN() ? 32 : 36 });
              drawBareLeader(fr, rX, rY, 1470, 286, '右螺母（顶死右侧滚道）', 'Right Nut (Locks Right Flank)', pPre, { align: 'l', color: '#8CF0C4', size: isEN() ? 31 : 35 });
              drawFormulaPill(fr, W * 0.5, 166, '双螺母定压预紧：一片微米垫片彻底消灭换向背隙', 'Double-Nut Preload: One Micron Shim Eliminates Backlash', pPre, { color: '#FFD479', fill: '#1F170F' });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 轧制 C7 vs 研磨 C3 + 四大优势（含不自锁警告） ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'warn_impact', { pan: 0.4 });
          if (collecting) return;

          const isGrade = (t < 97.2);
          drawLayerHUD(
            fr, 4,
            isGrade ? '轧制 C7 vs 研磨 C3 精度' : '四大优势与不自锁警告',
            isGrade ? 'Rolled C7 vs. Ground C3' : '4 Strengths & Key Catch',
            '', '', sk
          );

          if (isGrade) {
            const spin = t * 1.1;
            if (need3D) {
              useThree = true;
              // 略拉远且上提样品，底边停在 y≈650 以上，下方双行参数全在干净暗色背景区！
              setOrtho(5.25, [0.0, 6.2, 16.5], [0.0, 1.35, 0.0]);
              PARTS.cmp_rolled_c7.visible = true;
              PARTS.cmp_rolled_c7.position.set(-3.6, 0, 0.65);
              PARTS.cmp_rolled_c7.scale.set(0.84, 0.84, 0.84);
              PARTS.cmp_rolled_c7.rotation.set(0.18, 0, spin);

              PARTS.cmp_ground_c3.visible = true;
              PARTS.cmp_ground_c3.position.set(3.6, 0, 0.65);
              PARTS.cmp_ground_c3.scale.set(0.84, 0.84, 0.84);
              PARTS.cmp_ground_c3.rotation.set(0.18, 0, -spin);
            }

            const [lx] = projCQ(-3.6, 0, 1.9);
            const [rx] = projCQ(3.6, 0, 1.9);
            const pL = snappyPop(f, Math.round(84.8 * FPS));
            const pR = snappyPop(f, Math.round(88.2 * FPS));

            fr.g({ a: pL.a }, () => {
              fr.text(L('冷轧级 C7 (Rolled)', 'Rolled Grade C7'), lx, 188, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#FFA874', shadow: 0.88 });
              fr.text(L('导程误差 ±50 μm / 300 mm · 成本低 70%', '±50 μm / 300 mm · 70% Lower Cost'), lx, 742, { font: 'sansm', size: isEN() ? 31 : 35, color: '#F2E6D4', shadow: 0.88 });
              fr.text(L('适合：3D 打印机 · 搬运模组 · 自动化', 'Best: 3D Printers & Automation Stages'), lx, 792, { font: 'sansm', size: isEN() ? 30 : 34, color: '#FFD479', shadow: 0.88 });
            });

            fr.g({ a: pR.a }, () => {
              fr.text(L('精密研磨级 C3 (Ground)', 'Precision Ground C3'), rx, 188, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: '#8CF0C4', shadow: 0.88 });
              fr.text(L('导程误差 ±8 μm / 300 mm · 镜面滚道', '±8 μm / 300 mm · Mirror Raceway'), rx, 742, { font: 'sansm', size: isEN() ? 31 : 35, color: '#F2E6D4', shadow: 0.88 });
              fr.text(L('适合：五轴加工中心 · 光刻晶圆台', 'Best: 5-Axis CNC & Wafer Litho Stages'), rx, 792, { font: 'sansm', size: isEN() ? 30 : 34, color: '#8CF0C4', shadow: 0.88 });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '92%+ 超高传动效率', enT: '92%+ Efficiency', cnD: '滚动摩擦替代滑动，电机功率省掉三分之二', enD: 'Rolling replaces sliding—cuts motor power by 2/3', cnS: '几乎不发热 · 高速连续满载运行', enS: 'Cool running · Continuous high speed', col: '#FFD479', warn: false },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '微米级零背隙精度', enT: 'Micron Zero Backlash', cnD: '双螺母预压把换向间隙压死到 0.000 mm', enD: 'Double-nut preload locks backlash to 0.000 mm', cnS: '重复定位精度轻松做到 ±2 μm', enS: 'Repeatable positioning within ±2 μm', col: '#8CF0C4', warn: false },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '超长寿命低磨损', enT: 'Ultra-Long Life', cnD: 'HRC 62 淬硬接触面极少磨耗，长年不松动', enD: 'HRC 62 hardened steel shows negligible wear', cnS: '比梯形丝杠耐用 10 倍以上', enS: 'Outlasts bronze lead screws by 10×', col: '#9EE6F8', warn: false },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '致命警示：绝不自锁！', enT: 'Warning: No Self-Lock!', cnD: '因为太顺滑，断电后竖直重物会直接自由落体', enD: 'So smooth that vertical loads drop on power loss!', cnS: '竖直 Z 轴必须配伺服失电刹车！', enS: 'Vertical Z-axes MUST add fail-safe brake!', col: '#FF8470', warn: true },
            ];
            advs.forEach((a) => {
              const pop = snappyPop(f, Math.round(a.trig * FPS));
              const cw = 800, ch = 280;
              fr.g({ at: [a.cx, a.cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, fill: a.warn ? '#261310' : '#1B150E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 22, color: a.col, w: 2.4 });
                fr.text(a.tag, -cw * 0.5 + 48, -74, { font: 'mono', size: 46, align: 'l', color: a.col });
                fr.text(L(a.cnT, a.enT), -cw * 0.5 + 132, -74, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 45, align: 'l', color: '#FFF6E4' });
                fr.line(-cw * 0.44, -22, cw * 0.44, -22, { color: '#786240', w: 1.5, a: 0.65 });
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 31 : 35, align: 'l', color: '#E8DEC8' });
                if (a.warn) drawCross(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                else drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 31 : 35, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 两大现场致命坑（临界转速甩动 + 粉尘断油） ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'whip_buzz', { dur: 3.4 });
          fr.sfx(115.6, 'confirm_chime', {});
          fr.sfx(119.8, 'hinge_slide', {});
          fr.sfx(121.0, 'warn_impact', {});
          if (collecting) return;

          const isWhip = (t < 119.6);
          drawLayerHUD(
            fr, 5,
            isWhip ? '现场坑 #1：临界转速甩绳共振' : '现场坑 #2：切屑入尘与断油拉伤',
            isWhip ? 'Trap #1: Critical Speed Whip' : 'Trap #2: Grit & Dry Run',
            '结构失效剖析',
            'Failure Diagnostics',
            sk
          );

          if (isWhip) {
            const isFixed = (t >= 115.4);
            const amp = isFixed ? 0.02 : (0.55 * Math.sin(t * 26.0));
            if (need3D) {
              useThree = true;
              setOrtho(4.65, [0.0, 0.0, 18.5], [0.0, 0.0, 0.0]);
              PARTS.dn_shaft_center.visible = true;
              PARTS.dn_shaft_center.rotation.set(t * 14.0, amp * 0.14, 0);
              PARTS.dn_shaft_center.position.set(0, 0, amp * 0.42);
            }

            const [lEndX, lEndY] = projCQ(-5.6, 0.0, 0.0);
            const [rEndX, rEndY] = projCQ(5.6, 0.0, 0.0);
            const pW = snappyWindow(f, Math.round(110.6 * FPS), Math.round(119.4 * FPS));

            fr.g({ a: pW.a }, () => {
              // 绘制两端轴承座符号 (左固定 BK / 右支撑 BF)
              fr.rect(lEndX - 36, lEndY - 78, 72, 156, { r: 10, fill: '#1C222B', color: isFixed ? '#8CF0C4' : '#FF7058', w: 3.2 });
              fr.text(L('固定 BK', 'Fixed BK'), lEndX, lEndY + 112, { font: 'mono', size: 28, color: isFixed ? '#8CF0C4' : '#FF8470' });
              fr.rect(rEndX - 36, rEndY - 78, 72, 156, { r: 10, fill: '#1C222B', color: isFixed ? '#8CF0C4' : '#FF7058', w: 3.2 });
              fr.text(L('支撑 BF', 'Supp. BF'), rEndX, rEndY + 112, { font: 'mono', size: 28, color: isFixed ? '#8CF0C4' : '#FF8470' });

              if (!isFixed) {
                // 画出剧烈甩动的正弦共振包络虚线！
                const x = fr.x;
                x.save();
                x.strokeStyle = 'rgba(255, 100, 82, 0.85)'; x.lineWidth = 4.0; x.setLineDash([12, 8]);
                for (const sgn of [-1, 1]) {
                  x.beginPath();
                  for (let k = 0; k <= 40; k++) {
                    const u = k / 40.0;
                    const px = lerp(lEndX + 36, rEndX - 36, u);
                    const py = lEndY + sgn * Math.sin(u * Math.PI) * 145;
                    if (k === 0) x.moveTo(px, py); else x.lineTo(px, py);
                  }
                  x.stroke();
                }
                x.restore();
                drawFormulaPill(fr, W * 0.5, 166, '转速逼近一阶临界转速 → 细长轴剧烈“甩绳共振”打断轴承！', 'Near Critical RPM → Long Shaft Whips Violently & Snaps!', pW, { color: '#FF7E6B', fill: '#261210' });
              } else {
                drawFormulaPill(fr, W * 0.5, 166, '正解：一端固定 + 一端支撑 (BK/BF) 且转速 ≤ 80% 临界值！', 'Fix: Fixed-Supported (BK/BF) + Cap Speed ≤ 80% Critical RPM!', pW, { color: '#8CF0C4', fill: '#0F221A' });
              }
            });
          } else {
            // Part B (119.6 - 128.0s): 金属切屑钻进滚道压碎钢珠 vs 防尘刮屑片 + 定期油脂！
            if (need3D) {
              useThree = true;
              setOrtho(4.45, [0.0, 1.72, 22.0], [0.0, 1.72, 0.0]);
              PARTS.ortho_gothic_shaft.visible = true;
              PARTS.ortho_gothic_nut.visible = true;
              PARTS.ortho_ball_single.visible = true;
              PARTS.ortho_ball_single.position.set(0, 0, 0);
              PARTS.ortho_ball_single.rotation.set(0, 0, 0);
            }
            const pG = snappyWindow(f, Math.round(120.0 * FPS), Math.round(127.6 * FPS));
            const [bx, by] = projCQ(0.0, 0.0, 1.725);
            fr.g({ a: pG.a }, () => {
              // 在滚道接触点标出硬质铁屑颗粒与压痕红圈
              fr.circle(bx - 52, by + 48, 12, { fill: '#FF5440', glow: 10 });
              fr.circle(bx + 54, by - 46, 10, { fill: '#FF5440', glow: 10 });
              fr.circle(bx, by, 108 * pG.s, { color: '#FF5440', w: 4.2, glow: 14 });
              drawBareLeader(fr, bx + 78, by + 42, 1340, 818, '硬铁屑卡入滚道 → 瞬间压碎钢珠剥落', 'Metal Chips Crush Balls & Spall Groove', pG, { align: 'l', color: '#FF8470', size: isEN() ? 31 : 35 });
              drawFormulaPill(fr, W * 0.5, 166, '保命铁律：两端双唇防尘刮屑片 + 定期打锂基润滑脂！', 'Survival Rule: Double-Lip Wipers + Scheduled Lithium Grease!', pG, { color: '#FFD479', fill: '#1F170F' });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三大直线传动选型表 + 设计师三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '直线传动选型对比' : '设计师避坑三红线', isTbl ? 'Linear Drive Trade-Offs' : 'Design Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Ball Screw', 'Lead Screw', 'Linear Motor']
              : ['对比维度', '滚珠丝杠', '梯形滑动丝杠', '直驱直线电机'];
            const rows = isEN() ? [
              ['Efficiency',  '90–95% (Rolling)',     '25–45% (Sliding)',   'Direct Mag-Force'],
              ['Precision',   '±0.002 mm (Zero Play)','±0.15 mm Backlash',  '±0.0005 mm (Sub-μm)'],
              ['Self-Lock?',  'NO (Needs Z-Brake!)',  'YES (Natural Lock)', 'NO (Needs Brake)'],
              ['Best Use',    'CNC / Robots / Heavy', 'Low-Cost / Manual',  'Ultra-Fast / High-G'],
            ] : [
              ['传动效率', '90%–95%（滚动极省电）', '25%–45%（滑动发热）', '电磁直驱无机械损失'],
              ['定位精度', '±0.002 mm（预压零隙）', '±0.15 mm（易磨旷）',  '±0.0005 mm（纳米级）'],
              ['是否自锁', '不自锁！（竖轴配刹车）', '可自锁（断电不坠）',  '不自锁（需外置刹车）'],
              ['最佳场景', 'CNC 机床 / 重载高精',   '千斤顶 / 低速省钱',   '超高速贴片 / 半导体'],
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
                  font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 41,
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
                      size: isEN() ? 31 : 35,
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
                cnT: '竖直 Z 轴必配失电刹车', enT: 'Brake Vertical Z-Axes',
                cnB: '不带刹车断电直接砸毁模具', enB: 'No brake = crash on power loss',
                cnG: '选带抱闸伺服电机 100% 防坠', enG: 'Fail-safe servo brake locks load',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '长轴必算临界转速', enT: 'Check Critical Speed',
                cnB: '细长轴盲目飙高转甩断丝杠', enB: 'Over-speeding whips long shafts',
                cnG: '加大轴径或升导程降转速 ≤ 80%', enG: 'Bigger lead keeps RPM ≤ 80% Nc',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '固定端锁背对背轴承', enT: 'Lock Fixed Bearing End',
                cnB: '用普通深沟球轴承轴向狂窜动', enB: 'Deep-groove bearings let shaft drift',
                cnG: '固定端上配对角接触轴承锁死', enG: 'Use paired angular-contact bearings',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A140E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#D4A85C', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 39, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#222630', color: '#685B48', w: 1.6 });
                if (i === 0) {
                  // Z 轴竖直刹车示意
                  fr.rect(-18, -125, 36, 105, { r: 4, fill: '#94A6BC' });
                  fr.rect(-95, -95, 190, 44, { r: 8, fill: '#143026', color: '#7CE6B8', w: 3.0 });
                  fr.text(L('失电抱闸', 'Z-BRAKE'), 0, -73, { font: isEN() ? 'mono' : 'sansm', size: 25, color: '#8CF0C4' });
                } else if (i === 1) {
                  // RPM <= 0.8 Nc 仪表条
                  fr.rect(-168, -110, 336, 76, { r: 10, fill: '#1B1812', color: '#FFD479', w: 2.6 });
                  fr.text('RPM ≤ 0.8 × Nc', 0, -72, { font: 'mono', size: 30, color: '#FFE094' });
                } else {
                  // 背对背角接触轴承 DB (< >) 符号
                  fr.rect(-155, -112, 310, 80, { r: 10, fill: '#152530', color: '#8EF0FF', w: 2.6 });
                  fr.text('DB  <  ||  >  BK', 0, -72, { font: 'mono', size: 30, color: '#9EF2FF' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 29 : 33, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#786240', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#7CE6B8', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 29 : 33, align: 'l', color: '#9EF5CE' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '滚珠丝杠速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Core Trick',  'Rolling chrome balls slash friction 50× → 92%+ efficiency'],
            ['Return Loop', 'Return tube scoops balls from far end back to start endlessly'],
            ['Zero Play',   'Double-nut + ground preload spacer locks backlash to 0.000 mm'],
            ['Grade Pick',  'Rolled C7 for general automation; Ground C3 for micron CNCs'],
            ['Key Catch',   'Zero self-locking! Vertical Z-axes MUST use fail-safe brakes'],
            ['Field Care',  'Use BK/BF bearings, cap RPM ≤ 80% Nc, wipe & grease regularly'],
          ] : [
            ['提效本质', '哥特式滚道 + 钢珠滚动替代滑摩，摩擦跌 50 倍、效率飙至 92%+'],
            ['循环回珠', '钢珠滚到尽头钻进回珠插管循环送回起点，无限永动不掉落'],
            ['预压消隙', '双螺母中间塞精密研磨预压垫片，换向背隙彻底压成 0.000 mm'],
            ['精度选型', '普通搬运选低成本冷轧 C7；高精 CNC 机床必选精密研磨 C3'],
            ['保命警告', '滚珠丝杠绝不自锁！竖直 Z 轴必须配失电抱闸防坠落砸机'],
            ['保养铁律', '两端配 BK/BF 轴承防临界甩动，装双唇防尘片并定期打锂基脂'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（滚珠丝杠结构与选型实战速查表）', 'Remember This — Ball Screw Engineering Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#7A6440', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#7A6440', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#F2CA78' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 31 : 34, align: 'l', color: '#F8F2E8' });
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
