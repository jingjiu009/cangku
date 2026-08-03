import { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, Input, Card, message, Space, Tag, Divider, Radio, Upload, Row, Col } from 'antd';
import { SearchOutlined, AuditOutlined, EyeOutlined, PlusOutlined, SettingOutlined, CheckCircleOutlined, UploadOutlined, PrinterOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import PurchasePayOps, { autoGenerateInbound } from './PurchasePayOps';
import InboundOps from './InboundOps';

const DEMAND_STATUS = ['待询价', '总经理审批', '总经办审批', '待采购', '采购中', '采购入库', '已作废'];
const STATUS_COLOR = { '待询价': 'default', '总经理审批': 'orange', '总经办审批': 'purple', '待采购': 'geekblue', '采购中': 'cyan', '采购入库': 'success', '已作废': 'default' };
const ORDER_STATUS_COLOR = { '待采购': 'geekblue', '采购中': 'cyan', '待入库': 'processing', '部分入库': 'warning', '全部入库': 'success', '已作废': 'default' };
// 旧状态 → 新状态（数据兼容，幂等）
const OLD_STATUS_MAP = { '待比价': '待询价', '询价中': '待询价', '待审批': '总经理审批', '审批驳回': '待询价', '已拆单': '待采购', '已闭环': '采购入库' };
const APPROVERS = { '总经理审批': '刘总', '总经办审批': '杨总' };

export default function PurchaseDemand() {
  const [list, setList] = useState(getData('purchaseDemands') || []);
  const [orders, setOrders] = useState(getData('purchaseOrders') || []);
  const suppliers = (getData('suppliers') || []).filter(s => s.status === '正常');
  const materialInfos = getData('materialInfos') || [];

  // 搜索
  const [demandNoFilter, setDemandNoFilter] = useState('');
  const [requestIdFilter, setRequestIdFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // 比价弹窗
  const [compareOpen, setCompareOpen] = useState(false);
  const [currentDemand, setCurrentDemand] = useState(null);
  const [compareMaterials, setCompareMaterials] = useState([]);
  const [compareRemark, setCompareRemark] = useState('');
  // 添加供应商报价弹窗
  const [addSupOpen, setAddSupOpen] = useState(false);
  const [addSupMatIdx, setAddSupMatIdx] = useState(null);
  const [addSupList, setAddSupList] = useState([]);

  // 审批弹窗
  const [approveOpen, setApproveOpen] = useState(false);
  const [approveDemand, setApproveDemand] = useState(null);
  const [approveLevel, setApproveLevel] = useState('总经理审批');
  const [approveOpinion, setApproveOpinion] = useState('');
  const [approveRemark, setApproveRemark] = useState('');
  const [finalSuppliers, setFinalSuppliers] = useState({});

  // 查看弹窗
  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  // 采购凭证弹窗（按子订单上传）
  const [voucherOpen, setVoucherOpen] = useState(false);
  const [voucherOrder, setVoucherOrder] = useState(null);
  const [vouchers, setVouchers] = useState([]);
  const [linkTemp, setLinkTemp] = useState('');

  // 订单级操作（打印/上传/入库等，挂载子组件）
  const [opsOrder, setOpsOrder] = useState(null);
  const [opsMode, setOpsMode] = useState(null);
  // 入库办理时选中的物料（展开行物料行点击时传入，弹窗仅展示该物料）
  const [opsMaterial, setOpsMaterial] = useState('');

  const save = (d) => { setList(d); setData('purchaseDemands', d); };

  // 打开页面：旧状态迁移（幂等）+ 补偿生成待入库单
  useEffect(() => {
    const demands = getData('purchaseDemands') || [];
    let changed = false;
    const mapped = demands.map(d => {
      const ns = OLD_STATUS_MAP[d.status];
      if (ns) { changed = true; return { ...d, status: ns }; }
      return d;
    });
    if (changed) {
      setData('purchaseDemands', mapped);
      setList(mapped);
    }
    // 补偿：'待入库'订单缺少入库单时自动补生成（订单号+询价单号双重匹配）
    const ordersData = getData('purchaseOrders') || [];
    const inboundList = getData('purchaseInbounds') || [];
    const existingKeys = new Set(inboundList.map(r => (r.orderNo || '') + '_' + (r.demandNo || '')));
    const missing = ordersData.filter(o => o.status === '待入库' && !existingKeys.has((o.orderNo || '') + '_' + (o.demandNo || '')));
    if (missing.length > 0) {
      missing.forEach(o => autoGenerateInbound(o));
      if (missing.length > 0) message.info(`已自动补生成 ${missing.length} 条待入库单`);
    }
  }, []);

  // 过滤
  const filteredList = list.filter(d => {
    const matchNo = !demandNoFilter || d.demandNo.includes(demandNoFilter);
    const matchReq = !requestIdFilter || d.requestId.includes(requestIdFilter);
    const matchSup = !supplierFilter || (d.childOrders || []).some(co => (co.supplierName || '').includes(supplierFilter));
    const matchStatus = statusFilter === 'all' || d.status === statusFilter;
    return matchNo && matchReq && matchSup && matchStatus;
  });

  // 获取子订单（实时读采购订单状态）
  const getChildOrders = (demand) => {
    if (!demand.childOrders || demand.childOrders.length === 0) return [];
    return demand.childOrders.map(co => {
      const po = orders.find(o => o.orderNo === co.orderNo);
      return {
        key: demand.demandNo + '_' + co.orderNo,
        orderNo: co.orderNo,
        supplierName: co.supplierName || po?.supplierName || '',
        materialCount: co.materialCount || po?.items?.length || 0,
        totalAmount: co.totalAmount || po?.totalAmount || 0,
        orderStatus: po?.status || co.orderStatus || '采购中',
        order: po || null,
      };
    });
  };

  // ===== 比价 =====
  const openCompareModal = (demand) => {
    setCurrentDemand(demand);
    const mats = (demand.materials || []).map(m => {
      if (m.quotes && m.quotes.length > 0) return { ...m };
      const matInfo = materialInfos.find(mi => mi.code === m.materialCode || mi.name === m.materialName);
      const matSuppliers = (matInfo?.suppliers || []).filter(s => s.name).slice(0, 3);
      const quotes = matSuppliers.length > 0
        ? matSuppliers.map(s => {
            const archiveSup = suppliers.find(a => a.name === s.name);
            return {
              id: genId('Q'),
              supplierId: archiveSup?.id || s.name,
              supplierName: s.name,
              unitPrice: s.quote ? Number(s.quote) : 0,
              deliveryDays: s.deliveryDays || '',
              quoteValidUntil: s.quoteValidUntil || '',
              minOrder: 0,
              remark: '',
            };
          })
        : [{ id: genId('Q'), supplierId: '', supplierName: '', unitPrice: 0, deliveryDays: '', quoteValidUntil: '', minOrder: 0, remark: '' }];
      return { ...m, quotes };
    });
    setCompareMaterials(mats);
    setCompareRemark(demand.remark || '');
    setCompareOpen(true);
  };

  // 添加供应商报价：从物料信息档案中选择未加入的供应商
  const addQuote = (matIdx) => {
    const mat = compareMaterials[matIdx];
    const matInfo = materialInfos.find(mi => mi.code === mat.materialCode || mi.name === mat.materialName);
    const usedNames = (mat.quotes || []).map(q => q.supplierName).filter(Boolean);
    const available = (matInfo?.suppliers || []).filter(s => s.name && !usedNames.includes(s.name));
    if (available.length === 0) {
      message.warning('该物料没有更多可选供应商');
      return;
    }
    setAddSupMatIdx(matIdx);
    setAddSupList(available);
    setAddSupOpen(true);
  };

  // 确认添加供应商报价行（供应商来自物料信息档案，不可自定义）
  const confirmAddSup = (sup) => {
    const archiveSup = suppliers.find(a => a.name === sup.name);
    const newMats = [...compareMaterials];
    const quotes = [...(newMats[addSupMatIdx].quotes || [])];
    quotes.push({
      id: genId('Q'),
      supplierId: archiveSup?.id || sup.name,
      supplierName: sup.name,
      unitPrice: sup.quote ? Number(sup.quote) : 0,
      deliveryDays: sup.deliveryDays || '',
      quoteValidUntil: sup.quoteValidUntil || '',
      minOrder: 0,
      remark: '',
    });
    newMats[addSupMatIdx] = { ...newMats[addSupMatIdx], quotes };
    setCompareMaterials(newMats);
    setAddSupOpen(false);
  };

  const updateQuote = (matIdx, quoteIdx, field, value) => {
    const newMats = [...compareMaterials];
    const quotes = [...(newMats[matIdx].quotes || [])];
    quotes[quoteIdx] = { ...quotes[quoteIdx], [field]: value };
    if (field === 'supplierId') {
      const sup = suppliers.find(s => s.id === value);
      quotes[quoteIdx].supplierName = sup?.name || '';
    }
    newMats[matIdx] = { ...newMats[matIdx], quotes };
    setCompareMaterials(newMats);
    // 修改报价后立即回写物料信息（同名供应商，静默执行）
    if (field === 'unitPrice' && quotes[quoteIdx].supplierName) {
      syncQuoteToMaterials([{ materialCode: newMats[matIdx].materialCode, materialName: newMats[matIdx].materialName, quotes: [quotes[quoteIdx]] }], false);
    }
  };

  const removeQuote = (matIdx, quoteIdx) => {
    const newMats = [...compareMaterials];
    const quotes = (newMats[matIdx].quotes || []).filter((_, i) => i !== quoteIdx);
    newMats[matIdx] = { ...newMats[matIdx], quotes };
    setCompareMaterials(newMats);
  };

  // 将修改后的报价回填物料信息（同名供应商）
  const syncQuoteToMaterials = (mats, showMsg = true) => {
    const infos = getData('materialInfos') || [];
    let changed = false;
    mats.forEach(m => {
      const info = infos.find(i => i.code === m.materialCode || i.name === m.materialName);
      if (!info || !Array.isArray(info.suppliers)) return;
      (m.quotes || []).forEach(q => {
        if (!q.supplierName) return;
        const sup = info.suppliers.find(s => s.name === q.supplierName);
        if (sup) {
          const newQuote = Number(q.unitPrice) || 0;
          if (Number(sup.quote) !== newQuote) {
            sup.quote = newQuote;
            changed = true;
          }
          if (q.deliveryDays && Number(sup.deliveryDays) !== Number(q.deliveryDays)) {
            sup.deliveryDays = Number(q.deliveryDays);
            changed = true;
          }
        }
      });
    });
    if (changed) {
      setData('materialInfos', infos);
      if (showMsg) message.success('报价已同步回填到物料信息');
    }
  };

  // 保存比价草稿
  const saveCompareDraft = () => {
    syncQuoteToMaterials(compareMaterials);
    const updated = list.map(d => {
      if (d.demandNo !== currentDemand.demandNo) return d;
      return { ...d, materials: compareMaterials, remark: compareRemark, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    });
    save(updated);
    message.success('比价草稿已保存');
    setCompareOpen(false);
  };

  // 提交审批（进入总经理审批）
  const submitApproval = () => {
    const hasEmpty = compareMaterials.some(m => !m.quotes || m.quotes.length === 0 || m.quotes.every(q => !q.supplierId));
    if (hasEmpty) {
      message.warning('请为每个物料至少添加一个供应商报价');
      return;
    }
    syncQuoteToMaterials(compareMaterials);
    const updated = list.map(d => {
      if (d.demandNo !== currentDemand.demandNo) return d;
      return { ...d, materials: compareMaterials, remark: compareRemark, status: '总经理审批', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    });
    save(updated);
    message.success('已提交，等待总经理（刘总）审批并选定成交供应商');
    setCompareOpen(false);
  };

  // ===== 两级审批 =====
  const openApproveModal = (demand, level) => {
    setApproveDemand(demand);
    setApproveLevel(level);
    setApproveOpinion('');
    setApproveRemark('');
    // 总经理审批：默认不预选，由总经理勾选成交供应商；总经办审批：带出总经理已勾选结果
    const fs = {};
    (demand.materials || []).forEach(m => {
      if (level === '总经办审批' && m.selectedSupplierId) {
        fs[m.materialId] = m.selectedSupplierId;
      } else if (m.finalSupplierId) {
        fs[m.materialId] = m.finalSupplierId;
      }
    });
    setFinalSuppliers(fs);
    setApproveOpen(true);
  };

  // 审批通过
  const handleApprovePass = () => {
    if (!approveOpinion || approveOpinion !== 'pass') {
      message.warning('请选择审批意见');
      return;
    }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const approver = APPROVERS[approveLevel] || '';
    const records = [...(approveDemand.approveRecords || []), { level: approveLevel, approver, result: '通过', time: now, remark: approveRemark || '' }];

    // 总经理审批通过：校验已全部勾选成交供应商 → 进入总经办审批
    if (approveLevel === '总经理审批') {
      const notSelected = (approveDemand.materials || []).filter(m => !finalSuppliers[m.materialId]);
      if (notSelected.length > 0) {
        message.warning(`请先为${notSelected.map(m => m.materialName).join('、')}勾选成交供应商`);
        return;
      }
      // 将总经理勾选的成交供应商保存到询价单物料（供总经办审批展示/拆单）
      const selectedMats = (approveDemand.materials || []).map(m => ({ ...m, selectedSupplierId: finalSuppliers[m.materialId] || '' }));
      const updated = list.map(d => d.demandNo !== approveDemand.demandNo ? d : { ...d, status: '总经办审批', materials: selectedMats, approveRecords: records, updateTime: now });
      save(updated);
      message.success('刘总审批通过，已进入杨总（总经办）审批');
      setApproveOpen(false);
      return;
    }

    // 总经办审批通过 → 按供应商拆单生成采购订单
    const supplierGroups = {};
    (approveDemand.materials || []).forEach(m => {
      const supId = finalSuppliers[m.materialId];
      if (!supId) {
        message.warning(`物料「${m.materialName}」未选定供应商`);
        return;
      }
      const sup = suppliers.find(s => s.id === supId);
      const quote = m.quotes?.find(q => q.supplierId === supId);
      if (!supplierGroups[supId]) {
        supplierGroups[supId] = { supplierId: supId, supplierName: sup?.name || '', materials: [] };
      }
      supplierGroups[supId].materials.push({
        materialId: m.materialId,
        materialCode: m.materialCode,
        materialName: m.materialName,
        model: m.model,
        manufacturer: m.manufacturer,
        unit: m.unit,
        demandQty: m.demandQty,
        purchaseQty: m.demandQty,
        unitPrice: quote?.unitPrice || 0,
        subtotal: (m.demandQty || 0) * (quote?.unitPrice || 0),
      });
    });

    const ordersData = getData('purchaseOrders') || [];
    const newChildOrders = [];
    // 订单编号取现有最大序号 + 1，避免重复
    const maxOrderNum = ordersData.reduce((max, o) => {
      const n = Number(String(o.orderNo || '').replace(/^CG/, ''));
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    Object.values(supplierGroups).forEach((group, idx) => {
      const orderNo = 'CG' + String(maxOrderNum + idx + 1).padStart(4, '0');
      const totalAmount = group.materials.reduce((sum, m) => sum + m.subtotal, 0);
      const newOrder = {
        orderNo,
        demandNo: approveDemand.demandNo,
        requestId: approveDemand.requestId,
        supplierId: group.supplierId,
        supplierName: group.supplierName,
        purchaser: '当前采购员',
        items: group.materials,
        totalAmount,
        status: '待采购',
        paymentMethod: '',
        paymentInfo: null,
        approveInfo: {
          approver: '刘总 / 杨总',
          approveTime: now,
          approveResult: '审批通过',
          approveRemark: approveRemark || '',
        },
        createTime: now,
        updateTime: '',
      };
      ordersData.push(newOrder);
      newChildOrders.push({
        orderNo,
        supplierName: group.supplierName,
        materialCount: group.materials.length,
        totalAmount,
        orderStatus: '待采购',
      });
    });
    setData('purchaseOrders', ordersData);
    setOrders(ordersData);

    // 将成交供应商写入询价单物料（finalSupplierId），供后续展示"成交供应商"
    const approvedMats = (approveDemand.materials || []).map(m => ({ ...m, finalSupplierId: finalSuppliers[m.materialId] || '' }));
    const updated = list.map(d => {
      if (d.demandNo !== approveDemand.demandNo) return d;
      return { ...d, status: '待采购', materials: approvedMats, childOrders: newChildOrders, approveRecords: records, approveRemark: approveRemark || '', approveTime: now, updateTime: now };
    });
    save(updated);
    message.success(`两级审批通过，已生成 ${newChildOrders.length} 张采购订单`);
    setApproveOpen(false);
  };

  // 审批驳回 → 退回询价中
  const handleApproveReject = () => {
    if (!approveRemark) {
      message.warning('请填写驳回原因');
      return;
    }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const approver = APPROVERS[approveLevel] || '';
    const records = [...(approveDemand.approveRecords || []), { level: approveLevel, approver, result: '驳回', time: now, remark: approveRemark }];
    const updated = list.map(d => {
      if (d.demandNo !== approveDemand.demandNo) return d;
      return { ...d, status: '待询价', approveRecords: records, approveRemark, approveTime: now, updateTime: now };
    });
    save(updated);
    message.success('已驳回，退回待询价重新比价');
    setApproveOpen(false);
  };

  // ===== 查看 =====
  const openViewModal = (demand) => {
    setViewRecord(demand);
    setViewOpen(true);
  };

  // 子订单操作（materialCode：入库办理时指定的物料，为空则按订单全部物料办理）
  const openOps = (order, mode, materialCode) => {
    setOpsOrder(order);
    setOpsMode(mode);
    setOpsMaterial(materialCode || '');
  };
  const closeOps = () => {
    setOpsMode(null);
    setOpsOrder(null);
    setOpsMaterial('');
  };
  // 付款/入库完成后的刷新：订单状态 + 询价单自动闭环
  const handleOpsDone = () => {
    const ordersData = getData('purchaseOrders') || [];
    setOrders(ordersData);
    const demands = getData('purchaseDemands') || [];
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    let changed = false;
    const updated = demands.map(d => {
      if (d.status !== '采购中' || !d.childOrders || d.childOrders.length === 0) return d;
      const allDone = d.childOrders.every(co => {
        const po = ordersData.find(o => o.orderNo === co.orderNo);
        return po && po.status === '全部入库';
      });
      if (allDone) {
        changed = true;
        return { ...d, status: '采购入库', updateTime: now };
      }
      return d;
    });
    if (changed) {
      setData('purchaseDemands', updated);
      setList(updated);
      message.success('该询价单所有订单已全部入库');
    }
  };

  // 作废子订单
  const handleVoidOrder = (order) => {
    Modal.confirm({
      title: '确认作废',
      content: `确定要作废订单「${order.orderNo}」吗？`,
      onOk: () => {
        const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
        const ordersData = getData('purchaseOrders') || [];
        setData('purchaseOrders', ordersData.map(o => o.orderNo === order.orderNo ? { ...o, status: '已作废', updateTime: now } : o));
        setOrders(getData('purchaseOrders') || []);
        message.success('已作废');
      },
    });
  };

  // ===== 去采购（待采购 → 采购中） =====
  const handleStartPurchase = (demand) => {
    Modal.confirm({
      title: '确认开始采购',
      content: `确认开始执行询价单「${demand.demandNo}」的采购吗？确认后状态将变为「采购中」。`,
      onOk: () => {
        const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
        const updated = list.map(d => d.demandNo !== demand.demandNo ? d : { ...d, status: '采购中', updateTime: now });
        save(updated);
        // 同步子订单状态：待采购 → 采购中（入库/作废阶段不动）
        const ordersData = getData('purchaseOrders') || [];
        const orderNos = new Set((demand.childOrders || []).map(c => c.orderNo));
        const doneSet = ['待入库', '部分入库', '全部入库', '已作废'];
        setData('purchaseOrders', ordersData.map(o => orderNos.has(o.orderNo) && !doneSet.includes(o.status) ? { ...o, status: '采购中', updateTime: now } : o));
        setOrders(getData('purchaseOrders') || []);
        message.success('已开始采购');
      },
    });
  };

  // ===== 采购凭证（子订单维度） =====
  const openVoucherModal = (order) => {
    setVoucherOrder(order);
    setVouchers(order.purchaseVouchers || []);
    setLinkTemp('');
    setVoucherOpen(true);
  };

  const persistVouchers = (orderNo, vouchersList) => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const ordersData = getData('purchaseOrders') || [];
    setData('purchaseOrders', ordersData.map(o => o.orderNo !== orderNo ? o : { ...o, purchaseVouchers: vouchersList, updateTime: now }));
    setOrders(getData('purchaseOrders') || []);
  };

  const addVoucher = (type, dataUrl, fileName) => {
    const v = { id: genId('V'), type, value: dataUrl, fileName: fileName || '', time: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    setVouchers([...vouchers, v]);
  };

  const addVoucherLink = () => {
    const url = linkTemp.trim();
    if (!url) { message.warning('请输入采购链接'); return; }
    const v = { id: genId('V'), type: '采购链接', value: url, fileName: '', time: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    setVouchers([...vouchers, v]);
    setLinkTemp('');
  };

  const removeVoucher = (id) => setVouchers(vouchers.filter(v => v.id !== id));

  // 保存凭证并确认付款完成：该子订单 → 待入库 + 生成待入库单（凭证字段全部非必填）
  const handleVoucherSubmit = () => {
    // 保存时把未点击添加的采购链接一并纳入
    const link = linkTemp.trim();
    const finalVouchers = link
      ? [...vouchers, { id: genId('V'), type: '采购链接', value: link, fileName: '', time: dayjs().format('YYYY-MM-DD HH:mm:ss') }]
      : vouchers;
    persistVouchers(voucherOrder.orderNo, finalVouchers);
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const ordersData = getData('purchaseOrders') || [];
    const po = ordersData.find(o => o.orderNo === voucherOrder.orderNo);
    if (po && po.status !== '已作废' && po.status !== '全部入库' && po.status !== '待入库') {
      po.status = '待入库';
      po.updateTime = now;
      autoGenerateInbound({ ...po });
      setData('purchaseOrders', ordersData);
      setOrders(ordersData);
    }
    message.success(finalVouchers.length > 0 ? '凭证已保存，该订单已置为「待入库」，可直接办理入库' : '已确认付款完成，该订单已置为「待入库」，可直接办理入库');
    setVoucherOpen(false);
  };

  // 父节点表格列
  const parentColumns = [
    { title: '询价单号', dataIndex: 'demandNo', width: 140 },
    { title: '关联申请单号', dataIndex: 'requestId', width: 140 },
    { title: '需求申请标题', dataIndex: 'requestTitle', width: 180, render: v => v || '-' },
    { title: '发起人', dataIndex: 'requester', width: 100, render: v => v || '-' },
    { title: '需求到货日期', dataIndex: 'arrivalDate', width: 120 },
    { title: '发起时间', dataIndex: 'createTime', width: 160 },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: v => <Tag color={STATUS_COLOR[v] || 'default'}>{v}</Tag>,
    },
    {
      title: '操作', width: 160, fixed: 'right',
      render: (_, record) => (
        <Space>
          {record.status === '待询价' && (
            <Button type="link" size="small" icon={<AuditOutlined />} onClick={() => openCompareModal(record)}>去询价</Button>
          )}
          {record.status === '总经理审批' && (
            <Button type="link" size="small" icon={<AuditOutlined />} onClick={() => openApproveModal(record, '总经理审批')}>审批</Button>
          )}
          {record.status === '总经办审批' && (
            <Button type="link" size="small" icon={<AuditOutlined />} onClick={() => openApproveModal(record, '总经办审批')}>审批</Button>
          )}
          {record.status === '待采购' && (
            <Button type="link" size="small" icon={<AuditOutlined />} onClick={() => handleStartPurchase(record)}>去采购</Button>
          )}
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openViewModal(record)}>查看</Button>
        </Space>
      ),
    },
  ];

  // 子节点操作列（待采购/采购中：打印+上传凭证+作废；待入库/部分入库：入库办理+入库明细；全部入库：入库明细）
  const renderChildOps = (co) => {
    const po = co.order;
    if (!po) return null;
    const st = po.status;
    if (st === '已作废') return null;
    return (
      <Space size={0}>
        {['待采购', '采购中'].includes(st) && (<>
          <Button type="link" size="small" icon={<PrinterOutlined />} onClick={() => openOps(po, 'print')}>打印支付证明单</Button>
          <Button type="link" size="small" icon={<UploadOutlined />} onClick={() => openVoucherModal(po)}>上传采购凭证</Button>
          <Button type="link" size="small" danger onClick={() => handleVoidOrder(po)}>作废</Button>
        </>)}
        {['待入库', '部分入库'].includes(st) && (<>
          <Button type="link" size="small" onClick={() => openOps(po, 'scan', co.materialCode)}>入库办理</Button>
          <Button type="link" size="small" onClick={() => openOps(po, 'detail')}>入库明细</Button>
        </>)}
        {st === '全部入库' && <Button type="link" size="small" onClick={() => openOps(po, 'detail')}>入库明细</Button>}
      </Space>
    );
  };

  // 展开行：物料明细（供应商分组 + 虚线分隔行）
  const expandedRowRender = (record) => {
    const childData = getChildOrders(record);
    if (childData.length === 0) return <div style={{ padding: '8px 0', color: '#999' }}>暂无拆分的采购订单</div>;
    // 按供应商分组构建物料行
    const supplierGroups = {};
    childData.forEach(co => {
      (co.order?.items || []).forEach(it => {
        const supKey = co.supplierName || co.orderNo;
        if (!supplierGroups[supKey]) supplierGroups[supKey] = [];
        supplierGroups[supKey].push({
          rowKey: `${co.orderNo}_${it.materialId || it.materialCode || it.materialName}`,
          orderNo: co.orderNo,
          supplierName: co.supplierName,
          materialName: it.materialName,
          materialCode: it.materialCode,
          model: it.model,
          purchaseQty: it.purchaseQty ?? it.demandQty,
          unitPrice: it.unitPrice,
          subtotal: it.subtotal ?? ((it.purchaseQty ?? it.demandQty) * it.unitPrice),
          orderStatus: co.orderStatus,
          order: co.order,
        });
      });
    });
    // 供应商组之间插入分隔行
    const rows = [];
    Object.keys(supplierGroups).forEach((sup, idx) => {
      if (idx > 0) rows.push({ isSeparator: true, key: `sep_${idx}` });
      supplierGroups[sup].forEach(item => rows.push(item));
    });
    if (rows.length === 0) return <div style={{ padding: '8px 0', color: '#999' }}>暂无物料明细</div>;
    const expandedColumns = [
      { title: '订单编号', dataIndex: 'orderNo', width: 130, render: v => <Tag color="blue">{v}</Tag> },
      { title: '供应商名称', dataIndex: 'supplierName', width: 150, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
      { title: '物料名称', dataIndex: 'materialName', width: 150 },
      { title: '物料编码', dataIndex: 'materialCode', width: 100 },
      { title: '规格型号', dataIndex: 'model', width: 150, render: v => v || '-' },
      { title: '数量', dataIndex: 'purchaseQty', width: 70, render: v => v || '-' },
      { title: '单价', dataIndex: 'unitPrice', width: 90, render: v => '¥' + (v?.toFixed(2) || '0.00') },
      { title: '金额', dataIndex: 'subtotal', width: 90, render: v => '¥' + (v?.toFixed(2) || '0.00') },
      { title: '状态', width: 90, render: (_, r) => <Tag color={ORDER_STATUS_COLOR[r.orderStatus] || 'default'}>{r.orderStatus}</Tag> },
      { title: '操作', width: 280, fixed: 'right', render: (_, r) => renderChildOps(r) },
    ];
    return (
      <div style={{ padding: '0 0 0 24px' }}>
        <Table
          size="small"
          pagination={false}
          dataSource={rows}
          rowKey={(r) => r.key || r.rowKey}
          columns={expandedColumns}
          components={{
            body: {
              row: (props) => {
                const rowData = rows.find(r => (r.key || r.rowKey) === props['data-row-key']);
                if (rowData?.isSeparator) {
                  return (
                    <tr style={{ height: 24 }}>
                      <td colSpan={expandedColumns.length} style={{ borderBottom: '2px dashed #d9d9d9', background: '#fafafa' }} />
                    </tr>
                  );
                }
                return <tr {...props} />;
              },
            },
          }}
        />
      </div>
    );
  };

  return (
    <Card>
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Input placeholder="询价单号" value={demandNoFilter} onChange={e => setDemandNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="关联申请编号" value={requestIdFilter} onChange={e => setRequestIdFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="供应商" value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} style={{ width: 140 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 130 }}>
            <Select.Option value="all">全部状态</Select.Option>
            {DEMAND_STATUS.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button onClick={() => { setDemandNoFilter(''); setRequestIdFilter(''); setSupplierFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Button icon={<SettingOutlined />} onClick={() => openOps(null, 'template')}>付款模板设置</Button>
      </div>

      {/* 树形列表 */}
      <Table
        columns={parentColumns}
        dataSource={filteredList}
        rowKey="demandNo"
        pagination={{ pageSize: 10 }}
        scroll={{ x: 1300 }}
        expandable={{
          expandedRowRender,
          rowExpandable: () => true,
        }}
      />

      {/* ===== 比价弹窗 ===== */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>供应商比价</span>}
        open={compareOpen}
        onCancel={() => setCompareOpen(false)}
        width={1100}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        {currentDemand && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
              <div><b>询价单号：</b>{currentDemand.demandNo}</div>
              <div><b>关联申请：</b>{currentDemand.requestId}</div>
              <div><b>需求到货日期：</b>{currentDemand.arrivalDate}</div>
            </div>

            {compareMaterials.map((mat, matIdx) => (
              <div key={mat.id} style={{ marginBottom: 20, padding: '16px 20px', background: '#fafbfc', borderRadius: 8, border: '1px solid #f0f0f0' }}>
                <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Space>
                    <Tag color="blue">{mat.materialName}</Tag>
                    <span style={{ color: '#666', fontSize: 12 }}>需求数量: {mat.demandQty}</span>
                    <span style={{ color: '#666', fontSize: 12 }}>规格: {mat.model}</span>
                  </Space>
                  <Button size="small" type="dashed" icon={<PlusOutlined />} onClick={() => addQuote(matIdx)}>添加供应商报价</Button>
                </div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={mat.quotes || []}
                  rowKey="id"
                  columns={[
                    { title: '供应商', width: 180, render: (_, r) => (
                      r.supplierName ? r.supplierName : <span style={{ color: '#bbb' }}>-</span>
                    )},
                    { title: '单品报价(元)', width: 150, render: (_, r, qi) => (
                      <InputNumber
                        size="small" min={0} precision={2} style={{ width: 120 }}
                        value={r.unitPrice}
                        onChange={v => updateQuote(matIdx, qi, 'unitPrice', v || 0)}
                        title="可直接修改报价"
                      />
                    )},
                    { title: '到货周期', width: 80, render: (_, r) => r.deliveryDays ? `${r.deliveryDays}天` : <span style={{ color: '#bbb' }}>-</span> },
                    { title: '报价有效期', width: 100, render: (_, r) => r.quoteValidUntil || <span style={{ color: '#bbb' }}>-</span> },
                    { title: '操作', width: 60, render: (_, r, qi) => (
                      <Button type="link" size="small" danger disabled={(mat.quotes || []).length <= 1} onClick={() => removeQuote(matIdx, qi)}>删除</Button>
                    )},
                  ]}
                />
              </div>
            ))}

            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 4, fontWeight: 500 }}>比价备注</div>
              <Input.TextArea rows={2} value={compareRemark} onChange={e => setCompareRemark(e.target.value)} placeholder="请输入比价备注" />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              <Button onClick={() => setCompareOpen(false)}>取消</Button>
              <Button style={{ background: '#52c41a', borderColor: '#52c41a' }} type="primary" onClick={saveCompareDraft}>保存草稿</Button>
              <Button type="primary" onClick={submitApproval}>提交审批</Button>
            </div>
          </>
        )}
      </Modal>

      {/* ===== 添加供应商报价弹窗（从物料信息档案选择） ===== */}
      <Modal
        title="选择供应商（来自物料信息档案）"
        open={addSupOpen}
        onCancel={() => setAddSupOpen(false)}
        footer={null}
        width={700}
      >
        <Table
          size="small"
          pagination={false}
          dataSource={addSupList}
          rowKey={(r) => r.name}
          onRow={(record) => ({
            style: { cursor: 'pointer' },
            onClick: () => confirmAddSup(record),
          })}
          columns={[
            { title: '供应商', dataIndex: 'name', width: 220 },
            { title: '当前报价(元)', dataIndex: 'quote', width: 120, render: v => v ? `¥${Number(v).toFixed(2)}` : '-' },
            { title: '到货周期', dataIndex: 'deliveryDays', width: 100, render: v => v ? `${v}天` : '-' },
            { title: '报价有效期', dataIndex: 'quoteValidUntil', width: 130, render: v => v || '-' },
          ]}
        />
      </Modal>

      {/* ===== 审批弹窗（两级） ===== */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>{approveLevel === '总经理审批' ? '总经理审批（刘总）' : '总经办审批（杨总）'}</span>}
        open={approveOpen}
        onCancel={() => setApproveOpen(false)}
        width={900}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        {approveDemand && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
              <div><b>询价单号：</b>{approveDemand.demandNo}</div>
              <div><b>关联申请：</b>{approveDemand.requestId}</div>
              <div><b>需求到货日期：</b>{approveDemand.arrivalDate}</div>
              <div><b>当前审批人：</b>{APPROVERS[approveLevel] || '-'}（{approveLevel === '总经理审批' ? '总经理' : '总经办'}）</div>
            </div>

            <div style={{ fontWeight: 600, marginBottom: 8 }}>{approveLevel === '总经理审批' ? '物料报价明细 - 请勾选成交供应商' : '物料报价明细 - 总经理已选定成交供应商'}</div>
            {(approveDemand.materials || []).map((mat) => {
              const selectedSupId = finalSuppliers[mat.materialId];
              const selectedSupName = selectedSupId ? (mat.quotes?.find(q => q.supplierId === selectedSupId)?.supplierName || suppliers.find(s => s.id === selectedSupId)?.name || '') : '';
              return (
              <div key={mat.id} style={{ marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <Tag color="blue">{mat.materialName}</Tag>
                    <span style={{ color: '#666', fontSize: 12 }}>需求数量: {mat.demandQty}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8, padding: '8px 12px', background: selectedSupName ? '#f6ffed' : '#fffbe6', borderRadius: 6, border: `1px solid ${selectedSupName ? '#b7eb8f' : '#ffe58f'}` }}>
                  {selectedSupName && (
                    <Tag color="green">已选定：{selectedSupName}</Tag>
                  )}
                  {!selectedSupName && <span style={{ color: '#faad14' }}>未选定供应商</span>}
                </div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={mat.quotes || []}
                  rowKey="id"
                  columns={[
                    { title: '成交', width: 60, render: (_, r) => (
                      <Radio
                        checked={selectedSupId === r.supplierId}
                        disabled={approveLevel !== '总经理审批' || !r.supplierId}
                        onChange={() => setFinalSuppliers({ ...finalSuppliers, [mat.materialId]: r.supplierId })}
                      />
                    )},
                    { title: '供应商', dataIndex: 'supplierName' },
                    { title: '报价', dataIndex: 'unitPrice', render: v => `¥${v}` },
                    { title: '到货周期', dataIndex: 'deliveryDays', render: v => v ? `${v}天` : '-' },
                    { title: '报价有效期', dataIndex: 'quoteValidUntil', render: v => v || '-' },
                    { title: '备注', dataIndex: 'remark' },
                  ]}
                />
              </div>
              );
            })}

            <Divider />

            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8, fontWeight: 500 }}>
                <span style={{ color: 'red' }}>*</span> 审批意见
              </div>
              <Select value={approveOpinion} onChange={setApproveOpinion} style={{ width: 260 }} placeholder="请选择">
                <Select.Option value="pass">{approveLevel === '总经理审批' ? '审批通过（进入杨总审批）' : '审批通过（将自动按供应商拆单）'}</Select.Option>
                <Select.Option value="reject">审批驳回</Select.Option>
              </Select>
            </div>
            {approveOpinion === 'reject' && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ marginBottom: 8, fontWeight: 500 }}>
                  <span style={{ color: 'red' }}>*</span> 驳回原因
                </div>
                <Input.TextArea rows={2} value={approveRemark} onChange={e => setApproveRemark(e.target.value)} placeholder="请填写驳回原因" />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              <Button onClick={() => setApproveOpen(false)}>取消</Button>
              {approveOpinion === 'reject' && (
                <Button type="primary" danger onClick={handleApproveReject}>确认驳回</Button>
              )}
              {approveOpinion === 'pass' && (
                <Button type="primary" onClick={handleApprovePass}>审批通过</Button>
              )}
            </div>
          </>
        )}
      </Modal>

      {/* ===== 采购凭证弹窗 ===== */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>上传采购凭证</span>}
        open={voucherOpen}
        onCancel={() => setVoucherOpen(false)}
        width={760}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        {voucherOrder && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
              <div><b>订单编号：</b>{voucherOrder.orderNo}</div>
              <div><b>供应商：</b>{voucherOrder.supplierName}</div>
              <div><b>订单金额：</b>¥{Number(voucherOrder.totalAmount || 0).toFixed(2)}</div>
            </div>

            {/* 已上传凭证 */}
            {vouchers.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ fontWeight: 500, marginBottom: 8 }}>已上传凭证（{vouchers.length}）</div>
                <Table
                  size="small"
                  pagination={false}
                  rowKey="id"
                  dataSource={vouchers}
                  columns={[
                    { title: '凭证类型', dataIndex: 'type', width: 120, render: v => <Tag color="blue">{v}</Tag> },
                    { title: '内容', dataIndex: 'value', render: (v, r) => {
                      if (r.type === '采购链接') return <a href={v} target="_blank" rel="noreferrer">{v}</a>;
                      if (r.type === '采购合同') return r.fileName || '合同文件';
                      return <img src={v} alt="凭证" style={{ height: 48, borderRadius: 4 }} />;
                    }},
                    { title: '上传时间', dataIndex: 'time', width: 160 },
                    { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeVoucher(r.id)}>删除</Button> },
                  ]}
                />
              </div>
            )}

            {/* 凭证上传区：统一卡片样式 */}
            <div style={{ fontWeight: 500, marginBottom: 8 }}>添加凭证</div>
            <Row gutter={[12, 12]}>
              <Col span={12}>
                <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '10px 12px', background: '#fafbfc' }}>
                  <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>电商平台付款截图</div>
                  <Upload
                    showUploadList={false}
                    beforeUpload={() => false}
                    onChange={(info) => {
                      if (info.fileList.length > 0) {
                        const file = info.fileList[info.fileList.length - 1].originFileObj || info.fileList[info.fileList.length - 1];
                        const reader = new FileReader();
                        reader.onload = (e) => addVoucher('电商付款截图', e.target.result, file.name);
                        reader.readAsDataURL(file);
                      }
                    }}
                  >
                    <div style={{ height: 64, border: '1px dashed #d9d9d9', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#fff', cursor: 'pointer' }}>
                      <UploadOutlined style={{ fontSize: 18, color: '#999' }} />
                      <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>点击上传截图</div>
                    </div>
                  </Upload>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '10px 12px', background: '#fafbfc' }}>
                  <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>采购链接</div>
                  <div style={{ height: 64, display: 'flex', alignItems: 'center', border: '1px dashed #d9d9d9', borderRadius: 6, background: '#fff', padding: '0 6px' }}>
                    <Space.Compact style={{ width: '100%' }}>
                      <Input placeholder="粘贴电商采购链接" value={linkTemp} onChange={e => setLinkTemp(e.target.value)} />
                      <Button type="primary" onClick={addVoucherLink}>添加</Button>
                    </Space.Compact>
                  </div>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '10px 12px', background: '#fafbfc' }}>
                  <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>采购合同</div>
                  <Upload
                    showUploadList={false}
                    beforeUpload={() => false}
                    onChange={(info) => {
                      if (info.fileList.length > 0) {
                        const file = info.fileList[info.fileList.length - 1].originFileObj || info.fileList[info.fileList.length - 1];
                        const reader = new FileReader();
                        reader.onload = (e) => addVoucher('采购合同', e.target.result, file.name);
                        reader.readAsDataURL(file);
                      }
                    }}
                  >
                    <div style={{ height: 64, border: '1px dashed #d9d9d9', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#fff', cursor: 'pointer' }}>
                      <UploadOutlined style={{ fontSize: 18, color: '#999' }} />
                      <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>点击上传文件</div>
                    </div>
                  </Upload>
                </div>
              </Col>
              <Col span={12}>
                <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '10px 12px', background: '#fafbfc' }}>
                  <div style={{ fontSize: 13, fontWeight: 500, marginBottom: 8 }}>财务付款回单</div>
                  <Upload
                    showUploadList={false}
                    beforeUpload={() => false}
                    onChange={(info) => {
                      if (info.fileList.length > 0) {
                        const file = info.fileList[info.fileList.length - 1].originFileObj || info.fileList[info.fileList.length - 1];
                        const reader = new FileReader();
                        reader.onload = (e) => addVoucher('财务付款回单', e.target.result, file.name);
                        reader.readAsDataURL(file);
                      }
                    }}
                  >
                    <div style={{ height: 64, border: '1px dashed #d9d9d9', borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#fff', cursor: 'pointer' }}>
                      <UploadOutlined style={{ fontSize: 18, color: '#999' }} />
                      <div style={{ fontSize: 12, color: '#999', marginTop: 4 }}>点击上传回单</div>
                    </div>
                  </Upload>
                </div>
              </Col>
            </Row>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0', marginTop: 16 }}>
              <Button onClick={() => setVoucherOpen(false)}>关闭</Button>
              <Button type="primary" onClick={handleVoucherSubmit}>保存凭证并确认付款完成</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ===== 询价单查看弹窗 ===== */}
      <Modal title="采购询价详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>询价单号：</b>{viewRecord.demandNo}</div>
              <div><b>关联申请：</b>{viewRecord.requestId}</div>
              <div><b>需求到货日期：</b>{viewRecord.arrivalDate}</div>
              <div><b>状态：</b><Tag color={STATUS_COLOR[viewRecord.status]}>{viewRecord.status}</Tag></div>
              <div><b>创建时间：</b>{viewRecord.createTime}</div>
              <div><b>备注：</b>{viewRecord.remark || '-'}</div>
            </div>
            {viewRecord.approveRecords && viewRecord.approveRecords.length > 0 && (
              <>
                <Divider />
                <div style={{ fontWeight: 600, marginBottom: 8 }}>审批记录</div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={viewRecord.approveRecords}
                  rowKey={(_, i) => i}
                  columns={[
                    { title: '审批节点', dataIndex: 'level', width: 120, render: v => <Tag color={v === '总经理审批' ? 'orange' : 'purple'}>{v === '总经理审批' ? '总经理（刘总）' : '总经办（杨总）'}</Tag> },
                    { title: '审批人', dataIndex: 'approver', width: 80 },
                    { title: '结果', dataIndex: 'result', width: 80, render: v => <Tag color={v === '通过' ? 'green' : 'red'}>{v}</Tag> },
                    { title: '时间', dataIndex: 'time', width: 160 },
                    { title: '备注', dataIndex: 'remark', render: v => v || '-' },
                  ]}
                />
              </>
            )}
            <Divider />
            <div style={{ fontWeight: 600, marginBottom: 8 }}>物料报价明细</div>
            {(viewRecord.materials || []).map((mat, idx) => {
              const isApproved = ['待采购', '采购中', '采购入库'].includes(viewRecord.status);
              const finalName = mat.quotes?.find(q => q.supplierId === mat.finalSupplierId)?.supplierName;
              return (
              <div key={mat.id || idx} style={{ marginBottom: 12, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
                <div style={{ marginBottom: 8 }}>
                  <Tag color="blue">{mat.materialName}</Tag>
                  <span style={{ color: '#666', fontSize: 12 }}>需求数量: {mat.demandQty}</span>
                  {isApproved && mat.finalSupplierId && (
                    <span style={{ color: '#52c41a', fontSize: 12, marginLeft: 8 }}>
                      成交供应商: {finalName || '-'}
                    </span>
                  )}
                </div>
                {mat.quotes && mat.quotes.length > 0 && (
                  <Table
                    size="small"
                    pagination={false}
                    dataSource={mat.quotes}
                    rowKey="id"
                    columns={[
                      { title: '供应商', dataIndex: 'supplierName' },
                      { title: '报价', dataIndex: 'unitPrice', render: v => `¥${v}` },
                      { title: '到货周期', dataIndex: 'deliveryDays', render: v => v ? `${v}天` : '-' },
                      { title: '报价有效期', dataIndex: 'quoteValidUntil', render: v => v || '-' },
                      { title: '备注', dataIndex: 'remark' },
                    ]}
                  />
                )}
              </div>
              );
            })}
            {viewRecord.childOrders && viewRecord.childOrders.length > 0 && (
              <>
                <Divider />
                <div style={{ fontWeight: 600, marginBottom: 8 }}>成交明细（按供应商拆分）</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 8 }}>
                  {getChildOrders(viewRecord).map(co => {
                    const items = co.order?.items || [];
                    return (
                      <div key={co.key} style={{ border: '1px solid #e8e8e8', borderRadius: 8, padding: '12px 16px', background: '#fafbfc' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
                          <Tag color="green" icon={<CheckCircleOutlined />} style={{ fontSize: 13 }}>成交供应商：{co.supplierName}</Tag>
                          <span style={{ color: '#666', fontSize: 12 }}>订单号：{co.orderNo}</span>
                          <span style={{ color: '#666', fontSize: 12 }}>订单金额：¥{Number(co.totalAmount || 0).toFixed(2)}</span>
                          <Tag color={ORDER_STATUS_COLOR[co.orderStatus] || 'default'}>{co.orderStatus}</Tag>
                          <span style={{ marginLeft: 'auto' }}>{renderChildOps(co)}</span>
                        </div>
                        {items.length > 0 ? (
                          <Table
                            size="small"
                            pagination={false}
                            rowKey={(r) => r.materialId || r.materialCode || r.materialName}
                            dataSource={items}
                            columns={[
                              { title: '物料编码', dataIndex: 'materialCode', width: 80 },
                              { title: '物料名称', dataIndex: 'materialName', width: 150 },
                              { title: '规格型号', dataIndex: 'model', width: 170, render: v => v || '-' },
                              { title: '单位', dataIndex: 'unit', width: 60 },
                              { title: '采购数量', dataIndex: 'purchaseQty', width: 90, render: v => v ?? '-' },
                              { title: '单价(元)', dataIndex: 'unitPrice', width: 100, render: v => `¥${Number(v).toFixed(2)}` },
                              { title: '金额(元)', dataIndex: 'subtotal', width: 110, render: v => `¥${Number(v).toFixed(2)}` },
                            ]}
                          />
                        ) : (
                          <div style={{ color: '#999', padding: '4px 0' }}>暂无物料明细</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            {(() => {
              const allVouchers = [];
              getChildOrders(viewRecord).forEach(co => {
                (co.order?.purchaseVouchers || []).forEach(v => allVouchers.push({ ...v, orderNo: co.orderNo }));
              });
              if (allVouchers.length === 0) return null;
              return (
                <>
                  <Divider />
                  <div style={{ fontWeight: 600, marginBottom: 8 }}>采购凭证</div>
                  <Table
                    size="small"
                    pagination={false}
                    rowKey="id"
                    dataSource={allVouchers}
                    columns={[
                      { title: '订单编号', dataIndex: 'orderNo', width: 110, render: v => <Tag color="geekblue">{v}</Tag> },
                      { title: '凭证类型', dataIndex: 'type', width: 120, render: v => <Tag color="blue">{v}</Tag> },
                      { title: '内容', dataIndex: 'value', render: (v, r) => {
                        if (r.type === '采购链接') return <a href={v} target="_blank" rel="noreferrer">{v}</a>;
                        if (r.type === '采购合同') return r.fileName || '合同文件';
                        return <img src={v} alt="凭证" style={{ height: 48, borderRadius: 4 }} />;
                      }},
                      { title: '上传时间', dataIndex: 'time', width: 160 },
                    ]}
                  />
                </>
              );
            })()}
          </div>
        )}
      </Modal>

      {/* 付款操作（打印支付证明单 / 上传凭证 / 模板设置） */}
      <PurchasePayOps
        order={opsOrder || undefined}
        mode={opsMode}
        open={!!opsMode && ['print', 'upload', 'template'].includes(opsMode)}
        onClose={closeOps}
        onPaid={handleOpsDone}
      />

      {/* 入库操作（扫码入库 / 条码打印 / 入库明细） */}
      <InboundOps
        order={opsOrder || undefined}
        mode={opsMode}
        open={!!opsMode && ['scan', 'barcode', 'detail'].includes(opsMode)}
        onClose={closeOps}
        onDone={handleOpsDone}
        materialCode={opsMaterial || undefined}
      />
    </Card>
  );
}
