-- ============================================================
-- 仓库进销存管理系统 - 阶段一建表语句（采购申请 / 采购管理 / 库存）
-- 生成时间: 2026/8/12 15:35:48
-- 包含表: 11 张（purchaseRequests、purchaseDemands、purchaseOrders、purchaseInbounds、purchaseReturns、paymentTemplates、approvalPool、materialInfos、materialCategories、ioRecords、ioProcessQueue）
-- 类型规则: 字符串→VARCHAR/TEXT, 整数→INT, 小数→DECIMAL(18,2), 日期→DATE/DATETIME, 嵌套结构→JSON
-- ============================================================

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

DROP TABLE IF EXISTS `paymentTemplates`;
CREATE TABLE `paymentTemplates` (
  `id` VARCHAR(50) NOT NULL COMMENT '主键ID',
  `footerNote` VARCHAR(50) DEFAULT NULL COMMENT '底部备注',
  `printTitle` VARCHAR(50) DEFAULT NULL COMMENT '打印标题',
  `showSeal` TINYINT(1) DEFAULT NULL COMMENT '是否显示印章',
  `showTaxNo` TINYINT(1) DEFAULT NULL COMMENT '是否显示税号',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci COMMENT='付款单模板';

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
