import { useState } from 'react';
import { Table, Button, Modal, Form, Select, Input, InputNumber, Card, message, Space, Tag, Upload } from 'antd';
import { PlusOutlined, SearchOutlined, UploadOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const MATERIAL_ATTRIBUTES = ['成品', '半成品', '配件', '耗材'];
const UNITS = ['台', '套', '件', '个', '米', '箱'];
const STATUSES = ['启用', '停用'];

export default function MaterialInfo() {
  const [materials, setMaterials] = useState(getData('materialInfos') || []);
  const categories = getData('materialCategories') || [];

  // 搜索条件
  const [catFilter, setCatFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [mfrFilter, setMfrFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  // 弹窗
  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [viewRecord, setViewRecord] = useState(null);
  const [suppliers, setSuppliers] = useState([]);

  const save = (d) => { setMaterials(d); setData('materialInfos', d); };

  // 过滤
  const filteredList = materials.filter(m => {
    const matchCat = !catFilter || m.category === catFilter;
    const matchName = !nameFilter || m.name.includes(nameFilter);
    const matchMfr = !mfrFilter || (m.manufacturerShort || '').includes(mfrFilter);
    const matchStatus = !statusFilter || m.status === statusFilter;
    return matchCat && matchName && matchMfr && matchStatus;
  });

  // 获取分类选项（只显示一级分类）
  const rootCategories = categories.filter(c => !c.parentId);
  const allCategories = categories;

  // 新增
  const openAddModal = () => {
    setEditing(null);
    setSuppliers([]);
    form.resetFields();
    setModalOpen(true);
  };

  // 编辑
  const openEditModal = (record) => {
    setEditing(record);
    setSuppliers(record.suppliers || []);
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  // 查看
  const openViewModal = (record) => {
    setViewRecord(record);
    setViewModalOpen(true);
  };

  const handleOk = () => {
    form.validateFields().then(v => {
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const code = v.code || String(materials.length + 1).padStart(4, '0');
      const newRecord = {
        id: editing ? editing.id : genId('MI'),
        ...v,
        code,
        suppliers,
        updater: '当前操作员',
        updateTime: now,
      };
      if (editing) {
        save(materials.map(m => m.id === editing.id ? newRecord : m));
        message.success('物料修改成功');
      } else {
        save([...materials, newRecord]);
        message.success('物料添加成功');
      }
      setModalOpen(false);
    });
  };

  const handleDelete = (record) => {
    save(materials.filter(m => m.id !== record.id));
    message.success('物料已删除');
  };

  // 供应商管理
  const addSupplier = () => {
    setSuppliers([...suppliers, { id: genId('S'), name: '', contact: '', address: '', phone: '', quote: '', deliveryDays: '' }]);
  };

  const updateSupplier = (idx, field, val) => {
    const list = [...suppliers];
    list[idx][field] = val;
    setSuppliers(list);
  };

  const removeSupplier = (idx) => {
    setSuppliers(suppliers.filter((_, i) => i !== idx));
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '配件类别', dataIndex: 'categoryName', width: 100 },
    { title: '配件名称', dataIndex: 'name', width: 120 },
    { title: '配件编码', dataIndex: 'code', width: 100 },
    {
      title: '物料属性', dataIndex: 'attribute', width: 100,
      render: v => <Tag color={v === '成品' ? 'green' : v === '半成品' ? 'orange' : 'blue'}>{v}</Tag>,
    },
    { title: '单位', dataIndex: 'unit', width: 60 },
    {
      title: '配件图片', width: 80,
      render: () => <div style={{ width: 40, height: 40, background: '#f5f5f5', borderRadius: 4, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#999' }}>无</div>,
    },
    { title: '生产厂家简称', dataIndex: 'manufacturerShort', width: 120 },
    {
      title: '状态', dataIndex: 'status', width: 80,
      render: v => <span style={{ color: v === '启用' ? '#1677ff' : '#ff4d4f' }}>{v}</span>,
    },
    { title: '更新人', dataIndex: 'updater', width: 100 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 120,
      render: (_, record) => (
        <Space>
          <Button type="link" size="small" onClick={() => openViewModal(record)}>查看</Button>
          <Button type="link" size="small" onClick={() => openEditModal(record)}>编辑</Button>
          <Button type="link" size="small" danger onClick={() => handleDelete(record)}>删除</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card title="物料信息">
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Select placeholder="配件类别" value={catFilter} onChange={setCatFilter} style={{ width: 120 }} allowClear>
            {rootCategories.map(c => <Select.Option key={c.id} value={c.name}>{c.name}</Select.Option>)}
          </Select>
          <Input placeholder="配件名称" value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 150 }} allowClear />
          <Input placeholder="生产厂家简称" value={mfrFilter} onChange={e => setMfrFilter(e.target.value)} style={{ width: 150 }} allowClear />
          <Select placeholder="状态" value={statusFilter} onChange={setStatusFilter} style={{ width: 100 }} allowClear>
            {STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button type="primary" onClick={() => {}}>查询</Button>
          <Button onClick={() => { setCatFilter(''); setNameFilter(''); setMfrFilter(''); setStatusFilter(''); }}>重置</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>新增</Button>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />

      {/* 新增/编辑弹窗 */}
      <Modal title={editing ? '编辑配件信息' : '新增配件信息'} open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={900}>
        <Form form={form} layout="horizontal" labelCol={{ span: 6 }} wrapperCol={{ span: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 24px' }}>
            <Form.Item name="categoryName" label="配件类别" rules={[{ required: true }]}>
              <Select placeholder="请选择">
                {allCategories.map(c => <Select.Option key={c.id} value={c.name}>{c.name}</Select.Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="manufacturer" label="生产厂家全称">
              <Input />
            </Form.Item>
            <Form.Item name="name" label="配件名称" rules={[{ required: true }]}>
              <Input />
            </Form.Item>
            <Form.Item name="manufacturerShort" label="生产厂家简称">
              <Input />
            </Form.Item>
            <Form.Item name="version" label="配件版本">
              <Input />
            </Form.Item>
            <Form.Item name="model" label="型号规格">
              <Input.TextArea rows={2} />
            </Form.Item>
            <Form.Item name="unit" label="单位" rules={[{ required: true }]}>
              <Select placeholder="请选择">
                {UNITS.map(u => <Select.Option key={u} value={u}>{u}</Select.Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="status" label="状态" rules={[{ required: true }]}>
              <Select placeholder="请选择">
                {STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="code" label="配件编码">
              <Input disabled placeholder="产品编码由系统自动生成" />
            </Form.Item>
            <Form.Item label="配件图">
              <Upload listType="picture-card" maxCount={1}>
                <Button icon={<UploadOutlined />}>上传</Button>
              </Upload>
            </Form.Item>
            <Form.Item name="attribute" label="物料属性" rules={[{ required: true }]}>
              <Select placeholder="请选择">
                {MATERIAL_ATTRIBUTES.map(a => <Select.Option key={a} value={a}>{a}</Select.Option>)}
              </Select>
            </Form.Item>
            <Form.Item name="remark" label="备注">
              <Input />
            </Form.Item>
            <Form.Item name="costPrice" label="采购成本价">
              <InputNumber min={0} precision={2} style={{ width: '100%' }} addonAfter="元" />
            </Form.Item>
          </div>

          {/* 供应商信息 */}
          <div style={{ marginTop: 16, borderTop: '1px solid #f0f0f0', paddingTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontWeight: 'bold' }}>供应商信息</span>
              <Button type="link" icon={<PlusOutlined />} onClick={addSupplier}>增加供应商</Button>
            </div>
            {suppliers.map((s, idx) => (
              <div key={s.id} style={{ marginBottom: 12, padding: 12, background: '#fafafa', borderRadius: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontWeight: 'bold' }}>供应商{idx + 1}</span>
                  <Button type="link" danger size="small" onClick={() => removeSupplier(idx)}>删除</Button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 16px' }}>
                  <Input placeholder="供应商名称" value={s.name} onChange={e => updateSupplier(idx, 'name', e.target.value)} />
                  <Input placeholder="供应商联系人" value={s.contact} onChange={e => updateSupplier(idx, 'contact', e.target.value)} />
                  <Input placeholder="供应商地址" value={s.address} onChange={e => updateSupplier(idx, 'address', e.target.value)} />
                  <Input placeholder="供应商联系电话" value={s.phone} onChange={e => updateSupplier(idx, 'phone', e.target.value)} />
                  <Input placeholder="供应商报价" value={s.quote} onChange={e => updateSupplier(idx, 'quote', e.target.value)} />
                  <Input placeholder="到货周期" value={s.deliveryDays} onChange={e => updateSupplier(idx, 'deliveryDays', e.target.value)} />
                </div>
              </div>
            ))}
          </div>
        </Form>
      </Modal>

      {/* 查看弹窗 */}
      <Modal title="查看配件信息" open={viewModalOpen} onCancel={() => setViewModalOpen(false)} footer={null} width={700}>
        {viewRecord && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div><b>配件类别：</b>{viewRecord.categoryName}</div>
            <div><b>配件名称：</b>{viewRecord.name}</div>
            <div><b>配件编码：</b>{viewRecord.code}</div>
            <div><b>物料属性：</b>{viewRecord.attribute}</div>
            <div><b>单位：</b>{viewRecord.unit}</div>
            <div><b>生产厂家：</b>{viewRecord.manufacturer}</div>
            <div><b>型号规格：</b>{viewRecord.model}</div>
            <div><b>状态：</b>{viewRecord.status}</div>
            <div><b>采购成本价：</b>¥{viewRecord.costPrice || 0}</div>
            <div><b>备注：</b>{viewRecord.remark || '-'}</div>
          </div>
        )}
      </Modal>
    </Card>
  );
}
