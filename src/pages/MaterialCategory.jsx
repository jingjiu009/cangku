import { useState } from 'react';
import { Table, Button, Modal, Form, Select, Input, InputNumber, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined, FolderOutlined, FileOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

export default function MaterialCategory() {
  const [categories, setCategories] = useState(getData('materialCategories') || []);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [expandedKeys, setExpandedKeys] = useState(() => {
    const cats = getData('materialCategories') || [];
    return cats.filter(c => !c.parentId).map(c => c.id);
  });

  const save = (d) => { setCategories(d); setData('materialCategories', d); };

  // 展开/收起
  const toggleExpand = (record) => {
    setExpandedKeys(prev =>
      prev.includes(record.id) ? prev.filter(k => k !== record.id) : [...prev, record.id]
    );
  };

  // 构建树形数据（按 sort 排序）
  const buildTree = (list) => {
    const roots = list.filter(c => !c.parentId).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    return roots.map(root => {
      const children = list.filter(c => c.parentId === root.id || (c.parentId === '' && !root.parentId)).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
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
      const parentId = v.parentId || undefined;
      const maxSort = categories
        .filter(c => (c.parentId || undefined) === parentId)
        .reduce((max, c) => Math.max(max, c.sort ?? 0), 0);
      if (editing) {
        save(categories.map(c =>
          c.id === editing.id ? { ...c, ...v, parentId, updater: '当前操作员', updateTime: now } : c
        ));
        message.success('类别修改成功');
      } else {
        const newCat = {
          id: genId('CAT'),
          ...v,
          parentId,
          sort: maxSort + 1,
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

  // 排序号修改：处理同级排序号冲突
  const handleSortChange = (record, newSort) => {
    if (newSort === null || newSort === undefined) return;
    // 找到同级的分类（同 parentId，空字符串和 undefined 视为同级）
    const recordParentId = record.parentId || undefined;
    const siblings = categories
      .filter(c => (c.parentId || undefined) === recordParentId && c.id !== record.id)
      .sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));

    // 检查是否和目标排序冲突
    const conflict = siblings.find(s => (s.sort ?? 0) === newSort);
    if (conflict) {
      // 把冲突的分类及其后面的都往后挪一位
      const targetSort = newSort;
      const oldSort = record.sort ?? 0;
      const direction = targetSort > oldSort ? -1 : 1;
      const updated = categories.map(c => {
        if (c.id === record.id) return { ...c, sort: newSort };
        if ((c.parentId || undefined) === recordParentId) {
          const cSort = c.sort ?? 0;
          if (direction === -1 && cSort <= targetSort && cSort > oldSort) {
            return { ...c, sort: cSort - 1 };
          }
          if (direction === 1 && cSort >= targetSort && cSort < oldSort) {
            return { ...c, sort: cSort + 1 };
          }
        }
        return c;
      });
      save(updated);
    } else {
      save(categories.map(c => c.id === record.id ? { ...c, sort: newSort } : c));
    }
  };

  const columns = [
    {
      title: '物料类别',
      dataIndex: 'name',
      width: 200,
      render: (text, record) => {
        const isChild = !!record.parentId;
        return (
          <div style={{ paddingLeft: isChild ? 24 : 0 }}>
            <Space>
              {!record.parentId && <Tag color="green">一级</Tag>}
              {record.parentId && <Tag color="blue" style={{ fontSize: 11 }}>二级</Tag>}
              {record.children ? <FolderOutlined /> : <FileOutlined />}
              {text}
              {record.children && record.children.length > 0 && (
                <Button
                  type="text"
                  size="small"
                  style={{ padding: '0 4px', fontSize: 14, color: '#999' }}
                  onClick={(e) => { e.stopPropagation(); toggleExpand(record); }}
                >
                  {expandedKeys.includes(record.id) ? '－' : '＋'}
                </Button>
              )}
            </Space>
          </div>
        );
      },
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
      title: '排序号',
      dataIndex: 'sort',
      width: 100,
      render: (val, record) => (
        <InputNumber
          min={1}
          value={val ?? 0}
          size="small"
          style={{ width: 70 }}
          onChange={(v) => handleSortChange(record, v)}
        />
      ),
    },
    {
      title: '操作',
      width: 120,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" onClick={() => openModal(record)}>编辑</Button>
          <Button type="link" size="small" danger onClick={() => handleDelete(record)}>删除</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Input
            prefix={<SearchOutlined />}
            placeholder="物料类别"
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
        indentSize={32}
        expandable={{
          expandedRowKeys: expandedKeys,
          onExpand: (expanded, record) => toggleExpand(record),
          expandIcon: () => null,
        }}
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
          >
            <Select placeholder="不选则为一级分类" allowClear>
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
