#!/usr/bin/env python3
"""
EP08 《一张塑料板吸出立体外壳——吸塑成型（Vacuum Thermoforming）硬核原理精讲》(中英双语版)
Remotion 4.x 单次 Webpack 打包 + 8 镜中英双语 2D 无透视正交图板 + pycairo 原生 ARGB qtrle 60fps 实锚引线叠层引擎
运行环境: /content/manim_env/bin/python (调用 /content/remotion_env/node/bin/node + pycairo)
"""
import concurrent.futures
import json
import math
import os
import subprocess
import sys
import time

REMOTION_APP = "/content/_ep08_remotion_app"
NODE_BIN = "/content/remotion_env/node/bin"

CALLOUT_SPECS = {
    "shot01": [
        ("tray_ribs", [-385,  -45], 0.08, "#F5B857", (0.961, 0.722, 0.341), "精密吸塑定位筋与防卡斜度壳体",          "Thermoformed Ribs & Drafted Shell"),
        ("alum_mold", [ 395, -145], 0.22, "#38BDF8", (0.220, 0.741, 0.973), "6061 单面铝合金模（成本仅注塑 1/10）",  "Single-Sided 6061 Mold (1/10 Cost)"),
        ("vent_grid", [-385,  145], 0.36, "#1FD18A", (0.122, 0.820, 0.541), "Ø0.6mm 拐角隐形抽真空微孔阵列 ✓",       "Ø0.6mm Corner Micro-Vent Array ✓"),
    ],
    "shot04": [
        ("plug_assist",  [ 425,  -55], 0.07, "#F5B857", (0.961, 0.722, 0.341), "聚甲醛低导热辅助压塞（预送顶料防减薄）", "Syntactic Plug Assist (Pushes Material Deep)"),
        ("formed_shell", [-395, -135], 0.22, "#38BDF8", (0.220, 0.741, 0.973), "高弹态软片 · -0.095MPa 负压瞬间贴模",    "Rubbery Sheet · -0.095MPa Vacuum Snap"),
        ("alum_cavity",  [ 375,   45], 0.38, "#1FD18A", (0.122, 0.820, 0.541), "6061 恒温水冷铝模 · 贴合定型脱模 ✓",     "Water-Cooled 6061 Mold · Rapid Chill ✓"),
    ],
    "shot06": [
        ("draft_wall",   [-235, -145], 0.07, "#F5B857", (0.961, 0.722, 0.341), "阳模 3°~5° 脱模斜度（防冷却收缩抱死）",  "3°–5° Male Draft Angle (No Shrink-Lock)"),
        ("trim_spindle", [ 280, -145], 0.22, "#38BDF8", (0.220, 0.741, 0.973), "五轴 CNC 高速铣刀（切除飞边与开窗口）",  "5-Axis CNC Router (Trims Flange & Windows)"),
        ("micro_vents",  [-365,  135], 0.38, "#1FD18A", (0.122, 0.820, 0.541), "凹角根部 Ø0.6mm 排气孔（零困气麻点 ✓）", "Ø0.6mm Corner-Root Vents (Zero Air Traps ✓)"),
    ],
    "shot11": [
        ("st1", [-10, -195], 0.06, "#F5B857", (0.961, 0.722, 0.341), "① 预烘裁切热塑原板",      "① Pre-Dried Flat Sheet"),
        ("st2", [  0, -255], 0.18, "#38BDF8", (0.220, 0.741, 0.973), "② 6061 微孔水冷铝模",     "② Micro-Vented 6061 Mold"),
        ("st3", [  0, -170], 0.30, "#F5B857", (0.961, 0.722, 0.341), "③ 负压贴模带飞边毛坯",    "③ Vacuum-Formed Blank"),
        ("st4", [ 10, -260], 0.44, "#1FD18A", (0.122, 0.820, 0.541), "④ 五轴铣边开窗成品壳 ✓",  "④ 5-Axis Trimmed Housing ✓"),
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
const CARD_BG = 'rgba(20, 16, 12, 0.92)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.65)';

const StarDustBackground = ({ frame }) => {
  const stars = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 68; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 24634.6345;
      arr.push({
        x: (s1 - Math.floor(s1)) * 1920,
        y: (s2 - Math.floor(s2)) * 1080,
        r: 1.2 + (i % 4) * 0.65,
        sp: 0.20 + (i % 5) * 0.08,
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
          const op = 0.22 + 0.45 * (0.5 + 0.5 * Math.sin(frame * 0.05 + st.ph));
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
      position: 'absolute', top: 32, right: 44, opacity,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, zIndex: 30,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        background: 'rgba(18, 14, 10, 0.86)',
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
        <span style={{ color: 'rgba(245,184,87,0.75)', fontSize: 13, fontWeight: 700, paddingRight: 10 }}>
          {lang === 'en' ? 'Orthographic Engineering View' : '正交工程视图'}
        </span>
      )}
    </div>
  );
};

const SubtitleDock = ({ subWhite, subGold, goldAlpha, opacity, lang, reserveGoldSlot = false, goldOnlyLayer = false }) => {
  const isEn = lang === 'en';
  return (
    <div style={{
      position: 'absolute', bottom: 34, left: 0, right: 0,
      display: 'flex', justifyContent: 'center', opacity, zIndex: 40,
    }}>
      <div style={{
        background: goldOnlyLayer ? 'transparent' : 'rgba(12, 9, 7, 0.90)',
        border: goldOnlyLayer ? '1.6px solid transparent' : `1.6px solid rgba(245, 184, 87, ${0.32 + 0.42 * goldAlpha})`,
        borderRadius: 20, padding: isEn ? '13px 32px' : '14px 36px',
        maxWidth: 1620, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7,
        boxShadow: goldOnlyLayer ? 'none' : '0 10px 28px rgba(0,0,0,0.65)',
      }}>
        <div style={{
          color: '#F4EFE6', fontSize: isEn ? 23 : 26, fontWeight: 700,
          letterSpacing: isEn ? 0.2 : 0.8, textAlign: 'center',
          visibility: goldOnlyLayer ? 'hidden' : 'visible',
        }}>
          {subWhite}
        </div>
        {(goldAlpha > 0.01 || reserveGoldSlot || goldOnlyLayer) && (
          <div style={{
            color: GOLD_BRIGHT, fontSize: isEn ? 25 : 29, fontWeight: 900,
            letterSpacing: isEn ? 0.3 : 1.0, textAlign: 'center',
            opacity: goldOnlyLayer ? 1.0 : goldAlpha,
            transform: goldOnlyLayer ? 'none' : `translateY(${(1 - goldAlpha) * 6}px)`,
            textShadow: '0 2px 14px rgba(245, 184, 87, 0.45)',
          }}>
            {subGold}
          </div>
        )}
      </div>
    </div>
  );
};

const CardsCompareBoard = ({ u, frame, fps, lang }) => {
  const en = lang === 'en';
  const cards = en ? [
    {
      title: 'Injection Molding',
      tag: '✕ Million-$ Twin Steel Mold',
      col: RED_WARN,
      sub: 'Melts pellets at 240°C under 100MPa pressure inside matched steel dies; huge tooling cost & months lead time',
      kind: 'inj',
    },
    {
      title: 'Blow Molding',
      tag: '△ Hollow Closed Containers Only',
      col: GOLD,
      sub: 'Inflates a molten tube parison inside split cavity halves—built strictly for bottles, drums & fuel tanks',
      kind: 'blow',
    },
    {
      title: 'Vacuum Thermoforming',
      tag: '✓ 90% Lower Mold Cost · Fast Shells',
      col: EMERALD,
      sub: 'Softens flat sheet to rubbery state + pulls 0.1MPa vacuum over ONE 6061 aluminum mold in seconds!',
      kind: 'vac',
    },
  ] : [
    {
      title: '高压双面注塑成型 (Injection)',
      tag: '✕ 双面钢模极贵 · 开模数月',
      col: RED_WARN,
      sub: '颗粒 240°C 彻底熔成液态，靠百兆帕高压打进昂贵双面钢模，大尺寸外壳模具动辄上百万',
      kind: 'inj',
    },
    {
      title: '中空挤出吹塑 (Blow Molding)',
      tag: '△ 专攻瓶罐油箱等闭口容器',
      col: GOLD,
      sub: '垂下热塑圆管型坯合模吹气贴壁，专门生产矿泉水瓶、化工桶与汽车中空油箱',
      kind: 'blow',
    },
    {
      title: '单面真空吸塑 (Thermoforming)',
      tag: '✓ 模具费省 90% · 大薄壳之王',
      col: EMERALD,
      sub: '板材只烤到高弹橡胶态，靠一口单面铝模抽真空贴合，几天出样、大尺寸外壳性价比无敌！',
      kind: 'vac',
    },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 70 }}>
      <div style={{ display: 'flex', gap: 34, width: 1740 }}>
        {cards.map((c, idx) => {
          const sp = spring({ frame: frame - idx * 14, fps, config: { damping: 16, stiffness: 120 } });
          return (
            <div key={idx} style={{
              flex: 1, background: CARD_BG,
              border: `2.4px solid ${idx === 2 ? EMERALD : CARD_BORDER}`,
              borderRadius: 24, padding: '28px 26px',
              opacity: sp, transform: `translateY(${(1 - sp) * 28}px)`,
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16,
            }}>
              <div style={{ color: '#FFF3D6', fontSize: en ? 26 : 27, fontWeight: 900, textAlign: 'center' }}>{c.title}</div>
              <svg width={440} height={240} viewBox="0 0 440 240">
                {c.kind === 'inj' && (
                  <g>
                    <rect x={95} y={40} width={250} height={65} rx={6} fill="#334155" stroke="#94A3B8" strokeWidth={2} />
                    <rect x={95} y={125} width={250} height={65} rx={6} fill="#334155" stroke="#94A3B8" strokeWidth={2} />
                    <path d="M 140 125 L 155 92 L 285 92 L 300 125" fill="none" stroke="#FF7849" strokeWidth={8} />
                    <rect x={212} y={16} width={16} height={76} fill="#FF7849" />
                    <text x={220} y={216} fill={RED_WARN} fontSize={18} fontWeight="800" textAnchor="middle">
                      {en ? '240°C Liquid Melt + 100MPa Twin Steel Dies' : '240°C 液态高压 + 昂贵上下双面钢模'}
                    </text>
                  </g>
                )}
                {c.kind === 'blow' && (
                  <g>
                    <rect x={115} y={36} width={92} height={152} rx={12} fill="#1E293B" stroke={GOLD} strokeWidth={2} />
                    <rect x={233} y={36} width={92} height={152} rx={12} fill="#1E293B" stroke={GOLD} strokeWidth={2} />
                    <ellipse cx={220} cy={118} rx={48} ry={58} fill="rgba(245,184,87,0.22)" stroke={GOLD_BRIGHT} strokeWidth={5} />
                    <line x1={220} y1={18} x2={220} y2={95} stroke={CYAN} strokeWidth={4} strokeDasharray="6 4" />
                    <text x={220} y={216} fill={GOLD_BRIGHT} fontSize={18} fontWeight="800" textAnchor="middle">
                      {en ? 'Compressed Air Inflates Hollow Bottle' : '管坯吹气膨胀 · 仅限中空瓶罐'}
                    </text>
                  </g>
                )}
                {c.kind === 'vac' && (
                  <g>
                    <path d="M 110 175 L 330 175 L 305 110 L 135 110 Z" fill="#64748B" stroke="#CBD5E1" strokeWidth={2.5} />
                    <path d="M 85 170 L 128 170 L 135 104 L 305 104 L 312 170 L 355 170" fill="none" stroke={EMERALD} strokeWidth={6} strokeLinejoin="round" />
                    {[-55, 0, 55].map((dx, k) => (
                      <line key={k} x1={220 + dx} y1={52} x2={220 + dx} y2={92} stroke={CYAN} strokeWidth={3.5} />
                    ))}
                    <text x={220} y={40} fill={CYAN} fontSize={17} fontWeight="800" textAnchor="middle">
                      {en ? 'Atmospheric Push (10 t/m²) ↓' : '上方大气压 (10吨/m²) 下压 ↓'}
                    </text>
                    <text x={220} y={216} fill={EMERALD} fontSize={18} fontWeight="800" textAnchor="middle">
                      {en ? 'Rubbery Sheet + Single 6061 Mold ✓' : '高弹橡胶态软片 + 单面 6061 铝模 ✓'}
                    </text>
                  </g>
                )}
              </svg>
              <div style={{ color: '#DDD4C6', fontSize: en ? 18.5 : 19.5, lineHeight: 1.48, textAlign: 'center', minHeight: 86 }}>
                {c.sub}
              </div>
              <div style={{
                padding: '8px 20px', borderRadius: 999,
                border: `1.8px solid ${c.col}`, color: c.col, fontSize: 18, fontWeight: 800,
              }}>
                {c.tag}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

const OrthoMachineCutaway = ({ u, lang }) => {
  const en = lang === 'en';
  const sag = 18 * Math.sin(u * Math.PI);
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 68 }}>
      <div style={{ display: 'flex', gap: 36, width: 1760, alignItems: 'stretch' }}>
        <div style={{ flex: 1.18, background: CARD_BG, border: `2px solid ${CARD_BORDER}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 25, fontWeight: 900, marginBottom: 8, textAlign: 'center' }}>
            {en ? 'Vacuum Thermoforming Station: IR Softening + 0.1MPa Atmospheric Push' : '真空吸塑正交剖面：远红外软化 + 10 吨/m² 大气压贴模'}
          </div>
          <svg width={940} height={470} viewBox="0 0 940 470">
            {[150, 275, 400, 525, 650].map((xx, i) => (
              <g key={i}>
                <rect x={xx} y={32} width={105} height={30} rx={5} fill="#7C2D12" stroke="#FB923C" strokeWidth={2.2} />
                <line x1={xx + 52} y1={68} x2={xx + 52} y2={112} stroke="#FB923C" strokeWidth={2.2} strokeDasharray="5 5" />
              </g>
            ))}
            <text x={452} y={22} fill="#FDBA74" fontSize={17} fontWeight="800" textAnchor="middle">
              {en ? 'Ceramic Infrared Heater Matrix (Softens Sheet to 140–175°C Rubbery State)' : '远红外陶瓷电热砖阵列（精准把板材烤软至 140~175°C 高弹橡胶态）'}
            </text>
            <rect x={95} y={145} width={70} height={22} rx={4} fill="#475569" stroke="#CBD5E1" strokeWidth={2} />
            <rect x={95} y={175} width={70} height={22} rx={4} fill="#475569" stroke="#CBD5E1" strokeWidth={2} />
            <rect x={745} y={145} width={70} height={22} rx={4} fill="#475569" stroke="#CBD5E1" strokeWidth={2} />
            <rect x={745} y={175} width={70} height={22} rx={4} fill="#475569" stroke="#CBD5E1" strokeWidth={2} />
            <path d={`M 110 171 Q 455 ${198 + sag} 800 171`} fill="none" stroke={GOLD_BRIGHT} strokeWidth={9} strokeLinecap="round" />
            <text x={455} y={134} fill={CYAN} fontSize={18} fontWeight="900" textAnchor="middle">
              {en ? '101.3 kPa Atmospheric Pressure = 10.3 Tons / m² Pushing Down ↓' : '上方 1 个标准大气压 = 每平方米 10.3 吨重锤向下猛压 ↓'}
            </text>
            <path d="M 215 360 L 695 360 L 650 245 L 540 245 L 520 305 L 390 305 L 370 245 L 260 245 Z" fill="#64748B" stroke="#E2E8F0" strokeWidth={2.5} />
            <rect x={165} y={360} width={580} height={58} rx={8} fill="#1E293B" stroke={CYAN} strokeWidth={2.2} />
            {[235, 385, 525, 675].map((vx, k) => (
              <line key={k} x1={vx} y1={305} x2={vx} y2={368} stroke={CYAN} strokeWidth={3} strokeDasharray="4 3" />
            ))}
            <text x={455} y={396} fill={CYAN} fontSize={18} fontWeight="900" textAnchor="middle">
              {en ? 'Vacuum Surge Tank (-0.095 MPa) Evacuates Air via Ø0.6mm Vents' : '底部真空储能罐 (-0.095 MPa) 经 Ø0.6mm 微孔瞬间抽空夹层空气'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 0.85, display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ flex: 1, background: CARD_BG, border: `2px solid ${GOLD}`, borderRadius: 22, padding: 26 }}>
            <div style={{ color: GOLD_BRIGHT, fontSize: 24, fontWeight: 900, marginBottom: 10 }}>
              {en ? '🔥 Rule 1: Rubbery State, NEVER Liquid!' : '🔥 核心秘诀一：高弹橡胶态，绝不能烧化！'}
            </div>
            <div style={{ color: '#EAE0D0', fontSize: 20, lineHeight: 1.55 }}>
              {en
                ? 'Thermoplastic sheets (ABS ~160°C, PETG ~145°C) must stop in the viscoelastic rubbery plateau—pliable like warm pizza cheese. Heating to full melt causes catastrophic sag and tear-through!'
                : '热塑性板材（ABS 约 160°C、PETG 约 145°C）只能烤到分子链可滑移的“高弹橡胶态”，柔韧不断裂；一旦真烧化成液体就会当场漏穿滴落！'}
            </div>
          </div>
          <div style={{ flex: 1, background: CARD_BG, border: `2px solid ${CYAN}`, borderRadius: 22, padding: 26 }}>
            <div style={{ color: CYAN, fontSize: 24, fontWeight: 900, marginBottom: 10 }}>
              {en ? '🌪️ Rule 2: Atmosphere Is the Upper Die!' : '🌪️ 核心秘诀二：大气压就是免费“上模”！'}
            </div>
            <div style={{ color: '#EAE0D0', fontSize: 20, lineHeight: 1.55 }}>
              {en
                ? 'Vacuum does not "pull" alone—evacuating air underneath (-0.095 MPa) unleashes 10.3 metric tons per square meter of ambient air pressure above, stamping crisp ribs onto one aluminum mold!'
                : '真空泵抽走模腔空气（-0.095 MPa）后，真正发力的是上方无处不在的大气压——每平方米高达 10.3 吨推力充当免费“柔性上模”！'}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OrthoPlugPrestretch = ({ u, lang }) => {
  const en = lang === 'en';
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 68 }}>
      <div style={{ display: 'flex', gap: 36, width: 1740 }}>
        <div style={{ flex: 1, background: 'rgba(28,16,16,0.94)', border: `2.4px solid ${RED_WARN}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: RED_WARN, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
            {en ? '✕ Direct Vacuum into Deep Cavity (Paper-Thin Corners)' : '✕ 直接硬抽深坑：模口先冻硬，底角扯得薄如蝉翼！'}
          </div>
          <svg width={800} height={415} viewBox="0 0 800 415">
            <path d="M 140 95 L 250 95 L 250 325 L 550 325 L 550 95 L 660 95 L 660 365 L 140 365 Z" fill="#475569" stroke="#CBD5E1" strokeWidth={2.5} />
            <path d="M 140 86 L 256 86 L 260 318 L 540 318 L 544 86 L 660 86" fill="none" stroke={GOLD} strokeWidth={10} />
            <circle cx={262} cy={316} r={22} fill="none" stroke={RED_WARN} strokeWidth={3.5} strokeDasharray="5 4" />
            <circle cx={538} cy={316} r={22} fill="none" stroke={RED_WARN} strokeWidth={3.5} strokeDasharray="5 4" />
            <rect x={165} y={132} width={470} height={36} rx={10} fill="rgba(24,14,14,0.92)" stroke="rgba(252,165,165,0.45)" strokeWidth={1.4} />
            <text x={400} y={156} fill="#FCA5A5" fontSize={18.5} fontWeight="800" textAnchor="middle">
              {en ? 'Edges Touch Cold Mold & Freeze Thick (3.0mm)' : '边缘先碰冷铝模瞬间冻硬，死死锁住不延展 (3.0mm)'}
            </text>
            <text x={400} y={398} fill={RED_WARN} fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? 'Bottom Corners Thin to 0.4mm → Cracks Instantly! ✕' : '坑底拐角被硬扯到仅剩 0.4mm → 一按就裂 ✕'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 1, background: 'rgba(16,28,22,0.94)', border: `2.4px solid ${EMERALD}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: EMERALD, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
            {en ? '✓ Bubble Pre-Stretch + Syntactic Plug Assist' : '✓ 气动吹泡预拉伸 + 低导热压塞送胶：均匀度翻 3 倍！'}
          </div>
          <svg width={800} height={415} viewBox="0 0 800 415">
            <path d="M 140 135 L 250 135 L 250 335 L 550 335 L 550 135 L 660 135 L 660 370 L 140 370 Z" fill="#475569" stroke="#CBD5E1" strokeWidth={2.5} />
            <path d="M 180 130 Q 400 22 620 130" fill="none" stroke={CYAN} strokeWidth={3} strokeDasharray="8 6" />
            <rect x={315} y={115} width={170} height={155} rx={22} fill="#E2E8F0" stroke={GOLD_BRIGHT} strokeWidth={3} />
            <rect x={386} y={40} width={28} height={75} fill="#94A3B8" />
            <path d="M 180 130 L 258 130 L 266 322 L 534 322 L 542 130 L 620 130" fill="none" stroke={EMERALD} strokeWidth={8.5} strokeLinejoin="round" />
            <text x={400} y={198} fill="#1E293B" fontSize={20} fontWeight="900" textAnchor="middle">
              {en ? 'POM / Foam Plug' : '低导热聚甲醛压塞'}
            </text>
            <text x={400} y={398} fill={EMERALD} fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? '1) Pre-Blow Bubble  2) Plug Carries Thick Top Down  3) Vacuum Snap ✓' : '① 先吹泡均拉 → ② 压塞把厚料送入坑底 → ③ 抽真空均匀贴壁 ✓'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OrthoMaleVsFemale = ({ u, lang }) => {
  const en = lang === 'en';
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 68 }}>
      <div style={{ display: 'flex', gap: 36, width: 1740 }}>
        <div style={{ flex: 1, background: CARD_BG, border: `2.4px solid ${GOLD}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
            {en ? 'Male (Positive) Mold · Tight Inner Dimensions' : '阳模（凸模 Male Mold）· 内腔配合尺寸极精准'}
          </div>
          <svg width={800} height={415} viewBox="0 0 800 415">
            <polygon points="210,330 590,330 535,135 265,135" fill="#64748B" stroke="#E2E8F0" strokeWidth={2.5} />
            <path d="M 145 330 L 204 330 L 259 127 L 541 127 L 596 330 L 655 330" fill="none" stroke={GOLD_BRIGHT} strokeWidth={10} strokeLinejoin="round" />
            <text x={400} y={92} fill={GOLD_BRIGHT} fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? 'Thickest at Top Crown · Exact Inner Cavity Fit' : '顶部最厚实 · 内表面紧贴铝模（卡位尺寸极准）'}
            </text>
            <rect x={140} y={219} width={520} height={38} rx={12} fill="rgba(16,13,10,0.92)" stroke={GOLD} strokeWidth={1.5} />
            <text x={400} y={245} fill="#FFF" fontSize={19.5} fontWeight="900" textAnchor="middle">
              {en ? 'Shrinks INWARD Onto Core → Must Have 3°–5° Draft!' : '冷却收缩死死箍紧凸模 → 侧壁必须留 3°~5° 斜度！'}
            </text>
            <rect x={165} y={358} width={470} height={40} rx={20} fill="rgba(245,184,87,0.16)" stroke={GOLD} strokeWidth={1.8} />
            <text x={400} y={385} fill={GOLD_BRIGHT} fontSize={19} fontWeight="800" textAnchor="middle">
              {en ? 'Best For: Precision ESD Trays, Inner Liners & Blisters ✓' : '首选场景：精密电子防静电内托、冰箱内胆、定位泡壳 ✓'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 1, background: 'rgba(14,24,34,0.95)', border: `2.4px solid ${CYAN}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: CYAN, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
            {en ? 'Female (Negative) Mold · Crisp Cosmetic Exterior' : '阴模（凹模 Female Mold）· 外观皮纹精致好脱模'}
          </div>
          <svg width={800} height={415} viewBox="0 0 800 415">
            <path d="M 145 125 L 245 125 L 265 320 L 535 320 L 555 125 L 655 125 L 655 348 L 145 348 Z" fill="#475569" stroke="#CBD5E1" strokeWidth={2.5} />
            <path d="M 160 117 L 252 117 L 272 312 L 528 312 L 548 117 L 640 117" fill="none" stroke={CYAN} strokeWidth={10} strokeLinejoin="round" />
            <text x={400} y={88} fill={CYAN} fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? 'Outer Skin Presses Mold Wall → Crisp Leather/Matte Grain!' : '外表面紧贴模壁 → 完美复刻皮纹、晒纹与棱线外观！'}
            </text>
            <rect x={140} y={199} width={520} height={38} rx={12} fill="rgba(10,18,28,0.92)" stroke={CYAN} strokeWidth={1.5} />
            <text x={400} y={225} fill="#BAE6FD" fontSize={19.5} fontWeight="900" textAnchor="middle">
              {en ? 'Shrinks AWAY From Cavity → Needs Only 1°–2° Draft!' : '冷却向内收缩自动离开模壁 → 仅需 1°~2° 斜度轻松出模！'}
            </text>
            <rect x={165} y={358} width={470} height={40} rx={20} fill="rgba(56,189,248,0.16)" stroke={CYAN} strokeWidth={1.8} />
            <text x={400} y={385} fill={EMERALD} fontSize={19} fontWeight="800" textAnchor="middle">
              {en ? 'Best For: Medical CT Housings, Auto Panels & Luggage ✓' : '首选场景：医疗设备外壳、高铁汽车饰板、行李箱壳 ✓'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OrthoVentsAndZones = ({ u, lang }) => {
  const en = lang === 'en';
  const zones = [
    [115, 110, 110, 110, 115],
    [110,  92,  85,  92, 110],
    [115, 110, 110, 110, 115],
  ];
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 68 }}>
      <div style={{ display: 'flex', gap: 36, width: 1740 }}>
        <div style={{ flex: 1, background: CARD_BG, border: `2.4px solid ${GOLD}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
            {en ? '1. Corner-Root Vent Sizing: 0.4–0.8mm Golden Window' : '铁律一：拐角根部抽气孔径严控 0.4 ~ 0.8 mm'}
          </div>
          <svg width={800} height={405} viewBox="0 0 800 405">
            <rect x={45} y={45} width={335} height={330} rx={16} fill="rgba(45,18,18,0.85)" stroke={RED_WARN} strokeWidth={2} />
            <text x={212} y={82} fill={RED_WARN} fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? '✕ Oversized Hole (>1.2mm)' : '✕ 孔径过大 (>1.2mm)'}
            </text>
            <rect x={95} y={225} width={95} height={85} fill="#64748B" />
            <rect x={235} y={225} width={95} height={85} fill="#64748B" />
            <path d="M 95 215 L 195 215 Q 212 275 230 215 L 330 215" fill="none" stroke={GOLD_BRIGHT} strokeWidth={10} />
            <text x={212} y={345} fill="#FCA5A5" fontSize={18} fontWeight="800" textAnchor="middle">
              {en ? 'Soft Sheet Sucks In → Ugly Nipple Bump!' : '软片被吸进大孔 → 外表面长出难看凸点！'}
            </text>
            <rect x={420} y={45} width={335} height={330} rx={16} fill="rgba(16,35,26,0.85)" stroke={EMERALD} strokeWidth={2} />
            <text x={587} y={82} fill={EMERALD} fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? '✓ Micro-Slot / Ø0.6mm Drill' : '✓ 标准微孔 (Ø0.4~0.8mm)'}
            </text>
            <rect x={470} y={225} width={110} height={85} fill="#64748B" />
            <rect x={594} y={225} width={110} height={85} fill="#64748B" />
            <line x1={587} y1={225} x2={587} y2={310} stroke={CYAN} strokeWidth={4} />
            <line x1={470} y1={215} x2={704} y2={215} stroke={EMERALD} strokeWidth={10} />
            <text x={587} y={345} fill={EMERALD} fontSize={18} fontWeight="800" textAnchor="middle">
              {en ? 'Fast Air Escape · Flawless Smooth Skin ✓' : '空气秒排空 · 外观平整看不出任何痕迹 ✓'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 1, background: CARD_BG, border: `2.4px solid ${CYAN}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: CYAN, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
            {en ? '2. Zoned IR Heater Matrix (+15% Edge Compensation)' : '铁律二：分区控温红外砖矩阵（四周加高 15% 功率）'}
          </div>
          <svg width={800} height={405} viewBox="0 0 800 405">
            {zones.map((row, rIdx) =>
              row.map((pct, cIdx) => {
                const hot = pct >= 110;
                const xx = 85 + cIdx * 130;
                const yy = 52 + rIdx * 92;
                return (
                  <g key={`${rIdx}-${cIdx}`}>
                    <rect
                      x={xx} y={yy} width={114} height={76} rx={12}
                      fill={hot ? 'rgba(234,88,12,0.38)' : 'rgba(245,184,87,0.20)'}
                      stroke={hot ? '#FB923C' : GOLD} strokeWidth={2.4}
                    />
                    <text x={xx + 57} y={yy + 46} fill="#FFF" fontSize={24} fontWeight="900" textAnchor="middle">
                      {pct}%
                    </text>
                  </g>
                );
              })
            )}
            <text x={400} y={366} fill={EMERALD} fontSize={en ? 17 : 19} fontWeight="900" textAnchor="middle">
              {en
                ? 'Outer Frame Loses Heat Fast → +15% Edge Boost Delivers Uniform Sheet Temp ✓'
                : '压片框四周向空气散热极快 → 外圈设 110%~115%、中心压至 85% 才能全板同温 ✓'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const OrthoWebbingBlisters = ({ u, lang }) => {
  const en = lang === 'en';
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 68 }}>
      <div style={{ display: 'flex', gap: 36, width: 1740 }}>
        <div style={{ flex: 1, background: 'rgba(28,16,16,0.94)', border: `2.4px solid ${RED_WARN}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: RED_WARN, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 12 }}>
            {en ? '✕ Classic Defects: Webbing Bridges & Moisture Blisters' : '✕ 车间头号废品：“拉筋死褶 (Webbing)”与吸潮炸泡'}
          </div>
          <svg width={800} height={400} viewBox="0 0 800 400">
            <rect x={165} y={135} width={120} height={175} rx={10} fill="#64748B" />
            <rect x={345} y={135} width={120} height={175} rx={10} fill="#64748B" />
            <path d="M 110 310 L 160 128 L 290 128 L 315 225 L 340 128 L 470 128 L 520 310" fill="none" stroke={RED_WARN} strokeWidth={8} />
            <text x={315} y={96} fill={RED_WARN} fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? 'Gap < 2H → Pleated Webbing Fold!' : '凸台间距 < 2H → 多余软片挤成死褶“拉筋”！'}
            </text>
            <rect x={555} y={150} width={195} height={155} rx={14} fill="rgba(255,94,94,0.16)" stroke={RED_WARN} strokeWidth={2} />
            {[595, 645, 695, 620, 675].map((bx, i) => (
              <circle key={i} cx={bx} cy={210 + (i % 2) * 34} r={12} fill="rgba(254,202,202,0.5)" stroke={RED_WARN} strokeWidth={2.5} />
            ))}
            <text x={652} y={342} fill="#FCA5A5" fontSize={19} fontWeight="800" textAnchor="middle">
              {en ? 'Wet ABS/PC Boils Into Blisters ✕' : '未烘 ABS/PC 水汽沸腾炸泡 ✕'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 1, background: 'rgba(16,28,22,0.94)', border: `2.4px solid ${EMERALD}`, borderRadius: 24, padding: 26 }}>
          <div style={{ color: EMERALD, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 12 }}>
            {en ? '✓ Root-Cause Fixes: Spacing ≥ 2H + 80°C Pre-Drying' : '✓ 工艺师标准根治：间距 ≥ 2H + 80°C 预烘除湿 3h'}
          </div>
          <svg width={800} height={400} viewBox="0 0 800 400">
            <rect x={115} y={145} width={115} height={165} rx={10} fill="#64748B" />
            <rect x={425} y={145} width={115} height={165} rx={10} fill="#64748B" />
            <path d="M 70 310 L 110 138 L 235 138 L 255 304 L 400 304 L 420 138 L 545 138 L 585 310" fill="none" stroke={EMERALD} strokeWidth={8} strokeLinejoin="round" />
            <text x={328} y={346} fill={EMERALD} fontSize={20} fontWeight="900" textAnchor="middle">
              {en ? 'Spacing ≥ 2 × Height · Flat & Clean ✓' : '间距 ≥ 2 倍高度 · 平整到底 ✓'}
            </text>
            <rect x={605} y={130} width={160} height={180} rx={14} fill="rgba(31,209,138,0.14)" stroke={EMERALD} strokeWidth={2.2} />
            <text x={685} y={192} fill={GOLD_BRIGHT} fontSize={22} fontWeight="900" textAnchor="middle">80°C × 3h</text>
            <text x={685} y={232} fill="#EAE0D0" fontSize={18} fontWeight="800" textAnchor="middle">
              {en ? 'Oven Pre-Dry' : '热风烘箱除湿'}
            </text>
            <text x={685} y={272} fill={CYAN} fontSize={18} fontWeight="800" textAnchor="middle">
              {en ? '+ 60°C Mold Water' : '+ 60°C 恒温模水'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

const DesignMatrixBoard = ({ frame, fps, lang }) => {
  const en = lang === 'en';
  const spL = spring({ frame: frame - 4, fps, config: { damping: 16 } });
  const spR = spring({ frame: frame - 18, fps, config: { damping: 16 } });
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 68 }}>
      <div style={{ display: 'flex', gap: 36, width: 1740 }}>
        <div style={{
          flex: 1, background: CARD_BG, border: `2.4px solid ${GOLD}`, borderRadius: 24, padding: 30,
          opacity: spL, transform: `translateY(${(1 - spL) * 24}px)`,
        }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 28, fontWeight: 900, marginBottom: 18 }}>
            {en ? '⚡ Thin-Gauge Roll-Fed (0.15 – 1.5 mm)' : '⚡ 薄片高速卷材吸塑（板厚 0.15 ~ 1.5 mm）'}
          </div>
          {(en ? [
            ['50 Cycles / Minute Automation', 'Continuous roll feed: IR heat → vacuum/pressure form → steel-rule die punch in one line ✓'],
            ['Core Materials: PET / PP / PS / PVC', 'Crystal medical sterile blisters, ESD chip carrier trays, fresh-food clamshells & cup lids ✓'],
            ['Ultra-Low Unit Cost', 'Aluminum multi-cavity mold pays off in days; unbeatable high-speed packaging economics ✓'],
          ] : [
            ['每分钟 30~50 模全自动连线', '卷材进料 → 红外秒烤 → 正负压吸塑 → 刀模冲切码垛一气呵成 ✓'],
            ['主力材料：PET / PP / PS / PVC', '无菌医疗器械泡壳、芯片防静电周转托盘、生鲜果盒与奶茶杯盖 ✓'],
            ['开模极快 · 单件几分钱', '多穴铝合金模几天出样，高频快消与精密电子内包装绝对主力 ✓'],
          ]).map(([t, d], idx) => (
            <div key={idx} style={{ marginBottom: 16, padding: '14px 18px', borderRadius: 16, background: 'rgba(245,184,87,0.08)', border: '1px solid rgba(245,184,87,0.35)' }}>
              <div style={{ color: GOLD_BRIGHT, fontSize: 22, fontWeight: 800 }}>{t}</div>
              <div style={{ color: '#D6CEBF', fontSize: 18, marginTop: 4 }}>{d}</div>
            </div>
          ))}
        </div>

        <div style={{
          flex: 1, background: 'rgba(14, 24, 34, 0.94)', border: `2.4px solid ${EMERALD}`, borderRadius: 24, padding: 30,
          opacity: spR, transform: `translateY(${(1 - spR) * 24}px)`,
        }}>
          <div style={{ color: EMERALD, fontSize: 28, fontWeight: 900, marginBottom: 18 }}>
            {en ? '🛡️ Heavy-Gauge Cut-Sheet (2.0 – 12.0 mm)' : '🛡️ 厚片重载板材吸塑（板厚 2.0 ~ 12.0 mm）'}
          </div>
          {(en ? [
            ['Replaces Million-$ Injection Molds', 'Ideal for 200 to 20,000 large housings per year—saves 85%–92% upfront tooling investment ✓'],
            ['Core Materials: ABS / PC / PMMA / HDPE', 'Medical CT & analyzer housings, high-speed rail trims, EV battery covers & luggage shells ✓'],
            ['5-Axis CNC Trim + Draw Ratio Law', 'Keep single-draw H:W ≤ 0.5:1 (up to 1.5:1 with bubble + plug assist), finished by 5-axis CNC ✓'],
          ] : [
            ['中小批量替代百万级注塑大模', '年产 200~20,000 件大型结构外壳黄金区间，立省 85%~92% 模具投资 ✓'],
            ['主力材料：ABS / PC / 亚克力 / HDPE', '医疗 CT 与生化仪大机壳、高铁航空座椅护板、物流托盘与行李箱壳 ✓'],
            ['五轴铣边 + 深宽比极限红线', '常规深宽比 H:W ≤ 0.5:1（加预吹泡+压塞可达 1.5:1），后道五轴铣孔媲美注塑 ✓'],
          ]).map(([t, d], idx) => (
            <div key={idx} style={{
              marginBottom: 16, padding: '14px 18px', borderRadius: 16,
              background: idx === 2 ? 'rgba(56,189,248,0.12)' : 'rgba(31,209,138,0.10)',
              border: `1.4px solid ${idx === 2 ? CYAN : EMERALD}`,
            }}>
              <div style={{ color: idx === 2 ? CYAN : EMERALD, fontSize: 22, fontWeight: 900 }}>{t}</div>
              <div style={{ color: '#EAE0D0', fontSize: 18, marginTop: 4 }}>{d}</div>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const SummaryTableBoard = ({ frame, fps, lang }) => {
  const en = lang === 'en';
  const rows = en ? [
    ['Core Physics', 'Heat sheet strictly to viscoelastic rubbery state + -0.095MPa vacuum (~10.3 t/m² air push) over single mold'],
    ['Thin vs Heavy Gauge', '≤1.5mm roll-fed high-speed blister/ESD trays (50/min) vs 2–12mm cut-sheet medical/rail/auto housings'],
    ['Male vs Female Draft', 'Male mold (inner fit accurate) needs 3°–5° draft; Female mold (cosmetic outer grain) needs 1°–2° draft'],
    ['Deep-Draw Uniformity', 'For depth-to-width H:W > 0.5, use pre-blow bubble + low-conductivity syntactic foam / POM plug assist'],
    ['Micro-Vent Sizing', 'Drill Ø0.4–0.8mm vents in every concave root (>1.2mm leaves nipple bumps) + boost outer IR heaters +15%'],
    ['Webbing & Moisture', 'Keep tall boss spacing ≥ 2 × height against webbing folds; pre-dry ABS/PC at 80°C × 3h against blisters'],
    ['Mold Temperature', 'Circulate 50–75°C tempered water inside 6061 aluminum mold to prevent chill marks & warping'],
  ] : [
    ['成型物理本质', '板材仅烤至高弹橡胶态（绝不熔化漏穿）+ -0.095MPa 真空释放每平米 10.3 吨大气压贴合单面铝模'],
    ['薄片 vs 厚片分界', '≤1.5mm 卷材高速连冲带吸（50模/分泡壳托盘）；2~12mm 厚片专攻医疗CT机壳、高铁内饰与行李箱'],
    ['阴阳模斜度铁律', '阳模内腔准但冷却抱紧，须留 3°~5° 斜度；阴模外皮纹精致且向内收缩，仅需 1°~2° 即可顺滑脱模'],
    ['深腔均匀壁厚法', '深宽比 H:W > 0.5 必上“气动吹泡预拉伸 + 聚甲醛低导热压塞送胶”，拐角壁厚均匀度提升 3 倍'],
    ['排气微孔与控温', '每个凹角最低点打 Ø0.4~0.8mm 微孔（过大留乳头凸点）；外圈红外砖加高 15% 功率补偿边缘散热'],
    ['防拉筋与防炸泡', '相邻高凸台间距必须 ≥ 2 倍高度防死褶网纹；ABS / PC 成型前必须 80°C 烘箱除湿 3 小时防起泡'],
    ['黄金铝模水温', '6061 铝模内通 50~75°C 恒温循环水，兼顾快速定型与消除表面激冷水波纹'],
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 72 }}>
      <div style={{
        width: 1740, background: CARD_BG, border: `2.4px solid ${GOLD}`,
        borderRadius: 26, padding: '26px 34px',
      }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: en ? 29 : 31, fontWeight: 900, textAlign: 'center', marginBottom: 16 }}>
          {en
            ? 'Vacuum Thermoforming · Master Engineering & Troubleshooting Cheat Sheet'
            : '真空吸塑成型（Thermoforming）· 核心参数与防翻车速查总表'}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {rows.map(([k, v], idx) => {
            const sp = spring({ frame: frame - idx * 5, fps, config: { damping: 18, stiffness: 140 } });
            return (
              <div key={idx} style={{
                display: 'flex', alignItems: 'center', padding: '11px 20px', borderRadius: 13,
                background: idx % 2 === 0 ? 'rgba(245,184,87,0.09)' : 'rgba(255,255,255,0.03)',
                borderLeft: `5px solid ${idx === 3 || idx === 5 ? EMERALD : GOLD}`,
                opacity: sp, transform: `translateX(${(1 - sp) * -22}px)`,
              }}>
                <div style={{ width: en ? 290 : 255, color: GOLD_BRIGHT, fontSize: en ? 20 : 21, fontWeight: 900 }}>{k}</div>
                <div style={{ flex: 1, color: '#F3ECE0', fontSize: en ? 19 : 20, fontWeight: 600 }}>{v}</div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

export const ShotScene = ({ shot, lang = 'cn', hudVariant = 'full', pillLabel = '', pillColor = '#F5B857' }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const u = frame / Math.max(1, durationInFrames - 1);

  if (hudVariant === 'pill_only') {
    return (
      <AbsoluteFill style={{ backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center' }}>
        <div style={{
          background: 'rgba(14, 11, 8, 0.92)',
          border: `2.2px solid ${pillColor}`,
          borderRadius: 999,
          padding: lang === 'en' ? '10px 22px' : '10px 24px',
          color: '#FFF6E5',
          fontSize: lang === 'en' ? 19 : 21,
          fontWeight: 800,
          letterSpacing: lang === 'en' ? 0.2 : 0.6,
          whiteSpace: 'nowrap',
          boxShadow: '0 6px 18px rgba(0,0,0,0.55)',
        }}>
          {pillLabel}
        </div>
      </AbsoluteFill>
    );
  }

  const is3D = shot.mode === '3d';
  const isStaticHud = hudVariant === 'hud_pre' || hudVariant === 'hud_gold';
  const edgeFade = isStaticHud ? 1.0 : (smoothstep(0.0, 0.04, u) * (1.0 - smoothstep(0.95, 1.0, u)));
  const goldStart = lang === 'en' ? (shot.gold_start_u_en || 0.45) : (shot.gold_start_u_cn || 0.45);
  const goldAlpha = hudVariant === 'hud_pre'
    ? 0.0
    : (hudVariant === 'hud_gold' ? 1.0 : smoothstep(goldStart, goldStart + 0.07, u));

  const chTitle = lang === 'en' ? shot.chapter_title_en : shot.chapter_title_cn;
  const subW = lang === 'en' ? shot.sub_white_en : shot.sub_white_cn;
  const subG = lang === 'en' ? shot.sub_gold_en : shot.sub_gold_cn;

  return (
    <AbsoluteFill style={{ backgroundColor: is3D ? 'transparent' : '#0B0907', fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif' }}>
      {!is3D && <StarDustBackground frame={frame} />}
      {shot.mode === '2d_cards_compare' && <CardsCompareBoard u={u} frame={frame} fps={fps} lang={lang} />}
      {shot.mode === '2d_ortho_machine_cutaway' && <OrthoMachineCutaway u={u} lang={lang} />}
      {shot.mode === '2d_ortho_plug_prestretch' && <OrthoPlugPrestretch u={u} lang={lang} />}
      {shot.mode === '2d_ortho_male_vs_female' && <OrthoMaleVsFemale u={u} lang={lang} />}
      {shot.mode === '2d_ortho_vents_and_zones' && <OrthoVentsAndZones u={u} lang={lang} />}
      {shot.mode === '2d_ortho_webbing_blisters' && <OrthoWebbingBlisters u={u} lang={lang} />}
      {shot.mode === '2d_design_matrix' && <DesignMatrixBoard frame={frame} fps={fps} lang={lang} />}
      {shot.mode === '2d_summary_table' && <SummaryTableBoard frame={frame} fps={fps} lang={lang} />}

      {hudVariant !== 'hud_gold' && (
        <ChapterIndicator chapter={shot.chapter} chapterTitle={chTitle} lang={lang} isOrtho={shot.mode.includes('ortho')} opacity={edgeFade} />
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

export const RemotionRoot = () => {
  return (
    <>
      <Composition
        id="ShotComp"
        component={ShotScene}
        durationInFrames={300}
        fps={60}
        width={1920}
        height={1080}
        defaultProps={{ shot: { id: 'shot01', mode: '3d', chapter: 0 }, lang: 'cn', hudVariant: 'full' }}
        calculateMetadata={({ props }) => ({
          durationInFrames: Math.max(2, props.shot?.frames || 300),
          fps: 60,
          width: props.hudVariant === 'pill_only' ? 960 : 1920,
          height: props.hudVariant === 'pill_only' ? 160 : 1080,
        })}
      />
    </>
  );
};

registerRoot(RemotionRoot);
'''

RENDER_MJS = r'''import path from 'path';
import fs from 'fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const manifestPath = process.argv[2];
const specsPath = process.argv[3];
const outCnDir = process.argv[4];
const outEnDir = process.argv[5];
const spriteDir = process.argv[6];

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
const calloutSpecs = JSON.parse(fs.readFileSync(specsPath, 'utf-8'));
fs.mkdirSync(outCnDir, { recursive: true });
fs.mkdirSync(outEnDir, { recursive: true });
fs.mkdirSync(spriteDir, { recursive: true });

console.log('⚛️ [Remotion EP08 Bilingual] Bundling @指尖3D Vacuum Thermoforming Engine (concurrency=8)...');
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
      const t0 = Date.now();
      const inputProps = { shot, lang, hudVariant: 'full' };
      const comp = await selectComposition({ serveUrl: bundled, id: 'ShotComp', inputProps });
      await renderMedia({
        composition: comp, serveUrl: bundled, codec: 'h264', outputLocation: outMp4,
        inputProps, pixelFormat: 'yuv420p', crf: 16, concurrency: 8,
      });
      console.log(`  ✅ [Remotion 2D ${lang.toUpperCase()}] ${shot.id} (${shot.frames}f) -> ${(fs.statSync(outMp4).size/1048576).toFixed(2)} MB in ${((Date.now()-t0)/1000).toFixed(1)}s`);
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
console.log('✅ [Remotion EP08] All 16 Bilingual 2D Plates & RGBA 3D Sprites Ready!');
'''


def _smoothstep_py(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def _spring_py(f: float, fps: float = 60.0, damping: float = 17.0, stiffness: float = 135.0) -> float:
    if f <= 0:
        return 0.0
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


def build_qtrle_3d_overlay(task):
    import cairo
    rec, lang, sprite_dir, shot_tracks, out_mov = task
    sid = rec["id"]
    nf = rec["frames"]
    if os.path.exists(out_mov) and os.path.getsize(out_mov) > 400_000:
        return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, 0.0

    t0 = time.time()
    hud_pre_s, hud_pre_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_pre_{lang}_{sid}.png"), crop_alpha=False)
    hud_gold_s, hud_gold_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_gold_{lang}_{sid}.png"), crop_alpha=False)

    pills = []
    for akey, (ox, oy), st_u, _hex, rgb_f, _lcn, _len in CALLOUT_SPECS.get(sid, []):
        trk = shot_tracks.get(akey, [])
        if not trk:
            continue
        ps, pb, bbox = _png_to_cairo_surface(os.path.join(sprite_dir, f"pill_{lang}_{sid}_{akey}.png"), crop_alpha=True)
        cx_off = 0.5 * (bbox[0] + bbox[2]) - 480.0
        cy_off = 0.5 * (bbox[1] + bbox[3]) - 80.0
        pills.append((akey, ox, oy, st_u, rgb_f, trk, ps, pb, ps.get_width(), ps.get_height(), cx_off, cy_off))

    gold_u = rec.get("gold_start_u_en" if lang == "en" else "gold_start_u_cn", 0.45)
    gold_frame = int(gold_u * nf)

    tmp_mov = f"/tmp/_ep08_qtrle_{lang}_{sid}.mov"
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
            g_blend = _smoothstep_py(gold_frame, gold_frame + 14, frame)
            ctx.set_source_surface(hud_pre_s, 0.0, 0.0)
            ctx.paint_with_alpha(master_vis)
            if g_blend > 0.01:
                ctx.set_source_surface(hud_gold_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis * g_blend)

            for _akey, ox, oy, st_u, (cr, cg, cb), trk, ps, _pb, pw, ph, cx_off, cy_off in pills:
                st_f = int(st_u * nf)
                if frame < st_f:
                    continue
                sp = min(1.0, _spring_py(frame - st_f, 60))
                end_fade = 1.0 - _smoothstep_py(0.91, 0.96, u)
                vis = master_vis * sp * end_fade
                if vis <= 0.015:
                    continue

                tx, ty = trk[min(len(trk) - 1, frame)]
                half_w = pw * 0.5 + 24.0
                px = max(half_w, min(1920.0 - half_w, tx + ox))
                py = max(125.0, min(805.0, ty + oy))
                cur_x = tx + (px - tx) * sp
                cur_y = ty + (py - ty) * sp

                ctx.set_source_rgba(cr, cg, cb, vis * 0.95)
                ctx.set_line_width(2.3)
                ctx.move_to(tx, ty)
                ctx.line_to(cur_x, cur_y)
                ctx.stroke()

                ctx.arc(tx, ty, 5.5, 0.0, 2.0 * math.pi)
                ctx.fill()
                ctx.set_source_rgba(cr, cg, cb, vis * 0.55)
                ctx.set_line_width(1.6)
                ctx.arc(tx, ty, 10.5, 0.0, 2.0 * math.pi)
                ctx.stroke()

                tl_x = cur_x + cx_off - pw * 0.5
                tl_y = cur_y + cy_off - ph * 0.5
                ctx.set_source_surface(ps, tl_x, tl_y)
                ctx.paint_with_alpha(vis)

        proc.stdin.write(canvas_buf)

    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError(f"qtrle encode failed for {sid}_{lang}")
    os.replace(tmp_mov, out_mov)
    return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, time.time() - t0


def main(manifest_path: str, anchors_path: str, out_cn_dir: str, out_en_dir: str):
    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    nm_link = os.path.join(REMOTION_APP, "node_modules")
    if not os.path.exists(nm_link):
        os.symlink("/content/remotion_env/app/node_modules", nm_link)

    sprite_dir = os.path.join(REMOTION_APP, "sprites")
    specs_json = os.path.join(REMOTION_APP, "callout_specs.json")
    open(specs_json, "w", encoding="utf-8").write(json.dumps(CALLOUT_SPECS, ensure_ascii=False))
    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep08.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    t0 = time.time()
    p = subprocess.Popen(
        [f"{NODE_BIN}/node", mjs_p, manifest_path, specs_json, out_cn_dir, out_en_dir, sprite_dir],
        cwd=REMOTION_APP, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1,
    )
    for line in p.stdout:
        print(line, end="", flush=True)
    if p.wait() != 0:
        raise RuntimeError("Remotion EP08 2D/Sprite render failed")

    manifest = json.load(open(manifest_path, "r", encoding="utf-8"))
    anchors = json.load(open(anchors_path, "r", encoding="utf-8"))
    tasks = []
    for lang, odir in (("cn", out_cn_dir), ("en", out_en_dir)):
        for rec in manifest["shots"]:
            if rec["mode"] == "3d":
                tasks.append((rec, lang, sprite_dir, anchors.get(rec["id"], {}), os.path.join(odir, f"{rec['id']}_overlay.mov")))

    print(f"🎨 [pycairo ARGB qtrle] 正在并行合成 {len(tasks)} 组中英双语真透明 60fps 动态引线叠层...", flush=True)
    with concurrent.futures.ProcessPoolExecutor(max_workers=4) as pool:
        for sid, lang, sz_mb, dt in pool.map(build_qtrle_3d_overlay, tasks):
            print(f"  ✅ [ARGB Overlay {lang.upper()}] {sid}_overlay.mov -> {sz_mb:.1f} MB ({dt:.1f}s)", flush=True)

    print(f"🎉 EP08 双语 16 组 2D 图板 + 8 组 ARGB 60fps 实锚叠层全部就绪 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
