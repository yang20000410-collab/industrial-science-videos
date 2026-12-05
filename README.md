# 工业科普视频 · AI 全自动制片厂

![注塑模具斜顶原理 · 成片分镜](assets/cover.jpg)

**一台 Colab 虚拟机，就是一座工业科普制片厂。**

**一个 AI Agent，从 CAD 建模到 4K 成片，全流程自己跑完，60 秒讲透一个工业原理。**

这不是剪辑软件，这是制片厂：CadQuery 以 OpenCascade B-Rep 内核做参数化精密建模，Three.js 实时硬边插画与 Blender Cycles 物理光追双引擎按需渲染，Remotion 叠加 2D 工程图板，Edge-TTS 广播级配音 + Faster-Whisper 词级对齐，终混一步出厂 4K60 BT.709 广电级母带。

## 代表作：注塑模具斜顶原理

60 秒，1080p60，讲透一件事：内壁带倒扣，直顶会拉伤卡死，斜顶怎么走，横向退距 **S = H × tan(θ)** 怎么算。

上图是成片每 3 秒一帧的分镜：从问题、结构、运动分解、公式推导，到三条设计口诀，一镜到底。

- 建模：`scripts/build_lifter_cad.py`（CadQuery B-Rep 精密导出）
- 渲染：`scripts/film_lifter.js`（Three.js 硬边插画）
- 配音：`scripts/build_lifter_audio.py`（Edge-TTS 配音 + 词级对齐）
- 合成：`scripts/render_lifter_1080p.py`（1080p60 BT.709 出厂）

## 制片流程

一条视频从选题到出厂，走九步，全程由 Colab 上的 Agent 跑完：

![制片工作流](assets/workflow.png)

1. **选题与分镜** — 定主题、写分镜，11 帧零延迟秒弹。
2. **一核建模** — CadQuery 2.8 以 OpenCascade B-Rep 内核做参数化精密建模，导出 .step / .glb / .stl。
3. **防穿模审计** — python-fcl 做零穿模审计，严禁用渲染器手搓几何体。
4. **渲染分流** — 按题材选引擎：80% 机构 / 模具 / 结构设计类走 Three.js 实时硬边插画，20% 表面处理 / 微观光学 / 热工熔池类走 Blender Cycles 物理光追。
5. **2D 图板叠层** — Remotion 4.x + pycairo 叠加 2D 工程图板：大字引线、公式卡、数据面板。
6. **配音对齐** — Edge-TTS 双语配音，Faster-Whisper 做词级时间戳对齐。
7. **模态拟音** — v3_sfx_engine 模态拟音，叮叮当当，音画同源。
8. **终混压制** — Pedalboard + pyloudnorm 终混到 -14 LUFS，FFmpeg NVENC 恒定 60fps 压制。
9. **出厂母带** — 4K60 / 1080p60，BT.709，抗平台二压。

完整方法论见 [`docs/工业视频多机并行制片SOP与避坑指南.md`](docs/工业视频多机并行制片SOP与避坑指南.md)：EP01~EP16 全周期实战，28 个真实报错与根治代码。

## 仓库结构

- `notebooks/` — Video Studio Master 制片笔记本（Colab）
- `scripts/` — 核心库（`v3_visual_kit`、`v3_sfx_engine`、`bootstrap`）+ 代表性一集（斜顶 lifter）全套驱动脚本
- `docs/` — SOP 与分镜
- `requirements.txt` / `package.json` — Python / Node 依赖清单
- 环境镜像（`envs/*.tar.zst`，约 6.5GB）与成片视频体积太大，不进仓库，按依赖清单可重建

## 在产

覆盖注塑、五轴 CNC、线切割、PVD、TPE 包胶等数十个工业主题，由 Colab 上的 Agent 持续生产。成片 60 秒，1080p60 / 4K60，BT.709。
