import { useState } from 'react';
import { Table, Button, Modal, Input, Select, Card, message, Space, Tag, InputNumber, Radio, DatePicker, Popconfirm, Checkbox, Tabs } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

// 分区标题组件
function SectionTitle({ icon, children, extra }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <div style={{ width: 3, height: 16, borderRadius: 2, background: '#1677ff' }} />
      <span style={{ fontSize: 14, fontWeight: 600, color: '#1f1f1f' }}>
        {icon && <span style={{ marginRight: 6 }}>{icon}</span>}
        {children}
      </span>
      <div style={{ flex: 1 }} />
      {extra}
    </div>
  );
}

// 状态流转顺序与颜色
const STATUS_COLORS = {
  '客服处理中': 'blue',
  '工程部处理中': 'gold',
  '维修评估中': 'purple',
  '部门审批中': 'cyan',
  '总经理审批中': 'geekblue',
  '待报价确认': 'orange',
  '待维修执行': 'volcano',
  '已结案': 'green',
};
const ALL_STATUSES = Object.keys(STATUS_COLORS);
const FAULT_LEVELS = ['紧急', '一般', '常规'];
const REPAIR_RESULTS = ['已修复正常运行', '需持续观察', '需二次维修', '设备报废更换'];

export default function Maintenance() {
  const [list, setList] = useState(getData('maintenanceOrders') || []);
  const [nameFilter, setNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeTab, setActiveTab] = useState('form'); // form=工单填报 / list=工单列表
  const [isView, setIsView] = useState(false);

  // 新建空白工单
  const createEmptyOrder = () => ({
    id: genId('MT'),
    orderNo: 'WX' + dayjs().format('YYYYMMDDHHmmss'),
    vesselName: '', customerName: '', reportDate: dayjs().format('YYYY-MM-DD'),
    reportDept: '客服部', reporter: '', productName: '', faultEquipment: '', repairLocation: '',
    repairContact: '', repairPhone: '',
    faultLevel: '一般', faultPhenomenon: '', preCheckRecord: '',
    serviceResult: '', serviceRemark: '', serviceOperator: '', serviceTime: '',
    engResult: '', engRemark: '', engOperator: '', engTime: '',
    planRemote: false, planOnSite: false, planReplace: false, planApplyParts: false, planNote: '',
    materialList: [], repairFeeBudget: 0,
    engSign: '', engSignDate: '', whSign: '', whSignDate: '',
    warrantyStart: '', warrantyEnd: '', inWarranty: '',
    quoteAmount: 0, customerConfirm: '', confirmTime: '',
    deptOpinion: '', deptSigner: '', deptSignDate: '',
    gmOpinion: '', gmSigner: '', gmSignDate: '',
    repairPerson: '', repairTime: '', repairResult: '', usedMaterials: '',
    closeTime: '',
    status: '客服处理中',
    updater: '当前用户', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
  });
  const [editData, setEditData] = useState(createEmptyOrder);

  const users = getData('users') || [];
  const userOptions = users.map(u => u.name);

  // 船舶列表（数据源：销售报价中的船舶），选中后带出客户单位/产品名称/维修联系人/电话
  const allVessels = (getData('salesQuotations') || []).flatMap(q =>
    (q.vessels || []).filter(v => v.vesselName).map(v => ({
      name: v.vesselName,
      customer: q.customerName || '',
      product: v.productName || '',
      contact: q.customerContact || '',
      phone: q.customerPhone || '',
    }))
  );
  const vesselOptions = allVessels.filter((v, i, arr) => arr.findIndex(x => x.name === v.name) === i);

  // 选择船舶：带出客户单位/产品名称/维修联系人/电话（已有值不覆盖）
  const selectVessel = (name) => {
    const v = vesselOptions.find(x => x.name === name);
    if (!v) { update('vesselName', name); return; }
    setEditData({
      ...editData,
      vesselName: name,
      customerName: editData.customerName || v.customer,
      productName: editData.productName || v.product,
      repairContact: editData.repairContact || v.contact,
      repairPhone: editData.repairPhone || v.phone,
    });
  };

  const save = (d) => { setList(d); setData('maintenanceOrders', d); };

  // 更新编辑数据单个字段
  const update = (key, value) => setEditData({ ...editData, [key]: value });

  // 过滤列表（按更新时间倒序）
  const filteredList = list.filter(t => {
    const matchName = !nameFilter || (t.vesselName || '').includes(nameFilter) || (t.customerName || '').includes(nameFilter) || (t.orderNo || '').includes(nameFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchName && matchStatus;
  }).sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''));

  // 新增工单（重置填报页）
  const handleAdd = () => {
    setIsView(false);
    setEditData(createEmptyOrder());
    setActiveTab('form');
  };

  const handleEdit = (record) => {
    setIsView(false);
    setEditData(JSON.parse(JSON.stringify(record)));
    setActiveTab('form');
  };

  const handleView = (record) => {
    setIsView(true);
    setEditData(JSON.parse(JSON.stringify(record)));
    setActiveTab('form');
  };

  const handleDelete = (record) => {
    save(list.filter(t => t.id !== record.id));
    message.success('删除成功');
  };

  // 保存（不改变状态）
  const handleSave = () => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated; else next.push(updated);
    save(next);
    message.success('保存成功');
    setActiveTab('list');
  };

  // 流转：改变状态
  const changeStatus = (newStatus, extra = {}) => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = {
      ...editData, ...extra, status: newStatus,
      updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    if (idx >= 0) next[idx] = updated; else next.push(updated);
    save(next);
    setEditData(updated);
    message.success(`工单已流转：${newStatus}`);
  };

  // ===== 流转操作（按当前状态显示按钮） =====
  // 客服处理中：远程已解决结案 / 转派工程部
  const actServiceClose = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    Modal.confirm({ title: '确认结案', content: '远程已解决，工单将直接结案归档，是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD') }) });
  };
  const actToEngineer = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    Modal.confirm({ title: '确认转派', content: '转派给工程部进行远程处理，是否确认？', onOk: () => changeStatus('工程部处理中') });
  };
  // 工程部处理中：远程已解决结案 / 转线下维修
  const actEngClose = () => {
    if (!editData.engResult) { message.warning('请先填写工程部处理结果'); return; }
    Modal.confirm({ title: '确认结案', content: '工程部远程已解决，工单将直接结案归档，是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD') }) });
  };
  const actToOnsite = () => {
    if (!editData.engResult) { message.warning('请先填写工程部处理结果'); return; }
    Modal.confirm({ title: '确认转线下维修', content: '进入维修评估环节（工程部评估耗材、仓管评估费用），是否确认？', onOk: () => changeStatus('维修评估中') });
  };
  // 维修评估中：提交部门审批
  const actSubmitDept = () => {
    if (!editData.engSign || !editData.engSignDate) { message.warning('请先完成工程部签字和日期'); return; }
    if (!editData.whSign || !editData.whSignDate) { message.warning('请先完成仓管签字和日期'); return; }
    if (!editData.warrantyStart || !editData.warrantyEnd || !editData.inWarranty) { message.warning('请先填写维保期信息并判断是否在维保期内'); return; }
    Modal.confirm({ title: '提交审批', content: '维修评估完成，提交部门审批，是否确认？', onOk: () => changeStatus('部门审批中') });
  };
  // 部门审批中：部门审批通过
  const actDeptPass = () => {
    if (!editData.deptSigner || !editData.deptSignDate) { message.warning('请先完成部门审批签字和日期'); return; }
    Modal.confirm({ title: '部门审批通过', content: '流转至总经理审批，是否确认？', onOk: () => changeStatus('总经理审批中') });
  };
  // 总经理审批中：总经理审批通过 → 按维保期判断去向
  const actGmPass = () => {
    if (!editData.gmSigner || !editData.gmSignDate) { message.warning('请先完成总经理审批签字和日期'); return; }
    if (!editData.inWarranty) { message.warning('请先判断是否在维保期内'); return; }
    const target = editData.inWarranty === 'yes' ? '待维修执行' : '待报价确认';
    const tip = editData.inWarranty === 'yes' ? '在维保期内，直接进入维修执行' : '不在维保期内，流转给销售对客户报价';
    Modal.confirm({ title: '总经理审批通过', content: `${tip}（${target}），是否确认？`, onOk: () => changeStatus(target) });
  };
  // 待报价确认：客户同意 → 待维修执行 / 客户拒绝 → 结案
  const actQuoteAccept = () => {
    if (editData.customerConfirm !== '同意') { message.warning('请先在报价记录中选择"客户确认结果：同意"'); return; }
    Modal.confirm({ title: '客户已同意报价', content: '进入维修执行环节，是否确认？', onOk: () => changeStatus('待维修执行') });
  };
  const actQuoteReject = () => {
    Modal.confirm({ title: '客户拒绝报价', content: '工单将结案（不再维修），是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD') }) });
  };
  // 待维修执行：回填维修结果并结案
  const actRepairDone = () => {
    if (!editData.repairPerson) { message.warning('请填写维修人员'); return; }
    if (!editData.repairTime) { message.warning('请填写维修完成时间'); return; }
    if (!editData.repairResult) { message.warning('请选择维修处理结果'); return; }
    Modal.confirm({ title: '回填维修结果并结案', content: '维修执行完成，工单将结案归档，是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD') }) });
  };

  // 耗材清单操作
  const addMaterialRow = () => {
    update('materialList', [...(editData.materialList || []), { id: genId('M'), name: '', qty: 1, cost: 0 }]);
  };
  const updateMaterialRow = (mid, key, value) => {
    update('materialList', (editData.materialList || []).map(m => m.id === mid ? { ...m, [key]: value } : m));
  };
  const removeMaterialRow = (mid) => {
    update('materialList', (editData.materialList || []).filter(m => m.id !== mid));
  };
  const materialCostTotal = (editData?.materialList || []).reduce((s, m) => s + (Number(m.cost) || 0), 0);

  const columns = [
    { title: '工单编号', dataIndex: 'orderNo', width: 160 },
    { title: '船舶', dataIndex: 'vesselName', width: 130, render: v => v || '-' },
    { title: '客户单位', dataIndex: 'customerName', width: 140 },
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
          <Button type="link" onClick={() => handleEdit(r)}>编辑</Button>
          <Popconfirm title="确认删除该维修工单？" onConfirm={() => handleDelete(r)}>
            <Button type="link" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  // 工单阶段（决定弹窗显示哪些区块，随状态推进逐步解锁）
  // 0 客服处理中：基本信息+故障情况+客服处理
  // 1 工程部处理中：+工程部处理
  // 2 维修评估中：+维修方案与评估+维保信息
  // 3 审批中：+审批签批
  // 4 待报价确认：+报价记录（仅维保期外）
  // 5 待维修执行：+维修执行结果
  // 6 已结案：全部显示
  const stageOf = (status) => {
    if (status === '客服处理中') return 0;
    if (status === '工程部处理中') return 1;
    if (status === '维修评估中') return 2;
    if (status === '部门审批中' || status === '总经理审批中') return 3;
    if (status === '待报价确认') return 4;
    if (status === '待维修执行') return 5;
    return 6;
  };
  const stage = stageOf(editData?.status);

  // 编辑弹窗内：当前状态对应的流转按钮
  const renderFlowButtons = () => {
    const st = editData?.status;
    const btns = [];
    if (st === '客服处理中') {
      btns.push(<Button key="close" danger onClick={actServiceClose}>远程已解决，结案</Button>);
      btns.push(<Button key="toEng" type="primary" onClick={actToEngineer}>转派工程部</Button>);
    } else if (st === '工程部处理中') {
      btns.push(<Button key="close" danger onClick={actEngClose}>远程已解决，结案</Button>);
      btns.push(<Button key="toOnsite" type="primary" onClick={actToOnsite}>转线下维修</Button>);
    } else if (st === '维修评估中') {
      btns.push(<Button key="submit" type="primary" onClick={actSubmitDept}>提交部门审批</Button>);
    } else if (st === '部门审批中') {
      btns.push(<Button key="deptPass" type="primary" onClick={actDeptPass}>部门审批通过</Button>);
    } else if (st === '总经理审批中') {
      btns.push(<Button key="gmPass" type="primary" onClick={actGmPass}>总经理审批通过</Button>);
    } else if (st === '待报价确认') {
      btns.push(<Button key="reject" danger onClick={actQuoteReject}>客户拒绝，结案</Button>);
      btns.push(<Button key="accept" type="primary" onClick={actQuoteAccept}>客户同意，进入维修</Button>);
    } else if (st === '待维修执行') {
      btns.push(<Button key="done" type="primary" onClick={actRepairDone}>回填维修结果，结案</Button>);
    }
    return btns;
  };

  return (
    <Card>
      {/* 页签：工单填报 / 工单列表 */}
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'form', label: '工单填报' },
          { key: 'list', label: `工单列表（${list.length}）` },
        ]}
      />

      {activeTab === 'form' ? (
        <div>
          {editData && (
            <div style={{ maxWidth: 1200 }}>
            {/* 基本信息：船舶第一位，选中带出客户单位/产品名称/维修联系人/电话 */}
            <SectionTitle>基本信息</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>船舶</div><Select showSearch allowClear value={editData.vesselName || undefined} onChange={selectVessel} disabled={isView} style={{ width: '100%' }} placeholder="请选择船舶" options={vesselOptions.map(v => ({ value: v.name, label: v.name }))} /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>产品名称</div><Input value={editData.productName} onChange={e => update('productName', e.target.value)} disabled={isView} placeholder="请输入产品名称" /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>客户单位</div><Input value={editData.customerName} onChange={e => update('customerName', e.target.value)} disabled={isView} placeholder="请输入客户单位" /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维修联系人</div><Input value={editData.repairContact} onChange={e => update('repairContact', e.target.value)} disabled={isView} placeholder="请输入维修联系人" /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>联系电话</div><Input value={editData.repairPhone} onChange={e => update('repairPhone', e.target.value)} disabled={isView} placeholder="请输入联系电话" /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>故障设备</div><Input value={editData.faultEquipment} onChange={e => update('faultEquipment', e.target.value)} disabled={isView} placeholder="请输入故障设备" /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>故障级别</div><Radio.Group value={editData.faultLevel} onChange={e => update('faultLevel', e.target.value)} disabled={isView} options={FAULT_LEVELS.map(l => ({ value: l, label: l }))} /></div>
            </div>

            {/* 故障情况：故障现象在上，远程/前期排查情况在下 */}
            <SectionTitle>故障情况</SectionTitle>
            <div style={{ marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>故障现象</div>
                <Input.TextArea rows={3} value={editData.faultPhenomenon} onChange={e => update('faultPhenomenon', e.target.value)} disabled={isView} placeholder="请描述故障现象" />
              </div>
              <div style={{ marginTop: 12 }}>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>远程/前期排查情况</div>
                <Input.TextArea rows={3} value={editData.preCheckRecord} onChange={e => update('preCheckRecord', e.target.value)} disabled={isView} placeholder="请填写前期排查情况" />
              </div>
            </div>

            {/* 工程部远程处理（转派工程部后显示） */}
            {stage >= 1 && (
              <>
                <SectionTitle>工程部远程处理</SectionTitle>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>处理人</div>
                    <Select showSearch allowClear value={editData.engOperator || undefined} onChange={v => update('engOperator', v)} disabled={isView} style={{ width: '100%' }} placeholder="请选择处理人" options={userOptions.map(u => ({ value: u, label: u }))} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>处理时间</div>
                    <DatePicker showTime value={editData.engTime ? dayjs(editData.engTime) : null} onChange={d => update('engTime', d ? d.format('YYYY-MM-DD HH:mm:ss') : '')} disabled={isView} style={{ width: '100%' }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>处理结果</div>
                    <Radio.Group value={editData.engResult} onChange={e => update('engResult', e.target.value)} disabled={isView} options={[{ value: '已恢复', label: '已恢复' }, { value: '需线下维修', label: '需线下维修' }]} />
                  </div>
                  <div style={{ gridColumn: '1 / 5' }}>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>处理记录</div>
                    <Input.TextArea rows={2} value={editData.engRemark} onChange={e => update('engRemark', e.target.value)} disabled={isView} placeholder="请填写远程处理记录" />
                  </div>
                </div>
              </>
            )}

            {/* 维修方案与评估（转线下维修后显示） */}
            {stage >= 2 && (
              <>
                <SectionTitle>维修方案与评估（工程部评估耗材，仓管评估费用）</SectionTitle>
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', gap: 24, alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 12, color: '#999' }}>维修方案：</span>
                <Checkbox checked={editData.planRemote} onChange={e => update('planRemote', e.target.checked)} disabled={isView}>远程测试维修</Checkbox>
                <Checkbox checked={editData.planOnSite} onChange={e => update('planOnSite', e.target.checked)} disabled={isView}>现场维修</Checkbox>
                <Checkbox checked={editData.planReplace} onChange={e => update('planReplace', e.target.checked)} disabled={isView}>更换部件</Checkbox>
                <Checkbox checked={editData.planApplyParts} onChange={e => update('planApplyParts', e.target.checked)} disabled={isView}>申领备件</Checkbox>
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontSize: 12, color: '#999' }}>方案说明：</span>
                <Input value={editData.planNote} onChange={e => update('planNote', e.target.value)} disabled={isView} placeholder="如：远程调试修复/现场上船维修/更换配件维修" style={{ flex: 1 }} />
              </div>
              <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: 12, color: '#999' }}>耗材清单（工程部评估耗材，仓管评估费用预算）：</span>
                {!isView && <Button size="small" type="dashed" onClick={addMaterialRow}>+ 添加耗材</Button>}
              </div>
              <Table size="small" pagination={false} rowKey="id" dataSource={editData.materialList || []} style={{ marginBottom: 8 }}
                locale={{ emptyText: <span style={{ color: '#c0c4cc', fontSize: 12 }}>暂无耗材</span> }}
                columns={[
                  { title: '耗材名称', dataIndex: 'name', render: (v, r) => isView ? (v || '-') : <Input size="small" value={v} placeholder="请输入耗材名称" onChange={e => updateMaterialRow(r.id, 'name', e.target.value)} /> },
                  { title: '数量', dataIndex: 'qty', width: 100, render: (v, r) => isView ? v : <InputNumber size="small" min={1} value={v} onChange={val => updateMaterialRow(r.id, 'qty', val || 1)} style={{ width: '100%' }} /> },
                  { title: '费用预算（元）', dataIndex: 'cost', width: 140, render: (v, r) => isView ? v : <InputNumber size="small" min={0} precision={2} value={v} onChange={val => updateMaterialRow(r.id, 'cost', val || 0)} style={{ width: '100%' }} /> },
                  ...(isView ? [] : [{ title: '操作', width: 60, align: 'center', render: (_, r) => <Button type="link" size="small" danger onClick={() => removeMaterialRow(r.id)}>删除</Button> }]),
                ]}
                summary={() => (
                  <Table.Summary.Row>
                    <Table.Summary.Cell index={0} colSpan={2}><b>备件费用预算合计</b></Table.Summary.Cell>
                    <Table.Summary.Cell index={2}><b style={{ color: '#1677ff' }}>¥{materialCostTotal.toFixed(2)}</b></Table.Summary.Cell>
                    {!isView && <Table.Summary.Cell index={3} />}
                  </Table.Summary.Row>
                )}
              />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginTop: 12 }}>
                <div>
                  <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维修费用预算（元）</div>
                  <InputNumber size="small" min={0} precision={2} value={editData.repairFeeBudget} onChange={v => update('repairFeeBudget', v || 0)} disabled={isView} style={{ width: '100%' }} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>费用预算总计（元）</div>
                  <Input value={`¥${(materialCostTotal + (Number(editData.repairFeeBudget) || 0)).toFixed(2)}`} disabled style={{ width: '100%' }} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>工程部签字</div>
                  <Select showSearch allowClear value={editData.engSign || undefined} onChange={v => update('engSign', v)} disabled={isView} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>工程部签字日期</div>
                  <DatePicker value={editData.engSignDate ? dayjs(editData.engSignDate) : null} onChange={d => update('engSignDate', d ? d.format('YYYY-MM-DD') : '')} disabled={isView} style={{ width: '100%' }} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>仓管签字</div>
                  <Select showSearch allowClear value={editData.whSign || undefined} onChange={v => update('whSign', v)} disabled={isView} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>仓管签字日期</div>
                  <DatePicker value={editData.whSignDate ? dayjs(editData.whSignDate) : null} onChange={d => update('whSignDate', d ? d.format('YYYY-MM-DD') : '')} disabled={isView} style={{ width: '100%' }} />
                </div>
              </div>
            </div>

            {/* 维保信息 */}
            <SectionTitle>维保信息</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维保期起</div>
                <DatePicker value={editData.warrantyStart ? dayjs(editData.warrantyStart) : null} onChange={d => update('warrantyStart', d ? d.format('YYYY-MM-DD') : '')} disabled={isView} style={{ width: '100%' }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维保期止</div>
                <DatePicker value={editData.warrantyEnd ? dayjs(editData.warrantyEnd) : null} onChange={d => update('warrantyEnd', d ? d.format('YYYY-MM-DD') : '')} disabled={isView} style={{ width: '100%' }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>是否在维保期内</div>
                <Radio.Group value={editData.inWarranty} onChange={e => update('inWarranty', e.target.value)} disabled={isView} options={[{ value: 'yes', label: '在维保期内' }, { value: 'no', label: '不在维保期内' }]} />
              </div>
            </div>
              </>
            )}

            {/* 报价记录（维保期外且待报价确认后显示） */}
            {stage >= 4 && editData.inWarranty === 'no' && (
              <>
                <SectionTitle extra={<Tag color="orange">不在维保期内时填写</Tag>}>报价记录（销售对客户报价）</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>报价金额（元）</div>
                <InputNumber size="small" min={0} precision={2} value={editData.quoteAmount} onChange={v => update('quoteAmount', v || 0)} disabled={isView} style={{ width: '100%' }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>客户确认结果</div>
                <Radio.Group value={editData.customerConfirm} onChange={e => update('customerConfirm', e.target.value)} disabled={isView} options={[{ value: '同意', label: '同意' }, { value: '拒绝', label: '拒绝' }]} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>客户确认时间</div>
                <DatePicker value={editData.confirmTime ? dayjs(editData.confirmTime) : null} onChange={d => update('confirmTime', d ? d.format('YYYY-MM-DD') : '')} disabled={isView} style={{ width: '100%' }} />
              </div>
            </div>
              </>
            )}

            {/* 审批签批（提交审批后显示） */}
            {stage >= 3 && (
              <>
                <SectionTitle>审批签批</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px', marginBottom: 16 }}>
              <div style={{ border: '1px solid #f0f0f0', borderRadius: 6, padding: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>部门审批</div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>审批意见</div>
                <Input.TextArea rows={2} value={editData.deptOpinion} onChange={e => update('deptOpinion', e.target.value)} disabled={isView} placeholder="请输入审批意见" style={{ marginBottom: 8 }} />
                <div style={{ display: 'flex', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>签字</div>
                    <Select showSearch allowClear value={editData.deptSigner || undefined} onChange={v => update('deptSigner', v)} disabled={isView} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>日期</div>
                    <DatePicker value={editData.deptSignDate ? dayjs(editData.deptSignDate) : null} onChange={d => update('deptSignDate', d ? d.format('YYYY-MM-DD') : '')} disabled={isView} style={{ width: '100%' }} />
                  </div>
                </div>
              </div>
              <div style={{ border: '1px solid #f0f0f0', borderRadius: 6, padding: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>总经理审批</div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>审批意见</div>
                <Input.TextArea rows={2} value={editData.gmOpinion} onChange={e => update('gmOpinion', e.target.value)} disabled={isView} placeholder="请输入审批意见" style={{ marginBottom: 8 }} />
                <div style={{ display: 'flex', gap: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>签字</div>
                    <Select showSearch allowClear value={editData.gmSigner || undefined} onChange={v => update('gmSigner', v)} disabled={isView} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>日期</div>
                    <DatePicker value={editData.gmSignDate ? dayjs(editData.gmSignDate) : null} onChange={d => update('gmSignDate', d ? d.format('YYYY-MM-DD') : '')} disabled={isView} style={{ width: '100%' }} />
                  </div>
                </div>
              </div>
            </div>
              </>
            )}

            {/* 维修执行结果（待维修执行后显示） */}
            {stage >= 5 && (
              <>
                <SectionTitle>维修执行结果</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维修人员</div>
                <Select showSearch allowClear value={editData.repairPerson || undefined} onChange={v => update('repairPerson', v)} disabled={isView} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维修完成时间</div>
                <DatePicker value={editData.repairTime ? dayjs(editData.repairTime) : null} onChange={d => update('repairTime', d ? d.format('YYYY-MM-DD') : '')} disabled={isView} style={{ width: '100%' }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维修处理结果</div>
                <Radio.Group value={editData.repairResult} onChange={e => update('repairResult', e.target.value)} disabled={isView} options={REPAIR_RESULTS.map(r => ({ value: r, label: r }))} />
              </div>
              <div style={{ gridColumn: '1 / 5' }}>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>耗材/配件使用明细</div>
                <Input.TextArea rows={2} value={editData.usedMaterials} onChange={e => update('usedMaterials', e.target.value)} disabled={isView} placeholder="请填写实际耗材/配件使用明细" />
              </div>
            </div>
              </>
            )}

            {/* 结案信息 */}
            {editData.status === '已结案' && (
              <>
                <SectionTitle>结案信息</SectionTitle>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>结案时间</div>
                    <Input value={editData.closeTime || '-'} disabled />
                  </div>
                </div>
              </>
            )}

            {/* 底部操作区 */}
            <div style={{ display: 'flex', gap: 8, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              {!isView && renderFlowButtons()}
              <div style={{ flex: 1 }} />
              {!isView && <Button type="primary" onClick={handleSave}>保存</Button>}
              <Button onClick={() => setActiveTab('list')}>{isView ? '返回列表' : '取消'}</Button>
            </div>
            </div>
          )}
        </div>
      ) : (
        <>
          {/* 搜索栏 */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span>工单编号/船舶:</span>
            <Input value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 220 }} placeholder="请输入工单编号或船舶名称" allowClear />
            <span>状态:</span>
            <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 140 }} placeholder="请选择状态" allowClear options={ALL_STATUSES.map(s => ({ value: s, label: s }))} />
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
            <Button onClick={() => { setNameFilter(''); setStatusFilter(''); }}>重置</Button>
          </div>

          {/* 新增按钮 */}
          <div style={{ marginBottom: 12 }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增维修工单</Button>
          </div>

          {/* 列表 */}
          <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
        </>
      )}
    </Card>
  );
}
