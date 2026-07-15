import { useState } from 'react';
import { Table, Button, Modal, Form, Input, InputNumber, Select, Card, message, Space, Tag, Switch } from 'antd';
import { PlusOutlined, EditOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

const CATEGORIES = ['配件', '成品', '循环工具', '一次性低值耗材'];
const AREAS = ['良品区', '待检区', '不良品区', '退货区', '报废区', '低值易耗品库'];
const UNITS = ['套', '件', '米', '个'];

export default function Material() {
  const [list, setList] = useState(getData('materials'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();
  const categoryVal = Form.useWatch('category', form);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('all');

  const filteredList = list.filter(m => {
    const matchSearch = !search || m.name.includes(search) || m.id.includes(search) || m.model.includes(search) || m.brand.includes(search);
    const matchCat = catFilter === 'all' || m.category === catFilter;
    return matchSearch && matchCat;
  });

  const save = (d) => { setList(d); setData('materials', d); };

  const handleAdd = () => { setEditing(null); form.resetFields(); setModalOpen(true); };
  const handleEdit = (r) => { setEditing(r); form.setFieldsValue(r); setModalOpen(true); };

  const handleOk = () => {
    form.validateFields().then(v => {
      // 低值易耗品自动关闭条码
      if (v.category === '一次性低值耗材') v.barcode = false;
      if (editing) {
        save(list.map(m => m.id === editing.id ? { ...m, ...v } : m));
        message.success('修改成功');
      } else {
        save([...list, { ...v, id: 'MAT' + String(list.length + 1).padStart(3, '0'), status: '正常' }]);
        message.success('添加成功');
      }
      setModalOpen(false);
    });
  };

  const toggleStatus = (id) => {
    save(list.map(m => m.id === id ? { ...m, status: m.status === '正常' ? '停产淘汰' : '正常' } : m));
    message.success('状态已更新');
  };

  const columns = [
    { title: '物料编码', dataIndex: 'id', width: 100 },
    { title: '物料名称', dataIndex: 'name', width: 150 },
    { title: '分类', dataIndex: 'category', width: 120, render: v => <Tag color={v === '成品' ? 'blue' : v === '配件' ? 'cyan' : v === '循环工具' ? 'orange' : 'default'}>{v}</Tag> },
    { title: '原厂品牌', dataIndex: 'brand', width: 100 },
    { title: '型号', dataIndex: 'model', width: 100 },
    { title: '版本', dataIndex: 'version', width: 70 },
    { title: '单位', dataIndex: 'unit', width: 60 },
    { title: '安全库存', dataIndex: 'safetyStock', width: 90 },
    { title: '默认库区', dataIndex: 'defaultArea', width: 110 },
    { title: '条码', dataIndex: 'barcode', width: 60, render: v => v ? '是' : '否' },
    { title: '状态', dataIndex: 'status', width: 90, render: v => <Tag color={v === '正常' ? 'green' : 'red'}>{v}</Tag> },
    {
      title: '操作', width: 160, render: (_, r) => (
        <Space>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(r)}>编辑</Button>
          <Button type="link" danger onClick={() => toggleStatus(r.id)}>{r.status === '正常' ? '淘汰' : '恢复'}</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card title="物料主档案">
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space>
          <Input prefix={<SearchOutlined />} placeholder="搜索物料名称/编码/型号/品牌" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 300 }} allowClear />
          <Select value={catFilter} onChange={setCatFilter} style={{ width: 140 }} options={[{ value: 'all', label: '全部分类' }, ...CATEGORIES.map(c => ({ value: c, label: c }))]} />
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增物料</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1300 }} />
      <Modal title={editing ? '编辑物料' : '新增物料'} open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={750}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="物料名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Space size="large">
            <Form.Item name="category" label="物料分类" rules={[{ required: true }]}><Select options={CATEGORIES.map(c => ({ value: c, label: c }))} style={{ width: 160 }} /></Form.Item>
            <Form.Item name="unit" label="计量单位" rules={[{ required: true }]}><Select options={UNITS.map(u => ({ value: u, label: u }))} style={{ width: 100 }} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="brand" label="原厂品牌"><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="manufacturer" label="生产厂家"><Input style={{ width: 150 }} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="model" label="原厂型号"><Input style={{ width: 150 }} /></Form.Item>
            <Form.Item name="version" label="版本号"><Input style={{ width: 100 }} /></Form.Item>
            <Form.Item name="spec" label="规格参数"><Input style={{ width: 150 }} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="safetyStock" label="安全库存下限"><InputNumber min={0} style={{ width: 120 }} /></Form.Item>
            <Form.Item name="ageWarnDays" label="库龄预警(天)"><InputNumber min={0} style={{ width: 120 }} /></Form.Item>
            <Form.Item name="defaultArea" label="默认库区"><Select options={AREAS.map(a => ({ value: a, label: a }))} style={{ width: 150 }} /></Form.Item>
          </Space>
          <Space size="large">
            <Form.Item name="barcode" label="启用条码管理" valuePropName="checked">
              <Switch disabled={categoryVal === '一次性低值耗材'} />
            </Form.Item>
            <Form.Item name="bomId" label="BOM归属标识"><Input style={{ width: 150 }} placeholder="关联成品BOM" /></Form.Item>
          </Space>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
