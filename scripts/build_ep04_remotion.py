#!/usr/bin/env python3
"""
EP04 《刀尖跳舞的工业皇冠——五轴联动数控机床硬核原理精讲》
对标《@指尖3D》黑金工业暗调美学 Remotion 4.x 渲染引擎
(8 镜无透视 2D 正交工程图板 + 4 镜 60fps 逐帧动态跟随金线胶囊叠层)
"""
import os
import subprocess
import sys
import time

REMOTION_APP = "/content/remotion_env/app_ep04"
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
const AMBER_MID = '#F59E0B';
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
          正交工程图解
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

/* 60fps 逐帧动态跟随金线胶囊引线 */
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

/* ==================== 8 大五轴数控 2D 正交工程图板 ==================== */

/* [Shot 02] 三轴立加 vs 3+2 定轴 vs 五轴联动 代际正交对比 */
const Scene02CompareCards = ({ frame, fps, durationInFrames }) => {
  const cards = [
    {
      title: '普通三轴立加 (XYZ)',
      desc: '刀轴永远垂直向下 · 深腔倒扣直接撞断叶片',
      badge: '✕ 干涉撞刀',
      col: RED_WARN,
      hi: false,
      startU: 0.05,
      kind: '3ax',
    },
    {
      title: '3+2 定轴加工',
      desc: '先转角锁死再三轴铣 · 仅能做固定平直斜面',
      badge: '△ 难铣扭曲面',
      col: AMBER_MID,
      hi: false,
      startU: 0.28,
      kind: '3p2',
    },
    {
      title: '五轴联动 (5-Axis)',
      desc: 'XYZ 直线 + AC 双转轴同动 · 扭曲深槽一刀清根',
      badge: '✓ 皇冠终极解',
      col: GOLD,
      hi: true,
      startU: 0.52,
      kind: '5ax',
    },
  ];

  return (
    <div style={{ position: 'absolute', left: 135, right: 135, top: 175, display: 'flex', justifyContent: 'space-between', gap: 34 }}>
      {cards.map((c, idx) => {
        const stF = Math.floor(c.startU * durationInFrames);
        const sp = frame >= stF ? spring({ frame: frame - stF, fps, config: { damping: 14, stiffness: 135 } }) : 0;
        return (
          <div
            key={idx}
            style={{
              flex: 1,
              height: 530,
              background: c.hi ? 'linear-gradient(180deg, rgba(46,34,16,0.93), rgba(22,16,10,0.96))' : 'rgba(20, 17, 14, 0.89)',
              border: `2.4px solid ${c.hi ? GOLD : 'rgba(180, 165, 145, 0.35)'}`,
              borderRadius: 20,
              padding: '26px 24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              transform: `translateY(${(1 - sp) * 32}px) scale(${0.94 + 0.06 * sp})`,
              opacity: sp,
            }}
          >
            <div style={{ color: c.hi ? GOLD_BRIGHT : '#E5E0D8', fontSize: 27, fontWeight: 900 }}>{c.title}</div>
            <svg width={390} height={250} viewBox="0 0 390 250">
              {/* 扭曲叶片深腔截面示意 */}
              <rect x={60} y={175} width={270} height={36} rx={6} fill="#475569" />
              <path d="M 115 175 Q 105 110 155 72 L 175 82 Q 132 118 142 175 Z" fill="#94A3B8" />
              <path d="M 245 175 Q 235 110 285 72 L 305 82 Q 262 118 272 175 Z" fill="#94A3B8" />

              {c.kind === '3ax' && (
                <>
                  {/* 垂直刀具直接撞在左侧弯曲叶片叶尖上! */}
                  <rect x={144} y={18} width={22} height={118} fill="#CBD5E1" stroke={RED_WARN} strokeWidth={2.5} />
                  <circle cx={155} cy={136} r={11} fill={RED_WARN} />
                  <circle cx={155} cy={82} r={18} fill="rgba(255,107,107,0.35)" stroke={RED_WARN} strokeWidth={3} />
                  <text x={195} y={236} fill={RED_WARN} fontSize={19} fontWeight="800" textAnchor="middle">刀杆撞击悬垂叶片 · 无法下刀</text>
                </>
              )}
              {c.kind === '3p2' && (
                <>
                  <g transform="translate(195, 130) rotate(24)">
                    <rect x={-10} y={-110} width={20} height={105} fill="#CBD5E1" />
                    <circle cx={0} cy={-5} r={10} fill={AMBER_MID} />
                  </g>
                  <text x={195} y={236} fill={AMBER_MID} fontSize={19} fontWeight="800" textAnchor="middle">角度锁死 · 接刀痕明显难清扭曲根</text>
                </>
              )}
              {c.kind === '5ax' && (
                <>
                  <g transform={`translate(198, 152) rotate(${22 + 8 * Math.sin(frame * 0.08)})`}>
                    <rect x={-9} y={-122} width={18} height={118} fill={GOLD_BRIGHT} />
                    <circle cx={0} cy={-4} r={9.5} fill={EMERALD} />
                  </g>
                  <path d="M 155 44 A 48 48 0 0 1 242 44" fill="none" stroke={EMERALD} strokeWidth={3} strokeDasharray="6 4" />
                  <text x={195} y={236} fill={EMERALD} fontSize={19} fontWeight="800" textAnchor="middle">刀轴随曲率实时摆动 · 零干涉镜面</text>
                </>
              )}
            </svg>
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: '#CFC8BE', fontSize: 19, marginBottom: 14 }}>{c.desc}</div>
              <div
                style={{
                  display: 'inline-block',
                  padding: '6px 26px',
                  borderRadius: 999,
                  background: c.hi ? 'rgba(245,184,87,0.2)' : 'rgba(255,255,255,0.06)',
                  border: `2px solid ${c.col}`,
                  color: c.hi ? GOLD_BRIGHT : c.col,
                  fontSize: 24,
                  fontWeight: 900,
                }}
              >
                {c.badge}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* [Shot 03] 右手笛卡尔坐标系 X/Y/Z + A/B/C 自由度正交图解 */
const Scene03AxesRule = ({ u, frame }) => {
  const rotVis = smoothstep(0.18, 0.52, u);
  const spin = (frame * 3) % 360;
  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 148, height: 645, display: 'flex', gap: 44 }}>
      {/* 左栏: 标准机床右手笛卡尔坐标系 (XYZ 直线轴 + ABC 旋转轴对应法则) */}
      <div style={{ flex: 1.25, background: 'rgba(24,19,14,0.93)', border: `2.4px solid ${GOLD}`, borderRadius: 20, padding: 24 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
          国际标准数控坐标系：3 大直线轴 (X/Y/Z) + 3 大旋转轴 (A/B/C)
        </div>
        <svg width={920} height={520} viewBox="0 0 920 520">
          {/* 原点 O=(420, 310) */}
          <circle cx={420} cy={310} r={8} fill="#FFFFFF" />
          {/* Z 轴 (竖直向上 - 主轴轴线!) */}
          <line x1={420} y1={310} x2={420} y2={72} stroke={EMERALD} strokeWidth={4.5} />
          <polygon points="420,52 410,76 430,76" fill={EMERALD} />
          <text x={442} y={76} fill={EMERALD} fontSize={25} fontWeight="900">+Z 直线轴（上下升降）</text>

          {/* X 轴 (水平向右) */}
          <line x1={420} y1={310} x2={765} y2={310} stroke={GOLD_BRIGHT} strokeWidth={4.5} />
          <polygon points="785,310 761,300 761,320" fill={GOLD_BRIGHT} />
          <text x={695} y={352} fill={GOLD_BRIGHT} fontSize={25} fontWeight="900" textAnchor="middle">+X 直线轴（左右移动）</text>

          {/* Y 轴 (斜向左下轴测正交示意) */}
          <line x1={420} y1={310} x2={175} y2={445} stroke="#60A5FA" strokeWidth={4.5} />
          <polygon points="158,454 174,433 184,451" fill="#60A5FA" />
          <text x={210} y={486} fill="#93C5FD" fontSize={25} fontWeight="900" textAnchor="middle">+Y 直线轴（前后进给）</text>

          {/* 绕 X 转 -> A 轴! */}
          <g opacity={rotVis}>
            <ellipse cx={615} cy={310} rx={24} ry={58} fill="none" stroke={GOLD} strokeWidth={3.5} strokeDasharray="8 5" />
            <rect x={535} y={214} width={160} height={38} rx={19} fill="rgb(32,22,10)" stroke={GOLD} strokeWidth={2} />
            <text x={615} y={240} fill={GOLD_BRIGHT} fontSize={20} fontWeight="900" textAnchor="middle">绕 X 转 = A 轴</text>

            {/* 绕 Y 转 -> B 轴! */}
            <ellipse cx={295} cy={378} rx={48} ry={34} transform="rotate(-29 295 378)" fill="none" stroke="#60A5FA" strokeWidth={3.5} strokeDasharray="8 5" />
            <rect x={115} y={310} width={160} height={38} rx={19} fill="rgb(14,22,36)" stroke="#60A5FA" strokeWidth={2} />
            <text x={195} y={336} fill="#93C5FD" fontSize={20} fontWeight="900" textAnchor="middle">绕 Y 转 = B 轴</text>

            {/* 绕 Z 转 -> C 轴! */}
            <ellipse cx={420} cy={165} rx={66} ry={24} fill="none" stroke={EMERALD} strokeWidth={3.5} strokeDasharray="8 5" />
            <rect x={185} y={146} width={160} height={38} rx={19} fill="rgb(12,30,22)" stroke={EMERALD} strokeWidth={2} />
            <text x={265} y={172} fill="#A7F3D0" fontSize={20} fontWeight="900" textAnchor="middle">绕 Z 转 = C 轴</text>
          </g>
        </svg>
      </div>

      {/* 右栏: 为什么是“五轴”而不是“六轴”？ */}
      <div style={{ flex: 0.92, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ background: 'rgba(42, 30, 14, 0.95)', border: `2.4px solid ${GOLD_BRIGHT}`, borderRadius: 20, padding: '26px 30px' }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900, marginBottom: 12 }}>
            💡 核心追问：为何不叫“六轴机床”？
          </div>
          <div style={{ color: '#F5EFE6', fontSize: 20, fontWeight: 600, lineHeight: 1.6 }}>
            刚体在三维空间共有 <span style={{ color: GOLD_BRIGHT, fontWeight: 900 }}>6 个自由度</span>（3 平移 + 3 旋转）。但铣刀本身绕自身轴线 <span style={{ color: EMERALD, fontWeight: 900 }}>20,000 转/分高速自转</span> 切削金属，刀柄转到哪个相位角对圆刀完全等价！
          </div>
        </div>

        <div style={{ background: 'rgba(20, 26, 22, 0.94)', border: `2.2px solid ${EMERALD}`, borderRadius: 20, padding: '24px 30px' }}>
          <div style={{ color: '#A7F3D0', fontSize: 25, fontWeight: 900, marginBottom: 12 }}>
            ✓ 五轴万能自由度公式
          </div>
          <div style={{ color: '#FFFFFF', fontSize: 28, fontWeight: 900, marginBottom: 10 }}>
            3 直线 (XYZ) + 2 旋转 (任选其二) = 5 轴
          </div>
          <div style={{ color: '#D1FAE5', fontSize: 19, fontWeight: 600 }}>
            常见组合：AC 摇篮式、BC 摇篮式、AB 双摆头式（三选二即可指遍全空间任意刀轴矢量！）
          </div>
        </div>

        <div style={{ background: 'rgba(24, 19, 15, 0.92)', border: `1.8px solid ${CARD_BORDER}`, borderRadius: 18, padding: '18px 28px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ color: GOLD_BRIGHT, fontSize: 21, fontWeight: 800 }}>记忆口诀：X-A · Y-B · Z-C 一一对应</span>
          <span style={{ color: EMERALD, fontSize: 20, fontWeight: 900, transform: `rotate(${spin}deg)` }}>⟳</span>
        </div>
      </div>
    </div>
  );
};

/* [Shot 05] 五轴灵魂算法 RTCP (刀尖点跟随) 动态正交对比图板 */
const Scene05RtcpCompare = ({ u }) => {
  const tilt = 28 * smoothstep(0.12, 0.78, u);
  const rad = (tilt * Math.PI) / 180;
  // 转台中心 (380, 340)，工件待加工靶点相对于转台中心初始偏移 (0, -85)
  const wx = 380 + 85 * Math.sin(rad);
  const wy = 340 - 85 * Math.cos(rad);

  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 150, height: 640, display: 'flex', gap: 46 }}>
      {/* 左栏反例: 无 RTCP -> 转台一歪，工件甩偏撞刀! */}
      <div style={{ flex: 1, background: 'rgba(26,16,16,0.93)', border: `2.3px solid ${RED_WARN}`, borderRadius: 20, padding: 24 }}>
        <div style={{ color: RED_WARN, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          ✕ 关闭 RTCP：转台一倾斜，加工点大幅甩偏撞刀！
        </div>
        <svg width={760} height={500} viewBox="0 0 760 500">
          {/* 摇篮回转中心基准十字 */}
          <circle cx={380} cy={340} r={8} fill={GOLD} />
          <text x={380} y={425} fill="#CBD5E1" fontSize={18} fontWeight="700" textAnchor="middle">摇篮回转中心 O</text>

          {/* 随角度倾斜的转台与工件 */}
          <g transform={`translate(380, 340) rotate(${tilt})`}>
            <rect x={-140} y={-18} width={280} height={36} rx={8} fill="#475569" stroke="#94A3B8" strokeWidth={2} />
            <rect x={-55} y={-85} width={110} height={67} rx={6} fill="#64748B" stroke="#E2E8F0" strokeWidth={2.5} />
            <circle cx={0} cy={-85} r={8} fill={EMERALD} />
          </g>

          {/* 呆呆停在原位 (380, 255) 不动的铣刀 -> 错位 ΔX 撞入工件侧壁! */}
          <rect x={370} y={70} width={20} height={175} fill="#CBD5E1" stroke={RED_WARN} strokeWidth={2.5} />
          <circle cx={380} cy={248} r={10} fill={RED_WARN} />

          {/* 醒目标出甩偏误差矢量 */}
          <line x1={380} y1={255} x2={wx} y2={wy} stroke={RED_WARN} strokeWidth={3.5} strokeDasharray="6 4" />
          <text x={380} y={48} fill="#FF9E9E" fontSize={21} fontWeight="800" textAnchor="middle">
            主轴傻站原地 → 刀尖脱靶甩偏 ΔX，当场过切撞刀！
          </text>
          <text x={380} y={468} fill={RED_WARN} fontSize={23} fontWeight="900" textAnchor="middle">
            无实时坐标转换，编程必须绑死机床回转中心 ✕
          </text>
        </svg>
      </div>

      {/* 右栏正解: 开启 RTCP -> XYZ 直线轴毫秒级追赶，刀尖死锁目标点! */}
      <div style={{ flex: 1, background: 'rgba(24,20,14,0.95)', border: `2.5px solid ${GOLD_BRIGHT}`, borderRadius: 20, padding: 24 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          ✓ 开启 RTCP（刀尖点跟随）：XYZ 实时反补死锁刀尖！
        </div>
        <svg width={760} height={500} viewBox="0 0 760 500">
          <circle cx={380} cy={340} r={8} fill={GOLD} />
          <g transform={`translate(380, 340) rotate(${tilt})`}>
            <rect x={-140} y={-18} width={280} height={36} rx={8} fill="#475569" stroke={GOLD} strokeWidth={2} />
            <rect x={-55} y={-85} width={110} height={67} rx={6} fill="#334155" stroke={EMERALD} strokeWidth={2.5} />
          </g>

          {/* 主轴沿 X/Z 自动平移追赶至 (wx, wy)，刀尖与绿点 0.0mm 严丝合缝重合! */}
          <line x1={380} y1={95} x2={wx} y2={95} stroke={GOLD_BRIGHT} strokeWidth={3} strokeDasharray="6 4" />
          <rect x={wx - 10} y={wy - 178} width={20} height={170} fill={GOLD_BRIGHT} />
          <circle cx={wx} cy={wy - 4} r={10} fill={EMERALD} />
          <circle cx={wx} cy={wy} r={18} fill="none" stroke={GOLD_BRIGHT} strokeWidth={2.5} />

          <text x={380} y={48} fill="#A7F3D0" fontSize={21} fontWeight="800" textAnchor="middle">
            → 数控系统每毫秒解算 ΔX / ΔZ，驱动主轴同步平移追赶！
          </text>
          <rect x={125} y={430} width={510} height={50} rx={25} fill="rgb(28,22,12)" stroke={GOLD_BRIGHT} strokeWidth={2} />
          <text x={380} y={462} fill={GOLD_BRIGHT} fontSize={21} fontWeight="900" textAnchor="middle">
            刀尖死死钉在加工点上，只有刀杆优雅变姿 ✓
          </text>
        </svg>
      </div>
    </div>
  );
};

/* [Shot 07] 球头刀 15° 前倾避开底端“零线速度死区”微观物理放大图 */
const Scene07BallMillTilt = ({ frame }) => {
  const wave = Math.sin(frame * 0.25) * 4;
  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 138 }}>
      <div style={{ textAlign: 'center', marginBottom: 18 }}>
        <span
          style={{
            background: 'rgb(36, 24, 12)',
            border: `2px solid ${GOLD}`,
            borderRadius: 999,
            padding: '8px 32px',
            color: GOLD_BRIGHT,
            fontSize: 22,
            fontWeight: 900,
          }}
        >
          切削线速度公式：V = 2π · r_有效 · n（半径 r 越靠近底端刀尖，切削速度越趋近于 0！）
        </span>
      </div>

      <div style={{ display: 'flex', gap: 46, height: 575 }}>
        {/* 左栏: 0° 垂直顶铣 -> r=0, V=0 硬挤金属 */}
        <div style={{ flex: 1, background: 'rgba(26,16,16,0.93)', border: `2.3px solid ${RED_WARN}`, borderRadius: 20, padding: 24 }}>
          <div style={{ color: RED_WARN, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            ✕ 三轴垂直顶铣 (倾角 0°)：刀尖线速度 V = 0 m/min
          </div>
          <svg width={760} height={470} viewBox="0 0 760 470">
            {/* 工件表面粗糙鱼鳞纹 */}
            <rect x={110} y={320} width={540} height={70} rx={8} fill="#475569" />
            <path d="M 120 320 Q 150 306 180 320 T 240 320 T 300 320 T 360 320 T 420 320 T 480 320 T 540 320 T 600 320" fill="none" stroke={RED_WARN} strokeWidth={4} />
            {/* 垂直球头刀 */}
            <rect x={332} y={45} width={96} height={195} fill="#94A3B8" stroke="#E2E8F0" strokeWidth={2.5} />
            <path d="M 332 240 A 48 48 0 0 0 428 240 Z" fill="#CBD5E1" stroke="#FFFFFF" strokeWidth={2.5} />
            {/* 中心旋转轴虚线 */}
            <line x1={380} y1={30} x2={380} y2={335} stroke={GOLD} strokeWidth={2.2} strokeDasharray="7 5" />
            {/* 底部死点 r=0 警示 */}
            <circle cx={380} cy={288} r={11} fill={RED_WARN} />
            <line x1={380} y1={288} x2={545} y2={235} stroke={RED_WARN} strokeWidth={2.8} />
            <rect x={515} y={195} width={225} height={54} rx={14} fill="rgb(40,14,14)" stroke={RED_WARN} strokeWidth={2} />
            <text x={627} y={229} fill="#FFD6D6" fontSize={20} fontWeight="900" textAnchor="middle">尖点 r = 0 → V = 0！</text>
            <text x={380} y={435} fill={RED_WARN} fontSize={22} fontWeight="900" textAnchor="middle">
              不是在“削”而是在“硬犁硬蹭” → 满脸鱼鳞纹且极易崩尖 ✕
            </text>
          </svg>
        </div>

        {/* 右栏: 五轴前倾 15° -> 侧刃高半径区高速切削 Ra 0.2 镜面! */}
        <div style={{ flex: 1, background: 'rgba(24,20,14,0.95)', border: `2.5px solid ${GOLD_BRIGHT}`, borderRadius: 20, padding: 24 }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            ✓ 五轴倾斜 15° 侧刃切削：有效线速度飙升至 180 m/min
          </div>
          <svg width={760} height={470} viewBox="0 0 760 470">
            {/* 镜面光滑工件表面 */}
            <rect x={110} y={320} width={540} height={70} rx={8} fill={STEEL_LIGHT} stroke={EMERALD} strokeWidth={3} />
            {/* 倾斜 15° 的球头刀，接触点移向高线速侧刃! */}
            <g transform="translate(380, 272) rotate(18)">
              <rect x={-48} y={-220} width={96} height={220} fill={GOLD} stroke={GOLD_BRIGHT} strokeWidth={2.5} />
              <path d="M -48 0 A 48 48 0 0 0 48 0 Z" fill={GOLD_BRIGHT} stroke="#FFFFFF" strokeWidth={2.5} />
              <line x1={0} y1={-235} x2={0} y2={65} stroke="#FFFFFF" strokeWidth={2.2} strokeDasharray="7 5" />
              {/* 有效切削半径 r_eff > 0 双箭头 */}
              <line x1={0} y1={32} x2={-36} y2={32} stroke={EMERALD} strokeWidth={4} />
            </g>
            {/* 侧刃切触点高速火花矢量 */}
            <circle cx={380} cy={318} r={10} fill={EMERALD} />
            <line x1={380} y1={318} x2={555 + wave} y2={248} stroke={EMERALD} strokeWidth={3.5} />
            <rect x={495} y={195} width={245} height={56} rx={14} fill="rgb(12,32,22)" stroke={EMERALD} strokeWidth={2} />
            <text x={617} y={230} fill="#A7F3D0" fontSize={20} fontWeight="900" textAnchor="middle">侧刃高速轻快削铁 ✓</text>
            <text x={380} y={435} fill={EMERALD} fontSize={22} fontWeight="900" textAnchor="middle">
              寿命翻 3 倍 · 表面粗糙度直达镜面级 Ra 0.2 μm ✓
            </text>
          </svg>
        </div>
      </div>
    </div>
  );
};

/* [Shot 08] 三大主流五轴构型选型图板 (双转台摇篮式 vs 双摆头龙门式 vs 混合式) */
const Scene08Kinematics = ({ frame, fps, durationInFrames }) => {
  const types = [
    {
      title: '① 双转台摇篮式（工件动）',
      tag: 'AC / BC 摇篮结构',
      weight: '适用工件：< 500 kg 中小精密件',
      adv: '主轴纯走直线刚性极高 · 动态响应最快',
      app: '航空叶轮 / 精密注塑模 / 医疗骨科假体 ✓',
      col: GOLD_BRIGHT,
      st: 0.04,
      mode: 'cradle',
    },
    {
      title: '② 双摆头龙门式（刀头动）',
      tag: 'AB 万向摆头结构',
      weight: '适用工件：5 吨 ～ 100 吨巨型件',
      adv: '工件稳趴床身不动 · 不受工件自重限制',
      app: '飞机机翼整体大梁 / 船用巨型螺旋桨 ✓',
      col: EMERALD,
      st: 0.28,
      mode: 'gantry',
    },
    {
      title: '③ 一摆一转混合式',
      tag: 'B 摆头 + C 转台结构',
      weight: '适用工件：0.5 吨 ～ 5 吨中型件',
      adv: '兼顾卧式排屑能力与多面回转包络空间',
      app: '航空发动机机匣 / 复杂液压阀体箱体 ✓',
      col: '#93C5FD',
      st: 0.52,
      mode: 'hybrid',
    },
  ];

  return (
    <div style={{ position: 'absolute', left: 120, right: 120, top: 155, display: 'flex', gap: 34 }}>
      {types.map((t, idx) => {
        const stF = Math.floor(t.st * durationInFrames);
        const sp = frame >= stF ? spring({ frame: frame - stF, fps, config: { damping: 15, stiffness: 135 } }) : 0;
        return (
          <div
            key={idx}
            style={{
              flex: 1,
              height: 565,
              background: idx === 0 ? 'rgba(38,28,14,0.95)' : 'rgba(20,18,15,0.92)',
              border: `2.4px solid ${t.col}`,
              borderRadius: 20,
              padding: '24px 24px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'space-between',
              opacity: sp,
              transform: `translateY(${(1 - sp) * 28}px)`,
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <div style={{ color: t.col, fontSize: 25, fontWeight: 900, marginBottom: 6 }}>{t.title}</div>
              <span style={{ color: '#CFC8BE', fontSize: 16, fontWeight: 700, padding: '3px 14px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.2)' }}>
                {t.tag}
              </span>
            </div>

            <svg width={410} height={240} viewBox="0 0 410 240">
              {t.mode === 'cradle' && (
                <>
                  {/* 上方主轴只走直线，下方U型摇篮带转盘转动 */}
                  <rect x={188} y={18} width={34} height={68} rx={4} fill="#CBD5E1" />
                  <line x1={205} y1={86} x2={205} y2={112} stroke={GOLD_BRIGHT} strokeWidth={5} />
                  <path d="M 95 125 L 95 198 L 315 198 L 315 125" fill="none" stroke={GOLD_BRIGHT} strokeWidth={14} strokeLinejoin="round" />
                  <rect x={145} y={152} width={120} height={22} rx={4} fill={EMERALD} />
                  <text x={205} y={228} fill={GOLD_BRIGHT} fontSize={18} fontWeight="800" textAnchor="middle">摇篮俯仰 (A) + 转盘自转 (C)</text>
                </>
              )}
              {t.mode === 'gantry' && (
                <>
                  {/* 龙门横梁 + 双关节摆头，下方巨型工件不动 */}
                  <rect x={55} y={24} width={300} height={22} fill="#64748B" />
                  <rect x={65} y={46} width={22} height={154} fill="#475569" />
                  <rect x={323} y={46} width={22} height={154} fill="#475569" />
                  <g transform="translate(205, 68) rotate(-22)">
                    <rect x={-18} y={0} width={36} height={52} rx={8} fill={EMERALD} />
                    <line x1={0} y1={52} x2={0} y2={84} stroke={GOLD_BRIGHT} strokeWidth={5} />
                  </g>
                  <rect x={105} y={168} width={200} height={32} rx={4} fill="#94A3B8" />
                  <text x={205} y={228} fill={EMERALD} fontSize={18} fontWeight="800" textAnchor="middle">巨型大梁固定不动 · 全靠刀头万向摆</text>
                </>
              )}
              {t.mode === 'hybrid' && (
                <>
                  {/* 上方单摆头 B + 下方单转台 C */}
                  <g transform="translate(205, 42) rotate(20)">
                    <rect x={-17} y={0} width={34} height={58} rx={6} fill="#93C5FD" />
                    <line x1={0} y1={58} x2={0} y2={88} stroke={GOLD_BRIGHT} strokeWidth={5} />
                  </g>
                  <rect x={115} y={178} width={180} height={22} rx={5} fill="#64748B" />
                  <rect x={150} y={146} width={110} height={30} rx={6} fill="#93C5FD" />
                  <text x={205} y={228} fill="#93C5FD" fontSize={18} fontWeight="800" textAnchor="middle">刀头摆一轴 (B) + 工作台转一轴 (C)</text>
                </>
              )}
            </svg>

            <div style={{ width: '100%', textAlign: 'left', background: 'rgba(0,0,0,0.32)', borderRadius: 14, padding: '14px 18px' }}>
              <div style={{ color: '#FFF', fontSize: 18, fontWeight: 800, marginBottom: 6 }}>{t.weight}</div>
              <div style={{ color: '#D6CFC4', fontSize: 17, marginBottom: 6 }}>{t.adv}</div>
              <div style={{ color: t.col, fontSize: 18, fontWeight: 800 }}>{t.app}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* [Shot 09] 阿贝角误差放大效应 + 全闭环圆光栅与数字孪生防撞红线 */
const Scene09AccuracyGuard = ({ u }) => {
  const showRight = smoothstep(0.28, 0.58, u);
  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 148, height: 645, display: 'flex', gap: 46 }}>
      {/* 左栏: 旋转角误差随刀长阿贝放大正交几何图 */}
      <div style={{ flex: 1.15, background: 'rgba(26,19,14,0.94)', border: `2.4px solid ${GOLD}`, borderRadius: 20, padding: 26 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, textAlign: 'center', marginBottom: 12 }}>
          五轴精度壁垒：微小转角误差 × 长刀柄 = 致命阿贝放大！
        </div>
        <svg width={860} height={500} viewBox="0 0 860 500">
          {/* 旋转轴支点 (180, 250) */}
          <circle cx={180} cy={250} r={14} fill={GOLD_BRIGHT} />
          <text x={180} y={295} fill={GOLD_BRIGHT} fontSize={20} fontWeight="800" textAnchor="middle">旋转轴心 (Δθ = 0.005°)</text>

          {/* 理想水平刀轴基准线 */}
          <line x1={180} y1={250} x2={720} y2={250} stroke={EMERALD} strokeWidth={3.5} strokeDasharray="9 6" />
          <text x={450} y={230} fill={EMERALD} fontSize={20} fontWeight="800" textAnchor="middle">理想零误差刀轴 (悬伸长 L = 200 mm)</text>

          {/* 偏摆放大后的实际刀轴斜线 */}
          <line x1={180} y1={250} x2={715} y2={348} stroke={RED_WARN} strokeWidth={4} />
          <path d="M 680 250 A 500 500 0 0 1 672 340" fill="none" stroke={GOLD_BRIGHT} strokeWidth={3.5} />
          <circle cx={715} cy={348} r={9} fill={RED_WARN} />

          <rect x={470} y={372} width={350} height={82} rx={16} fill="rgb(38,16,16)" stroke={RED_WARN} strokeWidth={2.2} />
          <text x={645} y={405} fill="#FFD6D6" fontSize={21} fontWeight="900" textAnchor="middle">刀尖线误差 Δ = L · sin(Δθ)</text>
          <text x={645} y={436} fill={RED_WARN} fontSize={19} fontWeight="800" textAnchor="middle">偏 0.005° → 刀尖偏出 0.0175 mm 报废！</text>

          <rect x={90} y={64} width={680} height={58} rx={29} fill="rgb(16,32,24)" stroke={EMERALD} strokeWidth={2.2} />
          <text x={430} y={101} fill="#A7F3D0" fontSize={22} fontWeight="900" textAnchor="middle">
            ✓ 破局硬件：±1 角秒级全闭环圆光栅 + 激光球杆仪 (R-Test) 空间补偿
          </text>
        </svg>
      </div>

      {/* 右栏: 两大安全铁律 */}
      <div style={{ flex: 0.92, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', opacity: Math.max(0.25, showRight) }}>
        <div style={{ background: 'rgba(38, 28, 14, 0.95)', border: `2.4px solid ${GOLD_BRIGHT}`, borderRadius: 20, padding: '28px 30px' }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900, marginBottom: 14 }}>
            🛡️ 铁律一：1:1 数字孪生防撞预演
          </div>
          <div style={{ color: '#F5EFE6', fontSize: 20, fontWeight: 600, lineHeight: 1.6 }}>
            五轴各轴同时翻转，肉眼根本预判不了刀柄与夹具轨迹！上机前必须在仿真软件（如 VERICUT）加载 <span style={{ color: EMERALD, fontWeight: 900 }}>1:1 真实夹具与刀柄模型</span> 跑完每一行 G 代码。
          </div>
        </div>

        <div style={{ background: 'rgba(32, 16, 16, 0.94)', border: `2.4px solid ${RED_WARN}`, borderRadius: 20, padding: '28px 30px' }}>
          <div style={{ color: RED_WARN, fontSize: 26, fontWeight: 900, marginBottom: 14 }}>
            🌡️ 铁律二：电主轴热伸长微米补偿
          </div>
          <div style={{ color: '#F5E0E0', fontSize: 20, fontWeight: 600, lineHeight: 1.6 }}>
            20,000 RPM 高速运转半小时，主轴受热会向下伸长 <span style={{ color: RED_WARN, fontWeight: 900 }}>20～40 微米</span>！顶级五轴内置激光对刀仪与温度传感器，全程自动修调 Z 轴零点。
          </div>
        </div>
      </div>
    </div>
  );
};

/* [Shot 10] 五轴黄金应用窗口 vs 盲目投产禁区矩阵 */
const Scene10DesignMatrix = ({ frame, fps, durationInFrames }) => {
  const sL = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 15, stiffness: 130 } });
  const sR = spring({ frame: Math.max(0, frame - Math.floor(durationInFrames * 0.34)), fps, config: { damping: 15, stiffness: 130 } });

  const goodRows = [
    ['连续扭曲自由曲面', '航空整体叶盘 / 闭式叶轮 / 船用螺旋桨（非五轴不可）✓'],
    ['深腔窄槽精密模具', '短粗球头刀倾斜探入深腔清角，免放电加工提速 3 倍 ✓'],
    ['高同轴度多面箱体', '一次装夹铣完五个面斜孔，彻底消除重复装夹误差 ✓'],
  ];
  const badRows = [
    ['普通平板打孔 / 方壳挖槽', '三轴立加单价与工时费仅为五轴的 1/4，上五轴纯属烧钱 ✕'],
    ['缺五轴 CAM 编程与防撞团队', '高速电主轴撞一次维修费 10～30 万元，停机半个月 ✕'],
  ];

  return (
    <div style={{ position: 'absolute', left: 125, right: 125, top: 170, display: 'flex', gap: 42 }}>
      <div
        style={{
          flex: 1.15,
          background: 'rgba(30, 23, 14, 0.94)',
          border: `2.4px solid ${GOLD}`,
          borderRadius: 20,
          padding: '28px 32px',
          opacity: sL,
          transform: `translateY(${(1 - sL) * 26}px)`,
        }}
      >
        <div style={{ color: GOLD_BRIGHT, fontSize: 29, fontWeight: 900, marginBottom: 22 }}>
          五轴黄金应用窗口：一次装夹顶五道工序 ✓
        </div>
        {goodRows.map(([k, v], idx) => (
          <div
            key={idx}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '18px 18px',
              marginBottom: 14,
              borderRadius: 12,
              background: 'rgba(245, 184, 87, 0.10)',
              border: '1px solid rgba(245, 184, 87, 0.32)',
            }}
          >
            <span style={{ color: '#FFF', fontSize: 22, fontWeight: 800 }}>{k}</span>
            <span style={{ color: GOLD_BRIGHT, fontSize: 19, fontWeight: 700 }}>{v}</span>
          </div>
        ))}
      </div>

      <div
        style={{
          flex: 1,
          background: 'rgba(20, 17, 15, 0.92)',
          border: '2px solid rgba(255, 107, 107, 0.52)',
          borderRadius: 20,
          padding: '28px 32px',
          opacity: sR,
          transform: `translateY(${(1 - sR) * 26}px)`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ color: RED_WARN, fontSize: 29, fontWeight: 900, marginBottom: 22 }}>
            五轴投产两大禁区：盲目跟风必踩坑 ✕
          </div>
          {badRows.map(([k, v], idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: '18px 18px',
                marginBottom: 14,
                borderRadius: 12,
                background: 'rgba(255, 107, 107, 0.08)',
                border: '1px solid rgba(255, 107, 107, 0.28)',
              }}
            >
              <span style={{ color: '#E5E0D8', fontSize: 21, fontWeight: 800 }}>{k}</span>
              <span style={{ color: RED_WARN, fontSize: 18, fontWeight: 700 }}>{v}</span>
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
          💡 车间黄金排产：三轴开粗去大余量 + 五轴联动半精/精修曲面，性价比最高！
        </div>
      </div>
    </div>
  );
};

/* [Shot 12] 片尾收藏级 7 条五轴联动核心原理与选型避坑速查总表 */
const Scene12SummaryTable = ({ frame, fps }) => {
  const rows = [
    ['自由度本质', '3 个直线轴 (X/Y/Z) + 2 个旋转轴 (A/B/C 三选二)，铣刀高速自转占掉第 6 自由度'],
    ['3+2 与联动', '3+2 是转角锁死后再走三轴（定轴铣斜面）；真五轴是五轴同动连续包络扭曲曲面'],
    ['RTCP 灵魂', '刀尖点跟随：旋转轴偏摆瞬间，系统毫秒级驱动 XYZ 反向追赶补偿，死死锁住刀尖'],
    ['15° 倾角定律', '球头刀最底端 r=0 线速度为 0！倾斜 10°～15° 改用侧刃高速切削，直达镜面 Ra 0.2'],
    ['三大构型选型', '<500kg 精密件选双转台摇篮式（刚性最好）；数十吨大梁选双摆头龙门式（工件不动）'],
    ['百万精度壁垒', '长刀柄存在阿贝角误差放大效应，必须配备 ±1 角秒全闭环圆光栅 + 激光球杆仪标定'],
    ['车间防撞铁律', '上机前必须完成 1:1 夹具刀柄数字孪生碰撞仿真；开粗用三轴、精修上五轴最省成本'],
  ];

  return (
    <div style={{ position: 'absolute', left: 150, right: 150, top: 118 }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 22, letterSpacing: 2 }}>
        五轴联动数控机床 · 核心原理与选型避坑速查表（建议截图收藏）
      </div>
      <div
        style={{
          background: 'rgba(20, 16, 12, 0.94)',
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
              <div style={{ width: 195, color: GOLD, fontSize: 23, fontWeight: 900, flexShrink: 0 }}>{k}</div>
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
          {mode === '2d_ortho_axes_rule' && <Scene03AxesRule u={u} frame={frame} />}
          {mode === '2d_ortho_rtcp' && <Scene05RtcpCompare u={u} />}
          {mode === '2d_ortho_ballmill_tilt' && <Scene07BallMillTilt frame={frame} />}
          {mode === '2d_ortho_kinematics' && <Scene08Kinematics frame={frame} fps={fps} durationInFrames={durationInFrames} />}
          {mode === '2d_ortho_accuracy_guard' && <Scene09AccuracyGuard u={u} />}
          {mode === '2d_design_matrix' && <Scene10DesignMatrix frame={frame} fps={fps} durationInFrames={durationInFrames} />}
          {mode === '2d_summary_table' && <Scene12SummaryTable frame={frame} fps={fps} />}
        </div>
      )}

      {/* 4 个 3D 光追镜头专属 Blender 60fps 逐帧动态跟随金线胶囊标注 */}
      {shotId === 'shot01' && (
        <>
          <GoldLeaderPill
            track={a.blade_twist} fallback={[780, 390]} offset={[-310, -165]}
            text="8 叶三维连续扭曲钛合金叶身" accent={GOLD}
            startU={0.08} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.deep_slot} fallback={[1080, 460]} offset={[330, -155]}
            text="深窄倒扣流道（直刀垂直下不去！）" accent={GOLD}
            startU={0.22} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.chuck_base} fallback={[980, 680]} offset={[325, 45]}
            text="Ti-6Al-4V 航空整体叶盘 · 一次成型" accent={EMERALD}
            startU={0.38} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot04' && (
        <>
          <GoldLeaderPill
            track={a.spindle_xyz} fallback={[980, 240]} offset={[380, -20]}
            text="20,000 RPM 电主轴（走 X/Y/Z 三直线轴）" accent={GOLD}
            startU={0.07} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.trunnion_a} fallback={[680, 620]} offset={[-350, -115]}
            text="A 轴双支撑摇篮（绕 X 轴大幅俯仰）" accent={GOLD}
            startU={0.24} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.table_c} fallback={[1060, 620]} offset={[365, 55]}
            text="C 轴力矩直驱转盘（360° 连续自转 ✓）" accent={EMERALD}
            startU={0.40} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot06' && (
        <>
          <GoldLeaderPill
            track={a.rtcp_tip} fallback={[1080, 480]} offset={[375, 55]}
            text="RTCP 刀尖点死锁（XYZ 毫秒级实时追补 ✓）" accent={EMERALD}
            startU={0.08} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.tilt_shank} fallback={[1080, 310]} offset={[365, -110]}
            text="圆锥球头刀侧倾 18°～29° 灵巧避开叶片" accent={GOLD}
            startU={0.24} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.ac_sync} fallback={[480, 660]} offset={[-210, -145]}
            text="A 轴俯仰 + C 轴分度五轴默契配合" accent={GOLD}
            startU={0.40} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot11' && (
        <>
          <GoldLeaderPill
            track={a.st1} fallback={[390, 390]} offset={[-10, -155]}
            text="① Ti-6Al-4V 钛棒毛坯" accent={GOLD}
            startU={0.06} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.st2} fallback={[755, 395]} offset={[0, -225]}
            text="② 3+2 定轴大刀粗开槽" accent={GOLD}
            startU={0.18} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.st3} fallback={[1120, 395]} offset={[0, -155]}
            text="③ RTCP 五轴联动半精铣" accent={GOLD}
            startU={0.30} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <GoldLeaderPill
            track={a.st4} fallback={[1492, 405]} offset={[10, -225]}
            text="④ Ra 0.2 镜面航空叶轮 ✓" accent={EMERALD}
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
console.log(`⚛️ [Remotion EP04] Bundling @指尖3D 5-Axis CNC Obsidian-Gold Engine (concurrency=${cpuCount})...`);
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

  const tmpOut = `/content/_ep04_rem_${sid}.${ext}`;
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
    mjs_p = os.path.join(REMOTION_APP, "render_ep04.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    t0 = time.time()
    subprocess.check_call([f"{NODE_BIN}/node", mjs_p, manifest_path, anchors_path, out_dir], cwd=REMOTION_APP, env=env)
    print(f"🎉 Remotion EP04 全部 12 镜 2D 正交图板与 3D 标注渲染完成 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
