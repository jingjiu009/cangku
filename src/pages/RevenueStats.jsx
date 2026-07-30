import { useState } from 'react';
import { Table, Card, Modal, Button } from 'antd';
import { getData } from '../data/mockData';

export default function RevenueStats() {
  const salesList = getData('salesOutbounds') || [];

  // 按实施单号汇总
  const revenueData = (() => {
    const map = {};
    for (const r of salesList) {
      const key = r.implementNo;
      if (!map[key]) {
        map[key] = {
          implementNo: key,
          salesperson: r.salesperson,
          customer: r.customer,
          implementAmount: 0,
          invoiceAmount: 0,
          collectionAmount: 0,
          equipmentCost: 0,
          installCost: 0,
          materialCost: 0,
          travelCost: 0,
          details: [],
        };
      }
      const item = map[key];
      item.implementAmount += r.actualPrice || 0;
      item.equipmentCost += r.equipmentCost || 0;
      item.installCost += r.installCost || 0;
      item.materialCost += r.materialCost || 0;
      item.travelCost += r.travelCost || 0;
      item.details.push(r);
    }
    return Object.values(map);
  })();

  // 查看明细弹窗
  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [currentDetails, setCurrentDetails] = useState([]);
  const [currentImplementNo, setCurrentImplementNo] = useState('');

  const openDetail = (record) => {
    setCurrentImplementNo(record.implementNo);
    setCurrentDetails(record.details);
    setDetailModalOpen(true);
  };

  const detailColumns = [
    { title: '出库时间', dataIndex: 'outboundTime', width: 150 },
    { title: '出库单号', dataIndex: 'outboundNo', width: 160 },
    { title: '产品唯一编码', dataIndex: 'productCode', width: 130 },
    { title: '出库数量', dataIndex: 'quantity', width: 80, align: 'center' },
    { title: '产品版本', dataIndex: 'productVersion', width: 130 },
    { title: '产品类别', dataIndex: 'productCategory', width: 120 },
    { title: '船舶名称', dataIndex: 'vesselName', width: 100 },
    { title: '实际售价', dataIndex: 'actualPrice', width: 100, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '设备成本', dataIndex: 'equipmentCost', width: 100, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '安装成本', dataIndex: 'installCost', width: 100, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '耗材成本', dataIndex: 'materialCost', width: 100, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '差旅成本', dataIndex: 'travelCost', width: 100, align: 'right', render: v => v ? `¥${v}` : '-' },
  ];

  const columns = [
    { title: '月份', width: 80, render: () => '-' },
    { title: '实施单号', dataIndex: 'implementNo', width: 140 },
    { title: '实施单金额', dataIndex: 'implementAmount', width: 110, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '开票金额', width: 100, align: 'right', render: () => <span style={{ color: '#bbb' }}>-</span> },
    { title: '回款金额', width: 100, align: 'right', render: () => <span style={{ color: '#bbb' }}>-</span> },
    { title: '设备出库成本', dataIndex: 'equipmentCost', width: 110, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '安装成本', dataIndex: 'installCost', width: 90, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '耗材成本', dataIndex: 'materialCost', width: 90, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '差旅成本', dataIndex: 'travelCost', width: 90, align: 'right', render: v => v ? `¥${v}` : '-' },
    { title: '业务员', dataIndex: 'salesperson', width: 80 },
    { title: '客户单位', dataIndex: 'customer', width: 100 },
    {
      title: '操作', width: 80,
      render: (_, record) => (
        <Button type="link" size="small" onClick={() => openDetail(record)}>查看明细</Button>
      ),
    },
  ];

  return (
    <Card>
      <Table columns={columns} dataSource={revenueData} rowKey="implementNo" pagination={false} scroll={{ x: 1300 }} />

      {/* 明细弹窗 */}
      <Modal
        title={`实施单明细 - ${currentImplementNo}`}
        open={detailModalOpen}
        onCancel={() => setDetailModalOpen(false)}
        footer={null}
        width={900}
      >
        <Table columns={detailColumns} dataSource={currentDetails} rowKey="id" pagination={false} size="small" scroll={{ x: 1200 }} />
      </Modal>
    </Card>
  );
}
