import { useState } from 'react';
import { Table, Button, Modal, Input, Card, message, Tag, Radio, DatePicker, InputNumber, Tabs } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import { STATUS_COLORS } from '../utils/maintenanceShared';

// 卡片式区块：muted 只读灰底，active 当前环节高亮
function Section({ title, tag, tagColor, active, muted, children }) {
  return (
    <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, marginBottom: 12, overflow: 'hidden', background: muted ? '#fafafa' : '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderBottom: '1px solid #f0f0f0', background: muted ? '#fafafa' : (active ? '#e6f4ff' : '#fff') }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{title}</span>
        {tag && <Tag color={tagColor || 'default'}>{tag}</Tag>}
        {active && <Tag color="blue" style={{ marginLeft: 'auto' }}>当前可编辑</Tag>}
      </div>
      <div style={{ padding: 12 }}>{children}</div>
    </div>
  );
}

// 维修报价（销售使用）：维保期外的维修工单，销售与客户商定报价总金额后提交审批池（总经理、总经办审批）
export default function RepairQuotation() {
  const [list, setList] = useState(getData('maintenanceOrders') || []);
  const [nameFilter, setNameFilter] = useState('');
  const [activeTab, setActiveTab] = useState('todo');
  const [editData, setEditData] = useState(null);

  const save = (d) => { setList(d); setData('maintenanceOrders', d); };
  const update = (key, value) => setEditData({ ...editData, [key]: value });

  // 仅展示走过报价环节的工单（维保期外）：待维修报价 + 已报价流转后续状态
  const quoteList = list.filter(t => t.status === '待维修报价' || ((t.quoteRequired || t.quoteAmount) && t.status !== '待维修报价'));
  const pendingList = quoteList.filter(t => t.status === '待维修报价');
  const handledList = quoteList.filter(t => t.status !== '待维修报价');

  const baseList = activeTab === 'todo' ? pendingList : handledList;
  const filteredList = baseList.filter(t => {
    return !nameFilter || (t.vesselName || '').includes(nameFilter) || (t.customerName || '').includes(nameFilter) || (t.orderNo || '').includes(nameFilter);
  }).sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''));

  const switchTab = (key) => {
    setActiveTab(key);
    setEditData(null);
  };

  const handleEdit = (record) => {
    setEditData(JSON.parse(JSON.stringify(record)));
  };

  const handleSave = () => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated;
    save(next);
    message.success('保存成功');
    setEditData(null);
  };

  const changeStatus = (newStatus, extra = {}) => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, ...extra, status: newStatus, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated;
    save(next);
    setEditData(updated);
    message.success(`工单已流转：${newStatus}`);
  };

  // ===== 流转操作 =====
  // 客户同意：价格填入工单 → 写入审批池（总经理 → 总经办两级会签）→ 工单「审批中」
  const actQuoteSubmit = () => {
    if (!editData.quoteAmount) { message.warning('请先填写维修报价总金额'); return; }
    if (editData.customerConfirm !== '同意') { message.warning('请先选择客户商量结果「同意」'); return; }
    Modal.confirm({
      title: '提交审批',
      content: `客户已同意报价 ${editData.quoteAmount} 元，提交审批池（总经理、总经办审批），是否确认？`,
      onOk: () => {
        const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
        const updated = {
          ...editData,
          status: '审批中',
          confirmTime: editData.confirmTime || dayjs().format('YYYY-MM-DD'),
          updateTime: now,
        };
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
            { name: '工程部出方案', status: '完成', time: now, user: `工程部：${updated.engOperator || ''}` },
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
  // 客户拒绝：工单直接结案
  const actQuoteReject = () => {
    if (editData.customerConfirm !== '拒绝') { message.warning('请先选择客户商量结果「拒绝」'); return; }
    Modal.confirm({ title: '客户拒绝报价', content: '工单将结案（不再维修），是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD'), confirmTime: editData.confirmTime || dayjs().format('YYYY-MM-DD') }) });
  };

  const columns = [
    { title: '工单编号', dataIndex: 'orderNo', width: 160 },
    { title: '船舶', dataIndex: 'vesselName', width: 130, render: v => v || '-' },
    { title: '客户单位', dataIndex: 'customerName', width: 140 },
    { title: '产品名称', dataIndex: 'productName', width: 170 },
    { title: '故障设备', dataIndex: 'faultEquipment', width: 110 },
    { title: '维修方式', dataIndex: 'engPlans', width: 130, render: v => (v || []).join('、') || '-' },
    { title: '维修费用预估', dataIndex: 'repairCostEstimate', width: 110, align: 'right', render: v => v ? `${v} 元` : '-' },
    { title: '报价金额', dataIndex: 'quoteAmount', width: 100, align: 'right', render: v => v ? `${v} 元` : '-' },
    { title: '当前状态', dataIndex: 'status', width: 120, render: v => <Tag color={STATUS_COLORS[v] || 'default'}>{v}</Tag> },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 90, render: (_, r) => (
        <Button type="link" onClick={() => handleEdit(r)}>{r.status === '待维修报价' ? '报价' : '查看'}</Button>
      ),
    },
  ];

  const st = editData?.status;
  const canEdit = st === '待维修报价';

  return (
    <Card>
      <Tabs
        activeKey={activeTab}
        onChange={switchTab}
        items={[
          { key: 'todo', label: `待报价（${pendingList.length}）` },
          { key: 'done', label: `已报价（${handledList.length}）` },
        ]}
      />

      {editData ? (
        <div style={{ maxWidth: 1200 }}>
          {/* 工单信息（客服登记 + 工程部方案，只读） */}
          <Section title="维修工单信息" tag="只读" tagColor="blue" muted>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>工单编号：</span><span>{editData.orderNo || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>船舶：</span><span>{editData.vesselName || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>客户单位：</span><span>{editData.customerName || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>产品名称：</span><span>{editData.productName || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>故障设备：</span><span>{editData.faultEquipment || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>维修联系人：</span><span>{editData.repairContact || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>联系电话：</span><span>{editData.repairPhone || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>施工队：</span><span>{editData.repairTeam || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>维修方式：</span><span>{(editData.engPlans || []).join('、') || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>维修费用预估：</span><span>{editData.repairCostEstimate ? `${editData.repairCostEstimate} 元` : '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>耗材费用预估：</span><span>{editData.materialCostEstimate ? `${editData.materialCostEstimate} 元` : '-'}</span></div>
              <div style={{ display: 'flex', gap: 6, gridColumn: '1 / 5' }}>
                <span style={{ color: '#8c8c8c', flexShrink: 0 }}>工程部处理说明：</span>
                <span style={{ whiteSpace: 'pre-wrap' }}>{editData.engRemark || '-'}</span>
              </div>
            </div>
          </Section>

          {/* 维修报价（销售填写） */}
          <Section title="维修报价（与客户商定）" active={canEdit}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px 16px' }}>
              <div>
                <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>维修报价总金额（元）</div>
                <InputNumber min={0} precision={2} value={editData.quoteAmount} onChange={v => update('quoteAmount', v || 0)} disabled={!canEdit} style={{ width: '100%' }} placeholder="请输入与客户商定的报价总金额" />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>客户商量结果</div>
                <Radio.Group value={editData.customerConfirm} onChange={e => update('customerConfirm', e.target.value)} disabled={!canEdit} options={[{ value: '同意', label: '同意' }, { value: '拒绝', label: '拒绝' }]} />
              </div>
              <div>
                <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>客户确认时间</div>
                <DatePicker value={editData.confirmTime ? dayjs(editData.confirmTime) : null} onChange={d => update('confirmTime', d ? d.format('YYYY-MM-DD') : '')} disabled={!canEdit} style={{ width: '100%' }} />
              </div>
            </div>
          </Section>

          {/* 审批中提示 */}
          {st === '审批中' && (
            <div style={{ marginBottom: 12, padding: '8px 12px', background: '#f0f5ff', border: '1px solid #adc6ff', borderRadius: 6, fontSize: 12, color: '#1d39c4' }}>
              报价已提交审批池，等待总经理、总经办两级审批；审批通过后进入维修施工环节。
            </div>
          )}

          {/* 底部操作区（吸底） */}
          <div style={{ display: 'flex', gap: 8, marginTop: 16, padding: '12px 0 4px', borderTop: '1px solid #f0f0f0', background: '#fff', position: 'sticky', bottom: 0, zIndex: 10, boxShadow: '0 -2px 8px rgba(0,0,0,0.06)' }}>
            {canEdit && (
              <>
                <Button danger onClick={actQuoteReject}>客户拒绝，结案</Button>
                <Button type="primary" onClick={actQuoteSubmit}>客户同意，提交审批</Button>
              </>
            )}
            <div style={{ flex: 1 }} />
            {canEdit && <Button type="primary" onClick={handleSave}>保存</Button>}
            <Button onClick={() => setEditData(null)}>返回列表</Button>
          </div>
        </div>
      ) : (
        <>
          {/* 搜索栏 */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span>工单编号/船舶:</span>
            <Input value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 220 }} placeholder="请输入工单编号或船舶名称" allowClear />
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
            <Button onClick={() => { setNameFilter(''); }}>重置</Button>
          </div>

          {/* 列表 */}
          <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
        </>
      )}
    </Card>
  );
}
