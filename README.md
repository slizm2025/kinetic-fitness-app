# KINETIC · 律动

> **以节奏代替意志力** — 2026 暖石编辑风（Warm Kinetic Editorial）个人健身打卡与训练记录应用。

## 核心功能

- **2026 双主题视觉**：暖白石膏（Light）与黑曜哑光（Dark）一键切换，自适应桌面极简侧栏与移动端悬浮磨砂底栏。
- **温和连胜与弹性守护**：每周目标动量环、主动休整日（保连胜）、每周 1 次自动连胜护盾，以及低阻力「5 分钟微启动打卡」。
- **沉浸式训练记录**：上次训练幽灵数据一键回填、单手组次勾选、Epley 1RM 与个人纪录（PR）实时测算、悬浮自动组间休息计时器（带轻柔 Web Audio 提示音）与最小化悬浮返回条。
- **长期复利与身体洞察**：12 周节律热力图、可交互前/背面人体肌群恢复图谱（72 小时恢复衰减模型）、8 周容量/时长趋势图、PR 荣誉墙、8 项坚持徽章与训练历史时间轴。
- **2026 杂志风战报卡片**：暖石 / 黑曜 / 朱砂三款画报主题，支持 1080×1350 高清 PNG 导出与文字战报一键复制。
- **计划与动作百科**：6 套精选 2026 训练模板、49 个带动作要领的中英双语动作库、自定义训练计划编排，以及本地 `localStorage` 存储与 JSON 备份导出/导入。

## 快速运行

### 方式一：本地静态服务运行模块化版本

```bash
python3 -m http.server 8080
# 或
npx serve .
```

在浏览器打开 `http://localhost:8080` 即可。

### 方式二：直接打开独立单文件版

直接用浏览器打开 [`dist/kinetic_fitness_app.html`](dist/kinetic_fitness_app.html)，无需启动服务器即可完整体验。

如需在修改源码后重新打包单文件版本：

```bash
node scripts/bundle.mjs
```

## 目录结构

```text
├── index.html                  # 应用入口
├── manifest.json               # PWA 配置
├── docs/
│   └── product-spec.md         # 产品与坚持机制设计规格
├── scripts/
│   └── bundle.mjs              # 零依赖单文件 HTML 打包脚本
├── dist/
│   └── kinetic_fitness_app.html # 独立单文件预览版
└── src/
    ├── app.js                  # 应用壳层、路由、弹窗与通知管理
    ├── assets/icons.js         # 极简线性图标与可交互人体肌群 SVG
    ├── components/share-card.js # 2026 杂志风战报卡片与 PNG 导出
    ├── core/
    │   ├── store.js            # 状态管理、连胜算法、PR/1RM 与恢复度模型
    │   └── audio.js            # Web Audio 打卡与计时音效
    ├── data/exercises.js       # 49 个动作库、6 套模板、徽章与示例数据
    ├── styles/                 # tokens.css / base.css / views.css
    └── views/                  # today / workout / insights / library
```
