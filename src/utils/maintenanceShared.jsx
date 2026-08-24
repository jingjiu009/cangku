import { getData, genId } from '../data/mockData';
import dayjs from 'dayjs';

// 状态流转顺序与颜色（线下维修流程：客服主管审批→工程部出方案→维保期内直报审批池/维保期外先销售报价→审批池两级会签→维修施工→直接归档结案）
export const STATUS_COLORS = {
  '客服处理中': 'blue',
  '客服主管审批中': 'purple',
  '工程部处理中': 'gold',
  '待维修报价': 'orange',
  '审批中': 'geekblue',
  '待维修执行': 'volcano',
  '已结案': 'green',
};
export const ALL_STATUSES = Object.keys(STATUS_COLORS);
export const FAULT_LEVELS = ['紧急', '一般', '常规'];
export const REPAIR_RESULTS = ['已修复正常运行', '需持续观察', '需二次维修', '设备报废更换'];

// 新建空白工单
export const createEmptyOrder = () => ({
  id: genId('MT'),
  orderNo: 'WX' + dayjs().format('YYYYMMDDHHmmss'),
  vesselName: '', customerName: '', reportDate: dayjs().format('YYYY-MM-DD'),
  reportDept: '客服部', reporter: '', productName: '', faultEquipment: '', repairLocation: '',
  repairContact: '', repairPhone: '',
  faultLevel: '一般', faultPhenomenon: '', preCheckRecord: '',
  serviceResult: '', serviceRemark: '', serviceOperator: '', serviceTime: '',
  supervisorOpinion: '', supervisorSigner: '', supervisorSignDate: '',
  engResult: '', engRemark: '', engOperator: '', engTime: '',
  installTime: '', warrantyMonths: 0,
  quoteAmount: 0, customerConfirm: '', confirmTime: '', quoteRequired: false,
  deptOpinion: '', deptSigner: '', deptSignDate: '',
  gmOpinion: '', gmSigner: '', gmSignDate: '',
  repairPerson: '', repairTime: '', repairResult: '', usedMaterials: '',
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

// 工单阶段（决定显示哪些区块，随状态推进逐步解锁）
// 0 客服处理中：基本信息+故障情况
// 1 客服主管审批中：+客服主管审批签字区（在故障登记页内展示）
// 2 工程部处理中：+工程部处理（含维保信息）
// 3 待维修报价/审批中：+报价记录（仅维保期外）
// 4 待维修执行：+维修执行结果（历史状态「待归档」兼容归入本阶段）
// 5 已结案：全部显示（历史状态「维修评估中/部门审批中/总经理审批中/待报价确认」兼容归入对应阶段）
export const stageOf = (status) => {
  if (status === '客服处理中') return 0;
  if (status === '客服主管审批中') return 1;
  if (status === '工程部处理中' || status === '维修评估中') return 2;
  if (status === '待维修报价' || status === '审批中' || status === '待报价确认' || status === '部门审批中' || status === '总经理审批中') return 3;
  if (status === '待维修执行' || status === '待归档') return 4;
  return 5;
};
