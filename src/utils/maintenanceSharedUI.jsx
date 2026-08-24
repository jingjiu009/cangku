// 分区标题组件（独立文件，避免与纯数据导出混放影响热更新）
export function SectionTitle({ icon, children, extra }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
      <div style={{ width: 3, height: 16, borderRadius: 2, background: '#1677ff' }} />
      <span style={{ fontSize: 14, fontWeight: 600, color: '#1f1f1f' }}>
        {icon && <span style={{ marginRight: 6 }}>{icon}</span>}
        {children}
      </span>
      <div style={{ flex: 1 }} />
      {extra}
    </div>
  );
}
