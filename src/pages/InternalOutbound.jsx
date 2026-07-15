import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

const TYPES = ['工具领用', '测试耗材', '样品领用', '内部消耗'];
const RETURN_STATUS = ['未归还', '已归还', '丢失报废'];

export default function InternalOutbound() {
  const [list, setList] = useState(getData('internalOutbounds'));
  const materials = getData('materials');
  const batchCosts = getData('batchCosts');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [items, setItems] = useState([]);
  const typeVal = Form.useWatch('type', form);
  const [search, setSearch] = useState('');

  const filteredList = list.filter(r =>
    !search || r.id.includes(search) || r.dept.includes(search) || r.receiver.includes(search) || r.type.includes(search)
  );

  const save = (d) => { setList(d); setData('internalOutbounds', d); };
  const handleAdd = () => { form.resetFields(); setItems([]); setModalOpen(true); };

  const addMaterial = () => {
    if (typeVal === '工具领用') {
      const bc = prompt('请输入物料条码（低值库物料禁止扫码，手工选择）:');
      if (!bc) return;
      const batch = batchCosts.find(b => b.barcode === bc);
      if (!batch) { message.error('条码不存在'); return; }
      setItems([...items, { barcode: bc, materialId: batch.materialId, materialName: batch.materialName, cost: batch.price, qty: 1, toolId: '' }]);
    } else {
      const matId = prompt('请输入物料编码（低值库手工选择）:');
      if (!matId) return;
      const mat = materials.find(m => m.id === matId);
      if (!mat) { message.error('物料不存在'); return; }
      setItems([...items, { barcode: '', materialId: mat.id, materialName: mat.name, cost: 0, qty: 1, toolId: '' }]);
    }
  };

  const updateItem = (idx, field, val) => { const it = [...items]; it[idx][field] = val; setItems(it); };

  const handleOk = () => {
    form.validateFields().then(v => {
      const totalCost = items.reduce((s, i) => s + i.cost * i.qty, 0);
      const record = {
        id: genId('IO'), dept: v.dept, receiver: v.receiver, type: v.type,
        costSubject: v.costSubject || '', warehouse: '主仓库', totalCost,
        status: '已出库', returnDeadline: v.returnDeadline?.format('YYYY-MM-DD') || '',
        returnStatus: v.returnStatus || '', remark: v.remark || '',
        date: new Date().toLocaleString(), items: [...items],
      };
      save([...list, record]); message.success('领用出库成功'); setModalOpen(false);
    });
  };

  const columns = [
    { title: '领用单号', dataIndex: 'id', width: 120 },
    { title: '领用部门', dataIndex: 'dept', width: 100 },
    { title: '领用人', dataIndex: 'receiver', width: 90 },
    { title: '类型', dataIndex: 'type', width: 100 },
    { title: '成本科目', dataIndex: 'costSubject', width: 120 },
    { title: '总成本', dataIndex: 'totalCost', width: 100, render: v => `¥${v?.toFixed(2)}` },
    { title: '归还期限', dataIndex: 'returnDeadline', width: 110 },
    { title: '归还状态', dataIndex: 'returnStatus', width: 100, render: v => v ? <Tag color={v === '已归还' ? 'green' : v === '丢失报废' ? 'red' : 'orange'}>{v}</Tag> : '-' },
    { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color="green">{v}</Tag> },
    { title: '出库时间', dataIndex: 'date', width: 160 },
  ];

  return (
    <Card title="内部领用出库">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索领用单号/部门/领用人/类型" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 350 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增领用出库</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1300 }} />
      <Modal title="内部领用出库" open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={800}>
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item name="dept" label="领用部门" rules={[{ required: true }]}><Select style={{ width: 150 }} options={['硬件研发', '生产部', '行政部'].map(d => ({ value: d, label: d }))} /></Form.Item>
            <Form.Item name="receiver" label="领用人" rules={[{ required: true }]}><Input style={{ width: 120 }} /></Form.Item>
            <Form.Item name="type" label="领用类型" rules={[{ required: true }]}><Select style={{ width: 150 }} options={TYPES.map(t => ({ value: t, label: t }))} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="costSubject" label="成本科目"><Input style={{ width: 150 }} /></Form.Item>
            {typeVal === '工具领用' && (<><Form.Item name="returnDeadline" label="归还期限"><DatePicker /></Form.Item>
            <Form.Item name="returnStatus" label="归还状态"><Select style={{ width: 120 }} options={RETURN_STATUS.map(r => ({ value: r, label: r }))} /></Form.Item></>)}
          </Space>
          <Form.Item label="领用明细">
            <Button type="dashed" onClick={addMaterial} block>{typeVal === '工具领用' ? '+ 扫码录入物料' : '+ 手工选择物料'}</Button>
            {items.length > 0 && (
              <Table size="small" dataSource={items} pagination={false} style={{ marginTop: 8 }}
                columns={[
                  { title: '条码', dataIndex: 'barcode', width: 130 },
                  { title: '物料名称', dataIndex: 'materialName', width: 120 },
                  { title: '批次成本', dataIndex: 'cost', width: 90, render: v => v ? `¥${v}` : '-' },
                  { title: '数量', width: 100, render: (_, __, i) => <InputNumber min={1} value={items[i].qty} onChange={v => updateItem(i, 'qty', v)} /> },
                  { title: '成本小计', width: 100, render: (_, r) => `¥${(r.cost * r.qty).toFixed(2)}` },
                  { title: '工具资产编号', width: 130, render: (_, __, i) => <Input value={items[i].toolId} onChange={e => updateItem(i, 'toolId', e.target.value)} placeholder="循环工具填" /> },
                  { title: '用途', width: 120, render: (_, __, i) => <Input value={items[i].purpose || ''} onChange={e => updateItem(i, 'purpose', e.target.value)} /> },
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
