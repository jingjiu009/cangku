import { useState } from 'react';
import { Table, Button, Modal, Form, Select, Input, Card, message, Space, Tag, Tree } from 'antd';
import { PlusOutlined, SearchOutlined, FolderOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const STATUSES = ['启用', '停用'];
const MATERIAL_ATTRIBUTES = ['成品', '半成品', '配件', '耗材'];

export default function ProductBom() {
  const [bomProducts, setBomProducts] = useState(getData('bomProducts') || []);
  const categories = getData('materialCategories') || [];
  const materialInfos = getData('materialInfos') || [];

  // 搜索
  const [catFilter, setCatFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // BOM设置弹窗
  const [bomModalOpen, setBomModalOpen] = useState(false);
  const [bomForm] = Form.useForm();
  const [editingBom, setEditingBom] = useState(null);
  const [bomItems, setBomItems] = useState([]);

  // 选择物料弹窗
  const [selectModalOpen, setSelectModalOpen] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [selectSearch, setSelectSearch] = useState('');
  const [selectCatFilter, setSelectCatFilter] = useState(null);

  const save = (d) => { setBomProducts(d); setData('bomProducts', d); };

  // 过滤列表
  const filteredList = bomProducts.filter(b => {
    const matchCat = !catFilter || b.category === catFilter;
    const matchName = !nameFilter || b.name.includes(nameFilter);
    const matchStatus = !statusFilter || b.status === statusFilter;
    return matchCat && matchName && matchStatus;
  });

  // 构建分类树
  const buildCategoryTree = (list) => {
    const roots = list.filter(c => !c.parentId);
    return roots.map(root => ({
      key: root.id,
      title: root.name,
      icon: <FolderOutlined />,
      children: list.filter(c => c.parentId === root.id).map(ch => ({
        key: ch.id,
        title: ch.name,
        icon: <FolderOutlined />,
        children: [],
      })),
    }));
  };

  const categoryTree = buildCategoryTree(categories);

  // 打开新增BOM
  const openAddBom = () => {
    setEditingBom(null);
    setBomItems([]);
    bomForm.resetFields();
    setBomModalOpen(true);
  };

  // 打开编辑BOM
  const openEditBom = (record) => {
    setEditingBom(record);
    setBomItems(record.bomItems || []);
    bomForm.setFieldsValue(record);
    setBomModalOpen(true);
  };

  // 保存BOM
  const handleBomOk = () => {
    bomForm.validateFields().then(v => {
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const code = v.code || String(bomProducts.length + 1).padStart(4, '0');
      const newRecord = {
        id: editingBom ? editingBom.id : genId('BOM'),
        ...v,
        code,
        bomItems,
        updater: '卫晓彤',
        updateTime: now,
      };
      if (editingBom) {
        save(bomProducts.map(b => b.id === editingBom.id ? newRecord : b));
        message.success('BOM修改成功');
      } else {
        save([...bomProducts, newRecord]);
        message.success('BOM添加成功');
      }
      setBomModalOpen(false);
    });
  };

  // 切换状态
  const toggleStatus = (record) => {
    const newStatus = record.status === '启用' ? '停用' : '启用';
    save(bomProducts.map(b =>
      b.id === record.id ? { ...b, status: newStatus, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') } : b
    ));
    message.success(`已${newStatus}`);
  };

  // 删除BOM项
  const removeBomItem = (idx) => {
    setBomItems(bomItems.filter((_, i) => i !== idx));
  };

  // 打开选择物料弹窗
  const openSelectMaterial = () => {
    setSelectedKeys([]);
    setSelectSearch('');
    setSelectCatFilter(null);
    setSelectModalOpen(true);
  };

  // 确认选择物料
  const handleSelectConfirm = () => {
    if (selectedKeys.length === 0) {
      message.warning('请选择至少一个物料');
      return;
    }
    const newItems = selectedKeys.map(key => {
      const mat = materialInfos.find(m => m.id === key);
      return mat ? {
        id: genId('BI'),
        category: mat.categoryName || '',
        name: mat.name,
        manufacturer: mat.manufacturerShort || mat.manufacturer || '',
        version: mat.version || '',
        code: mat.code || '',
        model: mat.model || '',
      } : null;
    }).filter(Boolean);
    setBomItems([...bomItems, ...newItems]);
    setSelectModalOpen(false);
  };

  // 过滤选择物料列表
  const filteredMaterials = materialInfos.filter(m => {
    const matchSearch = !selectSearch || m.name.includes(selectSearch) || m.code.includes(selectSearch);
    return matchSearch;
  });

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'name', width: 150 },
    {
      title: '物料属性', dataIndex: 'attribute', width: 100,
      render: v => <Tag color={v === '成品' ? 'green' : 'orange'}>{v}</Tag>,
    },
    { title: '物料编码', dataIndex: 'code', width: 100 },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: v => <span style={{ color: v === '启用' ? '#1677ff' : '#ff4d4f' }}>{v}</span>,
    },
    { title: '更新人', dataIndex: 'updater', width: 100 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: 'BOM明细', width: 80,
      render: (_, record) => (
        <Button type="link" size="small" onClick={() => {
          setEditingBom(record);
          setBomItems(record.bomItems || []);
          bomForm.setFieldsValue(record);
          setBomModalOpen(true);
        }}>查看</Button>
      ),
    },
    {
      title: '操作', width: 120,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" onClick={() => openEditBom(record)}>编辑</Button>
          <Button type="link" size="small" onClick={() => toggleStatus(record)}>
            {record.status === '启用' ? '停用' : '启用'}
          </Button>
        </Space>
      ),
    },
  ];

  const bomItemColumns = [
    { title: '物料分类', dataIndex: 'category', width: 100 },
    { title: '配件名称', dataIndex: 'name', width: 130 },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 120 },
    { title: '配件版本', dataIndex: 'version', width: 100 },
    { title: '配件编码', dataIndex: 'code', width: 100 },
    { title: '规格型号', dataIndex: 'model', width: 120 },
    {
      title: '操作', width: 80,
      render: (_, __, i) => (
        <Button type="link" danger size="small" onClick={() => removeBomItem(i)}>移除</Button>
      ),
    },
  ];

  const selectColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'name', width: 130 },
    { title: '物料编码', dataIndex: 'code', width: 100 },
    {
      title: '属性', dataIndex: 'attribute', width: 80,
      render: v => <Tag>{v}</Tag>,
    },
    { title: '规格型号', dataIndex: 'model', width: 150 },
    { title: '生产厂家', dataIndex: 'manufacturerShort', width: 120 },
    { title: '物料图片', width: 80, render: () => '-' },
    {
      title: '操作', width: 80,
      render: (_, record) => (
        <input
          type="checkbox"
          checked={selectedKeys.includes(record.id)}
          onChange={(e) => {
            if (e.target.checked) {
              setSelectedKeys([...selectedKeys, record.id]);
            } else {
              setSelectedKeys(selectedKeys.filter(k => k !== record.id));
            }
          }}
        />
      ),
    },
  ];

  return (
    <Card title="产品BOM管理">
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Select placeholder="所属类别" value={catFilter} onChange={setCatFilter} style={{ width: 120 }} allowClear>
            <Select.Option value="">全部</Select.Option>
            {categories.filter(c => !c.parentId).map(c => (
              <Select.Option key={c.id} value={c.name}>{c.name}</Select.Option>
            ))}
          </Select>
          <Input placeholder="物料名称" value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 150 }} allowClear />
          <Select placeholder="状态" value={statusFilter} onChange={setStatusFilter} style={{ width: 100 }} allowClear>
            {STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button type="primary" onClick={() => {}}>查询</Button>
          <Button onClick={() => { setCatFilter(''); setNameFilter(''); setStatusFilter(''); }}>重置</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAddBom}>新增</Button>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />

      {/* BOM设置弹窗 */}
      <Modal title="产品BOM设置" open={bomModalOpen} onOk={handleBomOk} onCancel={() => setBomModalOpen(false)} width={1000}>
        <Form form={bomForm} layout="horizontal" labelCol={{ span: 4 }} wrapperCol={{ span: 8 }}>
          <Form.Item name="name" label="物料名称" rules={[{ required: true }]}>
            <Input placeholder="请输入" />
          </Form.Item>
          <Form.Item name="category" label="所属类别" rules={[{ required: true }]}>
            <Select placeholder="请选择">
              {categories.filter(c => !c.parentId).map(c => (
                <Select.Option key={c.id} value={c.name}>{c.name}</Select.Option>
              ))}
            </Select>
          </Form.Item>
          <Form.Item name="code" label="物料编码">
            <Input disabled placeholder="自动生成" />
          </Form.Item>
        </Form>

        <div style={{ marginTop: 16 }}>
          <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontWeight: 'bold' }}>BOM清单：</span>
            <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openSelectMaterial}>添加</Button>
          </div>
          <Table
            size="small"
            columns={bomItemColumns}
            dataSource={bomItems}
            rowKey="id"
            pagination={false}
            scroll={{ x: 900 }}
          />
        </div>
      </Modal>

      {/* 选择物料弹窗 */}
      <Modal title="选择物料" open={selectModalOpen} onOk={handleSelectConfirm} onCancel={() => setSelectModalOpen(false)} width={1100}>
        <div style={{ display: 'flex', gap: 16 }}>
          {/* 左侧分类树 */}
          <div style={{ width: 200, borderRight: '1px solid #f0f0f0', paddingRight: 16 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8 }}>物料分类</div>
            <Tree
              treeData={categoryTree}
              selectedKeys={selectCatFilter ? [selectCatFilter] : []}
              onSelect={(keys) => setSelectCatFilter(keys[0] || null)}
              defaultExpandAll
            />
          </div>
          {/* 右侧物料列表 */}
          <div style={{ flex: 1 }}>
            <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
              <Input
                placeholder="物料名称"
                value={selectSearch}
                onChange={e => setSelectSearch(e.target.value)}
                style={{ width: 200 }}
              />
              <Button type="primary" onClick={() => {}}>查询</Button>
            </div>
            <Table
              size="small"
              columns={selectColumns}
              dataSource={filteredMaterials}
              rowKey="id"
              pagination={{ pageSize: 8 }}
              scroll={{ x: 900 }}
            />
          </div>
        </div>
      </Modal>
    </Card>
  );
}
