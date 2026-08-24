import { useState } from 'react';
import { Table, Button, Modal, Input, Select, Card, message, Tag, Radio, DatePicker, Tabs } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData, setData } from '../data/mockData';
import dayjs from 'dayjs';
import { STATUS_COLORS, REPAIR_RESULTS } from '../utils/maintenanceShared';
import { SectionTitle } from '../utils/maintenanceSharedUI';

// 维修施工（工程队使用）：回填实际维修结果，提交后工单直接归档结案
export default function RepairWork() {
  const [list, setList] = useState(getData('maintenanceOrders') || []);
  const [nameFilter, setNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeTab, setActiveTab] = useState('list');
  const [editData, setEditData] = useState(null);

  const users = getData('users') || [];
  const userOptions = users.map(u => u.name);
  const materialInfos = getData('materialInfos') || [];

  const save = (d) => { setList(d); setData('maintenanceOrders', d); };
  const update = (key, value) => setEditData({ ...editData, [key]: value });

  // 施工页面：只显示派单到施工及之后的工单（历史状态「待归档」兼容展示）
  const workStatuses = ['待维修执行', '已结案'];
  const workList = list.filter(t => workStatuses.includes(t.status) || t.status === '待归档');

  const filteredList = workList.filter(t => {
    const matchName = !nameFilter || (t.vesselName || '').includes(nameFilter) || (t.customerName || '').includes(nameFilter) || (t.orderNo || '').includes(nameFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchName && matchStatus;
  }).sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''));

  const handleEdit = (record) => {
    setEditData(JSON.parse(JSON.stringify(record)));
    setActiveTab('form');
  };

  const handleSave = () => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated;
    save(next);
    message.success('保存成功');
    setActiveTab('list');
  };

  // 提交维修结果：待维修执行 → 直接归档结案（已结案）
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
    { title: '工单编号', dataIndex: 'orderNo', width: 160 },
    { title: '船舶', dataIndex: 'vesselName', width: 130, render: v => v || '-' },
    { title: '客户单位', dataIndex: 'customerName', width: 140 },
    { title: '产品名称', dataIndex: 'productName', width: 170 },
    { title: '故障设备', dataIndex: 'faultEquipment', width: 110 },
    { title: '报修日期', dataIndex: 'reportDate', width: 110 },
    { title: '当前状态', dataIndex: 'status', width: 120, render: v => <Tag color={STATUS_COLORS[v] || 'default'}>{v}</Tag> },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 110, render: (_, r) => (
        <Button type="link" onClick={() => handleEdit(r)}>{r.status === '待维修执行' ? '填报' : '查看'}</Button>
      ),
    },
  ];

  const st = editData?.status;
  const canEdit = st === '待维修执行';
  // 关联耗材物料编码 → 名称展示
  const materialRefNames = (editData?.materialRefs || []).map(code => {
    const m = materialInfos.find(x => x.code === code);
    return m ? `${m.name}（${code}）` : code;
  }).join('、');

  return (
    <Card>
      <Tabs
        activeKey={activeTab}
        onChange={setActiveTab}
        items={[
          { key: 'form', label: '维修填报' },
          { key: 'list', label: `施工工单（${workList.length}）` },
        ]}
      />

      {activeTab === 'form' ? (
        editData ? (
          <div style={{ maxWidth: 1200 }}>
            {/* 基本信息（只读） */}
            <SectionTitle extra={<Tag color="blue">客服登记</Tag>}>基本信息</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>船舶</div><Input value={editData.vesselName || '-'} disabled /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>产品名称</div><Input value={editData.productName || '-'} disabled /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>客户单位</div><Input value={editData.customerName || '-'} disabled /></div>
              <div><div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>故障设备</div><Input value={editData.faultEquipment || '-'} disabled /></div>
            </div>

            {/* 故障情况（只读） */}
            <SectionTitle>故障情况</SectionTitle>
            <div style={{ marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>故障现象</div>
                <Input.TextArea rows={2} value={editData.faultPhenomenon || '-'} disabled />
              </div>
            </div>

            {/* 工程部处理方案摘要（只读） */}
            <SectionTitle extra={<Tag color="purple">工程部派单</Tag>}>工程部处理方案</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>处理方案</div>
                <Input value={editData.engPlan || '-'} disabled />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维修方式</div>
                <Input value={(editData.engPlans || []).join('、') || '-'} disabled />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>施工队</div>
                <Input value={editData.repairTeam || '-'} disabled />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>维修费用预估（元）</div>
                <Input value={editData.repairCostEstimate != null ? `¥${Number(editData.repairCostEstimate).toFixed(2)}` : '-'} disabled />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>配件及耗材费用预估（元）</div>
                <Input value={editData.materialCostEstimate != null ? `¥${Number(editData.materialCostEstimate).toFixed(2)}` : '-'} disabled />
              </div>
              <div style={{ gridColumn: '2 / 5' }}>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>关联耗材物料</div>
                <Input value={materialRefNames || '-'} disabled />
              </div>
              <div style={{ gridColumn: '1 / 5' }}>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>处理说明</div>
                <Input.TextArea rows={2} value={editData.engRemark || '-'} disabled />
              </div>
            </div>

            {/* 维修执行结果（工程队填报） */}
            <SectionTitle extra={canEdit && <Tag color="volcano">请填写</Tag>}>维修执行结果</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修人员</div>
                <Select showSearch allowClear value={editData.repairPerson || undefined} onChange={v => update('repairPerson', v)} disabled={!canEdit} style={{ width: '100%' }} placeholder="请选择" options={userOptions.map(u => ({ value: u, label: u }))} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修完成时间</div>
                <DatePicker value={editData.repairTime ? dayjs(editData.repairTime) : null} onChange={d => update('repairTime', d ? d.format('YYYY-MM-DD') : '')} disabled={!canEdit} style={{ width: '100%' }} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修处理结果</div>
                <Radio.Group value={editData.repairResult} onChange={e => update('repairResult', e.target.value)} disabled={!canEdit} options={REPAIR_RESULTS.map(r => ({ value: r, label: r }))} />
              </div>
              <div style={{ gridColumn: '1 / 5' }}>
                <div style={{ fontSize: 12, color: '#999', marginBottom: 4 }}>耗材/配件使用明细</div>
                <Input.TextArea rows={2} value={editData.usedMaterials} onChange={e => update('usedMaterials', e.target.value)} disabled={!canEdit} placeholder="请填写实际耗材/配件使用明细" />
              </div>
            </div>

            {/* 底部操作区 */}
            <div style={{ display: 'flex', gap: 8, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              {canEdit && <Button type="primary" onClick={actSubmitResult}>提交维修结果</Button>}
              <div style={{ flex: 1 }} />
              {canEdit && <Button onClick={handleSave}>保存</Button>}
              <Button onClick={() => setActiveTab('list')}>返回列表</Button>
            </div>
          </div>
        ) : (
          <div style={{ color: '#999', padding: 24 }}>请从施工工单列表中选择工单进行填报</div>
        )
      ) : (
        <>
          {/* 搜索栏 */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span>工单编号/船舶:</span>
            <Input value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 220 }} placeholder="请输入工单编号或船舶名称" allowClear />
            <span>状态:</span>
            <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 140 }} placeholder="请选择状态" allowClear options={workStatuses.map(s => ({ value: s, label: s }))} />
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
            <Button onClick={() => { setNameFilter(''); setStatusFilter(''); }}>重置</Button>
          </div>

          {/* 列表 */}
          <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1300 }} />
        </>
      )}
    </Card>
  );
}
