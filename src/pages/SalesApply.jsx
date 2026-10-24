import { useEffect, useState } from 'react';
import { Table, Input, Button, Select, DatePicker, Modal, Space, message, InputNumber, Divider, Radio, Tooltip } from 'antd';
import {
  PlusOutlined, AppstoreOutlined, UploadOutlined, FileTextOutlined,
  FileProtectOutlined, SearchOutlined, QuestionCircleOutlined,
} from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

// 销售内容类型
const SALES_CONTENTS = ['值班室监控系统', '代值班服务', '配件销售', '定制项目'];
const SALES_COMPANIES = ['广州市航易信息科技有限公司', '广州航易科技', '贵港公司'];

// 报价说明（公共底部区块，只读说明）
const QUOTE_NOTES = [
  '设备总报价为含1个点增值税发票，含第一年服务年费；',
  '设备保修一年；',
  '安装之日起第二年每年收取数据服务年费；',
  '设备发票项目名称：“交通运输设备船载终端”；',
  '数据服务年费发票项目名称：“信息技术服务信息技术”；',
  '上述报价为值班室系统报价，有效期1个月。本报价对第三方保密。',
];

// 主题常量
const ACCENT = '#1677ff';
const BORDER = '#eef1f5';

// 销售内容类型
const genApplyNo = () => {
  const base = 'BJD' + dayjs().format('YYYYMMDD');
  const same = (getData('salesApplies') || []).filter(r => r.applyNo?.startsWith(base));
  return same.length === 0 ? base : `${base}${(same.length + 1).toString().padStart(2, '0')}`;
};

// ===== 通用小组件 =====
// 区块标题：序号徽章 + 标题 + 右侧操作区
function SectionTitle({ index, title, extra }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{
          width: 22, height: 22, borderRadius: 6, background: ACCENT, color: '#fff',
          fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        }}>{index}</span>
        <span style={{ fontSize: 14, fontWeight: 600, color: 'rgba(0,0,0,0.85)' }}>{title}</span>
      </div>
      {extra}
    </div>
  );
}

// 表单行：label + 控件（支持 tooltip 悬浮注释）
function FieldRow({ label, required, children, labelWidth = 84, tooltip }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      <span style={{
        flex: `0 0 ${labelWidth}px`, textAlign: 'right', color: 'rgba(0,0,0,0.65)',
        whiteSpace: 'nowrap', fontSize: 13,
      }}>
        {required && <span style={{ color: '#ff4d4f', marginRight: 2 }}>*</span>}{label}：
        {tooltip && (
          <Tooltip title={tooltip}>
            <QuestionCircleOutlined style={{ color: '#999', marginLeft: 2, cursor: 'help', fontSize: 12 }} />
          </Tooltip>
        )}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

// 卡片容器
function Card({ children, style }) {
  return (
    <div style={{
      background: '#fff', border: `1px solid ${BORDER}`, borderRadius: 10,
      padding: '12px 16px',
      boxShadow: '0 1px 2px rgba(16,24,40,0.04)', ...style,
    }}>{children}</div>
  );
}

export default function SalesApplyModal({ open, defaultType, onClose }) {
  const [editData, setEditData] = useState(null);
  const [isView, setIsView] = useState(false);

  // 打开弹窗时初始化新申请单
  useEffect(() => {
    if (open) {
      setIsView(false);
      setEditData({
        id: genId('SA'),
        applyNo: genApplyNo(),
        salesContent: defaultType || SALES_CONTENTS[0],
        projectName: '', customerName: '', applyDate: dayjs().format('YYYY-MM-DD'),
        customerContact: '', customerPhone: '', salesCompany: SALES_COMPANIES[0],
        equipmentItems: [], serviceItems: {}, otherFeeItems: [], productName: '',
        businessDesc: '', installMethod: '客户自装', acceptMethod: '', installFee: 0, materialFee: 0, installFeeScope: '',
        businessFee: 0, contracts: [],
        status: '草稿', updater: '当前用户', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      });
    }
  }, [open, defaultType]);

  const customerOptions = ['中远海运', '中交三航', '招商局集团', '长荣海运', '中海油服', ...(getData('salesApplies') || []).map(r => r.customerName)]
    .filter((v, i, arr) => v && arr.indexOf(v) === i);

  const updateEditData = (key, value) => setEditData(prev => ({ ...prev, [key]: value }));

  // ===== 报价说明（编辑模式点击条目可修改） =====
  const startEditNote = (i) => {
    const notes = editData?.quoteNotes || QUOTE_NOTES;
    setEditingNoteIndex(i);
    setEditingNoteValue(notes[i]);
  };
  const saveNote = () => {
    if (editingNoteIndex < 0) return;
    const notes = [...(editData?.quoteNotes || QUOTE_NOTES)];
    notes[editingNoteIndex] = editingNoteValue;
    updateEditData('quoteNotes', notes);
    setEditingNoteIndex(-1);
  };
  const cancelNote = () => setEditingNoteIndex(-1);

  // ===== 设备/项目报价 =====
  const [equipModalOpen, setEquipModalOpen] = useState(false);
  const [equipSelectedKeys, setEquipSelectedKeys] = useState([]);
  // 选择设备弹窗：先选产品名称，再勾选该产品内的配件
  const [equipPickProduct, setEquipPickProduct] = useState(null);
  const [equipPickSearch, setEquipPickSearch] = useState('');
  // 报价说明行内编辑状态
  const [editingNoteIndex, setEditingNoteIndex] = useState(-1);
  const [editingNoteValue, setEditingNoteValue] = useState('');

  const openEquipModal = () => {
    setEquipSelectedKeys([]);
    setEquipPickProduct(null);
    setEquipPickSearch('');
    setEquipModalOpen(true);
  };

  const confirmEquip = () => {
    if (!equipPickProduct) { message.warning('请先选择产品名称'); return; }
    if (equipSelectedKeys.length === 0) { message.warning('请至少选择一个配件'); return; }
    const items = equipPickItems.filter(i => equipSelectedKeys.includes(i.id)).map(mapTemplateItem);
    updateEditData('equipmentItems', [...(editData.equipmentItems || []), ...items]);
    setEquipModalOpen(false);
    message.success(`已添加 ${items.length} 个设备`);
  };

  const updateEquipItem = (eid, key, value) => {
    updateEditData('equipmentItems', (editData.equipmentItems || []).map(e => e.id === eid ? { ...e, [key]: value } : e));
  };
  const removeEquipItem = (eid) => updateEditData('equipmentItems', (editData.equipmentItems || []).filter(e => e.id !== eid));

  // ===== 报价模板（值班室监控系统：产品名称下拉选择模板自动带出设备，逻辑同整套销售） =====
  const [optionalModalOpen, setOptionalModalOpen] = useState(false);
  const [optionalItems, setOptionalItems] = useState([]);
  const [optionalSelectedKeys, setOptionalSelectedKeys] = useState([]);
  const quotationTemplates = getData('quotationTemplates') || [];
  // 当前所选产品的配件列表（出厂价已填写的才可选）
  const equipPickItems = (() => {
    const t = quotationTemplates.find(x => x.name === equipPickProduct);
    return t ? (t.items || []).filter(i => i.materialName && Number(i.factoryPrice) > 0) : [];
  })();
  // 模板 item → 设备行（对齐设备报价表格字段）
  const mapTemplateItem = (i) => ({
    id: genId('EQ'),
    name: i.materialName,
    model: i.model || '',
    qty: i.quantity || 1,
    factoryPrice: i.factoryPrice || 0,
    guidePrice: i.guidePrice || 0,
    price: i.guidePrice || 0,
    materialCode: i.materialCode || '',
  });
  // 当前所选模板（按产品名称匹配）及年费底价/销售指导价（全年）
  const currentTemplate = quotationTemplates.find(t => t.name === editData?.productName) || null;
  const annualFeeFloor = Number(currentTemplate?.annualFeeFloor) || 0;
  const annualFeeGuide = Number(currentTemplate?.annualFeeGuide) || 0;
  // 下拉选择模板：产品名称 = 模板名，设备表 = 模板必选（套装）设备（出厂价未填写的物料不带出）
  // 同时自动带出"数据服务年费"行：销售报价 = 模板年费销售指导价，公司底价 = 模板年费底价（不折算）
  const selectTemplate = (templateName) => {
    if (!templateName) {
      updateEditData('productName', '');
      updateEditData('equipmentItems', []);
      // 清空产品时移除自动带出的服务行（销售员手动添加的行保留）
      updateEditData('serviceItems', Object.fromEntries(
        Object.entries(editData.serviceItems || {}).map(([k, rows]) => [k, rows.filter(s => !s.autoFilled)])
      ));
      return;
    }
    const template = quotationTemplates.find(t => t.name === templateName);
    if (!template) return;
    const items = (template.items || [])
      .filter(i => i.isKit && Number(i.factoryPrice) > 0)
      .map(mapTemplateItem);
    updateEditData('productName', template.name);
    updateEditData('equipmentItems', items);
    // 自动带出/更新"数据服务年费"行
    const floor = Number(template.annualFeeFloor) || 0;
    const guide = Number(template.annualFeeGuide) || 0;
    const serviceRows = getServiceItems('船舶代值班服务');
    const autoRow = serviceRows.find(s => s.autoFilled);
    if (autoRow) {
      updateServiceRow(autoRow.id, { floorPrice: floor, guidePrice: guide, price: guide });
    } else {
      updateEditData('serviceItems', {
        ...(editData.serviceItems || {}),
        '船舶代值班服务': [...serviceRows, {
          id: genId('SV'),
          serviceType: '数据服务年费',
          name: '数据服务年费',
          startDate: '',
          endDate: '',
          price: guide,
          floorPrice: floor,
          guidePrice: guide,
          annualFeeDesc: '',
          autoFilled: true,
        }],
      });
    }
    message.success(`已带入 ${items.length} 个必选设备，并带出数据服务年费`);
  };
  // 增配：从当前模板的可选设备中选择追加
  const openOptionalModal = () => {
    if (!editData.productName) { message.warning('请先选择报价模板'); return; }
    const template = quotationTemplates.find(t => t.name === editData.productName);
    if (!template) { message.warning('未找到对应报价模板'); return; }
    const optionalList = (template.items || []).filter(i => !i.isKit && Number(i.factoryPrice) > 0).map(i => ({
      id: i.id,
      materialName: i.materialName,
      materialCode: i.materialCode || '',
      model: i.model || '',
      manufacturer: i.manufacturer || '',
      factoryPrice: i.factoryPrice || 0,
      guidePrice: i.guidePrice || 0,
    }));
    if (optionalList.length === 0) { message.info('该模板没有可选购设备'); return; }
    const existingCodes = new Set((editData.equipmentItems || []).map(a => a.materialCode));
    const available = optionalList.filter(i => !existingCodes.has(i.materialCode));
    if (available.length === 0) { message.info('所有可选设备已添加'); return; }
    setOptionalItems(available);
    setOptionalSelectedKeys([]);
    setOptionalModalOpen(true);
  };
  const confirmOptional = () => {
    if (optionalSelectedKeys.length === 0) { message.warning('请至少选择一个设备'); return; }
    const selected = optionalItems.filter(i => optionalSelectedKeys.includes(i.id));
    const newItems = selected.map(mapTemplateItem);
    updateEditData('equipmentItems', [...(editData.equipmentItems || []), ...newItems]);
    setOptionalModalOpen(false);
    message.success(`已添加 ${newItems.length} 个设备`);
  };

  // ===== 服务报价 =====
  const getServiceItems = (tabKey) => (editData.serviceItems?.[tabKey] || []);
  // 服务列表（值班室监控系统/配件销售用，无标签页）：合并所有分组行，新增统一存到首个分组
  const allServiceRows = () => Object.values(editData?.serviceItems || {}).flat();
  const addServiceRow = () => {
    updateEditData('serviceItems', {
      ...(editData.serviceItems || {}),
      '船舶代值班服务': [...getServiceItems('船舶代值班服务'), {
        id: genId('SV'),
        serviceType: '数据服务年费',
        name: '',
        startDate: '',
        endDate: '',
        price: annualFeeGuide || 0,
        floorPrice: annualFeeFloor,
        guidePrice: annualFeeGuide || 0,
        annualFeeDesc: '',
      }],
    });
  };
  const updateServiceRow = (sid, key, value) => {
    const patch = typeof key === 'object' ? key : { [key]: value };
    updateEditData('serviceItems', Object.fromEntries(
      Object.entries(editData.serviceItems || {}).map(([k, rows]) => [k, rows.map(s => s.id === sid ? { ...s, ...patch } : s)])
    ));
  };
  const removeServiceRow = (sid) => {
    updateEditData('serviceItems', Object.fromEntries(
      Object.entries(editData.serviceItems || {}).map(([k, rows]) => [k, rows.filter(s => s.id !== sid)])
    ));
  };
  // 按分组更新/删除（代值班服务单表用）
  const updateServiceItem = (tabKey, sid, key, value) => {
    updateEditData('serviceItems', {
      ...(editData.serviceItems || {}),
      [tabKey]: getServiceItems(tabKey).map(s => s.id === sid ? { ...s, [key]: value } : s),
    });
  };
  const removeServiceItem = (tabKey, sid) => {
    updateEditData('serviceItems', { ...(editData.serviceItems || {}), [tabKey]: getServiceItems(tabKey).filter(s => s.id !== sid) });
  };

  // ===== 添加船舶（船舶代值班委托弹窗） =====
  const [vesselModalOpen, setVesselModalOpen] = useState(false);
  const [vesselCompany, setVesselCompany] = useState('');
  const [vesselKeyword, setVesselKeyword] = useState('');
  const [vesselResults, setVesselResults] = useState([]);
  const [vesselPicked, setVesselPicked] = useState([]); // {id, name, startDate, endDate}
  const [vesselStart, setVesselStart] = useState('');
  const [vesselEnd, setVesselEnd] = useState('');
  const allVessels = (getData('salesQuotations') || []).flatMap(q =>
    (q.vessels || []).filter(v => v.vesselName).map(v => ({
      id: v.id,
      name: v.vesselName,
      customer: q.customerName || '-',
      product: v.productName || '-',
    }))
  );
  const vesselCompanies = [...new Set(allVessels.map(v => v.customer).filter(Boolean))];

  const openVesselModal = () => {
    setVesselCompany(vesselCompanies[0] || '');
    setVesselKeyword('');
    setVesselResults([]);
    setVesselPicked([]);
    setVesselStart('');
    setVesselEnd('');
    setVesselModalOpen(true);
  };
  // 左侧搜索：按公司 + 关键词过滤
  const searchVessels = () => {
    const kw = vesselKeyword.trim();
    setVesselResults(allVessels.filter(v =>
      (!vesselCompany || v.customer === vesselCompany) && (!kw || v.name.includes(kw))
    ));
  };
  // 点击左侧船舶行 → 加入右侧列表（委托周期取当前设置）
  const pickVessel = (v) => {
    if (vesselPicked.some(p => p.id === v.id)) { message.warning('该船舶已在列表中'); return; }
    setVesselPicked([...vesselPicked, { id: v.id, name: v.name, startDate: vesselStart, endDate: vesselEnd }]);
  };
  // 委托周期快捷按钮：开始=当天，结束=当天+N年-1天
  const applyVesselPeriod = (years) => {
    setVesselStart(dayjs().format('YYYY-MM-DD'));
    setVesselEnd(dayjs().add(years, 'year').subtract(1, 'day').format('YYYY-MM-DD'));
  };
  const confirmVessels = () => {
    if (vesselPicked.length === 0) { message.warning('请至少选择一艘船舶'); return; }
    const items = vesselPicked.map(p => ({ id: genId('SV'), target: p.name, startDate: p.startDate, endDate: p.endDate, price: 0, qty: 1 }));
    updateEditData('serviceItems', {
      ...(editData.serviceItems || {}),
      '船舶代值班服务': [...getServiceItems('船舶代值班服务'), ...items],
    });
    setVesselModalOpen(false);
    message.success(`已添加 ${items.length} 艘船舶`);
  };

  // ===== 合同管理 =====
  const addContract = () => updateEditData('contracts', [...(editData.contracts || []), { id: genId('C'), name: '' }]);
  const updateContract = (cid, key, value) => updateEditData('contracts', (editData.contracts || []).map(c => c.id === cid ? { ...c, [key]: value } : c));
  const removeContract = (cid) => updateEditData('contracts', (editData.contracts || []).filter(c => c.id !== cid));

  // ===== 保存/提交 =====
  const persist = (status) => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const listNow = getData('salesApplies') || [];
    // 持久化实际销售额（总报价−业务费），供实施单带出后计算成交明细折扣系数 k
    const updated = { ...editData, status, updateTime: now, actualPrice: actualPrice() };
    const existIdx = listNow.findIndex(x => x.id === updated.id);
    const newList = existIdx >= 0 ? [...listNow.slice(0, existIdx), updated, ...listNow.slice(existIdx + 1)] : [...listNow, updated];
    setData('salesApplies', newList);
    return updated;
  };

  const handleSaveDraft = () => {
    if (!editData.projectName) { message.warning('请填写项目名称'); return; }
    persist('草稿');
    message.success('草稿已保存');
    onClose();
  };

  const handleSubmitCountersign = () => {
    if (!editData.customerName) { message.warning('请填写客户单位'); return; }
    persist('会签中');
    message.success('已提交施工部门会签');
    onClose();
  };

  const handleSubmitApproval = () => {
    if (!editData.projectName) { message.warning('请填写项目名称'); return; }
    if (!editData.customerName) { message.warning('请填写客户单位'); return; }
    const updated = persist('待总经理审批');
    // 写入审批池
    const approvals = getData('approvalPool') || [];
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const newApproval = {
      id: genId('AP'),
      approvalNo: 'SP' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      bizType: '产品销售申请审批',
      bizId: updated.id,
      summary: `${updated.salesContent || ''}-${updated.customerName || '未知客户'}-${updated.projectName || '未命名项目'}`,
      applicant: updated.updater || '当前用户',
      submitTime: now,
      status: '待审批',
      approver: '',
      approveTime: '',
      approveRemark: '',
    };
    setData('approvalPool', [...approvals, newApproval]);
    message.success('已提交公司领导审批，进入审批池');
    onClose();
  };

  // ===== 合计 =====
  // 安装费列支为公司包时，安装费不计入报价（项目毛利不计算安装费报价和成本）
  const installFeeInQuote = () => (editData?.installFeeScope === '公司包' ? 0 : (Number(editData?.installFee) || 0));
  const equipmentTotal = () => (editData?.equipmentItems || []).reduce((s, e) => s + ((e.qty || 0) * (e.price || 0)), 0);
  const otherFeeTotal = () => (editData?.otherFeeItems || []).reduce((s, f) => s + ((f.qty || 0) * (f.price || 0)), 0);
  const serviceTotal = () => Object.values(editData?.serviceItems || {}).flat().reduce((s, x) => s + ((x.price || 0) * (x.qty || 1)), 0);
  const quoteTotal = () => equipmentTotal() + otherFeeTotal() + serviceTotal() + installFeeInQuote() + (Number(editData?.materialFee) || 0);
  const actualPrice = () => Math.max(quoteTotal() - (editData?.businessFee || 0), 0);

  // ===== 设备明细表格（名称/配置/数量/出厂价/销售指导价/本次销售报价/合计） =====
  const renderEquipTable = (rows, onChange, onRemove) => (
    <Table size="small" pagination={false} rowKey="id" dataSource={rows}
      locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>暂无数据</span> }}
      columns={[
        { title: '名称', dataIndex: 'name', width: 170, render: (v, r) => isView ? (v || '-') : <Input size="small" value={v} placeholder="请输入名称" onChange={e => onChange(r.id, 'name', e.target.value)} /> },
        { title: '配置', dataIndex: 'model', width: 120, render: v => v || '-' },
        { title: '数量', dataIndex: 'qty', width: 70, align: 'center', render: (v, r) => isView ? v : <InputNumber size="small" min={1} value={v} onChange={val => onChange(r.id, 'qty', val || 1)} style={{ width: 64 }} /> },
        { title: '出厂价', dataIndex: 'factoryPrice', width: 100, align: 'right', render: v => `¥${Number(v || 0).toFixed(2)}` },
        { title: '销售指导价', dataIndex: 'guidePrice', width: 110, align: 'right', render: v => `¥${Number(v || 0).toFixed(2)}` },
        { title: '本次销售报价', dataIndex: 'price', width: 130, align: 'right', render: (v, r) => isView ? `¥${Number(v || 0).toFixed(2)}` : <InputNumber size="small" min={0} value={v} onChange={val => onChange(r.id, 'price', val || 0)} style={{ width: 115 }} /> },
        { title: '合计', width: 110, align: 'right', render: (_, r) => <span style={{ color: 'rgba(0,0,0,0.75)' }}>¥{((r.qty || 0) * (r.price || 0)).toFixed(2)}</span> },
        ...(isView ? [] : [{ title: '操作', width: 60, align: 'center', render: (_, r) => <Button type="link" size="small" danger onClick={() => onRemove(r.id)}>删除</Button> }]),
      ]}
      summary={() => rows.length > 0 && (
        <Table.Summary.Row>
          <Table.Summary.Cell index={0} colSpan={7} align="right">
            <span style={{ color: 'rgba(0,0,0,0.65)' }}>合计：</span>
            <b style={{ color: ACCENT }}>¥{rows.reduce((s, r) => s + ((r.qty || 0) * (r.price || 0)), 0).toFixed(2)}</b>
          </Table.Summary.Cell>
          {!isView && <Table.Summary.Cell index={1}></Table.Summary.Cell>}
        </Table.Summary.Row>
      )}
    />
  );

  // ===== 服务明细小表格（船舶名称/开始时间/结束时间/服务单价；代值班服务单表与设备类标签页共用） =====
  const renderServiceTable = (rows, onChange, onRemove) => (
    <Table size="small" pagination={false} rowKey="id" dataSource={rows}
      locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>暂无数据</span> }}
      columns={[
        { title: '船舶名称', dataIndex: 'target', width: 150, render: (v) => v || '-' },
        { title: '开始时间', dataIndex: 'startDate', width: 130, render: (v, r) => isView ? (v || '-') : <DatePicker size="small" value={v ? dayjs(v) : null} onChange={d => onChange(r.id, 'startDate', d ? d.format('YYYY-MM-DD') : '')} style={{ width: '100%' }} /> },
        { title: '结束时间', dataIndex: 'endDate', width: 130, render: (v, r) => isView ? (v || '-') : <DatePicker size="small" value={v ? dayjs(v) : null} onChange={d => onChange(r.id, 'endDate', d ? d.format('YYYY-MM-DD') : '')} style={{ width: '100%' }} /> },
        { title: '服务报价', dataIndex: 'price', width: 130, render: (v, r) => isView ? `¥${Number(v || 0).toFixed(2)}` : <InputNumber size="small" min={0} value={v} onChange={val => onChange(r.id, 'price', val || 0)} style={{ width: 110 }} /> },
        ...(isView ? [] : [{ title: '操作', width: 60, align: 'center', render: (_, r) => <Button type="link" size="small" danger onClick={() => onRemove(r.id)}>删除</Button> }]),
      ]}
    />
  );

  // 服务列表（值班室监控系统 / 配件销售用，服务类型/服务项目/开始时间/结束时间/服务单价（元/年）/毛利/毛利率，全部可编辑；底价固定取模板全年底价）
  const renderServiceList = (rows, onChange, onRemove) => {
    // 值班室监控系统：列结构对齐整套销售年费表（公司底价/指导价/销售报价/年费说明）；配件销售保持旧结构
    const isMonitor = editData?.salesContent === '值班室监控系统';
    return (
      <Table size="small" pagination={false} rowKey="id" dataSource={rows} scroll={{ x: isMonitor ? 1180 : 930 }}
        locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>暂无数据</span> }}
        columns={[
          { title: '服务类型', dataIndex: 'serviceType', width: 120, render: (v, r) => isView ? (v || '-') : <Select size="small" value={v || undefined} placeholder="请选择服务类型" onChange={val => {
            const isAnnual = val === '数据服务年费';
            onChange(r.id, { serviceType: val, floorPrice: isAnnual ? annualFeeFloor : 0, ...(isMonitor ? { guidePrice: isAnnual ? annualFeeGuide : 0 } : {}) });
          }} style={{ width: '100%' }}>
            <Select.Option value="数据服务年费">数据服务年费</Select.Option>
          </Select> },
          { title: '服务项目', dataIndex: 'name', width: 160, render: (v, r) => isView ? (v || '-') : <Input size="small" value={v} placeholder="请输入服务项目" onChange={e => onChange(r.id, 'name', e.target.value)} /> },
          { title: '开始时间', dataIndex: 'startDate', width: 120, render: (v, r) => isView ? (v || '-') : <DatePicker size="small" value={v ? dayjs(v) : null} onChange={d => onChange(r.id, 'startDate', d ? d.format('YYYY-MM-DD') : '')} style={{ width: '100%' }} /> },
          { title: '结束时间', dataIndex: 'endDate', width: 120, render: (v, r) => isView ? (v || '-') : <DatePicker size="small" value={v ? dayjs(v) : null} onChange={d => onChange(r.id, 'endDate', d ? d.format('YYYY-MM-DD') : '')} style={{ width: '100%' }} /> },
          ...(isMonitor ? [
            { title: '公司底价', width: 95, align: 'right', render: (_, r) => r.serviceType === '数据服务年费' && r.floorPrice ? `¥${Number(r.floorPrice).toFixed(2)}` : '-' },
            { title: '指导价', width: 95, align: 'right', render: (_, r) => r.serviceType === '数据服务年费' && r.guidePrice ? `¥${Number(r.guidePrice).toFixed(2)}` : '-' },
          ] : []),
          { title: isMonitor ? '销售报价' : '服务单价（元/年）', dataIndex: 'price', width: 120, render: (v, r) => isView ? `¥${Number(v || 0).toFixed(2)}` : <InputNumber size="small" min={0} value={v} onChange={val => onChange(r.id, 'price', val || 0)} style={{ width: 100 }} /> },
          { title: '毛利', width: 90, align: 'right', render: (_, r) => {
            const g = (Number(r.price) || 0) - (Number(r.floorPrice) || 0);
            return <span style={{ color: g >= 0 ? '#52c41a' : '#ff4d4f' }}>¥{g.toFixed(2)}</span>;
          } },
          { title: '毛利率', width: 80, align: 'right', render: (_, r) => {
            const p = Number(r.price) || 0;
            const g = p - (Number(r.floorPrice) || 0);
            const rate = p > 0 ? Math.round((g / p) * 10000) / 100 : 0;
            return <span style={{ color: g >= 0 ? '#52c41a' : '#ff4d4f' }}>{rate}%</span>;
          } },
          ...(isMonitor ? [
            { title: '年费说明', render: (v, r) => isView ? (r.annualFeeDesc || '-') : <Input size="small" value={r.annualFeeDesc} placeholder="请输入年费说明" onChange={e => onChange(r.id, 'annualFeeDesc', e.target.value)} /> },
          ] : []),
          ...(isView ? [] : [{ title: '操作', width: 60, align: 'center', render: (_, r) => <Button type="link" size="small" danger onClick={() => onRemove(r.id)}>删除</Button> }]),
        ]}
      />
    );
  };

  // 基础字段（项目名称/客户单位/日期/联系人/电话/销售公司）
  const renderBaseFields = () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px 16px' }}>
      <FieldRow label="项目名称" required><Input value={editData.projectName} onChange={e => updateEditData('projectName', e.target.value)} disabled={isView} placeholder="请输入项目名称" /></FieldRow>
      <FieldRow label="客户单位" required><Select showSearch allowClear placeholder="请选择或输入" value={editData.customerName} onChange={v => updateEditData('customerName', v)} disabled={isView} style={{ width: '100%' }}>{customerOptions.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}</Select></FieldRow>
      <FieldRow label="日期">{isView ? editData.applyDate : <DatePicker value={editData.applyDate ? dayjs(editData.applyDate) : null} onChange={d => updateEditData('applyDate', d ? d.format('YYYY-MM-DD') : '')} style={{ width: '100%' }} />}</FieldRow>
      <FieldRow label="客户联系人"><Input value={editData.customerContact} onChange={e => updateEditData('customerContact', e.target.value)} disabled={isView} placeholder="请输入联系人" /></FieldRow>
      <FieldRow label="客户联系电话"><Input value={editData.customerPhone} onChange={e => updateEditData('customerPhone', e.target.value)} disabled={isView} placeholder="请输入联系电话" /></FieldRow>
      <FieldRow label="销售公司"><Select value={editData.salesCompany} onChange={v => updateEditData('salesCompany', v)} disabled={isView} style={{ width: '100%' }}>{SALES_COMPANIES.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}</Select></FieldRow>
    </div>
  );

  // 报价单字段（值班室监控系统 / 配件销售用，3列：客户联系人/客户联系电话/销售公司）
  const renderQuoteFields = () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '6px 16px' }}>
      <FieldRow label="项目名称" required><Input value={editData.projectName} onChange={e => updateEditData('projectName', e.target.value)} disabled={isView} placeholder="请输入项目名称" /></FieldRow>
      <FieldRow label="客户单位" required><Select showSearch allowClear placeholder="请选择客户单位" value={editData.customerName} onChange={v => updateEditData('customerName', v)} disabled={isView} style={{ width: '100%' }}>{customerOptions.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}</Select></FieldRow>
      <FieldRow label="日期">{isView ? editData.applyDate : <DatePicker value={editData.applyDate ? dayjs(editData.applyDate) : null} onChange={d => updateEditData('applyDate', d ? d.format('YYYY-MM-DD') : '')} style={{ width: '100%' }} />}</FieldRow>
      <FieldRow label="客户联系人"><Input value={editData.customerContact} onChange={e => updateEditData('customerContact', e.target.value)} disabled={isView} placeholder="请输入联系人" /></FieldRow>
      <FieldRow label="客户联系电话"><Input value={editData.customerPhone} onChange={e => updateEditData('customerPhone', e.target.value)} disabled={isView} placeholder="请输入联系电话" /></FieldRow>
      <FieldRow label="销售公司"><Select value={editData.salesCompany} onChange={v => updateEditData('salesCompany', v)} disabled={isView} style={{ width: '100%' }}>{SALES_COMPANIES.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}</Select></FieldRow>
    </div>
  );

  // 销售内容选择行（与各类型第一个区域合并展示）
  const renderSalesContentBar = () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', paddingBottom: 10 }}>
      <span style={{ fontSize: 13, color: 'rgba(0,0,0,0.65)', flexShrink: 0 }}>
        <span style={{ color: '#ff4d4f', marginRight: 2 }}>*</span>销售内容
      </span>
      <Radio.Group
        optionType="button"
        buttonStyle="solid"
        value={editData?.salesContent}
        onChange={e => updateEditData('salesContent', e.target.value)}
        disabled={isView}
        options={SALES_CONTENTS}
      />
    </div>
  );

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={1440}
      footer={null}
      destroyOnClose
      styles={{
        body: { padding: '0 20px', maxHeight: '76vh', overflowY: 'auto', background: '#f5f7fa' },
        header: { marginBottom: 0 },
      }}
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ width: 4, height: 16, background: ACCENT, borderRadius: 2, display: 'inline-block' }} />
          <span style={{ fontWeight: 600 }}>产品销售申请</span>
          {editData && (
            <span style={{ fontSize: 12, fontWeight: 400, color: 'rgba(0,0,0,0.45)', background: '#f0f2f5', borderRadius: 4, padding: '1px 8px' }}>
              编号 {editData.applyNo}
            </span>
          )}
        </div>
      }
    >
      <div style={{ padding: '10px 0 6px' }}>
        <div style={{ display: 'flex', gap: 12 }}>
        {/* 左栏：销售内容 + 各类型表单 + 报价说明 */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
        {/* 各类型子表单（销售内容选择与第一个区域合并为同一张卡片） */}
        {editData?.salesContent === '代值班服务' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Card>
              {renderSalesContentBar()}
              <Divider style={{ margin: '0 0 10px' }} />
              {renderBaseFields()}
            </Card>
            <Card>
              <SectionTitle index="1" title={
                <span>服务报价 <span style={{ fontSize: 12, fontWeight: 400, color: 'rgba(0,0,0,0.45)' }}>（公司代值班服务底价：9000元/年/船）</span></span>
              } extra={
                !isView && <Button size="small" type="primary" icon={<PlusOutlined />} onClick={openVesselModal}>添加船舶</Button>
              } />
              {renderServiceTable(
                getServiceItems('船舶代值班服务'),
                (sid, k, v) => updateServiceItem('船舶代值班服务', sid, k, v),
                (sid) => removeServiceItem('船舶代值班服务', sid)
              )}
            </Card>
          </div>
        )}

        {/* 值班室监控系统 / 配件销售 专属表单（结构与代值班服务对齐：销售内容+报价单字段 → 设备报价 → 服务报价） */}
        {['值班室监控系统', '配件销售'].includes(editData?.salesContent) && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Card>
              {renderSalesContentBar()}
              <Divider style={{ margin: '0 0 10px' }} />
              {renderQuoteFields()}
            </Card>

            <Card>
              <SectionTitle index="1" title="设备报价" extra={
                !isView && (editData.salesContent === '值班室监控系统'
                  ? (editData.productName && <Button size="small" icon={<PlusOutlined />} onClick={openOptionalModal}>增配</Button>)
                  : <Button size="small" type="primary" icon={<AppstoreOutlined />} onClick={openEquipModal}>选择设备</Button>
                )
              } />
              {/* 产品名称（值班室监控系统，安装方式左边同一行） + 安装方式/验收方式（表格上方） */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 8 }}>
                {editData.salesContent === '值班室监控系统' && (
                  <FieldRow label="产品名称">
                    <Select
                      showSearch
                      allowClear
                      placeholder="请选择报价模板"
                      value={editData.productName || undefined}
                      onChange={selectTemplate}
                      disabled={isView}
                      style={{ width: 200 }}
                      optionFilterProp="label"
                      options={quotationTemplates.filter(t => t.status === '启用' && t.type !== 'custom').sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || '')).map(t => ({ value: t.name, label: t.name }))}
                    />
                  </FieldRow>
                )}
                <FieldRow label="安装方式">
                  <Select value={editData.installMethod} onChange={v => updateEditData('installMethod', v)} disabled={isView} style={{ width: 180 }}>
                    <Select.Option value="航易安装">航易安装</Select.Option>
                    <Select.Option value="客户自装">客户自装</Select.Option>
                  </Select>
                </FieldRow>
                <FieldRow label="验收方式">
                  <Select value={editData.acceptMethod || undefined} onChange={v => updateEditData('acceptMethod', v)} disabled={isView} placeholder="请选择验收方式" style={{ width: 180 }}>
                    <Select.Option value="远程验收">远程验收</Select.Option>
                    <Select.Option value="现场验收">现场验收</Select.Option>
                  </Select>
                </FieldRow>
              </div>
              {/* 安装费/安装费列支/耗材费（表格上方，航易安装时显示） */}
              {editData.installMethod === '航易安装' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginBottom: 8 }}>
                  <FieldRow label="安装费">
                    {isView
                      ? <span>{(Number(editData.installFee) || 0).toFixed(2)} 元</span>
                      : <InputNumber value={editData.installFee} onChange={v => updateEditData('installFee', v || 0)} addonAfter="元" style={{ width: 140 }} />}
                  </FieldRow>
                  <FieldRow
                    label="安装费列支"
                    tooltip={<span>公司包：实施安装的盈亏由公司承担，不计入项目毛利和销售提成。<br />本项目包：实施安装的盈亏由本项目承担，计入项目毛利和销售提成。</span>}
                  >
                    {isView
                      ? <span>{editData.installFeeScope || '-'}</span>
                      : <Select value={editData.installFeeScope || undefined} onChange={v => updateEditData('installFeeScope', v)} placeholder="请选择" style={{ width: 180 }}>
                        <Select.Option value="公司包">公司包</Select.Option>
                        <Select.Option value="本项目包">本项目包</Select.Option>
                      </Select>}
                  </FieldRow>
                  <FieldRow label="耗材费">
                    {isView
                      ? <span>{(Number(editData.materialFee) || 0).toFixed(2)} 元</span>
                      : <InputNumber value={editData.materialFee} onChange={v => updateEditData('materialFee', v || 0)} addonAfter="元" style={{ width: 140 }} />}
                  </FieldRow>
                </div>
              )}
              {renderEquipTable(editData.equipmentItems || [], updateEquipItem, removeEquipItem)}
            </Card>

            {editData.salesContent === '值班室监控系统' && <Card>
              <SectionTitle index="2" title="服务报价" />
              {renderServiceList(allServiceRows(), updateServiceRow, removeServiceRow)}
            </Card>}
          </div>
        )}

        {/* 定制项目专属表单 */}
        {editData?.salesContent === '定制项目' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Card>
              {renderSalesContentBar()}
              <Divider style={{ margin: '0 0 10px' }} />
              <SectionTitle index="1" title="业务信息" />
              <FieldRow label="业务描述">
                <Input.TextArea rows={2} placeholder="请输入业务描述" value={editData.businessDesc} onChange={e => updateEditData('businessDesc', e.target.value)} disabled={isView} />
              </FieldRow>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px 16px', marginTop: 6 }}>
                <FieldRow label="客户单位" required><Select showSearch allowClear placeholder="请选择客户单位" value={editData.customerName} onChange={v => updateEditData('customerName', v)} disabled={isView} style={{ width: '100%' }}>{customerOptions.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}</Select></FieldRow>
                <FieldRow label="销售公司"><Select value={editData.salesCompany} onChange={v => updateEditData('salesCompany', v)} disabled={isView} style={{ width: '100%' }}>{SALES_COMPANIES.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}</Select></FieldRow>
              </div>
            </Card>
            <Card>
              <SectionTitle index="2" title="项目合同" extra={
                !isView && (editData.contracts || []).length > 0 && <Space size={4}>
                  <Button size="small" type="link" danger style={{ padding: 0 }}>删除</Button>
                  <Button size="small" type="link" style={{ padding: 0 }}>下载</Button>
                </Space>
              } />
              <div style={{ width: 110, height: 110, color: '#c0c4cc', textAlign: 'center', border: '1px dashed #e5e8ee', borderRadius: 8, fontSize: 12, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <FileTextOutlined style={{ fontSize: 22 }} />
                <span>未创建合同</span>
                {!isView && <Button size="small" type="primary" icon={<UploadOutlined />}>上传文件</Button>}
              </div>
            </Card>
          </div>
        )}

        {editData && editData.salesContent !== '定制项目' && (
          <>
            {/* 报价说明（左栏底部，编辑模式点击条目可修改） */}
            <Card>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>报价说明</div>
              <ol style={{ margin: 0, paddingLeft: 20, color: 'rgba(0,0,0,0.55)', fontSize: 12, lineHeight: 1.7 }}>
                {(editData.quoteNotes || QUOTE_NOTES).map((n, i) => (
                  <li key={i} style={{ cursor: isView ? 'default' : 'text' }}>
                    {!isView && editingNoteIndex === i ? (
                      <Input size="small" autoFocus value={editingNoteValue}
                        onChange={e => setEditingNoteValue(e.target.value)}
                        onBlur={saveNote} onPressEnter={saveNote}
                        onKeyDown={e => { if (e.key === 'Escape') cancelNote(); }} />
                    ) : (
                      <span onClick={() => !isView && startEditNote(i)}>{n}</span>
                    )}
                  </li>
                ))}
              </ol>
            </Card>
          </>
        )}

        {/* 操作按钮（定制项目：左侧底部，单栏布局） */}
        {editData?.salesContent === '定制项目' && !isView && (
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button type="primary" size="large" onClick={handleSubmitApproval}>直接提交领导审批</Button>
            <Button size="large" style={{ background: '#52c41a', borderColor: '#52c41a', color: '#fff' }} onClick={handleSaveDraft}>保存草稿</Button>
            <Button size="large" style={{ background: '#fa8c16', borderColor: '#fa8c16', color: '#fff' }} onClick={handleSubmitCountersign}>提交会签</Button>
            <Button size="large" onClick={onClose}>取消</Button>
          </div>
        )}
        </div>

        {/* 右栏：项目合同 + 报价汇总 + 操作按钮（定制项目单栏布局，不显示右栏） */}
        {editData && editData.salesContent !== '定制项目' && (
          <div style={{ width: 320, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {/* 项目合同（定制项目已在表单内展示，不重复） */}
            {editData.salesContent !== '定制项目' && (
              <Card>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 600 }}>项目合同</span>
                  {!isView && <Space size={4}>
                    <Button size="small" type="primary" icon={<PlusOutlined />} onClick={addContract}>创建</Button>
                    {(editData.contracts || []).length > 0 && <>
                      <Button size="small">编辑</Button>
                      <Button size="small">删除</Button>
                      <Button size="small">下载</Button>
                    </>}
                  </Space>}
                </div>
                {(editData.contracts || []).length === 0
                  ? <div style={{ color: '#c0c4cc', textAlign: 'center', padding: 12, border: '1px dashed #e5e8ee', borderRadius: 8, fontSize: 13 }}>
                      <FileProtectOutlined style={{ fontSize: 18, marginBottom: 4, display: 'block' }} />未创建
                    </div>
                  : (editData.contracts || []).map(c => (
                    <div key={c.id} style={{ padding: '8px 12px', background: '#fafafa', border: `1px solid ${BORDER}`, borderRadius: 8, marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      {isView ? <span>{c.name}</span> : <Input size="small" value={c.name} onChange={e => updateContract(c.id, 'name', e.target.value)} style={{ width: 200 }} placeholder="合同名称" />}
                      {!isView && <Button type="link" size="small" danger onClick={() => removeContract(c.id)}>删除</Button>}
                    </div>
                  ))}
              </Card>
            )}

            {/* 报价汇总（含业务费，定制项目不展示） */}
            {editData.salesContent !== '定制项目' && <Card style={{ flex: 1 }}>
              <div style={{ background: ACCENT, color: '#fff', textAlign: 'center', padding: '8px 0', borderRadius: 6, marginBottom: 12, fontSize: 15, fontWeight: 600, letterSpacing: 1 }}>报价汇总</div>
              {[
                ['设备/项目报价', equipmentTotal()],
                ['其它费用', otherFeeTotal()],
                ...(editData.salesContent !== '配件销售' ? [['服务报价', serviceTotal()]] : []),
                ...(['值班室监控系统', '配件销售'].includes(editData.salesContent)
                  ? [['安装费', installFeeInQuote()], ['耗材费', Number(editData.materialFee) || 0]]
                  : []),
              ].map(([label, val]) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13 }}>
                  <span style={{ color: 'rgba(0,0,0,0.55)' }}>{label}</span>
                  <span>¥{Number(val).toFixed(2)}</span>
                </div>
              ))}
              <Divider style={{ margin: '8px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontSize: 13 }}>
                <span style={{ color: 'rgba(0,0,0,0.55)' }}>业务费</span>
                {isView
                  ? <span style={{ color: '#fa8c16' }}>¥{Number(editData.businessFee || 0).toFixed(2)}</span>
                  : <InputNumber size="small" value={editData.businessFee} onChange={v => updateEditData('businessFee', v || 0)} style={{ width: 110 }} prefix="¥" />}
              </div>
              <div style={{ fontSize: 11, color: '#999', marginBottom: 10 }}>注：业务费用不对外显示，仅公司两位领导审批时可见。</div>
              <div style={{ background: '#f0f5ff', padding: 10, borderRadius: 6 }}>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 2 }}>实际报价（总报价 − 业务费）</div>
                <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT, textAlign: 'right' }}>¥{actualPrice().toFixed(2)}</div>
              </div>
            </Card>}

            {/* 操作按钮 */}
            {!isView && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <Button type="primary" block size="large" onClick={handleSubmitApproval}>直接提交领导审批</Button>
                <Button block size="large" style={{ background: '#52c41a', borderColor: '#52c41a', color: '#fff' }} onClick={handleSaveDraft}>保存草稿</Button>
                {editData.salesContent === '定制项目' && (
                  <Button block size="large" style={{ background: '#fa8c16', borderColor: '#fa8c16', color: '#fff' }} onClick={handleSubmitCountersign}>提交会签</Button>
                )}
                <Button block size="large" onClick={onClose}>取消</Button>
              </div>
            )}
          </div>
        )}
        </div>
      </div>

      {/* 选择设备弹窗（配件销售：左侧选产品名称 → 右侧勾选该产品配件） */}
      <Modal title="选择设备" open={equipModalOpen} onOk={confirmEquip} onCancel={() => setEquipModalOpen(false)} width={1000} okText="确认添加" cancelText="取消">
        <div style={{ display: 'flex', gap: 16, minHeight: 380 }}>
          {/* 左侧：产品列表 */}
          <div style={{ width: 260, flexShrink: 0, borderRight: '1px solid #f0f0f0', paddingRight: 12, display: 'flex', flexDirection: 'column' }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>产品列表</div>
            <Input allowClear placeholder="搜索产品名称" value={equipPickSearch} onChange={e => setEquipPickSearch(e.target.value)} style={{ marginBottom: 10 }} />
            <div style={{ flex: 1, overflowY: 'auto', maxHeight: 430, paddingRight: 4 }}>
            {(() => {
              const shown = quotationTemplates.filter(t => t.status === '启用' && (!equipPickSearch || (t.name || '').includes(equipPickSearch)));
              return shown.length === 0 ? (
                <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>{equipPickSearch ? '无匹配的产品' : '暂无可用产品'}</div>
              ) : shown.map(t => (
                <div key={t.id} onClick={() => { setEquipPickProduct(t.name); setEquipSelectedKeys([]); }}
                  style={{ padding: '8px 10px', border: '1px solid ' + (equipPickProduct === t.name ? '#1677ff' : '#f0f0f0'), borderRadius: 6, marginBottom: 6, cursor: 'pointer', background: equipPickProduct === t.name ? '#e6f4ff' : '#fff', fontSize: 13 }}>
                  {t.name}
                </div>
              ));
            })()}
            </div>
          </div>
          {/* 右侧：所选产品的配件列表（可多选） */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>配件列表（可多选）</div>
            {!equipPickProduct ? (
              <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>请先在左侧选择产品名称</div>
            ) : (
              <Table size="small" rowKey="id" pagination={{ pageSize: 8 }} dataSource={equipPickItems}
                rowSelection={{ selectedRowKeys: equipSelectedKeys, onChange: (ks) => setEquipSelectedKeys(ks) }}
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

      {/* 选择船舶弹窗（船舶代值班委托：搜索 → 选择 → 设置委托周期） */}
      <Modal title="船舶代值班委托" open={vesselModalOpen} onCancel={() => setVesselModalOpen(false)} width={1200}
        footer={[
          <Button key="cancel" onClick={() => setVesselModalOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" onClick={confirmVessels}>提交</Button>,
        ]}>
        <div style={{ display: 'flex', gap: 12 }}>
          {/* 左栏：公司 + 搜索 + 船舶列表 */}
          <div style={{ width: 320, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <Select size="small" value={vesselCompany || undefined} placeholder="请选择公司"
              onChange={v => { setVesselCompany(v); setVesselResults([]); }} style={{ width: '100%' }}>
              {vesselCompanies.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}
            </Select>
            <div style={{ display: 'flex', gap: 6 }}>
              <Input size="small" placeholder="搜索船舶" value={vesselKeyword}
                onChange={e => setVesselKeyword(e.target.value)} onPressEnter={searchVessels} />
              <Button size="small" type="primary" icon={<SearchOutlined />} onClick={searchVessels}>搜索</Button>
            </div>
            <Table size="small" rowKey="id" dataSource={vesselResults} pagination={false}
              locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>暂无数据</span> }}
              scroll={{ y: 450 }}
              columns={[{ title: '船舶名称', dataIndex: 'name' }]}
              onRow={(v) => ({ onClick: () => pickVessel(v), style: { cursor: 'pointer' } })}
            />
          </div>
          {/* 右栏：委托周期设置 + 已选船舶列表 */}
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, color: 'rgba(0,0,0,0.85)' }}>委托周期</span>
              <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>自</span>
              <DatePicker size="small" value={vesselStart ? dayjs(vesselStart) : null}
                onChange={d => setVesselStart(d ? d.format('YYYY-MM-DD') : '')} style={{ width: 130 }} />
              <span style={{ fontSize: 12, color: 'rgba(0,0,0,0.45)' }}>至</span>
              <DatePicker size="small" value={vesselEnd ? dayjs(vesselEnd) : null}
                onChange={d => setVesselEnd(d ? d.format('YYYY-MM-DD') : '')} style={{ width: 130 }} />
              {[1, 2, 3].map(y => <Button key={y} size="small" onClick={() => applyVesselPeriod(y)}>{y}年</Button>)}
              <span style={{ flex: 1 }} />
              <Button size="small" danger onClick={() => setVesselPicked([])}>删除所有</Button>
            </div>
            <Table size="small" rowKey="id" dataSource={vesselPicked} pagination={false}
              locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>暂无数据</span> }}
              scroll={{ y: 450 }}
              columns={[
                { title: '序号', width: 60, align: 'center', render: (_, __, i) => i + 1 },
                { title: '船舶名称', dataIndex: 'name' },
                { title: '委托周期', render: (_, r) => (r.startDate && r.endDate) ? `${r.startDate} ~ ${r.endDate}` : (r.startDate || r.endDate || '-') },
                { title: '操作', width: 70, align: 'center', render: (_, r) =>
                  <Button type="link" size="small" danger onClick={() => setVesselPicked(vesselPicked.filter(p => p.id !== r.id))}>删除</Button> },
              ]}
            />
          </div>
        </div>
      </Modal>

      {/* 增配弹窗（值班室监控系统：从模板可选设备中追加） */}
      <Modal title="选择可选购设备" open={optionalModalOpen} onOk={confirmOptional} onCancel={() => setOptionalModalOpen(false)} width={900} okText="确认添加" cancelText="取消">
        <Table
          rowSelection={{
            type: 'checkbox',
            selectedRowKeys: optionalSelectedKeys,
            onChange: (keys) => setOptionalSelectedKeys(keys),
          }}
          columns={[
            { title: '配件名称', dataIndex: 'materialName', width: 160 },
            { title: '配件编码', dataIndex: 'materialCode', width: 110 },
            { title: '型号规格', dataIndex: 'model', width: 140 },
            { title: '厂家简称', dataIndex: 'manufacturer', width: 100 },
            { title: '出厂价', dataIndex: 'factoryPrice', width: 90, align: 'right', render: v => v || '-' },
            { title: '销售指导价', dataIndex: 'guidePrice', width: 100, align: 'right', render: v => v || '-' },
          ]}
          dataSource={optionalItems}
          rowKey="id"
          pagination={{ pageSize: 8 }}
          scroll={{ x: 800 }}
        />
      </Modal>
    </Modal>
  );
}
