import { useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, Card, message, Space, Tag, InputNumber, Divider, Empty, Typography, Radio, Cascader } from 'antd';
import { PlusOutlined, SearchOutlined, AppstoreOutlined, InboxOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';


// 分区标题组件
function SectionTitle({ icon, children, extra }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <div style={{ width: 3, height: 16, borderRadius: 2, background: '#1677ff' }} />
      <span style={{ fontSize: 14, fontWeight: 600, color: '#1f1f1f' }}>
        {icon && <span style={{ marginRight: 6 }}>{icon}</span>}
        {children}
      </span>
      <div style={{ flex: 1 }} />
      {extra}
    </div>
  );
}

const STATUSES = ['启用', '停用'];
const DEVICE_MODELS = ['3068', '5068', '6068', '3168', '5168', '6168', '货仓监控', '一体机', '值班室监控'];

export default function QuotationTemplate() {
  const [list, setList] = useState(getData('quotationTemplates') || []);
  const [catFilter, setCatFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewRecord, setViewRecord] = useState(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [form] = Form.useForm();
  const [items, setItems] = useState([]);
  const [materialList] = useState(getData('materialInfos') || []);
  const [templateCategory, setTemplateCategory] = useState('');
  // 权限字段：全员可见 / 部分人员可见（可见人员从用户列表选择）
  const users = getData('users') || [];
  const [visibleScope, setVisibleScope] = useState('all');
  const [visibleUsers, setVisibleUsers] = useState([]);

  const save = (d) => { setList(d); setData('quotationTemplates', d); };

  // 产品分类/产品版本选项（数据源：产品分类页面的 productCategories，一级=产品类别，二级=产品版本）
  const productCats = getData('productCategories') || [];
  // 产品分类选项（一级：产品类别，用于列表筛选）
  const categoryOptions = productCats.filter(c => !c.parentId).map(c => c.name);
  // 级联选项：产品分类（一级）→ 产品版本（二级）
  const cascaderOptions = productCats.filter(c => !c.parentId).map(c => ({
    value: c.name,
    label: c.name,
    children: productCats.filter(x => x.parentId === c.id).map(x => ({ value: x.name, label: x.name })),
  }));

  // 报价模板类别选项（从产品组成表获取）
  const productCompositions = getData('productCompositions') || [];
  const templateCategoryOptions = [...new Set(productCompositions.map(p => p.category).filter(Boolean))];

  // 过滤列表
  const filteredList = list.filter(t => {
    const matchCat = !catFilter || t.category === catFilter;
    const matchName = !nameFilter || t.name.includes(nameFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchCat && matchName && matchStatus;
  });

  // 计算合计（仅勾选设备）
  const calcEquipmentTotal = (itemList) =>
    itemList.filter(i => (i.quantity || 0) > 0).reduce((sum, i) => sum + (Number(i.factoryPrice) || 0) * (Number(i.quantity) || 0), 0);
  const calcQuoteTotal = (itemList) =>
    itemList.filter(i => (i.quantity || 0) > 0).reduce((sum, i) => sum + (Number(i.guidePrice) || 0) * (Number(i.quantity) || 0), 0);

  // 根据报价模板类别自动带入配件
  const loadItemsFromComposition = (category) => {
    const composition = productCompositions.find(p => p.category === category);
    if (!composition) {
      setItems([]);
      return;
    }
    const newItems = (composition.items || []).map(item => {
      // 自动读取进货价（第一个供应商的quote）
      const material = materialList.find(m => m.code === item.materialCode);
      const purchasePrice = (material?.suppliers && material.suppliers.length > 0) ? material.suppliers[0].quote || 0 : 0;
      return {
        id: genId('QI'),
        materialId: material?.id || '',
        materialName: item.materialName,
        materialCode: item.materialCode || '',
        model: item.model || '',
        manufacturer: item.manufacturer || '',
        isKit: item.isKit,
        purchasePrice,
        factoryPrice: 0,
        guidePrice: 0,
        quantity: 0,
      };
    });
    setItems(newItems);
  };

  // 新增
  const handleAdd = () => {
    setEditing(null);
    setItems([]);
    setTemplateCategory('');
    setVisibleScope('all');
    setVisibleUsers([]);
    form.resetFields();
    form.setFieldsValue({ category: undefined, version: undefined });
    setModalOpen(true);
  };

  // 编辑
  const handleEdit = (record) => {
    setEditing(record);
    setItems(record.items || []);
    setTemplateCategory(record.templateCategory || '');
    setVisibleScope(record.visibleScope || 'all');
    setVisibleUsers(record.visibleUsers || []);
    form.setFieldsValue({
      ...record,
      // 分类/版本合并为级联值回显
      catVer: record.version ? [record.category, record.version] : (record.category ? [record.category] : []),
    });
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
      if (!templateCategory) {
        message.warning('请选择报价模板类别');
        return;
      }
      if (visibleScope === 'partial' && visibleUsers.length === 0) {
        message.warning('请选择可见人员');
        return;
      }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      // 只保留已选用（数量>0）的物料，未选用物料不保存在模板中
      const keptItems = items.filter(i => (i.quantity || 0) > 0);
      // 级联选择值拆分为 产品分类 + 产品版本
      const { catVer, ...rest } = v;
      const [category, version] = catVer || [];
      const record = {
        id: editing ? editing.id : genId('QT'),
        ...rest,
        category: category || '',
        version: version || '',
        templateCategory,
        visibleScope,
        visibleUsers,
        items: keptItems,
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

  const columns = [
    { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
    { title: '产品名称', dataIndex: 'name', width: 150 },
    { title: '产品分类', dataIndex: 'category', width: 130 },
    { title: '产品版本', dataIndex: 'version', width: 160 },
    { title: '设备型号', dataIndex: 'deviceModel', width: 120 },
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

  const getItemIdx = (id) => items.findIndex(i => i.id === id);

  // 权限展示辅助：用户 id -> 姓名（账号）
  const userNameOf = (id) => {
    const u = users.find(x => x.id === id);
    return u ? `${u.name}（${u.account}）` : id;
  };
  const renderVisibleInfo = (scope, uids) => {
    if (scope === 'partial' && uids && uids.length > 0) {
      return `部分人员可见：${uids.map(userNameOf).join('、')}`;
    }
    return '全员可见';
  };

  const buildItemColumns = (isKitSection) => [
    { title: '序号', width: 50, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 140, render: v => <span style={{ fontWeight: 600, fontSize: 13 }}>{v}</span> },
    { title: '型号规格', dataIndex: 'model', width: 120, render: v => v || '-' },
    { title: '厂家', dataIndex: 'manufacturer', width: 90, render: v => v || '-' },
    {
      title: '进货价', width: 80, align: 'right',
      render: (_, record) => record.purchasePrice || '-',
    },
    {
      title: '出厂价', width: 100,
      render: (_, record) => (
        <InputNumber size="small" min={0} precision={2} value={record.factoryPrice}
          onChange={v => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'factoryPrice', v); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '销售指导价', width: 100,
      render: (_, record) => (
        <InputNumber size="small" min={0} precision={2} value={record.guidePrice}
          onChange={v => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'guidePrice', v); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '数量', width: 120, align: 'center',
      render: (_, record) => (
        <InputNumber size="small" min={0} value={record.quantity}
          onChange={v => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'quantity', v); }}
          style={{ width: 105 }} />
      ),
    },
    {
      title: '选用状态', width: 80, align: 'center',
      render: (_, record) => (record.quantity || 0) > 0
        ? <Tag color="green">已选用</Tag>
        : <Tag>未选用</Tag>,
    },
  ];

  const viewColumns = [
    { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 150 },
    { title: '物料编码', dataIndex: 'materialCode', width: 110 },
    { title: '型号规格', dataIndex: 'model', width: 130 },
    { title: '厂家简称', dataIndex: 'manufacturer', width: 100 },
    { title: '进货价', dataIndex: 'purchasePrice', width: 90, align: 'right', render: v => v || '-' },
    { title: '出厂价', dataIndex: 'factoryPrice', width: 110, align: 'right', render: v => v || '-' },
    { title: '销售指导价', dataIndex: 'guidePrice', width: 110, align: 'right', render: v => v || '-' },
    { title: '数量', dataIndex: 'quantity', width: 80, align: 'center' },
    {
      title: '选用状态', width: 90, align: 'center',
      render: (_, r) => (r.quantity || 0) > 0
        ? <Tag color="green">已选用</Tag>
        : <Tag>未选用</Tag>,
    },
  ];

  return (
    <Card>
      {/* 搜索栏 */}
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span>产品分类:</span>
        <Select value={catFilter} onChange={setCatFilter} style={{ width: 160 }} placeholder="请选择产品分类" allowClear options={categoryOptions.map(c => ({ value: c, label: c }))} />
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
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AppstoreOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <span>{editing ? '编辑报价模板' : '新增报价模板'}</span>
          </div>
        }
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        width={1250}
        okText="保存"
        cancelText="取消"
        styles={{
          header: { paddingBottom: 12, borderBottom: '1px solid #f0f0f0', marginBottom: 0 },
          body: { paddingTop: 20, maxHeight: '75vh', overflowY: 'auto' },
          footer: { paddingTop: 16 },
        }}
      >
        <Form form={form} layout="vertical">
          {/* 基本信息 */}
          <SectionTitle icon={<AppstoreOutlined />}>基本信息</SectionTitle>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 24px', marginBottom: 20, paddingLeft: 11 }}>
            <Form.Item name="name" label="产品名称" rules={[{ required: true, message: '请输入' }]} style={{ marginBottom: 0 }}>
              <Input />
            </Form.Item>
            <Form.Item label={<span><span style={{ color: '#ff4d4f' }}>*</span> 报价模板类别</span>} style={{ marginBottom: 0 }}>
              <Select
                value={templateCategory}
                onChange={(val) => {
                  if (items.length > 0) {
                    Modal.confirm({
                      title: '确认切换',
                      content: '切换报价模板类别将重置当前物料组成，是否继续？',
                      onOk: () => { setTemplateCategory(val); loadItemsFromComposition(val); },
                    });
                  } else {
                    setTemplateCategory(val);
                    loadItemsFromComposition(val);
                  }
                }}
                placeholder="请选择报价模板类别"
                options={templateCategoryOptions.map(c => ({ value: c, label: c }))}
              />
            </Form.Item>
            <Form.Item name="catVer" label="产品分类/版本" rules={[{ required: true, message: '请选择' }]} style={{ marginBottom: 0 }}>
              <Cascader
                placeholder="请选择产品分类及版本"
                options={cascaderOptions}
                onChange={(val) => {
                  const [c, v] = val || [];
                  form.setFieldsValue({ category: c || '', version: v || '' });
                }}
              />
            </Form.Item>
            <Form.Item name="deviceModel" label="设备型号" rules={[{ required: true, message: '请选择' }]} style={{ marginBottom: 0 }}>
              <Select placeholder="请选择设备型号" options={DEVICE_MODELS.map(m => ({ value: m, label: m }))} />
            </Form.Item>
            <Form.Item name="status" label="状态" initialValue="启用" style={{ marginBottom: 0 }}>
              <Select options={STATUSES.map(s => ({ value: s, label: s }))} />
            </Form.Item>
            <Form.Item label="权限" style={{ marginBottom: 0 }}>
              <Radio.Group value={visibleScope} onChange={e => setVisibleScope(e.target.value)}>
                <Radio value="all">全员可见</Radio>
                <Radio value="partial">部分人员可见</Radio>
              </Radio.Group>
            </Form.Item>
            {visibleScope === 'partial' && (
              <Form.Item label={<span><span style={{ color: '#ff4d4f' }}>*</span> 可见人员</span>} style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                <Select
                  mode="multiple"
                  placeholder="请选择可见人员"
                  value={visibleUsers}
                  onChange={setVisibleUsers}
                  options={users.map(u => ({ value: u.id, label: `${u.name}（${u.account}）` }))}
                  optionFilterProp="label"
                  showSearch
                />
              </Form.Item>
            )}
          </div>

          <Divider style={{ margin: '0 0 20px 0', borderColor: '#f0f0f0' }} />

          {/* 套装必选 */}
          <SectionTitle icon={<InboxOutlined />}>
            套装必选
            <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
              {items.filter(i => i.isKit).length}
            </Tag>
          </SectionTitle>
          <Table
            columns={buildItemColumns(true)}
            dataSource={items.filter(i => i.isKit)}
            rowKey="id"
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 1000 }}
            style={{ marginBottom: 20 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="选择报价模板类别后自动带入" style={{ padding: '16px 0' }} /> }}
          />

          {/* 可选购 */}
          <SectionTitle icon={<InboxOutlined />}>
            可选购
            <Tag color="orange" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
              {items.filter(i => !i.isKit).length}
            </Tag>
          </SectionTitle>
          <Table
            columns={buildItemColumns(false)}
            dataSource={items.filter(i => !i.isKit)}
            rowKey="id"
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 1000 }}
            style={{ marginBottom: 8 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无可选购物料" style={{ padding: '16px 0' }} /> }}
          />

          {/* 合计 + 预览按钮 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 0', borderTop: '1px solid #f0f0f0', marginTop: 8 }}>
            <div style={{ display: 'flex', gap: 24, fontWeight: 'bold' }}>
              <span>设备费合计（出厂价×数量）：{calcEquipmentTotal(items).toFixed(2)} 元</span>
              <span>报价合计（销售指导价×数量）：{calcQuoteTotal(items).toFixed(2)} 元</span>
            </div>
            <Button type="primary" onClick={() => setPreviewOpen(true)}>预览</Button>
          </div>
        </Form>
      </Modal>

      {/* 预览弹窗 */}
      <Modal
        title="报价模板预览"
        open={previewOpen}
        onCancel={() => setPreviewOpen(false)}
        footer={<Button onClick={() => setPreviewOpen(false)}>关闭</Button>}
        width={1100}
      >
        <div>
          <div style={{ marginBottom: 16, display: 'flex', gap: 32, flexWrap: 'wrap' }}>
            <div><strong>产品名称：</strong>{form.getFieldValue('name') || '-'}</div>
            <div><strong>设备型号：</strong>{form.getFieldValue('deviceModel') || '-'}</div>
            <div><strong>报价模板类别：</strong>{templateCategory || '-'}</div>
            <div><strong>产品分类：</strong>{form.getFieldValue('category') || '-'}</div>
            <div><strong>产品版本：</strong>{form.getFieldValue('version') || '-'}</div>
            <div><strong>权限：</strong>{renderVisibleInfo(visibleScope, visibleUsers)}</div>
          </div>

          {/* 套装必选 */}
          <SectionTitle icon={<InboxOutlined />}>
            套装必选
            <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
              {items.filter(i => i.isKit && (i.quantity || 0) > 0).length}
            </Tag>
          </SectionTitle>
          <Table
            columns={viewColumns}
            dataSource={items.filter(i => i.isKit && (i.quantity || 0) > 0)}
            rowKey="id"
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 1000 }}
            style={{ marginBottom: 20 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无套装必选物料" style={{ padding: '16px 0' }} /> }}
          />

          {/* 可选购 */}
          <SectionTitle icon={<InboxOutlined />}>
            可选购
            <Tag color="orange" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
              {items.filter(i => !i.isKit && (i.quantity || 0) > 0).length}
            </Tag>
          </SectionTitle>
          <Table
            columns={viewColumns}
            dataSource={items.filter(i => !i.isKit && (i.quantity || 0) > 0)}
            rowKey="id"
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 1000 }}
            style={{ marginBottom: 8 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无可选购物料" style={{ padding: '16px 0' }} /> }}
          />

          {/* 合计 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', padding: '12px 0', borderTop: '1px solid #f0f0f0', marginTop: 8 }}>
            <span>设备费合计（出厂价×数量）：{calcEquipmentTotal(items).toFixed(2)} 元</span>
            <span>报价合计（销售指导价×数量）：{calcQuoteTotal(items).toFixed(2)} 元</span>
          </div>
        </div>
      </Modal>

      {/* 查看弹窗 */}
      <Modal
        title="查看报价模板"
        open={viewModalOpen}
        onCancel={() => setViewModalOpen(false)}
        footer={<Button onClick={() => setViewModalOpen(false)}>关闭</Button>}
        width={1100}
      >
        {viewRecord && (
          <div>
            <SectionTitle icon={<AppstoreOutlined />}>基本信息</SectionTitle>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 24px', marginBottom: 20, paddingLeft: 11 }}>
              <div><strong>产品名称：</strong>{viewRecord.name}</div>
              <div><strong>设备型号：</strong>{viewRecord.deviceModel || '-'}</div>
              <div><strong>报价模板类别：</strong>{viewRecord.templateCategory || '-'}</div>
              <div><strong>产品分类/版本：</strong>{viewRecord.category}{viewRecord.version ? ` / ${viewRecord.version}` : ''}</div>
              <div><strong>状态：</strong><Tag color={viewRecord.status === '启用' ? 'green' : 'red'}>{viewRecord.status || '-'}</Tag></div>
              <div><strong>权限：</strong>{renderVisibleInfo(viewRecord.visibleScope, viewRecord.visibleUsers)}</div>
            </div>

            <Divider style={{ margin: '0 0 20px 0', borderColor: '#f0f0f0' }} />

            {/* 套装必选 */}
            <SectionTitle icon={<InboxOutlined />}>
              套装必选
              <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                {(viewRecord.items || []).filter(i => i.isKit && (i.quantity || 0) > 0).length}
              </Tag>
            </SectionTitle>
            <Table
              columns={viewColumns}
              dataSource={(viewRecord.items || []).filter(i => i.isKit && (i.quantity || 0) > 0)}
              rowKey="id"
              pagination={false}
              size="small"
              bordered
              scroll={{ x: 1000 }}
              style={{ marginBottom: 20 }}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无套装必选物料" style={{ padding: '16px 0' }} /> }}
            />

            {/* 可选购 */}
            <SectionTitle icon={<InboxOutlined />}>
              可选购
              <Tag color="orange" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                {(viewRecord.items || []).filter(i => !i.isKit && (i.quantity || 0) > 0).length}
              </Tag>
            </SectionTitle>
            <Table
              columns={viewColumns}
              dataSource={(viewRecord.items || []).filter(i => !i.isKit && (i.quantity || 0) > 0)}
              rowKey="id"
              pagination={false}
              size="small"
              bordered
              scroll={{ x: 1000 }}
              style={{ marginBottom: 8 }}
              locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无可选购物料" style={{ padding: '16px 0' }} /> }}
            />

            {/* 合计 */}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', padding: '12px 0', borderTop: '1px solid #f0f0f0', marginTop: 8 }}>
              <span>设备费合计（出厂价×数量）：{calcEquipmentTotal(viewRecord.items || []).toFixed(2)} 元</span>
              <span>报价合计（销售指导价×数量）：{calcQuoteTotal(viewRecord.items || []).toFixed(2)} 元</span>
            </div>
          </div>
        )}
      </Modal>
    </Card>
  );
}
