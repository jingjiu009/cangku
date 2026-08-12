import { useState, useEffect, useRef } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Divider, Row, Col, Upload, Tabs } from 'antd';
import { SearchOutlined, PrinterOutlined, UploadOutlined, EyeOutlined, SettingOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const ORDER_STATUS = ['采购中', '待入库', '部分入库', '全部入库', '已作废'];
const STATUS_COLOR = { '采购中': 'cyan', '待入库': 'processing', '部分入库': 'warning', '全部入库': 'success', '已作废': 'default' };
// 已作废物料行的展示样式（删除线 + 灰色）
const VOID_STYLE = { textDecoration: 'line-through', color: '#bfbfbf' };
// 计算订单未作废行的合计金额
const activeTotal = (order) => (order?.items || []).filter(it => !it.voided).reduce((s, it) => s + (it.subtotal || 0), 0);

export default function PurchaseOrder() {
  const [list, setList] = useState(getData('purchaseOrders') || []);
  const suppliers = (getData('suppliers') || []).filter(s => s.status === '正常');

  // 旧数据兼容：已无「待采购」状态，遗留订单统一迁移为「采购中」（幂等）
  useEffect(() => {
    const orders = getData('purchaseOrders') || [];
    let changed = false;
    const mapped = orders.map(o => {
      if (o.status === '待采购') { changed = true; return { ...o, status: '采购中' }; }
      return o;
    });
    if (changed) {
      setData('purchaseOrders', mapped);
      setList(mapped);
    }
  }, []);
  const paymentTemplates = getData('paymentTemplates') || [];
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [demandNoFilter, setDemandNoFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [printOpen, setPrintOpen] = useState(false);
  const [printOrder, setPrintOrder] = useState(null);
  const [templateSettings, setTemplateSettings] = useState(paymentTemplates[0] || { printTitle: '采购付款单', showTaxNo: true, showSeal: true, footerNote: '' });
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadOrder, setUploadOrder] = useState(null);
  const [uploadForm, setUploadForm] = useState({ platform: '', orderNo: '', amount: 0, imageUrl: '', remark: '' });
  const [templateOpen, setTemplateOpen] = useState(false);
  const [tempTemplate, setTempTemplate] = useState({ printTitle: '采购付款单', showTaxNo: true, showSeal: true, footerNote: '' });
  const [viewOpen, setViewOpen] = useState(false);
  const [viewOrder, setViewOrder] = useState(null);
  const [activeTab, setActiveTab] = useState('pending');
  const printRef = useRef(null);

  const save = (d) => { setList(d); setData('purchaseOrders', d); };
  const saveTemplate = (t) => { setData('paymentTemplates', [t]); };

  const filteredList = list.filter(o => {
    const matchNo = !orderNoFilter || o.orderNo.includes(orderNoFilter);
    const matchDemand = !demandNoFilter || o.demandNo?.includes(demandNoFilter);
    const matchSupplier = !supplierFilter || o.supplierName?.includes(supplierFilter);
    const matchStatus = statusFilter === 'all' || o.status === statusFilter;
    const matchTab = activeTab === 'pending' ? o.status !== '全部入库' : o.status === '全部入库';
    return matchNo && matchDemand && matchSupplier && matchStatus && matchTab;
  });

  const openPrintModal = (order) => { setPrintOrder(order); setPrintOpen(true); };

  // 自动生成待入库单
  const autoGenerateInbound = (order) => {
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
      })),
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
  };

  const handlePrint = () => {
    const el = printRef.current;
    if (!el) return;
    // 纯打印功能，不改变订单状态
    const pw = window.open('', '_blank');
    pw.document.write('<html><head><title>' + templateSettings.printTitle + '</title><style>body{font-family:SimSun,serif;padding:40px}h1{text-align:center;margin-bottom:20px}table{width:100%;border-collapse:collapse;margin:16px 0}th,td{border:1px solid #333;padding:8px 12px}th{background:#f5f5f5}</style></head><body>' + el.innerHTML + '</body></html>');
    pw.document.close(); pw.print();
    message.success('已打印'); setPrintOpen(false);
  };

  const openUploadModal = (order) => {
    setUploadOrder(order);
    setUploadForm({ platform: '', orderNo: '', amount: activeTotal(order), imageUrl: '', remark: '' });
    setUploadOpen(true);
  };

  const handleUploadSubmit = () => {
    if (!uploadForm.platform || !uploadForm.orderNo) { message.warning('请填写电商平台和订单号'); return; }
    const updatedOrder = { ...uploadOrder, paymentMethod: 'ecommerce', paymentInfo: { ...uploadForm, uploadTime: dayjs().format('YYYY-MM-DD HH:mm:ss') }, status: '待入库', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    save(list.map(o => o.orderNo !== uploadOrder.orderNo ? o : updatedOrder));
    autoGenerateInbound(updatedOrder);
    message.success('凭证已上传，已生成待入库单'); setUploadOpen(false);
  };

  const openTemplateModal = () => { setTempTemplate(paymentTemplates[0] || { printTitle: '采购付款单', showTaxNo: true, showSeal: true, footerNote: '' }); setTemplateOpen(true); };
  const saveTemplateSettings = () => { setTemplateSettings(tempTemplate); saveTemplate(tempTemplate); message.success('模板已保存'); setTemplateOpen(false); };
  const openViewModal = (order) => { setViewOrder(order); setViewOpen(true); };

  // 物料行级作废（可选作废原因；全部行作废时整单置为已作废，作废不可恢复）
  const handleVoidItem = (order, item) => {
    let reason = '';
    Modal.confirm({
      title: '确认作废',
      content: (
        <div>
          <div style={{ marginBottom: 12 }}>确定要作废物料「{item.materialName}」（{item.purchaseQty} 件）吗？作废后不可恢复。</div>
          <Input placeholder="作废原因（可选）" onChange={e => { reason = e.target.value; }} allowClear />
        </div>
      ),
      okText: '确认作废',
      okButtonProps: { danger: true },
      cancelText: '取消',
      onOk: () => {
        const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
        const ordersData = getData('purchaseOrders') || [];
        const updated = ordersData.map(o => {
          if (o.orderNo !== order.orderNo) return o;
          const items = (o.items || []).map(it =>
            (it.materialId === item.materialId || it.materialCode === item.materialCode)
              ? { ...it, voided: true, voidReason: reason.trim(), voidTime: now }
              : it
          );
          const allVoided = items.length > 0 && items.every(it => it.voided);
          return { ...o, items, ...(allVoided ? { status: '已作废', updateTime: now } : { updateTime: now }) };
        });
        save(updated);
        message.success('物料已作废');
      },
    });
  };

  const supplier = printOrder ? suppliers.find(s => s.name === printOrder.supplierName) : null;

  // 按采购需求单号分组（第一级）
  const groupedByDemand = (() => {
    const groups = {};
    filteredList.forEach(o => {
      const key = o.demandNo || '无需求单号';
      if (!groups[key]) groups[key] = { key, demandNo: key, orders: [], totalAmount: 0, statuses: new Set() };
      groups[key].orders.push(o);
      groups[key].totalAmount += o.totalAmount || 0;
      groups[key].statuses.add(o.status);
    });
    return Object.values(groups).map(g => ({
      ...g,
      orderCount: g.orders.length,
      status: g.statuses.size === 1 ? [...g.statuses][0] : '部分完成',
    }));
  })();

  // 构建展开行的物料数据（按供应商分组，组间有间隔）
  const buildExpandedRows = (orders) => {
    // 按供应商分组
    const supplierGroups = {};
    orders.forEach(o => {
      const supKey = o.supplierName || '未知供应商';
      if (!supplierGroups[supKey]) supplierGroups[supKey] = [];
      (o.items || []).forEach(item => {
        supplierGroups[supKey].push({
          ...item,
          rowKey: `${o.orderNo}_${item.materialId || item.materialCode}`,
          orderNo: o.orderNo,
          supplierName: o.supplierName,
          orderStatus: o.status,
          order: o,
        });
      });
    });
    // 转为带分隔符的数组
    const rows = [];
    const suppliers = Object.keys(supplierGroups);
    suppliers.forEach((sup, idx) => {
      if (idx > 0) {
        rows.push({ isSeparator: true, key: `sep_${idx}` });
      }
      supplierGroups[sup].forEach(item => rows.push(item));
    });
    return rows;
  };

  // 子行表格列（物料明细）
  const itemColumns = [
    { title: '订单编号', dataIndex: 'orderNo', width: 150, render: v => <Tag color="blue">{v}</Tag> },
    { title: '供应商名称', dataIndex: 'supplierName', width: 160, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
    { title: '物料名称', dataIndex: 'materialName', width: 160, render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{v}</span> },
    { title: '物料编码', dataIndex: 'materialCode', width: 120, render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{v}</span> },
    { title: '规格型号', dataIndex: 'model', width: 120, render: (v, r) => v ? <span style={r.voided ? VOID_STYLE : undefined}>{v}</span> : '-' },
    { title: '数量', dataIndex: 'purchaseQty', width: 70, render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{v || '-'}</span> },
    { title: '单价', dataIndex: 'unitPrice', width: 100, render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{'¥' + (v?.toFixed(2) || '0.00')}</span> },
    { title: '金额', dataIndex: 'subtotal', width: 100, render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{'¥' + (v?.toFixed(2) || '0.00')}</span> },
    { title: '状态', width: 90, render: (_, r) => r.voided ? <Tag color="red">已作废</Tag> : <Tag color={STATUS_COLOR[r.orderStatus] || 'default'}>{r.orderStatus}</Tag> },
    { title: '操作', width: 250, fixed: 'right', render: (_, record) => {
      const o = record.order;
      return (
        <Space>
          {['采购中'].includes(o.status) && !record.voided && <><Button type="link" size="small" icon={<PrinterOutlined />} onClick={() => openPrintModal(o)}>打印付款单</Button><Button type="link" size="small" icon={<UploadOutlined />} onClick={() => openUploadModal(o)}>上传凭证</Button></>}
          {['待入库', '部分入库', '全部入库'].includes(o.status) && <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openViewModal(o)}>查看详情</Button>}
          {['采购中'].includes(o.status) && !record.voided && <Button type="link" size="small" danger onClick={() => handleVoidItem(o, record)}>作废</Button>}
        </Space>
      );
    }},
  ];

  // 物料摘要渲染（排除已作废行）
  const renderMaterialSummary = (orders) => {
    const items = orders.flatMap(o => (o.items || []).filter(it => !it.voided));
    if (items.length === 0) {
      const hasVoided = orders.some(o => (o.items || []).some(it => it.voided));
      return hasVoided ? <span style={{ color: '#bfbfbf' }}>已全部作废</span> : '-';
    }
    const shown = items.slice(0, 3);
    const rest = items.length - 3;
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {shown.map((it, i) => (
          <Tag key={i} style={{ margin: 0, borderRadius: 4, fontSize: 12 }}>
            {it.materialName}×{it.purchaseQty || 0}
          </Tag>
        ))}
        {rest > 0 && <span style={{ color: '#8c8c8c', fontSize: 12, lineHeight: '22px' }}>...共{items.length}种</span>}
      </div>
    );
  };

  // 父行表格列（采购需求单号分组）
  const groupColumns = [
    { title: '采购需求单号', dataIndex: 'demandNo', width: 180, render: v => <span style={{ fontWeight: 600 }}>{v}</span> },
    { title: '订单数量', dataIndex: 'orderCount', width: 100, render: v => v + ' 张' },
    { title: '采购物料', width: 480, render: (_, r) => renderMaterialSummary(r.orders) },
    { title: '总金额', dataIndex: 'totalAmount', width: 140, render: v => <span style={{ fontWeight: 'bold' }}>¥{v?.toFixed(2) || '0.00'}</span> },
    { title: '状态', dataIndex: 'status', width: 110, render: v => <Tag color={v === '部分完成' ? 'purple' : (STATUS_COLOR[v] || 'default')}>{v}</Tag> },
    // 以下列与子行对齐，但父行为空
    { title: '', width: 150 },
    { title: '', width: 160 },
    { title: '', width: 120 },
    { title: '', width: 120 },
    { title: '', width: 70 },
    { title: '', width: 100 },
    { title: '', width: 100 },
    { title: '', width: 90 },
    { title: '', width: 250 },
  ];

  return (
    <Card>
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'pending', label: '待处理' },
        { key: 'completed', label: '已完成' },
      ]} />
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Input placeholder="订单编号" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="采购需求单号" value={demandNoFilter} onChange={e => setDemandNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="供应商" value={supplierFilter} onChange={e => setSupplierFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 130 }}>
            <Select.Option value="all">全部状态</Select.Option>
            {ORDER_STATUS.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button onClick={() => { setOrderNoFilter(''); setDemandNoFilter(''); setSupplierFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Button icon={<SettingOutlined />} onClick={openTemplateModal}>付款模板设置</Button>
      </div>
      <Table
        columns={groupColumns}
        dataSource={groupedByDemand}
        rowKey="demandNo"
        pagination={{ pageSize: 10 }}
        scroll={{ x: 1800 }}
        expandable={{
          expandedRowRender: (record) => {
            const rows = buildExpandedRows(record.orders);
            return (
              <div style={{ padding: '0 0 0 24px' }}>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={rows}
                  rowKey={(r) => r.key || r.rowKey}
                  columns={itemColumns}
                  showHeader={true}
                  components={{
                    body: {
                      row: (props) => {
                        const rowData = rows.find(r => (r.key || r.rowKey) === props['data-row-key']);
                        if (rowData?.isSeparator) {
                          return (
                            <tr style={{ height: 24 }}>
                              <td colSpan={itemColumns.length} style={{ borderBottom: '2px dashed #d9d9d9', background: '#fafafa' }} />
                            </tr>
                          );
                        }
                        return <tr {...props} />;
                      },
                    },
                  }}
                />
              </div>
            );
          },
          rowExpandable: (r) => r.orders && r.orders.length > 0,
        }}
      />

      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>打印付款单</span>} open={printOpen} onCancel={() => setPrintOpen(false)} width={800} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}>
        {printOrder && (<>
          <div ref={printRef}>
            <h1 style={{ textAlign: 'center', marginBottom: 20 }}>{templateSettings.printTitle}</h1>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 16 }}>
              <div><b>订单编号：</b>{printOrder.orderNo}</div>
              <div><b>审批人：</b>____________</div>
              <div><b>供应商名称：</b>{printOrder.supplierName}</div>
              {templateSettings.showTaxNo && <div><b>供应商税号：</b>{supplier?.taxNo || '____________'}</div>}
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', margin: '16px 0' }}>
              <thead><tr style={{ background: '#f5f5f5' }}><th style={{ border: '1px solid #333', padding: '8px' }}>序号</th><th style={{ border: '1px solid #333', padding: '8px' }}>物料名称</th><th style={{ border: '1px solid #333', padding: '8px' }}>规格型号</th><th style={{ border: '1px solid #333', padding: '8px' }}>数量</th><th style={{ border: '1px solid #333', padding: '8px' }}>单价</th><th style={{ border: '1px solid #333', padding: '8px' }}>金额</th></tr></thead>
              <tbody>{(printOrder.items || []).filter(it => !it.voided).map((item, idx) => (<tr key={idx}><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'center' }}>{idx + 1}</td><td style={{ border: '1px solid #333', padding: '8px' }}>{item.materialName}</td><td style={{ border: '1px solid #333', padding: '8px' }}>{item.model}</td><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'center' }}>{item.purchaseQty}</td><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'right' }}>¥{item.unitPrice?.toFixed(2)}</td><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'right' }}>¥{item.subtotal?.toFixed(2)}</td></tr>))}</tbody>
              <tfoot><tr><td colSpan={5} style={{ border: '1px solid #333', padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>合计：</td><td style={{ border: '1px solid #333', padding: '8px', textAlign: 'right', fontWeight: 'bold' }}>¥{activeTotal(printOrder).toFixed(2)}</td></tr></tfoot>
            </table>
            <div style={{ marginBottom: 8 }}><b>付款用途：</b>采购物料付款</div>
            {printOrder.approveInfo && (
              <div style={{ margin: '12px 0', padding: '10px 14px', background: '#f6ffed', borderRadius: 6, border: '1px solid #b7eb8f' }}>
                <div style={{ fontWeight: 600, marginBottom: 6, color: '#389e0d' }}>审批记录</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <div><b>审批人：</b>{printOrder.approveInfo.approver}</div>
                  <div><b>审批时间：</b>{printOrder.approveInfo.approveTime}</div>
                  <div><b>审批结果：</b><span style={{ color: '#52c41a', fontWeight: 500 }}>{printOrder.approveInfo.approveResult}</span></div>
                  {printOrder.approveInfo.approveRemark && <div><b>审批备注：</b>{printOrder.approveInfo.approveRemark}</div>}
                </div>
              </div>
            )}
            {templateSettings.showSeal && <div style={{ textAlign: 'right', marginTop: 40, color: '#999' }}>签章栏</div>}
            {templateSettings.footerNote && <div style={{ marginTop: 16, padding: '8px 0', borderTop: '1px solid #eee', color: '#666', fontSize: 12 }}>{templateSettings.footerNote}</div>}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
            <Button onClick={() => setPrintOpen(false)}>取消</Button>
            <Button type="primary" icon={<PrinterOutlined />} onClick={handlePrint}>确认打印</Button>
          </div>
        </>)}
      </Modal>

      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>上传电商采购凭证</span>} open={uploadOpen} onOk={handleUploadSubmit} onCancel={() => setUploadOpen(false)} width={600}>
        {uploadOrder && (<Form layout="vertical"><Row gutter={[16, 0]}>
          <Col span={12}><Form.Item label="订单编号"><Input value={uploadOrder.orderNo} disabled /></Form.Item></Col>
          <Col span={12}><Form.Item label="支付金额" required><InputNumber value={uploadForm.amount} prefix="¥" precision={2} style={{ width: '100%' }} onChange={v => setUploadForm({ ...uploadForm, amount: v || 0 })} /></Form.Item></Col>
          <Col span={12}><Form.Item label="电商平台" required><Select value={uploadForm.platform || undefined} onChange={v => setUploadForm({ ...uploadForm, platform: v })} placeholder="请选择"><Select.Option value="淘宝">淘宝</Select.Option><Select.Option value="京东">京东</Select.Option><Select.Option value="拼多多">拼多多</Select.Option><Select.Option value="1688">1688</Select.Option><Select.Option value="其他">其他</Select.Option></Select></Form.Item></Col>
          <Col span={12}><Form.Item label="电商订单号" required><Input value={uploadForm.orderNo} onChange={e => setUploadForm({ ...uploadForm, orderNo: e.target.value })} placeholder="请输入电商平台订单号" /></Form.Item></Col>
          <Col span={24}><Form.Item label="凭证截图"><Upload listType="picture-card" maxCount={1} beforeUpload={() => false} onChange={(info) => { if (info.fileList.length > 0) { const reader = new FileReader(); reader.onload = (e) => setUploadForm({ ...uploadForm, imageUrl: e.target.result }); reader.readAsDataURL(info.fileList[0].originFileObj || info.fileList[0]); } }}><div><UploadOutlined style={{ fontSize: 24 }} /><div style={{ marginTop: 8 }}>上传截图</div></div></Upload></Form.Item></Col>
          <Col span={24}><Form.Item label="采购备注"><Input.TextArea rows={2} value={uploadForm.remark} onChange={e => setUploadForm({ ...uploadForm, remark: e.target.value })} placeholder="请输入备注" /></Form.Item></Col>
        </Row></Form>)}
      </Modal>

      <Modal title="付款模板设置" open={templateOpen} onOk={saveTemplateSettings} onCancel={() => setTemplateOpen(false)} width={500}>
        <Form layout="vertical">
          <Form.Item label="打印标题"><Input value={tempTemplate.printTitle} onChange={e => setTempTemplate({ ...tempTemplate, printTitle: e.target.value })} /></Form.Item>
          <Form.Item label="是否展示税号"><Select value={tempTemplate.showTaxNo} onChange={v => setTempTemplate({ ...tempTemplate, showTaxNo: v })}><Select.Option value={true}>是</Select.Option><Select.Option value={false}>否</Select.Option></Select></Form.Item>
          <Form.Item label="是否展示签章栏"><Select value={tempTemplate.showSeal} onChange={v => setTempTemplate({ ...tempTemplate, showSeal: v })}><Select.Option value={true}>是</Select.Option><Select.Option value={false}>否</Select.Option></Select></Form.Item>
          <Form.Item label="底部备注"><Input.TextArea rows={2} value={tempTemplate.footerNote} onChange={e => setTempTemplate({ ...tempTemplate, footerNote: e.target.value })} /></Form.Item>
        </Form>
      </Modal>

      <Modal title="采购订单详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewOrder && (<div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
            <div><b>订单编号：</b>{viewOrder.orderNo}</div>
            <div><b>关联需求单号：</b>{viewOrder.demandNo || '-'}</div>
            <div><b>关联申请单号：</b>{viewOrder.requestId || '-'}</div>
            <div><b>供应商：</b>{viewOrder.supplierName}</div>
            <div><b>订单总金额：</b><span style={{ fontWeight: 'bold' }}>¥{viewOrder.totalAmount?.toFixed(2)}</span></div>
            <div><b>状态：</b><Tag color={STATUS_COLOR[viewOrder.status]}>{viewOrder.status}</Tag></div>
            <div><b>创建时间：</b>{viewOrder.createTime}</div>
          </div>
          {viewOrder.paymentInfo && (<><Divider /><div style={{ fontWeight: 600, marginBottom: 8 }}>支付信息</div><div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
            <div><b>支付方式：</b>{viewOrder.paymentMethod === 'ecommerce' ? '电商采购' : '对公支付'}</div>
            <div><b>电商平台：</b>{viewOrder.paymentInfo.platform || '-'}</div>
            <div><b>电商订单号：</b>{viewOrder.paymentInfo.orderNo || '-'}</div>
            <div><b>支付金额：</b>¥{viewOrder.paymentInfo.amount?.toFixed(2)}</div>
            <div><b>上传时间：</b>{viewOrder.paymentInfo.uploadTime || '-'}</div>
            <div><b>备注：</b>{viewOrder.paymentInfo.remark || '-'}</div>
          </div></>)}
          <Divider /><div style={{ fontWeight: 600, marginBottom: 8 }}>物料明细</div>
          <Table size="small" pagination={false} dataSource={viewOrder.items || []} rowKey="materialId"
            columns={[
              { title: '序号', width: 50, render: (_, __, i) => i + 1 },
              { title: '物料编码', dataIndex: 'materialCode', render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{v}</span> },
              { title: '物料名称', dataIndex: 'materialName', render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{v}</span> },
              { title: '规格型号', dataIndex: 'model', render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{v}</span> },
              { title: '采购数量', dataIndex: 'purchaseQty', render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{v}</span> },
              { title: '单价', dataIndex: 'unitPrice', render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{'¥' + (v?.toFixed(2) || '0.00')}</span> },
              { title: '金额', dataIndex: 'subtotal', render: (v, r) => <span style={r.voided ? VOID_STYLE : undefined}>{'¥' + (v?.toFixed(2) || '0.00')}</span> },
              { title: '状态', width: 90, render: (_, r) => r.voided ? <Tag color="red">已作废</Tag> : null },
            ]}
          />
        </div>)}
      </Modal>
    </Card>
  );
}
