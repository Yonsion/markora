import type { ThemeName } from '@shared/types';

export const THEME_CSS_MAP: Record<ThemeName, string> = {
  github: `
    :root, [data-theme="github"] {
      --bg-primary: #ffffff;
      --bg-secondary: #f6f8fa;
      --bg-sidebar: #f8f9fb;
      --bg-titlebar: #f3f5f7;
      --bg-hover: rgba(31, 35, 40, 0.06);
      --bg-active: rgba(9, 105, 218, 0.1);
      --text-primary: #1f2328;
      --text-secondary: #424a53;
      --text-muted: #656d76;
      --border-color: #d0d7de;
      --border-subtle: #e6ebf1;
      --accent: #0969da;
      --accent-soft: rgba(9, 105, 218, 0.12);
      --code-bg: #f6f8fa;
      --blockquote-border: #d0d7de;
      --table-stripe: #f6f8fa;
      --highlight-bg: rgba(255, 212, 0, 0.42);
      --font-body: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      --font-heading: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      --font-mono: "Cascadia Code", "JetBrains Mono", Consolas, "Courier New", monospace;
      --line-height-body: 1.75;
      --doc-max-width: 840px;
    }
  `,
  newsprint: `
    [data-theme="newsprint"] {
      --bg-primary: #f3f2ee;
      --bg-secondary: #eae8e1;
      --bg-sidebar: #ebe9e2;
      --bg-titlebar: #e5e3db;
      --bg-hover: rgba(31, 25, 20, 0.06);
      --bg-active: rgba(139, 69, 19, 0.12);
      --text-primary: #1f1c18;
      --text-secondary: #3e3a35;
      --text-muted: #6d675e;
      --border-color: #d5d1c7;
      --border-subtle: #e0ddd3;
      --accent: #8b3a1e;
      --accent-soft: rgba(139, 58, 30, 0.12);
      --code-bg: #e7e5dd;
      --blockquote-border: #b8b2a6;
      --table-stripe: #ebe9e1;
      --highlight-bg: rgba(235, 185, 45, 0.38);
      --font-body: Georgia, "Songti SC", "Noto Serif SC", "SimSun", "Times New Roman", serif;
      --font-heading: Georgia, "Songti SC", "Noto Serif SC", serif;
      --font-mono: "Cascadia Code", Consolas, monospace;
      --line-height-body: 1.85;
      --doc-max-width: 790px;
    }
  `,
  night: `
    [data-theme="night"] {
      --bg-primary: #1e2022;
      --bg-secondary: #26292e;
      --bg-sidebar: #191b1d;
      --bg-titlebar: #151719;
      --bg-hover: rgba(255, 255, 255, 0.06);
      --bg-active: rgba(88, 166, 255, 0.16);
      --text-primary: #dcdfe4;
      --text-secondary: #b1b8c0;
      --text-muted: #7d8590;
      --border-color: #343941;
      --border-subtle: #2b2f36;
      --accent: #58a6ff;
      --accent-soft: rgba(88, 166, 255, 0.16);
      --code-bg: #272b30;
      --blockquote-border: #444c56;
      --table-stripe: #24272c;
      --highlight-bg: rgba(227, 179, 65, 0.34);
      --font-body: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      --font-heading: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      --font-mono: "Cascadia Code", "JetBrains Mono", Consolas, monospace;
      --line-height-body: 1.78;
      --doc-max-width: 840px;
    }
  `,
  pixyll: `
    [data-theme="pixyll"] {
      --bg-primary: #fdfdfd;
      --bg-secondary: #f4f5f7;
      --bg-sidebar: #f6f7f8;
      --bg-titlebar: #f1f2f4;
      --bg-hover: rgba(0, 0, 0, 0.045);
      --bg-active: rgba(52, 120, 246, 0.11);
      --text-primary: #333333;
      --text-secondary: #4f4f4f;
      --text-muted: #7a7a7a;
      --border-color: #e2e4e8;
      --border-subtle: #ededf0;
      --accent: #2c6bed;
      --accent-soft: rgba(44, 107, 237, 0.12);
      --code-bg: #f4f5f7;
      --blockquote-border: #2c6bed;
      --table-stripe: #f8f9fa;
      --highlight-bg: rgba(255, 224, 102, 0.5);
      --font-body: "Merriweather", "Charter", "PingFang SC", "Microsoft YaHei", sans-serif;
      --font-heading: "Inter", "Helvetica Neue", "PingFang SC", "Microsoft YaHei", sans-serif;
      --font-mono: "Cascadia Code", Consolas, monospace;
      --line-height-body: 1.92;
      --doc-max-width: 760px;
    }
  `
};
