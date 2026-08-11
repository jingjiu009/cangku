import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import MaterialCartModal from '../components/MaterialCartModal';
import ProductAssembleModal from '../components/ProductAssembleModal';

const FLOW_STATUSES = ['待处理', '已处理', '草稿'];

// 领用类型标签颜色
const TYPE_COLOR = { '装配领用出库': 'blue', '销售发货出库': 'orange', '维修领用出库': 'purple' };

// 解析设备配置文本（"名称×数量"；分隔），用于无报价单关联的实施单回退带出物料
const parseEquipConfig = (text) => {
  if (!text) return [];
  return text.split(/[；;]/).map(s => s.trim()).filter(Boolean).map(s => {
    const m = s.match(/^(.+?)[×xX*](\d+)$/);
    return m ? { name: m[1].trim(), qty: parseInt(m[2], 10) || 1 } : { name: s, qty: 1 };
  });
};

/**
 * 领用申请页面
 * 由装配库页面的「物料领用」功能独立而来：数据流、功能均不变，
 * 仅入口 UI 变化。提交后写入 assemblyOutbounds（方向=出库），
 * 并同步推送 ioProcessQueue，由「出入库办理」页面扫码出库。
 */
export default function RequisitionApply() {
  const [list, setList] = useState(getData('assemblyOutbounds') || []);
  const materialInfos = getData('materialInfos') || [];
  const [assembleOpen, setAssembleOpen] = useState(false);

  const save = (d) => { setList(d); setData('assemblyOutbounds', d); };
  const genOrderNo = () => dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');

  // ===== 装配部可用库存（供物料退库选择，实时计算） =====
  const asRows = [];
  const allOuts = getData('assemblyOutbounds') || [];
  // 已办理完成的装配领用出库 → 入账
  allOuts.filter(r => r.direction === '出库' && r.type === '装配领用出库' && r.status === '已处理')
    .forEach(r => (r.items || []).forEach(i => asRows.push({ materialCode: i.materialCode, materialName: i.materialName, qty: i.outboundQty || i.qty || 0 })));
  // 已装配完成的成品 → 消耗扣减
  allOuts.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status !== '草稿')
    .forEach(r => (r.items || []).forEach(i => asRows.push({ materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
  // 已提交的物料退库 → 扣减（提交即减少部门库存）
  allOuts.filter(r => r.direction === '入库' && r.type === '物料退库' && r.status !== '草稿')
    .forEach(r => (r.items || []).forEach(i => asRows.push({ materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
  const asMap = {};
  asRows.forEach(r => { asMap[r.materialCode] = (asMap[r.materialCode] || 0) + (r.qty || 0); });
  const deptStock = Object.entries(asMap)
    .filter(([, qty]) => qty > 0)
    .map(([code, qty]) => {
      const m = materialInfos.find(x => x.code === code) || {};
      return { materialCode: code, materialName: m.name || code, model: m.model || '-', unit: m.unit || '个', stockQty: qty };
    });

  // ===== 领用申请列表（方向=出库） =====
  const [noFilter, setNoFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const requisitionList = list.filter(r => r.direction === '出库');
  const filteredList = requisitionList.filter(r => {
    const matchNo = !noFilter || r.orderNo.includes(noFilter);
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchNo && matchStatus;
  });

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '发起时间', dataIndex: 'createTime', width: 170 },
    { title: '领用单号', dataIndex: 'orderNo', width: 170 },
    { title: '类型', dataIndex: 'type', width: 120, render: v => <Tag color={TYPE_COLOR[v] || 'default'} style={{ margin: 0 }}>{v}</Tag> },
    {
      title: '领用物料', width: 240,
      render: (_, r) => {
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
    {
      title: '关联船舶', width: 150,
      render: (_, r) => (r.vesselNames && r.vesselNames.length > 0)
        ? <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{r.vesselNames.map(n => <Tag key={n} color="cyan" style={{ margin: 0, fontSize: 12 }}>{n}</Tag>)}</div>
        : '-',
    },
    { title: '总数量', dataIndex: 'materialQty', width: 90 },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => v === '待处理' ? <span style={{ color: '#ff4d4f' }}>{v}</span> : v === '已处理' ? <Tag color="green">{v}</Tag> : <Tag>{v}</Tag> },
    { title: '操作', width: 80, fixed: 'right', render: (_, r) => r.status === '待处理' ? <Button type="link" size="small" danger onClick={() => { save(list.map(x => x.orderNo === r.orderNo ? { ...x, status: '草稿' } : x)); message.success('已撤回'); }}>撤回</Button> : <Button type="link" size="small" onClick={() => { setViewRecord(r); setViewOpen(true); }}>查看</Button> },
  ];

  // ===== 物料申领弹窗 =====
  const [outboundModalOpen, setOutboundModalOpen] = useState(false);
  const [outboundForm] = Form.useForm();
  const [outboundItems, setOutboundItems] = useState([]);
  const [selectMaterialOpen, setSelectMaterialOpen] = useState(false);
  const [selectedVesselIds, setSelectedVesselIds] = useState([]);
  const [implPickOpen, setImplPickOpen] = useState(false);
  const [pickVesselIds, setPickVesselIds] = useState([]);
  const [implSearch, setImplSearch] = useState('');
  const outboundType = Form.useWatch('outboundType', outboundForm);
  // 销售实施申请单（供装配领用出库关联选择；船舶扁平列表，key = 实施单id::船舶id）
  const impls = getData('salesImplementations') || [];
  const quotations = getData('salesQuotations') || [];
  const vesselRows = impls
    .filter(i => (i.vessels || []).length > 0 && i.status !== '草稿')
    .flatMap(i => (i.vessels || []).map(v => ({
      key: `${i.id}::${v.id}`,
      implName: i.projectName || '未命名项目',
      implId: i.id,
      vesselName: v.vesselName || '未命名',
      vesselCompany: i.companyName || '-',
      salesman: i.applicant || '-',
      productType: v.productType || '-',
      equipmentConfig: v.equipmentConfig || '-',
    })));
  const filteredVesselRows = vesselRows.filter(r => !implSearch || r.vesselName.includes(implSearch) || r.implName.includes(implSearch));
  const selectedVesselNames = selectedVesselIds.map(k => vesselRows.find(r => r.key === k)?.vesselName).filter(Boolean);
  const selectedImplNames = [...new Set(selectedVesselIds.map(k => vesselRows.find(r => r.key === k)?.implName).filter(Boolean))];
  const openOutboundModal = () => { setSelectedVesselIds([]); setOutboundItems([]); setOutboundModalOpen(true); };

  // 按选中船舶（可跨实施单）生成需领用物料：优先报价单配件清单，回退解析设备配置文本
  const buildItemsFromVessels = (keys) => {
    const merged = new Map();
    const pushItem = (name, code, model, manufacturer, qty) => {
      const key = code || name;
      const m = materialInfos.find(x => x.name === name) || materialInfos.find(x => x.code === code) || {};
      const it = merged.get(key);
      if (it) { it.qty += qty; return; }
      merged.set(key, { id: key, materialName: name, materialCode: code || m.code || name, attribute: m.attribute || '配件', unit: m.unit || '个', model: model || m.model || '-', manufacturer: manufacturer || m.manufacturerShort || m.manufacturer || '-', qty });
    };
    keys.forEach(k => {
      const [iid, vid] = k.split('::');
      const impl = impls.find(i => i.id === iid);
      const vessel = (impl?.vessels || []).find(v => v.id === vid);
      if (!impl || !vessel) return;
      const quote = impl.quotationId ? quotations.find(q => q.id === impl.quotationId) : null;
      const qv = (quote?.vessels || []).find(v => v.vesselName === vessel.vesselName);
      if (qv && (qv.accessories || []).length > 0) {
        (qv.accessories || []).forEach(a => pushItem(a.name || a.materialName || '', a.materialCode || '', a.config || a.model || '', a.manufacturer || '', a.qty || 1));
      } else {
        parseEquipConfig(vessel.equipmentConfig).forEach(p => pushItem(p.name, '', '', '', p.qty));
      }
    });
    return [...merged.values()];
  };

  // 打开实施申请单选择弹窗（船舶扁平列表）
  const openImplPick = () => { setPickVesselIds(selectedVesselIds); setImplSearch(''); setImplPickOpen(true); };
  // 确认选择：带回船舶，自动带出物料
  const confirmImplPick = () => {
    if (pickVesselIds.length === 0) { message.warning('请勾选至少一艘船舶'); return; }
    const items = buildItemsFromVessels(pickVesselIds);
    setSelectedVesselIds(pickVesselIds);
    setOutboundItems(items);
    setImplPickOpen(false);
    message.success(`已按船舶设备清单带出 ${items.length} 种物料，可继续调整数量`);
  };

  const openSelectMaterial = () => {
    setSelectMaterialOpen(true);
  };
  const confirmSelectMaterial = (cart) => {
    if (cart.length === 0) {
      message.warning('请选择至少一个物料');
      return;
    }
    const existIds = new Set(outboundItems.map(i => i.id));
    const newItems = cart
      .filter(c => !existIds.has(c.materialId))
      .map(c => {
        const m = materialInfos.find(x => x.id === c.materialId);
        return m ? { id: m.id, materialName: m.name, materialCode: m.code, attribute: m.attribute, unit: m.unit || '个', model: m.model || '-', manufacturer: m.manufacturerShort || m.manufacturer || '-', qty: c.qty || 1 } : null;
      })
      .filter(Boolean);
    if (newItems.length === 0) {
      message.warning('所选物料已全部添加');
      return;
    }
    setOutboundItems([...outboundItems, ...newItems]);
    setSelectMaterialOpen(false);
    message.success(`已添加 ${newItems.length} 个物料`);
  };
  const removeOutboundItem = (id) => setOutboundItems(outboundItems.filter(i => i.id !== id));
  const updateOutboundQty = (id, qty) => setOutboundItems(outboundItems.map(i => i.id === id ? { ...i, qty: qty || 0 } : i));
  const handleOutboundSave = (submit) => {
    outboundForm.validateFields().then(v => {
      if (outboundItems.length === 0) { message.warning('请先添加领用物料'); return; }
      const isAssemble = (v.outboundType || '装配领用出库') === '装配领用出库';
      if (isAssemble && selectedVesselNames.length === 0) { message.warning('装配领用出库请先选择关联的实施申请单船舶'); return; }
      const totalQty = outboundItems.reduce((sum, i) => sum + (i.qty || 0), 0);
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const orderNo = genOrderNo();
      const implLink = isAssemble && selectedVesselNames.length > 0 ? {
        implementationName: selectedImplNames.join('、'),
        vesselNames: selectedVesselNames,
      } : {};
      save([...list, { orderNo, direction: '出库', type: v.outboundType || '装配领用出库', materialQty: totalQty, applicant: '装配人员', status: submit ? '待处理' : '草稿', createTime: now, items: outboundItems, ...implLink }]);
      // 提交时同步写入 ioProcessQueue（出入库办理页面依赖此数据）
      if (submit) {
        const ioQueue = getData('ioProcessQueue') || [];
        ioQueue.push({
          id: genId('IQ'), orderNo, direction: '出库', type: v.outboundType || '装配领用出库',
          source: '装配申领', quantity: totalQty,
          applicant: '装配人员', applyTime: now, status: '待处理',
          items: outboundItems.map(i => ({ ...i, requestQty: i.qty, outboundQty: 0 })),
          ...implLink,
        });
        setData('ioProcessQueue', ioQueue);
      }
      message.success(submit ? '已提交' : '草稿已保存'); setOutboundModalOpen(false);
    });
  };

  // ===== 查看弹窗 =====
  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  // ===== 物料退库弹窗 =====
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnSelected, setReturnSelected] = useState([]);
  const [returnQtys, setReturnQtys] = useState({});
  const [returnSearch, setReturnSearch] = useState('');
  const openReturnModal = () => { setReturnSelected([]); setReturnQtys({}); setReturnSearch(''); setReturnOpen(true); };
  // 搜索过滤后的退库物料列表
  const filteredReturnStock = deptStock.filter(d => !returnSearch || d.materialName.includes(returnSearch) || d.materialCode.includes(returnSearch));

  const handleReturnSubmit = () => {
    const selItems = deptStock.filter(d => returnSelected.includes(d.materialCode));
    if (selItems.length === 0) { message.warning('请先勾选要退库的物料'); return; }
    const items = selItems
      .map(d => ({ materialCode: d.materialCode, materialName: d.materialName, model: d.model, unit: d.unit, qty: returnQtys[d.materialCode] || 0 }))
      .filter(i => i.qty > 0);
    if (items.length === 0) { message.warning('请填写退库数量'); return; }
    const over = items.filter(i => i.qty > (deptStock.find(d => d.materialCode === i.materialCode)?.stockQty || 0));
    if (over.length > 0) { message.error(`退库数量超过可用库存：${over.map(i => i.materialName).join('、')}`); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const orderNo = genOrderNo();
    const totalQty = items.reduce((s, i) => s + i.qty, 0);
    // 写入退库单（方向=入库，类型=物料退库，提交后部门库存立即扣减）
    save([...list, { orderNo, direction: '入库', type: '物料退库', materialQty: totalQty, applicant: '装配人员', status: '待处理', createTime: now, items }]);
    // 推送至出入库办理（办理通过后仓库库存增加）
    const ioQueue = getData('ioProcessQueue') || [];
    ioQueue.push({
      id: genId('IQ'), orderNo, direction: '入库', type: '物料退库',
      source: '物料退库', quantity: totalQty,
      applicant: '装配人员', applyTime: now, status: '待处理',
      items: items.map(i => ({ ...i, requestQty: i.qty, processQty: i.qty })),
      warehouseName: '',
    });
    setData('ioProcessQueue', ioQueue);
    message.success('退库申请已提交，等待仓管办理入库');
    setReturnOpen(false);
  };

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <Space wrap>
          <Input placeholder="领用单号" value={noFilter} onChange={e => setNoFilter(e.target.value)} style={{ width: 180 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }}>
            <Select.Option value="all">全部状态</Select.Option>
            {FLOW_STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
          <Button onClick={() => { setNoFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Space>
          <Button type="primary" icon={<PlusOutlined />} onClick={openOutboundModal}>物料申领</Button>
          <Button type="primary" style={{ background: '#13c2c2', borderColor: '#13c2c2' }} icon={<PlusOutlined />} onClick={openReturnModal}>物料退库</Button>
          <Button type="primary" style={{ background: '#722ed1', borderColor: '#722ed1' }} icon={<PlusOutlined />} onClick={() => setAssembleOpen(true)}>成品装配</Button>
        </Space>
      </div>

      <Table columns={columns} dataSource={filteredList} rowKey="orderNo" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />

      {/* 物料申领弹窗 */}
      <Modal title="物料出库申请" open={outboundModalOpen} onCancel={() => setOutboundModalOpen(false)} width={1100} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        <Form form={outboundForm} layout="inline" requiredMark={false} style={{ marginBottom: 16 }}>
          <Form.Item name="outboundType" label={<span><span style={{ color: 'red' }}>*</span>出库类型</span>} rules={[{ required: true }]}>
            <Select style={{ width: 200 }} onChange={() => { setSelectedVesselIds([]); setOutboundItems([]); }}>
              <Select.Option value="装配领用出库">装配领用出库</Select.Option>
              <Select.Option value="销售发货出库">销售发货出库</Select.Option>
              <Select.Option value="维修领用出库">维修领用出库</Select.Option>
            </Select>
          </Form.Item>
        </Form>
        {outboundType === '装配领用出库' && (
          <div style={{ marginBottom: 16, padding: '12px 14px', background: '#f0f5ff', borderRadius: 8, border: '1px solid #adc6ff' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <span style={{ fontWeight: 600 }}><span style={{ color: 'red' }}>*</span>关联实施申请单</span>
              <Button size="small" type="primary" icon={<SearchOutlined />} onClick={openImplPick}>选择实施申请单</Button>
            </div>
            {selectedVesselNames.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px 24px', fontSize: 13 }}>
                <div><b>所属实施申请单：</b>{selectedImplNames.join('、')}</div>
                <div><b>已选船舶：</b>{selectedVesselNames.join('、')}</div>
                <div><b>已带出物料：</b>{outboundItems.length} 种</div>
              </div>
            ) : (
              <div style={{ color: '#999', fontSize: 13 }}>点击右侧按钮选择实施申请单，在船舶列表中勾选后自动带出需领用物料</div>
            )}
          </div>
        )}
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 12, fontWeight: 600 }}><span style={{ color: 'red' }}>*</span>申领物料：</div>
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openSelectMaterial} style={{ marginBottom: 12 }}>物料领用</Button>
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

      {/* 选择实施申请单弹窗（船舶扁平列表） */}
      <Modal title="选择实施申请单" open={implPickOpen} onCancel={() => setImplPickOpen(false)} width={1000}
        footer={[
          <Button key="cancel" onClick={() => setImplPickOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" onClick={confirmImplPick}>确定</Button>,
        ]}>
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Input placeholder="搜索船舶名称 / 实施申请单" value={implSearch} onChange={e => setImplSearch(e.target.value)} style={{ width: 260 }} allowClear prefix={<SearchOutlined />} />
          <span style={{ color: '#999', fontSize: 13 }}>共 {filteredVesselRows.length} 艘船舶</span>
        </div>
        <Table
          size="small" rowKey="key" dataSource={filteredVesselRows}
          rowSelection={{ selectedRowKeys: pickVesselIds, onChange: setPickVesselIds }}
          pagination={{ pageSize: 8, showTotal: t => `共 ${t} 艘` }}
          columns={[
            { title: '船舶名称', dataIndex: 'vesselName', width: 130, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
            { title: '船舶单位', dataIndex: 'vesselCompany', width: 190 },
            { title: '业务人员', dataIndex: 'salesman', width: 100, render: v => v || '-' },
            { title: '产品类型', dataIndex: 'productType', width: 150, render: v => v || '-' },
          ]}
        />
      </Modal>

      {/* 选择物料弹窗（购物车式） */}
      <MaterialCartModal
        open={selectMaterialOpen}
        onCancel={() => setSelectMaterialOpen(false)}
        existing={outboundItems.map(i => ({ materialId: i.id, qty: i.qty || 1 }))}
        onConfirm={confirmSelectMaterial}
        title="选择物料"
      />

      {/* 查看弹窗 */}
      <Modal title="领用详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>领用单号：</b>{viewRecord.orderNo}</div>
              <div><b>类型：</b><Tag color={TYPE_COLOR[viewRecord.type] || 'default'}>{viewRecord.type}</Tag></div>
              <div><b>发起时间：</b>{viewRecord.createTime}</div>
              <div><b>数量：</b>{viewRecord.materialQty}</div>
              <div><b>申请人：</b>{viewRecord.applicant}</div>
              <div><b>状态：</b>{viewRecord.status === '待处理' ? <span style={{ color: '#ff4d4f' }}>{viewRecord.status}</span> : viewRecord.status === '已处理' ? <Tag color="green">{viewRecord.status}</Tag> : <Tag>{viewRecord.status}</Tag>}</div>
              {viewRecord.implementationName && <div><b>关联实施申请单：</b>{viewRecord.implementationName}</div>}
              {(viewRecord.vesselNames || []).length > 0 && <div><b>关联船舶：</b>{viewRecord.vesselNames.join('、')}</div>}
            </div>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>领用物料明细（共 {viewRecord.items ? viewRecord.items.reduce((s, it) => s + (it.qty || 0), 0) : 0} 件）</div>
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

      {/* 物料退库弹窗 */}
      <Modal title="物料退库" open={returnOpen} onCancel={() => setReturnOpen(false)} width={900}
        footer={[
          <Button key="cancel" onClick={() => setReturnOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" style={{ background: '#13c2c2', borderColor: '#13c2c2' }} onClick={handleReturnSubmit}>提交退库</Button>,
        ]}>
        <div style={{ marginBottom: 12, padding: '10px 14px', background: '#e6fffb', borderRadius: 6, border: '1px solid #87e8de', color: '#08979c', fontSize: 13 }}>
          从装配部库存中选择物料退回仓库，提交后推送至「出入库办理」办理入库，仓库库存将在办理通过后增加。
        </div>
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Input placeholder="物料名称 / 物料编码" value={returnSearch} onChange={e => setReturnSearch(e.target.value)} style={{ width: 240 }} allowClear prefix={<SearchOutlined />} />
          <span style={{ color: '#999', fontSize: 13 }}>共 {filteredReturnStock.length} 种物料</span>
        </div>
        <Table
          rowSelection={{ selectedRowKeys: returnSelected, onChange: setReturnSelected }}
          dataSource={filteredReturnStock}
          rowKey="materialCode"
          size="small"
          pagination={{ pageSize: 8, showTotal: t => `共 ${t} 种` }}
          columns={[
            { title: '序号', width: 50, render: (_, __, i) => i + 1 },
            { title: '物料名称', dataIndex: 'materialName', width: 140 },
            { title: '物料编码', dataIndex: 'materialCode', width: 110 },
            { title: '规格型号', dataIndex: 'model', width: 140, render: v => v || '-' },
            { title: '单位', dataIndex: 'unit', width: 60 },
            { title: '可用数量', dataIndex: 'stockQty', width: 90, align: 'center', render: v => <span style={{ fontWeight: 600, color: '#1677ff' }}>{v}</span> },
            {
              title: '退库数量', width: 110, align: 'center',
              render: (_, r) => (
                <InputNumber
                  min={1}
                  max={r.stockQty}
                  value={returnQtys[r.materialCode]}
                  onChange={v => setReturnQtys({ ...returnQtys, [r.materialCode]: v || 0 })}
                  disabled={!returnSelected.includes(r.materialCode)}
                  style={{ width: 80 }}
                  size="small"
                />
              ),
            },
          ]}
        />
      </Modal>

      {/* 成品装配弹窗 */}
      <ProductAssembleModal open={assembleOpen} onCancel={() => setAssembleOpen(false)} />
    </Card>
  );
}
