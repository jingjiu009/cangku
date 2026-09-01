import { useState } from 'react';
import { Modal, Table, Button, Form, Input, DatePicker, Divider, Empty, Popconfirm, message, Tag } from 'antd';
import { CheckOutlined, CloseOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData } from '../data/mockData';
import dayjs from 'dayjs';

// 检测1 硬件质检子项
const HW_ITEMS = ['主机', '驱动模块', '室内镜头', '室外镜头', '位置显示', '音频', '录像播放一体机'];
// 检测2 平台状态子项
const PLATFORM_ITEMS = ['船管易平台在线'];
// 检测3 实时图像子项
const IMAGE_ITEMS = ['室内镜头', '室外镜头'];
// 检测4 智能识别子项
const AI_ITEMS = ['室内镜头'];

// 弹窗内样式：类名以 atr- 前缀隔离，避免污染全局
const styleText = `
.atr-table .ant-table-cell { font-variant-numeric: tabular-nums; }
`;

// 测试结果列：按一级检测项分行展示（同名子项分属不同检测项，需组名区分），勾/叉在子项前；
// ✓绿=通过、✗红=不通过；告警播报/录像回放无子项只显示单个勾/叉（旧值原样显示）；
// 旧数据兼容：子项为勾选数组时一律显示 ✓
const passIcon = (v) => (
  v === '不通过' ? <CloseOutlined style={{ color: '#ff4d4f' }} />
  : v === '通过' ? <CheckOutlined style={{ color: '#52c41a' }} />
  : (v || '')
);

const renderTestResult = (rec) => {
  // 有子项的检测项：组名 + 7 等宽列子项网格（勾/叉在子项前，各分行列位对齐）
  const groupLine = (label, val) => {
    const subs = [];
    if (Array.isArray(val)) val.forEach(n => subs.push({ key: `${label}-${n}`, n, v: '通过' }));
    else Object.entries(val || {}).forEach(([n, v]) => subs.push({ key: `${label}-${n}`, n, v }));
    return (
      <div key={label} style={{ display: 'grid', gridTemplateColumns: '76px 1fr', columnGap: 6, lineHeight: 1.9 }}>
        <span style={{ color: '#8c8c8c', whiteSpace: 'nowrap' }}>{label}：</span>
        <span style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', rowGap: 4 }}>
          {subs.map(({ key, n, v }) => (
            <span key={key} style={{ display: 'inline-flex', alignItems: 'center', gap: 3, whiteSpace: 'nowrap' }}>{passIcon(v)}{n}</span>
          ))}
        </span>
      </div>
    );
  };
  // 无子项的检测项：组名 + 单个勾/叉（旧值原样显示）
  const flatLine = (label, v) => (
    <div key={label} style={{ display: 'grid', gridTemplateColumns: '76px 1fr', columnGap: 6, lineHeight: 1.9, alignItems: 'center' }}>
      <span style={{ color: '#8c8c8c', whiteSpace: 'nowrap' }}>{label}：</span>
      {passIcon(v)}
    </div>
  );
  return (
    <div>
      {groupLine('硬件质检', rec.hw)}
      {groupLine('平台状态', rec.platform)}
      {groupLine('实时图像', rec.image)}
      {groupLine('智能识别', rec.ai)}
      {flatLine('告警播报', rec.alarm)}
      {flatLine('录像回放', rec.playback)}
    </div>
  );
};

// 检测项配置：fieldKey 与保存字段对应；items 为空表示无子项（整项一个勾）
const CHECK_GROUPS = [
  { fieldKey: 'hw', label: '硬件质检', items: HW_ITEMS },
  { fieldKey: 'platform', label: '平台状态', items: PLATFORM_ITEMS },
  { fieldKey: 'image', label: '实时图像', items: IMAGE_ITEMS },
  { fieldKey: 'ai', label: '智能识别', items: AI_ITEMS },
  { fieldKey: 'alarm', label: '告警播报', items: [] },
  { fieldKey: 'playback', label: '录像回放', items: [] },
];

// 检测项表格行：一个检测项一行，子项在行内横排（每行 8 个，超过换行）
const checkRows = CHECK_GROUPS.map(g => ({ key: g.fieldKey, ...g }));

// 勾按钮：通过=绿底白勾，不通过=灰框浅勾，点击可在两者间切换（value/onChange 由 Form.Item 注入）
const PassCheck = ({ value, onChange }) => {
  const pass = value !== '不通过';
  return (
    <button
      type="button"
      title={pass ? '通过，点击改为不通过' : '不通过，点击改为通过'}
      onClick={() => onChange?.(pass ? '不通过' : '通过')}
      style={{
        width: 22, height: 22, borderRadius: '50%', padding: 0, cursor: 'pointer', fontSize: 12,
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', transition: 'all .2s',
        border: `1px solid ${pass ? '#52c41a' : '#d9d9d9'}`,
        background: pass ? '#52c41a' : '#fff',
        color: pass ? '#fff' : '#d9d9d9',
      }}
    >
      <CheckOutlined />
    </button>
  );
};

const resultCheck = (fieldKey, sub) => (
  <Form.Item name={sub ? [fieldKey, sub] : fieldKey} noStyle initialValue="通过" rules={[{ required: true, message: '请选择' }]}>
    <PassCheck />
  </Form.Item>
);

// 检测项表格列：检测项 | 检测子项（勾在子项前，每行 8 个等宽列，上下行列位对齐；无子项的整项一个勾）
const checkColumns = () => [
  { title: '检测项', dataIndex: 'label', width: 150, render: t => <span style={{ fontWeight: 600 }}>{t}</span> },
  {
    title: '检测子项',
    render: (_, r) => (r.items.length ? (
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(8, minmax(0, 1fr))', rowGap: 8 }}>
        {r.items.map(n => (
          <span key={n} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {resultCheck(r.fieldKey, n)}
            <span style={{ color: '#595959' }}>{n}</span>
          </span>
        ))}
      </div>
    ) : resultCheck(r.fieldKey, null)),
  },
];

/**
 * 出厂测试登记（由「部门库存」页面打开）
 * 弹窗上半部分为测试项表单，下半部分为测试记录列表。
 * 船舶从关联实施单选择带出；出厂单号自动生成（cc-出厂日期-船舶名称-序号）。
 */
export default function AssemblyTestRegister() {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState(getData('assemblyTests') || []);
  const [form] = Form.useForm();
  // 已选船舶（弹窗选择带回：实施单号 + 实施单名 + 船舶名）
  const [pickedVessel, setPickedVessel] = useState(null);
  // 选择实施申请单弹窗（船舶扁平列表，单选）
  const [implPickOpen, setImplPickOpen] = useState(false);
  const [implSearch, setImplSearch] = useState('');
  const [pickVesselKey, setPickVesselKey] = useState(null);
  // 测试记录列表：按船舶名称查询过滤（空则显示全部）
  const [listSearch, setListSearch] = useState('');

  // 实施单船舶扁平列表（供弹窗单选；key = 实施单id::船舶id）
  const implementations = getData('salesImplementations') || [];
  const implVesselRows = implementations
    .filter(i => (i.vessels || []).length > 0 && i.status !== '草稿')
    .flatMap(i => (i.vessels || []).map(v => ({
      key: `${i.id}::${v.id}`,
      implId: i.id,
      implName: i.projectName || '未命名项目',
      vesselName: v.vesselName || '未命名',
      vesselCompany: i.companyName || '-',
      salesman: i.applicant || '-',
      productType: v.productType || '-',
    })));
  const filteredImplRows = implVesselRows.filter(r => !implSearch || r.vesselName.includes(implSearch) || r.implName.includes(implSearch));
  const filteredList = list.filter(r => !listSearch || (r.vesselName || '').includes(listSearch));
  const openImplPick = () => {
    setPickVesselKey(pickedVessel ? implVesselRows.find(r => r.vesselName === pickedVessel.vesselName && r.implId === pickedVessel.implId)?.key || null : null);
    setImplSearch('');
    setImplPickOpen(true);
  };
  const confirmImplPick = () => {
    const row = implVesselRows.find(r => r.key === pickVesselKey);
    if (!row) { message.warning('请选择一艘船舶'); return; }
    setPickedVessel({ implId: row.implId, implName: row.implName, vesselName: row.vesselName });
    setImplPickOpen(false);
    message.success(`已选择：${row.vesselName}`);
  };

  const handleSave = () => {
    form.validateFields().then(vals => {
      if (!pickedVessel) { message.warning('请先选择实施申请单'); return; }
      const outDate = vals.outDate.format('YYYYMMDD');
      // 出厂单号自动生成：cc-出厂日期-船舶名称-序号（同日同船已有记录则顺延）
      const prefix = `cc-${outDate}-${pickedVessel.vesselName}`;
      const seq = list.filter(r => (r.outNo || '').startsWith(`${prefix}-`)).length + 1;
      const rec = {
        id: `AT${Date.now()}`,
        vesselName: pickedVessel.vesselName,
        tester: vals.tester || '',
        implementationId: pickedVessel.implId,
        implementationName: pickedVessel.implName,
        // 组装日期、测试日期默认当天（不在表单中展示）
        assembleDate: dayjs().format('YYYY-MM-DD'),
        testDate: dayjs().format('YYYY-MM-DD'),
        // 检测1~4：各子项的通过/不通过结果（{ 子项名: '通过'|'不通过' }）
        hw: vals.hw || {},
        platform: vals.platform || {},
        image: vals.image || {},
        ai: vals.ai || {},
        alarm: vals.alarm,
        playback: vals.playback,
        outDate: vals.outDate.format('YYYY-MM-DD'),
        outNo: `${prefix}-${seq}`,
      };
      const next = [...list, rec];
      setList(next);
      setData('assemblyTests', next);
      message.success('登记成功');
      form.resetFields();
      setPickedVessel(null);
    }).catch(() => {});
  };

  const removeRec = (id) => {
    const next = list.filter(r => r.id !== id);
    setList(next);
    setData('assemblyTests', next);
    message.success('已删除');
  };

  const columns = [
    { title: '序号', width: 55, render: (_, __, i) => i + 1 },
    { title: '船舶名称', dataIndex: 'vesselName', width: 160 },
    { title: '测试人', dataIndex: 'tester', width: 100, render: v => v || '-' },
    { title: '出厂日期', dataIndex: 'outDate', width: 100 },
    { title: '测试结果', render: (_, r) => renderTestResult(r) },
    {
      title: '操作', width: 60, render: (_, r) => (
        <Popconfirm title="确认删除该条测试记录？" okText="删除" cancelText="取消" okButtonProps={{ danger: true }} onConfirm={() => removeRec(r.id)}>
          <Button type="link" danger size="small">删除</Button>
        </Popconfirm>
      ),
    },
  ];

  return (
    <>
      <style>{styleText}</style>
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>出厂测试登记</span>}
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        width={1300}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', background: '#fdfbfd', padding: '20px 24px' } }}
      >
        <Form form={form} layout="vertical">
          {/* 基础信息：实施单（弹窗选择带回）+ 出厂日期 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '0 16px' }}>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ fontWeight: 500 }}>关联实施单号</span>
                <Button size="small" type="primary" icon={<SearchOutlined />} onClick={openImplPick}>选择实施申请单</Button>
              </div>
              {pickedVessel ? (
                <div style={{ fontSize: 13, color: '#595959', lineHeight: '22px' }}>
                  {pickedVessel.implId}（{pickedVessel.implName}）
                </div>
              ) : <div style={{ fontSize: 13, color: '#bbb' }}>未选择</div>}
            </div>
            <div>
              <div style={{ fontWeight: 500, marginBottom: 6 }}>船舶名称</div>
              {pickedVessel ? (
                <Tag color="cyan" style={{ margin: 0 }}>{pickedVessel.vesselName}</Tag>
              ) : <div style={{ fontSize: 13, color: '#bbb' }}>-</div>}
            </div>
            <Form.Item name="outDate" label="出厂日期" initialValue={dayjs()} rules={[{ required: true, message: '请选择' }]}>
              <DatePicker style={{ width: '100%' }} />
            </Form.Item>
            <Form.Item name="tester" label="测试人" initialValue="当前用户" rules={[{ required: true, message: '请输入测试人' }]}>
              <Input placeholder="请输入测试人" />
            </Form.Item>
          </div>
          {/* 检测项表格：一个检测项一行，子项行内横排（每行 8 个，勾在子项前），结果用勾表达 */}
          <Table
            className="atr-table"
            size="small"
            rowKey="key"
            pagination={false}
            dataSource={checkRows}
            columns={checkColumns()}
          />
          {/* 保存按钮放在检测表格下方 */}
          <div style={{ marginTop: 12, textAlign: 'right' }}>
            <Button type="primary" size="large" style={{ background: '#eb2f96', borderColor: '#eb2f96', fontWeight: 600, boxShadow: '0 2px 6px rgba(235, 47, 150, 0.3)' }} onClick={handleSave}>保存登记</Button>
          </div>
        </Form>

        <Divider style={{ margin: '16px 0' }} />

        {/* 测试记录：按船舶名称查询 */}
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Input placeholder="搜索船舶名称" value={listSearch} onChange={e => setListSearch(e.target.value)} style={{ width: 200 }} allowClear prefix={<SearchOutlined />} />
          <span style={{ color: '#999', fontSize: 13 }}>共 {filteredList.length} 条测试记录</span>
        </div>
        <Table
          className="atr-table"
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={filteredList}
          columns={columns}
          scroll={{ x: 900 }}
          locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<span style={{ color: '#999' }}>暂无测试记录，完成上方测试项后点击「保存登记」</span>} /> }}
        />
      </Modal>

      {/* 选择实施申请单弹窗（船舶扁平列表，单选；zIndex 高于测试登记弹窗） */}
      <Modal title="选择实施申请单" open={implPickOpen} onCancel={() => setImplPickOpen(false)} width={1000} zIndex={1200}
        footer={[
          <Button key="cancel" onClick={() => setImplPickOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" disabled={!pickVesselKey} onClick={confirmImplPick}>确定</Button>,
        ]}>
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Input placeholder="搜索船舶名称 / 实施申请单" value={implSearch} onChange={e => setImplSearch(e.target.value)} style={{ width: 260 }} allowClear prefix={<SearchOutlined />} />
          <span style={{ color: '#999', fontSize: 13 }}>共 {filteredImplRows.length} 艘船舶（单选）</span>
        </div>
        <Table
          size="small" rowKey="key" dataSource={filteredImplRows}
          rowSelection={{ type: 'radio', selectedRowKeys: pickVesselKey ? [pickVesselKey] : [], onChange: (keys) => setPickVesselKey(keys[0] || null) }}
          pagination={{ pageSize: 8, showTotal: t => `共 ${t} 艘` }}
          columns={[
            { title: '实施单号', dataIndex: 'implId', width: 170, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
            { title: '实施申请单', dataIndex: 'implName', width: 180 },
            { title: '船舶名称', dataIndex: 'vesselName', width: 130 },
            { title: '船舶单位', dataIndex: 'vesselCompany', width: 190 },
            { title: '业务人员', dataIndex: 'salesman', width: 100, render: v => v || '-' },
            { title: '产品类型', dataIndex: 'productType', width: 150, render: v => v || '-' },
          ]}
        />
      </Modal>

      <Button type="primary" style={{ background: '#eb2f96', borderColor: '#eb2f96' }} onClick={() => setOpen(true)}>出厂测试登记</Button>
    </>
  );
}
