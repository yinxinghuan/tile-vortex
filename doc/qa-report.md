# Tile Vortex QA 记录

- 390×844：产品全屏格子、Material 幽灵手、真实拖动与释放波已检查。
- 320×568：短边保持 32 格，HUD 安全区和 44px 复位目标有效。
- 原版基线：canvas client size 为 390×390 并垂直居中，HUD/幽灵为 `display:none`。
- 引导中 `pressure=.562 / ghostState=drawing`；玩家按住 `pressure=1.000`；松手 300ms `release=.707`；2.05 秒后 release 归零。
- 控制台无 page error / console error；详细数值位于 `_qa/ui/playwright-state.json`。
