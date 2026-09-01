// 购物车式物料选择弹窗（电商风格）
// 左侧分类 + 中间物料列表（含当前库存）+ 右侧购物车（数量/移除/合计）
import { useState, useEffect, useMemo } from 'react';
import { Modal, Input, Table, Button, Tree, InputNumber, Empty, Tag, message } from 'antd';
import { SearchOutlined, PlusOutlined, DeleteOutlined, ShoppingCartOutlined, FolderOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';
import { calcMaterialStock } from '../utils/stockUtils';

export default function MaterialCartModal({ open, onCancel, onConfirm, existing = [], title = '选择物料', hideStock = false, hideQty = false }) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState(null);
  const [cart, setCart] = useState([]);

  const materialInfos = (getData('materialInfos') || []).filter(m => m.status === '启用');
  const categories = getData('materialCategories') || [];

  // 打开弹窗时初始化购物车（沿用已选内容）
  useEffect(() => {
    if (open) {
      setCart(existing.map(e => ({ materialId: e.materialId, qty: e.qty || 1 })));
      setSearch('');
      setCatFilter(null);
    }
  }, [open]);

  // 分类树（按物料分类表维护的排序号 sort 排序）
  const categoryTree = useMemo(() => {
    const bySort = (a, b) => (a.sort ?? 0) - (b.sort ?? 0);
    const roots = categories.filter(c => !c.parentId).sort(bySort);
    return roots.map(root => ({
      key: root.id,
      title: root.name,
      icon: <FolderOutlined />,
      children: categories.filter(c => c.parentId === root.id).sort(bySort).map(ch => ({ key: ch.id, title: ch.name, icon: <FolderOutlined /> })),
    }));
  }, [categories]);

  // 库存映射（materialCode → 库存）
  const stockMap = useMemo(() => {
    const map = {};
    materialInfos.forEach(m => { map[m.code] = calcMaterialStock(m, materialInfos); });
    return map;
  }, [materialInfos]);

  // 过滤物料列表
  const filtered = materialInfos.filter(m => {
    const matchSearch = !search || m.name.includes(search) || m.code?.includes(search);
    const matchCat = !catFilter || m.categoryName === categories.find(c => c.id === catFilter)?.name;
    return matchSearch && matchCat;
  });

  const cartIds = new Set(cart.map(i => i.materialId));

  // 加入购物车（已存在则数量 +1；不显示数量时只提示已存在）
  const addToCart = (mat) => {
    const exist = cart.find(i => i.materialId === mat.id);
    if (exist) {
      if (hideQty) { message.info(`「${mat.name}」已在购物车`); return; }
      setCart(cart.map(i => i.materialId === mat.id ? { ...i, qty: i.qty + 1 } : i));
      message.success(`「${mat.name}」数量 +1（当前 ${exist.qty + 1}）`);
    } else {
      setCart([...cart, { materialId: mat.id, qty: 1 }]);
      message.success(`「${mat.name}」已加入购物车`);
    }
  };

  const updateQty = (materialId, qty) => setCart(cart.map(i => i.materialId === materialId ? { ...i, qty: (qty && qty > 0) ? qty : 1 } : i));
  const removeItem = (materialId) => setCart(cart.filter(i => i.materialId !== materialId));

  // 勾选变更（含表头全选）：只做增量处理，防止筛选/翻页时清空之前已选物料
  // 新增勾选 → 加入清单（数量 1）；仅当用户在当前可见行中取消勾选 → 才从清单移除
  const onSelectionChange = (keys) => {
    const keySet = new Set(keys);
    const visibleIds = new Set(filtered.map(m => m.id));
    const next = cart.filter(i => !(visibleIds.has(i.materialId) && !keySet.has(i.materialId)));
    keys.forEach(k => {
      if (!next.some(i => i.materialId === k)) {
        next.push({ materialId: k, qty: 1 });
      }
    });
    setCart(next);
  };

  const cartRows = cart.map(c => {
    const mat = materialInfos.find(m => m.id === c.materialId) || {};
    return { ...c, mat };
  });
  const totalQty = cart.reduce((s, i) => s + (i.qty || 0), 0);

  const handleConfirm = () => {
    if (cart.length === 0) { message.warning('请先选择物料'); return; }
    onConfirm(cart);
  };

  // antd 6：普通 Modal 默认 zIndex = zIndexPopupBase(1000) + 容器偏移(100) = 1100，
  // 必须再高 100（1200）才能盖住从任何弹窗内打开的父弹窗
  return (
    <Modal
      title={title}
      open={open}
      onCancel={onCancel}
      onOk={handleConfirm}
      okText="确认添加"
      cancelText="取消"
      width={1180}
      zIndex={1200}
      styles={{ body: { maxHeight: '78vh', overflowY: 'auto', padding: '8px 16px' } }}
    >
      <div style={{ display: 'flex', gap: 16 }}>
        {/* 左侧：物料分类 */}
        <div style={{ width: 170, flexShrink: 0, borderRight: '1px solid #f0f0f0', paddingRight: 12 }}>
          <div style={{ fontWeight: 'bold', marginBottom: 8 }}>物料分类</div>
          <Tree
            treeData={categoryTree}
            selectedKeys={catFilter ? [catFilter] : []}
            onSelect={(keys) => setCatFilter(keys[0] || null)}
            defaultExpandAll
          />
        </div>

        {/* 中间：物料列表（含当前库存） */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <Input
            placeholder="搜索物料名称/编码"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{ width: 240, marginBottom: 12 }}
            allowClear
            prefix={<SearchOutlined style={{ color: '#bbb' }} />}
          />
          <Table
            size="small"
            rowKey="id"
            dataSource={filtered}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            scroll={{ y: 500 }}
            rowSelection={{
              selectedRowKeys: cart.map(i => i.materialId),
              onChange: onSelectionChange,
            }}
            columns={[
              { title: '物料编码', dataIndex: 'code', width: 80 },
              { title: '物料名称', dataIndex: 'name', width: 130, ellipsis: true },
              { title: '规格型号', dataIndex: 'model', width: 110, ellipsis: true, render: v => v || '-' },
              { title: '生产厂家', dataIndex: 'manufacturerShort', width: 110, ellipsis: true, render: v => v || '-' },
              ...(hideStock ? [] : [{
                title: '当前库存', dataIndex: 'code', width: 70, align: 'center',
                render: (code) => {
                  const stock = stockMap[code] ?? 0;
                  return <span style={{ fontWeight: 600, color: stock > 0 ? '#1677ff' : '#ff4d4f' }}>{stock}</span>;
                },
              }]),
              {
                title: '操作', width: 70, align: 'center',
                render: (_, m) => cartIds.has(m.id)
                  ? <Tag color="success" style={{ margin: 0 }}>已添加</Tag>
                  : <Button type="link" size="small" icon={<PlusOutlined />} onClick={() => addToCart(m)}>加入</Button>,
              },
            ]}
          />
        </div>

        {/* 右侧：购物车 */}
        <div style={{ width: 280, flexShrink: 0, borderLeft: '1px solid #f0f0f0', paddingLeft: 16 }}>
          <div style={{ fontWeight: 'bold', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <ShoppingCartOutlined style={{ color: '#fa8c16' }} /> 已选清单
            <span style={{ color: '#999', fontWeight: 400, fontSize: 12 }}>（共 {hideQty ? cart.length : totalQty} {hideQty ? '种' : '件'}）</span>
          </div>
          {cartRows.length === 0 ? (
            <Empty description="购物车为空，请从左侧加入物料" image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ marginTop: 40 }} />
          ) : (
            <div style={{ maxHeight: 500, overflowY: 'auto' }}>
              {cartRows.map(c => (
                <div key={c.materialId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderBottom: '1px solid #f5f5f5' }}>
                  <div style={{ flex: 1, minWidth: 0, fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    <span style={{ color: '#999', marginRight: 4, fontFamily: 'monospace' }}>{c.mat.code || ''}</span>
                    <span style={{ fontWeight: 500 }}>{c.mat.name || '-'}</span>
                  </div>
                  {!hideQty && <InputNumber size="small" min={1} max={999} value={c.qty} onChange={v => updateQty(c.materialId, v)} style={{ width: 70 }} />}
                  <Button type="text" size="small" danger icon={<DeleteOutlined />} onClick={() => removeItem(c.materialId)} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
