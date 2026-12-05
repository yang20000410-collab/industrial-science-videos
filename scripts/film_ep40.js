/* ============================================================================
 * EP40 《搅拌摩擦焊 FSW：不熔化金属怎么把火箭箭体和电池托盘“揉”成一体？》
 * EP40 "Friction Stir Welding: Joining Solid Metal Without Melting"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Aerospace-Cobalt & Friction-Amber / Brushed-Aluminum Studio PBR + 15 CadQuery 2.8 B-Rep GLBs
 * 7-Layer Hardcore Solid-State Joining Storytelling (156.00s @ 60 fps = 9,360 frames)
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

  /* ==================== 1. Three.js 1.5x 超采样航空钴蓝琥珀影棚渲染器 ==================== */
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
    new THREE.MeshBasicMaterial({ color: 0x202A38, side: THREE.BackSide })
  ));
  const addSoftbox = (pos, sz, col) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); envSc.add(m);
  };
  addSoftbox([14, 18, 14], [18, 12], 0xFFF3E2);
  addSoftbox([-18, 12, 10], [16, 12], 0xA8DCFF);
  addSoftbox([2, 6, 22], [20, 12], 0xEEF6FF);
  addSoftbox([0, 14, -18], [22, 10], 0xFFE0B4);
  addSoftbox([0, -14, 6], [24, 18], 0x364454);
  threeScene.environment = pmrem.fromScene(envSc, 0.04).texture;

  threeScene.add(new THREE.HemisphereLight(0xF2F8FF, 0x2B384A, 1.45));
  const keyLight = new THREE.DirectionalLight(0xFFF5E6, 2.85);
  keyLight.position.set(12, 18, 14);
  threeScene.add(keyLight);
  const rimLight = new THREE.DirectionalLight(0x88D8FF, 1.60);
  rimLight.position.set(-14, 10, -10);
  threeScene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0xE0EEFF, 1.32);
  fillLight.position.set(-2, 5, 18);
  threeScene.add(fillLight);

  const stirGlowLight = new THREE.PointLight(0xFF9438, 0.0, 12, 1.6);
  threeScene.add(stirGlowLight);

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
    anvilSteel: new THREE.MeshStandardMaterial({ color: 0x485462, metalness: 0.80, roughness: 0.34 }),
    al6061: new THREE.MeshStandardMaterial({ color: 0xCFDCE8, metalness: 0.90, roughness: 0.20 }),
    alPlateB: new THREE.MeshStandardMaterial({ color: 0xBACAD8, metalness: 0.88, roughness: 0.22 }),
    fswToolWC: new THREE.MeshStandardMaterial({ color: 0xE89D48, metalness: 0.92, roughness: 0.18 }),
    clampSteel: new THREE.MeshStandardMaterial({ color: 0x3F88C5, metalness: 0.78, roughness: 0.26 }),
    stirSeam: new THREE.MeshStandardMaterial({ color: 0xFFB064, emissive: 0xC85814, emissiveIntensity: 0.28, metalness: 0.82, roughness: 0.24 }),
    arcBeadHot: new THREE.MeshStandardMaterial({ color: 0xD8765C, metalness: 0.68, roughness: 0.44 }),
    onionGold: new THREE.MeshStandardMaterial({ color: 0x62E8C0, emissive: 0x165E48, emissiveIntensity: 0.24, metalness: 0.72, roughness: 0.22 }),
    trayLid: new THREE.MeshStandardMaterial({ color: 0x90C4E8, metalness: 0.82, roughness: 0.22 }),
    keyholeAl: new THREE.MeshStandardMaterial({ color: 0xC68874, metalness: 0.74, roughness: 0.34 }),
    bobbinCyan: new THREE.MeshStandardMaterial({ color: 0x58D8EE, metalness: 0.84, roughness: 0.20 }),
  };

  const PART_MAT_MAP = {
    steel_backing_anvil: MATS.anvilSteel,
    al_plate_left: MATS.al6061,
    al_plate_right: MATS.alPlateB,
    fsw_stir_nugget_seam: MATS.stirSeam,
    fsw_spindle_tool: MATS.fswToolWC,
    fixture_clamps_pair: MATS.clampSteel,
    arc_weld_cutaway_base: MATS.al6061,
    arc_weld_porous_bead: MATS.arcBeadHot,
    fsw_cutaway_base: MATS.al6061,
    fsw_onion_nugget: MATS.onionGold,
    ev_battery_tray_frame: MATS.al6061,
    ev_cooling_cover_lid: MATS.trayLid,
    keyhole_plate_defect: MATS.keyholeAl,
    retractable_pin_tool: MATS.fswToolWC,
    bobbin_double_shoulder: MATS.bobbinCyan,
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
    stirGlowLight.intensity = 0;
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
          fill: i === idx ? '#FFB868' : (i < idx ? '#56B4D4' : '#3C4B5C'),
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
    [0.3,  3.2, '电弧焊一焊铝合金就冒气孔、热裂纹，焊完还歪得像麻花', '冒气孔热裂纹', 'Arc-welding aluminum creates gas pores, hot cracks, and warping', 'gas pores, hot cracks'],
    [3.3,  6.2, '火箭燃料箱和电车电池托盘改用黑科技：根本不把金属烧化！', '不把金属烧化', 'Rockets and EV battery trays use a weld that NEVER melts the metal!', 'NEVER melts'],
    [6.4,  9.8, '一颗高速旋转的钨钢搅拌针直接扎进铝板，像揉面团一样把两块铝揉成一体', '像揉面团揉成一体', 'A spinning pin plunges in and kneads solid aluminum together like dough!', 'kneads solid aluminum'],
    [9.9, 12.2, '零火花、零焊丝、零气孔，焊缝强度逼近母材的 95%！', '逼近母材 95%', 'Zero sparks, zero filler wire, zero pores—95% of parent metal strength!', '95% of parent'],
    [12.3,15.0, '今天拆透航天与新能源固相神技：搅拌摩擦焊（FSW）', '搅拌摩擦焊', 'Inside Friction Stir Welding: Solid-State Joining Without Melting', 'Friction Stir Welding'],

    // 第 1 层 (15 - 34s): 搅拌摩擦焊五大核心机构拆解
    [15.4,19.6, '把一台搅拌摩擦焊机头剖开，没有焊枪电弧，全靠机械硬揉', '全靠机械硬揉', 'Look inside an FSW setup—zero arcs or gas, pure mechanical forging', 'pure mechanical'],
    [19.8,24.4, '顶上金色搅拌头由“宽大轴肩 + 螺纹搅拌针”构成，以千转高速扎进焊缝', '轴肩 + 搅拌针', 'A spinning Shoulder + Threaded Pin plunges straight down the butt seam', 'Shoulder + Threaded Pin'],
    [24.6,29.2, '轴肩高速摩擦把铝板搓热到 450℃ 软成面团，却远低于 660℃ 熔点！', '软成面团不熔化', 'Friction heats aluminum to 450 °C plastic dough—far below 660 °C melting!', '450 °C plastic dough'],
    [29.4,33.6, '底部刚性钢垫板扛住 20 千牛下压力，夹具死锁铝板任由搅拌针一路揉平', '扛住 20 千牛下压', 'A steel anvil absorbs 20 kN downforce while clamps lock both plates tight', '20 kN downforce'],

    // 第 2 层 (34 - 58s): 电弧熔焊 vs 搅拌摩擦焊微观截面对决
    [34.4,39.4, '切开两条铝板焊缝放大看截面，一眼秒懂火箭为什么放弃电弧焊', '切开截面一眼秒懂', 'Slice open both welds side by side to see why rockets ditched arc welding', 'ditched arc welding'],
    [39.6,44.6, '左边电弧焊把铝烧成液态，冷却剧烈收缩拉出气孔、热裂纹与粗大脆晶', '气孔热裂纹脆晶', 'Left: melted arc weld shrinks into gas pores, hot cracks, and weak grains', 'gas pores, hot cracks'],
    [44.8,50.8, '右边搅拌摩擦焊全程固态锻揉，形成传奇的致密“洋葱环”细晶核区！', '致密洋葱环细晶', 'Right: solid-state FSW forges an ultra-fine Onion-Ring recrystallized nugget!', 'Onion-Ring'],
    [51.0,57.6, '焊缝与板面严丝合缝齐平，无需打磨，航空 2xxx/7xxx 难焊铝轻松拿捏！', '航空难焊铝轻松焊', 'Flush finish, zero grinding, and easily joins un-weldable 7xxx aero alloys!', '7xxx aero alloys'],

    // 第 3 层 (58 - 84s): 新能源汽车电池托盘与液冷板密封实战
    [58.4,64.2, '今天每台高端电动车底盘的铝合金电池托盘，几乎全靠搅拌摩擦焊封口！', '电池托盘封口', 'Almost every modern EV aluminum battery tray is sealed by FSW today!', 'EV aluminum battery'],
    [64.4,70.2, '电池包底部密布防冻液水冷流道，一旦漏进一滴水就会引发热失控起火', '一旦漏水热失控', 'Coolant channels run right under the cells—one leak risks thermal runaway', 'thermal runaway'],
    [70.4,76.8, '搅拌摩擦焊无气孔、极低热变形，十几米长的大托盘焊完平整不翘曲', '十几米平整不翘曲', 'FSW seals meters of cooling lid with zero pores and almost zero warpage', 'zero warpage'],
    [77.0,83.6, '100% 通过氦检气密测试，既省下昂贵焊丝保护气，又把电池包刚度拉满！', '100% 气密无焊丝', 'Passes 100% helium leak tests with zero shielding gas or filler wire!', '100% helium leak'],

    // 第 4 层 (84 - 110s): 温度窗口对照图 + 搅拌摩擦焊四大优势
    [84.4,90.4, '对比焊接温度更震撼：熔焊飙破 1500℃ 烧化金属，热影响区软塌一大片', '熔焊飙破 1500℃', 'Compare weld heat: arc fusion hits 1,500 °C—softening a huge heat zone', '1,500 °C'],
    [90.6,96.8, '搅拌摩擦焊稳控在 0.7 倍熔点固态塑化，残余应力暴降 70%、绿色无烟毒！', '残余应力暴降 70%', 'FSW stays at 0.7× melting point—cutting residual stress 70% with zero fumes!', 'residual stress 70%'],
    [97.4,103.6, '四大碾压级优势，让搅拌摩擦焊成为航天火箭与新能源电车的焊接之王：', '四大碾压级优势', 'Four solid-state advantages made FSW king of aerospace & EV aluminum:', 'Four solid-state'],
    [103.8,109.6, '零气孔高强、极低变形、免焊丝无烟弧光、甚至能焊铝铜异种金属！', '能焊铝铜异种金属', 'Zero pores, tiny distortion, zero fumes/wire, even joins Aluminum to Copper!', 'Aluminum to Copper'],

    // 第 5 层 (110 - 128s): FSW 两大天然痛点（收弧匙孔 + 背垫限制）与破局神器！
    [110.4,115.6, '搅拌摩擦焊也有两大痛点：焊到尽头抽走搅拌针，会留下一个“匙孔”大洞', '留下匙孔大洞', 'Two famous FSW hurdles: withdrawing the pin leaves an Exit Keyhole crater', 'Exit Keyhole'],
    [115.8,119.6, '而且背面必须垫几十吨重型钢砧板，中空火箭筒体根本塞不进垫板！', '中空筒体难放垫板', 'Plus a massive steel backing anvil cannot fit inside hollow rocket tubes!', 'hollow rocket tubes'],
    [119.8,127.6, '破局神器：回填式伸缩针完美填平匙孔，双轴肩“线轴焊”彻底甩掉背垫！', '回填伸缩针 + 双轴肩', 'The fix: Retractable Refill Pin fills the hole & Bobbin-Tool drops the anvil!', 'Bobbin-Tool'],

    // 第 6 层 (128 - 143s): 三大焊接工艺对照表 + FSW 工程三红线
    [128.4,135.8, '复杂异形钢件用弧焊，超高速薄板用激光焊，厚铝电池包与火箭箭体必选 FSW', '火箭与电池包必选 FSW', 'Complex steel: Arc · Thin fast seams: Laser · Thick EV/Rocket Al: FSW', 'Thick EV/Rocket Al: FSW'],
    [136.2,142.6, 'FSW 三红线：刚性工装扛住 20kN 压力、热输入防隧道孔、收尾用引出板或回填针', '刚性工装扛 20kN', '3 FSW rules: rigid 20 kN fixture, tune heat vs. tunnels, run-off tab or refill', 'rigid 20 kN fixture'],

    // 第 7 层 (143 - 156s): 6 行避坑速查表 — 截图留着
    [143.4,149.4, '把这六条搅拌摩擦焊（FSW）航天与电池包工程准则直接存好', '六条 FSW 工程准则', 'Save these six Friction Stir Welding (FSW) engineering & design rules', 'six Friction Stir'],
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
          drawSeg(pre, xStart, '#F4F8FF');
          drawSeg(mid, xStart + wPre, '#FFB868');
          drawSeg(post, xStart + wPre + wMid, '#F4F8FF');
        } else {
          drawSeg(str, xStart, '#F4F8FF');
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
        episode: 'ep40_friction_stir_welding',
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

        /* ==================== 开场钩子 (0.0 - 15.0s): 电弧气孔 vs FSW 固态揉焊 → 整机演示 → 片名卡 ==================== */
        scene(fr, t, 0.0, 15.0, () => {
          fr.sfx(0.3, 'arc_crackle', { dur: 2.4 });
          fr.sfx(3.3, 'stir_hum', { dur: 2.8 });
          fr.sfx(6.4, 'stir_hum', { dur: 3.4 });
          fr.sfx(12.2, 'chord', { gain: 0.9 });
          if (collecting) return;

          if (t < 6.2) {
            const yaw = lerp(-0.24, 0.22, seg(t, 0.0, 6.2));
            if (need3D) {
              useThree = true;
              setOrtho(4.45, [16.5 * Math.sin(yaw), 5.6, 16.5 * Math.cos(yaw)], [0.0, 0.85, 0.0]);
              PARTS.arc_weld_cutaway_base.visible = true; PARTS.arc_weld_cutaway_base.position.set(-3.2, 0, 0);
              PARTS.arc_weld_porous_bead.visible = true; PARTS.arc_weld_porous_bead.position.set(-3.2, 0, 0);

              PARTS.fsw_cutaway_base.visible = true; PARTS.fsw_cutaway_base.position.set(3.2, 0, 0);
              PARTS.fsw_onion_nugget.visible = true; PARTS.fsw_onion_nugget.position.set(3.2, 0, 0);
            }
            const pL = snappyWindow(f, Math.round(0.35 * FPS), Math.round(6.0 * FPS));
            const pR = snappyWindow(f, Math.round(3.15 * FPS), Math.round(6.0 * FPS));
            const [lx] = projCQ(-3.2, 0, 1.0);
            const [rx] = projCQ(3.2, 0, 1.0);
            drawFormulaPill(fr, lx, 148, '电弧熔焊 · 1500℃ 烧化冒气孔热裂！', 'Arc Fusion: 1,500 °C Pores & Cracks!', pL, { color: '#FF9478', fill: '#261414' });
            drawFormulaPill(fr, rx, 148, '搅拌摩擦焊 · 450℃ 固态揉合零气孔！', 'FSW: 450 °C Solid Dough — Zero Pores!', pR, { color: '#62E8C0', fill: '#0E2420' });
            fr.g({ a: pL.a }, () => {
              fr.text(L('液态凝固收缩 → 气孔、裂纹、歪斜', 'Melted pool shrinks → pores & warpage'), lx, 824, { font: 'sansm', size: 30, color: '#FFA490', shadow: 0.85 });
            });
            fr.g({ a: pR.a }, () => {
              fr.text(L('全程不熔化 · 细晶锻造强达 95% 母材', 'Never melts · Fine forged 95% strength'), rx, 824, { font: 'sansm', size: 30, color: '#62E8C0', shadow: 0.85 });
            });
          } else if (t < 12.2) {
            const yaw = lerp(-0.55, 0.48, seg(t, 6.2, 12.2));
            const ty = lerp(-0.15, 1.45, seg(t, 6.2, 12.2));
            if (need3D) {
              useThree = true;
              setOrtho(5.15, [19.5 * Math.sin(yaw), 9.2, 19.5 * Math.cos(yaw)], [0.0, 0.75, 0.0]);
              PARTS.steel_backing_anvil.visible = true;
              PARTS.al_plate_left.visible = true;
              PARTS.al_plate_right.visible = true;
              PARTS.fixture_clamps_pair.visible = true;
              PARTS.fsw_stir_nugget_seam.visible = true;
              PARTS.fsw_spindle_tool.visible = true;
              PARTS.fsw_spindle_tool.position.set(0, ty, 0);
              PARTS.fsw_spindle_tool.rotation.set(0, 0, t * 14.0);
              stirGlowLight.position.set(0, 1.0, -ty);
              stirGlowLight.intensity = 6.5;
            }
            const [gx, gy] = projCQ(0, ty, 0.90);
            fr.glow(gx, gy, 95, '#FF9638', 0.48);
            const pMod = snappyWindow(f, Math.round(6.45 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 138, '火箭箭体与电动车电池托盘的固相神技 · 搅拌摩擦焊 FSW！', 'Rocket Tanks & EV Battery Trays · Friction Stir Welding!', pMod, { color: '#FFB868', fill: '#22180E' });
          } else {
            const pT = snappyWindow(f, Math.round(12.2 * FPS), Math.round(15.0 * FPS));
            fr.g({ a: pT.a, s: pT.s, at: [W * 0.5, H * 0.45] }, () => {
              fr.text(L('搅拌摩擦焊 FSW', 'FRICTION STIR WELDING'), 0, -40, {
                font: 'serif', size: isEN() ? 94 : 114, track: 6, color: '#F2F7FF', shadow: 0.9,
              });
              fr.line(-380, 48, 380, 48, { color: '#FFB868', w: 2.6, a: 0.85 });
              fr.text(L('450℃ 固态揉合 · 零火花零气孔 · 强度逼近 95% 母材', '450 °C Solid-State Forge · Zero Pores · 95% Parent Strength'), 0, 114, {
                font: 'sansm', size: isEN() ? 34 : 40, track: 2, color: '#8AE2FF', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 搅拌摩擦焊五大核心机构拆解 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'hinge_slide', {});
          fr.sfx(17.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(18.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(19.2, 'witness_tick', { pan: -0.4 });
          fr.sfx(20.2, 'witness_tick', { pan: 0.4 });
          fr.sfx(21.2, 'witness_tick', { pan: 0.0 });
          fr.sfx(25.2, 'stir_hum', { dur: 3.6 });
          fr.sfx(30.0, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '搅拌摩擦焊五大核心', '5 Core FSW Components', '', '', sk);

          const u = seg(t, 15.0, 34.0);
          const ty = (t < 24.6) ? 0.35 : lerp(-0.10, 1.50, seg(t, 24.6, 33.5));
          const yaw = lerp(0.55, 0.22, u);
          if (need3D) {
            useThree = true;
            setOrtho(5.25, [20 * Math.sin(yaw), 9.4, 20 * Math.cos(yaw)], [0.0, 0.75, 0.0]);
            PARTS.steel_backing_anvil.visible = true;
            PARTS.al_plate_left.visible = true;
            PARTS.al_plate_right.visible = true;
            PARTS.fixture_clamps_pair.visible = true;
            PARTS.fsw_stir_nugget_seam.visible = true;
            PARTS.fsw_spindle_tool.visible = true;
            PARTS.fsw_spindle_tool.position.set(0, ty, 0);
            PARTS.fsw_spindle_tool.rotation.set(0, 0, t * 14.0);
            stirGlowLight.position.set(0, 1.0, -ty);
            stirGlowLight.intensity = 6.2;
          }

          const [gx, gy] = projCQ(0, ty, 0.90);
          fr.glow(gx, gy, 95, '#FF9638', 0.45);

          if (t < 24.6) {
            const p1 = snappyWindow(f, Math.round(17.2 * FPS), Math.round(24.2 * FPS));
            const p2 = snappyWindow(f, Math.round(18.2 * FPS), Math.round(24.2 * FPS));
            const p3 = snappyWindow(f, Math.round(19.2 * FPS), Math.round(24.2 * FPS));
            const p4 = snappyWindow(f, Math.round(20.2 * FPS), Math.round(24.2 * FPS));
            const p5 = snappyWindow(f, Math.round(21.2 * FPS), Math.round(24.2 * FPS));

            const [sX, sY] = projCQ(0.8, ty, 1.55);
            const [pX, pY] = projCQ(-0.3, ty, 0.55);
            const [cX, cY] = projCQ(-2.75, 0.0, 1.25);
            const [nX, nY] = projCQ(0.0, -1.2, 0.72);
            const [aX, aY] = projCQ(2.8, 0.0, -0.35);

            drawBareLeader(fr, sX, sY, 1425, 225, '高速摩擦轴肩（搓热至 450℃）', 'Friction Shoulder (450 °C Heat)', p1, { align: 'l', color: '#FFB868' });
            drawBareLeader(fr, pX, pY, 445, 285, '耐磨钨钢螺纹搅拌针', 'Hardened Threaded Stir Pin', p2, { align: 'r', color: '#FFD479' });
            drawBareLeader(fr, cX, cY, 440, 505, '重型刚性压紧夹具', 'Rigid Side Clamping Bars', p3, { align: 'r', color: '#8AE2FF' });
            drawBareLeader(fr, nX, nY, 1435, 515, '固态锻揉致密焊缝', 'Forged Solid-State Weld Seam', p4, { align: 'l', color: '#62E8C0' });
            drawBareLeader(fr, aX, aY, 1425, 715, '底层重型钢砧（扛 20 kN）', 'Steel Backing Anvil (20 kN)', p5, { align: 'l', color: '#C8D6E6' });
          } else {
            const pRun = snappyWindow(f, Math.round(25.2 * FPS), Math.round(33.5 * FPS));
            drawFormulaPill(fr, W * 0.5, 144, '轴肩搓热塑化 + 搅拌针强力揉合 + 20 kN 锻压 = 零熔化固相焊', '450 °C Friction + Pin Kneading + 20 kN Forge = Solid-State Weld', pRun, { color: '#FFB868', fill: '#22180E' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 电弧熔焊 vs FSW 洋葱环固态焊缝截面对决 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'step_chime', { idx: 0, pan: -0.45 });
          fr.sfx(45.0, 'step_chime', { idx: 3, pan: 0.45 });
          fr.sfx(51.4, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '截面解剖：熔焊 vs 固相焊', 'Macro Cut: Arc vs. FSW', '气孔热裂 vs 洋葱环细晶', 'Pores vs. Onion-Ring Nugget', sk);

          const yaw2 = lerp(-0.22, 0.22, seg(t, 34.0, 58.0));
          if (need3D) {
            useThree = true;
            setOrtho(4.45, [16.8 * Math.sin(yaw2), 5.6, 16.8 * Math.cos(yaw2)], [0.0, 0.85, 0.0]);
            PARTS.arc_weld_cutaway_base.visible = true; PARTS.arc_weld_cutaway_base.position.set(-3.3, 0, 0);
            PARTS.arc_weld_porous_bead.visible = true; PARTS.arc_weld_porous_bead.position.set(-3.3, 0, 0);

            PARTS.fsw_cutaway_base.visible = true; PARTS.fsw_cutaway_base.position.set(3.3, 0, 0);
            PARTS.fsw_onion_nugget.visible = true; PARTS.fsw_onion_nugget.position.set(3.3, 0, 0);
          }

          const [lx] = projCQ(-3.3, 0, 1.0);
          const [rx] = projCQ(3.3, 0, 1.0);
          const pL = snappyPop(f, Math.round(35.0 * FPS));
          const pR = snappyPop(f, Math.round(44.8 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('传统电弧熔焊 (TIG / MIG)', 'Arc Fusion Weld (TIG/MIG)'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FF9478', shadow: 0.88 });
            fr.text(L('1500℃ 烧成液态熔池 · 凝固收缩狂冒氢气孔', '1,500 °C molten pool traps hydrogen pores & cracks'), lx, 212, { font: 'sansm', size: isEN() ? 28 : 32, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('× 焊缝凸起丑陋 · 航空 7xxx 铝极易热裂', '× Bulky bead · Cracks 7xxx aero aluminum'), lx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#FF8470', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('搅拌摩擦焊 (FSW 固相核区)', 'Friction Stir Weld (FSW)'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#62E8C0', shadow: 0.88 });
            fr.text(L('450℃ 动态再结晶 · 形成超细“洋葱环”晶核', '450 °C dynamic recrystallization → Onion-Ring nugget'), rx, 212, { font: 'sansm', size: isEN() ? 28 : 32, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('✓ 零气孔齐平免磨 · 强度高达母材 90%–95%', '✓ Zero pores · Flush finish · 90%–95% strength'), rx, 824, { font: 'sansm', size: isEN() ? 29 : 33, color: '#62E8C0', shadow: 0.88 });
            if (t >= 51.4) {
              const pc = snappyPop(f, Math.round(51.4 * FPS));
              drawCheck(fr, rx + (isEN() ? 235 : 312), 162, 20, '#62E8C0', pc.a);
            }
          });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 电动车铝合金电池托盘与液冷板 FSW 实战 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(64.4, 'step_chime', { idx: 0 });
          fr.sfx(70.4, 'stir_hum', { dur: 3.4 });
          fr.sfx(77.2, 'confirm_chime', {});
          if (collecting) return;

          const step = t < 64.4 ? 1 : (t < 70.4 ? 2 : (t < 77.0 ? 3 : 4));
          drawLayerHUD(fr, 3, '电车电池托盘 FSW 实战', 'EV Battery Tray Sealing', '十几米焊缝零漏水秘密', 'Leakproof Cooling Seal', sk);

          const yaw = lerp(-0.35, 0.35, seg(t, 58.0, 84.0));
          const lidZ = step < 2 ? 0.85 : lerp(0.85, 0.0, E.io3(seg(t, 64.4, 67.5)));
          const toolX = lerp(-2.4, 2.4, ((t * 0.25) % 1.0));
          if (need3D) {
            useThree = true;
            setOrtho(5.15, [2.45 + 17.5 * Math.sin(yaw), 8.2, 17.5 * Math.cos(yaw)], [2.45, 0.65, 0.0]);
            PARTS.ev_battery_tray_frame.visible = true;
            PARTS.ev_cooling_cover_lid.visible = true;
            PARTS.ev_cooling_cover_lid.position.set(0, 0, lidZ);
            if (step >= 3) {
              PARTS.fsw_spindle_tool.visible = true;
              PARTS.fsw_spindle_tool.position.set(toolX, 1.55, 0.22);
              PARTS.fsw_spindle_tool.rotation.set(0, 0, t * 14.0);
              stirGlowLight.position.set(toolX, 1.3, -1.55);
              stirGlowLight.intensity = 6.0;
            }
          }

          if (step >= 3) {
            const [gx, gy] = projCQ(toolX, 1.55, 1.15);
            fr.glow(gx, gy, 72, '#FF9E44', 0.55);
          }

          const steps = [
            { id: 1, y: 175, col: '#8AE2FF', cnT: '01 多腔挤压铝电池框体', enT: '01 Extruded Multi-Cell Al Tray', cnD: '轻量化多根空心铝型材拼焊出高刚度电池底盘', enD: 'Hollow aluminum extrusions form a stiff EV floor' },
            { id: 2, y: 335, col: '#FFD479', cnT: '02 严丝合缝盖上水冷底板', enT: '02 Seal Bottom Cooling Plate', cnD: '防冻液水冷流道紧贴电芯，绝不允许渗漏一滴', enD: 'Coolant loops sit right under cells—zero leaks OK' },
            { id: 3, y: 495, col: '#FFB868', cnT: '03 FSW 绕框高速无孔封焊', enT: '03 High-Speed Zero-Pore FSW', cnD: '十几米连续固相搅拌封焊，低热输入几乎零翘曲', enD: 'Meters of low-heat solid weld with near-zero warp' },
            { id: 4, y: 655, col: '#62E8C0', cnT: '04 100% 氦检气密 · 零耗材', enT: '04 100% Helium Leak-Tight', cnD: '省掉全部焊丝与氩气，整包碰撞抗挤压刚度拉满！', enD: 'Zero wire or gas — max crash & waterproof safety!' },
          ];
          steps.forEach((s) => {
            const active = (s.id === step);
            const bx = 1085, bw = 770, bh = 136;
            fr.g({ a: active ? 1.0 : 0.40 }, () => {
              fr.rect(bx, s.y, bw, bh, { r: 18, fill: active ? '#14202C' : '#0E151E', a: 0.94 });
              fr.rect(bx, s.y, bw, bh, { r: 18, color: active ? s.col : '#405264', w: active ? 3.0 : 1.5 });
              fr.text(L(s.cnT, s.enT), bx + 30, s.y + 48, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 33 : 36, align: 'l', color: active ? s.col : '#9FB2C4' });
              fr.text(L(s.cnD, s.enD), bx + 30, s.y + 98, { font: 'sansm', size: isEN() ? 26 : 30, align: 'l', color: active ? '#F2F7FF' : '#7E90A2' });
            });
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 温度窗口对照图 + 搅拌摩擦焊四大优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isTemp = (t < 97.2);
          drawLayerHUD(fr, 4, isTemp ? '不熔化低温焊窗口' : '搅拌摩擦焊四大优势', isTemp ? 'Sub-Melting Heat Window' : '4 Core FSW Advantages', '', '', sk);

          if (isTemp) {
            const cols2 = [
              {
                cx: 525, trig: 84.8, col: '#FF9478', isFSW: false,
                cnT: '传统熔焊（突破 660℃ 铝熔点）', enT: 'Fusion Arc (> 660 °C Melting)',
                cnM: '温度飙破 1,500℃ → 金属熔成液池再凝固', enM: 'Spikes past 1,500 °C — melts & refreezes metal',
                cnA: '× 热影响区宽大软化 · 残余应力翘曲严重', enA: '× Wide soft heat zone · Severe distortion',
                barW: 540, barCol: '#9E3824', lbl: '1,500 °C (Liquid Melted!)',
              },
              {
                cx: 1395, trig: 88.2, col: '#62E8C0', isFSW: true,
                cnT: '搅拌摩擦焊（严守 0.7× 熔点）', enT: 'FSW (Strictly < 0.7× Melting)',
                cnM: '峰值仅 ~450℃ → 全程固态塑性锻揉成型！', enM: 'Peaks at ~450 °C — stays 100% solid plastic!',
                cnA: '✓ 残余应力暴降 70% · 零烟尘零弧光辐射', enA: '✓ −70% residual stress · Zero fumes or arcs',
                barW: 285, barCol: '#1C6E58', lbl: '450 °C (Solid Dough!)',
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

                // 温度红线标尺（660°C 铝熔点标线：文字在标线上方，绝不穿字！）
                fr.rect(-300, -110, 600, 175, { r: 12, fill: '#0A1018', color: '#34495E', w: 1.6 });
                const meltX = -280 + 345;
                fr.text(L('▼ 铝熔点 660℃', '▼ Al Melt 660°C'), meltX, -82, { font: 'mono', size: 22, color: '#FFD479' });
                fr.line(meltX, -58, meltX, 52, { color: '#FFD479', w: 2.6, a: 0.9 });
                fr.rect(-280, -32, c.barW, 58, { r: 8, fill: c.barCol, color: c.col, w: 2.2 });
                fr.text(c.lbl, -280 + c.barW * 0.5, -3, { font: 'mono', size: 21, color: '#FFFFFF', shadow: 0.85 });

                fr.text(L(c.cnM, c.enM), 0, 134, { font: 'sansm', size: isEN() ? 27 : 32, color: '#F0F7FF' });
                fr.text(L(c.cnA, c.enA), 0, 198, { font: 'sansm', size: isEN() ? 27 : 32, color: c.col });
              });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '零气孔零裂纹 · 强达 95%', enT: 'Zero Pores · 95% Strength', cnD: '彻底消灭熔化凝固缺陷，7xxx 航空硬铝轻松焊牢', enD: 'Eliminates solidification cracks even in 7xxx aerospace Al', cnS: '猎鹰与长征火箭箭体标配工艺', enS: 'Standard for Falcon & orbital rocket tanks', col: '#62E8C0' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '超低热变形 · 免矫形打磨', enT: 'Minimal Warpage · Flush Seam', cnD: '低温固相揉合使残余应力暴降 70%，十几米不翘曲', enD: 'Sub-melting heat cuts residual stress 70% over long runs', cnS: '大尺寸电池包托盘一次成平', enS: 'Keeps huge EV battery trays dead flat', col: '#8AE2FF' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '免焊丝免保护气 · 零烟毒', enT: 'Zero Wire, Gas, or Fumes', cnD: '无需昂贵氩气与焊丝耗材，车间无刺眼弧光与毒烟', enD: 'No shielding gas, filler wire, UV flash, or toxic smoke', cnS: '综合制造成本与能耗直降 40%', enS: 'Slashes consumables & energy cost 40%', col: '#FFB868' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '打破禁区 · 焊铝铜异种金属', enT: 'Joins Dissimilar Al + Copper', cnD: '固态机械混合规避脆性金属间化合物，铝铜轻松连', enD: 'Solid-state mixing avoids brittle Al-Cu intermetallics', cnS: '新能源母排与液冷板跨界神器', enS: 'Game-changer for EV busbars & cold plates', col: '#FFD479' },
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
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: '#DCE6F4' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 29 : 32, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 两大痛点（收尾匙孔 vs 回填伸缩针 + 双轴肩线轴焊！） ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'warn_impact', {});
          fr.sfx(119.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 5, '破局：无匙孔与双轴肩焊', 'Refill Pin & Bobbin FSW', '消灭收尾洞与巨型背垫', 'No Keyhole & No Anvil', sk);

          const yaw5 = lerp(-0.24, 0.24, seg(t, 110.0, 128.0));
          const spin = t * 5.0;
          if (need3D) {
            useThree = true;
            setOrtho(4.65, [17.5 * Math.sin(yaw5), 6.4, 17.5 * Math.cos(yaw5)], [0.0, 1.05, 0.0]);
            PARTS.keyhole_plate_defect.visible = true;
            PARTS.keyhole_plate_defect.position.set(-3.3, 0, 0.0);
            PARTS.retractable_pin_tool.visible = true;
            PARTS.retractable_pin_tool.position.set(-3.3 + 0.85, 0, 0.25);
            PARTS.retractable_pin_tool.rotation.set(0, 0, spin);

            PARTS.bobbin_double_shoulder.visible = true;
            PARTS.bobbin_double_shoulder.position.set(3.3, 0, 0.75);
            PARTS.bobbin_double_shoulder.rotation.set(0, 0, spin);
          }

          const [lx] = projCQ(-3.3, 0, 1.2);
          const [rx] = projCQ(3.3, 0, 1.2);
          const pL = snappyPop(f, Math.round(110.6 * FPS));
          const pR = snappyPop(f, Math.round(119.6 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('痛点 1：收尾匙孔 → 回填伸缩针', 'Trap #1: Exit Keyhole → Refill Pin'), lx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: '#FFB868', shadow: 0.88 });
            fr.text(L('普通针拔出留大洞 · 回填套筒压料瞬间抹平！', 'Rigid pin leaves crater · Refill sleeve seals it flat!'), lx, 212, { font: 'sansm', size: isEN() ? 28 : 32, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('✓ 环形封闭焊缝彻底告别疲劳裂纹源', '✓ Eliminates fatigue crack hole on closed rings'), lx, 824, { font: 'sansm', size: isEN() ? 28 : 32, color: '#62E8C0', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('痛点 2：巨型背垫 → 双轴肩线轴焊', 'Trap #2: Heavy Anvil → Bobbin Tool'), rx, 162, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 36 : 40, color: '#58D8EE', shadow: 0.88 });
            fr.text(L('上下双轴肩自带反力夹紧 · 彻底甩掉钢砧板！', 'Twin upper+lower shoulders self-react — zero anvil!'), rx, 212, { font: 'sansm', size: isEN() ? 28 : 32, color: '#DCE6F2', shadow: 0.85 });
            fr.text(L('✓ 中空高铁车厢与火箭箭体轻松穿焊！', '✓ Welds hollow railcars & rocket barrels effortlessly!'), rx, 824, { font: 'sansm', size: isEN() ? 28 : 32, color: '#58D8EE', shadow: 0.88 });
          });
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三大焊接工艺对照表 + FSW 三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '三大焊接工艺路线对比' : '搅拌摩擦焊三红线', isTbl ? 'Welding Tech Trade-Offs' : 'FSW Engineering Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'Friction Stir (FSW)', 'Arc Fusion (TIG/MIG)', 'Fiber Laser Weld']
              : ['对比维度', '搅拌摩擦焊 FSW', '电弧熔焊 TIG/MIG', '高能激光焊 Laser'];
            const rows = isEN() ? [
              ['Weld State',   'Solid-State (450 °C)',  'Liquid Melt (1500 °C)', 'Keyhole Melt'],
              ['Pores / Warp', 'Zero Pores · Flat',     'High Pores & Warpage',  'Low Warp · Some Pores'],
              ['Consumables',  'Zero Wire · Zero Gas',  'Filler Wire + Argon',   'Shielding Gas Only'],
              ['Best Use',     'EV Trays / Rockets',    'Complex 3D Steel',      'Fast Thin Sheet / Pins'],
            ] : [
              ['焊接机理',   '固态锻揉（不熔化）',    '高温液态熔池凝固',    '高能束深熔小孔'],
              ['气孔变形',   '零气孔 · 极低翘曲',     '气孔热裂 · 易变形',   '低变形 · 偶发气孔'],
              ['耗材环保',   '免焊丝免气 · 零烟弧',   '耗焊丝氩气 · 弧光烟', '需保护气 · 防反射'],
              ['最佳战场',   '电池托盘 / 火箭箭体',   '复杂异形钢结构',      '高速薄板 / 发卡焊点'],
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
                  color: c === 1 ? '#62E8C0' : '#FFE094',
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
                      size: isEN() ? 30 : 34,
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
                cnT: '刚性工装扛住 20 kN', enT: 'Rigid 20 kN Clamping',
                cnB: '夹紧松动瞬间推开铝板焊穿报废', enB: 'Loose clamps split plates apart',
                cnG: '重型背垫 + 侧压夹具或双轴肩', enG: 'Heavy anvil or Bobbin-Tool lock',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '严控转速防内部隧道孔', enT: 'Tune RPM vs. Tunnel Voids',
                cnB: '走速太快供热不足暗藏内部空洞', enB: 'Cold fast pass hides wormholes',
                cnG: '精准匹配 RPM/进给 + 2° 后倾角', enG: 'Match RPM/feed + 2° tilt angle',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '收尾引出板或回填针', enT: 'Eliminate Exit Keyhole',
                cnB: '焊缝终点匙孔成为应力开裂源', enB: 'Exit crater starts fatigue cracks',
                cnG: '外加引出板切掉或用回填伸缩针', enG: 'Use run-off tab or Refill Pin',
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
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#152534', color: '#8AE2FF', w: 2.8 });
                  fr.text('20 kN Rigid Clamp', 0, -72, { font: 'mono', size: 26, color: '#9EEAFF' });
                } else if (i === 1) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#241B12', color: '#FFB868', w: 2.8 });
                  fr.text('450°C · 2° Tilt', 0, -72, { font: 'mono', size: 27, color: '#FFD08E' });
                } else {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#112A24', color: '#62E8C0', w: 2.8 });
                  fr.text('Refill / Run-Off', 0, -72, { font: 'mono', size: 27, color: '#7CF5D0' });
                }

                drawCross(fr, -214, 68, 19, '#FF6452', pop.a);
                fr.text(L(c.cnB, c.enB), -174, 68, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#F4DCD4' });
                fr.line(-cw * 0.42, 128, cw * 0.42, 128, { color: '#3F546A', w: 1.5, a: 0.6 });
                drawCheck(fr, -214, 192, 19, '#62E8C0', pop.a);
                fr.text(L(c.cnG, c.enG), -174, 192, { font: 'sansm', size: isEN() ? 27 : 31, align: 'l', color: '#7CF5D0' });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 7 层 (143.0 - 156.0s): 6 行避坑速查表 — 截图留着 ==================== */
        scene(fr, t, 143.0, 156.0, (_lt, sk) => {
          fr.sfx(143.2, 'chord', { gain: 0.95 });
          for (let i = 0; i < 6; i++) fr.sfx(143.65 + i * 0.26, 'step_chime', { idx: i });
          if (collecting) return;

          drawLayerHUD(fr, 7, '搅拌摩擦焊速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['Solid-State',  'Friction heats Al to ~450 °C plastic dough (never hits 660 °C melting)'],
            ['Onion Ring',   'Dynamic recrystallization forges ultra-fine nugget → 90%–95% strength'],
            ['EV & Space',   'Leakproof EV battery cooling trays & zero-pore 7xxx rocket fuel tanks'],
            ['Green Tech',   'Zero filler wire, zero shielding gas, zero UV arc flash, −70% stress'],
            ['Advanced',     'Refill retractable pin eliminates keyhole; Bobbin-Tool drops the anvil'],
            ['3 Red Lines',  '20 kN rigid fixture, tune RPM/2° tilt vs. voids, run-off tab or refill'],
          ] : [
            ['固相不熔化', '轴肩摩擦搓热至 ~450℃ 塑性面团态（远低于 660℃ 铝熔点）'],
            ['洋葱环细晶', '搅拌针机械锻揉出超细动态再结晶核区，强度高达母材 90%–95%'],
            ['王牌战场',   '电动车电池托盘 100% 气密水冷封焊 + 航天火箭 7xxx 硬铝箭体'],
            ['绿色省料',   '零焊丝、零保护气、零弧光烟尘，残余应力暴降 70% 还可焊铝铜'],
            ['进阶神器',   '回填式伸缩针抹平收尾匙孔，双轴肩线轴焊彻底甩掉笨重钢垫板'],
            ['三条红线',   '刚性工装扛 20 kN 压力、配准转速/2° 倾角防隧道孔、配引出板收尾'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#121A24', a: 0.94 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#FFB868', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#182433', a: 0.90 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（搅拌摩擦焊 FSW 航天与电池包速查表）', 'Remember This — Friction Stir Welding (FSW) Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
            fr.line(xSplit, y0 + 18, xSplit, y0 + 92 + 6 * rowH - 18, { color: '#3F546A', w: 1.6, a: 0.65 });

            rows.forEach(([k, v], idx) => {
              const rp = snappyPop(f, Math.round((143.65 + idx * 0.26) * FPS));
              const ry = y0 + 92 + idx * rowH;
              fr.line(x0 + 24, ry, x1 - 24, ry, { color: '#3F546A', w: 1.4, a: 0.55 * rp.a });
              fr.g({ a: rp.a }, () => {
                fr.text(k, (x0 + xSplit) * 0.5, ry + rowH * 0.5, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 34 : 38, color: '#FFB868' });
                fr.text(v, xSplit + 44, ry + rowH * 0.5, { font: 'sansm', size: isEN() ? 30 : 34, align: 'l', color: '#F2F8FF' });
                drawCheck(fr, x1 - 56, ry + rowH * 0.5, 18, '#62E8C0', rp.a);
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

        /* 航空钴蓝摩擦暖金影棚地平线光带 + 中央柔光背晕 + 1.5x 超采样 WebGL 合成 */
        fr.look.under = (!collecting) ? ((out) => {
          const bgG = out.createLinearGradient(0, 0, 0, H);
          bgG.addColorStop(0.00, 'rgba(14, 19, 28, 0.42)');
          bgG.addColorStop(0.42, 'rgba(26, 38, 54, 0.58)');
          bgG.addColorStop(0.54, 'rgba(36, 52, 74, 0.68)');
          bgG.addColorStop(0.76, 'rgba(22, 32, 46, 0.54)');
          bgG.addColorStop(1.00, 'rgba(11, 15, 22, 0.48)');
          out.fillStyle = bgG;
          out.fillRect(0, 0, W, H);

          const halo = out.createRadialGradient(W * 0.5, H * 0.47, 40, W * 0.5, H * 0.47, 760);
          halo.addColorStop(0.0, `rgba(255, 184, 104, ${0.18 * dip})`);
          halo.addColorStop(0.55, `rgba(88, 178, 228, ${0.12 * dip})`);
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
