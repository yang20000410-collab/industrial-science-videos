#!/usr/bin/env python3
"""
EP09 V2《电池是怎么供电的》12 镜重制版 — 新版宪法 (3) 移动端大字号 + 11帧零延迟秒弹双语引擎
严格落实修改单全部 P0 / P1 / 第三节 / 第四节 与新版宪法 (3) 第五章：
  - 8 镜 2D 正交工程图板由 Remotion 4.x 以 crf=10 近无损输出（为终混 4K60 BT.709 CAS 保留刀锋边缘）
  - 4 镜 3D ARGB qtrle 叠层全部由 `v3_visual_kit.py` + `ep09_cues.py` 音画同源整数帧直接绘制：
      * 无框裸字引线 (40px) + 11帧预成型秒弹 (`snappy_pop`) + 同屏唯一金框胶囊 (`gold_frame_local - 4`)
      * 无框右上角章节进度 HUD (`30px / 27px`) + 无框思源粗宋底部主讲大字幕
  - 彻底清除所有旧版错误科学表述、虚构百分比进度条、杂糅英文口号与外部品牌标识
运行环境: /content/manim_env/bin/python
"""
import concurrent.futures
import json
import os
import shutil
import subprocess
import sys
import time

sys.path.insert(0, "/content/v3_kit")
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from v3_visual_kit import (
    draw_bare_leader_label,
    draw_chapter_hud,
    draw_pill_badge,
    draw_punchline_subtitle,
    snappy_pop,
    snappy_prog,
)
from ep09_cues import get_ep09_shot_cues

REMOTION_APP = "/content/_ep09_v2_remotion_app"
NODE_BIN = "/content/remotion_env/node/bin"

SHOT_SCENE_JSX = r'''import React, { useMemo } from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
};

// Constitution (3) 5.4: 11-frame zero-latency pre-formed pop (0.84 -> 1.03 -> 1.00)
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
    for (let i = 0; i < 64; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 24634.6345;
      arr.push({
        x: (s1 - Math.floor(s1)) * 1920,
        y: (s2 - Math.floor(s2)) * 1080,
        r: 1.4 + (i % 4) * 0.7,
        sp: 0.24 + (i % 5) * 0.10,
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
          const xx = (st.x + Math.sin(frame * 0.018 + st.ph) * 16 + 1920) % 1920;
          const op = 0.22 + 0.44 * (0.5 + 0.5 * Math.sin(frame * 0.055 + st.ph));
          return <circle key={idx} cx={xx} cy={yy} r={st.r} fill="#F7C97E" opacity={op} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

// Constitution (3) T5: Borderless floating top-right chapter HUD (30px / 27px, dots 11px)
const ChapterIndicator = ({ chapter, chapterTitle, lang, opacity }) => {
  const layerTxt = lang === 'en'
    ? (chapter === 0 ? 'Prologue' : `Ch. ${chapter}`)
    : (chapter === 0 ? '序章' : `第 ${chapter} 章`);
  return (
    <div style={{
      position: 'absolute', top: 24, right: 44, opacity,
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

// Constitution (3) T0: Borderless Bold Serif single-line punchline subtitle (mobile-legible huge type, zero black dock box!)
const SubtitleDock = ({ subWhite, subGold, goldAlpha, opacity, lang }) => {
  const isEn = lang === 'en';
  const showGold = goldAlpha >= 0.5;
  const text = showGold ? subGold : subWhite;
  const len = text ? text.length : 10;
  let fsize = isEn ? 46 : 64;
  if (!isEn) {
    if (len <= 16) fsize = 76;
    else if (len <= 22) fsize = 64;
    else if (len <= 28) fsize = 56;
    else fsize = 50;
  } else {
    if (len <= 48) fsize = 48;
    else if (len <= 64) fsize = 42;
    else fsize = 37;
  }

  return (
    <div style={{
      position: 'absolute', bottom: 26, left: 48, right: 48,
      display: 'flex', justifyContent: 'center', opacity, zIndex: 40,
    }}>
      <div style={{
        fontFamily: isEn ? '"Noto Sans CJK SC", "Inter", sans-serif' : '"Noto Serif CJK SC", "Noto Sans CJK SC", serif',
        color: showGold ? GOLD_BRIGHT : '#F8F5EE',
        fontSize: fsize,
        fontWeight: 900,
        letterSpacing: isEn ? 0.2 : 1.0,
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
// Shot 02 (P0-2): Chemical Energy Difference (NOT static charge crowding!)
// ============================================================================
const VoltageWaterTowerBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);
  const wheelDeg = frame * 4.2;

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 94 }}>
      <div style={{ display: 'flex', gap: 34, width: 1790, height: 780 }}>
        {/* Left: Water Tower Hydraulic Analogy */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${CYAN}`, borderRadius: 26, padding: '22px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`, display: 'flex', flexDirection: 'column',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ color: '#FFF', fontSize: 32, fontWeight: 900 }}>
              {en ? 'Analogy: Water Height Drop' : '直觉类比：高水塔水位落差'}
            </span>
            <span style={{ color: CYAN, fontSize: 28, fontWeight: 900 }}>ΔH</span>
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            <rect x="75" y="45" width="235" height="190" rx="16" fill="#102536" stroke={CYAN} strokeWidth="3.5" />
            <rect x="85" y="102" width="215" height="123" rx="8" fill="rgba(56,189,248,0.40)" />
            <text x="192" y="88" fill="#E0F2FE" fontSize="28" fontWeight="900" textAnchor="middle">
              {en ? 'High Water Tower' : '高水塔（高势能）'}
            </text>
            <line x1="115" y1="235" x2="95" y2="575" stroke="#64748B" strokeWidth="9" />
            <line x1="270" y1="235" x2="290" y2="575" stroke="#64748B" strokeWidth="9" />

            <path d="M 310 175 L 595 475" stroke="#1E3A5F" strokeWidth="38" strokeLinecap="round" />
            <path d="M 310 175 L 595 475" stroke="rgba(56,189,248,0.38)" strokeWidth="24" strokeLinecap="round" />
            {[0, 1, 2, 3, 4, 5, 6].map((i) => {
              const p = ((u * 2.8 + i / 7) % 1);
              return <circle key={i} cx={315 + p * 275} cy={180 + p * 290} r="10" fill="#7DD3FC" />;
            })}

            <g transform={`translate(455, 326) rotate(${wheelDeg})`}>
              <circle cx="0" cy="0" r="70" fill="#1E293B" stroke={GOLD} strokeWidth="4.5" />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                <rect key={a} x="-7" y="-88" width="14" height="34" rx="4" fill={GOLD} transform={`rotate(${a})`} />
              ))}
              <circle cx="0" cy="0" r="20" fill={GOLD_BRIGHT} />
            </g>
            <text x="465" y="218" fill={GOLD_BRIGHT} fontSize="28" fontWeight="900" textAnchor="middle">
              {en ? 'Turns Waterwheel' : '推动水轮机做功'}
            </text>

            <rect x="530" y="470" width="250" height="125" rx="16" fill="#0F1F2E" stroke="#64748B" strokeWidth="3.5" />
            <rect x="540" y="532" width="230" height="53" rx="8" fill="rgba(56,189,248,0.30)" />
            <text x="655" y="514" fill="#CBD5E1" fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Low Water Basin' : '低水池（低势能）'}
            </text>

            <line x1="42" y1="90" x2="42" y2="545" stroke={GOLD} strokeWidth="4" strokeDasharray="9 6" />
            <text x="34" y="325" fill={GOLD_BRIGHT} fontSize="28" fontWeight="900" textAnchor="middle" transform="rotate(-90 34 325)">
              {en ? 'Height Difference ΔH' : '水位落差推动水流'}
            </text>
          </svg>
        </div>

        {/* Right (P0-2 FIXED): Chemical Energy Difference — BOTH electrodes neutral! */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${GOLD}`, borderRadius: 26, padding: '22px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`, display: 'flex', flexDirection: 'column',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ color: '#FFF', fontSize: 32, fontWeight: 900 }}>
              {en ? 'Battery Voltage: Chemical Energy Drop' : '电压本质：两极化学能量差'}
            </span>
            <span style={{ color: GOLD_BRIGHT, fontSize: 34, fontWeight: 900 }}>3.7 V</span>
          </div>
          <svg width="820" height="665" viewBox="0 0 820 665">
            {/* Anode: High Chemical Energy State */}
            <rect x="70" y="42" width="330" height="190" rx="18" fill="#2A1A0C" stroke={GOLD} strokeWidth="3.5" />
            <text x="235" y="92" fill={GOLD_BRIGHT} fontSize="28" fontWeight="900" textAnchor="middle">
              {en ? 'Anode (-): High Energy' : '负极 (-)：锂和电子能量高'}
            </text>
            <text x="235" y="132" fill="#FDE68A" fontSize="24" fontWeight="800" textAnchor="middle">
              {en ? 'Li in Graphite (Neutral Pole)' : '嵌入石墨层（整体电中性）'}
            </text>
            {[0, 1, 2, 3].map((k) => (
              <g key={k}>
                <circle cx={125 + k * 72} cy={186 + Math.sin(frame * 0.10 + k) * 4} r="20" fill={GOLD} />
                <text x={125 + k * 72} y={193 + Math.sin(frame * 0.10 + k) * 4} fill="#1A1208" fontSize="20" fontWeight="900" textAnchor="middle">Li</text>
              </g>
            ))}

            {/* External Wire Ramp + Load */}
            <path d="M 400 175 L 580 455" stroke="#7C3F18" strokeWidth="28" strokeLinecap="round" />
            <path d="M 400 175 L 580 455" stroke={GOLD} strokeWidth="8" strokeLinecap="round" opacity="0.72" />
            {[0, 1, 2, 3, 4].map((i) => {
              const p = ((u * 2.5 + i / 5) % 1);
              return <circle key={i} cx={406 + p * 168} cy={182 + p * 266} r="13" fill={GOLD_BRIGHT} />;
            })}

            <g transform="translate(490, 315)">
              <circle cx="0" cy="0" r={72 + Math.sin(frame * 0.15) * 5} fill="rgba(31,209,138,0.20)" />
              <circle cx="0" cy="0" r="56" fill="#0E291E" stroke={EMERALD} strokeWidth="4" />
              <text x="0" y="9" fill={EMERALD} fontSize="28" fontWeight="900" textAnchor="middle">
                {en ? 'LOAD' : '驱动做功'}
              </text>
            </g>

            {/* Cathode: Low Chemical Energy State */}
            <rect x="445" y="455" width="345" height="165" rx="18" fill="#0F2038" stroke={CYAN} strokeWidth="3.5" />
            <text x="617" y="505" fill="#93C5FD" fontSize="28" fontWeight="900" textAnchor="middle">
              {en ? 'Cathode (+): Low Energy' : '正极 (+)：锂和电子能量低'}
            </text>
            <text x="617" y="544" fill="#BAE6FD" fontSize="24" fontWeight="800" textAnchor="middle">
              {en ? 'Oxide Lattice (Stable Low State)' : '过渡金属氧化物晶格（更稳定）'}
            </text>
            {[0, 1, 2, 3].map((k) => (
              <circle key={k} cx={512 + k * 70} cy={588} r="15" fill="none" stroke={CYAN} strokeWidth="3" strokeDasharray="5 4" />
            ))}

            <line x1="36" y1="88" x2="36" y2="555" stroke={EMERALD} strokeWidth="4" strokeDasharray="9 6" />
            <text x="28" y="330" fill={EMERALD} fontSize="28" fontWeight="900" textAnchor="middle" transform="rotate(-90 28 330)">
              {en ? 'Chemical Energy Drop = Voltage' : '化学能量差 = 电压 (3.7 V)'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 03 (P1-1, P1-2, P1-3, P0-1): Balanced Reactions & Zero Text Overlap!
// ============================================================================
const OrthoDualHighwayBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const outerPts = [
    [330, 315], [330, 148], [860, 148], [1390, 148], [1390, 315],
  ];
  const sampleOuter = (s) => {
    const segs = [167, 530, 530, 167];
    const tot = 1394;
    let d = (s % 1) * tot;
    for (let i = 0; i < 4; i++) {
      if (d <= segs[i]) {
        const t = d / segs[i];
        return [
          outerPts[i][0] + (outerPts[i + 1][0] - outerPts[i][0]) * t,
          outerPts[i][1] + (outerPts[i + 1][1] - outerPts[i][1]) * t,
        ];
      }
      d -= segs[i];
    }
    return outerPts[4];
  };

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 94 }}>
      <div style={{
        width: 1790, height: 785, background: CARD_BG, border: `2.6px solid ${CARD_BORDER}`,
        borderRadius: 28, padding: '20px 30px',
      }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 33, fontWeight: 900, marginBottom: 4 }}>
          {en ? 'Discharge: Electrons Flow Outside · Lithium Ions Move Inside' : '放电兵分两路：电子走外导线点亮灯泡，锂离子经电解液游向正极'}
        </div>
        <svg width="1720" height="695" viewBox="0 0 1720 695">
          {/* Outer Wire */}
          <path d="M 330 315 L 330 148 L 1390 148 L 1390 315" fill="none" stroke="#7C3F18" strokeWidth="24" strokeLinejoin="round" />
          <path d="M 330 315 L 330 148 L 1390 148 L 1390 315" fill="none" stroke={GOLD} strokeWidth="7" strokeLinejoin="round" opacity="0.75" />

          {/* Moving Golden Electrons on Outer Wire — drawn BEFORE opaque top pill so dots NEVER cover label text (P1-3)! */}
          {Array.from({ length: 12 }).map((_, i) => {
            const [ex, ey] = sampleOuter((u * 2.1 + i / 12) % 1);
            return (
              <g key={i}>
                <circle cx={ex} cy={ey} r="16" fill={GOLD_BRIGHT} />
                <text x={ex} y={ey + 6} fill="#1C1206" fontSize="16" fontWeight="900" textAnchor="middle">e-</text>
              </g>
            );
          })}

          {/* P1-3 Fixed: Label placed cleanly ABOVE the wire + solid opaque bulb load badge covering passing wire */}
          <text x="860" y="68" fill={GOLD_BRIGHT} fontSize="30" fontWeight="900" textAnchor="middle">
            {en ? 'Outer Wire Path: Electrons (e-) Power the Bulb' : '第一路：电子走外部导线点亮灯泡'}
          </text>
          <g transform="translate(860, 148)">
            <circle cx="0" cy="0" r={62 + Math.sin(frame * 0.16) * 5} fill="rgba(245,184,87,0.24)" />
            <rect x="-150" y="-42" width="300" height="84" rx="42" fill="#1C140A" stroke={GOLD_BRIGHT} strokeWidth="3.5" />
            <text x="0" y="10" fill={GOLD_BRIGHT} fontSize="30" fontWeight="900" textAnchor="middle">
              {en ? 'Bulb Load' : '外电路灯泡'}
            </text>
          </g>

          {/* Cell Housing & Electrolyte */}
          <rect x="85" y="290" width="1550" height="385" rx="24" fill="#0D1622" stroke="#64748B" strokeWidth="3.5" />
          <rect x="102" y="306" width="1516" height="353" rx="16" fill="rgba(56,189,248,0.10)" />

          {/* Left Anode Plate (P1-2 Balanced: LiC6 -> C6 + Li+ + e-) */}
          <rect x="135" y="320" width="390" height="325" rx="16" fill="#522810" stroke={GOLD} strokeWidth="3.5" />
          <text x="330" y="375" fill={GOLD_BRIGHT} fontSize="34" fontWeight="900" textAnchor="middle">
            {en ? 'Anode (-)' : '负极 (-)：石墨层'}
          </text>
          <text x="330" y="455" fill="#FFF7ED" fontSize="32" fontWeight="900" textAnchor="middle">
            LiC<tspan dy="8" fontSize="22">6</tspan><tspan dy="-8"> → C</tspan><tspan dy="8" fontSize="22">6</tspan><tspan dy="-8"> + Li</tspan><tspan dy="-10" fontSize="22">+</tspan><tspan dy="10"> + e</tspan><tspan dy="-10" fontSize="22">-</tspan>
          </text>
          <text x="330" y="545" fill="#FDBA74" fontSize="27" fontWeight="800" textAnchor="middle">
            {en ? 'Lithium Releases e- & Li+' : '锂原子交出电子变锂离子'}
          </text>

          {/* Center Microporous Separator (P0-1 Fixed label cleanly above) */}
          <rect x="835" y="306" width="50" height="353" rx="8" fill="#E2E8F0" />
          {[352, 412, 472, 532, 592].map((py, idx) => (
            <rect key={idx} x="830" y={py - 11} width="60" height="22" rx="6" fill="#0E2235" />
          ))}
          <text x="860" y="274" fill="#F8FAFC" fontSize="28" fontWeight="900" textAnchor="middle">
            {en ? 'Microporous Separator (Parts Electrodes)' : '微孔隔膜（隔开两极，浸满电解液）'}
          </text>

          {/* Right Cathode Plate (P1-1 Balanced: Li1-xCoO2 + xLi+ + xe- -> LiCoO2) */}
          <rect x="1155" y="320" width="435" height="325" rx="16" fill="#162E4D" stroke={CYAN} strokeWidth="3.5" />
          <text x="1372" y="375" fill="#BAE6FD" fontSize="34" fontWeight="900" textAnchor="middle">
            {en ? 'Cathode (+)' : '正极 (+)：金属氧化物'}
          </text>
          <text x="1372" y="455" fill="#F0F9FF" fontSize="28" fontWeight="900" textAnchor="middle">
            Li<tspan dy="7" fontSize="20">1-x</tspan><tspan dy="-7">CoO</tspan><tspan dy="7" fontSize="20">2</tspan><tspan dy="-7"> + xLi</tspan><tspan dy="-9" fontSize="20">+</tspan><tspan dy="9"> + xe</tspan><tspan dy="-9" fontSize="20">-</tspan><tspan dy="9"> → LiCoO</tspan><tspan dy="7" fontSize="20">2</tspan>
          </text>
          <text x="1372" y="545" fill="#7DD3FC" fontSize="27" fontWeight="800" textAnchor="middle">
            {en ? 'Ions & Electrons Reunite' : '锂离子与电子在正极会合'}
          </text>

          {/* Electrolyte Ions ONLY (ZERO electrons inside electrolyte!) */}
          {Array.from({ length: 8 }).map((_, i) => {
            const prog = (u * 1.9 + i / 8) % 1;
            const ix = 548 + prog * 585;
            const iy = 352 + (i % 5) * 60 + Math.sin(prog * Math.PI * 4 + i) * 4;
            return (
              <g key={i}>
                <circle cx={ix} cy={iy} r="20" fill={CYAN} />
                <text x={ix} y={iy + 7} fill="#061826" fontSize="18" fontWeight="900" textAnchor="middle">Li+</text>
              </g>
            );
          })}

          {/* Bottom Electrolyte Banner */}
          <rect x="530" y="612" width="660" height="48" rx="24" fill="rgba(12,30,48,0.95)" stroke={CYAN} strokeWidth="2.4" />
          <text x="860" y="646" fill="#7DD3FC" fontSize="26" fontWeight="900" textAnchor="middle">
            {en ? 'Inner Path: Li+ Ions Cross Electrolyte to Cathode' : '第二路：锂离子穿过电解液和隔膜去正极会合'}
          </text>
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 05 (P0-1, P1-3, P1-4, P1-5, P1-6): ZERO electrons in electrolyte! Zero overlap/overflow!
// ============================================================================
const OrthoSeparatorGateBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);
  const pulseWarn = 0.55 + 0.45 * Math.sin(frame * 0.26);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 94 }}>
      <div style={{ display: 'flex', gap: 34, width: 1790, height: 780 }}>
        {/* Left Card: Intact Separator — ZERO electrons inside electrolyte (P0-1)! */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${EMERALD}`, borderRadius: 26, padding: '20px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`,
        }}>
          <div style={{ color: EMERALD, fontSize: 31, fontWeight: 900, marginBottom: 6 }}>
            {en ? 'Intact Separator: Parts Poles · Ions Pass' : '完好隔膜：隔开正负极，离子从孔中通过'}
          </div>
          <svg width="820" height="675" viewBox="0 0 820 675">
            {/* Outer wire + moving electrons BELOW top label */}
            <path d="M 155 210 L 155 102 L 665 102 L 665 210" fill="none" stroke={EMERALD} strokeWidth="10" />
            {[0, 1, 2, 3, 4].map((i) => {
              const p = (u * 2.0 + i / 5) % 1;
              return (
                <g key={i}>
                  <circle cx={165 + p * 490} cy="102" r="14" fill={GOLD_BRIGHT} />
                  <text x={165 + p * 490} y="108" fill="#1C1206" fontSize="14" fontWeight="900" textAnchor="middle">e-</text>
                </g>
              );
            })}
            {/* P1-3 Fixed: Label cleanly ABOVE outer wire (y=46), zero dots passing over text! */}
            <rect x="140" y="14" width="540" height="52" rx="26" fill="#0B291E" stroke={EMERALD} strokeWidth="2.8" />
            <text x="410" y="49" fill="#A7F3D0" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Electrons Flow Only on Outer Wire' : '电子只在上方外导线安全供电'}
            </text>

            {/* Electrolyte chamber + Electrodes */}
            <rect x="70" y="185" width="680" height="395" rx="18" fill="rgba(56,189,248,0.08)" stroke="#475569" strokeWidth="2.5" />
            <rect x="92" y="205" width="125" height="355" rx="12" fill="#5C2D12" stroke={GOLD} strokeWidth="3" />
            <text x="154" y="392" fill={GOLD_BRIGHT} fontSize="28" fontWeight="900" textAnchor="middle">{en ? 'Anode' : '负极'}</text>
            <rect x="603" y="205" width="125" height="355" rx="12" fill="#172E4D" stroke={CYAN} strokeWidth="3" />
            <text x="665" y="392" fill="#BAE6FD" fontSize="28" fontWeight="900" textAnchor="middle">{en ? 'Cathode' : '正极'}</text>

            {/* Intact Microporous Separator soaked in electrolyte */}
            <rect x="384" y="195" width="52" height="375" rx="10" fill="#F1F5F9" />
            {[248, 315, 382, 449, 516].map((py, i) => (
              <rect key={i} x="379" y={py - 12} width="62" height="24" rx="7" fill="#0F172A" />
            ))}

            {/* P0-1 STRICT: ONLY Lithium Ions inside electrolyte — ZERO electrons here! */}
            {[0, 1, 2, 3, 4].map((i) => {
              const p = (u * 1.9 + i / 5) % 1;
              const ix = 232 + p * 355;
              const iy = 248 + i * 67;
              return (
                <g key={i}>
                  <circle cx={ix} cy={iy} r="19" fill={CYAN} />
                  <text x={ix} y={iy + 6} fill="#061826" fontSize="16" fontWeight="900" textAnchor="middle">Li+</text>
                </g>
              );
            })}

            {/* P1-6 Fixed: Unified sub-micron pore size */}
            <rect x="42" y="600" width="736" height="58" rx="18" fill="#0B221B" stroke={EMERALD} strokeWidth="2.4" />
            <text x="410" y="638" fill="#A7F3D0" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Sub-Micron Pores (~0.03–0.1 μm): Ions Pass · Poles Apart' : '不到 1 微米的小孔（约 0.03～0.1 μm）：离子通过，两极隔开'}
            </text>
          </svg>
        </div>

        {/* Right Card (P1-4 & P1-5 FIXED): Dendrite warning moved ABOVE separator; bottom red box cleanly fitted! */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${RED_WARN}`, borderRadius: 26, padding: '20px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`,
        }}>
          <div style={{ color: RED_WARN, fontSize: 31, fontWeight: 900, marginBottom: 6 }}>
            {en ? 'Dendrite Puncture: Internal Short-Circuit' : '锂枝晶刺穿隔膜：正负极短接引发内短路'}
          </div>
          <svg width="820" height="675" viewBox="0 0 820 675">
            {/* Outer circuit dead */}
            <path d="M 155 210 L 155 102 L 665 102 L 665 210" fill="none" stroke="#475569" strokeWidth="7" strokeDasharray="10 8" />
            <rect x="140" y="14" width="540" height="52" rx="26" fill="#2A1212" stroke={RED_WARN} strokeWidth="2.6" />
            <text x="410" y="49" fill="#FCA5A5" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Outer Circuit Bypassed (Internal Short)' : '内部直接短接，外电路失效'}
            </text>

            {/* P1-4 Fixed: Warning text placed cleanly ABOVE the separator (y=168), ZERO overlap! */}
            <text x="410" y="168" fill="#FEF08A" fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Lithium Dendrite Pierces Separator!' : '锂枝晶刺穿隔膜造成内短路！'}
            </text>

            {/* Local severe heating glow */}
            <circle cx="410" cy="390" r={145 + pulseWarn * 30} fill={`rgba(255, 65, 54, ${0.18 + 0.16 * pulseWarn})`} />
            <circle cx="410" cy="390" r={88 + pulseWarn * 18} fill={`rgba(255, 140, 36, ${0.24 + 0.18 * pulseWarn})`} />

            <rect x="92" y="205" width="125" height="355" rx="12" fill="#5C2D12" stroke={GOLD} strokeWidth="3" />
            <rect x="603" y="205" width="125" height="355" rx="12" fill="#172E4D" stroke={CYAN} strokeWidth="3" />

            {/* Pierced Separator */}
            <rect x="384" y="195" width="52" height="145" rx="8" fill="#CBD5E1" />
            <rect x="384" y="435" width="52" height="135" rx="8" fill="#CBD5E1" />

            {/* Metallic Lithium Dendrite bridging Anode directly to Cathode */}
            <polygon points="217,358 340,370 315,346 460,382 430,362 603,392 440,414 466,430 326,408 346,426 217,418" fill="#F87171" stroke="#FEF08A" strokeWidth="3" />
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const p = (u * 4.2 + i / 6) % 1;
              return <circle key={i} cx={232 + p * 355} cy={388 + Math.sin(p * 12 + i) * 7} r="13" fill="#FEF08A" />;
            })}

            {/* P1-4 Fixed: Text cleanly inside red box, removed absolute 800C+ wording! */}
            <rect x="75" y="600" width="670" height="58" rx="18" fill="#450A0A" stroke={RED_WARN} strokeWidth="2.8" />
            <text x="410" y="639" fill="#FECACA" fontSize="29" fontWeight="900" textAnchor="middle">
              {en ? 'Rapid Local Heating → Severe Thermal Runaway' : '局部急剧发热 → 严重时热失控'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 07: Rocking-Chair Reversible Intercalation (Discharge -> Charge)
// ============================================================================
const OrthoIntercalationBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const isCharging = u >= 0.46;
  const phaseT = isCharging ? smoothstep(0.46, 0.95, u) : smoothstep(0.02, 0.44, u);
  const ionPos = isCharging ? (1.0 - phaseT) : phaseT;

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 94 }}>
      <div style={{
        width: 1790, height: 785, background: CARD_BG,
        border: `2.8px solid ${isCharging ? EMERALD : GOLD}`, borderRadius: 28, padding: '20px 30px',
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ color: '#FFF', fontSize: 32, fontWeight: 900 }}>
            {en ? 'Rocking-Chair Lithium Cell: Reversible Cycling' : '摇椅式可充电锂电池：锂离子在正负极间往返'}
          </span>
          <span style={{
            background: isCharging ? 'rgba(31,209,138,0.22)' : 'rgba(245,184,87,0.22)',
            border: `2.4px solid ${isCharging ? EMERALD : GOLD}`,
            color: isCharging ? EMERALD : GOLD_BRIGHT,
            padding: '6px 24px', borderRadius: 999, fontSize: 28, fontWeight: 900,
          }}>
            {isCharging
              ? (en ? 'CHARGING: Pump Back to Graphite' : '充电中：外部水泵推回负极石墨')
              : (en ? 'DISCHARGING: Glide to Cathode' : '放电中：锂离子滑进正极晶格')}
          </span>
        </div>

        <svg width="1720" height="680" viewBox="0 0 1720 680">
          {/* Outer Wire + Electrons (drawn BEFORE opaque badge so zero overlap) */}
          <path d="M 380 265 L 380 125 L 1340 125 L 1340 265" fill="none" stroke={isCharging ? EMERALD : GOLD} strokeWidth="12" strokeLinejoin="round" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const raw = (frame * 0.020 + i / 7) % 1;
            const p = isCharging ? (1 - raw) : raw;
            return (
              <g key={i}>
                <circle cx={395 + p * 930} cy="125" r="16" fill={GOLD_BRIGHT} />
                <text x={395 + p * 930} y="131" fill="#1A1208" fontSize="15" fontWeight="900" textAnchor="middle">e-</text>
              </g>
            );
          })}
          <g transform="translate(860, 125)">
            <rect x="-255" y="-46" width="510" height="92" rx="46" fill="#131E18" stroke={isCharging ? EMERALD : GOLD_BRIGHT} strokeWidth="3.5" />
            <text x="0" y="-4" fill={isCharging ? EMERALD : GOLD_BRIGHT} fontSize="29" fontWeight="900" textAnchor="middle">
              {isCharging ? (en ? 'External Charger Pump' : '外部充电器（像水泵反推）') : (en ? 'External Load (Work)' : '外部负载（释放能量做功）')}
            </text>
            <text x="0" y="30" fill="#E2E8F0" fontSize="22" fontWeight="800" textAnchor="middle">
              {isCharging ? (en ? '← Pushing Electrons Back to Anode' : '← 把电子推回负极石墨层') : (en ? 'Electrons Flow Anode → Cathode →' : '电子从负极流向正极 →')}
            </text>
          </g>

          {/* Left: Graphite Layers */}
          <rect x="140" y="265" width="470" height="370" rx="22" fill="#23170D" stroke={GOLD} strokeWidth="3.5" />
          <text x="375" y="314" fill={GOLD_BRIGHT} fontSize="30" fontWeight="900" textAnchor="middle">
            {en ? 'Anode: Layered Graphite' : '负极：层状石墨'}
          </text>
          {[352, 405, 458, 511, 564, 608].map((gy, idx) => (
            <rect key={idx} x="180" y={gy} width="390" height="13" rx="6" fill="#9A5B25" />
          ))}

          {/* Center Separator */}
          <rect x="835" y="265" width="50" height="370" rx="10" fill="#E2E8F0" />
          {[318, 378, 438, 498, 558, 608].map((py, idx) => (
            <rect key={idx} x="830" y={py - 11} width="60" height="22" rx="6" fill="#0F172A" />
          ))}
          <text x="860" y="668" fill="#CBD5E1" fontSize="25" fontWeight="900" textAnchor="middle">
            {en ? 'Electrolyte + Separator' : '电解液 + 微孔隔膜'}
          </text>

          {/* Right: Cathode Crystal Lattice */}
          <rect x="1110" y="265" width="470" height="370" rx="22" fill="#102238" stroke={CYAN} strokeWidth="3.5" />
          <text x="1345" y="314" fill="#BAE6FD" fontSize="30" fontWeight="900" textAnchor="middle">
            {en ? 'Cathode: Oxide Lattice' : '正极：金属氧化物晶格'}
          </text>
          {[352, 405, 458, 511, 564, 608].map((cy, idx) => (
            <rect key={idx} x="1150" y={cy} width="390" height="13" rx="6" fill="#2563EB" />
          ))}

          {/* 10 Lithium Ions gliding back & forth */}
          {Array.from({ length: 10 }).map((_, i) => {
            const row = i % 5;
            const col = Math.floor(i / 5);
            const xAnode = 275 + col * 185;
            const xCathode = 1245 + col * 185;
            const stagger = Math.max(0, Math.min(1, ionPos * 1.25 - (i % 5) * 0.05));
            const ix = xAnode + (xCathode - xAnode) * stagger;
            const iy = 382 + row * 53;
            return (
              <g key={i}>
                <circle cx={ix} cy={iy} r="20" fill={CYAN} stroke="#E0F2FE" strokeWidth="2.4" />
                <text x={ix} y={iy + 7} fill="#061826" fontSize="17" fontWeight="900" textAnchor="middle">Li+</text>
              </g>
            );
          })}
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 08 (P1-11, P1-12, P1-13): Clean Chinese labels, zero mixed English slogans, single-line headers!
// ============================================================================
const OrthoSeriesParallelBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 94 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: 1790 }}>
        <div style={{ display: 'flex', gap: 34, height: 675 }}>
          {/* Left: Series 4S */}
          <div style={{
            flex: 1, background: CARD_BG, border: `2.8px solid ${GOLD}`, borderRadius: 26, padding: '20px 26px',
            opacity: pL.alpha, transform: `scale(${pL.scale})`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, whiteSpace: 'nowrap' }}>
                {en ? 'Series 4S: Adds Voltage' : '串联 4S：像叠高水塔，电压相加'}
              </span>
              <span style={{ background: 'rgba(245,184,87,0.18)', border: `2px solid ${GOLD}`, color: GOLD_BRIGHT, padding: '4px 16px', borderRadius: 999, fontSize: 25, fontWeight: 900, whiteSpace: 'nowrap' }}>
                14.8 V
              </span>
            </div>
            <svg width="820" height="565" viewBox="0 0 820 565">
              {[0, 1, 2, 3].map((i) => {
                const cx = 68 + i * 176;
                return (
                  <g key={i}>
                    <rect x={cx} y="232" width="136" height="158" rx="14" fill="#13333D" stroke={CYAN} strokeWidth="3.5" />
                    <rect x={cx + 126} y="278" width="18" height="66" rx="5" fill={GOLD} />
                    <text x={cx + 68} y="305" fill="#FFF" fontSize="29" fontWeight="900" textAnchor="middle">3.7 V</text>
                    <text x={cx + 68} y="346" fill="#7DD3FC" fontSize="22" fontWeight="800" textAnchor="middle">
                      {en ? '1× I' : '电流不变'}
                    </text>
                    {i < 3 && <line x1={cx + 144} y1="311" x2={cx + 176} y2="311" stroke={GOLD} strokeWidth="10" />}
                  </g>
                );
              })}
              {/* Voltage Staircase (P1-12: clean "14.8 V") */}
              <path d="M 68 175 L 204 175 L 244 138 L 380 138 L 420 101 L 556 101 L 596 64 L 748 64" fill="none" stroke={GOLD_BRIGHT} strokeWidth="6" />
              <text x="136" y="158" fill={GOLD_BRIGHT} fontSize="24" fontWeight="900" textAnchor="middle">3.7 V</text>
              <text x="312" y="121" fill={GOLD_BRIGHT} fontSize="24" fontWeight="900" textAnchor="middle">7.4 V</text>
              <text x="488" y="84" fill={GOLD_BRIGHT} fontSize="24" fontWeight="900" textAnchor="middle">11.1 V</text>
              <text x="672" y="48" fill={EMERALD} fontSize="32" fontWeight="900" textAnchor="middle">14.8 V</text>

              <path d="M 68 311 L 32 311 L 32 465 L 782 465 L 782 311 L 740 311" fill="none" stroke={GOLD} strokeWidth="8" />
              {[0, 1, 2, 3, 4, 5].map((k) => {
                const p = (u * 2.4 + k / 6) % 1;
                return <circle key={k} cx={44 + p * 725} cy="465" r="13" fill={GOLD_BRIGHT} />;
              })}
              <text x="410" y="532" fill="#FDE68A" fontSize="27" fontWeight="900" textAnchor="middle">
                {en ? 'Total Voltage = N × 3.7 V · Single-Path Current' : '串联：总电压相加（3.7 V × 4 = 14.8 V）'}
              </text>
            </svg>
          </div>

          {/* Right (P1-12 & P1-13 FIXED): Single-line header + clean Chinese labels */}
          <div style={{
            flex: 1, background: CARD_BG, border: `2.8px solid ${EMERALD}`, borderRadius: 26, padding: '20px 26px',
            opacity: pR.alpha, transform: `scale(${pR.scale})`,
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ color: EMERALD, fontSize: 28, fontWeight: 900, whiteSpace: 'nowrap' }}>
                {en ? 'Parallel 4P: Doubles Capacity & Current' : '并联 4P：像拓宽河道，容量和电流翻倍'}
              </span>
              <span style={{ background: 'rgba(31,209,138,0.18)', border: `2px solid ${EMERALD}`, color: EMERALD, padding: '4px 14px', borderRadius: 999, fontSize: 23, fontWeight: 900, whiteSpace: 'nowrap' }}>
                {en ? '3.7 V · 4× I' : '3.7 V · 电流 ×4'}
              </span>
            </div>
            <svg width="820" height="565" viewBox="0 0 820 565">
              <line x1="115" y1="68" x2="115" y2="448" stroke="#94A3B8" strokeWidth="11" strokeLinecap="round" />
              <line x1="530" y1="68" x2="530" y2="448" stroke={EMERALD} strokeWidth="18" strokeLinecap="round" />
              {[0, 1, 2, 3].map((i) => {
                const cy = 54 + i * 102;
                const p = (u * 2.3 + i * 0.18) % 1;
                return (
                  <g key={i}>
                    <line x1="115" y1={cy + 38} x2="205" y2={cy + 38} stroke="#94A3B8" strokeWidth="7" />
                    <rect x="205" y={cy} width="228" height="76" rx="14" fill="#13333D" stroke={CYAN} strokeWidth="3.2" />
                    <rect x="433" y={cy + 18} width="16" height="40" rx="4" fill={GOLD} />
                    <line x1="449" y1={cy + 38} x2="530" y2={cy + 38} stroke={EMERALD} strokeWidth="8" />
                    <text x="319" y={cy + 48} fill="#FFF" fontSize="27" fontWeight="900" textAnchor="middle">3.7 V</text>
                    <circle cx={455 + p * 70} cy={cy + 38} r="10" fill={GOLD_BRIGHT} />
                  </g>
                );
              })}
              <rect x="530" y="232" width="248" height="58" rx="14" fill="rgba(31,209,138,0.22)" stroke={EMERALD} strokeWidth="4" />
              {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
                const p = (u * 3.0 + k / 8) % 1;
                return <circle key={k} cx={548 + p * 212} cy={248 + (k % 2) * 26} r="11" fill={GOLD_BRIGHT} />;
              })}
              <text x="655" y="208" fill={EMERALD} fontSize="30" fontWeight="900" textAnchor="middle">
                {en ? 'Capacity & Current ×4' : '容量与电流 ×4'}
              </text>
              <text x="410" y="532" fill="#A7F3D0" fontSize="27" fontWeight="900" textAnchor="middle">
                {en ? 'Voltage Stays 3.7 V · 4× Capacity & Output Current' : '并联：电压仍为 3.7 V，容量与可输出电流 ×4'}
              </text>
            </svg>
          </div>
        </div>

        {/* Bottom EV Banner (P1-11 FIXED) */}
        <div style={{
          background: 'rgba(16, 28, 22, 0.96)', border: `2.4px solid ${EMERALD}`, borderRadius: 18,
          padding: '15px 34px', display: 'flex', justifyContent: 'center', alignItems: 'center',
        }}>
          <span style={{ color: GOLD_BRIGHT, fontSize: 31, fontWeight: 900 }}>
            {en
              ? 'EV Packs: Hundreds of Cells in Series (400–800 V) + Parallel Expansion → 100+ kW Motors'
              : '电动汽车电池包：上百节串联到 400～800 V，再并联扩容，驱动上百千瓦电机'}
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 09 (P1-14, P1-15): "主要原因之一" + "回暖后大部分可恢复（低温别硬充，会析锂）" cleanly inside box!
// ============================================================================
const OrthoAgingColdBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);
  const crustW = 30 + 62 * smoothstep(0.05, 0.85, u);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 94 }}>
      <div style={{ display: 'flex', gap: 34, width: 1790, height: 780 }}>
        {/* Left: Aging (P1-14 Fixed) */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${GOLD}`, borderRadius: 26, padding: '20px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`,
        }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 28, fontWeight: 900, marginBottom: 6 }}>
            {en ? 'Main Aging Cause: Growing SEI Consumes Active Li' : '电池老化主要原因之一：负极 SEI 膜增厚消耗活性锂'}
          </div>
          <svg width="820" height="675" viewBox="0 0 820 675">
            <rect x="65" y="102" width="190" height="430" rx="16" fill="#3B2110" stroke={GOLD} strokeWidth="3.5" />
            <text x="160" y="152" fill={GOLD_BRIGHT} fontSize="29" fontWeight="900" textAnchor="middle">
              {en ? 'Graphite' : '负极石墨'}
            </text>
            <rect x="255" y="102" width={crustW} height="430" rx="10" fill="#78716C" stroke="#F59E0B" strokeWidth="3.5" />
            <text x={255 + crustW / 2} y="78" fill="#FCD34D" fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? 'Thickening SEI' : '增厚的 SEI 膜'}
            </text>
            {[185, 260, 335, 410, 485].map((ty, idx) => (
              <g key={idx}>
                <circle cx={255 + crustW * 0.52} cy={ty} r="17" fill="#94A3B8" stroke={RED_WARN} strokeWidth="3" />
                <text x={255 + crustW * 0.52} y={ty + 6} fill="#0F172A" fontSize="14" fontWeight="900" textAnchor="middle">Li+</text>
              </g>
            ))}
            {[220, 365, 480].map((iy, idx) => {
              const p = (u * 1.5 + idx * 0.33) % 1;
              return <circle key={idx} cx={380 + p * 355} cy={iy} r="18" fill={CYAN} />;
            })}

            <rect x="425" y="118" width="345" height="106" rx="16" fill="#18130E" stroke="#64748B" strokeWidth="2.5" />
            <text x="597" y="160" fill="#F8FAFC" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? `Active Li SOH: ${Math.round(100 - 24 * smoothstep(0.05, 0.85, u))}%` : `可用容量健康度: ${Math.round(100 - 24 * smoothstep(0.05, 0.85, u))}%`}
            </text>
            <rect x="455" y="182" width="285" height="24" rx="12" fill="#334155" />
            <rect x="455" y="182" width={285 * (1 - 0.24 * smoothstep(0.05, 0.85, u))} height="24" rx="12" fill={GOLD} />

            <rect x="52" y="575" width="716" height="72" rx="18" fill="#221910" stroke={GOLD} strokeWidth="2.4" />
            <text x="410" y="621" fill="#FDE68A" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Permanent Capacity Loss as SEI Consumes Active Lithium' : '循环日久 SEI 膜持续增厚，永久消耗活性锂导致容量下降'}
            </text>
          </svg>
        </div>

        {/* Right: Cold Weather (P1-15 Fixed — zero overflow, cautions against cold charging!) */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${CYAN}`, borderRadius: 26, padding: '20px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`,
        }}>
          <div style={{ color: '#BAE6FD', fontSize: 28, fontWeight: 900, marginBottom: 6 }}>
            {en ? 'Winter Drop: Thick Cold Electrolyte & Higher Resistance' : '冬天掉电快：电解液变稠、反应变慢、内阻升高'}
          </div>
          <svg width="820" height="675" viewBox="0 0 820 675">
            <rect x="65" y="96" width="690" height="440" rx="22" fill="#0B2239" stroke={CYAN} strokeWidth="3.5" />
            {[170, 265, 360, 455].map((wy, idx) => (
              <path key={idx} d={`M 88 ${wy} Q 255 ${wy - 20} 420 ${wy} T 730 ${wy}`} fill="none" stroke="rgba(125,211,252,0.30)" strokeWidth="14" strokeLinecap="round" />
            ))}
            <rect x="545" y="118" width="185" height="62" rx="31" fill="#082F49" stroke={CYAN} strokeWidth="3" />
            <text x="637" y="159" fill="#7DD3FC" fontSize="30" fontWeight="900" textAnchor="middle">-20 °C</text>

            {[0, 1, 2, 3, 4, 5].map((i) => {
              const slowP = (u * 0.34 + i * 0.16) % 1;
              const ix = 128 + slowP * 470;
              const iy = 195 + (i % 3) * 110;
              return (
                <g key={i}>
                  <circle cx={ix} cy={iy} r="23" fill="#38BDF8" opacity="0.90" />
                  <text x={ix} y={iy + 7} fill="#04131F" fontSize="18" fontWeight="900" textAnchor="middle">Li+</text>
                  <text x={ix + 38} y={iy + 8} fill="#BAE6FD" fontSize="22" fontWeight="900">
                    {en ? 'Slow' : '阻力大'}
                  </text>
                </g>
              );
            })}

            {/* P1-15 Fixed: Cleanly fits inside 720px green box — NO overflow, warns about cold charging plating! */}
            <rect x="42" y="575" width="736" height="72" rx="18" fill="#0A251D" stroke={EMERALD} strokeWidth="2.8" />
            <text x="410" y="621" fill="#A7F3D0" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Mostly Recovers When Warm (Avoid Cold Charging: Plating!)' : '回暖后大部分可恢复（低温别硬充，会析锂）'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 10 (P1-16, P1-17, P1-18, P1-19 + BMS Note): ZERO fake percentage bars! Real Engineering Spec Matrix!
// ============================================================================
const ChemistryMatrixBoard = ({ frame, lang }) => {
  const en = lang === 'en';
  const items = en ? [
    {
      name: 'Alkaline Zn-Mn (Primary)',
      badge: 'Non-Rechargeable',
      col: '#94A3B8',
      rows: [
        ['Cell Voltage', '1.5 V'],
        ['Cell Energy', '~100–150 Wh/kg'],
        ['Cycle Life', 'Single-use'],
        ['Best For', 'Low cost, long shelf life; remotes & toys'],
      ],
    },
    {
      name: 'Lithium Iron Phosphate (LFP)',
      badge: 'Stable · Long Life',
      col: EMERALD,
      rows: [
        ['Cell Voltage', '3.2 V'],
        ['Cell Energy', '~140–190 Wh/kg'],
        ['Cycle Life', '~3,000–6,000 cycles'],
        ['Best For', 'Olivine stability, high onset temp; EVs & grid'],
      ],
    },
    {
      name: 'Ternary Lithium (NCM / NCA)',
      badge: 'High Energy Density',
      col: GOLD,
      rows: [
        ['Cell Voltage', '3.6–3.7 V'],
        ['Cell Energy', '~200–300 Wh/kg'],
        ['Cycle Life', '~1,000–2,000 cycles'],
        ['Best For', 'Long-range EVs, drones & phones (often LCO)'],
      ],
    },
    {
      name: 'All-Solid-State Lithium',
      badge: 'R&D / Pilot Stage',
      col: CYAN,
      rows: [
        ['Cell Voltage', 'Depends on electrodes'],
        ['Target Energy', '400+ Wh/kg goal'],
        ['Maturity', 'R&D / pilot production'],
        ['Outlook', 'Solid electrolyte replaces liquid; safer & denser'],
      ],
    },
  ] : [
    {
      name: '碱性锌锰（一次电池）',
      badge: '不可充电 · 便宜耐放',
      col: '#94A3B8',
      rows: [
        ['单体电压', '1.5 V'],
        ['电芯能量密度', '约 100～150 Wh/kg'],
        ['循环寿命', '不可充电'],
        ['特点与用途', '便宜、存放久；遥控器、玩具'],
      ],
    },
    {
      name: '磷酸铁锂（LFP）',
      badge: '稳定 · 长寿命',
      col: EMERALD,
      rows: [
        ['单体电压', '3.2 V'],
        ['电芯能量密度', '约 140～190 Wh/kg'],
        ['循环寿命', '约 3000～6000 次'],
        ['特点与用途', '橄榄石结构稳定、热失控温度高；电动车、储能'],
      ],
    },
    {
      name: '三元锂（NCM / NCA）',
      badge: '高能量密度',
      col: GOLD,
      rows: [
        ['单体电压', '3.6～3.7 V'],
        ['电芯能量密度', '约 200～300 Wh/kg'],
        ['循环寿命', '约 1000～2000 次'],
        ['特点与用途', '长续航电车、无人机、手机（手机多为钴酸锂）'],
      ],
    },
    {
      name: '全固态锂电池',
      badge: '研发 / 试产中',
      col: CYAN,
      rows: [
        ['单体电压', '取决于正负极材料'],
        ['目标能量密度', '目标 400 Wh/kg 以上'],
        ['当前阶段', '研发 / 试产中'],
        ['技术路线', '固态电解质替代可燃电解液，有望更安全更高能'],
      ],
    },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 36, paddingBottom: 94 }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, width: 1790 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
          {items.map((it, idx) => {
            const p = snappyPop(frame, 10 + idx * 14, 11);
            return (
              <div key={idx} style={{
                background: CARD_BG, border: `2.8px solid ${it.col}`, borderRadius: 24, padding: '20px 26px',
                opacity: p.alpha, transform: `scale(${p.scale})`, display: 'flex', flexDirection: 'column', gap: 10,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1.5px solid rgba(255,255,255,0.12)', paddingBottom: 10 }}>
                  <span style={{ color: '#FFF', fontSize: 31, fontWeight: 900 }}>{it.name}</span>
                  <span style={{
                    background: 'rgba(255,255,255,0.08)', border: `2px solid ${it.col}`,
                    color: it.col, padding: '4px 16px', borderRadius: 999, fontSize: 22, fontWeight: 900,
                  }}>
                    {it.badge}
                  </span>
                </div>
                {it.rows.map(([k, v], rIdx) => (
                  <div key={rIdx} style={{ display: 'flex', alignItems: 'baseline', gap: 14 }}>
                    <span style={{ color: GOLD_BRIGHT, fontSize: 24, fontWeight: 900, minWidth: en ? 168 : 158 }}>{k}</span>
                    <span style={{ color: '#F1F5F9', fontSize: 25, fontWeight: 800, lineHeight: 1.25 }}>{v}</span>
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        {/* Revision Spec Section 3 BMS note */}
        <div style={{
          background: 'rgba(20, 26, 36, 0.95)', border: `2.2px solid ${CYAN}`, borderRadius: 16,
          padding: '12px 28px', textAlign: 'center',
        }}>
          <span style={{ color: '#BAE6FD', fontSize: 26, fontWeight: 900 }}>
            {en
              ? 'Note: Battery packs also rely on a BMS (Battery Management System) to monitor voltage & temperature and prevent overcharge, over-discharge, or overheating.'
              : '提示：电池包还需要管理系统（BMS）监控电压和温度，防止过充、过放和过热。'}
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 12 (Section 4 Verbatim + Constitution >=32px readability + ZERO external watermark!)
// ============================================================================
const SummaryTableBoard = ({ frame, lang }) => {
  const en = lang === 'en';
  const rows = en ? [
    ['1. Voltage Source', 'Chemical energy difference: Li higher in anode, lower in cathode (~3.7 V)'],
    ['2. Two Separate Paths', 'Electrons flow through outer wire · Lithium ions move across inner electrolyte'],
    ['3. Electrolyte & Separator', 'Electrolyte blocks e-; separator parts poles · Dendrite short -> thermal runaway'],
    ['4. Open vs Closed Loop', 'Surface charge halts open cell · Load closes loop for steady power (slow self-discharge)'],
    ['5. Rocking-Chair Cycle', 'Ions glide to cathode to discharge · Charger pumps ions & e- back to graphite'],
    ['6. Series & Parallel', 'Series adds voltage, parallel adds capacity · Hundreds in series reach 400–800 V'],
    ['7. Aging & Winter Cold', 'SEI growth consumes Li (key cause) · Cold raises resistance (mostly recovers; avoid cold charge)'],
  ] : [
    ['① 电压来自化学能量差', '负极里锂的能量高、正极低（锂电约 3.7 V）'],
    ['② 放电兵分两路', '电子走外部导线 · 离子游内部电解液'],
    ['③ 电解液不导电子，隔膜隔开两极', '锂枝晶刺穿隔膜 → 内短路，严重时热失控'],
    ['④ 开路时界面电荷挡住反应', '接通负载才持续放电，平时只会极慢自放电'],
    ['⑤ 摇椅式可逆充放电', '顺势滑落正极放电 · 外部水泵反推充电'],
    ['⑥ 串联加电压、并联加容量', '上百节串联到 400～800 V，再并联扩容'],
    ['⑦ SEI 增厚消耗活性锂（主因之一）', '低温内阻升高，回暖大部分恢复，低温别硬充'],
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 94 }}>
      <div style={{
        width: 1790, background: CARD_BG, border: `2.8px solid ${GOLD}`,
        borderRadius: 26, padding: '20px 30px', display: 'flex', flexDirection: 'column', gap: 10,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 10, borderBottom: '2px solid rgba(245,184,87,0.40)' }}>
          <span style={{ color: GOLD_BRIGHT, fontSize: 36, fontWeight: 900 }}>
            {en ? 'How Batteries Supply Power · 7-Point Cheat-Sheet' : '七条要点速查表'}
          </span>
          <span style={{ color: EMERALD, fontSize: 28, fontWeight: 900 }}>
            {en ? 'Save a Screenshot' : '建议截图收藏'}
          </span>
        </div>
        {rows.map((r, idx) => {
          const p = snappyPop(frame, 12 + idx * 12, 11);
          return (
            <div key={idx} style={{
              display: 'grid', gridTemplateColumns: en ? '410px 1fr' : '560px 1fr',
              alignItems: 'center', gap: 22, padding: '12px 22px', borderRadius: 14,
              background: idx % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(245,184,87,0.075)',
              borderLeft: `5px solid ${idx % 2 === 0 ? CYAN : GOLD}`,
              opacity: p.alpha, transform: `scale(${p.scale})`,
            }}>
              <span style={{ color: GOLD_BRIGHT, fontSize: en ? 28 : 32, fontWeight: 900 }}>{r[0]}</span>
              <span style={{ color: '#F8F5EE', fontSize: en ? 26 : 32, fontWeight: 800 }}>{r[1]}</span>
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
  const goldFrame = lang === 'en' ? (shot.gold_frame_local_en || Math.round(durationInFrames * 0.45)) : (shot.gold_frame_local_cn || Math.round(durationInFrames * 0.45));
  const goldAlpha = smoothstep(goldFrame - 4, goldFrame + 7, frame);

  const chTitle = lang === 'en' ? shot.chapter_title_en : shot.chapter_title_cn;
  const subW = lang === 'en' ? shot.sub_white_en : shot.sub_white_cn;
  const subG = lang === 'en' ? shot.sub_gold_en : shot.sub_gold_cn;

  return (
    <AbsoluteFill style={{ backgroundColor: '#0B0907', fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif' }}>
      <StarDustBackground frame={frame} />
      {shot.mode === '2d_voltage_water_tower' && <VoltageWaterTowerBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_dual_highway' && <OrthoDualHighwayBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_separator_gate' && <OrthoSeparatorGateBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_intercalation' && <OrthoIntercalationBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_series_parallel' && <OrthoSeriesParallelBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_aging_cold' && <OrthoAgingColdBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_chemistry_matrix' && <ChemistryMatrixBoard frame={frame} lang={lang} />}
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
    defaultProps={{ shot: { id: 'shot02', mode: '2d_voltage_water_tower', chapter: 1 }, lang: 'cn' }}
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

console.log('⚛️ [Remotion EP09 V2 Bilingual] Bundling Constitution (3) 2D Engineering Boards (crf=10, concurrency=8)...');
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
console.log('✅ [Remotion EP09 V2] All 16 Bilingual High-Clarity 2D Engineering Plates Ready!');
'''


def _smoothstep_py(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def draw_ep09_chapter_hud(ctx, ch_idx: int, title_txt: str, lang: str = "cn", alpha: float = 1.0):
    import cairo, math as _m
    ctx.save()
    right_x, top_y = 1876.0, 54.0
    layer_txt = ("Prologue" if ch_idx == 0 else f"Ch. {ch_idx}") if lang == "en" else ("序章" if ch_idx == 0 else f"第 {ch_idx} 章")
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
        ctx.arc(dx, top_y - 9.5, r_dot, 0, 2 * _m.pi)
        if idx == ch_idx: ctx.set_source_rgba(1.00, 0.89, 0.60, 0.98 * alpha)
        elif idx < ch_idx: ctx.set_source_rgba(0.96, 0.72, 0.34, 0.95 * alpha)
        else: ctx.set_source_rgba(0.96, 0.72, 0.34, 0.32 * alpha)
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
    """
    Constitution (3) Native PyCairo ARGB 60fps 3D Overlay Engine:
    - Uses `v3_visual_kit` `draw_bare_leader_label` (40px borderless!), `draw_pill_badge` (<=1 gold pill),
      `draw_chapter_hud` (borderless 30px/27px!), and `draw_punchline_subtitle` (borderless Bold Serif!).
    - Every animation locked to exact integer frames from `ep09_cues.py` (`snappy_pop` 11-frame snap!).
    """
    import cairo
    rec, lang, shot_tracks, out_mov = task
    sid = rec["id"]
    nf = int(rec["frames"])
    t0 = time.time()

    cues = get_ep09_shot_cues(rec, lang=lang)
    callouts = cues["callouts"]
    gold_pill = cues["gold_pill"]

    ch_idx = int(rec["chapter"])
    ch_title = rec["chapter_title_en"] if lang == "en" else rec["chapter_title_cn"]
    sub_w = rec["sub_white_en"] if lang == "en" else rec["sub_white_cn"]
    sub_g = rec["sub_gold_en"] if lang == "en" else rec["sub_gold_cn"]
    gold_f = int(rec.get("gold_frame_local_en" if lang == "en" else "gold_frame_local_cn", int(nf * 0.45)))

    env = os.environ.copy()
    env["PATH"] = f"/content/manim_env/bin:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    tmp_mov = f"/tmp/_ep09_v2_qtrle_{lang}_{sid}.mov"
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
            # 1. Bilingual Borderless Top-Right Chapter HUD
            draw_ep09_chapter_hud(ctx, ch_idx, ch_title, lang=lang, alpha=master_vis)

            # 2. Bare Leader Labels (10-frame zero-latency snap synced to ep09_cues!)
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

            # 3. Single Golden Conclusion Capsule (<=1 per screen, 11-frame snappy_pop at gold_f - 4!)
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

            # 4. Borderless Bold Serif Punchline Subtitle (white -> gold cross-fade at Whisper gold_f - 4)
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
    mjs_p = os.path.join(REMOTION_APP, "render_ep09.mjs")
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
        raise RuntimeError("Remotion EP09 V2 2D render failed")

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

    print(f"🎉 EP09 V2 双语 16 组高清工程图板 + 8 组 11帧秒弹 ARGB 叠层全部就绪 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
