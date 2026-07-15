import { useState } from 'react';
import { Table, Button, Modal, Form, Select, DatePicker, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

const STATUS = ['在库', '领用中', '丢失', '报废'];

export default function ToolAsset() {
  const [list, setList] = useState(getData('toolAssets'));
  const materials = getData('materials').filter(m => m.category === '循环工具');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [search, setSearch] = useState('');

  const filteredList = list.filter(t =>
    !search || t.toolName.includes(search) || t.id.includes(search) || t.status.includes(search) || t.dept.includes(search)
  );

  const save = (d) => { setList(d); setData('toolAssets', d); };
  const handleAdd = () => { form.resetFields(); setModalOpen(true); };

  const handleOk = () => {
    form.validateFields().then(v => {
      const mat = materials.find(m => m.id === v.materialId);
      const record = {
        id: genId('TA'), materialId: v.materialId, toolName: mat?.name || '',
        purchaseBatch: v.purchaseBatch || '', purchaseCost: v.purchaseCost || 0,
        receiver: v.receiver || '', dept: v.dept || '',
        receiveDate: v.receiveDate?.format('YYYY-MM-DD') || '',
        expectReturnDate: v.expectReturnDate?.format('YYYY-MM-DD') || '',
        status: '在库', scrapDate: '', scrapCost: 0, projectNo: '', remark: v.remark || '',
      };
      save([...list, record]); message.success('工具登记成功'); setModalOpen(false);
    });
  };

  const changeStatus = (id, status) => {
    save(list.map(t => t.id === id ? { ...t, status, scrapDate: status === '报废' ? new Date().toLocaleDateString() : t.scrapDate } : t));
    message.success(`状态已更新为${status}`);
  };

  const columns = [
    { title: '工具编号', dataIndex: 'id', width: 120 },
    { title: '工具名称', dataIndex: 'toolName', width: 130 },
    { title: '采购成本', dataIndex: 'purchaseCost', width: 100, render: v => `¥${v}` },
    { title: '领用人', dataIndex: 'receiver', width: 90 },
    { title: '领用部门', dataIndex: 'dept', width: 100 },
    { title: '领用日期', dataIndex: 'receiveDate', width: 110 },
    { title: '预计归还', dataIndex: 'expectReturnDate', width: 110 },
    { title: '状态', dataIndex: 'status', width: 90, render: v => <Tag color={v === '在库' ? 'green' : v === '领用中' ? 'blue' : v === '丢失' ? 'red' : 'default'}>{v}</Tag> },
    { title: '报废日期', dataIndex: 'scrapDate', width: 110 },
    {
      title: '操作', width: 200, render: (_, r) => (
        <Space>
          {r.status === '在库' && <Button type="link" size="small" onClick={() => changeStatus(r.id, '领用中')}>领用</Button>}
          {r.status === '领用中' && <><Button type="link" size="small" onClick={() => changeStatus(r.id, '在库')}>归还</Button><Button type="link" size="small" danger onClick={() => changeStatus(r.id, '丢失')}>丢失</Button></>}
          {r.status !== '报废' && <Button type="link" size="small" danger onClick={() => changeStatus(r.id, '报废')}>报废</Button>}
        </Space>
      ),
    },
  ];

  return (
    <Card title="低值循环工具资产台账">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索工具名称/编号/状态/部门" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 350 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>登记工具</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />
      <Modal title="登记循环工具" open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={600}>
        <Form form={form} layout="vertical">
          <Form.Item name="materialId" label="工具物料" rules={[{ required: true }]}><Select options={materials.map(m => ({ value: m.id, label: `${m.id}-${m.name}` }))} /></Form.Item>
          <Space size="large">
            <Form.Item name="purchaseCost" label="采购成本"><Input type="number" prefix="¥" style={{ width: 120 }} /></Form.Item>
            <Form.Item name="purchaseBatch" label="采购批次"><Input style={{ width: 150 }} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="receiver" label="领用人"><Input style={{ width: 120 }} /></Form.Item>
            <Form.Item name="dept" label="领用部门"><Select style={{ width: 120 }} options={['硬件研发', '生产部', '行政部'].map(d => ({ value: d, label: d }))} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="receiveDate" label="领用日期"><DatePicker /></Form.Item>
            <Form.Item name="expectReturnDate" label="预计归还日期"><DatePicker /></Form.Item>
          </Space>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
