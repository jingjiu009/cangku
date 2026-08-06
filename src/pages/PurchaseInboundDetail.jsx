import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Table, Button, Modal, Card, Input, Space, Tag } from 'antd';
import { SearchOutlined, EyeOutlined, InboxOutlined, ReloadOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';

/**
 * 入库明细页面
 * 数据粒度：每次在采购询价办理入库弹窗中点击"确认入库"生成一条记录，
 * 再按物料拆分展示（同一次确认入库的扫码记录 scanTime 相同，据此分组）。
 * 每条明细的数量 = 该次确认入库时实际扫码的件数，不会大于实际入库数量。
 */
export default function PurchaseInboundDetail() {
  const navigate = useNavigate();
  // 构建明细行：入库单 × 确认入库次数 × 物料
  const buildRows = () => {
    const rows = [];
    (getData('purchaseInbounds') || []).forEach(r => {
      const details = r.scanDetails || [];
      if (details.length === 0) return; // 只展示已办理入库的记录
      // 按确认入库时间分组（每次点击"确认入库"的扫码记录 scanTime 相同）
      const groups = {};
      details.forEach(d => {
        const t = d.scanTime || '未知时间';
        (groups[t] = groups[t] || []).push(d);
      });
      Object.entries(groups).forEach(([confirmTime, group]) => {
        // 该次确认入库内按物料汇总数量
        const matMap = {};
        group.forEach(d => {
          const code = d.materialCode;
          if (!matMap[code]) {
            matMap[code] = {
              materialCode: code,
              materialName: d.materialName || '',
              model: d.model || '',
              unitPrice: d.unitPrice || 0,
              qty: 0,
            };
          }
          matMap[code].qty += 1;
        });
        const materials = Object.values(matMap);
        materials.forEach(m => {
          rows.push({
            key: r.inboundNo + '_' + confirmTime + '_' + m.materialCode,
            inboundNo: r.inboundNo,
            orderNo: r.orderNo,
            supplierName: r.supplierName,
            warehouse: r.warehouse || group[0]?.warehouse || '',
            handler: r.handler || '',
            confirmTime,
            materialCode: m.materialCode,
            materialName: m.materialName,
            model: m.model,
            unitPrice: m.unitPrice,
            inboundQty: m.qty,
            materials,          // 该次确认入库的全部物料（查看明细用）
            scanDetails: group, // 该次确认入库的逐条码记录（查看明细用）
            record: r,
          });
        });
      });
    });
    return rows;
  };

  // 进入页面/刷新时重新加载最新数据
  const [list, setList] = useState([]);
  useEffect(() => { setList(buildRows()); }, []);
  const refresh = () => { setList(buildRows()); message.success('已刷新'); };
  const [materialFilter, setMaterialFilter] = useState('');
  const [inboundNoFilter, setInboundNoFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [viewRec, setViewRec] = useState(null);

  // 查看明细时重新拉取该入库单的最新数据（避免列表快照过期）
  const openView = (r) => {
    const latest = (getData('purchaseInbounds') || []).find(x => x.inboundNo === r.inboundNo) || r.record;
    // 在最新记录中按确认时间重新定位该批扫码记录
    const latestGroup = (latest.scanDetails || []).filter(d => d.scanTime === r.confirmTime);
    setViewRec({
      ...r,
      record: latest,
      scanDetails: latestGroup.length > 0 ? latestGroup : r.scanDetails,
      warehouse: latest.warehouse || r.warehouse || '',
      handler: latest.handler || r.handler || '',
    });
  };

  const filtered = list.filter(r => {
    if (materialFilter) {
      const kw = materialFilter.toLowerCase();
      if (!String(r.materialCode || '').toLowerCase().includes(kw) && !String(r.materialName || '').toLowerCase().includes(kw)) return false;
    }
    if (inboundNoFilter && !r.inboundNo.includes(inboundNoFilter)) return false;
    if (supplierFilter && !(r.supplierName || '').includes(supplierFilter)) return false;
    return true;
  });

  const columns = [
    { title: '入库单号', dataIndex: 'inboundNo', width: 170, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
    { title: '关联订单', dataIndex: 'orderNo', width: 110 },
    { title: '确认时间', dataIndex: 'confirmTime', width: 160 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
    { title: '物料名称', dataIndex: 'materialName', width: 150 },
    { title: '规格型号', dataIndex: 'model', width: 130, render: v => v || '-' },
    { title: '供应商', dataIndex: 'supplierName', width: 130 },
    { title: '入库数量', dataIndex: 'inboundQty', width: 90, render: v => <span style={{ color: '#52c41a', fontWeight: 600 }}>{v} 件</span> },
    { title: '单价(元)', dataIndex: 'unitPrice', width: 90, render: v => v ? '¥' + Number(v).toFixed(2) : '-' },
    { title: '操作', width: 100, fixed: 'right', render: (_, r) => (
      <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openView(r)}>查看明细</Button>
    ) },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Button icon={<ArrowLeftOutlined />} onClick={() => navigate('/material-info')}>返回库存</Button>
          <Input placeholder="物料编码 / 物料名称" value={materialFilter} onChange={e => setMaterialFilter(e.target.value)} style={{ width: 200 }} allowClear prefix={<SearchOutlined />} />
          <Input placeholder="入库单号" value={inboundNoFilter} onChange={e => setInboundNoFilter(e.target.value)} style={{ width: 170 }} allowClear />
          <Input placeholder="供应商" value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} style={{ width: 140 }} allowClear />
          <Button onClick={() => { setMaterialFilter(''); setInboundNoFilter(''); setSupplierFilter(''); }}>重置</Button>
          <Button icon={<ReloadOutlined />} onClick={refresh}>刷新</Button>
        </Space>
        <Tag icon={<InboxOutlined />} color="blue">共 {filtered.length} 条入库明细（按确认入库拆分）</Tag>
      </div>

      <Table
        columns={columns}
        dataSource={filtered}
        rowKey="key"
        pagination={{ pageSize: 10 }}
        scroll={{ x: 1400 }}
      />

      {/* 查看明细弹窗：展示该次确认入库的物料明细 + 逐条码记录 */}
      <Modal title="入库明细" open={!!viewRec} onCancel={() => setViewRec(null)} footer={null} width={900}>
        {viewRec && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>入库单号：</b>{viewRec.inboundNo}</div>
              <div><b>关联订单号：</b>{viewRec.orderNo}</div>
              <div><b>供应商：</b>{viewRec.supplierName}</div>
              <div><b>确认时间：</b>{viewRec.confirmTime}</div>
              <div><b>仓库：</b>{viewRec.warehouse || '-'}</div>
              <div><b>经办人：</b>{viewRec.handler || '-'}</div>
            </div>

            <div style={{ fontWeight: 600, marginBottom: 8 }}>本次入库物料（共 {viewRec.materials.length} 种 / {viewRec.inboundQty} 件）</div>
            <Table
              size="small"
              pagination={false}
              dataSource={viewRec.materials}
              rowKey="materialCode"
              style={{ marginBottom: 20 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                { title: '物料名称', dataIndex: 'materialName', width: 150, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                { title: '规格型号', dataIndex: 'model', width: 130, render: v => v || '-' },
                { title: '入库数量', dataIndex: 'qty', width: 90, render: v => <span style={{ color: '#52c41a', fontWeight: 600 }}>{v} 件</span> },
                { title: '单价(元)', dataIndex: 'unitPrice', width: 90, render: v => v ? '¥' + Number(v).toFixed(2) : '-' },
              ]}
            />

            <div style={{ fontWeight: 600, marginBottom: 8 }}>逐条码入库明细（共 {(viewRec.scanDetails || []).length} 条）</div>
            <Table size="small" pagination={false} dataSource={viewRec.scanDetails || []} rowKey="id" scroll={{ x: 900 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '条码编码', dataIndex: 'barcode', width: 160, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
                { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                { title: '规格型号', dataIndex: 'model', width: 110, render: v => v || '-' },
                { title: '供应商', dataIndex: 'supplierName', width: 110 },
                { title: '入库单价', dataIndex: 'unitPrice', width: 90, render: v => v ? '¥' + (v?.toFixed(2) || '0.00') : '-' },
                { title: '入库仓库', dataIndex: 'warehouse', width: 110, render: v => v || '-' },
                { title: '入库时间', dataIndex: 'scanTime', width: 150 },
              ]}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
