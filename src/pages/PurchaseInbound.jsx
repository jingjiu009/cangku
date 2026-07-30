import { useState, useRef } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Divider, Row, Col } from 'antd';
import { SearchOutlined, ScanOutlined, BarcodeOutlined, ExportOutlined, CheckCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const INBOUND_STATUS = ['草稿入库', '正常入库', '差异入库'];
const STATUS_COLOR = { '草稿入库': 'default', '正常入库': 'success', '差异入库': 'warning' };

export default function PurchaseInbound() {
  const [list, setList] = useState(getData('purchaseInbounds') || []);
  const purchaseOrders = (getData('purchaseOrders') || []).filter(o => o.status === '已付款待入库' || o.status === '部分入库');
  const warehouses = getData('warehouses') || [];
  const materialInfos = getData('materialInfos') || [];

  const [inboundNoFilter, setInboundNoFilter] = useState('');
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [scanOpen, setScanOpen] = useState(false);
  const [form] = Form.useForm();
  const [scanRecords, setScanRecords] = useState([]);
  const [scanInput, setScanInput] = useState('');
  const scanInputRef = useRef(null);
  const [orderSelectOpen, setOrderSelectOpen] = useState(false);
  const [pendingScan, setPendingScan] = useState(null);
  const [multiMatchOrders, setMultiMatchOrders] = useState([]);

  const [barcodePrintOpen, setBarcodePrintOpen] = useState(false);
  const [barcodeForm, setBarcodeForm] = useState({ materialCode: '', materialName: '', generateCount: 10 });
  const [generatedBarcodes, setGeneratedBarcodes] = useState([]);

  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  const save = (d) => { setList(d); setData('purchaseInbounds', d); };

  const filteredList = list.filter(r => {
    const matchNo = !inboundNoFilter || r.inboundNo.includes(inboundNoFilter);
    const matchOrder = !orderNoFilter || r.orderNo?.includes(orderNoFilter);
    const matchSupplier = !supplierFilter || r.supplierName?.includes(supplierFilter);
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchNo && matchOrder && matchSupplier && matchStatus;
  });

  const genInboundNo = () => {
    const prefix = 'CGRK' + dayjs().format('YYYYMMDD');
    const existCount = list.filter(r => r.inboundNo && r.inboundNo.startsWith(prefix)).length;
    return prefix + String(existCount + 1).padStart(3, '0');
  };

  const genBatchNo = () => Math.floor(10000000 + Math.random() * 90000000).toString();

  const openScanModal = () => {
    setScanRecords([]);
    setScanInput('');
    form.resetFields();
    form.setFieldsValue({ inboundNo: genInboundNo(), inboundDate: dayjs() });
    setScanOpen(true);
  };

  // 从条码提取物料编码（条码格式：物料编码+6位序号，如 HL001000001）
  const extractMaterialCode = (barcode) => {
    const match = barcode.match(/^(.+?)(\d{6})$/);
    return match ? match[1] : barcode;
  };

  // 扫码匹配逻辑
  const handleScanMatch = (e) => {
    if (e.key !== 'Enter' || !scanInput.trim()) return;
    const barcode = scanInput.trim();
    const materialCode = extractMaterialCode(barcode);
    const orders = getData('purchaseOrders') || [];
    const pendingOrders = orders.filter(o => o.status === '已付款待入库' || o.status === '部分入库');

    // 查找包含该物料的所有待入库订单
    const matchedOrders = [];
    pendingOrders.forEach(order => {
      (order.items || []).forEach(item => {
        if (item.materialCode === materialCode) {
          // 计算该物料在此订单中已扫码入库的数量
          const alreadyScanned = scanRecords
            .filter(r => r.orderNo === order.orderNo && r.materialCode === materialCode)
            .reduce((sum, r) => sum + 1, 0);
          matchedOrders.push({
            order,
            item,
            alreadyScanned,
            remaining: (item.purchaseQty || 0) - alreadyScanned,
          });
        }
      });
    });

    if (matchedOrders.length === 0) {
      message.error('该物料没有待入库的采购订单');
      setScanInput('');
      if (scanInputRef.current) scanInputRef.current.focus();
      return;
    }

    if (matchedOrders.length === 1) {
      const m = matchedOrders[0];
      if (m.remaining <= 0) {
        Modal.confirm({
          title: '超收确认',
          content: `该物料在订单 ${m.order.orderNo} 中已达到应入库数量（${m.item.purchaseQty}），是否继续超收？`,
          onOk: () => {
            addScanRecord(barcode, materialCode, m.item, m.order, '超收');
          },
        });
      } else {
        addScanRecord(barcode, materialCode, m.item, m.order, '匹配成功');
      }
    } else {
      // 多个订单都有该物料，弹窗选择
      setPendingScan({ barcode, materialCode });
      setMultiMatchOrders(matchedOrders);
      setOrderSelectOpen(true);
    }
    setScanInput('');
    if (scanInputRef.current) scanInputRef.current.focus();
  };

  const addScanRecord = (barcode, materialCode, item, order, matchStatus) => {
    const record = {
      id: genId('SR'),
      barcode,
      materialCode,
      materialName: item.materialName || '',
      model: item.model || '',
      orderNo: order.orderNo,
      supplierName: order.supplierName,
      expectedQty: item.purchaseQty || 0,
      batchNo: genBatchNo(),
      scanTime: dayjs().format('HH:mm:ss'),
      matchStatus,
    };
    setScanRecords(prev => [...prev, record]);
    message.success(`扫码成功：${item.materialName} → 订单 ${order.orderNo}`);
  };

  const handleSelectOrder = (orderNo) => {
    if (!pendingScan) return;
    const m = multiMatchOrders.find(o => o.order.orderNo === orderNo);
    if (!m) return;
    if (m.remaining <= 0) {
      Modal.confirm({
        title: '超收确认',
        content: `该物料已达到应入库数量（${m.item.purchaseQty}），是否继续超收？`,
        onOk: () => {
          addScanRecord(pendingScan.barcode, pendingScan.materialCode, m.item, m.order, '超收');
          setOrderSelectOpen(false);
          setPendingScan(null);
          if (scanInputRef.current) scanInputRef.current.focus();
        },
      });
    } else {
      addScanRecord(pendingScan.barcode, pendingScan.materialCode, m.item, m.order, '匹配成功');
      setOrderSelectOpen(false);
      setPendingScan(null);
      if (scanInputRef.current) scanInputRef.current.focus();
    }
  };

  const handleConfirmInbound = () => {
    form.validateFields().then(v => {
      if (scanRecords.length === 0) { message.warning('请先扫码'); return; }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      // 按订单分组生成入库记录
      const orderGroups = {};
      scanRecords.forEach(r => {
        if (!orderGroups[r.orderNo]) orderGroups[r.orderNo] = [];
        orderGroups[r.orderNo].push(r);
      });
      const newInbounds = [];
      Object.entries(orderGroups).forEach(([orderNo, records]) => {
        const firstOrder = purchaseOrders.find(o => o.orderNo === orderNo);
        const totalQty = records.length;
        // 按物料汇总
        const materialMap = {};
        records.forEach(r => {
          const key = r.materialCode;
          if (!materialMap[key]) {
            materialMap[key] = { ...r, actualQty: 0, expectedQty: r.expectedQty, id: genId('IR') };
          }
          materialMap[key].actualQty += 1;
        });
        const items = Object.values(materialMap);
        const hasDiff = items.some(r => r.actualQty !== r.expectedQty);
        newInbounds.push({
          inboundNo: genInboundNo() + (Object.keys(orderGroups).length > 1 ? '_' + Object.keys(orderGroups).indexOf(orderNo) : ''),
          orderNo, demandNo: firstOrder?.demandNo || '', requestId: firstOrder?.requestId || '',
          supplierName: firstOrder?.supplierName || '', totalQty,
          inboundDate: v.inboundDate ? v.inboundDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'),
          warehouse: v.warehouse || '', handler: v.handler || '当前用户',
          items, status: hasDiff ? '差异入库' : '正常入库',
          creator: v.handler || '当前用户', createTime: now, updateTime: now,
        });
      });
      save([...list, ...newInbounds]);
      // 更新订单状态
      const orders = getData('purchaseOrders') || [];
      setData('purchaseOrders', orders.map(o => {
        if (orderGroups[o.orderNo]) {
          return { ...o, status: '全部入库', updateTime: now };
        }
        return o;
      }));
      // 同步写入 ioRecords（库存管理 & 扫码出库反查仓库依赖此数据）
      const ioRecords = getData('ioRecords') || [];
      const newIoRecords = [];
      newInbounds.forEach(inbound => {
        (inbound.items || []).forEach(item => {
          newIoRecords.push({
            id: genId('IO'),
            materialName: item.materialName || '',
            materialCode: item.materialCode || '',
            model: item.model || '',
            quantity: item.actualQty || 0,
            direction: '入库',
            type: '采购入库',
            warehouseName: inbound.warehouse || '',
            relatedNo: inbound.orderNo,
            handler: inbound.handler || '当前用户',
            time: now,
            remark: `采购入库 - ${inbound.inboundNo}`,
          });
        });
      });
      setData('ioRecords', [...ioRecords, ...newIoRecords]);
      message.success(`入库成功，共 ${newInbounds.length} 条入库记录`);
      setScanOpen(false);
    });
  };

  const openBarcodePrintModal = () => {
    setBarcodeForm({ materialCode: '', materialName: '', generateCount: 10 });
    setGeneratedBarcodes([]);
    setBarcodePrintOpen(true);
  };

  const handleGenerateBarcodes = () => {
    if (!barcodeForm.materialCode) { message.warning('请先选择物料'); return; }
    if (!barcodeForm.generateCount || barcodeForm.generateCount < 1) { message.warning('请输入生成数量'); return; }
    const codes = [];
    for (let i = 1; i <= barcodeForm.generateCount; i++) {
      codes.push({
        barcode: barcodeForm.materialCode + String(i).padStart(6, '0'),
        materialCode: barcodeForm.materialCode,
        materialName: barcodeForm.materialName,
      });
    }
    setGeneratedBarcodes(codes);
    message.success(`已生成 ${codes.length} 条条码`);
  };

  const handleBarcodePrint = () => {
    if (generatedBarcodes.length === 0) { message.warning('请先生成条码'); return; }
    const pw = window.open('', '_blank');
    let html = '<div style="display:flex;flex-wrap:wrap;gap:12px;padding:20px">';
    generatedBarcodes.forEach(b => {
      html += '<div style="border:1px solid #333;padding:12px 16px;text-align:center;min-width:180px">';
      html += '<div style="font-size:13px;font-weight:600;margin-bottom:4px">' + b.materialName + '</div>';
      html += '<div style="font-size:10px;color:#666;margin-bottom:6px">' + b.materialCode + '</div>';
      html += '<div style="font-size:16px;font-family:monospace;letter-spacing:2px;font-weight:500">' + b.barcode + '</div>';
      html += '</div>';
    });
    html += '</div>';
    pw.document.write('<html><head><title>物料条码打印</title><style>@media print{body{margin:0}}</style></head><body>' + html + '</body></html>');
    pw.document.close(); pw.print();
    message.success('打印中...');
  };

  const columns = [
    { title: '入库单号', dataIndex: 'inboundNo', width: 150 },
    { title: '关联订单号', dataIndex: 'orderNo', width: 150 },
    { title: '供应商名称', dataIndex: 'supplierName', width: 180 },
    { title: '入库总数量', dataIndex: 'totalQty', width: 100, render: v => v + ' 件' },
    { title: '入库日期', dataIndex: 'inboundDate', width: 120 },
    { title: '仓库', dataIndex: 'warehouse', width: 120 },
    { title: '经办人', dataIndex: 'handler', width: 80 },
    { title: '入库状态', dataIndex: 'status', width: 100, render: v => <Tag color={STATUS_COLOR[v] || 'default'}>{v}</Tag> },
    { title: '操作', width: 150, fixed: 'right', render: (_, record) => (
      <Space>
        <Button type="link" size="small" icon={<ScanOutlined />} onClick={() => { setViewRecord(record); setViewOpen(true); }}>查看明细</Button>
        <Button type="link" size="small" icon={<ExportOutlined />} onClick={() => message.info('导出功能开发中...')}>导出</Button>
      </Space>
    )},
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Input placeholder="入库单号" value={inboundNoFilter} onChange={e => setInboundNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="关联订单号" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="供应商" value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }}>
            <Select.Option value="all">全部状态</Select.Option>
            {INBOUND_STATUS.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button onClick={() => { setInboundNoFilter(''); setOrderNoFilter(''); setSupplierFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Space>
          <Button icon={<BarcodeOutlined />} onClick={openBarcodePrintModal}>物料条码打印</Button>
          <Button type="primary" icon={<ScanOutlined />} onClick={openScanModal}>扫码快速入库</Button>
        </Space>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="inboundNo" pagination={{ pageSize: 10 }} scroll={{ x: 1300 }} />

      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>扫码快速入库</span>} open={scanOpen} onCancel={() => setScanOpen(false)} width={1100} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}>
        {/* 顶部扫码区域 */}
        <div style={{ marginBottom: 16, padding: '20px 24px', background: '#f0f5ff', borderRadius: 12, border: '2px solid #adc6ff', textAlign: 'center' }}>
          <div style={{ fontSize: 14, color: '#666', marginBottom: 10 }}>
            <ScanOutlined style={{ fontSize: 20, marginRight: 6 }} />
            请直接用扫码枪扫描物料包装盒上的条码，系统自动匹配采购订单
          </div>
          <Input
            ref={scanInputRef}
            value={scanInput}
            onChange={e => setScanInput(e.target.value)}
            onKeyDown={handleScanMatch}
            placeholder="扫码枪扫描条码后按回车..."
            style={{ width: 500, fontSize: 18, height: 48, textAlign: 'center' }}
            prefix={<ScanOutlined style={{ fontSize: 22 }} />}
            autoFocus
            allowClear
          />
          <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
            待入库订单 {purchaseOrders.length} 个 · 已扫码 {scanRecords.length} 次
          </div>
        </div>

        {/* 样例数据展示 */}
        <div style={{ marginBottom: 16, padding: '12px 16px', background: '#fffbe6', borderRadius: 8, border: '1px solid #ffe58f' }}>
          <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 13, color: '#d48806' }}>📋 样例数据（以下为扫码匹配效果演示）</div>
          <Table size="small" pagination={false} dataSource={[
            { key: '1', barcode: '0001000001', materialCode: '0001', materialName: '终端主机3068', orderNo: 'CG0001', supplierName: '广东同进科技', status: '匹配成功', statusColor: 'success' },
            { key: '2', barcode: '0001000002', materialCode: '0001', materialName: '终端主机3068', orderNo: 'CG0003', supplierName: '广东同进科技', status: '匹配成功', statusColor: 'success' },
            { key: '3', barcode: '0002000001', materialCode: '0002', materialName: '疲劳算法摄像头', orderNo: 'CG0003', supplierName: '广州海康威视', status: '匹配成功', statusColor: 'success' },
            { key: '4', barcode: '0003000001', materialCode: '0003', materialName: '128g存储卡', orderNo: '-', supplierName: '-', status: '无匹配订单', statusColor: 'error' },
            { key: '5', barcode: '0001000003', materialCode: '0001', materialName: '终端主机3068', orderNo: '弹窗选择', supplierName: '多订单匹配', status: '待选择订单', statusColor: 'warning' },
          ]} rowKey="key" scroll={{ x: 900 }}
            columns={[
              { title: '条码编码', dataIndex: 'barcode', width: 140, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 500 }}>{v}</span> },
              { title: '物料编码', dataIndex: 'materialCode', width: 90 },
              { title: '物料名称', dataIndex: 'materialName', width: 140 },
              { title: '匹配订单', dataIndex: 'orderNo', width: 110, render: v => v === '-' ? <span style={{ color: '#999' }}>-</span> : <Tag color="blue">{v}</Tag> },
              { title: '供应商', dataIndex: 'supplierName', width: 120 },
              { title: '匹配结果', dataIndex: 'status', width: 110, render: (v, r) => <Tag color={r.statusColor}>{v}</Tag> },
            ]}
          />
        </div>

        {/* 扫码记录列表 */}
        {scanRecords.length > 0 && (
          <div style={{ marginBottom: 16 }}>
            <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 14 }}>扫码记录</div>
            <Table size="small" pagination={false} dataSource={scanRecords} rowKey="id" scroll={{ x: 1000 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '扫码时间', dataIndex: 'scanTime', width: 80 },
                { title: '条码编码', dataIndex: 'barcode', width: 150, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
                { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                { title: '物料名称', dataIndex: 'materialName', width: 140 },
                { title: '规格型号', dataIndex: 'model', width: 100 },
                { title: '匹配订单', dataIndex: 'orderNo', width: 120, render: v => <Tag color="blue">{v}</Tag> },
                { title: '供应商', dataIndex: 'supplierName', width: 140 },
                { title: '应入库', dataIndex: 'expectedQty', width: 70 },
                { title: '匹配结果', dataIndex: 'matchStatus', width: 90, render: v => (
                  v === '匹配成功' ? <Tag color="success" icon={<CheckCircleOutlined />}>匹配成功</Tag>
                  : <Tag color="warning" icon={<WarningOutlined />}>超收</Tag>
                )},
                { title: '操作', width: 60, render: (_, r) => (
                  <Button type="link" size="small" danger onClick={() => setScanRecords(scanRecords.filter(x => x.id !== r.id))}>删除</Button>
                )},
              ]}
            />
          </div>
        )}

        {/* 底部信息 */}
        <Form form={form} layout="vertical" requiredMark={false}>
          <Row gutter={[20, 0]}>
            <Col span={6}><Form.Item name="inboundNo" label="入库单号"><Input disabled style={{ background: '#f5f5f5' }} /></Form.Item></Col>
            <Col span={6}><Form.Item name="inboundDate" label="入库日期" rules={[{ required: true }]}><DatePicker style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={6}><Form.Item name="warehouse" label="入库仓库"><Select placeholder="请选择仓库">{warehouses.filter(w => w.status === '启用').map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}</Select></Form.Item></Col>
            <Col span={6}><Form.Item name="handler" label="经办人"><Input placeholder="默认当前用户" /></Form.Item></Col>
          </Row>
        </Form>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setScanOpen(false)}>取消</Button>
          <Button onClick={() => { setScanRecords([]); message.info('已清空'); }}>清空记录</Button>
          <Button type="primary" onClick={handleConfirmInbound} disabled={scanRecords.length === 0}>确认入库（{scanRecords.length} 件）</Button>
        </div>
      </Modal>

      {/* 多订单匹配选择弹窗 */}
      <Modal title="选择关联订单" open={orderSelectOpen} onCancel={() => { setOrderSelectOpen(false); setPendingScan(null); if (scanInputRef.current) scanInputRef.current.focus(); }} footer={null} width={700}>
        <div style={{ marginBottom: 12, color: '#666' }}>
          多个采购订单都包含该物料（{pendingScan?.materialCode}），请选择属于哪个订单：
        </div>
        <Table size="small" pagination={false} dataSource={multiMatchOrders} rowKey={r => r.order.orderNo}
          onRow={r => ({ onClick: () => handleSelectOrder(r.order.orderNo), style: { cursor: 'pointer' } })}
          columns={[
            { title: '订单编号', width: 130, render: (_, r) => r.order.orderNo },
            { title: '供应商', dataIndex: ['order', 'supplierName'], width: 180 },
            { title: '物料名称', width: 140, render: (_, r) => r.item.materialName },
            { title: '应入库数量', width: 100, render: (_, r) => r.item.purchaseQty },
            { title: '已扫码', width: 80, render: (_, r) => r.alreadyScanned },
            { title: '剩余', width: 80, render: (_, r) => <span style={{ color: r.remaining > 0 ? '#52c41a' : '#ff4d4f', fontWeight: 500 }}>{r.remaining}</span> },
          ]}
        />
      </Modal>

      <Modal title="物料条码打印" open={barcodePrintOpen} onCancel={() => setBarcodePrintOpen(false)} width={700} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}>
        <div style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={10}>
              <div style={{ marginBottom: 4, fontWeight: 500 }}><span style={{ color: 'red' }}>*</span> 选择物料</div>
              <Select value={barcodeForm.materialCode || undefined} placeholder="请选择物料" style={{ width: '100%' }} showSearch optionFilterProp="label"
                onChange={v => { const mat = materialInfos.find(m => m.code === v); setBarcodeForm({ ...barcodeForm, materialCode: v, materialName: mat?.name || '' }); setGeneratedBarcodes([]); }}>
                {materialInfos.map(m => <Select.Option key={m.code} value={m.code} label={m.name}>{m.code} - {m.name}</Select.Option>)}
              </Select>
            </Col>
            <Col span={6}>
              <div style={{ marginBottom: 4, fontWeight: 500 }}>生成数量</div>
              <InputNumber min={1} max={1000} value={barcodeForm.generateCount} onChange={v => setBarcodeForm({ ...barcodeForm, generateCount: v || 1 })} style={{ width: '100%' }} />
            </Col>
            <Col span={8}>
              <div style={{ marginBottom: 4 }}>&nbsp;</div>
              <Button type="primary" onClick={handleGenerateBarcodes} style={{ width: '100%' }}>生成条码</Button>
            </Col>
          </Row>
        </div>
        {generatedBarcodes.length > 0 && (
          <>
            <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 500 }}>已生成 {generatedBarcodes.length} 条条码</span>
              <Button type="primary" icon={<BarcodeOutlined />} onClick={handleBarcodePrint}>一键打印</Button>
            </div>
            <Table size="small" pagination={{ pageSize: 20 }} dataSource={generatedBarcodes} rowKey="barcode"
              columns={[
                { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                { title: '物料编码', dataIndex: 'materialCode', width: 120 },
                { title: '物料名称', dataIndex: 'materialName', width: 160 },
                { title: '条码编码', dataIndex: 'barcode', render: v => <span style={{ fontFamily: 'monospace', letterSpacing: 1 }}>{v}</span> },
              ]}
            />
          </>
        )}
      </Modal>

      <Modal title="入库单详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>入库单号：</b>{viewRecord.inboundNo}</div>
              <div><b>关联订单号：</b>{viewRecord.orderNo}</div>
              <div><b>供应商：</b>{viewRecord.supplierName}</div>
              <div><b>入库总数量：</b>{viewRecord.totalQty} 件</div>
              <div><b>入库日期：</b>{viewRecord.inboundDate}</div>
              <div><b>仓库：</b>{viewRecord.warehouse || '-'}</div>
              <div><b>经办人：</b>{viewRecord.handler}</div>
              <div><b>状态：</b><Tag color={STATUS_COLOR[viewRecord.status]}>{viewRecord.status}</Tag></div>
            </div>
            <Divider />
            <div style={{ fontWeight: 600, marginBottom: 8 }}>入库物料明细</div>
            <Table size="small" pagination={false} dataSource={viewRecord.items || []} rowKey="id"
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '应入库', dataIndex: 'expectedQty' },
                { title: '实际入库', dataIndex: 'actualQty' },
                { title: '条码', dataIndex: 'barcode', render: v => v || '-' },
                { title: '批次', dataIndex: 'batchNo' },
                { title: '备注', dataIndex: 'diffRemark', render: v => v || '-' },
              ]}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
