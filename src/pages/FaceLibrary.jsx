import { useState } from 'react';
import { Table, Button, Modal, Form, Input, Card, message, Space, Upload, Avatar } from 'antd';
import { PlusOutlined, EditOutlined, SearchOutlined, DeleteOutlined, UploadOutlined, UserOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';

export default function FaceLibrary() {
  const [list, setList] = useState(getData('faceLibrary'));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form] = Form.useForm();
  const [search, setSearch] = useState('');
  const [fileList, setFileList] = useState([]); // 人脸照片

  const save = async (d) => { setList(d); await setData('faceLibrary', d); };

  // 图片转 base64（刷新后仍可预览）
  const readAsBase64 = (file) => new Promise(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(file);
  });

  const filteredList = list.filter(p =>
    !search ||
    (p.name || '').includes(search) ||
    (p.phone || '').includes(search) ||
    (p.company || '').includes(search)
  );

  const handleAdd = () => { setEditing(null); setFileList([]); form.resetFields(); setModalOpen(true); };
  const handleEdit = (r) => {
    setEditing(r);
    setFileList(r.photo ? [{ uid: 'face', name: '人脸照片', status: 'done', url: r.photo }] : []);
    form.setFieldsValue({ name: r.name, phone: r.phone, company: r.company });
    setModalOpen(true);
  };

  const handleDelete = (record) => {
    Modal.confirm({
      title: '确认删除',
      content: `确认删除人脸「${record.name}」？删除后该人员将不再参与人脸识别匹配。`,
      okText: '确认删除',
      okType: 'danger',
      cancelText: '取消',
      onOk: async () => {
        await save(list.filter(p => p.id !== record.id));
        message.success('已删除');
      },
    });
  };

  const handleOk = async () => {
    const v = await form.validateFields();
    const payload = { ...v, photo: fileList.length > 0 ? fileList[0].url : '' };
    if (editing) {
      await save(list.map(p => p.id === editing.id ? { ...p, ...payload } : p));
      message.success('修改成功');
    } else {
      await save([...list, { ...payload, id: genId('FL'), createTime: new Date().toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-') }]);
      message.success('添加成功');
    }
    setModalOpen(false);
  };

  const columns = [
    {
      title: '人脸照片', dataIndex: 'photo', width: 100, align: 'center',
      render: v => <Avatar shape="square" size={52} src={v || undefined} icon={<UserOutlined />} />,
    },
    { title: '姓名', dataIndex: 'name', width: 140, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
    { title: '手机号码', dataIndex: 'phone', width: 160 },
    { title: '所属公司', dataIndex: 'company' },
    {
      title: '操作', width: 160, render: (_, r) => (
        <Space size={0}>
          <Button type="link" size="small" style={{ padding: '0 6px' }} icon={<EditOutlined />} onClick={() => handleEdit(r)}>编辑</Button>
          <Button type="link" size="small" danger style={{ padding: '0 6px' }} icon={<DeleteOutlined />} onClick={() => handleDelete(r)}>删除</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Input prefix={<SearchOutlined />} placeholder="搜索姓名/手机号码/所属公司" value={search} onChange={e => setSearch(e.target.value)} style={{ width: 320 }} allowClear />
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增人员</Button>
      </div>
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} />

      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>{editing ? '编辑人员' : '新增人员'}</span>}
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        width={560}
        okText="保存"
        cancelText="取消"
        styles={{ body: { paddingTop: 12 } }}
      >
        <Form form={form} layout="vertical">
          <Form.Item label={<span style={{ fontWeight: 500 }}>人脸照片</span>}>
            <Upload
              listType="picture-card"
              maxCount={1}
              fileList={fileList}
              beforeUpload={async (file) => {
                if (fileList.length > 0) {
                  message.warning('最多上传 1 张人脸照片，请先删除已有照片');
                  return Upload.LIST_IGNORE;
                }
                const url = await readAsBase64(file);
                setFileList([{ uid: Date.now().toString(), name: file.name, status: 'done', url }]);
                return false;
              }}
              onChange={({ fileList: newFileList }) => { if (newFileList.length === 0) setFileList([]); }}
              onRemove={() => setFileList([])}
            >
              {fileList.length === 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                  <UploadOutlined style={{ fontSize: 20, color: '#999' }} />
                  <span style={{ fontSize: 12, color: '#999' }}>点击上传</span>
                </div>
              )}
            </Upload>
            <div style={{ marginTop: 4, fontSize: 12, color: '#bbb' }}>建议上传清晰正面免冠照片，用于人脸识别比对</div>
          </Form.Item>
          <Form.Item name="name" label={<span style={{ fontWeight: 500 }}>姓名</span>} rules={[{ required: true, message: '请输入姓名' }]}>
            <Input placeholder="请输入姓名" />
          </Form.Item>
          <Form.Item name="phone" label={<span style={{ fontWeight: 500 }}>手机号码</span>} rules={[{ required: true, message: '请输入手机号码' }]}>
            <Input placeholder="请输入手机号码" />
          </Form.Item>
          <Form.Item name="company" label={<span style={{ fontWeight: 500 }}>所属公司</span>} rules={[{ required: true, message: '请输入所属公司' }]}>
            <Input placeholder="请输入所属公司" />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
