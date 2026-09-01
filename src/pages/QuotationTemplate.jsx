import { useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, Card, message, Space, Tag, InputNumber, Divider, Empty, Typography, Radio, Cascader, Tabs, Popconfirm } from 'antd';
import { PlusOutlined, SearchOutlined, AppstoreOutlined, InboxOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import MaterialCartModal from '../components/MaterialCartModal';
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
  const [equipModalOpen, setEquipModalOpen] = useState(false);
  const [equipTarget, setEquipTarget] = useState('kit');
  // 定制产品选择配件时目标分组：主机/组件/耗材
  const [equipGroup, setEquipGroup] = useState('组件');
  const [curType, setCurType] = useState('general');
  // 列表类型 Tab：通用产品 / 定制产品
  const [listTab, setListTab] = useState('general');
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

  // 过滤列表（按 Tab 类型 + 搜索条件过滤，按更新时间倒序；旧数据无 type 默认按通用处理）
  const filteredList = list.filter(t => {
    const matchType = (t.type || 'general') === listTab;
    const matchCat = !catFilter || t.category === catFilter;
    const matchName = !nameFilter || t.name.includes(nameFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchType && matchCat && matchName && matchStatus;
  }).sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''));

  // 计算合计（模板只定组成物料，无数量概念，直接求和）
  const calcEquipmentTotal = (itemList) =>
    itemList.reduce((sum, i) => sum + (Number(i.factoryPrice) || 0), 0);
  const calcQuoteTotal = (itemList) =>
    itemList.reduce((sum, i) => sum + (Number(i.guidePrice) || 0), 0);
  // 定制产品报价合计（无数量概念，直接求和）
  const calcCustomFactory = (itemList) =>
    itemList.reduce((sum, i) => sum + (Number(i.factoryPrice) || 0), 0);
  const calcCustomGuide = (itemList) =>
    itemList.reduce((sum, i) => sum + (Number(i.guidePrice) || 0), 0);

  // 选择配件弹窗：确认后把物料信息带入模板（重复物料自动跳过）
  const confirmEquip = (cart) => {
    const existingIds = new Set(items.map(i => i.materialId));
    const added = [];
    cart.forEach(c => {
      if (existingIds.has(c.materialId)) return;
      const m = materialList.find(x => x.id === c.materialId) || {};
      const purchasePrice = (m.suppliers && m.suppliers.length > 0) ? m.suppliers[0].quote || 0 : 0;
      added.push({
        id: genId('QI'),
        materialId: m.id || '',
        materialName: m.name || '',
        materialCode: m.code || '',
        categoryName: m.categoryName || '',
        model: m.model || '',
        manufacturer: m.manufacturerShort || '',
        isKit: curType === 'general' ? equipTarget === 'kit' : undefined,
        // 通用模板耗材组：加入耗材组的物料标记为耗材（销售报价计算设备毛利时剔除）
        isConsumable: curType === 'general' ? equipTarget === 'consumable' : undefined,
        // 定制产品：物料归入点击按钮所在的分组（不按类别自动映射）
        group: curType === 'custom' ? (equipGroup || '组件') : undefined,
        purchasePrice,
        factoryPrice: 0,
        guidePrice: 0,
        quantity: 0,
        // 配件级配置/备注：随配件带出到销售报价，业务员不可修改
        config: '',
        remark: '',
      });
    });
    if (added.length === 0) {
      message.info('所选物料已在模板中');
    } else {
      setItems([...items, ...added]);
    }
    setEquipModalOpen(false);
  };

  const openEquipModal = (target, group) => { setEquipTarget(target); setEquipGroup(group); setEquipModalOpen(true); };

  // 新增：直接打开编辑弹窗，顶部用分类标签切换报价类型
  const handleAdd = () => {
    setCurType(listTab); // 新增默认跟随当前列表 Tab 的类型
    setEditing(null);
    setItems([]);
    setVisibleScope('all');
    setVisibleUsers([]);
    form.resetFields();
    // 定制产品名称自动填充"定制产品库"
    form.setFieldsValue({ category: undefined, version: undefined, name: listTab === 'custom' ? '定制产品库' : undefined });
    setModalOpen(true);
  };

  // 编辑
  const handleEdit = (record) => {
    setEditing(record);
    setCurType(record.type === 'custom' ? 'custom' : 'general');
    setItems(record.items || []);
    // 定制产品无权限设置，统一按全员可见处理
    setVisibleScope(record.type === 'custom' ? 'all' : (record.visibleScope || 'all'));
    setVisibleUsers(record.type === 'custom' ? [] : (record.visibleUsers || []));
    form.setFieldsValue({
      ...record,
      // 定制产品名称自动填充"定制产品库"（已有名称则保留）
      name: record.type === 'custom' ? (record.name || '定制产品库') : record.name,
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

  // 删除
  const handleDelete = (record) => {
    save(list.filter(t => t.id !== record.id));
    message.success('删除成功');
  };

  // 保存
  const handleOk = () => {
    form.validateFields().then(v => {
      if (curType === 'general' && visibleScope === 'partial' && visibleUsers.length === 0) {
        message.warning('请选择可见人员');
        return;
      }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      // 模板只定义产品的组成物料，不设数量，保存全部所选物料
      const keptItems = items;
      // 级联选择值拆分为 产品分类 + 产品版本
      const { catVer, ...rest } = v;
      const [category, version] = catVer || [];
      const record = {
        id: editing ? editing.id : genId('QT'),
        ...rest,
        category: category || '',
        version: version || '',
        type: curType === 'custom' ? 'custom' : 'general',
        // 定制产品无权限设置，统一按全员可见处理
        visibleScope: curType === 'custom' ? 'all' : visibleScope,
        visibleUsers: curType === 'custom' ? [] : visibleUsers,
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
    { title: '报价类型', dataIndex: 'type', width: 110, render: v => v === 'custom' ? <Tag color="orange">定制产品</Tag> : <Tag color="blue">通用产品</Tag> },
    { title: '产品分类', dataIndex: 'category', width: 130 },
    { title: '产品版本', dataIndex: 'version', width: 160 },
    { title: '设备型号', dataIndex: 'deviceModel', width: 120 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color={v === '启用' ? 'green' : 'red'}>{v}</Tag> },
    { title: '更新人', dataIndex: 'updater', width: 100 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 160, render: (_, r) => (
        <Space>
          <Button type="link" onClick={() => handleView(r)}>查看</Button>
          <Button type="link" onClick={() => handleEdit(r)}>编辑</Button>
          <Popconfirm title="确认删除该产品报价？" onConfirm={() => handleDelete(r)}>
            <Button type="link" danger>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const getItemIdx = (id) => items.findIndex(i => i.id === id);

  // 配件表数据源（无筛选）
  const kitAll = items.filter(i => i.isKit);
  const optionalAll = items.filter(i => !i.isKit && !i.isConsumable);
  // 耗材组：加入该组的物料标记为耗材，仅在耗材区展示
  const consumableAll = items.filter(i => i.isConsumable);
  // 定制产品清单按物料自带的分组字段归组（旧数据无 group 字段统一归入组件组）
  const groupCustomBy = (src) => ({
    '主机': src.filter(i => i.group === '主机'),
    '组件': src.filter(i => (i.group || '组件') === '组件'),
    '耗材': src.filter(i => i.group === '耗材'),
  });
  const customGroups = groupCustomBy(items);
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
    { title: '物料名称', dataIndex: 'materialName', width: 150, render: v => <span style={{ fontWeight: 600, fontSize: 13 }}>{v}</span> },
    { title: '型号规格', dataIndex: 'model', width: 130, render: v => v || '-' },
    { title: '厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
    { title: '进货价', dataIndex: 'purchasePrice', width: 100, align: 'right', render: v => (v != null && v !== '' ? Number(v).toFixed(2) : '-') },
    {
      title: '出厂价', width: 110,
      render: (_, record) => (
        <InputNumber size="small" min={0} precision={2} value={record.factoryPrice}
          onChange={v => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'factoryPrice', v); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '销售指导价', width: 110,
      render: (_, record) => (
        <InputNumber size="small" min={0} precision={2} value={record.guidePrice}
          onChange={v => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'guidePrice', v); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '配置', width: 130,
      render: (_, record) => (
        <Input size="small" value={record.config || ''} placeholder="随配件带出到报价"
          onChange={e => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'config', e.target.value); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '备注', width: 130,
      render: (_, record) => (
        <Input size="small" value={record.remark || ''} placeholder="随配件带出到报价"
          onChange={e => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'remark', e.target.value); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '操作', width: 60, align: 'center',
      render: (_, record) => <Button type="link" size="small" danger onClick={() => handleDeleteItem(getItemIdx(record.id))}>删除</Button>,
    },
  ];

  // 定制产品报价物料表列（无数量、无选用状态）
  const customItemColumns = [
    { title: '序号', width: 50, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 150, render: v => <span style={{ fontWeight: 600, fontSize: 13 }}>{v}</span> },
    { title: '物料编码', dataIndex: 'materialCode', width: 100, render: v => v || '-' },
    { title: '型号规格', dataIndex: 'model', width: 120, render: v => v || '-' },
    { title: '厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
    { title: '进货价', dataIndex: 'purchasePrice', width: 100, align: 'right', render: v => (v != null && v !== '' ? Number(v).toFixed(2) : '-') },
    {
      title: '出厂价', width: 110,
      render: (_, record) => (
        <InputNumber size="small" min={0} precision={2} value={record.factoryPrice}
          onChange={v => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'factoryPrice', v); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '销售指导价', width: 110,
      render: (_, record) => (
        <InputNumber size="small" min={0} precision={2} value={record.guidePrice}
          onChange={v => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'guidePrice', v); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '配置', width: 130,
      render: (_, record) => (
        <Input size="small" value={record.config || ''} placeholder="随配件带出到报价"
          onChange={e => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'config', e.target.value); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '备注', width: 130,
      render: (_, record) => (
        <Input size="small" value={record.remark || ''} placeholder="随配件带出到报价"
          onChange={e => { const idx = getItemIdx(record.id); if (idx >= 0) handleUpdateItem(idx, 'remark', e.target.value); }}
          style={{ width: '100%' }} />
      ),
    },
    {
      title: '操作', width: 60, align: 'center',
      render: (_, record) => <Button type="link" size="small" danger onClick={() => handleDeleteItem(getItemIdx(record.id))}>删除</Button>,
    },
  ];

  // 定制产品报价查看表列（只读）
  const viewCustomColumns = [
    { title: '序号', width: 50, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 150 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100, render: v => v || '-' },
    { title: '型号规格', dataIndex: 'model', width: 120, render: v => v || '-' },
    { title: '厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
    { title: '进货价', dataIndex: 'purchasePrice', width: 90, align: 'right', render: v => v || '-' },
    { title: '出厂价', dataIndex: 'factoryPrice', width: 110, align: 'right', render: v => v || '-' },
    { title: '销售指导价', dataIndex: 'guidePrice', width: 110, align: 'right', render: v => v || '-' },
    { title: '配置', dataIndex: 'config', width: 120, render: v => v || '-' },
    { title: '备注', dataIndex: 'remark', width: 120, render: v => v || '-' },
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
    { title: '配置', dataIndex: 'config', width: 120, render: v => v || '-' },
    { title: '备注', dataIndex: 'remark', width: 120, render: v => v || '-' },
  ];

  return (
    <Card>
      {/* 列表类型 Tab：按报价类型分开展示 */}
      <Tabs
        activeKey={listTab}
        onChange={setListTab}
        items={[
          { key: 'general', label: `通用产品（${list.filter(t => (t.type || 'general') === 'general').length}）` },
          { key: 'custom', label: `定制产品（${list.filter(t => t.type === 'custom').length}）` },
        ]}
      />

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
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1220 }} />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <AppstoreOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <span>{editing ? '编辑' : '新增'}{curType === 'custom' ? '定制产品报价' : '通用产品报价'}</span>
            <Tag color={curType === 'custom' ? 'orange' : 'blue'} style={{ marginLeft: 4 }}>{curType === 'custom' ? '定制' : '通用'}</Tag>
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
          {/* 报价类型由打开来源决定：新增跟随列表 Tab，编辑跟随记录类型；弹窗内不再切换 */}
          {/* 基本信息（紧凑排布：一行 4 字段，突出产品配件表） */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 12 }}>
            <Form.Item name="name" label="产品名称" rules={[{ required: true, message: '请输入' }]} style={{ marginBottom: 0 }}>
              <Input />
            </Form.Item>
            {curType === 'general' && (
              <>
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
              </>
            )}
            <Form.Item name="status" label="状态" initialValue="启用" style={{ marginBottom: 0 }}>
              <Select options={STATUSES.map(s => ({ value: s, label: s }))} />
            </Form.Item>
            {/* 权限/年费字段仅通用产品报价展示，定制产品报价不设置 */}
            {curType === 'general' && (
              <>
                <Form.Item label="权限" style={{ marginBottom: 0 }}>
                  <Radio.Group value={visibleScope} onChange={e => setVisibleScope(e.target.value)}>
                    <Radio value="all">全员可见</Radio>
                    <Radio value="partial">部分人员可见</Radio>
                  </Radio.Group>
                </Form.Item>
                <Form.Item name="annualFeeFloor" label="年费底价（全年）" style={{ marginBottom: 0 }}>
                  <InputNumber min={0} precision={2} prefix="¥" addonAfter="元/年" style={{ width: '100%' }} placeholder="请输入年费底价" />
                </Form.Item>
                <Form.Item name="annualFeeGuide" label="年费销售指导价（全年）" style={{ marginBottom: 0 }}>
                  <InputNumber min={0} precision={2} prefix="¥" addonAfter="元/年" style={{ width: '100%' }} placeholder="请输入年费销售指导价" />
                </Form.Item>
              </>
            )}
            {visibleScope === 'partial' && curType === 'general' && (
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

          {curType === 'custom' ? (
            <>
              {/* 定制产品清单 */}
              <SectionTitle icon={<InboxOutlined />}>
                定制产品清单
                <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                  {items.length}
                </Tag>
              </SectionTitle>
              {['主机', '组件', '耗材'].map(g => {
                const groupItems = customGroups[g] || [];
                return (
                  <div key={g} style={{ border: '1px solid #e8e8e8', borderRadius: 8, marginBottom: 12, overflow: 'hidden' }}>
                    <div style={{ background: '#fafafa', padding: '8px 12px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 'bold', fontSize: 14 }}>{g}</span>
                      <span style={{ color: '#999', fontSize: 12 }}>{groupItems.length} 种</span>
                      <div style={{ flex: 1 }} />
                      <Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => openEquipModal('custom', g)}>选择配件</Button>
                    </div>
                    <Table
                      columns={customItemColumns}
                      dataSource={groupItems}
                      rowKey="id"
                      pagination={false}
                      size="small"
                      bordered
                      scroll={{ x: 1000 }}
                      locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无该分组物料" style={{ padding: '16px 0' }} /> }}
                    />
                  </div>
                );
              })}
            </>
          ) : (
            <>
              {/* 产品配件表 */}
              <SectionTitle icon={<InboxOutlined />} extra={<Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => openEquipModal('kit')}>选择配件</Button>}>
                产品配件表
                <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                  {items.filter(i => i.isKit).length}
                </Tag>
              </SectionTitle>
              <Table
                columns={buildItemColumns(true)}
                dataSource={kitAll}
                rowKey="id"
                pagination={false}
                size="small"
                bordered
                scroll={{ x: 1060 }}
                style={{ marginBottom: 20 }}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="点击右上角「选择配件」从物料信息中添加" style={{ padding: '16px 0' }} /> }}
              />

              {/* 耗材：加入该组的物料标记为耗材，销售报价计算设备毛利时剔除 */}
              <SectionTitle icon={<InboxOutlined />} extra={<Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => openEquipModal('consumable')}>选择配件</Button>}>
                耗材
                <Tag color="green" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                  {consumableAll.length}
                </Tag>
              </SectionTitle>
              <Table
                columns={buildItemColumns(false)}
                dataSource={consumableAll}
                rowKey="id"
                pagination={false}
                size="small"
                bordered
                scroll={{ x: 1000 }}
                style={{ marginBottom: 8 }}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无耗材，点击右上角「选择配件」添加" style={{ padding: '16px 0' }} /> }}
              />

              {/* 可选购 */}
              <SectionTitle icon={<InboxOutlined />} extra={<Button size="small" type="primary" icon={<PlusOutlined />} onClick={() => openEquipModal('optional')}>选择配件</Button>}>
                可选购
                <Tag color="orange" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                  {items.filter(i => !i.isKit && !i.isConsumable).length}
                </Tag>
              </SectionTitle>
              <Table
                columns={buildItemColumns(false)}
                dataSource={optionalAll}
                rowKey="id"
                pagination={false}
                size="small"
                bordered
                scroll={{ x: 1000 }}
                style={{ marginBottom: 8 }}
                locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无可选购物料" style={{ padding: '16px 0' }} /> }}
              />
            </>
          )}

          {/* 预览按钮（出厂价/销售指导价合计展示已移除） */}
          {curType === 'general' && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '12px 0', borderTop: '1px solid #f0f0f0', marginTop: 8 }}>
              <Button type="primary" onClick={() => setPreviewOpen(true)}>预览</Button>
            </div>
          )}
        </Form>
      </Modal>

      {/* 选择配件弹窗（数据源：物料信息） */}
      <MaterialCartModal
        open={equipModalOpen}
        onCancel={() => setEquipModalOpen(false)}
        onConfirm={confirmEquip}
        title={equipTarget === 'kit' ? '选择配件（加入产品配件表）' : equipTarget === 'optional' ? '选择配件（加入可选购）' : equipTarget === 'consumable' ? '选择配件（加入耗材）' : `选择配件（加入${equipGroup || '组件'}）`}
        hideStock
        hideQty
      />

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
            <div><strong>产品分类：</strong>{form.getFieldValue('category') || '-'}</div>
            <div><strong>产品版本：</strong>{form.getFieldValue('version') || '-'}</div>
            <div><strong>权限：</strong>{renderVisibleInfo(visibleScope, visibleUsers)}</div>
          </div>

          {/* 产品配件表 */}
          <SectionTitle icon={<InboxOutlined />}>
            产品配件表
            <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
              {items.filter(i => i.isKit).length}
            </Tag>
          </SectionTitle>
          <Table
            columns={viewColumns}
            dataSource={items.filter(i => i.isKit)}
            rowKey="id"
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 1000 }}
            style={{ marginBottom: 20 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无产品配件" style={{ padding: '16px 0' }} /> }}
          />

          {/* 耗材（销售报价计算设备毛利时剔除） */}
          <SectionTitle icon={<InboxOutlined />}>
            耗材
            <Tag color="green" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
              {items.filter(i => i.isConsumable).length}
            </Tag>
          </SectionTitle>
          <Table
            columns={viewColumns}
            dataSource={items.filter(i => i.isConsumable)}
            rowKey="id"
            pagination={false}
            size="small"
            bordered
            scroll={{ x: 1000 }}
            style={{ marginBottom: 8 }}
            locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无耗材" style={{ padding: '16px 0' }} /> }}
          />

          {/* 可选购 */}
          <SectionTitle icon={<InboxOutlined />}>
            可选购
            <Tag color="orange" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
              {items.filter(i => !i.isKit && !i.isConsumable).length}
            </Tag>
          </SectionTitle>
          <Table
            columns={viewColumns}
            dataSource={items.filter(i => !i.isKit && !i.isConsumable)}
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
              <div><strong>报价类型：</strong>{viewRecord.type === 'custom' ? <Tag color="orange">定制产品报价</Tag> : <Tag color="blue">通用产品报价</Tag>}</div>
              {viewRecord.type !== 'custom' && (
                <>
                  <div><strong>设备型号：</strong>{viewRecord.deviceModel || '-'}</div>
                  <div><strong>产品分类/版本：</strong>{viewRecord.category}{viewRecord.version ? ` / ${viewRecord.version}` : ''}</div>
                  <div><strong>年费底价（全年）：</strong>{viewRecord.annualFeeFloor != null && viewRecord.annualFeeFloor !== '' ? `¥${Number(viewRecord.annualFeeFloor).toFixed(2)} 元/年` : '-'}</div>
                  <div><strong>年费销售指导价（全年）：</strong>{viewRecord.annualFeeGuide != null && viewRecord.annualFeeGuide !== '' ? `¥${Number(viewRecord.annualFeeGuide).toFixed(2)} 元/年` : '-'}</div>
                  <div><strong>权限：</strong>{renderVisibleInfo(viewRecord.visibleScope, viewRecord.visibleUsers)}</div>
                </>
              )}
              <div><strong>状态：</strong><Tag color={viewRecord.status === '启用' ? 'green' : 'red'}>{viewRecord.status || '-'}</Tag></div>
            </div>

            <Divider style={{ margin: '0 0 20px 0', borderColor: '#f0f0f0' }} />

            {viewRecord.type === 'custom' ? (
              <>
                {/* 定制产品清单（只读） */}
                <SectionTitle icon={<InboxOutlined />}>
                  定制产品清单
                  <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                    {(viewRecord.items || []).length}
                  </Tag>
                </SectionTitle>
                {['主机', '组件', '耗材'].map(g => {
                  const gItems = groupCustomBy(viewRecord.items || [])[g] || [];
                  return (
                    <div key={g} style={{ border: '1px solid #e8e8e8', borderRadius: 8, marginBottom: 12, overflow: 'hidden' }}>
                      <div style={{ background: '#fafafa', padding: '8px 12px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ fontWeight: 'bold', fontSize: 14 }}>{g}</span>
                        <span style={{ color: '#999', fontSize: 12 }}>{gItems.length} 种</span>
                      </div>
                      <Table
                        columns={viewCustomColumns}
                        dataSource={gItems}
                        rowKey="id"
                        pagination={false}
                        size="small"
                        bordered
                        scroll={{ x: 1000 }}
                        locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无该分组物料" style={{ padding: '16px 0' }} /> }}
                      />
                    </div>
                  );
                })}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', padding: '12px 0', borderTop: '1px solid #f0f0f0', marginTop: 8 }}>
                  <span>出厂价合计：{calcCustomFactory(viewRecord.items || []).toFixed(2)} 元</span>
                  <span>销售指导价合计：{calcCustomGuide(viewRecord.items || []).toFixed(2)} 元</span>
                </div>
              </>
            ) : (
              <>
                {/* 产品配件表 */}
                <SectionTitle icon={<InboxOutlined />}>
                  产品配件表
                  <Tag color="blue" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                    {(viewRecord.items || []).filter(i => i.isKit).length}
                  </Tag>
                </SectionTitle>
                <Table
                  columns={viewColumns}
                  dataSource={(viewRecord.items || []).filter(i => i.isKit)}
                  rowKey="id"
                  pagination={false}
                  size="small"
                  bordered
                  scroll={{ x: 1000 }}
                  style={{ marginBottom: 20 }}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无产品配件" style={{ padding: '16px 0' }} /> }}
                />

                {/* 耗材（销售报价计算设备毛利时剔除） */}
                <SectionTitle icon={<InboxOutlined />}>
                  耗材
                  <Tag color="green" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                    {(viewRecord.items || []).filter(i => i.isConsumable).length}
                  </Tag>
                </SectionTitle>
                <Table
                  columns={viewColumns}
                  dataSource={(viewRecord.items || []).filter(i => i.isConsumable)}
                  rowKey="id"
                  pagination={false}
                  size="small"
                  bordered
                  scroll={{ x: 1000 }}
                  style={{ marginBottom: 8 }}
                  locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无耗材" style={{ padding: '16px 0' }} /> }}
                />

                {/* 可选购 */}
                <SectionTitle icon={<InboxOutlined />}>
                  可选购
                  <Tag color="orange" style={{ marginLeft: 8, borderRadius: 10, fontSize: 12 }}>
                    {(viewRecord.items || []).filter(i => !i.isKit && !i.isConsumable).length}
                  </Tag>
                </SectionTitle>
                <Table
                  columns={viewColumns}
                  dataSource={(viewRecord.items || []).filter(i => !i.isKit && !i.isConsumable)}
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
                  <span>设备费合计（出厂价）：{calcEquipmentTotal(viewRecord.items || []).toFixed(2)} 元</span>
                  <span>报价合计（销售指导价）：{calcQuoteTotal(viewRecord.items || []).toFixed(2)} 元</span>
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
    </Card>
  );
}
