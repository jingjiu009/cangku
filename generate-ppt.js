// 销售报价功能操作培训 PPT 生成脚本（精简版 · 10 页）
// 运行：node generate-ppt.js   →  产出「销售报价功能操作培训.pptx」
import PptxGenJS from 'pptxgenjs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IMG = (n) => path.join(__dirname, 'ppt-assets', n);

// ===== 设计系统 =====
const FONT = 'Microsoft YaHei';
const BLUE = '1677FF';
const DARK = '0E2A52';
const GREEN = '52C41A';
const ORANGE = 'FA8C16';
const PURPLE = '722ED1';
const RED = 'FF4D4F';
const INK = '1F2329';
const GRAY = '595959';
const LGRAY = '98A2B3';
const LINE = 'E8ECF3';
const CARDBG = 'F7F9FC';
const SHADOW = { type: 'outer', color: 'A7B4C6', blur: 9, offset: 2, angle: 90, opacity: 0.4 };

const pptx = new PptxGenJS();
pptx.defineLayout({ name: 'W16x9', width: 13.333, height: 7.5 });
pptx.layout = 'W16x9';
pptx.author = '航易科技';
pptx.title = '销售报价功能操作培训';

const W = 13.333;
const MX = 0.6;                 // 左右边距
const CW = W - MX * 2;          // 内容宽 12.133

// ===== 辅助：项目符号文本数组 =====
function bulletArr(items, opt = {}) {
  const out = [];
  const gap = opt.gap ?? 8;
  items.forEach((it) => {
    if (typeof it === 'string') {
      out.push({ text: it, options: { bullet: { code: '2022', indent: 14 }, breakLine: true, paraSpaceAfter: gap, color: opt.color ?? INK } });
    } else if (it.head) {
      out.push({ text: it.head, options: { bullet: { code: '2022', indent: 14 }, breakLine: false, bold: true, color: it.headColor ?? BLUE, fontSize: opt.headSize ?? opt.fontSize } });
      out.push({ text: it.text, options: { breakLine: true, paraSpaceAfter: gap, color: opt.color ?? GRAY } });
    } else if (it.raw) {
      out.push({ text: it.raw, options: { breakLine: true, paraSpaceAfter: gap, color: it.color ?? GRAY, bold: it.bold, fontSize: it.fontSize ?? opt.fontSize } });
    }
  });
  return out;
}

// ===== 辅助：内容页标题条 =====
function titleBar(slide, step, title, role, roleColor) {
  slide.addShape(pptx.ShapeType.rect, { x: MX, y: 0.44, w: 0.1, h: 0.6, fill: { color: roleColor || BLUE } });
  if (step) slide.addText(step, { x: MX + 0.24, y: 0.42, w: 6, h: 0.28, fontSize: 12, color: roleColor || BLUE, bold: true, fontFace: FONT, charSpacing: 1 });
  slide.addText(title, { x: MX + 0.24, y: 0.68, w: 9.6, h: 0.46, fontSize: 22, color: INK, bold: true, fontFace: FONT });
  if (role) {
    slide.addShape(pptx.ShapeType.roundRect, { x: W - MX - 1.62, y: 0.55, w: 1.62, h: 0.44, rectRadius: 0.09, fill: { color: roleColor || BLUE }, line: { type: 'none' } });
    slide.addText(role, { x: W - MX - 1.62, y: 0.55, w: 1.62, h: 0.44, fontSize: 12.5, color: 'FFFFFF', bold: true, align: 'center', valign: 'middle', fontFace: FONT });
  }
  slide.addShape(pptx.ShapeType.line, { x: MX, y: 1.26, w: CW, h: 0, line: { color: LINE, width: 1 } });
}

// ===== 辅助：页脚 =====
function footer(slide, n) {
  slide.addText('销售报价功能操作培训  ·  仓管系统 Demo', { x: MX, y: 7.06, w: 6, h: 0.3, fontSize: 9, color: LGRAY, fontFace: FONT });
  slide.addText(`${n} / 10`, { x: W - MX - 1, y: 7.06, w: 1, h: 0.3, fontSize: 9, color: LGRAY, align: 'right', fontFace: FONT });
}

// ===== 辅助：带卡片底 + 阴影的截图 =====
function shot(slide, name, x, y, w, h, caption) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.06, fill: { color: 'FFFFFF' }, line: { color: 'DCE3EE', width: 1 }, shadow: SHADOW });
  const pad = 0.12;
  const capH = caption ? 0.3 : 0;
  const iw = w - pad * 2;
  const ih = h - pad * 2 - capH;
  slide.addImage({ path: IMG(name), x: x + pad, y: y + pad, w: iw, h: ih, sizing: { type: 'contain', w: iw, h: ih } });
  if (caption) slide.addText(caption, { x: x + pad, y: y + h - capH - 0.04, w: iw, h: capH, fontSize: 9.5, color: LGRAY, align: 'center', fontFace: FONT });
}

// ===== 辅助：小色块标签 =====
function chip(slide, text, x, y, w, color, h = 0.34) {
  slide.addShape(pptx.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.06, fill: { color }, line: { type: 'none' } });
  slide.addText(text, { x, y, w, h, fontSize: 11.5, color: 'FFFFFF', bold: true, align: 'center', valign: 'middle', fontFace: FONT });
}

// 内容页统一底色
function baseSlide() {
  const s = pptx.addSlide();
  s.background = { color: 'FFFFFF' };
  return s;
}

/* ============================================================
 * Slide 1 · 封面
 * ============================================================ */
{
  const s = pptx.addSlide();
  s.background = { color: DARK };
  // 装饰色块
  s.addShape(pptx.ShapeType.rect, { x: 0, y: 0, w: W, h: 0.16, fill: { color: BLUE } });
  s.addShape(pptx.ShapeType.ellipse, { x: 9.7, y: -1.6, w: 5.4, h: 5.4, fill: { color: BLUE, transparency: 82 }, line: { type: 'none' } });
  s.addShape(pptx.ShapeType.ellipse, { x: 11.3, y: 3.6, w: 4.2, h: 4.2, fill: { color: ORANGE, transparency: 86 }, line: { type: 'none' } });
  s.addShape(pptx.ShapeType.ellipse, { x: -1.3, y: 4.7, w: 4.0, h: 4.0, fill: { color: BLUE, transparency: 88 }, line: { type: 'none' } });

  s.addText('仓管系统 Demo  ·  销售管理模块', { x: 1.0, y: 1.55, w: 8, h: 0.4, fontSize: 14, color: 'A9C6F0', fontFace: FONT, charSpacing: 2 });
  s.addText('销售报价功能', { x: 0.95, y: 2.15, w: 11, h: 1.15, fontSize: 56, color: 'FFFFFF', bold: true, fontFace: FONT });
  s.addText('操作培训', { x: 0.95, y: 3.28, w: 11, h: 1.0, fontSize: 44, color: 'FFD591', bold: true, fontFace: FONT });
  s.addShape(pptx.ShapeType.line, { x: 1.0, y: 4.55, w: 2.6, h: 0, line: { color: ORANGE, width: 3 } });
  s.addText('面向 销售人员 与 实施工程师（安装费评估）', { x: 1.0, y: 4.78, w: 11, h: 0.5, fontSize: 18, color: 'D6E4FF', fontFace: FONT });

  const badges = ['新建销售报价', '安装费评估', '审批与流转'];
  badges.forEach((b, i) => {
    const x = 1.0 + i * 2.55;
    s.addShape(pptx.ShapeType.roundRect, { x, y: 5.7, w: 2.35, h: 0.6, rectRadius: 0.3, fill: { color: 'FFFFFF', transparency: 88 }, line: { color: 'A9C6F0', width: 1 } });
    s.addText(b, { x, y: 5.7, w: 2.35, h: 0.6, fontSize: 13.5, color: 'FFFFFF', bold: true, align: 'center', valign: 'middle', fontFace: FONT });
  });
  s.addText('演示系统 · 内部培训资料', { x: 1.0, y: 6.75, w: 8, h: 0.35, fontSize: 11, color: '7E93B5', fontFace: FONT });
}

/* ============================================================
 * Slide 2 · 全流程 + 角色分工
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, 'OVERVIEW', '一图看懂：销售报价全流程与角色分工', null, DARK);
  footer(s, 2);

  // 流程节点
  const nodes = [
    { t: '报价模板', d: '产品报价管理', c: '5B7BA6' },
    { t: '销售报价单', d: '销售建单', c: BLUE },
    { t: '安装费评估', d: '施工会签后', c: ORANGE },
    { t: '公司领导审批', d: '审批池', c: GREEN },
    { t: '实施 · 提成', d: '实施申请单', c: PURPLE },
  ];
  const nw = 2.1, nh = 1.15, ny = 1.7, gap = (CW - nw * 5) / 4;
  nodes.forEach((n, i) => {
    const x = MX + i * (nw + gap);
    s.addShape(pptx.ShapeType.roundRect, { x, y: ny, w: nw, h: nh, rectRadius: 0.08, fill: { color: n.c }, line: { type: 'none' }, shadow: SHADOW });
    s.addText([{ text: n.t, options: { fontSize: 14, bold: true, color: 'FFFFFF', breakLine: true } }, { text: n.d, options: { fontSize: 9.5, color: 'FFFFFF' } }],
      { x: x + 0.05, y: ny, w: nw - 0.1, h: nh, align: 'center', valign: 'middle', fontFace: FONT, lineSpacingMultiple: 1.1 });
    if (i < 4) {
      s.addShape(pptx.ShapeType.line, { x: x + nw + 0.06, y: ny + nh / 2, w: gap - 0.12, h: 0, line: { color: LGRAY, width: 2, endArrowType: 'triangle' } });
    }
  });
  s.addText('销售提交「施工部门会签」后，系统自动生成安装费评估单，交实施工程师评估成本', { x: MX, y: 3.0, w: CW, h: 0.3, fontSize: 11.5, color: LGRAY, align: 'center', fontFace: FONT, italic: true });

  // 角色卡片
  const roles = [
    { title: '销售人员', color: BLUE, x: MX, items: ['新建销售报价单，填写项目信息与施工方式', '选择产品报价模板，自动带出配件、可增配', '填写安装费 / 耗材费 / 图纸送审费等各项费用', '确定「安装费列支」（公司包 / 本项目包）', '提交施工会签或公司领导审批'] },
    { title: '实施工程师', color: ORANGE, x: MX + CW / 2 + 0.2, items: ['在「实施报价评估」接收待处理评估单', '逐船核对产品信息与施工条件', '评估并填写安装 / 耗材 / 图纸预估成本', '上传安装方案、验收标准、技术图纸', '完成评估，成本自动回写报价单'] },
  ];
  roles.forEach((r) => {
    const w = CW / 2 - 0.2, y = 3.55, h = 3.15;
    s.addShape(pptx.ShapeType.roundRect, { x: r.x, y, w, h, rectRadius: 0.08, fill: { color: CARDBG }, line: { color: 'E3E8F0', width: 1 } });
    s.addShape(pptx.ShapeType.roundRect, { x: r.x, y, w, h: 0.52, rectRadius: 0.08, fill: { color: r.color }, line: { type: 'none' } });
    s.addShape(pptx.ShapeType.rect, { x: r.x, y: y + 0.26, w, h: 0.26, fill: { color: r.color }, line: { type: 'none' } });
    s.addText(r.title, { x: r.x + 0.2, y, w: w - 0.4, h: 0.52, fontSize: 15, color: 'FFFFFF', bold: true, valign: 'middle', fontFace: FONT });
    s.addText(bulletArr(r.items, { fontSize: 12, color: GRAY, gap: 6 }), { x: r.x + 0.28, y: y + 0.66, w: w - 0.5, h: h - 0.8, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.05 });
  });
}

/* ============================================================
 * Slide 3 · 销售①：入口与新建（单图）
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, '销售 · 第 1 步', '进入销售报价，新建报价单', '销售', BLUE);
  footer(s, 3);
  const items = [
    { head: '菜单入口：', text: '销售管理 → 销售报价' },
    { head: '两种新建方式：', text: '' },
    { raw: '整套销售：整套系统报价（本次培训重点，走「施工会签 → 安装费评估」）', color: GRAY },
    { raw: '组件销售：只卖单个组件 / 设备，走产品销售申请', color: GRAY },
    { head: '列表可筛选：', text: '客户单位、施工方式、状态、更新时间' },
    { head: '报价单编辑弹窗：', text: '左侧填「项目信息 + 船舶信息」，右侧实时显示「费用汇总」与提交按钮' },
    { head: '状态流转：', text: '草稿 → 会签中 → 会签完成待提交 → 待总经理审批 → 待总经办审批 → 已通过' },
  ];
  s.addText(bulletArr(items, { fontSize: 13, gap: 10 }), { x: MX, y: 1.55, w: 4.35, h: 5.2, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.12 });
  shot(s, 'sq-list.png', 5.2, 1.5, 7.53, 5.35, '销售报价列表页：右上角「整套销售 / 组件销售」新建入口');
}

/* ============================================================
 * Slide 4 · 销售②：项目信息与施工方式（单图）
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, '销售 · 第 2 步', '填写项目信息，先选对「施工方式」', '销售', BLUE);
  footer(s, 4);
  const items = [
    { head: '项目信息：', text: '项目名称、*客户单位、客户联系人、联系电话、销售公司' },
    { head: '*施工方式（关键）：', text: '' },
    { raw: '航易安装：我方负责安装 → 出现「安装费列支」字段，且需走安装费评估', color: ORANGE },
    { raw: '客户自装：客户自行安装 → 不含安装费列支，可直接提交审批', color: GRAY },
    { head: '提示：', text: '施工方式决定后续步骤与是否评估安装费，务必先选对' },
  ];
  s.addText(bulletArr(items, { fontSize: 13, gap: 11 }), { x: MX, y: 1.6, w: 4.35, h: 5.1, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.15 });
  // 右侧强调卡
  s.addShape(pptx.ShapeType.roundRect, { x: 5.2, y: 5.62, w: 7.53, h: 1.23, rectRadius: 0.07, fill: { color: 'FFF7E6' }, line: { color: 'FFD591', width: 1 } });
  s.addText([
    { text: '为什么施工方式这么重要？\n', options: { bold: true, color: 'D46B08', fontSize: 13, breakLine: true } },
    { text: '选「航易安装」才会触发安装费列支与实施工程师的安装费评估流程；选错会导致流程走偏、毛利口径错误。', options: { color: GRAY, fontSize: 12 } },
  ], { x: 5.42, y: 5.72, w: 7.1, h: 1.03, valign: 'middle', fontFace: FONT, lineSpacingMultiple: 1.1 });
  shot(s, 'sq-project.png', 5.2, 1.5, 7.53, 4.0, '编辑弹窗「项目信息」区：施工方式 = 航易安装时出现「安装费列支」');
}

/* ============================================================
 * Slide 5 · 销售③：选模板带配件 + 施工费用（双图）
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, '销售 · 第 3 步', '选产品模板带出配件，填写施工费用', '销售', BLUE);
  footer(s, 5);
  // 顶部两列要点
  const left = [
    { head: '船舶信息：', text: '逐船填写（船名 / 类型 / 航区 / CCS / 安装地点…），可「添加船舶」多船报价' },
    { head: '选产品模板：', text: '选「通用产品 / 定制产品」→ 选报价模板 → 自动带出必选配件' },
    { head: '注意：', text: '模板中「出厂价」未填写的物料不会被带出' },
  ];
  const right = [
    { head: '配件表：', text: '可「增配」可选购设备，改销售报价单价 / 数量，自动算总价、毛利、合计' },
    { head: '年费信息：', text: '填销售报价年费，系统自动算毛利与毛利率' },
    { head: '施工费用：', text: '安装费 / 耗材费 / 图纸送审费报价，可先留空「由安装人员评估补充」' },
  ];
  s.addText(bulletArr(left, { fontSize: 12, gap: 7 }), { x: MX, y: 1.42, w: 5.95, h: 1.35, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.05 });
  s.addText(bulletArr(right, { fontSize: 12, gap: 7 }), { x: MX + 6.18, y: 1.42, w: 5.95, h: 1.35, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.05 });
  // 下方双图
  shot(s, 'sq-accessories.png', MX, 2.92, 5.95, 3.95, '产品信息：配件明细表（含合计、毛利）');
  shot(s, 'sq-fee.png', MX + 6.18, 2.92, 5.95, 3.95, '施工费用：安装费 / 耗材费 / 图纸送审费报价');
}

/* ============================================================
 * Slide 6 · 销售④：安装费列支（重点 · 对比卡片 + 单图）
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, '销售 · 第 4 步  ★重点', '安装费列支：公司包 vs 本项目包', '销售', BLUE);
  footer(s, 6);

  s.addText('施工方式 = 航易安装时，项目信息区出现「安装费列支」（带 ⓘ 说明）', { x: MX, y: 1.42, w: 4.5, h: 0.6, fontSize: 12.5, color: GRAY, fontFace: FONT, valign: 'top', lineSpacingMultiple: 1.1 });

  // 公司包卡片
  const cy = 2.15, cw = 4.5;
  s.addShape(pptx.ShapeType.roundRect, { x: MX, y: cy, w: cw, h: 2.05, rectRadius: 0.07, fill: { color: 'FFF7E6' }, line: { color: ORANGE, width: 1.25 } });
  chip(s, '公司包', MX + 0.22, cy + 0.2, 1.35, ORANGE, 0.36);
  s.addText(bulletArr([
    { raw: '安装盈亏由公司承担', color: INK },
    { raw: '安装费不计入项目毛利', color: INK },
    { raw: '不计入销售提成基数', color: INK },
    { raw: '报价汇总中安装费按 ¥0 计', color: GRAY },
  ], { fontSize: 11.5, gap: 4 }), { x: MX + 0.24, y: cy + 0.66, w: cw - 0.45, h: 1.3, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.0 });

  // 本项目包卡片
  const by = 4.35;
  s.addShape(pptx.ShapeType.roundRect, { x: MX, y: by, w: cw, h: 1.75, rectRadius: 0.07, fill: { color: 'EAF2FF' }, line: { color: BLUE, width: 1.25 } });
  chip(s, '本项目包', MX + 0.22, by + 0.2, 1.35, BLUE, 0.36);
  s.addText(bulletArr([
    { raw: '安装盈亏由本项目承担', color: INK },
    { raw: '安装费计入项目毛利', color: INK },
    { raw: '计入销售提成基数', color: INK },
  ], { fontSize: 11.5, gap: 4 }), { x: MX + 0.24, y: by + 0.66, w: cw - 0.45, h: 1.0, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.0 });

  // 警示条
  s.addShape(pptx.ShapeType.roundRect, { x: MX, y: 6.28, w: cw, h: 0.6, rectRadius: 0.06, fill: { color: 'FFF1F0' }, line: { color: 'FFA39E', width: 1 } });
  s.addText('选错将直接影响公司利润与销售提成，务必按合同实际约定选择', { x: MX + 0.15, y: 6.28, w: cw - 0.3, h: 0.6, fontSize: 11, color: RED, bold: true, valign: 'middle', fontFace: FONT, lineSpacingMultiple: 1.0 });

  shot(s, 'sq-install-scope.png', 5.35, 1.5, 7.38, 5.35, '「安装费列支」下拉：公司包 / 本项目包');
}

/* ============================================================
 * Slide 7 · 销售⑤：费用汇总与提交（双图）
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, '销售 · 第 5 步', '核对费用汇总，提交报价单', '销售', BLUE);
  footer(s, 7);
  const left = [
    { head: '费用汇总（右栏实时）：', text: '设备 / 安装 / 耗材费用、优惠折扣、总报价、实际售价、销售毛利与毛利率' },
    { raw: '业务费用不对外显示，仅公司领导审批时可见；公司包时安装费不计入总报价', color: GRAY },
  ];
  const right = [
    { head: '三个操作按钮：', text: '' },
    { raw: '提交施工部门会签 → 生成安装费评估单（航易安装推荐）', color: ORANGE },
    { raw: '保存草稿 → 暂存待完善', color: GRAY },
    { raw: '直接提交公司领导审批 → 跳过会签', color: GRAY },
    { raw: '提交后可「撤回」到草稿；已通过可「作废」', color: GRAY },
  ];
  s.addText(bulletArr(left, { fontSize: 12, gap: 8 }), { x: MX, y: 1.42, w: 5.95, h: 1.35, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.08 });
  s.addText(bulletArr(right, { fontSize: 12, gap: 6 }), { x: MX + 6.18, y: 1.42, w: 5.95, h: 1.35, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.05 });
  shot(s, 'sq-fee-summary.png', MX, 2.92, 5.95, 3.95, '右栏「报价单费用汇总」：总报价 / 实际售价 / 销售毛利');
  shot(s, 'sq-submit.png', MX + 6.18, 2.92, 5.95, 3.95, '右栏操作按钮：会签 / 存草稿 / 提交审批');
}

/* ============================================================
 * Slide 8 · 实施①：接收评估单 + 评估成本（双图）
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, '实施工程师 · 第 1 步', '接收评估单，逐船评估安装成本', '实施工程师', ORANGE);
  footer(s, 8);
  const left = [
    { head: '单据来源：', text: '销售提交「施工部门会签」后，系统自动生成实施报价评估单' },
    { head: '入口：', text: '销售管理 → 实施报价评估 → 「待处理」→ 点【评估】' },
  ];
  const right = [
    { head: '逐船评估：', text: '左侧选船舶，核对产品信息与施工条件（安装地点 / 环境 / 船厂 / CCS）' },
    { head: '填预估成本：', text: '安装费 / 耗材费 / 图纸送审费「预估成本」（报价已带出），系统实时算毛利与毛利率' },
  ];
  s.addText(bulletArr(left, { fontSize: 12, gap: 8 }), { x: MX, y: 1.42, w: 5.95, h: 1.35, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.08 });
  s.addText(bulletArr(right, { fontSize: 12, gap: 8 }), { x: MX + 6.18, y: 1.42, w: 5.95, h: 1.35, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.08 });
  shot(s, 'ie-list.png', MX, 2.92, 5.95, 3.95, '实施报价评估「待处理」列表');
  shot(s, 'ie-cost.png', MX + 6.18, 2.92, 5.95, 3.95, '施工费用：填预估成本，自动算毛利 / 毛利率');
}

/* ============================================================
 * Slide 9 · 实施②：上传方案 + 完成评估（双图）
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, '实施工程师 · 第 2 步', '上传安装方案，完成评估', '实施工程师', ORANGE);
  footer(s, 9);
  const left = [
    { head: '安装及验收：', text: '上传「安装方案」「验收标准」，填写说明；顶部可上传技术图纸' },
    { head: '两种保存：', text: '【保存】暂存可继续；【完成评估】校验必填后提交' },
  ];
  const right = [
    { head: '完成评估后：', text: '预估成本自动回写报价单，评估单转「已评估」（只读）' },
    { head: '下一步：', text: '销售即可继续将报价单提交公司领导审批' },
  ];
  s.addText(bulletArr(left, { fontSize: 12, gap: 8 }), { x: MX, y: 1.42, w: 5.95, h: 1.35, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.08 });
  s.addText(bulletArr(right, { fontSize: 12, gap: 8 }), { x: MX + 6.18, y: 1.42, w: 5.95, h: 1.35, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.08 });
  shot(s, 'ie-upload.png', MX, 2.92, 5.95, 3.95, '安装及验收：上传安装方案 / 验收标准');
  shot(s, 'ie-complete.png', MX + 6.18, 2.92, 5.95, 3.95, '详情页顶部：保存 / 完成评估');
}

/* ============================================================
 * Slide 10 · 关键提醒 & 常见问题
 * ============================================================ */
{
  const s = baseSlide();
  titleBar(s, 'TIPS & FAQ', '关键提醒与常见问题', null, DARK);
  footer(s, 10);
  const cards = [
    { t: '安装费列支选错影响大', d: '公司包：安装盈亏公司担、不计毛利与提成；本项目包：计入。按合同实际约定选。', c: RED },
    { t: '配件带不出来？', d: '报价模板中该物料「出厂价」未填写时不会被带出，先到「产品报价管理」补全出厂价。', c: BLUE },
    { t: '安装费 / 耗材费谁来填？', d: '销售可先留空（由安装人员评估补充），实施工程师在评估单里填「预估成本」。', c: ORANGE },
    { t: '业务费用对外可见吗？', d: '不可见。业务费用不对外显示，仅公司两位领导审批时可见。', c: PURPLE },
    { t: '什么时候必须走会签？', d: '航易安装（我方安装）需走施工会签 → 安装费评估；客户自装可直接提交审批。', c: GREEN },
    { t: '提交后还能改吗？', d: '会签中 / 待审批可「撤回」到草稿再改；已通过的报价单只能「作废」。', c: '5B7BA6' },
  ];
  const cw = (CW - 0.4 * 2) / 3, ch = 2.42, gy = 0.35;
  cards.forEach((cd, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = MX + col * (cw + 0.4), y = 1.5 + row * (ch + gy);
    s.addShape(pptx.ShapeType.roundRect, { x, y, w: cw, h: ch, rectRadius: 0.07, fill: { color: CARDBG }, line: { color: 'E3E8F0', width: 1 } });
    s.addShape(pptx.ShapeType.rect, { x, y, w: 0.09, h: ch, fill: { color: cd.c } });
    s.addShape(pptx.ShapeType.ellipse, { x: x + 0.28, y: y + 0.28, w: 0.5, h: 0.5, fill: { color: cd.c }, line: { type: 'none' } });
    s.addText(String(i + 1), { x: x + 0.28, y: y + 0.28, w: 0.5, h: 0.5, fontSize: 16, color: 'FFFFFF', bold: true, align: 'center', valign: 'middle', fontFace: FONT });
    s.addText(cd.t, { x: x + 0.92, y: y + 0.3, w: cw - 1.1, h: 0.5, fontSize: 14, color: INK, bold: true, valign: 'middle', fontFace: FONT });
    s.addText(cd.d, { x: x + 0.3, y: y + 0.95, w: cw - 0.55, h: ch - 1.1, fontSize: 11.5, color: GRAY, valign: 'top', fontFace: FONT, lineSpacingMultiple: 1.15 });
  });
}

// ===== 输出 =====
const out = path.join(__dirname, '销售报价功能操作培训.pptx');
pptx.writeFile({ fileName: out }).then(() => console.log('✅ PPT 已生成：' + out)).catch((e) => { console.error('生成失败：', e); process.exit(1); });
