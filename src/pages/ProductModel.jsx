import { useState } from 'react';
import { Card, Table, Input, Button, Modal, Form, message, Space, Popconfirm } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

export default function ProductModel() {
  // ===== 数据 =====
  const [models, setModels] = useState(getData('productModels') || []);
  const saveModels = (d) => { setModels(d); setData('productModels', d); };
  const now = () => dayjs().format('YYYY-MM-DD HH:mm:ss');

  // ===== 搜索 =====
  const [nameFilter, setNameFilter] = useState('');
  const filteredList = models.filter(m => !nameFilter || m.name.includes(nameFilter));

  // ===== 新增/编辑弹窗 =====
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);

  const openModal = (record = null) => {
    setEditing(record);
    form.resetFields();
    if (record) form.setFieldsValue({ name: record.name });
    setModalOpen(true);
  };

  const handleOk = () => {
    form.validateFields().then(v => {
      const name = v.name.trim();
      const dup = models.some(m => m.id !== (editing && editing.id) && m.name === name);
      if (dup) { message.warning('该产品型号已存在'); return; }
      if (editing) {
        saveModels(models.map(m => m.id === editing.id ? { ...m, ...v, name, updater: '当前操作员', updateTime: now() } : m));
        message.success('产品型号已更新');
      } else {
        saveModels([...models, { id: genId('PM'), ...v, name, updater: '当前操作员', updateTime: now() }]);
        message.success('产品型号已新增');
      }
      setModalOpen(false);
    });
  };

  // ===== 删除（被产品组成表引用时禁止删除）=====
  const handleDelete = (record) => {
    const compositions = getData('productCompositions') || [];
    if (compositions.some(c => c.category === record.name)) {
      message.error('该产品型号已被产品组成表使用，无法删除');
      return;
    }
    saveModels(models.filter(m => m.id !== record.id));
    message.success('产品型号已删除');
  };

  // ===== 表格列 =====
  const columns = [
    { title: '序号', width: 70, render: (_, __, i) => i + 1 },
    { title: '产品型号', dataIndex: 'name' },
    { title: '更新人', dataIndex: 'updater', width: 120 },
    { title: '更新时间', dataIndex: 'updateTime', width: 170 },
    {
      title: '操作', width: 140,
      render: (_, r) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => openModal(r)}>编辑</Button>
          <Popconfirm title="确认删除该产品型号？" onConfirm={() => handleDelete(r)}>
            <Button type="link" size="small" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      {/* 搜索区 */}
      <div style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <Input
          placeholder="产品型号名称"
          value={nameFilter}
          onChange={e => setNameFilter(e.target.value)}
          style={{ width: 200 }}
          prefix={<SearchOutlined style={{ color: '#999' }} />}
          allowClear
        />
        <Button onClick={() => setNameFilter('')}>重置</Button>
      </div>

      {/* 工具栏 */}
      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>+新增产品型号</Button>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={editing ? '编辑产品型号' : '新增产品型号'}
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        width={480}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="*产品型号名称" rules={[{ required: true, message: '请输入产品型号名称' }]}>
            <Input placeholder="如：视频类 / 油耗类" maxLength={50} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
