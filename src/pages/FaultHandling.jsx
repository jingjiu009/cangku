import { useState } from 'react';
import { Table, Button, Modal, Input, Select, Card, message, Space, Tag, Radio, DatePicker, InputNumber, Checkbox, Tabs } from 'antd';
import { SearchOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import { STATUS_COLORS, stageOf } from '../utils/maintenanceShared';

// 施工队固定选项（占位，后续可替换为实际名单）
const REPAIR_TEAMS = ['工程队一', '工程队二', '工程队三'];

// 卡片式区块：muted 只读灰底，active 当前环节高亮
function Section({ title, tag, tagColor, active, muted, children }) {
  return (
    <div style={{ border: '1px solid #f0f0f0', borderRadius: 8, marginBottom: 12, overflow: 'hidden', background: muted ? '#fafafa' : '#fff' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderBottom: '1px solid #f0f0f0', background: muted ? '#fafafa' : (active ? '#e6f4ff' : '#fff') }}>
        <span style={{ fontSize: 13, fontWeight: 600 }}>{title}</span>
        {tag && <Tag color={tagColor || 'default'}>{tag}</Tag>}
        {active && <Tag color="blue" style={{ marginLeft: 'auto' }}>当前可编辑</Tag>}
      </div>
      <div style={{ padding: 12 }}>{children}</div>
    </div>
  );
}

// 故障处理（工程部使用）：工程部远程处理、审批出具维修方案、提交审批池（维保期内直报/维保期外先销售报价）
export default function FaultHandling() {
  const [list, setList] = useState(getData('maintenanceOrders') || []);
  const [nameFilter, setNameFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [activeTab, setActiveTab] = useState('todo');
  const [editData, setEditData] = useState(null);

  const materialInfos = getData('materialInfos') || [];

  const save = (d) => { setList(d); setData('maintenanceOrders', d); };
  const update = (key, value) => setEditData({ ...editData, [key]: value });

  // 工程部页面：只显示已流转出客服（含客服主管审批）的工单
  const engList = list.filter(t => t.status !== '客服处理中' && t.status !== '客服主管审批中');
  const engStatuses = ['工程部处理中', '待维修报价', '审批中', '待维修执行', '已结案'];
  // 待处理：工程部尚未处理的工单；已处理：工程部处理之后的工单
  const pendingList = engList.filter(t => t.status === '工程部处理中');
  const handledList = engList.filter(t => t.status !== '工程部处理中');
  const doneStatuses = engStatuses.filter(s => s !== '工程部处理中');

  const baseList = activeTab === 'todo' ? pendingList : handledList;
  const filteredList = baseList.filter(t => {
    const matchName = !nameFilter || (t.vesselName || '').includes(nameFilter) || (t.customerName || '').includes(nameFilter) || (t.orderNo || '').includes(nameFilter);
    const matchStatus = !statusFilter || t.status === statusFilter;
    return matchName && matchStatus;
  }).sort((a, b) => (b.updateTime || '').localeCompare(a.updateTime || ''));

  const statusOptions = activeTab === 'todo' ? ['工程部处理中'] : doneStatuses;

  const switchTab = (key) => {
    setActiveTab(key);
    setStatusFilter('');
  };

  const handleEdit = (record) => {
    setEditData(JSON.parse(JSON.stringify(record)));
  };

  const handleSave = () => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated;
    save(next);
    message.success('保存成功');
    setEditData(null);
  };

  const changeStatus = (newStatus, extra = {}) => {
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    const updated = { ...editData, ...extra, status: newStatus, updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss') };
    if (idx >= 0) next[idx] = updated;
    save(next);
    setEditData(updated);
    message.success(`工单已流转：${newStatus}`);
  };

  // ===== 流转操作 =====
  // 工程部处理中：远程已解决结案 / 现场上船维修提交审批（按维保期分流）
  const actEngClose = () => {
    if (editData.engPlan !== '远程调试恢复') { message.warning('处理方案为「远程调试恢复」时才可远程结案'); return; }
    Modal.confirm({ title: '确认结案', content: '工程部远程已解决，工单将直接结案归档，是否确认？', onOk: () => changeStatus('已结案', { closeTime: dayjs().format('YYYY-MM-DD') }) });
  };
  // 提交审批：维保期内直报审批池；维保期外先流转销售报价（历史状态「维修评估中」兼容同入口）
  const actSubmitApproval = () => {
    if (editData.engPlan !== '现场上船维修') { message.warning('请先选择处理方案「现场上船维修」'); return; }
    if (!(editData.engPlans || []).length) { message.warning('请至少选择一项维修方式'); return; }
    if (!editData.repairTeam) { message.warning('请先选择施工队'); return; }
    if (!editData.installTime || !editData.warrantyMonths) { message.warning('请先在质保信息中填写产品安装时间和质保期（月）'); return; }
    if (!inWarranty) { message.warning('请先在质保信息中填写产品安装时间和质保期（月），系统需按质保到期日判断是否在维保期内'); return; }
    if (inWarranty === 'yes') {
      Modal.confirm({
        title: '提交审批',
        content: '在维保期内，直接提交审批池（总经理、总经办审批），是否确认？',
        onOk: () => submitToApprovalPool(),
      });
    } else {
      Modal.confirm({
        title: '提交审批',
        content: '不在维保期内，先流转给销售人员在「维修报价」页面报价，报价确认后提交审批池，是否确认？',
        onOk: () => changeStatus('待维修报价', { quoteRequired: true }),
      });
    }
  };
  // 维保期内：写入审批池（总经理 → 总经办两级会签），工单进入「审批中」
  const submitToApprovalPool = () => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const updated = { ...editData, status: '审批中', quoteRequired: false, updateTime: now };
    const idx = list.findIndex(t => t.id === editData.id);
    const next = [...list];
    if (idx >= 0) next[idx] = updated;
    save(next);
    setEditData(updated);
    const approvals = getData('approvalPool') || [];
    approvals.push({
      id: genId('AP'),
      approvalNo: 'WX' + dayjs().format('YYYYMMDD') + Math.floor(Math.random() * 1000).toString().padStart(3, '0'),
      bizType: '维修工单审批',
      bizId: updated.id,
      summary: `${updated.vesselName || ''}-${updated.customerName || ''}-${updated.orderNo || ''}`,
      applicant: updated.updater || '当前用户',
      submitTime: now,
      status: '待审批',
      approveLevel: '总经理审批',
      approver: '',
      approveTime: '',
      approveRemark: '',
      countersignFlow: [
        { name: '流程发起', status: '发起', time: now, user: `发起人：${updated.updater || '当前用户'}` },
        { name: '工程部出方案', status: '完成', time: now, user: `工程部：${updated.engOperator || ''}` },
        { name: '总经理审批', status: '进行中', time: now, user: '审批人：刘总' },
        { name: '总经办审批', status: '待处理' },
      ],
    });
    setData('approvalPool', approvals);
    message.success('已提交审批池，等待总经理（刘总）审批');
  };

  const columns = [
    { title: '工单编号', dataIndex: 'orderNo', width: 160 },
    { title: '船舶', dataIndex: 'vesselName', width: 130, render: v => v || '-' },
    { title: '客户单位', dataIndex: 'customerName', width: 140 },
    { title: '产品名称', dataIndex: 'productName', width: 170 },
    { title: '故障设备', dataIndex: 'faultEquipment', width: 110 },
    { title: '报修日期', dataIndex: 'reportDate', width: 110 },
    { title: '故障级别', dataIndex: 'faultLevel', width: 90, render: v => <Tag color={v === '紧急' ? 'red' : v === '一般' ? 'orange' : 'default'}>{v}</Tag> },
    { title: '当前状态', dataIndex: 'status', width: 120, render: v => <Tag color={STATUS_COLORS[v] || 'default'}>{v}</Tag> },
    { title: '更新人', dataIndex: 'updater', width: 100 },
    { title: '更新时间', dataIndex: 'updateTime', width: 160 },
    {
      title: '操作', width: 90, render: (_, r) => (
        <Button type="link" onClick={() => handleEdit(r)}>{r.status === '已结案' ? '查看' : '处理'}</Button>
      ),
    },
  ];

  // 质保期信息：安装时间 + 质保期（月）推算到期日；到期日 ≥ 今天 = 在维保期内（历史工单兼容取手工判断值）
  const warrantyExpire = (editData?.installTime && editData?.warrantyMonths)
    ? dayjs(editData.installTime).add(Number(editData.warrantyMonths), 'month').format('YYYY-MM-DD')
    : '';
  const inWarranty = warrantyExpire
    ? (warrantyExpire >= dayjs().format('YYYY-MM-DD') ? 'yes' : 'no')
    : (editData?.inWarranty || '');

  const stage = stageOf(editData?.status);
  const st = editData?.status;
  // 各区块的可编辑状态（仅当前环节可填写，其余只读）
  const canEditEng = st === '工程部处理中' || st === '维修评估中';
  const canFlow = ['工程部处理中', '维修评估中'].includes(st);
  // 处理方案为「现场上船维修」时显示相关字段
  const isOffline = editData?.engPlan === '现场上船维修';

  // 编辑弹窗内：当前状态对应的流转按钮
  const renderFlowButtons = () => {
    const btns = [];
    if (st === '工程部处理中' || st === '维修评估中') {
      if (isOffline) {
        btns.push(<Button key="submit" type="primary" onClick={actSubmitApproval}>提交审批</Button>);
      } else {
        btns.push(<Button key="close" danger onClick={actEngClose}>远程已解决，结案</Button>);
      }
    }
    return btns;
  };

  return (
    <Card>
      <Tabs
        activeKey={activeTab}
        onChange={switchTab}
        items={[
          { key: 'todo', label: `待处理（${pendingList.length}）` },
          { key: 'done', label: `已处理（${handledList.length}）` },
        ]}
      />

      {editData ? (
        <div style={{ maxWidth: 1200 }}>
            {/* 故障信息（故障情况，只读，纯文本展示） */}
            <Section title="故障信息" tag="客服登记" tagColor="blue" muted>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>船舶：</span><span>{editData.vesselName || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>产品名称：</span><span>{editData.productName || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>客户单位：</span><span>{editData.customerName || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>维修联系人：</span><span>{editData.repairContact || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>联系电话：</span><span>{editData.repairPhone || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>故障设备：</span><span>{editData.faultEquipment || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6 }}><span style={{ color: '#8c8c8c', flexShrink: 0 }}>故障级别：</span><span>{editData.faultLevel || '-'}</span></div>
              <div style={{ display: 'flex', gap: 6, gridColumn: '1 / 5' }}>
                <span style={{ color: '#8c8c8c', flexShrink: 0 }}>故障现象：</span>
                <span style={{ whiteSpace: 'pre-wrap' }}>{editData.faultPhenomenon || '-'}</span>
              </div>
              <div style={{ display: 'flex', gap: 6, gridColumn: '1 / 5' }}>
                <span style={{ color: '#8c8c8c', flexShrink: 0 }}>远程/前期排查情况：</span>
                <span style={{ whiteSpace: 'pre-wrap' }}>{editData.preCheckRecord || '-'}</span>
              </div>
            </div>
            </Section>

            {/* 质保信息（工程部可维护，质保到期日自动推算，到期日≥今天即在维保期内） */}
            <Section title="质保信息" active={canEditEng}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                <div>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>产品安装时间</div>
                  <DatePicker value={editData.installTime ? dayjs(editData.installTime) : null} onChange={d => update('installTime', d ? d.format('YYYY-MM-DD') : '')} disabled={!canEditEng} style={{ width: '100%' }} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>质保期（月）</div>
                  <InputNumber min={0} precision={0} value={editData.warrantyMonths} onChange={v => update('warrantyMonths', v || 0)} disabled={!canEditEng} style={{ width: '100%' }} />
                </div>
                <div>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>质保到期日（自动推算）</div>
                  <Input value={warrantyExpire || '-'} disabled style={{ width: '100%' }} />
                </div>
              </div>
            </Section>

            {/* 工程部处理方案（远程处理与维修方案拟定合并） */}
            <Section title="工程部处理方案" active={canEditEng}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
              <div style={{ gridColumn: '1 / 5' }}>
                <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>处理方案</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 24, flexWrap: 'wrap' }}>
                  <Radio.Group value={editData.engPlan} onChange={e => update('engPlan', e.target.value)} disabled={!canFlow} options={[{ value: '远程调试恢复', label: '远程调试恢复' }, { value: '现场上船维修', label: '现场上船维修' }]} />
                  {isOffline && (
                    <Checkbox.Group value={editData.engPlans || []} onChange={v => update('engPlans', v)} disabled={!canFlow} options={['更换配件维修', '设备申请换新']} />
                  )}
                </div>
              </div>
              {isOffline && (
                <div>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}><span style={{ color: '#ff4d4f' }}>*</span>施工队</div>
                  <Select showSearch allowClear value={editData.repairTeam || undefined} onChange={v => update('repairTeam', v)} disabled={!canFlow} style={{ width: '100%' }} placeholder="请选择施工队" options={REPAIR_TEAMS.map(t => ({ value: t, label: t }))} />
                </div>
              )}
              {isOffline && (
                <div>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>维修费用预估（元）</div>
                  <InputNumber min={0} precision={2} value={editData.repairCostEstimate} onChange={v => update('repairCostEstimate', v || 0)} disabled={!canFlow} style={{ width: '100%' }} />
                </div>
              )}
              {isOffline && (
                <div style={{ gridColumn: '1 / 3' }}>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>关联耗材物料（物料库）</div>
                  <Select
                    mode="multiple"
                    showSearch
                    allowClear
                    maxTagCount="responsive"
                    value={editData.materialRefs || []}
                    onChange={v => update('materialRefs', v)}
                    disabled={!canFlow}
                    style={{ width: '100%' }}
                    placeholder="搜索并选择物料（名称/编码）"
                    options={materialInfos.map(m => ({ value: m.code, label: `${m.name}（${m.code}）` }))}
                    filterOption={(input, option) => option.label.toLowerCase().includes(input.toLowerCase())}
                  />
                </div>
              )}
              {isOffline && (
                <div>
                  <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>配件及耗材费用预估（元）</div>
                  <InputNumber min={0} precision={2} value={editData.materialCostEstimate} onChange={v => update('materialCostEstimate', v || 0)} disabled={!canFlow} style={{ width: '100%' }} />
                </div>
              )}
              <div style={{ gridColumn: '1 / 5' }}>
                <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>处理说明</div>
                <Input.TextArea rows={2} value={editData.engRemark} onChange={e => update('engRemark', e.target.value)} disabled={!canEditEng} placeholder="请填写处理说明" />
              </div>
            </div>
            </Section>

            {/* 报价记录（维保期外，由销售在「维修报价」页面填写，此处只读展示） */}
            {stage >= 3 && (editData.quoteRequired || editData.quoteAmount) && (
              <Section title="报价记录（销售对客户报价）" tag="不在维保期内时填写" tagColor="orange" muted>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '8px 16px' }}>
                  <div>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>报价金额（元）</div>
                    <InputNumber size="small" min={0} precision={2} value={editData.quoteAmount} disabled style={{ width: '100%' }} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>客户确认结果</div>
                    <Radio.Group value={editData.customerConfirm} disabled options={[{ value: '同意', label: '同意' }, { value: '拒绝', label: '拒绝' }]} />
                  </div>
                  <div>
                    <div style={{ fontSize: 12, color: '#595959', marginBottom: 4 }}>客户确认时间</div>
                    <DatePicker value={editData.confirmTime ? dayjs(editData.confirmTime) : null} disabled style={{ width: '100%' }} />
                  </div>
                </div>
              </Section>
            )}

            {/* 维修执行结果与结案信息（并排展示） */}
            <div style={{ display: 'flex', gap: 12, alignItems: 'stretch' }}>
              {stage >= 4 && (
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Section title="维修执行结果" tag="工程队填报" tagColor="volcano" muted>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: '6px 16px' }}>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span style={{ color: '#8c8c8c', flexShrink: 0 }}>维修人员：</span>
                    <span>{editData.repairPerson || '-'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span style={{ color: '#8c8c8c', flexShrink: 0 }}>维修完成时间：</span>
                    <span>{editData.repairTime || '-'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span style={{ color: '#8c8c8c', flexShrink: 0 }}>维修处理结果：</span>
                    <span>{editData.repairResult || '-'}</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6, gridColumn: '1 / 5' }}>
                    <span style={{ color: '#8c8c8c', flexShrink: 0 }}>耗材/配件使用明细：</span>
                    <span style={{ whiteSpace: 'pre-wrap' }}>{editData.usedMaterials || '-'}</span>
                  </div>
                  </div>
                  </Section>
                </div>
              )}
              {st === '已结案' && (
                <div style={{ flex: 1, minWidth: 0 }}>
                  <Section title="结案信息" muted>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span style={{ color: '#8c8c8c', flexShrink: 0 }}>结案时间：</span>
                    <span>{editData.closeTime || '-'}</span>
                  </div>
                  </Section>
                </div>
              )}
            </div>

            {/* 待维修报价提示 */}
            {st === '待维修报价' && (
              <div style={{ marginBottom: 12, padding: '8px 12px', background: '#fff7e6', border: '1px solid #ffd591', borderRadius: 6, fontSize: 12, color: '#ad6800' }}>
                工单不在维保期内，等待销售人员在「维修报价」页面与客户商定报价；报价确认后提交审批池（总经理、总经办审批）。
              </div>
            )}

            {/* 审批中提示 */}
            {st === '审批中' && (
              <div style={{ marginBottom: 12, padding: '8px 12px', background: '#f0f5ff', border: '1px solid #adc6ff', borderRadius: 6, fontSize: 12, color: '#1d39c4' }}>
                工单已提交审批池，等待总经理、总经办两级审批；审批通过后进入维修施工环节，请到「审批池」页面处理。
              </div>
            )}

            {/* 待维修执行提示 */}
            {st === '待维修执行' && (
              <div style={{ marginBottom: 12, padding: '8px 12px', background: '#fff7e6', border: '1px solid #ffd591', borderRadius: 6, fontSize: 12, color: '#ad6800' }}>
                工单已派单给施工队{editData.repairTeam ? `【${editData.repairTeam}】` : ''}，等待工程队在「维修施工」页面回填维修结果。
              </div>
            )}

            {/* 底部操作区（吸底） */}
            <div style={{ display: 'flex', gap: 8, marginTop: 16, padding: '12px 0 4px', borderTop: '1px solid #f0f0f0', background: '#fff', position: 'sticky', bottom: 0, zIndex: 10, boxShadow: '0 -2px 8px rgba(0,0,0,0.06)' }}>
              {renderFlowButtons()}
              <div style={{ flex: 1 }} />
              {canFlow && <Button type="primary" onClick={handleSave}>保存</Button>}
              <Button onClick={() => setEditData(null)}>返回列表</Button>
            </div>
        </div>
      ) : (
        <>
          {/* 搜索栏 */}
          <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span>工单编号/船舶:</span>
            <Input value={nameFilter} onChange={e => setNameFilter(e.target.value)} style={{ width: 220 }} placeholder="请输入工单编号或船舶名称" allowClear />
            <span>状态:</span>
            <Select value={statusFilter} onChange={setStatusFilter} style={{ width: 140 }} placeholder="请选择状态" allowClear options={statusOptions.map(s => ({ value: s, label: s }))} />
            <Button type="primary" icon={<SearchOutlined />} onClick={() => {}}>查询</Button>
            <Button onClick={() => { setNameFilter(''); setStatusFilter(''); }}>重置</Button>
          </div>

          {/* 列表 */}
          <Table columns={columns} dataSource={filteredList} rowKey="id" pagination={{ pageSize: 10 }} scroll={{ x: 1400 }} />
        </>
      )}
    </Card>
  );
}
