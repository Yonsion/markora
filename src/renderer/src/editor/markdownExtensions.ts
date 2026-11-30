import { markdown, markdownLanguage } from '@codemirror/lang-markdown';
import { languages } from '@codemirror/language-data';
import { GFM, Subscript, Superscript, type MarkdownConfig } from '@lezer/markdown';
import { Tag } from '@lezer/highlight';

export const CustomTags = {
  Frontmatter: Tag.define(),
  DisplayMath: Tag.define(),
  InlineMath: Tag.define(),
  Highlight: Tag.define(),
  FootnoteRef: Tag.define(),
  TOC: Tag.define()
};

/**
 * Custom Lezer Markdown grammar extensions for:
 * - YAML Frontmatter (`--- ... ---` at start of file)
 * - Display Math (`$$ ... $$`)
 * - Inline Math (`$ ... $`)
 * - Highlight (`==text==`)
 * - Footnote References (`[^id]`)
 * - `[TOC]` block marker
 */
export const AcademicMarkdownExtension: MarkdownConfig = {
  defineNodes: [
    { name: 'Frontmatter', block: true },
    { name: 'DisplayMath', block: true },
    { name: 'TOCBlock', block: true },
    { name: 'InlineMath' },
    { name: 'Highlight' },
    { name: 'HighlightMark' },
    { name: 'UnderlineSpan' },
    { name: 'FootnoteRef' }
  ],
  parseBlock: [
    {
      name: 'Frontmatter',
      before: 'HorizontalRule',
      parse(cx, line) {
        if (cx.lineStart !== 0 || !/^---\s*$/.test(line.text)) {
          return false;
        }
        const start = cx.lineStart;
        while (cx.nextLine()) {
          if (/^(---|\.\.\.)\s*$/.test(line.text)) {
            const end = cx.lineStart + line.text.length;
            cx.nextLine();
            cx.addElement(cx.elt('Frontmatter', start, end));
            return true;
          }
        }
        return false;
      }
    },
    {
      name: 'DisplayMath',
      parse(cx, line) {
        const trimmed = line.text.trim();
        if (!trimmed.startsWith('$$')) return false;

        const start = cx.lineStart;
        // Single-line $$ ... $$
        if (trimmed.length > 4 && trimmed.endsWith('$$')) {
          const end = cx.lineStart + line.text.length;
          cx.nextLine();
          cx.addElement(cx.elt('DisplayMath', start, end));
          return true;
        }

        // Multi-line $$ ... $$
        if (/^\s*\$\$\s*$/.test(line.text)) {
          while (cx.nextLine()) {
            if (/^\s*\$\$\s*$/.test(line.text)) {
              const end = cx.lineStart + line.text.length;
              cx.nextLine();
              cx.addElement(cx.elt('DisplayMath', start, end));
              return true;
            }
          }
        }
        return false;
      }
    },
    {
      name: 'TOCBlock',
      parse(cx, line) {
        if (/^\s*\[TOC\]\s*$/i.test(line.text)) {
          const start = cx.lineStart;
          const end = start + line.text.length;
          cx.nextLine();
          cx.addElement(cx.elt('TOCBlock', start, end));
          return true;
        }
        return false;
      }
    }
  ],
  parseInline: [
    {
      name: 'InlineMath',
      before: 'Escape',
      parse(cx, next, pos) {
        // 36 is '$'
        if (next !== 36 || cx.char(pos + 1) === 36) return -1;
        // Disallow space right after opening $ to avoid matching currency prices like "$10 and $20"
        const afterOpen = cx.char(pos + 1);
        if (afterOpen === 32 || afterOpen === 9 || afterOpen === 10 || afterOpen === -1) return -1;

        let end = pos + 1;
        while (end < cx.end) {
          const ch = cx.char(end);
          if (ch === 92 /* '\\' */) {
            end += 2;
            continue;
          }
          if (ch === 10 /* '\n' */) return -1;
          if (ch === 36 /* '$' */ && cx.char(end - 1) !== 32) {
            if (cx.char(end + 1) === 36) return -1;
            return cx.addElement(cx.elt('InlineMath', pos, end + 1));
          }
          end++;
        }
        return -1;
      }
    },
    {
      name: 'Highlight',
      parse(cx, next, pos) {
        // 61 is '='
        if (next !== 61 || cx.char(pos + 1) !== 61 || cx.char(pos + 2) === 61) return -1;
        let end = pos + 2;
        while (end < cx.end - 1) {
          if (cx.char(end) === 10) return -1;
          if (cx.char(end) === 61 && cx.char(end + 1) === 61 && end > pos + 2) {
            return cx.addElement(
              cx.elt('Highlight', pos, end + 2, [
                cx.elt('HighlightMark', pos, pos + 2),
                cx.elt('HighlightMark', end, end + 2)
              ])
            );
          }
          end++;
        }
        return -1;
      }
    },
    {
      name: 'UnderlineSpan',
      before: 'HTMLTag',
      parse(cx, next, pos) {
        // Match `<u>...</u>` inline
        if (next !== 60 /* '<' */) return -1;
        if (
          (cx.char(pos + 1) !== 117 && cx.char(pos + 1) !== 85) ||
          cx.char(pos + 2) !== 62 /* '>' */
        ) {
          return -1;
        }
        let end = pos + 3;
        while (end < cx.end - 3) {
          if (cx.char(end) === 10) return -1;
          if (
            cx.char(end) === 60 &&
            cx.char(end + 1) === 47 /* '/' */ &&
            (cx.char(end + 2) === 117 || cx.char(end + 2) === 85) &&
            cx.char(end + 3) === 62
          ) {
            if (end > pos + 3) {
              return cx.addElement(cx.elt('UnderlineSpan', pos, end + 4));
            }
            return -1;
          }
          end++;
        }
        return -1;
      }
    },
    {
      name: 'FootnoteRef',
      before: 'Link',
      parse(cx, next, pos) {
        // '[' = 91, '^' = 94
        if (next !== 91 || cx.char(pos + 1) !== 94) return -1;
        let end = pos + 2;
        while (end < cx.end) {
          const ch = cx.char(end);
          if (ch === 93 /* ']' */ && end > pos + 2) {
            // Do not consume `[^id]:` definition header if followed by ':' at line start
            if (cx.char(end + 1) === 58 /* ':' */) return -1;
            return cx.addElement(cx.elt('FootnoteRef', pos, end + 1));
          }
          if (ch === 32 || ch === 10 || ch === 91) return -1;
          end++;
        }
        return -1;
      }
    }
  ]
};

export function createMarkdownLanguageSupport() {
  return markdown({
    base: markdownLanguage,
    codeLanguages: languages,
    extensions: [GFM, Subscript, Superscript, AcademicMarkdownExtension]
  });
}
