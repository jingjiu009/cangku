import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Card, Input, Button, Select, DatePicker, Tag, message } from 'antd';
import { SearchOutlined, DownloadOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

export default function InboundOutbound() {
  const navigate = useNavigate();
  const ioRecords = getData('ioRecords') || [];
  const materialInfos = getData('materialInfos') || [];
  const warehouses = getData('warehouses') || [];

  // 搜索
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');
  const [dateRange, setDateRange] = useState(null);
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [materialFilter, setMaterialFilter] = useState('');

  // 所有数据统一从 ioRecords 读取（所有出入库操作最终都会写入 ioRecords）
  const allRecords = ioRecords.map(r => ({
    ...r,
    businessType: r.type || r.remark?.split(' - ')[0] || '-',
  }));

  // 按物料+仓库分组，按时间排序，计算期初/本期/期末
  // 物料归属统一解析：优先按编码匹配，缺编码时按名称匹配，避免同一物料因记录字段差异分裂成多个组
  const matOf = (r) => materialInfos.find(m => m.code === r.materialCode || m.name === r.materialName);
  const groupKey = (r) => `${matOf(r)?.code || r.materialCode || r.materialName}_${r.warehouseName}`;
  const groups = {};
  allRecords.forEach(r => {
    const key = groupKey(r);
    if (!groups[key]) groups[key] = [];
    groups[key].push(r);
  });

  const calculatedRecords = [];
  Object.values(groups).forEach(group => {
    group.sort((a, b) => dayjs(a.time).valueOf() - dayjs(b.time).valueOf());
    let runningStock = 0;
    group.forEach(r => {
      const beginStock = runningStock;
      const change = r.direction === '入库' ? (r.quantity || 0) : -(r.quantity || 0);
      const endStock = beginStock + change;
      const mat = matOf(r);
      calculatedRecords.push({
        ...r,
        beginStock,
        change,
        endStock,
        materialCategory: mat?.categoryName || r.materialCategory || '',
      });
      runningStock = endStock;
    });
  });

  // 过滤
  const filteredRecords = calculatedRecords.filter(r => {
    if (orderNoFilter && !(r.relatedNo || '').includes(orderNoFilter)) return false;
    if (directionFilter && r.direction !== directionFilter) return false;
    if (warehouseFilter && r.warehouseName !== warehouseFilter) return false;
    if (materialFilter && !r.materialName.includes(materialFilter)) return false;
    if (dateRange && !dayjs(r.time).isBetween(dateRange[0], dateRange[1], 'day', '[]')) return false;
    return true;
  });

  // 排序：按时间倒序
  filteredRecords.sort((a, b) => dayjs(b.time).valueOf() - dayjs(a.time).valueOf());

  const handleExport = () => {
    message.success('导出功能开发中');
  };

  const columns = [
    { title: '业务单号', dataIndex: 'relatedNo', width: 160, render: v => v || '-' },
    { title: '业务类型', dataIndex: 'businessType', width: 110 },
    {
      title: '方向', dataIndex: 'direction', width: 80,
      render: v => <Tag color={v === '入库' ? 'blue' : 'orange'}>{v}</Tag>,
    },
    { title: '入库仓库', dataIndex: 'warehouseName', width: 110 },
    { title: '物料类别', dataIndex: 'materialCategory', width: 100 },
    { title: '物料名称', dataIndex: 'materialName', width: 110 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100 },
    { title: '期初库存数', dataIndex: 'beginStock', width: 100, align: 'center' },
    {
      title: '本期办理数', dataIndex: 'change', width: 100, align: 'center',
      render: v => <span style={{ color: v > 0 ? '#52c41a' : v < 0 ? '#ff4d4f' : '' }}>{v > 0 ? `+${v}` : v}</span>,
    },
    { title: '期末库存数', dataIndex: 'endStock', width: 100, align: 'center' },
    { title: '办理时间', dataIndex: 'time', width: 160 },
    { title: '办理人', dataIndex: 'handler', width: 90 },
  ];

  return (
    <div>
      {/* 搜索区 */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/material-info')}>返回库存</Button>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 50 }}>单号</span>
            <Input placeholder="请输入单号" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 180 }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 50 }}>方向</span>
            <Select placeholder="全部" value={directionFilter} onChange={setDirectionFilter} style={{ width: 150 }} allowClear>
              <Select.Option value="入库">入库</Select.Option>
              <Select.Option value="出库">出库</Select.Option>
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>办理时间</span>
            <RangePicker value={dateRange} onChange={setDateRange} style={{ width: 240 }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 50 }}>仓库</span>
            <Select placeholder="全部" value={warehouseFilter} onChange={setWarehouseFilter} style={{ width: 150 }} allowClear>
              {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>物料名称</span>
            <Input placeholder="请输入" value={materialFilter} onChange={e => setMaterialFilter(e.target.value)} style={{ width: 150 }} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            <Button type="primary" icon={<DownloadOutlined />} onClick={handleExport}>导出</Button>
            <Button type="primary" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={() => { setOrderNoFilter(''); setDirectionFilter(''); setDateRange(null); setWarehouseFilter(''); setMaterialFilter(''); }}>重置</Button>
          </div>
        </div>
      </Card>

      {/* 表格 */}
      <Card>
        <Table
          columns={columns}
          dataSource={filteredRecords}
          rowKey="id"
          pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
          scroll={{ x: 1500 }}
        />
      </Card>
    </div>
  );
}
