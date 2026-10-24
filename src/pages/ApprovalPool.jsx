import { useState } from 'react';
import { Table, Card, Input, Button, Select, Tag, Modal, Space, message, Tabs, Descriptions, Radio, InputNumber, Tooltip, Drawer } from 'antd';
import { SearchOutlined, AuditOutlined, CheckCircleOutlined, CloseCircleOutlined, QuestionCircleOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import { calcStockMap } from '../utils/stockUtils';
import { buildContractText9, buildAttachment1Html, approvalLevels, CONTRACT_APPROVERS } from '../utils/contractUtils';

const STATUS_COLORS = { '待审批': 'processing', '已通过': 'success', '已驳回': 'error' };
const BIZ_TYPES = ['销售报价审批', '销售实施审批', '销售合同审批', '采购审批', '维修工单审批'];

// ===== 会签流程状态样式 =====
const CS_STATUS = {
  '发起': { color: '#52c41a', bg: '#f6ffed' },
  '完成': { color: '#1677ff', bg: '#e6f4ff' },
  '进行中': { color: '#fa8c16', bg: '#fff7e6' },
  '驳回': { color: '#ff4d4f', bg: '#fff2f0' },
  '待处理': { color: '#999', bg: '#fafafa' },
};

// 付款条款摘要（审批人快速核对账期与比例）
const paySummaryText = (c) => (c?.payments || []).map(p => `${p.condition} ${p.days} 天内付 ${p.ratio}%`).join('；') || '-';

// 合同关键信息 Descriptions（销售合同审批 / 报价+合同联合审批 两处共用）
const ContractDesc = ({ c, current }) => (
  <Descriptions column={3} size="small" bordered
    items={[
      { key: 'name', label: '合同名称', children: c?.name || '-' },
      { key: 'no', label: '合同编号', children: c?.contractNo || '-' },
      { key: 'format', label: '合同格式', children: c?.format ? <Tag color={c.format === '客户提供' ? 'orange' : 'blue'}>{c.format}</Tag> : '-' },
      { key: 'partyA', label: '甲方', children: c?.customerName || '-' },
      { key: 'partyB', label: '乙方', children: c?.salesCompany || '-' },
      { key: 'amount', label: '合同金额', children: c?.totalAmount != null ? `${Number(c.totalAmount).toLocaleString('zh-CN')} 元` : '-' },
      { key: 'pay', label: '付款条款', span: 3, children: paySummaryText(c) },
      { key: 'level', label: '当前环节', children: current?.approveLevel ? <Tag color="purple">{current.approveLevel}</Tag> : '-' },
      { key: 'applicant', label: '申请人', children: current?.applicant },
      { key: 'submit', label: '发起时间', children: current?.submitTime },
    ]}
  />
);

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
  const [contractDoc, setContractDoc] = useState(null); // 合同全文抽屉
  const [expandedVessels, setExpandedVessels] = useState([]);
  // 采购审批：总经理勾选的成交供应商（materialId → supplierId）
  const [finalSuppliers, setFinalSuppliers] = useState({});
  // 报价单详情（只读溯源弹窗）
  const [quoteDetail, setQuoteDetail] = useState(null); // { kind: 'quote'|'apply', data }

  // 关联的销售报价数据
  const quotations = getData('salesQuotations') || [];
  // 报价模板（供赠送年费成本取年费底价）
  const quotationTemplates = getData('quotationTemplates') || [];
  const quotationOf = (bizId) => quotations.find(q => q.id === bizId);

  // 关联的销售实施数据
  const implementations = getData('salesImplementations') || [];
  const implementationOf = (bizId) => implementations.find(i => i.id === bizId);

  // 关联的组件/服务销售申请单（实施单可来源于 salesApplies）
  const APPLY_SRC_MAP = { '值班室监控系统': '值班室监控', '代值班服务': '代值班服务', '配件销售': '配件销售' };
  const applies = getData('salesApplies') || [];
  const applyOf = (id) => applies.find(a => a.id === id);

  // 关联的采购需求（采购审批）
  const purchaseDemands = getData('purchaseDemands') || [];
  const purchaseDemandOf = (bizId) => purchaseDemands.find(d => d.demandNo === bizId);

  // 关联的维修工单（维修工单审批）
  const maintenanceOrders = getData('maintenanceOrders') || [];
  const maintenanceOrderOf = (bizId) => maintenanceOrders.find(t => t.id === bizId);
  // 关联的合同（藏在报价单 contracts 数组内；bizId=合同id）
  const contractOf = (bizId) => {
    for (const q of quotations) {
      const c = (q.contracts || []).find(x => x.id === bizId);
      if (c) return { contract: c, quotation: q };
    }
    return null;
  };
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
      // 驳回 → 工单退回上一环节（维保期外→待维修报价；维保期内按安装方式：航易安装→施工成本评估，客户自装→客服主管审批中）
      const target = order.quoteRequired ? '待维修报价' : (order.installMethod === '客户自装' ? '客服主管审批中' : '施工成本评估');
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
      // 总经办审批通过 → 工单进入工程部派单（选施工队后进入施工中）
      setData('maintenanceOrders', orders.map(t => t.id === order.id ? {
        ...t, status: '工程部派单', updateTime: now,
        approveRecords: [...(t.approveRecords || []), { level, approver: approverName, result: '通过', time: now, remark }],
      } : t));
      poolPatch = {
        status: '已通过', approver: approverName, approveTime: now, approveRemark: remark,
        countersignFlow: setFlowNode('总经办审批', { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` }),
      };
      msgParts.push('审批通过，工单进入工程部派单');
      // 审批通过后，按客服所选维修物料自动生成一条物料出库申请单，推送至「出入库办理」（ioProcessQueue）
      const matCodes = order.materialRefs || [];
      if (matCodes.length > 0) {
        const mInfos = getData('materialInfos') || [];
        // materialRefs 兼容两种结构：旧版字符串编码数组 / 新版 { code, qty } 对象数组
        const items = matCodes.map(r => {
          const code = typeof r === 'string' ? r : r.code;
          const qty = typeof r === 'string' ? 1 : (r.qty || 1);
          const m = mInfos.find(x => x.code === code) || {};
          return { materialCode: code, materialName: m.name || code, model: m.model || '', qty, requestQty: qty, outboundQty: 0 };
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

  // ===== 销售合同审批（客户提供三级：法务→总经理→总经办；航易起草两级：总经理→总经办） =====
  const handleContractApprove = (now, remark) => {
    const found = contractOf(current.bizId);
    if (!found) { message.error('未找到关联的合同'); return; }
    const { contract, quotation } = found;
    const levels = approvalLevels(contract.format);
    const level = current.approveLevel || levels[0];
    const approverName = CONTRACT_APPROVERS[level] || '审批人';
    const flow = [...(current.countersignFlow || [])];
    const setFlowNode = (name, patch) => flow.map(s => s.name === name ? { ...s, ...patch } : s);
    const idx = levels.indexOf(level);
    const isLast = idx === levels.length - 1;
    const msgParts = [];
    let poolPatch = {};
    let contractPatch = {};

    if (approveResult === 'reject') {
      const rejFlow = setFlowNode(level, { status: '驳回', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` });
      contractPatch = { status: '已驳回', approveLevel: level, approver: approverName, approveTime: now, approvalRemark: remark, countersignFlow: rejFlow };
      poolPatch = { status: '已驳回', approver: approverName, approveTime: now, approveRemark: remark, countersignFlow: rejFlow };
      msgParts.push('合同已驳回，退回销售修改');
    } else if (!isLast) {
      const nextLevel = levels[idx + 1];
      const nextFlow = setFlowNode(level, { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` })
        .map(s => s.name === nextLevel ? { ...s, status: '进行中', time: now, user: `审批人：${CONTRACT_APPROVERS[nextLevel] || ''}` } : s);
      contractPatch = { status: '审批中', approveLevel: nextLevel, approver: approverName, approveTime: now, approvalRemark: remark, countersignFlow: nextFlow };
      poolPatch = { approveLevel: nextLevel, approver: approverName, approveTime: now, approveRemark: remark, countersignFlow: nextFlow };
      msgParts.push(`已进入${nextLevel}（${CONTRACT_APPROVERS[nextLevel] || ''}）环节`);
    } else {
      const doneFlow = setFlowNode(level, { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` });
      contractPatch = { status: '已通过', approveLevel: level, approver: approverName, approveTime: now, approvalRemark: remark, countersignFlow: doneFlow };
      poolPatch = { status: '已通过', approver: approverName, approveTime: now, approveRemark: remark, countersignFlow: doneFlow };
      msgParts.push('合同审批通过，可导出打印盖章');
    }
    // 回写合同到所属报价单
    const qs = getData('salesQuotations') || [];
    setData('salesQuotations', qs.map(q => q.id === quotation.id ? { ...q, contracts: (q.contracts || []).map(c => c.id === contract.id ? { ...c, ...contractPatch } : c) } : q));
    save(list.map(r => r.id === current.id ? { ...r, ...poolPatch } : r));
    message.success(`审批${approveResult === 'pass' ? '通过' : '驳回'}：${msgParts.join('，')}`);
    setApproveOpen(false);
  };

  // ===== 报价+合同联合审批（随报价一并提交，单条记录多级会签，一次动作双回写） =====
  const handleJointApprove = (now, remark) => {
    const found = contractOf(current.contractId);
    const q = quotationOf(current.bizId);
    if (!found || !q) { message.error('未找到联合审批的报价或合同'); return; }
    const { contract } = found;
    const levels = approvalLevels(contract.format);
    const level = current.approveLevel || levels[0];
    const approverName = CONTRACT_APPROVERS[level] || '审批人';
    const flow = [...(current.countersignFlow || [])];
    const setFlowNode = (name, patch) => flow.map(s => s.name === name ? { ...s, ...patch } : s);
    const idx = levels.indexOf(level);
    const isLast = idx === levels.length - 1;
    const msgParts = [];
    let poolPatch = {}, quotePatch = {}, contractPatch = {};

    if (approveResult === 'reject') {
      const rejFlow = setFlowNode(level, { status: '驳回', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` });
      quotePatch = { status: '已驳回', updateTime: now };
      contractPatch = { status: '草稿', approveLevel: '', countersignFlow: [], approvalRemark: `因报价被驳回，请确认后重新提交（${remark}）` };
      poolPatch = { status: '已驳回', approver: approverName, approveTime: now, approveRemark: remark, countersignFlow: rejFlow };
      msgParts.push('报价已驳回，合同退回草稿');
    } else if (!isLast) {
      const nextLevel = levels[idx + 1];
      const nextFlow = setFlowNode(level, { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` })
        .map(s => s.name === nextLevel ? { ...s, status: '进行中', time: now, user: `审批人：${CONTRACT_APPROVERS[nextLevel] || ''}` } : s);
      contractPatch = { status: '审批中', approveLevel: nextLevel, approver: approverName, approveTime: now, approvalRemark: remark, countersignFlow: nextFlow };
      quotePatch = { status: nextLevel === '总经办审批' ? '待总经办审批' : '待总经理审批', updateTime: now };
      poolPatch = { approveLevel: nextLevel, approver: approverName, approveTime: now, approveRemark: remark, countersignFlow: nextFlow };
      msgParts.push(`已进入${nextLevel}（${CONTRACT_APPROVERS[nextLevel] || ''}）环节`);
    } else {
      const doneFlow = setFlowNode(level, { status: '完成', time: now, user: `审批人：${approverName}`, comment: `意见：${remark}` });
      quotePatch = { status: '已通过', updateTime: now };
      contractPatch = { status: '已通过', approveLevel: '', approver: approverName, approveTime: now, approvalRemark: remark, countersignFlow: doneFlow };
      poolPatch = { status: '已通过', approver: approverName, approveTime: now, approveRemark: remark, countersignFlow: doneFlow };
      msgParts.push('报价与合同均已通过，合同可导出打印盖章');
    }
    const qs = getData('salesQuotations') || [];
    setData('salesQuotations', qs.map(x => x.id === q.id ? { ...x, ...quotePatch, contracts: (x.contracts || []).map(c => c.id === contract.id ? { ...c, ...contractPatch } : c) } : x));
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
    if (current.bizType === '销售合同审批') {
      handleContractApprove(now, remark);
      return;
    }
    if (current.bizType === '销售报价审批' && current.jointContract) {
      handleJointApprove(now, remark);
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
        const upd = { ...quoteList[qIdx], status: result, updateTime: now };
        // 报价驳回级联：在途（审批中）合同退回草稿，并清除其审批池待办
        if (result === '已驳回' && (upd.contracts || []).some(c => c.status === '审批中')) {
          upd.contracts = upd.contracts.map(c => c.status === '审批中' ? { ...c, status: '草稿', approveLevel: '', countersignFlow: [], approvalRemark: '因报价单被驳回，请确认后重新提交' } : c);
          const poolNow = (getData('approvalPool') || []).filter(a => !(a.bizType === '销售合同审批' && a.quotationId === current.bizId && a.status === '待审批'));
          setData('approvalPool', poolNow);
          setList(poolNow);
          msgParts.push('关联合同已退回草稿');
        }
        const newQuote = [...quoteList];
        newQuote[qIdx] = upd;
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
        // 3. 按船生成产品续费记录（年费数据，一船一条；可按实施单+船名去重，不覆盖已续费的记录）
        const renewals = getData('productRenewals') || [];
        const existRenewKeys = new Set(renewals.filter(r => r.implId).map(r => `${r.implId}|${r.vessel}`));
        const newRenewals = [];
        for (const v of (impl.vessels || [])) {
          if (!v.vesselName) continue;
          const fee = parseFloat(v.annualFee);
          if (!(fee > 0)) continue; // 无年费的船不生成续费记录
          if (existRenewKeys.has(`${impl.id}|${v.vesselName}`)) continue;
          newRenewals.push({
            id: genId('PR'),
            implId: impl.id, source: 'implementation',
            customer: impl.companyName || '', vessel: v.vesselName,
            project: impl.projectName || '', product: v.productType || '',
            sales: impl.applicant || current.applicant || '',
            collector: impl.applicant || current.applicant || '',
            startDate: v.annualFeeStart || '', endDate: v.annualFeeEnd || '',
            status: '在用船舶', fee, feeDesc: v.annualFeeDesc || '', deviceStatus: '在用',
            createTime: now,
          });
        }
        if (newRenewals.length) {
          setData('productRenewals', [...newRenewals, ...renewals]);
          msgParts.push(`已生成 ${newRenewals.length} 条产品续费记录`);
        }
        // 4. 代值班服务：按委托船生成代值班服务记录（金额=servicePrice，单独成表，不进产品续费）
        const dutyList = getData('dutyServiceRecords') || [];
        const existDutyKeys = new Set(dutyList.filter(r => r.implId).map(r => `${r.implId}|${r.vessel}`));
        const newDuty = [];
        for (const v of (impl.vessels || [])) {
          if (!v.vesselName) continue;
          const price = parseFloat(v.servicePrice);
          if (!(price > 0)) continue; // 无服务价的船不生成
          if (existDutyKeys.has(`${impl.id}|${v.vesselName}`)) continue;
          newDuty.push({
            id: genId('DS'),
            implId: impl.id, source: 'implementation',
            customer: impl.companyName || '', vessel: v.vesselName,
            project: impl.projectName || '', service: v.productType || '代值班服务',
            sales: impl.applicant || current.applicant || '',
            collector: impl.applicant || current.applicant || '',
            startDate: v.serviceStart || '', endDate: v.serviceEnd || '',
            status: '服务中', fee: price, feeDesc: '',
            createTime: now,
          });
        }
        if (newDuty.length) {
          setData('dutyServiceRecords', [...newDuty, ...dutyList]);
          msgParts.push(`已生成 ${newDuty.length} 条代值班服务记录`);
        }
        // 5. 销售成交明细（业务类型三类：船舶实施→船舶产品、值班室监控→值班室产品、配件→配件产品一单一行；代值班服务不入此表）：签单额 = Σ配置行小计 × 折扣系数 k，k = 实际销售额 ÷ 全单配置行合计（折叠折扣与业务费，不含年费）
        const details = getData('salesDetails') || [];
        const existDetailKeys = new Set(details.filter(d => d.implId).map(d => `${d.implId}|${d.vesselName || ''}`));
        const detailBiz = impl.implementationBiz || '船舶实施';
        const weightOf = (v) => (v.equipmentList || []).reduce((s, e) => s + (Number(e.totalPrice) || 0), 0);
        // 船级出厂价合计：配置行出厂价×数量；全行无出厂价时记 null（毛利/提成显示“—”）
        const costOf = (v) => {
          const rows = v.equipmentList || [];
          if (!rows.some(e => Number(e.factoryPrice) > 0)) return null;
          return Math.round(rows.reduce((s, e) => s + (Number(e.factoryPrice) || 0) * (Number(e.qty) || 1), 0) * 100) / 100;
        };
        const detailVessels = detailBiz === '代值班服务' ? [] : (impl.vessels || []).filter(v => detailBiz !== '船舶实施' || v.vesselName);
        const totalWeight = detailVessels.reduce((s, v) => s + weightOf(v), 0);
        // 分子：实际销售额（折后−业务费）；值班室监控先剔除年费（明细不含首年年费）
        let numerator = parseFloat(impl.actualPrice);
        if (detailBiz === '值班室监控系统' && numerator > 0) numerator -= detailVessels.reduce((s, v) => s + (parseFloat(v.annualFee) || 0), 0);
        const k = (numerator > 0 && totalWeight > 0) ? numerator / totalWeight : 1;
        const newDetails = detailVessels.map(v => ({
          id: genId('MX'),
          detailNo: 'MX' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
          implId: impl.id, quotationId: impl.quotationId || '', quotationNo: impl.quotationNo || '',
          biz: detailBiz,
          customer: impl.companyName || '', project: impl.projectName || '',
          vesselName: v.vesselName || '', product: v.productType || impl.product || '',
          salesperson: impl.applicant || current.applicant || '',
          listAmount: Math.round(weightOf(v) * 100) / 100,
          factoryCost: costOf(v),
          discountK: Math.round(k * 10000) / 10000,
          signAmount: Math.round(weightOf(v) * k * 100) / 100,
          signDate: now, status: '生效中', source: 'implementation', createTime: now,
        }));
        // 尾差归末行：行合计严格等于实际销售额
        if (k !== 1 && newDetails.length) {
          const diff = Math.round((numerator - newDetails.slice(0, -1).reduce((s, d) => s + d.signAmount, 0)) * 100) / 100;
          newDetails[newDetails.length - 1].signAmount = diff;
        }
        // 配置行全缺（手工单无结构化设备行）时兜底：按船数均摊实际销售额，无折扣可溯，折前=折后、系数记 1
        if (totalWeight === 0 && numerator > 0 && newDetails.length) {
          const share = Math.round(numerator / newDetails.length * 100) / 100;
          newDetails.forEach((d, i) => { const amt = i === newDetails.length - 1 ? Math.round((numerator - share * (newDetails.length - 1)) * 100) / 100 : share; d.signAmount = amt; d.listAmount = amt; d.discountK = 1; });
        }
        const toAddDetails = newDetails.filter(d => !existDetailKeys.has(`${impl.id}|${d.vesselName}`));
        if (toAddDetails.length) {
          setData('salesDetails', [...details, ...toAddDetails]);
          msgParts.push(`已生成 ${toAddDetails.length} 条销售成交明细`);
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
  // 横幅指标单元格：上标签分数值，用于销售总额汇总横幅横排（flex 控制宽度占比，level 控制视觉层级：hero>primary>normal>muted）
  const metricBannerCell = (label, value, color, tip, flex = 1, level = 'normal') => {
    const cfg = ({
      hero: { size: 24, weight: 800, labelColor: '#595959', defColor: 'rgba(0,0,0,0.85)' },
      primary: { size: 18, weight: 700, labelColor: '#595959', defColor: 'rgba(0,0,0,0.85)' },
      normal: { size: 15, weight: 700, labelColor: '#595959', defColor: 'rgba(0,0,0,0.85)' },
      muted: { size: 14, weight: 600, labelColor: '#8c8c8c', defColor: '#8c8c8c' },
    })[level] || { size: 15, weight: 700, labelColor: '#595959', defColor: 'rgba(0,0,0,0.85)' };
    return (
      <div style={{ flex, minWidth: 0, padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 3 }}>
        <span style={{ fontSize: 12, color: cfg.labelColor, fontWeight: 500, whiteSpace: 'nowrap' }}>
          {label}
          {tip && (
            <Tooltip title={tip}>
              <QuestionCircleOutlined style={{ fontSize: 11, color: '#bbb', cursor: 'help', marginLeft: 3 }} />
            </Tooltip>
          )}
        </span>
        <span style={{ fontSize: cfg.size, fontWeight: cfg.weight, color: color || cfg.defColor, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value}</span>
      </div>
    );
  };
  // 横幅单元格之间的竖向分隔线
  const bannerDivider = <div style={{ width: 1, alignSelf: 'stretch', background: '#1677ff26', margin: '2px 0' }} />;
  // 竖向指标行：左标签右数值，highlight 用于突出核心指标（如毛利）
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
        <span style={{ fontSize: 14, fontWeight: 600, color: color || 'rgba(0,0,0,0.85)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{value}</span>
      </div>
    );
  };
  // 竖向分项卡片：浅色底 + 组标题（右侧可放 Tag 等附加）+ 竖排指标行
  const metricGroupV = (title, tip, color, children, rightExtra) => (
    <div style={{ flex: 1, minWidth: 170, background: `${color}0d`, borderRadius: 8, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 700, color: '#333', whiteSpace: 'nowrap' }}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: color, display: 'inline-block' }} />
          {title}
          {tip && (
            <Tooltip title={tip}>
              <QuestionCircleOutlined style={{ fontSize: 11, color: '#bbb', cursor: 'help' }} />
            </Tooltip>
          )}
        </span>
        {rightExtra}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>{children}</div>
    </div>
  );
  // 金额文本（带元）+ 毛利率徐章
  const moneyYuan = (v) => `${fmtMoney(v)} 元`;
  const grossRateBadge = (rate) => <Tag color={rate >= 0 ? 'green' : 'red'} style={{ margin: 0, fontSize: 11, fontWeight: 600 }}>{rate}%</Tag>;
  const grossValue = (gross, rate) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>{moneyYuan(gross)}{grossRateBadge(rate)}</span>;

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
  const equipSummary = (v) => {
    const accs = v.accessories || [];
    return accs.slice(0, 3).map(a => `${a.name}×${a.qty || 1}`).join('；') + (accs.length > 3 ? `；等${accs.length}项` : '');
  };
  const getBizMetrics = (q) => {
    const round2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
    const isCompanyInstall = q.installFeeScope === '公司包';
    const discount = q.discount || 10; // 报价录入折扣（如 9 = 9折，仅用于推导折后价/实际销售额）
    // 逐船拆解四分项原价与成本：设备(剔标准耗材) / 安装(公司包计0) / 耗材(逐船二选一) / 图纸
    let equipQuoteTotal = 0, equipPurchaseTotal = 0, equipFactoryTotal = 0;
    let installQuoteTotal = 0, installEstTotal = 0;
    let materialQuoteTotal = 0, materialEstTotal = 0, materialPurchaseTotal = 0;
    let drawingQuoteTotal = 0, drawingFeeTotal = 0;
    (q.vessels || []).forEach(v => {
      const accs = v.accessories || [];
      const eqNC = accs.filter(a => !a.isConsumable);
      const stdCons = accs.filter(a => a.isConsumable);
      equipQuoteTotal += eqNC.reduce((x, a) => x + (a.totalPrice || 0), 0);
      equipPurchaseTotal += eqNC.reduce((x, a) => x + (Number(a.purchasePrice) || 0) * (a.qty || 0), 0);
      equipFactoryTotal += eqNC.reduce((x, a) => x + ((Number(a.factoryPrice) || 0) * (a.qty || 0)), 0);
      if (!isCompanyInstall) {
        installQuoteTotal += parseFloat(v.installFee) || 0;
        installEstTotal += parseFloat(v.installCostEstimate) || 0;
      }
      // 耗材二选一：有施工评估耗材费则用评估报价/成本，否则用标准耗材销售价/出厂价（报价与成本同源）
      const mFee = parseFloat(v.materialFee) || 0;
      if (mFee > 0) {
        materialQuoteTotal += mFee;
        materialEstTotal += parseFloat(v.materialCostEstimate) || 0;
      } else {
        materialQuoteTotal += stdCons.reduce((x, a) => x + (a.totalPrice || 0), 0);
        materialEstTotal += stdCons.reduce((x, a) => x + ((Number(a.factoryPrice) || 0) * (a.qty || 0)), 0);
        materialPurchaseTotal += stdCons.reduce((x, a) => x + (Number(a.purchasePrice) || 0) * (a.qty || 0), 0);
      }
      drawingQuoteTotal += parseFloat(v.drawingFeeQuote) || 0;
      drawingFeeTotal += parseFloat(v.drawingFee) || 0;
    });
    // 赠送年费成本：设备报价默认含1年年费，选含N年（N>1）时，多送的 (N-1) 年年费按年费底价计入总成本（定制产品按年费报价×70%，与销售报价页一致）
    const giftFee = (q.vessels || []).reduce((s, v) => {
      const years = Number(v.feeIncludedYears) || 1;
      if (years <= 1) return s;
      const floor = (v.quoteType || 'general') === 'custom'
        ? (parseFloat(v.annualFee) || 0) * 0.7
        : (Number((quotationTemplates.find(t => t.name === v.productName) || {}).annualFeeFloor) || 0);
      return s + (years - 1) * floor;
    }, 0);
    // 归整原价/成本
    equipQuoteTotal = round2(equipQuoteTotal); equipPurchaseTotal = round2(equipPurchaseTotal); equipFactoryTotal = round2(equipFactoryTotal);
    installQuoteTotal = round2(installQuoteTotal); installEstTotal = round2(installEstTotal);
    materialQuoteTotal = round2(materialQuoteTotal); materialEstTotal = round2(materialEstTotal); materialPurchaseTotal = round2(materialPurchaseTotal);
    drawingQuoteTotal = round2(drawingQuoteTotal); drawingFeeTotal = round2(drawingFeeTotal);
    // 原价 = 四分项原价之和；折后价 = 原价 × 录入折扣；实际销售额 = 折后价 − 业务费
    const originalPrice = round2(equipQuoteTotal + installQuoteTotal + materialQuoteTotal + drawingQuoteTotal);
    const quoteTotal = round2(originalPrice * discount / 10);
    const businessFee = round2(q.businessFee || 0);
    const saleAmount = round2(quoteTotal - businessFee);
    // 真实折扣系数 k = 实际销售额 ÷ 原价（业务费被吸收进系数，分项销售价均按 k 折算）
    const discountRate = originalPrice > 0 ? saleAmount / originalPrice : 1;
    // 四分项销售价（原价 × k）；尾差归设备行，严格保证 Σ = 实际销售额
    const installSale = round2(installQuoteTotal * discountRate);
    const materialSale = round2(materialQuoteTotal * discountRate);
    const drawingSale = round2(drawingQuoteTotal * discountRate);
    const equipSaleTotal = round2(saleAmount - installSale - materialSale - drawingSale);
    // 各分项毛利 / 毛利率
    const rateOf = (g, s) => s > 0 ? round2(g / s * 100) : 0;
    const equipPurchaseGross = round2(equipSaleTotal - equipPurchaseTotal);
    const equipFactoryGross = round2(equipSaleTotal - equipFactoryTotal);
    const installGross = round2(installSale - installEstTotal);
    const materialGross = round2(materialSale - materialEstTotal);
    const materialPurchaseGross = round2(materialSale - materialPurchaseTotal);
    const drawingGross = round2(drawingSale - drawingFeeTotal);
    // 总成本 = 四分项成本之和 + 赠送年费成本；销售毛利 = 实际销售额 − 总成本
    const costTotal = round2(equipFactoryTotal + installEstTotal + materialEstTotal + drawingFeeTotal + giftFee);
    const gross = round2(saleAmount - costTotal);
    const grossRate = rateOf(gross, saleAmount);
    return {
      originalPrice, discount, discountRate, quoteTotal, businessFee, saleAmount,
      giftFee, costTotal, gross, grossRate,
      equipQuoteTotal, equipSaleTotal, equipPurchaseTotal, equipFactoryTotal,
      equipPurchaseGross, equipPurchaseGrossRate: rateOf(equipPurchaseGross, equipSaleTotal),
      equipFactoryGross, equipFactoryGrossRate: rateOf(equipFactoryGross, equipSaleTotal),
      installQuoteTotal, installSale, installEstTotal, installGross, installGrossRate: rateOf(installGross, installSale),
      materialQuoteTotal, materialSale, materialEstTotal, materialPurchaseTotal, materialGross, materialGrossRate: rateOf(materialGross, materialSale), materialPurchaseGross, materialPurchaseGrossRate: rateOf(materialPurchaseGross, materialSale),
      drawingQuoteTotal, drawingSale, drawingFee: drawingFeeTotal, drawingGross, drawingGrossRate: rateOf(drawingGross, drawingSale),
      installFeeScope: q.installFeeScope,
    };
  };

  const vesselColumns = [
    { title: '船舶', dataIndex: 'vesselName', width: 70 },
    { title: '设备清单', dataIndex: 'summary', width: 170, ellipsis: true, render: (_, v) => equipSummary(v) },
    { title: '产品名称', dataIndex: 'productName', width: 110, ellipsis: true },
    { title: '进货价', dataIndex: 'purchaseTotal', width: 75, align: 'right', render: v => fmtMoney(v) },
    { title: '出厂价', dataIndex: 'factoryTotal', width: 75, align: 'right', render: v => fmtMoney(v) },
    { title: '设备销售价', dataIndex: 'equipQuote', width: 90, align: 'right', render: v => fmtMoney(v) },
    { title: '安装费报价', dataIndex: 'installFee', width: 90, align: 'right', render: v => fmtMoney(v) },
    { title: '耗材费报价', dataIndex: 'materialFee', width: 112, align: 'right', render: v => fmtMoney(v) },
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
    // 实施费用明细（从船舶信息拆出单独成表，置于年费表下方）：安装费/耗材费/图纸费 报价与成本
    const costRows = [
      { key: 'install', item: '安装费', quote: v.installFee, cost: v.installCostEstimate },
      { key: 'material', item: '耗材费', quote: v.materialFee, cost: v.materialCostEstimate },
      { key: 'drawing', item: '图纸费', quote: v.drawingFeeQuote, cost: v.drawingFee },
    ].map(r => ({ ...r, quote: parseFloat(r.quote) || 0, cost: parseFloat(r.cost) || 0 }));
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
      {/* 实施费用明细：安装费/耗材费/图纸费 报价与成本（不含毛利计算） */}
      <Table size="small" rowKey="key" pagination={false} dataSource={costRows} style={{ marginTop: 12 }}
        columns={[
          { title: '实施费用', dataIndex: 'item', width: 120 },
          { title: '报价', dataIndex: 'quote', align: 'right', render: val => `${fmtMoney(val)} 元` },
          { title: '成本', dataIndex: 'cost', align: 'right', render: val => `${fmtMoney(val)} 元` },
        ]} />
    </div>
    );
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '审批类型', dataIndex: 'bizType', width: 120 },
    { title: '流程状态', dataIndex: 'status', width: 100, render: v => <Tag color={STATUS_COLORS[v] || 'default'}>{v}</Tag> },
    { title: '审批环节', dataIndex: 'approveLevel', width: 110, render: v => v ? <Tag color={v === '总经理审批' ? 'orange' : v === '法务审核' ? 'geekblue' : 'purple'}>{v}</Tag> : '-' },
    { title: '摘要', dataIndex: 'summary', width: 260, ellipsis: true, render: (v, r) => {
      const tag = r.jointContract ? <Tag color="blue">含合同</Tag> : (r.bizType === '销售合同审批' ? <Tag color="cyan">补签</Tag> : null);
      if (r.bizType === '销售实施审批') {
        const impl = implementationOf(r.bizId);
        if (impl) {
          const biz = impl.implementationBiz;
          const text = (biz === '船舶实施' || !biz) ? `${impl.projectName || ''} ${impl.companyName || ''}` : `${biz} ${impl.companyName || ''}`;
          const t = text.trim() || v;
          return tag ? <span>{tag} {t}</span> : t;
        }
      }
      return tag ? <span>{tag} {v}</span> : v;
    } },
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
        width={(current?.bizType === '采购审批' || current?.bizType === '维修工单审批' || current?.bizType === '销售合同审批') ? 1100 : current?.bizType === '销售实施审批' ? 1320 : 1560}
        footer={readOnly ? <Button onClick={() => setApproveOpen(false)}>关闭</Button> : undefined}
      >
        {current && (
          <div style={{ display: 'flex', gap: 16, marginTop: 8, alignItems: 'stretch' }}>
            <div style={{ flex: 1, minWidth: 0 }}>
            {current.bizType !== '采购审批' && current.bizType !== '销售实施审批' && (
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
                ) : current.bizType === '销售合同审批' ? (
                  <ContractDesc c={contractOf(current.bizId)?.contract} current={current} />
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
                  {/* 财务指标：总-分两段式——销售总额横幅居顶，设备/实施费用作为缩进子块 */}
                  <div style={{ background: '#f8fafc', border: '1px solid #eef1f5', borderRadius: 12, padding: '10px 12px', marginBottom: 6 }}>
                    {/* 总：销售总额横向横幅 */}
                    <div style={{ background: '#1677ff0d', border: '1px solid #1677ff26', borderRadius: 10, padding: '10px 16px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginBottom: 8 }}>
                        <span style={{ width: 8, height: 8, borderRadius: 4, background: '#1677ff', display: 'inline-block' }} />
                        <span style={{ fontSize: 13, fontWeight: 700, color: '#333' }}>销售总额</span>
                        <Tooltip title="实际销售额 = 原价 × 折扣 − 业务费；分项销售价按真实折扣系数（实际销售额 ÷ 原价）折算">
                          <QuestionCircleOutlined style={{ fontSize: 12, color: '#bbb', cursor: 'help' }} />
                        </Tooltip>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'stretch' }}>
                        {metricBannerCell('原价 / 折扣系数 / 折后价', (
                          <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6 }}>
                            <span style={{ textDecoration: 'line-through', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fmtMoney(m.originalPrice)}</span>
                            <Tag color="orange" style={{ fontSize: 11, fontWeight: 600, margin: 0 }}>{m.discount}折</Tag>
                            <span style={{ whiteSpace: 'nowrap' }}>{fmtMoney(m.quoteTotal)}</span>
                          </span>
                        ), null, '折后价 = 原价 × 折扣；公司包时原价不含安装费', 2.2, 'muted')}
                        {bannerDivider}
                        {metricBannerCell('业务费', `${fmtMoney(m.businessFee)} 元`, null, null, 1, 'muted')}
                        {bannerDivider}
                        {metricBannerCell('实际销售额', `${fmtMoney(m.saleAmount)} 元`, '#1677ff', '实际销售额 = 折后价 − 业务费；真实折扣系数 = 实际销售额 ÷ 原价', 1.1, 'primary')}
                        {/* 盈利线：总成本（弱化）+ 毛利/毛利率（仅靠加粗放大作焦点） */}
                        <div style={{ width: 2, alignSelf: 'stretch', background: '#1677ff40', margin: '2px 6px' }} />
                        {metricBannerCell('总成本', (
                          <span style={{ display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-start' }}>
                            <span style={{ whiteSpace: 'nowrap' }}>{fmtMoney(m.costTotal)} 元</span>
                            {m.giftFee > 0 && <span style={{ fontSize: 12, fontWeight: 600, color: '#fa8c16', whiteSpace: 'nowrap' }}>含赠送年费 {fmtMoney(m.giftFee)} 元</span>}
                          </span>
                        ), null, '总成本 = 设备出厂价 + 安装成本 + 耗材成本 + 图纸成本 + 赠送年费成本', 1, 'muted')}
                        {bannerDivider}
                        {metricBannerCell('销售毛利', `${fmtMoney(m.gross)} 元`, m.gross >= 0 ? '#389e0d' : '#cf1322', '销售毛利 = 实际销售额 − 总成本', 1, 'hero')}
                        {bannerDivider}
                        {metricBannerCell('销售毛利率', `${m.grossRate}% ${m.grossRate >= 0 ? '↗' : '↘'}`, m.grossRate >= 0 ? '#389e0d' : '#cf1322', '销售毛利率 = 销售毛利 ÷ 实际销售额 × 100%', 1, 'hero')}
                      </div>
                    </div>
                    {/* 分：四分项各一张竖向小卡片（销售价按真实折扣系数折算） */}
                    {(() => {
                      const gc = (v) => v >= 0 ? '#389e0d' : '#cf1322';
                      return (
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
                          {metricGroupV('分项一：设备费用', '设备成本取出厂价；进货价取自报价单配件行', '#52c41a', <>
                            {metricRow('设备销售价', moneyYuan(m.equipSaleTotal), '#1677ff')}
                            {metricRow('出厂价', moneyYuan(m.equipFactoryTotal))}
                            {metricRow('出厂毛利', grossValue(m.equipFactoryGross, m.equipFactoryGrossRate), gc(m.equipFactoryGross), '出厂毛利 = 设备销售价 − 出厂价', true)}
                            {metricRow('进货价', moneyYuan(m.equipPurchaseTotal))}
                            {metricRow('进货毛利', grossValue(m.equipPurchaseGross, m.equipPurchaseGrossRate), gc(m.equipPurchaseGross), '进货毛利 = 设备销售价 − 进货价')}
                          </>)}
                          {metricGroupV('分项二：耗材费', '逐船二选一：有施工评估用评估耗材，否则用标准耗材', '#13c2c2', <>
                            {metricRow('销售价', moneyYuan(m.materialSale), '#1677ff')}
                            {metricRow('成本', moneyYuan(m.materialEstTotal))}
                            {metricRow('毛利', grossValue(m.materialGross, m.materialGrossRate), gc(m.materialGross), '毛利 = 销售价 − 成本', true)}
                          </>)}
                          {metricGroupV('分项三：安装费', '公司包时安装费不计入报价', '#722ed1', <>
                            {metricRow('销售价', moneyYuan(m.installSale), '#1677ff')}
                            {metricRow('成本', moneyYuan(m.installEstTotal))}
                            {metricRow('毛利', grossValue(m.installGross, m.installGrossRate), gc(m.installGross), '毛利 = 销售价 − 成本', true)}
                          </>, q.installFeeScope ? <Tag color={q.installFeeScope === '公司包' ? 'orange' : 'blue'} style={{ margin: 0, fontSize: 11, fontWeight: 600 }}>{q.installFeeScope}</Tag> : null)}
                          {metricGroupV('分项四：图纸费', null, '#fa8c16', <>
                            {metricRow('销售价', moneyYuan(m.drawingSale), '#1677ff')}
                            {metricRow('成本', moneyYuan(m.drawingFee))}
                            {metricRow('毛利', grossValue(m.drawingGross, m.drawingGrossRate), gc(m.drawingGross), '毛利 = 销售价 − 成本', true)}
                          </>)}
                        </div>
                      );
                    })()}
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
            {(() => {
              const found = current.bizType === '销售合同审批' ? contractOf(current.bizId) : (current.jointContract ? contractOf(current.contractId) : null);
              if (!found) return null;
              const c = found.contract;
              const text = c.contractText || buildContractText9(c);
              return (
                <>
                  <div style={{ fontSize: 14, fontWeight: 600, margin: '16px 0 8px' }}>合同内容</div>
                  {c.format === '客户提供' ? (
                    <div style={{ padding: 12, background: '#fafafa', borderRadius: 6, border: '1px solid #eee' }}>
                      <div style={{ fontSize: 13, color: '#666', marginBottom: 8 }}>客户提供的合同附件（{(c.attachments || []).length} 个）：</div>
                      {(c.attachments || []).length === 0 && <span style={{ color: '#bbb' }}>（未上传附件）</span>}
                      {(c.attachments || []).map(a => (
                        <div key={a.id} style={{ padding: '4px 0', fontSize: 13 }}>📎 {a.name}</div>
                      ))}
                      <div style={{ fontSize: 12, color: '#999', marginTop: 8 }}>原件已随合同归档，请核对后审批。</div>
                    </div>
                  ) : (
                    <>
                      <div style={{ whiteSpace: 'pre-wrap', overflow: 'hidden', background: '#fafafa', border: '1px solid #eee', borderRadius: 6, padding: 16, fontSize: 13, lineHeight: 1.8, display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 5 }}>{text}</div>
                      <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Button onClick={() => setContractDoc(c)}>查看合同全文</Button>
                        <span style={{ fontSize: 12, color: '#999' }}>9 章正文 + 附件1 报价快照（提交时已固化）</span>
                      </div>
                    </>
                  )}
                </>
              );
            })()}
            {current.bizType === '销售实施审批' && implementationOf(current.bizId) && (() => {
              const impl = implementationOf(current.bizId);
              const implVessels = impl.vessels || [];
              const quote = quotations.find(q => q.id === impl.quotationId);
              const apply = quote ? null : applyOf(impl.quotationId);
              const srcKind = quote ? 'quote' : (apply ? 'apply' : null);
              const srcRec = srcKind === 'quote' ? quote : (srcKind === 'apply' ? apply : null);
              const srcNo = srcRec ? (srcRec.quotationNo || srcRec.applyNo || srcRec.id) : '';
              const srcTypeLabel = srcKind === 'quote' ? '整套销售' : (srcKind === 'apply' ? (APPLY_SRC_MAP[srcRec.salesContent] || '组件/服务销售') : '');
              // 反查来源报价/申请的审批通过记录（让领导看到这张报价已经过审批）
              const poolForSrc = getData('approvalPool') || [];
              const srcApproval = srcKind ? poolForSrc.find(a => a.bizId === impl.quotationId && a.status === '已通过' && (
                (srcKind === 'quote' && a.bizType === '销售报价审批') || (srcKind === 'apply' && a.bizType === '产品销售申请审批')
              )) : null;
              // 来源报价/申请的审批记录（任意状态，用于跳转其审批弹窗）
              const srcPoolRec = srcKind ? poolForSrc.find(a => a.bizId === impl.quotationId && (
                (srcKind === 'quote' && a.bizType === '销售报价审批') || (srcKind === 'apply' && a.bizType === '产品销售申请审批')
              )) : null;
              const srcApproved = !!srcRec && srcRec.status === '已通过';
              // apply 报价合计
              const applyQuoteTotal = apply ? (apply.equipmentItems || []).reduce((s, e) => s + ((Number(e.price) || 0) * (Number(e.qty) || 1)), 0)
                + Object.values(apply.serviceItems || {}).flat().reduce((s, r) => s + ((Number(r.price) || 0) * (Number(r.qty) || 1)), 0) : 0;
              const money2 = (x) => (x == null || x === '' || isNaN(x)) ? '' : Number(x).toFixed(2);
              const quoteSaleAmount = quote ? getBizMetrics(quote).saleAmount : (apply ? applyQuoteTotal : null);
              // 设备配置表：优先用 equipmentList，旧数据从 equipmentConfig 文本解析
              const parseEquip = (v) => (v.equipmentList && v.equipmentList.length) ? v.equipmentList
                : String(v.equipmentConfig || '').split(/[；;]/).map(s => s.trim()).filter(Boolean).map(part => {
                    const m = part.match(/^(.*?)×(\d+)$/);
                    return { name: m ? m[1].trim() : part, configDesc: '', factoryPrice: '', guidePrice: '', quotePrice: '', qty: m ? Number(m[2]) : 1 };
                  });
              const mo = (x) => (x === '' || x == null || isNaN(x)) ? '—' : fmtMoney(x);
              const renderEquipTableFromRows = (rows) => {
                if (!rows.length) return null;
                const sumTotal = rows.reduce((s, r) => s + ((Number(r.quotePrice) || 0) * (Number(r.qty) || 0)), 0);
                const sumGross = rows.reduce((s, r) => s + (((Number(r.quotePrice) || 0) - (Number(r.factoryPrice) || 0)) * (Number(r.qty) || 0)), 0);
                const cs = () => ({ style: { padding: '2px 4px', fontSize: 12 } });
                return (
                  <Table size="small" rowKey={(_, i) => i} pagination={false} dataSource={rows} tableLayout="fixed" style={{ marginTop: 8 }}
                    summary={() => (
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} colSpan={6} style={{ padding: '2px 4px', fontSize: 12 }}><b>合计</b></Table.Summary.Cell>
                        <Table.Summary.Cell index={6} align="right" style={{ padding: '2px 4px', fontSize: 12 }}><b>{fmtMoney(sumTotal)}</b></Table.Summary.Cell>
                        <Table.Summary.Cell index={7} align="right" style={{ padding: '2px 4px', fontSize: 12 }}><b>{fmtMoney(sumGross)}</b></Table.Summary.Cell>
                      </Table.Summary.Row>
                    )}
                    columns={[
                      { title: '名称', dataIndex: 'name', ellipsis: true, render: x => x || '—', onCell: cs, onHeaderCell: cs },
                      { title: '配置', dataIndex: 'configDesc', ellipsis: true, render: x => x || '—', onCell: cs, onHeaderCell: cs },
                      { title: '出厂价', width: 58, align: 'right', render: (_, r) => mo(r.factoryPrice), onCell: cs, onHeaderCell: cs },
                      { title: '指导价', width: 58, align: 'right', render: (_, r) => mo(r.guidePrice), onCell: cs, onHeaderCell: cs },
                      { title: '报价', width: 58, align: 'right', render: (_, r) => mo(r.quotePrice), onCell: cs, onHeaderCell: cs },
                      { title: '数量', dataIndex: 'qty', width: 44, align: 'center', render: x => x ?? '—', onCell: cs, onHeaderCell: cs },
                      { title: '总价', width: 66, align: 'right', render: (_, r) => fmtMoney((Number(r.quotePrice) || 0) * (Number(r.qty) || 0)), onCell: cs, onHeaderCell: cs },
                      { title: '毛利', width: 66, align: 'right', render: (_, r) => fmtMoney(((Number(r.quotePrice) || 0) - (Number(r.factoryPrice) || 0)) * (Number(r.qty) || 0)), onCell: cs, onHeaderCell: cs },
                    ]} />
                );
              };
              // 船舶卡片：序号+船名·船型·产品 标题行，右侧灰色联系人，下方设备表，底部灰色年费/服务行
              const renderVesselCard = (v, i, last) => {
                const headBits = [v.vesselName, v.vesselType, v.productType].filter(Boolean).join(' · ');
                const extraLines = [];
                if (v.serviceStart || v.serviceEnd || v.servicePrice) extraLines.push(<div key="e"><b>服务开始：</b>{v.serviceStart || '—'}{'  '}<b>服务结束：</b>{v.serviceEnd || '—'}{'  '}<b>服务报价：</b>{money2(v.servicePrice) || '—'}</div>);
                if (v.annualFee || v.annualFeeStart || v.annualFeeEnd || v.annualFeeDesc) extraLines.push(<div key="f"><b>年费金额：</b>{money2(v.annualFee) || '—'}{'  '}<b>年费开始时间：</b>{v.annualFeeStart || '—'}{'  '}<b>年费结束时间：</b>{v.annualFeeEnd || '—'}{'  '}<b>年费说明：</b>{v.annualFeeDesc || '—'}</div>);
                return (
                  <div style={{ border: '1px solid #eef0f3', borderRadius: 6, padding: '8px 12px', marginBottom: last ? 0 : 10, background: '#fcfcfd' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontWeight: 600, fontSize: 13 }}><span style={{ color: '#1677ff', marginRight: 6 }}>{i + 1}</span>{headBits || '未命名船舶'}</span>
                      {(v.contact || v.contactPhone) && <span style={{ color: '#8c8c8c', fontSize: 12 }}>联系人 {v.contact || '—'}{v.contactPhone ? `（${v.contactPhone}）` : ''}</span>}
                    </div>
                    {extraLines.length > 0 && <div style={{ marginBottom: 4, lineHeight: 1.7 }}>{extraLines}</div>}
                    {renderEquipTable(v)}
                  </div>
                );
              };
              const renderEquipTable = (v) => renderEquipTableFromRows(parseEquip(v));
              // 代值班服务：一张服务报价表（多船多行）
              const renderServiceTable = (vessels) => {
                const rows = vessels.filter(v => v.vesselName || v.serviceStart || v.serviceEnd || v.servicePrice);
                if (!rows.length) return <span style={{ color: '#9aa4b2' }}>暂无服务记录</span>;
                const sum = rows.reduce((s, r) => s + (Number(r.servicePrice) || 0), 0);
                const cs = () => ({ style: { padding: '4px 8px', fontSize: 12 } });
                return (
                  <Table size="small" rowKey={(_, i) => i} pagination={false} dataSource={rows} tableLayout="fixed"
                    summary={() => (
                      <Table.Summary.Row>
                        <Table.Summary.Cell index={0} colSpan={3} style={{ padding: '4px 8px', fontSize: 12 }}><b>合计</b></Table.Summary.Cell>
                        <Table.Summary.Cell index={3} align="right" style={{ padding: '4px 8px', fontSize: 12 }}><b>{fmtMoney(sum)}</b></Table.Summary.Cell>
                      </Table.Summary.Row>
                    )}
                    columns={[
                      { title: '船舶名称', dataIndex: 'vesselName', render: x => x || '—', onCell: cs, onHeaderCell: cs },
                      { title: '开始时间', dataIndex: 'serviceStart', width: 130, render: x => x || '—', onCell: cs, onHeaderCell: cs },
                      { title: '结束时间', dataIndex: 'serviceEnd', width: 130, render: x => x || '—', onCell: cs, onHeaderCell: cs },
                      { title: '服务报价', dataIndex: 'servicePrice', width: 120, align: 'right', render: x => fmtMoney(x), onCell: cs, onHeaderCell: cs },
                    ]} />
                );
              };
              // 配件：单张卡片，标题「设备/配件清单」+ 设备表（无年费）
              const renderPartsCard = (vessels) => {
                const rows = vessels.flatMap(v => parseEquip(v));
                return (
                  <div style={{ border: '1px solid #eef0f3', borderRadius: 6, padding: '8px 12px', background: '#fcfcfd' }}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 4 }}>设备/配件清单</div>
                    {rows.length ? renderEquipTableFromRows(rows) : <span style={{ color: '#9aa4b2' }}>暂无设备</span>}
                  </div>
                );
              };
              const L = { padding: '7px 12px', background: '#fafafa', textAlign: 'center', color: 'rgba(0,0,0,0.85)', border: '1px solid #f0f0f0', whiteSpace: 'nowrap' };
              const V = { padding: '7px 12px', border: '1px solid #f0f0f0', color: 'rgba(0,0,0,0.88)' };
              const VN = { ...V, whiteSpace: 'nowrap', fontSize: 13 };
              const SEC = { padding: '7px 12px', background: '#fafafa', textAlign: 'center', fontWeight: 600, color: 'rgba(0,0,0,0.88)', border: '1px solid #f0f0f0' };
              return (
                <div style={{ marginTop: 8 }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, tableLayout: 'fixed' }}>
                    <colgroup><col style={{ width: 100 }} /><col /><col style={{ width: 100 }} /><col /><col style={{ width: 100 }} /><col /></colgroup>
                    <tbody>
                      <tr><td colSpan={6} style={SEC}>项目实施申请信息</td></tr>
                      <tr>
                        <td style={L}>项目名称</td><td style={VN}>{impl.projectName || '—'}</td>
                        <td style={L}>客户公司名称</td><td style={VN}>{impl.companyName || '—'}</td>
                        <td style={L}>销售公司名称</td><td style={VN}>{impl.salesCompany || '—'}</td>
                      </tr>
                      <tr>
                        <td style={L}>申请人</td><td style={V}>{impl.applicant || '—'}</td>
                        <td style={L}>销售金额（元）</td><td style={V}>{money2(impl.salesAmount) || '—'}</td>
                        <td style={L}>合同上传</td><td style={V}>{impl.contractFileName ? `📎 ${impl.contractFileName}` : '—'}</td>
                      </tr>
                      <tr>
                        <td style={L}>摘要</td>
                        <td colSpan={5} style={V}>
                          {implVessels.length === 0 ? '—' : impl.implementationBiz === '代值班服务' ? renderServiceTable(implVessels)
                            : impl.implementationBiz === '配件' ? renderPartsCard(implVessels)
                            : (
                              <div style={{ maxHeight: 420, overflowY: 'auto', paddingRight: 6 }}>
                                {implVessels.map((v, i) => renderVesselCard(v, i, i === implVessels.length - 1))}
                              </div>
                            )}
                        </td>
                      </tr>
                      <tr>
                        <td style={L}>安装方式</td><td style={V}>{impl.installMethod || '—'}</td>
                        <td style={L}>验收方式</td><td style={V}>{impl.acceptMethod || '—'}</td>
                        <td style={L}>申请备注</td><td style={V}>{impl.remark || '—'}</td>
                      </tr>
              
                      <tr><td colSpan={6} style={SEC}>报价单信息</td></tr>
                      {srcRec ? (
                        <>
                          <tr>
                            <td style={L}>报价状态</td><td colSpan={2} style={V}><Tag color={srcApproved ? 'success' : 'warning'} style={{ margin: 0 }}>{srcApproved ? '已通过' : (srcRec.status || '—')}</Tag></td>
                            <td style={L}>报价金额（元）</td><td colSpan={2} style={V}>{money2(quoteSaleAmount) || '—'}</td>
                          </tr>
                          <tr>
                            <td style={L}>说明</td>
                            <td colSpan={5} style={V}>本实施单由该报价单发起，报价已通过审批<Button size="small" type="link" style={{ padding: '0 4px' }} onClick={() => (srcPoolRec ? openView(srcPoolRec) : setQuoteDetail({ kind: srcKind, data: srcRec }))}>查看报价单详情</Button></td>
                          </tr>
                        </>
                      ) : (
                        <tr><td colSpan={6} style={{ ...V, color: '#ad6800', background: '#fffbe6' }}>该实施单未关联报价单（手工创建），无报价来源信息。</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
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

      {/* 合同全文抽屉：9 章正文 + 附件1 报价快照 */}
      <Drawer
        title={contractDoc ? `合同全文：${contractDoc.name || ''}` : '合同全文'}
        open={!!contractDoc}
        onClose={() => setContractDoc(null)}
        width={720}
      >
        {contractDoc && (
          <>
            <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13, lineHeight: 1.8, background: '#fafafa', border: '1px solid #eee', borderRadius: 6, padding: 16, margin: 0 }}>{contractDoc.contractText || buildContractText9(contractDoc)}</pre>
            {contractDoc.snapshot && (
              <div style={{ marginTop: 16 }}>
                <div style={{ fontSize: 14, fontWeight: 600, margin: '0 0 8px' }}>附件1：报价单（提交时快照）</div>
                <div style={{ border: '1px solid #eee', borderRadius: 6, padding: 12 }} dangerouslySetInnerHTML={{ __html: buildAttachment1Html(contractDoc.snapshot) }} />
              </div>
            )}
          </>
        )}
      </Drawer>

      {/* 报价单详情（只读溯源） */}
      <Modal title={quoteDetail ? `报价单详情 - ${quoteDetail.data.quotationNo || quoteDetail.data.applyNo || ''}` : '报价单详情'}
        open={!!quoteDetail} onCancel={() => setQuoteDetail(null)} width={960}
        footer={<Button type="primary" onClick={() => setQuoteDetail(null)}>关闭</Button>}>
        {quoteDetail && (() => {
          const d = quoteDetail.data;
          const isQuote = quoteDetail.kind === 'quote';
          const pool = getData('approvalPool') || [];
          const ap = pool.find(a => a.bizId === d.id && a.status === '已通过' && ((isQuote && a.bizType === '销售报价审批') || (!isQuote && a.bizType === '产品销售申请审批')));
          return (
            <>
              <Descriptions column={2} size="small" bordered style={{ marginBottom: 16 }} items={[
                { key: 'no', label: isQuote ? '报价单号' : '申请单号', children: d.quotationNo || d.applyNo || '-' },
                { key: 'type', label: '来源类型', children: <Tag color={isQuote ? 'green' : 'blue'}>{isQuote ? '整套销售' : (APPLY_SRC_MAP[d.salesContent] || '组件/服务销售')}</Tag> },
                { key: 'cust', label: '客户名称', children: d.customerName || '-' },
                { key: 'proj', label: '项目名称', children: d.projectName || '-' },
                { key: 'sc', label: '销售公司', children: d.salesCompany || '-' },
                { key: 'disc', label: '折扣', children: isQuote ? `${d.discount ?? 10} 折` : '-' },
                { key: 'st', label: '报价状态', children: <Tag color={d.status === '已通过' ? 'success' : 'default'}>{d.status || '-'}</Tag> },
                { key: 'ap', label: '审批人 / 通过时间', children: (ap?.approver || d.approver) ? `${ap?.approver || d.approver} · ${ap?.approveTime || d.approveTime || '—'}` : '—' },
              ]} />
              {isQuote ? (
                <Table size="small" rowKey="id" pagination={false} dataSource={d.vessels || []}
                  expandable={{ expandedRowRender: (v) => (
                    <Table size="small" rowKey={(_, i) => i} pagination={false} dataSource={v.accessories || []} columns={[
                      { title: '配件名称', dataIndex: 'name', ellipsis: true },
                      { title: '数量', dataIndex: 'qty', width: 60, align: 'center' },
                      { title: '出厂价', dataIndex: 'factoryPrice', width: 90, align: 'right', render: x => fmtMoney(x) },
                      { title: '销售指导价', dataIndex: 'guidePrice', width: 100, align: 'right', render: x => fmtMoney(x) },
                      { title: '报价单价', dataIndex: 'quotePrice', width: 100, align: 'right', render: x => fmtMoney(x) },
                      { title: '小计', width: 100, align: 'right', render: (_, a) => fmtMoney(a.totalPrice) },
                    ]} />
                  ) }}
                  columns={[
                    { title: '船舶名称', dataIndex: 'vesselName', width: 120 },
                    { title: '产品名称', dataIndex: 'productName', ellipsis: true },
                    { title: '设备数', width: 70, align: 'center', render: (_, v) => (v.accessories || []).length },
                    { title: '成交价', width: 110, align: 'right', render: (_, v) => fmtMoney((v.accessories || []).reduce((s, a) => s + (a.totalPrice || 0), 0)) },
                    { title: '年费', dataIndex: 'annualFee', width: 100, align: 'right', render: x => x ? fmtMoney(x) : '-' },
                  ]} />
              ) : (
                <>
                  {(d.equipmentItems || []).length > 0 && (
                    <>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>设备/配件清单</div>
                      <Table size="small" rowKey="id" pagination={false} style={{ marginBottom: 16 }} dataSource={d.equipmentItems} columns={[
                        { title: '名称', dataIndex: 'name', ellipsis: true },
                        { title: '型号规格', dataIndex: 'model', width: 140, render: x => x || '-' },
                        { title: '数量', dataIndex: 'qty', width: 60, align: 'center' },
                        { title: '出厂价', dataIndex: 'factoryPrice', width: 90, align: 'right', render: x => fmtMoney(x) },
                        { title: '指导价', dataIndex: 'guidePrice', width: 90, align: 'right', render: x => fmtMoney(x) },
                        { title: '报价', dataIndex: 'price', width: 90, align: 'right', render: x => fmtMoney(x) },
                      ]} />
                    </>
                  )}
                  {Object.values(d.serviceItems || {}).flat().length > 0 && (
                    <>
                      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>服务报价</div>
                      <Table size="small" rowKey="id" pagination={false} dataSource={Object.values(d.serviceItems || {}).flat()} columns={[
                        { title: '服务/船名', width: 160, render: (_, r) => r.target || r.name || '-' },
                        { title: '开始时间', dataIndex: 'startDate', width: 120, render: x => x || '-' },
                        { title: '结束时间', dataIndex: 'endDate', width: 120, render: x => x || '-' },
                        { title: '报价', dataIndex: 'price', align: 'right', render: x => fmtMoney(x) },
                      ]} />
                    </>
                  )}
                </>
              )}
            </>
          );
        })()}
      </Modal>
    </Card>
  );
}
