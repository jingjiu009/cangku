import { useState } from 'react';
import { Card, Table, Tag, Button, Modal, Input, Select, Space, message, Tree, Divider, Typography, Empty } from 'antd';
import {
  PlusOutlined, SearchOutlined, FolderOutlined, DeleteOutlined,
  SolutionOutlined, AppstoreOutlined, InboxOutlined,
} from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

const { Text } = Typography;

// 分区标题组件
function SectionTitle({ icon, children, extra }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <div style={{
        width: 3, height: 16, borderRadius: 2,
        background: '#1677ff',
      }} />
      <span style={{ fontSize: 14, fontWeight: 600, color: '#1f1f1f' }}>
        {icon && <span style={{ marginRight: 6 }}>{icon}</span>}
        {children}
      </span>
      <div style={{ flex: 1 }} />
      {extra}
    </div>
  );
}

export default function ProductComposition() {
  const [list, setList] = useState(getData('productCompositions') || []);
  const save = (d) => { setList(d); setData('productCompositions', d); };

  const materialInfos = getData('materialInfos') || [];
  const categoryList = getData('materialCategories') || [];

  // 构建物料分类树
  const buildCategoryTree = (cats) => {
    const roots = cats.filter(c => !c.parentId);
    return roots.map(root => ({
      key: root.id,
      title: root.name,
      icon: <FolderOutlined />,
      children: cats.filter(c => c.parentId === root.id).map(ch => ({
        key: ch.id,
        title: ch.name,
        icon: <FolderOutlined />,
        children: [],
      })),
    }));
  };
  const categoryTree = buildCategoryTree(categoryList);

  // ===== 新增/编辑弹窗 =====
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [editCategory, setEditCategory] = useState('');
  const [editItems, setEditItems] = useState([]);

  // ===== 选择物料弹窗 =====
  const [selectModalOpen, setSelectModalOpen] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [selectCatFilter, setSelectCatFilter] = useState(null);
  const [selectedMaterialKeys, setSelectedMaterialKeys] = useState([]);
  const [addingType, setAddingType] = useState('kit'); // 'kit' 或 'optional'

  const filteredSelectMaterials = materialInfos.filter(m => {
    const matchSearch = !materialSearch || m.name.includes(materialSearch) || m.code?.includes(materialSearch);
    const matchCat = !selectCatFilter || m.categoryName === categoryList.find(c => c.id === selectCatFilter)?.name;
    return matchSearch && matchCat;
  });

  // 产品型号列表（由「备用页面 → 产品型号管理」维护）
  const allCategories = (getData('productModels') || []).map(m => m.name);

  // 套装必选列
  const kitColumns = [
    {
      title: '序号', width: 56, align: 'center',
      render: (_, __, i) => <span style={{ color: '#8c8c8c' }}>{i + 1}</span>,
    },
    { title: '物料名称', dataIndex: 'materialName', width: 170, render: v => <Text strong style={{ fontSize: 13 }}>{v}</Text> },
    { title: '物料编码', dataIndex: 'materialCode', width: 110, render: v => v ? <Text code style={{ fontSize: 12 }}>{v}</Text> : <Text type="secondary">-</Text> },
    { title: '型号规格', dataIndex: 'model', width: 150, render: v => v || <Text type="secondary">-</Text> },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 110, render: v => v || <Text type="secondary">-</Text> },
    {
      title: '操作', width: 70, align: 'center',
      render: (_, __, idx) => (
        <Button type="text" danger size="small" icon={<DeleteOutlined />}
          onClick={() => setEditItems(editItems.filter((_, i) => i !== idx))}>删除</Button>
      ),
    },
  ];

  // 可选购列
  const optionalColumns = [
    {
      title: '序号', width: 56, align: 'center',
      render: (_, __, i) => <span style={{ color: '#8c8c8c' }}>{i + 1}</span>,
    },
    { title: '物料名称', dataIndex: 'materialName', width: 170, render: v => <Text strong style={{ fontSize: 13 }}>{v}</Text> },
    { title: '物料编码', dataIndex: 'materialCode', width: 110, render: v => v ? <Text code style={{ fontSize: 12 }}>{v}</Text> : <Text type="secondary">-</Text> },
    { title: '型号规格', dataIndex: 'model', width: 150, render: v => v || <Text type="secondary">-</Text> },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 110, render: v => v || <Text type="secondary">-</Text> },
    {
      title: '操作', width: 70, align: 'center',
      render: (_, __, idx) => (
        <Button type="text" danger size="small" icon={<DeleteOutlined />}
          onClick={() => setEditItems(editItems.filter((_, i) => i !== idx))}>删除</Button>
      ),
    },
  ];

  // 新增
  const handleAdd = () => {
    setEditing(null);
    setEditCategory('');
    setEditItems([]);
    setModalOpen(true);
  };

  // 编辑
  const handleEdit = (record) => {
    setEditing(record);
    setEditCategory(record.category);
    setEditItems(record.items || []);
    setModalOpen(true);
  };

  // 删除
  const handleDelete = (record) => {
    save(list.filter(t => t.id !== record.id));
    message.success('已删除');
  };

  // 保存
  const handleOk = () => {
    if (!editCategory.trim()) { message.warning('请选择产品型号'); return; }
    if (editItems.length === 0) { message.warning('请至少添加一个配件'); return; }
    const now = new Date().toLocaleString('sv-SE').replace('T', ' ').substring(0, 19);
    const record = {
      id: editing ? editing.id : genId('PC'),
      category: editCategory,
      productName: editCategory,
      items: editItems,
      updater: '超级管理员',
      updateTime: now,
    };
    if (editing) {
      save(list.map(t => t.id === editing.id ? record : t));
      message.success('修改成功');
    } else {
      save([...list, record]);
      message.success('添加成功');
    }
    setModalOpen(false);
  };

  // 打开选择物料弹窗（type: 'kit' 或 'optional'）
  const openSelectMaterial = (type = 'kit') => {
    setAddingType(type);
    setMaterialSearch('');
    setSelectCatFilter(null);
    setSelectedMaterialKeys([]);
    setSelectModalOpen(true);
  };

  // 确认选择物料
  const confirmSelectMaterial = () => {
    if (selectedMaterialKeys.length === 0) { message.warning('请至少选择一个物料'); return; }
    const selected = materialInfos.filter(m => selectedMaterialKeys.includes(m.id));
    const existingCodes = new Set(editItems.map(i => i.materialCode));
    const isKit = addingType === 'kit';
    const newItems = selected
      .filter(m => !existingCodes.has(m.code))
      .map(m => ({
        id: genId('PCI'),
        materialName: m.name,
        materialCode: m.code || '',
        model: m.model || '',
        manufacturer: m.manufacturerShort || m.manufacturer || '',
        isKit,
      }));
    const duplicates = selected.filter(m => existingCodes.has(m.code)).length;
    setEditItems([...editItems, ...newItems]);
    setSelectModalOpen(false);
    if (duplicates > 0) message.info(`已跳过 ${duplicates} 个重复物料`);
    else message.success(`已添加 ${newItems.length} 个物料`);
  };

  const listColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '产品型号', dataIndex: 'category', width: 150 },
    {
      title: '配件数量', width: 100,
      render: (_, r) => {
        const kitCount = (r.items || []).filter(i => i.isKit).length;
        const optCount = (r.items || []).filter(i => !i.isKit).length;
        return <span>必选 {kitCount} / 可选 {optCount}</span>;
      },
    },
    { title: '更新人', dataIndex: 'updater', width: 120, render: v => v || '-' },
    { title: '更新时间', dataIndex: 'updateTime', width: 160, render: v => v || '-' },
    {
      title: '操作', width: 120,
      render: (_, r) => (
        <Space>
          <Button type="link" size="small" onClick={() => handleEdit(r)}>编辑</Button>
          <Button type="link" size="small" danger onClick={() => handleDelete(r)}>删除</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 14, color: '#666' }}>
          产品组成表为系统初始化数据，定义每种产品类别包含的配件组成及必选/可选关系，供报价模板引用。
        </div>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增</Button>
      </div>

      <Table columns={listColumns} dataSource={list} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 900 }} />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <SolutionOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <span>{editing ? '编辑产品组成' : '新增产品组成'}</span>
          </div>
        }
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        width={940}
        okText="保存"
        cancelText="取消"
        styles={{
          header: { paddingBottom: 12, borderBottom: '1px solid #f0f0f0', marginBottom: 0 },
          body: { paddingTop: 20 },
          footer: { paddingTop: 16 },
        }}
      >
        {/* 基本信息 */}
        <SectionTitle icon={<AppstoreOutlined />}>基本信息</SectionTitle>
        <div style={{ marginBottom: 20, paddingLeft: 11 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 13, color: '#1f1f1f', whiteSpace: 'nowrap' }}>
              产品型号 <span style={{ color: '#ff4d4f' }}>*</span>
            </span>
            <Select
              value={editCategory}
              onChange={setEditCategory}
              placeholder="请选择产品型号"
              style={{ width: 220 }}
              showSearch
            >
              {allCategories.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}
            </Select>
          </div>
        </div>

        <Divider style={{ margin: '0 0 20px 0', borderColor: '#f0f0f0' }} />

        {/* 套装必选 */}
        <SectionTitle
          icon={<InboxOutlined />}
          extra={
            <Button type="primary" ghost size="small" icon={<PlusOutlined />}
              onClick={() => openSelectMaterial('kit')}>添加物料</Button>
          }
        >
          套装必选
          <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
            {editItems.filter(i => i.isKit).length}
          </Tag>
        </SectionTitle>
        <Table
          columns={kitColumns}
          dataSource={editItems.filter(i => i.isKit)}
          rowKey="id"
          pagination={false}
          size="small"
          bordered
          scroll={{ x: 720 }}
          style={{ marginBottom: 20 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无必选物料" style={{ padding: '16px 0' }} /> }}
        />

        {/* 可选购 */}
        <SectionTitle
          icon={<InboxOutlined />}
          extra={
            <Button type="primary" ghost size="small" icon={<PlusOutlined />} style={{ borderColor: '#fa8c16', color: '#fa8c16' }}
              onClick={() => openSelectMaterial('optional')}>添加物料</Button>
          }
        >
          可选购
          <Tag color="orange" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
            {editItems.filter(i => !i.isKit).length}
          </Tag>
        </SectionTitle>
        <Table
          columns={optionalColumns}
          dataSource={editItems.filter(i => !i.isKit)}
          rowKey="id"
          pagination={false}
          size="small"
          bordered
          scroll={{ x: 720 }}
          style={{ marginBottom: 8 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无可选购物料" style={{ padding: '16px 0' }} /> }}
        />
      </Modal>

      {/* 选择物料弹窗 */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <SearchOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <span>选择物料</span>
          </div>
        }
        open={selectModalOpen}
        onOk={confirmSelectMaterial}
        onCancel={() => setSelectModalOpen(false)}
        width={1040}
        okText="确定"
        cancelText="取消"
        styles={{
          header: { paddingBottom: 12, borderBottom: '1px solid #f0f0f0', marginBottom: 0 },
          body: { paddingTop: 20 },
        }}
      >
        <div style={{ display: 'flex', gap: 16 }}>
          {/* 分类树 */}
          <div style={{
            width: 200, flexShrink: 0,
            borderRight: '1px solid #f0f0f0', paddingRight: 16,
          }}>
            <SectionTitle icon={<FolderOutlined />}>物料分类</SectionTitle>
            <Tree
              treeData={categoryTree}
              selectedKeys={selectCatFilter ? [selectCatFilter] : []}
              onSelect={(keys) => setSelectCatFilter(keys[0] || null)}
              defaultExpandAll
              style={{ fontSize: 13 }}
            />
          </div>

          {/* 物料表格 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Input
                placeholder="搜索物料名称/编码"
                value={materialSearch}
                onChange={e => setMaterialSearch(e.target.value)}
                style={{ width: 280 }}
                allowClear
                prefix={<SearchOutlined style={{ color: '#bfbfbf' }} />}
              />
              {selectedMaterialKeys.length > 0 && (
                <Tag color="blue" style={{ borderRadius: 10, margin: 0 }}>
                  已选 {selectedMaterialKeys.length} 项
                </Tag>
              )}
            </div>
            <Table
              size="small"
              rowSelection={{
                type: 'checkbox',
                selectedRowKeys: selectedMaterialKeys,
                onChange: setSelectedMaterialKeys,
              }}
              columns={[
                { title: '物料编码', dataIndex: 'code', width: 90, render: v => v ? <Text code style={{ fontSize: 12 }}>{v}</Text> : '-' },
                { title: '物料名称', dataIndex: 'name', width: 140, render: v => <Text strong style={{ fontSize: 13 }}>{v}</Text> },
                { title: '规格型号', dataIndex: 'model', width: 150, render: v => v || <Text type="secondary">-</Text> },
                { title: '生产厂家', dataIndex: 'manufacturerShort', width: 110, render: v => v || <Text type="secondary">-</Text> },
                { title: '单位', dataIndex: 'unit', width: 60, render: v => v || '-' },
              ]}
              dataSource={filteredSelectMaterials}
              rowKey="id"
              pagination={{ pageSize: 8 }}
              scroll={{ x: 600 }}
            />
          </div>
        </div>
      </Modal>
    </Card>
  );
}
