import { useState } from 'react';
import { Table, Card, Input, Button, Select, Modal, Form, message, Space, Tag, Popconfirm } from 'antd';
import { PlusOutlined, FolderOutlined, FileOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

export default function ProductClassify() {
  // ===== 数据 =====
  const [categories, setCategories] = useState(getData('productCategories') || []);
  const saveCategories = (d) => { setCategories(d); setData('productCategories', d); };
  const now = () => dayjs().format('YYYY-MM-DD HH:mm:ss');

  // 产品类别（一级）与产品版本（二级）
  const types = categories.filter(c => !c.parentId).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const versionsOf = (tid) => categories.filter(c => c.parentId === tid).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));

  // ===== 搜索 =====
  const [typeFilter, setTypeFilter] = useState('');
  const [versionFilter, setVersionFilter] = useState('');

  const treeData = types
    .map(t => {
      const children = versionsOf(t.id);
      return { ...t, children: children.length > 0 ? children : null };
    })
    .filter(t => {
      if (typeFilter && t.id !== typeFilter) return false;
      if (versionFilter && !(t.children || []).some(v => v.id === versionFilter)) return false;
      return true;
    });

  // ===== 分类新增/编辑弹窗 =====
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [parent, setParent] = useState(null); // 新增时的所属产品类别；null = 新增产品类别

  const openModal = (record = null, p = null) => {
    setEditing(record);
    setParent(p);
    form.resetFields();
    if (record) {
      form.setFieldsValue({ parentId: record.parentId || undefined, name: record.name });
    } else if (p) {
      form.setFieldsValue({ parentId: p.id });
    }
    setModalOpen(true);
  };

  const handleOk = () => {
    form.validateFields().then(v => {
      const parentId = v.parentId || null;
      const dup = categories.some(c => c.id !== (editing && editing.id) && (c.parentId || null) === parentId && c.name === v.name);
      if (dup) { message.warning('同级下已存在同名分类'); return; }
      if (editing) {
        saveCategories(categories.map(c => c.id === editing.id ? { ...c, ...v, parentId, updater: '当前操作员', updateTime: now() } : c));
        message.success('分类已更新');
      } else {
        const maxSort = categories.filter(c => (c.parentId || null) === parentId).reduce((m, c) => Math.max(m, c.sort ?? 0), 0);
        saveCategories([...categories, { id: genId('PC'), ...v, parentId, sort: maxSort + 1, updater: '当前操作员', updateTime: now() }]);
        message.success('分类已新增');
      }
      setModalOpen(false);
    });
  };

  const handleDelete = (record) => {
    if (categories.some(c => c.parentId === record.id)) { message.error('该产品类别下已有产品版本，无法删除'); return; }
    saveCategories(categories.filter(c => c.id !== record.id));
    message.success('分类已删除');
  };

  // ===== 表格列 =====
  const columns = [
    {
      title: '分类名称', dataIndex: 'name',
      render: (text, record) => (
        <Space>
          {record.parentId ? <FileOutlined style={{ color: '#1677ff' }} /> : <FolderOutlined style={{ color: '#faad14' }} />}
          <span style={{ paddingLeft: record.parentId ? 16 : 0, fontWeight: record.parentId ? 400 : 600 }}>{text}</span>
        </Space>
      ),
    },
    { title: '层级', width: 110, render: (_, r) => r.parentId ? <Tag color="blue">产品版本</Tag> : <Tag color="green">产品类别</Tag> },
    { title: '产品版本数', width: 100, render: (_, r) => r.parentId ? '-' : versionsOf(r.id).length },
    { title: '更新人', dataIndex: 'updater', width: 100 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 190,
      render: (_, r) => (
        <Space size={4}>
          <Button type="link" size="small" onClick={() => openModal(r)}>编辑</Button>
          {!r.parentId && <Button type="link" size="small" onClick={() => openModal(null, r)}>+产品版本</Button>}
          <Popconfirm title="确认删除该分类？" onConfirm={() => handleDelete(r)}>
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
        <span>产品类别</span>
        <Select placeholder="全部" value={typeFilter} onChange={v => { setTypeFilter(v); setVersionFilter(''); }} style={{ width: 200 }} allowClear>
          {types.map(c => <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>)}
        </Select>
        <span>产品版本</span>
        <Select placeholder="全部" value={versionFilter} onChange={setVersionFilter} style={{ width: 160 }} allowClear disabled={!typeFilter}>
          {versionsOf(typeFilter).map(c => <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>)}
        </Select>
        <Button onClick={() => { setTypeFilter(''); setVersionFilter(''); }}>重置</Button>
      </div>

      {/* 工具栏 */}
      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>+新增产品类别</Button>
      </div>

      {/* 分类树形表格 */}
      <Table
        columns={columns}
        dataSource={treeData}
        rowKey="id"
        pagination={false}
        expandable={{ defaultExpandAllRows: true }}
      />

      {/* 分类新增/编辑弹窗 */}
      <Modal
        title={editing ? (editing.parentId ? '编辑产品版本' : '编辑产品类别') : (parent ? '新增产品版本' : '新增产品类别')}
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        okText="保存"
        width={480}
      >
        <Form form={form} layout="vertical">
          <Form.Item name="parentId" label="所属产品类别" tooltip="不选则为产品类别，选择后为产品版本">
            <Select placeholder="不选则为产品类别" allowClear>
              {types.map(c => <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>)}
            </Select>
          </Form.Item>
          <Form.Item name="name" label="*分类名称" rules={[{ required: true, message: '请输入分类名称' }]}>
            <Input placeholder="如：驾驶台视频AI监控系统 / 江船简易版" maxLength={50} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
