import { useState } from 'react';
import { Table, Card, Input, Select, Button, Tabs, Tag, Space, Modal, Descriptions } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';
import dayjs from 'dayjs';

export default function InventoryManage() {
  const [activeTab, setActiveTab] = useState('finished');
  const materialInfos = getData('materialInfos') || [];
  const ioRecords = getData('ioRecords') || [];
  const assemblyOutbounds = getData('assemblyOutbounds') || [];

  // ===== 搜索条件 =====
  const [finishedBarcodeFilter, setFinishedBarcodeFilter] = useState('');
  const [finishedNameFilter, setFinishedNameFilter] = useState('');
  const [assemblerFilter, setAssemblerFilter] = useState('');
  const [componentNameFilter, setComponentNameFilter] = useState('all');

  // ===== 装配成品库存 =====
  // 从装配成品入库记录中读取已组装的成品
  const finishedProductsRaw = assemblyOutbounds
    .filter(r => r.direction === '入库' && r.type === '成品入库' && (r.status === '已组装' || r.status === '已处理'))
    .map(r => {
      // 根据成品名称从物料信息中查找对应的成品物料属性
      const productMat = materialInfos.find(m => m.name === r.productName && m.attribute === '成品');
      return {
        ...r,
        attribute: productMat?.attribute || '成品',
        materialCategory: productMat?.categoryName || '-',
        materialCode: productMat?.code || '-',
        model: productMat?.model || '-',
        manufacturer: productMat?.manufacturerShort || productMat?.manufacturer || '-',
        assembleTime: r.assemblyTime,
      };
    });
  // 按成品条码去重，保留最新的记录
  const finishedProducts = Object.values(
    finishedProductsRaw.reduce((acc, r) => {
      const key = r.productBarcode || r.orderNo;
      if (!acc[key] || new Date(r.createTime) > new Date(acc[key].createTime)) {
        acc[key] = r;
      }
      return acc;
    }, {})
  );

  // ===== 零配件库存计算 =====
  // 零配件库存 = 采购入库总量 - 已出库总量（只显示属性为零配件的物料）
  const componentInventory = materialInfos.filter(mat => mat.attribute === '零配件').map(mat => {
    // 计算该物料的入库总量（统一从 ioRecords 累加，包含采购入库、快捷扫码入库等）
    const totalInbound = ioRecords
      .filter(r => r.materialCode === mat.code && r.direction === '入库')
      .reduce((sum, r) => sum + (r.quantity || 0), 0);

    // 计算该物料的出库总量
    const totalOutbound = ioRecords
      .filter(r => r.materialName === mat.name && r.direction === '出库')
      .reduce((sum, r) => sum + (r.quantity || 0), 0);

    const stockQty = totalInbound - totalOutbound;
    const unitPrice = mat.costPrice || 0;
    const totalAmount = stockQty * unitPrice;

    return {
      materialName: mat.name,
      materialCode: mat.code,
      attribute: mat.attribute,
      categoryName: mat.categoryName,
      manufacturer: mat.manufacturerShort || mat.manufacturer || '-',
      model: mat.model || '-',
      status: mat.status,
      stockQty,
      totalAmount,
    };
  });

  // ===== 过滤 =====
  const filteredFinished = finishedProducts.filter(p => {
    const matchBarcode = !finishedBarcodeFilter || (p.productBarcode && p.productBarcode.includes(finishedBarcodeFilter));
    const matchName = !finishedNameFilter || (p.productName && p.productName.includes(finishedNameFilter));
    const matchAssembler = !assemblerFilter || (p.assembler && p.assembler.includes(assemblerFilter));
    return matchBarcode && matchName && matchAssembler;
  });

  const filteredComponents = componentInventory.filter(c => {
    return componentNameFilter === 'all' || c.materialName === componentNameFilter;
  });

  // 装配成品库存列
  const finishedColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '成品名称', dataIndex: 'productName', width: 140, render: v => v || '-' },
    { title: '成品条码', dataIndex: 'productBarcode', width: 180, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
    { title: '物料属性', dataIndex: 'attribute', width: 80, render: v => <Tag>{v}</Tag> },
    { title: '物料类别', dataIndex: 'materialCategory', width: 120 },
    { title: '物料编码', dataIndex: 'materialCode', width: 90 },
    { title: '规格型号', dataIndex: 'model', width: 150 },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
    { title: '组装人员', dataIndex: 'assembler', width: 90, render: v => v || '-' },
    { title: '组装时间', dataIndex: 'assembleTime', width: 150, render: v => v || '-' },
    { title: '检验人员', dataIndex: 'inspector', width: 90, render: v => v || '-' },
    { title: '检验时间', dataIndex: 'inspectTime', width: 150, render: v => v || '-' },
    {
      title: '操作', width: 80,
      render: (_, record) => (
        <Button type="link" size="small" onClick={() => showFinishedDetail(record)}>查看详情</Button>
      ),
    },
  ];

  // 查看详情弹窗
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRecord, setDetailRecord] = useState(null);

  const showFinishedDetail = (record) => {
    setDetailRecord(record);
    setDetailOpen(true);
  };

  // 成品组成明细表格列
  const detailComponentColumns = [
    { title: '序号', width: 50, render: (_, __, i) => i + 1 },
    { title: '条码', dataIndex: 'barcode', width: 140, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
    { title: '物料编码', dataIndex: 'materialCode', width: 90 },
    { title: '物料名称', dataIndex: 'materialName', width: 120 },
    { title: '规格型号', dataIndex: 'model', width: 130, render: v => v || '-' },
    { title: '版本', dataIndex: 'version', width: 80, render: v => v || '-' },
    { title: '厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
    { title: '供应商', dataIndex: 'supplier', width: 120, render: v => v || '-' },
  ];

  // 组件库存列
  const componentColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 130 },
    { title: '物料编码', dataIndex: 'materialCode', width: 90 },
    { title: '物料属性', dataIndex: 'attribute', width: 80, render: v => <Tag>{v}</Tag> },
    { title: '物料分类', dataIndex: 'categoryName', width: 100 },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
    { title: '规格型号', dataIndex: 'model', width: 130 },
    { title: '使用状态', dataIndex: 'status', width: 80, render: v => <Tag color={v === '启用' ? 'green' : 'red'}>{v}</Tag> },
    { title: '当前总库存数量', dataIndex: 'stockQty', width: 120, render: v => <span style={{ fontWeight: 'bold', color: v > 0 ? '#1677ff' : '#ff4d4f' }}>{v}</span> },
  ];

  // 组件物料名称选项
  const componentNames = materialInfos.map(m => m.name);

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'finished', label: '装配成品库存' },
        { key: 'component', label: '零配件库存' },
      ]} />

      {activeTab === 'finished' && (
        <>
          <div style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 500 }}>成品名称：</span>
              <Input placeholder="请输入" value={finishedNameFilter} onChange={e => setFinishedNameFilter(e.target.value)} style={{ width: 160 }} allowClear />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 500 }}>成品条码：</span>
              <Input placeholder="请输入" value={finishedBarcodeFilter} onChange={e => setFinishedBarcodeFilter(e.target.value)} style={{ width: 200 }} allowClear />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 500 }}>组装人员：</span>
              <Input placeholder="请输入" value={assemblerFilter} onChange={e => setAssemblerFilter(e.target.value)} style={{ width: 140 }} allowClear />
            </div>
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
            <Button onClick={() => { setFinishedNameFilter(''); setFinishedBarcodeFilter(''); setAssemblerFilter(''); }}>重置</Button>
          </div>
          <Table columns={finishedColumns} dataSource={filteredFinished} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
        </>
      )}

      {activeTab === 'component' && (
        <>
          <div style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ fontWeight: 500 }}>物料名称：</span>
            <Select value={componentNameFilter} onChange={setComponentNameFilter} style={{ width: 200 }} showSearch optionFilterProp="label">
              <Select.Option value="all">全部</Select.Option>
              {componentNames.map(n => <Select.Option key={n} value={n}>{n}</Select.Option>)}
            </Select>
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
          </div>
          <Table columns={componentColumns} dataSource={filteredComponents} rowKey="materialCode" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />
        </>
      )}

      {/* 成品详情弹窗 */}
      <Modal
        title="成品组成明细"
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={<Button onClick={() => setDetailOpen(false)}>关闭</Button>}
        width={1000}
      >
        {detailRecord && (
          <div>
            <Descriptions column={2} bordered size="small" style={{ marginBottom: 16 }}>
              <Descriptions.Item label="成品名称">{detailRecord.productName}</Descriptions.Item>
              <Descriptions.Item label="成品条码">{detailRecord.productBarcode}</Descriptions.Item>
              <Descriptions.Item label="物料属性"><Tag>{detailRecord.attribute}</Tag></Descriptions.Item>
              <Descriptions.Item label="物料类别">{detailRecord.materialCategory}</Descriptions.Item>
              <Descriptions.Item label="物料编码">{detailRecord.materialCode}</Descriptions.Item>
              <Descriptions.Item label="规格型号">{detailRecord.model}</Descriptions.Item>
              <Descriptions.Item label="生产厂家">{detailRecord.manufacturer}</Descriptions.Item>
              <Descriptions.Item label="组装人员">{detailRecord.assembler || '-'}</Descriptions.Item>
              <Descriptions.Item label="组装时间">{detailRecord.assembleTime || '-'}</Descriptions.Item>
              <Descriptions.Item label="检验人员">{detailRecord.inspector || '-'}</Descriptions.Item>
            </Descriptions>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>组成零配件明细</div>
            <Table
              columns={detailComponentColumns}
              dataSource={(detailRecord.items || []).map(item => {
                // 从物料信息中查找版本和供应商
                const mat = materialInfos.find(m => m.code === item.materialCode);
                return {
                  ...item,
                  barcode: (item.barcodes && item.barcodes.length > 0) ? item.barcodes[0] : (item.barcode || '-'),
                  version: mat?.version || '-',
                  supplier: mat?.suppliers?.[0]?.name || '-',
                };
              })}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ x: 900 }}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
