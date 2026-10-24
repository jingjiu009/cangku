import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Table, Button, Modal, Space, Tag, Radio, Input, Checkbox,
  DatePicker, TimePicker, Select, Dropdown, message, Empty, ConfigProvider,
} from 'antd';
import { PlusOutlined, CloseOutlined, ContainerOutlined, DownOutlined, EditOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getData, setData, genId } from '../data/mockData';

const WEEKDAYS = [
  { label: '周一', value: 1 }, { label: '周二', value: 2 }, { label: '周三', value: 3 },
  { label: '周四', value: 4 }, { label: '周五', value: 5 }, { label: '周六', value: 6 }, { label: '周日', value: 7 },
];
const WEEKDAY_MAP = Object.fromEntries(WEEKDAYS.map(w => [w.value, w.label]));
const CAT_LABEL = { regular: '常态化运营', special: '节假日及特殊日期' };

const blankDaySchedules = () => WEEKDAYS.map(w => ({ weekday: w.value, status: '营运', ranges: [{ start: '', end: '' }] }));

const blankDraft = () => ({
  category: 'regular', name: '',
  dates: [], timeRanges: [{ start: '', end: '' }],
  daySchedules: blankDaySchedules(),
  vesselNames: [], remark: '', allDaySuspend: false, allDayOperate: false,
});

// 旧数据兼容：regularRanges/suspendDays、weekdays/timeRanges 等历史格式 → 按周日 daySchedules
function migrateDaySchedules(r) {
  if (r.daySchedules && r.daySchedules.length) {
    return WEEKDAYS.map(w => {
      const d = r.daySchedules.find(x => x.weekday === w.value) || {};
      const status = d.status || (d.suspend ? '停航' : '营运');
      const ranges = (d.ranges || []).length ? d.ranges.map(x => ({ start: x.start || '', end: x.end || '' })) : [{ start: '', end: '' }];
      return { weekday: w.value, status, ranges: status === '停航' ? [] : ranges };
    });
  }
  if (r.regularRanges && r.regularRanges.length) {
    const susp = r.suspendDays || [];
    return WEEKDAYS.map(w => {
      if (susp.includes(w.value)) return { weekday: w.value, status: '停航', ranges: [] };
      const ranges = r.regularRanges.filter(x => (x.weekdays || []).includes(w.value)).map(x => ({ start: x.start, end: x.end }));
      return { weekday: w.value, status: '营运', ranges: ranges.length ? ranges : [{ start: '', end: '' }] };
    });
  }
  const wk = (r.weekdays && r.weekdays.length) ? r.weekdays : [1, 2, 3, 4, 5, 6, 7];
  const ranges = (r.timeRanges || []).filter(x => x.start && x.end).map(x => ({ start: x.start, end: x.end }));
  return WEEKDAYS.map(w => ({
    weekday: w.value,
    status: wk.includes(w.value) ? '营运' : '停航',
    ranges: wk.includes(w.value) ? (ranges.length ? ranges : [{ start: '', end: '' }]) : [],
  }));
}

// ===== 营运设置表单内容（新增/编辑共用；被外层 Modal 或本船弹窗内联渲染） =====
function VesselOpsFormBody({ record = null, lockedVessel = '', submitRef, onSaved }) {
  const [draft, setDraft] = useState(blankDraft());

  // 船舶选择弹窗
  const [vModalOpen, setVModalOpen] = useState(false);
  const [vCompany, setVCompany] = useState('');
  const [vKeyword, setVKeyword] = useState('');
  const [vSelected, setVSelected] = useState([]);

  // 挂载 / 切换记录时初始化草稿（编辑回填并迁移旧格式）
  useEffect(() => {
    setVModalOpen(false);
    if (record) {
      const base = {
        ...blankDraft(), ...record,
        allDaySuspend: !!record.allDaySuspend, allDayOperate: !!record.allDayOperate,
        timeRanges: (record.timeRanges || []).length ? record.timeRanges.map(r => ({ ...r })) : [{ start: '', end: '' }],
      };
      if (record.category === 'regular') base.daySchedules = migrateDaySchedules(record);
      if (lockedVessel) base.vesselNames = [lockedVessel]; // 本船弹窗内修改：只针对当前船
      setDraft(base);
    } else {
      const base = blankDraft();
      if (lockedVessel) base.vesselNames = [lockedVessel]; // 本船弹窗内新建（无常态化设置时）
      setDraft(base);
    }
  }, [record, lockedVessel]);

  // 可选船舶来源：销售报价船舶清单（按名称去重，带客户单位）
  const vesselAll = useMemo(() => {
    const seen = new Set();
    const arr = [];
    (getData('salesQuotations') || []).forEach(q => {
      (q.vessels || []).forEach(v => {
        if (v.vesselName && !seen.has(v.vesselName)) { seen.add(v.vesselName); arr.push({ name: v.vesselName, company: q.customerName || '-' }); }
      });
    });
    return arr;
  }, []);
  const companyOptions = useMemo(() => [...new Set(vesselAll.map(v => v.company))], [vesselAll]);

  // ===== 草稿字段更新 =====
  const patch = (p) => setDraft(d => ({ ...d, ...p }));
  // 节假日及特殊日期：共享时段
  const updateRange = (i, key, val) => patch({ timeRanges: draft.timeRanges.map((r, idx) => idx === i ? { ...r, [key]: val } : r) });
  const addRange = () => patch({ timeRanges: [...draft.timeRanges, { start: '', end: '' }] });
  const removeRange = (i) => patch({ timeRanges: draft.timeRanges.filter((_, idx) => idx !== i) });
  // 常态化运营：按周日的时段
  const patchDay = (di, p) => patch({ daySchedules: draft.daySchedules.map((d, i) => i === di ? { ...d, ...p } : d) });
  const setDayStatus = (di, status) => patchDay(di, { status });
  const updateDayRange = (di, ri, key, val) => {
    const day = draft.daySchedules[di];
    patchDay(di, { ranges: day.ranges.map((r, i) => i === ri ? { ...r, [key]: val } : r) });
  };
  const addDayRange = (di) => {
    const day = draft.daySchedules[di];
    patchDay(di, { ranges: [...day.ranges, { start: '', end: '' }] });
  };
  const removeDayRange = (di, ri) => {
    const day = draft.daySchedules[di];
    patchDay(di, { ranges: day.ranges.filter((_, i) => i !== ri) });
  };
  // 快捷同步：把周一的状态与时段复制到指定周天
  const syncFromMonday = (weekdays) => {
    const mon = draft.daySchedules.find(d => d.weekday === 1);
    if (!mon) return;
    patch({ daySchedules: draft.daySchedules.map(d => weekdays.includes(d.weekday) ? { ...d, status: mon.status, ranges: mon.ranges.map(r => ({ ...r })) } : d) });
    message.success(`已把周一的设置同步到${weekdays.map(w => WEEKDAY_MAP[w]).join('、')}`);
  };

  const commit = (payload) => {
    const cur = getData('vesselOperatingShifts') || [];
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    if (record && lockedVessel) {
      // 从本船弹窗修改：只影响当前船；若原设置还关联其它船，拆出本船独立一条，其它船保持原设置
      const others = (record.vesselNames || []).filter(v => v !== lockedVessel);
      const edited = { ...payload, vesselNames: [lockedVessel], updateTime: now };
      if (others.length) {
        const next = [];
        cur.forEach(s => {
          if (s.id !== record.id) { next.push(s); return; }
          next.push({ ...s, vesselNames: others, updateTime: now });
          next.push({ ...edited, id: genId('VOS'), status: s.status, createTime: s.createTime });
        });
        setData('vesselOperatingShifts', next);
        message.success('已修改本船营运时间（其它关联船舶不受影响）');
      } else {
        setData('vesselOperatingShifts', cur.map(s => s.id === record.id ? { ...s, ...edited } : s));
        message.success('修改成功');
      }
      onSaved?.();
      return;
    }
    if (record) {
      setData('vesselOperatingShifts', cur.map(s => s.id === record.id ? { ...s, ...payload } : s));
      message.success('修改成功');
    } else {
      setData('vesselOperatingShifts', [...cur, { ...payload, id: genId('VOS'), status: '启用', createTime: now }]);
      message.success('添加成功，默认已启用');
    }
    onSaved?.();
  };

  const handleOk = () => {
    if (draft.category === 'regular') {
      if (!draft.name.trim()) { message.warning('请输入名称'); return; }
      const days = [];
      for (const day of draft.daySchedules) {
        const label = WEEKDAY_MAP[day.weekday];
        if (day.status === '停航') { days.push({ weekday: day.weekday, status: '停航', ranges: [] }); continue; }
        const partial = day.ranges.find(r => (r.start || r.end) && !(r.start && r.end));
        if (partial) { message.warning(`${label} 时段的开始/结束时间不完整`); return; }
        const ranges = day.ranges.filter(r => r.start && r.end);
        if (!ranges.length) { message.warning(`${label} 已选营运，请至少设置一个时段或改为停航`); return; }
        const bad = ranges.find(r => r.start >= r.end);
        if (bad) { message.warning(`${label} 时段「${bad.start}~${bad.end}」结束时间需晚于开始时间`); return; }
        days.push({ weekday: day.weekday, status: '营运', ranges });
      }
      if (!days.some(d => d.status === '营运')) { message.warning('请至少设置一天的营运时段'); return; }
      if (!draft.vesselNames.length) { message.warning('请选择关联船舶'); return; }
      const weekdays = days.filter(d => d.status === '营运').map(d => d.weekday);
      const suspendDays = days.filter(d => d.status === '停航').map(d => d.weekday);
      commit({
        category: 'regular', name: draft.name.trim(),
        daySchedules: days, weekdays, suspendDays,
        regularRanges: [], dates: [], timeRanges: [], allDaySuspend: false, allDayOperate: false,
        vesselNames: draft.vesselNames, remark: draft.remark.trim(),
        updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      });
      return;
    }
    // 节假日及特殊日期
    const isSuspend = draft.allDaySuspend;
    const isOperate = draft.allDayOperate;
    if (!draft.dates.length) { message.warning('请选择生效日期'); return; }
    const ranges = draft.timeRanges.filter(r => r.start && r.end);
    if (!isSuspend && !isOperate) {
      const partial = draft.timeRanges.find(r => (r.start || r.end) && !(r.start && r.end));
      if (partial) { message.warning('时段的开始/结束时间不完整'); return; }
      if (!ranges.length) { message.warning('请至少设置一个完整的营运时段'); return; }
      const bad = ranges.find(r => r.start >= r.end);
      if (bad) { message.warning(`时段「${bad.start}~${bad.end}」结束时间需晚于开始时间`); return; }
    }
    if (!draft.vesselNames.length) { message.warning('请选择关联船舶'); return; }
    const name = !draft.name.trim()
      ? `${draft.dates[0]}${draft.dates.length > 1 ? ` 等${draft.dates.length}天` : ''}`
      : draft.name.trim();
    commit({
      category: 'special', name, daySchedules: [], regularRanges: [], suspendDays: [], weekdays: [],
      dates: draft.dates, timeRanges: (isSuspend || isOperate) ? [] : ranges,
      allDaySuspend: isSuspend, allDayOperate: isOperate,
      vesselNames: draft.vesselNames, remark: draft.remark.trim(),
      updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    });
  };

  // 把提交方法暴露给外层弹窗的“保存”按钮
  useEffect(() => { if (submitRef) submitRef.current = handleOk; });

  // ===== 船舶选择弹窗 =====
  const openVesselModal = () => { setVSelected([...draft.vesselNames]); setVCompany(''); setVKeyword(''); setVModalOpen(true); };
  const filteredVessels = vesselAll.filter(v =>
    (!vCompany || v.company === vCompany) && (!vKeyword.trim() || v.name.includes(vKeyword.trim()))
  );
  const confirmVessels = () => { patch({ vesselNames: vSelected }); setVModalOpen(false); };

  return (
    <>
      <Space direction="vertical" size={16} style={{ width: '100%' }}>
        <div>
          <div style={{ marginBottom: 6, fontWeight: 500 }}>营运设置分类</div>
          <Radio.Group
            value={draft.category}
            onChange={e => patch({ category: e.target.value })}
            optionType="button" buttonStyle="solid"
            options={[{ label: '常态化运营', value: 'regular' }, { label: '节假日及特殊日期', value: 'special' }]}
          />
          <div style={{ marginTop: 6, color: '#999', fontSize: 12 }}>
            节假日及特殊日期：按具体日期单独设置营运时段、全天营运或全天停航，生效日内优先于常态化运营。
          </div>
        </div>

        {draft.category === 'regular' && (
          <div>
            <div style={{ marginBottom: 6, fontWeight: 500 }}><span style={{ color: '#ff4d4f' }}>* </span>名称</div>
            <Input placeholder="如：早班 / 白班" value={draft.name} onChange={e => patch({ name: e.target.value })} maxLength={20} />
          </div>
        )}

        {draft.category === 'special' && (
          <div>
            <div style={{ marginBottom: 6, fontWeight: 500 }}><span style={{ color: '#ff4d4f' }}>* </span>生效日期</div>
            <DatePicker
              multiple style={{ width: '100%' }} placeholder="选择一个或多个特殊日期"
              value={draft.dates.map(d => dayjs(d))}
              onChange={(vals) => patch({ dates: (vals || []).map(d => d.format('YYYY-MM-DD')) })}
            />
          </div>
        )}

        {/* 常态化运营：周一到周日共 7 行，每行设置当天状态与时段 */}
        {draft.category === 'regular' && (
          <div>
            <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontWeight: 500 }}>
                <span style={{ color: '#ff4d4f' }}>* </span>营运时段（按周设置，每天可多个时段）
              </div>
              <Space size={4}>
                <Button type="link" size="small" onClick={() => syncFromMonday([2, 3, 4, 5])}>周一到周五一致</Button>
                <Button type="link" size="small" onClick={() => syncFromMonday([2, 3, 4, 5, 6, 7])}>全周一致</Button>
              </Space>
            </div>
            <Space direction="vertical" size={6} style={{ width: '100%' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px', color: '#8c8c8c', fontSize: 12, fontWeight: 600 }}>
                <span style={{ width: 40, flexShrink: 0 }}>星期</span>
                <span style={{ width: 62, flexShrink: 0 }}>状态</span>
                <span>营运时段</span>
              </div>
              {draft.daySchedules.map((day, di) => {
                const susp = day.status === '停航';
                return (
                  <div key={day.weekday} style={{ display: 'flex', alignItems: 'center', gap: 12, border: '1px solid #f0f0f0', borderRadius: 8, padding: '6px 12px', background: susp ? '#fff7f7' : '#fafafa' }}>
                    <span style={{ width: 40, fontWeight: 600, flexShrink: 0 }}>{WEEKDAY_MAP[day.weekday]}</span>
                    <Dropdown
                      menu={{
                        items: [{ key: '营运', label: '营运' }, { key: '停航', label: '停航' }],
                        onClick: ({ key }) => setDayStatus(di, key),
                      }}
                    >
                      <span style={{ fontWeight: 600, color: susp ? '#ff4d4f' : '#52c41a', cursor: 'pointer', width: 62, display: 'inline-block', flexShrink: 0 }}>
                        {day.status} <DownOutlined style={{ fontSize: 10 }} />
                      </span>
                    </Dropdown>
                    {susp ? (
                      <span style={{ color: '#bbb', fontSize: 12 }}>当天停航，不营运</span>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
                        {day.ranges.map((r, ri) => (
                          <div key={ri} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <TimePicker format="HH:mm" minuteStep={5} value={r.start ? dayjs(r.start, 'HH:mm') : null}
                              onChange={(_, s) => updateDayRange(di, ri, 'start', s)} style={{ width: 92 }} placeholder="开始" allowClear={false} />
                            <span style={{ color: '#999' }}>~</span>
                            <TimePicker format="HH:mm" minuteStep={5} value={r.end ? dayjs(r.end, 'HH:mm') : null}
                              onChange={(_, s) => updateDayRange(di, ri, 'end', s)} style={{ width: 92 }} placeholder="结束" allowClear={false} />
                            {day.ranges.length > 1 && (
                              <Button type="text" size="small" danger icon={<CloseOutlined style={{ fontSize: 12 }} />} onClick={() => removeDayRange(di, ri)} />
                            )}
                          </div>
                        ))}
                        <Button type="link" size="small" icon={<PlusOutlined />} onClick={() => addDayRange(di)} style={{ paddingLeft: 0, fontSize: 12 }}>添加时段</Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </Space>
          </div>
        )}

        {/* 节假日及特殊日期：营运时段（全天营运/全天停航互斥，勾选后下方时段输入禁用） */}
        {draft.category === 'special' && (
          <div>
            <div style={{ marginBottom: 8, fontWeight: 500 }}><span style={{ color: '#ff4d4f' }}>* </span>营运时段</div>
            <div style={{ marginBottom: 8, display: 'flex', gap: 16 }}>
              <Checkbox
                checked={draft.allDayOperate}
                onChange={e => patch({ allDayOperate: e.target.checked, allDaySuspend: e.target.checked ? false : draft.allDaySuspend })}
              >全天营运</Checkbox>
              <Checkbox
                checked={draft.allDaySuspend}
                onChange={e => patch({ allDaySuspend: e.target.checked, allDayOperate: e.target.checked ? false : draft.allDayOperate })}
              >全天停航</Checkbox>
            </div>
            <Space direction="vertical" size={8} style={{ width: '100%' }}>
              {draft.timeRanges.map((r, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <TimePicker format="HH:mm" minuteStep={5} disabled={draft.allDaySuspend || draft.allDayOperate} value={r.start ? dayjs(r.start, 'HH:mm') : null}
                    onChange={(_, s) => updateRange(i, 'start', s)} style={{ width: 120 }} placeholder="开始" />
                  <span style={{ color: '#999' }}>至</span>
                  <TimePicker format="HH:mm" minuteStep={5} disabled={draft.allDaySuspend || draft.allDayOperate} value={r.end ? dayjs(r.end, 'HH:mm') : null}
                    onChange={(_, s) => updateRange(i, 'end', s)} style={{ width: 120 }} placeholder="结束" />
                  {draft.timeRanges.length > 1 && (
                    <Button type="text" size="small" danger disabled={draft.allDaySuspend || draft.allDayOperate} icon={<CloseOutlined />} onClick={() => removeRange(i)} />
                  )}
                </div>
              ))}
            </Space>
            <Button type="link" size="small" icon={<PlusOutlined />} disabled={draft.allDaySuspend || draft.allDayOperate} onClick={addRange} style={{ paddingLeft: 0, marginTop: 8 }}>添加时段</Button>
          </div>
        )}

        {/* 关联船舶 */}
        <div>
          <div style={{ marginBottom: 6, fontWeight: 500 }}><span style={{ color: '#ff4d4f' }}>* </span>关联船舶</div>
          {lockedVessel ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Tag color="cyan" style={{ margin: 0 }}>{lockedVessel}</Tag>
              <span style={{ color: '#999', fontSize: 12 }}>仅修改本船，不影响其它关联船舶</span>
            </div>
          ) : (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', minHeight: 32 }}>
                <Button icon={<ContainerOutlined />} onClick={openVesselModal}>选择船舶</Button>
                {draft.vesselNames.length > 0 && (
                  <Button type="link" size="small" danger onClick={() => patch({ vesselNames: [] })}>清空</Button>
                )}
                <span style={{ color: '#999', fontSize: 12 }}>已选 {draft.vesselNames.length} 艘</span>
              </div>
              {draft.vesselNames.length > 0 && (
                <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {draft.vesselNames.map(n => (
                    <Tag key={n} color="cyan" closable onClose={() => patch({ vesselNames: draft.vesselNames.filter(x => x !== n) })} style={{ margin: 0 }}>{n}</Tag>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div>
          <div style={{ marginBottom: 6, fontWeight: 500 }}>备注</div>
          <Input placeholder="如：国庆假期" value={draft.remark} onChange={e => patch({ remark: e.target.value })} maxLength={30} />
        </div>
      </Space>

      {/* 船舶选择弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>选择关联船舶</span>}
        open={vModalOpen} onOk={confirmVessels} onCancel={() => setVModalOpen(false)}
        width={680} okText="确定" cancelText="取消"
      >
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <Select
            placeholder="全部公司" value={vCompany || undefined} allowClear style={{ width: 220 }}
            onChange={v => setVCompany(v || '')}
            options={companyOptions.map(c => ({ label: c, value: c }))}
          />
          <Input placeholder="搜索船舶名称" value={vKeyword} onChange={e => setVKeyword(e.target.value)} allowClear style={{ flex: 1 }} />
        </div>
        <Table
          size="small" rowKey="name" dataSource={filteredVessels} pagination={false} scroll={{ y: 380 }}
          rowSelection={{
            selectedRowKeys: vSelected,
            onChange: (keys) => setVSelected(keys),
            preserveSelectedRowKeys: true,
          }}
          columns={[
            { title: '船舶名称', dataIndex: 'name' },
            { title: '客户单位', dataIndex: 'company' },
          ]}
          locale={{ emptyText: <Empty description="未找到船舶" /> }}
          onRow={(v) => ({ onClick: () => setVSelected(prev => prev.includes(v.name) ? prev.filter(x => x !== v.name) : [...prev, v.name]) })}
        />
        <div style={{ marginTop: 8, color: '#999', fontSize: 12 }}>共 {filteredVessels.length} 艘，已选 {vSelected.length} 艘（表头复选框可全选当前结果）</div>
      </Modal>
    </>
  );
}

// ===== 新增/编辑营运设置独立弹窗（船舶信息页顶部按钮唤起） =====
export function VesselOpsFormModal({ open, record = null, onCancel, onSaved }) {
  const submitRef = useRef(null);
  return (
    <Modal
      title={<span style={{ fontSize: 16, fontWeight: 600 }}>{record ? '编辑营运设置' : '新增营运设置'}</span>}
      open={open} onOk={() => submitRef.current?.()} onCancel={onCancel}
      width={1100} okText="保存" cancelText="取消" styles={{ body: { paddingTop: 12 } }}
    >
      <VesselOpsFormBody record={record} submitRef={submitRef} onSaved={onSaved} />
    </Modal>
  );
}

// ===== 本船营运时间弹窗（船舶信息行内「营运时间」蓝链唤起；点修改在同弹窗内直接编辑） =====
export function VesselOpsViewModal({ open, vesselName, onClose }) {
  const [editSetting, setEditSetting] = useState(null); // 非空 = 同弹窗内切换到编辑模式
  const submitRef = useRef(null);
  // 每次渲染重读本船设置（进入/退出编辑态会重渲染，保存后自动刷新）
  const settings = open ? (getData('vesselOperatingShifts') || [])
    .filter(s => (s.vesselNames || []).includes(vesselName))
    // 先常态化运营，再节假日及特殊日期
    .sort((a, b) => (a.category === 'regular' ? 0 : 1) - (b.category === 'regular' ? 0 : 1)) : [];

  // 关闭弹窗时退出编辑模式
  useEffect(() => { if (!open) setEditSetting(null); }, [open]);
  // 唯一的「修改」：统一进入本船的「常态化运营」页面（有则编辑，无则新建）
  const startEdit = () => {
    const regular = settings.find(s => s.category === 'regular');
    setEditSetting(regular || 'NEW');
  };
  // 编辑保存后取最新数据回填（'NEW' 代表新建）
  const editLatest = (!editSetting || editSetting === 'NEW') ? null : (settings.find(s => s.id === editSetting.id) || editSetting);

  const renderBody = (s) => {
    if (s.category === 'regular') {
      // 与设置界面同款：列头 + 周一到周日 7 行卡片（星期 | 状态彩色文字 | 时段）
      return (
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 12px', color: '#8c8c8c', fontSize: 12, fontWeight: 600, marginBottom: 4 }}>
            <span style={{ width: 40, flexShrink: 0 }}>星期</span>
            <span style={{ width: 62, flexShrink: 0 }}>状态</span>
            <span>营运时段</span>
          </div>
          <Space direction="vertical" size={6} style={{ width: '100%' }}>
            {migrateDaySchedules(s).map(d => {
              const susp = d.status === '停航';
              return (
                <div key={d.weekday} style={{ display: 'flex', alignItems: 'center', gap: 12, border: '1px solid #f0f0f0', borderRadius: 8, padding: '6px 12px', background: susp ? '#fff7f7' : '#fafafa' }}>
                  <span style={{ width: 40, fontWeight: 600, flexShrink: 0 }}>{WEEKDAY_MAP[d.weekday]}</span>
                  <span style={{ fontWeight: 600, color: susp ? '#ff4d4f' : '#52c41a', width: 62, flexShrink: 0 }}>{d.status}</span>
                  {susp ? (
                    <span style={{ color: '#bbb', fontSize: 12 }}>当天停航，不营运</span>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
                      {d.ranges.map((tr, i) => (
                        <span key={i} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
                          <TimePicker size="small" format="HH:mm" value={tr.start ? dayjs(tr.start, 'HH:mm') : null} open={false} disabled style={{ width: 84 }} />
                          <span style={{ color: '#999' }}>~</span>
                          <TimePicker size="small" format="HH:mm" value={tr.end ? dayjs(tr.end, 'HH:mm') : null} open={false} disabled style={{ width: 84 }} />
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </Space>
        </div>
      );
    }
    // 节假日及特殊日期：与设置界面同款——生效日期、全天营运/全天停航勾选、时段行
    return (
      <div>
        <div style={{ marginBottom: 8, fontWeight: 500 }}><span style={{ color: '#ff4d4f' }}>* </span>生效日期</div>
        <DatePicker
          multiple style={{ width: '100%', marginBottom: 12 }} placeholder="生效日期"
          open={false} disabled value={(s.dates || []).map(d => dayjs(d))}
        />
        <div style={{ marginBottom: 8, fontWeight: 500 }}><span style={{ color: '#ff4d4f' }}>* </span>营运时段</div>
        <div style={{ marginBottom: 8, display: 'flex', gap: 16 }}>
          <Checkbox checked={!!s.allDayOperate} disabled>全天营运</Checkbox>
          <Checkbox checked={!!s.allDaySuspend} disabled>全天停航</Checkbox>
        </div>
        <Space direction="vertical" size={8} style={{ width: '100%' }}>
          {(s.timeRanges || []).map((tr, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <TimePicker size="small" format="HH:mm" open={false} disabled value={tr.start ? dayjs(tr.start, 'HH:mm') : null} style={{ width: 110 }} placeholder="开始" />
              <span style={{ color: '#999' }}>至</span>
              <TimePicker size="small" format="HH:mm" open={false} disabled value={tr.end ? dayjs(tr.end, 'HH:mm') : null} style={{ width: 110 }} placeholder="结束" />
            </div>
          ))}
        </Space>
        {s.allDaySuspend && <div style={{ marginTop: 6, color: '#bbb', fontSize: 12 }}>全天停航，下方时段输入已禁用</div>}
      </div>
    );
  };

  return (
    <Modal
      title={<span style={{ fontSize: 16, fontWeight: 600 }}>{editSetting ? `编辑营运设置 - ${vesselName}` : `${vesselName} - 营运时间`}</span>}
      open={open}
      onCancel={() => { if (editSetting) { setEditSetting(null); return; } onClose(); }}
      onOk={editSetting ? () => submitRef.current?.() : undefined}
      okText="保存" cancelText="返回"
      footer={editSetting ? undefined : (
        <Space>
          <Button onClick={onClose}>关闭</Button>
          <Button type="primary" icon={<EditOutlined />} onClick={startEdit}>修改</Button>
        </Space>
      )}
      width={editSetting ? 1100 : 900}
      styles={{ body: { paddingTop: 12 } }}
    >
      {editSetting ? (
        <VesselOpsFormBody record={editLatest} lockedVessel={vesselName} submitRef={submitRef} onSaved={() => setEditSetting(null)} />
      ) : settings.length === 0 ? (
        <Empty description="该船暂未设置营运时间" />
      ) : (
        <ConfigProvider componentDisabled>
          <Space direction="vertical" size={12} style={{ width: '100%' }}>
            {settings.map(s => (
              <div key={s.id} style={{ border: '1px solid #f0f0f0', borderRadius: 8, padding: '10px 12px' }}>
                <div style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontWeight: 600 }}>{s.name}</span>
                  <Tag color={s.category === 'special' ? 'orange' : 'green'} style={{ margin: 0 }}>{CAT_LABEL[s.category]}</Tag>
                </div>
                {renderBody(s)}
                {s.remark && (
                  <div style={{ marginTop: 8 }}>
                    <span style={{ fontWeight: 500 }}>备注：</span>{s.remark}
                  </div>
                )}
              </div>
            ))}
          </Space>
        </ConfigProvider>
      )}
    </Modal>
  );
}
