import { Layout, Menu } from 'antd';
import {
  TeamOutlined, DatabaseOutlined, FileSearchOutlined,
  FileTextOutlined, ImportOutlined, BarcodeOutlined,
  ToolOutlined, RollbackOutlined, ShopOutlined, ExportOutlined,
  UnorderedListOutlined, CalendarOutlined, SafetyCertificateOutlined,
  SearchOutlined, BarChartOutlined,
} from '@ant-design/icons';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';

const { Sider, Content, Header } = Layout;

const menuItems = [
  {
    key: 'basic', label: '基础数据', type: 'group',
    children: [
      { key: '/supplier', icon: <TeamOutlined />, label: '供应商档案' },
      { key: '/material', icon: <DatabaseOutlined />, label: '物料主档案' },
      { key: '/supply-archive', icon: <FileSearchOutlined />, label: '供货档案' },
    ],
  },
  {
    key: 'purchase', label: '采购入库', type: 'group',
    children: [
      { key: '/purchase-order', icon: <FileTextOutlined />, label: '采购管理' },
      { key: '/purchase-inbound', icon: <ImportOutlined />, label: '采购入库' },
      { key: '/batch-cost', icon: <BarcodeOutlined />, label: '批次成本档案' },
    ],
  },
  {
    key: 'outbound', label: '出库装配', type: 'group',
    children: [
      { key: '/assembly-inbound', icon: <ToolOutlined />, label: '装配成品入库' },
      { key: '/return-inbound', icon: <RollbackOutlined />, label: '客户退货入库' },
      { key: '/sales-outbound', icon: <ShopOutlined />, label: '销售出库' },
      { key: '/internal-outbound', icon: <ExportOutlined />, label: '内部领用出库' },
    ],
  },
  {
    key: 'inventory', label: '库存盘点', type: 'group',
    children: [
      { key: '/inventory-ledger', icon: <UnorderedListOutlined />, label: '库存批次台账' },
      { key: '/monthly-check', icon: <CalendarOutlined />, label: '月度盘点' },
      { key: '/tool-asset', icon: <SafetyCertificateOutlined />, label: '循环工具台账' },
    ],
  },
  {
    key: 'query', label: '查询报表', type: 'group',
    children: [
      { key: '/traceability', icon: <SearchOutlined />, label: '溯源查询' },
      { key: '/reports', icon: <BarChartOutlined />, label: '统计报表' },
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
          defaultOpenKeys={['basic', 'purchase', 'outbound', 'inventory', 'query']}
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
