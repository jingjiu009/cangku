import { useState } from 'react';
import { Table, Card, Input, Button, Select, Tag, Modal, Space, message, Tabs, Descriptions, Radio, InputNumber, Tooltip } from 'antd';
import { SearchOutlined, AuditOutlined, CheckCircleOutlined, CloseCircleOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import { calcStockMap } from '../utils/stockUtils';

const STATUS_COLORS = { '待审批': 'processing', '已通过': 'success', '已驳回': 'error' };
const BIZ_TYPES = ['销售报价审批', '销售实施审批', '采购审批', '维修工单审批'];

// ===== 会签流程状态样式 =====
const CS_STATUS = {
  '发起': { color: '#52c41a', bg: '#f6ffed' },
  '完成': { color: '#1677ff', bg: '#e6f4ff' },
  '进行中': { color: '#fa8c16', bg: '#fff7e6' },
  '驳回': { color: '#ff4d4f', bg: '#fff2f0' },
  '待处理': { color: '#999', bg: '#fafafa' },
};

// ===== 会签流程面板（右侧） =====
const CounterSignPanel = ({ flow }) => (
  <div style={{ width: 230, flexShrink: 0, border: '1px solid #91caff', borderRadius: 8, background: '#fff', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
    <div style={{ padding: '8px 12px', borderBottom: '1px solid #e6f4ff', fontWeight: 600, fontSize: 13, color: '#1677ff', background: '#f5faff' }}>会签流程</div>
    <div style={{ padding: '10px 12px 2px', flex: 1 }}>
      {flow.map((s, i) => {
        const st = CS_STATUS[s.status] || CS_STATUS['待处理'];
        return (
          <div key={i} style={{ display: 'flex' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginRight: 8 }}>
              <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#d9d9d9', marginTop: 2 }} />
              {i < flow.length - 1 && <div style={{ width: 2, flex: 1, minHeight: 16, borderLeft: '2px dashed #d9d9d9', margin: '3px 0' }} />}
            </div>
            <div style={{ paddingBottom: 10, flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: '#333', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</span>
                <Tag color={s.tagColor || st.color} style={{ margin: 0, fontSize: 11, lineHeight: '16px', padding: '0 6px', borderRadius: 4 }}>{s.status}</Tag>
              </div>
              {s.time && <div style={{ fontSize: 12, color: '#999', marginTop: 3 }}>{s.time}</div>}
              {s.user && <div style={{ fontSize: 12, color: '#666', marginTop: 1 }}>{s.user}</div>}
              {s.comment && <div style={{ fontSize: 12, color: '#666', background: '#f6f8fa', borderRadius: 4, padding: '4px 8px', marginTop: 4 }}>{s.comment}</div>}
            </div>
          </div>
        );
      })}
    </div>
  </div>
);

// 无会签数据时按审批记录状态生成默认流程
const defaultCountersign = (rec) => {
  const flow = [
    { name: '流程发起', status: '发起', time: rec.submitTime, user: `发起人：${rec.applicant}` },
    { name: '部门会签', status: '待处理' },
    { name: '财务会签', status: '待处理' },
    { name: '总经理审批', status: '待处理' },
  ];
  if (rec.status === '待审批') {
    flow[3] = { ...flow[3], status: '进行中', time: rec.submitTime, user: `发起人：${rec.applicant}` };
  } else if (rec.status === '已通过') {
    flow[1] = { ...flow[1], status: '完成', time: rec.approveTime, user: `提交人：${rec.approver}` };
    flow[2] = { ...flow[2], status: '完成', time: rec.approveTime, user: `提交人：${rec.approver}` };
    flow[3] = { ...flow[3], status: '完成', time: rec.approveTime, user: `提交人：${rec.approver}` };
  } else if (rec.status === '已驳回') {
    flow[3] = { ...flow[3], status: '驳回', time: rec.approveTime, user: `提交人：${rec.approver}`, comment: `意见：${rec.approveRemark}` };
  }
  return flow;
};

export default function ApprovalPool() {
  const [list, setList] = useState(getData('approvalPool') || []);
  const save = (d) => { setList(d); setData('approvalPool', d); };
  // 当前库存（物料编码 → 库存数），用于审批人判断是否需采购
  const stockMap = calcStockMap(getData('materialInfos') || []);

  // ===== 页签与筛选 =====
  const [activeTab, setActiveTab] = useState('pending');
  const [typeFilter, setTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [applicantFilter, setApplicantFilter] = useState('');

  // ===== 审批弹窗 =====
  const [approveOpen, setApproveOpen] = useState(false);
  const [current, setCurrent] = useState(null);
  const [approveResult, setApproveResult] = useState('pass');
  const [approveRemark, setApproveRemark] = useState('');
  const [readOnly, setReadOnly] = useState(false); // true=查看模式（已处理记录）
  const [expandedVessels, setExpandedVessels] = useState([]);
  // 采购审批：总经理勾选的成交供应商（materialId → supplierId）
  const [finalSuppliers, setFinalSuppliers] = useState({});

  // 关联的销售报价数据
  const quotations = getData('salesQuotations') || [];
  // 报价模板（供赠送年费成本取年费底价）
  const quotationTemplates = getData('quotationTemplates') || [];
  const quotationOf = (bizId) => quotations.find(q => q.id === bizId);

  // 关联的销售实施数据
  const implementations = getData('salesImplementations') || [];
  const implementationOf = (bizId) => implementations.find(i => i.id === bizId);

  // 关联的采购需求（采购审批）
  const purchaseDemands = getData('purchaseDemands') || [];
  const purchaseDemandOf = (bizId) => purchaseDemands.find(d => d.demandNo === bizId);

  // 关联的维修工单（维修工单审批）
  const maintenanceOrders = getData('maintenanceOrders') || [];
  const maintenanceOrderOf = (bizId) => maintenanceOrders.find(t => t.id === bizId);
  const suppliers = (getData('suppliers') || []).filter(s => s.status === '正常');

  // 进货价映射：materialCode → 最新一批采购入库单价（按入库日期倒序，首次出现即为最新）
  const inboundPriceMap = (() => {
    const map = {};
    [...(getData('purchaseInbounds') || [])]
      .sort((a, b) => String(b.inboundDate || '').localeCompare(String(a.inboundDate || '')))
      .forEach(r => {
        (r.items || []).forEach(it => {
          if (it.materialCode && it.unitPrice != null && map[it.materialCode] == null) {
            map[it.materialCode] = it.unitPrice;
          }
        });
      });
    return map;
  })();

  const pending = list.filter(r => r.status === '待审批');
  const handled = list.filter(r => r.status !== '待审批');
  const base = activeTab === 'pending' ? pending : handled;

  const filtered = base.filter(r => {
    if (typeFilter && r.bizType !== typeFilter) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (applicantFilter && r.applicant !== applicantFilter) return false;
    return true;
  });

  const typeOptions = [...new Set(list.map(r => r.bizType).filter(Boolean))];
  const applicantOptions = [...new Set(list.map(r => r.applicant).filter(Boolean))];
  const statusOptions = activeTab === 'pending' ? ['待审批'] : ['已通过', '已驳回'];

  const openApprove = (r) => {
    setCurrent(r);
    setApproveResult('pass');
    setApproveRemark('');
    setReadOnly(false);
    // 采购审批：带出总经理已勾选的成交供应商
    if (r.bizType === '采购审批') {
      const demand = purchaseDemandOf(r.bizId);
      const fs = {};
      (demand?.materials || []).forEach(m => {
        if (m.selectedSupplierId) fs[m.materialId] = m.selectedSupplierId;
        else if (m.finalSupplierId) fs[m.materialId] = m.finalSupplierId;
      });
      setFinalSuppliers(fs);
    } else {
      setFinalSuppliers({});
    }
    setApproveOpen(true);
  };

  // 查看已处理记录（只读）
  const openView = (r) => {
    setCurrent(r);
    setReadOnly(true);
    setApproveOpen(true);
  };

  // ===== 采购审批（两级：总经理 → 总经办） =====
  const handlePurchaseApprove = (now, remark) => {
    const demand = purchaseDemandOf(current.bizId);
    if (!demand) { message.error('未找到关联的采购需求单'); return; }
    const level = current.approveLevel || '总经理审批';
    const approverName = level === '总经理审批' ? '刘总' : '杨总';
    const flow = [...(current.countersignFlow || [])];
    const setFlowNode = (name, patch) => flow.map(s => s.name === name ? { ...s, ...patch } : s);
    const msgParts = [];
    let poolPatch = {};

    if (approveResult === 'reject') {
      // 驳回 → 需求单退回待询价
      const demands = getData('purchaseDemands') || [];
      setData('purchaseDemands', demands.map(d => d.demandNo === demand.demandNo ? {
        ...d, status: '待询价', updateTime: now,
        approveRecords: [...(d.approveRecords || []), { level, approver: approverName, result: '驳回', time: now, remark }],
        approveRemark: remark, approveTime: now,
      } : d));
      poolPatch = {
        status: '已驳回', approver: approverName, approveTime: now, approveRemark: remark,
        countersignFlow: setFlowNode(level, { status: '驳回', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` }),
      };
      msgParts.push('需求单已退回待询价');
    } else if (level === '总经理审批') {
      // 总经理审批通过：校验成交供应商已全部勾选 → 进入总经办审批
      const notSelected = (demand.materials || []).filter(m => !finalSuppliers[m.materialId]);
      if (notSelected.length > 0) {
        message.warning(`请先为${notSelected.map(m => m.materialName).join('、')}勾选成交供应商`);
        return;
      }
      const selectedMats = (demand.materials || []).map(m => ({ ...m, selectedSupplierId: finalSuppliers[m.materialId] || '' }));
      const demands = getData('purchaseDemands') || [];
      setData('purchaseDemands', demands.map(d => d.demandNo === demand.demandNo ? {
        ...d, status: '总经办审批', materials: selectedMats, updateTime: now,
        approveRecords: [...(d.approveRecords || []), { level, approver: approverName, result: '通过', time: now, remark }],
      } : d));
      poolPatch = {
        approveLevel: '总经办审批', approver: approverName, approveTime: now, approveRemark: remark,
        countersignFlow: setFlowNode('总经理审批', { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` })
          .map(s => s.name === '总经办审批' ? { ...s, status: '进行中', time: now, user: '审批人：杨总' } : s),
      };
      msgParts.push('已进入总经办（杨总）审批');
    } else {
      // 总经办审批通过 → 按供应商拆单生成采购订单（直接进入采购中）
      const supplierGroups = {};
      (demand.materials || []).forEach(m => {
        const supId = finalSuppliers[m.materialId] || m.selectedSupplierId;
        if (!supId) { message.warning(`物料「${m.materialName}」未选定供应商`); return; }
        const sup = suppliers.find(s => s.id === supId);
        const quote = m.quotes?.find(q => q.supplierId === supId);
        if (!supplierGroups[supId]) supplierGroups[supId] = { supplierId: supId, supplierName: sup?.name || '', materials: [] };
        supplierGroups[supId].materials.push({
          materialId: m.materialId, materialCode: m.materialCode, materialName: m.materialName,
          model: m.model, manufacturer: m.manufacturer, unit: m.unit,
          demandQty: m.demandQty, purchaseQty: m.demandQty,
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
        ordersData.push({
          orderNo, demandNo: demand.demandNo, requestId: demand.requestId,
          supplierId: group.supplierId, supplierName: group.supplierName,
          purchaser: '当前采购员', items: group.materials, totalAmount,
          status: '采购中', paymentMethod: '', paymentInfo: null,
          approveInfo: { approver: '刘总 / 杨总', approveTime: now, approveResult: '审批通过', approveRemark: remark },
          createTime: now, updateTime: '',
        });
        newChildOrders.push({ orderNo, supplierName: group.supplierName, materialCount: group.materials.length, totalAmount, orderStatus: '采购中' });
      });
      setData('purchaseOrders', ordersData);
      // 回写需求单：采购中 + 成交供应商 + 子订单
      const approvedMats = (demand.materials || []).map(m => ({ ...m, finalSupplierId: finalSuppliers[m.materialId] || m.selectedSupplierId || '' }));
      const demands = getData('purchaseDemands') || [];
      setData('purchaseDemands', demands.map(d => d.demandNo === demand.demandNo ? {
        ...d, status: '采购中', materials: approvedMats, childOrders: newChildOrders, updateTime: now,
        approveRecords: [...(d.approveRecords || []), { level, approver: approverName, result: '通过', time: now, remark }],
        approveRemark: remark, approveTime: now,
      } : d));
      poolPatch = {
        status: '已通过', approver: approverName, approveTime: now, approveRemark: remark,
        countersignFlow: setFlowNode('总经办审批', { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` }),
      };
      msgParts.push(`已生成 ${newChildOrders.length} 张采购订单，需求单与订单进入采购中`);
    }
    save(list.map(r => r.id === current.id ? { ...r, ...poolPatch } : r));
    message.success(`审批${approveResult === 'pass' ? '通过' : '驳回'}：${msgParts.join('，')}`);
    setApproveOpen(false);
  };

  // ===== 维修工单审批（两级：总经理 → 总经办；驳回退回上一环节） =====
  const handleMaintenanceApprove = (now, remark) => {
    const orders = getData('maintenanceOrders') || [];
    const order = orders.find(t => t.id === current.bizId);
    if (!order) { message.error('未找到关联的维修工单'); return; }
    const level = current.approveLevel || '总经理审批';
    const approverName = level === '总经理审批' ? '刘总' : '杨总';
    const flow = [...(current.countersignFlow || [])];
    const setFlowNode = (name, patch) => flow.map(s => s.name === name ? { ...s, ...patch } : s);
    const msgParts = [];
    let poolPatch = {};

    if (approveResult === 'reject') {
      // 驳回 → 工单退回上一环节（维保期外→待维修报价；维保期内按安装方式：航易安装→工程部处理中，客户自装→客服主管审批中）
      const target = order.quoteRequired ? '待维修报价' : (order.installMethod === '客户自装' ? '客服主管审批中' : '工程部处理中');
      setData('maintenanceOrders', orders.map(t => t.id === order.id ? {
        ...t, status: target, updateTime: now,
        approveRecords: [...(t.approveRecords || []), { level, approver: approverName, result: '驳回', time: now, remark }],
      } : t));
      poolPatch = {
        status: '已驳回', approver: approverName, approveTime: now, approveRemark: remark,
        countersignFlow: setFlowNode(level, { status: '驳回', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` }),
      };
      msgParts.push(`工单已退回${target}`);
    } else if (level === '总经理审批') {
      // 总经理审批通过 → 进入总经办审批（工单保持「审批中」）
      setData('maintenanceOrders', orders.map(t => t.id === order.id ? {
        ...t, updateTime: now,
        approveRecords: [...(t.approveRecords || []), { level, approver: approverName, result: '通过', time: now, remark }],
      } : t));
      poolPatch = {
        approveLevel: '总经办审批', approver: approverName, approveTime: now, approveRemark: remark,
        countersignFlow: setFlowNode('总经理审批', { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` })
          .map(s => s.name === '总经办审批' ? { ...s, status: '进行中', time: now, user: '审批人：杨总' } : s),
      };
      msgParts.push('已进入总经办（杨总）审批');
    } else {
      // 总经办审批通过 → 工单进入维修中（派单施工队）
      setData('maintenanceOrders', orders.map(t => t.id === order.id ? {
        ...t, status: '维修中', updateTime: now,
        approveRecords: [...(t.approveRecords || []), { level, approver: approverName, result: '通过', time: now, remark }],
      } : t));
      poolPatch = {
        status: '已通过', approver: approverName, approveTime: now, approveRemark: remark,
        countersignFlow: setFlowNode('总经办审批', { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` }),
      };
      msgParts.push('审批通过，工单进入维修中');
      // 审批通过后，按客服所选维修物料自动生成一条物料出库申请单，推送至「出入库办理」（ioProcessQueue）
      const matCodes = order.materialRefs || [];
      if (matCodes.length > 0) {
        const mInfos = getData('materialInfos') || [];
        const items = matCodes.map(code => {
          const m = mInfos.find(x => x.code === code) || {};
          return { materialCode: code, materialName: m.name || code, model: m.model || '', qty: 1, requestQty: 1, outboundQty: 0 };
        });
        const ioQueue = getData('ioProcessQueue') || [];
        ioQueue.push({
          id: genId('IQ'),
          orderNo: 'WXCK' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
          direction: '出库', type: '维修领用出库',
          source: '维修工单', quantity: items.length,
          applicant: '总经办·杨总', applyTime: now, status: '待处理',
          vesselName: order.vesselName,
          items,
        });
        setData('ioProcessQueue', ioQueue);
        msgParts.push('已生成物料出库申请单，请前往「出入库办理」办理');
      }
    }
    save(list.map(r => r.id === current.id ? { ...r, ...poolPatch } : r));
    message.success(`审批${approveResult === 'pass' ? '通过' : '驳回'}：${msgParts.join('，')}`);
    setApproveOpen(false);
  };

  // 审批：通过 / 驳回（报价驳回即终态不可重提；实施驳回可修改重提）
  const handleApprove = () => {
    // 审批结果为通过且未填写意见时，自动填充「同意」
    const remark = approveResult === 'pass' && !approveRemark.trim() ? '同意' : approveRemark.trim();
    if (!remark) { message.warning('请填写驳回原因'); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    if (current.bizType === '采购审批') {
      handlePurchaseApprove(now, remark);
      return;
    }
    if (current.bizType === '维修工单审批') {
      handleMaintenanceApprove(now, remark);
      return;
    }
    const result = approveResult === 'pass' ? '已通过' : '已驳回';
    save(list.map(r => r.id === current.id ? { ...r, status: result, approver: '总经理', approveTime: now, approveRemark: remark } : r));
    const msgParts = [];
    if (current.bizType === '销售报价审批') {
      // 回写关联报价状态
      const quoteList = getData('salesQuotations') || [];
      const qIdx = quoteList.findIndex(q => q.id === current.bizId);
      if (qIdx >= 0) {
        const newQuote = [...quoteList];
        newQuote[qIdx] = { ...newQuote[qIdx], status: result, updateTime: now };
        setData('salesQuotations', newQuote);
      }
      msgParts.push(`报价状态已更新为${result}`);
    } else if (current.bizType === '销售实施审批') {
      // 回写实施单状态
      const implList = getData('salesImplementations') || [];
      const implIdx = implList.findIndex(i => i.id === current.bizId);
      const impl = implIdx >= 0 ? implList[implIdx] : null;
      if (impl) {
        const newImpl = [...implList];
        newImpl[implIdx] = { ...newImpl[implIdx], status: result, approveTime: now };
        setData('salesImplementations', newImpl);
        msgParts.push(`实施单状态已更新为${result}`);
      }
      if (result === '已通过' && impl) {
        // 1. 生成船级提成记录（预估，发生时间为空，邮寄完成后回填）
        const quote = quotations.find(q => q.id === impl.quotationId);
        const commissions = getData('commissionRecords') || [];
        const newCommissions = [];
        if (quote) {
          const discount = quote.discount || 10;
          for (const v of (impl.vessels || [])) {
            const qv = (quote.vessels || []).find(x => x.vesselName && x.vesselName === v.vesselName);
            if (!qv) continue; // 无报价数据的船不生成提成
            // 公司包：安装费报价与安装成本不计入毛利（与报价审批同口径）
            const isCompany = quote.installFeeScope === '公司包';
            const equip = (qv.accessories || []).reduce((s, a) => s + (a.totalPrice || 0), 0);
            const vesselSale = Math.round((equip + (isCompany ? 0 : (parseFloat(qv.installFee) || 0)) + (parseFloat(qv.materialFee) || 0) + (parseFloat(qv.drawingFeeQuote) || 0)) * discount) / 10;
            const factoryTotal = (qv.accessories || []).reduce((s, a) => s + ((a.factoryPrice || 0) * (a.qty || 0)), 0);
            const implementEst = (isCompany ? 0 : (parseFloat(qv.installCostEstimate) || 0)) + (parseFloat(qv.materialCostEstimate) || 0) + (parseFloat(qv.drawingFee) || 0);
            const gross = vesselSale - factoryTotal - implementEst;
            newCommissions.push({
              id: genId('TC'),
              commissionNo: 'TC' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
              implementationId: impl.id,
              quotationId: quote.id,
              applicant: impl.applicant || current.applicant,
              projectName: impl.projectName, companyName: impl.companyName,
              vesselName: v.vesselName,
              productName: qv.productName || impl.product || '',
              deviceModels: (qv.accessories || []).map(a => a.config || a.materialCode || '').filter(Boolean).join('；'),
              vesselSale, factoryTotal, implementEst,
              grossProfit: Math.round(gross * 100) / 100,
              commissionRate: 0.25,
              commissionAmount: Math.round(gross * 0.25 * 100) / 100,
              occurTime: '', status: '待核算', createTime: now, settleTime: '',
            });
          }
        }
        if (newCommissions.length) {
          setData('commissionRecords', [...commissions, ...newCommissions]);
          msgParts.push(`已生成 ${newCommissions.length} 条船级提成记录`);
        }
        // 2. 拆单：每船生成一张设备邮寄单（一船一单）
        const deliveries = getData('salesDeliveries') || [];
        const existKeys = new Set((deliveries || []).map(d => `${d.implementationId}|${d.vesselName}`));
        const newDeliveries = [];
        for (const v of (impl.vessels || [])) {
          if (!v.vesselName || existKeys.has(`${impl.id}|${v.vesselName}`)) continue;
          newDeliveries.push({
            id: genId('SD'),
            implementationId: impl.id,
            implementationNo: impl.id,
            vesselName: v.vesselName,
            companyName: impl.companyName, projectName: impl.projectName,
            product: impl.product, salesCompany: impl.salesCompany,
            applicant: impl.applicant || current.applicant,
            summary: `${impl.projectName}-${impl.companyName}`,
            installMethod: impl.installMethod, acceptMethod: impl.acceptMethod, remark: impl.remark,
            mailAddress: v.mailAddress || '', contact: v.contact || '', contactPhone: v.contactPhone || '',
            shipTime: impl.estimatedShipTime || '',
            requisitionItems: [], status: '待处理', createTime: now,
            gmOpinion: '', directorOpinion: '',
          });
        }
        if (newDeliveries.length) {
          setData('salesDeliveries', [...deliveries, ...newDeliveries]);
          msgParts.push(`已拆单生成 ${newDeliveries.length} 张设备邮寄单`);
        }
      }
    }
    message.success(`审批${result === '已通过' ? '通过' : '驳回'}：${msgParts.join('，')}`);
    setApproveOpen(false);
  };

  const metricCard = (label, value, color, tip) => (
    <div className="metric-card" style={{ position: 'relative', background: '#fff', borderRadius: 6, padding: '5px 10px', border: '1px solid #f0f0f0' }}>
      <div style={{ fontSize: 12, color: '#595959', fontWeight: 500, marginBottom: 1, whiteSpace: 'nowrap' }}>{label}</div>
      {tip && (
        <Tooltip title={tip}>
          <QuestionCircleOutlined style={{ position: 'absolute', top: 4, right: 6, fontSize: 11, color: '#bbb', cursor: 'help' }} />
        </Tooltip>
      )}
      <div style={{ fontSize: 16, fontWeight: 700, color: color || '#333', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value}</div>
    </div>
  );
  // 指标分组容器：浅色底 + 左侧色条 + 组标题，内部白底指标卡
  const metricGroup = (title, subtitle, color, children, columns = 5) => (
    <div style={{ background: `${color}0d`, borderRadius: 8, padding: '6px 10px 8px', marginBottom: 6, borderLeft: `3px solid ${color}` }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
        <span style={{ width: 5, height: 5, borderRadius: 2.5, background: color, display: 'inline-block' }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: '#333' }}>{title}</span>
        {subtitle && (
          <Tooltip title={subtitle}>
            <QuestionCircleOutlined style={{ fontSize: 11, color: '#bbb', cursor: 'help' }} />
          </Tooltip>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${columns}, 1fr)`, gap: 6 }}>{children}</div>
    </div>
  );
  // 竖向指标行：左标签右数值，highlight 用于突出核心指标（如销售毛利）
  const metricRow = (label, value, color, tip, highlight) => {
    const isPositive = color === '#389e0d';
    return (
      <div style={{
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12,
        padding: '6px 10px', borderRadius: 6,
        background: highlight ? (isPositive ? '#f6ffed' : '#fff1f0') : '#fafafa',
        border: highlight ? `1px solid ${isPositive ? '#b7eb8f' : '#ffa39e'}` : '1px solid #f0f0f0',
      }}>
        <span style={{ fontSize: 12, color: '#595959', fontWeight: 500, whiteSpace: 'nowrap' }}>
          {label}
          {tip && (
            <Tooltip title={tip}>
              <QuestionCircleOutlined style={{ fontSize: 11, color: '#bbb', cursor: 'help', marginLeft: 3 }} />
            </Tooltip>
          )}
        </span>
        <span style={{ flex: 1, textAlign: 'right', fontSize: highlight ? 17 : 15, fontWeight: 700, color: color || '#333', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value}</span>
      </div>
    );
  };
  // 竖向指标分组容器：浅色底卡片 + 顶部标题行 + 内部指标行竖向堆叠（flexStyle 可覆盖默认 flex: 1）
  const metricGroupV = (title, tip, color, children, rightExtra, flexStyle) => (
    <div style={{ flex: flexStyle || 1, display: 'flex', flexDirection: 'column', gap: 6, background: `${color}0d`, borderRadius: 10, padding: '10px 12px', border: `1px solid ${color}26` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 2 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: color, display: 'inline-block' }} />
          <span style={{ fontSize: 13, fontWeight: 700, color: '#333' }}>{title}</span>
          {tip && (
            <Tooltip title={tip}>
              <QuestionCircleOutlined style={{ fontSize: 12, color: '#bbb', cursor: 'help' }} />
            </Tooltip>
          )}
        </div>
        {rightExtra}
      </div>
      {children}
    </div>
  );

  const getQuoteDesc = (q) => {
    if (!q) return null;
    return [
      { key: '报价单号', children: q.quotationNo || '-' },
      { key: '客户单位', children: q.customerName || '-' },
      { key: '项目名称', children: q.projectName || '-' },
      { key: '施工方式', children: q.constructionMethod || '-' },
      { key: '报价合计', children: q.totalPrice != null ? `${q.totalPrice} 元` : '-' },
      { key: '实际售价', children: q.actualPrice != null ? `${q.actualPrice} 元` : '-' },
      { key: '船舶数量', children: (q.vessels || []).length },
      { key: '当前状态', children: q.status ? <Tag color={STATUS_COLORS[q.status] || 'default'}>{q.status}</Tag> : '-' },
    ];
  };

  // ===== 关联报价业务明细计算 =====
  const fmtMoney = (v) => (v == null || isNaN(v) ? '0' : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 }));
  const getVesselRows = (q) => (q.vessels || []).map(v => {
    const equipQuote = (v.accessories || []).reduce((s, a) => s + (a.totalPrice || 0), 0);
    const installFee = parseFloat(v.installFee) || 0;
    const materialFee = parseFloat(v.materialFee) || 0;
    const annualFee = parseFloat(v.annualFee) || 0;
    // 单船出厂价合计 = Σ(配件出厂价 × 数量)
    const factoryTotal = getPartRowsOf(v).reduce((s, r) => s + r.costTotal, 0);
    // 单船进货价合计 = Σ(进货价 × 数量)，无入库记录按 0 计
    const purchaseTotal = getPartRowsOf(v).reduce((s, r) => s + (r.purchasePrice != null ? r.purchasePrice : 0) * (r.qty || 0), 0);
    return { key: v.id, ...v, equipQuote, installFee, materialFee, annualFee, total: equipQuote + installFee + materialFee, factoryTotal, purchaseTotal };
  });
  const getPartRowsOf = (v) => (v.accessories || []).map(a => {
    const qty = a.qty || 0;
    const factory = a.factoryPrice || 0;
    const quote = a.quotePrice || 0;
    const total = a.totalPrice != null ? a.totalPrice : quote * qty;
    // 进货价 = 最新一批采购入库的入库单价
    const purchasePrice = a.materialCode != null && inboundPriceMap[a.materialCode] != null ? inboundPriceMap[a.materialCode] : null;
    return {
      key: `${v.id}-${a.id}`,
      name: a.name || '-',
      model: a.config || a.model || '-',
      qty, factory, guide: a.guidePrice || 0, quote, total, purchasePrice,
      isConsumable: !!a.isConsumable,
      costTotal: factory * qty,
      gross: total - factory * qty,
      grossRate: total > 0 ? Math.round(((total - factory * qty) / total) * 10000) / 100 : 0,
    };
  });
  const getPartRows = (q) => (q.vessels || []).flatMap(v => getPartRowsOf(v));
  const equipSummary = (v) => {
    const accs = v.accessories || [];
    return accs.slice(0, 3).map(a => `${a.name}×${a.qty || 1}`).join('；') + (accs.length > 3 ? `；等${accs.length}项` : '');
  };
  const getBizMetrics = (q) => {
    const parts = getPartRows(q);
    // 出厂价合计 = Σ(配件出厂价 × 数量)
    const factoryTotal = parts.reduce((s, r) => s + r.costTotal, 0);
    // 原价 = 设备费 + 安装费 + 耗材费 + 图纸送审费报价（未打折；安装费列支为公司包时安装费不计入，送审费不受包型影响）
    const originalPrice = (q.vessels || []).reduce((s, v) => {
      const equip = (v.accessories || []).reduce((x, a) => x + (a.totalPrice || 0), 0);
      const install = q.installFeeScope === '公司包' ? 0 : (parseFloat(v.installFee) || 0);
      return s + equip + install + (parseFloat(v.materialFee) || 0) + (parseFloat(v.drawingFeeQuote) || 0);
    }, 0);
    const discount = q.discount || 10; // 折扣（如 9 = 9折）
    // 报价合计 = 原价 × 折扣
    const quoteTotal = Math.round(originalPrice * discount) / 10;
    const businessFee = q.businessFee || 0;
    // 实际销售额 = 报价合计 − 业务费
    const saleAmount = quoteTotal - businessFee;
    // 施工成本预估（独立字段；安装费列支为公司包时安装成本不计入）
    const installEst = (q.vessels || []).reduce((s, v) => s + (q.installFeeScope === '公司包' ? 0 : (parseFloat(v.installCostEstimate) || 0)), 0);
    const materialEst = (q.vessels || []).reduce((s, v) => s + (parseFloat(v.materialCostEstimate) || 0), 0);
    const drawingFee = (q.vessels || []).reduce((s, v) => s + (parseFloat(v.drawingFee) || 0), 0);
    // 图纸送审费报价合计（不受公司包影响，始终计入销售额）
    const drawingQuoteTotal = (q.vessels || []).reduce((s, v) => s + (parseFloat(v.drawingFeeQuote) || 0), 0);
    // 图纸送审费毛利 = 报价 − 成本
    const drawingGross = drawingQuoteTotal - drawingFee;
    const drawingGrossRate = drawingQuoteTotal > 0 ? Math.round((drawingGross / drawingQuoteTotal) * 10000) / 100 : 0;
    // 实施成本预估 = 安装成本预估 + 耗材成本预估 + 图纸送审费
    const implementEst = installEst + materialEst + drawingFee;
    // 赠送年费成本：设备报价默认含1年年费，选含N年（N>1）时，多送的 (N-1) 年年费按年费底价计入成本（定制产品按年费报价×70%口径，与销售报价页一致）
    const giftFee = (q.vessels || []).reduce((s, v) => {
      const years = Number(v.feeIncludedYears) || 1;
      if (years <= 1) return s;
      const floor = (v.quoteType || 'general') === 'custom'
        ? (parseFloat(v.annualFee) || 0) * 0.7
        : (Number((quotationTemplates.find(t => t.name === v.productName) || {}).annualFeeFloor) || 0);
      return s + (years - 1) * floor;
    }, 0);
    // 项目成本合计 = 设备出厂价合计 + 项目实施成本 + 赠送年费成本
    const costTotal = factoryTotal + implementEst + giftFee;
    // 销售毛利 = 实际销售额 − 出厂价合计 − 实施成本预估 − 赠送年费成本
    const gross = saleAmount - factoryTotal - implementEst - giftFee;
    const grossRate = saleAmount > 0 ? Math.round((gross / saleAmount) * 10000) / 100 : 0;
    // 设备组毛利剔除标准耗材：设备销售价、进货价、出厂价均只统计非耗材行（销售毛利/出厂价合计等其余口径不变）
    const equipParts = parts.filter(r => !r.isConsumable);
    // 设备报价合计（未折扣，不含耗材）→ 设备销售价（× 折扣）
    const equipQuoteTotal = equipParts.reduce((s, r) => s + r.total, 0);
    const equipSaleTotal = Math.round(equipQuoteTotal * discount) / 10;
    // 设备组进货价 / 出厂价（不含耗材）
    const equipPurchaseTotal = equipParts.reduce((s, r) => s + (r.purchasePrice != null ? r.purchasePrice : 0) * (r.qty || 0), 0);
    const equipFactoryTotal = equipParts.reduce((s, r) => s + r.costTotal, 0);
    // 进货毛利 = 设备销售价 − 进货价；出厂毛利 = 设备销售价 − 出厂价（均已剔除耗材）
    const purchaseGross = equipSaleTotal - equipPurchaseTotal;
    const purchaseGrossRate = equipSaleTotal > 0 ? Math.round((purchaseGross / equipSaleTotal) * 10000) / 100 : 0;
    const factoryGross = equipSaleTotal - equipFactoryTotal;
    const factoryGrossRate = equipSaleTotal > 0 ? Math.round((factoryGross / equipSaleTotal) * 10000) / 100 : 0;
    // 安装费报价合计 / 安装成本预估合计（公司包时不计入毛利，单独返回供审批展示）
    const installQuoteTotal = (q.vessels || []).reduce((s, v) => s + (parseFloat(v.installFee) || 0), 0);
    const installEstTotal = (q.vessels || []).reduce((s, v) => s + (parseFloat(v.installCostEstimate) || 0), 0);
    // 耗材费报价合计 / 耗材成本预估合计
    const materialQuoteTotal = (q.vessels || []).reduce((s, v) => s + (parseFloat(v.materialFee) || 0), 0);
    // 标准耗材（配件明细表中带耗材标记 isConsumable 的行）的销售价/出厂价
    const stdConsumSale = (q.vessels || []).reduce((s, v) => s + (v.accessories || []).filter(a => a.isConsumable).reduce((x, a) => x + (a.totalPrice || 0), 0), 0);
    const stdConsumFactory = (q.vessels || []).reduce((s, v) => s + (v.accessories || []).filter(a => a.isConsumable).reduce((x, a) => x + ((Number(a.factoryPrice) || 0) * (a.qty || 0)), 0), 0);
    // 安装毛利 = 安装费报价 − 安装成本；耗材毛利 = 标准耗材销售价 + 会签耗材费报价 − 标准耗材出厂价 − 会签耗材成本预估
    const installGross = installQuoteTotal - installEstTotal;
    const installGrossRate = installQuoteTotal > 0 ? Math.round((installGross / installQuoteTotal) * 10000) / 100 : 0;
    const materialGross = stdConsumSale + materialQuoteTotal - stdConsumFactory - materialEst;
    const materialBase = stdConsumSale + materialQuoteTotal;
    const materialGrossRate = materialBase > 0 ? Math.round((materialGross / materialBase) * 10000) / 100 : 0;
    return { originalPrice, discount, quoteTotal, businessFee, saleAmount, factoryTotal, implementEst, costTotal, gross, grossRate, purchaseTotal: equipPurchaseTotal, equipFactoryTotal, equipSaleTotal, purchaseGross, purchaseGrossRate, factoryGross, factoryGrossRate, installQuoteTotal, installEstTotal, materialQuoteTotal, materialEst, drawingFee, drawingQuoteTotal, drawingGross, drawingGrossRate, installGross, installGrossRate, materialGross, materialGrossRate, installFeeScope: q.installFeeScope };
  };

  const vesselColumns = [
    { title: '船舶', dataIndex: 'vesselName', width: 70 },
    { title: '设备清单', dataIndex: 'summary', width: 170, ellipsis: true, render: (_, v) => equipSummary(v) },
    { title: '产品名称', dataIndex: 'productName', width: 110, ellipsis: true },
    { title: '进货价', dataIndex: 'purchaseTotal', width: 75, align: 'right', render: v => fmtMoney(v) },
    { title: '出厂价', dataIndex: 'factoryTotal', width: 75, align: 'right', render: v => fmtMoney(v) },
    { title: '设备销售价', dataIndex: 'equipQuote', width: 90, align: 'right', render: v => fmtMoney(v) },
    { title: '安装费报价', dataIndex: 'installFee', width: 90, align: 'right', render: v => fmtMoney(v) },
    { title: '耗材费报价', dataIndex: 'materialFee', width: 90, align: 'right', render: v => fmtMoney(v) },
    { title: '总报价', dataIndex: 'total', width: 80, align: 'right', render: v => <b>{fmtMoney(v)}</b> },
    { title: '年费', dataIndex: 'annualFee', width: 65, align: 'right', render: v => fmtMoney(v) },
    {
      title: '操作', width: 80, align: 'center',
      render: (_, v) => (
        <Button type="link" size="small" onClick={() => {
          const keys = expandedVessels.includes(v.key) ? expandedVessels.filter(k => k !== v.key) : [...expandedVessels, v.key];
          setExpandedVessels(keys);
        }}>
          {expandedVessels.includes(v.key) ? '收起' : '展开'}
        </Button>
      ),
    },
  ];
  const partColumns = [
    { title: '配件名称', dataIndex: 'name', width: 130, ellipsis: true },
    { title: '型号规格', dataIndex: 'model', width: 150, ellipsis: true },
    { title: '数量', dataIndex: 'qty', width: 60, align: 'center' },
    { title: '进货价', dataIndex: 'purchasePrice', width: 90, align: 'right', render: v => v != null ? fmtMoney(v) : '-' },
    { title: '出厂价', dataIndex: 'factory', width: 90, align: 'right', render: v => fmtMoney(v) },
    { title: '销售指导价', dataIndex: 'guide', width: 100, align: 'right', render: v => fmtMoney(v) },
    { title: '销售报价', dataIndex: 'quote', width: 100, align: 'right', render: v => fmtMoney(v) },
    { title: '报价总额', dataIndex: 'total', width: 100, align: 'right', render: v => fmtMoney(v) },
    { title: '销售毛利', dataIndex: 'gross', width: 100, align: 'right', render: v => <span style={{ color: v >= 0 ? '#52c41a' : '#ff4d4f' }}>{fmtMoney(v)}</span> },
    { title: '毛利率', dataIndex: 'grossRate', width: 80, align: 'right', render: v => <span style={{ color: v >= 0 ? '#52c41a' : '#ff4d4f' }}>{v}%</span> },
  ];
  const renderVesselDetail = (v) => {
    // 年费信息（与销售报价页同口径）：通用产品底价=模板全年底价、定制产品底价=报价×70%/毛利=报价×30%；通航情况仅作说明
    const isCustomVessel = (v.quoteType || 'general') === 'custom';
    const fee = Number(v.annualFee) || 0;
    const feeFloor = isCustomVessel ? fee * 0.7 : (Number((quotationTemplates.find(t => t.name === v.productName) || {}).annualFeeFloor) || 0);
    const annualGuide = Number((quotationTemplates.find(t => t.name === v.productName) || {}).annualFeeGuide) || 0;
    const annualGross = isCustomVessel ? fee * 0.3 : fee - feeFloor;
    const annualRate = isCustomVessel ? (fee > 0 ? 30 : 0) : (fee > 0 ? Math.round((annualGross / fee) * 10000) / 100 : 0);
    const navKey = (v.navigationType || '全年通航') === '有冰封期' ? `通航${v.navigationMonths || 8}个月` : '全年通航';
    return (
    <div style={{ background: '#fafafa', padding: '12px 16px' }}>
      <Descriptions column={4} size="small" bordered items={[
        { key: 'name', label: '船名', children: v.vesselName || '-' },
        { key: 'type', label: '类型', children: v.vesselType || '-' },
        { key: 'route', label: '航区', children: v.route || '-' },
        { key: 'gross', label: '总吨', children: v.grossTonnage || '-' },
        { key: 'len', label: '船长', children: v.length ? `${v.length} 米` : '-' },
        { key: 'wid', label: '船宽', children: v.width ? `${v.width} 米` : '-' },
        { key: 'dep', label: '型深', children: v.depth ? `${v.depth} 米` : '-' },
        { key: 'seat', label: '客位数', children: v.passengerSeats || '-' },
        { key: 'loc', label: '安装地点', children: v.installLocation || '-' },
        { key: 'env', label: '安装环境', children: v.installEnv || '-' },
        { key: 'ccs', label: 'CCS标准', children: v.ccsStandard || '-' },
        { key: 'ins', label: '安装成本预估', children: v.installCostEstimate ? `${fmtMoney(v.installCostEstimate)} 元` : '-' },
        { key: 'mat', label: '耗材成本预估', children: v.materialCostEstimate ? `${fmtMoney(v.materialCostEstimate)} 元` : '-' },
        { key: 'drawq', label: '图纸费报价', children: v.drawingFeeQuote ? `${fmtMoney(v.drawingFeeQuote)} 元` : '-' },
        { key: 'draw', label: '图纸费成本', children: v.drawingFee ? `${fmtMoney(v.drawingFee)} 元` : '-' },
      ]} />
      <Table size="small" rowKey="key" pagination={false} dataSource={getPartRowsOf(v)} columns={partColumns} scroll={{ x: 1040 }} style={{ marginTop: 12 }} />
      {/* 年费信息：与销售报价页填写的年费信息一致（只读展示） */}
      <Table size="small" rowKey="key" pagination={false} tableLayout="fixed" dataSource={[{ key: 'annual' }]} style={{ marginTop: 12 }}
        columns={[
          { title: '通航情况', render: () => navKey },
          { title: '含年费', render: () => `含${Number(v.feeIncludedYears) || 1}年` },
          { title: '公司底价', align: 'right', render: () => `¥${feeFloor.toFixed(2)}` },
          { title: '指导价', align: 'right', render: () => isCustomVessel ? '-' : `¥${annualGuide.toFixed(2)}` },
          { title: '销售报价', align: 'right', render: () => v.annualFee || '-' },
          { title: '毛利', align: 'right', render: () => <span style={{ color: annualGross >= 0 ? '#52c41a' : '#ff4d4f' }}>¥{annualGross.toFixed(2)}</span> },
          { title: '毛利率', align: 'right', render: () => <span style={{ color: annualGross >= 0 ? '#52c41a' : '#ff4d4f' }}>{annualRate}%</span> },
          { title: '年费说明', render: () => v.annualFeeDesc || '-' },
        ]}
      />
    </div>
    );
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '审批类型', dataIndex: 'bizType', width: 120 },
    { title: '流程状态', dataIndex: 'status', width: 100, render: v => <Tag color={STATUS_COLORS[v] || 'default'}>{v}</Tag> },
    { title: '审批环节', dataIndex: 'approveLevel', width: 110, render: v => v ? <Tag color={v === '总经理审批' ? 'orange' : 'purple'}>{v}</Tag> : '-' },
    { title: '摘要', dataIndex: 'summary', width: 260, ellipsis: true },
    { title: '总经理审批时间', dataIndex: 'approveTime', width: 160, render: v => v || '-' },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '发起时间', dataIndex: 'submitTime', width: 160 },
    {
      title: '操作', width: 140, fixed: 'right',
      render: (_, r) => (
        <Space size={4}>
          {r.status === '待审批' && (
            <Button type="link" size="small" icon={<CheckCircleOutlined />} onClick={() => openApprove(r)}>审批</Button>
          )}
          {r.status !== '待审批' && (
            <Button type="link" size="small" icon={<SearchOutlined />} onClick={() => openView(r)}>查看</Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'pending', label: `待处理（${pending.length}）` },
          { key: 'handled', label: `已处理（${handled.length}）` },
        ]}
      />
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <span>审批类型</span>
        <Select
          placeholder="全部" value={typeFilter} onChange={setTypeFilter} style={{ width: 150 }} allowClear
          options={typeOptions.map(t => ({ value: t, label: t }))}
        />
        <span>流程状态</span>
        <Select
          placeholder="全部" value={statusFilter} onChange={setStatusFilter} style={{ width: 130 }} allowClear
          options={statusOptions.map(s => ({ value: s, label: s }))}
        />
        <span>申请人</span>
        <Select
          placeholder="全部" value={applicantFilter} onChange={setApplicantFilter} style={{ width: 130 }} allowClear
          options={applicantOptions.map(a => ({ value: a, label: a }))}
        />
        <Button type="primary" icon={<SearchOutlined />} onClick={() => { }}>查询</Button>
        <Button onClick={() => { setTypeFilter(''); setStatusFilter(''); setApplicantFilter(''); }}>重置</Button>
      </div>
      <Table
        rowKey="id"
        columns={columns}
        dataSource={filtered}
        pagination={{ pageSize: 10, showSizeChanger: false, showTotal: t => `共 ${t} 条` }}
        scroll={{ x: 1200 }}
        size="middle"
      />

      {/* 审批/查看弹窗 */}
      <Modal
        title={<span><AuditOutlined style={{ color: '#1677ff', marginRight: 8 }} />{readOnly ? '审批详情' : '审批处理'}</span>}
        open={approveOpen}
        onOk={handleApprove}
        onCancel={() => setApproveOpen(false)}
        okText="确认审批"
        cancelText="取消"
        width={(current?.bizType === '采购审批' || current?.bizType === '维修工单审批') ? 1100 : 1560}
        footer={readOnly ? <Button onClick={() => setApproveOpen(false)}>关闭</Button> : undefined}
      >
        {current && (
          <div style={{ display: 'flex', gap: 16, marginTop: 8, alignItems: 'stretch' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
            {current.bizType !== '采购审批' && (
              <>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 8 }}>审批信息</div>
                {current.bizType === '销售报价审批' ? (() => {
                  const q = quotationOf(current.bizId);
                  // 报价类型：按船舶的报价类型汇总（通用产品/定制产品，可混合）
                  const quoteTypes = [...new Set((q?.vessels || []).map(v => v.quoteType || 'general'))];
                  const quoteTypeNode = quoteTypes.length === 0 ? '-'
                    : quoteTypes.length > 1 ? (<><Tag color="blue">通用产品</Tag><Tag color="orange">定制产品</Tag></>)
                    : (quoteTypes[0] === 'custom' ? <Tag color="orange">定制产品</Tag> : <Tag color="blue">通用产品</Tag>);
                  return (
                    <Descriptions column={3} size="small" bordered
                      items={[
                        { key: 'project', label: '项目名称', children: q?.projectName || '-' },
                        { key: 'customer', label: '客户单位', children: q?.customerName || '-' },
                        { key: 'content', label: '销售内容', children: '整套销售' },
                        { key: 'method', label: '安装方式', children: q?.constructionMethod || '-' },
                        { key: 'scope', label: '安装费列支', children: q?.installFeeScope ? <Tag color={q.installFeeScope === '公司包' ? 'orange' : 'blue'}>{q.installFeeScope}</Tag> : '-' },
                        { key: 'type', label: '报价类型', children: quoteTypeNode },
                        { key: 'applicant', label: '申请人', children: current.applicant },
                      ]}
                    />
                  );
                })() : current.bizType === '维修工单审批' ? (
                  <Descriptions column={2} size="small" bordered
                    items={[
                      { key: 'no', label: '工单编号', children: maintenanceOrderOf(current.bizId)?.orderNo || '-' },
                      { key: 'vessel', label: '船舶', children: maintenanceOrderOf(current.bizId)?.vesselName || '-' },
                      { key: 'customer', label: '客户单位', children: maintenanceOrderOf(current.bizId)?.customerName || '-' },
                      { key: 'equip', label: '故障设备', children: maintenanceOrderOf(current.bizId)?.faultEquipment || '-' },
                      { key: 'install', label: '安装方式', children: maintenanceOrderOf(current.bizId)?.installMethod || '-' },
                      { key: 'plans', label: '维修方式', children: (maintenanceOrderOf(current.bizId)?.engPlans || []).join('、') || '-' },
                      { key: 'team', label: '施工队', children: maintenanceOrderOf(current.bizId)?.repairTeam || '-' },
                      { key: 'warranty', label: '维保情况', children: maintenanceOrderOf(current.bizId)?.quoteRequired ? <Tag color="orange">维保期外（需报价）</Tag> : <Tag color="green">维保期内</Tag> },
                      { key: 'quote', label: '维修报价', children: maintenanceOrderOf(current.bizId)?.quoteAmount ? `${maintenanceOrderOf(current.bizId).quoteAmount} 元` : '-' },
                      { key: 'estimate', label: '维修费用预估', children: maintenanceOrderOf(current.bizId)?.repairCostEstimate ? `${maintenanceOrderOf(current.bizId).repairCostEstimate} 元` : '-' },
                      { key: 'applicant', label: '申请人', children: current.applicant },
                    ]}
                  />
                ) : (
                  <Descriptions column={2} size="small" bordered
                    items={[
                      { key: 'type', label: '审批类型', children: current.bizType },
                      { key: 'status', label: '流程状态', children: <Tag color={STATUS_COLORS[current.status] || 'default'}>{current.status}</Tag> },
                      { key: 'applicant', label: '申请人', children: current.applicant },
                      { key: 'submit', label: '发起时间', children: current.submitTime },
                    ]}
                  />
                )}
              </>
            )}
            {quotationOf(current.bizId) && (() => {
              const q = quotationOf(current.bizId);
              const m = getBizMetrics(q);
              const vesselRows = getVesselRows(q);
              return (
                <>
                  <div style={{ fontSize: 14, fontWeight: 600, margin: '16px 0 8px' }}>报价信息</div>
                  {/* 财务指标：三列竖向卡片（销售总额 / 设备费用 / 实施费用） */}
                  <div style={{ display: 'flex', gap: 10, marginBottom: 6, alignItems: 'stretch' }}>
                    {metricGroupV('销售总额', '原价 × 折扣 − 业务费', '#1677ff', (
                      <>
                        {metricRow('原价 / 折扣 / 折后价', (
                          <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6 }}>
                            <span style={{ fontSize: 13, fontWeight: 600, color: '#999', textDecoration: 'line-through', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fmtMoney(m.originalPrice)}</span>
                            <Tag color="orange" style={{ fontSize: 11, fontWeight: 600, margin: 0 }}>{m.discount}折</Tag>
                            <span style={{ color: '#1677ff', whiteSpace: 'nowrap' }}>{fmtMoney(m.quoteTotal)} 元</span>
                          </span>
                        ), '#1677ff', '折后价 = 原价 × 折扣；公司包时原价不含安装费')}
                        {metricRow('业务费', `${fmtMoney(m.businessFee)} 元`)}
                        {metricRow('实际销售额', `${fmtMoney(m.saleAmount)} 元`, '#1677ff', '实际销售额 = 折后价 − 业务费')}
                        {metricRow('销售毛利', `${fmtMoney(m.gross)} 元`, m.gross >= 0 ? '#389e0d' : '#cf1322', '销售毛利 = 实际销售额 − 出厂价合计 − 实施成本预估 − 赠送年费成本', true)}
                        {metricRow('销售毛利率', `${m.grossRate}% ${m.grossRate >= 0 ? '↗' : '↘'}`, m.grossRate >= 0 ? '#389e0d' : '#cf1322', '销售毛利率 = 销售毛利 ÷ 实际销售额 × 100%', true)}
                      </>
                    ), null, '0 0 380px')}
                    {metricGroupV('设备费用', '设备销售价 − 进货价 / 出厂价（均已剔除耗材）', '#52c41a', (
                      <>
                        {metricRow('设备销售价', `${fmtMoney(m.equipSaleTotal)} 元`, '#1677ff', '设备销售价 = 设备报价合计（不含耗材）× 折扣')}
                        {metricRow('进货价', `${fmtMoney(m.purchaseTotal)} 元`, undefined, '进货价 = Σ(最新入库单价 × 数量)，不含耗材，无入库记录按 0 计')}
                        {metricRow('出厂价', `${fmtMoney(m.equipFactoryTotal)} 元`, undefined, '出厂价 = Σ(配件出厂价 × 数量)，不含耗材')}
                        {metricRow('进货毛利', <span>{fmtMoney(m.purchaseGross)} 元<span style={{ marginLeft: 5, fontSize: 12, fontWeight: 600, color: '#fff', background: m.purchaseGrossRate >= 0 ? '#52c41a' : '#ff4d4f', borderRadius: 4, padding: '0 5px', fontVariantNumeric: 'tabular-nums' }}>{m.purchaseGrossRate}%</span></span>, m.purchaseGross >= 0 ? '#389e0d' : '#cf1322', '进货毛利 = 设备销售价 − 进货价（均已剔除耗材）')}
                        {metricRow('出厂毛利', <span>{fmtMoney(m.factoryGross)} 元<span style={{ marginLeft: 5, fontSize: 12, fontWeight: 600, color: '#fff', background: m.factoryGrossRate >= 0 ? '#52c41a' : '#ff4d4f', borderRadius: 4, padding: '0 5px', fontVariantNumeric: 'tabular-nums' }}>{m.factoryGrossRate}%</span></span>, m.factoryGross >= 0 ? '#389e0d' : '#cf1322', '出厂毛利 = 设备销售价 − 出厂价（均已剔除耗材）')}
                      </>
                    ), null, '0 0 300px')}
                    {metricGroupV('实施费用', '实施成本预估 = 安装成本 + 耗材成本 + 图纸费；公司包时安装成本不计入项目毛利', '#722ed1', (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                        {metricRow('安装费报价', `${fmtMoney(m.installQuoteTotal)} 元`)}
                        {metricRow('耗材费报价', `${fmtMoney(m.materialQuoteTotal)} 元`)}
                        {metricRow('图纸费报价', `${fmtMoney(m.drawingQuoteTotal)} 元`)}
                        {metricRow('安装成本', `${fmtMoney(m.installEstTotal)} 元`)}
                        {metricRow('耗材成本', `${fmtMoney(m.materialEst)} 元`)}
                        {metricRow('图纸费成本', `${fmtMoney(m.drawingFee)} 元`)}
                        {metricRow('安装毛利', `${fmtMoney(m.installGross)} 元`, m.installGross >= 0 ? '#389e0d' : '#cf1322', '安装毛利 = 安装费报价 − 安装成本')}
                        {metricRow('耗材毛利', `${fmtMoney(m.materialGross)} 元`, m.materialGross >= 0 ? '#389e0d' : '#cf1322', '耗材毛利 = 标准耗材销售价 + 会签耗材费报价 − 标准耗材出厂价 − 会签耗材成本预估')}
                        {metricRow('图纸费毛利', `${fmtMoney(m.drawingGross)} 元`, m.drawingGross >= 0 ? '#389e0d' : '#cf1322', '图纸费毛利 = 图纸费报价 − 图纸费成本')}
                        {metricRow('安装毛利率', `${m.installGrossRate}%`, m.installGrossRate >= 0 ? '#389e0d' : '#cf1322', '安装毛利率 = 安装毛利 ÷ 安装费报价 × 100%')}
                        {metricRow('耗材毛利率', `${m.materialGrossRate}%`, m.materialGrossRate >= 0 ? '#389e0d' : '#cf1322', '耗材毛利率 = 耗材毛利 ÷（标准耗材销售价 + 会签耗材费报价）× 100%')}
                        {metricRow('图纸费毛利率', `${m.drawingGrossRate}%`, m.drawingGrossRate >= 0 ? '#389e0d' : '#cf1322', '图纸费毛利率 = 图纸费毛利 ÷ 图纸费报价 × 100%')}
                      </div>
                    ), q.installFeeScope ? (
                      <Tooltip title={<span>公司包：实施安装的盈亏由公司承担，不计入项目毛利和销售提成。<br />本项目包：实施安装的盈亏由本项目承担，计入项目毛利和销售提成。</span>}>
                        <Tag color={q.installFeeScope === '公司包' ? 'orange' : 'blue'} style={{ fontSize: 12, fontWeight: 600, padding: '0 8px', margin: 0 }}>{q.installFeeScope}</Tag>
                      </Tooltip>
                    ) : null)}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>船舶清单</div>
                  <Table
                    size="small" rowKey="key" pagination={false} dataSource={vesselRows} columns={vesselColumns} scroll={{ x: 985 }} style={{ marginBottom: 16 }}
                    expandable={{
                      showExpandColumn: false,
                      expandedRowRender: (v) => renderVesselDetail(v),
                      expandedRowKeys: expandedVessels,
                      onExpandedRowsChange: (keys) => setExpandedVessels(keys),
                    }}
                  />
                </>
              );
            })()}
            {current.bizType === '销售实施审批' && implementationOf(current.bizId) && (() => {
              const impl = implementationOf(current.bizId);
              const implVessels = impl.vessels || [];
              const quote = quotations.find(q => q.id === impl.quotationId);
              const discount = quote?.discount || 10;
              const matched = quote ? (quote.vessels || []).filter(qv => qv.vesselName && implVessels.some(v => v.vesselName === qv.vesselName)) : [];
              // 公司包：安装费报价与安装成本不计入销售额/成本（与报价审批同口径）
              const isCompanyScope = quote?.installFeeScope === '公司包';
              const vesselCalc = (qv) => {
                const equip = (qv.accessories || []).reduce((s, a) => s + (a.totalPrice || 0), 0);
                const installFee = isCompanyScope ? 0 : (parseFloat(qv.installFee) || 0);
                const installCost = isCompanyScope ? 0 : (parseFloat(qv.installCostEstimate) || 0);
                const vesselSale = Math.round((equip + installFee + (parseFloat(qv.materialFee) || 0) + (parseFloat(qv.drawingFeeQuote) || 0)) * discount) / 10;
                const factoryTotal = (qv.accessories || []).reduce((s, a) => s + ((a.factoryPrice || 0) * (a.qty || 0)), 0);
                const implementEst = installCost + (parseFloat(qv.materialCostEstimate) || 0) + (parseFloat(qv.drawingFee) || 0);
                // 赠送年费成本（与销售报价审批同口径）：选含N年时多送的 (N-1) 年按年费底价计成本，定制产品按年费报价×70%
                const years = Number(qv.feeIncludedYears) || 1;
                const giftFee = years <= 1 ? 0 : (years - 1) * ((qv.quoteType || 'general') === 'custom'
                  ? (parseFloat(qv.annualFee) || 0) * 0.7
                  : (Number((quotationTemplates.find(t => t.name === qv.productName) || {}).annualFeeFloor) || 0));
                return { vesselSale, factoryTotal, implementEst, giftFee, gross: vesselSale - factoryTotal - implementEst - giftFee };
              };
              const totals = matched.reduce((s, qv) => {
                const c = vesselCalc(qv);
                return { sale: s.sale + c.vesselSale, factory: s.factory + c.factoryTotal, est: s.est + c.implementEst, gift: s.gift + c.giftFee, gross: s.gross + c.gross };
              }, { sale: 0, factory: 0, est: 0, gift: 0, gross: 0 });
              const commission = Math.round(totals.gross * 0.25 * 100) / 100;
              return (
                <>
                  <div style={{ fontSize: 14, fontWeight: 600, margin: '16px 0 8px' }}>实施申请信息</div>
                  <Descriptions column={2} size="small" bordered items={[
                    { key: 'p', label: '项目名称', children: impl.projectName || '-' },
                    { key: 'c', label: '客户公司', children: impl.companyName || '-' },
                    { key: 'sc', label: '销售公司', children: impl.salesCompany || '-' },
                    { key: 'a', label: '发起人（提成归属）', children: impl.applicant || '-' },
                    { key: 'amt', label: '销售金额', children: impl.salesAmount ? `${fmtMoney(impl.salesAmount)} 元` : '-' },
                    { key: 'prod', label: '所属产品', children: impl.product || '-' },
                    { key: 'v', label: '船舶数量', children: `${implVessels.length} 条` },
                    { key: 'qt', label: '关联报价单', children: quote ? (quote.quotationNo || quote.id) : '未关联' },
                    { key: 'scope', label: '安装费列支', children: quote ? (quote.installFeeScope ? <Tag color={quote.installFeeScope === '公司包' ? 'orange' : 'blue'}>{quote.installFeeScope}</Tag> : '-') : '-' },
                  ]} />
                  {quote ? (
                    <>
                      <div style={{ fontSize: 14, fontWeight: 600, margin: '16px 0 8px' }}>财务指标（按实施船舶预估）</div>
                      {quote?.installFeeScope === '公司包' && (
                        <div style={{ marginBottom: 12, padding: '8px 12px', background: '#fff7e6', borderRadius: 6, border: '1px solid #ffd591', fontSize: 13, color: '#ad6800' }}>
                          本项目为<b>公司包</b>：安装费报价与安装成本预估已不计入项目毛利，盈亏由公司承担。
                        </div>
                      )}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 16 }}>
                        {metricCard('实际销售额（所选船）', `${fmtMoney(totals.sale)} 元`, '#1677ff')}
                        {metricCard('出厂价合计', `${fmtMoney(totals.factory)} 元`)}
                        {metricCard('实施成本预估', `${fmtMoney(totals.est)} 元`, undefined, '实施成本预估 = 安装成本预估 + 耗材成本预估 + 图纸费')}
                        {metricCard('赠送年费成本', `${fmtMoney(totals.gift)} 元`, undefined, '设备报价含年费超1年时，多送年数 × 年费底价')}
                        {metricCard('销售毛利合计', `${fmtMoney(totals.gross)} 元`, totals.gross >= 0 ? '#52c41a' : '#ff4d4f', '销售毛利 = 实际销售额 − 出厂价合计 − 实施成本预估 − 赠送年费成本')}
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10, marginBottom: 16 }}>
                        {metricCard('预估提成（毛利 × 25%）', `${fmtMoney(commission)} 元`, '#fa8c16', '提成 = 销售毛利 × 25%，设备邮寄完成后按实际成本结算校准')}
                        {metricCard('船舶匹配情况', `${matched.length} / ${implVessels.length} 条船有报价数据`, matched.length === implVessels.length ? '#52c41a' : '#ff4d4f')}
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>实施船舶明细</div>
                      <Table size="small" rowKey="id" pagination={false} dataSource={implVessels} columns={[
                        { title: '船舶名称', dataIndex: 'vesselName', width: 110 },
                        { title: '产品类型', dataIndex: 'productType', width: 170, ellipsis: true },
                        { title: '设备配置', dataIndex: 'equipmentConfig', ellipsis: true },
                        { title: '匹配报价', width: 90, align: 'center', render: (_, v) => matched.some(qv => qv.vesselName === v.vesselName) ? <Tag color="success">已匹配</Tag> : <Tag color="error">未匹配</Tag> },
                        { title: '预估毛利', width: 110, align: 'right', render: (_, v) => {
                            const qv = (quote.vessels || []).find(x => x.vesselName === v.vesselName);
                            if (!qv) return '-';
                            const c = vesselCalc(qv);
                            return <span style={{ color: c.gross >= 0 ? '#52c41a' : '#ff4d4f' }}>{fmtMoney(c.gross)} 元</span>;
                          } },
                      ]} />
                    </>
                  ) : (
                    <div style={{ margin: '16px 0', padding: 12, background: '#fffbe6', borderRadius: 6, color: '#ad6800', fontSize: 13 }}>该实施单未关联报价单，无法计算毛利与提成（手工添加的船舶需补充报价数据）</div>
                  )}
                </>
              );
            })()}
            {current.bizType === '采购审批' && purchaseDemandOf(current.bizId) && (() => {
              const demand = purchaseDemandOf(current.bizId);
              const isGM = (current.approveLevel || '总经理审批') === '总经理审批';
              return (
                <>
                  <div style={{ fontSize: 14, fontWeight: 600, margin: '16px 0 8px' }}>采购需求信息</div>
                  <Descriptions column={2} size="small" bordered items={[
                    { key: 'no', label: '询价单号', children: demand.demandNo },
                    { key: 'req', label: '关联申请单号', children: demand.requestId || '-' },
                    { key: 'title', label: '需求申请标题', children: demand.requestTitle || '-' },
                    { key: 'date', label: '需求到货日期', children: demand.arrivalDate || '-' },
                    { key: 'applicant', label: '发起人', children: demand.requester || '-' },
                    { key: 'level', label: '当前审批环节', children: isGM ? <Tag color="orange">总经理审批</Tag> : <Tag color="purple">总经办审批</Tag> },
                  ]} />
                  <div style={{ fontSize: 14, fontWeight: 600, margin: '16px 0 8px' }}>
                    {isGM ? '物料报价明细 - 请勾选成交供应商' : '物料报价明细 - 总经理已选定成交供应商'}
                  </div>
                  {(demand.materials || []).map(mat => {
                    const selectedSupId = finalSuppliers[mat.materialId];
                    const selectedSupName = selectedSupId ? (mat.quotes?.find(q => q.supplierId === selectedSupId)?.supplierName || suppliers.find(s => s.id === selectedSupId)?.name || '') : '';
                    return (
                      <div key={mat.id} style={{ marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <div>
                            <Tag color="blue">{mat.materialName}</Tag>
                            <span style={{ color: '#666', fontSize: 12 }}>需求数量: {mat.demandQty}</span>
                            <span style={{ color: '#666', fontSize: 12, marginLeft: 8 }}>当前库存: {stockMap[mat.materialCode] ?? 0}</span>
                            {mat.model && <span style={{ color: '#666', fontSize: 12, marginLeft: 8 }}>规格: {mat.model}</span>}
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8, padding: '8px 12px', background: selectedSupName ? '#f6ffed' : '#fffbe6', borderRadius: 6, border: `1px solid ${selectedSupName ? '#b7eb8f' : '#ffe58f'}` }}>
                          {selectedSupName ? <Tag color="green">已选定：{selectedSupName}</Tag> : <span style={{ color: '#faad14' }}>未选定供应商</span>}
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
                                disabled={!isGM || !r.supplierId}
                                onChange={() => setFinalSuppliers({ ...finalSuppliers, [mat.materialId]: r.supplierId })}
                              />
                            )},
                            { title: '供应商', dataIndex: 'supplierName' },
                            { title: '报价', dataIndex: 'unitPrice', render: v => `¥${v}` },
                            { title: '到货周期', dataIndex: 'deliveryDays', render: v => v ? `${v}天` : '-' },
                            { title: '备注', dataIndex: 'remark' },
                          ]}
                        />
                      </div>
                    );
                  })}
                  {!isGM && (
                    <div style={{ marginBottom: 12, padding: '8px 12px', background: '#f6ffed', borderRadius: 6, border: '1px solid #b7eb8f', fontSize: 13 }}>
                      审批通过后将按供应商自动拆单生成采购订单，需求单与采购订单直接进入「采购中」。
                    </div>
                  )}
                </>
              );
            })()}
            {!readOnly && (
              <>
                <div style={{ marginBottom: 12 }}>
                  <span style={{ marginRight: 8 }}>审批结果</span>
                  <Radio.Group value={approveResult} onChange={e => {
                    const v = e.target.value;
                    setApproveResult(v);
                    // 选择「通过」且意见为空时，自动填充「同意」
                    if (v === 'pass' && !approveRemark.trim()) setApproveRemark('同意');
                  }}>
                    <Radio value="pass" style={{ color: '#52c41a' }}>通过</Radio>
                    <Radio value="reject" style={{ color: '#ff4d4f' }}>驳回</Radio>
                  </Radio.Group>
                </div>
                <div>
                  <span style={{ marginRight: 8 }}>审批意见</span>
                  <Input.TextArea
                    rows={3}
                    placeholder={approveResult === 'pass' ? '请输入审批意见（如：同意，按方案执行）' : '请输入驳回原因'}
                    value={approveRemark}
                    onChange={e => setApproveRemark(e.target.value)}
                    style={{ marginTop: 8 }}
                  />
                </div>
              </>
            )}
            </div>
            {current.bizType !== '采购审批' && (
              <CounterSignPanel flow={(current.countersignFlow && current.countersignFlow.length) ? current.countersignFlow : defaultCountersign(current)} />
            )}
          </div>
        )}
      </Modal>
    </Card>
  );
}
