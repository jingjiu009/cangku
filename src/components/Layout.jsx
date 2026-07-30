import { Layout, Menu } from 'antd';
import {
  TeamOutlined, DatabaseOutlined, FileSearchOutlined,
  FileTextOutlined, ImportOutlined, ExportOutlined, BarcodeOutlined,
  UnorderedListOutlined, CalendarOutlined, SafetyCertificateOutlined,
  SearchOutlined, BarChartOutlined, AppstoreOutlined, HomeOutlined,
  PartitionOutlined, StockOutlined, DollarOutlined, SendOutlined, CarOutlined,
  EditOutlined, CheckOutlined, FileProtectOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';

const { Sider, Content, Header } = Layout;

const menuItems = [
  {
    key: 'material-mgmt', label: '物料管理', type: 'group',
    children: [
      { key: '/material-category', icon: <AppstoreOutlined />, label: '物料分类' },
      { key: '/material-info', icon: <DatabaseOutlined />, label: '物料信息' },
    ],
  },
  {
    key: 'warehouse-mgmt', label: '仓库管理', type: 'group',
    children: [
      { key: '/warehouse', icon: <HomeOutlined />, label: '仓库管理' },
    ],
  },
  {
    key: 'basic', label: '供应商管理', type: 'group',
    children: [
      { key: '/supplier', icon: <TeamOutlined />, label: '供应商档案' },
      { key: '/supply-archive', icon: <FileSearchOutlined />, label: '供货档案' },
    ],
  },
  {
    key: 'purchase', label: '采购管理', type: 'group',
    children: [
      { key: '/purchase-request', icon: <FileTextOutlined />, label: '采购申请' },
      { key: '/purchase-demand', icon: <UnorderedListOutlined />, label: '采购需求单' },
      { key: '/purchase-order', icon: <FileProtectOutlined />, label: '采购订单' },
      { key: '/purchase-inbound', icon: <ImportOutlined />, label: '采购入库' },
      { key: '/purchase-return', icon: <ExportOutlined />, label: '采购退货' },
    ],
  },
  {
    key: 'inventory', label: '库存管理', type: 'group',
    children: [
      { key: '/inventory-manage', icon: <StockOutlined />, label: '库存查询' },
      { key: '/io-process', icon: <CheckOutlined />, label: '出入库办理' },
      { key: '/inbound-outbound', icon: <ImportOutlined />, label: '出入库明细记录' },
    ],
  },
  {
    key: 'outbound', label: '装配管理', type: 'group',
    children: [
      { key: '/assembly-outbound', icon: <ExportOutlined />, label: '装配实施' },
    ],
  },
  {
    key: 'sales', label: '销售管理', type: 'group',
    children: [
      { key: '/quotation-template', icon: <FileProtectOutlined />, label: '报价模板管理' },
      { key: '/sales-implementation', icon: <EditOutlined />, label: '销售实施申请单' },
      { key: '/sales-delivery', icon: <CarOutlined />, label: '销售发货' },
      { key: '/equipment-mailing', icon: <SendOutlined />, label: '设备邮寄' }
    ],
  },
  {
    key: 'finance', label: '财务管理', type: 'group',
    children: [
      { key: '/sales-outbound', icon: <ExportOutlined />, label: '销售出库（成本）' },
      { key: '/revenue-stats', icon: <DollarOutlined />, label: '营收统计' },
    ],
  },
  {
    key: 'query', label: '查询报表', type: 'group',
    children: [
      { key: '/traceability', icon: <SearchOutlined />, label: '溯源查询' },
      { key: '/reports', icon: <BarChartOutlined />, label: '统计报表' },
    ],
  },
  {
    key: 'backup', label: '备用页面', type: 'group',
    children: [
      { key: '/other-io', icon: <ImportOutlined />, label: '其它出入库申请' },
      { key: '/inventory-ledger', icon: <UnorderedListOutlined />, label: '库存批次台账' },
      { key: '/monthly-check', icon: <CalendarOutlined />, label: '年度盘点' },
    ],
  },
];

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();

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
          defaultOpenKeys={['material-mgmt', 'warehouse-mgmt', 'basic', 'purchase', 'inventory', 'outbound', 'sales', 'finance', 'query', 'backup']}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Layout>
        <Header style={{ background: '#fff', padding: '0 24px', fontSize: 16, fontWeight: 'bold', borderBottom: '1px solid #f0f0f0' }}>
          仓库进销存管理系统
        </Header>
        <Content style={{ margin: 24, padding: 24, background: '#fff', borderRadius: 8, minHeight: 280 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
