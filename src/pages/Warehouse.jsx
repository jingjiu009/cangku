import { useState } from 'react';
import { Table, Button, Modal, Form, Select, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined, FolderOutlined, FileOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const WAREHOUSE_TYPES = ['成品仓', '半成品仓', '零配件仓', '原材料仓', '综合仓'];
const STATUSES = ['启用', '停用'];

export default function Warehouse() {
  const [warehouses, setWarehouses] = useState(getData('warehouses') || []);
  const [areas, setAreas] = useState(getData('warehouseAreas') || []);
  const [shelves, setShelves] = useState(getData('warehouseShelves') || []);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [editLevel, setEditLevel] = useState('warehouse'); // warehouse | area | shelf
  const [parentRecord, setParentRecord] = useState(null);

  const saveWarehouses = (d) => { setWarehouses(d); setData('warehouses', d); };
  const saveAreas = (d) => { setAreas(d); setData('warehouseAreas', d); };
  const saveShelves = (d) => { setShelves(d); setData('warehouseShelves', d); };

  // 构建三层树
  const buildTree = () => {
    return warehouses.map(w => {
      const wAreas = areas.filter(a => a.warehouseId === w.id).map(a => {
        const aShelves = shelves.filter(s => s.areaId === a.id);
        return {
          ...a,
          isArea: true,
          children: aShelves.map(s => ({ ...s, isShelf: true })),
        };
      });
      return {
        ...w,
        isWarehouse: true,
        children: wAreas,
      };
    });
  };

  const treeData = buildTree();

  // 过滤
  const filterTree = (nodes) => {
    return nodes.filter(node => {
      const matchSearch = !search ||
        node.name.includes(search) || node.code.includes(search);
      const matchStatus = !statusFilter || node.status === statusFilter;
      if (node.children) {
        node.children = filterTree(node.children);
      }
      return (matchSearch && matchStatus) || (node.children && node.children.length > 0);
    });
  };

  const filteredTree = filterTree(JSON.parse(JSON.stringify(treeData)));

  // 打开新增弹窗
  const openAddModal = (level, parent = null) => {
    setEditLevel(level);
    setParentRecord(parent);
    setEditing(null);
    form.resetFields();
    if (parent) {
      form.setFieldsValue({ parentId: parent.id });
    }
    setModalOpen(true);
  };

  // 打开编辑弹窗
  const openEditModal = (record, level) => {
    setEditLevel(level);
    setEditing(record);
    setParentRecord(null);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  const handleOk = () => {
    form.validateFields().then(v => {
      const now = dayjs().format('YYYY-MM-DD');
      if (editLevel === 'warehouse') {
        if (editing) {
          saveWarehouses(warehouses.map(w => w.id === editing.id ? { ...w, ...v, updateTime: now } : w));
          message.success('仓库修改成功');
        } else {
          saveWarehouses([...warehouses, { id: genId('WH'), ...v, createTime: now, updateTime: now }]);
          message.success('仓库创建成功');
        }
      } else if (editLevel === 'area') {
        if (editing) {
          saveAreas(areas.map(a => a.id === editing.id ? { ...a, ...v, updateTime: now } : a));
          message.success('库区修改成功');
        } else {
          saveAreas([...areas, { id: genId('AR'), warehouseId: parentRecord?.id || v.parentId, ...v, createTime: now, updateTime: now }]);
          message.success('库区创建成功');
        }
      } else {
        if (editing) {
          saveShelves(shelves.map(s => s.id === editing.id ? { ...s, ...v, updateTime: now } : s));
          message.success('货架修改成功');
        } else {
          saveShelves([...shelves, { id: genId('SH'), areaId: parentRecord?.id || v.parentId, ...v, createTime: now, updateTime: now }]);
          message.success('货架创建成功');
        }
      }
      setModalOpen(false);
    });
  };

  const handleDelete = (record, level) => {
    if (level === 'warehouse') {
      const hasAreas = areas.some(a => a.warehouseId === record.id);
      if (hasAreas) { message.error('该仓库下有库区，无法删除'); return; }
      saveWarehouses(warehouses.filter(w => w.id !== record.id));
    } else if (level === 'area') {
      const hasShelves = shelves.some(s => s.areaId === record.id);
      if (hasShelves) { message.error('该库区下有货架，无法删除'); return; }
      saveAreas(areas.filter(a => a.id !== record.id));
    } else {
      saveShelves(shelves.filter(s => s.id !== record.id));
    }
    message.success('删除成功');
  };

  const getLevel = (record) => {
    if (record.isWarehouse) return 'warehouse';
    if (record.isArea) return 'area';
    return 'shelf';
  };

  const columns = [
    {
      title: '名称',
      dataIndex: 'name',
      width: 200,
      render: (text, record) => (
        <Space>
          {record.isWarehouse && <FolderOutlined style={{ fontSize: 16 }} />}
          {record.isArea && <FolderOutlined style={{ fontSize: 14, marginLeft: 16 }} />}
          {record.isShelf && <FileOutlined style={{ marginLeft: 32 }} />}
          {text}
        </Space>
      ),
    },
    { title: '编码', dataIndex: 'code', width: 120 },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: v => <span style={{ color: v === '启用' ? '#1677ff' : '#ff4d4f' }}>{v}</span>,
    },
    { title: '性质', dataIndex: 'type', width: 120, render: v => v || '-' },
    { title: '创建时间', dataIndex: 'createTime', width: 120 },
    { title: '负责人', dataIndex: 'manager', width: 100, render: v => v || '-' },
    {
      title: '操作', width: 200,
      render: (_, record) => {
        const level = getLevel(record);
        return (
          <Space>
            <Button type="link" size="small" onClick={() => openEditModal(record, level)}>编辑</Button>
            <Button type="link" size="small" danger onClick={() => handleDelete(record, level)}>删除</Button>
            {level === 'warehouse' && (
              <Button type="link" size="small" onClick={() => openAddModal('area', record)}>+库区</Button>
            )}
            {level === 'area' && (
              <Button type="link" size="small" onClick={() => openAddModal('shelf', record)}>+货架</Button>
            )}
          </Space>
        );
      },
    },
  ];

  return (
    <Card title="仓库管理">
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Input
            prefix={<SearchOutlined />}
            placeholder="货架名称/编码"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Select placeholder="状态" value={statusFilter} onChange={setStatusFilter} style={{ width: 100 }} allowClear>
            {STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button type="primary" onClick={() => {}}>查询</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={() => openAddModal('warehouse')}>创建</Button>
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
        title={
          editing
            ? `编辑${editLevel === 'warehouse' ? '仓库' : editLevel === 'area' ? '库区' : '货架'}`
            : `创建${editLevel === 'warehouse' ? '仓库' : editLevel === 'area' ? '库区' : '货架'}`
        }
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        width={600}
      >
        <Form form={form} layout="horizontal" labelCol={{ span: 6 }} wrapperCol={{ span: 16 }}>
          {editLevel === 'area' && !editing && (
            <Form.Item name="parentId" label="所属仓库" rules={[{ required: true }]}>
              <Select placeholder="请选择仓库">
                {warehouses.map(w => <Select.Option key={w.id} value={w.id}>{w.name}</Select.Option>)}
              </Select>
            </Form.Item>
          )}
          {editLevel === 'shelf' && !editing && (
            <Form.Item name="parentId" label="所属库区" rules={[{ required: true }]}>
              <Select placeholder="请选择库区">
                {areas.map(a => {
                  const w = warehouses.find(x => x.id === a.warehouseId);
                  return <Select.Option key={a.id} value={a.id}>{w?.name} - {a.name}</Select.Option>;
                })}
              </Select>
            </Form.Item>
          )}
          <Form.Item name="name" label="名称" rules={[{ required: true, message: '请输入名称' }]}>
            <Input placeholder="请输入名称" />
          </Form.Item>
          <Form.Item name="code" label="编码" rules={[{ required: true, message: '请输入编码' }]}>
            <Input placeholder="请输入编码" />
          </Form.Item>
          <Form.Item name="status" label="状态" rules={[{ required: true }]}>
            <Select placeholder="请选择">
              {STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
            </Select>
          </Form.Item>
          {editLevel === 'warehouse' && (
            <Form.Item name="type" label="性质">
              <Select placeholder="请选择">
                {WAREHOUSE_TYPES.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}
              </Select>
            </Form.Item>
          )}
          <Form.Item name="manager" label="负责人">
            <Input placeholder="请输入负责人" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
