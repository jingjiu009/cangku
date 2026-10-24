// 出厂测试需求文档 → Word(.docx) 生成脚本
// 运行：node generate-docx.js   →  产出「docs/出厂测试需求文档.docx」
// 依赖：markdown-it（md→html）、html-to-docx（html→docx），均已在 package.json
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import MarkdownIt from 'markdown-it';
import HTMLtoDOCX from 'html-to-docx';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DOCS = path.join(__dirname, 'docs');
const MD_FILE = path.join(DOCS, '出厂测试需求文档.md');
const OUT_FILE = path.join(DOCS, '出厂测试需求文档.docx');

const md = new MarkdownIt({ html: true, linkify: true, breaks: false });

let markdown = fs.readFileSync(MD_FILE, 'utf8');
let htmlBody = md.render(markdown);

// 将本地图片（相对 docs/ 的路径）内联为 base64 data URI，保证 docx 自包含
htmlBody = htmlBody.replace(/<img([^>]*?)src="([^"]+)"([^>]*?)>/g, (m, pre, src, post) => {
  const abs = path.resolve(DOCS, src);
  if (!fs.existsSync(abs)) {
    console.warn(`[warn] 截图缺失，文档中该图将为空：${src}`);
    return `<p style="color:#c00;">【截图缺失：${src}】</p>`;
  }
  const ext = path.extname(abs).slice(1).toLowerCase();
  const mime = ext === 'jpg' ? 'jpeg' : ext;
  const b64 = fs.readFileSync(abs).toString('base64');
  return `<img${pre}src="data:image/${mime};base64,${b64}"${post} width="600">`;
});

// 包裹一层带基础排版的 HTML（中文字体 + 表格边框）
const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>出厂测试功能需求说明文档</title></head>
<body style="font-family:'Microsoft YaHei','微软雅黑',sans-serif; font-size:11pt; color:#1f2329; line-height:1.7;">
${htmlBody}
</body>
</html>`;

const buf = await HTMLtoDOCX(html, null, {
  table: { row: { cantSplit: true } },
  footer: true,
  pageNumber: true,
  font: 'Microsoft YaHei',
  fontSize: 22, // 半磅 = 11pt
  margins: { top: 720, right: 720, bottom: 720, left: 720 },
});

fs.writeFileSync(OUT_FILE, buf);
console.log('已生成：', OUT_FILE, `(${(buf.length / 1024).toFixed(1)} KB)`);
