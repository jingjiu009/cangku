import { useState, useRef } from 'react';
import { Table, Card, Input, InputNumber, Button, Modal, Select, Tabs, DatePicker, Radio, Tag, message, Row, Col } from 'antd';
import { SearchOutlined, UploadOutlined, ScanOutlined, CheckCircleOutlined, WarningOutlined, BarcodeOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

export default function IOProcessQueue() {
  const [activeTab, setActiveTab] = useState('pending');
  const [list, setList] = useState(getData('ioProcessQueue') || []);
  const warehouses = getData('warehouses') || [];

  // 搜索
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');
  const [dateRange, setDateRange] = useState(null);

  const save = (d) => { setList(d); setData('ioProcessQueue', d); };

  // 过滤
  const filteredList = list.filter(r => {
    const matchTab = activeTab === 'pending' ? r.status === '待处理' : r.status === '已处理';
    const matchOrder = !orderNoFilter || r.orderNo.includes(orderNoFilter);
    const matchDir = !directionFilter || r.direction === directionFilter;
    const matchDate = !dateRange || dayjs(r.applyTime).isBetween(dateRange[0], dateRange[1], 'day', '[]');
    return matchTab && matchOrder && matchDir && matchDate;
  });

  const pendingCount = list.filter(r => r.status === '待处理').length;
  const doneCount = list.filter(r => r.status === '已处理').length;

  // ========== 出库办理弹窗 ==========
  const [outModalOpen, setOutModalOpen] = useState(false);
  const [outRecord, setOutRecord] = useState(null);
  const [outItems, setOutItems] = useState([]);
  const [confirmOutbound, setConfirmOutbound] = useState(false);
  const [outboundTime, setOutboundTime] = useState(null);
  const [scanInput, setScanInput] = useState('');
  const [scanLogs, setScanLogs] = useState([]);
  const scanInputRef = useRef(null);

  const handleOutProcess = (record) => {
    setOutRecord(record);
    setOutItems((record.items || []).map(i => ({ ...i, scannedQty: 0 })));
    setConfirmOutbound(false);
    setOutboundTime(null);
    setScanInput('');
    setScanLogs([]);
    setOutModalOpen(true);
  };

  // 从条码提取物料编码（条码格式：物料编码+6位序号）
  const extractMaterialCode = (barcode) => {
    const match = barcode.match(/^(.+?)(\d{6})$/);
    return match ? match[1] : barcode;
  };

  // 扫码匹配
  const handleScanOut = (e) => {
    if (e.key !== 'Enter' || !scanInput.trim()) return;
    const barcode = scanInput.trim();
    const materialCode = extractMaterialCode(barcode);
    const idx = outItems.findIndex(i => i.materialCode === materialCode);
    if (idx === -1) {
      setScanLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, status: 'error', msg: '不在申领清单中' }]);
      message.error('该物料不在申领清单中');
    } else {
      const item = outItems[idx];
      const newScanned = (item.scannedQty || 0) + 1;
      const requestQty = item.requestQty || 0;
      if (newScanned > requestQty) {
        setScanLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: item.materialName, status: 'warning', msg: `超领：已扫${newScanned}，申领${requestQty}` }]);
        message.warning(`${item.materialName} 已超领（已扫${newScanned}，申领${requestQty}）`);
      } else {
        setScanLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: item.materialName, status: 'success', msg: `匹配成功（${newScanned}/${requestQty}）` }]);
        message.success(`${item.materialName} 扫码成功（${newScanned}/${requestQty}）`);
      }
      const newItems = [...outItems];
      newItems[idx] = { ...item, scannedQty: newScanned };
      setOutItems(newItems);
    }
    setScanInput('');
    if (scanInputRef.current) scanInputRef.current.focus();
  };

  const handleOutItemChange = (index, field, value) => {
    const newItems = [...outItems];
    newItems[index] = { ...newItems[index], [field]: value };
    setOutItems(newItems);
  };

  const handleOutSubmit = () => {
    if (!confirmOutbound) { message.warning('请确认出库'); return; }
    if (!outboundTime) { message.warning('请选择出库时间'); return; }

    const isOtherIO = outRecord.source === '其它出入库';

    const newList = list.map(r => {
      if (r.id === outRecord.id) {
        return {
          ...r,
          status: '已处理',
          processTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          processor: '当前操作员',
          items: outItems,
          extra: { ...r.extra, confirmOutbound: true, outboundTime: outboundTime.format('YYYY-MM-DD HH:mm:ss') },
        };
      }
      return r;
    });
    save(newList);

    // 写入 ioRecords 出库记录
    const ioRecords = getData('ioRecords') || [];
    const newIoRecords = outItems.filter(i => (isOtherIO ? (i.processQty || 0) : (i.outboundQty || 0)) > 0).map(item => ({
      id: genId('IO'),
      materialName: item.materialName,
      materialCode: item.materialCode,
      model: item.model,
      quantity: isOtherIO ? (item.processQty || 0) : (item.outboundQty || 0),
      direction: '出库',
      type: outRecord.type,
      warehouseName: item.warehouseName || outRecord.warehouseName || '',
      relatedNo: outRecord.orderNo,
      handler: '当前操作员',
      time: outboundTime.format('YYYY-MM-DD HH:mm:ss'),
      remark: `${outRecord.type} - ${outRecord.extra?.productName || ''}`,
    }));
    setData('ioRecords', [...ioRecords, ...newIoRecords]);

    message.success('出库办理成功');
    setOutModalOpen(false);
  };

  // ========== 入库办理弹窗 ==========
  const [inModalOpen, setInModalOpen] = useState(false);
  const [inRecord, setInRecord] = useState(null);
  const [productCode, setProductCode] = useState('');
  const [inboundWarehouse, setInboundWarehouse] = useState('');
  const [inScanInput, setInScanInput] = useState('');
  const [inScanLogs, setInScanLogs] = useState([]);
  const [inScannedQty, setInScannedQty] = useState(0);
  const [generatedProductBarcode, setGeneratedProductBarcode] = useState('');
  const [barcodePrinted, setBarcodePrinted] = useState(false);
  const inScanInputRef = useRef(null);

  const handleInProcess = (record) => {
    setInRecord(record);
    setProductCode('');
    setInboundWarehouse('');
    setInScanInput('');
    setInScanLogs([]);
    setInScannedQty(0);
    // 自动生成成品条码
    const barcode = 'CP' + dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    setGeneratedProductBarcode(barcode);
    setBarcodePrinted(false);
    setInModalOpen(true);
  };

  // 打印成品条码
  const handlePrintBarcode = () => {
    if (!generatedProductBarcode) { message.warning('暂无可打印条码'); return; }
    const productName = inRecord.extra?.productName || inRecord.type || '成品';
    const pw = window.open('', '_blank');
    let html = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif">';
    html += '<div style="border:2px solid #333;padding:20px 30px;text-align:center;min-width:260px">';
    html += '<div style="font-size:15px;font-weight:600;margin-bottom:8px">' + productName + '</div>';
    html += '<div style="font-size:11px;color:#666;margin-bottom:10px">' + inRecord.orderNo + '</div>';
    html += '<div style="font-size:22px;font-family:monospace;letter-spacing:3px;font-weight:600">' + generatedProductBarcode + '</div>';
    html += '<div style="margin-top:10px;font-size:10px;color:#999">组装人：' + (inRecord.extra?.assembler || '-') + ' | 数量：' + (inRecord.quantity || 1) + '</div>';
    html += '</div></div>';
    pw.document.write('<html><head><title>成品条码打印</title><style>@media print{body{margin:0}}</style></head><body>' + html + '</body></html>');
    pw.document.close();
    pw.document.body.style.margin = '0';
    setTimeout(() => { pw.print(); }, 300);
    setBarcodePrinted(true);
    message.success('条码已生成，请打印后贴到成品上');
  };

  // 入库扫码确认
  const handleInScan = (e) => {
    if (e.key !== 'Enter' || !inScanInput.trim()) return;
    const barcode = inScanInput.trim();
    const expectedQty = inRecord.quantity || inRecord.extra?.assemblyQty || 1;

    if (barcode === generatedProductBarcode) {
      const newScanned = inScannedQty + 1;
      if (newScanned > expectedQty) {
        setInScanLogs(prev => [...prev, { id: Date.now(), barcode, status: 'warning', msg: `超扫：已扫${newScanned}，应入${expectedQty}` }]);
        message.warning(`已超扫（已扫${newScanned}，应入${expectedQty}）`);
      } else {
        setProductCode(barcode);
        setInScanLogs(prev => [...prev, { id: Date.now(), barcode, status: 'success', msg: `扫码入库成功（${newScanned}/${expectedQty}）` }]);
        message.success(`扫码成功（${newScanned}/${expectedQty}）`);
      }
      setInScannedQty(newScanned);
    } else {
      setInScanLogs(prev => [...prev, { id: Date.now(), barcode, status: 'error', msg: '条码不匹配，请扫描刚打印的成品条码' }]);
      message.error('条码不匹配，请扫描刚打印的成品条码');
    }
    setInScanInput('');
    if (inScanInputRef.current) inScanInputRef.current.focus();
  };

  const handleInSubmit = () => {
    const isOtherIO = inRecord.source === '其它出入库';
    const finalCode = productCode || generatedProductBarcode;
    if (!isOtherIO && !finalCode) { message.warning('请先打印条码并扫码确认'); return; }
    const wh = inboundWarehouse || inRecord.warehouseName;
    if (!wh) { message.warning('请选择入库仓库'); return; }

    const newList = list.map(r => {
      if (r.id === inRecord.id) {
        return {
          ...r,
          status: '已处理',
          processTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          processor: '当前操作员',
          extra: { ...r.extra, productCode: finalCode, inboundWarehouse: wh, scannedQty: inScannedQty },
        };
      }
      return r;
    });
    save(newList);

    // 写入 ioRecords 入库记录
    const ioRecords = getData('ioRecords') || [];
    const totalQty = inRecord.items ? inRecord.items.reduce((sum, i) => sum + (isOtherIO ? (i.processQty || 0) : (i.assemblyQty || 0)), 0) : inRecord.quantity;
    const newIoRecord = {
      id: genId('IO'),
      materialName: inRecord.extra?.productName || inRecord.type,
      materialCode: finalCode || inRecord.orderNo,
      model: '',
      quantity: isOtherIO ? totalQty : inRecord.quantity,
      direction: '入库',
      type: inRecord.type,
      warehouseName: wh,
      relatedNo: inRecord.orderNo,
      handler: '当前操作员',
      time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      remark: `${inRecord.type} - ${inRecord.extra?.productName || ''}`,
    };
    setData('ioRecords', [...ioRecords, newIoRecord]);

    message.success('入库办理成功');
    setInModalOpen(false);
  };

  // ========== 查看弹窗 ==========
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);
  const handleView = (record) => { setViewRecord(record); setViewModalOpen(true); };

  // ========== 快捷扫码出库 ==========
  const materialInfos = getData('materialInfos') || [];
  const [qsOutOpen, setQsOutOpen] = useState(false);
  const [qsOutScanInput, setQsOutScanInput] = useState('');
  const [qsOutItems, setQsOutItems] = useState([]);
  const [qsOutLogs, setQsOutLogs] = useState([]);
  const [qsOutType, setQsOutType] = useState('销售出库');
  const qsOutScanRef = useRef(null);

  const openQuickScanOut = () => {
    setQsOutScanInput(''); setQsOutItems([]); setQsOutLogs([]); setQsOutType('销售出库'); setQsOutOpen(true);
  };

  // 从入库记录中查找条码对应的仓库
  const findInboundWarehouse = (barcode) => {
    const ioRecords = getData('ioRecords') || [];
    const materialCode = extractMaterialCode(barcode);
    // 查找该物料最近的入库记录，获取仓库
    const inboundRecord = ioRecords.filter(r => r.direction === '入库' && r.materialCode === materialCode).pop();
    return inboundRecord?.warehouseName || '';
  };

  const handleQsOutScan = (e) => {
    if (e.key !== 'Enter' || !qsOutScanInput.trim()) return;
    const barcode = qsOutScanInput.trim();
    const materialCode = extractMaterialCode(barcode);
    const mat = materialInfos.find(m => m.code === materialCode);
    if (!mat) {
      setQsOutLogs(prev => [...prev, { id: Date.now(), barcode, status: 'error', msg: '未找到该物料' }]);
      message.error('未找到该物料编码：' + materialCode);
    } else {
      const warehouse = findInboundWarehouse(barcode);
      const existIdx = qsOutItems.findIndex(i => i.materialCode === materialCode);
      if (existIdx >= 0) {
        const newItems = [...qsOutItems];
        newItems[existIdx] = { ...newItems[existIdx], qty: newItems[existIdx].qty + 1, barcodes: [...newItems[existIdx].barcodes, barcode] };
        setQsOutItems(newItems);
        setQsOutLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: mat.name, status: 'success', msg: `${mat.name} 数量+1（当前${newItems[existIdx].qty}）` }]);
      } else {
        setQsOutItems([...qsOutItems, { id: genId('QS'), materialName: mat.name, materialCode: mat.code, model: mat.model || '-', unit: mat.unit || '个', qty: 1, barcodes: [barcode], warehouseName: warehouse }]);
        setQsOutLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: mat.name, status: 'success', msg: `${mat.name} 已添加${warehouse ? '（' + warehouse + '）' : '（未找到入库仓库）'}` }]);
      }
      message.success(`${mat.name} 扫码成功${warehouse ? ' → ' + warehouse : ''}`);
    }
    setQsOutScanInput('');
    if (qsOutScanRef.current) qsOutScanRef.current.focus();
  };

  const handleQsOutConfirm = () => {
    if (qsOutItems.length === 0) { message.warning('请先扫码'); return; }
    const noWarehouse = qsOutItems.filter(i => !i.warehouseName);
    if (noWarehouse.length > 0) { message.warning(`${noWarehouse.length} 种物料未找到入库仓库记录，请确认`); return; }
    const ioRecords = getData('ioRecords') || [];
    const newRecords = qsOutItems.map(item => ({
      id: genId('IO'), materialName: item.materialName, materialCode: item.materialCode,
      model: item.model, quantity: item.qty, direction: '出库', type: qsOutType,
      warehouseName: item.warehouseName, relatedNo: '', handler: '当前操作员',
      time: dayjs().format('YYYY-MM-DD HH:mm:ss'), remark: `快捷扫码出库 - ${qsOutType}`,
    }));
    setData('ioRecords', [...ioRecords, ...newRecords]);
    message.success(`出库成功，共 ${qsOutItems.length} 种物料`);
    setQsOutOpen(false);
  };

  // ========== 快捷扫码入库 ==========
  const [qsInOpen, setQsInOpen] = useState(false);
  const [qsInScanInput, setQsInScanInput] = useState('');
  const [qsInItems, setQsInItems] = useState([]);
  const [qsInLogs, setQsInLogs] = useState([]);
  const [qsInWarehouse, setQsInWarehouse] = useState('');
  const [qsInType, setQsInType] = useState('退货入库');
  const qsInScanRef = useRef(null);

  const openQuickScanIn = () => {
    setQsInScanInput(''); setQsInItems([]); setQsInLogs([]); setQsInWarehouse(''); setQsInType('退货入库'); setQsInOpen(true);
  };

  const handleQsInScan = (e) => {
    if (e.key !== 'Enter' || !qsInScanInput.trim()) return;
    const barcode = qsInScanInput.trim();
    const materialCode = extractMaterialCode(barcode);
    const mat = materialInfos.find(m => m.code === materialCode);
    if (!mat) {
      setQsInLogs(prev => [...prev, { id: Date.now(), barcode, status: 'error', msg: '未找到该物料' }]);
      message.error('未找到该物料编码：' + materialCode);
    } else {
      const existIdx = qsInItems.findIndex(i => i.materialCode === materialCode);
      if (existIdx >= 0) {
        const newItems = [...qsInItems];
        newItems[existIdx] = { ...newItems[existIdx], qty: newItems[existIdx].qty + 1, barcodes: [...newItems[existIdx].barcodes, barcode] };
        setQsInItems(newItems);
        setQsInLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: mat.name, status: 'success', msg: `${mat.name} 数量+1（当前${newItems[existIdx].qty}）` }]);
      } else {
        setQsInItems([...qsInItems, { id: genId('QI'), materialName: mat.name, materialCode: mat.code, model: mat.model || '-', unit: mat.unit || '个', qty: 1, barcodes: [barcode] }]);
        setQsInLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: mat.name, status: 'success', msg: `${mat.name} 已添加` }]);
      }
      message.success(`${mat.name} 扫码成功`);
    }
    setQsInScanInput('');
    if (qsInScanRef.current) qsInScanRef.current.focus();
  };

  const handleQsInConfirm = () => {
    if (qsInItems.length === 0) { message.warning('请先扫码'); return; }
    if (!qsInWarehouse) { message.warning('请选择入库仓库'); return; }
    const ioRecords = getData('ioRecords') || [];
    const newRecords = qsInItems.map(item => ({
      id: genId('IO'), materialName: item.materialName, materialCode: item.materialCode,
      model: item.model, quantity: item.qty, direction: '入库', type: qsInType,
      warehouseName: qsInWarehouse, relatedNo: '', handler: '当前操作员',
      time: dayjs().format('YYYY-MM-DD HH:mm:ss'), remark: `快捷扫码入库 - ${qsInType}`,
    }));
    setData('ioRecords', [...ioRecords, ...newRecords]);
    message.success(`入库成功，共 ${qsInItems.length} 种物料`);
    setQsInOpen(false);
  };

  // ========== 物料条码打印 ==========
  const [bpOpen, setBpOpen] = useState(false);
  const [bpForm, setBpForm] = useState({ materialCode: '', materialName: '', generateCount: 10 });
  const [bpBarcodes, setBpBarcodes] = useState([]);

  const openBarcodePrint = () => {
    setBpForm({ materialCode: '', materialName: '', generateCount: 10 });
    setBpBarcodes([]);
    setBpOpen(true);
  };

  const handleBpGenerate = () => {
    if (!bpForm.materialCode) { message.warning('请先选择物料'); return; }
    if (!bpForm.generateCount || bpForm.generateCount < 1) { message.warning('请输入生成数量'); return; }
    const codes = [];
    for (let i = 1; i <= bpForm.generateCount; i++) {
      codes.push({
        barcode: bpForm.materialCode + String(i).padStart(6, '0'),
        materialCode: bpForm.materialCode,
        materialName: bpForm.materialName,
      });
    }
    setBpBarcodes(codes);
    message.success(`已生成 ${codes.length} 条条码`);
  };

  const handleBpPrint = () => {
    if (bpBarcodes.length === 0) { message.warning('请先生成条码'); return; }
    const pw = window.open('', '_blank');
    let html = '<div style="display:flex;flex-wrap:wrap;gap:12px;padding:20px">';
    bpBarcodes.forEach(b => {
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

  // ========== 表格列 ==========
  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_, __, i) => i + 1 },
    { title: '发起时间', dataIndex: 'applyTime', width: 160 },
    {
      title: '出入库方向', dataIndex: 'direction', width: 100,
      render: v => <Tag color={v === '入库' ? 'blue' : 'orange'}>{v}</Tag>,
    },
    { title: '单号', dataIndex: 'orderNo', width: 160 },
    { title: '类型', dataIndex: 'type', width: 100 },
    { title: '物料数量', dataIndex: 'quantity', width: 90, align: 'center' },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '办理时间', dataIndex: 'processTime', width: 160, render: v => v || '-' },
    { title: '办理人', dataIndex: 'processor', width: 90, render: v => v || '-' },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: v => <Tag color={v === '待处理' ? 'red' : 'green'}>{v}</Tag>,
    },
    {
      title: '操作', key: 'action', width: 80, fixed: 'right',
      render: (_, r) => (
        r.status === '待处理'
          ? <a onClick={() => r.direction === '出库' ? handleOutProcess(r) : handleInProcess(r)}>处理</a>
          : <a onClick={() => handleView(r)}>查看</a>
      ),
    },
  ];

  return (
    <div>
      {/* Tab + 搜索 */}
      <Card style={{ marginBottom: 16 }}>
        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            { key: 'pending', label: `待办理 (${pendingCount})` },
            { key: 'done', label: `已办理 (${doneCount})` },
          ]}
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center', marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 50 }}>单号</span>
            <Input placeholder="请输入单号" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 200 }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 80 }}>出入库方向</span>
            <Select placeholder="全部" value={directionFilter} onChange={setDirectionFilter} style={{ width: 150 }} allowClear>
              <Select.Option value="入库">入库</Select.Option>
              <Select.Option value="出库">出库</Select.Option>
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>发起时间</span>
            <RangePicker value={dateRange} onChange={setDateRange} style={{ width: 240 }} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            <Button type="primary" danger icon={<ScanOutlined />} onClick={openQuickScanOut}>扫码出库</Button>
            <Button type="primary" icon={<ScanOutlined />} onClick={openQuickScanIn} style={{ background: '#52c41a', borderColor: '#52c41a' }}>扫码入库</Button>
            <Button icon={<BarcodeOutlined />} onClick={openBarcodePrint}>条码打印</Button>
            <Button type="primary" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={() => { setOrderNoFilter(''); setDirectionFilter(''); setDateRange(null); }}>重置</Button>
          </div>
        </div>
      </Card>

      {/* 表格 */}
      <Card>
        <Table
          columns={columns}
          dataSource={filteredList}
          rowKey="id"
          pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
          scroll={{ x: 1300 }}
        />
      </Card>

      {/* ========== 出库办理弹窗 ========== */}
      <Modal
        title="物料出库申请"
        open={outModalOpen}
        onCancel={() => setOutModalOpen(false)}
        width={1200}
        footer={[
          <Button key="cancel" onClick={() => setOutModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleOutSubmit}>确定</Button>,
        ]}
      >
        {outRecord && (
          <div>
            <div style={{ display: 'flex', gap: 40, marginBottom: 16 }}>
              <div><span style={{ color: 'red' }}>*</span>出库类型：{outRecord.type}</div>
              <div>发起时间：{outRecord.applyTime}</div>
              <div>发起人：{outRecord.applicant}</div>
            </div>

            {/* 扫码校验区域 */}
            {outRecord.source !== '其它出入库' && (
              <div style={{ marginBottom: 16, padding: '16px 20px', background: '#f0f5ff', borderRadius: 10, border: '2px solid #adc6ff' }}>
                <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, color: '#1677ff' }}>
                  <ScanOutlined style={{ marginRight: 6 }} />扫码出库校验
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
                  <Input
                    ref={scanInputRef}
                    value={scanInput}
                    onChange={e => setScanInput(e.target.value)}
                    onKeyDown={handleScanOut}
                    placeholder="扫码枪扫描物料条码后按回车..."
                    style={{ flex: 1, fontSize: 16, height: 44 }}
                    prefix={<ScanOutlined style={{ fontSize: 20 }} />}
                    autoFocus
                    allowClear
                  />
                  <div style={{ fontSize: 12, color: '#999', whiteSpace: 'nowrap' }}>
                    已扫 {outItems.reduce((s, i) => s + (i.scannedQty || 0), 0)} / 需扫 {outItems.reduce((s, i) => s + (i.requestQty || 0), 0)}
                  </div>
                </div>
                {/* 扫码日志 */}
                {scanLogs.length > 0 && (
                  <div style={{ maxHeight: 100, overflowY: 'auto', fontSize: 12 }}>
                    {scanLogs.slice(-5).reverse().map(log => (
                      <div key={log.id} style={{ padding: '2px 0', color: log.status === 'success' ? '#52c41a' : log.status === 'warning' ? '#faad14' : '#ff4d4f' }}>
                        {log.status === 'success' ? '✅' : log.status === 'warning' ? '⚠️' : '❌'} {log.materialName || log.materialCode} - {log.msg}
                        <span style={{ color: '#999', marginLeft: 8 }}>{log.barcode}</span>
                      </div>
                    ))}
                  </div>
                )}
                {/* 样例数据 */}
                <div style={{ marginTop: 12, padding: '10px 12px', background: '#fffbe6', borderRadius: 6, border: '1px solid #ffe58f' }}>
                  <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12, color: '#d48806' }}>📋 样例数据（扫码出库校验效果演示）</div>
                  <Table size="small" pagination={false} dataSource={[
                    { key: '1', barcode: '0001000001', materialCode: '0001', materialName: '终端主机3068', requestQty: 5, scannedQty: 5, status: '已扫齐', statusIcon: '✅' },
                    { key: '2', barcode: '0002000001', materialCode: '0002', materialName: '疲劳算法摄像头', requestQty: 3, scannedQty: 3, status: '已扫齐', statusIcon: '✅' },
                    { key: '3', barcode: '0003000001', materialCode: '0003', materialName: '128g存储卡', requestQty: 10, scannedQty: 6, status: '6/10', statusIcon: '⚠️' },
                    { key: '4', barcode: '0004000001', materialCode: '0004', materialName: '中国移动物联网卡', requestQty: 2, scannedQty: 0, status: '未扫', statusIcon: '—' },
                    { key: '5', barcode: '9999000001', materialCode: '9999', materialName: '未知物料', requestQty: '-', scannedQty: '-', status: '不在清单', statusIcon: '❌' },
                  ]} rowKey="key"
                    columns={[
                      { title: '条码编码', dataIndex: 'barcode', width: 130, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 500 }}>{v}</span> },
                      { title: '物料编码', dataIndex: 'materialCode', width: 80 },
                      { title: '物料名称', dataIndex: 'materialName', width: 130 },
                      { title: '申领数量', dataIndex: 'requestQty', width: 70, align: 'center' },
                      { title: '已扫数量', dataIndex: 'scannedQty', width: 70, align: 'center', render: v => v === '-' ? '-' : <span style={{ fontWeight: 600, color: v > 0 ? '#52c41a' : '#999' }}>{v}</span> },
                      { title: '校验', dataIndex: 'status', width: 80, align: 'center', render: (v, r) => <span>{r.statusIcon} {v}</span> },
                    ]}
                  />
                </div>
              </div>
            )}

            {outRecord.source !== '其它出入库' && (
              <div style={{ marginBottom: 8 }}><span style={{ color: 'red' }}>*</span>申领物料：</div>
            )}
            {outRecord.source === '其它出入库' && (
              <div style={{ marginBottom: 8 }}><span style={{ color: 'red' }}>*</span>详细物料：</div>
            )}
            <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, padding: 12, marginBottom: 16 }}>
              {outRecord.source !== '其它出入库' && (
                <div style={{ marginBottom: 8, fontWeight: 'bold' }}>
                  组装成品：{outRecord.extra?.productName || '-'} &nbsp;&nbsp; 组装数量：{outRecord.extra?.productQty || '-'}
                </div>
              )}
              <Table
                columns={outRecord.source === '其它出入库' ? [
                  { title: '序号', key: 'idx', width: 50, render: (_, __, i) => i + 1 },
                  { title: '物料名称', dataIndex: 'materialName', width: 110 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                  { title: '物料属性', dataIndex: 'attribute', width: 80 },
                  { title: '单位', dataIndex: 'unit', width: 60 },
                  { title: '规格型号', dataIndex: 'model', width: 130 },
                  { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
                  {
                    title: '办理数量', key: 'processQty', width: 120, align: 'center',
                    render: (_, __, i) => (
                      <Input
                        type="number"
                        min={0}
                        value={outItems[i]?.processQty || ''}
                        onChange={e => handleOutItemChange(i, 'processQty', Number(e.target.value))}
                        style={{ width: 80 }}
                      />
                    ),
                  },
                ] : [
                  { title: '序号', key: 'idx', width: 50, render: (_, __, i) => i + 1 },
                  { title: '物料名称', dataIndex: 'materialName', width: 100 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 80 },
                  { title: '物料属性', dataIndex: 'attribute', width: 70 },
                  { title: '规格型号', dataIndex: 'model', width: 120 },
                  { title: '申领数量', dataIndex: 'requestQty', width: 70, align: 'center' },
                  {
                    title: '已扫数量', key: 'scannedQty', width: 80, align: 'center',
                    render: (_, r) => {
                      const scanned = r.scannedQty || 0;
                      const req = r.requestQty || 0;
                      return <span style={{ fontWeight: 600, color: scanned >= req ? '#52c41a' : scanned > 0 ? '#1677ff' : '#999' }}>{scanned}</span>;
                    },
                  },
                  {
                    title: '校验', key: 'verify', width: 70, align: 'center',
                    render: (_, r) => {
                      const scanned = r.scannedQty || 0;
                      const req = r.requestQty || 0;
                      if (scanned === 0) return <span style={{ color: '#999' }}>—</span>;
                      if (scanned >= req) return <CheckCircleOutlined style={{ fontSize: 18, color: '#52c41a' }} />;
                      return <span style={{ color: '#faad14' }}>{scanned}/{req}</span>;
                    },
                  },
                  {
                    title: '本次出库数量', key: 'outboundQty', width: 110, align: 'center',
                    render: (_, __, i) => (
                      <Input
                        type="number"
                        min={0}
                        max={outItems[i]?.stockQty || 0}
                        value={outItems[i]?.outboundQty || ''}
                        onChange={e => handleOutItemChange(i, 'outboundQty', Number(e.target.value))}
                        style={{ width: 80 }}
                      />
                    ),
                  },
                  {
                    title: '出库仓库', key: 'warehouse', width: 120,
                    render: (_, __, i) => (
                      <Select
                        value={outItems[i]?.warehouseName}
                        onChange={v => handleOutItemChange(i, 'warehouseName', v)}
                        style={{ width: 100 }}
                      >
                        {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
                      </Select>
                    ),
                  },
                  { title: '供应商', dataIndex: 'supplier', width: 100 },
                ]}
                dataSource={outItems}
                rowKey={(r) => r.materialCode}
                pagination={false}
                size="small"
              />
            </div>

            <div style={{ display: 'flex', gap: 40, marginBottom: 16, alignItems: 'center' }}>
              <div>
                <span style={{ color: 'red' }}>*</span>出库办理：
                <Radio.Group value={confirmOutbound} onChange={e => setConfirmOutbound(e.target.value)}>
                  <Radio value={true}>确认出库</Radio>
                </Radio.Group>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                出库留痕：
                <Button icon={<UploadOutlined />}>上传照片</Button>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 16 }}>
              <span style={{ color: 'red' }}>*</span>出库时间：
              <DatePicker
                value={outboundTime}
                onChange={setOutboundTime}
                showTime
                placeholder="请选择"
                style={{ width: 200 }}
              />
            </div>
          </div>
        )}
      </Modal>

      {/* ========== 入库办理弹窗 ========== */}
      <Modal
        title="入库办理"
        open={inModalOpen}
        onCancel={() => setInModalOpen(false)}
        width={1200}
        footer={[
          <Button key="cancel" onClick={() => setInModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleInSubmit}>确定</Button>,
        ]}
      >
        {inRecord && (
          <div>
            {/* 入库信息 */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 'bold', borderLeft: '3px solid #1677ff', paddingLeft: 8, marginBottom: 12 }}>入库信息</div>
              <div style={{ display: 'flex', gap: 40, marginBottom: 12 }}>
                <div><span style={{ color: 'red' }}>*</span>入库类型：{inRecord.type}</div>
                <div>发起时间：{inRecord.applyTime}</div>
                <div>发起人：{inRecord.applicant}</div>
              </div>

              {inRecord.source !== '其它出入库' ? (
                <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, padding: 12, marginBottom: 12 }}>
                  <div style={{ marginBottom: 8 }}>入库物料：</div>
                  <div style={{ display: 'flex', gap: 40, marginBottom: 8, fontWeight: 'bold' }}>
                    <span>产品名称：{inRecord.extra?.productName || '-'}</span>
                    <span>物料属性：{inRecord.extra?.productAttribute || '-'}</span>
                    <span>数量：{inRecord.extra?.productQty || inRecord.quantity}</span>
                  </div>
                  <div style={{ marginBottom: 4, fontWeight: 'bold' }}>组成明细：</div>
                  <Table
                    columns={[
                      { title: '序号', key: 'idx', width: 50, render: (_, __, i) => i + 1 },
                      { title: '物料名称', dataIndex: 'materialName', width: 110 },
                      { title: '物料编码', dataIndex: 'materialCode', width: 80 },
                      { title: '物料属性', dataIndex: 'attribute', width: 70 },
                      { title: '单位', dataIndex: 'unit', width: 60 },
                      { title: '规格型号', dataIndex: 'model', width: 130 },
                      { title: '生产厂家', dataIndex: 'manufacturer', width: 90 },
                      { title: '装配数量', dataIndex: 'assemblyQty', width: 80, align: 'center' },
                      { title: '供应商', dataIndex: 'supplier', width: 120 },
                      { title: '批次条码编号', dataIndex: 'batchCode', width: 120 },
                    ]}
                    dataSource={inRecord.items || []}
                    rowKey={(r) => r.materialCode}
                    pagination={false}
                    size="small"
                  />
                  <div style={{ display: 'flex', gap: 40, marginTop: 8 }}>
                    <span>装配人员：{inRecord.extra?.assembler || '-'}</span>
                    <span>装配时间：{inRecord.extra?.assembleTime || '-'}</span>
                    <span>检验人员：{inRecord.extra?.inspector || '-'}</span>
                    <span>检验时间：{inRecord.extra?.inspectTime || '-'}</span>
                  </div>
                </div>
              ) : (
                <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, padding: 12, marginBottom: 12 }}>
                  <div style={{ marginBottom: 8 }}>入库物料：</div>
                  <Table
                    columns={[
                      { title: '序号', key: 'idx', width: 50, render: (_, __, i) => i + 1 },
                      { title: '物料名称', dataIndex: 'materialName', width: 110 },
                      { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                      { title: '物料属性', dataIndex: 'attribute', width: 80 },
                      { title: '单位', dataIndex: 'unit', width: 60 },
                      { title: '规格型号', dataIndex: 'model', width: 130 },
                      { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
                      { title: '办理数量', dataIndex: 'processQty', width: 80, align: 'center' },
                    ]}
                    dataSource={inRecord.items || []}
                    rowKey={(r) => r.materialCode}
                    pagination={false}
                    size="small"
                  />
                </div>
              )}
            </div>

            {/* 入库办理 */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ fontSize: 15, fontWeight: 'bold', borderLeft: '3px solid #1677ff', paddingLeft: 8, marginBottom: 12 }}>入库办理</div>

              {/* 打印条码 + 扫码入库区域（成品入库时显示） */}
              {inRecord.source !== '其它出入库' && (
                <div style={{ marginBottom: 16, padding: '16px 20px', background: '#f6ffed', borderRadius: 10, border: '2px solid #b7eb8f' }}>
                  {/* 步骤1：打印条码 */}
                  <div style={{ marginBottom: 16 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, color: '#52c41a' }}>
                      <span style={{ display: 'inline-block', width: 22, height: 22, lineHeight: '22px', textAlign: 'center', borderRadius: '50%', background: '#52c41a', color: '#fff', fontSize: 12, marginRight: 6 }}>1</span>
                      打印成品条码
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                      <div style={{ padding: '8px 16px', background: '#fff', border: '1px dashed #52c41a', borderRadius: 6, fontFamily: 'monospace', fontSize: 16, fontWeight: 600, letterSpacing: 2, color: '#333' }}>
                        {generatedProductBarcode}
                      </div>
                      <Button type="primary" icon={<UploadOutlined />} onClick={handlePrintBarcode} style={{ background: '#52c41a', borderColor: '#52c41a' }}>
                        {barcodePrinted ? '重新打印' : '打印条码'}
                      </Button>
                      {barcodePrinted && <Tag color="success" style={{ fontSize: 13, padding: '2px 10px' }}>✅ 已打印</Tag>}
                    </div>
                  </div>

                  {/* 步骤2：扫码入库 */}
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, color: '#1677ff' }}>
                      <span style={{ display: 'inline-block', width: 22, height: 22, lineHeight: '22px', textAlign: 'center', borderRadius: '50%', background: '#1677ff', color: '#fff', fontSize: 12, marginRight: 6 }}>2</span>
                      扫码确认入库
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
                      <Input
                        ref={inScanInputRef}
                        value={inScanInput}
                        onChange={e => setInScanInput(e.target.value)}
                        onKeyDown={handleInScan}
                        placeholder="将条码贴好后，扫码枪扫描确认入库..."
                        style={{ flex: 1, fontSize: 16, height: 44 }}
                        prefix={<ScanOutlined style={{ fontSize: 20 }} />}
                        autoFocus
                        allowClear
                        disabled={!barcodePrinted}
                      />
                      <div style={{ fontSize: 12, color: '#999', whiteSpace: 'nowrap' }}>
                        已扫 {inScannedQty} / 应入 {inRecord.quantity || inRecord.extra?.assemblyQty || 1}
                      </div>
                    </div>
                    {/* 扫码日志 */}
                    {inScanLogs.length > 0 && (
                      <div style={{ maxHeight: 100, overflowY: 'auto', fontSize: 12 }}>
                        {inScanLogs.slice(-5).reverse().map(log => (
                          <div key={log.id} style={{ padding: '2px 0', color: log.status === 'success' ? '#52c41a' : log.status === 'warning' ? '#faad14' : '#ff4d4f' }}>
                            {log.status === 'success' ? '✅' : log.status === 'warning' ? '⚠️' : '❌'} {log.msg}
                            <span style={{ color: '#999', marginLeft: 8 }}>{log.barcode}</span>
                          </div>
                        ))}
                      </div>
                    )}
                    {/* 样例数据 */}
                    <div style={{ marginTop: 12, padding: '10px 12px', background: '#fffbe6', borderRadius: 6, border: '1px solid #ffe58f' }}>
                      <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12, color: '#d48806' }}>📋 样例数据（打印条码 → 扫码入库效果演示）</div>
                      <Table size="small" pagination={false} dataSource={[
                        { key: '1', step: '打印条码', barcode: 'CP20250717103025001', productName: '智能终端一体机', status: '已打印', statusIcon: '🖨️' },
                        { key: '2', step: '贴码扫码', barcode: 'CP20250717103025001', productName: '智能终端一体机', status: '扫码成功 ✅ 已入库', statusIcon: '✅' },
                        { key: '3', step: '打印条码', barcode: 'CP20250717103025002', productName: '智能终端一体机', status: '已打印', statusIcon: '🖨️' },
                        { key: '4', step: '贴码扫码', barcode: 'CP20250717103025002', productName: '智能终端一体机', status: '待扫码', statusIcon: '—' },
                        { key: '5', step: '扫码校验', barcode: 'WRONG000001', productName: '-', status: '条码不匹配', statusIcon: '❌' },
                      ]} rowKey="key"
                        columns={[
                          { title: '操作步骤', dataIndex: 'step', width: 90 },
                          { title: '条码编码', dataIndex: 'barcode', width: 180, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 500 }}>{v}</span> },
                          { title: '成品名称', dataIndex: 'productName', width: 120 },
                          { title: '状态', dataIndex: 'status', width: 130, align: 'center', render: (v, r) => <span>{r.statusIcon} {v}</span> },
                        ]}
                      />
                    </div>
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', gap: 40, alignItems: 'center' }}>
                {inRecord.source !== '其它出入库' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: 'red' }}>*</span>产品赋码：
                    <Input value={productCode || generatedProductBarcode} disabled style={{ width: 220, background: productCode ? '#f6ffed' : '#fafafa' }} suffix={productCode ? <CheckCircleOutlined style={{ color: '#52c41a' }} /> : null} />
                  </div>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ color: 'red' }}>*</span>入库仓库：
                  <Select
                    placeholder="请选择"
                    value={inboundWarehouse || inRecord.warehouseName}
                    onChange={setInboundWarehouse}
                    style={{ width: 180 }}
                  >
                    {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
                  </Select>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* ========== 查看弹窗 ========== */}
      <Modal
        title={viewRecord?.direction === '出库' ? '出库办理详情' : '入库办理详情'}
        open={viewModalOpen}
        onCancel={() => setViewModalOpen(false)}
        footer={<Button onClick={() => setViewModalOpen(false)}>关闭</Button>}
        width={900}
      >
        {viewRecord && (
          <div>
            <p><strong>单号：</strong>{viewRecord.orderNo}</p>
            <p><strong>类型：</strong>{viewRecord.type}</p>
            <p><strong>方向：</strong><Tag color={viewRecord.direction === '入库' ? 'blue' : 'orange'}>{viewRecord.direction}</Tag></p>
            <p><strong>申请人：</strong>{viewRecord.applicant}</p>
            <p><strong>发起时间：</strong>{viewRecord.applyTime}</p>
            <p><strong>办理人：</strong>{viewRecord.processor || '-'}</p>
            <p><strong>办理时间：</strong>{viewRecord.processTime || '-'}</p>
            <p><strong>状态：</strong><Tag color={viewRecord.status === '待处理' ? 'red' : 'green'}>{viewRecord.status}</Tag></p>
            <Table
              columns={viewRecord.direction === '出库' ? [
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '申领数量', dataIndex: 'requestQty', align: 'center' },
                { title: '出库数量', dataIndex: 'outboundQty', align: 'center' },
                { title: '出库仓库', dataIndex: 'warehouseName' },
                { title: '供应商', dataIndex: 'supplier' },
              ] : [
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '装配数量', dataIndex: 'assemblyQty', align: 'center' },
                { title: '供应商', dataIndex: 'supplier' },
                { title: '批次条码编号', dataIndex: 'batchCode' },
              ]}
              dataSource={viewRecord.items || []}
              rowKey="materialCode"
              pagination={false}
              size="small"
            />
          </div>
        )}
      </Modal>

      {/* ========== 快捷扫码出库弹窗 ========== */}
      <Modal
        title={<span style={{ fontSize: 18, fontWeight: 700, color: '#ff4d4f' }}><ScanOutlined style={{ marginRight: 8 }} />扫码出库</span>}
        open={qsOutOpen}
        onCancel={() => setQsOutOpen(false)}
        width={900}
        footer={[
          <Button key="cancel" onClick={() => setQsOutOpen(false)}>取消</Button>,
          <Button key="confirm" type="primary" danger onClick={handleQsOutConfirm} disabled={qsOutItems.length === 0}>确认出库（{qsOutItems.length}种物料）</Button>,
        ]}
      >
        {/* 扫码区域 */}
        <div style={{ padding: '20px 24px', background: '#fff2f0', borderRadius: 12, border: '2px solid #ffccc7', marginBottom: 16 }}>
          <Input
            ref={qsOutScanRef}
            value={qsOutScanInput}
            onChange={e => setQsOutScanInput(e.target.value)}
            onKeyDown={handleQsOutScan}
            placeholder="扫码枪扫描物料条码后按回车..."
            style={{ fontSize: 18, height: 56 }}
            prefix={<ScanOutlined style={{ fontSize: 24, color: '#ff4d4f' }} />}
            autoFocus
            allowClear
          />
          {qsOutLogs.length > 0 && (
            <div style={{ maxHeight: 80, overflowY: 'auto', marginTop: 10, fontSize: 12 }}>
              {qsOutLogs.slice(-5).reverse().map(log => (
                <div key={log.id} style={{ padding: '2px 0', color: log.status === 'success' ? '#52c41a' : '#ff4d4f' }}>
                  {log.status === 'success' ? '✅' : '❌'} {log.materialName || log.msg}
                  <span style={{ color: '#999', marginLeft: 8 }}>{log.barcode}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 出库类型 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <span style={{ color: 'red' }}>*</span>出库类型：
          <Select value={qsOutType} onChange={setQsOutType} style={{ width: 200 }}>
            <Select.Option value="销售出库">销售出库</Select.Option>
            <Select.Option value="维修出库">维修出库</Select.Option>
          </Select>
        </div>

        {/* 扫码明细 */}
        <div style={{ marginBottom: 12, fontWeight: 600, fontSize: 14 }}>扫码明细（{qsOutItems.length} 种，共 {qsOutItems.reduce((s, i) => s + i.qty, 0)} 件）</div>
        {qsOutItems.length > 0 ? (
          <Table size="small" pagination={false} dataSource={qsOutItems} rowKey="id" scroll={{ y: 240 }}
            columns={[
              { title: '序号', width: 50, render: (_, __, i) => i + 1 },
              { title: '物料名称', dataIndex: 'materialName', width: 130 },
              { title: '物料编码', dataIndex: 'materialCode', width: 90 },
              { title: '规格型号', dataIndex: 'model', width: 130 },
              { title: '单位', dataIndex: 'unit', width: 60 },
              { title: '数量', dataIndex: 'qty', width: 70, align: 'center', render: v => <span style={{ fontWeight: 700, fontSize: 15, color: '#1677ff' }}>{v}</span> },
              { title: '所在仓库', dataIndex: 'warehouseName', width: 110, render: v => v ? <Tag color="blue">{v}</Tag> : <span style={{ color: '#ff4d4f' }}>未找到</span> },
              { title: '条码数', width: 80, align: 'center', render: (_, r) => <Tag color="blue">{(r.barcodes || []).length}</Tag> },
            ]}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: 30, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请扫码添加出库物料</div>
        )}

        {/* 样例数据 */}
        <div style={{ marginTop: 12, padding: '10px 12px', background: '#fffbe6', borderRadius: 6, border: '1px solid #ffe58f' }}>
          <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12, color: '#d48806' }}>📋 样例数据（扫码出库自动反查仓库效果演示）</div>
          <Table size="small" pagination={false} dataSource={[
            { key: '1', barcode: '0001000001', materialName: '终端主机3068', materialCode: '0001', qty: 1, warehouse: '主仓库', status: '已扫码 ✅', statusIcon: '✅' },
            { key: '2', barcode: '0001000002', materialName: '终端主机3068', materialCode: '0001', qty: 1, warehouse: '主仓库', status: '已扫码 ✅', statusIcon: '✅' },
            { key: '3', barcode: '0002000001', materialName: '疲劳算法摄像头', materialCode: '0002', qty: 1, warehouse: '主仓库', status: '已扫码 ✅', statusIcon: '✅' },
            { key: '4', barcode: '0003000001', materialName: '128g存储卡', materialCode: '0003', qty: 1, warehouse: '副仓库', status: '已扫码 ✅', statusIcon: '✅' },
            { key: '5', barcode: '9999000001', materialName: '未知物料', materialCode: '9999', qty: '-', warehouse: '-', status: '未找到物料', statusIcon: '❌' },
          ]} rowKey="key"
            columns={[
              { title: '条码', dataIndex: 'barcode', width: 130, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 500 }}>{v}</span> },
              { title: '物料名称', dataIndex: 'materialName', width: 130 },
              { title: '物料编码', dataIndex: 'materialCode', width: 70 },
              { title: '数量', dataIndex: 'qty', width: 50, align: 'center' },
              { title: '所在仓库', dataIndex: 'warehouse', width: 90, render: v => v === '-' ? '-' : <Tag color="blue">{v}</Tag> },
              { title: '状态', width: 100, render: (_, r) => <span>{r.statusIcon} {r.status}</span> },
            ]}
          />
        </div>
      </Modal>

      {/* ========== 快捷扫码入库弹窗 ========== */}
      <Modal
        title={<span style={{ fontSize: 18, fontWeight: 700, color: '#52c41a' }}><ScanOutlined style={{ marginRight: 8 }} />扫码入库</span>}
        open={qsInOpen}
        onCancel={() => setQsInOpen(false)}
        width={900}
        footer={[
          <Button key="cancel" onClick={() => setQsInOpen(false)}>取消</Button>,
          <Button key="confirm" type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={handleQsInConfirm} disabled={qsInItems.length === 0}>确认入库（{qsInItems.length}种物料）</Button>,
        ]}
      >
        {/* 扫码区域 */}
        <div style={{ padding: '20px 24px', background: '#f6ffed', borderRadius: 12, border: '2px solid #b7eb8f', marginBottom: 16 }}>
          <Input
            ref={qsInScanRef}
            value={qsInScanInput}
            onChange={e => setQsInScanInput(e.target.value)}
            onKeyDown={handleQsInScan}
            placeholder="扫码枪扫描物料条码后按回车..."
            style={{ fontSize: 18, height: 56 }}
            prefix={<ScanOutlined style={{ fontSize: 24, color: '#52c41a' }} />}
            autoFocus
            allowClear
          />
          {qsInLogs.length > 0 && (
            <div style={{ maxHeight: 80, overflowY: 'auto', marginTop: 10, fontSize: 12 }}>
              {qsInLogs.slice(-5).reverse().map(log => (
                <div key={log.id} style={{ padding: '2px 0', color: log.status === 'success' ? '#52c41a' : '#ff4d4f' }}>
                  {log.status === 'success' ? '✅' : '❌'} {log.materialName || log.msg}
                  <span style={{ color: '#999', marginLeft: 8 }}>{log.barcode}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 扫码明细 */}
        <div style={{ marginBottom: 12, fontWeight: 600, fontSize: 14 }}>扫码明细（{qsInItems.length} 种，共 {qsInItems.reduce((s, i) => s + i.qty, 0)} 件）</div>
        {qsInItems.length > 0 ? (
          <Table size="small" pagination={false} dataSource={qsInItems} rowKey="id" scroll={{ y: 240 }}
            columns={[
              { title: '序号', width: 50, render: (_, __, i) => i + 1 },
              { title: '物料名称', dataIndex: 'materialName', width: 130 },
              { title: '物料编码', dataIndex: 'materialCode', width: 90 },
              { title: '规格型号', dataIndex: 'model', width: 130 },
              { title: '单位', dataIndex: 'unit', width: 60 },
              { title: '数量', dataIndex: 'qty', width: 70, align: 'center', render: v => <span style={{ fontWeight: 700, fontSize: 15, color: '#52c41a' }}>{v}</span> },
              { title: '条码数', width: 80, align: 'center', render: (_, r) => <Tag color="green">{(r.barcodes || []).length}</Tag> },
            ]}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: 30, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请扫码添加入库物料</div>
        )}

        {/* 样例数据 */}
        <div style={{ marginTop: 12, padding: '10px 12px', background: '#fffbe6', borderRadius: 6, border: '1px solid #ffe58f' }}>
          <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 12, color: '#d48806' }}>📋 样例数据（扫码入库效果演示）</div>
          <Table size="small" pagination={false} dataSource={[
            { key: '1', barcode: '0001000001', materialName: '终端主机3068', materialCode: '0001', qty: 1, warehouse: '主仓库', status: '已入库 ✅', statusIcon: '✅' },
            { key: '2', barcode: '0001000002', materialName: '终端主机3068', materialCode: '0001', qty: 1, warehouse: '主仓库', status: '已入库 ✅', statusIcon: '✅' },
            { key: '3', barcode: '0002000001', materialName: '疲劳算法摄像头', materialCode: '0002', qty: 1, warehouse: '主仓库', status: '已入库 ✅', statusIcon: '✅' },
            { key: '4', barcode: '0003000001', materialName: '128g存储卡', materialCode: '0003', qty: 1, warehouse: '副仓库', status: '已入库 ✅', statusIcon: '✅' },
            { key: '5', barcode: '8888000001', materialName: '新物料未录入', materialCode: '8888', qty: '-', warehouse: '-', status: '未找到物料', statusIcon: '❌' },
          ]} rowKey="key"
            columns={[
              { title: '条码', dataIndex: 'barcode', width: 130, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 500 }}>{v}</span> },
              { title: '物料名称', dataIndex: 'materialName', width: 130 },
              { title: '物料编码', dataIndex: 'materialCode', width: 70 },
              { title: '数量', dataIndex: 'qty', width: 50, align: 'center' },
              { title: '入库仓库', dataIndex: 'warehouse', width: 90, render: v => v === '-' ? '-' : <Tag color="green">{v}</Tag> },
              { title: '状态', width: 100, render: (_, r) => <span>{r.statusIcon} {r.status}</span> },
            ]}
          />
        </div>

        {/* 入库类型 + 入库仓库 */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'red' }}>*</span>入库类型：
            <Select value={qsInType} onChange={setQsInType} style={{ width: 160 }}>
              <Select.Option value="退货入库">退货入库</Select.Option>
              <Select.Option value="未施工退库">未施工退库</Select.Option>
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'red' }}>*</span>入库仓库：
            <Select placeholder="请选择" value={qsInWarehouse} onChange={setQsInWarehouse} style={{ width: 200 }}>
              {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
            </Select>
          </div>
        </div>
      </Modal>

      {/* ========== 物料条码打印弹窗 ========== */}
      <Modal title="物料条码打印" open={bpOpen} onCancel={() => setBpOpen(false)} width={700} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}>
        <div style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={10}>
              <div style={{ marginBottom: 4, fontWeight: 500 }}><span style={{ color: 'red' }}>*</span> 选择物料</div>
              <Select value={bpForm.materialCode || undefined} placeholder="请选择物料" style={{ width: '100%' }} showSearch optionFilterProp="label"
                onChange={v => { const mat = materialInfos.find(m => m.code === v); setBpForm({ ...bpForm, materialCode: v, materialName: mat?.name || '' }); setBpBarcodes([]); }}>
                {materialInfos.map(m => <Select.Option key={m.code} value={m.code} label={m.name}>{m.code} - {m.name}</Select.Option>)}
              </Select>
            </Col>
            <Col span={6}>
              <div style={{ marginBottom: 4, fontWeight: 500 }}>生成数量</div>
              <InputNumber min={1} max={1000} value={bpForm.generateCount} onChange={v => setBpForm({ ...bpForm, generateCount: v || 1 })} style={{ width: '100%' }} />
            </Col>
            <Col span={8}>
              <div style={{ marginBottom: 4 }}>&nbsp;</div>
              <Button type="primary" onClick={handleBpGenerate} style={{ width: '100%' }}>生成条码</Button>
            </Col>
          </Row>
        </div>
        {bpBarcodes.length > 0 && (
          <>
            <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 500 }}>已生成 {bpBarcodes.length} 条条码</span>
              <Button type="primary" icon={<BarcodeOutlined />} onClick={handleBpPrint}>一键打印</Button>
            </div>
            <Table size="small" pagination={{ pageSize: 20 }} dataSource={bpBarcodes} rowKey="barcode"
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
    </div>
  );
}
