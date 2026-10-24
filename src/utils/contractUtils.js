// ===== 销售报价·合同功能 工具函数集 =====
// 集中承载：报价单快照生成、9 章正文模板、附件1 报价单渲染、人民币大写、
// 合同列表派生状态、Word 导出、差异化会签流程等纯逻辑，供 SalesQuotation 与 ContractFormModal 共用。
import dayjs from 'dayjs';
import { genId } from '../data/mockData';

// 乙方住所地（真实合同口径，统一维护）
export const PARTY_B_ADDRESS = '广州市天河区黄埔大道西163号富星商贸大厦东塔14楼KL';
const SIGN_PLACE = '广州市天河区';
const PERIODS = ['第一期', '第二期', '第三期', '第四期', '第五期', '第六期'];
const periodLabel = (i) => PERIODS[i] || `第${i + 1}期`;

// ---------- 人民币大写 ----------
export function toChineseAmount(money) {
  const cnNums = ['零', '壹', '贰', '叁', '肆', '伍', '陆', '柒', '捌', '玖'];
  const cnIntRadice = ['', '拾', '佰', '仟'];
  const cnIntUnits = ['', '万', '亿', '兆'];
  const cnDecUnits = ['角', '分'];
  const n = Number(money);
  if (!n || isNaN(n)) return '零元整';
  const [intStr, decStr] = n.toFixed(2).split('.');
  let str = '';
  if (parseInt(intStr, 10) > 0) {
    let zeroCount = 0;
    const len = intStr.length;
    for (let i = 0; i < len; i++) {
      const d = intStr[i];
      const p = len - i - 1;
      const q = Math.floor(p / 4);
      const m = p % 4;
      if (d === '0') {
        zeroCount++;
      } else {
        if (zeroCount > 0) str += cnNums[0];
        zeroCount = 0;
        str += cnNums[Number(d)] + cnIntRadice[m];
      }
      if (m === 0 && zeroCount < 4) str += cnIntUnits[q];
    }
    str += '元';
  }
  if (decStr === '00') return str + '整';
  for (let i = 0; i < decStr.length; i++) {
    if (decStr[i] !== '0') str += cnNums[Number(decStr[i])] + cnDecUnits[i];
  }
  return str;
}

// ---------- 从报价单生成快照（附件1 数据源，提交审批时固化） ----------
// 真实逐船读取报价单内容：船舶信息/设备明细（报价口径）/年费/安装等费用，不纳入底价、进货价、毛利等内部数据
export function buildSnapshot(q) {
  const num = (x) => Number(x) || 0;
  const vessels = (q.vessels || []).map((v, i) => {
    const devices = (v.accessories || []).map((a, j) => ({
      seq: j + 1,
      name: a.name || '',
      config: a.config || a.configDesc || '',
      qty: a.qty || 1,
      unitPrice: num(a.quotePrice),
      amount: num(a.totalPrice) || num(a.quotePrice) * (a.qty || 1),
      remark: a.remark || '',
    }));
    const deviceTotal = devices.reduce((s, d) => s + d.amount, 0);
    const serviceItems = [];
    const annualFee = num(v.annualFee);
    if (annualFee > 0) serviceItems.push({ content: v.productName || '船管易平台服务', unitPrice: annualFee, amount: annualFee, remark: v.annualFeeDesc || '第一年服务年费', yearly: true });
    const drawingQuote = num(v.drawingFeeQuote);
    [['安装费', v.installFee], ['施工评估耗材费', v.materialFee], ['图纸送审费', drawingQuote]].forEach(([label, val]) => {
      const x = num(val);
      if (x > 0) serviceItems.push({ content: label, unitPrice: x, amount: x, remark: '一次性费用', yearly: false });
    });
    const serviceTotal = serviceItems.reduce((s, x) => s + x.amount, 0);
    return {
      seq: i + 1,
      vesselName: v.vesselName || '', route: v.route || '', vesselType: v.vesselType || '',
      length: v.length ?? '', passengerSeats: v.passengerSeats ?? '',
      ccsStandard: v.ccsStandard || '', remark: v.remark || v.shipPower || '',
      devices, deviceTotal, serviceItems, serviceTotal,
      vesselTotal: deviceTotal + serviceTotal,
    };
  });
  return {
    projectName: q.projectName || '', quotationNo: q.quotationNo || '',
    customerName: q.customerName || '', customerContact: q.customerContact || '', customerPhone: q.customerPhone || '',
    salesCompany: q.salesCompany || '广州市航易信息科技有限公司',
    quoteBy: q.updater || q.applicant || '',
    vessels,
    total: vessels.reduce((s, v) => s + v.vesselTotal, 0),
    snapshotTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
  };
}

// ---------- 从报价单一键创建合同草稿（含快照、甲乙方、金额、付款默认） ----------
export function createContractFromQuotation(q) {
  return {
    id: genId('C'),
    quotationId: q.id,
    format: '航易起草',
    name: q.projectName ? `${q.projectName}-船舶智能监控系统销售及服务合同` : '船舶智能监控系统销售及服务合同',
    contractNo: `CGY-01-${dayjs().format('YYYYMMDD')}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
    customerName: q.customerName || '',
    salesCompany: q.salesCompany || '广州航易科技',
    totalAmount: Number(q.actualPrice) || 0,
    payments: [
      { id: genId('P'), condition: '合同生效后', days: 7, ratio: 30 },
      { id: genId('P'), condition: '系统安装完毕，甲方验收合格', days: 7, ratio: 70 },
    ],
    installMethod: q.constructionMethod || '航易安装',
    warrantyMonths: 12,
    snapshot: buildSnapshot(q),
    contractText: '',
    textTouched: false,
    attachments: [],
    status: '草稿',
    approveLevel: '',
    countersignFlow: [],
    approver: '',
    approveTime: '',
    approvalRemark: '',
  };
}

// ---------- 9 章正文模板（航易起草） ----------
export function buildContractText9(c) {
  const amount = Number(c.totalAmount || 0);
  const cnAmount = toChineseAmount(amount);
  const payLines = (c.payments || [])
    .map((p, i) => `${periodLabel(i)}：${p.condition || '-'}，${p.days || 0} 个工作日内支付 ${p.ratio || 0}%，即人民币 ${((amount * (p.ratio || 0)) / 100).toFixed(2)} 元；`)
    .join('\n');
  const installClause = c.installMethod === '客户自装'
    ? '4.1 安装方式：本合同项下系统设备由甲方负责安装。乙方负责提供全部设备及安装技术指导，甲方自行组织安装施工，乙方提供必要的远程或现场技术支持，确保系统正确安装与调试。'
    : '4.1 安装方式：本合同项下系统设备由乙方负责安装。乙方负责系统设备的运输、安装与调试，甲方应提供必要的作业条件与配合，包括但不限于船舶靠泊、供电及现场安全协调。';
  return `甲方：${c.customerName || '＿＿＿'}
住所地：＿＿＿
乙方：${c.salesCompany || '＿＿＿'}
住所地：${PARTY_B_ADDRESS}

根据《中华人民共和国民法典》及相关法律法规的规定，甲乙双方本着平等自愿、诚实信用、互利共赢的原则，就乙方为甲方提供船舶智能监控系统销售及服务事宜，经友好协商，达成如下协议，以资共同遵守。

一、项目概况
1.1 项目名称：${c.name || '船舶智能监控系统销售及服务'}。
1.2 项目地点：甲方指定的船舶，船舶基本情况及系统配置详见附件1《船舶智能监控系统销售及服务报价单》。
1.3 项目内容：乙方根据甲方的船舶类型及具体要求，提供船舶智能监控系统设备的销售、安装、调试，并在验收合格后向甲方提供管理平台及显示终端数据服务。
1.4 系统设备清单、配置及价格详见附件1，附件1为本合同不可分割的组成部分。

二、系统技术要求
2.1 系统总体要求：乙方向甲方提供的全部智能监控系统硬件设备、软件平台及相关服务，其技术规格、数据格式、接口标准及安全要求等，均应符合本合同及附件的约定，并满足国家及行业相关标准。
2.2 核心功能保证：乙方所提供的系统应能实现视频监控、数据采集与传输、报警管理等核心功能，并能与海事管理机构指定的平台或系统实现有效的数据对接。
2.3 系统报警功能：系统应能自动、准确地生成并记录报警信息，确保报警响应及时、可靠、可追溯。

三、合同价款及支付方式
3.1 合同总金额：人民币 ${amount.toFixed(2)} 元（大写：${cnAmount}）。该金额为含税价，包含设备、安装、调试及约定的数据服务费用。
3.2 支付方式：
${payLines}
3.3 乙方收款账户信息详见附件3。甲方应将相应款项支付至乙方指定的银行账户，付款以款项到账为准。

四、系统设备的交付、安装与验收
${installClause}
4.2 交付时间：本合同生效且乙方收到首付款后，乙方按约定将系统设备运抵甲方指定地点。
4.3 验收标准：系统设备安装调试完成后，甲乙双方按照附件2《验收合格报告》所列检测项目共同进行验收；验收合格并签署验收报告后，视为乙方交付完成。

五、质量保证与管理平台数据服务
5.1 质量保证期：系统设备质量保证期为自验收合格之日起 ${c.warrantyMonths || 12} 个月。质保期内，因设备自身质量问题导致的故障，由乙方负责免费维修或更换。
5.2 管理平台数据服务：乙方向甲方提供船舶智能监控管理平台及显示终端数据服务，具体服务内容、期限及费用按附件1的约定执行。
5.3 质量保证期届满后的设备维修、维保及数据服务续费等事宜，由双方另行协商确定。

六、违约责任
6.1 甲方逾期付款的，每逾期一日，应按逾期付款金额的 5‰ 向乙方支付违约金。
6.2 乙方逾期交付或逾期完成安装调试的，每逾期一日，应按合同总金额的 5‰ 向甲方支付违约金。
6.3 因一方违约给对方造成损失的，违约方应赔偿守约方因此遭受的直接经济损失。

七、保密条款
7.1 双方对因签订和履行本合同而知悉的对方商业秘密、技术资料、经营信息及其他保密信息，均负有保密义务；未经对方书面同意，不得向任何第三方披露或用于本合同以外的用途。
7.2 本条保密义务不因本合同的解除或终止而失效。

八、不可抗力及免责
8.1 因地震、台风、洪水、火灾、战争、疫情、政府行为等不可抗力致使本合同全部或部分无法履行的，遭受不可抗力的一方应及时通知对方，并在合理期限内提供相应证明。
8.2 双方可根据不可抗力对合同履行的影响程度，协商决定变更、解除本合同或部分免除相应责任。

九、其他
9.1 本合同一式 2 份，甲乙双方各执 1 份，具有同等法律效力。
9.2 本合同自甲乙双方签字并盖章之日起生效。
9.3 本合同在履行过程中如发生争议，双方应首先友好协商解决；协商不成的，任何一方均可向合同签订地有管辖权的人民法院提起诉讼。
9.4 合同签订地：${SIGN_PLACE}。
9.5 本合同未尽事宜，由双方另行签订补充协议，补充协议与本合同具有同等法律效力。

（以下无正文，为签署栏）

甲方（盖章）：${c.customerName || ''}                    乙方（盖章）：${c.salesCompany || ''}
授权代表（签字）：                                  授权代表（签字）：
签订日期：        年      月      日                签订日期：        年      月      日`;
}

// ---------- 附件1 报价单 HTML（快照渲染，版式与打印报价单一致，用于展示与导出） ----------
const QUOTE_ADDRESS = '地址：广州市天河区黄埔大道163号富星商贸大厦东塔14L单元';
const QUOTE_TEL = '电话：020-62321472';
const QUOTE_NOTES = [
  '设备总报价包含13%增值税专用发票，包含第一年服务年费；',
  '设备保修期1年；',
  '自设备安装完成之日起，第二年起每年计收数据服务年费；',
  '设备发票开票项目：交通运输设备船载终端；',
  '安装费、数据服务年费发票开票项目：信息技术服务信息技术；',
  '本报价为单船报价，报价有效期1个月，本报价内容对第三方予以保密。',
];
// 旧版快照（无抬头字段）迁移为新版结构
function normalizeSnapshot(s) {
  if (!s || s.projectName !== undefined) return s;
  const vessels = (s.vessels || []).map(v => {
    const deviceTotal = (v.devices || []).reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    const serviceItems = [];
    if ((Number(v.serviceFee) || 0) > 0) serviceItems.push({ content: '船管易平台服务', unitPrice: Number(v.serviceFee), amount: Number(v.serviceFee), remark: '第一年服务年费', yearly: true });
    [['安装费', v.installFee], ['施工评估耗材费', v.materialFee], ['图纸送审费', v.drawingFee]].forEach(([label, val]) => {
      const x = Number(val) || 0;
      if (x > 0) serviceItems.push({ content: label, unitPrice: x, amount: x, remark: '一次性费用', yearly: false });
    });
    const serviceTotal = serviceItems.reduce((sum, x) => sum + x.amount, 0);
    return { ...v, deviceTotal, serviceItems, serviceTotal, vesselTotal: deviceTotal + serviceTotal };
  });
  return {
    projectName: '', quotationNo: '', customerName: '', customerContact: '', customerPhone: '', salesCompany: '广州市航易信息科技有限公司', quoteBy: '',
    vessels,
    total: vessels.reduce((sum, v) => sum + v.vesselTotal, 0),
    snapshotTime: s.snapshotTime || '',
  };
}
export function buildAttachment1Html(rawSnapshot) {
  const s = normalizeSnapshot(rawSnapshot) || {};
  const vessels = s.vessels || [];
  const money = (x) => `¥${(Number(x) || 0).toFixed(2)}`;
  const th = 'border:1px solid #999;padding:4px 6px;background:#f0f0f0;font-weight:600;';
  const td = 'border:1px solid #999;padding:4px 6px;';
  const tbl = 'border-collapse:collapse;width:100%;font-size:12px;margin-bottom:10px;';
  const esc = (x) => String(x ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let html = '<div style="page-break-before:always;">';
  // 页眉：公司地址电话 + 报价人
  html += `<div style="display:flex;justify-content:space-between;font-size:11px;color:#333;margin-bottom:6px;"><span>${QUOTE_ADDRESS}　${QUOTE_TEL}</span><span>报价人：${esc(s.quoteBy) || '　'}</span></div>`;
  html += `<h2 style="text-align:center;font-size:16px;margin:8px 0 12px;">船舶智能监控系统及服务报价单</h2>`;
  html += `<div style="font-size:12px;margin-bottom:4px;">项目名称：${esc(s.projectName) || '　'}　　编号：${esc(s.quotationNo) || '　'}</div>`;
  html += `<div style="font-size:12px;margin-bottom:10px;">客户单位：${esc(s.customerName) || '　'}　　客户联系人：${esc(s.customerContact) || '　'}　　客户联系电话：${esc(s.customerPhone) || '　'}</div>`;
  // 一、船舶基本情况
  html += `<h3 style="font-size:14px;margin:10px 0 6px;">一、船舶基本情况</h3><table style="${tbl}"><thead><tr>`;
  ['序号', '船舶名称', '航区', '船舶类型', '船长（米）', '客位数', '是否要满足海事局船舶智能监控技术指南（1.0）', '备注（船上能提供的设备供电）'].forEach(h => { html += `<th style="${th}">${h}</th>`; });
  html += `</tr></thead><tbody>`;
  vessels.forEach(v => {
    html += `<tr>${[v.seq, v.vesselName, v.route, v.vesselType, v.length, v.passengerSeats, v.ccsStandard, v.remark || ''].map(x => `<td style="${td}">${esc(x)}</td>`).join('')}</tr>`;
  });
  html += `</tbody></table>`;
  // 二、系统终端设备报价（逐船分表 + 单船报价合计）
  html += `<h3 style="font-size:14px;margin:10px 0 6px;">二、系统终端设备报价</h3>`;
  vessels.forEach(v => {
    if (vessels.length > 1) html += `<div style="font-weight:600;margin:6px 0 4px;font-size:12px;">船舶：${esc(v.vesselName) || '-'}</div>`;
    html += `<table style="${tbl}"><thead><tr>`;
    ['序号', '项目', '配置', '数量', '单价', '总价', '备注'].forEach(h => { html += `<th style="${th}">${h}</th>`; });
    html += `</tr></thead><tbody>`;
    (v.devices || []).forEach(d => {
      html += `<tr>${[d.seq, d.name, d.config, d.qty, money(d.unitPrice), money(d.amount), d.remark || ''].map(x => `<td style="${td}">${esc(x)}</td>`).join('')}</tr>`;
    });
    html += `<tr><td colspan="5" style="${td}text-align:right;font-weight:600;">单船报价合计</td><td style="${td}font-weight:700;">${money(v.deviceTotal)}</td><td style="${td}"></td></tr>`;
    html += `</tbody></table>`;
  });
  // 三、服务报价（年费及安装等一次性费用）
  html += `<h3 style="font-size:14px;margin:10px 0 6px;">三、服务报价</h3><table style="${tbl}"><thead><tr>`;
  ['序号', '服务内容', '服务单价（元/船/年）', '合计（元）', '备注'].forEach(h => { html += `<th style="${th}">${h}</th>`; });
  html += `</tr></thead><tbody>`;
  let svcSeq = 1;
  vessels.forEach(v => {
    (v.serviceItems || []).forEach(it => {
      const content = vessels.length > 1 ? `${it.content}（${esc(v.vesselName) || '-'}）` : it.content;
      html += `<tr><td style="${td}">${svcSeq++}</td><td style="${td}">${content}</td><td style="${td}text-align:right;">${it.yearly ? (Number(it.unitPrice) || 0).toFixed(2) : '—'}</td><td style="${td}text-align:right;">${(Number(it.amount) || 0).toFixed(2)}</td><td style="${td}">${esc(it.remark) || ''}</td></tr>`;
    });
  });
  html += `</tbody></table>`;
  // 四、总价
  const sameVesselTotal = vessels.length > 0 && vessels.every(v => v.vesselTotal === vessels[0].vesselTotal);
  html += `<h3 style="font-size:14px;margin:10px 0 6px;">四、总价</h3><table style="${tbl}"><tbody>`;
  html += `<tr><td style="${td}font-weight:700;width:33%;">船舶数量：${vessels.length}</td>`
    + `<td style="${td}font-weight:700;width:33%;">${sameVesselTotal && vessels.length ? `单船报价合计：${money(vessels[0].vesselTotal)}` : '各船报价合计'}</td>`
    + `<td style="${td}font-weight:700;text-align:right;">合计：${money(s.total)}</td></tr>`;
  html += `</tbody></table>`;
  // 报价说明 + 落款
  html += `<div style="font-size:12px;line-height:1.9;margin:10px 0;">报价说明：<br>${QUOTE_NOTES.map((n, i) => `${i + 1}、${n}`).join('<br>')}</div>`;
  html += `<div style="text-align:right;font-size:12px;line-height:2;margin-top:16px;">${esc(s.salesCompany) || '广州市航易信息科技有限公司'}<br>${(s.snapshotTime || '').slice(0, 10)}</div>`;
  html += `</div>`;
  return html;
}

// ---------- 完整合同 HTML（正文 + 附件1，用于导出 Word） ----------
export function buildContractHtml(c) {
  const text = c.contractText || buildContractText9(c);
  const body = text.split('\n').map(line => {
    if (/^[一二三四五六七八九]、/.test(line)) return `<h3 style="font-size:14px;margin:12px 0 6px;">${line}</h3>`;
    if (!line.trim()) return '';
    if (line.startsWith('甲方（盖章）') || line.startsWith('授权代表') || line.startsWith('签订日期')) {
      return `<p style="line-height:2.2;margin:2px 0;">${line}</p>`;
    }
    return `<p style="line-height:1.9;margin:4px 0;text-indent:0;">${line}</p>`;
  }).join('');
  const attach1 = c.format === '航易起草' && c.snapshot ? buildAttachment1Html(c.snapshot) : '';
  return `<div style="font-family:'宋体',SimSun,serif;font-size:14px;color:#000;">`
    + `<h1 style="text-align:center;font-size:20px;margin-bottom:16px;">${c.name || '船舶智能监控系统销售及服务合同'}</h1>`
    + `<div style="text-align:right;font-size:12px;color:#333;margin-bottom:12px;">合同编号：${c.contractNo || ''}</div>`
    + body + attach1 + `</div>`;
}

// ---------- 导出 Word（html-to-docx；失败降级为 HTML） ----------
export async function exportContractDocx(c) {
  const html = buildContractHtml(c);
  const fileName = `${c.name || '合同'}`;
  try {
    // html-to-docx 依赖 Node 内置模块（events 等），浏览器端静态引入会在模块加载时抛错导致整页白屏，
    // 故改为点击导出时动态加载；若加载或转换失败则走 catch 降级导出 HTML。
    const { default: HTMLtoDOCX } = await import('html-to-docx');
    const blob = await HTMLtoDOCX(html, null, {
      documentType: 'blob',
      orientation: 'portrait',
      margins: { top: 1440, right: 1200, bottom: 1440, left: 1200 },
      font: 'SimSun',
      fontSize: 22, // half-point => 11pt
    });
    triggerDownload(blob, `${fileName}.docx`);
    return true;
  } catch {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerDownload(blob, `${fileName}.html`);
    return false;
  }
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// ---------- 列表「项目合同」列派生状态（粒度 B：细分环节） ----------
export function deriveContractStatus(q) {
  const c = (q.contracts || [])[0];
  if (!c) return { text: '未签订', color: 'default' };
  switch (c.status) {
    case '草稿': return { text: '合同·草稿', color: 'warning' };
    case '审批中': {
      const map = { '法务审核': '合同·法务审核中', '总经理审批': '合同·总经理审批中', '总经办审批': '合同·总经办审批中' };
      return { text: map[c.approveLevel] || '合同·审批中', color: 'processing' };
    }
    case '已通过': return { text: '合同·已通过', color: 'success' };
    case '已驳回': return { text: '合同·已驳回', color: 'error' };
    default: return { text: '未签订', color: 'default' };
  }
}

// ---------- 差异化会签（法务是角色；客户提供三级、航易起草两级） ----------
export function approvalLevels(format) {
  return format === '客户提供' ? ['法务审核', '总经理审批', '总经办审批'] : ['总经理审批', '总经办审批'];
}

// 各环节审批人（法务为角色，不绑定具体人）
export const CONTRACT_APPROVERS = { '法务审核': '法务', '总经理审批': '刘总', '总经办审批': '杨总' };

export function buildCountersignFlow(format, applicant, submitTime) {
  const nodes = [{ name: '流程发起', status: '发起', time: submitTime, user: `发起人：${applicant || ''}` }];
  approvalLevels(format).forEach((lv, i) => nodes.push({
    name: lv,
    status: i === 0 ? '进行中' : '待处理',
    ...(i === 0 ? { time: submitTime, user: `审批人：${CONTRACT_APPROVERS[lv] || ''}` } : {}),
  }));
  return nodes;
}
