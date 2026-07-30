import { useState } from 'react';
import { Table, Card, Input, Select, Button, Tabs, Tag, Space, Modal, Descriptions } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';

export default function InventoryManage() {
  const [activeTab, setActiveTab] = useState('finished');
  const materialInfos = getData('materialInfos') || [];
  const ioRecords = getData('ioRecords') || [];

  // ===== 搜索条件 =====
  const [finishedCodeFilter, setFinishedCodeFilter] = useState('');
  const [finishedCatFilter, setFinishedCatFilter] = useState('all');
  const [componentNameFilter, setComponentNameFilter] = useState('all');

  // ===== 成品库存 =====
  // 从装配成品入库记录中读取（目前暂无数据，待装配入库功能完善后对接）
  const [finishedProducts] = useState([]);

  // ===== 组件库存计算 =====
  // 组件库存 = 采购入库总量 - 已出库总量
  const componentInventory = materialInfos.map(mat => {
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
    const matchCode = !finishedCodeFilter || p.id.includes(finishedCodeFilter);
    const matchCat = finishedCatFilter === 'all' || p.productCategory === finishedCatFilter;
    return matchCode && matchCat;
  });

  const filteredComponents = componentInventory.filter(c => {
    return componentNameFilter === 'all' || c.materialName === componentNameFilter;
  });

  // 成品库存列
  const finishedColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '唯一编码', dataIndex: 'id', width: 120 },
    { title: '产品类别', dataIndex: 'productCategory', width: 120 },
    { title: '产品版本', dataIndex: 'productVersion', width: 140 },
    { title: '物料属性', dataIndex: 'attribute', width: 80, render: v => <Tag>{v}</Tag> },
    { title: '物料类别', dataIndex: 'materialCategory', width: 120 },
    { title: '物料编码', dataIndex: 'materialCode', width: 90 },
    { title: '规格型号', dataIndex: 'model', width: 150 },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
    { title: '组装人员', dataIndex: 'assembler', width: 90 },
    { title: '组装时间', dataIndex: 'assembleTime', width: 150 },
    { title: '检验人员', dataIndex: 'inspector', width: 90 },
    { title: '检验时间', dataIndex: 'inspectTime', width: 150 },
    {
      title: '操作', width: 80,
      render: (_, record) => (
        <Button type="link" size="small" onClick={() => {
          Modal.info({
            title: '成品详情',
            width: 600,
            content: (
              <Descriptions column={2} bordered size="small">
                <Descriptions.Item label="唯一编码">{record.id}</Descriptions.Item>
                <Descriptions.Item label="产品类别">{record.productCategory}</Descriptions.Item>
                <Descriptions.Item label="产品版本">{record.productVersion}</Descriptions.Item>
                <Descriptions.Item label="物料属性">{record.attribute}</Descriptions.Item>
                <Descriptions.Item label="物料类别">{record.materialCategory}</Descriptions.Item>
                <Descriptions.Item label="物料编码">{record.materialCode}</Descriptions.Item>
                <Descriptions.Item label="规格型号">{record.model}</Descriptions.Item>
                <Descriptions.Item label="生产厂家">{record.manufacturer}</Descriptions.Item>
                <Descriptions.Item label="组装人员">{record.assembler}</Descriptions.Item>
                <Descriptions.Item label="组装时间">{record.assembleTime}</Descriptions.Item>
                <Descriptions.Item label="检验人员">{record.inspector}</Descriptions.Item>
                <Descriptions.Item label="检验时间">{record.inspectTime}</Descriptions.Item>
              </Descriptions>
            ),
          });
        }}>查看详情</Button>
      ),
    },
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
    { title: '当前库存总金额（元）', dataIndex: 'totalAmount', width: 140, render: v => v > 0 ? `¥${v.toFixed(2)}` : <span style={{ color: '#bbb' }}>-</span> },
  ];

  // 成品类别选项
  const finishedCategories = [...new Set(finishedProducts.map(p => p.productCategory))];
  // 组件物料名称选项
  const componentNames = materialInfos.map(m => m.name);

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'finished', label: '成品库存' },
        { key: 'component', label: '组件库存' },
      ]} />

      {activeTab === 'finished' && (
        <>
          <div style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center' }}>
            <span style={{ fontWeight: 500 }}>产品唯一编码：</span>
            <Input placeholder="请输入" value={finishedCodeFilter} onChange={e => setFinishedCodeFilter(e.target.value)} style={{ width: 200 }} allowClear />
            <span style={{ fontWeight: 500, marginLeft: 16 }}>产品类别：</span>
            <Select value={finishedCatFilter} onChange={setFinishedCatFilter} style={{ width: 160 }}>
              <Select.Option value="all">全部</Select.Option>
              {finishedCategories.map(c => <Select.Option key={c} value={c}>{c}</Select.Option>)}
            </Select>
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
          </div>
          <Table columns={finishedColumns} dataSource={filteredFinished} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1600 }} />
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
    </Card>
  );
}
