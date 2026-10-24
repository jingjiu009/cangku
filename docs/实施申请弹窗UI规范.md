# 「实施申请」弹窗 UI 样式规范

> 适用范围：销售管理 → 项目发起（实施）页面（`src/pages/SalesImplementation.jsx`）的新增/编辑实施申请主弹窗（作用域样式 `.si-modal`）。
> 不包含「由报价单创建」「选择可选购设备」「选择物料」「船舶代值班委托」等子弹窗。

---

## 1. 容器与布局

| 参数 | 值 |
|---|---|
| 弹窗宽度 | 1320px（`maxWidth: 96vw`，距顶 `top: 24px`） |
| 容器高度 | `calc(100vh - 48px)`，flex 纵向三段式：头部 / 锚点导航 / 滚动主体，底部操作栏 |
| 外框 | 背景 `#fff`，边框 `1px solid #e6eaf0`，圆角 `12px`，阴影 `0 8px 32px rgba(24,39,75,.08)`，`overflow: hidden` |
| 字体族 | `-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "Segoe UI", sans-serif` |
| 盒模型 | 全局 `box-sizing: border-box`（限定在 `.si-modal *`） |

## 2. 设计变量（CSS Variables，作用于 `.si-modal`）

```css
--border:       #e6eaf0;  /* 主边框 */
--border-in:    #eef1f5;  /* 内分隔线 */
--border-ctl:   #dde3ea;  /* 控件边框 */
--text:         #1f2937;  /* 主文字 */
--text2:        #6b7280;  /* 次级文字 */
--text3:        #9aa4b2;  /* 三级/占位文字 */
--primary:      #2563eb;  /* 品牌蓝 */
--primary-soft: #eff4ff;  /* 品牌蓝浅底 */
--danger:       #dc2626;  /* 错误红 */
--r:            10px;     /* 通用圆角 */
```

## 3. 头部（`.si-m-head`）

- 内边距 `padding: 9px 28px`，下边框 `1px solid #eef1f5`，flex 行、间距 12px
- 标题（`.si-m-title`）：`17px / 600`，字距 `0.2px`，色 `#1f2937`
- 头部内嵌「由报价单创建」按钮：primary 小按钮（见 §8）
- 关闭按钮：32×32px，无边框透明底，圆角 6px，`×` 字号 18px 色 `#9aa4b2`；hover 底色 `#f4f6f9`、文字变 `#1f2937`

## 4. 锚点导航条（`.si-anchors`）

- 高度 42px，`padding: 0 28px`，下边框 `1px solid #eef1f5`，背景 `#fcfdfe`，chip 间距 2px
- 导航 chip（`.si-chip`）：`13px`，色 `#6b7280`，透明底无边框，`padding: 5px 11px`，圆角 6px；hover 底色 `#eef2f7`、文字变 `#2563eb`

## 5. 主体滚动区（`.si-m-body`）

- `padding: 26px 28px 32px`，`overflow-y: auto`
- 滚动条：宽 10px，滑块 `#dfe4ea`、圆角 99px、3px 白色描边
- 分区（`.si-section`）之间 `margin-top: 24px`（紧凑分区 `.si-sec-tight` 为 14px）

## 6. 分区标题与表单网格

- 分区头（`.si-sec-head`）：flex、间距 10px、下外边距 12px
  - 序号徽章（`.si-sec-idx`）：`11.5px / 600`，色 `#2563eb`，底 `#eff4ff`，`padding: 3px 7px`，圆角 5px，字距 `0.6px`
  - 分区标题（`.si-sec-title`）：`15px / 600`
- 表单网格（`.si-grid3`）：3 列等宽 `repeat(3, 1fr)`，间距 `12px 24px`；跨列用 `.si-span2` / `.si-span3`
- 字段行（`.si-field`）：flex 横向、间距 8px；label 固定宽 `96px`、右对齐、`13px`、色 `#6b7280`、行高 1.3
- 必填标记（`.si-req::after`）：红色 `*`（`#dc2626`），左距 3px

## 7. 控件

- 通用控件（`.si-ctl`，input/select/textarea）：高 `38px`，`padding: 0 12px`，`14px`，边框 `1px solid #dde3ea`，圆角 `8px`，白底
  - placeholder：`#9aa4b2`
  - focus：边框 `#2563eb` + 外发光 `0 0 0 3px rgba(37,99,235,.12)`，过渡 `0.15s`
  - disabled：底 `#f7f9fb`，字色 `#6b7280`，边框 `#eef1f5`，光标 not-allowed
  - select：隐藏原生箭头，自绘 12×12 SVG chevron（色 `#9aa4b2`），定位 `right 12px center`，`padding-right: 32px`
  - textarea：`min-height: 78px`，`padding: 10px 12px`，行高 1.5，可纵向拖拽
- 表格内单元格输入（`.si-cell-ipt`）：高 `32px`，`padding: 0 8px`，`14px` 右对齐，圆角 6px，等宽数字 `tabular-nums`；focus 同上
- 文件选择区（`.si-file-field`）：虚线 `1px dashed #dde3ea`，圆角 8px，底 `#fbfcfd`，高 38px，`padding: 9px 12px`
- 复选/单选（`.si-cb` / `.si-radio`）：字号 14px，色 `#374151`，原生控件 16×16，`accent-color: #2563eb`
- 错误提示（`.si-err`）：`13px`，色 `#dc2626`，上外边距 9px，图标+文字间距 6px

## 8. 按钮体系（`.si-btn`）

- 基础：高 `36px`，`padding: 0 14px`，`13.5px`，圆角 `8px`，flex 行间距 6px，不换行，过渡 `0.15s`
- 小号（`.si-btn-sm`）：高 `30px`，`padding: 0 11px`，`13px`，圆角 7px
- 五种变体：

| 变体 | 常态 | hover |
|---|---|---|
| primary | 底 `#2563eb` 白字 | 底 `#1d4ed8` |
| default | 白底、边框 `#dde3ea`、字 `#374151` | 边框 `#c3ccd8`、底 `#fafbfc` |
| ghost | 透明底、字 `#6b7280` | 底 `#f4f6f9`、字 `#1f2937` |
| link | 透明底、字 `#2563eb` | 底 `#eff4ff` |
| danger | 透明底、字 `#dc2626`、边框 `#f0cccc` | 底 `#fef2f2` |

## 9. 船舶卡片（`.si-ship`，多船循环容器）

- 边框 `1px solid #eaedf2`，圆角 10px，背景 `#fcfdfe`，上外边距 16px
- 卡片头（`.si-ship-head`）：`padding: 13px 18px`，flex 间距 10px；名称 `14px/600`；胶囊标签（`.si-pill`）`12px`、字 `#6b7280`、底 `#f1f4f8`、`padding: 2px 9px`、圆角 99px
- 卡片体（`.si-ship-body`）：`padding: 9px 18px 18px`
- 平铺模式（`.si-ship-plain`，值班室/配件单套用）：去边框去背景，`margin-top: 0`，体内边距 0
- 子标题（`.si-sub-head`）：`14px/600`，外边距 `14px 0 8px`

## 10. 表格（弹窗内设备配置/年费/服务报价表）

- 外层包裹（`.si-tbl-wrap`）：边框 `1px solid #e9edf3`，圆角 10px，`overflow: hidden`，白底；可用 `table-layout: fixed`
- 表头（thead th）：底 `#f7f9fc`，`12.5px / 600`，色 `#6b7280`，`padding: 10px 12px`，左对齐、不换行，下边框 `1px solid #e9edf3`
- 单元格（tbody td）：`padding: 9px 12px`，`14px`，下边框 `1px solid #f2f5f8`（末行无边框）；行 hover 底 `#fafbfd`
- 数值列（`.si-num`）：右对齐 + `tabular-nums`；序号列 52px、`13px`、色 `#9aa4b2`；操作列 64px 居中
- 状态文字：只读 `#8a94a3`；计算结果 `600` 加粗；负值 `#dc2626`
- 合计行（tfoot td）：底 `#f7f9fc`，`14px/600`，`padding: 11px 12px`，上边框 `1px solid #e9edf3`；标签字色 `#6b7280 / 13px`

## 11. 特殊区块

- 业务类型行（`.si-biz-row`）：`padding: 12px 16px`，底 `#f8fafc`，边框 `1px solid #eef1f5`，圆角 8px，下外边距 24px；标签 `14px/600` 不换行；选项组 flex 换行、间距 `10px 24px`
- 勾选项容器（`.si-checks`）：`padding: 14px 16px`，底 `#f8fafc`，边框 `1px solid #eef1f5`，圆角 8px，间距 `12px 24px`
- 底部操作栏（`.si-m-foot`）：右对齐 flex 间距 12px，`padding: 14px 28px`，上边框 `1px solid #eef1f5`，背景 `#fcfdfe`

## 12. 其他约定

- 金额显示：人民币千位分隔（`toLocaleString('zh-CN')`），负号用全角 `−`，空值显示 `—`，等宽数字
- 所有样式通过 `.si-modal` 作用域前缀限定，禁止泄漏到全局（命名空间式防污染）
- 交互反馈统一过渡 `0.15s`（边框/背景/阴影）
- 弹窗 DOM 骨架：`.si-modal` 三段式 → `si-m-head` / `si-anchors` + `si-m-body` / `si-m-foot`
