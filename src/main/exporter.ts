import { app, BrowserWindow, dialog } from 'electron';
import fs from 'fs';
import path from 'path';
import MarkdownIt from 'markdown-it';
import hljs from 'highlight.js';
import katex from 'katex';
import type { ExportHtmlPayload } from '@shared/types';
import { extractOutline, parseGitHubCallout } from '@shared/markdownUtils';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.gif':
      return 'image/gif';
    case '.webp':
      return 'image/webp';
    case '.svg':
      return 'image/svg+xml';
    case '.bmp':
      return 'image/bmp';
    default:
      return 'application/octet-stream';
  }
}

function inlineLocalImageAsDataUri(src: string, markdownFilePath: string | null): string {
  const trimmed = src.trim();
  if (/^(https?:|data:)/i.test(trimmed)) return trimmed;

  let candidate = '';
  if (/^[A-Za-z]:[\\/]/.test(trimmed) || trimmed.startsWith('/')) {
    candidate = path.resolve(trimmed);
  } else if (markdownFilePath) {
    const decoded = (() => {
      try {
        return decodeURIComponent(trimmed);
      } catch {
        return trimmed;
      }
    })();
    candidate = path.resolve(path.dirname(markdownFilePath), decoded);
  }

  if (candidate && fs.existsSync(candidate)) {
    try {
      const stat = fs.statSync(candidate);
      if (stat.isFile() && stat.size < 25 * 1024 * 1024) {
        const bytes = fs.readFileSync(candidate);
        const mime = getMimeType(candidate);
        return `data:${mime};base64,${bytes.toString('base64')}`;
      }
    } catch {
      // Fallback to original src
    }
  }
  return trimmed;
}

function readBundledCssSafe(moduleRelativePath: string): string {
  try {
    const resolved = require.resolve(moduleRelativePath);
    return fs.readFileSync(resolved, 'utf-8');
  } catch {
    return '';
  }
}

export function buildStandaloneHtml(payload: ExportHtmlPayload): string {
  const { title, markdown, markdownFilePath, themeCss, themeName, renderedMermaidMap = {} } = payload;

  // Extract & render YAML frontmatter if present
  let bodyMd = markdown;
  let frontmatterHtml = '';
  const fmMatch = bodyMd.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (fmMatch) {
    bodyMd = bodyMd.slice(fmMatch[0].length);
    const metaRows = fmMatch[1]
      .split(/\r?\n/)
      .filter((l) => l.includes(':'))
      .map((l) => {
        const idx = l.indexOf(':');
        const key = escapeHtml(l.slice(0, idx).trim());
        const val = escapeHtml(l.slice(idx + 1).trim());
        return `<span class="fm-pill"><strong>${key}:</strong> ${val}</span>`;
      })
      .join('');
    if (metaRows) {
      frontmatterHtml = `<div class="export-frontmatter">${metaRows}</div>`;
    }
  }

  const outline = extractOutline(markdown);

  // Pre-collect footnote definitions `[^id]: text`
  const footnotes = new Map<string, string>();
  bodyMd = bodyMd.replace(/^\[\^([^\]]+)\]:\s*(.+)$/gm, (_m, id: string, defText: string) => {
    footnotes.set(id, defText.trim());
    return '';
  });

  // Pre-process GitHub Callouts (`> [!NOTE] ...`)
  const blocks = bodyMd.split(/\n{2,}/);
  const processedBlocks = blocks.map((block) => {
    const callout = parseGitHubCallout(block.trim());
    if (callout) {
      const innerMd = callout.bodyLines.join('\n');
      return `<div class="mk-callout mk-callout-${callout.type.toLowerCase()}"><div class="mk-callout-title">${escapeHtml(callout.title)}</div><div class="mk-callout-body">\n\n${innerMd}\n\n</div></div>`;
    }
    if (/^\[TOC\]\s*$/i.test(block.trim())) {
      const tocItems = outline
        .map(
          (item) =>
            `<li style="margin-left:${(item.level - 1) * 18}px"><a href="#h-line-${item.line}">${escapeHtml(item.text)}</a></li>`
        )
        .join('');
      return `<nav class="mk-toc"><div class="mk-toc-header">目录</div><ul>${tocItems}</ul></nav>`;
    }
    return block;
  });
  bodyMd = processedBlocks.join('\n\n');

  // Protect block math $$...$$ before markdown-it
  const mathBlocks: string[] = [];
  bodyMd = bodyMd.replace(/\$\$([\s\S]*?)\$\$/g, (_m, tex: string) => {
    const html = katex.renderToString(tex.trim(), { displayMode: true, throwOnError: false });
    const idx = mathBlocks.push(`<div class="mk-math-block">${html}</div>`) - 1;
    return `\n\n@@MATH_BLOCK_${idx}@@\n\n`;
  });

  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    highlight(str, lang) {
      if (lang === 'mermaid') {
        const key = str.trim();
        if (renderedMermaidMap[key]) {
          return `<div class="mk-mermaid-export">${renderedMermaidMap[key]}</div>`;
        }
      }
      if (lang && hljs.getLanguage(lang)) {
        try {
          return `<pre class="hljs"><code class="language-${escapeHtml(lang)}">${hljs.highlight(str, { language: lang, ignoreIllegals: true }).value}</code></pre>`;
        } catch {
          // ignore
        }
      }
      return `<pre class="hljs"><code>${escapeHtml(str)}</code></pre>`;
    }
  });

  // Override fence rule so pre-rendered mermaid doesn't get double-wrapped in <pre><code>
  const defaultFence = md.renderer.rules.fence!;
  md.renderer.rules.fence = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    if (token.info.trim() === 'mermaid') {
      const key = token.content.trim();
      if (renderedMermaidMap[key]) {
        return `<div class="mk-mermaid-export">${renderedMermaidMap[key]}</div>`;
      }
    }
    return defaultFence(tokens, idx, options, env, self);
  };

  let renderedHtml = md.render(bodyMd);

  // Restore math blocks
  renderedHtml = renderedHtml.replace(/<p>@@MATH_BLOCK_(\d+)@@<\/p>|@@MATH_BLOCK_(\d+)@@/g, (_m, g1, g2) => {
    const idx = Number(g1 ?? g2);
    return mathBlocks[idx] || '';
  });

  // Inline math $...$ (outside code tags)
  renderedHtml = renderedHtml.replace(/(<code[\s\S]*?<\/code>)|\$([^\n$]+?)\$/g, (match, codeBlock, inlineTex) => {
    if (codeBlock) return codeBlock;
    return katex.renderToString(inlineTex, { displayMode: false, throwOnError: false });
  });

  // Task list checkboxes
  renderedHtml = renderedHtml
    .replace(/<li>\s*\[ \]\s+/g, '<li class="mk-task-item"><input type="checkbox" disabled /> ')
    .replace(/<li>\s*\[[xX]\]\s+/g, '<li class="mk-task-item"><input type="checkbox" checked disabled /> ');

  // ==Highlight==, ~sub~, ^sup^, and [^fn] outside <code>
  renderedHtml = renderedHtml.replace(
    /(<pre[\s\S]*?<\/pre>|<code[\s\S]*?<\/code>)|(==([^\n=]+)==)|(\[\^([^\]]+)\])|(~([^\s~]+)~)|(\^([^\s^]+)\^)/g,
    (match, codeSeg, _hlFull, hlText, _fnFull, fnId, _subFull, subText, _supFull, supText) => {
      if (codeSeg) return codeSeg;
      if (hlText !== undefined) return `<mark>${hlText}</mark>`;
      if (fnId !== undefined) {
        return `<sup class="mk-fn-ref"><a id="fnref-${escapeHtml(fnId)}" href="#fn-${escapeHtml(fnId)}">[${escapeHtml(fnId)}]</a></sup>`;
      }
      if (subText !== undefined) return `<sub>${subText}</sub>`;
      if (supText !== undefined) return `<sup>${supText}</sup>`;
      return match;
    }
  );

  // Attach heading anchor IDs matching outline order
  let headingCursor = 0;
  renderedHtml = renderedHtml.replace(/<h([1-6])>/g, (full, lvl) => {
    const item = outline[headingCursor];
    if (item && String(item.level) === lvl) {
      headingCursor++;
      return `<h${lvl} id="h-line-${item.line}">`;
    }
    return full;
  });

  // Inline local images as Base64 data URIs
  renderedHtml = renderedHtml.replace(/<img([^>]*?)\ssrc="([^"]+)"([^>]*)>/g, (_m, before, src, after) => {
    const dataSrc = inlineLocalImageAsDataUri(src, markdownFilePath);
    return `<img${before} src="${dataSrc}"${after}>`;
  });

  // Append footnotes section if any
  let footnotesHtml = '';
  if (footnotes.size > 0) {
    const items = Array.from(footnotes.entries())
      .map(
        ([id, text]) =>
          `<li id="fn-${escapeHtml(id)}">${md.renderInline(text)} <a href="#fnref-${escapeHtml(id)}" class="mk-fn-back">↩</a></li>`
      )
      .join('');
    footnotesHtml = `<hr class="mk-fn-sep" /><section class="mk-footnotes"><ol>${items}</ol></section>`;
  }

  const katexCss = readBundledCssSafe('katex/dist/katex.min.css').replace(/url\(fonts\/[^)]+\)\s*format\([^)]+\),?/g, '');
  const hljsCss = readBundledCssSafe(
    themeName === 'night' ? 'highlight.js/styles/github-dark.css' : 'highlight.js/styles/github.css'
  );

  return `<!DOCTYPE html>
<html lang="zh-CN" data-theme="${escapeHtml(themeName)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    ${katexCss}
    ${hljsCss}
    ${themeCss}
    body {
      margin: 0;
      padding: 48px 24px 80px;
      background: var(--bg-primary, #ffffff);
      color: var(--text-primary, #1f2328);
      font-family: var(--font-body, -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif);
      line-height: var(--line-height-body, 1.75);
      font-size: 16px;
    }
    .export-container {
      max-width: 820px;
      margin: 0 auto;
    }
    .export-frontmatter {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      padding: 10px 14px;
      margin-bottom: 24px;
      border-radius: 8px;
      background: var(--code-bg, #f6f8fa);
      font-size: 13px;
      color: var(--text-muted, #656d76);
    }
    .export-container img {
      max-width: 100%;
      border-radius: 6px;
      display: block;
      margin: 16px auto;
    }
    .export-container table {
      width: 100%;
      border-collapse: collapse;
      margin: 18px 0;
    }
    .export-container th, .export-container td {
      border: 1px solid var(--border-color, #d0d7de);
      padding: 8px 13px;
    }
    .export-container tr:nth-child(2n) {
      background: var(--table-stripe, rgba(175, 184, 193, 0.12));
    }
    .export-container blockquote {
      margin: 16px 0;
      padding: 4px 16px;
      border-left: 4px solid var(--blockquote-border, #d0d7de);
      color: var(--text-muted, #656d76);
    }
    .export-container pre {
      padding: 14px 16px;
      border-radius: 8px;
      background: var(--code-bg, #f6f8fa);
      overflow-x: auto;
    }
    .export-container mark {
      background: rgba(255, 212, 0, 0.42);
      color: inherit;
      padding: 1px 4px;
      border-radius: 3px;
    }
    .mk-task-item {
      list-style: none;
      margin-left: -20px;
    }
    .mk-callout {
      margin: 16px 0;
      padding: 12px 16px;
      border-left: 4px solid #0969da;
      border-radius: 6px;
      background: rgba(9, 105, 218, 0.07);
    }
    .mk-callout-tip { border-left-color: #1a7f37; background: rgba(26, 127, 55, 0.07); }
    .mk-callout-important { border-left-color: #8250df; background: rgba(130, 80, 223, 0.07); }
    .mk-callout-warning { border-left-color: #9a6700; background: rgba(154, 103, 0, 0.08); }
    .mk-callout-caution { border-left-color: #cf222e; background: rgba(207, 34, 46, 0.08); }
    .mk-callout-title { font-weight: 600; margin-bottom: 6px; }
    .mk-toc {
      padding: 14px 18px;
      border-radius: 8px;
      background: var(--code-bg, #f6f8fa);
      margin: 16px 0;
    }
    .mk-toc ul { list-style: none; padding-left: 0; margin: 8px 0 0; }
    .mk-mermaid-export { text-align: center; margin: 18px 0; }
    @media print {
      body { padding: 0; }
      pre, blockquote, table, img, .mk-callout { break-inside: avoid; }
    }
  </style>
</head>
<body>
  <article class="export-container">
    ${frontmatterHtml}
    ${renderedHtml}
    ${footnotesHtml}
  </article>
</body>
</html>`;
}

export async function exportMarkdownToHtml(
  parentWin: BrowserWindow,
  payload: ExportHtmlPayload
): Promise<string | null> {
  const defaultFile = `${payload.title.replace(/\.(md|markdown)$/i, '') || 'document'}.html`;
  const { canceled, filePath } = await dialog.showSaveDialog(parentWin, {
    title: '导出为独立 HTML',
    defaultPath: defaultFile,
    filters: [{ name: 'HTML 文档', extensions: ['html'] }]
  });
  if (canceled || !filePath) return null;

  const html = buildStandaloneHtml(payload);
  await fs.promises.writeFile(filePath, html, 'utf-8');
  return filePath;
}

export async function exportMarkdownToPdf(
  parentWin: BrowserWindow,
  payload: ExportHtmlPayload
): Promise<string | null> {
  const defaultFile = `${payload.title.replace(/\.(md|markdown)$/i, '') || 'document'}.pdf`;
  const { canceled, filePath } = await dialog.showSaveDialog(parentWin, {
    title: '导出为 PDF',
    defaultPath: defaultFile,
    filters: [{ name: 'PDF 文档', extensions: ['pdf'] }]
  });
  if (canceled || !filePath) return null;

  const html = buildStandaloneHtml(payload);
  const tempHtmlPath = path.join(app.getPath('temp'), `markora-export-${Date.now()}.html`);
  await fs.promises.writeFile(tempHtmlPath, html, 'utf-8');

  const printWin = new BrowserWindow({
    show: false,
    width: 1024,
    height: 768,
    webPreferences: {
      sandbox: true,
      javascript: false
    }
  });

  try {
    await printWin.loadFile(tempHtmlPath);
    await new Promise((r) => setTimeout(r, 250));
    const pdfBuffer = await printWin.webContents.printToPDF({
      printBackground: true,
      pageSize: 'A4',
      margins: {
        top: 0.55,
        bottom: 0.55,
        left: 0.55,
        right: 0.55
      }
    });
    await fs.promises.writeFile(filePath, pdfBuffer);
    return filePath;
  } finally {
    printWin.destroy();
    fs.promises.unlink(tempHtmlPath).catch(() => {});
  }
}
