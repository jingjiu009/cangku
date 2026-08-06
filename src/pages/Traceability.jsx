import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, Input, Button, Table, Empty, Tag, Descriptions, Select, Segmented, Statistic, Row, Col, message } from 'antd';
import { SearchOutlined, ScanOutlined, ShoppingOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';
import dayjs from 'dayjs';

export default function Traceability() {
  const navigate = useNavigate();
  // 查询模式：batch=物料批次溯源 / product=成品溯源
  const [mode, setMode] = useState('batch');

  // 批次溯源状态
  const [materialCode, setMaterialCode] = useState('');
  const [batchNo, setBatchNo] = useState('');
  const [traceRows, setTraceRows] = useState([]);

  // 成品溯源状态
  const [barcode, setBarcode] = useState('');
  const [result, setResult] = useState(null);

  const materialInfos = getData('materialInfos') || [];
  const purchaseOrders = getData('purchaseOrders') || [];
  const purchaseInbounds = getData('purchaseInbounds') || [];
  const ioRecords = getData('ioRecords') || [];
  const assemblyOutbounds = getData('assemblyOutbounds') || [];
  const salesDeliveries = getData('salesDeliveries') || [];

  // 计算某批次某物料的条码级去向（装配/出库/在库 + 流转轨迹）
  const computeBatchTrace = (orderNo, matCode) => {
    const finishRecords = assemblyOutbounds.filter(r => r.type === '成品入库' && r.status !== '草稿');
    const outRecords = ioRecords.filter(r => r.direction === '出库');
    const barcodes = purchaseInbounds
      .filter(r => r.orderNo === orderNo)
      .flatMap(r => (r.scanDetails || []).filter(s => s.materialCode === matCode))
      .map(s => ({
        barcode: s.barcode,
        inboundTime: s.scanTime || '',
        warehouse: s.warehouse || '',
        supplier: s.supplierName || '',
      }));
    return barcodes.map(b => {
      // 装配记录（成品 items 中绑定了该条码）
      const asmRecords = finishRecords.filter(r => (r.items || []).some(i => (i.barcodes || []).includes(b.barcode) || i.barcode === b.barcode));
      // 出库记录（出库流水 barcodes 包含该条码）
      const outRecs = outRecords.filter(r => (r.barcodes || []).includes(b.barcode));
      const events = [];
      asmRecords.forEach(r => events.push({
        time: r.assemblyTime || r.createTime || '', type: '装配',
        desc: `成品「${r.productName || ''}」单号 ${r.orderNo || '-'}`,
        productBarcode: r.productBarcode || '',
      }));
      outRecs.forEach(r => {
        // 反查设备邮寄单 → 客户公司名/船名（设备邮寄即销售出库）
        const sd = salesDeliveries.find(d => d.id === r.relatedNo || d.implementationNo === r.relatedNo);
        const customer = sd?.companyName || '';
        const vessel = sd?.vesselName || '';
        events.push({
          time: r.time || '', type: r.type || '出库',
          desc: `${r.type || '出库'} ${r.relatedNo || ''}`,
          customer, vessel,
        });
      });
      events.sort((a, b) => (a.time > b.time ? 1 : -1));
      const status = outRecs.length > 0 ? '已出库' : (asmRecords.length > 0 ? '已装配' : '在库');
      return { ...b, events, status };
    });
  };

  // 选中物料 → 该物料的采购批次列表（含绑定数、剩余在库）
  const selectedMaterial = materialInfos.find(m => m.code === materialCode) || null;
  const batchList = selectedMaterial
    ? purchaseOrders
        .filter(o => (o.items || []).some(it => it.materialCode === materialCode))
        .map(o => {
          const it = (o.items || []).find(i => i.materialCode === materialCode) || {};
          const batchRows = computeBatchTrace(o.orderNo, materialCode);
          const boundCount = batchRows.length;
          const inStock = batchRows.filter(r => r.status === '在库').length;
          return { ...o, materialItem: it, boundCount, inStock };
        })
    : [];

  // 选中批次 → 条码级去向追踪
  const handleBatchTrace = (orderNo) => {
    setBatchNo(orderNo);
    const rows = computeBatchTrace(orderNo, materialCode);
    setTraceRows(rows);
    if (rows.length === 0) message.info('该批次暂无已扫码绑定的物料条码记录');
  };

  // 批次信息（从批次列表取，避免缺失 materialItem 导致显示 0）
  const currentBatch = batchList.find(o => o.orderNo === batchNo) || null;
  const batchItem = currentBatch?.materialItem || {};

  // 汇总统计
  const totalBound = traceRows.length;
  const assembledCount = traceRows.filter(r => r.status === '已装配').length;
  const outedCount = traceRows.filter(r => r.status === '已出库').length;
  const inStockCount = traceRows.filter(r => r.status === '在库').length;

  // ========== 成品溯源（保留原功能） ==========
  // 成品查询公共函数（支持从批次追踪跳转）
  const searchProduct = (code) => {
    if (!code.trim()) return;
    const ioProcessQueue = getData('ioProcessQueue') || [];

    let matched = assemblyOutbounds.find(r =>
      r.direction === '入库' && r.type === '成品入库' && r.productBarcode === code.trim()
    );

    if (!matched) {
      const queueRecord = ioProcessQueue.find(q =>
        q.direction === '入库' && q.type === '成品入库' && q.productBarcode === code.trim()
      );
      if (queueRecord) {
        matched = {
          orderNo: queueRecord.orderNo,
          productName: queueRecord.productName,
          productBarcode: queueRecord.productBarcode,
          assembler: queueRecord.extra?.assembler || '',
          assemblyTime: queueRecord.extra?.assemblyTime || '',
          inspector: queueRecord.extra?.inspector || '',
          inspectTime: queueRecord.extra?.inspectTime || '',
          items: queueRecord.extra?.components || queueRecord.items || [],
          status: queueRecord.status,
        };
      }
    }

    if (!matched) {
      const sampleData = [
        { id: 'sample1', orderNo: 'ZP20250717001', productName: '智能终端一体机', productBarcode: 'CP20250717093000101', assemblyTime: '2025-07-17 09:30:00', assembler: '张工', inspectTime: '2025-07-17 10:15:00', inspector: '李工', status: '已组装', items: [
          { id: 'si1', materialName: '主控电路板V2', materialCode: '0001', model: 'PCB-M3', manufacturer: '华为技术', qty: 1, barcode: 'PCB0001001' },
          { id: 'si2', materialName: '智能终端外壳', materialCode: '0003', model: 'ST-S1', manufacturer: '本公司', qty: 1, barcode: 'SH0003001' },
          { id: 'si3', materialName: 'M3螺丝', materialCode: '0002', model: 'M3x8', manufacturer: '标准件厂', qty: 8, barcode: 'LS0002001' },
        ]},
        { id: 'sample2', orderNo: 'ZP20250717002', productName: '智能终端一体机', productBarcode: 'CP20250717110000102', assemblyTime: '2025-07-17 11:00:00', assembler: '王工', inspectTime: '2025-07-17 11:45:00', inspector: '李工', status: '已组装', items: [
          { id: 'si4', materialName: '主控电路板V2', materialCode: '0001', model: 'PCB-M3', manufacturer: '华为技术', qty: 1, barcode: 'PCB0001002' },
          { id: 'si5', materialName: '智能终端外壳', materialCode: '0003', model: 'ST-S1', manufacturer: '本公司', qty: 1, barcode: 'SH0003002' },
          { id: 'si6', materialName: 'M3螺丝', materialCode: '0002', model: 'M3x8', manufacturer: '标准件厂', qty: 8, barcode: 'LS0002002' },
        ]},
        { id: 'sample3', orderNo: 'ZP20250717003', productName: '数据采集终端', productBarcode: 'CP20250717140000103', assemblyTime: '2025-07-17 14:00:00', assembler: '张工', inspectTime: '2025-07-17 15:00:00', inspector: '赵工', status: '已组装', items: [
          { id: 'si7', materialName: '数据采集模块', materialCode: '0004', model: 'DC-100', manufacturer: '海康威视', qty: 1, barcode: 'DC0004001' },
          { id: 'si8', materialName: '天线', materialCode: '0005', model: 'ANT-5G', manufacturer: '华为技术', qty: 2, barcode: 'ANT0005001' },
        ]},
      ];
      matched = sampleData.find(s => s.productBarcode === code.trim());
    }

    setResult(matched ? { ...matched, outRecords: outRecsForProduct(code) } : null);
  };

  // 成品溯源：已出库记录（出库流水条码含成品条码）
  const outRecsForProduct = (code) => ioRecords.filter(r => r.direction === '出库' && (r.barcodes || []).includes(code.trim()));

  const handleProductSearch = () => searchProduct(barcode);

  // 从批次追踪联动跳转到成品溯源
  const goProductTrace = (pc) => {
    setMode('product');
    setBarcode(pc);
    searchProduct(pc);
  };

  const productColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '条码编码', dataIndex: 'barcode', width: 180, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
    { title: '物料名称', dataIndex: 'materialName', width: 140 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100 },
    { title: '规格型号', dataIndex: 'model', width: 140, render: v => v || '-' },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 120, render: v => v || '-' },
    { title: '数量', dataIndex: 'qty', width: 80, align: 'center' },
  ];

  // 批次列表列
  const batchColumns = [
    { title: '序号', width: 50, render: (_, __, i) => i + 1 },
    { title: '批次号（采购单号）', dataIndex: 'orderNo', width: 125, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{v}</span> },
    { title: '供应商', dataIndex: 'supplierName', width: 130, ellipsis: true },
    { title: '采购数量', width: 80, align: 'center', render: (_, r) => r.materialItem?.purchaseQty || 0 },
    { title: '已绑定条码', dataIndex: 'boundCount', width: 85, align: 'center', render: v => <Tag color={v > 0 ? 'green' : 'default'}>{v} 条</Tag> },
    { title: '剩余在库', width: 85, align: 'center', render: (_, r) => r.boundCount > 0 ? <Tag color={r.inStock > 0 ? 'blue' : 'default'}>{r.inStock} 件</Tag> : <span style={{ color: '#bbb' }}>-</span> },
    { title: '入库时间', dataIndex: 'createTime', width: 140, render: v => v ? dayjs(v).format('YYYY-MM-DD HH:mm') : '-' },
    {
      title: '操作', width: 100, align: 'center',
      render: (_, r) => <Button type="primary" size="small" icon={<SearchOutlined />} onClick={() => handleBatchTrace(r.orderNo)}>查看去向</Button>,
    },
  ];

  // 条码去向列
  const traceColumns = [
    { title: '序号', width: 50, render: (_, __, i) => i + 1 },
    { title: '物料条码', dataIndex: 'barcode', width: 150, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{v}</span> },
    {
      title: '入库信息', width: 180,
      render: (_, r) => (
        <div style={{ fontSize: 12, lineHeight: '20px' }}>
          <div>{r.warehouse ? <Tag color="cyan" style={{ margin: 0 }}>{r.warehouse}</Tag> : <span style={{ color: '#bbb' }}>仓库未记录</span>}</div>
          <div style={{ color: '#999' }}>{r.inboundTime || '-'}</div>
        </div>
      ),
    },
    {
      title: '流转轨迹', width: 330,
      render: (_, r) => r.events.length > 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {r.events.map((e, i) => (
            <span key={i}>
              <Tag color={e.type === '装配' ? 'purple' : 'orange'} style={{ marginRight: 6 }}>{e.type}</Tag>
              <span style={{ fontSize: 12 }}>{e.desc}</span>
              {e.type === '装配' && e.productBarcode ? (
                <Button type="link" size="small" style={{ padding: 0, marginLeft: 8, fontSize: 12 }} onClick={() => goProductTrace(e.productBarcode)}>查看成品</Button>
              ) : null}
              {e.type !== '装配' && e.customer ? (
                <span style={{ color: '#fa8c16', fontSize: 12, marginLeft: 4 }}>→ {e.customer}{e.vessel ? `（${e.vessel}）` : ''}</span>
              ) : null}
              {e.time ? <span style={{ color: '#999', fontSize: 11, marginLeft: 6 }}>{e.time}</span> : null}
            </span>
          ))}
        </div>
      ) : <span style={{ color: '#bbb' }}>暂无流转记录</span>,
    },
    {
      title: '当前状态', width: 95, align: 'center',
      render: (_, r) => r.status === '已装配'
        ? <Tag color="purple">已装配</Tag>
        : r.status === '已出库'
          ? <Tag color="red">已出库</Tag>
          : <Tag color="green">在库</Tag>,
    },
  ];

  return (
    <div>
      {/* 搜索区 */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/material-info')}>返回库存</Button>
          <Segmented
            value={mode}
            onChange={v => { setMode(v); }}
            options={[
              { label: '物料批次溯源', value: 'batch', icon: <ShoppingOutlined /> },
              { label: '成品溯源', value: 'product', icon: <ScanOutlined /> },
            ]}
          />
          {mode === 'batch' ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 500 }}>故障物料：</span>
                <Select
                  placeholder="搜索选择物料名称/编码"
                  showSearch
                  optionFilterProp="children"
                  value={materialCode || undefined}
                  onChange={v => { setMaterialCode(v); setBatchNo(''); setTraceRows([]); }}
                  style={{ width: 280 }}
                  allowClear
                >
                  {materialInfos.map(m => <Select.Option key={m.code} value={m.code}>{m.name}（{m.code}）</Select.Option>)}
                </Select>
              </div>
              <span style={{ color: '#999', fontSize: 12 }}>选择故障物料 → 查看其采购批次 → 追踪每个批次物料条码的去向</span>
            </>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 80, fontWeight: 500 }}>成品条码</span>
                <Input
                  placeholder="请输入成品条码"
                  value={barcode}
                  onChange={e => setBarcode(e.target.value)}
                  style={{ width: 300 }}
                  onPressEnter={handleProductSearch}
                  allowClear
                />
              </div>
              <Button type="primary" icon={<SearchOutlined />} onClick={handleProductSearch}>查询</Button>
            </>
          )}
        </div>
      </Card>

      {/* ========== 批次溯源 ========== */}
      {mode === 'batch' && (
        <>
          {/* 批次列表 */}
          {selectedMaterial && (
            <Card style={{ marginBottom: 16 }} title={`「${selectedMaterial.name}」的采购批次（${batchList.length} 个）`}>
              {batchList.length > 0 ? (
                <Table
                  columns={batchColumns}
                  dataSource={batchList}
                  rowKey="orderNo"
                  pagination={false}
                  size="small"
                  bordered
                />
              ) : (
                <Empty description="该物料暂无采购订单记录" />
              )}
            </Card>
          )}

          {/* 批次去向 */}
          {currentBatch && (
            <Card
              style={{ marginBottom: 16, border: '1px solid #d9f7be' }}
              title={`批次 ${batchNo} 物料去向追踪（${selectedMaterial?.name || ''}）`}
              extra={<span style={{ color: '#999', fontSize: 12 }}>供应商：{currentBatch.supplierName || '-'} ｜ 采购 {batchItem.purchaseQty || 0} 件</span>}
            >
              <Row gutter={16} style={{ marginBottom: 16 }}>
                <Col span={6}>
                  <Card size="small" style={{ textAlign: 'center' }}>
                    <Statistic title="已绑定条码" value={totalBound} suffix="条" />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card size="small" style={{ textAlign: 'center' }}>
                    <Statistic title="已装配成品" value={assembledCount} suffix="件" valueStyle={{ color: '#722ed1' }} />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card size="small" style={{ textAlign: 'center' }}>
                    <Statistic title="已出库" value={outedCount} suffix="件" valueStyle={{ color: '#ff4d4f' }} />
                  </Card>
                </Col>
                <Col span={6}>
                  <Card size="small" style={{ textAlign: 'center' }}>
                    <Statistic title="在库" value={inStockCount} suffix="件" valueStyle={{ color: '#52c41a' }} />
                  </Card>
                </Col>
              </Row>
              <Table
                columns={traceColumns}
                dataSource={traceRows}
                rowKey="barcode"
                pagination={{ pageSize: 10, showSizeChanger: false }}
                size="small"
                bordered
              />
            </Card>
          )}
        </>
      )}

      {/* ========== 成品溯源 ========== */}
      {mode === 'product' && (
        <>
          {!result && <Card><Empty description="请输入成品条码进行溯源查询" /></Card>}
          {result && (
            <>
              <Card style={{ marginBottom: 16, background: '#f6ffed', border: '1px solid #b7eb8f' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#333' }}>成品信息</div>
                <Descriptions column={3} bordered size="small">
                  <Descriptions.Item label="成品名称">{result.productName || '-'}</Descriptions.Item>
                  <Descriptions.Item label="成品条码"><span style={{ fontFamily: 'monospace' }}>{result.productBarcode || '-'}</span></Descriptions.Item>
                  <Descriptions.Item label="状态">
                    {result.status === '已组装' ? <Tag color="blue">虚拟库存</Tag> :
                     result.status === '待处理' ? <Tag color="orange">待入库</Tag> :
                     result.status === '已处理' ? <Tag color="green">已入库</Tag> :
                     <Tag>{result.status || '-'}</Tag>}
                  </Descriptions.Item>
                  <Descriptions.Item label="组装人员">{result.assembler || '-'}</Descriptions.Item>
                  <Descriptions.Item label="组装时间">{result.assemblyTime || '-'}</Descriptions.Item>
                  <Descriptions.Item label="测试人员">{result.inspector || '-'}</Descriptions.Item>
                  <Descriptions.Item label="测试时间">{result.inspectTime || '-'}</Descriptions.Item>
                  <Descriptions.Item label="当前状态">
                    {result.outRecords?.length ? <Tag color="red">已出库</Tag> : <Tag color="green">在库</Tag>}
                  </Descriptions.Item>
                  <Descriptions.Item label="出库去向" span={2}>
                    {result.outRecords?.length ? result.outRecords.map((r, i) => {
                      const sd = salesDeliveries.find(d => d.id === r.relatedNo || d.implementationNo === r.relatedNo);
                      return (
                        <div key={i} style={{ fontSize: 12, lineHeight: '22px' }}>
                          <Tag color="orange" style={{ marginRight: 6 }}>{r.type || '出库'}</Tag>
                          <span>{r.relatedNo || ''}</span>
                          {(sd?.companyName || sd?.vesselName) && <span style={{ color: '#fa8c16' }}> → {sd.companyName}{sd.vesselName ? `（${sd.vesselName}）` : ''}</span>}
                          <span style={{ color: '#999', marginLeft: 8 }}>{r.time || ''}</span>
                        </div>
                      );
                    }) : <span style={{ color: '#bbb' }}>尚未出库</span>}
                  </Descriptions.Item>
                </Descriptions>
              </Card>

              <Card>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#333' }}>组成零配件明细</div>
                <Table
                  columns={productColumns}
                  dataSource={result.items || []}
                  rowKey={(r) => r.id || r.materialCode}
                  pagination={false}
                  bordered
                />
                {(!result.items || result.items.length === 0) && (
                  <Empty description="该成品暂无组成零配件记录" />
                )}
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}
