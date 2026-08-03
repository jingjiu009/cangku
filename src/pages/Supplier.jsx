import { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Input, DatePicker, Card, message, Space, Tag, Upload, Image } from 'antd';
import { PlusOutlined, EditOutlined, SearchOutlined, DeleteOutlined, UploadOutlined, EyeOutlined, ShopOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const STATUS_MAP = { '正常': 'green', '停用': 'default', '黑名单': 'red' };

export default function Supplier() {
  const [list, setList] = useState(getData('suppliers'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();
  const [search, setSearch] = useState('');
  const [fileList, setFileList] = useState([]); // 营业执照图片
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewUrl, setPreviewUrl] = useState('');
  const [materialOpen, setMaterialOpen] = useState(false);
  const [materialList, setMaterialList] = useState([]);

  // 查看该供应商提供的物料（按名称反查物料信息中的可选供应商）
  const openMaterials = (r) => {
    const allMaterials = getData('materialInfos') || [];
    const list = allMaterials
      .filter(m => (m.suppliers || []).some(s => s.name === r.name))
      .map(m => {
        const sup = (m.suppliers || []).find(s => s.name === r.name) || {};
        return {
          code: m.code,
          name: m.name,
          model: m.model,
          attribute: m.attribute,
          status: m.status,
          quote: sup.quote,
          deliveryDays: sup.deliveryDays,
          quoteValidUntil: sup.quoteValidUntil,
        };
      });
    setMaterialList(list);
    setMaterialOpen(true);
  };

  const filteredList = list.filter(s =>
    !search || s.name.includes(search) || s.id.includes(search) || s.contact.includes(search) || s.phone.includes(search)
  );

  const save = async (d) => { setList(d); await setData('suppliers', d); };

  // 图片转 base64（刷新后仍可预览）
  const readAsBase64 = (file) => new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });

  // 弹窗打开时支持 Ctrl+V 粘贴营业执照图片
  useEffect(() => {
    if (!modalOpen) return;
    const handlePaste = async (e) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file && fileList.length === 0) {
            const url = await readAsBase64(file);
            setFileList([{ uid: Date.now().toString(), name: file.name || 'paste-image.png', status: 'done', url }]);
          }
          break;
        }
      }
    };
    document.addEventListener('paste', handlePaste);
    return () => document.removeEventListener('paste', handlePaste);
  }, [modalOpen, fileList.length]);

  const handleAdd = () => { setEditing(null); setFileList([]); form.resetFields(); setModalOpen(true); };
  const handleEdit = (r) => {
    setEditing(r);
    setFileList(r.license ? [{ uid: 'license', name: '营业执照', status: 'done', url: r.license }] : []);
    form.setFieldsValue({ ...r, licenseValidUntil: r.licenseValidUntil ? dayjs(r.licenseValidUntil) : null });
    setModalOpen(true);
  };

  const handleStatus = async (id, status) => {
    await save(list.map(s => s.id === id ? { ...s, status } : s));
    message.success(`已标记为${status}`);
  };

  const handleDelete = (record) => {
    Modal.confirm({
      title: '确认删除',
      content: `确认删除供应商「${record.name}」？删除后供货档案中的关联数据将保留但不再显示该供应商信息。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        await save(list.filter(s => s.id !== record.id));
        message.success('供应商已删除');
      },
    });
  };

  const handleOk = async () => {
    const v = await form.validateFields();
    const { licenseValidUntil, ...rest } = v;
    const payload = {
      ...rest,
      licenseValidUntil: licenseValidUntil ? licenseValidUntil.format('YYYY-MM-DD') : '',
      license: fileList.length > 0 ? fileList[0].url : '',
    };
    if (editing) {
      await save(list.map(s => s.id === editing.id ? { ...s, ...payload } : s));
      message.success('修改成功');
    } else {
      const maxNum = list.reduce((max, s) => {
        const num = parseInt(s.id.replace('GYS', ''), 10);
        return isNaN(num) ? max : Math.max(max, num);
      }, 0);
      const newId = 'GYS' + String(maxNum + 1).padStart(3, '0');
      await save([...list, { ...payload, id: newId, status: '正常' }]);
      message.success('添加成功');
    }
    setModalOpen(false);
  };

  const columns = [
    { title: '供应商编码', dataIndex: 'id', width: 110 },
    { title: '供应商全称', dataIndex: 'name', width: 200 },
    { title: '简称', dataIndex: 'shortName', width: 120 },
    { title: '联系人', dataIndex: 'contact', width: 100 },
    { title: '联系电话', dataIndex: 'phone', width: 130 },
    {
      title: '营业执照', width: 90,
      render: (_, r) => r.license
        ? <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => { setPreviewUrl(r.license); setPreviewOpen(true); }}>查看</Button>
        : <span style={{ color: '#bbb' }}>未上传</span>,
    },
    {
      title: '执照有效期', width: 130,
      render: (_, r) => {
        if (!r.licenseValidUntil) return '-';
        const expired = dayjs(r.licenseValidUntil).isBefore(dayjs(), 'day');
        return expired
          ? <span style={{ color: '#ff4d4f' }}>{r.licenseValidUntil}（已过期）</span>
          : r.licenseValidUntil;
      },
    },
    { title: '状态', dataIndex: 'status', width: 100, render: v => <Tag color={STATUS_MAP[v]}>{v}</Tag> },
    { title: '备注', dataIndex: 'remark', width: 120, ellipsis: true },
    {
      title: '操作', width: 340, render: (_, r) => (
        <Space>
          <Button type="link" icon={<ShopOutlined />} onClick={() => openMaterials(r)}>查看物料</Button>
          <Button type="link" icon={<EditOutlined />} onClick={() => handleEdit(r)}>编辑</Button>
          {r.status !== '停用' && <Button type="link" onClick={() => handleStatus(r.id, '停用')}>停用</Button>}
          {r.status !== '黑名单' && <Button type="link" danger onClick={() => handleStatus(r.id, '黑名单')}>黑名单</Button>}
          {r.status !== '正常' && <Button type="link" onClick={() => handleStatus(r.id, '正常')}>恢复</Button>}
          <Button type="link" danger icon={<DeleteOutlined />} onClick={() => handleDelete(r)}>删除</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索供应商名称/编码/联系人/电话" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 350 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增供应商</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} />
      <Modal title={editing ? '编辑供应商' : '新增供应商'} open={modalOpen} onOk={handleOk} onCancel={() => setModalOpen(false)} width={600}>
        <Form form={form} layout="vertical">
          <Form.Item name="name" label="供应商全称" rules={[{ required: true, message: '请输入' }]}><Input /></Form.Item>
          <Form.Item name="shortName" label="简称"><Input /></Form.Item>
          <Space size="large">
            <Form.Item name="contact" label="联系人" rules={[{ required: true }]}><Input /></Form.Item>
            <Form.Item name="phone" label="联系电话" rules={[{ required: true }]}><Input /></Form.Item>
          </Space>
          <Form.Item label="营业执照">
            <Upload
              listType="picture-card"
              maxCount={1}
              fileList={fileList}
              beforeUpload={async (file) => {
                if (fileList.length > 0) {
                  message.warning('最多上传 1 张图片，请先删除已有图片');
                  return Upload.LIST_IGNORE;
                }
                const url = await readAsBase64(file);
                setFileList([{ uid: Date.now().toString(), name: file.name, status: 'done', url }]);
                return false;
              }}
              onChange={({ fileList: newFileList }) => {
                // 列表状态由 beforeUpload/onRemove 维护，此处仅同步删除后的空状态
                if (newFileList.length === 0) setFileList([]);
              }}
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
          <Form.Item name="licenseValidUntil" label="执照有效期" rules={[{ required: true, message: '请选择执照有效期' }]}>
            <DatePicker style={{ width: '100%' }} placeholder="请选择" />
          </Form.Item>
          <Form.Item name="remark" label="备注"><Input.TextArea rows={2} /></Form.Item>
        </Form>
      </Modal>

      {/* 营业执照预览弹窗 */}
      <Modal title="营业执照预览" open={previewOpen} footer={null} onCancel={() => setPreviewOpen(false)} width={1200} styles={{ body: { textAlign: 'center', padding: 24 } }}>
        {previewUrl && <Image src={previewUrl} alt="营业执照" style={{ width: '100%', maxHeight: '90vh', objectFit: 'contain' }} />}
      </Modal>

      {/* 查看该供应商提供的物料弹窗 */}
      <Modal title="该供应商提供的物料" open={materialOpen} onCancel={() => setMaterialOpen(false)} footer={null} width={820}>
        <Table
          rowKey="code"
          size="small"
          dataSource={materialList}
          pagination={false}
          locale={{ emptyText: '该供应商暂无提供物料' }}
          columns={[
            { title: '物料编码', dataIndex: 'code', width: 100 },
            { title: '物料名称', dataIndex: 'name', width: 140 },
            { title: '规格型号', dataIndex: 'model', width: 120 },
            { title: '物料属性', dataIndex: 'attribute', width: 90, render: v => <Tag>{v}</Tag> },
            { title: '报价（元）', dataIndex: 'quote', width: 100 },
            { title: '到货周期（天）', dataIndex: 'deliveryDays', width: 110 },
            {
              title: '报价有效期', dataIndex: 'quoteValidUntil', width: 120,
              render: v => {
                if (!v) return '-';
                const expired = dayjs(v).isBefore(dayjs(), 'day');
                return expired ? <span style={{ color: '#ff4d4f' }}>{v}（已过期）</span> : v;
              },
            },
            { title: '物料状态', dataIndex: 'status', width: 90, render: v => <Tag color={v === '启用' ? 'green' : 'default'}>{v}</Tag> },
          ]}
        />
      </Modal>
    </Card>
  );
}
