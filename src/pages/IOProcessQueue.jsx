import { useState, useRef } from 'react';
import { Table, Card, Input, InputNumber, Button, Modal, Select, Tabs, DatePicker, Radio, Tag, message, Row, Col } from 'antd';
import { SearchOutlined, UploadOutlined, ScanOutlined, CheckCircleOutlined, WarningOutlined, BarcodeOutlined, PlusOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import MaterialSinglePicker from '../components/MaterialSinglePicker';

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
  }).sort((a, b) => (b.applyTime || '').localeCompare(a.applyTime || ''));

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
    // 出库仓库默认取仓管管理的第一个仓库
    setOutItems((record.items || []).map(i => ({ ...i, scannedQty: 0, warehouseName: i.warehouseName || warehouses[0]?.name || '' })));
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
      // 一物一码：记录本次扫码的具体条码，供批次溯源
      newItems[idx] = { ...item, scannedQty: newScanned, scannedBarcodes: [...(item.scannedBarcodes || []), barcode] };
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

    // 领用出库：实际出库数量 = 扫码数量；未扫码直接确认时按申领数量全量出库
    const actualItems = isOtherIO ? outItems : outItems.map(i => ({ ...i, outboundQty: i.scannedQty || i.requestQty || i.qty || 0 }));

    // 同步更新装配库-出入库申请的状态（同时回写实际出库明细，供装配库库存回算）
    const assemblyList = getData('assemblyOutbounds') || [];
    if (assemblyList.length > 0) {
      setData('assemblyOutbounds', assemblyList.map(a => {
        if (a.orderNo === outRecord.orderNo) {
          return { ...a, status: '已处理', processTime: dayjs().format('YYYY-MM-DD HH:mm:ss'), processor: '当前操作员', items: actualItems };
        }
        return a;
      }));
    }

    // 写入 ioRecords 出库记录
    const ioRecords = getData('ioRecords') || [];
    const newIoRecords = actualItems.filter(i => (isOtherIO ? (i.processQty || 0) : (i.outboundQty || 0)) > 0).map(item => ({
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
      barcodes: item.scannedBarcodes || [],
    }));
    setData('ioRecords', [...ioRecords, ...newIoRecords]);

    // 装配领用出库：物料除扣总库存外，同时入装配部库存（按领用单号记流水）
    if (outRecord.type === '装配领用出库') {
      // 首次入账前先基于历史数据回算（与装配库页面初始化逻辑一致，避免漏算历史领用）
      if (!getData('assemblyStock')) {
        const outs = getData('assemblyOutbounds') || [];
        const rows = [];
        outs.filter(r => r.direction === '出库' && r.type === '装配领用出库' && r.status === '已处理')
          .forEach(r => (r.items || []).forEach(i => rows.push({ orderNo: r.orderNo, materialCode: i.materialCode, materialName: i.materialName, qty: i.outboundQty || i.qty || 0 })));
        outs.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status !== '草稿')
          .forEach(r => (r.items || []).forEach(i => rows.push({ orderNo: r.orderNo + '-asm', materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
        outs.filter(r => r.direction === '入库' && r.type === '物料退库' && r.status !== '草稿')
          .forEach(r => (r.items || []).forEach(i => rows.push({ orderNo: r.orderNo + '-tk', materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
        setData('assemblyStock', rows);
      }
      const asRows = getData('assemblyStock') || [];
      actualItems.filter(i => (i.outboundQty || 0) > 0).forEach(item => {
        asRows.push({ orderNo: outRecord.orderNo, materialCode: item.materialCode, materialName: item.materialName, qty: item.outboundQty || 0 });
      });
      setData('assemblyStock', asRows);
    }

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
  const inScanInputRef = useRef(null);

  const handleInProcess = (record) => {
    setInRecord(record);
    setProductCode('');
    setInboundWarehouse('');
    setInScanInput('');
    setInScanLogs([]);
    setInScannedQty(0);
    setInModalOpen(true);
  };

  // 入库扫码确认（扫码即确认入库，条码内容不做校验）
  const handleInScan = (e) => {
    if (e.key !== 'Enter' || !inScanInput.trim()) return;
    const barcode = inScanInput.trim();
    const expectedQty = inRecord.quantity || inRecord.extra?.assemblyQty || 1;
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
    setInScanInput('');
    if (inScanInputRef.current) inScanInputRef.current.focus();
  };

  const handleInSubmit = () => {
    const isOtherIO = inRecord.source === '其它出入库';
    const isMaterialReturn = inRecord.type === '物料退库';
    const finalCode = productCode;
    if (!isOtherIO && !isMaterialReturn && !finalCode) { message.warning('请先扫码确认入库'); return; }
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

    // 同步更新装配库-出入库申请的状态
    const assemblyList2 = getData('assemblyOutbounds') || [];
    if (assemblyList2.length > 0) {
      setData('assemblyOutbounds', assemblyList2.map(a => {
        if (a.orderNo === inRecord.orderNo) {
          return { ...a, status: '已处理', processTime: dayjs().format('YYYY-MM-DD HH:mm:ss'), processor: '当前操作员' };
        }
        return a;
      }));
    }

    // 写入 ioRecords 入库记录
    const ioRecords = getData('ioRecords') || [];
    const totalQty = inRecord.items ? inRecord.items.reduce((sum, i) => sum + (isOtherIO ? (i.processQty || 0) : (i.assemblyQty || 0)), 0) : inRecord.quantity;
    // 物料退库：按明细逐行写入入库流水（仓库库存按流水自动增加）
    if (isMaterialReturn) {
      const newIoRecords = (inRecord.items || [])
        .filter(i => (i.processQty || i.qty || 0) > 0)
        .map(item => ({
          id: genId('IO'),
          materialName: item.materialName,
          materialCode: item.materialCode,
          model: item.model || '',
          quantity: item.processQty || item.qty || 0,
          direction: '入库',
          type: '物料退库',
          warehouseName: wh,
          relatedNo: inRecord.orderNo,
          handler: '当前操作员',
          time: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          remark: '物料退库',
        }));
      setData('ioRecords', [...ioRecords, ...newIoRecords]);
    } else {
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
    }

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
  const [qsOutType, setQsOutType] = useState('销售发货出库');
  const qsOutScanRef = useRef(null);

  const openQuickScanOut = () => {
    setQsOutScanInput(''); setQsOutItems([]); setQsOutLogs([]); setQsOutType('销售发货出库'); setQsOutOpen(true);
  };

  // 从入库记录中查找条码对应的仓库
  const findInboundWarehouse = (barcode) => {
    const ioRecords = getData('ioRecords') || [];
    const materialCode = extractMaterialCode(barcode);
    // 查找该物料最近的入库记录，获取仓库
    const inboundRecord = ioRecords.filter(r => r.direction === '入库' && r.materialCode === materialCode).pop();
    return inboundRecord?.warehouseName || '';
  };

  // 扫码出库：条码解析物料；一物一码，每次扫码生成独立明细行，自动反查所在仓库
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
      setQsOutItems(prev => [...prev, { id: genId('QS'), materialName: mat.name, materialCode: mat.code, model: mat.model || '-', unit: mat.unit || '个', qty: 1, barcode, warehouseName: warehouse }]);
      setQsOutLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: mat.name, status: 'success', msg: `${mat.name} 已扫码（${barcode}）${warehouse ? '（' + warehouse + '）' : '（未找到入库仓库）'}` }]);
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
      model: item.model, quantity: 1, direction: '出库', type: qsOutType,
      warehouseName: item.warehouseName, relatedNo: '', handler: '当前操作员',
      time: dayjs().format('YYYY-MM-DD HH:mm:ss'), remark: `快捷扫码出库 - ${qsOutType}`,
      barcodes: [item.barcode],
    }));
    setData('ioRecords', [...ioRecords, ...newRecords]);
    message.success(`出库成功，共 ${qsOutItems.length} 件物料`);
    setQsOutOpen(false);
  };

  // ========== 快捷扫码入库 ==========
  const [qsInOpen, setQsInOpen] = useState(false);
  const [qsInScanInput, setQsInScanInput] = useState('');
  const [qsInItems, setQsInItems] = useState([]);
  const [qsInLogs, setQsInLogs] = useState([]);
  const [qsInWarehouse, setQsInWarehouse] = useState('');
  const [qsInType, setQsInType] = useState('退货入库');
  const [qsInMaterial, setQsInMaterial] = useState('');
  const [qsMaterialPickerOpen, setQsMaterialPickerOpen] = useState(false);
  const qsInScanRef = useRef(null);

  // 当前扫码入库物料对象
  const qsInMat = qsInMaterial ? (materialInfos.find(m => m.code === qsInMaterial) || null) : null;

  // 单选选择物料确认：回填物料编码
  const handleQsInMaterialConfirm = (cart) => {
    const mat = materialInfos.find(m => m.id === cart[0]?.materialId);
    if (mat) setQsInMaterial(mat.code);
    setQsMaterialPickerOpen(false);
  };

  const openQuickScanIn = () => {
    setQsInScanInput(''); setQsInItems([]); setQsInLogs([]); setQsInWarehouse(''); setQsInType('退货入库'); setQsInMaterial(''); setQsInOpen(true);
  };

  // 扫码入库：先选物料名称，扫码条码归到所选物料；一物一码，每次扫码生成独立明细行
  const handleQsInScan = (e) => {
    if (e.key !== 'Enter' || !qsInScanInput.trim()) return;
    const barcode = qsInScanInput.trim();
    if (!qsInMaterial) {
      message.warning('请先选择物料名称');
    } else {
      const mat = materialInfos.find(m => m.code === qsInMaterial);
      const newItem = { id: genId('QI'), materialName: mat.name, materialCode: mat.code, model: mat.model || '-', unit: mat.unit || '个', qty: 1, barcode };
      setQsInItems(prev => [...prev, newItem]);
      setQsInLogs(prev => [...prev, { id: Date.now(), barcode, materialCode: mat.code, materialName: mat.name, status: 'success', msg: `${mat.name} 已扫码（${barcode}）` }]);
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
      model: item.model, quantity: 1, direction: '入库', type: qsInType,
      warehouseName: qsInWarehouse, relatedNo: '', handler: '当前操作员',
      time: dayjs().format('YYYY-MM-DD HH:mm:ss'), remark: `快捷扫码入库 - ${qsInType}`,
      barcodes: [item.barcode],
    }));
    setData('ioRecords', [...ioRecords, ...newRecords]);
    message.success(`入库成功，共 ${qsInItems.length} 件物料`);
    setQsInOpen(false);
  };

  // ========== 物料条码打印 ==========
  const [bpOpen, setBpOpen] = useState(false);
  const [bpForm, setBpForm] = useState({ generateCount: 10 });
  const [bpBarcodes, setBpBarcodes] = useState([]);

  const openBarcodePrint = () => {
    setBpForm({ generateCount: 10 });
    setBpBarcodes([]);
    setBpOpen(true);
  };

  // 生成随机条码（ML 前缀 + 8 位随机字符）
  const genRandomBarcode = () => {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let s = '';
    for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return 'ML' + s;
  };

  const handleBpGenerate = () => {
    if (!bpForm.generateCount || bpForm.generateCount < 1) { message.warning('请输入生成数量'); return; }
    const codes = [];
    const seen = new Set();
    for (let i = 1; i <= bpForm.generateCount; i++) {
      let barcode = genRandomBarcode();
      while (seen.has(barcode)) barcode = genRandomBarcode();
      seen.add(barcode);
      codes.push({ barcode });
    }
    setBpBarcodes(codes);
    message.success(`已生成 ${codes.length} 条条码`);
  };

  // 一键复制全部条码到剪贴板
  const handleBpCopy = () => {
    if (bpBarcodes.length === 0) { message.warning('请先生成条码'); return; }
    const text = bpBarcodes.map(b => b.barcode).join('\n');
    navigator.clipboard.writeText(text).then(() => {
      message.success(`已复制 ${bpBarcodes.length} 条条码`);
    }).catch(() => {
      message.error('复制失败，请手动选择复制');
    });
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
    {
      title: '物料信息', width: 260,
      render: (_, r) => {
        // 成品入库：直接显示成品名称
        if (r.type === '成品入库') {
          const name = r.extra?.productName || r.productName || '-';
          return <Tag style={{ borderRadius: 4, fontWeight: 500 }}>{name}×{r.quantity || 1}</Tag>;
        }
        const items = r.items || [];
        if (items.length === 0) return '-';
        const shown = items.slice(0, 3);
        const rest = items.length - 3;
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {shown.map((it, i) => (
              <Tag key={i} style={{ margin: 0, borderRadius: 4, fontSize: 12 }}>
                {it.materialName}×{(it.requestQty || it.assemblyQty || it.processQty || 0)}
              </Tag>
            ))}
            {rest > 0 && <span style={{ color: '#8c8c8c', fontSize: 12, lineHeight: '22px' }}>...共{items.length}种</span>}
          </div>
        );
      },
    },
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
            <Button icon={<BarcodeOutlined />} onClick={openBarcodePrint}>条码生成</Button>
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
                  { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                  { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                  { title: '物料属性', dataIndex: 'attribute', width: 80 },
                  { title: '规格型号', dataIndex: 'model', width: 120 },
                  { title: '申领数量', dataIndex: 'requestQty', width: 80, align: 'center' },
                  {
                    title: '本次出库数量', key: 'scannedQty', width: 100, align: 'center',
                    render: (_, r) => {
                      const scanned = r.scannedQty || 0;
                      const req = r.requestQty || 0;
                      return <span style={{ fontWeight: 600, color: scanned >= req ? '#52c41a' : scanned > 0 ? '#1677ff' : '#999' }}>{scanned}</span>;
                    },
                  },
                  {
                    title: '已扫条码', key: 'scannedBarcodes', width: 90, align: 'center',
                    render: (_, r) => (r.scannedBarcodes || []).length > 0
                      ? <Tag color="blue">{(r.scannedBarcodes || []).length} 条</Tag>
                      : <span style={{ color: '#bbb' }}>-</span>,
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

            {/* 扫码校验区域（移到底部） */}
            {outRecord.source !== '其它出入库' && (
              <div style={{ padding: '16px 20px', background: '#f0f5ff', borderRadius: 10, border: '2px solid #adc6ff' }}>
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
                {/* 扫码明细表格 */}
                {scanLogs.length > 0 && (
                  <Table
                    size="small"
                    pagination={false}
                    dataSource={scanLogs}
                    rowKey="id"
                    scroll={{ y: 200 }}
                    columns={[
                      { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                      { title: '条码编码', dataIndex: 'barcode', width: 160, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
                      { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                      { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => v || '-' },
                      { title: '状态', key: 'status', width: 100, render: (_, r) => {
                        if (r.status === 'success') return <Tag color="success" icon={<CheckCircleOutlined />}>成功</Tag>;
                        if (r.status === 'warning') return <Tag color="warning" icon={<WarningOutlined />}>超领</Tag>;
                        return <Tag color="error">失败</Tag>;
                      }},
                      { title: '详情', dataIndex: 'msg', width: 200 },
                    ]}
                  />
                )}
              </div>
            )}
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

              {inRecord.type === '物料退库' ? (
                <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, padding: 12, marginBottom: 12 }}>
                  <div style={{ marginBottom: 8 }}>退库物料明细：</div>
                  <Table
                    columns={[
                      { title: '序号', key: 'idx', width: 50, render: (_, __, i) => i + 1 },
                      { title: '物料名称', dataIndex: 'materialName', width: 130 },
                      { title: '物料编码', dataIndex: 'materialCode', width: 110 },
                      { title: '规格型号', dataIndex: 'model', width: 140, render: v => v || '-' },
                      { title: '单位', dataIndex: 'unit', width: 60 },
                      { title: '退库数量', dataIndex: 'qty', width: 90, align: 'center', render: v => <span style={{ fontWeight: 600 }}>{v}</span> },
                    ]}
                    dataSource={inRecord.items || []}
                    rowKey={(r) => r.materialCode}
                    pagination={false}
                    size="small"
                  />
                </div>
              ) : inRecord.source !== '其它出入库' ? (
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
                      { title: '配件条码', dataIndex: 'barcodes', width: 140, render: (v) => (v || []).length ? (v || []).map((b, i) => <Tag key={i} color="blue" style={{ marginBottom: 2 }}>{b}</Tag>) : '-' },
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

              {/* 扫码入库区域（成品入库时显示） */}
              {inRecord.source !== '其它出入库' && inRecord.type !== '物料退库' && (
                <div style={{ marginBottom: 16, padding: '16px 20px', background: '#f6ffed', borderRadius: 10, border: '2px solid #b7eb8f' }}>
                  <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, color: '#1677ff' }}>
                    <span style={{ display: 'inline-block', width: 22, height: 22, lineHeight: '22px', textAlign: 'center', borderRadius: '50%', background: '#1677ff', color: '#fff', fontSize: 12, marginRight: 6 }}>1</span>
                    扫码确认入库
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
                    <Input
                      ref={inScanInputRef}
                      value={inScanInput}
                      onChange={e => setInScanInput(e.target.value)}
                      onKeyDown={handleInScan}
                      placeholder="扫码枪扫描条码后按回车，确认入库..."
                      style={{ flex: 1, fontSize: 16, height: 44 }}
                      prefix={<ScanOutlined style={{ fontSize: 20 }} />}
                      autoFocus
                      allowClear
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
                </div>
              )}

              <div style={{ display: 'flex', gap: 40, alignItems: 'center' }}>
                {inRecord.source !== '其它出入库' && inRecord.type !== '物料退库' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: 'red' }}>*</span>产品赋码：
                    <Input value={productCode} disabled placeholder="扫码后自动填充" style={{ width: 220, background: productCode ? '#f6ffed' : '#fafafa' }} suffix={productCode ? <CheckCircleOutlined style={{ color: '#52c41a' }} /> : null} />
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

      {/* ========== 查看弹窗（与办理弹窗一致，只读） ========== */}
      <Modal
        title={viewRecord?.direction === '出库' ? '出库办理详情' : '入库办理详情'}
        open={viewModalOpen}
        onCancel={() => setViewModalOpen(false)}
        footer={<Button onClick={() => setViewModalOpen(false)}>关闭</Button>}
        width={1200}
      >
        {viewRecord && (
          <div>
            {/* 出库详情 */}
            {viewRecord.direction === '出库' && (
              <div>
                <div style={{ fontSize: 15, fontWeight: 'bold', borderLeft: '3px solid #fa8c16', paddingLeft: 8, marginBottom: 12 }}>出库信息</div>
                <div style={{ display: 'flex', gap: 40, marginBottom: 12 }}>
                  <div>出库类型：{viewRecord.type}</div>
                  <div>发起时间：{viewRecord.applyTime}</div>
                  <div>发起人：{viewRecord.applicant}</div>
                </div>
                <div style={{ marginBottom: 8 }}>{viewRecord.source === '其它出入库' ? '详细物料：' : '申领物料：'}</div>
                <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, padding: 12, marginBottom: 16 }}>
                  {viewRecord.source !== '其它出入库' && (
                    <div style={{ marginBottom: 8, fontWeight: 'bold' }}>
                      组装成品：{viewRecord.extra?.productName || '-'} &nbsp;&nbsp; 组装数量：{viewRecord.extra?.productQty || '-'}
                    </div>
                  )}
                  <Table
                    columns={viewRecord.source === '其它出入库' ? [
                      { title: '序号', key: 'idx', width: 50, render: (_, __, i) => i + 1 },
                      { title: '物料名称', dataIndex: 'materialName', width: 110 },
                      { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                      { title: '物料属性', dataIndex: 'attribute', width: 80 },
                      { title: '单位', dataIndex: 'unit', width: 60 },
                      { title: '规格型号', dataIndex: 'model', width: 130 },
                      { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
                      { title: '办理数量', dataIndex: 'processQty', width: 80, align: 'center' },
                    ] : [
                      { title: '序号', key: 'idx', width: 50, render: (_, __, i) => i + 1 },
                      { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                      { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                      { title: '物料属性', dataIndex: 'attribute', width: 80 },
                      { title: '规格型号', dataIndex: 'model', width: 120 },
                      { title: '申领数量', dataIndex: 'requestQty', width: 80, align: 'center' },
                      {
                        title: '本次出库数量', key: 'scannedQty', width: 100, align: 'center',
                        render: (_, r) => {
                          const scanned = r.scannedQty || r.outboundQty || 0;
                          const req = r.requestQty || 0;
                          return <span style={{ fontWeight: 600, color: scanned >= req ? '#52c41a' : scanned > 0 ? '#1677ff' : '#999' }}>{scanned}</span>;
                        },
                      },
                      { title: '出库仓库', dataIndex: 'warehouseName', width: 120, render: v => v || '-' },
                    ]}
                    dataSource={viewRecord.items || []}
                    rowKey={(r) => r.materialCode}
                    pagination={false}
                    size="small"
                  />
                </div>
                <div style={{ fontSize: 15, fontWeight: 'bold', borderLeft: '3px solid #fa8c16', paddingLeft: 8, marginBottom: 12 }}>出库办理</div>
                <div style={{ display: 'flex', gap: 40, alignItems: 'center' }}>
                  <div>
                    <span style={{ color: 'red' }}>*</span>出库确认：
                    <Tag color="success" icon={<CheckCircleOutlined />}>已确认出库</Tag>
                  </div>
                  <div>出库时间：{viewRecord.extra?.outboundTime || viewRecord.processTime || '-'}</div>
                  <div>办理人：{viewRecord.processor || '-'}</div>
                </div>
              </div>
            )}

            {/* 入库详情 */}
            {viewRecord.direction === '入库' && (
              <div>
                <div style={{ fontSize: 15, fontWeight: 'bold', borderLeft: '3px solid #1677ff', paddingLeft: 8, marginBottom: 12 }}>入库信息</div>
                <div style={{ display: 'flex', gap: 40, marginBottom: 12 }}>
                  <div>入库类型：{viewRecord.type}</div>
                  <div>发起时间：{viewRecord.applyTime}</div>
                  <div>发起人：{viewRecord.applicant}</div>
                </div>
                {viewRecord.type === '物料退库' ? (
                  <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, padding: 12, marginBottom: 16 }}>
                    <div style={{ marginBottom: 8 }}>退库物料明细：</div>
                    <Table
                      columns={[
                        { title: '序号', key: 'idx', width: 50, render: (_, __, i) => i + 1 },
                        { title: '物料名称', dataIndex: 'materialName', width: 130 },
                        { title: '物料编码', dataIndex: 'materialCode', width: 110 },
                        { title: '规格型号', dataIndex: 'model', width: 140, render: v => v || '-' },
                        { title: '单位', dataIndex: 'unit', width: 60 },
                        { title: '退库数量', dataIndex: 'qty', width: 90, align: 'center', render: v => <span style={{ fontWeight: 600 }}>{v}</span> },
                      ]}
                      dataSource={viewRecord.items || []}
                      rowKey={(r) => r.materialCode}
                      pagination={false}
                      size="small"
                    />
                  </div>
                ) : viewRecord.source !== '其它出入库' ? (
                  <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, padding: 12, marginBottom: 16 }}>
                    <div style={{ marginBottom: 8 }}>入库物料：</div>
                    <div style={{ display: 'flex', gap: 40, marginBottom: 8, fontWeight: 'bold' }}>
                      <span>产品名称：{viewRecord.extra?.productName || '-'}</span>
                      <span>物料属性：{viewRecord.extra?.productAttribute || '-'}</span>
                      <span>数量：{viewRecord.extra?.productQty || viewRecord.quantity}</span>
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
                        { title: '配件条码', dataIndex: 'barcodes', width: 140, render: (v) => (v || []).length ? (v || []).map((b, i) => <Tag key={i} color="blue" style={{ marginBottom: 2 }}>{b}</Tag>) : '-' },
                      ]}
                      dataSource={viewRecord.items || []}
                      rowKey={(r) => r.materialCode}
                      pagination={false}
                      size="small"
                    />
                    <div style={{ display: 'flex', gap: 40, marginTop: 8 }}>
                      <span>装配人员：{viewRecord.extra?.assembler || '-'}</span>
                      <span>装配时间：{viewRecord.extra?.assembleTime || '-'}</span>
                      <span>检验人员：{viewRecord.extra?.inspector || '-'}</span>
                      <span>检验时间：{viewRecord.extra?.inspectTime || '-'}</span>
                    </div>
                  </div>
                ) : (
                  <div style={{ border: '1px solid #d9d9d9', borderRadius: 6, padding: 12, marginBottom: 16 }}>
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
                      dataSource={viewRecord.items || []}
                      rowKey={(r) => r.materialCode}
                      pagination={false}
                      size="small"
                    />
                  </div>
                )}
                <div style={{ fontSize: 15, fontWeight: 'bold', borderLeft: '3px solid #1677ff', paddingLeft: 8, marginBottom: 12 }}>入库办理</div>
                <div style={{ display: 'flex', gap: 40, alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ color: 'red' }}>*</span>产品赋码：
                    <span style={{ padding: '4px 16px', background: '#f6ffed', border: '1px dashed #52c41a', borderRadius: 6, fontFamily: 'monospace', fontSize: 14, fontWeight: 600, letterSpacing: 2 }}>
                      {viewRecord.extra?.productCode || '-'}
                    </span>
                  </div>
                  <div>入库仓库：{viewRecord.extra?.inboundWarehouse || viewRecord.warehouseName || '-'}</div>
                  <div>办理人：{viewRecord.processor || '-'}</div>
                </div>
              </div>
            )}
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
          <Button key="confirm" type="primary" danger onClick={handleQsOutConfirm} disabled={qsOutItems.length === 0}>确认出库（{qsOutItems.length}件）</Button>,
        ]}
      >
        {/* 出库类型（字段区） */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
          <span style={{ color: 'red' }}>*</span>出库类型：
          <Select value={qsOutType} onChange={setQsOutType} style={{ width: 200 }}>
            <Select.Option value="装配领用出库">装配领用出库</Select.Option>
            <Select.Option value="出厂领用出库">出厂领用出库</Select.Option>
            <Select.Option value="销售发货出库">销售发货出库</Select.Option>
            <Select.Option value="维修出库">维修出库</Select.Option>
            <Select.Option value="施工领用出库">施工领用出库</Select.Option>
          </Select>
        </div>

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

        {/* 扫码明细（一物一码：每个条码一行） */}
        <div style={{ marginBottom: 12, fontWeight: 600, fontSize: 14 }}>扫码明细（{qsOutItems.length} 件）</div>
        {qsOutItems.length > 0 ? (
          <Table size="small" pagination={false} dataSource={qsOutItems} rowKey="id" scroll={{ y: 240 }}
            columns={[
              { title: '序号', width: 50, render: (_, __, i) => i + 1 },
              { title: '物料条码', dataIndex: 'barcode', width: 170, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{v}</span> },
              { title: '物料名称', dataIndex: 'materialName', width: 130, ellipsis: true },
              { title: '物料编码', dataIndex: 'materialCode', width: 90, ellipsis: true },
              { title: '规格型号', dataIndex: 'model', width: 110, ellipsis: true },
              { title: '单位', dataIndex: 'unit', width: 60, align: 'center' },
              { title: '所在仓库', dataIndex: 'warehouseName', width: 110, render: v => v ? <Tag color="blue">{v}</Tag> : <span style={{ color: '#ff4d4f' }}>未找到</span> },
            ]}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: 30, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请扫码添加出库物料</div>
        )}
      </Modal>

      {/* ========== 快捷扫码入库弹窗 ========== */}
      <Modal
        title={<span style={{ fontSize: 18, fontWeight: 700, color: '#52c41a' }}><ScanOutlined style={{ marginRight: 8 }} />扫码入库</span>}
        open={qsInOpen}
        onCancel={() => setQsInOpen(false)}
        width={900}
        footer={[
          <Button key="cancel" onClick={() => setQsInOpen(false)}>取消</Button>,
          <Button key="confirm" type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={handleQsInConfirm} disabled={qsInItems.length === 0}>确认入库（{qsInItems.length}件）</Button>,
        ]}
      >
        {/* 字段区：第一行 物料名称 / 第二行 入库类型 + 入库仓库 */}
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <span style={{ color: 'red' }}>*</span>物料名称：
            <Button icon={<PlusOutlined />} onClick={() => setQsMaterialPickerOpen(true)}>选择物料</Button>
            {qsInMat ? (
              <Tag color="green" closable onClose={() => setQsInMaterial('')} style={{ margin: 0, maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{qsInMat.name}（{qsInMat.code}）</Tag>
            ) : (
              <span style={{ color: '#bbb', fontSize: 13 }}>未选择</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'red' }}>*</span>入库类型：
              <Select value={qsInType} onChange={setQsInType} style={{ width: 140 }}>
                <Select.Option value="盘点入库">盘点入库</Select.Option>
                <Select.Option value="退货入库">退货入库</Select.Option>
                <Select.Option value="未施工入库">未施工入库</Select.Option>
              </Select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: 'red' }}>*</span>入库仓库：
              <Select placeholder="请选择" value={qsInWarehouse} onChange={setQsInWarehouse} style={{ width: 180 }}>
                {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
              </Select>
            </div>
          </div>
        </div>

        {/* 扫码区域 */}
        <div style={{ padding: '20px 24px', background: '#f6ffed', borderRadius: 12, border: '2px solid #b7eb8f', marginBottom: 16 }}>
          {/* 当前扫码物料提示：展示所选物料完整信息 */}
          <div style={{ marginBottom: 12, padding: '12px 14px', borderRadius: 8, background: qsInMat ? '#e6fffb' : '#fffbe6', border: `1px dashed ${qsInMat ? '#13c2c2' : '#faad14'}` }}>
            {qsInMat ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <span style={{ fontWeight: 600, color: '#08979c' }}>当前扫码入库物料：</span>
                  <span style={{ fontWeight: 700, color: '#08979c', fontSize: 17 }}>{qsInMat.name}</span>
                  <Tag color="cyan" style={{ margin: 0 }}>{qsInMat.code}</Tag>
                  <span style={{ color: '#999', fontSize: 12 }}>本次扫码的条码全部计入该物料</span>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 24px', fontSize: 13, color: '#555' }}>
                  <span>物料类别：<b>{qsInMat.categoryName || '-'}</b></span>
                  <span>物料编号：<b>{qsInMat.code}</b></span>
                  <span>规格型号：<b>{qsInMat.model || '-'}</b></span>
                  <span>生产厂家：<b>{qsInMat.manufacturerShort || '-'}</b></span>
                </div>
              </>
            ) : (
              <span style={{ color: '#d48806', fontSize: 14 }}>请先点击上方「选择物料」选择入库物料</span>
            )}
          </div>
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

        {/* 扫码明细（一物一码：每个条码一行） */}
        <div style={{ marginBottom: 12, fontWeight: 600, fontSize: 14 }}>扫码明细（{qsInItems.length} 件）</div>
        {qsInItems.length > 0 ? (
          <Table size="small" pagination={false} dataSource={qsInItems} rowKey="id" scroll={{ y: 240 }}
            columns={[
              { title: '序号', width: 50, render: (_, __, i) => i + 1 },
              { title: '物料条码', dataIndex: 'barcode', width: 170, render: v => <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{v}</span> },
              { title: '物料名称', dataIndex: 'materialName', width: 130, ellipsis: true },
              { title: '物料编码', dataIndex: 'materialCode', width: 90, ellipsis: true },
              { title: '规格型号', dataIndex: 'model', width: 110, ellipsis: true },
              { title: '单位', dataIndex: 'unit', width: 60, align: 'center' },
            ]}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: 30, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请扫码添加入库物料</div>
        )}
      </Modal>

      {/* 单选选择物料弹窗 */}
      <MaterialSinglePicker
        open={qsMaterialPickerOpen}
        onCancel={() => setQsMaterialPickerOpen(false)}
        onConfirm={handleQsInMaterialConfirm}
        existing={qsInMat ? [{ materialId: qsInMat.id }] : []}
        title="选择物料（单选）"
      />

      {/* ========== 物料条码打印弹窗 ========== */}
      <Modal title="条码生成" open={bpOpen} onCancel={() => setBpOpen(false)} width={560} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}>
        <div style={{ marginBottom: 16 }}>
          <Row gutter={16}>
            <Col span={10}>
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
              <Button type="primary" icon={<BarcodeOutlined />} onClick={handleBpCopy}>一键复制</Button>
            </div>
            <Table size="small" pagination={{ pageSize: 20 }} dataSource={bpBarcodes} rowKey="barcode"
              columns={[
                { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                { title: '条码编码', dataIndex: 'barcode', render: v => <span style={{ fontFamily: 'monospace', letterSpacing: 1 }}>{v}</span> },
              ]}
            />
          </>
        )}
      </Modal>
    </div>
  );
}
