# Tile Vortex 需求文档

## 1. Overview

Tile Vortex 是一款原生 Canvas 视觉玩具：红、橙、蓝和明亮空白方块组成不断旋转的离散漩涡，玩家单指把涡心拖到任意位置并压紧波纹，松手后同一网格发出一圈 1.9 秒的尺寸冲击波再回到中心。

## 2. Visual Design

- 基线严格保留 1:1 方形画布、系统明暗主题、32 密度、四色随机网格和原参数。
- 产品版把同一网格扩展为全屏黑色舞台，短边仍保持 32 格；不添加粒子、3D、纹理或设备外框。
- UI 只包含左上标题、右上复位 SVG 和 Material `touch_app` 幽灵手；单指操作没有说明文字。
- 主尺寸 390×844、320×568、桌面 1440×900，DPR 上限 2。

## 3. Game Mechanics

- 原始参数：`density=32`、`edge=.1`、`ripple=5`、`speed=.03`、`tightness=3`。
- 每格颜色在初始化时由 `crypto.getRandomValues()` 从空、红 343°、橙 43°、蓝 223°选择，运行中不重抽。
- 原始 wave 为 `sin(distNormalized * tightness * (1 + distNormalized*ripple) + angle - time)`，经 smoothStep 映射到 20%–100% 方块尺寸。
- 产品触摸只改变中心、tightness、ripple 和 wave 相位；idle 值回到原参数。
- 按住 650ms 到最大压缩；松手冲击波 180ms 出现、520ms 达最大半径、1.2 秒缓出。
- 幽灵演示用 72 个固定样本绕中心画半圈，并驱动真实涡心和压缩。

## 4. Controls

- Pointer / Touch：单指按住拖动涡心；松手触发网格波。
- Mouse：左键执行同一逻辑。
- Keyboard：`R` 或复位按钮用 500ms 把中心与参数拉回原值。
- 首次真实输入立即终止幽灵演示。

## 5. Win / Lose Conditions

无失败。触摸持续 150ms 或移动 18px 后松手即完成一次闭环；冲击波结束后自动回到原始涡流，可无限重玩。

## 6. Sound Effects

- 触摸：130Hz 方波，75ms，最大增益 .012。
- 松手：160Hz→320Hz 正弦扫频，420ms，最大增益 .025。
- 幽灵演示静音；声音不可用时不阻塞视觉。
