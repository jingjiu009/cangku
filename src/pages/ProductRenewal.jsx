import { useMemo, useState } from 'react';
import {
  Card, Table, Button, Modal, Input, Select, DatePicker, Radio,
  InputNumber, message, ConfigProvider,
} from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getData, setData, genId } from '../data/mockData';

const { RangePicker } = DatePicker;
const KEY = 'productRenewals';
const money = (n) => (n === undefined || n === null || n === '' ? '' : Number(n).toFixed(0));

const RENEW_STATUS = ['在用船舶', '停用船舶', '已退网'];
const DEVICE_STATUS = ['在用', '停用', '故障'];
const PRODUCTS = ['值班室监控', '智能监控-初级版(江船)', '智能监控-基础版(江船)'];

const today = () => dayjs().startOf('day');
// 到期时间着色：逾期红、临期(60天内)橙
const endColor = (d) => {
  if (!d) return undefined;
  const e = dayjs(d).startOf('day');
  if (e.isBefore(today())) return '#ff4d4f';
  if (e.diff(today(), 'day') <= 60) return '#fa8c16';
  return undefined;
};

const blankDraft = () => ({
  id: '', customer: '', vessel: '', project: '', product: undefined, sales: '',
  collector: '', startDate: '', endDate: '', status: '在用船舶', fee: undefined, feeDesc: '', deviceStatus: undefined,
});

// 数据来源待接入，先播种与界面原型一致的模拟数据
const seed = () => {
  const rows = [
    ['环洋2201（ID:67...）', '值班室监控', '2026-10-01', '2026-10-10', 789, '789ceshi1'],
    ['测试粤标视频（l...）', '值班室监控', '2026-09-30', '2026-10-08', 23, '23'],
    ['吕洞宾001（ID:6...）', '智能监控-初级版(江船)', '2026-10-31', '2026-11-01', 486, '486'],
    ['宝乐-换下的旧机...', '智能监控-初级版(江船)', '2026-10-31', '2026-11-01', 456, '456'],
    ['粤连州客4026（l...', '智能监控-基础版(江船)', '2026-10-31', '2026-11-01', 800, '123'],
    ['配置测试（ID:67...）', '值班室监控', '2026-11-01', '2026-11-03', 56, '456'],
    ['测试6（ID:13800...）', '值班室监控', '2026-09-30', '2026-11-10', 7892569, '7892569'],
    ['鼎航8799（ID:67...）', '智能监控-初级版(江船)', '2026-10-05', '2026-11-23', 8000, '123'],
    ['hy808（ID:13800...）', '智能监控-初级版(江船)', '2026-10-05', '2026-11-23', 8000, '123'],
  ];
  return rows.map(([vessel, product, startDate, endDate, fee, feeDesc]) => ({
    id: genId('PR'), customer: '', vessel, project: '货舱视频监控系统-珠电', product,
    sales: '肖锦涛 全栈', collector: '肖锦涛 全栈', startDate, endDate, status: '在用船舶', fee, feeDesc, deviceStatus: '在用',
  }));
};

function Field({ label, required, children, labelWidth = 84 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 12 }}>
      <div style={{ width: labelWidth, flexShrink: 0, textAlign: 'right', paddingTop: 4 }}>
        {required && <span style={{ color: '#ff4d4f', marginRight: 2 }}>* </span>}{label}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

export default function ProductRenewal() {
  const [list, setList] = useState(() => {
    const cur = getData(KEY) || [];
    // 老数据字段迁移：renewStatus → status
    const normalized = cur.map(r => ({ ...r, status: r.status || r.renewStatus }));
    if (normalized.length) {
      if (JSON.stringify(normalized) !== JSON.stringify(cur)) setData(KEY, normalized);
      return normalized;
    }
    const s = seed();
    setData(KEY, s);
    return s;
  });

  // 筛选条件
  const [fCollector, setFCollector] = useState(undefined);
  const [fRenew, setFRenew] = useState('在用船舶');
  const [fProject, setFProject] = useState('');
  const [fCustomer, setFCustomer] = useState('');
  const [fEndRange, setFEndRange] = useState(null);
  const [fContact, setFContact] = useState(undefined); // 年费逾期船舶 / 年费临期船舶
  const [fDevice, setFDevice] = useState(undefined);
  const [fVessel, setFVessel] = useState('');
  const [applied, setApplied] = useState({ renew: '在用船舶' });

  // 弹窗
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(blankDraft());
  const [editingId, setEditingId] = useState(null);

  const save = (d) => { setList(d); setData(KEY, d); };
  const collectors = [...new Set(list.map(r => r.collector).filter(Boolean))];

  const filtered = useMemo(() => list.filter(r => {
    const a = applied;
    if (a.collector && r.collector !== a.collector) return false;
    if (a.renew && r.status !== a.renew) return false;
    if (a.project && !(r.project || '').includes(a.project)) return false;
    if (a.customer && !(r.customer || '').includes(a.customer)) return false;
    if (a.device && r.deviceStatus !== a.device) return false;
    if (a.vessel && !(r.vessel || '').includes(a.vessel)) return false;
    if (a.endRange && a.endRange[0] && a.endRange[1]) {
      const e = dayjs(r.endDate);
      if (e.isBefore(a.endRange[0].startOf('day')) || e.isAfter(a.endRange[1].endOf('day'))) return false;
    }
    if (a.contact === '年费逾期船舶' && !(r.endDate && dayjs(r.endDate).startOf('day').isBefore(today()))) return false;
    if (a.contact === '年费临期船舶') {
      const e = dayjs(r.endDate).startOf('day');
      const near = !e.isBefore(today()) && e.diff(today(), 'day') <= 60;
      if (!near) return false;
    }
    return true;
  }), [list, applied]);

  const handleQuery = () => setApplied({
    collector: fCollector, renew: fRenew, project: fProject.trim(), customer: fCustomer.trim(),
    device: fDevice, vessel: fVessel.trim(), endRange: fEndRange, contact: fContact,
  });
  const handleReset = () => {
    setFCollector(undefined); setFRenew('在用船舶'); setFProject(''); setFCustomer('');
    setFEndRange(null); setFContact(undefined); setFDevice(undefined); setFVessel('');
    setApplied({ renew: '在用船舶' });
  };

  const doExport = (rows, name) => {
    const head = ['客户公司', '船名', '项目名', '产品名称', '销售', '催收人', '开始时间', '到期时间', '续费情况', '年费金额（元）', '年费说明'];
    const lines = [head.join(',')];
    rows.forEach(r => lines.push([r.customer, r.vessel, r.project, r.product, r.sales, r.collector, r.startDate, r.endDate, r.status, r.fee ?? '', `"${r.feeDesc || ''}"`].join(',')));
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${name}_${dayjs().format('YYYYMMDD_HHmmss')}.csv`;
    a.click(); URL.revokeObjectURL(url);
    message.success('已导出');
  };
  const handleExport = () => doExport(filtered, '产品续费');
  const handleExportNoFee = () => doExport(filtered.filter(r => r.fee === undefined || r.fee === null || r.fee === ''), '未新增年费船舶');

  const openAdd = () => { setDraft(blankDraft()); setEditingId(null); setOpen(true); };
  const openEdit = (r) => { setDraft({ ...r }); setEditingId(r.id); setOpen(true); };
  const patch = (p) => setDraft(d => ({ ...d, ...p }));

  const handleOk = () => {
    if (!draft.vessel.trim()) { message.warning('请输入船名'); return; }
    if (!draft.endDate) { message.warning('请选择到期时间'); return; }
    if (editingId) save(list.map(r => r.id === editingId ? { ...r, ...draft } : r));
    else save([{ ...draft, id: genId('PR') }, ...list]);
    message.success(editingId ? '修改成功' : '新增成功');
    setOpen(false);
  };

  const columns = [
    { title: '客户公司', dataIndex: 'customer', width: 120, render: v => v || '' },
    { title: '船名', dataIndex: 'vessel', width: 160, ellipsis: true },
    { title: '项目名', dataIndex: 'project', width: 160 },
    { title: '产品名称', dataIndex: 'product', width: 160 },
    { title: '销售', dataIndex: 'sales', width: 120 },
    { title: '催收人', dataIndex: 'collector', width: 120 },
    { title: '开始时间', dataIndex: 'startDate', width: 120 },
    { title: '到期时间', dataIndex: 'endDate', width: 120, render: v => <span style={{ color: endColor(v), fontWeight: v && endColor(v) ? 600 : 400 }}>{v}</span> },
    { title: '续费情况', dataIndex: 'status', width: 100 },
    { title: '年费金额（元）', dataIndex: 'fee', width: 120, render: money },
    { title: '年费说明', dataIndex: 'feeDesc', width: 120 },
    { title: '操作', width: 80, fixed: 'right', render: (_, r) => <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openEdit(r)}>修改</Button> },
  ];

  return (
    <Card>
      {/* 筛选栏 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <span>催收人：</span>
        <Select placeholder="请选择" value={fCollector} onChange={setFCollector} allowClear style={{ width: 130 }} options={collectors.map(c => ({ label: c, value: c }))} />
        <span>续费情况：</span>
        <Select value={fRenew} onChange={setFRenew} style={{ width: 120 }} options={RENEW_STATUS.map(s => ({ label: s, value: s }))} />
        <span>项目名：</span>
        <Input placeholder="请输入" value={fProject} onChange={e => setFProject(e.target.value)} style={{ width: 140 }} allowClear />
        <span>客户公司：</span>
        <Input placeholder="请输入" value={fCustomer} onChange={e => setFCustomer(e.target.value)} style={{ width: 140 }} allowClear />
        <span>到期时间：</span>
        <RangePicker value={fEndRange} onChange={setFEndRange} allowClear />
        <span>联系续费：</span>
        <Radio.Group value={fContact} onChange={e => setFContact(e.target.value)} options={[{ label: '年费逾期船舶', value: '年费逾期船舶' }, { label: '年费临期船舶', value: '年费临期船舶' }]} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <span>设备状态：</span>
        <Select placeholder="请选择" value={fDevice} onChange={setFDevice} allowClear style={{ width: 130 }} options={DEVICE_STATUS.map(s => ({ label: s, value: s }))} />
        <Button type="primary" icon={<SearchOutlined />} onClick={handleQuery}>查询</Button>
        <Button onClick={handleReset}>重置</Button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <span>船舶名称：</span>
        <Input placeholder="请输入" value={fVessel} onChange={e => setFVessel(e.target.value)} style={{ width: 200 }} allowClear />
        <Button type="primary" onClick={openAdd}>新增船舶年费</Button>
        <Button type="primary" onClick={() => message.info('到期时间（功能待接入）')}>到期时间</Button>
        <Button type="primary" onClick={handleExport}>导出</Button>
        <Button type="primary" onClick={handleExportNoFee}>导出未新增年费船舶</Button>
      </div>

      <Table
        columns={columns} dataSource={filtered} rowKey="id"
        scroll={{ x: 1600 }}
        pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
      />

      {/* 新增/修改 船舶年费弹窗 */}
      <Modal title={editingId ? '修改船舶年费' : '新增船舶年费'} open={open} onOk={handleOk} onCancel={() => setOpen(false)} width={640} okText="保存" cancelText="取消">
        <ConfigProvider>
          <Field label="客户公司"><Input value={draft.customer} onChange={e => patch({ customer: e.target.value })} /></Field>
          <Field label="船名" required><Input value={draft.vessel} onChange={e => patch({ vessel: e.target.value })} /></Field>
          <Field label="项目名"><Input value={draft.project} onChange={e => patch({ project: e.target.value })} /></Field>
          <Field label="产品名称"><Select value={draft.product} onChange={v => patch({ product: v })} style={{ width: '100%' }} options={PRODUCTS.map(p => ({ label: p, value: p }))} /></Field>
          <Field label="销售"><Input value={draft.sales} onChange={e => patch({ sales: e.target.value })} /></Field>
          <Field label="催收人"><Input value={draft.collector} onChange={e => patch({ collector: e.target.value })} /></Field>
          <Field label="开始时间"><DatePicker value={draft.startDate ? dayjs(draft.startDate) : null} onChange={(_, s) => patch({ startDate: s })} style={{ width: '100%' }} /></Field>
          <Field label="到期时间" required><DatePicker value={draft.endDate ? dayjs(draft.endDate) : null} onChange={(_, s) => patch({ endDate: s })} style={{ width: '100%' }} /></Field>
          <Field label="续费情况"><Select value={draft.status} onChange={v => patch({ status: v })} style={{ width: '100%' }} options={RENEW_STATUS.map(s => ({ label: s, value: s }))} /></Field>
          <Field label="设备状态"><Select value={draft.deviceStatus} onChange={v => patch({ deviceStatus: v })} style={{ width: '100%' }} options={DEVICE_STATUS.map(s => ({ label: s, value: s }))} /></Field>
          <Field label="年费金额"><InputNumber style={{ width: '100%' }} min={0} value={draft.fee} onChange={v => patch({ fee: v })} /></Field>
          <Field label="年费说明"><Input value={draft.feeDesc} onChange={e => patch({ feeDesc: e.target.value })} /></Field>
        </ConfigProvider>
      </Modal>
    </Card>
  );
}
