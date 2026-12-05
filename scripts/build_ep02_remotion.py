#!/usr/bin/env python3
"""
EP02 《双色注塑模具原理》: 对标《@指尖3D》黑金工业暗调美学 Remotion 4.x 渲染引擎
- 对 7 个 2D 正交工程图板镜头 (shot03,05,07,08,09,10,12): 直接渲染 1080p60 H.264 独立成片分镜
- 对 5 个 3D 光追机械镜头 (shot01,02,04,06,11): 读取 Blender 导出的真实 3D 锚点 anchors_2d.json，渲染金线胶囊引线 + 白金双色大字幕叠层
"""
import json
import os
import shutil
import subprocess
import sys
import time

REMOTION_APP = "/content/remotion_env/app_ep02"
NODE_BIN = "/content/remotion_env/node/bin"

SHOT_SCENE_JSX = r'''import React, { useMemo } from 'react';
import {
  AbsoluteFill,
  interpolate,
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
const CARD_BG = 'rgb(24, 19, 14)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.62)';

/* 漂浮黑金星尘背景 (仅用于 2D 正交图板镜头，1:1 复刻 @指尖3D 星空暗场) */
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

/* 右上角 @指尖3D 同款章节进度圆点与标题 */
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

/* 底部居中 @指尖3D 标志性白金双色大字幕 (采用独立黑金圆角底座，3D 抠像零黑边光晕!) */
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
        paddingBottom: 24,
        opacity: masterVis,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background: is3D ? 'rgb(20, 16, 12)' : 'transparent',
          border: is3D ? '1.6px solid rgba(245, 184, 87, 0.42)' : 'none',
          borderRadius: 20,
          padding: is3D ? '12px 42px 14px 42px' : '0',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <div
          style={{
            color: '#F5F2EB',
            fontSize: 34,
            fontWeight: 800,
            letterSpacing: 1.2,
            textShadow: is3D ? 'none' : '0 4px 16px rgba(0,0,0,0.95)',
            transform: `translateY(${(1 - wSpring) * 14}px)`,
            opacity: wSpring,
          }}
        >
          {subWhite}
        </div>
        <div
          style={{
            fontSize: 41,
            fontWeight: 900,
            letterSpacing: 1.4,
            background: `linear-gradient(180deg, ${GOLD_BRIGHT} 0%, ${GOLD} 55%, ${GOLD_DEEP} 100%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            transform: `translateY(${(1 - gSpring) * 16}px) scale(${0.95 + 0.05 * gSpring})`,
            opacity: gSpring,
          }}
        >
          {subGold}
        </div>
      </div>
    </div>
  );
};

/* @指尖3D 同款细金线圆角胶囊引线标注 */
const GoldLeaderPill = ({ tx, ty, px, py, text, accent = GOLD, startU = 0.12, u, frame, fps, durationInFrames }) => {
  const stF = Math.floor(startU * durationInFrames);
  if (frame < stF) return null;
  const sp = spring({ frame: frame - stF, fps, config: { damping: 15, stiffness: 140 } });
  const endFade = 1 - smoothstep(0.93, 0.99, u);
  const vis = sp * endFade;
  if (vis <= 0.02) return null;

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
          fontSize: 22,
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

/* 工程双箭头尺寸卡尺组件 */
const CaliperLine = ({ x1, y1, x2, y2, label, color = GOLD, labelOffset = [0, -24], pillW = 204, opacity = 1 }) => {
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

/* ==================== 7 大 2D 正交工程图板组件 ==================== */

/* [Shot 03] 三种方案 ✓/✕ 正误对比卡片 (对标参考片 00:21) */
const Scene03CompareCards = ({ u, frame, fps, durationInFrames }) => {
  const cards = [
    {
      title: '后期涂胶水粘',
      desc: '胶层老化易开胶 · 边缘溢胶难看',
      ok: false,
      startU: 0.06,
      kind: 'glue',
    },
    {
      title: '单腔同时挤两种料',
      desc: '软硬料在腔内乱串 · 直接混色报废',
      ok: false,
      startU: 0.28,
      kind: 'mix',
    },
    {
      title: '双色模：分两腔先后射',
      desc: '先射硬骨架 · 换腔趁热直接包软胶',
      ok: true,
      startU: 0.52,
      kind: '2k',
    },
  ];

  return (
    <div style={{ position: 'absolute', left: 150, right: 150, top: 185, display: 'flex', justifyContent: 'space-between', gap: 36 }}>
      {cards.map((c, idx) => {
        const stF = Math.floor(c.startU * durationInFrames);
        const sp = frame >= stF ? spring({ frame: frame - stF, fps, config: { damping: 14, stiffness: 135 } }) : 0;
        const borderCol = c.ok ? GOLD : 'rgba(180, 165, 145, 0.35)';
        return (
          <div
            key={idx}
            style={{
              flex: 1,
              height: 520,
              background: c.ok ? 'linear-gradient(180deg, rgba(46,34,16,0.92), rgba(22,16,10,0.95))' : 'rgba(20, 17, 14, 0.88)',
              border: `2.4px solid ${borderCol}`,
              borderRadius: 20,
              padding: '28px 26px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              boxShadow: c.ok ? '0 0 36px rgba(245,184,87,0.22)' : '0 12px 30px rgba(0,0,0,0.6)',
              transform: `translateY(${(1 - sp) * 32}px) scale(${0.94 + 0.06 * sp})`,
              opacity: sp,
            }}
          >
            <div style={{ color: c.ok ? GOLD_BRIGHT : '#E5E0D8', fontSize: 28, fontWeight: 800 }}>{c.title}</div>
            <svg width={380} height={240} viewBox="0 0 380 240">
              {c.kind === 'glue' && (
                <>
                  <rect x={65} y={130} width={250} height={58} rx={8} fill="#D4A459" />
                  <path d="M 65 112 Q 190 72 315 92 L 315 116 Q 190 98 65 126 Z" fill={EMERALD} />
                  <line x1={70} y1={127} x2={310} y2={122} stroke={RED_WARN} strokeWidth={4} strokeDasharray="8 6" />
                  <text x={190} y={56} fill={RED_WARN} fontSize={20} fontWeight="700" textAnchor="middle">↑ 受力拉扯即脱胶裂开</text>
                </>
              )}
              {c.kind === 'mix' && (
                <>
                  <rect x={55} y={50} width={270} height={140} rx={12} fill="#26221E" stroke="#6E6459" strokeWidth={3} />
                  <path d="M 70 65 C 150 65, 140 175, 220 175 L 70 175 Z" fill="#D4A459" opacity={0.9} />
                  <path d="M 160 65 C 220 120, 140 130, 310 175 L 310 65 Z" fill={EMERALD} opacity={0.85} />
                  <text x={190} y={128} fill="#FFF" fontSize={22} fontWeight="800" textAnchor="middle">分界失控串色</text>
                </>
              )}
              {c.kind === '2k' && (
                <>
                  <rect x={60} y={115} width={260} height={68} rx={8} fill="#E0B060" />
                  <rect x={95} y={76} width={190} height={42} rx={8} fill={EMERALD} />
                  {/* 燕尾暗扣 */}
                  <polygon points="135,118 155,118 164,148 126,148" fill={EMERALD} />
                  <polygon points="225,118 245,118 254,148 216,148" fill={EMERALD} />
                  <text x={190} y={50} fill={GOLD_BRIGHT} fontSize={20} fontWeight="800" textAnchor="middle">热熔 + 暗扣长成一体</text>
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
                  fontSize: 26,
                  fontWeight: 900,
                }}
              >
                {c.ok ? '✓ 工业标准方案' : '✕ 不可行'}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* [Shot 05] 第 1 射正交放大剖面: 凹模凸台故意占住软胶位 */
const Scene05OrthoShot1 = ({ u }) => {
  const fillProg = smoothstep(0.18, 0.58, u);
  return (
    <div style={{ position: 'absolute', left: 260, top: 150, width: 1400, height: 640 }}>
      <svg width={1400} height={640} viewBox="0 0 1400 640">
        {/* 上方定模凹模钢块 */}
        <path
          d="M 180 60 L 1220 60 L 1220 430 L 1020 430 L 1020 220 L 890 220 L 890 285 L 510 285 L 510 220 L 380 220 L 380 430 L 180 430 Z"
          fill="#2D2823"
          stroke="#8C7A65"
          strokeWidth={3}
        />
        {/* 高亮标出凹模特意凸出的“占坑凸台” */}
        <rect
          x={510}
          y={220}
          width={380}
          height={65}
          fill="rgba(245, 184, 87, 0.26)"
          stroke={GOLD}
          strokeWidth={3}
          strokeDasharray="9 5"
        />
        <text x={700} y={260} fill={GOLD_BRIGHT} fontSize={23} fontWeight="800" textAnchor="middle">
          凹模占坑凸台（先把第 2 枪软胶位置占住）
        </text>

        {/* 下方动模凸模仁 */}
        <path
          d="M 180 435 L 450 435 L 450 355 L 950 355 L 950 435 L 1220 435 L 1220 560 L 180 560 Z"
          fill="#4A433B"
          stroke="#A3927E"
          strokeWidth={3}
        />
        <text x={700} y={505} fill="#E5DEC9" fontSize={24} fontWeight="700" textAnchor="middle">
          旋转凸模仁（第 1 射后硬壳紧抱在它上面走）
        </text>

        {/* 第一射金色硬胶熔体动态填充 */}
        <g opacity={fillProg}>
          {/* 左右侧壁 + 顶板骨架 (留出燕尾孔) */}
          <rect x={382} y={222} width={66} height={208} fill="#E5AE52" />
          <rect x={952} y={222} width={66} height={208} fill="#E5AE52" />
          <rect x={448} y={222} width={62} height={131} fill="#E5AE52" />
          <rect x={890} y={222} width={62} height={131} fill="#E5AE52" />
          <rect x={510} y={287} width={380} height={66} fill="#E5AE52" />
          {/* 预留倒扣暗孔 (深色空槽) */}
          {[580, 700, 820].map((cx) => (
            <g key={cx}>
              <rect x={cx - 11} y={287} width={22} height={36} fill="#1B1612" />
              <rect x={cx - 22} y={321} width={44} height={22} fill="#1B1612" />
            </g>
          ))}
        </g>

        {/* 1号热嘴流道 */}
        <rect x={466} y={60} width={26} height={162} fill={fillProg > 0.05 ? '#F7C66C' : '#181410'} />
        <text x={479} y={42} fill={GOLD} fontSize={21} fontWeight="800" textAnchor="middle">
          ↓ 1号射嘴（注硬塑料）
        </text>

        {/* 右侧原位引线说明 */}
        <line x1={835} y1={332} x2={1085} y2={332} stroke={GOLD} strokeWidth={2.2} />
        <circle cx={835} cy={332} r={5} fill={GOLD} />
        <rect x={1085} y={308} width={285} height={46} rx={23} fill="rgb(24,18,12)" stroke={GOLD} strokeWidth={1.8} />
        <text x={1228} y={338} fill={GOLD_BRIGHT} fontSize={20} fontWeight="700" textAnchor="middle">
          同步留好底部倒扣暗孔
        </text>
      </svg>
    </div>
  );
};

/* [Shot 07] 两腔高度差 2.5 毫米并排正交剖面对比 (对标参考片 01:57) */
const Scene07DepthDiff = ({ u }) => {
  const softProg = smoothstep(0.32, 0.72, u);
  return (
    <div style={{ position: 'absolute', left: 110, top: 155, width: 1700, height: 640, display: 'flex', gap: 50 }}>
      {/* 左栏: 第 1 腔 (浅腔 8.0mm) */}
      <div style={{ flex: 1, background: 'rgba(22,18,14,0.9)', border: '2px solid rgba(200,175,140,0.38)', borderRadius: 20, padding: 22 }}>
        <div style={{ color: '#E5DEC9', fontSize: 27, fontWeight: 800, textAlign: 'center', marginBottom: 10 }}>
          第 1 腔（浅腔）：只射硬骨架
        </div>
        <svg width={760} height={500} viewBox="0 0 760 500">
          <path d="M 55 50 L 705 50 L 705 360 L 545 360 L 545 230 L 165 230 L 165 360 L 55 360 Z" fill="#2D2823" stroke="#857562" strokeWidth={2.5} />
          <rect x={165} y={232} width={380} height={126} rx={4} fill="#E5AE52" />
          <rect x={55} y={360} width={650} height={95} fill="#4A433B" stroke="#9E8E7A" strokeWidth={2.5} />
          <line x1={545} y1={232} x2={645} y2={232} stroke="#E5DEC9" strokeWidth={1.6} strokeDasharray="5 4" />
          <CaliperLine x1={635} y1={232} x2={635} y2={358} label="腔深 8.0 毫米" color="#E5DEC9" labelOffset={[-5, 0]} pillW={168} />
          <text x={345} y={305} fill="#1E160C" fontSize={23} fontWeight="900" textAnchor="middle">硬塑料骨架（严丝合缝贴顶）</text>
        </svg>
      </div>

      {/* 右栏: 第 2 腔 (扩深腔 10.5mm, 多出 2.5mm 软胶层!) */}
      <div style={{ flex: 1, background: 'rgba(32,25,15,0.94)', border: `2.5px solid ${GOLD}`, borderRadius: 20, padding: 22, boxShadow: '0 0 34px rgba(245,184,87,0.18)' }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 800, textAlign: 'center', marginBottom: 10 }}>
          第 2 腔（深腔）：挖深 2.5 毫米包软胶
        </div>
        <svg width={760} height={500} viewBox="0 0 760 500">
          {/* 腔顶从 y=230 向上挖深至 y=156 (74px 放大高度 = 2.5mm!) */}
          <path d="M 55 50 L 705 50 L 705 360 L 560 360 L 560 230 L 515 230 L 515 156 L 245 156 L 245 230 L 200 230 L 200 360 L 55 360 Z" fill="#2D2823" stroke={GOLD} strokeWidth={2.5} />
          <rect x={200} y={232} width={360} height={126} rx={4} fill="#E5AE52" />
          {/* 2.5mm 空隙虚线与动态充入的翠绿软胶 */}
          <rect x={247} y={158} width={266} height={74} fill="rgba(31, 209, 138, 0.16)" stroke={EMERALD} strokeWidth={2} strokeDasharray="7 5" />
          <rect x={247} y={158} width={266 * softProg} height={74} fill={EMERALD} />
          <rect x={368} y={50} width={24} height={108} fill={softProg > 0.02 ? EMERALD : '#181410'} />
          <text x={380} y={38} fill={EMERALD} fontSize={20} fontWeight="800" textAnchor="middle">↓ 2号射嘴注入软胶</text>

          <rect x={55} y={360} width={650} height={95} fill="#4A433B" stroke="#9E8E7A" strokeWidth={2.5} />

          {/* 原位高度差双卡尺: 左右两侧独立拉出引线，与中间胶腔 100% 零遮挡! */}
          <line x1={115} y1={156} x2={245} y2={156} stroke={GOLD_BRIGHT} strokeWidth={1.6} strokeDasharray="5 4" />
          <line x1={515} y1={156} x2={645} y2={156} stroke={EMERALD} strokeWidth={1.8} strokeDasharray="5 4" />
          <line x1={515} y1={232} x2={645} y2={232} stroke={GOLD} strokeWidth={1.8} strokeDasharray="5 4" />
          <CaliperLine x1={630} y1={156} x2={630} y2={232} label="多让出 2.5 毫米" color={EMERALD} labelOffset={[-4, 0]} pillW={180} />
          <CaliperLine x1={125} y1={156} x2={125} y2={358} label="总深 10.5 毫米" color={GOLD_BRIGHT} labelOffset={[2, 42]} pillW={174} />
          <text x={380} y={203} fill="#06281B" fontSize={21} fontWeight="900" textAnchor="middle" opacity={softProg}>
            软橡胶顺缝包覆层 (2.5 mm)
          </text>
        </svg>
      </div>
    </div>
  );
};

/* [Shot 08] 热熔粘合 + 底部 T 型倒扣暗铆钉正交放大图 */
const Scene08Interlock = ({ u, frame }) => {
  const fillU = smoothstep(0.12, 0.55, u);
  const glowOp = 0.55 + 0.45 * Math.sin(frame * 0.18);
  return (
    <div style={{ position: 'absolute', left: 240, top: 150, width: 1440, height: 640 }}>
      <svg width={1440} height={640} viewBox="0 0 1440 640">
        {/* 下层硬胶骨架 (带 3 座 T 型倒扣暗孔) */}
        <rect x={220} y={270} width={920} height={250} rx={12} fill="#DFA94E" stroke="#F8D58B" strokeWidth={2.5} />
        {[410, 680, 950].map((cx) => (
          <g key={cx}>
            <rect x={cx - 26} y={268} width={52} height={95} fill="#17130F" />
            <rect x={cx - 64} y={358} width={128} height={68} rx={6} fill="#17130F" />
            {/* 软胶灌入形成 T 型倒扣铆钉 */}
            <g opacity={fillU}>
              <rect x={cx - 24} y={268} width={48} height={95 * fillU} fill={EMERALD} />
              {fillU > 0.55 && (
                <rect
                  x={cx - 62 * smoothstep(0.55, 0.95, fillU)}
                  y={358}
                  width={124 * smoothstep(0.55, 0.95, fillU)}
                  height={66}
                  rx={6}
                  fill={EMERALD}
                />
              )}
            </g>
          </g>
        ))}

        {/* 上层软胶包覆层 */}
        <rect x={220} y={140} width={920} height={132} rx={14} fill={EMERALD} opacity={Math.max(0.25, fillU)} />

        {/* 接触面余温热熔发光波带 */}
        <line
          x1={224}
          y1={270}
          x2={1136}
          y2={270}
          stroke="#FF9F2E"
          strokeWidth={10}
          opacity={glowOp * smoothstep(0.08, 0.3, u)}
        />

        {/* 向上抗拔箭头 */}
        {u > 0.55 && [410, 680, 950].map((cx) => (
          <g key={cx} opacity={smoothstep(0.55, 0.72, u)}>
            <line x1={cx} y1={122} x2={cx} y2={62} stroke={GOLD_BRIGHT} strokeWidth={4} />
            <polygon points={`${cx},48 ${cx - 11},68 ${cx + 11},68`} fill={GOLD_BRIGHT} />
          </g>
        ))}

        {/* 原位双保险标注 */}
        <line x1={1140} y1={270} x2={1210} y2={215} stroke="#FFAE42" strokeWidth={2.5} />
        <circle cx={1140} cy={270} r={6} fill="#FFAE42" />
        <rect x={1010} y={168} width={410} height={50} rx={25} fill="rgb(24,18,12)" stroke="#FFAE42" strokeWidth={2} />
        <text x={1215} y={200} fill="#FFD596" fontSize={21} fontWeight="800" textAnchor="middle">
          ① 表面：趁余温分子热熔粘牢
        </text>

        <line x1={1014} y1={392} x2={1160} y2={455} stroke={EMERALD} strokeWidth={2.5} />
        <circle cx={1014} cy={392} r={6} fill={EMERALD} />
        <rect x={990} y={445} width={435} height={52} rx={26} fill="rgb(24,18,12)" stroke={EMERALD} strokeWidth={2} />
        <text x={1208} y={478} fill="#A7F3D0" fontSize={21} fontWeight="800" textAnchor="middle">
          ② 暗孔：撑开成倒扣铆钉 · 硬拽不脱 ✓
        </text>

        <text x={680} y={488} fill="#2A1C08" fontSize={25} fontWeight="900" textAnchor="middle">
          第一射硬塑料骨架 (PC / ABS)
        </text>
      </svg>
    </div>
  );
};

/* [Shot 09] 核心角度痛点终结者: 5° 封胶斜角 + 0.1 毫米过盈压紧带无透视放大正交图! */
const Scene09SealAngle = ({ u, frame }) => {
  const angleVis = smoothstep(0.06, 0.24, u);
  const crushVis = smoothstep(0.36, 0.56, u);
  const meltVis = smoothstep(0.54, 0.80, u);
  const pulse = 0.7 + 0.3 * Math.sin(frame * 0.2);

  /*
    关键几何顶点 (放大 25 倍正交断面，绝无盲猜!):
    硬胶封胶台阶底角顶点 V = (720, 520)
    竖直开合模基准线: (720, 520) -> (720, 155)  (正上方 0°)
    硬胶 5° 封胶斜面 (示意放大为 15° 视觉倾角以便肉眼清晰辨认两条边!):
      dx = 365 * tan(15°) ≈ 98 -> 斜面顶点 S = (622, 155)
  */
  return (
    <div style={{ position: 'absolute', left: 120, top: 135, width: 1680, height: 675 }}>
      <svg width={1680} height={675} viewBox="0 0 1680 675">
        {/* 左侧: 硬壳外露外观面 + 5° 斜角台阶 */}
        <polygon
          points="140,260 650,260 720,520 1520,520 1520,625 140,625"
          fill="#DFA94E"
          stroke="#FCE0A2"
          strokeWidth={3}
        />
        <text x={385} y={455} fill="#261908" fontSize={27} fontWeight="900" textAnchor="middle">
          第一射：硬塑料骨架
        </text>
        <text x={375} y={236} fill={GOLD_BRIGHT} fontSize={22} fontWeight="800" textAnchor="middle">
          ★ 硬壳外观面（零飞边、干干净净 ✓）
        </text>

        {/* 上方: 第 2 腔凹模钢块与封胶刃口 (向右留出软胶腔, 刃口在斜面上往里多压 0.1mm!) */}
        <polygon
          points="540,70 1520,70 1520,255 820,255 712,520 672,370 540,255"
          fill="#2E2924"
          stroke="#9E8D78"
          strokeWidth={3}
        />
        <text x={1150} y={175} fill="#E5DEC9" fontSize={26} fontWeight="800" textAnchor="middle">
          第 2 腔钢模（封胶刃口向下压紧）
        </text>

        {/* 右侧充入的高压翠绿软胶 (在 720,520 封胶坝前被 100% 死死拦住!) */}
        <polygon
          points={`722,518 820,257 ${820 + 698 * meltVis},257 ${722 + 796 * meltVis},518`}
          fill={EMERALD}
          opacity={0.92 * meltVis}
        />
        {meltVis > 0.2 && (
          <g opacity={meltVis}>
            {[320, 395, 465].map((yy) => (
              <g key={yy}>
                <line x1={1180} y1={yy} x2={835} y2={yy} stroke="#FF7849" strokeWidth={5} />
                <polygon points={`815,${yy} 842,${yy - 10} 842,${yy + 10}`} fill="#FF7849" />
              </g>
            ))}
            <text x={1165} y={405} fill="#05291B" fontSize={25} fontWeight="900" textAnchor="middle">
              几百公斤高压软胶（被封胶坝死死拦住！）
            </text>
          </g>
        )}

        {/* ========== 核心标注 1: 原位扇形量角器清晰标出 5° 封胶斜角是哪两条边的夹角! ========== */}
        <g opacity={angleVis}>
          {/* 扇形高亮填充区: 顶点 (720,520) -> 竖直边 (720,145) -> 斜面边 (620,145) */}
          <path
            d="M 720 520 L 720 165 A 355 355 0 0 0 625 178 Z"
            fill="rgba(245, 184, 87, 0.24)"
          />
          {/* 边 1: 竖直开合模基准虚线 */}
          <line x1={720} y1={520} x2={720} y2={125} stroke="#FFF" strokeWidth={3} strokeDasharray="10 7" />
          <text x={734} y={142} fill="#FFF" fontSize={19} fontWeight="700">
            开合模竖直方向 (0°)
          </text>
          {/* 边 2: 硬胶台阶真实斜面高亮线 */}
          <line x1={720} y1={520} x2={615} y2={128} stroke={GOLD_BRIGHT} strokeWidth={4.5} />
          {/* 扇形量角圆弧 + 角度大字直接落在圆弧正上方! */}
          <path
            d="M 720 215 A 305 305 0 0 0 638 226"
            fill="none"
            stroke={GOLD_BRIGHT}
            strokeWidth={4}
          />
          <circle cx={720} cy={520} r={8} fill={GOLD_BRIGHT} />
          <rect x={445} y={96} width={250} height={54} rx={27} fill="rgb(32,22,10)" stroke={GOLD_BRIGHT} strokeWidth={2.5} />
          <text x={570} y={131} fill={GOLD_BRIGHT} fontSize={26} fontWeight="900" textAnchor="middle">
            夹角 θ = 5° 封胶斜角
          </text>
        </g>

        {/* ========== 核心标注 2: 钢模刃口往硬壳斜面多压 0.1 毫米过盈封胶带! ========== */}
        <g opacity={crushVis}>
          <polygon
            points="666,348 684,348 726,520 708,520"
            fill="#FF5252"
            opacity={0.85 * pulse}
          />
          <line x1={695} y1={435} x2={480} y2={355} stroke="#FF6B6B" strokeWidth={3} />
          <circle cx={695} cy={435} r={7} fill="#FF6B6B" />
          <rect x={135} y={318} width={355} height={74} rx={16} fill="rgb(36,14,14)" stroke="#FF6B6B" strokeWidth={2.4} />
          <text x={312} y={350} fill="#FF9E9E" fontSize={22} fontWeight="900" textAnchor="middle">
            过盈压紧带：多压 0.1 毫米
          </text>
          <text x={312} y={379} fill="#F5E6E6" fontSize={17} fontWeight="600" textAnchor="middle">
            钢刃微微陷入硬塑，堵死一切缝隙
          </text>
        </g>
      </svg>
    </div>
  );
};

/* [Shot 10] 软硬材料相容性配对矩阵表 (对标参考片 01:05) */
const Scene10MaterialMatrix = ({ frame, fps, durationInFrames }) => {
  const sL = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 15, stiffness: 130 } });
  const sR = spring({ frame: Math.max(0, frame - Math.floor(durationInFrames * 0.34)), fps, config: { damping: 15, stiffness: 130 } });

  const goodRows = [
    ['PC / ABS 硬胶', 'TPE / TPU 软胶', '手柄、仪表盘最常用 ✓'],
    ['PP 聚丙烯', '改性 TPE 软胶', '牙刷柄、日用品首选 ✓'],
    ['PA 尼龙', 'TPU 聚氨酯', '高强耐磨工业件 ✓'],
  ];
  const badRows = [
    ['PP 聚丙烯', 'ABS 硬胶', '极性相反 · 一掰就掉 ✕'],
    ['POM 赛钢', '普通 TPE / TPU', '表面自润滑 · 根本不粘 ✕'],
  ];

  return (
    <div style={{ position: 'absolute', left: 140, right: 140, top: 175, display: 'flex', gap: 44 }}>
      <div
        style={{
          flex: 1.15,
          background: 'rgba(30, 23, 14, 0.92)',
          border: `2.4px solid ${GOLD}`,
          borderRadius: 20,
          padding: '28px 34px',
          opacity: sL,
          transform: `translateY(${(1 - sL) * 26}px)`,
        }}
      >
        <div style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, marginBottom: 24 }}>
          化学脾气相投：能热熔粘牢 ✓
        </div>
        {goodRows.map(([m1, m2, note], idx) => (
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
            <span style={{ color: '#FFF', fontSize: 23, fontWeight: 800 }}>{m1} + {m2}</span>
            <span style={{ color: GOLD_BRIGHT, fontSize: 20, fontWeight: 700 }}>{note}</span>
          </div>
        ))}
      </div>

      <div
        style={{
          flex: 1,
          background: 'rgba(20, 17, 15, 0.90)',
          border: '2px solid rgba(255, 107, 107, 0.5)',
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
            脾气不合：打出来一掰就掉 ✕
          </div>
          {badRows.map(([m1, m2, note], idx) => (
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
              <span style={{ color: '#E5E0D8', fontSize: 22, fontWeight: 800 }}>{m1} + {m2}</span>
              <span style={{ color: RED_WARN, fontSize: 19, fontWeight: 700 }}>{note}</span>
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
          💡 补救办法：不相容的料硬要做双色，必须多打通孔靠“机械倒扣铆钉”硬锁！
        </div>
      </div>
    </div>
  );
};

/* [Shot 12] 片尾高收藏“截图留着” 7 条铁律速查总表 (1:1 对标参考片 03:15) */
const Scene12SummaryTable = ({ frame, fps }) => {
  const rows = [
    ['核心结构', '凹模一浅一深（两支独立射嘴），旋转凸模盘两边 100% 一模一样'],
    ['换位前提', '开模先退足安全距离（>28 mm），转盘带硬壳转 180°，15° 锥销咔哒锁死'],
    ['包胶厚度', '第 2 腔比第 1 腔挖深 1.5～3.0 毫米，腾出缝隙让软胶灌入包覆'],
    ['防漏封胶', '包胶边界留 3°～5° 封胶斜角，钢模刃口往硬壳里多压 0.08～0.12 毫米防飞边'],
    ['防脱双保险', '趁硬壳余温表面热熔相融 + 底部留 T 型倒扣暗孔做“物理铆钉”'],
    ['材料配对', 'PC/ABS 配 TPE/TPU 最稳；PP 配 ABS 互不相溶，不设倒扣一掰就掉'],
    ['生产节拍', '第 1 腔射新硬壳 + 第 2 腔包软胶同步进行，单侧顶出成品，一模出一件'],
  ];

  return (
    <div style={{ position: 'absolute', left: 170, right: 170, top: 118 }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 22, letterSpacing: 2 }}>
        双色注塑模具 · 开模前必看速查表（建议截图收藏）
      </div>
      <div
        style={{
          background: 'rgba(20, 16, 12, 0.92)',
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
                padding: '17px 34px',
                borderBottom: idx < rows.length - 1 ? '1px solid rgba(245, 184, 87, 0.18)' : 'none',
                background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent',
                opacity: sp,
                transform: `translateX(${(1 - sp) * -20}px)`,
              }}
            >
              <div style={{ width: 210, color: GOLD, fontSize: 23, fontWeight: 900, flexShrink: 0 }}>{k}</div>
              <div style={{ color: '#F3EFE8', fontSize: 22, fontWeight: 600 }}>{v}</div>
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

      {/* 2D 正交图板路由 */}
      {!is3D && (
        <div style={{ position: 'absolute', inset: 0, opacity: masterVis }}>
          {mode === '2d_cards_compare' && <Scene03CompareCards u={u} frame={frame} fps={fps} durationInFrames={durationInFrames} />}
          {mode === '2d_ortho_shot1' && <Scene05OrthoShot1 u={u} />}
          {mode === '2d_ortho_depth_diff' && <Scene07DepthDiff u={u} />}
          {mode === '2d_ortho_interlock' && <Scene08Interlock u={u} frame={frame} />}
          {mode === '2d_ortho_seal_angle' && <Scene09SealAngle u={u} frame={frame} />}
          {mode === '2d_material_matrix' && <Scene10MaterialMatrix frame={frame} fps={fps} durationInFrames={durationInFrames} />}
          {mode === '2d_summary_table' && <Scene12SummaryTable frame={frame} fps={fps} />}
        </div>
      )}

      {/* 3D 镜头专属原位金线胶囊标注 (100% 读取 Blender 逆投影像素坐标 anchors_2d.json!) */}
      {shotId === 'shot01' && (
        <>
          <GoldLeaderPill
            tx={a.soft_layer ? a.soft_layer[0] : 955} ty={a.soft_layer ? a.soft_layer[1] : 420}
            px={1340} py={285} text="外层：防滑软橡胶 (TPE)" accent={EMERALD}
            startU={0.10} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            tx={a.hard_shell ? a.hard_shell[0] : 840} ty={a.hard_shell ? a.hard_shell[1] : 560}
            px={500} py={340} text="内层：高强硬塑料壳 (PC/ABS)" accent={GOLD}
            startU={0.22} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            tx={a.dovetail ? a.dovetail[0] : 960} ty={a.dovetail ? a.dovetail[1] : 525}
            px={1360} py={560} text="断面零胶缝 · 底部倒扣互锁" accent={GOLD}
            startU={0.38} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot02' && (
        <div
          style={{
            position: 'absolute',
            left: 95,
            top: 86,
            opacity: masterVis,
            background: CARD_BG,
            border: `2px solid ${GOLD}`,
            borderRadius: 999,
            padding: '10px 28px',
            color: GOLD_BRIGHT,
            fontSize: 24,
            fontWeight: 800,
          }}
        >
          180° 转盘式双色注塑模具
        </div>
      )}

      {shotId === 'shot04' && (
        <>
          <GoldLeaderPill
            tx={a.nozzle_a ? a.nozzle_a[0] : 1060} ty={a.nozzle_a ? a.nozzle_a[1] : 220}
            px={1430} py={175} text="两支独立射嘴（分别射硬料 / 软料）" accent={GOLD}
            startU={0.18} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            tx={a.stat_plate ? a.stat_plate[0] : 860} ty={a.stat_plate ? a.stat_plate[1] : 350}
            px={430} py={255} text="固定凹模：上下两腔一浅一深" accent={GOLD}
            startU={0.30} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            tx={a.core_a ? a.core_a[0] : 1040} ty={a.core_a ? a.core_a[1] : 560}
            px={1430} py={610} text="旋转凸模盘：两头凸模 100% 一模一样" accent={EMERALD}
            startU={0.48} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot06' && (
        <>
          {/* 顶部三步状态胶囊实时跳变 */}
          <div style={{ position: 'absolute', left: 84, top: 48, display: 'flex', gap: 14, opacity: masterVis }}>
            {[
              ['① 退足 30mm 安全距离', u < 0.30],
              ['② 带硬壳旋转 180°', u >= 0.30 && u < 0.75],
              ['③ 15° 锥销锁死合模', u >= 0.75],
            ].map(([label, act], idx) => (
              <div
                key={idx}
                style={{
                  padding: '10px 22px',
                  borderRadius: 999,
                  background: act ? 'rgb(52, 36, 14)' : CARD_BG,
                  border: `2px solid ${act ? GOLD_BRIGHT : 'rgba(245,184,87,0.3)'}`,
                  color: act ? GOLD_BRIGHT : '#A89F91',
                  fontSize: 20,
                  fontWeight: 800,
                }}
              >
                {label}
              </div>
            ))}
          </div>
          {u >= 0.68 && (
            <GoldLeaderPill
              tx={a.index_pin ? a.index_pin[0] : 1090} ty={a.index_pin ? a.index_pin[1] : 520}
              px={1460} py={460} text="15° 导向定位锥销（误差 ≤ 0.005mm）" accent={GOLD}
              startU={0.68} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
            />
          )}
        </>
      )}

      {shotId === 'shot11' && u >= 0.62 && (
        <>
          <GoldLeaderPill
            tx={a.sta_a_part ? a.sta_a_part[0] : 1120} ty={a.sta_a_part ? a.sta_a_part[1] : 470}
            px={1460} py={310} text="第 1 腔：新硬壳留在凸模上（不顶出）" accent={GOLD}
            startU={0.64} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            tx={a.sta_b_part ? a.sta_b_part[0] : 820} ty={a.sta_b_part ? a.sta_b_part[1] : 540}
            px={430} py={620} text="第 2 腔：单侧伸出顶针 · 顶落双色成品 ✓" accent={EMERALD}
            startU={0.68} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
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
      defaultProps={{ shotId: 'shot03', mode: '2d_cards_compare' }}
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
console.log(`⚛️ [Remotion EP02] Bundling @指尖3D Obsidian-Gold 2D/3D Engine (concurrency=${cpuCount})...`);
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

  const tmpOut = `/content/_ep02_rem_${sid}.${ext}`;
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
    # 复用已恢复的 /content/remotion_env/app 里的 node_modules 软链接，0秒免重装!
    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    nm_link = os.path.join(REMOTION_APP, "node_modules")
    if not os.path.exists(nm_link):
        os.symlink("/content/remotion_env/app/node_modules", nm_link)

    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep02.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    t0 = time.time()
    subprocess.check_call([f"{NODE_BIN}/node", mjs_p, manifest_path, anchors_path, out_dir], cwd=REMOTION_APP, env=env)
    print(f"🎉 Remotion EP02 全部 12 镜 2D 正交图板与 3D 标注渲染完成 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
