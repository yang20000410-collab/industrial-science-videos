/* ============================================================================
 * EP26 《高压压铸与一体化压铸：9,000 吨巨兽如何 0.05 秒压出汽车底盘？》
 * EP26 "Giga-Casting (HPDC): How 9,000 Tons Forms a Car Frame in 0.05 Seconds"
 *
 * 100% Bilingual (CN + EN single-pass 3D render, dual-language 2D overlay)
 * Bright Warm-Bronze Studio PBR (exposure 1.48) + 17 CadQuery 2.8 B-Rep GLBs
 * 7-Layer Hardcore Giga-Press Storytelling (156.00s @ 60 fps = 9,360 frames)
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

  const moltenGlow = new THREE.PointLight(0xFF7824, 0.0, 16, 1.6);
  threeScene.add(moltenGlow);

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

  /* ==================== 2. 材质库与 17 个 CadQuery B-Rep 模型加载 ==================== */
  const MATS = {
    stampedSteel: new THREE.MeshStandardMaterial({ color: 0x8C96A6, metalness: 0.78, roughness: 0.36 }),
    castAlu: new THREE.MeshStandardMaterial({ color: 0xCFD9E4, metalness: 0.86, roughness: 0.24 }),
    dieSteelA: new THREE.MeshStandardMaterial({ color: 0x627084, metalness: 0.84, roughness: 0.30 }),
    dieSteelB: new THREE.MeshStandardMaterial({ color: 0x526276, metalness: 0.84, roughness: 0.30 }),
    shotSleeve: new THREE.MeshStandardMaterial({ color: 0x7A889B, metalness: 0.86, roughness: 0.26 }),
    cuPlunger: new THREE.MeshStandardMaterial({ color: 0xE68854, metalness: 0.90, roughness: 0.20 }),
    vacTeal: new THREE.MeshStandardMaterial({ color: 0x4EA6B8, metalness: 0.72, roughness: 0.28 }),
    moltenAl: new THREE.MeshStandardMaterial({ color: 0xFF9E38, emissive: 0xFF5212, emissiveIntensity: 0.85, metalness: 0.35, roughness: 0.24 }),
    porousAl: new THREE.MeshStandardMaterial({ color: 0xB4BCC8, metalness: 0.78, roughness: 0.34 }),
    denseAl: new THREE.MeshStandardMaterial({ color: 0xD8E2EE, metalness: 0.88, roughness: 0.20 }),
  };

  const PART_MAT_MAP = {
    welded_left_rail: MATS.stampedSteel,
    welded_right_rail: MATS.stampedSteel,
    welded_cross_members: MATS.dieSteelA,
    gigacast_chassis_one: MATS.castAlu,
    hpdc_cover_die: MATS.dieSteelA,
    hpdc_ejector_die: MATS.dieSteelB,
    hpdc_shot_sleeve: MATS.shotSleeve,
    hpdc_plunger_rod: MATS.cuPlunger,
    hpdc_cast_part: MATS.castAlu,
    hpdc_vacuum_valve: MATS.vacTeal,
    ortho_die_frame: MATS.dieSteelA,
    ortho_plunger_piston: MATS.cuPlunger,
    ortho_molten_slug: MATS.moltenAl,
    ortho_molten_cavity: MATS.moltenAl,
    micro_porous_wall: MATS.porousAl,
    micro_dense_wall: MATS.denseAl,
    defect_thick_boss: MATS.porousAl,
  };

  const PARTS = {};
  const gltfLoader = new THREE.GLTFLoader();
  const cqRoot = new THREE.Group();
  cqRoot.rotation.x = -Math.PI / 2;
  threeScene.add(cqRoot);

  const edgeMat = new THREE.LineBasicMaterial({ color: 0x221A12, transparent: true, opacity: 0.34 });
  function loadPart(name, mat) {
    return new Promise((resolve, reject) => {
      gltfLoader.load(`models/${name}.glb`, (gltf) => {
        const g = gltf.scene;
        const addEdges = !name.includes('molten');
        g.traverse((o) => {
          if (o.isMesh) {
            o.material = mat;
            o.geometry.computeVertexNormals();
            if (addEdges) {
              o.add(new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 28), edgeMat));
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
    moltenGlow.intensity = 0;
  }

  function projCQ(x, y, z) {
    const v = new THREE.Vector3(x, z, -y);
    v.project(orthoCam);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H];
  }

  /* ==================== 3. 2D 工业视觉组件库（零重叠 / 高对比暗底保护） ==================== */
  let LAST_3D_T = -999;
  let LAST_USE_THREE = false;

  const hash = (n) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  };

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
    [0.3,  3.2, '传统汽车后底板要靠 70 多块冲压钢板拼装', '70 多块冲压钢板', 'A traditional EV rear frame takes 70+ stamped steel parts', '70+ stamped steel parts'],
    [3.3,  6.2, '打 1,600 多个焊点，需要一整排机器人焊装车间', '1,600 多个焊点', 'and 1,600+ spot welds across a massive robot weld line', '1,600+ spot welds'],
    [6.4,  9.8, '如今 9,000 吨「一体化压铸」彻底颠覆造车工艺', '一体化压铸', '9,000-ton Giga-Casting shatters that entire assembly line', 'Giga-Casting'],
    [9.9, 12.2, '680 °C 铝液 0.05 秒闪电充满型腔，70 个零件压成 1 整块', '70 个零件压成 1 整块', '680 °C aluminum fills the die in 0.05 s—70 parts become 1', '70 parts become 1'],
    [12.3,15.0, '今天拆透超级工业重器：高压压铸与一体化压铸', '高压压铸与一体化压铸', 'Inside Giga-Casting: High-Pressure Die Casting Explained', 'High-Pressure Die Casting'],

    // 第 1 层 (15 - 34s): 拆解冷室高压压铸机核心结构
    [15.4,19.6, '把冷室高压压铸机切开，核心由六大钢铁组件协同作战', '冷室高压压铸机', 'Inside a Cold-Chamber HPDC press, six core parts work as one', 'Cold-Chamber HPDC'],
    [19.8,24.4, '左侧料筒装入 680 °C 铝液，由铜合金压射冲头蓄势推送', '压射冲头', 'Molten 680 °C aluminum enters the sleeve ahead of the plunger', 'plunger'],
    [24.6,29.2, '数千吨锁模力死死夹紧定模与动模，顶上装高真空排气阀', '高真空排气阀', 'Thousands of tons clamp cover & ejector dies under a vacuum valve', 'vacuum valve'],
    [29.4,33.6, '开模瞬间，一整块布满加强筋的精密铝合金底盘直接诞生', '布满加强筋', 'Open the dies—one ultra-rigid ribbed aluminum chassis drops out', 'ribbed aluminum chassis'],

    // 第 2 层 (34 - 58s): 180° 剖面拆透「三段式压射曲线」
    [34.4,39.4, '切开正前剖面：高压压铸绝不是一脚油门闷头乱射', '绝不是闷头乱射', 'Side cutaway: HPDC never blindly slams molten metal in', 'never blindly slams'],
    [39.6,44.6, '第一段「慢压射 0.2 m/s」：平稳推送铝液，绝不卷入空气', '慢压射 0.2 m/s', 'Stage 1 Slow Shot (0.2 m/s): pushes metal calmly without air', 'Slow Shot'],
    [44.8,50.8, '第二段「高速充填 0.05 秒」：趁铝液未凝固，50 m/s 飙满薄壁', '高速充填 0.05 秒', 'Stage 2 Fast Fill (0.05 s): blasts 50 m/s before walls freeze', 'Fast Fill (0.05 s)'],
    [51.0,57.6, '第三段「100 MPa 增压补缩」：趁凝固施加千倍大气压压实缩孔', '100 MPa 增压补缩', 'Stage 3 Intensify (100 MPa): crushes shrinkage voids solid', '100 MPa'],

    // 第 3 层 (58 - 84s): 普通压铸气孔噩梦 vs 高真空一体化压铸
    [58.4,63.8, '为什么老式普通压铸件，既不能焊接也不能做 T6 热处理？', '不能焊接不能热处理', 'Why can’t ordinary die castings be welded or T6 heat-treated?', 'welded or T6 heat-treated'],
    [64.0,69.6, '因为高速卷入的空气被封死成微气孔，一进烤炉立刻鼓泡报废', '微气孔鼓泡报废', 'Trapped air pores expand in ovens—blistering the metal scrap!', 'blistering the metal'],
    [70.0,76.8, '一体化压铸的破局法宝：压射前把模腔抽到 50 mbar 高真空', '50 mbar 高真空', 'The Giga-Casting breakthrough: pull < 50 mbar cavity vacuum first', '< 50 mbar cavity vacuum'],
    [77.0,83.6, '配合免热处理铝合金，气孔狂降 95%，出模即达高强韧可焊接', '免热处理铝合金', 'Paired with heat-free alloys, porosity drops 95%—ready to weld', 'porosity drops 95%'],

    // 第 4 层 (84 - 110s): 冷室 vs 热室 + 高压压铸四大核心优势
    [84.4,90.4, '高压压铸分两大流派：低熔点锌合金用热室，高熔点铝镁必用冷室', '铝镁必用冷室', 'Two HPDC families: Hot-Chamber for zinc; Cold-Chamber for aluminum', 'Cold-Chamber for aluminum'],
    [90.6,96.8, '铝液 680 °C 腐蚀铁锅，所以汽车压铸清一色采用冷室压射料筒', '清一色采用冷室', 'Molten aluminum eats steel pots—so auto presses stay Cold-Chamber', 'stay Cold-Chamber'],
    [97.4,103.6, '高压压铸凭四大硬核优势，成为新能源汽车与 3C 壳体的终极杀器', '终极杀器', 'Four superpowers make HPDC the king of EV and 3C enclosures:', 'Four superpowers'],
    [103.8,109.6, '0.05 秒闪电成型、70 合 1 减重、10 万模摊薄单价、薄壁高强韧', '0.05 秒闪电成型', '0.05 s fill, 70-into-1 weight cut, mass-scale cost, thin walls', '0.05 s fill'],

    // 第 5 层 (110 - 128s): 两大压铸致命坑（冷隔欠铸 + 孤立厚壁热节缩孔）
    [110.4,115.6, '压铸第一坑「冷隔欠铸」：铝液流到薄筋末端提前冻住，留下死裂纹', '冷隔欠铸', 'Defect #1 Cold Shut: aluminum freezes early, leaving weak seams', 'Cold Shut'],
    [115.8,119.6, '必须保证 220 °C 恒定模温与 50 m/s 浇口高速才能一次冲满', '220 °C 恒定模温', 'Hold dies at 220 °C and 50 m/s gate speed to fill cleanly', '220 °C'],
    [119.8,127.6, '第二坑「孤立热节缩孔」：局部堆太厚最后凝固，内部拉出空心缩孔', '孤立热节缩孔', 'Defect #2 Hot-Spot Shrinkage: thick bosses freeze last and void', 'Hot-Spot Shrinkage'],

    // 第 6 层 (128 - 143s): 三大制造路线对照表 + DFM 压铸设计三红线
    [128.4,135.8, '大批量薄壁复杂件选高压压铸，厚重小批量找重力铸，平板件冲压', '大批量薄壁选压铸', 'High-vol thin parts: HPDC · Thick low-vol: Gravity · Sheets: Stamp', 'High-vol thin parts: HPDC'],
    [136.2,142.6, '压铸三红线：壁厚均匀 2.5–4 mm、留 1.5° 脱模斜度、严禁尖角薄芯', '壁厚均匀 2.5–4 mm', 'Three red lines: uniform 2.5–4 mm walls, 1.5° draft, no sharp cores', 'uniform 2.5–4 mm walls'],

    // 第 7 层 (143 - 156s): 6 行实战速查表 — 截图留着
    [143.4,149.4, '把这六条高压压铸与一体化压铸硬核准则直接存好', '六条压铸硬核准则', 'Save these six High-Pressure Die Casting engineering rules', 'six High-Pressure Die Casting'],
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

  /* ==================== 5. 加载全部 17 个 CadQuery B-Rep .glb 并启动主片 ==================== */
  Promise.all(Object.entries(PART_MAT_MAP).map(([name, mat]) => loadPart(name, mat))).then(() => {
    film({
      dur: DUR,
      fps: FPS,
      theme: 'gilt',
      bloom: 0.22,
      grain: 0.026,
      meta: { episode: 'ep26_gigacasting_hpdc', bilingual: true, bgm: 'KaiZhiXiaoQu_VibePure_Full_3m07s_272k.m4a' },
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
          fr.sfx(2.6, 'spot_welds', { dur: 2.8 });
          fr.sfx(6.4, 'hinge_slide', {});
          fr.sfx(7.4, 'shot_blast', { dur: 2.2 });
          fr.sfx(11.2, 'confirm_chime', {});
          fr.sfx(12.25, 'caliper_ping', { pitch: 'G6' });
          if (collecting) return;

          if (need3D) {
            if (t < 6.2) {
              // 前半拍：纯反例居中 — 70+ 块拼焊钢板底盘拆散晃动 + 密集红点焊火花！
              useThree = true;
              const yaw = lerp(-0.38, 0.26, t / 6.2);
              const ex = 0.65 * E.io3(seg(t, 0.8, 4.8));
              setOrtho(4.9, [18 * Math.sin(yaw), 11.2, 18 * Math.cos(yaw)], [0.0, 0.4, 0.0]);
              PARTS.welded_left_rail.visible = true;
              PARTS.welded_left_rail.position.set(-ex, 0, 0);
              PARTS.welded_right_rail.visible = true;
              PARTS.welded_right_rail.position.set(ex, 0, 0);
              PARTS.welded_cross_members.visible = true;
            } else if (t < 12.2) {
              // 后半拍：反例隐藏，一整块布满加强筋与减震塔的一体化压铸铝底盘居中霸气登场！
              useThree = true;
              const p = seg(t, 6.2, 12.2);
              const yaw = lerp(-0.42, 0.36, E.io3(p));
              setOrtho(5.0, [18 * Math.sin(yaw), 11.4, 18 * Math.cos(yaw)], [0.0, 0.55, 0.0]);
              PARTS.gigacast_chassis_one.visible = true;
            }
          }

          if (t < 6.2) {
            const pBad = snappyWindow(f, Math.round(2.4 * FPS), Math.round(6.0 * FPS));
            if (pBad.a > 0.01) {
              // 焊点红圈闪烁标记
              for (const [wx, wy] of [[-2.0, -2.0], [2.0, -2.0], [-2.0, 0.7], [2.0, 0.7], [-2.0, 2.0], [2.0, 2.0]]) {
                const [sx, sy] = projCQ(wx, wy, 0.65);
                const pulse = 0.5 + 0.5 * Math.sin(t * 22.0 + wx * 3.0);
                fr.circle(sx, sy, 14, { color: '#FF6048', w: 3.0, a: pBad.a * pulse, glow: 10 });
              }
              drawFormulaPill(fr, W * 0.5, 164, '传统拼焊底盘：70+ 冲压零件 · 1,600 焊点 · 效率低重量大', 'Traditional Stamped Frame: 70+ Parts · 1,600 Spot Welds', pBad, { color: '#FF7E6B', fill: '#261210' });
            }
          } else if (t < 12.2) {
            const pOk = snappyWindow(f, Math.round(7.2 * FPS), Math.round(12.0 * FPS));
            drawFormulaPill(fr, W * 0.5, 164, '9,000 吨一体化压铸：0.05 秒闪电成型 · 70 零件合 1 整块！', '9,000-Ton Giga-Casting: 0.05 s Shot · 70 Parts Into 1!', pOk, { color: '#8CF0C4', fill: '#0F221A' });
          } else {
            const pT = fade(t, 12.2, 15.0, 0.35, 0.45);
            fr.g({ a: pT }, () => {
              fr.text(L('高压压铸与一体化压铸', 'GIGA-CASTING (HPDC)'), W * 0.5, 442, {
                font: 'serif', size: isEN() ? 104 : 126, track: isEN() ? 6 : 10, color: '#FFE49A', shadow: 0.9, shadowY: 6,
              });
              fr.line(W * 0.5 - 350, 548, W * 0.5 + 350, 548, { color: '#D2A658', w: 2.2, a: 0.80 });
              fr.text(L('0.05 秒三段压射 · 50 mbar 高真空 · 免热处理铝合金', '0.05 s 3-Stage Shot · 50 mbar Vacuum · Heat-Free Aluminum'), W * 0.5, 614, {
                font: 'sansm', size: isEN() ? 33 : 39, track: 2, color: '#E2D6C2', shadow: 0.72,
              });
            });
          }
        }, 0.0, 0.35);

        /* ==================== 第 1 层 (15.0 - 34.0s): 冷室高压压铸机六大组件爆炸拆解 ==================== */
        scene(fr, t, 15.0, 34.0, (_lt, sk) => {
          fr.sfx(16.0, 'witness_tick', { pan: -0.4 });
          fr.sfx(17.0, 'witness_tick', { pan: 0.4 });
          fr.sfx(18.0, 'witness_tick', { pan: -0.4 });
          fr.sfx(19.0, 'witness_tick', { pan: 0.4 });
          fr.sfx(20.0, 'witness_tick', { pan: 0.0 });
          fr.sfx(24.8, 'hinge_slide', {});
          fr.sfx(29.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 1, '冷室高压压铸机构造', 'Cold-Chamber HPDC Press', '', '', sk);

          const openP = (t < 24.6) ? 0.55 : lerp(0.55, 0.95, E.io3(seg(t, 24.6, 30.2)));
          const yaw = lerp(0.42, 0.18, seg(t, 15.0, 34.0));

          if (need3D) {
            useThree = true;
            setOrtho(6.4, [21 * Math.sin(yaw), 9.2, 21 * Math.cos(yaw)], [-0.6, 0.5, 0.0]);
            PARTS.hpdc_cover_die.visible = true;
            PARTS.hpdc_cover_die.position.set(-openP, 0, 0);
            PARTS.hpdc_ejector_die.visible = true;
            PARTS.hpdc_ejector_die.position.set(openP, 0, 0);
            PARTS.hpdc_shot_sleeve.visible = true;
            PARTS.hpdc_shot_sleeve.position.set(-openP, 0, 0);
            PARTS.hpdc_plunger_rod.visible = true;
            PARTS.hpdc_plunger_rod.position.set(-openP + 0.6 * seg(t, 15.0, 24.0), 0, 0);
            PARTS.hpdc_cast_part.visible = true;
            PARTS.hpdc_vacuum_valve.visible = true;
          }

          if (t < 24.6) {
            const p1 = snappyWindow(f, Math.round(16.0 * FPS), Math.round(24.3 * FPS));
            const p2 = snappyWindow(f, Math.round(17.0 * FPS), Math.round(24.3 * FPS));
            const p3 = snappyWindow(f, Math.round(18.0 * FPS), Math.round(24.3 * FPS));
            const p4 = snappyWindow(f, Math.round(19.0 * FPS), Math.round(24.3 * FPS));
            const p5 = snappyWindow(f, Math.round(20.0 * FPS), Math.round(24.3 * FPS));

            const [vx, vy] = projCQ(0.0, 0.0, 3.65);
            const [cx, cy] = projCQ(-2.6 - openP, 0.0, 2.3);
            const [ex, ey] = projCQ(2.6 + openP, 0.0, 2.2);
            const [px, py] = projCQ(-6.4 - openP, 0.0, -1.35);
            const [ax, ay] = projCQ(0.0, -0.5, -0.35);

            drawBareLeader(fr, cx, cy, 420, 200, '固定定模 (Cover Die)', 'Fixed Cover Die', p1, { align: 'r', color: '#C8D6E6' });
            drawBareLeader(fr, vx, vy, 1420, 180, '顶置高真空排气阀', 'Top Vacuum Valve', p2, { align: 'l', color: '#8EF0FF' });
            drawBareLeader(fr, ex, ey, 1465, 360, '可滑动动模 (Ejector Die)', 'Movable Ejector Die', p3, { align: 'l', color: '#C8D6E6' });
            drawBareLeader(fr, px, py, 440, 775, '压射料筒 + 铜合金冲头', 'Shot Sleeve & Plunger', p4, { align: 'r', color: '#FFA874' });
            drawBareLeader(fr, ax, ay, 1340, 795, '一体成型铝合金压铸件', 'One-Piece Cast Aluminum Part', p5, { align: 'l', color: '#FFD479' });
          } else {
            const pOp = snappyWindow(f, Math.round(25.2 * FPS), Math.round(33.5 * FPS));
            const [ax, ay] = projCQ(2.5 + openP, 0.0, 0.4);
            drawForceArrow(fr, ax + 20, ay, ax + 140, ay, '#8CF0C4', pOp.a, 5.0);
            drawFormulaPill(fr, W * 0.5, 168, '数千吨锁模成型 → 极速开模顶出整块高强铝结构件', '9,000-Ton Clamp → Rapid Ejection of Structural Aluminum', pOp, { color: '#8CF0C4', fill: '#0F221A' });
          }
        }, 0.35, 0.35);

        /* ==================== 第 2 层 (34.0 - 58.0s): 180° 剖面三段式压射曲线 ==================== */
        scene(fr, t, 34.0, 58.0, (_lt, sk) => {
          fr.sfx(35.0, 'vacuum_pull', { dur: 2.8 });
          fr.sfx(40.0, 'hinge_slide', {});
          fr.sfx(45.2, 'shot_blast', { dur: 2.2 });
          fr.sfx(51.4, 'caliper_ping', { pitch: 'G6' });
          fr.sfx(54.8, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 2, '三段式高压压射物理', '3-Stage Shot Profile', '180° 放大剖面', '180° Side Cutaway', sk);

          // 三段精确进度：慢压射 (39.6-44.8) -> 闪电充填 (44.8-46.8) -> 100 MPa 增压补缩 (51.0-57.6)
          const pSlow = seg(t, 39.6, 44.8);
          const pFast = seg(t, 44.8, 46.8);
          const pHold = seg(t, 51.0, 57.6);
          const plungerDx = lerp(0.0, 2.35, E.io3(pSlow)) + lerp(0.0, 1.78, E.out3(pFast));
          const cavFill = E.out3(pFast);

          if (need3D) {
            useThree = true;
            setOrtho(5.15, [0.0, 2.25, 22.0], [0.0, 2.05, 0.0]);
            PARTS.ortho_die_frame.visible = true;
            PARTS.ortho_plunger_piston.visible = true;
            PARTS.ortho_plunger_piston.position.set(plungerDx, 0, 0);

            // 铝液料筒段随冲头向右压缩，右端始终紧贴浇口不断裂！
            const slugScale = clamp(1.0 - plungerDx / 4.35, 0.08, 1.0);
            PARTS.ortho_molten_slug.visible = true;
            PARTS.ortho_molten_slug.scale.set(slugScale, 1, 1);
            // 原中心 x=-1.95, 右端 x=+0.05 -> 保持右端固定在 x=+0.15
            PARTS.ortho_molten_slug.position.set(0.15 - (-1.95 + 2.0 * slugScale) - 1.95 * (1.0 - slugScale), 0, 0);

            if (cavFill > 0.01) {
              PARTS.ortho_molten_cavity.visible = true;
              PARTS.ortho_molten_cavity.scale.set(1, 1, Math.max(0.04, cavFill));
              PARTS.ortho_molten_cavity.position.set(0, 0, (1.0 - cavFill) * 1.82);
            }
            moltenGlow.position.set(1.5, 2.2, 2.0);
            moltenGlow.intensity = 5.5 + 3.0 * pHold;
          }

          // X-Ray 深腔高对比轮廓：让尚未充满的深灰型腔、薄浇口与顶排气道一目了然！
          const [cL, cTop] = projCQ(0.65, -0.25, 4.02);
          const [cR, cBot] = projCQ(3.85, -0.25, 1.78);
          const [gL, gTop] = projCQ(0.20, -0.25, 1.85);
          const [gR, gBot] = projCQ(0.90, -0.25, 1.40);
          const [vL, vTop] = projCQ(2.05, -0.25, 4.60);
          const [vR] = projCQ(2.55, -0.25, 4.60);
          const emptyH = (cBot - cTop) * (1.0 - cavFill);
          if (emptyH > 3) {
            fr.rect(cL, cTop, cR - cL, emptyH, { fill: '#17130F', a: 0.78 });
          }
          if (cavFill < 0.08) {
            fr.rect(gL, gTop, gR - gL, gBot - gTop, { fill: '#17130F', a: 0.78 });
          }
          fr.rect(vL, vTop, vR - vL, cTop - vTop, { fill: '#17130F', a: 0.78 });
          fr.rect(cL, cTop, cR - cL, cBot - cTop, { color: '#9BB0C8', w: 2.2, a: 0.85 });

          const [plX, plY] = projCQ(-4.6 + plungerDx, -0.2, 1.05);
          const [vtX, vtY] = projCQ(2.3, -0.2, 4.60);
          const [cvX, cvY] = projCQ(2.25, -0.2, 2.95);

          // 顶部真空抽气蓝色吸力箭头 (34.4-45.5s)，移到模具上方暗区绝不压灰钢！
          if (t < 45.5) {
            const vA = fade(t, 34.6, 45.2, 0.3, 0.3);
            drawForceArrow(fr, vtX, vtY + 6, vtX, vtY - 76, '#8EF0FF', vA, 4.6);
            drawBareLeader(fr, vtX, vtY - 38, 1345, 224, '抽真空排气 (< 50 mbar)', 'Vacuum Vent (< 50 mbar)', { a: vA, s: 1, p: 1 }, { align: 'l', color: '#8EF0FF', size: isEN() ? 31 : 34 });
          }

          // 增压阶段压力波纹 (51.0+)
          if (t >= 51.0) {
            const hA = fade(t, 51.0, 57.6, 0.25, 0.3);
            drawForceArrow(fr, plX - 155, plY, plX - 45, plY, '#FF8450', hA, 5.6);
            const rWave = lerp(35, 165, ((t - 51.0) * 1.4) % 1.0);
            fr.circle(cvX, cvY, rWave, { color: '#FFD479', w: 3.4, a: hA * (1 - rWave / 170) });
          }

          // 顶部暗色区动态三段药丸（清晰无遮挡！）
          if (t < 39.6) {
            drawFormulaPill(fr, W * 0.5, 148, '压射准备：680 °C 铝液入筒 + 高真空阀先行抽空模腔', 'Prep: 680 °C Aluminum Poured + Vacuum Evacuates Cavity', snappyWindow(f, Math.round(34.6 * FPS), Math.round(39.5 * FPS)), { color: '#8EF0FF', fill: '#0D2228' });
          } else if (t < 44.8) {
            drawFormulaPill(fr, W * 0.5, 148, '① 慢压射 (0.2 m/s)：平稳排空料筒空气，严防翻浪卷气', '① Slow Shot (0.2 m/s): Calm Push Prevents Air Entrapment', snappyWindow(f, Math.round(39.8 * FPS), Math.round(44.7 * FPS)), { color: '#FFD479', fill: '#1F170F' });
          } else if (t < 51.0) {
            drawFormulaPill(fr, W * 0.5, 148, '② 闪电充填 (0.05 s)：50 m/s 飙满薄壁，跑赢凝固死线！', '② Fast Fill (0.05 s): 50 m/s Gate Blast Beats Freezing!', snappyWindow(f, Math.round(45.0 * FPS), Math.round(50.9 * FPS)), { color: '#FF9E58', fill: '#24140D' });
          } else {
            drawFormulaPill(fr, W * 0.5, 148, '③ 增压补缩 (100 MPa)：千倍大气压死死压实内部缩孔！', '③ Intensification (100 MPa): Crushes Shrinkage Voids Solid!', snappyWindow(f, Math.round(51.2 * FPS), Math.round(57.5 * FPS)), { color: '#8CF0C4', fill: '#0F221A' });
          }

          // 左侧完全独立在模具左侧暗区的遥测看板（x=42..422，零重叠！）
          const pDash = snappyWindow(f, Math.round(39.8 * FPS), Math.round(57.5 * FPS));
          const speedStr = t < 44.8 ? '0.2 m/s' : (t < 51.0 ? '6.5 m/s' : '0.0 m/s');
          const pressStr = t < 44.8 ? '8 MPa' : (t < 51.0 ? '45 MPa' : '105 MPa');
          fr.g({ a: pDash.a }, () => {
            const bx = 42, by = 278, bw = isEN() ? 380 : 368, bh = 204;
            fr.rect(bx, by, bw, bh, { r: 18, fill: '#1A140E', a: 0.92 });
            fr.rect(bx, by, bw, bh, { r: 18, color: '#D2A658', w: 2.2 });
            fr.text(L('压射实时遥测', 'Shot Telemetry'), bx + 22, by + 36, { font: isEN() ? 'sansm' : 'serif', size: 30, align: 'l', color: '#FFE094' });
            fr.line(bx + 20, by + 62, bx + bw - 20, by + 62, { color: '#786240', w: 1.4, a: 0.65 });
            fr.text(L(`冲头速度：${speedStr}`, `Plunger: ${speedStr}`), bx + 22, by + 100, { font: 'mono', size: 28, align: 'l', color: '#FFAE52' });
            fr.text(L(`增压压力：${pressStr}`, `Press:   ${pressStr}`), bx + 22, by + 142, { font: 'mono', size: 28, align: 'l', color: '#8CF0C4' });
            fr.text(L('铝液温度：680 °C', 'Melt:    680 °C'), bx + 22, by + 182, { font: 'mono', size: 27, align: 'l', color: '#D4C8B4' });
          });
        }, 0.35, 0.35);

        /* ==================== 第 3 层 (58.0 - 84.0s): 普通压铸气孔 vs 高真空一体化致密金相 ==================== */
        scene(fr, t, 58.0, 84.0, (_lt, sk) => {
          fr.sfx(60.0, 'blister_pop', { dur: 2.0 });
          fr.sfx(64.4, 'warn_impact', {});
          fr.sfx(70.4, 'vacuum_pull', { dur: 2.4 });
          fr.sfx(77.2, 'confirm_chime', {});
          if (collecting) return;

          drawLayerHUD(fr, 3, '普通压铸 vs 高真空一体化', 'Air Pores vs. High-Vacuum', '壁厚切面对比', 'Wall Cross-Section', sk);

          if (need3D) {
            useThree = true;
            setOrtho(4.65, [0.0, 1.4, 20.0], [0.0, 1.35, 0.0]);
            PARTS.micro_porous_wall.visible = true;
            PARTS.micro_porous_wall.position.set(-3.45, 0, 0.0);
            PARTS.micro_dense_wall.visible = true;
            PARTS.micro_dense_wall.position.set(3.45, 0, 0.0);
          }

          const [lx, ly] = projCQ(-3.45, 0, 1.4);
          const [rx, ry] = projCQ(3.45, 0, 1.4);
          const pL = snappyPop(f, Math.round(59.0 * FPS));
          const pR = snappyPop(f, Math.round(70.4 * FPS));

          fr.g({ a: pL.a }, () => {
            fr.text(L('普通压铸 (未抽真空)', 'Standard HPDC (No Vacuum)'), lx, 188, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FF9478', shadow: 0.88 });
            fr.text(L('卷气微孔多 · 500 °C 烤炉鼓泡', 'Trapped Air Pores · Blisters in T6'), lx, 240, { font: 'sansm', size: isEN() ? 30 : 34, color: '#E8D8C4', shadow: 0.85 });
            if (t >= 63.6) {
              const pE = snappyPop(f, Math.round(63.6 * FPS));
              fr.circle(lx + 24, ly - 15, 62 * pE.s, { color: '#FF5440', w: 4.0, a: pE.a, glow: 12 });
            }
            fr.text(L('× 严禁焊接与 T6 固溶热处理', '× Cannot Weld or T6 Heat-Treat'), lx, 768, { font: 'sansm', size: isEN() ? 31 : 35, color: '#FF8470', shadow: 0.88 });
          });

          fr.g({ a: pR.a }, () => {
            fr.text(L('高真空一体化压铸 (<50 mbar)', 'High-Vacuum Giga-Cast'), rx, 188, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#8CF0C4', shadow: 0.88 });
            fr.text(L('气孔率暴降 95% · 组织致密', 'Porosity −95% · Dense Structure'), rx, 240, { font: 'sansm', size: isEN() ? 30 : 34, color: '#E8D8C4', shadow: 0.85 });
            fr.text(L('✓ 配免热处理合金 · 高强韧可焊', '✓ Heat-Free Alloy · Strong & Weldable'), rx, 768, { font: 'sansm', size: isEN() ? 31 : 35, color: '#8CF0C4', shadow: 0.88 });
            if (t >= 77.2) {
              const pc = snappyPop(f, Math.round(77.2 * FPS));
              drawCheck(fr, rx + (isEN() ? 220 : 285), 188, 20, '#7CE6B8', pc.a);
            }
          });
        }, 0.35, 0.35);

        /* ==================== 第 4 层 (84.0 - 110.0s): 冷室 vs 热室 + 四大优势 ==================== */
        scene(fr, t, 84.0, 110.0, (_lt, sk) => {
          fr.sfx(84.8, 'step_chime', { idx: 0, pan: -0.4 });
          fr.sfx(88.2, 'step_chime', { idx: 3, pan: 0.4 });
          fr.sfx(97.6, 'caliper_ping', { pitch: 'C6', pan: -0.4 });
          fr.sfx(99.2, 'caliper_ping', { pitch: 'E6', pan: 0.4 });
          fr.sfx(100.8, 'caliper_ping', { pitch: 'G6', pan: -0.4 });
          fr.sfx(102.4, 'confirm_chime', { pan: 0.4 });
          if (collecting) return;

          const isFam = (t < 97.2);
          drawLayerHUD(
            fr, 4,
            isFam ? '冷室 vs 热室压铸选型' : '高压压铸四大优势',
            isFam ? 'Cold vs. Hot Chamber' : '4 Core HPDC Strengths',
            '', '', sk
          );

          if (isFam) {
            const cols2 = [
              {
                cx: 525, trig: 84.8, col: '#FFD479',
                cnT: '热室压铸 (Hot-Chamber)', enT: 'Hot-Chamber HPDC',
                cnM: '鹅颈压射系统长期浸在熔炉里', enM: 'Gooseneck stays submerged in melt pot',
                cnA: '适用：低熔点锌合金 / 镁合金 (< 450 °C)', enA: 'Alloys: Low-melt Zinc / Magnesium (< 450 °C)',
                cnP: '节拍极快（3–10 秒/模），适合拉链扣、锁具、小齿轮', enP: 'Ultra-fast cycle (3–10 s): zippers, locks, tiny gears',
              },
              {
                cx: 1395, trig: 88.2, col: '#8CF0C4',
                cnT: '冷室压铸 (Cold-Chamber)', enT: 'Cold-Chamber HPDC',
                cnM: '熔炉分离，每模勺取 680 °C 铝液进独立冷料筒', enM: 'Separate furnace; ladle doses 680 °C aluminum per shot',
                cnA: '适用：高熔点铝合金 / 铜合金 (680–950 °C)', enA: 'Alloys: High-melt Aluminum / Brass (680–950 °C)',
                cnP: '防铝液高温腐蚀钢料筒，汽车底盘与电机壳唯一方案', enP: 'Prevents steel erosion—the ONLY choice for EV frames',
              },
            ];
            cols2.forEach((c) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 800, ch = 530, cy = 485;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A140E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: c.col, w: 2.4 });
                fr.text(L(c.cnT, c.enT), 0, -196, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 40 : 44, color: c.col });
                fr.line(-cw * 0.43, -142, cw * 0.43, -142, { color: '#786240', w: 1.5, a: 0.65 });
                fr.text(L(c.cnM, c.enM), 0, -56, { font: 'sansm', size: isEN() ? 27 : 33, color: '#F6EEE2' });
                fr.rect(-cw * 0.42, 16, cw * 0.84, 78, { r: 14, fill: '#261D13', color: c.col, w: 1.8 });
                fr.text(L(c.cnA, c.enA), 0, 55, { font: 'sansm', size: isEN() ? 26 : 31, color: c.col });
                fr.text(L(c.cnP, c.enP), 0, 174, { font: 'sansm', size: isEN() ? 26 : 31, color: '#D8CEBC' });
              });
            });
          } else {
            const advs = [
              { cx: 525, cy: 315, trig: 97.6,  tag: '01', cnT: '0.05 秒闪电薄壁成型', enT: '0.05 s Thin-Wall Fill', cnD: '50 m/s 高压喷射，轻松压出 1.5–2.5 mm 复杂筋网', enD: '50 m/s injection forms 1.5–2.5 mm ribbed shells', cnS: '重力铸造根本填不满的极薄特征', enS: 'Impossible for slow gravity casting', col: '#FFD479' },
              { cx: 1395, cy: 315, trig: 99.2, tag: '02', cnT: '70 合 1 极致减重降本', enT: '70-Into-1 Consolidation', cnD: '砍掉 70 套冲压模与 1,600 焊点，车身刚度飙升', enD: 'Replaces 70 dies & 1,600 welds with rigid frame', cnS: '产线占地缩小 40% · 减重 15–20%', enS: '40% smaller factory · 15–20% lighter', col: '#8CF0C4' },
              { cx: 525, cy: 645, trig: 100.8, tag: '03', cnT: '10 万模次极致规模经济', enT: 'Mass-Production King', cnD: '每 60–90 秒出一件汽车大底盘，大批量单价极低', enD: '1 full EV frame every 60–90 s at rock-bottom unit cost', cnS: '适合年产 5 万件以上的超级爆品', enS: 'Unbeatable above 50,000 parts/year', col: '#FFA874' },
              { cx: 1395, cy: 645, trig: 102.4, tag: '04', cnT: '免热处理合金一步到位', enT: 'Heat-Free Tough Alloys', cnD: '高真空配专用铝硅合金，省去易变形的 T6 淬火', enD: 'Vacuum + custom Al-Si alloy skips warping T6 ovens', cnS: '尺寸精度 ±0.5 mm · 直接总装上车', enS: 'High precision straight to car assembly', col: '#9EE6F8' },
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
                fr.text(L(a.cnD, a.enD), -cw * 0.5 + 48, 36, { font: 'sansm', size: isEN() ? 31 : 34, align: 'l', color: '#E8DEC8' });
                drawCheck(fr, -cw * 0.5 + 62, 98, 18, a.col, pop.a);
                fr.text(L(a.cnS, a.enS), -cw * 0.5 + 98, 98, { font: 'sansm', size: isEN() ? 31 : 34, align: 'l', color: a.col });
              });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 5 层 (110.0 - 128.0s): 两大压铸致命坑（冷隔欠铸 + 孤立厚壁热节缩孔） ==================== */
        scene(fr, t, 110.0, 128.0, (_lt, sk) => {
          fr.sfx(110.6, 'warn_impact', {});
          fr.sfx(116.0, 'confirm_chime', {});
          fr.sfx(119.8, 'hinge_slide', {});
          fr.sfx(121.0, 'blister_pop', { dur: 1.8 });
          if (collecting) return;

          const isCold = (t < 119.6);
          drawLayerHUD(
            fr, 5,
            isCold ? '压铸坑 #1：冷隔与欠铸' : '压铸坑 #2：孤立热节缩孔',
            isCold ? 'Defect #1: Cold Shut' : 'Defect #2: Shrinkage Void',
            '结构失效剖析',
            'Failure Diagnostics',
            sk
          );

          if (isCold) {
            const isFixed = (t >= 115.6);
            const fillRatio = isFixed ? lerp(0.62, 1.0, E.out3(seg(t, 115.6, 116.8))) : 0.62;
            if (need3D) {
              useThree = true;
              setOrtho(5.15, [0.0, 2.25, 22.0], [0.0, 2.05, 0.0]);
              PARTS.ortho_die_frame.visible = true;
              PARTS.ortho_plunger_piston.visible = true;
              PARTS.ortho_plunger_piston.position.set(isFixed ? 4.10 : 3.20, 0, 0);
              PARTS.ortho_molten_cavity.visible = true;
              PARTS.ortho_molten_cavity.scale.set(1, 1, fillRatio);
              PARTS.ortho_molten_cavity.position.set(0, 0, (1.0 - fillRatio) * 1.82);
            }
            const [cL, cTop] = projCQ(0.65, -0.25, 4.02);
            const [cR, cBot] = projCQ(3.85, -0.25, 1.78);
            const emptyH = (cBot - cTop) * (1.0 - fillRatio);
            if (emptyH > 3) {
              fr.rect(cL, cTop, cR - cL, emptyH, { fill: '#17130F', a: 0.82 });
            }
            fr.rect(cL, cTop, cR - cL, cBot - cTop, { color: isFixed ? '#8CF0C4' : '#9BB0C8', w: 2.4, a: 0.90 });

            const pC = snappyWindow(f, Math.round(110.6 * FPS), Math.round(119.4 * FPS));
            const [tx, ty] = projCQ(2.25, -0.2, 3.65);
            fr.g({ a: pC.a }, () => {
              if (!isFixed) {
                fr.circle(tx, ty, 92 * pC.s, { color: '#FF5440', w: 4.4, glow: 14 });
                drawBareLeader(fr, tx + 65, ty - 18, 1370, 232, '末端未充满 / 提前冻出冷隔缝', 'Unfilled Tip / Frozen Cold Shut', pC, { align: 'l', color: '#FF8470', size: isEN() ? 31 : 34 });
                drawFormulaPill(fr, W * 0.5, 148, '模温过低或射速偏慢 → 铝液流到薄筋末端提前凝固欠铸！', 'Cold Die or Slow Shot → Metal Freezes Before Filling Thin Ribs!', pC, { color: '#FF7E6B', fill: '#261210' });
              } else {
                drawBareLeader(fr, tx + 65, ty - 18, 1370, 232, '✓ 50 m/s 高速一次满腔成型', '✓ 50 m/s Fast Fill — 100% Full!', pC, { align: 'l', color: '#8CF0C4', size: isEN() ? 31 : 34 });
                drawFormulaPill(fr, W * 0.5, 148, '正解：维持 220 °C 恒定模温 + 50 m/s 高速浇口一次冲满！', 'Fix: Hold 220 °C Die Temp + 50 m/s Gate Velocity!', pC, { color: '#8CF0C4', fill: '#0F221A' });
              }
            });
          } else {
            // Part B (119.6 - 128.0s): 孤立厚大热节 boss 中心拉出巨型缩孔！
            if (need3D) {
              useThree = true;
              setOrtho(4.45, [0.0, 1.5, 18.5], [0.0, 1.5, 0.0]);
              PARTS.defect_thick_boss.visible = true;
            }
            const pS = snappyWindow(f, Math.round(120.2 * FPS), Math.round(127.6 * FPS));
            const [hx, hy] = projCQ(0.0, 0.0, 1.75);
            const [wx, wy] = projCQ(-2.2, 0.0, 0.45);
            fr.g({ a: pS.a }, () => {
              fr.glow(hx, hy, 125, '#FF4428', 0.55 * pS.a);
              fr.circle(hx, hy, 96 * pS.s, { color: '#FF5440', w: 4.4, glow: 14 });
              drawBareLeader(fr, hx + 68, hy - 25, 1245, 315, '局部厚大热节最后凝固 → 缩孔！', 'Thick Hot-Spot Freezes Last → Void!', pS, { align: 'l', color: '#FF8470', size: isEN() ? 31 : 34 });
              drawBareLeader(fr, wx, wy, 520, 818, '均匀薄壁（先凝固补缩切断）', 'Thin Wall (Freezes First)', pS, { align: 'r', color: '#8EF0FF', size: isEN() ? 30 : 34 });
              drawFormulaPill(fr, W * 0.5, 166, '压铸黄金法则：全件保持 2.5–3.5 mm 均匀壁厚，厚柱必须掏空！', 'Golden Rule: Uniform 2.5–3.5 mm Walls — Core Out Thick Bosses!', pS, { color: '#FFD479', fill: '#1F170F' });
            });
          }
        }, 0.35, 0.35);

        /* ==================== 第 6 层 (128.0 - 143.0s): 三工艺对比表 + DFM 压铸三红线 ==================== */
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
          drawLayerHUD(fr, 6, isTbl ? '结构件工艺路线对比' : '压铸 DFM 三红线', isTbl ? 'Process Trade-Offs' : 'HPDC Design Red Lines', '', '', sk);

          if (isTbl) {
            const x0 = 110, x1 = 1810, y0 = 148, hdrH = 92, rowH = 126;
            const cols = [x0, 405, 875, 1345, x1];
            const headers = isEN()
              ? ['Factor', 'High-Press. HPDC', 'Gravity Casting', 'Stamped + Welded']
              : ['对比维度', '高压压铸 (HPDC)', '重力金属型铸造', '冲压 + 焊接拼装'];
            const rows = isEN() ? [
              ['Min Wall',   'Thin 1.5–3.5 mm',       'Thick ≥ 5 mm',        'Sheet 0.8–2.5 mm'],
              ['Cycle Time', 'Ultra-Fast 30–90 s',    'Slow 3–8 min',        'Multi-Step Weld Line'],
              ['Tool Cost',  'Very High (Mega Die)',  'Medium Die Cost',     'Many Progressive Dies'],
              ['Best Use',   'EV Frames / 3C Housings','Thick Subframes / Hubs','Low-Vol Body Panels'],
            ] : [
              ['最小壁厚', '极薄 1.5–3.5 mm 复杂筋', '较厚 ≥ 5 mm 实心件', '等厚钢板 0.8–2.5 mm'],
              ['生产节拍', '极快 30–90 秒/整件',    '较慢 3–8 分钟/件',   '多工序冲压+百台焊机'],
              ['模具投入', '极高（巨型热作钢模）',   '中等模具投入',       '需数十套独立冲压模'],
              ['最佳场景', '电车底盘 / 电机壳 / 3C', '厚重转向节 / 轮毂',  '传统多片钢板白车身'],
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
                cnT: '壁厚均匀杜绝热节', enT: 'Uniform Wall Thickness',
                cnB: '局部厚坨必出缩孔与气孔', enB: 'Thick bosses breed shrinkage voids',
                cnG: '全件 2.5–3.5 mm 厚柱必掏空', enG: 'Keep 2.5–3.5 mm; core out bosses',
              },
              {
                cx: 960, trig: 137.0,
                cnT: '必留 1.5° 脱模斜度', enT: 'Add 1.5° Draft Angles',
                cnB: '0° 直壁铝液粘模直接拉伤', enB: 'Zero draft galls & tears on eject',
                cnG: '内外侧留 1°–2° 斜度顺滑顶出', enG: '1°–2° draft ejects cleanly fast',
              },
              {
                cx: 1570, trig: 137.6,
                cnT: '根部大圆角防龟裂', enT: 'Generous R2+ Fillets',
                cnB: '尖角薄钢芯几千模就热裂报废', enB: 'Sharp steel cores heat-check fast',
                cnG: '根部给 R2–R3 延长模具寿命 3×', enG: 'R2–R3 fillets triple die lifespan',
              },
            ];
            cards.forEach((c, i) => {
              const pop = snappyPop(f, Math.round(c.trig * FPS));
              const cw = 540, ch = 550, cy = 478;
              fr.g({ at: [c.cx, cy], s: pop.s, a: pop.a }, () => {
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, fill: '#1A140E', a: 0.92 });
                fr.rect(-cw * 0.5, -ch * 0.5, cw, ch, { r: 24, color: '#D4A85C', w: 2.2 });
                fr.text(L(c.cnT, c.enT), 0, -214, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 35 : 40, color: '#FFE094' });

                fr.rect(-210, -145, 420, 145, { r: 12, fill: '#222630', color: '#685B48', w: 1.6 });
                if (i === 0) {
                  fr.rect(-162, -110, 324, 76, { r: 10, fill: '#143026', color: '#7CE6B8', w: 2.8 });
                  fr.text('t = 2.5–3.5 mm', 0, -72, { font: 'mono', size: 28, color: '#8CF0C4' });
                } else if (i === 1) {
                  fr.rect(-158, -110, 316, 76, { r: 10, fill: '#1B1812', color: '#FFD479', w: 2.8 });
                  fr.text('Draft ≥ 1.5°', 0, -72, { font: 'mono', size: 29, color: '#FFE094' });
                } else {
                  fr.rect(-155, -110, 310, 76, { r: 24, fill: '#152530', color: '#8EF0FF', w: 2.8 });
                  fr.text('Fillet R2–R3', 0, -72, { font: 'mono', size: 29, color: '#9EF2FF' });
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

          drawLayerHUD(fr, 7, '高压压铸速查表', 'Cheat Sheet', '', '', sk);

          const x0 = 115, x1 = 1805, xSplit = isEN() ? 460 : 475, y0 = 128, rowH = 98;
          const rows = isEN() ? [
            ['3-Stage Shot', 'Slow 0.2 m/s → Fast 0.05 s (50 m/s) → Intensify 100 MPa'],
            ['High Vacuum',  'Evacuate die < 50 mbar before shot → cuts gas porosity 95%'],
            ['Alloy Pick',   'Aluminum/EV frames use Cold-Chamber + heat-free Al-Si alloy'],
            ['Giga Value',   '70 stamped parts & 1,600 welds become 1 rigid cast frame'],
            ['2 Defects',    'Cold shut (cold die/slow fill) & Shrinkage (thick hot-spots)'],
            ['DFM Rules',    'Uniform 2.5–3.5 mm walls, 1.5° draft, generous R2+ fillets'],
          ] : [
            ['三段压射', '慢推 0.2 m/s 排气 → 0.05 秒闪电充填 → 100 MPa 增压补缩'],
            ['高真空破局', '压射前抽至 < 50 mbar 真空，气孔率狂降 95% 方可焊接'],
            ['冷热室选型', '低熔点锌用热室；680 °C 铝合金清一色采用冷室压铸机'],
            ['一体化威力', '70+ 冲压件与 1,600 焊点合为 1 整块，配免热处理合金'],
            ['两大死穴', '模温低/射速慢出冷隔欠铸；局部堆太厚出孤立热节缩孔'],
            ['DFM 铁律', '全件均匀壁厚 2.5–3.5 mm、留 1.5° 脱模斜度、根部给 R2+'],
          ];

          const pBox = snappyPop(f, Math.round(143.2 * FPS));
          fr.g({ a: pBox.a }, () => {
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, fill: '#1A140E', a: 0.92 });
            fr.rect(x0, y0, x1 - x0, 92 + 6 * rowH, { r: 24, color: '#D2A658', w: 2.4 });
            fr.rect(x0 + 2, y0 + 2, x1 - x0 - 4, 88, { r: 22, fill: '#2B2014', a: 0.88 });
            fr.text(L('核心项', 'Rule'), (x0 + xSplit) * 0.5, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, color: '#FFE094' });
            fr.text(L('记住这个（高压压铸与一体化压铸实战速查表）', 'Remember This — Giga-Casting & HPDC Field Guide'), xSplit + 44, y0 + 46, { font: isEN() ? 'sansm' : 'serif', size: isEN() ? 38 : 42, align: 'l', color: '#FFE094' });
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
