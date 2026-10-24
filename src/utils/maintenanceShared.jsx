import { getData, genId } from '../data/mockData';
import dayjs from 'dayjs';

// 状态流转顺序与颜色（线下维修流程：客服评估上船维修+选物料/安装方式→客服主管审批→客户自装按维保期直分流/航易安装经工程部（工程队+费用预估）→审批池两级会签→工程部派单→施工中→直接归档结案）
export const STATUS_COLORS = {
  '客服处理中': 'blue',
  '客服主管审批中': 'purple',
  '施工成本评估': 'gold',
  '待维修报价': 'orange',
  '审批中': 'geekblue',
  '工程部派单': 'magenta',
  '施工中': 'volcano',
  '已结案': 'green',
};
export const ALL_STATUSES = Object.keys(STATUS_COLORS);
export const FAULT_LEVELS = ['紧急', '一般', '常规'];
export const REPAIR_RESULTS = ['已修复正常运行', '需持续观察', '需二次维修', '设备报废更换'];
// 安装方式（客服根据维修难易程度选择）：客户自装主管审批后直接分流，航易安装需经工程部
export const INSTALL_METHODS = ['客户自装', '航易安装'];

// 新建空白工单
export const createEmptyOrder = () => ({
  id: genId('MT'),
  orderNo: 'WX' + dayjs().format('YYYYMMDDHHmmss'),
  vesselName: '', customerName: '', salesPerson: '', reportDate: dayjs().format('YYYY-MM-DD'),
  reportDept: '客服部', reporter: '', productName: '', faultEquipment: '', repairLocation: '',
  repairContact: '', repairPhone: '',
  faultLevel: '一般', faultPhenomenon: '', preCheckRecord: '',
  serviceResult: '', serviceRemark: '', serviceOperator: '', serviceTime: '',
  supervisorResult: '', supervisorOpinion: '',
  installMethod: '', materialRefs: [],
  engResult: '', engRemark: '', engOperator: '', engTime: '',
  installTime: '', warrantyMonths: 0,
  quoteAmount: 0, quoteRequired: false,
  deptOpinion: '', deptSigner: '', deptSignDate: '',
  gmOpinion: '', gmSigner: '', gmSignDate: '',
  repairPerson: '', repairTime: '', repairResult: '', usedMaterials: '', materialReturns: [],
  closeTime: '',
  status: '客服处理中',
  updater: '当前用户', updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss'),
});

// 船舶选项（数据源：销售报价中的船舶），选中后带出客户单位/产品名称/维修联系人/电话
export const getVesselOptions = () => {
  const allVessels = (getData('salesQuotations') || []).flatMap(q =>
    (q.vessels || []).filter(v => v.vesselName).map(v => ({
      name: v.vesselName,
      customer: q.customerName || '',
      product: v.productName || '',
      contact: q.customerContact || '',
      phone: q.customerPhone || '',
    }))
  );
  return allVessels.filter((v, i, arr) => arr.findIndex(x => x.name === v.name) === i);
};

// 维保期推算：安装时间+质保月数 → 到期日；在维保期内返回 true（字段缺失时 inWarranty 为 null）
export const warrantyInfo = (order) => {
  if (!order?.installTime || !order?.warrantyMonths) return { expire: '', inWarranty: null };
  const expire = dayjs(order.installTime).add(order.warrantyMonths, 'month').format('YYYY-MM-DD');
  return { expire, inWarranty: dayjs().isBefore(dayjs(expire).add(1, 'day')) };
};

// 工单阶段（决定显示哪些区块，随状态推进逐步解锁）
// 0 客服处理中：基本信息+故障情况
// 1 客服主管审批中：+客服主管审批签字区（在故障登记页内展示）
// 2 施工成本评估：+施工成本评估（含维保信息）
// 3 待维修报价/审批中：+报价记录（仅维保期外）
// 4 工程部派单/施工中：+工程部派单（选施工队）+维修执行结果（历史状态「维修中/待维修执行/待归档」兼容归入本阶段）
// 5 已结案：全部显示（历史状态「维修评估中/部门审批中/总经理审批中/待报价确认」兼容归入对应阶段）
export const stageOf = (status) => {
  if (status === '客服处理中') return 0;
  if (status === '客服主管审批中') return 1;
  if (status === '施工成本评估' || status === '工程部方案中' || status === '工程部处理中' || status === '维修评估中') return 2;
  if (status === '待维修报价' || status === '审批中' || status === '待报价确认' || status === '部门审批中' || status === '总经理审批中') return 3;
  if (status === '工程部派单' || status === '施工中' || status === '维修中' || status === '待维修执行' || status === '待归档') return 4;
  return 5;
};
