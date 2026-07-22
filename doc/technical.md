# Tile Vortex 技术文档

## 1. 技术栈

- Vanilla JavaScript + Vite 6.4.3。
- 原生 Canvas 2D，无运行时第三方渲染库。
- Web Audio API 提供触摸确认与释放扫频。

## 2. 目录结构

- `src/main.js`：原 `TiledSwirl`/`Utils` 方程、产品输入、幽灵演示、冲击波与音频。
- `src/style.css`：基线方画布、产品全屏舞台、HUD、Material 手、加载和错误状态。
- `index.html`：画布与极简 DOM 骨架。
- `upstream/ATTRIBUTION.md`：原作与基线合同。
- `_qa/capture.mjs`：双尺寸、基线、按住、释放、复原和错误验证。
- `doc/`：需求、视觉、技术、QA 文档。

## 3. 核心模块

- 基线：`?baseline=1` 保留原 1:1 画布、32×32 网格、四色 crypto 随机、系统主题、`.03` 速度与 smoothStep 尺寸公式。
- 产品适配：全屏 canvas 仍以短边/32 计算格子，增加行数但不改变方块语言。
- 交互：触点只改变原 draw 的中心、tightness、ripple 和相位；松手通过距离带向同一 wave 加相位，1.9 秒后归零。
- 状态：高频值保留在 `TiledSwirl` 实例，由真实时间指数缓动；无 DOM 重绘。
- 引导：72 个固定样本绕中心移动 Material 手和真实涡心。
- 调试：`window.__TILE_VORTEX__` 暴露状态、实例和 reset。

## 4. 扩展点

- 换色：修改原四项 `palette`，不要在 draw 中逐帧重抽。
- 改密度：修改 `density` 并同步 HUD、需求和性能 QA。
- 改冲击：调整 ringRadius、距离带指数 18 和 1.9 秒释放周期。
- 改引导：调整 `applyGhostSample()` 的角度与半径。
- 平台永久 UUID：`db6681df-8ab1-47b6-bcb8-596b96a3f90c`。它已同步写入 `index.html`，后续版本不可更换。
