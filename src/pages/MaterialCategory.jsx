import { useState } from 'react';
import { Table, Button, Modal, Form, Select, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined, FolderOutlined, FileOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

export default function MaterialCategory() {
  const [categories, setCategories] = useState(getData('materialCategories') || []);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);

  const save = (d) => { setCategories(d); setData('materialCategories', d); };

  // 构建树形数据
  const buildTree = (list) => {
    const roots = list.filter(c => !c.parentId);
    return roots.map(root => {
      const children = list.filter(c => c.parentId === root.id);
      return {
        ...root,
        children: children.length > 0 ? children.map(ch => ({ ...ch, children: [] })) : null,
        childCount: children.length,
      };
    });
  };

  const treeData = buildTree(categories);

  const filteredTree = search
    ? treeData.filter(r =>
        r.name.includes(search) ||
        (r.children && r.children.some(ch => ch.name.includes(search)))
      )
    : treeData;

  // 新增/编辑
  const openModal = (record = null) => {
    setEditing(record);
    if (record) {
      form.setFieldsValue(record);
    } else {
      form.resetFields();
    }
    setModalOpen(true);
  };

  const handleOk = () => {
    form.validateFields().then(v => {
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      if (editing) {
        save(categories.map(c =>
          c.id === editing.id ? { ...c, ...v, updater: '当前操作员', updateTime: now } : c
        ));
        message.success('类别修改成功');
      } else {
        const newCat = {
          id: genId('CAT'),
          ...v,
          updater: '当前操作员',
          updateTime: now,
        };
        save([...categories, newCat]);
        message.success('类别添加成功');
      }
      setModalOpen(false);
    });
  };

  const handleDelete = (record) => {
    // 检查是否有子类别
    const hasChildren = categories.some(c => c.parentId === record.id);
    if (hasChildren) {
      message.error('该类别下有子类别，无法删除');
      return;
    }
    save(categories.filter(c => c.id !== record.id));
    message.success('类别已删除');
  };

  const columns = [
    {
      title: '序号',
      width: 80,
      render: (_, __, i) => i + 1,
    },
    {
      title: '配件类别',
      dataIndex: 'name',
      width: 200,
      render: (text, record) => (
        <Space>
          {!record.parentId && <Tag color="green">一级</Tag>}
          {record.children ? <FolderOutlined /> : <FileOutlined />}
          {text}
        </Space>
      ),
    },
    {
      title: '下级数量',
      dataIndex: 'childCount',
      width: 120,
      render: v => v || 0,
    },
    {
      title: '更新人',
      dataIndex: 'updater',
      width: 150,
    },
    {
      title: '更新时间',
      dataIndex: 'updateTime',
      width: 180,
    },
    {
      title: '操作',
      width: 150,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" onClick={() => openModal(record)}>编辑</Button>
          <Button type="link" size="small" danger onClick={() => handleDelete(record)}>删除</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card title="物料分类">
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Input
            prefix={<SearchOutlined />}
            placeholder="产品类型"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Button type="primary" onClick={() => {}}>查询</Button>
          <Button onClick={() => setSearch('')}>重置</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openModal()}>新增类别</Button>
      </div>

      {/* 树形表格 */}
      <Table
        columns={columns}
        dataSource={filteredTree}
        rowKey="id"
        pagination={false}
        expandable={{ defaultExpandAllRows: true }}
      />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={editing ? '编辑类别' : '新增类别'}
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
      >
        <Form form={form} layout="horizontal" labelCol={{ span: 6 }} wrapperCol={{ span: 16 }}>
          <Form.Item
            name="parentId"
            label="所属类别"
            rules={[{ required: true, message: '请选择所属类别' }]}
          >
            <Select placeholder="创建为一级分类">
              <Select.Option value={undefined}>创建为一级分类</Select.Option>
              {categories.filter(c => !c.parentId).map(c => (
                <Select.Option key={c.id} value={c.id}>{c.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item
            name="name"
            label="类别名称"
            rules={[{ required: true, message: '请输入类别名称' }]}
          >
            <Input placeholder="请输入类别名称" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
