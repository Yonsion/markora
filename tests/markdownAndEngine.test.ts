import { describe, expect, it } from 'vitest';
import { EditorState } from '@codemirror/state';
import { syntaxTree } from '@codemirror/language';
import {
  computeDocumentStats,
  extractOutline,
  parseGitHubCallout,
  resolveImageAssetPaths,
  resolveRenderableImageSrc
} from '@shared/markdownUtils';
import { createMarkdownLanguageSupport } from '@renderer/editor/markdownExtensions';
import { editorRuntimeConfigFacet, defaultRuntimeConfig } from '@renderer/editor/editorConfig';
import { livePreviewField } from '@renderer/editor/livePreviewField';
import { WELCOME_SHOWCASE_MD } from '@renderer/welcomeShowcase';
import { buildStandaloneHtml } from '../src/main/exporter';

describe('Markdown Utilities & Asset Path Resolution', () => {
  it('extracts ATX headings accurately while ignoring YAML frontmatter and code fences', () => {
    const md = [
      '---',
      'title: Demo',
      '# Not a heading inside frontmatter',
      '---',
      '',
      '# 第一章 **导论**',
      '正文内容',
      '```python',
      '# Python comment inside code fence',
      '```',
      '## 1.1 `核心` [概念](https://example.com)',
      '### 1.1.1 ==细节== ###'
    ].join('\n');

    const outline = extractOutline(md);
    expect(outline).toHaveLength(3);
    expect(outline[0]).toMatchObject({ level: 1, text: '第一章 导论', line: 6 });
    expect(outline[1]).toMatchObject({ level: 2, text: '1.1 核心 概念', line: 11 });
    expect(outline[2]).toMatchObject({ level: 3, text: '1.1.1 细节', line: 12 });
    expect(md.slice(outline[0].from, outline[0].from + 2)).toBe('# ');
  });

  it('computes mixed CJK and English word counts and reading time', () => {
    const md = `---\ntitle: Meta\n---\n你好世界 Hello World 2026!`;
    const stats = computeDocumentStats(md);
    // 4 CJK chars ("你好世界") + 3 Latin/number tokens ("Hello", "World", "2026") = 7 words
    expect(stats.words).toBe(7);
    expect(stats.readingMinutes).toBe(1);
    expect(stats.lines).toBe(4);
  });

  it('parses GitHub-style Callouts / Alerts and ignores plain blockquotes', () => {
    const rawNote = `> [!IMPORTANT] 关键说明\n> 第一行提示\n> 第二行提示`;
    const parsed = parseGitHubCallout(rawNote);
    expect(parsed).not.toBeNull();
    expect(parsed?.type).toBe('IMPORTANT');
    expect(parsed?.title).toBe('关键说明');
    expect(parsed?.bodyLines).toEqual(['第一行提示', '第二行提示']);

    expect(parseGitHubCallout('> 普通引用段落')).toBeNull();
  });

  it('generates Typora-style ./<doc>.assets/ paths and local-asset:// URLs', () => {
    const asset = resolveImageAssetPaths({
      markdownFilePath: 'D:\\Notes\\深度学习笔记.md',
      workspaceRoot: 'D:\\Notes',
      rule: 'doc-assets',
      fileName: 'image-01.png'
    });
    expect(asset).not.toBeNull();
    expect(asset?.targetDirName).toBe('深度学习笔记.assets');
    expect(decodeURIComponent(asset!.markdownRelPath)).toBe('./深度学习笔记.assets/image-01.png');

    const renderUrl = resolveRenderableImageSrc(
      './深度学习笔记.assets/image-01.png',
      'D:\\Notes\\深度学习笔记.md'
    );
    expect(renderUrl.startsWith('local-asset://local/')).toBe(true);
    expect(decodeURIComponent(renderUrl.replace('local-asset://local/', ''))).toBe(
      'D:/Notes/深度学习笔记.assets/image-01.png'
    );

    expect(resolveRenderableImageSrc('https://example.com/a.png', 'D:\\Notes\\a.md')).toBe(
      'https://example.com/a.png'
    );
  });
});

describe('CodeMirror 6 Extended Markdown Parser & Live Preview StateField', () => {
  it('parses custom academic AST nodes (Frontmatter, Math, Highlight, Footnote, TOC)', () => {
    const state = EditorState.create({
      doc: WELCOME_SHOWCASE_MD,
      extensions: [createMarkdownLanguageSupport()]
    });

    const foundNodeNames = new Set<string>();
    syntaxTree(state).iterate({
      enter(node) {
        foundNodeNames.add(node.name);
      }
    });

    expect(foundNodeNames.has('Frontmatter')).toBe(true);
    expect(foundNodeNames.has('TOCBlock')).toBe(true);
    expect(foundNodeNames.has('DisplayMath')).toBe(true);
    expect(foundNodeNames.has('InlineMath')).toBe(true);
    expect(foundNodeNames.has('Highlight')).toBe(true);
    expect(foundNodeNames.has('FootnoteRef')).toBe(true);
    expect(foundNodeNames.has('Table')).toBe(true);
    expect(foundNodeNames.has('TaskMarker')).toBe(true);
  });

  it('builds DecorationSet cleanly across every cursor line and in Reading Lock mode without RangeSet errors', () => {
    let state = EditorState.create({
      doc: WELCOME_SHOWCASE_MD,
      extensions: [
        createMarkdownLanguageSupport(),
        editorRuntimeConfigFacet.of({ ...defaultRuntimeConfig, readOnlyLock: false }),
        livePreviewField
      ]
    });

    // Sweep cursor across every single line of the showcase document
    for (let lineNum = 1; lineNum <= state.doc.lines; lineNum++) {
      const pos = state.doc.line(lineNum).from;
      state = state.update({ selection: { anchor: pos } }).state;
      const decoSet = state.field(livePreviewField);
      expect(decoSet).toBeDefined();
    }

    // Verify Read-Only Lock mode produces complete rendered decorations even when cursor is at line 1
    const lockedState = EditorState.create({
      doc: WELCOME_SHOWCASE_MD,
      selection: { anchor: 0 },
      extensions: [
        createMarkdownLanguageSupport(),
        editorRuntimeConfigFacet.of({ ...defaultRuntimeConfig, readOnlyLock: true }),
        livePreviewField
      ]
    });
    expect(lockedState.field(livePreviewField).size).toBeGreaterThan(10);
  });

  it('builds standalone self-contained HTML with KaTeX, Callouts, TOC, Highlight, and Footnotes', () => {
    const html = buildStandaloneHtml({
      title: '测试导出',
      markdown: WELCOME_SHOWCASE_MD,
      markdownFilePath: null,
      themeCss: ':root { --bg-primary: #fff; }',
      themeName: 'github',
      renderedMermaidMap: {}
    });

    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('export-frontmatter');
    expect(html).toContain('mk-toc');
    expect(html).toContain('mk-callout-tip');
    expect(html).toContain('katex');
    expect(html).toContain('<mark>荧光笔高亮重点</mark>');
    expect(html).toContain('mk-footnotes');
  });

  it('parses and decorates Typora-style <u>underline</u> spans cleanly in Live Preview', () => {
    const doc = '普通文字与 <u>下划线重点</u> 示例\n\n第二行光标所在处';
    const state = EditorState.create({
      doc,
      selection: { anchor: doc.length },
      extensions: [
        createMarkdownLanguageSupport(),
        editorRuntimeConfigFacet.of({ ...defaultRuntimeConfig, readOnlyLock: false }),
        livePreviewField
      ]
    });

    const nodes: string[] = [];
    syntaxTree(state).iterate({
      enter(n) {
        nodes.push(n.name);
      }
    });
    expect(nodes).toContain('UnderlineSpan');
    expect(state.field(livePreviewField).size).toBeGreaterThan(0);
  });
});
