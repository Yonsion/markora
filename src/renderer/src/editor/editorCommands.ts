import type { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { redo, undo } from '@codemirror/commands';
import { openSearchPanel } from '@codemirror/search';

export type FormatCommandId =
  | 'undo'
  | 'redo'
  | 'cut'
  | 'copy'
  | 'paste'
  | 'selectAll'
  | 'findReplace'
  | 'paragraph'
  | 'heading1'
  | 'heading2'
  | 'heading3'
  | 'heading4'
  | 'heading5'
  | 'heading6'
  | 'headingIncrease'
  | 'headingDecrease'
  | 'bold'
  | 'italic'
  | 'underline'
  | 'strike'
  | 'highlight'
  | 'inlineCode'
  | 'inlineMath'
  | 'superscript'
  | 'subscript'
  | 'link'
  | 'clearFormat'
  | 'blockquote'
  | 'bulletList'
  | 'orderedList'
  | 'taskList'
  | 'codeBlock'
  | 'mathBlock'
  | 'horizontalRule'
  | 'toc'
  | 'calloutNote'
  | 'calloutTip'
  | 'calloutImportant'
  | 'calloutWarning'
  | 'calloutCaution';

export interface ActiveFormatState {
  headingLevel: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  isBold: boolean;
  isItalic: boolean;
  isUnderline: boolean;
  isStrike: boolean;
  isHighlight: boolean;
  isInlineCode: boolean;
  isBlockquote: boolean;
  isBulletList: boolean;
  isOrderedList: boolean;
  isTaskList: boolean;
  hasSelection: boolean;
  selectionRect: { top: number; left: number } | null;
}

export const defaultActiveFormatState: ActiveFormatState = {
  headingLevel: 0,
  isBold: false,
  isItalic: false,
  isUnderline: false,
  isStrike: false,
  isHighlight: false,
  isInlineCode: false,
  isBlockquote: false,
  isBulletList: false,
  isOrderedList: false,
  isTaskList: false,
  hasSelection: false,
  selectionRect: null
};

export function inspectActiveFormat(view: EditorView): ActiveFormatState {
  const { state } = view;
  const { from, to, head } = state.selection.main;
  const line = state.doc.lineAt(head);
  const text = line.text;

  const hMatch = text.match(/^(#{1,6})\s+/);
  const headingLevel = (hMatch ? hMatch[1].length : 0) as ActiveFormatState['headingLevel'];

  const isBlockquote = /^\s*>\s*/.test(text);
  const isTaskList = /^\s*[-*+]\s+\[[ xX]\]\s+/.test(text);
  const isBulletList = !isTaskList && /^\s*[-*+]\s+/.test(text);
  const isOrderedList = /^\s*\d+\.\s+/.test(text);

  // Check surrounding inline markers around selection or cursor
  const checkAround = (open: string, close: string): boolean => {
    const oLen = open.length;
    const cLen = close.length;
    const before = state.doc.sliceString(Math.max(0, from - oLen), from);
    const after = state.doc.sliceString(to, Math.min(state.doc.length, to + cLen));
    if (before === open && after === close) return true;
    const selected = state.doc.sliceString(from, to);
    return (
      selected.length > oLen + cLen &&
      selected.startsWith(open) &&
      selected.endsWith(close)
    );
  };

  const hasSelection = to > from && !state.readOnly;
  let selectionRect: { top: number; left: number } | null = null;
  if (hasSelection) {
    const startCoords = view.coordsAtPos(from);
    const endCoords = view.coordsAtPos(to);
    if (startCoords && endCoords) {
      selectionRect = {
        top: Math.min(startCoords.top, endCoords.top),
        left: (startCoords.left + endCoords.left) / 2
      };
    }
  }

  return {
    headingLevel,
    isBold: checkAround('**', '**'),
    isItalic: !checkAround('**', '**') && checkAround('*', '*'),
    isUnderline: checkAround('<u>', '</u>'),
    isStrike: checkAround('~~', '~~'),
    isHighlight: checkAround('==', '=='),
    isInlineCode: checkAround('`', '`'),
    isBlockquote,
    isBulletList,
    isOrderedList,
    isTaskList,
    hasSelection,
    selectionRect
  };
}

export function wrapOrUnwrapInline(
  view: EditorView,
  openMark: string,
  closeMark = openMark,
  placeholder = '文本'
): boolean {
  if (view.state.readOnly) return false;
  const { state } = view;
  const { from, to } = state.selection.main;
  const oLen = openMark.length;
  const cLen = closeMark.length;

  const before = state.doc.sliceString(Math.max(0, from - oLen), from);
  const after = state.doc.sliceString(to, Math.min(state.doc.length, to + cLen));

  // Case 1: markers immediately outside selection
  if (before === openMark && after === closeMark) {
    view.dispatch({
      changes: [
        { from: from - oLen, to: from, insert: '' },
        { from: to, to: to + cLen, insert: '' }
      ],
      selection: { anchor: from - oLen, head: to - oLen }
    });
    view.focus();
    return true;
  }

  // Case 2: selection itself includes the markers
  const selected = state.doc.sliceString(from, to);
  if (selected.length >= oLen + cLen && selected.startsWith(openMark) && selected.endsWith(closeMark)) {
    const inner = selected.slice(oLen, selected.length - cLen);
    view.dispatch({
      changes: { from, to, insert: inner },
      selection: { anchor: from, head: from + inner.length }
    });
    view.focus();
    return true;
  }

  // Case 3: wrap selection (or insert placeholder when empty)
  const content = selected || placeholder;
  const replacement = `${openMark}${content}${closeMark}`;
  view.dispatch({
    changes: { from, to, insert: replacement },
    selection: { anchor: from + oLen, head: from + oLen + content.length }
  });
  view.focus();
  return true;
}

export function applyHeadingLevel(view: EditorView, level: 0 | 1 | 2 | 3 | 4 | 5 | 6): boolean {
  if (view.state.readOnly) return false;
  const { state } = view;
  const line = state.doc.lineAt(state.selection.main.head);
  const existing = line.text.match(/^(#{1,6})\s+/);

  if (level === 0) {
    if (existing) {
      view.dispatch({
        changes: { from: line.from, to: line.from + existing[0].length, insert: '' }
      });
    }
    view.focus();
    return true;
  }

  const prefix = `${'#'.repeat(level)} `;
  if (existing) {
    if (existing[1].length === level) {
      // Clicking the active heading level toggles back to normal paragraph
      view.dispatch({
        changes: { from: line.from, to: line.from + existing[0].length, insert: '' }
      });
    } else {
      view.dispatch({
        changes: { from: line.from, to: line.from + existing[0].length, insert: prefix }
      });
    }
  } else {
    const body = line.text;
    if (body.trim().length === 0) {
      const placeholder = `${prefix}标题`;
      view.dispatch({
        changes: { from: line.from, to: line.to, insert: placeholder },
        selection: { anchor: line.from + prefix.length, head: line.from + placeholder.length }
      });
    } else {
      view.dispatch({
        changes: { from: line.from, to: line.from, insert: prefix },
        selection: { anchor: state.selection.main.head + prefix.length }
      });
    }
  }
  view.focus();
  return true;
}

function getSelectedLineRange(state: EditorState): { startLine: number; endLine: number } {
  const { from, to } = state.selection.main;
  const startLine = state.doc.lineAt(from).number;
  let endLine = state.doc.lineAt(to).number;
  if (to > from && state.doc.lineAt(to).from === to && endLine > startLine) {
    endLine--;
  }
  return { startLine, endLine };
}

function toggleLinePrefix(
  view: EditorView,
  prefixRegex: RegExp,
  makePrefix: (index: number) => string,
  emptyPlaceholder: string
): boolean {
  if (view.state.readOnly) return false;
  const { state } = view;
  const { startLine, endLine } = getSelectedLineRange(state);

  const lines = [];
  let allHavePrefix = true;
  for (let l = startLine; l <= endLine; l++) {
    const lineObj = state.doc.line(l);
    lines.push(lineObj);
    if (!prefixRegex.test(lineObj.text)) {
      allHavePrefix = false;
    }
  }

  if (lines.length === 1 && lines[0].text.trim() === '' && !allHavePrefix) {
    const pfx = makePrefix(0);
    const full = `${pfx}${emptyPlaceholder}`;
    view.dispatch({
      changes: { from: lines[0].from, to: lines[0].to, insert: full },
      selection: { anchor: lines[0].from + pfx.length, head: lines[0].from + full.length }
    });
    view.focus();
    return true;
  }

  const changes = lines.map((lineObj, idx) => {
    if (allHavePrefix) {
      const m = lineObj.text.match(prefixRegex);
      return {
        from: lineObj.from,
        to: lineObj.from + (m ? m[0].length : 0),
        insert: ''
      };
    }
    // Strip conflicting list prefixes before applying new prefix
    const stripped = lineObj.text.replace(/^\s*(?:[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+\.\s+)/, '');
    return {
      from: lineObj.from,
      to: lineObj.to,
      insert: `${makePrefix(idx)}${stripped}`
    };
  });

  view.dispatch({ changes });
  view.focus();
  return true;
}

export function insertMarkdownTable(view: EditorView, rows = 3, cols = 3): boolean {
  if (view.state.readOnly) return false;
  const safeCols = Math.max(1, Math.min(12, cols));
  const safeRows = Math.max(1, Math.min(30, rows));

  const header = `| ${Array.from({ length: safeCols }, (_, i) => `列 ${i + 1}`).join(' | ')} |`;
  const divider = `| ${Array.from({ length: safeCols }, () => ':---').join(' | ')} |`;
  const bodyRows = Array.from({ length: safeRows }, () =>
    `| ${Array.from({ length: safeCols }, () => '内容').join(' | ')} |`
  );

  const line = view.state.doc.lineAt(view.state.selection.main.head);
  const leadingBreak = line.text.trim().length > 0 ? '\n\n' : '\n';
  const block = `${leadingBreak}${[header, divider, ...bodyRows].join('\n')}\n`;

  view.dispatch({
    changes: { from: line.to, to: line.to, insert: block },
    selection: { anchor: line.to + leadingBreak.length + 2 }
  });
  view.focus();
  return true;
}

export function clearSelectionOrLineFormat(view: EditorView): boolean {
  if (view.state.readOnly) return false;
  const { state } = view;
  const { from, to } = state.selection.main;
  const line = state.doc.lineAt(from);
  const rangeFrom = from === to ? line.from : from;
  const rangeTo = from === to ? line.to : to;
  const raw = state.doc.sliceString(rangeFrom, rangeTo);

  const cleaned = raw
    .replace(/^(#{1,6}\s+|>\s+|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+\.\s+)/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/<\/?u>/gi, '')
    .replace(/(\*\*|__|~~|==)(.*?)\1/g, '$2')
    .replace(/(\*|_|\^|~|`)(.*?)\1/g, '$2');

  view.dispatch({
    changes: { from: rangeFrom, to: rangeTo, insert: cleaned },
    selection: { anchor: rangeFrom, head: rangeFrom + cleaned.length }
  });
  view.focus();
  return true;
}

export function executeFormatCommand(view: EditorView, cmd: FormatCommandId): boolean {
  switch (cmd) {
    case 'undo':
      undo(view);
      view.focus();
      return true;
    case 'redo':
      redo(view);
      view.focus();
      return true;
    case 'cut': {
      const { from, to } = view.state.selection.main;
      if (to > from && !view.state.readOnly) {
        const text = view.state.doc.sliceString(from, to);
        void navigator.clipboard.writeText(text);
        view.dispatch({ changes: { from, to, insert: '' } });
      }
      view.focus();
      return true;
    }
    case 'copy': {
      const { from, to } = view.state.selection.main;
      const domSel = window.getSelection()?.toString();
      const text = to > from ? view.state.doc.sliceString(from, to) : domSel || '';
      if (text) void navigator.clipboard.writeText(text);
      return true;
    }
    case 'paste': {
      if (view.state.readOnly) return false;
      void navigator.clipboard.readText().then((clipText) => {
        if (clipText) {
          const { from, to } = view.state.selection.main;
          view.dispatch({
            changes: { from, to, insert: clipText },
            selection: { anchor: from + clipText.length }
          });
          view.focus();
        }
      });
      return true;
    }
    case 'selectAll':
      view.dispatch({ selection: { anchor: 0, head: view.state.doc.length } });
      view.focus();
      return true;
    case 'findReplace':
      openSearchPanel(view);
      return true;

    case 'paragraph':
      return applyHeadingLevel(view, 0);
    case 'heading1':
      return applyHeadingLevel(view, 1);
    case 'heading2':
      return applyHeadingLevel(view, 2);
    case 'heading3':
      return applyHeadingLevel(view, 3);
    case 'heading4':
      return applyHeadingLevel(view, 4);
    case 'heading5':
      return applyHeadingLevel(view, 5);
    case 'heading6':
      return applyHeadingLevel(view, 6);
    case 'headingIncrease': {
      const cur = inspectActiveFormat(view).headingLevel;
      const next = cur === 0 ? 2 : Math.max(1, cur - 1);
      return applyHeadingLevel(view, next as 1 | 2 | 3 | 4 | 5 | 6);
    }
    case 'headingDecrease': {
      const cur = inspectActiveFormat(view).headingLevel;
      if (cur === 6) return applyHeadingLevel(view, 0);
      const next = cur === 0 ? 1 : Math.min(6, cur + 1);
      return applyHeadingLevel(view, next as 1 | 2 | 3 | 4 | 5 | 6);
    }

    case 'bold':
      return wrapOrUnwrapInline(view, '**', '**', '加粗文字');
    case 'italic':
      return wrapOrUnwrapInline(view, '*', '*', '斜体文字');
    case 'underline':
      return wrapOrUnwrapInline(view, '<u>', '</u>', '下划线文字');
    case 'strike':
      return wrapOrUnwrapInline(view, '~~', '~~', '删除线文字');
    case 'highlight':
      return wrapOrUnwrapInline(view, '==', '==', '高亮文字');
    case 'inlineCode':
      return wrapOrUnwrapInline(view, '`', '`', 'code');
    case 'inlineMath':
      return wrapOrUnwrapInline(view, '$', '$', 'E=mc^2');
    case 'superscript':
      return wrapOrUnwrapInline(view, '^', '^', '2');
    case 'subscript':
      return wrapOrUnwrapInline(view, '~', '~', '2');
    case 'link': {
      if (view.state.readOnly) return false;
      const { from, to } = view.state.selection.main;
      const selected = view.state.doc.sliceString(from, to) || '链接文字';
      const insert = `[${selected}](https://)`;
      view.dispatch({
        changes: { from, to, insert },
        selection: { anchor: from + selected.length + 3, head: from + insert.length - 1 }
      });
      view.focus();
      return true;
    }
    case 'clearFormat':
      return clearSelectionOrLineFormat(view);

    case 'blockquote':
      return toggleLinePrefix(view, /^\s*>\s?/, () => '> ', '引用内容');
    case 'bulletList':
      return toggleLinePrefix(view, /^\s*[-*+]\s+(?!\[[ xX]\])/, () => '- ', '列表项');
    case 'orderedList':
      return toggleLinePrefix(view, /^\s*\d+\.\s+/, (i) => `${i + 1}. `, '列表项');
    case 'taskList':
      return toggleLinePrefix(view, /^\s*[-*+]\s+\[[ xX]\]\s+/, () => '- [ ] ', '待办事项');

    case 'codeBlock': {
      if (view.state.readOnly) return false;
      const { from, to } = view.state.selection.main;
      const selected = view.state.doc.sliceString(from, to) || '// 在此输入代码';
      const prefix = from > 0 && view.state.doc.sliceString(from - 1, from) !== '\n' ? '\n' : '';
      const block = `${prefix}\`\`\`typescript\n${selected}\n\`\`\`\n`;
      const codeStart = from + prefix.length + '```typescript\n'.length;
      view.dispatch({
        changes: { from, to, insert: block },
        selection: { anchor: codeStart, head: codeStart + selected.length }
      });
      view.focus();
      return true;
    }
    case 'mathBlock': {
      if (view.state.readOnly) return false;
      const { from, to } = view.state.selection.main;
      const selected = view.state.doc.sliceString(from, to) || '\\sum_{i=1}^{n} x_i';
      const prefix = from > 0 && view.state.doc.sliceString(from - 1, from) !== '\n' ? '\n' : '';
      const block = `${prefix}$$\n${selected}\n$$\n`;
      const mathStart = from + prefix.length + 3;
      view.dispatch({
        changes: { from, to, insert: block },
        selection: { anchor: mathStart, head: mathStart + selected.length }
      });
      view.focus();
      return true;
    }
    case 'horizontalRule': {
      if (view.state.readOnly) return false;
      const line = view.state.doc.lineAt(view.state.selection.main.head);
      const insert = `${line.text.trim() ? '\n\n' : '\n'}---\n\n`;
      view.dispatch({
        changes: { from: line.to, to: line.to, insert },
        selection: { anchor: line.to + insert.length }
      });
      view.focus();
      return true;
    }
    case 'toc': {
      if (view.state.readOnly) return false;
      const line = view.state.doc.lineAt(view.state.selection.main.head);
      const insert = `${line.text.trim() ? '\n\n' : ''}[TOC]\n\n`;
      view.dispatch({
        changes: { from: line.to, to: line.to, insert },
        selection: { anchor: line.to + insert.length }
      });
      view.focus();
      return true;
    }
    case 'calloutNote':
    case 'calloutTip':
    case 'calloutImportant':
    case 'calloutWarning':
    case 'calloutCaution': {
      if (view.state.readOnly) return false;
      const map: Record<string, { tag: string; label: string }> = {
        calloutNote: { tag: 'NOTE', label: '说明标题' },
        calloutTip: { tag: 'TIP', label: '技巧提示' },
        calloutImportant: { tag: 'IMPORTANT', label: '重要事项' },
        calloutWarning: { tag: 'WARNING', label: '注意警告' },
        calloutCaution: { tag: 'CAUTION', label: '高危警示' }
      };
      const info = map[cmd];
      const line = view.state.doc.lineAt(view.state.selection.main.head);
      const prefix = line.text.trim() ? '\n\n' : '';
      const body = `> [!${info.tag}] ${info.label}\n> 在此输入提示内容…\n`;
      const full = `${prefix}${body}`;
      const bodyCursor = line.to + prefix.length + `> [!${info.tag}] ${info.label}\n> `.length;
      view.dispatch({
        changes: { from: line.to, to: line.to, insert: full },
        selection: { anchor: bodyCursor, head: line.to + full.length - 1 }
      });
      view.focus();
      return true;
    }
  }
}
