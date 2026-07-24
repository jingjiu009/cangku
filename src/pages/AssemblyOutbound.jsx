import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Divider, Row, Col } from 'antd';
import { PlusOutlined, SearchOutlined, ExportOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const DIRECTIONS = ['出库', '入库'];
const FLOW_STATUSES = ['待处理', '已处理'];
const OUTBOUND_TYPES = ['组装产品', '领零配件'];

export default function AssemblyOutbound() {
  const [list, setList] = useState(getData('assemblyOutbounds') || []);
  const bomProducts = getData('bomProducts') || [];
  const materials = getData('materialInfos') || [];

  // 搜索
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [directionFilter, setDirectionFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateRange, setDateRange] = useState(null);

  // 弹窗
  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [currentRecord, setCurrentRecord] = useState(null);
  const [productGroups, setProductGroups] = useState([]);
  const [looseItems, setLooseItems] = useState([]);

  // 入库申请弹窗
  const [inboundModalOpen, setInboundModalOpen] = useState(false);
  const [inboundForm] = Form.useForm();
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [inboundItems, setInboundItems] = useState([]);
  const [inboundQty, setInboundQty] = useState(1);

  // 选择物料弹窗
  const [selectProductOpen, setSelectProductOpen] = useState(false);
  const [productSearch, setProductSearch] = useState('');
  const [selectedProductId, setSelectedProductId] = useState(null);

  const save = (d) => { setList(d); setData('assemblyOutbounds', d); };

  // 过滤
  const filteredList = list.filter(r => {
    const matchNo = !orderNoFilter || r.orderNo.includes(orderNoFilter);
    const matchDir = directionFilter === 'all' || r.direction === directionFilter;
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    let matchDate = true;
    if (dateRange && dateRange[0] && dateRange[1]) {
      const start = dateRange[0].format('YYYY-MM-DD');
      const end = dateRange[1].format('YYYY-MM-DD');
      matchDate = r.createTime >= start && r.createTime <= end + ' 23:59:59';
    }
    return matchNo && matchDir && matchStatus && matchDate;
  });

  // 生成单号
  const genOrderNo = () => {
    const now = dayjs();
    return now.format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  };

  // 打开新增弹窗
  const openAddModal = () => {
    setEditing(null);
    setProductGroups([]);
    setLooseItems([]);
    form.resetFields();
    form.setFieldsValue({
      orderNo: genOrderNo(),
      outboundType: '组装产品',
    });
    setModalOpen(true);
  };

  // 按产品领用 - 选择产品后带出 BOM 物料
  const handleAddProduct = () => {
    if (bomProducts.length === 0) {
      message.warning('暂无产品BOM数据');
      return;
    }
    // 默认使用第一个启用的产品
    const product = bomProducts.find(p => p.status === '启用') || bomProducts[0];
    const groupId = genId('PG');
    const items = (product.bomItems || []).map((item, idx) => ({
      id: genId('MI'),
      materialName: item.name,
      materialCode: item.code,
      attribute: getCategoryAttribute(item.category),
      unit: getUnitByCategory(item.category),
      model: item.model,
      manufacturer: item.manufacturer,
      qty: 1,
    }));
    setProductGroups([...productGroups, {
      id: groupId,
      productName: product.name,
      productCode: product.code,
      assemblyQty: 1,
      unit: '台',
      items,
    }]);
  };

  // 领零配件 - 添加单个物料
  const handleAddLooseItem = () => {
    if (materials.length === 0) {
      message.warning('暂无物料数据');
      return;
    }
    const m = materials[0];
    setLooseItems([...looseItems, {
      id: genId('LI'),
      materialName: m.name || '零配件',
      materialCode: m.code || '',
      attribute: m.attribute || '零件',
      unit: m.unit || '个',
      model: m.model || '',
      manufacturer: m.manufacturer || '',
      qty: 1,
    }]);
  };

  // 删除产品组
  const removeProductGroup = (groupId) => {
    setProductGroups(productGroups.filter(g => g.id !== groupId));
  };

  // 删除零配件
  const removeLooseItem = (itemId) => {
    setLooseItems(looseItems.filter(i => i.id !== itemId));
  };

  // 更新产品组数量
  const updateGroupQty = (groupId, qty) => {
    setProductGroups(productGroups.map(g =>
      g.id === groupId ? { ...g, assemblyQty: qty || 1 } : g
    ));
  };

  // 更新物料数量
  const updateItemQty = (groupId, itemId, qty) => {
    setProductGroups(productGroups.map(g => {
      if (g.id !== groupId) return g;
      return {
        ...g,
        items: g.items.map(i => i.id === itemId ? { ...i, qty: qty || 0 } : i),
      };
    }));
  };

  // 更新零配件数量
  const updateLooseQty = (itemId, qty) => {
    setLooseItems(looseItems.map(i => i.id === itemId ? { ...i, qty: qty || 0 } : i));
  };

  // 获取物料属性
  const getCategoryAttribute = (category) => {
    const map = { '硬盘': '零件', '交互机': '零件', '电源': '零件', '摄像头': '零件', '存储': '零件', '主控箱': '半成品' };
    return map[category] || '零件';
  };

  // 获取单位
  const getUnitByCategory = (category) => {
    const map = { '硬盘': '张', '交互机': '个', '电源': '个', '摄像头': '个', '存储': '张', '主控箱': '个' };
    return map[category] || '个';
  };

  // 保存
  const handleSave = (submit) => {
    form.validateFields().then(v => {
      const allItems = [
        ...productGroups.flatMap(g => g.items.map(i => ({ ...i, groupName: g.productName, groupQty: g.assemblyQty }))),
        ...looseItems.map(i => ({ ...i, groupName: '零配件', groupQty: 1 })),
      ];
      if (allItems.length === 0) {
        message.warning('请先添加领用物料');
        return;
      }
      const totalQty = allItems.reduce((sum, i) => sum + (i.qty || 0), 0);
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const record = {
        orderNo: v.orderNo,
        direction: '出库',
        type: v.outboundType,
        materialQty: totalQty,
        applicant: '吕严辉',
        status: submit ? '待处理' : '草稿',
        createTime: editing ? editing.createTime : now,
        handleTime: submit ? '' : '',
        handler: '',
        productGroups,
        looseItems,
        items: allItems,
      };

      if (editing) {
        save(list.map(r => r.orderNo === editing.orderNo ? record : r));
        message.success(submit ? '已提交' : '草稿已保存');
      } else {
        save([...list, record]);
        message.success(submit ? '已提交' : '草稿已保存');
      }
      setModalOpen(false);
    });
  };

  // 打开入库申请弹窗
  const openInboundModal = () => {
    setSelectedProduct(null);
    setInboundItems([]);
    setInboundQty(1);
    setSelectedProductId(null);
    inboundForm.resetFields();
    inboundForm.setFieldsValue({
      inboundNo: genOrderNo(),
      inboundType: '成品入库',
    });
    setInboundModalOpen(true);
  };

  // 打开选择物料弹窗
  const openSelectProduct = () => {
    setProductSearch('');
    setSelectedProductId(null);
    setSelectProductOpen(true);
  };

  // 确认选择产品
  const confirmSelectProduct = () => {
    if (!selectedProductId) {
      message.warning('请选择一个产品');
      return;
    }
    const product = bomProducts.find(p => p.id === selectedProductId);
    if (!product) return;
    setSelectedProduct(product);
    const items = (product.bomItems || []).map(item => ({
      id: genId('II'),
      materialName: item.name,
      materialCode: item.code,
      attribute: getCategoryAttribute(item.category),
      unit: getUnitByCategory(item.category),
      model: item.model,
      manufacturer: item.manufacturer,
      qty: 1,
    }));
    setInboundItems(items);
    setInboundQty(1);
    setSelectProductOpen(false);
  };

  // 更新入库物料数量
  const updateInboundItemQty = (itemId, qty) => {
    setInboundItems(inboundItems.map(i => i.id === itemId ? { ...i, qty: qty || 0 } : i));
  };

  // 保存入库申请
  const handleInboundSave = (submit) => {
    inboundForm.validateFields().then(v => {
      if (!selectedProduct) {
        message.warning('请先添加入库物料');
        return;
      }
      const totalQty = inboundItems.reduce((sum, i) => sum + (i.qty || 0), 0);
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const record = {
        orderNo: v.inboundNo,
        direction: '入库',
        type: v.inboundType,
        relatedOutboundNo: v.relatedOutboundNo || '',
        materialQty: totalQty,
        applicant: '吕严辉',
        productName: selectedProduct.name,
        productAttribute: '成品',
        unit: '套',
        assemblyQty: inboundQty,
        assembler: v.assembler || '',
        assemblyTime: v.assemblyTime || '',
        inspector: v.inspector || '',
        inspectTime: v.inspectTime || '',
        status: submit ? '待处理' : '草稿',
        createTime: now,
        handleTime: '',
        handler: '',
        items: inboundItems,
      };
      save([...list, record]);
      message.success(submit ? '已提交' : '草稿已保存');
      setInboundModalOpen(false);
    });
  };

  // 过滤产品列表
  const filteredProducts = bomProducts.filter(p =>
    !productSearch || p.name.includes(productSearch) || p.category.includes(productSearch)
  );

  // 获取出库单号列表（已提交的出库记录）
  const outboundOrders = list.filter(r => r.direction === '出库' && r.status === '待处理');

  // 撤回
  const handleWithdraw = (record) => {
    save(list.map(r => r.orderNo === record.orderNo ? { ...r, status: '草稿' } : r));
    message.success('已撤回');
  };

  // 查看
  const openViewModal = (record) => {
    setCurrentRecord(record);
    setViewOpen(true);
  };

  // 表格列
  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '发起时间', dataIndex: 'createTime', width: 170 },
    {
      title: '出入库方向', dataIndex: 'direction', width: 100,
      render: v => <Tag color={v === '出库' ? 'blue' : 'green'}>{v}</Tag>,
    },
    { title: '单号', dataIndex: 'orderNo', width: 170 },
    { title: '类型', dataIndex: 'type', width: 100 },
    { title: '物料数量', dataIndex: 'materialQty', width: 90 },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '办理时间', dataIndex: 'handleTime', width: 170, render: v => v || '-' },
    { title: '办理人', dataIndex: 'handler', width: 80, render: v => v || '-' },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: v => {
        if (v === '待处理') return <span style={{ color: '#ff4d4f' }}>{v}</span>;
        if (v === '已处理') return <Tag color="green">{v}</Tag>;
        return <Tag>{v}</Tag>;
      },
    },
    {
      title: '操作', width: 80, fixed: 'right',
      render: (_, record) => (
        record.status === '待处理'
          ? <Button type="link" size="small" danger onClick={() => handleWithdraw(record)}>撤回</Button>
          : <Button type="link" size="small" onClick={() => openViewModal(record)}>查看</Button>
      ),
    },
  ];

  return (
    <Card>
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <Space wrap>
          <Input
            placeholder="请输入单号"
            value={orderNoFilter}
            onChange={e => setOrderNoFilter(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Select
            placeholder="出入库方向"
            value={directionFilter}
            onChange={setDirectionFilter}
            style={{ width: 120 }}
            allowClear
          >
            <Select.Option value="all">全部</Select.Option>
            {DIRECTIONS.map(d => <Select.Option key={d} value={d}>{d}</Select.Option>)}
          </Select>
          <Select
            placeholder="流程状态"
            value={statusFilter}
            onChange={setStatusFilter}
            style={{ width: 120 }}
            allowClear
          >
            <Select.Option value="all">全部</Select.Option>
            {FLOW_STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <DatePicker.RangePicker
            value={dateRange}
            onChange={setDateRange}
            style={{ width: 240 }}
            placeholder={['开始时间', '结束时间']}
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
          <Button onClick={() => { setOrderNoFilter(''); setDirectionFilter('all'); setStatusFilter('all'); setDateRange(null); }}>重置</Button>
        </Space>
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>物料申领</Button>
          <Button type="primary" icon={<PlusOutlined />} onClick={openInboundModal}>入库申请</Button>
        </Space>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="orderNo" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />

      {/* 物料出库申请弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>物料出库申请</span>}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        width={1100}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Row gutter={[20, 0]}>
            <Col span={8}>
              <Form.Item name="outboundType" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>出库类型</span></span>} rules={[{ required: true }]}>
                <Select>
                  {OUTBOUND_TYPES.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          {/* 申领物料 */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ marginBottom: 12 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}><span style={{ color: 'red' }}>*</span> 申领物料：</span>
            </div>
            <Space style={{ marginBottom: 16 }}>
              <Button type="primary" size="small" icon={<PlusOutlined />} onClick={handleAddProduct}>按产品领用</Button>
              <Button type="primary" size="small" icon={<PlusOutlined />} onClick={handleAddLooseItem}>领零配件</Button>
            </Space>

            {/* 产品组 */}
            {productGroups.map(group => (
              <div key={group.id} style={{ marginBottom: 20, border: '1px solid #f0f0f0', borderRadius: 6, padding: '12px 16px', background: '#fafafa' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Space size="large">
                    <span style={{ fontWeight: 600 }}>组装产品：{group.productName}</span>
                    <span>组装数量：<InputNumber min={1} value={group.assemblyQty} size="small" style={{ width: 70 }} onChange={v => updateGroupQty(group.id, v)} /></span>
                    <span>单位：{group.unit}</span>
                  </Space>
                  <Button type="link" size="small" danger onClick={() => removeProductGroup(group.id)}>删除</Button>
                </div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={group.items}
                  rowKey="id"
                  columns={[
                    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                    { title: '物料名称', dataIndex: 'materialName', width: 120 },
                    { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                    { title: '物料属性', dataIndex: 'attribute', width: 90 },
                    { title: '单位', dataIndex: 'unit', width: 60 },
                    { title: '规格型号', dataIndex: 'model', width: 140 },
                    { title: '生产厂家', dataIndex: 'manufacturer', width: 110 },
                    {
                      title: '申领数量', width: 100,
                      render: (_, record) => (
                        <InputNumber min={0} value={record.qty} size="small" style={{ width: 80 }} onChange={v => updateItemQty(group.id, record.id, v)} />
                      ),
                    },
                  ]}
                />
              </div>
            ))}

            {/* 零配件 */}
            {looseItems.length > 0 && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontWeight: 600, marginBottom: 8 }}>零配件明细</div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={looseItems}
                  rowKey="id"
                  columns={[
                    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                    { title: '物料名称', dataIndex: 'materialName', width: 120 },
                    { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                    { title: '物料属性', dataIndex: 'attribute', width: 90 },
                    { title: '单位', dataIndex: 'unit', width: 60 },
                    { title: '规格型号', dataIndex: 'model', width: 140 },
                    { title: '生产厂家', dataIndex: 'manufacturer', width: 110 },
                    {
                      title: '申领数量', width: 100,
                      render: (_, record) => (
                        <InputNumber min={0} value={record.qty} size="small" style={{ width: 80 }} onChange={v => updateLooseQty(record.id, v)} />
                      ),
                    },
                    {
                      title: '操作', width: 60,
                      render: (_, record) => (
                        <Button type="link" size="small" danger onClick={() => removeLooseItem(record.id)}>删除</Button>
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {productGroups.length === 0 && looseItems.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#bbb', fontSize: 13, border: '1px dashed #d9d9d9', borderRadius: 6 }}>
                请点击上方按钮添加领用物料
              </div>
            )}
          </div>
        </Form>

        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setModalOpen(false)}>取消</Button>
          <Button type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={() => handleSave(false)}>保存草稿</Button>
          <Button type="primary" onClick={() => handleSave(true)}>提交</Button>
        </div>
      </Modal>

      {/* 查看弹窗 */}
      <Modal
        title="出库申请详情"
        open={viewOpen}
        onCancel={() => setViewOpen(false)}
        footer={null}
        width={900}
      >
        {currentRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>单号：</b>{currentRecord.orderNo}</div>
              <div><b>出入库方向：</b><Tag color={currentRecord.direction === '出库' ? 'blue' : 'green'}>{currentRecord.direction}</Tag></div>
              <div><b>类型：</b>{currentRecord.type}</div>
              <div><b>物料数量：</b>{currentRecord.materialQty}</div>
              <div><b>申请人：</b>{currentRecord.applicant}</div>
              <div><b>状态：</b>
                {currentRecord.status === '待处理'
                  ? <span style={{ color: '#ff4d4f' }}>{currentRecord.status}</span>
                  : <Tag color="green">{currentRecord.status}</Tag>
                }
              </div>
              <div><b>办理时间：</b>{currentRecord.handleTime || '-'}</div>
              <div><b>办理人：</b>{currentRecord.handler || '-'}</div>
            </div>
            <Divider />
            <div style={{ fontWeight: 600, marginBottom: 8 }}>物料明细</div>
            <Table
              size="small"
              pagination={false}
              dataSource={currentRecord.items || []}
              rowKey="id"
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '物料属性', dataIndex: 'attribute' },
                { title: '单位', dataIndex: 'unit' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '生产厂家', dataIndex: 'manufacturer' },
                { title: '申领数量', dataIndex: 'qty' },
              ]}
            />
          </div>
        )}
      </Modal>

      {/* 入库申请弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>入库申请</span>}
        open={inboundModalOpen}
        onCancel={() => setInboundModalOpen(false)}
        width={1100}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        <Form form={inboundForm} layout="vertical" requiredMark={false}>
          <Row gutter={[20, 0]}>
            <Col span={8}>
              <Form.Item name="inboundNo" label={<span style={{ fontWeight: 500 }}>入库单号</span>}>
                <Input disabled style={{ background: '#f5f5f5' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="inboundType" label={<span style={{ fontWeight: 500 }}>入库类型</span>}>
                <Select>
                  <Select.Option value="成品入库">成品入库</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="relatedOutboundNo" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>关联出库单号</span></span>} rules={[{ required: true, message: '请选择物料出库单' }]}>
                <Select placeholder="请选择物料出库单" showSearch optionFilterProp="label">
                  {outboundOrders.map(o => <Select.Option key={o.orderNo} value={o.orderNo}>{o.orderNo} - {o.type}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>

          {/* 入库物料 */}
          <div style={{ marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}>入库物料：</span>
              <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openSelectProduct}>添加</Button>
            </div>

            {selectedProduct && (
              <div>
                {/* 产品信息行 */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px', marginBottom: 12, padding: '10px 16px', background: '#fafafa', border: '1px solid #f0f0f0', borderRadius: 6 }}>
                  <div><b>产品名称：</b>{selectedProduct.name}</div>
                  <div><b>物料属性：</b>成品</div>
                  <div>数量：<InputNumber min={1} value={inboundQty} size="small" style={{ width: 80 }} onChange={v => setInboundQty(v || 1)} /></div>
                  <div>单位：套</div>
                </div>

                {/* 装配信息 */}
                <Row gutter={[16, 0]} style={{ marginBottom: 12 }}>
                  <Col span={6}>
                    <Form.Item name="assembler" label={<span style={{ fontWeight: 500 }}>装配人员</span>}>
                      <Input placeholder="请输入" />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item name="assemblyTime" label={<span style={{ fontWeight: 500 }}>装配时间</span>}>
                      <Input placeholder="请输入" />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item name="inspector" label={<span style={{ fontWeight: 500 }}>检验人员</span>}>
                      <Input placeholder="请输入" />
                    </Form.Item>
                  </Col>
                  <Col span={6}>
                    <Form.Item name="inspectTime" label={<span style={{ fontWeight: 500 }}>检验时间</span>}>
                      <Input placeholder="请输入" />
                    </Form.Item>
                  </Col>
                </Row>

                {/* 组成明细 */}
                <div style={{ fontWeight: 600, marginBottom: 8 }}>组成明细：</div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={inboundItems}
                  rowKey="id"
                  columns={[
                    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                    { title: '物料名称', dataIndex: 'materialName', width: 120 },
                    { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                    { title: '物料属性', dataIndex: 'attribute', width: 90 },
                    { title: '单位', dataIndex: 'unit', width: 60 },
                    { title: '规格型号', dataIndex: 'model', width: 140 },
                    { title: '生产厂家', dataIndex: 'manufacturer', width: 110 },
                    {
                      title: '装配数量', width: 100,
                      render: (_, record) => (
                        <InputNumber min={0} value={record.qty} size="small" style={{ width: 80 }} onChange={v => updateInboundItemQty(record.id, v)} />
                      ),
                    },
                  ]}
                />
              </div>
            )}

            {!selectedProduct && (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#bbb', fontSize: 13, border: '1px dashed #d9d9d9', borderRadius: 6 }}>
                请点击上方按钮添加入库物料
              </div>
            )}
          </div>
        </Form>

        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setInboundModalOpen(false)}>取消</Button>
          <Button type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={() => handleInboundSave(false)}>保存草稿</Button>
          <Button type="primary" onClick={() => handleInboundSave(true)}>提交</Button>
        </div>
      </Modal>

      {/* 选择物料弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>选择物料</span>}
        open={selectProductOpen}
        onCancel={() => setSelectProductOpen(false)}
        width={700}
        footer={[
          <Button key="cancel" onClick={() => setSelectProductOpen(false)}>取消</Button>,
          <Button key="confirm" type="primary" onClick={confirmSelectProduct}>确定</Button>,
        ]}
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <Input
            placeholder="产品名称"
            value={productSearch}
            onChange={e => setProductSearch(e.target.value)}
            style={{ width: 200 }}
            allowClear
          />
          <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
        </div>
        <Table
          size="small"
          rowKey="id"
          rowSelection={{
            type: 'radio',
            selectedRowKeys: selectedProductId ? [selectedProductId] : [],
            onChange: (keys) => setSelectedProductId(keys[0] || null),
          }}
          pagination={false}
          dataSource={filteredProducts}
          columns={[
            { title: '序号', width: 60, render: (_, __, i) => i + 1 },
            { title: '产品类别', dataIndex: 'category', width: 120 },
            { title: '产品名称', dataIndex: 'name', width: 200 },
            { title: '产品版本', dataIndex: 'attribute', width: 120 },
          ]}
        />
      </Modal>
    </Card>
  );
}
