import { useState } from 'react';
import { Table, Button, Modal, Form, Input, Select, Card, message, Space, Tag, InputNumber, Checkbox } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const STATUSES = ['启用', '停用'];

export default function QuotationTemplate() {
  const [list, setList] = useState(getData('quotationTemplates') || []);
  const [catFilter, setCatFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [viewRecord, setViewRecord] = useState(null);
  const [form] = Form.useForm();
  const [items, setItems] = useState([]);
  const [materialList] = useState(getData('materialInfos') || []);
  const [templateCategory, setTemplateCategory] = useState('');

  const save = (d) => { setList(d); setData('quotationTemplates', d); };

  // 产品分类选项（从物料信息中提取）
  const allCategories = [...new Set(materialList.map(m => m.categoryName).filter(Boolean))];

  // 产品版本
  const allVersions = [...new Set(list.map(t => t.version).filter(Boolean))];

  // 报价模板类别选项（从产品组成表获取）
  const productCompositions = getData('productCompositions') || [];
  const templateCategoryOptions = [...new Set(productCompositions.map(p => p.category).filter(Boolean))];

  // 过滤列表
  const filteredList = list.filter(t => {
    const matchCat = !catFilter || t.category === catFilter;
    const matchName = !nameFilter || t.name.includes(nameFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchCat && matchName && matchStatus;
  });

  // 计算合计（仅勾选设备）
  const calcEquipmentTotal = (itemList) =>
    itemList.filter(i => i.checked).reduce((sum, i) => sum + (Number(i.factoryPrice) || 0) * (Number(i.quantity) || 0), 0);
  const calcQuoteTotal = (itemList) =>
    itemList.filter(i => i.checked).reduce((sum, i) => sum + (Number(i.guidePrice) || 0) * (Number(i.quantity) || 0), 0);

  // 根据报价模板类别自动带入配件
  const loadItemsFromComposition = (category) => {
    const composition = productCompositions.find(p => p.category === category);
    if (!composition) {
      setItems([]);
      return;
    }
    const newItems = (composition.items || []).map(item => {
      // 自动读取进货价（第一个供应商的quote）
      const material = materialList.find(m => m.code === item.materialCode);
      const purchasePrice = (material?.suppliers && material.suppliers.length > 0) ? material.suppliers[0].quote || 0 : 0;
      return {
        id: genId('QI'),
        materialId: material?.id || '',
        materialName: item.materialName,
        materialCode: item.materialCode || '',
        model: item.model || '',
        manufacturer: item.manufacturer || '',
        isKit: item.isKit,
        checked: item.isKit, // 必选设备默认勾选
        purchasePrice,
        factoryPrice: 0,
        guidePrice: 0,
        quantity: 1,
      };
    });
    setItems(newItems);
  };

  // 新增
  const handleAdd = () => {
    setEditing(null);
    setItems([]);
    setTemplateCategory('');
    form.resetFields();
    setModalOpen(true);
  };

  // 编辑
  const handleEdit = (record) => {
    setEditing(record);
    setItems(record.items || []);
    setTemplateCategory(record.templateCategory || '');
    form.setFieldsValue(record);
    setModalOpen(true);
  };

  // 查看
  const handleView = (record) => {
    setViewRecord(record);
    setViewModalOpen(true);
  };

  // 保存
  const handleOk = () => {
    form.validateFields().then(v => {
      if (!templateCategory) {
        message.warning('请选择报价模板类别');
        return;
      }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const record = {
        id: editing ? editing.id : genId('QT'),
        ...v,
        templateCategory,
        items,
        updater: '当前操作员',
        updateTime: now,
      };
      if (editing) {
        save(list.map(t => t.id === editing.id ? record : t));
        message.success('修改成功');
      } else {
        save([...list, record]);
        message.success('添加成功');
      }
      setModalOpen(false);
    });
  };

  // 删除配件
  const handleDeleteItem = (idx) => {
    setItems(items.filter((_, i) => i !== idx));
  };

  // 更新配件字段
  const handleUpdateItem = (idx, field, value) => {
    const updated = [...items];
    updated[idx] = { ...updated[idx], [field]: value };
    setItems(updated);
  };

  // 切换勾选
  const handleToggleCheck = (idx) => {
    const item = items[idx];
    if (item.isKit) return; // 必选设备不可取消
    handleUpdateItem(idx, 'checked', !item.checked);
  };

  const columns = [
    { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
    { title: '产品分类', dataIndex: 'category', width: 130 },
    { title: '产品版本', dataIndex: 'version', width: 160 },
    { title: '产品名称', dataIndex: 'name', width: 150 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => <Tag color={v === '启用' ? 'green' : 'red'}>{v}</Tag> },
    { title: '更新人', dataIndex: 'updater', width: 100 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 120, render: (_, r) => (
        <Space>
          <Button type="link" onClick={() => handleView(r)}>查看</Button>
          <Button type="link" onClick={() => handleEdit(r)}>编辑</Button>
        </Space>
      ),
    },
  ];

  const itemColumns = [
    { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
    {
      title: '勾选', width: 60, align: 'center',
      render: (_, __, idx) => {
        const item = items[idx];
        return (
          <Checkbox
            checked={item?.checked}
            disabled={item?.isKit}
            onChange={() => handleToggleCheck(idx)}
          />
        );
      },
    },
    { title: '配件名称', dataIndex: 'materialName', width: 150, render: (v, _, idx) => items[idx]?.materialName || '-' },
    { title: '配件编码', dataIndex: 'materialCode', width: 110, render: (v, _, idx) => items[idx]?.materialCode || '-' },
    { title: '型号规格', dataIndex: 'model', width: 130, render: (v, _, idx) => items[idx]?.model || '-' },
    { title: '厂家简称', dataIndex: 'manufacturer', width: 100, render: (v, _, idx) => items[idx]?.manufacturer || '-' },
    {
      title: '进货价', width: 90, align: 'right',
      render: (_, __, idx) => {
        const p = items[idx]?.purchasePrice;
        return p ? `${p}` : '-';
      },
    },
    {
      title: '出厂价', width: 110,
      render: (_, __, idx) => (
        <InputNumber size="small" min={0} precision={2} value={items[idx]?.factoryPrice} onChange={v => handleUpdateItem(idx, 'factoryPrice', v)} style={{ width: '100%' }} />
      ),
    },
    {
      title: '销售指导价', width: 110,
      render: (_, __, idx) => (
        <InputNumber size="small" min={0} precision={2} value={items[idx]?.guidePrice} onChange={v => handleUpdateItem(idx, 'guidePrice', v)} style={{ width: '100%' }} />
      ),
    },
    {
      title: '数量', width: 90,
      render: (_, __, idx) => (
        <InputNumber size="small" min={1} value={items[idx]?.quantity} onChange={v => handleUpdateItem(idx, 'quantity', v)} style={{ width: '100%' }} />
      ),
    },
    {
      title: '操作', width: 60, render: (_, __, idx) => (
        <Button type="link" danger size="small" onClick={() => handleDeleteItem(idx)}>删除</Button>
      ),
    },
  ];

  const viewColumns = [
    { title: '序号', width: 60, render: (_, __, idx) => idx + 1 },
    { title: '配件名称', dataIndex: 'materialName', width: 150 },
    { title: '配件编码', dataIndex: 'materialCode', width: 110 },
    { title: '型号规格', dataIndex: 'model', width: 130 },
    { title: '厂家简称', dataIndex: 'manufacturer', width: 100 },
    { title: '进货价', dataIndex: 'purchasePrice', width: 90, align: 'right', render: v => v || '-' },
    { title: '出厂价', dataIndex: 'factoryPrice', width: 110, align: 'right', render: v => v || '-' },
    { title: '销售指导价', dataIndex: 'guidePrice', width: 110, align: 'right', render: v => v || '-' },
    { title: '数量', dataIndex: 'quantity', width: 80, align: 'center' },
  ];

  return (
    <Card>
      {/* 搜索栏 */}
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <span>产品分类:</span>
        <Select value={catFilter} onChange={setCatFilter} style={{ width: 160 }} placeholder="请选择产品分类" allowClear options={allCategories.map(c => ({ value: c, label: c }))} />
        <span>产品名称:</span>
        <Input value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 180 }} placeholder="请输入产品名称" allowClear />
        <span>状态:</span>
        <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }} placeholder="请选择" allowClear options={STATUSES.map(s => ({ value: s, label: s }))} />
        <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
        <Button onClick={() => { setCatFilter(''); setNameFilter(''); setStatusFilter(''); }}>重置</Button>
      </div>

      {/* 新增按钮 */}
      <div style={{ marginBottom: 12 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={handleAdd}>新增</Button>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1100 }} />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={editing ? '编辑报价模板' : '新增报价模板'}
        open={modalOpen}
        onOk={handleOk}
        onCancel={() => setModalOpen(false)}
        width={1100}
        okText="保存"
        cancelText="取消"
      >
        <Form form={form} layout="vertical">
          <div style={{ display: 'flex', gap: 40 }}>
            <div style={{ flex: 1 }}>
              <Form.Item name="name" label="产品名称" rules={[{ required: true, message: '请输入' }]}><Input /></Form.Item>
              <Form.Item label="报价模板类别" rules={[{ required: true, message: '请选择' }]}>
                <Select
                  value={templateCategory}
                  onChange={(val) => {
                    if (items.length > 0) {
                      Modal.confirm({
                        title: '确认切换',
                        content: '切换报价模板类别将重置当前配件组成，是否继续？',
                        onOk: () => {
                          setTemplateCategory(val);
                          loadItemsFromComposition(val);
                        },
                      });
                    } else {
                      setTemplateCategory(val);
                      loadItemsFromComposition(val);
                    }
                  }}
                  placeholder="请选择报价模板类别"
                  options={templateCategoryOptions.map(c => ({ value: c, label: c }))}
                />
              </Form.Item>
            </div>
            <div style={{ flex: 1 }}>
              <Form.Item name="category" label="产品分类" rules={[{ required: true, message: '请选择' }]}>
                <Select placeholder="请选择" options={allCategories.map(c => ({ value: c, label: c }))} />
              </Form.Item>
              <Form.Item name="status" label="状态" initialValue="启用">
                <Select options={STATUSES.map(s => ({ value: s, label: s }))} />
              </Form.Item>
              <Form.Item name="version" label="产品版本">
                <Select placeholder="请选择" options={allVersions.map(v => ({ value: v, label: v }))} allowClear />
              </Form.Item>
            </div>
          </div>

          <div style={{ marginBottom: 8 }}>
            <span style={{ fontWeight: 'bold' }}>报价模版组成</span>
            <span style={{ marginLeft: 12, fontSize: 12, color: '#999' }}>
              选择报价模板类别后自动带入配件，必选设备不可取消勾选
            </span>
          </div>

          <Table
            columns={itemColumns}
            dataSource={items}
            rowKey={(r) => r.id}
            pagination={false}
            size="small"
            scroll={{ x: 1100 }}
            footer={() => (
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                <span>设备费合计：{calcEquipmentTotal(items).toFixed(2)}元</span>
                <span>报价合计：{calcQuoteTotal(items).toFixed(2)}元</span>
              </div>
            )}
          />
        </Form>
      </Modal>

      {/* 查看弹窗 */}
      <Modal
        title="查看报价模板"
        open={viewModalOpen}
        onCancel={() => setViewModalOpen(false)}
        footer={<Button onClick={() => setViewModalOpen(false)}>关闭</Button>}
        width={1100}
      >
        {viewRecord && (
          <div>
            <div style={{ marginBottom: 16, display: 'flex', gap: 40 }}>
              <div><strong>产品名称：</strong>{viewRecord.name}</div>
              <div><strong>报价模板类别：</strong>{viewRecord.templateCategory || '-'}</div>
              <div><strong>产品分类：</strong>{viewRecord.category}</div>
              <div><strong>产品版本：</strong>{viewRecord.version}</div>
              <div><strong>状态：</strong><Tag color={viewRecord.status === '启用' ? 'green' : 'red'}>{viewRecord.status}</Tag></div>
            </div>
            <Table
              columns={viewColumns}
              dataSource={viewRecord.items || []}
              rowKey="id"
              pagination={false}
              size="small"
              scroll={{ x: 1100 }}
              footer={() => (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold' }}>
                  <span>设备费合计：{calcEquipmentTotal(viewRecord.items || []).toFixed(2)}元</span>
                  <span>报价合计：{calcQuoteTotal(viewRecord.items || []).toFixed(2)}元</span>
                </div>
              )}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
