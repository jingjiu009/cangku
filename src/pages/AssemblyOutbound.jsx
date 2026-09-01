import { useState } from 'react';
import { Table, Button, Modal, Input, Select, Card, message, Space, Tag, Tabs } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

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
  const [assemblyStockRows, setAssemblyStockRows] = useState(() => {
    const outs = getData('assemblyOutbounds') || [];
    const rows = [];
    // 已办理完成的装配领用出库 → 入账（优先实际出库数）
    outs.filter(r => r.direction === '出库' && r.type === '装配领用出库' && r.status === '已处理')
      .forEach(r => (r.items || []).forEach(i => rows.push({ orderNo: r.orderNo, materialCode: i.materialCode, materialName: i.materialName, qty: i.outboundQty || i.qty || 0 })));
    // 已装配完成的成品（非草稿）→ 消耗扣减
    outs.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status !== '草稿')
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

  // 入库状态：已组装未提交=待入库，已提交待仓管办理=入库中，办理完成=已入库
  const getInboundStatus = (r) => {
    if (r.status === '已处理') return { label: '已入库', color: 'green' };
    if (r.status === '待处理') return { label: '入库中', color: 'blue' };
    if (r.status === '草稿') return { label: '草稿', color: 'default' };
    return { label: '待入库', color: 'orange' };
  };

  const finishedProducts = list.filter(r => r.direction === '入库' && r.type === '成品入库' && !r.transferred);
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
        {r.status === '已组装' && <Button type="primary" size="small" style={{ padding: '0 10px' }} onClick={() => handleProductInbound(r)}>成品入库</Button>}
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

  // 撤回待处理入库：标记草稿 + 归还装配部库存 + 移除出入库办理待办
  const handleWithdraw = (r) => {
    save(list.map(x => x.orderNo === r.orderNo ? { ...x, status: '草稿' } : x));
    // 归还装配部库存（移除该单对应的扣减流水，样例数据无流水不受影响）
    const srcNo = r.sourceOrderNo || r.orderNo;
    const rows = assemblyStockRows.filter(x => x.orderNo !== srcNo + '-asm');
    setData('assemblyStock', rows);
    setAssemblyStockRows(rows);
    // 移除出入库办理待办，防止撤回后仍可办理入库
    setData('ioProcessQueue', (getData('ioProcessQueue') || []).filter(x => x.orderNo !== r.orderNo));
    message.success('已撤回，装配部库存已归还');
  };

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'material', label: '物料库存' },
        { key: 'product', label: '装配成品库存' },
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
    </Card>
  );
}
