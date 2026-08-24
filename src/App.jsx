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
import RequisitionApply from './pages/RequisitionApply';
import SalesDelivery from './pages/SalesDelivery';
import EquipmentMailing from './pages/EquipmentMailing';
import SalesImplementation from './pages/SalesImplementation';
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
import FaultRegistration from './pages/FaultRegistration'; // 故障登记（客服）
import FaultHandling from './pages/FaultHandling'; // 故障处理（工程部）
import RepairQuotation from './pages/RepairQuotation'; // 维修报价（销售）
import RepairWork from './pages/RepairWork'; // 维修施工（工程队）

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
            <Route path="fault-registration" element={<FaultRegistration />} />
            <Route path="fault-handling" element={<FaultHandling />} />
            <Route path="repair-quotation" element={<RepairQuotation />} />
            <Route path="repair-work" element={<RepairWork />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

export default App;
