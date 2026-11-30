import { syntaxTree } from '@codemirror/language';
import { EditorState, StateField, type Range } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView } from '@codemirror/view';
import { extractOutline, parseGitHubCallout } from '@shared/markdownUtils';
import { editorRuntimeConfigFacet } from './editorConfig';
import {
  CalloutWidget,
  CodeAndMermaidWidget,
  DisplayMathWidget,
  FootnoteRefWidget,
  FrontmatterWidget,
  HorizontalRuleWidget,
  ImageWidget,
  InlineMathWidget,
  TableWidget,
  TOCWidget,
  TaskCheckboxWidget
} from './widgets/BlockWidgets';

function isRangeActive(state: EditorState, from: number, to: number, readOnlyLock: boolean): boolean {
  if (readOnlyLock) return false;
  const startLine = state.doc.lineAt(from).number;
  const endLine = state.doc.lineAt(to).number;

  for (const range of state.selection.ranges) {
    const selStart = state.doc.lineAt(range.from).number;
    const selEnd = state.doc.lineAt(range.to).number;
    if (selStart <= endLine && selEnd >= startLine) {
      return true;
    }
  }
  return false;
}

function buildLivePreviewDecorations(state: EditorState): DecorationSet {
  const config = state.facet(editorRuntimeConfigFacet);
  const { readOnlyLock } = config;
  const decorations: Range<Decoration>[] = [];
  const doc = state.doc;
  let cachedOutline: ReturnType<typeof extractOutline> | null = null;

  syntaxTree(state).iterate({
    enter(node) {
      const { name, from, to } = node;

      // 1. YAML Frontmatter
      if (name === 'Frontmatter') {
        const blockFrom = doc.lineAt(from).from;
        const blockTo = doc.lineAt(to).to;
        if (!isRangeActive(state, blockFrom, blockTo, readOnlyLock)) {
          const rawYaml = doc.sliceString(blockFrom, blockTo);
          decorations.push(
            Decoration.replace({
              block: true,
              widget: new FrontmatterWidget(rawYaml, blockFrom + 4, readOnlyLock)
            }).range(blockFrom, blockTo)
          );
          return false;
        }
        return;
      }

      // 2. Display Math Block $$ ... $$
      if (name === 'DisplayMath') {
        const blockFrom = doc.lineAt(from).from;
        const blockTo = doc.lineAt(to).to;
        if (!isRangeActive(state, blockFrom, blockTo, readOnlyLock)) {
          const raw = doc.sliceString(blockFrom, blockTo).trim();
          const innerTex = raw.replace(/^\$\$/, '').replace(/\$\$$/, '');
          decorations.push(
            Decoration.replace({
              block: true,
              widget: new DisplayMathWidget(innerTex, blockFrom + 2, readOnlyLock)
            }).range(blockFrom, blockTo)
          );
          return false;
        }
        return;
      }

      // 3. [TOC] Block
      if (name === 'TOCBlock') {
        const blockFrom = doc.lineAt(from).from;
        const blockTo = doc.lineAt(to).to;
        if (!isRangeActive(state, blockFrom, blockTo, readOnlyLock)) {
          if (!cachedOutline) {
            cachedOutline = extractOutline(doc.toString());
          }
          decorations.push(
            Decoration.replace({
              block: true,
              widget: new TOCWidget(cachedOutline, config)
            }).range(blockFrom, blockTo)
          );
          return false;
        }
        return;
      }

      // 4. Fenced Code Block & Mermaid Diagram
      if (name === 'FencedCode') {
        const blockFrom = doc.lineAt(from).from;
        const blockTo = doc.lineAt(to).to;
        if (!isRangeActive(state, blockFrom, blockTo, readOnlyLock)) {
          const rawFence = doc.sliceString(blockFrom, blockTo);
          const lines = rawFence.split(/\r?\n/);
          const firstLine = lines[0] || '';
          const langMatch = firstLine.match(/^\s*(?:`{3,}|~{3,})\s*([^\s`~]*)/);
          const lang = langMatch ? langMatch[1] : '';
          const hasClosingFence =
            lines.length >= 2 && /^\s*(?:`{3,}|~{3,})\s*$/.test(lines[lines.length - 1]);
          const bodyLines = hasClosingFence ? lines.slice(1, -1) : lines.slice(1);
          decorations.push(
            Decoration.replace({
              block: true,
              widget: new CodeAndMermaidWidget(lang, bodyLines.join('\n'), blockFrom, config)
            }).range(blockFrom, blockTo)
          );
          return false;
        } else {
          // Style active code block lines cleanly while editing
          const startL = doc.lineAt(blockFrom).number;
          const endL = doc.lineAt(blockTo).number;
          for (let l = startL; l <= endL; l++) {
            const lineObj = doc.line(l);
            decorations.push(
              Decoration.line({ class: 'cm-mk-active-code-line' }).range(lineObj.from)
            );
          }
        }
        return;
      }

      // 5. GFM Table
      if (name === 'Table') {
        const blockFrom = doc.lineAt(from).from;
        const blockTo = doc.lineAt(to).to;
        if (!isRangeActive(state, blockFrom, blockTo, readOnlyLock)) {
          const rawTable = doc.sliceString(blockFrom, blockTo);
          decorations.push(
            Decoration.replace({
              block: true,
              widget: new TableWidget(rawTable, blockFrom, blockTo, config)
            }).range(blockFrom, blockTo)
          );
          return false;
        }
        return;
      }

      // 6. Blockquote & GitHub Callout (> [!NOTE] etc.)
      if (name === 'Blockquote') {
        const blockFrom = doc.lineAt(from).from;
        const blockTo = doc.lineAt(to).to;
        const rawQuote = doc.sliceString(blockFrom, blockTo);
        const callout = parseGitHubCallout(rawQuote);
        if (callout && !isRangeActive(state, blockFrom, blockTo, readOnlyLock)) {
          decorations.push(
            Decoration.replace({
              block: true,
              widget: new CalloutWidget(callout, blockFrom + 2, config)
            }).range(blockFrom, blockTo)
          );
          return false;
        }

        // Standard Blockquote styling per line
        const startL = doc.lineAt(blockFrom).number;
        const endL = doc.lineAt(blockTo).number;
        for (let l = startL; l <= endL; l++) {
          const lineObj = doc.line(l);
          decorations.push(
            Decoration.line({ class: 'cm-mk-blockquote-line' }).range(lineObj.from)
          );
        }
        return;
      }

      // 7. Horizontal Rule
      if (name === 'HorizontalRule') {
        const blockFrom = doc.lineAt(from).from;
        const blockTo = doc.lineAt(to).to;
        if (!isRangeActive(state, blockFrom, blockTo, readOnlyLock)) {
          decorations.push(
            Decoration.replace({
              block: true,
              widget: new HorizontalRuleWidget(blockFrom, readOnlyLock)
            }).range(blockFrom, blockTo)
          );
          return false;
        }
        return;
      }

      // 8. ATX Headings (H1 - H6) — ALWAYS apply line class so height NEVER jumps!
      if (/^ATXHeading[1-6]$/.test(name)) {
        const level = name.slice(-1);
        const headingLine = doc.lineAt(from);
        decorations.push(
          Decoration.line({ class: `cm-mk-h${level}` }).range(headingLine.from)
        );

        if (!isRangeActive(state, from, to, readOnlyLock)) {
          const text = doc.sliceString(from, to);
          const prefixMatch = text.match(/^(#{1,6}\s+)/);
          if (prefixMatch) {
            decorations.push(
              Decoration.replace({}).range(from, from + prefixMatch[1].length)
            );
          }
        } else {
          const text = doc.sliceString(from, to);
          const prefixMatch = text.match(/^(#{1,6}\s+)/);
          if (prefixMatch) {
            decorations.push(
              Decoration.mark({ class: 'cm-mk-syntax-muted' }).range(
                from,
                from + prefixMatch[1].length
              )
            );
          }
        }
        return;
      }

      // 9. QuoteMark (`>`) hiding on inactive standard blockquote lines
      if (name === 'QuoteMark') {
        const lineObj = doc.lineAt(from);
        if (!isRangeActive(state, lineObj.from, lineObj.to, readOnlyLock)) {
          const endHide = doc.sliceString(to, to + 1) === ' ' ? to + 1 : to;
          decorations.push(Decoration.replace({}).range(from, endHide));
        } else {
          decorations.push(Decoration.mark({ class: 'cm-mk-syntax-muted' }).range(from, to));
        }
        return;
      }

      // 10. TaskMarker (`[ ]` / `[x]`) & Bullet List Mark
      if (name === 'TaskMarker') {
        const lineObj = doc.lineAt(from);
        if (!isRangeActive(state, lineObj.from, lineObj.to, readOnlyLock)) {
          const markerText = doc.sliceString(from, to);
          const checked = /x/i.test(markerText);
          // Also hide preceding bullet mark `- ` on the same line if adjacent
          const linePrefix = doc.sliceString(lineObj.from, from);
          const bulletMatch = linePrefix.match(/^(\s*)([-*+]\s+)$/);
          const replaceStart = bulletMatch ? lineObj.from + bulletMatch[1].length : from;
          decorations.push(
            Decoration.replace({
              widget: new TaskCheckboxWidget(checked, from, to, readOnlyLock)
            }).range(replaceStart, to)
          );
          if (checked) {
            decorations.push(
              Decoration.mark({ class: 'cm-mk-task-done' }).range(
                Math.min(to + 1, lineObj.to),
                lineObj.to
              )
            );
          }
          return false;
        }
        return;
      }

      // 11. Standalone Block / Inline Image `![alt](src)`
      if (name === 'Image') {
        const lineObj = doc.lineAt(from);
        if (!isRangeActive(state, lineObj.from, lineObj.to, readOnlyLock)) {
          const rawImg = doc.sliceString(from, to);
          const imgMatch = rawImg.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
          if (imgMatch) {
            const alt = imgMatch[1];
            const src = imgMatch[2];
            const isWholeLine = lineObj.text.trim() === rawImg.trim();
            decorations.push(
              Decoration.replace({
                block: isWholeLine,
                widget: new ImageWidget(alt, src, from + 2, config)
              }).range(isWholeLine ? lineObj.from : from, isWholeLine ? lineObj.to : to)
            );
            return false;
          }
        }
        return;
      }

      // 12. Inline Math `$...$`
      if (name === 'InlineMath') {
        if (!isRangeActive(state, from, to, readOnlyLock)) {
          const raw = doc.sliceString(from + 1, to - 1);
          decorations.push(
            Decoration.replace({
              widget: new InlineMathWidget(raw, from + 1, readOnlyLock)
            }).range(from, to)
          );
          return false;
        } else {
          decorations.push(Decoration.mark({ class: 'cm-mk-inline-math-src' }).range(from, to));
        }
        return;
      }

      // 13. Bold (`StrongEmphasis`), Italic (`Emphasis`), Strikethrough, Highlight, InlineCode, Subscript, Superscript
      if (name === 'StrongEmphasis') {
        decorations.push(Decoration.mark({ class: 'cm-mk-strong' }).range(from, to));
        if (!isRangeActive(state, from, to, readOnlyLock) && to - from > 4) {
          decorations.push(Decoration.replace({}).range(from, from + 2));
          decorations.push(Decoration.replace({}).range(to - 2, to));
        }
        return;
      }

      if (name === 'Emphasis') {
        decorations.push(Decoration.mark({ class: 'cm-mk-em' }).range(from, to));
        if (!isRangeActive(state, from, to, readOnlyLock) && to - from > 2) {
          decorations.push(Decoration.replace({}).range(from, from + 1));
          decorations.push(Decoration.replace({}).range(to - 1, to));
        }
        return;
      }

      if (name === 'Strikethrough') {
        decorations.push(Decoration.mark({ class: 'cm-mk-strike' }).range(from, to));
        if (!isRangeActive(state, from, to, readOnlyLock) && to - from > 4) {
          decorations.push(Decoration.replace({}).range(from, from + 2));
          decorations.push(Decoration.replace({}).range(to - 2, to));
        }
        return;
      }

      if (name === 'Highlight') {
        decorations.push(Decoration.mark({ class: 'cm-mk-highlight' }).range(from, to));
        if (!isRangeActive(state, from, to, readOnlyLock) && to - from > 4) {
          decorations.push(Decoration.replace({}).range(from, from + 2));
          decorations.push(Decoration.replace({}).range(to - 2, to));
        }
        return;
      }

      if (name === 'UnderlineSpan') {
        decorations.push(Decoration.mark({ class: 'cm-mk-underline' }).range(from, to));
        if (!isRangeActive(state, from, to, readOnlyLock) && to - from > 7) {
          decorations.push(Decoration.replace({}).range(from, from + 3));
          decorations.push(Decoration.replace({}).range(to - 4, to));
        }
        return false;
      }

      if (name === 'InlineCode') {
        decorations.push(Decoration.mark({ class: 'cm-mk-inline-code' }).range(from, to));
        if (!isRangeActive(state, from, to, readOnlyLock) && to - from > 2) {
          const raw = doc.sliceString(from, to);
          const tickMatch = raw.match(/^(`+)/);
          const tickLen = tickMatch ? tickMatch[1].length : 1;
          if (to - from > tickLen * 2) {
            decorations.push(Decoration.replace({}).range(from, from + tickLen));
            decorations.push(Decoration.replace({}).range(to - tickLen, to));
          }
        }
        return;
      }

      if (name === 'Superscript') {
        decorations.push(Decoration.mark({ class: 'cm-mk-sup' }).range(from, to));
        if (!isRangeActive(state, from, to, readOnlyLock) && to - from > 2) {
          decorations.push(Decoration.replace({}).range(from, from + 1));
          decorations.push(Decoration.replace({}).range(to - 1, to));
        }
        return;
      }

      if (name === 'Subscript') {
        decorations.push(Decoration.mark({ class: 'cm-mk-sub' }).range(from, to));
        if (!isRangeActive(state, from, to, readOnlyLock) && to - from > 2) {
          decorations.push(Decoration.replace({}).range(from, from + 1));
          decorations.push(Decoration.replace({}).range(to - 1, to));
        }
        return;
      }

      // 14. Footnote Reference `[^id]`
      if (name === 'FootnoteRef') {
        if (!isRangeActive(state, from, to, readOnlyLock)) {
          const fnId = doc.sliceString(from + 2, to - 1);
          decorations.push(
            Decoration.replace({
              widget: new FootnoteRefWidget(fnId, from + 2, readOnlyLock)
            }).range(from, to)
          );
          return false;
        }
        return;
      }

      // 15. Links `[text](url)`
      if (name === 'Link') {
        const rawLink = doc.sliceString(from, to);
        const linkMatch = rawLink.match(/^\[([^\]]*)\]\(([^)]*)\)$/);
        if (linkMatch) {
          const textLen = linkMatch[1].length;
          const href = linkMatch[2].trim().split(/\s+/)[0] || '';
          const textStart = from + 1;
          const textEnd = textStart + textLen;

          if (!isRangeActive(state, from, to, readOnlyLock)) {
            decorations.push(Decoration.replace({}).range(from, textStart));
            if (textEnd > textStart) {
              decorations.push(
                Decoration.mark({
                  class: 'cm-mk-link',
                  attributes: { 'data-href': href, title: readOnlyLock ? href : `Ctrl + 点击打开: ${href}` }
                }).range(textStart, textEnd)
              );
            }
            decorations.push(Decoration.replace({}).range(textEnd, to));
            return false;
          } else {
            decorations.push(
              Decoration.mark({
                class: 'cm-mk-link',
                attributes: { 'data-href': href }
              }).range(textStart, Math.max(textStart, textEnd))
            );
          }
        }
        return;
      }
    }
  });

  return Decoration.set(decorations, true);
}

export const livePreviewField = StateField.define<DecorationSet>({
  create(state) {
    return buildLivePreviewDecorations(state);
  },
  update(prev, tr) {
    if (
      tr.docChanged ||
      tr.selection ||
      tr.reconfigured ||
      syntaxTree(tr.startState) !== syntaxTree(tr.state)
    ) {
      return buildLivePreviewDecorations(tr.state);
    }
    return prev;
  },
  provide: (field) => EditorView.decorations.from(field)
});
