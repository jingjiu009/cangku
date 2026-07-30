import { useState } from 'react';
import { Table, Card, Input, Button, Modal, Form, message, Space } from 'antd';
import { SearchOutlined, ReloadOutlined, ExportOutlined } from '@ant-design/icons';
import { getData, setData } from '../data/mockData';

export default function SalesOutbound() {
  const [salesList, setSalesList] = useState(getData('salesOutbounds') || []);

  // 搜索条件
  const [outboundTime, setOutboundTime] = useState('');
  const [vesselName, setVesselName] = useState('');
  const [customer, setCustomer] = useState('');
  const [salesperson, setSalesperson] = useState('');
  const [productCode, setProductCode] = useState('');

  // 成本录入弹窗
  const [costModalOpen, setCostModalOpen] = useState(false);
  const [costForm] = Form.useForm();
  const [currentRecord, setCurrentRecord] = useState(null);

  // 过滤数据
  const filteredList = salesList.filter(r => {
    if (outboundTime && !r.outboundTime.includes(outboundTime)) return false;
    if (vesselName && !r.vesselName.includes(vesselName)) return false;
    if (customer && !r.customer.includes(customer)) return false;
    if (salesperson && !r.salesperson.includes(salesperson)) return false;
    if (productCode && !r.productCode.includes(productCode)) return false;
    return true;
  });

  // 打开成本录入弹窗
  const openCostModal = (record) => {
    setCurrentRecord(record);
    costForm.setFieldsValue({
      installCost: record.installCost || '',
      materialCost: record.materialCost || '',
      travelCost: record.travelCost || '',
    });
    setCostModalOpen(true);
  };

  // 保存成本
  const handleCostSave = () => {
    costForm.validateFields().then(values => {
      const updated = salesList.map(r =>
        r.id === currentRecord.id
          ? { ...r, installCost: Number(values.installCost) || 0, materialCost: Number(values.materialCost) || 0, travelCost: Number(values.travelCost) || 0 }
          : r
      );
      setSalesList(updated);
      setData('salesOutbounds', updated);
      setCostModalOpen(false);
      message.success('成本已录入');
    });
  };

  const columns = [
    { title: '出库时间', dataIndex: 'outboundTime', width: 150 },
    { title: '出库单号', dataIndex: 'outboundNo', width: 160 },
    { title: '产品唯一编码', dataIndex: 'productCode', width: 130 },
    { title: '出库数量', dataIndex: 'quantity', width: 80, align: 'center' },
    { title: '产品版本', dataIndex: 'productVersion', width: 130 },
    { title: '产品类别', dataIndex: 'productCategory', width: 120 },
    { title: '实施单号', dataIndex: 'implementNo', width: 130 },
    { title: '业务员', dataIndex: 'salesperson', width: 80 },
    { title: '客户单位', dataIndex: 'customer', width: 100 },
    { title: '船舶名称', dataIndex: 'vesselName', width: 100 },
    { title: '实际售价', dataIndex: 'actualPrice', width: 90, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '出库设备成本', dataIndex: 'equipmentCost', width: 110, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '安装成本', dataIndex: 'installCost', width: 90, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '耗材成本', dataIndex: 'materialCost', width: 90, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '差旅成本', dataIndex: 'travelCost', width: 90, align: 'right', render: v => v ? `¥${v}` : '-' },
    {
      title: '操作', width: 80, fixed: 'right',
      render: (_, record) => (
        <Button type="link" size="small" onClick={() => openCostModal(record)}>录入成本</Button>
      ),
    },
  ];

  return (
    <Card>
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', flexWrap: 'wrap', gap: '12px 24px', alignItems: 'center' }}>
        <span>出库时间 <Input value={outboundTime} onChange={e => setOutboundTime(e.target.value)} style={{ width: 160 }} allowClear /></span>
        <span>船舶名称 <Input value={vesselName} onChange={e => setVesselName(e.target.value)} style={{ width: 140 }} allowClear /></span>
        <span>客户单位 <Input value={customer} onChange={e => setCustomer(e.target.value)} style={{ width: 140 }} allowClear /></span>
        <span>业务员 <Input value={salesperson} onChange={e => setSalesperson(e.target.value)} style={{ width: 120 }} allowClear /></span>
        <span>产品唯一编码 <Input value={productCode} onChange={e => setProductCode(e.target.value)} style={{ width: 160 }} allowClear /></span>
      </div>
      <div style={{ marginBottom: 16, display: 'flex', gap: 8 }}>
        <Button type="primary" icon={<SearchOutlined />}>查询</Button>
        <Button icon={<ReloadOutlined />} onClick={() => { setOutboundTime(''); setVesselName(''); setCustomer(''); setSalesperson(''); setProductCode(''); }}>重置</Button>
        <Button type="primary" icon={<ExportOutlined />}>导出</Button>
      </div>

      {/* 表格 */}
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1800 }} />

      {/* 成本录入弹窗 */}
      <Modal
        title="实施成本录入"
        open={costModalOpen}
        onOk={handleCostSave}
        onCancel={() => setCostModalOpen(false)}
        okText="确定"
        cancelText="取消"
        width={480}
      >
        <div style={{ marginBottom: 16, color: '#666' }}>
          <div style={{ marginBottom: 8 }}>*实施单号：{currentRecord?.implementNo}</div>
          <div>*船舶名称：{currentRecord?.vesselName}</div>
        </div>
        <Form form={costForm} layout="horizontal" labelCol={{ span: 6 }} wrapperCol={{ span: 14 }}>
          <Form.Item label="*安装费" name="installCost" rules={[{ required: true, message: '请输入安装费' }]}>
            <Input addonAfter="元" placeholder="请输入" />
          </Form.Item>
          <Form.Item label="*耗材费" name="materialCost" rules={[{ required: true, message: '请输入耗材费' }]}>
            <Input addonAfter="元" placeholder="请输入" />
          </Form.Item>
          <Form.Item label="*差旅费" name="travelCost" rules={[{ required: true, message: '请输入差旅费' }]}>
            <Input addonAfter="元" placeholder="请输入" />
          </Form.Item>
          <Form.Item label="*费用证明">
            <div style={{ border: '1px dashed #d9d9d9', borderRadius: 6, padding: '16px 24px', textAlign: 'center', cursor: 'pointer', color: '#999' }}>
              +
              <div style={{ fontSize: 12, marginTop: 4 }}>请上传施工队实施费用附件</div>
            </div>
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
