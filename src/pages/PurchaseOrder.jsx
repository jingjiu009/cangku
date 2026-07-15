import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Descriptions } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const STATUS_FLOW = ['草稿', '待刘总审批', '待杨总审批', '审批通过', '已驳回', '已撤回'];
const STATUS_COLOR = { '草稿': 'default', '待刘总审批': 'orange', '待杨总审批': 'blue', '审批通过': 'green', '已驳回': 'red', '已撤回': 'default' };

export default function PurchaseOrder() {
  const [list, setList] = useState(getData('purchaseOrders'));
  const suppliers = getData('suppliers').filter(s => s.status === '正常');
  const materials = getData('materials').filter(m => m.status === '正常' && m.category !== '循环工具' && m.category !== '一次性低值耗材');
  const supplyArchives = getData('supplyArchives');
  const [modalOpen, setModalOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [currentOrder, setCurrentOrder] = useState(null);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectingId, setRejectingId] = useState(null);
  const [form] = Form.useForm();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filteredList = list.filter(o => {
    const matchSearch = !search || o.id.includes(search) || o.supplierName.includes(search) || o.applicant.includes(search);
    const matchStatus = statusFilter === 'all' || o.status === statusFilter;
    return matchSearch && matchStatus;
  });

  const save = (d) => { setList(d); setData('purchaseOrders', d); };

  const handleAdd = () => {
    form.resetFields();
    form.setFieldsValue({ date: dayjs(), dept: '硬件研发', applicant: '当前用户', items: [{ materialId: undefined, price: 0, quantity: 1, taxRate: 13 }] });
    setModalOpen(true);
  };

  const handleOk = () => {
    form.validateFields().then(v => {
      const supplier = suppliers.find(s => s.id === v.supplierId);
      const items = v.items.map(item => {
        const mat = materials.find(m => m.id === item.materialId);
        const subtotal = item.price * item.quantity;
        const tax = subtotal * (item.taxRate / 100);
        return {
          materialId: item.materialId,
          materialName: mat?.name || '',
          model: mat?.model || '',
          version: mat?.version || '',
          price: item.price,
          quantity: item.quantity,
          taxRate: item.taxRate,
          subtotal,
          tax,
          historyPrices: supplyArchives.filter(a => a.materialId === item.materialId).map(a => a.price),
        };
      });
      const totalAmount = items.reduce((s, i) => s + i.subtotal, 0);
      const totalTax = items.reduce((s, i) => s + i.tax, 0);
      const order = {
        id: 'PO' + Date.now().toString(36).toUpperCase(),
        dept: v.dept, applicant: v.applicant, date: v.date.format('YYYY-MM-DD'),
        bomId: v.bomId || '', supplierId: v.supplierId, supplierName: supplier?.name || '',
        expectDate: v.expectDate?.format('YYYY-MM-DD') || '', status: '草稿',
        liuApproval: '', liuTime: '', yangApproval: '', yangTime: '',
        totalAmount, totalTax, printed: '未打印', paid: '未支付', reimbursed: '未报销',
        items, remark: v.remark || '', createdAt: new Date().toLocaleString(),
      };
      save([...list, order]); message.success('采购单创建成功'); setModalOpen(false);
    });
  };

  const submitApproval = (id) => { save(list.map(o => o.id === id ? { ...o, status: '待刘总审批' } : o)); message.success('已提交审批'); };
  const liuApprove = (id) => { save(list.map(o => o.id === id ? { ...o, status: '待杨总审批', liuApproval: '通过', liuTime: new Date().toLocaleString() } : o)); message.success('刘总审批通过'); };
  const yangApprove = (id) => { save(list.map(o => o.id === id ? { ...o, status: '审批通过', yangApproval: '通过', yangTime: new Date().toLocaleString() } : o)); message.success('杨总终审通过，单价已锁定'); };
  const handleReject = (id) => { setRejectingId(id); setRejectOpen(true); };
  const confirmReject = () => { save(list.map(o => o.id === rejectingId ? { ...o, status: '已驳回', liuApproval: `驳回: ${rejectReason}` } : o)); message.success('已驳回'); setRejectOpen(false); setRejectReason(''); };
  const handleWithdraw = (id) => { save(list.map(o => o.id === id ? { ...o, status: '已撤回' } : o)); message.success('已撤回'); };
  const togglePrint = (id) => { save(list.map(o => o.id === id ? { ...o, printed: o.printed === '未打印' ? '已打印' : '未打印' } : o)); };
  const togglePaid = (id) => { save(list.map(o => o.id === id ? { ...o, paid: o.paid === '未支付' ? '已支付' : '未支付' } : o)); };
  const toggleReimbursed = (id) => { save(list.map(o => o.id === id ? { ...o, reimbursed: o.reimbursed === '未报销' ? '已报销' : '未报销' } : o)); };

  const columns = [
    { title: '采购单号', dataIndex: 'id', width: 120 },
    { title: '供应商', dataIndex: 'supplierName', width: 160 },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '申请日期', dataIndex: 'date', width: 110 },
    { title: '总金额', dataIndex: 'totalAmount', width: 120, render: v => `¥${v?.toFixed(2)}` },
    { title: '税额', dataIndex: 'totalTax', width: 100, render: v => `¥${v?.toFixed(2)}` },
    { title: '状态', dataIndex: 'status', width: 120, render: v => <Tag color={STATUS_COLOR[v]}>{v}</Tag> },
    { title: '付款', dataIndex: 'paid', width: 80, render: (v, r) => r.status === '审批通过' ? <Tag color={v === '已支付' ? 'green' : 'default'}>{v}</Tag> : '-' },
    {
      title: '操作', width: 300, fixed: 'right', render: (_, r) => (
        <Space wrap size={[0, 4]}>
          {r.status === '草稿' && <><Button type="link" size="small" onClick={() => submitApproval(r.id)}>提交审批</Button><Button type="link" size="small" danger onClick={() => handleWithdraw(r.id)}>撤回</Button></>}
          {r.status === '待刘总审批' && <><Button type="link" size="small" onClick={() => liuApprove(r.id)}>刘总通过</Button><Button type="link" size="small" danger onClick={() => handleReject(r.id)}>驳回</Button></>}
          {r.status === '待杨总审批' && <><Button type="link" size="small" onClick={() => yangApprove(r.id)}>杨总通过</Button><Button type="link" size="small" danger onClick={() => handleReject(r.id)}>驳回</Button></>}
          {r.status === '审批通过' && <><Button type="link" size="small" onClick={() => togglePrint(r.id)}>{r.printed === '未打印' ? '打印支付单' : '已打印'}</Button><Button type="link" size="small" onClick={() => togglePaid(r.id)}>{r.paid}</Button><Button type="link" size="small" onClick={() => toggleReimbursed(r.id)}>{r.reimbursed}</Button></>}
          <Button type="link" size="small" onClick={() => { setCurrentOrder(r); setDetailOpen(true); }}>详情</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card title="采购管理">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Input prefix={<SearchOutlined />} placeholder="搜索采购单号/供应商/申请人" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 300 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 140 }} options={[{ value: 'all', label: '全部状态' }, ...STATUS_FLOW.map(s => ({ value: s, label: s }))]} />
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新建采购单</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }}
        expandable={{ expandedRowRender: (r) => (
          <Table size="small" pagination={false} dataSource={r.items} rowKey="materialId"
            columns={[
              { title: '物料', dataIndex: 'materialName' }, { title: '型号', dataIndex: 'model' },
              { title: '历史报价', dataIndex: 'historyPrices', render: v => v?.length ? v.map(p => `¥${p}`).join(', ') : '-' },
              { title: '协商单价', dataIndex: 'price', render: v => `¥${v}` }, { title: '数量', dataIndex: 'quantity' },
              { title: '税率%', dataIndex: 'taxRate' }, { title: '小计', dataIndex: 'subtotal', render: v => `¥${v?.toFixed(2)}` },
            ]}
          />
        )}}
      />
      <Modal title="新建采购单" open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={800}>
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item name="dept" label="申请部门" rules={[{ required: true }]}><Select style={{ width: 150 }} options={['硬件研发', '生产部', '行政部'].map(d => ({ value: d, label: d }))} /></Form.Item>
            <Form.Item name="applicant" label="申请人" rules={[{ required: true }]}><Input style={{ width: 120 }} /></Form.Item>
            <Form.Item name="date" label="申请日期" rules={[{ required: true }]}><DatePicker /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="supplierId" label="供应商" rules={[{ required: true }]}><Select style={{ width: 250 }} options={suppliers.map(s => ({ value: s.id, label: s.name }))} /></Form.Item>
            <Form.Item name="expectDate" label="预计到货日期"><DatePicker /></Form.Item>
            <Form.Item name="bomId" label="关联BOM版本"><Input style={{ width: 150 }} placeholder="可选" /></Form.Item>
          </Space>
          <Form.Item label="采购明细" required>
            <Form.List name="items">
              {(fields, { add, remove }) => (<>
                {fields.map(f => (
                  <Space key={f.key} align="baseline" style={{ display: 'flex', marginBottom: 8 }}>
                    <Form.Item {...f} name={[f.name, 'materialId']} rules={[{ required: true, message: '选物料' }]}>
                      <Select style={{ width: 200 }} showSearch optionFilterProp="label" options={materials.map(m => ({ value: m.id, label: `${m.id}-${m.name}` }))} />
                    </Form.Item>
                    <Form.Item {...f} name={[f.name, 'price']} rules={[{ required: true }]}><InputNumber min={0} precision={2} prefix="¥" placeholder="单价" /></Form.Item>
                    <Form.Item {...f} name={[f.name, 'quantity']} rules={[{ required: true }]}><InputNumber min={1} placeholder="数量" /></Form.Item>
                    <Form.Item {...f} name={[f.name, 'taxRate']}><InputNumber min={0} max={100} placeholder="税率%" /></Form.Item>
                    {fields.length > 1 && <Button type="link" danger onClick={() => remove(f.name)}>删</Button>}
                  </Space>
                ))}
                <Button type="dashed" onClick={() => add({ materialId: undefined, price: 0, quantity: 1, taxRate: 13 })} block>+ 添加物料</Button>
              </>)}
            </Form.List>
          </Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
      <Modal title="驳回原因" open={rejectOpen} onOk={confirmReject} onCancel={() => setRejectOpen(false)}>
        <Input.TextArea rows={3} value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="请输入驳回原因" />
      </Modal>
      <Modal title="采购单详情" open={detailOpen} onCancel={() => setDetailOpen(false)} footer={null} width={800}>
        {currentOrder && (<>
          <Descriptions bordered size="small" column={3}>
            <Descriptions.Item label="采购单号">{currentOrder.id}</Descriptions.Item>
            <Descriptions.Item label="供应商">{currentOrder.supplierName}</Descriptions.Item>
            <Descriptions.Item label="状态"><Tag color={STATUS_COLOR[currentOrder.status]}>{currentOrder.status}</Tag></Descriptions.Item>
            <Descriptions.Item label="申请部门">{currentOrder.dept}</Descriptions.Item>
            <Descriptions.Item label="申请人">{currentOrder.applicant}</Descriptions.Item>
            <Descriptions.Item label="申请日期">{currentOrder.date}</Descriptions.Item>
            <Descriptions.Item label="总金额">¥{currentOrder.totalAmount?.toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="总税额">¥{currentOrder.totalTax?.toFixed(2)}</Descriptions.Item>
            <Descriptions.Item label="付款状态">{currentOrder.paid}</Descriptions.Item>
            <Descriptions.Item label="刘总审批">{currentOrder.liuApproval || '-'}</Descriptions.Item>
            <Descriptions.Item label="杨总审批">{currentOrder.yangApproval || '-'}</Descriptions.Item>
            <Descriptions.Item label="报销状态">{currentOrder.reimbursed}</Descriptions.Item>
          </Descriptions>
        </>)}
      </Modal>
    </Card>
  );
}
