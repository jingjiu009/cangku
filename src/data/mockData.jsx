// 仓管系统 数据层 - 同源后端 API + localStorage 缓存
const API_BASE = '/api';

const TABLE_MAP = {
  suppliers: 'suppliers',
  materials: 'materials',
  purchaseOrders: 'purchaseOrders',
  purchaseInbounds: 'purchaseInbounds',
  assemblyOutbounds: 'assemblyOutbounds',
  batchCosts: 'batchCosts',
  ioRecords: 'ioRecords',
  partsCatalog: 'partsCatalog',
  inventoryLedger: 'inventoryLedger',
  monthlyChecks: 'monthlyChecks',
  toolAssets: 'toolAssets',
  materialCategories: 'materialCategories',
  materialInfos: 'materialInfos',
  warehouses: 'warehouses',
  warehouseAreas: 'warehouseAreas',
  warehouseShelves: 'warehouseShelves',
  bomProducts: 'bomProducts',
  salesOutbounds: 'salesOutbounds',
  salesDeliveries: 'salesDeliveries',
  salesImplementations: 'salesImplementations',
  equipmentPreparations: 'equipmentPreparations',
  purchaseReturns: 'purchaseReturns',
  ioProcessQueue: 'ioProcessQueue',
  quotationTemplates: 'quotationTemplates',
  purchaseRequests: 'purchaseRequests',
  purchaseDemands: 'purchaseDemands',
  paymentTemplates: 'paymentTemplates',
  salesQuotations: 'salesQuotations',
  salesDetails: 'salesDetails',
  productCategories: 'productCategories',
  productModels: 'productModels',
  approvalPool: 'approvalPool',
  commissionRecords: 'commissionRecords',
  assemblyStock: 'assemblyStock',
  salesApplies: 'salesApplies',
  users: 'users',
  implementationEvaluations: 'implementationEvaluations',
  maintenanceOrders: 'maintenanceOrders',
  requisitionTemplates: 'requisitionTemplates',
  faceLibrary: 'faceLibrary',
  vesselOperatingShifts: 'vesselOperatingShifts',
};

// 从后端获取所有数据，存入 localStorage 缓存
export async function initData() {
  try {
    const res = await fetch(`${API_BASE}/init`);
    const allData = await res.json();
    for (const [key, tableName] of Object.entries(TABLE_MAP)) {
      if (allData[tableName] !== undefined) {
        localStorage.setItem(`wh_${key}`, JSON.stringify(allData[tableName]));
      }
    }
    console.log('[数据层] 从后端同步数据完成');
  } catch (e) {
    console.warn('[数据层] 后端连接失败，使用本地缓存:', e.message);
  }
}

// 读取数据（从 localStorage 缓存）
export function getData(key) {
  const data = localStorage.getItem(`wh_${key}`);
  if (data) return JSON.parse(data);
  return [];
}

// 保存数据（写 localStorage + 同步到后端）
export async function setData(key, data) {
  localStorage.setItem(`wh_${key}`, JSON.stringify(data));
  const tableName = TABLE_MAP[key];
  if (tableName) {
    try {
      await fetch(`${API_BASE}/${tableName}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    } catch (e) {
      console.warn('[数据层] 同步失败:', e.message);
    }
  }
}

// 生成 ID
export function genId(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// 辅助：获取物料名称
export function getMaterialName(id) {
  const m = getData('materialInfos').find(x => x.id === id);
  return m ? m.name : id;
}

// 辅助：获取供应商名称
export function getSupplierName(id) {
  const s = getData('suppliers').find(x => x.id === id);
  return s ? s.name : id;
}
