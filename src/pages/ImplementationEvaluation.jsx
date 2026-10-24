import { useState } from 'react';
import { Card, Table, Tag, Button, Space, Input, InputNumber, Upload, Descriptions, message, Tabs, DatePicker } from 'antd';
import { ArrowLeftOutlined, UploadOutlined, CheckCircleOutlined, FileTextOutlined } from '@ant-design/icons';
import { getData, setData } from '../data/mockData';
import dayjs from 'dayjs';

const STATUS_COLORS = { '待评估': 'processing', '已评估': 'success' };
const { RangePicker } = DatePicker;

// 报价方案：四项勾选展示
const StageText = ({ r }) => {
  const items = [
    { label: '1.设备报价', done: r.stageProduct },
    { label: '2.施工报价', done: r.stageConstruction },
    { label: '3.安装方案和验收标准', done: r.stageAcceptance },
    { label: '4.图纸送审', done: r.stageDrawing },
  ];
  return (
    <span style={{ fontSize: 12, whiteSpace: 'nowrap' }}>
      {items.map((it, i) => (
        <span key={it.label} style={{ marginRight: i < items.length - 1 ? 10 : 0 }}>
          {it.label}
          {it.done ? <span style={{ color: '#52c41a', fontWeight: 600 }}> ✓</span> : null}
        </span>
      ))}
    </span>
  );
};

// 毛利率徽章（正绿负红）
const grossBadge = (rate) => (
  <span style={{ marginLeft: 6, fontSize: 12, fontWeight: 600, color: '#fff', background: rate >= 0 ? '#52c41a' : '#ff4d4f', borderRadius: 4, padding: '0 6px' }}>
    {rate}%
  </span>
);

export default function ImplementationEvaluation() {
  const [list, setList] = useState(getData('implementationEvaluations') || []);
  const [tab, setTab] = useState('todo'); // todo=待处理 / done=已处理
  const [filters, setFilters] = useState({ updater: '', customerName: '', dateRange: null });
  const [query, setQuery] = useState(null); // 查询按钮触发后的条件快照
  const [view, setView] = useState(null);      // 当前打开的评估单
  const [vesselId, setVesselId] = useState(''); // 当前选中船舶
  const [readOnly, setReadOnly] = useState(false); // 已评估 → 只读

  const saveEvals = (d) => { setList(d); setData('implementationEvaluations', d); };

  const filtered = list.filter(r => {
    const inTab = tab === 'todo' ? r.status !== '已评估' : r.status === '已评估';
    if (!inTab) return false;
    const f = query || filters;
    if (f.updater && !(r.updater || '').includes(f.updater)) return false;
    if (f.customerName && !(r.customerName || '').includes(f.customerName)) return false;
    if (f.dateRange && f.dateRange.length === 2) {
      const t = dayjs(r.createTime || '');
      if (!t.isValid()) return false;
      if (t.isBefore(dayjs(f.dateRange[0]).startOf('day')) || t.isAfter(dayjs(f.dateRange[1]).endOf('day'))) return false;
    }
    return true;
  });

  // ===== 打开详情 =====
  const openDetail = (r) => {
    setView(JSON.parse(JSON.stringify(r)));
    setVesselId((r.vessels || [])[0]?.id || '');
    setReadOnly(r.status === '已评估');
  };

  const curVessel = (view?.vessels || []).find(v => v.id === vesselId) || {};

  // ===== 更新当前船舶字段 =====
  const updateVessel = (field, value) => {
    if (readOnly) return;
    setView(prev => ({
      ...prev,
      vessels: (prev.vessels || []).map(v => v.id === vesselId ? { ...v, [field]: value } : v),
    }));
  };

  // ===== 保存草稿（仅存评估单） =====
  const handleSave = () => {
    const evals = getData('implementationEvaluations') || [];
    saveEvals(evals.map(e => e.id === view.id ? { ...view } : e));
    message.success('评估单已保存，可继续评估');
  };

  // ===== 完成评估：校验必填 → 回写报价单成本 + 状态 =====
  const handleComplete = () => {
    const invalid = (view.vessels || []).filter(v =>
      v.installCostEstimate == null || v.installCostEstimate === '' ||
      v.materialCostEstimate == null || v.materialCostEstimate === '' ||
      v.drawingFee == null || v.drawingFee === ''
    );
    if (invalid.length > 0) {
      message.warning(`船舶「${invalid.map(v => v.vesselName).join('、')}」成本未填写完整（无费用请填 0）`);
      return;
    }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const completed = { ...view, status: '已评估', evaluator: '冯工', evaluateTime: now };
    // 保存评估单
    const evals = getData('implementationEvaluations') || [];
    saveEvals(evals.map(e => e.id === completed.id ? completed : e));
    // 回写报价单成本字段 + 状态 → 会签完成，待提交
    const quotes = getData('salesQuotations') || [];
    setData('salesQuotations', quotes.map(q => q.id === completed.quotationId ? {
      ...q,
      status: '会签完成，待提交',
      updateTime: now,
      vessels: (q.vessels || []).map(v => {
        const ev = (completed.vessels || []).find(x => x.id === v.id);
        return ev ? { ...v, installCostEstimate: ev.installCostEstimate, materialCostEstimate: ev.materialCostEstimate, drawingFee: ev.drawingFee } : v;
      }),
    } : q));
    setView(completed);
    setReadOnly(true);
    message.success('评估已完成，成本已回写报价单，报价单状态更新为「会签完成，待提交」');
  };

  // ===== 上传（demo 模拟：记录文件名） =====
  const UploadBtn = ({ field, label }) => (
    <Space size={6}>
      <Upload beforeUpload={(file) => { updateVessel(field, file.name); return false; }} showUploadList={false} disabled={readOnly}>
        <Button size="small" icon={<UploadOutlined />} disabled={readOnly}>{curVessel[field] ? '重新上传' : '上传文件'}</Button>
      </Upload>
      {curVessel[field] && (
        <span style={{ fontSize: 12, color: '#1677ff' }}>
          <FileTextOutlined /> {curVessel[field]}
        </span>
      )}
    </Space>
  );

  // ===== 毛利计算 =====
  const grossOf = (quote, cost) => {
    const q = parseFloat(quote) || 0;
    const c = parseFloat(cost) || 0;
    return { gross: q - c, rate: q > 0 ? Math.round(((q - c) / q) * 10000) / 100 : 0 };
  };
  const install = grossOf(curVessel.installFee, curVessel.installCostEstimate);
  const material = grossOf(curVessel.materialFee, curVessel.materialCostEstimate);
  const drawing = grossOf(curVessel.drawingFeeQuote, curVessel.drawingFee);

  // ===== 产品配置文本（名称（型号）x数量；分隔） =====
  const configText = (curVessel.accessories || [])
    .map(a => `${a.name || ''}${a.config ? `（${a.config}）` : ''}x${a.qty || 0}`)
    .join('；');

  // ===== 列表列 =====
  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '客户单位', dataIndex: 'customerName', width: 170, ellipsis: true },
    { title: '业务类型', width: 100, render: (_, r) => r.bizType || '项目销售' },
    { title: '会签类型', width: 130, render: (_, r) => <Tag color="blue" style={{ marginRight: 0 }}>{r.countersignType || '施工部门会签'}</Tag> },
    { title: '施工方式', dataIndex: 'constructionMethod', width: 100, render: v => v || '-' },
    { title: '报价方案', width: 350, render: (_, r) => <StageText r={r} /> },
    {
      title: '状态', width: 90,
      render: (_, r) => {
        const done = r.status === '已评估';
        return <span style={{ color: done ? '#52c41a' : '#1677ff', fontWeight: 600 }}>{done ? '已处理' : '待处理'}</span>;
      },
    },
    { title: '业务人员', dataIndex: 'updater', width: 100, render: v => v || '-' },
    { title: '发起时间', dataIndex: 'createTime', width: 160, render: v => v || '-' },
    {
      title: '操作', width: 80, fixed: 'right',
      render: (_, r) => (
        <Button type="link" size="small" onClick={() => openDetail(r)}>
          {r.status === '待评估' ? '评估' : '查看'}
        </Button>
      ),
    },
  ];

  // ===== 船舶合计（报价） =====
  const totalInstall = (view?.vessels || []).reduce((s, v) => s + (parseFloat(v.installFee) || 0), 0);
  const totalMaterial = (view?.vessels || []).reduce((s, v) => s + (parseFloat(v.materialFee) || 0), 0);

  // ===== 列表视图 =====
  if (!view) {
    return (
      <Card>
        <Tabs
          activeKey={tab}
          onChange={setTab}
          items={[
            { key: 'todo', label: '待处理' },
            { key: 'done', label: '已处理' },
          ]}
        />
        <div style={{ display: 'flex', gap: 10, marginBottom: 16, alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 13, color: '#595959' }}>业务人员</span>
          <Input placeholder="请输入业务人员" allowClear style={{ width: 160 }} value={filters.updater} onChange={e => setFilters({ ...filters, updater: e.target.value })} />
          <span style={{ fontSize: 13, color: '#595959' }}>客户单位</span>
          <Input placeholder="请输入客户单位" allowClear style={{ width: 200 }} value={filters.customerName} onChange={e => setFilters({ ...filters, customerName: e.target.value })} />
          <span style={{ fontSize: 13, color: '#595959' }}>发起时间</span>
          <RangePicker value={filters.dateRange} onChange={v => setFilters({ ...filters, dateRange: v })} />
          <Button type="primary" onClick={() => setQuery({ ...filters })}>查询</Button>
          <Button onClick={() => { setFilters({ updater: '', customerName: '', dateRange: null }); setQuery(null); }}>重置</Button>
        </div>
        <Table
          rowKey="id"
          size="middle"
          dataSource={filtered}
          columns={columns}
          scroll={{ x: 1350 }}
          pagination={{ pageSize: 10, showTotal: (t) => `共 ${t} 条` }}
        />
      </Card>
    );
  }

  // ===== 详情视图 =====
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* 顶部返回 + 状态 */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Button icon={<ArrowLeftOutlined />} onClick={() => setView(null)}>返回列表</Button>
          <span style={{ fontSize: 16, fontWeight: 700 }}>实施前期评估详情</span>
          <Tag color={STATUS_COLORS[view.status] || 'default'}>{view.status}</Tag>
          <span style={{ fontSize: 12, color: '#999' }}>{view.evaluationNo}</span>
        </Space>
        {view.status === '待评估' && (
          <Space>
            <Button onClick={handleSave}>保存</Button>
            <Button type="primary" icon={<CheckCircleOutlined />} onClick={handleComplete}>完成评估</Button>
          </Space>
        )}
      </div>

      {/* 顶部信息栏 */}
      <Card size="small" styles={{ body: { padding: '10px 16px' } }}>
        <Descriptions column={5} size="small"
          items={[
            { key: 'cs', label: '会签类型', children: <Tag color="blue" style={{ marginRight: 0 }}>施工部门会签</Tag> },
            { key: 'cm', label: '施工方式', children: view.constructionMethod || '-' },
            { key: 'cu', label: '客户单位', children: view.customerName || '-' },
            { key: 'sp', label: '业务人员', children: view.updater || '-' },
            { key: 'ct', label: '发起时间', children: view.createTime || '-' },
          ]}
        />
      </Card>

      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
        {/* 左侧：船舶列表 + 合计 */}
        <div style={{ width: 190, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#1677ff' }}>船舶列表</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {(view.vessels || []).map(v => (
              <div
                key={v.id}
                onClick={() => setVesselId(v.id)}
                style={{
                  padding: '9px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 13,
                  background: v.id === vesselId ? '#e6f4ff' : '#fafafa',
                  border: v.id === vesselId ? '1px solid #91caff' : '1px solid #f0f0f0',
                  color: v.id === vesselId ? '#0958d9' : '#333',
                  fontWeight: v.id === vesselId ? 600 : 400,
                }}
              >
                {v.vesselName || '未命名船舶'}
                {v.id === vesselId && <span style={{ float: 'right' }}>›</span>}
              </div>
            ))}
          </div>
          <div style={{ background: '#e6f4ff', border: '1px solid #91caff', borderRadius: 8, padding: '10px 12px', fontSize: 12 }}>
            <div style={{ fontWeight: 600, marginBottom: 6, color: '#0958d9' }}>费用合计（报价）</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
              <span>安装费合计</span>
              <span style={{ fontWeight: 700, color: '#fa8c16', fontVariantNumeric: 'tabular-nums' }}>¥{totalInstall.toFixed(2)}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
              <span>施工评估耗材费合计</span>
              <span style={{ fontWeight: 700, color: '#13c2c2', fontVariantNumeric: 'tabular-nums' }}>¥{totalMaterial.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* 右侧：船舶详情分区 */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {/* 基本属性 / 施工条件 / 产品信息（合并为一个框） */}
          <Card size="small">
            <Descriptions bordered column={3} size="small"
              items={[
                { key: 'name', label: '船名', children: curVessel.vesselName || '-' },
                { key: 'type', label: '类型', children: curVessel.vesselType || '-' },
                { key: 'route', label: '航区', children: curVessel.route || '-' },
                { key: 'gt', label: '总吨', children: curVessel.grossTonnage || '-' },
                { key: 'len', label: '船长(m)', children: curVessel.length || '-' },
                { key: 'wid', label: '船宽(m)', children: curVessel.width || '-' },
                { key: 'dep', label: '型深(m)', children: curVessel.depth || '-' },
                { key: 'ps', label: '客位', children: curVessel.passengerSeats || '-' },
                { key: 'loc', label: '安装地点', children: curVessel.installLocation || '-' },
                { key: 'env', label: '安装环境', children: curVessel.installEnv || '-' },
                { key: 'yard', label: '船厂', children: curVessel.shipyard || '-' },
                { key: 'req', label: '船东指定要求', children: curVessel.ownerRequirement || '-' },
                { key: 'ccs', label: 'CCS 标准', children: curVessel.ccsStandard || '-' },
                {
                  key: 'drawing', label: '技术图纸文件', span: 2,
                  children: <UploadBtn field="techDrawingFile" />,
                },
              ]}
            />
            <div style={{ marginTop: 8, fontSize: 13 }}>
              <div>
                <span style={{ color: '#595959' }}>产品名称：</span>
                <span style={{ fontWeight: 600 }}>{curVessel.productName || '-'}</span>
              </div>
              <div style={{ display: 'flex', lineHeight: '22px' }}>
                <span style={{ color: '#595959', flexShrink: 0 }}>产品配置：</span>
                <span style={{ color: '#333' }}>{configText || '暂无配件数据'}</span>
              </div>
            </div>
          </Card>

          {/* 安装及验收 */}
          <Card size="small" title="安装及验收">
            <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <span style={{ fontSize: 12, color: '#595959' }}>安装方案</span>
                <UploadBtn field="installPlanFile" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                <span style={{ fontSize: 12, color: '#595959' }}>验收标准</span>
                <UploadBtn field="acceptFile" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                <span style={{ fontSize: 12, color: '#595959', flexShrink: 0 }}>说明</span>
                <Input size="small" placeholder="请输入说明" disabled={readOnly}
                  value={curVessel.installPlanDesc || ''}
                  onChange={e => updateVessel('installPlanDesc', e.target.value)} />
              </div>
            </div>
          </Card>

          {/* 施工费用（施工人员按每条船评估；施工评估耗材费的报价与成本为项目毛利口径） */}
          <Card size="small" title={<span>施工费用<span style={{ marginLeft: 8, fontSize: 11, fontWeight: 400, color: '#999' }}>按每条船评估填写；耗材以施工评估金额为准，与销售报价页「标准耗材」（模板带出、不计毛利）分开核算</span></span>}>
            <div style={{ display: 'flex', gap: 12 }}>
              {[
                { title: '安装费', color: '#fa8c16', quote: curVessel.installFee, cost: curVessel.installCostEstimate, quoteField: 'installFee', costField: 'installCostEstimate' },
                { title: '施工评估耗材费', color: '#13c2c2', quote: curVessel.materialFee, cost: curVessel.materialCostEstimate, quoteField: 'materialFee', costField: 'materialCostEstimate' },
                { title: '图纸送审费', color: '#722ed1', quote: curVessel.drawingFeeQuote, cost: curVessel.drawingFee, quoteField: 'drawingFeeQuote', costField: 'drawingFee' },
              ].map((g) => {
                const gv = grossOf(g.quote, g.cost);
                return (
                  <div key={g.title} style={{ flex: 1, background: `${g.color}0d`, border: `1px solid ${g.color}26`, borderRadius: 8, padding: '8px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#333' }}>{g.title}</div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, color: '#595959' }}>报价</span>
                      <InputNumber size="small" min={0} precision={2} style={{ width: 150 }} disabled={readOnly}
                        placeholder="请输入" value={g.quote === '' || g.quote == null ? null : Number(g.quote)}
                        onChange={v => updateVessel(g.quoteField, v)} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, color: '#595959' }}>预估成本</span>
                      <InputNumber size="small" min={0} precision={2} style={{ width: 150 }} disabled={readOnly}
                        placeholder="请输入" value={g.cost ?? null}
                        onChange={v => updateVessel(g.costField, v)} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 12, color: '#595959' }}>毛利</span>
                      <span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: gv.gross >= 0 ? '#389e0d' : '#ff4d4f', fontVariantNumeric: 'tabular-nums' }}>
                          ¥{gv.gross.toFixed(2)}
                        </span>
                        {grossBadge(gv.rate)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
