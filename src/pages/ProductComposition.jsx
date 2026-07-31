import { useState } from 'react';
import { Card, Table, Tag, Button, Modal, Input, Select, Space, message, Tree } from 'antd';
import { PlusOutlined, SearchOutlined, FolderOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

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

  const filteredSelectMaterials = materialInfos.filter(m => {
    const matchSearch = !materialSearch || m.name.includes(materialSearch) || m.code?.includes(materialSearch);
    const matchCat = !selectCatFilter || m.categoryName === categoryList.find(c => c.id === selectCatFilter)?.name;
    return matchSearch && matchCat;
  });

  const allCategories = ['视频类', '油耗类'];

  const itemColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '配件名称', dataIndex: 'materialName', width: 180 },
    { title: '配件编码', dataIndex: 'materialCode', width: 120, render: v => v || '-' },
    { title: '型号规格', dataIndex: 'model', width: 160, render: v => v || '-' },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 120, render: v => v || '-' },
    {
      title: '类型', dataIndex: 'isKit', width: 120,
      render: (v, _, idx) => (
        <Select size="small" value={v ? 'kit' : 'optional'} onChange={val => {
          const updated = [...editItems];
          updated[idx] = { ...updated[idx], isKit: val === 'kit' };
          setEditItems(updated);
        }} style={{ width: 110 }}>
          <Select.Option value="kit"><Tag color="blue">必选（套装）</Tag></Select.Option>
          <Select.Option value="optional"><Tag color="orange">可选购</Tag></Select.Option>
        </Select>
      ),
    },
    {
      title: '操作', width: 60,
      render: (_, __, idx) => (
        <Button type="link" danger size="small" onClick={() => setEditItems(editItems.filter((_, i) => i !== idx))}>删除</Button>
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
    if (!editCategory.trim()) { message.warning('请选择产品分类'); return; }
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

  // 打开选择物料弹窗
  const openSelectMaterial = () => {
    setMaterialSearch('');
    setSelectCatFilter(null);
    setSelectedMaterialKeys([]);
    setSelectModalOpen(true);
  };

  // 确认选择物料
  const confirmSelectMaterial = () => {
    if (selectedMaterialKeys.length === 0) { message.warning('请至少选择一个配件'); return; }
    const selected = materialInfos.filter(m => selectedMaterialKeys.includes(m.id));
    const existingCodes = new Set(editItems.map(i => i.materialCode));
    const newItems = selected
      .filter(m => !existingCodes.has(m.code))
      .map(m => ({
        id: genId('PCI'),
        materialName: m.name,
        materialCode: m.code || '',
        model: m.model || '',
        manufacturer: m.manufacturerShort || m.manufacturer || '',
        isKit: true,
        defaultQty: 1,
      }));
    const duplicates = selected.filter(m => existingCodes.has(m.code)).length;
    setEditItems([...editItems, ...newItems]);
    setSelectModalOpen(false);
    if (duplicates > 0) message.info(`已跳过 ${duplicates} 个重复配件`);
    else message.success(`已添加 ${newItems.length} 个配件`);
  };

  const listColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '产品分类', dataIndex: 'category', width: 150 },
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
        title={editing ? '编辑产品组成' : '新增产品组成'}
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        width={900}
        okText="保存"
        cancelText="取消"
      >
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontSize: 13, color: '#666', marginBottom: 4 }}>产品分类 <span style={{ color: 'red' }}>*</span></div>
            <Select value={editCategory} onChange={setEditCategory} placeholder="请选择产品分类" style={{ width: 200 }} showSearch>
              {allCategories.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}
            </Select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
            <span style={{ fontWeight: 'bold' }}>配件组成</span>
            <Button type="link" icon={<PlusOutlined />} onClick={openSelectMaterial}>添加配件</Button>
          </div>

          <Table
            columns={itemColumns}
            dataSource={editItems}
            rowKey="id"
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 800 }}
          />
          {editItems.length === 0 && (
            <div style={{ textAlign: 'center', padding: 24, color: '#bbb' }}>暂无配件，点击上方按钮添加</div>
          )}
        </div>
      </Modal>

      {/* 选择物料弹窗 */}
      <Modal
        title="选择物料"
        open={selectModalOpen}
        onOk={confirmSelectMaterial}
        onCancel={() => setSelectModalOpen(false)}
        width={1000}
        okText="确定"
        cancelText="取消"
      >
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ width: 180, borderRight: '1px solid #f0f0f0', paddingRight: 16 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8 }}>物料分类</div>
            <Tree
              treeData={categoryTree}
              selectedKeys={selectCatFilter ? [selectCatFilter] : []}
              onSelect={(keys) => setSelectCatFilter(keys[0] || null)}
              defaultExpandAll
            />
          </div>
          <div style={{ flex: 1 }}>
            <Input
              placeholder="搜索物料名称/编码"
              value={materialSearch}
              onChange={e => setMaterialSearch(e.target.value)}
              style={{ width: 220, marginBottom: 12 }}
              allowClear
              prefix={<SearchOutlined style={{ color: '#bbb' }} />}
            />
            <Table
              size="small"
              rowSelection={{
                type: 'checkbox',
                selectedRowKeys: selectedMaterialKeys,
                onChange: setSelectedMaterialKeys,
              }}
              columns={[
                { title: '物料编码', dataIndex: 'code', width: 80 },
                { title: '物料名称', dataIndex: 'name', width: 130 },
                { title: '规格型号', dataIndex: 'model', width: 140 },
                { title: '生产厂家', dataIndex: 'manufacturerShort', width: 100 },
                { title: '单位', dataIndex: 'unit', width: 60 },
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
