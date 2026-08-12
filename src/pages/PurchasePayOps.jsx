import { useState, useRef, useEffect } from 'react';
import { Modal, Button, Form, Select, InputNumber, Input, Row, Col, Upload, message } from 'antd';
import { PrinterOutlined, UploadOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

// 自动生成待入库单（打印/上传凭证后调用）
export const autoGenerateInbound = (order) => {
  const inboundList = getData('purchaseInbounds') || [];
  const prefix = 'CGRK' + dayjs().format('YYYYMMDD');
  const existCount = inboundList.filter(r => r.inboundNo && r.inboundNo.startsWith(prefix)).length;
  const inboundNo = prefix + String(existCount + 1).padStart(3, '0');
  const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
  const inbound = {
    inboundNo,
    orderNo: order.orderNo,
    demandNo: order.demandNo || '',
    requestId: order.requestId || '',
    supplierName: order.supplierName || '',
    items: (order.items || []).filter(it => !it.voided).map(item => ({
      id: genId('IR'),
      materialId: item.materialId || '',
      materialCode: item.materialCode || '',
      materialName: item.materialName || '',
      model: item.model || '',
      unitPrice: item.unitPrice || 0,
      expectedQty: item.purchaseQty || 0,
      actualQty: 0,
      inboundQty: 0,
      returnedQty: 0,
    })),
    totalInboundQty: 0,
    totalQty: 0,
    inboundDate: '',
    warehouse: '',
    handler: '',
    status: '待入库',
    creator: '当前用户',
    createTime: now,
    updateTime: now,
  };
  setData('purchaseInbounds', [...inboundList, inbound]);
  return inbound;
};

const defaultTemplate = { printTitle: '采购付款单', showTaxNo: true, showSeal: true, footerNote: '' };

/**
 * 采购付款操作组件（收进采购询价页使用）
 * mode: 'print' 打印支付证明单 | 'upload' 上传凭证 | 'template' 付款模板设置
 * order: 当前采购订单（template 模式可为 null）
 */
export default function PurchasePayOps({ order, mode, open, onClose, onPaid }) {
  const [templateSettings, setTemplateSettings] = useState(getData('paymentTemplates')[0] || defaultTemplate);
  const [tempTemplate, setTempTemplate] = useState(defaultTemplate);
  const [uploadForm, setUploadForm] = useState({ platform: '', orderNo: '', amount: 0, imageUrl: '', remark: '' });
  const printRef = useRef(null);

  const suppliers = (getData('suppliers') || []).filter(s => s.status === '正常');
  const supplier = order ? suppliers.find(s => s.name === order.supplierName) : null;

  useEffect(() => {
    if (!open) return;
    if (mode === 'upload' && order) {
      setUploadForm({ platform: '', orderNo: '', amount: (order.items || []).filter(it => !it.voided).reduce((s, it) => s + (it.subtotal || 0), 0), imageUrl: '', remark: '' });
    }
    if (mode === 'template') {
      setTempTemplate(getData('paymentTemplates')[0] || defaultTemplate);
    }
  }, [open, mode, order]);

  // 确认打印 → 纯打印功能，不改变订单状态
  const handlePrint = () => {
    const el = printRef.current;
    if (!el) return;
    const pw = window.open('', '_blank');
    pw.document.write('<html><head><title>' + templateSettings.printTitle + '</title><style>body{font-family:SimSun,serif;padding:40px}h1{text-align:center;margin-bottom:20px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #333;padding:8px 12px}th{background:#f5f5f5}</style></head><body>' + el.innerHTML + '</body></html>');
    pw.document.close(); pw.print();
    message.success('已打印');
    onClose();
  };

  // 上传凭证 → 更新订单状态 + 生成待入库单
  const handleUploadSubmit = () => {
    if (!uploadForm.platform || !uploadForm.orderNo) { message.warning('请填写电商平台和订单号'); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const orders = getData('purchaseOrders') || [];
    const updatedOrder = {
      ...order,
      paymentMethod: 'ecommerce',
      paymentInfo: { ...uploadForm, uploadTime: now },
      status: '待入库',
      updateTime: now,
    };
    setData('purchaseOrders', orders.map(o => o.orderNo !== order.orderNo ? o : updatedOrder));
    autoGenerateInbound(updatedOrder);
    message.success('凭证已上传，已生成待入库单');
    onClose();
    onPaid && onPaid();
  };

  const saveTemplateSettings = () => {
    setTemplateSettings(tempTemplate);
    setData('paymentTemplates', [tempTemplate]);
    message.success('模板已保存');
    onClose();
  };

  // ===== 打印支付证明单弹窗 =====
  if (mode === 'print') {
    return (
      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>打印支付证明单</span>} open={open} onCancel={onClose} width={800} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}>
        {order && (<>
          <div ref={printRef}>
            <h1 style={{ textAlign: 'center', marginBottom: 20 }}>{templateSettings.printTitle}</h1>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              <div><b>订单编号：</b>{order.orderNo}</div>
              <div><b>审批人：</b>____________</div>
              <div><b>供应商名称：</b>{order.supplierName}</div>
              {templateSettings.showTaxNo && <div><b>供应商税号：</b>{supplier?.taxNo || '____________'}</div>}
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', margin: '16px 0' }}>
              <thead><tr style={{ background: '#f5f5f5' }}><th style={{ border: '1px solid #333', padding: '8px' }}>序号</th><th style={{ border: '1px solid #333', padding: '8px' }}>物料名称</th><th style={{ border: '1px solid #333', padding: '8px' }}>规格型号</th><th style={{ border: '1px solid #333', padding: '8px' }}>数量</th><th style={{ border: '1px solid #333', padding: '8px' }}>单价</th><th style={{ border: '1px solid #333', padding: '8px' }}>金额</th></tr></thead>
              <tbody>{(order.items || []).filter(it => !it.voided).map((item, idx) => (<tr key={idx}><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'center' }}>{idx + 1}</td><td style={{ border: '1px solid #333', padding: '8px' }}>{item.materialName}</td><td style={{ border: '1px solid #333', padding: '8px' }}>{item.model}</td><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'center' }}>{item.purchaseQty}</td><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'right' }}>¥{item.unitPrice?.toFixed(2)}</td><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'right' }}>¥{item.subtotal?.toFixed(2)}</td></tr>))}</tbody>
              <tfoot><tr><td colSpan={5} style={{ border: '1px solid #333', padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>合计：</td><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>¥{(order.items || []).filter(it => !it.voided).reduce((s, it) => s + (it.subtotal || 0), 0).toFixed(2)}</td></tr></tfoot>
            </table>
            <div style={{ marginBottom: 8 }}><b>付款用途：</b>采购物料付款</div>
            {order.approveInfo && (
              <div style={{ margin: '12px 0', padding: '10px 14px', background: '#f6ffed', borderRadius: 6, border: '1px solid #b7eb8f' }}>
                <div style={{ fontWeight: 600, marginBottom: 6, color: '#389e0d' }}>审批记录</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><b>审批人：</b>{order.approveInfo.approver}</div>
                  <div><b>审批时间：</b>{order.approveInfo.approveTime}</div>
                  <div><b>审批结果：</b><span style={{ color: '#52c41a', fontWeight: 500 }}>{order.approveInfo.approveResult}</span></div>
                  {order.approveInfo.approveRemark && <div><b>审批备注：</b>{order.approveInfo.approveRemark}</div>}
                </div>
              </div>
            )}
            {templateSettings.showSeal && <div style={{ textAlign: 'right', marginTop: 40, color: '#999' }}>签章栏</div>}
            {templateSettings.footerNote && <div style={{ marginTop: 16, padding: '8px 0', borderTop: '1px solid #eee', color: '#666', fontSize: 12 }}>{templateSettings.footerNote}</div>}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
            <Button onClick={onClose}>取消</Button>
            <Button type="primary" icon={<PrinterOutlined />} onClick={handlePrint}>确认打印</Button>
          </div>
        </>)}
      </Modal>
    );
  }

  // ===== 上传凭证弹窗 =====
  if (mode === 'upload') {
    return (
      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>上传电商采购凭证</span>} open={open} onOk={handleUploadSubmit} onCancel={onClose} width={600}>
        {order && (<Form layout="vertical"><Row gutter={[16, 0]}>
          <Col span={12}><Form.Item label="订单编号"><Input value={order.orderNo} disabled /></Form.Item></Col>
          <Col span={12}><Form.Item label="支付金额" required><InputNumber value={uploadForm.amount} prefix="¥" precision={2} style={{ width: '100%' }} onChange={v => setUploadForm({ ...uploadForm, amount: v || 0 })} /></Form.Item></Col>
          <Col span={12}><Form.Item label="电商平台" required><Select value={uploadForm.platform || undefined} onChange={v => setUploadForm({ ...uploadForm, platform: v })} placeholder="请选择"><Select.Option value="淘宝">淘宝</Select.Option><Select.Option value="京东">京东</Select.Option><Select.Option value="拼多多">拼多多</Select.Option><Select.Option value="1688">1688</Select.Option><Select.Option value="其他">其他</Select.Option></Select></Form.Item></Col>
          <Col span={12}><Form.Item label="电商订单号" required><Input value={uploadForm.orderNo} onChange={e => setUploadForm({ ...uploadForm, orderNo: e.target.value })} placeholder="请输入电商平台订单号" /></Form.Item></Col>
          <Col span={24}><Form.Item label="凭证截图"><Upload listType="picture-card" maxCount={1} beforeUpload={() => false} onChange={(info) => { if (info.fileList.length > 0) { const reader = new FileReader(); reader.onload = (e) => setUploadForm({ ...uploadForm, imageUrl: e.target.result }); reader.readAsDataURL(info.fileList[0].originFileObj || info.fileList[0]); } }}><div><UploadOutlined style={{ fontSize: 24 }} /><div style={{ marginTop: 8 }}>上传截图</div></div></Upload></Form.Item></Col>
          <Col span={24}><Form.Item label="采购备注"><Input.TextArea rows={2} value={uploadForm.remark} onChange={e => setUploadForm({ ...uploadForm, remark: e.target.value })} placeholder="请输入备注" /></Form.Item></Col>
        </Row></Form>)}
      </Modal>
    );
  }

  // ===== 付款模板设置弹窗 =====
  return (
    <Modal title="付款模板设置" open={open} onOk={saveTemplateSettings} onCancel={onClose} width={500}>
      <Form layout="vertical">
        <Form.Item label="打印标题"><Input value={tempTemplate.printTitle} onChange={e => setTempTemplate({ ...tempTemplate, printTitle: e.target.value })} /></Form.Item>
        <Form.Item label="是否展示税号"><Select value={tempTemplate.showTaxNo} onChange={v => setTempTemplate({ ...tempTemplate, showTaxNo: v })}><Select.Option value={true}>是</Select.Option><Select.Option value={false}>否</Select.Option></Select></Form.Item>
        <Form.Item label="是否展示签章栏"><Select value={tempTemplate.showSeal} onChange={v => setTempTemplate({ ...tempTemplate, showSeal: v })}><Select.Option value={true}>是</Select.Option><Select.Option value={false}>否</Select.Option></Select></Form.Item>
        <Form.Item label="底部备注"><Input.TextArea rows={2} value={tempTemplate.footerNote} onChange={e => setTempTemplate({ ...tempTemplate, footerNote: e.target.value })} /></Form.Item>
      </Form>
    </Modal>
  );
}
