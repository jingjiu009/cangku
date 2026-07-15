import { useState } from 'react';
import { Table, Card, Tag, Input, Space } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';
import dayjs from 'dayjs';

export default function InventoryLedger() {
  const batchCosts = getData('batchCosts');
  const materials = getData('materials');
  const [search, setSearch] = useState('');

  // 合并批次成本档案为库存台账
  const ledgerData = batchCosts.map(b => {
    const mat = materials.find(m => m.id === b.materialId);
    const ageDays = dayjs().diff(dayjs(b.date), 'day');
    const isStagnant = mat && mat.ageWarnDays > 0 && ageDays > mat.ageWarnDays;
    return {
      ...b, isLowValue: mat?.category === '一次性低值耗材',
      ageDays, isStagnant, stockValue: b.remainQty * b.price,
    };
  }).filter(r => !search || r.materialName.includes(search) || r.barcode.includes(search) || r.materialId.includes(search));

  const columns = [
    { title: '批次ID', dataIndex: 'id', width: 120 },
    { title: '批次条码', dataIndex: 'barcode', width: 140, render: v => <Tag color="blue">{v}</Tag> },
    { title: '物料编码', dataIndex: 'materialId', width: 100 },
    { title: '物料名称', dataIndex: 'materialName', width: 130 },
    { title: '低值品', dataIndex: 'isLowValue', width: 70, render: v => v ? '是' : '否' },
    { title: '供应商', dataIndex: 'supplierName', width: 150 },
    { title: '入库成本', dataIndex: 'price', width: 90, render: v => `¥${v}` },
    { title: '初始数量', dataIndex: 'goodQty', width: 90 },
    { title: '剩余库存', dataIndex: 'remainQty', width: 90, render: v => <Tag color={v > 0 ? 'green' : 'red'}>{v}</Tag> },
    { title: '库存金额', dataIndex: 'stockValue', width: 110, render: v => `¥${v?.toFixed(2)}` },
    { title: '库区', dataIndex: 'area', width: 90 },
    { title: '库龄(天)', dataIndex: 'ageDays', width: 80, render: v => <span style={{ color: v > 90 ? 'red' : '#333' }}>{v}</span> },
    { title: '呆滞', dataIndex: 'isStagnant', width: 70, render: v => v ? <Tag color="red">呆滞</Tag> : <Tag color="green">正常</Tag> },
    { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color={v === '良品' ? 'green' : 'red'}>{v}</Tag> },
    { title: '来源', dataIndex: 'source', width: 90 },
  ];

  const totalValue = ledgerData.reduce((s, r) => s + r.stockValue, 0);
  const stagnantCount = ledgerData.filter(r => r.isStagnant).length;

  return (
    <Card title="库存批次台账" extra={<Space><span style={{ color: '#888' }}>库存总金额: <b style={{ color: '#1890ff' }}>¥{totalValue.toFixed(2)}</b></span><span style={{ color: '#888' }}>呆滞: <b style={{ color: 'red' }}>{stagnantCount}</b> 项</span></Space>}>
      <div style={{ marginBottom: 12 }}><Input prefix={<SearchOutlined />} placeholder="搜索物料名称/编码/条码" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 300 }} allowClear /></div>
      <Table columns={columns} dataSource={ledgerData} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1600 }} />
    </Card>
  );
}
