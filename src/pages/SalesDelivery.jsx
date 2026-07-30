import { useState } from 'react';
import { Table, Card, Input, Button, Modal, message, Tag, Checkbox, Tabs } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { getData, setData } from '../data/mockData';

export default function SalesDelivery() {
  const [list, setList] = useState(getData('salesDeliveries') || []);
  const implementations = getData('salesImplementations') || [];

  // 搜索
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [customerFilter, setCustomerFilter] = useState('');
  const [vesselFilter, setVesselFilter] = useState('');

  const save = (d) => { setList(d); setData('salesDeliveries', d); };

  // 过滤
  const filteredList = list.filter(r => {
    const matchOrder = !orderNoFilter || r.orderNo.includes(orderNoFilter);
    const matchCustomer = !customerFilter || r.customerName.includes(customerFilter);
    const matchVessel = !vesselFilter || r.vesselName.includes(vesselFilter);
    return matchOrder && matchCustomer && matchVessel;
  });

  // 新增弹窗
  const [addOpen, setAddOpen] = useState(false);
  const [selectedImpl, setSelectedImpl] = useState(null);
  const [deliveryItems, setDeliveryItems] = useState([]);

  // 选择实施单弹窗
  const [selectImplOpen, setSelectImplOpen] = useState(false);
  const [implSearch, setImplSearch] = useState('');
  const [selectedImplId, setSelectedImplId] = useState(null);
  const [vesselTab, setVesselTab] = useState('unshipped');
  const [vesselNameFilter, setVesselNameFilter] = useState('');
  const [checkedVesselKeys, setCheckedVesselKeys] = useState([]);

  // 查看弹窗
  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);

  // 生成单号
  const genOrderNo = () => dayjs().format('YYYYMMDDHHmmss');

  // 获取已发货的船舶（按实施单ID）
  const getShippedVesselIds = (implId) => {
    return new Set(list.filter(d => d.implementationId === implId && d.status === '已发货').map(d => d.vesselName));
  };

  // 打开新增弹窗
  const openAdd = () => {
    setSelectedImpl(null);
    setDeliveryItems([]);
    setAddOpen(true);
  };

  // 打开选择实施单弹窗
  const openSelectImpl = () => {
    setImplSearch('');
    setSelectedImplId(null);
    setVesselTab('unshipped');
    setVesselNameFilter('');
    setCheckedVesselKeys([]);
    setSelectImplOpen(true);
  };

  // 确认选择实施单中的船舶
  const confirmSelectImpl = () => {
    if (!selectedImplId) {
      message.warning('请先选择实施申请单');
      return;
    }
    const impl = implementations.find(i => i.id === selectedImplId);
    if (!impl) return;

    const shippedIds = getShippedVesselIds(impl.id);
    const selectedVessels = (impl.vessels || []).filter(v => checkedVesselKeys.includes(v.id));

    const newItems = selectedVessels.map(v => ({
      vesselName: v.vesselName,
      productCategory: impl.productCategory || '',
      productName: v.productType || impl.product || '',
      contact: v.contact || '',
      contactPhone: v.contactPhone || '',
      mailAddress: v.mailAddress || '',
      status: shippedIds.has(v.vesselName) ? '已发货' : '待发货',
    }));

    setSelectedImpl(impl);
    setDeliveryItems(newItems);
    setSelectImplOpen(false);
  };

  // 提交发货
  const handleSubmit = () => {
    if (!selectedImpl || deliveryItems.length === 0) {
      message.warning('请先选择实施申请单和船舶');
      return;
    }
    const orderNo = genOrderNo();
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const newRecords = deliveryItems.map((item, idx) => ({
      id: `SD${Date.now()}${idx}`,
      orderNo,
      implementationId: selectedImpl.id,
      implementationNo: selectedImpl.orderNo || selectedImpl.id,
      customerName: selectedImpl.companyName,
      vesselName: item.vesselName,
      productCategory: item.productCategory,
      productName: item.productName,
      contact: item.contact,
      contactPhone: item.contactPhone,
      mailAddress: item.mailAddress,
      status: '待发货',
      creator: '当前用户',
      createTime: now,
    }));
    save([...list, ...newRecords]);
    message.success(`已提交 ${newRecords.length} 条发货记录`);
    setAddOpen(false);
  };

  // 移除发货项
  const removeItem = (idx) => {
    setDeliveryItems(deliveryItems.filter((_, i) => i !== idx));
  };

  // 查看
  const openView = (record) => {
    setViewRecord(record);
    setViewOpen(true);
  };

  // 实施单过滤
  const filteredImpls = implementations.filter(impl => {
    if (!implSearch) return true;
    const s = implSearch.toLowerCase();
    return (impl.projectName || '').toLowerCase().includes(s) ||
           (impl.orderNo || '').toLowerCase().includes(s) ||
           (impl.companyName || '').toLowerCase().includes(s);
  });

  // 当前选中实施单的船舶
  const currentImpl = implementations.find(i => i.id === selectedImplId);
  const currentVessels = (currentImpl?.vessels || []).filter(v => {
    const matchName = !vesselNameFilter || v.vesselName.includes(vesselNameFilter);
    if (vesselTab === 'unshipped') {
      const shippedIds = currentImpl ? getShippedVesselIds(currentImpl.id) : new Set();
      return matchName && !shippedIds.has(v.vesselName);
    }
    const shippedIds = currentImpl ? getShippedVesselIds(currentImpl.id) : new Set();
    return matchName && shippedIds.has(v.vesselName);
  });

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '销售发货单号', dataIndex: 'orderNo', width: 180 },
    { title: '客户名称', dataIndex: 'customerName', width: 140 },
    { title: '船舶名称', dataIndex: 'vesselName', width: 120 },
    {
      title: '产品名称', dataIndex: 'productName', width: 160,
      render: v => <a style={{ color: '#1677ff' }}>{v}</a>,
    },
    { title: '创建时间', dataIndex: 'createTime', width: 170 },
    { title: '创建人', dataIndex: 'creator', width: 100 },
    {
      title: '状态', dataIndex: 'status', width: 100,
      render: v => <Tag color={v === '已发货' ? 'green' : 'orange'}>{v}</Tag>,
    },
    {
      title: '操作', width: 80, fixed: 'right',
      render: (_, record) => <Button type="link" size="small" onClick={() => openView(record)}>查看</Button>,
    },
  ];

  return (
    <Card>
      {/* 搜索 */}
      <div style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span>单号</span>
        <Input placeholder="请输入" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 160 }} allowClear />
        <span>客户单位</span>
        <Input placeholder="请输入" value={customerFilter} onChange={e => setCustomerFilter(e.target.value)} style={{ width: 160 }} allowClear />
        <span>船舶名称</span>
        <Input placeholder="请输入" value={vesselFilter} onChange={e => setVesselFilter(e.target.value)} style={{ width: 140 }} allowClear />
        <Button type="primary" icon={<SearchOutlined />}>查询</Button>
        <Button onClick={() => { setOrderNoFilter(''); setCustomerFilter(''); setVesselFilter(''); }}>重置</Button>
      </div>

      {/* 操作按钮 */}
      <div style={{ marginBottom: 16 }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={openAdd}>+销售发货</Button>
      </div>

      {/* 表格 */}
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10, showSizeChanger: true, showQuickJumper: true, showTotal: total => `共 ${total} 条` }} scroll={{ x: 1200 }} />

      {/* 新增销售发货弹窗 */}
      <Modal
        title="销售发货"
        open={addOpen}
        onCancel={() => setAddOpen(false)}
        width={1000}
        footer={[
          <Button key="cancel" onClick={() => setAddOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleSubmit}>提交发货</Button>,
        ]}
      >
        <div style={{ display: 'flex', gap: 24, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <span style={{ fontWeight: 500 }}>销售发货单号：</span>
            <span style={{ color: '#999' }}>自动生成</span>
          </div>
          <div>
            <span style={{ fontWeight: 500 }}><span style={{ color: 'red' }}>*</span>关联实施单：</span>
            <Button type="link" onClick={openSelectImpl} style={{ padding: 0 }}>
              {selectedImpl ? `${selectedImpl.projectName}（${selectedImpl.orderNo || selectedImpl.id}）` : '请选择实施申请单'}
            </Button>
          </div>
          <div>
            <span style={{ fontWeight: 500 }}>客户单位：</span>
            <span>{selectedImpl?.companyName || '自动带出'}</span>
          </div>
        </div>

        <div style={{ fontWeight: 500, marginBottom: 12 }}>发货产品：</div>

        {deliveryItems.length > 0 ? (
          <Table size="small" pagination={false} dataSource={deliveryItems} rowKey={(r, i) => i}
            columns={[
              { title: '序号', width: 60, render: (_, __, i) => i + 1 },
              { title: '船舶名称', dataIndex: 'vesselName', width: 120 },
              { title: '产品类别', dataIndex: 'productCategory', width: 120 },
              {
                title: '产品名称', dataIndex: 'productName', width: 160,
                render: v => <a style={{ color: '#1677ff' }}>{v}</a>,
              },
              { title: '联系人', dataIndex: 'contact', width: 100 },
              { title: '联系方式', dataIndex: 'contactPhone', width: 130 },
              { title: '邮寄地址', dataIndex: 'mailAddress', width: 200 },
              {
                title: '操作', width: 80,
                render: (_, __, i) => <Button type="link" size="small" danger onClick={() => removeItem(i)}>移除</Button>,
              },
            ]}
          />
        ) : (
          <div style={{ textAlign: 'center', padding: 40, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>
            请先点击上方"请选择实施申请单"选择船舶
          </div>
        )}
      </Modal>

      {/* 选择实施申请单弹窗 */}
      <Modal
        title="销售发货"
        open={selectImplOpen}
        onCancel={() => setSelectImplOpen(false)}
        width={1100}
        footer={[
          <Button key="cancel" onClick={() => setSelectImplOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" onClick={confirmSelectImpl}>确定</Button>,
        ]}
      >
        <div style={{ display: 'flex', gap: 24 }}>
          {/* 左侧：实施单列表 */}
          <div style={{ width: 380, flexShrink: 0 }}>
            <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
              <span style={{ lineHeight: '32px', fontWeight: 500 }}>实施申请单</span>
              <Input placeholder="请输入" value={implSearch} onChange={e => setImplSearch(e.target.value)} style={{ width: 160 }} allowClear />
              <Button type="primary" icon={<SearchOutlined />}>查询</Button>
            </div>
            <div style={{ border: '1px solid #f0f0f0', borderRadius: 6, maxHeight: 400, overflowY: 'auto' }}>
              {filteredImpls.map(impl => {
                const isSelected = impl.id === selectedImplId;
                return (
                  <div
                    key={impl.id}
                    onClick={() => { setSelectedImplId(impl.id); setCheckedVesselKeys([]); }}
                    style={{
                      padding: '12px 16px', cursor: 'pointer', borderBottom: '1px solid #f5f5f5',
                      background: isSelected ? '#e6f4ff' : 'transparent',
                      position: 'relative',
                    }}
                  >
                    {isSelected && (
                      <div style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', width: 22, height: 22, borderRadius: '50%', background: '#52c41a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 14 }}>✓</div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontWeight: 500 }}>{impl.projectName}</span>
                      <span>{impl.orderNo || impl.id}</span>
                    </div>
                    <div style={{ display: 'flex', gap: 16, fontSize: 13, color: '#666' }}>
                      <span>{impl.companyName}</span>
                      <span>{impl.createTime}</span>
                      <span style={{ color: '#fa541c' }}>{impl.status}</span>
                    </div>
                  </div>
                );
              })}
              {filteredImpls.length === 0 && (
                <div style={{ padding: 24, textAlign: 'center', color: '#bbb' }}>暂无数据</div>
              )}
            </div>
          </div>

          {/* 右侧：船舶列表 */}
          <div style={{ flex: 1 }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
              <Tabs activeKey={vesselTab} onChange={setVesselTab} size="small" items={[
                { key: 'unshipped', label: '未发货' },
                { key: 'shipped', label: '已发货' },
              ]} />
              <span style={{ fontWeight: 500, marginLeft: 8 }}>船舶名称：</span>
              <Input placeholder="请输入" value={vesselNameFilter} onChange={e => setVesselNameFilter(e.target.value)} style={{ width: 140 }} allowClear />
              <Button type="primary" icon={<SearchOutlined />}>查询</Button>
            </div>
            <Table
              size="small"
              pagination={false}
              rowKey="id"
              rowSelection={{
                type: 'checkbox',
                selectedRowKeys: checkedVesselKeys,
                onChange: setCheckedVesselKeys,
                getCheckboxProps: record => ({
                  disabled: vesselTab === 'shipped',
                }),
              }}
              dataSource={currentVessels}
              columns={[
                { title: '船舶名称', dataIndex: 'vesselName', width: 140 },
                { title: '产品名称', dataIndex: 'productType', width: 160, render: v => <a style={{ color: '#1677ff' }}>{v}</a> },
                {
                  title: '发货状态', width: 100,
                  render: (_, record) => {
                    if (!currentImpl) return '-';
                    const shippedIds = getShippedVesselIds(currentImpl.id);
                    const isShipped = shippedIds.has(record.vesselName);
                    return <Tag color={isShipped ? 'green' : 'orange'}>{isShipped ? '已发货' : '待发货'}</Tag>;
                  },
                },
              ]}
            />
          </div>
        </div>
      </Modal>

      {/* 查看弹窗 */}
      <Modal
        title="销售发货详情"
        open={viewOpen}
        onCancel={() => setViewOpen(false)}
        footer={[<Button key="close" onClick={() => setViewOpen(false)}>关闭</Button>]}
        width={600}
      >
        {viewRecord && (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <tbody>
              {[
                ['销售发货单号', viewRecord.orderNo],
                ['关联实施单', viewRecord.implementationNo],
                ['客户名称', viewRecord.customerName],
                ['船舶名称', viewRecord.vesselName],
                ['产品类别', viewRecord.productCategory],
                ['产品名称', viewRecord.productName],
                ['联系人', viewRecord.contact],
                ['联系方式', viewRecord.contactPhone],
                ['邮寄地址', viewRecord.mailAddress],
                ['状态', viewRecord.status],
                ['创建人', viewRecord.creator],
                ['创建时间', viewRecord.createTime],
              ].map(([label, value]) => (
                <tr key={label}>
                  <td style={{ border: '1px solid #f0f0f0', padding: '8px 12px', fontWeight: 500, background: '#fafafa', width: '30%' }}>{label}</td>
                  <td style={{ border: '1px solid #f0f0f0', padding: '8px 12px' }}>{value || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Modal>
    </Card>
  );
}

