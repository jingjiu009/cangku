import { useState } from 'react';
import { Table, Card, Input, Button, Modal, Select, Tabs, message, Tag } from 'antd';
import { PlusOutlined, SearchOutlined, CheckOutlined } from '@ant-design/icons';
import { getData, setData } from '../data/mockData';

export default function EquipmentMailing() {
  const [activeTab, setActiveTab] = useState('pending');
  const [list, setList] = useState(getData('salesDeliveries') || []);
  const bomProducts = getData('bomProducts') || [];

  // 搜索
  const [applicantFilter, setApplicantFilter] = useState('');
  const [companyFilter, setCompanyFilter] = useState('');
  const [vesselFilter, setVesselFilter] = useState('');

  const save = (d) => { setList(d); setData('salesDeliveries', d); };

  // 过滤
  const filteredList = list.filter(r => {
    const matchStatus = activeTab === 'pending' ? r.status === '待处理' : r.status === '已处理';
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
    {
      title: '操作', width: 80, fixed: 'right',
      render: (_, record) => (
        <Button type="link" size="small" onClick={() => openProcessModal(record)}>处理</Button>
      ),
    },
  ];

  return (
    <Card>
      {/* Tab 切换 */}
      <Tabs activeKey={activeTab} onChange={setActiveTab} items={[
        { key: 'pending', label: <span>待处理 <Tag color="blue">{list.filter(r => r.status === '待处理').length}</Tag></span> },
        { key: 'processed', label: <span>已处理 <Tag color="green">{list.filter(r => r.status === '已处理').length}</Tag></span> },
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
    </Card>
  );
}

const tdLabel = { border: '1px solid #f0f0f0', padding: '8px 12px', fontWeight: 500, background: '#fafafa', width: '15%', fontSize: 13 };
const tdValue = { border: '1px solid #f0f0f0', padding: '8px 12px', fontSize: 13 };
