import { useState } from 'react';
import { Table, Button, Modal, Input, InputNumber, Select, Card, message, Space, Tag, Tabs } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import ProductAssembleModal from '../components/ProductAssembleModal';

export default function AssemblyOutbound() {
  const [activeTab, setActiveTab] = useState('material');
  const [list, setList] = useState(getData('assemblyOutbounds') || []);
  const materialInfos = getData('materialInfos') || [];

  const save = (d) => { setList(d); setData('assemblyOutbounds', d); };
  const genOrderNo = () => dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');

  // ===== Tab1: 物料库存（装配部库存 = 装配领用入账 - 装配消耗） =====
  const [matNameFilter, setMatNameFilter] = useState('');
  const [matCatFilter, setMatCatFilter] = useState('all');
  const materialCategories = [...new Set(materialInfos.map(m => m.categoryName))];

  // 装配部库存流水：每次进入页面基于 assemblyOutbounds 全量重建（幂等），
  // 来源 = 已办理完成的装配领用出库入账 - 已装配完成的成品消耗扣减
  const [assemblyStockRows] = useState(() => {
    const outs = getData('assemblyOutbounds') || [];
    const rows = [];
    // 已办理完成的装配领用出库 → 入账（优先实际出库数）
    outs.filter(r => r.direction === '出库' && r.type === '装配领用出库' && r.status === '已处理')
      .forEach(r => (r.items || []).forEach(i => rows.push({ orderNo: r.orderNo, materialCode: i.materialCode, materialName: i.materialName, qty: i.outboundQty || i.qty || 0 })));
    // 已装配完成的成品（非草稿、未转移）→ 消耗扣减（同一组装批次只由当前有效记录扣一次）
    outs.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status !== '草稿' && !r.transferred)
      .forEach(r => (r.items || []).forEach(i => rows.push({ orderNo: r.orderNo + '-asm', materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
    // 已提交的物料退库（非草稿）→ 扣减（提交即减少部门库存）
    outs.filter(r => r.direction === '入库' && r.type === '物料退库' && r.status !== '草稿')
      .forEach(r => (r.items || []).forEach(i => rows.push({ orderNo: r.orderNo + '-tk', materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
    setData('assemblyStock', rows);
    return rows;
  });

  // 按物料聚合装配部可用库存
  const assemblyStockMap = {};
  assemblyStockRows.forEach(r => { assemblyStockMap[r.materialCode] = (assemblyStockMap[r.materialCode] || 0) + (r.qty || 0); });
  const componentInventory = Object.entries(assemblyStockMap)
    .filter(([, qty]) => qty > 0)
    .map(([code, qty]) => {
      const mat = materialInfos.find(m => m.code === code) || {};
      return {
        materialName: mat.name || code, materialCode: code,
        categoryName: mat.categoryName, attribute: mat.attribute, unit: mat.unit,
        manufacturer: mat.manufacturerShort || mat.manufacturer || '-',
        model: mat.model || '-', stockQty: qty,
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

  // ===== Tab2: 成品库存（已融合原成品入库记录） =====
  const [fpNameFilter, setFpNameFilter] = useState('');
  const [fpStatusFilter, setFpStatusFilter] = useState('all');
  const [fpDetailOpen, setFpDetailOpen] = useState(false);
  const [fpDetailRecord, setFpDetailRecord] = useState(null);

  // 入库状态：仅三种——已组装/历史草稿=待入库，已提交待仓管办理=入库中，办理完成=已入库
  const getInboundStatus = (r) => {
    if (r.status === '已处理') return { label: '已入库', color: 'green' };
    if (r.status === '待处理') return { label: '入库中', color: 'blue' };
    return { label: '待入库', color: 'orange' };
  };

  const finishedProducts = list.filter(r => r.direction === '入库' && r.type === '成品入库' && !r.transferred);
  // 未入库数量（待入库 + 入库中，即尚未办理完成入库的成品），随列表实时重算
  const notInboundCount = finishedProducts.filter(r => r.status !== '已处理').length;
  // 成品列表：按组装时间倒序（最新组装在最上面）
  const filteredFP = finishedProducts.filter(r => {
    const matchName = !fpNameFilter || r.productName?.includes(fpNameFilter);
    const matchStatus = fpStatusFilter === 'all' || getInboundStatus(r).label === fpStatusFilter;
    return matchName && matchStatus;
  }).sort((a, b) => (b.assemblyTime || '').localeCompare(a.assemblyTime || ''));

  const fpColumns = [
    { title: '序号', width: 50, render: (_, __, i) => i + 1 },
    { title: '成品名称', dataIndex: 'productName', width: 130, ellipsis: true },
    { title: '成品条码', dataIndex: 'productBarcode', width: 160, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
    { title: '组装时间', dataIndex: 'assemblyTime', width: 120, render: v => v || '-' },
    { title: '组装人员', dataIndex: 'assembler', width: 80, render: v => v || '-' },
    { title: '测试时间', dataIndex: 'inspectTime', width: 120, render: v => v || '-' },
    { title: '测试人员', dataIndex: 'inspector', width: 80, render: v => v || '-' },
    { title: '入库状态', width: 85, align: 'center', render: (_, r) => { const st = getInboundStatus(r); return <Tag color={st.color} style={{ margin: 0 }}>{st.label}</Tag>; } },
    { title: '入库时间', width: 130, render: (_, r) => r.status === '已处理' ? (r.processTime || '-') : '-' },
    { title: '操作', width: 120, render: (_, r) => (
      <Space size={0}>
        <Button type="link" size="small" style={{ padding: '0 6px' }} onClick={() => { setFpDetailRecord(r); setFpDetailOpen(true); }}>查看</Button>
        {/* 待入库（已组装/历史草稿）可重新推送入库；入库中可撤回；已入库仅查看 */}
        {r.status !== '已处理' && r.status !== '待处理' && <Button type="primary" size="small" style={{ padding: '0 10px' }} onClick={() => handleProductInbound(r)}>成品入库</Button>}
        {r.status === '待处理' && <Button type="link" size="small" danger style={{ padding: '0 6px' }} onClick={() => handleWithdraw(r)}>撤回</Button>}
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
      sourceOrderNo: record.orderNo,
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

  // 撤回待处理入库：状态回到「待入库」（已组装），可重新推送入库；
  // 零部件已组装消耗，不归还装配部库存；同时移除出入库办理待办
  const handleWithdraw = (r) => {
    save(list.map(x => x.orderNo === r.orderNo ? { ...x, status: '已组装' } : x));
    // 移除出入库办理待办，防止撤回后仍可办理入库
    setData('ioProcessQueue', (getData('ioProcessQueue') || []).filter(x => x.orderNo !== r.orderNo));
    message.success('已撤回，状态变为待入库，可重新推送入库');
  };

  // ===== 组件装配弹窗（原「装配领料」页迁移） =====
  const [assembleOpen, setAssembleOpen] = useState(false);

  // ===== 物料退库弹窗（原「装配领料」页迁移，基于装配部库存） =====
  const [returnOpen, setReturnOpen] = useState(false);
  const [returnSelected, setReturnSelected] = useState([]);
  const [returnQtys, setReturnQtys] = useState({});
  const [returnSearch, setReturnSearch] = useState('');
  const openReturnModal = () => { setReturnSelected([]); setReturnQtys({}); setReturnSearch(''); setReturnOpen(true); };
  // 搜索过滤后的退库物料列表
  const filteredReturnStock = componentInventory.filter(d => !returnSearch || d.materialName.includes(returnSearch) || d.materialCode.includes(returnSearch));

  const handleReturnSubmit = () => {
    const selItems = componentInventory.filter(d => returnSelected.includes(d.materialCode));
    if (selItems.length === 0) { message.warning('请先勾选要退库的物料'); return; }
    const items = selItems
      .map(d => ({ materialCode: d.materialCode, materialName: d.materialName, model: d.model, unit: d.unit, qty: returnQtys[d.materialCode] || 0 }))
      .filter(i => i.qty > 0);
    if (items.length === 0) { message.warning('请填写退库数量'); return; }
    const over = items.filter(i => i.qty > (componentInventory.find(d => d.materialCode === i.materialCode)?.stockQty || 0));
    if (over.length > 0) { message.error(`退库数量超过可用库存：${over.map(i => i.materialName).join('、')}`); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const orderNo = genOrderNo();
    const totalQty = items.reduce((s, i) => s + i.qty, 0);
    // 写入退库单（方向=入库，类型=物料退库，提交后装配部库存立即扣减）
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
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'material', label: '物料库存' },
        { key: 'product', label: '装配记录' },
      ]} tabBarExtraContent={
        <Space>
          <Button type="primary" style={{ background: '#722ed1', borderColor: '#722ed1' }} onClick={() => setAssembleOpen(true)}>组件装配</Button>
          <Button type="primary" style={{ background: '#fa8c16', borderColor: '#fa8c16' }} onClick={openReturnModal}>物料退库</Button>
        </Space>
      } />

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

      {activeTab === 'product' && (
        <>
          <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <Input placeholder="成品名称" value={fpNameFilter} onChange={e => setFpNameFilter(e.target.value)} style={{ width: 200 }} allowClear />
              <Select value={fpStatusFilter} onChange={setFpStatusFilter} style={{ width: 120 }}>
                <Select.Option value="all">全部状态</Select.Option>
                <Select.Option value="待入库">待入库</Select.Option>
                <Select.Option value="入库中">入库中</Select.Option>
                <Select.Option value="已入库">已入库</Select.Option>
              </Select>
              <Button type="primary" icon={<SearchOutlined />}>查询</Button>
              {/* 未入库数量（待入库+入库中）：直接写在按钮文本里 */}
              <Button danger>未入库（{notInboundCount}）</Button>
            </div>
          </div>
          <Table columns={fpColumns} dataSource={filteredFP} rowKey="orderNo" pagination={{ pageSize: 10 }} />
        </>
      )}

      {/* 成品组成明细弹窗 */}
      <Modal title="成品组成明细" open={fpDetailOpen} onCancel={() => setFpDetailOpen(false)} footer={null} width={900}>
        {fpDetailRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 20, padding: '12px 16px', background: '#f6ffed', borderRadius: 8, border: '1px solid #b7eb8f' }}>
              <div><b>成品名称：</b>{fpDetailRecord.productName}</div>
              <div><b>成品条码：</b><span style={{ fontFamily: 'monospace' }}>{fpDetailRecord.productBarcode || '-'}</span></div>
              {fpDetailRecord.productCategory && <div><b>产品类别：</b>{fpDetailRecord.productCategory}</div>}
              <div><b>组装时间：</b>{fpDetailRecord.assemblyTime || '-'}</div>
              <div><b>组装人员：</b>{fpDetailRecord.assembler || '-'}</div>
              <div><b>测试时间：</b>{fpDetailRecord.inspectTime || '-'}</div>
              <div><b>测试人员：</b>{fpDetailRecord.inspector || '-'}</div>
              <div><b>入库状态：</b><Tag color={getInboundStatus(fpDetailRecord).color}>{getInboundStatus(fpDetailRecord).label}</Tag></div>
              <div><b>入库时间：</b>{fpDetailRecord.status === '已处理' ? (fpDetailRecord.processTime || '-') : '-'}</div>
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

      {/* 主控箱装配弹窗 */}
      <ProductAssembleModal open={assembleOpen} onCancel={() => setAssembleOpen(false)} />
    </Card>
  );
}
