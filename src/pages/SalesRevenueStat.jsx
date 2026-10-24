import { useMemo, useState } from 'react';
import { Card, Table, Button, Modal, Space, DatePicker, Empty, message } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getData } from '../data/mockData';

const { RangePicker } = DatePicker;

const money = (n) => Number(n || 0).toFixed(2);

// 收款时间是否落在区间内（按天，含首尾两天）
const inRange = (dateStr, range) => {
  if (!range || !range[0] || !range[1]) return true;
  if (!dateStr) return false;
  const d = dayjs(dateStr);
  return !d.isBefore(range[0].startOf('day')) && !d.isAfter(range[1].endOf('day'));
};

// 销售额统计（数据来源）：
// - 项目金额：项目发起（实施）salesImplementations 的 salesAmount，按 applicant（业务员）汇总；
//   明细「已收」= 该实施单被收款管理（关联类型=实施单）关联到的到账金额合计，「应收」= 项目金额 - 已收。
// - 年费及其它收入：收款管理 paymentRecords 中关联类型为「对账单」的条目，按关联销售归集。
export default function SalesRevenueStat() {
  const [range, setRange] = useState(null);
  const [applied, setApplied] = useState(null);
  const [detail, setDetail] = useState(null); // { type:'project'|'fee', salesperson }

  const rows = useMemo(() => {
    const impls = getData('salesImplementations') || [];
    const payments = getData('paymentRecords') || [];
    const map = {};
    const ensure = (p) => (map[p] = map[p] || { projects: [], fees: [] });

    // 项目金额
    impls.forEach(impl => {
      if (!inRange(impl.createTime, applied)) return;
      const person = impl.applicant || '未知';
      const amount = Number(impl.salesAmount || 0);
      const received = payments.reduce((s, pay) => (
        (pay.associations || []).some(a => a.linkType === '实施单' && a.linkNo === impl.id) ? s + Number(pay.amount || 0) : s
      ), 0);
      ensure(person).projects.push({
        company: impl.companyName || '', amount, received, receivable: amount - received, billDate: impl.createTime || '',
      });
    });

    // 年费及其它收入（对账单）
    payments.forEach(pay => {
      if (!inRange(pay.arrivalTime, applied)) return;
      (pay.associations || []).forEach(a => {
        if (a.linkType !== '对账单') return;
        ensure(a.salesperson || '未知').fees.push({ item: a.feeType || '其他款', time: pay.arrivalTime || '', amount: Number(pay.amount || 0) });
      });
    });

    return Object.entries(map).map(([salesperson, v]) => {
      const projectAmount = v.projects.reduce((s, p) => s + p.amount, 0);
      const feeAmount = v.fees.reduce((s, f) => s + f.amount, 0);
      return { salesperson, projects: v.projects, fees: v.fees, projectAmount, feeAmount, total: projectAmount + feeAmount };
    }).sort((a, b) => b.total - a.total);
  }, [applied]);

  const grandTotal = rows.reduce((s, r) => s + r.total, 0);

  // 年费资金闭环（口径A 本期发生额）：应收=到期时间落在区间的年费；已收=到账时间落在区间、关联对账单且费用类型为年费的到账；未收=应收-已收；收缴率=已收/应收
  const feeSummary = useMemo(() => {
    const renewals = getData('productRenewals') || [];
    const payments = getData('paymentRecords') || [];
    const receivable = renewals.reduce((s, r) => (inRange(r.endDate, applied) ? s + Number(r.fee || 0) : s), 0);
    const collected = payments.reduce((s, pay) => (
      inRange(pay.arrivalTime, applied) && (pay.associations || []).some(a => a.linkType === '对账单' && a.feeType === '年费')
        ? s + Number(pay.amount || 0) : s
    ), 0);
    const outstanding = receivable - collected;
    const rate = receivable > 0 ? Math.round((collected / receivable) * 100) : 0;
    return { receivable, collected, outstanding, rate };
  }, [applied]);

  const handleQuery = () => setApplied(range);
  const handleReset = () => { setRange(null); setApplied(null); };

  const handleExport = () => {
    const head = ['序号', '业务员', '项目金额', '年费及其他收入', '合计'];
    const lines = [head.join(',')];
    rows.forEach((r, i) => lines.push([i + 1, r.salesperson, money(r.projectAmount), money(r.feeAmount), money(r.total)].join(',')));
    lines.push(['', '销售合计', '', '', money(grandTotal)].join(','));
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `销售额统计_${dayjs().format('YYYYMMDD_HHmmss')}.csv`;
    a.click(); URL.revokeObjectURL(url);
    message.success('已导出');
  };

  const amountCell = (value, type, salesperson) => (
    <Space size={6}>
      <span>{money(value)}</span>
      <Button type="link" size="small" style={{ padding: 0 }} onClick={() => setDetail({ type, salesperson })}>详情</Button>
    </Space>
  );

  const columns = [
    { title: '序号', width: 70, align: 'center', render: (_, __, i) => i + 1 },
    { title: '业务员', dataIndex: 'salesperson', width: 200, align: 'center' },
    { title: '项目金额', align: 'center', render: (_, r) => amountCell(r.projectAmount, 'project', r.salesperson) },
    { title: '年费及其他收入', align: 'center', render: (_, r) => amountCell(r.feeAmount, 'fee', r.salesperson) },
    { title: '合计', align: 'center', render: (_, r) => money(r.total) },
  ];

  const detailRow = detail ? rows.find(r => r.salesperson === detail.salesperson) : null;
  const projectColumns = [
    { title: '序号', width: 70, align: 'center', render: (_, __, i) => i + 1 },
    { title: '公司名', dataIndex: 'company', align: 'center' },
    { title: '项目金额', dataIndex: 'amount', align: 'center', render: money },
    { title: '已收金额', dataIndex: 'received', align: 'center', render: money },
    { title: '应收金额', dataIndex: 'receivable', align: 'center', render: money },
    { title: '提单日期', dataIndex: 'billDate', width: 180, align: 'center' },
  ];
  const feeColumns = [
    { title: '序号', width: 70, align: 'center', render: (_, __, i) => i + 1 },
    { title: '款项', dataIndex: 'item', align: 'center' },
    { title: '收款时间', dataIndex: 'time', width: 200, align: 'center' },
    { title: '收款金额', dataIndex: 'amount', align: 'center', render: money },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span>统计区间：</span>
        <RangePicker value={range} onChange={setRange} allowClear />
        <Button type="primary" icon={<SearchOutlined />} onClick={handleQuery}>查询</Button>
        <Button onClick={handleReset}>重置</Button>
        <Button type="primary" onClick={handleExport}>导出</Button>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
        {[
          { label: '年费应收合计', text: money(feeSummary.receivable), color: '#333' },
          { label: '年费已收合计', text: money(feeSummary.collected), color: '#52c41a' },
          { label: '年费未收合计', text: money(feeSummary.outstanding), color: feeSummary.outstanding > 0 ? '#ff4d4f' : '#333' },
          { label: '年费收缴率', text: `${feeSummary.rate}%`, color: feeSummary.rate >= 100 ? '#52c41a' : '#fa8c16' },
        ].map(c => (
          <div key={c.label} style={{ flex: 1, minWidth: 160, background: '#fafafa', border: '1px solid #f0f0f0', borderRadius: 6, padding: '10px 16px' }}>
            <div style={{ fontSize: 13, color: '#8c8c8c', marginBottom: 4 }}>{c.label}</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: c.color, fontVariantNumeric: 'tabular-nums' }}>{c.text}</div>
          </div>
        ))}
      </div>

      <div style={{ marginBottom: 12, fontWeight: 600 }}>销售合计: {money(grandTotal)}</div>

      <Table columns={columns} dataSource={rows} rowKey="salesperson" pagination={false}
        locale={{ emptyText: <Empty description="暂无数据" /> }}
      />

      <Modal
        title={detail ? `${detail.salesperson}${detail.type === 'project' ? '项目金额' : '年费及其他收入'}` : ''}
        open={!!detail} onCancel={() => setDetail(null)} footer={null} width={900}
      >
        {detail && detail.type === 'project' && (
          <Table size="small" rowKey={(_, i) => i} dataSource={detailRow?.projects || []}
            columns={projectColumns} pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
          />
        )}
        {detail && detail.type === 'fee' && (
          <Table size="small" rowKey={(_, i) => i} dataSource={detailRow?.fees || []}
            columns={feeColumns} pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
          />
        )}
      </Modal>
    </Card>
  );
}
