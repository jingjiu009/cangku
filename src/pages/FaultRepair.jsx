import { useState } from 'react';
import { Table, Button, Modal, Input, Select, Card, message, Space, Tag, Radio, Popconfirm, InputNumber, DatePicker } from 'antd';
import { SearchOutlined, PlusOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import { STATUS_COLORS, ALL_STATUSES, FAULT_LEVELS, INSTALL_METHODS, REPAIR_RESULTS, createEmptyOrder, getVesselOptions, warrantyInfo, stageOf } from '../utils/maintenanceShared';
import MaterialCartModal from '../components/MaterialCartModal';

// 施工队固定选项（占位，后续可替换为实际名单）
const REPAIR_TEAMS = ['工程队一', '工程队二', '工程队三'];

// 状态色 → 十六进制（统计卡片用，与列表状态 Tag 颜色呼应）
const STATUS_HEX = { blue: '#1677ff', purple: '#722ed1', gold: '#faad14', orange: '#fa8c16', geekblue: '#2f54eb', volcano: '#fa541c', green: '#52c41a' };

// 卡片式区块：muted 只读灰底，active 当前环节高亮
function Section({ title, tag, tagColor, active, muted, hideTags, children }) {
  return (
    <div style={{ border: '1px solid #f0f0f0', borderRadius: 10, marginBottom: 12, overflow: 'hidden', background: muted ? '#fafafa' : '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderBottom: '1px solid #f0f0f0', background: muted ? '#fafafa' : (active ? '#e6f4ff' : '#fff') }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{title}</span>
        {!hideTags && tag && <Tag color={tagColor || 'default'}>{tag}</Tag>}
        {!hideTags && active && <Tag color="blue" style={{ marginLeft: 'auto' }}>当前可编辑</Tag>}
      </div>
      <div style={{ padding: 12 }}>{children}</div>
    </div>
  );
}

// 只读字段同行展示
function Field({ label, children, span }) {
  return (
    <div style={{ display: 'flex', gap: 6, ...(span ? { gridColumn: span } : {}) }}>
      <span style={{ color: '#8c8c8c', flexShrink: 0 }}>{label}：</span>
      <span style={{ whiteSpace: 'pre-wrap' }}>{children}</span>
    </div>
  );
}

// 故障报修（统一工单页）：所有角色看同一张维修单，区块随工单状态逐步解锁，当前环节对应区块可编辑，底部按钮随状态变化
// 流程：客服处理中 → 客服主管审批中 →（航易安装：工程部处理中）→（维保期内：审批中 / 维保期外：待维修报价→审批中）→ 维修中 → 已结案
export default function FaultRepair() {
  const [list, setList] = useState(getData('maintenanceOrders') || []);
  const [vesselFilter, setVesselFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [editData, setEditData] = useState(null);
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

  // ===== 列表筛选：状态卡片 + 船舶/客户单位过滤 =====
  const filteredList = list.filter(t => {
    const matchVessel = !vesselFilter || (t.vesselName || '').includes(vesselFilter);
    const matchCustomer = !customerFilter || (t.customerName || '').includes(customerFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchVessel && matchCustomer && matchStatus;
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
      Modal.confirm({ title: '主管驳回', content: '工单将退回客服处理环节，是否确认？', onOk: () => changeStatus('客服处理中') });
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
      Modal.confirm({ title: '主管审批通过', content: '航易安装，流转给工程部确定工程队并评估维修费用，是否确认？', onOk: () => { changeStatus('工程部处理中'); backToList(); } });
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
      Modal.confirm({ title: '提交审批', content: '在维保期内，直接提交审批池（总经理、总经办审批），是否确认？', onOk: () => submitEngToApprovalPool() });
    } else {
      Modal.confirm({ title: '提交审批', content: '不在维保期内，先流转给销售与客户商定维修报价，报价确认后提交审批池，是否确认？', onOk: () => changeStatus('待维修报价', { quoteRequired: true }) });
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
          <Button type="link" onClick={() => (r.status === '已结案' ? handleView(r) : handleEdit(r))}>{r.status === '已结案' ? '查看' : '处理'}</Button>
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
  const canEng = !isView && (st === '工程部处理中' || st === '维修评估中');
  const canQuote = !isView && st === '待维修报价';
  const canWork = !isView && st === '维修中';

  // 新建弹窗保存：校验船舶必选，保存后关闭弹窗回列表（后续流转从列表点进工单操作）
  const handleNewSave = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    const next = [...list, { ...editData, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') }];
    save(next);
    message.success('保存成功');
    setNewOpen(false); setEditData(null);
  };

  // 编辑表单内容（页面编辑视图与新建弹窗共用）：区块随状态逐步解锁，当前环节对应区块可编辑；hideTags 时隐藏区块旁的角色/提示标签（新建弹窗用）
  const materialRows = (editData?.materialRefs || []).map(code => materialInfos.find(m => m.code === code) || { code });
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
      ]}
    />
  );

  const renderEditForm = (hideTags = false) => (
    <>
      {/* 基本信息：客服处理中可编辑，其余环节只读 */}
          <Section title="基本信息" tag="客服登记" tagColor="blue" active={canCS} muted={!canCS} hideTags={hideTags}>
            {canCS ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>船舶</div><Select showSearch allowClear value={editData.vesselName || undefined} onChange={selectVessel} style={{ width: '100%' }} placeholder="请选择船舶" options={vesselOptions.map(v => ({ value: v.name, label: v.name }))} /></div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>产品名称</div><Input value={editData.productName} onChange={e => update('productName', e.target.value)} placeholder="请输入产品名称" /></div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>客户单位</div><Input value={editData.customerName} onChange={e => update('customerName', e.target.value)} placeholder="请输入客户单位" /></div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>维修联系人</div><Input value={editData.repairContact} onChange={e => update('repairContact', e.target.value)} placeholder="请输入维修联系人" /></div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>联系电话</div><Input value={editData.repairPhone} onChange={e => update('repairPhone', e.target.value)} placeholder="请输入联系电话" /></div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>故障设备</div><Input value={editData.faultEquipment} onChange={e => update('faultEquipment', e.target.value)} placeholder="请输入故障设备" /></div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>故障级别</div><Radio.Group value={editData.faultLevel} onChange={e => update('faultLevel', e.target.value)} options={FAULT_LEVELS.map(l => ({ value: l, label: l }))} /></div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>安装时间（自动带出）</div><Input value={editData.installTime || '-'} disabled /></div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>质保期（月，自动带出）</div><Input value={editData.warrantyMonths || '-'} disabled /></div>
                <div>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>维保状态（自动推算）</div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 32 }}>
                    <span style={{ fontSize: 13 }}>{wExpire ? `到期 ${wExpire}` : '-'}</span>
                    {wInWarranty === true && <Tag color="green">维保期内</Tag>}
                    {wInWarranty === false && <Tag color="orange">维保期外</Tag>}
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
                <Field label="工单编号">{editData.orderNo || '-'}</Field>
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
          <Section title="故障情况" tag="客服登记" tagColor="blue" active={canCS} muted={!canCS} hideTags={hideTags}>
            {canCS ? (
              <div>
                <div><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>故障现象</div><Input.TextArea rows={1} value={editData.faultPhenomenon} onChange={e => update('faultPhenomenon', e.target.value)} placeholder="请描述故障现象" /></div>
                <div style={{ marginTop: 12 }}><div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>远程/前期排查情况</div><Input.TextArea rows={1} value={editData.preCheckRecord} onChange={e => update('preCheckRecord', e.target.value)} placeholder="请填写前期排查情况" /></div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '6px 16px' }}>
                <Field label="故障现象">{editData.faultPhenomenon || '-'}</Field>
                <Field label="远程/前期排查情况">{editData.preCheckRecord || '-'}</Field>
              </div>
            )}
          </Section>

          {/* 拟定维修方案：先选远程调试恢复/现场上船维修，选现场上船维修后才展示安装方式/维修物料 */}
          <Section title="拟定维修方案" tag="客服登记" tagColor="blue" active={canCS} muted={!canCS} hideTags={hideTags}>
            {canCS ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修方案</div>
                  <Radio.Group value={editData.engPlan} onChange={e => update('engPlan', e.target.value)} options={[{ value: '远程调试恢复', label: '远程调试恢复' }, { value: '现场上船维修', label: '现场上船维修' }]} />
                </div>
                {editData.engPlan === '现场上船维修' && (
                  <>
                    <div>
                      <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>安装方式</div>
                      <Radio.Group value={editData.installMethod} onChange={e => update('installMethod', e.target.value)} options={INSTALL_METHODS.map(m => ({ value: m, label: m }))} />
                    </div>
                    <div style={{ gridColumn: '3 / 5' }}>
                      <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>维修物料</div>
                      <Button icon={<PlusOutlined />} onClick={() => setMaterialPickerOpen(true)}>选择物料</Button>
                      <span style={{ marginLeft: 12, fontSize: 12, color: '#595959' }}>已选 {(editData.materialRefs || []).length} 项</span>
                    </div>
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

          {/* 客服主管审批 */}
          {(canSupervisor || editData.supervisorResult || editData.supervisorOpinion) && (
            <Section title="客服主管审批" active={canSupervisor} muted={!canSupervisor} hideTags={hideTags}>
              {canSupervisor ? (
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 4 }}>
                    <div style={{ fontSize: 12, color: '#595959' }}>审批意见</div>
                    <Radio.Group size="small" value={editData.supervisorResult} onChange={e => update('supervisorResult', e.target.value)} options={[{ value: '同意', label: '同意' }, { value: '驳回', label: '驳回' }]} />
                  </div>
                  <Input.TextArea rows={3} value={editData.supervisorOpinion} onChange={e => update('supervisorOpinion', e.target.value)} placeholder="请输入审批意见" />
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
                  <Field label="审批结果">{editData.supervisorResult || '-'}</Field>
                  <Field label="审批意见" span="2 / 5">{editData.supervisorOpinion || '-'}</Field>
                </div>
              )}
            </Section>
          )}

          {/* 工程部处理（仅航易安装工单经过） */}
          {editData.installMethod === '航易安装' && stage >= 2 && (
            <Section title="工程部处理" active={canEng} muted={!canEng} hideTags={hideTags}>
              {canEng ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>施工队</div>
                    <Select showSearch allowClear value={editData.repairTeam || undefined} onChange={v => update('repairTeam', v)} style={{ width: '100%' }} placeholder="请选择施工队" options={REPAIR_TEAMS.map(t => ({ value: t, label: t }))} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修费用预估（元）</div>
                    <InputNumber min={0} precision={2} value={editData.repairCostEstimate} onChange={v => update('repairCostEstimate', v || 0)} style={{ width: '100%' }} />
                  </div>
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
                <div style={{ maxWidth: 360 }}>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修报价总金额（元）</div>
                  <InputNumber min={0} precision={2} value={editData.quoteAmount} onChange={v => update('quoteAmount', v || 0)} style={{ width: '100%' }} placeholder="请输入与客户商定的报价总金额" />
                </div>
              ) : (
                <Field label="维修报价总金额">{editData.quoteAmount ? `${editData.quoteAmount} 元` : '-'}</Field>
              )}
            </Section>
          )}

          {/* 维修执行结果（施工环节） */}
          {stage >= 4 && (
            <Section title="维修执行结果" tag="工程队填报" tagColor="volcano" active={canWork} muted={!canWork} hideTags={hideTags}>
              {canWork ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修人员</div>
                    <Select showSearch allowClear value={editData.repairPerson || undefined} onChange={v => update('repairPerson', v)} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修完成时间</div>
                    <DatePicker value={editData.repairTime ? dayjs(editData.repairTime) : null} onChange={d => update('repairTime', d ? d.format('YYYY-MM-DD') : '')} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修处理结果</div>
                    <Radio.Group value={editData.repairResult} onChange={e => update('repairResult', e.target.value)} options={REPAIR_RESULTS.map(r => ({ value: r, label: r }))} />
                  </div>
                  <div style={{ gridColumn: '1 / 5' }}>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>耗材/配件使用明细</div>
                    <Input.TextArea rows={2} value={editData.usedMaterials} onChange={e => update('usedMaterials', e.target.value)} placeholder="请填写实际耗材/配件使用明细" />
                  </div>
                </div>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
                  <Field label="维修人员">{editData.repairPerson || '-'}</Field>
                  <Field label="维修完成时间">{editData.repairTime || '-'}</Field>
                  <Field label="维修处理结果">{editData.repairResult || '-'}</Field>
                  <Field label="结案时间">{editData.closeTime || '-'}</Field>
                  <Field label="耗材/配件使用明细" span="1 / 5">{editData.usedMaterials || '-'}</Field>
                </div>
              )}
            </Section>
          )}

          {/* 状态提示 */}
          {st === '待维修报价' && !canQuote && (
            <div style={{ marginBottom: 12, padding: '8px 12px', background: '#fff7e6', border: '1px solid #ffd591', borderRadius: 6, fontSize: 12, color: '#ad6800' }}>
              工单不在维保期内，等待销售与客户商定维修报价；报价确认后提交审批池（总经理、总经办审批）。
            </div>
          )}
          {st === '审批中' && (
            <div style={{ marginBottom: 12, padding: '8px 12px', background: '#f0f5ff', border: '1px solid #adc6ff', borderRadius: 6, fontSize: 12, color: '#1d39c4' }}>
              工单已提交审批池，等待总经理、总经办两级审批；审批通过后进入维修施工环节，请到「审批池」页面处理。
            </div>
          )}
          {st === '维修中' && !canWork && (
            <div style={{ marginBottom: 12, padding: '8px 12px', background: '#fff7e6', border: '1px solid #ffd591', borderRadius: 6, fontSize: 12, color: '#ad6800' }}>
              工单已派单给施工队{editData.repairTeam ? `【${editData.repairTeam}】` : ''}，等待回填维修结果，提交后工单将直接结案。
            </div>
          )}
    </>
  );

  return (
    <Card>
      {editData && !newOpen ? (
        <div style={{ maxWidth: 1200 }}>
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
            {!isView && st === '维修中' && <Button type="primary" onClick={actSubmitResult}>提交维修结果</Button>}
            <div style={{ flex: 1 }} />
            {!isView && (canCS || canEng || canQuote || canWork) && <Button onClick={handleSave}>保存</Button>}
            <Button onClick={backToList}>返回列表</Button>
          </div>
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
            footer={<><Button onClick={() => { setNewOpen(false); setEditData(null); }}>取消</Button><Button type="primary" onClick={handleNewSave}>保存</Button></>}
          >
            <div style={{ maxHeight: '70vh', overflowY: 'auto', paddingRight: 4 }}>{newOpen && editData ? renderEditForm(true) : null}</div>
          </Modal>

          {/* 状态统计卡片：每张卡片是一个待办抽屉，点击即筛选 */}
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
            {['全部', ...ALL_STATUSES].map(s => {
              const isAll = s === '全部';
              const count = isAll ? list.length : list.filter(t => t.status === s).length;
              const selected = isAll ? statusFilter === '' : statusFilter === s;
              const hex = isAll ? '#595959' : (STATUS_HEX[STATUS_COLORS[s]] || '#8c8c8c');
              return (
                <div
                  key={s}
                  onClick={() => setStatusFilter(isAll ? '' : s)}
                  style={{
                    flex: '1 1 0', minWidth: 120, padding: '8px 16px', borderRadius: 10, cursor: 'pointer',
                    border: `1px solid ${selected ? hex : '#f0f0f0'}`,
                    background: selected ? `${hex}10` : '#fff',
                    transition: 'all 0.2s',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#8c8c8c' }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: hex, flexShrink: 0 }} />
                    {s}
                  </div>
                  <div style={{ fontSize: 22, fontWeight: 600, color: hex, lineHeight: '32px' }}>{count}</div>
                </div>
              );
            })}
          </div>

          {/* 搜索栏 */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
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
        hideQty
        existing={(editData?.materialRefs || []).map(code => { const m = materialInfos.find(x => x.code === code); return m ? { materialId: m.id, qty: 1 } : null; }).filter(Boolean)}
        onConfirm={(items) => {
          const codes = items.map(i => materialInfos.find(m => m.id === i.materialId)?.code).filter(Boolean);
          update('materialRefs', codes);
          setMaterialPickerOpen(false);
          message.success(`已选择 ${codes.length} 项物料`);
        }}
      />
    </Card>
  );
}
