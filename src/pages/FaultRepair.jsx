import { useState } from 'react';
import { Table, Button, Modal, Input, Select, Card, Tabs, message, Space, Tag, Radio, Popconfirm, InputNumber, DatePicker } from 'antd';
import { SearchOutlined, PlusOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import { STATUS_COLORS, ALL_STATUSES, FAULT_LEVELS, INSTALL_METHODS, REPAIR_RESULTS, createEmptyOrder, getVesselOptions, warrantyInfo, stageOf } from '../utils/maintenanceShared';
import MaterialCartModal from '../components/MaterialCartModal';

// 施工队固定选项（占位，后续可替换为实际名单）
const REPAIR_TEAMS = ['工程队一', '工程队二', '工程队三'];

// 流程节点状态色（与审批池会签面板同款配色：发起绿/完成蓝/进行中橙/驳回红/待处理灰）
const FLOW_STATUS = { '发起': '#52c41a', '完成': '#1677ff', '进行中': '#fa8c16', '驳回': '#ff4d4f', '待处理': '#999' };

// 分组标题：仅一行小标题 + 角色标签，不用卡片容器（输入框与纯文本本身即可区分可编辑/只读）
function Section({ title, tag, tagColor, hideTags, children }) {
  return (
    <div style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        <span style={{ width: 3, height: 12, background: '#1677ff', borderRadius: 2, flexShrink: 0 }} />
        <span style={{ fontSize: 14, fontWeight: 600, color: '#262626' }}>{title}</span>
        {!hideTags && tag && <Tag color={tagColor || 'default'} style={{ marginInlineEnd: 0 }}>{tag}</Tag>}
      </div>
      {children}
    </div>
  );
}

// 只读字段同行展示
function Field({ label, children, span }) {
  return (
    <div style={{ display: 'flex', gap: 6, ...(span ? { gridColumn: span } : {}) }}>
      <span style={{ color: '#595959', flexShrink: 0 }}>{label}：</span>
      <span style={{ whiteSpace: 'pre-wrap' }}>{children}</span>
    </div>
  );
}

// 横排表单行：标签与输入框同一行，标签固定宽度右对齐保证各列输入框起点对齐；长标签可传大 labelWidth（同组内保持一致）
function FormRow({ label, required, span, labelWidth = 88, align = 'center', children }) {
  return (
    <div style={{ display: 'flex', alignItems: align, gap: 8, ...(span ? { gridColumn: span } : {}) }}>
      <span style={{ width: labelWidth, flexShrink: 0, fontSize: 13, color: '#595959', textAlign: 'right', lineHeight: '32px' }}>
        {required && <span style={{ color: '#ff4d4f' }}>* </span>}{label}
      </span>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

// 故障报修（统一工单页）：所有角色看同一张维修单，区块随工单状态逐步解锁，当前环节对应区块可编辑，底部按钮随状态变化
// 流程：客服处理中 → 客服主管审批中 →（航易安装：施工成本评估）→（维保期内：审批中 / 维保期外：待维修报价→审批中）→ 工程部派单 → 施工中 → 已结案
export default function FaultRepair() {
  const [list, setList] = useState(getData('maintenanceOrders') || []);
  const [vesselFilter, setVesselFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  // 列表 Tab：进行中（未结案）/ 已结案
  const [tabKey, setTabKey] = useState('ongoing');
  const [editData, setEditData] = useState(null);
  // 物料表格行内退回数量（施工环节，key=物料编码）
  const [returnQtys, setReturnQtys] = useState({});
  const [newOpen, setNewOpen] = useState(false);
  const [isView, setIsView] = useState(false);
  const [materialPickerOpen, setMaterialPickerOpen] = useState(false);

  const vesselOptions = getVesselOptions();
  const materialInfos = getData('materialInfos') || [];
  const userOptions = (getData('users') || []).map(u => u.name);

  const save = (d) => { setList(d); setData('maintenanceOrders', d); };
  const update = (key, value) => setEditData({ ...editData, [key]: value });

  // 选择船舶：带出客户单位/产品名称/维修联系人/电话（已有值不覆盖），并自动带出安装时间/质保期（同船历史工单）
  const selectVessel = (name) => {
    const v = vesselOptions.find(x => x.name === name);
    const hist = (list || []).find(t => t.id !== editData.id && t.vesselName === name && t.installTime);
    setEditData({
      ...editData,
      vesselName: name,
      customerName: (editData.customerName || v?.customer) ?? '',
      productName: (editData.productName || v?.product) ?? '',
      repairContact: (editData.repairContact || v?.contact) ?? '',
      repairPhone: (editData.repairPhone || v?.phone) ?? '',
      installTime: hist?.installTime || '',
      warrantyMonths: hist?.warrantyMonths || 0,
    });
  };

  // ===== 列表筛选：Tab 分流（进行中/已结案）+ 状态/船舶/客户单位过滤 =====
  const filteredList = list.filter(t => {
    const matchTab = tabKey === 'closed' ? t.status === '已结案' : t.status !== '已结案';
    const matchVessel = !vesselFilter || (t.vesselName || '').includes(vesselFilter);
    const matchCustomer = !customerFilter || (t.customerName || '').includes(customerFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchTab && matchVessel && matchCustomer && matchStatus;
  }).sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''));

  // 新建工单：弹窗形式填写，保存后回列表；已有工单仍进页面编辑视图（同一套表单内容）
  const handleNew = () => { setIsView(false); setEditData(createEmptyOrder()); setNewOpen(true); };
  const handleEdit = (record) => { setIsView(false); setEditData(JSON.parse(JSON.stringify(record))); };
  const handleView = (record) => { setIsView(true); setEditData(JSON.parse(JSON.stringify(record))); };
  const handleDelete = (record) => { save(list.filter(t => t.id !== record.id)); message.success('删除成功'); };
  const backToList = () => { setEditData(null); setIsView(false); };

  const handleSave = () => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated; else next.push(updated);
    save(next);
    message.success('保存成功');
    backToList();
  };

  const changeStatus = (newStatus, extra = {}) => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, ...extra, status: newStatus, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated; else next.push(updated);
    save(next);
    setEditData(updated);
    message.success(`工单已流转：${newStatus}`);
  };

  // ===== 客服环节：远程恢复结案（无审批流）/ 需上船维修发起客服主管审批 =====
  const actServiceClose = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    Modal.confirm({ title: '确认结案', content: '远程已恢复，无需审批流，工单将直接结案归档，是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD') }) });
  };
  const actToSupervisor = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    if (editData.engPlan !== '现场上船维修') { message.warning('远程调试恢复请点击「远程恢复，结案」；需上船维修请先选择维修方案「现场上船维修」'); return; }
    if (!editData.installMethod) { message.warning('请先选择安装方式（客户自装/航易安装）'); return; }
    if (!editData.installTime || !editData.warrantyMonths) { message.warning('未获取到该船舶的安装时间和质保期，无法判断维保期，请联系销售/实施补录安装信息'); return; }
    Modal.confirm({ title: '发起审批', content: '需上船维修，提交客服主管审批，是否确认？', onOk: () => { changeStatus('客服主管审批中', { engPlan: '现场上船维修' }); backToList(); } });
  };

  // ===== 客服主管审批：同意按安装方式分流 / 驳回退回客服处理中 =====
  const actSupervisorSubmit = () => {
    if (!editData.supervisorResult) { message.warning('请先选择同意或驳回'); return; }
    if (editData.supervisorResult === '驳回' && !editData.supervisorOpinion) { message.warning('驳回时请填写审批意见'); return; }
    if (editData.supervisorResult === '驳回') {
      // 主管驳回后回列表：退回客服处理环节，由客服重新处理（不在主管视角展示客服编辑区）
      Modal.confirm({ title: '主管驳回', content: '工单将退回客服处理环节，是否确认？', onOk: () => { changeStatus('客服处理中'); backToList(); } });
      return;
    }
    if (editData.installMethod === '客户自装') {
      const { inWarranty } = warrantyInfo(editData);
      if (inWarranty === true) {
        Modal.confirm({ title: '主管审批通过', content: '客户自装且在维保期内，直接提交审批池（总经理、总经办审批），是否确认？', onOk: () => { submitSelfInstallToApprovalPool(); backToList(); } });
      } else {
        Modal.confirm({ title: '主管审批通过', content: '客户自装且不在维保期内，先流转给销售与客户商定维修报价，是否确认？', onOk: () => { changeStatus('待维修报价', { quoteRequired: true }); backToList(); } });
      }
    } else {
      Modal.confirm({ title: '主管审批通过', content: '航易安装，流转给工程部确定工程队并评估维修费用，是否确认？', onOk: () => { changeStatus('施工成本评估'); backToList(); } });
    }
  };
  // 客户自装维保期内：主管审批通过后直接写入审批池（总经理 → 总经办两级会签）
  const submitSelfInstallToApprovalPool = () => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, status: '审批中', quoteRequired: false, updateTime: now };
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    if (idx >= 0) next[idx] = updated;
    save(next);
    setEditData(updated);
    const approvals = getData('approvalPool') || [];
    approvals.push({
      id: genId('AP'),
      approvalNo: 'WX' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      bizType: '维修工单审批',
      bizId: updated.id,
      summary: `${updated.vesselName || ''}-${updated.customerName || ''}-${updated.orderNo || ''}`,
      applicant: updated.updater || '当前用户',
      submitTime: now,
      status: '待审批',
      approveLevel: '总经理审批',
      approver: '',
      approveTime: '',
      approveRemark: '',
      countersignFlow: [
        { name: '流程发起', status: '发起', time: now, user: `发起人：${updated.updater || '当前用户'}` },
        { name: '客服主管审批', status: '完成', time: now, user: '客服主管' },
        { name: '总经理审批', status: '进行中', time: now, user: '审批人：刘总' },
        { name: '总经办审批', status: '待处理' },
      ],
    });
    setData('approvalPool', approvals);
    message.success('已提交审批池，等待总经理（刘总）审批');
  };

  // ===== 工程部环节：确定施工队+评估费用后按维保期分流（期内直报审批池/期外转销售报价） =====
  const actSubmitApproval = () => {
    if (!editData.repairTeam) { message.warning('请先选择施工队'); return; }
    if (!editData.repairCostEstimate) { message.warning('请先填写维修费用预估'); return; }
    if (wInWarranty === null) { message.warning('工单缺少维保信息（安装时间/质保月数），请退回客服补充后再提交审批'); return; }
    if (wInWarranty === true) {
      // 工程部提交后保存结果回列表（后续由审批池/销售角色接手，不再停留在当前工单编辑视图）
      Modal.confirm({ title: '提交审批', content: '在维保期内，直接提交审批池（总经理、总经办审批），是否确认？', onOk: () => { submitEngToApprovalPool(); backToList(); } });
    } else {
      Modal.confirm({ title: '提交审批', content: '不在维保期内，先流转给销售与客户商定维修报价，报价确认后提交审批池，是否确认？', onOk: () => { changeStatus('待维修报价', { quoteRequired: true }); backToList(); } });
    }
  };
  // 航易安装维保期内：工程部提交后写入审批池（会签流含工程部出方案节点）
  const submitEngToApprovalPool = () => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, status: '审批中', quoteRequired: false, updateTime: now };
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    if (idx >= 0) next[idx] = updated;
    save(next);
    setEditData(updated);
    const approvals = getData('approvalPool') || [];
    approvals.push({
      id: genId('AP'),
      approvalNo: 'WX' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      bizType: '维修工单审批',
      bizId: updated.id,
      summary: `${updated.vesselName || ''}-${updated.customerName || ''}-${updated.orderNo || ''}`,
      applicant: updated.updater || '当前用户',
      submitTime: now,
      status: '待审批',
      approveLevel: '总经理审批',
      approver: '',
      approveTime: '',
      approveRemark: '',
      countersignFlow: [
        { name: '流程发起', status: '发起', time: now, user: `发起人：${updated.updater || '当前用户'}` },
        { name: '客服主管审批', status: '完成', time: now, user: '客服主管' },
        { name: '工程部出方案', status: '完成', time: now, user: `工程部：${updated.engOperator || ''}` },
        { name: '总经理审批', status: '进行中', time: now, user: '审批人：刘总' },
        { name: '总经办审批', status: '待处理' },
      ],
    });
    setData('approvalPool', approvals);
    message.success('已提交审批池，等待总经理（刘总）审批');
  };

  // ===== 销售报价环节（维保期外）：客户同意→推审批池 / 拒绝→结案 =====
  const actQuoteSubmit = () => {
    if (!editData.quoteAmount) { message.warning('请先填写维修报价总金额'); return; }
    Modal.confirm({
      title: '提交审批',
      content: `客户已同意报价 ${editData.quoteAmount} 元，提交审批池（总经理、总经办审批），是否确认？`,
      onOk: () => {
        const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
        const updated = { ...editData, status: '审批中', updateTime: now };
        const idx = list.findIndex(t => t.id === editData.id);
        const next = [...list];
        if (idx >= 0) next[idx] = updated;
        save(next);
        setEditData(updated);
        const approvals = getData('approvalPool') || [];
        approvals.push({
          id: genId('AP'),
          approvalNo: 'WX' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
          bizType: '维修工单审批',
          bizId: updated.id,
          summary: `${updated.vesselName || ''}-${updated.customerName || ''}-${updated.orderNo || ''}`,
          applicant: updated.updater || '当前用户',
          submitTime: now,
          status: '待审批',
          approveLevel: '总经理审批',
          approver: '',
          approveTime: '',
          approveRemark: '',
          countersignFlow: [
            { name: '流程发起', status: '发起', time: now, user: `发起人：${updated.updater || '当前用户'}` },
            { name: '客服主管审批', status: '完成', time: now, user: '客服主管' },
            // 客户自装不经工程部，会签流不展示「工程部出方案」节点
            ...(updated.installMethod === '客户自装' ? [] : [{ name: '工程部出方案', status: '完成', time: now, user: `工程部：${updated.engOperator || ''}` }]),
            { name: '销售报价', status: '完成', time: now, user: `销售：${updated.updater || '当前用户'}，报价 ${updated.quoteAmount} 元` },
            { name: '总经理审批', status: '进行中', time: now, user: '审批人：刘总' },
            { name: '总经办审批', status: '待处理' },
          ],
        });
        setData('approvalPool', approvals);
        message.success('已提交审批池，等待总经理（刘总）审批');
      },
    });
  };
  const actQuoteReject = () => {
    Modal.confirm({ title: '客户拒绝报价', content: '工单将结案（不再维修），是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD') }) });
  };

  // ===== 工程部派单环节：选施工队后进入施工中 =====
  const actDispatch = () => {
    if (!editData.repairTeam) { message.warning('请先选择施工队'); return; }
    // 派单是工程部操作：确认后保存回列表，由施工队接手填维修结果（不在工程部视角展示施工输入框）
    Modal.confirm({ title: '确认派单', content: `将维修单派给「${editData.repairTeam}」，确认后工单进入施工中，是否确认？`, onOk: () => { changeStatus('施工中'); backToList(); } });
  };

  // ===== 耗材退回：施工时在物料表格中直接退回未使用的耗材（写入库流水，库存自动加回） =====
  const handleReturnMaterial = (row, qty) => {
    const remaining = row.qty - row.retQty;
    const n = qty || remaining;
    if (!n || n < 1 || n > remaining) { message.warning(`退回数量需在 1 ~ ${remaining} 之间`); return; }
    Modal.confirm({
      title: '耗材退回',
      content: `确认将「${row.name}」退回 ${n} 件？退回后库存自动增加。`,
      onOk: () => {
        const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
        const mInfo = materialInfos.find(x => x.code === row.code) || {};
        setData('ioRecords', [...(getData('ioRecords') || []), {
          id: genId('IO'), materialName: row.name, materialCode: row.code, model: mInfo.model || '',
          quantity: n, direction: '入库', type: '维修耗材退回',
          warehouseName: '', relatedNo: editData.orderNo, handler: '当前用户', time: now,
          remark: '维修未用耗材退回',
        }]);
        const updated = { ...editData, materialReturns: [...(editData.materialReturns || []), { materialCode: row.code, materialName: row.name, qty: n, time: now }] };
        save(list.map(x => x.id === editData.id ? updated : x));
        setEditData(updated);
        setReturnQtys({ ...returnQtys, [row.code]: undefined });
        message.success(`「${row.name}」已退回 ${n} 件，库存自动增加`);
      },
    });
  };

  // ===== 施工环节：回填维修结果后直接结案 =====
  const actSubmitResult = () => {
    if (!editData.repairPerson) { message.warning('请填写维修人员'); return; }
    if (!editData.repairTime) { message.warning('请填写维修完成时间'); return; }
    if (!editData.repairResult) { message.warning('请选择维修处理结果'); return; }
    Modal.confirm({
      title: '提交维修结果',
      content: '维修结果提交后工单将直接归档结案，是否确认？',
      onOk: () => {
        const idx = list.findIndex(t => t.id === editData.id);
        const next = [...list];
        const updated = { ...editData, status: '已结案', closeTime: dayjs().format('YYYY-MM-DD'), updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
        if (idx >= 0) next[idx] = updated;
        save(next);
        setEditData(updated);
        message.success('维修结果已提交，工单已归档结案');
      },
    });
  };

  const columns = [
    {
      title: '船舶', dataIndex: 'vesselName', width: 130,
      // 紧急工单前置红色标识条，扫一眼就知道哪个急
      render: (v, r) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          {r.faultLevel === '紧急' && <span style={{ width: 4, height: 14, borderRadius: 2, background: '#ff4d4f', flexShrink: 0 }} />}
          {v || '-'}
        </span>
      ),
    },
    { title: '客户单位', dataIndex: 'customerName', width: 140 },
    { title: '销售人员', dataIndex: 'salesPerson', width: 90, render: v => v || '-' },
    { title: '产品名称', dataIndex: 'productName', width: 170 },
    { title: '故障设备', dataIndex: 'faultEquipment', width: 110 },
    { title: '报修日期', dataIndex: 'reportDate', width: 110 },
    { title: '故障级别', dataIndex: 'faultLevel', width: 90, render: v => <Tag color={v === '紧急' ? 'red' : v === '一般' ? 'orange' : 'default'}>{v}</Tag> },
    { title: '当前状态', dataIndex: 'status', width: 120, render: v => <Tag color={STATUS_COLORS[v] || 'default'}>{v}</Tag> },
    { title: '更新人', dataIndex: 'updater', width: 100 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 160, render: (_, r) => (
        <Space>
          <Button type="link" onClick={() => handleView(r)}>查看</Button>
          {r.status !== '已结案' && <Button type="link" onClick={() => handleEdit(r)}>处理</Button>}
          <Popconfirm title="确认删除该维修工单？" onConfirm={() => handleDelete(r)}>
            <Button type="link" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // ===== 详情：区块随状态解锁，当前环节可编辑 =====
  const st = editData?.status;
  const stage = stageOf(st);
  const { expire: wExpire, inWarranty: wInWarranty } = warrantyInfo(editData || {});
  const canCS = !isView && st === '客服处理中';
  const canSupervisor = !isView && st === '客服主管审批中';
  const canEng = !isView && (st === '施工成本评估' || st === '工程部方案中' || st === '工程部处理中' || st === '维修评估中');
  const canQuote = !isView && st === '待维修报价';
  const canWork = !isView && (st === '施工中' || st === '维修中');
  // 工程部派单：审批通过后由工程部选施工队，确认后进入施工中
  const canDispatch = !isView && st === '工程部派单';

  // 新建弹窗保存：校验船舶必选，保存后关闭弹窗回列表（后续流转从列表点进工单操作）
  const handleNewSave = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    const next = [...list, { ...editData, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') }];
    save(next);
    message.success('保存成功');
    setNewOpen(false); setEditData(null);
  };

  // 新建弹窗快捷结案：选「远程调试恢复」时显示「保存并结案」，保存后直接结案归档（无审批流）
  const handleNewSaveAndClose = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    if (editData.engPlan !== '远程调试恢复') { message.warning('仅远程调试恢复的工单可直接结案'); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const next = [...list, { ...editData, status: '已结案', closeTime: dayjs().format('YYYY-MM-DD'), updateTime: now }];
    save(next);
    message.success('工单已保存并结案');
    setNewOpen(false); setEditData(null);
  };

  // 编辑表单内容（页面编辑视图与新建弹窗共用）：区块随状态逐步解锁，当前环节对应区块可编辑；hideTags 时隐藏区块旁的角色/提示标签（新建弹窗用）
  // materialRefs 兼容两种结构：旧版字符串编码数组 / 新版 { code, qty } 对象数组
  const updateMaterialQty = (code, qty) => {
    update('materialRefs', (editData.materialRefs || []).map(r => {
      const c = typeof r === 'string' ? r : r.code;
      return c === code ? { code, qty } : (typeof r === 'string' ? { code: r, qty: 1 } : r);
    }));
  };
  // 出厂价：从报价模板分类物料项按物料编码取（同一编码出现在多个模板时取首个非空）
  const priceMap = {};
  (getData('quotationTemplates') || []).forEach(tp => (tp.items || []).forEach(c => {
    if (c.materialCode && c.factoryPrice != null && !(c.materialCode in priceMap)) priceMap[c.materialCode] = c.factoryPrice;
  }));
  const materialRows = (editData?.materialRefs || []).map(r => {
    const code = typeof r === 'string' ? r : r.code;
    const qty = typeof r === 'string' ? 1 : (r.qty || 1);
    const retQty = (editData.materialReturns || []).filter(ret => ret.materialCode === code).reduce((s, x) => s + (x.qty || 0), 0);
    const m = materialInfos.find(x => x.code === code) || {};
    return { code, qty, retQty, name: m.name || code, model: m.model || '', price: priceMap[code], returned: retQty >= qty };
  });
  const materialTable = (
    <Table
      size="small"
      rowKey="code"
      pagination={false}
      dataSource={materialRows}
      columns={[
        { title: '物料编号', dataIndex: 'code', width: 100 },
        { title: '物料名称', dataIndex: 'name', render: v => v || '-' },
        { title: '规格型号', dataIndex: 'model', render: v => v || '-' },
        { title: '出厂价', dataIndex: 'price', width: 100, align: 'right', render: v => v != null ? `¥${Number(v).toLocaleString()}` : '-' },
        {
          title: '数量', dataIndex: 'qty', width: 110, align: 'center',
          render: (v, r) => canCS
            ? <InputNumber size="small" min={1} precision={0} value={v} onChange={n => updateMaterialQty(r.code, n || 1)} style={{ width: 70 }} />
            : <span>{v}{r.retQty > 0 && <span style={{ color: '#999', fontSize: 12 }}>（已退{r.retQty}）</span>}</span>,
        },
        ...(canWork ? [{
          title: '操作', width: 190, align: 'center',
          render: (_, r) => {
            const remaining = r.qty - r.retQty;
            if (remaining <= 0) return <Tag color="green" style={{ margin: 0 }}>已退回</Tag>;
            return (
              <Space size={4}>
                <InputNumber size="small" min={1} max={remaining} precision={0} value={returnQtys[r.code] ?? remaining} onChange={n => setReturnQtys({ ...returnQtys, [r.code]: n })} style={{ width: 64 }} title={`可退 ${remaining}`} />
                <Button type="link" size="small" danger onClick={() => handleReturnMaterial(r, returnQtys[r.code] ?? remaining)}>退回</Button>
              </Space>
            );
          },
        }] : []),
      ]}
    />
  );

  const renderEditForm = (hideTags = false) => (
    <>
      {/* 基本信息：客服处理中可编辑，其余环节只读 */}
          <Section title="基本信息" active={canCS} muted={!canCS} hideTags={hideTags}>
            {canCS ? (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: '8px 16px' }}>
                  <FormRow label="船舶" required><Select showSearch allowClear value={editData.vesselName || undefined} onChange={selectVessel} style={{ width: '100%' }} placeholder="请选择船舶" options={vesselOptions.map(v => ({ value: v.name, label: v.name }))} /></FormRow>
                  <FormRow label="产品名称"><Input value={editData.productName} onChange={e => update('productName', e.target.value)} placeholder="请输入产品名称" /></FormRow>
                  <FormRow label="客户单位"><Input value={editData.customerName} onChange={e => update('customerName', e.target.value)} placeholder="请输入客户单位" /></FormRow>
                  <FormRow label="维修联系人"><Input value={editData.repairContact} onChange={e => update('repairContact', e.target.value)} placeholder="请输入维修联系人" /></FormRow>
                  <FormRow label="联系电话"><Input value={editData.repairPhone} onChange={e => update('repairPhone', e.target.value)} placeholder="请输入联系电话" /></FormRow>
                  <FormRow label="故障设备"><Input value={editData.faultEquipment} onChange={e => update('faultEquipment', e.target.value)} placeholder="请输入故障设备" /></FormRow>
                  <FormRow label="故障级别"><Radio.Group style={{ display: 'flex', flexWrap: 'nowrap' }} value={editData.faultLevel} onChange={e => update('faultLevel', e.target.value)} options={FAULT_LEVELS.map(l => ({ value: l, label: l }))} /></FormRow>
                </div>
                {/* 选船后自动带出的维保信息，单独一行展示 */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: '8px 16px', marginTop: 8 }}>
                  <FormRow label="安装时间"><span style={{ fontSize: 14 }}>{editData.installTime || '-'}</span></FormRow>
                  <FormRow label="质保期（月）"><span style={{ fontSize: 14 }}>{editData.warrantyMonths || '-'}</span></FormRow>
                  <FormRow label="维保状态">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 14 }}>{wExpire ? `到期 ${wExpire}` : '-'}</span>
                      {wInWarranty === true && <Tag color="green">维保期内</Tag>}
                      {wInWarranty === false && <Tag color="orange">维保期外</Tag>}
                    </div>
                  </FormRow>
                </div>
              </>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
                <Field label="船舶">{editData.vesselName || '-'}</Field>
                <Field label="客户单位">{editData.customerName || '-'}</Field>
                <Field label="销售人员">{editData.salesPerson || '-'}</Field>
                <Field label="产品名称">{editData.productName || '-'}</Field>
                <Field label="故障设备">{editData.faultEquipment || '-'}</Field>
                <Field label="故障级别">{editData.faultLevel || '-'}</Field>
                <Field label="维修联系人">{editData.repairContact || '-'}</Field>
                <Field label="联系电话">{editData.repairPhone || '-'}</Field>
                <Field label="安装时间">{editData.installTime || '-'}</Field>
                <Field label="质保期（月）">{editData.warrantyMonths || '-'}</Field>
                <Field label="质保到期日">{wExpire || '-'}</Field>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <span style={{ color: '#8c8c8c', flexShrink: 0 }}>维保状态：</span>
                  {wInWarranty === true ? <Tag color="green">维保期内</Tag> : wInWarranty === false ? <Tag color="orange">维保期外</Tag> : '-'}
                </div>
              </div>
            )}
          </Section>

          {/* 故障情况 */}
          <Section title="故障情况" active={canCS} muted={!canCS} hideTags={hideTags}>
            {canCS ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                <FormRow label="故障现象" span="1 / 3" labelWidth={116} align="flex-start"><Input.TextArea rows={2} value={editData.faultPhenomenon} onChange={e => update('faultPhenomenon', e.target.value)} placeholder="请描述故障现象" /></FormRow>
                <FormRow label="远程/前期排查情况" span="3 / 5" labelWidth={116} align="flex-start"><Input.TextArea rows={2} value={editData.preCheckRecord} onChange={e => update('preCheckRecord', e.target.value)} placeholder="请填写前期排查情况" /></FormRow>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px 16px' }}>
                <Field label="故障现象">{editData.faultPhenomenon || '-'}</Field>
                <Field label="远程/前期排查情况">{editData.preCheckRecord || '-'}</Field>
              </div>
            )}
          </Section>

          {/* 拟定维修方案：先选远程调试恢复/现场上船维修，选现场上船维修后才展示安装方式/维修物料 */}
          <Section title="拟定维修方案" active={canCS} muted={!canCS} hideTags={hideTags}>
            {canCS ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                <FormRow label="维修方案" required span="1 / 3">
                  <Radio.Group value={editData.engPlan} onChange={e => update('engPlan', e.target.value)} options={[{ value: '远程调试恢复', label: '远程调试恢复' }, { value: '现场上船维修', label: '现场上船维修' }]} />
                </FormRow>
                {editData.engPlan === '现场上船维修' && (
                  <>
                    <FormRow label="安装方式" required span="3 / 5">
                      <Radio.Group value={editData.installMethod} onChange={e => update('installMethod', e.target.value)} options={INSTALL_METHODS.map(m => ({ value: m, label: m }))} />
                    </FormRow>
                    <FormRow label="维修物料" span="1 / 5">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <Button icon={<PlusOutlined />} onClick={() => setMaterialPickerOpen(true)}>选择物料</Button>
                        <span style={{ fontSize: 12, color: '#595959' }}>已选 {materialRows.length} 种，共 {materialRows.reduce((s, r) => s + (r.qty || 0), 0)} 件</span>
                      </div>
                    </FormRow>
                    {materialRows.length > 0 && <div style={{ gridColumn: '1 / 5' }}>{materialTable}</div>}
                  </>
                )}
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
                <Field label="维修方案">{editData.engPlan || '-'}</Field>
                <Field label="安装方式">{editData.installMethod || '-'}</Field>
                {materialRows.length > 0 && (
                  <div style={{ gridColumn: '1 / 5' }}>
                    <div style={{ color: '#8c8c8c', marginBottom: 4 }}>维修物料（客服所选）：</div>
                    {materialTable}
                  </div>
                )}
              </div>
            )}
          </Section>

          {/* 客服主管审批：审批结果与意见由右侧审批流展示，左侧仅保留审批操作 */}
          {canSupervisor && (
            <Section title="客服主管审批" hideTags={hideTags}>
              <FormRow label="审批意见" align="flex-start">
                <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                  <Radio.Group size="small" style={{ lineHeight: '32px', flexShrink: 0 }} value={editData.supervisorResult} onChange={e => update('supervisorResult', e.target.value)} options={[{ value: '同意', label: '同意' }, { value: '驳回', label: '驳回' }]} />
                  <Input.TextArea rows={3} style={{ flex: 1 }} value={editData.supervisorOpinion} onChange={e => update('supervisorOpinion', e.target.value)} placeholder="请输入审批意见" />
                </div>
              </FormRow>
            </Section>
          )}

          {/* 施工成本评估（仅航易安装工单经过） */}
          {editData.installMethod === '航易安装' && stage >= 2 && (
            <Section title="施工成本评估" active={canEng} muted={!canEng} hideTags={hideTags}>
              {canEng ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: '8px 16px' }}>
                  <FormRow label="施工队" required><Select showSearch allowClear value={editData.repairTeam || undefined} onChange={v => update('repairTeam', v)} style={{ width: '100%' }} placeholder="请选择施工队" options={REPAIR_TEAMS.map(t => ({ value: t, label: t }))} /></FormRow>
                  <FormRow label="维修费用预估（元）" required labelWidth={116}><InputNumber min={0} precision={2} value={editData.repairCostEstimate} onChange={v => update('repairCostEstimate', v || 0)} style={{ width: '100%' }} /></FormRow>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
                  <Field label="施工队">{editData.repairTeam || '-'}</Field>
                  <Field label="维修费用预估">{editData.repairCostEstimate ? `${editData.repairCostEstimate} 元` : '-'}</Field>
                </div>
              )}
            </Section>
          )}

          {/* 维修报价（仅维保期外，销售与客户商定） */}
          {(st === '待维修报价' || editData.quoteRequired || !!editData.quoteAmount) && (
            <Section title="维修报价（与客户商定）" tag="不在维保期内时填写" tagColor="orange" active={canQuote} muted={!canQuote} hideTags={hideTags}>
              {canQuote ? (
                <div style={{ maxWidth: 480 }}>
                  <FormRow label="维修报价总金额（元）" required labelWidth={130}><InputNumber min={0} precision={2} value={editData.quoteAmount} onChange={v => update('quoteAmount', v || 0)} style={{ width: '100%' }} placeholder="请输入与客户商定的报价总金额" /></FormRow>
                </div>
              ) : (
                <Field label="维修报价总金额">{editData.quoteAmount ? `${editData.quoteAmount} 元` : '-'}</Field>
              )}
            </Section>
          )}

          {/* 工程部派单（审批通过后）：仅选施工队，确认后进入施工中 */}
          {stage >= 4 && (
            <Section title="工程部派单" tag="工程部操作" tagColor="magenta" active={canDispatch} muted={!canDispatch} hideTags={hideTags}>
              {canDispatch ? (
                <div style={{ maxWidth: 480 }}>
                  <FormRow label="施工队" required><Select showSearch allowClear value={editData.repairTeam || undefined} onChange={v => update('repairTeam', v)} style={{ width: '100%' }} placeholder="请选择施工队" options={REPAIR_TEAMS.map(t => ({ value: t, label: t }))} /></FormRow>
                </div>
              ) : (
                <Field label="施工队">{editData.repairTeam || '-'}</Field>
              )}
            </Section>
          )}

          {/* 维修执行结果（施工环节） */}
          {stage >= 4 && st !== '工程部派单' && (
            <Section title="维修执行结果" tag="工程队填报" tagColor="volcano" active={canWork} muted={!canWork} hideTags={hideTags}>
              {canWork ? (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0,1fr))', gap: '8px 16px' }}>
                  <FormRow label="维修人员" required><Select showSearch allowClear value={editData.repairPerson || undefined} onChange={v => update('repairPerson', v)} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} /></FormRow>
                  <FormRow label="维修完成时间" required labelWidth={96}><DatePicker value={editData.repairTime ? dayjs(editData.repairTime) : null} onChange={d => update('repairTime', d ? d.format('YYYY-MM-DD') : '')} style={{ width: '100%' }} /></FormRow>
                  <FormRow label="维修处理结果" required labelWidth={96}><Radio.Group value={editData.repairResult} onChange={e => update('repairResult', e.target.value)} options={REPAIR_RESULTS.map(r => ({ value: r, label: r }))} /></FormRow>
                  <FormRow label="耗材/配件使用明细" span="1 / 4" labelWidth={116} align="flex-start"><Input.TextArea rows={2} value={editData.usedMaterials} onChange={e => update('usedMaterials', e.target.value)} placeholder="请填写实际耗材/配件使用明细" /></FormRow>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
                  <Field label="维修人员">{editData.repairPerson || '-'}</Field>
                  <Field label="维修完成时间">{editData.repairTime || '-'}</Field>
                  <Field label="维修处理结果">{editData.repairResult || '-'}</Field>
                  <Field label="结案时间">{editData.closeTime || '-'}</Field>
                  <Field label="耗材/配件使用明细" span="1 / 5">{editData.usedMaterials || '-'}</Field>
                  <Field label="已退回耗材" span="1 / 5">{(editData.materialReturns || []).map(r => `${r.materialName}×${r.qty}`).join('、') || '-'}</Field>
                </div>
              )}
            </Section>
          )}

    </>
  );

  // ===== 详情页右侧「审批流程」面板：竖排时间线展示工单完整流转轨迹（只读） =====
  // 节点状态按工单字段 + 审批池会签流推导：驳回 > 完成 > 进行中 > 待处理；未经过的环节不显示
  const buildFlowNodes = () => {
    if (!editData) return [];
    const order = editData;
    // 取该工单最新一条审批池记录（驳回后重新提交会新增记录，取最新才反映当前进度）
    const myApproval = [...(getData('approvalPool') || [])].reverse().find(a => a.bizId === order.id) || null;
    const flowNode = (name) => (myApproval?.countersignFlow || []).find(f => f.name === name);
    const nodes = [];

    // 1. 流程发起（报修登记）
    nodes.push({ name: '流程发起', status: '发起', time: order.reportDate || order.updateTime || '-', user: `发起人：${order.updater || '-'}` });

    // 2. 客服处理
    nodes.push({ name: '客服处理', status: order.status === '客服处理中' ? '进行中' : '完成', time: order.updateTime || '-' });

    // 3. 客服主管审批（曾进入该环节才显示）
    if (order.supervisorResult || order.status === '客服主管审批中') {
      nodes.push({
        name: '客服主管审批',
        status: order.supervisorResult === '驳回' ? '驳回' : (order.supervisorResult === '同意' ? '完成' : '进行中'),
        time: order.updateTime || '-',
        user: '审批人：客服主管',
        comment: order.supervisorOpinion ? `意见：${order.supervisorOpinion}` : undefined,
      });
    }

    // 4. 施工成本评估（仅航易安装工单经过）
    if (order.installMethod === '航易安装') {
      const done = !!(order.repairTeam && order.repairCostEstimate);
      nodes.push({
        name: '施工成本评估',
        status: (order.status === '施工成本评估' || order.status === '工程部方案中' || order.status === '工程部处理中') ? '进行中' : (done ? '完成' : '待处理'),
        time: done ? order.updateTime : undefined,
        user: done ? `工程队：${order.repairTeam}` : undefined,
      });
    }

    // 5. 维修报价（仅维保期外）
    if (order.quoteRequired) {
      const done = !!order.quoteAmount;
      nodes.push({
        name: '维修报价（与客户商定）',
        status: order.status === '待维修报价' ? '进行中' : (done ? '完成' : '待处理'),
        time: done ? order.updateTime : undefined,
        user: done ? `报价：${order.quoteAmount} 元` : undefined,
      });
    }

    // 6/7. 总经理、总经办审批（已提交审批池才显示，状态与意见取会签流节点）
    if (myApproval) {
      const gm = flowNode('总经理审批');
      const gb = flowNode('总经办审批');
      nodes.push({
        name: '总经理审批',
        status: gm?.status || '待处理',
        time: gm?.time,
        user: gm?.user,
        comment: gm?.comment,
      });
      nodes.push({
        name: '总经办审批',
        status: gb?.status || '待处理',
        time: gb?.time,
        user: gb?.user,
        comment: gb?.comment,
      });
    }

    // 8. 工程部派单（审批通过后选施工队）
    if (order.status === '工程部派单' || order.status === '施工中' || order.status === '维修中' || order.repairTeam) {
      nodes.push({
        name: '工程部派单',
        status: order.status === '工程部派单' ? '进行中' : '完成',
        time: order.updateTime,
        user: order.repairTeam ? `施工队：${order.repairTeam}` : undefined,
      });
    }

    // 9. 维修施工（派单后施工）
    if (order.status === '施工中' || order.status === '维修中' || order.repairResult || order.repairTime) {
      nodes.push({
        name: '维修施工',
        status: order.repairResult ? '完成' : '进行中',
        time: order.repairTime || order.updateTime,
        user: order.repairPerson ? `维修人员：${order.repairPerson}` : undefined,
      });
    }

    // 10. 结案
    if (order.status === '已结案') {
      nodes.push({ name: '结案', status: '完成', time: order.closeTime || order.updateTime });
    }

    return nodes;
  };

  const renderFlowPanel = () => {
    const nodes = buildFlowNodes();
    return (
      <div style={{ width: 260, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <span style={{ width: 3, height: 12, background: '#1677ff', borderRadius: 2, flexShrink: 0 }} />
          <span style={{ fontSize: 14, fontWeight: 600, color: '#262626' }}>审批流程</span>
        </div>
        <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '12px 12px 0', background: '#fff' }}>
          {nodes.map((s, i) => {
            const color = FLOW_STATUS[s.status] || '#999';
            return (
              <div key={i} style={{ display: 'flex' }}>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginRight: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: '50%', background: color, marginTop: 4, flexShrink: 0 }} />
                  {i < nodes.length - 1 && <div style={{ width: 2, flex: 1, minHeight: 14, borderLeft: '2px dashed #d9d9d9', margin: '3px 0' }} />}
                </div>
                <div style={{ paddingBottom: 12, flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 600, color: '#333', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}</span>
                    <Tag color={color} style={{ margin: 0, fontSize: 11, lineHeight: '16px', padding: '0 6px', borderRadius: 4, flexShrink: 0 }}>{s.status}</Tag>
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
  };

  return (
    <Card>
      {editData && !newOpen ? (
        <div style={{ maxWidth: 1440, display: 'flex', gap: 24, alignItems: 'flex-start' }}>
          {/* 左侧：工单表单 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {renderEditForm()}

            {/* 底部操作区（吸底）：按钮随当前状态变化 */}
            <div style={{ display: 'flex', gap: 8, marginTop: 16, padding: '12px 0 4px', borderTop: '1px solid #f0f0f0', background: '#fff', position: 'sticky', bottom: 0, zIndex: 10, boxShadow: '0 -2px 8px rgba(0,0,0,0.06)' }}>
              {!isView && st === '客服处理中' && (
                <>
                  <Button danger onClick={actServiceClose}>远程恢复，结案</Button>
                  <Button type="primary" onClick={actToSupervisor}>需上船维修，发起审批</Button>
                </>
              )}
              {!isView && st === '客服主管审批中' && <Button type="primary" onClick={actSupervisorSubmit}>提交</Button>}
              {!isView && canEng && <Button type="primary" onClick={actSubmitApproval}>提交审批</Button>}
              {!isView && st === '待维修报价' && (
                <>
                  <Button danger onClick={actQuoteReject}>客户拒绝，结案</Button>
                  <Button type="primary" onClick={actQuoteSubmit}>客户同意，提交审批</Button>
                </>
              )}
              {!isView && st === '工程部派单' && <Button type="primary" onClick={actDispatch}>确认派单</Button>}
              {!isView && (st === '施工中' || st === '维修中') && <Button type="primary" onClick={actSubmitResult}>提交维修结果</Button>}
              <div style={{ flex: 1 }} />
              {!isView && (canCS || canEng || canQuote || canWork || canDispatch) && <Button onClick={handleSave}>保存</Button>}
              <Button onClick={backToList}>返回列表</Button>
            </div>
          </div>
          {/* 右侧：审批流程（完整流转轨迹，只读） */}
          {renderFlowPanel()}
        </div>
      ) : (
        <>
          {/* 新建工单弹窗：复用编辑表单，保存后回列表 */}
          <Modal
            open={newOpen}
            title="新建工单"
            width={1000}
            maskClosable={false}
            onCancel={() => { setNewOpen(false); setEditData(null); }}
            footer={<><Button onClick={() => { setNewOpen(false); setEditData(null); }}>取消</Button><Button type="primary" onClick={handleNewSave}>保存</Button>{editData?.engPlan === '远程调试恢复' && <Button type="primary" danger onClick={handleNewSaveAndClose}>保存并结案</Button>}</>}
          >
            <div style={{ maxHeight: '70vh', overflowY: 'auto', paddingRight: 4 }}>{newOpen && editData ? renderEditForm(true) : null}</div>
          </Modal>

          {/* 列表 Tab：进行中（未结案）/ 已结案，标签带计数 */}
          <Tabs
            activeKey={tabKey}
            onChange={(key) => { setTabKey(key); setStatusFilter(''); }}
            items={[
              { key: 'ongoing', label: `进行中（${list.filter(t => t.status !== '已结案').length}）` },
              { key: 'closed', label: `已结案（${list.filter(t => t.status === '已结案').length}）` },
            ]}
          />

          {/* 搜索栏：状态筛选仅进行中 Tab 显示（已结案 Tab 无需按状态筛选） */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {tabKey === 'ongoing' && (
              <>
                <span>状态:</span>
                <Select value={statusFilter || undefined} onChange={setStatusFilter} style={{ width: 150 }} allowClear placeholder="全部状态" options={ALL_STATUSES.filter(s => s !== '已结案').map(s => ({ value: s, label: s }))} />
              </>
            )}
            <span>船舶:</span>
            <Input value={vesselFilter} onChange={e => setVesselFilter(e.target.value)} style={{ width: 180 }} placeholder="请输入船舶名称" allowClear />
            <span>客户单位:</span>
            <Input value={customerFilter} onChange={e => setCustomerFilter(e.target.value)} style={{ width: 180 }} placeholder="请输入客户单位" allowClear />
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
            <Button onClick={() => { setVesselFilter(''); setCustomerFilter(''); setStatusFilter(''); }}>重置</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleNew}>新建工单</Button>
          </div>

          {/* 列表 */}
          <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
        </>
      )}

      {/* 维修物料选择弹窗（购物车式，多选） */}
      <MaterialCartModal
        open={materialPickerOpen}
        onCancel={() => setMaterialPickerOpen(false)}
        title="选择维修物料"
        existing={(editData?.materialRefs || []).map(r => { const code = typeof r === 'string' ? r : r.code; const qty = typeof r === 'string' ? 1 : (r.qty || 1); const m = materialInfos.find(x => x.code === code); return m ? { materialId: m.id, qty } : null; }).filter(Boolean)}
        onConfirm={(items) => {
          const refs = items.map(i => { const m = materialInfos.find(x => x.id === i.materialId); return m ? { code: m.code, qty: i.qty || 1 } : null; }).filter(Boolean);
          update('materialRefs', refs);
          setMaterialPickerOpen(false);
          message.success(`已选择 ${refs.length} 种物料`);
        }}
      />
    </Card>
  );
}
