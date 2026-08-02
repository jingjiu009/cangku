import { useState } from 'react';
import { Table, Card, Input, Button, Select, Tag, message, Tabs, Modal } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

// 提成比例：毛利 × 25%（写死）
const COMMISSION_RATE = 0.25;

const fmtMoney = (v) => (v == null || isNaN(v) ? '0' : Number(v).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

export default function CommissionManage() {
  const [activeTab, setActiveTab] = useState('records');
  const [records, setRecords] = useState(getData('commissionRecords') || []);
  const outbounds = getData('salesOutbounds') || [];
  const quotes = getData('salesQuotations') || [];
  const implementations = getData('salesImplementations') || [];

  // 产品名称：优先取记录自带字段（新生成），旧数据按报价单/实施单兑底匹配
  const resolveProduct = (r) => {
    const productName = r.productName;
    if (productName) return productName;
    const q = quotes.find(x => x.id === r.quotationId);
    const qv = q ? (q.vessels || []).find(x => x.vesselName && x.vesselName === r.vesselName) || null : null;
    const impl = implementations.find(x => x.id === r.implementationId);
    return productName || qv?.productName || impl?.product || '-';
  };

  // 筛选
  const [applicantFilter, setApplicantFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [monthFilter, setMonthFilter] = useState('');

  const applicants = [...new Set(records.map(r => r.applicant).filter(Boolean))];

  // 冲红弹窗
  const [reversalOpen, setReversalOpen] = useState(false);
  const [reversalTarget, setReversalTarget] = useState(null);
  const [reversalReason, setReversalReason] = useState('');

  // 冲红：原记录置'已冲销'（历史保留），生成负数冲红记录归属当前月份抵扣
  const openReversal = (r) => {
    setReversalTarget(r);
    setReversalReason('');
    setReversalOpen(true);
  };

  const confirmReversal = () => {
    if (!reversalReason.trim()) { message.warning('请填写冲红原因'); return; }
    if (!reversalTarget) return;
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const t = reversalTarget;
    const reversal = {
      id: genId('TC'),
      commissionNo: 'TC' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      implementationId: t.implementationId,
      quotationId: t.quotationId,
      applicant: t.applicant,
      projectName: t.projectName, companyName: t.companyName,
      vesselName: t.vesselName,
      productName: t.productName || '',
      deviceModels: t.deviceModels || '',
      vesselSale: -(Math.abs(t.vesselSale) || 0),
      factoryTotal: 0, implementEst: 0,
      grossProfit: -Math.abs(t.grossProfit || 0),
      commissionRate: t.commissionRate,
      commissionAmount: -Math.abs(t.commissionAmount || 0),
      occurTime: now,
      status: '待核算', createTime: now, settleTime: '',
      reversalOfId: t.id,
      reversalReason: reversalReason.trim(),
      isReversal: true,
    };
    const updated = records.map(r => r.id === t.id ? { ...r, status: '已冲销', reversalTime: now } : r);
    setRecords([...updated, reversal]);
    setData('commissionRecords', [...updated, reversal]);
    setReversalOpen(false);
    message.success(`冲红成功：负额提成 ¥${fmtMoney(Math.abs(reversal.commissionAmount))} 已计入当前月份抵扣`);
  };

  // 结算：冲红记录为财务确认生效（不重算金额）；正常记录按出库实际成本重算
  const handleSettle = (r) => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    if (r.reversalOfId) {
      const updated = records.map(c => c.id === r.id ? { ...c, status: '已核算', settleTime: now } : c);
      setRecords(updated);
      setData('commissionRecords', updated);
      message.success(`冲红已确认：当前月份提成抵扣 ¥${fmtMoney(Math.abs(r.commissionAmount))}`);
      return;
    }
    const matches = outbounds.filter(o => o.vesselName && o.vesselName === r.vesselName);
    let gross = r.grossProfit || 0;
    let tip = '';
    if (matches.length) {
      const eqCost = matches.reduce((s, o) => s + (o.equipmentCost || 0), 0);
      const implCost = matches.reduce((s, o) => s + (o.installCost || 0) + (o.materialCost || 0) + (o.travelCost || 0), 0);
      gross = (r.vesselSale || 0) - eqCost - implCost;
      tip = `（实际成本：设备 ¥${fmtMoney(eqCost)} + 实施 ¥${fmtMoney(implCost)}）`;
    } else {
      tip = '（未匹配到出库记录，按预估成本结算）';
    }
    const commissionAmount = Math.round(gross * COMMISSION_RATE * 100) / 100;
    const updated = records.map(c => c.id === r.id ? {
      ...c,
      grossProfit: Math.round(gross * 100) / 100,
      commissionAmount,
      status: '已核算', settleTime: now,
    } : c);
    setRecords(updated);
    setData('commissionRecords', updated);
    message.success(`已核算：提成 ¥${fmtMoney(commissionAmount)} ${tip}`);
  };

  // 提成记录筛选
  const filtered = records.filter(r => {
    if (applicantFilter && r.applicant !== applicantFilter) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (monthFilter && !(r.occurTime || '').startsWith(monthFilter)) return false;
    return true;
  });

  // 月度核算：仅统计财务已确认核算的记录（待核算的不计入；已核算的冲红负数计入退货月抵扣）
  const monthMap = {};
  records.filter(r => r.status === '已核算' && r.occurTime).forEach(r => {
    const m = String(r.occurTime).slice(0, 7);
    const key = `${m}|${r.applicant || '-'}`;
    if (!monthMap[key]) monthMap[key] = { key, month: m, applicant: r.applicant || '-', vesselCount: 0, settleCount: 0, reversalCount: 0, gross: 0, commission: 0, reversal: 0 };
    if (r.reversalOfId) {
      monthMap[key].reversalCount += 1;
      monthMap[key].reversal += Math.abs(r.commissionAmount || 0);
    } else {
      monthMap[key].vesselCount += 1;
      if (r.status === '已核算') monthMap[key].settleCount += 1;
      monthMap[key].gross += r.grossProfit || 0;
    }
    monthMap[key].commission += r.commissionAmount || 0; // 提成净额（含负数冲红）
  });
  let monthRows = Object.values(monthMap);
  if (monthFilter) monthRows = monthRows.filter(x => x.month === monthFilter);
  if (applicantFilter) monthRows = monthRows.filter(x => x.applicant === applicantFilter);
  monthRows.sort((a, b) => b.month.localeCompare(a.month) || a.applicant.localeCompare(b.applicant));
  // 累计余额：按发起人按月滚动（上月余额 + 当月净额），负数表示待扣回顺延抵扣
  const balanceMap = {};
  Object.values(monthMap).sort((a, b) => a.month.localeCompare(b.month) || a.applicant.localeCompare(b.applicant)).forEach(x => {
    balanceMap[x.applicant] = (balanceMap[x.applicant] || 0) + x.commission;
    x.balance = Math.round(balanceMap[x.applicant] * 100) / 100;
  });
  const monthTotal = monthRows.reduce((s, x) => ({ vesselCount: s.vesselCount + x.vesselCount, settleCount: s.settleCount + x.settleCount, reversalCount: s.reversalCount + x.reversalCount, gross: s.gross + x.gross, commission: s.commission + x.commission }), { vesselCount: 0, settleCount: 0, reversalCount: 0, gross: 0, commission: 0 });

  const columns = [
    { title: '提成单号', dataIndex: 'commissionNo', width: 150 },
    { title: '实施单号', dataIndex: 'implementationId', width: 110 },
    { title: '船舶名称', dataIndex: 'vesselName', width: 110 },
    { title: '产品名称', dataIndex: 'productName', width: 200, ellipsis: true, render: (_, r) => resolveProduct(r) },
    { title: '项目名称', dataIndex: 'projectName', width: 170, ellipsis: true },
    { title: '客户公司', dataIndex: 'companyName', width: 170, ellipsis: true },
    { title: '销售人员', dataIndex: 'applicant', width: 90 },
    { title: '销售金额', dataIndex: 'vesselSale', width: 100, align: 'right', render: v => `¥${fmtMoney(v)}` },
    { title: '毛利', dataIndex: 'grossProfit', width: 100, align: 'right', render: v => <span style={{ color: v >= 0 ? '#52c41a' : '#ff4d4f' }}>¥{fmtMoney(v)}</span> },
    { title: '提成比例', dataIndex: 'commissionRate', width: 90, align: 'center', render: v => `${Math.round((v || 0.25) * 100)}%` },
    { title: '提成金额', dataIndex: 'commissionAmount', width: 130, align: 'right', render: v => v < 0 ? <b style={{ color: '#ff4d4f' }}>−¥{fmtMoney(Math.abs(v))}（冲红）</b> : <b style={{ color: '#fa8c16' }}>¥{fmtMoney(v)}</b> },
    { title: '发生时间', dataIndex: 'occurTime', width: 160, render: (v, r) => r.reversalOfId ? <span>{v} <Tag color="red">冲红</Tag></span> : (v || <Tag color="orange">待邮寄完成</Tag>) },
    { title: '状态', dataIndex: 'status', width: 90, render: v => v === '待核算' ? <Tag color="processing">待核算</Tag> : v === '已核算' ? <Tag color="success">已核算</Tag> : v === '已冲销' ? <Tag color="error">已冲销</Tag> : <Tag color="error">已取消</Tag> },
    {
      title: '操作', width: 90, fixed: 'right',
      render: (_, r) => {
        if (r.status === '已冲销' || r.status === '已取消') return <span style={{ color: '#999' }}>-</span>;
        if (r.status === '待核算') return <Button type="link" size="small" onClick={() => handleSettle(r)}>{r.reversalOfId ? '确认冲红' : '核算'}</Button>;
        if (r.status === '已核算' && !r.reversalOfId) return <Button type="link" size="small" danger onClick={() => openReversal(r)}>冲红</Button>;
        return <span style={{ color: '#999' }}>-</span>;
      },
    },
  ];

  // 月度核算明细弹窗
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailRow, setDetailRow] = useState(null);
  const openDetail = (x) => { setDetailRow(x); setDetailOpen(true); };

  const monthColumns = [
    { title: '归属月份', dataIndex: 'month', width: 100 },
    { title: '销售人员', dataIndex: 'applicant', width: 100 },
    { title: '船舶数', dataIndex: 'vesselCount', width: 70, align: 'center' },
    { title: '冲红笔数', dataIndex: 'reversalCount', width: 80, align: 'center' },
    { title: '毛利合计', dataIndex: 'gross', width: 110, align: 'right', render: v => `¥${fmtMoney(v)}` },
    { title: '冲红金额', dataIndex: 'reversal', width: 110, align: 'right', render: v => v ? <span style={{ color: '#ff4d4f' }}>−¥{fmtMoney(v)}</span> : '-' },
    { title: '提成净额', dataIndex: 'commission', width: 110, align: 'right', render: v => <b style={{ color: v >= 0 ? '#fa8c16' : '#ff4d4f' }}>¥{fmtMoney(v)}</b> },
    { title: '累计余额', dataIndex: 'balance', width: 110, align: 'right', render: v => <b style={{ color: v >= 0 ? '#333' : '#ff4d4f' }}>¥{fmtMoney(v)}</b> },
    { title: '操作', width: 90, render: (_, x) => <Button type="link" size="small" onClick={() => openDetail(x)}>查看明细</Button> },
  ];

  // 月度核算明细：该月该销售人员的已核算记录（待核算不计入，含已确认的负数冲红）
  const detailRows = detailRow ? records.filter(r => r.status === '已核算' && String(r.occurTime || '').startsWith(detailRow.month) && r.applicant === detailRow.applicant) : [];
  const detailTotal = detailRows.reduce((s, r) => ({ gross: s.gross + (r.grossProfit || 0), commission: s.commission + (r.commissionAmount || 0) }), { gross: 0, commission: 0 });

  const detailColumns = [
    { title: '提成单号', dataIndex: 'commissionNo', width: 140 },
    { title: '船舶名称', dataIndex: 'vesselName', width: 100 },
    { title: '产品名称', width: 180, ellipsis: true, render: (_, r) => resolveProduct(r) },
    { title: '销售金额', dataIndex: 'vesselSale', width: 100, align: 'right', render: v => `¥${fmtMoney(v)}` },
    { title: '毛利', dataIndex: 'grossProfit', width: 100, align: 'right', render: v => <span style={{ color: v >= 0 ? '#52c41a' : '#ff4d4f' }}>¥{fmtMoney(v)}</span> },
    { title: '提成金额', dataIndex: 'commissionAmount', width: 120, align: 'right', render: v => v < 0 ? <b style={{ color: '#ff4d4f' }}>−¥{fmtMoney(Math.abs(v))}</b> : <b style={{ color: '#fa8c16' }}>¥{fmtMoney(v)}</b> },
    { title: '发生时间', dataIndex: 'occurTime', width: 150, render: (v, r) => r.reversalOfId ? <span>{v} <Tag color="red">冲红</Tag></span> : v },
    { title: '状态', dataIndex: 'status', width: 80, render: v => v === '待核算' ? <Tag color="processing">待核算</Tag> : <Tag color="success">已核算</Tag> },
  ];

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'records', label: `提成记录（${records.length}）` },
        { key: 'monthly', label: `月度核算（${monthRows.length}）` },
      ]} />

      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
        <span>销售人员</span>
        <Select placeholder="全部" value={applicantFilter} onChange={setApplicantFilter} style={{ width: 130 }} allowClear>
          {applicants.map(a => <Select.Option key={a} value={a}>{a}</Select.Option>)}
        </Select>
        {activeTab === 'records' && (
          <>
            <span>状态</span>
            <Select placeholder="全部" value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }} allowClear
              options={[{ value: '待核算', label: '待核算' }, { value: '已核算', label: '已核算' }, { value: '已冲销', label: '已冲销' }, { value: '已取消', label: '已取消' }]} />
          </>
        )}
        <span>归属月份</span>
        <Input placeholder="如 2026-08" value={monthFilter} onChange={e => setMonthFilter(e.target.value)} style={{ width: 130 }} allowClear />
        <Button icon={<ReloadOutlined />} onClick={() => { setApplicantFilter(''); setStatusFilter(''); setMonthFilter(''); }}>重置</Button>
      </div>

      {activeTab === 'records' ? (
        <Table rowKey="id" columns={columns} dataSource={filtered} pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }} scroll={{ x: 1650 }} size="middle" />
      ) : (
        <Table
          rowKey="key"
          columns={monthColumns}
          dataSource={monthRows}
          pagination={{ pageSize: 10, showTotal: t => `共 ${t} 行` }}
          size="middle"
          summary={() => (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={2}><b>合计</b></Table.Summary.Cell>
              <Table.Summary.Cell index={2} align="center"><b>{monthTotal.vesselCount}</b></Table.Summary.Cell>
              <Table.Summary.Cell index={3} align="center"><b>{monthTotal.reversalCount}</b></Table.Summary.Cell>
              <Table.Summary.Cell index={4} align="right"><b>¥{fmtMoney(monthTotal.gross)}</b></Table.Summary.Cell>
              <Table.Summary.Cell index={5} align="right"><b>−¥{fmtMoney(monthTotal.reversal)}</b></Table.Summary.Cell>
              <Table.Summary.Cell index={6} align="right"><b style={{ color: '#fa8c16' }}>¥{fmtMoney(monthTotal.commission)}</b></Table.Summary.Cell>
              <Table.Summary.Cell index={7} align="right"><span>-</span></Table.Summary.Cell>
            </Table.Summary.Row>
          )}
        />
      )}

      {/* 月度核算明细弹窗 */}
      <Modal
        title={detailRow ? `核算明细：${detailRow.month} - ${detailRow.applicant}` : '核算明细'}
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        footer={<Button type="primary" onClick={() => setDetailOpen(false)}>关闭</Button>}
        width={1100}
      >
        <Table
          rowKey="id"
          columns={detailColumns}
          dataSource={detailRows}
          pagination={false}
          size="small"
          scroll={{ x: 980 }}
          summary={() => (
            <Table.Summary.Row>
              <Table.Summary.Cell index={0} colSpan={3}><b>合计（{detailRows.length} 条）</b></Table.Summary.Cell>
              <Table.Summary.Cell index={3} align="right">-</Table.Summary.Cell>
              <Table.Summary.Cell index={4} align="right"><b>¥{fmtMoney(detailTotal.gross)}</b></Table.Summary.Cell>
              <Table.Summary.Cell index={5} align="right"><b style={{ color: '#fa8c16' }}>¥{fmtMoney(detailTotal.commission)}</b></Table.Summary.Cell>
              <Table.Summary.Cell index={6} align="right">-</Table.Summary.Cell>
              <Table.Summary.Cell index={7} align="right">-</Table.Summary.Cell>
            </Table.Summary.Row>
          )}
        />
      </Modal>

      {/* 冲红弹窗 */}
      <Modal
        title="冲红提成"
        open={reversalOpen}
        onOk={confirmReversal}
        onCancel={() => setReversalOpen(false)}
        okText="确认冲红"
        cancelText="取消"
        width={480}
      >
        {reversalTarget && (
          <>
            <div style={{ marginBottom: 12, color: '#666', fontSize: 13 }}>
              <div>提成单号：{reversalTarget.commissionNo}</div>
              <div>船舶：{reversalTarget.vesselName} | 销售人员：{reversalTarget.applicant}</div>
              <div>原提成金额：<b style={{ color: '#fa8c16' }}>¥{fmtMoney(reversalTarget.commissionAmount)}</b></div>
            </div>
            <div>
              <span style={{ marginRight: 8 }}><span style={{ color: 'red' }}>*</span> 冲红原因</span>
              <Input.TextArea rows={3} placeholder="必填，如：客户退货" value={reversalReason} onChange={e => setReversalReason(e.target.value)} style={{ marginTop: 8 }} />
            </div>
          </>
        )}
      </Modal>
    </Card>
  );
}
