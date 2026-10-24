import { useMemo, useState } from 'react';
import { Card, Table, Button, Switch, message } from 'antd';
import { FieldTimeOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';
import { VesselOpsFormModal, VesselOpsViewModal } from './VesselOperatingTime';

// 船舶信息页（参照船管易船舶列表）：船舶清单 + 「船舶营运时间设置」直接进表单 + 行内「营运时间」只读弹窗
export default function VesselInfo() {
  // 船舶状态为原型演示，仅组件内维护
  const [statusMap, setStatusMap] = useState({});
  const [formOpen, setFormOpen] = useState(false);
  const [opsViewVessel, setOpsViewVessel] = useState(null);

  // 船舶来源：销售报价中的船舶（按名称去重）
  const vessels = useMemo(() => {
    const seen = new Set();
    const arr = [];
    (getData('salesQuotations') || []).forEach(q => {
      (q.vessels || []).forEach(v => {
        if (v.vesselName && !seen.has(v.vesselName)) {
          seen.add(v.vesselName);
          arr.push({ key: v.vesselName, company: q.customerName || '—', name: v.vesselName, mmsi: v.mmsi || '' });
        }
      });
    });
    return arr;
  }, []);

  const dash = () => '—';
  const columns = [
    { title: '序号', width: 60, align: 'center', render: (_, __, i) => i + 1 },
    { title: '船舶单位', dataIndex: 'company', width: 200, ellipsis: true },
    { title: '船舶名称', dataIndex: 'name', width: 160, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
    { title: '船舶别名', width: 110, render: dash },
    {
      title: '船舶状态', width: 90, align: 'center',
      render: (_, r) => (
        <Switch
          size="small"
          checked={statusMap[r.key] !== '停用'}
          onChange={(checked) => setStatusMap(m => ({ ...m, [r.key]: checked ? '启用' : '停用' }))}
        />
      ),
    },
    { title: '船舶识别码', width: 110, render: dash },
    { title: 'IMO', width: 100, render: dash },
    { title: '呼号', width: 100, render: dash },
    { title: 'MMSI', dataIndex: 'mmsi', width: 110, render: v => v || '—' },
    { title: '备注', render: dash },
    {
      title: '营运时间', width: 100, align: 'center',
      render: (_, r) => (
        <Button type="link" size="small" style={{ padding: 0 }} icon={<FieldTimeOutlined />} onClick={() => setOpsViewVessel(r.name)}>营运时间</Button>
      ),
    },
    {
      title: '操作', width: 170, align: 'center', fixed: 'right',
      render: (_, r) => (
        <span style={{ display: 'inline-flex', gap: 12 }}>
          <Button type="link" size="small" style={{ padding: 0 }} onClick={() => message.info(`船端设备（原型演示）：${r.name}`)}>船端设备</Button>
          <Button type="link" size="small" style={{ padding: 0 }} onClick={() => message.info(`修改（原型演示）：${r.name}`)}>修改</Button>
          <Button type="link" size="small" danger style={{ padding: 0 }} onClick={() => message.info(`删除（原型演示）：${r.name}`)}>删除</Button>
        </span>
      ),
    },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 12 }}>
        <Button type="primary" onClick={() => setFormOpen(true)}>船舶营运时间设置</Button>
      </div>

      <Table
        columns={columns} dataSource={vessels} rowKey="key"
        scroll={{ x: 1300 }}
        pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
      />

      {/* 新增营运设置（直接进表单） */}
      <VesselOpsFormModal open={formOpen} onCancel={() => setFormOpen(false)} onSaved={() => setFormOpen(false)} />

      {/* 本船营运时间弹窗（展示 + 同弹窗内直接修改） */}
      <VesselOpsViewModal open={!!opsViewVessel} vesselName={opsViewVessel || ''} onClose={() => setOpsViewVessel(null)} />
    </Card>
  );
}
