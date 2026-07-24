import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import AppLayout from './components/Layout';
import { initData } from './data/mockData';
import Supplier from './pages/Supplier';
import SupplyArchive from './pages/SupplyArchive';
import PurchaseOrder from './pages/PurchaseOrder';
import PurchaseInbound from './pages/PurchaseInbound';
import BatchCost from './pages/BatchCost';
import InboundOutbound from './pages/InboundOutbound';
import InventoryLedger from './pages/InventoryLedger';
import MonthlyCheck from './pages/MonthlyCheck';
import ToolAsset from './pages/ToolAsset';
import Traceability from './pages/Traceability';
import Reports from './pages/Reports';
import MaterialCategory from './pages/MaterialCategory';
import MaterialInfo from './pages/MaterialInfo';
import Warehouse from './pages/Warehouse';
import ProductBom from './pages/ProductBom';
import AssemblyOutbound from './pages/AssemblyOutbound';

function App() {
  useEffect(() => { initData(); }, []);

  return (
    <ConfigProvider locale={zhCN}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<AppLayout />}>
            <Route index element={<Navigate to="/supplier" replace />} />
            <Route path="supplier" element={<Supplier />} />
            <Route path="supply-archive" element={<SupplyArchive />} />
            <Route path="purchase-order" element={<PurchaseOrder />} />
            <Route path="purchase-inbound" element={<PurchaseInbound />} />
            <Route path="batch-cost" element={<BatchCost />} />
            <Route path="inbound-outbound" element={<InboundOutbound />} />
            <Route path="inventory-ledger" element={<InventoryLedger />} />
            <Route path="monthly-check" element={<MonthlyCheck />} />
            <Route path="tool-asset" element={<ToolAsset />} />
            <Route path="traceability" element={<Traceability />} />
            <Route path="reports" element={<Reports />} />
            <Route path="material-category" element={<MaterialCategory />} />
            <Route path="material-info" element={<MaterialInfo />} />
            <Route path="warehouse" element={<Warehouse />} />
            <Route path="product-bom" element={<ProductBom />} />
            <Route path="assembly-outbound" element={<AssemblyOutbound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

export default App;
