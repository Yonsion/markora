# Markora

<p align="left">
  <img src="https://img.shields.io/badge/Electron-33-47848F?logo=electron&logoColor=white" alt="Electron 33" />
  <img src="https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.6-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.6" />
  <img src="https://img.shields.io/badge/CodeMirror-6-D30707" alt="CodeMirror 6" />
  <img src="https://img.shields.io/badge/License-MIT-green.svg" alt="MIT License" />
</p>

**Markora** 是一款致敬 **Typora** 的开源桌面端原生 Markdown 阅读器与**无损混合实时预览（Hybrid Live-Preview WYSIWYG）**编辑器，基于 `Electron + React + TypeScript + CodeMirror 6` 构建。

与传统富文本序列化编辑器不同，Markora 底层始终直接维护纯文本 Markdown 语法树（Lezer AST）——**光标所在行精准展开原始语法标记、光标离开立即渲染富文本与交互卡片，100% 无损保留原文件的缩进与空行**；同时底栏提供一键 **「阅读锁定」** 开关，锁定后自由划选复制不跳出任何底层 Markdown 符号，兼顾沉浸阅读与高效写作。

---

## 界面预览

| GitHub 现代清爽主题 | Newsprint 复古书卷主题 |
| :---: | :---: |
| ![GitHub Theme](./docs/screenshots/github-theme.png) | ![Newsprint Theme](./docs/screenshots/newsprint-theme.png) |

| Night 护眼深色主题 | 学术公式、高亮提示块与大纲联动 |
| :---: | :---: |
| ![Night Theme](./docs/screenshots/night-theme.png) | ![Features Preview](./docs/screenshots/features-preview.png) |

---

## 核心特性

- **无损混合实时预览 + 源码模式秒切**：基于 CodeMirror 6 `StateField` 装饰器引擎，标题行恒定行高零跳动，`Ctrl + /` 毫秒级切换带行号源码视图。
- **一键「阅读锁定（Reading Lock）」**：专为长文阅读打造，开启后全文固定为纯渲染视图，划选复制不展开 `#` 或 `**`，链接支持单击直达，图片点击开启滚轮缩放灯箱。
- **4 层可视化样式交互（免记语法）**：
  1. **仿 Typora 顶部菜单栏**：`文件(F) | 编辑(E) | 段落(P) | 格式(O) | 视图(V) | 主题(T) | 帮助(H)`（实时同步当前光标格式勾选态，支持 `Alt + 首字母` 快捷键）。
  2. **直观快捷样式工具栏**：段落/标题下拉框、加粗/斜体/下划线/删除线/荧光笔高亮/上下标/代码、列表/引用/彩色 Callout 提示框，以及 **6×6 可视化网格选行列插入表格**（支持在「视图」菜单中收起）。
  3. **划词悬浮气泡栏**：鼠标框选任意文字自动浮现快捷格式化气泡。
  4. **鼠标右键上下文菜单**：任意位置右键快速修改段落层级或插入表格、代码块、公式与本地图片。
- **完整学术与笔记语法支持**：GFM（表格快捷增行/增列、可点击任务复选框、删除线）、`highlight.js` 代码块高亮与一键复制、**KaTeX** 行内/块级数学公式、**Mermaid** 矢量图表（带渲染缓存）、YAML Frontmatter 胶囊栏、`[TOC]` 自动目录、GitHub 风格提示块（`> [!NOTE]` 等）、`==荧光笔高亮==`、`<u>下划线</u>`、上下标及脚注（`[^1]`）。
- **仿 Typora 本地图片管理**：剪贴板截图 `Ctrl + V`、拖拽外部图片或菜单选择图片时，自动落盘至当前文档同级 `./<文档名>.assets/`（可在偏好设置切换为工作区 `./assets/`）并插入相对路径；内置自定义 `local-asset://` 特权协议安全加载本地图片。
- **现代多标签 + 三合一侧边栏**：支持多标签页并行阅读编辑，左侧可拖拽宽度侧边栏集成 **文件树**（自动过滤 `.assets` 资源夹）、**大纲目录**（随正文滚动自动高亮当前小节）与 **文件夹全文检索**。
- **4 套经典主题 + 原生导出**：内置 `GitHub`、`Newsprint`、`Night`、`Pixyll` 四套排版主题，支持专注模式（`F8`）、打字机模式（`F9`），以及原生导出高清矢量 **PDF** 与内嵌 Base64 图片的 **单文件独立 HTML**。

---

## 快速开始（Quick Start）

### 1. 环境要求
- **Node.js**：`>= 18.18.0`（推荐 `v20` 或 `v22` LTS）
- **操作系统**：Windows 10/11、macOS 或 Linux

### 2. 克隆与安装依赖

```bash
git clone https://github.com/Yonsion/markora.git
cd markora
npm install
```

> **国内网络加速提示（可选）**：若安装过程中 Electron 二进制包下载较慢，可指定国内镜像源安装：
> ```powershell
> # PowerShell (Windows)
> $env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
> $env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
> npm install
> ```
> ```bash
> # macOS / Linux
> ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/" npm install
> ```

### 3. 启动开发调试与构建打包

```bash
# 启动桌面端热更新开发模式（推荐二次开发时使用）
npm run dev

# 执行全量 TypeScript 类型检查（主进程 + 渲染进程）
npm run typecheck

# 运行 Vitest 自动化单元测试
npm run test

# 仅编译三端生产产物至 out/ 目录并本地预览
npm run build
npm run preview

# 重新生成应用图标（build/icon.png 与 build/icon.ico）
npm run icon

# 打包桌面端分发安装包（产物输出至 release/ 目录）
npm run dist:win     # Windows: 生成 NSIS 安装向导 + Portable 单文件便携版
npm run dist:mac     # macOS
npm run dist:linux   # Linux
```

---

## 系统架构与工程目录说明

```mermaid
flowchart TB
    subgraph Main["src/main — Electron 主进程 (Node.js)"]
        Index["index.ts (无边框窗口 / 单实例锁 / 命令行打开 .md)"]
        Protocol["protocol.ts (local-asset:// 安全本地资源流协议)"]
        IPC["ipc-handlers.ts (文件树 / Chokidar 监听 / 全文搜索 / .assets 图片落盘)"]
        Exporter["exporter.ts (离屏 printToPDF 矢量导出 & 内联单文件 HTML 导出)"]
    end

    subgraph Shared["src/shared — 跨进程共享层"]
        Types["types.ts (IPC 接口契约与核心数据结构)"]
        MdUtils["markdownUtils.ts (大纲提取 / 中英字数统计 / Callout 解析 / 路径转换)"]
    end

    subgraph Preload["src/preload — 安全隔离桥"]
        Bridge["index.ts + index.d.ts (contextBridge 暴露 window.electronAPI)"]
    end

    subgraph Renderer["src/renderer/src — React 渲染进程"]
        Stores["store/ (useWorkspaceStore 多标签状态 + useSettingsStore 持久化偏好)"]
        Layout["components/ (TitleBar 经典菜单栏 / FormatToolbar / Sidebar / StatusBar / Overlays)"]
        subgraph Editor["editor/ — CodeMirror 6 混合实时预览内核"]
            Ext["markdownExtensions.ts (Lezer 自定义语法节点扩展)"]
            Field["livePreviewField.ts (光标感知装饰器 StateField)"]
            Widgets["widgets/BlockWidgets.ts (表格 / 公式 / Mermaid / 代码卡 / 图片 / TOC 组件)"]
            Cmds["editorCommands.ts (段落与行内格式化事务指令集)"]
            Modes["auxiliaryModes.ts (专注模式 / 打字机模式 / 粘贴拖拽图片拦截)"]
        end
        Styles["styles/ (themes.css 四套经典主题变量 + app.css 全局排版)"]
    end

    Renderer <--> Preload
    Preload <--> Main
    Main --> Shared
    Renderer --> Shared
```

### 目录结构速览

```text
markora/
├── build/                          # 打包图标资源 (icon.ico / icon.png)
├── docs/screenshots/               # README 界面预览图
├── scripts/
│   └── generate-icon.mjs           # 零外部依赖生成 256x256 PNG 与 Windows ICO 图标脚本
├── src/
│   ├── main/                       # Electron 主进程
│   │   ├── index.ts                # 应用入口、窗口生命周期、单实例文件打开
│   │   ├── protocol.ts             # local-asset:// 本地图片加载协议
│   │   ├── ipc-handlers.ts         # 文件读写、目录树扫描、全文搜索、图片资产保存
│   │   └── exporter.ts             # PDF 与独立 HTML 导出渲染器
│   ├── preload/                    # Electron 预加载脚本
│   │   ├── index.ts                # contextBridge 安全通信桥
│   │   └── index.d.ts              # window.electronAPI 全局类型声明
│   ├── shared/                     # 主进程、渲染进程与测试共享纯逻辑
│   │   ├── types.ts                # 全局数据结构与 ElectronAPI 类型定义
│   │   └── markdownUtils.ts        # 大纲提取、字数阅读时长计算、相对路径计算
│   └── renderer/                   # 前端界面与编辑器内核
│       ├── index.html
│       └── src/
│           ├── App.tsx             # 顶层工作区组装与全局快捷键调度
│           ├── welcomeShowcase.ts  # 首次启动内置语法演示文档
│           ├── components/
│           │   ├── TitleBar.tsx        # 仿 Typora 顶部菜单栏 + 多标签栏 + 窗口控制
│           │   ├── FormatToolbar.tsx   # 快捷样式工具栏 + 6x6 网格建表器
│           │   ├── EditorOverlays.tsx  # 划词悬浮气泡栏 + 右键上下文菜单 + 快捷键弹窗
│           │   ├── Sidebar.tsx         # 文件树 / 滚动联动大纲 / 文件夹全文搜索
│           │   ├── StatusBar.tsx       # 源码开关 / 阅读锁定开关 / 专注打字机 / 字数统计
│           │   └── ImageLightbox.tsx   # 全屏滚轮缩放图片灯箱
│           ├── editor/
│           │   ├── MarkdownEditor.tsx      # CodeMirror 6 React 封装与 Compartment 热切换
│           │   ├── markdownExtensions.ts   # 自定义 Lezer 语法解析扩展 (公式/高亮/下划线/脚注/TOC)
│           │   ├── livePreviewField.ts     # 混合实时预览核心 StateField
│           │   ├── editorCommands.ts       # 可复用格式化指令集与光标样式状态检测
│           │   ├── auxiliaryModes.ts       # 专注模式、打字机模式、快捷键与粘贴截图拦截
│           │   ├── mermaidRenderer.ts      # Mermaid 异步渲染与双主题 SVG 缓存池
│           │   └── widgets/
│           │       └── BlockWidgets.ts     # 富文本块级/行内 WidgetType 实现集合
│           ├── store/
│           │   ├── useWorkspaceStore.ts    # 多标签页、文件树与检索状态管理
│           │   └── useSettingsStore.ts     # 主题与阅读偏好 localStorage 持久化
│           └── styles/
│               ├── themes.css              # GitHub / Newsprint / Night / Pixyll 主题 CSS 变量
│               ├── themes.ts               # 供 PDF/HTML 导出内联使用的主题样式表映射
│               └── app.css                 # 界面布局与编辑器排版细节样式
├── tests/
│   └── markdownAndEngine.test.ts   # 核心工具、扩展 AST、实时预览装饰器与导出单测
├── electron.vite.config.ts         # electron-vite 构建配置
├── electron-builder.yml            # 跨平台安装包构建与 .md 文件关联配置
└── vitest.config.ts                # Vitest 测试配置
```

---

## 二次开发实战指南（Secondary Development Guide）

本项目在架构上将 **跨进程通信、主题系统、语法解析、块级组件渲染、格式化命令** 进行了清晰解耦，常见二开场景只需按以下步骤修改对应文件即可：

### 场景 1：新增一套自定义视觉主题（例如 `Nord` 或 `Solarized`）
1. 在 [`src/shared/types.ts`](./src/shared/types.ts) 的 `ThemeName` 联合类型中追加新主题名（如 `'nord'`）。
2. 在 [`src/renderer/src/styles/themes.css`](./src/renderer/src/styles/themes.css) 与 [`src/renderer/src/styles/themes.ts`](./src/renderer/src/styles/themes.ts) 中添加 `[data-theme="nord"] { --bg-primary: ...; }` 变量组。
3. 在 [`src/renderer/src/components/TitleBar.tsx`](./src/renderer/src/components/TitleBar.tsx) 的 `THEME_ITEMS` 数组中注册菜单项即可自动生效（包含导出 PDF/HTML 同步生效）。

### 场景 2：新增自定义 Markdown 语法与实时预览卡片（如自定义徽章、音视频嵌入、思维导图）
1. **扩展语法解析器**：在 [`src/renderer/src/editor/markdownExtensions.ts`](./src/renderer/src/editor/markdownExtensions.ts) 的 `AcademicMarkdownExtension` 中通过 `defineNodes` + `parseBlock`（块级语法）或 `parseInline`（行内语法）注册新 AST 节点。
2. **编写交互渲染组件**：在 [`src/renderer/src/editor/widgets/BlockWidgets.ts`](./src/renderer/src/editor/widgets/BlockWidgets.ts) 中继承 CodeMirror `WidgetType` 实现 `toDOM(view)`。
3. **挂载光标感知替换**：在 [`src/renderer/src/editor/livePreviewField.ts`](./src/renderer/src/editor/livePreviewField.ts) 的 `syntaxTree(state).iterate` 中匹配新节点名：当 `!isRangeActive(state, blockFrom, blockTo, readOnlyLock)` 时推入 `Decoration.replace({ block: true, widget: new YourWidget(...) })` 并 `return false` 跳过子节点遍历。
   > **注意**：凡是跨越多行换行符（`\n`）的块级替换装饰器，必须放在 `livePreviewField`（`StateField`）中返回，CodeMirror 6 不允许在 `ViewPlugin` 中替换换行符。

### 场景 3：新增格式化命令与工具栏/菜单按钮（如插入当前日期、AI 续写、格式化表格）
1. 在 [`src/renderer/src/editor/editorCommands.ts`](./src/renderer/src/editor/editorCommands.ts) 的 `FormatCommandId` 中新增命令名，并在 `executeFormatCommand(view, cmd)` 中通过 `view.dispatch({ changes, selection })` 修改文档。
2. 在 [`TitleBar.tsx`](./src/renderer/src/components/TitleBar.tsx)、[`FormatToolbar.tsx`](./src/renderer/src/components/FormatToolbar.tsx) 或 [`EditorOverlays.tsx`](./src/renderer/src/components/EditorOverlays.tsx) 中添加按钮并调用 `onRunCommand('yourCommand')`。
   > **防失焦技巧**：所有工具栏和菜单按钮务必保留 `onMouseDown={(e) => e.preventDefault()}`，确保点击按钮时编辑器内的文本选区与光标焦点不丢失。

### 场景 4：扩展桌面端主进程能力（如对接 OSS/S3 图床上传、WebDAV 同步、本地大模型接口）
遵循三步类型安全链路：
1. 在 [`src/shared/types.ts`](./src/shared/types.ts) 的 `ElectronAPI` 接口中声明方法签名与参数类型。
2. 在 [`src/main/ipc-handlers.ts`](./src/main/ipc-handlers.ts) 中通过 `ipcMain.handle('channel:name', ...)` 编写 Node.js 原生实现（例如将 `assets:saveImage` 扩展为上传至远端图床并返回外链 URL）。
3. 在 [`src/preload/index.ts`](./src/preload/index.ts) 中通过 `ipcRenderer.invoke('channel:name', ...)` 暴露给渲染进程即可通过 `window.electronAPI.xxx()` 直接调用。

---

## 常用快捷键速查

| 功能 | 快捷键 | 功能 | 快捷键 |
| :--- | :--- | :--- | :--- |
| 一级 ~ 六级标题 | `Ctrl + 1 ~ 6` | 恢复普通正文段落 | `Ctrl + 0` |
| 加粗 / 斜体 / 下划线 | `Ctrl + B / I / U` | 荧光笔高亮 | `Ctrl + Shift + H` |
| 插入超链接 | `Ctrl + K` | 插入代码块 / 公式块 | `Ctrl + Shift + K / M` |
| 切换源码模式 / 实时预览 | `Ctrl + /` | 显示 / 隐藏左侧边栏 | `Ctrl + Shift + L` |
| 专注模式 / 打字机模式 | `F8` / `F9` | 打开顶部对应菜单栏 | `Alt + F/E/P/O/V/T/H` |
| 打开文件 / 打开文件夹 | `Ctrl + O` / `Ctrl + Shift + O` | 保存 / 另存为 | `Ctrl + S` / `Ctrl + Shift + S` |

---

## 贡献与开源协议

欢迎提交 Issue 与 Pull Request！参与开发前请先阅读 [CONTRIBUTING.md](./CONTRIBUTING.md)。

本项目基于 [MIT License](./LICENSE) 开源。
