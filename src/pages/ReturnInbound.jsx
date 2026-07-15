import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const REASONS = ['质量问题', '错发', '恶意损坏', '其他'];
const RESULTS = ['合格重新入库', '维修返工', '报废', '客户索赔'];
const AREAS = ['退货区', '良品区', '维修区', '报废区'];

export default function ReturnInbound() {
  const [list, setList] = useState(getData('returnInbounds'));
  const [modalOpen, setModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [search, setSearch] = useState('');

  const filteredList = list.filter(r =>
    !search || r.id.includes(search) || r.customer.includes(search) || r.barcode.includes(search) || r.salesOrderId.includes(search)
  );

  const save = (d) => { setList(d); setData('returnInbounds', d); };
  const handleAdd = () => { form.resetFields(); setModalOpen(true); };

  const handleOk = () => {
    form.validateFields().then(v => {
      const record = {
        id: genId('RTN'), salesOrderId: v.salesOrderId || '', customer: v.customer || '',
        projectNo: v.projectNo || '', returnDate: v.returnDate?.format('YYYY-MM-DD') || '',
        logisticsNo: v.logisticsNo || '', reason: v.reason, result: v.result,
        barcode: v.barcode || '', origCost: v.origCost || 0, origPrice: v.origPrice || 0,
        claimAmount: v.claimAmount || 0, area: v.area, status: v.status || '待检验',
        repairCost: v.repairCost || 0, remark: v.remark || '', createdAt: new Date().toLocaleString(),
      };
      save([...list, record]); message.success('退货入库单创建成功'); setModalOpen(false);
    });
  };

  const columns = [
    { title: '退货单号', dataIndex: 'id', width: 120 },
    { title: '原销售单号', dataIndex: 'salesOrderId', width: 120 },
    { title: '客户', dataIndex: 'customer', width: 120 },
    { title: '退货日期', dataIndex: 'returnDate', width: 110 },
    { title: '退货原因', dataIndex: 'reason', width: 100, render: v => <Tag color={v === '质量问题' ? 'red' : 'default'}>{v}</Tag> },
    { title: '检验结果', dataIndex: 'result', width: 120, render: v => <Tag color={v === '合格重新入库' ? 'green' : v === '报废' ? 'red' : 'orange'}>{v}</Tag> },
    { title: '成品条码', dataIndex: 'barcode', width: 130, render: v => v ? <Tag color="purple">{v}</Tag> : '-' },
    { title: '原生产成本', dataIndex: 'origCost', width: 100, render: v => v ? `¥${v}` : '-' },
    { title: '原销售价', dataIndex: 'origPrice', width: 100, render: v => v ? `¥${v}` : '-' },
    { title: '索赔金额', dataIndex: 'claimAmount', width: 100, render: v => v ? `¥${v}` : '-' },
    { title: '目标库区', dataIndex: 'area', width: 90 },
    { title: '状态', dataIndex: 'status', width: 100, render: v => <Tag color={v === '入库完成' ? 'green' : 'orange'}>{v}</Tag> },
  ];

  return (
    <Card title="客户退货入库">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索退货单号/客户/成品条码/原销售单号" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 380 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增退货入库</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
      <Modal title="客户退货入库" open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={750}>
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item name="salesOrderId" label="原销售单号"><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="customer" label="客户名称"><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="returnDate" label="退货日期" rules={[{ required: true }]}><DatePicker /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="reason" label="退货原因" rules={[{ required: true }]}><Select style={{ width: 150 }} options={REASONS.map(r => ({ value: r, label: r }))} /></Form.Item>
            <Form.Item name="result" label="检验结果" rules={[{ required: true }]}><Select style={{ width: 150 }} options={RESULTS.map(r => ({ value: r, label: r }))} /></Form.Item>
            <Form.Item name="area" label="目标库区" rules={[{ required: true }]}><Select style={{ width: 120 }} options={AREAS.map(a => ({ value: a, label: a }))} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="barcode" label="退回成品条码（扫码输入）"><Input style={{ width: 200 }} placeholder="模拟扫码输入" /></Form.Item>
            <Form.Item name="logisticsNo" label="物流单号"><Input style={{ width: 150 }} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="origCost" label="原生产成本"><InputNumber min={0} precision={2} prefix="¥" /></Form.Item>
            <Form.Item name="origPrice" label="原销售单价"><InputNumber min={0} precision={2} prefix="¥" /></Form.Item>
            <Form.Item name="claimAmount" label="索赔金额"><InputNumber min={0} precision={2} prefix="¥" /></Form.Item>
            <Form.Item name="repairCost" label="维修工时成本"><InputNumber min={0} precision={2} prefix="¥" /></Form.Item>
          </Space>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
