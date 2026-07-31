import { useState, useRef } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, Input, Card, message, Space, Tag, Tabs, Tree, DatePicker, AutoComplete } from 'antd';
import { PlusOutlined, SearchOutlined, ScanOutlined, CheckCircleOutlined, BarcodeOutlined, FolderOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const FLOW_STATUSES = ['待处理', '已处理', '草稿'];

export default function AssemblyOutbound() {
  const [activeTab, setActiveTab] = useState('material');
  const [list, setList] = useState(getData('assemblyOutbounds') || []);
  const materialInfos = getData('materialInfos') || [];
  const ioRecords = getData('ioRecords') || [];
  const bomProducts = getData('bomProducts') || [];

  const save = (d) => { setList(d); setData('assemblyOutbounds', d); };
  const genOrderNo = () => dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');

  // ===== Tab1: 物料库存 =====
  const [matNameFilter, setMatNameFilter] = useState('');
  const [matCatFilter, setMatCatFilter] = useState('all');
  const materialCategories = [...new Set(materialInfos.map(m => m.categoryName))];

  const componentInventory = materialInfos.map(mat => {
    const totalInbound = ioRecords.filter(r => r.materialCode === mat.code && r.direction === '入库').reduce((sum, r) => sum + (r.quantity || 0), 0);
    const totalOutbound = ioRecords.filter(r => r.materialName === mat.name && r.direction === '出库').reduce((sum, r) => sum + (r.quantity || 0), 0);
    const assemblyOutbound = list.filter(r => r.direction === '出库' && r.status !== '草稿').reduce((sum, r) => {
      const matched = (r.items || []).filter(i => i.materialCode === mat.code);
      return sum + matched.reduce((s, i) => s + (i.qty || 0), 0);
    }, 0);
    return {
      ...mat, materialName: mat.name, materialCode: mat.code,
      categoryName: mat.categoryName, manufacturer: mat.manufacturerShort || mat.manufacturer || '-',
      model: mat.model || '-', stockQty: totalInbound - totalOutbound - assemblyOutbound,
    };
  });

  const filteredMaterial = componentInventory.filter(c => {
    const matchName = !matNameFilter || c.materialName.includes(matNameFilter);
    const matchCat = matCatFilter === 'all' || c.categoryName === matCatFilter;
    return c.stockQty > 0 && matchName && matchCat;
  });

  const materialColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 130 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100 },
    { title: '物料属性', dataIndex: 'attribute', width: 90 },
    { title: '物料类别', dataIndex: 'categoryName', width: 100 },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 110 },
    { title: '规格型号', dataIndex: 'model', width: 150 },
    { title: '当前库存数量', dataIndex: 'stockQty', width: 120, align: 'center', render: v => <span style={{ fontWeight: 'bold', color: v > 0 ? '#1677ff' : '#ff4d4f' }}>{v}</span> },
  ];

  // ===== Tab2: 物料出入库 =====
  const [ioNoFilter, setIoNoFilter] = useState('');
  const [ioDirFilter, setIoDirFilter] = useState('all');
  const [ioStatusFilter, setIoStatusFilter] = useState('all');

  const ioRecords_list = list.filter(r => r.status !== '已组装' && (r.direction === '出库' || (r.direction === '入库' && r.type === '成品入库')));
  const filteredIO = ioRecords_list.filter(r => {
    const matchNo = !ioNoFilter || r.orderNo.includes(ioNoFilter);
    const matchDir = ioDirFilter === 'all' || r.direction === ioDirFilter;
    const matchStatus = ioStatusFilter === 'all' || r.status === ioStatusFilter;
    return matchNo && matchDir && matchStatus;
  });

  const ioColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '发起时间', dataIndex: 'createTime', width: 170 },
    { title: '方向', dataIndex: 'direction', width: 80, render: v => <Tag color={v === '出库' ? 'blue' : 'green'}>{v === '出库' ? '物料申领' : '成品入库'}</Tag> },
    { title: '单号', dataIndex: 'orderNo', width: 170 },
    { title: '类型', dataIndex: 'type', width: 100 },
    {
      title: '产品/物料', width: 240,
      render: (_, r) => {
        if (r.productName) return <Tag style={{ borderRadius: 4 }}>{r.productName}</Tag>;
        const items = r.items || [];
        if (items.length === 0) return '-';
        const shown = items.slice(0, 3);
        const rest = items.length - 3;
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {shown.map((it, i) => (
              <Tag key={i} style={{ margin: 0, borderRadius: 4, fontSize: 12 }}>{it.materialName}</Tag>
            ))}
            {rest > 0 && <span style={{ color: '#8c8c8c', fontSize: 12, lineHeight: '22px' }}>...共{items.length}种</span>}
          </div>
        );
      },
    },
    { title: '成品条码', dataIndex: 'productBarcode', width: 180, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
    { title: '数量', dataIndex: 'materialQty', width: 80 },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => v === '待处理' ? <span style={{ color: '#ff4d4f' }}>{v}</span> : v === '已处理' ? <Tag color="green">{v}</Tag> : <Tag>{v}</Tag> },
    { title: '操作', width: 80, fixed: 'right', render: (_, r) => r.status === '待处理' ? <Button type="link" size="small" danger onClick={() => { save(list.map(x => x.orderNo === r.orderNo ? { ...x, status: '草稿' } : x)); message.success('已撤回'); }}>撤回</Button> : <Button type="link" size="small" onClick={() => { setViewRecord(r); setViewOpen(true); }}>查看</Button> },
  ];

  // ===== Tab3: 成品库存 =====
  const [fpNameFilter, setFpNameFilter] = useState('');
  const [fpDetailOpen, setFpDetailOpen] = useState(false);
  const [fpDetailRecord, setFpDetailRecord] = useState(null);
  const finishedProducts = list.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status === '已组装' && !r.transferred);
  const filteredFP = finishedProducts.filter(r => !fpNameFilter || r.productName?.includes(fpNameFilter));

  const fpColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '成品名称', dataIndex: 'productName', width: 160 },
    { title: '成品条码', dataIndex: 'productBarcode', width: 200, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
    { title: '组装时间', dataIndex: 'assemblyTime', width: 160, render: v => v || '-' },
    { title: '组装人员', dataIndex: 'assembler', width: 100, render: v => v || '-' },
    { title: '测试时间', dataIndex: 'inspectTime', width: 160, render: v => v || '-' },
    { title: '测试人员', dataIndex: 'inspector', width: 100, render: v => v || '-' },
    { title: '操作', width: 150, fixed: 'right', render: (_, r) => (
      <Space>
        <Button type="link" size="small" onClick={() => { setFpDetailRecord(r); setFpDetailOpen(true); }}>查看</Button>
        <Button type="primary" size="small" onClick={() => handleProductInbound(r)}>成品入库</Button>
      </Space>
    )},
  ];

  const handleProductInbound = (record) => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const newOrderNo = genOrderNo();
    // 样例数据直接提示
    if (record.id?.startsWith('sample')) {
      // 样例数据也写入出入库流水
      const sampleIORecord = {
        orderNo: newOrderNo, direction: '入库', type: '成品入库',
        source: '装配实施', quantity: 1, materialQty: 1,
        applicant: '装配人员', status: '待处理', createTime: now,
        productName: record.productName, productBarcode: record.productBarcode,
        assembler: record.assembler, assemblyTime: record.assemblyTime,
        inspector: record.inspector, inspectTime: record.inspectTime,
        items: record.items || [],
      };
      save([...list, sampleIORecord]);
      message.success('已推送至出入库办理，等待仓管员扫码入库（样例演示）');
      return;
    }
    // 新增一条待处理记录到出入库流水，同时标记原组装记录已转入
    const newRecord = {
      orderNo: newOrderNo, direction: '入库', type: '成品入库',
      source: '装配实施', quantity: 1, materialQty: 1,
      applicant: record.applicant || '装配人员', status: '待处理', createTime: now,
      productName: record.productName, productBarcode: record.productBarcode,
      assembler: record.assembler, assemblyTime: record.assemblyTime,
      inspector: record.inspector, inspectTime: record.inspectTime,
      items: record.items || [],
    };
    const updatedList = list.map(r => r.orderNo === record.orderNo ? { ...r, transferred: true } : r);
    save([...updatedList, newRecord]);
    // 同步推送到 ioProcessQueue（出入库办理页面依赖此数据）
    const ioQueue = getData('ioProcessQueue') || [];
    ioQueue.push({
      id: genId('IQ'), orderNo: newOrderNo, direction: '入库', type: '成品入库',
      source: '装配实施', quantity: 1,
      applicant: record.applicant || '装配人员',
      applyTime: now, status: '待处理',
      productName: record.productName, productBarcode: record.productBarcode,
      warehouseName: '',
      extra: {
        productName: record.productName,
        assembler: record.assembler, assemblyTime: record.assemblyTime,
        inspector: record.inspector, inspectTime: record.inspectTime,
        components: record.items || [],
      },
      items: (record.items || []).map(i => ({ ...i })),
    });
    setData('ioProcessQueue', ioQueue);
    message.success('已推送至出入库办理，等待仓管员扫码入库');
  };

  // ===== 物料申领弹窗 =====
  const [outboundModalOpen, setOutboundModalOpen] = useState(false);
  const [outboundForm] = Form.useForm();
  const [outboundItems, setOutboundItems] = useState([]);
  const [selectMaterialOpen, setSelectMaterialOpen] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [selectCatFilter, setSelectCatFilter] = useState(null);
  const [selectedMaterialKeys, setSelectedMaterialKeys] = useState([]);

  // 构建物料分类树
  const categoryList = getData('materialCategories') || [];
  const buildCategoryTree = (list) => {
    const roots = list.filter(c => !c.parentId);
    return roots.map(root => ({
      key: root.id,
      title: root.name,
      icon: <FolderOutlined />,
      children: list.filter(c => c.parentId === root.id).map(ch => ({
        key: ch.id,
        title: ch.name,
        icon: <FolderOutlined />,
        children: [],
      })),
    }));
  };
  const categoryTree = buildCategoryTree(categoryList);

  // 过滤选择物料列表
  const filteredSelectMaterials = materialInfos.filter(m => {
    const matchSearch = !materialSearch || m.name.includes(materialSearch) || m.code?.includes(materialSearch);
    const matchCat = !selectCatFilter || m.categoryName === categoryList.find(c => c.id === selectCatFilter)?.name;
    return matchSearch && matchCat;
  });

  const openOutboundModal = () => {
    setOutboundItems([]); outboundForm.resetFields();
    outboundForm.setFieldsValue({ outboundType: '组装产品' }); setOutboundModalOpen(true);
  };
  const openSelectMaterial = () => {
    setMaterialSearch(''); setSelectCatFilter(null); setSelectedMaterialKeys(outboundItems.map(i => i.id)); setSelectMaterialOpen(true);
  };
  const confirmSelectMaterial = () => {
    if (selectedMaterialKeys.length === 0) {
      message.warning('请选择至少一个物料');
      return;
    }
    const selected = materialInfos.filter(m => selectedMaterialKeys.includes(m.id));
    const existIds = new Set(outboundItems.map(i => i.id));
    const newItems = selected
      .filter(m => !existIds.has(m.id))
      .map(m => ({ id: m.id, materialName: m.name, materialCode: m.code, attribute: m.attribute, unit: m.unit || '个', model: m.model || '-', manufacturer: m.manufacturerShort || m.manufacturer || '-', qty: 1 }));
    if (newItems.length === 0) {
      message.warning('所选物料已全部添加');
      return;
    }
    setOutboundItems([...outboundItems.filter(i => existIds.has(i.id)), ...newItems]);
    setSelectMaterialOpen(false);
    message.success(`已添加 ${newItems.length} 个物料`);
  };
  const removeOutboundItem = (id) => setOutboundItems(outboundItems.filter(i => i.id !== id));
  const updateOutboundQty = (id, qty) => setOutboundItems(outboundItems.map(i => i.id === id ? { ...i, qty: qty || 0 } : i));
  const handleOutboundSave = (submit) => {
    outboundForm.validateFields().then(v => {
      if (outboundItems.length === 0) { message.warning('请先添加领用物料'); return; }
      const totalQty = outboundItems.reduce((sum, i) => sum + (i.qty || 0), 0);
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const orderNo = genOrderNo();
      save([...list, { orderNo, direction: '出库', type: v.outboundType || '组装产品', materialQty: totalQty, applicant: '装配人员', status: submit ? '待处理' : '草稿', createTime: now, items: outboundItems }]);
      // 提交时同步写入 ioProcessQueue（出入库办理页面依赖此数据）
      if (submit) {
        const ioQueue = getData('ioProcessQueue') || [];
        ioQueue.push({
          id: genId('IQ'), orderNo, direction: '出库', type: v.outboundType || '组装产品',
          source: '装配申领', quantity: totalQty,
          applicant: '装配人员', applyTime: now, status: '待处理',
          items: outboundItems.map(i => ({ ...i, requestQty: i.qty, outboundQty: 0 })),
        });
        setData('ioProcessQueue', ioQueue);
      }
      message.success(submit ? '已提交' : '草稿已保存'); setOutboundModalOpen(false);
    });
  };

  // ===== 成品装配弹窗 =====
  const [assembleOpen, setAssembleOpen] = useState(false);
  const [assembleForm] = Form.useForm();
  const [assembleComponents, setAssembleComponents] = useState([]);
  const [assembleScanInput, setAssembleScanInput] = useState('');
  const [assembleScanLogs, setAssembleScanLogs] = useState([]);
  const scanInputRef = useRef(null);
  const [assembleSelectMatOpen, setAssembleSelectMatOpen] = useState(false);
  const [assembleMatSearch, setAssembleMatSearch] = useState('');
  const [assembleSelectedMatKeys, setAssembleSelectedMatKeys] = useState([]);
  const [productBarcode, setProductBarcode] = useState('');
  const [productBarcodeConfirmed, setProductBarcodeConfirmed] = useState(false);
  const [productBarcodeScanInput, setProductBarcodeScanInput] = useState('');
  const productBarcodeScanRef = useRef(null);

  const openAssembleModal = () => {
    assembleForm.resetFields();
    setAssembleScanInput(''); setAssembleScanLogs([]);
    setAssembleComponents([]);
    setProductBarcode(''); setProductBarcodeConfirmed(false);
    setProductBarcodeScanInput('');
    setAssembleOpen(true);
  };

  // 成品条码扫码
  const handleProductBarcodeScan = (e) => {
    if (e.key !== 'Enter' || !productBarcodeScanInput.trim()) return;
    const barcode = productBarcodeScanInput.trim();
    setProductBarcode(barcode);
    setProductBarcodeConfirmed(true);
    message.success('成品条码已确认：' + barcode);
    setProductBarcodeScanInput('');
    if (scanInputRef.current) scanInputRef.current.focus();
  };
  const extractMaterialCode = (barcode) => { const match = barcode.match(/^(.+?)(\d{6})$/); return match ? match[1] : barcode; };

  const handleAssembleScan = (e) => {
    if (e.key !== 'Enter' || !assembleScanInput.trim()) return;
    const barcode = assembleScanInput.trim();
    const materialCode = extractMaterialCode(barcode);
    const mat = materialInfos.find(m => m.code === materialCode);
    if (!mat) {
      message.error('未找到该物料编码：' + materialCode);
      setAssembleScanLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, status: 'error', msg: '未找到物料' }]);
    } else {
      setAssembleComponents([...assembleComponents, { id: genId('AC'), materialName: mat.name, materialCode: mat.code, attribute: mat.attribute, unit: mat.unit || '个', model: mat.model || '-', manufacturer: mat.manufacturerShort || mat.manufacturer || '-', qty: 1, barcode, barcodes: [barcode] }]);
      message.success(`已添加：${mat.name}`);
      setAssembleScanLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: mat.name, status: 'success', msg: '匹配成功' }]);
    }
    setAssembleScanInput(''); if (scanInputRef.current) scanInputRef.current.focus();
  };

  const openAssembleSelectMat = () => { setAssembleMatSearch(''); setAssembleSelectedMatKeys([]); setAssembleSelectMatOpen(true); };
  const confirmAssembleSelectMat = () => {
    const selected = materialInfos.filter(m => assembleSelectedMatKeys.includes(m.id));
    const newComps = selected.map(m => {
      if (assembleComponents.findIndex(c => c.materialCode === m.code) >= 0) return null;
      return { id: genId('AC'), materialName: m.name, materialCode: m.code, attribute: m.attribute, unit: m.unit || '个', model: m.model || '-', manufacturer: m.manufacturerShort || m.manufacturer || '-', qty: 1, barcodes: [] };
    }).filter(Boolean);
    setAssembleComponents([...assembleComponents, ...newComps]); setAssembleSelectMatOpen(false);
    if (newComps.length > 0) message.success(`已添加 ${newComps.length} 种物料`);
  };
  const removeAssembleComponent = (id) => setAssembleComponents(assembleComponents.filter(c => c.id !== id));
  const updateAssembleQty = (id, qty) => setAssembleComponents(assembleComponents.map(c => c.id === id ? { ...c, qty: qty || 0 } : c));

  const handleAssembleSubmit = (submit) => {
    assembleForm.validateFields().then(v => {
      if (assembleComponents.length === 0) { message.warning('请先添加零部件'); return; }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const totalQty = assembleComponents.reduce((sum, c) => sum + (c.qty || 0), 0);
      save([...list, { orderNo: genOrderNo(), direction: '入库', type: '成品入库', productName: v.productName || '未命名产品', productBarcode: productBarcode || '', assemblyQty: 1, materialQty: totalQty, applicant: '装配人员', assembler: v.assembler || '', assemblyTime: v.assemblyTime ? dayjs(v.assemblyTime).format('YYYY-MM-DD HH:mm:ss') : now, inspector: v.inspector || '', inspectTime: v.inspectTime ? dayjs(v.inspectTime).format('YYYY-MM-DD HH:mm:ss') : now, status: submit ? '已组装' : '草稿', createTime: now, items: assembleComponents }]);
      message.success(submit ? '组装完成，成品已入库' : '草稿已保存'); setAssembleOpen(false);
    });
  };

  // ===== 查看弹窗 =====
  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  // 成品条码打印
  const [fpBarcodeOpen, setFpBarcodeOpen] = useState(false);
  const [fpBarcodeCount, setFpBarcodeCount] = useState(10);
  const [fpGeneratedBarcodes, setFpGeneratedBarcodes] = useState([]);

  const genFpBarcode = () => {
    const now = dayjs();
    const seq = String(Math.floor(Math.random() * 900) + 100);
    return 'CP' + now.format('YYYYMMDDHHmmss') + seq;
  };

  const handleGenFpBarcodes = () => {
    if (!fpBarcodeCount || fpBarcodeCount < 1) { message.warning('请输入生成数量'); return; }
    const codes = [];
    for (let i = 1; i <= fpBarcodeCount; i++) {
      codes.push({ barcode: genFpBarcode(), id: i });
    }
    setFpGeneratedBarcodes(codes);
    message.success(`已生成 ${codes.length} 条条码`);
  };

  const handleFpBarcodePrint = () => {
    if (fpGeneratedBarcodes.length === 0) { message.warning('请先生成条码'); return; }
    const pw = window.open('', '_blank');
    let html = '<div style="display:flex;flex-wrap:wrap;gap:12px;padding:20px">';
    fpGeneratedBarcodes.forEach(b => {
      html += '<div style="border:1px solid #333;padding:12px 16px;text-align:center;min-width:200px">';
      html += '<div style="font-size:11px;color:#666;margin-bottom:6px">成品条码</div>';
      html += '<div style="font-size:16px;font-family:monospace;letter-spacing:2px;font-weight:600">' + b.barcode + '</div>';
      html += '</div>';
    });
    html += '</div>';
    pw.document.write('<html><head><title>成品条码打印</title><style>@media print{body{margin:0}}</style></head><body>' + html + '</body></html>');
    pw.document.close(); pw.print();
    message.success('打印中...');
  };

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'material', label: '物料库存' },
        { key: 'io', label: '出入库申请记录' },
        { key: 'product', label: '成品库存' },
      ]} />
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={openOutboundModal}>物料申领</Button>
        <Button type="primary" style={{ background: '#722ed1', borderColor: '#722ed1' }} icon={<PlusOutlined />} onClick={openAssembleModal}>成品装配</Button>
      </div>

      {activeTab === 'material' && (
        <>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <Space wrap>
              <Input placeholder="物料名称" value={matNameFilter} onChange={e => setMatNameFilter(e.target.value)} style={{ width: 180 }} allowClear />
              <Select value={matCatFilter} onChange={setMatCatFilter} style={{ width: 140 }}>
                <Select.Option value="all">全部类别</Select.Option>
                {materialCategories.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}
              </Select>
              <Button type="primary" icon={<SearchOutlined />}>查询</Button>
              <Button onClick={() => { setMatNameFilter(''); setMatCatFilter('all'); }}>重置</Button>
            </Space>
          </div>
          <Table columns={materialColumns} dataSource={filteredMaterial} rowKey="materialCode" pagination={{ pageSize: 10 }} scroll={{ x: 1000 }} />
        </>
      )}

      {activeTab === 'io' && (
        <>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <Space wrap>
              <Input placeholder="单号" value={ioNoFilter} onChange={e => setIoNoFilter(e.target.value)} style={{ width: 180 }} allowClear />
              <Select value={ioDirFilter} onChange={setIoDirFilter} style={{ width: 120 }}>
                <Select.Option value="all">全部方向</Select.Option>
                <Select.Option value="出库">物料申领</Select.Option>
                <Select.Option value="入库">成品入库</Select.Option>
              </Select>
              <Select value={ioStatusFilter} onChange={setIoStatusFilter} style={{ width: 120 }}>
                <Select.Option value="all">全部状态</Select.Option>
                {FLOW_STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
              </Select>
              <Button type="primary" icon={<SearchOutlined />}>查询</Button>
              <Button onClick={() => { setIoNoFilter(''); setIoDirFilter('all'); setIoStatusFilter('all'); }}>重置</Button>
            </Space>
          </div>
          <Table columns={ioColumns} dataSource={filteredIO} rowKey="orderNo" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />
        </>
      )}

      {activeTab === 'product' && (
        <>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <Input placeholder="成品名称" value={fpNameFilter} onChange={e => setFpNameFilter(e.target.value)} style={{ width: 200 }} allowClear />
              <Button type="primary" icon={<SearchOutlined />}>查询</Button>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => {
              if (finishedProducts.length === 0) { message.warning('没有待入库的成品'); return; }
              finishedProducts.forEach(r => handleProductInbound(r));
            }}>全部成品入库</Button>
            </div>
          </div>
          <Table columns={fpColumns} dataSource={filteredFP} rowKey="orderNo" pagination={{ pageSize: 10 }} scroll={{ x: 1000 }} />
        </>
      )}

      {/* 物料申领弹窗 */}
      <Modal title="物料出库申请" open={outboundModalOpen} onCancel={() => setOutboundModalOpen(false)} width={1100} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        <Form form={outboundForm} layout="inline" requiredMark={false} style={{ marginBottom: 16 }}>
          <Form.Item name="outboundType" label={<span><span style={{ color: 'red' }}>*</span>出库类型</span>} rules={[{ required: true }]}>
            <Select style={{ width: 160 }}><Select.Option value="组装产品">组装产品</Select.Option></Select>
          </Form.Item>
        </Form>
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 12, fontWeight: 600 }}><span style={{ color: 'red' }}>*</span>申领物料：</div>
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openSelectMaterial} style={{ marginBottom: 12 }}>配件领用</Button>
          {outboundItems.length > 0 ? (
            <Table size="small" pagination={false} dataSource={outboundItems} rowKey="id" scroll={{ x: 900 }}
              columns={[
                { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName', width: 120 },
                { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                { title: '物料属性', dataIndex: 'attribute', width: 90 },
                { title: '单位', dataIndex: 'unit', width: 60 },
                { title: '规格型号', dataIndex: 'model', width: 140 },
                { title: '生产厂家', dataIndex: 'manufacturer', width: 110 },
                { title: '申领数量', width: 110, render: (_, r) => <InputNumber min={1} value={r.qty} size="small" style={{ width: 80 }} onChange={v => updateOutboundQty(r.id, v)} /> },
                { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeOutboundItem(r.id)}>移除</Button> },
              ]} />
          ) : <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请点击上方按钮添加领用物料</div>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setOutboundModalOpen(false)}>取消</Button>
          <Button type="primary" onClick={() => handleOutboundSave(true)}>完成</Button>
        </div>
      </Modal>

      {/* 选择物料弹窗 */}
      <Modal title="选择物料" open={selectMaterialOpen} onOk={confirmSelectMaterial} onCancel={() => setSelectMaterialOpen(false)} width={1000}>
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ width: 180, borderRight: '1px solid #f0f0f0', paddingRight: 16 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8 }}>物料分类</div>
            <Tree
              treeData={categoryTree}
              selectedKeys={selectCatFilter ? [selectCatFilter] : []}
              onSelect={(keys) => setSelectCatFilter(keys[0] || null)}
              defaultExpandAll
            />
          </div>
          <div style={{ flex: 1 }}>
            <Input placeholder="搜索物料名称/编码" value={materialSearch} onChange={e => setMaterialSearch(e.target.value)} style={{ width: 220, marginBottom: 12 }} allowClear />
            <Table
              size="small"
              rowSelection={{ type: 'checkbox', selectedRowKeys: selectedMaterialKeys, onChange: setSelectedMaterialKeys }}
              columns={[
                { title: '物料编码', dataIndex: 'code', width: 80 },
                { title: '物料名称', dataIndex: 'name', width: 130 },
                { title: '规格型号', dataIndex: 'model', width: 140 },
                { title: '生产厂家', dataIndex: 'manufacturerShort', width: 100 },
                { title: '单位', dataIndex: 'unit', width: 60 },
              ]}
              dataSource={filteredSelectMaterials}
              rowKey="id"
              pagination={{ pageSize: 8 }}
              scroll={{ x: 600 }}
            />
          </div>
        </div>
      </Modal>

      {/* 成品装配弹窗 */}
      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>成品装配</span>} open={assembleOpen} onCancel={() => setAssembleOpen(false)} width={1200} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        <Form form={assembleForm} layout="vertical">
        {/* 基本信息 */}
        <div style={{ marginBottom: 20 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #f0f0f0', color: '#333' }}>基本信息</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 24px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}><span style={{ color: 'red' }}>*</span> 成品名称</span>
              <div style={{ flex: 1 }}>
                <Form.Item name="productName" rules={[{ required: true, message: '请选择成品名称' }]} style={{ marginBottom: 4 }}>
                  <AutoComplete
                    placeholder="请搜索或选择成品名称"
                    options={materialInfos.filter(m => m.attribute === '成品').map(m => ({ value: m.name, label: `${m.name}（${m.code}）` }))}
                    filterOption={(input, option) => option.value.toLowerCase().includes(input.toLowerCase()) || option.label.toLowerCase().includes(input.toLowerCase())}
                    allowClear
                    style={{ width: '100%' }}
                  />
                </Form.Item>
                <div style={{ fontSize: 12, color: '#999' }}>从物料信息中选择成品属性的物料</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>组装人员</span>
              <Form.Item name="assembler" style={{ marginBottom: 0, flex: 1 }}>
                <Input placeholder="请输入" />
              </Form.Item>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>组装时间</span>
              <Form.Item name="assemblyTime" initialValue={dayjs()} style={{ marginBottom: 0, flex: 1 }}>
                <DatePicker showTime style={{ width: '100%' }} />
              </Form.Item>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>测试人员</span>
              <Form.Item name="inspector" style={{ marginBottom: 0, flex: 1 }}>
                <Input placeholder="请输入" />
              </Form.Item>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>测试时间</span>
              <Form.Item name="inspectTime" initialValue={dayjs()} style={{ marginBottom: 0, flex: 1 }}>
                <DatePicker showTime style={{ width: '100%' }} />
              </Form.Item>
            </div>
          </div>
        </div>
        </Form>
        {/* 左右并排：成品条码 + 零部件清单 */}
        <div style={{ display: 'flex', gap: 20, marginBottom: 20 }}>
          {/* 左侧：成品条码扫码 */}
          <div style={{ flex: '0 0 380px' }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #f0f0f0', color: '#333' }}>成品条码</div>
            <div style={{ padding: '14px 16px', background: '#f6ffed', borderRadius: 8, border: '2px solid #b7eb8f' }}>
              <Input
                ref={productBarcodeScanRef}
                value={productBarcodeScanInput}
                onChange={e => setProductBarcodeScanInput(e.target.value)}
                onKeyDown={handleProductBarcodeScan}
                placeholder="扫码枪扫描成品条码后按回车..."
                style={{ width: '100%', fontSize: 15, height: 42, textAlign: 'center' }}
                prefix={<ScanOutlined style={{ fontSize: 18 }} />}
                allowClear
              />
              <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                <Button type="primary" style={{ background: '#52c41a', borderColor: '#52c41a', flex: 1 }} onClick={() => {
                  const barcode = 'CP' + dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 1000).toString().padStart(3, '0');
                  setProductBarcode(barcode);
                  setProductBarcodeConfirmed(true);
                  message.success('成品条码已生成');
                }}>生成成品条码</Button>
                {productBarcode && (
                  <Button icon={<BarcodeOutlined />} onClick={() => {
                    const pw = window.open('', '_blank');
                    const productName = assembleForm.getFieldValue('productName') || '成品';
                    let html = '<div style="display:flex;flex-direction:column;align-items:center;justify-content:center;min-height:100vh;font-family:sans-serif">';
                    html += '<div style="border:2px solid #333;padding:20px 30px;text-align:center;min-width:260px">';
                    html += '<div style="font-size:15px;font-weight:600;margin-bottom:8px">' + productName + '</div>';
                    html += '<div style="font-size:22px;font-family:monospace;letter-spacing:3px;font-weight:600">' + productBarcode + '</div>';
                    html += '</div></div>';
                    pw.document.write('<html><head><title>成品条码打印</title><style>@media print{body{margin:0}}</style></head><body>' + html + '</body></html>');
                    pw.document.close();
                    setTimeout(() => pw.print(), 300);
                  }}>打印</Button>
                )}
              </div>
              {productBarcodeConfirmed && (
                <div style={{ marginTop: 10, padding: '8px 12px', background: '#fff', borderRadius: 6, border: '1px solid #d9d9d9', textAlign: 'center' }}>
                  <Tag color="success" icon={<CheckCircleOutlined />} style={{ fontSize: 12, marginBottom: 4 }}>已确认</Tag>
                  <div style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 500, color: '#333', wordBreak: 'break-all' }}>{productBarcode}</div>
                </div>
              )}
            </div>
          </div>
          {/* 右侧：零部件清单 */}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #f0f0f0', color: '#333' }}>零部件清单</div>
            <div style={{ padding: '14px 16px', background: '#f0f5ff', borderRadius: 8, border: '1px solid #adc6ff', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Input ref={scanInputRef} value={assembleScanInput} onChange={e => setAssembleScanInput(e.target.value)} onKeyDown={handleAssembleScan} placeholder="扫码枪扫描零部件条码后按回车..." style={{ flex: 1, fontSize: 14, height: 38 }} prefix={<ScanOutlined style={{ fontSize: 18 }} />} allowClear />
              </div>
              {assembleScanLogs.length > 0 && (
                <div style={{ marginTop: 8, maxHeight: 60, overflowY: 'auto', fontSize: 12 }}>
                  {assembleScanLogs.slice(-3).reverse().map(log => (
                    <div key={log.id} style={{ padding: '2px 0', color: log.status === 'success' ? '#52c41a' : '#ff4d4f' }}>
                      {log.status === 'success' ? '✅' : '❌'} {log.materialName || log.materialCode} - {log.msg}
                      <span style={{ color: '#999', marginLeft: 8 }}>{log.barcode}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {assembleComponents.length > 0 ? (
              <Table size="small" pagination={false} dataSource={assembleComponents} rowKey="id" scroll={{ x: 600 }}
                columns={[
                  { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                  { title: '条码编码', dataIndex: 'barcode', width: 150, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
                  { title: '物料名称', dataIndex: 'materialName', width: 110 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                  { title: '规格型号', dataIndex: 'model', width: 120 },
                  { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeAssembleComponent(r.id)}>移除</Button> },
                ]} />
            ) : <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请通过扫码或手动选料添加零部件</div>}
          </div>
        </div>
        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setAssembleOpen(false)}>取消</Button>
          <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => handleAssembleSubmit(true)}>组装完成</Button>
        </div>
      </Modal>

      {/* 装配选料弹窗 */}
      <Modal title="选择零部件物料" open={assembleSelectMatOpen} onCancel={() => setAssembleSelectMatOpen(false)} width={800}
        footer={[<Button key="cancel" onClick={() => setAssembleSelectMatOpen(false)}>取消</Button>, <Button key="ok" type="primary" onClick={confirmAssembleSelectMat}>确定添加</Button>]}>
        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <Input placeholder="物料名称" value={assembleMatSearch} onChange={e => setAssembleMatSearch(e.target.value)} style={{ width: 200 }} allowClear />
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
        </div>
        <Table size="small" rowKey="id" pagination={false}
          rowSelection={{ type: 'checkbox', selectedRowKeys: assembleSelectedMatKeys, onChange: setAssembleSelectedMatKeys }}
          dataSource={materialInfos.filter(m => !assembleMatSearch || m.name.includes(assembleMatSearch))}
          columns={[{ title: '序号', width: 60, render: (_, __, i) => i + 1 }, { title: '物料名称', dataIndex: 'name', width: 130 }, { title: '物料编码', dataIndex: 'code', width: 100 }, { title: '物料属性', dataIndex: 'attribute', width: 90 }, { title: '单位', dataIndex: 'unit', width: 60 }, { title: '规格型号', dataIndex: 'model', width: 140 }, { title: '生产厂家', dataIndex: 'manufacturerShort', width: 110 }]} />
      </Modal>

      {/* 查看弹窗 */}
      <Modal title="出入库详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>单号：</b>{viewRecord.orderNo}</div>
              <div><b>方向：</b><Tag color={viewRecord.direction === '出库' ? 'blue' : 'green'}>{viewRecord.direction === '出库' ? '物料申领' : '成品入库'}</Tag></div>
              <div><b>类型：</b>{viewRecord.type}</div>
              {viewRecord.productName && <div><b>产品名称：</b>{viewRecord.productName}</div>}
              <div><b>数量：</b>{viewRecord.materialQty}</div>
              <div><b>申请人：</b>{viewRecord.applicant}</div>
              <div><b>状态：</b>{viewRecord.status === '待处理' ? <span style={{ color: '#ff4d4f' }}>{viewRecord.status}</span> : <Tag color="green">{viewRecord.status}</Tag>}</div>
              {viewRecord.assembler && <div><b>组装人员：</b>{viewRecord.assembler}</div>}
              {viewRecord.inspector && <div><b>测试人员：</b>{viewRecord.inspector}</div>}
            </div>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>出库物料明细（共 {viewRecord.items ? viewRecord.items.reduce((s, it) => s + (it.qty || 0), 0) : 0} 件）</div>
            <Table size="small" pagination={false} dataSource={(() => {
              const rows = [];
              (viewRecord.items || []).forEach(item => {
                for (let i = 1; i <= (item.qty || 1); i++) {
                  rows.push({
                    id: item.id + '_' + i,
                    materialName: item.materialName,
                    materialCode: item.materialCode,
                    attribute: item.attribute,
                    unit: item.unit,
                    model: item.model,
                    manufacturer: item.manufacturer,
                    barcode: (item.materialCode || '') + String(i).padStart(6, '0'),
                  });
                }
              });
              return rows;
            })()} rowKey="id" scroll={{ x: 900 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                { title: '条码编码', dataIndex: 'barcode', width: 160, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
                { title: '物料属性', dataIndex: 'attribute', width: 80 },
                { title: '规格型号', dataIndex: 'model', width: 120, render: v => v || '-' },
                { title: '生产厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
              ]}
            />
          </div>
        )}
      </Modal>
      {/* 成品条码打印弹窗 */}
      <Modal title="成品条码打印" open={fpBarcodeOpen} onCancel={() => setFpBarcodeOpen(false)} width={700} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}>
        <div style={{ marginBottom: 16, display: 'flex', gap: 16, alignItems: 'center' }}>
          <div>
            <div style={{ marginBottom: 4, fontWeight: 500 }}>生成数量</div>
            <InputNumber min={1} max={100} value={fpBarcodeCount} onChange={v => setFpBarcodeCount(v || 1)} style={{ width: 120 }} />
          </div>
          <div style={{ paddingTop: 22 }}>
            <Button type="primary" onClick={handleGenFpBarcodes}>生成条码</Button>
          </div>
        </div>
        {fpGeneratedBarcodes.length > 0 && (
          <>
            <div style={{ marginBottom: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 500 }}>已生成 {fpGeneratedBarcodes.length} 条条码</span>
              <Button type="primary" icon={<BarcodeOutlined />} onClick={handleFpBarcodePrint}>一键打印</Button>
            </div>
            <Table size="small" pagination={{ pageSize: 20 }} dataSource={fpGeneratedBarcodes} rowKey="id"
              columns={[
                { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                { title: '条码编码', dataIndex: 'barcode', render: v => <span style={{ fontFamily: 'monospace', letterSpacing: 1, fontWeight: 500 }}>{v}</span> },
              ]}
            />
          </>
        )}
      </Modal>
      {/* 成品组成明细弹窗 */}
      <Modal title="成品组成明细" open={fpDetailOpen} onCancel={() => setFpDetailOpen(false)} footer={null} width={900}>
        {fpDetailRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20, padding: '12px 16px', background: '#f6ffed', borderRadius: 8, border: '1px solid #b7eb8f' }}>
              <div><b>成品名称：</b>{fpDetailRecord.productName}</div>
              <div><b>成品条码：</b><span style={{ fontFamily: 'monospace' }}>{fpDetailRecord.productBarcode || '-'}</span></div>
              <div><b>组装时间：</b>{fpDetailRecord.assemblyTime || '-'}</div>
              <div><b>组装人员：</b>{fpDetailRecord.assembler || '-'}</div>
              <div><b>测试时间：</b>{fpDetailRecord.inspectTime || '-'}</div>
              <div><b>测试人员：</b>{fpDetailRecord.inspector || '-'}</div>
            </div>
            <div style={{ fontWeight: 600, marginBottom: 12 }}>零部件清单：</div>
            <Table size="small" pagination={false} dataSource={fpDetailRecord.items || []} rowKey="id"
              columns={[
                { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                { title: '条码编码', dataIndex: 'barcode', width: 180, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
                { title: '物料名称', dataIndex: 'materialName', width: 140 },
                { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                { title: '规格型号', dataIndex: 'model', width: 140, render: v => v || '-' },
                { title: '生产厂家', dataIndex: 'manufacturer', width: 120, render: v => v || '-' },
                { title: '数量', dataIndex: 'qty', width: 80, align: 'center' },
              ]} />
          </div>
        )}
      </Modal>
    </Card>
  );
}
