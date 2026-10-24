import { useState, useEffect } from 'react';
import { Modal, Input, Select, Button, InputNumber, Space, Upload, message } from 'antd';
import { UploadOutlined, FileTextOutlined, DeleteOutlined, DownloadOutlined } from '@ant-design/icons';
import { genId } from '../data/mockData';
import dayjs from 'dayjs';
import { buildContractText9, buildAttachment1Html, exportContractDocx } from '../utils/contractUtils';

// 下拉选项（与 SalesApply 保持一致的公司口径）
const SALES_COMPANIES = ['广州市航易信息科技有限公司', '广州航易科技', '贵港公司'];
const CONTRACT_FORMATS = ['航易起草', '客户提供'];

// 新建一份合同草稿
function newContract(defaultCustomer, defaultSalesCompany) {
  return {
    id: genId('C'),
    name: '',
    format: '航易起草',
    contractNo: `CGY-01-${dayjs().format('YYYYMMDD')}${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
    customerName: defaultCustomer || '',
    salesCompany: defaultSalesCompany || SALES_COMPANIES[1],
    salesperson: '',
    totalAmount: 0,
    payments: [
      { id: genId('P'), condition: '合同生效后', days: 7, ratio: 30 },
      { id: genId('P'), condition: '系统安装完毕，甲方验收合格', days: 7, ratio: 70 },
    ],
    contractText: '',
    textTouched: false,
    attachments: [],
  };
}

const templateOf = (f) => (f.format === '航易起草' ? '船舶智能监控系统销售及服务合同模板' : '客户提供合同模板');

export default function ContractFormModal({ open, initial, defaultCustomer, defaultSalesCompany, quotationStatus, onClose, onSave, onSubmit }) {
  const [form, setForm] = useState(null);
  const [textEditing, setTextEditing] = useState(false);

  // 打开时初始化：编辑则克隆，新建则生成草稿
  useEffect(() => {
    if (!open) return;
    const base = initial ? JSON.parse(JSON.stringify(initial)) : newContract(defaultCustomer, defaultSalesCompany);
    if (!base.contractText) base.contractText = buildContractText9(base);
    if (!Array.isArray(base.attachments)) base.attachments = [];
    setForm(base);
    setTextEditing(false);
  }, [open, initial]);

  // 字段变化且用户未手动改过文本时，自动重算合同文本
  // 注意：此 Hook 必须位于下方提前 return 之前，否则渲染间 Hook 数量不一致会触发
  // "Rendered more hooks than during the previous render" 错误，导致整页白屏
  useEffect(() => {
    if (!open || !form || form.textTouched) return;
    const text = buildContractText9(form);
    if (text !== form.contractText) setForm(prev => ({ ...prev, contractText: text }));
  }, [open, form?.customerName, form?.salesCompany, form?.name, form?.totalAmount, form?.payments, form?.installMethod, form?.warrantyMonths]);

  if (!open || !form) return null;

  // 场景分流：合同审批中/已通过→只读；报价已通过（补签）→可独立提交；报价草稿/已驳回（联合）→仅保存随报价送审
  const contractStatus = form.status || '草稿';
  const readOnly = ['审批中', '已通过'].includes(contractStatus);
  const canSubmit = !readOnly && quotationStatus === '已通过';
  const isJoint = !readOnly && ['草稿', '已驳回'].includes(quotationStatus);

  const upd = (key, value) => setForm(prev => ({ ...prev, [key]: value }));
  const addAttachment = (file) =>
    setForm(prev => ({ ...prev, attachments: [...(prev.attachments || []), { id: genId('F'), name: file.name }] }));
  const delAttachment = (fid) =>
    setForm(prev => ({ ...prev, attachments: (prev.attachments || []).filter(a => a.id !== fid) }));

  const handleSave = () => {
    if (!form.name) { message.warning('请填写合同名称'); return; }
    onSave({ ...form, template: templateOf(form) });
    if (isJoint) message.info('合同已保存，将随报价单一并提交审批');
    onClose();
  };

  // 保存并提交审批（仅补签场景：报价单已通过）
  const handleSubmit = () => {
    if (!form.name) { message.warning('请填写合同名称'); return; }
    onSubmit({ ...form, template: templateOf(form) });
    onClose();
  };

  // 下载合同：按弹窗当前内容（含未保存修改）导出；客户提供→附件说明 txt
  const handleDownload = async () => {
    if (form.format === '客户提供') {
      const content = `${form.name || '合同'}\n\n合同格式：客户提供\n客户提供附件：${(form.attachments || []).map(a => a.name).join('、') || '（未上传）'}\n\n说明：附件为客户提供的原始文件，请在合同归档处查看原件。`;
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = `${form.name || '合同'}-附件说明.txt`; a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const ok = await exportContractDocx({ ...form, contractText: form.contractText || buildContractText9(form) });
    message.success(ok ? '合同已导出为 Word' : 'Word 导出异常，已降级导出 HTML');
  };

  return (
    <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>{readOnly ? '查看合同' : initial ? '编辑合同' : '新增合同'}<span style={{ fontSize: 13, fontWeight: 400, color: 'rgba(0,0,0,0.45)', marginLeft: 12 }}>合同编号：{form.contractNo}</span></span>} open={open} onCancel={onClose} width={1200}
      footer={[<Button key="cancel" onClick={onClose}>取消</Button>, <Button key="download" icon={<DownloadOutlined />} onClick={handleDownload}>下载合同</Button>,
        ...(!readOnly ? [<Button key="save" type={canSubmit ? 'default' : 'primary'} onClick={handleSave}>保存</Button>] : []),
        ...(canSubmit ? [<Button key="submit" type="primary" onClick={handleSubmit}>{contractStatus === '已驳回' ? '保存并重新提交' : '保存并提交审批'}</Button>] : []),
      ]}
      styles={{ body: { maxHeight: '82vh', overflowY: 'auto', padding: '16px 24px' } }}>
      {/* 基本信息 */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px 24px', marginBottom: 12 }}>
        <div><label style={lbl}><span style={{ color: 'red' }}>*</span>合同格式：</label>
          <Select size="small" style={field} value={form.format} disabled={readOnly} onChange={v => upd('format', v)}>{CONTRACT_FORMATS.map(f => <Select.Option key={f} value={f}>{f}</Select.Option>)}</Select></div>
        <div><label style={lbl}><span style={{ color: 'red' }}>*</span>合同名称：</label>
          <Input size="small" style={field} value={form.name} disabled={readOnly} placeholder="请输入" onChange={e => upd('name', e.target.value)} /></div>
        <div><label style={lbl}>合同总金额：</label>
          <Space size={4}><InputNumber size="small" min={0} style={{ width: 140 }} value={form.totalAmount} disabled={readOnly} onChange={v => upd('totalAmount', v || 0)} placeholder="请输入" /><span style={{ fontSize: 12 }}>元</span></Space></div>
      </div>

      {/* 合同文本（航易起草）/ 合同附件（客户提供） */}
      {form.format === '客户提供' ? (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <label style={{ ...lbl, flexShrink: 0, paddingTop: 6 }}>合同附件：</label>
          <div style={{ flex: 1, border: '1px solid #e5e8ee', borderRadius: 4, padding: 16, background: '#fff' }}>
            <Space size={8}>
              <Upload beforeUpload={(file) => { addAttachment(file); return false; }} showUploadList={false} multiple disabled={readOnly}>
                <Button size="small" type="primary" icon={<UploadOutlined />} disabled={readOnly}>上传文件</Button>
              </Upload>
              <span style={{ fontSize: 12, color: '#bbb' }}>支持上传多个文件（Word / PDF 等）</span>
            </Space>
            <div style={{ marginTop: 12 }}>
              {(form.attachments || []).length === 0
                ? <div style={{ color: '#bbb', fontSize: 13 }}>暂未上传附件</div>
                : (form.attachments || []).map(a => (
                    <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', background: '#f5f6f8', borderRadius: 6, marginBottom: 6 }}>
                      <FileTextOutlined style={{ color: '#1677ff' }} />
                      <span style={{ fontSize: 13, flex: 1 }}>{a.name}</span>
                      {!readOnly && <Button type="link" size="small" danger icon={<DeleteOutlined />} style={{ padding: 0 }} onClick={() => delAttachment(a.id)}>删除</Button>}
                    </div>
                  ))}
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <label style={{ ...lbl, flexShrink: 0, paddingTop: 6 }}>合同文档：</label>
          {/* 合同正文与附件1合并在同一个框内，随弹窗内容统一向下滚动 */}
          <div style={{ flex: 1, border: '1px solid #e5e8ee', borderRadius: 4, padding: 16, background: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
              <span style={{ fontSize: 13, fontWeight: 600 }}>合同正文</span>
              {!readOnly && (
              <Space size={8}>
                <Button size="small" type="primary" onClick={() => setTextEditing(true)}>编辑合同</Button>
                <Button size="small" type="primary" onClick={() => { setTextEditing(false); upd('textTouched', true); message.success('合同文本已保存'); }}>保存</Button>
              </Space>
              )}
            </div>
            {textEditing
              ? <Input.TextArea autoSize={{ minRows: 24 }} value={form.contractText} onChange={e => upd('contractText', e.target.value)} style={{ fontSize: 13, lineHeight: 1.9 }} />
              : <div style={{ whiteSpace: 'pre-wrap', fontSize: 13, lineHeight: 1.9 }}>
                  <div style={{ textAlign: 'center', fontSize: 16, fontWeight: 600, marginBottom: 12 }}>{form.name || '船舶智能监控系统销售及服务合同'}</div>
                  {form.contractText}
                </div>}
            {form.snapshot && (
              <>
                <div style={{ borderTop: '1px dashed #d9d9d9', margin: '16px 0' }} />
                <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>附件1</div>
                <div dangerouslySetInnerHTML={{ __html: buildAttachment1Html(form.snapshot) }} />
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

const lbl = { fontSize: 13, color: 'rgba(0,0,0,0.88)', marginRight: 6 };
const field = { width: 200 };
