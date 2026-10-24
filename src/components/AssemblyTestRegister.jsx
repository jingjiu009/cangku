import { useEffect, useState } from 'react';
import { Modal, Table, Button, Form, Input, DatePicker, message, Tag } from 'antd';
import { CheckOutlined } from '@ant-design/icons';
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
 * 出厂测试登记（出厂测试页列表行内「出厂测试」按钮打开，受控组件）
 * 表单：船舶（列表行内带入）+ 检测项勾选 + 出厂日期 + 测试人。
 * 以船舶为主键：一船一条测试记录，出厂单号自动生成（cc-出厂日期-船舶名称）。
 */
export default function AssemblyTestRegister({ open, onClose, presetVessel }) {
  const [list, setList] = useState(getData('assemblyTests') || []);
  const [form] = Form.useForm();
  // 已选船舶（出厂测试页列表行内带入，仅船舶名；出厂测试直接针对船舶）
  const [pickedVessel, setPickedVessel] = useState(null);
  // 编辑模式：正在编辑的测试记录 id（null 表示新建登记）；一船一条记录，同船重复选择时加载原记录修改
  const [editId, setEditId] = useState(null);

  // 外部带入船舶（列表行内「出厂测试」按钮）：打开时自动选中该船；一船一条，已有记录直接加载修改
  useEffect(() => {
    if (open && presetVessel) {
      const exist = list.find(r => r.vesselName === presetVessel.vesselName);
      setPickedVessel({ vesselName: presetVessel.vesselName });
      if (exist) {
        loadRecord(exist);
        message.success(`已加载「${exist.vesselName}」原测试记录，修改后保存将覆盖`);
      } else {
        form.resetFields();
        setEditId(null);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 回填表单默认值：检测项子项缺失时补「通过」，保证整船检测项齐全
  const fillDefaults = (rec) => {
    const out = {};
    CHECK_GROUPS.forEach(g => {
      if (g.items.length) {
        const val = {};
        g.items.forEach(n => { val[n] = rec[g.fieldKey]?.[n] || '通过'; });
        out[g.fieldKey] = val;
      } else {
        out[g.fieldKey] = rec[g.fieldKey] || '通过';
      }
    });
    return out;
  };
  // 加载船舶原测试记录回填表单（一船一条，直接覆盖修改）
  const loadRecord = (rec) => {
    form.setFieldsValue({
      outDate: dayjs(rec.outDate),
      tester: rec.tester || '',
      ...fillDefaults(rec),
    });
    setEditId(rec.id);
  };

  const handleSave = () => {
    form.validateFields().then(vals => {
      if (!pickedVessel) { message.warning('请先选择船舶'); return; }
      // 测试通过校验：任一检测项不通过则阻止生成合格证
      const failed = CHECK_GROUPS.find(g => g.items.length
        ? g.items.some(n => (vals[g.fieldKey] || {})[n] === '不通过')
        : vals[g.fieldKey] === '不通过');
      if (failed) { message.warning(`「${failed.label}」存在不通过项，全部通过后才能生成合格证`); return; }
      // 一船一条：新建时同船已有记录则拦截（选择船舶时已校验，双保险）
      if (!editId && list.some(r => r.vesselName === pickedVessel.vesselName)) {
        message.warning('该船已测试过，请重新选择船舶加载原记录修改'); return;
      }
      const outDate = vals.outDate.format('YYYYMMDD');
      // 出厂单号自动生成：cc-出厂日期-船舶名称（一船一条，无需序号）
      const outNo = `cc-${outDate}-${pickedVessel.vesselName}`;
      const rec = {
        id: editId || `AT${Date.now()}`,
        vesselName: pickedVessel.vesselName,
        tester: vals.tester || '',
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
        outNo,
      };
      if (editId) {
        // 编辑：更新原记录（保留 id，覆盖检测结果与单号）
        const next = list.map(r => r.id === editId ? { ...r, ...rec } : r);
        setList(next);
        setData('assemblyTests', next);
        message.success('测试通过，合格证已生成');
      } else {
        const next = [...list, rec];
        setList(next);
        setData('assemblyTests', next);
        message.success('测试通过，合格证已生成');
      }
      form.resetFields();
      setPickedVessel(null);
      setEditId(null);
    }).catch(() => {});
  };

  return (
    <>
      <style>{styleText}</style>
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>出厂测试登记</span>}
        open={open}
        onCancel={onClose}
        footer={null}
        width={1300}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', background: '#fdfbfd', padding: '20px 24px' } }}
      >
        <Form form={form} layout="vertical">
          {/* 基础信息：船舶（列表行内带入）+ 出厂日期 + 测试人 */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0 16px' }}>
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
          {/* 测试通过并生成合格证按钮 */}
          <div style={{ marginTop: 12, textAlign: 'right' }}>
            <Button type="primary" size="large" style={{ background: '#eb2f96', borderColor: '#eb2f96', fontWeight: 600, boxShadow: '0 2px 6px rgba(235, 47, 150, 0.3)' }} onClick={handleSave}>测试通过并生成合格证</Button>
          </div>
        </Form>
      </Modal>
    </>
  );
}
