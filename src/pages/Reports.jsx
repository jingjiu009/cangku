import { useState, useMemo } from 'react';
import { Card, Table, Statistic, Row, Col, DatePicker, Select, Space, Tag, Divider } from 'antd';
import { getData } from '../data/mockData';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

export default function Reports() {
  const [dateRange, setDateRange] = useState(null);
  const [category, setCategory] = useState('all');

  const purchaseOrders = getData('purchaseOrders');
  const purchaseInbounds = getData('purchaseInbounds');
  const salesOutbounds = getData('salesOutbounds');
  const internalOutbounds = getData('internalOutbounds');
  const batchCosts = getData('batchCosts');
  const assemblyInbounds = getData('assemblyInbounds');
  const materials = getData('materialInfos');

  const stats = useMemo(() => {
    const inRange = (date) => {
      if (!dateRange) return true;
      const d = dayjs(date, 'YYYY-MM-DD');
      return d.isAfter(dateRange[0].startOf('day')) && d.isBefore(dateRange[1].endOf('day'));
    };

    const filteredInbounds = purchaseInbounds.filter(i => inRange(i.date));
    const filteredSales = salesOutbounds.filter(s => inRange(s.date));
    const filteredInternal = internalOutbounds.filter(s => inRange(s.date));
    const filteredAssembly = assemblyInbounds.filter(a => inRange(a.date));

    // 采购汇总
    const totalPurchaseAmt = filteredInbounds.reduce((s, i) => s + (i.totalAmount || 0), 0);
    const totalInboundQty = filteredInbounds.reduce((s, i) => s + (i.items?.reduce((ss, it) => ss + (it.goodQty || 0), 0) || 0), 0);
    const totalDefectQty = filteredInbounds.reduce((s, i) => s + (i.items?.reduce((ss, it) => ss + (it.defectQty || 0), 0) || 0), 0);

    // 销售汇总
    const totalSalesAmt = filteredSales.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const totalProfit = filteredSales.reduce((s, o) => s + (o.totalProfit || 0), 0);

    // 库存批次统计
    const activeBatches = batchCosts.filter(b => b.remainQty > 0);
    const totalInventoryValue = activeBatches.reduce((s, b) => s + (b.totalCost || 0), 0);
    const totalRemainQty = activeBatches.reduce((s, b) => s + (b.remainQty || 0), 0);

    // 按物料分类统计库存
    const categoryStats = {};
    activeBatches.forEach(b => {
      const mat = materials.find(m => m.id === b.materialId);
      const cat = mat?.categoryName || '未分类';
      if (!categoryStats[cat]) categoryStats[cat] = { qty: 0, value: 0, batches: 0 };
      categoryStats[cat].qty += b.remainQty;
      categoryStats[cat].value += b.totalCost;
      categoryStats[cat].batches += 1;
    });

    // 采购订单状态统计
    const orderStatus = {};
    purchaseOrders.forEach(o => { orderStatus[o.status] = (orderStatus[o.status] || 0) + 1; });

    return {
      totalPurchaseAmt, totalInboundQty, totalDefectQty,
      totalSalesAmt, totalProfit,
      totalInventoryValue, totalRemainQty,
      categoryStats, orderStatus,
      inboundCount: filteredInbounds.length,
      salesCount: filteredSales.length,
      internalCount: filteredInternal.length,
      assemblyCount: filteredAssembly.length,
    };
  }, [dateRange, purchaseOrders, purchaseInbounds, salesOutbounds, internalOutbounds, batchCosts, assemblyInbounds, materials]);

  const categoryColumns = [
    { title: '物料分类', dataIndex: 'category' },
    { title: '批次数', dataIndex: 'batches' },
    { title: '库存数量', dataIndex: 'qty' },
    { title: '库存金额', dataIndex: 'value', render: v => `¥${v?.toFixed(2)}` },
  ];

  const categoryData = Object.entries(stats.categoryStats).map(([category, data]) => ({ category, ...data }));

  return (
    <Card>
      <Space style={{ marginBottom: 24 }}>
        <RangePicker onChange={(dates) => setDateRange(dates)} placeholder={['开始日期', '结束日期']} />
        <Select value={category} onChange={setCategory} style={{ width: 150 }}
          options={[
            { value: 'all', label: '全部分类' },
            { value: '成品', label: '成品' },
            { value: '半成品', label: '半成品' },
            { value: '零配件', label: '零配件' },
            { value: '材料', label: '材料' },
            { value: '其它', label: '其它' },
          ]}
        />
      </Space>

      <Row gutter={[16, 16]}>
        <Col span={6}>
          <Card><Statistic title="采购入库总额" value={stats.totalPurchaseAmt} precision={2} prefix="¥" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="入库良品数" value={stats.totalInboundQty} suffix="件" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="入库不良数" value={stats.totalDefectQty} suffix="件" valueStyle={{ color: '#cf1322' }} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="采购入库单数" value={stats.inboundCount} suffix="单" /></Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={6}>
          <Card><Statistic title="销售出库总额" value={stats.totalSalesAmt} precision={2} prefix="¥" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="销售毛利" value={stats.totalProfit} precision={2} prefix="¥" valueStyle={{ color: '#3f8600' }} /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="销售出库单数" value={stats.salesCount} suffix="单" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="内部领用单数" value={stats.internalCount} suffix="单" /></Card>
        </Col>
      </Row>

      <Row gutter={[16, 16]} style={{ marginTop: 16 }}>
        <Col span={6}>
          <Card><Statistic title="库存批次总数" value={stats.totalRemainQty} suffix="件" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="库存总金额" value={stats.totalInventoryValue} precision={2} prefix="¥" /></Card>
        </Col>
        <Col span={6}>
          <Card><Statistic title="装配成品数" value={stats.assemblyCount} suffix="台" /></Card>
        </Col>
        <Col span={6}>
          <Card>
            <div style={{ fontSize: 14, color: '#666', marginBottom: 8 }}>采购订单状态</div>
            {Object.entries(stats.orderStatus).map(([status, count]) => (
              <Tag key={status} color={status === '审批通过' ? 'green' : status.includes('待') ? 'orange' : 'default'} style={{ marginBottom: 4 }}>
                {status}: {count}
              </Tag>
            ))}
          </Card>
        </Col>
      </Row>

      <Divider>按物料分类库存分布</Divider>
      <Table columns={categoryColumns} dataSource={categoryData} rowKey="category" pagination={false} size="small"
        style={{ maxWidth: 700 }}
      />
    </Card>
  );
}
