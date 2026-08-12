import { useState, useRef, useEffect } from 'react';
import { Table, Button, Modal, Form, Select, DatePicker, Input, Card, message, Space, Tag, Divider, Row, Col, Tabs, Empty } from 'antd';
import { ScanOutlined, BarcodeOutlined, CheckCircleOutlined, WarningOutlined, EyeOutlined, CopyOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const STATUS_COLOR = { '待入库': 'processing', '已入库': 'success' };

export default function PurchaseInbound() {
  const [list, setList] = useState(getData('purchaseInbounds') || []);
  const warehouses = getData('warehouses') || [];

  // 打开页面时补偿检查 + 同步退货数量
  useEffect(() => {
    const orders = getData('purchaseOrders') || [];
    const inboundList = getData('purchaseInbounds') || [];
    let changed = false;

    // 补偿生成（订单号+询价单号双重匹配）
    const paidOrders = orders.filter(o => o.status === '待入库');
    const existingKeys = new Set(inboundList.map(r => (r.orderNo || '') + '_' + (r.demandNo || '')));
    const missing = paidOrders.filter(o => !existingKeys.has((o.orderNo || '') + '_' + (o.demandNo || '')));
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    let prefix = 'CGRK' + dayjs().format('YYYYMMDD');
    let existCount = inboundList.filter(r => r.inboundNo && r.inboundNo.startsWith(prefix)).length;

    const newRecords = missing.map(order => {
      existCount++;
      const inboundNo = prefix + String(existCount).padStart(3, '0');
      return {
        inboundNo, orderNo: order.orderNo, demandNo: order.demandNo || '',
        requestId: order.requestId || '', supplierName: order.supplierName || '',
        items: (order.items || []).filter(it => !it.voided).map(item => ({
          id: genId('IR'), materialId: item.materialId || '',
          materialCode: item.materialCode || '', materialName: item.materialName || '',
          model: item.model || '', unitPrice: item.unitPrice || 0,
          expectedQty: item.purchaseQty || 0, inboundQty: 0, returnedQty: 0,
        })),
        totalInboundQty: 0, inboundDate: '', warehouse: '', handler: '',
        status: '待入库', creator: '当前用户', createTime: now, updateTime: now,
      };
    });
    if (newRecords.length > 0) changed = true;

    let updatedList = [...inboundList, ...newRecords];
    changed = changed || newRecords.length > 0;

    if (changed) {
      setData('purchaseInbounds', updatedList);
      setList(updatedList);
      if (newRecords.length > 0) message.info(`已自动补生成 ${newRecords.length} 条待入库单`);
    }
  }, []);

  const [activeTab, setActiveTab] = useState('pending');
  const [inboundNoFilter, setInboundNoFilter] = useState('');
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');

  const [scanOpen, setScanOpen] = useState(false);
  const [scanRecord, setScanRecord] = useState(null);
  const [form] = Form.useForm();
  const [scanRecords, setScanRecords] = useState([]);
  const [scanInput, setScanInput] = useState('');
  const scanInputRef = useRef(null);

  const [barcodePrintOpen, setBarcodePrintOpen] = useState(false);
  const [barcodeRecord, setBarcodeRecord] = useState(null);
  const [generatedBarcodes, setGeneratedBarcodes] = useState([]);

  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  const save = (d) => { setList(d); setData('purchaseInbounds', d); };

  const genBatchNo = () => Math.floor(10000000 + Math.random() * 90000000).toString();

  // 计算物料的待入库数量（退货时已扣减 inboundQty，所以不需要再加 returnedQty）
  const getPendingQty = (item) => {
    return (item.expectedQty || 0) - (item.inboundQty || 0);
  };

  // 判断入库单是否全部完成
  const isAllComplete = (record) => {
    return (record.items || []).length > 0 && (record.items || []).every(it => getPendingQty(it) <= 0);
  };

  const filteredList = list.filter(r => {
    const totalPending = (r.items || []).reduce((s, it) => s + getPendingQty(it), 0);
    const totalInbound = (r.items || []).reduce((s, it) => s + (it.inboundQty || 0), 0);
    const matchTab = activeTab === 'pending' ? totalPending > 0 : totalInbound > 0;
    const matchNo = !inboundNoFilter || r.inboundNo.includes(inboundNoFilter);
    const matchOrder = !orderNoFilter || r.orderNo?.includes(orderNoFilter);
    const matchSupplier = !supplierFilter || r.supplierName?.includes(supplierFilter);
    return matchTab && matchNo && matchOrder && matchSupplier;
  });

  const extractMaterialCode = (barcode) => {
    const match = barcode.match(/^(.+?)(\d{6})$/);
    return match ? match[1] : barcode;
  };

  const openScanModal = (record) => {
    setScanRecord(record);
    setScanRecords([]);
    setScanInput('');
    form.resetFields();
    form.setFieldsValue({ inboundNo: record.inboundNo, inboundDate: dayjs() });
    setScanOpen(true);
  };

  const handleScanMatch = (e) => {
    if (e.key !== 'Enter' || !scanInput.trim()) return;
    const input = scanInput.trim();
    const barcodes = input.split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);

    if (barcodes.length > 1) {
      // 多条批量处理
      let successCount = 0;
      let errorMessages = [];
      let overReceiveItems = [];
      barcodes.forEach(barcode => {
        const materialCode = extractMaterialCode(barcode);
        if (!scanRecord) return;
        const items = scanRecord.items || [];
        const item = items.find(it => it.materialCode === materialCode);
        if (!item) {
          errorMessages.push(`物料 ${materialCode} 不属于此订单`);
          return;
        }
        const alreadyScanned = scanRecords.filter(r => r.materialCode === materialCode).length;
        const pendingQty = getPendingQty(item);
        const remaining = pendingQty - alreadyScanned;
        if (remaining <= 0) {
          overReceiveItems.push({ barcode, materialCode, item, pendingQty, alreadyScanned });
        } else {
          addScanRecord(barcode, materialCode, item, '匹配成功');
          successCount++;
        }
      });
      if (successCount > 0) message.success(`批量扫码成功 ${successCount} 条`);
      if (errorMessages.length > 0) message.warning(`${errorMessages.length} 条匹配失败`);
      if (overReceiveItems.length > 0) {
        Modal.confirm({
          title: '超收确认',
          content: `${overReceiveItems.length} 条物料已达待入库数量，是否全部超收？`,
          onOk: () => {
            overReceiveItems.forEach(r => addScanRecord(r.barcode, r.materialCode, r.item, '超收'));
            message.success(`已超收 ${overReceiveItems.length} 条`);
          },
        });
      }
    } else {
      // 单条处理
      const barcode = barcodes[0];
      const materialCode = extractMaterialCode(barcode);
      if (!scanRecord) return;
      const items = scanRecord.items || [];
      const item = items.find(it => it.materialCode === materialCode);
      if (!item) {
        message.error(`物料 ${materialCode} 不属于此订单`);
        setScanInput('');
        if (scanInputRef.current) scanInputRef.current.focus();
        return;
      }
      const alreadyScanned = scanRecords.filter(r => r.materialCode === materialCode).length;
      const pendingQty = getPendingQty(item);
      const remaining = pendingQty - alreadyScanned;
      if (remaining <= 0) {
        Modal.confirm({
          title: '超收确认',
          content: `物料 ${item.materialName} 待入库数量为 ${pendingQty}，已扫码 ${alreadyScanned} 件，是否继续超收？`,
          onOk: () => addScanRecord(barcode, materialCode, item, '超收'),
        });
      } else {
        addScanRecord(barcode, materialCode, item, '匹配成功');
      }
    }
    setScanInput('');
    if (scanInputRef.current) scanInputRef.current.focus();
  };

  const addScanRecord = (barcode, materialCode, item, matchStatus) => {
    const record = {
      id: genId('SR'), barcode, materialCode,
      materialName: item.materialName || '', model: item.model || '',
      unitPrice: item.unitPrice || 0,
      expectedQty: item.expectedQty || 0,
      inboundQty: item.inboundQty || 0,
      returnedQty: item.returnedQty || 0,
      batchNo: genBatchNo(),
      scanTime: dayjs().format('HH:mm:ss'),
      matchStatus,
    };
    setScanRecords(prev => [...prev, record]);
    message.success(`扫码成功：${item.materialName}`);
  };

  const handleConfirmInbound = () => {
    form.validateFields().then(v => {
      if (scanRecords.length === 0) { message.warning('请先扫码'); return; }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');

      // 按物料汇总本次扫码数量
      const currentInbound = {};
      scanRecords.forEach(r => {
        currentInbound[r.materialCode] = (currentInbound[r.materialCode] || 0) + 1;
      });

      // 构建本次扫码明细（逐条）
      const newScanDetails = scanRecords.map(r => ({
        id: genId('SD'),
        materialCode: r.materialCode,
        materialName: r.materialName || '',
        barcode: r.barcode,
        model: r.model || '',
        supplierName: scanRecord.supplierName || '',
        unitPrice: r.unitPrice || 0,
        warehouse: v.warehouse || '',
        scanTime: now,
      }));

      // 更新入库单
      const updated = list.map(r => {
        if (r.inboundNo !== scanRecord.inboundNo) return r;
        const items = (r.items || []).map(it => {
          const currentQty = currentInbound[it.materialCode] || 0;
          return { ...it, inboundQty: (it.inboundQty || 0) + currentQty };
        });
        const totalInboundQty = items.reduce((s, it) => s + (it.inboundQty || 0), 0);
        const allComplete = items.every(it => getPendingQty(it) <= 0);
        return {
          ...r, items, totalInboundQty,
          scanDetails: [...(r.scanDetails || []), ...newScanDetails],
          inboundDate: v.inboundDate ? v.inboundDate.format('YYYY-MM-DD') : dayjs().format('YYYY-MM-DD'),
          warehouse: v.warehouse || r.warehouse || '',
          handler: v.handler || '当前用户',
          status: allComplete ? '已入库' : '待入库',
          updateTime: now,
        };
      });
      save(updated);

      // 检查是否全部入库完成
      const updatedRecord = updated.find(r => r.inboundNo === scanRecord.inboundNo);
      if (updatedRecord && isAllComplete(updatedRecord)) {
        // 更新采购订单状态
        const orders = getData('purchaseOrders') || [];
        setData('purchaseOrders', orders.map(o => {
          if (o.orderNo === scanRecord.orderNo) return { ...o, status: '全部入库', updateTime: now };
          return o;
        }));
      }

      // 写入 ioRecords
      const ioRecords = getData('ioRecords') || [];
      const newIoRecords = [];
      Object.entries(currentInbound).forEach(([materialCode, qty]) => {
        const item = (scanRecord.items || []).find(it => it.materialCode === materialCode);
        newIoRecords.push({
          id: genId('IO'),
          materialName: item?.materialName || '', materialCode, model: item?.model || '',
          quantity: qty, direction: '入库', type: '采购入库',
          warehouseName: v.warehouse || '', relatedNo: scanRecord.orderNo,
          handler: v.handler || '当前用户', time: now,
          remark: `采购入库 - ${scanRecord.inboundNo}`,
        });
      });
      setData('ioRecords', [...ioRecords, ...newIoRecords]);
      message.success(`入库成功，本次入库 ${scanRecords.length} 件`);
      setScanOpen(false);
    });
  };

  // 条码打印
  const openBarcodePrintModal = (record) => {
    setBarcodeRecord(record);
    setGeneratedBarcodes([]);
    setBarcodePrintOpen(true);
  };

  const handleGenerateBarcodes = () => {
    if (!barcodeRecord) return;
    const items = barcodeRecord.items || [];
    if (items.length === 0) { message.warning('该订单无物料'); return; }
    const codes = [];
    items.forEach(item => {
      const count = item.expectedQty || 1;
      for (let i = 1; i <= count; i++) {
        codes.push({
          barcode: item.materialCode + String(i).padStart(6, '0'),
          materialCode: item.materialCode,
          materialName: item.materialName || '',
        });
      }
    });
    setGeneratedBarcodes(codes);
    message.success(`已生成 ${codes.length} 条条码，共 ${items.length} 种物料`);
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

  // 物料摘要渲染
  const renderMaterialSummary = (items) => {
    if (!items || items.length === 0) return '-';
    const shown = items.slice(0, 3);
    const rest = items.length - 3;
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {shown.map(it => (
          <Tag key={it.materialCode} style={{ margin: 0, borderRadius: 4, fontSize: 12 }}>
            {it.materialName}×{it.expectedQty || 0}
          </Tag>
        ))}
        {rest > 0 && <span style={{ color: '#8c8c8c', fontSize: 12, lineHeight: '22px' }}>...共{items.length}种</span>}
      </div>
    );
  };

  // 待入库列
  const pendingColumns = [
    { title: '入库单号', dataIndex: 'inboundNo', width: 180, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{v}</span> },
    { title: '关联订单号', dataIndex: 'orderNo', width: 130, render: v => <Tag color="blue">{v}</Tag> },
    { title: '供应商名称', dataIndex: 'supplierName', width: 130 },
    { title: '采购物料', width: 280, render: (_, r) => renderMaterialSummary(r.items) },
    { title: '采购总数', width: 80, render: (_, r) => (r.items || []).reduce((s, it) => s + (it.expectedQty || 0), 0) + ' 件' },
    { title: '已入库', width: 80, render: (_, r) => <span style={{ color: '#52c41a', fontWeight: 600 }}>{(r.items || []).reduce((s, it) => s + (it.inboundQty || 0), 0)}</span> },
    { title: '待入库', width: 80, render: (_, r) => <span style={{ color: '#faad14', fontWeight: 600 }}>{(r.items || []).reduce((s, it) => s + getPendingQty(it), 0)}</span> },
    { title: '创建时间', dataIndex: 'createTime', width: 160 },
    { title: '操作', width: 220, fixed: 'right', render: (_, record) => (
      <Space>
        <Button type="primary" size="small" icon={<ScanOutlined />} onClick={() => openScanModal(record)}>扫码入库</Button>
        <Button size="small" icon={<BarcodeOutlined />} onClick={() => openBarcodePrintModal(record)}>条码打印</Button>
      </Space>
    )},
  ];

  // 已入库列
  const completedColumns = [
    { title: '入库单号', dataIndex: 'inboundNo', width: 180, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{v}</span> },
    { title: '关联订单号', dataIndex: 'orderNo', width: 130, render: v => <Tag color="blue">{v}</Tag> },
    { title: '供应商名称', dataIndex: 'supplierName', width: 130 },
    { title: '采购物料', width: 280, render: (_, r) => renderMaterialSummary(r.items) },
    { title: '采购总数', width: 80, render: (_, r) => (r.items || []).reduce((s, it) => s + (it.expectedQty || 0), 0) },
    { title: '已入库', width: 80, render: (_, r) => <span style={{ color: '#52c41a', fontWeight: 600 }}>{(r.items || []).reduce((s, it) => s + (it.inboundQty || 0), 0)}</span> },
    { title: '待入库', width: 80, render: (_, r) => {
      const pending = (r.items || []).reduce((s, it) => s + getPendingQty(it), 0);
      return <span style={{ color: pending > 0 ? '#faad14' : '#52c41a', fontWeight: 600 }}>{pending}</span>;
    }},
    { title: '入库日期', dataIndex: 'inboundDate', width: 110 },
    { title: '经办人', dataIndex: 'handler', width: 80 },
    { title: '操作', width: 180, fixed: 'right', render: (_, record) => {
      const pending = (record.items || []).reduce((s, it) => s + getPendingQty(it), 0);
      return (
        <Space>
          {pending > 0 && <Button type="primary" size="small" icon={<ScanOutlined />} onClick={() => openScanModal(record)}>继续入库</Button>}
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => { setViewRecord(record); setViewOpen(true); }}>查看明细</Button>
        </Space>
      );
    }},
  ];

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'pending', label: '待入库' },
        { key: 'completed', label: '已入库' },
      ]} />

      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Input placeholder="入库单号" value={inboundNoFilter} onChange={e => setInboundNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="关联订单号" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="供应商" value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Button onClick={() => { setInboundNoFilter(''); setOrderNoFilter(''); setSupplierFilter(''); }}>重置</Button>
        </Space>
      </div>

      <Table
        columns={activeTab === 'pending' ? pendingColumns : completedColumns}
        dataSource={filteredList}
        rowKey="inboundNo"
        pagination={{ pageSize: 10 }}
        scroll={{ x: 1300 }}
        expandable={{
          expandedRowRender: (record) => (
            <div style={{ padding: '8px 8px 8px 48px' }}>
              <Table
                size="small"
                pagination={false}
                dataSource={record.items || []}
                rowKey="materialCode"
                columns={[
                  { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                  { title: '物料名称', dataIndex: 'materialName', width: 150, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                  { title: '规格型号', dataIndex: 'model', width: 120, render: v => v || '-' },
                  { title: '采购数量', dataIndex: 'expectedQty', width: 80, render: v => <span style={{ fontWeight: 600 }}>{v}</span> },
                  { title: '已入库', dataIndex: 'inboundQty', width: 70, render: v => <span style={{ color: '#52c41a' }}>{v || 0}</span> },
                  { title: '待入库', width: 70, render: (_, r) => <span style={{ color: getPendingQty(r) > 0 ? '#faad14' : '#52c41a', fontWeight: 600 }}>{getPendingQty(r)}</span> },
                  { title: '单价', dataIndex: 'unitPrice', width: 90, render: v => v ? '¥' + (v?.toFixed(2) || '0.00') : '-' },
                ]}
              />
            </div>
          ),
          rowExpandable: (record) => (record.items || []).length > 0,
        }}
        locale={{
          emptyText: activeTab === 'pending'
            ? <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无待入库单" style={{ padding: '40px 0' }} />
            : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="暂无已入库记录" style={{ padding: '40px 0' }} />
        }}
      />

      {/* 扫码入库弹窗 */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ScanOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <span>扫码入库</span>
            {scanRecord && <Tag color="blue" style={{ marginLeft: 8 }}>{scanRecord.inboundNo}</Tag>}
          </div>
        }
        open={scanOpen}
        onCancel={() => setScanOpen(false)}
        width={1100}
        footer={null}
        styles={{ header: { paddingBottom: 12, borderBottom: '1px solid #f0f0f0' }, body: { paddingTop: 20, maxHeight: '70vh', overflowY: 'auto' } }}
      >
        {scanRecord && (<>
          <div style={{ marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8, border: '1px solid #f0f0f0' }}>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', marginBottom: 12 }}>
              <div><span style={{ color: '#8c8c8c' }}>订单号：</span><b>{scanRecord.orderNo}</b></div>
              <div><span style={{ color: '#8c8c8c' }}>供应商：</span><b>{scanRecord.supplierName}</b></div>
              <div><span style={{ color: '#8c8c8c' }}>物料种类：</span><b>{(scanRecord.items || []).length}</b></div>
            </div>
            <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 13, color: '#1f1f1f' }}>采购物料明细</div>
            <Table
              size="small"
              pagination={false}
              dataSource={scanRecord.items || []}
              rowKey="materialCode"
              scroll={{ x: 800 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                { title: '物料名称', dataIndex: 'materialName', width: 130, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                { title: '规格型号', dataIndex: 'model', width: 100, render: v => v || '-' },
                { title: '采购数量', dataIndex: 'expectedQty', width: 80, render: v => <span style={{ fontWeight: 600 }}>{v}</span> },
                { title: '已入库', dataIndex: 'inboundQty', width: 70, render: v => <span style={{ color: '#52c41a' }}>{v || 0}</span> },
                { title: '待入库', width: 70, render: (_, r) => <span style={{ color: getPendingQty(r) > 0 ? '#faad14' : '#52c41a', fontWeight: 600 }}>{getPendingQty(r)}</span> },
                { title: '本次入库', width: 80, render: (_, r) => {
                  const scanned = scanRecords.filter(s => s.materialCode === r.materialCode).length;
                  return <span style={{ color: '#1677ff', fontWeight: 600 }}>{scanned}</span>;
                }},
                { title: '单价', dataIndex: 'unitPrice', width: 80, render: v => v ? '¥' + (v?.toFixed(2) || '0.00') : '-' },
              ]}
            />
          </div>

          <div style={{ marginBottom: 16, padding: '20px 24px', background: '#f0f5ff', borderRadius: 12, border: '2px solid #adc6ff', textAlign: 'center' }}>
            <div style={{ fontSize: 14, color: '#666', marginBottom: 10 }}>
              <ScanOutlined style={{ fontSize: 20, marginRight: 6 }} />
              请用扫码枪扫描物料条码，系统自动匹配此订单物料
            </div>
            <Input
              ref={scanInputRef}
              value={scanInput}
              onChange={e => setScanInput(e.target.value)}
              onKeyDown={handleScanMatch}
              onPaste={(e) => {
                e.preventDefault();
                const text = e.clipboardData.getData('text');
                if (!text) return;
                const barcodes = text.split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
                if (barcodes.length === 0) return;

                if (barcodes.length > 1) {
                  let successCount = 0;
                  let errorMessages = [];
                  let overReceiveItems = [];
                  barcodes.forEach(barcode => {
                    const materialCode = extractMaterialCode(barcode);
                    if (!scanRecord) return;
                    const items = scanRecord.items || [];
                    const item = items.find(it => it.materialCode === materialCode);
                    if (!item) {
                      errorMessages.push(`物料 ${materialCode} 不属于此订单`);
                      return;
                    }
                    const alreadyScanned = scanRecords.filter(r => r.materialCode === materialCode).length;
                    const pendingQty = getPendingQty(item);
                    const remaining = pendingQty - alreadyScanned;
                    if (remaining <= 0) {
                      overReceiveItems.push({ barcode, materialCode, item });
                    } else {
                      addScanRecord(barcode, materialCode, item, '匹配成功');
                      successCount++;
                    }
                  });
                  if (successCount > 0) message.success(`粘贴批量扫码成功 ${successCount} 条`);
                  if (errorMessages.length > 0) message.warning(`${errorMessages.length} 条匹配失败`);
                  if (overReceiveItems.length > 0) {
                    Modal.confirm({
                      title: '超收确认',
                      content: `${overReceiveItems.length} 条物料已达待入库数量，是否全部超收？`,
                      onOk: () => {
                        overReceiveItems.forEach(r => addScanRecord(r.barcode, r.materialCode, r.item, '超收'));
                        message.success(`已超收 ${overReceiveItems.length} 条`);
                      },
                    });
                  }
                } else {
                  // 单条粘贴，走正常流程
                  setScanInput(barcodes[0]);
                  setTimeout(() => {
                    if (scanInputRef.current) {
                      scanInputRef.current.focus();
                      scanInputRef.current.select();
                    }
                  }, 0);
                }
              }}
              placeholder="扫码枪扫描条码后按回车，或粘贴多条条码自动批量入库..."
              style={{ width: 500, fontSize: 16, height: 48, textAlign: 'center' }}
              prefix={<ScanOutlined style={{ fontSize: 22 }} />}
              autoFocus
              allowClear
            />
            <div style={{ marginTop: 8, fontSize: 12, color: '#999' }}>
              本次扫码 {scanRecords.length} 次
            </div>
          </div>

          {scanRecords.length > 0 && (
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontWeight: 600, marginBottom: 8, fontSize: 14 }}>扫码记录</div>
              <Table size="small" pagination={false} dataSource={scanRecords} rowKey="id" scroll={{ x: 800 }}
                columns={[
                  { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                  { title: '扫码时间', dataIndex: 'scanTime', width: 80 },
                  { title: '条码编码', dataIndex: 'barcode', width: 150, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
                  { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                  { title: '物料名称', dataIndex: 'materialName', width: 140 },
                  { title: '规格型号', dataIndex: 'model', width: 100 },
                  { title: '匹配状态', dataIndex: 'matchStatus', width: 90, render: v => (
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
            <Button type="primary" onClick={handleConfirmInbound} disabled={scanRecords.length === 0}>确认入库（本次 {scanRecords.length} 件）</Button>
          </div>
        </>)}
      </Modal>

      {/* 条码打印弹窗 */}
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarcodeOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <span>物料条码打印</span>
            {barcodeRecord && <Tag color="blue" style={{ marginLeft: 8 }}>{barcodeRecord.inboundNo}</Tag>}
          </div>
        }
        open={barcodePrintOpen}
        onCancel={() => setBarcodePrintOpen(false)}
        width={700}
        footer={null}
        styles={{ body: { paddingTop: 20, maxHeight: '70vh', overflowY: 'auto' } }}
      >
        {barcodeRecord && (<>
          <div style={{ marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8, border: '1px solid #f0f0f0' }}>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              <div><span style={{ color: '#8c8c8c' }}>订单号：</span><b>{barcodeRecord.orderNo}</b></div>
              <div><span style={{ color: '#8c8c8c' }}>供应商：</span><b>{barcodeRecord.supplierName}</b></div>
              <div><span style={{ color: '#8c8c8c' }}>物料种类：</span><b>{(barcodeRecord.items || []).length}</b></div>
              <div><span style={{ color: '#8c8c8c' }}>条码总数：</span><b>{(barcodeRecord.items || []).reduce((s, it) => s + (it.expectedQty || 0), 0)}</b></div>
            </div>
          </div>
          <div style={{ marginBottom: 16 }}>
            <Button type="primary" icon={<BarcodeOutlined />} onClick={handleGenerateBarcodes} block size="large">一键生成全部条码</Button>
          </div>
          {generatedBarcodes.length > 0 && (
            <>
              <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontWeight: 500 }}>已生成 {generatedBarcodes.length} 条条码</span>
                <Space>
                  <Button icon={<CopyOutlined />} onClick={() => {
                    const text = generatedBarcodes.map(b => b.barcode).join('\n');
                    navigator.clipboard.writeText(text).then(() => {
                      message.success(`已复制 ${generatedBarcodes.length} 条条码编码，可粘贴到扫码框快速入库`);
                    }).catch(() => {
                      // 兜底方案
                      const textarea = document.createElement('textarea');
                      textarea.value = text;
                      document.body.appendChild(textarea);
                      textarea.select();
                      document.execCommand('copy');
                      document.body.removeChild(textarea);
                      message.success(`已复制 ${generatedBarcodes.length} 条条码编码`);
                    });
                  }}>一键复制</Button>
                  <Button type="primary" icon={<BarcodeOutlined />} onClick={handleBarcodePrint}>一键打印</Button>
                </Space>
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
        </>)}
      </Modal>

      {/* 入库单详情弹窗 */}
      <Modal title="入库单详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>入库单号：</b>{viewRecord.inboundNo}</div>
              <div><b>关联订单号：</b>{viewRecord.orderNo}</div>
              <div><b>供应商：</b>{viewRecord.supplierName}</div>
              <div><b>入库总数：</b>{viewRecord.totalInboundQty || 0} 件</div>
              <div><b>入库日期：</b>{viewRecord.inboundDate || '-'}</div>
              <div><b>仓库：</b>{viewRecord.warehouse || '-'}</div>
              <div><b>经办人：</b>{viewRecord.handler || '-'}</div>
              <div><b>状态：</b><Tag color={STATUS_COLOR[viewRecord.status] || 'default'}>{viewRecord.status}</Tag></div>
            </div>
            <Divider />
            <div style={{ fontWeight: 600, marginBottom: 8 }}>入库物料明细（共 {(viewRecord.scanDetails || []).length} 条）</div>
            <Table size="small" pagination={false} dataSource={viewRecord.scanDetails || []} rowKey="id" scroll={{ x: 900 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                { title: '条码编码', dataIndex: 'barcode', width: 160, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
                { title: '规格型号', dataIndex: 'model', width: 110, render: v => v || '-' },
                { title: '供应商', dataIndex: 'supplierName', width: 110 },
                { title: '入库单价', dataIndex: 'unitPrice', width: 90, render: v => v ? '¥' + (v?.toFixed(2) || '0.00') : '-' },
                { title: '入库仓库', dataIndex: 'warehouse', width: 110, render: v => v || '-' },
              ]}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
