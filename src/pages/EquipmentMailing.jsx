import { useState, useRef } from 'react';
import { Table, Card, Input, Button, Modal, Select, Tabs, message, Tag } from 'antd';
import { PlusOutlined, SearchOutlined, CheckOutlined, ScanOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

export default function EquipmentMailing() {
  const [activeTab, setActiveTab] = useState('pending');
  const [list, setList] = useState(getData('salesDeliveries') || []);
  const bomProducts = getData('bomProducts') || [];
  const assemblyOutbounds = getData('assemblyOutbounds') || [];
  const ioRecords = getData('ioRecords') || [];
  const materialInfos = getData('materialInfos') || [];

  // 成品库存（成品入库记录，扫码领用来源；按成品条码去重）
  const seenProduct = new Set();
  const finishProducts = assemblyOutbounds
    .filter(r => r.direction === '入库' && r.type === '成品入库' && r.status !== '草稿' && r.productBarcode)
    .filter(p => { if (seenProduct.has(p.productBarcode)) return false; seenProduct.add(p.productBarcode); return true; });
  // 已出库成品条码集合（防重复出库）
  const outBarcodes = new Set(ioRecords.filter(r => r.direction === '出库').flatMap(r => r.barcodes || []));

  // 搜索
  const [applicantFilter, setApplicantFilter] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [vesselFilter, setVesselFilter] = useState('');

  const save = (d) => { setList(d); setData('salesDeliveries', d); };

  // 过滤
  const filteredList = list.filter(r => {
    const matchStatus = activeTab === 'pending' ? r.status === '待处理' : ['已处理', '已完成发货', '已发货'].includes(r.status);
    const matchApplicant = !applicantFilter || r.applicant === applicantFilter;
    const matchCompany = !companyFilter || r.companyName.includes(companyFilter);
    const matchVessel = !vesselFilter || r.vesselName.includes(vesselFilter);
    return matchStatus && matchApplicant && matchCompany && matchVessel;
  });

  const applicants = [...new Set(list.map(r => r.applicant))];

  // 处理弹窗
  const [processOpen, setProcessOpen] = useState(false);
  const [currentRecord, setCurrentRecord] = useState(null);
  const [mailAddress, setMailAddress] = useState('');
  // 邮寄物流信息（快递公司/物流单号）
  const [mailLogistics, setMailLogistics] = useState({ company: '', trackingNo: '', remark: '' });
  const [requisitionItems, setRequisitionItems] = useState([]);

  // 选择成品弹窗
  const [selectProductOpen, setSelectProductOpen] = useState(false);
  const [productCodeSearch, setProductCodeSearch] = useState('');
  const [productNameSearch, setProductNameSearch] = useState('');
  const [selectedProductKeys, setSelectedProductKeys] = useState([]);

  // 扫码领用
  const [scanMailInput, setScanMailInput] = useState('');
  const [scanMailLogs, setScanMailLogs] = useState([]);
  const scanMailRef = useRef(null);

  const openProcessModal = (record) => {
    setCurrentRecord(record);
    setMailAddress(record.mailAddress || '');
    setMailLogistics(record.mailLogistics || { company: '', trackingNo: '', remark: '' });
    setRequisitionItems(record.requisitionItems || []);
    setScanMailInput('');
    setScanMailLogs([]);
    setProcessOpen(true);
  };

  const openSelectProduct = () => {
    setProductCodeSearch('');
    setProductNameSearch('');
    setSelectedProductKeys([]);
    setSelectProductOpen(true);
  };

  // 扫码领用：扫描成品条码，绑定到本邮寄单（记录条码供溯源）
  const handleScanMail = (e) => {
    if (e.key !== 'Enter' || !scanMailInput.trim()) return;
    const barcode = scanMailInput.trim();
    const pushLog = (status, msg) => setScanMailLogs(prev => [...prev, { id: Date.now() + Math.random(), barcode, status, msg }]);
    if (requisitionItems.some(i => i.productBarcode === barcode)) {
      pushLog('warning', '已领用，请勿重复扫码');
      message.warning('该成品已领用，请勿重复扫码');
    } else if (outBarcodes.has(barcode)) {
      pushLog('error', '该成品已出库，不可再次领用');
      message.error('该成品已出库，不可再次领用');
    } else {
      const prod = finishProducts.find(p => p.productBarcode === barcode);
      if (!prod) {
        pushLog('error', '未找到该成品条码');
        message.error('未找到该成品条码，请检查是否已成品入库');
      } else {
        const item = {
          id: genId('RI'),
          productBarcode: prod.productBarcode,
          productName: prod.productName || '未命名产品',
          materialCode: prod.materialCode || '',
          model: prod.model || '',
          manufacturer: prod.manufacturer || '',
          scanTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
          qty: 1,
        };
        setRequisitionItems([...requisitionItems, item]);
        pushLog('success', `${item.productName} 领用成功`);
        message.success(`${item.productName} 扫码领用成功`);
      }
    }
    setScanMailInput('');
    if (scanMailRef.current) scanMailRef.current.focus();
  };

  const confirmSelectProduct = () => {
    const selected = finishProducts.filter(p => selectedProductKeys.includes(p.id));
    const fresh = [];
    selected.forEach(p => {
      if (requisitionItems.some(i => i.productBarcode === p.productBarcode)) return;
      if (outBarcodes.has(p.productBarcode)) return;
      fresh.push({
        id: genId('RI'),
        productBarcode: p.productBarcode,
        productName: p.productName || '未命名产品',
        materialCode: p.materialCode || '',
        model: p.model || '',
        manufacturer: p.manufacturer || '',
        scanTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
        qty: 1,
      });
    });
    setRequisitionItems([...requisitionItems, ...fresh]);
    setSelectProductOpen(false);
    if (fresh.length < selected.length) message.warning('部分成品已领用或已出库，已自动跳过');
  };

  const removeRequisitionItem = (id) => setRequisitionItems(requisitionItems.filter(i => i.id !== id));

  // 写入出库流水（提交/邮寄完成时调用；同单号先删旧记录再写，保证以最新领用为准）
  // 条码 = 成品条码 + 该成品组成零配件条码，供物料批次溯源/成品溯源关联
  const writeMailOutboundRecords = (record, items) => {
    if (!items.length) return;
    const ioRecs = getData('ioRecords') || [];
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const rows = items.map(it => {
      const prod = finishProducts.find(p => p.productBarcode === it.productBarcode);
      const partBarcodes = [];
      (prod?.items || []).forEach(i => {
        if (Array.isArray(i.barcodes)) partBarcodes.push(...i.barcodes);
        else if (i.barcode) partBarcodes.push(i.barcode);
      });
      return {
        id: genId('IO'),
        materialName: it.productName || it.materialName || '',
        materialCode: it.materialCode || materialInfos.find(m => m.attribute === '成品' && m.name === (it.productName || it.materialName))?.code || '',
        model: it.model || '',
        quantity: it.qty || 1,
        direction: '出库',
        type: '设备邮寄',
        warehouseName: '成品库',
        relatedNo: record.id,
        handler: '当前操作员',
        time: now,
        remark: `设备邮寄 - ${record.vesselName || ''}`,
        barcodes: [it.productBarcode, ...partBarcodes].filter(Boolean),
      };
    });
    setData('ioRecords', [...ioRecs.filter(r => !(r.direction === '出库' && r.type === '设备邮寄' && r.relatedNo === record.id)), ...rows]);
  };

  const handleSave = (submit) => {
    if (!currentRecord) return;
    const updated = list.map(r =>
      r.id === currentRecord.id
        ? { ...r, mailAddress, mailLogistics, requisitionItems, status: submit ? '已处理' : r.status }
        : r
    );
    save(updated);
    // 提交即出库：写入出库流水（含条码），供溯源查询
    if (submit) writeMailOutboundRecords(currentRecord, requisitionItems);
    message.success(submit ? '已提交' : '草稿已保存');
    setProcessOpen(false);
  };

  // 邮寄完成：标记发货并回写提成发生时间
  const handleCompleteMail = () => {
    if (!currentRecord) return;
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = list.map(r =>
      r.id === currentRecord.id
        ? { ...r, mailAddress, mailLogistics, requisitionItems, status: '已完成发货', completeTime: now, shipTime: r.shipTime || now }
        : r
    );
    save(updated);
    // 邮寄完成即出库：写入出库流水（含条码），供溯源查询
    writeMailOutboundRecords(currentRecord, requisitionItems);
    // 回写船级提成记录：发生时间 = 邮寄完成时间（该船计入对应月份核算）
    const commissions = getData('commissionRecords') || [];
    const matched = commissions.filter(c => c.implementationId === currentRecord.implementationId && c.vesselName === currentRecord.vesselName && c.status === '待核算');
    if (matched.length) {
      setData('commissionRecords', commissions.map(c => (c.implementationId === currentRecord.implementationId && c.vesselName === currentRecord.vesselName && c.status === '待核算') ? { ...c, occurTime: now } : c));
      message.success('邮寄已完成，该船提成已计入发生月份');
    } else {
      message.success('邮寄已完成（未关联提成记录，不产生提成）');
    }
    setProcessOpen(false);
  };

  const filteredProducts = finishProducts.filter(p => {
    const matchCode = !productCodeSearch || (p.productBarcode || '').includes(productCodeSearch);
    const matchName = !productNameSearch || (p.productName || '').includes(productNameSearch);
    return matchCode && matchName;
  });

  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '船舶名称', dataIndex: 'vesselName', width: 120 },
    { title: '公司名称', dataIndex: 'companyName', width: 200 },
    { title: '项目名称', dataIndex: 'projectName', width: 180 },
    { title: '所属产品', dataIndex: 'product', width: 160 },
    { title: '发起人', dataIndex: 'applicant', width: 90 },
    { title: '设备出货时间', dataIndex: 'shipTime', width: 170 },
    { title: '状态', dataIndex: 'status', width: 100, render: v => v === '待处理' ? <Tag color="processing">待处理</Tag> : (v === '已完成发货' || v === '已发货') ? <Tag color="success">已完成发货</Tag> : <Tag>{v}</Tag> },
    { title: '完成时间', dataIndex: 'completeTime', width: 170, render: v => v || '-' },
    {
      title: '操作', width: 80, fixed: 'right',
      render: (_, record) => (
        record.status === '已完成发货' || record.status === '已发货'
          ? <span style={{ color: '#52c41a' }}>已发货</span>
          : <Button type="link" size="small" onClick={() => openProcessModal(record)}>处理</Button>
      ),
    },
  ];

  return (
    <Card>
      {/* Tab 切换 */}
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'pending', label: <span>待处理 <Tag color="blue">{list.filter(r => r.status === '待处理').length}</Tag></span> },
        { key: 'processed', label: <span>已完成 <Tag color="green">{list.filter(r => ['已处理', '已完成发货', '已发货'].includes(r.status)).length}</Tag></span> },
      ]} />

      {/* 搜索 */}
      <div style={{ marginBottom: 16, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span>发起人：</span>
        <Select placeholder="请选择" value={applicantFilter} onChange={setApplicantFilter} style={{ width: 140 }} allowClear>
          {applicants.map(a => <Select.Option key={a} value={a}>{a}</Select.Option>)}
        </Select>
        <span>公司名称：</span>
        <Input value={companyFilter} onChange={e => setCompanyFilter(e.target.value)} style={{ width: 180 }} allowClear />
        <span>船舶名称：</span>
        <Input value={vesselFilter} onChange={e => setVesselFilter(e.target.value)} style={{ width: 140 }} allowClear />
        <Button type="primary" icon={<SearchOutlined />}>查询</Button>
        <Button onClick={() => { setApplicantFilter(''); setCompanyFilter(''); setVesselFilter(''); }}>重置</Button>
      </div>

      {/* 表格 */}
      <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10, showSizeChanger: true, showQuickJumper: true, showTotal: total => `共 ${total} 条` }} scroll={{ x: 1100 }} />

      {/* 项目实施船舶设备邮寄弹窗 */}
      <Modal
        title="项目实施船舶设备邮寄"
        open={processOpen}
        onCancel={() => setProcessOpen(false)}
        width={900}
        footer={null}
        styles={{ body: { maxHeight: '75vh', overflowY: 'auto' } }}
      >
        {currentRecord && (
          <>
            {/* 项目实施申请信息 */}
            <div style={{ marginBottom: 24 }}>
              <div style={{ textAlign: 'center', fontWeight: 600, fontSize: 15, marginBottom: 12, padding: '8px 0', background: '#fafafa', borderRadius: 4 }}>项目实施申请信息</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <tbody>
                  <tr><td style={tdLabel}>项目名称</td><td style={tdValue} colSpan={3}>{currentRecord.projectName}</td></tr>
                  <tr><td style={tdLabel}>客户公司名称</td><td style={tdValue} colSpan={3}>{currentRecord.companyName}</td></tr>
                  <tr><td style={tdLabel}>销售公司名称</td><td style={tdValue} colSpan={3}>{currentRecord.salesCompany}</td></tr>
                  <tr><td style={tdLabel}>申请人</td><td style={tdValue} colSpan={3}>{currentRecord.applicant}</td></tr>
                  <tr><td style={tdLabel}>摘要</td><td style={{ ...tdValue, whiteSpace: 'pre-wrap' }} colSpan={3}>{currentRecord.summary}</td></tr>
                  <tr>
                    <td style={tdLabel}>安装方式</td><td style={tdValue}>{currentRecord.installMethod}</td>
                    <td style={tdLabel}>验收方式</td><td style={tdValue}>{currentRecord.acceptMethod}</td>
                  </tr>
                  <tr><td style={tdLabel}>申请备注</td><td style={tdValue} colSpan={3}>{currentRecord.remark || '-'}</td></tr>
                  <tr><td style={tdLabel}>总经理意见</td><td style={tdValue} colSpan={3}>{currentRecord.gmOpinion || '-'}</td></tr>
                  <tr><td style={tdLabel}>总经办意见</td><td style={tdValue} colSpan={3}>{currentRecord.directorOpinion || '-'}</td></tr>
                </tbody>
              </table>
            </div>

            {/* 设备准备信息 */}
            <div style={{ marginBottom: 24 }}>
              <div style={{ textAlign: 'center', fontWeight: 600, fontSize: 15, marginBottom: 12, padding: '8px 0', background: '#fafafa', borderRadius: 4 }}>设备准备信息</div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <tbody>
                  <tr><td style={tdLabel}>出货时间</td><td style={tdValue} colSpan={3}>{currentRecord.shipTime}</td></tr>
                  <tr>
                    <td style={tdLabel}>邮寄地址</td>
                    <td colSpan={3}>
                      <Input.TextArea value={mailAddress} onChange={e => setMailAddress(e.target.value)} rows={3} placeholder="请输入邮寄地址" />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* 设备邮寄信息 */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ textAlign: 'center', fontWeight: 600, fontSize: 15, marginBottom: 12, padding: '8px 0', background: '#fafafa', borderRadius: 4 }}>设备邮寄信息</div>
              <Tabs defaultActiveKey="requisition" items={[
                {
                  key: 'mail', label: '邮寄物流信息',
                  children: (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 8, paddingTop: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 70, fontWeight: 500, flexShrink: 0 }}>快递公司</span>
                        <Input value={mailLogistics.company} onChange={e => setMailLogistics({ ...mailLogistics, company: e.target.value })} placeholder="如：顺丰速运" style={{ width: 220 }} allowClear />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 70, fontWeight: 500, flexShrink: 0 }}>物流单号</span>
                        <Input value={mailLogistics.trackingNo} onChange={e => setMailLogistics({ ...mailLogistics, trackingNo: e.target.value })} placeholder="请输入快递物流单号" style={{ width: 300 }} allowClear />
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 70, fontWeight: 500, flexShrink: 0 }}>备注</span>
                        <Input value={mailLogistics.remark} onChange={e => setMailLogistics({ ...mailLogistics, remark: e.target.value })} placeholder="选填" allowClear />
                      </div>
                    </div>
                  ),
                },
                {
                  key: 'requisition', label: '领用',
                  children: (
                    <>
                      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                        <Input ref={scanMailRef} value={scanMailInput} onChange={e => setScanMailInput(e.target.value)} onKeyDown={handleScanMail} placeholder="扫码枪扫描成品条码后按回车，或手动输入成品条码" prefix={<ScanOutlined style={{ fontSize: 16 }} />} allowClear style={{ flex: 1 }} />
                        <Button icon={<PlusOutlined />} onClick={openSelectProduct}>从库存选择</Button>
                      </div>

                      {scanMailLogs.length > 0 && (
                        <div style={{ marginBottom: 12, padding: '6px 10px', background: '#fafafa', borderRadius: 4, maxHeight: 110, overflowY: 'auto', fontSize: 12 }}>
                          {scanMailLogs.map(l => (
                            <div key={l.id} style={{ lineHeight: '22px' }}>
                              <Tag color={l.status === 'success' ? 'green' : l.status === 'warning' ? 'orange' : 'red'} style={{ marginRight: 6 }}>{l.status === 'success' ? '成功' : l.status === 'warning' ? '提示' : '失败'}</Tag>
                              <span style={{ fontFamily: 'monospace' }}>{l.barcode}</span>
                              <span style={{ marginLeft: 6 }}>{l.msg}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {requisitionItems.length > 0 ? (
                        <Table size="small" pagination={false} dataSource={requisitionItems} rowKey="id"
                          columns={[
                            { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                            { title: '成品条码', dataIndex: 'productBarcode', width: 190, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
                            { title: '成品名称', dataIndex: 'productName', width: 130, render: v => v || '-' },
                            { title: '物料编码', dataIndex: 'materialCode', width: 90, render: v => v || '-' },
                            { title: '规格型号', dataIndex: 'model', width: 150, render: v => v || '-' },
                            { title: '生产厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
                            { title: '扫码时间', dataIndex: 'scanTime', width: 165, render: v => v || '-' },
                            { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeRequisitionItem(r.id)}>移除</Button> },
                          ]}
                        />
                      ) : (
                        <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请扫码或从库存选择成品领用</div>
                      )}
                    </>
                  ),
                },
              ]} />
            </div>
          </>
        )}

        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button icon={<CheckOutlined />} type="primary" style={{ background: '#1677ff' }} onClick={() => handleSave(false)}>保存草稿</Button>
          <Button icon={<CheckOutlined />} type="primary" onClick={() => handleSave(true)}>提交</Button>
          {currentRecord?.status !== '已完成发货' && currentRecord?.status !== '已发货' && (
            <Button icon={<CheckOutlined />} type="primary" style={{ background: '#52c41a', borderColor: '#52c41a' }} onClick={handleCompleteMail}>邮寄完成</Button>
          )}
          <Button onClick={() => setProcessOpen(false)}>取消</Button>
        </div>
      </Modal>

      {/* 选择成品弹窗（成品库存） */}
      <Modal
        title="选择成品（成品库）"
        open={selectProductOpen}
        onCancel={() => setSelectProductOpen(false)}
        width={900}
        footer={[
          <Button key="cancel" onClick={() => setSelectProductOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" onClick={confirmSelectProduct}>确定</Button>,
        ]}
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <Input placeholder="成品条码" value={productCodeSearch} onChange={e => setProductCodeSearch(e.target.value)} style={{ width: 180 }} allowClear />
          <Input placeholder="成品名称" value={productNameSearch} onChange={e => setProductNameSearch(e.target.value)} style={{ width: 160 }} allowClear />
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
        </div>
        <Table size="small" rowKey="id" pagination={false}
          rowSelection={{
            type: 'checkbox',
            selectedRowKeys: selectedProductKeys,
            onChange: setSelectedProductKeys,
            getCheckboxProps: (p) => ({ disabled: outBarcodes.has(p.productBarcode) || requisitionItems.some(i => i.productBarcode === p.productBarcode) }),
          }}
          dataSource={filteredProducts}
          columns={[
            { title: '序号', width: 60, render: (_, __, i) => i + 1 },
            { title: '成品条码', dataIndex: 'productBarcode', width: 190, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
            { title: '成品名称', dataIndex: 'productName', width: 130, render: v => v || '-' },
            { title: '物料编码', dataIndex: 'materialCode', width: 90, render: v => v || '-' },
            { title: '规格型号', dataIndex: 'model', width: 150, render: v => v || '-' },
            { title: '生产厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
            {
              title: '库存状态', width: 90, align: 'center',
              render: (_, p) => outBarcodes.has(p.productBarcode)
                ? <Tag color="red">已出库</Tag>
                : requisitionItems.some(i => i.productBarcode === p.productBarcode)
                  ? <Tag color="orange">已领用</Tag>
                  : <Tag color="green">可领用</Tag>,
            },
          ]}
        />
      </Modal>
    </Card>
  );
}

const tdLabel = { border: '1px solid #f0f0f0', padding: '8px 12px', fontWeight: 500, background: '#fafafa', width: '15%', fontSize: 13 };
const tdValue = { border: '1px solid #f0f0f0', padding: '8px 12px', fontSize: 13 };
