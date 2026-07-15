import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

const TYPES = ['项目装配领用', '施工领用', '邮寄客户', '销售出库'];

export default function SalesOutbound() {
  const [list, setList] = useState(getData('salesOutbounds'));
  const batchCosts = getData('batchCosts');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');

  const filteredList = list.filter(r =>
    !search || r.id.includes(search) || r.customer.includes(search) || r.salesOrderId.includes(search) || r.type.includes(search)
  );

  const save = (d) => { setList(d); setData('salesOutbounds', d); };
  const handleAdd = () => { form.resetFields(); setItems([]); setModalOpen(true); };

  const scanBarcode = () => {
    const bc = prompt('请输入物料/成品条码（模拟扫码）:');
    if (!bc) return;
    const batch = batchCosts.find(b => b.barcode === bc);
    if (!batch) { message.error('条码不存在'); return; }
    if (items.find(i => i.barcode === bc)) { message.error('该条码已添加'); return; }
    setItems([...items, { barcode: bc, batchId: batch.id, materialId: batch.materialId, materialName: batch.materialName, cost: batch.price, qty: 1, sellPrice: 0 }]);
  };

  const updateItem = (idx, field, val) => { const it = [...items]; it[idx][field] = val; setItems(it); };

  const handleOk = () => {
    form.validateFields().then(v => {
      const totalCost = items.reduce((s, i) => s + i.cost * i.qty, 0);
      const totalSales = items.reduce((s, i) => s + i.sellPrice * i.qty, 0);
      const record = {
        id: genId('SO'), salesOrderId: v.salesOrderId || '', projectNo: v.projectNo || '',
        type: v.type, customer: v.customer || '', address: v.address || '', logisticsNo: v.logisticsNo || '',
        warehouse: '主仓库', area: v.area || '良品区', scanStatus: '已扫码出库',
        totalSales, totalTax: totalSales * 0.13, totalCost,
        approver: '审批人', approveTime: new Date().toLocaleString(), approveOpinion: '通过',
        status: '已出库', remark: v.remark || '', date: new Date().toLocaleString(), items: [...items],
      };
      save([...list, record]);
      // 扣减批次库存
      const bcs = getData('batchCosts');
      items.forEach(i => { const b = bcs.find(x => x.barcode === i.barcode); if (b) b.remainQty -= i.qty; });
      setData('batchCosts', bcs);
      message.success('销售出库成功'); setModalOpen(false);
    });
  };

  const columns = [
    { title: '出库单号', dataIndex: 'id', width: 120 },
    { title: '销售单号', dataIndex: 'salesOrderId', width: 120 },
    { title: '类型', dataIndex: 'type', width: 120 },
    { title: '客户', dataIndex: 'customer', width: 120 },
    { title: '销售总额', dataIndex: 'totalSales', width: 120, render: v => <span style={{ fontWeight: 'bold' }}>¥{v?.toFixed(2)}</span> },
    { title: '出库成本', dataIndex: 'totalCost', width: 120, render: v => `¥${v?.toFixed(2)}` },
    { title: '毛利', width: 120, render: (_, r) => `¥${(r.totalSales - r.totalCost)?.toFixed(2)}` },
    { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color="green">{v}</Tag> },
    { title: '出库时间', dataIndex: 'date', width: 160 },
  ];

  return (
    <Card title="销售出库管理">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索出库单号/客户/销售单号/类型" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 350 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增销售出库</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />
      <Modal title="销售出库" open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={900}>
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item name="salesOrderId" label="关联销售单号"><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="projectNo" label="项目编号"><Input style={{ width: 120 }} /></Form.Item>
            <Form.Item name="type" label="出库类型" rules={[{ required: true }]}><Select style={{ width: 150 }} options={TYPES.map(t => ({ value: t, label: t }))} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="customer" label="客户名称"><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="address" label="收件地址"><Input style={{ width: 200 }} /></Form.Item>
            <Form.Item name="logisticsNo" label="物流单号"><Input style={{ width: 150 }} /></Form.Item>
          </Space>
          <Form.Item label="出库明细（扫码录入）">
            <Button type="dashed" onClick={scanBarcode} block>+ 扫码添加物料/成品</Button>
            {items.length > 0 && (
              <Table size="small" dataSource={items} pagination={false} style={{ marginTop: 8 }}
                columns={[
                  { title: '条码', dataIndex: 'barcode', width: 130 },
                  { title: '物料名称', dataIndex: 'materialName', width: 120 },
                  { title: '入库成本(仓库可见)', dataIndex: 'cost', width: 120, render: v => <span style={{ color: '#f5222d' }}>¥{v}</span> },
                  { title: '出库数量', width: 100, render: (_, __, i) => <InputNumber min={1} value={items[i].qty} onChange={v => updateItem(i, 'qty', v)} /> },
                  { title: '成本小计', width: 100, render: (_, r) => `¥${(r.cost * r.qty).toFixed(2)}` },
                  { title: '销售单价', width: 120, render: (_, __, i) => <InputNumber min={0} precision={2} value={items[i].sellPrice} onChange={v => updateItem(i, 'sellPrice', v)} prefix="¥" /> },
                  { title: '销售金额', width: 100, render: (_, r) => `¥${(r.sellPrice * r.qty).toFixed(2)}` },
                ]}
              />
            )}
          </Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
