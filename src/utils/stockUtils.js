// 库存计算共享工具
// 统一口径：出入库流水一律优先按物料编码（materialCode）匹配；
// 历史流水缺编码时，仅当该物料名称全局唯一才允许按名称（materialName）兜底匹配，避免同名不同码物料重复扣减。
// 成品：装配入库（成品入库）记录按条码去重计数 − ioRecords 出库数量
import { getData } from '../data/mockData';

export function calcMaterialStock(mat, allMats = null) {
  if (!mat) return 0;
  // 名称兜底判定：同名物料中编码完全一致（视为同一物料）才允许按名称匹配无编码流水
  const mats = allMats && allMats.length ? allMats : [mat];
  const sameName = mats.filter(m => m.name === mat.name);
  const nameMatchable = sameName.length > 0 && sameName.every(m => m.code === mat.code);

  const records = getData('ioRecords') || [];
  const isMatch = (r) =>
    r.materialCode === mat.code || (nameMatchable && !r.materialCode && r.materialName === mat.name);

  const sumBy = (direction) => records
    .filter(r => r.direction === direction && isMatch(r))
    .reduce((s, r) => s + (r.quantity || 0), 0);

  const outbound = sumBy('出库');

  if (mat.attribute === '成品') {
    // 成品入库：装配记录按条码去重；出库：ioRecords 流水（设备邮寄/销售出库等）
    const asmList = (getData('assemblyOutbounds') || []).filter(
      r => r.direction === '入库' && r.type === '成品入库' &&
        (r.status === '已组装' || r.status === '已处理') &&
        r.productName === mat.name
    );
    const keys = {};
    asmList.forEach(r => { keys[r.productBarcode || r.orderNo] = true; });
    return Object.keys(keys).length - outbound;
  }

  const inbound = sumBy('入库');
  return inbound - outbound;
}

// 批量计算：materialCode → 当前库存
export function calcStockMap(materials) {
  const map = {};
  (materials || []).forEach(m => { map[m.code] = calcMaterialStock(m, materials); });
  return map;
}
