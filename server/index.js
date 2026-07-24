import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 确保 data 目录存在
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// 所有数据表名
const TABLES = [
  'suppliers', 'materials', 'supplyArchives', 'purchaseOrders',
  'purchaseInbounds', 'assemblyOutbounds', 'batchCosts', 'ioRecords',
  'partsCatalog', 'inventoryLedger', 'monthlyChecks', 'toolAssets',
  'materialCategories', 'materialInfos', 'warehouses',
  'warehouseAreas', 'warehouseShelves', 'bomProducts',
];

// 读取 JSON 文件
function readTable(name) {
  const file = path.join(DATA_DIR, `${name}.json`);
  if (!fs.existsSync(file)) return [];
  try {
    return JSON.parse(fs.readFileSync(file, 'utf-8'));
  } catch {
    return [];
  }
}

// 写入 JSON 文件
function writeTable(name, data) {
  const file = path.join(DATA_DIR, `${name}.json`);
  fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf-8');
}

// 生成 ID
function genId(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// 默认数据
const DEFAULTS = {
  suppliers: [
    { id: 'SUP001', name: '深圳科技有限公司', contact: '张三', phone: '13800138001', address: '深圳市南山区', supplyDays: 7, status: '正常', remark: '' },
    { id: 'SUP002', name: '上海贸易公司', contact: '李四', phone: '13800138002', address: '上海市浦东新区', supplyDays: 5, status: '正常', remark: '' },
    { id: 'SUP003', name: '广州制造厂', contact: '王五', phone: '13800138003', address: '广州市白云区', supplyDays: 10, status: '停用', remark: '合同到期' },
  ],
  materials: [
    { id: 'MAT001', name: '主控电路板V2', category: '物料', brand: '华为', manufacturer: '华为技术', model: 'PCB-M3', version: 'V2.0', spec: '100x80mm', unit: '件', safetyStock: 100, ageWarnDays: 90, defaultArea: '良品区', barcode: true, bomId: 'BOM-FP001', status: '正常', remark: '' },
    { id: 'MAT002', name: 'M3螺丝', category: '物料', brand: '国标', manufacturer: '标准件厂', model: 'M3x8', version: 'V1.0', spec: 'M3x8mm', unit: '个', safetyStock: 5000, ageWarnDays: 365, defaultArea: '良品区', barcode: true, bomId: 'BOM-FP001', status: '正常', remark: '' },
    { id: 'MAT003', name: '智能终端S1', category: '成品', brand: '自研', manufacturer: '本公司', model: 'ST-S1', version: 'V1.0', spec: '标准型', unit: '套', safetyStock: 20, ageWarnDays: 180, defaultArea: '良品区', barcode: true, bomId: '', status: '正常', remark: '主力产品' },
    { id: 'MAT004', name: '电烙铁', category: '循环工具', brand: '白光', manufacturer: 'HAKKO', model: 'FX-880D', version: '', spec: '恒温', unit: '套', safetyStock: 5, ageWarnDays: 0, defaultArea: '良品区', barcode: false, bomId: '', status: '正常', remark: '' },
    { id: 'MAT005', name: '锡丝', category: '一次性低值耗材', brand: '安泰信', manufacturer: '安泰信', model: 'Sn63Pb37', version: '', spec: '0.8mm', unit: '米', safetyStock: 200, ageWarnDays: 0, defaultArea: '低值易耗品库', barcode: false, bomId: '', status: '正常', remark: '' },
    { id: 'MAT006', name: '旧型号传感器', category: '物料', brand: '欧姆龙', manufacturer: 'OMRON', model: 'E3Z-T11', version: 'V1.0', spec: 'NPN', unit: '个', safetyStock: 50, ageWarnDays: 60, defaultArea: '良品区', barcode: true, bomId: '', status: '停产淘汰', remark: '已淘汰' },
  ],
  supplyArchives: [
    { materialId: 'MI001', supplierId: 'SUP001', supplierName: '深圳科技有限公司', price: 350, minOrder: 10, supplyDays: 7, isDefault: true, startDate: '2025-01-01', endDate: '2026-12-31', warrantyDays: 365, packageSpec: '箱装', badPay: '不良品全额赔付', updater: '张三', updateTime: '2025-01-15' },
    { materialId: 'MI001', supplierId: 'SUP002', supplierName: '上海贸易公司', price: 380, minOrder: 5, supplyDays: 5, isDefault: false, startDate: '2025-03-01', endDate: '2026-06-30', warrantyDays: 180, packageSpec: '散装', badPay: '不良品换货', updater: '李四', updateTime: '2025-03-10' },
    { materialId: 'MI002', supplierId: 'SUP001', supplierName: '深圳科技有限公司', price: 520, minOrder: 5, supplyDays: 7, isDefault: true, startDate: '2025-01-01', endDate: '2026-12-31', warrantyDays: 365, packageSpec: '箱装', badPay: '不良品全额赔付', updater: '张三', updateTime: '2025-01-15' },
    { materialId: 'MI002', supplierId: 'SUP003', supplierName: '广州制造厂', price: 490, minOrder: 10, supplyDays: 10, isDefault: false, startDate: '2025-01-01', endDate: '2026-12-31', warrantyDays: 180, packageSpec: '箱装', badPay: '不良品退换', updater: '王五', updateTime: '2025-02-20' },
  ],
  purchaseOrders: [],
  purchaseInbounds: [],
  assemblyOutbounds: [],
  batchCosts: [],
  ioRecords: [
    { id: 'IO001', dateTime: '2026/01/01 10:21', department: '硬件部', partCategory: '物料', partName: '摄像头', manufacturer: '海康威视', model: '海康02', version: '', quantity: 1, direction: '出库', status: '申请出库', handler: '杨杰峰', warehouseManager: '', remark: '' },
    { id: 'IO002', dateTime: '2026/01/01 10:21', department: '硬件部', partCategory: '物料', partName: '天线', manufacturer: '金华天线厂', model: '2米', version: '', quantity: 5, direction: '入库', status: '待复核', handler: '钟玲', warehouseManager: '钟玲', remark: '' },
    { id: 'IO003', dateTime: '2026/01/02 10:21', department: '采购部', partCategory: '物料', partName: '摄像头', manufacturer: '海康威视', model: '海康02', version: '', quantity: 10, direction: '入库', status: '已入库', handler: '钟玲', warehouseManager: '钟玲', remark: '' },
  ],
  partsCatalog: [
    { id: 'P001', partName: '摄像头', category: '物料', manufacturer: '海康威视', model: '海康02', applicableProduct: ['通用'] },
    { id: 'P002', partName: '电缆', category: '耗材品', manufacturer: '', model: '', applicableProduct: ['通用'] },
    { id: 'P003', partName: '流量计', category: '物料', manufacturer: '', model: '', applicableProduct: ['油耗监控'] },
  ],
  inventoryLedger: [],
  monthlyChecks: [],
  toolAssets: [],
  materialCategories: [
    { id: 'CAT001', name: '主机', parentId: null, sort: 2, updater: '当前操作员', updateTime: '2026-07-20 14:24:41' },
    { id: 'CAT002', name: '摄像头', parentId: 'CAT001', sort: 1, updater: '当前操作员', updateTime: '2026-07-20 14:24:41' },
    { id: 'CAT003', name: '流量计', parentId: 'CAT001', sort: 2, updater: '当前操作员', updateTime: '2026-07-20 14:24:41' },
    { id: 'CAT004', name: '主控箱', parentId: 'CAT001', sort: 3, updater: '当前操作员', updateTime: '2026-07-20 14:24:41' },
    { id: 'CAT005', name: '半成品', parentId: null, sort: 1, updater: '罗永福', updateTime: '2025-09-01 12:12:51' },
    { id: 'CAT006', name: '交换机', parentId: 'CAT005', sort: 1, updater: '罗永福', updateTime: '2025-09-01 12:12:51' },
  ],
  materialInfos: [
    { id: 'MI001', categoryName: '摄像头', name: '网络摄像头', code: '0001', attribute: '成品', unit: '台', manufacturer: '海康威视', manufacturerShort: '海康', model: 'DS-2CD2T26FWDA3-IS', version: 'V1.0', status: '启用', costPrice: 350, updater: '卫晓彤', updateTime: '2025-06-06 12:12:12', suppliers: [] },
    { id: 'MI002', categoryName: '摄像头', name: '网络摄像头', code: '0002', attribute: '半成品', unit: '套', manufacturer: '海康威视', manufacturerShort: '海康', model: 'DS-2CD2T46FWDA3-IS', version: 'V2.0', status: '停用', costPrice: 520, updater: '卫晓彤', updateTime: '2025-06-06 12:12:12', suppliers: [] },
  ],
  warehouses: [
    { id: 'WH001', name: '黄埔大道仓库', code: 'A01', status: '启用', type: '成品仓', manager: '钟玲', createTime: '2022-01-07', updateTime: '2022-01-07' },
    { id: 'WH002', name: '天河仓', code: 'B02', status: '启用', type: '半成品仓', manager: '冯工', createTime: '2022-01-07', updateTime: '2022-01-07' },
    { id: 'WH003', name: '新造仓', code: 'B03', status: '停用', type: '物料仓', manager: '冯工', createTime: '2022-01-07', updateTime: '2022-01-07' },
  ],
  warehouseAreas: [
    { id: 'AR001', warehouseId: 'WH001', name: '待入库区', code: 'A01-01', status: '启用', manager: '', createTime: '2023-12-23', updateTime: '2023-12-23' },
    { id: 'AR002', warehouseId: 'WH001', name: '良品区', code: 'A01-02', status: '启用', manager: '', createTime: '2023-03-14', updateTime: '2023-03-14' },
    { id: 'AR003', warehouseId: 'WH001', name: '报废区', code: 'A01-03', status: '启用', manager: '', createTime: '2023-03-14', updateTime: '2023-03-14' },
  ],
  warehouseShelves: [
    { id: 'SH001', areaId: 'AR001', name: '零件货架', code: 'A01-01-01', status: '启用', manager: '', createTime: '2022-12-04', updateTime: '2022-12-04' },
    { id: 'SH002', areaId: 'AR001', name: '线束货架', code: 'A01-01-02', status: '启用', manager: '', createTime: '2023-11-04', updateTime: '2023-11-04' },
    { id: 'SH003', areaId: 'AR001', name: '电源货架', code: 'A01-01-03', status: '启用', manager: '', createTime: '2023-11-18', updateTime: '2023-11-18' },
  ],
  bomProducts: [
    {
      id: 'BOM001', name: '货舱主控箱', category: '成品', code: '0001', attribute: '成品', status: '启用',
      updater: '卫晓彤', updateTime: '2025-06-06 12:12:12',
      bomItems: [
        { id: 'BI001', category: '硬盘', name: '2T存储卡', manufacturer: '海康威视', version: 'HAI2026', code: '2566', model: '2T' },
        { id: 'BI002', category: '交互机', name: '防爆摄像头', manufacturer: '海康威视', version: 'HAI2026', code: '2567', model: 'USR-S1210P' },
        { id: 'BI003', category: '电源', name: '12V电源', manufacturer: '海康威视', version: 'HAI2026', code: '2569', model: '12v' },
      ],
    },
    {
      id: 'BOM002', name: '综合AI主控箱', category: '成品', code: '0002', attribute: '成品', status: '停用',
      updater: '卫晓彤', updateTime: '2025-06-06 12:12:12',
      bomItems: [
        { id: 'BI004', category: '硬盘', name: '4T存储卡', manufacturer: '海康威视', version: 'HAI2026', code: '2570', model: '4T' },
      ],
    },
    {
      id: 'BOM003', name: '货舱监控-珠电版', category: '货舱监控', code: '0003', attribute: '2025', status: '启用',
      updater: '卫晓彤', updateTime: '2025-06-06 12:12:12',
      bomItems: [
        { id: 'BI005', category: '摄像头', name: '海螺摄像头', manufacturer: '海康威视', version: 'V1.0', code: '2566', model: '1080p、高清摄像头' },
        { id: 'BI006', category: '摄像头', name: '算法摄像头', manufacturer: '海康威视', version: 'V1.0', code: '2588', model: '150度、夜视、红外' },
        { id: 'BI007', category: '存储', name: '存储', manufacturer: '闪迪', version: 'V1.0', code: '2599', model: '2T' },
        { id: 'BI008', category: '主控箱', name: '货舱监控主控箱', manufacturer: '航易科技', version: 'V1.0', code: '009', model: '2T' },
      ],
    },
    {
      id: 'BOM004', name: '货舱监控-一体机版', category: '货舱监控', code: '0004', attribute: '成品', status: '启用',
      updater: '卫晓彤', updateTime: '2025-06-06 12:12:12',
      bomItems: [
        { id: 'BI009', category: '摄像头', name: '海螺摄像头', manufacturer: '海康威视', version: 'V1.0', code: '2566', model: '1080p、高清摄像头' },
        { id: 'BI010', category: '存储', name: '存储', manufacturer: '闪迪', version: 'V1.0', code: '2599', model: '2T' },
      ],
    },
  ],
};

// 初始化：如果数据文件不存在，写入默认数据
function initDataFiles() {
  for (const table of TABLES) {
    const file = path.join(DATA_DIR, `${table}.json`);
    if (!fs.existsSync(file)) {
      writeTable(table, DEFAULTS[table] || []);
    }
  }
}

initDataFiles();

// ===== API 路由 =====

// 获取所有数据（前端初始化用）
app.get('/api/init', (req, res) => {
  const result = {};
  for (const table of TABLES) {
    result[table] = readTable(table);
  }
  res.json(result);
});

// 为每个表创建 CRUD 路由
for (const table of TABLES) {
  // 获取列表
  app.get(`/api/${table}`, (req, res) => {
    res.json(readTable(table));
  });

  // 新增
  app.post(`/api/${table}`, (req, res) => {
    const data = readTable(table);
    const item = req.body;
    if (!item.id) item.id = genId(table.substring(0, 3).toUpperCase());
    data.push(item);
    writeTable(table, data);
    res.json(item);
  });

  // 批量保存（替换整个表）
  app.put(`/api/${table}`, (req, res) => {
    writeTable(table, req.body);
    res.json({ success: true });
  });

  // 更新单条
  app.put(`/api/${table}/:id`, (req, res) => {
    const data = readTable(table);
    const idx = data.findIndex(item => item.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: '未找到' });
    data[idx] = { ...data[idx], ...req.body };
    writeTable(table, data);
    res.json(data[idx]);
  });

  // 删除
  app.delete(`/api/${table}/:id`, (req, res) => {
    let data = readTable(table);
    data = data.filter(item => item.id !== req.params.id);
    writeTable(table, data);
    res.json({ success: true });
  });
}

// 生成 ID
app.get('/api/genId', (req, res) => {
  const prefix = req.query.prefix || '';
  res.json({ id: genId(prefix) });
});

const PORT = 3001;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`后端服务已启动: http://localhost:${PORT}`);
  console.log(`数据目录: ${DATA_DIR}`);
});
