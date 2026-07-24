import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Divider, Row, Col, Tree } from 'antd';
import { PlusOutlined, SearchOutlined, FolderOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const APPROVAL_STATUS = ['待提交', '总经理审批', '总经办审批', '审批通过', '不通过'];
const STATUS_COLOR = { '待提交': 'default', '总经理审批': 'orange', '总经办审批': 'blue', '审批通过': 'green', '不通过': 'red' };
const DEMAND_SOURCES = ['销售需求', '生产需求', '研发需求', '其他'];

export default function PurchaseOrder() {
  const [list, setList] = useState(getData('purchaseOrders') || []);
  const suppliers = getData('suppliers').filter(s => s.status === '正常');
  const materialInfos = getData('materialInfos') || [];
  const categories = getData('materialCategories') || [];
  const supplyArchives = getData('supplyArchives') || [];

  // 搜索
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [orderNameFilter, setOrderNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // 弹窗
  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [currentOrder, setCurrentOrder] = useState(null);
  const [materialRows, setMaterialRows] = useState([]);

  // 选择物料弹窗
  const [selectModalOpen, setSelectModalOpen] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [selectSearch, setSelectSearch] = useState('');
  const [selectCatFilter, setSelectCatFilter] = useState(null);

  const save = (d) => { setList(d); setData('purchaseOrders', d); };

  // 过滤
  const filteredList = list.filter(o => {
    const matchNo = !orderNoFilter || o.orderNo.includes(orderNoFilter);
    const matchName = !orderNameFilter || o.orderName.includes(orderNameFilter);
    const matchStatus = statusFilter === 'all' || o.approvalStatus === statusFilter;
    return matchNo && matchName && matchStatus;
  });

  // 生成采购单号
  const genOrderNo = () => {
    const now = dayjs();
    const dateStr = now.format('YYYYMMDDHHmmss');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return dateStr + random;
  };

  // 打开新增弹窗
  const openAddModal = () => {
    setEditing(null);
    setMaterialRows([]);
    form.resetFields();
    form.setFieldsValue({ orderNo: genOrderNo(), demandSource: '销售需求' });
    setModalOpen(true);
  };

  // 打开编辑弹窗
  const openEditModal = (record) => {
    setEditing(record);
    setMaterialRows(record.items || []);
    form.setFieldsValue({
      orderNo: record.orderNo,
      supplierId: record.supplierId,
      orderName: record.orderName,
      demandSource: record.demandSource,
      description: record.description,
      expectDate: record.expectDate ? dayjs(record.expectDate) : null,
    });
    setModalOpen(true);
  };

  // 打开查看弹窗
  const openViewModal = (record) => {
    setCurrentOrder(record);
    setViewOpen(true);
  };

  // 添加物料行
  const addMaterialRow = () => {
    setMaterialRows([...materialRows, {
      id: genId('MR'),
      materialId: '',
      materialName: '',
      materialCode: '',
      manufacturer: '',
      version: '',
      model: '',
      currentStock: 0,
      purchaseQty: 0,
      unitPrice: 0,
      subtotal: 0,
    }]);
  };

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
    const usedIds = materialRows.filter(r => r.materialId).map(r => r.materialId);
    const newRows = selectedKeys
      .filter(key => !usedIds.includes(key))
      .map(key => {
        const mat = materialInfos.find(m => m.id === key);
        return mat ? {
          id: genId('MR'),
          materialId: mat.id,
          materialName: mat.name,
          materialCode: mat.code,
          manufacturer: mat.manufacturerShort || mat.manufacturer || '',
          version: mat.version || '',
          model: mat.model || '',
          currentStock: 0,
          purchaseQty: 0,
          unitPrice: 0,
          subtotal: 0,
        } : null;
      })
      .filter(Boolean);
    if (newRows.length === 0) {
      message.warning('所选物料已全部添加');
      return;
    }
    setMaterialRows([...materialRows, ...newRows]);
    setSelectModalOpen(false);
    message.success(`已添加 ${newRows.length} 个物料`);
  };

  // 过滤选择物料列表（按供应商 + 分类 + 搜索）
  const selectedSupplierId = form.getFieldValue('supplierId');
  const supplierMaterialIds = selectedSupplierId
    ? new Set(supplyArchives.filter(sa => sa.supplierId === selectedSupplierId).map(sa => sa.materialId))
    : null;
  const filteredMaterials = materialInfos.filter(m => {
    const matchSearch = !selectSearch || m.name.includes(selectSearch) || m.code.includes(selectSearch);
    const matchCat = !selectCatFilter || m.categoryName === categories.find(c => c.id === selectCatFilter)?.name;
    const matchSupplier = !supplierMaterialIds || supplierMaterialIds.has(m.id);
    return matchSearch && matchCat && matchSupplier;
  });

  // 更新物料行
  const updateMaterialRow = (rowId, field, value) => {
    setMaterialRows(materialRows.map(r => {
      if (r.id !== rowId) return r;
      const updated = { ...r, [field]: value };
      // 自动计算含税小计
      if (field === 'purchaseQty' || field === 'unitPrice') {
        updated.subtotal = (updated.purchaseQty || 0) * (updated.unitPrice || 0);
      }
      return updated;
    }));
  };

  // 移除物料行
  const removeMaterialRow = (rowId) => {
    setMaterialRows(materialRows.filter(r => r.id !== rowId));
  };

  // 保存（草稿或提交）
  const handleSave = (submitApproval) => {
    form.validateFields().then(v => {
      if (materialRows.length === 0) {
        message.warning('请至少添加一个物料');
        return;
      }
      const hasEmptyMaterial = materialRows.some(r => !r.materialId);
      if (hasEmptyMaterial) {
        message.warning('请为所有物料行选择物料');
        return;
      }

      const supplier = suppliers.find(s => s.id === v.supplierId);
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const orderData = {
        orderNo: v.orderNo,
        supplierId: v.supplierId,
        supplierName: supplier?.name || '',
        orderName: v.orderName,
        demandSource: v.demandSource,
        description: v.description || '',
        expectDate: v.expectDate ? v.expectDate.format('YYYY-MM-DD') : '',
        items: materialRows,
        approvalStatus: submitApproval ? '总经理审批' : '待提交',
        creator: '钟玲',
        createTime: editing ? editing.createTime : now,
        updateTime: now,
      };

      if (editing) {
        save(list.map(o => o.orderNo === editing.orderNo ? { ...orderData } : o));
        message.success(submitApproval ? '已提交审批' : '草稿已保存');
      } else {
        save([...list, orderData]);
        message.success(submitApproval ? '采购申请已提交' : '草稿已保存');
      }
      setModalOpen(false);
    });
  };

  // 撤回
  const handleWithdraw = (record) => {
    save(list.map(o => o.orderNo === record.orderNo ? { ...o, approvalStatus: '待提交', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') } : o));
    message.success('已撤回');
  };

  // 表格列
  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '采购单号', dataIndex: 'orderNo', width: 160 },
    { title: '订单名称', dataIndex: 'orderName', width: 120 },
    { title: '采购供应商', dataIndex: 'supplierName', width: 160 },
    { title: '到货需求日期', dataIndex: 'expectDate', width: 120 },
    { title: '需求来源', dataIndex: 'demandSource', width: 100 },
    { title: '创建时间', dataIndex: 'createTime', width: 160 },
    { title: '创建人', dataIndex: 'creator', width: 80 },
    {
      title: '审批状态', dataIndex: 'approvalStatus', width: 100,
      render: v => <span style={{ color: v === '不通过' ? '#ff4d4f' : v === '审批通过' ? '#52c41a' : undefined }}>{v}</span>,
    },
    {
      title: '操作', width: 120, fixed: 'right',
      render: (_, record) => (
        <Space>
          {record.approvalStatus === '待提交' && (
            <>
              <Button type="link" size="small" onClick={() => openEditModal(record)}>编辑</Button>
              <Button type="link" size="small" danger onClick={() => { save(list.filter(o => o.orderNo !== record.orderNo)); message.success('已删除'); }}>删除</Button>
            </>
          )}
          {(record.approvalStatus === '总经理审批' || record.approvalStatus === '总经办审批') && (
            <>
              <Button type="link" size="small" onClick={() => openViewModal(record)}>查看</Button>
              <Button type="link" size="small" danger onClick={() => handleWithdraw(record)}>撤回</Button>
            </>
          )}
          {(record.approvalStatus === '审批通过' || record.approvalStatus === '不通过') && (
            <Button type="link" size="small" onClick={() => openViewModal(record)}>查看</Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card>
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Input
            placeholder="请输入采购订单编号"
            value={orderNoFilter}
            onChange={e => setOrderNoFilter(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Input
            placeholder="请输入采购订单名称"
            value={orderNameFilter}
            onChange={e => setOrderNameFilter(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Select
            placeholder="流程状态"
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 120 }}
            allowClear
          >
            <Select.Option value="all">全部</Select.Option>
            {APPROVAL_STATUS.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
          <Button onClick={() => { setOrderNoFilter(''); setOrderNameFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>采购申请</Button>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="orderNo" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />

      {/* 采购申请弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>采购申请</span>}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        width={1000}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          {/* 基本信息 */}
          <div style={{ marginBottom: 8 }}>
            <Row gutter={[20, 0]}>
              <Col span={8}>
                <Form.Item name="orderNo" label={<span style={{ fontWeight: 500 }}>采购单号</span>}>
                  <Input disabled style={{ background: '#f5f5f5' }} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="supplierId" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>选择供应商</span></span>} rules={[{ required: true, message: '请选择供应商' }]}>
                  <Select placeholder="请选择供应商" showSearch optionFilterProp="label">
                    {suppliers.map(s => <Select.Option key={s.id} value={s.id}>{s.name}</Select.Option>)}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="orderName" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>订单名称</span></span>} rules={[{ required: true, message: '请输入订单名称' }]}>
                  <Input placeholder="例如：采购10个摄像头" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="demandSource" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>需求来源</span></span>} rules={[{ required: true, message: '请选择需求来源' }]}>
                  <Select placeholder="请选择">
                    {DEMAND_SOURCES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="description" label={<span style={{ fontWeight: 500 }}>采购说明</span>}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="expectDate" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>到货需求日期</span></span>} rules={[{ required: true, message: '请选择日期' }]}>
                  <DatePicker style={{ width: '100%' }} placeholder="请选择最迟到货日期" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <Divider style={{ margin: '12px 0 16px' }} />

          {/* 采购物料明细 */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}><span style={{ color: 'red' }}>*</span> 采购物料明细</span>
              <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openSelectMaterial}>选择物料</Button>
            </div>
            {materialRows.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#bbb', fontSize: 13, border: '1px dashed #d9d9d9', borderRadius: 6 }}>
                暂无物料，点击上方按钮添加
              </div>
            )}
            {materialRows.length > 0 && (
              <Table
                size="small"
                pagination={false}
                dataSource={materialRows}
                rowKey="id"
                scroll={{ x: 1100 }}
                columns={[
                  { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                  { title: '物料名称', dataIndex: 'materialName', width: 110 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 80 },
                  { title: '生产厂家', dataIndex: 'manufacturer', width: 90 },
                  { title: '版本', dataIndex: 'version', width: 70 },
                  { title: '规格型号', dataIndex: 'model', width: 110 },
                  { title: '当前库存', dataIndex: 'currentStock', width: 70 },
                  {
                    title: '采购数量', width: 100,
                    render: (_, record) => (
                      <InputNumber
                        min={0}
                        value={record.purchaseQty}
                        size="small"
                        style={{ width: 80 }}
                        onChange={v => updateMaterialRow(record.id, 'purchaseQty', v || 0)}
                      />
                    ),
                  },
                  {
                    title: '采购单价（元）', width: 120,
                    render: (_, record) => (
                      <InputNumber
                        min={0}
                        precision={2}
                        value={record.unitPrice}
                        size="small"
                        style={{ width: 100 }}
                        onChange={v => updateMaterialRow(record.id, 'unitPrice', v || 0)}
                      />
                    ),
                  },
                  {
                    title: '含税小计（元）', width: 110,
                    render: (_, record) => record.subtotal ? `¥${record.subtotal.toFixed(2)}` : <span style={{ color: '#bbb' }}>自动计算</span>,
                  },
                  {
                    title: '操作', width: 60,
                    render: (_, record) => (
                      <Button type="link" size="small" danger onClick={() => removeMaterialRow(record.id)}>移除</Button>
                    ),
                  },
                ]}
              />
            )}
          </div>
        </Form>

        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setModalOpen(false)}>取消</Button>
          <Button type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={() => handleSave(false)}>保存草稿</Button>
          <Button type="primary" onClick={() => handleSave(true)}>提交审批</Button>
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
              rowSelection={{
                type: 'checkbox',
                selectedRowKeys: selectedKeys,
                onChange: (keys) => setSelectedKeys(keys),
              }}
              columns={[
                { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'name', width: 130 },
                { title: '物料编码', dataIndex: 'code', width: 100 },
                { title: '属性', dataIndex: 'attribute', width: 80, render: v => <Tag>{v}</Tag> },
                { title: '规格型号', dataIndex: 'model', width: 150 },
                { title: '生产厂家', dataIndex: 'manufacturerShort', width: 120 },
                { title: '物料图片', width: 80, render: () => '-' },
              ]}
              dataSource={filteredMaterials}
              rowKey="id"
              pagination={{ pageSize: 8 }}
              scroll={{ x: 900 }}
            />
          </div>
        </div>
      </Modal>

      {/* 查看弹窗 */}
      <Modal
        title="采购订单详情"
        open={viewOpen}
        onCancel={() => setViewOpen(false)}
        footer={null}
        width={900}
      >
        {currentOrder && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>采购单号：</b>{currentOrder.orderNo}</div>
              <div><b>订单名称：</b>{currentOrder.orderName}</div>
              <div><b>采购供应商：</b>{currentOrder.supplierName}</div>
              <div><b>需求来源：</b>{currentOrder.demandSource}</div>
              <div><b>到货需求日期：</b>{currentOrder.expectDate}</div>
              <div><b>审批状态：</b>
                <span style={{ color: currentOrder.approvalStatus === '不通过' ? '#ff4d4f' : currentOrder.approvalStatus === '审批通过' ? '#52c41a' : undefined }}>
                  {currentOrder.approvalStatus}
                </span>
              </div>
              <div><b>创建人：</b>{currentOrder.creator}</div>
              <div><b>创建时间：</b>{currentOrder.createTime}</div>
              <div><b>采购说明：</b>{currentOrder.description || '-'}</div>
            </div>
            <Divider />
            <div style={{ fontWeight: 600, marginBottom: 8 }}>物料明细</div>
            <Table
              size="small"
              pagination={false}
              dataSource={currentOrder.items || []}
              rowKey="id"
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '生产厂家', dataIndex: 'manufacturer' },
                { title: '版本', dataIndex: 'version' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '采购数量', dataIndex: 'purchaseQty' },
                { title: '采购单价', dataIndex: 'unitPrice', render: v => `¥${v}` },
                { title: '含税小计', dataIndex: 'subtotal', render: v => `¥${v?.toFixed(2)}` },
              ]}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
