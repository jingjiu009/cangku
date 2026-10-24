import { useState, useEffect } from 'react';
import { Table, Card, Input, Button, Modal, Select, Tabs, message, Tag, DatePicker } from 'antd';
import { PlusOutlined, EditOutlined, StopOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const VESSEL_TYPES = ['供（加）油船', '货船', '客渡船', '危化品船', '拖轮', '其他'];
const ROUTES = ['珠江', '长江', '沿海', '国际', '其它'];
const ACCEPT_METHODS = ['后台验收', '现场验收'];
const INSTALL_METHODS = ['航易安装', '客户自装'];
const PLATFORMS = ['不接入', '全国客船平台', '全国危险品船平台', '海关总署平台', '广东省重点船舶系统'];
// 空白船舶行（新建/切换业务类型/弹窗添加时占位用）
const blankVessel = () => ({ id: genId('V'), vesselName: '', vesselType: '', route: '', productType: '', equipmentConfig: '', equipmentList: [], contact: '', contactPhone: '', annualFee: '', annualFeeDesc: '', annualFeeStart: '', annualFeeEnd: '', serviceStart: '', serviceEnd: '', servicePrice: '', navigationType: '全年通航', navigationMonths: 8, feeIncludedYears: 1, mmsi: '', platforms: [], mailAddress: '' });

const BIZ_TYPES = ['船舶实施', '值班室监控系统', '代值班服务', '配件'];

// 组件及服务销售申请单（salesApplies）销售内容 → 实施业务类型/标识映射
const APPLY_BIZ_MAP = {
  '值班室监控系统': { biz: '值班室监控系统', tag: '值班室监控', color: 'blue' },
  '代值班服务': { biz: '代值班服务', tag: '代值班服务', color: 'purple' },
  '配件销售': { biz: '配件', tag: '配件销售', color: 'orange' },
};

// 各业务类型的字段/分块显隐映射（船舶实施=完整；其余对齐报价单同类型字段口径）
const bizVis = (biz) => {
  const ship = biz === '船舶实施', mon = biz === '值班室监控系统', duty = biz === '代值班服务', parts = biz === '配件';
  return {
    name: ship, type: ship, product: ship || mon, route: ship, mmsi: ship,
    equip: !duty,                 // 设备配置表：除代值班外均显示
    guide: biz !== '配件',        // 设备表「销售指导价」列：配件不显示
    fee: ship || mon,             // 年费信息表：仅船舶实施/值班室监控系统
    service: duty,                // 服务报价表（新）：仅代值班服务
    platform: ship,               // 接入平台：仅船舶实施（值班室已删）
    mail: ship || parts,          // 邮寄地址
    multi: ship || duty,          // 是否多艘/多套（否则单套）
    remark: biz !== '值班室监控系统',   // 备注（值班室已删）
    contract: false,   // 合同：字段已隐藏（全部业务类型不显示）
    salesAmount: biz === '船舶实施', // 销售金额：仅船舶实施（其余类型已删）
    acceptMethod: biz !== '代值班服务',   // 验收方式（代值班已删）
    installMethod: biz !== '代值班服务',  // 安装方式（代值班已删）
  };
};

// 金额格式化：¥ + 千分位 + 两位小数；负值用 U+2212 减号（与改版规范一致）
const money = (n) => {
  const v = Number(n) || 0;
  return (v < 0 ? '−' : '') + Math.round(Math.abs(v)).toLocaleString('zh-CN');
};
const moneyOr = (n) => (n === '' || n === null || n === undefined) ? '—' : money(n);

// 竖向字段：标签在上方，符合改版规范
function SiField({ label, required, span, children }) {
  return (
    <div className={'si-field' + (span ? ' si-span' + span : '')}>
      <label className={required ? 'si-req' : undefined}>{label}</label>
      {children}
    </div>
  );
}

// 改版弹窗作用域样式（全部限定在 .si-modal 内，避免污染全局表格/控件）
const SI_CSS = `
.si-modal{
  --border:#e6eaf0;--border-in:#eef1f5;--border-ctl:#dde3ea;
  --text:#1f2937;--text2:#6b7280;--text3:#9aa4b2;--primary:#2563eb;--primary-soft:#eff4ff;--danger:#dc2626;--r:10px;
  width:100%; height:calc(100vh - 48px); max-height:calc(100vh - 48px);
  background:#fff; border:1px solid var(--border); border-radius:12px;
  box-shadow:0 8px 32px rgba(24,39,75,.08);
  display:flex; flex-direction:column; overflow:hidden;
  font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Segoe UI",sans-serif; color:var(--text);
  box-sizing:border-box;
}
.si-modal, .si-modal *{ box-sizing:border-box; }
.si-modal .si-m-head{ padding:9px 28px; border-bottom:1px solid var(--border-in); display:flex; align-items:center; gap:12px; }
.si-modal .si-m-title{ font-size:17px; font-weight:600; letter-spacing:.2px; }
.si-modal .si-spacer{ flex:1; }
.si-modal .si-m-close{ width:32px;height:32px;border:none;background:transparent;border-radius:6px;cursor:pointer;color:var(--text3);font-size:18px;line-height:1; }
.si-modal .si-m-close:hover{ background:#f4f6f9; color:var(--text); }
.si-modal .si-anchors{ display:flex; gap:2px; padding:0 28px; height:42px; align-items:center; border-bottom:1px solid var(--border-in); background:#fcfdfe; }
.si-modal .si-chip{ font-size:13px; color:var(--text2); background:transparent; border:none; cursor:pointer; padding:5px 11px; border-radius:6px; font-family:inherit; }
.si-modal .si-chip:hover{ background:#eef2f7; color:var(--primary); }
.si-modal .si-m-body{ flex:1; overflow-y:auto; padding:26px 28px 32px; }
.si-modal .si-m-body::-webkit-scrollbar{ width:10px; }
.si-modal .si-m-body::-webkit-scrollbar-thumb{ background:#dfe4ea; border-radius:99px; border:3px solid #fff; }
.si-modal .si-section + .si-section{ margin-top:24px; }
.si-modal .si-sec-head{ display:flex; align-items:center; gap:10px; margin-bottom:12px; }
.si-modal .si-sec-idx{ font-size:11.5px; font-weight:600; color:var(--primary); background:var(--primary-soft); padding:3px 7px; border-radius:5px; letter-spacing:.6px; }
.si-modal .si-sec-title{ font-size:15px; font-weight:600; }
.si-modal .si-grid3{ display:grid; grid-template-columns:repeat(3,1fr); gap:12px 24px; }
.si-modal .si-span2{ grid-column:span 2; }
.si-modal .si-span3{ grid-column:span 3; }
.si-modal .si-field{ display:flex; flex-direction:row; align-items:center; gap:8px; }
.si-modal .si-field > label{ flex:0 0 96px; text-align:right; font-size:13px; color:var(--text2); line-height:1.3; }
.si-modal .si-req::after{ content:"*"; color:var(--danger); margin-left:3px; }
.si-modal .si-ctl{ height:38px; padding:0 12px; font-size:14px; color:var(--text); border:1px solid var(--border-ctl); border-radius:8px; background:#fff; width:100%; font-family:inherit; outline:none; transition:border-color .15s, box-shadow .15s; }
.si-modal .si-ctl::placeholder{ color:var(--text3); }
.si-modal .si-ctl:focus{ border-color:var(--primary); box-shadow:0 0 0 3px rgba(37,99,235,.12); }
.si-modal select.si-ctl{ appearance:none; -webkit-appearance:none; padding-right:32px; cursor:pointer; background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12'%3E%3Cpath d='M2.5 4.5L6 8l3.5-3.5' fill='none' stroke='%239aa4b2' stroke-width='1.4' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E"); background-repeat:no-repeat; background-position:right 12px center; }
.si-modal .si-ctl:disabled{ background:#f7f9fb; color:var(--text2); border-color:var(--border-in); cursor:not-allowed; }
.si-modal textarea.si-ctl{ height:auto; min-height:78px; padding:10px 12px; resize:vertical; line-height:1.5; }
.si-modal .si-file-field{ display:flex; align-items:center; gap:12px; padding:9px 12px; border:1px dashed var(--border-ctl); border-radius:8px; background:#fbfcfd; height:38px; }
.si-modal .si-file-hint{ font-size:13px; color:var(--text3); }
.si-modal .si-ship{ border:1px solid #eaedf2; border-radius:var(--r); background:#fcfdfe; margin-top:16px; overflow:hidden; }
.si-modal .si-ship-plain{ border:none; background:transparent; margin-top:0; }
.si-modal .si-ship-plain .si-ship-body{ padding:0; }
.si-modal .si-section + .si-section.si-sec-tight{ margin-top:14px; }
.si-modal .si-ship-head{ display:flex; align-items:center; gap:10px; padding:13px 18px; }
.si-modal .si-ship-name{ font-size:14px; font-weight:600; }
.si-modal .si-pill{ font-size:12px; color:var(--text2); background:#f1f4f8; padding:2px 9px; border-radius:99px; }
.si-modal .si-ship-body{ padding:9px 18px 18px; }
.si-modal .si-sub-head{ display:flex; align-items:center; gap:8px; margin:14px 0 8px; }
.si-modal .si-sub-title{ font-size:14px; font-weight:600; }
.si-modal .si-tbl-wrap{ border:1px solid #e9edf3; border-radius:var(--r); overflow:hidden; background:#fff; }
.si-modal table{ width:100%; border-collapse:collapse; }
.si-modal table.si-tbl-fixed{ table-layout:fixed; }
.si-modal thead th{ background:#f7f9fc; font-size:12.5px; font-weight:600; color:var(--text2); padding:10px 12px; text-align:left; white-space:nowrap; border-bottom:1px solid #e9edf3; }
.si-modal th.si-num, .si-modal td.si-num{ text-align:right; }
.si-modal tbody td{ padding:9px 12px; font-size:14px; border-bottom:1px solid #f2f5f8; vertical-align:middle; }
.si-modal tbody tr:hover{ background:#fafbfd; }
.si-modal tbody tr:last-child td{ border-bottom:none; }
.si-modal td.si-num{ font-variant-numeric:tabular-nums; }
.si-modal .si-ro{ color:#8a94a3; }
.si-modal .si-calc{ font-weight:600; }
.si-modal .si-neg{ color:var(--danger); }
.si-modal .si-cell-ipt{ width:100%; height:32px; padding:0 8px; font-size:14px; text-align:right; border:1px solid var(--border-ctl); border-radius:6px; background:#fff; font-family:inherit; outline:none; font-variant-numeric:tabular-nums; color:var(--text); }
.si-modal .si-cell-ipt:focus{ border-color:var(--primary); box-shadow:0 0 0 3px rgba(37,99,235,.12); }
.si-modal .si-idx-col{ width:52px; color:var(--text3); font-size:13px; }
.si-modal .si-ops-col{ width:64px; text-align:center; white-space:nowrap; }
.si-modal .si-date-ipt{ padding-right:30px; cursor:pointer; }
.si-modal tfoot td{ background:#f7f9fc; font-weight:600; font-size:14px; padding:11px 12px; border-top:1px solid #e9edf3; }
.si-modal tfoot .si-lbl{ color:var(--text2); font-weight:600; font-size:13px; }
.si-modal .si-checks{ display:flex; flex-wrap:wrap; gap:12px 24px; padding:14px 16px; background:#f8fafc; border:1px solid var(--border-in); border-radius:8px; }
.si-modal .si-cb{ display:inline-flex; align-items:center; gap:8px; font-size:14px; color:#374151; cursor:pointer; }
.si-modal .si-cb input{ width:16px; height:16px; accent-color:var(--primary); cursor:pointer; margin:0; }
.si-modal .si-err{ display:flex; align-items:center; gap:6px; color:var(--danger); font-size:13px; margin-top:9px; }
.si-modal .si-btn{ display:inline-flex; align-items:center; gap:6px; height:36px; padding:0 14px; font-size:13.5px; font-family:inherit; border-radius:8px; border:1px solid transparent; cursor:pointer; white-space:nowrap; transition:background .15s,border-color .15s; }
.si-modal .si-btn-primary{ background:var(--primary); color:#fff; } .si-modal .si-btn-primary:hover{ background:#1d4ed8; }
.si-modal .si-btn-default{ background:#fff; border-color:var(--border-ctl); color:#374151; } .si-modal .si-btn-default:hover{ border-color:#c3ccd8; background:#fafbfc; }
.si-modal .si-btn-ghost{ background:transparent; color:var(--text2); } .si-modal .si-btn-ghost:hover{ background:#f4f6f9; color:var(--text); }
.si-modal .si-btn-link{ background:transparent; color:var(--primary); } .si-modal .si-btn-link:hover{ background:var(--primary-soft); }
.si-modal .si-btn-danger{ background:transparent; color:var(--danger); border-color:#f0cccc; } .si-modal .si-btn-danger:hover{ background:#fef2f2; }
.si-modal .si-btn-sm{ height:30px; padding:0 11px; font-size:13px; border-radius:7px; }
.si-modal .si-m-foot{ display:flex; justify-content:flex-end; gap:12px; padding:14px 28px; border-top:1px solid var(--border-in); background:#fcfdfe; }
.si-modal .si-biz-row{ display:flex; align-items:center; gap:12px; margin-bottom:24px; padding:12px 16px; background:#f8fafc; border:1px solid var(--border-in); border-radius:8px; }
.si-modal .si-biz-label{ font-size:14px; font-weight:600; color:var(--text); white-space:nowrap; }
.si-modal .si-radio-group{ display:flex; flex-wrap:wrap; gap:10px 24px; }
.si-modal .si-radio{ display:inline-flex; align-items:center; gap:6px; font-size:14px; color:#374151; cursor:pointer; }
.si-modal .si-radio input{ width:16px; height:16px; accent-color:var(--primary); cursor:pointer; margin:0; }
`;

export default function SalesImplementation() {
  const [activeTab, setActiveTab] = useState('pending');
  const [list, setList] = useState(() => getData('salesImplementations') || []);
  const [expandedKeys, setExpandedKeys] = useState([]);

  // 每次进入页面（含路由重新挂载）从数据缓存重新拉取，保证其他浏览器/同事提交的数据能及时看到
  useEffect(() => {
    setList(getData('salesImplementations') || []);
    setQuotations(getData('salesQuotations') || []);
  }, []);

  // 保存：先写本地缓存，再同步后端；同步失败时明确提示，避免数据静默丢失
  const save = async (d) => {
    setList(d);
    try {
      await setData('salesImplementations', d);
    } catch (e) {
      message.error('后端服务未连通，数据仅保存在本机浏览器，请启动后端（端口 3001）后重新提交');
      console.error('[SalesImplementation] 同步失败:', e);
    }
  };

  const filteredList = list.filter(r => {
    if (activeTab === 'pending') return r.status === '待处理';
    return ['已通过', '已驳回', '已处理', '待审批'].includes(r.status);
  });

  const statusTag = (st) => {
    if (st === '待审批') return <Tag color="processing">审批中</Tag>;
    if (st === '已通过') return <Tag color="success">已通过</Tag>;
    if (st === '已驳回') return <Tag color="error">已驳回</Tag>;
    return <Tag>{st === '已处理' ? '已处理' : '待处理'}</Tag>;
  };

  // 新增/编辑弹窗
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formData, setFormData] = useState({});
  const [vessels, setVessels] = useState([]);
  const [contractFileName, setContractFileName] = useState('');

  // 由报价单创建（选择弹窗）
  const [quotePickOpen, setQuotePickOpen] = useState(false);
  const [pickKey, setPickKey] = useState(null);
  const [pickVesselIds, setPickVesselIds] = useState([]);
  const [quoteSearch, setQuoteSearch] = useState('');
  // 选择可选购设备（增配）弹窗
  const [equipPickOpen, setEquipPickOpen] = useState(false);
  const [equipPickVesselId, setEquipPickVesselId] = useState(null);
  const [equipPickList, setEquipPickList] = useState([]);
  const [equipPickSelected, setEquipPickSelected] = useState([]);
  // 船舶代值班委托弹窗（代值班服务：添加船舶）
  const [dutyVesselOpen, setDutyVesselOpen] = useState(false);
  const [dutyCompany, setDutyCompany] = useState('');
  const [dutyKeyword, setDutyKeyword] = useState('');
  const [dutyResults, setDutyResults] = useState([]);
  const [dutyPicked, setDutyPicked] = useState([]); // {id, name, startDate, endDate}
  const [dutyStart, setDutyStart] = useState('');
  const [dutyEnd, setDutyEnd] = useState('');
  // 可选船舶数据源（待接入）
  const dutyAllVessels = [];
  const dutyCompanies = [...new Set(dutyAllVessels.map(v => v.customer).filter(Boolean))];
  // 选择配件弹窗（配件：先选产品名称，再勾选该产品内的配件，对齐报价单配件销售）
  const [matPickOpen, setMatPickOpen] = useState(false);
  const [matPickVesselId, setMatPickVesselId] = useState(null);
  const [matPickProduct, setMatPickProduct] = useState(null);
  const [matPickSearch, setMatPickSearch] = useState('');
  const [matPickSelected, setMatPickSelected] = useState([]);
  // 当前所选产品的配件列表（出厂价已填写的才可选）
  const matPickItems = (() => {
    const t = (getData('quotationTemplates') || []).find(x => x.name === matPickProduct);
    return t ? (t.items || []).filter(i => i.materialName && Number(i.factoryPrice) > 0) : [];
  })();
  // 已通过状态的报价单（可实施），随页面刷新同步更新
  const [quotations, setQuotations] = useState(() => getData('salesQuotations') || []);
  const [applies, setApplies] = useState(() => getData('salesApplies') || []);
  const approvedQuotations = quotations.filter(q => q.status === '已通过');
  const approvedApplies = applies.filter(a => a.status === '已通过' && APPLY_BIZ_MAP[a.salesContent]);
  // 统一可选列表：整套销售（salesQuotations）+ 组件及服务销售（salesApplies）
  const pickList = [
    ...approvedQuotations.map(q => ({
      key: 'q_' + q.id, kind: 'quote', id: q.id, data: q,
      name: q.customerName, project: q.projectName, biz: '船舶实施', tag: '整套销售', color: 'green',
      updater: q.updater, time: q.updateTime || q.createTime || '',
    })),
    ...approvedApplies.map(a => {
      const m = APPLY_BIZ_MAP[a.salesContent];
      return {
        key: 'a_' + a.id, kind: 'apply', id: a.id, data: a,
        name: a.customerName, project: a.projectName, biz: m.biz, tag: m.tag, color: m.color,
        updater: a.updater, time: a.updateTime || a.applyDate || '',
      };
    }),
  ];
  const picked = pickList.find(p => p.key === pickKey);
  // 已实施船舶名集合（用于标记船舶实施状态）
  const implementedNames = new Set((list || []).flatMap(r => (r.vessels || []).map(v => v.vesselName)));

  // 项目/客户/销售公司下拉选项（含已通过报价单带出的值）
  const projectOptions = [...new Set(['货舱视频监控监控系统-珠电', '综合AI监控', ...approvedQuotations.map(q => q.projectName).filter(Boolean)])];
  const companyOptions = [...new Set(['广州市航易信息科技有限公司', '珠海市美丰船务有限公司', '威海市圣海航运有限公司', ...approvedQuotations.map(q => q.customerName || q.customerCompany).filter(Boolean)])];
  const salesCompanyOptions = [...new Set(['广州市航易信息科技有限公司', ...approvedQuotations.map(q => q.salesCompany).filter(Boolean)])];
  // 产品名称下拉选项：读取产品报价管理（quotationTemplates）的启用模板名称
  const productNameOptions = [...new Set((getData('quotationTemplates') || []).filter(t => t.status !== '停用').map(t => t.name).filter(Boolean))];
  // 当前实施业务的字段显隐
  const vis = bizVis(formData.implementationBiz || '船舶实施');
  const isMonitor = formData.implementationBiz === '值班室监控系统';
  const isDuty = formData.implementationBiz === '代值班服务';
  const isParts = formData.implementationBiz === '配件';

  const openQuotePick = () => {
    setPickKey(pickList.length ? pickList[0].key : null);
    setPickVesselIds([]);
    setQuoteSearch('');
    setQuotePickOpen(true);
  };

  // 组件/服务申请单设备行 → 实施单设备行
  const mapApplyEquip = (a) => ({
    id: genId('E'), name: a.name || a.materialName || '', configDesc: a.model || a.configDesc || '',
    factoryPrice: a.factoryPrice ?? '', guidePrice: a.guidePrice ?? '',
    quotePrice: a.price ?? a.quotePrice ?? '', qty: a.qty || 1,
    totalPrice: (Number(a.price ?? a.quotePrice) || 0) * (Number(a.qty) || 1),
    remark: a.remark || '',
  });
  // 申请单服务行（分组对象拍平）
  const applyServiceRows = (src) => Object.values(src?.serviceItems || {}).flat();

  // 确认：按来源类型带入实施单（整套=船舶多选；值班室监控=单条；代值班=服务行多选；配件=物料多选）
  const confirmQuotePick = () => {
    if (!picked) { message.warning('请选择报价单'); return; }
    const src = picked.data;
    const biz = picked.biz;
    let newVessels = [];
    const patch = { implementationBiz: biz, quotationId: src.id, quotationNo: src.quotationNo || src.applyNo || '', actualPrice: src.actualPrice ?? '' };

    if (picked.kind === 'quote') {
      if (!pickVesselIds.length) { message.warning('请选择船舶'); return; }
      const selected = (src.vessels || []).filter(v => pickVesselIds.includes(v.id));
      if (!selected.length) return;
      let totalSale = 0;
      newVessels = selected.map(v => {
        const equipmentList = (v.accessories || []).map(a => ({
          id: genId('E'), name: a.name || '', configDesc: a.configDesc || a.config || '',
          factoryPrice: a.factoryPrice ?? '', guidePrice: a.guidePrice ?? '',
          quotePrice: a.quotePrice ?? '', qty: a.qty || 1,
          totalPrice: (Number(a.quotePrice) || 0) * (Number(a.qty) || 1),
          remark: a.remark || '',
        }));
        const equipText = equipmentList.map(e => `${e.name}×${e.qty || 1}`).join('；');
        const vesselQuote = (v.accessories || []).reduce((s, a) => s + (a.totalPrice || 0), 0)
          + (parseFloat(v.installFee) || 0) + (parseFloat(v.materialFee) || 0);
        const saleAmt = Math.round(vesselQuote * (src.discount || 10)) / 10;
        totalSale += saleAmt;
        return {
          id: genId('V'), fromQuote: true,
          vesselName: v.vesselName || '', vesselType: v.vesselType || '', route: v.route || '',
          productType: v.productName || '', equipmentConfig: equipText, equipmentList,
          contact: v.contact || src.customerContact || '', contactPhone: v.contactPhone || src.customerPhone || '',
          annualFee: v.annualFee || '', annualFeeDesc: v.annualFeeDesc || '',
          annualFeeStart: '', annualFeeEnd: '',
          navigationType: v.navigationType || '全年通航', navigationMonths: v.navigationMonths || 8, feeIncludedYears: v.feeIncludedYears || 1,
          mmsi: '', platforms: [], mailAddress: '',
        };
      });
      patch.salesAmount = totalSale;
    } else if (biz === '值班室监控系统') {
      if (!pickVesselIds.length) { message.warning('请选择产品'); return; }
      const equipmentList = (src.equipmentItems || []).map(mapApplyEquip);
      const feeRow = applyServiceRows(src).find(s => s.autoFilled || s.serviceType === '数据服务年费');
      newVessels = [{
        ...blankVessel(), fromQuote: true,
        productType: src.productName || '',
        equipmentConfig: equipmentList.map(e => `${e.name}×${e.qty || 1}`).join('；'),
        equipmentList,
        contact: src.customerContact || '', contactPhone: src.customerPhone || '',
        annualFee: feeRow?.price ?? '', annualFeeDesc: feeRow?.annualFeeDesc || '',
      }];
    } else if (biz === '代值班服务') {
      if (!pickVesselIds.length) { message.warning('请选择服务行'); return; }
      newVessels = applyServiceRows(src).filter(s => s.target && pickVesselIds.includes(s.id)).map(s => ({
        ...blankVessel(), fromQuote: true,
        vesselName: s.target || '', serviceStart: s.startDate || '', serviceEnd: s.endDate || '', servicePrice: s.price ?? '',
      }));
    } else if (biz === '配件') {
      if (!pickVesselIds.length) { message.warning('请选择物料'); return; }
      const equipmentList = (src.equipmentItems || []).filter(e => pickVesselIds.includes(e.id)).map(mapApplyEquip);
      newVessels = [{
        ...blankVessel(), fromQuote: true,
        equipmentConfig: equipmentList.map(e => `${e.name}×${e.qty || 1}`).join('；'),
        equipmentList,
        contact: src.customerContact || '', contactPhone: src.customerPhone || '',
      }];
    }

    if (!newVessels.length) return;
    setVessels(newVessels);
    setFormData(fd => ({
      ...fd,
      projectName: src.projectName || fd.projectName,
      companyName: src.customerName || src.customerCompany || fd.companyName,
      salesCompany: src.salesCompany || fd.salesCompany,
      product: newVessels[0].productType || fd.product,
      applicant: src.updater || fd.applicant,
      installMethod: src.installMethod || src.constructionMethod || fd.installMethod,
      ...patch,
    }));
    setQuotePickOpen(false);
    message.success(`已带入 ${newVessels.length} 条记录`);
  };

  const openAddModal = () => {
    setEditingRecord(null);
    setFormData({ salesCompany: '广州市航易信息科技有限公司', implementationBiz: '船舶实施' });
    setVessels([blankVessel()]);
    setContractFileName('');
    setModalOpen(true);
  };

  const openEditModal = (record) => {
    setEditingRecord(record);
    setFormData({
      projectName: record.projectName, companyName: record.companyName, product: record.product,
      implementationBiz: record.implementationBiz || '船舶实施',
      salesAmount: record.salesAmount, acceptMethod: record.acceptMethod, installMethod: record.installMethod,
      actualPrice: record.actualPrice ?? '',
      remark: record.remark, salesCompany: record.salesCompany || '广州市航易信息科技有限公司',
      applicant: record.applicant || '',
      deviceManager: record.deviceManager, constructionPlanner: record.constructionPlanner,
      constructionManager: record.constructionManager, systemConfigManager: record.systemConfigManager,
      deliveryManager: record.deliveryManager,
    });
    setVessels((record.vessels || []).map(v => ({ ...v, equipmentList: (v.equipmentList && v.equipmentList.length) ? v.equipmentList : parseEquipText(v.equipmentConfig) })));
    setContractFileName('');
    setModalOpen(true);
  };

  const handleFormChange = (key, value) => setFormData({ ...formData, [key]: value });

  // 切换实施业务类型：清空已填写/已选择的全部数据（项目、船舶、设备、合同等），仅保留新选类型
  const changeBiz = (t) => {
    setFormData({ salesCompany: '广州市航易信息科技有限公司', implementationBiz: t });
    setVessels([blankVessel()]);
    setContractFileName('');
  };

  const addVessel = () => {
    setVessels([...vessels, blankVessel()]);
  };

  const removeVessel = (id) => setVessels(vessels.filter(v => v.id !== id));
  const duplicateVessel = (id) => {
    const v = vessels.find(x => x.id === id);
    if (v) setVessels([...vessels, { ...v, id: genId('V') }]);
  };
  const updateVessel = (id, key, value) => setVessels(vessels.map(v => v.id === id ? { ...v, [key]: value } : v));

  // 设备配置表格：行增删改，单价/数量变动时自动重算总价
  const makeEquipRow = () => ({ id: genId('E'), name: '', configDesc: '', factoryPrice: '', guidePrice: '', quotePrice: '', qty: 1, totalPrice: 0, remark: '' });
  const parseEquipText = (text) => String(text || '').split(/[；;]/).map(s => s.trim()).filter(Boolean).map(part => {
    const m = part.match(/^(.*?)×(\d+)$/);
    return { id: genId('E'), name: m ? m[1].trim() : part, configDesc: '', factoryPrice: '', guidePrice: '', quotePrice: '', qty: m ? Number(m[2]) : 1, totalPrice: 0, remark: '' };
  });
  const removeEquipment = (vid, eid) => setVessels(vs => vs.map(v => v.id === vid ? { ...v, equipmentList: (v.equipmentList || []).filter(e => e.id !== eid) } : v));
  const updateEquipment = (vid, eid, key, value) => setVessels(vs => vs.map(v => v.id !== vid ? v : ({
    ...v,
    equipmentList: (v.equipmentList || []).map(e => e.id !== eid ? e : {
      ...e, [key]: value,
      totalPrice: (Number(key === 'quotePrice' ? value : e.quotePrice) || 0) * (Number(key === 'qty' ? value : e.qty) || 0),
    }),
  })));

  // 选择可选购设备（增配）：从当前船舶所选产品名称模板带出可选配件（非必选、已填出厂价），排除已添加
  const openEquipPick = (vid) => {
    const vessel = vessels.find(v => v.id === vid);
    if (!vessel?.productType) { message.warning('请先选择产品名称'); return; }
    const tpl = (getData('quotationTemplates') || []).find(t => t.name === vessel.productType);
    const existingCodes = new Set((vessel.equipmentList || []).map(e => e.materialCode).filter(Boolean));
    const list = (tpl?.items || [])
      .filter(i => !i.isKit && Number(i.factoryPrice) > 0 && !existingCodes.has(i.materialCode))
      .map(i => ({ id: i.id || genId('M'), materialName: i.materialName || '', materialCode: i.materialCode || '', model: i.model || '', manufacturer: i.manufacturer || '', factoryPrice: i.factoryPrice || 0, guidePrice: i.guidePrice || 0, config: i.config || '' }));
    if (!list.length) { message.info('该模板没有可选购配件'); return; }
    setEquipPickVesselId(vid); setEquipPickList(list); setEquipPickSelected([]); setEquipPickOpen(true);
  };
  const confirmEquipPick = () => {
    if (!equipPickSelected.length) { message.warning('请至少选择一个配件'); return; }
    const rows = equipPickList.filter(i => equipPickSelected.includes(i.id)).map(i => ({
      id: genId('E'), name: i.materialName, configDesc: i.config || i.model, factoryPrice: i.factoryPrice, guidePrice: i.guidePrice,
      quotePrice: i.guidePrice, qty: 1, totalPrice: Number(i.guidePrice) || 0, materialCode: i.materialCode, remark: '',
    }));
    setVessels(vs => vs.map(v => v.id === equipPickVesselId ? { ...v, equipmentList: [...(v.equipmentList || []), ...rows] } : v));
    setEquipPickOpen(false);
    message.success(`已添加 ${rows.length} 个配件`);
  };

  // 船舶代值班委托：搜索 → 点击选船 → 设置委托周期 → 提交追加为服务报价行
  const openDutyVesselModal = () => {
    setDutyCompany(dutyCompanies[0] || '');
    setDutyKeyword('');
    setDutyResults([]);
    setDutyPicked([]);
    setDutyStart('');
    setDutyEnd('');
    setDutyVesselOpen(true);
  };
  const searchDutyVessels = () => {
    const kw = dutyKeyword.trim();
    setDutyResults(dutyAllVessels.filter(v =>
      (!dutyCompany || v.customer === dutyCompany) && (!kw || v.name.includes(kw))
    ));
  };
  const pickDutyVessel = (v) => {
    if (dutyPicked.some(p => p.id === v.id)) { message.warning('该船舶已在列表中'); return; }
    setDutyPicked([...dutyPicked, { id: v.id, name: v.name, startDate: dutyStart, endDate: dutyEnd }]);
  };
  const applyDutyPeriod = (years) => {
    setDutyStart(dayjs().format('YYYY-MM-DD'));
    setDutyEnd(dayjs().add(years, 'year').subtract(1, 'day').format('YYYY-MM-DD'));
  };
  const confirmDutyVessels = () => {
    if (dutyPicked.length === 0) { message.warning('请至少选择一艘船舶'); return; }
    const names = vessels.map(v => v.vesselName).filter(Boolean);
    const added = [];
    let skipped = 0;
    dutyPicked.forEach(p => {
      if (names.includes(p.name)) { skipped += 1; return; }
      names.push(p.name);
      added.push({ ...blankVessel(), vesselName: p.name, serviceStart: p.startDate, serviceEnd: p.endDate });
    });
    if (!added.length) { message.warning('所选船舶已在列表中'); return; }
    setVessels([...vessels.filter(v => v.vesselName || v.serviceStart || v.serviceEnd || v.servicePrice), ...added]);
    setDutyVesselOpen(false);
    message.success(`已添加 ${added.length} 艘船舶${skipped ? `，${skipped} 艘已存在已跳过` : ''}`);
  };

  // 选择配件（配件）：先选产品，再勾选该产品内已填出厂价的配件
  const openMaterialPick = (vid) => {
    setMatPickVesselId(vid); setMatPickProduct(null); setMatPickSearch(''); setMatPickSelected([]); setMatPickOpen(true);
  };
  const confirmMaterialPick = () => {
    if (!matPickProduct) { message.warning('请先选择产品名称'); return; }
    if (!matPickSelected.length) { message.warning('请至少选择一个配件'); return; }
    const rows = matPickItems.filter(i => matPickSelected.includes(i.id)).map(i => {
      const fp = Number(i.factoryPrice) || 0;
      const qty = i.quantity || 1;
      return {
        id: genId('E'), name: i.materialName, configDesc: i.model || '', factoryPrice: fp, guidePrice: i.guidePrice || '',
        quotePrice: fp, qty, totalPrice: fp * qty, materialCode: i.materialCode || '', remark: '',
      };
    });
    setVessels(vs => vs.map(v => v.id === matPickVesselId ? { ...v, equipmentList: [...(v.equipmentList || []), ...rows] } : v));
    setMatPickOpen(false);
    message.success(`已添加 ${rows.length} 个设备`);
  };

  // 年费信息计算（与报价单同口径）：定制产品毛利=报价×30%、底价=报价×70%；通用按模板全年底价，通航情况仅作说明
  const annualFeeCalc = (vessel) => {
    const tpl = (getData('quotationTemplates') || []).find(t => t.name === vessel.productType);
    const isCustom = tpl?.type === 'custom';
    const fee = Number(vessel.annualFee) || 0;
    const feeFloor = isCustom ? fee * 0.7 : (Number(tpl?.annualFeeFloor) || 0);
    const gross = isCustom ? fee * 0.3 : fee - feeFloor;
    const guide = Number(tpl?.annualFeeGuide) || 0;
    const navKey = (vessel.navigationType || '全年通航') === '有冰封期' ? `通航${vessel.navigationMonths || 8}个月` : '全年通航';
    return { isCustom, feeFloor, guide, gross, navKey };
  };

  // 选择产品名称：从产品报价管理模板自动带出设备配置表格行
  const selectProduct = (vid, templateName) => {
    const tpl = (getData('quotationTemplates') || []).find(t => t.name === templateName);
    let rows = [];
    if (tpl) {
      const isCustom = tpl.type === 'custom';
      const items = (tpl.items || []).filter(i => isCustom ? true : ((i.isKit || i.isConsumable) && Number(i.factoryPrice) > 0));
      rows = items.map(i => ({ id: genId('E'), name: i.materialName || '', configDesc: i.config || '', factoryPrice: i.factoryPrice ?? '', guidePrice: i.guidePrice ?? '', quotePrice: i.guidePrice ?? '', qty: i.quantity || 1, totalPrice: (Number(i.guidePrice) || 0) * (Number(i.quantity) || 1), remark: '' }));
    }
    const text = rows.map(e => `${e.name}×${e.qty || 1}`).join('；');
    setVessels(vs => vs.map(v => v.id === vid ? { ...v, productType: templateName || '', equipmentList: rows, equipmentConfig: text } : v));
    message.success(tpl ? (rows.length ? `已带入 ${rows.length} 个设备` : '该产品无设备明细') : '已清空设备配置');
  };

  const handleSave = async (submit) => {
    if (!formData.projectName || !formData.companyName) { message.warning('请填写项目名称和客户公司'); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const record = {
      id: editingRecord ? editingRecord.id : genId('SI'),
      ...formData, status: submit ? '待审批' : '待处理', stage: submit ? '实施中' : '草稿',
      createTime: editingRecord ? editingRecord.createTime : now,
      vessels: vessels.map(v => ({ ...v, equipmentList: v.equipmentList || [], equipmentConfig: (v.equipmentList || []).map(e => `${e.name}×${e.qty || 1}`).join('；') })),
    };
    if (editingRecord) {
      await save(list.map(r => r.id === editingRecord.id ? record : r));
    } else {
      await save([...list, record]);
    }
    if (submit) {
      // 写入审批池（销售实施审批），先取消该单旧待办
      const approvals = getData('approvalPool') || [];
      const rest = approvals.filter(a => !(a.bizId === record.id && a.bizType === '销售实施审批' && a.status === '待审批'));
      const newApproval = {
        id: genId('AP'),
        approvalNo: 'SP' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
        bizType: '销售实施审批',
        bizId: record.id,
        summary: `${record.projectName || '未命名项目'}-${record.companyName || '未知客户'}`,
        applicant: record.applicant || '当前用户',
        submitTime: now,
        status: '待审批',
        approver: '', approveTime: '', approveRemark: '',
      };
      try {
        await setData('approvalPool', [...rest, newApproval]);
      } catch (e) {
        message.error('审批池写入失败：后端服务未连通');
        console.error('[SalesImplementation] 审批池同步失败:', e);
      }
      message.success('已提交，进入审批池审批');
    } else {
      message.success('草稿已保存');
    }
    setModalOpen(false);
  };

  const handleTerminate = async (record, type) => {
    const terminated = type === 'full' ? '整单终止' : '部分终止';
    await save(list.map(r => r.id === record.id ? { ...r, stage: terminated, status: '已处理' } : r));
    // 终止后取消该单全部提成
    const commissions = getData('commissionRecords') || [];
    try {
      await setData('commissionRecords', commissions.map(c => c.implementationId === record.id && c.status !== '已取消' ? { ...c, status: '已取消' } : c));
    } catch (e) {
      message.error('提成记录写入失败：后端服务未连通');
      console.error('[SalesImplementation] 提成同步失败:', e);
    }
    // 终止后同步取消该单销售成交明细行（整单口径，与提成一致）
    const detailsNow = getData('salesDetails') || [];
    try {
      await setData('salesDetails', detailsNow.map(d => d.implId === record.id && d.status !== '已取消' ? { ...d, status: '已取消' } : d));
    } catch (e) {
      console.error('[SalesImplementation] 成交明细同步失败:', e);
    }
    message.success(type === 'full' ? '整单已终止，对应提成已取消' : '部分已终止，对应提成已取消');
  };

  const toggleExpand = (id) => {
    setExpandedKeys(expandedKeys.includes(id) ? expandedKeys.filter(k => k !== id) : [...expandedKeys, id]);
  };

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'pending', label: <span>待处理 <Tag color="blue">{list.filter(r => r.status === '待处理').length}</Tag></span> },
        { key: 'processed', label: <span>已处理 <Tag color="green">{list.filter(r => ['已通过', '已驳回', '已处理', '待审批'].includes(r.status)).length}</Tag></span> },
      ]} />

      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>新增项目实施</Button>
      </div>

      {/* 卡片列表 */}
      {filteredList.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 48, color: '#bbb' }}>暂无数据</div>
      ) : filteredList.map(record => {
        const isExpanded = expandedKeys.includes(record.id);
        return (
          <div key={record.id} style={{ marginBottom: 16, border: '1px solid #e8e8e8', borderRadius: 8, overflow: 'hidden' }}>
            {/* 卡片头部 */}
            <div style={{ background: '#e6f0ff', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => toggleExpand(record.id)}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{record.projectName} \ {record.companyName}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                <span style={{ fontSize: 13, color: '#666' }}>发起时间：{record.createTime}</span>
                <span style={{ fontSize: 13, color: '#666' }}>船舶数量：{record.vessels?.length || 0}</span>
                <span style={{ fontSize: 13, color: '#666' }}>实施阶段：{record.stage}</span>
                <span>{statusTag(record.status)}</span>
                <div style={{ display: 'flex', gap: 8 }} onClick={e => e.stopPropagation()}>
                  {['待处理', '已驳回'].includes(record.status) && <Button size="small" type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} icon={<EditOutlined />} onClick={() => openEditModal(record)}>编辑</Button>}
                  {!String(record.stage || '').includes('终止') && <Button size="small" danger onClick={() => handleTerminate(record, 'partial')}>部分终止</Button>}
                  {!String(record.stage || '').includes('终止') && <Button size="small" danger onClick={() => handleTerminate(record, 'full')}>整单终止</Button>}
                </div>
              </div>
            </div>

            {/* 卡片详情 */}
            {isExpanded && (
              <div style={{ padding: 0 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <tbody>
                    <tr><td style={tdLabel}>项目名称</td><td style={tdValue}>{record.projectName}</td><td style={tdLabel}>公司名称</td><td style={tdValue}>{record.companyName}</td></tr>
                    <tr><td style={tdLabel}>所属产品</td><td style={tdValue}>{record.product || '-'}</td><td style={tdLabel}>销售金额</td><td style={tdValue}>{record.salesAmount ? Number(record.salesAmount).toLocaleString('zh-CN') : '-'}{Number(record.actualPrice) > 0 && <div style={{ fontSize: 11, color: '#8c8c8c' }}>实际销售额 {Number(record.actualPrice).toLocaleString('zh-CN')}（折后−业务费）</div>}</td></tr>
                    <tr><td style={tdLabel}>发起人</td><td style={tdValue}>{record.applicant || '-'}</td><td style={tdLabel}>设备负责人</td><td style={tdValue}>{record.deviceManager || '-'}</td></tr>
                    <tr><td style={tdLabel}>施工规划负责人</td><td style={tdValue}>{record.constructionPlanner || '-'}</td><td style={tdLabel}>施工负责人</td><td style={tdValue}>{record.constructionManager || '-'}</td></tr>
                    <tr><td style={tdLabel}>系统配置负责人</td><td style={tdValue}>{record.systemConfigManager || '-'}</td><td style={tdLabel}>交付验收负责人</td><td style={tdValue}>{record.deliveryManager || '-'}</td></tr>
                    <tr><td style={tdLabel}>预计出货时间（最后批次）</td><td style={tdValue}>{record.estimatedShipTime || '-'}</td><td style={tdLabel}>施工完成时间（最后批次）</td><td style={tdValue}>{record.constructionCompleteTime || '-'}</td></tr>
                    <tr><td style={tdLabel}>交付验收时间（最后批次）</td><td style={tdValue}>{record.deliveryAcceptTime || '-'}</td><td style={tdLabel}>审批状态</td><td style={tdValue}>{statusTag(record.status)}</td></tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}

      {/* 新增/编辑弹窗（视觉改版：标签与输入框同行 + 编号分区 + 仅主体滚动 + 船舶卡片 + 作用域表格） */}
      <Modal open={modalOpen} onCancel={() => setModalOpen(false)} footer={null} closable={false}
        width={1320} style={{ top: 24, maxWidth: '96vw', padding: 0 }}
        styles={{ content: { padding: 0, border: 'none', boxShadow: 'none', background: 'transparent' }, body: { padding: 0, overflow: 'hidden' } }}>
        <style>{SI_CSS}</style>
        <div className="si-modal">
          {/* 头部 */}
          <div className="si-m-head">
            <span className="si-m-title">{editingRecord ? '编辑实施申请' : '新增实施申请信息'}</span>
            <button className="si-btn si-btn-primary si-btn-sm" onClick={openQuotePick}>由报价单创建</button>
            <span className="si-spacer" />
            <button className="si-m-close" aria-label="关闭" onClick={() => setModalOpen(false)}>×</button>
          </div>

          {/* 主体（唯一滚动区） */}
          <div className="si-m-body">
            {/* 实施业务模式选择 */}
            <div className="si-biz-row">
              <span className="si-biz-label si-req">实施业务</span>
              <div className="si-radio-group">
                {BIZ_TYPES.map(t => (
                  <label key={t} className="si-radio">
                    <input type="radio" name="implementationBiz" value={t} checked={formData.implementationBiz === t} onChange={() => changeBiz(t)} />
                    {t}
                  </label>
                ))}
              </div>
            </div>
            {/* 01 项目基本信息 */}
            <div className="si-section" id="si-s1">
              {!isMonitor && !isDuty && !isParts && (<div className="si-sec-head"><span className="si-sec-idx">01</span><span className="si-sec-title">项目基本信息</span></div>)}
              <div className="si-grid3">
                <SiField label="项目" required>
                  <select className="si-ctl" value={formData.projectName || ''} onChange={e => handleFormChange('projectName', e.target.value)}>
                    <option value="">请选择项目</option>
                    {projectOptions.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </SiField>
                <SiField label="客户公司" required>
                  <select className="si-ctl" value={formData.companyName || ''} onChange={e => handleFormChange('companyName', e.target.value)}>
                    <option value="">请选择客户公司</option>
                    {companyOptions.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </SiField>
                <SiField label="销售公司" required>
                  <select className="si-ctl" value={formData.salesCompany || ''} onChange={e => handleFormChange('salesCompany', e.target.value)}>
                    <option value="">请选择销售公司</option>
                    {salesCompanyOptions.map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                </SiField>
                {vis.salesAmount && (
                <SiField label="销售金额" required>
                  <input className="si-ctl" placeholder="请输入销售金额" value={formData.salesAmount ?? ''} onChange={e => handleFormChange('salesAmount', e.target.value)} />
                  {formData.actualPrice !== '' && formData.actualPrice != null && (
                    <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 3 }}>实际销售额（折后价−业务费）：¥{Number(formData.actualPrice).toLocaleString('zh-CN')}</div>
                  )}
                </SiField>
                )}
                {vis.acceptMethod && (
                <SiField label="验收方式" required>
                  <select className="si-ctl" value={formData.acceptMethod || ''} onChange={e => handleFormChange('acceptMethod', e.target.value)}>
                    <option value="">请选择验收方式</option>
                    {ACCEPT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </SiField>
                )}
                {vis.installMethod && (
                <SiField label="安装方式" required>
                  <select className="si-ctl" value={formData.installMethod || ''} onChange={e => handleFormChange('installMethod', e.target.value)}>
                    <option value="">请选择安装方式</option>
                    {INSTALL_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </SiField>
                )}
                {isParts && vessels[0] && (<>
                <SiField label="联系人" required>
                  <input className="si-ctl" placeholder="请输入联系人姓名" value={vessels[0].contact || ''} onChange={e => updateVessel(vessels[0].id, 'contact', e.target.value)} />
                </SiField>
                <SiField label="联系方式" required>
                  <input className="si-ctl" placeholder="请输入手机号或座机" value={vessels[0].contactPhone || ''} onChange={e => updateVessel(vessels[0].id, 'contactPhone', e.target.value)} />
                </SiField>
                </>)}
                {vis.remark && (
                <SiField label="备注" span={2}>
                  <textarea className="si-ctl" rows={1} style={{ minHeight: 34, height: 34 }} placeholder="选填，可补充说明项目特殊情况" value={formData.remark || ''} onChange={e => handleFormChange('remark', e.target.value)} />
                </SiField>
                )}
                {vis.contract && (
                <SiField label="合同">
                  <div>
                    <button className="si-btn si-btn-default si-btn-sm" onClick={() => document.getElementById('si-contract-input')?.click()}>选取文件</button>
                    {contractFileName && <span className="si-file-hint" style={{ marginLeft: 8 }}>{contractFileName}</span>}
                    <input id="si-contract-input" type="file" style={{ display: 'none' }} onChange={e => setContractFileName(e.target.files?.[0]?.name || '')} />
                  </div>
                </SiField>
                )}
              </div>
            </div>

            {/* 02 船舶信息 */}
            <div className={'si-section' + (isMonitor ? ' si-sec-tight' : '')} id="si-s2">
              {!isMonitor && !isDuty && !isParts && (<div className="si-sec-head">
                <span className="si-sec-idx">02</span><span className="si-sec-title">船舶信息</span>
                <span className="si-spacer" />
                {vis.multi && (<>
                <button className="si-btn si-btn-ghost si-btn-sm" onClick={() => message.info('批量添加船舶（演示）')}>批量添加船舶</button>
                <button className="si-btn si-btn-default si-btn-sm" onClick={addVessel}>＋ 添加船舶</button>
                </>)}
              </div>)}

              {isDuty ? (
              <>
                <div className="si-sub-head">
                  <span className="si-sub-title si-req">服务报价</span>
                  <span className="si-spacer" />
                  <button className="si-btn si-btn-default si-btn-sm" onClick={openDutyVesselModal}>＋ 添加船舶</button>
                </div>
                <div className="si-tbl-wrap">
                  <table className="si-tbl-fixed">
                    <colgroup><col style={{ width: 200 }} /><col style={{ width: 150 }} /><col style={{ width: 150 }} /><col style={{ width: 150 }} /><col style={{ width: 132 }} /></colgroup>
                    <thead>
                      <tr><th>船舶名称</th><th>开始时间</th><th>结束时间</th><th className="si-num">服务报价</th><th style={{ textAlign: 'center' }}>操作</th></tr>
                    </thead>
                    <tbody>
                      {vessels.length === 0 ? (
                        <tr><td colSpan={5} style={{ textAlign: 'center', color: '#9aa4b2', padding: '20px 12px' }}>暂无船舶</td></tr>
                      ) : vessels.map((vessel) => (
                        <tr key={vessel.id}>
                          <td><input className="si-cell-ipt" style={{ textAlign: 'left' }} placeholder="请输入船舶名称" value={vessel.vesselName || ''} onChange={e => updateVessel(vessel.id, 'vesselName', e.target.value)} /></td>
                          <td><input className="si-ctl si-date-ipt" type="date" style={{ height: 32, fontSize: 14 }} value={vessel.serviceStart || ''} onChange={e => updateVessel(vessel.id, 'serviceStart', e.target.value)} /></td>
                          <td><input className="si-ctl si-date-ipt" type="date" style={{ height: 32, fontSize: 14 }} value={vessel.serviceEnd || ''} onChange={e => updateVessel(vessel.id, 'serviceEnd', e.target.value)} /></td>
                          <td className="si-num"><input className="si-cell-ipt" type="number" min={0} placeholder="请输入" value={vessel.servicePrice ?? ''} onChange={e => updateVessel(vessel.id, 'servicePrice', e.target.value === '' ? '' : Number(e.target.value))} /></td>
                          <td className="si-ops-col" style={{ padding: '9px 6px' }}><button className="si-btn si-btn-ghost si-btn-sm" style={{ height: 26, padding: '0 8px', marginRight: 4 }} onClick={() => duplicateVessel(vessel.id)}>复制</button>{vessels.length > 1 && <button className="si-btn si-btn-danger si-btn-sm" style={{ height: 26, padding: '0 8px' }} onClick={() => removeVessel(vessel.id)}>删除</button>}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
              ) : (
              (vis.multi ? vessels : vessels.slice(0, 1)).map((vessel, idx) => {
                const calc = annualFeeCalc(vessel);
                const eqList = vessel.equipmentList || [];
                const sumTotal = eqList.reduce((s, e) => s + (Number(e.quotePrice) || 0) * (Number(e.qty) || 0), 0);
                const sumGross = eqList.reduce((s, e) => s + ((Number(e.quotePrice) || 0) - (Number(e.factoryPrice) || 0)) * (Number(e.qty) || 0), 0);
                return (
                  <div className={'si-ship' + (isMonitor ? ' si-ship-plain' : '')} key={vessel.id}>
                    {!isMonitor && !isParts && (<div className="si-ship-head">
                      <span className="si-ship-name">船舶 {idx + 1}</span>
                      <span className="si-pill">{vessel.vesselName || '未命名'}</span>
                      <span className="si-spacer" />
                      {vis.multi && <button className="si-btn si-btn-ghost si-btn-sm" onClick={() => duplicateVessel(vessel.id)}>复制</button>}
                      {vis.multi && vessels.length > 1 && <button className="si-btn si-btn-danger si-btn-sm" onClick={() => removeVessel(vessel.id)}>删除</button>}
                    </div>)}
                    <div className="si-ship-body">
                      {/* 基本信息 */}
                      {(vis.name || vis.type || vis.product || vis.route || vis.mmsi) && (
                      <div className="si-grid3">
                        {vis.name && (
                        <SiField label="船舶名称" required>
                          <input className="si-ctl" placeholder="请输入船舶名称" value={vessel.vesselName || ''} disabled={!!vessel.fromQuote} onChange={e => updateVessel(vessel.id, 'vesselName', e.target.value)} />
                        </SiField>
                        )}
                        {vis.type && (
                        <SiField label="船舶类型" required>
                          <select className="si-ctl" value={vessel.vesselType || ''} onChange={e => updateVessel(vessel.id, 'vesselType', e.target.value)}>
                            <option value="">请选择船舶类型</option>
                            {VESSEL_TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </SiField>
                        )}
                        {vis.product && (
                        <SiField label="产品名称" required>
                          <select className="si-ctl" value={vessel.productType || ''} onChange={e => selectProduct(vessel.id, e.target.value)}>
                            <option value="">请选择产品名称</option>
                            {productNameOptions.map(n => <option key={n} value={n}>{n}</option>)}
                          </select>
                        </SiField>
                        )}
                        {vis.route && (
                        <SiField label="航区" required>
                          <select className="si-ctl" value={vessel.route || ''} onChange={e => updateVessel(vessel.id, 'route', e.target.value)}>
                            <option value="">请选择航区</option>
                            {ROUTES.map(t => <option key={t} value={t}>{t}</option>)}
                          </select>
                        </SiField>
                        )}
                        {vis.mmsi && (
                        <SiField label="船舶 MMSI">
                          <input className="si-ctl" placeholder="请输入 MMSI" value={vessel.mmsi || ''} onChange={e => updateVessel(vessel.id, 'mmsi', e.target.value)} />
                        </SiField>
                        )}
                        {isMonitor && (<>
                        <SiField label="客户联系人" required>
                          <input className="si-ctl" placeholder="请输入联系人姓名" value={vessel.contact || ''} onChange={e => updateVessel(vessel.id, 'contact', e.target.value)} />
                        </SiField>
                        <SiField label="联系方式" required>
                          <input className="si-ctl" placeholder="请输入手机号或座机" value={vessel.contactPhone || ''} onChange={e => updateVessel(vessel.id, 'contactPhone', e.target.value)} />
                        </SiField>
                        </>)}
                      </div>
                      )}

                      {vis.equip && (<>
                      {/* 设备配置 */}
                      <div className="si-sub-head">
                        <span className="si-sub-title si-req">设备配置</span>
                        <span className="si-spacer" />
                        <button className="si-btn si-btn-link si-btn-sm" onClick={() => (formData.implementationBiz === '配件' ? openMaterialPick(vessel.id) : openEquipPick(vessel.id))}>＋ 添加设备</button>
                      </div>
                      <div className="si-tbl-wrap">
                        <table>
                          <colgroup>
                            <col style={{ width: 52 }} /><col /><col /><col style={{ width: 110 }} />
                            {vis.guide && <col style={{ width: 120 }} />}
                            <col style={{ width: 130 }} /><col style={{ width: 88 }} /><col style={{ width: 120 }} /><col style={{ width: 120 }} /><col style={{ width: 64 }} />
                          </colgroup>
                          <thead>
                            <tr>
                              <th>#</th><th>配件名称</th><th>配置</th>
                              <th className="si-num">出厂价</th>{vis.guide && <th className="si-num">销售指导价</th>}
                              <th className="si-num">销售报价单价</th><th className="si-num">数量</th>
                              <th className="si-num">总价</th><th className="si-num">毛利</th>
                              <th style={{ textAlign: 'center' }}>操作</th>
                            </tr>
                          </thead>
                          <tbody>
                            {eqList.length === 0 ? (
                              <tr><td colSpan={vis.guide ? 10 : 9} style={{ textAlign: 'center', color: '#9aa4b2', padding: '20px 12px' }}>暂无设备</td></tr>
                            ) : eqList.map((row, ri) => {
                              const total = (Number(row.quotePrice) || 0) * (Number(row.qty) || 0);
                              const gross = ((Number(row.quotePrice) || 0) - (Number(row.factoryPrice) || 0)) * (Number(row.qty) || 0);
                              return (
                                <tr key={row.id}>
                                  <td className="si-idx-col">{ri + 1}</td>
                                  <td>{row.name || '—'}</td>
                                  <td>{row.configDesc || '—'}</td>
                                  <td className="si-num si-ro">{moneyOr(row.factoryPrice)}</td>
                                  {vis.guide && <td className="si-num si-ro">{moneyOr(row.guidePrice)}</td>}
                                  <td className="si-num"><input className="si-cell-ipt" type="number" min={0} value={row.quotePrice ?? ''} onChange={e => updateEquipment(vessel.id, row.id, 'quotePrice', e.target.value === '' ? '' : Number(e.target.value))} /></td>
                                  <td className="si-num"><input className="si-cell-ipt" type="number" min={1} value={row.qty ?? ''} onChange={e => updateEquipment(vessel.id, row.id, 'qty', e.target.value === '' ? '' : Number(e.target.value))} /></td>
                                  <td className="si-num si-calc">{money(total)}</td>
                                  <td className={'si-num si-calc' + (gross < 0 ? ' si-neg' : '')}>{money(gross)}</td>
                                  <td className="si-ops-col"><button className="si-btn si-btn-danger si-btn-sm" style={{ height: 26, padding: '0 8px' }} onClick={() => removeEquipment(vessel.id, row.id)}>删除</button></td>
                                </tr>
                              );
                            })}
                          </tbody>
                          {eqList.length > 0 && (
                            <tfoot>
                              <tr>
                                <td colSpan={vis.guide ? 6 : 5} className="si-lbl">合计</td>
                                <td className="si-num"></td>
                                <td className="si-num">{money(sumTotal)}</td>
                                <td className={'si-num' + (sumGross < 0 ? ' si-neg' : '')}>{money(sumGross)}</td>
                                <td></td>
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      </div>

                      </>)}

                      {vis.fee && (<>
                      {/* 年费信息 */}
                      <div className="si-sub-head" id={idx === 0 ? 'si-s3' : undefined}>
                        <span className="si-sub-title si-req">年费信息</span>
                      </div>
                      <div className="si-tbl-wrap">
                        <table>
                          <colgroup>
                            <col style={{ width: 110 }} /><col style={{ width: 110 }} />
                            <col style={{ width: 130 }} /><col style={{ width: 110 }} />
                            <col style={{ width: 130 }} /><col style={{ width: 130 }} /><col />
                          </colgroup>
                          <thead>
                            <tr>
                              <th className="si-num">公司底价</th><th className="si-num">指导价</th>
                              <th className="si-num">销售报价</th><th className="si-num">毛利</th>
                              <th>年费开始时间</th><th>年费结束时间</th><th>年费说明</th>
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="si-num si-ro">{money(calc.feeFloor)}</td>
                              <td className="si-num si-ro">{calc.isCustom ? '—' : money(calc.guide)}</td>
                              <td className="si-num"><input className="si-cell-ipt" type="number" placeholder="请输入" value={vessel.annualFee ?? ''} onChange={e => updateVessel(vessel.id, 'annualFee', e.target.value === '' ? '' : Number(e.target.value))} /></td>
                              <td className={'si-num si-calc' + (calc.gross < 0 ? ' si-neg' : '')}>{money(calc.gross)}</td>
                              <td><input className="si-ctl si-date-ipt" type="date" style={{ height: 32, fontSize: 14 }} value={vessel.annualFeeStart || ''} onChange={e => updateVessel(vessel.id, 'annualFeeStart', e.target.value)} /></td>
                              <td><input className="si-ctl si-date-ipt" type="date" style={{ height: 32, fontSize: 14 }} value={vessel.annualFeeEnd || ''} onChange={e => updateVessel(vessel.id, 'annualFeeEnd', e.target.value)} /></td>
                              <td><input className="si-cell-ipt" style={{ textAlign: 'left' }} placeholder="选填" value={vessel.annualFeeDesc || ''} onChange={e => updateVessel(vessel.id, 'annualFeeDesc', e.target.value)} /></td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      </>)}

                      {vis.service && (<>
                      {/* 服务报价 */}
                      <div className="si-sub-head">
                        <span className="si-sub-title si-req">服务报价</span>
                      </div>
                      <div className="si-tbl-wrap">
                        <table>
                          <colgroup><col /><col style={{ width: 150 }} /><col style={{ width: 150 }} /><col style={{ width: 150 }} /></colgroup>
                          <thead>
                            <tr><th>船舶名称</th><th>开始时间</th><th>结束时间</th><th className="si-num">服务报价</th></tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td><input className="si-cell-ipt" style={{ textAlign: 'left' }} placeholder="请输入船舶名称" value={vessel.vesselName || ''} onChange={e => updateVessel(vessel.id, 'vesselName', e.target.value)} /></td>
                              <td><input className="si-ctl si-date-ipt" type="date" style={{ height: 32, fontSize: 14 }} value={vessel.serviceStart || ''} onChange={e => updateVessel(vessel.id, 'serviceStart', e.target.value)} /></td>
                              <td><input className="si-ctl si-date-ipt" type="date" style={{ height: 32, fontSize: 14 }} value={vessel.serviceEnd || ''} onChange={e => updateVessel(vessel.id, 'serviceEnd', e.target.value)} /></td>
                              <td className="si-num"><input className="si-cell-ipt" type="number" min={0} placeholder="请输入" value={vessel.servicePrice ?? ''} onChange={e => updateVessel(vessel.id, 'servicePrice', e.target.value === '' ? '' : Number(e.target.value))} /></td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      </>)}

                      {!isMonitor && !isDuty && (<div className="si-grid3" style={{ marginTop: 20 }}>
                        {!isParts && (
                        <SiField label="船舶联系人" required>
                          <input className="si-ctl" placeholder="请输入联系人姓名" value={vessel.contact || ''} onChange={e => updateVessel(vessel.id, 'contact', e.target.value)} />
                        </SiField>
                        )}
                        {!isParts && (
                        <SiField label="联系方式" required>
                          <input className="si-ctl" placeholder="请输入手机号或座机" value={vessel.contactPhone || ''} onChange={e => updateVessel(vessel.id, 'contactPhone', e.target.value)} />
                        </SiField>
                        )}
                        {vis.platform && (
                        <SiField label="接入平台" required>
                          <Select mode="multiple" allowClear placeholder="请选择接入平台" style={{ width: '100%' }} value={vessel.platforms || []} onChange={vals => updateVessel(vessel.id, 'platforms', vals)} options={PLATFORMS.map(p => ({ label: p, value: p }))} />
                        </SiField>
                        )}
                        {vis.mail && (
                        <SiField label="邮寄地址" span={3}>
                          <textarea className="si-ctl" rows={1} style={{ minHeight: 34, height: 34 }} placeholder="选填，设备邮寄收货地址" value={vessel.mailAddress || ''} onChange={e => updateVessel(vessel.id, 'mailAddress', e.target.value)} />
                        </SiField>
                        )}
                      </div>)}
                    </div>
                  </div>
                );
              })
              )}
            </div>
          </div>

          {/* 底栏 */}
          <div className="si-m-foot">
            <button className="si-btn si-btn-default" onClick={() => setModalOpen(false)}>取消</button>
            <button className="si-btn si-btn-default" onClick={() => handleSave(false)}>保存草稿</button>
            <button className="si-btn si-btn-primary" onClick={() => handleSave(true)}>提交</button>
          </div>
        </div>
      </Modal>

      {/* 由报价单创建：选择报价单与船舶 */}
      <Modal title="由报价单创建" open={quotePickOpen} onCancel={() => setQuotePickOpen(false)} width={1240}
        footer={[
          <Button key="c" onClick={() => setQuotePickOpen(false)}>取消</Button>,
          <Button key="o" type="primary" onClick={confirmQuotePick}>确定</Button>,
        ]}>
        <div style={{ display: 'flex', gap: 20, minHeight: 320 }}>
          {/* 左侧：报价单列表（含业务类型标识） */}
          <div style={{ width: 460, flexShrink: 0, borderRight: '1px solid #f0f0f0', paddingRight: 16, display: 'flex', flexDirection: 'column' }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>报价单列表</div>
            <Input allowClear placeholder="搜索公司名称" value={quoteSearch} onChange={e => setQuoteSearch(e.target.value)} style={{ marginBottom: 10 }} />
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: 'calc(100vh - 300px)', minHeight: 420, paddingRight: 4 }}>
            {(() => {
              const shown = pickList.filter(p => !quoteSearch || (p.name || '').includes(quoteSearch));
              return shown.length === 0 ? (
                <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>{quoteSearch ? '无匹配的公司' : '暂无已通过的报价单'}</div>
              ) : shown.map(p => (
                <div key={p.key} onClick={() => { setPickKey(p.key); setPickVesselIds([]); }}
                  style={{ padding: '8px 10px', border: '1px solid ' + (pickKey === p.key ? '#1677ff' : '#f0f0f0'), borderRadius: 6, marginBottom: 6, cursor: 'pointer', background: pickKey === p.key ? '#e6f4ff' : '#fff' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Tag color={p.color} style={{ margin: 0 }}>{p.tag}</Tag>
                    <span style={{ fontWeight: 500, fontSize: 13 }}>{p.name} - {p.project}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 3 }}>
                    <span style={{ fontSize: 12, color: '#999' }}>{p.updater || '-'} · {p.time}</span>
                    <Tag color="green">审批通过</Tag>
                  </div>
                </div>
              ));
            })()}
            </div>
          </div>
          {/* 右侧：按业务类型适配 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {!picked ? (
              <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>请先选择左侧报价单</div>
            ) : picked.kind === 'quote' ? (
              <>
                <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>船舶列表（可多选船舶实施）</div>
                <Table size="small" rowKey="id" pagination={false} dataSource={picked.data.vessels || []}
                  rowSelection={{ selectedRowKeys: pickVesselIds, onChange: (ks) => setPickVesselIds(ks) }}
                  columns={[
                    { title: '船舶名称', dataIndex: 'vesselName', width: 110 },
                    { title: '产品名称', dataIndex: 'productName', ellipsis: true },
                    { title: '实施状态', width: 90, align: 'center', render: (_, v) => implementedNames.has(v.vesselName)
                      ? <span style={{ color: '#52c41a' }}>已实施</span> : <span style={{ color: '#ff4d4f' }}>未实施</span> },
                  ]} />
              </>
            ) : picked.biz === '值班室监控系统' ? (
              <>
                <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>产品列表（可勾选带入）</div>
                <Table size="small" rowKey="id" pagination={false} dataSource={[picked.data]}
                  rowSelection={{ selectedRowKeys: pickVesselIds, onChange: (ks) => setPickVesselIds(ks) }}
                  columns={[
                    { title: '产品名称', dataIndex: 'productName', ellipsis: true, render: v => v || '-' },
                    { title: '实施状态', width: 90, align: 'center', render: () => (list || []).some(r => r.quotationId === picked.data.id && r.implementationBiz === '值班室监控系统')
                      ? <span style={{ color: '#52c41a' }}>已实施</span> : <span style={{ color: '#ff4d4f' }}>未实施</span> },
                  ]} />
              </>
            ) : picked.biz === '代值班服务' ? (
              <>
                <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>服务报价（可多选）</div>
                <Table size="small" rowKey="id" pagination={false} dataSource={applyServiceRows(picked.data).filter(s => s.target)}
                  rowSelection={{ selectedRowKeys: pickVesselIds, onChange: (ks) => setPickVesselIds(ks) }}
                  columns={[
                    { title: '船舶名称', dataIndex: 'target', width: 140 },
                    { title: '开始时间', dataIndex: 'startDate', width: 120 },
                    { title: '结束时间', dataIndex: 'endDate', width: 120 },
                    { title: '服务报价', dataIndex: 'price', align: 'right' },
                  ]} />
              </>
            ) : (
              <>
                <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>设备/物料清单（可多选）</div>
                <Table size="small" rowKey="id" pagination={false} dataSource={picked.data.equipmentItems || []}
                  rowSelection={{ selectedRowKeys: pickVesselIds, onChange: (ks) => setPickVesselIds(ks) }}
                  columns={[
                    { title: '设备名称', dataIndex: 'name', ellipsis: true },
                    { title: '型号规格', dataIndex: 'model', width: 140, render: v => v || '-' },
                    { title: '数量', dataIndex: 'qty', width: 60, align: 'center' },
                    { title: '出厂价', dataIndex: 'factoryPrice', width: 90, align: 'right' },
                  ]} />
              </>
            )}
          </div>
        </div>
      </Modal>

      {/* 选择可选购设备（增配） */}
      <Modal title="选择可选购设备" open={equipPickOpen} onCancel={() => setEquipPickOpen(false)} width={860}
        okText="确认添加" cancelText="取消" onOk={confirmEquipPick}>
        <Table
          size="small" rowKey="id" dataSource={equipPickList}
          pagination={{ pageSize: 8 }}
          rowSelection={{ selectedRowKeys: equipPickSelected, onChange: (ks) => setEquipPickSelected(ks) }}
          columns={[
            { title: '配件名称', dataIndex: 'materialName', width: 150 },
            { title: '配件编码', dataIndex: 'materialCode', width: 100 },
            { title: '型号规格', dataIndex: 'model', width: 140, render: v => v || '-' },
            { title: '厂家简称', dataIndex: 'manufacturer', width: 110, render: v => v || '-' },
            { title: '出厂价', dataIndex: 'factoryPrice', width: 90, align: 'right' },
            { title: '销售指导价', dataIndex: 'guidePrice', width: 100, align: 'right' },
          ]}
        />
      </Modal>
      {/* 选择配件（配件：左侧选产品名称 → 右侧勾选该产品配件，对齐报价单配件销售） */}
      <Modal title="选择配件" open={matPickOpen} onOk={confirmMaterialPick} onCancel={() => setMatPickOpen(false)} width={1000} okText="确认添加" cancelText="取消">
        <div style={{ display: 'flex', gap: 16, minHeight: 380 }}>
          {/* 左侧：产品列表 */}
          <div style={{ width: 260, flexShrink: 0, borderRight: '1px solid #f0f0f0', paddingRight: 12, display: 'flex', flexDirection: 'column' }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>产品列表</div>
            <Input allowClear placeholder="搜索产品名称" value={matPickSearch} onChange={e => setMatPickSearch(e.target.value)} style={{ marginBottom: 10 }} />
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: 430, paddingRight: 4 }}>
            {(() => {
              const shown = (getData('quotationTemplates') || []).filter(t => t.status === '启用' && (!matPickSearch || (t.name || '').includes(matPickSearch)));
              return shown.length === 0 ? (
                <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>{matPickSearch ? '无匹配的产品' : '暂无可用产品'}</div>
              ) : shown.map(t => (
                <div key={t.id} onClick={() => { setMatPickProduct(t.name); setMatPickSelected([]); }}
                  style={{ padding: '8px 10px', border: '1px solid ' + (matPickProduct === t.name ? '#1677ff' : '#f0f0f0'), borderRadius: 6, marginBottom: 6, cursor: 'pointer', background: matPickProduct === t.name ? '#e6f4ff' : '#fff', fontSize: 13 }}>
                  {t.name}
                </div>
              ));
            })()}
            </div>
          </div>
          {/* 右侧：所选产品的配件列表（可多选） */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>配件列表（可多选）</div>
            {!matPickProduct ? (
              <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>请先在左侧选择产品名称</div>
            ) : (
              <Table size="small" rowKey="id" pagination={{ pageSize: 8 }} dataSource={matPickItems}
                rowSelection={{ selectedRowKeys: matPickSelected, onChange: (ks) => setMatPickSelected(ks) }}
                locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>该产品暂无可选配件（出厂价未填写的不显示）</span> }}
                columns={[
                  { title: '配件名称', dataIndex: 'materialName', width: 160 },
                  { title: '配件编码', dataIndex: 'materialCode', width: 110, render: v => v || '-' },
                  { title: '型号规格', dataIndex: 'model', width: 140, render: v => v || '-' },
                  { title: '出厂价', dataIndex: 'factoryPrice', width: 90, align: 'right', render: v => `¥${Number(v || 0).toFixed(2)}` },
                  { title: '销售指导价', dataIndex: 'guidePrice', width: 100, align: 'right', render: v => v ? `¥${Number(v).toFixed(2)}` : '-' },
                ]} />
            )}
          </div>
        </div>
      </Modal>

      {/* 船舶代值班委托（代值班服务：添加船舶） */}
      <Modal title="船舶代值班委托" open={dutyVesselOpen} onCancel={() => setDutyVesselOpen(false)} width={1200}
        footer={[
          <Button key="cancel" onClick={() => setDutyVesselOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" onClick={confirmDutyVessels}>提交</Button>,
        ]}>
        <div style={{ display: 'flex', gap: 12 }}>
          {/* 左栏：公司 + 搜索 + 船舶列表 */}
          <div style={{ width: 320, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Select size="small" value={dutyCompany || undefined} placeholder="请选择公司"
              onChange={v => { setDutyCompany(v); setDutyResults([]); }} style={{ width: '100%' }}>
              {dutyCompanies.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}
            </Select>
            <div style={{ display: 'flex', gap: 6 }}>
              <Input size="small" placeholder="搜索船舶" value={dutyKeyword}
                onChange={e => setDutyKeyword(e.target.value)} onPressEnter={searchDutyVessels} />
              <Button size="small" type="primary" icon={<SearchOutlined />} onClick={searchDutyVessels}>搜索</Button>
            </div>
            <Table size="small" rowKey="id" dataSource={dutyResults} pagination={false}
              locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>暂无数据</span> }}
              scroll={{ y: 450 }}
              columns={[{ title: '船舶名称', dataIndex: 'name' }]}
              onRow={(v) => ({ onClick: () => pickDutyVessel(v), style: { cursor: 'pointer' } })}
            />
          </div>
          {/* 右栏：委托周期设置 + 已选船舶列表 */}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, color: 'rgba(0,0,0,0.85)' }}>委托周期</span>
              <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>自</span>
              <DatePicker size="small" value={dutyStart ? dayjs(dutyStart) : null}
                onChange={d => setDutyStart(d ? d.format('YYYY-MM-DD') : '')} style={{ width: 130 }} />
              <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>至</span>
              <DatePicker size="small" value={dutyEnd ? dayjs(dutyEnd) : null}
                onChange={d => setDutyEnd(d ? d.format('YYYY-MM-DD') : '')} style={{ width: 130 }} />
              {[1, 2, 3].map(y => <Button key={y} size="small" onClick={() => applyDutyPeriod(y)}>{y}年</Button>)}
              <span style={{ flex: 1 }} />
              <Button size="small" danger onClick={() => setDutyPicked([])}>删除所有</Button>
            </div>
            <Table size="small" rowKey="id" dataSource={dutyPicked} pagination={false}
              locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>暂无数据</span> }}
              scroll={{ y: 450 }}
              columns={[
                { title: '序号', width: 60, align: 'center', render: (_, __, i) => i + 1 },
                { title: '船舶名称', dataIndex: 'name' },
                { title: '委托周期', render: (_, r) => (r.startDate && r.endDate) ? `${r.startDate} ~ ${r.endDate}` : (r.startDate || r.endDate || '-') },
                { title: '操作', width: 70, align: 'center', render: (_, r) =>
                  <Button type="link" size="small" danger onClick={() => setDutyPicked(dutyPicked.filter(p => p.id !== r.id))}>删除</Button> },
              ]}
            />
          </div>
        </div>
      </Modal>
    </Card>
  );
}

const tdLabel = { border: '1px solid #f0f0f0', padding: '10px 12px', fontWeight: 500, background: '#fafafa', width: '18%', fontSize: 13, textAlign: 'right' };
const tdValue = { border: '1px solid #f0f0f0', padding: '10px 12px', fontSize: 13, width: '32%' };
