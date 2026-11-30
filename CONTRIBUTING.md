# 参与贡献与架构设计约定（Contributing Guide）

感谢你对 **Markora** 的关注与二次开发！本文档整理了本地联调流程、核心技术约束以及打包注意事项，帮助你快速上手修改源码而不踩坑。

---

## 1. 本地开发工作流

1. Fork 并克隆仓库到本地：
   ```bash
   git clone https://github.com/Yonsion/markora.git
   cd markora
   npm install
   ```
2. 启动热重载开发环境（修改渲染进程代码会实时热更新，修改 `src/main` 或 `src/preload` 会自动重启主进程）：
   ```bash
   npm run dev
   ```
3. 提交代码前请确保通过全量类型检查与单元测试：
   ```bash
   npm run typecheck
   npm run test
   npm run build
   ```

---

## 2. 核心设计约束（二开必读）

### 2.1 CodeMirror 6 混合实时预览不抖动原则
- **标题行高恒定**：在 `src/renderer/src/editor/livePreviewField.ts` 中，`ATXHeading1` ~ `ATXHeading6` 无论光标是否位于该行，都**始终**挂载 `Decoration.line({ class: 'cm-mk-h1..h6' })`，仅在非激活态隐藏前导 `### ` 标记。请勿仅在非激活态挂载行高类名，否则光标点入标题时页面会发生纵向跳动。
- **跨行块级替换必须走 `StateField`**：CodeMirror 6 规定跨换行符的 `Decoration.replace({ block: true, widget })` 只能由 `StateField` 提供（不能放在 `ViewPlugin` 中），且替换区间 `[blockFrom, blockTo]` 内部不得再叠加冲突的子节点行内装饰器（遍历 AST 时替换整个块后应立即 `return false`）。
- **自动排序安全**：`Decoration.set(decorations, true)` 第二个参数保持 `true`，由底层自动对 `from` 与 `startSide` 排序，避免复杂嵌套语法引发 `RangeSetBuilder` 顺序异常。

### 2.2 「阅读锁定」状态一致性
- 当 `readOnlyLock === true` 时：
  - 编辑器同时开启 `EditorState.readOnly.of(true)` 与 `EditorView.editable.of(false)`，允许原生鼠标划选文字与 `Ctrl+C` 复制，但不产生输入光标。
  - `livePreviewField` 中的 `isRangeActive` 恒返回 `false`，确保点击或划选任何区域都不会回退展开原始 Markdown 符号。
  - 新增交互型 `WidgetType`（如任务复选框、表格增删行列按钮）时，请检查 `config.readOnlyLock`，在锁定态下禁用会修改底层文本的写操作。

### 2.3 本地图片安全协议（`local-asset://`）
- 切勿关闭 Electron `BrowserWindow` 的 `webSecurity` 或开启 `nodeIntegration`。
- 所有磁盘本地图片的渲染统一通过 `src/shared/markdownUtils.ts` 中的 `resolveRenderableImageSrc()` 转为 `local-asset://local/<encodedPath>`，由主进程 `src/main/protocol.ts` 校验文件合法性后流式返回，同时兼容开发环境（`http://localhost`）与生产环境（`file://`）。

---

## 3. Windows 打包注意事项

- 在未开启「开发者模式」的普通权限 Windows 账户下，`electron-builder` 默认下载解压 `winCodeSign` 工具包时会因其中的 macOS `.dylib` 符号链接报权限错误（`Cannot create symbolic link`）。
- 因此 `electron-builder.yml` 中默认配置了 `win.signAndEditExecutable: false`，确保任何开发者克隆代码后无需管理员权限或代码签名证书即可一键执行 `npm run dist:win` 生成安装包与便携版。若你需要进行正式商业代码签名（EV / OV 证书），将该字段改为 `true` 并配置 `CSC_LINK` / `CSC_KEY_PASSWORD` 环境变量即可。
