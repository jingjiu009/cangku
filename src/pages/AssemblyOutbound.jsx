import { useState, useRef } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, Input, Card, message, Space, Tag, Tabs } from 'antd';
import { PlusOutlined, SearchOutlined, ScanOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const FLOW_STATUSES = ['待处理', '已处理'];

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
    return matchName && matchCat;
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

  const ioRecords_list = list.filter(r => r.direction === '出库' || (r.direction === '入库' && r.type === '成品入库'));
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
    { title: '产品/物料', width: 140, render: (_, r) => r.productName || `${(r.items || []).length} 种物料` },
    { title: '数量', dataIndex: 'materialQty', width: 80 },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => v === '待处理' ? <span style={{ color: '#ff4d4f' }}>{v}</span> : v === '已处理' ? <Tag color="green">{v}</Tag> : <Tag>{v}</Tag> },
    { title: '操作', width: 80, fixed: 'right', render: (_, r) => r.status === '待处理' ? <Button type="link" size="small" danger onClick={() => { save(list.map(x => x.orderNo === r.orderNo ? { ...x, status: '草稿' } : x)); message.success('已撤回'); }}>撤回</Button> : <Button type="link" size="small" onClick={() => { setViewRecord(r); setViewOpen(true); }}>查看</Button> },
  ];

  // ===== Tab3: 成品库存 =====
  const [fpNameFilter, setFpNameFilter] = useState('');
  const finishedProducts = list.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status === '已组装' && !r.transferred);
  // 如果没有实际数据，展示样例数据
  const sampleFinishedProducts = finishedProducts.length > 0 ? finishedProducts : [
    { id: 'sample1', orderNo: 'ZP20250717001', productName: '智能终端一体机', assemblyQty: 2, assemblyTime: '2025-07-17 09:30:00', assembler: '张工', inspectTime: '2025-07-17 10:15:00', inspector: '李工' },
    { id: 'sample2', orderNo: 'ZP20250717002', productName: '智能终端一体机', assemblyQty: 1, assemblyTime: '2025-07-17 11:00:00', assembler: '王工', inspectTime: '2025-07-17 11:45:00', inspector: '李工' },
    { id: 'sample3', orderNo: 'ZP20250717003', productName: '数据采集终端', assemblyQty: 3, assemblyTime: '2025-07-17 14:00:00', assembler: '张工', inspectTime: '2025-07-17 15:00:00', inspector: '赵工' },
  ];
  const filteredFP = (finishedProducts.length > 0 ? finishedProducts : sampleFinishedProducts).filter(r => !fpNameFilter || r.productName?.includes(fpNameFilter));

  const fpColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '成品名称', dataIndex: 'productName', width: 160 },
    { title: '组装数量', dataIndex: 'assemblyQty', width: 90, align: 'center' },
    { title: '组装时间', dataIndex: 'assemblyTime', width: 160, render: v => v || '-' },
    { title: '组装人员', dataIndex: 'assembler', width: 100, render: v => v || '-' },
    { title: '测试时间', dataIndex: 'inspectTime', width: 160, render: v => v || '-' },
    { title: '测试人员', dataIndex: 'inspector', width: 100, render: v => v || '-' },
    { title: '操作', width: 100, fixed: 'right', render: (_, r) => (
      <Button type="primary" size="small" onClick={() => handleProductInbound(r)}>成品入库</Button>
    )},
  ];

  const handleProductInbound = (record) => {
    // 样例数据直接提示
    if (record.id?.startsWith('sample')) {
      message.success('已推送至出入库办理，等待仓管员扫码入库（样例演示）');
      return;
    }
    const ioQueue = getData('ioProcessQueue') || [];
    const newQueue = [...ioQueue, {
      id: genId('IQ'), orderNo: record.orderNo, direction: '入库', type: '成品入库',
      source: '装配实施', quantity: record.assemblyQty || 1,
      applicant: record.applicant || '装配人员',
      applyTime: dayjs().format('YYYY-MM-DD HH:mm:ss'), status: '待处理',
      productName: record.productName, warehouseName: '',
      extra: {
        productName: record.productName, assemblyQty: record.assemblyQty,
        assembler: record.assembler, assemblyTime: record.assemblyTime,
        inspector: record.inspector, inspectTime: record.inspectTime,
        components: record.items || [],
      },
      items: (record.items || []).map(i => ({ ...i })),
    }];
    setData('ioProcessQueue', newQueue);
    save(list.map(r => r.orderNo === record.orderNo ? { ...r, transferred: true } : r));
    message.success('已推送至出入库办理，等待仓管员扫码入库');
  };

  // ===== 物料申领弹窗 =====
  const [outboundModalOpen, setOutboundModalOpen] = useState(false);
  const [outboundForm] = Form.useForm();
  const [outboundItems, setOutboundItems] = useState([]);
  const [selectMaterialOpen, setSelectMaterialOpen] = useState(false);
  const [materialSearch, setMaterialSearch] = useState('');
  const [selectedMaterialKeys, setSelectedMaterialKeys] = useState([]);

  const openOutboundModal = () => {
    setOutboundItems([]); outboundForm.resetFields();
    outboundForm.setFieldsValue({ outboundType: '组装产品' }); setOutboundModalOpen(true);
  };
  const openSelectMaterial = () => {
    setMaterialSearch(''); setSelectedMaterialKeys(outboundItems.map(i => i.id)); setSelectMaterialOpen(true);
  };
  const confirmSelectMaterial = () => {
    const selected = materialInfos.filter(m => selectedMaterialKeys.includes(m.id));
    const newItems = selected.map(m => ({ id: m.id, materialName: m.name, materialCode: m.code, attribute: m.attribute, unit: m.unit || '个', model: m.model || '-', manufacturer: m.manufacturerShort || m.manufacturer || '-', qty: 1 }));
    const existIds = new Set(outboundItems.map(i => i.id));
    setOutboundItems([...outboundItems.filter(i => existIds.has(i.id)), ...newItems.filter(i => !existIds.has(i.id))]);
    setSelectMaterialOpen(false);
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

  const openAssembleModal = () => { assembleForm.resetFields(); setAssembleComponents([]); setAssembleScanInput(''); setAssembleScanLogs([]); setAssembleOpen(true); };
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
      const existIdx = assembleComponents.findIndex(c => c.materialCode === materialCode);
      if (existIdx >= 0) {
        const newComps = [...assembleComponents];
        newComps[existIdx] = { ...newComps[existIdx], qty: (newComps[existIdx].qty || 0) + 1, barcodes: [...(newComps[existIdx].barcodes || []), barcode] };
        setAssembleComponents(newComps); message.success(`${mat.name} 数量+1`);
      } else {
        setAssembleComponents([...assembleComponents, { id: genId('AC'), materialName: mat.name, materialCode: mat.code, attribute: mat.attribute, unit: mat.unit || '个', model: mat.model || '-', manufacturer: mat.manufacturerShort || mat.manufacturer || '-', qty: 1, barcodes: [barcode] }]);
        message.success(`已添加：${mat.name}`);
      }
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
      save([...list, { orderNo: genOrderNo(), direction: '入库', type: '成品入库', productName: v.productName || '未命名产品', assemblyQty: v.assemblyQty || 1, materialQty: totalQty, applicant: '装配人员', assembler: v.assembler || '', assemblyTime: v.assemblyTime || now, inspector: v.inspector || '', inspectTime: v.inspectTime || '', status: submit ? '已组装' : '草稿', createTime: now, items: assembleComponents }]);
      message.success(submit ? '组装完成，成品已入库' : '草稿已保存'); setAssembleOpen(false);
    });
  };

  // ===== 查看弹窗 =====
  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'material', label: '物料库存' },
        { key: 'io', label: '物料出入库' },
        { key: 'product', label: '成品库存' },
      ]} />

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
            <Space>
              <Button type="primary" icon={<PlusOutlined />} onClick={openOutboundModal}>物料申领</Button>
              <Button type="primary" style={{ background: '#722ed1', borderColor: '#722ed1' }} icon={<PlusOutlined />} onClick={openAssembleModal}>成品装配</Button>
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
            <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => {
              const items = finishedProducts.length > 0 ? finishedProducts : sampleFinishedProducts;
              if (items.length === 0) { message.warning('没有待入库的成品'); return; }
              items.forEach(r => handleProductInbound(r));
            }}>全部成品入库</Button>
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
          <Button type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={() => handleOutboundSave(false)}>保存草稿</Button>
          <Button type="primary" onClick={() => handleOutboundSave(true)}>提交</Button>
        </div>
      </Modal>

      {/* 选择物料弹窗 */}
      <Modal title="选择物料" open={selectMaterialOpen} onCancel={() => setSelectMaterialOpen(false)} width={800}
        footer={[<Button key="cancel" onClick={() => setSelectMaterialOpen(false)}>取消</Button>, <Button key="ok" type="primary" onClick={confirmSelectMaterial}>确定</Button>]}>
        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <Input placeholder="物料名称" value={materialSearch} onChange={e => setMaterialSearch(e.target.value)} style={{ width: 200 }} allowClear />
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
        </div>
        <Table size="small" rowKey="id" pagination={false}
          rowSelection={{ type: 'checkbox', selectedRowKeys: selectedMaterialKeys, onChange: setSelectedMaterialKeys }}
          dataSource={materialInfos.filter(m => !materialSearch || m.name.includes(materialSearch))}
          columns={[{ title: '序号', width: 60, render: (_, __, i) => i + 1 }, { title: '物料名称', dataIndex: 'name', width: 130 }, { title: '物料编码', dataIndex: 'code', width: 100 }, { title: '物料属性', dataIndex: 'attribute', width: 90 }, { title: '单位', dataIndex: 'unit', width: 60 }, { title: '规格型号', dataIndex: 'model', width: 140 }, { title: '生产厂家', dataIndex: 'manufacturerShort', width: 110 }]} />
      </Modal>

      {/* 成品装配弹窗 */}
      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>成品装配</span>} open={assembleOpen} onCancel={() => setAssembleOpen(false)} width={1100} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        <Form form={assembleForm} layout="inline" requiredMark={false} style={{ marginBottom: 16, flexWrap: 'wrap', gap: 8 }}>
          <Form.Item name="productName" label="产品名称" rules={[{ required: true, message: '请输入产品名称' }]}>
            <Select style={{ width: 180 }} placeholder="请选择产品" showSearch optionFilterProp="label">
              {bomProducts.map(p => <Select.Option key={p.id} value={p.name} label={p.name}>{p.name}</Select.Option>)}
              {bomProducts.length === 0 && <><Select.Option value="终端设备A">终端设备A</Select.Option><Select.Option value="终端设备B">终端设备B</Select.Option></>}
            </Select>
          </Form.Item>
          <Form.Item name="assemblyQty" label="组装数量" initialValue={1}><InputNumber min={1} style={{ width: 80 }} /></Form.Item>
          <Form.Item name="assembler" label="组装人员"><Input placeholder="请输入" style={{ width: 120 }} /></Form.Item>
          <Form.Item name="assemblyTime" label="组装时间" initialValue={dayjs().format('YYYY-MM-DD HH:mm:ss')}><Input placeholder="请输入" style={{ width: 160 }} /></Form.Item>
          <Form.Item name="inspector" label="测试人员"><Input placeholder="请输入" style={{ width: 120 }} /></Form.Item>
          <Form.Item name="inspectTime" label="测试时间" initialValue={dayjs().format('YYYY-MM-DD HH:mm:ss')}><Input placeholder="请输入" style={{ width: 160 }} /></Form.Item>
        </Form>
        <div style={{ marginBottom: 16, padding: '16px 20px', background: '#f0f5ff', borderRadius: 10, border: '2px solid #adc6ff' }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10, color: '#1677ff' }}><ScanOutlined style={{ marginRight: 6 }} />扫码添加零部件</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
            <Input ref={scanInputRef} value={assembleScanInput} onChange={e => setAssembleScanInput(e.target.value)} onKeyDown={handleAssembleScan} placeholder="扫码枪扫描零部件条码后按回车..." style={{ flex: 1, fontSize: 16, height: 44 }} prefix={<ScanOutlined style={{ fontSize: 20 }} />} autoFocus allowClear />
            <Button icon={<PlusOutlined />} onClick={openAssembleSelectMat}>手动选料</Button>
          </div>
          {assembleScanLogs.length > 0 && (
            <div style={{ maxHeight: 80, overflowY: 'auto', fontSize: 12 }}>
              {assembleScanLogs.slice(-5).reverse().map(log => (
                <div key={log.id} style={{ padding: '2px 0', color: log.status === 'success' ? '#52c41a' : '#ff4d4f' }}>
                  {log.status === 'success' ? '✅' : '❌'} {log.materialName || log.materialCode} - {log.msg}
                  <span style={{ color: '#999', marginLeft: 8 }}>{log.barcode}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>已用零部件清单（{assembleComponents.length} 种）</div>
          {assembleComponents.length > 0 ? (
            <Table size="small" pagination={false} dataSource={assembleComponents} rowKey="id" scroll={{ x: 900 }}
              columns={[
                { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName', width: 120 },
                { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                { title: '物料属性', dataIndex: 'attribute', width: 90 },
                { title: '单位', dataIndex: 'unit', width: 60 },
                { title: '规格型号', dataIndex: 'model', width: 130 },
                { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
                { title: '数量', width: 100, render: (_, r) => <InputNumber min={1} value={r.qty} size="small" style={{ width: 80 }} onChange={v => updateAssembleQty(r.id, v)} /> },
                { title: '已扫条码数', width: 90, align: 'center', render: (_, r) => <Tag color={(r.barcodes || []).length > 0 ? 'blue' : 'default'}>{(r.barcodes || []).length} 条</Tag> },
                { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeAssembleComponent(r.id)}>移除</Button> },
              ]} />
          ) : <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请通过扫码或手动选料添加零部件</div>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setAssembleOpen(false)}>取消</Button>
          <Button type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={() => handleAssembleSubmit(false)}>保存草稿</Button>
          <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => handleAssembleSubmit(true)}>完成组装</Button>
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
            <Table size="small" pagination={false} dataSource={viewRecord.items || []} rowKey="id"
              columns={[{ title: '序号', width: 50, render: (_, __, i) => i + 1 }, { title: '物料名称', dataIndex: 'materialName' }, { title: '物料编码', dataIndex: 'materialCode' }, { title: '物料属性', dataIndex: 'attribute' }, { title: '单位', dataIndex: 'unit' }, { title: '规格型号', dataIndex: 'model' }, { title: '生产厂家', dataIndex: 'manufacturer' }, { title: '数量', dataIndex: 'qty' }]} />
          </div>
        )}
      </Modal>
    </Card>
  );
}
