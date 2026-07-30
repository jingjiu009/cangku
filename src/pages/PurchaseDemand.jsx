import { useState } from 'react';
import { Table, Button, Modal, Form, Select, InputNumber, DatePicker, Input, Card, message, Space, Tag, Divider, Row, Col, Popconfirm } from 'antd';
import { SearchOutlined, AuditOutlined, EyeOutlined, PlusOutlined, StarFilled, StarOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const DEMAND_STATUS = ['待比价', '待审批', '审批驳回', '已拆单', '已闭环'];
const STATUS_COLOR = { '待比价': 'default', '待审批': 'processing', '审批驳回': 'error', '已拆单': 'warning', '已闭环': 'success' };

export default function PurchaseDemand() {
  const [list, setList] = useState(getData('purchaseDemands') || []);
  const suppliers = (getData('suppliers') || []).filter(s => s.status === '正常');
  const materialInfos = getData('materialInfos') || [];
  const purchaseOrders = getData('purchaseOrders') || [];

  // 搜索
  const [demandNoFilter, setDemandNoFilter] = useState('');
  const [requestIdFilter, setRequestIdFilter] = useState('');
  const [supplierFilter, setSupplierFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // 比价弹窗
  const [compareOpen, setCompareOpen] = useState(false);
  const [currentDemand, setCurrentDemand] = useState(null);
  const [compareMaterials, setCompareMaterials] = useState([]); // 每个物料带多个供应商报价
  const [compareRemark, setCompareRemark] = useState('');
  const [recommended, setRecommended] = useState({}); // materialId -> supplierId 推荐成交

  // 审批弹窗
  const [approveOpen, setApproveOpen] = useState(false);
  const [approveDemand, setApproveDemand] = useState(null);
  const [approveOpinion, setApproveOpinion] = useState('');
  const [approveRemark, setApproveRemark] = useState('');
  const [finalSuppliers, setFinalSuppliers] = useState({}); // materialId -> supplierId

  // 查看弹窗
  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  // 更换供应商弹窗
  const [changeSupOpen, setChangeSupOpen] = useState(false);
  const [changeSupMat, setChangeSupMat] = useState(null); // 当前更换供应商的物料

  const save = (d) => { setList(d); setData('purchaseDemands', d); };

  // 过滤
  const filteredList = list.filter(d => {
    const matchNo = !demandNoFilter || d.demandNo.includes(demandNoFilter);
    const matchReq = !requestIdFilter || d.requestId.includes(requestIdFilter);
    const matchStatus = statusFilter === 'all' || d.status === statusFilter;
    return matchNo && matchReq && matchStatus;
  });

  // 获取子订单（已拆分的采购订单）
  const getChildOrders = (demand) => {
    if (!demand.childOrders || demand.childOrders.length === 0) return [];
    return demand.childOrders.map(co => {
      const po = purchaseOrders.find(o => o.orderNo === co.orderNo);
      return {
        key: demand.demandNo + '_' + co.orderNo,
        orderNo: co.orderNo,
        supplierName: co.supplierName || po?.supplierName || '',
        materialCount: co.materialCount || po?.items?.length || 0,
        totalAmount: co.totalAmount || po?.totalAmount || 0,
        orderStatus: co.orderStatus || po?.status || '待付款',
      };
    });
  };

  // 打开比价弹窗
  const openCompareModal = (demand) => {
    setCurrentDemand(demand);
    // 初始化比价数据：从物料信息中自动带入前3个供应商报价
    const mats = (demand.materials || []).map(m => {
      // 如果已有报价则使用已有数据
      if (m.quotes && m.quotes.length > 0) {
        return { ...m };
      }
      // 从物料信息中查找该物料的供应商
      const matInfo = materialInfos.find(mi => mi.code === m.materialCode || mi.name === m.materialName);
      const matSuppliers = (matInfo?.suppliers || []).filter(s => s.name).slice(0, 3);
      const quotes = matSuppliers.length > 0
        ? matSuppliers.map(s => {
            // 从供应商档案中匹配ID
            const archiveSup = suppliers.find(a => a.name === s.name);
            return {
              id: genId('Q'),
              supplierId: archiveSup?.id || s.name,
              supplierName: s.name,
              unitPrice: s.quote ? Number(s.quote) : 0,
              deliveryDays: s.deliveryDays || '',
              quoteValidUntil: s.quoteValidUntil || '',
              minOrder: 0,
              remark: '',
            };
          })
        : [{ id: genId('Q'), supplierId: '', supplierName: '', unitPrice: 0, deliveryDays: '', quoteValidUntil: '', minOrder: 0, remark: '' }];
      return { ...m, quotes };
    });
    setCompareMaterials(mats);
    setCompareRemark(demand.remark || '');
    // 恢复之前保存的推荐
    const rec = {};
    mats.forEach(m => { if (m.recommendedSupplierId) rec[m.materialId] = m.recommendedSupplierId; });
    setRecommended(rec);
    setCompareOpen(true);
  };

  // 添加供应商报价
  const addQuote = (matIdx) => {
    const newMats = [...compareMaterials];
    const quotes = newMats[matIdx].quotes || [];
    newMats[matIdx] = {
      ...newMats[matIdx],
      quotes: [...quotes, { id: genId('Q'), supplierId: '', supplierName: '', unitPrice: 0, deliveryDays: '', quoteValidUntil: '', minOrder: 0, remark: '' }],
    };
    setCompareMaterials(newMats);
  };

  // 更新报价
  const updateQuote = (matIdx, quoteIdx, field, value) => {
    const newMats = [...compareMaterials];
    const quotes = [...(newMats[matIdx].quotes || [])];
    quotes[quoteIdx] = { ...quotes[quoteIdx], [field]: value };
    // 如果修改了供应商，自动填充名称
    if (field === 'supplierId') {
      const sup = suppliers.find(s => s.id === value);
      quotes[quoteIdx].supplierName = sup?.name || '';
    }
    newMats[matIdx] = { ...newMats[matIdx], quotes };
    setCompareMaterials(newMats);
  };

  // 删除报价
  const removeQuote = (matIdx, quoteIdx) => {
    const newMats = [...compareMaterials];
    const quotes = (newMats[matIdx].quotes || []).filter((_, i) => i !== quoteIdx);
    newMats[matIdx] = { ...newMats[matIdx], quotes };
    setCompareMaterials(newMats);
  };

  // 保存比价草稿
  const saveCompareDraft = () => {
    const updated = list.map(d => {
      if (d.demandNo !== currentDemand.demandNo) return d;
      const matsWithRec = compareMaterials.map(m => ({ ...m, recommendedSupplierId: recommended[m.materialId] || '' }));
      return { ...d, materials: matsWithRec, remark: compareRemark, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    });
    save(updated);
    message.success('比价草稿已保存');
    setCompareOpen(false);
  };

  // 提交审批
  const submitApproval = () => {
    // 校验每个物料至少有一个报价
    const hasEmpty = compareMaterials.some(m => !m.quotes || m.quotes.length === 0 || m.quotes.every(q => !q.supplierId));
    if (hasEmpty) {
      message.warning('请为每个物料至少添加一个供应商报价');
      return;
    }
    // 校验每个物料已推荐成交供应商
    const noRec = compareMaterials.filter(m => !recommended[m.materialId]);
    if (noRec.length > 0) {
      message.warning(`请为${noRec.map(m => m.materialName).join('、')}推荐成交供应商`);
      return;
    }
    const matsWithRec = compareMaterials.map(m => ({ ...m, recommendedSupplierId: recommended[m.materialId] || '' }));
    const updated = list.map(d => {
      if (d.demandNo !== currentDemand.demandNo) return d;
      return { ...d, materials: matsWithRec, remark: compareRemark, status: '待审批', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    });
    save(updated);
    message.success('已提交审批');
    setCompareOpen(false);
  };

  // 打开审批弹窗
  const openApproveModal = (demand) => {
    setApproveDemand(demand);
    setApproveOpinion('');
    setApproveRemark('');
    // 初始化每个物料的默认供应商：优先取采购员推荐的，否则取第一个报价的供应商
    const fs = {};
    (demand.materials || []).forEach(m => {
      if (m.recommendedSupplierId) {
        fs[m.materialId] = m.recommendedSupplierId;
      } else if (m.quotes && m.quotes.length > 0) {
        fs[m.materialId] = m.quotes[0].supplierId;
      }
    });
    setFinalSuppliers(fs);
    setApproveOpen(true);
  };

  // 审批通过（自动拆单）
  const handleApprovePass = () => {
    if (!approveOpinion || approveOpinion !== 'pass') {
      message.warning('请选择审批意见');
      return;
    }
    // 按供应商分组
    const supplierGroups = {};
    (approveDemand.materials || []).forEach(m => {
      const supId = finalSuppliers[m.materialId];
      if (!supId) {
        message.warning(`物料「${m.materialName}」未选定供应商`);
        return;
      }
      const sup = suppliers.find(s => s.id === supId);
      const quote = m.quotes?.find(q => q.supplierId === supId);
      if (!supplierGroups[supId]) {
        supplierGroups[supId] = { supplierId: supId, supplierName: sup?.name || '', materials: [] };
      }
      supplierGroups[supId].materials.push({
        materialId: m.materialId,
        materialCode: m.materialCode,
        materialName: m.materialName,
        model: m.model,
        manufacturer: m.manufacturer,
        unit: m.unit,
        demandQty: m.demandQty,
        purchaseQty: m.demandQty,
        unitPrice: quote?.unitPrice || 0,
        subtotal: (m.demandQty || 0) * (quote?.unitPrice || 0),
      });
    });

    // 生成采购订单
    const orders = getData('purchaseOrders') || [];
    const newChildOrders = [];
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    Object.values(supplierGroups).forEach((group, idx) => {
      const existCount = orders.filter(o => o.orderNo && typeof o.orderNo === 'string' && o.orderNo.startsWith('CG')).length;
      const orderNo = 'CG' + String(existCount + idx + 1).padStart(4, '0');
      const totalAmount = group.materials.reduce((sum, m) => sum + m.subtotal, 0);
      const newOrder = {
        orderNo,
        demandNo: approveDemand.demandNo,
        requestId: approveDemand.requestId,
        supplierId: group.supplierId,
        supplierName: group.supplierName,
        purchaser: '当前采购员',
        items: group.materials,
        totalAmount,
        status: '待付款',
        paymentMethod: '',
        paymentInfo: null,
        approveInfo: {
          approver: '采购经理',
          approveTime: now,
          approveResult: '审批通过',
          approveRemark: approveRemark || '',
        },
        createTime: now,
        updateTime: '',
      };
      orders.push(newOrder);
      newChildOrders.push({
        orderNo,
        supplierName: group.supplierName,
        materialCount: group.materials.length,
        totalAmount,
        orderStatus: '待付款',
      });
    });
    setData('purchaseOrders', orders);

    // 更新需求单状态
    const updated = list.map(d => {
      if (d.demandNo !== approveDemand.demandNo) return d;
      return { ...d, status: '已拆单', childOrders: newChildOrders, approveRemark: approveRemark, approveTime: now, updateTime: now };
    });
    save(updated);
    message.success(`审批通过，已生成 ${newChildOrders.length} 张采购订单`);
    setApproveOpen(false);
  };

  // 审批驳回
  const handleApproveReject = () => {
    if (!approveRemark) {
      message.warning('请填写驳回原因');
      return;
    }
    const updated = list.map(d => {
      if (d.demandNo !== approveDemand.demandNo) return d;
      return { ...d, status: '审批驳回', approveRemark: approveRemark, approveTime: dayjs().format('YYYY-MM-DD HH:mm:ss'), updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    });
    save(updated);
    message.success('已驳回');
    setApproveOpen(false);
  };

  // 查看
  const openViewModal = (demand) => {
    setViewRecord(demand);
    setViewOpen(true);
  };

  // 父节点表格列
  const parentColumns = [
    { title: '采购需求单号', dataIndex: 'demandNo', width: 140 },
    { title: '关联申请单号', dataIndex: 'requestId', width: 140 },
    { title: '需求申请标题', dataIndex: 'requestTitle', width: 180, render: v => v || '-' },
    { title: '发起人', dataIndex: 'requester', width: 100, render: v => v || '-' },
    { title: '需求到货日期', dataIndex: 'arrivalDate', width: 120 },
    { title: '发起时间', dataIndex: 'createTime', width: 160 },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: v => <Tag color={STATUS_COLOR[v] || 'default'}>{v}</Tag>,
    },
    {
      title: '操作', width: 150, fixed: 'right',
      render: (_, record) => (
        <Space>
          {(record.status === '待比价') && (
            <Button type="link" size="small" icon={<AuditOutlined />} onClick={() => openCompareModal(record)}>去处理</Button>
          )}
          {record.status === '待审批' && (
            <Button type="link" size="small" icon={<AuditOutlined />} onClick={() => openApproveModal(record)}>审批</Button>
          )}
          <Button type="link" size="small" icon={<EyeOutlined />} onClick={() => openViewModal(record)}>查看</Button>
        </Space>
      ),
    },
  ];

  // 子节点表格列
  const childColumns = [
    { title: '订单编号', dataIndex: 'orderNo', width: 150 },
    { title: '供应商名称', dataIndex: 'supplierName', width: 160 },
    { title: '物料种类', dataIndex: 'materialCount', width: 80, render: v => v + ' 种' },
    { title: '订单金额', dataIndex: 'totalAmount', width: 120, render: v => `¥${v?.toFixed(2) || '0.00'}` },
    {
      title: '订单状态', dataIndex: 'orderStatus', width: 100,
      render: v => <Tag color={v === '待付款' ? 'orange' : v === '已付款待入库' ? 'blue' : v === '全部入库' ? 'green' : 'default'}>{v}</Tag>,
    },
  ];

  // 树形数据展开
  const expandedRowRender = (record) => {
    const childData = getChildOrders(record);
    if (childData.length === 0) return <div style={{ padding: '8px 0', color: '#999' }}>暂无拆分的采购订单</div>;
    return <Table size="small" columns={childColumns} dataSource={childData} pagination={false} rowKey="key" />;
  };

  return (
    <Card>
      {/* 搜索区域 */}
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Space wrap>
          <Input placeholder="需求单号" value={demandNoFilter} onChange={e => setDemandNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="关联申请编号" value={requestIdFilter} onChange={e => setRequestIdFilter(e.target.value)} style={{ width: 160 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }}>
            <Select.Option value="all">全部状态</Select.Option>
            {DEMAND_STATUS.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button onClick={() => { setDemandNoFilter(''); setRequestIdFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
      </div>

      {/* 树形列表 */}
      <Table
        columns={parentColumns}
        dataSource={filteredList}
        rowKey="demandNo"
        pagination={{ pageSize: 10 }}
        scroll={{ x: 1200 }}
        expandable={{
          expandedRowRender,
          rowExpandable: () => true,
        }}
      />

      {/* 比价弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>供应商比价</span>}
        open={compareOpen}
        onCancel={() => setCompareOpen(false)}
        width={1100}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        {currentDemand && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
              <div><b>需求单号：</b>{currentDemand.demandNo}</div>
              <div><b>关联申请：</b>{currentDemand.requestId}</div>
              <div><b>需求到货日期：</b>{currentDemand.arrivalDate}</div>
            </div>

            {compareMaterials.map((mat, matIdx) => (
              <div key={mat.id} style={{ marginBottom: 20, padding: '16px 20px', background: '#fafbfc', borderRadius: 8, border: '1px solid #f0f0f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <Space>
                    <Tag color="blue">{mat.materialName}</Tag>
                    <span style={{ color: '#666', fontSize: 12 }}>需求数量: {mat.demandQty}</span>
                    <span style={{ color: '#666', fontSize: 12 }}>规格: {mat.model}</span>
                  </Space>
                  <Button type="dashed" size="small" icon={<PlusOutlined />} onClick={() => addQuote(matIdx)}>添加供应商报价</Button>
                </div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={mat.quotes || []}
                  rowKey="id"
                  columns={[
                    { title: '推荐成交', width: 70, render: (_, r) => (
                      r.supplierId ? (
                        <Button
                          type="text"
                          size="small"
                          icon={recommended[mat.materialId] === r.supplierId ? <StarFilled style={{ color: '#faad14' }} /> : <StarOutlined style={{ color: '#d9d9d9' }} />}
                          onClick={() => setRecommended({ ...recommended, [mat.materialId]: r.supplierId })}
                          title={recommended[mat.materialId] === r.supplierId ? '已推荐' : '点击推荐'}
                        />
                      ) : null
                    )},
                    { title: '供应商', width: 180, render: (_, r, qIdx) => (
                      <Select size="small" value={r.supplierId || undefined} placeholder="选择供应商" style={{ width: 160 }} onChange={v => updateQuote(matIdx, qIdx, 'supplierId', v)} showSearch optionFilterProp="label">
                        {suppliers.map(s => <Select.Option key={s.id} value={s.id}>{s.name}</Select.Option>)}
                      </Select>
                    )},
                    { title: '单品报价(元)', width: 110, render: (_, r, qIdx) => (
                      <InputNumber size="small" min={0} precision={2} value={r.unitPrice} style={{ width: 90 }} onChange={v => updateQuote(matIdx, qIdx, 'unitPrice', v || 0)} />
                    )},
                    { title: '到货周期', width: 80, render: (_, r) => r.deliveryDays ? `${r.deliveryDays}天` : <span style={{ color: '#bbb' }}>-</span> },
                    { title: '报价有效期', width: 100, render: (_, r) => r.quoteValidUntil || <span style={{ color: '#bbb' }}>-</span> },
                    { title: '报价备注', width: 130, render: (_, r, qIdx) => (
                      <Input size="small" value={r.remark} style={{ width: 110 }} onChange={e => updateQuote(matIdx, qIdx, 'remark', e.target.value)} />
                    )},
                    { title: '操作', width: 50, render: (_, r, qIdx) => (
                      <Button type="link" size="small" danger onClick={() => removeQuote(matIdx, qIdx)}>删除</Button>
                    )},
                  ]}
                />
              </div>
            ))}

            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 4, fontWeight: 500 }}>比价备注</div>
              <Input.TextArea rows={2} value={compareRemark} onChange={e => setCompareRemark(e.target.value)} placeholder="请输入比价备注" />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              <Button onClick={() => setCompareOpen(false)}>取消</Button>
              <Button style={{ background: '#52c41a', borderColor: '#52c41a' }} type="primary" onClick={saveCompareDraft}>保存草稿</Button>
              <Button type="primary" onClick={submitApproval}>提交审批</Button>
            </div>
          </>
        )}
      </Modal>

      {/* 审批弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>经理审批</span>}
        open={approveOpen}
        onCancel={() => setApproveOpen(false)}
        width={900}
        footer={null}
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        {approveDemand && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
              <div><b>需求单号：</b>{approveDemand.demandNo}</div>
              <div><b>关联申请：</b>{approveDemand.requestId}</div>
              <div><b>需求到货日期：</b>{approveDemand.arrivalDate}</div>
            </div>

            <div style={{ fontWeight: 600, marginBottom: 8 }}>物料报价明细 - 确认最终供应商</div>
            {(approveDemand.materials || []).map((mat, matIdx) => {
              const recId = mat.recommendedSupplierId;
              const recName = recId ? (mat.quotes?.find(q => q.supplierId === recId)?.supplierName || '') : '';
              const selectedSupId = finalSuppliers[mat.materialId];
              const selectedSupName = selectedSupId ? (mat.quotes?.find(q => q.supplierId === selectedSupId)?.supplierName || suppliers.find(s => s.id === selectedSupId)?.name || '') : '';
              return (
              <div key={mat.id} style={{ marginBottom: 16, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <div>
                    <Tag color="blue">{mat.materialName}</Tag>
                    <span style={{ color: '#666', fontSize: 12 }}>需求数量: {mat.demandQty}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8, padding: '8px 12px', background: selectedSupName ? '#f6ffed' : '#fffbe6', borderRadius: 6, border: `1px solid ${selectedSupName ? '#b7eb8f' : '#ffe58f'}` }}>
                  {recName && (
                    <Tag color="gold" icon={<StarFilled />}>采购员推荐：{recName}</Tag>
                  )}
                  {selectedSupName && selectedSupName !== recName && (
                    <Tag color="green">当前选定：{selectedSupName}</Tag>
                  )}
                  {!selectedSupName && <span style={{ color: '#faad14' }}>未选定供应商</span>}
                  <Button type="link" size="small" onClick={() => { setChangeSupMat(mat); setChangeSupOpen(true); }}>更换供应商</Button>
                </div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={mat.quotes || []}
                  rowKey="id"
                  columns={[
                    { title: '供应商', dataIndex: 'supplierName' },
                    { title: '报价', dataIndex: 'unitPrice', render: v => `¥${v}` },
                    { title: '到货周期', dataIndex: 'deliveryDays', render: v => v ? `${v}天` : '-' },
                    { title: '报价有效期', dataIndex: 'quoteValidUntil', render: v => v || '-' },
                    { title: '备注', dataIndex: 'remark' },
                  ]}
                />
              </div>
              );
            })}

            <Divider />

            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8, fontWeight: 500 }}>
                <span style={{ color: 'red' }}>*</span> 审批意见
              </div>
              <Select value={approveOpinion} onChange={setApproveOpinion} style={{ width: 200 }} placeholder="请选择">
                <Select.Option value="pass">审批通过（将自动按供应商拆单）</Select.Option>
                <Select.Option value="reject">审批驳回</Select.Option>
              </Select>
            </div>
            {approveOpinion === 'reject' && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ marginBottom: 8, fontWeight: 500 }}>
                  <span style={{ color: 'red' }}>*</span> 驳回原因
                </div>
                <Input.TextArea rows={2} value={approveRemark} onChange={e => setApproveRemark(e.target.value)} placeholder="请填写驳回原因" />
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
              <Button onClick={() => setApproveOpen(false)}>取消</Button>
              {approveOpinion === 'reject' && (
                <Button type="primary" danger onClick={handleApproveReject}>确认驳回</Button>
              )}
              {approveOpinion === 'pass' && (
                <Button type="primary" onClick={handleApprovePass}>审批通过</Button>
              )}
            </div>
          </>
        )}
      </Modal>

      {/* 查看弹窗 */}
      <Modal title="采购需求单详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>需求单号：</b>{viewRecord.demandNo}</div>
              <div><b>关联申请：</b>{viewRecord.requestId}</div>
              <div><b>需求到货日期：</b>{viewRecord.arrivalDate}</div>
              <div><b>状态：</b><Tag color={STATUS_COLOR[viewRecord.status]}>{viewRecord.status}</Tag></div>
              <div><b>创建时间：</b>{viewRecord.createTime}</div>
              <div><b>备注：</b>{viewRecord.remark || '-'}</div>
            </div>
            <Divider />
            <div style={{ fontWeight: 600, marginBottom: 8 }}>物料报价明细</div>
            {(viewRecord.materials || []).map((mat, idx) => (
              <div key={mat.id || idx} style={{ marginBottom: 12, padding: '12px 16px', background: '#fafbfc', borderRadius: 8 }}>
                <div style={{ marginBottom: 8 }}>
                  <Tag color="blue">{mat.materialName}</Tag>
                  <span style={{ color: '#666', fontSize: 12 }}>需求数量: {mat.demandQty}</span>
                  {mat.finalSupplierId && <span style={{ color: '#52c41a', fontSize: 12, marginLeft: 8 }}>最终供应商: {suppliers.find(s => s.id === mat.finalSupplierId)?.name}</span>}
                </div>
                {mat.quotes && mat.quotes.length > 0 && (
                  <Table
                    size="small"
                    pagination={false}
                    dataSource={mat.quotes}
                    rowKey="id"
                    columns={[
                      { title: '供应商', dataIndex: 'supplierName' },
                      { title: '报价', dataIndex: 'unitPrice', render: v => `¥${v}` },
                      { title: '起订量', dataIndex: 'minOrder' },
                      { title: '备注', dataIndex: 'remark' },
                    ]}
                  />
                )}
              </div>
            ))}
            {viewRecord.childOrders && viewRecord.childOrders.length > 0 && (
              <>
                <Divider />
                <div style={{ fontWeight: 600, marginBottom: 8 }}>已拆分采购订单</div>
                <Table
                  size="small"
                  pagination={false}
                  dataSource={viewRecord.childOrders}
                  rowKey="orderNo"
                  columns={[
                    { title: '订单编号', dataIndex: 'orderNo' },
                    { title: '供应商', dataIndex: 'supplierName' },
                    { title: '物料种类', dataIndex: 'materialCount', render: v => v + ' 种' },
                    { title: '订单金额', dataIndex: 'totalAmount', render: v => `¥${v?.toFixed(2)}` },
                    { title: '状态', dataIndex: 'orderStatus', render: v => <Tag>{v}</Tag> },
                  ]}
                />
              </>
            )}
          </div>
        )}
      </Modal>

      {/* 更换供应商弹窗 */}
      <Modal
        title={<span style={{ fontSize: 16, fontWeight: 600 }}>更换供应商 - {changeSupMat?.materialName}</span>}
        open={changeSupOpen}
        onCancel={() => setChangeSupOpen(false)}
        width={700}
        footer={
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <Button onClick={() => setChangeSupOpen(false)}>取消</Button>
            <Button type="primary" onClick={() => setChangeSupOpen(false)}>确认选择</Button>
          </div>
        }
        styles={{ body: { maxHeight: '60vh', overflowY: 'auto', padding: '4px 24px 16px' } }}
      >
        {changeSupMat && (() => {
          const matInfo = materialInfos.find(mi => mi.code === changeSupMat.materialCode || mi.name === changeSupMat.materialName);
          const allSuppliers = (matInfo?.suppliers || []).filter(s => s.name);
          const currentSupId = finalSuppliers[changeSupMat.materialId];
          return (
            <>
              <div style={{ marginBottom: 12, color: '#666' }}>请选择该物料的供应商（当前已选：<b style={{ color: '#1677ff' }}>{currentSupId ? (changeSupMat.quotes?.find(q => q.supplierId === currentSupId)?.supplierName || suppliers.find(s => s.id === currentSupId)?.name || '-') : '未选定'}</b>）</div>
              <Table
                size="small"
                pagination={false}
                dataSource={allSuppliers}
                rowKey={(r) => r.name}
                onRow={(record) => {
                  const archiveSup = suppliers.find(a => a.name === record.name);
                  const supId = archiveSup?.id || record.name;
                  const isSelected = currentSupId === supId;
                  return {
                    style: { cursor: 'pointer', background: isSelected ? '#e6f4ff' : undefined },
                    onClick: () => setFinalSuppliers({ ...finalSuppliers, [changeSupMat.materialId]: supId }),
                  };
                }}
                columns={[
                  { title: '供应商', dataIndex: 'name', width: 200 },
                  { title: '报价(元)', dataIndex: 'quote', width: 100, render: v => v ? `¥${Number(v).toFixed(2)}` : '-' },
                  { title: '到货周期', dataIndex: 'deliveryDays', width: 90, render: v => v ? `${v}天` : '-' },
                  { title: '报价有效期', dataIndex: 'quoteValidUntil', width: 120, render: v => v || '-' },
                  { title: '选中', width: 60, render: (_, record) => {
                    const archiveSup = suppliers.find(a => a.name === record.name);
                    const supId = archiveSup?.id || record.name;
                    return currentSupId === supId ? <Tag color="blue">已选</Tag> : null;
                  }},
                ]}
              />
            </>
          );
        })()}
      </Modal>
    </Card>
  );
}
