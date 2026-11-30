import React, { useEffect, useRef, useState } from 'react';
import {
  Bold,
  CheckSquare,
  ChevronDown,
  Code,
  Eraser,
  FileCode2,
  Highlighter,
  Image as ImageIcon,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Sigma,
  Strikethrough,
  Table as TableIcon,
  Underline
} from 'lucide-react';
import type { ActiveFormatState, FormatCommandId } from '../editor/editorCommands';

interface FormatToolbarProps {
  formatState: ActiveFormatState;
  disabled: boolean;
  onRunCommand: (cmd: FormatCommandId) => void;
  onInsertTable: (rows: number, cols: number) => void;
  onInsertImage: () => void;
}

const HEADING_OPTIONS: { level: 0 | 1 | 2 | 3 | 4 | 5 | 6; label: string; shortcut: string; cmd: FormatCommandId }[] = [
  { level: 0, label: '正文段落', shortcut: 'Ctrl+0', cmd: 'paragraph' },
  { level: 1, label: '一级标题 (H1)', shortcut: 'Ctrl+1', cmd: 'heading1' },
  { level: 2, label: '二级标题 (H2)', shortcut: 'Ctrl+2', cmd: 'heading2' },
  { level: 3, label: '三级标题 (H3)', shortcut: 'Ctrl+3', cmd: 'heading3' },
  { level: 4, label: '四级标题 (H4)', shortcut: 'Ctrl+4', cmd: 'heading4' },
  { level: 5, label: '五级标题 (H5)', shortcut: 'Ctrl+5', cmd: 'heading5' },
  { level: 6, label: '六级标题 (H6)', shortcut: 'Ctrl+6', cmd: 'heading6' }
];

export const FormatToolbar: React.FC<FormatToolbarProps> = ({
  formatState,
  disabled,
  onRunCommand,
  onInsertTable,
  onInsertImage
}) => {
  const [openPopup, setOpenPopup] = useState<'heading' | 'table' | 'callout' | null>(null);
  const [hoverGrid, setHoverGrid] = useState<{ r: number; c: number }>({ r: 3, c: 3 });
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenPopup(null);
      }
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const currentHeadingLabel =
    HEADING_OPTIONS.find((h) => h.level === formatState.headingLevel)?.label ?? '正文段落';

  const preventFocusLoss = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const trigger = (cmd: FormatCommandId) => {
    if (disabled) return;
    setOpenPopup(null);
    onRunCommand(cmd);
  };

  return (
    <div className={`mk-format-toolbar ${disabled ? 'is-disabled' : ''}`} ref={barRef}>
      {/* Paragraph / Heading Picker */}
      <div className="mk-fmt-dropdown-wrap">
        <button
          type="button"
          className="mk-fmt-heading-btn"
          disabled={disabled}
          onMouseDown={preventFocusLoss}
          onClick={() => setOpenPopup(openPopup === 'heading' ? null : 'heading')}
          title="设置段落与标题级别"
        >
          <span>{currentHeadingLabel}</span>
          <ChevronDown size={13} />
        </button>

        {openPopup === 'heading' && !disabled && (
          <div className="mk-fmt-popover mk-heading-popover" onMouseDown={preventFocusLoss}>
            {HEADING_OPTIONS.map((opt) => (
              <button
                key={opt.level}
                type="button"
                className={`mk-heading-opt lvl-${opt.level} ${formatState.headingLevel === opt.level ? 'is-active' : ''}`}
                onClick={() => trigger(opt.cmd)}
              >
                <span className="mk-heading-opt-text">{opt.label}</span>
                <span className="mk-shortcut-tag">{opt.shortcut}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <span className="mk-fmt-sep" />

      {/* Inline Style Buttons */}
      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isBold ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('bold')}
        title="加粗 (Ctrl+B)"
      >
        <Bold size={15} />
      </button>

      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isItalic ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('italic')}
        title="斜体 (Ctrl+I)"
      >
        <Italic size={15} />
      </button>

      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isUnderline ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('underline')}
        title="下划线 (Ctrl+U)"
      >
        <Underline size={15} />
      </button>

      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isStrike ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('strike')}
        title="删除线"
      >
        <Strikethrough size={15} />
      </button>

      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isHighlight ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('highlight')}
        title="荧光笔高亮 (Ctrl+Shift+H)"
      >
        <Highlighter size={15} />
      </button>

      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isInlineCode ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('inlineCode')}
        title="行内代码"
      >
        <Code size={15} />
      </button>

      <button
        type="button"
        className="mk-fmt-btn mk-fmt-text-btn"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('superscript')}
        title="上标 (^x^)"
      >
        X<sup>2</sup>
      </button>

      <button
        type="button"
        className="mk-fmt-btn mk-fmt-text-btn"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('subscript')}
        title="下标 (~x~)"
      >
        X<sub>2</sub>
      </button>

      <button
        type="button"
        className="mk-fmt-btn"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('clearFormat')}
        title="清除选中/当前行样式"
      >
        <Eraser size={15} />
      </button>

      <span className="mk-fmt-sep" />

      {/* Lists & Blockquotes */}
      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isBulletList ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('bulletList')}
        title="无序列表"
      >
        <List size={15} />
      </button>

      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isOrderedList ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('orderedList')}
        title="有序列表"
      >
        <ListOrdered size={15} />
      </button>

      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isTaskList ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('taskList')}
        title="待办任务列表"
      >
        <CheckSquare size={15} />
      </button>

      <button
        type="button"
        className={`mk-fmt-btn ${formatState.isBlockquote ? 'is-active' : ''}`}
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('blockquote')}
        title="引用块"
      >
        <Quote size={14} />
      </button>

      {/* Callout Dropdown */}
      <div className="mk-fmt-dropdown-wrap">
        <button
          type="button"
          className="mk-fmt-btn"
          disabled={disabled}
          onMouseDown={preventFocusLoss}
          onClick={() => setOpenPopup(openPopup === 'callout' ? null : 'callout')}
          title="插入彩色提示卡片 (Callout)"
        >
          <Info size={15} />
          <ChevronDown size={11} />
        </button>

        {openPopup === 'callout' && !disabled && (
          <div className="mk-fmt-popover mk-callout-popover" onMouseDown={preventFocusLoss}>
            <button type="button" onClick={() => trigger('calloutNote')}>ℹ️ Note 说明框</button>
            <button type="button" onClick={() => trigger('calloutTip')}>💡 Tip 技巧框</button>
            <button type="button" onClick={() => trigger('calloutImportant')}>📌 Important 重要框</button>
            <button type="button" onClick={() => trigger('calloutWarning')}>⚠️ Warning 警告框</button>
            <button type="button" onClick={() => trigger('calloutCaution')}>🚨 Caution 警示框</button>
          </div>
        )}
      </div>

      <span className="mk-fmt-sep" />

      {/* Rich Block Insertions: Table Grid Picker, Code Block, Math, Link, Image, HR */}
      <div className="mk-fmt-dropdown-wrap">
        <button
          type="button"
          className="mk-fmt-btn"
          disabled={disabled}
          onMouseDown={preventFocusLoss}
          onClick={() => setOpenPopup(openPopup === 'table' ? null : 'table')}
          title="选择行列插入表格"
        >
          <TableIcon size={15} />
          <ChevronDown size={11} />
        </button>

        {openPopup === 'table' && !disabled && (
          <div className="mk-fmt-popover mk-table-grid-popover" onMouseDown={preventFocusLoss}>
            <div className="mk-grid-label">
              插入表格：{hoverGrid.r} 行 × {hoverGrid.c} 列
            </div>
            <div className="mk-table-grid">
              {Array.from({ length: 6 }, (_, rIdx) =>
                Array.from({ length: 6 }, (__, cIdx) => {
                  const r = rIdx + 1;
                  const c = cIdx + 1;
                  const highlighted = r <= hoverGrid.r && c <= hoverGrid.c;
                  return (
                    <div
                      key={`${r}-${c}`}
                      className={`mk-grid-cell ${highlighted ? 'is-highlighted' : ''}`}
                      onMouseEnter={() => setHoverGrid({ r, c })}
                      onClick={() => {
                        setOpenPopup(null);
                        onInsertTable(r, c);
                      }}
                    />
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      <button
        type="button"
        className="mk-fmt-btn"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('codeBlock')}
        title="插入代码块 (Ctrl+Shift+K)"
      >
        <FileCode2 size={15} />
      </button>

      <button
        type="button"
        className="mk-fmt-btn"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('mathBlock')}
        title="插入块级数学公式 (Ctrl+Shift+M)"
      >
        <Sigma size={15} />
      </button>

      <button
        type="button"
        className="mk-fmt-btn"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('link')}
        title="插入超链接 (Ctrl+K)"
      >
        <Link2 size={15} />
      </button>

      <button
        type="button"
        className="mk-fmt-btn"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => {
          setOpenPopup(null);
          onInsertImage();
        }}
        title="插入本地图片（自动存入 .assets 目录）"
      >
        <ImageIcon size={15} />
      </button>

      <button
        type="button"
        className="mk-fmt-btn"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => trigger('horizontalRule')}
        title="插入水平分割线 (---)"
      >
        <Minus size={15} />
      </button>

      {disabled && <span className="mk-fmt-locked-tip">阅读锁定中（解锁后可编辑样式）</span>}
    </div>
  );
};
