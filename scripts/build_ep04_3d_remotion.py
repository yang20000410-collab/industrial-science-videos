#!/usr/bin/env python3
import json, os, subprocess, sys, time

REMOTION_APP = "/content/remotion_env/app_ep04_3d"
NODE_BIN = "/content/remotion_env/node/bin"

SHOT_SCENE_JSX = r'''import React, { useMemo } from 'react';
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from 'remotion';

const smoothstep = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / Math.max(1e-6, e1 - e0)));
  return t * t * (3 - 2 * t);
};

const GOLD = '#F5B857';
const GOLD_BRIGHT = '#FFE29A';
const GOLD_DEEP = '#D9861C';
const CYAN = '#38BDF8';
const EMERALD = '#1FD18A';
const RED_WARN = '#FF6B6B';
const CARD_BG = 'rgb(22, 17, 13)';
const CARD_BORDER = 'rgba(245, 184, 87, 0.62)';

const StarDustBackground = ({ frame }) => {
  const stars = useMemo(() => {
    const arr = [];
    for (let i = 0; i < 75; i++) {
      const s1 = Math.sin(i * 12.9898) * 43758.5453;
      const s2 = Math.sin(i * 78.233) * 24634.6345;
      const rx = s1 - Math.floor(s1);
      const ry = s2 - Math.floor(s2);
      arr.push({ x: rx * 1920, y: ry * 1080, r: 1.1 + (i % 4) * 0.65, sp: 0.18 + (i % 5) * 0.08, ph: i * 0.9 });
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

const ChapterIndicator = ({ chapter, chapterTitle, opacity }) => {
  if (chapter === undefined || chapter === null) return null;
  return (
    <div
      style={{
        position: 'absolute', right: 44, top: 30, display: 'flex', flexDirection: 'column', alignItems: 'flex-end',
        background: 'rgb(22, 18, 13)', border: '1.6px solid rgba(245, 184, 87, 0.50)', borderRadius: 999, padding: '9px 22px', opacity,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ display: 'flex', gap: 7 }}>
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              style={{
                width: idx === chapter ? 10 : 7, height: idx === chapter ? 10 : 7, borderRadius: '50%',
                backgroundColor: idx <= chapter ? GOLD : 'rgba(245, 184, 87, 0.25)',
              }}
            />
          ))}
        </div>
        <span style={{ color: GOLD_BRIGHT, fontSize: 19, fontWeight: 800, letterSpacing: 1 }}>
          {chapter === 0 ? `序章 · ${chapterTitle}` : `第 ${chapter} 章 · ${chapterTitle}`}
        </span>
      </div>
    </div>
  );
};

const DualToneSubtitle = ({ subWhite, subGold, goldStartU, is3D, frame, fps, durationInFrames, masterVis }) => {
  const wSpring = spring({ frame, fps, config: { damping: 16, stiffness: 145 } });
  const goldFrame = Math.floor((goldStartU || 0.42) * durationInFrames);
  const gSpring = frame >= goldFrame ? spring({ frame: frame - goldFrame, fps, config: { damping: 14, stiffness: 155 } }) : 0;

  return (
    <div
      style={{
        position: 'absolute', left: 0, right: 0, bottom: 0, height: 175,
        background: is3D ? 'transparent' : 'linear-gradient(180deg, rgba(8,6,4,0) 0%, rgba(8,6,4,0.80) 52%, rgba(8,6,4,0.94) 100%)',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 22,
        opacity: masterVis, pointerEvents: 'none',
      }}
    >
      <div
        style={{
          background: is3D ? 'rgb(20, 16, 12)' : 'transparent',
          border: is3D ? '1.6px solid rgba(245, 184, 87, 0.44)' : 'none',
          borderRadius: 20, padding: is3D ? '11px 38px 13px 38px' : '0', maxWidth: 1760,
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7,
        }}
      >
        <div style={{ color: '#F5F2EB', fontSize: 31, fontWeight: 800, letterSpacing: 1.0, transform: `translateY(${(1 - wSpring) * 12}px)`, opacity: wSpring }}>
          {subWhite}
        </div>
        <div
          style={{
            fontSize: 36, fontWeight: 900, letterSpacing: 1.1,
            background: `linear-gradient(180deg, ${GOLD_BRIGHT} 0%, ${GOLD} 55%, ${GOLD_DEEP} 100%)`,
            WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
            transform: `translateY(${(1 - gSpring) * 14}px) scale(${0.96 + 0.04 * gSpring})`,
            opacity: 0.28 + 0.72 * gSpring,
          }}
        >
          {subGold}
        </div>
      </div>
    </div>
  );
};

const TrackingGoldPill = ({ track, text, accent = GOLD, frame, fps, u }) => {
  const firstVisIdx = useMemo(() => {
    if (!track || track.length === 0) return 0;
    const f = track.findIndex((r) => r[4] > 0.05);
    return f >= 0 ? f : 0;
  }, [track]);

  if (!track || track.length === 0) return null;
  const idx = Math.min(track.length - 1, Math.max(0, frame));
  const [tx, ty, px, py, vw] = track[idx];
  if (!vw || vw <= 0.02 || frame < firstVisIdx) return null;

  const sp = spring({ frame: frame - firstVisIdx, fps, config: { damping: 15, stiffness: 145 } });
  const endFade = 1 - smoothstep(0.93, 0.99, u);
  const vis = sp * endFade * vw;
  if (vis <= 0.02) return null;

  const textCol = accent === EMERALD ? '#D1FAE5' : accent === CYAN ? '#E0F2FE' : accent === RED_WARN ? '#FFE4E6' : '#FDE6B8';

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', opacity: vis }}>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        <line x1={tx} y1={ty} x2={tx + (px - tx) * sp} y2={ty + (py - ty) * sp} stroke={accent} strokeWidth={2.4} />
        <circle cx={tx} cy={ty} r={5.8} fill={accent} />
        <circle cx={tx} cy={ty} r={10.5} fill="none" stroke={accent} strokeWidth={1.6} opacity={0.6} />
      </svg>
      <div
        style={{
          position: 'absolute', left: px, top: py, transform: 'translate(-50%, -50%)',
          background: CARD_BG, border: `1.9px solid ${accent}`, borderRadius: 999, padding: '8px 22px',
          color: textCol, fontSize: 20, fontWeight: 800, letterSpacing: 0.6, whiteSpace: 'nowrap',
        }}
      >
        {text}
      </div>
    </div>
  );
};

const SHOT_CALLOUT_MAP = {
  shot01: [
    ['raw_gear', '裸钢毛坯：粗糙易生锈 (Ra 3.2μm)', GOLD],
    ['cr_armor', '镜面铬铠甲：高硬抗磨 (HV 950)', CYAN],
    ['cu_step',  '90°剖切断面：铜打底 + 原子级冶金结合', EMERALD],
  ],
  shot02: [
    ['moving_hoist', '全自动龙门天车（吊挂工件过槽沉积）', GOLD],
    ['tank_electro', '核心主电解槽（DC 直流电还原金属）', CYAN],
    ['oven_unit',    '200°C 热风循环除氢烘箱', EMERALD],
  ],
  shot03: [
    ['l_cr', '④ 装饰镜面铬 (0.3–0.8μm · 抗刮不变色)', CYAN],
    ['l_ni', '③ 半光亮镍层 (10–20μm · 主力耐蚀屏障)', GOLD],
    ['l_cu', '② 紫铜打底层 (8–15μm · 填平机加工刀痕)', GOLD],
    ['l_fe', '① 零件碳钢基体（待防护毛坯）', EMERALD],
  ],
  shot04: [
    ['p_zn',   '镀锌 Zn：牺牲阳极低成本防锈', CYAN],
    ['p_nicr', '镀硬铬 Ni/Cr：HV950 耐磨活塞杆', GOLD],
    ['p_au',   '镀金 Au：零氧化 · 接触电阻 <5mΩ', GOLD],
    ['p_sn',   '镀锡 Sn：秒级上焊 · 食品级无毒', EMERALD],
  ],
  shot05: [
    ['pt_gear', '待镀齿轮（前处理决定 90% 结合力！）', GOLD],
    ['pt_t1',   '① 65°C 热碱超声除油槽', GOLD],
    ['pt_t2',   '② HCl 盐酸剥锈槽', CYAN],
    ['pt_t3',   '③ 弱酸活化露新鲜晶格', EMERALD],
  ],
  shot06: [
    ['ec_anode',   '纯铜阳极板 (+)：失电子不断溶解补离子', GOLD],
    ['ec_ion',     '正电金属离子 M²⁺：顺电场游向负极工件', CYAN],
    ['ec_cathode', '阴极待镀齿轮 (−)：抢电子还原长成镜面层 ✓', EMERALD],
  ],
  shot07: [
    ['po_gear', '镀后齿轮（钝化封孔 → 烘烤排氢）', GOLD],
    ['po_pass', '三价铬钝化槽：生成纳米防变色膜', EMERALD],
    ['po_oven', '200°C 保温烘箱：彻底赶出钢内氢原子', GOLD],
  ],
  shot08: [
    ['al_peel', '直镀铝件：0.1秒再生氧化膜 · 整片剥落 ✕', RED_WARN],
    ['al_zn',   '① 碱性浸锌置换底膜 (0.1μm 溶膜打底)', CYAN],
    ['al_lock', '② 多层镍铬严密锁合零起泡 ✓', EMERALD],
  ],
  shot09: [
    ['abs_pit', '① 粗化微蚀：咬出微米级燕尾锚槽', GOLD],
    ['abs_cu',  '② 化学镀铜层：灌满燕尾槽变导体 ⚡', EMERALD],
    ['abs_cr',  '③ 电镀镜面铬：物理暗铆钉死死锁牢 ✓', CYAN],
  ],
  shot10: [
    ['df_blister', '缺陷01 起泡脱皮：界面残留油污隔绝结合', RED_WARN],
    ['df_h2',      '滞留析氢气泡 H₂↑（粘附阴极挡路）', CYAN],
    ['df_pit',     '缺陷02 针孔麻点：缺润湿剂留漏斗凹坑', GOLD],
  ],
  shot11: [
    ['df_burn', '缺陷03 尖角烧焦：电力线扎堆长树枝毛刺', RED_WARN],
    ['df_ring', '工程对策：外圈套“盗电环”分走过载电流 ✓', EMERALD],
    ['df_bolt', '缺陷04 氢脆断裂：高强螺栓 ≤4h 必进炉除氢！', GOLD],
  ],
  shot13: [
    ['ind_auto', '汽车工业：硬铬减震活塞杆 (HV950)', CYAN],
    ['ind_ic',   '3C与芯片：镀硬金高频端子 (<5mΩ)', GOLD],
    ['ind_mech', '机械紧固：锌镍高强底盘螺栓 (1000h防锈)', EMERALD],
    ['ind_home', '高端卫浴：多层镍铬水龙头 (十年如新)', GOLD],
  ],
};

const Scene12PairingMatrix = ({ frame, fps, durationInFrames }) => {
  const sL = spring({ frame: Math.max(0, frame - 8), fps, config: { damping: 15, stiffness: 130 } });
  const sR = spring({ frame: Math.max(0, frame - Math.floor(durationInFrames * 0.34)), fps, config: { damping: 15, stiffness: 130 } });
  const goodRows = [
    ['紫铜/黄铜 + 2μm 镍阻挡层 + 镀金', '防铜扩散变乌 · 万次插拔低阻 ✓'],
    ['铝合金压铸件 + 二次浸锌 + 化学镍', '彻底破除氧化膜 · 零起泡高结合 ✓'],
    ['10.9/12.9级高强螺栓 + 锌镍 + 200°C除氢', '耐盐雾超1000h · 杜绝延迟脆断 ✓'],
    ['ABS塑胶件 + 粗化钯活化 + 化学镀铜镍', '燕尾铆钉互锁 · 减重60%镜面质感 ✓'],
  ];
  const badRows = [
    ['紫铜端子直接镀薄金（漏镀镍阻挡层）', '铜原子固态扩散 · 数月发黑断路 ✕'],
    ['铝合金水洗后直接挂镀镍铬', '0.1秒再生Al₂O₃膜 · 出槽整片撕脱 ✕'],
    ['高强弹簧钢强酸久泡且镀后不烘烤', '活性氢钻入晶格 · 受载突发断头 ✕'],
  ];

  return (
    <div style={{ position: 'absolute', left: 110, right: 110, top: 155, display: 'flex', gap: 38 }}>
      <div style={{ flex: 1.12, background: 'rgba(30, 23, 14, 0.94)', border: `2.4px solid ${GOLD}`, borderRadius: 20, padding: '26px 30px', opacity: sL, transform: `translateY(${(1 - sL) * 26}px)` }}>
        <div style={{ color: GOLD_BRIGHT, fontSize: 28, fontWeight: 900, marginBottom: 20 }}>工业黄金配对规范：寿命与结合力拉满 ✓</div>
        {goodRows.map(([m1, note], idx) => (
          <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '15px 18px', marginBottom: 12, borderRadius: 12, background: 'rgba(245, 184, 87, 0.10)', border: '1px solid rgba(245, 184, 87, 0.34)' }}>
            <span style={{ color: '#FFF', fontSize: 20, fontWeight: 800 }}>{m1}</span>
            <span style={{ color: GOLD_BRIGHT, fontSize: 18, fontWeight: 700 }}>{note}</span>
          </div>
        ))}
      </div>
      <div style={{ flex: 1, background: 'rgba(20, 17, 15, 0.92)', border: '2px solid rgba(255, 107, 107, 0.55)', borderRadius: 20, padding: '26px 30px', opacity: sR, transform: `translateY(${(1 - sR) * 26}px)`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
        <div>
          <div style={{ color: RED_WARN, fontSize: 28, fontWeight: 900, marginBottom: 20 }}>车间必翻车禁忌组合：开单严禁踩坑 ✕</div>
          {badRows.map(([m1, note], idx) => (
            <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '16px 18px', marginBottom: 12, borderRadius: 12, background: 'rgba(255, 107, 107, 0.08)', border: '1px solid rgba(255, 107, 107, 0.30)' }}>
              <span style={{ color: '#E5E0D8', fontSize: 19, fontWeight: 800 }}>{m1}</span>
              <span style={{ color: RED_WARN, fontSize: 17, fontWeight: 700 }}>{note}</span>
            </div>
          ))}
        </div>
        <div style={{ padding: '14px 18px', borderRadius: 12, background: 'rgba(245,184,87,0.12)', border: `1.5px solid ${GOLD}`, color: '#FDE6B8', fontSize: 18, fontWeight: 700 }}>
          💡 审图口诀：铜上镀金必垫镍，铝件入槽先沉锌，高强钢件四小时内必除氢！
        </div>
      </div>
    </div>
  );
};

const Scene14SummaryTable = ({ frame, fps }) => {
  const rows = [
    ['多层协同结构', '高端件绝非单层：紫铜打底填刀痕 (8–15μm) → 半光亮镍扛腐蚀 → 薄铬锁住镜面高硬'],
    ['四大当家镀层', '镀锌牺牲阳极最省钱；镍铬高硬耐磨；金银零氧化保高频导通；镀锡易焊且食品级安全'],
    ['前处理铁律', '热碱超声除油 → 盐酸剥锈 → 弱酸活化直接决定 90% 结合力，残留 0.01μm 油膜必起泡'],
    ['电化学核心', '直流正极接纯金属阳极溶解补 Mⁿ⁺，负极接工件抢电子还原成膜，膜厚正比于电流×时间'],
    ['特殊基材破局', '铝合金须先做碱性“浸锌置换 (Zincate)”破氧化膜；ABS塑胶靠粗化燕尾微孔+钯催化化学镀导通'],
    ['缺陷根治对策', '除油防脱皮；补润湿剂消析氢针孔；倒圆角 R≥0.5mm 或加盗电环防尖角烧焦毛刺'],
    ['防氢脆红线', '抗拉 >1000MPa（10.9/12.9级螺栓、弹簧钢）镀后 ≤4h 必须进 200°C 烘箱保温 4–8h 排氢'],
  ];

  return (
    <div style={{ position: 'absolute', left: 135, right: 135, top: 112 }}>
      <div style={{ color: GOLD_BRIGHT, fontSize: 30, fontWeight: 900, textAlign: 'center', marginBottom: 20, letterSpacing: 2 }}>
        电镀表面工程 · 五大核心维度开单必看速查表（建议截图收藏）
      </div>
      <div style={{ background: 'rgba(20, 16, 12, 0.94)', border: `2px solid ${CARD_BORDER}`, borderRadius: 18, overflow: 'hidden', boxShadow: '0 16px 42px rgba(0,0,0,0.75)' }}>
        {rows.map(([k, v], idx) => {
          const sp = spring({ frame: Math.max(0, frame - idx * 4), fps, config: { damping: 16, stiffness: 150 } });
          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', padding: '16px 32px', borderBottom: idx < rows.length - 1 ? '1px solid rgba(245, 184, 87, 0.18)' : 'none', background: idx % 2 === 0 ? 'rgba(255, 255, 255, 0.02)' : 'transparent', opacity: sp, transform: `translateX(${(1 - sp) * -20}px)` }}>
              <div style={{ width: 205, color: GOLD, fontSize: 22, fontWeight: 900, flexShrink: 0 }}>{k}</div>
              <div style={{ color: '#F3EFE8', fontSize: 20, fontWeight: 600 }}>{v}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ShotScene = ({ shotId = 'shot01', mode = '3d', chapter = 0, chapterTitle = '', subWhite = '', subGold = '', goldStartU = 0.45, shotTracks = {} }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const u = frame / Math.max(1, durationInFrames - 1);
  const masterVis = smoothstep(0.0, 0.04, u) * (1 - smoothstep(0.95, 1.0, u));
  const is3D = mode === '3d';
  const calloutDefs = SHOT_CALLOUT_MAP[shotId] || [];

  return (
    <AbsoluteFill style={{ backgroundColor: '#000000', fontFamily: '"Noto Sans CJK SC", "Noto Sans SC", sans-serif', overflow: 'hidden' }}>
      {!is3D && <StarDustBackground frame={frame} />}
      {!is3D && (
        <div style={{ position: 'absolute', inset: 0, opacity: masterVis }}>
          {mode === '2d_pairing_matrix' && <Scene12PairingMatrix frame={frame} fps={fps} durationInFrames={durationInFrames} />}
          {mode === '2d_summary_table' && <Scene14SummaryTable frame={frame} fps={fps} />}
        </div>
      )}

      {shotId === 'shot05' && (
        <div style={{ position: 'absolute', left: 48, top: 32, display: 'flex', gap: 12, opacity: masterVis }}>
          {[['① 热碱超声除油', u < 0.34], ['② 盐酸酸洗剥锈', u >= 0.34 && u < 0.72], ['③ 弱酸活化露晶格', u >= 0.72]].map(([lb, act], idx) => (
            <div key={idx} style={{ padding: '8px 20px', borderRadius: 999, background: act ? 'rgb(52, 36, 14)' : CARD_BG, border: `1.8px solid ${act ? GOLD_BRIGHT : 'rgba(245,184,87,0.3)'}`, color: act ? GOLD_BRIGHT : '#A89F91', fontSize: 18, fontWeight: 800 }}>{lb}</div>
          ))}
        </div>
      )}

      {shotId === 'shot06' && (
        <div style={{ position: 'absolute', left: 48, top: 32, padding: '9px 24px', borderRadius: 999, background: CARD_BG, border: `1.8px solid ${CYAN}`, color: '#E0F2FE', fontSize: 18, fontWeight: 800, opacity: masterVis }}>
          ⚡ 阳极溶解 M → M²⁺ + 2e⁻   |   阴极沉积 M²⁺ + 2e⁻ → M↓ (致密晶格)
        </div>
      )}

      {shotId === 'shot09' && (
        <div style={{ position: 'absolute', left: 48, top: 32, display: 'flex', gap: 10, opacity: masterVis }}>
          {[['① 粗化咬燕尾孔', u < 0.22], ['② 钯晶核催化', u >= 0.22 && u < 0.36], ['③ 化学镀铜导通', u >= 0.36 && u < 0.58], ['④ 电镀镜面铬', u >= 0.58]].map(([lb, act], idx) => (
            <div key={idx} style={{ padding: '8px 18px', borderRadius: 999, background: act ? 'rgb(52, 36, 14)' : CARD_BG, border: `1.8px solid ${act ? GOLD_BRIGHT : 'rgba(245,184,87,0.3)'}`, color: act ? GOLD_BRIGHT : '#A89F91', fontSize: 17, fontWeight: 800 }}>{lb}</div>
          ))}
        </div>
      )}

      {is3D && calloutDefs.map(([aid, labelText, acc]) => (
        <TrackingGoldPill key={aid} track={shotTracks[aid]} text={labelText} accent={acc} frame={frame} fps={fps} u={u} />
      ))}

      <ChapterIndicator chapter={chapter} chapterTitle={chapterTitle} opacity={masterVis} />
      <DualToneSubtitle subWhite={subWhite} subGold={subGold} goldStartU={goldStartU} is3D={is3D} frame={frame} fps={fps} durationInFrames={durationInFrames} masterVis={masterVis} />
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
    defaultProps={{ shotId: 'shot12', mode: '2d_pairing_matrix' }}
    calculateMetadata={({ props }) => ({ durationInFrames: props.durationInFrames || 600, fps: 60, width: 1920, height: 1080 })}
  />
);
registerRoot(RemotionRoot);
'''

RENDER_MJS = r'''import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import { bundle } from '@remotion/bundler';
import { renderMedia, selectComposition } from '@remotion/renderer';

const [manifestPath, anchorsPath, outDir] = process.argv.slice(2);
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
const allTracks = fs.existsSync(anchorsPath) ? JSON.parse(fs.readFileSync(anchorsPath, 'utf-8')) : {};
fs.mkdirSync(outDir, { recursive: true });

const cpuCount = 10;
console.log(`⚛️ [Remotion EP04_3D] Bundling @指尖3D 60fps Tracking Engine (concurrency=${cpuCount})...`);
const bundleLocation = await bundle({ entryPoint: path.resolve('./src/index.jsx'), webpackOverride: (cfg) => cfg });

for (const rec of manifest.shots) {
  const sid = rec.id;
  const is3D = rec.mode === '3d';
  const ext = 'mp4';
  const finalOut = path.join(outDir, `${sid}_${is3D ? 'overlay.mp4' : '2d.mp4'}`);
  if (fs.existsSync(finalOut) && fs.statSync(finalOut).size > 500_000) continue;

  const tmpOut = `/tmp/_ep04_3d_rem_${sid}.${ext}`;
  const inputProps = {
    shotId: sid, mode: rec.mode, chapter: rec.chapter || 0, chapterTitle: rec.chapter_title || '',
    subWhite: rec.sub_white || '', subGold: rec.sub_gold || '', goldStartU: rec.gold_start_u || 0.45,
    durationInFrames: rec.frames, shotTracks: allTracks[sid] || {},
  };
  const t0 = Date.now();
  const composition = await selectComposition({ serveUrl: bundleLocation, id: 'ShotScene', inputProps, chromiumOptions: { enableMultiProcessOnLinux: true } });

  if (is3D) {
    await renderMedia({
      composition, serveUrl: bundleLocation, codec: 'h264', crf: 14, pixelFormat: 'yuv420p', imageFormat: 'jpeg', jpegQuality: 96,
      outputLocation: tmpOut, inputProps, concurrency: cpuCount, chromiumOptions: { enableMultiProcessOnLinux: true }, logLevel: 'warn',
    });
  } else {
    await renderMedia({
      composition, serveUrl: bundleLocation, codec: 'h264', crf: 15, pixelFormat: 'yuv420p', imageFormat: 'jpeg', jpegQuality: 96,
      outputLocation: tmpOut, inputProps, concurrency: cpuCount, chromiumOptions: { enableMultiProcessOnLinux: true }, logLevel: 'warn',
    });
  }
  fs.copyFileSync(tmpOut, finalOut);
  fs.unlinkSync(tmpOut);
  console.log(`  ✅ [Remotion] ${sid} [${rec.mode}] (${rec.frames}f) -> ${(fs.statSync(finalOut).size / 1024 / 1024).toFixed(1)} MB in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
'''

def main(manifest_path: str, anchors_path: str, out_dir: str):
    os.makedirs(os.path.join(REMOTION_APP, "src"), exist_ok=True)
    nm_link = os.path.join(REMOTION_APP, "node_modules")
    src_nm = "/content/remotion_env/app/node_modules" if os.path.exists("/content/remotion_env/app/node_modules") else "/content/ep04_electroplating/node_modules"
    if not os.path.exists(nm_link):
        os.symlink(src_nm, nm_link)
    open(os.path.join(REMOTION_APP, "src", "ShotScene.jsx"), "w", encoding="utf-8").write(SHOT_SCENE_JSX)
    open(os.path.join(REMOTION_APP, "src", "index.jsx"), "w", encoding="utf-8").write(INDEX_JSX)
    mjs_p = os.path.join(REMOTION_APP, "render_ep04_3d.mjs")
    open(mjs_p, "w", encoding="utf-8").write(RENDER_MJS)
    node_exe = f"{NODE_BIN}/node" if os.path.exists(f"{NODE_BIN}/node") else "node"
    env = os.environ.copy()
    env["PATH"] = f"{NODE_BIN}:/usr/local/bin:/usr/bin:/bin:{env.get('PATH', '')}"
    t0 = time.time()
    subprocess.check_call([node_exe, mjs_p, manifest_path, anchors_path, out_dir], cwd=REMOTION_APP, env=env)
    print(f"🎉 Remotion EP04_3D 全部 14 镜动态跟随标注与黑金图板渲染完成 ({time.time()-t0:.1f}s)!", flush=True)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2], sys.argv[3])
