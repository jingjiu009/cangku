import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Tabs, Upload } from 'antd';
import { PlusOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const PART_CATEGORIES = ['配件', '成品', '循环工具', '一次性低值耗材'];
const INBOUND_TYPES = ['采购入库', '装配入库', '退货入库'];
const OUTBOUND_TYPES = ['销售出库', '内部领用', '工具领用'];
const RETURN_REASONS = ['质量问题', '错发', '恶意损坏', '其他'];
const INSPECTION_RESULTS = ['合格重新入库', '维修返工', '报废', '客户索赔'];
const AREAS = ['良品区', '待检区', '不良品区', '退货区', '报废区', '低值易耗品库'];
const DEPARTMENTS = ['硬件研发', '生产部', '行政部', '采购部'];
const RETURN_STATUSES = ['未归还', '已归还', '丢失报废'];

export default function InboundOutbound() {
  const [activeTab, setActiveTab] = useState('inbound');
  const [records, setRecords] = useState(getData('ioRecords') || []);
  const [partsCatalog, setPartsCatalog] = useState(getData('partsCatalog') || []);
  const [batchCosts, setBatchCosts] = useState(getData('batchCosts'));
  const materials = getData('materials');
  const suppliers = getData('suppliers').filter(s => s.status === '正常');

  // 搜索
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState(null);

  // 入库弹窗
  const [inboundModalOpen, setInboundModalOpen] = useState(false);
  const [inboundForm] = Form.useForm();
  const [inboundItems, setInboundItems] = useState([]);
  const [inboundType, setInboundType] = useState('采购入库');

  // 出库弹窗
  const [outboundModalOpen, setOutboundModalOpen] = useState(false);
  const [outboundForm] = Form.useForm();
  const [outboundItems, setOutboundItems] = useState([]);
  const [outboundType, setOutboundType] = useState('销售出库');

  // 配件编辑弹窗
  const [partEditOpen, setPartEditOpen] = useState(false);
  const [partEditForm] = Form.useForm();

  const saveRecords = (d) => { setRecords(d); setData('ioRecords', d); };
  const saveParts = (d) => { setPartsCatalog(d); setData('partsCatalog', d); };
  const saveBatchCosts = (d) => { setBatchCosts(d); setData('batchCosts', d); };

  // ========== 主列表过滤 ==========
  const filteredRecords = records.filter(r => {
    const matchSearch = !search ||
      r.id.includes(search) || r.department.includes(search) ||
      r.partName.includes(search) || r.manufacturer.includes(search) ||
      r.model.includes(search) || r.handler.includes(search);
    const matchDate = !dateRange || (
      dayjs(r.dateTime).isAfter(dateRange[0].startOf('day')) &&
      dayjs(r.dateTime).isBefore(dateRange[1].endOf('day'))
    );
    return matchSearch && matchDate;
  });

  // ========== 入库操作 ==========
  const openInboundModal = (type) => {
    setInboundType(type);
    inboundForm.resetFields();
    setInboundItems([]);
    setInboundModalOpen(true);
  };

  const addInboundItem = () => {
    const name = prompt('请输入配件名称:');
    if (!name) return;
    const existing = inboundItems.find(i => i.partName === name);
    if (existing) { message.error('该配件已添加'); return; }
    const mat = materials.find(m => m.name === name);
    setInboundItems([...inboundItems, {
      partName: name,
      category: mat?.category || '配件',
      manufacturer: mat?.manufacturer || '',
      model: mat?.model || '',
      version: mat?.version || '',
      supplier: '',
      unitPrice: 0,
      quantity: 1,
      applicant: '',
    }]);
  };

  const updateInboundItem = (idx, field, val) => {
    const it = [...inboundItems];
    it[idx][field] = val;
    setInboundItems(it);
  };

  const removeInboundItem = (idx) => {
    setInboundItems(inboundItems.filter((_, i) => i !== idx));
  };

  const handleInboundOk = () => {
    inboundForm.validateFields().then(v => {
      const now = new Date().toLocaleString();
      const newRecords = inboundItems.map(item => ({
        id: genId('IO'),
        dateTime: now,
        department: v.department || '',
        partCategory: item.category,
        partName: item.partName,
        manufacturer: item.manufacturer,
        model: item.model,
        version: item.version,
        quantity: item.quantity,
        direction: '入库',
        status: '已入库',
        handler: v.handler || '当前操作员',
        warehouseManager: v.warehouseManager || '',
        inboundType,
        remark: v.remark || '',
        supplier: item.supplier,
        unitPrice: item.unitPrice,
      }));
      saveRecords([...records, ...newRecords]);

      // 如果是采购入库，生成批次条码
      if (inboundType === '采购入库') {
        const newBatches = inboundItems.filter(i => i.quantity > 0).map(item => {
          const barcode = 'BC' + Date.now().toString(36).toUpperCase() + Math.random().toString(36).substr(2, 3).toUpperCase();
          return {
            id: genId('BAT'), barcode,
            materialId: item.partName, materialName: item.partName,
            supplierName: item.supplier, price: item.unitPrice,
            goodQty: item.quantity, remainQty: item.quantity,
            totalCost: item.quantity * item.unitPrice,
            date: new Date().toLocaleDateString(),
            warehouse: '主仓库', area: '良品区', shelf: '',
            status: '良品', warrantyEnd: '', source: '采购入库',
          };
        });
        saveBatchCosts([...batchCosts, ...newBatches]);
      }

      message.success(`入库成功，共 ${newRecords.length} 条记录`);
      setInboundModalOpen(false);
    });
  };

  // ========== 出库操作 ==========
  const openOutboundModal = (type) => {
    setOutboundType(type);
    outboundForm.resetFields();
    setOutboundItems([]);
    setOutboundModalOpen(true);
  };

  const scanOutboundBarcode = () => {
    const bc = prompt('请输入物料/成品条码（模拟扫码）:');
    if (!bc) return;
    const batch = batchCosts.find(b => b.barcode === bc);
    if (!batch) { message.error('条码不存在'); return; }
    if (batch.remainQty <= 0) { message.error('该批次库存不足'); return; }
    if (outboundItems.find(i => i.barcode === bc)) { message.error('该条码已添加'); return; }
    setOutboundItems([...outboundItems, {
      barcode: bc, partName: batch.materialName, category: '配件',
      manufacturer: '', model: '', version: '',
      cost: batch.price, quantity: 1, sellPrice: 0,
    }]);
  };

  const addOutboundItemManual = () => {
    const name = prompt('请输入配件/成品名称:');
    if (!name) return;
    const mat = materials.find(m => m.name === name);
    if (!mat) { message.error('物料不存在'); return; }
    if (outboundItems.find(i => i.partName === name)) { message.error('该物料已添加'); return; }
    setOutboundItems([...outboundItems, {
      barcode: '', partName: name, category: mat.category,
      manufacturer: mat.manufacturer || '', model: mat.model || '', version: mat.version || '',
      cost: 0, quantity: 1, sellPrice: 0,
    }]);
  };

  const updateOutboundItem = (idx, field, val) => {
    const it = [...outboundItems];
    it[idx][field] = val;
    setOutboundItems(it);
  };

  const removeOutboundItem = (idx) => {
    setOutboundItems(outboundItems.filter((_, i) => i !== idx));
  };

  const handleOutboundOk = () => {
    outboundForm.validateFields().then(v => {
      const now = new Date().toLocaleString();
      const totalCost = outboundItems.reduce((s, i) => s + i.cost * i.quantity, 0);
      const totalSales = outboundItems.reduce((s, i) => s + i.sellPrice * i.quantity, 0);
      const newRecords = outboundItems.map(item => ({
        id: genId('IO'),
        dateTime: now,
        department: v.department || '',
        partCategory: item.category,
        partName: item.partName,
        manufacturer: item.manufacturer,
        model: item.model,
        version: item.version,
        quantity: item.quantity,
        direction: '出库',
        status: '已出库',
        handler: v.handler || '当前操作员',
        warehouseManager: v.warehouseManager || '',
        outboundType,
        customer: v.customer || '',
        totalCost: item.cost * item.quantity,
        totalSales: item.sellPrice * item.quantity,
        remark: v.remark || '',
      }));
      saveRecords([...records, ...newRecords]);

      // 扣减批次库存
      const bcs = getData('batchCosts');
      outboundItems.forEach(i => {
        if (i.barcode) {
          const b = bcs.find(x => x.barcode === i.barcode);
          if (b) b.remainQty -= i.quantity;
        }
      });
      saveBatchCosts(bcs);

      message.success(`出库成功，共 ${newRecords.length} 条记录`);
      setOutboundModalOpen(false);
    });
  };

  // ========== 配件管理 ==========
  // 配件管理弹窗
  const [partsModalOpen, setPartsModalOpen] = useState(false);
  const [editingPart, setEditingPart] = useState(null);
  const [partsSearch, setPartsSearch] = useState('');
  const [partsCatFilter, setPartsCatFilter] = useState('all');

  const openPartsModal = (part = null) => {
    setEditingPart(part);
    if (part) {
      partEditForm.setFieldsValue(part);
    } else {
      partEditForm.resetFields();
    }
    setPartEditOpen(true);
  };

  const handlePartsEditOk = () => {
    partEditForm.validateFields().then(v => {
      if (editingPart) {
        saveParts(partsCatalog.map(p => p.id === editingPart.id ? { ...p, ...v } : p));
        message.success('配件修改成功');
      } else {
        saveParts([...partsCatalog, { ...v, id: genId('P') }]);
        message.success('配件添加成功');
      }
      setPartEditOpen(false);
    });
  };
  const deletePart = (id) => {
    saveParts(partsCatalog.filter(p => p.id !== id));
    message.success('配件已删除');
  };

  const filteredParts = partsCatalog.filter(p => {
    const matchSearch = !partsSearch || p.partName.includes(partsSearch) || p.manufacturer.includes(partsSearch);
    const matchCat = partsCatFilter === 'all' || p.category === partsCatFilter;
    return matchSearch && matchCat;
  });

  // ========== 库存查看 ==========
  const inventoryData = batchCosts.filter(b => b.remainQty > 0).map(b => {
    const mat = materials.find(m => m.id === b.materialId);
    return { ...b, categoryName: mat?.category || '' };
  });

  // ========== 主列表列定义 ==========
  const mainColumns = [
    { title: '时间', dataIndex: 'dateTime', width: 160 },
    { title: '部门', dataIndex: 'department', width: 100 },
    { title: '配件类别', dataIndex: 'partCategory', width: 100, render: v => <Tag>{v}</Tag> },
    { title: '配件名称', dataIndex: 'partName', width: 130 },
    { title: '厂家', dataIndex: 'manufacturer', width: 120 },
    { title: '型号', dataIndex: 'model', width: 100 },
    { title: '版本规格', dataIndex: 'version', width: 90 },
    { title: '数量', dataIndex: 'quantity', width: 80 },
    { title: '方向', dataIndex: 'direction', width: 80, render: v => <Tag color={v === '入库' ? 'green' : 'blue'}>{v}</Tag> },
    { title: '状态', dataIndex: 'status', width: 90, render: v => <Tag color={v.includes('已') ? 'green' : 'orange'}>{v}</Tag> },
    { title: '经办人', dataIndex: 'handler', width: 100 },
    { title: '仓管', dataIndex: 'warehouseManager', width: 90 },
    {
      title: '操作', width: 100, render: (_, r) => (
        <Button type="link" size="small" danger onClick={() => {
          saveRecords(records.filter(x => x.id !== r.id));
          message.success('记录已删除');
        }}>删除</Button>
      ),
    },
  ];

  const inventoryColumns = [
    { title: '批次条码', dataIndex: 'barcode', width: 140, render: v => <Tag color="blue">{v}</Tag> },
    { title: '物料名称', dataIndex: 'materialName', width: 130 },
    { title: '分类', dataIndex: 'categoryName', width: 100 },
    { title: '供应商', dataIndex: 'supplierName', width: 150 },
    { title: '采购单价', dataIndex: 'price', width: 100, render: v => `¥${v}` },
    { title: '入库数量', dataIndex: 'goodQty', width: 90 },
    { title: '剩余库存', dataIndex: 'remainQty', width: 90, render: v => <Tag color={v > 0 ? 'green' : 'red'}>{v}</Tag> },
    { title: '批次总成本', dataIndex: 'totalCost', width: 120, render: v => `¥${v?.toFixed(2)}` },
    { title: '库区', dataIndex: 'area', width: 90 },
    { title: '入库日期', dataIndex: 'date', width: 110 },
  ];

  const tabItems = [
    {
      key: 'inbound',
      label: '入库登记',
      children: (
        <>
          <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
            {INBOUND_TYPES.map(t => (
              <Button key={t} type="primary" onClick={() => openInboundModal(t)}>
                {t}
              </Button>
            ))}
            <Button onClick={() => setPartsModalOpen(true)}>增加配件</Button>
          </div>
          <Table columns={mainColumns.filter(c => c.dataIndex !== 'direction' || true)}
            dataSource={filteredRecords.filter(r => r.direction === '入库')}
            rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
        </>
      ),
    },
    {
      key: 'outbound',
      label: '去出库',
      children: (
        <>
          <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
            {OUTBOUND_TYPES.map(t => (
              <Button key={t} type="primary" onClick={() => openOutboundModal(t)}>
                {t}
              </Button>
            ))}
          </div>
          <Table columns={mainColumns}
            dataSource={filteredRecords.filter(r => r.direction === '出库')}
            rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
        </>
      ),
    },
    {
      key: 'inventory',
      label: '库存查看',
      children: (
        <Table columns={inventoryColumns} dataSource={inventoryData}
          rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
      ),
    },
  ];

  return (
    <Card title="进出库明细">
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <DatePicker.RangePicker onChange={(dates) => setDateRange(dates)} placeholder={['开始时间', '结束时间']} />
          <Input prefix={<SearchOutlined />} placeholder="搜索单号/部门/配件名称/厂家/型号/经办人"
            value={search} onChange={e => setSearch(e.target.value)} style={{ width: 350 }} allowClear />
        </Space>
      </div>

      {/* Tab切换 */}
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={tabItems} />

      {/* 入库登记弹窗 */}
      <Modal title={`${inboundType} - 入库登记`} open={inboundModalOpen} onOk={handleInboundOk}
        onCancel={() => setInboundModalOpen(false)} width={900}>
        <Form form={inboundForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item name="department" label="部门"><Select style={{ width: 130 }} options={DEPARTMENTS.map(d => ({ value: d, label: d }))} /></Form.Item>
            <Form.Item name="handler" label="经办人"><Input style={{ width: 120 }} /></Form.Item>
            <Form.Item name="warehouseManager" label="仓管"><Input style={{ width: 120 }} /></Form.Item>
          </Space>
          <Form.Item label="配件明细">
            <Button type="dashed" onClick={addInboundItem} block>+ 添加配件</Button>
            {inboundItems.length > 0 && (
              <Table size="small" dataSource={inboundItems} pagination={false} style={{ marginTop: 8 }}
                columns={[
                  { title: '类别', dataIndex: 'category', width: 90 },
                  { title: '配件名称', dataIndex: 'partName', width: 120 },
                  { title: '厂家', dataIndex: 'manufacturer', width: 100 },
                  { title: '型号', dataIndex: 'model', width: 90 },
                  { title: '版本规格', dataIndex: 'version', width: 90 },
                  { title: '供应商', width: 120, render: (_, __, i) => <Input value={inboundItems[i].supplier} onChange={e => updateInboundItem(i, 'supplier', e.target.value)} style={{ width: 110 }} /> },
                  { title: '单价', width: 100, render: (_, __, i) => <InputNumber min={0} precision={2} value={inboundItems[i].unitPrice} onChange={v => updateInboundItem(i, 'unitPrice', v)} prefix="¥" style={{ width: 90 }} /> },
                  { title: '数量', width: 80, render: (_, __, i) => <InputNumber min={1} value={inboundItems[i].quantity} onChange={v => updateInboundItem(i, 'quantity', v)} style={{ width: 70 }} /> },
                  { title: '操作', width: 60, render: (_, __, i) => <Button type="link" danger size="small" onClick={() => removeInboundItem(i)}>删除</Button> },
                ]}
              />
            )}
          </Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      {/* 出库办理弹窗 */}
      <Modal title={`${outboundType} - 出库办理`} open={outboundModalOpen} onOk={handleOutboundOk}
        onCancel={() => setOutboundModalOpen(false)} width={900}>
        <Form form={outboundForm} layout="vertical">
          <Space size="large" wrap>
            <Form.Item name="department" label="部门"><Select style={{ width: 130 }} options={DEPARTMENTS.map(d => ({ value: d, label: d }))} /></Form.Item>
            <Form.Item name="handler" label="经办人"><Input style={{ width: 120 }} /></Form.Item>
            <Form.Item name="warehouseManager" label="仓管"><Input style={{ width: 120 }} /></Form.Item>
            <Form.Item name="customer" label="客户"><Input style={{ width: 120 }} /></Form.Item>
          </Space>
          <Form.Item label="出库明细">
            <Space style={{ marginBottom: 8 }}>
              <Button type="dashed" onClick={scanOutboundBarcode}>+ 扫码添加</Button>
              <Button type="dashed" onClick={addOutboundItemManual}>+ 手工添加</Button>
            </Space>
            {outboundItems.length > 0 && (
              <Table size="small" dataSource={outboundItems} pagination={false} style={{ marginTop: 8 }}
                columns={[
                  { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                  { title: '配件名称', dataIndex: 'partName', width: 120 },
                  { title: '类别', dataIndex: 'category', width: 80 },
                  { title: '厂家', dataIndex: 'manufacturer', width: 100 },
                  { title: '型号', dataIndex: 'model', width: 90 },
                  { title: '版本规格', dataIndex: 'version', width: 90 },
                  { title: '数量', width: 80, render: (_, __, i) => <InputNumber min={1} value={outboundItems[i].quantity} onChange={v => updateOutboundItem(i, 'quantity', v)} style={{ width: 70 }} /> },
                  { title: '操作', width: 60, render: (_, __, i) => <Button type="link" danger size="small" onClick={() => removeOutboundItem(i)}>删除</Button> },
                ]}
              />
            )}
          </Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      {/* 配件管理弹窗 */}
      <Modal title="配件管理" open={partsModalOpen} onOk={() => setPartsModalOpen(false)}
        onCancel={() => setPartsModalOpen(false)} width={800} footer={null}>
        <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Space>
            <Select value={partsCatFilter} onChange={setPartsCatFilter} style={{ width: 120 }}
              options={[{ value: 'all', label: '全部类别' }, ...PART_CATEGORIES.map(c => ({ value: c, label: c }))]} />
            <Input prefix={<SearchOutlined />} placeholder="搜索配件名称/厂家" value={partsSearch}
              onChange={e => setPartsSearch(e.target.value)} style={{ width: 200 }} allowClear />
          </Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openPartsModal()}>新增配件</Button>
        </div>
        <Table size="small" dataSource={filteredParts} rowKey="id" pagination={{ pageSize: 8 }}
          columns={[
            { title: '配件名称', dataIndex: 'partName', width: 120 },
            { title: '类别', dataIndex: 'category', width: 90, render: v => <Tag>{v}</Tag> },
            { title: '厂家', dataIndex: 'manufacturer', width: 120 },
            { title: '型号', dataIndex: 'model', width: 100 },
            { title: '适用产品', dataIndex: 'applicableProduct', width: 120 },
            {
              title: '操作', width: 120, render: (_, r) => (
                <Space>
                  <Button type="link" size="small" onClick={() => openPartsModal(r)}>编辑</Button>
                  <Button type="link" size="small" danger onClick={() => deletePart(r.id)}>删除</Button>
                </Space>
              ),
            },
          ]}
        />
      </Modal>

      {/* 配件编辑弹窗 */}
      <Modal title={editingPart ? '编辑配件' : '新增配件'} open={partEditOpen} onOk={handlePartsEditOk}
        onCancel={() => setPartEditOpen(false)} width={600}>
        <Form form={partEditForm} layout="vertical">
          <Space size="large">
            <Form.Item name="partName" label="配件名称" rules={[{ required: true }]}><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="category" label="类别" rules={[{ required: true }]}>
              <Select style={{ width: 130 }} options={PART_CATEGORIES.map(c => ({ value: c, label: c }))} />
            </Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="manufacturer" label="厂家"><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="model" label="型号"><Input style={{ width: 120 }} /></Form.Item>
          </Space>
          <Form.Item name="applicableProduct" label="适用产品">
            <Select mode="multiple" style={{ width: '100%' }} placeholder="选择适用产品"
              options={materials.filter(m => m.category === '成品').map(m => ({ value: m.name, label: m.name }))} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
