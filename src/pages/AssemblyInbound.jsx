import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

export default function AssemblyInbound() {
  const [list, setList] = useState(getData('assemblyInbounds'));
  const materials = getData('materials').filter(m => m.category === '成品' && m.status === '正常');
  const batchCosts = getData('batchCosts');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [parts, setParts] = useState([]);
  const [search, setSearch] = useState('');

  const filteredList = list.filter(r =>
    !search || r.id.includes(search) || r.materialName.includes(search) || r.barcode.includes(search) || r.workOrder.includes(search)
  );

  const save = (d) => { setList(d); setData('assemblyInbounds', d); };

  const handleAdd = () => { form.resetFields(); setParts([]); setModalOpen(true); };

  const addPart = () => {
    const barcode = prompt('请输入配件批次条码（模拟扫码）:');
    if (!barcode) return;
    const batch = batchCosts.find(b => b.barcode === barcode);
    if (!batch) { message.error('条码不存在'); return; }
    if (batch.remainQty <= 0) { message.error('该批次库存不足'); return; }
    setParts([...parts, { barcode: batch.barcode, materialId: batch.materialId, materialName: batch.materialName, cost: batch.price, qty: 1, scrapQty: 0 }]);
  };

  const updatePart = (idx, field, val) => { const p = [...parts]; p[idx][field] = val; setParts(p); };

  const handleOk = () => {
    form.validateFields().then(v => {
      const totalCost = parts.reduce((s, p) => s + p.cost * p.qty, 0);
      const productBarcode = 'FP' + Date.now().toString(36).toUpperCase();
      const record = {
        id: genId('ASM'), workOrder: v.workOrder, type: v.type, warehouse: '主仓库', area: v.area || '良品区',
        materialId: v.materialId, materialName: materials.find(m => m.id === v.materialId)?.name || '',
        version: materials.find(m => m.id === v.materialId)?.version || '',
        team: v.team || '', operator: '当前操作员', qty: v.qty, unitCost: totalCost,
        barcode: productBarcode, status: '已入库', bomRemark: v.bomRemark || '',
        warrantyEnd: v.warrantyEnd || '', remark: v.remark || '',
        date: new Date().toLocaleString(), parts: [...parts],
      };
      save([...list, record]);
      // 扣减配件批次库存
      const bcs = getData('batchCosts');
      parts.forEach(p => {
        const b = bcs.find(x => x.barcode === p.barcode);
        if (b) b.remainQty -= p.qty;
      });
      setData('batchCosts', bcs);
      message.success(`成品入库成功，条码: ${productBarcode}`); setModalOpen(false);
    });
  };

  const columns = [
    { title: '入库单号', dataIndex: 'id', width: 120 },
    { title: '工单编号', dataIndex: 'workOrder', width: 110 },
    { title: '成品名称', dataIndex: 'materialName', width: 130 },
    { title: '版本', dataIndex: 'version', width: 70 },
    { title: '数量', dataIndex: 'qty', width: 70 },
    { title: '单件成本', dataIndex: 'unitCost', width: 110, render: v => `¥${v?.toFixed(2)}` },
    { title: '成品条码', dataIndex: 'barcode', width: 140, render: v => <Tag color="purple">{v}</Tag> },
    { title: '班组', dataIndex: 'team', width: 90 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color="green">{v}</Tag> },
    { title: '入库时间', dataIndex: 'date', width: 160 },
  ];

  return (
    <Card title="装配成品入库">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索入库单号/成品名称/成品条码/工单号" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 380 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增装配入库</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />
      <Modal title="装配成品入库" open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={800}>
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item name="workOrder" label="装配工单编号"><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="materialId" label="成品物料" rules={[{ required: true }]}><Select style={{ width: 200 }} options={materials.map(m => ({ value: m.id, label: `${m.id}-${m.name}` }))} /></Form.Item>
            <Form.Item name="type" label="入库类型" initialValue="成品入库"><Select style={{ width: 120 }} options={['成品入库', '半成品入库'].map(t => ({ value: t, label: t }))} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="qty" label="装配数量" rules={[{ required: true }]}><InputNumber min={1} /></Form.Item>
            <Form.Item name="team" label="装配班组"><Input style={{ width: 120 }} /></Form.Item>
            <Form.Item name="area" label="目标库区" initialValue="良品区"><Select style={{ width: 120 }} options={['良品区', '待检区'].map(a => ({ value: a, label: a }))} /></Form.Item>
          </Space>
          <Form.Item label="配件领用明细">
            <Button type="dashed" onClick={addPart} block>+ 扫码录入配件批次</Button>
            {parts.length > 0 && (
              <Table size="small" dataSource={parts} pagination={false} style={{ marginTop: 8 }}
                columns={[
                  { title: '批次条码', dataIndex: 'barcode', width: 140 },
                  { title: '配件名称', dataIndex: 'materialName', width: 120 },
                  { title: '单件成本', dataIndex: 'cost', width: 90, render: v => `¥${v}` },
                  { title: '领用数量', width: 100, render: (_, __, i) => <InputNumber min={1} value={parts[i].qty} onChange={v => updatePart(i, 'qty', v)} /> },
                  { title: '成本小计', width: 100, render: (_, r) => `¥${(r.cost * r.qty).toFixed(2)}` },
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
