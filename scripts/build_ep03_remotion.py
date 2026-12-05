#!/usr/bin/env python3
"""
EP03 《把不锈钢像塑料一样“注”出来？——MIM 金属粉末注射成形全流程精讲》
对标《@指尖3D》黑金工业暗调美学 Remotion 4.x 渲染引擎 (8 镜无透视 2D 正交工程图板 + 4 镜 3D 实锚金线胶囊叠层)
"""
import json
import os
import subprocess
import sys
import time

REMOTION_APP = "/content/remotion_env/app_ep03"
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
const EMERALD = '#1FD18A';
const RED_WARN = '#FF6B6B';
const STEEL_LIGHT = '#E2E8F0';
const CARD_BG = 'rgb(24, 19, 14)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.62)';

const StarDustBackground = ({ frame }) => {
  const stars = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 75; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 24634.6345;
      arr.push({
        x: (s1 - Math.floor(s1)) * 1920,
        y: (s2 - Math.floor(s2)) * 1080,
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

const ChapterIndicator = ({ chapter, chapterTitle, isOrtho, opacity }) => {
  if (!chapter || chapter <= 0) return null;
  return (
    <div
      style={{
        position: 'absolute',
        right: 46,
        top: 32,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 6,
        background: 'rgb(22, 18, 13)',
        border: '1.5px solid rgba(245, 184, 87, 0.48)',
        borderRadius: 999,
        padding: isOrtho ? '8px 22px 6px 22px' : '9px 22px',
        opacity,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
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
        <span style={{ color: GOLD_BRIGHT, fontSize: 19, fontWeight: 800, letterSpacing: 1 }}>
          第 {chapter} 章 · {chapterTitle}
        </span>
      </div>
      {isOrtho && (
        <span style={{ color: 'rgba(235, 215, 185, 0.72)', fontSize: 13, fontWeight: 600, letterSpacing: 1.5 }}>
          正交放大示意
        </span>
      )}
    </div>
  );
};

const DualToneSubtitle = ({ subWhite, subGold, goldStartU, is3D, frame, fps, durationInFrames, masterVis }) => {
  const wSpring = spring({ frame, fps, config: { damping: 16, stiffness: 140 } });
  const goldFrame = Math.floor((goldStartU || 0.45) * durationInFrames);
  const gSpring = frame >= goldFrame
    ? spring({ frame: frame - goldFrame, fps, config: { damping: 14, stiffness: 155 } })
    : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 185,
        background: is3D
          ? 'transparent'
          : 'linear-gradient(180deg, rgba(8,6,4,0) 0%, rgba(8,6,4,0.78) 52%, rgba(8,6,4,0.92) 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        paddingBottom: 34,
        opacity: masterVis,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background: is3D ? 'rgb(20, 16, 12)' : 'transparent',
          border: is3D ? '1.6px solid rgba(245, 184, 87, 0.42)' : 'none',
          borderRadius: 20,
          padding: is3D ? '12px 38px 15px 38px' : '0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 7,
          maxWidth: 1780,
        }}
      >
        <div
          style={{
            color: '#F5F2EB',
            fontSize: 30,
            fontWeight: 800,
            letterSpacing: 1.0,
            whiteSpace: 'nowrap',
            textShadow: is3D ? 'none' : '0 4px 16px rgba(0,0,0,0.95)',
            transform: `translateY(${(1 - wSpring) * 12}px)`,
            opacity: wSpring,
          }}
        >
          {subWhite}
        </div>
        <div
          style={{
            fontSize: 36,
            fontWeight: 900,
            letterSpacing: 1.1,
            whiteSpace: 'nowrap',
            background: `linear-gradient(180deg, ${GOLD_BRIGHT} 0%, ${GOLD} 55%, ${GOLD_DEEP} 100%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            transform: `translateY(${(1 - gSpring) * 14}px) scale(${0.95 + 0.05 * gSpring})`,
            opacity: gSpring,
          }}
        >
          {subGold}
        </div>
      </div>
    </div>
  );
};

/* 60fps 逐帧动态跟随金线胶囊引线: 靶点 (tx, ty) 与胶囊 (px, py) 随零件和镜头同步丝滑运动，绝不脱靶! */
const GoldLeaderPill = ({ track, fallback = [960, 500], offset = [0, -180], text, accent = GOLD, startU = 0.10, endU = 0.96, u, frame, fps, durationInFrames }) => {
  const stF = Math.floor(startU * durationInFrames);
  if (frame < stF) return null;
  const sp = spring({ frame: frame - stF, fps, config: { damping: 15, stiffness: 140 } });
  const endFade = 1 - smoothstep(endU - 0.05, endU, u);
  const vis = sp * endFade;
  if (vis <= 0.02) return null;

  let tx = fallback[0];
  let ty = fallback[1];
  if (Array.isArray(track) && track.length > 0) {
    const idx = Math.max(0, Math.min(track.length - 1, frame));
    const pt = track[idx];
    if (Array.isArray(pt) && pt.length >= 2) {
      tx = pt[0];
      ty = pt[1];
    }
  }
  const px = Math.max(195, Math.min(1725, tx + offset[0]));
  const py = Math.max(110, Math.min(790, ty + offset[1]));

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: vis }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <line
          x1={tx}
          y1={ty}
          x2={tx + (px - tx) * sp}
          y2={ty + (py - ty) * sp}
          stroke={accent}
          strokeWidth={2.2}
        />
        <circle cx={tx} cy={ty} r={5.5} fill={accent} />
        <circle cx={tx} cy={ty} r={10} fill="none" stroke={accent} strokeWidth={1.5} opacity={0.55} />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: px,
          top: py,
          transform: 'translate(-50%, -50%)',
          background: CARD_BG,
          border: `1.8px solid ${accent}`,
          borderRadius: 999,
          padding: '9px 24px',
          color: accent === GOLD ? '#FDE6B8' : '#D1FAE5',
          fontSize: 21,
          fontWeight: 700,
          letterSpacing: 0.8,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </div>
    </div>
  );
};

const CaliperLine = ({ x1, y1, x2, y2, label, color = GOLD, labelOffset = [0, -24], pillW = 240, opacity = 1 }) => {
  if (opacity <= 0.02) return null;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const aLen = 11;
  const head1 = `${x1 + aLen * Math.cos(ang - 0.45)},${y1 + aLen * Math.sin(ang - 0.45)} ${x1},${y1} ${x1 + aLen * Math.cos(ang + 0.45)},${y1 + aLen * Math.sin(ang + 0.45)}`;
  const head2 = `${x2 - aLen * Math.cos(ang - 0.45)},${y2 - aLen * Math.sin(ang - 0.45)} ${x2},${y2} ${x2 - aLen * Math.cos(ang + 0.45)},${y2 - aLen * Math.sin(ang + 0.45)}`;
  const mx = (x1 + x2) / 2 + labelOffset[0];
  const my = (y1 + y2) / 2 + labelOffset[1];

  return (
    <g opacity={opacity}>
      <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={color} strokeWidth={2.8} />
      <polyline points={head1} fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
      <polyline points={head2} fill="none" stroke={color} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={mx - pillW / 2} y={my - 20} width={pillW} height={38} rx={19} fill="rgb(24,18,12)" stroke={color} strokeWidth={1.8} />
      <text x={mx} y={my + 6} fill={color} fontSize={19} fontWeight="800" textAnchor="middle">
        {label}
      </text>
    </g>
  );
};

/* ==================== 8 大 MIM 2D 正交工程图板组件 ==================== */

/* [Shot 02] 三大金属成形方案正误对比 */
const Scene02CompareCards = ({ frame, fps, durationInFrames }) => {
  const cards = [
    {
      title: 'CNC 五轴机加工',
      desc: '90% 钢材削成废屑 · 单件几十分钟太贵',
      ok: false,
      startU: 0.05,
      kind: 'cnc',
    },
    {
      title: '传统粉末压制 (PM)',
      desc: '上下直冲头单向硬压 · 侧孔倒扣脱不了模',
      ok: false,
      startU: 0.28,
      kind: 'pm',
    },
    {
      title: 'MIM 金属注射成形',
      desc: '像注塑一样秒出三维复杂件 · 致密度 98%',
      ok: true,
      startU: 0.52,
      kind: 'mim',
    },
  ];

  return (
    <div style={{ position: 'absolute', left: 140, right: 140, top: 180, display: 'flex', justifyContent: 'space-between', gap: 36 }}>
      {cards.map((c, idx) => {
        const stF = Math.floor(c.startU * durationInFrames);
        const sp = frame >= stF ? spring({ frame: frame - stF, fps, config: { damping: 14, stiffness: 135 } }) : 0;
        const borderCol = c.ok ? GOLD : 'rgba(180, 165, 145, 0.35)';
        return (
          <div
            key={idx}
            style={{
              flex: 1,
              height: 525,
              background: c.ok ? 'linear-gradient(180deg, rgba(46,34,16,0.92), rgba(22,16,10,0.95))' : 'rgba(20, 17, 14, 0.88)',
              border: `2.4px solid ${borderCol}`,
              borderRadius: 20,
              padding: '28px 26px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              transform: `translateY(${(1 - sp) * 32}px) scale(${0.94 + 0.06 * sp})`,
              opacity: sp,
            }}
          >
            <div style={{ color: c.ok ? GOLD_BRIGHT : '#E5E0D8', fontSize: 28, fontWeight: 800 }}>{c.title}</div>
            <svg width={380} height={240} viewBox="0 0 380 240">
              {c.kind === 'cnc' && (
                <>
                  <rect x={85} y={120} width={210} height={70} rx={6} fill="#64748B" />
                  <rect x={175} y={28} width={30} height={82} fill="#CBD5E1" />
                  <polygon points="175,110 205,110 190,132" fill={RED_WARN} />
                  <path d="M 150 118 Q 120 85 95 102" fill="none" stroke={GOLD} strokeWidth={3} strokeDasharray="6 4" />
                  <path d="M 230 118 Q 260 85 285 102" fill="none" stroke={GOLD} strokeWidth={3} strokeDasharray="6 4" />
                  <text x={190} y={218} fill={RED_WARN} fontSize={19} fontWeight="700" textAnchor="middle">内清角与微盲孔刀具进不去</text>
                </>
              )}
              {c.kind === 'pm' && (
                <>
                  <rect x={95} y={40} width={190} height={42} fill="#94A3B8" />
                  <rect x={95} y={158} width={190} height={42} fill="#94A3B8" />
                  <rect x={115} y={86} width={150} height={68} fill="#475569" stroke={RED_WARN} strokeWidth={2.5} />
                  <circle cx={190} cy={120} r={16} fill="#0F172A" stroke={RED_WARN} strokeWidth={3} />
                  <text x={190} y={224} fill={RED_WARN} fontSize={19} fontWeight="700" textAnchor="middle">侧向通孔卡死冲头无法脱模</text>
                </>
              )}
              {c.kind === 'mim' && (
                <>
                  <rect x={70} y={125} width={240} height={54} rx={10} fill={STEEL_LIGHT} />
                  <circle cx={135} cy={108} r={34} fill={STEEL_LIGHT} stroke={GOLD} strokeWidth={3} />
                  <circle cx={135} cy={108} r={13} fill="#14100C" />
                  <rect x={215} y={86} width={78} height={38} rx={6} fill={EMERALD} />
                  <text x={190} y={48} fill={GOLD_BRIGHT} fontSize={20} fontWeight="800" textAnchor="middle">一模多腔 · 复杂异形一步到位</text>
                </>
              )}
            </svg>
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: '#CFC8BE', fontSize: 20, marginBottom: 14 }}>{c.desc}</div>
              <div
                style={{
                  display: 'inline-block',
                  padding: '6px 26px',
                  borderRadius: 999,
                  background: c.ok ? 'rgba(245,184,87,0.2)' : 'rgba(255,107,107,0.15)',
                  border: `2px solid ${c.ok ? GOLD : RED_WARN}`,
                  color: c.ok ? GOLD_BRIGHT : RED_WARN,
                  fontSize: 25,
                  fontWeight: 900,
                }}
              >
                {c.ok ? '✓ 复杂小件量产王' : '✕ 难以量产'}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* [Shot 03] 60:40 黄金体积比喂料微观放大图 */
const Scene03Feedstock = ({ u, frame }) => {
  const coatVis = smoothstep(0.14, 0.48, u);
  const pts = [
    [230, 210], [345, 210], [460, 210],
    [172, 308], [287, 308], [402, 308], [517, 308],
    [230, 406], [345, 406], [460, 406],
  ];
  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 150, height: 640, display: 'flex', gap: 44 }}>
      {/* 左栏: 喂料颗粒内部微观放大断面 */}
      <div style={{ flex: 1.25, background: 'rgba(24,19,14,0.92)', border: `2.4px solid ${GOLD}`, borderRadius: 20, padding: 24 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
          喂料颗粒 (Feedstock) 500 倍正交微观剖面
        </div>
        <svg width={920} height={520} viewBox="0 0 920 520">
          {/* 连续粘结剂基体底盘 */}
          <rect x={105} y={135} width={480} height={345} rx={36} fill="rgba(31, 209, 138, 0.16)" stroke={EMERALD} strokeWidth={2.5} strokeDasharray="8 5" opacity={coatVis} />
          {pts.map(([cx, cy], idx) => (
            <g key={idx}>
              {/* 外层 40% 石蜡+高分子粘结剂润滑包覆膜 */}
              <circle cx={cx} cy={cy} r={54 * (0.6 + 0.4 * coatVis)} fill="rgba(31, 209, 138, 0.42)" opacity={coatVis} />
              {/* 内核 60% 微米级圆球形不锈钢粉 (D50 = 5~15 μm) */}
              <circle cx={cx} cy={cy} r={39} fill="#CBD5E1" stroke="#F8FAFC" strokeWidth={2.5} />
              <circle cx={cx - 11} cy={cy - 11} r={9} fill="#FFFFFF" opacity={0.55} />
            </g>
          ))}

          {/* 原位引线 1: 球形金属粉 */}
          <line x1={460} y1={210} x2={610} y2={175} stroke={GOLD_BRIGHT} strokeWidth={2.5} />
          <circle cx={460} cy={210} r={6} fill={GOLD_BRIGHT} />
          <rect x={605} y={142} width={295} height={68} rx={16} fill="rgb(28,21,13)" stroke={GOLD_BRIGHT} strokeWidth={2} />
          <text x={752} y={171} fill={GOLD_BRIGHT} fontSize={20} fontWeight="900" textAnchor="middle">60% 体积：球形金属粉</text>
          <text x={752} y={197} fill="#E5DEC9" fontSize={16} fontWeight="600" textAnchor="middle">粒径 5～15 微米（比面粉还细）</text>

          {/* 原位引线 2: 塑料粘结剂包覆层 */}
          <line x1={558} y1={308} x2={610} y2={338} stroke={EMERALD} strokeWidth={2.5} opacity={coatVis} />
          <circle cx={558} cy={308} r={6} fill={EMERALD} opacity={coatVis} />
          <rect x={605} y={306} width={295} height={70} rx={16} fill="rgb(14,28,22)" stroke={EMERALD} strokeWidth={2} opacity={coatVis} />
          <text x={752} y={336} fill="#A7F3D0" fontSize={20} fontWeight="900" textAnchor="middle" opacity={coatVis}>40% 体积：石蜡 + 塑料膜</text>
          <text x={752} y={362} fill="#D1FAE5" fontSize={16} fontWeight="600" textAnchor="middle" opacity={coatVis}>包裹润滑钢粉 · 赋予注塑流动性</text>
        </svg>
      </div>

      {/* 右栏: 粉末装载量红绿灯定律 */}
      <div style={{ flex: 0.95, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        {[
          ['金属粉过少 (< 52%)', '颗粒互不挨着 · 烧结直接坍塌变形 ✕', RED_WARN, false],
          ['黄金体积比 (60% : 40%)', '流动性极佳 · 烧结均匀收缩零塌陷 ✓', GOLD_BRIGHT, true],
          ['金属粉过多 (> 68%)', '干涩结团摩擦剧烈 · 直接堵死射嘴 ✕', RED_WARN, false],
        ].map(([title, sub, col, hi], idx) => (
          <div
            key={idx}
            style={{
              background: hi ? 'rgba(46, 33, 14, 0.95)' : 'rgba(20, 17, 14, 0.90)',
              border: `2.2px solid ${col}`,
              borderRadius: 18,
              padding: '26px 28px',
            }}
          >
            <div style={{ color: col, fontSize: 25, fontWeight: 900, marginBottom: 10 }}>{title}</div>
            <div style={{ color: '#F3EFE8', fontSize: 20, fontWeight: 600 }}>{sub}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* [Shot 05] 两步催化脱脂开辟纳米排气通道正交对比 */
const Scene05Debind = ({ u, frame }) => {
  const debindProg = smoothstep(0.18, 0.75, u);
  const pulse = 0.65 + 0.35 * Math.sin(frame * 0.22);
  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 155, height: 635, display: 'flex', gap: 48 }}>
      {/* 左栏反例: 直接高温猛烤炸裂 */}
      <div style={{ flex: 1, background: 'rgba(26,16,16,0.92)', border: `2.2px solid ${RED_WARN}`, borderRadius: 20, padding: 24 }}>
        <div style={{ color: RED_WARN, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 12 }}>
          ✕ 错误做法：直接丢进高温炉猛烤
        </div>
        <svg width={760} height={490} viewBox="0 0 760 490">
          <rect x={150} y={145} width={460} height={240} rx={18} fill="#334155" stroke={RED_WARN} strokeWidth={3.5} />
          {/* 内部气体高压膨胀鼓包与裂纹 */}
          <circle cx={380} cy={265} r={68} fill="rgba(255, 82, 82, 0.32)" />
          <polyline points="380,145 362,215 395,255 352,325 375,385" fill="none" stroke={RED_WARN} strokeWidth={6} />
          <polyline points="245,145 275,220 250,280" fill="none" stroke={RED_WARN} strokeWidth={4.5} />
          <polyline points="515,145 488,228 522,295" fill="none" stroke={RED_WARN} strokeWidth={4.5} />
          <text x={380} y={96} fill="#FF9E9E" fontSize={22} fontWeight="800" textAnchor="middle">🔥 外层封死，内部塑料瞬间气化暴涨</text>
          <text x={380} y={442} fill={RED_WARN} fontSize={24} fontWeight="900" textAnchor="middle">内部气压无处排泄 → 生坯鼓包炸裂报废！</text>
        </svg>
      </div>

      {/* 右栏正解: 120°C 催化酸雾由外向内温和抽脂 */}
      <div style={{ flex: 1, background: 'rgba(24,20,14,0.94)', border: `2.5px solid ${GOLD}`, borderRadius: 20, padding: 24 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 12 }}>
          ✓ 工业标准：120°C 催化酸雾由外向内抽脂
        </div>
        <svg width={760} height={490} viewBox="0 0 760 490">
          {/* 棕坯外框 */}
          <rect x={150} y={145} width={460} height={240} rx={18} fill="#3E3227" stroke={GOLD} strokeWidth={3} />
          {/* 内部残留未脱芯部随时间缩小 (由表及里!) */}
          <rect
            x={150 + 185 * debindProg}
            y={145 + 95 * debindProg}
            width={Math.max(0, 460 - 370 * debindProg)}
            height={Math.max(0, 240 - 190 * debindProg)}
            rx={12}
            fill="#1E293B"
          />
          {/* 连通纳米排气微孔网格示意 + 向上温和排出的气体箭头 */}
          {[215, 295, 380, 465, 545].map((xx) => (
            <g key={xx} opacity={0.35 + 0.65 * debindProg}>
              <line x1={xx} y1={245} x2={xx} y2={82} stroke={EMERALD} strokeWidth={3} strokeDasharray="7 5" />
              <polygon points={`${xx},68 ${xx - 9},86 ${xx + 9},86`} fill={EMERALD} opacity={pulse} />
            </g>
          ))}
          <text x={380} y={48} fill="#A7F3D0" fontSize={21} fontWeight="800" textAnchor="middle">
            ↑ 聚甲醛解聚成气体，顺着连通微孔温和排走
          </text>
          <rect x={145} y={408} width={470} height={54} rx={27} fill="rgb(32,24,12)" stroke={GOLD_BRIGHT} strokeWidth={2} />
          <text x={380} y={442} fill={GOLD_BRIGHT} fontSize={21} fontWeight="800" textAnchor="middle">
            保留 5% 骨架胶托住钢粉 → 变成多孔“棕坯” ✓
          </text>
        </svg>
      </div>
    </div>
  );
};

/* [Shot 07] 1350°C 烧结颈生长与微孔闭合三步正交放大图 */
const Scene07SinterNeck = ({ frame, fps, durationInFrames }) => {
  const stages = [
    {
      title: '① 进炉初期 (600°C)',
      density: '致密度 ≈ 60%',
      desc: '残余 5% 骨架胶挥发净尽 · 钢粉仅点接触',
      mode: 'point',
      st: 0.04,
    },
    {
      title: '② 烧结颈生长 (1150°C)',
      density: '致密度 ≈ 82%',
      desc: '接触点原子热扩散 · 像握手长出“烧结颈”',
      mode: 'neck',
      st: 0.28,
    },
    {
      title: '③ 完全致密化 (1350°C)',
      density: '致密度 98% ✓',
      desc: '颗粒中心互相拉近 · 40% 微孔闭合消失',
      mode: 'dense',
      st: 0.52,
    },
  ];

  return (
    <div style={{ position: 'absolute', left: 120, right: 120, top: 130 }}>
      <div style={{ textAlign: 'center', marginBottom: 22 }}>
        <span
          style={{
            background: 'rgb(36, 24, 12)',
            border: `2px solid ${GOLD}`,
            borderRadius: 999,
            padding: '9px 32px',
            color: GOLD_BRIGHT,
            fontSize: 23,
            fontWeight: 900,
          }}
        >
          关键原理：烧结温度 ≈ 熔点的 85%（1350°C 未化成铁水，靠固态原子扩散缩孔！）
        </span>
      </div>
      <div style={{ display: 'flex', gap: 34 }}>
        {stages.map((s, idx) => {
          const stF = Math.floor(s.st * durationInFrames);
          const sp = frame >= stF ? spring({ frame: frame - stF, fps, config: { damping: 15, stiffness: 135 } }) : 0;
          const isLast = idx === 2;
          return (
            <div
              key={idx}
              style={{
                flex: 1,
                height: 515,
                background: isLast ? 'rgba(40,30,16,0.95)' : 'rgba(22,18,14,0.92)',
                border: `2.4px solid ${isLast ? GOLD_BRIGHT : 'rgba(245,184,87,0.4)'}`,
                borderRadius: 20,
                padding: 24,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'space-between',
                opacity: sp,
                transform: `translateY(${(1 - sp) * 28}px)`,
              }}
            >
              <div style={{ color: isLast ? GOLD_BRIGHT : '#F3EFE8', fontSize: 25, fontWeight: 900 }}>{s.title}</div>
              <svg width={420} height={275} viewBox="0 0 420 275">
                {s.mode === 'point' && (
                  <>
                    {[ [150, 88], [270, 88], [150, 198], [270, 198] ].map(([x, y], k) => (
                      <circle key={k} cx={x} cy={y} r={54} fill="#94A3B8" stroke="#E2E8F0" strokeWidth={2.5} />
                    ))}
                    <text x={210} y={148} fill={RED_WARN} fontSize={18} fontWeight="900" textAnchor="middle">40% 孔隙</text>
                  </>
                )}
                {s.mode === 'neck' && (
                  <>
                    {/* 颗粒间距拉近 + 粗壮烧结颈相连 */}
                    <rect x={165} y={76} width={90} height={36} fill="#CBD5E1" />
                    <rect x={165} y={168} width={90} height={36} fill="#CBD5E1" />
                    <rect x={144} y={95} width={36} height={90} fill="#CBD5E1" />
                    <rect x={240} y={95} width={36} height={90} fill="#CBD5E1" />
                    {[ [162, 94], [258, 94], [162, 186], [258, 186] ].map(([x, y], k) => (
                      <circle key={k} cx={x} cy={y} r={52} fill="#CBD5E1" stroke="#F8FAFC" strokeWidth={2} />
                    ))}
                    <circle cx={210} cy={94} r={16} fill="rgba(255,158,44,0.65)" />
                    <text x={210} y={40} fill={GOLD_BRIGHT} fontSize={19} fontWeight="900" textAnchor="middle">↓ 接触面长出“烧结颈”</text>
                  </>
                )}
                {s.mode === 'dense' && (
                  <>
                    {/* 整体收缩变小但内部 98% 致密实心晶界! */}
                    <rect x={115} y={52} width={190} height={172} rx={22} fill="#E2E8F0" stroke={GOLD_BRIGHT} strokeWidth={3.5} />
                    <line x1={210} y1={54} x2={210} y2={222} stroke="#94A3B8" strokeWidth={2.5} />
                    <line x1={117} y1={138} x2={303} y2={138} stroke="#94A3B8" strokeWidth={2.5} />
                    <circle cx={210} cy={138} r={4} fill="#475569" />
                    <text x={210} y={252} fill={EMERALD} fontSize={20} fontWeight="900" textAnchor="middle">整体等比缩水 · 内部变实心钢！</text>
                  </>
                )}
              </svg>
              <div style={{ textAlign: 'center' }}>
                <div style={{ color: isLast ? EMERALD : GOLD, fontSize: 24, fontWeight: 900, marginBottom: 8 }}>{s.density}</div>
                <div style={{ color: '#D6CFC4', fontSize: 19, fontWeight: 600 }}>{s.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* [Shot 08] 开模放大系数精确公式与双卡尺正交对比 */
const Scene08ShrinkFormula = ({ u }) => {
  const showWarn = smoothstep(0.32, 0.58, u);
  return (
    <div style={{ position: 'absolute', left: 115, right: 115, top: 145, height: 650, display: 'flex', gap: 46 }}>
      {/* 左栏: 24.24mm 模腔生坯 vs 20.00mm 烧结成品 1:1 正交比例双卡尺 */}
      <div style={{ flex: 1.2, background: 'rgba(24,19,14,0.93)', border: `2.4px solid ${GOLD}`, borderRadius: 20, padding: '26px 30px' }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 16 }}>
          线收缩率 S = 17.5% · 模具预放大正交尺寸对比
        </div>
        <svg width={900} height={510} viewBox="0 0 900 510">
          {/* 上方: 放大版模腔/生坯 (24.24mm -> 680px 宽, x=110..790) */}
          <CaliperLine x1={110} y1={78} x2={790} y2={78} label="模具型腔 / 生坯长 L₀ = 24.24 mm" color={GOLD_BRIGHT} labelOffset={[0, 0]} pillW={345} />
          <line x1={110} y1={78} x2={110} y2={132} stroke={GOLD} strokeWidth={1.8} strokeDasharray="5 4" />
          <line x1={790} y1={78} x2={790} y2={132} stroke={GOLD} strokeWidth={1.8} strokeDasharray="5 4" />
          <rect x={110} y={132} width={680} height={86} rx={12} fill="#334155" stroke={GOLD} strokeWidth={2.5} />
          <circle cx={195} cy={175} r={24} fill="#14100C" stroke={GOLD} strokeWidth={2} />
          <text x={475} y={183} fill="#F8FAFC" fontSize={23} fontWeight="800" textAnchor="middle">注射生坯（放大系数 K = 1.2121 倍）</text>

          {/* 向下各向等比收缩斜虚线引导 */}
          <line x1={110} y1={222} x2={170} y2={315} stroke={EMERALD} strokeWidth={2.5} strokeDasharray="7 5" />
          <line x1={790} y1={222} x2={730} y2={315} stroke={EMERALD} strokeWidth={2.5} strokeDasharray="7 5" />
          <text x={450} y={276} fill={EMERALD} fontSize={21} fontWeight="900" textAnchor="middle">↓ 1350°C 烧结线性收缩 17.5%（24.24 × 0.825 = 20.00 mm）↓</text>

          {/* 下方: 100% 烧结成品 (20.00mm -> 560px 宽, x=170..730) */}
          <rect x={170} y={318} width={560} height={72} rx={10} fill={STEEL_LIGHT} stroke={EMERALD} strokeWidth={3} />
          <circle cx={240} cy={354} r={19.8} fill="#14100C" stroke={EMERALD} strokeWidth={2} />
          <text x={475} y={362} fill="#0F172A" fontSize={23} fontWeight="900" textAnchor="middle">致密不锈钢成品（精准命中 20.00 mm ✓）</text>
          <line x1={170} y1={392} x2={170} y2={446} stroke={EMERALD} strokeWidth={1.8} strokeDasharray="5 4" />
          <line x1={730} y1={392} x2={730} y2={446} stroke={EMERALD} strokeWidth={1.8} strokeDasharray="5 4" />
          <CaliperLine x1={170} y1={446} x2={730} y2={446} label="目标成品标准长 L = 20.00 mm" color={EMERALD} labelOffset={[0, 0]} pillW={325} />
        </svg>
      </div>

      {/* 右栏: 正确公式 vs 新手乘 1.175 报废误区 */}
      <div style={{ flex: 0.88, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ background: 'rgba(38, 28, 14, 0.95)', border: `2.5px solid ${GOLD_BRIGHT}`, borderRadius: 20, padding: '30px 32px' }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900, marginBottom: 16 }}>✓ 正确开模放大公式</div>
          <div style={{ color: '#FFFFFF', fontSize: 34, fontWeight: 900, letterSpacing: 1, marginBottom: 16 }}>
            L₀ = L ÷ (1 − S)
          </div>
          <div style={{ color: '#FDE6B8', fontSize: 22, fontWeight: 700, lineHeight: 1.6 }}>
            L₀ = 20 ÷ (1 − 0.175)<br />
            = 20 ÷ 0.825 = <span style={{ color: EMERALD, fontWeight: 900 }}>24.24 mm ✓</span>
          </div>
        </div>

        <div style={{ background: 'rgba(32, 16, 16, 0.94)', border: `2.4px solid ${RED_WARN}`, borderRadius: 20, padding: '28px 32px', opacity: Math.max(0.25, showWarn) }}>
          <div style={{ color: RED_WARN, fontSize: 26, fontWeight: 900, marginBottom: 14 }}>✕ 新手高频算错报废公式</div>
          <div style={{ color: '#FFD6D6', fontSize: 27, fontWeight: 800, marginBottom: 12 }}>
            误算：20 × (1 + 0.175) = 23.50 mm
          </div>
          <div style={{ color: '#F5E0E0', fontSize: 20, fontWeight: 600, lineHeight: 1.55 }}>
            后果：23.50 mm 进炉缩水 17.5% 后只剩 <span style={{ color: RED_WARN, fontWeight: 900 }}>19.39 mm</span>，整批零件短了 0.61 mm 直接报废！
          </div>
        </div>
      </div>
    </div>
  );
};

/* [Shot 09] 1350°C 悬臂 6° 塌腰量角器与氧化铝仿形陶瓷治具正交图 */
const Scene09CeramicSetter = ({ u }) => {
  const angleVis = smoothstep(0.08, 0.35, u);
  const setterVis = smoothstep(0.32, 0.62, u);
  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 150, height: 640, display: 'flex', gap: 46 }}>
      {/* 左栏反例: 悬空裸烧 -> 原位量角器标出 6° 下垂夹角! */}
      <div style={{ flex: 1, background: 'rgba(26,17,16,0.92)', border: `2.2px solid ${RED_WARN}`, borderRadius: 20, padding: 24 }}>
        <div style={{ color: RED_WARN, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          ✕ 悬空裸烧：1350°C 软如豆腐受重力塌腰
        </div>
        <svg width={760} height={500} viewBox="0 0 760 500">
          {/* 底部平板 */}
          <rect x={80} y={380} width={600} height={46} rx={6} fill="#475569" />
          {/* L 型零件底座 + 向下塌弯的悬臂梁! 根部顶点 V=(250, 215) */}
          <rect x={120} y={175} width={130} height={205} rx={8} fill="#94A3B8" stroke="#E2E8F0" strokeWidth={2.5} />
          {/* 下垂悬臂多边形: 根部上沿 (250,175)->(635,248), 下沿 (628,295)->(250,222) */}
          <polygon points="248,175 635,248 626,296 248,223" fill="#94A3B8" stroke={RED_WARN} strokeWidth={3} />

          {/* 原位扇形量角器: 清晰标出水平基准线 (0°) 与塌弯上沿的夹角 δ = 6°! */}
          <g opacity={angleVis}>
            <path d="M 250 175 L 625 175 A 375 375 0 0 1 618 245 Z" fill="rgba(255, 107, 107, 0.22)" />
            <line x1={250} y1={175} x2={650} y2={175} stroke="#FFFFFF" strokeWidth={2.8} strokeDasharray="9 6" />
            <text x={460} y={156} fill="#FFFFFF" fontSize={18} fontWeight="700" textAnchor="middle">原始水平基准线 (0°)</text>
            <path d="M 555 175 A 305 305 0 0 1 549 232" fill="none" stroke={GOLD_BRIGHT} strokeWidth={4} />
            <circle cx={250} cy={175} r={7} fill={GOLD_BRIGHT} />
            <rect x={445} y={76} width={255} height={50} rx={25} fill="rgb(36,16,16)" stroke={GOLD_BRIGHT} strokeWidth={2.2} />
            <text x={572} y={108} fill={GOLD_BRIGHT} fontSize={23} fontWeight="900" textAnchor="middle">重力塌腰角 δ = 6° ✕</text>
          </g>
          <text x={440} y={352} fill={RED_WARN} fontSize={21} fontWeight="800" textAnchor="middle">↓ 悬空无支撑，高温自重拉弯报废</text>
        </svg>
      </div>

      {/* 右栏正解: 氧化铝仿形陶瓷承烧治具稳稳托住 */}
      <div style={{ flex: 1, background: 'rgba(24,20,14,0.94)', border: `2.5px solid ${GOLD}`, borderRadius: 20, padding: 24 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          ✓ 定制氧化铝仿形陶瓷治具：全程托住零变形
        </div>
        <svg width={760} height={500} viewBox="0 0 760 500">
          <rect x={80} y={380} width={600} height={46} rx={6} fill="#475569" />
          {/* 象牙白高纯氧化铝仿形陶瓷托块 (Al2O3) 严丝合缝垫在悬臂正下方! */}
          <g opacity={Math.max(0.25, setterVis)}>
            <rect x={252} y={224} width={378} height={156} rx={8} fill="#EFECE4" stroke={GOLD_BRIGHT} strokeWidth={3} />
            <text x={441} y={295} fill="#292116" fontSize={23} fontWeight="900" textAnchor="middle">99.6% 氧化铝仿形陶瓷托块</text>
            <text x={441} y={328} fill="#52432E" fontSize={18} fontWeight="700" textAnchor="middle">耐温 1700°C 不粘连 · 随零件同步滑移</text>
          </g>
          {/* 笔直零下垂的精钢零件 */}
          <rect x={120} y={175} width={132} height={205} rx={8} fill={STEEL_LIGHT} stroke={EMERALD} strokeWidth={2.8} />
          <rect x={248} y={175} width={384} height={48} rx={6} fill={STEEL_LIGHT} stroke={EMERALD} strokeWidth={2.8} />
          <rect x={260} y={96} width={365} height={50} rx={25} fill="rgb(14,30,22)" stroke={EMERALD} strokeWidth={2.2} />
          <text x={442} y={128} fill="#A7F3D0" fontSize={22} fontWeight="900" textAnchor="middle">出炉平面度 ≤ 0.05 毫米 ✓</text>
        </svg>
      </div>
    </div>
  );
};

/* [Shot 10] MIM 黄金设计窗口与两大禁区矩阵 */
const Scene10DesignMatrix = ({ frame, fps, durationInFrames }) => {
  const sL = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 15, stiffness: 130 } });
  const sR = spring({ frame: Math.max(0, frame - Math.floor(durationInFrames * 0.34)), fps, config: { damping: 15, stiffness: 130 } });

  const goodRows = [
    ['理想壁厚', '0.5 ～ 4.0 毫米（壁厚均匀最防缩孔）✓'],
    ['理想单重', '0.1 ～ 50 克（手机铰链/表扣/手术钳首选）✓'],
    ['尺寸精度', '烧结公差 ±0.3% · 关键孔精整达 ±0.01 mm ✓'],
  ];
  const badRows = [
    ['壁厚 > 8 毫米大厚块', '内部粘结剂排不出气 · 必鼓包开裂 ✕'],
    ['年需求 < 5,000 件', '精密多腔模具数万元 · 小批量摊不起模费 ✕'],
  ];

  return (
    <div style={{ position: 'absolute', left: 130, right: 130, top: 175, display: 'flex', gap: 44 }}>
      <div
        style={{
          flex: 1.12,
          background: 'rgba(30, 23, 14, 0.93)',
          border: `2.4px solid ${GOLD}`,
          borderRadius: 20,
          padding: '28px 34px',
          opacity: sL,
          transform: `translateY(${(1 - sL) * 26}px)`,
        }}
      >
        <div style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, marginBottom: 24 }}>
          MIM 黄金设计窗口：越复杂越省钱 ✓
        </div>
        {goodRows.map(([k, v], idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '18px 20px',
              marginBottom: 14,
              borderRadius: 12,
              background: 'rgba(245, 184, 87, 0.10)',
              border: '1px solid rgba(245, 184, 87, 0.32)',
            }}
          >
            <span style={{ color: '#FFF', fontSize: 23, fontWeight: 800 }}>{k}</span>
            <span style={{ color: GOLD_BRIGHT, fontSize: 20, fontWeight: 700 }}>{v}</span>
          </div>
        ))}
      </div>

      <div
        style={{
          flex: 1,
          background: 'rgba(20, 17, 15, 0.91)',
          border: '2px solid rgba(255, 107, 107, 0.52)',
          borderRadius: 20,
          padding: '28px 34px',
          opacity: sR,
          transform: `translateY(${(1 - sR) * 26}px)`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ color: RED_WARN, fontSize: 30, fontWeight: 900, marginBottom: 24 }}>
            MIM 两大绝对禁区：踩中必亏 ✕
          </div>
          {badRows.map(([k, v], idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '18px 20px',
                marginBottom: 14,
                borderRadius: 12,
                background: 'rgba(255, 107, 107, 0.08)',
                border: '1px solid rgba(255, 107, 107, 0.28)',
              }}
            >
              <span style={{ color: '#E5E0D8', fontSize: 22, fontWeight: 800 }}>{k}</span>
              <span style={{ color: RED_WARN, fontSize: 19, fontWeight: 700 }}>{v}</span>
            </div>
          ))}
        </div>
        <div
          style={{
            padding: '14px 20px',
            borderRadius: 12,
            background: 'rgba(245,184,87,0.12)',
            border: `1.5px solid ${GOLD}`,
            color: '#FDE6B8',
            fontSize: 19,
            fontWeight: 700,
          }}
        >
          💡 工程师秘籍：把厚实部位掏出“减重工艺槽”，既省钢粉又让催化脱脂提速一倍！
        </div>
      </div>
    </div>
  );
};

/* [Shot 12] 片尾高收藏 7 条 MIM 核心速查总表 */
const Scene12SummaryTable = ({ frame, fps }) => {
  const rows = [
    ['最佳定位', '指甲盖至掌心大小（0.1～50g）、五轴难加工且冲压脱不了模的三维复杂金属件'],
    ['喂料配方', '5～15μm 球形金属粉 + 石蜡/高分子粘结剂，按 60% : 40% 黄金体积比混炼造粒'],
    ['注射生坯', '160～190°C 射入预放大模腔，几秒冷却顶出“生坯”（尺寸比成品大 ~21%）'],
    ['两步脱脂', '严禁直接高温猛烤！先用 120°C 催化酸雾由外向内抽走九成塑料开辟排气微孔'],
    ['高温烧结', '1350～1380°C 真空炉固态原子扩散长出“烧结颈”，各向缩水 15%～20%，致密度达 98%'],
    ['开模公式', '型腔尺寸 L₀ = 目标尺寸 L ÷ (1 − 收缩率 S)，悬空薄壁需配氧化铝陶瓷承烧治具防塌腰'],
    ['设计红线', '最佳均匀壁厚 0.5～4.0 mm（禁超 8 mm）；公差 ±0.3%，年产 > 1 万件最具成本优势'],
  ];

  return (
    <div style={{ position: 'absolute', left: 155, right: 155, top: 118 }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 22, letterSpacing: 2 }}>
        MIM 金属粉末注射成形 · 选型与开模必看速查表（建议截图收藏）
      </div>
      <div
        style={{
          background: 'rgba(20, 16, 12, 0.93)',
          border: `2px solid ${CARD_BORDER}`,
          borderRadius: 18,
          overflow: 'hidden',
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
                padding: '17px 32px',
                borderBottom: idx < rows.length - 1 ? '1px solid rgba(245, 184, 87, 0.18)' : 'none',
                background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
                opacity: sp,
                transform: `translateX(${(1 - sp) * -20}px)`,
              }}
            >
              <div style={{ width: 190, color: GOLD, fontSize: 23, fontWeight: 900, flexShrink: 0 }}>{k}</div>
              <div style={{ color: '#F3EFE8', fontSize: 21, fontWeight: 600 }}>{v}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ==================== 主入口组件 ==================== */
export const ShotScene = ({
  shotId = 'shot01',
  mode = '3d',
  chapter = 0,
  chapterTitle = '',
  subWhite = '',
  subGold = '',
  goldStartU = 0.45,
  anchors = {},
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const u = frame / Math.max(1, durationInFrames - 1);
  const fadeIn = smoothstep(0.0, 0.04, u);
  const fadeOut = 1 - smoothstep(0.95, 1.0, u);
  const masterVis = fadeIn * fadeOut;

  const is3D = mode === '3d';
  const a = anchors[shotId] || {};

  return (
    <AbsoluteFill
      style={{
        backgroundColor: '#000000',
        fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", sans-serif',
        overflow: 'hidden',
      }}
    >
      {!is3D && <StarDustBackground frame={frame} />}

      {!is3D && (
        <div style={{ position: 'absolute', inset: 0, opacity: masterVis }}>
          {mode === '2d_cards_compare' && <Scene02CompareCards frame={frame} fps={fps} durationInFrames={durationInFrames} />}
          {mode === '2d_ortho_feedstock' && <Scene03Feedstock u={u} frame={frame} />}
          {mode === '2d_ortho_debind' && <Scene05Debind u={u} frame={frame} />}
          {mode === '2d_ortho_sinter_neck' && <Scene07SinterNeck frame={frame} fps={fps} durationInFrames={durationInFrames} />}
          {mode === '2d_ortho_shrink_formula' && <Scene08ShrinkFormula u={u} />}
          {mode === '2d_ortho_ceramic_setter' && <Scene09CeramicSetter u={u} />}
          {mode === '2d_design_matrix' && <Scene10DesignMatrix frame={frame} fps={fps} durationInFrames={durationInFrames} />}
          {mode === '2d_summary_table' && <Scene12SummaryTable frame={frame} fps={fps} />}
        </div>
      )}

      {/* 4 个 3D 光追镜头专属 Blender 60fps 逐帧动态跟随金线胶囊标注 */}
      {shotId === 'shot01' && (
        <>
          <GoldLeaderPill
            track={a.gear_hub} fallback={[820, 390]} offset={[-310, -135]}
            text="双联微细外齿 + 内十字花键孔" accent={GOLD}
            startU={0.08} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.cantilever} fallback={[1100, 460]} offset={[310, -145]}
            text="异形双耳悬臂卡爪（五轴难掏 / 冲压难脱）" accent={GOLD}
            startU={0.22} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.steel_base} fallback={[980, 650]} offset={[335, 35]}
            text="17-4PH 高强不锈钢 · 致密度 98%" accent={EMERALD}
            startU={0.38} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot04' && (
        <>
          <GoldLeaderPill
            track={a.nozzle} fallback={[960, 160]} offset={[390, 45]}
            text="180°C 主流道高压注入金属喂料" accent={GOLD}
            startU={0.05} endU={0.54} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          {u >= 0.46 && (
            <GoldLeaderPill
              track={a.green_part} fallback={[860, 680]} offset={[-390, -135]}
              text="顶出“生坯”（尺寸预放大 1.212 倍！）" accent={EMERALD}
              startU={0.46} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
            />
          )}
          {u >= 0.62 && (
            <GoldLeaderPill
              track={a.ej_pin} fallback={[1080, 760]} offset={[385, -75]}
              text="退足 68mm 安全距离后平稳顶出" accent={GOLD}
              startU={0.62} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
            />
          )}
        </>
      )}

      {shotId === 'shot06' && (
        <>
          <GoldLeaderPill
            track={a.green} fallback={[430, 355]} offset={[-15, -155]}
            text="① 注射生坯（121.2% 放大尺寸）" accent={GOLD}
            startU={0.08} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.brown} fallback={[935, 350]} offset={[0, -215]}
            text="② 脱脂棕坯（抽走塑料满身微孔）" accent={GOLD}
            startU={0.24} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.sinter} fallback={[1450, 378]} offset={[15, -155]}
            text="③ 1350°C 烧结精钢（缩水 17.5% ✓）" accent={EMERALD}
            startU={0.42} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot11' && (
        <>
          <GoldLeaderPill
            track={a.st1} fallback={[390, 375]} offset={[-10, -155]}
            text="① 混炼喂料 (60:40)" accent={GOLD}
            startU={0.06} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.st2} fallback={[755, 430]} offset={[0, -225]}
            text="② 注塑放大生坯" accent={GOLD}
            startU={0.18} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.st3} fallback={[1120, 430]} offset={[0, -155]}
            text="③ 催化脱脂棕坯" accent={GOLD}
            startU={0.30} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.st4} fallback={[1492, 448]} offset={[10, -225]}
            text="④ 1350°C 烧结致密精钢 ✓" accent={EMERALD}
            startU={0.44} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      <ChapterIndicator
        chapter={chapter}
        chapterTitle={chapterTitle}
        isOrtho={mode.startsWith('2d_ortho')}
        opacity={masterVis}
      />

      <DualToneSubtitle
        subWhite={subWhite}
        subGold={subGold}
        goldStartU={goldStartU}
        is3D={is3D}
        frame={frame}
        fps={fps}
        durationInFrames={durationInFrames}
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
      defaultProps={{ shotId: 'shot02', mode: '2d_cards_compare' }}
      calculateMetadata={({ props }) => ({
        durationInFrames: props.durationInFrames || 600,
        fps: 60,
        width: 1920,
        height: 1080,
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
import { renderMedia, selectComposition } from '@remotion/renderer';

const [manifestPath, anchorsPath, outDir] = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
const anchors = fs.existsSync(anchorsPath) ? JSON.parse(fs.readFileSync(anchorsPath, 'utf-8')) : {};
fs.mkdirSync(outDir, { recursive: true });

const cpuCount = Math.min(8, Math.max(4, os.cpus().length - 2));
console.log(`⚛️ [Remotion EP03] Bundling @指尖3D MIM Obsidian-Gold Engine (concurrency=${cpuCount})...`);
const bundleLocation = await bundle({
  entryPoint: path.resolve('./src/index.jsx'),
  webpackOverride: (cfg) => cfg,
});

for (const rec of manifest.shots) {
  const sid = rec.id;
  const is3D = rec.mode === '3d';
  const ext = is3D ? 'mov' : 'mp4';
  const finalOut = path.join(outDir, `${sid}_${is3D ? 'overlay.mov' : '2d.mp4'}`);
  if (fs.existsSync(finalOut) && fs.statSync(finalOut).size > 500_000) {
    console.log(`  [Remotion Cached] ${sid} (${(fs.statSync(finalOut).size / 1024 / 1024).toFixed(1)} MB)`);
    continue;
  }

  const tmpOut = `/content/_ep03_rem_${sid}.${ext}`;
  const inputProps = {
    shotId: sid,
    mode: rec.mode,
    chapter: rec.chapter || 0,
    chapterTitle: rec.chapter_title || '',
    subWhite: rec.sub_white || '',
    subGold: rec.sub_gold || '',
    goldStartU: rec.gold_start_u || 0.45,
    durationInFrames: rec.frames,
    anchors,
  };

  const t0 = Date.now();
  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'ShotScene',
    inputProps,
    chromiumOptions: { enableMultiProcessOnLinux: true },
  });

  if (is3D) {
    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: 'prores',
      proresProfile: '4444',
      imageFormat: 'jpeg',
      jpegQuality: 97,
      outputLocation: tmpOut,
      inputProps,
      concurrency: cpuCount,
      chromiumOptions: { enableMultiProcessOnLinux: true },
      logLevel: 'warn',
    });
  } else {
    await renderMedia({
      composition,
      serveUrl: bundleLocation,
      codec: 'h264',
      crf: 15,
      pixelFormat: 'yuv420p',
      imageFormat: 'jpeg',
      jpegQuality: 96,
      outputLocation: tmpOut,
      inputProps,
      concurrency: cpuCount,
      chromiumOptions: { enableMultiProcessOnLinux: true },
      logLevel: 'warn',
    });
  }

  fs.copyFileSync(tmpOut, finalOut);
  fs.unlinkSync(tmpOut);
  const dt = (Date.now() - t0) / 1000;
  console.log(`  ✅ [Remotion] ${sid} [${rec.mode}] (${rec.frames}f) -> ${(fs.statSync(finalOut).size / 1024 / 1024).toFixed(1)} MB in ${dt.toFixed(1)}s`);
}
'''


def main(manifest_path: str, anchors_path: str, out_dir: str):
    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    nm_link = os.path.join(REMOTION_APP, "node_modules")
    if not os.path.exists(nm_link):
        os.symlink("/content/remotion_env/app/node_modules", nm_link)

    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep03.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    t0 = time.time()
    subprocess.check_call([f"{NODE_BIN}/node", mjs_p, manifest_path, anchors_path, out_dir], cwd=REMOTION_APP, env=env)
    print(f"🎉 Remotion EP03 全部 12 镜 2D 正交图板与 3D 标注渲染完成 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
