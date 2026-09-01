import { useState } from 'react';
import { Table, Card, Input, Button, Select, DatePicker, Tag, Modal, Form, InputNumber, Radio, Space, message, Divider, Empty, Checkbox } from 'antd';
import { SearchOutlined, PlusOutlined, UploadOutlined, AppstoreOutlined, RightOutlined, DownOutlined, ShoppingCartOutlined, DeleteOutlined, CheckCircleFilled } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import SalesApplyModal from './SalesApply';

const { RangePicker } = DatePicker;
const STATUSES = ['草稿', '会签中', '会签完成，待提交', '待总经理审批', '待总经办审批', '已通过', '已驳回', '已作废'];
const STATUS_COLORS = { '草稿': 'default', '会签中': 'processing', '会签完成，待提交': 'warning', '待总经理审批': 'warning', '待总经办审批': 'warning', '已通过': 'success', '已驳回': 'error', '已作废': 'error' };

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
    { title: '项目合同', width: 140, render: (_, r) => `${r.contractProvider || '-'}；法务审核（${r.contractLegal ? '√' : 'x'}）` },
    { title: '状态', dataIndex: 'status', width: 130, render: v => getStatusTag(v) },
    { title: '更新人', dataIndex: 'updater', width: 90 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 200, fixed: 'right',
      render: (_, r) => (
        <Space size={4}>
          {['草稿', '会签中', '会签完成，待提交'].includes(r.status) && <Button type="link" size="small" onClick={() => openEdit(r)}>编辑</Button>}
          <Button type="link" size="small" onClick={() => openView(r)}>查看</Button>
          <Button type="link" size="small">报价单</Button>
          <Button type="link" size="small" disabled>合同</Button>
          {['会签中', '会签完成，待提交', '待总经理审批', '待总经办审批'].includes(r.status) && <Button type="link" size="small" danger onClick={() => handleWithdraw(r)}>撤回</Button>}
          {r.status === '已通过' && <Button type="link" size="small" danger onClick={() => handleVoid(r)}>作废</Button>}
        </Space>
      ),
    },
  ];

  const handleWithdraw = (r) => {
    save(list.map(x => x.id === r.id ? { ...x, status: '草稿' } : x));
    // 同步取消审批池中该报价的待审批记录
    const approvals = getData('approvalPool') || [];
    setData('approvalPool', approvals.filter(a => !(a.bizId === r.id && a.status === '待审批')));
    message.success('已撤回，审批池中对应待办已取消');
  };
  const handleVoid = (r) => { save(list.map(x => x.id === r.id ? { ...x, status: '已作废' } : x)); message.success('已作废'); };

  // 组件销售弹窗（产品销售申请）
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
  // 产品定制库弹窗（定制产品报价勾选物料带入）
  const [customLibOpen, setCustomLibOpen] = useState(false);
  const [customLibVid, setCustomLibVid] = useState(null);
  const [customQuoteName, setCustomQuoteName] = useState(undefined);
  const [customSelectedIds, setCustomSelectedIds] = useState([]);

  const openEdit = (record) => {
    setIsView(false);
    const data = record ? JSON.parse(JSON.stringify(record)) : {
      id: genId('SQ'), quotationNo: genQuotationNo(), customerName: '', constructionMethod: '航易安装', installFeeScope: '', status: '草稿',
      updater: '当前用户', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      projectName: '', customerContact: '', customerPhone: '', salesCompany: '广州航易科技',
      stageProduct: false, stageConstruction: false, stageAcceptance: false, stageDrawing: false,
      contractProvider: '客户提供', contractLegal: false,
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
      contractProvider: data.contractProvider, contractLegal: data.contractLegal,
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

  // ===== 毛利计算（与审批池同口径：毛利 = 实际售价 − 出厂价合计 − 实施成本预估） =====
  const fmtMoney = (v) => (v == null || isNaN(v) ? '0' : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
  // 毛利率：毛利 ÷ 实际售价，保留两位小数
  const grossRateOf = (gross, sale) => (sale > 0 ? Math.round((gross / sale) * 10000) / 100 : 0);
  // 单船出厂价合计 = Σ(配件出厂价 × 数量)，耗材不计入设备成本（模板耗材组物料带 isConsumable 标记）
  const vesselFactoryTotal = (v) => (v.accessories || []).filter(a => !a.isConsumable).reduce((s, a) => s + ((Number(a.factoryPrice) || 0) * (a.qty || 0)), 0);
  // 单船耗材总价（销售价侧）：项目毛利计算时剔除，避免与工程部会签耗材重复计毛利
  const vesselConsumableTotal = (v) => (v.accessories || []).filter(a => a.isConsumable).reduce((s, a) => s + (a.totalPrice || 0), 0);
  // 单船实施成本预估 = 安装成本预估 + 耗材成本预估 + 图纸送审费（公司包时安装成本不计入毛利）
  const vesselImplementEst = (v) => ((editData?.installFeeScope === '公司包') ? 0 : (parseFloat(v.installCostEstimate) || 0)) + (parseFloat(v.materialCostEstimate) || 0) + (parseFloat(v.drawingFee) || 0);
  // 赠送年费成本：设备报价默认含1年年费，选含N年（N>1）时，多送的 (N-1) 年年费作为成本计入项目毛利；定制产品按年费底价口径（报价×70%）
  const vesselGiftFeeCost = (v) => {
    const years = Number(v.feeIncludedYears) || 1;
    if (years <= 1) return 0;
    const floor = (v.quoteType || 'general') === 'custom' ? (Number(v.annualFee) || 0) * 0.7 : annualFeeFloorOf(v);
    return (years - 1) * floor;
  };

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
    const existIdx = list.findIndex(x => x.id === updated.id);
    const newList = existIdx >= 0 ? [...list.slice(0, existIdx), updated, ...list.slice(existIdx + 1)] : [...list, updated];
    save(newList);
    // 写入审批池（待总经理审批）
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
    };
    setData('approvalPool', [...approvals, newApproval]);
    message.success('已提交公司领导审批，进入审批池');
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
    isKit: true,
  });
  // 产品名称下拉选择模板：带出必选（套装）配件（出厂价未填写的物料不带出），数量可自行修改；年费金额自动带出模板年费销售指导价
  const selectTemplate = (vid, templateName) => {
    if (!templateName) {
      updateVessel(vid, 'productName', '');
      updateVessel(vid, 'accessories', []);
      updateVessel(vid, 'annualFee', '');
      return;
    }
    const template = quotationTemplates.find(t => t.name === templateName);
    if (!template) return;
    const requiredItems = (template.items || [])
      .filter(i => i.isKit && Number(i.factoryPrice) > 0)
      .map(mapTemplateAccessory);
    updateVessel(vid, 'productName', template.name);
    updateVessel(vid, 'accessories', requiredItems);
    updateVessel(vid, 'annualFee', template.annualFeeGuide ?? '');
    message.success(`已带入 ${requiredItems.length} 个必选配件，年费金额已带出模板销售指导价`);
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
    // 过滤已添加的
    const existingCodes = new Set((vessel.accessories || []).map(a => a.materialCode));
    const available = optionalList.filter(i => !existingCodes.has(i.materialCode));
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

  // 定制产品报价列表（类型=custom 且启用）
  const customQuotes = quotationTemplates.filter(t => t.status === '启用' && t.type === 'custom').sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''));
  const customQuoteDetail = customQuotes.find(t => t.name === customQuoteName);
  // 定制库物料按模板配置的分组字段归组（与产品报价管理一致；旧数据无 group 字段统一归入组件组）
  const customLibGroups = {
    '主机': (customQuoteDetail?.items || []).filter(it => it.group === '主机'),
    '组件': (customQuoteDetail?.items || []).filter(it => (it.group || '组件') === '组件'),
    '耗材': (customQuoteDetail?.items || []).filter(it => it.group === '耗材'),
  };
  // 选配引导统计：按主机/组件/耗材分组统计购物车已选物料种类
  const guideStats = { '主机': 0, '组件': 0, '耗材': 0 };
  customSelectedIds.forEach(sel => {
    const it = (customQuoteDetail?.items || []).find(i => i.id === sel.id);
    const g = it ? (it.group || '组件') : null;
    if (g) guideStats[g] += 1;
  });

  // 打开产品定制库弹窗
  const openCustomLib = (vid) => {
    setCustomLibVid(vid);
    // 默认选中定制产品列表第一个（按更新时间倒序），打开即有数据
    setCustomQuoteName(customQuotes[0]?.name);
    setCustomSelectedIds([]);
    setCustomLibOpen(true);
  };

  // 定制库单项勾选切换：勾选加入购物车（默认数量 1），取消则移除
  const toggleCustomItem = (id, checked) => {
    setCustomSelectedIds(prev => checked
      ? (prev.some(x => x.id === id) ? prev : [...prev, { id, qty: 1 }])
      : prev.filter(x => x.id !== id));
  };

  // 购物车移除单个已选物料（同步取消勾选）
  const removeCustomSelected = (id) => {
    setCustomSelectedIds(prev => prev.filter(x => x.id !== id));
  };

  // 购物车数量修改（最小 1）
  const updateCustomQty = (id, qty) => {
    setCustomSelectedIds(prev => prev.map(x => x.id === id ? { ...x, qty: (qty && qty > 0) ? qty : 1 } : x));
  };

  // 确认勾选定制物料带入配件表（数量取购物车数量；年费金额带出指导价）
  const confirmCustomLib = () => {
    if (!customQuoteName) { message.warning('请选择定制产品报价'); return; }
    if (customSelectedIds.length === 0) { message.warning('请勾选物料'); return; }
    const rows = customSelectedIds.map(sel => {
      const it = (customQuoteDetail?.items || []).find(i => i.id === sel.id);
      if (!it) return null;
      const guide = Number(it.guidePrice) || 0;
      const qty = sel.qty || 1;
      return {
        id: genId('A'),
        name: it.materialName,
        materialCode: it.materialCode || '',
        categoryName: it.categoryName || '',
        config: it.model || '',
        configDesc: it.config || '',
        manufacturer: it.manufacturer || '',
        qty,
        factoryPrice: Number(it.factoryPrice) || 0,
        guidePrice: guide,
        quotePrice: guide,
        totalPrice: guide * qty,
        remark: it.remark || '',
        fromTemplate: true,
        isKit: false,
      };
    }).filter(Boolean);
    const vessel = editData.vessels.find(v => v.id === customLibVid);
    updateVessel(customLibVid, 'accessories', [...(vessel?.accessories || []), ...rows]);
    updateVessel(customLibVid, 'productName', customQuoteName);
    updateVessel(customLibVid, 'annualFee', customQuoteDetail?.annualFeeGuide ?? '');
    setCustomLibOpen(false);
    message.success(`已带入 ${rows.length} 个物料，年费金额已带出销售指导价`);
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

  // 合同管理
  const addContract = () => {
    const newContract = { id: genId('C'), name: '' };
    updateEditData('contracts', [...(editData.contracts || []), newContract]);
  };
  const updateContract = (cid, key, value) => {
    updateEditData('contracts', editData.contracts.map(c => c.id === cid ? { ...c, [key]: value } : c));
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
          <Button icon={<PlusOutlined />} onClick={() => setSalesApplyOpen(true)}>组件销售</Button>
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
                        {(vessel.quoteType || 'general') === 'custom' ? (
                          isView
                            ? <span>{vessel.productName || '-'}</span>
                            : <Space size={8}>
                              <Input size="small" placeholder="请输入产品名称" value={vessel.productName || ''} onChange={e => updateVessel(vessel.id, 'productName', e.target.value)} style={{ width: 200 }} />
                              <Button size="small" type="primary" icon={<AppstoreOutlined />} onClick={() => openCustomLib(vessel.id)}>产品定制库</Button>
                            </Space>
                        ) : (
                          <Select
                            showSearch
                            allowClear
                            placeholder="请选择产品报价"
                            value={vessel.productName || undefined}
                            onChange={(v) => selectTemplate(vessel.id, v)}
                            disabled={isView}
                            style={{ width: 280 }}
                            optionFilterProp="label"
                            options={quotationTemplates.filter(t => t.status === '启用' && t.type !== 'custom').sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || '')).map(t => ({ value: t.name, label: t.name }))}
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

                    {/* 配件明细表 */}
                    <Table size="small" pagination={false} dataSource={vessel.accessories || []} rowKey="id"
                      columns={[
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
                      ]}
                      summary={() => {
                        const accs = vessel.accessories || [];
                        // 耗材不计入设备毛利：出厂价合计与毛利合计均剔除耗材行（耗材行级毛利仍照常展示）
                        const equipAccs = accs.filter(a => !a.isConsumable);
                        const totalFactory = equipAccs.reduce((s, a) => s + (Number(a.factoryPrice) || 0) * (a.qty || 1), 0);
                        const totalGuide = accs.reduce((s, a) => s + (Number(a.guidePrice) || 0) * (a.qty || 1), 0);
                        const totalPrice = accs.reduce((s, a) => s + (a.totalPrice || 0), 0);
                        const grossSum = equipAccs.reduce((s, a) => s + (a.totalPrice || 0), 0) - totalFactory;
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
                      }}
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

                  {/* 施工费用 */}
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#555', paddingBottom: 6, borderBottom: '1px solid #f0f0f0' }}>施工费用</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>安装费：</span>
                        <Input value={vessel.installFee} onChange={e => updateVessel(vessel.id, 'installFee', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" style={{ flex: 1, minWidth: 0 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>耗材费：</span>
                        <Input value={vessel.materialFee} onChange={e => updateVessel(vessel.id, 'materialFee', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" style={{ flex: 1, minWidth: 0 }} />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: '0 0 100px', textAlign: 'right', paddingRight: 8, color: 'rgba(0,0,0,0.88)', whiteSpace: 'nowrap' }}>图纸送审费报价：</span>
                        <Input value={vessel.drawingFeeQuote} onChange={e => updateVessel(vessel.id, 'drawingFeeQuote', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" style={{ flex: 1, minWidth: 0 }} />
                      </div>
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
            {/* 项目合同 */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>项目合同</span>
                {!isView && <Button size="small" type="primary" icon={<PlusOutlined />} onClick={addContract} disabled>创建</Button>}
              </div>
              {(editData.contracts || []).map(c => (
                <div key={c.id} style={{ padding: '8px 12px', background: '#fafafa', borderRadius: 6, marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input type="checkbox" checked readOnly />
                    {isView ? <span>{c.name}</span> : <Input size="small" value={c.name} onChange={e => updateContract(c.id, 'name', e.target.value)} disabled style={{ width: 200 }} />}
                  </div>
                  {!isView && <Space size={4}><Button type="link" size="small" disabled>编辑</Button><Button type="link" size="small" disabled>下载</Button><Button type="link" size="small" danger disabled>删除</Button></Space>}
                </div>
              ))}
              {(editData.contracts || []).length === 0 && <div style={{ color: '#bbb', textAlign: 'center', padding: 12 }}>暂无合同</div>}
            </div>

            {/* 报价单费用汇总 */}
            <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
              <div style={{ background: '#1677ff', color: '#fff', textAlign: 'center', padding: '10px 0', borderRadius: 6, marginBottom: 16, fontSize: 16, fontWeight: 600 }}>报价单费用汇总</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>船舶数量：</span><span>{(editData.vessels || []).length} 艘</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>设备费用：</span><span>{editData.totalEquipment} 元</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>安装费用：</span><span>{editData.totalInstall || '待评估'} {editData.totalInstall ? '元' : ''}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>耗材费用：</span><span>{editData.totalMaterial || '待评估'} {editData.totalMaterial ? '元' : ''}</span></div>
              <Divider style={{ margin: '12px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span>优惠折扣：</span>
                {isView ? <span>{editData.discount}折</span> : <Select size="small" value={editData.discount} onChange={val => updateEditData('discount', val)} style={{ width: 100 }}>
                  {[10, 9, 8, 7, 6, 5].map(d => <Select.Option key={d} value={d}>{d}折</Select.Option>)}
                </Select>}
              </div>
              <div style={{ background: '#f0f5ff', padding: 12, borderRadius: 6, marginBottom: 12 }}>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>总报价：设备费+安装费+耗材费</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#1677ff', textAlign: 'right' }}>{editData.totalPrice} 元</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span>业务费用</span>
                {isView ? <span>{editData.businessFee} 元</span> : <InputNumber size="small" value={editData.businessFee} onChange={val => updateEditData('businessFee', val || 0)} style={{ width: 100 }} />}
              </div>
              <div style={{ fontSize: 11, color: '#999', marginBottom: 12 }}>注：业务费用不对外显示，仅公司两位领导审批时可见。</div>
              <div style={{ background: '#f6ffed', padding: 12, borderRadius: 6 }}>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>实际售价：设备费+安装费+耗材费</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#52c41a', textAlign: 'right' }}>{editData.actualPrice} 元</div>
              </div>
              {(() => {
                const factoryTotalAll = (editData.vessels || []).reduce((s, v) => s + vesselFactoryTotal(v), 0);
                const implementEstAll = (editData.vessels || []).reduce((s, v) => s + vesselImplementEst(v), 0);
                const giftFeeAll = (editData.vessels || []).reduce((s, v) => s + vesselGiftFeeCost(v), 0);
                // 耗材剔除：销售价（耗材总价）与成本（出厂价合计）两边都不计入设备毛利，避免与工程部会签耗材重复计毛利
                const consumableAll = (editData.vessels || []).reduce((s, v) => s + vesselConsumableTotal(v), 0);
                const grossAll = (editData.actualPrice || 0) - consumableAll - factoryTotalAll - implementEstAll - giftFeeAll;
                const rateAll = grossRateOf(grossAll, (editData.actualPrice || 0) - consumableAll);
                return (
                  <div style={{ marginTop: 12, padding: 12, borderRadius: 6, background: '#fffbe6' }}>
                    <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>销售毛利：实际售价 − 设备费 − 耗材费 − 实施成本预估 − 赠送年费成本</div>
                    <div style={{ fontSize: 22, fontWeight: 700, color: grossAll >= 0 ? '#52c41a' : '#ff4d4f', textAlign: 'right' }}>{fmtMoney(grossAll)} 元</div>
                    <div style={{ fontSize: 12, color: '#999', marginTop: 4, textAlign: 'right' }}>设备费 {fmtMoney(factoryTotalAll)} 元 ｜ 耗材费 {fmtMoney(consumableAll)} 元 ｜ 实施成本 {fmtMoney(implementEstAll)} 元 ｜ 额外赠送年费成本 {fmtMoney(giftFeeAll)} 元 ｜ 毛利率 {rateAll}%</div>
                  </div>
                );
              })()}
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

      {/* 组件销售弹窗 */}
      <SalesApplyModal open={salesApplyOpen} onClose={() => setSalesApplyOpen(false)} />

      {/* 产品定制库弹窗（定制产品报价物料勾选带入，左侧主机/组件/耗材分组 + 右侧购物车） */}
      <Modal title="产品定制库" open={customLibOpen} onOk={confirmCustomLib} onCancel={() => setCustomLibOpen(false)} width={1280} okText="确认带入" cancelText="取消">
        <div style={{ display: 'flex', gap: 16 }}>
          {/* 左侧：产品选择 + 主机/组件/耗材三个大横框 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <Select
              showSearch
              placeholder="请选择定制产品报价"
              value={customQuoteName}
              onChange={(v) => { setCustomQuoteName(v); setCustomSelectedIds([]); }}
              style={{ width: 220, marginBottom: 12 }}
              optionFilterProp="label"
              options={customQuotes.map(t => ({ value: t.name, label: t.name }))}
            />
            {['主机', '组件', '耗材'].map(g => {
              const items = customLibGroups[g] || [];
              const selectedCount = items.filter(it => customSelectedIds.some(x => x.id === it.id)).length;
              return (
                <div key={g} style={{ border: '1px solid #e8e8e8', borderRadius: 8, marginBottom: 12, overflow: 'hidden' }}>
                  <div style={{ background: '#fafafa', padding: '8px 12px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontWeight: 'bold', fontSize: 14 }}>{g}</span>
                    <span style={{ color: '#999', fontSize: 12 }}>{items.length} 种</span>
                    {selectedCount > 0 && <Tag color="green" style={{ marginLeft: 'auto', marginRight: 0 }}>已选 {selectedCount} 种</Tag>}
                  </div>
                  <div style={{ padding: '8px 12px 12px', overflow: 'hidden' }}>
                    <Table
                      size="small"
                      pagination={false}
                      tableLayout="fixed"
                      columns={[
                        { title: '名称', dataIndex: 'materialName', width: '40%', ellipsis: true, render: (v, it) => (
                          <span>
                            <span style={{ color: '#999', fontSize: 12, fontFamily: 'monospace', marginRight: 4 }}>{it.materialCode || ''}</span>
                            {v || '-'}
                          </span>
                        ) },
                        { title: '型号', dataIndex: 'model', width: '26%', ellipsis: true, render: v => v || '-' },
                        { title: '厂家', dataIndex: 'manufacturer', width: '26%', ellipsis: true, render: v => v || '-' },
                        { title: '操作', width: 60, align: 'center', render: (_, it) => {
                          const checked = customSelectedIds.some(x => x.id === it.id);
                          return <Checkbox checked={checked} onChange={e => toggleCustomItem(it.id, e.target.checked)} />;
                        } },
                      ]}
                      dataSource={items}
                      rowKey="id"
                      locale={{ emptyText: '暂无该分组物料' }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* 右侧：已选物料购物车（含数量） */}
          <div style={{ width: 290, flexShrink: 0, borderLeft: '1px solid #f0f0f0', paddingLeft: 16 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShoppingCartOutlined style={{ color: '#fa8c16' }} /> 已选物料
              <span style={{ color: '#999', fontWeight: 400, fontSize: 12 }}>（共 {customSelectedIds.reduce((s, x) => s + (x.qty || 0), 0)} 件）</span>
            </div>

            {/* 选配引导：主机/组件/耗材已选统计（横向排列，虚线连接） */}
            <div style={{ marginBottom: 12, paddingBottom: 12, borderBottom: '1px solid #f0f0f0' }}>
              <div style={{ fontWeight: 'bold', marginBottom: 8, fontSize: 13, color: '#555' }}>选配引导</div>
              <div style={{ display: 'flex', alignItems: 'flex-start' }}>
                {['主机', '组件', '耗材'].map((g, idx) => {
                  const n = guideStats[g];
                  return (
                    <div key={g} style={{ display: 'flex', alignItems: 'flex-start', flex: idx === 0 ? 'none' : 1, minWidth: 0 }}>
                      {idx > 0 && <div style={{ flex: 1, borderTop: '1px dashed #d9d9d9', marginTop: 8, minWidth: 10 }} />}
                      <div style={{ textAlign: 'center', flexShrink: 0, padding: idx > 0 ? '0 4px' : '4px 0' }}>
                        {n > 0 ? (
                          <CheckCircleFilled style={{ color: '#52c41a', fontSize: 16 }} />
                        ) : (
                          <span style={{ width: 14, height: 14, borderRadius: '50%', border: '2px solid #bfbfbf', display: 'inline-block' }} />
                        )}
                        <div style={{ fontSize: 12, marginTop: 4, color: n > 0 ? '#52c41a' : '#999', fontWeight: n > 0 ? 500 : 400, whiteSpace: 'nowrap' }}>
                          {g}{n > 0 ? ` ${n}种` : ' 未选'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {customSelectedIds.length === 0 ? (
              <Empty description="尚未勾选物料" image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ marginTop: 40 }} />
            ) : (
              <div style={{ maxHeight: 320, overflowY: 'auto' }}>
                {customSelectedIds.map(sel => {
                  const item = (customQuoteDetail?.items || []).find(i => i.id === sel.id);
                  if (!item) return null;
                  return (
                    <div key={sel.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderBottom: '1px solid #f5f5f5' }}>
                      <div style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <span style={{ color: '#999', marginRight: 4, fontFamily: 'monospace' }}>{item.materialCode || ''}</span>
                        <span style={{ fontWeight: 500 }}>{item.materialName || '-'}</span>
                      </div>
                      <InputNumber size="small" min={1} max={999} value={sel.qty} onChange={v => updateCustomQty(sel.id, v)} style={{ width: 66 }} />
                      <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={() => removeCustomSelected(sel.id)} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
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
