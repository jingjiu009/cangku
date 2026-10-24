import { useRef, useState } from 'react';
import { Modal, Button, QRCode, message } from 'antd';
import { PrinterOutlined, DownloadOutlined } from '@ant-design/icons';
import { toPng } from 'html-to-image';
import dayjs from 'dayjs';

/**
 * 电子合格证弹窗（出厂测试页「合格证」按钮打开）
 * 展示：《产品安装证明书》公文样式 —— 公司抬头 + 证书编号 + 证明正文 + 型号/产品编号 + 认可标准 + 检验标志 + 发证/终止日期 + 检验工程师 + 底部法律声明与联系方式 + 二维码（出厂单号）+「船管易」水印
 * 操作：打印（window.print + 打印样式隔离）、下载（toPng 导出 PNG）
 */
export default function CertificateModal({ open, onClose, record }) {
  const certRef = useRef(null);
  const [downloading, setDownloading] = useState(false);

  // 打印：注入打印样式，仅显示合格证区域，隐藏页面其他内容
  const handlePrint = () => {
    const styleId = 'cert-print-style';
    let styleEl = document.getElementById(styleId);
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = `
      @media print {
        body * { visibility: hidden !important; }
        .cert-print-area, .cert-print-area * { visibility: visible !important; }
        .cert-print-area {
          position: absolute !important;
          left: 0 !important; top: 0 !important;
          width: 100% !important;
          box-shadow: none !important;
          border: none !important;
        }
        .ant-modal-mask, .ant-modal-wrap, .ant-modal-close { display: none !important; }
        .ant-modal { position: static !important; margin: 0 !important; padding: 0 !important; }
        .ant-modal-content { box-shadow: none !important; border: none !important; background: transparent !important; }
        .ant-modal-body { padding: 0 !important; }
      }
    `;
    window.print();
  };

  // 下载：导出合格证区域为 PNG
  const handleDownload = async () => {
    if (!certRef.current) return;
    setDownloading(true);
    try {
      const dataUrl = await toPng(certRef.current, { pixelRatio: 2, backgroundColor: '#fff' });
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `产品安装证明书_${record?.vesselName || ''}.png`;
      a.click();
      message.success('合格证已下载');
    } catch (err) {
      console.error(err);
      message.error('下载失败，请重试');
    } finally {
      setDownloading(false);
    }
  };

  if (!record) return null;

  // 发证日期 = 出厂日期；终止日期 = 发证日期 + 1 年
  const issueDate = record.outDate || '';
  const expireDate = issueDate ? dayjs(issueDate).add(1, 'year').format('YYYY-MM-DD') : '';

  return (
    <Modal
      title={<span style={{ fontSize: 16, fontWeight: 600 }}>产品安装证明书</span>}
      open={open}
      onCancel={onClose}
      width={820}
      footer={
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <Button icon={<PrinterOutlined />} onClick={handlePrint}>打印</Button>
          <Button type="primary" icon={<DownloadOutlined />} loading={downloading} onClick={handleDownload}>下载</Button>
        </div>
      }
      styles={{ body: { padding: '24px' } }}
    >
      {/* 证明书主体（打印/下载区域）——《产品安装证明书》公文样式 */}
      <div
        ref={certRef}
        className="cert-print-area"
        style={{
          position: 'relative',
          overflow: 'hidden',
          border: '1px solid #e6d3bd',
          borderRadius: 4,
          padding: '40px 48px 28px',
          background: 'linear-gradient(180deg, #fdf6ee 0%, #fbf0e4 100%)',
          fontFamily: 'SimSun, "宋体", serif',
          color: '#1a1a1a',
          lineHeight: 1.9,
        }}
      >
        {/* 水印：船管易 */}
        <div style={{ position: 'absolute', left: '50%', top: '56%', transform: 'translate(-50%, -50%)', fontSize: 120, fontWeight: 700, color: 'rgba(192,57,43,0.06)', letterSpacing: 16, whiteSpace: 'nowrap', pointerEvents: 'none' }}>船管易</div>

        {/* 抬头：公司名 + 副标题 */}
        <div style={{ textAlign: 'center', position: 'relative' }}>
          <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: 2 }}>广州市航易信息科技有限公司</div>
          <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: 10, marginTop: 10 }}>产品安装证明书</div>
        </div>

        {/* 证书编号（固定值） */}
        <div style={{ fontSize: 15, marginTop: 14, position: 'relative' }}>证书编号：HYCBZKJXX20251210001</div>

        {/* 正文 */}
        <div style={{ marginTop: 18, fontSize: 16, position: 'relative' }}>
          <div style={{ textIndent: '2em' }}>
            兹证明船舶 <u style={{ padding: '0 10px' }}>{record.vesselName || '＿＿＿＿'}</u> 完成安装了广州市航易信息科技有限公司的船舶智能监控系统，产品经本单位检验，符合本证书注明标准的要求。
          </div>
          <div style={{ marginTop: 8 }}>系统已经入网“船管易”平台。</div>

          <div style={{ marginTop: 22 }}>发证单位：广州市航易信息科技有限公司</div>
          <div style={{ borderBottom: '1px solid #999', width: 240, marginLeft: 88 }} />

          {/* 型号 / 产品编号（左右两栏，固定值） */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 22 }}>
            <span>监控报警系统型号：B-A6L</span>
            <span>产品编号：670075724480</span>
          </div>

          {/* 产品检验标志 */}
          <div style={{ marginTop: 22 }}>
            <div>产品检验标志：</div>
            <div style={{ marginTop: 6 }}>位置在：<u style={{ padding: '0 10px' }}>产品铭牌上</u></div>
          </div>

          {/* 发证日期 / 终止日期 */}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 26 }}>
            <span>发证日期：{issueDate || '＿＿＿＿'}</span>
            <span>终止日期：{expireDate || '＿＿＿＿'}</span>
          </div>

          {/* 检验工程师（=测试人） */}
          <div style={{ textAlign: 'right', marginTop: 16 }}>检验工程师：{record.tester || '＿＿＿'}</div>
        </div>

        {/* 底部：法律声明 + 联系方式 + 二维码 */}
        <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end', marginTop: 28, position: 'relative' }}>
          <div style={{ flex: 1, fontSize: 12, color: '#595959', lineHeight: 1.85 }}>
            <div style={{ textIndent: '2em', marginBottom: 8 }}>
              本证书根据广东海事局认可的有关规范和规定签发。当本证书包括多页纸张时，则所有的证书页为一个整体，必须同时使用，任何摘录和节选内容无效，复印件无效。每页证书均须由广州市航易信息科技有限公司盖章方可有效。有关各方对所持证书的真实性有疑问时，可向广州市航易信息科技有限公司咨询。
            </div>
            <div>广州市航易信息科技有限公司地址：广州市黄埔大道163号富星商贸大厦东塔15楼L单元</div>
            <div>平台网址：www.ship-gps.com</div>
            <div>技术支持热线：400 990 3618</div>
            <div>技术支持E-mail：272903152@qq.com</div>
          </div>
          <div style={{ flexShrink: 0, textAlign: 'center' }}>
            <QRCode value={record.outNo || ''} size={92} bordered={false} />
            <div style={{ fontSize: 11, color: '#8c8c8c', marginTop: 4 }}>船管易公众号</div>
          </div>
        </div>
      </div>
    </Modal>
  );
}
