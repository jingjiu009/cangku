import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Card, Input, Button, Modal, Select, DatePicker, message, Tag, Space, Row, Col, Form } from 'antd';
import { SearchOutlined, PlusOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const RETURN_REASONS = ['物料损坏', '质量问题', '规格不符', '多余退货', '其他'];

export default function PurchaseReturn() {
  const navigate = useNavigate();
  const [list, setList] = useState(getData('purchaseReturns') || []);
  const purchaseInbounds = getData('purchaseInbounds') || [];
  const warehouses = getData('warehouses') || [];

  // 搜索
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [returnNoFilter, setReturnNoFilter] = useState('');

  const save = (d) => { setList(d); setData('purchaseReturns', d); };

  // 过滤
  const filteredList = list.filter(r => {
    if (orderNoFilter && !r.orderNo.includes(orderNoFilter)) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (warehouseFilter && r.warehouseName !== warehouseFilter) return false;
    if (supplierFilter && !r.supplierName.includes(supplierFilter)) return false;
    if (returnNoFilter && !r.id.includes(returnNoFilter)) return false;
    return true;
  });

  // 弹窗状态
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [returnTime, setReturnTime] = useState(dayjs());
  const [returnReason, setReturnReason] = useState('');
  const [returnItems, setReturnItems] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const handleAdd = () => {
    setSelectedOrder(null);
    setReturnTime(dayjs());
    setReturnReason('');
    setReturnItems([]);
    setModalOpen(true);
  };

  // 选择采购入库单
  const handleSelectOrder = (inboundId) => {
    const order = purchaseInbounds.find(o => o.id === inboundId || o.inboundNo === inboundId);
    if (!order) return;
    setSelectedOrder(order);
    const items = (order.items || []).map(item => {
      const returnableQty = item.inboundQty || 0;
      return {
        materialId: item.materialId,
        materialName: item.materialName,
        materialCode: item.materialCode,
        model: item.model || '',
        orderQty: item.expectedQty || 0,
        inboundQty: item.inboundQty || 0,
        returnableQty,
        returnQty: 0,
        warehouseName: order.warehouse || '',
        warehouseId: '',
      };
    });
    setReturnItems(items);
  };

  const handleReturnQtyChange = (index, value) => {
    const newItems = [...returnItems];
    const num = Number(value) || 0;
    newItems[index] = { ...newItems[index], returnQty: Math.min(num, newItems[index].returnableQty) };
    setReturnItems(newItems);
  };

  const handleRemoveItem = (index) => {
    setReturnItems(returnItems.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if (!selectedOrder) { message.warning('请选择关联采购单号'); return; }
    if (!returnReason) { message.warning('请选择退货原因'); return; }
    const validItems = returnItems.filter(i => i.returnQty > 0);
    if (validItems.length === 0) { message.warning('请至少填写一项退货数量'); return; }

    setSubmitting(true);

    const newRecord = {
      id: genId('PR'),
      orderNo: selectedOrder.orderNo,
      supplierName: selectedOrder.supplierName,
      reason: returnReason,
      warehouseName: validItems[0]?.warehouseName || '',
      warehouseId: validItems[0]?.warehouseId || '',
      returnTime: returnTime.format('YYYY-MM-DD HH:mm:ss'),
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      creator: '当前操作员',
      status: '已退货',
      items: validItems,
    };

    const newList = [newRecord, ...list];
    save(newList);

    // 写入 ioRecords 出库记录
    const ioRecords = getData('ioRecords') || [];
    const newIoRecords = validItems.map(item => ({
      id: genId('IO'),
      materialName: item.materialName,
      materialCode: item.materialCode,
      model: item.model,
      quantity: item.returnQty,
      direction: '出库',
      type: '采购退货',
      warehouseName: item.warehouseName,
      warehouseId: item.warehouseId,
      relatedNo: newRecord.id,
      relatedOrderNo: selectedOrder.orderNo,
      handler: '当前操作员',
      time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      remark: `采购退货 - ${selectedOrder.orderNo}`,
    }));
    setData('ioRecords', [...ioRecords, ...newIoRecords]);

    // 更新对应入库单的 returnedQty
    const inboundList = getData('purchaseInbounds') || [];
    if (inboundList.length > 0) {
      const updatedInbounds = inboundList.map(r => {
        // 订单号+询价单号双重匹配，避免同号订单错配
        if (r.orderNo !== selectedOrder.orderNo || (r.demandNo || '') !== (selectedOrder.demandNo || '')) return r;
        const items = (r.items || []).map(it => {
          const returnedItem = validItems.find(vi => vi.materialCode === it.materialCode);
          const returnQty = returnedItem ? returnedItem.returnQty : 0;
          return {
            ...it,
            inboundQty: Math.max(0, (it.inboundQty || 0) - returnQty),
            returnedQty: (it.returnedQty || 0) + returnQty,
          };
        });
        const allComplete = items.every(it => (it.expectedQty || 0) - (it.inboundQty || 0) <= 0);
        return { ...r, items, status: allComplete ? '已入库' : (items.some(it => (it.inboundQty || 0) > 0) ? '部分入库' : '待入库') };
      });
      setData('purchaseInbounds', updatedInbounds);
    }

    message.success('采购退货成功');
    setModalOpen(false);
    setSubmitting(false);
  };

  // 物料摘要渲染
  const renderMaterialSummary = (items) => {
    if (!items || items.length === 0) return '-';
    const shown = items.slice(0, 3);
    const rest = items.length - 3;
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {shown.map((it, i) => (
          <Tag key={i} style={{ margin: 0, borderRadius: 4, fontSize: 12 }}>
            {it.materialName}
          </Tag>
        ))}
        {rest > 0 && <span style={{ color: '#8c8c8c', fontSize: 12, lineHeight: '22px' }}>...共{items.length}种</span>}
      </div>
    );
  };

  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_, __, i) => i + 1 },
    { title: '退货单号', dataIndex: 'id', width: 180, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
    { title: '采购单号', dataIndex: 'orderNo', width: 150, render: v => <Tag color="blue">{v}</Tag> },
    { title: '供应商名称', dataIndex: 'supplierName', width: 130 },
    { title: '退货物料', width: 300, render: (_, r) => renderMaterialSummary(r.items) },
    { title: '退货原因', dataIndex: 'reason', width: 100 },
    { title: '退货仓库', dataIndex: 'warehouseName', width: 110 },
    { title: '创建时间', dataIndex: 'createTime', width: 160 },
    { title: '创建人', dataIndex: 'creator', width: 90 },
    { title: '状态', dataIndex: 'status', width: 90, render: v => <Tag color={v === '已退货' ? 'green' : 'orange'}>{v}</Tag> },
    { title: '操作', key: 'action', width: 80, fixed: 'right', render: (_, r) => <a onClick={() => handleView(r)}>查看</a> },
  ];

  // 查看弹窗
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);
  const handleView = (r) => { setViewRecord(r); setViewModalOpen(true); };

  return (
    <Card>
      {/* 搜索区 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/material-info')}>返回库存</Button>
          <Input placeholder="采购单号" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 150 }} allowClear />
          <Input placeholder="供应商名称" value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} style={{ width: 150 }} allowClear />
          <Select placeholder="状态" value={statusFilter || undefined} onChange={setStatusFilter} style={{ width: 120 }} allowClear>
            <Select.Option value="已退货">已退货</Select.Option>
            <Select.Option value="待处理">待处理</Select.Option>
          </Select>
          <Select placeholder="退货仓库" value={warehouseFilter || undefined} onChange={setWarehouseFilter} style={{ width: 120 }} allowClear>
            {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
          </Select>
          <Input placeholder="退货单号" value={returnNoFilter} onChange={e => setReturnNoFilter(e.target.value)} style={{ width: 150 }} allowClear />
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
          <Button onClick={() => { setOrderNoFilter(''); setStatusFilter(''); setWarehouseFilter(''); setSupplierFilter(''); setReturnNoFilter(''); }}>重置</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>采购退货</Button>
      </div>

      {/* 列表 */}
      <Table
        columns={columns}
        dataSource={filteredList}
        rowKey="id"
        pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
        scroll={{ x: 1200 }}
      />

      {/* 新增退货弹窗 */}
      <Modal
        title="采购退货"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        width={1100}
        footer={[
          <Button key="cancel" onClick={() => setModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleSubmit} loading={submitting}>提交</Button>,
        ]}
      >
        <Form layout="vertical">
          <Row gutter={[24, 0]}>
            <Col span={8}>
              <Form.Item label="关联采购入库单" required>
                <Select
                  placeholder="请选择入库单"
                  value={selectedOrder?.inboundNo}
                  onChange={handleSelectOrder}
                  style={{ width: '100%' }}
                  showSearch
                  optionFilterProp="label"
                >
                  {purchaseInbounds.map(o => (
                    <Select.Option key={o.inboundNo} value={o.inboundNo} label={`${o.inboundNo} - ${o.orderNo} - ${o.supplierName}`}>
                      {o.inboundNo} - {o.orderNo} - {o.supplierName}
                    </Select.Option>
                  ))}
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="供应商">
                <Input value={selectedOrder?.supplierName || ''} disabled placeholder="选择入库单后自动带出" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item label="退货时间" required>
                <DatePicker value={returnTime} onChange={setReturnTime} showTime style={{ width: '100%' }} />
              </Form.Item>
            </Col>
          </Row>
          <Row gutter={[24, 0]}>
            <Col span={8}>
              <Form.Item label="退货原因" required>
                <Select placeholder="请选择" value={returnReason || undefined} onChange={setReturnReason} style={{ width: '100%' }}>
                  {RETURN_REASONS.map(r => <Select.Option key={r} value={r}>{r}</Select.Option>)}
                </Select>
              </Form.Item>
            </Col>
          </Row>
        </Form>

        <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 14 }}>
          <span style={{ color: 'red' }}>*</span> 退货物料
        </div>
        <Table
          columns={[
            { title: '序号', key: 'idx', width: 55, render: (_, __, i) => i + 1 },
            { title: '物料名称', dataIndex: 'materialName', width: 130, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
            { title: '物料编码', dataIndex: 'materialCode', width: 100 },
            { title: '规格型号', dataIndex: 'model', width: 130, render: v => v || '-' },
            { title: '采购数量', dataIndex: 'orderQty', width: 80, align: 'center' },
            { title: '已入库', dataIndex: 'inboundQty', width: 70, align: 'center', render: v => <span style={{ color: '#52c41a' }}>{v}</span> },
            { title: '可退数', dataIndex: 'returnableQty', width: 70, align: 'center', render: v => <span style={{ color: '#faad14', fontWeight: 600 }}>{v}</span> },
            {
              title: '本次退货数量', key: 'returnQty', width: 130, align: 'center',
              render: (_, __, i) => (
                <Input
                  type="number"
                  min={0}
                  max={returnItems[i]?.returnableQty || 0}
                  value={returnItems[i]?.returnQty || ''}
                  onChange={e => handleReturnQtyChange(i, e.target.value)}
                  placeholder="输入数量"
                  style={{ width: 100 }}
                />
              ),
            },
            {
              title: '出库仓库', key: 'warehouse', width: 140,
              render: (_, __, i) => (
                <Select
                  value={returnItems[i]?.warehouseName || undefined}
                  onChange={v => {
                    const newItems = [...returnItems];
                    const wh = warehouses.find(w => w.name === v);
                    newItems[i] = { ...newItems[i], warehouseName: v, warehouseId: wh?.id || '' };
                    setReturnItems(newItems);
                  }}
                  style={{ width: 120 }}
                  placeholder="选择仓库"
                  allowClear
                >
                  {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
                </Select>
              ),
            },
            {
              title: '操作', key: 'op', width: 70,
              render: (_, __, i) => (
                <Button type="link" size="small" danger onClick={() => handleRemoveItem(i)}>移除</Button>
              ),
            },
          ]}
          dataSource={returnItems}
          rowKey={(r) => r.materialCode}
          pagination={false}
          size="small"
          scroll={{ x: 1000 }}
        />
      </Modal>

      {/* 查看弹窗 */}
      <Modal
        title="退货详情"
        open={viewModalOpen}
        onCancel={() => setViewModalOpen(false)}
        footer={<Button onClick={() => setViewModalOpen(false)}>关闭</Button>}
        width={800}
      >
        {viewRecord && (
          <div>
            <Row gutter={[16, 16]} style={{ marginBottom: 20 }}>
              <Col span={8}><div><b>退货单号：</b>{viewRecord.id}</div></Col>
              <Col span={8}><div><b>采购单号：</b>{viewRecord.orderNo}</div></Col>
              <Col span={8}><div><b>供应商：</b>{viewRecord.supplierName}</div></Col>
              <Col span={8}><div><b>退货原因：</b>{viewRecord.reason}</div></Col>
              <Col span={8}><div><b>退货仓库：</b>{viewRecord.warehouseName || '-'}</div></Col>
              <Col span={8}><div><b>退货时间：</b>{viewRecord.returnTime || viewRecord.createTime}</div></Col>
              <Col span={8}><div><b>创建人：</b>{viewRecord.creator}</div></Col>
              <Col span={8}><div><b>状态：</b><Tag color="green">{viewRecord.status}</Tag></div></Col>
            </Row>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>退货物料明细</div>
            <Table
              columns={[
                { title: '序号', width: 55, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName', width: 130 },
                { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                { title: '规格型号', dataIndex: 'model', width: 130, render: v => v || '-' },
                { title: '采购数量', dataIndex: 'orderQty', width: 80, align: 'center' },
                { title: '退货数量', dataIndex: 'returnQty', width: 80, align: 'center', render: v => <span style={{ color: '#ff4d4f', fontWeight: 600 }}>{v}</span> },
                { title: '出库仓库', dataIndex: 'warehouseName', width: 110 },
              ]}
              dataSource={viewRecord.items || []}
              rowKey="materialCode"
              pagination={false}
              size="small"
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
