import { useMemo, useState } from 'react';
import {
  Card, Table, Button, Modal, Space, Input, Select, DatePicker, Radio,
  InputNumber, message, Popconfirm, ConfigProvider,
} from 'antd';
import { PlusOutlined, SearchOutlined, MinusCircleOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getData, setData, genId } from '../data/mockData';

const { RangePicker } = DatePicker;
const money = (n) => Number(n || 0).toFixed(2);
const KEY = 'paymentRecords';

const BANKS = ['工商银行', '建设银行', '农业银行', '中国银行', '招商银行', '其它'];
const PAY_METHODS = ['银行转账', '微信支付', '现金代收', '其它'];
const FEE_TYPES = ['设备款', '安装费', '年费', '维保费', '其它'];
const SALESPERSONS = ['吴红柳', '杨波', 'tyson', '文俊', '雷丽琴', '李永欣', '张龙飞', '黄柏林', '肖锦涛'];
const LINK_TYPES = [{ label: '无', value: '无' }, { label: '实施单', value: '实施单' }, { label: '对账单', value: '对账单' }];

const blankAssoc = () => ({ id: genId('PA'), salesperson: undefined, linkType: '无', linkNo: '', feeType: undefined, vessels: [] });
const blankDraft = () => ({
  id: '', bank: undefined, arrivalTime: '', amount: undefined, fee: 0,
  counterparty: '', payMethod: undefined, remark: '', invoiceNo: '',
  associations: [blankAssoc()],
});

// 首次进入播种模拟数据（与列表原型一致）
const seed = () => [
  { id: genId('PAY'), bank: '工商银行', arrivalTime: '2026-10-09 08:20:16', amount: 1000, fee: 0, counterparty: '99', payMethod: '银行转账', remark: '', invoiceNo: '', status: '已提交', associations: [{ id: genId('PA'), salesperson: '杨波', linkType: '实施单', linkNo: '', feeType: '设备款', vessels: [] }, { id: genId('PA'), salesperson: '吴红柳', linkType: '无', linkNo: '', feeType: '安装费', vessels: [] }, { id: genId('PA'), salesperson: '杨波', linkType: '无', linkNo: '', feeType: '年费', vessels: [] }] },
  { id: genId('PAY'), bank: '建设银行', arrivalTime: '2026-10-08 00:00:00', amount: 1000, fee: 0, counterparty: '4444', payMethod: '微信支付', remark: '', invoiceNo: '', status: '草稿', associations: [{ id: genId('PA'), salesperson: '吴红柳', linkType: '无', linkNo: '', feeType: '设备款', vessels: [] }] },
  { id: genId('PAY'), bank: '工商银行', arrivalTime: '2026-09-30 00:00:00', amount: 50000, fee: 50, counterparty: '55555555', payMethod: '银行转账', remark: '555555555', invoiceNo: '', status: '草稿', associations: [{ id: genId('PA'), salesperson: '吴红柳', linkType: '实施单', linkNo: '', feeType: '设备款', vessels: [] }] },
  { id: genId('PAY'), bank: '农业银行', arrivalTime: '2026-09-28 00:00:00', amount: 2222, fee: 22, counterparty: '222', payMethod: '银行转账', remark: '', invoiceNo: '', status: '草稿', associations: [{ id: genId('PA'), salesperson: '杨波', linkType: '无', linkNo: '', feeType: '安装费', vessels: [] }, { id: genId('PA'), salesperson: '吴红柳', linkType: '无', linkNo: '', feeType: '年费', vessels: [] }] },
  { id: genId('PAY'), bank: '中国银行', arrivalTime: '2026-09-24 17:20:02', amount: 111, fee: 2, counterparty: '11111', payMethod: '现金代收', remark: '', invoiceNo: '', status: '草稿', associations: [{ id: genId('PA'), salesperson: '吴红柳', linkType: '无', linkNo: '', feeType: '设备款', vessels: [] }] },
  { id: genId('PAY'), bank: '工商银行', arrivalTime: '2026-09-24 16:44:57', amount: 1, fee: 0, counterparty: '11', payMethod: '银行转账', remark: '', invoiceNo: '', status: '已提交', associations: [{ id: genId('PA'), salesperson: '吴红柳', linkType: '无', linkNo: '', feeType: '设备款', vessels: [] }] },
  { id: genId('PAY'), bank: '招商银行', arrivalTime: '2026-09-16 00:00:00', amount: 9800, fee: 0, counterparty: '12', payMethod: '银行转账', remark: '', invoiceNo: '', status: '草稿', associations: [{ id: genId('PA'), salesperson: '吴红柳', linkType: '实施单', linkNo: '', feeType: '维保费', vessels: [] }] },
];

// 字段行：左侧标签（含必填星号），右侧内容
function Field({ label, required, children, style }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 12, ...style }}>
      <div style={{ width: 96, flexShrink: 0, textAlign: 'right', paddingTop: 4 }}>
        {required && <span style={{ color: '#ff4d4f', marginRight: 2 }}>* </span>}{label}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
    </div>
  );
}

const sectionTitle = (t) => (
  <div style={{ textAlign: 'center', fontWeight: 600, background: '#fafafa', padding: '8px 0', borderRadius: 4, marginBottom: 16 }}>{t}</div>
);

export default function PaymentManage() {
  const [list, setList] = useState(() => {
    const cur = getData(KEY);
    if (cur && cur.length) return cur;
    const s = seed();
    setData(KEY, s);
    return s;
  });
  const implementations = getData('salesImplementations') || [];

  // 筛选条件
  const [range, setRange] = useState(null);
  const [fCustomer, setFCustomer] = useState('');
  const [fSales, setFSales] = useState(undefined);
  const [fStatus, setFStatus] = useState(undefined);
  const [fInvoice, setFInvoice] = useState('');
  const [fBank, setFBank] = useState(undefined);
  const [applied, setApplied] = useState({});

  // 弹窗
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(blankDraft());
  const [editingId, setEditingId] = useState(null); // 非空=编辑已有
  const [viewMode, setViewMode] = useState(false);

  const save = (d) => { setList(d); setData(KEY, d); };

  const filtered = useMemo(() => list.filter(r => {
    const a = applied;
    if (a.range && a.range[0] && a.range[1]) {
      const t = dayjs(r.arrivalTime);
      if (t.isBefore(a.range[0].startOf('day')) || t.isAfter(a.range[1].endOf('day'))) return false;
    }
    if (a.customer && !(r.counterparty || '').includes(a.customer)) return false;
    if (a.sales && !(r.associations || []).some(x => x.salesperson === a.sales)) return false;
    if (a.status && r.status !== a.status) return false;
    if (a.invoice && !(r.invoiceNo || '').includes(a.invoice)) return false;
    if (a.bank && r.bank !== a.bank) return false;
    return true;
  }), [list, applied]);

  const total = filtered.reduce((s, r) => s + Number(r.amount || 0), 0);

  const handleQuery = () => setApplied({ range, customer: fCustomer.trim(), sales: fSales, status: fStatus, invoice: fInvoice.trim(), bank: fBank });
  const handleReset = () => { setRange(null); setFCustomer(''); setFSales(undefined); setFStatus(undefined); setFInvoice(''); setFBank(undefined); setApplied({}); };

  const handleExport = () => {
    const head = ['序号', '销售', '客户', '到账金额', '手续费', '到账时间', '备注', '发票号', '状态'];
    const lines = [head.join(',')];
    filtered.forEach((r, i) => {
      const sales = (r.associations || []).map(x => x.salesperson).filter(Boolean).join(' ');
      lines.push([i + 1, `"${sales}"`, `"${r.counterparty || ''}"`, money(r.amount), money(r.fee), r.arrivalTime, `"${r.remark || ''}"`, r.invoiceNo || '', r.status].join(','));
    });
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `收款管理_${dayjs().format('YYYYMMDD_HHmmss')}.csv`;
    a.click(); URL.revokeObjectURL(url);
    message.success('已导出');
  };

  // ===== 弹窗操作 =====
  const openAdd = () => { setDraft(blankDraft()); setEditingId(null); setViewMode(false); setOpen(true); };
  const openEdit = (r) => { setDraft(JSON.parse(JSON.stringify(r))); setEditingId(r.id); setViewMode(false); setOpen(true); };
  const openView = (r) => { setDraft(JSON.parse(JSON.stringify(r))); setEditingId(r.id); setViewMode(true); setOpen(true); };

  const patch = (p) => setDraft(d => ({ ...d, ...p }));
  const patchAssoc = (ai, p) => setDraft(d => ({ ...d, associations: d.associations.map((a, i) => i === ai ? { ...a, ...p } : a) }));
  const addAssoc = () => setDraft(d => ({ ...d, associations: [...d.associations, blankAssoc()] }));
  const removeAssoc = (ai) => setDraft(d => ({ ...d, associations: d.associations.filter((_, i) => i !== ai) }));
  const patchVessel = (ai, vi, p) => setDraft(d => ({ ...d, associations: d.associations.map((a, i) => i === ai ? { ...a, vessels: a.vessels.map((v, j) => j === vi ? { ...v, ...p } : v) } : a) }));
  const addVessel = (ai) => setDraft(d => ({ ...d, associations: d.associations.map((a, i) => i === ai ? { ...a, vessels: [...a.vessels, { id: genId('PV'), vesselName: '', productName: '', receiveTime: '' }] } : a) }));
  const removeVessel = (ai, vi) => setDraft(d => ({ ...d, associations: d.associations.map((a, i) => i === ai ? { ...a, vessels: a.vessels.filter((_, j) => j !== vi) } : a) }));

  // 选择实施单：带出船舶/产品
  const implOptions = implementations.map(x => ({ label: `${x.projectName}（${x.companyName}）`, value: x.id }));
  const onPickImpl = (ai, implId) => {
    const impl = implementations.find(x => x.id === implId);
    const vessels = (impl?.vessels || []).map(v => ({ id: genId('PV'), vesselName: v.vesselName || '', productName: v.productType || '', receiveTime: '' }));
    patchAssoc(ai, { linkNo: implId, vessels });
  };

  const validate = () => {
    if (!draft.bank) { message.warning('请选择到账银行'); return false; }
    if (!draft.arrivalTime) { message.warning('请选择到账时间'); return false; }
    if (draft.amount === undefined || draft.amount === null) { message.warning('请输入到账金额'); return false; }
    if (!draft.counterparty.trim()) { message.warning('请输入对方户名'); return false; }
    if (!draft.payMethod) { message.warning('请选择付款方式'); return false; }
    for (const a of draft.associations) {
      if (!a.salesperson) { message.warning('收款关联信息：请选择销售'); return false; }
      if (!a.linkType) { message.warning('收款关联信息：请选择关联类型'); return false; }
      if (a.linkType !== '无' && !a.linkNo) { message.warning('收款关联信息：请选择关联单号'); return false; }
      if (!a.feeType) { message.warning('收款关联信息：请选择费用类型'); return false; }
    }
    return true;
  };

  const persist = (status) => {
    if (!validate()) return;
    const payload = { ...draft, status };
    if (editingId) save(list.map(r => r.id === editingId ? { ...r, ...payload } : r));
    else save([{ ...payload, id: genId('PAY'), createTime: dayjs().format('YYYY-MM-DD HH:mm:ss') }, ...list]);
    message.success(status === '草稿' ? '已保存草稿' : '已提交');
    setOpen(false);
  };

  const handleDelete = (id) => { save(list.filter(r => r.id !== id)); message.success('已删除'); };
  const handleWithdraw = (id) => { save(list.map(r => r.id === id ? { ...r, status: '草稿' } : r)); message.success('已撤回为草稿'); };

  const columns = [
    { title: '序号', width: 60, align: 'center', render: (_, __, i) => i + 1 },
    { title: '销售', width: 160, render: (_, r) => (r.associations || []).map(x => x.salesperson).filter(Boolean).join(',') },
    { title: '客户', dataIndex: 'counterparty', width: 140 },
    { title: '到账金额', dataIndex: 'amount', width: 120, render: money },
    { title: '手续费', dataIndex: 'fee', width: 100, render: (v) => (v ? money(v) : '') },
    { title: '到账时间', dataIndex: 'arrivalTime', width: 180 },
    { title: '备注', dataIndex: 'remark', width: 140 },
    { title: '发票号', dataIndex: 'invoiceNo', width: 120 },
    {
      title: '操作', width: 120, fixed: 'right',
      render: (_, r) => r.status === '草稿' ? (
        <Space size={8}>
          <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openEdit(r)}>编辑</Button>
          <Popconfirm title="确认删除该收款记录？" onConfirm={() => handleDelete(r.id)}>
            <Button type="link" size="small" danger style={{ padding: 0 }}>删除</Button>
          </Popconfirm>
        </Space>
      ) : (
        <Space size={8}>
          <Button type="link" size="small" style={{ padding: 0 }} onClick={() => openView(r)}>详情</Button>
          <Button type="link" size="small" danger style={{ padding: 0 }} onClick={() => handleWithdraw(r.id)}>撤回</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      {/* 筛选栏 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 12 }}>
        <span>到账时间：</span>
        <RangePicker value={range} onChange={setRange} allowClear />
        <span>客户：</span>
        <Input value={fCustomer} onChange={e => setFCustomer(e.target.value)} style={{ width: 140 }} allowClear />
        <span>销售：</span>
        <Select placeholder="请选择" value={fSales} onChange={setFSales} allowClear style={{ width: 130 }} options={SALESPERSONS.map(s => ({ label: s, value: s }))} />
        <span>状态：</span>
        <Select placeholder="请选择" value={fStatus} onChange={setFStatus} allowClear style={{ width: 120 }} options={[{ label: '草稿', value: '草稿' }, { label: '已提交', value: '已提交' }]} />
        <span>发票号：</span>
        <Input value={fInvoice} onChange={e => setFInvoice(e.target.value)} style={{ width: 140 }} allowClear />
        <span>到账银行：</span>
        <Select placeholder="请选择" value={fBank} onChange={setFBank} allowClear style={{ width: 140 }} options={BANKS.map(b => ({ label: b, value: b }))} />
      </div>
      <div style={{ display: 'flex', gap: 12, marginBottom: 16 }}>
        <Button type="primary" icon={<SearchOutlined />} onClick={handleQuery}>查询</Button>
        <Button onClick={handleReset}>重置</Button>
        <Button type="primary" onClick={openAdd}>新增</Button>
        <Button type="primary" onClick={handleExport}>导出</Button>
      </div>

      <div style={{ marginBottom: 12, fontWeight: 600 }}>到账合计: {money(total)}</div>

      <Table
        columns={columns} dataSource={filtered} rowKey="id"
        scroll={{ x: 1200 }}
        pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
      />

      {/* 收款录入弹窗 */}
      <Modal
        title="收款" open={open} onCancel={() => setOpen(false)} width={1000}
        styles={{ body: { maxHeight: '72vh', overflowY: 'auto', paddingRight: 8 } }}
        footer={viewMode ? <Button onClick={() => setOpen(false)}>关闭</Button> : (
          <Space>
            <Button type="primary" onClick={() => persist('草稿')}>保存草稿</Button>
            <Button type="primary" onClick={() => persist('已提交')}>提交</Button>
            <Button onClick={() => setOpen(false)}>取消</Button>
          </Space>
        )}
      >
        <ConfigProvider componentDisabled={viewMode}>
          {sectionTitle('收款信息')}
          <Field label="到账银行" required>
            <Select placeholder="请选择" value={draft.bank} onChange={v => patch({ bank: v })} options={BANKS.map(b => ({ label: b, value: b }))} />
          </Field>
          <Field label="到账时间" required>
            <DatePicker showTime placeholder="选择到账时间" style={{ width: '100%' }} value={draft.arrivalTime ? dayjs(draft.arrivalTime) : null} onChange={(_, s) => patch({ arrivalTime: s })} />
          </Field>
          <Field label="到账金额" required>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <InputNumber style={{ flex: 1 }} min={0} value={draft.amount} onChange={v => patch({ amount: v })} />
              <span style={{ flexShrink: 0 }}><span style={{ color: '#ff4d4f' }}>* </span>手续费</span>
              <InputNumber style={{ width: 200, flexShrink: 0 }} min={0} value={draft.fee} onChange={v => patch({ fee: v })} />
            </div>
          </Field>
          <Field label="对方户名" required>
            <Input value={draft.counterparty} onChange={e => patch({ counterparty: e.target.value })} />
          </Field>
          <Field label="付款方式" required>
            <Radio.Group value={draft.payMethod} onChange={e => patch({ payMethod: e.target.value })} options={PAY_METHODS.map(m => ({ label: m, value: m }))} />
          </Field>
          <Field label="发票号">
            <Input value={draft.invoiceNo} onChange={e => patch({ invoiceNo: e.target.value })} />
          </Field>
          <Field label="备注">
            <Input value={draft.remark} onChange={e => patch({ remark: e.target.value })} />
          </Field>

          {/* 收款关联信息 */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', background: '#fafafa', padding: '8px 0', borderRadius: 4, marginBottom: 16 }}>
            <span style={{ fontWeight: 600 }}>收款关联信息</span>
            {!viewMode && <Button type="primary" size="small" style={{ position: 'absolute', right: 0 }} onClick={addAssoc}>新增关联</Button>}
          </div>

          {draft.associations.map((a, ai) => (
            <div key={a.id} style={{ border: '1px solid #f0f0f0', borderRadius: 6, padding: '12px 12px 0', marginBottom: 12, background: '#fcfcfc' }}>
              <Field label="销售" required>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Select placeholder="请选择" value={a.salesperson} onChange={v => patchAssoc(ai, { salesperson: v })} style={{ flex: 1 }} options={SALESPERSONS.map(s => ({ label: s, value: s }))} />
                  {!viewMode && draft.associations.length > 1 && (
                    <MinusCircleOutlined style={{ color: '#ff4d4f', cursor: 'pointer' }} onClick={() => removeAssoc(ai)} />
                  )}
                </div>
              </Field>
              <Field label="关联类型" required>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Select value={a.linkType} onChange={v => patchAssoc(ai, { linkType: v, linkNo: '', vessels: [] })} style={{ width: 140 }} options={LINK_TYPES} />
                  {a.linkType !== '无' && (
                    <>
                      <span style={{ flexShrink: 0 }}><span style={{ color: '#ff4d4f' }}>* </span>关联单号</span>
                      {a.linkType === '实施单' ? (
                        <Select showSearch optionFilterProp="label" placeholder="请选择/搜索目标订单" value={a.linkNo || undefined} onChange={v => onPickImpl(ai, v)} style={{ flex: 1 }} options={implOptions} />
                      ) : (
                        <Input placeholder="请选择/搜索目标订单" value={a.linkNo} onChange={e => patchAssoc(ai, { linkNo: e.target.value })} style={{ flex: 1 }} />
                      )}
                    </>
                  )}
                </div>
              </Field>
              <Field label="费用类型" required>
                <Select placeholder="请选择" value={a.feeType} onChange={v => patchAssoc(ai, { feeType: v })} options={FEE_TYPES.map(f => ({ label: f, value: f }))} />
              </Field>

              {a.linkType === '无' && !viewMode && (
                <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => addVessel(ai)} style={{ marginBottom: 12 }}>新增船舶</Button>
              )}
              <Table
                size="small" rowKey="id" pagination={false} dataSource={a.vessels}
                locale={{ emptyText: '暂无数据' }}
                style={{ marginBottom: 12 }}
                columns={[
                  ...(a.linkType === '无' ? [{ title: '操作', width: 60, render: (_, __, vi) => (!viewMode ? <Button type="link" size="small" danger style={{ padding: 0 }} onClick={() => removeVessel(ai, vi)}>删除</Button> : '—') }] : []),
                  {
                    title: '船舶名称', render: (_, v, vi) => (a.linkType === '无' && !viewMode
                      ? <Input value={v.vesselName} onChange={e => patchVessel(ai, vi, { vesselName: e.target.value })} />
                      : v.vesselName || '—'),
                  },
                  ...(a.linkType !== '无' ? [{ title: '产品名称', render: (_, v) => v.productName || '—' }] : []),
                  {
                    title: '收款时间', width: 200, render: (_, v, vi) => (!viewMode
                      ? <DatePicker showTime value={v.receiveTime ? dayjs(v.receiveTime) : null} onChange={(_, s) => patchVessel(ai, vi, { receiveTime: s })} style={{ width: '100%' }} />
                      : v.receiveTime || '—'),
                  },
                ]}
              />
            </div>
          ))}
        </ConfigProvider>
      </Modal>
    </Card>
  );
}
