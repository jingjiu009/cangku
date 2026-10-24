import { useState } from 'react';
import { Table, Card, Input, Button, Select, DatePicker, Tag, Modal, Form, InputNumber, Radio, Space, message, Divider, Tooltip } from 'antd';
import { SearchOutlined, PlusOutlined, UploadOutlined, RightOutlined, DownOutlined, FileWordOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import SalesApplyModal from './SalesApply';
import ContractFormModal from '../components/ContractFormModal';
import { createContractFromQuotation, exportContractDocx, deriveContractStatus, approvalLevels, buildCountersignFlow, buildSnapshot } from '../utils/contractUtils';

const { RangePicker } = DatePicker;
const STATUSES = ['草稿', '会签中', '会签完成，待提交', '待总经理审批', '待总经办审批', '已通过', '已驳回', '已作废'];
const STATUS_COLORS = { '草稿': 'default', '会签中': 'processing', '会签完成，待提交': 'warning', '待总经理审批': 'warning', '待总经办审批': 'warning', '已通过': 'success', '已驳回': 'error', '已作废': 'error' };
// 合同会签流程节点配色（与审批池 CounterSignPanel 同色系）
const CS_COLOR = { '发起': { color: '#52c41a', tag: 'success' }, '完成': { color: '#1677ff', tag: 'processing' }, '进行中': { color: '#fa8c16', tag: 'warning' }, '驳回': { color: '#ff4d4f', tag: 'error' }, '待处理': { color: '#d9d9d9', tag: 'default' } };
// 允许创建/签订合同的状态：草稿、已驳回（可随报价先建）、已通过（审批后补签）
const CONTRACT_ALLOWED_STATUS = ['草稿', '已驳回', '已通过'];

export default function SalesQuotation() {
  const [list, setList] = useState(getData('salesQuotations') || []);
  const save = (d) => { setList(d); setData('salesQuotations', d); };

  // ===== 搜索 =====
  const [customerFilter, setCustomerFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateRange, setDateRange] = useState(null);

  const filtered = list.filter(r => {
    if (customerFilter && !r.customerName?.includes(customerFilter)) return false;
    if (methodFilter && r.constructionMethod !== methodFilter) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (dateRange && !dayjs(r.updateTime).isBetween(dateRange[0], dateRange[1], 'day', '[]')) return false;
    return true;
  });

  const genQuotationNo = () => 'BJ' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0');

  const getStatusTag = (status) => {
    const color = STATUS_COLORS[status] || 'default';
    const isRed = ['会签完成，待提交'].includes(status);
    return <Tag color={isRed ? 'red' : color}>{status}</Tag>;
  };

  const getStageText = (r) => {
    const items = [
      { label: '1.产品报价', done: r.stageProduct },
      { label: '2.施工报价', done: r.stageConstruction },
      { label: '3.安装方案和验收标准', done: r.stageAcceptance },
      { label: '4.图纸送审费', done: r.stageDrawing },
    ];
    return items.map(i => `${i.label}（${i.done ? '√' : 'x'}）`).join('；');
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '客户单位', dataIndex: 'customerName', width: 120 },
    { title: '施工方式', dataIndex: 'constructionMethod', width: 100 },
    { title: '报价方案', width: 320, render: (_, r) => <span style={{ fontSize: 12 }}>{getStageText(r)}</span> },
    { title: '项目合同', width: 140, render: (_, r) => { const s = deriveContractStatus(r); return <Tag color={s.color}>{s.text}</Tag>; } },
    { title: '状态', dataIndex: 'status', width: 130, render: v => getStatusTag(v) },
    { title: '更新人', dataIndex: 'updater', width: 90 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 240, fixed: 'right',
      render: (_, r) => (
        <Space size={4}>
          {['草稿', '会签中', '会签完成，待提交', '已驳回'].includes(r.status) && <Button type="link" size="small" onClick={() => openEdit(r)}>编辑</Button>}
          <Button type="link" size="small" onClick={() => openView(r)}>查看</Button>
          {(r.contracts || []).length > 0
            ? <Button type="link" size="small" onClick={() => openContractManage(r)}>合同</Button>
            : (CONTRACT_ALLOWED_STATUS.includes(r.status)
                ? <Button type="link" size="small" onClick={() => openContractCreate(r)}>签合同</Button>
                : <Tooltip title={r.status === '已作废' ? '报价单已作废，不可签订合同' : '报价单审批过程中不可创建合同，请在草稿或审批结束后再签'}><Button type="link" size="small" disabled>签合同</Button></Tooltip>)}
          {['会签中', '会签完成，待提交', '待总经理审批', '待总经办审批'].includes(r.status) && <Button type="link" size="small" danger onClick={() => handleWithdraw(r)}>撤回</Button>}
          {r.status === '已通过' && <Button type="link" size="small" danger onClick={() => handleVoid(r)}>作废</Button>}
        </Space>
      ),
    },
  ];

  const handleWithdraw = (r) => {
    // 报价撤回联动：在途（审批中）合同退回草稿，并从审批池移除其待办
    save(list.map(x => x.id === r.id ? { ...x, status: '草稿', contracts: (x.contracts || []).map(c => c.status === '审批中' ? { ...c, status: '草稿', approveLevel: '', countersignFlow: [] } : c) } : x));
    const approvals = getData('approvalPool') || [];
    setData('approvalPool', approvals.filter(a => !((a.bizId === r.id && a.status === '待审批') || (a.bizType === '销售合同审批' && a.quotationId === r.id && a.status === '待审批'))));
    message.success('已撤回，报价及在途合同审批已取消');
  };
  const handleVoid = (r) => {
    if ((r.contracts || []).length > 0) { message.warning('该报价单已签订合同，不能作废'); return; }
    save(list.map(x => x.id === r.id ? { ...x, status: '已作废' } : x)); message.success('已作废');
  };

  // 配件销售弹窗（产品销售申请）
  const [salesApplyOpen, setSalesApplyOpen] = useState(false);

  // ===== 编辑弹窗 =====
  const [editOpen, setEditOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [editForm] = Form.useForm();
  const [isView, setIsView] = useState(false);
  // 监听施工方式（安装费列支仅在航易安装时显示）
  const watchedMethod = Form.useWatch('constructionMethod', editForm);

  // 报价模板下拉选择（产品名称）
  const [currentVesselId, setCurrentVesselId] = useState(null);
  const quotationTemplates = getData('quotationTemplates') || [];

  // 客户单位选项：常用客户 + 已有报价单中的客户（去重）
  const customerOptions = ['中远海运', '中交三航', '招商局集团', '长荣海运', '中海油服', ...list.map(r => r.customerName)]
    .filter((v, i, arr) => v && arr.indexOf(v) === i);

  // 船舶尺寸参数折叠状态（按船舶 id 独立控制）
  const [sizeOpenVessels, setSizeOpenVessels] = useState({});
  const toggleSizeOpen = (vid) => setSizeOpenVessels(prev => ({ ...prev, [vid]: !prev[vid] }));

  // 增配弹窗
  const [optionalModalOpen, setOptionalModalOpen] = useState(false);
  const [optionalSelectedKeys, setOptionalSelectedKeys] = useState([]);
  const [optionalItems, setOptionalItems] = useState([]);

  const openEdit = (record) => {
    setIsView(false);
    const data = record ? JSON.parse(JSON.stringify(record)) : {
      id: genId('SQ'), quotationNo: genQuotationNo(), customerName: '', constructionMethod: '航易安装', installFeeScope: '', status: '草稿',
      updater: '当前用户', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      projectName: '', customerContact: '', customerPhone: '', salesCompany: '广州航易科技',
      stageProduct: false, stageConstruction: false, stageAcceptance: false, stageDrawing: false,
      vessels: [], contracts: [], discount: 9, businessFee: 0,
      totalEquipment: 0, totalInstall: 0, totalMaterial: 0, totalPrice: 0, actualPrice: 0,
    };
    // 统一字段：客户单位 customerName、施工方式 constructionMethod（移除旧字段，避免两套并存）
    delete data.customerCompany;
    delete data.installMethod;
    setEditData(data);
    editForm.setFieldsValue({
      projectName: data.projectName, customerName: data.customerName, customerContact: data.customerContact, customerPhone: data.customerPhone,
      salesCompany: data.salesCompany, constructionMethod: data.constructionMethod, installFeeScope: data.installFeeScope,
    });
    setEditOpen(true);
  };

  const openView = (record) => { setIsView(true); openEdit(record); };

  const updateEditData = (key, value) => setEditData(prev => {
    const next = { ...prev, [key]: value };
    calcTotals(next);
    return next;
  });

  const calcTotals = (data) => {
    let equipment = 0, install = 0, material = 0, drawing = 0;
    (data.vessels || []).forEach(v => {
      (v.accessories || []).forEach(a => { equipment += (a.totalPrice || 0); });
      install += parseFloat(v.installFee || 0) || 0;
      material += parseFloat(v.materialFee || 0) || 0;
      drawing += parseFloat(v.drawingFeeQuote || 0) || 0;
    });
    // 安装费列支为公司包时，安装费报价不计入总报价/毛利
    const installInQuote = data.installFeeScope === '公司包' ? 0 : install;
    const total = equipment + installInQuote + material + drawing;
    const discountRate = (data.discount || 10) / 10;
    const actual = Math.round(total * discountRate) - (data.businessFee || 0);
    data.totalEquipment = equipment;
    data.totalInstall = installInQuote;
    data.totalMaterial = material;
    data.totalDrawing = drawing;
    data.totalPrice = total;
    data.actualPrice = actual > 0 ? actual : 0;
  };

  // ===== 金额格式化 =====
  // 本页不再计算汇总销售毛利：报价阶段施工评估耗材费的报价与成本尚未填写，毛利算不准，统一由审批池核算
  const fmtMoney = (v) => (v == null || isNaN(v) ? '0' : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }));

  const handleSaveDraft = () => {
    const vals = editForm.getFieldsValue();
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, ...vals, status: '草稿', updateTime: now };
    calcTotals(updated);
    const existIdx = list.findIndex(x => x.id === updated.id);
    const newList = existIdx >= 0 ? [...list.slice(0, existIdx), updated, ...list.slice(existIdx + 1)] : [...list, updated];
    save(newList);
    message.success('草稿已保存');
    setEditOpen(false);
  };

  const handleSubmitCountersign = () => {
    const vals = editForm.getFieldsValue();
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, ...vals, status: '会签中', updateTime: now };
    calcTotals(updated);
    const existIdx = list.findIndex(x => x.id === updated.id);
    const newList = existIdx >= 0 ? [...list.slice(0, existIdx), updated, ...list.slice(existIdx + 1)] : [...list, updated];
    save(newList);
    // 提交施工部门会签 → 生成实施报价评估单（同一报价单不重复生成）
    const evals = getData('implementationEvaluations') || [];
    if (!evals.some(e => e.quotationId === updated.id)) {
      const newEval = {
        id: genId('EV'),
        evaluationNo: 'PG' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
        quotationId: updated.id,
        quotationNo: updated.quotationNo || '',
        customerName: updated.customerName || '',
        projectName: updated.projectName || '',
        constructionMethod: updated.constructionMethod || '',
        updater: updated.updater || '',
        createTime: now,
        bizType: '项目销售',
        countersignType: '施工部门会签',
        stageProduct: updated.stageProduct || false,
        stageConstruction: updated.stageConstruction || false,
        stageAcceptance: updated.stageAcceptance || false,
        stageDrawing: updated.stageDrawing || false,
        status: '待评估',
        evaluator: '',
        evaluateTime: '',
        vessels: (updated.vessels || []).map(v => ({
          id: v.id,
          vesselName: v.vesselName || '', vesselType: v.vesselType || '', route: v.route || '',
          grossTonnage: v.grossTonnage || '', length: v.length || '', width: v.width || '', depth: v.depth || '', passengerSeats: v.passengerSeats || '',
          installLocation: v.installLocation || '', installEnv: v.installEnv || '', shipyard: v.shipyard || '', ownerRequirement: v.ownerRequirement || '', ccsStandard: v.ccsStandard || '',
          productName: v.productName || '', accessories: v.accessories || [],
          installFee: parseFloat(v.installFee) || 0, materialFee: parseFloat(v.materialFee) || 0, drawingFeeQuote: parseFloat(v.drawingFeeQuote) || 0,
          installCostEstimate: null, materialCostEstimate: null, drawingFee: null,
          techDrawingFile: '', installPlanFile: '', installPlanDesc: '', acceptFile: '', remark: '',
        })),
      };
      setData('implementationEvaluations', [...evals, newEval]);
    }
    message.success('已提交施工部门会签，已生成实施报价评估单');
    setEditOpen(false);
  };

  const handleSubmitApproval = () => {
    const vals = editForm.getFieldsValue();
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, ...vals, status: '待总经理审批', updateTime: now };
    calcTotals(updated);
    // 合同随报价一并提交：合并为一条联合审批记录，走合同多级会签流（法务[仅客户提供]→总经理→总经办）
    const jointPatch = {};
    const jointCs = (updated.contracts || []).find(c => c.status === '草稿' || c.status === '已驳回');
    if (jointCs) {
      const applicant = updated.updater || updated.applicant || '当前用户';
      const base = { ...jointCs, snapshot: buildSnapshot(updated) };
      const levels = approvalLevels(base.format);
      const flow = buildCountersignFlow(base.format, applicant, now);
      updated.contracts = (updated.contracts || []).map(x => x.id === jointCs.id ? { ...base, status: '审批中', approveLevel: levels[0], countersignFlow: flow, approver: '', approveTime: '', approvalRemark: '' } : x);
      Object.assign(jointPatch, { jointContract: true, contractId: jointCs.id, approveLevel: levels[0], countersignFlow: flow });
    }
    const existIdx = list.findIndex(x => x.id === updated.id);
    const newList = existIdx >= 0 ? [...list.slice(0, existIdx), updated, ...list.slice(existIdx + 1)] : [...list, updated];
    save(newList);
    // 写入审批池（待总经理审批；含合同时附加联合会签字段）
    const approvals = getData('approvalPool') || [];
    const newApproval = {
      id: genId('AP'),
      approvalNo: 'SP' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      bizType: '销售报价审批',
      bizId: updated.id,
      summary: `${updated.customerName || '未知客户'}-${updated.projectName || '未命名项目'}`,
      applicant: updated.updater || '当前用户',
      submitTime: now,
      status: '待审批',
      approver: '',
      approveTime: '',
      approveRemark: '',
      ...jointPatch,
    };
    setData('approvalPool', [...approvals, newApproval]);
    message.success(jointCs ? '已提交审批：报价与合同合并为一条会签审批' : '已提交公司领导审批，进入审批池');
    setEditOpen(false);
  };

  // 船舶管理
  const addVessel = () => {
    const newVessel = {
      id: genId('V'), vesselName: '', vesselType: '客船', route: '', grossTonnage: '', length: '', width: '', depth: '', passengerSeats: '',
      installLocation: '', installEnv: '', ownerRequirement: '', ccsStandard: '满足', shipPower: '',
      productName: '', quoteType: 'general', annualFee: '', annualFeeDesc: '', navigationType: '全年通航', navigationMonths: 8,
      softwareCustomFee: '',
      accessories: [], installFee: '', materialFee: '', drawingFee: '', drawingFeeQuote: '',
    };
    updateEditData('vessels', [...(editData.vessels || []), newVessel]);
  };

  const removeVessel = (vid) => updateEditData('vessels', editData.vessels.filter(v => v.id !== vid));
  const duplicateVessel = (vid) => {
    const src = editData.vessels.find(v => v.id === vid);
    if (!src) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = genId('V');
    updateEditData('vessels', [...editData.vessels, copy]);
  };

  const updateVessel = (vid, key, value) => {
    setEditData(prev => {
      const vessels = (prev.vessels || []).map(v => v.id === vid ? { ...v, [key]: value } : v);
      const next = { ...prev, vessels };
      calcTotals(next);
      return next;
    });
  };

  // 年费底价：取船舶所选模板的全年底价（不随通航情况折算，通航情况仅作说明）
  const annualFeeFloorOf = (vessel) => {
    const t = quotationTemplates.find(x => x.name === vessel.productName);
    return Number(t?.annualFeeFloor) || 0;
  };

  // 模板 item → 配件行（对齐配件明细表字段；配置/备注随配件从模板带出，业务员不可修改）
  const mapTemplateAccessory = (i) => ({
    id: genId('A'),
    name: i.materialName,
    materialCode: i.materialCode || '',
    config: i.model || '',
    configDesc: i.config || '',
    manufacturer: i.manufacturer || '',
    qty: i.quantity || 1,
    factoryPrice: i.factoryPrice || 0,
    guidePrice: i.guidePrice || 0,
    quotePrice: i.guidePrice || 0,
    totalPrice: (i.guidePrice || 0) * (i.quantity || 1),
    remark: i.remark || '',
    fromTemplate: true,
    // 保留模板分组标记：耗材组物料带 isConsumable，销售报价页据此把耗材拆到独立的「耗材」表展示，并从设备成本中剔除
    isKit: !!i.isKit,
    isConsumable: !!i.isConsumable,
  });
  // 产品名称下拉选择模板：通用产品带出必选（套装）配件与耗材组物料（出厂价未填写的物料不带出），耗材落入独立的「耗材」表；定制产品带出模板全部物料（数量默认1）；年费金额自动带出模板年费销售指导价
  const selectTemplate = (vid, templateName) => {
    if (!templateName) {
      updateVessel(vid, 'productName', '');
      updateVessel(vid, 'accessories', []);
      updateVessel(vid, 'annualFee', '');
      return;
    }
    const template = quotationTemplates.find(t => t.name === templateName);
    if (!template) return;
    // 定制产品：带出模板全部物料；通用产品：带必选套装件（isKit）+ 耗材组物料（isConsumable），两者均要求出厂价>0
    const isCustomTpl = template.type === 'custom';
    const requiredItems = (template.items || [])
      .filter(i => isCustomTpl ? true : ((i.isKit || i.isConsumable) && Number(i.factoryPrice) > 0))
      .map(mapTemplateAccessory);
    updateVessel(vid, 'productName', template.name);
    updateVessel(vid, 'accessories', requiredItems);
    updateVessel(vid, 'annualFee', template.annualFeeGuide ?? '');
    const consumableCount = requiredItems.filter(i => i.isConsumable).length;
    const equipCount = requiredItems.length - consumableCount;
    message.success(isCustomTpl
      ? `已带入 ${requiredItems.length} 个物料，年费金额已带出模板销售指导价`
      : `已带入 ${equipCount} 个必选配件${consumableCount ? `、${consumableCount} 个耗材` : ''}，年费金额已带出模板销售指导价`);
  };

  // 打开增配弹窗
  const openOptionalModal = (vid) => {
    const vessel = editData.vessels?.find(v => v.id === vid);
    if (!vessel?.productName) { message.warning('请先选择报价模板'); return; }
    const template = quotationTemplates.find(t => t.name === vessel.productName);
    if (!template) { message.warning('未找到对应报价模板'); return; }
    const optionalList = (template.items || []).filter(i => !i.isKit && Number(i.factoryPrice) > 0).map(i => ({
      id: i.id,
      materialName: i.materialName,
      materialCode: i.materialCode || '',
      model: i.model || '',
      manufacturer: i.manufacturer || '',
      factoryPrice: i.factoryPrice || 0,
      guidePrice: i.guidePrice || 0,
      config: i.config || '',
      remark: i.remark || '',
      isConsumable: !!i.isConsumable,
    }));
    if (optionalList.length === 0) { message.info('该模板没有可选购设备'); return; }
    // 过滤已添加的（部分模板物料 materialCode 为空，回退按 名称+型号 去重，避免耗材重复带入）
    const existingKeys = new Set((vessel.accessories || []).map(a => a.materialCode || `${a.name}|${a.config || ''}`));
    const available = optionalList.filter(i => !existingKeys.has(i.materialCode || `${i.materialName}|${i.model || ''}`));
    if (available.length === 0) { message.info('所有可选设备已添加'); return; }
    setOptionalItems(available);
    setOptionalSelectedKeys([]);
    setCurrentVesselId(vid);
    setOptionalModalOpen(true);
  };

  // 确认增配
  const confirmOptional = () => {
    if (optionalSelectedKeys.length === 0) { message.warning('请至少选择一个配件'); return; }
    const selected = optionalItems.filter(i => optionalSelectedKeys.includes(i.id));
    const newAccs = selected.map(i => ({
      id: genId('A'),
      name: i.materialName,
      materialCode: i.materialCode || '',
      config: i.model || '',
      configDesc: i.config || '',
      manufacturer: i.manufacturer || '',
      qty: 1,
      factoryPrice: i.factoryPrice || 0,
      guidePrice: i.guidePrice || 0,
      quotePrice: i.guidePrice || 0,
      totalPrice: i.guidePrice || 0,
      remark: i.remark || '',
      fromTemplate: true,
      isKit: false,
      isConsumable: !!i.isConsumable,
    }));
    const vessel = editData.vessels.find(v => v.id === currentVesselId);
    updateVessel(currentVesselId, 'accessories', [...(vessel.accessories || []), ...newAccs]);
    setOptionalModalOpen(false);
    message.success(`已添加 ${newAccs.length} 个可选配件`);
  };


  // 删除单个配件
  const removeAccessory = (vid, aid) => {
    const vessel = editData.vessels.find(v => v.id === vid);
    if (!vessel) return;
    updateVessel(vid, 'accessories', vessel.accessories.filter(a => a.id !== aid));
  };

  const updateAccessory = (vid, aid, key, value) => {
    const vessel = editData.vessels.find(v => v.id === vid);
    if (!vessel) return;
    const accs = vessel.accessories.map(a => {
      if (a.id !== aid) return a;
      const updated = { ...a, [key]: value };
      if (['qty', 'quotePrice'].includes(key)) {
        updated.totalPrice = (updated.qty || 0) * (updated.quotePrice || 0);
      }
      return updated;
    });
    updateVessel(vid, 'accessories', accs);
  };

  // 合同管理（列表 + 弹窗双入口共用；contractTargetId 标记合同所属报价单）
  const [contractModalOpen, setContractModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState(null);
  const [contractTargetId, setContractTargetId] = useState(null);
  const [progressContract, setProgressContract] = useState(null);

  // 闸门校验：仅草稿/已驳回/可通过可建 + 限一份合同
  const assertCanCreate = (q) => {
    if (q.status === '已作废') { message.warning('报价单已作废，不可签订合同'); return false; }
    if (!CONTRACT_ALLOWED_STATUS.includes(q.status)) { message.warning('报价单审批过程中不可创建合同，请在草稿或审批结束后再签'); return false; }
    if ((q.contracts || []).length > 0) { message.warning('该报价单已签订合同，一个报价单仅限一份合同'); return false; }
    return true;
  };
  // 列表入口：签合同（新建）
  const openContractCreate = (q) => {
    if (!assertCanCreate(q)) return;
    setContractTargetId(q.id);
    setEditingContract(createContractFromQuotation(q));
    setContractModalOpen(true);
  };
  // 列表入口：合同（管理已有）
  const openContractManage = (q) => {
    const c = (q.contracts || [])[0];
    if (!c) return;
    setContractTargetId(q.id);
    setEditingContract(c);
    setContractModalOpen(true);
  };
  // 弹窗内入口：签合同（editData 为当前报价单）
  const openContractNew = () => {
    if (!editData || !assertCanCreate(editData)) return;
    setContractTargetId(editData.id);
    setEditingContract(createContractFromQuotation(editData));
    setContractModalOpen(true);
  };
  const openContractEdit = (c) => { setContractTargetId(editData.id); setEditingContract(c); setContractModalOpen(true); };

  // 保存/删除：写回 contractTargetId 对应报价单，并同步 list 与 editData
  const writeContracts = (tid, nextContracts) => {
    const newList = list.map(q => (q.id === tid ? { ...q, contracts: nextContracts } : q));
    save(newList);
    if (editData && editData.id === tid) setEditData({ ...editData, contracts: nextContracts });
  };
  const saveContract = (contract) => {
    const q = list.find(x => x.id === contractTargetId);
    const cs = (q && q.contracts) || (editData && editData.id === contractTargetId ? editData.contracts : []) || [];
    const exists = cs.some(c => c.id === contract.id);
    writeContracts(contractTargetId, exists ? cs.map(c => (c.id === contract.id ? contract : c)) : [...cs, contract]);
  };
  const removeContract = (cid) => {
    const q = list.find(x => x.id === contractTargetId);
    const cs = (q && q.contracts) || [];
    writeContracts(contractTargetId, cs.filter(c => c.id !== cid));
  };
  // 导出 Word（航易起草→docx；客户提供→附件占位说明）
  const downloadContract = async (c) => {
    if (c.format === '客户提供') {
      const content = `${c.name || '合同'}\n\n合同格式：客户提供\n客户提供附件：${(c.attachments || []).map(a => a.name).join('、') || '（未上传）'}\n\n说明：附件为客户提供的原始文件，请在合同归档处查看原件。`;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${c.name || '合同'}-附件说明.txt`; a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const ok = await exportContractDocx(c);
    message.success(ok ? '合同已导出为 Word' : 'Word 导出异常，已降级导出 HTML');
  };

  // 构建一份合同审批（纯函数）：提交那一刻按最新报价重建快照（附件1固化）+ 生成会签流程与审批记录
  const makeContractApproval = (q, c, now) => {
    const applicant = q.updater || q.applicant || '当前用户';
    const base = { ...c, snapshot: buildSnapshot(q) };
    const levels = approvalLevels(base.format);
    const flow = buildCountersignFlow(base.format, applicant, now);
    const updatedContract = { ...base, status: '审批中', approveLevel: levels[0], countersignFlow: flow, approver: '', approveTime: '', approvalRemark: '' };
    const approval = {
      id: genId('AP'),
      approvalNo: 'HT' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      bizType: '销售合同审批',
      bizId: c.id,
      quotationId: q.id,
      summary: `${q.customerName || '未知客户'}-${c.name || '合同'}`,
      applicant,
      submitTime: now,
      status: '待审批',
      approveLevel: levels[0],
      countersignFlow: flow,
      approver: '',
      approveTime: '',
      approveRemark: '',
    };
    return { updatedContract, approval };
  };

  // 合同提交审批：置审批中 + 生成会签流程 + 写入大审批池（按格式差异化多级）
  const submitContractApproval = (c) => {
    const q = editData;
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const { updatedContract, approval } = makeContractApproval(q, c, now);
    writeContracts(q.id, (q.contracts || []).map(x => (x.id === c.id ? updatedContract : x)));
    const approvals = getData('approvalPool') || [];
    setData('approvalPool', [...approvals, approval]);
    message.success(`合同已提交审批，进入${approval.approveLevel}环节`);
  };

  // 合同弹窗内直接提交审批（补签场景）：保存 + 生成独立「销售合同审批」会签记录写入审批池
  const submitContractFromModal = (contract) => {
    const q = list.find(x => x.id === contractTargetId) || (editData && editData.id === contractTargetId ? editData : null);
    if (!q) return;
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const { updatedContract, approval } = makeContractApproval(q, contract, now);
    const cs = q.contracts || [];
    const exists = cs.some(c => c.id === contract.id);
    writeContracts(q.id, exists ? cs.map(c => (c.id === contract.id ? updatedContract : c)) : [...cs, updatedContract]);
    const approvals = getData('approvalPool') || [];
    setData('approvalPool', [...approvals, approval]);
    message.success(`合同已提交审批，进入${approval.approveLevel}环节`);
  };

  // 合同撤回：审批中退回草稿 + 从审批池移除待审批记录
  const withdrawContract = (c) => {
    const q = editData;
    writeContracts(q.id, (q.contracts || []).map(x => (x.id === c.id ? { ...x, status: '草稿', approveLevel: '', countersignFlow: [] } : x)));
    const approvals = getData('approvalPool') || [];
    setData('approvalPool', approvals.filter(a => !(a.bizType === '销售合同审批' && a.bizId === c.id && a.status === '待审批')));
    message.success('合同已撤回，可重新编辑后再次提交');
  };

  return (
    <div>
      {/* 搜索区 */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>客户单位</span>
            <Input placeholder="请输入" value={customerFilter} onChange={e => setCustomerFilter(e.target.value)} style={{ width: 160 }} allowClear />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>施工方式</span>
            <Select placeholder="全部" value={methodFilter} onChange={setMethodFilter} style={{ width: 140 }} allowClear>
              <Select.Option value="航易安装">航易安装</Select.Option>
              <Select.Option value="客户自装">客户自装</Select.Option>
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 50 }}>状态</span>
            <Select placeholder="全部" value={statusFilter} onChange={setStatusFilter} style={{ width: 160 }} allowClear>
              {STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>更新时间</span>
            <RangePicker value={dateRange} onChange={setDateRange} style={{ width: 240 }} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            <Button type="primary" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={() => { setCustomerFilter(''); setMethodFilter(''); setStatusFilter(''); setDateRange(null); }}>重置</Button>
          </div>
        </div>
      </Card>

      {/* 操作按钮 + 表格 */}
      <Card>
        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openEdit(null)}>整套销售</Button>
          <Button icon={<PlusOutlined />} onClick={() => setSalesApplyOpen(true)}>配件销售</Button>
        </div>
        <Table columns={columns} dataSource={filtered} rowKey="id" pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }} scroll={{ x: 1400 }} />
      </Card>

      {/* 编辑/查看弹窗 */}
      {editData && <Modal title={isView ? `船舶智能监控系统及服务报价单（查看）` : `船舶智能监控系统及服务报价单`} open={editOpen} onCancel={() => setEditOpen(false)} width="95%" footer={null} styles={{ body: { maxHeight: '85vh', overflowY: 'auto' } }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <span style={{ fontSize: 14, color: '#666' }}>编号：{editData.quotationNo}</span>
        </div>

        <div style={{ display: 'flex', gap: 20 }}>
          {/* 左栏 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* 项目信息 */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingLeft: 8, borderLeft: '3px solid #1677ff' }}>项目信息</div>
              <Form form={editForm} layout="horizontal" disabled={isView}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                  <Form.Item name="projectName" label="项目名称" style={{ marginBottom: 0 }} labelCol={{ flex: '100px' }}><Input placeholder="请输入" /></Form.Item>
                  <Form.Item name="customerContact" label="客户联系人" style={{ marginBottom: 0 }} labelCol={{ flex: '100px' }}><Input placeholder="请输入" /></Form.Item>
                  <Form.Item name="customerName" label="*客户单位" style={{ marginBottom: 0 }} labelCol={{ flex: '100px' }}><Select showSearch allowClear placeholder="请选择或输入" optionFilterProp="children">{customerOptions.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}</Select></Form.Item>
                  <Form.Item name="customerPhone" label="客户联系电话" style={{ marginBottom: 0 }} labelCol={{ flex: '100px' }}><Input placeholder="请输入" /></Form.Item>
                  <Form.Item name="constructionMethod" label="*施工方式" style={{ marginBottom: 0 }} labelCol={{ flex: '100px' }}><Select><Select.Option value="航易安装">航易安装</Select.Option><Select.Option value="客户自装">客户自装</Select.Option></Select></Form.Item>
                  {watchedMethod === '航易安装' && (
                    <Form.Item name="installFeeScope" label="安装费列支" tooltip={<span>公司包：实施安装的盈亏由公司承担，不计入项目毛利和销售提成。<br />本项目包：实施安装的盈亏由本项目承担，计入项目毛利和销售提成。</span>} style={{ marginBottom: 0 }} labelCol={{ flex: '100px' }}><Select placeholder="请选择" allowClear><Select.Option value="公司包">公司包</Select.Option><Select.Option value="本项目包">本项目包</Select.Option></Select></Form.Item>
                  )}
                  <Form.Item name="salesCompany" label="销售公司" style={{ marginBottom: 0 }} labelCol={{ flex: '100px' }}><Select><Select.Option value="广州航易科技">广州航易科技</Select.Option><Select.Option value="贵港公司">贵港公司</Select.Option></Select></Form.Item>
                </div>
              </Form>
            </div>

            {/* 船舶信息 */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingLeft: 8, borderLeft: '3px solid #1677ff' }}>船舶信息</div>
              {(editData.vessels || []).map((vessel, vIdx) => {
                const isCustomVessel = (vessel.quoteType || 'general') === 'custom';
                const fee = Number(vessel.annualFee) || 0;
                // 定制产品：年费毛利 = 销售报价 × 30%，公司底价 = 销售报价 × 70%（固定口径）
                // 通用产品：毛利 = 销售报价 − 公司底价（模板全年底价）
                const feeFloor = isCustomVessel ? fee * 0.7 : annualFeeFloorOf(vessel);
                const annualGross = isCustomVessel ? fee * 0.3 : fee - feeFloor;
                const annualRate = isCustomVessel ? (fee > 0 ? 30 : 0) : (fee > 0 ? Math.round((annualGross / fee) * 10000) / 100 : 0);
                const annualGuide = Number(quotationTemplates.find(x => x.name === vessel.productName)?.annualFeeGuide) || 0;
                const navKey = (vessel.navigationType || '全年通航') === '有冰封期' ? `通航${vessel.navigationMonths || 8}个月` : '全年通航';
                const accs = vessel.accessories || [];
                // 标准耗材（报价模板耗材组物料）不单独成表：「配件明细表」只放设备行，标准耗材改在施工费用区以一行小字展示合计；定制产品无耗材标记，维持单表不变
                const equipAccs = isCustomVessel ? accs : accs.filter(a => !a.isConsumable);
                const consumableAccs = isCustomVessel ? [] : accs.filter(a => a.isConsumable);
                // 标准耗材合计（仅作展示，不参与毛利计算）：销售指导价 = Σ(销售指导价 × 数量)，出厂价 = Σ(出厂价 × 数量)
                const consumableGuideTotal = consumableAccs.reduce((s, a) => s + (Number(a.guidePrice) || 0) * (a.qty || 1), 0);
                const consumableFactoryTotal = consumableAccs.reduce((s, a) => s + (Number(a.factoryPrice) || 0) * (a.qty || 1), 0);
                const accessoryColumns = [
                  { title: '配件名称', dataIndex: 'name', width: 105 },
                  { title: '配置', dataIndex: 'configDesc', width: 110, render: v => v || '-' },
                  { title: '出厂价', dataIndex: 'factoryPrice', width: 80, align: 'right', render: v => v || '-' },
                  { title: '销售指导价', dataIndex: 'guidePrice', width: 95, align: 'right', render: v => v || '-' },
                  { title: '销售报价单价', width: 110, align: 'right', render: (_, r) => isView ? r.quotePrice : <InputNumber size="small" min={r.factoryPrice || 0} value={r.quotePrice} style={{ width: 100 }} onChange={val => updateAccessory(vessel.id, r.id, 'quotePrice', val)} /> },
                  { title: '数量', dataIndex: 'qty', width: 55, align: 'center', render: (_, r) => isView ? r.qty : <InputNumber size="small" min={1} value={r.qty} style={{ width: 55 }} onChange={val => updateAccessory(vessel.id, r.id, 'qty', val)} /> },
                  { title: '总价', dataIndex: 'totalPrice', width: 85, align: 'right', render: v => v || 0 },
                  { title: '毛利', width: 85, align: 'right', render: (_, r) => { const g = (r.totalPrice || 0) - (Number(r.factoryPrice) || 0) * (r.qty || 0); return <span style={{ color: g >= 0 ? '#52c41a' : '#ff4d4f' }}>{fmtMoney(g)}</span>; } },
                  { title: '备注', dataIndex: 'remark', width: 110, render: v => v || '-' },
                  ...(isView ? [] : [{ title: '操作', width: 55, align: 'center', render: (_, r) => <Button type="link" danger size="small" onClick={() => removeAccessory(vessel.id, r.id)}>删除</Button> }]),
                ];
                // 配件明细表合计行：出厂价/销售指导价/总价/毛利均只对设备行求和（耗材表不显示合计行）
                const equipSummary = () => {
                  const totalFactory = equipAccs.reduce((s, a) => s + (Number(a.factoryPrice) || 0) * (a.qty || 1), 0);
                  const totalGuide = equipAccs.reduce((s, a) => s + (Number(a.guidePrice) || 0) * (a.qty || 1), 0);
                  const totalPrice = equipAccs.reduce((s, a) => s + (a.totalPrice || 0), 0);
                  const grossSum = equipAccs.reduce((s, a) => s + ((a.totalPrice || 0) - (Number(a.factoryPrice) || 0) * (a.qty || 1)), 0);
                  return (
                    <Table.Summary.Row style={{ background: '#fafafa' }}>
                      <Table.Summary.Cell index={0} colSpan={2}><b>合计</b></Table.Summary.Cell>
                      <Table.Summary.Cell index={1} align="right"><b>{fmtMoney(totalFactory)}</b></Table.Summary.Cell>
                      <Table.Summary.Cell index={2} align="right"><b>{fmtMoney(totalGuide)}</b></Table.Summary.Cell>
                      <Table.Summary.Cell index={3} align="center">/</Table.Summary.Cell>
                      <Table.Summary.Cell index={4} align="center">/</Table.Summary.Cell>
                      <Table.Summary.Cell index={5} align="right"><b>{fmtMoney(totalPrice)}</b></Table.Summary.Cell>
                      <Table.Summary.Cell index={6} align="right"><b style={{ color: grossSum >= 0 ? '#52c41a' : '#ff4d4f' }}>{fmtMoney(grossSum)}</b></Table.Summary.Cell>
                      <Table.Summary.Cell index={7} align="center">/</Table.Summary.Cell>
                    </Table.Summary.Row>
                  );
                };
                return (
                <Card key={vessel.id} size="small" style={{ marginBottom: 16 }} title={
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Tag color="blue">{vIdx + 1}</Tag> {vessel.vesselName || `船舶${vIdx + 1}`}
                      <span style={{ fontSize: 12, color: '#666', marginLeft: 8 }}>船舶图纸</span>
                      <Button size="small" icon={<UploadOutlined />} disabled={isView}>上传文件</Button>
                    </span>
                    {!isView && <Space><Button size="small" onClick={() => duplicateVessel(vessel.id)}>复制</Button><Button size="small" danger onClick={() => removeVessel(vessel.id)}>删除</Button></Space>}
                  </div>
                } styles={{ body: { padding: '16px 20px' } }}>
                  {/* 基本信息 */}
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>*船舶名称：</span>
                        <Input value={vessel.vesselName} onChange={e => updateVessel(vessel.id, 'vesselName', e.target.value)} disabled={isView} style={{ flex: 1, minWidth: 0 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>*船舶类型：</span>
                        <Select value={vessel.vesselType} onChange={val => updateVessel(vessel.id, 'vesselType', val)} disabled={isView} style={{ flex: 1, minWidth: 0 }}><Select.Option value="客船">客船</Select.Option><Select.Option value="货船">货船</Select.Option><Select.Option value="危化品船">危化品船</Select.Option></Select>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>*航区：</span>
                        <Select value={vessel.route} onChange={val => updateVessel(vessel.id, 'route', val)} disabled={isView} placeholder="请选择航区" style={{ flex: 1, minWidth: 0 }}>
                          {['珠江', '长江', '沿海', '国际', '其他'].map(r => <Select.Option key={r} value={r}>{r}</Select.Option>)}
                        </Select>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>CCS标准：</span>
                        <Radio.Group value={vessel.ccsStandard} onChange={e => updateVessel(vessel.id, 'ccsStandard', e.target.value)} disabled={isView} style={{ flex: 1 }}><Radio value="满足">满足</Radio><Radio value="无需满足">无需满足</Radio></Radio.Group>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>船舶电源：</span>
                        <Input value={vessel.shipPower} onChange={e => updateVessel(vessel.id, 'shipPower', e.target.value)} disabled={isView} placeholder="请输入船舶电源" style={{ flex: 1, minWidth: 0 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>安装地点：</span>
                        <Input value={vessel.installLocation} onChange={e => updateVessel(vessel.id, 'installLocation', e.target.value)} disabled={isView} style={{ flex: 1, minWidth: 0 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>安装环境：</span>
                        <Select value={vessel.installEnv} onChange={val => updateVessel(vessel.id, 'installEnv', val)} disabled={isView} placeholder="请选择" style={{ flex: 1, minWidth: 0 }}><Select.Option value="船厂">船厂</Select.Option><Select.Option value="码头">码头</Select.Option><Select.Option value="锚地">锚地</Select.Option><Select.Option value="其它">其它</Select.Option></Select>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>船东指定要求：</span>
                        <Input value={vessel.ownerRequirement} onChange={e => updateVessel(vessel.id, 'ownerRequirement', e.target.value)} disabled={isView} style={{ flex: 1, minWidth: 0 }} />
                      </div>
                    </div>
                    {/* 船舶尺寸参数（折叠） */}
                    <div style={{ marginTop: 14 }}>
                      <div
                        style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', userSelect: 'none' }}
                        onClick={() => toggleSizeOpen(vessel.id)}
                      >
                        {sizeOpenVessels[vessel.id] ? <DownOutlined style={{ fontSize: 12, color: '#1677ff' }} /> : <RightOutlined style={{ fontSize: 12, color: '#1677ff' }} />}
                        <span style={{ fontSize: 13, fontWeight: 600, color: '#555' }}>船舶尺寸参数</span>
                        <span style={{ fontSize: 12, color: '#999' }}>（总吨/船长/船宽/型深/客位数）</span>
                        <Button size="small" type="link" style={{ padding: 0, height: 'auto' }}>{sizeOpenVessels[vessel.id] ? '收起' : '展开填写'}</Button>
                      </div>
                      {sizeOpenVessels[vessel.id] && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginTop: 12 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>总吨：</span>
                            <Input value={vessel.grossTonnage} onChange={e => updateVessel(vessel.id, 'grossTonnage', e.target.value)} disabled={isView} style={{ flex: 1, minWidth: 0 }} />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>船长：</span>
                            <Input value={vessel.length} onChange={e => updateVessel(vessel.id, 'length', e.target.value)} disabled={isView} addonAfter="米" style={{ flex: 1, minWidth: 0 }} />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>船宽：</span>
                            <Input value={vessel.width} onChange={e => updateVessel(vessel.id, 'width', e.target.value)} disabled={isView} addonAfter="米" style={{ flex: 1, minWidth: 0 }} />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>型深：</span>
                            <Input value={vessel.depth} onChange={e => updateVessel(vessel.id, 'depth', e.target.value)} disabled={isView} addonAfter="米" style={{ flex: 1, minWidth: 0 }} />
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>客位数：</span>
                            <Input value={vessel.passengerSeats} onChange={e => updateVessel(vessel.id, 'passengerSeats', e.target.value)} disabled={isView} style={{ flex: 1, minWidth: 0 }} />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 产品信息 */}
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid #f0f0f0' }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#555' }}>产品信息</span>
                      {!isView && (vessel.quoteType || 'general') === 'general' && (
                        <Button size="small" icon={<PlusOutlined />} onClick={() => openOptionalModal(vessel.id)}>增配</Button>
                      )}
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>*产品名称：</span>
                        <Select
                          value={vessel.quoteType || 'general'}
                          onChange={(v) => {
                            updateVessel(vessel.id, 'quoteType', v);
                            updateVessel(vessel.id, 'productName', '');
                            updateVessel(vessel.id, 'accessories', []);
                            updateVessel(vessel.id, 'annualFee', '');
                          }}
                          disabled={isView}
                          style={{ width: 110 }}
                          options={[{ value: 'general', label: '通用产品' }, { value: 'custom', label: '定制产品' }]}
                        />
                        {isView ? (
                          <span>{vessel.productName || '-'}</span>
                        ) : (
                          <Select
                            showSearch
                            allowClear
                            placeholder="请选择产品报价"
                            value={vessel.productName || undefined}
                            onChange={(v) => selectTemplate(vessel.id, v)}
                            style={{ width: 280 }}
                            optionFilterProp="label"
                            options={quotationTemplates.filter(t => t.status === '启用' && ((vessel.quoteType || 'general') === 'custom' ? t.type === 'custom' : t.type !== 'custom')).sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || '')).map(t => ({ value: t.name, label: t.name }))}
                          />
                        )}
                      </div>
                      {(vessel.quoteType || 'general') === 'custom' && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>软件定制费：</span>
                          {isView
                            ? <span>{vessel.softwareCustomFee != null && vessel.softwareCustomFee !== '' ? `¥${Number(vessel.softwareCustomFee).toFixed(2)}` : '-'}</span>
                            : <InputNumber size="small" min={0} precision={2} value={vessel.softwareCustomFee || undefined} onChange={v => updateVessel(vessel.id, 'softwareCustomFee', v)} placeholder="请输入" style={{ width: 200 }} />}
                        </div>
                      )}
                    </div>

                    {/* 配件明细表（通用产品：仅设备行，标准耗材已移出、改在施工费用区以一行小字展示；定制产品：全部物料，维持单表不变） */}
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: '#555', paddingBottom: 6, borderBottom: '1px solid #f0f0f0' }}>配件明细表</div>
                    <Table size="small" pagination={false} dataSource={equipAccs} rowKey="id"
                      columns={accessoryColumns}
                      summary={equipSummary}
                    />

                    {/* 年费信息（通用产品：公司底价为模板全年底价；定制产品：毛利=报价×30%、底价=报价×70%；通航情况仅作说明不参与计算） */}
                    <div style={{ marginTop: 16 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#555', paddingBottom: 6, borderBottom: '1px solid #f0f0f0' }}>年费信息</div>
                      <Table size="small" pagination={false} rowKey="key" tableLayout="fixed" dataSource={[{ key: 'annual' }]}
                        columns={[
                          { title: '通航情况', render: () => isView
                            ? navKey
                            : <Select size="small" value={navKey} onChange={val => {
                              if (val === '全年通航') updateVessel(vessel.id, 'navigationType', '全年通航');
                              else {
                                updateVessel(vessel.id, 'navigationType', '有冰封期');
                                updateVessel(vessel.id, 'navigationMonths', Number(val.replace('通航', '').replace('个月', '')));
                              }
                            }} style={{ width: '100%' }}>
                              <Select.Option value="全年通航">全年通航</Select.Option>
                              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(m => <Select.Option key={m} value={`通航${m}个月`}>通航{m}个月</Select.Option>)}
                            </Select> },
                          { title: '含年费', render: () => isView
                            ? `含${Number(vessel.feeIncludedYears) || 1}年`
                            : <Select size="small" value={Number(vessel.feeIncludedYears) || 1} onChange={val => updateVessel(vessel.id, 'feeIncludedYears', val)} style={{ width: '100%' }}
                                options={[{ value: 1, label: '含1年（默认）' }, { value: 2, label: '含2年' }, { value: 3, label: '含3年' }]} /> },
                          { title: '公司底价', align: 'right', render: () => `¥${feeFloor.toFixed(2)}` },
                          { title: '指导价', align: 'right', render: () => isCustomVessel ? '-' : `¥${annualGuide.toFixed(2)}` },
                          { title: '销售报价', align: 'right', render: () => isView ? (vessel.annualFee || '-') : <Input size="small" value={vessel.annualFee} onChange={e => updateVessel(vessel.id, 'annualFee', e.target.value)} disabled={isView} placeholder="请输入" style={{ width: '100%' }} /> },
                          { title: '毛利', align: 'right', render: () => <span style={{ color: annualGross >= 0 ? '#52c41a' : '#ff4d4f' }}>¥{annualGross.toFixed(2)}</span> },
                          { title: '毛利率', align: 'right', render: () => <span style={{ color: annualGross >= 0 ? '#52c41a' : '#ff4d4f' }}>{annualRate}%</span> },
                          { title: '年费说明', render: () => isView ? (vessel.annualFeeDesc || '-') : <Input size="small" value={vessel.annualFeeDesc} onChange={e => updateVessel(vessel.id, 'annualFeeDesc', e.target.value)} disabled={isView} placeholder="请输入年费说明" style={{ width: '100%' }} /> },
                        ]}
                      />
                    </div>
                  </div>

                  {/* 施工费用（施工人员按每条船评估填写；施工评估耗材费计入项目毛利） */}
                  <div>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 12, paddingBottom: 6, borderBottom: '1px solid #f0f0f0' }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: '#555' }}>施工费用</span>
                      <span style={{ fontSize: 11, color: '#999' }}>由施工人员按每条船评估填写；「施工评估耗材费」的报价与成本计入项目毛利，产品标准耗材（模板带出）仅作展示、不计毛利</span>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 118px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>安装费：</span>
                        <Input value={vessel.installFee} onChange={e => updateVessel(vessel.id, 'installFee', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" style={{ flex: 1, minWidth: 0 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 118px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>施工评估耗材费：</span>
                        <Input value={vessel.materialFee} onChange={e => updateVessel(vessel.id, 'materialFee', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" style={{ flex: 1, minWidth: 0 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 118px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>图纸送审费报价：</span>
                        <Input value={vessel.drawingFeeQuote} onChange={e => updateVessel(vessel.id, 'drawingFeeQuote', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" style={{ flex: 1, minWidth: 0 }} />
                      </div>
                      {/* 产品标准耗材（报价模板耗材组带出）合计：独占第二行并跨 2~3 列，左边缘与上方「施工评估耗材费」输入框对齐，nowrap 保证不换行；仅展示不参与毛利计算，无耗材时不显示 */}
                      {consumableAccs.length > 0 && (
                        <div style={{ gridColumn: '2 / 4', paddingLeft: 126, fontSize: 11, color: '#999', lineHeight: '16px', whiteSpace: 'nowrap' }}>产品标准耗材销售价指导价 {fmtMoney(consumableGuideTotal)} 元，出厂价 {fmtMoney(consumableFactoryTotal)} 元</div>
                      )}
                    </div>
                  </div>
                </Card>
                );
              })}
              {!isView && <Button type="dashed" block icon={<PlusOutlined />} onClick={addVessel}>添加船舶</Button>}
            </div>
          </div>

          {/* 右栏 */}
          <div style={{ width: 320, flexShrink: 0 }}>
            {/* 项目合同（报价锁定、合同独立可操作；已通过才能签） */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>项目合同</span>
                {CONTRACT_ALLOWED_STATUS.includes(editData.status) && (editData.contracts || []).length === 0 && (
                  <Button size="small" type="primary" icon={<PlusOutlined />} onClick={openContractNew}>签合同</Button>
                )}
              </div>
              {(editData.contracts || []).map(c => {
                const cs = deriveContractStatus({ contracts: [c] });
                return (
                <div key={c.id} style={{ padding: '10px 12px', background: '#f5f6f8', border: '1px solid #e5e8ee', borderRadius: 8, marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <FileWordOutlined style={{ fontSize: 20, color: '#1677ff' }} />
                    <span style={{ fontWeight: 600, fontSize: 13, flex: 1 }}>{c.name}</span>
                    <Tag color={cs.color}>{cs.text}</Tag>
                  </div>
                  {(c.status === '已驳回' || (c.status === '草稿' && c.approvalRemark)) && c.approvalRemark && (
                    <div style={{ marginTop: 6, fontSize: 12, color: '#cf1322', background: '#fff2f0', border: '1px solid #ffccc7', borderRadius: 4, padding: '4px 8px' }}>{c.status === '已驳回' ? '驳回意见' : '提示'}：{c.approvalRemark}</div>
                  )}
                  <div style={{ marginTop: 8, display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    {(c.status === '草稿' || c.status === '已驳回') && <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openContractEdit(c)}>编辑</Button>}
                    {(c.status === '草稿' || c.status === '已驳回') && <Button type="link" size="small" style={{ padding: 0 }} onClick={() => submitContractApproval(c)}>{c.status === '已驳回' ? '重新提交' : '提交审批'}</Button>}
                    {c.status === '审批中' && <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setProgressContract(c)}>查看进度</Button>}
                    {c.status === '审批中' && <Button type="link" size="small" danger style={{ padding: 0 }} onClick={() => withdrawContract(c)}>撤回</Button>}
                    {c.status === '草稿' && <Button type="link" size="small" danger style={{ padding: 0 }} onClick={() => removeContract(c.id)}>删除</Button>}
                    <Button type="link" size="small" style={{ padding: 0 }} onClick={() => downloadContract(c)}>导出Word</Button>
                  </div>
                </div>
                );
              })}
              {(editData.contracts || []).length === 0 && (
                <div style={{ color: '#bbb', textAlign: 'center', padding: 12 }}>
                  {CONTRACT_ALLOWED_STATUS.includes(editData.status) ? '暂无合同，点击右上角「签合同」创建' : '报价单审批过程中不可创建合同，待审批结束后可签'}
                </div>
              )}
            </div>

            {/* 报价单费用汇总 */}
            <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
              <div style={{ background: '#1677ff', color: '#fff', textAlign: 'center', padding: '10px 0', borderRadius: 6, marginBottom: 16, fontSize: 16, fontWeight: 600 }}>报价单费用汇总</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>船舶数量：</span><span>{(editData.vessels || []).length} 艘</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>设备费用<span style={{ fontSize: 11, color: '#999' }}>（含标准耗材）</span>：</span><span>{editData.totalEquipment} 元</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>安装费用：</span><span>{editData.totalInstall || '待评估'} {editData.totalInstall ? '元' : ''}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>施工评估耗材费：</span><span>{editData.totalMaterial || '待评估'} {editData.totalMaterial ? '元' : ''}</span></div>
              <Divider style={{ margin: '12px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span>优惠折扣：</span>
                {isView ? <span>{editData.discount}折</span> : <Select size="small" value={editData.discount} onChange={val => updateEditData('discount', val)} style={{ width: 100 }}>
                  {[10, 9, 8, 7, 6, 5].map(d => <Select.Option key={d} value={d}>{d}折</Select.Option>)}
                </Select>}
              </div>
              <div style={{ background: '#f0f5ff', padding: 12, borderRadius: 6, marginBottom: 12 }}>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>总报价：设备费+安装费+施工评估耗材费</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#1677ff', textAlign: 'right' }}>{editData.totalPrice} 元</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span>业务费用</span>
                {isView ? <span>{editData.businessFee} 元</span> : <InputNumber size="small" value={editData.businessFee} onChange={val => updateEditData('businessFee', val || 0)} style={{ width: 100 }} />}
              </div>
              <div style={{ fontSize: 11, color: '#999', marginBottom: 12 }}>注：业务费用不对外显示，仅公司两位领导审批时可见。</div>
              <div style={{ background: '#f6ffed', padding: 12, borderRadius: 6 }}>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>实际售价：设备费+安装费+施工评估耗材费</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#52c41a', textAlign: 'right' }}>{editData.actualPrice} 元</div>
              </div>
              {/* 汇总销售毛利已移除：报价阶段施工评估耗材费未填写，毛利算不准，统一由审批池核算 */}
            </Card>

            {/* 操作按钮 */}
            {!isView && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Button type="primary" block size="large" onClick={handleSubmitCountersign}>提交施工部门会签</Button>
                <Button block size="large" style={{ background: '#52c41a', borderColor: '#52c41a', color: '#fff' }} onClick={handleSaveDraft}>保存草稿</Button>
                <Button block size="large" onClick={handleSubmitApproval}>直接提交公司领导审批</Button>
              </div>
            )}
          </div>
        </div>
      </Modal>}

      {/* 配件销售弹窗 */}
      <SalesApplyModal open={salesApplyOpen} onClose={() => setSalesApplyOpen(false)} />

      {/* 新增/编辑合同弹窗 */}
      <ContractFormModal open={contractModalOpen} initial={editingContract} defaultCustomer={editData?.customerName} defaultSalesCompany={editData?.salesCompany} quotationStatus={(list.find(x => x.id === contractTargetId) || editData || {}).status} onClose={() => setContractModalOpen(false)} onSave={saveContract} onSubmit={submitContractFromModal} />
      
            {/* 合同审批进度（复用会签流程可视化） */}
            <Modal title="合同审批进度" open={!!progressContract} onCancel={() => setProgressContract(null)} footer={<Button onClick={() => setProgressContract(null)}>关闭</Button>} width={420}>
              {progressContract && (
                <div style={{ padding: '8px 4px' }}>
                  {(progressContract.countersignFlow || []).length === 0 && <div style={{ color: '#999', textAlign: 'center', padding: 20 }}>暂无审批流程</div>}
                  {(progressContract.countersignFlow || []).map((s, i, arr) => {
                    const st = CS_COLOR[s.status] || CS_COLOR['待处理'];
                    return (
                      <div key={i} style={{ display: 'flex' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginRight: 10 }}>
                          <div style={{ width: 12, height: 12, borderRadius: '50%', background: st.color, marginTop: 3 }} />
                          {i < arr.length - 1 && <div style={{ width: 2, flex: 1, minHeight: 20, borderLeft: '2px dashed #d9d9d9', margin: '3px 0' }} />}
                        </div>
                        <div style={{ paddingBottom: 14, flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 14, fontWeight: 600 }}>{s.name}</span>
                            <Tag color={st.tag} style={{ margin: 0 }}>{s.status}</Tag>
                          </div>
                          {s.time && <div style={{ fontSize: 12, color: '#999', marginTop: 2 }}>{s.time}</div>}
                          {s.user && <div style={{ fontSize: 12, color: '#666', marginTop: 1 }}>{s.user}</div>}
                          {s.comment && <div style={{ fontSize: 12, color: '#666', background: '#f6f8fa', borderRadius: 4, padding: '4px 8px', marginTop: 4 }}>{s.comment}</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Modal>


      {/* 增配弹窗 */}
      <Modal
        title="选择可选购设备"
        open={optionalModalOpen}
        onOk={confirmOptional}
        onCancel={() => setOptionalModalOpen(false)}
        width={900}
        okText="确认添加"
        cancelText="取消"
      >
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
    </div>
  );
}
