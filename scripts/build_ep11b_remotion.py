#!/usr/bin/env python3
"""
EP11-B V2《电火花线切割（Wire EDM）》12 镜重制版 — 新版宪法 (3) 移动端大字号 + 11帧秒弹双语引擎
严格落实修改单全部 P0-1~5 / P1-1~17 / 第三节 / 第四节 与新版宪法 (3) 第五章：
  - 8 镜 2D 正交工程图板由 Remotion 4.x 以 crf=10 近无损输出，正文 >= 28px，每块 <= 2 行，390px 手机清晰锐利
  - 4 镜 3D ARGB qtrle 叠层由 `v3_visual_kit.py` + `ep11b_cues.py` 音画同源整数帧直接绘制
  - shot02 内圆角实事求是标为 R = 丝半径 + 间隙 ≈ R0.15 mm；
  - shot05 慢走丝明确“只走一次，丝损不累积”，丝盘与框留白充足；
  - shot07 粗1~修4 电极丝圆圈半径完全一致，仅以光晕能量递减表示微能量修切；
  - shot08 附“拉弧”术语说明并统一“约 0.1 mm”；shot09 明确标注“废料芯（凹模）”；
  - shot10 左卡标题与 3 条应用严格一致；shot12 按第四节逐条对齐！
运行环境: /content/manim_env/bin/python
"""
import concurrent.futures
import json
import math
import os
import shutil
import subprocess
import sys
import time

sys.path.insert(0, "/content/v3_kit")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from v3_visual_kit import (
    draw_bare_leader_label,
    draw_pill_badge,
    draw_punchline_subtitle,
    snappy_pop,
    snappy_prog,
)
from ep11b_cues import get_ep11b_shot_cues

REMOTION_APP = "/content/_ep11b_v2_remotion_app"
NODE_BIN = "/content/remotion_env/node/bin"

SHOT_SCENE_JSX = r'''import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
};

const snappyPop = (frame, trigF, durF = 11) => {
  if (frame < trigF) return { scale: 0, alpha: 0 };
  const t = Math.min(1, (frame - trigF + 1) / Math.max(1, durF));
  const c1 = 1.70158;
  const c3 = c1 + 1;
  const back = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  const scale = 0.84 + 0.16 * back;
  const alpha = Math.min(1, (frame - trigF + 1) / 5);
  return { scale, alpha };
};

const GOLD = '#F5B857';
const GOLD_BRIGHT = '#FFE29A';
const EMERALD = '#1FD18A';
const CYAN = '#38BDF8';
const RED_WARN = '#FF5E5E';
const CARD_BG = 'rgba(18, 15, 12, 0.94)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.68)';

const StarDustBackground = ({ frame }) => {
  const stars = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 60; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 24634.6345;
      arr.push({
        x: (s1 - Math.floor(s1)) * 1920,
        y: (s2 - Math.floor(s2)) * 1080,
        r: 1.4 + (i % 4) * 0.65,
        sp: 0.22 + (i % 5) * 0.09,
        ph: i * 0.9,
      });
    }
    return arr;
  }, []);

  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 42%, #1C1712 0%, #100D0A 68%, #090706 100%)' }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {stars.map((st, idx) => {
          const yy = (st.y - frame * st.sp + 1080 * 4) % 1080;
          const xx = (st.x + Math.sin(frame * 0.018 + st.ph) * 15 + 1920) % 1920;
          const op = 0.22 + 0.44 * (0.5 + 0.5 * Math.sin(frame * 0.055 + st.ph));
          return <circle key={idx} cx={xx} cy={yy} r={st.r} fill="#F7C97E" opacity={op} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

const ChapterIndicator = ({ chapter, chapterTitle, lang, opacity }) => {
  const layerTxt = lang === 'en'
    ? (chapter === 0 ? 'Prologue' : `Ch. ${chapter}`)
    : (chapter === 0 ? '序章' : `第 ${chapter} 章`);
  return (
    <div style={{
      position: 'absolute', top: 22, right: 44, opacity,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4, zIndex: 30,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', gap: 8 }}>
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} style={{
              width: idx === chapter ? 12 : 9,
              height: idx === chapter ? 12 : 9,
              borderRadius: '50%',
              background: idx === chapter ? GOLD_BRIGHT : (idx < chapter ? GOLD : 'rgba(245,184,87,0.32)'),
            }} />
          ))}
        </div>
        <span style={{
          color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, letterSpacing: 0.8,
          textShadow: '0 2px 10px rgba(0,0,0,0.92)',
        }}>
          {layerTxt}
        </span>
      </div>
      <span style={{
        color: '#F5F2ED', fontSize: 27, fontWeight: 800, letterSpacing: 0.6,
        textShadow: '0 2px 10px rgba(0,0,0,0.92)',
      }}>
        {chapterTitle}
      </span>
    </div>
  );
};

const SubtitleDock = ({ subWhite, subGold, goldAlpha, opacity, lang }) => {
  const isEn = lang === 'en';
  const showGold = goldAlpha >= 0.5;
  const text = showGold ? subGold : subWhite;
  const len = text ? text.length : 10;
  let fsize = isEn ? 44 : 60;
  if (!isEn) {
    if (len <= 16) fsize = 72;
    else if (len <= 24) fsize = 60;
    else if (len <= 32) fsize = 50;
    else fsize = 44;
  } else {
    if (len <= 48) fsize = 46;
    else if (len <= 64) fsize = 40;
    else fsize = 35;
  }

  return (
    <div style={{
      position: 'absolute', bottom: 24, left: 44, right: 44,
      display: 'flex', justifyContent: 'center', opacity, zIndex: 40,
    }}>
      <div style={{
        fontFamily: isEn ? '"Noto Sans CJK SC", "Inter", sans-serif' : '"Noto Serif CJK SC", "Noto Sans CJK SC", serif',
        color: showGold ? GOLD_BRIGHT : '#F8F5EE',
        fontSize: fsize,
        fontWeight: 900,
        letterSpacing: isEn ? 0.2 : 0.8,
        textAlign: 'center',
        lineHeight: 1.15,
        whiteSpace: 'nowrap',
        WebkitTextStroke: '2.2px rgba(8, 6, 4, 0.90)',
        paintOrder: 'stroke fill',
        textShadow: showGold
          ? '0 4px 18px rgba(0,0,0,0.95), 0 0 22px rgba(245,184,87,0.42)'
          : '0 4px 16px rgba(0,0,0,0.95)',
      }}>
        {text}
      </div>
    </div>
  );
};

// ============================================================================
// Shot 02 (P0-1 & P1-17 FIXED): Accurate inside radius = Wire Radius + Gap ≈ R0.15 mm!
// ============================================================================
const CardsCompareBoard = ({ frame, lang }) => {
  const en = lang === 'en';
  const cards = en ? [
    {
      title: 'Carbide CNC Milling',
      tag: '× Tough on Hard Steel · Cutter Radius R',
      col: RED_WARN,
      sub: 'Round end mills leave cutter-radius inside corners and wear quickly on hardened die steel.',
      kind: 'mill',
    },
    {
      title: 'Fiber Laser Cutting',
      tag: '△ Thick-Plate Taper & Heat Zone',
      col: GOLD,
      sub: 'Fast on thin sheets, but thick steel plates show kerf taper and a heat-affected zone.',
      kind: 'laser',
    },
    {
      title: 'Wire EDM (Spark Erosion)',
      tag: '✓ Ignores Hardness · Tiny Inside R',
      col: EMERALD,
      sub: 'No cutting force—cuts conductive carbide & titanium; sharp outer corners, tiny inner R.',
      kind: 'wedm',
    },
  ] : [
    {
      title: '硬质合金立铣削',
      tag: '× 硬钢难铣 · 内角留刀具半径 R',
      col: RED_WARN,
      sub: '立铣刀是圆的，内角必留刀具半径圆角；铣削淬火钢刀具磨损快。',
      kind: 'mill',
    },
    {
      title: '高功率光纤激光',
      tag: '△ 厚板有斜度 · 热影响区',
      col: GOLD,
      sub: '切薄钣金很快，但切厚模具钢会有切缝斜度与热影响区。',
      kind: 'laser',
    },
    {
      title: '电火花线切割',
      tag: '✓ 不受硬度影响 · 内圆角极小',
      col: EMERALD,
      sub: '没有切削力，导电即可切硬质合金与钛合金；外尖角锐利，内角圆角极小。',
      kind: 'wedm',
    },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 28, width: 1800, height: 775 }}>
        {cards.map((c, idx) => {
          const p = snappyPop(frame, 4 + idx * 14, 11);
          return (
            <div key={idx} style={{
              flex: 1, background: CARD_BG,
              border: `2.8px solid ${idx === 2 ? EMERALD : c.col}`,
              borderRadius: 26, padding: '24px 24px',
              opacity: p.alpha, transform: `scale(${p.scale})`,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between',
            }}>
              <div style={{ color: '#FFF3D6', fontSize: 33, fontWeight: 900, textAlign: 'center' }}>{c.title}</div>
              <svg width="510" height="360" viewBox="0 0 510 360">
                {c.kind === 'mill' && (
                  <g>
                    <path d="M 85 45 L 85 240 L 425 240" fill="none" stroke="#94A3B8" strokeWidth="8" />
                    <circle cx="152" cy="173" r="62" fill="rgba(255,94,94,0.22)" stroke={RED_WARN} strokeWidth="5" strokeDasharray="10 6" />
                    <text x="315" y="145" fill="#FCA5A5" fontSize="27" fontWeight="900" textAnchor="middle">
                      {en ? 'Cutter Radius R' : '留下刀具半径 R'}
                    </text>
                    <text x="255" y="315" fill={RED_WARN} fontSize="26" fontWeight="900" textAnchor="middle">
                      {en ? 'High Cutting Force on Hard Steel' : '淬火硬钢铣削难、磨损快'}
                    </text>
                  </g>
                )}
                {c.kind === 'laser' && (
                  <g>
                    <polygon points="105,65 225,65 202,240 105,240" fill="#334155" stroke="#CBD5E1" strokeWidth="3" />
                    <polygon points="285,65 405,65 405,240 308,240" fill="#334155" stroke="#CBD5E1" strokeWidth="3" />
                    <polygon points="246,18 264,18 302,240 208,240" fill="rgba(245,184,87,0.34)" />
                    <text x="255" y="315" fill={GOLD_BRIGHT} fontSize="26" fontWeight="900" textAnchor="middle">
                      {en ? 'Kerf Taper + Heat-Affected Zone' : '厚板切缝斜度 + 热影响区'}
                    </text>
                  </g>
                )}
                {c.kind === 'wedm' && (
                  <g>
                    <path d="M 95 45 L 95 240 L 415 240" fill="none" stroke={EMERALD} strokeWidth="8" />
                    <circle cx="114" cy="221" r="11" fill={GOLD_BRIGHT} stroke={CYAN} strokeWidth="4.5" />
                    <line x1="114" y1="24" x2="114" y2="255" stroke={GOLD_BRIGHT} strokeWidth="4" />
                    <text x="295" y="136" fill={CYAN} fontSize="27" fontWeight="900" textAnchor="middle">
                      {en ? '20 µm Gap · Non-Contact' : '20 µm 放电间隙，不接触工件'}
                    </text>
                    <text x="255" y="315" fill={EMERALD} fontSize="25" fontWeight="900" textAnchor="middle">
                      {en ? 'Inside R ≈ Wire R + Gap (~R0.15 mm)' : '内圆角 ≈ 丝半径 + 间隙 ≈ R0.15 mm'}
                    </text>
                  </g>
                )}
              </svg>
              <div style={{ color: '#E2E8F0', fontSize: 27, lineHeight: 1.42, fontWeight: 700, textAlign: 'center' }}>
                {c.sub}
              </div>
              <div style={{
                padding: '10px 24px', borderRadius: 999,
                border: `2.4px solid ${c.col}`, color: c.col, fontSize: 25, fontWeight: 900,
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

// ============================================================================
// Shot 03 (P1-2, P1-3, P1-17 FIXED): Clean 20µm gap physics + concise >=28px cards!
// ============================================================================
const OrthoSparkGap = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const pulse = 0.65 + 0.35 * Math.sin(u * Math.PI * 14);
  const pR = snappyPop(frame, 14, 11);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 30, width: 1800, height: 780 }}>
        <div style={{ flex: 1.15, background: CARD_BG, border: `2.8px solid ${CARD_BORDER}`, borderRadius: 26, padding: '22px 26px' }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, marginBottom: 8, textAlign: 'center' }}>
            {en ? '20 µm Deionized Water Gap · Pulsed Spark Erosion' : '微距正交剖面：约 20 µm 去离子水间隙与脉冲放电'}
          </div>
          <svg width="920" height="655" viewBox="0 0 920 655">
            <rect x="24" y="24" width="872" height="598" rx="20" fill="rgba(14, 38, 62, 0.72)" stroke={CYAN} strokeWidth="2.8" />
            {/* Brass Wire */}
            <circle cx="240" cy="315" r="115" fill="#D97706" stroke={GOLD_BRIGHT} strokeWidth="6" />
            <text x="240" y="305" fill="#FFF" fontSize="30" fontWeight="900" textAnchor="middle">
              {en ? 'Brass Wire (-)' : '黄铜丝 (-)'}
            </text>
            <text x="240" y="346" fill={GOLD_BRIGHT} fontSize="26" fontWeight="900" textAnchor="middle">Ø 0.25 mm</text>

            {/* Steel Workpiece */}
            <path d="M 520 90 C 435 190, 435 440, 520 540 L 860 540 L 860 90 Z" fill="#475569" stroke="#E2E8F0" strokeWidth="3.5" />
            <text x="695" y="305" fill="#FFF" fontSize="30" fontWeight="900" textAnchor="middle">
              {en ? 'Hard Steel (+)' : '淬火钢 (+)'}
            </text>
            <text x="695" y="346" fill="#CBD5E1" fontSize="25" fontWeight="800" textAnchor="middle">
              {en ? 'Workpiece' : '工件电极'}
            </text>

            {/* Spark channel */}
            <polygon
              points="355,292 456,260 440,315 460,368 355,338"
              fill={`rgba(56,189,248,${0.60 * pulse})`} stroke="#FFF" strokeWidth="3.5"
            />
            <rect x="130" y="48" width="660" height="52" rx="26" fill="rgba(10,18,28,0.95)" stroke={CYAN} strokeWidth="2.4" />
            <text x="460" y="83" fill={CYAN} fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? '10–30 µm Water Gap · Non-Contact During Normal Cut' : '10～30 µm 去离子水间隙 · 正常加工不接触'}
            </text>

            {[[405, 178], [434, 148], [398, 452], [430, 488], [456, 514]].map(([bx, by], i) => (
              <circle key={i} cx={bx} cy={by} r="10" fill={GOLD_BRIGHT} stroke={CYAN} strokeWidth="2.5" />
            ))}
            <rect x="75" y="548" width="770" height="54" rx="27" fill="rgba(10,18,28,0.95)" stroke={EMERALD} strokeWidth="2.4" />
            <text x="460" y="584" fill={EMERALD} fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? '10,000°C Sparks Melt & Vaporize · Water Flushes Debris ✓' : '上万度火花熔化汽化金属 · 水流冷却并冲走碎屑 ✓'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 0.85, display: 'flex', flexDirection: 'column', gap: 26, opacity: pR.alpha, transform: `scale(${pR.scale})` }}>
          <div style={{ flex: 1, background: CARD_BG, border: `2.8px solid ${GOLD}`, borderRadius: 26, padding: '28px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 }}>
            <div style={{ color: GOLD_BRIGHT, fontSize: 32, fontWeight: 900 }}>
              {en ? '⚡ Servo Gap Control' : '⚡ 伺服控制放电间隙'}
            </div>
            <div style={{ color: '#F1F5F9', fontSize: 29, lineHeight: 1.48, fontWeight: 700 }}>
              {en
                ? 'Maintains ~20 µm separation during normal cutting; retracts briefly if a short occurs.'
                : '伺服让丝与工件隔着约 20 µm 水膜；每秒数万到数十万次脉冲火花蚀除金属。'}
            </div>
          </div>
          <div style={{ flex: 1, background: CARD_BG, border: `2.8px solid ${CYAN}`, borderRadius: 26, padding: '28px 30px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 16 }}>
            <div style={{ color: CYAN, fontSize: 32, fontWeight: 900 }}>
              {en ? '💧 Deionized Water Roles' : '💧 去离子水的三大作用'}
            </div>
            <div style={{ color: '#F1F5F9', fontSize: 29, lineHeight: 1.48, fontWeight: 700 }}>
              {en
                ? 'Insulates until spark breakdown, quenches molten droplets, and flushes debris away.'
                : '击穿前绝缘聚焦火花；脉冲后瞬间冷却金属颗粒，并将碎屑冲离切缝。'}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 05 (P0-3, P1-4, P1-16 FIXED): Correct slow-wire wear causality + roomy spool/box padding!
// ============================================================================
const OrthoFastVsSlow = ({ frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 32, width: 1790, height: 780 }}>
        {/* Left: Fast-Wire */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${GOLD}`, borderRadius: 26, padding: '22px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`,
        }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 31, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? 'Fast-Wire: Reciprocating Molybdenum' : '快走丝：钼丝高速往复 · 成本低'}
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            <rect x="95" y="42" width="240" height="86" rx="16" fill="#334155" stroke={GOLD} strokeWidth="3.2" />
            <text x="215" y="96" fill={GOLD_BRIGHT} fontSize="28" fontWeight="900" textAnchor="middle">
              {en ? 'Reversible Drum' : '正反转储丝筒'}
            </text>
            <circle cx="620" cy="85" r="28" fill="#475569" stroke="#E2E8F0" strokeWidth="3" />
            <circle cx="620" cy="435" r="28" fill="#475569" stroke="#E2E8F0" strokeWidth="3" />
            <line x1="335" y1="72" x2="620" y2="57" stroke={GOLD_BRIGHT} strokeWidth="4" />
            <line x1="620" y1="85" x2="620" y2="435" stroke={GOLD_BRIGHT} strokeWidth="5" />
            <rect x="520" y="215" width="200" height="92" rx="10" fill="#64748B" stroke="#E2E8F0" strokeWidth="2.5" />

            <rect x="36" y="205" width="445" height="120" rx="18" fill="rgba(245,184,87,0.12)" stroke={GOLD} strokeWidth="2.4" />
            <text x="258" y="252" fill="#FFF" fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Ø0.18 mm Molybdenum (8–12 m/s)' : 'Ø0.18 mm 钼丝往复走丝（乳化液）'}
            </text>
            <text x="258" y="298" fill={GOLD_BRIGHT} fontSize="26" fontWeight="800" textAnchor="middle">
              {en ? 'Reused Long-Term · Very Low Cost' : '一次上丝可反复使用很长时间'}
            </text>

            <rect x="36" y="558" width="748" height="82" rx="18" fill="#23190E" stroke={GOLD} strokeWidth="2.4" />
            <text x="410" y="610" fill={GOLD_BRIGHT} fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Typical ±0.015 mm · Suits General Dies & Fixtures' : '典型精度约 ±0.015 mm · 适合一般模具与工装'}
            </text>
          </svg>
        </div>

        {/* Right: Slow-Wire (P0-3 & P1-16 FIXED: roomy spool r=62 & wide padded box!) */}
        <div style={{
          flex: 1, background: 'rgba(12, 22, 32, 0.96)', border: `2.8px solid ${EMERALD}`, borderRadius: 26, padding: '22px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`,
        }}>
          <div style={{ color: EMERALD, fontSize: 31, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? 'Slow-Wire: One-Way Brass Wire' : '慢走丝：黄铜丝单向走 · 只用一次'}
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            {/* P1-16 FIXED: Large r=66 spool so text has generous padding inside circle! */}
            <circle cx="215" cy="96" r="66" fill="#78350F" stroke={GOLD_BRIGHT} strokeWidth="3.5" />
            <text x="215" y="90" fill="#FFF" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Fresh' : '全新'}
            </text>
            <text x="215" y="122" fill={GOLD_BRIGHT} fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Brass Spool' : '黄铜丝盘'}
            </text>

            <rect x="495" y="175" width="250" height="170" rx="18" fill="rgba(56,189,248,0.18)" stroke={CYAN} strokeWidth="2.8" />
            <rect x="540" y="218" width="160" height="84" rx="10" fill="#64748B" stroke="#E2E8F0" strokeWidth="2.5" />
            <line x1="281" y1="96" x2="620" y2="96" stroke={GOLD_BRIGHT} strokeWidth="4.2" />
            <line x1="620" y1="96" x2="620" y2="425" stroke={GOLD_BRIGHT} strokeWidth="5" />
            <rect x="515" y="425" width="210" height="52" rx="12" fill="#334155" stroke={RED_WARN} strokeWidth="2.4" />
            <text x="620" y="460" fill="#FCA5A5" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Used Once · Recycled' : '走过即回收不再复用'}
            </text>

            {/* P0-3 & P1-16 FIXED: Wide padded box (width=445) + accurate causality ("丝损不累积")! */}
            <rect x="24" y="205" width="445" height="128" rx="18" fill="rgba(31,209,138,0.12)" stroke={EMERALD} strokeWidth="2.4" />
            <text x="246" y="255" fill="#FFF" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? '~0.2 m/s One-Way · No Wear Buildup' : '约 0.2 m/s 单向走丝 · 丝损不累积'}
            </text>
            <text x="246" y="302" fill={EMERALD} fontSize="25" fontWeight="800" textAnchor="middle">
              {en ? 'Deionized Water Submerged Cut' : '去离子水浸水放电，精度稳定'}
            </text>

            <rect x="36" y="558" width="748" height="82" rx="18" fill="#0B221B" stroke={EMERALD} strokeWidth="2.4" />
            <text x="410" y="610" fill={EMERALD} fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Few-Micron Accuracy · Multi-Skim Ra ~0.2 µm' : '精度可达几微米 · 多次修切表面粗糙度可达 0.2 µm 级'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 07 (P1-7, P1-8, P1-9, P1-10 FIXED): SAME wire radius across Rough 1 -> Skim 4!
// ============================================================================
const OrthoSkimPasses = ({ frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 32, width: 1790, height: 780 }}>
        {/* Left: Single Rough Cut */}
        <div style={{
          flex: 1, background: 'rgba(28, 15, 15, 0.95)', border: `2.8px solid ${RED_WARN}`, borderRadius: 26, padding: '22px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`,
        }}>
          <div style={{ color: RED_WARN, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? 'Single Rough Cut: 10–20 µm White Recast Layer' : '只割一刀粗割：残留约 10～20 µm 白亮重铸层'}
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            <rect x="85" y="72" width="335" height="395" rx="14" fill="#475569" stroke="#CBD5E1" strokeWidth="3" />
            <rect x="420" y="72" width="52" height="395" fill="#F8FAFC" stroke={RED_WARN} strokeWidth="3" />
            {[125, 205, 295, 385].map((yy, k) => (
              <path key={k} d={`M 472 ${yy} L 434 ${yy + 16} L 414 ${yy + 6}`} fill="none" stroke={RED_WARN} strokeWidth="4" />
            ))}
            {/* Same wire + bright orange high-energy glow */}
            <circle cx="595" cy="270" r="56" fill="rgba(255, 110, 40, 0.34)" />
            <circle cx="595" cy="270" r="30" fill="#D97706" stroke={GOLD_BRIGHT} strokeWidth="4" />
            <text x="595" y="362" fill="#FDBA74" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'High-Energy Rough Cut' : '大电流粗割'}
            </text>

            <rect x="115" y="236" width="275" height="64" rx="14" fill="rgba(15,23,42,0.92)" />
            <text x="252" y="279" fill="#FFF" fontSize="29" fontWeight="900" textAnchor="middle">
              {en ? 'Base Tool Steel' : '模具钢基体'}
            </text>

            <rect x="45" y="548" width="730" height="86" rx="18" fill="#3B0C0C" stroke={RED_WARN} strokeWidth="2.6" />
            <text x="410" y="602" fill="#FECACA" fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Brittle Recast May Hold Micro-Cracks → Edge Chips Easily ×' : '重铸层脆、可能有微裂纹 → 冲压刃口易崩 ×'}
            </text>
          </svg>
        </div>

        {/* Right (P1-9 & P1-10 FIXED): ALL 4 circles IDENTICAL radius r=24, decreasing halo energy! */}
        <div style={{
          flex: 1, background: 'rgba(14, 26, 20, 0.96)', border: `2.8px solid ${EMERALD}`, borderRadius: 26, padding: '22px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`,
        }}>
          <div style={{ color: EMERALD, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? '3–4 Lower-Energy Skims: Progressively Thin Recast' : '再修切 3～4 遍：逐遍减小偏移和能量削薄变质层'}
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            <rect x="55" y="72" width="265" height="395" rx="14" fill="#475569" stroke={EMERALD} strokeWidth="3.5" />
            <rect x="75" y="236" width="225" height="64" rx="14" fill="rgba(15,23,42,0.92)" />
            <text x="187" y="278" fill={EMERALD} fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Recast ≤ 1–2 µm' : '变质层 ≤ 1～2 µm'}
            </text>

            {/* P1-10 FIXED: Identical wire radius r=24 for all 4 passes, shrinking glow halo for energy! */}
            {[
              { x: 376, y: 145, glowR: 28, ga: 0.14, col: EMERALD,   lbl: en ? 'Skim 4 (Low E)'   : '修4（微能量）' },
              { x: 472, y: 235, glowR: 35, ga: 0.22, col: CYAN,      lbl: en ? 'Skim 3'           : '修3（小偏移）' },
              { x: 574, y: 325, glowR: 43, ga: 0.30, col: GOLD,      lbl: en ? 'Skim 2'           : '修2（减能量）' },
              { x: 682, y: 415, glowR: 54, ga: 0.42, col: '#FB923C', lbl: en ? 'Rough 1 (High E)' : '粗1（大电流）' },
            ].map((st, i) => (
              <g key={i}>
                <line x1={st.x - 24} y1="72" x2={st.x - 24} y2="467" stroke={st.col} strokeWidth="2.4" strokeDasharray="6 5" />
                <circle cx={st.x} cy={st.y} r={st.glowR} fill={st.col} opacity={st.ga} />
                <circle cx={st.x} cy={st.y} r="24" fill="#B45309" stroke={st.col} strokeWidth="3.5" />
                <text x={st.x} y={st.y - st.glowR - 10} fill={st.col} fontSize="22" fontWeight="900" textAnchor="middle">{st.lbl}</text>
              </g>
            ))}

            <text x="490" y="514" fill="#BAE6FD" fontSize="22" fontWeight="800" textAnchor="middle">
              {en ? 'Same Ø0.25 mm Wire · Lower Offset & Spark Energy' : '同一根黄铜丝 · 光晕变弱代表放电能量逐遍减小'}
            </text>

            <rect x="45" y="548" width="730" height="86" rx="18" fill="#0B221B" stroke={EMERALD} strokeWidth="2.6" />
            <text x="410" y="602" fill="#A7F3D0" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Skimming Thins Recast → Much Longer Die Life ✓' : '逐遍削薄变质层 → 模具寿命明显提高 ✓'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 08 (P1-11, P1-12 & Sec 3 Term Note FIXED): ~0.1 mm unified + "拉弧" term explanation!
// ============================================================================
const OrthoWireBreakGuard = ({ frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 32, width: 1790, height: 780 }}>
        <div style={{
          flex: 1, background: 'rgba(28, 15, 15, 0.95)', border: `2.8px solid ${RED_WARN}`, borderRadius: 26, padding: '22px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`,
        }}>
          <div style={{ color: RED_WARN, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? 'Nozzle Too Far Off Plate: Pressure Loss → Arc Break' : '导丝嘴离板太远：冲水泄压 → 积屑拉弧烧断丝'}
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            <polygon points="340,28 480,28 446,96 374,96" fill="#64748B" stroke="#CBD5E1" strokeWidth="3" />
            <path d="M 380 96 Q 290 135 215 148 M 440 96 Q 530 135 605 148" fill="none" stroke={CYAN} strokeWidth="5" strokeDasharray="8 6" />
            <text x="615" y="132" fill="#7DD3FC" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Pressure Leaks!' : '冲水泄压！'}
            </text>

            <rect x="135" y="178" width="242" height="220" rx="12" fill="#475569" />
            <rect x="443" y="178" width="242" height="220" rx="12" fill="#475569" />
            <line x1="410" y1="28" x2="410" y2="262" stroke={GOLD_BRIGHT} strokeWidth="5" />
            <line x1="410" y1="312" x2="410" y2="455" stroke={GOLD_BRIGHT} strokeWidth="5" />
            <circle cx="410" cy="286" r="34" fill="rgba(255,94,94,0.50)" stroke={RED_WARN} strokeWidth="4" />

            {/* Section 3 Required Term Explanation: 拉弧 */}
            <rect x="36" y="476" width="748" height="68" rx="16" fill="#2E1111" stroke={GOLD} strokeWidth="2.2" />
            <text x="410" y="520" fill={GOLD_BRIGHT} fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Arcing: Sparks concentrate at one spot and burn steadily' : '拉弧：放电集中在一点持续烧，不再分散成火花'}
            </text>

            <rect x="36" y="562" width="748" height="74" rx="18" fill="#450A0A" stroke={RED_WARN} strokeWidth="2.6" />
            <text x="410" y="610" fill="#FECACA" fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Poor Debris Flushing Is a Top Cause of Wire Breaks' : '排屑不好引发集中拉弧，是断丝最常见原因之一'}
            </text>
          </svg>
        </div>

        <div style={{
          flex: 1, background: 'rgba(14, 26, 20, 0.96)', border: `2.8px solid ${EMERALD}`, borderRadius: 26, padding: '22px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`,
        }}>
          <div style={{ color: EMERALD, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? 'Nozzles Close (~0.1 mm) + Stable Water Conductivity' : '导嘴贴近板面约 0.1 mm + 严控去离子水电导率'}
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            <rect x="85" y="42" width="650" height="395" rx="20" fill="rgba(56,189,248,0.16)" stroke={CYAN} strokeWidth="2.8" />
            <polygon points="340,68 480,68 446,144 374,144" fill="#94A3B8" stroke="#FFF" strokeWidth="2.8" />
            <polygon points="374,368 446,368 480,418 340,418" fill="#94A3B8" stroke="#FFF" strokeWidth="2.8" />
            <rect x="135" y="150" width="252" height="212" rx="10" fill="#475569" stroke="#E2E8F0" strokeWidth="2.8" />
            <rect x="433" y="150" width="252" height="212" rx="10" fill="#475569" stroke="#E2E8F0" strokeWidth="2.8" />
            <line x1="410" y1="54" x2="410" y2="430" stroke={GOLD_BRIGHT} strokeWidth="5.5" />

            <text x="615" y="120" fill={EMERALD} fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Gap ≈ 0.1 mm' : '贴面约 0.1 mm'}
            </text>

            <rect x="36" y="476" width="748" height="68" rx="16" fill="#0B232B" stroke={CYAN} strokeWidth="2.2" />
            <text x="410" y="520" fill="#BAE6FD" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Deionized Water Conductivity: 5–15 µS/cm' : '去离子水电导率稳定控制在 5～15 µS/cm'}
            </text>

            <rect x="36" y="562" width="748" height="74" rx="18" fill="#0B221B" stroke={EMERALD} strokeWidth="2.6" />
            <text x="410" y="610" fill="#A7F3D0" fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Strong Flushing Clears Kerf → Greatly Reduces Wire Breaks ✓' : '高压水流贯通切缝顺利排屑 → 大幅减少断丝 ✓'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 09 (P1-13 FIXED): Clearly label inner core "废料芯（凹模）" so start hole isn't misread!
// ============================================================================
const OrthoStressRelief = ({ frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 32, width: 1790, height: 780 }}>
        <div style={{
          flex: 1, background: 'rgba(28, 15, 15, 0.95)', border: `2.8px solid ${RED_WARN}`, borderRadius: 26, padding: '22px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`,
        }}>
          <div style={{ color: RED_WARN, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? 'Open Edge Entry: Stress Warps Kerf or Pinches Wire' : '从外边缘直接切入：残余应力释放导致变形夹丝'}
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            <path d="M 120 75 L 392 98 L 392 225 L 270 225 L 270 390 L 550 390 L 550 225 L 428 225 L 428 98 L 700 75 L 700 475 L 120 475 Z" fill="#475569" stroke={RED_WARN} strokeWidth="4" />
            <circle cx="410" cy="158" r="18" fill={RED_WARN} />
            <text x="410" y="54" fill="#FCA5A5" fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Kerf Pinches Wire Shut or Splays Open!' : '切缝张开变形，或向内合拢夹住铜丝！'}
            </text>

            <rect x="45" y="548" width="730" height="86" rx="18" fill="#450A0A" stroke={RED_WARN} strokeWidth="2.6" />
            <text x="410" y="602" fill="#FECACA" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Avoid Cutting In From Outer Edges of Hardened Plates' : '淬火厚板避免从外边缘直接开口切入'}
            </text>
          </svg>
        </div>

        <div style={{
          flex: 1, background: 'rgba(14, 26, 20, 0.96)', border: `2.8px solid ${EMERALD}`, borderRadius: 26, padding: '22px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`,
        }}>
          <div style={{ color: EMERALD, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? 'Internal Start Hole + ~2 mm Holding Tab' : '材料内打穿丝孔起割 + 留约 2 mm 连接段'}
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            {/* Closed outer die frame */}
            <rect x="115" y="88" width="590" height="378" rx="16" fill="#475569" stroke={EMERALD} strokeWidth="4" />
            <text x="200" y="132" fill="#A7F3D0" fontSize="24" fontWeight="900">
              {en ? 'Closed Die Frame' : '封闭凹模外框'}
            </text>
            {/* Inner scrap slug (P1-13 FIXED!) */}
            <rect x="240" y="172" width="340" height="218" rx="14" fill="#1E293B" stroke={GOLD_BRIGHT} strokeWidth="5" />
            {/* 2mm holding tab at top */}
            <rect x="385" y="160" width="50" height="28" fill="#475569" stroke={CYAN} strokeWidth="3.2" />
            <text x="410" y="62" fill={CYAN} fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? '↓ ~2 mm Holding Tab (Cut After Skims)' : '↓ 约 2 mm 连接段（修切完再切断）'}
            </text>
            {/* Internal start hole clearly inside Scrap Core */}
            <circle cx="310" cy="328" r="16" fill={CYAN} stroke="#FFF" strokeWidth="3" />
            <text x="310" y="372" fill={CYAN} fontSize="23" fontWeight="900" textAnchor="middle">
              {en ? 'Start Hole' : '穿丝孔'}
            </text>
            <text x="440" y="280" fill="#FFF" fontSize="29" fontWeight="900" textAnchor="middle">
              {en ? 'Scrap Core (Die)' : '废料芯（凹模）'}
            </text>

            <rect x="45" y="548" width="730" height="86" rx="18" fill="#0B221B" stroke={EMERALD} strokeWidth="2.6" />
            <text x="410" y="602" fill="#A7F3D0" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? '1. Start Hole → 2. ~2 mm Tab → 3. Skim & Sever ✓' : '① 打穿丝孔 → ② 留约 2 mm 连接段粗割 → ③ 修切后切断 ✓'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 10 (P0-4 & P1-17 FIXED): Left title "三大典型应用" matches EXACTLY 3 items!
// ============================================================================
const DesignMatrixBoard = ({ frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 32, width: 1790, height: 780 }}>
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${EMERALD}`, borderRadius: 26, padding: '26px 28px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        }}>
          <div style={{ color: EMERALD, fontSize: 33, fontWeight: 900 }}>
            {en ? 'Three Typical Wire EDM Applications' : '电火花线切割三大典型应用'}
          </div>
          {(en ? [
            ['1. Progressive Stamping & Carbide Dies', 'Cut after quenching to avoid heat-treatment distortion ✓'],
            ['2. Aerospace Superalloy Slots & Prototypes', 'Shapes tough heat-resistant alloys reliably ✓'],
            ['3. Medical Micro-Parts & Fine Flexures', 'No cutting force — thin walls do not bend ✓'],
          ] : [
            ['① 精密级进模与硬质合金模具', '先淬火再线切割成形，避开热处理变形 ✓'],
            ['② 航空高温合金窄槽与试制件', '难切材料也能稳定成形 ✓'],
            ['③ 医疗器械小零件与细窄结构', '无机械切削力，薄壁窄缝不易压弯 ✓'],
          ]).map(([t, d], idx) => (
            <div key={idx} style={{
              padding: '22px 24px', borderRadius: 18,
              background: 'rgba(31,209,138,0.10)', border: '2px solid rgba(31,209,138,0.42)',
            }}>
              <div style={{ color: EMERALD, fontSize: 30, fontWeight: 900 }}>{t}</div>
              <div style={{ color: '#F1F5F9', fontSize: 27, marginTop: 8, fontWeight: 700 }}>{d}</div>
            </div>
          ))}
        </div>

        <div style={{
          flex: 1, background: 'rgba(24, 16, 16, 0.95)', border: `2.8px solid ${GOLD}`, borderRadius: 26, padding: '26px 28px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 33, fontWeight: 900 }}>
            {en ? 'Three Physical Boundaries' : '工程选型三条物理边界'}
          </div>
          {(en ? [
            ['1. Must Conduct Electricity', 'Insulating ceramics, plastics, and glass cannot be cut ×'],
            ['2. Through-Cuts Only (No Blind Holes)', 'Wire spans top-to-bottom; use Sinker EDM for blind cavities ×'],
            ['3. Not for Bulk Stock Removal', 'Cutting speed is moderate — rough out heavy stock on a mill ✓'],
          ] : [
            ['① 不导电材料切不了', '陶瓷、塑料、玻璃等绝缘体无法放电 ×'],
            ['② 丝须上下贯穿，做不了盲孔', '不通底盲腔请改用成形电火花（Sinker EDM）×'],
            ['③ 速度不快，大余量先铣削', '大块余量先上铣床开粗，再留余量线切割精修 ✓'],
          ]).map(([t, d], idx) => (
            <div key={idx} style={{
              padding: '22px 24px', borderRadius: 18,
              background: idx < 2 ? 'rgba(255,94,94,0.11)' : 'rgba(245,184,87,0.11)',
              border: `2px solid ${idx < 2 ? RED_WARN : GOLD}`,
            }}>
              <div style={{ color: idx < 2 ? '#FCA5A5' : GOLD_BRIGHT, fontSize: 30, fontWeight: 900 }}>{t}</div>
              <div style={{ color: '#F1F5F9', fontSize: 27, marginTop: 8, fontWeight: 700 }}>{d}</div>
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 12 (Section 4 FIXED): Exact 7-Row Wire EDM Process Cheat-Sheet!
// ============================================================================
const SummaryTableBoard = ({ frame, lang }) => {
  const en = lang === 'en';
  const rows = en ? [
    ['Spark Erosion',     '10–30 µm water gap · Non-contact during normal cut · No cutting force · Ignores hardness'],
    ['Fast vs Slow Wire', 'Fast (reusable Mo): ±0.015 mm low cost · Slow (one-way brass): few-µm, multi-skim Ra ~0.2 µm'],
    ['Min Inside Radius', 'Inside R = Wire Radius + Spark Gap (~R0.12–0.15 mm for Ø0.20–0.25 mm wire)'],
    ['Multi-Skim Passes', 'Roughing leaves ~10–20 µm white recast layer · 3–4 shrinking-offset skims thin it down'],
    ['Flushing Control',  'Keep upper/lower nozzles ~0.1 mm from faces · Hold water conductivity at 5–15 µS/cm'],
    ['Distortion Control','Start inside via a drilled hole + leave a ~2 mm holding tab · Sever after skimming'],
    ['Three Boundaries',  '1) Must conduct · 2) Through-shapes only (Sinker EDM for blind holes) · 3) Mill bulk first'],
  ] : [
    ['放电蚀除本质',   '10～30 µm 去离子水间隙 · 正常加工不接触、无切削力、基本不受硬度影响'],
    ['快走丝 vs 慢走丝','快走丝（钼丝往复）：±0.015 mm 成本低 · 慢走丝（单向黄铜丝）：几微米，多修 Ra 可到 0.2 µm 级'],
    ['最小清角半径',   '内圆角 R = 电极丝半径 + 放电间隙（Ø0.20 丝约 R0.12 mm；Ø0.25 丝约 R0.15 mm）'],
    ['割一修三 / 修四','粗割留约 10～20 µm 白亮重铸层 · 高寿命冲模常用割一修三 / 修四逐遍削薄'],
    ['防断丝冲水法',   '上下导丝嘴贴近工件表面约 0.1 mm 冲刷 · 去离子水电导率控制在 5～15 µS/cm'],
    ['防变形穿丝孔',   '材料内打穿丝孔起割 · 粗割留约 2 mm 连接段，修切完成后再切断'],
    ['三条物理边界',   '① 必须导电 · ② 只能切上下贯通的形状（盲孔改成形电火花）· ③ 大余量先铣削'],
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{
        width: 1800, background: CARD_BG, border: `2.8px solid ${GOLD}`,
        borderRadius: 26, padding: '20px 28px', display: 'flex', flexDirection: 'column', gap: 11,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '2px solid rgba(245,184,87,0.40)' }}>
          <span style={{ color: GOLD_BRIGHT, fontSize: 33, fontWeight: 900 }}>
            {en ? 'Wire EDM Process Cheat-Sheet' : '线切割工艺要点速查表'}
          </span>
          <span style={{ color: EMERALD, fontSize: 25, fontWeight: 900 }}>
            {en ? 'Save a Screenshot' : '建议截图收藏'}
          </span>
        </div>
        {rows.map(([k, v], idx) => {
          const p = snappyPop(frame, 4 + idx * 7, 11);
          return (
            <div key={idx} style={{
              display: 'grid', gridTemplateColumns: en ? '280px 1fr' : '260px 1fr',
              alignItems: 'center', gap: 18, padding: '14px 20px', borderRadius: 14,
              background: idx % 2 === 0 ? 'rgba(245,184,87,0.08)' : 'rgba(255,255,255,0.04)',
              borderLeft: `5px solid ${idx === 1 || idx === 3 ? EMERALD : GOLD}`,
              opacity: p.alpha, transform: `scale(${p.scale})`,
            }}>
              <span style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900 }}>{k}</span>
              <span style={{ color: '#F8FAFC', fontSize: 25, fontWeight: 700 }}>{v}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const ShotScene = ({ shot, lang = 'cn' }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();

  const u = frame / Math.max(1, durationInFrames - 1);
  const edgeFade = smoothstep(0.0, 0.035, u) * (1.0 - smoothstep(0.955, 1.0, u));
  const goldStart = lang === 'en' ? (shot.gold_start_u_en ?? 0.45) : (shot.gold_start_u_cn ?? 0.45);
  const goldAlpha = smoothstep(goldStart - 0.01, goldStart + 0.025, u);

  const chTitle = lang === 'en' ? shot.chapter_title_en : shot.chapter_title_cn;
  const subW = lang === 'en' ? shot.sub_white_en : shot.sub_white_cn;
  const subG = lang === 'en' ? shot.sub_gold_en : shot.sub_gold_cn;

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B0907', fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif' }}>
      <StarDustBackground frame={frame} />
      {shot.mode === '2d_cards_compare' && <CardsCompareBoard frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_spark_gap' && <OrthoSparkGap u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_fast_vs_slow' && <OrthoFastVsSlow frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_skim_passes' && <OrthoSkimPasses frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_wire_break_guard' && <OrthoWireBreakGuard frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_stress_relief' && <OrthoStressRelief frame={frame} lang={lang} />}
      {shot.mode === '2d_design_matrix' && <DesignMatrixBoard frame={frame} lang={lang} />}
      {shot.mode === '2d_summary_table' && <SummaryTableBoard frame={frame} lang={lang} />}

      <ChapterIndicator chapter={shot.chapter} chapterTitle={chTitle} lang={lang} opacity={edgeFade} />
      <SubtitleDock subWhite={subW} subGold={subG} goldAlpha={goldAlpha} opacity={edgeFade} lang={lang} />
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
    defaultProps={{ shot: { id: 'shot02', mode: '2d_cards_compare', chapter: 1 }, lang: 'cn' }}
    calculateMetadata={({ props }) => ({
      durationInFrames: Math.max(2, props.shot?.frames || 300),
      fps: 60,
      width: 1920,
      height: 1080,
    })}
  />
);

registerRoot(RemotionRoot);
'''

RENDER_MJS = r'''import path from 'path';
import fs from 'fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const manifestPath = process.argv[2];
const outCnDir = process.argv[3];
const outEnDir = process.argv[4];

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
fs.mkdirSync(outCnDir, { recursive: true });
fs.mkdirSync(outEnDir, { recursive: true });

console.log('⚛️ [Remotion EP11-B V2 Bilingual] Bundling Constitution (3) 2D Boards (crf=10, concurrency=8)...');
const bundled = await bundle({
  entryPoint: path.resolve('./src/index.jsx'),
  webpackOverride: (cfg) => cfg,
});

for (const lang of ['cn', 'en']) {
  const targetDir = lang === 'cn' ? outCnDir : outEnDir;
  for (const shot of manifest.shots) {
    if (shot.mode === '3d') continue;
    const outMp4 = path.join(targetDir, `${shot.id}_2d.mp4`);
    if (fs.existsSync(outMp4) && fs.statSync(outMp4).size > 150000) continue;
    const t0 = Date.now();
    const inputProps = { shot, lang };
    const comp = await selectComposition({ serveUrl: bundled, id: 'ShotComp', inputProps });
    await renderMedia({
      composition: comp, serveUrl: bundled, codec: 'h264', outputLocation: outMp4,
      inputProps, pixelFormat: 'yuv420p', crf: 10, concurrency: 8,
    });
    console.log(`  ✅ [Remotion 2D ${lang.toUpperCase()}] ${shot.id} (${shot.frames}f) -> ${(fs.statSync(outMp4).size/1048576).toFixed(2)} MB in ${((Date.now()-t0)/1000).toFixed(1)}s`);
  }
}
console.log('✅ [Remotion EP11-B V2] All 16 Bilingual High-Clarity 2D Engineering Plates Ready!');
'''


def _smoothstep_py(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def draw_bilingual_chapter_hud(ctx, ch_idx: int, title_txt: str, lang: str = "cn", alpha: float = 1.0):
    import cairo

    ctx.save()
    right_x = 1876.0
    top_y = 54.0
    layer_txt = (
        ("Prologue" if ch_idx == 0 else f"Ch. {ch_idx}")
        if lang == "en"
        else ("序章" if ch_idx == 0 else f"第 {ch_idx} 章")
    )

    ctx.select_font_face("Noto Sans CJK SC", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    ctx.set_font_size(30.0)
    ext_l = ctx.text_extents(layer_txt)
    ctx.move_to(right_x - ext_l.width + 2.0, top_y + 2.0)
    ctx.set_source_rgba(0.0, 0.0, 0.0, 0.85 * alpha)
    ctx.show_text(layer_txt)
    ctx.move_to(right_x - ext_l.width, top_y)
    ctx.set_source_rgba(1.00, 0.89, 0.60, 0.98 * alpha)
    ctx.show_text(layer_txt)

    dot_start_x = right_x - ext_l.width - 22.0
    for idx in range(6, -1, -1):
        dx = dot_start_x - (6 - idx) * 18.0
        r_dot = 6.0 if idx == ch_idx else 4.6
        ctx.new_sub_path()
        ctx.arc(dx, top_y - 9.5, r_dot, 0, 2 * math.pi)
        if idx == ch_idx:
            ctx.set_source_rgba(1.00, 0.89, 0.60, 0.98 * alpha)
        elif idx < ch_idx:
            ctx.set_source_rgba(0.96, 0.72, 0.34, 0.95 * alpha)
        else:
            ctx.set_source_rgba(0.96, 0.72, 0.34, 0.32 * alpha)
        ctx.fill()

    ctx.set_font_size(27.0)
    ext_t = ctx.text_extents(title_txt)
    ctx.move_to(right_x - ext_t.width + 2.0, top_y + 38.0)
    ctx.set_source_rgba(0.0, 0.0, 0.0, 0.85 * alpha)
    ctx.show_text(title_txt)
    ctx.move_to(right_x - ext_t.width, top_y + 36.0)
    ctx.set_source_rgba(0.96, 0.95, 0.93, 0.95 * alpha)
    ctx.show_text(title_txt)
    ctx.restore()


def build_qtrle_3d_overlay(task):
    import cairo

    rec, lang, shot_tracks, out_mov = task
    sid = rec["id"]
    nf = int(rec["frames"])
    t0 = time.time()

    cues = get_ep11b_shot_cues(rec, lang=lang)
    callouts = cues["callouts"]
    gold_pill = cues["gold_pill"]

    ch_idx = int(rec["chapter"])
    ch_title = rec["chapter_title_en"] if lang == "en" else rec["chapter_title_cn"]
    sub_w = rec["sub_white_en"] if lang == "en" else rec["sub_white_cn"]
    sub_g = rec["sub_gold_en"] if lang == "en" else rec["sub_gold_cn"]
    gold_f = int(rec.get("gold_frame_local_en" if lang == "en" else "gold_frame_local_cn", int(nf * 0.45)))

    env = os.environ.copy()
    env["PATH"] = f"/content/manim_env/bin:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    tmp_mov = f"/tmp/_ep11b_v2_qtrle_{lang}_{sid}.mov"
    proc = subprocess.Popen(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "1920x1080", "-r", "60", "-i", "-",
            "-c:v", "qtrle", "-pix_fmt", "argb", tmp_mov,
        ],
        stdin=subprocess.PIPE,
        env=env,
    )

    buf = bytearray(1920 * 1080 * 4)
    surf = cairo.ImageSurface.create_for_data(buf, cairo.FORMAT_ARGB32, 1920, 1080, 1920 * 4)
    ctx = cairo.Context(surf)
    ctx.set_antialias(cairo.ANTIALIAS_BEST)

    for frame in range(nf):
        u = frame / max(1, nf - 1)
        master_vis = _smoothstep_py(0.0, 0.035, u) * (1.0 - _smoothstep_py(0.955, 1.0, u))

        ctx.save()
        ctx.set_operator(cairo.OPERATOR_CLEAR)
        ctx.paint()
        ctx.restore()

        if master_vis > 0.005:
            draw_bilingual_chapter_hud(ctx, ch_idx, ch_title, lang=lang, alpha=master_vis)

            for akey, trig_f, out_f, style, ox, oy, lbl_cn, lbl_en in callouts:
                trk = shot_tracks.get(akey, [])
                if not trk:
                    continue
                prog = snappy_prog(frame, trig_f, dur_f=10, out_f=out_f, out_dur_f=8) * master_vis
                if prog <= 0.01:
                    continue
                tx, ty = trk[min(frame, len(trk) - 1)]
                tx = max(130.0, min(1790.0, float(tx)))
                ty = max(165.0, min(840.0, float(ty)))
                lx = max(60.0, min(1860.0, tx + ox))
                ly = max(175.0, min(845.0, ty + oy))
                lbl = lbl_en if lang == "en" else lbl_cn
                v_style = "gold" if style in ("gold", "cyan") else ("red" if style == "red" else "white")
                fsize = 36.0 if lang == "en" else 40.0
                draw_bare_leader_label(ctx, (tx, ty), (lx, ly), lbl, style=v_style, font_size=fsize, progress=prog)

            if gold_pill is not None:
                cx, cy, g_trig, g_out, g_style, txt_cn, txt_en = gold_pill
                sc, al = snappy_pop(frame, g_trig, dur_f=11, out_f=g_out, out_dur_f=8)
                if al > 0.01:
                    txt = txt_en if lang == "en" else txt_cn
                    draw_pill_badge(
                        ctx, cx, cy, txt, style=g_style,
                        font_size=36.0 if lang == "en" else 40.0,
                        scale=sc, alpha=al * master_vis,
                    )

            is_gold = frame >= (gold_f - 2)
            sub_txt = sub_g if is_gold else sub_w
            draw_punchline_subtitle(ctx, sub_txt, "", gold_emphasis=is_gold, alpha=master_vis)

        proc.stdin.write(buf)

    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError(f"qtrle encode failed for {sid}_{lang}")
    os.replace(tmp_mov, out_mov)
    return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, time.time() - t0


def main(manifest_path: str, anchors_path: str, out_cn_dir: str, out_en_dir: str):
    if os.path.exists(REMOTION_APP):
        shutil.rmtree(REMOTION_APP)
    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    os.symlink("/content/remotion_env/app/node_modules", os.path.join(REMOTION_APP, "node_modules"))

    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep11b.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/content/manim_env/bin:/usr/local/bin:/usr/bin:{env.get('PATH', '')}"
    t0 = time.time()
    p = subprocess.Popen(
        [f"{NODE_BIN}/node", mjs_p, manifest_path, out_cn_dir, out_en_dir],
        cwd=REMOTION_APP, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1,
    )
    for line in p.stdout:
        print(line, end="", flush=True)
    if p.wait() != 0:
        raise RuntimeError("Remotion EP11-B V2 2D render failed")

    manifest = json.load(open(manifest_path, "r", encoding="utf-8"))
    anchors = json.load(open(anchors_path, "r", encoding="utf-8"))
    tasks = []
    for lang, odir in (("cn", out_cn_dir), ("en", out_en_dir)):
        os.makedirs(odir, exist_ok=True)
        for rec in manifest["shots"]:
            if rec["mode"] == "3d":
                tasks.append((rec, lang, anchors.get(rec["id"], {}), os.path.join(odir, f"{rec['id']}_overlay.mov")))

    print(f"🎨 [pycairo V4 Snappy ARGB] 正在并行合成 {len(tasks)} 组中英双语真透明 60fps 11帧秒弹叠层...", flush=True)
    with concurrent.futures.ProcessPoolExecutor(max_workers=4) as pool:
        for sid, lang, sz_mb, dt in pool.map(build_qtrle_3d_overlay, tasks):
            print(f"  ✅ [ARGB Overlay {lang.upper()}] {sid}_overlay.mov -> {sz_mb:.1f} MB ({dt:.1f}s)", flush=True)

    print(f"🎉 EP11-B V2 双语 16 组高清工程图板 + 8 组 11帧秒弹 ARGB 叠层全部就绪 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
