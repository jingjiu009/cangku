import { useState, useEffect } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Divider, Row, Col, Tree } from 'antd';
import { PlusOutlined, SearchOutlined, FolderOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const STATUS_OPTIONS = ['草稿', '待处理', '已作废', '已入库'];
const STATUS_COLOR = { '草稿': 'default', '待处理': 'processing', '已作废': 'default', '已入库': 'success' };

// 物料采购状态（按询价单状态映射，兼容旧状态名）
const PURCHASE_STATUS_MAP = {
  '待询价': { label: '待询价', color: 'blue' },
  '总经理审批': { label: '总经理审批中', color: 'orange' },
  '总经办审批': { label: '总经办审批中', color: 'purple' },
  '待采购': { label: '待采购', color: 'geekblue' },
  '采购中': { label: '采购中', color: 'cyan' },
  '采购入库': { label: '已入库', color: 'green' },
  '询价中': { label: '待询价', color: 'blue' },
  '待比价': { label: '待询价', color: 'blue' },
  '待审批': { label: '总经理审批中', color: 'orange' },
  '审批驳回': { label: '待询价', color: 'blue' },
  '已拆单': { label: '待采购', color: 'geekblue' },
  '已闭环': { label: '已入库', color: 'green' },
};

export default function PurchaseRequest() {
  const [list, setList] = useState(getData('purchaseRequests') || []);
  const materialInfos = (getData('materialInfos') || []).filter(m => m.status === '启用');
  const categories = getData('materialCategories') || [];

  // 数据兼容：历史'已撤回'状态 → '草稿'（幂等）
  useEffect(() => {
    const data = getData('purchaseRequests') || [];
    const hasOld = data.some(o => o.status === '已撤回');
    if (hasOld) {
      const mapped = data.map(o => o.status === '已撤回' ? { ...o, status: '草稿' } : o);
      setData('purchaseRequests', mapped);
      setList(mapped);
    }
  }, []);

  // 搜索
  const [titleFilter, setTitleFilter] = useState('');
  const [requesterFilter, setRequesterFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // 弹窗
  const [modalOpen, setModalOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [form] = Form.useForm();
  const [editing, setEditing] = useState(null);
  const [currentRecord, setCurrentRecord] = useState(null);
  const [materialRows, setMaterialRows] = useState([]);

  // 选择物料弹窗
  const [selectModalOpen, setSelectModalOpen] = useState(false);
  const [selectedKeys, setSelectedKeys] = useState([]);
  const [selectSearch, setSelectSearch] = useState('');
  const [selectCatFilter, setSelectCatFilter] = useState(null);

  const save = (d) => { setList(d); setData('purchaseRequests', d); };

  // 过滤
  const filteredList = list.filter(o => {
    const matchTitle = !titleFilter || o.title.includes(titleFilter);
    const matchRequester = !requesterFilter || o.requester.includes(requesterFilter);
    const matchStatus = statusFilter === 'all' || o.status === statusFilter;
    return matchTitle && matchRequester && matchStatus;
  });

  // 生成申请编号
  const genRequestNo = () => {
    const existCount = list.filter(o => o.requestNo && o.requestNo.startsWith('CGSQ')).length;
    return 'CGSQ' + String(existCount + 1).padStart(4, '0');
  };

  // 打开新增弹窗
  const openAddModal = () => {
    setEditing(null);
    setMaterialRows([]);
    form.resetFields();
    form.setFieldsValue({ requestNo: genRequestNo(), requester: '当前用户' });
    setModalOpen(true);
  };

  // 打开编辑弹窗
  const openEditModal = (record) => {
    setEditing(record);
    setMaterialRows(record.materials || []);
    form.setFieldsValue({
      requestNo: record.requestNo,
      title: record.title,
      requester: record.requester,
      arrivalDate: record.arrivalDate ? dayjs(record.arrivalDate) : null,
      purpose: record.purpose,
      remark: record.remark,
    });
    setModalOpen(true);
  };

  // 打开查看弹窗
  const openViewModal = (record) => {
    setCurrentRecord(record);
    setViewOpen(true);
  };

  // 构建分类树
  const buildCategoryTree = (list) => {
    const roots = list.filter(c => !c.parentId);
    return roots.map(root => ({
      key: root.id,
      title: root.name,
      icon: <FolderOutlined />,
      children: list.filter(c => c.parentId === root.id).map(ch => ({
        key: ch.id,
        title: ch.name,
        icon: <FolderOutlined />,
        children: [],
      })),
    }));
  };

  const categoryTree = buildCategoryTree(categories);

  // 打开选择物料弹窗
  const openSelectMaterial = () => {
    setSelectedKeys([]);
    setSelectSearch('');
    setSelectCatFilter(null);
    setSelectModalOpen(true);
  };

  // 确认选择物料
  const handleSelectConfirm = () => {
    if (selectedKeys.length === 0) {
      message.warning('请选择至少一个物料');
      return;
    }
    const usedIds = materialRows.filter(r => r.materialId).map(r => r.materialId);
    const newRows = selectedKeys
      .filter(key => !usedIds.includes(key))
      .map(key => {
        const mat = materialInfos.find(m => m.id === key);
        const firstSupplier = (mat.suppliers && mat.suppliers.length > 0) ? mat.suppliers[0] : null;
        return mat ? {
          id: genId('MR'),
          materialId: mat.id,
          materialCode: mat.code || '',
          materialName: mat.name,
          model: mat.model || '',
          manufacturer: mat.manufacturerShort || mat.manufacturer || '',
          unit: mat.unit || '',
          demandQty: 0,
          fastestArrivalDays: firstSupplier?.deliveryDays || '',
        } : null;
      })
      .filter(Boolean);
    if (newRows.length === 0) {
      message.warning('所选物料已全部添加');
      return;
    }
    setMaterialRows([...materialRows, ...newRows]);
    setSelectModalOpen(false);
    message.success(`已添加 ${newRows.length} 个物料`);
  };

  // 过滤选择物料列表
  const filteredMaterials = materialInfos.filter(m => {
    const matchSearch = !selectSearch || m.name.includes(selectSearch) || m.code?.includes(selectSearch);
    const matchCat = !selectCatFilter || m.categoryName === categories.find(c => c.id === selectCatFilter)?.name;
    return matchSearch && matchCat;
  });

  // 更新物料行
  const updateMaterialRow = (rowId, field, value) => {
    setMaterialRows(materialRows.map(r => {
      if (r.id !== rowId) return r;
      return { ...r, [field]: value };
    }));
  };

  // 移除物料行
  const removeMaterialRow = (rowId) => {
    setMaterialRows(materialRows.filter(r => r.id !== rowId));
  };

  // 保存（草稿或提交）
  const handleSave = (submit) => {
    form.validateFields().then(v => {
      if (materialRows.length === 0) {
        message.warning('请至少添加一个物料');
        return;
      }
      const hasEmptyQty = materialRows.some(r => !r.demandQty || r.demandQty <= 0);
      if (hasEmptyQty) {
        message.warning('请填写所有物料的需求数量');
        return;
      }

      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const record = {
        requestNo: v.requestNo,
        title: v.title,
        requester: v.requester,
        arrivalDate: v.arrivalDate ? v.arrivalDate.format('YYYY-MM-DD') : '',
        purpose: v.purpose || '',
        remark: v.remark || '',
        materials: materialRows,
        status: submit ? '待处理' : '草稿',
        submitTime: submit ? now : (editing?.submitTime || ''),
        creator: v.requester,
        createTime: editing ? editing.createTime : now,
        updateTime: now,
      };

      if (editing) {
        save(list.map(o => o.requestNo === editing.requestNo ? { ...o, ...record } : o));
        // 草稿首次提交时自动生成采购需求单
        if (submit && editing.status === '草稿') {
          autoGenerateDemand(record);
        }
        message.success(submit ? '已提交申请' : '草稿已保存');
      } else {
        save([...list, record]);
        // 提交时自动生成采购需求单
        if (submit) {
          autoGenerateDemand(record);
        }
        message.success(submit ? '采购申请已提交' : '草稿已保存');
      }
      setModalOpen(false);
    });
  };

  // 自动生成采购需求单
  const autoGenerateDemand = (request) => {
    const demands = getData('purchaseDemands') || [];
    // 询价单号取现有最大编号 + 1（不能用数量+1，删除过记录会导致编号重复）
    const maxNo = demands.reduce((max, d) => {
      const n = Number(String(d.demandNo || '').replace(/^CGXQ/, ''));
      return Number.isFinite(n) && n > max ? n : max;
    }, 0);
    const demandNo = 'CGXQ' + String(maxNo + 1).padStart(4, '0');
    const newDemand = {
      id: genId('DEMAND'),
      demandNo,
      requestId: request.requestNo,
      requestTitle: request.title,
      requester: request.requester,
      arrivalDate: request.arrivalDate,
      status: '待询价',
      materials: request.materials.map(m => ({
        ...m,
        quotes: [], // 供应商报价列表
        finalSupplierId: '',
      })),
      childOrders: [], // 拆分后的采购订单
      remark: '',
      createTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      updateTime: '',
    };
    const updatedDemands = [...demands, newDemand];
    setData('purchaseDemands', updatedDemands);
    console.log('[采购申请] 自动生成采购需求单:', demandNo);
  };

  // 作废
  const handleVoid = (record) => {
    Modal.confirm({
      title: '确认作废',
      content: `确定要作废申请「${record.title}」吗？`,
      onOk: () => {
        save(list.map(o => o.requestNo === record.requestNo ? { ...o, status: '已作废', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') } : o));
        message.success('已作废');
      },
    });
  };

  // 撤回 → 变回草稿（若询价单已进审批则禁止撤回，询价中则同步作废）
  const handleWithdraw = (record) => {
    const demands = getData('purchaseDemands') || [];
    const related = demands.filter(d => d.requestId === record.requestNo && d.status !== '已作废');
    const blocked = related.some(d => ['待审批', '审批驳回', '已拆单', '已闭环', '总经理审批', '总经办审批', '待采购', '采购中', '采购入库'].includes(d.status));
    if (blocked) {
      message.warning('该申请已进入审批流程，无法撤回');
      return;
    }
    // 待询价（含旧状态询价中/待比价）的询价单直接删除，不在采购询价页保留记录
    const removable = related.filter(d => ['待询价', '询价中', '待比价'].includes(d.status));
    if (removable.length > 0) {
      const removableNos = new Set(removable.map(d => d.demandNo));
      setData('purchaseDemands', demands.filter(d => !removableNos.has(d.demandNo)));
    }
    save(list.map(o => o.requestNo === record.requestNo ? { ...o, status: '草稿', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') } : o));
    message.success('已撤回，状态变为草稿，可编辑后重新提交');
  };

  // 物料采购状态（按申请编号反查询价单）
  const getMaterialPurchaseStatus = (request) => {
    // 草稿：尚未提交采购，显示待提交；已作废：不展示采购状态
    if (request.status === '草稿') return { label: '待提交', color: 'default' };
    if (request.status === '已作废') return null;
    const demands = getData('purchaseDemands') || [];
    const related = demands.filter(d => d.requestId === request.requestNo && d.status !== '已作废');
    const target = related.length > 0 ? related[related.length - 1] : null;
    if (!target) return { label: '待询价', color: 'default' };
    return PURCHASE_STATUS_MAP[target.status] || { label: target.status, color: 'default' };
  };

  // 表格列
  const columns = [
    { title: '申请编号', dataIndex: 'requestNo', width: 150 },
    { title: '需求申请标题', dataIndex: 'title', width: 180, ellipsis: true },
    { title: '需求人', dataIndex: 'requester', width: 80 },
    { title: '需求到货日期', dataIndex: 'arrivalDate', width: 120 },
    { title: '物料数量', width: 80, render: (_, r) => (r.materials?.length || 0) + ' 种' },
    { title: '提交时间', dataIndex: 'submitTime', width: 160, render: v => v || '-' },
    {
      title: '申请状态', dataIndex: 'status', width: 90,
      render: v => <Tag color={STATUS_COLOR[v] || 'default'}>{v}</Tag>,
    },
    {
      title: '操作', width: 200, fixed: 'right',
      render: (_, record) => (
        <Space>
          {record.status === '草稿' ? (
            <>
              <Button type="link" size="small" onClick={() => openEditModal(record)}>编辑</Button>
              <Button type="link" size="small" danger onClick={() => handleVoid(record)}>作废</Button>
            </>
          ) : (
            <Button type="link" size="small" onClick={() => openViewModal(record)}>查看详情</Button>
          )}
          {record.status === '待处理' && (
            <Button type="link" size="small" danger onClick={() => handleWithdraw(record)}>撤回</Button>
          )}
        </Space>
      ),
    },
  ];

  return (
    <Card>
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Input placeholder="需求申请标题" value={titleFilter} onChange={e => setTitleFilter(e.target.value)} style={{ width: 180 }} allowClear />
          <Input placeholder="需求人" value={requesterFilter} onChange={e => setRequesterFilter(e.target.value)} style={{ width: 120 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }}>
            <Select.Option value="all">全部状态</Select.Option>
            {STATUS_OPTIONS.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button onClick={() => { setTitleFilter(''); setRequesterFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAddModal}>新增采购申请</Button>
      </div>

      {/* 列表 */}
      <Table columns={columns} dataSource={filteredList} rowKey="requestNo" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />

      {/* 新增/编辑弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>{editing ? '编辑采购申请' : '新增采购申请'}</span>}
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        width={1000}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        <Form form={form} layout="vertical" requiredMark={false}>
          <Row gutter={[20, 0]}>
            <Col span={8}>
              <Form.Item name="requestNo" label="申请编号">
                <Input disabled style={{ background: '#f5f5f5' }} />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="title" label="需求申请标题" rules={[{ required: true, message: '请输入标题' }]}>
                <Input placeholder="例如：生产线物料采购" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="requester" label="需求人" rules={[{ required: true }]}>
                <Input placeholder="请输入需求人" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="arrivalDate" label="需求到货日期" rules={[{ required: true, message: '请选择日期' }]}>
                <DatePicker style={{ width: '100%' }} placeholder="请选择" />
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="purpose" label="采购用途">
                <Select placeholder="请选择">
                  <Select.Option value="生产需求">生产需求</Select.Option>
                  <Select.Option value="研发需求">研发需求</Select.Option>
                  <Select.Option value="办公需求">办公需求</Select.Option>
                  <Select.Option value="其他">其他</Select.Option>
                </Select>
              </Form.Item>
            </Col>
            <Col span={8}>
              <Form.Item name="remark" label="备注">
                <Input placeholder="请输入" />
              </Form.Item>
            </Col>
          </Row>

          <Divider style={{ margin: '12px 0 16px' }} />

          {/* 物料明细 */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <span style={{ fontWeight: 600, fontSize: 14 }}><span style={{ color: 'red' }}>*</span> 物料明细</span>
              <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openSelectMaterial}>选择物料</Button>
            </div>
            {materialRows.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 0', color: '#bbb', fontSize: 13, border: '1px dashed #d9d9d9', borderRadius: 6 }}>
                暂无物料，点击上方按钮添加
              </div>
            )}
            {materialRows.length > 0 && (
              <Table
                size="small"
                pagination={false}
                dataSource={materialRows}
                rowKey="id"
                scroll={{ x: 900 }}
                columns={[
                  { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 80 },
                  { title: '物料名称', dataIndex: 'materialName', width: 120 },
                  { title: '规格型号', dataIndex: 'model', width: 120 },
                  { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
                  { title: '单位', dataIndex: 'unit', width: 60 },
                  {
                    title: '需求数量', width: 100,
                    render: (_, record) => (
                      <InputNumber min={1} value={record.demandQty} size="small" style={{ width: 80 }} onChange={v => updateMaterialRow(record.id, 'demandQty', v || 0)} placeholder="请输入" />
                    ),
                  },
                  {
                    title: '最快到货周期', width: 100,
                    render: (_, record) => record.fastestArrivalDays ? `${record.fastestArrivalDays}天` : <span style={{ color: '#bbb' }}>-</span>,
                  },
                  {
                    title: '操作', width: 60,
                    render: (_, record) => (
                      <Button type="link" size="small" danger onClick={() => removeMaterialRow(record.id)}>移除</Button>
                    ),
                  },
                ]}
              />
            )}
          </div>
        </Form>

        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 20, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => setModalOpen(false)}>取消</Button>
          <Button style={{ background: '#52c41a', borderColor: '#52c41a' }} type="primary" onClick={() => handleSave(false)}>保存草稿</Button>
          <Button type="primary" onClick={() => handleSave(true)}>提交申请</Button>
        </div>
      </Modal>

      {/* 选择物料弹窗 */}
      <Modal title="选择物料" open={selectModalOpen} onOk={handleSelectConfirm} onCancel={() => setSelectModalOpen(false)} width={1000}>
        <div style={{ display: 'flex', gap: 16 }}>
          <div style={{ width: 180, borderRight: '1px solid #f0f0f0', paddingRight: 16 }}>
            <div style={{ fontWeight: 'bold', marginBottom: 8 }}>物料分类</div>
            <Tree
              treeData={categoryTree}
              selectedKeys={selectCatFilter ? [selectCatFilter] : []}
              onSelect={(keys) => setSelectCatFilter(keys[0] || null)}
              defaultExpandAll
            />
          </div>
          <div style={{ flex: 1 }}>
            <Input placeholder="搜索物料名称/编码" value={selectSearch} onChange={e => setSelectSearch(e.target.value)} style={{ width: 220, marginBottom: 12 }} allowClear />
            <Table
              size="small"
              rowSelection={{ type: 'checkbox', selectedRowKeys: selectedKeys, onChange: setSelectedKeys }}
              columns={[
                { title: '物料编码', dataIndex: 'code', width: 80 },
                { title: '物料名称', dataIndex: 'name', width: 130 },
                { title: '规格型号', dataIndex: 'model', width: 140 },
                { title: '生产厂家', dataIndex: 'manufacturerShort', width: 100 },
                { title: '单位', dataIndex: 'unit', width: 60 },
              ]}
              dataSource={filteredMaterials}
              rowKey="id"
              pagination={{ pageSize: 8 }}
              scroll={{ x: 600 }}
            />
          </div>
        </div>
      </Modal>

      {/* 查看弹窗 */}
      <Modal title="采购申请详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {currentRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>申请编号：</b>{currentRecord.requestNo}</div>
              <div><b>需求申请标题：</b>{currentRecord.title}</div>
              <div><b>需求人：</b>{currentRecord.requester}</div>
              <div><b>需求到货日期：</b>{currentRecord.arrivalDate}</div>
              <div><b>采购用途：</b>{currentRecord.purpose || '-'}</div>
              <div><b>申请状态：</b><Tag color={STATUS_COLOR[currentRecord.status]}>{currentRecord.status}</Tag></div>
              <div><b>提交时间：</b>{currentRecord.submitTime || '-'}</div>
              <div><b>备注：</b>{currentRecord.remark || '-'}</div>
            </div>
            <Divider />
            <div style={{ fontWeight: 600, marginBottom: 8 }}>物料明细</div>
            <Table
              size="small"
              pagination={false}
              dataSource={currentRecord.materials || []}
              rowKey="id"
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '生产厂家', dataIndex: 'manufacturer' },
                { title: '单位', dataIndex: 'unit' },
                { title: '需求数量', dataIndex: 'demandQty' },
                { title: '最快到货周期', dataIndex: 'fastestArrivalDays', render: v => v ? `${v}天` : '-' },
                {
                  title: '采购状态', width: 110,
                  render: () => {
                    const st = getMaterialPurchaseStatus(currentRecord);
                    return st ? <Tag color={st.color}>{st.label}</Tag> : '-';
                  },
                },
              ]}
            />
          </div>
        )}
      </Modal>
    </Card>
  );
}
