import { useState } from 'react';
import { Layout, Menu, Select, Button, Tag } from 'antd';
import {
  TeamOutlined, DatabaseOutlined, FileSearchOutlined,
  FileTextOutlined, ImportOutlined, ExportOutlined, BarcodeOutlined,
  UnorderedListOutlined, CalendarOutlined, SafetyCertificateOutlined,
  SearchOutlined, BarChartOutlined, HomeOutlined,
  PartitionOutlined, StockOutlined, DollarOutlined, SendOutlined, CarOutlined,
  EditOutlined, CheckOutlined, FileProtectOutlined,
  AppstoreAddOutlined, AuditOutlined, ToolOutlined,
  IdcardOutlined, FieldTimeOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { BookOutlined, UserOutlined } from '@ant-design/icons';
import ManualDrawer from './ManualDrawer';
import { ROLES } from '../data/manuals';

const { Sider, Content, Header } = Layout;

const menuItems = [
  {
    key: 'material-mgmt', label: '物料基础信息管理', type: 'group',
    children: [
      { key: '/warehouse', icon: <HomeOutlined />, label: '仓库管理' },
      { key: '/supplier', icon: <TeamOutlined />, label: '供应商信息' },
    ],
  },
  {
    key: 'supply-chain', label: '供应链管理', type: 'group',
    children: [
      { key: '/purchase-request', icon: <FileTextOutlined />, label: '采购申请' },
      { key: '/purchase-demand', icon: <UnorderedListOutlined />, label: '采购管理' },
      { key: '/material-info', icon: <DatabaseOutlined />, label: '库存' },
      { key: '/io-process', icon: <CheckOutlined />, label: '出入库办理' },
      { key: '/requisition-apply', icon: <ExportOutlined />, label: '领料管理' },
      { key: '/assembly-outbound', icon: <ExportOutlined />, label: '装配库' },
    ],
  },
  {
    key: 'sales', label: '销售管理', type: 'group',
    children: [
      { key: '/quotation-template', icon: <FileProtectOutlined />, label: '报价管理' },
      { key: '/sales-quotation', icon: <FileTextOutlined />, label: '销售报价' },
      { key: '/implementation-evaluation', icon: <ToolOutlined />, label: '实施报价评估' },
      { key: '/approval-pool', icon: <AuditOutlined />, label: '审批池' },
      { key: '/sales-implementation', icon: <EditOutlined />, label: '项目发起（实施）' },
      { key: '/equipment-preparation', icon: <AppstoreAddOutlined />, label: '设备准备' },
      { key: '/equipment-mailing', icon: <SendOutlined />, label: '设备邮寄' },
      { key: '/sales-detail', icon: <UnorderedListOutlined />, label: '销售明细' },
      { key: '/service-revenue-detail', icon: <StockOutlined />, label: '服务收入明细' },
      { key: '/sales-revenue-stat', icon: <BarChartOutlined />, label: '销售额统计' },
      { key: '/product-renewal', icon: <CalendarOutlined />, label: '产品续费' },
      { key: '/duty-service', icon: <TeamOutlined />, label: '代值班服务' },
    ],
  },
  {
    key: 'after-sales', label: '故障报修', type: 'group',
    children: [
      { key: '/fault-repair', icon: <ToolOutlined />, label: '故障报修' },
    ],
  },
  {
    key: 'duty-monitor', label: '值班室监控', type: 'group',
    children: [
      { key: '/face-library', icon: <IdcardOutlined />, label: '人脸库管理' },
    ],
  },
  {
    key: 'vessel-ops', label: '船舶营运管理', type: 'group',
    children: [
      { key: '/vessel-info', icon: <FieldTimeOutlined />, label: '船舶信息' },
    ],
  },
  {
    key: 'finance', label: '财务管理', type: 'group',
    children: [
      { key: '/payment-manage', icon: <FileProtectOutlined />, label: '收款管理' },
      { key: '/commission-manage', icon: <DollarOutlined />, label: '销售提成' },
    ],
  },
  {
    key: 'backup', label: '暂不开发页面', type: 'group',
    children: [
      { key: '/supply-archive', icon: <FileSearchOutlined />, label: '供货档案' },
      { key: '/other-io', icon: <ImportOutlined />, label: '其它出入库申请' },
      { key: '/inventory-ledger', icon: <UnorderedListOutlined />, label: '库存批次台账' },
      { key: '/monthly-check', icon: <CalendarOutlined />, label: '年度盘点' },
      { key: '/product-classify', icon: <AppstoreAddOutlined />, label: '产品分类' },
      { key: '/product-model', icon: <AppstoreAddOutlined />, label: '产品型号管理' },
      { key: '/reports', icon: <BarChartOutlined />, label: '统计报表' },
    ],
  },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [manualOpen, setManualOpen] = useState(false);
  const [currentRole, setCurrentRole] = useState('admin');
  const currentRoleObj = ROLES.find((r) => r.key === currentRole);

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider theme="dark" width={220} style={{ overflow: 'auto', height: '100vh' }}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 16, fontWeight: 'bold' }}>
          仓管系统 Demo
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[location.pathname]}
          defaultOpenKeys={['material-mgmt', 'supply-chain', 'sales', 'after-sales', 'duty-monitor', 'finance', 'backup']}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', borderBottom: '1px solid #f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: 16, fontWeight: 'bold' }}>仓库进销存管理系统</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Tag color={currentRoleObj?.color} icon={<UserOutlined />} style={{ marginRight: 0 }}>
              {currentRoleObj?.name}
            </Tag>
            <Select
              value={currentRole}
              onChange={setCurrentRole}
              style={{ width: 110 }}
              size="middle"
              options={ROLES.map((r) => ({ value: r.key, label: r.name }))}
            />
            <Button
              type="primary"
              icon={<BookOutlined />}
              onClick={() => setManualOpen(true)}
            >
              操作手册
            </Button>
          </div>
        </Header>
        <ManualDrawer
          open={manualOpen}
          onClose={() => setManualOpen(false)}
          currentRole={currentRole}
        />
        <Content style={{ margin: 24, padding: 24, background: '#fff', borderRadius: 8, minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
