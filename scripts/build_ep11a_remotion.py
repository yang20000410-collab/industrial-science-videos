#!/usr/bin/env python3
"""
EP11-A V2《车床、铣床、刨床有什么区别》12 镜重制版 — 新版宪法 (3) 移动端大字号 + 11帧秒弹双语引擎
严格落实修改单全部 P0-1~6 / P1-1~8 / P2-1~8 与新版宪法 (3) 第五章：
  - 8 镜 2D 正交工程图板由 Remotion 4.x 以 crf=10 近无损输出（为终混 4K60 BT.709 CAS 保留刀锋边缘）
  - 4 镜 3D ARGB qtrle 叠层由 `v3_visual_kit.py` + `ep11a_cues.py` 音画同源整数帧直接绘制：
      * 无框裸字引线 (40px) + 11帧预成型秒弹 (`snappy_pop`) + 同屏唯一金框胶囊 (`gold_frame_local - 4`)
      * 无框右上角双语章节 HUD (`序章/第 X 章` vs `Prologue/Ch. X`, 30px/27px, 7 圆点) + 无框思源粗宋底部主讲大字幕
  - shot02 车床进给箭头改为水平轴向；shot03 四工序依次动画 + 高精轴承位精磨提示；
  - shot05 顺/逆铣双方向箭头与楔形切屑厚薄示意（中性框呈现逆铣适用场景）；
  - shot07 摆动导杆急回机构真实动画；shot08 SVG clipPath 严格裁剪端铣圆弧；
  - shot09 文字全置圆环上方空白 + 右卡补充大批量拉床拉刀动画；
  - shot10 删除全部编造百分比条，改为典型应用 + 顺序聚焦 + 五轴叶轮摆动小动画；shot12 七维速查表！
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
from ep11a_cues import get_ep11a_shot_cues

REMOTION_APP = "/content/_ep11a_v2_remotion_app"
NODE_BIN = "/content/remotion_env/node/bin"

SHOT_SCENE_JSX = r'''import React, { useMemo } from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';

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

// Constitution (3) T5: Borderless floating top-right bilingual chapter HUD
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

// Constitution (3) T0: Borderless Bold Serif single-line punchline subtitle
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
// Shot 02 (P2-1 & P2-7 FIXED): Horizontal axial lathe arrow + crisp shaper/planer roles
// ============================================================================
const ThreeMachinesOverviewBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const cards = en ? [
    {
      title: '1. Lathe (Turning)',
      tag: 'Part Spins · Tool Feeds Straight',
      col: GOLD,
      desc: 'Chuck spins round stock fast while a carbide tool feeds along the axis—ideal for shafts, bushings & threads.',
      kind: 'lathe',
    },
    {
      title: '2. Milling Machine',
      tag: 'Cutter Spins · Part Translates',
      col: CYAN,
      desc: 'Block clamps on a multi-axis table while a spinning multi-flute cutter carves flats, pockets & 3D contours.',
      kind: 'mill',
    },
    {
      title: '3. Planer & Shaper',
      tag: 'Linear Reciprocating Stroke',
      col: EMERALD,
      desc: 'Neither spins—tool or table strokes straight back and forth for flats, slots, dovetails & long guideways.',
      kind: 'planer',
    },
  ] : [
    {
      title: '① 车床（车削）',
      tag: '工件旋转 · 车刀直线走刀',
      col: GOLD,
      desc: '卡盘带动圆棒高速旋转，单刃车刀沿轴向或径向稳稳走刀，最擅长阶梯轴、轴套与内外螺纹。',
      kind: 'lathe',
    },
    {
      title: '② 铣床（铣削）',
      tag: '铣刀旋转 · 工件多轴平移',
      col: CYAN,
      desc: '方坯夹紧在工作台上沿多轴平移，多刃立铣刀高速旋转切削，平面、型腔与曲面都很拿手。',
      kind: 'mill',
    },
    {
      title: '③ 刨床（刨削）',
      tag: '直线往复 · 间歇横向进给',
      col: EMERALD,
      desc: '刀和工件都不转，靠滑枕或工作台直线往复切削、回程抬刀，适合平面、直槽、燕尾槽及长导轨。',
      kind: 'planer',
    },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 36, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 28, width: 1800, height: 775 }}>
        {cards.map((c, idx) => {
          const p = snappyPop(frame, 4 + idx * 14, 11);
          const toolSlideX = 360 - ((u * 2.1) % 1) * 165;
          return (
            <div key={idx} style={{
              flex: 1, background: CARD_BG, border: `2.8px solid ${c.col}`, borderRadius: 26, padding: '22px 24px',
              opacity: p.alpha, transform: `scale(${p.scale})`, display: 'flex', flexDirection: 'column', gap: 12,
            }}>
              <div style={{ color: '#FFF', fontSize: 32, fontWeight: 900 }}>{c.title}</div>
              <div style={{
                alignSelf: 'flex-start', background: 'rgba(255,255,255,0.07)', border: `2px solid ${c.col}`,
                color: c.col, padding: '6px 18px', borderRadius: 999, fontSize: 22, fontWeight: 900,
              }}>
                {c.tag}
              </div>
              <svg width="530" height="395" viewBox="0 0 530 395">
                {c.kind === 'lathe' && (
                  <g>
                    <text x="265" y="42" fill={GOLD_BRIGHT} fontSize="26" fontWeight="900" textAnchor="middle">
                      {en ? '↻ Workpiece Spins (Primary)' : '↻ 工件高速旋转（主运动）'}
                    </text>
                    <rect x="40" y="88" width="84" height="150" rx="10" fill="#334155" stroke={GOLD} strokeWidth="3.5" />
                    <rect x="124" y="128" width="295" height="70" rx="6" fill="#CBD5E1" />
                    {/* Rotation indicator around axis */}
                    <g transform={`translate(260, 163) rotate(${frame * 8})`}>
                      <circle cx="0" cy="0" r="26" fill="none" stroke={GOLD_BRIGHT} strokeWidth="4.5" strokeDasharray="18 12" />
                    </g>
                    {/* Turning tool feeding HORIZONTALLY along shaft axis (P2-1 FIXED!) */}
                    <g transform={`translate(${toolSlideX}, 202)`}>
                      <polygon points="0,-6 20,16 -14,16" fill={GOLD_BRIGHT} />
                      <rect x="-12" y="16" width="28" height="68" rx="4" fill="#B45309" stroke={GOLD} strokeWidth="2.5" />
                    </g>
                    {/* Horizontal axial feed arrow cleanly below tool */}
                    <line x1="395" y1="322" x2="185" y2="322" stroke={GOLD_BRIGHT} strokeWidth="6" strokeLinecap="round" />
                    <polygon points="170,322 198,308 198,336" fill={GOLD_BRIGHT} />
                    <text x="285" y="366" fill={GOLD_BRIGHT} fontSize="25" fontWeight="900" textAnchor="middle">
                      {en ? '← Axial Linear Feed (f)' : '← 沿轴线水平走刀（进给）'}
                    </text>
                  </g>
                )}
                {c.kind === 'mill' && (
                  <g>
                    <text x="265" y="42" fill={CYAN} fontSize="26" fontWeight="900" textAnchor="middle">
                      {en ? '↻ Multi-Flute Cutter Spins' : '↻ 铣刀高速旋转（主运动）'}
                    </text>
                    <g transform={`translate(265, 134) rotate(${frame * 10})`}>
                      <circle cx="0" cy="0" r="48" fill="#1E293B" stroke={CYAN} strokeWidth="4.5" />
                      {[0, 90, 180, 270].map((dg) => (
                        <rect key={dg} x="-9" y="-60" width="18" height="20" rx="3" fill={GOLD_BRIGHT} transform={`rotate(${dg})`} />
                      ))}
                    </g>
                    <g transform={`translate(${115 + Math.sin(u * Math.PI * 4) * 52}, 206)`}>
                      <rect x="0" y="0" width="300" height="82" rx="10" fill="#64748B" stroke={CYAN} strokeWidth="3.5" />
                      <rect x="75" y="0" width="150" height="32" fill="#0F172A" />
                    </g>
                    <line x1="165" y1="326" x2="365" y2="326" stroke={CYAN} strokeWidth="5.5" strokeLinecap="round" />
                    <polygon points="150,326 176,313 176,339" fill={CYAN} />
                    <polygon points="380,326 354,313 354,339" fill={CYAN} />
                    <text x="265" y="368" fill="#BAE6FD" fontSize="25" fontWeight="900" textAnchor="middle">
                      {en ? '↔ Worktable Translates X/Y/Z' : '↔ 工作台夹紧方坯平移进给'}
                    </text>
                  </g>
                )}
                {c.kind === 'planer' && (
                  <g>
                    <text x="265" y="42" fill={EMERALD} fontSize="26" fontWeight="900" textAnchor="middle">
                      {en ? '⇄ Linear Reciprocating Stroke' : '⇄ 滑枕带动刨刀直线往复'}
                    </text>
                    <rect x="75" y="220" width="380" height="72" rx="10" fill="#475569" stroke={EMERALD} strokeWidth="3.5" />
                    <g transform={`translate(${145 + (0.5 + 0.5 * Math.sin(u * Math.PI * 6)) * 225}, ${Math.cos(u * Math.PI * 6) < 0 ? 96 : 114})`}>
                      <rect x="-120" y="0" width="175" height="44" rx="8" fill="#065F46" stroke={EMERALD} strokeWidth="3.5" />
                      <polygon points="36,44 56,44 45,104 30,104" fill={GOLD_BRIGHT} />
                    </g>
                    <line x1="155" y1="326" x2="375" y2="326" stroke={EMERALD} strokeWidth="5.5" strokeLinecap="round" />
                    <polygon points="140,326 166,313 166,339" fill={EMERALD} />
                    <polygon points="390,326 364,313 364,339" fill={EMERALD} />
                    <text x="265" y="368" fill="#A7F3D0" fontSize="25" fontWeight="900" textAnchor="middle">
                      {en ? 'Cut Forward · Lift Return · Step' : '去程切削 · 回程抬刀 · 间歇横移'}
                    </text>
                  </g>
                )}
              </svg>
              <div style={{ color: '#E2E8F0', fontSize: 25, lineHeight: 1.42, fontWeight: 700 }}>{c.desc}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 03 (P0-1 & Sec 3 Note FIXED): 4 sequential tools + "一次装夹·各表面同轴 ✓" + grinder finish note!
// ============================================================================
const OrthoLatheKinematicsBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const activeStep = Math.min(3, Math.floor(u * 4.0));
  const pLocal = (u * 4.0) - activeStep;
  const odToolX = activeStep === 0 ? (920 - pLocal * 280) : (activeStep === 3 ? (1190 - pLocal * 230) : 780);
  const grooveY = activeStep === 1 ? (196 + Math.sin(pLocal * Math.PI) * 32) : 170;
  const boreX = activeStep === 2 ? (1230 - Math.sin(pLocal * Math.PI) * 180) : 1245;

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ width: 1790, height: 785, background: CARD_BG, border: `2.8px solid ${GOLD}`, borderRadius: 28, padding: '20px 30px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ color: GOLD_BRIGHT, fontSize: 32, fontWeight: 900 }}>
            {en ? 'Why Shafts Start on a Lathe: One Fixed Spindle Axis' : '车床同轴秘密：工件始终绕同一根主轴线旋转，一次装夹完成多道工序'}
          </span>
          <span style={{ background: 'rgba(31,209,138,0.20)', border: `2.2px solid ${EMERALD}`, color: EMERALD, padding: '6px 20px', borderRadius: 999, fontSize: 25, fontWeight: 900, whiteSpace: 'nowrap' }}>
            {en ? 'One Setup · Coaxial Surfaces ✓' : '一次装夹 · 各表面同轴 ✓'}
          </span>
        </div>
        <svg width="1720" height="675" viewBox="0 0 1720 675">
          {/* 3-Jaw Chuck */}
          <rect x="65" y="128" width="185" height="314" rx="14" fill="#1E293B" stroke={GOLD} strokeWidth="3.5" />
          <rect x="250" y="148" width="52" height="72" rx="6" fill="#64748B" />
          <rect x="250" y="350" width="52" height="72" rx="6" fill="#64748B" />
          <text x="157" y="295" fill={GOLD_BRIGHT} fontSize="28" fontWeight="900" textAnchor="middle">
            {en ? '3-Jaw Chuck' : '三爪卡盘'}
          </text>

          {/* Stepped Shaft + Groove + Thread + Internal Bore */}
          <rect x="302" y="184" width="295" height="202" fill="#94A3B8" stroke="#F8FAFC" strokeWidth="2.8" />
          <rect x="597" y="210" width="320" height="150" fill="#CBD5E1" stroke="#F8FAFC" strokeWidth="2.8" />
          {/* Groove */}
          <rect x="742" y="210" width="36" height="26" fill="#0E0B08" />
          <rect x="742" y="334" width="36" height="26" fill="#0E0B08" />
          {/* Threaded end + inner bore */}
          <rect x="917" y="226" width="295" height="118" fill="#E2E8F0" stroke={GOLD} strokeWidth="2.8" />
          {Array.from({ length: 13 }).map((_, k) => (
            <line key={k} x1={932 + k * 21} y1="226" x2={940 + k * 21} y2="344" stroke="#64748B" strokeWidth="2.6" />
          ))}
          <rect x="975" y="255" width="237" height="60" fill="#1E293B" stroke={CYAN} strokeWidth="2.8" strokeDasharray="10 6" />

          {/* Unique Spindle Centerline C/L */}
          <line x1="35" y1="285" x2="1655" y2="285" stroke="#FF5E5E" strokeWidth="3.5" strokeDasharray="34 10 6 10" />
          <text x="1480" y="264" fill="#FCA5A5" fontSize="25" fontWeight="900" textAnchor="middle">
            {en ? 'Single Spindle Axis (C/L)' : '唯一主轴中心线 (C/L)'}
          </text>

          {/* Top Grooving / Facing Tool (activates on step 2!) */}
          <g transform={`translate(760, ${grooveY})`} opacity={activeStep === 1 ? 1.0 : 0.45}>
            <rect x="-12" y="-92" width="24" height="72" rx="4" fill="#0D9488" stroke={EMERALD} strokeWidth="2.5" />
            <polygon points="-10,-20 10,-20 0,8" fill={EMERALD} />
            <text x="0" y="-104" fill="#A7F3D0" fontSize="24" fontWeight="900" textAnchor="middle">
              {en ? 'Facing / Grooving Tool' : '端面 / 切槽刀'}
            </text>
          </g>

          {/* Bottom OD Turning / Threading Tool (activates on steps 1 & 4!) */}
          <g transform={`translate(${odToolX}, 368)`} opacity={(activeStep === 0 || activeStep === 3) ? 1.0 : 0.45}>
            <polygon points="0,-6 22,22 -16,22" fill={GOLD_BRIGHT} />
            <rect x="-14" y="22" width="32" height="72" rx="6" fill="#B45309" stroke={GOLD} strokeWidth="2.8" />
            <text x="4" y="124" fill={GOLD_BRIGHT} fontSize="25" fontWeight="900" textAnchor="middle">
              {activeStep === 3
                ? (en ? '← Thread Cutting' : '← 丝杠同步车螺纹')
                : (en ? '← Outer Turning (OD)' : '← 外圆车刀走刀')}
            </text>
          </g>

          {/* Right Internal Boring Bar (activates on step 3!) */}
          <g transform={`translate(${boreX}, 285)`} opacity={activeStep === 2 ? 1.0 : 0.50}>
            <rect x="0" y="-12" width="250" height="24" rx="6" fill={CYAN} />
            <polygon points="0,-12 -18,-28 0,-28" fill={GOLD_BRIGHT} />
            <text x="145" y="48" fill="#7DD3FC" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? '← Internal Boring Bar' : '← 内孔镗刀杆'}
            </text>
          </g>

          {/* 4 Sequential Operation Badges */}
          {[
            en ? '1. Outer Turning' : '① 车外圆',
            en ? '2. Facing & Grooving' : '② 车端面 / 切槽',
            en ? '3. Internal Boring' : '③ 镗同心内孔',
            en ? '4. Thread Cutting' : '④ 车内外螺纹',
          ].map((lbl, idx) => {
            const isAct = idx === activeStep;
            return (
              <g key={idx} transform={`translate(${70 + idx * 405}, 528)`}>
                <rect
                  x="0" y="0" width="375" height="58" rx="16"
                  fill={isAct ? 'rgba(245,184,87,0.22)' : '#141E2B'}
                  stroke={isAct ? GOLD_BRIGHT : (idx % 2 === 0 ? GOLD : CYAN)}
                  strokeWidth={isAct ? 3.5 : 2.2}
                />
                <text x="187" y="39" fill={isAct ? GOLD_BRIGHT : '#F8FAFC'} fontSize="26" fontWeight="900" textAnchor="middle">
                  {lbl}
                </text>
              </g>
            );
          })}

          {/* P0-1 Required Grinder Follow-up Callout */}
          <rect x="255" y="608" width="1210" height="52" rx="26" fill="rgba(16, 32, 46, 0.95)" stroke={CYAN} strokeWidth="2.4" />
          <text x="860" y="643" fill="#BAE6FD" fontSize="26" fontWeight="900" textAnchor="middle">
            {en
              ? 'Note: Tight-tolerance bearing journals are finish-ground on a cylindrical grinder after turning'
              : '工艺衔接提示：车削保证各表面同轴；精度要求更高的轴承位，后续再交给磨床精磨'}
          </text>
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 05 (P0-2, P1-4, P1-7, P2-2 FIXED): Rotation + Feed Arrows + Wedge Chips + Neutral Up-Milling!
// ============================================================================
const OrthoMillingPhysicsBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 32, width: 1790, height: 780 }}>
        {/* Left Card: Multi-Flute Air-Cooling (P1-7 FIXED: zero "5x" exaggeration!) */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${CYAN}`, borderRadius: 26, padding: '20px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`,
        }}>
          <div style={{ color: '#BAE6FD', fontSize: 30, fontWeight: 900, marginBottom: 6 }}>
            {en ? 'Multi-Tooth Cutting: Cut, Exit & Cool in Air' : '多齿轮流切削：每齿切一小片，转出即排屑降温'}
          </div>
          <svg width="820" height="675" viewBox="0 0 820 675">
            <rect x="85" y="348" width="650" height="165" rx="14" fill="#475569" stroke="#CBD5E1" strokeWidth="3.2" />
            <rect x="250" y="348" width="320" height="66" fill="#0E0B08" />

            <path d="M 248 286 A 162 162 0 0 1 572 286" fill="none" stroke={CYAN} strokeWidth="9" strokeDasharray="18 12" />
            <text x="410" y="78" fill={CYAN} fontSize="28" fontWeight="900" textAnchor="middle">
              {en ? 'Upper Arc: Chip Ejection & Air Cooling' : '转出工件：排屑散热，降低刀齿温升'}
            </text>

            <g transform={`translate(410, 294) rotate(${frame * 7})`}>
              <circle cx="0" cy="0" r="92" fill="#1E293B" stroke={GOLD} strokeWidth="4.5" />
              {[0, 60, 120, 180, 240, 300].map((dg) => (
                <polygon key={dg} points="-13,-92 15,-92 23,-118 -7,-118" fill={GOLD_BRIGHT} transform={`rotate(${dg})`} />
              ))}
            </g>

            {/* Bottom note (P1-7 FIXED) */}
            <rect x="30" y="555" width="760" height="92" rx="18" fill="#0C222D" stroke={CYAN} strokeWidth="2.4" />
            <text x="410" y="596" fill="#E0F2FE" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? '4–12 Teeth Share the Cutting Load in Turns' : '4～12 颗刀齿轮流切削，每齿只切一小片'}
            </text>
            <text x="410" y="633" fill="#A7F3D0" fontSize="25" fontWeight="800" textAnchor="middle">
              {en ? 'Material Removal Rate Far Exceeds Single-Point Planing' : '金属去除率远高于单刃刨刀'}
            </text>
          </svg>
        </div>

        {/* Right Card (P0-2 + P1-4 + P2-2 FIXED): Neutral Climb vs Conventional with rotation/feed arrows + wedge chips! */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${GOLD}`, borderRadius: 26, padding: '20px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`,
        }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 28, fontWeight: 900, marginBottom: 8 }}>
            {en ? 'CNC Usually Uses Climb · Hard Crusts / Backlash Use Conventional' : '数控机床多用【顺铣】· 硬皮件 / 有间隙机床用【逆铣】'}
          </div>
          <svg width="820" height="675" viewBox="0 0 820 675">
            {/* TOP: Climb Milling (Emerald/Gold) */}
            <rect x="18" y="14" width="784" height="305" rx="20" fill="#0F241D" stroke={EMERALD} strokeWidth="2.8" />
            <text x="44" y="56" fill={EMERALD} fontSize="27" fontWeight="900">
              {en ? 'Climb Milling (Cutter Teeth Move With Feed)' : '顺铣（刀齿切入方向与进给同向）'}
            </text>
            {/* Workpiece + thick-to-thin wedge chip */}
            <rect x="52" y="196" width="320" height="54" rx="8" fill="#475569" stroke="#CBD5E1" strokeWidth="2.5" />
            <rect x="52" y="196" width="142" height="24" fill="#0F241D" />
            {/* Cutter rotating CLOCKWISE (teeth at bottom move LEFT-TO-RIGHT -> wait: top moves right, bottom moves LEFT! So if workpiece feeds LEFT-TO-RIGHT (→), bottom teeth move OPPOSITE = conventional; if cutter rotates CCW, bottom teeth move RIGHT = same as feed → -> CLIMB! Let's make cutter rotate CLOCKWISE and workpiece feed LEFT ←, OR cutter CCW and feed RIGHT →! Let's do standard textbook: Cutter rotates CLOCKWISE ↻, workpiece feeds RIGHT-TO-LEFT ← for CLIMB, LEFT-TO-RIGHT → for CONVENTIONAL — wait even clearer: Cutter rotates CLOCKWISE ↻ (top →, bottom ←). At contact bottom, tooth moves LEFT (←). If workpiece moves LEFT (←), SAME direction = CLIMB! Tooth enters at full uncut height (THICK) on the right side of contact and exits THIN at bottom! Let's draw that with 100% geometric accuracy!) */}
            <g transform="translate(215, 152)">
              <circle cx="0" cy="0" r="52" fill="#1E293B" stroke={GOLD_BRIGHT} strokeWidth="3.5" />
              <g transform={`rotate(${frame * 5})`}>
                {[0, 60, 120, 180, 240, 300].map((a) => (
                  <rect key={a} x="-5" y="-60" width="10" height="14" rx="2" fill={GOLD_BRIGHT} transform={`rotate(${a})`} />
                ))}
              </g>
              {/* Clockwise curved rotation arrow around cutter */}
              <path d="M -38 -48 A 62 62 0 0 1 48 -38" fill="none" stroke={GOLD_BRIGHT} strokeWidth="4.5" />
              <polygon points="56,-28 38,-35 50,-47" fill={GOLD_BRIGHT} />
              <text x="0" y="-66" fill={GOLD_BRIGHT} fontSize="21" fontWeight="900" textAnchor="middle">
                {en ? 'Spin ↻' : '顺时针转 ↻'}
              </text>
            </g>
            {/* Wedge chip (THICK at right entry -> THIN at bottom exit) */}
            <path d="M 255 194 Q 238 214 214 216 Q 232 204 246 184 Z" fill={GOLD_BRIGHT} />
            {/* Workpiece feed arrow LEFT (same as bottom tooth motion!) */}
            <line x1="335" y1="274" x2="115" y2="274" stroke={EMERALD} strokeWidth="5" strokeLinecap="round" />
            <polygon points="100,274 124,262 124,286" fill={EMERALD} />
            <text x="220" y="302" fill="#A7F3D0" fontSize="22" fontWeight="900" textAnchor="middle">
              {en ? '← Workpiece Feed (Same as Tooth)' : '← 工件进给（与底齿同向）'}
            </text>
            {/* Clean 2-line explanation strictly inside right half of box */}
            <text x="415" y="128" fill="#FFF" fontSize="26" fontWeight="900">
              {en ? 'Chip: Thick → Thin' : '切屑由厚到薄，刃口不打滑'}
            </text>
            <text x="415" y="176" fill="#A7F3D0" fontSize="25" fontWeight="800">
              {en ? 'Better surface finish' : '表面质量更好、刀具更耐用'}
            </text>
            <text x="415" y="224" fill={GOLD_BRIGHT} fontSize="23" fontWeight="800">
              {en ? 'Best for CNC ball-screw mills' : '滚珠丝杠间隙小，数控多选顺铣'}
            </text>

            {/* BOTTOM: Conventional Milling (NEUTRAL Cyan/Slate border — NO ✗, NO red box! P0-2 FIXED!) */}
            <rect x="18" y="346" width="784" height="310" rx="20" fill="#121E2B" stroke={CYAN} strokeWidth="2.8" />
            <text x="44" y="388" fill="#BAE6FD" fontSize="27" fontWeight="900">
              {en ? 'Conventional Milling (Teeth Cut Against Feed)' : '逆铣（刀齿逆着进给往上挑）'}
            </text>
            <rect x="52" y="528" width="320" height="54" rx="8" fill="#475569" stroke="#CBD5E1" strokeWidth="2.5" />
            <rect x="230" y="528" width="142" height="24" fill="#121E2B" />
            <g transform="translate(215, 484)">
              <circle cx="0" cy="0" r="52" fill="#1E293B" stroke={CYAN} strokeWidth="3.5" />
              <g transform={`rotate(${frame * 5})`}>
                {[0, 60, 120, 180, 240, 300].map((a) => (
                  <rect key={a} x="-5" y="-60" width="10" height="14" rx="2" fill={CYAN} transform={`rotate(${a})`} />
                ))}
              </g>
              <path d="M -38 -48 A 62 62 0 0 1 48 -38" fill="none" stroke={CYAN} strokeWidth="4.5" />
              <polygon points="56,-28 38,-35 50,-47" fill={CYAN} />
              <text x="0" y="-66" fill={CYAN} fontSize="21" fontWeight="900" textAnchor="middle">
                {en ? 'Spin ↻' : '顺时针转 ↻'}
              </text>
            </g>
            {/* Wedge chip (THIN at bottom entry -> THICK at left exit) */}
            <path d="M 215 548 Q 190 544 176 516 Q 196 530 215 546 Z" fill={CYAN} />
            {/* Workpiece feed arrow RIGHT (opposite to bottom tooth motion!) */}
            <line x1="115" y1="606" x2="335" y2="606" stroke={CYAN} strokeWidth="5" strokeLinecap="round" />
            <polygon points="350,606 326,594 326,618" fill={CYAN} />
            <text x="220" y="636" fill="#BAE6FD" fontSize="22" fontWeight="900" textAnchor="middle">
              {en ? 'Workpiece Feed → (Against Tooth)' : '工件进给 →（与底齿反向）'}
            </text>
            <text x="415" y="460" fill="#FFF" fontSize="26" fontWeight="900">
              {en ? 'Chip: Thin → Thick' : '切屑由薄到厚，先滑擦再切入'}
            </text>
            <text x="415" y="508" fill="#BAE6FD" fontSize="25" fontWeight="800">
              {en ? 'Suits cast / forged hard crusts' : '适合带硬皮的铸锻件粗加工'}
            </text>
            <text x="415" y="556" fill="#CBD5E1" fontSize="23" fontWeight="800">
              {en ? 'Also prevents backlash pull-in' : '也适合丝杠有间隙的传统机床'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 07 (P0-3 & P0-4 FIXED): TRUE Slotted-Link Oscillating Quick-Return (摆动导杆机构)!
// ============================================================================
const OrthoShaperQuickReturnBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const theta = ((u * 2.5) % 1) * Math.PI * 2;
  // Bull gear centered at (285, 290), crank radius R=105; slotted link pivoted at (285, 470)
  const gx = 285, gy = 290, rC = 100;
  const px = 285, py = 468;
  const cx = gx + rC * Math.cos(theta);
  const cy = gy + rC * Math.sin(theta);
  const dx = cx - px, dy = cy - py;
  const ang = Math.atan2(dy, dx);
  const linkLen = 355;
  const topX = px + linkLen * Math.cos(ang);
  const topY = py + linkLen * Math.sin(ang);
  // Ram velocity sign (cos(theta) tells cutting forward vs fast return!)
  const isCut = Math.sin(theta) < 0.30; // ~62% of circle
  const ramX = topX + 380;

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ width: 1790, height: 785, background: CARD_BG, border: `2.8px solid ${GOLD}`, borderRadius: 28, padding: '20px 30px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
          <span style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900 }}>
            {en ? 'Why Planers Faded: ~38% Idle Return · Still Useful on Long Rails' : '刨床为何变少：约 38% 时间在空回程 · 长导轨仍有用武之地'}
          </span>
          <span style={{
            background: isCut ? 'rgba(245,184,87,0.22)' : 'rgba(255,94,94,0.22)',
            border: `2.2px solid ${isCut ? GOLD : RED_WARN}`,
            color: isCut ? GOLD_BRIGHT : '#FCA5A5', padding: '5px 20px', borderRadius: 999, fontSize: 24, fontWeight: 900, whiteSpace: 'nowrap',
          }}>
            {isCut ? (en ? '▶ Cutting Stroke (~62%)' : '▶ 切削去程（约 62%）') : (en ? '◀ Fast Idle Return (~38%)' : '◀ 抬刀空回程（约 38%）')}
          </span>
        </div>

        <svg width="1720" height="675" viewBox="0 0 1720 675">
          {/* Left: TRUE Oscillating Slotted-Link Quick-Return Mechanism (摆动导杆急回机构) */}
          <circle cx={gx} cy={gy} r="130" fill="#152130" stroke={CYAN} strokeWidth="3.8" />
          {/* Crank arm on bull gear */}
          <line x1={gx} y1={gy} x2={cx} y2={cy} stroke={GOLD} strokeWidth="7" strokeLinecap="round" />
          {/* Slotted oscillating guide bar pivoted at (px, py) */}
          <line x1={px} y1={py} x2={topX} y2={topY} stroke="#94A3B8" strokeWidth="22" strokeLinecap="round" />
          <line x1={px} y1={py} x2={topX} y2={topY} stroke="#0F172A" strokeWidth="9" strokeLinecap="round" />
          {/* Sliding crank block inside slot */}
          <circle cx={cx} cy={cy} r="14" fill={GOLD_BRIGHT} stroke="#FFF" strokeWidth="2.5" />
          {/* Bottom fixed pivot */}
          <circle cx={px} cy={py} r="14" fill={CYAN} stroke="#FFF" strokeWidth="3" />
          {/* Connecting rod from slotted-link top to ram */}
          <line x1={topX} y1={topY} x2={ramX - 180} y2="178" stroke={EMERALD} strokeWidth="8" strokeLinecap="round" />
          <circle cx={topX} cy={topY} r="10" fill={EMERALD} />

          <text x={gx} y="514" fill="#7DD3FC" fontSize="25" fontWeight="900" textAnchor="middle">
            {en ? 'Slotted-Link Quick-Return (Bull-Gear Crank)' : '牛头刨摆动导杆急回机构（大齿轮带曲柄）'}
          </text>

          {/* Right: Reciprocating Ram + Workpiece */}
          <rect x="640" y="328" width="960" height="84" rx="12" fill="#475569" stroke={EMERALD} strokeWidth="3.2" />
          <g transform={`translate(${ramX}, ${isCut ? 150 : 132})`}>
            <rect x="-180" y="0" width="320" height="68" rx="12" fill="#065F46" stroke={EMERALD} strokeWidth="3.5" />
            <polygon points="105,68 130,68 118,176 96,176" fill={isCut ? GOLD_BRIGHT : '#94A3B8'} />
          </g>
          <text x="1120" y="454" fill="#E2E8F0" fontSize="25" fontWeight="800" textAnchor="middle">
            {en ? 'Reciprocating Shock Also Caps Cutting Speed' : '往复换向惯性冲击同样限制了切削速度'}
          </text>

          {/* Time Split Bar */}
          <rect x="80" y="536" width="960" height="50" rx="12" fill="#B45309" />
          <text x="560" y="570" fill="#FFF" fontSize="26" fontWeight="900" textAnchor="middle">
            {en ? '62% Forward Cut (Single Blade Working)' : '约 62% 去程切削（单刃推进）'}
          </text>
          <rect x="1052" y="536" width="588" height="50" rx="12" fill="#991B1B" />
          <text x="1346" y="570" fill="#FEE2E2" fontSize="26" fontWeight="900" textAnchor="middle">
            {en ? '38% Idle Return Stroke' : '约 38% 空回程退刀（不切削）'}
          </text>

          {/* Bottom Gantry Planer Takeaway (P0-4 FIXED) */}
          <rect x="80" y="604" width="1560" height="58" rx="18" fill="#0C241C" stroke={EMERALD} strokeWidth="2.4" />
          <text x="860" y="643" fill="#A7F3D0" fontSize="26" fontWeight="900" textAnchor="middle">
            {en
              ? '✓ Gantry Planer: Low Cutting Heat, Less Thermal Warp, High Straightness & Simple Cheap Tools on Multi-Meter Guideways'
              : '✓ 龙门刨：加工数米长导轨时切削热小、不易热变形、直线度好，刀具简单便宜'}
          </text>
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 08 (P0-4, P2-4, P2-5 FIXED): Real SVG <clipPath> + clean scientific descriptions!
// ============================================================================
const OrthoSurfaceMarksBoard = ({ frame, lang }) => {
  const en = lang === 'en';
  const items = en ? [
    {
      title: 'Turned Face (Lathe)',
      sub: 'Fine Vinyl-Record Spiral Grooves',
      col: GOLD,
      note: 'Continuous rotation plus steady cross feed leaves fine spiral lines like a vinyl record.',
      kind: 'turn',
    },
    {
      title: 'Face-Milled Plane (Mill)',
      sub: 'Interlocking Curved Arc Marks',
      col: CYAN,
      note: 'Spinning multi-tooth cutter plus linear table feed sweeps overlapping curved arcs.',
      kind: 'mill',
    },
    {
      title: 'Planed Surface (Planer)',
      sub: 'Straight Parallel Linear Lines',
      col: EMERALD,
      note: 'Toolmarks follow the straight planing stroke cleanly and parallel.',
      kind: 'plane',
    },
  ] : [
    {
      title: '车削表面刀纹（车床）',
      sub: '【螺旋唱片细纹】',
      col: GOLD,
      note: '工件持续旋转配合车刀平稳进给，端面呈细密螺旋纹，像唱片纹路。',
      kind: 'turn',
    },
    {
      title: '端铣表面刀纹（铣床）',
      sub: '【交错圆弧刀纹】',
      col: CYAN,
      note: '旋转刀盘叠加工作台平移，平面留下一圈圈交错的圆弧纹路。',
      kind: 'mill',
    },
    {
      title: '刨削表面刀纹（刨床）',
      sub: '【平行直条纹】',
      col: EMERALD,
      note: '刀痕顺着刨削方向，笔直平行。',
      kind: 'plane',
    },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 36, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 28, width: 1800, height: 775 }}>
        {items.map((it, idx) => {
          const p = snappyPop(frame, 4 + idx * 14, 11);
          return (
            <div key={idx} style={{
              flex: 1, background: CARD_BG, border: `2.8px solid ${it.col}`, borderRadius: 26, padding: '22px 24px',
              opacity: p.alpha, transform: `scale(${p.scale})`, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12,
            }}>
              <div style={{ color: '#FFF', fontSize: 31, fontWeight: 900 }}>{it.title}</div>
              <div style={{ color: it.col, fontSize: 27, fontWeight: 900 }}>{it.sub}</div>
              <svg width="440" height="390" viewBox="0 0 440 390">
                <defs>
                  <clipPath id={`surfaceClip_${idx}`}>
                    <circle cx="220" cy="195" r="160" />
                  </clipPath>
                </defs>
                <circle cx="220" cy="195" r="165" fill="#1E293B" stroke={it.col} strokeWidth="5.5" />
                <g clipPath={`url(#surfaceClip_${idx})`}>
                  {it.kind === 'turn' && [24, 48, 72, 96, 120, 144].map((rr) => (
                    <circle key={rr} cx="220" cy="195" r={rr} fill="none" stroke={GOLD_BRIGHT} strokeWidth="3.0" opacity="0.88" />
                  ))}
                  {it.kind === 'mill' && [-100, -50, 0, 50, 100].map((ox, k) => (
                    <g key={k}>
                      <circle cx={220 + ox} cy="195" r="118" fill="none" stroke={CYAN} strokeWidth="3.2" opacity="0.86" />
                      <circle cx={220 + ox} cy="255" r="118" fill="none" stroke="#BAE6FD" strokeWidth="2.4" opacity="0.62" />
                    </g>
                  ))}
                  {it.kind === 'plane' && Array.from({ length: 13 }).map((_, k) => (
                    <line key={k} x1="50" y1={75 + k * 20} x2="390" y2={75 + k * 20} stroke={EMERALD} strokeWidth="3.6" opacity="0.90" />
                  ))}
                </g>
              </svg>
              <div style={{ color: '#E2E8F0', fontSize: 26, lineHeight: 1.45, fontWeight: 700, textAlign: 'center' }}>{it.note}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 09 (P1-8 & P2-3 FIXED): Zero text over rings + Slotter (small batch) AND Broach (mass prod)!
// ============================================================================
const OrthoInternalKeywayBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const pL = snappyPop(frame, 4, 11);
  const pR = snappyPop(frame, 18, 11);
  const slotStroke = Math.sin(u * Math.PI * 8) * 16;
  const broachShift = ((u * 1.8) % 1) * 170;

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'flex', gap: 32, width: 1790, height: 780 }}>
        {/* Left: End mill leaves corner radii (P2-3 FIXED: top text well above gear outer circle!) */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${RED_WARN}`, borderRadius: 26, padding: '20px 26px',
          opacity: pL.alpha, transform: `scale(${pL.scale})`,
        }}>
          <div style={{ color: RED_WARN, fontSize: 30, fontWeight: 900, marginBottom: 6 }}>
            {en ? 'Round End Mill Inside Bore: Always Leaves Corner Radii' : '立铣刀是圆的：顺孔向下铣，槽角总会留下圆角'}
          </div>
          <svg width="820" height="675" viewBox="0 0 820 675">
            {/* P2-3 FIXED: Warning banner cleanly at y=46, gear top is at y=165 (119px clear gap!) */}
            <rect x="95" y="18" width="630" height="54" rx="27" fill="#321212" stroke={RED_WARN} strokeWidth="2.4" />
            <text x="410" y="54" fill="#FCA5A5" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Uncut Corner Radius Blocks a Square Key' : '槽角残留圆弧，方形平键装不进直角位'}
            </text>

            {/* Gear ring centered at (410, 355), r=185 -> top at y=170, bottom at y=540 */}
            <circle cx="410" cy="355" r="185" fill="#334155" stroke="#94A3B8" strokeWidth="4.5" />
            <circle cx="410" cy="355" r="96" fill="#0E0B08" />
            {/* Rounded keyway slot */}
            <rect x="372" y="218" width="76" height="56" rx="24" fill="#0E0B08" stroke={RED_WARN} strokeWidth="3.8" />
            <circle cx="410" cy="244" r="24" fill="rgba(255,94,94,0.36)" stroke={GOLD_BRIGHT} strokeWidth="3.2" strokeDasharray="7 5" />

            <rect x="55" y="585" width="710" height="66" rx="18" fill="#2A1111" stroke={RED_WARN} strokeWidth="2.2" />
            <text x="410" y="628" fill="#FECACA" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Cutter Radius Sets the Minimum Internal Corner Radius' : '圆刀半径决定了内角最小圆角，清不出 90° 尖角'}
            </text>
          </svg>
        </div>

        {/* Right (P1-8 + Sec 3 Visual Note FIXED): Slotter (small batch) + Multi-tooth Broach (mass prod)! */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.8px solid ${EMERALD}`, borderRadius: 26, padding: '20px 26px',
          opacity: pR.alpha, transform: `scale(${pR.scale})`,
        }}>
          <div style={{ color: EMERALD, fontSize: 30, fontWeight: 900, marginBottom: 6 }}>
            {en ? 'Square Keyways: Slotter vs. Broach' : '直角内键槽方案：单件小批用插床 · 大批量用拉床'}
          </div>
          <svg width="820" height="675" viewBox="0 0 820 675">
            {/* Top label cleanly in blank space (y=46), ZERO ring overlap! */}
            <rect x="65" y="18" width="690" height="54" rx="27" fill="#0C261E" stroke={EMERALD} strokeWidth="2.4" />
            <text x="410" y="54" fill="#A7F3D0" fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Linear Cutting Tools Produce Crisp 90° Square Corners ✓' : '直线往复插削或拉削，均可切出清晰 90° 直角键槽 ✓'}
            </text>

            {/* Left sub-panel: Vertical Slotter (插床) */}
            <text x="215" y="120" fill={GOLD_BRIGHT} fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? '① Small Batch: Slotter' : '① 单件小批：插床（立式刨床）'}
            </text>
            <circle cx="215" cy="315" r="145" fill="#334155" stroke={EMERALD} strokeWidth="4" />
            <circle cx="215" cy="315" r="76" fill="#0E0B08" />
            <rect x="183" y="202" width="64" height="48" fill="#0E0B08" stroke={EMERALD} strokeWidth="3.5" />
            <g transform={`translate(215, ${226 + slotStroke})`}>
              <rect x="-28" y="-20" width="56" height="40" fill={GOLD_BRIGHT} stroke="#FFF" strokeWidth="2.2" />
            </g>
            <text x="215" y="505" fill="#E2E8F0" fontSize="24" fontWeight="800" textAnchor="middle">
              {en ? 'Single Blade Strokes Vertically' : '单刃插刀上下往复，逐刀插深'}
            </text>

            {/* Divider */}
            <line x1="422" y1="100" x2="422" y2="545" stroke="rgba(245,184,87,0.35)" strokeWidth="2.5" strokeDasharray="8 6" />

            {/* Right sub-panel: Multi-Tooth Broaching Machine (拉床) */}
            <text x="620" y="120" fill={CYAN} fontSize="27" fontWeight="900" textAnchor="middle">
              {en ? '② Mass Prod: Broach' : '② 大批量：拉床一次拉成'}
            </text>
            {/* Cross-section of gear hub + multi-tooth broach bar pulling downward through bore! */}
            <rect x="495" y="245" width="250" height="140" rx="12" fill="#334155" stroke={CYAN} strokeWidth="3.8" />
            <rect x="570" y="245" width="100" height="140" fill="#0E0B08" />
            <g transform={`translate(620, ${145 + broachShift * 0.55})`}>
              <rect x="-18" y="0" width="36" height="240" rx="6" fill="#B45309" stroke={GOLD_BRIGHT} strokeWidth="2.5" />
              {[0, 1, 2, 3, 4, 5, 6].map((tIdx) => (
                <polygon
                  key={tIdx}
                  points={`${18},${26 + tIdx * 30} ${24 + tIdx * 2.2},${34 + tIdx * 30} ${18},${44 + tIdx * 30}`}
                  fill={GOLD_BRIGHT}
                />
              ))}
            </g>
            {/* Pull-down arrow */}
            <line x1="768" y1="215" x2="768" y2="415" stroke={CYAN} strokeWidth="5.5" strokeLinecap="round" />
            <polygon points="768,430 755,404 781,404" fill={CYAN} />
            <text x="620" y="505" fill="#BAE6FD" fontSize="24" fontWeight="800" textAnchor="middle">
              {en ? 'Multi-Tooth Broach Pulls Once' : '多排递升拉刀穿过内孔，一拉成形'}
            </text>

            {/* Bottom Summary */}
            <rect x="45" y="585" width="730" height="66" rx="18" fill="#0B221B" stroke={EMERALD} strokeWidth="2.4" />
            <text x="410" y="628" fill="#A7F3D0" fontSize="25" fontWeight="900" textAnchor="middle">
              {en ? 'Slotter: Low Tooling Cost · Broach: Mass Production' : '单件小批选插床灵活省刀具 · 大批量生产选拉床效率更高'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 10 (P0-5, P1-5, P1-6 FIXED): ZERO fake % bars! Typical apps + sequential highlight + 5-axis impeller!
// ============================================================================
const ModernCncMatrixBoard = ({ u, frame, lang }) => {
  const en = lang === 'en';
  const activeIdx = u < 0.24 ? 0 : (u < 0.50 ? 1 : (u < 0.68 ? 2 : 3));
  const tiltDeg = Math.sin(frame * 0.08) * 24;

  const items = en ? [
    {
      name: 'CNC Turning Center',
      badge: 'High-Volume Shafts',
      col: GOLD,
      desc: 'Servo turret & hydraulic chuck run continuous turning, boring, grooving, and threading.',
      apps: 'Typical Parts: Motor shafts · Hydraulic fittings · Bushings',
    },
    {
      name: '5-Axis Machining Center',
      badge: 'Sculpted 3D Surfaces',
      col: CYAN,
      desc: 'Two rotary axes tilt tool or part to machine undercuts and curved blades smoothly.',
      apps: 'Typical Parts: Aero impellers · Turbine blisks · Precision molds',
      hasImpeller: true,
    },
    {
      name: 'Heavy Gantry Mill-Planer',
      badge: 'Multi-Meter Beds',
      col: '#A78BFA',
      desc: 'Combines heavy face-milling roughing with low-heat planing or rail grinding for long beds.',
      apps: 'Typical Parts: Machine-tool beds · Long cast-iron guideways',
    },
    {
      name: 'Mill-Turn Center',
      badge: 'One Setup · Multi-Op',
      col: EMERALD,
      desc: 'Unites turning spindle and live milling head in one machine—reducing re-clamping errors.',
      apps: 'Typical Parts: Complex stepped shafts with flats, cross-holes & slots',
    },
  ] : [
    {
      name: '数控刀塔车床',
      badge: '轴盘回转体量产主力',
      col: GOLD,
      desc: '伺服刀塔配液压卡盘，连续自动完成车外圆、镗孔、切槽与车螺纹。',
      apps: '典型应用：电机轴 · 液压接头 · 精密轴套',
    },
    {
      name: '五轴联动加工中心',
      badge: '复杂自由曲面加工',
      col: CYAN,
      desc: '增加两个旋转轴，铣刀灵活摆动贴合曲面，擅长整体叶轮与复杂模具。',
      apps: '典型应用：整体叶轮 · 复杂模具 · 航空结构件',
      hasImpeller: true,
    },
    {
      name: '重型龙门铣刨机床',
      badge: '数米级大型床身',
      col: '#A78BFA',
      desc: '大刀盘龙门铣高效开粗，配合精刨或导轨磨保证数米长床身直线度。',
      apps: '典型应用：重型机床床身 · 船用大型机座',
    },
    {
      name: '车铣复合加工中心',
      badge: '车铣合一 · 一次装夹多工序',
      col: EMERALD,
      desc: '把车削主轴与铣削动力头合在一起，一次装夹完成车与铣，减少重复装夹误差。',
      apps: '典型应用：带偏心孔与键槽的复杂轴类一次成形',
    },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26, width: 1790, height: 775 }}>
        {items.map((it, idx) => {
          const p = snappyPop(frame, 4 + idx * 10, 11);
          const isFocus = idx === activeIdx;
          return (
            <div key={idx} style={{
              background: isFocus ? 'rgba(26, 22, 16, 0.98)' : CARD_BG,
              border: `${isFocus ? 3.8 : 2.2}px solid ${isFocus ? it.col : 'rgba(148,163,184,0.38)'}`,
              borderRadius: 24, padding: '22px 26px',
              opacity: p.alpha * (isFocus ? 1.0 : 0.78),
              transform: `scale(${p.scale * (isFocus ? 1.015 : 0.99)})`,
              display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
              boxShadow: isFocus ? `0 0 28px ${it.col}33` : 'none',
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span style={{ color: '#FFF', fontSize: 31, fontWeight: 900 }}>{it.name}</span>
                <span style={{
                  background: 'rgba(255,255,255,0.08)', border: `2px solid ${it.col}`,
                  color: it.col, padding: '5px 16px', borderRadius: 999, fontSize: 22, fontWeight: 900, whiteSpace: 'nowrap',
                }}>
                  {it.badge}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
                <div style={{ flex: 1, color: '#E2E8F0', fontSize: 25, lineHeight: 1.45, fontWeight: 700 }}>
                  {it.desc}
                </div>
                {it.hasImpeller && (
                  <svg width="200" height="160" viewBox="0 0 200 160" style={{ flexShrink: 0 }}>
                    {/* P1-6: Animated 5-axis tilting cutter sculpting an aero impeller! */}
                    <g transform={`translate(100, 108) rotate(${frame * 1.4})`}>
                      <circle cx="0" cy="0" r="46" fill="#172536" stroke={CYAN} strokeWidth="2.8" />
                      {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
                        <path key={a} d="M 0 -10 Q 22 -22 36 -42" fill="none" stroke="#93C5FD" strokeWidth="4.2" strokeLinecap="round" transform={`rotate(${a})`} />
                      ))}
                      <circle cx="0" cy="0" r="13" fill={CYAN} />
                    </g>
                    <g transform={`translate(100, 74) rotate(${tiltDeg})`}>
                      <rect x="-7" y="-58" width="14" height="44" rx="4" fill={GOLD} />
                      <polygon points="-5,-14 5,-14 0,4" fill={GOLD_BRIGHT} />
                    </g>
                  </svg>
                )}
              </div>

              <div style={{
                background: 'rgba(255,255,255,0.05)', borderLeft: `5px solid ${it.col}`,
                borderRadius: 12, padding: '12px 18px', color: GOLD_BRIGHT, fontSize: 24, fontWeight: 900,
              }}>
                {it.apps}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ============================================================================
// Shot 12 (P0-1, P0-4, Gate 2 FIXED): 7-Dimension Master Cheat-Sheet (Mobile-legible >=26px!)
// ============================================================================
const SummaryTableBoard = ({ frame, lang }) => {
  const en = lang === 'en';
  const rows = en ? [
    ['1. Motion Split',   'Lathe: Part Spins / Tool Feeds',       'Mill: Cutter Spins / Part Moves · Planer: Linear Stroke / Step'],
    ['2. Ideal Parts',    'Lathe: Shafts, Bushings & Threads',    'Mill: Flats, Pockets & Contours · Planer: Slots & Long Rails'],
    ['3. Cutting Action', 'Lathe: Single-Point Continuous Cut',   'Mill: 4–12 Teeth Air-Cooled · Planer: Cut Forward, Lift Return'],
    ['4. Efficiency',     'Lathe: Fast on Round Stock',           'Mill: High Multi-Tooth MRR · Planer: ~38% Idle Return Slower'],
    ['5. Surface Marks',  'Lathe: Fine Spiral Record Grooves',    'Mill: Interlocking Curved Arcs · Planer: Straight Parallel Lines'],
    ['6. Key Strength',   'Lathe: One Setup, Coaxial Surfaces',   'Mill: Complex 3D Surfaces · Slotter/Broach: 90° Inner Keyways'],
    ['7. Modern Role',    'CNC Lathe: High-Volume Shafts',        '5-Axis & Mill-Turn: Mainstream · Gantry Planer: Multi-Meter Rails'],
  ] : [
    ['① 主运动与进给', '车床：工件旋转 + 车刀直线走刀',         '铣床：铣刀旋转 + 工件平移 ｜ 刨床：直线往复 + 间歇横移'],
    ['② 擅长零件',     '车床：阶梯轴、轴套、圆锥与螺纹',         '铣床：平面、型腔与三维曲面 ｜ 刨床：平面、直槽、燕尾槽、长导轨'],
    ['③ 刀刃工作方式', '车床：单刃连续切削不中断',               '铣床：多齿轮流切削并降温 ｜ 刨床：去程切削，回程拍板抬刀'],
    ['④ 加工效率',     '车床：回转体高效、一次装夹多工序',       '铣床：多齿去除率远超单刃 ｜ 刨床：约 38% 空回程且受往复冲击限制'],
    ['⑤ 表面刀纹',     '车床：唱片状细密螺旋纹',                 '铣床：交错圆弧纹 ｜ 刨床：平行笔直长条纹'],
    ['⑥ 核心绝活',     '车床：一次装夹，内外圆与端面同轴',       '铣床：复杂曲面雕铣 ｜ 插床/拉床：内孔 90° 直角键槽'],
    ['⑦ 现代分工',     '数控车床量产轴套盘件',                   '五轴与车铣复合担纲主力 ｜ 龙门刨仍用于部分数米长导轨加工'],
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingTop: 34, paddingBottom: 92 }}>
      <div style={{
        width: 1800, background: CARD_BG, border: `2.8px solid ${GOLD}`,
        borderRadius: 26, padding: '20px 28px', display: 'flex', flexDirection: 'column', gap: 11,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '2px solid rgba(245,184,87,0.40)' }}>
          <span style={{ color: GOLD_BRIGHT, fontSize: 33, fontWeight: 900 }}>
            {en ? 'Lathe · Mill · Planer — 7-Dimension Cheat-Sheet' : '车床 · 铣床 · 刨床 七维区别速查表'}
          </span>
          <span style={{ color: EMERALD, fontSize: 25, fontWeight: 900 }}>
            {en ? 'Save a Screenshot' : '建议截图收藏'}
          </span>
        </div>
        {rows.map((r, idx) => {
          const p = snappyPop(frame, 4 + idx * 7, 11);
          return (
            <div key={idx} style={{
              display: 'grid', gridTemplateColumns: en ? '255px 465px 1fr' : '240px 440px 1fr',
              alignItems: 'center', gap: 18, padding: '14px 20px', borderRadius: 14,
              background: idx % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(245,184,87,0.075)',
              borderLeft: `5px solid ${idx % 2 === 0 ? CYAN : GOLD}`,
              opacity: p.alpha, transform: `scale(${p.scale})`,
            }}>
              <span style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900 }}>{r[0]}</span>
              <span style={{ color: '#7DD3FC', fontSize: 25, fontWeight: 800 }}>{r[1]}</span>
              <span style={{ color: '#F8FAFC', fontSize: 25, fontWeight: 700 }}>{r[2]}</span>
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
      {shot.mode === '2d_three_machines_overview' && <ThreeMachinesOverviewBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_lathe_kinematics' && <OrthoLatheKinematicsBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_milling_physics' && <OrthoMillingPhysicsBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_shaper_quick_return' && <OrthoShaperQuickReturnBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_surface_marks' && <OrthoSurfaceMarksBoard frame={frame} lang={lang} />}
      {shot.mode === '2d_ortho_internal_keyway' && <OrthoInternalKeywayBoard u={u} frame={frame} lang={lang} />}
      {shot.mode === '2d_modern_cnc_matrix' && <ModernCncMatrixBoard u={u} frame={frame} lang={lang} />}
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
    defaultProps={{ shot: { id: 'shot02', mode: '2d_three_machines_overview', chapter: 1 }, lang: 'cn' }}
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

console.log('⚛️ [Remotion EP11-A V2 Bilingual] Bundling Constitution (3) 2D Boards (crf=10, concurrency=8)...');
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
console.log('✅ [Remotion EP11-A V2] All 16 Bilingual High-Clarity 2D Engineering Plates Ready!');
'''


def _smoothstep_py(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def draw_bilingual_chapter_hud(ctx, ch_idx: int, title_txt: str, lang: str = "cn", alpha: float = 1.0):
    """Bilingual borderless top-right chapter HUD matching Remotion 2D boards."""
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

    cues = get_ep11a_shot_cues(rec, lang=lang)
    callouts = cues["callouts"]
    gold_pill = cues["gold_pill"]

    ch_idx = int(rec["chapter"])
    ch_title = rec["chapter_title_en"] if lang == "en" else rec["chapter_title_cn"]
    sub_w = rec["sub_white_en"] if lang == "en" else rec["sub_white_cn"]
    sub_g = rec["sub_gold_en"] if lang == "en" else rec["sub_gold_cn"]
    gold_f = int(rec.get("gold_frame_local_en" if lang == "en" else "gold_frame_local_cn", int(nf * 0.45)))

    env = os.environ.copy()
    env["PATH"] = f"/content/manim_env/bin:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    tmp_mov = f"/tmp/_ep11a_v2_qtrle_{lang}_{sid}.mov"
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
    mjs_p = os.path.join(REMOTION_APP, "render_ep11a.mjs")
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
        raise RuntimeError("Remotion EP11-A V2 2D render failed")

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

    print(f"🎉 EP11-A V2 双语 16 组高清工程图板 + 8 组 11帧秒弹 ARGB 叠层全部就绪 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
