import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Popconfirm } from 'antd';
import { PlusOutlined, EditOutlined, DeleteOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData } from '../data/mockData';
import dayjs from 'dayjs';

export default function SupplyArchive() {
  const [list, setList] = useState(getData('supplyArchives'));
  const materials = getData('materials');
  const suppliers = getData('suppliers');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();
  const [search, setSearch] = useState('');

  const filteredList = list.filter(r => {
    const matName = materials.find(m => m.id === r.materialId)?.name || '';
    return !search || r.materialId.includes(search) || matName.includes(search) || r.supplierName.includes(search);
  });

  const save = (d) => { setList(d); setData('supplyArchives', d); };

  const handleAdd = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const handleEdit = (r) => {
    setEditing(r);
    form.setFieldsValue({ ...r, dateRange: r.startDate && r.endDate ? [dayjs(r.startDate), dayjs(r.endDate)] : [] });
    setModalOpen(true);
  };
  const handleDelete = (idx) => { save(list.filter((_, i) => i !== idx)); message.success('已删除'); };

  const handleOk = () => {
    form.validateFields().then(v => {
      const supplier = suppliers.find(s => s.id === v.supplierId);
      const record = {
        ...v,
        supplierName: supplier?.name || '',
        startDate: v.dateRange?.[0]?.format('YYYY-MM-DD') || '',
        endDate: v.dateRange?.[1]?.format('YYYY-MM-DD') || '',
        updater: '当前用户',
        updateTime: new Date().toLocaleDateString(),
      };
      delete record.dateRange;
      if (editing) {
        const idx = list.findIndex(x => x.materialId === editing.materialId && x.supplierId === editing.supplierId);
        const newList = [...list]; newList[idx] = { ...editing, ...record };
        save(newList); message.success('修改成功');
      } else {
        save([...list, record]); message.success('添加成功');
      }
      setModalOpen(false);
    });
  };

  const isExpired = (endDate) => endDate && dayjs(endDate).isBefore(dayjs());

  const columns = [
    { title: '物料编码', dataIndex: 'materialId', width: 100 },
    { title: '物料名称', width: 130, render: (_, r) => materials.find(m => m.id === r.materialId)?.name || r.materialId },
    { title: '供应商', dataIndex: 'supplierName', width: 160 },
    { title: '基准含税报价', dataIndex: 'price', width: 120, render: v => <span style={{ fontWeight: 'bold' }}>¥{v}</span> },
    { title: '最小起订量', dataIndex: 'minOrder', width: 100 },
    { title: '供货周期(天)', dataIndex: 'supplyDays', width: 100 },
    { title: '默认供应商', dataIndex: 'isDefault', width: 100, render: v => v ? <Tag color="blue">是</Tag> : '否' },
    { title: '报价有效期', width: 200, render: (_, r) => <span style={{ color: isExpired(r.endDate) ? 'red' : '#333' }}>{r.startDate} ~ {r.endDate}{isExpired(r.endDate) && <Tag color="red" style={{ marginLeft: 4 }}>已过期</Tag>}</span> },
    { title: '质保(天)', dataIndex: 'warrantyDays', width: 80 },
    {
      title: '操作', width: 130, render: (_, r, idx) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(r)}>编辑</Button>
          <Popconfirm title="确定删除？" onConfirm={() => handleDelete(idx)}>
            <Button type="link" danger icon={<DeleteOutlined />}>删除</Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const normalMaterials = materials.filter(m => m.status === '正常');
  const normalSuppliers = suppliers.filter(s => s.status === '正常');

  return (
    <Card title="物料-供应商供货档案">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索物料编码/名称/供应商" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 350 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增供货档案</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey={(r) => r.materialId + r.supplierId} pagination={{ pageSize: 10 }} scroll={{ x: 1300 }} />
      <Modal title={editing ? '编辑供货档案' : '新增供货档案'} open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={700}>
        <Form form={form} layout="vertical">
          <Space size="large">
            <Form.Item name="materialId" label="物料" rules={[{ required: true }]}><Select style={{ width: 200 }} showSearch optionFilterProp="label" options={normalMaterials.map(m => ({ value: m.id, label: `${m.id} - ${m.name}` }))} disabled={!!editing} /></Form.Item>
            <Form.Item name="supplierId" label="供应商" rules={[{ required: true }]}><Select style={{ width: 200 }} options={normalSuppliers.filter(s => s.status !== '黑名单').map(s => ({ value: s.id, label: s.name }))} disabled={!!editing} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="price" label="基准含税报价" rules={[{ required: true }]}><InputNumber min={0} precision={2} prefix="¥" style={{ width: 150 }} /></Form.Item>
            <Form.Item name="minOrder" label="最小起订量"><InputNumber min={0} style={{ width: 120 }} /></Form.Item>
            <Form.Item name="supplyDays" label="供货周期(天)"><InputNumber min={0} style={{ width: 120 }} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="isDefault" label="默认供应商" initialValue={false}><Select style={{ width: 100 }} options={[{ value: true, label: '是' }, { value: false, label: '否' }]} /></Form.Item>
            <Form.Item name="warrantyDays" label="质保期限(天)"><InputNumber min={0} style={{ width: 120 }} /></Form.Item>
          </Space>
          <Form.Item name="dateRange" label="报价生效日期区间"><DatePicker.RangePicker /></Form.Item>
          <Space size="large">
            <Form.Item name="packageSpec" label="包装规格"><Input style={{ width: 200 }} /></Form.Item>
            <Form.Item name="badPay" label="不良赔付约定"><Input style={{ width: 250 }} /></Form.Item>
          </Space>
        </Form>
      </Modal>
    </Card>
  );
}
