import { useState } from 'react';
import { Table, Button, Modal, Input, Select, Card, message, Space, Tag, Radio, Popconfirm, Tabs, DatePicker } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData, setData } from '../data/mockData';
import dayjs from 'dayjs';
import { STATUS_COLORS, ALL_STATUSES, FAULT_LEVELS, createEmptyOrder, getVesselOptions } from '../utils/maintenanceShared';
import { SectionTitle } from '../utils/maintenanceSharedUI';

// 故障登记（客服使用）：登记故障信息，远程恢复直接结案（无审批流）；需线下上船维修的发起客服主管审批，通过后流转给工程部
export default function FaultRegistration() {
  const [list, setList] = useState(getData('maintenanceOrders') || []);
  const [nameFilter, setNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeTab, setActiveTab] = useState('list');
  const [isView, setIsView] = useState(false);
  const [editData, setEditData] = useState(null);

  const vesselOptions = getVesselOptions();
  const users = getData('users') || [];
  const userOptions = users.map(u => u.name);

  const save = (d) => { setList(d); setData('maintenanceOrders', d); };
  const update = (key, value) => setEditData({ ...editData, [key]: value });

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

  const filteredList = list.filter(t => {
    const matchName = !nameFilter || (t.vesselName || '').includes(nameFilter) || (t.customerName || '').includes(nameFilter) || (t.orderNo || '').includes(nameFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchName && matchStatus;
  }).sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''));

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

  const handleSave = () => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated; else next.push(updated);
    save(next);
    message.success('保存成功');
    setEditData(null);
    setActiveTab('list');
  };

  // 切换到新建工单 TAB：无在编辑的工单时直接展示空白表单
  const handleTabChange = (key) => {
    setActiveTab(key);
    if (key === 'form' && !editData) {
      setIsView(false);
      setEditData(createEmptyOrder());
    }
  };
  const backToList = () => {
    setEditData(null);
    setIsView(false);
    setActiveTab('list');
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

  // 客服处理中：远程恢复结案（无审批流）/ 需线下上船维修发起客服主管审批
  const actServiceClose = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    Modal.confirm({ title: '确认结案', content: '远程已恢复，无需审批流，工单将直接结案归档，是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD') }) });
  };
  const actToSupervisor = () => {
    if (!editData.vesselName) { message.warning('请先选择船舶'); return; }
    Modal.confirm({ title: '发起审批', content: '需线下上船维修，提交客服主管审批，是否确认？', onOk: () => { changeStatus('客服主管审批中'); backToList(); } });
  };
  // 客服主管审批中：通过 → 工程部处理中 / 驳回 → 退回客服处理中
  const actSupervisorPass = () => {
    if (!editData.supervisorSigner || !editData.supervisorSignDate) { message.warning('请先完成客服主管签字和日期'); return; }
    Modal.confirm({ title: '主管审批通过', content: '流转给工程部审批并出具维修方案，是否确认？', onOk: () => { changeStatus('工程部处理中'); backToList(); } });
  };
  const actSupervisorReject = () => {
    Modal.confirm({ title: '主管驳回', content: '工单将退回客服处理环节，是否确认？', onOk: () => changeStatus('客服处理中') });
  };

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
          {(r.status === '客服处理中' || r.status === '客服主管审批中') && <Button type="link" onClick={() => handleEdit(r)}>编辑</Button>}
          <Popconfirm title="确认删除该维修工单？" onConfirm={() => handleDelete(r)}>
            <Button type="link" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <Tabs
        activeKey={activeTab}
        onChange={handleTabChange}
        items={[
          { key: 'form', label: '新建工单' },
          { key: 'list', label: `工单列表（${list.length}）` },
        ]}
      />

      {activeTab === 'form' ? (
        editData && (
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

            {/* 故障情况 */}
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

            {/* 客服主管审批（需线下上船维修时，由客服主管签字审批） */}
            {(editData.status === '客服主管审批中' || (editData.supervisorSigner && editData.status !== '客服处理中')) && (
              <>
                <SectionTitle>客服主管审批</SectionTitle>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>审批意见</div>
                    <Input.TextArea rows={2} value={editData.supervisorOpinion} onChange={e => update('supervisorOpinion', e.target.value)} disabled={isView || editData.status !== '客服主管审批中'} placeholder="请输入审批意见" />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>主管签字</div>
                    <Select showSearch allowClear value={editData.supervisorSigner || undefined} onChange={v => update('supervisorSigner', v)} disabled={isView || editData.status !== '客服主管审批中'} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>日期</div>
                    <DatePicker value={editData.supervisorSignDate ? dayjs(editData.supervisorSignDate) : null} onChange={d => update('supervisorSignDate', d ? d.format('YYYY-MM-DD') : '')} disabled={isView || editData.status !== '客服主管审批中'} style={{ width: '100%' }} />
                  </div>
                </div>
              </>
            )}

            {/* 底部操作区：仅新登记/客服处理中/客服主管审批中的工单可保存和流转 */}
            <div style={{ display: 'flex', gap: 8, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              {!isView && editData.status === '客服处理中' && (
                <>
                  <Button danger onClick={actServiceClose}>远程恢复，结案</Button>
                  <Button type="primary" onClick={actToSupervisor}>需线下上船维修，发起审批</Button>
                </>
              )}
              {!isView && editData.status === '客服主管审批中' && (
                <>
                  <Button danger onClick={actSupervisorReject}>主管驳回</Button>
                  <Button type="primary" onClick={actSupervisorPass}>主管审批通过</Button>
                </>
              )}
              <div style={{ flex: 1 }} />
              {!isView && <Button type="primary" onClick={handleSave}>保存</Button>}
              <Button onClick={backToList}>{isView ? '返回列表' : '取消'}</Button>
            </div>
          </div>
        )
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

          {/* 列表 */}
          <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
        </>
      )}
    </Card>
  );
}
