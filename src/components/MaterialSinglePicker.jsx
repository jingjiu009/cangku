// 单选物料选择弹窗（左侧分类 + 中间物料列表（含当前库存）+ 右侧已选清单）
import { useState, useEffect, useMemo } from 'react';
import { Modal, Input, Table, Button, Tree, Tag, message, Empty } from 'antd';
import { SearchOutlined, CheckOutlined, DeleteOutlined, FolderOutlined } from '@ant-design/icons';
import { getData } from '../data/mockData';
import { calcMaterialStock } from '../utils/stockUtils';

export default function MaterialSinglePicker({ open, onCancel, onConfirm, existing = [], title = '选择物料' }) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState(null);
  const [selectedId, setSelectedId] = useState('');

  const materialInfos = (getData('materialInfos') || []).filter(m => m.status === '启用');
  const categories = getData('materialCategories') || [];

  // 打开弹窗时初始化已选项（单选，只保留第一项）
  useEffect(() => {
    if (open) {
      setSelectedId(existing[0]?.materialId || '');
      setSearch('');
      setCatFilter(null);
    }
  }, [open]);

  // 分类树
  const categoryTree = useMemo(() => {
    const roots = categories.filter(c => !c.parentId);
    return roots.map(root => ({
      key: root.id,
      title: root.name,
      icon: <FolderOutlined />,
      children: categories.filter(c => c.parentId === root.id).map(ch => ({ key: ch.id, title: ch.name, icon: <FolderOutlined /> })),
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

  // 已选物料对象
  const selectedMat = materialInfos.find(m => m.id === selectedId) || null;

  // 单选：点击直接替换选中项
  const handleSelect = (mat) => {
    setSelectedId(mat.id);
    message.success(`已选择「${mat.name}」`);
  };

  const handleConfirm = () => {
    if (!selectedId) { message.warning('请先选择物料'); return; }
    onConfirm([{ materialId: selectedId, qty: 1 }]);
  };

  return (
    <Modal
      title={title}
      open={open}
      onCancel={onCancel}
      onOk={handleConfirm}
      okText="确认选择"
      cancelText="取消"
      width={1180}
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
            rowClassName={m => (m.id === selectedId ? 'single-picker-selected-row' : '')}
            columns={[
              { title: '物料编码', dataIndex: 'code', width: 80, ellipsis: true },
              { title: '物料名称', dataIndex: 'name', width: 130, ellipsis: true },
              { title: '规格型号', dataIndex: 'model', width: 110, ellipsis: true, render: v => v || '-' },
              { title: '生产厂家', dataIndex: 'manufacturerShort', width: 110, ellipsis: true, render: v => v || '-' },
              {
                title: '当前库存', dataIndex: 'code', width: 70, align: 'center',
                render: (code) => {
                  const stock = stockMap[code] ?? 0;
                  return <span style={{ fontWeight: 600, color: stock > 0 ? '#1677ff' : '#ff4d4f' }}>{stock}</span>;
                },
              },
              {
                title: '操作', width: 80, align: 'center',
                render: (_, m) => m.id === selectedId
                  ? <Tag color="success" icon={<CheckOutlined />} style={{ margin: 0 }}>已选择</Tag>
                  : <Button type="link" size="small" onClick={() => handleSelect(m)}>选择</Button>,
              },
            ]}
          />
        </div>

        {/* 右侧：已选清单（单选） */}
        <div style={{ width: 280, flexShrink: 0, borderLeft: '1px solid #f0f0f0', paddingLeft: 16 }}>
          <div style={{ fontWeight: 'bold', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ color: '#1677ff' }}>✔</span> 已选物料
          </div>
          {!selectedMat ? (
            <Empty description="尚未选择物料，请在列表中点击选择" image={Empty.PRESENTED_IMAGE_SIMPLE} style={{ marginTop: 40 }} />
          ) : (
            <div style={{ padding: '10px 12px', border: '1px solid #b7eb8f', borderRadius: 8, background: '#f6ffed' }}>
              <div style={{ fontSize: 13, color: '#999', fontFamily: 'monospace', marginBottom: 4 }}>{selectedMat.code}</div>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{selectedMat.name}</div>
              <div style={{ marginTop: 6, fontSize: 12, color: '#888' }}>
                规格：{selectedMat.model || '-'}　单位：{selectedMat.unit || '-'}
              </div>
              <Button size="small" type="text" danger icon={<DeleteOutlined />} style={{ marginTop: 6, paddingLeft: 0 }} onClick={() => setSelectedId('')}>
                清除选择
              </Button>
            </div>
          )}
        </div>
      </div>
      <style>{`.single-picker-selected-row td { background: #f6ffed !important; }`}</style>
    </Modal>
  );
}
