import { useEffect, useMemo, useState } from 'react';
import { Card, Table, Tag, Button, DatePicker, Select, Input, Empty } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getData, setData, genId } from '../data/mockData';

const { RangePicker } = DatePicker;
const KEY_RENEW = 'productRenewals';
const KEY_DUTY = 'dutyServiceRecords';
const money = (n) => Number(n || 0).toFixed(2);

const today = () => dayjs().startOf('day');
const alertOf = (endDate) => {
  if (!endDate) return null;
  const e = dayjs(endDate).startOf('day');
  if (e.isBefore(today())) return '逾期';
  if (e.diff(today(), 'day') <= 60) return '临期';
  return null;
};

const BIZ_META = {
  '年费': { label: '年费', color: 'cyan' },
  '代值班': { label: '代值班', color: 'purple' },
};
const BIZ_KEYS = Object.keys(BIZ_META);

const RENEW_STATUS_COLOR = { '在用船舶': 'success', '停用船舶': 'warning', '已退网': 'error' };
const DUTY_STATUS_COLOR = { '服务中': 'success', '已到期': 'error', '已暂停': 'warning' };
const ALERT_COLOR = { '逾期': 'error', '临期': 'warning' };
const END_COLOR = { '逾期': '#ff4d4f', '临期': '#fa8c16' };

// 演示种子：当两表都为空时写入几条代表数据，方便看效果
const seedIfEmpty = () => {
  const renewals = getData(KEY_RENEW) || [];
  const duties = getData(KEY_DUTY) || [];
  if (renewals.length || duties.length) return;
  const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
  const renewSeed = [
    { customer: '中远海运', vessel: '远海1号', project: '远海1号视频监控改造', product: '船舶视频监控套装(6068)', sales: '吴红柳', collector: '吴红柳', startDate: '2026-01-01', endDate: '2026-12-31', renewStatus: '在用船舶', deviceStatus: '在用', fee: 3600, feeDesc: '首年后数据服务年费', createTime: now },
    { customer: '广东航道局', vessel: '搅拌船01', project: '搅拌船01油耗监控改造', product: '船舶油耗监控套装(3068)', sales: '吴红柳', collector: '吴红柳', startDate: '2026-06-01', endDate: '2026-10-20', renewStatus: '在用船舶', deviceStatus: '故障', fee: 2400, feeDesc: '', createTime: now },
    { customer: '招商轮船', vessel: '招商货轮01', project: '招商货轮01货仓监控改造', product: '货仓视频监控套装', sales: '吴红柳', collector: '吴红柳', startDate: '2025-11-01', endDate: '2026-09-30', renewStatus: '已退网', deviceStatus: '停用', fee: 4800, feeDesc: '', createTime: now },
    { customer: '珠海圣海航运', vessel: '圣海001', project: '圣海三船代值班委托', product: '船舶视频监控套装(6068)', sales: '吴红柳', collector: '吴红柳', startDate: '2026-01-01', endDate: '2026-12-31', renewStatus: '在用船舶', deviceStatus: '在用', fee: 1200, feeDesc: '代值班船舶设备数据年费', createTime: now },
    { customer: '珠海圣海航运', vessel: '圣海002', project: '圣海三船代值班委托', product: '船舶视频监控套装(6068)', sales: '吴红柳', collector: '吴红柳', startDate: '2026-03-01', endDate: '2026-12-31', renewStatus: '在用船舶', deviceStatus: '在用', fee: 1200, feeDesc: '代值班船舶设备数据年费', createTime: now },
  ];
  const dutySeed = [
    { customer: '珠海圣海航运', vessel: '圣海001', project: '圣海三船代值班委托', service: '代值班服务', sales: '吴红柳', collector: '吴红柳', startDate: '2026-01-01', endDate: '2026-12-31', status: '服务中', fee: 9000, feeDesc: '', createTime: now },
    { customer: '珠海圣海航运', vessel: '圣海002', project: '圣海三船代值班委托', service: '代值班服务', sales: '吴红柳', collector: '吴红柳', startDate: '2026-03-01', endDate: '2026-10-25', status: '服务中', fee: 9000, feeDesc: '', createTime: now },
    { customer: '广州港务局', vessel: '穗港拖01', project: '港区代值班服务', service: '船舶代值班委托', sales: '杨波', collector: '杨波', startDate: '2026-01-01', endDate: '2026-08-31', status: '已暂停', fee: 6000, feeDesc: '', createTime: now },
  ];
  setData(KEY_RENEW, renewSeed.map(r => ({ id: genId('PR'), source: 'manual', ...r })));
  setData(KEY_DUTY, dutySeed.map(r => ({ id: genId('DS'), source: 'manual', ...r })));
};

export default function ServiceRevenueDetail() {
  const [rows, setRows] = useState([]);
  const [serviceType, setServiceType] = useState(undefined);
  const [status, setStatus] = useState(undefined);
  const [keyword, setKeyword] = useState('');
  const [endRange, setEndRange] = useState(null);
  const [applied, setApplied] = useState({});

  useEffect(() => {
    seedIfEmpty();
    const renewals = (getData(KEY_RENEW) || []).map(r => ({ ...r, serviceType: '年费' }));
    const duties = (getData(KEY_DUTY) || []).map(r => ({ ...r, serviceType: '代值班' }));
    setRows([...renewals, ...duties]);
  }, []);

  const filtered = useMemo(() => {
    const kw = (applied.keyword || '').trim();
    return rows.filter(r => {
      if (applied.serviceType && r.serviceType !== applied.serviceType) return false;
      if (applied.status) {
        const bizStatus = r.renewStatus || r.status;
        if (bizStatus !== applied.status) return false;
      }
      if (kw && !(
        (r.customer || '').includes(kw) ||
        (r.project || '').includes(kw) ||
        (r.vessel || '').includes(kw) ||
        (r.product || r.service || '').includes(kw) ||
        (r.sales || '').includes(kw)
      )) return false;
      if (applied.endRange && applied.endRange[0] && applied.endRange[1]) {
        if (!r.endDate) return false;
        const e = dayjs(r.endDate);
        if (e.isBefore(applied.endRange[0].startOf('day')) || e.isAfter(applied.endRange[1].endOf('day'))) return false;
      }
      return true;
    });
  }, [rows, applied]);

  const summary = useMemo(() => {
    const receivable = filtered.reduce((s, r) => s + (Number(r.fee) || 0), 0);
    const customers = new Set(filtered.map(r => r.customer).filter(Boolean)).size;
    const overdue = filtered.filter(r => alertOf(r.endDate) === '逾期').length;
    const near = filtered.filter(r => alertOf(r.endDate) === '临期').length;
    return { receivable, count: filtered.length, customers, overdue, near };
  }, [filtered]);

  const handleQuery = () => setApplied({ serviceType, status, keyword, endRange });
  const handleReset = () => {
    setServiceType(undefined); setStatus(undefined); setKeyword(''); setEndRange(null); setApplied({});
  };

  const statusOptions = useMemo(() => {
    const all = new Set(rows.map(r => r.renewStatus || r.status).filter(Boolean));
    return [...all].map(s => ({ label: s, value: s }));
  }, [rows]);

  const columns = [
    { title: '序号', width: 60, align: 'center', render: (_, __, i) => i + 1 },
    { title: '业务类型', dataIndex: 'serviceType', width: 100, align: 'center', render: v => <Tag color={BIZ_META[v]?.color}>{BIZ_META[v]?.label || v}</Tag> },
    { title: '客户公司', dataIndex: 'customer', width: 180, ellipsis: true },
    { title: '项目名称', dataIndex: 'project', width: 160, ellipsis: true },
    { title: '船舶名称', dataIndex: 'vessel', width: 130, align: 'center' },
    { title: '产品/服务', dataIndex: 'itemName', width: 180, ellipsis: true, render: (_, r) => r.product || r.service || '—' },
    { title: '业务员', dataIndex: 'sales', width: 90, align: 'center' },
    { title: '服务开始', dataIndex: 'startDate', width: 110, align: 'center' },
    { title: '服务到期', dataIndex: 'endDate', width: 110, align: 'center', render: v => {
      const alert = alertOf(v);
      return <span style={{ color: END_COLOR[alert] || undefined, fontWeight: alert ? 600 : undefined }}>{v || '—'}</span>;
    }},
    { title: '服务金额（元）', dataIndex: 'fee', width: 120, align: 'right', render: money },
    { title: '续费情况', width: 110, align: 'center', render: (_, r) => {
      const s = r.renewStatus || r.status;
      const color = RENEW_STATUS_COLOR[s] || DUTY_STATUS_COLOR[s] || 'default';
      return <Tag color={color}>{s || '—'}</Tag>;
    }},
    { title: '预警', width: 90, align: 'center', render: (_, r) => {
      const alert = alertOf(r.endDate);
      return alert ? <Tag color={ALERT_COLOR[alert]}>{alert}</Tag> : <span style={{ color: '#bfbfbf' }}>—</span>;
    }},
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span>服务到期：</span>
        <RangePicker value={endRange} onChange={setEndRange} allowClear />
        <Select allowClear placeholder="业务类型" value={serviceType} onChange={setServiceType} style={{ width: 120 }}
          options={BIZ_KEYS.map(b => ({ label: BIZ_META[b].label, value: b }))} />
        <Select allowClear placeholder="业务状态" value={status} onChange={setStatus} style={{ width: 140 }} options={statusOptions} />
        <Input.Search allowClear placeholder="客户/船名/项目/产品/业务员" value={keyword} onChange={e => setKeyword(e.target.value)} style={{ width: 240 }} onSearch={handleQuery} />
        <Button type="primary" icon={<SearchOutlined />} onClick={handleQuery}>查询</Button>
        <Button onClick={handleReset}>重置</Button>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {[
          { label: '服务金额合计', text: money(summary.receivable), color: '#333' },
          { label: '记录数', text: `${summary.count} 条`, color: '#333' },
          { label: '客户数', text: `${summary.customers} 家`, color: '#333' },
          { label: '逾期笔数', text: `${summary.overdue} 条`, color: summary.overdue ? '#ff4d4f' : '#333' },
          { label: '临期笔数', text: `${summary.near} 条`, color: summary.near ? '#fa8c16' : '#333' },
        ].map(c => (
          <div key={c.label} style={{ flex: 1, minWidth: 130, background: '#fafafa', border: '1px solid #f0f0f0', borderRadius: 6, padding: '8px 14px' }}>
            <div style={{ fontSize: 12, color: '#8c8c8c', marginBottom: 2 }}>{c.label}</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: c.color, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{c.text}</div>
          </div>
        ))}
      </div>
      <div style={{ fontSize: 11, color: '#999', marginBottom: 12 }}>
        口径说明：本表合并产品续费（年费）与代值班服务两类周期性服务收入；一船一周期一行。"续费情况"列显示年费行的 renewStatus 或代值班行的服务状态。
      </div>

      <Table
        columns={columns} dataSource={filtered} rowKey="id" size="middle" scroll={{ x: 1380 }}
        pagination={{ pageSize: 20, showTotal: t => `共 ${t} 条` }}
        locale={{ emptyText: <Empty description="暂无服务收入记录" /> }}
      />
    </Card>
  );
}
