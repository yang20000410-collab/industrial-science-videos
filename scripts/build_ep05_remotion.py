#!/usr/bin/env python3
"""
EP05 《石油的应用 / Applications of Petroleum》(中英双语 3D 光追旗舰版):
Remotion 4.x 单次 Webpack 打包、双语叠层极速并发渲染引擎
- 一次性生成 CN 母片叠层目录 (overlays_cn) 与 EN 母片叠层目录 (overlays_en)
- 12 组 3D 镜头: 读取 Blender 60fps 逐帧三维跟随锚点 anchors_track.json，输出中英双语动态金线胶囊 + 中英双语双色大字幕 (.mp4 纯黑底色键抠像层)
- 2 组 2D 黑金工程图板 (shot12 159L 原油拆解账本, shot14 沸点梯度与万物应用速查总表): 输出 1080p60 H.264 独立分镜 (.mp4)
"""
import os
import subprocess
import sys
import time

REMOTION_APP = "/content/remotion_env/app_ep05_bilingual"
NODE_BIN = "/content/remotion_env/node/bin"

SHOT_SCENE_JSX = r'''import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
};

const GOLD = '#F5B857';
const GOLD_BRIGHT = '#FFE29A';
const GOLD_DEEP = '#D9861C';
const CYAN = '#38BDF8';
const EMERALD = '#1FD18A';
const CARD_BG = 'rgba(20, 16, 12, 0.90)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.68)';

/* 漂浮黑金星尘背景 (仅用于 2 组 2D 黑金工程图板镜头) */
const StarDustBackground = ({ frame }) => {
  const stars = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 75; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 24634.6345;
      const rx = s1 - Math.floor(s1);
      const ry = s2 - Math.floor(s2);
      arr.push({
        x: rx * 1920,
        y: ry * 1080,
        r: 1.1 + (i % 4) * 0.65,
        sp: 0.18 + (i % 5) * 0.08,
        ph: i * 0.9,
      });
    }
    return arr;
  }, []);

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 50% 42%, #1C1610 0%, #0E0B08 68%, #070504 100%)',
      }}
    >
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {stars.map((st, idx) => {
          const yy = (st.y - frame * st.sp + 1080 * 4) % 1080;
          const xx = (st.x + Math.sin(frame * 0.015 + st.ph) * 14 + 1920) % 1920;
          const op = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(frame * 0.05 + st.ph));
          return <circle key={idx} cx={xx} cy={yy} r={st.r} fill="#F7C97E" opacity={op} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

/* 右上角章节进度圆点与双语标题 */
const ChapterIndicator = ({ chapter, chapterTitle, lang, isBoard, opacity }) => {
  if (chapter === undefined || chapter === null) return null;
  const label =
    lang === 'en'
      ? chapterTitle
      : chapter === 0
      ? `序章 · ${chapterTitle}`
      : `第 ${chapter} 章 · ${chapterTitle}`;

  return (
    <div
      style={{
        position: 'absolute',
        right: 42,
        top: 28,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        background: 'rgb(22, 18, 13)',
        border: '1.6px solid rgba(245, 184, 87, 0.52)',
        borderRadius: 999,
        padding: isBoard ? '8px 22px' : '9px 22px',
        opacity,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
        <div style={{ display: 'flex', gap: 7 }}>
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              style={{
                width: idx === chapter ? 10 : 7,
                height: idx === chapter ? 10 : 7,
                borderRadius: '50%',
                backgroundColor: idx <= chapter ? GOLD : 'rgba(245, 184, 87, 0.25)',
              }}
            />
          ))}
        </div>
        <span style={{ color: GOLD_BRIGHT, fontSize: 18, fontWeight: 800, letterSpacing: 0.7 }}>
          {label}
        </span>
      </div>
    </div>
  );
};

/* 底部居中中英双语白金大字幕 (非纯黑圆角底座 rgb(20,16,12), 色键零抠穿!) */
const BilingualDualToneSubtitle = ({
  lang,
  subWhiteCn,
  subGoldCn,
  subWhiteEn,
  subGoldEn,
  goldStartUCn,
  goldStartUEn,
  is3D,
  frame,
  fps,
  durationInFrames,
  masterVis,
}) => {
  const cleanWhiteCn = (subWhiteCn || '').split(' · 159L')[0];
  const isEn = lang === 'en';
  const primaryWhite = isEn ? subWhiteEn : cleanWhiteCn;
  const primaryGold = isEn ? subGoldEn : subGoldCn;
  const secondaryLine = isEn
    ? `${cleanWhiteCn} —— ${subGoldCn}`
    : `${subWhiteEn} — ${subGoldEn}`;
  const activeGoldU = isEn ? goldStartUEn : goldStartUCn;

  const wSpring = spring({ frame, fps, config: { damping: 16, stiffness: 145 } });
  const goldFrame = Math.floor((activeGoldU || 0.44) * durationInFrames);
  const gSpring =
    frame >= goldFrame
      ? spring({ frame: frame - goldFrame, fps, config: { damping: 14, stiffness: 155 } })
      : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 186,
        background: is3D
          ? 'transparent'
          : 'linear-gradient(180deg, rgba(8,6,4,0) 0%, rgba(8,6,4,0.82) 48%, rgba(8,6,4,0.95) 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        paddingBottom: 16,
        opacity: masterVis,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background: is3D ? 'rgb(20, 16, 12)' : 'rgba(20, 16, 12, 0.90)',
          border: '1.6px solid rgba(245, 184, 87, 0.45)',
          borderRadius: 20,
          padding: '9px 34px 11px 34px',
          maxWidth: 1810,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
        }}
      >
        <div
          style={{
            color: '#F5F2EB',
            fontSize: isEn ? 25 : 28,
            fontWeight: 800,
            letterSpacing: isEn ? 0.4 : 0.9,
            transform: `translateY(${(1 - wSpring) * 10}px)`,
            opacity: wSpring,
            whiteSpace: 'nowrap',
          }}
        >
          {primaryWhite}
        </div>
        <div
          style={{
            fontSize: isEn ? 29 : 33,
            fontWeight: 900,
            letterSpacing: isEn ? 0.4 : 1.0,
            background: `linear-gradient(180deg, ${GOLD_BRIGHT} 0%, ${GOLD} 55%, ${GOLD_DEEP} 100%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            transform: `translateY(${(1 - gSpring) * 12}px) scale(${0.97 + 0.03 * gSpring})`,
            opacity: 0.30 + 0.70 * gSpring,
            whiteSpace: 'nowrap',
          }}
        >
          {primaryGold}
        </div>
        <div
          style={{
            color: '#D2CABE',
            fontSize: isEn ? 19 : 18,
            fontWeight: 700,
            letterSpacing: 0.3,
            marginTop: 1,
            opacity: 0.92 * wSpring,
            whiteSpace: 'nowrap',
          }}
        >
          {secondaryLine}
        </div>
      </div>
    </div>
  );
};

/* 60fps 逐帧三维锚点实时跟随中英双语金线胶囊 (原生直通 Alpha 抗锯齿, 零黑边颗粒!) */
const TrackingGoldPill = ({ track, text, accent = GOLD, frame, fps, u }) => {
  if (!track || track.length === 0) return null;
  const idx = Math.min(track.length - 1, Math.max(0, frame));
  const [tx, ty, px, py, vw] = track[idx];
  if (!vw || vw <= 0.02) return null;

  const [firstVisIdx, lastVisIdx] = useMemo(() => {
    const f = track.findIndex((r) => r[4] > 0.05);
    let l = track.length - 1;
    for (let i = track.length - 1; i >= 0; i--) {
      if (track[i][4] > 0.05) {
        l = i;
        break;
      }
    }
    return [f >= 0 ? f : 0, l];
  }, [track]);

  if (frame < firstVisIdx || frame > lastVisIdx) return null;
  const sp = spring({ frame: frame - firstVisIdx, fps, config: { damping: 15, stiffness: 145 } });
  const tailFade = 1 - smoothstep(Math.max(firstVisIdx + 12, lastVisIdx - 18), lastVisIdx + 1, frame);
  const endFade = 1 - smoothstep(0.93, 0.99, u);
  const vis = sp * Math.min(tailFade, endFade) * vw;
  if (vis <= 0.02) return null;

  const textCol =
    accent === EMERALD ? '#D1FAE5' :
    accent === CYAN ? '#E0F2FE' : '#FDE6B8';

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: vis }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <line
          x1={tx}
          y1={ty}
          x2={tx + (px - tx) * sp}
          y2={ty + (py - ty) * sp}
          stroke={accent}
          strokeWidth={2.6}
          strokeLinecap="round"
        />
        <circle cx={tx} cy={ty} r={5.8} fill={accent} />
        <circle cx={tx} cy={ty} r={10.8} fill="none" stroke={accent} strokeWidth={1.8} opacity={0.72} />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: px,
          top: py,
          transform: 'translate(-50%, -50%)',
          background: CARD_BG,
          border: `1.9px solid ${accent}`,
          borderRadius: 999,
          padding: '7px 20px',
          color: textCol,
          fontSize: 18.5,
          fontWeight: 800,
          letterSpacing: 0.4,
          whiteSpace: 'nowrap',
          boxShadow: '0 4px 14px rgba(0, 0, 0, 0.58)',
        }}
      >
        {text}
      </div>
    </div>
  );
};

/* 12 组 3D 镜头 60fps 动态跟随中英双语标签表 */
const SHOT_CALLOUT_MAP = {
  shot01: [
    ['barrel_159', '159L 黑色原油桶 · Crude Barrel', GOLD],
    ['fuel_tier',  '交通动力家族 · Transport Fuels (~76%)', CYAN],
    ['chem_tier',  '芯片与医药新材料 · Fine Petrochemicals', EMERALD],
  ],
  shot02: [
    ['rising_vapor', '上升碳氢蒸汽团 · Rising Hydrocarbon Vapor', CYAN],
    ['cut_top',      '塔顶 <150°C：石脑油/汽油 · Naphtha & Gas', GOLD],
    ['cut_mid',      '中段 150–350°C：航煤/柴油 · Jet & Diesel', EMERALD],
    ['cut_bot',      '塔底 >350°C：润滑重油/沥青 · Lube & Bitumen', GOLD],
  ],
  shot03: [
    ['c16_heavy',    '重质十六碳长链 · Heavy C₁₆H₃₄ Chain', GOLD],
    ['zeolite_cat',  '500°C 沸石分子筛 · Zeolite Sieve Catalyst', EMERALD],
    ['c8_fuel',      '高辛烷值异辛烷汽油 · High-Octane C₈ Fuel', GOLD],
    ['c2h4_monomer', '石化之母乙烯单体 · Ethylene C₂H₄ Monomer', CYAN],
  ],
  shot04: [
    ['piston_head', '往复压缩铝合金活塞 · Reciprocating Piston', GOLD],
    ['spark_plug',  '火花塞精准电弧点火 · Spark Plug Ignition', CYAN],
    ['cyl_sleeve',  'C₅–C₁₂ 抗爆震气缸腔 · Anti-Knock Bore', EMERALD],
  ],
  shot05: [
    ['fan_rotor',      'Jet A-1 涡扇叶轮 (-47°C抗冻) · Turbofan', CYAN],
    ['combustor_ring', '高温环形燃烧室 · Annular Combustor', GOLD],
    ['diesel_inj',     'C₁₂–C₂₀ 高压共轨压燃活塞 · Diesel Piston', EMERALD],
  ],
  shot06: [
    ['marine_prop',    '低硫船燃青铜螺旋桨 · VLSFO Marine Prop', GOLD],
    ['rocket_chamber', 'RP-1 煤油液氧推力室 · Rocket Chamber', CYAN],
    ['laval_throat',   '拉瓦尔喷管入轨尾焰 · De Laval Plume', EMERALD],
  ],
  shot07: [
    ['pellet_die',   '聚烯烃透明树脂母粒 · Polyolefin Pellets', CYAN],
    ['hdpe_pipe',    'HDPE 耐腐管与无菌针筒 · HDPE & PP Syringe', EMERALD],
    ['pc_abs_shell', 'PC/ABS 防撞轻量化外壳 · Impact Tough Shell', GOLD],
  ],
  shot08: [
    ['sbr_tire',       '丁苯合成橡胶轮胎 (70%) · SBR Radial Tire', GOLD],
    ['spinneret_head', '微孔熔融喷丝板 · Melt-Spinning Head', CYAN],
    ['pet_spool',      '涤纶/尼龙长丝卷绕 (65%) · PET/PA6 Spool', EMERALD],
  ],
  shot09: [
    ['benzene_ring', '石油重整苯环芳烃 C₆H₆ · Benzene Ring', GOLD],
    ['med_blister',  '合成医药胶囊 (90%起点) · Pharmaceuticals', EMERALD],
    ['urea_agro',    '合成氨氮肥与保温农膜 · Fertilizer & Film', CYAN],
  ],
  shot10: [
    ['wafer_pr', '300mm 晶圆纳米光刻胶 · Wafer Photoresist', CYAN],
    ['ic_pkg',   '芯片环氧塑封料 · IC Epoxy Compound', GOLD],
    ['las_care', '表活剂与医用白凡士林 · Surfactant & Petrolatum', EMERALD],
  ],
  shot11: [
    ['lube_gears',  '全合成微米抗磨油膜 · Micron Lube Film', GOLD],
    ['roller_drum', '双钢轮往复压实作业 · Compactor Drum', CYAN],
    ['sbs_asphalt', 'SBS 橡胶改性沥青路面 · SBS Asphalt Road', EMERALD],
  ],
  shot13: [
    ['tt_energy',  '① 海陆空星动力燃料 · Propulsion Fuels', CYAN],
    ['tt_polymer', '② 高分子塑料橡胶化纤 · Polymers & Fibers', EMERALD],
    ['tt_fine',    '③ 芯片光刻与现代医药 · Chips & Pharma', GOLD],
    ['tt_infra',   '④ 工业润滑与公路基建 · Lube & Highways', GOLD],
  ],
};

/* 左上角工艺遥测胶囊 */
const STAGE_TELEMETRY = {
  shot02: '🔥 380°C 常压分馏 · Atmospheric Distillation: Boiling-Point Gradient',
  shot03: '✂️ 500°C 催化裂解 · Zeolite Cracking: C₁₆H₃₄ → C₈H₁₈ + 4 C₂H₄',
  shot07: '🧪 聚合反应 · Polymerization: n CH₂=CH₂ → [−CH₂−CH₂−]ₙ (PE / PP / ABS)',
  shot10: '🔬 电子级精细石化 · Electronic Grade: 99.9999% Photoresist & Solvents',
  shot11: '⚙️ 塔底重渣高值化 · Vacuum Residue: Micron Lube + SBS Highway Bitumen',
};

/* [Shot 12] 2D 黑金工程图板: 一桶 159L 原油精炼产出与价值账本 (中英双语) */
const Scene12BarrelBreakdown = ({ frame, fps, durationInFrames }) => {
  const sL = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 15, stiffness: 130 } });
  const sR = spring({ frame: Math.max(0, frame - Math.floor(durationInFrames * 0.30)), fps, config: { damping: 15, stiffness: 130 } });

  const fuelRows = [
    ['车用汽油 · Motor Gasoline (C₅–C₁₂)', '73.0 L', 0.88, GOLD],
    ['重卡与工程柴油 · Diesel & Gasoil (C₁₂–C₂₀)', '39.0 L', 0.54, CYAN],
    ['民航喷气煤油 · Jet A-1 Kerosene (C₈–C₁₆)', '15.0 L', 0.28, EMERALD],
    ['远洋船燃与液化气 · Marine VLSFO & LPG', '11.5 L', 0.22, GOLD_BRIGHT],
  ];

  const chemRows = [
    ['乙烯/丙烯高分子原料 · Plastics, Rubber & Fibers', '21.0 L → 塑料 · 70%轮胎 · 65%面料'],
    ['SBS 改性道路沥青 · Polymer-Modified Bitumen', '6.0 L → 高速公路 · 机场跑道防水'],
    ['全合成润滑基础油与蜡 · Base Lube Oil & Wax', '2.5 L → 工业齿轮微米抗磨油膜'],
    ['电子与医药精细芳烃 · Chip Photoresist & Pharma', '1.2 L → 纳米光刻胶 · 90%化学药起点'],
  ];

  return (
    <div style={{ position: 'absolute', left: 86, right: 86, top: 108, display: 'flex', gap: 32 }}>
      <div
        style={{
          flex: 1.02,
          background: 'rgba(28, 22, 14, 0.94)',
          border: `2.2px solid ${GOLD}`,
          borderRadius: 20,
          padding: '22px 28px',
          opacity: sL,
          transform: `translateY(${(1 - sL) * 24}px)`,
        }}
      >
        <div style={{ color: GOLD_BRIGHT, fontSize: 25, fontWeight: 900, marginBottom: 6 }}>
          ⛽ 交通动力产出账本 · Transport Fuels (~76% Vol)
        </div>
        <div style={{ color: '#BFB6A8', fontSize: 16, fontWeight: 600, marginBottom: 16 }}>
          1 Barrel = 42 US Gallons = 159 Liters (精炼体积膨胀后总产出约 169L)
        </div>
        {fuelRows.map(([title, liters, barRatio, col], idx) => {
          const bSp = spring({ frame: Math.max(0, frame - 14 - idx * 6), fps, config: { damping: 16, stiffness: 120 } });
          return (
            <div
              key={idx}
              style={{
                padding: '12px 16px',
                marginBottom: 11,
                borderRadius: 12,
                background: 'rgba(245, 184, 87, 0.08)',
                border: '1px solid rgba(245, 184, 87, 0.30)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7 }}>
                <span style={{ color: '#F8F5EE', fontSize: 18.5, fontWeight: 800 }}>{title}</span>
                <span style={{ color: col, fontSize: 19, fontWeight: 900 }}>{liters}</span>
              </div>
              <div style={{ height: 9, background: 'rgba(255,255,255,0.08)', borderRadius: 99, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${barRatio * 100 * bSp}%`,
                    height: '100%',
                    background: col,
                    borderRadius: 99,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          flex: 1.08,
          background: 'rgba(18, 22, 24, 0.94)',
          border: `2.2px solid ${EMERALD}`,
          borderRadius: 20,
          padding: '22px 28px',
          opacity: sR,
          transform: `translateY(${(1 - sR) * 24}px)`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ color: '#A7F3D0', fontSize: 25, fontWeight: 900, marginBottom: 6 }}>
            💎 石化新材料高值账本 · Petrochemicals (&gt;50% Value!)
          </div>
          <div style={{ color: '#B4C6C0', fontSize: 16, fontWeight: 600, marginBottom: 16 }}>
            Under 24% of Barrel Volume → Generates Over Half of Total Industry Value!
          </div>
          {chemRows.map(([m1, note], idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                padding: '11px 16px',
                marginBottom: 10,
                borderRadius: 12,
                background: 'rgba(31, 209, 138, 0.08)',
                border: '1px solid rgba(31, 209, 138, 0.30)',
              }}
            >
              <span style={{ color: '#FFFFFF', fontSize: 18.5, fontWeight: 800 }}>{m1}</span>
              <span style={{ color: '#6EE7B7', fontSize: 16.5, fontWeight: 700 }}>{note}</span>
            </div>
          ))}
        </div>
        <div
          style={{
            padding: '11px 16px',
            borderRadius: 12,
            background: 'rgba(245, 184, 87, 0.13)',
            border: `1.5px solid ${GOLD}`,
            color: '#FDE6B8',
            fontSize: 16.5,
            fontWeight: 800,
          }}
        >
          💡 减油增化 · Oil-to-Chemicals (OTC)：少烧燃料、多造高分子与芯片医药新材料！
        </div>
      </div>
    </div>
  );
};

/* [Shot 14] 片尾高收藏中英双语《石油沸点梯度与万物应用速查总表》 */
const Scene14SummaryTable = ({ frame, fps }) => {
  const rows = [
    ['< 40°C 塔顶轻烃 · Light Gas', 'LPG 液化气燃料、乙烷蒸汽裂解制乙烯 · Cooking LPG & Ethane Cracking'],
    ['40–150°C 石脑油/汽油 · Naphtha', '高辛烷车用汽油 + 裂解乙烯/丙烯“石化之母” · Motor Gas & Olefin Monomers'],
    ['150–250°C 煤油馏分 · Kerosene', 'Jet A-1 航空煤油 (-47°C抗冻) + RP-1 火箭煤油 · Turbofan & Orbital Rocket Fuel'],
    ['250–350°C 柴油馏分 · Diesel', '高压共轨压燃驱动重卡、工程机械与发电机组 · Heavy Trucks & Excavators'],
    ['500°C 裂解高分子 · Polymers', 'PE/PP/ABS 塑料 + 70% 合成橡胶轮胎 + 65% 涤纶尼龙面料 · Plastics, Tires & Apparel'],
    ['重整芳烃精细化工 · Aromatics', '90% 现代化学药合成起点 + 芯片光刻胶/塑封料 + 凡士林 · Pharma, Chips & Care'],
    ['> 350°C 减压重渣 · Residue', '全合成抗磨润滑油 + 远洋船燃 VLSFO + SBS 高速沥青 · Lube, Marine & Highways'],
  ];

  return (
    <div style={{ position: 'absolute', left: 92, right: 92, top: 88 }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 14, letterSpacing: 1.2 }}>
        石油沸点梯度与全产业链应用速查总表 · Petroleum Applications Master Cheat-Sheet
      </div>
      <div
        style={{
          background: 'rgba(20, 16, 12, 0.95)',
          border: `2px solid ${CARD_BORDER}`,
          borderRadius: 18,
          overflow: 'hidden',
          boxShadow: '0 16px 42px rgba(0,0,0,0.75)',
        }}
      >
        {rows.map(([k, v], idx) => {
          const sp = spring({ frame: Math.max(0, frame - idx * 4), fps, config: { damping: 16, stiffness: 150 } });
          return (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '13px 26px',
                borderBottom: idx < rows.length - 1 ? '1px solid rgba(245, 184, 87, 0.18)' : 'none',
                background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.025)' : 'transparent',
                opacity: sp,
                transform: `translateX(${(1 - sp) * -18}px)`,
              }}
            >
              <div style={{ width: 355, color: GOLD, fontSize: 19, fontWeight: 900, flexShrink: 0 }}>{k}</div>
              <div style={{ color: '#F3EFE8', fontSize: 18.5, fontWeight: 700 }}>{v}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ShotScene = ({
  shotId = 'shot01',
  mode = '3d',
  lang = 'cn',
  chapter = 0,
  chapterTitle = '',
  subWhiteCn = '',
  subGoldCn = '',
  subWhiteEn = '',
  subGoldEn = '',
  goldStartUCn = 0.45,
  goldStartUEn = 0.45,
  shotTracks = {},
  spriteMode = '',
  pillText = '',
  pillAccent = GOLD,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const u = frame / Math.max(1, durationInFrames - 1);
  const fadeIn = smoothstep(0.0, 0.04, u);
  const fadeOut = 1 - smoothstep(0.95, 1.0, u);
  const masterVis = spriteMode ? 1.0 : fadeIn * fadeOut;

  const is3D = mode === '3d';
  const calloutDefs = SHOT_CALLOUT_MAP[shotId] || [];
  const stageBadge = STAGE_TELEMETRY[shotId];

  if (spriteMode === 'pill') {
    const acc = pillAccent || GOLD;
    const textCol = acc === EMERALD ? '#D1FAE5' : acc === CYAN ? '#E0F2FE' : '#FDE6B8';
    return (
      <AbsoluteFill
        style={{
          backgroundColor: 'transparent',
          fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            background: CARD_BG,
            border: `1.9px solid ${acc}`,
            borderRadius: 999,
            padding: '7px 20px',
            color: textCol,
            fontSize: 18.5,
            fontWeight: 800,
            letterSpacing: 0.4,
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55)',
          }}
        >
          {pillText}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: is3D ? 'transparent' : '#000000',
        fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif',
        overflow: 'hidden',
      }}
    >
      {!is3D && <StarDustBackground frame={frame} />}

      {!is3D && (
        <div style={{ position: 'absolute', inset: 0, opacity: masterVis }}>
          {mode === '2d_barrel_breakdown' && (
            <Scene12BarrelBreakdown frame={frame} fps={fps} durationInFrames={durationInFrames} />
          )}
          {mode === '2d_summary_table' && <Scene14SummaryTable frame={frame} fps={fps} />}
        </div>
      )}

      {is3D && stageBadge && (
        <div
          style={{
            position: 'absolute',
            left: 42,
            top: 28,
            padding: '8px 22px',
            borderRadius: 999,
            background: CARD_BG,
            border: `1.8px solid ${CYAN}`,
            color: '#E0F2FE',
            fontSize: 17.5,
            fontWeight: 800,
            opacity: masterVis,
          }}
        >
          {stageBadge}
        </div>
      )}

      {is3D && !spriteMode &&
        calloutDefs.map(([aid, labelText, acc]) => (
          <TrackingGoldPill
            key={aid}
            track={shotTracks[aid]}
            text={labelText}
            accent={acc}
            frame={frame}
            fps={fps}
            u={u}
          />
        ))}

      <ChapterIndicator
        chapter={chapter}
        chapterTitle={chapterTitle}
        lang={lang}
        isBoard={!is3D}
        opacity={masterVis}
      />

      <BilingualDualToneSubtitle
        lang={lang}
        subWhiteCn={subWhiteCn}
        subGoldCn={subGoldCn}
        subWhiteEn={subWhiteEn}
        subGoldEn={subGoldEn}
        goldStartUCn={spriteMode === 'hud_pre' ? 0.99 : spriteMode === 'hud_gold' ? 0.01 : goldStartUCn}
        goldStartUEn={spriteMode === 'hud_pre' ? 0.99 : spriteMode === 'hud_gold' ? 0.01 : goldStartUEn}
        is3D={is3D}
        frame={spriteMode ? 120 : frame}
        fps={fps}
        durationInFrames={spriteMode ? 200 : durationInFrames}
        masterVis={masterVis}
      />
    </AbsoluteFill>
  );
};
'''

INDEX_JSX = r'''import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { ShotScene } from './ShotScene';

export const RemotionRoot = () => {
  return (
    <Composition
      id="ShotScene"
      component={ShotScene}
      durationInFrames={600}
      fps={60}
      width={1920}
      height={1080}
      defaultProps={{ shotId: 'shot12', mode: '2d_barrel_breakdown', lang: 'cn' }}
      calculateMetadata={({ props }) => ({
        durationInFrames: props.durationInFrames || 200,
        fps: 60,
        width: props.spriteMode === 'pill' ? 760 : 1920,
        height: props.spriteMode === 'pill' ? 120 : 1080,
      })}
    />
  );
};

registerRoot(RemotionRoot);
'''

RENDER_MJS = r'''import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const [manifestPath, spriteDir, outDirCn, outDirEn, onlyShotsArg] = process.argv.slice(2);
const onlyShots = onlyShotsArg ? new Set(onlyShotsArg.split(',').filter(Boolean)) : null;
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
fs.mkdirSync(spriteDir, { recursive: true });
fs.mkdirSync(outDirCn, { recursive: true });
fs.mkdirSync(outDirEn, { recursive: true });

const SHOT_CALLOUT_MAP = {
  shot01: [
    ['barrel_159', '159L 黑色原油桶 · Crude Barrel', '#F5B857'],
    ['fuel_tier',  '交通动力家族 · Transport Fuels (~76%)', '#38BDF8'],
    ['chem_tier',  '芯片与医药新材料 · Fine Petrochemicals', '#1FD18A'],
  ],
  shot02: [
    ['rising_vapor', '上升碳氢蒸汽团 · Rising Hydrocarbon Vapor', '#38BDF8'],
    ['cut_top',      '塔顶 <150°C：石脑油/汽油 · Naphtha & Gas', '#F5B857'],
    ['cut_mid',      '中段 150–350°C：航煤/柴油 · Jet & Diesel', '#1FD18A'],
    ['cut_bot',      '塔底 >350°C：润滑重油/沥青 · Lube & Bitumen', '#F5B857'],
  ],
  shot03: [
    ['c16_heavy',    '重质十六碳长链 · Heavy C₁₆H₃₄ Chain', '#F5B857'],
    ['zeolite_cat',  '500°C 沸石分子筛 · Zeolite Sieve Catalyst', '#1FD18A'],
    ['c8_fuel',      '高辛烷值异辛烷汽油 · High-Octane C₈ Fuel', '#F5B857'],
    ['c2h4_monomer', '石化之母乙烯单体 · Ethylene C₂H₄ Monomer', '#38BDF8'],
  ],
  shot04: [
    ['piston_head', '往复压缩铝合金活塞 · Reciprocating Piston', '#F5B857'],
    ['spark_plug',  '火花塞精准电弧点火 · Spark Plug Ignition', '#38BDF8'],
    ['cyl_sleeve',  'C₅–C₁₂ 抗爆震气缸腔 · Anti-Knock Bore', '#1FD18A'],
  ],
  shot05: [
    ['fan_rotor',      'Jet A-1 涡扇叶轮 (-47°C抗冻) · Turbofan', '#38BDF8'],
    ['combustor_ring', '高温环形燃烧室 · Annular Combustor', '#F5B857'],
    ['diesel_inj',     'C₁₂–C₂₀ 高压共轨压燃活塞 · Diesel Piston', '#1FD18A'],
  ],
  shot06: [
    ['marine_prop',    '低硫船燃青铜螺旋桨 · VLSFO Marine Prop', '#F5B857'],
    ['rocket_chamber', 'RP-1 煤油液氧推力室 · Rocket Chamber', '#38BDF8'],
    ['laval_throat',   '拉瓦尔喷管入轨尾焰 · De Laval Plume', '#1FD18A'],
  ],
  shot07: [
    ['pellet_die',   '聚烯烃透明树脂母粒 · Polyolefin Pellets', '#38BDF8'],
    ['hdpe_pipe',    'HDPE 耐腐管与无菌针筒 · HDPE & PP Syringe', '#1FD18A'],
    ['pc_abs_shell', 'PC/ABS 防撞轻量化外壳 · Impact Tough Shell', '#F5B857'],
  ],
  shot08: [
    ['sbr_tire',       '丁苯合成橡胶轮胎 (70%) · SBR Radial Tire', '#F5B857'],
    ['spinneret_head', '微孔熔融喷丝板 · Melt-Spinning Head', '#38BDF8'],
    ['pet_spool',      '涤纶/尼龙长丝卷绕 (65%) · PET/PA6 Spool', '#1FD18A'],
  ],
  shot09: [
    ['benzene_ring', '石油重整苯环芳烃 C₆H₆ · Benzene Ring', '#F5B857'],
    ['med_blister',  '合成医药胶囊 (90%起点) · Pharmaceuticals', '#1FD18A'],
    ['urea_agro',    '合成氨氮肥与保温农膜 · Fertilizer & Film', '#38BDF8'],
  ],
  shot10: [
    ['wafer_pr', '300mm 晶圆纳米光刻胶 · Wafer Photoresist', '#38BDF8'],
    ['ic_pkg',   '芯片环氧塑封料 · IC Epoxy Compound', '#F5B857'],
    ['las_care', '表活剂与医用白凡士林 · Surfactant & Petrolatum', '#1FD18A'],
  ],
  shot11: [
    ['lube_gears',  '全合成微米抗磨油膜 · Micron Lube Film', '#F5B857'],
    ['roller_drum', '双钢轮往复压实作业 · Compactor Drum', '#38BDF8'],
    ['sbs_asphalt', 'SBS 橡胶改性沥青路面 · SBS Asphalt Road', '#1FD18A'],
  ],
  shot13: [
    ['tt_energy',  '① 海陆空星动力燃料 · Propulsion Fuels', '#38BDF8'],
    ['tt_polymer', '② 高分子塑料橡胶化纤 · Polymers & Fibers', '#1FD18A'],
    ['tt_fine',    '③ 芯片光刻与现代医药 · Chips & Pharma', '#F5B857'],
    ['tt_infra',   '④ 工业润滑与公路基建 · Lube & Highways', '#F5B857'],
  ],
};

const cpuCount = Math.min(8, Math.max(4, os.cpus().length - 2));
console.log(`⚛️ [Remotion EP05 V2] Bundling Chromium RGBA Sprite + 2D Board Engine (concurrency=${cpuCount})...`);
const bundleLocation = await bundle({
  entryPoint: path.resolve('./src/index.jsx'),
  webpackOverride: (cfg) => cfg,
});

for (const rec of manifest.shots) {
  const sid = rec.id;
  if (onlyShots && !onlyShots.has(sid)) continue;
  if (rec.mode !== '3d') continue;
  for (const [aid, labelText, acc] of (SHOT_CALLOUT_MAP[sid] || [])) {
    const spOut = path.join(spriteDir, `pill_${sid}_${aid}.png`);
    if (fs.existsSync(spOut) && fs.statSync(spOut).size > 1000) continue;
    const inputProps = { shotId: sid, mode: '3d', spriteMode: 'pill', pillText: labelText, pillAccent: acc, durationInFrames: 200 };
    const comp = await selectComposition({ serveUrl: bundleLocation, id: 'ShotScene', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
    await renderStill({ composition: comp, serveUrl: bundleLocation, output: spOut, frame: 120, imageFormat: 'png', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
  }
}

for (const [lang, outDir] of [['cn', outDirCn], ['en', outDirEn]]) {
  for (const rec of manifest.shots) {
    const sid = rec.id;
    if (onlyShots && !onlyShots.has(sid)) continue;
    const is3D = rec.mode === '3d';

    const baseProps = {
      shotId: sid,
      mode: rec.mode,
      lang,
      chapter: rec.chapter || 0,
      chapterTitle: lang === 'en' ? (rec.chapter_title_en || '') : (rec.chapter_title_cn || ''),
      subWhiteCn: rec.sub_white_cn || '',
      subGoldCn: rec.sub_gold_cn || '',
      subWhiteEn: rec.sub_white_en || '',
      subGoldEn: rec.sub_gold_en || '',
      goldStartUCn: rec.gold_start_u_cn || 0.45,
      goldStartUEn: rec.gold_start_u_en || 0.45,
      durationInFrames: rec.frames,
      shotTracks: {},
    };

    if (is3D) {
      for (const sm of ['hud_pre', 'hud_gold']) {
        const spOut = path.join(spriteDir, `${sm}_${lang}_${sid}.png`);
        if (fs.existsSync(spOut) && fs.statSync(spOut).size > 2000) continue;
        const inputProps = { ...baseProps, spriteMode: sm, durationInFrames: 200 };
        const comp = await selectComposition({ serveUrl: bundleLocation, id: 'ShotScene', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
        await renderStill({ composition: comp, serveUrl: bundleLocation, output: spOut, frame: 120, imageFormat: 'png', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
      }
    } else {
      const finalOut = path.join(outDir, `${sid}_2d.mp4`);
      if (fs.existsSync(finalOut) && fs.statSync(finalOut).size > 250_000) {
        console.log(`  [Remotion Cached 2D ${lang.toUpperCase()}] ${sid}`);
        continue;
      }
      const tmpOut = `/tmp/_ep05_v2_rem_${lang}_${sid}.mp4`;
      const t0 = Date.now();
      const composition = await selectComposition({
        serveUrl: bundleLocation,
        id: 'ShotScene',
        inputProps: baseProps,
        chromiumOptions: { enableMultiProcessOnLinux: true },
      });
      await renderMedia({
        composition,
        serveUrl: bundleLocation,
        codec: 'h264',
        crf: 14,
        pixelFormat: 'yuv420p',
        imageFormat: 'jpeg',
        jpegQuality: 97,
        outputLocation: tmpOut,
        inputProps: baseProps,
        concurrency: cpuCount,
        chromiumOptions: { enableMultiProcessOnLinux: true },
        logLevel: 'warn',
      });
      fs.copyFileSync(tmpOut, finalOut);
      fs.unlinkSync(tmpOut);
      const dt = (Date.now() - t0) / 1000;
      console.log(`  ✅ [Remotion 2D ${lang.toUpperCase()}] ${sid} (${rec.frames}f) -> ${(fs.statSync(finalOut).size / 1024 / 1024).toFixed(2)} MB in ${dt.toFixed(1)}s`);
    }
  }
}
console.log('✅ Chromium RGBA Sprites & 2D Boards Ready!');
'''

SHOT_CALLOUT_SPECS_PY = {
    "shot01": [("barrel_159", (0.961, 0.722, 0.341)), ("fuel_tier", (0.220, 0.741, 0.973)), ("chem_tier", (0.122, 0.820, 0.541))],
    "shot02": [("rising_vapor", (0.220, 0.741, 0.973)), ("cut_top", (0.961, 0.722, 0.341)), ("cut_mid", (0.122, 0.820, 0.541)), ("cut_bot", (0.961, 0.722, 0.341))],
    "shot03": [("c16_heavy", (0.961, 0.722, 0.341)), ("zeolite_cat", (0.122, 0.820, 0.541)), ("c8_fuel", (0.961, 0.722, 0.341)), ("c2h4_monomer", (0.220, 0.741, 0.973))],
    "shot04": [("piston_head", (0.961, 0.722, 0.341)), ("spark_plug", (0.220, 0.741, 0.973)), ("cyl_sleeve", (0.122, 0.820, 0.541))],
    "shot05": [("fan_rotor", (0.220, 0.741, 0.973)), ("combustor_ring", (0.961, 0.722, 0.341)), ("diesel_inj", (0.122, 0.820, 0.541))],
    "shot06": [("marine_prop", (0.961, 0.722, 0.341)), ("rocket_chamber", (0.220, 0.741, 0.973)), ("laval_throat", (0.122, 0.820, 0.541))],
    "shot07": [("pellet_die", (0.220, 0.741, 0.973)), ("hdpe_pipe", (0.122, 0.820, 0.541)), ("pc_abs_shell", (0.961, 0.722, 0.341))],
    "shot08": [("sbr_tire", (0.961, 0.722, 0.341)), ("spinneret_head", (0.220, 0.741, 0.973)), ("pet_spool", (0.122, 0.820, 0.541))],
    "shot09": [("benzene_ring", (0.961, 0.722, 0.341)), ("med_blister", (0.122, 0.820, 0.541)), ("urea_agro", (0.220, 0.741, 0.973))],
    "shot10": [("wafer_pr", (0.220, 0.741, 0.973)), ("ic_pkg", (0.961, 0.722, 0.341)), ("las_care", (0.122, 0.820, 0.541))],
    "shot11": [("lube_gears", (0.961, 0.722, 0.341)), ("roller_drum", (0.220, 0.741, 0.973)), ("sbs_asphalt", (0.122, 0.820, 0.541))],
    "shot13": [("tt_energy", (0.220, 0.741, 0.973)), ("tt_polymer", (0.122, 0.820, 0.541)), ("tt_fine", (0.961, 0.722, 0.341)), ("tt_infra", (0.961, 0.722, 0.341))],
}


def _smoothstep_py(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def _spring_py(df: int, fps: int = 60, damping: float = 15.0, stiffness: float = 145.0) -> float:
    if df <= 0:
        return 0.0
    import math
    t = df / float(fps)
    w0 = (stiffness) ** 0.5
    zeta = damping / (2.0 * w0)
    if zeta < 1.0:
        wd = w0 * ((1.0 - zeta * zeta) ** 0.5)
        val = 1.0 - math.exp(-zeta * w0 * t) * (math.cos(wd * t) + (zeta * w0 / wd) * math.sin(wd * t))
    else:
        val = 1.0 - (1.0 + w0 * t) * math.exp(-w0 * t)
    return max(0.0, min(1.04, val))


def _png_to_cairo_surface(png_path: str, crop_alpha: bool = False):
    import cairo
    import numpy as np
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


def _render_single_qtrle_overlay(task):
    import cairo
    import math
    import shutil
    rec, lang, sprite_dir, shot_tracks, out_mov = task
    sid = rec["id"]
    nf = rec["frames"]
    if os.path.exists(out_mov) and os.path.getsize(out_mov) > 500_000:
        pf = subprocess.check_output([
            "ffprobe", "-v", "error", "-select_streams", "v:0",
            "-show_entries", "stream=pix_fmt", "-of", "default=noprint_wrappers=1:nokey=1", out_mov
        ], text=True).strip()
        if "argb" in pf or "rgba" in pf or "bgra" in pf:
            return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, 0.0, True

    t0 = time.time()
    hud_pre_s, hud_pre_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_pre_{lang}_{sid}.png"), crop_alpha=False)
    hud_gold_s, hud_gold_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_gold_{lang}_{sid}.png"), crop_alpha=False)

    pills = []
    for aid, rgb_col in SHOT_CALLOUT_SPECS_PY.get(sid, []):
        trk = shot_tracks.get(aid, [])
        if not trk:
            continue
        ps, pb, bbox = _png_to_cairo_surface(os.path.join(sprite_dir, f"pill_{sid}_{aid}.png"), crop_alpha=True)
        cx_off = 0.5 * (bbox[0] + bbox[2]) - 380.0
        cy_off = 0.5 * (bbox[1] + bbox[3]) - 60.0
        first_vis = next((i for i, r in enumerate(trk) if r[4] > 0.05), 0)
        last_vis = next((i for i in range(len(trk) - 1, -1, -1) if trk[i][4] > 0.05), len(trk) - 1)
        pills.append((aid, rgb_col, trk, ps, pb, ps.get_width(), ps.get_height(), cx_off, cy_off, first_vis, last_vis))

    gold_u = rec.get("gold_start_u_en" if lang == "en" else "gold_start_u_cn", 0.45)
    gold_frame = int(gold_u * nf)

    tmp_mov = f"/tmp/_ep05_qtrle_{lang}_{sid}.mov"
    proc = subprocess.Popen(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "1920x1080", "-r", "60", "-i", "-",
            "-c:v", "qtrle", "-pix_fmt", "argb", tmp_mov,
        ],
        stdin=subprocess.PIPE,
    )

    canvas_buf = bytearray(1920 * 1080 * 4)
    surf = cairo.ImageSurface.create_for_data(canvas_buf, cairo.FORMAT_ARGB32, 1920, 1080, 1920 * 4)
    ctx = cairo.Context(surf)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)

    for frame in range(nf):
        u = frame / max(1, nf - 1)
        master_vis = _smoothstep_py(0.0, 0.04, u) * (1.0 - _smoothstep_py(0.95, 1.0, u))

        ctx.save()
        ctx.set_operator(cairo.OPERATOR_CLEAR)
        ctx.paint()
        ctx.restore()

        if master_vis > 0.005:
            g_blend = _smoothstep_py(gold_frame, gold_frame + 16, frame)
            if g_blend <= 0.01:
                ctx.set_source_surface(hud_pre_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis)
            elif g_blend >= 0.99:
                ctx.set_source_surface(hud_gold_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis)
            else:
                ctx.save()
                ctx.rectangle(0, 0, 1920, 130)
                ctx.clip()
                ctx.set_source_surface(hud_gold_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis)
                ctx.restore()

                ctx.save()
                ctx.rectangle(0, 860, 1920, 220)
                ctx.clip()
                ctx.set_source_surface(hud_pre_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis * (1.0 - g_blend))
                ctx.set_operator(cairo.OPERATOR_ADD)
                ctx.set_source_surface(hud_gold_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis * g_blend)
                ctx.restore()
                ctx.set_operator(cairo.OPERATOR_OVER)

        for aid, (cr, cg, cb), trk, ps, _pb, pw, ph, cx_off, cy_off, f_vis, l_vis in pills:
            idx = min(len(trk) - 1, frame)
            tx, ty, px, py, vw = trk[idx]
            if vw <= 0.02 or frame < f_vis or frame > l_vis:
                continue
            sp = min(1.0, _spring_py(frame - f_vis, 60))
            tail_fade = 1.0 - _smoothstep_py(max(f_vis + 12, l_vis - 18), l_vis + 1, frame)
            end_fade = 1.0 - _smoothstep_py(0.93, 0.99, u)
            vis = sp * min(tail_fade, end_fade) * vw
            if vis <= 0.02:
                continue

            lx = tx + (px - tx) * sp
            ly = ty + (py - ty) * sp

            ctx.set_line_width(2.65)
            ctx.set_line_cap(cairo.LINE_CAP_ROUND)
            ctx.set_source_rgba(cr, cg, cb, vis)
            ctx.move_to(tx, ty)
            ctx.line_to(lx, ly)
            ctx.stroke()

            ctx.arc(tx, ty, 5.6, 0.0, 2.0 * math.pi)
            ctx.fill()

            pulse_r = 10.6 + 1.1 * math.sin(frame * 0.14)
            ctx.set_line_width(1.85)
            ctx.set_source_rgba(cr, cg, cb, 0.76 * vis)
            ctx.arc(tx, ty, pulse_r, 0.0, 2.0 * math.pi)
            ctx.stroke()

            draw_x = px + cx_off - 0.5 * pw
            draw_y = py + cy_off - 0.5 * ph
            ctx.set_source_surface(ps, draw_x, draw_y)
            ctx.paint_with_alpha(vis)

        proc.stdin.write(canvas_buf)

    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"qtrle ffmpeg encode failed for {sid} ({lang})")
    shutil.move(tmp_mov, out_mov)
    return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, time.time() - t0, False


def main(manifest_path: str, anchors_path: str, out_dir_cn: str, out_dir_en: str, only_shots: str = ""):
    import concurrent.futures
    import json

    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    nm_link = os.path.join(REMOTION_APP, "node_modules")
    src_nm = "/content/remotion_env/app/node_modules"
    if not os.path.exists(nm_link):
        os.symlink(src_nm, nm_link)

    sprite_dir = "/content/ep05_v2_ssd/rgba_sprites"
    os.makedirs(sprite_dir, exist_ok=True)

    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep05_bilingual.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    node_exe = f"{NODE_BIN}/node" if os.path.exists(f"{NODE_BIN}/node") else "node"
    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    t0 = time.time()
    cmd = [node_exe, mjs_p, manifest_path, sprite_dir, out_dir_cn, out_dir_en]
    if only_shots:
        cmd.append(only_shots)
    subprocess.check_call(cmd, cwd=REMOTION_APP, env=env)

    manifest = json.load(open(manifest_path, "r", encoding="utf-8"))
    all_tracks = json.load(open(anchors_path, "r", encoding="utf-8"))
    only_set = set(s.strip() for s in only_shots.split(",") if s.strip()) if only_shots else None

    qtrle_tasks = []
    for lang, out_dir in [("cn", out_dir_cn), ("en", out_dir_en)]:
        os.makedirs(out_dir, exist_ok=True)
        for rec in manifest["shots"]:
            sid = rec["id"]
            if only_set and sid not in only_set:
                continue
            if rec["mode"] == "3d":
                out_mov = os.path.join(out_dir, f"{sid}_overlay.mov")
                qtrle_tasks.append((rec, lang, sprite_dir, all_tracks.get(sid, {}), out_mov))

    print(f"🎨 [Cairo ARGB32 -> Lossless qtrle Alpha] 6 核并发合成 {len(qtrle_tasks)} 支 1080p60 原生直通透明叠层...", flush=True)
    with concurrent.futures.ProcessPoolExecutor(max_workers=6) as pool:
        for sid, lang, sz_mb, dt, cached in pool.map(_render_single_qtrle_overlay, qtrle_tasks):
            tag = "Cached" if cached else f"{dt:.1f}s"
            print(f"  ✅ [Lossless Alpha {lang.upper()}] {sid}_overlay.mov (argb) -> {sz_mb:.2f} MB ({tag})", flush=True)

    print(f"🎉 EP05 V2 原生直通 Alpha 叠层与黑金 2D 图板全量就绪 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5] if len(sys.argv) > 5 else "")
