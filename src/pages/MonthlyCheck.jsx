import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

export default function MonthlyCheck() {
  const [list, setList] = useState(getData('monthlyChecks'));
  const materials = getData('materials').filter(m => m.category === '一次性低值耗材');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');

  const filteredList = list.filter(r =>
    !search || r.id.includes(search) || r.month.includes(search) || r.checker.includes(search)
  );

  const save = (d) => { setList(d); setData('monthlyChecks', d); };
  const handleAdd = () => {
    form.resetFields();
    // 自动带出低值品期初数据
    setItems(materials.map(m => ({ materialId: m.id, materialName: m.name, beginQty: Math.floor(Math.random() * 200) + 50, inQty: 0, actualQty: 0 })));
    setModalOpen(true);
  };

  const updateItem = (idx, field, val) => { const it = [...items]; it[idx][field] = val; setItems(it); };

  const handleOk = () => {
    form.validateFields().then(v => {
      const detailItems = items.map(i => {
        const consumeQty = i.beginQty + i.inQty - i.actualQty;
        const lossQty = Math.max(0, (i.beginQty + i.inQty) - i.actualQty - consumeQty);
        return { ...i, consumeQty, avgPrice: 1.5, consumeCost: consumeQty * 1.5, lossQty, lossCost: lossQty * 1.5 };
      });
      const totalConsume = detailItems.reduce((s, i) => s + i.consumeCost, 0);
      const totalLoss = detailItems.reduce((s, i) => s + i.lossCost, 0);
      const record = {
        id: genId('MC'), month: v.month, date: v.date?.format('YYYY-MM-DD'), checker: v.checker,
        area: '低值易耗品库', status: '审批完成', totalConsume, totalLoss,
        remark: v.remark || '', createdAt: new Date().toLocaleString(), items: detailItems,
      };
      save([...list, record]); message.success('盘点单创建成功'); setModalOpen(false);
    });
  };

  const columns = [
    { title: '盘点单号', dataIndex: 'id', width: 120 },
    { title: '盘点月份', dataIndex: 'month', width: 100 },
    { title: '盘点日期', dataIndex: 'date', width: 110 },
    { title: '盘点人', dataIndex: 'checker', width: 90 },
    { title: '库区', dataIndex: 'area', width: 120 },
    { title: '消耗总成本', dataIndex: 'totalConsume', width: 120, render: v => `¥${v?.toFixed(2)}` },
    { title: '损耗成本', dataIndex: 'totalLoss', width: 100, render: v => `¥${v?.toFixed(2)}` },
    { title: '状态', dataIndex: 'status', width: 90, render: v => <Tag color="green">{v}</Tag> },
  ];

  return (
    <Card title="低值易耗品月度盘点">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索盘点单号/月份/盘点人" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 300 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增盘点单</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} />
      <Modal title="月度盘点" open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={900}>
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item name="month" label="盘点月份" rules={[{ required: true }]}><Input style={{ width: 120 }} placeholder="如: 2025-06" /></Form.Item>
            <Form.Item name="date" label="盘点日期" rules={[{ required: true }]}><DatePicker /></Form.Item>
            <Form.Item name="checker" label="盘点人" rules={[{ required: true }]}><Input style={{ width: 120 }} /></Form.Item>
          </Space>
          <Table size="small" dataSource={items} pagination={false} style={{ marginTop: 8 }}
            columns={[
              { title: '物料名称', dataIndex: 'materialName', width: 120 },
              { title: '期初库存', width: 100, render: (_, __, i) => items[i].beginQty },
              { title: '本月入库', width: 100, render: (_, __, i) => <InputNumber min={0} value={items[i].inQty} onChange={v => updateItem(i, 'inQty', v)} /> },
              { title: '实盘数量', width: 100, render: (_, __, i) => <InputNumber min={0} value={items[i].actualQty} onChange={v => updateItem(i, 'actualQty', v)} /> },
              { title: '消耗数量', width: 100, render: (_, __, i) => items[i].beginQty + items[i].inQty - items[i].actualQty },
              { title: '消耗成本', width: 100, render: (_, __, i) => `¥${((items[i].beginQty + items[i].inQty - items[i].actualQty) * 1.5).toFixed(2)}` },
            ]}
          />
          <Form.Item name="remark" label="备注" style={{ marginTop: 12 }}><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
