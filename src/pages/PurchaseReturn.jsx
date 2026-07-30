import { useState } from 'react';
import { Table, Card, Input, Button, Modal, Select, DatePicker, message, Tag, Space } from 'antd';
import { SearchOutlined, PlusOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const RETURN_REASONS = ['物料损坏', '质量问题', '规格不符', '多余退货', '其他'];

export default function PurchaseReturn() {
  const [list, setList] = useState(getData('purchaseReturns') || []);
  const purchaseInbounds = getData('purchaseInbounds') || [];
  const warehouses = getData('warehouses') || [];

  // 搜索
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [orderNameFilter, setOrderNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [returnNoFilter, setReturnNoFilter] = useState('');

  const save = (d) => { setList(d); setData('purchaseReturns', d); };

  // 过滤
  const filteredList = list.filter(r => {
    if (orderNoFilter && !r.orderNo.includes(orderNoFilter)) return false;
    if (orderNameFilter && !r.orderName.includes(orderNameFilter)) return false;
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

  // 打开新增弹窗
  const handleAdd = () => {
    setSelectedOrder(null);
    setReturnTime(dayjs());
    setReturnReason('');
    setReturnItems([]);
    setModalOpen(true);
  };

  // 选择采购入库单
  const handleSelectOrder = (orderId) => {
    const order = purchaseInbounds.find(o => o.id === orderId);
    if (!order) return;
    setSelectedOrder(order);
    // 自动带出物料明细，计算可退数量
    const items = (order.items || []).map(item => {
      // 计算已退货数量
      const alreadyReturned = list
        .filter(r => r.orderNo === order.orderNo)
        .reduce((sum, r) => {
          const ri = (r.items || []).find(ri => ri.materialCode === item.materialCode);
          return sum + (ri ? ri.returnQty : 0);
        }, 0);
      const returnableQty = (item.inboundQty || 0) - alreadyReturned;
      return {
        materialId: item.materialId,
        materialName: item.materialName,
        materialCode: item.materialCode,
        model: item.model || '',
        orderQty: item.quantity || 0,
        returnableQty,
        returnQty: 0,
        warehouseName: order.warehouseName || '',
        warehouseId: order.warehouseId || '',
      };
    });
    setReturnItems(items);
  };

  // 更新退货数量
  const handleReturnQtyChange = (index, value) => {
    const newItems = [...returnItems];
    const num = Number(value) || 0;
    newItems[index] = { ...newItems[index], returnQty: Math.min(num, newItems[index].returnableQty) };
    setReturnItems(newItems);
  };

  // 移除物料行
  const handleRemoveItem = (index) => {
    setReturnItems(returnItems.filter((_, i) => i !== index));
  };

  // 提交退货
  const handleSubmit = () => {
    if (!selectedOrder) { message.warning('请选择关联采购单号'); return; }
    if (!returnReason) { message.warning('请选择退货原因'); return; }
    const validItems = returnItems.filter(i => i.returnQty > 0);
    if (validItems.length === 0) { message.warning('请至少填写一项退货数量'); return; }

    setSubmitting(true);

    const newRecord = {
      id: genId('PR'),
      orderNo: selectedOrder.orderNo,
      orderName: selectedOrder.orderName,
      supplierName: selectedOrder.supplierName,
      reason: returnReason,
      warehouseName: selectedOrder.warehouseName,
      warehouseId: selectedOrder.warehouseId,
      returnTime: returnTime.format('YYYY-MM-DD HH:mm:ss'),
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      creator: '当前操作员',
      status: '已退货',
      items: validItems,
    };

    const newList = [newRecord, ...list];
    save(newList);

    // 从仓库扣除物料（写入 ioRecords 出库记录）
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
      remark: `采购退货 - ${selectedOrder.orderName}`,
    }));
    setData('ioRecords', [...ioRecords, ...newIoRecords]);

    message.success('采购退货成功，已扣除仓库物料');
    setModalOpen(false);
    setSubmitting(false);
  };

  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_, __, i) => i + 1 },
    { title: '采购单号', dataIndex: 'orderNo', width: 160 },
    { title: '采购订单名称', dataIndex: 'orderName', width: 130 },
    { title: '供应商名称', dataIndex: 'supplierName', width: 120 },
    { title: '退货原因', dataIndex: 'reason', width: 100 },
    { title: '退货仓库', dataIndex: 'warehouseName', width: 110 },
    { title: '创建时间', dataIndex: 'createTime', width: 160 },
    { title: '创建人', dataIndex: 'creator', width: 90 },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: (v) => <Tag color={v === '已退货' ? 'green' : 'orange'}>{v}</Tag>,
    },
    {
      title: '操作', key: 'action', width: 80, fixed: 'right',
      render: (_, r) => <a onClick={() => handleView(r)}>查看</a>,
    },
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
          <Input placeholder="请输入订单编号" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="请输入订单名称" value={orderNameFilter} onChange={e => setOrderNameFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Select placeholder="退回确认" value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }} allowClear>
            <Select.Option value="已退货">已退货</Select.Option>
            <Select.Option value="待处理">待处理</Select.Option>
          </Select>
          <Select placeholder="退货仓库" value={warehouseFilter} onChange={setWarehouseFilter} style={{ width: 120 }} allowClear>
            {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
          </Select>
          <Input placeholder="请输入供应商名称" value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="请输入退货单编号" value={returnNoFilter} onChange={e => setReturnNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
          <Button onClick={() => { setOrderNoFilter(''); setOrderNameFilter(''); setStatusFilter(''); setWarehouseFilter(''); setSupplierFilter(''); setReturnNoFilter(''); }}>重置</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>+采购退货</Button>
      </div>

      {/* 表格 */}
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
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 24, marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'red' }}>*</span>关联采购单号：
              <Select
                placeholder="请选择采购订单"
                value={selectedOrder?.id}
                onChange={handleSelectOrder}
                style={{ width: 260 }}
                showSearch
                optionFilterProp="label"
              >
                {purchaseInbounds.map(o => (
                  <Select.Option key={o.id} value={o.id} label={`${o.orderNo} - ${o.orderName}`}>
                    {o.orderNo} - {o.orderName}
                  </Select.Option>
                ))}
              </Select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              供应商：
              <Input value={selectedOrder?.supplierName || '自动带出'} disabled style={{ width: 200 }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'red' }}>*</span>退货时间：
              <DatePicker value={returnTime} onChange={setReturnTime} showTime style={{ width: 200 }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 24, marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'red' }}>*</span>退货原因：
              <Select placeholder="请选择" value={returnReason} onChange={setReturnReason} style={{ width: 200 }}>
                {RETURN_REASONS.map(r => <Select.Option key={r} value={r}>{r}</Select.Option>)}
              </Select>
            </div>
          </div>
        </div>

        <div style={{ marginBottom: 8 }}>
          <span style={{ color: 'red' }}>*</span>退货物料：
        </div>
        <Table
          columns={[
            { title: '序号', key: 'idx', width: 60, render: (_, __, i) => i + 1 },
            { title: '物料名称', dataIndex: 'materialName', width: 120 },
            { title: '物料编码', dataIndex: 'materialCode', width: 100 },
            { title: '规格型号', dataIndex: 'model', width: 150 },
            { title: '采购订单数量', dataIndex: 'orderQty', width: 120, align: 'center' },
            { title: '已入库-可退数', dataIndex: 'returnableQty', width: 120, align: 'center' },
            {
              title: '本次退货数量', key: 'returnQty', width: 130, align: 'center',
              render: (_, __, i) => (
                <Input
                  type="number"
                  min={0}
                  max={returnItems[i]?.returnableQty || 0}
                  value={returnItems[i]?.returnQty || ''}
                  onChange={e => handleReturnQtyChange(i, e.target.value)}
                  placeholder="请输入"
                  style={{ width: 100 }}
                />
              ),
            },
            {
              title: '出库位置', key: 'warehouse', width: 140,
              render: (_, __, i) => (
                <Select
                  value={returnItems[i]?.warehouseName}
                  onChange={v => {
                    const newItems = [...returnItems];
                    const wh = warehouses.find(w => w.name === v);
                    newItems[i] = { ...newItems[i], warehouseName: v, warehouseId: wh?.id || '' };
                    setReturnItems(newItems);
                  }}
                  style={{ width: 120 }}
                  placeholder="选择仓库"
                >
                  {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
                </Select>
              ),
            },
            {
              title: '操作', key: 'op', width: 80,
              render: (_, __, i) => (
                <a style={{ color: 'red' }} onClick={() => handleRemoveItem(i)}>移除</a>
              ),
            },
          ]}
          dataSource={returnItems}
          rowKey={(r) => r.materialCode}
          pagination={false}
          size="small"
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
            <p><strong>采购单号：</strong>{viewRecord.orderNo}</p>
            <p><strong>采购订单名称：</strong>{viewRecord.orderName}</p>
            <p><strong>供应商：</strong>{viewRecord.supplierName}</p>
            <p><strong>退货原因：</strong>{viewRecord.reason}</p>
            <p><strong>退货仓库：</strong>{viewRecord.warehouseName}</p>
            <p><strong>退货时间：</strong>{viewRecord.returnTime || viewRecord.createTime}</p>
            <p><strong>创建人：</strong>{viewRecord.creator}</p>
            <p><strong>状态：</strong><Tag color="green">{viewRecord.status}</Tag></p>
            <Table
              columns={[
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '采购订单数量', dataIndex: 'orderQty', align: 'center' },
                { title: '可退数量', dataIndex: 'returnableQty', align: 'center' },
                { title: '退货数量', dataIndex: 'returnQty', align: 'center' },
                { title: '出库仓库', dataIndex: 'warehouseName' },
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
