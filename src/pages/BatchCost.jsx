import { useState } from 'react';
import { Table, Card, Tag, Input, Space } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';
import dayjs from 'dayjs';

export default function BatchCost() {
  const list = getData('batchCosts');
  const [search, setSearch] = useState('');

  const filteredList = list.filter(b =>
    !search || b.barcode.includes(search) || b.materialName.includes(search) || b.materialId.includes(search) || b.supplierName.includes(search) || b.orderId.includes(search)
  );

  const columns = [
    { title: '批次ID', dataIndex: 'id', width: 120 },
    { title: '批次条码', dataIndex: 'barcode', width: 140, render: v => <Tag color="blue">{v}</Tag> },
    { title: '采购单号', dataIndex: 'orderId', width: 120 },
    { title: '物料编码', dataIndex: 'materialId', width: 100 },
    { title: '物料名称', dataIndex: 'materialName', width: 130 },
    { title: '供应商', dataIndex: 'supplierName', width: 150 },
    { title: '采购单价', dataIndex: 'price', width: 100, render: v => `¥${v}` },
    { title: '入库数量', dataIndex: 'goodQty', width: 90 },
    { title: '剩余库存', dataIndex: 'remainQty', width: 90, render: v => <Tag color={v > 0 ? 'green' : 'red'}>{v}</Tag> },
    { title: '批次总成本', dataIndex: 'totalCost', width: 120, render: v => <span style={{ fontWeight: 'bold' }}>¥{v?.toFixed(2)}</span> },
    { title: '入库日期', dataIndex: 'date', width: 110 },
    { title: '库区', dataIndex: 'area', width: 90 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color={v === '良品' ? 'green' : 'red'}>{v}</Tag> },
    { title: '质保到期', dataIndex: 'warrantyEnd', width: 110, render: v => {
      const expired = v && dayjs(v).isBefore(dayjs());
      return <span style={{ color: expired ? 'red' : '#333' }}>{v}</span>;
    }},
  ];

  return (
    <Card title="采购批次入库成本档案">
      <div style={{ marginBottom: 12 }}><Input prefix={<SearchOutlined />} placeholder="搜索批次条码/物料编码/名称/供应商/采购单号" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 400 }} allowClear /></div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1600 }} />
    </Card>
  );
}
