import { useState } from 'react';
import { Card, Input, Button, Table, Empty } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';

export default function Traceability() {
  const [productCode, setProductCode] = useState('');
  const [vesselName, setVesselName] = useState('');
  const [result, setResult] = useState(null);

  const handleSearch = () => {
    if (!productCode.trim() && !vesselName.trim()) return;

    const ioProcessQueue = getData('ioProcessQueue') || [];
    const salesOutbounds = getData('salesOutbounds') || [];

    // 从成品入库记录中查找
    const assemblyRecords = ioProcessQueue.filter(q =>
      q.direction === '入库' && q.type === '成品入库' && q.status === '已处理'
    );

    let matched = null;
    for (const record of assemblyRecords) {
      const code = record.extra?.productCode || '';
      const vessel = salesOutbounds.find(s => s.productCode === code)?.vesselName || '';
      const matchCode = !productCode.trim() || code.includes(productCode.trim());
      const matchVessel = !vesselName.trim() || vessel.includes(vesselName.trim());
      if (matchCode && matchVessel) {
        matched = { record, vesselName: vessel };
        break;
      }
    }

    setResult(matched);
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 120 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100 },
    { title: '物料属性', dataIndex: 'attribute', width: 90 },
    { title: '单位', dataIndex: 'unit', width: 70 },
    { title: '规格型号', dataIndex: 'model', width: 160 },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 110 },
    { title: '装配数量', dataIndex: 'assemblyQty', width: 90, align: 'center' },
    { title: '供应商', dataIndex: 'supplier', width: 140 },
    { title: '批次条码编号', dataIndex: 'batchCode', width: 140 },
  ];

  return (
    <div>
      {/* 搜索区 */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 100 }}>产品唯一编码</span>
            <Input placeholder="请输入" value={productCode} onChange={e => setProductCode(e.target.value)} style={{ width: 220 }} onPressEnter={handleSearch} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>船舶名称</span>
            <Input placeholder="请输入" value={vesselName} onChange={e => setVesselName(e.target.value)} style={{ width: 220 }} onPressEnter={handleSearch} />
          </div>
          <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>查询</Button>
        </div>
      </Card>

      {/* 结果区 */}
      {!result && <Card><Empty description="请输入查询条件进行溯源查询" /></Card>}

      {result && (
        <>
          {/* 产品信息 */}
          <Card style={{ marginBottom: 16, background: '#fafafa' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px 48px', fontSize: 14 }}>
              <div><span style={{ color: '#888' }}>产品唯一编码：</span>{result.record.extra?.productCode || '-'}</div>
              <div><span style={{ color: '#888' }}>装配时间：</span>{result.record.extra?.assembleTime || '-'}</div>
              <div><span style={{ color: '#888' }}>装配人员：</span>{result.record.extra?.assembler || '-'}</div>
              <div><span style={{ color: '#888' }}>测试人员：</span>{result.record.extra?.inspector || '-'}</div>
              <div><span style={{ color: '#888' }}>出库时间：</span>{result.record.extra?.outboundTime || result.record.processTime || '-'}</div>
              <div><span style={{ color: '#888' }}>安装船舶：</span>{result.vesselName || '-'}</div>
            </div>
            <div style={{ marginTop: 12, fontWeight: 'bold' }}>产品物料明细：</div>
          </Card>

          {/* 物料明细表格 */}
          <Card>
            <Table
              columns={columns}
              dataSource={result.record.items || []}
              rowKey="materialCode"
              pagination={false}
              bordered
            />
          </Card>
        </>
      )}
    </div>
  );
}

