// 默认种子数据 — 首次部署时写入数据库
export const TABLES = [
  'suppliers', 'materials', 'supplyArchives', 'purchaseOrders',
  'purchaseInbounds', 'assemblyOutbounds', 'batchCosts', 'ioRecords',
  'partsCatalog', 'inventoryLedger', 'monthlyChecks', 'toolAssets',
  'materialCategories', 'materialInfos', 'warehouses',
  'warehouseAreas', 'warehouseShelves', 'bomProducts',
  'salesOutbounds', 'salesDeliveries', 'salesImplementations',
  'purchaseReturns', 'ioProcessQueue', 'quotationTemplates',
  'purchaseRequests', 'purchaseDemands', 'paymentTemplates',
];

export const DEFAULTS = {
  suppliers: [
    { id: 'GYS001', name: '深圳同进科技有限公司', contact: '张三', phone: '15569698888', address: '广州天河中山大道11号', deliveryDays: 7, status: '正常', remark: '', shortName: '同进科技' },
    { id: 'GYS002', name: '广州海康威视数字技术有限公司', contact: '李四', phone: '15893635227', address: '广州黄埔香雪大道11号', deliveryDays: 3, status: '正常', remark: '', shortName: '海康威视' },
    { id: 'GYS003', name: '中国移动通信集团广东有限公司广州分公司', contact: '赵六', phone: '15569698888', address: '广州珠江新城11号', deliveryDays: 2, status: '正常', remark: '', shortName: '广州移动' },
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
    { materialId: 'MI001', supplierId: 'GYS001', supplierName: '深圳同进科技有限公司', price: 350, minOrder: 10, supplyDays: 7, isDefault: true, startDate: '2025-01-01', endDate: '2026-12-31', warrantyDays: 365, packageSpec: '箱装', badPay: '不良品全额赔付', updater: '张三', updateTime: '2025-01-15' },
    { materialId: 'MI001', supplierId: 'GYS002', supplierName: '广州海康威视数字技术有限公司', price: 380, minOrder: 5, supplyDays: 5, isDefault: false, startDate: '2025-03-01', endDate: '2026-06-30', warrantyDays: 180, packageSpec: '散装', badPay: '不良品换货', updater: '李四', updateTime: '2025-03-10' },
    { materialId: 'MI002', supplierId: 'GYS001', supplierName: '深圳同进科技有限公司', price: 520, minOrder: 5, supplyDays: 7, isDefault: true, startDate: '2025-01-01', endDate: '2026-12-31', warrantyDays: 365, packageSpec: '箱装', badPay: '不良品全额赔付', updater: '张三', updateTime: '2025-01-15' },
    { materialId: 'MI002', supplierId: 'GYS003', supplierName: '中国移动通信集团广东有限公司广州分公司', price: 490, minOrder: 10, supplyDays: 10, isDefault: false, startDate: '2025-01-01', endDate: '2026-12-31', warrantyDays: 180, packageSpec: '箱装', badPay: '不良品退换', updater: '王五', updateTime: '2025-02-20' },
  ],
  purchaseOrders: [],
  purchaseRequests: [],
  purchaseDemands: [],
  paymentTemplates: [
    { id: 'PT001', printTitle: '采购付款单', showTaxNo: true, showSeal: true, footerNote: '请核对信息后付款' },
  ],
  purchaseInbounds: [],
  assemblyOutbounds: [],
  batchCosts: [],
  ioRecords: [],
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
  salesOutbounds: [
    { id: 'SO001', outboundTime: '2026-04-11 15:37:29', outboundNo: '20260602121516002', productCode: 'cphc000003', quantity: 1, productVersion: '货舱监控-珠电版', productCategory: '货舱监控', implementNo: 'xs0000001-02', salesperson: '吴红柳', customer: '中交三航', vesselName: '中交01', actualPrice: 5000, equipmentCost: 5000, installCost: 0, materialCost: 0, travelCost: 0 },
    { id: 'SO002', outboundTime: '2026-04-11 15:37:29', outboundNo: '20260602121516002', productCode: 'cphc000004', quantity: 1, productVersion: '江船简易版', productCategory: '客渡船智能监控', implementNo: 'xs0000001-02', salesperson: '吴红柳', customer: '中交三航', vesselName: '中交02', actualPrice: 5000, equipmentCost: 5000, installCost: 0, materialCost: 0, travelCost: 0 },
    { id: 'SO003', outboundTime: '2026-04-11 15:37:29', outboundNo: '20260602121516002', productCode: 'cphc000005', quantity: 1, productVersion: '江船简易版', productCategory: '客渡船智能监控', implementNo: 'xs0000001-02', salesperson: '吴红柳', customer: '中交三航', vesselName: '中交03', actualPrice: 5000, equipmentCost: 5000, installCost: 1800, materialCost: 19, travelCost: 720 },
    { id: 'SO004', outboundTime: '2026-04-11 15:37:29', outboundNo: '20260602121516002', productCode: 'cphc000006', quantity: 1, productVersion: '江船简易版', productCategory: '客渡船智能监控', implementNo: 'xs0000001-02', salesperson: '吴红柳', customer: '中交三航', vesselName: '中交08', actualPrice: 5000, equipmentCost: 5000, installCost: 1800, materialCost: 19, travelCost: 720 },
  ],
  salesDeliveries: [
    { id: 'SD002', orderNo: '20260602121516002', implementationId: 'SI002', implementationNo: 'CGY-01-20260601009', customerName: '中远海运', vesselName: '船舶99', productCategory: '货舱监控', productName: '货舱监控-珠电版', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', status: '已发货', creator: '吴经理', createTime: '2026-04-11 15:37:29' },
    { id: 'SD003', orderNo: '20260602121516002', implementationId: 'SI002', implementationNo: 'CGY-01-20260601009', customerName: '中远海运', vesselName: '船舶88', productCategory: '货舱监控', productName: '货舱监控-珠电版', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', status: '已发货', creator: '吴经理', createTime: '2026-04-11 15:37:29' },
    { id: 'SD004', orderNo: '20260602121516002', implementationId: 'SI002', implementationNo: 'CGY-01-20260601009', customerName: '中远海运', vesselName: '船舶99', productCategory: '货舱监控', productName: '货舱监控-珠电版', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', status: '已发货', creator: '吴经理', createTime: '2026-04-11 15:37:29' },
  ],
  salesImplementations: [
    { id: 'SI001', projectName: '货舱视频监控监控系统-珠电', companyName: '中远海运', product: '智能监控-专业版(危化品船)', salesAmount: 5000, deviceManager: '', constructionPlanner: '', constructionManager: '', systemConfigManager: '', deliveryManager: '', estimatedShipTime: '', constructionCompleteTime: '', deliveryAcceptTime: '', status: '待处理', stage: '草稿', createTime: '2026-07-17 10:14:03', vessels: [{ id: 'V001', vesselName: '', vesselType: '', productType: '', equipmentConfig: '', contact: '', contactPhone: '', annualFee: '', annualFeeDesc: '', annualFeeStart: '', annualFeeEnd: '', mmsi: '', platforms: [], mailAddress: '' }] },
    { id: 'SI002', orderNo: 'CGY-01-20260601009', projectName: 'xxxx公司实施申请单', companyName: '中远海运', product: '货舱监控-珠电版', productCategory: '货舱监控', salesAmount: 8000, status: '待发货', stage: '已提交', createTime: '2025-06-06 12:12:12', creator: '吴经理', vessels: [
      { id: 'V001', vesselName: '船舶88', vesselType: '货船', productType: '货舱监控-珠电版', equipmentConfig: '标配', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', platforms: [] },
      { id: 'V002', vesselName: '船舶99', vesselType: '货船', productType: '货舱监控-珠电版', equipmentConfig: '标配', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', platforms: [] },
      { id: 'V003', vesselName: '船舶100', vesselType: '货船', productType: '货舱监控-珠电版', equipmentConfig: '标配', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', platforms: [] },
    ]},
    { id: 'SI003', orderNo: 'CGY-01-20260601010', projectName: 'xxxx公司实施申请单', companyName: '中远海运', product: '货舱监控-珠电版', productCategory: '货舱监控', salesAmount: 6000, status: '待发货', stage: '已提交', createTime: '2025-06-06 12:12:12', creator: '吴经理', vessels: [
      { id: 'V001', vesselName: '船舶1', vesselType: '货船', productType: '货舱监控-珠电版', equipmentConfig: '标配', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', platforms: [] },
      { id: 'V002', vesselName: '船舶2', vesselType: '货船', productType: '货舱监控-珠电版', equipmentConfig: '标配', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', platforms: [] },
      { id: 'V003', vesselName: '船舶3', vesselType: '货船', productType: '货舱监控-珠电版', equipmentConfig: '标配', contact: '罗永福', contactPhone: '15521237881', mailAddress: '广州南沙区南沙大道99号', platforms: [] },
    ]},
  ],
  purchaseReturns: [
    { id: 'PR001', orderNo: '20260602121516002', orderName: '录像机采购', supplierName: '海康威视', reason: '物料损坏', warehouseName: '天河仓', createTime: '2026-04-11 15:37:29', creator: '钟玲', status: '已退货', items: [{ materialName: '海螺摄像头', materialCode: '2566', model: '1080p、高清摄像头', orderQty: 100, returnableQty: 20, returnQty: 5, warehouseName: '天河仓' }] },
    { id: 'PR002', orderNo: '20260602121516002', orderName: '录像机采购', supplierName: '海康威视', reason: '物料损坏', warehouseName: '天河仓', createTime: '2026-04-11 15:37:29', creator: '钟玲', status: '已退货', items: [{ materialName: '算法摄像头', materialCode: '2588', model: '150度、夜视、红外', orderQty: 100, returnableQty: 20, returnQty: 3, warehouseName: '天河仓' }] },
    { id: 'PR003', orderNo: '20260602121516002', orderName: '录像机采购', supplierName: '海康威视', reason: '物料损坏', warehouseName: '天河仓', createTime: '2026-04-11 15:37:29', creator: '钟玲', status: '已退货', items: [{ materialName: '海螺摄像头', materialCode: '2566', model: '1080p、高清摄像头', orderQty: 100, returnableQty: 20, returnQty: 2, warehouseName: '天河仓' }] },
    { id: 'PR004', orderNo: '20260602121516002', orderName: '录像机采购', supplierName: '海康威视', reason: '物料损坏', warehouseName: '天河仓', createTime: '2026-04-11 15:37:29', creator: '钟玲', status: '已退货', items: [{ materialName: '算法摄像头', materialCode: '2588', model: '150度、夜视、红外', orderQty: 100, returnableQty: 20, returnQty: 1, warehouseName: '天河仓' }] },
  ],
  ioProcessQueue: [],
  quotationTemplates: [
    { id: 'QT001', name: 'bbbbbbb', category: '油耗监控系统', version: '整船消耗量监控', status: '启用', updater: '张龙飞', updateTime: '2026-07-27 14:29:22', items: [
      { id: 'QI001', materialId: 'MI001', materialName: '终端主机3068', materialCode: '0001', model: 'DS-2CD2T26FWDA3-IS', purchaseMethod: '航易采购', manufacturer: '同进科技', quantity: 1, unitPrice: 2400 },
      { id: 'QI002', materialId: 'MI002', materialName: '终端主机3069', materialCode: '0002', model: 'DS-2CD2T46FWDA3-IS', purchaseMethod: '航易采购', manufacturer: '同进科技', quantity: 1, unitPrice: 2400 },
      { id: 'QI003', materialId: 'MI003', materialName: '海螺摄像头', materialCode: '2566', model: '1080p', purchaseMethod: '客户自购', manufacturer: '海康', quantity: 1, unitPrice: 0 },
    ]},
    { id: 'QT002', name: 'yyyyyyyyy', category: '货舱监控', version: '多镜头分体机（基础版）', status: '启用', updater: '张龙飞', updateTime: '2026-07-27 14:21:04', items: [] },
  ],
};
