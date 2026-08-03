import { useState, useRef, useEffect } from 'react';
import { Modal, Button, Form, Select, DatePicker, Input, Table, message, Space, Tag, Row, Col } from 'antd';
import { ScanOutlined, BarcodeOutlined, CheckCircleOutlined, WarningOutlined, CopyOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import { autoGenerateInbound } from './PurchasePayOps';

const STATUS_COLOR = { '待入库': 'processing', '部分入库': 'warning', '已入库': 'success' };

const genBatchNo = () => Math.floor(10000000 + Math.random() * 90000000).toString();

// 实时计算入库单状态（与入库明细页面口径一致）
const getInboundStatus = (r) => {
  const totalExpected = (r.items || []).reduce((s, it) => s + (it.expectedQty || 0), 0);
  const totalIn = r.totalInboundQty || 0;
  if (totalExpected > 0 && totalIn >= totalExpected) return '已入库';
  if (totalIn > 0) return '部分入库';
  return '待入库';
};

/**
 * 入库操作组件（收进采购询价页使用）
 * mode: 'scan' 扫码入库 | 'barcode' 条码打印 | 'detail' 入库明细
 * order: 当前采购订单
 * onDone: 入库确认后回调（父组件刷新数据）
 */
export default function InboundOps({ order, mode, open, onClose, onDone, materialCode }) {
  const warehouses = getData('warehouses') || [];
  // 指定物料时（展开行点击入库办理），弹窗仅展示/匹配该物料
  const currentMaterialCode = materialCode || '';
  const [inbound, setInbound] = useState(null);
  const [scanRecords, setScanRecords] = useState([]);
  const [scanInput, setScanInput] = useState('');
  const [form] = Form.useForm();
  const scanInputRef = useRef(null);
  const [generatedBarcodes, setGeneratedBarcodes] = useState([]);

  // 打开时找到/补生成该订单的入库单
  useEffect(() => {
    if (!open || !order) return;
    let inboundList = getData('purchaseInbounds') || [];
    // 订单号+询价单号双重匹配，避免不同询价单出现同号订单时错配
    let rec = inboundList.find(r => r.orderNo === order.orderNo && (r.demandNo || '') === (order.demandNo || ''));
    if (!rec && order.status === '待入库') {
      rec = autoGenerateInbound(order);
      inboundList = getData('purchaseInbounds') || [];
    }
    setInbound(rec || null);
    setScanRecords([]);
    setScanInput('');
    setGeneratedBarcodes([]);
    form.resetFields();
    if (rec) {
      form.setFieldsValue({ inboundNo: rec.inboundNo, inboundDate: dayjs() });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, order]);

  const getPendingQty = (item) => (item.expectedQty || 0) - (item.inboundQty || 0);

  const isAllComplete = (record) => (record.items || []).length > 0 && (record.items || []).every(it => getPendingQty(it) <= 0);

  const extractMaterialCode = (barcode) => {
    const match = barcode.match(/^(.+?)(\d{6})$/);
    return match ? match[1] : barcode;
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

  // 扫码处理（回车 / 粘贴共用）：第三方条码不校验物料归属，直接与当前物料绑定
  const processBarcodes = (barcodes) => {
    let successCount = 0;
    let errorMessages = [];
    let overReceiveItems = [];
    barcodes.forEach(barcode => {
      if (!inbound) return;
      let item = null;
      let boundMaterialCode = '';
      if (currentMaterialCode) {
        // 已指定物料（展开行物料行进入）：扫码即绑定该物料
        item = (inbound.items || []).find(it => it.materialCode === currentMaterialCode) || null;
        boundMaterialCode = currentMaterialCode;
      } else {
        // 未指定物料（订单级进入）：从条码提取物料编码匹配订单物料
        const materialCode = extractMaterialCode(barcode);
        item = (inbound.items || []).find(it => it.materialCode === materialCode) || null;
        boundMaterialCode = materialCode;
        if (!item) {
          errorMessages.push(`物料 ${materialCode} 不属于此订单`);
          return;
        }
      }
      const alreadyScanned = scanRecords.filter(r => r.materialCode === boundMaterialCode).length;
      const pendingQty = getPendingQty(item);
      const remaining = pendingQty - alreadyScanned;
      if (remaining <= 0) {
        overReceiveItems.push({ barcode, materialCode: boundMaterialCode, item });
      } else {
        addScanRecord(barcode, boundMaterialCode, item, '匹配成功');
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
  };

  const handleScanMatch = (e) => {
    if (e.key !== 'Enter' || !scanInput.trim()) return;
    const input = scanInput.trim();
    const barcodes = input.split(/[\r\n]+/).map(s => s.trim()).filter(Boolean);
    if (barcodes.length === 0) return;
    processBarcodes(barcodes);
    setScanInput('');
    if (scanInputRef.current) scanInputRef.current.focus();
  };

  // 确认入库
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
        supplierName: inbound.supplierName || '',
        unitPrice: r.unitPrice || 0,
        warehouse: v.warehouse || '',
        scanTime: now,
      }));

      // 更新入库单
      const inboundList = getData('purchaseInbounds') || [];
      const updated = inboundList.map(r => {
        if (r.inboundNo !== inbound.inboundNo) return r;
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
          status: allComplete ? '已入库' : (totalInboundQty > 0 ? '部分入库' : '待入库'),
          updateTime: now,
        };
      });
      setData('purchaseInbounds', updated);

      // 检查是否全部入库完成 → 更新采购订单状态
      const updatedRecord = updated.find(r => r.inboundNo === inbound.inboundNo);
      const orders = getData('purchaseOrders') || [];
      let orderChanged = false;
      const newOrders = orders.map(o => {
        // 订单号+询价单号双重匹配，避免同号订单被误改状态
        if (o.orderNo !== order.orderNo || (o.demandNo || '') !== (order.demandNo || '')) return o;
        if (updatedRecord && isAllComplete(updatedRecord)) {
          orderChanged = true;
          return { ...o, status: '全部入库', updateTime: now };
        }
        return { ...o, updateTime: now };
      });
      if (orderChanged) setData('purchaseOrders', newOrders);

      // 写入 ioRecords
      const ioRecords = getData('ioRecords') || [];
      const newIoRecords = [];
      Object.entries(currentInbound).forEach(([materialCode, qty]) => {
        const item = (inbound.items || []).find(it => it.materialCode === materialCode);
        newIoRecords.push({
          id: genId('IO'),
          materialName: item?.materialName || '', materialCode, model: item?.model || '',
          quantity: qty, direction: '入库', type: '采购入库',
          warehouseName: v.warehouse || '', relatedNo: order.orderNo,
          handler: v.handler || '当前用户', time: now,
          remark: `采购入库 - ${inbound.inboundNo}`,
        });
      });
      setData('ioRecords', [...ioRecords, ...newIoRecords]);
      message.success(`入库成功，本次入库 ${scanRecords.length} 件`);
      onClose();
      onDone && onDone();
    });
  };

  // 条码生成与打印
  const handleGenerateBarcodes = () => {
    if (!inbound) return;
    const items = inbound.items || [];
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

  // 当前入库物料明细（指定物料时仅展示该物料）
  const displayItems = currentMaterialCode
    ? (inbound?.items || []).filter(it => it.materialCode === currentMaterialCode)
    : (inbound?.items || []);

  // ===== 扫码入库弹窗 =====
  if (mode === 'scan') {
    return (
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ScanOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <span>扫码入库</span>
            {inbound && <Tag color="blue" style={{ marginLeft: 8 }}>{inbound.inboundNo}</Tag>}
          </div>
        }
        open={open}
        onCancel={onClose}
        width={1100}
        footer={null}
        styles={{ header: { paddingBottom: 12, borderBottom: '1px solid #f0f0f0' }, body: { paddingTop: 20, maxHeight: '70vh', overflowY: 'auto' } }}
      >
        {inbound && (<>
          <div style={{ marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8, border: '1px solid #f0f0f0' }}>
            <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 13, color: '#1f1f1f' }}>采购入库办理</div>
            <Table
              size="small"
              pagination={false}
              dataSource={displayItems}
              rowKey="materialCode"
              scroll={{ x: 800 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '订单号', width: 120, render: () => inbound.orderNo },
                { title: '供应商', width: 150, render: () => inbound.supplierName },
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
                  processBarcodes(barcodes);
                } else {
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
              <Col span={8}><Form.Item name="inboundDate" label="入库日期" rules={[{ required: true }]}><DatePicker style={{ width: '100%' }} /></Form.Item></Col>
              <Col span={8}><Form.Item name="warehouse" label="入库仓库"><Select placeholder="请选择仓库">{warehouses.filter(w => w.status === '启用').map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}</Select></Form.Item></Col>
              <Col span={8}><Form.Item name="handler" label="经办人"><Input placeholder="默认当前用户" /></Form.Item></Col>
            </Row>
          </Form>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
            <Button onClick={onClose}>取消</Button>
            <Button onClick={() => { setScanRecords([]); message.info('已清空'); }}>清空记录</Button>
            <Button type="primary" onClick={handleConfirmInbound} disabled={scanRecords.length === 0}>确认入库（本次 {scanRecords.length} 件）</Button>
          </div>
        </>)}
      </Modal>
    );
  }

  // ===== 条码打印弹窗 =====
  if (mode === 'barcode') {
    return (
      <Modal
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <BarcodeOutlined style={{ color: '#1677ff', fontSize: 18 }} />
            <span>物料条码打印</span>
            {inbound && <Tag color="blue" style={{ marginLeft: 8 }}>{inbound.inboundNo}</Tag>}
          </div>
        }
        open={open}
        onCancel={onClose}
        width={700}
        footer={null}
        styles={{ body: { paddingTop: 20, maxHeight: '70vh', overflowY: 'auto' } }}
      >
        {inbound && (<>
          <div style={{ marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8, border: '1px solid #f0f0f0' }}>
            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              <div><span style={{ color: '#8c8c8c' }}>订单号：</span><b>{inbound.orderNo}</b></div>
              <div><span style={{ color: '#8c8c8c' }}>供应商：</span><b>{inbound.supplierName}</b></div>
              <div><span style={{ color: '#8c8c8c' }}>物料种类：</span><b>{(inbound.items || []).length}</b></div>
              <div><span style={{ color: '#8c8c8c' }}>条码总数：</span><b>{(inbound.items || []).reduce((s, it) => s + (it.expectedQty || 0), 0)}</b></div>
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
    );
  }

  // ===== 入库明细弹窗 =====
  return (
    <Modal title="入库明细" open={open} onCancel={onClose} footer={null} width={900}>
      {inbound && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
            <div><b>入库单号：</b>{inbound.inboundNo}</div>
            <div><b>关联订单号：</b>{inbound.orderNo}</div>
            <div><b>供应商：</b>{inbound.supplierName}</div>
            <div><b>入库总数：</b>{inbound.totalInboundQty || 0} 件</div>
            <div><b>入库日期：</b>{inbound.inboundDate || '-'}</div>
            <div><b>仓库：</b>{inbound.warehouse || '-'}</div>
            <div><b>经办人：</b>{inbound.handler || '-'}</div>
            <div><b>状态：</b><Tag color={STATUS_COLOR[getInboundStatus(inbound)] || 'default'}>{getInboundStatus(inbound)}</Tag></div>
          </div>

          <div style={{ fontWeight: 600, marginBottom: 8 }}>物料汇总（采购 / 已入库 / 待入库）</div>
          <Table
            size="small"
            pagination={false}
            dataSource={inbound.items || []}
            rowKey="materialCode"
            style={{ marginBottom: 20 }}
            columns={[
              { title: '序号', width: 50, render: (_, __, i) => i + 1 },
              { title: '物料编码', dataIndex: 'materialCode', width: 100 },
              { title: '物料名称', dataIndex: 'materialName', width: 150, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
              { title: '规格型号', dataIndex: 'model', width: 110, render: v => v || '-' },
              { title: '采购数量', dataIndex: 'expectedQty', width: 90, render: v => <span style={{ fontWeight: 600 }}>{v}</span> },
              { title: '已入库', dataIndex: 'inboundQty', width: 90, render: v => <span style={{ color: '#52c41a', fontWeight: 600 }}>{v || 0}</span> },
              { title: '待入库', width: 90, render: (_, r) => <span style={{ color: getPendingQty(r) > 0 ? '#faad14' : '#52c41a', fontWeight: 600 }}>{getPendingQty(r)}</span> },
            ]}
          />

          <div style={{ fontWeight: 600, marginBottom: 8 }}>逐条码入库明细（共 {(inbound.scanDetails || []).length} 条）</div>
          <Table size="small" pagination={false} dataSource={inbound.scanDetails || []} rowKey="id" scroll={{ x: 900 }}
            columns={[
              { title: '序号', width: 50, render: (_, __, i) => i + 1 },
              { title: '条码编码', dataIndex: 'barcode', width: 160, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
              { title: '物料编码', dataIndex: 'materialCode', width: 90 },
              { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
              { title: '规格型号', dataIndex: 'model', width: 110, render: v => v || '-' },
              { title: '供应商', dataIndex: 'supplierName', width: 110 },
              { title: '入库单价', dataIndex: 'unitPrice', width: 90, render: v => v ? '¥' + (v?.toFixed(2) || '0.00') : '-' },
              { title: '入库仓库', dataIndex: 'warehouse', width: 110, render: v => v || '-' },
              { title: '入库时间', dataIndex: 'scanTime', width: 150 },
            ]}
          />
        </div>
      )}
    </Modal>
  );
}
