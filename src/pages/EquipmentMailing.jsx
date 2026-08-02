import { useState } from 'react';
import { Table, Card, Input, Button, Modal, Select, Tabs, message, Tag } from 'antd';
import { PlusOutlined, SearchOutlined, CheckOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

export default function EquipmentMailing() {
  const [activeTab, setActiveTab] = useState('pending');
  const [list, setList] = useState(getData('salesDeliveries') || []);
  const bomProducts = getData('bomProducts') || [];
  const implementations = getData('salesImplementations') || [];

  // 已通过状态的实施单（可拆单生成邮寄单）
  const approvedImpls = implementations.filter(i => i.status === '已通过');
  // 已拆单集合：实施单 + 船名
  const splitExistKeys = new Set(list.map(d => `${d.implementationId}|${d.vesselName}`));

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
  const [requisitionItems, setRequisitionItems] = useState([]);

  // 选择成品弹窗
  const [selectProductOpen, setSelectProductOpen] = useState(false);
  const [productCodeSearch, setProductCodeSearch] = useState('');
  const [productNameSearch, setProductNameSearch] = useState('');
  const [selectedProductKeys, setSelectedProductKeys] = useState([]);

  // 模拟成品库存数据
  const finishedProducts = [
    { id: 'cphc000001', materialName: '货舱监控成品', materialCode: '2566', attribute: '成品', productCategory: '货舱监控', productVersion: '货舱监控-珠电版', productCode: 'cphc000001', model: '1080p、高清摄像头', manufacturer: '航易科技' },
    { id: 'cphc000002', materialName: '货舱监控成品', materialCode: '2566', attribute: '成品', productCategory: '货舱监控', productVersion: '货舱监控-珠电版', productCode: 'cphc000002', model: '150度、夜视、红外', manufacturer: '海康威视' },
    { id: 'cphc000003', materialName: '综合AI成品', materialCode: '2577', attribute: '成品', productCategory: '客渡船智能监控', productVersion: '江船简易版', productCode: 'cphc000003', model: '1080p、高清摄像头', manufacturer: '航易科技' },
    { id: 'cphc000004', materialName: '综合AI成品', materialCode: '2577', attribute: '成品', productCategory: '客渡船智能监控', productVersion: '江船简易版', productCode: 'cphc000004', model: '150度、夜视、红外', manufacturer: '海康威视' },
  ];

  const openProcessModal = (record) => {
    setCurrentRecord(record);
    setMailAddress(record.mailAddress || '');
    setRequisitionItems(record.requisitionItems || []);
    setProcessOpen(true);
  };

  const openSelectProduct = () => {
    setProductCodeSearch('');
    setProductNameSearch('');
    setSelectedProductKeys(requisitionItems.map(i => i.id));
    setSelectProductOpen(true);
  };

  const confirmSelectProduct = () => {
    const selected = finishedProducts.filter(p => selectedProductKeys.includes(p.id));
    const existIds = new Set(requisitionItems.map(i => i.id));
    const merged = [
      ...requisitionItems.filter(i => existIds.has(i.id)),
      ...selected.filter(p => !existIds.has(p.id)).map(p => ({ ...p })),
    ];
    setRequisitionItems(merged);
    setSelectProductOpen(false);
  };

  const removeRequisitionItem = (id) => setRequisitionItems(requisitionItems.filter(i => i.id !== id));

  const handleSave = (submit) => {
    if (!currentRecord) return;
    const updated = list.map(r =>
      r.id === currentRecord.id
        ? { ...r, mailAddress, requisitionItems, status: submit ? '已处理' : r.status }
        : r
    );
    save(updated);
    message.success(submit ? '已提交' : '草稿已保存');
    setProcessOpen(false);
  };

  // 邮寄完成：标记发货并回写提成发生时间
  const handleCompleteMail = () => {
    if (!currentRecord) return;
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = list.map(r =>
      r.id === currentRecord.id
        ? { ...r, mailAddress, requisitionItems, status: '已完成发货', completeTime: now, shipTime: r.shipTime || now }
        : r
    );
    save(updated);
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

  // ===== 由实施单生成邮寄单（拆单） =====
  const [splitOpen, setSplitOpen] = useState(false);
  const [pickImplId, setPickImplId] = useState(null);
  const [pickVesselKeys, setPickVesselKeys] = useState([]);
  const pickImpl = approvedImpls.find(i => i.id === pickImplId);

  const openSplitModal = () => {
    setPickImplId(approvedImpls.length ? approvedImpls[0].id : null);
    setPickVesselKeys([]);
    setSplitOpen(true);
  };

  const confirmSplit = () => {
    if (!pickImpl || !pickVesselKeys.length) { message.warning('请选择船舶'); return; }
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const selected = (pickImpl.vessels || []).filter(v => pickVesselKeys.includes(v.id) && v.vesselName);
    const newDeliveries = selected.map(v => ({
      id: genId('SD'),
      implementationId: pickImpl.id,
      implementationNo: pickImpl.id,
      vesselName: v.vesselName,
      companyName: pickImpl.companyName, projectName: pickImpl.projectName,
      product: pickImpl.product, salesCompany: pickImpl.salesCompany,
      applicant: pickImpl.applicant || '当前用户',
      summary: `${pickImpl.projectName}-${pickImpl.companyName}`,
      installMethod: pickImpl.installMethod, acceptMethod: pickImpl.acceptMethod, remark: pickImpl.remark,
      mailAddress: v.mailAddress || '', contact: v.contact || '', contactPhone: v.contactPhone || '',
      shipTime: pickImpl.estimatedShipTime || '',
      requisitionItems: [], status: '待处理', createTime: now,
      gmOpinion: '', directorOpinion: '',
    }));
    save([...list, ...newDeliveries]);
    setSplitOpen(false);
    message.success(`已生成 ${newDeliveries.length} 张设备邮寄单`);
  };

  const filteredProducts = finishedProducts.filter(p => {
    const matchCode = !productCodeSearch || p.productCode.includes(productCodeSearch);
    const matchName = !productNameSearch || p.materialName.includes(productNameSearch);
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

      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'flex-end' }}>
        <Button type="primary" icon={<PlusOutlined />} onClick={openSplitModal}>由实施单生成邮寄单</Button>
      </div>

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
                { key: 'mail', label: '邮寄' },
                { key: 'requisition', label: '领用' },
              ]} />
              <Button type="primary" icon={<PlusOutlined />} onClick={openSelectProduct} style={{ marginBottom: 12 }}>增加领用</Button>

              {requisitionItems.length > 0 ? (
                <Table size="small" pagination={false} dataSource={requisitionItems} rowKey="id"
                  columns={[
                    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
                    { title: '物料名称', dataIndex: 'materialName', width: 120 },
                    { title: '物料编码', dataIndex: 'materialCode', width: 100 },
                    { title: '属性', dataIndex: 'attribute', width: 70 },
                    { title: '产品类别', dataIndex: 'productCategory', width: 120 },
                    { title: '产品版本', dataIndex: 'productVersion', width: 130 },
                    { title: '产品唯一编码', dataIndex: 'productCode', width: 130 },
                    { title: '规格型号', dataIndex: 'model', width: 140 },
                    { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
                    { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeRequisitionItem(r.id)}>移除</Button> },
                  ]}
                />
              ) : (
                <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请点击上方按钮添加领用成品</div>
              )}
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

      {/* 选择成品弹窗 */}
      <Modal
        title="选择成品"
        open={selectProductOpen}
        onCancel={() => setSelectProductOpen(false)}
        width={900}
        footer={[
          <Button key="cancel" onClick={() => setSelectProductOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" onClick={confirmSelectProduct}>确定</Button>,
        ]}
      >
        <div style={{ marginBottom: 16, display: 'flex', gap: 12 }}>
          <Input placeholder="产品编码" value={productCodeSearch} onChange={e => setProductCodeSearch(e.target.value)} style={{ width: 160 }} allowClear />
          <Input placeholder="物料名称" value={productNameSearch} onChange={e => setProductNameSearch(e.target.value)} style={{ width: 160 }} allowClear />
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
        </div>
        <Table size="small" rowKey="id" pagination={false}
          rowSelection={{ type: 'checkbox', selectedRowKeys: selectedProductKeys, onChange: setSelectedProductKeys }}
          dataSource={filteredProducts}
          columns={[
            { title: '序号', width: 60, render: (_, __, i) => i + 1 },
            { title: '物料名称', dataIndex: 'materialName', width: 120 },
            { title: '物料编码', dataIndex: 'materialCode', width: 100 },
            { title: '属性', dataIndex: 'attribute', width: 70 },
            { title: '产品类别', dataIndex: 'productCategory', width: 120 },
            { title: '产品版本', dataIndex: 'productVersion', width: 130 },
            { title: '产品唯一编码', dataIndex: 'productCode', width: 130 },
            { title: '规格型号', dataIndex: 'model', width: 140 },
            { title: '生产厂家', dataIndex: 'manufacturer', width: 100 },
          ]}
        />
      </Modal>
      {/* 由实施单生成邮寄单弹窗 */}
      <Modal title="由实施单生成邮寄单" open={splitOpen} onCancel={() => setSplitOpen(false)} width={900}
        footer={[
          <Button key="c" onClick={() => setSplitOpen(false)}>取消</Button>,
          <Button key="o" type="primary" onClick={confirmSplit}>生成邮寄单</Button>,
        ]}>
        <div style={{ display: 'flex', gap: 20, minHeight: 300 }}>
          <div style={{ width: 380, flexShrink: 0, borderRight: '1px solid #f0f0f0', paddingRight: 16 }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>已通过实施单列表</div>
            {approvedImpls.length === 0 ? (
              <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>暂无已通过的实施单</div>
            ) : approvedImpls.map(i => (
              <div key={i.id} onClick={() => { setPickImplId(i.id); setPickVesselKeys([]); }}
                style={{ padding: '10px 12px', border: '1px solid ' + (pickImplId === i.id ? '#1677ff' : '#f0f0f0'), borderRadius: 6, marginBottom: 8, cursor: 'pointer', background: pickImplId === i.id ? '#e6f4ff' : '#fff' }}>
                <div style={{ fontWeight: 500, fontSize: 13 }}>{i.projectName} \ {i.companyName}</div>
                <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>发起人：{i.applicant || '-'} | 船舶：{(i.vessels || []).length} 条</div>
              </div>
            ))}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ marginBottom: 10, fontWeight: 600, fontSize: 13 }}>船舶列表（每船生成一张邮寄单）</div>
            {pickImpl ? (
              <Table size="small" rowKey="id" pagination={false} dataSource={(pickImpl.vessels || []).filter(v => v.vesselName)}
                rowSelection={{
                  selectedRowKeys: pickVesselKeys,
                  onChange: (ks) => setPickVesselKeys(ks),
                  getCheckboxProps: (v) => ({ disabled: splitExistKeys.has(`${pickImpl.id}|${v.vesselName}`) }),
                }}
                columns={[
                  { title: '船舶名称', dataIndex: 'vesselName', width: 120 },
                  { title: '船舶类型', dataIndex: 'vesselType', width: 100 },
                  { title: '产品类型', dataIndex: 'productType', ellipsis: true },
                  { title: '邮寄单状态', width: 100, align: 'center', render: (_, v) => splitExistKeys.has(`${pickImpl.id}|${v.vesselName}`) ? <Tag color="success">已生成</Tag> : <Tag color="error">未生成</Tag> },
                ]}
              />
            ) : (
              <div style={{ color: '#bbb', textAlign: 'center', padding: 32 }}>请先选择左侧实施单</div>
            )}
          </div>
        </div>
      </Modal>
    </Card>
  );
}

const tdLabel = { border: '1px solid #f0f0f0', padding: '8px 12px', fontWeight: 500, background: '#fafafa', width: '15%', fontSize: 13 };
const tdValue = { border: '1px solid #f0f0f0', padding: '8px 12px', fontSize: 13 };
