# Jiuhuweisi Lab

个人作品与互动实验集合站点（[jiuhuweisi.com](https://jiuhuweisi.com)），收录个人站点、桌面工具、股票行情可视化与模拟交易等真实可验证作品。

![Jiuhuweisi Lab 演示总览](./docs/demo-overview.gif)

## 核心特性

- **动效与视觉架构**：近白流光与 Canvas 2D 外围粒子排斥、整页滚动连续明暗过渡（白 → 暗夜精选 → 白）、双列反向弧线队列、精选区 3D 视差舞台与单卡专属 hover 动效。
- **性能与自适应降级**：路由级懒加载（`/play/*`）+ 底部交互实验区 `#lab` 按需加载 + Vendor 拆包；内置三档硬件预判与 FPS 自适应降级引擎（含迟滞恢复与防乒乓锁）。
- **内置可玩体验**：
  - **股票走势揭晓工作台**（`/play/stock-price-reveal`）：Canvas 2D 动态揭晓与历史行情 K 线/折线复盘，支持 A 股/港股/美股实时代理（Cloudflare Pages Functions）与 5 只真实内置样本、高清 PNG 与 CSV 导出。
  - **股票模拟交易小游戏**（`/play/stock-sim-game`）：独立现金账户虚拟行情交易游戏，支持十字线追踪、阻尼滚轮缩放、拖拽惯性平移与本地存档。
  - **交互实验区**（`/#lab`）：Gooey 液态滑块、稀疏粒子指针沙盒与边缘流光控件小样。

## 技术栈

- React 19 + TypeScript 5.8 + Vite 6 + Tailwind CSS v4
- React Router v7 + Motion (`motion/react`) + Lucide React + `liquid-gooey`
- Cloudflare Pages + Pages Functions（`functions/api/stocks/[[path]].ts`）

## 本地开发与构建

需要 Node.js 20+：

```bash
# 安装依赖
npm install

# 启动本地开发服务器（默认 http://localhost:5173）
npm run dev

# TypeScript 类型检查
npm run typecheck

# 生产构建（输出到 dist/）
npm run build

# 本地预览生产构建（默认 http://localhost:4173）
npm run preview
```

## 部署说明（Cloudflare Pages）

- **构建命令**：`npm run build`
- **构建输出目录**：`dist`
- **SPA 路由回退**：`dist/` 不包含 `404.html`，Cloudflare Pages 自动将非静态资源且非 `/api/*` 的路由回退至 `/index.html`。
- **行情代理函数**：`functions/api/stocks/[[path]].ts` 会随 Cloudflare Pages 自动部署，为 `/play/stock-price-reveal` 提供全市场行情搜索与历史日线代理。

## 字体与致谢

本站使用免费可商用的 **HarmonyOS Sans SC** 分包 WebFont（详见 [华为开发者设计资源](https://developer.huawei.com/consumer/cn/design/resource/)）。
