import { useState, useRef, useEffect } from 'react';
import { Modal, Form, Input, DatePicker, AutoComplete, Cascader, Table, Button, Tag, message } from 'antd';
import { ScanOutlined, CheckCircleOutlined } from '@ant-design/icons';
import { getData, setData, genId } from '../data/mockData';
import dayjs from 'dayjs';

/**
 * 成品装配弹窗（由「部门库存」页面打开）
 * 原为装配库页面的成品装配功能：成品条码 + 零部件条码双扫码组装。
 * 组装完成后写入 assemblyOutbounds（方向=入库，类型=成品入库），
 * 并同步扣减装配部库存（assemblyStock）。
 */
export default function ProductAssembleModal({ open, onCancel }) {
  const materialInfos = getData('materialInfos') || [];
  // 产品分类（一级=产品类别，二级=产品版本），供成品类别选择
  const productCats = getData('productCategories') || [];
  const productCatOptions = productCats.filter(c => !c.parentId).map(root => ({
    value: root.name,
    label: root.name,
    children: productCats.filter(c => c.parentId === root.id).map(ch => ({ value: ch.name, label: ch.name })),
  }));

  // 装配部库存实时计算（装配领用入账 - 已装配成品消耗），用于组装库存校验
  const assemblyStockRows = [];
  const outs = getData('assemblyOutbounds') || [];
  outs.filter(r => r.direction === '出库' && r.type === '装配领用出库' && r.status === '已处理')
    .forEach(r => (r.items || []).forEach(i => assemblyStockRows.push({ orderNo: r.orderNo, materialCode: i.materialCode, materialName: i.materialName, qty: i.outboundQty || i.qty || 0 })));
  outs.filter(r => r.direction === '入库' && r.type === '成品入库' && r.status !== '草稿')
    .forEach(r => (r.items || []).forEach(i => assemblyStockRows.push({ orderNo: r.orderNo + '-asm', materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
  // 已提交的物料退库（非草稿）→ 扣减（提交即减少部门库存）
  outs.filter(r => r.direction === '入库' && r.type === '物料退库' && r.status !== '草稿')
    .forEach(r => (r.items || []).forEach(i => assemblyStockRows.push({ orderNo: r.orderNo + '-tk', materialCode: i.materialCode, materialName: i.materialName, qty: -(i.qty || 0) })));
  const assemblyStockMap = {};
  assemblyStockRows.forEach(r => { assemblyStockMap[r.materialCode] = (assemblyStockMap[r.materialCode] || 0) + (r.qty || 0); });

  const genOrderNo = () => dayjs().format('YYYYMMDDHHmmss') + Math.floor(Math.random() * 10000).toString().padStart(4, '0');

  const [assembleForm] = Form.useForm();
  const [assembleComponents, setAssembleComponents] = useState([]);
  const [assembleScanInput, setAssembleScanInput] = useState('');
  const [assembleScanLogs, setAssembleScanLogs] = useState([]);
  const scanInputRef = useRef(null);
  const [productBarcode, setProductBarcode] = useState('');
  const [productBarcodeConfirmed, setProductBarcodeConfirmed] = useState(false);
  const [productBarcodeScanInput, setProductBarcodeScanInput] = useState('');
  const productBarcodeScanRef = useRef(null);
  // 所选成品物料（用于带出物料类别/物料名称）
  const [selectedProduct, setSelectedProduct] = useState(null);

  // 打开弹窗时重置表单与状态
  useEffect(() => {
    if (open) {
      assembleForm.resetFields();
      setAssembleScanInput(''); setAssembleScanLogs([]);
      setAssembleComponents([]);
      setProductBarcode(''); setProductBarcodeConfirmed(false);
      setProductBarcodeScanInput('');
      setSelectedProduct(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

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

  const extractMaterialCode = (barcode) => { const match = barcode.match(/^(.+?)(\d{6})$/); return match ? match[1] : barcode; };

  // 零部件条码扫码
  const handleAssembleScan = (e) => {
    if (e.key !== 'Enter' || !assembleScanInput.trim()) return;
    const barcode = assembleScanInput.trim();
    const materialCode = extractMaterialCode(barcode);
    const mat = materialInfos.find(m => m.code === materialCode);
    if (!mat) {
      message.error('未找到该物料编码：' + materialCode);
      setAssembleScanLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, status: 'error', msg: '未找到物料' }]);
    } else {
      setAssembleComponents([...assembleComponents, { id: genId('AC'), materialName: mat.name, materialCode: mat.code, attribute: mat.attribute, unit: mat.unit || '个', model: mat.model || '-', manufacturer: mat.manufacturerShort || mat.manufacturer || '-', qty: 1, barcode, barcodes: [barcode] }]);
      message.success(`已添加：${mat.name}`);
      setAssembleScanLogs(prev => [...prev, { id: Date.now(), barcode, materialCode, materialName: mat.name, status: 'success', msg: '匹配成功' }]);
    }
    setAssembleScanInput(''); if (scanInputRef.current) scanInputRef.current.focus();
  };

  const removeAssembleComponent = (id) => setAssembleComponents(assembleComponents.filter(c => c.id !== id));

  const handleAssembleSubmit = (submit) => {
    assembleForm.validateFields().then(v => {
      if (assembleComponents.length === 0) { message.warning('请先添加零部件'); return; }
      const now = dayjs().format('YYYY-MM-DD HH:mm:ss');
      const totalQty = assembleComponents.reduce((sum, c) => sum + (c.qty || 0), 0);
      if (submit) {
        // 组装完成：校验装配部库存是否充足
        const lack = assembleComponents.filter(c => (assemblyStockMap[c.materialCode] || 0) < (c.qty || 0));
        if (lack.length > 0) {
          message.error(`装配部库存不足：${lack.map(c => c.materialName || c.materialCode).join('、')}，请先在部门库存中领用物料`);
          return;
        }
      }
      const newRecord = { orderNo: genOrderNo(), direction: '入库', type: '成品入库', productName: v.productName || '未命名产品', productBarcode: productBarcode || '', materialCode: selectedProduct?.code || '', productCategory: Array.isArray(v.productCategory) ? v.productCategory.join('/') : (v.productCategory || ''), assemblyQty: 1, materialQty: totalQty, applicant: '装配人员', assembler: v.assembler || '', assemblyTime: v.assemblyTime ? dayjs(v.assemblyTime).format('YYYY-MM-DD HH:mm:ss') : now, inspector: v.inspector || '', inspectTime: v.inspectTime ? dayjs(v.inspectTime).format('YYYY-MM-DD HH:mm:ss') : now, status: submit ? '已组装' : '草稿', createTime: now, items: assembleComponents, materialCategory: selectedProduct?.categoryName || '', materialName: selectedProduct?.name || '' };
      const list = getData('assemblyOutbounds') || [];
      setData('assemblyOutbounds', [...list, newRecord]);
      if (submit) {
        // 按零部件清单扣减装配部库存（写负向流水）
        const rows = [...assemblyStockRows];
        assembleComponents.forEach(c => rows.push({ orderNo: newRecord.orderNo + '-asm', materialCode: c.materialCode, materialName: c.materialName, qty: -(c.qty || 0) }));
        setData('assemblyStock', rows);
      }
      message.success(submit ? '组装完成，成品已入库' : '草稿已保存'); onCancel();
    });
  };

  return (
    <>
      <Modal title={<span style={{ fontSize: 16, fontWeight: 600 }}>成品装配</span>} open={open} onCancel={onCancel} width={1200} footer={null} styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}>
        <Form form={assembleForm} layout="vertical">
          {/* 基本信息 */}
          <div style={{ marginBottom: 20 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #f0f0f0', color: '#333' }}>基本信息</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px 24px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}><span style={{ color: 'red' }}>*</span> 成品名称</span>
                <div style={{ flex: 1 }}>
                  <Form.Item name="productName" rules={[{ required: true, message: '请选择成品名称' }]} style={{ marginBottom: 4 }}>
                    <AutoComplete
                      placeholder="请搜索或选择成品名称"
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
                <span style={{ minWidth: 72, textAlign: 'right', color: '#555' }}>产品类别</span>
                <div style={{ flex: 1 }}>
                  <Form.Item name="productCategory" style={{ marginBottom: 0 }}>
                    <Cascader
                      options={productCatOptions}
                      placeholder="请选择产品类别（一级+二级）"
                      allowClear
                      style={{ width: '100%' }}
                    />
                  </Form.Item>
                </div>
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
          {/* 左侧：成品条码扫码 */}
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
          {/* 右侧：零部件清单 */}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, paddingBottom: 8, borderBottom: '1px solid #f0f0f0', color: '#333' }}>零部件清单</div>
            <div style={{ padding: '14px 16px', background: '#f0f5ff', borderRadius: 8, border: '1px solid #adc6ff', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <Input ref={scanInputRef} value={assembleScanInput} onChange={e => setAssembleScanInput(e.target.value)} onKeyDown={handleAssembleScan} placeholder="扫码枪扫描零部件条码后按回车..." style={{ flex: 1, fontSize: 14, height: 38 }} prefix={<ScanOutlined style={{ fontSize: 18 }} />} allowClear />
              </div>
              {assembleScanLogs.length > 0 && (
                <div style={{ marginTop: 8, maxHeight: 60, overflowY: 'auto', fontSize: 12 }}>
                  {assembleScanLogs.slice(-3).reverse().map(log => (
                    <div key={log.id} style={{ padding: '2px 0', color: log.status === 'success' ? '#52c41a' : '#ff4d4f' }}>
                      {log.status === 'success' ? '✅' : '❌'} {log.materialName || log.materialCode} - {log.msg}
                      <span style={{ color: '#999', marginLeft: 8 }}>{log.barcode}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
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
            ) : <div style={{ textAlign: 'center', padding: 24, color: '#bbb', border: '1px dashed #d9d9d9', borderRadius: 6 }}>请通过扫码或手动选料添加零部件</div>}
          </div>
        </div>
        {/* 底部按钮 */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, paddingTop: 16, borderTop: '1px solid #f0f0f0' }}>
          <Button onClick={onCancel}>取消</Button>
          <Button type="primary" icon={<CheckCircleOutlined />} onClick={() => handleAssembleSubmit(true)}>组装完成</Button>
        </div>
      </Modal>
    </>
  );
}
