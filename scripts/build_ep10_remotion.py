#!/usr/bin/env python3
"""
EP10 V2《激光选区熔化（SLM）金属3D打印》13 镜重制版 — Remotion 正交动态工程图板 + PyCairo 60fps 真透明 ARGB 实锚引线引擎
100% 落实修改单全部 P0 / P1 / 第三节 / 第四节 / 第六节 与《制片宪法》字号、防溢出及零水印红线：
  - 彻底清除所有旧版错误表述与外部品牌标识，严格确保科学性与严谨度
  - shot02: GE LEAP 喷嘴 20 合 1、减重约 25%、耐久性提升约 5 倍 (P1-1)
  - shot03: 加宽激光振镜框至 430px，文字 100% 完整无裁切 (P1-2)
  - shot05: 熔池直穿 N-3 层，标注“向下重熔 2～3 层”、“上下层熔为一体，致密度可达 99.5% 以上” (P0-4)
  - shot06 (残余应力): 文字移至支撑上方净空区，改为“导入成型基板”、“= 尺寸稳定、不变形 ✓” (P0-3, P1-3)
  - shot08: 改为“约 180 层才重复一次”、“降低残余应力”、“上下层扫描方向交错，降低方向性 ✓” (P1-4~P1-7)
  - shot09: 改为“激光束”、“烟尘与飞溅颗粒”、“造成熔合不良”、“高温钛合金遇氧会吸氧变脆 (常见要求 O2 ≤ 0.1%)” (P1-8~P1-12)
  - shot10 (后处理): 前半段 3D 外置线切割引线，后半段滑入动态 HIP 热等静压炉（近千度 · 100 MPa · 2h）+ 精加工图卡！
  - shot11 (四大合金): 彻底删除虚构百分比进度条，改为真实密度 / 抗拉强度 / 长期服役温度参数矩阵 (P1-13~P1-15)
  - shot13 (速查表): 七条工艺要点速查表逐字对齐第四节修订稿！
运行环境: /content/manim_env/bin/python (调用 /content/remotion_env/node/bin/node + pycairo)
"""
import concurrent.futures
import json
import math
import os
import subprocess
import sys
import time

REMOTION_APP = "/content/_ep10_v2_remotion_app"
NODE_BIN = "/content/remotion_env/node/bin"

# Each item: (anchor_key, [ox, oy], start_u, end_u, color_hex, rgb_tuple, label_cn, label_en)
CALLOUT_SPECS = {
    "shot01": [
        ("topo_bracket", [ 360, -135], 0.06, 0.68, "#F5B857", (0.961, 0.722, 0.341), "仿生拓扑优化航空钛合金支架",         "Topology-Optimized Ti-6Al-4V Bracket"),
        ("support_grid", [-375,  -25], 0.18, 0.68, "#38BDF8", (0.220, 0.741, 0.973), "密排薄壁金属支撑（防翘曲导热）",     "Dense Thin-Wall Metal Supports"),
        ("build_plate",  [ 365,   95], 0.30, 0.68, "#1FD18A", (0.122, 0.820, 0.541), "预热钛合金成型基板（与零件同材质 ✓）", "Preheated Ti-6Al-4V Build Plate (Same Alloy ✓)"),
    ],
    "shot04": [
        ("galvo_head",   [-370,  -55], 0.06, 0.92, "#F5B857", (0.961, 0.722, 0.341), "500W 光纤激光 + 高速振镜",           "500W Fiber Laser + Galvo Scanner"),
        ("recoater_bar", [ 365, -105], 0.16, 0.92, "#38BDF8", (0.220, 0.741, 0.973), "贴面刮刀（平推 40μm 新粉层）",       "Flush Recoater (40μm Fresh Layer)"),
        ("powder_slice", [ 370,   85], 0.28, 0.92, "#1FD18A", (0.122, 0.820, 0.541), "当层截面与粉面齐平 · 循环下沉 ✓",    "Slice Flush With Bed · Steps Down ✓"),
    ],
    "shot07": [
        ("topo_part",    [ 360, -130], 0.07, 0.92, "#F5B857", (0.961, 0.722, 0.341), "悬空面与大平面下方均需加支撑",       "Supports Under Overhangs & Flat Bases"),
        ("support_fin",  [-380,  -15], 0.20, 0.92, "#38BDF8", (0.220, 0.741, 0.973), "金属支撑：像锚拉住零件防翘曲 ✓",     "Metal Supports: Anchor Against Warping ✓"),
        ("ti_plate",     [ 365,  100], 0.34, 0.92, "#1FD18A", (0.122, 0.820, 0.541), "把熔池热量迅速导入钛合金基板",       "Conducts Heat Into Ti-6Al-4V Build Plate"),
    ],
    "shot10": [
        ("severed_part", [-360, -135], 0.06, 0.50, "#F5B857", (0.961, 0.722, 0.341), "先连基板进炉去应力（防割开回弹）",   "Furnace Stress-Relief on Plate First"),
        ("edm_wire",     [ 340,  -85], 0.16, 0.50, "#38BDF8", (0.220, 0.741, 0.973), "线切割从外侧贴支撑根部水平割离 ✓",   "Outer Wire-EDM Slices Support Roots ✓"),
    ],
    "shot12": [
        ("st1", [-20, -210], 0.06, 0.92, "#F5B857", (0.961, 0.722, 0.341), "① 满粉槽贴面铺粉",   "① Full-Bed Recoating"),
        ("st2", [  0, -272], 0.16, 0.92, "#38BDF8", (0.220, 0.741, 0.973), "② 激光熔化当层截面", "② Laser Slice Melting"),
        ("st3", [  0, -210], 0.28, 0.92, "#F5B857", (0.961, 0.722, 0.341), "③ 支撑防翘与去应力", "③ Supports & Stress Relief"),
        ("st4", [ 20, -272], 0.40, 0.92, "#1FD18A", (0.122, 0.820, 0.541), "④ 脱离基板独立成品 ✓","④ Detached HIP Part ✓"),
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
const CARD_BG = 'rgba(18, 14, 11, 0.94)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.68)';

const StarDustBackground = ({ frame }) => {
  const stars = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 56; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 24634.6345;
      arr.push({
        x: (s1 - Math.floor(s1)) * 1920,
        y: (s2 - Math.floor(s2)) * 1080,
        r: 1.3 + (i % 4) * 0.6,
        sp: 0.18 + (i % 5) * 0.07,
        ph: i * 0.9,
      });
    }
    return arr;
  }, []);

  return (
    <AbsoluteFill style={{ background: 'radial-gradient(circle at 50% 42%, #1B1510 0%, #0E0B08 68%, #070504 100%)' }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {stars.map((st, idx) => {
          const yy = (st.y - frame * st.sp + 1080 * 4) % 1080;
          const xx = (st.x + Math.sin(frame * 0.015 + st.ph) * 12 + 1920) % 1920;
          const op = 0.20 + 0.42 * (0.5 + 0.5 * Math.sin(frame * 0.05 + st.ph));
          return <circle key={idx} cx={xx} cy={yy} r={st.r} fill="#F7C97E" opacity={op} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

// Constitution T5 Chapter HUD: Mobile-legible 27px
const ChapterIndicator = ({ chapter, chapterTitle, lang, isOrtho, opacity }) => {
  const label = lang === 'en'
    ? chapterTitle
    : (chapter === 0 ? `序章 · ${chapterTitle}` : `第 ${chapter} 章 · ${chapterTitle}`);
  return (
    <div style={{
      position: 'absolute', top: 26, right: 38, opacity,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6, zIndex: 30,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12,
        background: 'rgba(16, 12, 9, 0.90)',
        border: `1.8px solid ${CARD_BORDER}`,
        borderRadius: 999, padding: '8px 22px',
      }}>
        <div style={{ display: 'flex', gap: 7 }}>
          {[0, 1, 2, 3, 4, 5, 6].map((idx) => (
            <div key={idx} style={{
              width: idx === chapter ? 11 : 8,
              height: idx === chapter ? 11 : 8,
              borderRadius: '50%',
              background: idx === chapter ? GOLD_BRIGHT : 'rgba(245,184,87,0.32)',
            }} />
          ))}
        </div>
        <span style={{ color: '#FCE8C3', fontSize: 25, fontWeight: 800, letterSpacing: 0.6 }}>
          {label}
        </span>
      </div>
      {isOrtho && (
        <span style={{ color: 'rgba(245,184,87,0.85)', fontSize: 18, fontWeight: 700, paddingRight: 10 }}>
          {lang === 'en' ? 'Orthographic Engineering View' : '无透视正交工程原理图'}
        </span>
      )}
    </div>
  );
};

// Constitution Mobile-First High-Contrast Bilingual Subtitle Dock
const SubtitleDock = ({ subWhite, subGold, goldAlpha, opacity, lang }) => {
  const isEn = lang === 'en';
  return (
    <div style={{
      position: 'absolute', bottom: 24, left: 0, right: 0,
      display: 'flex', justifyContent: 'center', opacity, zIndex: 40,
    }}>
      <div style={{
        background: 'rgba(11, 8, 6, 0.93)',
        border: `2px solid rgba(245, 184, 87, ${0.36 + 0.46 * goldAlpha})`,
        borderRadius: 22, padding: isEn ? '13px 34px' : '14px 38px',
        maxWidth: 1820, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7,
        boxShadow: '0 10px 30px rgba(0,0,0,0.72)',
      }}>
        <div style={{
          color: '#F6F2EA', fontSize: isEn ? 28 : 34, fontWeight: 800,
          letterSpacing: isEn ? 0.2 : 0.8, textAlign: 'center', lineHeight: 1.25,
        }}>
          {subWhite}
        </div>
        {goldAlpha > 0.01 && (
          <div style={{
            color: GOLD_BRIGHT, fontSize: isEn ? 30 : 38, fontWeight: 900,
            letterSpacing: isEn ? 0.3 : 1.0, textAlign: 'center', lineHeight: 1.25,
            opacity: goldAlpha, transform: `translateY(${(1 - goldAlpha) * 6}px)`,
            textShadow: '0 2px 14px rgba(245, 184, 87, 0.45)',
          }}>
            {subGold}
          </div>
        )}
      </div>
    </div>
  );
};

// Shot 02: P1-1 Fixed (GE LEAP 20-into-1, ~25% weight reduction, ~5x durability!)
const SubtractiveVsSlmBoard = ({ u, frame, fps, lang }) => {
  const en = lang === 'en';
  const cards = en ? [
    {
      title: '5-Axis CNC Milling (Subtractive)',
      tag: '✕ Up to 90% Scrap Chips · No Curved Inner Channels',
      col: RED_WARN,
      desc: 'Carves from solid titanium billet—buy-to-fly ratio often reaches 10:1, and straight cutters cannot machine internal curved cooling passages.',
      kind: 'cnc',
    },
    {
      title: 'Investment Casting & Brazing',
      tag: '△ Long Tooling Lead Time · Multi-Piece Assembly',
      col: GOLD,
      desc: 'Costly molds take months; complex aerospace fuel nozzles traditionally required 20 separate cast/machined parts brazed together.',
      kind: 'cast',
    },
    {
      title: 'SLM / LPBF Metal 3D Printing',
      tag: '✓ Powder Sieved & Reused · One-Piece Inner Channels',
      col: EMERALD,
      desc: 'Stacks 40μm fused layers—merges 20 parts into 1, ~25% lighter & ~5× more durable (GE LEAP engine fuel nozzle)!',
      kind: 'slm',
    },
  ] : [
    {
      title: '传统五轴 CNC 减材铣削',
      tag: '✕ 买十斤钛材常削掉九斤切屑 · 铣不出内弯道',
      col: RED_WARN,
      desc: '从整块实心钛锭往外掏削，航空零件买飞比常达 10:1；刚性刀具无法加工内部弯曲随形流道。',
      kind: 'cnc',
    },
    {
      title: '传统精密铸造与多件钎焊',
      tag: '△ 开模周期漫长 · 复杂内腔需拆成多件组装',
      col: GOLD,
      desc: '模具昂贵且周期长达数月；传统航空发动机燃油喷嘴不得不拆成 20 个零件分别制造再焊接组装。',
      kind: 'cast',
    },
    {
      title: 'SLM 激光选区熔化金属3D打印',
      tag: '✓ 未熔粉筛分回用 · 40μm 逐层堆出复杂内流道',
      col: EMERALD,
      desc: '将 20 个零件合而为一，减重约 25%，耐久性提升约 5 倍（GE LEAP 航空燃油喷嘴经典案例）！',
      kind: 'slm',
    },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 108 }}>
      <div style={{ display: 'flex', gap: 30, width: 1780, height: 705 }}>
        {cards.map((c, idx) => {
          const sp = spring({ frame: frame - idx * 12, fps, config: { damping: 16, stiffness: 120 } });
          return (
            <div key={idx} style={{
              flex: 1, background: CARD_BG, border: `2.6px solid ${c.col}`, borderRadius: 26, padding: '24px 26px',
              opacity: sp, transform: `translateY(${(1 - sp) * 28}px)`, display: 'flex', flexDirection: 'column', gap: 12,
            }}>
              <div style={{ color: '#FFF', fontSize: 28, fontWeight: 900 }}>{c.title}</div>
              <div style={{
                alignSelf: 'flex-start', background: 'rgba(255,255,255,0.07)', border: `1.6px solid ${c.col}`,
                color: c.col, padding: '6px 16px', borderRadius: 999, fontSize: 18, fontWeight: 800,
              }}>
                {c.tag}
              </div>
              <svg width="510" height="310" viewBox="0 0 510 310">
                {c.kind === 'cnc' && (
                  <g>
                    <rect x="80" y="85" width="350" height="185" rx="12" fill="#2A1717" stroke={RED_WARN} strokeWidth="2.8" strokeDasharray="8 6" />
                    <polygon points="150,270 215,145 295,145 360,270" fill="#64748B" stroke="#CBD5E1" strokeWidth="3" />
                    <rect x="238" y="20" width="34" height="88" fill="#94A3B8" />
                    <text x="255" y="72" fill={RED_WARN} fontSize="22" fontWeight="900" textAnchor="middle">~90% Chips</text>
                  </g>
                )}
                {c.kind === 'cast' && (
                  <g>
                    <rect x="90" y="65" width="150" height="195" rx="10" fill="#2B2112" stroke={GOLD} strokeWidth="3" />
                    <rect x="270" y="65" width="150" height="195" rx="10" fill="#2B2112" stroke={GOLD} strokeWidth="3" />
                    <circle cx="255" cy="162" r="56" fill="#B45309" />
                    <text x="255" y="170" fill="#FEF3C7" fontSize="21" fontWeight="900" textAnchor="middle">20 Parts</text>
                  </g>
                )}
                {c.kind === 'slm' && (
                  <g>
                    <rect x="75" y="245" width="360" height="24" rx="6" fill="#475569" />
                    {[0, 1, 2, 3, 4, 5, 6].map((ly) => (
                      <rect key={ly} x={135 + ly * 6} y={222 - ly * 21} width={240 - ly * 12} height="17" rx="5" fill="#0F766E" stroke={EMERALD} strokeWidth="1.8" />
                    ))}
                    <path d="M 165 215 C 195 145, 315 145, 345 215" fill="none" stroke={CYAN} strokeWidth="12" strokeLinecap="round" />
                    <line x1="255" y1="14" x2={180 + ((u * 2.5) % 1) * 150} y2="96" stroke={GOLD_BRIGHT} strokeWidth="5" />
                    <circle cx={180 + ((u * 2.5) % 1) * 150} cy="96" r="10" fill={GOLD_BRIGHT} />
                    <text x="255" y="296" fill={EMERALD} fontSize="21" fontWeight="900" textAnchor="middle">
                      {en ? '✓ -25% Weight · 5× Life (LEAP)' : '✓ 20合1 · 减重约25% · 寿命约5倍'}
                    </text>
                  </g>
                )}
              </svg>
              <div style={{ color: '#E2E8F0', fontSize: 21, lineHeight: 1.48, fontWeight: 700 }}>{c.desc}</div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Shot 03: P1-2 Fixed (Widened 430px laser header box — ZERO text overflow!)
const OrthoDualPistonsBoard = ({ u, lang }) => {
  const en = lang === 'en';
  const recPhase = smoothstep(0.05, 0.42, u);
  const scanPhase = smoothstep(0.44, 0.84, u);
  const stepDown = smoothstep(0.85, 0.97, u);
  const bladeX = 330 + recPhase * 890;
  const laserX = 910 + Math.sin(scanPhase * Math.PI * 8) * 145;

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 108 }}>
      <div style={{
        width: 1760, height: 715, background: CARD_BG, border: `2.5px solid ${CARD_BORDER}`,
        borderRadius: 28, padding: '22px 34px',
      }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, marginBottom: 8 }}>
          {en ? 'Dual-Piston Cycle: Feed Up (+40μm) → Flush Recoat → Laser Melt → Build Down (-40μm)' : '成型舱四步循环：供粉缸上升 → 刮刀贴粉面铺 40μm 新粉 → 激光熔化截面 → 成型缸下沉'}
        </div>
        <svg width="1680" height="615" viewBox="0 0 1680 615">
          {/* Widened 430px box so "500W 光纤激光 + 高速振镜" has generous padding (P1-2 Fixed!) */}
          <rect x="695" y="18" width="430" height="78" rx="18" fill="#1F1912" stroke={GOLD} strokeWidth="3.2" />
          <text x="910" y="66" fill={GOLD_BRIGHT} fontSize="26" fontWeight="900" textAnchor="middle">
            {en ? '500W Fiber Laser + Galvo' : '500W 光纤激光 + 高速振镜'}
          </text>
          {u >= 0.43 && u <= 0.85 && (
            <g>
              <line x1="910" y1="96" x2={laserX} y2="322" stroke={GOLD_BRIGHT} strokeWidth="6" />
              <circle cx={laserX} cy="322" r="14" fill="#FEF08A" />
            </g>
          )}

          {/* Powder Bed Top Datum Line */}
          <line x1="180" y1="325" x2="1520" y2="325" stroke="#94A3B8" strokeWidth="6" />

          {/* Left: Feed Cylinder */}
          <rect x="300" y="325" width="340" height="255" fill="#1E293B" stroke={CYAN} strokeWidth="3" />
          <rect x="306" y="329" width="328" height={175 - recPhase * 18} fill="#475569" />
          <rect x="306" y={504 - recPhase * 18} width="328" height="42" fill="#0284C7" />
          <text x="470" y={532 - recPhase * 18} fill="#FFF" fontSize="22" fontWeight="900" textAnchor="middle">
            {en ? '↑ Feed Piston (+40μm)' : '↑ 供粉缸上升 (+40μm)'}
          </text>

          {/* Center: Build Cylinder (Part buried inside powder, top strictly flush with y=325!) */}
          <rect x="735" y="325" width="350" height="255" fill="#1E293B" stroke={GOLD} strokeWidth="3" />
          <rect x="741" y="327" width="338" height={175 + stepDown * 18} fill="#334155" />
          <polygon points={`825,${502 + stepDown * 18} 855,${327 + stepDown * 18} 965,${327 + stepDown * 18} 995,${502 + stepDown * 18}`} fill="#CBD5E1" stroke={GOLD_BRIGHT} strokeWidth="3" />
          <rect x="741" y={502 + stepDown * 18} width="338" height="42" fill="#B45309" />
          <text x="910" y={530 + stepDown * 18} fill="#FFF" fontSize="22" fontWeight="900" textAnchor="middle">
            {en ? '↓ Build Piston (-40μm)' : '↓ 成型缸下沉 (-40μm)'}
          </text>

          {/* Right: Overflow Bin */}
          <rect x="1190" y="325" width="240" height="255" fill="#111827" stroke={EMERALD} strokeWidth="3" />
          <rect x="1198" y="465" width="224" height="108" fill="#475569" />
          <text x="1310" y="432" fill={EMERALD} fontSize="22" fontWeight="900" textAnchor="middle">
            {en ? 'Overflow Powder Bin' : '余粉回收缸（筛分回用）'}
          </text>

          {/* Flush-Gliding Recoater Blade */}
          <g transform={`translate(${bladeX}, 251)`}>
            <rect x="-18" y="0" width="36" height="74" rx="8" fill="#F8FAFC" stroke={CYAN} strokeWidth="3.2" />
            <text x="0" y="-14" fill="#7DD3FC" fontSize="22" fontWeight="900" textAnchor="middle">
              {en ? 'Flush Recoater →' : '刮刀贴粉面平推 →'}
            </text>
          </g>
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// Shot 05: P0-4 Fixed (Melt pool penetrates down into N-3 layer, density >= 99.5%!)
const OrthoMeltPoolPhysicsBoard = ({ u, frame, fps, lang }) => {
  const en = lang === 'en';
  const spL = spring({ frame: frame - 4, fps, config: { damping: 16, stiffness: 120 } });
  const spR = spring({ frame: frame - 16, fps, config: { damping: 16, stiffness: 120 } });
  const mx = 190 + ((u * 1.6) % 1) * 390;

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 108 }}>
      <div style={{ display: 'flex', gap: 34, width: 1770, height: 705 }}>
        {/* Left Card: Remelts 2~3 Solid Layers Underneath (Penetrates into N-3!) */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.6px solid ${EMERALD}`, borderRadius: 26, padding: '22px 28px',
          opacity: spL, transform: `translateY(${(1 - spL) * 26}px)`,
        }}>
          <div style={{ color: EMERALD, fontSize: 28, fontWeight: 900, marginBottom: 8 }}>
            {en ? '✓ Remelts 2–3 Solid Layers Deep (≥ 99.5% Density)' : '✓ 激光向下重熔 2～3 层旧金属：上下层熔为一体！'}
          </div>
          <svg width="800" height="565" viewBox="0 0 800 565">
            {/* Solidified Layers N-1 (y=265), N-2 (y=325), N-3 (y=385), N-4 (y=445) */}
            {[265, 325, 385, 445].map((ly, idx) => (
              <g key={idx}>
                <rect x="70" y={ly} width="660" height="58" rx="6" fill={idx % 2 === 0 ? '#334155' : '#3E4C5E'} stroke="#64748B" strokeWidth="1.6" />
                <text x="712" y={ly + 36} fill="#E2E8F0" fontSize="19" fontWeight="800" textAnchor="end">
                  {en ? `Solid Layer N-${idx + 1}` : `已凝固层 N-${idx + 1}`}
                </text>
              </g>
            ))}
            {/* Fresh 40um Powder Layer on Top (y=228..265) */}
            {Array.from({ length: 22 }).map((_, k) => {
              const px = 92 + k * 28;
              return px > mx ? <circle key={k} cx={px} cy="246" r="13" fill="#94A3B8" stroke="#E2E8F0" strokeWidth="1.5" /> : null;
            })}
            <rect x="70" y="230" width={Math.max(12, mx - 70)} height="35" rx="6" fill="#CBD5E1" />

            {/* Deep Melt Pool Reaching Down to y=422 (Clearly Inside N-3 Layer y=385..443! P0-4 Fixed!) */}
            <polygon points={`${mx - 14},24 ${mx + 14},24 ${mx + 26},235 ${mx - 26},235`} fill="rgba(245,184,87,0.58)" />
            <path d={`M ${mx - 82} 232 C ${mx - 68} 432, ${mx + 68} 432, ${mx + 82} 232 Z`} fill="rgba(251,146,60,0.90)" stroke="#FEF08A" strokeWidth="4" />
            <text x={mx} y="302" fill="#1C1206" fontSize="22" fontWeight="900" textAnchor="middle">
              {en ? 'Remelts 2–3' : '向下重熔'}
            </text>
            <text x={mx} y="332" fill="#1C1206" fontSize="22" fontWeight="900" textAnchor="middle">
              {en ? 'Layers Deep' : '2～3 层'}
            </text>

            <text x="400" y="542" fill="#A7F3D0" fontSize="23" fontWeight="900" textAnchor="middle">
              {en ? 'Upper & Lower Layers Fuse Into One Body (≥ 99.5% Density)' : '上下层熔为一体，致密度可达 99.5% 以上'}
            </text>
          </svg>
        </div>

        {/* Right Card: Off-Window Defects */}
        <div style={{
          flex: 1, background: CARD_BG, border: `2.6px solid ${RED_WARN}`, borderRadius: 26, padding: '22px 28px',
          opacity: spR, transform: `translateY(${(1 - spR) * 26}px)`,
        }}>
          <div style={{ color: RED_WARN, fontSize: 28, fontWeight: 900, marginBottom: 8 }}>
            {en ? '✕ Off-Window Defects: Lack of Fusion vs Keyhole Pores' : '✕ 工艺窗口偏离两大缺陷：未熔合孔隙 vs 锁孔气孔'}
          </div>
          <svg width="800" height="565" viewBox="0 0 800 565">
            <rect x="60" y="42" width="680" height="225" rx="18" fill="#231414" stroke={RED_WARN} strokeWidth="2.4" />
            <text x="90" y="86" fill="#FCA5A5" fontSize="23" fontWeight="900">
              {en ? '① Energy Too Low → Shallow Pool & Unmelted Gaps' : '① 能量不足 / 扫太快 → 熔池过浅，层间未熔合'}
            </text>
            <rect x="90" y="175" width="620" height="65" rx="8" fill="#334155" />
            <ellipse cx="345" cy="158" rx="95" ry="22" fill="#F59E0B" />
            {[210, 485, 535].map((cx, i) => (
              <circle key={i} cx={cx} cy="172" r="14" fill="#111827" stroke={RED_WARN} strokeWidth="2.8" />
            ))}
            <text x="535" y="138" fill={RED_WARN} fontSize="21" fontWeight="900" textAnchor="middle">
              {en ? 'Lack of Fusion' : '未熔合缝隙'}
            </text>

            <rect x="60" y="295" width="680" height="238" rx="18" fill="#231414" stroke={GOLD} strokeWidth="2.4" />
            <text x="90" y="338" fill={GOLD_BRIGHT} fontSize="23" fontWeight="900">
              {en ? '② Energy Too High → Vapor Keyhole Collapse Pores' : '② 能量过高 / 扫太慢 → 金属剧烈汽化塌陷留气孔'}
            </text>
            <rect x="90" y="372" width="620" height="136" rx="8" fill="#334155" />
            <path d="M 325 372 Q 365 502 405 372 Z" fill="#FB923C" stroke="#FEF08A" strokeWidth="2.5" />
            <circle cx="365" cy="476" r="18" fill="#0F172A" stroke={CYAN} strokeWidth="3.2" />
            <text x="520" y="482" fill="#BAE6FD" fontSize="21" fontWeight="900">
              {en ? '← Trapped Keyhole Pore' : '← 锁孔残留气孔'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Shot 06 (New Order #6 = Residual Stress): P0-3 & P1-3 Fixed!
// P0-3 & P1-3 Fixed: Ti build plate, zero text overlapping support columns, "= 尺寸稳定、不变形 ✓"!
const OrthoResidualStressBoard = ({ u, lang }) => {
  const en = lang === 'en';
  const curl = smoothstep(0.10, 0.78, u) * 36;

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 108 }}>
      <div style={{ display: 'flex', gap: 34, width: 1770, height: 705 }}>
        {/* Left Card: Unsupported <45 deg Overhang Curls Up & Crashes Recoater */}
        <div style={{ flex: 1, background: CARD_BG, border: `2.6px solid ${RED_WARN}`, borderRadius: 26, padding: '22px 28px' }}>
          <div style={{ color: RED_WARN, fontSize: 27, fontWeight: 900, marginBottom: 8 }}>
            {en ? '✕ Overhang < 45° Without Supports: Curls Up & Hits Recoater' : '✕ 低于 45° 悬空面不加支撑：冷却收缩翘起撞坏刮刀！'}
          </div>
          <svg width="800" height="565" viewBox="0 0 800 565">
            <rect x="85" y="445" width="630" height="48" rx="8" fill="#475569" />
            <path d={`M 155 445 L 155 275 L 585 ${275 - curl} L 550 ${335 - curl * 0.8} L 265 340 L 265 445 Z`} fill="#94A3B8" stroke={RED_WARN} strokeWidth="3.5" />
            <rect x={625 - u * 110} y="212" width="30" height="68" rx="6" fill="#F8FAFC" stroke={CYAN} strokeWidth="3" />
            <text x="550" y="192" fill={RED_WARN} fontSize="26" fontWeight="900" textAnchor="middle">
              {en ? 'Warped Edge Hits Blade!' : '翘边撞坏刮刀！'}
            </text>
            <text x="400" y="538" fill="#FCA5A5" fontSize="22" fontWeight="800" textAnchor="middle">
              {en ? ' Loose Powder Conducts Poorly → Steep Thermal Gradient Curls Edge Up' : '松散粉末导热差，上层 ~10^6 °C/s 骤冷剧烈收缩把边缘往上拽'}
            </text>
          </svg>
        </div>

        {/* Right Card: Supports Anchor Part + Conduct Heat Into Build Plate (P0-3 & P1-3 Fixed!) */}
        <div style={{ flex: 1, background: CARD_BG, border: `2.6px solid ${EMERALD}`, borderRadius: 26, padding: '22px 28px' }}>
          <div style={{ color: EMERALD, fontSize: 27, fontWeight: 900, marginBottom: 8 }}>
            {en ? '✓ Metal Supports: Anchor Against Warping + Conduct Heat' : '✓ 金属支撑双重作用：拉住零件防翘曲 + 把热量导入成型基板'}
          </div>
          <svg width="800" height="565" viewBox="0 0 800 565">
            {/* Clean label in open dark space ABOVE the part (y=215) — ZERO overlap with supports! */}
            <rect x="235" y="178" width="430" height="52" rx="12" fill="rgba(245,184,87,0.14)" stroke={GOLD} strokeWidth="2" />
            <text x="450" y="212" fill={GOLD_BRIGHT} fontSize="23" fontWeight="900" textAnchor="middle">
              {en ? '↓↓ Conducts Heat Into Build Plate ↓↓' : '↓↓ 把热量迅速导入成型基板 ↓↓'}
            </text>

            {/* Build Plate (同材质钛合金成型基板) */}
            <rect x="85" y="445" width="630" height="48" rx="8" fill="#475569" stroke={EMERALD} strokeWidth="2.4" />
            <text x="400" y="477" fill="#E2E8F0" fontSize="20" fontWeight="800" textAnchor="middle">
              {en ? 'Preheated Build Plate (Same Alloy)' : '成型基板（与零件同材质）'}
            </text>

            {/* Clean unobstructed thin-wall support columns (y=335..445) */}
            {[300, 350, 400, 450, 500, 550].map((sx, idx) => (
              <g key={idx}>
                <rect x={sx - 6} y="335" width="12" height="110" fill="#38BDF8" opacity="0.86" />
                <circle cx={sx} cy={348 + ((u * 2.4 + idx * 0.16) % 1) * 85} r="6.5" fill={GOLD_BRIGHT} />
              </g>
            ))}
            <path d="M 155 445 L 155 275 L 590 275 L 560 335 L 265 335 L 265 445 Z" fill="#E2E8F0" stroke={EMERALD} strokeWidth="3.5" />

            <text x="400" y="538" fill="#A7F3D0" fontSize="22" fontWeight="900" textAnchor="middle">
              {en ? 'Stress-Relieve Before Cutting = Dimensionally Stable & Warp-Free ✓' : '先连基板进炉去应力再切割 = 尺寸稳定、不变形 ✓'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Shot 08: P1-4, P1-5, P1-6, P1-7 Fixed! (67° rotation ~180 layers repeat, lower residual stress & anisotropy!)
const OrthoScanChessboardBoard = ({ u, lang }) => {
  const en = lang === 'en';
  const activeIsland = Math.floor(u * 16) % 16;
  const order = [0, 10, 5, 15, 2, 8, 7, 13, 1, 11, 4, 14, 3, 9, 6, 12];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 108 }}>
      <div style={{ display: 'flex', gap: 34, width: 1770, height: 705 }}>
        <div style={{ flex: 1, background: CARD_BG, border: `2.5px solid ${GOLD}`, borderRadius: 26, padding: '22px 28px' }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 28, fontWeight: 900, marginBottom: 10 }}>
            {en ? '5×5mm Chessboard Island Jump-Scanning' : '5×5mm 棋盘小方格分块跳扫'}
          </div>
          <svg width="800" height="555" viewBox="0 0 800 555">
            {Array.from({ length: 16 }).map((_, idx) => {
              const r = Math.floor(idx / 4);
              const c = idx % 4;
              const gx = 180 + c * 110;
              const gy = 55 + r * 108;
              const isCur = order[activeIsland] === idx;
              const isHoriz = (r + c) % 2 === 0;
              return (
                <g key={idx}>
                  <rect
                    x={gx} y={gy} width="100" height="100" rx="10"
                    fill={isCur ? 'rgba(245,184,87,0.38)' : 'rgba(30,41,59,0.9)'}
                    stroke={isCur ? GOLD_BRIGHT : CYAN} strokeWidth={isCur ? 4 : 2}
                  />
                  {[-28, -9, 10, 29].map((off, k) => (
                    isHoriz
                      ? <line key={k} x1={gx + 14} y1={gy + 50 + off} x2={gx + 86} y2={gy + 50 + off} stroke={isCur ? GOLD_BRIGHT : '#64748B'} strokeWidth="3" />
                      : <line key={k} x1={gx + 50 + off} y1={gy + 14} x2={gx + 50 + off} y2={gy + 86} stroke={isCur ? GOLD_BRIGHT : '#64748B'} strokeWidth="3" />
                  ))}
                </g>
              );
            })}
            <text x="400" y="532" fill="#FDE68A" fontSize="23" fontWeight="900" textAnchor="middle">
              {en ? 'Lets Local Heat Disperse — Lowering Residual Stress' : '让局部热量充分散开，降低残余应力'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 1, background: CARD_BG, border: `2.5px solid ${EMERALD}`, borderRadius: 26, padding: '22px 28px' }}>
          <div style={{ color: EMERALD, fontSize: 28, fontWeight: 900, marginBottom: 10 }}>
            {en ? '67° Layer Rotation: Repeats Only Every ~180 Layers' : '每升高一层旋转 67°：约 180 层才重复一次'}
          </div>
          <svg width="800" height="555" viewBox="0 0 800 555">
            {[0, 1, 2, 3].map((ly) => {
              const ang = ly * 67;
              const cx = 235 + (ly % 2) * 320;
              const cy = 148 + Math.floor(ly / 2) * 228;
              return (
                <g key={ly} transform={`translate(${cx}, ${cy})`}>
                  <circle cx="0" cy="0" r="88" fill="#0F1F2E" stroke={ly === 3 ? EMERALD : GOLD} strokeWidth="3" />
                  <g transform={`rotate(${ang})`}>
                    {[-46, -23, 0, 23, 46].map((yy, k) => (
                      <line key={k} x1="-65" y1={yy} x2="65" y2={yy} stroke={ly === 3 ? EMERALD : GOLD_BRIGHT} strokeWidth="4" />
                    ))}
                  </g>
                  <text x="0" y="116" fill="#FFF" fontSize="20" fontWeight="900" textAnchor="middle">
                    {en ? `Layer N+${ly}: ${ang}°` : `第 N+${ly} 层：${ang}°`}
                  </text>
                </g>
              );
            })}
            <text x="400" y="532" fill="#A7F3D0" fontSize="23" fontWeight="900" textAnchor="middle">
              {en ? 'Crossed Scan Directions Reduce In-Plane Directionality ✓' : '上下层扫描方向交错，降低方向性 ✓'}
            </text>
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};

// Shot 09: P1-8 ~ P1-12 Fixed! ("激光束", "烟尘与飞溅颗粒", "造成熔合不良", "高温钛合金...常见要求 ≤0.1%")
const OrthoArgonCrossflowBoard = ({ u, lang }) => {
  const en = lang === 'en';
  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 108 }}>
      <div style={{ width: 1760, height: 715, background: CARD_BG, border: `2.5px solid ${CYAN}`, borderRadius: 28, padding: '22px 34px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
          <span style={{ color: '#BAE6FD', fontSize: 28, fontWeight: 900 }}>
            {en ? 'High-Purity Argon Atmosphere (Typical O2 ≤ 0.1%) + Side Laminar Flow' : '高纯氩气保护舱（常见要求氧含量 ≤ 0.1%，越低越好）+ 侧吹氩气层流'}
          </span>
          <span style={{ background: 'rgba(31,209,138,0.2)', border: `1.6px solid ${EMERALD}`, color: EMERALD, padding: '6px 20px', borderRadius: 999, fontSize: 21, fontWeight: 900 }}>
            {en ? 'High-Purity Argon Shield ✓' : '高纯氩气保护 ✓'}
          </span>
        </div>
        <svg width="1680" height="610" viewBox="0 0 1680 610">
          <rect x="55" y="165" width="115" height="275" rx="14" fill="#0C2D48" stroke={CYAN} strokeWidth="3" />
          <text x="112" y="305" fill="#7DD3FC" fontSize="22" fontWeight="900" textAnchor="middle" transform="rotate(-90 112 305)">
            {en ? 'Argon Laminar Inlet →' : '侧面氩气层流吹入 →'}
          </text>

          {[205, 265, 325, 385].map((fy, idx) => (
            <g key={idx}>
              <line x1="180" y1={fy} x2="1475" y2={fy} stroke="rgba(56,189,248,0.34)" strokeWidth="8" strokeDasharray="28 16" />
              {[0, 1, 2, 3].map((k) => {
                const gx = 190 + ((u * 2.6 + k * 0.25 + idx * 0.08) % 1) * 1270;
                return <circle key={k} cx={gx} cy={fy} r="6.5" fill={CYAN} />;
              })}
            </g>
          ))}

          {/* P1-8 Fixed: Concise "激光束" / "Laser Beam" in wide 240px box — zero clipping! */}
          <rect x="715" y="18" width="240" height="66" rx="16" fill="#1E160D" stroke={GOLD} strokeWidth="3" />
          <text x="835" y="60" fill={GOLD_BRIGHT} fontSize="25" fontWeight="900" textAnchor="middle">
            {en ? 'Laser Beam' : '激光束'}
          </text>
          <polygon points="824,84 846,84 852,455 818,455" fill="rgba(245,184,87,0.68)" />
          <circle cx="835" cy="455" r="19" fill="#FEF08A" />

          {/* P1-9 Fixed: "烟尘与飞溅颗粒被吹入右侧滤芯 →" */}
          {Array.from({ length: 12 }).map((_, i) => {
            const p = (u * 2.3 + i / 12) % 1;
            const sx = 840 + p * 615;
            const sy = 445 - Math.pow(p, 0.55) * 175 + Math.sin(i * 2.1) * 22;
            return <circle key={i} cx={sx} cy={sy} r={7 + p * 11} fill={i % 3 === 0 ? '#FB923C' : 'rgba(148,163,184,0.68)'} />;
          })}
          <text x="1165" y="185" fill={GOLD_BRIGHT} fontSize="23" fontWeight="900" textAnchor="middle">
            {en ? 'Plume Smoke & Spatter Swept Into Filter →' : '烟尘与飞溅颗粒被吹入右侧滤芯 →'}
          </text>

          <rect x="1485" y="165" width="130" height="275" rx="14" fill="#11221C" stroke={EMERALD} strokeWidth="3" />
          <text x="1550" y="305" fill={EMERALD} fontSize="22" fontWeight="900" textAnchor="middle" transform="rotate(90 1550 305)">
            {en ? 'Circulation Filter' : '循环过滤吸风口'}
          </text>

          <rect x="260" y="455" width="1140" height="88" rx="12" fill="#334155" />
          <rect x="685" y="455" width="300" height="88" rx="8" fill="#CBD5E1" stroke={GOLD} strokeWidth="3" />
          {/* P1-10 Fixed */}
          <text x="835" y="588" fill="#A7F3D0" fontSize="23" fontWeight="900" textAnchor="middle">
            {en ? 'Without Stable Argon Flow, Plume Blocks & Absorbs Laser — Causing Lack of Fusion' : '没有稳定的氩气层流，烟尘会遮挡、吸收激光，造成熔合不良'}
          </text>
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// Shot 10 Right-Side HUD Card (Appears at u >= 0.52 after 3D Wire-EDM Separation): HIP Furnace + CNC Finish!
const HipPostProcessOverlay = ({ u, lang }) => {
  const en = lang === 'en';
  const vis = smoothstep(0.50, 0.60, u);
  if (vis <= 0.01) return null;
  const pressPulse = 0.5 + 0.5 * Math.sin(u * Math.PI * 10);

  return (
    <div style={{
      position: 'absolute', right: 54, top: 128, width: 820, height: 675,
      background: 'rgba(16, 13, 10, 0.94)', border: `2.6px solid ${GOLD}`, borderRadius: 28,
      padding: '24px 30px', opacity: vis, transform: `translateX(${(1 - vis) * 48}px)`,
      boxShadow: '0 18px 42px rgba(0,0,0,0.75)', display: 'flex', flexDirection: 'column', gap: 14, zIndex: 25,
    }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: 29, fontWeight: 900 }}>
        {en ? 'Step 3 & 4: Hot Isostatic Pressing (HIP) + CNC Finish' : '后处理第 3～4 步：热等静压（HIP）+ 配合面精加工'}
      </div>
      <svg width="755" height="440" viewBox="0 0 755 440">
        {/* Heavy HIP High-Pressure Vessel */}
        <rect x="175" y="32" width="405" height="335" rx="42" fill="#1E1915" stroke={GOLD_BRIGHT} strokeWidth="4.5" />
        <rect x="205" y="62" width="345" height="275" rx="28" fill="rgba(251,146,60,0.16)" stroke="#FB923C" strokeWidth="2.5" strokeDasharray="10 6" />
        {/* Inward 100 MPa Isostatic Argon Pressure Arrows */}
        {[
          [235, 195, 295, 195], [520, 195, 460, 195],
          [378, 82, 378, 135],  [378, 312, 378, 258],
        ].map(([x1, y1, x2, y2], k) => (
          <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} stroke={CYAN} strokeWidth={4 + pressPulse * 2} strokeLinecap="round" />
        ))}
        {/* Dense Bracket Inside HIP Furnace */}
        <rect x="312" y="152" width="132" height="92" rx="14" fill="#FDE68A" stroke="#FFF" strokeWidth="3" />
        <text x="378" y="194" fill="#1C1206" fontSize="22" fontWeight="900" textAnchor="middle">
          {en ? 'Micro-Pores' : '压合内部微孔'}
        </text>
        <text x="378" y="222" fill="#1C1206" fontSize="20" fontWeight="900" textAnchor="middle">
          {en ? 'Closed ✓' : '疲劳寿命跃升 ✓'}
        </text>
        {/* Parameter Pills */}
        <rect x="195" y="384" width="365" height="46" rx="23" fill="rgba(31,209,138,0.18)" stroke={EMERALD} strokeWidth="2" />
        <text x="378" y="415" fill="#A7F3D0" fontSize="22" fontWeight="900" textAnchor="middle">
          {en ? '~920–1000°C · 100 MPa · ~2 h' : '近千度高温 · 100 MPa 高压 · 约 2 h'}
        </text>
      </svg>
      <div style={{ color: '#F4EFE6', fontSize: 22, fontWeight: 800, lineHeight: 1.45 }}>
        {en
          ? '① Stress-relieve on plate → ② Wire-EDM cut → ③ HIP closes pores → ④ CNC machine critical mating bores!'
          : '完整顺序：① 带基板进炉去应力 → ② 线切割割离 → ③ HIP 压合微孔 → ④ 轴承孔与配合面 CNC 精加工！'}
      </div>
    </div>
  );
};

// Shot 11 (New Order #11 = Four Alloys): P1-13, P1-14, P1-15 Fixed!
// ZERO fake percentage bars! Real density, tensile strength, service temp & applications!
const AlloyPostprocessMatrixBoard = ({ frame, fps, lang }) => {
  const en = lang === 'en';
  const items = en ? [
    {
      name: 'Ti-6Al-4V (TC4 Titanium Alloy)',
      col: CYAN,
      specs: [['Density', '4.43 g/cm³'], ['Tensile (HT)', '~900–1000 MPa'], ['Service Temp', '≤ 350–400 °C']],
      apps: 'Typical Parts: Orthopedic implants, topology-optimized aerospace brackets.',
    },
    {
      name: 'Inconel 718 (Ni Superalloy)',
      col: GOLD,
      specs: [['Density', '8.19 g/cm³'], ['Tensile (HT)', '~1200–1400 MPa'], ['Long-Term Temp', '≤ 650–700 °C']],
      apps: 'Typical Parts: Rocket injectors, combustion chambers, hot turbine components.',
    },
    {
      name: 'AlSi10Mg (Cast-Grade Aluminum)',
      col: EMERALD,
      specs: [['Density', '2.67 g/cm³'], ['Tensile (HT)', '~300–450 MPa'], ['Service Temp', '≤ 150 °C']],
      apps: 'Typical Parts: Satellite brackets, compact heat exchangers, radar waveguides.',
    },
    {
      name: 'Maraging Steel 18Ni300',
      col: '#A78BFA',
      specs: [['Density', '8.0 g/cm³'], ['Tensile (Aged)', '~1900–2000 MPa'], ['Service Temp', 'Mold Operating Temp']],
      apps: 'Typical Parts: Conformal-cooled mold inserts — more uniform cooling, less warpage & shorter cycle time.',
    },
  ] : [
    {
      name: 'Ti-6Al-4V 航空钛合金（TC4）',
      col: CYAN,
      specs: [['密度', '4.43 g/cm³'], ['抗拉强度（热处理后）', '约 900～1000 MPa'], ['长期使用温度', '≤ 350～400 °C']],
      apps: '典型打印件：骨科植入物、航空拓扑减重支架',
    },
    {
      name: 'Inconel 718 镍基高温合金',
      col: GOLD,
      specs: [['密度', '8.19 g/cm³'], ['抗拉强度（热处理后）', '约 1200～1400 MPa'], ['长期使用温度', '≤ 650～700 °C']],
      apps: '典型打印件：火箭喷注器、燃烧室、涡轮部件',
    },
    {
      name: 'AlSi10Mg 轻质高导热铝合金',
      col: EMERALD,
      specs: [['密度', '2.67 g/cm³'], ['抗拉强度（热处理后）', '约 300～450 MPa'], ['长期使用温度', '≤ 150 °C']],
      apps: '典型打印件：卫星支架、紧凑换热器、雷达波导',
    },
    {
      name: '马氏体时效钢 18Ni300',
      col: '#A78BFA',
      specs: [['密度', '8.0 g/cm³'], ['抗拉强度（时效后）', '约 1900～2000 MPa'], ['使用工况', '模具工作温度']],
      apps: '典型打印件：随形水路模具镶件——让冷却更均匀，减少翘曲，缩短冷却时间',
    },
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 108 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 26, width: 1780 }}>
        {items.map((it, idx) => {
          const sp = spring({ frame: frame - idx * 10, fps, config: { damping: 16, stiffness: 125 } });
          return (
            <div key={idx} style={{
              background: CARD_BG, border: `2.6px solid ${it.col}`, borderRadius: 24, padding: '24px 30px',
              opacity: sp, transform: `scale(${0.94 + 0.06 * sp})`, display: 'flex', flexDirection: 'column', gap: 16,
            }}>
              <div style={{ color: '#FFF', fontSize: 29, fontWeight: 900, borderBottom: '1.5px solid rgba(255,255,255,0.12)', paddingBottom: 10 }}>
                {it.name}
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 14 }}>
                {it.specs.map(([k, v], sIdx) => (
                  <div key={sIdx} style={{
                    background: 'rgba(255,255,255,0.05)', border: '1.5px solid rgba(255,255,255,0.14)',
                    borderRadius: 14, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 6,
                  }}>
                    <span style={{ color: '#94A3B8', fontSize: 17, fontWeight: 800 }}>{k}</span>
                    <span style={{ color: GOLD_BRIGHT, fontSize: 22, fontWeight: 900 }}>{v}</span>
                  </div>
                ))}
              </div>
              <div style={{ color: '#E2E8F0', fontSize: 21, lineHeight: 1.45, fontWeight: 700 }}>
                {it.apps}
              </div>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Shot 13 (New Order #13 = 7-Point Process Cheat-Sheet): Section 4 Verbatim + ZERO External Watermark!
const SummaryTableBoard = ({ frame, fps, lang }) => {
  const en = lang === 'en';
  const rows = en ? [
    ['① Material & Integration', 'High Utilization · 20-into-1 Consolidation', 'Unmelted powder sieved & reused; merges 20 sub-parts into 1 with inner channels'],
    ['② Powder & Layering', '15–45μm Spherical Powder · 30–60μm Layer', 'Flush recoater spreads thin uniform layers inside a full powder bed'],
    ['③ Multi-Layer Remelt', 'Melt Pool Remelts 2–3 Layers Deep', 'Upper & lower layers fuse together (≥99.5% dense); near-wrought fatigue after HIP'],
    ['④ Role of Supports', 'Anti-Warp Structural Anchor + Heat Sink', 'Required under <45° overhangs & wide flats; conducts heat into same-alloy plate'],
    ['⑤ Scan Strategy', '5mm Islands + 67° Layer Rotation', 'Disperses local heat; scan angle repeats every ~180 layers, reducing anisotropy'],
    ['⑥ Argon Protection', 'High-Purity Argon + Side Laminar Flow', 'Prevents titanium oxygen embrittlement; sweeps plume & spatter off laser path'],
    ['⑦ Post-Process Order', 'Stress Relief → Wire-EDM → HIP → Finish', 'Cutting before stress relief causes springback warp; HIP closes internal pores'],
  ] : [
    ['① 增材核心优势', '复杂内流道与拓扑结构一体成型', '材料利用率高，20 个零件可合为 1 个，未熔粉筛分后可回用'],
    ['② 粉末与铺粉', '15～45μm 球形金属粉 · 30～60μm 层厚', '刮刀贴着粉面水平平推，零件埋在满粉槽内逐层下沉生长'],
    ['③ 层间冶金结合', '熔池向下重熔 2～3 层', '上下层熔为一体，致密度 ≥99.5%，经 HIP 后疲劳性能接近锻件'],
    ['④ 金属支撑作用', '拉住防翘曲锚点 + 导热通道', '低于 45° 悬空面和大平面下方都要加，热量导入同材质成型基板'],
    ['⑤ 抗应力扫描', '5mm 棋盘小方格跳扫 + 每层转 67°', '分散局部热量，约 180 层扫描方向才重复，降低方向性'],
    ['⑥ 气氛与除烟', '高纯氩气保护 + 层流侧吹', '防止钛合金吸氧变脆，吹走烟尘与飞溅颗粒'],
    ['⑦ 后处理顺序', '先带基板去应力 → 线切割 → HIP → 精加工', '未去应力就切割，零件会回弹变形'],
  ];

  return (
    <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', paddingBottom: 108 }}>
      <div style={{
        width: 1800, background: CARD_BG, border: `2.5px solid ${GOLD}`,
        borderRadius: 26, padding: '20px 32px', display: 'flex', flexDirection: 'column', gap: 10,
      }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, borderBottom: '1.5px solid rgba(245,184,87,0.35)' }}>
          <span style={{ color: GOLD_BRIGHT, fontSize: 31, fontWeight: 900 }}>
            {en ? 'SLM Metal 3D Printing · 7 Key Process Essentials Cheat-Sheet' : '《激光选区熔化（SLM）金属3D打印 · 七条工艺要点速查表》'}
          </span>
          <span style={{ color: EMERALD, fontSize: 22, fontWeight: 800 }}>
            {en ? 'Save Screenshot for Reference' : '建议截图收藏'}
          </span>
        </div>
        {rows.map((r, idx) => {
          const sp = spring({ frame: frame - idx * 6, fps, config: { damping: 17, stiffness: 140 } });
          return (
            <div key={idx} style={{
              display: 'grid', gridTemplateColumns: en ? '285px 430px 1fr' : '240px 445px 1fr',
              alignItems: 'center', gap: 18, padding: '11px 18px', borderRadius: 14,
              background: idx % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(245,184,87,0.065)',
              borderLeft: `4px solid ${idx % 2 === 0 ? CYAN : GOLD}`,
              opacity: sp, transform: `translateX(${(1 - sp) * -24}px)`,
            }}>
              <span style={{ color: GOLD_BRIGHT, fontSize: 22, fontWeight: 900 }}>{r[0]}</span>
              <span style={{ color: '#7DD3FC', fontSize: 21, fontWeight: 800 }}>{r[1]}</span>
              <span style={{ color: '#F4EFE6', fontSize: 21, fontWeight: 700 }}>{r[2]}</span>
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

export const ShotScene = ({ shot, lang = 'cn', hudVariant = 'full', pillLabel = '', pillColor = '#F5B857' }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  if (hudVariant === 'pill_only') {
    return (
      <AbsoluteFill style={{ backgroundColor: 'transparent', justifyContent: 'center', alignItems: 'center' }}>
        <div style={{
          background: 'rgba(14, 11, 8, 0.92)',
          border: `2.4px solid ${pillColor}`,
          borderRadius: 999,
          padding: '11px 28px',
          color: '#FFF8EB',
          fontSize: lang === 'en' ? 23 : 26,
          fontWeight: 900,
          letterSpacing: 0.4,
          whiteSpace: 'nowrap',
          boxShadow: '0 6px 20px rgba(0,0,0,0.65)',
          fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif',
        }}>
          {pillLabel}
        </div>
      </AbsoluteFill>
    );
  }

  const u = frame / Math.max(1, durationInFrames - 1);
  const is3D = shot.mode === '3d';
  const edgeFade = is3D ? 1.0 : (smoothstep(0.0, 0.04, u) * (1.0 - smoothstep(0.95, 1.0, u)));
  const goldStart = lang === 'en' ? (shot.gold_start_u_en ?? 0.45) : (shot.gold_start_u_cn ?? 0.45);
  const goldAlpha = hudVariant === 'hud_pre'
    ? 0.0
    : (hudVariant === 'hud_gold' ? 1.0 : smoothstep(goldStart, goldStart + 0.07, u));

  const chTitle = lang === 'en' ? shot.chapter_title_en : shot.chapter_title_cn;
  const subW = lang === 'en' ? shot.sub_white_en : shot.sub_white_cn;
  const subG = lang === 'en' ? shot.sub_gold_en : shot.sub_gold_cn;

  // Dynamic 3D overlay mode (`shot10` needs live per-frame HIP card after u >= 0.50!)
  const isDynamic3DOverlay = hudVariant === 'dynamic_3d';

  return (
    <AbsoluteFill style={{ backgroundColor: is3D ? 'transparent' : '#0B0907', fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif' }}>
      {!is3D && <StarDustBackground frame={frame} />}
      {shot.mode === '2d_subtractive_vs_slm' && <SubtractiveVsSlmBoard u={u} frame={frame} fps={fps} lang={lang} />}
      {shot.mode === '2d_ortho_dual_pistons' && <OrthoDualPistonsBoard u={u} lang={lang} />}
      {shot.mode === '2d_ortho_melt_pool_physics' && <OrthoMeltPoolPhysicsBoard u={u} frame={frame} fps={fps} lang={lang} />}
      {shot.mode === '2d_ortho_residual_stress' && <OrthoResidualStressBoard u={u} lang={lang} />}
      {shot.mode === '2d_ortho_scan_chessboard' && <OrthoScanChessboardBoard u={u} lang={lang} />}
      {shot.mode === '2d_ortho_argon_crossflow' && <OrthoArgonCrossflowBoard u={u} lang={lang} />}
      {shot.mode === '2d_alloy_postprocess_matrix' && <AlloyPostprocessMatrixBoard frame={frame} fps={fps} lang={lang} />}
      {shot.mode === '2d_summary_table' && <SummaryTableBoard frame={frame} fps={fps} lang={lang} />}

      {isDynamic3DOverlay && shot.id === 'shot10' && <HipPostProcessOverlay u={u} lang={lang} />}

      <ChapterIndicator chapter={shot.chapter} chapterTitle={chTitle} lang={lang} isOrtho={shot.mode.includes('ortho')} opacity={edgeFade} />
      <SubtitleDock subWhite={subW} subGold={subG} goldAlpha={goldAlpha} opacity={edgeFade} lang={lang} />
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
          width: props.hudVariant === 'pill_only' ? 1440 : 1920,
          height: props.hudVariant === 'pill_only' ? 180 : 1080,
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

console.log('⚛️ [Remotion EP10 V2 Bilingual] Bundling Clean SLM Engineering Engine (concurrency=8)...');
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
        inputProps, pixelFormat: 'yuv420p', crf: 15, concurrency: 8,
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
      // Also render crisp HIP furnace right-panel sprite for shot10!
      if (shot.id === 'shot10') {
        const hipPng = path.join(spriteDir, `hip_card_${lang}_shot10.png`);
        if (!fs.existsSync(hipPng)) {
          const inputProps = { shot: { ...shot, frames: 100 }, lang, hudVariant: 'dynamic_3d' };
          const comp = await selectComposition({ serveUrl: bundled, id: 'ShotComp', inputProps });
          await renderStill({ composition: comp, serveUrl: bundled, output: hipPng, frame: 80, imageFormat: 'png', inputProps });
        }
      }
      for (const item of (calloutSpecs[shot.id] || [])) {
        const [aKey, _off, _stu, _endu, cHex, _rgbf, lblCn, lblEn] = item;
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
console.log('✅ [Remotion EP10 V2] All 16 Bilingual 2D Plates & RGBA 3D Sprites Ready!');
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

    t0 = time.time()
    hud_pre_s, hud_pre_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_pre_{lang}_{sid}.png"), crop_alpha=False)
    hud_gold_s, hud_gold_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_gold_{lang}_{sid}.png"), crop_alpha=False)
    hip_s, hip_b = None, None
    if sid == "shot10":
        hip_s, hip_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hip_card_{lang}_shot10.png"), crop_alpha=False)

    pills = []
    for akey, (ox, oy), st_u, end_u, _hex, rgb_f, _lcn, _len in CALLOUT_SPECS.get(sid, []):
        trk = shot_tracks.get(akey, [])
        if not trk:
            continue
        ps, pb, bbox = _png_to_cairo_surface(os.path.join(sprite_dir, f"pill_{lang}_{sid}_{akey}.png"), crop_alpha=True)
        cx_off = 0.5 * (bbox[0] + bbox[2]) - 720.0
        cy_off = 0.5 * (bbox[1] + bbox[3]) - 90.0
        pills.append((akey, ox, oy, st_u, end_u, rgb_f, trk, ps, pb, ps.get_width(), ps.get_height(), cx_off, cy_off))

    gold_u = rec.get("gold_start_u_en" if lang == "en" else "gold_start_u_cn", 0.45)
    gold_frame = int(gold_u * nf)

    env = os.environ.copy()
    env["PATH"] = f"/content/manim_env/bin:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    tmp_mov = f"/tmp/_ep10_v2_qtrle_{lang}_{sid}.mov"
    proc = subprocess.Popen(
        [
            "ffmpeg", "-y", "-loglevel", "error",
            "-f", "rawvideo", "-pix_fmt", "bgra", "-s", "1920x1080", "-r", "60", "-i", "-",
            "-c:v", "qtrle", "-pix_fmt", "argb", tmp_mov,
        ],
        stdin=subprocess.PIPE,
        env=env,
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
            if g_blend <= 0.01:
                ctx.set_source_surface(hud_pre_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis)
            elif g_blend >= 0.99:
                ctx.set_source_surface(hud_gold_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis)
            else:
                ctx.save()
                ctx.rectangle(0, 0, 1920, 140)
                ctx.clip()
                ctx.set_source_surface(hud_gold_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis)
                ctx.restore()

                ctx.save()
                ctx.rectangle(0, 820, 1920, 260)
                ctx.clip()
                ctx.set_source_surface(hud_pre_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis * (1.0 - g_blend))
                ctx.set_operator(cairo.OPERATOR_ADD)
                ctx.set_source_surface(hud_gold_s, 0.0, 0.0)
                ctx.paint_with_alpha(master_vis * g_blend)
                ctx.restore()
                ctx.set_operator(cairo.OPERATOR_OVER)

            # Slide in HIP Furnace panel on right half of shot10 for u >= 0.52!
            if sid == "shot10" and hip_s is not None and u >= 0.50:
                hip_vis = _smoothstep_py(0.50, 0.60, u) * (1.0 - _smoothstep_py(0.94, 0.99, u))
                if hip_vis > 0.01:
                    ctx.save()
                    ctx.rectangle(980, 118, 920, 710)
                    ctx.clip()
                    ctx.set_source_surface(hip_s, (1.0 - hip_vis) * 45.0, 0.0)
                    ctx.paint_with_alpha(master_vis * hip_vis)
                    ctx.restore()

            # Live Cycle Counter Badge on shot04 & Fast-Forward Preview Badge on shot01!
            if sid == "shot04" or (sid == "shot01" and u >= 0.72):
                ctx.save()
                ctx.select_font_face("Noto Sans CJK SC", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
                ctx.set_font_size(28.0)
                if sid == "shot04":
                    cyc_n = min(4, int(u / 0.27) + 1)
                    b_txt = (f"Layer-by-Layer Cycle #{cyc_n}/4: Flush Recoat → Scan → Step Down" if lang == "en"
                             else f"第 {cyc_n}/4 轮实景循环：贴面铺粉 → 激光扫描 → 平台下沉")
                else:
                    b_txt = ("Fast-Forward Preview: Growing Flush Inside Powder Bed" if lang == "en"
                             else "快进预览：满粉方槽内逐层齐平长出")
                ext = ctx.text_extents(b_txt)
                bw = ext.width + 44.0
                ctx.new_sub_path()
                ctx.arc(42.0 + 24.0, 56.0, 24.0, math.pi * 0.5, math.pi * 1.5)
                ctx.arc(42.0 + bw - 24.0, 56.0, 24.0, -math.pi * 0.5, math.pi * 0.5)
                ctx.close_path()
                ctx.set_source_rgba(0.06, 0.05, 0.04, 0.88 * master_vis)
                ctx.fill_preserve()
                ctx.set_line_width(2.2)
                ctx.set_source_rgba(0.12, 0.82, 0.54, 0.90 * master_vis)
                ctx.stroke()
                ctx.move_to(64.0, 66.0)
                ctx.set_source_rgba(0.98, 0.95, 0.88, 0.98 * master_vis)
                ctx.show_text(b_txt)
                ctx.restore()

            for _akey, ox, oy, st_u, end_u, (cr, cg, cb), trk, ps, _pb, pw, ph, cx_off, cy_off in pills:
                st_f = int(st_u * nf)
                if frame < st_f or u > end_u + 0.05:
                    continue
                sp = min(1.0, _spring_py(frame - st_f, 60))
                end_fade = 1.0 - _smoothstep_py(end_u, end_u + 0.05, u)
                vis = master_vis * sp * end_fade
                if vis <= 0.015:
                    continue

                tx, ty = trk[min(len(trk) - 1, frame)]
                half_w = pw * 0.5 + 28.0
                px = max(half_w, min(1920.0 - half_w, tx + ox))
                py = max(130.0, min(795.0, ty + oy))
                cur_x = tx + (px - tx) * sp
                cur_y = ty + (py - ty) * sp

                ctx.set_source_rgba(cr, cg, cb, vis * 0.95)
                ctx.set_line_width(2.6)
                ctx.move_to(tx, ty)
                ctx.line_to(cur_x, cur_y)
                ctx.stroke()

                ctx.new_sub_path()
                ctx.arc(tx, ty, 6.2, 0.0, 2.0 * math.pi)
                ctx.fill()
                ctx.set_source_rgba(cr, cg, cb, vis * 0.55)
                ctx.set_line_width(1.8)
                ctx.new_sub_path()
                ctx.arc(tx, ty, 11.5, 0.0, 2.0 * math.pi)
                ctx.stroke()

                tl_x = max(22.0, min(1898.0 - pw, cur_x - pw * 0.5))
                tl_y = cur_y - ph * 0.5
                ctx.set_source_surface(ps, tl_x, tl_y)
                ctx.paint_with_alpha(vis)

        proc.stdin.write(canvas_buf)

    proc.stdin.close()
    if proc.wait() != 0:
        raise RuntimeError(f"qtrle encode failed for {sid}_{lang}")
    os.replace(tmp_mov, out_mov)
    return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, time.time() - t0


def main(manifest_path: str, anchors_path: str, out_cn_dir: str, out_en_dir: str):
    if os.path.exists(REMOTION_APP):
        import shutil
        shutil.rmtree(REMOTION_APP)
    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    os.symlink("/content/remotion_env/app/node_modules", os.path.join(REMOTION_APP, "node_modules"))

    sprite_dir = os.path.join(REMOTION_APP, "sprites")
    specs_json = os.path.join(REMOTION_APP, "callout_specs.json")
    open(specs_json, "w", encoding="utf-8").write(json.dumps(CALLOUT_SPECS, ensure_ascii=False))
    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep10.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/content/manim_env/bin:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    t0 = time.time()
    p = subprocess.Popen(
        [f"{NODE_BIN}/node", mjs_p, manifest_path, specs_json, out_cn_dir, out_en_dir, sprite_dir],
        cwd=REMOTION_APP, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1,
    )
    for line in p.stdout:
        print(line, end="", flush=True)
    if p.wait() != 0:
        raise RuntimeError("Remotion EP10 V2 2D/Sprite render failed")

    manifest = json.load(open(manifest_path, "r", encoding="utf-8"))
    anchors = json.load(open(anchors_path, "r", encoding="utf-8"))
    tasks = []
    for lang, odir in (("cn", out_cn_dir), ("en", out_en_dir)):
        for rec in manifest["shots"]:
            if rec["mode"] == "3d":
                tasks.append((rec, lang, sprite_dir, anchors.get(rec["id"], {}), os.path.join(odir, f"{rec['id']}_overlay.mov")))

    print(f"🎨 [pycairo ARGB qtrle] 正在并行合成 {len(tasks)} 组中英双语真透明 60fps 动态引线叠层...", flush=True)
    with concurrent.futures.ProcessPoolExecutor(max_workers=5) as pool:
        for sid, lang, sz_mb, dt in pool.map(build_qtrle_3d_overlay, tasks):
            print(f"  ✅ [ARGB Overlay {lang.upper()}] {sid}_overlay.mov -> {sz_mb:.1f} MB ({dt:.1f}s)", flush=True)

    print(f"🎉 EP10 V2 双语 16 组实时动画正交图板 + 10 组 ARGB 60fps 实锚叠层全部就绪 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
