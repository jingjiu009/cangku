import { useEffect, useMemo, useState } from 'react';
import { Card, Table, Tag, Button, DatePicker, Select, Input, Modal, Descriptions, Empty, message } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getData } from '../data/mockData';

const { RangePicker } = DatePicker;

// 业务类型元数据（存储值沿用实施单 implementationBiz；业务类型三类：船舶产品/值班室产品/配件产品，代值班服务不入此表）
const BIZ_META = {
  '船舶实施': { label: '船舶产品', color: 'blue' },
  '值班室监控系统': { label: '值班室产品', color: 'geekblue' },
  '配件': { label: '配件产品', color: 'orange' },
};
const BIZ_KEYS = Object.keys(BIZ_META);

const money = (n) => Number(n || 0).toFixed(2);
const inRange = (dateStr, range) => {
  if (!range || !range[0] || !range[1]) return true;
  if (!dateStr) return false;
  const d = dayjs(dateStr);
  return !d.isBefore(range[0].startOf('day')) && !d.isAfter(range[1].endOf('day'));
};

// 销售成交明细：纯签单台账（设备成交口径），回款核销由收款管理与销售额统计承担，本页不统计已收/未收。

export default function SalesDetail() {
  const [details, setDetails] = useState(() => getData('salesDetails') || []);
  const [range, setRange] = useState(null);
  const [biz, setBiz] = useState([]);
  const [salesperson, setSalesperson] = useState(undefined);
  const [keyword, setKeyword] = useState('');
  const [applied, setApplied] = useState({});
  const [priceRow, setPriceRow] = useState(null); // 价格构成弹窗行

  // 进入页面时重新拉取（审批池生成明细后切回可见最新数据）
  useEffect(() => {
    setDetails(getData('salesDetails') || []);
  }, []);

  const rows = useMemo(() => details.filter(d => BIZ_META[d.biz]).map(d => {
    // 毛利 = 实际销售额 − 出厂价；提成 = 毛利 × 25%（固定系数）；无出厂价时为 null 显示“—”
    const gross = d.factoryCost == null ? null : Math.round((d.signAmount - d.factoryCost) * 100) / 100;
    return {
      ...d,
      // 存量行兼容：无折前/系数字段时，折前视同折后、系数视同 1
      listAmount: d.listAmount ?? d.signAmount,
      discountK: d.discountK ?? 1,
      grossProfit: gross,
      commission: gross == null ? null : Math.round(gross * 0.25 * 100) / 100,
    };
  }), [details]);

  const filtered = useMemo(() => {
    const kw = (applied.keyword || '').trim();
    return rows.filter(r => inRange(r.signDate, applied.range)
      && (!applied.biz?.length || applied.biz.includes(r.biz))
      && (!applied.salesperson || r.salesperson === applied.salesperson)
      && (!kw || [r.customer, r.project, r.vesselName, r.product, r.detailNo].some(x => (x || '').includes(kw)))
    ).sort((a, b) => (b.signDate || '').localeCompare(a.signDate || ''));
  }, [rows, applied]);

  // 汇总条：已取消行不计入合计
  const summary = useMemo(() => {
    const active = filtered.filter(r => r.status !== '已取消');
    return {
      signed: active.reduce((s, r) => s + (Number(r.signAmount) || 0), 0),
      list: active.reduce((s, r) => s + (Number(r.listAmount) || 0), 0),
      gross: active.reduce((s, r) => s + (r.grossProfit == null ? 0 : r.grossProfit), 0),
      commission: active.reduce((s, r) => s + (r.commission == null ? 0 : r.commission), 0),
      count: active.length,
      customers: new Set(active.map(r => r.customer).filter(Boolean)).size,
    };
  }, [filtered]);

  const salespersonOptions = useMemo(() => [...new Set(rows.map(r => r.salesperson).filter(Boolean))].map(v => ({ label: v, value: v })), [rows]);

  const handleQuery = () => setApplied({ range, biz, salesperson, keyword });
  const handleReset = () => {
    setRange(null); setBiz([]); setSalesperson(undefined); setKeyword('');
    setApplied({});
  };

  const handleExport = () => {
    const head = ['序号', '明细号', '成交日期', '业务类型', '客户公司', '项目名称', '船舶名称', '产品', '业务员', '折扣前金额', '折扣系数', '实际销售额', '出厂价', '销售毛利', '销售提成', '单据状态'];
    const lines = [head.join(',')];
    filtered.forEach((r, i) => lines.push([
      i + 1, r.detailNo, r.signDate, BIZ_META[r.biz]?.label || r.biz,
      `"${r.customer}"`, `"${r.project}"`, `"${r.vesselName || '—'}"`, `"${r.product}"`, r.salesperson,
      money(r.listAmount), Number(r.discountK).toFixed(4), money(r.signAmount),
      r.factoryCost == null ? '—' : money(r.factoryCost), r.grossProfit == null ? '—' : money(r.grossProfit), r.commission == null ? '—' : money(r.commission),
      r.status,
    ].join(',')));
    const num = (key) => filtered.filter(r => r.status !== '已取消').reduce((s, r) => s + (r[key] == null ? 0 : r[key]), 0);
    lines.push(['', '合计（不含已取消）', '', '', '', '', '', '', '', money(summary.list), '', money(summary.signed), money(num('factoryCost')), money(num('grossProfit')), money(num('commission')), ''].join(','));
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `销售成交明细_${dayjs().format('YYYYMMDD_HHmmss')}.csv`;
    a.click(); URL.revokeObjectURL(url);
    message.success('已导出');
  };

  const columns = [
    { title: '序号', width: 60, align: 'center', render: (_, __, i) => i + 1 },
    { title: '业务类型', dataIndex: 'biz', width: 110, align: 'center', render: v => <Tag color={BIZ_META[v]?.color}>{BIZ_META[v]?.label || v}</Tag> },
    { title: '成交日期', dataIndex: 'signDate', width: 160, align: 'center' },
    { title: '客户公司', dataIndex: 'customer', width: 190, ellipsis: true },
    { title: '项目名称', dataIndex: 'project', width: 170, ellipsis: true },
    { title: '业务员', dataIndex: 'salesperson', width: 90, align: 'center' },
    { title: '船舶名称', dataIndex: 'vesselName', width: 130, align: 'center', render: v => v || '—' },
    { title: '产品名称', dataIndex: 'product', width: 180, ellipsis: true },
    { title: '实际销售额（元）', dataIndex: 'signAmount', width: 130, align: 'right', render: (v, r) => <Button type="link" style={{ padding: 0, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }} onClick={() => setPriceRow(r)}>{money(v)}</Button> },
    { title: '销售毛利（元）', dataIndex: 'grossProfit', width: 120, align: 'right', render: v => v == null ? <span style={{ color: '#bfbfbf' }}>—</span> : <span style={{ color: v < 0 ? '#ff4d4f' : '#52c41a', fontVariantNumeric: 'tabular-nums' }}>{money(v)}</span> },
    { title: '销售提成（元）', dataIndex: 'commission', width: 120, align: 'right', render: v => v == null ? <span style={{ color: '#bfbfbf' }}>—</span> : <span style={{ color: v < 0 ? '#ff4d4f' : '#fa8c16', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{money(v)}</span> },
    { title: '单据状态', dataIndex: 'status', width: 90, align: 'center', render: v => v === '已取消' ? <Tag color="error">已取消</Tag> : <Tag color="default">生效中</Tag> },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span>统计区间：</span>
        <RangePicker value={range} onChange={setRange} allowClear />
        <Select mode="multiple" allowClear placeholder="业务类型" value={biz} onChange={setBiz} style={{ minWidth: 200 }}
          options={BIZ_KEYS.map(b => ({ label: BIZ_META[b].label, value: b }))} maxTagCount={2} />
        <Select allowClear placeholder="业务员" value={salesperson} onChange={setSalesperson} style={{ width: 140 }} options={salespersonOptions} />
        <Input.Search allowClear placeholder="客户/船名/项目/明细号" value={keyword} onChange={e => setKeyword(e.target.value)} style={{ width: 220 }} onSearch={handleQuery} />
        <Button type="primary" icon={<SearchOutlined />} onClick={handleQuery}>查询</Button>
        <Button onClick={handleReset}>重置</Button>
        <Button type="primary" onClick={handleExport}>导出</Button>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {[
          { label: '实际销售额合计', text: money(summary.signed), color: '#333' },
          { label: '折前合计', text: money(summary.list), color: '#8c8c8c' },
          { label: '销售毛利合计', text: money(summary.gross), color: summary.gross < 0 ? '#ff4d4f' : '#52c41a' },
          { label: '销售提成合计', text: money(summary.commission), color: '#fa8c16' },
          { label: '成交笔数', text: `${summary.count} 笔`, color: '#333' },
          { label: '客户数', text: `${summary.customers} 家`, color: '#333' },
        ].map(c => (
          <div key={c.label} style={{ flex: 1, minWidth: 140, background: '#fafafa', border: '1px solid #f0f0f0', borderRadius: 6, padding: '8px 14px' }}>
            <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 2 }}>{c.label}</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: c.color, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{c.text}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: '#999', marginBottom: 12 }}>
        口径说明：本表为设备成交台账，业务类型分船舶产品（船舶整套）、值班室产品（值班室监控系统）与配件产品（配件，一单一行）三类，代值班服务收入不在此表。实际销售额 = 折前配置行金额 × 折扣系数（点击金额可看折前/系数/出厂价构成）；销售毛利 = 实际销售额 − 出厂价；销售提成 = 毛利 × 25%，无出厂价数据的行显示“—”。不含首年年费（年费收入见产品续费与销售额统计），回款情况请到收款管理查看。
      </div>

      <Table
        columns={columns} dataSource={filtered} rowKey="id" size="middle" scroll={{ x: 1680 }}
        rowClassName={(r) => r.status === '已取消' ? 'sales-detail-cancelled' : ''}
        pagination={{ pageSize: 20, showTotal: t => `共 ${t} 条` }}
        locale={{ emptyText: <Empty description="暂无成交明细（功能上线后审批通过的实施单将在此生成）" /> }}
      />
      <style>{`.sales-detail-cancelled td { color: #bfbfbf !important; background: #fafafa; }`}</style>

      <Modal title={priceRow ? `价格构成 · ${priceRow.vesselName || priceRow.product}` : ''} open={!!priceRow} onCancel={() => setPriceRow(null)} footer={null} width={420}>
        {priceRow && (
          <Descriptions size="small" column={1} bordered>
            <Descriptions.Item label="折扣前金额">{money(priceRow.listAmount)} 元</Descriptions.Item>
            <Descriptions.Item label="折扣系数">{Number(priceRow.discountK).toFixed(4)}</Descriptions.Item>
            <Descriptions.Item label="实际销售额"><b>{money(priceRow.signAmount)} 元</b></Descriptions.Item>
            <Descriptions.Item label="出厂价">{priceRow.factoryCost == null ? '—' : `${money(priceRow.factoryCost)} 元`}</Descriptions.Item>
            <Descriptions.Item label="销售毛利">{priceRow.grossProfit == null ? '—' : <b>{money(priceRow.grossProfit)} 元</b>}</Descriptions.Item>
            <Descriptions.Item label="销售提成（25%）">{priceRow.commission == null ? '—' : <b style={{ color: '#fa8c16' }}>{money(priceRow.commission)} 元</b>}</Descriptions.Item>
          </Descriptions>
        )}
      </Modal>
    </Card>
  );
}
