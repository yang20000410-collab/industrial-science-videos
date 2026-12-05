#!/usr/bin/env python3
"""
EP06 《光刻机制作芯片 / Photolithography & Chip Manufacturing》(中英双语 3D 光追旗舰版):
Chromium 4-channel RGBA Sprite + 6 核 PyCairo ARGB32 -> Lossless qtrle (argb) 原生直通透明叠层引擎
- 彻底摒弃 colorkey 色键抠像，零黑边闪烁颗粒，100% 保留 CSS 金属金渐变、下标 (k₁, HfO₂, CO₂) 与柔和投影
- 同时输出 2 组 2D 黑金工程图板 (shot12 瑞利定律与极限账本, shot14 八步造芯全流程速查总表)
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

REMOTION_APP = "/content/remotion_env/app_ep06_bilingual"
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
const CYAN = '#38BDF8';
const EMERALD = '#1FD18A';
const CARD_BG = 'rgba(18, 15, 12, 0.91)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.68)';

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
        r: 1.1 + (i % 4) * 0.62,
        sp: 0.18 + (i % 5) * 0.08,
        ph: i * 0.9,
      });
    }
    return arr;
  }, []);

  return (
    <AbsoluteFill
      style={{
        background: 'radial-gradient(circle at 50% 42%, #1B1510 0%, #0D0A08 68%, #060504 100%)',
      }}
    >
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {stars.map((st, idx) => {
          const yy = (st.y - frame * st.sp + 1080 * 4) % 1080;
          const xx = (st.x + Math.sin(frame * 0.015 + st.ph) * 14 + 1920) % 1920;
          const op = 0.22 + 0.44 * (0.5 + 0.5 * Math.sin(frame * 0.05 + st.ph));
          return <circle key={idx} cx={xx} cy={yy} r={st.r} fill="#F7C97E" opacity={op} />;
        })}
      </svg>
    </AbsoluteFill>
  );
};

const ChapterIndicator = ({ chapter, chapterTitle, lang, isBoard, opacity }) => {
  if (chapter === undefined || chapter === null) return null;
  const label =
    lang === 'en'
      ? chapterTitle
      : chapter === 0
      ? `序章 · ${chapterTitle}`
      : `第 ${chapter} 章 · ${chapterTitle}`;

  return (
    <div
      style={{
        position: 'absolute',
        right: 42,
        top: 28,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        background: 'rgb(20, 16, 12)',
        border: '1.6px solid rgba(245, 184, 87, 0.55)',
        borderRadius: 999,
        padding: isBoard ? '8px 22px' : '9px 22px',
        opacity,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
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
        <span style={{ color: GOLD_BRIGHT, fontSize: 18, fontWeight: 800, letterSpacing: 0.6 }}>
          {label}
        </span>
      </div>
    </div>
  );
};

const BilingualDualToneSubtitle = ({
  lang,
  subWhiteCn,
  subGoldCn,
  subWhiteEn,
  subGoldEn,
  goldStartUCn,
  goldStartUEn,
  is3D,
  frame,
  fps,
  durationInFrames,
  masterVis,
}) => {
  const isEn = lang === 'en';
  const primaryWhite = isEn ? subWhiteEn : subWhiteCn;
  const primaryGold = isEn ? subGoldEn : subGoldCn;
  const secondaryLine = isEn
    ? `${subWhiteCn} —— ${subGoldCn}`
    : `${subWhiteEn} — ${subGoldEn}`;
  const activeGoldU = isEn ? goldStartUEn : goldStartUCn;

  const wSpring = spring({ frame, fps, config: { damping: 16, stiffness: 145 } });
  const goldFrame = Math.floor((activeGoldU || 0.44) * durationInFrames);
  const gSpring =
    frame >= goldFrame
      ? spring({ frame: frame - goldFrame, fps, config: { damping: 14, stiffness: 155 } })
      : 0;

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 186,
        background: is3D
          ? 'transparent'
          : 'linear-gradient(180deg, rgba(8,6,4,0) 0%, rgba(8,6,4,0.82) 48%, rgba(8,6,4,0.95) 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'flex-end',
        paddingBottom: 16,
        opacity: masterVis,
        pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background: is3D ? 'rgb(18, 15, 12)' : 'rgba(18, 15, 12, 0.92)',
          border: '1.6px solid rgba(245, 184, 87, 0.48)',
          borderRadius: 20,
          padding: '9px 34px 11px 34px',
          maxWidth: 1820,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
          boxShadow: '0 6px 20px rgba(0,0,0,0.55)',
        }}
      >
        <div
          style={{
            color: '#F5F2EB',
            fontSize: isEn ? 24.5 : 27.5,
            fontWeight: 800,
            letterSpacing: isEn ? 0.4 : 0.8,
            transform: `translateY(${(1 - wSpring) * 10}px)`,
            opacity: wSpring,
            whiteSpace: 'nowrap',
          }}
        >
          {primaryWhite}
        </div>
        <div
          style={{
            fontSize: isEn ? 28 : 32,
            fontWeight: 900,
            letterSpacing: isEn ? 0.4 : 0.9,
            background: `linear-gradient(180deg, ${GOLD_BRIGHT} 0%, ${GOLD} 55%, ${GOLD_DEEP} 100%)`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            transform: `translateY(${(1 - gSpring) * 12}px) scale(${0.97 + 0.03 * gSpring})`,
            opacity: 0.30 + 0.70 * gSpring,
            whiteSpace: 'nowrap',
          }}
        >
          {primaryGold}
        </div>
        <div
          style={{
            color: '#D2CABE',
            fontSize: isEn ? 18.5 : 17.5,
            fontWeight: 700,
            letterSpacing: 0.3,
            marginTop: 1,
            opacity: 0.92 * wSpring,
            whiteSpace: 'nowrap',
          }}
        >
          {secondaryLine}
        </div>
      </div>
    </div>
  );
};

const STAGE_TELEMETRY = {
  shot02: '🔥 11N 单晶硅提拉 · Czochralski Growth: 99.999999999% Si @ 1420°C',
  shot04: '⚡ 激光等离子体光源 · LPP EUV Source: 50kHz Sn + CO₂ Laser → λ = 13.5nm',
  shot05: '🪞 超高真空反射光路 · UHV Zeiss Optics: 40× Mo/Si Bragg Mirrors (4:1)',
  shot06: '🧲 磁悬浮双台并行 · Twinscan Stage: 7G Accel · Overlay < 0.2nm · ~200 WPH',
  shot08: '🔬 各向异性干法刻蚀 · Reactive-Ion Etch: RF Fluorine/Chlorine Ion Chisels',
  shot10: '🏗️ 大马士革铜互连 · Dual-Damascene Cu + Atomic-Flat CMP (15+ Metal Layers)',
};

const Scene12RayleighLedger = ({ frame, fps, durationInFrames }) => {
  const sL = spring({ frame: Math.max(0, frame - 6), fps, config: { damping: 15, stiffness: 130 } });
  const sR = spring({ frame: Math.max(0, frame - Math.floor(durationInFrames * 0.28)), fps, config: { damping: 15, stiffness: 130 } });

  const lithoNodes = [
    ['ArF 干式深紫外 · Dry DUV (λ=193nm, NA 0.93)', '65nm → 45nm', 0.92, GOLD],
    ['ArFi 浸没式水镜 · Immersion DUV (λ=193nm, NA 1.35)', '28nm → 7nm', 0.56, CYAN],
    ['Low-NA 极紫外 · EUV NXE (λ=13.5nm, NA 0.33)', '7nm → 2nm', 0.24, EMERALD],
    ['High-NA 极紫外 · EXE:5000 (λ=13.5nm, NA 0.55)', '1.4nm → Ångström', 0.13, GOLD_BRIGHT],
  ];

  const titanSpecs = [
    ['100,000+ 精密零件与 180 吨整机 · Global Supply Chain', '4 架波音 747 货机专运 · 内部超 2 公里光纤流体线缆'],
    ['50,000 Hz 激光双脉冲轰锡 · 200,000°C Tin Plasma', '瞬间温度达太阳表面 40 倍 · 辐射纯净 13.5nm 极紫外光'],
    ['蔡司 40 层硅钼镜原子级平整 · Zeiss Aspheric Mirrors', '表面粗糙度 < 0.1nm · 若放大到地球尺寸起伏不超一根发丝'],
    ['7G 磁悬浮双工件台对准 · Sub-0.2nm Overlay Accuracy', '相当于两架超音速战机并飞对准误差小于 0.1 毫米'],
  ];

  return (
    <div style={{ position: 'absolute', left: 84, right: 84, top: 104, display: 'flex', gap: 32 }}>
      <div
        style={{
          flex: 1.02,
          background: 'rgba(26, 20, 14, 0.94)',
          border: `2.2px solid ${GOLD}`,
          borderRadius: 20,
          padding: '22px 28px',
          opacity: sL,
          transform: `translateY(${(1 - sL) * 24}px)`,
        }}
      >
        <div style={{ color: GOLD_BRIGHT, fontSize: 24.5, fontWeight: 900, marginBottom: 6 }}>
          📐 瑞利光学极限铁律 · Rayleigh Law: CD = k₁ · λ / NA
        </div>
        <div style={{ color: '#BFB6A8', fontSize: 16, fontWeight: 600, marginBottom: 16 }}>
          Shorter Wavelength (λ) + Higher Numerical Aperture (NA) = Finer Nanometer Lines
        </div>
        {lithoNodes.map(([title, nodeTxt, barRatio, col], idx) => {
          const bSp = spring({ frame: Math.max(0, frame - 14 - idx * 6), fps, config: { damping: 16, stiffness: 120 } });
          return (
            <div
              key={idx}
              style={{
                padding: '12px 16px',
                marginBottom: 11,
                borderRadius: 12,
                background: 'rgba(245, 184, 87, 0.08)',
                border: '1px solid rgba(245, 184, 87, 0.30)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 7 }}>
                <span style={{ color: '#F8F5EE', fontSize: 18, fontWeight: 800 }}>{title}</span>
                <span style={{ color: col, fontSize: 18.5, fontWeight: 900 }}>{nodeTxt}</span>
              </div>
              <div style={{ height: 9, background: 'rgba(255,255,255,0.08)', borderRadius: 99, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${barRatio * 100 * bSp}%`,
                    height: '100%',
                    background: col,
                    borderRadius: 99,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          flex: 1.08,
          background: 'rgba(16, 22, 24, 0.94)',
          border: `2.2px solid ${EMERALD}`,
          borderRadius: 20,
          padding: '22px 28px',
          opacity: sR,
          transform: `translateY(${(1 - sR) * 24}px)`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <div>
          <div style={{ color: '#A7F3D0', fontSize: 24.5, fontWeight: 900, marginBottom: 6 }}>
            ⚙️ 极紫外光刻机极限工程账本 · EUV Scanner Specs
          </div>
          <div style={{ color: '#B4C6C0', fontSize: 16, fontWeight: 600, marginBottom: 16 }}>
            Humanity&apos;s Most Complex Ultra-Precision Machine (~$380M High-NA Flagship)
          </div>
          {titanSpecs.map(([m1, note], idx) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                padding: '10px 16px',
                marginBottom: 10,
                borderRadius: 12,
                background: 'rgba(31, 209, 138, 0.08)',
                border: '1px solid rgba(31, 209, 138, 0.30)',
              }}
            >
              <span style={{ color: '#FFFFFF', fontSize: 18, fontWeight: 800 }}>{m1}</span>
              <span style={{ color: '#6EE7B7', fontSize: 16, fontWeight: 700 }}>{note}</span>
            </div>
          ))}
        </div>
        <div
          style={{
            padding: '11px 16px',
            borderRadius: 12,
            background: 'rgba(245, 184, 87, 0.13)',
            border: `1.5px solid ${GOLD}`,
            color: '#FDE6B8',
            fontSize: 16,
            fontWeight: 800,
          }}
        >
          💡 波长骤降 14.3 倍 (193nm → 13.5nm)：一举跨越纳米多重曝光壁垒，叩开埃米算力时代！
        </div>
      </div>
    </div>
  );
};

const Scene14FabCheatSheet = ({ frame, fps }) => {
  const rows = [
    ['① 拉晶切片 · Crystal Wafer', '石英砂提纯 11N 电子级多晶硅 → 1420°C 提拉单晶棒 → 300mm 镜面晶圆 · 11N Ingot & Wafer'],
    ['② 匀胶前烘 · Spin Coating', '3000 RPM 离心旋涂高纯光刻胶 + 热板前烘定型，全片膜厚误差 < 1nm · Sub-1nm Resist Film'],
    ['③ 极紫外曝光 · EUV Exposure', '50kHz 轰锡 13.5nm 光源 + 蔡司布拉格镜组 4:1 微缩步进扫描 · 13.5nm 4:1 Step-and-Scan'],
    ['④ 烘烤显影 · PEB & Develop', '曝光后烘烤催化放大光酸反应，显影液洗去曝光区浮现立体纳米沟槽 · 3D Resist Trenches'],
    ['⑤ 等离子刻蚀 · Plasma Etch', '射频电场加速氟/氯活性离子垂直轰击，把掩模图案笔直雕入硅鳍基底 · Anisotropic RIE Etch'],
    ['⑥ 掺杂与栅极 · Implant & HKMG', '注入硼/砷离子 + 毫秒级强光退火激活源漏极 + 包覆 HfO₂ 金属栅极 · Doping & Metal Gate'],
    ['⑦ 铜互连抛光 · Cu & CMP', '大马士革电镀灌满纯铜导线 + CMP 磨回镜面纯平，循环堆叠 15+ 层铜网 · 15+ Cu Wiring Floors'],
    ['⑧ 探针与封装 · Probe & Pack', '上千道工序后微米探针严筛良片，金刚石划片并经 2.5D/3D 倒装封装 · Wafer Test & 3D Pack'],
  ];

  return (
    <div style={{ position: 'absolute', left: 88, right: 88, top: 82 }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: 26, fontWeight: 900, textAlign: 'center', marginBottom: 12, letterSpacing: 1.0 }}>
        光刻机与纳米芯片制造 · 八步全流程速查总表 · 8-Step Chip Fabrication Cheat-Sheet
      </div>
      <div
        style={{
          background: 'rgba(18, 15, 12, 0.95)',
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
                padding: '11px 24px',
                borderBottom: idx < rows.length - 1 ? '1px solid rgba(245, 184, 87, 0.18)' : 'none',
                background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.025)' : 'transparent',
                opacity: sp,
                transform: `translateX(${(1 - sp) * -18}px)`,
              }}
            >
              <div style={{ width: 345, color: GOLD, fontSize: 18, fontWeight: 900, flexShrink: 0 }}>{k}</div>
              <div style={{ color: '#F3EFE8', fontSize: 17.5, fontWeight: 700 }}>{v}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ShotScene = ({
  shotId = 'shot01',
  mode = '3d',
  lang = 'cn',
  chapter = 0,
  chapterTitle = '',
  subWhiteCn = '',
  subGoldCn = '',
  subWhiteEn = '',
  subGoldEn = '',
  goldStartUCn = 0.45,
  goldStartUEn = 0.45,
  spriteMode = '',
  pillText = '',
  pillAccent = GOLD,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const u = frame / Math.max(1, durationInFrames - 1);
  const fadeIn = smoothstep(0.0, 0.04, u);
  const fadeOut = 1 - smoothstep(0.95, 1.0, u);
  const masterVis = spriteMode ? 1.0 : fadeIn * fadeOut;

  const is3D = mode === '3d';
  const stageBadge = STAGE_TELEMETRY[shotId];

  if (spriteMode === 'pill') {
    const acc = pillAccent || GOLD;
    const textCol = acc === EMERALD ? '#D1FAE5' : acc === CYAN ? '#E0F2FE' : '#FDE6B8';
    return (
      <AbsoluteFill
        style={{
          backgroundColor: 'transparent',
          fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            background: CARD_BG,
            border: `1.9px solid ${acc}`,
            borderRadius: 999,
            padding: '7px 20px',
            color: textCol,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 0.35,
            whiteSpace: 'nowrap',
            boxShadow: '0 4px 14px rgba(0, 0, 0, 0.55)',
          }}
        >
          {pillText}
        </div>
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill
      style={{
        backgroundColor: is3D ? 'transparent' : '#000000',
        fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", "Inter", sans-serif',
        overflow: 'hidden',
      }}
    >
      {!is3D && <StarDustBackground frame={frame} />}

      {!is3D && (
        <div style={{ position: 'absolute', inset: 0, opacity: masterVis }}>
          {mode === '2d_rayleigh_ledger' && (
            <Scene12RayleighLedger frame={frame} fps={fps} durationInFrames={durationInFrames} />
          )}
          {mode === '2d_fab_cheatsheet' && <Scene14FabCheatSheet frame={frame} fps={fps} />}
        </div>
      )}

      {is3D && stageBadge && (
        <div
          style={{
            position: 'absolute',
            left: 42,
            top: 28,
            padding: '8px 22px',
            borderRadius: 999,
            background: CARD_BG,
            border: `1.8px solid ${CYAN}`,
            color: '#E0F2FE',
            fontSize: 17,
            fontWeight: 800,
            opacity: masterVis,
          }}
        >
          {stageBadge}
        </div>
      )}

      <ChapterIndicator
        chapter={chapter}
        chapterTitle={chapterTitle}
        lang={lang}
        isBoard={!is3D}
        opacity={masterVis}
      />

      <BilingualDualToneSubtitle
        lang={lang}
        subWhiteCn={subWhiteCn}
        subGoldCn={subGoldCn}
        subWhiteEn={subWhiteEn}
        subGoldEn={subGoldEn}
        goldStartUCn={spriteMode === 'hud_pre' ? 0.99 : spriteMode === 'hud_gold' ? 0.01 : goldStartUCn}
        goldStartUEn={spriteMode === 'hud_pre' ? 0.99 : spriteMode === 'hud_gold' ? 0.01 : goldStartUEn}
        is3D={is3D}
        frame={spriteMode ? 120 : frame}
        fps={fps}
        durationInFrames={spriteMode ? 200 : durationInFrames}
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
      defaultProps={{ shotId: 'shot12', mode: '2d_rayleigh_ledger', lang: 'cn' }}
      calculateMetadata={({ props }) => ({
        durationInFrames: props.durationInFrames || 200,
        fps: 60,
        width: props.spriteMode === 'pill' ? 820 : 1920,
        height: props.spriteMode === 'pill' ? 120 : 1080,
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
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';

const [manifestPath, spriteDir, outDirCn, outDirEn, onlyShotsArg] = process.argv.slice(2);
const onlyShots = onlyShotsArg ? new Set(onlyShotsArg.split(',').filter(Boolean)) : null;
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
fs.mkdirSync(spriteDir, { recursive: true });
fs.mkdirSync(outDirCn, { recursive: true });
fs.mkdirSync(outDirEn, { recursive: true });

const SHOT_CALLOUT_MAP = {
  shot01: [
    ['wafer_300',   '300mm 单晶硅晶圆 · 300mm Silicon Wafer', '#38BDF8'],
    ['hero_chip',   '百亿晶体管旗舰芯片 · Billions-Transistor SoC', '#F5B857'],
    ['euv_scanner', 'EUV 极紫外光刻机 · EUV Lithography Scanner', '#1FD18A'],
    ['euv_beam',    '13.5nm 极紫外微雕光束 · 13.5nm EUV Beam', '#F5B857'],
  ],
  shot02: [
    ['silicon_melt', '1420°C 高纯熔融硅液 · Molten Silicon Pool', '#F5B857'],
    ['cz_ingot',     '11个9单晶硅棒提拉 · 11N Czochralski Ingot', '#38BDF8'],
    ['wire_saw',     '金刚石线切晶圆阵列 · Diamond Wire Slicing', '#1FD18A'],
    ['mirror_wafer', '原子级平整镜面硅片 · Mirror-Flat Wafer', '#F5B857'],
  ],
  shot03: [
    ['spin_wafer',    '3000 RPM 离心高速匀胶 · 3,000 RPM Spin Coat', '#38BDF8'],
    ['pr_droplet',    '纳米级高纯度光刻胶 · Ultrapure Photoresist', '#F5B857'],
    ['hotplate_bake', '误差 <1nm 均匀感光膜 · Sub-1nm Uniform Film', '#1FD18A'],
    ['heater_coils',  '精密热板前烘定型 · Soft-Bake Hotplate', '#F5B857'],
  ],
  shot04: [
    ['co2_laser',        '双脉冲高能 CO₂ 激光 · Dual-Pulse CO₂ Laser', '#F5B857'],
    ['collector_mirror', '硅钼多层集光反射镜 · Mo/Si Collector Mirror', '#38BDF8'],
    ['tin_droplets',     '50,000颗/秒液态锡滴 · 50kHz Molten Tin Drops', '#1FD18A'],
    ['euv_plasma',       '20万度锡等离子体 (13.5nm) · 200,000°C EUV Plasma', '#F5B857'],
  ],
  shot05: [
    ['reticle_mask', '反射式电路掩模版 · Reflective Photomask', '#F5B857'],
    ['bragg_m12',    '40层硅钼布拉格反射镜 · 40-Layer Mo/Si Mirror', '#38BDF8'],
    ['bragg_m34',    '蔡司非球面物镜组 · Zeiss Aspheric Optics', '#1FD18A'],
    ['target_wafer', '4:1 同步微缩曝光晶圆 · 4:1 Demagnified Wafer', '#F5B857'],
  ],
  shot06: [
    ['measure_stage', '左台：纳米形貌测绘台 · Measure Stage', '#38BDF8'],
    ['laser_metro',   '双频激光干涉对准束 · Laser Interferometer', '#F5B857'],
    ['expose_stage',  '右台：7G 高速步进曝光台 · 7G Expose Stage', '#1FD18A'],
    ['zeiss_slit',    '0.2nm 套刻精度曝光狭缝 · Sub-0.2nm EUV Slit', '#F5B857'],
  ],
  shot07: [
    ['euv_slit',    '13.5nm 光子触发光酸反应 · Photoacid Catalysis', '#38BDF8'],
    ['pr_trenches', '立体显影纳米光刻胶沟槽 · 3D Resist Trenches', '#F5B857'],
    ['dev_spray',   '显影液精准溶解曝光区 · Developer Spray', '#1FD18A'],
    ['si_hardmask', '待刻蚀底层二氧化硅膜 · Exposed Oxide Layer', '#F5B857'],
  ],
  shot08: [
    ['rf_plate',    '高频射频电离极板 · RF Plasma Showerhead', '#F5B857'],
    ['ion_chisels', '垂直各向异性反应离子束 · Anisotropic Ion Chisels', '#38BDF8'],
    ['carved_fins', '高深宽比三维硅鳍 · Carved Silicon FinFET Fins', '#1FD18A'],
  ],
  shot09: [
    ['implant_beam', '硼/砷高能加速掺杂离子 · B⁺/As⁺ Dopant Beam', '#38BDF8'],
    ['si_fins',      '源极/漏极激活单晶硅鳍 · Source & Drain Fins', '#1FD18A'],
    ['hkmg_gate',    'HfO₂ 高K介质金属栅极 · High-k Metal Gate', '#F5B857'],
    ['rta_anneal',   '毫秒级强光退火晶格修复 · Flash Lamp Annealing', '#F5B857'],
  ],
  shot10: [
    ['cu_sky',   '多层大马士革铜互连网络 · Multi-Layer Cu Wiring', '#F5B857'],
    ['cu_vias',  '高导电纯铜纳米通孔与导线 · Pure Copper Vias', '#1FD18A'],
    ['cmp_head', 'CMP 化学机械旋转抛光头 · CMP Carrier Head', '#38BDF8'],
    ['cmp_pad',  '单原子级镜面平坦化抛光垫 · Planarization Pad', '#F5B857'],
  ],
  shot11: [
    ['probe_card',  '微米级晶圆通电探针卡 · Wafer Micro-Probe Card', '#F5B857'],
    ['dicing_saw',  '金刚石刀轮精密划片 · Precision Dicing Saw', '#38BDF8'],
    ['ihs_package', '镀镍纯铜均热封装顶盖 · Integrated Heat Spreader', '#1FD18A'],
    ['chiplets_3d', '2.5D/3D 倒装焊算力芯粒 · Flip-Chip AI Chiplets', '#F5B857'],
  ],
  shot13: [
    ['q1_source', '① 50kHz 激光轰锡 EUV 光源 · Tin-Plasma Source', '#38BDF8'],
    ['q2_optics', '② 蔡司 40 层布拉格反射镜 · Zeiss Mo/Si Optics', '#1FD18A'],
    ['q3_stage',  '③ 7G 磁悬浮双工件台接力 · Twinscan Dual Stages', '#F5B857'],
    ['q4_chip',   '④ 十几层纯铜互连与 3D 封装 · Cu Wiring & 3D Chip', '#F5B857'],
  ],
};

const cpuCount = Math.min(8, Math.max(4, os.cpus().length - 2));
console.log(`⚛️ [Remotion EP06] Bundling Chromium RGBA Sprite + 2D Board Engine (concurrency=${cpuCount})...`);
const bundleLocation = await bundle({
  entryPoint: path.resolve('./src/index.jsx'),
  webpackOverride: (cfg) => cfg,
});

for (const rec of manifest.shots) {
  const sid = rec.id;
  if (onlyShots && !onlyShots.has(sid)) continue;
  if (rec.mode !== '3d') continue;
  for (const [aid, labelText, acc] of (SHOT_CALLOUT_MAP[sid] || [])) {
    const spOut = path.join(spriteDir, `pill_${sid}_${aid}.png`);
    if (fs.existsSync(spOut) && fs.statSync(spOut).size > 1000) continue;
    const inputProps = { shotId: sid, mode: '3d', spriteMode: 'pill', pillText: labelText, pillAccent: acc, durationInFrames: 200 };
    const comp = await selectComposition({ serveUrl: bundleLocation, id: 'ShotScene', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
    await renderStill({ composition: comp, serveUrl: bundleLocation, output: spOut, frame: 120, imageFormat: 'png', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
  }
}

for (const [lang, outDir] of [['cn', outDirCn], ['en', outDirEn]]) {
  for (const rec of manifest.shots) {
    const sid = rec.id;
    if (onlyShots && !onlyShots.has(sid)) continue;
    const is3D = rec.mode === '3d';

    const baseProps = {
      shotId: sid,
      mode: rec.mode,
      lang,
      chapter: rec.chapter || 0,
      chapterTitle: lang === 'en' ? (rec.chapter_title_en || '') : (rec.chapter_title_cn || ''),
      subWhiteCn: rec.sub_white_cn || '',
      subGoldCn: rec.sub_gold_cn || '',
      subWhiteEn: rec.sub_white_en || '',
      subGoldEn: rec.sub_gold_en || '',
      goldStartUCn: rec.gold_start_u_cn || 0.45,
      goldStartUEn: rec.gold_start_u_en || 0.45,
      durationInFrames: rec.frames,
    };

    if (is3D) {
      for (const sm of ['hud_pre', 'hud_gold']) {
        const spOut = path.join(spriteDir, `${sm}_${lang}_${sid}.png`);
        if (fs.existsSync(spOut) && fs.statSync(spOut).size > 2000) continue;
        const inputProps = { ...baseProps, spriteMode: sm, durationInFrames: 200 };
        const comp = await selectComposition({ serveUrl: bundleLocation, id: 'ShotScene', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
        await renderStill({ composition: comp, serveUrl: bundleLocation, output: spOut, frame: 120, imageFormat: 'png', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });
      }
    } else {
      const finalOut = path.join(outDir, `${sid}_2d.mp4`);
      if (fs.existsSync(finalOut) && fs.statSync(finalOut).size > 250_000) {
        console.log(`  [Remotion Cached 2D ${lang.toUpperCase()}] ${sid}`);
        continue;
      }
      const tmpOut = `/tmp/_ep06_rem_${lang}_${sid}.mp4`;
      const t0 = Date.now();
      const composition = await selectComposition({
        serveUrl: bundleLocation,
        id: 'ShotScene',
        inputProps: baseProps,
        chromiumOptions: { enableMultiProcessOnLinux: true },
      });
      await renderMedia({
        composition,
        serveUrl: bundleLocation,
        codec: 'h264',
        crf: 14,
        pixelFormat: 'yuv420p',
        imageFormat: 'jpeg',
        jpegQuality: 97,
        outputLocation: tmpOut,
        inputProps: baseProps,
        concurrency: cpuCount,
        chromiumOptions: { enableMultiProcessOnLinux: true },
        logLevel: 'warn',
      });
      fs.copyFileSync(tmpOut, finalOut);
      fs.unlinkSync(tmpOut);
      const dt = (Date.now() - t0) / 1000;
      console.log(`  ✅ [Remotion 2D ${lang.toUpperCase()}] ${sid} (${rec.frames}f) -> ${(fs.statSync(finalOut).size / 1024 / 1024).toFixed(2)} MB in ${dt.toFixed(1)}s`);
    }
  }
}
console.log('✅ EP06 Chromium RGBA Sprites & 2D Boards Ready!');
'''

GOLD_RGB = (0.961, 0.722, 0.341)
CYAN_RGB = (0.220, 0.741, 0.973)
EMER_RGB = (0.122, 0.820, 0.541)

SHOT_CALLOUT_SPECS_PY = {
    "shot01": [("wafer_300", CYAN_RGB), ("hero_chip", GOLD_RGB), ("euv_scanner", EMER_RGB), ("euv_beam", GOLD_RGB)],
    "shot02": [("silicon_melt", GOLD_RGB), ("cz_ingot", CYAN_RGB), ("wire_saw", EMER_RGB), ("mirror_wafer", GOLD_RGB)],
    "shot03": [("spin_wafer", CYAN_RGB), ("pr_droplet", GOLD_RGB), ("hotplate_bake", EMER_RGB), ("heater_coils", GOLD_RGB)],
    "shot04": [("co2_laser", GOLD_RGB), ("collector_mirror", CYAN_RGB), ("tin_droplets", EMER_RGB), ("euv_plasma", GOLD_RGB)],
    "shot05": [("reticle_mask", GOLD_RGB), ("bragg_m12", CYAN_RGB), ("bragg_m34", EMER_RGB), ("target_wafer", GOLD_RGB)],
    "shot06": [("measure_stage", CYAN_RGB), ("laser_metro", GOLD_RGB), ("expose_stage", EMER_RGB), ("zeiss_slit", GOLD_RGB)],
    "shot07": [("euv_slit", CYAN_RGB), ("pr_trenches", GOLD_RGB), ("dev_spray", EMER_RGB), ("si_hardmask", GOLD_RGB)],
    "shot08": [("rf_plate", GOLD_RGB), ("ion_chisels", CYAN_RGB), ("carved_fins", EMER_RGB)],
    "shot09": [("implant_beam", CYAN_RGB), ("si_fins", EMER_RGB), ("hkmg_gate", GOLD_RGB), ("rta_anneal", GOLD_RGB)],
    "shot10": [("cu_sky", GOLD_RGB), ("cu_vias", EMER_RGB), ("cmp_head", CYAN_RGB), ("cmp_pad", GOLD_RGB)],
    "shot11": [("probe_card", GOLD_RGB), ("dicing_saw", CYAN_RGB), ("ihs_package", EMER_RGB), ("chiplets_3d", GOLD_RGB)],
    "shot13": [("q1_source", CYAN_RGB), ("q2_optics", EMER_RGB), ("q3_stage", GOLD_RGB), ("q4_chip", GOLD_RGB)],
}


def _smoothstep_py(e0: float, e1: float, x: float) -> float:
    t = max(0.0, min(1.0, (x - e0) / max(1e-6, e1 - e0)))
    return t * t * (3.0 - 2.0 * t)


def _spring_py(df: int, fps: int = 60, damping: float = 15.0, stiffness: float = 145.0) -> float:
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
    return max(0.0, min(1.04, val))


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


def _render_single_qtrle_overlay(task):
    import cairo
    rec, lang, sprite_dir, shot_tracks, out_mov = task
    sid = rec["id"]
    nf = rec["frames"]
    if os.path.exists(out_mov) and os.path.getsize(out_mov) > 500_000:
        pf = subprocess.check_output([
            "ffprobe", "-v", "error", "-select_streams", "v:0",
            "-show_entries", "stream=pix_fmt", "-of", "default=noprint_wrappers=1:nokey=1", out_mov
        ], text=True).strip()
        if "argb" in pf or "rgba" in pf or "bgra" in pf:
            return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, 0.0, True

    t0 = time.time()
    hud_pre_s, hud_pre_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_pre_{lang}_{sid}.png"), crop_alpha=False)
    hud_gold_s, hud_gold_b, _ = _png_to_cairo_surface(os.path.join(sprite_dir, f"hud_gold_{lang}_{sid}.png"), crop_alpha=False)

    pills = []
    for aid, rgb_col in SHOT_CALLOUT_SPECS_PY.get(sid, []):
        trk = shot_tracks.get(aid, [])
        if not trk:
            continue
        ps, pb, bbox = _png_to_cairo_surface(os.path.join(sprite_dir, f"pill_{sid}_{aid}.png"), crop_alpha=True)
        cx_off = 0.5 * (bbox[0] + bbox[2]) - 410.0
        cy_off = 0.5 * (bbox[1] + bbox[3]) - 60.0
        first_vis = next((i for i, r in enumerate(trk) if r[4] > 0.05), 0)
        last_vis = next((i for i in range(len(trk) - 1, -1, -1) if trk[i][4] > 0.05), len(trk) - 1)
        pills.append((aid, rgb_col, trk, ps, pb, ps.get_width(), ps.get_height(), cx_off, cy_off, first_vis, last_vis))

    gold_u = rec.get("gold_start_u_en" if lang == "en" else "gold_start_u_cn", 0.45)
    gold_frame = int(gold_u * nf)

    tmp_mov = f"/tmp/_ep06_qtrle_{lang}_{sid}.mov"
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
            g_blend = _smoothstep_py(gold_frame, gold_frame + 16, frame)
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

        for aid, (cr, cg, cb), trk, ps, _pb, pw, ph, cx_off, cy_off, f_vis, l_vis in pills:
            idx = min(len(trk) - 1, frame)
            tx, ty, px, py, vw = trk[idx]
            if vw <= 0.02 or frame < f_vis or frame > l_vis:
                continue
            sp = min(1.0, _spring_py(frame - f_vis, 60))
            tail_fade = 1.0 - _smoothstep_py(max(f_vis + 12, l_vis - 18), l_vis + 1, frame)
            end_fade = 1.0 - _smoothstep_py(0.93, 0.99, u)
            vis = sp * min(tail_fade, end_fade) * vw
            if vis <= 0.02:
                continue

            lx = tx + (px - tx) * sp
            ly = ty + (py - ty) * sp

            ctx.set_line_width(2.65)
            ctx.set_line_cap(cairo.LINE_CAP_ROUND)
            ctx.set_source_rgba(cr, cg, cb, vis)
            ctx.move_to(tx, ty)
            ctx.line_to(lx, ly)
            ctx.stroke()

            ctx.arc(tx, ty, 5.6, 0.0, 2.0 * math.pi)
            ctx.fill()

            pulse_r = 10.6 + 1.1 * math.sin(frame * 0.14)
            ctx.set_line_width(1.85)
            ctx.set_source_rgba(cr, cg, cb, 0.76 * vis)
            ctx.arc(tx, ty, pulse_r, 0.0, 2.0 * math.pi)
            ctx.stroke()

            draw_x = px + cx_off - 0.5 * pw
            draw_y = py + cy_off - 0.5 * ph
            ctx.set_source_surface(ps, draw_x, draw_y)
            ctx.paint_with_alpha(vis)

        proc.stdin.write(canvas_buf)

    proc.stdin.close()
    rc = proc.wait()
    if rc != 0:
        raise RuntimeError(f"qtrle ffmpeg encode failed for {sid} ({lang})")
    shutil.move(tmp_mov, out_mov)
    return sid, lang, os.path.getsize(out_mov) / 1024 / 1024, time.time() - t0, False


def main(manifest_path: str, anchors_path: str, out_dir_cn: str, out_dir_en: str, only_shots: str = ""):
    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    nm_link = os.path.join(REMOTION_APP, "node_modules")
    src_nm = "/content/remotion_env/app/node_modules"
    if not os.path.exists(nm_link):
        os.symlink(src_nm, nm_link)

    sprite_dir = "/content/ep06_ssd/rgba_sprites"
    os.makedirs(sprite_dir, exist_ok=True)

    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep06_bilingual.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)

    node_exe = f"{NODE_BIN}/node" if os.path.exists(f"{NODE_BIN}/node") else "node"
    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    t0 = time.time()
    cmd = [node_exe, mjs_p, manifest_path, sprite_dir, out_dir_cn, out_dir_en]
    if only_shots:
        cmd.append(only_shots)
    subprocess.check_call(cmd, cwd=REMOTION_APP, env=env)

    manifest = json.load(open(manifest_path, "r", encoding="utf-8"))
    all_tracks = json.load(open(anchors_path, "r", encoding="utf-8"))
    only_set = set(s.strip() for s in only_shots.split(",") if s.strip()) if only_shots else None

    qtrle_tasks = []
    for lang, out_dir in [("cn", out_dir_cn), ("en", out_dir_en)]:
        os.makedirs(out_dir, exist_ok=True)
        for rec in manifest["shots"]:
            sid = rec["id"]
            if only_set and sid not in only_set:
                continue
            if rec["mode"] == "3d":
                out_mov = os.path.join(out_dir, f"{sid}_overlay.mov")
                qtrle_tasks.append((rec, lang, sprite_dir, all_tracks.get(sid, {}), out_mov))

    print(f"🎨 [Cairo ARGB32 -> Lossless qtrle Alpha] 6 核并发合成 {len(qtrle_tasks)} 支 1080p60 原生直通透明叠层...", flush=True)
    with concurrent.futures.ProcessPoolExecutor(max_workers=6) as pool:
        for sid, lang, sz_mb, dt, cached in pool.map(_render_single_qtrle_overlay, qtrle_tasks):
            tag = "Cached" if cached else f"{dt:.1f}s"
            print(f"  ✅ [Lossless Alpha {lang.upper()}] {sid}_overlay.mov (argb) -> {sz_mb:.2f} MB ({tag})", flush=True)

    print(f"🎉 EP06 原生直通 Alpha 叠层与黑金 2D 图板全量就绪 ({time.time()-t0:.1f}s)!", flush=True)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5] if len(sys.argv) > 5 else "")
