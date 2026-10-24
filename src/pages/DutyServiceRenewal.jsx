import { useMemo, useState } from 'react';
import {
  Card, Table, Button, Modal, Input, Select, DatePicker,
  InputNumber, message, ConfigProvider,
} from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getData, setData, genId } from '../data/mockData';

const { RangePicker } = DatePicker;
const KEY = 'dutyServiceRecords';
const money = (n) => (n === undefined || n === null || n === '' ? '' : Number(n).toFixed(0));

const DUTY_STATUS = ['服务中', '已到期', '已暂停'];
const SERVICES = ['代值班服务', '船舶代值班委托'];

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
  id: '', customer: '', vessel: '', project: '', service: undefined, sales: '',
  collector: '', startDate: '', endDate: '', status: '服务中', fee: undefined, feeDesc: '',
});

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

export default function DutyServiceRenewal() {
  const [list, setList] = useState(() => getData(KEY) || []);

  // 筛选条件
  const [fCollector, setFCollector] = useState(undefined);
  const [fStatus, setFStatus] = useState(undefined);
  const [fProject, setFProject] = useState('');
  const [fCustomer, setFCustomer] = useState('');
  const [fEndRange, setFEndRange] = useState(null);
  const [fContact, setFContact] = useState(undefined); // 服务逾期 / 服务临期
  const [fVessel, setFVessel] = useState('');
  const [applied, setApplied] = useState({});

  // 弹窗
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(blankDraft());
  const [editingId, setEditingId] = useState(null);

  const save = (d) => { setList(d); setData(KEY, d); };
  const collectors = [...new Set(list.map(r => r.collector).filter(Boolean))];

  const filtered = useMemo(() => list.filter(r => {
    const a = applied;
    if (a.collector && r.collector !== a.collector) return false;
    if (a.status && r.status !== a.status) return false;
    if (a.project && !(r.project || '').includes(a.project)) return false;
    if (a.customer && !(r.customer || '').includes(a.customer)) return false;
    if (a.vessel && !(r.vessel || '').includes(a.vessel)) return false;
    if (a.endRange && a.endRange[0] && a.endRange[1]) {
      const e = dayjs(r.endDate);
      if (e.isBefore(a.endRange[0].startOf('day')) || e.isAfter(a.endRange[1].endOf('day'))) return false;
    }
    if (a.contact === '服务逾期' && !(r.endDate && dayjs(r.endDate).startOf('day').isBefore(today()))) return false;
    if (a.contact === '服务临期') {
      const e = dayjs(r.endDate).startOf('day');
      const near = !e.isBefore(today()) && e.diff(today(), 'day') <= 60;
      if (!near) return false;
    }
    return true;
  }), [list, applied]);

  const handleQuery = () => setApplied({
    collector: fCollector, status: fStatus, project: fProject.trim(), customer: fCustomer.trim(),
    vessel: fVessel.trim(), endRange: fEndRange, contact: fContact,
  });
  const handleReset = () => {
    setFCollector(undefined); setFStatus(undefined); setFProject(''); setFCustomer('');
    setFEndRange(null); setFContact(undefined); setFVessel('');
    setApplied({});
  };

  const doExport = (rows, name) => {
    const head = ['客户公司', '船名', '项目名', '服务类型', '销售', '催收人', '开始时间', '到期时间', '服务状态', '服务金额（元）', '说明'];
    const lines = [head.join(',')];
    rows.forEach(r => lines.push([r.customer, r.vessel, r.project, r.service, r.sales, r.collector, r.startDate, r.endDate, r.status, r.fee ?? '', `"${r.feeDesc || ''}"`].join(',')));
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${name}_${dayjs().format('YYYYMMDD_HHmmss')}.csv`;
    a.click(); URL.revokeObjectURL(url);
    message.success('已导出');
  };
  const handleExport = () => doExport(filtered, '代值班服务');

  const openAdd = () => { setDraft(blankDraft()); setEditingId(null); setOpen(true); };
  const openEdit = (r) => { setDraft({ ...r }); setEditingId(r.id); setOpen(true); };
  const patch = (p) => setDraft(d => ({ ...d, ...p }));

  const handleOk = () => {
    if (!draft.vessel.trim()) { message.warning('请输入船名'); return; }
    if (!draft.endDate) { message.warning('请选择到期时间'); return; }
    if (editingId) save(list.map(r => r.id === editingId ? { ...r, ...draft } : r));
    else save([{ ...draft, id: genId('DS') }, ...list]);
    message.success(editingId ? '修改成功' : '新增成功');
    setOpen(false);
  };

  const columns = [
    { title: '客户公司', dataIndex: 'customer', width: 140, render: v => v || '' },
    { title: '船名', dataIndex: 'vessel', width: 160, ellipsis: true },
    { title: '项目名', dataIndex: 'project', width: 160 },
    { title: '服务类型', dataIndex: 'service', width: 120 },
    { title: '销售', dataIndex: 'sales', width: 110 },
    { title: '催收人', dataIndex: 'collector', width: 110 },
    { title: '开始时间', dataIndex: 'startDate', width: 120 },
    { title: '到期时间', dataIndex: 'endDate', width: 120, render: v => <span style={{ color: endColor(v), fontWeight: v && endColor(v) ? 600 : 400 }}>{v}</span> },
    { title: '服务状态', dataIndex: 'status', width: 100 },
    { title: '服务金额（元）', dataIndex: 'fee', width: 120, render: money },
    { title: '说明', dataIndex: 'feeDesc', width: 120 },
    { title: '操作', width: 80, fixed: 'right', render: (_, r) => <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openEdit(r)}>修改</Button> },
  ];

  return (
    <Card>
      {/* 筛选栏 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <span>催收人：</span>
        <Select placeholder="请选择" value={fCollector} onChange={setFCollector} allowClear style={{ width: 130 }} options={collectors.map(c => ({ label: c, value: c }))} />
        <span>服务状态：</span>
        <Select placeholder="请选择" value={fStatus} onChange={setFStatus} allowClear style={{ width: 120 }} options={DUTY_STATUS.map(s => ({ label: s, value: s }))} />
        <span>项目名：</span>
        <Input placeholder="请输入" value={fProject} onChange={e => setFProject(e.target.value)} style={{ width: 140 }} allowClear />
        <span>客户公司：</span>
        <Input placeholder="请输入" value={fCustomer} onChange={e => setFCustomer(e.target.value)} style={{ width: 140 }} allowClear />
        <span>到期时间：</span>
        <RangePicker value={fEndRange} onChange={setFEndRange} allowClear />
        <span>联系续费：</span>
        <Select placeholder="请选择" value={fContact} onChange={setFContact} allowClear style={{ width: 130 }} options={[{ label: '服务逾期', value: '服务逾期' }, { label: '服务临期', value: '服务临期' }]} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <span>船舶名称：</span>
        <Input placeholder="请输入" value={fVessel} onChange={e => setFVessel(e.target.value)} style={{ width: 200 }} allowClear />
        <Button type="primary" icon={<SearchOutlined />} onClick={handleQuery}>查询</Button>
        <Button onClick={handleReset}>重置</Button>
        <Button type="primary" onClick={openAdd}>新增代值班服务</Button>
        <Button type="primary" onClick={handleExport}>导出</Button>
      </div>

      <Table
        columns={columns} dataSource={filtered} rowKey="id"
        scroll={{ x: 1500 }}
        pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
      />

      {/* 新增/修改 代值班服务弹窗 */}
      <Modal title={editingId ? '修改代值班服务' : '新增代值班服务'} open={open} onOk={handleOk} onCancel={() => setOpen(false)} width={640} okText="保存" cancelText="取消">
        <ConfigProvider>
          <Field label="客户公司"><Input value={draft.customer} onChange={e => patch({ customer: e.target.value })} /></Field>
          <Field label="船名" required><Input value={draft.vessel} onChange={e => patch({ vessel: e.target.value })} /></Field>
          <Field label="项目名"><Input value={draft.project} onChange={e => patch({ project: e.target.value })} /></Field>
          <Field label="服务类型"><Select value={draft.service} onChange={v => patch({ service: v })} style={{ width: '100%' }} options={SERVICES.map(s => ({ label: s, value: s }))} /></Field>
          <Field label="销售"><Input value={draft.sales} onChange={e => patch({ sales: e.target.value })} /></Field>
          <Field label="催收人"><Input value={draft.collector} onChange={e => patch({ collector: e.target.value })} /></Field>
          <Field label="开始时间"><DatePicker value={draft.startDate ? dayjs(draft.startDate) : null} onChange={(_, s) => patch({ startDate: s })} style={{ width: '100%' }} /></Field>
          <Field label="到期时间" required><DatePicker value={draft.endDate ? dayjs(draft.endDate) : null} onChange={(_, s) => patch({ endDate: s })} style={{ width: '100%' }} /></Field>
          <Field label="服务状态"><Select value={draft.status} onChange={v => patch({ status: v })} style={{ width: '100%' }} options={DUTY_STATUS.map(s => ({ label: s, value: s }))} /></Field>
          <Field label="服务金额"><InputNumber style={{ width: '100%' }} min={0} value={draft.fee} onChange={v => patch({ fee: v })} /></Field>
          <Field label="说明"><Input value={draft.feeDesc} onChange={e => patch({ feeDesc: e.target.value })} /></Field>
        </ConfigProvider>
      </Modal>
    </Card>
  );
}
