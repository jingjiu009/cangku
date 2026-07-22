import { useState, useEffect, useRef } from 'react';
import { Table, Button, Modal, Form, Select, Input, InputNumber, Card, message, Space, Tag, Upload, Divider, Row, Col } from 'antd';
import { PlusOutlined, SearchOutlined, UploadOutlined, DeleteOutlined, ShopOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const MATERIAL_ATTRIBUTES = ['成品', '半成品', '材料', '其它'];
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
  const [fileList, setFileList] = useState([]);
  const modalRef = useRef(null);

  const save = (d) => { setMaterials(d); setData('materialInfos', d); };

  // 粘贴上传
  useEffect(() => {
    if (!modalOpen) return;
    const handlePaste = (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file && fileList.length === 0) {
            const newFile = {
              uid: Date.now().toString(),
              name: file.name || 'paste-image.png',
              status: 'done',
              url: URL.createObjectURL(file),
              originFileObj: file,
            };
            setFileList([newFile]);
          }
          break;
        }
      }
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [modalOpen, fileList.length]);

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
  const allCategories = categories.filter(c => c.name !== '成品' && c.name !== '半成品');

  // 新增
  const openAddModal = () => {
    setEditing(null);
    setSuppliers([]);
    setFileList([]);
    form.resetFields();
    setModalOpen(true);
  };

  // 编辑
  const openEditModal = (record) => {
    setEditing(record);
    setSuppliers(record.suppliers || []);
    setFileList(record.fileList || []);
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
        save(materials.map(m => m.id === editing.id ? { ...newRecord, fileList } : m));
        message.success('物料修改成功');
      } else {
        save([...materials, { ...newRecord, fileList }]);
        message.success('物料添加成功');
      }
      setModalOpen(false);
      setFileList([]);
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
    { title: '物料类别', dataIndex: 'categoryName', width: 100 },
    { title: '物料名称', dataIndex: 'name', width: 120 },
    { title: '物料编码', dataIndex: 'code', width: 100 },
    {
      title: '物料属性', dataIndex: 'attribute', width: 100,
      render: v => <Tag color={v === '成品' ? 'green' : v === '半成品' ? 'orange' : 'blue'}>{v}</Tag>,
    },
    { title: '单位', dataIndex: 'unit', width: 60 },
    {
      title: '物料图片', width: 80,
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
    <Card>
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Select placeholder="物料类别" value={catFilter} onChange={setCatFilter} style={{ width: 120 }} allowClear>
            {rootCategories.map(c => <Select.Option key={c.id} value={c.name}>{c.name}</Select.Option>)}
          </Select>
          <Input placeholder="物料名称" value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 150 }} allowClear />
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
      <Modal
        title={
          <span style={{ fontSize: 16, fontWeight: 600 }}>
            {editing ? '编辑物料信息' : '新增物料信息'}
          </span>
        }
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        width={860}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 12px 12px' } }}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          {/* ===== 基本信息 ===== */}
          <div style={{ marginBottom: 4 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#1677ff', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 4, height: 16, background: '#1677ff', borderRadius: 2, display: 'inline-block' }} />
              基本信息
            </div>
            <Row gutter={[20, 0]}>
              <Col span={8}>
                <Form.Item name="categoryName" label={<span style={{ fontWeight: 500 }}>物料类别</span>} rules={[{ required: true, message: '请选择物料类别' }]}>
                  <Select placeholder="请选择" style={{ height: 36 }}>
                    {allCategories.map(c => <Select.Option key={c.id} value={c.name}>{c.name}</Select.Option>)}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="name" label={<span style={{ fontWeight: 500 }}>物料名称</span>} rules={[{ required: true, message: '请输入物料名称' }]}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="attribute" label={<span style={{ fontWeight: 500 }}>物料属性</span>} rules={[{ required: true, message: '请选择物料属性' }]}>
                  <Select placeholder="请选择">
                    {MATERIAL_ATTRIBUTES.map(a => <Select.Option key={a} value={a}>{a}</Select.Option>)}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="model" label={<span style={{ fontWeight: 500 }}>型号规格</span>}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="version" label={<span style={{ fontWeight: 500 }}>物料版本</span>}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="unit" label={<span style={{ fontWeight: 500 }}>单位</span>} rules={[{ required: true, message: '请选择单位' }]}>
                  <Select placeholder="请选择">
                    {UNITS.map(u => <Select.Option key={u} value={u}>{u}</Select.Option>)}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="status" label={<span style={{ fontWeight: 500 }}>状态</span>} rules={[{ required: true, message: '请选择状态' }]}>
                  <Select placeholder="请选择">
                    {STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
                  </Select>
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="code" label={<span style={{ fontWeight: 500 }}>物料编码</span>}>
                  <Input disabled placeholder="系统自动生成" style={{ background: '#f9f9f9' }} />
                </Form.Item>
              </Col>
              <Col span={8}>
                <Form.Item name="costPrice" label={<span style={{ fontWeight: 500 }}>采购成本价</span>}>
                  <InputNumber min={0} precision={2} style={{ width: '100%' }} addonAfter="元" placeholder="请输入" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <Divider style={{ margin: '16px 0' }} />

          {/* ===== 厂家与规格 ===== */}
          <div style={{ marginBottom: 4 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#1677ff', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 4, height: 16, background: '#1677ff', borderRadius: 2, display: 'inline-block' }} />
              厂家与规格
            </div>
            <Row gutter={[20, 0]}>
              <Col span={12}>
                <Form.Item name="manufacturer" label={<span style={{ fontWeight: 500 }}>生产厂家全称</span>}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="manufacturerShort" label={<span style={{ fontWeight: 500 }}>生产厂家简称</span>}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </Col>
              <Col span={12}>
                <Form.Item name="remark" label={<span style={{ fontWeight: 500 }}>备注</span>}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </Col>
            </Row>
          </div>

          <Divider style={{ margin: '16px 0' }} />

          {/* ===== 物料图片 ===== */}
          <div style={{ marginBottom: 4 }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: '#1677ff', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ width: 4, height: 16, background: '#1677ff', borderRadius: 2, display: 'inline-block' }} />
              物料图片
            </div>
            <Form.Item label={null} style={{ marginBottom: 0 }}>
              <Upload
                listType="picture-card"
                maxCount={1}
                fileList={fileList}
                beforeUpload={() => false}
                onChange={({ fileList: newFileList }) => setFileList(newFileList)}
                onRemove={() => setFileList([])}
              >
                {fileList.length === 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                    <UploadOutlined style={{ fontSize: 20, color: '#999' }} />
                    <span style={{ fontSize: 12, color: '#999' }}>点击或粘贴上传</span>
                  </div>
                )}
              </Upload>
              <div style={{ marginTop: 8, fontSize: 12, color: '#bbb' }}>
                支持点击上传，也可复制图片后按 Ctrl+V 粘贴
              </div>
            </Form.Item>
          </div>

          <Divider style={{ margin: '16px 0' }} />

          {/* ===== 供应商信息 ===== */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#1677ff', display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ width: 4, height: 16, background: '#1677ff', borderRadius: 2, display: 'inline-block' }} />
                <ShopOutlined style={{ fontSize: 14 }} />
                供应商信息
              </div>
              <Button type="primary" ghost size="small" icon={<PlusOutlined />} onClick={addSupplier}>
                添加供应商
              </Button>
            </div>
            {suppliers.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#bbb', fontSize: 13 }}>
                暂无供应商，点击上方按钮添加
              </div>
            )}
            {suppliers.map((s, idx) => (
              <div
                key={s.id}
                style={{
                  marginBottom: 16,
                  padding: '20px 24px',
                  background: '#fafbfc',
                  borderRadius: 8,
                  border: '1px solid #f0f0f0',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <Tag color="blue" style={{ margin: 0, fontWeight: 500 }}>供应商 {idx + 1}</Tag>
                  <Button
                    type="text"
                    danger
                    size="small"
                    icon={<DeleteOutlined />}
                    onClick={() => removeSupplier(idx)}
                  >
                    删除
                  </Button>
                </div>
                <Form layout="vertical" size="small">
                  <Row gutter={[20, 0]}>
                    <Col span={8}>
                      <Form.Item label="供应商名称" style={{ marginBottom: 0 }}>
                        <Input value={s.name} onChange={e => updateSupplier(idx, 'name', e.target.value)} placeholder="请输入" />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item label="联系人" style={{ marginBottom: 0 }}>
                        <Input value={s.contact} onChange={e => updateSupplier(idx, 'contact', e.target.value)} placeholder="请输入" />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item label="联系电话" style={{ marginBottom: 0 }}>
                        <Input value={s.phone} onChange={e => updateSupplier(idx, 'phone', e.target.value)} placeholder="请输入" />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item label="供应商地址" style={{ marginBottom: 0 }}>
                        <Input value={s.address} onChange={e => updateSupplier(idx, 'address', e.target.value)} placeholder="请输入" />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item label="报价" style={{ marginBottom: 0 }}>
                        <Input value={s.quote} onChange={e => updateSupplier(idx, 'quote', e.target.value)} placeholder="请输入" />
                      </Form.Item>
                    </Col>
                    <Col span={8}>
                      <Form.Item label="到货周期" style={{ marginBottom: 0 }}>
                        <Input value={s.deliveryDays} onChange={e => updateSupplier(idx, 'deliveryDays', e.target.value)} placeholder="天" />
                      </Form.Item>
                    </Col>
                  </Row>
                </Form>
              </div>
            ))}
          </div>
        </Form>
      </Modal>

      {/* 查看弹窗 */}
      <Modal title="查看物料信息" open={viewModalOpen} onCancel={() => setViewModalOpen(false)} footer={null} width={700}>
        {viewRecord && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div><b>物料类别：</b>{viewRecord.categoryName}</div>
            <div><b>物料名称：</b>{viewRecord.name}</div>
            <div><b>物料编码：</b>{viewRecord.code}</div>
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
