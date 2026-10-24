import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import AppLayout from './components/Layout';
import { initData } from './data/mockData';
import Supplier from './pages/Supplier';
import SupplyArchive from './pages/SupplyArchive';
import PurchaseOrder from './pages/PurchaseOrder';
import PurchaseRequest from './pages/PurchaseRequest';
import PurchaseDemand from './pages/PurchaseDemand';
import PurchaseInboundDetail from './pages/PurchaseInboundDetail';
import PurchaseInbound from './pages/PurchaseInbound';
import InboundOutbound from './pages/InboundOutbound';
import InventoryLedger from './pages/InventoryLedger';
import MonthlyCheck from './pages/MonthlyCheck';
import Traceability from './pages/Traceability';
import Reports from './pages/Reports';
import MaterialInfo from './pages/MaterialInfo';
import Warehouse from './pages/Warehouse';
import AssemblyOutbound from './pages/AssemblyOutbound';
import RequisitionApply from './pages/RequisitionApply'; // 领料管理（装配领料 + 出厂领料/出厂测试合并页）
import SalesDelivery from './pages/SalesDelivery';
import EquipmentMailing from './pages/EquipmentMailing';
import SalesImplementation from './pages/SalesImplementation';
import EquipmentPreparation from './pages/EquipmentPreparation'; // 销售管理-设备准备（项目实施船舶设备准备）
import PurchaseReturn from './pages/PurchaseReturn';
import IOProcessQueue from './pages/IOProcessQueue';
import OtherIO from './pages/OtherIO';
import QuotationTemplate from './pages/QuotationTemplate';
import SalesQuotation from './pages/SalesQuotation'; // 销售报价
import ImplementationEvaluation from './pages/ImplementationEvaluation'; // 实施报价评估
import ProductClassify from './pages/ProductClassify'; // 产品分类
import ProductModel from './pages/ProductModel'; // 产品型号管理
import ApprovalPool from './pages/ApprovalPool'; // 审批池
import CommissionManage from './pages/CommissionManage'; // 销售提成
import FaultRepair from './pages/FaultRepair'; // 故障报修（统一维修工单页，所有角色共用）
import FaceLibrary from './pages/FaceLibrary'; // 值班室监控-人脸库管理
import VesselInfo from './pages/VesselInfo'; // 船舶营运管理-船舶信息（含营运时间设置弹窗）
import SalesRevenueStat from './pages/SalesRevenueStat'; // 销售管理-销售额统计
import SalesDetail from './pages/SalesDetail'; // 销售管理-销售明细（成交台账）
import PaymentManage from './pages/PaymentManage'; // 财务管理-收款管理
import ProductRenewal from './pages/ProductRenewal'; // 销售管理-产品续费
import DutyServiceRenewal from './pages/DutyServiceRenewal'; // 销售管理-代值班服务
import ServiceRevenueDetail from './pages/ServiceRevenueDetail'; // 销售管理-服务收入明细

function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => { initData().then(() => setReady(true)); }, []);

  if (!ready) return <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh', fontSize: 16, color: '#999' }}>加载中...</div>;

  return (
    <ConfigProvider locale={zhCN}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/supplier" replace />} />
            <Route path="supplier" element={<Supplier />} />
            <Route path="supply-archive" element={<SupplyArchive />} />
            <Route path="purchase-request" element={<PurchaseRequest />} />
            <Route path="purchase-demand" element={<PurchaseDemand />} />
                        <Route path="purchase-inbound-detail" element={<PurchaseInboundDetail />} />
            <Route path="purchase-order" element={<PurchaseOrder />} />
            <Route path="purchase-inbound" element={<PurchaseInbound />} />
            <Route path="inbound-outbound" element={<InboundOutbound />} />
            <Route path="inventory-ledger" element={<InventoryLedger />} />
            <Route path="monthly-check" element={<MonthlyCheck />} />
            <Route path="traceability" element={<Traceability />} />
            <Route path="reports" element={<Reports />} />
            <Route path="material-info" element={<MaterialInfo />} />
            <Route path="warehouse" element={<Warehouse />} />
            <Route path="assembly-outbound" element={<AssemblyOutbound />} />
            <Route path="requisition-apply" element={<RequisitionApply />} />
            <Route path="sales-delivery" element={<SalesDelivery />} />
            <Route path="equipment-mailing" element={<EquipmentMailing />} />
            <Route path="sales-implementation" element={<SalesImplementation />} />
            <Route path="equipment-preparation" element={<EquipmentPreparation />} />
            <Route path="purchase-return" element={<PurchaseReturn />} />
            <Route path="io-process" element={<IOProcessQueue />} />
            <Route path="other-io" element={<OtherIO />} />
            <Route path="quotation-template" element={<QuotationTemplate />} />
            <Route path="sales-quotation" element={<SalesQuotation />} />
            <Route path="implementation-evaluation" element={<ImplementationEvaluation />} />
            <Route path="product-classify" element={<ProductClassify />} />
            <Route path="product-model" element={<ProductModel />} />
            <Route path="approval-pool" element={<ApprovalPool />} />
            <Route path="commission-manage" element={<CommissionManage />} />
            <Route path="payment-manage" element={<PaymentManage />} />
            <Route path="sales-detail" element={<SalesDetail />} />
            <Route path="sales-revenue-stat" element={<SalesRevenueStat />} />
            <Route path="service-revenue-detail" element={<ServiceRevenueDetail />} />
            <Route path="product-renewal" element={<ProductRenewal />} />
            <Route path="duty-service" element={<DutyServiceRenewal />} />
            <Route path="fault-repair" element={<FaultRepair />} />
            <Route path="face-library" element={<FaceLibrary />} />
            <Route path="vessel-info" element={<VesselInfo />} />
            <Route path="vessel-operating-time" element={<Navigate to="/vessel-info" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

export default App;
