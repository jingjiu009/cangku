import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Descriptions } from 'antd';
import { ImportOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

export default function PurchaseInbound() {
  const [list, setList] = useState(getData('purchaseInbounds'));
  const orders = getData('purchaseOrders').filter(o => o.status === '审批通过');
  const [batchCosts, setBatchCosts] = useState(getData('batchCosts'));
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState('');

  const filteredList = list.filter(r =>
    !search || r.id.includes(search) || r.orderId.includes(search) || r.supplierName.includes(search)
  );

  const save = (d) => { setList(d); setData('purchaseInbounds', d); };
  const saveBatch = (d) => { setBatchCosts(d); setData('batchCosts', d); };

  const handleSelectOrder = (orderId) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;
    setSelectedOrder(order);
    setItems(order.items.map(item => ({
      ...item,
      arrivedQty: item.quantity,
      badQty: 0,
      goodQty: item.quantity,
      batchBarcode: '',
      handleType: '合格入库',
    })));
  };

  const updateItem = (idx, field, val) => {
    const newItems = [...items];
    newItems[idx][field] = val;
    if (field === 'arrivedQty' || field === 'badQty') {
      newItems[idx].goodQty = (newItems[idx].arrivedQty || 0) - (newItems[idx].badQty || 0);
    }
    setItems(newItems);
  };

  const handleConfirm = () => {
    if (!selectedOrder) { message.error('请先选择采购单'); return; }
    const inboundId = 'IN' + Date.now().toString(36).toUpperCase();
    const record = {
      id: inboundId, orderId: selectedOrder.id, supplierName: selectedOrder.supplierName,
      date: new Date().toLocaleString(), receiver: '当前仓管', type: '采购入库',
      warehouse: '主仓库', area: '待检区', shelf: '', status: '验收合格入库',
      conclusion: '验收通过', delayMark: '正常', remark: '', items: items.map(i => ({ ...i })),
    };
    save([...list, record]);

    // 生成批次成本档案
    const newBatches = items.filter(i => i.goodQty > 0).map(i => {
      const barcode = 'BC' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substr(2, 3).toUpperCase();
      return {
        id: genId('BAT'), barcode, orderId: selectedOrder.id,
        materialId: i.materialId, materialName: i.materialName,
        supplierId: selectedOrder.supplierId, supplierName: selectedOrder.supplierName,
        price: i.price, goodQty: i.goodQty, remainQty: i.goodQty,
        totalCost: i.goodQty * i.price, date: new Date().toLocaleDateString(),
        warehouse: '主仓库', area: '良品区', shelf: '', status: '良品',
        warrantyEnd: dayjs().add(365, 'day').format('YYYY-MM-DD'), source: '采购入库',
      };
    });
    saveBatch([...batchCosts, ...newBatches]);
    message.success(`入库成功，生成 ${newBatches.length} 个批次条码`); setModalOpen(false);
  };

  const columns = [
    { title: '入库单号', dataIndex: 'id', width: 120 },
    { title: '采购单号', dataIndex: 'orderId', width: 120 },
    { title: '供应商', dataIndex: 'supplierName', width: 160 },
    { title: '验收人', dataIndex: 'receiver', width: 100 },
    { title: '入库日期', dataIndex: 'date', width: 160 },
    { title: '状态', dataIndex: 'status', width: 120, render: v => <Tag color={v === '验收合格入库' ? 'green' : 'red'}>{v}</Tag> },
    { title: '延期标记', dataIndex: 'delayMark', width: 90 },
  ];

  return (
    <Card title="采购入库管理">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索入库单号/采购单号/供应商" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 350 }} allowClear />
        <Button type="primary" icon={<ImportOutlined />} onClick={() => { setModalOpen(true); setSelectedOrder(null); setItems([]); form.resetFields(); }}>新建入库单</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }}
        expandable={{ expandedRowRender: r => (
          <Table size="small" pagination={false} dataSource={r.items}
            columns={[
              { title: '物料', dataIndex: 'materialName' }, { title: '采购数', dataIndex: 'quantity' },
              { title: '到货数', dataIndex: 'arrivedQty' }, { title: '不良数', dataIndex: 'badQty' },
              { title: '良品数', dataIndex: 'goodQty' }, { title: '单价', dataIndex: 'price', render: v => `¥${v}` },
              { title: '批次成本', render: (_, row) => `¥${(row.goodQty * row.price).toFixed(2)}` },
              { title: '处理方式', dataIndex: 'handleType' },
            ]}
          />
        )}}
      />
      <Modal title="采购入库" open={modalOpen} onOk={handleConfirm} onCancel={() => setModalOpen(false)} width={900}>
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item label="选择采购单" required>
              <Select style={{ width: 300 }} placeholder="选择审批通过的采购单" onChange={handleSelectOrder}
                options={orders.map(o => ({ value: o.id, label: `${o.id} - ${o.supplierName}` }))}
              />
            </Form.Item>
            <Form.Item label="验收人"><Input defaultValue="当前仓管" style={{ width: 120 }} /></Form.Item>
          </Space>
          {selectedOrder && (
            <Table size="small" dataSource={items} pagination={false} rowKey="materialId" style={{ marginTop: 12 }}
              columns={[
                { title: '物料', dataIndex: 'materialName', width: 120 },
                { title: '采购数', dataIndex: 'quantity', width: 80 },
                { title: '到货数', width: 100, render: (_, __, idx) => <InputNumber min={0} value={items[idx].arrivedQty} onChange={v => updateItem(idx, 'arrivedQty', v)} /> },
                { title: '不良数', width: 100, render: (_, __, idx) => <InputNumber min={0} value={items[idx].badQty} onChange={v => updateItem(idx, 'badQty', v)} /> },
                { title: '良品数', width: 80, render: (_, __, idx) => items[idx].goodQty },
                { title: '单价(锁定)', dataIndex: 'price', width: 90, render: v => `¥${v}` },
                { title: '处理方式', width: 120, render: (_, __, idx) => <Select size="small" value={items[idx].handleType} onChange={v => updateItem(idx, 'handleType', v)} options={['合格入库', '整批退货', '部分退货'].map(h => ({ value: h, label: h }))} /> },
              ]}
            />
          )}
        </Form>
      </Modal>
    </Card>
  );
}
