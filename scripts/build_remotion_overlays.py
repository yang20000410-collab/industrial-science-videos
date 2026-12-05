#!/usr/bin/env python3
import json, os, subprocess, sys, time

REMOTION_APP = "/content/remotion_env/app"
NODE_BIN = "/content/remotion_env/node/bin"

SHOT_OVERLAY_JSX = """import React, { useMemo } from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';
import katex from 'katex';
import 'katex/dist/katex.min.css';

const ALPHA_RAD = (20.0 * Math.PI) / 180.0;
const TAN_A = Math.tan(ALPHA_RAD);
const H_DELAY = 0.8 / Math.sin(ALPHA_RAD);
const S_MAX = 14.0;
const H_PULL_END = H_DELAY + S_MAX / TAN_A;

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
};

const kinematicTelemetry = (sid, u) => {
  let h = 0, s = 0, p = 0;
  if (sid === 'shot01') {
    h = 36.0 * smoothstep(0.08, 0.36, u);
    s = 0.0;
    p = u > 0.38 ? 68.0 * (0.6 + 0.4 * Math.abs(Math.sin(u * 48.0))) : 0.0;
  } else if (sid === 'shot02') {
    h = 82.0 * (1.0 - smoothstep(0.64, 0.84, u));
    s = 36.0 * (1.0 - smoothstep(0.12, 0.32, u));
    p = 0.0;
  } else if (sid === 'shot03') {
    h = 58.0 * smoothstep(0.10, 0.88, u);
    s = h <= H_DELAY ? 0.0 : h >= H_PULL_END ? S_MAX : (h - H_DELAY) * TAN_A;
    p = 0.0;
  } else if (sid === 'shot04') {
    h = 0.0;
    s = 0.0;
    p = 45.0 * Math.sin(Math.PI * smoothstep(0.08, 0.82, u));
  } else if (sid === 'shot05') {
    h = u <= 0.68 ? 15.0 * smoothstep(0.14, 0.64, u) : 15.0 * (1.0 - smoothstep(0.72, 0.95, u));
    s = h <= H_DELAY ? 0.0 : (h - H_DELAY) * TAN_A;
    p = 38.0 * Math.max(0.0, 1.0 - h / 0.8);
  } else {
    if (u < 0.20) {
      h = 38.0 * (1.0 - smoothstep(0.0, 0.18, u));
      p = 0.0;
    } else if (u < 0.40) {
      h = 0.0;
      p = 45.0 * Math.sin((Math.PI * (u - 0.20)) / 0.20);
    } else {
      h = 58.0 * smoothstep(0.42, 0.90, u);
      p = 0.0;
    }
    s = h <= H_DELAY ? 0.0 : h >= H_PULL_END ? S_MAX : (h - H_DELAY) * TAN_A;
  }
  return { h, s, p };
};

const SHOT_META = {
  shot01: { ch: '01', title: '痛点引入：侧孔倒扣为何会卡死模具？', en: 'UNDERCUT INTERFERENCE' },
  shot02: { ch: '02', title: '斜导柱滑块总成：四大核心机械组件', en: 'CORE-PULLING ASSEMBLY' },
  shot03: { ch: '03', title: '开模瞬间：斜面杠杆将竖直运动转为水平抽芯', en: 'KINEMATIC CONVERSION' },
  shot04: { ch: '04', title: '硬核细节一：斜导柱留 0.8mm 间隙不受弯曲力', en: 'LOAD ISOLATION & WEDGE LOCK' },
  shot05: { ch: '05', title: '硬核细节二：铲基锁紧角 β 必须比 α 大 2°~3°', en: 'ANTI-COLLISION ANGLE LAW' },
  shot06: { ch: '06', title: '纯机械时序闭环：开合模四步联动循环', en: 'FULL MECHANICAL CYCLE' },
};

const FormulaBadge = ({ latex, x, y, startU, endU, accent = '#FFD166', u, frame, fps, durationInFrames }) => {
  const startFrame = Math.floor(startU * durationInFrames);
  const sp = spring({
    frame: Math.max(0, frame - startFrame),
    fps,
    config: { damping: 14, stiffness: 140, mass: 0.75 },
  });
  const fadeOut = 1.0 - smoothstep(endU - 0.06, endU, u);
  const vis = frame >= startFrame ? sp * fadeOut : 0;
  const html = useMemo(() => katex.renderToString(latex, { throwOnError: false, displayMode: false }), [latex]);
  if (vis <= 0.01) return null;

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        transform: 'translate(-50%, -50%) scale(' + (0.86 + 0.14 * vis) + ')',
        opacity: vis,
        background: 'linear-gradient(135deg, rgba(9, 15, 28, 0.90), rgba(16, 28, 48, 0.84))',
        border: '2px solid ' + accent,
        borderRadius: 14,
        padding: '14px 28px',
        boxShadow: '0 12px 30px rgba(0,0,0,0.65), 0 0 22px ' + accent + '44',
        color: '#F8FAFC',
        fontSize: 27,
        whiteSpace: 'nowrap',
      }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

const CalloutPin = ({
  tx, ty, bx, by, bw = 520, bh = 84,
  title, subtitle, accent = '#58CEFF',
  startU, endU = 0.96, u, frame, fps, durationInFrames,
}) => {
  const startFrame = Math.floor(startU * durationInFrames);
  if (frame < startFrame) return null;
  const sp = spring({
    frame: frame - startFrame,
    fps,
    config: { damping: 15, stiffness: 135, mass: 0.8 },
  });
  const fadeOut = 1.0 - smoothstep(endU - 0.06, endU, u);
  const prog = sp * fadeOut;
  if (prog <= 0.01) return null;

  const elbowX = tx + (bx > tx ? 44 : -44);
  const elbowY = by + bh / 2;
  const endX = bx > tx ? bx : bx + bw;
  const pulseR = 10 + 3.5 * Math.sin(frame * 0.15);
  const pts = tx + ',' + ty + ' ' + elbowX + ',' + elbowY + ' ' + (elbowX + (endX - elbowX) * prog) + ',' + elbowY;

  return (
    <>
      <svg width={1920} height={1080} style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', opacity: prog }}>
        <circle cx={tx} cy={ty} r={pulseR + 6} fill="none" stroke={accent} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="5 4" />
        <circle cx={tx} cy={ty} r={pulseR} fill="none" stroke={accent} strokeWidth={2.8} />
        <circle cx={tx} cy={ty} r={4.2} fill="#FFFFFF" />
        <polyline points={pts} fill="none" stroke={accent} strokeWidth={2.8} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <div
        style={{
          position: 'absolute',
          left: bx,
          top: by,
          width: bw,
          minHeight: bh,
          opacity: prog,
          transform: 'translateX(' + ((1 - sp) * (bx > tx ? 24 : -24)) + 'px) scale(' + (0.92 + 0.08 * sp) + ')',
          background: 'linear-gradient(135deg, rgba(8, 14, 26, 0.90), rgba(15, 25, 44, 0.84))',
          border: '1.8px solid ' + accent,
          borderLeft: '6px solid ' + accent,
          borderRadius: 11,
          padding: '11px 18px',
          boxShadow: '0 10px 26px rgba(0,0,0,0.62), 0 0 16px ' + accent + '33',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
        }}
      >
        <div style={{ color: accent, fontSize: 22, fontWeight: 700, letterSpacing: 0.4, lineHeight: 1.25 }}>{title}</div>
        <div style={{ color: '#E2E8F0', fontSize: 17.5, fontWeight: 500, marginTop: 5, lineHeight: 1.25 }}>{subtitle}</div>
      </div>
    </>
  );
};

const VectorArrow = ({ x0, y0, x1, y1, color, label, lx, ly, opacity }) => {
  if (opacity <= 0.02) return null;
  const ang = Math.atan2(y1 - y0, x1 - x0);
  const head = 20;
  const pL = (x1 - head * Math.cos(ang - 0.46)) + ',' + (y1 - head * Math.sin(ang - 0.46));
  const pR = (x1 - head * Math.cos(ang + 0.46)) + ',' + (y1 - head * Math.sin(ang + 0.46));
  const poly = x1 + ',' + y1 + ' ' + pL + ' ' + pR;
  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={color} strokeWidth={7} strokeLinecap="round" />
        <polygon points={poly} fill={color} />
      </svg>
      {label && (
        <div
          style={{
            position: 'absolute',
            left: lx,
            top: ly,
            background: 'rgba(9, 15, 28, 0.88)',
            border: '2px solid ' + color,
            borderRadius: 8,
            padding: '6px 14px',
            color,
            fontSize: 21,
            fontWeight: 700,
            boxShadow: '0 6px 18px rgba(0,0,0,0.55)',
          }}
        >
          {label}
        </div>
      )}
    </div>
  );
};

const LiveTelemetryPanel = ({ sid, u, opacity, durationInFrames }) => {
  const samples = useMemo(() => {
    const pts = [];
    const steps = 90;
    for (let i = 0; i <= steps; i++) {
      const uu = i / steps;
      pts.push({ u: uu, ...kinematicTelemetry(sid, uu) });
    }
    return pts;
  }, [sid, durationInFrames]);

  if (sid === 'shot02' || opacity <= 0.02) return null;

  const cur = kinematicTelemetry(sid, u);
  const gw = 264, gh = 104;
  const activePts = samples.filter((pt) => pt.u <= u);
  activePts.push({ u, ...cur });

  const toPoly = (getter, maxVal) =>
    activePts
      .map((pt) => {
        const px = (pt.u * gw).toFixed(1);
        const py = (gh - 6 - (gh - 12) * Math.min(1.0, getter(pt) / maxVal)).toFixed(1);
        return px + ',' + py;
      })
      .join(' ');

  const polyH = toPoly((d) => d.h, 60.0);
  const polyS = toPoly((d) => d.s, 16.0);
  const polyP = toPoly((d) => d.p, 70.0);
  const hasP = activePts.some((d) => d.p > 0.5);
  const pColor = sid === 'shot01' ? '#FF5A5A' : '#6EE787';
  const pLabel = sid === 'shot01' ? 'JAM' : 'WDG';

  const dotX = u * gw;
  const dotY = gh - 6 - (gh - 12) * Math.min(1.0, cur.s / 16.0);

  return (
    <div
      style={{
        position: 'absolute',
        right: 46,
        bottom: 118,
        width: 446,
        height: 164,
        opacity,
        background: 'linear-gradient(145deg, rgba(8, 13, 24, 0.88), rgba(14, 24, 42, 0.84))',
        border: '1.8px solid rgba(88, 175, 245, 0.65)',
        borderRadius: 12,
        boxShadow: '0 12px 28px rgba(0,0,0,0.62)',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          height: 29,
          background: 'rgba(20, 36, 62, 0.92)',
          borderBottom: '1px solid rgba(88, 175, 245, 0.35)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 14px',
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: 12.5,
          fontWeight: 700,
          color: '#7DD3FC',
          letterSpacing: 0.8,
        }}
      >
        <span>LIVE TELEMETRY // KINEMATICS &amp; LOAD</span>
        <span style={{ color: '#38BDF8' }}>60Hz SYNC</span>
      </div>
      <div style={{ display: 'flex', padding: '10px 14px', gap: 14, alignItems: 'center' }}>
        <svg
          width={gw}
          height={gh}
          style={{
            background: 'rgba(4, 8, 15, 0.82)',
            border: '1px solid rgba(60, 92, 138, 0.55)',
            borderRadius: 6,
            flexShrink: 0,
          }}
        >
          {[0.25, 0.5, 0.75].map((r) => (
            <line key={r} x1={0} y1={gh * r} x2={gw} y2={gh * r} stroke="rgba(56, 88, 132, 0.38)" strokeWidth={1} />
          ))}
          {[0.25, 0.5, 0.75].map((r) => (
            <line key={r} x1={gw * r} y1={0} x2={gw * r} y2={gh} stroke="rgba(56, 88, 132, 0.25)" strokeWidth={1} />
          ))}
          <polyline points={polyH} fill="none" stroke="#FBBF24" strokeWidth={2.2} />
          {hasP && <polyline points={polyP} fill="none" stroke={pColor} strokeWidth={2.2} />}
          <polyline points={polyS} fill="none" stroke="#38BDF8" strokeWidth={3.0} />
          <circle cx={dotX} cy={dotY} r={4.5} fill="#FFFFFF" stroke="#38BDF8" strokeWidth={2} />
        </svg>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 14.5,
            fontWeight: 700,
          }}
        >
          <div style={{ color: '#FBBF24' }}>H : {cur.h.toFixed(1).padStart(5, ' ')} mm</div>
          <div style={{ color: '#38BDF8' }}>S : {cur.s.toFixed(1).padStart(5, ' ')} mm</div>
          <div style={{ color: pColor }}>{pLabel}: {cur.p.toFixed(1).padStart(4, ' ')}MPa</div>
        </div>
      </div>
    </div>
  );
};

export const ShotOverlay = ({ shotId = 'shot03' }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const u = frame / Math.max(1, durationInFrames - 1);
  const meta = SHOT_META[shotId] || SHOT_META.shot01;

  const headerSpring = spring({
    frame,
    fps,
    config: { damping: 15, stiffness: 125, mass: 0.85 },
  });
  const endFade = 1.0 - smoothstep(0.94, 1.0, u);
  const masterVis = headerSpring * endFade;

  const scanActive = u < 0.08;
  const scanU = u / 0.08;
  const scanY = 54 + 970 * scanU;
  const scanAlpha = scanActive ? Math.sin(Math.PI * scanU) * 0.65 : 0;
  const pulse01 = 0.65 + 0.35 * Math.sin(frame * 0.22);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: 'transparent',
        fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", sans-serif',
        overflow: 'hidden',
      }}
    >
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, opacity: 0.55 * masterVis, pointerEvents: 'none' }}>
        <path d="M 32 56 L 32 26 L 62 26" fill="none" stroke="#58C4FF" strokeWidth={2.2} />
        <path d="M 1858 26 L 1888 26 L 1888 56" fill="none" stroke="#58C4FF" strokeWidth={2.2} />
        <path d="M 32 1024 L 32 1054 L 62 1054" fill="none" stroke="#58C4FF" strokeWidth={2.2} />
        <path d="M 1858 1054 L 1888 1054 L 1888 1024" fill="none" stroke="#58C4FF" strokeWidth={2.2} />
      </svg>

      {scanAlpha > 0.02 && (
        <div
          style={{
            position: 'absolute',
            left: 40,
            right: 40,
            top: scanY - 18,
            height: 20,
            background: 'linear-gradient(180deg, rgba(56,189,248,0), rgba(88,215,255,' + (scanAlpha * 0.32).toFixed(3) + '))',
            borderBottom: '2px solid rgba(125, 225, 255, ' + scanAlpha.toFixed(3) + ')',
            pointerEvents: 'none',
          }}
        />
      )}

      <div
        style={{
          position: 'absolute',
          left: 52,
          top: 40,
          width: 668,
          padding: '12px 22px 13px 24px',
          background: 'linear-gradient(135deg, rgba(9, 15, 28, 0.90), rgba(17, 28, 48, 0.82))',
          border: '1.8px solid rgba(96, 142, 205, 0.68)',
          borderLeft: '7px solid #FFC43D',
          borderRadius: 12,
          boxShadow: '0 12px 28px rgba(0,0,0,0.58)',
          transform: 'translateX(' + ((1 - headerSpring) * -48) + 'px)',
          opacity: masterVis,
        }}
      >
        <div
          style={{
            fontFamily: '"JetBrains Mono", monospace',
            fontSize: 15,
            fontWeight: 700,
            color: '#FCD34D',
            letterSpacing: 1.1,
          }}
        >
          CHAPTER {meta.ch}  |  {meta.en}  //  PROGRESS {(u * 100).toFixed(0)}%
        </div>
        <div style={{ fontSize: 26.5, fontWeight: 700, color: '#F8FAFC', marginTop: 4, letterSpacing: 0.3 }}>
          {meta.title}
        </div>
      </div>

      <LiveTelemetryPanel sid={shotId} u={u} opacity={masterVis} durationInFrames={durationInFrames} />

      {shotId === 'shot01' && (
        <>
          <CalloutPin
            tx={1055} ty={515} bx={1210} by={305} bw={548} bh={88}
            title="▲ 侧向倒扣干涉区 (Undercut = 7.5 mm)"
            subtitle="直上直下强行顶出 → 模仁直接剪断塑件侧壁"
            accent="#FF5858"
            startU={0.18} endU={0.95} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <VectorArrow
            x0={860} y0={620} x1={860} y1={440}
            color="#FF4D4D"
            opacity={smoothstep(0.18, 0.28, u) * (1 - smoothstep(0.90, 0.97, u)) * pulse01}
          />
        </>
      )}

      {shotId === 'shot02' && (
        <>
          <CalloutPin
            tx={1015} ty={385} bx={1315} by={205} bw={510} bh={82}
            title="● 20° 斜导柱 (Angle Pin)"
            subtitle="开模时将竖直拉力平滑转化为水平抽芯推力"
            accent="#FCD34D"
            startU={0.28} endU={0.95} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <CalloutPin
            tx={1145} ty={460} bx={1315} by={332} bw={510} bh={82}
            title="■ 23° 铲基 / 锁紧块 (Wedge)"
            subtitle="合模抵死滑块背面斜面，刚性扛住注塑高压"
            accent="#38BDF8"
            startU={0.42} endU={0.95} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <CalloutPin
            tx={1045} ty={555} bx={1315} by={459} bw={510} bh={82}
            title="◆ 滑块 + 侧型芯 (Slider)"
            subtitle="沿动模 T 型导槽水平精密往复抽芯与复位"
            accent="#E2E8F0"
            startU={0.14} endU={0.95} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <CalloutPin
            tx={1245} ty={625} bx={1315} by={586} bw={510} bh={82}
            title="▲ 末端限位挡块 (Stopper)"
            subtitle="抽芯到位后精准锁住滑块位置，防合模撞针"
            accent="#FB7185"
            startU={0.56} endU={0.95} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot03' && (
        <>
          <FormulaBadge
            latex={'S = (H - H_{@text{delay}})@cdot@tan@alpha @quad (@alpha = 20^@circ,@; S_{@max} = 14.0@,@text{mm})'.replaceAll('@', String.fromCharCode(92))}
            x={1375} y={148} startU={0.15} endU={0.96} accent="#FCD34D"
            u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <VectorArrow
            x0={655} y0={405} x1={655} y1={235} color="#FCD34D"
            label="定模上移 +H" lx={674} ly={280}
            opacity={smoothstep(0.15, 0.25, u) * (1 - smoothstep(0.68, 0.78, u))}
          />
          <VectorArrow
            x0={1050} y0={585} x1={1265} y1={585} color="#38BDF8"
            label="滑块抽芯 +S (14 mm)" lx={1050} ly={604}
            opacity={smoothstep(0.15, 0.25, u) * (1 - smoothstep(0.68, 0.78, u))}
          />
        </>
      )}

      {shotId === 'shot04' && (
        <>
          <CalloutPin
            tx={965} ty={470} bx={110} by={248} bw={548} bh={84}
            title="● 斜孔单边留隙 Δc = 0.8 mm"
            subtitle="合模状态导柱悬空不受力 → 弯曲应力 0 MPa"
            accent="#FCD34D"
            startU={0.20} endU={0.96} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <CalloutPin
            tx={1155} ty={505} bx={1265} by={256} bw={560} bh={86}
            title="■ 铲基斜面 100% 刚性承压"
            subtitle="正面顶住数十兆帕熔体侧向胀模力，保护导柱"
            accent="#38BDF8"
            startU={0.45} endU={0.96} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          {[455, 520, 585].map((yy) => (
            <VectorArrow
              key={yy} x0={720} y0={yy} x1={900} y1={yy} color="#FB923C"
              opacity={smoothstep(0.45, 0.58, u) * (1 - smoothstep(0.91, 0.98, u))}
            />
          ))}
          <VectorArrow
            x0={1290} y0={520} x1={1135} y1={520} color="#38BDF8"
            opacity={smoothstep(0.45, 0.58, u) * (1 - smoothstep(0.91, 0.98, u))}
          />
          <FormulaBadge
            latex={'@Delta c = 0.8@,@text{mm} @implies F_{@text{pin}} = 0@,@text{N},@quad F_{@text{melt}} @xrightarrow{100@%} @text{Wedge}'.replaceAll('@', String.fromCharCode(92))}
            x={680} y={858} startU={0.50} endU={0.96} accent="#6EE787"
            u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot05' && (
        <>
          <FormulaBadge
            latex={'@beta = @alpha + (2^@circ @sim 3^@circ) = 23^@circ > 20^@circ'.replaceAll('@', String.fromCharCode(92))}
            x={1355} y={152} startU={0.14} endU={0.96} accent="#38BDF8"
            u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <CalloutPin
            tx={1130} ty={485} bx={1260} by={324} bw={565} bh={88}
            title="① 铲基 (β=23°) 率先脱离解锁"
            subtitle="开模前 2.34 mm 行程内瞬间拉开安全避让间隙"
            accent="#38BDF8"
            startU={0.35} endU={0.96} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
          <CalloutPin
            tx={985} ty={455} bx={1260} by={446} bw={565} bh={88}
            title="② 斜导柱 (α=20°) 接棒平稳抽芯"
            subtitle="消除滞后间隙后无冲击推动滑块水平外移"
            accent="#FCD34D"
            startU={0.54} endU={0.96} u={u} frame={frame} fps={fps} durationInFrames={durationInFrames}
          />
        </>
      )}

      {shotId === 'shot06' && (
        <div
          style={{
            position: 'absolute',
            left: 945,
            top: 46,
            display: 'flex',
            gap: 12,
            opacity: masterVis,
          }}
        >
          {['① 合模锁紧', '② 高压注塑', '③ 斜导柱抽芯', '④ 顶针脱模'].map((st, idx) => {
            const activeIdx = Math.min(3, Math.floor(u * 4.2));
            const isAct = idx === activeIdx;
            return (
              <div
                key={st}
                style={{
                  padding: '12px 20px',
                  borderRadius: 10,
                  fontSize: 20,
                  fontWeight: 700,
                  background: isAct ? 'linear-gradient(135deg, #FFC43D, #F59E0B)' : 'rgba(14, 22, 36, 0.85)',
                  color: isAct ? '#0B1120' : '#CBD5E1',
                  border: isAct ? '2px solid #FEF08A' : '1.5px solid rgba(90, 120, 165, 0.55)',
                  boxShadow: isAct ? '0 0 22px rgba(251, 191, 36, 0.55)' : '0 6px 16px rgba(0,0,0,0.45)',
                  transform: 'scale(' + (isAct ? 1.05 : 1.0) + ')',
                }}
              >
                {st}
              </div>
            );
          })}
        </div>
      )}
    </AbsoluteFill>
  );
};
"""

INDEX_JSX = """import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { ShotOverlay } from './ShotOverlay';

export const RemotionRoot = () => {
  return (
    <Composition
      id="ShotOverlay"
      component={ShotOverlay}
      durationInFrames={600}
      fps={60}
      width={1920}
      height={1080}
      defaultProps={{ shotId: 'shot03' }}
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
"""

RENDER_MJS = """import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const [manifestPath, outDir, onlyShot] = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
fs.mkdirSync(outDir, { recursive: true });

const cpuCount = Math.min(4, Math.max(2, os.cpus().length));
console.log('[Remotion 4] Webpack bundling React + Spring + KaTeX HUD (vCPU=' + cpuCount + ')...');
const t0 = Date.now();

const bundleLocation = await bundle({
  entryPoint: path.resolve('./src/index.jsx'),
  webpackOverride: (config) => config,
});
console.log('[Remotion 4] Bundle ready in ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');

const shots = onlyShot ? manifest.shots.filter((s) => s.id === onlyShot) : manifest.shots;

for (const rec of shots) {
  const sid = rec.id;
  const frames = onlyShot ? Math.min(60, rec.frames) : rec.frames;
  const outMov = path.join(outDir, sid + '_overlay.mov');
  if (!onlyShot && fs.existsSync(outMov) && fs.statSync(outMov).size > 150 * 1024 * 1024) { console.log('  [Remotion Cached] ' + sid + ' (' + (fs.statSync(outMov).size/1048576).toFixed(1) + ' MB)'); continue; }
  const ts = Date.now();
  const inputProps = { shotId: sid, durationInFrames: frames };

  const composition = await selectComposition({
    serveUrl: bundleLocation,
    id: 'ShotOverlay',
    inputProps,
    chromiumOptions: { enableMultiProcessOnLinux: true },
  });

  await renderMedia({
    composition,
    serveUrl: bundleLocation,
    codec: 'prores',
    proresProfile: '4444',
    imageFormat: 'png',
    pixelFormat: 'yuva444p10le',
    outputLocation: '/content/_rem_tmp_' + sid + '.mov',
    inputProps,
    concurrency: cpuCount,
    chromiumOptions: { enableMultiProcessOnLinux: true },
    logLevel: 'warn',
  });

  const dt = (Date.now() - ts) / 1000;
  fs.copyFileSync('/content/_rem_tmp_' + sid + '.mov', outMov);
  fs.unlinkSync('/content/_rem_tmp_' + sid + '.mov');
  const mb = fs.statSync(outMov).size / 1024 / 1024;
  console.log('  [Remotion OK] ' + sid + ' (' + frames + 'f) -> ' + mb.toFixed(1) + ' MB in ' + dt.toFixed(1) + 's (' + (frames / dt).toFixed(1) + ' fps)');
}
"""

def main(manifest_path: str, shm_ov_dir: str, only_shot: str = ""):
    src_dir = os.path.join(REMOTION_APP, "src")
    os.makedirs(src_dir, exist_ok=True)
    os.makedirs(shm_ov_dir, exist_ok=True)
    with open(os.path.join(src_dir, "ShotOverlay.jsx"), "w", encoding="utf-8") as f:
        f.write(SHOT_OVERLAY_JSX)
    with open(os.path.join(src_dir, "index.jsx"), "w", encoding="utf-8") as f:
        f.write(INDEX_JSX)
    render_mjs = os.path.join(REMOTION_APP, "render_all_shots.mjs")
    with open(render_mjs, "w", encoding="utf-8") as f:
        f.write(RENDER_MJS)
    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    cmd = [f"{NODE_BIN}/node", render_mjs, manifest_path, shm_ov_dir]
    if only_shot:
        cmd.append(only_shot)
    t0 = time.time()
    subprocess.check_call(cmd, cwd=REMOTION_APP, env=env)
    print(f"Remotion 4.x overlays complete in {time.time() - t0:.1f}s", flush=True)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3] if len(sys.argv) > 3 else "")
