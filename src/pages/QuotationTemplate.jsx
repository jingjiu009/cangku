import { useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, Card, message, Space, Tag, InputNumber } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const STATUSES = ['启用', '停用'];
const PURCHASE_METHODS = ['航易采购', '客户自购'];

export default function QuotationTemplate() {
  const [list, setList] = useState(getData('quotationTemplates') || []);
  const [catFilter, setCatFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [selectModalOpen, setSelectModalOpen] = useState(false);
  const [quickModalOpen, setQuickModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewRecord, setViewRecord] = useState(null);
  const [form] = Form.useForm();
  const [items, setItems] = useState([]);
  const [supSearch, setSupSearch] = useState('');
  const [supSelectedKeys, setSupSelectedKeys] = useState([]);
  const [materialList] = useState(getData('materialInfos') || []);
  const [quickSearchCat, setQuickSearchCat] = useState('');
  const [quickSearchName, setQuickSearchName] = useState('');
  const [quickSelectedKey, setQuickSelectedKey] = useState('');

  const save = (d) => { setList(d); setData('quotationTemplates', d); };

  // 获取所有产品分类（从物料信息中提取）
  const allCategories = [...new Set(materialList.map(m => m.categoryName).filter(Boolean))];

  // 获取产品版本（从已有模板中提取）
  const allVersions = [...new Set(list.map(t => t.version).filter(Boolean))];

  // 过滤列表
  const filteredList = list.filter(t => {
    const matchCat = !catFilter || t.category === catFilter;
    const matchName = !nameFilter || t.name.includes(nameFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchCat && matchName && matchStatus;
  });

  // 计算合计
  const calcEquipmentTotal = (itemList) =>
    itemList.filter(i => i.purchaseMethod === '航易采购').reduce((sum, i) => sum + (Number(i.unitPrice) || 0) * (Number(i.quantity) || 0), 0);
  const calcQuoteTotal = (itemList) =>
    itemList.reduce((sum, i) => sum + (Number(i.unitPrice) || 0) * (Number(i.quantity) || 0), 0);

  // 新增
  const handleAdd = () => {
    setEditing(null);
    setItems([]);
    form.resetFields();
    setModalOpen(true);
  };

  // 编辑
  const handleEdit = (record) => {
    setEditing(record);
    setItems(record.items || []);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  // 查看
  const handleView = (record) => {
    setViewRecord(record);
    setViewModalOpen(true);
  };

  // 保存
  const handleOk = () => {
    form.validateFields().then(v => {
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const record = {
        id: editing ? editing.id : genId('QT'),
        ...v,
        items,
        updater: '当前操作员',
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
    });
  };

  // 打开配件选择弹窗
  const openSelectModal = () => {
    setSupSelectedKeys([]);
    setSupSearch('');
    setSelectModalOpen(true);
  };

  // 确认选择配件
  const handleSelectConfirm = () => {
    if (supSelectedKeys.length === 0) {
      message.warning('请至少选择一个配件');
      return;
    }
    const selected = materialList.filter(m => supSelectedKeys.includes(m.id));
    const newItems = selected.map(m => ({
      id: genId('QI'),
      materialId: m.id,
      materialName: m.name,
      materialCode: m.code,
      model: m.model || '',
      purchaseMethod: '航易采购',
      manufacturer: m.manufacturerShort || m.manufacturer || '',
      quantity: 1,
      unitPrice: 0,
    }));
    setItems([...items, ...newItems]);
    setSelectModalOpen(false);
    message.success(`已添加 ${newItems.length} 个配件`);
  };

  // 删除配件
  const handleDeleteItem = (idx) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  // 更新配件字段
  const handleUpdateItem = (idx, field, value) => {
    const updated = [...items];
    updated[idx] = { ...updated[idx], [field]: value };
    setItems(updated);
  };

  // 快速生成 - 打开弹窗
  const openQuickModal = () => {
    setQuickSelectedKey('');
    setQuickSearchCat('');
    setQuickSearchName('');
    setQuickModalOpen(true);
  };

  // 快速生成 - 确认
  const handleQuickConfirm = () => {
    if (!quickSelectedKey) {
      message.warning('请选择一个模板');
      return;
    }
    const source = list.find(t => t.id === quickSelectedKey);
    if (source) {
      setItems((source.items || []).map(item => ({ ...item, id: genId('QI') })));
      message.success('已复制模板配件');
    }
    setQuickModalOpen(false);
  };

  // 配件选择弹窗的过滤列表
  const filteredMaterials = materialList.filter(m => {
    if (!supSearch) return true;
    return m.name.includes(supSearch) || (m.code || '').includes(supSearch);
  });

  // 快速生成弹窗的过滤列表
  const filteredQuickList = list.filter(t => {
    const matchCat = !quickSearchCat || t.category === quickSearchCat;
    const matchName = !quickSearchName || t.name.includes(quickSearchName);
    return matchCat && matchName;
  });

  const columns = [
    { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
    { title: '产品分类', dataIndex: 'category', width: 130 },
    { title: '产品版本', dataIndex: 'version', width: 160 },
    { title: '产品名称', dataIndex: 'name', width: 150 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color={v === '启用' ? 'green' : 'red'}>{v}</Tag> },
    { title: '更新人', dataIndex: 'updater', width: 100 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 120, render: (_, r) => (
        <Space>
          <Button type="link" onClick={() => handleView(r)}>查看</Button>
          <Button type="link" onClick={() => handleEdit(r)}>编辑</Button>
        </Space>
      ),
    },
  ];

  const itemColumns = [
    { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
    {
      title: '配件名称', width: 200, render: (_, __, idx) => (
        <Button size="small" onClick={() => {
          // 单独打开选择替换该行的配件
          setSupSelectedKeys([]);
          setSelectModalOpen(true);
          // 保存当前操作索引
          window._replaceItemIdx = idx;
        }}>选择配件</Button>
      ),
    },
    {
      title: '采购方式', width: 120, render: (_, __, idx) => (
        <Select size="small" value={items[idx]?.purchaseMethod} onChange={v => handleUpdateItem(idx, 'purchaseMethod', v)} style={{ width: '100%' }} options={PURCHASE_METHODS.map(m => ({ value: m, label: m }))} />
      ),
    },
    { title: '厂家简称', dataIndex: 'manufacturer', width: 100, render: (v, _, idx) => items[idx]?.manufacturer || '-' },
    { title: '型号规格', dataIndex: 'model', width: 120, render: (v, _, idx) => items[idx]?.model || '-' },
    {
      title: '数量', width: 100, render: (_, __, idx) => (
        <InputNumber size="small" min={1} value={items[idx]?.quantity} onChange={v => handleUpdateItem(idx, 'quantity', v)} style={{ width: '100%' }} />
      ),
    },
    {
      title: '公司标准售价', width: 120, render: (_, __, idx) => {
        const item = items[idx];
        if (item?.purchaseMethod === '客户自购') return '/';
        return item?.unitPrice ? `${item.unitPrice}元/个` : '';
      },
    },
    {
      title: '操作', width: 60, render: (_, __, idx) => (
        <Button type="link" danger size="small" onClick={() => handleDeleteItem(idx)}>删除</Button>
      ),
    },
  ];

  const viewColumns = [
    { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
    { title: '配件名称', dataIndex: 'materialName', width: 150 },
    { title: '配件编码', dataIndex: 'materialCode', width: 100 },
    { title: '采购方式', dataIndex: 'purchaseMethod', width: 100 },
    { title: '厂家简称', dataIndex: 'manufacturer', width: 100 },
    { title: '型号规格', dataIndex: 'model', width: 120 },
    { title: '数量', dataIndex: 'quantity', width: 80 },
    { title: '公司标准售价', dataIndex: 'unitPrice', width: 120, render: v => v ? `${v}元/个` : '-' },
  ];

  return (
    <Card>
      {/* 搜索栏 */}
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span>产品分类:</span>
        <Select value={catFilter} onChange={setCatFilter} style={{ width: 160 }} placeholder="请选择产品分类" allowClear options={allCategories.map(c => ({ value: c, label: c }))} />
        <span>产品名称:</span>
        <Input value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 180 }} placeholder="请输入产品名称" allowClear />
        <span>状态:</span>
        <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }} placeholder="请选择" allowClear options={STATUSES.map(s => ({ value: s, label: s }))} />
        <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
        <Button onClick={() => { setCatFilter(''); setNameFilter(''); setStatusFilter(''); }}>重置</Button>
      </div>

      {/* 新增按钮 */}
      <div style={{ marginBottom: 12 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增</Button>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1100 }} />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={editing ? '编辑报价模板' : '新增报价模板'}
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        width={900}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <div style={{ display: 'flex', gap: 40 }}>
            <div style={{ flex: 1 }}>
              <Form.Item name="name" label="产品名称" rules={[{ required: true, message: '请输入' }]}><Input /></Form.Item>
              <Form.Item name="category" label="产品分类" rules={[{ required: true, message: '请选择' }]}>
                <Select placeholder="请选择" options={allCategories.map(c => ({ value: c, label: c }))} />
              </Form.Item>
            </div>
            <div style={{ flex: 1 }}>
              <Form.Item name="status" label="状态" initialValue="启用">
                <Select options={STATUSES.map(s => ({ value: s, label: s }))} />
              </Form.Item>
              <Form.Item name="version" label="产品版本">
                <Select placeholder="请选择" options={allVersions.map(v => ({ value: v, label: v }))} allowClear />
              </Form.Item>
            </div>
          </div>

          <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontWeight: 'bold' }}>报价模版组成</span>
            <Button type="link" onClick={openSelectModal}>添加配件</Button>
            <Button type="link" onClick={openQuickModal}>快速生成</Button>
          </div>

          <Table
            columns={itemColumns}
            dataSource={items}
            rowKey={(r) => r.id}
            pagination={false}
            size="small"
            scroll={{ x: 900 }}
            footer={() => (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                <span>设备费合计：{calcEquipmentTotal(items).toFixed(2)}元</span>
                <span>报价合计：{calcQuoteTotal(items).toFixed(2)}元</span>
              </div>
            )}
          />
        </Form>
      </Modal>

      {/* 配件选择弹窗 */}
      <Modal
        title="配件选择"
        open={selectModalOpen}
        onOk={handleSelectConfirm}
        onCancel={() => setSelectModalOpen(false)}
        width={900}
        okText="选择"
        cancelText="取消"
      >
        <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
          <span>配件名称:</span>
          <Input value={supSearch} onChange={e => setSupSearch(e.target.value)} style={{ width: 200 }} placeholder="请输入配件名称" allowClear />
          <Button type="primary">查询</Button>
        </div>
        <Table
          rowSelection={{
            type: 'checkbox',
            selectedRowKeys: supSelectedKeys,
            onChange: (keys) => setSupSelectedKeys(keys),
          }}
          columns={[
            { title: '配件类别', dataIndex: 'categoryName', width: 120 },
            { title: '配件名称', dataIndex: 'name', width: 180 },
            { title: '配件版本', dataIndex: 'version', width: 100 },
            { title: '规格型号', dataIndex: 'model', width: 120 },
            { title: '配件编码', dataIndex: 'code', width: 100 },
            {
              title: '缺省供应商报价(元)', width: 140, render: (_, r) => {
                const sup = (r.suppliers || [])[0];
                return sup?.quote || '-';
              }
            },
          ]}
          dataSource={filteredMaterials}
          rowKey="id"
          pagination={{ pageSize: 5 }}
          scroll={{ x: 800 }}
        />
      </Modal>

      {/* 快速生成弹窗 */}
      <Modal
        title="选择已有模板快速填充"
        open={quickModalOpen}
        onOk={handleQuickConfirm}
        onCancel={() => setQuickModalOpen(false)}
        width={900}
        okText="确认选择"
        cancelText="取消"
      >
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <span>产品分类:</span>
          <Select value={quickSearchCat} onChange={setQuickSearchCat} style={{ width: 160 }} placeholder="请选择产品分类" allowClear options={allCategories.map(c => ({ value: c, label: c }))} />
          <span>产品名称:</span>
          <Input value={quickSearchName} onChange={e => setQuickSearchName(e.target.value)} style={{ width: 180 }} placeholder="请输入产品名称" allowClear />
          <Button type="primary">查询</Button>
          <Button onClick={() => { setQuickSearchCat(''); setQuickSearchName(''); }}>重置</Button>
        </div>
        <Table
          rowSelection={{
            type: 'radio',
            selectedRowKeys: quickSelectedKey ? [quickSelectedKey] : [],
            onChange: (keys) => setQuickSelectedKey(keys[0] || ''),
          }}
          columns={[
            { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
            { title: '产品名称', dataIndex: 'name', width: 150 },
            { title: '产品分类', dataIndex: 'category', width: 130 },
            { title: '产品版本', dataIndex: 'version', width: 160 },
            { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color={v === '启用' ? 'green' : 'red'}>{v}</Tag> },
            { title: '更新人', dataIndex: 'updater', width: 100 },
            { title: '更新时间', dataIndex: 'updateTime', width: 160 },
          ]}
          dataSource={filteredQuickList}
          rowKey="id"
          pagination={{ pageSize: 10 }}
          scroll={{ x: 900 }}
        />
      </Modal>

      {/* 查看弹窗 */}
      <Modal
        title="查看报价模板"
        open={viewModalOpen}
        onCancel={() => setViewModalOpen(false)}
        footer={<Button onClick={() => setViewModalOpen(false)}>关闭</Button>}
        width={900}
      >
        {viewRecord && (
          <div>
            <div style={{ marginBottom: 16, display: 'flex', gap: 40 }}>
              <div><strong>产品名称：</strong>{viewRecord.name}</div>
              <div><strong>产品分类：</strong>{viewRecord.category}</div>
              <div><strong>产品版本：</strong>{viewRecord.version}</div>
              <div><strong>状态：</strong><Tag color={viewRecord.status === '启用' ? 'green' : 'red'}>{viewRecord.status}</Tag></div>
            </div>
            <Table
              columns={viewColumns}
              dataSource={viewRecord.items || []}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ x: 900 }}
              footer={() => (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                  <span>设备费合计：{calcEquipmentTotal(viewRecord.items || []).toFixed(2)}元</span>
                  <span>报价合计：{calcQuoteTotal(viewRecord.items || []).toFixed(2)}元</span>
                </div>
              )}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
