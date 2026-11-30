import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  FilePlus,
  FolderOpen,
  Minus,
  PanelLeft,
  Save,
  Settings,
  Square,
  X
} from 'lucide-react';
import type { ThemeName } from '@shared/types';
import type { ActiveFormatState, FormatCommandId } from '../editor/editorCommands';
import { useSettingsStore } from '../store/useSettingsStore';
import { useWorkspaceStore } from '../store/useWorkspaceStore';
import { WELCOME_SHOWCASE_MD } from '../welcomeShowcase';

type TopMenuKey = 'file' | 'edit' | 'paragraph' | 'format' | 'view' | 'theme' | 'help' | 'settings';

interface TitleBarProps {
  formatState: ActiveFormatState;
  onRunCommand: (cmd: FormatCommandId) => void;
  onInsertTable: (rows: number, cols: number) => void;
  onInsertImage: () => void;
  onExportHtml: () => void;
  onExportPdf: () => void;
  onOpenShortcutsModal: () => void;
}

const THEME_ITEMS: { value: ThemeName; label: string }[] = [
  { value: 'github', label: 'GitHub（现代清爽）' },
  { value: 'newsprint', label: 'Newsprint（复古书卷）' },
  { value: 'night', label: 'Night（深邃暗色）' },
  { value: 'pixyll', label: 'Pixyll（杂志留白）' }
];

export const TitleBar: React.FC<TitleBarProps> = ({
  formatState,
  onRunCommand,
  onInsertTable,
  onInsertImage,
  onExportHtml,
  onExportPdf,
  onOpenShortcutsModal
}) => {
  const {
    theme,
    fontSize,
    autoSave,
    imageFolderRule,
    sidebarOpen,
    sidebarTab,
    sourceMode,
    readOnlyLock,
    focusMode,
    typewriterMode,
    showFormatToolbar,
    setTheme,
    setFontSize,
    setAutoSave,
    setImageFolderRule,
    toggleSidebar,
    setSidebarOpen,
    setSidebarTab,
    toggleSourceMode,
    toggleReadOnlyLock,
    toggleFocusMode,
    toggleTypewriterMode,
    toggleFormatToolbar
  } = useSettingsStore();

  const {
    tabs,
    activeTabId,
    setActiveTab,
    createUntitledTab,
    closeTab,
    openFileDialog,
    openFolderDialog,
    saveTab,
    saveTabAs
  } = useWorkspaceStore();

  const [openMenu, setOpenMenu] = useState<TopMenuKey | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const headerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    window.electronAPI.isWindowMaximized().then(setIsMaximized).catch(() => {});
  }, []);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        return;
      }
      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const keyMap: Record<string, TopMenuKey> = {
          f: 'file',
          e: 'edit',
          p: 'paragraph',
          o: 'format',
          v: 'view',
          t: 'theme',
          h: 'help'
        };
        const target = keyMap[e.key.toLowerCase()];
        if (target) {
          e.preventDefault();
          setOpenMenu((cur) => (cur === target ? null : target));
        }
      }
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const activeTab = tabs.find((t) => t.id === activeTabId);
  const preventFocusLoss = (e: React.MouseEvent) => e.preventDefault();

  const execCmd = (cmd: FormatCommandId) => {
    setOpenMenu(null);
    onRunCommand(cmd);
  };

  const renderMenuButton = (key: TopMenuKey, label: string) => (
    <div
      className="mk-menubar-anchor no-drag"
      onMouseEnter={() => {
        if (openMenu && openMenu !== 'settings') setOpenMenu(key);
      }}
    >
      <button
        type="button"
        className={`mk-menubar-btn ${openMenu === key ? 'is-open' : ''}`}
        onMouseDown={preventFocusLoss}
        onClick={() => setOpenMenu(openMenu === key ? null : key)}
      >
        {label}
      </button>

      {openMenu === key && (
        <div className="mk-classic-menu" onMouseDown={preventFocusLoss}>
          {key === 'file' && (
            <>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); createUntitledTab(''); }}>
                <span>新建文档</span>
                <span className="mk-shortcut-tag">Ctrl+N</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); void openFileDialog(); }}>
                <span>打开文件…</span>
                <span className="mk-shortcut-tag">Ctrl+O</span>
              </button>
              <button
                type="button"
                className="mk-cmenu-item"
                onClick={() => {
                  setOpenMenu(null);
                  void openFolderDialog();
                  setSidebarOpen(true);
                  setSidebarTab('files');
                }}
              >
                <span>打开文件夹…</span>
                <span className="mk-shortcut-tag">Ctrl+Shift+O</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); void saveTab(); }}>
                <span>保存</span>
                <span className="mk-shortcut-tag">Ctrl+S</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); void saveTabAs(); }}>
                <span>另存为…</span>
                <span className="mk-shortcut-tag">Ctrl+Shift+S</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); onExportPdf(); }}>
                <span>导出为 PDF…</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); onExportHtml(); }}>
                <span>导出为独立 HTML…</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" onClick={() => setOpenMenu('settings')}>
                <span>偏好设置…</span>
              </button>
              <button
                type="button"
                className="mk-cmenu-item"
                onClick={() => {
                  setOpenMenu(null);
                  if (activeTab) closeTab(activeTab.id);
                }}
              >
                <span>关闭标签页</span>
                <span className="mk-shortcut-tag">Ctrl+W</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => void window.electronAPI.closeWindow()}>
                <span>退出</span>
                <span className="mk-shortcut-tag">Alt+F4</span>
              </button>
            </>
          )}

          {key === 'edit' && (
            <>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('undo')}>
                <span>撤销</span>
                <span className="mk-shortcut-tag">Ctrl+Z</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('redo')}>
                <span>重做</span>
                <span className="mk-shortcut-tag">Ctrl+Y</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('cut')}>
                <span>剪切</span>
                <span className="mk-shortcut-tag">Ctrl+X</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => execCmd('copy')}>
                <span>复制</span>
                <span className="mk-shortcut-tag">Ctrl+C</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('paste')}>
                <span>粘贴</span>
                <span className="mk-shortcut-tag">Ctrl+V</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => execCmd('selectAll')}>
                <span>全选</span>
                <span className="mk-shortcut-tag">Ctrl+A</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" onClick={() => execCmd('findReplace')}>
                <span>查找与替换…</span>
                <span className="mk-shortcut-tag">Ctrl+F</span>
              </button>
            </>
          )}

          {key === 'paragraph' && (
            <>
              {([1, 2, 3, 4, 5, 6] as const).map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  className="mk-cmenu-item"
                  disabled={readOnlyLock}
                  onClick={() => execCmd(`heading${lvl}` as FormatCommandId)}
                >
                  <span className="mk-cmenu-check-wrap">
                    <span className="mk-cmenu-check">
                      {formatState.headingLevel === lvl && <Check size={13} />}
                    </span>
                    <span>{['一', '二', '三', '四', '五', '六'][lvl - 1]}级标题</span>
                  </span>
                  <span className="mk-shortcut-tag">Ctrl+{lvl}</span>
                </button>
              ))}
              <div className="mk-cmenu-sep" />
              <button
                type="button"
                className="mk-cmenu-item"
                disabled={readOnlyLock}
                onClick={() => execCmd('paragraph')}
              >
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">
                    {formatState.headingLevel === 0 && <Check size={13} />}
                  </span>
                  <span>段落（普通正文）</span>
                </span>
                <span className="mk-shortcut-tag">Ctrl+0</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('headingIncrease')}>
                <span className="mk-cmenu-indent">提升标题级别</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('headingDecrease')}>
                <span className="mk-cmenu-indent">降低标题级别</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button
                type="button"
                className="mk-cmenu-item"
                disabled={readOnlyLock}
                onClick={() => {
                  setOpenMenu(null);
                  onInsertTable(3, 3);
                }}
              >
                <span className="mk-cmenu-indent">插入表格 (3×3)</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('codeBlock')}>
                <span className="mk-cmenu-indent">代码块</span>
                <span className="mk-shortcut-tag">Ctrl+Shift+K</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('mathBlock')}>
                <span className="mk-cmenu-indent">公式块</span>
                <span className="mk-shortcut-tag">Ctrl+Shift+M</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('calloutTip')}>
                <span className="mk-cmenu-indent">提示卡片 (Callout)</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('blockquote')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isBlockquote && <Check size={13} />}</span>
                  <span>引用</span>
                </span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('orderedList')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isOrderedList && <Check size={13} />}</span>
                  <span>有序列表</span>
                </span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('bulletList')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isBulletList && <Check size={13} />}</span>
                  <span>无序列表</span>
                </span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('taskList')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isTaskList && <Check size={13} />}</span>
                  <span>任务列表</span>
                </span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('toc')}>
                <span className="mk-cmenu-indent">内容目录 ([TOC])</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('horizontalRule')}>
                <span className="mk-cmenu-indent">水平分割线</span>
              </button>
            </>
          )}

          {key === 'format' && (
            <>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('bold')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isBold && <Check size={13} />}</span>
                  <span>加粗</span>
                </span>
                <span className="mk-shortcut-tag">Ctrl+B</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('italic')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isItalic && <Check size={13} />}</span>
                  <span>斜体</span>
                </span>
                <span className="mk-shortcut-tag">Ctrl+I</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('underline')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isUnderline && <Check size={13} />}</span>
                  <span>下划线</span>
                </span>
                <span className="mk-shortcut-tag">Ctrl+U</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('inlineCode')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isInlineCode && <Check size={13} />}</span>
                  <span>代码</span>
                </span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('inlineMath')}>
                <span className="mk-cmenu-indent">行内公式 ($...$)</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('strike')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isStrike && <Check size={13} />}</span>
                  <span>删除线</span>
                </span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('highlight')}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{formatState.isHighlight && <Check size={13} />}</span>
                  <span>荧光笔高亮</span>
                </span>
                <span className="mk-shortcut-tag">Ctrl+Shift+H</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('superscript')}>
                <span className="mk-cmenu-indent">上标 (^x^)</span>
              </button>
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('subscript')}>
                <span className="mk-cmenu-indent">下标 (~x~)</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('link')}>
                <span className="mk-cmenu-indent">超链接</span>
                <span className="mk-shortcut-tag">Ctrl+K</span>
              </button>
              <button
                type="button"
                className="mk-cmenu-item"
                disabled={readOnlyLock}
                onClick={() => {
                  setOpenMenu(null);
                  onInsertImage();
                }}
              >
                <span className="mk-cmenu-indent">插入本地图片…</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" disabled={readOnlyLock} onClick={() => execCmd('clearFormat')}>
                <span className="mk-cmenu-indent">清除样式</span>
              </button>
            </>
          )}

          {key === 'view' && (
            <>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); toggleSidebar(); }}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{sidebarOpen && <Check size={13} />}</span>
                  <span>显示侧边栏</span>
                </span>
                <span className="mk-shortcut-tag">Ctrl+Shift+L</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); toggleFormatToolbar(); }}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{showFormatToolbar && <Check size={13} />}</span>
                  <span>显示快捷样式工具栏</span>
                </span>
              </button>
              <div className="mk-cmenu-sep" />
              <button
                type="button"
                className="mk-cmenu-item"
                onClick={() => {
                  setOpenMenu(null);
                  setSidebarOpen(true);
                  setSidebarTab('outline');
                }}
              >
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{sidebarOpen && sidebarTab === 'outline' && <Check size={13} />}</span>
                  <span>大纲面板</span>
                </span>
              </button>
              <button
                type="button"
                className="mk-cmenu-item"
                onClick={() => {
                  setOpenMenu(null);
                  setSidebarOpen(true);
                  setSidebarTab('files');
                }}
              >
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{sidebarOpen && sidebarTab === 'files' && <Check size={13} />}</span>
                  <span>文件树面板</span>
                </span>
              </button>
              <button
                type="button"
                className="mk-cmenu-item"
                onClick={() => {
                  setOpenMenu(null);
                  setSidebarOpen(true);
                  setSidebarTab('search');
                }}
              >
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{sidebarOpen && sidebarTab === 'search' && <Check size={13} />}</span>
                  <span>全文搜索面板</span>
                </span>
              </button>
              <div className="mk-cmenu-sep" />
              <button
                type="button"
                className="mk-cmenu-item"
                disabled={readOnlyLock}
                onClick={() => {
                  setOpenMenu(null);
                  toggleSourceMode();
                }}
              >
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{sourceMode && <Check size={13} />}</span>
                  <span>源代码模式</span>
                </span>
                <span className="mk-shortcut-tag">Ctrl+/</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); toggleReadOnlyLock(); }}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{readOnlyLock && <Check size={13} />}</span>
                  <span>阅读锁定模式（纯阅读防误改）</span>
                </span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); toggleFocusMode(); }}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{focusMode && <Check size={13} />}</span>
                  <span>专注模式</span>
                </span>
                <span className="mk-shortcut-tag">F8</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => { setOpenMenu(null); toggleTypewriterMode(); }}>
                <span className="mk-cmenu-check-wrap">
                  <span className="mk-cmenu-check">{typewriterMode && <Check size={13} />}</span>
                  <span>打字机模式</span>
                </span>
                <span className="mk-shortcut-tag">F9</span>
              </button>
              <div className="mk-cmenu-sep" />
              <button type="button" className="mk-cmenu-item" onClick={() => setFontSize(fontSize + 1)}>
                <span className="mk-cmenu-indent">放大字号 ({fontSize}px)</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => setFontSize(fontSize - 1)}>
                <span className="mk-cmenu-indent">缩小字号</span>
              </button>
              <button type="button" className="mk-cmenu-item" onClick={() => setFontSize(16)}>
                <span className="mk-cmenu-indent">重置默认字号 (16px)</span>
              </button>
            </>
          )}

          {key === 'theme' && (
            <>
              {THEME_ITEMS.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  className="mk-cmenu-item"
                  onClick={() => {
                    setTheme(item.value);
                    setOpenMenu(null);
                  }}
                >
                  <span className="mk-cmenu-check-wrap">
                    <span className="mk-cmenu-check">{theme === item.value && <Check size={13} />}</span>
                    <span>{item.label}</span>
                  </span>
                </button>
              ))}
            </>
          )}

          {key === 'help' && (
            <>
              <button
                type="button"
                className="mk-cmenu-item"
                onClick={() => {
                  setOpenMenu(null);
                  createUntitledTab(WELCOME_SHOWCASE_MD);
                }}
              >
                <span>打开欢迎与语法指南</span>
              </button>
              <button
                type="button"
                className="mk-cmenu-item"
                onClick={() => {
                  setOpenMenu(null);
                  onOpenShortcutsModal();
                }}
              >
                <span>快捷键速查表…</span>
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );

  return (
    <header className="mk-header-stack" ref={headerRef}>
      {/* Row 1: Classic Typora Top Menu Bar + Window Controls */}
      <div className="mk-menubar-row">
        <div className="mk-app-brand">M</div>

        <nav className="mk-menubar-nav">
          {renderMenuButton('file', '文件(F)')}
          {renderMenuButton('edit', '编辑(E)')}
          {renderMenuButton('paragraph', '段落(P)')}
          {renderMenuButton('format', '格式(O)')}
          {renderMenuButton('view', '视图(V)')}
          {renderMenuButton('theme', '主题(T)')}
          {renderMenuButton('help', '帮助(H)')}
        </nav>

        <div className="mk-titlebar-drag-spacer" />

        <div className="mk-titlebar-right no-drag">
          <div className="mk-dropdown-anchor">
            <button
              type="button"
              className={`mk-icon-btn ${openMenu === 'settings' ? 'is-active' : ''}`}
              onClick={() => setOpenMenu(openMenu === 'settings' ? null : 'settings')}
              title="阅读与写作偏好设置"
            >
              <Settings size={15} />
            </button>

            {openMenu === 'settings' && (
              <div className="mk-dropdown-menu mk-settings-popover">
                <div className="mk-dropdown-label">阅读与写作偏好</div>
                <div className="mk-setting-row">
                  <span>正文字号</span>
                  <div className="mk-fontsize-stepper">
                    <button type="button" onClick={() => setFontSize(fontSize - 1)}>-</button>
                    <span>{fontSize}px</span>
                    <button type="button" onClick={() => setFontSize(fontSize + 1)}>+</button>
                  </div>
                </div>
                <label className="mk-setting-row mk-setting-clickable">
                  <span>显示快捷样式工具栏</span>
                  <input
                    type="checkbox"
                    checked={showFormatToolbar}
                    onChange={toggleFormatToolbar}
                  />
                </label>
                <label className="mk-setting-row mk-setting-clickable">
                  <span>自动保存已落盘文件</span>
                  <input
                    type="checkbox"
                    checked={autoSave}
                    onChange={(e) => setAutoSave(e.target.checked)}
                  />
                </label>
                <div className="mk-setting-col">
                  <span>粘贴/插入图片目录规则</span>
                  <select
                    value={imageFolderRule}
                    onChange={(e) =>
                      setImageFolderRule(e.target.value as 'doc-assets' | 'root-assets')
                    }
                  >
                    <option value="doc-assets">同级 ./&lt;文档名&gt;.assets/ (仿 Typora)</option>
                    <option value="root-assets">工作区统一 ./assets/ 目录</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="mk-window-controls">
            <button
              type="button"
              className="mk-win-btn"
              title="最小化"
              onClick={() => void window.electronAPI.minimizeWindow()}
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              className="mk-win-btn"
              title={isMaximized ? '向下还原' : '最大化'}
              onClick={async () => {
                const max = await window.electronAPI.toggleMaximizeWindow();
                setIsMaximized(max);
              }}
            >
              <Square size={12} />
            </button>
            <button
              type="button"
              className="mk-win-btn mk-win-close"
              title="关闭"
              onClick={() => void window.electronAPI.closeWindow()}
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Sidebar Toggle + Multi-Tab Strip */}
      <div className="mk-tabbar-row">
        <div className="mk-tabbar-left no-drag">
          <button
            type="button"
            className={`mk-icon-btn ${sidebarOpen ? 'is-active' : ''}`}
            title="显示/隐藏侧边栏 (Ctrl+Shift+L)"
            onClick={toggleSidebar}
          >
            <PanelLeft size={15} />
          </button>
          <button
            type="button"
            className="mk-icon-btn"
            title="打开笔记文件夹 (Ctrl+Shift+O)"
            onClick={() => {
              void openFolderDialog();
              setSidebarOpen(true);
              setSidebarTab('files');
            }}
          >
            <FolderOpen size={15} />
          </button>
          {activeTab?.isDirty && (
            <button
              type="button"
              className="mk-icon-btn mk-save-hint-btn"
              title="保存当前文档 (Ctrl+S)"
              onClick={() => void saveTab()}
            >
              <Save size={14} />
            </button>
          )}
        </div>

        <div className="mk-tabs-strip no-drag">
          {tabs.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <div
                key={tab.id}
                className={`mk-tab-item ${active ? 'is-active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
                onAuxClick={(e) => {
                  if (e.button === 1) {
                    e.preventDefault();
                    closeTab(tab.id);
                  }
                }}
                title={tab.filePath || tab.title}
              >
                <span className="mk-tab-title">{tab.title}</span>
                {tab.isDirty && <span className="mk-dirty-dot" title="尚未保存" />}
                <button
                  type="button"
                  className="mk-tab-close"
                  title="关闭标签页 (Ctrl+W)"
                  onClick={(e) => {
                    e.stopPropagation();
                    closeTab(tab.id);
                  }}
                >
                  <X size={13} />
                </button>
              </div>
            );
          })}

          <button
            type="button"
            className="mk-new-tab-btn"
            title="新建空白文档 (Ctrl+N)"
            onClick={() => createUntitledTab('')}
          >
            <FilePlus size={14} />
          </button>
        </div>
      </div>
    </header>
  );
};
