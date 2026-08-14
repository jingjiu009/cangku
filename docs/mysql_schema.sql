-- ============================================================
-- 仓库进销存管理系统 - MySQL 建表语句（含字段中文备注）
-- 生成时间: 2026/8/12 15:24:28
-- 说明: 原系统数据层为 JSON 文件/Supabase(JSONB)，以下为等价的 MySQL 关系型设计
-- 类型规则: 字符串→VARCHAR/TEXT, 整数→INT, 小数→DECIMAL(18,2), 日期→DATE/DATETIME, 嵌套结构→JSON
-- ============================================================

-- ------------------------------------------------------------
-- approvalPool (14 条数据)  source: server/data/approvalPool.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `approvalPool`;
CREATE TABLE `approvalPool` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `applicant` VARCHAR(50) DEFAULT NULL COMMENT '申请人',
  `approvalNo` VARCHAR(50) DEFAULT NULL COMMENT '审批编号',
  `approveLevel` VARCHAR(50) DEFAULT NULL COMMENT '审批层级',
  `approver` VARCHAR(50) DEFAULT NULL COMMENT '审批人',
  `approveRemark` VARCHAR(50) DEFAULT NULL COMMENT '审批意见',
  `approveTime` VARCHAR(50) DEFAULT NULL COMMENT '审批时间',
  `bizId` VARCHAR(50) DEFAULT NULL COMMENT '关联业务ID',
  `bizType` VARCHAR(50) DEFAULT NULL COMMENT '业务类型（销售报价/销售实施/采购审批）',
  `countersignFlow` JSON DEFAULT NULL COMMENT '会签流程（JSON）',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `submitTime` DATETIME DEFAULT NULL COMMENT '提交时间',
  `summary` VARCHAR(50) DEFAULT NULL COMMENT '摘要',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='审批池（销售报价/实施/采购审批记录）';

-- ------------------------------------------------------------
-- assemblyOutbounds (21 条数据)  source: server/data/assemblyOutbounds.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `assemblyOutbounds`;
CREATE TABLE `assemblyOutbounds` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `applicant` VARCHAR(50) DEFAULT NULL COMMENT '申请人',
  `assembler` VARCHAR(50) DEFAULT NULL COMMENT '装配人',
  `assemblyQty` INT DEFAULT NULL COMMENT '装配数量',
  `assemblyTime` DATETIME DEFAULT NULL COMMENT '装配时间',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `direction` VARCHAR(50) DEFAULT NULL COMMENT '出入库方向（入库/出库）',
  `implementationName` VARCHAR(50) DEFAULT NULL COMMENT '实施项目名称',
  `inspector` VARCHAR(50) DEFAULT NULL COMMENT '检验人',
  `inspectTime` VARCHAR(50) DEFAULT NULL COMMENT '检验时间',
  `items` JSON DEFAULT NULL COMMENT '明细列表（JSON）',
  `materialQty` INT DEFAULT NULL COMMENT '物料数量',
  `orderNo` VARCHAR(50) DEFAULT NULL COMMENT '订单编号',
  `processor` VARCHAR(50) DEFAULT NULL COMMENT '办理人',
  `processTime` DATETIME DEFAULT NULL COMMENT '办理时间',
  `productBarcode` VARCHAR(50) DEFAULT NULL COMMENT '成品条码',
  `productName` VARCHAR(50) DEFAULT NULL COMMENT '产品名称',
  `quantity` INT DEFAULT NULL COMMENT '数量',
  `source` VARCHAR(50) DEFAULT NULL COMMENT '来源',
  `sourceOrderNo` VARCHAR(50) DEFAULT NULL COMMENT '来源单号',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `transferred` TINYINT(1) DEFAULT NULL COMMENT '是否已转移',
  `type` VARCHAR(50) DEFAULT NULL COMMENT '类型',
  `vesselNames` JSON DEFAULT NULL COMMENT '船舶名称列表（JSON）',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='装配出入库记录';

-- ------------------------------------------------------------
-- assemblyStock (39 条数据)  source: server/data/assemblyStock.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `assemblyStock`;
CREATE TABLE `assemblyStock` (
  `materialCode` VARCHAR(50) DEFAULT NULL COMMENT '物料编码',
  `materialName` VARCHAR(50) DEFAULT NULL COMMENT '物料名称',
  `orderNo` VARCHAR(50) DEFAULT NULL COMMENT '订单编号',
  `qty` INT DEFAULT NULL COMMENT '数量'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='装配库存';

-- ------------------------------------------------------------
-- batchCosts (0 条数据)  source: server/data/batchCosts.json
-- 注意: 当前无数据且无种子数据，仅生成占位 id 列，字段需按业务补充
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `batchCosts`;
CREATE TABLE `batchCosts` (
  `id` VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='批次成本';

-- ------------------------------------------------------------
-- bomProducts (4 条数据)  source: server/data/bomProducts.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `bomProducts`;
CREATE TABLE `bomProducts` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `attribute` VARCHAR(50) DEFAULT NULL COMMENT '物料属性（物料/成品/工具）',
  `bomItems` JSON DEFAULT NULL COMMENT 'BOM物料明细（JSON）',
  `category` VARCHAR(50) DEFAULT NULL COMMENT '分类',
  `code` VARCHAR(50) DEFAULT NULL COMMENT '编码',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='BOM产品（物料清单）';

-- ------------------------------------------------------------
-- commissionRecords (33 条数据)  source: server/data/commissionRecords.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `commissionRecords`;
CREATE TABLE `commissionRecords` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `applicant` VARCHAR(50) DEFAULT NULL COMMENT '申请人',
  `commissionAmount` DECIMAL(18,2) DEFAULT NULL COMMENT '提成金额（元）',
  `commissionNo` VARCHAR(50) DEFAULT NULL COMMENT '提成编号',
  `commissionRate` DECIMAL(18,2) DEFAULT NULL COMMENT '提成比例',
  `companyName` VARCHAR(50) DEFAULT NULL COMMENT '公司名称',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `deviceModels` VARCHAR(90) DEFAULT NULL COMMENT '设备型号列表（JSON）',
  `factoryTotal` INT DEFAULT NULL COMMENT '出厂总数',
  `grossProfit` INT DEFAULT NULL COMMENT '毛利（元）',
  `implementationId` VARCHAR(50) DEFAULT NULL COMMENT '实施单ID',
  `implementEst` INT DEFAULT NULL COMMENT '实施预估',
  `isReversal` TINYINT(1) DEFAULT NULL COMMENT '是否冲销',
  `occurTime` DATETIME DEFAULT NULL COMMENT '发生时间',
  `productName` VARCHAR(50) DEFAULT NULL COMMENT '产品名称',
  `projectName` VARCHAR(50) DEFAULT NULL COMMENT '项目名称',
  `quotationId` VARCHAR(50) DEFAULT NULL COMMENT '报价单ID',
  `reversalOfId` VARCHAR(50) DEFAULT NULL COMMENT '冲销来源记录ID',
  `reversalReason` VARCHAR(50) DEFAULT NULL COMMENT '冲销原因',
  `reversalTime` DATETIME DEFAULT NULL COMMENT '冲销时间',
  `settleTime` VARCHAR(50) DEFAULT NULL COMMENT '结算时间',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `vesselName` VARCHAR(50) DEFAULT NULL COMMENT '船舶名称',
  `vesselSale` INT DEFAULT NULL COMMENT '船舶销售额（元）',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='销售提成记录';

-- ------------------------------------------------------------
-- inventoryLedger (0 条数据)  source: server/data/inventoryLedger.json
-- 注意: 当前无数据且无种子数据，仅生成占位 id 列，字段需按业务补充
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `inventoryLedger`;
CREATE TABLE `inventoryLedger` (
  `id` VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='库存台账';

-- ------------------------------------------------------------
-- ioProcessQueue (9 条数据)  source: server/data/ioProcessQueue.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `ioProcessQueue`;
CREATE TABLE `ioProcessQueue` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `applicant` VARCHAR(50) DEFAULT NULL COMMENT '申请人',
  `applyTime` DATETIME DEFAULT NULL COMMENT '申请时间',
  `direction` VARCHAR(50) DEFAULT NULL COMMENT '出入库方向（入库/出库）',
  `extra` JSON DEFAULT NULL COMMENT '扩展信息',
  `implementationName` VARCHAR(50) DEFAULT NULL COMMENT '实施项目名称',
  `items` JSON DEFAULT NULL COMMENT '明细列表（JSON）',
  `orderNo` VARCHAR(50) DEFAULT NULL COMMENT '订单编号',
  `processor` VARCHAR(50) DEFAULT NULL COMMENT '办理人',
  `processTime` DATETIME DEFAULT NULL COMMENT '办理时间',
  `productBarcode` VARCHAR(50) DEFAULT NULL COMMENT '成品条码',
  `productName` VARCHAR(50) DEFAULT NULL COMMENT '产品名称',
  `quantity` INT DEFAULT NULL COMMENT '数量',
  `source` VARCHAR(50) DEFAULT NULL COMMENT '来源',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `type` VARCHAR(50) DEFAULT NULL COMMENT '类型',
  `vesselNames` JSON DEFAULT NULL COMMENT '船舶名称列表（JSON）',
  `warehouseName` VARCHAR(50) DEFAULT NULL COMMENT '仓库名称',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='出入库办理队列';

-- ------------------------------------------------------------
-- ioRecords (23 条数据)  source: server/data/ioRecords.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `ioRecords`;
CREATE TABLE `ioRecords` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `barcodes` JSON DEFAULT NULL COMMENT '条码列表（JSON）',
  `direction` VARCHAR(50) DEFAULT NULL COMMENT '出入库方向（入库/出库）',
  `handler` VARCHAR(50) DEFAULT NULL COMMENT '经办人',
  `materialCode` VARCHAR(50) DEFAULT NULL COMMENT '物料编码',
  `materialName` VARCHAR(50) DEFAULT NULL COMMENT '物料名称',
  `model` VARCHAR(50) DEFAULT NULL COMMENT '规格型号',
  `quantity` INT DEFAULT NULL COMMENT '数量',
  `relatedNo` VARCHAR(50) DEFAULT NULL COMMENT '关联单号',
  `remark` VARCHAR(50) DEFAULT NULL COMMENT '备注',
  `time` DATETIME DEFAULT NULL COMMENT '时间',
  `type` VARCHAR(50) DEFAULT NULL COMMENT '类型',
  `warehouseName` VARCHAR(50) DEFAULT NULL COMMENT '仓库名称',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='出入库流水';

-- ------------------------------------------------------------
-- manuals (25 条数据)  source: server/data/manuals.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `manuals`;
CREATE TABLE `manuals` (
  `flow` JSON DEFAULT NULL COMMENT '流程',
  `keyPoints` JSON DEFAULT NULL COMMENT '关键要点',
  `module` VARCHAR(50) DEFAULT NULL COMMENT '所属模块',
  `path` VARCHAR(50) DEFAULT NULL COMMENT '路径',
  `roles` JSON DEFAULT NULL COMMENT '角色列表（JSON）',
  `steps` JSON DEFAULT NULL COMMENT '步骤说明',
  `title` VARCHAR(50) DEFAULT NULL COMMENT '标题'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='操作手册';

-- ------------------------------------------------------------
-- materialCategories (25 条数据)  source: server/data/materialCategories.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `materialCategories`;
CREATE TABLE `materialCategories` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `parentId` VARCHAR(50) DEFAULT NULL COMMENT '上级ID',
  `sort` INT DEFAULT NULL COMMENT '排序号',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='物料分类';

-- ------------------------------------------------------------
-- materialInfos (36 条数据)  source: server/data/materialInfos.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `materialInfos`;
CREATE TABLE `materialInfos` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `attribute` VARCHAR(50) DEFAULT NULL COMMENT '物料属性（物料/成品/工具）',
  `categoryName` VARCHAR(50) DEFAULT NULL COMMENT '分类名称',
  `code` VARCHAR(50) DEFAULT NULL COMMENT '编码',
  `costPrice` INT DEFAULT NULL COMMENT '成本单价',
  `fileList` JSON DEFAULT NULL COMMENT '附件列表（JSON）',
  `manufacturer` VARCHAR(50) DEFAULT NULL COMMENT '生产厂家',
  `manufacturerShort` VARCHAR(50) DEFAULT NULL COMMENT '厂家简称',
  `model` VARCHAR(50) DEFAULT NULL COMMENT '规格型号',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `suppliers` JSON DEFAULT NULL COMMENT '供应商列表（JSON）',
  `unit` VARCHAR(50) DEFAULT NULL COMMENT '单位',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  `version` VARCHAR(50) DEFAULT NULL COMMENT '版本',
  `warningQty` INT DEFAULT NULL COMMENT '库存预警数量（0=不启用）',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='物料档案';

-- ------------------------------------------------------------
-- materials (6 条数据)  source: server/data/materials.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `materials`;
CREATE TABLE `materials` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `ageWarnDays` INT DEFAULT NULL COMMENT '库龄预警天数',
  `barcode` TINYINT(1) DEFAULT NULL COMMENT '是否条码管理',
  `bomId` VARCHAR(50) DEFAULT NULL COMMENT 'BOM编号',
  `brand` VARCHAR(50) DEFAULT NULL COMMENT '品牌',
  `category` VARCHAR(50) DEFAULT NULL COMMENT '分类',
  `defaultArea` VARCHAR(50) DEFAULT NULL COMMENT '默认存放库区',
  `manufacturer` VARCHAR(50) DEFAULT NULL COMMENT '生产厂家',
  `model` VARCHAR(50) DEFAULT NULL COMMENT '规格型号',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `remark` VARCHAR(50) DEFAULT NULL COMMENT '备注',
  `safetyStock` INT DEFAULT NULL COMMENT '安全库存',
  `spec` VARCHAR(50) DEFAULT NULL COMMENT '规格',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `unit` VARCHAR(50) DEFAULT NULL COMMENT '单位',
  `version` VARCHAR(50) DEFAULT NULL COMMENT '版本',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='物料（旧版物料表）';

-- ------------------------------------------------------------
-- monthlyChecks (0 条数据)  source: server/data/monthlyChecks.json
-- 注意: 当前无数据且无种子数据，仅生成占位 id 列，字段需按业务补充
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `monthlyChecks`;
CREATE TABLE `monthlyChecks` (
  `id` VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='月度盘点';

-- ------------------------------------------------------------
-- partsCatalog (3 条数据)  source: server/data/partsCatalog.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `partsCatalog`;
CREATE TABLE `partsCatalog` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `applicableProduct` JSON DEFAULT NULL COMMENT '适用产品',
  `category` VARCHAR(50) DEFAULT NULL COMMENT '分类',
  `manufacturer` VARCHAR(50) DEFAULT NULL COMMENT '生产厂家',
  `model` VARCHAR(50) DEFAULT NULL COMMENT '规格型号',
  `partName` VARCHAR(50) DEFAULT NULL COMMENT '配件名称',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='配件目录';

-- ------------------------------------------------------------
-- paymentTemplates (1 条数据)  source: server/data/paymentTemplates.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `paymentTemplates`;
CREATE TABLE `paymentTemplates` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `footerNote` VARCHAR(50) DEFAULT NULL COMMENT '底部备注',
  `printTitle` VARCHAR(50) DEFAULT NULL COMMENT '打印标题',
  `showSeal` TINYINT(1) DEFAULT NULL COMMENT '是否显示印章',
  `showTaxNo` TINYINT(1) DEFAULT NULL COMMENT '是否显示税号',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='付款单模板';

-- ------------------------------------------------------------
-- productCategories (12 条数据)  source: server/data/productCategories.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `productCategories`;
CREATE TABLE `productCategories` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `parentId` VARCHAR(50) DEFAULT NULL COMMENT '上级ID',
  `sort` INT DEFAULT NULL COMMENT '排序号',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='产品分类';

-- ------------------------------------------------------------
-- productCompositions (2 条数据)  source: server/data/productCompositions.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `productCompositions`;
CREATE TABLE `productCompositions` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `category` VARCHAR(50) DEFAULT NULL COMMENT '分类',
  `items` JSON DEFAULT NULL COMMENT '明细列表（JSON）',
  `productName` VARCHAR(50) DEFAULT NULL COMMENT '产品名称',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='产品组成';

-- ------------------------------------------------------------
-- productModels (3 条数据)  source: server/data/productModels.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `productModels`;
CREATE TABLE `productModels` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='产品型号';

-- ------------------------------------------------------------
-- purchaseDemands (6 条数据)  source: server/data/purchaseDemands.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `purchaseDemands`;
CREATE TABLE `purchaseDemands` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `approveRecords` JSON DEFAULT NULL COMMENT '审批记录列表（JSON）',
  `approveRemark` VARCHAR(50) DEFAULT NULL COMMENT '审批意见',
  `approveTime` DATETIME DEFAULT NULL COMMENT '审批时间',
  `arrivalDate` DATE DEFAULT NULL COMMENT '需求到货日期',
  `childOrders` JSON DEFAULT NULL COMMENT '子订单列表（JSON）',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `demandNo` VARCHAR(50) DEFAULT NULL COMMENT '询价单编号',
  `materials` JSON DEFAULT NULL COMMENT '物料明细列表（JSON）',
  `remark` VARCHAR(50) DEFAULT NULL COMMENT '备注',
  `requester` VARCHAR(50) DEFAULT NULL COMMENT '需求人',
  `requestId` VARCHAR(50) DEFAULT NULL COMMENT '关联采购申请ID',
  `requestTitle` VARCHAR(50) DEFAULT NULL COMMENT '申请标题',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `updateTime` VARCHAR(50) DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='采购询价单';

-- ------------------------------------------------------------
-- purchaseInbounds (5 条数据)  source: server/data/purchaseInbounds.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `purchaseInbounds`;
CREATE TABLE `purchaseInbounds` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `creator` VARCHAR(50) DEFAULT NULL COMMENT '创建人',
  `demandNo` VARCHAR(50) DEFAULT NULL COMMENT '询价单编号',
  `handler` VARCHAR(50) DEFAULT NULL COMMENT '经办人',
  `inboundDate` DATE DEFAULT NULL COMMENT '入库日期',
  `inboundNo` VARCHAR(50) DEFAULT NULL COMMENT '入库单号',
  `items` JSON DEFAULT NULL COMMENT '明细列表（JSON）',
  `orderNo` VARCHAR(50) DEFAULT NULL COMMENT '订单编号',
  `requestId` VARCHAR(50) DEFAULT NULL COMMENT '关联采购申请ID',
  `scanDetails` JSON DEFAULT NULL COMMENT '扫码明细（JSON）',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `supplierId` VARCHAR(50) DEFAULT NULL COMMENT '供应商ID',
  `supplierName` VARCHAR(50) DEFAULT NULL COMMENT '供应商名称',
  `totalInboundQty` INT DEFAULT NULL COMMENT '入库总数量',
  `totalQty` INT DEFAULT NULL COMMENT '总数量',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  `warehouse` VARCHAR(50) DEFAULT NULL COMMENT '仓库名称',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='采购入库单';

-- ------------------------------------------------------------
-- purchaseOrders (8 条数据)  source: server/data/purchaseOrders.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `purchaseOrders`;
CREATE TABLE `purchaseOrders` (
  `approveInfo` JSON DEFAULT NULL COMMENT '审批信息（JSON）',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `demandNo` VARCHAR(50) DEFAULT NULL COMMENT '询价单编号',
  `items` JSON DEFAULT NULL COMMENT '明细列表（JSON）',
  `orderNo` VARCHAR(50) DEFAULT NULL COMMENT '订单编号',
  `paymentInfo` JSON DEFAULT NULL COMMENT '付款信息（JSON）',
  `paymentMethod` VARCHAR(50) DEFAULT NULL COMMENT '付款方式',
  `purchaser` VARCHAR(50) DEFAULT NULL COMMENT '采购员',
  `purchaseVouchers` JSON DEFAULT NULL COMMENT '采购凭证列表（JSON）',
  `requestId` VARCHAR(50) DEFAULT NULL COMMENT '关联采购申请ID',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `supplierId` VARCHAR(50) DEFAULT NULL COMMENT '供应商ID',
  `supplierName` VARCHAR(50) DEFAULT NULL COMMENT '供应商名称',
  `totalAmount` INT DEFAULT NULL COMMENT '总金额',
  `updateTime` VARCHAR(50) DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`orderNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='采购订单';

-- ------------------------------------------------------------
-- purchaseRequests (7 条数据)  source: server/data/purchaseRequests.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `purchaseRequests`;
CREATE TABLE `purchaseRequests` (
  `arrivalDate` DATE DEFAULT NULL COMMENT '需求到货日期',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `creator` VARCHAR(50) DEFAULT NULL COMMENT '创建人',
  `materials` JSON DEFAULT NULL COMMENT '物料明细列表（JSON）',
  `purpose` VARCHAR(50) DEFAULT NULL COMMENT '采购用途',
  `remark` VARCHAR(50) DEFAULT NULL COMMENT '备注',
  `requester` VARCHAR(50) DEFAULT NULL COMMENT '需求人',
  `requestNo` VARCHAR(50) DEFAULT NULL COMMENT '采购申请编号',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `submitTime` DATETIME DEFAULT NULL COMMENT '提交时间',
  `title` VARCHAR(50) DEFAULT NULL COMMENT '标题',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`requestNo`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='采购申请单';

-- ------------------------------------------------------------
-- purchaseReturns (4 条数据)  source: server/data/purchaseReturns.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `purchaseReturns`;
CREATE TABLE `purchaseReturns` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `creator` VARCHAR(50) DEFAULT NULL COMMENT '创建人',
  `items` JSON DEFAULT NULL COMMENT '明细列表（JSON）',
  `orderName` VARCHAR(50) DEFAULT NULL COMMENT '订单名称',
  `orderNo` VARCHAR(50) DEFAULT NULL COMMENT '订单编号',
  `reason` VARCHAR(50) DEFAULT NULL COMMENT '原因',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `supplierName` VARCHAR(50) DEFAULT NULL COMMENT '供应商名称',
  `warehouseName` VARCHAR(50) DEFAULT NULL COMMENT '仓库名称',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='采购退货单';

-- ------------------------------------------------------------
-- quotationTemplates (8 条数据)  source: server/data/quotationTemplates.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `quotationTemplates`;
CREATE TABLE `quotationTemplates` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `category` VARCHAR(50) DEFAULT NULL COMMENT '分类',
  `deviceModel` VARCHAR(50) DEFAULT NULL COMMENT '设备型号',
  `items` JSON DEFAULT NULL COMMENT '明细列表（JSON）',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `templateCategory` VARCHAR(50) DEFAULT NULL COMMENT '模板分类',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  `version` VARCHAR(50) DEFAULT NULL COMMENT '版本',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='报价模板';

-- ------------------------------------------------------------
-- salesDeliveries (6 条数据)  source: server/data/salesDeliveries.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `salesDeliveries`;
CREATE TABLE `salesDeliveries` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `acceptMethod` VARCHAR(50) DEFAULT NULL COMMENT '验收方式',
  `applicant` VARCHAR(50) DEFAULT NULL COMMENT '申请人',
  `companyName` VARCHAR(50) DEFAULT NULL COMMENT '公司名称',
  `completeTime` DATETIME DEFAULT NULL COMMENT '完成时间',
  `contact` VARCHAR(50) DEFAULT NULL COMMENT '联系人',
  `contactPhone` VARCHAR(50) DEFAULT NULL COMMENT '联系电话',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `directorOpinion` VARCHAR(50) DEFAULT NULL COMMENT '总监意见',
  `gmOpinion` VARCHAR(50) DEFAULT NULL COMMENT '总经理意见',
  `implementationId` VARCHAR(50) DEFAULT NULL COMMENT '实施单ID',
  `implementationNo` VARCHAR(50) DEFAULT NULL COMMENT '实施单编号',
  `installMethod` VARCHAR(50) DEFAULT NULL COMMENT '安装方式',
  `mailAddress` VARCHAR(50) DEFAULT NULL COMMENT '邮寄地址',
  `mailLogistics` JSON DEFAULT NULL COMMENT '邮寄物流',
  `product` VARCHAR(50) DEFAULT NULL COMMENT '产品',
  `projectName` VARCHAR(50) DEFAULT NULL COMMENT '项目名称',
  `remark` VARCHAR(50) DEFAULT NULL COMMENT '备注',
  `requisitionItems` JSON DEFAULT NULL COMMENT '申领明细列表（JSON）',
  `salesCompany` VARCHAR(50) DEFAULT NULL COMMENT '销售公司',
  `shipTime` DATETIME DEFAULT NULL COMMENT '发货时间',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `summary` VARCHAR(80) DEFAULT NULL COMMENT '摘要',
  `vesselName` VARCHAR(50) DEFAULT NULL COMMENT '船舶名称',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='销售发货单';

-- ------------------------------------------------------------
-- salesImplementations (2 条数据)  source: server/data/salesImplementations.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `salesImplementations`;
CREATE TABLE `salesImplementations` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `acceptMethod` VARCHAR(50) DEFAULT NULL COMMENT '验收方式',
  `applicant` VARCHAR(50) DEFAULT NULL COMMENT '申请人',
  `approveTime` DATETIME DEFAULT NULL COMMENT '审批时间',
  `companyName` VARCHAR(50) DEFAULT NULL COMMENT '公司名称',
  `constructionCompleteTime` VARCHAR(50) DEFAULT NULL COMMENT '施工完成时间',
  `constructionManager` VARCHAR(50) DEFAULT NULL COMMENT '施工负责人',
  `constructionPlanner` VARCHAR(50) DEFAULT NULL COMMENT '施工计划人',
  `createTime` DATETIME DEFAULT NULL COMMENT '创建时间',
  `deliveryAcceptTime` VARCHAR(50) DEFAULT NULL COMMENT '交付验收时间',
  `deliveryManager` VARCHAR(50) DEFAULT NULL COMMENT '交付负责人',
  `deviceManager` VARCHAR(50) DEFAULT NULL COMMENT '设备负责人',
  `estimatedShipTime` VARCHAR(50) DEFAULT NULL COMMENT '预计发货时间',
  `installMethod` VARCHAR(50) DEFAULT NULL COMMENT '安装方式',
  `product` VARCHAR(50) DEFAULT NULL COMMENT '产品',
  `projectName` VARCHAR(50) DEFAULT NULL COMMENT '项目名称',
  `quotationId` VARCHAR(50) DEFAULT NULL COMMENT '报价单ID',
  `quotationNo` VARCHAR(50) DEFAULT NULL COMMENT '报价单编号',
  `salesAmount` INT DEFAULT NULL COMMENT '销售金额（元）',
  `salesCompany` VARCHAR(50) DEFAULT NULL COMMENT '销售公司',
  `stage` VARCHAR(50) DEFAULT NULL COMMENT '阶段',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `systemConfigManager` VARCHAR(50) DEFAULT NULL COMMENT '系统配置负责人',
  `vessels` JSON DEFAULT NULL COMMENT '船舶列表（JSON）',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='销售实施单';

-- ------------------------------------------------------------
-- salesOutbounds (8 条数据)  source: server/data/salesOutbounds.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `salesOutbounds`;
CREATE TABLE `salesOutbounds` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `actualPrice` INT DEFAULT NULL COMMENT '实际单价',
  `customer` VARCHAR(50) DEFAULT NULL COMMENT '客户',
  `equipmentCost` INT DEFAULT NULL COMMENT '设备成本（元）',
  `implementNo` VARCHAR(50) DEFAULT NULL COMMENT '实施编号',
  `installCost` INT DEFAULT NULL COMMENT '安装成本（元）',
  `materialCost` INT DEFAULT NULL COMMENT '物料成本（元）',
  `outboundNo` VARCHAR(50) DEFAULT NULL COMMENT '出库单号',
  `outboundTime` DATETIME DEFAULT NULL COMMENT '出库时间',
  `productCategory` VARCHAR(50) DEFAULT NULL COMMENT '产品分类',
  `productCode` VARCHAR(50) DEFAULT NULL COMMENT '产品编码',
  `productVersion` VARCHAR(50) DEFAULT NULL COMMENT '产品版本',
  `quantity` INT DEFAULT NULL COMMENT '数量',
  `salesperson` VARCHAR(50) DEFAULT NULL COMMENT '业务员',
  `travelCost` INT DEFAULT NULL COMMENT '差旅成本（元）',
  `vesselName` VARCHAR(50) DEFAULT NULL COMMENT '船舶名称',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='销售出库单';

-- ------------------------------------------------------------
-- salesQuotations (8 条数据)  source: server/data/salesQuotations.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `salesQuotations`;
CREATE TABLE `salesQuotations` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `actualPrice` INT DEFAULT NULL COMMENT '实际单价',
  `businessFee` INT DEFAULT NULL COMMENT '业务费用（元）',
  `constructionMethod` VARCHAR(50) DEFAULT NULL COMMENT '施工方式',
  `contractLegal` TINYINT(1) DEFAULT NULL COMMENT '合同法务',
  `contractProvider` VARCHAR(50) DEFAULT NULL COMMENT '合同提供方',
  `contracts` JSON DEFAULT NULL COMMENT '合同列表（JSON）',
  `customerCompany` VARCHAR(50) DEFAULT NULL COMMENT '客户公司',
  `customerContact` VARCHAR(50) DEFAULT NULL COMMENT '客户联系人',
  `customerName` VARCHAR(50) DEFAULT NULL COMMENT '客户名称',
  `customerPhone` VARCHAR(50) DEFAULT NULL COMMENT '客户电话',
  `discount` INT DEFAULT NULL COMMENT '折扣',
  `installFeeScope` VARCHAR(50) DEFAULT NULL COMMENT '安装费列支（公司包/本项目包）',
  `installMethod` VARCHAR(50) DEFAULT NULL COMMENT '安装方式',
  `projectName` VARCHAR(50) DEFAULT NULL COMMENT '项目名称',
  `quotationNo` VARCHAR(50) DEFAULT NULL COMMENT '报价单编号',
  `salesCompany` VARCHAR(50) DEFAULT NULL COMMENT '销售公司',
  `stageAcceptance` TINYINT(1) DEFAULT NULL COMMENT '验收阶段',
  `stageConstruction` TINYINT(1) DEFAULT NULL COMMENT '施工阶段',
  `stageDrawing` TINYINT(1) DEFAULT NULL COMMENT '图纸阶段',
  `stageProduct` TINYINT(1) DEFAULT NULL COMMENT '产品阶段',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `totalEquipment` INT DEFAULT NULL COMMENT '设备总数量',
  `totalInstall` INT DEFAULT NULL COMMENT '安装总数量',
  `totalMaterial` INT DEFAULT NULL COMMENT '物料总数量',
  `totalPrice` INT DEFAULT NULL COMMENT '总价',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATETIME DEFAULT NULL COMMENT '更新时间',
  `vessels` JSON DEFAULT NULL COMMENT '船舶列表（JSON）',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='销售报价单';

-- ------------------------------------------------------------
-- suppliers (11 条数据)  source: server/data/suppliers.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `suppliers`;
CREATE TABLE `suppliers` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `address` VARCHAR(50) DEFAULT NULL COMMENT '地址',
  `contact` VARCHAR(50) DEFAULT NULL COMMENT '联系人',
  `deliveryDays` INT DEFAULT NULL COMMENT '到货周期（天）',
  `license` TEXT DEFAULT NULL COMMENT '营业执照',
  `licenseValidUntil` DATE DEFAULT NULL COMMENT '营业执照有效期',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `phone` VARCHAR(50) DEFAULT NULL COMMENT '电话',
  `purchaseUrl` VARCHAR(50) DEFAULT NULL COMMENT '采购网址',
  `remark` VARCHAR(50) DEFAULT NULL COMMENT '备注',
  `shortName` VARCHAR(50) DEFAULT NULL COMMENT '供应商简称',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='供应商';

-- ------------------------------------------------------------
-- supplyArchives (4 条数据)  source: server/data/supplyArchives.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `supplyArchives`;
CREATE TABLE `supplyArchives` (
  `badPay` VARCHAR(50) DEFAULT NULL COMMENT '不良品赔付方式',
  `endDate` DATE DEFAULT NULL COMMENT '失效日期',
  `isDefault` TINYINT(1) DEFAULT NULL COMMENT '是否默认供应商',
  `materialId` VARCHAR(50) DEFAULT NULL COMMENT '物料ID',
  `minOrder` INT DEFAULT NULL COMMENT '起订量',
  `packageSpec` VARCHAR(50) DEFAULT NULL COMMENT '包装规格',
  `price` INT DEFAULT NULL COMMENT '单价',
  `startDate` DATE DEFAULT NULL COMMENT '生效日期',
  `supplierId` VARCHAR(50) DEFAULT NULL COMMENT '供应商ID',
  `supplierName` VARCHAR(50) DEFAULT NULL COMMENT '供应商名称',
  `supplyDays` INT DEFAULT NULL COMMENT '供货周期（天）',
  `updater` VARCHAR(50) DEFAULT NULL COMMENT '更新人',
  `updateTime` DATE DEFAULT NULL COMMENT '更新时间',
  `warrantyDays` INT DEFAULT NULL COMMENT '质保天数（天）'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='供应商档案（物料-供应商供货关系）';

-- ------------------------------------------------------------
-- toolAssets (0 条数据)  source: server/data/toolAssets.json
-- 注意: 当前无数据且无种子数据，仅生成占位 id 列，字段需按业务补充
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `toolAssets`;
CREATE TABLE `toolAssets` (
  `id` VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='工具资产';

-- ------------------------------------------------------------
-- users (8 条数据)  source: server/data/users.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `account` VARCHAR(50) DEFAULT NULL COMMENT '账号',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='用户';

-- ------------------------------------------------------------
-- warehouseAreas (3 条数据)  source: server/data/warehouseAreas.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `warehouseAreas`;
CREATE TABLE `warehouseAreas` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `code` VARCHAR(50) DEFAULT NULL COMMENT '编码',
  `createTime` DATE DEFAULT NULL COMMENT '创建时间',
  `manager` VARCHAR(50) DEFAULT NULL COMMENT '负责人',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `updateTime` DATE DEFAULT NULL COMMENT '更新时间',
  `warehouseId` VARCHAR(50) DEFAULT NULL COMMENT '仓库ID',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='库区';

-- ------------------------------------------------------------
-- warehouseShelves (3 条数据)  source: server/data/warehouseShelves.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `warehouseShelves`;
CREATE TABLE `warehouseShelves` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `areaId` VARCHAR(50) DEFAULT NULL COMMENT '库区ID',
  `code` VARCHAR(50) DEFAULT NULL COMMENT '编码',
  `createTime` DATE DEFAULT NULL COMMENT '创建时间',
  `manager` VARCHAR(50) DEFAULT NULL COMMENT '负责人',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `updateTime` DATE DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='货架';

-- ------------------------------------------------------------
-- warehouses (3 条数据)  source: server/data/warehouses.json
-- ------------------------------------------------------------
DROP TABLE IF EXISTS `warehouses`;
CREATE TABLE `warehouses` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `code` VARCHAR(50) DEFAULT NULL COMMENT '编码',
  `createTime` DATE DEFAULT NULL COMMENT '创建时间',
  `manager` VARCHAR(50) DEFAULT NULL COMMENT '负责人',
  `name` VARCHAR(50) DEFAULT NULL COMMENT '名称',
  `status` VARCHAR(50) DEFAULT NULL COMMENT '状态',
  `type` VARCHAR(50) DEFAULT NULL COMMENT '类型',
  `updateTime` DATE DEFAULT NULL COMMENT '更新时间',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='仓库';
