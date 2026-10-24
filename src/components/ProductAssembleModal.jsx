import { useState, useRef, useEffect } from 'react';
import { Modal, Form, Input, DatePicker, AutoComplete, Select, Table, Button, Tag, message, Radio } from 'antd';
import { PlusOutlined, ScanOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';
import MaterialCartModal from './MaterialCartModal';

// 设备型号选项（与部门库存领料模版保持一致）
const DEVICE_MODELS = ['3068', '5068', '6068', '3168', '5168', '6168', '货仓监控', '一体机', '值班室监控'];

/**
 * 主控箱装配弹窗（由「部门库存」页面打开）
 * 原为装配库页面的成品装配功能：成品条码 + 零部件条码双扫码组装。
 * 演示模式：零部件扫码不校验物料库编码，输入任意编码回车即可添加。
 * 组装完成后写入 assemblyOutbounds（方向=入库，类型=成品入库），
 * 并同步扣减装配部库存（assemblyStock）。
 */
export default function ProductAssembleModal({ open, onCancel }) {
  const materialInfos = getData('materialInfos') || [];

  // 装配部库存实时计算（装配领用入账 - 已装配成品消耗），用于组装库存校验
  const assemblyStockRows = [];
  const outs = getData('assemblyOutbounds') || [];
  outs.filter(r => r.direction === '出库' && r.type === '装配领用出库' && r.status === '已处理')
    .forEach(r => (r.items || []).forEach(i => assemblyStockRows.push({ orderNo: r.orderNo, materialCode: i.materialCode, materialName: i.materialName, qty: i.outboundQty || i.qty || 0 })));
  // 已装配完成的成品（非草稿、未转移）→ 消耗扣减（同一组装批次只由当前有效记录扣一次）
  outs.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status !== '草稿' && !r.transferred)
    .forEach(r => (r.items || []).forEach(i => assemblyStockRows.push({ orderNo: r.orderNo + '-asm', materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
  // 已提交的物料退库（非草稿）→ 扣减（提交即减少部门库存）
  outs.filter(r => r.direction === '入库' && r.type === '物料退库' && r.status !== '草稿')
    .forEach(r => (r.items || []).forEach(i => assemblyStockRows.push({ orderNo: r.orderNo + '-tk', materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
  const assemblyStockMap = {};
  assemblyStockRows.forEach(r => { assemblyStockMap[r.materialCode] = (assemblyStockMap[r.materialCode] || 0) + (r.qty || 0); });

  const genOrderNo = () => dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');

  const [assembleForm] = Form.useForm();
  // 当前装配类型（主板装配：无成品条码，零部件走选择配件；主控箱装配：扫码添加）
  const assembleType = Form.useWatch('assembleType', assembleForm);
  const [assembleComponents, setAssembleComponents] = useState([]);
  const [assembleScanInput, setAssembleScanInput] = useState('');
  const scanInputRef = useRef(null);
  const [productBarcode, setProductBarcode] = useState('');
  const [productBarcodeConfirmed, setProductBarcodeConfirmed] = useState(false);
  const [productBarcodeScanInput, setProductBarcodeScanInput] = useState('');
  const productBarcodeScanRef = useRef(null);
  // 所选成品物料（用于带出物料类别/物料名称）
  const [selectedProduct, setSelectedProduct] = useState(null);
  // 主板装配：选择配件弹窗
  const [selectPartOpen, setSelectPartOpen] = useState(false);

  // 打开弹窗时重置表单与状态
  useEffect(() => {
    if (open) {
      assembleForm.resetFields();
      setAssembleScanInput('');
      setAssembleComponents([]);
      setProductBarcode(''); setProductBarcodeConfirmed(false);
      setProductBarcodeScanInput('');
      setSelectedProduct(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 切换装配类型时清空已添加零部件与成品条码（两种装配的物料来源不同，避免混用）
  useEffect(() => {
    setAssembleComponents([]);
    setProductBarcode(''); setProductBarcodeConfirmed(false);
    setProductBarcodeScanInput('');
    setAssembleScanInput('');
  }, [assembleType]);

  // 成品条码扫码
  const handleProductBarcodeScan = (e) => {
    if (e.key !== 'Enter' || !productBarcodeScanInput.trim()) return;
    const barcode = productBarcodeScanInput.trim();
    setProductBarcode(barcode);
    setProductBarcodeConfirmed(true);
    message.success('成品条码已确认：' + barcode);
    setProductBarcodeScanInput('');
    if (scanInputRef.current) scanInputRef.current.focus();
  };

  // 零部件条码扫码（演示模式：不校验物料库编码，输入任意内容回车即添加）
  const handleAssembleScan = (e) => {
    if (e.key !== 'Enter' || !assembleScanInput.trim()) return;
    const barcode = assembleScanInput.trim();
    setAssembleComponents([...assembleComponents, { id: genId('AC'), materialName: '未登记物料', materialCode: barcode, attribute: '', unit: '个', model: '-', manufacturer: '-', qty: 1, barcode, barcodes: [barcode] }]);
    message.success('已添加零部件：' + barcode);
    setAssembleScanInput(''); if (scanInputRef.current) scanInputRef.current.focus();
  };

  const removeAssembleComponent = (id) => setAssembleComponents(assembleComponents.filter(c => c.id !== id));

  // 主板装配：从物料库选择配件（购物车式，可调数量）
  const confirmSelectParts = (cart) => {
    if (cart.length === 0) { message.warning('请选择至少一个配件'); return; }
    const existIds = new Set(assembleComponents.map(i => i.id));
    const newItems = cart
      .filter(c => !existIds.has(c.materialId))
      .map(c => {
        const m = materialInfos.find(x => x.id === c.materialId);
        return m ? { id: m.id, materialId: m.id, materialName: m.name, materialCode: m.code, attribute: m.attribute, unit: m.unit || '个', model: m.model || '-', manufacturer: m.manufacturerShort || m.manufacturer || '-', qty: c.qty || 1 } : null;
      })
      .filter(Boolean);
    if (newItems.length === 0) { message.warning('所选配件已全部添加'); return; }
    setAssembleComponents([...assembleComponents, ...newItems]);
    setSelectPartOpen(false);
    message.success(`已添加 ${newItems.length} 个配件`);
  };

  // 组装完成后一并入库：推送至出入库办理（与装配库页面「推送出入库办理」按钮行为一致）
  const pushToIO = (record) => {
    const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
    const newOrderNo = genOrderNo();
    const ioQueue = getData('ioProcessQueue') || [];
    ioQueue.push({
      id: genId('IQ'), orderNo: newOrderNo, direction: '入库', type: '成品入库',
      source: '装配实施', quantity: 1,
      applicant: record.applicant || '装配人员',
      applyTime: now, status: '待处理',
      productName: record.productName, productBarcode: record.productBarcode,
      warehouseName: '',
      extra: {
        productName: record.productName,
        assembler: record.assembler, assemblyTime: record.assemblyTime,
        inspector: record.inspector, inspectTime: record.inspectTime,
        components: record.items || [],
      },
      items: (record.items || []).map(i => ({ ...i })),
    });
    setData('ioProcessQueue', ioQueue);
    // 装配库成品列表：原组装记录标记已转移，追加一条「入库中」记录（与装配库推送按钮一致）
    const list = getData('assemblyOutbounds') || [];
    setData('assemblyOutbounds', [
      ...list.map(r => r.orderNo === record.orderNo ? { ...r, transferred: true } : r),
      { orderNo: newOrderNo, direction: '入库', type: '成品入库', source: '装配实施', quantity: 1, materialQty: record.materialQty, productName: record.productName, productBarcode: record.productBarcode, deviceModel: record.deviceModel, assembleType: record.assembleType, applicant: record.applicant || '装配人员', assembler: record.assembler, assemblyTime: record.assemblyTime, inspector: record.inspector, inspectTime: record.inspectTime, status: '待处理', createTime: now, items: record.items || [] },
    ]);
  };

  const handleAssembleSubmit = (submit) => {
    assembleForm.validateFields().then(v => {
      if (assembleComponents.length === 0) { message.warning('请先添加零部件'); return; }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const totalQty = assembleComponents.reduce((sum, c) => sum + (c.qty || 0), 0);
      if (submit) {
        // 演示模式：不做装配部库存充足校验，直接组装入库
      }
      const newRecord = { orderNo: genOrderNo(), direction: '入库', type: '成品入库', assembleType: v.assembleType || '', deviceModel: v.deviceModel || '', productName: v.productName || '未命名产品', productBarcode: productBarcode || '', materialCode: selectedProduct?.code || '', assemblyQty: 1, materialQty: totalQty, applicant: '装配人员', assembler: v.assembler || '', assemblyTime: v.assemblyTime ? dayjs(v.assemblyTime).format('YYYY-MM-DD HH:mm:ss') : now, inspector: v.inspector || '', inspectTime: v.inspectTime ? dayjs(v.inspectTime).format('YYYY-MM-DD HH:mm:ss') : now, status: submit ? '已组装' : '草稿', createTime: now, items: assembleComponents, materialCategory: selectedProduct?.categoryName || '', materialName: selectedProduct?.name || '' };
      const list = getData('assemblyOutbounds') || [];
      setData('assemblyOutbounds', [...list, newRecord]);
      if (submit) {
        // 按零部件清单扣减装配部库存（写负向流水）
        const rows = [...assemblyStockRows];
        assembleComponents.forEach(c => rows.push({ orderNo: newRecord.orderNo + '-asm', materialCode: c.materialCode, materialName: c.materialName, qty: -(c.qty || 0) }));
        setData('assemblyStock', rows);
      }
      if (submit) {
        onCancel();
        // 组装完成后询问是否一并入库：确认后推送至出入库办理（入库中）
        Modal.confirm({
          title: '组装完成',
          content: `「${v.productName || '未命名产品'}」已组装完成，是否同步办理入库？（实物交回仓库则选是，反之选否）`,
          okText: '是，一并入库',
          cancelText: '暂不入库',
          onOk: () => { pushToIO(newRecord); message.success('已推送到出入库办理，等待仓管办理入库'); },
          onCancel: () => { message.success('组装完成，可在装配库页面推送入库'); },
        });
      } else {
        message.success('草稿已保存');
        onCancel();
      }
    });
  };

  return (
    <>
      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>组件装配</span>} open={open} onCancel={onCancel} width={1200} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        <Form form={assembleForm} layout="vertical">
          {/* 基本信息 */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #f0f0f0', color: '#333' }}>基本信息</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}><span style={{ color: 'red' }}>*</span> 装配类型</span>
                <Form.Item name="assembleType" rules={[{ required: true, message: '请选择装配类型' }]} style={{ marginBottom: 0, flex: 1 }}>
                  <Radio.Group>
                    <Radio value="主板装配">主板装配</Radio>
                    <Radio value="主控箱装配">主控箱装配</Radio>
                  </Radio.Group>
                </Form.Item>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}><span style={{ color: 'red' }}>*</span> 组件名称</span>
                <div style={{ flex: 1 }}>
                  <Form.Item name="productName" rules={[{ required: true, message: '请选择组件名称' }]} style={{ marginBottom: 4 }}>
                    <AutoComplete
                      placeholder="请搜索或选择组件名称"
                      options={materialInfos.filter(m => m.attribute === '成品').map(m => ({ value: m.name, label: `${m.name}（${m.code}）` }))}
                      filterOption={(input, option) => option.value.toLowerCase().includes(input.toLowerCase()) || option.label.toLowerCase().includes(input.toLowerCase())}
                      onChange={(val) => { const mat = materialInfos.find(m => m.attribute === '成品' && m.name === val); setSelectedProduct(mat || null); }}
                      allowClear
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                  <div style={{ fontSize: 12, color: '#999' }}>从物料信息中选择成品属性的物料</div>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>设备型号</span>
                <Form.Item name="deviceModel" style={{ marginBottom: 0, flex: 1 }}>
                  <Select placeholder="请选择设备型号" allowClear options={DEVICE_MODELS.map(m => ({ value: m }))} style={{ width: '100%' }} />
                </Form.Item>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>物料类别</span>
                <div style={{ flex: 1 }}>
                  <Input value={selectedProduct?.categoryName || ''} disabled placeholder="选择成品后自动带出" style={{ background: '#fafafa' }} />
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>组装人员</span>
                <Form.Item name="assembler" style={{ marginBottom: 0, flex: 1 }}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>组装时间</span>
                <Form.Item name="assemblyTime" initialValue={dayjs()} style={{ marginBottom: 0, flex: 1 }}>
                  <DatePicker showTime style={{ width: '100%' }} />
                </Form.Item>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>测试人员</span>
                <Form.Item name="inspector" style={{ marginBottom: 0, flex: 1 }}>
                  <Input placeholder="请输入" />
                </Form.Item>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>测试时间</span>
                <Form.Item name="inspectTime" initialValue={dayjs()} style={{ marginBottom: 0, flex: 1 }}>
                  <DatePicker showTime style={{ width: '100%' }} />
                </Form.Item>
              </div>
            </div>
          </div>
        </Form>
        {/* 左右并排：成品条码 + 零部件清单 */}
        <div style={{ display: 'flex', gap: 20, marginBottom: 20 }}>
          {/* 左侧：成品条码扫码（仅主控箱装配，主板装配无成品条码） */}
          {assembleType !== '主板装配' && (
          <div style={{ flex: '0 0 380px' }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #f0f0f0', color: '#333' }}>成品条码</div>
            <div style={{ padding: '14px 16px', background: '#f6ffed', borderRadius: 8, border: '2px solid #b7eb8f' }}>
              <Input
                ref={productBarcodeScanRef}
                value={productBarcodeScanInput}
                onChange={e => setProductBarcodeScanInput(e.target.value)}
                onKeyDown={handleProductBarcodeScan}
                placeholder="扫码枪扫描成品条码后按回车..."
                style={{ width: '100%', fontSize: 15, height: 42, textAlign: 'center' }}
                prefix={<ScanOutlined style={{ fontSize: 18 }} />}
                allowClear
              />
              <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                <Button type="primary" style={{ background: '#52c41a', borderColor: '#52c41a', flex: 1 }} onClick={() => {
                  const barcode = 'CP' + dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 1000).toString().padStart(3, '0');
                  setProductBarcode(barcode);
                  setProductBarcodeConfirmed(true);
                  message.success('成品条码已生成');
                }}>生成成品条码</Button>
              </div>
              {productBarcodeConfirmed && (
                <div style={{ marginTop: 10, padding: '8px 12px', background: '#fff', borderRadius: 6, border: '1px solid #d9d9d9', textAlign: 'center' }}>
                  <Tag color="success" icon={<CheckCircleOutlined />} style={{ fontSize: 12, marginBottom: 4 }}>已确认</Tag>
                  <div style={{ fontFamily: 'monospace', fontSize: 13, fontWeight: 500, color: '#333', wordBreak: 'break-all' }}>{productBarcode}</div>
                </div>
              )}
            </div>
          </div>
          )}
          {/* 右侧：零部件清单 */}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #f0f0f0', color: '#333' }}>零部件清单</div>
            {assembleType === '主板装配' ? (
              <div style={{ marginBottom: 12 }}>
                <Button type="primary" size="small" icon={<PlusOutlined />} onClick={() => setSelectPartOpen(true)}>选择配件</Button>
              </div>
            ) : (
            <div style={{ padding: '14px 16px', background: '#f0f5ff', borderRadius: 8, border: '1px solid #adc6ff', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Input ref={scanInputRef} value={assembleScanInput} onChange={e => setAssembleScanInput(e.target.value)} onKeyDown={handleAssembleScan} placeholder="扫描或输入任意编码后按回车（演示模式）" style={{ flex: 1, fontSize: 14, height: 38 }} prefix={<ScanOutlined style={{ fontSize: 18 }} />} allowClear />
              </div>
            </div>
            )}
            {assembleComponents.length > 0 ? (
              <Table size="small" pagination={false} dataSource={assembleComponents} rowKey="id" scroll={{ x: 600 }}
                columns={[
                  { title: '序号', width: 50, render: (_, __, i) => i + 1 },
                  { title: '条码编码', dataIndex: 'barcode', width: 150, render: v => v ? <span style={{ fontFamily: 'monospace' }}>{v}</span> : '-' },
                  { title: '物料名称', dataIndex: 'materialName', width: 110 },
                  { title: '物料编码', dataIndex: 'materialCode', width: 90 },
                  { title: '规格型号', dataIndex: 'model', width: 120 },
                  { title: '操作', width: 60, render: (_, r) => <Button type="link" size="small" danger onClick={() => removeAssembleComponent(r.id)}>移除</Button> },
                ]} />
            ) : <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>{assembleType === '主板装配' ? '请点击上方按钮选择配件添加' : '请扫描或输入零部件编码添加'}</div>}
          </div>
        </div>
        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={onCancel}>取消</Button>
          <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => handleAssembleSubmit(true)}>组装完成</Button>
        </div>
      </Modal>

      {/* 主板装配：选择配件弹窗（购物车式） */}
      <MaterialCartModal
        open={selectPartOpen}
        onCancel={() => setSelectPartOpen(false)}
        existing={assembleComponents.filter(i => i.materialId).map(i => ({ materialId: i.materialId, qty: i.qty || 1 }))}
        onConfirm={confirmSelectParts}
        title="选择配件"
      />
    </>
  );
}
