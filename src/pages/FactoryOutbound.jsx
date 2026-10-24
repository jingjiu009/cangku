import { useState } from 'react';
import { Button, Card, Input, Select, Table, Tag, Space, Modal, InputNumber, message } from 'antd';
import { PlusOutlined, SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import MaterialCartModal from '../components/MaterialCartModal';
import AssemblyTestRegister from '../components/AssemblyTestRegister';
import CertificateModal from '../components/CertificateModal';

const FLOW_STATUSES = ['待处理', '已处理', '草稿'];

// 领用类型标签颜色
const TYPE_COLOR = { '装配领用出库': 'blue', '出厂领用出库': 'cyan', '销售发货出库': 'orange', '维修领用出库': 'purple' };

/**
 * 出厂测试页（出厂领用 + 出厂测试）
 * 出厂领用：仅展示 type=出厂领用出库 的领料单（从「部门库存」页迁移），
 * 主机出厂前补领物料，仓管办理出库后直接出厂，不入部门库存。
 * 出厂测试：原「部门库存」页的测试登记按钮（AssemblyTestRegister 组件）。
 */
export default function FactoryOutbound() {
  const [allList, setAllList] = useState(getData('assemblyOutbounds') || []);
  const materialInfos = getData('materialInfos') || [];
  const saveAll = (d) => { setAllList(d); setData('assemblyOutbounds', d); };
  const genOrderNo = () => dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');

  // 列表：仅显示出厂领用出库
  const [noFilter, setNoFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const list = allList.filter(r => r.type === '出厂领用出库');
  const filteredList = list.filter(r => {
    const matchNo = !noFilter || (r.orderNo || '').includes(noFilter);
    const matchStatus = statusFilter === 'all' || r.status === statusFilter;
    return matchNo && matchStatus;
  }).sort((a, b) => (b.createTime || '').localeCompare(a.createTime || ''));

  // ===== 出厂领料单弹窗（原部门库存页 factory 模式） =====
  const [outboundModalOpen, setOutboundModalOpen] = useState(false);
  // 正在编辑的领料单号（草稿编辑；null 表示新建）
  const [editOrderNo, setEditOrderNo] = useState(null);
  const [outboundItems, setOutboundItems] = useState([]);
  // 出厂领料单：每条船各自关联一个领料模版（一船一张物料单），key=船舶key，value=模版id
  const [vesselTplMap, setVesselTplMap] = useState({});
  const [selectMaterialOpen, setSelectMaterialOpen] = useState(false);
  const [selectedVesselIds, setSelectedVesselIds] = useState([]);
  const [implPickOpen, setImplPickOpen] = useState(false);
  // 出厂领料单一单仅关联一艘船（以船舶为主键）：单选，key=船舶key
  const [pickVesselKey, setPickVesselKey] = useState(null);
  const [implSearch, setImplSearch] = useState('');
  // 销售实施申请单（船舶扁平列表，key = 实施单id::船舶id）
  const impls = getData('salesImplementations') || [];
  const vesselRows = impls
    .filter(i => (i.vessels || []).length > 0 && i.status !== '草稿')
    .flatMap(i => (i.vessels || []).map(v => ({
      key: `${i.id}::${v.id}`,
      implName: i.projectName || '未命名项目',
      implId: i.id,
      vesselName: v.vesselName || '未命名',
      vesselCompany: i.companyName || '-',
      salesman: i.applicant || '-',
      productType: v.productType || '-',
      equipmentConfig: v.equipmentConfig || '-',
    })));
  const filteredVesselRows = vesselRows.filter(r => !implSearch || r.vesselName.includes(implSearch) || r.implName.includes(implSearch));
  const selectedVesselNames = selectedVesselIds.map(k => vesselRows.find(r => r.key === k)?.vesselName).filter(Boolean);
  const selectedImplNames = [...new Set(selectedVesselIds.map(k => vesselRows.find(r => r.key === k)?.implName).filter(Boolean))];

  const openOutboundModal = () => { setEditOrderNo(null); setSelectedVesselIds([]); setOutboundItems([]); setVesselTplMap({}); setOutboundModalOpen(true); };

  // 编辑草稿领料单（撤回后可编辑）：回填弹窗字段与物料清单，保存时更新原单而非新增
  const openOutboundEdit = (r) => {
    setEditOrderNo(r.orderNo);
    setOutboundItems((r.items || []).map(i => ({ ...i })));
    // 按船名尽力还原所选船舶与每船所选模版（一船一模版）
    setSelectedVesselIds((r.vesselNames || []).map(n => vesselRows.find(v => v.vesselName === n)?.key).filter(Boolean));
    const vtpl = {};
    (r.vesselTemplates || []).forEach(vt => {
      const k = vesselRows.find(x => x.vesselName === vt.vesselName)?.key;
      const t = vt.templateName ? (getData('requisitionTemplates') || []).find(x => x.name === vt.templateName) : null;
      if (k && t) vtpl[k] = t.id;
    });
    setVesselTplMap(vtpl);
    setOutboundModalOpen(true);
  };

  // 打开实施申请单选择弹窗（船舶扁平列表，单选）
  const openImplPick = () => { setPickVesselKey(selectedVesselIds[0] || null); setImplSearch(''); setImplPickOpen(true); };
  // 确认选择：仅带回船舶关联，不自动带出物料（单选一艘，以船舶为主键）
  const confirmImplPick = () => {
    const row = vesselRows.find(r => r.key === pickVesselKey);
    if (!row) { message.warning('请选择一艘船舶'); return; }
    setSelectedVesselIds([pickVesselKey]);
    setVesselTplMap(prev => Object.fromEntries(Object.entries(prev).filter(([k]) => k === pickVesselKey)));
    setOutboundItems(prev => prev.filter(i => (i.vessels || []).every(n => n === row.vesselName)));
    message.success(`已选择「${row.vesselName}」，请为该船选择领料模版带出物料`);
    setImplPickOpen(false);
  };
  // 出厂领料单：为单条船选模版带出物料（替换该船原有物料）
  const handleVesselTplChange = (k, id) => {
    setVesselTplMap({ ...vesselTplMap, [k]: id });
    const r = vesselRows.find(x => x.key === k);
    if (!r) return;
    const others = outboundItems.filter(i => !(i.vessels || []).includes(r.vesselName));
    if (!id) { setOutboundItems(others); return; }
    const tpl = (getData('requisitionTemplates') || []).find(t => t.id === id);
    if (!tpl || (tpl.items || []).length === 0) { message.info('该领料模版未配置物料'); return; }
    const append = (tpl.items || []).map(it => ({
      id: `${it.materialCode || it.materialId}::${k}`, materialId: it.materialId, materialCode: it.materialCode,
      materialName: it.materialName, attribute: it.attribute, unit: it.unit, model: it.model, manufacturer: it.manufacturer,
      qty: it.qty || 1, vessels: [r.vesselName],
    }));
    setOutboundItems([...others, ...append]);
    message.success(`已为「${r.vesselName}」按领料模版「${tpl.name}」带出 ${append.length} 种物料`);
  };

  const openSelectMaterial = () => { setSelectMaterialOpen(true); };
  const confirmSelectMaterial = (cart) => {
    if (cart.length === 0) { message.warning('请选择至少一个物料'); return; }
    const existIds = new Set(outboundItems.map(i => i.id));
    const newItems = cart
      .filter(c => !existIds.has(c.materialId))
      .map(c => {
        const m = materialInfos.find(x => x.id === c.materialId);
        return m ? { id: m.id, materialName: m.name, materialCode: m.code, attribute: m.attribute, unit: m.unit || '个', model: m.model || '-', manufacturer: m.manufacturerShort || m.manufacturer || '-', qty: c.qty || 1 } : null;
      })
      .filter(Boolean);
    if (newItems.length === 0) { message.warning('所选物料已全部添加'); return; }
    setOutboundItems([...outboundItems, ...newItems]);
    setSelectMaterialOpen(false);
    message.success(`已添加 ${newItems.length} 个物料`);
  };
  const removeOutboundItem = (id) => setOutboundItems(outboundItems.filter(i => i.id !== id));
  const updateOutboundQty = (id, qty) => setOutboundItems(outboundItems.map(i => i.id === id ? { ...i, qty: qty || 0 } : i));
  // 申领物料表列定义（出厂领料单分船舶展示时每个分组复用同一套列）
  const outboundItemColumns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    { title: '物料名称', dataIndex: 'materialName', width: 120 },
    { title: '物料编码', dataIndex: 'materialCode', width: 100 },
    { title: '物料属性', dataIndex: 'attribute', width: 90 },
    { title: '单位', dataIndex: 'unit', width: 60 },
    { title: '规格型号', dataIndex: 'model', width: 140 },
    { title: '生产厂家', dataIndex: 'manufacturer', width: 110 },
    { title: '申领数量', width: 110, render: (_, r) => <InputNumber min={1} value={r.qty} size="small" style={{ width: 80 }} onChange={v => updateOutboundQty(r.id, v)} /> },
    { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeOutboundItem(r.id)}>移除</Button> },
  ];

  const handleOutboundSave = (submit) => {
    // 必选实施申请单：出厂领料单一单关联一艘船
    if (selectedVesselIds.length === 0) { message.warning('请先选择实施申请单'); return; }
    if (outboundItems.length === 0) { message.warning('请先添加领用物料'); return; }
    const totalQty = outboundItems.reduce((sum, i) => sum + (i.qty || 0), 0);
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    // 编辑草稿时沿用原单号，新建时生成新单号
    const orderNo = editOrderNo || genOrderNo();
    // 出厂领料单必选关联实施申请单（一单一船），保存时一并记录便于追溯
    const implLink = {
      implementationName: selectedImplNames.join('、'),
      vesselNames: selectedVesselNames,
    };
    // 记录每艘船各自所选模版便于追溯（一船一模版）
    const vesselTemplates = selectedVesselIds.map(k => {
      const r = vesselRows.find(x => x.key === k);
      const t = vesselTplMap[k] ? (getData('requisitionTemplates') || []).find(x => x.id === vesselTplMap[k]) : null;
      return r ? { vesselName: r.vesselName, templateName: t ? t.name : '' } : null;
    }).filter(Boolean);
    if (editOrderNo) {
      // 编辑草稿：更新原单（保留原发起时间与申请人），显式覆盖可能已清空的选择字段，避免残留旧值
      saveAll(allList.map(x => x.orderNo === editOrderNo ? {
        ...x, type: '出厂领用出库', materialQty: totalQty, status: submit ? '待处理' : '草稿', items: outboundItems,
        implementationName: implLink.implementationName || '', vesselNames: implLink.vesselNames || [],
        vesselTemplates,
      } : x));
    } else {
      saveAll([...allList, { orderNo, direction: '出库', type: '出厂领用出库', materialQty: totalQty, applicant: '装配人员', status: submit ? '待处理' : '草稿', createTime: now, items: outboundItems, ...implLink, vesselTemplates }]);
    }
    // 提交时同步写入 ioProcessQueue（出入库办理页面依赖此数据）；出厂领用出库办理后不入部门库存（直接出厂）
    if (submit) {
      const ioQueue = getData('ioProcessQueue') || [];
      ioQueue.push({
        id: genId('IQ'), orderNo, direction: '出库', type: '出厂领用出库',
        source: '出厂领料', quantity: totalQty,
        applicant: '装配人员', applyTime: now, status: '待处理',
        items: outboundItems.map(i => ({ ...i, requestQty: i.qty, outboundQty: 0 })),
        ...implLink,
      });
      setData('ioProcessQueue', ioQueue);
    }
    message.success(submit ? '已提交' : '草稿已保存'); setEditOrderNo(null); setOutboundModalOpen(false);
  };

  // ===== 查看弹窗 =====
  const [viewOpen, setViewOpen] = useState(false);
  const [viewRecord, setViewRecord] = useState(null);
  // ===== 出厂测试登记（列表行内按钮打开，自动带入该单关联船舶） =====
  const [testOpen, setTestOpen] = useState(false);
  const [testVessel, setTestVessel] = useState(null);
  // ===== 电子合格证（列表行内「合格证」按钮打开，按船名查 assemblyTests 记录） =====
  const [certOpen, setCertOpen] = useState(false);
  const [certRecord, setCertRecord] = useState(null);

  // 单船信息（船舶名字/单位/业务人员）：出厂领料单一单一船，按船名从实施申请单实时匹配，查不到显示 '-'
  const vesselRowOf = (name) => (name ? vesselRows.find(v => v.vesselName === name) : null);
  const columns = [
    { title: '序号', width: 60, render: (_, __, i) => i + 1 },
    {
      title: '船舶名字', width: 130,
      render: (_, r) => {
        const n = (r.vesselNames || [])[0];
        return n ? <span style={{ fontWeight: 500 }}>{n}</span> : '-';
      },
    },
    {
      title: '船舶单位', width: 170,
      render: (_, r) => vesselRowOf((r.vesselNames || [])[0])?.vesselCompany || '-',
    },
    {
      title: '业务人员', width: 100,
      render: (_, r) => vesselRowOf((r.vesselNames || [])[0])?.salesman || '-',
    },
    {
      title: '领用物料', width: 240,
      render: (_, r) => {
        const items = r.items || [];
        if (items.length === 0) return '-';
        const shown = items.slice(0, 3);
        const rest = items.length - 3;
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
            {shown.map((it, i) => (
              <Tag key={i} style={{ margin: 0, borderRadius: 4, fontSize: 12 }}>{it.materialName}</Tag>
            ))}
            {rest > 0 && <span style={{ color: '#8c8c8c', fontSize: 12, lineHeight: '22px' }}>...共{items.length}种</span>}
          </div>
        );
      },
    },
    { title: '申请人', dataIndex: 'applicant', width: 90 },
    { title: '状态', dataIndex: 'status', width: 80, render: v => v === '待处理' ? <span style={{ color: '#ff4d4f' }}>{v}</span> : v === '已处理' ? <Tag color="green">{v}</Tag> : <Tag>{v}</Tag> },
    {
      title: '操作', width: 260, fixed: 'right',
      render: (_, r) => (
        <Space size={0}>
          {r.status === '待处理' && <Button type="link" size="small" danger onClick={() => { saveAll(allList.map(x => x.orderNo === r.orderNo ? { ...x, status: '草稿' } : x)); message.success('已撤回'); }}>撤回</Button>}
          {r.status === '草稿' && <Button type="link" size="small" onClick={() => openOutboundEdit(r)}>编辑</Button>}
          <Button type="link" size="small" onClick={() => { setViewRecord(r); setViewOpen(true); }}>查看</Button>
          <Button type="link" size="small" style={{ color: '#eb2f96' }} onClick={() => {
            // 出厂测试针对船舶：自动带入该单关联船舶（按船名匹配实施申请单）
            const n = (r.vesselNames || [])[0];
            const v = n ? vesselRows.find(x => x.vesselName === n) : null;
            if (!v) { message.warning('该单未关联船舶，无法测试'); return; }
            setTestVessel({ vesselName: v.vesselName });
            setTestOpen(true);
          }}>出厂测试</Button>
          <Button type="link" size="small" style={{ color: '#fa8c16' }} onClick={() => {
            // 合格证：按船名查 assemblyTests 记录，已测试则打开合格证弹窗，未测试则提示
            const n = (r.vesselNames || [])[0];
            if (!n) { message.warning('该单未关联船舶，无法查看合格证'); return; }
            const tests = getData('assemblyTests') || [];
            const rec = tests.find(t => t.vesselName === n);
            if (!rec) { message.warning('请先完成出厂测试'); return; }
            setCertRecord(rec);
            setCertOpen(true);
          }}>合格证</Button>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <div style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <Space wrap>
          <Input placeholder="领用单号" value={noFilter} onChange={e => setNoFilter(e.target.value)} style={{ width: 180 }} allowClear />
          <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 120 }}>
            <Select.Option value="all">全部状态</Select.Option>
            {FLOW_STATUSES.map(s => <Select.Option key={s} value={s}>{s}</Select.Option>)}
          </Select>
          <Button type="primary" icon={<SearchOutlined />}>查询</Button>
          <Button onClick={() => { setNoFilter(''); setStatusFilter('all'); }}>重置</Button>
        </Space>
        <Space>
          <Button type="primary" style={{ background: '#13c2c2', borderColor: '#13c2c2' }} onClick={openOutboundModal}>出厂领料单</Button>
        </Space>
      </div>

      <Table columns={columns} dataSource={filteredList} rowKey="orderNo" pagination={{ pageSize: 10 }} scroll={{ x: 1200 }} />

      {/* 出厂领料单弹窗 */}
      <Modal title={`${editOrderNo ? '编辑' : ''}出厂领料单`} open={outboundModalOpen} onCancel={() => { setEditOrderNo(null); setOutboundModalOpen(false); }} width={1100} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <b>出库类型：</b>
          <Tag color={TYPE_COLOR['出厂领用出库']} style={{ margin: 0 }}>出厂领用出库</Tag>
          <span style={{ color: '#8c8c8c', fontSize: 12 }}>主机出厂前补领物料，仓管办理出库后直接出厂，不入部门库存</span>
        </div>
        <div style={{ marginBottom: 16, padding: '12px 14px', background: '#f0f5ff', borderRadius: 8, border: '1px solid #adc6ff' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span style={{ fontWeight: 600 }}>关联实施申请单（必选）</span>
            <Button size="small" type="primary" icon={<SearchOutlined />} onClick={openImplPick}>选择实施申请单</Button>
          </div>
          {selectedVesselNames.length > 0 ? (
            <>
              <div style={{ marginBottom: 8 }}>
                {selectedVesselIds.map(k => {
                  const r = vesselRows.find(x => x.key === k);
                  if (!r) return null;
                  const vCount = outboundItems.filter(i => (i.vessels || []).includes(r.vesselName)).length;
                  return (
                    <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, flexWrap: 'wrap' }}>
                      <Tag color="cyan" style={{ margin: 0, padding: '2px 10px', fontSize: 13 }}>
                        {r.vesselName}<span style={{ color: '#8c8c8c', marginLeft: 6 }}>（{r.implName}）</span>
                      </Tag>
                      <Select value={vesselTplMap[k]} onChange={id => handleVesselTplChange(k, id)} placeholder="选择领料模版"
                        style={{ width: 220 }} allowClear options={(getData('requisitionTemplates') || []).map(t => ({ value: t.id, label: t.name }))} />
                      <span style={{ color: vCount > 0 ? '#52c41a' : '#8c8c8c', fontSize: 12 }}>{vCount > 0 ? `已带出 ${vCount} 种物料` : '未选择模版'}</span>
                    </div>
                  );
                })}
              </div>
              <div style={{ fontSize: 13, color: '#595959' }}>
                已选择 <b>{selectedVesselNames.length}</b> 艘船舶，已带出物料 <b>{outboundItems.length}</b> 种
              </div>
            </>
          ) : (
            <div style={{ color: '#999', fontSize: 13 }}>点击右侧按钮选择实施申请单，在船舶列表中选择一艘船舶（仅关联不带出物料），再为该船选择领料模版带出物料</div>
          )}
        </div>
        <div style={{ marginBottom: 16 }}>
          <div style={{ marginBottom: 12, fontWeight: 600 }}><span style={{ color: 'red' }}>*</span>申领物料：</div>
          <Button type="primary" size="small" icon={<PlusOutlined />} onClick={openSelectMaterial} style={{ marginBottom: 12 }}>物料领用</Button>
          {outboundItems.length > 0 ? (
            selectedVesselIds.length > 0 ? (
              // 已关联船舶：物料按船舶分组展示，手工添加的物料单独一组
              <>
                {selectedVesselIds.map(k => {
                  const r = vesselRows.find(x => x.key === k);
                  if (!r) return null;
                  const vItems = outboundItems.filter(i => (i.vessels || []).includes(r.vesselName));
                  return (
                    <div key={k} style={{ marginBottom: 12 }}>
                      <div style={{ fontWeight: 600, marginBottom: 6 }}>船舶：{r.vesselName}</div>
                      {vItems.length > 0 ? (
                        <Table size="small" pagination={false} dataSource={vItems} rowKey="id" scroll={{ x: 900 }} columns={outboundItemColumns} />
                      ) : (
                        <div style={{ textAlign: 'center', padding: 12, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>该船舶暂无领用物料</div>
                      )}
                    </div>
                  );
                })}
                {outboundItems.filter(i => !(i.vessels || []).length).length > 0 && (
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontWeight: 600, marginBottom: 6 }}>手工添加物料</div>
                    <Table size="small" pagination={false} dataSource={outboundItems.filter(i => !(i.vessels || []).length)} rowKey="id" scroll={{ x: 900 }} columns={outboundItemColumns} />
                  </div>
                )}
              </>
            ) : (
              <Table size="small" pagination={false} dataSource={outboundItems} rowKey="id" scroll={{ x: 900 }} columns={outboundItemColumns} />
            )
          ) : <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请点击上方按钮添加领用物料</div>}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 16, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={() => { setEditOrderNo(null); setOutboundModalOpen(false); }}>取消</Button>
          {editOrderNo ? (
            <>
              <Button onClick={() => handleOutboundSave(false)}>保存草稿</Button>
              <Button type="primary" onClick={() => handleOutboundSave(true)}>提交</Button>
            </>
          ) : (
            <Button type="primary" onClick={() => handleOutboundSave(true)}>完成</Button>
          )}
        </div>
      </Modal>

      {/* 选择实施申请单弹窗（船舶扁平列表） */}
      <Modal title="选择实施申请单" open={implPickOpen} onCancel={() => setImplPickOpen(false)} width={1000}
        footer={[
          <Button key="cancel" onClick={() => setImplPickOpen(false)}>取消</Button>,
          <Button key="ok" type="primary" onClick={confirmImplPick}>确定</Button>,
        ]}>
        <div style={{ marginBottom: 12, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Input placeholder="搜索船舶名称 / 实施申请单" value={implSearch} onChange={e => setImplSearch(e.target.value)} style={{ width: 260 }} allowClear prefix={<SearchOutlined />} />
          <span style={{ color: '#999', fontSize: 13 }}>共 {filteredVesselRows.length} 艘船舶（单选）</span>
        </div>
        <Table
          size="small" rowKey="key" dataSource={filteredVesselRows}
          rowSelection={{ type: 'radio', selectedRowKeys: pickVesselKey ? [pickVesselKey] : [], onChange: (keys) => setPickVesselKey(keys[0] || null) }}
          pagination={{ pageSize: 8, showTotal: t => `共 ${t} 艘` }}
          columns={[
            { title: '船舶名称', dataIndex: 'vesselName', width: 130, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
            { title: '实施申请单', dataIndex: 'implName', width: 190 },
            { title: '船舶单位', dataIndex: 'vesselCompany', width: 190 },
            { title: '业务人员', dataIndex: 'salesman', width: 100, render: v => v || '-' },
            { title: '产品类型', dataIndex: 'productType', width: 150, render: v => v || '-' },
          ]}
        />
      </Modal>

      {/* 选择物料弹窗（购物车式） */}
      <MaterialCartModal
        open={selectMaterialOpen}
        onCancel={() => setSelectMaterialOpen(false)}
        existing={outboundItems.map(i => ({ materialId: i.id, qty: i.qty || 1 }))}
        onConfirm={confirmSelectMaterial}
        title="选择物料"
      />

      {/* 查看弹窗 */}
      <Modal title="领用详情" open={viewOpen} onCancel={() => setViewOpen(false)} footer={null} width={900}>
        {viewRecord && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 20 }}>
              <div><b>领用单号：</b>{viewRecord.orderNo}</div>
              <div><b>类型：</b><Tag color={TYPE_COLOR[viewRecord.type] || 'default'}>{viewRecord.type}</Tag></div>
              <div><b>发起时间：</b>{viewRecord.createTime}</div>
              <div><b>数量：</b>{viewRecord.materialQty}</div>
              <div><b>申请人：</b>{viewRecord.applicant}</div>
              <div><b>状态：</b>{viewRecord.status === '待处理' ? <span style={{ color: '#ff4d4f' }}>{viewRecord.status}</span> : viewRecord.status === '已处理' ? <Tag color="green">{viewRecord.status}</Tag> : <Tag>{viewRecord.status}</Tag>}</div>
              {viewRecord.implementationName && <div><b>关联实施申请单：</b>{viewRecord.implementationName}</div>}
              {(viewRecord.vesselNames || []).length > 0 && <div><b>关联船舶：</b>{viewRecord.vesselNames.join('、')}</div>}
              {(viewRecord.vesselTemplates || []).length > 0 && <div style={{ gridColumn: '1 / -1' }}><b>船舶领料模版：</b>{viewRecord.vesselTemplates.map(v => `${v.vesselName}（${v.templateName || '未选模版'}）`).join('、')}</div>}
            </div>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>领用物料明细（共 {viewRecord.items ? viewRecord.items.reduce((s, it) => s + (it.qty || 0), 0) : 0} 件）</div>
            <Table size="small" pagination={false} dataSource={(() => {
              const rows = [];
              (viewRecord.items || []).forEach(item => {
                for (let i = 1; i <= (item.qty || 1); i++) {
                  rows.push({
                    id: item.id + '_' + i,
                    materialName: item.materialName,
                    materialCode: item.materialCode,
                    attribute: item.attribute,
                    unit: item.unit,
                    model: item.model,
                    manufacturer: item.manufacturer,
                    barcode: (item.materialCode || '') + String(i).padStart(6, '0'),
                  });
                }
              });
              return rows;
            })()} rowKey="id" scroll={{ x: 900 }}
              columns={[
                { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                { title: '物料名称', dataIndex: 'materialName', width: 120, render: v => <span style={{ fontWeight: 500 }}>{v}</span> },
                { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                { title: '条码编码', dataIndex: 'barcode', width: 160, render: v => <span style={{ fontFamily: 'monospace' }}>{v}</span> },
                { title: '物料属性', dataIndex: 'attribute', width: 80 },
                { title: '规格型号', dataIndex: 'model', width: 120, render: v => v || '-' },
                { title: '生产厂家', dataIndex: 'manufacturer', width: 100, render: v => v || '-' },
              ]}
            />
          </div>
        )}
      </Modal>

      {/* 出厂测试登记（行内「出厂测试」触发，presetVessel 自动带入船舶） */}
      <AssemblyTestRegister open={testOpen} onClose={() => setTestOpen(false)} presetVessel={testVessel} />

      {/* 电子合格证（行内「合格证」触发，展示船舶信息 + 二维码 + 合格印章，支持打印/下载） */}
      <CertificateModal open={certOpen} onClose={() => setCertOpen(false)} record={certRecord} />
    </Card>
  );
}
