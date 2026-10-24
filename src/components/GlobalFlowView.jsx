import { useRef, useState, useEffect } from 'react';
import { Button, Tooltip, Tag, Space, message } from 'antd';
import {
  PlusOutlined, MinusOutlined, FullscreenOutlined,
  DownloadOutlined, CompressOutlined, ReloadOutlined,
} from '@ant-design/icons';
import { toPng } from 'html-to-image';
import { FLOW_LANES } from '../data/globalFlow';
import { ROLES } from '../data/manuals';

const roleOf = (key) => FLOW_ROLES[key] || ROLES.find((r) => r.key === key);

// 售后流程专用角色（仅用于全局流程图泳道，不进入手册角色列表）
const FLOW_ROLES = {
  'customer-service': { key: 'customer-service', name: '客服', color: '#2f54eb' },
  'service-supervisor': { key: 'service-supervisor', name: '客服主管', color: '#722ed1' },
  'engineer': { key: 'engineer', name: '工程部', color: '#fa8c16' },
  'repair-team': { key: 'repair-team', name: '施工队', color: '#eb2f96' },
};

/* ============ 布局常量（泳道图：列=角色，行=流程环节，纵向滚动查看） ============ */
const ROLE_ORDER = ['purchaser', 'approver', 'assembler', 'sales', 'keeper', 'customer-service', 'service-supervisor', 'engineer', 'repair-team']; // 角色列顺序
const TITLE_H = 56;        // 顶部标题区
const ROLE_HEAD_H = 46;    // 角色列表头
const HEAD_H = 34;         // 流程分区头
const ROW_H = 46;          // 环节行高
const ARROW_H = 24;        // 行间箭头区
const ROW_STEP = ROW_H + ARROW_H;
const ROLE_W = 118;        // 环节标签列宽
const COL_W = 128;         // 角色列宽
const ARROW_W = 22;        // 列间箭头区宽

// 展平所有环节（全局顺序）
const ALL_NODES = [];
FLOW_LANES.forEach((lane) => {
  lane.nodes.forEach((n) => {
    ALL_NODES.push({ ...n, laneKey: lane.key, laneColor: lane.color, laneName: lane.name, laneDesc: lane.desc, idx: ALL_NODES.length });
  });
});

// 各流程分区信息
const LANE_INFO = [];
{
  let cursor = 0;
  FLOW_LANES.forEach((lane) => {
    LANE_INFO.push({ key: lane.key, name: lane.name, color: lane.color, desc: lane.desc, start: cursor, count: lane.nodes.length });
    cursor += lane.nodes.length;
  });
}

const totalW = ROLE_W + ROLE_ORDER.length * COL_W + (ROLE_ORDER.length - 1) * ARROW_W;
const totalH = TITLE_H + ROLE_HEAD_H + LANE_INFO.length * HEAD_H + ALL_NODES.length * ROW_STEP;

const xOfCol = (c) => ROLE_W + c * (COL_W + ARROW_W);
const yOfNode = (k) => {
  const li = LANE_INFO.findIndex((l) => k >= l.start && k < l.start + l.count);
  return TITLE_H + ROLE_HEAD_H + li * HEAD_H + k * ROW_STEP;
};

// 环节间箭头（相邻环节：同列=直线，跨列=折线）
const ARROWS = [];
ALL_NODES.forEach((n, k) => {
  if (k >= ALL_NODES.length - 1) return;
  const next = ALL_NODES[k + 1];
  if (n.laneKey !== next.laneKey) return; // 跨流程不连线
  const x1 = xOfCol(ROLE_ORDER.indexOf(n.role)) + COL_W / 2;
  const x2 = xOfCol(ROLE_ORDER.indexOf(next.role)) + COL_W / 2;
  const y1 = yOfNode(n.idx) + ROW_H - 2;
  const y2 = yOfNode(next.idx) + 2;
  const ymid = yOfNode(n.idx) + ROW_H + ARROW_H / 2;
  ARROWS.push({ x1, y1, x2, y2, ymid, cross: n.role !== next.role, color: n.laneColor });
});

/* ================= 组件 ================= */
export default function GlobalFlowView({ currentRole = 'admin', fullscreen = false, onFullscreen }) {
  const scrollRef = useRef(null);
  const canvasRef = useRef(null);
  const [scale, setScale] = useState(1);
  const [exporting, setExporting] = useState(false);

  // 滚轮缩放（Ctrl+滚轮）
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onWheel = (e) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setScale((s) => Math.min(1.6, Math.max(0.5, +(s - e.deltaY * 0.001).toFixed(2))));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // 拖动画布
  const dragState = useRef(null);
  const onMouseDown = (e) => {
    dragState.current = { x: e.clientX, y: e.clientY, sl: scrollRef.current.scrollLeft, st: scrollRef.current.scrollTop };
  };
  const onMouseMove = (e) => {
    if (!dragState.current) return;
    const dx = e.clientX - dragState.current.x;
    const dy = e.clientY - dragState.current.y;
    scrollRef.current.scrollLeft = dragState.current.sl - dx;
    scrollRef.current.scrollTop = dragState.current.st - dy;
  };
  const onMouseUp = () => { dragState.current = null; };

  // 导出 PNG
  const exportImage = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setExporting(true);
    try {
      const prevTransform = canvas.style.transform;
      canvas.style.transform = 'none';
      const dataUrl = await toPng(canvas, { pixelRatio: 2, backgroundColor: '#fff' });
      canvas.style.transform = prevTransform;
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `全局业务流程图_${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
      message.success('流程图已导出');
    } catch (err) {
      console.error(err);
      message.error('导出失败，请重试');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* 工具栏 */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 16px', borderBottom: '1px solid #f0f0f0', flexShrink: 0 }}>
        <Space size={4} wrap>
          {FLOW_LANES.map((l) => (
            <Tag key={l.key} color={l.color} style={{ marginRight: 4 }}>{l.name}</Tag>
          ))}
          <span style={{ fontSize: 12, color: '#999', marginLeft: 8 }}>★ = 当前角色负责的环节</span>
        </Space>
        <Space size={4}>
          <Tooltip title="缩小">
            <Button size="small" icon={<MinusOutlined />} onClick={() => setScale((s) => Math.max(0.5, +(s - 0.1).toFixed(2)))} />
          </Tooltip>
          <span style={{ fontSize: 12, color: '#666', width: 40, textAlign: 'center' }}>{Math.round(scale * 100)}%</span>
          <Tooltip title="放大">
            <Button size="small" icon={<PlusOutlined />} onClick={() => setScale((s) => Math.min(1.6, +(s + 0.1).toFixed(2)))} />
          </Tooltip>
          <Tooltip title="重置缩放">
            <Button size="small" icon={<ReloadOutlined />} onClick={() => setScale(1)} />
          </Tooltip>
          <Tooltip title="按住画布拖动 / Ctrl+滚轮缩放 / 滚轮上下浏览">
            <Button size="small" icon={<CompressOutlined />} />
          </Tooltip>
          <Button size="small" icon={<DownloadOutlined />} loading={exporting} onClick={exportImage}>
            导出图片
          </Button>
          {!fullscreen && (
            <Button size="small" icon={<FullscreenOutlined />} onClick={() => onFullscreen?.()}>
              全屏查看
            </Button>
          )}
        </Space>
      </div>

      {/* 画布区 */}
      <div
        ref={scrollRef}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
        style={{ flex: 1, overflow: 'auto', background: '#f5f5f5', cursor: 'grab', padding: 16 }}
      >
        <div
          ref={canvasRef}
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            width: totalW,
            height: totalH,
            position: 'relative',
            background: '#fff',
            borderRadius: 10,
            boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
            overflow: 'hidden',
          }}
        >
          {/* 标题区 */}
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: TITLE_H, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 20px', background: '#fafafa', borderBottom: '1px solid #f0f0f0' }}>
            <div>
              <span style={{ fontSize: 16, fontWeight: 700, color: '#1f1f1f' }}>仓库进销存系统 · 全局业务流程图</span>
              <span style={{ fontSize: 12, color: '#999', marginLeft: 12 }}>横轴=角色泳道 · 纵轴=流程环节 · 向下滚动查看</span>
            </div>
            <div style={{ fontSize: 12, color: '#999' }}>
              当前角色：
              <Tag color={roleOf(currentRole)?.color} style={{ marginLeft: 6 }}>{roleOf(currentRole)?.name}</Tag>
            </div>
          </div>

          {/* 角色列表头 */}
          <div style={{ position: 'absolute', top: TITLE_H, left: 0, width: totalW, height: ROLE_HEAD_H, background: '#fafafa', borderBottom: '1px solid #f0f0f0' }}>
            <div style={{ position: 'absolute', top: 0, left: 0, width: ROLE_W, height: ROLE_HEAD_H, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: '#999', borderRight: '1px solid #f0f0f0' }}>环节 / 流程</div>
            {ROLE_ORDER.map((roleKey, c) => {
              const role = roleOf(roleKey);
              const isMine = currentRole === roleKey;
              return (
                <div key={roleKey} style={{ position: 'absolute', top: 0, left: xOfCol(c), width: COL_W, height: ROLE_HEAD_H, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, background: isMine ? `${role.color}18` : 'transparent', borderLeft: c > 0 ? '1px dashed #e8e8e8' : 'none' }}>
                  <div style={{ width: 26, height: 26, borderRadius: '50%', background: role.color, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700 }}>{role.name[0]}</div>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#1f1f1f' }}>{role.name}{isMine && <span style={{ color: role.color, marginLeft: 2 }}>★</span>}</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 流程分区头 */}
          {LANE_INFO.map((li, liIdx) => (
            <div key={li.key} style={{ position: 'absolute', top: TITLE_H + ROLE_HEAD_H + liIdx * HEAD_H + li.start * ROW_STEP, left: 0, width: totalW, height: HEAD_H, display: 'flex', alignItems: 'center', gap: 8, padding: '0 14px', background: `${li.color}12`, borderBottom: `2px solid ${li.color}` }}>
              <span style={{ width: 4, height: 16, background: li.color, borderRadius: 2 }} />
              <span style={{ fontSize: 13, fontWeight: 700, color: li.color }}>{li.name}</span>
              <span style={{ fontSize: 11, color: '#999' }}>{li.desc}</span>
            </div>
          ))}

          {/* 环节行背景 + 环节标签 */}
          {ALL_NODES.map((n) => {
            const y = yOfNode(n.idx);
            return (
              <div key={`bg-${n.idx}`}>
                <div style={{ position: 'absolute', top: y, left: 0, width: totalW, height: ROW_H, background: n.idx % 2 ? '#fafafa' : '#fff', borderBottom: '1px solid #f7f7f7' }} />
                <div style={{ position: 'absolute', top: y, left: 0, width: ROLE_W, height: ROW_H, display: 'flex', alignItems: 'center', gap: 6, padding: '0 10px', borderRight: '1px solid #f0f0f0', background: `${n.laneColor}08` }}>
                  <span style={{ width: 20, height: 20, borderRadius: 4, background: n.laneColor, color: '#fff', fontSize: 11, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontWeight: 600 }}>{n.idx + 1}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: '#1f1f1f', lineHeight: 1.3 }}>{n.title}</span>
                </div>
              </div>
            );
          })}

          {/* 当前角色列高亮背景 */}
          <div style={{ position: 'absolute', top: TITLE_H + ROLE_HEAD_H, left: xOfCol(ROLE_ORDER.indexOf(currentRole)), width: COL_W, height: totalH - TITLE_H - ROLE_HEAD_H, background: `${roleOf(currentRole)?.color}0A`, borderLeft: '1px solid', borderRight: '1px solid', borderColor: `${roleOf(currentRole)?.color}22`, pointerEvents: 'none' }} />

          {/* 环节节点 */}
          {ALL_NODES.map((n) => {
            const role = roleOf(n.role);
            const isMine = currentRole === n.role;
            const y = yOfNode(n.idx);
            return (
              <Tooltip
                key={n.idx}
                title={
                  <div style={{ maxWidth: 260 }}>
                    <div style={{ fontWeight: 600 }}>{n.title}（{n.laneName}）</div>
                    <div style={{ marginTop: 4 }}>{n.desc}</div>
                    <div style={{ marginTop: 6 }}>
                      <Tag color={role?.color} style={{ marginRight: 0 }}>负责：{role?.name}</Tag>
                    </div>
                  </div>
                }
              >
                <div
                  style={{
                    position: 'absolute',
                    top: y + 4,
                    left: xOfCol(ROLE_ORDER.indexOf(n.role)) + 8,
                    width: COL_W - 16,
                    height: ROW_H - 8,
                    borderRadius: 8,
                    textAlign: 'center',
                    background: isMine ? `${n.laneColor}1A` : '#fff',
                    border: isMine ? `2px solid ${n.laneColor}` : '1px solid #d9d9d9',
                    boxShadow: isMine ? `0 2px 8px ${n.laneColor}33` : '0 1px 3px rgba(0,0,0,0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'center',
                    alignItems: 'center',
                    gap: 2,
                    zIndex: 2,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#1f1f1f', lineHeight: 1.4 }}>{n.title}</div>
                  <div style={{ fontSize: 11, color: role?.color, fontWeight: 500 }}>
                    {isMine ? '★ ' : ''}{role?.name}
                  </div>
                </div>
              </Tooltip>
            );
          })}

          {/* 环节间箭头（同列直线 / 跨列折线） */}
          <svg width={totalW} height={totalH} style={{ position: 'absolute', top: 0, left: 0, zIndex: 3, pointerEvents: 'none', overflow: 'visible' }}>
            {ARROWS.map((a, i) => (
              <g key={i}>
                {a.cross ? (
                  <>
                    <path d={`M ${a.x1} ${a.y1} L ${a.x1} ${a.ymid} L ${a.x2} ${a.ymid} L ${a.x2} ${a.y2}`} stroke={a.color} strokeWidth="1.6" fill="none" />
                    <polygon points={`${a.x2 - 4},${a.y2 - 3} ${a.x2 + 3},${a.y2} ${a.x2 - 4},${a.y2 + 3}`} fill={a.color} />
                  </>
                ) : (
                  <>
                    <line x1={a.x1} y1={a.y1} x2={a.x1} y2={a.y2} stroke={a.color} strokeWidth="1.6" />
                    <polygon points={`${a.x1 - 3},${a.y2 - 3} ${a.x1},${a.y2 + 3} ${a.x1 + 3},${a.y2 - 3}`} fill={a.color} />
                  </>
                )}
              </g>
            ))}
          </svg>
        </div>
      </div>
    </div>
  );
}
