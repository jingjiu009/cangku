import { useState } from 'react';
import { Card, Input, Button, Table, Empty, Tag, Descriptions } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';

export default function Traceability() {
  const [barcode, setBarcode] = useState('');
  const [result, setResult] = useState(null);

  const handleSearch = () => {
    if (!barcode.trim()) return;

    const assemblyOutbounds = getData('assemblyOutbounds') || [];
    const ioProcessQueue = getData('ioProcessQueue') || [];

    // 优先从 assemblyOutbounds 中查找（成品库存中的记录）
    let matched = assemblyOutbounds.find(r =>
      r.direction === '入库' && r.type === '成品入库' && r.productBarcode === barcode.trim()
    );

    // 如果没找到，从 ioProcessQueue 中查找（已提交入库办理的记录）
    if (!matched) {
      const queueRecord = ioProcessQueue.find(q =>
        q.direction === '入库' && q.type === '成品入库' && q.productBarcode === barcode.trim()
      );
      if (queueRecord) {
        matched = {
          orderNo: queueRecord.orderNo,
          productName: queueRecord.productName,
          productBarcode: queueRecord.productBarcode,
          assembler: queueRecord.extra?.assembler || '',
          assemblyTime: queueRecord.extra?.assemblyTime || '',
          inspector: queueRecord.extra?.inspector || '',
          inspectTime: queueRecord.extra?.inspectTime || '',
          items: queueRecord.extra?.components || queueRecord.items || [],
          status: queueRecord.status,
        };
      }
    }

    // 如果后端数据中没有，从样例数据中查找
    if (!matched) {
      const sampleData = [
        { id: 'sample1', orderNo: 'ZP20250717001', productName: '智能终端一体机', productBarcode: 'CP20250717093000101', assemblyTime: '2025-07-17 09:30:00', assembler: '张工', inspectTime: '2025-07-17 10:15:00', inspector: '李工', status: '已组装', items: [
          { id: 'si1', materialName: '主控电路板V2', materialCode: '0001', model: 'PCB-M3', manufacturer: '华为技术', qty: 1, barcode: 'PCB0001001' },
          { id: 'si2', materialName: '智能终端外壳', materialCode: '0003', model: 'ST-S1', manufacturer: '本公司', qty: 1, barcode: 'SH0003001' },
          { id: 'si3', materialName: 'M3螺丝', materialCode: '0002', model: 'M3x8', manufacturer: '标准件厂', qty: 8, barcode: 'LS0002001' },
        ]},
        { id: 'sample2', orderNo: 'ZP20250717002', productName: '智能终端一体机', productBarcode: 'CP20250717110000102', assemblyTime: '2025-07-17 11:00:00', assembler: '王工', inspectTime: '2025-07-17 11:45:00', inspector: '李工', status: '已组装', items: [
          { id: 'si4', materialName: '主控电路板V2', materialCode: '0001', model: 'PCB-M3', manufacturer: '华为技术', qty: 1, barcode: 'PCB0001002' },
          { id: 'si5', materialName: '智能终端外壳', materialCode: '0003', model: 'ST-S1', manufacturer: '本公司', qty: 1, barcode: 'SH0003002' },
          { id: 'si6', materialName: 'M3螺丝', materialCode: '0002', model: 'M3x8', manufacturer: '标准件厂', qty: 8, barcode: 'LS0002002' },
        ]},
        { id: 'sample3', orderNo: 'ZP20250717003', productName: '数据采集终端', productBarcode: 'CP20250717140000103', assemblyTime: '2025-07-17 14:00:00', assembler: '张工', inspectTime: '2025-07-17 15:00:00', inspector: '赵工', status: '已组装', items: [
          { id: 'si7', materialName: '数据采集模块', materialCode: '0004', model: 'DC-100', manufacturer: '海康威视', qty: 1, barcode: 'DC0004001' },
          { id: 'si8', materialName: '天线', materialCode: '0005', model: 'ANT-5G', manufacturer: '华为技术', qty: 2, barcode: 'ANT0005001' },
        ]},
      ];
      matched = sampleData.find(s => s.productBarcode === barcode.trim());
    }

    setResult(matched || null);
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '条码编码', dataIndex: 'barcode', width: 180, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
    { title: '物料名称', dataIndex: 'materialName', width: 140 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100 },
    { title: '规格型号', dataIndex: 'model', width: 140, render: v => v || '-' },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 120, render: v => v || '-' },
    { title: '数量', dataIndex: 'qty', width: 80, align: 'center' },
  ];

  return (
    <div>
      {/* 搜索区 */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 80, fontWeight: 500 }}>成品条码</span>
            <Input
              placeholder="请输入成品条码"
              value={barcode}
              onChange={e => setBarcode(e.target.value)}
              style={{ width: 300 }}
              onPressEnter={handleSearch}
              allowClear
            />
          </div>
          <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>查询</Button>
        </div>
      </Card>

      {/* 结果区 */}
      {!result && <Card><Empty description="请输入成品条码进行溯源查询" /></Card>}

      {result && (
        <>
          {/* 产品信息 */}
          <Card style={{ marginBottom: 16, background: '#f6ffed', border: '1px solid #b7eb8f' }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#333' }}>成品信息</div>
            <Descriptions column={3} bordered size="small">
              <Descriptions.Item label="成品名称">{result.productName || '-'}</Descriptions.Item>
              <Descriptions.Item label="成品条码"><span style={{ fontFamily: 'monospace' }}>{result.productBarcode || '-'}</span></Descriptions.Item>
              <Descriptions.Item label="状态">
                {result.status === '已组装' ? <Tag color="blue">虚拟库存</Tag> :
                 result.status === '待处理' ? <Tag color="orange">待入库</Tag> :
                 result.status === '已处理' ? <Tag color="green">已入库</Tag> :
                 <Tag>{result.status || '-'}</Tag>}
              </Descriptions.Item>
              <Descriptions.Item label="组装人员">{result.assembler || '-'}</Descriptions.Item>
              <Descriptions.Item label="组装时间">{result.assemblyTime || '-'}</Descriptions.Item>
              <Descriptions.Item label="测试人员">{result.inspector || '-'}</Descriptions.Item>
              <Descriptions.Item label="测试时间">{result.inspectTime || '-'}</Descriptions.Item>
            </Descriptions>
          </Card>

          {/* 组成零配件明细 */}
          <Card>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, color: '#333' }}>组成零配件明细</div>
            <Table
              columns={columns}
              dataSource={result.items || []}
              rowKey={(r) => r.id || r.materialCode}
              pagination={false}
              bordered
              scroll={{ x: 900 }}
            />
            {(!result.items || result.items.length === 0) && (
              <Empty description="该成品暂无组成零配件记录" />
            )}
          </Card>
        </>
      )}
    </div>
  );
}