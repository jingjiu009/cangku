import { useState } from 'react';
import { Tabs, Select, Input, Button, DatePicker, Table, Modal, Tag, message, Descriptions, Space } from 'antd';
import { SearchOutlined, DownloadOutlined, UploadOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

// 业务类型标签（与销售成交明细表配色一致）
const BIZ_TAG = { '船舶实施': 'blue', '值班室监控系统': 'geekblue', '配件': 'orange' };

// 设备准备：以「项目发起（实施）」已审批实施单为来源，按 实施单+船 粒度生成待处理行，
// 处理结果写入 equipmentPreparations（实际完成/出货时间、检测报告、邮寄地址、通信标识）。
export default function EquipmentPreparation() {
  const [activeTab, setActiveTab] = useState('pending');
  // 筛选（点查询后生效）
  const [filters, setFilters] = useState({ applicant: '', company: '', vessel: '', project: '', range: null });
  const [draft, setDraft] = useState(filters);

  const impls = (getData('salesImplementations') || []).filter(r => ['已通过', '已处理'].includes(r.status));
  const preps = getData('equipmentPreparations') || [];

  // 按船展开为列表行（代值班服务为纯人力服务不纳入；值班室/配件无船名则船名列留空）
  const rows = impls.flatMap(impl => (impl.vessels || [])
    .filter(v => impl.implementationBiz !== '代值班服务' && (v.vesselName || v.equipmentList?.length || v.equipmentConfig))
    .map(v => {
      const prep = preps.find(p => p.implId === impl.id && p.vesselId === v.id);
      return {
        id: `${impl.id}_${v.id}`,
        implId: impl.id,
        vesselId: v.id,
        vesselName: v.vesselName || '',
        biz: impl.implementationBiz || '船舶实施',
        companyName: impl.companyName || '',
        projectName: impl.projectName || '',
        product: v.productType || impl.product || '',
        applicant: impl.applicant || '',
        dispatcher: impl.deviceManager || '待分配',
        shipTime: prep?.shipTime || '',
        status: prep?.status || '待处理',
        vessel: v,
        impl,
        prep,
      };
    }));

  const set = (key, value) => setDraft(d => ({ ...d, [key]: value }));
  const applyFilter = () => setFilters(draft);
  const resetFilter = () => { setDraft({ applicant: '', company: '', vessel: '', project: '', range: null }); setFilters({ applicant: '', company: '', vessel: '', project: '', range: null }); };

  const filtered = rows.filter(r => {
    if (activeTab === 'pending' ? r.status !== '待处理' : r.status === '待处理') return false;
    if (filters.applicant && r.applicant !== filters.applicant) return false;
    if (filters.company && !r.companyName.includes(filters.company)) return false;
    if (filters.vessel && !r.vesselName.includes(filters.vessel)) return false;
    if (filters.project && r.projectName !== filters.project) return false;
    if (filters.range && filters.range[0] && filters.range[1]) {
      if (!r.shipTime) return false;
      const d = dayjs(r.shipTime);
      if (d.isBefore(filters.range[0].startOf('day')) || d.isAfter(filters.range[1].endOf('day'))) return false;
    }
    return true;
  });

  const applicantOptions = [...new Set(rows.map(r => r.applicant).filter(Boolean))].map(a => ({ value: a, label: a }));
  const projectOptions = [...new Set(rows.map(r => r.projectName).filter(Boolean))].map(p => ({ value: p, label: p }));

  // ===== 处理弹窗 =====
  const [processOpen, setProcessOpen] = useState(false);
  const [current, setCurrent] = useState(null);
  const [form, setForm] = useState({});
  const [reportName, setReportName] = useState('');
  const fm = (key, value) => setForm(f => ({ ...f, [key]: value }));

  const openProcess = (record) => {
    setCurrent(record);
    setForm({
      actualTime: record.prep?.actualTime || null,
      shipTime: record.prep?.shipTime || null,
      mailAddress: record.prep?.mailAddress ?? record.vessel.mailAddress ?? '',
      commId: record.prep?.commId ?? record.vessel.mmsi ?? '',
    });
    setReportName(record.prep?.reportName || '');
    setProcessOpen(true);
  };

  const submitProcess = () => {
    if (!form.actualTime) { message.warning('请选择实际完成时间'); return; }
    if (!form.shipTime) { message.warning('请选择出货时间'); return; }
    if (!form.commId) { message.warning('请填写通信标识'); return; }
    const rec = {
      id: current.prep?.id || genId('EP'),
      implId: current.implId,
      vesselId: current.vesselId,
      vesselName: current.vesselName,
      projectName: current.projectName,
      companyName: current.companyName,
      estimateTime: dayjs(current.impl.approveTime || current.impl.createTime).format('YYYY-MM-DD HH:mm:ss'),
      actualTime: form.actualTime ? form.actualTime.format('YYYY-MM-DD HH:mm:ss') : '',
      shipTime: form.shipTime ? form.shipTime.format('YYYY-MM-DD HH:mm:ss') : '',
      reportName,
      mailAddress: form.mailAddress || '',
      commId: form.commId || '',
      dispatcher: current.dispatcher,
      status: '已处理',
      handler: '当前用户',
      handleTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    };
    const next = current.prep ? preps.map(p => p.id === rec.id ? rec : p) : [...preps, rec];
    setData('equipmentPreparations', next);
    message.success('设备准备信息已提交');
    setProcessOpen(false);
  };

  // 设备明细：优先 equipmentList，缺失时按 equipmentConfig 文本解析（名称×数量）
  const equipRows = (current?.vessel.equipmentList && current.vessel.equipmentList.length)
    ? current.vessel.equipmentList
    : String(current?.vessel.equipmentConfig || '').split(/[；;]/).map(s => s.trim()).filter(Boolean).map(part => {
      const m = part.match(/^(.*?)×(\d+)$/);
      return { name: m ? m[1].trim() : part, qty: m ? Number(m[2]) : 1 };
    });

  // ===== 导出 / 设备编号获取 =====
  const exportCsv = () => {
    if (!filtered.length) { message.warning('当前无数据可导出'); return; }
    const header = ['序号', '业务类型', '船舶名称', '公司名称', '项目名称', '所属产品', '发起人', '调度员', '设备出货时间'];
    const lines = [header, ...filtered.map((r, i) => [i + 1, r.biz, r.vesselName, r.companyName, r.projectName, r.product, r.applicant, r.dispatcher, r.shipTime])];
    const csv = '\ufeff' + lines.map(cols => cols.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `设备准备_${activeTab === 'pending' ? '待处理' : '已处理'}_${dayjs().format('YYYYMMDDHHmmss')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
    message.success('导出成功');
  };

  // 设备编号：按行+设备序号生成稳定的演示编号
  const deviceNo = (rowKey, i) => {
    let h = 0;
    const s = `${rowKey}#${i}`;
    for (let j = 0; j < s.length; j++) h = (h * 31 + s.charCodeAt(j)) >>> 0;
    return `CGY${String(10000000 + (h % 89999999))}`;
  };
  const [deviceOpen, setDeviceOpen] = useState(false);
  const deviceRows = filtered.flatMap(r => {
    const list = (r.vessel.equipmentList && r.vessel.equipmentList.length)
      ? r.vessel.equipmentList
      : String(r.vessel.equipmentConfig || '').split(/[；;]/).map(s => s.trim()).filter(Boolean).map(part => {
        const m = part.match(/^(.*?)×(\d+)$/);
        return { name: m ? m[1].trim() : part, qty: m ? Number(m[2]) : 1 };
      });
    return list.flatMap((e, i) => Array.from({ length: Number(e.qty) || 1 }, (_, k) => ({
      id: `${r.id}_${i}_${k}`, vesselName: r.vesselName, projectName: r.projectName, equipName: e.name || '', deviceNo: deviceNo(r.id, i * 100 + k),
    })));
  });
  const openDeviceModal = () => {
    if (!filtered.length) { message.warning('当前无数据'); return; }
    setDeviceOpen(true);
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '业务类型', dataIndex: 'biz', width: 110, render: v => <Tag color={BIZ_TAG[v] || 'default'}>{v}</Tag> },
    { title: '船舶名称', dataIndex: 'vesselName', width: 180, render: v => v || '-' },
    { title: '公司名称', dataIndex: 'companyName', width: 220 },
    { title: '项目名称', dataIndex: 'projectName', width: 200 },
    { title: '所属产品', dataIndex: 'product', width: 200 },
    { title: '发起人', dataIndex: 'applicant', width: 100 },
    { title: '调度员', dataIndex: 'dispatcher', width: 100 },
    { title: '设备出货时间', dataIndex: 'shipTime', width: 170, render: v => v || '-' },
    { title: '操作', width: 80, fixed: 'right', render: (_, r) => <a onClick={() => openProcess(r)}>处理</a> },
  ];

  const labelStyle = { background: '#fafafa', fontWeight: 500, width: 130 };

  return (
    <div>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[{ key: 'pending', label: '待处理' }, { key: 'done', label: '已处理' }]} />

      <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', margin: '8px 0 16px' }}>
        <span>发起人: <Select placeholder="请选择" allowClear style={{ width: 140 }} value={draft.applicant || undefined} options={applicantOptions} onChange={v => set('applicant', v || '')} /></span>
        <span>公司名称: <Input placeholder="请输入" style={{ width: 180 }} value={draft.company} onChange={e => set('company', e.target.value)} /></span>
        <span>船舶名称: <Input placeholder="请输入" style={{ width: 180 }} value={draft.vessel} onChange={e => set('vessel', e.target.value)} /></span>
        <span>项目名称: <Select placeholder="请选择项目" allowClear showSearch style={{ width: 200 }} value={draft.project || undefined} options={projectOptions} onChange={v => set('project', v || '')} /></span>
        <span>出货时间: <DatePicker.RangePicker placeholder={['开始日期', '结束日期']} value={draft.range} onChange={v => set('range', v)} /></span>
        <Button type="primary" icon={<SearchOutlined />} onClick={applyFilter}>查询</Button>
        <Button onClick={resetFilter}>重置</Button>
        <Button type="primary" onClick={exportCsv}>导出</Button>
        <Button type="primary" onClick={openDeviceModal}>设备编号获取</Button>
      </div>

      <Table rowKey="id" size="middle" columns={columns} dataSource={filtered} scroll={{ x: 1400 }}
        pagination={{ showTotal: t => `共 ${t} 条`, pageSizeOptions: [10, 20, 50], showSizeChanger: true, showQuickJumper: true }} />

      <Modal title="项目实施船舶设备准备" open={processOpen} onCancel={() => setProcessOpen(false)} width={1080}
        footer={(
          <Space style={{ width: '100%', justifyContent: 'flex-end' }}>
            <Button onClick={() => setProcessOpen(false)}>取消</Button>
            <Button type="primary" onClick={submitProcess}>提交</Button>
          </Space>
        )}>
        {current && (
          <div>
            <Descriptions title="项目实施申请信息" bordered size="small" column={3} labelStyle={labelStyle}
              items={[
                { key: '1', label: '项目名称', children: current.impl.projectName || '-' },
                { key: '2', label: '客户公司名称', children: current.impl.companyName || '-' },
                { key: '3', label: '销售公司名称', children: current.impl.salesCompany || '-' },
                { key: '4', label: '申请人', children: current.impl.applicant || '-' },
                { key: '5', label: '安装方式', children: current.impl.installMethod || '-' },
                { key: '6', label: '验收方式', children: current.impl.acceptMethod || '-' },
                { key: '7', label: '申请备注', span: 3, children: current.impl.remark || '' },
              ]} />

            <div style={{ margin: '16px 0 8px', borderLeft: '3px solid #1677ff', paddingLeft: 8, fontWeight: 'bold' }}>
              {current.biz === '值班室监控系统' ? '设备信息' : '船舶信息'} <span style={{ color: '#1677ff', fontWeight: 'normal', marginLeft: 8 }}>共 {(current.impl.implementationBiz === '代值班服务' ? [] : (current.impl.vessels || []).filter(v => v.vesselName || v.equipmentList?.length || v.equipmentConfig)).length} {current.biz === '值班室监控系统' ? '台设备' : '条船'}</span>
            </div>
            <div style={{ border: '1px solid #f0f0f0', borderRadius: 6, padding: '12px 16px' }}>
              <div style={{ marginBottom: 10 }}>
                <span style={{ fontWeight: 'bold', fontSize: 15 }}>{current.vesselName}</span>
                {current.vessel.vesselType && <Tag color="blue" style={{ marginLeft: 10 }}>{current.vessel.vesselType}</Tag>}
                <span style={{ marginLeft: current.vessel.vesselType ? 0 : 10 }}>{current.vessel.productType || current.product || ''}</span>
                {(current.vessel.contact || current.vessel.contactPhone) && (
                  <span style={{ marginLeft: 16, color: '#666' }}>{current.vessel.contact}{current.vessel.contactPhone ? `（${current.vessel.contactPhone}）` : ''}</span>
                )}
              </div>
              <Table size="small" rowKey={(_, i) => i} pagination={false} dataSource={equipRows}
                columns={[
                  { title: '序号', width: 56, render: (_, __, i) => i + 1 },
                  { title: '名称', dataIndex: 'name', width: 160 },
                  { title: '型号', dataIndex: 'model', width: 120, render: v => v || '-' },
                  { title: '厂家', dataIndex: 'manufacturer', width: 200, render: v => v || '-' },
                  { title: '配置', dataIndex: 'configDesc', ellipsis: true, render: (v, r) => v || r.config || '-' },
                  { title: '数量', dataIndex: 'qty', width: 70, align: 'right', render: v => v || 1 },
                ]} />
            </div>

            <Descriptions bordered size="small" column={1} style={{ margin: '16px 0' }} labelStyle={labelStyle}
              items={[
                { key: 'gm', label: '总经理意见', children: current.prep?.gmOpinion || '' },
                { key: 'gmo', label: '总经办意见', children: current.prep?.gmoOpinion || '' },
              ]} />

            <Descriptions title="设备准备信息" bordered size="small" column={2} labelStyle={{ background: '#fafafa', fontWeight: 500, width: 110 }}
              items={[
                {
                  key: '0', span: 2, label: <span><span style={{ color: '#ff4d4f' }}>*</span>预计时间</span>,
                  children: (
                    <span>
                      {dayjs(current.impl.approveTime || current.impl.createTime).format('YYYY-MM-DD HH:mm:ss')}
                      <span style={{ color: '#ff4d4f', marginLeft: 40 }}>预计时间填报后不可修改，请填报后单独提交</span>
                    </span>
                  ),
                },
                {
                  key: '1', label: <span><span style={{ color: '#ff4d4f' }}>*</span>实际完成时间</span>,
                  children: <DatePicker showTime style={{ width: '100%' }} value={form.actualTime} onChange={v => fm('actualTime', v)} placeholder="请选择" />,
                },
                {
                  key: '2', label: <span><span style={{ color: '#ff4d4f' }}>*</span>出货时间</span>,
                  children: <DatePicker showTime style={{ width: '100%' }} value={form.shipTime} onChange={v => fm('shipTime', v)} placeholder="请选择" />,
                },
                {
                  key: '3', label: '检测报告模版',
                  children: (
                    <Button icon={<DownloadOutlined />} onClick={() => {
                      const csv = '\ufeff' + ['序号,检测项,检测标准,检测结果'].concat(['1,设备通电自检,正常启动无告警,', '2,视频画面预览,图像清晰无卡顿,', '3,平台数据上报,数据完整到达,']).join('\n');
                      const a = document.createElement('a');
                      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
                      a.download = '检测报告模版.csv';
                      a.click();
                      URL.revokeObjectURL(a.href);
                    }}>检测报告模版下载</Button>
                  ),
                },
                {
                  key: '4', label: '',
                  children: (
                    <div>
                      <Button icon={<UploadOutlined />} onClick={() => document.getElementById('equip-report-upload')?.click()}>检测报告上传</Button>
                      <input id="equip-report-upload" type="file" style={{ display: 'none' }} onChange={e => {
                        const f = e.target.files?.[0];
                        if (f) { setReportName(f.name); message.success(`已选择检测报告：${f.name}`); }
                        e.target.value = '';
                      }} />
                      {reportName && <div style={{ color: '#1677ff', marginTop: 4 }}>{reportName}</div>}
                    </div>
                  ),
                },
                { key: '5', label: '邮寄地址', children: <Input.TextArea rows={2} value={form.mailAddress} onChange={e => fm('mailAddress', e.target.value)} placeholder="请输入邮寄地址" /> },
                {
                  key: '6', label: <span><span style={{ color: '#ff4d4f' }}>*</span>通信标识</span>,
                  children: <Input value={form.commId} onChange={e => fm('commId', e.target.value)} placeholder="请输入通信标识" />,
                },
              ]} />
          </div>
        )}
      </Modal>

      <Modal title="设备编号获取" open={deviceOpen} onCancel={() => setDeviceOpen(false)} width={800} footer={<Button onClick={() => setDeviceOpen(false)}>关闭</Button>}>
        <Table size="small" rowKey="id" dataSource={deviceRows} showHeader
          pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
          columns={[
            { title: '序号', width: 60, render: (_, __, i) => i + 1 },
            { title: '船舶名称', dataIndex: 'vesselName', width: 160 },
            { title: '项目名称', dataIndex: 'projectName', width: 200 },
            { title: '设备名称', dataIndex: 'equipName', width: 160 },
            { title: '设备编号', dataIndex: 'deviceNo', width: 140 },
          ]} />
      </Modal>
    </div>
  );
}
