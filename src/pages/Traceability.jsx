import { useState } from 'react';
import { Card, Input, Button, Table, Descriptions, Collapse, Tag, Empty, Space } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';

const { Panel } = Collapse;

export default function Traceability() {
  const [keyword, setKeyword] = useState('');
  const [results, setResults] = useState(null);

  const handleSearch = () => {
    if (!keyword.trim()) return;
    const materials = getData('materials');
    const batchCosts = getData('batchCosts');
    const purchaseInbounds = getData('purchaseInbounds');
    const assemblyInbounds = getData('assemblyInbounds');
    const salesOutbounds = getData('salesOutbounds');
    const internalOutbounds = getData('internalOutbounds');

    // 搜索物料
    const mat = materials.find(m => m.id === keyword || m.name.includes(keyword) || m.model === keyword);
    // 搜索批次
    const batches = batchCosts.filter(b => b.barcode.includes(keyword) || b.materialId === keyword || (mat && b.materialId === mat.id));
    // 搜索成品
    const assemblies = assemblyInbounds.filter(a => a.barcode.includes(keyword) || (mat && a.materialId === mat.id));
    // 搜索入库记录
    const inbounds = purchaseInbounds.filter(i => i.items?.some(item => item.materialId === keyword || (mat && item.materialId === mat.id)));
    // 搜索出库记录
    const salesOut = salesOutbounds.filter(s => s.items?.some(item => item.barcode?.includes(keyword) || item.materialId === keyword));
    const internalOut = internalOutbounds.filter(s => s.items?.some(item => item.materialId === keyword || item.barcode?.includes(keyword)));

    setResults({ mat, batches, assemblies, inbounds, salesOut, internalOut });
  };

  return (
    <Card title="溯源管理查询">
      <div style={{ marginBottom: 24 }}>
        <Space>
          <Input prefix={<SearchOutlined />} placeholder="输入物料编码/名称/批次条码/成品条码" value={keyword} onChange={e => setKeyword(e.target.value)} style={{ width: 400 }} onPressEnter={handleSearch} />
          <Button type="primary" icon={<SearchOutlined />} onClick={handleSearch}>溯源查询</Button>
        </Space>
        <div style={{ marginTop: 8, color: '#888' }}>支持正向/反向追溯：物料 → 批次 → 入库/出库 → 成品穿透</div>
      </div>

      {!results && <Empty description="请输入关键字进行溯源查询" />}

      {results && results.mat && (
        <Collapse defaultActiveKey={['1', '2', '3', '4']} style={{ marginBottom: 16 }}>
          <Panel header="物料基础信息" key="1">
            <Descriptions bordered size="small" column={3}>
              <Descriptions.Item label="物料编码">{results.mat.id}</Descriptions.Item>
              <Descriptions.Item label="物料名称">{results.mat.name}</Descriptions.Item>
              <Descriptions.Item label="分类"><Tag>{results.mat.category}</Tag></Descriptions.Item>
              <Descriptions.Item label="原厂品牌">{results.mat.brand}</Descriptions.Item>
              <Descriptions.Item label="型号">{results.mat.model}</Descriptions.Item>
              <Descriptions.Item label="版本">{results.mat.version}</Descriptions.Item>
              <Descriptions.Item label="规格">{results.mat.spec}</Descriptions.Item>
              <Descriptions.Item label="状态"><Tag color={results.mat.status === '正常' ? 'green' : 'red'}>{results.mat.status}</Tag></Descriptions.Item>
              <Descriptions.Item label="安全库存">{results.mat.safetyStock}</Descriptions.Item>
            </Descriptions>
          </Panel>

          <Panel header={`批次采购记录 (${results.batches.length} 条)`} key="2">
            <Table size="small" pagination={false} dataSource={results.batches} rowKey="id"
              columns={[
                { title: '批次条码', dataIndex: 'barcode', render: v => <Tag color="blue">{v}</Tag> },
                { title: '采购单价', dataIndex: 'price', render: v => `¥${v}` },
                { title: '入库数量', dataIndex: 'goodQty' },
                { title: '剩余库存', dataIndex: 'remainQty' },
                { title: '总成本', dataIndex: 'totalCost', render: v => `¥${v?.toFixed(2)}` },
                { title: '入库日期', dataIndex: 'date' },
                { title: '库区', dataIndex: 'area' },
                { title: '供应商', dataIndex: 'supplierName' },
              ]}
            />
          </Panel>

          <Panel header={`入库记录 (${results.inbounds.length} 条)`} key="3">
            <Table size="small" pagination={false} dataSource={results.inbounds} rowKey="id"
              columns={[
                { title: '入库单号', dataIndex: 'id' },
                { title: '采购单号', dataIndex: 'orderId' },
                { title: '供应商', dataIndex: 'supplierName' },
                { title: '入库日期', dataIndex: 'date' },
                { title: '状态', dataIndex: 'status', render: v => <Tag color="green">{v}</Tag> },
              ]}
            />
          </Panel>

          <Panel header={`出库领用记录 (销售${results.salesOut.length}条 / 内部${results.internalOut.length}条)`} key="4">
            <Table size="small" pagination={false} dataSource={[...results.salesOut.map(s => ({ ...s, outType: '销售出库' })), ...results.internalOut.map(s => ({ ...s, outType: '内部领用' }))]} rowKey="id"
              columns={[
                { title: '类型', dataIndex: 'outType', render: v => <Tag color={v === '销售出库' ? 'blue' : 'orange'}>{v}</Tag> },
                { title: '单号', dataIndex: 'id' },
                { title: '客户', dataIndex: 'customer' },
                { title: '领用部门', dataIndex: 'dept' },
                { title: '日期', dataIndex: 'date' },
              ]}
            />
          </Panel>

          {results.assemblies.length > 0 && (
            <Panel header={`成品穿透 - 关联成品 (${results.assemblies.length} 台)`} key="5">
              <Table size="small" pagination={false} dataSource={results.assemblies} rowKey="id"
                columns={[
                  { title: '成品条码', dataIndex: 'barcode', render: v => <Tag color="purple">{v}</Tag> },
                  { title: '成品名称', dataIndex: 'materialName' },
                  { title: '版本', dataIndex: 'version' },
                  { title: '生产成本', dataIndex: 'unitCost', render: v => `¥${v?.toFixed(2)}` },
                  { title: '装配日期', dataIndex: 'date' },
                  { title: '配件明细', render: (_, r) => r.parts?.map(p => p.materialName).join(', ') || '-' },
                ]}
              />
            </Panel>
          )}
        </Collapse>
      )}

      {results && !results.mat && <Empty description="未找到匹配的物料信息，请检查输入" />}
    </Card>
  );
}
