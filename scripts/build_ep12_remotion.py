#!/usr/bin/env python3
import concurrent.futures, json, math, os, shutil, subprocess, sys, time
sys.path.insert(0, "/content/v3_kit")
import v3_visual_kit as v3vis

REMOTION_APP = "/content/_ep12_laser_remotion_app"
NODE_BIN = "/content/remotion_env/node/bin"

CALLOUT_SPECS = {
    "shot01": [
        ("copper_nozzle", [ 410, -140], 0.08, "#F5B857", (0.961, 0.722, 0.341), "紫铜同轴喷嘴 · 18 bar 高压吹渣",    "Coaxial Copper Nozzle · 18 bar Jet"),
        ("focal_kerf",    [ 430,   35], 0.22, "#38BDF8", (0.220, 0.741, 0.973), "Ø0.10mm 亿瓦级焦点 (零接触汽化)", "Ø0.10mm 100-MW/cm² Focal Spot"),
        ("hero_part",     [-330, -110], 0.36, "#1FD18A", (0.122, 0.820, 0.541), "304 不锈钢氮气银白切口 ✓",         "Bright N₂-Cut 304 Stainless ✓"),
    ],
    "shot04": [
        ("optics_chamber", [-410,  -70], 0.07, "#38BDF8", (0.220, 0.741, 0.973), "准直+聚焦双镜腔 (水冷恒温)",       "Water-Cooled Collimator & Focus"),
        ("quartz_drawer",  [ 370,  -35], 0.22, "#F5B857", (0.961, 0.722, 0.341), "抽屉式下保护石英镜 (防飞溅)",     "Slide-Out Protective Quartz Window"),
        ("slat_bed",       [-230, -155], 0.38, "#1FD18A", (0.122, 0.820, 0.541), "锯齿紫铜剑栅台面 (防回返粘渣) ✓", "Copper-Tipped Sawtooth Slat Bed ✓"),
    ],
    "shot06": [
        ("pierce_lead", [-430, -135], 0.07, "#38BDF8", (0.220, 0.741, 0.973), "废料区高频脉冲穿孔 + 圆弧引线", "Scrap-Zone Pulse Pierce + Arc Lead"),
        ("nozzle_tip",  [ 395, -130], 0.20, "#F5B857", (0.961, 0.722, 0.341), "0.8mm 电容闭环随动锁高",        "0.8mm Capacitive Z-Locked Nozzle"),
        ("drop_slug",   [ 375,   25], 0.38, "#1FD18A", (0.122, 0.820, 0.541), "内孔废料顺剑栅脱落 · 成品零疤痕 ✓", "Clean Slug Drop · Scar-Free Edge ✓"),
    ],
    "shot11": [
        ("st1", [ 25, -210], 0.06, "#F5B857", (0.961, 0.722, 0.341), "① 冷轧 304 不锈钢原板",   "① Cold-Rolled 304 Blank"),
        ("st2", [  0,  195], 0.18, "#38BDF8", (0.220, 0.741, 0.973), "② 共边套料 + 0.4mm 微连", "② Common-Line Nest + Micro-Tabs"),
        ("st3", [  0, -205], 0.30, "#F5B857", (0.961, 0.722, 0.341), "③ 氮气银白零挂渣展开件",  "③ Burr-Free Bright Flat Part"),
        ("st4", [-35,  235], 0.44, "#1FD18A", (0.122, 0.820, 0.541), "④ 数控折弯精密立体支架 ✓", "④ CNC Press-Brake Bracket ✓"),
    ],
}

SHOT_SCENE_JSX = r'''import React, { useMemo } from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
};

const GOLD = '#F5B857';
const GOLD_BRIGHT = '#FFE29A';
const EMERALD = '#1FD18A';
const CYAN = '#38BDF8';
const RED_WARN = '#FF5E5E';
const CARD_BG = 'rgba(20, 16, 12, 0.93)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.65)';
const FONT_SANS = '"Noto Sans CJK SC", "Inter", system-ui, sans-serif';

const StarDustBackground = ({ frame }) => {
  const stars = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 64; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 24634.6345;
      arr.push({
        x: (s1 - Math.floor(s1)) * 1920,
        y: (s2 - Math.floor(s2)) * 1080,
        r: 1.2 + (i % 4) * 0.6,
        sp: 0.22 + (i % 5) * 0.08,
        ph: i * 0.9,
      });
    }
    return arr;
  }, []);

  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 42%, #1C1610 0%, #0E0B08 68%, #070504 100%)' }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {stars.map((st, idx) => {
          const yy = (st.y - frame * st.sp + 1080 * 4) % 1080;
          const xx = (st.x + Math.sin(frame * 0.015 + st.ph) * 14 + 1920) % 1920;
          const op = 0.20 + 0.44 * (0.5 + 0.5 * Math.sin(frame * 0.05 + st.ph));
          return <circle key={idx} cx={xx} cy={yy} r={st.r} fill="#F7C97E" opacity={op} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

const ChapterIndicator = ({ chapter, chapterTitle, lang, isOrtho, opacity }) => {
  const label = lang === 'en'
    ? chapterTitle
    : (chapter === 0 ? `序章 · ${chapterTitle}` : `第 ${chapter} 章 · ${chapterTitle}`);
  return (
    <div style={{
      position: 'absolute', top: 30, right: 44, opacity, fontFamily: FONT_SANS,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, zIndex: 30,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        background: 'rgba(18, 14, 10, 0.88)',
        border: `1.5px solid ${CARD_BORDER}`,
        borderRadius: 999, padding: '8px 20px',
      }}>
        <div style={{ display: 'flex', gap: 6 }}>
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} style={{
              width: idx === chapter ? 9 : 6,
              height: idx === chapter ? 9 : 6,
              borderRadius: '50%',
              background: idx === chapter ? GOLD_BRIGHT : 'rgba(245,184,87,0.3)',
            }} />
          ))}
        </div>
        <span style={{ color: '#FCE8C3', fontSize: 18, fontWeight: 800, letterSpacing: 0.6 }}>
          {label}
        </span>
      </div>
      {isOrtho && (
        <span style={{ color: 'rgba(245,184,87,0.78)', fontSize: 13, fontWeight: 700, paddingRight: 10 }}>
          {lang === 'en' ? 'Orthographic Engineering View' : '正交工程图解'}
        </span>
      )}
    </div>
  );
};

const SubtitleDock = ({ subWhite, subGold, goldAlpha, opacity, lang, reserveGoldSlot = false, goldOnlyLayer = false }) => {
  const isEn = lang === 'en';
  return (
    <div style={{
      position: 'absolute', bottom: 32, left: 0, right: 0, fontFamily: FONT_SANS,
      display: 'flex', justifyContent: 'center', opacity, zIndex: 40,
    }}>
      <div style={{
        background: goldOnlyLayer ? 'transparent' : 'rgba(12, 9, 7, 0.91)',
        border: goldOnlyLayer ? '1.6px solid transparent' : `1.6px solid rgba(245, 184, 87, ${0.32 + 0.42 * goldAlpha})`,
        borderRadius: 20, padding: isEn ? '13px 32px' : '14px 36px',
        maxWidth: 1660, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7,
        boxShadow: goldOnlyLayer ? 'none' : '0 10px 28px rgba(0,0,0,0.65)',
      }}>
        <div style={{
          color: '#F5F3EE', fontSize: isEn ? 25 : 29, fontWeight: 700, letterSpacing: 0.3,
          textAlign: 'center', opacity: goldOnlyLayer ? 0 : 1, whiteSpace: 'nowrap',
        }}>
          {subWhite}
        </div>
        {(subGold && (goldAlpha > 0.01 || reserveGoldSlot || goldOnlyLayer)) && (
          <div style={{
            fontSize: isEn ? 27 : 31, fontWeight: 900, letterSpacing: 0.4, textAlign: 'center',
            opacity: goldOnlyLayer ? 1 : (reserveGoldSlot ? 0 : goldAlpha),
            transform: `translateY(${goldOnlyLayer || reserveGoldSlot ? 0 : (1 - goldAlpha) * 6}px)`,
            background: 'linear-gradient(90deg, #FFE6A3 0%, #F5B857 55%, #FFD97D 100%)',
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', whiteSpace: 'nowrap',
          }}>
            {subGold}
          </div>
        )}
      </div>
    </div>
  );
};

const PillSpriteOnly = ({ label, color }) => (
  <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', background: 'transparent', fontFamily: FONT_SANS }}>
    <div style={{
      padding: '11px 24px', borderRadius: 999,
      background: 'rgba(15, 12, 9, 0.93)',
      border: `2.2px solid ${color || GOLD}`,
      boxShadow: `0 6px 18px rgba(0,0,0,0.65), 0 0 14px ${(color || GOLD)}44`,
      color: '#FFF8EA', fontSize: 23, fontWeight: 800, whiteSpace: 'nowrap', letterSpacing: 0.4,
    }}>
      {label}
    </div>
  </AbsoluteFill>
);

const CardsCompareBoard = ({ frame, fps, lang }) => {
  const isEn = lang === 'en';
  const cards = [
    {
      tag: isEn ? '✕ Mechanical Stamping Die' : '✕ 传统五金冲压模具',
      col: RED_WARN,
      metrics: isEn
        ? ['Tooling Cost: $20k–$80k per die', 'Lead Time: 3–6 weeks before 1st part', 'Design Change: Scrap entire steel die', 'Edge Quality: Rollover + 15% burr']
        : ['开模成本：单套钢模动辄 15～50 万元', '交付周期：等修模试模长达 3～6 周', '改图代价：改一个孔位整套模具报废', '断面特征：塌角明显 + 底部冲裁毛刺'],
    },
    {
      tag: isEn ? '✕ Plasma / Oxy-Fuel Cutting' : '✕ 火焰 / 等离子切割',
      col: RED_WARN,
      metrics: isEn
        ? ['Kerf Width: Wide 2.2 – 4.0 mm slot', 'Heat Zone: Large HAZ warps thin sheet', 'Tolerance: ±0.8 mm rough blanking', 'Post-Work: Heavy grinding of bottom dross']
        : ['割缝宽度：宽达 2.2～4.0 mm 伤材料', '热影响区：大片受热扭曲，薄板严重变形', '尺寸精度：±0.8 mm 粗放级下料', '二次返工：底部厚重挂渣需人工打磨'],
    },
    {
      tag: isEn ? '✓ Fiber Laser Cutting (Winner)' : '✓ 高功率光纤激光切割（破局）',
      col: GOLD,
      win: true,
      metrics: isEn
        ? ['Zero Tooling: Direct CAD/DXF to part!', 'Razor Kerf: 0.10 – 0.15 mm ultra-narrow', 'Precision: ±0.03 mm repeatability', 'Clean Edge: Bright N₂ weld-ready finish ✓']
        : ['零模具柔性：导入 CAD 图纸秒级开切！', '极窄割缝：仅 0.10～0.15 mm 省料极致', '定位精度：±0.03 mm 精密孔位直装', '免磨亮面：高压氮气银白切口直焊 ✓'],
    },
  ];
  return (
    <AbsoluteFill style={{ padding: '92px 86px 175px', fontFamily: FONT_SANS }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: isEn ? 36 : 40, fontWeight: 900, marginBottom: 28 }}>
        {isEn ? 'Sheet-Metal Blanking Showdown: Why Fiber Laser Dominates' : '钣金下料三大工艺硬核横评：光纤激光凭什么统领车间？'}
      </div>
      <div style={{ display: 'flex', gap: 28, flex: 1 }}>
        {cards.map((c, i) => {
          const sp = spring({ frame: frame - i * 10, fps, config: { damping: 16, stiffness: 120 } });
          return (
            <div key={i} style={{
              flex: 1, background: c.win ? 'rgba(34, 25, 14, 0.95)' : CARD_BG,
              border: `2.4px solid ${c.col}`, borderRadius: 24, padding: '30px 28px',
              transform: `translateY(${(1 - sp) * 36}px) scale(${0.96 + 0.04 * sp})`, opacity: sp,
              boxShadow: c.win ? '0 0 36px rgba(245,184,87,0.25)' : 'none',
              display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
            }}>
              <div>
                <div style={{ color: c.col, fontSize: isEn ? 25 : 28, fontWeight: 900, marginBottom: 24 }}>{c.tag}</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                  {c.metrics.map((m, k) => (
                    <div key={k} style={{
                      padding: '14px 16px', borderRadius: 14,
                      background: c.win ? 'rgba(245,184,87,0.10)' : 'rgba(255,255,255,0.04)',
                      color: '#F4EFE6', fontSize: isEn ? 20 : 22, fontWeight: 700,
                    }}>{m}</div>
                  ))}
                </div>
              </div>
              <div style={{
                padding: '12px 18px', borderRadius: 12, textAlign: 'center', fontWeight: 900, fontSize: 20,
                background: c.win ? 'rgba(31,209,138,0.18)' : 'rgba(255,94,94,0.14)',
                color: c.win ? EMERALD : RED_WARN,
              }}>
                {c.win ? (isEn ? '✓ 0-Tooling · ±0.03 mm · Instant Nesting' : '✓ 零模具 · ±0.03 mm · 任意异形秒切')
                       : (isEn ? '✕ High Cost or Heavy Thermal Distortion' : '✕ 模具昂贵死板 或 热变形挂渣严重')}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const OrthoBeamNozzle = ({ u, lang }) => {
  const isEn = lang === 'en';
  const beamP = smoothstep(0.02, 0.35, u);
  const gasP = smoothstep(0.28, 0.65, u);
  return (
    <AbsoluteFill style={{ padding: '84px 90px 170px', fontFamily: FONT_SANS }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: isEn ? 35 : 39, fontWeight: 900, marginBottom: 14 }}>
        {isEn ? 'Coaxial Optical Head Cutaway: 1064 nm Beam + 18-bar Assist Gas' : '光纤激光切割头正交剖面：双镜聚焦光路 + 18 bar 同轴高速气流'}
      </div>
      <svg width={1740} height={740} viewBox="0 0 1740 740">
        <rect x="650" y="30" width="280" height="430" rx="18" fill="#171B22" stroke="#5A6578" strokeWidth="3" />
        <polygon points="690,460 890,460 822,575 758,575" fill="#7C3F23" stroke="#F59E0B" strokeWidth="3" />
        <rect x="430" y="592" width="352" height="64" rx="4" fill="#3B424E" stroke="#94A3B8" strokeWidth="2.5" />
        <rect x="798" y="592" width="352" height="64" rx="4" fill="#3B424E" stroke="#94A3B8" strokeWidth="2.5" />
        <ellipse cx="790" cy="145" rx="96" ry="18" fill="rgba(56,189,248,0.32)" stroke={CYAN} strokeWidth="3" />
        <ellipse cx="790" cy="275" rx="96" ry="22" fill="rgba(56,189,248,0.36)" stroke={CYAN} strokeWidth="3" />
        <rect x="692" y="378" width="196" height="16" rx="4" fill="rgba(31,209,138,0.28)" stroke={EMERALD} strokeWidth="2.5" />
        <g opacity={beamP}>
          <polygon points="784,30 796,30 858,145 722,145" fill="rgba(255,94,58,0.38)" />
          <rect x="722" y="145" width="136" height="130" fill="rgba(255,120,68,0.34)" />
          <polygon points="722,275 858,275 794,598 786,598" fill="rgba(255,196,87,0.52)" />
          <circle cx="790" cy="602" r="11" fill="#FFF7D6" />
        </g>
        <g opacity={gasP} stroke={CYAN} strokeWidth="3.5" fill="none">
          <path d="M 600 435 L 705 435 L 766 568 L 776 705" strokeDasharray="10 6" />
          <path d="M 980 435 L 875 435 L 814 568 L 804 705" strokeDasharray="10 6" />
        </g>
        {gasP > 0.2 && (
          <g opacity={gasP}>
            <line x1="790" y1="645" x2="770" y2="725" stroke={GOLD_BRIGHT} strokeWidth="4" strokeLinecap="round" />
            <line x1="790" y1="645" x2="792" y2="732" stroke="#FF7849" strokeWidth="4" strokeLinecap="round" />
            <line x1="790" y1="645" x2="812" y2="722" stroke={GOLD_BRIGHT} strokeWidth="4" strokeLinecap="round" />
          </g>
        )}
        <g fontSize="22" fontWeight="800" fill="#F8F5EE">
          <line x1="886" y1="145" x2="1050" y2="145" stroke={CYAN} strokeWidth="2.2" />
          <text x="1065" y="153" fill={CYAN}>{isEn ? '① Collimating Lens (Parallel Beam)' : '① 准直透镜（发散光拉成平行光）'}</text>
          <line x1="886" y1="275" x2="1050" y2="275" stroke={CYAN} strokeWidth="2.2" />
          <text x="1065" y="283" fill={CYAN}>{isEn ? '② Focusing Lens (Condenses Energy)' : '② 聚焦透镜（高倍汇聚光斑能量）'}</text>
          <line x1="888" y1="386" x2="1050" y2="386" stroke={EMERALD} strokeWidth="2.2" />
          <text x="1065" y="394" fill={EMERALD}>{isEn ? '③ Protective Quartz Window (Spatter Shield)' : '③ 下保护石英镜（隔绝反渣保护主镜）'}</text>
          <line x1="858" y1="520" x2="1050" y2="520" stroke={GOLD} strokeWidth="2.2" />
          <text x="1065" y="528" fill={GOLD_BRIGHT}>{isEn ? '④ Copper Coaxial Nozzle + 18-bar Gas' : '④ 紫铜同轴喷嘴（光束+18 bar 高速气同出）'}</text>
          <line x1="790" y1="602" x2="540" y2="535" stroke={GOLD_BRIGHT} strokeWidth="2.4" />
          <rect x="85" y="495" width="455" height="68" rx="14" fill="rgba(36,26,14,0.95)" stroke={GOLD} strokeWidth="2" />
          <text x="110" y="537" fill={GOLD_BRIGHT}>{isEn ? 'Ø0.10 mm Spot · 10⁸ W/cm² ✓' : 'Ø0.10 mm 焦点 · 10⁸ W/cm² ✓'}</text>
        </g>
      </svg>
    </AbsoluteFill>
  );
};

const OrthoGasCompare = ({ u, lang }) => {
  const isEn = lang === 'en';
  const pL = smoothstep(0.05, 0.35, u);
  const pR = smoothstep(0.32, 0.65, u);
  return (
    <AbsoluteFill style={{ padding: '86px 86px 175px', fontFamily: FONT_SANS }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: isEn ? 35 : 39, fontWeight: 900, marginBottom: 22 }}>
        {isEn ? 'Assist Gas Physics: Exothermic O₂ Burning vs. High-Pressure N₂ Shielding' : '辅助气体物理机制对比：低压氧气助燃放热 vs 高压氮气纯物理吹熔'}
      </div>
      <div style={{ display: 'flex', gap: 34, flex: 1 }}>
        <div style={{ flex: 1, background: CARD_BG, border: `2.4px solid ${RED_WARN}`, borderRadius: 24, padding: 30, opacity: pL }}>
          <div style={{ color: RED_WARN, fontSize: 28, fontWeight: 900, marginBottom: 14 }}>
            {isEn ? 'Thick Carbon Steel + O₂ (3–6 bar Low Pressure)' : '厚碳钢 + 低压氧气 O₂（3～6 bar 化学助燃）'}
          </div>
          <svg width="740" height="310" viewBox="0 0 740 310">
            <rect x="90" y="135" width="245" height="115" fill="#374151" />
            <rect x="375" y="135" width="245" height="115" fill="#374151" />
            <rect x="327" y="135" width="8" height="115" fill="#111827" stroke={RED_WARN} strokeWidth="2" />
            <rect x="375" y="135" width="8" height="115" fill="#111827" stroke={RED_WARN} strokeWidth="2" />
            <polygon points="315,25 395,25 365,135 345,135" fill="rgba(255,94,94,0.35)" />
            <text x="120" y="90" fill="#FCA5A5" fontSize="22" fontWeight="800">Fe + ½O₂ → FeO + ΔH (60% Extra Heat!)</text>
            <text x="175" y="290" fill={RED_WARN} fontSize="22" fontWeight="800">
              {isEn ? '✕ Dark FeO Oxide Scale (Must Grind Before Weld)' : '✕ 切口残留黑色氧化皮（焊接/喷涂前必须打磨）'}
            </text>
          </svg>
          <div style={{ color: '#E5E7EB', fontSize: 21, fontWeight: 700, marginTop: 12 }}>
            {isEn ? 'Use Case: 8–30 mm Q235 Carbon Steel where high speed beats edge oxide.' : '适用：8～30 mm 厚碳钢下料，借铁氧燃烧放热提升切速，但边缘发黑氧化。'}
          </div>
        </div>

        <div style={{ flex: 1, background: 'rgba(28, 22, 14, 0.95)', border: `2.6px solid ${EMERALD}`, borderRadius: 24, padding: 30, opacity: pR }}>
          <div style={{ color: EMERALD, fontSize: 28, fontWeight: 900, marginBottom: 14 }}>
            {isEn ? 'Stainless / Aluminum + N₂ (18–22 bar Supersonic) ✓' : '不锈钢 / 铝合金 + 高压纯氮 N₂（18～22 bar 亮面切割）✓'}
          </div>
          <svg width="740" height="310" viewBox="0 0 740 310">
            <rect x="90" y="135" width="252" height="115" fill="#64748B" />
            <rect x="368" y="135" width="252" height="115" fill="#64748B" />
            <rect x="336" y="135" width="6" height="115" fill="#F8FAFC" />
            <rect x="368" y="135" width="6" height="115" fill="#F8FAFC" />
            <polygon points="325,25 385,25 360,260 350,260" fill="rgba(56,189,248,0.42)" />
            <text x="135" y="90" fill={CYAN} fontSize="22" fontWeight="800">100% Inert N₂ · Pure Laser Melting + Supersonic Purge</text>
            <text x="165" y="290" fill={EMERALD} fontSize="22" fontWeight="900">
              {isEn ? '✓ Mirror-Silver Oxide-Free Edge · Direct TIG/Laser Weld!' : '✓ 银白镜面零氧化黑边 · 下机直接氩弧焊/激光焊！'}
            </text>
          </svg>
          <div style={{ color: '#FEF3C7', fontSize: 21, fontWeight: 700, marginTop: 12 }}>
            {isEn ? 'Use Case: 304/316 Stainless, Aluminum, Brass — pure kinetic melt ejection.' : '适用：不锈钢、铝合金精密外观件，隔绝氧气纯靠激光熔化+高压氮气吹净。'}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OrthoFocusPos = ({ u, lang }) => {
  const isEn = lang === 'en';
  const items = [
    {
      title: isEn ? 'Zero Focus (f = 0 mm)' : '零焦点（f = 0 mm 贴上表面）',
      col: CYAN, waistY: 165, topW: 12, botW: 22,
      desc: isEn ? '1–3 mm Thin Sheet: Max surface irradiance for ultra-fast sprint cutting' : '适用 1～3 mm 薄板：表面功率密度最高，瞬间击穿高速飞切',
    },
    {
      title: isEn ? 'Positive Focus (f = +3~+5 mm)' : '正焦点（f = +3～+5 mm 悬于板上方）',
      col: GOLD, waistY: 95, topW: 28, botW: 18,
      desc: isEn ? 'Thick Carbon Steel + O₂: Wider top kerf feeds oxygen deep into plate' : '适用厚碳钢氧气切割：上表面光斑变宽，敞开进气口让氧气充分助燃',
    },
    {
      title: isEn ? 'Negative Focus (f = -2~-4 mm) ✓' : '负焦点（f = -2～-4 mm 压入板内部）✓',
      col: EMERALD, waistY: 225, topW: 22, botW: 28,
      desc: isEn ? 'Thick Stainless + N₂: Opens bottom kerf exit so 20-bar N₂ clears dross!' : '适用厚不锈钢/铝板氮气切割：焦点下沉撑开底部排渣口，根治下沿挂渣！',
    },
  ];
  return (
    <AbsoluteFill style={{ padding: '86px 84px 175px', fontFamily: FONT_SANS }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: isEn ? 35 : 39, fontWeight: 900, marginBottom: 22 }}>
        {isEn ? 'Focal Height Physics: Where You Place the Beam Waist Controls Dross' : '焦点正负位置玄机：束腰设在哪一层，直接决定厚板切口挂不挂渣！'}
      </div>
      <div style={{ display: 'flex', gap: 26, flex: 1 }}>
        {items.map((it, idx) => {
          const op = smoothstep(idx * 0.16, idx * 0.16 + 0.25, u);
          return (
            <div key={idx} style={{ flex: 1, background: CARD_BG, border: `2.2px solid ${it.col}`, borderRadius: 22, padding: 24, opacity: op }}>
              <div style={{ color: it.col, fontSize: 24, fontWeight: 900, marginBottom: 12 }}>{it.title}</div>
              <svg width="500" height="340" viewBox="0 0 500 340">
                <rect x="45" y="165" width={195 - it.topW * 0.5} height="110" fill="#3B424E" stroke="#94A3B8" strokeWidth="2" />
                <rect x={260 + it.topW * 0.5} y="165" width={195 - it.topW * 0.5} height="110" fill="#3B424E" stroke="#94A3B8" strokeWidth="2" />
                <polygon points={`185,25 315,25 256,${it.waistY} 244,${it.waistY}`} fill="rgba(245,184,87,0.34)" />
                <polygon points={`244,${it.waistY} 256,${it.waistY} ${250 + it.botW},320 ${250 - it.botW},320`} fill="rgba(245,184,87,0.28)" />
                <line x1="30" y1="165" x2="470" y2="165" stroke="rgba(255,255,255,0.35)" strokeDasharray="6 6" />
                <circle cx="250" cy={it.waistY} r="9" fill="#FFF7D6" stroke={it.col} strokeWidth="3" />
                <text x="270" y={it.waistY + 7} fill={it.col} fontSize="20" fontWeight="900">Focus Waist</text>
              </svg>
              <div style={{ color: '#F3EFE6', fontSize: 20, fontWeight: 700, lineHeight: 1.45 }}>{it.desc}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const OrthoCapacitive = ({ u, lang }) => {
  const isEn = lang === 'en';
  const scanX = 110 + 520 * smoothstep(0.05, 0.95, u);
  const warpY = 235 - 38 * Math.sin(((scanX - 110) / 520) * Math.PI);
  return (
    <AbsoluteFill style={{ padding: '86px 86px 175px', fontFamily: FONT_SANS }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: isEn ? 35 : 39, fontWeight: 900, marginBottom: 22 }}>
        {isEn ? 'Anti-Collision Z-Servo: Fixed Height Crash vs. 1000 Hz Capacitive Sensing' : '热翘曲防撞黑科技：定高切割撞头断切 vs 1000 Hz 电容闭环随动锁高'}
      </div>
      <div style={{ display: 'flex', gap: 32, flex: 1 }}>
        <div style={{ flex: 1, background: CARD_BG, border: `2.4px solid ${RED_WARN}`, borderRadius: 24, padding: 28 }}>
          <div style={{ color: RED_WARN, fontSize: 27, fontWeight: 900, marginBottom: 10 }}>
            {isEn ? '✕ Fixed Z-Height on Warped Sheet (Collision!)' : '✕ Z 轴定死高度：钢板热拱起 2mm 直接撞毁紫铜嘴！'}
          </div>
          <svg width="740" height="340" viewBox="0 0 740 340">
            <path d="M 80 240 Q 370 162 660 240 L 660 272 Q 370 194 80 272 Z" fill="#475569" stroke="#94A3B8" strokeWidth="2" />
            <line x1="80" y1="202" x2="660" y2="202" stroke={RED_WARN} strokeWidth="2.5" strokeDasharray="8 6" />
            <polygon points="340,115 400,115 380,206 360,206" fill="#9A3412" stroke={RED_WARN} strokeWidth="3" />
            <circle cx="370" cy="204" r="22" fill="rgba(255,94,94,0.45)" />
            <text x="200" y="318" fill={RED_WARN} fontSize="22" fontWeight="900">
              {isEn ? '✕ Tip Smashes Crest · Beam Defocuses in Trough' : '✕ 波峰撞碎喷嘴与陶瓷环 · 波谷严重离焦切不穿'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 1, background: 'rgba(28, 22, 14, 0.95)', border: `2.6px solid ${GOLD}`, borderRadius: 24, padding: 28 }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, marginBottom: 10 }}>
            {isEn ? '✓ Ceramic-Isolated Capacitive Closed Loop (d = 0.80 mm)' : '✓ 紫铜嘴-钢板平行板电容传感（C = εA/d 锁死 0.80 mm）'}
          </div>
          <svg width="740" height="340" viewBox="0 0 740 340">
            <path d="M 80 240 Q 370 162 660 240 L 660 272 Q 370 194 80 272 Z" fill="#475569" stroke="#CBD5E1" strokeWidth="2" />
            <g transform={`translate(${scanX - 370}, ${warpY - 220})`}>
              <rect x="344" y="88" width="52" height="26" rx="4" fill="#F8FAFC" stroke={CYAN} strokeWidth="2.5" />
              <polygon points="344,114 396,114 378,200 362,200" fill="#C2410C" stroke={GOLD_BRIGHT} strokeWidth="2.5" />
              <circle cx="370" cy="210" r="8" fill="none" stroke={EMERALD} strokeWidth="3" />
            </g>
            <rect x="145" y="282" width="460" height="44" rx="10" fill="rgba(31,209,138,0.16)" stroke={EMERALD} strokeWidth="2" />
            <text x="172" y="311" fill={EMERALD} fontSize="21" fontWeight="900">
              {isEn ? '✓ 1000 Hz Z-Servo · Gap = 0.80 ± 0.02 mm' : '✓ 1000 Hz 实时随动起伏 · 气隙恒定 0.80 ± 0.02 mm'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OrthoCornerPwm = ({ u, lang }) => {
  const isEn = lang === 'en';
  return (
    <AbsoluteFill style={{ padding: '86px 86px 175px', fontFamily: FONT_SANS }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: isEn ? 35 : 39, fontWeight: 900, marginBottom: 22 }}>
        {isEn ? 'Sharp Corner & Small-Part Survival: Velocity-Linked PWM + Micro-Tabs' : '90° 尖角防烧穿与防翘起：速度联动占空比（PWM）+ 0.4 mm 微连筋'}
      </div>
      <div style={{ display: 'flex', gap: 32, flex: 1 }}>
        <div style={{ flex: 1, background: CARD_BG, border: `2.4px solid ${RED_WARN}`, borderRadius: 24, padding: 28 }}>
          <div style={{ color: RED_WARN, fontSize: 27, fontWeight: 900, marginBottom: 14 }}>
            {isEn ? '✕ Constant 100% Power + Unheld Cutout' : '✕ 拐角恒定满功率 + 小零件全切透悬空'}
          </div>
          <svg width="740" height="330" viewBox="0 0 740 330">
            <polygon points="120,240 330,75 330,240" fill="#475569" stroke="#94A3B8" strokeWidth="2.5" />
            <circle cx="330" cy="82" r="28" fill="rgba(255,94,94,0.55)" stroke={RED_WARN} strokeWidth="3" />
            <g transform="translate(530, 165) rotate(-28)">
              <rect x="-75" y="-22" width="150" height="34" fill="#64748B" stroke={RED_WARN} strokeWidth="3" />
            </g>
            <text x="95" y="298" fill={RED_WARN} fontSize="21" fontWeight="900">
              {isEn ? '✕ Melted Corner Tip + Tipped Part Crashes Head!' : '✕ 减速热堆积烧塌尖角 + 小件掉进剑栅翘起撞刀头！'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 1, background: 'rgba(28, 22, 14, 0.95)', border: `2.6px solid ${EMERALD}`, borderRadius: 24, padding: 28 }}>
          <div style={{ color: EMERALD, fontSize: 27, fontWeight: 900, marginBottom: 14 }}>
            {isEn ? '✓ Speed-Linked PWM (P ∝ v) + 0.4 mm Micro-Joints' : '✓ 功率随速度线性下调（P ∝ v）+ 0.4 mm 微连筋锁件'}
          </div>
          <svg width="740" height="330" viewBox="0 0 740 330">
            <polygon points="120,240 335,70 335,240" fill="#64748B" stroke={GOLD_BRIGHT} strokeWidth="3" />
            <circle cx="335" cy="70" r="8" fill={EMERALD} />
            <rect x="445" y="135" width="210" height="84" rx="6" fill="#475569" stroke={CYAN} strokeWidth="3" />
            <rect x="538" y="129" width="24" height="12" fill={GOLD_BRIGHT} />
            <rect x="538" y="213" width="24" height="12" fill={GOLD_BRIGHT} />
            <text x="455" y="112" fill={GOLD_BRIGHT} fontSize="20" fontWeight="900">0.4 mm Micro-Tab ✓</text>
            <text x="105" y="298" fill={EMERALD} fontSize="21" fontWeight="900">
              {isEn ? '✓ Razor-Crisp 90° Corner + Zero Part Tip-Up!' : '✓ 90° 尖角清根锋利如刀 + 小件稳锁板面一掰即落！'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const DesignMatrixBoard = ({ frame, fps, lang }) => {
  const isEn = lang === 'en';
  const leftRows = isEn ? [
    '0.5 – 30 mm Carbon Steel, Stainless, Aluminum & Titanium sheet',
    'Hole Diameter D ≥ 1.0 × Plate Thickness T (clean pierce & contour)',
    'High-mix nested sheet metal, prototypes & common-line batch runs',
    'Precision brackets requiring ±0.03 mm accuracy & zero tooling wait',
  ] : [
    '0.5～30 mm 碳钢、不锈钢、铝合金、钛合金精密钣金下料',
    '最小孔径满足 D ≥ 1.0 × 板厚 T（避免穿孔热量集中爆孔）',
    '多品种小批量极速打样、异形共边套料（板材利用率 > 88%）',
    '要求 ±0.03 mm 孔位公差与氮气无氧化直焊断面的结构件',
  ];
  const rightRows = isEn ? [
    'PVC / Vinyl / PTFE Plastics — releases toxic Cl₂/HF gas that ruins lenses!',
    'Bare Copper / Silver / Gold on old lasers without back-reflection isolators',
    'Ultra-thick > 60 mm steel plates (waterjet or oxy-fuel is more economical)',
    '3D solid Milling pockets / blind holes (laser is a through-thickness cutter)',
  ] : [
    '严禁切 PVC 聚氯乙烯 / 氟塑料：释放剧毒氯气瞬间腐蚀昂贵光学镜片！',
    '无防回返隔离器的老机型裸切紫铜/金银：反射光原路倒灌烧毁光纤模块',
    '大于 60 mm 特厚板大批量粗下料：水刀或火焰切割综合成本更优',
    '盲槽、台阶孔等非贯通三维特征：激光属于贯通式热切割工艺',
  ];
  return (
    <AbsoluteFill style={{ padding: '88px 86px 175px', fontFamily: FONT_SANS }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: isEn ? 35 : 39, fontWeight: 900, marginBottom: 24 }}>
        {isEn ? 'Fiber Laser Selection Matrix: Sweet Spot vs. Shop-Floor Taboos' : '光纤激光切割工程选型矩阵：黄金适用窗口 vs 车间严禁红线'}
      </div>
      <div style={{ display: 'flex', gap: 32, flex: 1 }}>
        <div style={{ flex: 1, background: 'rgba(26, 22, 14, 0.95)', border: `2.5px solid ${EMERALD}`, borderRadius: 24, padding: 30 }}>
          <div style={{ color: EMERALD, fontSize: 28, fontWeight: 900, marginBottom: 20 }}>
            {isEn ? '✓ Golden Sweet Spot (Max ROI)' : '✓ 黄金适用窗口（闭眼上激光）'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {leftRows.map((r, i) => (
              <div key={i} style={{ padding: '16px 20px', borderRadius: 14, background: 'rgba(31,209,138,0.10)', color: '#F8F5EE', fontSize: 21, fontWeight: 700 }}>
                ✓ {r}
              </div>
            ))}
          </div>
        </div>
        <div style={{ flex: 1, background: CARD_BG, border: `2.5px solid ${RED_WARN}`, borderRadius: 24, padding: 30 }}>
          <div style={{ color: RED_WARN, fontSize: 28, fontWeight: 900, marginBottom: 20 }}>
            {isEn ? '✕ Strictly Forbidden / Poor Fit' : '✕ 盲目投产禁区（严防损机毁镜）'}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {rightRows.map((r, i) => (
              <div key={i} style={{ padding: '16px 20px', borderRadius: 14, background: 'rgba(255,94,94,0.10)', color: '#F8F5EE', fontSize: 21, fontWeight: 700 }}>
                ✕ {r}
              </div>
            ))}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SummaryTableBoard = ({ frame, fps, lang }) => {
  const isEn = lang === 'en';
  const rows = isEn ? [
    ['1. Focal Spot Energy', 'Ø0.10 mm · 10⁸ W/cm²', '1064 nm fiber beam melts metal instantaneously with zero tool wear'],
    ['2. Carbon Steel + O₂', '3–6 bar Low-Pressure O₂', 'Exothermic Fe+O₂ reaction boosts thick-plate speed (leaves oxide skin)'],
    ['3. Stainless / Al + N₂', '18–22 bar Pure N₂', 'Inert supersonic purge yields bright, weld-ready oxide-free silver edges'],
    ['4. Focus Offset Rule', '0 Thin · +f O₂ · -f N₂', 'Negative focus inside thick stainless opens bottom kerf dross-free'],
    ['5. Capacitive Z-Servo', '0.80 ± 0.02 mm @ 1 kHz', 'Ceramic-isolated copper tip tracks warped sheets without crashing'],
    ['6. Pierce & Corners', 'Scrap Pierce + P ∝ v PWM', 'Arc lead-in hides start mark; PWM + 0.4 mm micro-tabs save corners'],
    ['7. DFM & Safety Redline', 'Hole D ≥ 1.0T · No PVC!', 'Ban chlorine plastics; require optical back-reflection guard on copper'],
  ] : [
    ['1. 核心能量密度', 'Ø0.10 mm · 10⁸ W/cm²', '1064 nm 光纤激光无接触瞬时汽化金属，零刀具磨损'],
    ['2. 碳钢氧气切割', '3～6 bar 低压纯氧 O₂', '铁氧放热反应借火助燃切厚板，切口带深色氧化膜'],
    ['3. 不锈钢氮气亮面', '18～22 bar 高压纯氮 N₂', '惰性隔氧高速吹净熔池，断面银白免打磨直接焊接'],
    ['4. 正零负焦点口诀', '薄板 0 · 碳钢 +f · 不锈钢 -f', '负焦点深入厚板内部撑开下排渣口，彻底根治底部挂渣'],
    ['5. 电容随动防撞', '0.80 ± 0.02 mm (1000 Hz)', '陶瓷环隔离紫铜嘴实时测电容，板材翘曲自动跟随不撞头'],
    ['6. 穿孔与尖角控制', '废料穿孔 + 圆弧引线 + PWM', '拐角降占空比防烧角，细小件加 0.4 mm 微连筋防翘起'],
    ['7. 审图与安全红线', '孔径 D ≥ 1.0T · 严禁切 PVC', '聚氯乙烯氯气毁镜片；切紫铜高反件必配防回返光学隔离'],
  ];
  return (
    <AbsoluteFill style={{ padding: '76px 84px 172px', fontFamily: FONT_SANS }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: isEn ? 34 : 38, fontWeight: 900 }}>
          {isEn ? 'Fiber Laser Cutting — 7 Shop-Floor Golden Rules Cheat Sheet' : '光纤激光切割 · 7 条车间黄金铁律速查总表（建议截图收藏）'}
        </div>
        <div style={{ padding: '8px 20px', borderRadius: 999, background: 'rgba(245,184,87,0.18)', border: `1.5px solid ${GOLD}`, color: GOLD_BRIGHT, fontSize: 18, fontWeight: 800 }}>
          {isEn ? 'EP12 · DFM Reference' : 'EP12 · 工程师审图必备'}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 11, flex: 1 }}>
        {rows.map((r, i) => {
          const sp = spring({ frame: frame - i * 5, fps, config: { damping: 18, stiffness: 140 } });
          return (
            <div key={i} style={{
              display: 'grid', gridTemplateColumns: '320px 370px 1fr', alignItems: 'center', gap: 20,
              padding: '15px 24px', borderRadius: 14,
              background: i % 2 === 0 ? 'rgba(24, 19, 14, 0.94)' : 'rgba(18, 14, 10, 0.90)',
              border: '1.4px solid rgba(245,184,87,0.35)', opacity: sp, transform: `translateX(${(1 - sp) * 28}px)`,
            }}>
              <div style={{ color: GOLD_BRIGHT, fontSize: 21, fontWeight: 900 }}>{r[0]}</div>
              <div style={{ color: CYAN, fontSize: 21, fontWeight: 800 }}>{r[1]}</div>
              <div style={{ color: '#F3EFE6', fontSize: 20, fontWeight: 700 }}>{r[2]}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const ShotScene = ({ shot, lang = 'cn', hudVariant = 'full', pillLabel = '', pillColor = GOLD }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  if (hudVariant === 'pill_only') {
    return <PillSpriteOnly label={pillLabel} color={pillColor} />;
  }
  const u = frame / Math.max(1, durationInFrames - 1);
  const isEn = lang === 'en';
  const chTitle = isEn ? shot.chapter_en : shot.chapter_cn;
  const subW = isEn ? shot.sub_white_en : shot.sub_white_cn;
  const subG = isEn ? shot.sub_gold_en : shot.sub_gold_cn;
  const goldU = isEn ? (shot.gold_start_u_en ?? 0.45) : (shot.gold_start_u_cn ?? 0.45);
  const goldAlpha = hudVariant === 'hud_gold' ? 1 : (hudVariant === 'hud_pre' ? 0 : smoothstep(goldU, goldU + 0.05, u));
  const edgeFade = (hudVariant === 'hud_pre' || hudVariant === 'hud_gold')
    ? 1
    : smoothstep(0.0, 0.04, u) * (1 - smoothstep(0.95, 1.0, u));
  const board = shot.board || '';

  return (
    <AbsoluteFill style={{ background: shot.mode === '3d' ? 'transparent' : '#0B0907' }}>
      {shot.mode !== '3d' && <StarDustBackground frame={frame} />}
      {board === '2d_cards_compare' && <CardsCompareBoard frame={frame} fps={fps} lang={lang} />}
      {board === '2d_ortho_beam_nozzle' && <OrthoBeamNozzle u={u} lang={lang} />}
      {board === '2d_ortho_gas_compare' && <OrthoGasCompare u={u} lang={lang} />}
      {board === '2d_ortho_focus_pos' && <OrthoFocusPos u={u} lang={lang} />}
      {board === '2d_ortho_capacitive' && <OrthoCapacitive u={u} lang={lang} />}
      {board === '2d_ortho_corner_pwm' && <OrthoCornerPwm u={u} lang={lang} />}
      {board === '2d_design_matrix' && <DesignMatrixBoard frame={frame} fps={fps} lang={lang} />}
      {board === '2d_summary_table' && <SummaryTableBoard frame={frame} fps={fps} lang={lang} />}

      {hudVariant !== 'hud_gold' && (
        <ChapterIndicator chapter={shot.chapter} chapterTitle={chTitle} lang={lang} isOrtho={board.includes('ortho')} opacity={edgeFade} />
      )}
      <SubtitleDock
        subWhite={subW} subGold={subG} goldAlpha={goldAlpha} opacity={edgeFade} lang={lang}
        reserveGoldSlot={hudVariant === 'hud_pre'} goldOnlyLayer={hudVariant === 'hud_gold'}
      />
    </AbsoluteFill>
  );
};
'''

INDEX_JSX = r'''import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { ShotScene } from './ShotScene';

export const RemotionRoot = () => (
  <Composition
    id="ShotComp"
    component={ShotScene}
    durationInFrames={300}
    fps={60}
    width={1920}
    height={1080}
    defaultProps={{ shot: { id: 'shot01', mode: '3d', board: '3d_hero_hook', chapter: 0 }, lang: 'cn', hudVariant: 'full' }}
    calculateMetadata={({ props }) => ({
      durationInFrames: Math.max(2, props.shot?.frames || 300),
      fps: 60,
      width: props.hudVariant === 'pill_only' ? 960 : 1920,
      height: props.hudVariant === 'pill_only' ? 160 : 1080,
    })}
  />
);

registerRoot(RemotionRoot);
'''

RENDER_MJS = r'''import path from 'path';
import fs from 'fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const [manifestPath, specsPath, outCnDir, outEnDir, spriteDir] = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
const calloutSpecs = JSON.parse(fs.readFileSync(specsPath, 'utf-8'));
fs.mkdirSync(outCnDir, { recursive: true });
fs.mkdirSync(outEnDir, { recursive: true });
fs.mkdirSync(spriteDir, { recursive: true });

const bundled = await bundle({
  entryPoint: path.resolve('./src/index.jsx'),
  webpackOverride: (cfg) => cfg,
});

for (const lang of ['cn', 'en']) {
  const targetDir = lang === 'cn' ? outCnDir : outEnDir;
  for (const shot of manifest.shots) {
    if (shot.mode !== '3d') {
      const outMp4 = path.join(targetDir, `${shot.id}_2d.mp4`);
      if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 120000) continue;
      const inputProps = { shot, lang, hudVariant: 'full' };
      const comp = await selectComposition({ serveUrl: bundled, id: 'ShotComp', inputProps });
      await renderMedia({
        composition: comp, serveUrl: bundled, codec: 'h264', outputLocation: outMp4,
        inputProps, pixelFormat: 'yuv420p', crf: 16, concurrency: 8,
      });
    } else {
      for (const variant of ['hud_pre', 'hud_gold']) {
        const outPng = path.join(spriteDir, `${variant}_${lang}_${shot.id}.png`);
        if (!fs.existsSync(outPng)) {
          const inputProps = { shot: { ...shot, frames: 10 }, lang, hudVariant: variant };
          const comp = await selectComposition({ serveUrl: bundled, id: 'ShotComp', inputProps });
          await renderStill({ composition: comp, serveUrl: bundled, output: outPng, frame: 2, imageFormat: 'png', inputProps });
        }
      }
      for (const item of (calloutSpecs[shot.id] || [])) {
        const [aKey, _off, _stu, cHex, _rgbf, lblCn, lblEn] = item;
        const pPng = path.join(spriteDir, `pill_${lang}_${shot.id}_${aKey}.png`);
        if (!fs.existsSync(pPng)) {
          const inputProps = {
            shot: { id: shot.id, mode: '3d', frames: 4 },
            lang, hudVariant: 'pill_only',
            pillLabel: lang === 'en' ? lblEn : lblCn,
            pillColor: cHex,
          };
          const comp = await selectComposition({ serveUrl: bundled, id: 'ShotComp', inputProps });
          await renderStill({ composition: comp, serveUrl: bundled, output: pPng, frame: 0, imageFormat: 'png', inputProps });
        }
      }
    }
  }
}
'''

def _smoothstep_py(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)

def _spring_py(f: float, fps: float = 60.0, damping: float = 17.0, stiffness: float = 135.0) -> float:
    if f <= 0: return 0.0
    t = f / fps
    w0 = stiffness ** 0.5
    zeta = damping / (2.0 * w0)
    if zeta < 1.0:
        wd = w0 * ((1.0 - zeta * zeta) ** 0.5)
        val = 1.0 - math.exp(-zeta * w0 * t) * (math.cos(wd * t) + (zeta * w0 / wd) * math.sin(wd * t))
    else:
        val = 1.0 - (1.0 + w0 * t) * math.exp(-w0 * t)
    return max(0.0, min(1.03, val))

def _png_to_cairo_surface(png_path: str, crop_alpha: bool = False):
    import cairo, numpy as np
    from PIL import Image
    im = Image.open(png_path).convert("RGBA")
    bbox = (0, 0, im.width, im.height)
    if crop_alpha:
        ab = im.getchannel("A").getbbox()
        if ab:
            pad = 4
            bbox = (max(0, ab[0] - pad), max(0, ab[1] - pad), min(im.width, ab[2] + pad), min(im.height, ab[3] + pad))
            im = im.crop(bbox)
    arr = np.asarray(im, dtype=np.uint16)
    a = arr[:, :, 3:4]
    bgra = np.empty((im.height, im.width, 4), dtype=np.uint8)
    bgra[:, :, 0] = ((arr[:, :, 2:3] * a + 127) // 255)[:, :, 0]
    bgra[:, :, 1] = ((arr[:, :, 1:2] * a + 127) // 255)[:, :, 0]
    bgra[:, :, 2] = ((arr[:, :, 0:1] * a + 127) // 255)[:, :, 0]
    bgra[:, :, 3] = a[:, :, 0].astype(np.uint8)
    buf = bytearray(bgra.tobytes())
    surf = cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, im.width, im.height, im.width * 4)
    return surf, buf, bbox

def build_qtrle_3d_overlay(task):
    import cairo
    rec, lang, sprite_dir, shot_tracks, out_mov = task
    sid, nf = rec["id"], rec["frames"]
    if os.path.exists(out_mov) and os.path.getsize(out_mov) > 400_000:
        return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, 0.0
    t0 = time.time()
    hud_pre_s, _b1, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_pre_{lang}_{sid}.png"), crop_alpha=False)
    hud_gold_s, _b2, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_gold_{lang}_{sid}.png"), crop_alpha=False)
    pills = []
    for akey, (ox, oy), st_u, _hex, rgb_f, _lcn, _len in CALLOUT_SPECS.get(sid, []):
        trk = shot_tracks.get(akey, [])
        if not trk: continue
        ps, pb, bbox = _png_to_cairo_surface(os.path.join(sprite_dir, f"pill_{lang}_{sid}_{akey}.png"), crop_alpha=True)
        cx_off = 0.5 * (bbox[0] + bbox[2]) - 480.0
        cy_off = 0.5 * (bbox[1] + bbox[3]) - 80.0
        pills.append((akey, ox, oy, st_u, rgb_f, trk, ps, pb, ps.get_width(), ps.get_height(), cx_off, cy_off))

    gold_u = rec.get("gold_start_u_en" if lang == "en" else "gold_start_u_cn", 0.45)
    gold_frame = int(gold_u * nf)
    tmp_mov = f"/dev/shm/ep12_laser_ramdisk/_ep12_qtrle_{lang}_{sid}.mov"
    proc = subprocess.Popen([
        "ffmpeg", "-y", "-loglevel", "error",
        "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "1920x1080", "-r", "60", "-i", "-",
        "-c:v", "qtrle", "-pix_fmt", "argb", tmp_mov,
    ], stdin=subprocess.PIPE)

    canvas_buf = bytearray(1920 * 1080 * 4)
    surf = cairo.ImageSurface.create_for_data(canvas_buf, cairo.FORMAT_ARGB32, 1920, 1080, 1920 * 4)
    ctx = cairo.Context(surf)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)

    for frame in range(nf):
        u = frame / max(1, nf - 1)
        master_vis = _smoothstep_py(0.0, 0.04, u) * (1.0 - _smoothstep_py(0.95, 1.0, u))
        ctx.save(); ctx.set_operator(cairo.OPERATOR_CLEAR); ctx.paint(); ctx.restore()
        if master_vis > 0.005:
            g_blend = _smoothstep_py(gold_frame, gold_frame + 14, frame)
            ctx.set_source_surface(hud_pre_s, 0.0, 0.0); ctx.paint_with_alpha(master_vis)
            if g_blend > 0.01:
                ctx.set_source_surface(hud_gold_s, 0.0, 0.0); ctx.paint_with_alpha(master_vis * g_blend)
            end_fade = 1.0 - _smoothstep_py(0.91, 0.96, u)

            if sid == "shot01" and "focal_kerf" in shot_tracks:
                kx, ky = shot_tracks["focal_kerf"][min(len(shot_tracks["focal_kerf"]) - 1, frame)]
                pulse = 18.0 + 4.0 * math.sin(frame * 0.18)
                v3vis.draw_glowing_ring(ctx, (kx, ky), pulse, pulse * 0.65, style="gold", alpha=master_vis * end_fade * 0.82)

            if sid == "shot06" and "nozzle_tip" in shot_tracks and "plate_ref" in shot_tracks:
                p_top = shot_tracks["nozzle_tip"][min(len(shot_tracks["nozzle_tip"]) - 1, frame)]
                p_bot = shot_tracks["plate_ref"][min(len(shot_tracks["plate_ref"]) - 1, frame)]
                dim_prog = _smoothstep_py(0.26, 0.40, u) * end_fade
                if dim_prog > 0.02 and abs(p_bot[1] - p_top[1]) > 24.0:
                    lbl = "0.8 mm Gap" if lang == "en" else "0.8 mm 随动气隙"
                    v3vis.draw_cad_dimension(ctx, p_top, p_bot, (-175.0, 0.0), lbl, style="gold", progress=dim_prog * master_vis, pill_offset=(-95.0, 0.0))

            if sid == "shot11" and "st4" in shot_tracks and u > 0.50:
                sx, sy = shot_tracks["st4"][min(len(shot_tracks["st4"]) - 1, frame)]
                chk_p = _smoothstep_py(0.50, 0.62, u) * end_fade * master_vis
                v3vis.draw_checkmark(ctx, sx, sy - 95.0, size=28.0, progress=chk_p)

            for _akey, ox, oy, st_u, (cr, cg, cb), trk, ps, _pb, pw, ph, cx_off, cy_off in pills:
                st_f = int(st_u * nf)
                if frame < st_f: continue
                sp = min(1.0, _spring_py(frame - st_f, 60))
                vis = master_vis * sp * end_fade
                if vis <= 0.015: continue
                tx, ty = trk[min(len(trk) - 1, frame)]
                half_w = pw * 0.5 + 24.0
                px = max(half_w, min(1920.0 - half_w, tx + ox))
                py = max(135.0, min(790.0, ty + oy))
                cur_x, cur_y = tx + (px - tx) * sp, ty + (py - ty) * sp
                ctx.set_source_rgba(cr, cg, cb, vis * 0.95); ctx.set_line_width(2.3)
                ctx.move_to(tx, ty); ctx.line_to(cur_x, cur_y); ctx.stroke()
                ctx.arc(tx, ty, 5.5, 0.0, 2.0 * math.pi); ctx.fill()
                ctx.set_source_rgba(cr, cg, cb, vis * 0.55); ctx.set_line_width(1.6)
                ctx.arc(tx, ty, 10.5, 0.0, 2.0 * math.pi); ctx.stroke()
                ctx.set_source_surface(ps, cur_x + cx_off - pw * 0.5, cur_y + cy_off - ph * 0.5)
                ctx.paint_with_alpha(vis)

        proc.stdin.write(canvas_buf)
    proc.stdin.close()
    if proc.wait() != 0: raise RuntimeError(f"qtrle encode failed for {sid}_{lang}")
    os.replace(tmp_mov, out_mov)
    return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, time.time() - t0

def main(manifest_path: str, anchors_path: str, out_cn_dir: str, out_en_dir: str):
    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    os.makedirs(out_cn_dir, exist_ok=True)
    os.makedirs(out_en_dir, exist_ok=True)
    nm_link = os.path.join(REMOTION_APP, "node_modules")
    if not os.path.exists(nm_link):
        os.symlink("/content/remotion_env/app/node_modules", nm_link)
    pkg_src = "/content/remotion_env/app/package.json"
    pkg_dst = os.path.join(REMOTION_APP, "package.json")
    if os.path.exists(pkg_src) and not os.path.exists(pkg_dst):
        shutil.copy2(pkg_src, pkg_dst)

    sprite_dir = os.path.join(REMOTION_APP, "sprites")
    specs_json = os.path.join(REMOTION_APP, "callout_specs.json")
    open(specs_json, "w", encoding="utf-8").write(json.dumps(CALLOUT_SPECS, ensure_ascii=False))
    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep12.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    subprocess.check_call([f"{NODE_BIN}/node", mjs_p, manifest_path, specs_json, out_cn_dir, out_en_dir, sprite_dir], cwd=REMOTION_APP, env=env)

    manifest = json.load(open(manifest_path, "r", encoding="utf-8"))
    anchors = json.load(open(anchors_path, "r", encoding="utf-8"))
    tasks = []
    for lang, odir in (("cn", out_cn_dir), ("en", out_en_dir)):
        for rec in manifest["shots"]:
            if rec["mode"] == "3d":
                tasks.append((rec, lang, sprite_dir, anchors.get(rec["id"], {}), os.path.join(odir, f"{rec['id']}_overlay.mov")))
    with concurrent.futures.ProcessPoolExecutor(max_workers=8) as pool:
        list(pool.map(build_qtrle_3d_overlay, tasks))

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
