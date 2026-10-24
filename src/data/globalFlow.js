/**
 * 全局业务流程图配置
 * 5 条主流程泳道（采购 / 装配 / 销售 / 库存枢纽 / 售后流程）
 * 每个环节：title 环节名、path 对应功能路由、role 负责角色、desc 说明
 */

export const FLOW_LANES = [
  {
    key: 'purchase',
    name: '采购流程',
    color: '#1890ff',
    desc: '从需求到入库的完整采购链路',
    nodes: [
      { title: '采购申请', path: '/purchase-request', role: 'purchaser', desc: '需求人员发起，可关联多种物料' },
      { title: '询价比价', path: '/purchase-demand', role: 'purchaser', desc: '向多家供应商询价，对比后选定方案' },
      { title: '两级审批', path: '/approval-pool', role: 'approver', desc: '审批池中总经理 → 总经办 逐级审批' },
      { title: '拆单生成订单', path: '/purchase-demand', role: 'purchaser', desc: '审批通过后按供应商自动拆单' },
      { title: '采购入库', path: '/purchase-inbound-detail', role: 'keeper', desc: '仓管扫码核对，办理入库' },
      { title: '采购退货', path: '/purchase-return', role: 'purchaser', desc: '退货生成出库记录并扣减库存' },
    ],
  },
  {
    key: 'assembly',
    name: '装配流程',
    color: '#52c41a',
    desc: '领料、装配到成品入库',
    nodes: [
      { title: '领用申请', path: '/requisition-apply', role: 'assembler', desc: '装配员发起物料领用' },
      { title: '仓管发料', path: '/io-process', role: 'keeper', desc: '按领用清单扫码发料' },
      { title: '成品装配', path: '/assembly-outbound', role: 'assembler', desc: '成品条码+零部件条码双扫码组装' },
      { title: '成品入库', path: '/io-process', role: 'keeper', desc: '提交入库申请，仓管办理后正式入库' },
      { title: '成品库存', path: '/material-info', role: 'keeper', desc: '库存列表实时展示成品库存' },
    ],
  },
  {
    key: 'sales',
    name: '销售流程',
    color: '#fa8c16',
    desc: '报价、审批到发货出库',
    nodes: [
      { title: '报价模板', path: '/quotation-template', role: 'sales', desc: '维护设备进货价/出厂价' },
      { title: '销售报价', path: '/sales-quotation', role: 'sales', desc: '基于模板勾选设备，销售价不低于出厂价' },
      { title: '报价审批', path: '/approval-pool', role: 'approver', desc: '审批池统一审批' },
      { title: '实施申请单', path: '/sales-implementation', role: 'sales', desc: '创建实施单，含船舶信息' },
      { title: '设备邮寄', path: '/equipment-mailing', role: 'sales', desc: '按船舶生成发货记录' },
      { title: '发货出库', path: '/io-process', role: 'keeper', desc: '仓管扫码办理发货出库' },
    ],
  },
  {
    key: 'inventory',
    name: '库存枢纽',
    color: '#13c2c2',
    desc: '所有出入库单据的统一处理中心',
    nodes: [
      { title: '出入库办理', path: '/io-process', role: 'keeper', desc: '汇聚各模块待办，扫码核对后办理' },
      { title: '仓库流水', path: '/inbound-outbound', role: 'keeper', desc: '记录全部出入库流水，可追溯' },
      { title: '库存查询', path: '/material-info', role: 'keeper', desc: '库存列表实时查询各物料库存' },
      { title: '溯源查询', path: '/traceability', role: 'keeper', desc: '成品条码关联零部件，扫码溯源' },
    ],
  },
  {
    key: 'aftersales',
    name: '售后流程（故障报修）',
    color: '#eb2f96',
    desc: '客服受理、审批到维修施工的完整链路',
    nodes: [
      { title: '新建工单', path: '/fault-repair', role: 'customer-service', desc: '客服登记故障、拟定维修方案（选物料及数量、安装方式）；远程恢复可直接结案' },
      { title: '客服主管审批', path: '/fault-repair', role: 'service-supervisor', desc: '同意后按安装方式分流（航易安装→施工成本评估）；驳回退回客服' },
      { title: '施工成本评估', path: '/fault-repair', role: 'engineer', desc: '工程部确定施工队、评估维修费用（仅航易安装）' },
      { title: '销售报价', path: '/fault-repair', role: 'sales', desc: '维保期外与客户商定维修报价，客户同意后提交审批' },
      { title: '维修工单审批', path: '/approval-pool', role: 'approver', desc: '审批池中总经理 → 总经办 两级会签' },
      { title: '维修领用出库', path: '/io-process', role: 'keeper', desc: '审批通过后自动生成出库申请，仓管扫码办理' },
      { title: '工程部派单', path: '/fault-repair', role: 'engineer', desc: '将维修单派给施工队，进入施工中' },
      { title: '维修施工', path: '/fault-repair', role: 'repair-team', desc: '回填维修结果，未用耗材可在物料表格直接退回' },
      { title: '结案归档', path: '/fault-repair', role: 'customer-service', desc: '施工提交结果后工单结案，仅可查看' },
    ],
  },
];

// 全局流程各环节可点击跳转到的功能手册路径
export const FLOW_PATHS = FLOW_LANES.flatMap((lane) => lane.nodes.map((n) => n.path));
