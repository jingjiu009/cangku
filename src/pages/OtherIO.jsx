import { useState } from 'react';
import { Table, Card, Input, Button, Modal, Select, DatePicker, Tag, message } from 'antd';
import { SearchOutlined, PlusOutlined, UploadOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

const { RangePicker } = DatePicker;

const INBOUND_TYPES = ['换货入库', '调拨入库', '退货入库', '未施工退库', '盘盈入库'];
const OUTBOUND_TYPES = ['盘亏出库', '换货出库', '调拨出库', '维修出库'];

export default function OtherIO() {
  const [list, setList] = useState(getData('ioProcessQueue') || []);
  const materialInfos = getData('materialInfos') || [];
  const warehouses = getData('warehouses') || [];

  // 搜索
  const [orderNoFilter, setOrderNoFilter] = useState('');
  const [directionFilter, setDirectionFilter] = useState('');
  const [dateRange, setDateRange] = useState(null);

  // 只展示 source === '其它出入库' 的记录
  const otherIOList = list.filter(r => r.source === '其它出入库');

  const save = (d) => { setList(d); setData('ioProcessQueue', d); };

  // 过滤
  const filteredList = otherIOList.filter(r => {
    const matchOrder = !orderNoFilter || r.orderNo.includes(orderNoFilter);
    const matchDir = !directionFilter || r.direction === directionFilter;
    const matchDate = !dateRange || dayjs(r.applyTime).isBetween(dateRange[0], dateRange[1], 'day', '[]');
    return matchOrder && matchDir && matchDate;
  });

  // ========== 办理弹窗 ==========
  const [modalOpen, setModalOpen] = useState(false);
  const [direction, setDirection] = useState('入库');
  const [ioType, setIoType] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [items, setItems] = useState([]);

  const handleAdd = (defaultDir) => {
    setDirection(defaultDir);
    setIoType(defaultDir === '入库' ? INBOUND_TYPES[0] : OUTBOUND_TYPES[0]);
    setWarehouse('');
    setItems([]);
    setModalOpen(true);
  };

  // 物料选择弹窗
  const [selectModalOpen, setSelectModalOpen] = useState(false);
  const [selectedMaterialIds, setSelectedMaterialIds] = useState([]);
  const [matSearchName, setMatSearchName] = useState('');
  const [matSearchCode, setMatSearchCode] = useState('');

  const filteredMaterials = materialInfos.filter(m => {
    if (matSearchName && !m.name.includes(matSearchName)) return false;
    if (matSearchCode && !m.code.includes(matSearchCode)) return false;
    return true;
  });

  const handleOpenSelect = () => {
    setSelectedMaterialIds([]);
    setMatSearchName('');
    setMatSearchCode('');
    setSelectModalOpen(true);
  };

  const handleConfirmSelect = () => {
    const newItems = selectedMaterialIds.map(id => {
      const mat = materialInfos.find(m => m.id === id);
      if (!mat) return null;
      // 检查是否已添加
      const existing = items.find(i => i.materialCode === mat.code);
      if (existing) return null;
      return {
        materialId: mat.id,
        materialName: mat.name,
        materialCode: mat.code,
        attribute: mat.attribute || '',
        unit: mat.unit || '',
        model: mat.model || '',
        manufacturer: mat.manufacturerShort || mat.manufacturer || '',
        processQty: 1,
      };
    }).filter(Boolean);
    setItems([...items, ...newItems]);
    setSelectModalOpen(false);
  };

  const handleItemQtyChange = (index, value) => {
    const newItems = [...items];
    newItems[index] = { ...newItems[index], processQty: Number(value) || 0 };
    setItems(newItems);
  };

  const handleRemoveItem = (index) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const handleSubmit = () => {
    if (!warehouse) { message.warning('请选择办理仓库'); return; }
    if (!ioType) { message.warning('请选择类型'); return; }
    if (items.length === 0) { message.warning('请添加物料'); return; }
    const hasQty = items.some(i => i.processQty > 0);
    if (!hasQty) { message.warning('请至少填写一项办理数量'); return; }

    const totalQty = items.reduce((sum, i) => sum + (i.processQty || 0), 0);
    const newRecord = {
      id: genId('IOQ'),
      direction,
      type: ioType,
      source: '其它出入库',
      orderNo: genId('OT'),
      quantity: totalQty,
      applicant: '当前操作员',
      applyTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
      status: '待处理',
      processTime: '',
      processor: '',
      warehouseName: warehouse,
      items,
      extra: {},
    };

    save([newRecord, ...list]);
    message.success('提交成功，请等待仓管人员办理');
    setModalOpen(false);
  };

  // ========== 查看弹窗 ==========
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);
  const handleView = (record) => { setViewRecord(record); setViewModalOpen(true); };

  // ========== 撤销 ==========
  const handleCancel = (record) => {
    Modal.confirm({
      title: '确认撤销',
      content: `确定要撤销单号 ${record.orderNo} 的${record.type}申请吗？`,
      onOk: () => {
        const newList = list.filter(r => r.id !== record.id);
        save(newList);
        message.success('已撤销');
      },
    });
  };

  const typeOptions = direction === '入库' ? INBOUND_TYPES : OUTBOUND_TYPES;

  const columns = [
    { title: '序号', key: 'index', width: 60, render: (_, __, i) => i + 1 },
    { title: '业务类型', dataIndex: 'type', width: 110 },
    {
      title: '方向', dataIndex: 'direction', width: 80,
      render: v => <Tag color={v === '入库' ? 'blue' : 'orange'}>{v}</Tag>,
    },
    { title: '入库仓库', dataIndex: 'warehouseName', width: 110, render: v => v || '-' },
    { title: '单号', dataIndex: 'orderNo', width: 160 },
    { title: '物料数量', dataIndex: 'quantity', width: 90, align: 'center' },
    { title: '办理时间', dataIndex: 'processTime', width: 160, render: v => v || '-' },
    { title: '办理人', dataIndex: 'processor', width: 90, render: v => v || '-' },
    {
      title: '状态', dataIndex: 'status', width: 90,
      render: v => <Tag color={v === '待处理' ? 'red' : 'green'}>{v}</Tag>,
    },
    {
      title: '操作', key: 'action', width: 80, fixed: 'right',
      render: (_, r) => (
        r.status === '待处理'
          ? <a style={{ color: 'red' }} onClick={() => handleCancel(r)}>撤销</a>
          : <a onClick={() => handleView(r)}>查看</a>
      ),
    },
  ];

  return (
    <div>
      {/* 搜索区 */}
      <Card style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'center' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 50 }}>单号</span>
            <Input placeholder="请输入单号" value={orderNoFilter} onChange={e => setOrderNoFilter(e.target.value)} style={{ width: 200 }} />
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 50 }}>方向</span>
            <Select placeholder="全部" value={directionFilter} onChange={setDirectionFilter} style={{ width: 150 }} allowClear>
              <Select.Option value="入库">入库</Select.Option>
              <Select.Option value="出库">出库</Select.Option>
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ minWidth: 70 }}>入库时间</span>
            <RangePicker value={dateRange} onChange={setDateRange} style={{ width: 240 }} />
          </div>
          <div style={{ display: 'flex', gap: 8, marginLeft: 'auto' }}>
            <Button type="primary" icon={<SearchOutlined />}>查询</Button>
            <Button onClick={() => { setOrderNoFilter(''); setDirectionFilter(''); setDateRange(null); }}>重置</Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => handleAdd('入库')}>+物料入库</Button>
            <Button type="primary" danger icon={<PlusOutlined />} onClick={() => handleAdd('出库')}>+物料出库</Button>
          </div>
        </div>
      </Card>

      {/* 表格 */}
      <Card>
        <Table
          columns={columns}
          dataSource={filteredList}
          rowKey="id"
          pagination={{ pageSize: 10, showTotal: t => `共 ${t} 条` }}
          scroll={{ x: 1200 }}
        />
      </Card>

      {/* ========== 办理弹窗 ========== */}
      <Modal
        title="物料出入库办理"
        open={modalOpen}
        onCancel={() => setModalOpen(false)}
        width={1100}
        footer={[
          <Button key="cancel" onClick={() => setModalOpen(false)}>取消</Button>,
          <Button key="submit" type="primary" onClick={handleSubmit}>提交</Button>,
        ]}
      >
        <div style={{ display: 'flex', gap: 24, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'red' }}>*</span>方向：
            <Select value={direction} onChange={v => { setDirection(v); setIoType(v === '入库' ? INBOUND_TYPES[0] : OUTBOUND_TYPES[0]); }} style={{ width: 150 }}>
              <Select.Option value="入库">入库</Select.Option>
              <Select.Option value="出库">出库</Select.Option>
            </Select>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'red' }}>*</span>办理仓库：
            <Select placeholder="请选择" value={warehouse} onChange={setWarehouse} style={{ width: 180 }}>
              {warehouses.map(w => <Select.Option key={w.id} value={w.name}>{w.name}</Select.Option>)}
            </Select>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 24, marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: 'red' }}>*</span>类型：
            <Select value={ioType} onChange={setIoType} style={{ width: 180 }}>
              {typeOptions.map(t => <Select.Option key={t} value={t}>{t}</Select.Option>)}
            </Select>
          </div>
        </div>

        <div style={{ marginBottom: 8 }}>
          <span style={{ color: 'red' }}>*</span>详细物料：
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={handleOpenSelect} style={{ marginLeft: 12 }}>+选择</Button>
        </div>
        <Table
          columns={[
            { title: '序号', key: 'idx', width: 60, render: (_, __, i) => i + 1 },
            { title: '物料名称', dataIndex: 'materialName', width: 110 },
            { title: '物料编码', dataIndex: 'materialCode', width: 90 },
            { title: '物料属性', dataIndex: 'attribute', width: 80 },
            { title: '单位', dataIndex: 'unit', width: 60 },
            { title: '规格型号', dataIndex: 'model', width: 130 },
            { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
            {
              title: '办理数量', key: 'processQty', width: 120, align: 'center',
              render: (_, __, i) => (
                <Input
                  type="number"
                  min={0}
                  value={items[i]?.processQty || ''}
                  onChange={e => handleItemQtyChange(i, e.target.value)}
                  style={{ width: 80 }}
                />
              ),
            },
            {
              title: '操作', key: 'op', width: 70,
              render: (_, __, i) => <a style={{ color: 'red' }} onClick={() => handleRemoveItem(i)}>移除</a>,
            },
          ]}
          dataSource={items}
          rowKey={(r) => r.materialCode}
          pagination={false}
          size="small"
        />

        <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          办理留痕：
          <Button icon={<UploadOutlined />}>上传照片</Button>
        </div>
      </Modal>

      {/* ========== 物料选择弹窗 ========== */}
      <Modal
        title="选择物料"
        open={selectModalOpen}
        onCancel={() => setSelectModalOpen(false)}
        width={900}
        footer={[
          <Button key="cancel" onClick={() => setSelectModalOpen(false)}>取消</Button>,
          <Button key="confirm" type="primary" onClick={handleConfirmSelect}>确认选择</Button>,
        ]}
      >
        <div style={{ display: 'flex', gap: 16, marginBottom: 12 }}>
          <Input placeholder="物料名称" value={matSearchName} onChange={e => setMatSearchName(e.target.value)} style={{ width: 200 }} />
          <Input placeholder="物料编码" value={matSearchCode} onChange={e => setMatSearchCode(e.target.value)} style={{ width: 200 }} />
        </div>
        <Table
          rowSelection={{
            selectedRowKeys: selectedMaterialIds,
            onChange: keys => setSelectedMaterialIds(keys),
            getCheckboxProps: record => ({
              disabled: items.some(i => i.materialCode === record.code),
            }),
          }}
          columns={[
            { title: '物料名称', dataIndex: 'name' },
            { title: '物料编码', dataIndex: 'code' },
            { title: '物料属性', dataIndex: 'attribute' },
            { title: '单位', dataIndex: 'unit' },
            { title: '规格型号', dataIndex: 'model' },
            { title: '生产厂家', dataIndex: 'manufacturerShort', render: v => v || '-' },
          ]}
          dataSource={filteredMaterials}
          rowKey="id"
          pagination={{ pageSize: 8 }}
          size="small"
        />
      </Modal>

      {/* ========== 查看弹窗 ========== */}
      <Modal
        title="出入库详情"
        open={viewModalOpen}
        onCancel={() => setViewModalOpen(false)}
        footer={<Button onClick={() => setViewModalOpen(false)}>关闭</Button>}
        width={800}
      >
        {viewRecord && (
          <div>
            <p><strong>单号：</strong>{viewRecord.orderNo}</p>
            <p><strong>业务类型：</strong>{viewRecord.type}</p>
            <p><strong>方向：</strong><Tag color={viewRecord.direction === '入库' ? 'blue' : 'orange'}>{viewRecord.direction}</Tag></p>
            <p><strong>仓库：</strong>{viewRecord.warehouseName || '-'}</p>
            <p><strong>申请人：</strong>{viewRecord.applicant}</p>
            <p><strong>申请时间：</strong>{viewRecord.applyTime}</p>
            <p><strong>办理人：</strong>{viewRecord.processor || '-'}</p>
            <p><strong>办理时间：</strong>{viewRecord.processTime || '-'}</p>
            <p><strong>状态：</strong><Tag color={viewRecord.status === '待处理' ? 'red' : 'green'}>{viewRecord.status}</Tag></p>
            <Table
              columns={[
                { title: '物料名称', dataIndex: 'materialName' },
                { title: '物料编码', dataIndex: 'materialCode' },
                { title: '物料属性', dataIndex: 'attribute' },
                { title: '单位', dataIndex: 'unit' },
                { title: '规格型号', dataIndex: 'model' },
                { title: '生产厂家', dataIndex: 'manufacturer' },
                { title: '办理数量', dataIndex: 'processQty', align: 'center' },
              ]}
              dataSource={viewRecord.items || []}
              rowKey="materialCode"
              pagination={false}
              size="small"
            />
          </div>
        )}
      </Modal>
    </div>
  );
}
