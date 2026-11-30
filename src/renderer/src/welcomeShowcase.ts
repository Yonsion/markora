export const WELCOME_SHOWCASE_MD = `---
title: Markora 沉浸阅读与实时写作指南
author: Markora Desktop
theme: GitHub / Newsprint / Night / Pixyll
tags: [Typora风格, WYSIWYG, KaTeX, Mermaid]
---

# 欢迎使用 Markora

一款致敬 **Typora** 的桌面端原生 Markdown 阅读器与 **无损混合实时预览**（Live Preview）编辑器。将鼠标光标移入任意段落即可直接展开底层 Markdown 符号精准编辑，光标移开立即渲染为精美排版；点击底栏右侧的 **「阅读锁定」** 即可化身纯粹零干扰阅读器[^1]。

[TOC]

---

## 1. 行内排版与学术笔记语法

Markora 原生支持丰富的行内富文本标记：你可以使用 **加粗重点**、*斜体强调*、~~删除线~~、==荧光笔高亮重点==，以及行内代码 \`const mode = 'live-preview'\`。

在理工科与学术笔记中，同样支持化学分子式下标 H~2~O、幂次上标 X^2^ + Y^2^，以及行内欧拉公式 $e^{i\\pi} + 1 = 0$ 与质能方程 $E = mc^2$。

> [!TIP] 阅读器与编辑器一键切换
> - **实时编辑态（默认）**：点击任意文字、表格、公式或图表即可展开对应源码修改，按 \`Ctrl + /\` 可随时秒切纯源码视图。
> - **阅读锁定态**：点击底部状态栏的 **「阅读锁定」** 按钮后，全文锁定为只读渲染态——自由划选复制文字绝不跳出 \`#\` 或 \`**\` 符号，点击链接可直接跳转！

### 待办任务列表（可直接点击勾选）

- [x] CodeMirror 6 无损光标行展开与防高度抖动标题渲染
- [x] 4 套经典排版主题（GitHub / Newsprint 书卷 / Night 暗色 / Pixyll 杂志）
- [x] 剪贴板截图 \`Ctrl + V\` 自动保存至同级 \`./<文档名>.assets/\` 目录
- [ ] 打开一个本地笔记文件夹体验左侧「文件树 / 实时大纲 / 全文搜索」

---

## 2. 数学公式与科学排版（KaTeX）

支持完整的块级 LaTeX 数学公式渲染（非锁定状态下点击公式即可编辑源码）：

$$
\\mathcal{F}(\\omega) = \\int_{-\\infty}^{+\\infty} f(t)\\, e^{-i\\omega t}\\, \\mathrm{d}t, \\qquad \\nabla \\times \\mathbf{B} = \\mu_0 \\mathbf{J} + \\mu_0 \\varepsilon_0 \\frac{\\partial \\mathbf{E}}{\\partial t}
$$

---

## 3. 结构化表格与快捷增删行列

| 功能模块 | 快捷键 / 入口 | 核心特性说明 | 状态 |
| :--- | :---: | :--- | :---: |
| **源码模式切换** | \`Ctrl + /\` | 实时预览与带行号源码视图毫秒级无损切换 | 已就绪 |
| **专注模式** | \`F8\` | 仅高亮当前正在阅读/撰写的段落，其余自动柔和淡化 | 已就绪 |
| **打字机模式** | \`F9\` | 光标所在行始终平滑保持在屏幕垂直视觉中心 | 已就绪 |
| **原生文档导出** | 顶栏「导出」 | 支持带样式的 **高清矢量 PDF** 与内嵌图片的 **独立 HTML** | 已就绪 |

---

## 4. 代码高亮与 Mermaid 矢量图表

支持主流编程语言语法高亮与一键复制：

\`\`\`typescript
interface ReaderOptions {
  theme: 'github' | 'newsprint' | 'night' | 'pixyll';
  readOnlyLock: boolean;
  assetsDir: \`./\${string}.assets\`;
}

export function launchMarkora(opts: ReaderOptions): string {
  return \`Running Markora with \${opts.theme} theme\`;
}
\`\`\`

同时内置 **Mermaid** 图表引擎，光标离开代码块自动渲染矢量图（双击图表或点击右上角按钮即可编辑）：

\`\`\`mermaid
flowchart LR
    A["本地 .md 文档"] --> B["Lezer AST 增量解析"]
    B --> C{"当前行是否有光标?"}
    C -- "是 (编辑态)" --> D["展开原始 Markdown 语法"]
    C -- "否 / 阅读锁定" --> E["渲染富文本排版与交互组件"]
    E --> F["原生导出 PDF / 独立 HTML"]
\`\`\`

> [!IMPORTANT] 图片粘贴体验说明
> 当打开或保存任意本地 \`.md\` 文档后，直接按 \`Ctrl + V\` 粘贴系统剪贴板截图，或将外部图片拖入窗口，Markora 会自动在文档同级创建 \`./<文档名>.assets/\` 目录保存图片并插入相对路径引用，点击任意文档图片均可唤起全屏缩放灯箱。

[^1]: 脚注示例：在阅读锁定模式下点击正文上标即可平滑定位至文末对应注释。
`;
