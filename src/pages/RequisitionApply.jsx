import { useState } from 'react';
import { Table, Button, Modal, Select, InputNumber, Input, Card, message, Space, Tag, Popconfirm, Cascader } from 'antd';
import { PlusOutlined, SearchOutlined, SettingOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import MaterialCartModal from '../components/MaterialCartModal';
import ProductAssembleModal from '../components/ProductAssembleModal';
import AssemblyTestRegister from '../components/AssemblyTestRegister';

const FLOW_STATUSES = ['待处理', '已处理', '草稿'];

// 领用类型标签颜色
const TYPE_COLOR = { '装配领用出库': 'blue', '出厂领用出库': 'cyan', '销售发货出库': 'orange', '维修领用出库': 'purple' };

// 设备型号选项（与产品报价管理 QuotationTemplate.jsx 保持一致）
const DEVICE_MODELS = ['3068', '5068', '6068', '3168', '5168', '6168', '货仓监控', '一体机', '值班室监控'];

/**
 * 领用申请页面
 * 由装配库页面的「物料领用」功能独立而来：数据流、功能均不变，
 * 仅入口 UI 变化。提交后写入 assemblyOutbounds（方向=出库），
 * 并同步推送 ioProcessQueue，由「出入库办理」页面扫码出库。
 */
export default function RequisitionApply() {
  const [list, setList] = useState(getData('assemblyOutbounds') || []);
  const materialInfos = getData('materialInfos') || [];
  const [assembleOpen, setAssembleOpen] = useState(false);
  // 页面视图：list=领料单列表（默认），template=领料模版设置（按钮进入）
  const [view, setView] = useState('list');

  const save = (d) => { setList(d); setData('assemblyOutbounds', d); };
  const genOrderNo = () => dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');

  // ===== 装配部可用库存（供物料退库选择，实时计算） =====
  const asRows = [];
  const allOuts = getData('assemblyOutbounds') || [];
  // 已办理完成的装配领用出库 → 入账
  allOuts.filter(r => r.direction === '出库' && r.type === '装配领用出库' && r.status === '已处理')
    .forEach(r => (r.items || []).forEach(i => asRows.push({ materialCode: i.materialCode, materialName: i.materialName, qty: i.outboundQty || i.qty || 0 })));
  // 已装配完成的成品 → 消耗扣减
  allOuts.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status !== '草稿')
    .forEach(r => (r.items || []).forEach(i => asRows.push({ materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
  // 已提交的物料退库 → 扣减（提交即减少部门库存）
  allOuts.filter(r => r.direction === '入库' && r.type === '物料退库' && r.status !== '草稿')
    .forEach(r => (r.items || []).forEach(i => asRows.push({ materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
  const asMap = {};
  asRows.forEach(r => { asMap[r.materialCode] = (asMap[r.materialCode] || 0) + (r.qty || 0); });
  const deptStock = Object.entries(asMap)
    .filter(([, qty]) => qty > 0)
    .map(([code, qty]) => {
      const m = materialInfos.find(x => x.code === code) || {};
      return { materialCode: code, materialName: m.name || code, model: m.model || '-', unit: m.unit || '个', stockQty: qty };
    });

  // ===== 领用申请列表（方向=出库） =====
  const [noFilter, setNoFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // 领用申请列表：按发起时间倒序（最新单在最上面）
  const requisitionList = list
    .filter(r => r.direction === '出库')
    .sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''));
  const filteredList = requisitionList.filter(r => {
    const matchNo = !noFilter || r.orderNo.includes(noFilter);
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchNo && matchStatus;
  });

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '发起时间', dataIndex: 'createTime', width: 170 },
    { title: '领用单号', dataIndex: 'orderNo', width: 170 },
    { title: '类型', dataIndex: 'type', width: 120, render: v => <Tag color={TYPE_COLOR[v] || 'default'} style={{ margin: 0 }}>{v}</Tag> },
    { title: '设备型号', dataIndex: 'deviceModel', width: 110, render: v => v || '-' },
    {
      title: '领用物料', width: 240,
      render: (_, r) => {
        const items = r.items || [];
        if (items.length === 0) return '-';
        const shown = items.slice(0, 3);
        const rest = items.length - 3;
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {shown.map((it, i) => (
              <Tag key={i} style={{ margin: 0, borderRadius: 4, fontSize: 12 }}>{it.materialName}</Tag>
            ))}
            {rest > 0 && <span style={{ color: '#8c8c8c', fontSize: 12, lineHeight: '22px' }}>...共{items.length}种</span>}
          </div>
        );
      },
    },
    {
      title: '关联船舶', width: 150,
      render: (_, r) => (r.vesselNames && r.vesselNames.length > 0)
        ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{r.vesselNames.map(n => <Tag key={n} color="cyan" style={{ margin: 0, fontSize: 12 }}>{n}</Tag>)}</div>
        : '-',
    },
    { title: '总数量', dataIndex: 'materialQty', width: 90 },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => v === '待处理' ? <span style={{ color: '#ff4d4f' }}>{v}</span> : v === '已处理' ? <Tag color="green">{v}</Tag> : <Tag>{v}</Tag> },
    { title: '操作', width: 120, fixed: 'right', render: (_, r) => r.status === '待处理' ? <Button type="link" size="small" danger onClick={() => { save(list.map(x => x.orderNo === r.orderNo ? { ...x, status: '草稿' } : x)); message.success('已撤回'); }}>撤回</Button> : (
      <Space size={0}>
        {r.status === '草稿' && <Button type="link" size="small" onClick={() => openOutboundEdit(r)}>编辑</Button>}
        <Button type="link" size="small" onClick={() => { setViewRecord(r); setViewOpen(true); }}>查看</Button>
      </Space>
    ) },
  ];

  // ===== 领料单弹窗（装配领料单 / 出厂领料单共用同一表单，按模式定出库类型） =====
  const [outboundModalOpen, setOutboundModalOpen] = useState(false);
  const [outboundMode, setOutboundMode] = useState('assemble'); // assemble=装配领料单，factory=出厂领料单
  // 正在编辑的领料单号（草稿编辑；null 表示新建）
  const [editOrderNo, setEditOrderNo] = useState(null);
  const [outboundItems, setOutboundItems] = useState([]);
  // 产品分类/版本：二级联动下拉（一级=分类，二级=版本），值 [category, version]；仅作记录，不参与带出物料
  const [catVer, setCatVer] = useState(undefined);
  const [deviceModelSel, setDeviceModelSel] = useState(undefined);
  // 领料模版：选哪个模版就带出哪个模版的物料（装配领料单全局下拉）
  const [tplSel, setTplSel] = useState(undefined);
  // 出厂领料单：每条船各自关联一个领料模版（一船一张物料单），key=船舶key，value=模版id
  const [vesselTplMap, setVesselTplMap] = useState({});
  const [selectMaterialOpen, setSelectMaterialOpen] = useState(false);
  const [selectedVesselIds, setSelectedVesselIds] = useState([]);
  const [implPickOpen, setImplPickOpen] = useState(false);
  const [pickVesselIds, setPickVesselIds] = useState([]);
  const [implSearch, setImplSearch] = useState('');
  const outboundType = outboundMode === 'assemble' ? '装配领用出库' : '出厂领用出库';
  // 销售实施申请单（供装配领用出库关联选择；船舶扁平列表，key = 实施单id::船舶id）
  const impls = getData('salesImplementations') || [];
  const vesselRows = impls
    .filter(i => (i.vessels || []).length > 0 && i.status !== '草稿')
    .flatMap(i => (i.vessels || []).map(v => ({
      key: `${i.id}::${v.id}`,
      implName: i.projectName || '未命名项目',
      implId: i.id,
      vesselName: v.vesselName || '未命名',
      vesselCompany: i.companyName || '-',
      salesman: i.applicant || '-',
      productType: v.productType || '-',
      equipmentConfig: v.equipmentConfig || '-',
    })));
  const filteredVesselRows = vesselRows.filter(r => !implSearch || r.vesselName.includes(implSearch) || r.implName.includes(implSearch));
  const selectedVesselNames = selectedVesselIds.map(k => vesselRows.find(r => r.key === k)?.vesselName).filter(Boolean);
  const selectedImplNames = [...new Set(selectedVesselIds.map(k => vesselRows.find(r => r.key === k)?.implName).filter(Boolean))];
  const openOutboundModal = (mode = 'assemble') => { setOutboundMode(mode); setEditOrderNo(null); setSelectedVesselIds([]); setOutboundItems([]); setCatVer(undefined); setDeviceModelSel(undefined); setTplSel(undefined); setVesselTplMap({}); setOutboundModalOpen(true); };

  // 编辑草稿领料单（撤回后可编辑）：回填弹窗字段与物料清单，保存时更新原单而非新增
  const openOutboundEdit = (r) => {
    const mode = r.type === '装配领用出库' ? 'assemble' : 'factory';
    setOutboundMode(mode);
    setEditOrderNo(r.orderNo);
    setOutboundItems((r.items || []).map(i => ({ ...i })));
    setCatVer(r.category ? [r.category, r.version].filter(Boolean) : undefined);
    setDeviceModelSel(r.deviceModel || undefined);
    // 领料模版按名称回填（模版改名或删除则不回填）
    const tpls = getData('requisitionTemplates') || [];
    const tpl = r.templateName ? tpls.find(t => t.name === r.templateName) : null;
    setTplSel(tpl ? tpl.id : undefined);
    // 出厂领料单：按船名尽力还原所选船舶与每船所选模版（一船一模版）
    setSelectedVesselIds(mode === 'factory' ? (r.vesselNames || []).map(n => vesselRows.find(v => v.vesselName === n)?.key).filter(Boolean) : []);
    const vtpl = {};
    if (mode === 'factory') {
      (r.vesselTemplates || []).forEach(vt => {
        const k = vesselRows.find(x => x.vesselName === vt.vesselName)?.key;
        const t = vt.templateName ? tpls.find(x => x.name === vt.templateName) : null;
        if (k && t) vtpl[k] = t.id;
      });
    }
    setVesselTplMap(vtpl);
    setOutboundModalOpen(true);
  };

  // 领料模版展示名：分类 / 版本 / 型号（设置页辅助展示；领料单选择只看模版名称）
  const tplLabel = (t) => `${t.category} / ${t.version} / ${t.deviceModel}`;
  // 选择领料模版（按模版名称）：带出后替换当前申领清单（换模版即换清单），仍可自由增删物料或用「加1套」整套补数
  const handleTplSelChange = (id) => {
    setTplSel(id);
    if (!id) return;
    const tpl = (getData('requisitionTemplates') || []).find(t => t.id === id);
    if (!tpl || (tpl.items || []).length === 0) { message.info('该领料模版未配置物料'); return; }
    applyTplItems(tpl);
  };
  // 应用模版物料（整体替换申领清单，带出一套）：装配领料单用全局模版下拉；出厂领料单改为每船单独选模版（handleVesselTplChange）
  const applyTplItems = (tpl) => {
    setOutboundItems((tpl.items || []).map(it => ({
      id: it.materialCode || it.materialId, materialId: it.materialId, materialCode: it.materialCode,
      materialName: it.materialName, attribute: it.attribute, unit: it.unit, model: it.model, manufacturer: it.manufacturer,
      qty: it.qty || 1, vessels: [],
    })));
    message.success(`已按领料模版「${tpl.name}」带出 ${(tpl.items || []).length} 种物料（已替换当前清单），可继续调整数量或添加其它物料`);
  };
  // 产品分类/版本（二级联动）与设备型号：仅记录到领料单，不参与带出物料（带出统一由「领料模版」字段控制）
  const handleCatVerChange = (v) => setCatVer(v);
  const handleDeviceModelChange = (v) => setDeviceModelSel(v);

  // 打开实施申请单选择弹窗（船舶扁平列表）
  const openImplPick = () => { setPickVesselIds(selectedVesselIds); setImplSearch(''); setImplPickOpen(true); };
  // 确认选择：仅带回船舶关联，不自动带出物料；取消勾选的船同步移除其模版设置与已带出物料（手工添加的物料无来源船舶不受影响）
  const confirmImplPick = () => {
    if (pickVesselIds.length === 0) { message.warning('请勾选至少一艘船舶'); return; }
    setSelectedVesselIds(pickVesselIds);
    const keepNames = new Set(pickVesselIds.map(k => vesselRows.find(r => r.key === k)?.vesselName).filter(Boolean));
    setVesselTplMap(prev => Object.fromEntries(Object.entries(prev).filter(([k]) => pickVesselIds.includes(k))));
    setOutboundItems(prev => prev.filter(i => (i.vessels || []).every(n => keepNames.has(n))));
    message.success(`已关联 ${pickVesselIds.length} 艘船舶，请为每艘船选择领料模版带出物料`);
    setImplPickOpen(false);
  };
  // 出厂领料单：为单条船选模版带出物料（替换该船原有物料）
  const handleVesselTplChange = (k, id) => {
    setVesselTplMap({ ...vesselTplMap, [k]: id });
    const r = vesselRows.find(x => x.key === k);
    if (!r) return;
    const others = outboundItems.filter(i => !(i.vessels || []).includes(r.vesselName));
    if (!id) { setOutboundItems(others); return; }
    const tpl = (getData('requisitionTemplates') || []).find(t => t.id === id);
    if (!tpl || (tpl.items || []).length === 0) { message.info('该领料模版未配置物料'); return; }
    const append = (tpl.items || []).map(it => ({
      id: `${it.materialCode || it.materialId}::${k}`, materialId: it.materialId, materialCode: it.materialCode,
      materialName: it.materialName, attribute: it.attribute, unit: it.unit, model: it.model, manufacturer: it.manufacturer,
      qty: it.qty || 1, vessels: [r.vesselName],
    }));
    setOutboundItems([...others, ...append]);
    message.success(`已为「${r.vesselName}」按领料模版「${tpl.name}」带出 ${append.length} 种物料`);
  };

  const openSelectMaterial = () => {
    setSelectMaterialOpen(true);
  };
  const confirmSelectMaterial = (cart) => {
    if (cart.length === 0) {
      message.warning('请选择至少一个物料');
      return;
    }
    const existIds = new Set(outboundItems.map(i => i.id));
    const newItems = cart
      .filter(c => !existIds.has(c.materialId))
      .map(c => {
        const m = materialInfos.find(x => x.id === c.materialId);
        return m ? { id: m.id, materialName: m.name, materialCode: m.code, attribute: m.attribute, unit: m.unit || '个', model: m.model || '-', manufacturer: m.manufacturerShort || m.manufacturer || '-', qty: c.qty || 1 } : null;
      })
      .filter(Boolean);
    if (newItems.length === 0) {
      message.warning('所选物料已全部添加');
      return;
    }
    setOutboundItems([...outboundItems, ...newItems]);
    setSelectMaterialOpen(false);
    message.success(`已添加 ${newItems.length} 个物料`);
  };
  const removeOutboundItem = (id) => setOutboundItems(outboundItems.filter(i => i.id !== id));
  const updateOutboundQty = (id, qty) => setOutboundItems(outboundItems.map(i => i.id === id ? { ...i, qty: qty || 0 } : i));
  // 申领物料表列定义（装配/出厂领料单共用；出厂模式分船舶展示时每个分组复用同一套列）
  const outboundItemColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 120 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100 },
    { title: '物料属性', dataIndex: 'attribute', width: 90 },
    { title: '单位', dataIndex: 'unit', width: 60 },
    { title: '规格型号', dataIndex: 'model', width: 140 },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 110 },
    { title: '申领数量', width: 110, render: (_, r) => <InputNumber min={1} value={r.qty} size="small" style={{ width: 80 }} onChange={v => updateOutboundQty(r.id, v)} /> },
    { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeOutboundItem(r.id)}>移除</Button> },
  ];
  // 加1套：当前申领清单所有物料数量各 +1（按整套补领场景）
  const addOneSet = () => {
    if (outboundItems.length === 0) { message.warning('申领清单为空，请先添加物料'); return; }
    setOutboundItems(outboundItems.map(i => ({ ...i, qty: (i.qty || 0) + 1 })));
  };
  const handleOutboundSave = (submit) => {
    if (outboundItems.length === 0) { message.warning('请先添加领用物料'); return; }
    const isAssemble = outboundMode === 'assemble';
    const totalQty = outboundItems.reduce((sum, i) => sum + (i.qty || 0), 0);
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    // 编辑草稿时沿用原单号，新建时生成新单号
    const orderNo = editOrderNo || genOrderNo();
    // 出厂领料单的关联船舶为选填，选了也一并记录便于追溯
    const implLink = selectedVesselNames.length > 0 ? {
      implementationName: selectedImplNames.join('、'),
      vesselNames: selectedVesselNames,
    } : {};
    // 装配领料单记录产品分类、产品版本与设备型号；出厂领料单不记录
    const [categoryVal, versionVal] = catVer || [];
    const assembleInfo = isAssemble ? { category: categoryVal || '', version: versionVal || '', deviceModel: deviceModelSel || '' } : {};
    // 记录领料模版便于追溯：装配领料单记全局模版名称；出厂领料单记每艘船各自所选模版（一船一模版）
    const tplUsed = tplSel ? (getData('requisitionTemplates') || []).find(t => t.id === tplSel) : null;
    const tplInfo = isAssemble
      ? (tplUsed ? { templateName: tplUsed.name } : {})
      : { vesselTemplates: selectedVesselIds.map(k => {
          const r = vesselRows.find(x => x.key === k);
          const t = vesselTplMap[k] ? (getData('requisitionTemplates') || []).find(x => x.id === vesselTplMap[k]) : null;
          return r ? { vesselName: r.vesselName, templateName: t ? t.name : '' } : null;
        }).filter(Boolean) };
    if (editOrderNo) {
      // 编辑草稿：更新原单（保留原发起时间与申请人），显式覆盖可能已清空的选择字段，避免残留旧值
      save(list.map(x => x.orderNo === editOrderNo ? {
        ...x, type: outboundType, materialQty: totalQty, status: submit ? '待处理' : '草稿', items: outboundItems,
        implementationName: implLink.implementationName || '', vesselNames: implLink.vesselNames || [],
        category: categoryVal || '', version: versionVal || '', deviceModel: deviceModelSel || '',
        templateName: tplInfo.templateName || '', vesselTemplates: tplInfo.vesselTemplates || [],
      } : x));
    } else {
      save([...list, { orderNo, direction: '出库', type: outboundType, materialQty: totalQty, applicant: '装配人员', status: submit ? '待处理' : '草稿', createTime: now, items: outboundItems, ...implLink, ...assembleInfo, ...tplInfo }]);
    }
    // 提交时同步写入 ioProcessQueue（出入库办理页面依赖此数据）；出厂领用出库办理后不入部门库存（直接出厂）
    if (submit) {
      const ioQueue = getData('ioProcessQueue') || [];
      ioQueue.push({
        id: genId('IQ'), orderNo, direction: '出库', type: outboundType,
        source: isAssemble ? '装配申领' : '出厂领料', quantity: totalQty,
        applicant: '装配人员', applyTime: now, status: '待处理',
        items: outboundItems.map(i => ({ ...i, requestQty: i.qty, outboundQty: 0 })),
        ...implLink,
      });
      setData('ioProcessQueue', ioQueue);
    }
    message.success(submit ? '已提交' : '草稿已保存'); setEditOrderNo(null); setOutboundModalOpen(false);
  };

  // ===== 领料模版设置（按钮进入的独立视图）：一个「产品分类+产品版本+设备型号」对应一个模版，领料时选择模版带出物料 =====
  const productCats = getData('productCategories') || [];
  const categoryOptions = productCats.filter(c => !c.parentId).map(c => c.name);
  // 装配领料单弹窗用的分类/版本二级联动选项（数据源同产品分类页面）
  const cascaderCatVerOptions = productCats.filter(c => !c.parentId).map(c => ({
    value: c.name,
    label: c.name,
    children: productCats.filter(x => x.parentId === c.id).map(x => ({ value: x.name, label: x.name })),
  }));
  // 按分类名取二级产品版本选项（数据源同产品分类页面）
  const versionOptionsOf = (catName) => {
    const cat = productCats.find(c => !c.parentId && c.name === catName);
    return cat ? productCats.filter(x => x.parentId === cat.id).map(x => x.name) : [];
  };
  const [tplList, setTplList] = useState(getData('requisitionTemplates') || []);
  const saveTplList = (d) => { setTplList(d); setData('requisitionTemplates', d); };
  const [tplEditOpen, setTplEditOpen] = useState(false);
  const [tplEditData, setTplEditData] = useState(null);
  const [tplMaterialOpen, setTplMaterialOpen] = useState(false);
  const openTplNew = () => { setTplEditData({ id: '', name: '', category: undefined, version: undefined, deviceModel: undefined, items: [] }); setTplEditOpen(true); };
  const openTplEdit = (tpl) => { setTplEditData({ ...tpl, items: [...(tpl.items || [])] }); setTplEditOpen(true); };
  const updateTpl = (patch) => setTplEditData({ ...tplEditData, ...patch });
  // 其它模版已占用的「分类+版本+型号」组合（编辑时排除自身）
  const tplUsedKeys = tplList.filter(t => t.id !== tplEditData?.id).map(t => `${t.category}::${t.version}::${t.deviceModel}`);
  const confirmTplMaterial = (cart) => {
    if (cart.length === 0) { message.warning('请选择至少一个物料'); return; }
    const items = cart.map(c => {
      const m = materialInfos.find(x => x.id === c.materialId);
      return m ? { materialId: m.id, materialCode: m.code, materialName: m.name, attribute: m.attribute, unit: m.unit || '个', model: m.model || '-', manufacturer: m.manufacturerShort || m.manufacturer || '-', qty: c.qty || 1 } : null;
    }).filter(Boolean);
    updateTpl({ items });
    setTplMaterialOpen(false);
  };
  const handleTplSave = () => {
    if (!(tplEditData.name || '').trim()) { message.warning('请输入模版名称'); return; }
    if (!tplEditData.category) { message.warning('请选择产品分类'); return; }
    if (!tplEditData.version) { message.warning('请选择产品版本'); return; }
    if (!tplEditData.deviceModel) { message.warning('请选择设备型号'); return; }
    if ((tplEditData.items || []).length === 0) { message.warning('请添加模版物料'); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    if (tplEditData.id) {
      saveTplList(tplList.map(t => t.id === tplEditData.id ? { ...tplEditData, updateTime: now } : t));
    } else {
      saveTplList([...tplList, { ...tplEditData, id: genId('TPL'), updateTime: now }]);
    }
    message.success('领料模版已保存');
    setTplEditOpen(false);
  };

  // ===== 查看弹窗 =====
  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  // ===== 物料退库弹窗 =====
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnSelected, setReturnSelected] = useState([]);
  const [returnQtys, setReturnQtys] = useState({});
  const [returnSearch, setReturnSearch] = useState('');
  const openReturnModal = () => { setReturnSelected([]); setReturnQtys({}); setReturnSearch(''); setReturnOpen(true); };
  // 搜索过滤后的退库物料列表
  const filteredReturnStock = deptStock.filter(d => !returnSearch || d.materialName.includes(returnSearch) || d.materialCode.includes(returnSearch));

  const handleReturnSubmit = () => {
    const selItems = deptStock.filter(d => returnSelected.includes(d.materialCode));
    if (selItems.length === 0) { message.warning('请先勾选要退库的物料'); return; }
    const items = selItems
      .map(d => ({ materialCode: d.materialCode, materialName: d.materialName, model: d.model, unit: d.unit, qty: returnQtys[d.materialCode] || 0 }))
      .filter(i => i.qty > 0);
    if (items.length === 0) { message.warning('请填写退库数量'); return; }
    const over = items.filter(i => i.qty > (deptStock.find(d => d.materialCode === i.materialCode)?.stockQty || 0));
    if (over.length > 0) { message.error(`退库数量超过可用库存：${over.map(i => i.materialName).join('、')}`); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const orderNo = genOrderNo();
    const totalQty = items.reduce((s, i) => s + i.qty, 0);
    // 写入退库单（方向=入库，类型=物料退库，提交后部门库存立即扣减）
    save([...list, { orderNo, direction: '入库', type: '物料退库', materialQty: totalQty, applicant: '装配人员', status: '待处理', createTime: now, items }]);
    // 推送至出入库办理（办理通过后仓库库存增加）
    const ioQueue = getData('ioProcessQueue') || [];
    ioQueue.push({
      id: genId('IQ'), orderNo, direction: '入库', type: '物料退库',
      source: '物料退库', quantity: totalQty,
      applicant: '装配人员', applyTime: now, status: '待处理',
      items: items.map(i => ({ ...i, requestQty: i.qty, processQty: i.qty })),
      warehouseName: '',
    });
    setData('ioProcessQueue', ioQueue);
    message.success('退库申请已提交，等待仓管办理入库');
    setReturnOpen(false);
  };

  return (
    <Card>
      {view === 'list' && (
        <>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <Space wrap>
          <Input placeholder="领用单号" value={noFilter} onChange={e => setNoFilter(e.target.value)} style={{ width: 180 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }}>
            <Select.Option value="all">全部状态</Select.Option>
            {FLOW_STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
          <Button onClick={() => { setNoFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Space>
          <Button type="primary" onClick={() => openOutboundModal('assemble')}>装配领料单</Button>
          <Button type="primary" style={{ background: '#722ed1', borderColor: '#722ed1' }} onClick={() => setAssembleOpen(true)}>组件装配</Button>
          <Button type="primary" style={{ background: '#13c2c2', borderColor: '#13c2c2' }} onClick={() => openOutboundModal('factory')}>出厂领料单</Button>
          <AssemblyTestRegister />
          <Button type="primary" style={{ background: '#fa8c16', borderColor: '#fa8c16' }} onClick={openReturnModal}>物料退库</Button>
          <Button icon={<SettingOutlined />} onClick={() => setView('template')}>领料模版设置</Button>
        </Space>
      </div>

      <Table columns={columns} dataSource={filteredList} rowKey="orderNo" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />
        </>
      )}

      {view === 'template' && (
        <>
          {/* 领料模版设置视图：由「领料模版设置」按钮进入 */}
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <Space>
              <Button icon={<ArrowLeftOutlined />} onClick={() => setView('list')}>返回列表</Button>
              <span style={{ fontWeight: 600, fontSize: 15 }}>领料模版设置</span>
              <span style={{ color: '#8c8c8c', fontSize: 12 }}>一个「产品分类+产品版本+设备型号」对应一个领料模版，开领料单时选择对应模版即可自动带出物料</span>
            </Space>
            <Button type="primary" icon={<PlusOutlined />} onClick={openTplNew}>新建模版</Button>
          </div>
          <Table dataSource={tplList} rowKey="id" pagination={false}
            columns={[
              { title: '序号', width: 60, render: (_, __, i) => i + 1 },
              { title: '模版名称', dataIndex: 'name', width: 150, render: v => <span style={{ fontWeight: 500 }}>{v || '-'}</span> },
              { title: '产品分类', dataIndex: 'category', width: 140 },
              { title: '产品版本', dataIndex: 'version', width: 140 },
              { title: '设备型号', dataIndex: 'deviceModel', width: 120 },
              { title: '物料种数', width: 100, align: 'center', render: (_, r) => (r.items || []).length },
              { title: '模版物料', render: (_, r) => (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {(r.items || []).slice(0, 5).map(it => <Tag key={it.materialCode} style={{ margin: 0, fontSize: 12 }}>{it.materialName}×{it.qty}</Tag>)}
                  {(r.items || []).length > 5 && <span style={{ color: '#8c8c8c', fontSize: 12, lineHeight: '22px' }}>...共{(r.items || []).length}种</span>}
                </div>
              ) },
              { title: '更新时间', dataIndex: 'updateTime', width: 170 },
              { title: '操作', width: 120, render: (_, r) => (
                <Space size={0}>
                  <Button type="link" size="small" onClick={() => openTplEdit(r)}>编辑</Button>
                  <Popconfirm title="确定删除该领料模版？" onConfirm={() => { saveTplList(tplList.filter(t => t.id !== r.id)); message.success('已删除'); }}>
                    <Button type="link" size="small" danger>删除</Button>
                  </Popconfirm>
                </Space>
              ) },
            ]} />
        </>
      )}

      {/* 装配领料单 / 出厂领料单弹窗 */}
      <Modal title={`${editOrderNo ? '编辑' : ''}${outboundMode === 'assemble' ? '装配领料单' : '出厂领料单'}`} open={outboundModalOpen} onCancel={() => { setEditOrderNo(null); setOutboundModalOpen(false); }} width={1100} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <b>出库类型：</b>
          <Tag color={TYPE_COLOR[outboundType]} style={{ margin: 0 }}>{outboundType}</Tag>
          {outboundMode === 'factory' && <span style={{ color: '#8c8c8c', fontSize: 12 }}>主机出厂前补领物料，仓管办理出库后直接出厂，不入部门库存</span>}
        </div>
        {outboundMode === 'assemble' && (
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
            <div>
              <b>产品分类/版本：</b>
              <Cascader value={catVer} onChange={handleCatVerChange} placeholder="请选择产品分类及版本" style={{ width: 280 }}
                options={cascaderCatVerOptions} changeOnSelect={false} />
            </div>
            <div>
              <b>设备型号：</b>
              <Select value={deviceModelSel} onChange={handleDeviceModelChange} placeholder="请选择设备型号" style={{ width: 180 }} showSearch allowClear options={DEVICE_MODELS.map(m => ({ value: m }))} />
            </div>
            <div>
              <b>领料模版：</b>
              <Select value={tplSel} onChange={handleTplSelChange} placeholder="选择后自动带出模版物料" style={{ width: 220 }} allowClear
                options={tplList.map(t => ({ value: t.id, label: t.name || tplLabel(t) }))} />
            </div>
          </div>
        )}
        {outboundMode === 'factory' && (
        <div style={{ marginBottom: 16, padding: '12px 14px', background: '#f0f5ff', borderRadius: 8, border: '1px solid #adc6ff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontWeight: 600 }}>关联实施申请单（选填）</span>
              <Button size="small" type="primary" icon={<SearchOutlined />} onClick={openImplPick}>选择实施申请单</Button>
            </div>
            {selectedVesselNames.length > 0 ? (
              <>
                <div style={{ marginBottom: 8 }}>
                  {selectedVesselIds.map(k => {
                    const r = vesselRows.find(x => x.key === k);
                    if (!r) return null;
                    const vCount = outboundItems.filter(i => (i.vessels || []).includes(r.vesselName)).length;
                    return (
                      <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                        <Tag color="cyan" style={{ margin: 0, padding: '2px 10px', fontSize: 13 }}>
                          {r.vesselName}<span style={{ color: '#8c8c8c', marginLeft: 6 }}>（{r.implName}）</span>
                        </Tag>
                        <Select value={vesselTplMap[k]} onChange={id => handleVesselTplChange(k, id)} placeholder="选择领料模版"
                          style={{ width: 220 }} allowClear options={tplList.map(t => ({ value: t.id, label: t.name || tplLabel(t) }))} />
                        <span style={{ color: vCount > 0 ? '#52c41a' : '#8c8c8c', fontSize: 12 }}>{vCount > 0 ? `已带出 ${vCount} 种物料` : '未选择模版'}</span>
                      </div>
                    );
                  })}
                </div>
                <div style={{ fontSize: 13, color: '#595959' }}>
                  共 <b>{selectedVesselNames.length}</b> 艘船舶（可跨实施申请单多选），已带出物料 <b>{outboundItems.length}</b> 种
                </div>
              </>
            ) : (
              <div style={{ color: '#999', fontSize: 13 }}>点击右侧按钮选择实施申请单，在船舶列表中勾选船舶（仅关联不带出物料），再为每艘船选择领料模版带出物料</div>
            )}
        </div>
        )}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 12, fontWeight: 600 }}><span style={{ color: 'red' }}>*</span>申领物料：</div>
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openSelectMaterial} style={{ marginBottom: 12 }}>物料领用</Button>
          {/* 加1套仅装配领料单保留，出厂领料单不展示 */}
          {outboundMode !== 'factory' && (
            <Button size="small" onClick={addOneSet} style={{ marginLeft: 8, marginBottom: 12 }}>加1套</Button>
          )}
          {outboundItems.length > 0 ? (
            outboundMode === 'factory' && selectedVesselIds.length > 0 ? (
              // 出厂领料单且已关联船舶：物料按船舶分组展示，手工添加的物料单独一组
              <>
                {selectedVesselIds.map(k => {
                  const r = vesselRows.find(x => x.key === k);
                  if (!r) return null;
                  const vItems = outboundItems.filter(i => (i.vessels || []).includes(r.vesselName));
                  return (
                    <div key={k} style={{ marginBottom: 12 }}>
                      <div style={{ fontWeight: 600, marginBottom: 6 }}>船舶：{r.vesselName}</div>
                      {vItems.length > 0 ? (
                        <Table size="small" pagination={false} dataSource={vItems} rowKey="id" scroll={{ x: 900 }} columns={outboundItemColumns} />
                      ) : (
                        <div style={{ textAlign: 'center', padding: 12, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>该船舶暂无领用物料</div>
                      )}
                    </div>
                  );
                })}
                {outboundItems.filter(i => !(i.vessels || []).length).length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 6 }}>手工添加物料</div>
                    <Table size="small" pagination={false} dataSource={outboundItems.filter(i => !(i.vessels || []).length)} rowKey="id" scroll={{ x: 900 }} columns={outboundItemColumns} />
                  </div>
                )}
              </>
            ) : (
              <Table size="small" pagination={false} dataSource={outboundItems} rowKey="id" scroll={{ x: 900 }} columns={outboundItemColumns} />
            )
          ) : <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请点击上方按钮添加领用物料</div>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => { setEditOrderNo(null); setOutboundModalOpen(false); }}>取消</Button>
          {editOrderNo ? (
            <>
              <Button onClick={() => handleOutboundSave(false)}>保存草稿</Button>
              <Button type="primary" onClick={() => handleOutboundSave(true)}>提交</Button>
            </>
          ) : (
            <Button type="primary" onClick={() => handleOutboundSave(true)}>完成</Button>
          )}
        </div>
      </Modal>

      {/* 选择实施申请单弹窗（船舶扁平列表） */}
      <Modal title="选择实施申请单" open={implPickOpen} onCancel={() => setImplPickOpen(false)} width={1000}
        footer={[
          <Button key="cancel" onClick={() => setImplPickOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" onClick={confirmImplPick}>确定</Button>,
        ]}>
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Input placeholder="搜索船舶名称 / 实施申请单" value={implSearch} onChange={e => setImplSearch(e.target.value)} style={{ width: 260 }} allowClear prefix={<SearchOutlined />} />
          <span style={{ color: '#999', fontSize: 13 }}>共 {filteredVesselRows.length} 艘船舶</span>
        </div>
        <Table
          size="small" rowKey="key" dataSource={filteredVesselRows}
          rowSelection={{ selectedRowKeys: pickVesselIds, onChange: setPickVesselIds }}
          pagination={{ pageSize: 8, showTotal: t => `共 ${t} 艘` }}
          columns={[
            { title: '船舶名称', dataIndex: 'vesselName', width: 130, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
            { title: '船舶单位', dataIndex: 'vesselCompany', width: 190 },
            { title: '业务人员', dataIndex: 'salesman', width: 100, render: v => v || '-' },
            { title: '产品类型', dataIndex: 'productType', width: 150, render: v => v || '-' },
          ]}
        />
      </Modal>

      {/* 选择物料弹窗（购物车式） */}
      <MaterialCartModal
        open={selectMaterialOpen}
        onCancel={() => setSelectMaterialOpen(false)}
        existing={outboundItems.map(i => ({ materialId: i.id, qty: i.qty || 1 }))}
        onConfirm={confirmSelectMaterial}
        title="选择物料"
      />

      {/* 查看弹窗 */}
      <Modal title="领用详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>领用单号：</b>{viewRecord.orderNo}</div>
              <div><b>类型：</b><Tag color={TYPE_COLOR[viewRecord.type] || 'default'}>{viewRecord.type}</Tag></div>
              <div><b>发起时间：</b>{viewRecord.createTime}</div>
              <div><b>数量：</b>{viewRecord.materialQty}</div>
              <div><b>申请人：</b>{viewRecord.applicant}</div>
              <div><b>状态：</b>{viewRecord.status === '待处理' ? <span style={{ color: '#ff4d4f' }}>{viewRecord.status}</span> : viewRecord.status === '已处理' ? <Tag color="green">{viewRecord.status}</Tag> : <Tag>{viewRecord.status}</Tag>}</div>
              {viewRecord.implementationName && <div><b>关联实施申请单：</b>{viewRecord.implementationName}</div>}
              {(viewRecord.vesselNames || []).length > 0 && <div><b>关联船舶：</b>{viewRecord.vesselNames.join('、')}</div>}
              {viewRecord.category && <div><b>产品分类：</b>{viewRecord.category}</div>}
              {viewRecord.version && <div><b>产品版本：</b>{viewRecord.version}</div>}
              {viewRecord.deviceModel && <div><b>设备型号：</b>{viewRecord.deviceModel}</div>}
              {viewRecord.templateName && <div><b>领料模版：</b>{viewRecord.templateName}</div>}
              {(viewRecord.vesselTemplates || []).length > 0 && <div style={{ gridColumn: '1 / -1' }}><b>船舶领料模版：</b>{viewRecord.vesselTemplates.map(v => `${v.vesselName}（${v.templateName || '未选模版'}）`).join('、')}</div>}
            </div>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>领用物料明细（共 {viewRecord.items ? viewRecord.items.reduce((s, it) => s + (it.qty || 0), 0) : 0} 件）</div>
            <Table size="small" pagination={false} dataSource={(() => {
              const rows = [];
              (viewRecord.items || []).forEach(item => {
                for (let i = 1; i <= (item.qty || 1); i++) {
                  rows.push({
                    id: item.id + '_' + i,
                    materialName: item.materialName,
                    materialCode: item.materialCode,
                    attribute: item.attribute,
                    unit: item.unit,
                    model: item.model,
                    manufacturer: item.manufacturer,
                    barcode: (item.materialCode || '') + String(i).padStart(6, '0'),
                  });
                }
              });
              return rows;
            })()} rowKey="id" scroll={{ x: 900 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                { title: '条码编码', dataIndex: 'barcode', width: 160, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
                { title: '物料属性', dataIndex: 'attribute', width: 80 },
                { title: '规格型号', dataIndex: 'model', width: 120, render: v => v || '-' },
                { title: '生产厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
              ]}
            />
          </div>
        )}
      </Modal>

      {/* 物料退库弹窗 */}
      <Modal title="物料退库" open={returnOpen} onCancel={() => setReturnOpen(false)} width={900}
        footer={[
          <Button key="cancel" onClick={() => setReturnOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" style={{ background: '#13c2c2', borderColor: '#13c2c2' }} onClick={handleReturnSubmit}>提交退库</Button>,
        ]}>
        <div style={{ marginBottom: 12, padding: '10px 14px', background: '#e6fffb', borderRadius: 6, border: '1px solid #87e8de', color: '#08979c', fontSize: 13 }}>
          从装配部库存中选择物料退回仓库，提交后推送至「出入库办理」办理入库，仓库库存将在办理通过后增加。
        </div>
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Input placeholder="物料名称 / 物料编码" value={returnSearch} onChange={e => setReturnSearch(e.target.value)} style={{ width: 240 }} allowClear prefix={<SearchOutlined />} />
          <span style={{ color: '#999', fontSize: 13 }}>共 {filteredReturnStock.length} 种物料</span>
        </div>
        <Table
          rowSelection={{ selectedRowKeys: returnSelected, onChange: setReturnSelected }}
          dataSource={filteredReturnStock}
          rowKey="materialCode"
          size="small"
          pagination={{ pageSize: 8, showTotal: t => `共 ${t} 种` }}
          columns={[
            { title: '序号', width: 50, render: (_, __, i) => i + 1 },
            { title: '物料名称', dataIndex: 'materialName', width: 140 },
            { title: '物料编码', dataIndex: 'materialCode', width: 110 },
            { title: '规格型号', dataIndex: 'model', width: 140, render: v => v || '-' },
            { title: '单位', dataIndex: 'unit', width: 60 },
            { title: '可用数量', dataIndex: 'stockQty', width: 90, align: 'center', render: v => <span style={{ fontWeight: 600, color: '#1677ff' }}>{v}</span> },
            {
              title: '退库数量', width: 110, align: 'center',
              render: (_, r) => (
                <InputNumber
                  min={1}
                  max={r.stockQty}
                  value={returnQtys[r.materialCode]}
                  onChange={v => setReturnQtys({ ...returnQtys, [r.materialCode]: v || 0 })}
                  disabled={!returnSelected.includes(r.materialCode)}
                  style={{ width: 80 }}
                  size="small"
                />
              ),
            },
          ]}
        />
      </Modal>

      {/* 领料模版新建/编辑弹窗 */}
      <Modal title={tplEditData?.id ? '编辑领料模版' : '新建领料模版'} open={tplEditOpen} onCancel={() => setTplEditOpen(false)} width={1000} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        {tplEditData && (
          <>
            <div style={{ marginBottom: 16, display: 'flex', gap: 32, flexWrap: 'wrap' }}>
              <div>
                <b><span style={{ color: 'red' }}>*</span>模版名称：</b>
                <Input value={tplEditData.name} onChange={e => updateTpl({ name: e.target.value })} placeholder="请输入模版名称" style={{ width: 200 }} />
              </div>
              <div>
                <b><span style={{ color: 'red' }}>*</span>产品分类：</b>
                <Select value={tplEditData.category} onChange={v => updateTpl({ category: v, version: undefined })} placeholder="请选择产品分类" style={{ width: 200 }} showSearch
                  options={categoryOptions.map(c => ({ value: c }))} />
              </div>
              <div>
                <b><span style={{ color: 'red' }}>*</span>产品版本：</b>
                <Select value={tplEditData.version} onChange={v => updateTpl({ version: v })} placeholder="请选择产品版本" style={{ width: 200 }} showSearch
                  options={versionOptionsOf(tplEditData.category).map(v => ({ value: v }))} />
              </div>
              <div>
                <b><span style={{ color: 'red' }}>*</span>设备型号：</b>
                <Select value={tplEditData.deviceModel} onChange={v => updateTpl({ deviceModel: v })} placeholder="请选择设备型号" style={{ width: 200 }} showSearch
                  options={DEVICE_MODELS.map(m => ({ value: m, disabled: tplUsedKeys.includes(`${tplEditData.category}::${tplEditData.version}::${m}`) }))} />
              </div>
              <span style={{ color: '#8c8c8c', fontSize: 12, alignSelf: 'center' }}>一个「分类+版本+型号」只能配置一个模版</span>
            </div>
            <div style={{ marginBottom: 12, fontWeight: 600 }}><span style={{ color: 'red' }}>*</span>模版物料：</div>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setTplMaterialOpen(true)} style={{ marginBottom: 12 }}>选择物料</Button>
            {(tplEditData.items || []).length > 0 ? (
              <Table size="small" pagination={false} dataSource={tplEditData.items} rowKey="materialCode" scroll={{ x: 800 }}
                columns={[
                  { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                  { title: '物料名称', dataIndex: 'materialName', width: 140 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 110 },
                  { title: '单位', dataIndex: 'unit', width: 70 },
                  { title: '规格型号', dataIndex: 'model', width: 140, render: v => v || '-' },
                  { title: '默认数量', width: 110, render: (_, r) => <InputNumber min={1} value={r.qty} size="small" style={{ width: 80 }} onChange={v => updateTpl({ items: tplEditData.items.map(i => i.materialCode === r.materialCode ? { ...i, qty: v || 1 } : i) })} /> },
                  { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => updateTpl({ items: tplEditData.items.filter(i => i.materialCode !== r.materialCode) })}>移除</Button> },
                ]} />
            ) : <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请点击上方按钮选择模版物料</div>}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              <Button onClick={() => setTplEditOpen(false)}>取消</Button>
              <Button type="primary" onClick={handleTplSave}>保存</Button>
            </div>
          </>
        )}
      </Modal>

      {/* 领料模版选择物料弹窗（购物车式，带数量） */}
      <MaterialCartModal
        open={tplMaterialOpen}
        onCancel={() => setTplMaterialOpen(false)}
        existing={(tplEditData?.items || []).map(i => ({ materialId: i.materialId, qty: i.qty || 1 }))}
        onConfirm={confirmTplMaterial}
        title="选择模版物料"
      />

      {/* 主控箱装配弹窗 */}
      <ProductAssembleModal open={assembleOpen} onCancel={() => setAssembleOpen(false)} />
    </Card>
  );
}
