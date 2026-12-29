/**
 * 作品列表数据配置。
 * 新增项目时只需在 `projects` 数组中追加一条对象，首页卡片、分类计数与 `/play/:slug` 路由会自动同步。
 */

export type ProjectDomain = 'web-viz' | 'desktop-game' | 'ai-design';

export type ProjectStatus = 'playable' | 'live-site' | 'open-source' | 'local-first';

export type WorksFilterId = 'all' | 'web-viz' | 'desktop-game' | 'ai-design' | 'playable';

export type PreviewKind =
  | 'stock-kline'
  | 'stock-sim-game'
  | 'tavern-grid'
  | 'game-deck'
  | 'lab-nodes'
  | 'skill-cards'
  | 'monolith-stack'
  | 'minato-penguin'
  | 'akina-01-drift'
  | 'neon-rain';

export interface ProjectLaunch {
  mode: 'internal' | 'iframe' | 'external';
  internalId?: 'stock-price-reveal' | 'monolith-stack';
  url?: string;
  ctaLabel?: string;
  runtimeNote?: string;
}

export interface ProjectItem {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  domain: ProjectDomain;
  status: ProjectStatus;
  tags: string[];
  featured?: boolean;
  preview: {
    kind: PreviewKind;
    image?: string;
    alt?: string;
  };
  launch: ProjectLaunch;
  repoUrl?: string;
  updatedAt: string;
  highlights: string[];
}

export const DOMAIN_META: Record<ProjectDomain, { label: string; shortLabel: string }> = {
  'web-viz': { label: '网页与可视化', shortLabel: '网页 / 可视化' },
  'desktop-game': { label: '桌面与游戏工具', shortLabel: '桌面 / 游戏工具' },
  'ai-design': { label: 'AI 与设计系统', shortLabel: 'AI / 设计系统' },
};

export const WORKS_FILTER_OPTIONS: { id: WorksFilterId; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'web-viz', label: '网页与可视化' },
  { id: 'desktop-game', label: '桌面与游戏工具' },
  { id: 'ai-design', label: 'AI 与设计系统' },
  { id: 'playable', label: '站内可玩' },
];

export const FEATURED_SLUGS = [
  'neon-rain',
  'akina-01-drift',
  'bistros-tavern',
  'stock-sim-game',
  'pukey-auto-drink',
] as const;

export const STATUS_META: Record<
  ProjectStatus,
  { label: string; dotClass: string; badgeClass: string }
> = {
  playable: {
    label: '可试玩',
    dotClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-500/10 text-emerald-700',
  },
  'live-site': {
    label: '在线站点',
    dotClass: 'bg-[#0071e3]',
    badgeClass: 'bg-[#0071e3]/10 text-[#005bb5]',
  },
  'local-first': {
    label: '本地工具',
    dotClass: 'bg-amber-500',
    badgeClass: 'bg-amber-500/12 text-amber-800',
  },
  'open-source': {
    label: '开源项目',
    dotClass: 'bg-slate-400',
    badgeClass: 'bg-black/[0.05] text-[#515154]',
  },
};

export const projects: ProjectItem[] = [
  {
    slug: 'neon-rain',
    title: 'NEON RAIN · 雨夜一闪',
    subtitle: 'Three.js · 4K 赛博雨夜音游 · 11 首曲库 · 60/120Hz',
    description:
      '东京雨夜四轨（D/F/J/K + 上滑重斩）3D 音乐游戏：内置 11 首曲目（含 AIZO 等双难度谱面）、5 位可切换角色、无遮挡激光灯效与 60Hz/120Hz 帧率调节，支持桌面键盘、手机横屏多指触控与一键全屏游玩。音乐作者（司冯版）：https://space.bilibili.com/295034799',
    domain: 'web-viz',
    status: 'playable',
    tags: ['Web 3D', 'Three.js', '4K 音游', '60/120Hz'],
    featured: true,
    preview: {
      kind: 'neon-rain',
      alt: 'NEON RAIN 雨夜一闪动态矢量封面：雨夜东京四轨音符流、D/F/J/K 判定环与两侧激光光柱',
    },
    launch: {
      mode: 'iframe',
      url: '/games/neon-rain/index.html',
      ctaLabel: '立即试玩',
      runtimeNote:
        '桌面端 D/F/J/K 四轨 + 空格上滑；手机推荐横屏全屏多指游玩，设置页支持 60Hz/120Hz 与节拍校准。',
    },
    repoUrl: 'https://github.com/jiuhuweisi-maker/neon-rain',
    updatedAt: '2026-12',
    highlights: [
      '严格 BPM 拍格量化与 4K 音游写谱语法（16 分交替交互 / 散打 / 楼梯 / 异手对称双押 / 长条另手陪打）。',
      '内置 11 首短版曲目（简单 / 高难双档）与 5 位角色自由切换，支持本地音频自动写谱与自动观谱。',
      '优化手机横屏 UI、无遮挡两侧激光灯、右上角 hey? 气泡与常驻全屏按钮，真机四轨触控 12/12 精准命中。',
      '音乐作者（司冯版）B 站主页：https://space.bilibili.com/295034799（仅非商业试玩）。',
    ],
  },
  {
    slug: 'akina-01-drift',
    title: 'AKINA 01 · 雨夜漂移环线',
    subtitle: 'Three.js · 6 车实车车库 · 双闭环赛道 · 亲录车神 AI',
    description:
      '秋名山与赛博涩谷双闭环雨夜 3D 漂移竞速游戏：6 台经典实车与 4 维改装升级、写实分叉落雷与斑马线突发事件、127 BPM Tokyo Drift 卡拍漂移，支持亲自录制 1 圈数据作为「车神」AI 基准同场飙车。',
    domain: 'web-viz',
    status: 'playable',
    tags: ['Web 3D', 'Three.js', '雨夜漂移', '亲录 AI'],
    featured: true,
    preview: {
      kind: 'akina-01-drift',
      alt: 'AKINA 01 雨夜漂移环线动态矢量封面：秋名山与赛博涩谷双闭环光轨、APEX 与 NITRO 锚点',
    },
    launch: {
      mode: 'iframe',
      url: '/games/akina-01-drift/index.html',
      ctaLabel: '立即试玩',
      runtimeNote:
        '支持桌面端 WASD/方向键 + Shift 氮气 + Space 手刹，以及手机端双拇指触控；可点击右上角新窗口全屏飙车。',
    },
    repoUrl: 'https://github.com/jiuhuweisi-maker/akina-01-drift',
    updatedAt: '2026-12',
    highlights: [
      '秋名山（观景弯/钢桁架大桥/隧道/暴雨落雷）与赛博涩谷（首都高高架/十字路口斑马线/明亮隧道）双无缝闭环多圈赛道。',
      '6 台实车按需懒加载（AE86、RX-7、Nissan Z、Model 3、Maybach、C63 DTM）与 4 维车库改装升级系统。',
      '玩家可亲自录制 1 圈跑法数据并直接绑定为「车神」AI 基准，支持导出/导入分享与全息 Ghost 残影挑战。',
      '桌面端与移动端完整适配，零外链全本地静态部署，内置 127 BPM Tokyo Drift BGM 与润耳低通引擎音效。',
    ],
  },
  {
    slug: 'bistros-tavern',
    title: "Bistro's Tavern 小酒馆主页",
    subtitle: 'jiuhuweisi.me · Astro 个人站点',
    description:
      '用 Astro + TypeScript 制作的像素风个人小酒馆主页，托管在 GitHub Pages。包含酒馆场景、角色互动与委托板，支持站内预览或新窗口访问。',
    domain: 'web-viz',
    status: 'live-site',
    tags: ['像素主页', 'Astro', 'TypeScript'],
    featured: true,
    preview: {
      kind: 'tavern-grid',
      image: '/images/covers/bistros-tavern-hero.webp',
      alt: "Bistro's Tavern 像素风个人小酒馆主页",
    },
    launch: {
      mode: 'iframe',
      url: 'https://jiuhuweisi.me',
      ctaLabel: '站内预览',
      runtimeNote: '已通过站内容器嵌入线上站点；若加载缓慢，可点击右上角在新窗口打开。',
    },
    repoUrl: 'https://github.com/jiuhuweisi-maker/jiuhuweisi-maker.github.io',
    updatedAt: '2026-11',
    highlights: [
      '使用 Astro + TypeScript 构建的静态个人站点，自定义域名为 jiuhuweisi.me。',
      '保留酒馆氛围、角色互动与像素艺术视觉表达，作为个人作品档案入口。',
      '本站提供带加载状态、超时提示与新窗口跳转的嵌入式浏览体验。',
    ],
  },
  {
    slug: 'stock-sim-game',
    title: '股票模拟交易小游戏',
    subtitle: '虚拟行情 · 模拟事件 · 现金账户决策',
    description:
      '虚拟行情与模拟事件驱动的现金账户交易游戏，支持逐日推进、事件揭晓、限价挂单与本地存档。非真实行情、非真实公告、非投资建议。',
    domain: 'web-viz',
    status: 'playable',
    tags: ['模拟交易游戏', '虚拟行情', '现金账户'],
    featured: true,
    preview: {
      kind: 'stock-sim-game',
    },
    launch: {
      mode: 'iframe',
      url: '/games/stock-sim-game/index.html?mode=infinite&seed=INF-2026',
      ctaLabel: '立即试玩',
      runtimeNote:
        '纯现金账户模拟游戏：无限模拟采用虚拟行情与模拟事件，非真实行情、非真实公告、非投资建议；可点击右上角新窗口全屏打开。',
    },
    repoUrl: 'https://github.com/jiuhuweisi-maker/stock-sim-game',
    updatedAt: '2026-12',
    highlights: [
      '虚拟行情与模拟事件驱动：事件卡揭晓前自动停播等待决策，支持市价/限价整股买卖与撤单。',
      '独立现金账户引擎与 IndexedDB 本地存档，严禁杠杆、做空与真实下单，非真实行情或投资建议。',
    ],
  },
  {
    slug: 'pukey-auto-drink',
    title: '《酒诡 Pukey》桌面控制中心',
    subtitle: 'PUKEY GODDESS SHOT TRICK · Windows 本地工具',
    description:
      '围绕《PUKEY GODDESS SHOT TRICK / Drunken Goddess Reflux》制作的本地 Windows 桌面工具与自动化实验，结合 WebView2 界面、视觉识别、桌面交互与 UE4SS 状态读取。',
    domain: 'desktop-game',
    status: 'local-first',
    tags: ['Windows 工具', '游戏辅助', 'WebView2', '视觉识别'],
    featured: true,
    preview: {
      kind: 'game-deck',
    },
    launch: {
      mode: 'external',
      url: 'https://github.com/jiuhuweisi-maker/pukey-auto-drink',
      ctaLabel: '查看详情',
      runtimeNote: '需配合 Windows 10/11 桌面环境与目标游戏本体在本地运行，网页端仅展示界面预览与工程说明。',
    },
    repoUrl: 'https://github.com/jiuhuweisi-maker/pukey-auto-drink',
    updatedAt: '2026-12',
    highlights: [
      '暗黑红金 WebView2 控制中心：集成对局代打、11 结局路线、快捷修改、浮窗设置与运行日志六大页面。',
      '结合模板匹配/视觉识别、桌面键鼠交互与可选 UE4SS 内存桥状态读取，单机学习辅助用途。',
      '提供全局小键盘热键（Num 1–9）与游戏内指引浮窗，关窗时自动释放后台线程。',
    ],
  },
  {
    slug: 'ai-automation-lab',
    title: 'AI 自动化实验室',
    subtitle: 'Multi-Model & Workflows',
    description:
      '记录 AI Agent 协作、多模型接口、自动化剪辑与工作流实验的公开笔记仓库，按证据状态沉淀可复用的实践方法。',
    domain: 'ai-design',
    status: 'open-source',
    tags: ['AI 工作流', 'Agent 协作', '多模型 API'],
    preview: {
      kind: 'lab-nodes',
    },
    launch: {
      mode: 'external',
      url: 'https://github.com/jiuhuweisi-maker/ai-automation-lab',
      ctaLabel: '查看详情',
    },
    repoUrl: 'https://github.com/jiuhuweisi-maker/ai-automation-lab',
    updatedAt: '2026-11',
    highlights: [
      '覆盖 AI Agent 协作、多模型 API、VPS 自动化、网站开发与视频自动剪辑等方向。',
      '坚持区分「已验证 / 进行中 / 待整理」，包含公开脱敏脚本与阶段性实验记录。',
    ],
  },
  {
    slug: 'minato-penguin',
    title: '凑企鹅 hey? · 3D 雪地预览',
    subtitle: 'Three.js · GLB 角色挂点与动画',
    description:
      '独立运行的 Three.js 3D 凑企鹅雪地互动展示页：支持 idle 歪头与 waddle 小跑切换、太刀与墨镜挂点、正侧背视角与点击弹出 hey?。',
    domain: 'web-viz',
    status: 'playable',
    tags: ['Web 3D', 'Three.js', 'GLB 模型'],
    preview: {
      kind: 'minato-penguin',
      image: '/images/covers/minato-penguin-cover.jpg',
      alt: '凑企鹅 hey? 3D 雪地预览封面',
    },
    launch: {
      mode: 'iframe',
      url: '/penguin/',
      ctaLabel: '进入预览',
      runtimeNote:
        '独立静态 3D 预览页（/penguin/）：支持拖动旋转、滚轮/双指缩放与点击企鹅触发 hey?，可点击右上角新窗口全屏打开。',
    },
    updatedAt: '2026-12',
    highlights: [
      '自包含 GLB 骨骼动画与三点雪地布光，支持 idle 歪头、waddle 小跑、太刀与墨镜挂点实时切换。',
      '纯相对路径独立部署于 /penguin/，完整适配桌面鼠标与手机触控操作，零外部 CDN 依赖。',
    ],
  },
  {
    slug: 'monolith-stack',
    title: '静物叠塔 · Monolith Stack',
    subtitle: 'Three.js · 极简棚拍 3D 物理堆叠',
    description:
      '等轴正交视角下的极简几何堆叠小游戏：精准切落、五声音阶 Web Audio 合成泛音、白昼棚拍与暗夜展厅双光影，按需懒加载。',
    domain: 'web-viz',
    status: 'playable',
    tags: ['Web 3D', 'Three.js', 'Web Audio'],
    preview: {
      kind: 'monolith-stack',
    },
    launch: {
      mode: 'internal',
      internalId: 'monolith-stack',
      ctaLabel: '立即试玩',
      runtimeNote: '支持点击 / 轻触 / 空格落子；右上角可切换白昼静物棚与暗夜展厅光影。',
    },
    updatedAt: '2026-12',
    highlights: [
      '纯程序化 Three.js 磨砂/石膏方碑材质与等轴正交三点布光，支持白昼与暗夜双展厅光影切换。',
      '精准对齐触发呼吸光环、微粒轻扬与五声音阶泛音；连续 4 次精准吸附触发共振延展。',
      '独立子路由与 vendor-three 懒加载分包，首页零 3D 运行开销，完整适配桌面与手机触控。',
    ],
  },
  {
    slug: 'stock-price-reveal',
    title: '股票走势揭晓工作台',
    subtitle: 'Stock Price Reveal · Canvas 2D',
    description:
      '输入股票或切换内置样本，体验 A 股、港股、美股的历史行情与收益揭晓动态走势动画，支持画幅切换、倍速播放与导出 PNG / CSV。',
    domain: 'web-viz',
    status: 'playable',
    tags: ['数据可视化', 'Canvas 2D', '多市场'],
    featured: true,
    preview: {
      kind: 'stock-kline',
    },
    launch: {
      mode: 'internal',
      internalId: 'stock-price-reveal',
      ctaLabel: '立即试玩',
      runtimeNote:
        '网页端支持完整揭晓预览、历史行情交互、PNG 与 CSV 导出；导出 MP4 视频需运行本地版并安装 ffmpeg。',
    },
    repoUrl: 'https://github.com/jiuhuweisi-maker/stock-price-reveal',
    updatedAt: '2026-11',
    highlights: [
      '完整的 StockReveal Canvas 2D 揭晓动画：渐变面积填充、买入基准虚线、等距 Y 轴刻度与片尾总结卡片。',
      '支持「历史行情」模式：收盘价折线 / K 线蜡烛图、成交量柱状图与鼠标/触摸悬停 OHLC 查询。',
      '内置 5 只真实历史日线样本开箱即用，并支持全市场实时搜索与多市场前复权切换。',
      '可切换 9:16、16:9、1:1 画幅与非线性横轴时间跨度滑块，一键导出高清 PNG 帧或 CSV 日线数据。',
    ],
  },
  {
    slug: 'web-frontend-design',
    title: 'Web Frontend Design Skills',
    subtitle: 'Reusable Agent Skills',
    description:
      '面向前端构建的可复用 Skills：涵盖响应式布局系统指南，以及 React 生态下 UI 与动效组件的选型方法。',
    domain: 'ai-design',
    status: 'open-source',
    tags: ['设计系统', 'Agent Skills', 'React UI'],
    preview: {
      kind: 'skill-cards',
    },
    launch: {
      mode: 'external',
      url: 'https://github.com/jiuhuweisi-maker/web-frontend-design',
      ctaLabel: '查看详情',
    },
    repoUrl: 'https://github.com/jiuhuweisi-maker/web-frontend-design',
    updatedAt: '2026-12',
    highlights: [
      '包含 frontend-layout-systems（Apple HIG / M3 / Fluent 2 / Carbon / Atlassian / Ant Design）。',
      '包含 react-ui-library-selection（区分源码复制与运行时包、核验许可与 React 兼容性）。',
    ],
  },
];

export function getFeaturedProject(): ProjectItem | undefined {
  return projects.find((item) => item.featured) ?? projects[0];
}

export function getFeaturedProjects(): ProjectItem[] {
  return FEATURED_SLUGS.map((slug) => projects.find((item) => item.slug === slug)).filter(
    (item): item is ProjectItem => Boolean(item)
  );
}

export function getProjectBySlug(slug: string): ProjectItem | undefined {
  return projects.find((item) => item.slug === slug);
}
