import React, { useEffect, useRef } from 'react';
import {
  Bold,
  Code,
  Eraser,
  Highlighter,
  Italic,
  Link2,
  Strikethrough,
  Underline,
  X
} from 'lucide-react';
import type { ActiveFormatState, FormatCommandId } from '../editor/editorCommands';

interface SelectionBubbleProps {
  formatState: ActiveFormatState;
  disabled: boolean;
  onRunCommand: (cmd: FormatCommandId) => void;
}

export const SelectionBubble: React.FC<SelectionBubbleProps> = ({
  formatState,
  disabled,
  onRunCommand
}) => {
  if (disabled || !formatState.hasSelection || !formatState.selectionRect) {
    return null;
  }

  const top = Math.max(82, formatState.selectionRect.top - 44);
  const left = Math.max(180, Math.min(window.innerWidth - 200, formatState.selectionRect.left));

  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div
      className="mk-selection-bubble"
      style={{ top: `${top}px`, left: `${left}px` }}
      onMouseDown={keepFocus}
    >
      <button
        type="button"
        className={formatState.headingLevel === 1 ? 'is-active' : ''}
        onClick={() => onRunCommand('heading1')}
        title="一级标题"
      >
        H1
      </button>
      <button
        type="button"
        className={formatState.headingLevel === 2 ? 'is-active' : ''}
        onClick={() => onRunCommand('heading2')}
        title="二级标题"
      >
        H2
      </button>
      <button
        type="button"
        className={formatState.headingLevel === 3 ? 'is-active' : ''}
        onClick={() => onRunCommand('heading3')}
        title="三级标题"
      >
        H3
      </button>
      <span className="mk-bubble-sep" />
      <button
        type="button"
        className={formatState.isBold ? 'is-active' : ''}
        onClick={() => onRunCommand('bold')}
        title="加粗"
      >
        <Bold size={14} />
      </button>
      <button
        type="button"
        className={formatState.isItalic ? 'is-active' : ''}
        onClick={() => onRunCommand('italic')}
        title="斜体"
      >
        <Italic size={14} />
      </button>
      <button
        type="button"
        className={formatState.isUnderline ? 'is-active' : ''}
        onClick={() => onRunCommand('underline')}
        title="下划线"
      >
        <Underline size={14} />
      </button>
      <button
        type="button"
        className={formatState.isStrike ? 'is-active' : ''}
        onClick={() => onRunCommand('strike')}
        title="删除线"
      >
        <Strikethrough size={14} />
      </button>
      <button
        type="button"
        className={formatState.isHighlight ? 'is-active' : ''}
        onClick={() => onRunCommand('highlight')}
        title="高亮"
      >
        <Highlighter size={14} />
      </button>
      <button
        type="button"
        className={formatState.isInlineCode ? 'is-active' : ''}
        onClick={() => onRunCommand('inlineCode')}
        title="行内代码"
      >
        <Code size={14} />
      </button>
      <button type="button" onClick={() => onRunCommand('link')} title="超链接">
        <Link2 size={14} />
      </button>
      <button type="button" onClick={() => onRunCommand('clearFormat')} title="清除格式">
        <Eraser size={14} />
      </button>
    </div>
  );
};

interface EditorContextMenuProps {
  position: { x: number; y: number } | null;
  readOnlyLock: boolean;
  onClose: () => void;
  onRunCommand: (cmd: FormatCommandId) => void;
  onInsertTable: (rows: number, cols: number) => void;
  onInsertImage: () => void;
}

export const EditorContextMenu: React.FC<EditorContextMenuProps> = ({
  position,
  readOnlyLock,
  onClose,
  onRunCommand,
  onInsertTable,
  onInsertImage
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!position) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [position, onClose]);

  if (!position) return null;

  const x = Math.min(position.x, window.innerWidth - 235);
  const y = Math.min(position.y, window.innerHeight - 360);

  const act = (cmd: FormatCommandId) => {
    onClose();
    onRunCommand(cmd);
  };

  return (
    <div
      ref={menuRef}
      className="mk-context-menu"
      style={{ left: `${x}px`, top: `${y}px` }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {!readOnlyLock && (
        <>
          <div className="mk-ctx-icon-row">
            <button type="button" title="加粗" onClick={() => act('bold')}>
              <Bold size={14} />
            </button>
            <button type="button" title="斜体" onClick={() => act('italic')}>
              <Italic size={14} />
            </button>
            <button type="button" title="下划线" onClick={() => act('underline')}>
              <Underline size={14} />
            </button>
            <button type="button" title="高亮" onClick={() => act('highlight')}>
              <Highlighter size={14} />
            </button>
            <button type="button" title="行内代码" onClick={() => act('inlineCode')}>
              <Code size={14} />
            </button>
            <button type="button" title="链接" onClick={() => act('link')}>
              <Link2 size={14} />
            </button>
            <button type="button" title="清除样式" onClick={() => act('clearFormat')}>
              <Eraser size={14} />
            </button>
          </div>
          <div className="mk-ctx-divider" />
        </>
      )}

      {!readOnlyLock && (
        <button type="button" className="mk-ctx-item" onClick={() => act('cut')}>
          <span>剪切</span>
          <span className="mk-shortcut-tag">Ctrl+X</span>
        </button>
      )}
      <button type="button" className="mk-ctx-item" onClick={() => act('copy')}>
        <span>复制</span>
        <span className="mk-shortcut-tag">Ctrl+C</span>
      </button>
      {!readOnlyLock && (
        <button type="button" className="mk-ctx-item" onClick={() => act('paste')}>
          <span>粘贴</span>
          <span className="mk-shortcut-tag">Ctrl+V</span>
        </button>
      )}

      {!readOnlyLock && (
        <>
          <div className="mk-ctx-divider" />
          <div className="mk-ctx-heading-strip">
            <span className="mk-ctx-strip-label">段落：</span>
            <button type="button" onClick={() => act('paragraph')} title="普通正文">正文</button>
            <button type="button" onClick={() => act('heading1')} title="一级标题">H1</button>
            <button type="button" onClick={() => act('heading2')} title="二级标题">H2</button>
            <button type="button" onClick={() => act('heading3')} title="三级标题">H3</button>
            <button type="button" onClick={() => act('heading4')} title="四级标题">H4</button>
          </div>

          <button type="button" className="mk-ctx-item" onClick={() => act('blockquote')}>
            <span>设为引用块</span>
          </button>
          <button type="button" className="mk-ctx-item" onClick={() => act('taskList')}>
            <span>设为待办任务列表</span>
          </button>

          <div className="mk-ctx-divider" />
          <button
            type="button"
            className="mk-ctx-item"
            onClick={() => {
              onClose();
              onInsertTable(3, 3);
            }}
          >
            <span>插入表格 (3×3)</span>
          </button>
          <button type="button" className="mk-ctx-item" onClick={() => act('codeBlock')}>
            <span>插入代码块</span>
            <span className="mk-shortcut-tag">Ctrl+Shift+K</span>
          </button>
          <button type="button" className="mk-ctx-item" onClick={() => act('mathBlock')}>
            <span>插入数学公式块</span>
            <span className="mk-shortcut-tag">Ctrl+Shift+M</span>
          </button>
          <button
            type="button"
            className="mk-ctx-item"
            onClick={() => {
              onClose();
              onInsertImage();
            }}
          >
            <span>插入本地图片…</span>
          </button>
          <button type="button" className="mk-ctx-item" onClick={() => act('calloutTip')}>
            <span>插入提示卡片 (Callout)</span>
          </button>
        </>
      )}
    </div>
  );
};

export const ShortcutsHelpModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose
}) => {
  if (!open) return null;
  const rows = [
    ['一级 ~ 六级标题', 'Ctrl + 1 ~ 6'],
    ['恢复普通段落', 'Ctrl + 0'],
    ['加粗 / 斜体 / 下划线', 'Ctrl + B / I / U'],
    ['荧光笔高亮', 'Ctrl + Shift + H'],
    ['插入超链接', 'Ctrl + K'],
    ['插入代码块 / 公式块', 'Ctrl + Shift + K / M'],
    ['切换源码模式 / 实时预览', 'Ctrl + /'],
    ['专注模式 / 打字机模式', 'F8 / F9'],
    ['打开文件 / 打开文件夹', 'Ctrl + O / Ctrl + Shift + O'],
    ['保存 / 另存为', 'Ctrl + S / Ctrl + Shift + S']
  ];
  return (
    <div className="mk-modal-backdrop" onClick={onClose}>
      <div className="mk-modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="mk-modal-header">
          <h3>Markora 快捷键与使用速查</h3>
          <button type="button" className="mk-icon-btn" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div className="mk-modal-body">
          {rows.map(([label, keys]) => (
            <div key={label} className="mk-shortcut-row">
              <span>{label}</span>
              <kbd>{keys}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
