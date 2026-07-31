import { useState } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Select, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, EditOutlined, SearchOutlined, DeleteOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

const STATUS_MAP = { '正常': 'green', '停用': 'default', '黑名单': 'red' };

export default function Supplier() {
  const [list, setList] = useState(getData('suppliers'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();
  const [search, setSearch] = useState('');

  const filteredList = list.filter(s =>
    !search || s.name.includes(search) || s.id.includes(search) || s.contact.includes(search) || s.phone.includes(search)
  );

  const save = async (d) => { setList(d); await setData('suppliers', d); };

  const handleAdd = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const handleEdit = (r) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };

  const handleStatus = async (id, status) => {
    await save(list.map(s => s.id === id ? { ...s, status } : s));
    message.success(`已标记为${status}`);
  };

  const handleDelete = (record) => {
    Modal.confirm({
      title: '确认删除',
      content: `确认删除供应商「${record.name}」？删除后供货档案中的关联数据将保留但不再显示该供应商信息。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        await save(list.filter(s => s.id !== record.id));
        message.success('供应商已删除');
      },
    });
  };

  const handleOk = async () => {
    const v = await form.validateFields();
    if (editing) {
      await save(list.map(s => s.id === editing.id ? { ...s, ...v } : s));
      message.success('修改成功');
    } else {
      const maxNum = list.reduce((max, s) => {
        const num = parseInt(s.id.replace('GYS', ''), 10);
        return isNaN(num) ? max : Math.max(max, num);
      }, 0);
      const newId = 'GYS' + String(maxNum + 1).padStart(3, '0');
      await save([...list, { ...v, id: newId, status: '正常' }]);
      message.success('添加成功');
    }
    setModalOpen(false);
  };

  const columns = [
    { title: '供应商编码', dataIndex: 'id', width: 110 },
    { title: '供应商全称', dataIndex: 'name', width: 200 },
    { title: '简称', dataIndex: 'shortName', width: 120 },
    { title: '联系人', dataIndex: 'contact', width: 100 },
    { title: '联系电话', dataIndex: 'phone', width: 130 },
    { title: '收货地址', dataIndex: 'address', width: 180, ellipsis: true },
    { title: '状态', dataIndex: 'status', width: 100, render: v => <Tag color={STATUS_MAP[v]}>{v}</Tag> },
    { title: '备注', dataIndex: 'remark', width: 120, ellipsis: true },
    {
      title: '操作', width: 280, render: (_, r) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(r)}>编辑</Button>
          {r.status !== '停用' && <Button type="link" onClick={() => handleStatus(r.id, '停用')}>停用</Button>}
          {r.status !== '黑名单' && <Button type="link" danger onClick={() => handleStatus(r.id, '黑名单')}>黑名单</Button>}
          {r.status !== '正常' && <Button type="link" onClick={() => handleStatus(r.id, '正常')}>恢复</Button>}
          <Button type="link" danger icon={<DeleteOutlined />} onClick={() => handleDelete(r)}>删除</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索供应商名称/编码/联系人/电话" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 350 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增供应商</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} />
      <Modal title={editing ? '编辑供应商' : '新增供应商'} open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={600}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="供应商全称" rules={[{ required: true, message: '请输入' }]}><Input /></Form.Item>
          <Form.Item name="shortName" label="简称"><Input /></Form.Item>
          <Space size="large">
            <Form.Item name="contact" label="联系人" rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item name="phone" label="联系电话" rules={[{ required: true }]}><Input /></Form.Item>
          </Space>
          <Form.Item name="address" label="收货地址"><Input /></Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
