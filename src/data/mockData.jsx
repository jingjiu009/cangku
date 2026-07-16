// 仓管系统 PRD 全量数据层
const KEYS = {
  suppliers: 'wh_suppliers',
  materials: 'wh_materials',
  supplyArchives: 'wh_supplyArchives',
  purchaseOrders: 'wh_purchaseOrders',
  batchCosts: 'wh_batchCosts',
  ioRecords: 'wh_ioRecords',
  partsCatalog: 'wh_partsCatalog',
  inventoryLedger: 'wh_inventoryLedger',
  monthlyChecks: 'wh_monthlyChecks',
  toolAssets: 'wh_toolAssets',
};

// 默认供应商数据
const defaultSuppliers = [
  { id: 'SUP001', name: '深圳科技有限公司', contact: '张三', phone: '13800138001', address: '深圳市南山区', supplyDays: 7, status: '正常', remark: '' },
  { id: 'SUP002', name: '上海贸易公司', contact: '李四', phone: '13800138002', address: '上海市浦东新区', supplyDays: 5, status: '正常', remark: '' },
  { id: 'SUP003', name: '广州制造厂', contact: '王五', phone: '13800138003', address: '广州市白云区', supplyDays: 10, status: '停用', remark: '合同到期' },
];

// 默认物料数据
const defaultMaterials = [
  { id: 'MAT001', name: '主控电路板V2', category: '配件', brand: '华为', manufacturer: '华为技术', model: 'PCB-M3', version: 'V2.0', spec: '100x80mm', unit: '件', safetyStock: 100, ageWarnDays: 90, defaultArea: '良品区', barcode: true, bomId: 'BOM-FP001', status: '正常', remark: '' },
  { id: 'MAT002', name: 'M3螺丝', category: '配件', brand: '国标', manufacturer: '标准件厂', model: 'M3x8', version: 'V1.0', spec: 'M3x8mm', unit: '个', safetyStock: 5000, ageWarnDays: 365, defaultArea: '良品区', barcode: true, bomId: 'BOM-FP001', status: '正常', remark: '' },
  { id: 'MAT003', name: '智能终端S1', category: '成品', brand: '自研', manufacturer: '本公司', model: 'ST-S1', version: 'V1.0', spec: '标准型', unit: '套', safetyStock: 20, ageWarnDays: 180, defaultArea: '良品区', barcode: true, bomId: '', status: '正常', remark: '主力产品' },
  { id: 'MAT004', name: '电烙铁', category: '循环工具', brand: '白光', manufacturer: 'HAKKO', model: 'FX-880D', version: '', spec: '恒温', unit: '套', safetyStock: 5, ageWarnDays: 0, defaultArea: '良品区', barcode: false, bomId: '', status: '正常', remark: '' },
  { id: 'MAT005', name: '锡丝', category: '一次性低值耗材', brand: '安泰信', manufacturer: '安泰信', model: 'Sn63Pb37', version: '', spec: '0.8mm', unit: '米', safetyStock: 200, ageWarnDays: 0, defaultArea: '低值易耗品库', barcode: false, bomId: '', status: '正常', remark: '' },
  { id: 'MAT006', name: '旧型号传感器', category: '配件', brand: '欧姆龙', manufacturer: 'OMRON', model: 'E3Z-T11', version: 'V1.0', spec: 'NPN', unit: '个', safetyStock: 50, ageWarnDays: 60, defaultArea: '良品区', barcode: true, bomId: '', status: '停产淘汰', remark: '已淘汰' },
];

// 默认供货档案
const defaultSupplyArchives = [
  { materialId: 'MAT001', supplierId: 'SUP001', supplierName: '深圳科技有限公司', price: 85, minOrder: 50, supplyDays: 7, isDefault: true, startDate: '2025-01-01', endDate: '2026-12-31', warrantyDays: 365, packageSpec: '盘装50片', badPay: '不良品全额赔付', updater: '张三', updateTime: '2025-01-15' },
  { materialId: 'MAT001', supplierId: 'SUP002', supplierName: '上海贸易公司', price: 92, minOrder: 20, supplyDays: 5, isDefault: false, startDate: '2025-03-01', endDate: '2026-06-30', warrantyDays: 180, packageSpec: '散装', badPay: '不良品换货', updater: '李四', updateTime: '2025-03-10' },
  { materialId: 'MAT002', supplierId: 'SUP001', supplierName: '深圳科技有限公司', price: 0.15, minOrder: 1000, supplyDays: 3, isDefault: true, startDate: '2025-01-01', endDate: '2026-12-31', warrantyDays: 0, packageSpec: '袋装1000个', badPay: '整批退换', updater: '张三', updateTime: '2025-01-15' },
];

// 通用存储
export function getData(key) {
  const data = localStorage.getItem(KEYS[key]);
  if (data) return JSON.parse(data);
  const defaults = {
    suppliers: defaultSuppliers,
    materials: defaultMaterials,
    supplyArchives: defaultSupplyArchives,
    purchaseOrders: [],
    batchCosts: [],
    ioRecords: [
      { id: 'IO001', dateTime: '2026/01/01 10:21', department: '硬件部', partCategory: '配件', partName: '摄像头', manufacturer: '海康威视', model: '海康02', version: '', quantity: 1, direction: '出库', status: '申请出库', handler: '杨杰峰', warehouseManager: '', remark: '' },
      { id: 'IO002', dateTime: '2026/01/01 10:21', department: '硬件部', partCategory: '配件', partName: '天线', manufacturer: '金华天线厂', model: '2米', version: '', quantity: 5, direction: '入库', status: '待复核', handler: '钟玲', warehouseManager: '钟玲', remark: '' },
      { id: 'IO003', dateTime: '2026/01/02 10:21', department: '采购部', partCategory: '配件', partName: '摄像头', manufacturer: '海康威视', model: '海康02', version: '', quantity: 10, direction: '入库', status: '已入库', handler: '钟玲', warehouseManager: '钟玲', remark: '' },
    ],
    partsCatalog: [
      { id: 'P001', partName: '摄像头', category: '配件', manufacturer: '海康威视', model: '海康02', applicableProduct: ['通用'] },
      { id: 'P002', partName: '电缆', category: '耗材品', manufacturer: '', model: '', applicableProduct: ['通用'] },
      { id: 'P003', partName: '流量计', category: '配件', manufacturer: '', model: '', applicableProduct: ['油耗监控'] },
    ],
    inventoryLedger: [],
    monthlyChecks: [],
    toolAssets: [],
  };
  const val = defaults[key] || [];
  localStorage.setItem(KEYS[key], JSON.stringify(val));
  return val;
}

export function setData(key, data) {
  localStorage.setItem(KEYS[key], JSON.stringify(data));
}

export function genId(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// 辅助：获取物料名称
export function getMaterialName(id) {
  const m = getData('materials').find(x => x.id === id);
  return m ? m.name : id;
}

// 辅助：获取供应商名称
export function getSupplierName(id) {
  const s = getData('suppliers').find(x => x.id === id);
  return s ? s.name : id;
}
