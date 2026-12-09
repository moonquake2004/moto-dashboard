# MOTO GRID · 国内 250cc+ 摩托车品牌与参数全景看板 (v2)

- GitHub Pages：<https://moonquake2004.github.io/moto-dashboard/>
- GitHub 仓库：<https://github.com/moonquake2004/moto-dashboard>
- Google Cloud Run：<https://moto-dashboard-719323887242.asia-east1.run.app>

基于 React 19 + TypeScript + Vite 6 + Motion + Express + Cloud Firestore 构建的国内 250cc+ 摩托车市场数据看板：收录 **44 个品牌、404 款官方在售车型（另 14 款平行进口单列）与 417 款 30 项实测/官方技术参数**。

## Studio UI Motion 视觉与交互升级

- **12 栏 Hero 遥测指挥舞台**：左侧配备 3D 倾斜工程网格玻璃主卡、垂直机械滚轮大字计数（`AnimatedNumber`）、弹簧驱动 SVG 转速仪表，以及可悬停展开的缝线口袋扇形叠卡；右侧为 2x2 同心圆角环形仪表矩阵。
- **零重渲染 3D 倾斜玻璃卡片**：基于 `useMotionValue` + `useSpring` + `useMotionTemplate` 实现鼠标高光追踪与 3D 透视倾斜（`LiquidGlassCard` / `SpotlightCard`）。
- **全站弹簧交互与质感统一**：选车大厅、市场洞察、预算横评、品牌车库、数据质量体检及品牌抽屉/单车详情弹窗均接入 `layoutId` 弹簧胶囊、`AnimatePresence` 模糊交叉淡入与紧致无弹跳弹簧，并完整适配移动端与手机小屏。

## v2 核心功能

- **品牌榜精准筛选**：点击 TOP3 / TOP5 品牌按钮，精准筛选「该品牌 + 对应类别/价格带」。
- **动态价格档统计**：价格档角标随「仅官方大贸 / 含平行进口」实时重算，口径完全一致。
- **交叉透视矩阵**：点行/列合计自动重置正交维度，全维度统一采用官方在售口径。
- **配置直筛 & 功率排序**：支持一键筛选「标配 TCS / 快速换挡 / 定速巡航 / 低座高 ≤780mm / 轻量化 ≤185kg」及按最大功率降序排序。
- **最多 4 车可视化对比**：全局统一对比栏状态，支持功率/扭矩/推重比/起售价对比柱状条与一键复制对比链接。
- **持久化访问统计**：Express 后端接入 Google Cloud Firestore，支持 PV / 24h UV / 累计 UV 统计（静态部署如 GitHub Pages 自动降级为纯前端模式）。

## 本地开发与构建

```bash
# 1. 从 data-src/ 重新生成并校验 public/data/*.json
npm run prepare-data

# 2. 安装依赖
npm install

# 3. 本地开发
npm run dev

# 4. 测试与生产构建
npm test
npm run build
npm start
```

## 部署到 GitHub Pages 与 Cloud Run

- **GitHub Pages**：推送到 `main` 分支后，由 `.github/workflows/pages.yml` 自动校验数据、运行 `npm test`、以 `VITE_BASE=/moto-dashboard/` 构建并发布至 GitHub Pages。
- **Google Cloud Run**：运行 `./deploy.sh`。
