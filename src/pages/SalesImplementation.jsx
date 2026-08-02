import { useState } from 'react';
import { Table, Card, Input, Button, Modal, Select, Tabs, message, Tag, Checkbox, DatePicker, Collapse } from 'antd';
import { PlusOutlined, EditOutlined, StopOutlined, FileTextOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const VESSEL_TYPES = ['供（加）油船', '货船', '客渡船', '危化品船', '拖轮', '其他'];
const PRODUCT_TYPES = ['智能监控-初级版(江船)', '智能监控-基础版(江船)', '智能监控-专业版(海船)', '智能监控-专业版(危化品船)'];
const ACCEPT_METHODS = ['后台验收', '现场验收'];
const INSTALL_METHODS = ['客户自装', '我方安装'];
const PLATFORMS = ['不接入', '全国客船平台', '全国危险品船平台', '海关总署平台', '广东省重点船舶系统'];

export default function SalesImplementation() {
  const [activeTab, setActiveTab] = useState('pending');
  const [list, setList] = useState(getData('salesImplementations') || []);
  const [expandedKeys, setExpandedKeys] = useState([]);

  const save = (d) => { setList(d); setData('salesImplementations', d); };

  const filteredList = list.filter(r => {
    if (activeTab === 'pending') return r.status === '待处理';
    if (activeTab === 'approving') return r.status === '待审批';
    return ['已通过', '已驳回', '已处理'].includes(r.status);
  });

  const statusTag = (st) => {
    if (st === '待审批') return <Tag color="processing">审批中</Tag>;
    if (st === '已通过') return <Tag color="success">已通过</Tag>;
    if (st === '已驳回') return <Tag color="error">已驳回</Tag>;
    return <Tag>{st === '已处理' ? '已处理' : '待处理'}</Tag>;
  };

  // 新增/编辑弹窗
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [formData, setFormData] = useState({});
  const [vessels, setVessels] = useState([]);

  // 由报价单创建（选择弹窗）
  const [quotePickOpen, setQuotePickOpen] = useState(false);
  const [pickQuoteId, setPickQuoteId] = useState(null);
  const [pickVesselIds, setPickVesselIds] = useState([]);
  // 已通过状态的报价单（可实施）
  const approvedQuotations = (getData('salesQuotations') || []).filter(q => q.status === '已通过');
  const pickQuote = approvedQuotations.find(q => q.id === pickQuoteId);
  // 已实施船舶名集合（用于标记船舶实施状态）
  const implementedNames = new Set((list || []).flatMap(r => (r.vessels || []).map(v => v.vesselName)));

  // 项目/客户/销售公司下拉选项（含已通过报价单带出的值）
  const projectOptions = [...new Set(['货舱视频监控监控系统-珠电', '综合AI监控', ...approvedQuotations.map(q => q.projectName).filter(Boolean)])];
  const companyOptions = [...new Set(['广州市航易信息科技有限公司', '珠海市美丰船务有限公司', '威海市圣海航运有限公司', ...approvedQuotations.map(q => q.customerName || q.customerCompany).filter(Boolean)])];
  const salesCompanyOptions = [...new Set(['广州市航易信息科技有限公司', ...approvedQuotations.map(q => q.salesCompany).filter(Boolean)])];

  const openQuotePick = () => {
    setPickQuoteId(approvedQuotations.length ? approvedQuotations[0].id : null);
    setPickVesselIds([]);
    setQuotePickOpen(true);
  };

  // 确认：把报价单选中船舶的信息带入实施单（支持多选）
  const confirmQuotePick = () => {
    if (!pickQuote || !pickVesselIds.length) { message.warning('请选择船舶'); return; }
    const selected = pickQuote.vessels.filter(v => pickVesselIds.includes(v.id));
    if (!selected.length) return;
    let totalSale = 0;
    const newVessels = selected.map(v => {
      const equipText = (v.accessories || []).map(a => `${a.name}×${a.qty || 1}`).join('；');
      // 该船报价合计（未打折总额 × 折扣）
      const vesselQuote = (v.accessories || []).reduce((s, a) => s + (a.totalPrice || 0), 0)
        + (parseFloat(v.installFee) || 0) + (parseFloat(v.materialFee) || 0);
      const saleAmt = Math.round(vesselQuote * (pickQuote.discount || 10)) / 10;
      totalSale += saleAmt;
      return {
        id: genId('V'),
        vesselName: v.vesselName || '',
        vesselType: v.vesselType || '',
        productType: v.productName || '',
        equipmentConfig: equipText,
        contact: '', contactPhone: '',
        annualFee: v.annualFee || '',
        annualFeeDesc: v.annualFeeDesc || '',
        annualFeeStart: '', annualFeeEnd: '',
        mmsi: '', platforms: [], mailAddress: '',
      };
    });
    setVessels(newVessels);
    setFormData(fd => ({
      ...fd,
      projectName: pickQuote.projectName || fd.projectName,
      companyName: pickQuote.customerName || pickQuote.customerCompany || fd.companyName,
      salesCompany: pickQuote.salesCompany || fd.salesCompany,
      product: newVessels[0].productType || fd.product,
      salesAmount: totalSale,
      applicant: pickQuote.updater || fd.applicant,
      quotationId: pickQuote.id,
      quotationNo: pickQuote.quotationNo,
    }));
    setQuotePickOpen(false);
    message.success(`已从报价单带入 ${newVessels.length} 条船舶`);
  };

  const openAddModal = () => {
    setEditingRecord(null);
    setFormData({ salesCompany: '广州市航易信息科技有限公司' });
    setVessels([{ id: genId('V'), vesselName: '', vesselType: '', productType: '', equipmentConfig: '', contact: '', contactPhone: '', annualFee: '', annualFeeDesc: '', annualFeeStart: '', annualFeeEnd: '', mmsi: '', platforms: [], mailAddress: '' }]);
    setModalOpen(true);
  };

  const openEditModal = (record) => {
    setEditingRecord(record);
    setFormData({
      projectName: record.projectName, companyName: record.companyName, product: record.product,
      salesAmount: record.salesAmount, acceptMethod: record.acceptMethod, installMethod: record.installMethod,
      remark: record.remark, salesCompany: record.salesCompany || '广州市航易信息科技有限公司',
      applicant: record.applicant || '',
      deviceManager: record.deviceManager, constructionPlanner: record.constructionPlanner,
      constructionManager: record.constructionManager, systemConfigManager: record.systemConfigManager,
      deliveryManager: record.deliveryManager,
    });
    setVessels(record.vessels || []);
    setModalOpen(true);
  };

  const handleFormChange = (key, value) => setFormData({ ...formData, [key]: value });

  const addVessel = () => {
    setVessels([...vessels, { id: genId('V'), vesselName: '', vesselType: '', productType: '', equipmentConfig: '', contact: '', contactPhone: '', annualFee: '', annualFeeDesc: '', annualFeeStart: '', annualFeeEnd: '', mmsi: '', platforms: [], mailAddress: '' }]);
  };

  const removeVessel = (id) => setVessels(vessels.filter(v => v.id !== id));
  const duplicateVessel = (id) => {
    const v = vessels.find(x => x.id === id);
    if (v) setVessels([...vessels, { ...v, id: genId('V') }]);
  };
  const updateVessel = (id, key, value) => setVessels(vessels.map(v => v.id === id ? { ...v, [key]: value } : v));

  const handleSave = (submit) => {
    if (!formData.projectName || !formData.companyName) { message.warning('请填写项目名称和客户公司'); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const record = {
      id: editingRecord ? editingRecord.id : genId('SI'),
      ...formData, status: submit ? '待审批' : '待处理', stage: submit ? '实施中' : '草稿',
      createTime: editingRecord ? editingRecord.createTime : now,
      vessels,
    };
    if (editingRecord) {
      save(list.map(r => r.id === editingRecord.id ? record : r));
    } else {
      save([...list, record]);
    }
    if (submit) {
      // 写入审批池（销售实施审批），先取消该单旧待办
      const approvals = getData('approvalPool') || [];
      const rest = approvals.filter(a => !(a.bizId === record.id && a.bizType === '销售实施审批' && a.status === '待审批'));
      const newApproval = {
        id: genId('AP'),
        approvalNo: 'SP' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
        bizType: '销售实施审批',
        bizId: record.id,
        summary: `${record.projectName || '未命名项目'}-${record.companyName || '未知客户'}`,
        applicant: record.applicant || '当前用户',
        submitTime: now,
        status: '待审批',
        approver: '', approveTime: '', approveRemark: '',
      };
      setData('approvalPool', [...rest, newApproval]);
      message.success('已提交，进入审批池审批');
    } else {
      message.success('草稿已保存');
    }
    setModalOpen(false);
  };

  const handleTerminate = (record, type) => {
    const terminated = type === 'full' ? '整单终止' : '部分终止';
    save(list.map(r => r.id === record.id ? { ...r, stage: terminated, status: '已处理' } : r));
    // 终止后取消该单全部提成
    const commissions = getData('commissionRecords') || [];
    setData('commissionRecords', commissions.map(c => c.implementationId === record.id && c.status !== '已取消' ? { ...c, status: '已取消' } : c));
    message.success(type === 'full' ? '整单已终止，对应提成已取消' : '部分已终止，对应提成已取消');
  };

  const toggleExpand = (id) => {
    setExpandedKeys(expandedKeys.includes(id) ? expandedKeys.filter(k => k !== id) : [...expandedKeys, id]);
  };

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'pending', label: <span>待处理 <Tag color="blue">{list.filter(r => r.status === '待处理').length}</Tag></span> },
        { key: 'approving', label: <span>审批中 <Tag color="orange">{list.filter(r => r.status === '待审批').length}</Tag></span> },
        { key: 'processed', label: <span>已处理 <Tag color="green">{list.filter(r => ['已通过', '已驳回', '已处理'].includes(r.status)).length}</Tag></span> },
      ]} />

      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>新增项目实施</Button>
      </div>

      {/* 卡片列表 */}
      {filteredList.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 48, color: '#bbb' }}>暂无数据</div>
      ) : filteredList.map(record => {
        const isExpanded = expandedKeys.includes(record.id);
        return (
          <div key={record.id} style={{ marginBottom: 16, border: '1px solid #e8e8e8', borderRadius: 8, overflow: 'hidden' }}>
            {/* 卡片头部 */}
            <div style={{ background: '#e6f0ff', padding: '12px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }} onClick={() => toggleExpand(record.id)}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{record.projectName} \ {record.companyName}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 24 }}>
                <span style={{ fontSize: 13, color: '#666' }}>发起时间：{record.createTime}</span>
                <span style={{ fontSize: 13, color: '#666' }}>船舶数量：{record.vessels?.length || 0}</span>
                <span style={{ fontSize: 13, color: '#666' }}>实施阶段：{record.stage}</span>
                <span>{statusTag(record.status)}</span>
                <div style={{ display: 'flex', gap: 8 }} onClick={e => e.stopPropagation()}>
                  {['待处理', '已驳回'].includes(record.status) && <Button size="small" type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} icon={<EditOutlined />} onClick={() => openEditModal(record)}>编辑</Button>}
                  {!String(record.stage || '').includes('终止') && <Button size="small" danger onClick={() => handleTerminate(record, 'partial')}>部分终止</Button>}
                  {!String(record.stage || '').includes('终止') && <Button size="small" danger onClick={() => handleTerminate(record, 'full')}>整单终止</Button>}
                </div>
              </div>
            </div>

            {/* 卡片详情 */}
            {isExpanded && (
              <div style={{ padding: 0 }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <tbody>
                    <tr><td style={tdLabel}>项目名称</td><td style={tdValue}>{record.projectName}</td><td style={tdLabel}>公司名称</td><td style={tdValue}>{record.companyName}</td></tr>
                    <tr><td style={tdLabel}>所属产品</td><td style={tdValue}>{record.product || '-'}</td><td style={tdLabel}>销售金额</td><td style={tdValue}>{record.salesAmount ? `¥${Number(record.salesAmount).toFixed(2)}` : '-'}</td></tr>
                    <tr><td style={tdLabel}>发起人</td><td style={tdValue}>{record.applicant || '-'}</td><td style={tdLabel}>设备负责人</td><td style={tdValue}>{record.deviceManager || '-'}</td></tr>
                    <tr><td style={tdLabel}>施工规划负责人</td><td style={tdValue}>{record.constructionPlanner || '-'}</td><td style={tdLabel}>施工负责人</td><td style={tdValue}>{record.constructionManager || '-'}</td></tr>
                    <tr><td style={tdLabel}>系统配置负责人</td><td style={tdValue}>{record.systemConfigManager || '-'}</td><td style={tdLabel}>交付验收负责人</td><td style={tdValue}>{record.deliveryManager || '-'}</td></tr>
                    <tr><td style={tdLabel}>预计出货时间（最后批次）</td><td style={tdValue}>{record.estimatedShipTime || '-'}</td><td style={tdLabel}>施工完成时间（最后批次）</td><td style={tdValue}>{record.constructionCompleteTime || '-'}</td></tr>
                    <tr><td style={tdLabel}>交付验收时间（最后批次）</td><td style={tdValue}>{record.deliveryAcceptTime || '-'}</td><td style={tdLabel}>审批状态</td><td style={tdValue}>{statusTag(record.status)}</td></tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>
        );
      })}

      {/* 新增/编辑弹窗 */}
      <Modal title={<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginRight: 48 }}><span>新增实施申请信息</span><Button size="small" icon={<FileTextOutlined />} onClick={openQuotePick}>由报价单创建</Button></div>} open={modalOpen} onCancel={() => setModalOpen(false)} width={1000} footer={null} styles={{ body: { maxHeight: '75vh', overflowY: 'auto' } }}>
        {/* 项目基本信息 */}
        <div style={{ marginBottom: 24 }}>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 16, paddingLeft: 8, borderLeft: '3px solid #1677ff' }}>项目基本信息</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 16px' }}>
            <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 项目</label><Select placeholder="请选择项目" style={{ width: '100%' }} value={formData.projectName} onChange={v => handleFormChange('projectName', v)}>{projectOptions.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}</Select></div>
            <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 客户公司</label><Select placeholder="请选择客户公司" style={{ width: '100%' }} value={formData.companyName} onChange={v => handleFormChange('companyName', v)}>{companyOptions.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}</Select></div>
            <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 销售公司</label><Select style={{ width: '100%' }} value={formData.salesCompany} onChange={v => handleFormChange('salesCompany', v)}>{salesCompanyOptions.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}</Select></div>
            <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 销售金额</label><Input placeholder="请输入销售金额" value={formData.salesAmount} onChange={e => handleFormChange('salesAmount', e.target.value)} /></div>
            <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 发起人</label><Input placeholder="请输入发起人（提成归属人）" value={formData.applicant} onChange={e => handleFormChange('applicant', e.target.value)} /></div>
            <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 验收方式</label><Select placeholder="请选择验收方式" style={{ width: '100%' }} value={formData.acceptMethod} onChange={v => handleFormChange('acceptMethod', v)}>{ACCEPT_METHODS.map(m => <Select.Option key={m} value={m}>{m}</Select.Option>)}</Select></div>
            <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 安装方式</label><Select placeholder="请选择安装方式" style={{ width: '100%' }} value={formData.installMethod} onChange={v => handleFormChange('installMethod', v)}>{INSTALL_METHODS.map(m => <Select.Option key={m} value={m}>{m}</Select.Option>)}</Select></div>
          </div>
          <div style={{ marginTop: 12 }}><label style={formLabel}>备注</label><Input.TextArea rows={3} placeholder="请输入备注" value={formData.remark} onChange={e => handleFormChange('remark', e.target.value)} /></div>
          <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12 }}><label style={{ ...formLabel, marginBottom: 0 }}>合同</label><Button size="small">选取文件</Button></div>
        </div>

        {/* 船舶信息 */}
        <div>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 16, paddingLeft: 8, borderLeft: '3px solid #1677ff', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>船舶信息</span>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button type="primary" size="small" icon={<PlusOutlined />}>批量添加船舶</Button>
              <Button type="primary" size="small" icon={<PlusOutlined />} onClick={addVessel}>添加船舶</Button>
            </div>
          </div>

          {vessels.map((vessel, idx) => (
            <div key={vessel.id} style={{ marginBottom: 20, border: '1px solid #e8e8e8', borderRadius: 6, padding: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <span style={{ fontWeight: 500 }}>船舶{idx + 1} <span style={{ color: '#ff4d4f' }}>{vessel.vesselName || '未命名'}</span></span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Button size="small" type="primary" onClick={() => duplicateVessel(vessel.id)}>复制</Button>
                  <Button size="small" danger onClick={() => removeVessel(vessel.id)}>删除</Button>
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 16px' }}>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 船舶名称</label><Input placeholder="输入船舶名称" value={vessel.vesselName} onChange={e => updateVessel(vessel.id, 'vesselName', e.target.value)} /></div>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 船舶类型</label><Select placeholder="船舶类型" style={{ width: '100%' }} value={vessel.vesselType} onChange={val => updateVessel(vessel.id, 'vesselType', val)}>{VESSEL_TYPES.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}</Select></div>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 产品类型</label><Select placeholder="产品类型" style={{ width: '100%' }} value={vessel.productType} onChange={val => updateVessel(vessel.id, 'productType', val)}>{PRODUCT_TYPES.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}</Select></div>
              </div>
              <div style={{ marginTop: 12 }}><label style={formLabel}><span style={{ color: 'red' }}>*</span> 设备配置</label><Input.TextArea rows={2} placeholder="请输入设备配置" value={vessel.equipmentConfig} onChange={e => updateVessel(vessel.id, 'equipmentConfig', e.target.value)} /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 16px', marginTop: 12 }}>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 船舶联系人</label><Input placeholder="联系人" value={vessel.contact} onChange={e => updateVessel(vessel.id, 'contact', e.target.value)} /></div>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 船舶联系方式</label><Input placeholder="输入联系方式" value={vessel.contactPhone} onChange={e => updateVessel(vessel.id, 'contactPhone', e.target.value)} /></div>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 年费金额</label><Input placeholder="请输入年费金额" value={vessel.annualFee} onChange={e => updateVessel(vessel.id, 'annualFee', e.target.value)} /></div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 16px', marginTop: 12 }}>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 年费说明</label><Input placeholder="请输入年费说明" value={vessel.annualFeeDesc} onChange={e => updateVessel(vessel.id, 'annualFeeDesc', e.target.value)} /></div>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 年费开始时间</label><DatePicker placeholder="选择开始时间" style={{ width: '100%' }} value={vessel.annualFeeStart ? dayjs(vessel.annualFeeStart) : null} onChange={d => updateVessel(vessel.id, 'annualFeeStart', d ? d.format('YYYY-MM-DD') : '')} /></div>
                <div><label style={formLabel}><span style={{ color: 'red' }}>*</span> 年费结束时间</label><DatePicker placeholder="选择结束时间" style={{ width: '100%' }} value={vessel.annualFeeEnd ? dayjs(vessel.annualFeeEnd) : null} onChange={d => updateVessel(vessel.id, 'annualFeeEnd', d ? d.format('YYYY-MM-DD') : '')} /></div>
              </div>
              <div style={{ marginTop: 12 }}><label style={formLabel}>船舶mmsi</label><Input placeholder="请输入mmsi" value={vessel.mmsi} onChange={e => updateVessel(vessel.id, 'mmsi', e.target.value)} style={{ width: 300 }} /></div>
              <div style={{ marginTop: 12 }}>
                <label style={formLabel}><span style={{ color: 'red' }}>*</span> 接入平台</label>
                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                  {PLATFORMS.map(p => <Checkbox key={p} checked={vessel.platforms?.includes(p)} onChange={e => { const ps = e.target.checked ? [...(vessel.platforms || []), p] : (vessel.platforms || []).filter(x => x !== p); updateVessel(vessel.id, 'platforms', ps); }}>{p}</Checkbox>)}
                </div>
                {(!vessel.platforms || vessel.platforms.length === 0) && <div style={{ color: '#ff4d4f', fontSize: 12, marginTop: 4 }}>请选择接入平台</div>}
              </div>
              <div style={{ marginTop: 12 }}><label style={formLabel}>邮寄地址</label><Input.TextArea rows={2} placeholder="请输入邮寄地址" value={vessel.mailAddress} onChange={e => updateVessel(vessel.id, 'mailAddress', e.target.value)} /></div>
            </div>
          ))}
        </div>

        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setModalOpen(false)}>取消</Button>
          <Button type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={() => handleSave(false)}>保存草稿</Button>
          <Button type="primary" onClick={() => handleSave(true)}>提交</Button>
        </div>
      </Modal>

      {/* 由报价单创建：选择报价单与船舶 */}
      <Modal title="由报价单创建" open={quotePickOpen} onCancel={() => setQuotePickOpen(false)} width={900}
        footer={[
          <Button key="c" onClick={() => setQuotePickOpen(false)}>取消</Button>,
          <Button key="o" type="primary" onClick={confirmQuotePick}>确定</Button>,
        ]}>
        <div style={{ display: 'flex', gap: 20, minHeight: 320 }}>
          {/* 左侧：报价单列表 */}
          <div style={{ width: 380, flexShrink: 0, borderRight: '1px solid #f0f0f0', paddingRight: 16 }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>报价单列表</div>
            {approvedQuotations.length === 0 ? (
              <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>暂无已通过的报价单</div>
            ) : approvedQuotations.map(q => (
              <div key={q.id} onClick={() => { setPickQuoteId(q.id); setPickVesselIds([]); }}
                style={{ padding: '10px 12px', border: '1px solid ' + (pickQuoteId === q.id ? '#1677ff' : '#f0f0f0'), borderRadius: 6, marginBottom: 8, cursor: 'pointer', background: pickQuoteId === q.id ? '#e6f4ff' : '#fff' }}>
                <div style={{ fontWeight: 500, fontSize: 13 }}>{q.quotationNo || q.id}</div>
                <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>{q.customerName} - {q.projectName}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
                  <span style={{ fontSize: 12, color: '#999' }}>{q.updateTime || q.createTime || ''}</span>
                  <Tag color="green">已通过</Tag>
                </div>
              </div>
            ))}
          </div>
          {/* 右侧：船舶列表 */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>船舶列表（可多选船舶实施）</div>
            {pickQuote ? (
              <Table
                size="small" rowKey="id" pagination={false} dataSource={pickQuote.vessels || []}
                rowSelection={{
                  selectedRowKeys: pickVesselIds,
                  onChange: (ks) => setPickVesselIds(ks),
                  getCheckboxProps: (v) => ({ disabled: implementedNames.has(v.vesselName) }),
                }}
                columns={[
                  { title: '船舶名称', dataIndex: 'vesselName', width: 110 },
                  { title: '船舶类型', dataIndex: 'vesselType', width: 90 },
                  { title: '产品名称', dataIndex: 'productName', ellipsis: true },
                  { title: '实施状态', width: 90, align: 'center', render: (_, v) => implementedNames.has(v.vesselName)
                    ? <span style={{ color: '#52c41a' }}>已实施</span>
                    : <span style={{ color: '#ff4d4f' }}>未实施</span> },
                ]}
              />
            ) : (
              <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>请先选择左侧报价单</div>
            )}
          </div>
        </div>
      </Modal>
    </Card>
  );
}

const tdLabel = { border: '1px solid #f0f0f0', padding: '10px 12px', fontWeight: 500, background: '#fafafa', width: '18%', fontSize: 13, textAlign: 'right' };
const tdValue = { border: '1px solid #f0f0f0', padding: '10px 12px', fontSize: 13, width: '32%' };
const formLabel = { display: 'block', fontSize: 13, color: '#333', marginBottom: 6 };
