import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import AppLayout from './components/Layout';
import Supplier from './pages/Supplier';
import Material from './pages/Material';
import SupplyArchive from './pages/SupplyArchive';
import PurchaseOrder from './pages/PurchaseOrder';
import PurchaseInbound from './pages/PurchaseInbound';
import BatchCost from './pages/BatchCost';
import AssemblyInbound from './pages/AssemblyInbound';
import ReturnInbound from './pages/ReturnInbound';
import SalesOutbound from './pages/SalesOutbound';
import InternalOutbound from './pages/InternalOutbound';
import InventoryLedger from './pages/InventoryLedger';
import MonthlyCheck from './pages/MonthlyCheck';
import ToolAsset from './pages/ToolAsset';
import Traceability from './pages/Traceability';
import Reports from './pages/Reports';

function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/supplier" replace />} />
            <Route path="supplier" element={<Supplier />} />
            <Route path="material" element={<Material />} />
            <Route path="supply-archive" element={<SupplyArchive />} />
            <Route path="purchase-order" element={<PurchaseOrder />} />
            <Route path="purchase-inbound" element={<PurchaseInbound />} />
            <Route path="batch-cost" element={<BatchCost />} />
            <Route path="assembly-inbound" element={<AssemblyInbound />} />
            <Route path="return-inbound" element={<ReturnInbound />} />
            <Route path="sales-outbound" element={<SalesOutbound />} />
            <Route path="internal-outbound" element={<InternalOutbound />} />
            <Route path="inventory-ledger" element={<InventoryLedger />} />
            <Route path="monthly-check" element={<MonthlyCheck />} />
            <Route path="tool-asset" element={<ToolAsset />} />
            <Route path="traceability" element={<Traceability />} />
            <Route path="reports" element={<Reports />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

export default App;
