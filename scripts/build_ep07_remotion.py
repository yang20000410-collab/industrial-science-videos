#!/usr/bin/env python3
"""
EP07 《一团惰性气体撑起的精密焊缝——氩弧焊（TIG）硬核原理精讲》(中英双语版)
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

REMOTION_APP = "/content/_ep07_remotion_app"
NODE_BIN = "/content/remotion_env/node/bin"

# 4 个 3D 镜头的中英双语胶囊定义: (anchor_key, offset_xy, start_u, color_hex, rgb_float, label_cn, label_en)
CALLOUT_SPECS = {
    "shot01": [
        ("fish_scale",   [ 370, -195], 0.08, "#F5B857", (0.961, 0.722, 0.341), "金银叠瓦鱼鳞焊缝（零飞溅 · 免敲渣）", "Golden Fish-Scale Bead (Zero Spatter & Slag)"),
        ("v_groove_toe", [-330, -145], 0.22, "#F5B857", (0.961, 0.722, 0.341), "60° V 型坡口全熔透焊趾融合线",        "60° V-Groove Full-Penetration Toe Line"),
        ("sus304_plate", [ 375, -110], 0.36, "#1FD18A", (0.122, 0.820, 0.541), "304 薄壁不锈钢母材 · 热变形极小 ✓",    "SUS304 Thin Stainless · Minimal Distortion ✓"),
    ],
    "shot04": [
        ("alumina_cup",  [ 390, -155], 0.07, "#F5B857", (0.961, 0.722, 0.341), "8号氧化铝气镜瓷嘴（后倾 15° 喷纯氩）", "#8 Alumina Gas-Lens Cup (15° Tilt Argon Flow)"),
        ("tungsten_arc", [ 410,   25], 0.22, "#38BDF8", (0.220, 0.741, 0.973), "铈钨极稳住 2mm 弧长（烧出明亮熔池）",  "2mm Tungsten Arc Gap (Mirror Molten Pool)"),
        ("filler_wire",  [-240, -195], 0.38, "#1FD18A", (0.122, 0.820, 0.541), "ER308L 焊丝 15° 小角一点一退 ✓",      "ER308L Filler Wire Dabbing at 15° ✓"),
    ],
    "shot06": [
        ("cup_nozzle",   [ 400, -135], 0.07, "#F5B857", (0.961, 0.722, 0.341), "层流氩气钟罩（彻底隔绝空气氧氮）",     "Laminar Argon Bell (Locks Out O₂ & N₂)"),
        ("cone_30deg",   [-420, -135], 0.22, "#F5B857", (0.961, 0.722, 0.341), "钨尖轴向精磨 30° 锥角（聚束不发散）",  "30° Lengthwise-Ground Tungsten Cone"),
        ("plasma_arc",   [ 410,   25], 0.38, "#38BDF8", (0.220, 0.741, 0.973), "高频高压隔空击穿 · 蓝紫氩弧柱 ✓",      "HF Non-Contact Ignition · Plasma Column ✓"),
    ],
    "shot11": [
        ("st1", [-15, -175], 0.06, "#F5B857", (0.961, 0.722, 0.341), "① 60° 坡口除油打磨",      "① Degreased 60° Bevel"),
        ("st2", [  0, -225], 0.18, "#F5B857", (0.961, 0.722, 0.341), "② 轴向磨钨 + 气镜装配",   "② Ground Tungsten & Gas Lens"),
        ("st3", [  0, -185], 0.30, "#38BDF8", (0.220, 0.741, 0.973), "③ 充氩单面焊双面打底",     "③ Purged Full-Root Pass"),
        ("st4", [ 15, -280], 0.44, "#1FD18A", (0.122, 0.820, 0.541), "④ 脉冲金银鱼鳞成品 ✓",    "④ Golden Fish-Scale Cap ✓"),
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
const GOLD_DEEP = '#D9861C';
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
    <div
      style={{
        position: 'absolute', right: 44, top: 30,
        display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
        background: 'rgb(20, 16, 12)', border: `1.5px solid ${CARD_BORDER}`,
        borderRadius: 22, padding: '9px 22px', opacity,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
        {[1, 2, 3, 4, 5, 6].map((idx) => (
          <div
            key={idx}
            style={{
              width: idx === chapter ? 11 : 8, height: idx === chapter ? 11 : 8, borderRadius: '50%',
              background: idx <= chapter ? GOLD : 'rgba(255,255,255,0.22)',
            }}
          />
        ))}
        <span style={{ color: '#F5EFE6', fontSize: 19, fontWeight: 800, marginLeft: 8, letterSpacing: 0.6 }}>
          {label}
        </span>
      </div>
      {isOrtho && (
        <span style={{ color: GOLD, fontSize: 13, fontWeight: 700, marginTop: 3 }}>
          {lang === 'en' ? 'Orthographic Engineering View' : '正交工程图解'}
        </span>
      )}
    </div>
  );
};

const DualToneSubtitle = ({ subWhite, subGold, showGold, is3D, opacity }) => {
  return (
    <div
      style={{
        position: 'absolute', left: 0, right: 0, bottom: 32,
        display: 'flex', flexDirection: 'column', alignItems: 'center', pointerEvents: 'none', opacity,
      }}
    >
      <div
        style={{
          background: is3D ? 'rgb(16, 13, 10)' : 'rgba(14, 11, 8, 0.88)',
          border: is3D ? '1.5px solid rgba(245, 184, 87, 0.42)' : '1px solid rgba(245, 184, 87, 0.25)',
          borderRadius: 20, padding: '13px 34px 15px 34px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, maxWidth: 1800,
        }}
      >
        <div style={{ color: '#F5F2EB', fontSize: 28, fontWeight: 800, letterSpacing: 0.6, whiteSpace: 'nowrap' }}>
          {subWhite}
        </div>
        <div
          style={{
            fontSize: 33, fontWeight: 900, letterSpacing: 0.7, whiteSpace: 'nowrap',
            background: `linear-gradient(180deg, ${GOLD_BRIGHT} 0%, ${GOLD} 55%, ${GOLD_DEEP} 100%)`,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            opacity: showGold, transform: `translateY(${(1 - showGold) * 10}px)`,
          }}
        >
          {subGold}
        </div>
      </div>
    </div>
  );
};

/* ==================== 8 张中英双语氩弧焊正交工程图板 ==================== */

/* [Shot 02] 三大焊接工艺对比卡 */
const Scene02CompareCards = ({ frame, fps, durationInFrames, lang }) => {
  const en = lang === 'en';
  const cards = [
    {
      title: en ? 'Stick Welding (SMAW)' : '手工焊条电弧焊 (SMAW)',
      verdict: en ? '✕ Slag & Burn-Through' : '✕ 药皮焊渣 · 薄板烧穿',
      desc: en ? 'Flux coating spatters molten slag; 1mm sheet burns right through' : '焊条裹药皮满天飞溅，焊完必敲渣，1毫米薄板一碰就烧穿',
      ok: 'bad', delay: 0.04, mode: 'smaw',
    },
    {
      title: en ? 'MIG / MAG Wire (GMAW)' : '二保焊气保焊 (MIG/MAG)',
      verdict: en ? '△ Fast Yet High Heat' : '△ 焊丝即电极 · 热输入猛',
      desc: en ? 'Wire feeds directly as the arc; fast on thick steel but rough on thin tube' : '焊丝自己导电熔化，厚板效率高，但热输入太猛难控精细鱼鳞',
      ok: 'mid', delay: 0.20, mode: 'mig',
    },
    {
      title: en ? 'TIG Welding (GTAW)' : '钨极氩弧焊 (TIG / GTAW)',
      verdict: en ? '✓ Surgical Precision' : '✓ 热源与送丝彻底分家',
      desc: en ? 'Non-melting tungsten controls heat while hand-fed wire builds clean scales' : '钨针只放电不熔化，左手按需点送焊丝，零飞溅焊透 0.5mm 薄壁！',
      ok: 'good', delay: 0.36, mode: 'tig',
    },
  ];
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 165, height: 610, display: 'flex', gap: 34 }}>
      {cards.map((c, i) => {
        const stF = Math.floor(c.delay * durationInFrames);
        const sp = frame >= stF ? spring({ frame: frame - stF, fps, config: { damping: 14, stiffness: 130 } }) : 0;
        const bCol = c.ok === 'good' ? GOLD_BRIGHT : c.ok === 'mid' ? '#EAB308' : 'rgba(255,95,95,0.58)';
        return (
          <div
            key={i}
            style={{
              flex: 1, background: c.ok === 'good' ? 'rgba(38,28,15,0.95)' : 'rgba(22,18,15,0.92)',
              border: `2.4px solid ${bCol}`, borderRadius: 22, padding: '28px 24px',
              display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center',
              opacity: sp, transform: `translateY(${(1 - sp) * 34}px)`,
            }}
          >
            <div style={{ color: c.ok === 'good' ? GOLD_BRIGHT : '#F2ECE1', fontSize: 27, fontWeight: 900, textAlign: 'center' }}>
              {c.title}
            </div>
            <svg width={380} height={225} viewBox="0 0 380 225">
              <rect x={45} y={175} width={290} height={24} rx={4} fill="#525B68" />
              {c.mode === 'smaw' && (
                <>
                  <line x1={230} y1={28} x2={185} y2={155} stroke="#D97706" strokeWidth={12} />
                  <circle cx={185} cy={166} r={14} fill={RED_WARN} opacity={0.85} />
                  <circle cx={135} cy={142} r={5} fill={GOLD_BRIGHT} />
                  <circle cx={242} cy={138} r={6} fill={RED_WARN} />
                  <circle cx={112} cy={162} r={4} fill={GOLD_BRIGHT} />
                  <text x={190} y={108} fill={RED_WARN} fontSize={18} fontWeight="800" textAnchor="middle">
                    {en ? 'Spatter & Slag Crust' : '飞溅颗粒 + 厚药皮焊渣'}
                  </text>
                </>
              )}
              {c.mode === 'mig' && (
                <>
                  <rect x={166} y={24} width={48} height={66} rx={6} fill="#78716C" />
                  <line x1={190} y1={90} x2={190} y2={168} stroke={GOLD_BRIGHT} strokeWidth={5} />
                  <ellipse cx={190} cy={172} rx={36} ry={11} fill="#F59E0B" />
                  <text x={190} y={136} fill="#FDE047" fontSize={18} fontWeight="800" textAnchor="middle">
                    {en ? 'Wire = Live Electrode' : '焊丝带电连续猛熔'}
                  </text>
                </>
              )}
              {c.mode === 'tig' && (
                <>
                  <path d="M 135 175 Q 195 95 255 175 Z" fill="rgba(56,189,248,0.20)" stroke={CYAN} strokeWidth={2} strokeDasharray="5 4" />
                  <polygon points="198,28 228,36 214,98 192,92" fill="#C06C78" />
                  <polygon points="202,94 206,95 201,152" fill="#E2E8F0" />
                  <polygon points="200,152 186,175 212,175" fill="rgba(56,189,248,0.65)" />
                  <line x1={82} y1={142} x2={176} y2={168} stroke={EMERALD} strokeWidth={4.5} />
                  <text x={190} y={214} fill={EMERALD} fontSize={17} fontWeight="800" textAnchor="middle">
                    {en ? 'Pure Argon Shield + Separate Wire ✓' : '纯氩钟罩 + 独立点丝零飞溅 ✓'}
                  </text>
                </>
              )}
            </svg>
            <div style={{ color: '#CFC7BA', fontSize: 19, lineHeight: 1.5, textAlign: 'center' }}>{c.desc}</div>
            <div
              style={{
                padding: '9px 26px', borderRadius: 28,
                background: c.ok === 'good' ? 'rgba(31,209,138,0.16)' : 'rgba(255,95,95,0.14)',
                border: `1.8px solid ${c.ok === 'good' ? EMERALD : c.ok === 'mid' ? '#EAB308' : RED_WARN}`,
                color: c.ok === 'good' ? EMERALD : c.ok === 'mid' ? '#FDE047' : RED_WARN,
                fontSize: 21, fontWeight: 900,
              }}
            >
              {c.verdict}
            </div>
          </div>
        );
      })}
    </div>
  );
};

/* [Shot 03] WP 氩弧焊枪正交剖面: 3422°C 钨极 + 1.38x 重氩气层流罩 */
const Scene03TorchStructure = ({ frame, lang }) => {
  const en = lang === 'en';
  const pulse = 0.85 + 0.15 * Math.sin(frame * 0.14);
  return (
    <div style={{ position: 'absolute', left: 105, right: 105, top: 145, height: 650, display: 'flex', gap: 42 }}>
      <div style={{ flex: 1.18, background: 'rgba(24,19,14,0.94)', border: `2.2px solid ${CARD_BORDER}`, borderRadius: 22, padding: 22 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
          {en ? 'GTAW Torch Cutaway: Non-Consumable Tungsten + Laminar Argon Bell' : '氩弧焊枪正交剖面：3422°C 不化钨针 + 纯氩层流钟罩'}
        </div>
        <svg width={880} height={540} viewBox="0 0 880 540">
          {/* 母材钢板与液态熔池 */}
          <rect x={110} y={430} width={660} height={54} rx={6} fill="#475569" stroke="#94A3B8" strokeWidth={2} />
          <ellipse cx={440} cy={432} rx={64} ry={14} fill="#F59E0B" />
          <text x={440} y={466} fill="#FFF" fontSize={20} fontWeight="800" textAnchor="middle">
            {en ? '304 Stainless Base Metal (Melts at ~1450°C)' : '304 不锈钢母材与液态熔池（约 1450°C 熔化）'}
          </text>

          {/* 氩气层流透明钟罩 */}
          <path d="M 355 240 Q 300 350 230 430 L 650 430 Q 580 350 525 240 Z" fill="rgba(56,189,248,0.16)" stroke={CYAN} strokeWidth={2.5} strokeDasharray="8 6" />
          <text x={245} y={375} fill={CYAN} fontSize={20} fontWeight="900">
            {en ? '99.99% Argon Shield' : '99.99% 纯氩层流罩'}
          </text>
          <text x={245} y={403} fill="#BAE6FD" fontSize={17} fontWeight="700">
            {en ? '(1.38× denser than air ↓)' : '（比空气重 38% 稳稳下沉 ↓）'}
          </text>

          {/* 氧化铝紫红瓷嘴 (左右剖切壁) */}
          <polygon points="355,90 385,90 375,245 345,245" fill="#BE5B6B" stroke="#F4ACB7" strokeWidth={2} />
          <polygon points="525,90 495,90 505,245 535,245" fill="#BE5B6B" stroke="#F4ACB7" strokeWidth={2} />
          {/* 气体透镜多层铜网 */}
          <rect x={378} y={172} width={124} height={22} rx={4} fill="#D97706" stroke={GOLD_BRIGHT} strokeWidth={2} />
          <text x={655} y={188} fill={GOLD_BRIGHT} fontSize={20} fontWeight="800">
            {en ? '← Gas Lens Diffuser Mesh' : '← 气体透镜均流铜网'}
          </text>
          <text x={655} y={125} fill="#F4ACB7" fontSize={20} fontWeight="800">
            {en ? '← Alumina Ceramic Nozzle' : '← 氧化铝耐高温紫红瓷嘴'}
          </text>

          {/* 中心铈钨电极 + 蓝紫电弧锥 */}
          <rect x={428} y={36} width={24} height={255} fill="#CBD5E1" stroke="#F8FAFC" strokeWidth={2} />
          <polygon points="428,291 452,291 440,342" fill="#E2E8F0" stroke={GOLD_BRIGHT} strokeWidth={2} />
          <polygon points="440,342 392,428 488,428" fill="rgba(56,189,248,0.55)" opacity={pulse} />
          <text x={115} y={306} fill={GOLD_BRIGHT} fontSize={21} fontWeight="900">
            {en ? '2% Lanthanated Tungsten →' : '铈钨/镧钨电极 →'}
          </text>
          <text x={115} y={334} fill={EMERALD} fontSize={19} fontWeight="800">
            {en ? 'Melting Pt: 3422°C (Never Melts!)' : '熔点 3422°C（只放电绝不熔化！）'}
          </text>
        </svg>
      </div>

      <div style={{ flex: 0.88, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div style={{ background: 'rgba(34,26,15,0.95)', border: `2.4px solid ${GOLD_BRIGHT}`, borderRadius: 20, padding: '28px 28px' }}>
          <div style={{ color: GOLD_BRIGHT, fontSize: 25, fontWeight: 900, marginBottom: 12 }}>
            {en ? '⚡ Secret 1: Why Tungsten Never Melts' : '⚡ 核心秘诀一：为什么叫“非熔化极”？'}
          </div>
          <div style={{ color: '#F5EFE6', fontSize: 20, lineHeight: 1.58 }}>
            {en
              ? 'Tungsten boasts the highest melting point of all pure metals at 3,422°C—more than double stainless steel (1,450°C) and 5× aluminum (660°C), acting purely as an indestructible arc torch!'
              : '金属钨是自然界熔点最高的纯金属（3422°C），比不锈钢（1450°C）高出一倍多！它只负责维持高温电弧把母材烧化，自己毫发无损。'}
          </div>
        </div>
        <div style={{ background: 'rgba(16,28,36,0.95)', border: `2.4px solid ${CYAN}`, borderRadius: 20, padding: '28px 28px' }}>
          <div style={{ color: CYAN, fontSize: 25, fontWeight: 900, marginBottom: 12 }}>
            {en ? '🛡️ Secret 2: Why Pure Argon Beats Helium/CO₂' : '🛡️ 核心秘诀二：为什么偏偏选氩气（Ar）？'}
          </div>
          <div style={{ color: '#E0F2FE', fontSize: 20, lineHeight: 1.58 }}>
            {en
              ? 'Argon is 100% chemically inert (zero reaction with molten titanium or steel) AND 38% heavier than air, blanketing the weld pool smoothly without floating away!'
              : '氩气是零化学反应的惰性气体，高温下绝不与铁水、钛水发生反应；而且密度是空气的 1.38 倍，喷出后稳稳趴在熔池表面赶走氧气！'}
          </div>
        </div>
      </div>
    </div>
  );
};

/* [Shot 05] 75°+15°=90° 黄金直角 vs 新手丝头撤出氩气罩氧化气孔 */
const Scene05AnglesAndShield = ({ frame, lang }) => {
  const en = lang === 'en';
  const dab = 0.5 - 0.5 * Math.cos(frame * 0.10);
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 150, height: 640, display: 'flex', gap: 38 }}>
      {/* 左: 正确示范 */}
      <div style={{ flex: 1, background: 'rgba(18,30,24,0.94)', border: `2.5px solid ${EMERALD}`, borderRadius: 22, padding: 24 }}>
        <div style={{ color: EMERALD, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          {en ? '✓ Golden 90° Rule: Hot Wire Stays Inside Argon' : '✓ 标准动作：枪丝成 90° 直角，丝头不离氩气罩'}
        </div>
        <svg width={800} height={510} viewBox="0 0 800 510">
          <rect x={70} y={390} width={660} height={44} rx={5} fill="#475569" />
          <path d="M 270 390 Q 430 225 590 390 Z" fill="rgba(56,189,248,0.20)" stroke={CYAN} strokeWidth={2.5} strokeDasharray="7 5" />
          {/* 焊枪后倾 15° (与钢板成 75°) */}
          <g transform="translate(465, 365) rotate(15)">
            <rect x={-22} y={-220} width={44} height={140} rx={6} fill="#BE5B6B" />
            <polygon points="-7,-80 7,-80 0,0" fill="#F8FAFC" />
          </g>
          {/* 焊丝 15° 仅在罩内微退 4mm */}
          <g transform={`translate(${375 - dab * 28}, ${372 - dab * 7}) rotate(-15)`}>
            <rect x={-240} y={-5} width={240} height={10} rx={4} fill={EMERALD} />
            <circle cx={0} cy={0} r={6.5} fill={GOLD_BRIGHT} />
          </g>
          <text x={595} y={220} fill={GOLD_BRIGHT} fontSize={21} fontWeight="900">
            {en ? 'Torch: 75° to Plate' : '焊枪倾角：75°（后倾15°）'}
          </text>
          <text x={175} y={295} fill={EMERALD} fontSize={21} fontWeight="900">
            {en ? 'Filler Rod: 15° (90° to Torch)' : '焊丝贴板：15°（枪丝夹角 90°）'}
          </text>
          <rect x={140} y={450} width={520} height={44} rx={22} fill="rgb(16,38,28)" stroke={EMERALD} strokeWidth={2} />
          <text x={400} y={479} fill="#A7F3D0" fontSize={20} fontWeight="900" textAnchor="middle">
            {en ? 'Retract Only 3–5mm Inside Argon → Mirror Silver Weld ✓' : '回撤仅 3～5mm 始终泡在氩气里 → 焊缝银亮零气孔 ✓'}
          </text>
        </svg>
      </div>

      {/* 右: 新手翻车 */}
      <div style={{ flex: 1, background: 'rgba(34,18,18,0.94)', border: `2.5px solid ${RED_WARN}`, borderRadius: 22, padding: 24 }}>
        <div style={{ color: RED_WARN, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          {en ? '✕ Rookie Mistake: Pulling Red-Hot Wire Into Air!' : '✕ 新手致命翻车：点完把滚烫丝头抽到空气里！'}
        </div>
        <svg width={800} height={510} viewBox="0 0 800 510">
          <rect x={70} y={390} width={660} height={44} rx={5} fill="#475569" />
          <path d="M 310 390 Q 455 235 600 390 Z" fill="rgba(56,189,248,0.16)" stroke={CYAN} strokeWidth={2} strokeDasharray="7 5" />
          <g transform="translate(475, 365) rotate(15)">
            <rect x={-22} y={-220} width={44} height={140} rx={6} fill="#BE5B6B" />
            <polygon points="-7,-80 7,-80 0,0" fill="#F8FAFC" />
          </g>
          {/* 焊丝大幅抽离保护圈，丝头变黑结球 */}
          <g transform={`translate(${245 - dab * 45}, ${295 - dab * 22}) rotate(-28)`}>
            <rect x={-210} y={-5} width={210} height={10} rx={4} fill="#94A3B8" />
            <circle cx={0} cy={0} r={11} fill="#1E293B" stroke={RED_WARN} strokeWidth={3} />
          </g>
          <text x={215} y={225} fill={RED_WARN} fontSize={22} fontWeight="900" textAnchor="middle">
            {en ? 'Hot Tip Hits O₂ → Black Oxide Ball!' : '800°C 丝头见空气 → 瞬间氧化发黑结球！'}
          </text>
          {/* 熔池气孔 */}
          <circle cx={430} cy={398} r={5} fill="#111" stroke={RED_WARN} strokeWidth={2} />
          <circle cx={448} cy={404} r={6} fill="#111" stroke={RED_WARN} strokeWidth={2} />
          <circle cx={412} cy={403} r={5} fill="#111" stroke={RED_WARN} strokeWidth={2} />
          <rect x={140} y={450} width={520} height={44} rx={22} fill="rgb(44,18,18)" stroke={RED_WARN} strokeWidth={2} />
          <text x={400} y={479} fill="#FECACA" fontSize={20} fontWeight="900" textAnchor="middle">
            {en ? 'Next Dab Injects Oxides → Gray Slag & Porosity ✕' : '下一滴把氧化物带进熔池 → 焊缝发黑满是气孔 ✕'}
          </text>
        </svg>
      </div>
    </div>
  );
};

/* [Shot 07] 直流正接 DCEN 焊钢 vs 交流 AC 焊铝“阴极破碎” */
const Scene07DcVsAc = ({ frame, lang }) => {
  const en = lang === 'en';
  const waveShift = (frame * 3) % 120;
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 150, height: 640, display: 'flex', gap: 38 }}>
      <div style={{ flex: 1, background: 'rgba(24,20,15,0.94)', border: `2.4px solid ${GOLD}`, borderRadius: 22, padding: 24 }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          {en ? 'DCEN (Torch −, Work +) · Steel, Stainless & Titanium' : '直流正接 DCEN（焊枪接负 − / 工件接正 +）· 焊钢与钛'}
        </div>
        <svg width={800} height={510} viewBox="0 0 800 510">
          <rect x={110} y={385} width={580} height={52} rx={6} fill="#475569" />
          <path d="M 325 385 Q 400 455 475 385 Z" fill="#F59E0B" />
          <polygon points="384,70 416,70 416,220 400,285 384,220" fill="#E2E8F0" />
          <text x={460} y={135} fill={CYAN} fontSize={24} fontWeight="900">− (30% {en ? 'Heat' : '热量'})</text>
          <text x={535} y={365} fill={GOLD_BRIGHT} fontSize={24} fontWeight="900">+ (70% {en ? 'Heat' : '热量'})</text>
          {/* 电子向下轰击工件 */}
          {[0, 1, 2].map((k) => {
            const yy = 295 + ((frame * 3 + k * 28) % 80);
            return <circle key={k} cx={385 + k * 15} cy={yy} r={5} fill={CYAN} />;
          })}
          <text x={245} y={338} fill={CYAN} fontSize={19} fontWeight="800">
            {en ? 'Electrons e⁻ ↓' : '电子流向下轰击母材 ↓'}
          </text>
          <rect x={125} y={454} width={550} height={42} rx={21} fill="rgb(32,25,14)" stroke={GOLD} strokeWidth={2} />
          <text x={400} y={482} fill={GOLD_BRIGHT} fontSize={19} fontWeight="900" textAnchor="middle">
            {en ? 'Sharp Cool Tungsten + Deep Narrow Weld Penetration ✓' : '钨针低温不烧化 + 熔池深而窄（不锈钢/钛合金首选 ✓）'}
          </text>
        </svg>
      </div>

      <div style={{ flex: 1, background: 'rgba(16,28,36,0.95)', border: `2.5px solid ${CYAN}`, borderRadius: 22, padding: 24 }}>
        <div style={{ color: CYAN, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          {en ? 'AC Square Wave · Shattering Aluminum 2050°C Oxide!' : '交流方波 AC · 专治铝合金 2050°C 顽固氧化膜！'}
        </div>
        <svg width={800} height={510} viewBox="0 0 800 510">
          {/* 铝板 660°C + 表面 2050°C Al2O3 硬壳 */}
          <rect x={110} y={395} width={580} height={46} rx={6} fill="#64748B" />
          <rect x={110} y={380} width={235} height={15} fill="#991B1B" />
          <rect x={455} y={380} width={235} height={15} fill="#991B1B" />
          <text x={225} y={370} fill={RED_WARN} fontSize={18} fontWeight="900" textAnchor="middle">
            Al₂O₃ (2050°C)
          </text>
          <text x={400} y={425} fill="#FFF" fontSize={19} fontWeight="800" textAnchor="middle">
            {en ? 'Pure Aluminum Core (Melts at 660°C!)' : '内部纯铝（660°C 就熔化了！）'}
          </text>

          {/* 交流圆头纯钨/锆钨极 + Ar+ 正离子向上/撞击震碎氧化膜 */}
          <rect x={384} y={70} width={32} height={185} fill="#E2E8F0" />
          <circle cx={400} cy={258} r={16} fill="#F8FAFC" />
          {/* 飞溅震碎的氧化膜碎片 */}
          <rect x={345} y={348} width={14} height={7} fill={RED_WARN} transform="rotate(-28 345 348)" />
          <rect x={442} y={345} width={14} height={7} fill={RED_WARN} transform="rotate(32 442 345)" />
          <text x={580} y={295} fill={EMERALD} fontSize={20} fontWeight="900" textAnchor="middle">
            {en ? 'EP Half-Cycle: Ar⁺ Sandblasts Oxide!' : '正半波 EP：氩离子轰碎氧化膜！'}
          </text>
          {/* AC 方波示意 */}
          <path d={`M ${120} 150 L 160 150 L 160 110 L 210 110 L 210 190 L 260 190 L 260 110 L 310 110`} fill="none" stroke={GOLD_BRIGHT} strokeWidth={3.5} strokeDashoffset={waveShift} />
          <text x={215} y={95} fill={GOLD_BRIGHT} fontSize={18} fontWeight="800" textAnchor="middle">
            {en ? 'AC Square Wave' : '交流方波切换'}
          </text>
          <rect x={125} y={454} width={550} height={42} rx={21} fill="rgb(14,34,30)" stroke={EMERALD} strokeWidth={2} />
          <text x={400} y={482} fill="#A7F3D0" fontSize={19} fontWeight="900" textAnchor="middle">
            {en ? 'Cathodic Cleaning Shatters Al₂O₃ + EN Melts Clean Al ✓' : '正半波“阴极破碎”扒掉氧化皮 + 负半波冷却钨针深熔铝材 ✓'}
          </text>
        </svg>
      </div>
    </div>
  );
};

/* [Shot 08] 钨极磨削方向铁律: 横磨环纹开花 vs 竖磨直纹聚束 */
const Scene08TungstenGrind = ({ lang }) => {
  const en = lang === 'en';
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 148, height: 645, display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', gap: 38, flex: 1 }}>
        <div style={{ flex: 1, background: 'rgba(34,18,18,0.94)', border: `2.4px solid ${RED_WARN}`, borderRadius: 22, padding: 22 }}>
          <div style={{ color: RED_WARN, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? '✕ Crosswise Grinding (Concentric Grooves)' : '✕ 错误：横抵砂轮磨出“同心圆环纹”'}
          </div>
          <svg width={800} height={390} viewBox="0 0 800 390">
            <rect x={365} y={30} width={70} height={150} fill="#94A3B8" />
            <polygon points="365,180 435,180 400,275" fill="#CBD5E1" />
            {/* 横向圆环磨痕 */}
            {[195, 212, 229, 246].map((yy, idx) => (
              <line key={idx} x1={372 + idx * 5} y1={yy} x2={428 - idx * 5} y2={yy} stroke="#334155" strokeWidth={3} />
            ))}
            {/* 发散乱飘伞状电弧 */}
            <polygon points="400,275 255,375 545,375" fill="rgba(255,94,94,0.38)" />
            <text x={400} y={352} fill="#FECACA" fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? 'Electrons Scatter Sideways → Wandering Wide Arc ✕' : '电子被横向环槽绊住乱散 → 电弧开花乱飘、熔深极浅 ✕'}
            </text>
          </svg>
        </div>

        <div style={{ flex: 1, background: 'rgba(18,30,24,0.94)', border: `2.4px solid ${EMERALD}`, borderRadius: 22, padding: 22 }}>
          <div style={{ color: EMERALD, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 8 }}>
            {en ? '✓ Lengthwise Grinding (Axial Grooves · 30° Cone)' : '✓ 正确：顺着钨针轴向竖磨（纵向直纹 · 30° 锥角）'}
          </div>
          <svg width={800} height={390} viewBox="0 0 800 390">
            <rect x={365} y={30} width={70} height={150} fill="#CBD5E1" />
            <polygon points="365,180 435,180 404,275 396,275" fill="#F1F5F9" />
            {/* 纵向直纹磨痕 */}
            {[-20, -10, 0, 10, 20].map((dx, idx) => (
              <line key={idx} x1={400 + dx} y1={182} x2={400 + dx * 0.15} y2={273} stroke="#475569" strokeWidth={2.4} />
            ))}
            {/* 激光般聚拢的蓝紫电弧柱 */}
            <polygon points="396,275 404,275 442,375 358,375" fill="rgba(56,189,248,0.65)" />
            <text x={575} y={235} fill={GOLD_BRIGHT} fontSize={20} fontWeight="900">
              {en ? '← 30° Cone + 0.2mm Flat Tip' : '← 30° 尖锥 + 0.2mm 平头'}
            </text>
            <text x={400} y={352} fill="#A7F3D0" fontSize={21} fontWeight="900" textAnchor="middle">
              {en ? 'Electrons Stream Straight Down → Pinpoint Stable Arc ✓' : '电子顺纵向直槽直冲尖端 → 电弧挺直如激光束 ✓'}
            </text>
          </svg>
        </div>
      </div>

      <div style={{ background: 'rgba(38,22,14,0.95)', border: `2.2px solid ${GOLD_BRIGHT}`, borderRadius: 18, padding: '16px 32px', textAlign: 'center', color: GOLD_BRIGHT, fontSize: 22, fontWeight: 900 }}>
        {en
          ? '⚠️ Workshop Iron Law: The instant tungsten touches molten steel or wire ("Tungsten Dip"), STOP immediately, snap off the contaminated tip & regrind!'
          : '⚠️ 车间防废铁律：一旦手抖让钨针碰到铁水或焊丝（“粘钨污染”），必须立即停枪折断重磨，硬焊必炸弧夹钨！'}
      </div>
    </div>
  );
};

/* [Shot 09] 不锈钢管内充氩防“黑菜花” + 2m/s 防穿堂风 */
const Scene09BackPurge = ({ lang }) => {
  const en = lang === 'en';
  return (
    <div style={{ position: 'absolute', left: 100, right: 100, top: 150, height: 640, display: 'flex', gap: 38 }}>
      <div style={{ flex: 1, background: 'rgba(34,18,18,0.94)', border: `2.4px solid ${RED_WARN}`, borderRadius: 22, padding: 24 }}>
        <div style={{ color: RED_WARN, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          {en ? '✕ Unpurged Stainless Pipe + Workshop Wind (>2 m/s)' : '✕ 管内不充氩 + 车间穿堂风（风速 > 2 m/s）'}
        </div>
        <svg width={800} height={500} viewBox="0 0 800 500">
          {/* 管道横截面 */}
          <circle cx={400} cy={255} r={145} fill="none" stroke="#64748B" strokeWidth={28} />
          {/* 管顶内壁黑色菜花状氧化渣 */}
          <circle cx={382} cy={128} r={14} fill="#1E293B" stroke={RED_WARN} strokeWidth={2.5} />
          <circle cx={402} cy={134} r={16} fill="#0F172A" stroke={RED_WARN} strokeWidth={2.5} />
          <circle cx={422} cy={127} r={13} fill="#1E293B" stroke={RED_WARN} strokeWidth={2.5} />
          <text x={400} y={255} fill={RED_WARN} fontSize={22} fontWeight="900" textAnchor="middle">
            {en ? 'Air Inside Pipe (21% O₂)' : '管内满是空气（背面高温剧烈氧化）'}
          </text>
          <text x={400} y={290} fill="#FECACA" fontSize={19} fontWeight="800" textAnchor="middle">
            {en ? 'Black "Cauliflower Sugaring" Cracks Under Pressure ✕' : '内壁长满黑色“菜花渣”，承压必腐蚀开裂 ✕'}
          </text>
          {/* 穿堂风箭头 */}
          <line x1={85} y1={85} x2={285} y2={85} stroke={RED_WARN} strokeWidth={4} />
          <text x={185} y={68} fill={RED_WARN} fontSize={19} fontWeight="900" textAnchor="middle">
            {en ? 'Fan / Draft > 2 m/s 💨' : '风扇穿堂风 > 2 m/s 💨'}
          </text>
        </svg>
      </div>

      <div style={{ flex: 1, background: 'rgba(18,30,24,0.94)', border: `2.4px solid ${EMERALD}`, borderRadius: 22, padding: 24 }}>
        <div style={{ color: EMERALD, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 10 }}>
          {en ? '✓ Internal Argon Back-Purging + Wind Enclosure' : '✓ 管内堵头同步充纯氩 + 防风屏严密挡风'}
        </div>
        <svg width={800} height={500} viewBox="0 0 800 500">
          <circle cx={400} cy={255} r={145} fill="rgba(56,189,248,0.18)" stroke="#94A3B8" strokeWidth={28} />
          {/* 管顶内外双面银白光滑焊道 */}
          <ellipse cx={400} cy={110} rx={26} ry={11} fill={GOLD_BRIGHT} />
          <ellipse cx={400} cy={126} rx={22} ry={8} fill={EMERALD} />
          <text x={400} y={250} fill={CYAN} fontSize={23} fontWeight="900" textAnchor="middle">
            {en ? '100% Pure Argon Back-Purge' : '管内堵头充满 99.99% 纯氩气'}
          </text>
          <text x={400} y={286} fill="#A7F3D0" fontSize={20} fontWeight="800" textAnchor="middle">
            {en ? 'Silver-Bright Sanitary Root Inside & Out ✓' : '单面焊双面银白成形（核电/食品制药级标准 ✓）'}
          </text>
          {/* 防风挡板 */}
          <line x1={165} y1={45} x2={165} y2={165} stroke={GOLD_BRIGHT} strokeWidth={6} />
          <text x={165} y={192} fill={GOLD_BRIGHT} fontSize={18} fontWeight="800" textAnchor="middle">
            {en ? 'Wind Shield' : '防风挡板'}
          </text>
        </svg>
      </div>
    </div>
  );
};

/* [Shot 10] 黄金选型与厚板打底组合拳矩阵 */
const Scene10DesignMatrix = ({ frame, fps, durationInFrames, lang }) => {
  const en = lang === 'en';
  const sL = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 15, stiffness: 130 } });
  const sR = spring({ frame: Math.max(0, frame - Math.floor(durationInFrames * 0.30)), fps, config: { damping: 15, stiffness: 130 } });

  const goodRows = en
    ? [
        ['0.5–3.0mm Thin Sheet', 'Stainless, titanium, copper & aluminum cabinets without burn-through ✓'],
        ['High-Pressure Pipe Root', 'Nuclear, petrochemical & semiconductor ultra-clean root pass ✓'],
        [' reactive / Exotic Alloys', 'Titanium bike frames, aero fuel lines & medical implants ✓'],
      ]
    : [
        ['0.5～3.0mm 精密薄壁件', '薄壁不锈钢管、精密机箱、波纹管，热输入精准绝不烧穿 ✓'],
        ['高压管道单面焊双面打底', '核电、石化高压管与半导体高纯管路，根部 100% 焊透无焊瘤 ✓'],
        ['钛/铝/镁/异种活泼金属', '钛合金车架、航发油路、医疗器械，纯氩隔氧保住材料韧性 ✓'],
      ];

  const comboRows = en
    ? [
        ['>12mm Thick Steel Solo TIG', 'Deposition rate is 6× slower than MIG—pure TIG wastes labor ✕'],
        ['Outdoor Windy Structural', 'Cross-wind >2 m/s blows away argon; use stick welding or wind tents ✕'],
        ['🏆 Heavy-Industry Combo', 'TIG Root Pass (100% X-ray sound) + MIG / Stick Fast Fill & Cap ✓'],
      ]
    : [
        ['>12mm 大厚钢板纯用氩弧填满', '熔敷速度比二保焊慢 6 倍，纯靠手工点丝成本直接亏穿 ✕'],
        ['户外大风高空露天钢结构', '风速超 2 米/秒气罩全散，无防风棚时应改用焊条电弧焊 ✕'],
        ['🏆 大厚壁高压管王牌组合拳', '先用氩弧焊打底保根部 X 光探伤合格 + 再换二保焊/焊条快速盖面 ✓'],
      ];

  return (
    <div style={{ position: 'absolute', left: 105, right: 105, top: 162, display: 'flex', gap: 38 }}>
      <div style={{ flex: 1, background: 'rgba(28,22,14,0.95)', border: `2.4px solid ${GOLD}`, borderRadius: 22, padding: '26px 28px', opacity: sL, transform: `translateY(${(1 - sL) * 24}px)` }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 27, fontWeight: 900, marginBottom: 20 }}>
          {en ? 'TIG Golden Window: Irreplaceable Precision ✓' : '氩弧焊黄金主战场：非它莫属 ✓'}
        </div>
        {goodRows.map(([k, v], i) => (
          <div key={i} style={{ padding: '16px 18px', marginBottom: 14, borderRadius: 14, background: 'rgba(31,209,138,0.09)', border: '1px solid rgba(31,209,138,0.35)' }}>
            <div style={{ color: GOLD_BRIGHT, fontSize: 21, fontWeight: 900, marginBottom: 4 }}>{k}</div>
            <div style={{ color: '#A7F3D0', fontSize: 18, fontWeight: 700 }}>{v}</div>
          </div>
        ))}
      </div>

      <div style={{ flex: 1, background: 'rgba(24,18,18,0.95)', border: `2.4px solid ${CYAN}`, borderRadius: 22, padding: '26px 28px', opacity: sR, transform: `translateY(${(1 - sR) * 24}px)` }}>
        <div style={{ color: CYAN, fontSize: 27, fontWeight: 900, marginBottom: 20 }}>
          {en ? 'Pitfalls & Heavy-Wall Hybrid Strategy' : '投产禁区与工程“组合拳”策略'}
        </div>
        {comboRows.map(([k, v], i) => {
          const isWin = i === 2;
          return (
            <div key={i} style={{ padding: '16px 18px', marginBottom: 14, borderRadius: 14, background: isWin ? 'rgba(245,184,87,0.14)' : 'rgba(255,94,94,0.09)', border: `1.5px solid ${isWin ? GOLD_BRIGHT : 'rgba(255,94,94,0.4)'}` }}>
              <div style={{ color: isWin ? GOLD_BRIGHT : '#FCA5A5', fontSize: 21, fontWeight: 900, marginBottom: 4 }}>{k}</div>
              <div style={{ color: isWin ? '#FEF3C7' : '#FECACA', fontSize: 18, fontWeight: 700 }}>{v}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* [Shot 12] 7行收藏级速查总表 */
const Scene12SummaryTable = ({ frame, fps, lang }) => {
  const en = lang === 'en';
  const rows = en
    ? [
        ['Core Principle', '3422°C non-consumable tungsten arc + 99.99% pure argon laminar shield; heat & wire decoupled'],
        ['DCEN vs AC Rule', 'Steel / Stainless / Ti → DCEN (− torch); Aluminum / Magnesium → AC square wave (cathodic cleaning)'],
        ['Golden Angles', 'Torch tilted 15° back (75° to work) + filler rod at 15° = crisp 90° right angle'],
        ['Wire Shield Law', 'Retract hot filler wire only 3–5mm INSIDE argon bell; pulling into air causes instant porosity'],
        ['Tungsten Grind', 'Grind lengthwise (axial grooves) to 30° cone; stop & regrind immediately if dipped in molten pool'],
        ['Pipe & Wind Guard', 'Back-purge stainless/Ti pipe roots with argon; block cross-winds >2 m/s with wind screens'],
        ['Thick-Plate Combo', 'Use TIG for X-ray flawless root pass, then switch to MIG or Stick for 6× faster fill & cap'],
      ]
    : [
        ['底层原理本质', '3422°C 不化钨针维持电弧 + 99.99% 纯氩重气罩隔氧，电弧热源与手工填丝彻底分家'],
        ['交直流选型铁律', '不锈钢 / 碳钢 / 钛 / 铜一律用直流正接 (DCEN)；焊铝镁合金必须切交流方波（正半波阴极破碎氧化膜）'],
        ['双手法黄金角度', '焊枪后倾 15°（与板成 75°）推动气罩先行 + 焊丝贴板 15° = 枪丝严格保持 90° 直角'],
        ['防气孔第一红线', '点丝回撤仅 3～5mm，滚烫丝头严禁撤出氩气保护圈，否则沾氧发黑再送入必出气孔'],
        ['磨钨针与防夹钨', '砂轮纹路必须顺钨针轴向竖磨出 30° 尖锥；一旦手抖粘到铁水必须立即停枪折断重磨'],
        ['背氩与防风铁律', '不锈钢与钛管内部必须堵头充氩防背面“黑菜花”；环境风速超 2m/s 必须搭防风棚'],
        ['厚板降本组合拳', '薄板全程氩弧精焊；大厚壁件采用“氩弧打底保探伤 + 二保焊/焊条快速盖面”，效率翻 6 倍'],
      ];

  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 112 }}>
      <div style={{ textAlign: 'center', fontSize: 33, fontWeight: 900, color: GOLD_BRIGHT, marginBottom: 16 }}>
        {en ? 'TIG Welding (GTAW) · Master Process & Troubleshooting Cheat Sheet' : '氩弧焊（TIG）· 核心参数与防翻车速查表（建议截图收藏）'}
      </div>
      <div style={{ background: 'rgba(20,16,12,0.95)', border: `2px solid ${CARD_BORDER}`, borderRadius: 18, overflow: 'hidden' }}>
        {rows.map(([k, v], idx) => {
          const sp = spring({ frame: Math.max(0, frame - idx * 4), fps, config: { damping: 16, stiffness: 150 } });
          return (
            <div
              key={idx}
              style={{
                display: 'flex', alignItems: 'center', padding: '16px 28px',
                borderBottom: idx < rows.length - 1 ? '1px solid rgba(245,184,87,0.18)' : 'none',
                background: idx % 2 === 0 ? 'rgba(255,255,255,0.02)' : 'transparent',
                opacity: sp, transform: `translateX(${(1 - sp) * -18}px)`,
              }}
            >
              <div style={{ width: 225, color: GOLD, fontSize: 21, fontWeight: 900, flexShrink: 0 }}>{k}</div>
              <div style={{ color: '#F3EFE8', fontSize: 19.5, fontWeight: 600 }}>{v}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/* ==================== 主入口组件 (支持 2D 动画 + 3D RGBA 精灵静态导出) ==================== */
export const ShotScene = ({
  shotId = 'shot02',
  mode = '2d_cards_compare',
  lang = 'cn',
  spriteMode = '',
  pillText = '',
  pillAccent = GOLD,
  chapter = 0,
  chapterTitle = '',
  subWhite = '',
  subGold = '',
  goldStartU = 0.45,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();

  // 静态 RGBA PNG 精灵导出模式 (供 pycairo 60fps 合成无损 qtrle 叠层)
  if (spriteMode === 'pill') {
    return (
      <AbsoluteFill style={{ backgroundColor: 'transparent', fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", sans-serif' }}>
        <div
          style={{
            position: 'absolute', left: 480, top: 80, transform: 'translate(-50%, -50%)',
            background: 'rgb(20, 16, 12)', border: `2px solid ${pillAccent}`,
            borderRadius: 24, padding: '10px 24px', color: '#F8F4EC',
            fontSize: 21, fontWeight: 800, whiteSpace: 'nowrap',
            boxShadow: '0 8px 22px rgba(0,0,0,0.80)',
          }}
        >
          {pillText}
        </div>
      </AbsoluteFill>
    );
  }

  if (spriteMode === 'hud_pre' || spriteMode === 'hud_gold') {
    return (
      <AbsoluteFill style={{ backgroundColor: 'transparent', fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", sans-serif' }}>
        <ChapterIndicator chapter={chapter} chapterTitle={chapterTitle} lang={lang} isOrtho={false} opacity={1} />
        <DualToneSubtitle subWhite={subWhite} subGold={subGold} showGold={spriteMode === 'hud_gold' ? 1 : 0} is3D={true} opacity={1} />
      </AbsoluteFill>
    );
  }

  const u = frame / Math.max(1, durationInFrames - 1);
  const masterVis = smoothstep(0.0, 0.04, u) * (1 - smoothstep(0.95, 1.0, u));
  const goldF = Math.floor(goldStartU * durationInFrames);
  const gSpring = frame >= goldF ? spring({ frame: frame - goldF, fps, config: { damping: 14, stiffness: 150 } }) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000', fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", sans-serif', overflow: 'hidden' }}>
      <StarDustBackground frame={frame} />
      <div style={{ position: 'absolute', inset: 0, opacity: masterVis }}>
        {mode === '2d_cards_compare' && <Scene02CompareCards frame={frame} fps={fps} durationInFrames={durationInFrames} lang={lang} />}
        {mode === '2d_ortho_torch_structure' && <Scene03TorchStructure frame={frame} lang={lang} />}
        {mode === '2d_ortho_angles_shield' && <Scene05AnglesAndShield frame={frame} lang={lang} />}
        {mode === '2d_ortho_dc_vs_ac' && <Scene07DcVsAc frame={frame} lang={lang} />}
        {mode === '2d_ortho_tungsten_grind' && <Scene08TungstenGrind lang={lang} />}
        {mode === '2d_ortho_back_purge' && <Scene09BackPurge lang={lang} />}
        {mode === '2d_design_matrix' && <Scene10DesignMatrix frame={frame} fps={fps} durationInFrames={durationInFrames} lang={lang} />}
        {mode === '2d_summary_table' && <Scene12SummaryTable frame={frame} fps={fps} lang={lang} />}
      </div>
      <ChapterIndicator chapter={chapter} chapterTitle={chapterTitle} lang={lang} isOrtho={mode.startsWith('2d_ortho')} opacity={masterVis} />
      <DualToneSubtitle subWhite={subWhite} subGold={subGold} showGold={gSpring} is3D={false} opacity={masterVis} />
    </AbsoluteFill>
  );
};
'''

INDEX_JSX = r'''import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { ShotScene } from './ShotScene';

export const RemotionRoot = () => (
  <Composition
    id="ShotScene"
    component={ShotScene}
    durationInFrames={600}
    fps={60}
    width={1920}
    height={1080}
    defaultProps={{ shotId: 'shot02', mode: '2d_cards_compare', lang: 'cn' }}
    calculateMetadata={({ props }) => ({
      durationInFrames: props.durationInFrames || 600,
      fps: 60,
      width: props.canvasW || 1920,
      height: props.canvasH || 1080,
    })}
  />
);

registerRoot(RemotionRoot);
'''

RENDER_MJS = r'''import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const [manifestPath, specsJsonPath, outCnDir, outEnDir, spriteDir] = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
const calloutSpecs = JSON.parse(fs.readFileSync(specsJsonPath, 'utf-8'));
fs.mkdirSync(outCnDir, { recursive: true });
fs.mkdirSync(outEnDir, { recursive: true });
fs.mkdirSync(spriteDir, { recursive: true });

const cpuCount = Math.min(8, Math.max(4, os.cpus().length - 2));
console.log(`⚛️ [Remotion EP07 Bilingual] Bundling @指尖3D TIG Welding Engine (concurrency=${cpuCount})...`);
const bundleLocation = await bundle({
  entryPoint: path.resolve('./src/index.jsx'),
  webpackOverride: (cfg) => cfg,
});

for (const lang of ['cn', 'en']) {
  const outDir = lang === 'cn' ? outCnDir : outEnDir;
  for (const rec of manifest.shots) {
    const sid = rec.id;
    const baseProps = {
      shotId: sid,
      mode: rec.mode,
      lang,
      chapter: rec.chapter || 0,
      chapterTitle: lang === 'en' ? rec.chapter_title_en : rec.chapter_title_cn,
      subWhite: lang === 'en' ? rec.sub_white_en : rec.sub_white_cn,
      subGold: lang === 'en' ? rec.sub_gold_en : rec.sub_gold_cn,
      goldStartU: lang === 'en' ? rec.gold_start_u_en : rec.gold_start_u_cn,
      durationInFrames: rec.frames,
    };

    if (rec.mode === '3d') {
      // Export transparent RGBA HUD sprites (pre & gold) + pill sprites in milliseconds!
      for (const sm of ['hud_pre', 'hud_gold']) {
        const spOut = path.join(spriteDir, `${sm}_${lang}_${sid}.png`);
        if (fs.existsSync(spOut) && fs.statSync(spOut).size > 2000) continue;
        const p = { ...baseProps, spriteMode: sm, durationInFrames: 60 };
        const comp = await selectComposition({ serveUrl: bundleLocation, id: 'ShotScene', inputProps: p, chromiumOptions: { enableMultiProcessOnLinux: true } });
        await renderStill({ composition: comp, serveUrl: bundleLocation, output: spOut, frame: 10, imageFormat: 'png', inputProps: p, chromiumOptions: { enableMultiProcessOnLinux: true } });
      }
      for (const item of (calloutSpecs[sid] || [])) {
        const [akey, , , hexCol, , lblCn, lblEn] = item;
        const pOut = path.join(spriteDir, `pill_${lang}_${sid}_${akey}.png`);
        if (fs.existsSync(pOut) && fs.statSync(pOut).size > 1000) continue;
        const p = { spriteMode: 'pill', pillText: lang === 'en' ? lblEn : lblCn, pillAccent: hexCol, canvasW: 960, canvasH: 160, durationInFrames: 10 };
        const comp = await selectComposition({ serveUrl: bundleLocation, id: 'ShotScene', inputProps: p, chromiumOptions: { enableMultiProcessOnLinux: true } });
        await renderStill({ composition: comp, serveUrl: bundleLocation, output: pOut, frame: 1, imageFormat: 'png', inputProps: p, chromiumOptions: { enableMultiProcessOnLinux: true } });
      }
    } else {
      const finalOut = path.join(outDir, `${sid}_2d.mp4`);
      if (fs.existsSync(finalOut) && fs.statSync(finalOut).size > 250_000) {
        console.log(`  [Remotion Cached 2D ${lang.toUpperCase()}] ${sid}`);
        continue;
      }
      const tmpOut = `/tmp/_ep07_rem_${lang}_${sid}.mp4`;
      const t0 = Date.now();
      const comp = await selectComposition({ serveUrl: bundleLocation, id: 'ShotScene', inputProps: baseProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
      await renderMedia({
        composition: comp,
        serveUrl: bundleLocation,
        codec: 'h264',
        crf: 15,
        pixelFormat: 'yuv420p',
        imageFormat: 'jpeg',
        jpegQuality: 96,
        outputLocation: tmpOut,
        inputProps: baseProps,
        concurrency: cpuCount,
        chromiumOptions: { enableMultiProcessOnLinux: true },
        logLevel: 'warn',
      });
      fs.copyFileSync(tmpOut, finalOut);
      fs.unlinkSync(tmpOut);
      console.log(`  ✅ [Remotion 2D ${lang.toUpperCase()}] ${sid} (${rec.frames}f) -> ${(fs.statSync(finalOut).size / 1024 / 1024).toFixed(2)} MB in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
    }
  }
}
console.log('✅ [Remotion EP07] All 16 Bilingual 2D Plates & RGBA 3D Sprites Ready!');
'''


def _smoothstep_py(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def _spring_py(df: int, fps: int = 60, damping: float = 15.0, stiffness: float = 140.0) -> float:
    if df <= 0:
        return 0.0
    t = df / float(fps)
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

    tmp_mov = f"/tmp/_ep07_qtrle_{lang}_{sid}.mov"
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

                # 60fps 抗锯齿金线与双环靶点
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

                # 居中贴上 Chromium 原生 RGBA 胶囊精灵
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
    mjs_p = os.path.join(REMOTION_APP, "render_ep07.mjs")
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
        raise RuntimeError("Remotion EP07 2D/Sprite render failed")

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

    print(f"🎉 EP07 双语 16 组 2D 图板 + 8 组 ARGB 60fps 实锚叠层全部就绪 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4])
