import { useState } from 'react';
import { Table, Card, Input, Button, Select, DatePicker, Tag, Modal, Form, InputNumber, Radio, Space, message, Divider, Checkbox } from 'antd';
import { SearchOutlined, PlusOutlined, UploadOutlined, AppstoreOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;
const STATUSES = ['草稿', '会签中', '会签完成，待提交', '待总经理审批', '待总经办审批', '已通过', '已作废'];
const STATUS_COLORS = { '草稿': 'default', '会签中': 'processing', '会签完成，待提交': 'warning', '待总经理审批': 'warning', '待总经办审批': 'warning', '已通过': 'success', '已作废': 'error' };

export default function SalesQuotation() {
  const [list, setList] = useState(getData('salesQuotations') || []);
  const save = (d) => { setList(d); setData('salesQuotations', d); };

  // ===== 搜索 =====
  const [customerFilter, setCustomerFilter] = useState('');
  const [methodFilter, setMethodFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateRange, setDateRange] = useState(null);

  const filtered = list.filter(r => {
    if (customerFilter && !r.customerName?.includes(customerFilter)) return false;
    if (methodFilter && r.constructionMethod !== methodFilter) return false;
    if (statusFilter && r.status !== statusFilter) return false;
    if (dateRange && !dayjs(r.updateTime).isBetween(dateRange[0], dateRange[1], 'day', '[]')) return false;
    return true;
  });

  const genQuotationNo = () => 'BJ' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0');

  const getStatusTag = (status) => {
    const color = STATUS_COLORS[status] || 'default';
    const isRed = ['会签完成，待提交'].includes(status);
    return <Tag color={isRed ? 'red' : color}>{status}</Tag>;
  };

  const getStageText = (r) => {
    const items = [
      { label: '1.产品报价', done: r.stageProduct },
      { label: '2.施工报价', done: r.stageConstruction },
      { label: '3.安装方案和验收标准', done: r.stageAcceptance },
      { label: '4.图纸送审费', done: r.stageDrawing },
    ];
    return items.map(i => `${i.label}（${i.done ? '√' : 'x'}）`).join('；');
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '客户单位', dataIndex: 'customerName', width: 120 },
    { title: '施工方式', dataIndex: 'constructionMethod', width: 100 },
    { title: '报价方案', width: 320, render: (_, r) => <span style={{ fontSize: 12 }}>{getStageText(r)}</span> },
    { title: '项目合同', width: 140, render: (_, r) => `${r.contractProvider || '-'}；法务审核（${r.contractLegal ? '√' : 'x'}）` },
    { title: '状态', dataIndex: 'status', width: 130, render: v => getStatusTag(v) },
    { title: '更新人', dataIndex: 'updater', width: 90 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 200, fixed: 'right',
      render: (_, r) => (
        <Space size={4}>
          {['草稿', '会签中', '会签完成，待提交'].includes(r.status) && <Button type="link" size="small" onClick={() => openEdit(r)}>编辑</Button>}
          <Button type="link" size="small" onClick={() => openView(r)}>查看</Button>
          <Button type="link" size="small">报价单</Button>
          <Button type="link" size="small">合同</Button>
          {['会签中', '会签完成，待提交', '待总经理审批', '待总经办审批'].includes(r.status) && <Button type="link" size="small" danger onClick={() => handleWithdraw(r)}>撤回</Button>}
          {r.status === '已通过' && <Button type="link" size="small" danger onClick={() => handleVoid(r)}>作废</Button>}
        </Space>
      ),
    },
  ];

  const handleWithdraw = (r) => { save(list.map(x => x.id === r.id ? { ...x, status: '草稿' } : x)); message.success('已撤回'); };
  const handleVoid = (r) => { save(list.map(x => x.id === r.id ? { ...x, status: '已作废' } : x)); message.success('已作废'); };

  // ===== 编辑弹窗 =====
  const [editOpen, setEditOpen] = useState(false);
  const [editData, setEditData] = useState(null);
  const [editForm] = Form.useForm();
  const [isView, setIsView] = useState(false);

  // 报价模板选择弹窗
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templateSelectedKey, setTemplateSelectedKey] = useState('');
  const [currentVesselId, setCurrentVesselId] = useState(null);
  const quotationTemplates = getData('quotationTemplates') || [];

  // 增配弹窗
  const [optionalModalOpen, setOptionalModalOpen] = useState(false);
  const [optionalSelectedKeys, setOptionalSelectedKeys] = useState([]);
  const [optionalItems, setOptionalItems] = useState([]);

  const openEdit = (record) => {
    setIsView(false);
    const data = record ? JSON.parse(JSON.stringify(record)) : {
      id: genId('SQ'), quotationNo: genQuotationNo(), customerName: '', constructionMethod: '航易安装', status: '草稿',
      updater: '当前用户', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      projectName: '', customerContact: '', customerPhone: '', salesCompany: '广州航易科技', installMethod: '航易安装',
      stageProduct: false, stageConstruction: false, stageAcceptance: false, stageDrawing: false,
      contractProvider: '客户提供', contractLegal: false,
      vessels: [], contracts: [], discount: 9, businessFee: 0,
      totalEquipment: 0, totalInstall: 0, totalMaterial: 0, totalPrice: 0, actualPrice: 0,
    };
    setEditData(data);
    editForm.setFieldsValue({
      projectName: data.projectName, customerContact: data.customerContact, customerPhone: data.customerPhone,
      salesCompany: data.salesCompany, installMethod: data.installMethod,
      contractProvider: data.contractProvider, contractLegal: data.contractLegal,
    });
    setEditOpen(true);
  };

  const openView = (record) => { setIsView(true); openEdit(record); };

  const updateEditData = (key, value) => setEditData(prev => {
    const next = { ...prev, [key]: value };
    calcTotals(next);
    return next;
  });

  const calcTotals = (data) => {
    let equipment = 0, install = 0, material = 0;
    (data.vessels || []).forEach(v => {
      (v.accessories || []).forEach(a => { equipment += (a.totalPrice || 0); });
      install += parseFloat(v.installFee || 0) || 0;
      material += parseFloat(v.materialFee || 0) || 0;
    });
    const total = equipment + install + material;
    const discountRate = (data.discount || 10) / 10;
    const actual = Math.round(total * discountRate) - (data.businessFee || 0);
    data.totalEquipment = equipment;
    data.totalInstall = install;
    data.totalMaterial = material;
    data.totalPrice = total;
    data.actualPrice = actual > 0 ? actual : 0;
  };

  const handleSaveDraft = () => {
    const vals = editForm.getFieldsValue();
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, ...vals, status: '草稿', updateTime: now };
    calcTotals(updated);
    const existIdx = list.findIndex(x => x.id === updated.id);
    const newList = existIdx >= 0 ? [...list.slice(0, existIdx), updated, ...list.slice(existIdx + 1)] : [...list, updated];
    save(newList);
    message.success('草稿已保存');
    setEditOpen(false);
  };

  const handleSubmitCountersign = () => {
    const vals = editForm.getFieldsValue();
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, ...vals, status: '会签中', updateTime: now };
    calcTotals(updated);
    const existIdx = list.findIndex(x => x.id === updated.id);
    const newList = existIdx >= 0 ? [...list.slice(0, existIdx), updated, ...list.slice(existIdx + 1)] : [...list, updated];
    save(newList);
    message.success('已提交施工部门会签');
    setEditOpen(false);
  };

  const handleSubmitApproval = () => {
    const vals = editForm.getFieldsValue();
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, ...vals, status: '待总经理审批', updateTime: now };
    calcTotals(updated);
    const existIdx = list.findIndex(x => x.id === updated.id);
    const newList = existIdx >= 0 ? [...list.slice(0, existIdx), updated, ...list.slice(existIdx + 1)] : [...list, updated];
    save(newList);
    message.success('已提交公司领导审批');
    setEditOpen(false);
  };

  // 船舶管理
  const addVessel = () => {
    const newVessel = {
      id: genId('V'), vesselName: '', vesselType: '客船', route: '', grossTonnage: '', length: '', width: '', depth: '', passengerSeats: '',
      installLocation: '', installEnv: '', ownerRequirement: '', ccsStandard: '满足',
      productName: '', annualFee: '', annualFeeDesc: '',
      accessories: [], installFee: '', materialFee: '', drawingFee: '',
    };
    updateEditData('vessels', [...(editData.vessels || []), newVessel]);
  };

  const removeVessel = (vid) => updateEditData('vessels', editData.vessels.filter(v => v.id !== vid));
  const duplicateVessel = (vid) => {
    const src = editData.vessels.find(v => v.id === vid);
    if (!src) return;
    const copy = JSON.parse(JSON.stringify(src));
    copy.id = genId('V');
    updateEditData('vessels', [...editData.vessels, copy]);
  };

  const updateVessel = (vid, key, value) => {
    updateEditData('vessels', editData.vessels.map(v => v.id === vid ? { ...v, [key]: value } : v));
  };

  // 打开选择报价模板弹窗
  const openTemplateModal = (vid) => {
    setCurrentVesselId(vid);
    setTemplateSelectedKey('');
    setTemplateSearch('');
    setTemplateModalOpen(true);
  };

  // 确认选择报价模板
  const confirmSelectTemplate = () => {
    if (!templateSelectedKey) { message.warning('请选择一个报价模板'); return; }
    const template = quotationTemplates.find(t => t.id === templateSelectedKey);
    if (!template) return;
    // 只带入必选（套装）设备
    const requiredItems = (template.items || []).filter(i => i.isKit).map(i => ({
      id: genId('A'),
      name: i.materialName,
      materialCode: i.materialCode || '',
      config: i.model || '',
      manufacturer: i.manufacturer || '',
      qty: i.quantity || 1,
      factoryPrice: i.factoryPrice || 0,
      guidePrice: i.guidePrice || 0,
      quotePrice: i.guidePrice || 0,
      totalPrice: (i.guidePrice || 0) * (i.quantity || 1),
      remark: '',
      fromTemplate: true,
      isKit: true,
    }));
    updateVessel(currentVesselId, 'productName', template.name);
    updateVessel(currentVesselId, 'accessories', requiredItems);
    setTemplateModalOpen(false);
    message.success(`已带入 ${requiredItems.length} 个必选配件`);
  };

  // 打开增配弹窗
  const openOptionalModal = (vid) => {
    const vessel = editData.vessels?.find(v => v.id === vid);
    if (!vessel?.productName) { message.warning('请先选择报价模板'); return; }
    const template = quotationTemplates.find(t => t.name === vessel.productName);
    if (!template) { message.warning('未找到对应报价模板'); return; }
    const optionalList = (template.items || []).filter(i => !i.isKit).map(i => ({
      id: i.id,
      materialName: i.materialName,
      materialCode: i.materialCode || '',
      model: i.model || '',
      manufacturer: i.manufacturer || '',
      factoryPrice: i.factoryPrice || 0,
      guidePrice: i.guidePrice || 0,
    }));
    if (optionalList.length === 0) { message.info('该模板没有可选购设备'); return; }
    // 过滤已添加的
    const existingCodes = new Set((vessel.accessories || []).map(a => a.materialCode));
    const available = optionalList.filter(i => !existingCodes.has(i.materialCode));
    if (available.length === 0) { message.info('所有可选设备已添加'); return; }
    setOptionalItems(available);
    setOptionalSelectedKeys([]);
    setCurrentVesselId(vid);
    setOptionalModalOpen(true);
  };

  // 确认增配
  const confirmOptional = () => {
    if (optionalSelectedKeys.length === 0) { message.warning('请至少选择一个配件'); return; }
    const selected = optionalItems.filter(i => optionalSelectedKeys.includes(i.id));
    const newAccs = selected.map(i => ({
      id: genId('A'),
      name: i.materialName,
      materialCode: i.materialCode || '',
      config: i.model || '',
      manufacturer: i.manufacturer || '',
      qty: 1,
      factoryPrice: i.factoryPrice || 0,
      guidePrice: i.guidePrice || 0,
      quotePrice: i.guidePrice || 0,
      totalPrice: i.guidePrice || 0,
      remark: '',
      fromTemplate: true,
      isKit: false,
    }));
    const vessel = editData.vessels.find(v => v.id === currentVesselId);
    updateVessel(currentVesselId, 'accessories', [...(vessel.accessories || []), ...newAccs]);
    setOptionalModalOpen(false);
    message.success(`已添加 ${newAccs.length} 个可选配件`);
  };

  const filteredTemplates = quotationTemplates.filter(t => {
    if (!templateSearch) return true;
    return t.name.includes(templateSearch) || (t.templateCategory || '').includes(templateSearch);
  });

  const removeAccessory = (vid, aid) => {
    const vessel = editData.vessels.find(v => v.id === vid);
    if (!vessel) return;
    updateVessel(vid, 'accessories', vessel.accessories.filter(a => a.id !== aid));
  };

  const updateAccessory = (vid, aid, key, value) => {
    const vessel = editData.vessels.find(v => v.id === vid);
    if (!vessel) return;
    const accs = vessel.accessories.map(a => {
      if (a.id !== aid) return a;
      const updated = { ...a, [key]: value };
      if (['qty', 'quotePrice'].includes(key)) {
        updated.totalPrice = (updated.qty || 0) * (updated.quotePrice || 0);
      }
      return updated;
    });
    updateVessel(vid, 'accessories', accs);
  };

  // 合同管理
  const addContract = () => {
    const newContract = { id: genId('C'), name: '' };
    updateEditData('contracts', [...(editData.contracts || []), newContract]);
  };
  const removeContract = (cid) => updateEditData('contracts', editData.contracts.filter(c => c.id !== cid));
  const updateContract = (cid, key, value) => {
    updateEditData('contracts', editData.contracts.map(c => c.id === cid ? { ...c, [key]: value } : c));
  };

  return (
    <div>
      {/* 搜索区 */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>客户单位</span>
            <Input placeholder="请输入" value={customerFilter} onChange={e => setCustomerFilter(e.target.value)} style={{ width: 160 }} allowClear />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>施工方式</span>
            <Select placeholder="全部" value={methodFilter} onChange={setMethodFilter} style={{ width: 140 }} allowClear>
              <Select.Option value="航易安装">航易安装</Select.Option>
              <Select.Option value="客户自装">客户自装</Select.Option>
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 50 }}>状态</span>
            <Select placeholder="全部" value={statusFilter} onChange={setStatusFilter} style={{ width: 160 }} allowClear>
              {STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>更新时间</span>
            <RangePicker value={dateRange} onChange={setDateRange} style={{ width: 240 }} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            <Button type="primary" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={() => { setCustomerFilter(''); setMethodFilter(''); setStatusFilter(''); setDateRange(null); }}>重置</Button>
          </div>
        </div>
      </Card>

      {/* 操作按钮 + 表格 */}
      <Card>
        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <Button type="primary" icon={<PlusOutlined />} onClick={() => openEdit(null)}>+整套销售</Button>
          <Button type="primary" icon={<PlusOutlined />} style={{ background: '#722ed1', borderColor: '#722ed1' }}>+组件或服务销售</Button>
        </div>
        <Table columns={columns} dataSource={filtered} rowKey="id" pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }} scroll={{ x: 1400 }} />
      </Card>

      {/* 编辑/查看弹窗 */}
      {editData && <Modal title={isView ? `船舶智能监控系统及服务报价单（查看）` : `船舶智能监控系统及服务报价单`} open={editOpen} onCancel={() => setEditOpen(false)} width="95%" footer={null} styles={{ body: { maxHeight: '85vh', overflowY: 'auto' } }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <span style={{ fontSize: 14, color: '#666' }}>编号：{editData.quotationNo}</span>
        </div>

        <div style={{ display: 'flex', gap: 20 }}>
          {/* 左栏 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* 项目信息 */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingLeft: 8, borderLeft: '3px solid #1677ff' }}>项目信息</div>
              <Form form={editForm} layout="vertical" disabled={isView}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 20px' }}>
                  <Form.Item name="projectName" label="项目名称"><Input placeholder="请输入" /></Form.Item>
                  <Form.Item name="customerContact" label="客户联系人"><Input placeholder="请输入" /></Form.Item>
                  <Form.Item name="salesCompany" label="销售公司"><Select><Select.Option value="广州航易科技">广州航易科技</Select.Option></Select></Form.Item>
                  <Form.Item name="customerCompany" label="客户公司"><Select placeholder="请选择"><Select.Option value="中远海运">中远海运</Select.Option><Select.Option value="中交三航">中交三航</Select.Option></Select></Form.Item>
                  <Form.Item name="customerPhone" label="客户联系电话"><Input placeholder="请输入" /></Form.Item>
                  <Form.Item name="installMethod" label="*安装方式"><Select><Select.Option value="航易安装">航易安装</Select.Option><Select.Option value="客户自装">客户自装</Select.Option></Select></Form.Item>
                </div>
              </Form>
            </div>

            {/* 船舶信息 */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingLeft: 8, borderLeft: '3px solid #1677ff' }}>船舶信息</div>
              {(editData.vessels || []).map((vessel, vIdx) => (
                <Card key={vessel.id} size="small" style={{ marginBottom: 16 }} title={
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span><Tag color="blue">{vIdx + 1}</Tag> {vessel.vesselName || `船舶${vIdx + 1}`}</span>
                    {!isView && <Space><Button size="small" onClick={() => duplicateVessel(vessel.id)}>复制</Button><Button size="small" danger onClick={() => removeVessel(vessel.id)}>删除</Button></Space>}
                  </div>
                } styles={{ body: { padding: '16px 20px' } }}>
                  {/* 基本信息 */}
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#555', paddingBottom: 6, borderBottom: '1px solid #f0f0f0' }}>基本信息</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px 24px' }}>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>*船舶名称</div><Input value={vessel.vesselName} onChange={e => updateVessel(vessel.id, 'vesselName', e.target.value)} disabled={isView} /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>*船舶类型</div><Select value={vessel.vesselType} onChange={val => updateVessel(vessel.id, 'vesselType', val)} disabled={isView} style={{ width: '100%' }}><Select.Option value="客船">客船</Select.Option><Select.Option value="货船">货船</Select.Option><Select.Option value="危化品船">危化品船</Select.Option></Select></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>*航区</div><Input value={vessel.route} onChange={e => updateVessel(vessel.id, 'route', e.target.value)} disabled={isView} /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>总吨</div><Input value={vessel.grossTonnage} onChange={e => updateVessel(vessel.id, 'grossTonnage', e.target.value)} disabled={isView} /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>船长</div><Input value={vessel.length} onChange={e => updateVessel(vessel.id, 'length', e.target.value)} disabled={isView} addonAfter="米" /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>船宽</div><Input value={vessel.width} onChange={e => updateVessel(vessel.id, 'width', e.target.value)} disabled={isView} addonAfter="米" /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>型深</div><Input value={vessel.depth} onChange={e => updateVessel(vessel.id, 'depth', e.target.value)} disabled={isView} addonAfter="米" /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>客位数</div><Input value={vessel.passengerSeats} onChange={e => updateVessel(vessel.id, 'passengerSeats', e.target.value)} disabled={isView} /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>CCS标准</div><Radio.Group value={vessel.ccsStandard} onChange={e => updateVessel(vessel.id, 'ccsStandard', e.target.value)} disabled={isView} style={{ width: '100%' }}><Radio value="满足">满足</Radio><Radio value="无需满足">无需满足</Radio></Radio.Group></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>安装地点</div><Input value={vessel.installLocation} onChange={e => updateVessel(vessel.id, 'installLocation', e.target.value)} disabled={isView} /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>安装环境</div><Select value={vessel.installEnv} onChange={val => updateVessel(vessel.id, 'installEnv', val)} disabled={isView} placeholder="请选择" style={{ width: '100%' }}><Select.Option value="船厂">船厂</Select.Option><Select.Option value="码头">码头</Select.Option><Select.Option value="锚地">锚地</Select.Option><Select.Option value="其它">其它</Select.Option></Select></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>船东指定要求</div><Input value={vessel.ownerRequirement} onChange={e => updateVessel(vessel.id, 'ownerRequirement', e.target.value)} disabled={isView} /></div>
                    </div>
                    <div style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontSize: 12, color: '#666' }}>船舶图纸</span>
                      <Button size="small" icon={<UploadOutlined />} disabled={isView}>上传文件</Button>
                    </div>
                  </div>

                  {/* 产品信息 */}
                  <div style={{ marginBottom: 20 }}>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#555', paddingBottom: 6, borderBottom: '1px solid #f0f0f0' }}>产品信息</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px 24px', marginBottom: 16 }}>
                      <div>
                        <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>*产品名称</div>
                        <div style={{ position: 'relative' }}>
                          <Input
                            value={vessel.productName}
                            readOnly
                            placeholder="点击选择报价模板"
                            style={{ width: '100%', cursor: isView ? 'default' : 'pointer', paddingRight: 32 }}
                            onClick={() => !isView && openTemplateModal(vessel.id)}
                            disabled={isView}
                          />
                          {!isView && <AppstoreOutlined onClick={() => openTemplateModal(vessel.id)} style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', color: '#1677ff', cursor: 'pointer', fontSize: 16 }} />}
                        </div>
                      </div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>*年费金额</div><Input value={vessel.annualFee} onChange={e => updateVessel(vessel.id, 'annualFee', e.target.value)} disabled={isView} placeholder="请输入年费" addonAfter="元/年" /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>年费说明</div><Input value={vessel.annualFeeDesc} onChange={e => updateVessel(vessel.id, 'annualFeeDesc', e.target.value)} disabled={isView} /></div>
                    </div>

                    {/* 配件明细表 */}
                    <Table size="small" pagination={false} dataSource={vessel.accessories || []} rowKey="id"
                      columns={[
                        { title: '配件名称', dataIndex: 'name', width: 120 },
                        { title: '配件编码', dataIndex: 'materialCode', width: 100, render: v => v || '-' },
                        { title: '型号规格', dataIndex: 'config', width: 140, render: (_, r) => r.config || '-' },
                        { title: '厂家简称', dataIndex: 'manufacturer', width: 90, render: (_, r) => r.manufacturer || '-' },
                        { title: '出厂价', dataIndex: 'factoryPrice', width: 80, align: 'right', render: v => v || '-' },
                        { title: '销售指导价', dataIndex: 'guidePrice', width: 90, align: 'right', render: v => v || '-' },
                        { title: '本项目报价单价', width: 120, align: 'right', render: (_, r) => isView ? r.quotePrice : <InputNumber size="small" min={r.factoryPrice || 0} value={r.quotePrice} style={{ width: 100 }} onChange={val => updateAccessory(vessel.id, r.id, 'quotePrice', val)} /> },
                        { title: '数量', dataIndex: 'qty', width: 60, align: 'center', render: (_, r) => isView ? r.qty : <InputNumber size="small" min={1} value={r.qty} style={{ width: 60 }} onChange={val => updateAccessory(vessel.id, r.id, 'qty', val)} /> },
                        { title: '总价', dataIndex: 'totalPrice', width: 90, align: 'right', render: v => v || 0 },
                        { title: '备注', dataIndex: 'remark', width: 120, render: (_, r) => isView ? r.remark : <Input size="small" value={r.remark} onChange={e => updateAccessory(vessel.id, r.id, 'remark', e.target.value)} /> },
                        { title: '操作', width: 60, render: (_, r) => (!isView && !r?.isKit) ? <Button type="link" size="small" danger onClick={() => removeAccessory(vessel.id, r.id)}>删除</Button> : null },
                      ].filter(Boolean)}
                    />
                    {!isView && <Button size="small" type="dashed" icon={<PlusOutlined />} style={{ marginTop: 8 }} onClick={() => openOptionalModal(vessel.id)}>增配</Button>}
                  </div>

                  {/* 施工费用 */}
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#555', paddingBottom: 6, borderBottom: '1px solid #f0f0f0' }}>施工费用</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '14px 24px' }}>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>安装费</div><Input value={vessel.installFee} onChange={e => updateVessel(vessel.id, 'installFee', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>耗材费</div><Input value={vessel.materialFee} onChange={e => updateVessel(vessel.id, 'materialFee', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" /></div>
                      <div><div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>图纸送审费</div><Input value={vessel.drawingFee} onChange={e => updateVessel(vessel.id, 'drawingFee', e.target.value)} disabled={isView} placeholder="由安装人员评估补充" /></div>
                    </div>
                  </div>
                </Card>
              ))}
              {!isView && <Button type="dashed" block icon={<PlusOutlined />} onClick={addVessel}>+添加船舶</Button>}
            </div>
          </div>

          {/* 右栏 */}
          <div style={{ width: 320, flexShrink: 0 }}>
            {/* 项目合同 */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 14, fontWeight: 600 }}>项目合同</span>
                {!isView && <Button size="small" type="primary" icon={<PlusOutlined />} onClick={addContract}>+创建</Button>}
              </div>
              {(editData.contracts || []).map(c => (
                <div key={c.id} style={{ padding: '8px 12px', background: '#fafafa', borderRadius: 6, marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <input type="checkbox" checked readOnly />
                    {isView ? <span>{c.name}</span> : <Input size="small" value={c.name} onChange={e => updateContract(c.id, 'name', e.target.value)} style={{ width: 200 }} />}
                  </div>
                  {!isView && <Space size={4}><Button type="link" size="small">编辑</Button><Button type="link" size="small">下载</Button><Button type="link" size="small" danger onClick={() => removeContract(c.id)}>删除</Button></Space>}
                </div>
              ))}
              {(editData.contracts || []).length === 0 && <div style={{ color: '#bbb', textAlign: 'center', padding: 12 }}>暂无合同</div>}
            </div>

            {/* 报价单费用汇总 */}
            <Card style={{ marginBottom: 16 }} styles={{ body: { padding: 16 } }}>
              <div style={{ background: '#1677ff', color: '#fff', textAlign: 'center', padding: '10px 0', borderRadius: 6, marginBottom: 16, fontSize: 16, fontWeight: 600 }}>报价单费用汇总</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>船舶数量：</span><span>{(editData.vessels || []).length} 艘</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>设备费用：</span><span>{editData.totalEquipment} 元</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>安装费用：</span><span>{editData.totalInstall || '待评估'} {editData.totalInstall ? '元' : ''}</span></div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}><span>耗材费用：</span><span>{editData.totalMaterial || '待评估'} {editData.totalMaterial ? '元' : ''}</span></div>
              <Divider style={{ margin: '12px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span>优惠折扣：</span>
                {isView ? <span>{editData.discount}折</span> : <Select size="small" value={editData.discount} onChange={val => updateEditData('discount', val)} style={{ width: 100 }}>
                  {[10, 9, 8, 7, 6, 5].map(d => <Select.Option key={d} value={d}>{d}折</Select.Option>)}
                </Select>}
              </div>
              <div style={{ background: '#f0f5ff', padding: 12, borderRadius: 6, marginBottom: 12 }}>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>总报价：设备费+安装费+耗材费</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#1677ff', textAlign: 'right' }}>{editData.totalPrice} 元</div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span>业务费用</span>
                {isView ? <span>{editData.businessFee} 元</span> : <InputNumber size="small" value={editData.businessFee} onChange={val => updateEditData('businessFee', val || 0)} style={{ width: 100 }} />}
              </div>
              <div style={{ fontSize: 11, color: '#999', marginBottom: 12 }}>注：业务费用不对外显示，仅公司两位领导审批时可见。</div>
              <div style={{ background: '#f6ffed', padding: 12, borderRadius: 6 }}>
                <div style={{ fontSize: 12, color: '#666', marginBottom: 4 }}>实际售价：设备费+安装费+耗材费</div>
                <div style={{ fontSize: 24, fontWeight: 700, color: '#52c41a', textAlign: 'right' }}>{editData.actualPrice} 元</div>
              </div>
            </Card>

            {/* 操作按钮 */}
            {!isView && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <Button type="primary" block size="large" onClick={handleSubmitCountersign}>提交施工部门会签</Button>
                <Button block size="large" style={{ background: '#52c41a', borderColor: '#52c41a', color: '#fff' }} onClick={handleSaveDraft}>保存草稿</Button>
                <Button block size="large" onClick={handleSubmitApproval}>直接提交公司领导审批</Button>
              </div>
            )}
          </div>
        </div>
      </Modal>}

      {/* 报价模板选择弹窗 */}
      <Modal
        title="选择报价模板"
        open={templateModalOpen}
        onOk={confirmSelectTemplate}
        onCancel={() => setTemplateModalOpen(false)}
        width={900}
        okText="确认选择"
        cancelText="取消"
      >
        <div style={{ marginBottom: 12, display: 'flex', gap: 8 }}>
          <Input
            placeholder="搜索模板名称/类别"
            value={templateSearch}
            onChange={e => setTemplateSearch(e.target.value)}
            style={{ width: 240 }}
            allowClear
          />
        </div>
        <Table
          rowSelection={{
            type: 'radio',
            selectedRowKeys: templateSelectedKey ? [templateSelectedKey] : [],
            onChange: (keys) => setTemplateSelectedKey(keys[0] || ''),
          }}
          columns={[
            { title: '序号', width: 60, render: (_, __, i) => i + 1 },
            { title: '模板名称', dataIndex: 'name', width: 180 },
            { title: '报价模板类别', dataIndex: 'templateCategory', width: 120, render: v => v || '-' },
            { title: '产品分类', dataIndex: 'category', width: 130 },
            { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color={v === '启用' ? 'green' : 'red'}>{v}</Tag> },
          ]}
          dataSource={filteredTemplates}
          rowKey="id"
          pagination={{ pageSize: 8 }}
          scroll={{ x: 700 }}
        />
      </Modal>

      {/* 增配弹窗 */}
      <Modal
        title="选择可选购设备"
        open={optionalModalOpen}
        onOk={confirmOptional}
        onCancel={() => setOptionalModalOpen(false)}
        width={900}
        okText="确认添加"
        cancelText="取消"
      >
        <Table
          rowSelection={{
            type: 'checkbox',
            selectedRowKeys: optionalSelectedKeys,
            onChange: (keys) => setOptionalSelectedKeys(keys),
          }}
          columns={[
            { title: '配件名称', dataIndex: 'materialName', width: 160 },
            { title: '配件编码', dataIndex: 'materialCode', width: 110 },
            { title: '型号规格', dataIndex: 'model', width: 140 },
            { title: '厂家简称', dataIndex: 'manufacturer', width: 100 },
            { title: '出厂价', dataIndex: 'factoryPrice', width: 90, align: 'right', render: v => v || '-' },
            { title: '销售指导价', dataIndex: 'guidePrice', width: 100, align: 'right', render: v => v || '-' },
          ]}
          dataSource={optionalItems}
          rowKey="id"
          pagination={{ pageSize: 8 }}
          scroll={{ x: 800 }}
        />
      </Modal>
    </div>
  );
}
