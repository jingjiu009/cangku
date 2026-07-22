import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Divider, Row, Col, Radio } from 'antd';
import { PlusOutlined, SearchOutlined, ImportOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const INBOUND_STATUS = ['草稿', '已办理'];
const DOCUMENT_STATUS = ['待验收', '已验收'];

export default function PurchaseInbound() {
  const [list, setList] = useState(getData('purchaseInbounds') || []);
  const purchaseOrders = getData('purchaseOrders') || [];
  const warehouses = getData('warehouses') || [];

  // 搜索
  const [inboundNoFilter, setInboundNoFilter] = useState('');
  const [orderNameFilter, setOrderNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // 弹窗
  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [currentRecord, setCurrentRecord] = useState(null);
  const [materialRows, setMaterialRows] = useState([]);
  const [hasDefective, setHasDefective] = useState(false);

  const save = (d) => { setList(d); setData('purchaseInbounds', d); };

  // 过滤
  const filteredList = list.filter(r => {
    const matchNo = !inboundNoFilter || r.inboundNo.includes(inboundNoFilter);
    const matchName = !orderNameFilter || r.orderName.includes(orderNameFilter);
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchNo && matchName && matchStatus;
  });

  // 生成入库单号
  const genInboundNo = () => {
    const now = dayjs();
    return now.format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  };

  // 打开新增弹窗
  const openAddModal = () => {
    setEditing(null);
    setMaterialRows([]);
    setHasDefective(false);
    form.resetFields();
    form.setFieldsValue({
      inboundNo: genInboundNo(),
      actualDate: dayjs(),
      inboundType: '采购入库',
      documentStatus: '待验收',
      isDelayed: '否',
      hasDefective: '否',
      receiver: '当前用户',
    });
    setModalOpen(true);
  };

  // 打开编辑弹窗
  const openEditModal = (record) => {
    setEditing(record);
    setMaterialRows(record.items || []);
    setHasDefective(record.hasDefective === '是');
    form.setFieldsValue({
      inboundNo: record.inboundNo,
      orderId: record.orderId,
      supplierName: record.supplierName,
      actualDate: record.actualDate ? dayjs(record.actualDate) : dayjs(),
      inboundType: record.inboundType,
      documentStatus: record.documentStatus,
      isDelayed: record.isDelayed,
      hasDefective: record.hasDefective,
      receiver: record.receiver,
      qcDate: record.qcDate ? dayjs(record.qcDate) : null,
    });
    setModalOpen(true);
  };

  // 打开查看弹窗
  const openViewModal = (record) => {
    setCurrentRecord(record);
    setViewOpen(true);
  };

  // 关联采购单号变化
  const handleOrderChange = (orderId) => {
    const order = purchaseOrders.find(o => o.orderNo === orderId);
    if (!order) {
      setMaterialRows([]);
      form.setFieldsValue({ supplierName: '' });
      return;
    }
    form.setFieldsValue({ supplierName: order.supplierName });
    // 从采购订单中带出物料明细
    const rows = (order.items || []).map(item => ({
      id: genId('IR'),
      materialName: item.materialName || '',
      materialCode: item.materialCode || '',
      model: item.model || '',
      orderQty: item.purchaseQty || 0,
      unitPrice: item.unitPrice || 0,
      pendingQty: item.purchaseQty || 0,
      arrivedQty: 0,
      goodQty: 0,
      badQty: 0,
      inboundQty: 0,
      batchNo: '自动生成',
      inboundAmount: 0,
      location: '',
    }));
    setMaterialRows(rows);
  };

  // 更新物料行
  const updateMaterialRow = (rowId, field, value) => {
    setMaterialRows(materialRows.map(r => {
      if (r.id !== rowId) return r;
      const updated = { ...r, [field]: value };
      // 不合格品数量 = 到货数量 - 合格品数量
      if (field === 'arrivedQty' || field === 'goodQty') {
        updated.badQty = Math.max(0, (updated.arrivedQty || 0) - (updated.goodQty || 0));
      }
      // 本次入库数量 = 合格品数量
      if (field === 'goodQty') {
        updated.inboundQty = updated.goodQty || 0;
      }
      // 入库金额 = 入库数量 × 单价
      if (field === 'goodQty' || field === 'unitPrice') {
        updated.inboundAmount = (updated.inboundQty || 0) * (updated.unitPrice || 0);
      }
      return updated;
    }));
  };

  // 移除物料行
  const removeMaterialRow = (rowId) => {
    setMaterialRows(materialRows.filter(r => r.id !== rowId));
  };

  // 保存
  const handleSave = (submit) => {
    form.validateFields().then(v => {
      if (materialRows.length === 0) {
        message.warning('请先关联采购单号');
        return;
      }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const record = {
        inboundNo: v.inboundNo,
        orderId: v.orderId,
        orderName: purchaseOrders.find(o => o.orderNo === v.orderId)?.orderName || '',
        supplierName: v.supplierName,
        hasDefective: v.hasDefective,
        isDelayed: v.isDelayed,
        actualDate: v.actualDate ? v.actualDate.format('YYYY-MM-DD') : '',
        inboundType: v.inboundType,
        documentStatus: v.documentStatus,
        receiver: v.receiver,
        qcDate: v.qcDate ? v.qcDate.format('YYYY-MM-DD') : '',
        items: materialRows,
        status: submit ? '已办理' : '草稿',
        creator: '钟玲',
        createTime: editing ? editing.createTime : now,
        updateTime: now,
      };

      if (editing) {
        save(list.map(r => r.inboundNo === editing.inboundNo ? record : r));
        message.success(submit ? '已提交' : '草稿已保存');
      } else {
        save([...list, record]);
        message.success(submit ? '入库单已提交' : '草稿已保存');
      }
      setModalOpen(false);
    });
  };

  // 表格列
  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '入库单号', dataIndex: 'inboundNo', width: 160 },
    { title: '采购单号', dataIndex: 'orderId', width: 160 },
    { title: '采购订单名称', dataIndex: 'orderName', width: 120 },
    { title: '供应商名称', dataIndex: 'supplierName', width: 120 },
    {
      title: '是否存在不合格品', dataIndex: 'hasDefective', width: 130,
      render: v => <span style={{ color: v === '是' ? '#ff4d4f' : undefined }}>{v}</span>,
    },
    {
      title: '到货是否延期', dataIndex: 'isDelayed', width: 110,
      render: v => <span style={{ color: v === '是' ? '#ff4d4f' : undefined }}>{v}</span>,
    },
    { title: '创建时间', dataIndex: 'createTime', width: 160 },
    { title: '创建人', dataIndex: 'creator', width: 80 },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: v => <Tag color={v === '草稿' ? 'default' : 'green'}>{v}</Tag>,
    },
    {
      title: '操作', width: 120, fixed: 'right',
      render: (_, record) => (
        <Space>
          {record.status === '草稿' && (
            <>
              <Button type="link" size="small" onClick={() => openEditModal(record)}>编辑</Button>
              <Button type="link" size="small" danger onClick={() => { save(list.filter(r => r.inboundNo !== record.inboundNo)); message.success('已删除'); }}>删除</Button>
            </>
          )}
          {record.status === '已办理' && (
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
            placeholder="请输入入库单号"
            value={inboundNoFilter}
            onChange={e => setInboundNoFilter(e.target.value)}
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
            {INBOUND_STATUS.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
          <Button onClick={() => { setInboundNoFilter(''); setOrderNameFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>采购入库</Button>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="inboundNo" pagination={{ pageSize: 10 }} scroll={{ x: 1500 }} />

      {/* 采购入库弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>采购入库</span>}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        width={1200}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Row gutter={[20, 0]}>
            <Col span={8}>
              <Form.Item name="inboundNo" label={<span style={{ fontWeight: 500 }}>入库单号</span>}>
                <Input disabled style={{ background: '#f5f5f5' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="orderId" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>关联采购单号</span></span>} rules={[{ required: true, message: '请选择采购订单' }]}>
                <Select placeholder="请选择采购订单" showSearch optionFilterProp="label" onChange={handleOrderChange}>
                  {purchaseOrders.map(o => <Select.Option key={o.orderNo} value={o.orderNo}>{o.orderNo} - {o.orderName}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="supplierName" label={<span style={{ fontWeight: 500 }}>供应商</span>}>
                <Input disabled placeholder="自动带出" style={{ background: '#f5f5f5' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="actualDate" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>实际到货日期</span></span>} rules={[{ required: true, message: '请选择日期' }]}>
                <DatePicker style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="inboundType" label={<span style={{ fontWeight: 500 }}>入库类型</span>}>
                <Select>
                  <Select.Option value="采购入库">采购入库</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="documentStatus" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>单据状态</span></span>} rules={[{ required: true }]}>
                <Select>
                  {DOCUMENT_STATUS.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={[20, 0]}>
            <Col span={8}>
              <Form.Item name="isDelayed" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>供货是否延期</span></span>} rules={[{ required: true }]}>
                <Radio.Group>
                  <Radio value="是">是</Radio>
                  <Radio value="否">否</Radio>
                </Radio.Group>
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '12px 0 16px' }} />

          {/* 入库商品信息 */}
          <div>
            <div style={{ marginBottom: 4 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}><span style={{ color: 'red' }}>*</span> 入库商品信息：</span>
              <span style={{ color: '#ff4d4f', fontSize: 12, marginLeft: 8 }}>注：不合格品不入仓，请退货处理</span>
            </div>
            {materialRows.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#bbb', fontSize: 13, border: '1px dashed #d9d9d9', borderRadius: 6, marginTop: 8 }}>
                请先选择关联采购单号
              </div>
            )}
            {materialRows.length > 0 && (
              <Table
                size="small"
                pagination={false}
                dataSource={materialRows}
                rowKey="id"
                scroll={{ x: 1600 }}
                columns={[
                  { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                  { title: '物料名称', dataIndex: 'materialName', width: 100 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 80 },
                  { title: '规格型号', dataIndex: 'model', width: 120 },
                  { title: '采购订单数量', dataIndex: 'orderQty', width: 100 },
                  { title: '采购单价（元）', dataIndex: 'unitPrice', width: 100, render: v => `¥${v}` },
                  { title: '待入库数量', dataIndex: 'pendingQty', width: 90 },
                  {
                    title: '本次到货数量', width: 100,
                    render: (_, record) => (
                      <InputNumber min={0} value={record.arrivedQty} size="small" style={{ width: 80 }} onChange={v => updateMaterialRow(record.id, 'arrivedQty', v || 0)} placeholder="请输入" />
                    ),
                  },
                  {
                    title: '合格品数量', width: 100,
                    render: (_, record) => (
                      <InputNumber min={0} value={record.goodQty} size="small" style={{ width: 80 }} onChange={v => updateMaterialRow(record.id, 'goodQty', v || 0)} placeholder="请输入" />
                    ),
                  },
                  {
                    title: '不合格品数量', width: 110,
                    render: (_, record) => <span style={{ color: record.badQty > 0 ? '#ff4d4f' : undefined }}>{record.badQty > 0 ? record.badQty : '自动计算'}</span>,
                  },
                  {
                    title: '本次入库数量', width: 110,
                    render: (_, record) => <span>{record.inboundQty > 0 ? record.inboundQty : '等于合格品数量'}</span>,
                  },
                  {
                    title: '入库批次编号', width: 100,
                    render: () => <span style={{ color: '#1677ff' }}>自动生成</span>,
                  },
                  {
                    title: '入库金额（元）', width: 110,
                    render: (_, record) => record.inboundAmount > 0 ? `¥${record.inboundAmount.toFixed(2)}` : <span style={{ color: '#bbb' }}>自动计算</span>,
                  },
                  {
                    title: '入库位置', width: 110,
                    render: (_, record) => (
                      <Select size="small" value={record.location || undefined} placeholder="选择仓库" style={{ width: 100 }} onChange={v => updateMaterialRow(record.id, 'location', v)}>
                        {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
                      </Select>
                    ),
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

          <Divider style={{ margin: '16px 0 12px' }} />

          {/* 底部信息 */}
          <Row gutter={[20, 0]}>
            <Col span={8}>
              <Form.Item name="hasDefective" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>是否存在不合格品</span></span>} rules={[{ required: true }]}>
                <Radio.Group onChange={e => setHasDefective(e.target.value === '是')}>
                  <Radio value="是">是</Radio>
                  <Radio value="否">否</Radio>
                </Radio.Group>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="receiver" label={<span><span style={{ color: 'red' }}>*</span> <span style={{ fontWeight: 500 }}>验收人</span></span>} rules={[{ required: true }]}>
                <Input placeholder="默认当前用户" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="qcDate" label={<span style={{ fontWeight: 500 }}>质检时间</span>}>
                <DatePicker style={{ width: '100%' }} placeholder="请选择" />
              </Form.Item>
            </Col>
          </Row>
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
        title="采购入库详情"
        open={viewOpen}
        onCancel={() => setViewOpen(false)}
        footer={null}
        width={900}
      >
        {currentRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>入库单号：</b>{currentRecord.inboundNo}</div>
              <div><b>采购单号：</b>{currentRecord.orderId}</div>
              <div><b>采购订单名称：</b>{currentRecord.orderName}</div>
              <div><b>供应商：</b>{currentRecord.supplierName}</div>
              <div><b>实际到货日期：</b>{currentRecord.actualDate}</div>
              <div><b>入库类型：</b>{currentRecord.inboundType}</div>
              <div><b>单据状态：</b>{currentRecord.documentStatus}</div>
              <div><b>供货是否延期：</b><span style={{ color: currentRecord.isDelayed === '是' ? '#ff4d4f' : undefined }}>{currentRecord.isDelayed}</span></div>
              <div><b>是否存在不合格品：</b><span style={{ color: currentRecord.hasDefective === '是' ? '#ff4d4f' : undefined }}>{currentRecord.hasDefective}</span></div>
              <div><b>验收人：</b>{currentRecord.receiver}</div>
              <div><b>质检时间：</b>{currentRecord.qcDate || '-'}</div>
              <div><b>状态：</b><Tag color={currentRecord.status === '草稿' ? 'default' : 'green'}>{currentRecord.status}</Tag></div>
            </div>
            <Divider />
            <div style={{ fontWeight: 600, marginBottom: 8 }}>入库商品明细</div>
            <Table
              size="small"
              pagination={false}
              dataSource={currentRecord.items || []}
              rowKey="id"
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '采购数量', dataIndex: 'orderQty' },
                { title: '到货数量', dataIndex: 'arrivedQty' },
                { title: '合格品数量', dataIndex: 'goodQty' },
                { title: '不合格品数量', dataIndex: 'badQty', render: v => <span style={{ color: v > 0 ? '#ff4d4f' : undefined }}>{v}</span> },
                { title: '入库数量', dataIndex: 'inboundQty' },
                { title: '入库金额', dataIndex: 'inboundAmount', render: v => `¥${v?.toFixed(2)}` },
                { title: '入库位置', dataIndex: 'location' },
              ]}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
