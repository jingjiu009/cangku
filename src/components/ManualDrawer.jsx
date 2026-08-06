import { useState, useEffect, useMemo } from 'react';
import { Drawer, Tabs, Menu, Tag, Steps, Empty, Typography, List, Avatar, Button, Modal } from 'antd';
import {
  BookOutlined, ApartmentOutlined, TeamOutlined,
  CheckCircleOutlined, BulbOutlined, RightOutlined, GlobalOutlined,
} from '@ant-design/icons';
import { ROLES, ROLE_MENUS, MANUALS } from '../data/manuals';
import GlobalFlowView from './GlobalFlowView';

const { Title, Text, Paragraph } = Typography;

// 手册内容展示组件（只读，查看模式）
function ManualContent({ manual }) {
  if (!manual) {
    return <Empty description="请选择左侧功能查看操作手册" style={{ marginTop: 80 }} />;
  }
  const stepPrefix = (i) => (
    <Avatar size={22} style={{ backgroundColor: '#1890ff', fontSize: 12, marginRight: 10, flexShrink: 0, marginTop: 2 }}>{i + 1}</Avatar>
  );

  return (
    <div>
      <Title level={4} style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <BookOutlined style={{ color: '#1890ff' }} />
        {manual.title}
        <span style={{ fontWeight: 'normal', fontSize: 13, color: '#999' }}>
          （所属模块：{manual.module}）
        </span>
      </Title>
      <div style={{ marginBottom: 16 }}>
        <Text type="secondary">适用角色：</Text>
        {manual.roles.map((r) => {
          const role = ROLES.find((x) => x.key === r);
          return role ? (
            <Tag key={r} color={role.color} style={{ marginRight: 4 }}>{role.name}</Tag>
          ) : null;
        })}
      </div>

      <Title level={5} style={{ marginTop: 16, marginBottom: 8 }}>
        <ApartmentOutlined style={{ color: '#1890ff', marginRight: 6 }} />业务流程
      </Title>
      <Steps
        direction="vertical"
        size="small"
        current={manual.flow.length}
        items={manual.flow.map((f, i) => ({
          title: <span style={{ fontSize: 13 }}>{f}</span>,
          status: 'finish',
          key: i,
        }))}
      />

      <Title level={5} style={{ marginTop: 20, marginBottom: 8 }}>
        <BulbOutlined style={{ color: '#faad14', marginRight: 6 }} />功能关键说明
      </Title>
      <List
        size="small"
        dataSource={manual.keyPoints}
        renderItem={(item) => (
          <List.Item style={{ padding: '6px 0' }}>
            <Text style={{ fontSize: 13 }}>• {item}</Text>
          </List.Item>
        )}
      />

      <Title level={5} style={{ marginTop: 16, marginBottom: 8 }}>
        <CheckCircleOutlined style={{ color: '#52c41a', marginRight: 6 }} />操作步骤
      </Title>
      <List
        size="small"
        dataSource={manual.steps}
        renderItem={(item, idx) => (
          <List.Item style={{ padding: '6px 0', alignItems: 'flex-start' }}>
            {stepPrefix(idx)}
            <Text style={{ fontSize: 13 }}>{item}</Text>
          </List.Item>
        )}
      />
    </div>
  );
}

export default function ManualDrawer({ open, onClose, currentRole }) {
  const [view, setView] = useState('func'); // func: 按功能, role: 按角色, flow: 全局流程
  const [selectedPath, setSelectedPath] = useState(MANUALS[0]?.path);
  const [selectedRole, setSelectedRole] = useState(currentRole || 'admin');
  const [flowFullscreen, setFlowFullscreen] = useState(false);

  // 角色切换时联动选中
  useEffect(() => {
    if (currentRole) setSelectedRole(currentRole);
  }, [currentRole]);

  // 按模块分组菜单
  const moduleMenus = useMemo(() => {
    const map = {};
    MANUALS.forEach((m) => {
      if (!map[m.module]) map[m.module] = [];
      map[m.module].push({ key: m.path, label: m.title });
    });
    return Object.keys(map).map((module) => ({
      key: module,
      label: module,
      type: 'group',
      children: map[module],
    }));
  }, []);

  const selectedManual = MANUALS.find((m) => m.path === selectedPath);
  const selectedRoleObj = ROLES.find((r) => r.key === selectedRole);
  const roleFunctionPaths = ROLE_MENUS[selectedRole] || [];
  const roleManuals = roleFunctionPaths
    .map((p) => MANUALS.find((m) => m.path === p))
    .filter(Boolean);

  // 按角色视图：选中的功能（若当前选中功能属于该角色则保留，否则切到第一个）
  const activePathInRole = roleFunctionPaths.includes(selectedPath)
    ? selectedPath
    : (roleManuals[0]?.path || null);

  return (
    <Drawer
      title={
        <span>
          <BookOutlined style={{ color: '#1890ff', marginRight: 8 }} />
          操作培训手册
          <Text type="secondary" style={{ fontSize: 12, fontWeight: 'normal', marginLeft: 8 }}>
            业务流程 · 关键说明 · 操作步骤
          </Text>
        </span>
      }
      width={860}
      open={open}
      onClose={onClose}
      bodyStyle={{ padding: 0 }}
    >
      <Tabs
        activeKey={view}
        onChange={(k) => setView(k)}
        centered
        items={[
          {
            key: 'func',
            label: (
              <span>
                <BookOutlined style={{ marginRight: 6 }} />按功能查看
              </span>
            ),
          },
          {
            key: 'role',
            label: (
              <span>
                <TeamOutlined style={{ marginRight: 6 }} />按角色查看
              </span>
            ),
          },
          {
            key: 'flow',
            label: (
              <span>
                <GlobalOutlined style={{ marginRight: 6 }} />全局流程
              </span>
            ),
          },
        ]}
        style={{ padding: '0 16px' }}
      />

      {view === 'flow' ? (
        <div style={{ height: 'calc(100vh - 140px)', borderTop: '1px solid #f0f0f0' }}>
          <GlobalFlowView
            currentRole={currentRole}
            onFullscreen={() => setFlowFullscreen(true)}
          />
        </div>
      ) : view === 'func' ? (
        <div style={{ display: 'flex', height: 'calc(100vh - 140px)', borderTop: '1px solid #f0f0f0' }}>
          <div style={{ width: 230, borderRight: '1px solid #f0f0f0', overflow: 'auto', padding: '8px 0' }}>
            <Menu
              mode="inline"
              style={{ border: 'none' }}
              items={moduleMenus}
              selectedKeys={[selectedPath]}
              defaultOpenKeys={[...new Set(MANUALS.map((m) => m.module))]}
              onClick={({ key }) => setSelectedPath(key)}
            />
          </div>
          <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
            <ManualContent manual={selectedManual} />
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', height: 'calc(100vh - 140px)', borderTop: '1px solid #f0f0f0' }}>
          <div style={{ width: 180, borderRight: '1px solid #f0f0f0', overflow: 'auto', padding: '12px 8px' }}>
            {ROLES.map((r) => (
              <div
                key={r.key}
                onClick={() => setSelectedRole(r.key)}
                style={{
                  padding: '10px 12px',
                  marginBottom: 8,
                  borderRadius: 8,
                  cursor: 'pointer',
                  background: selectedRole === r.key ? '#e6f4ff' : '#fff',
                  border: selectedRole === r.key ? '1px solid #91caff' : '1px solid #f0f0f0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                }}
              >
                <Avatar size={30} style={{ backgroundColor: r.color, flexShrink: 0 }}>{r.name[0]}</Avatar>
                <div>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{r.name}</div>
                  <div style={{ fontSize: 12, color: '#999' }}>{r.key === selectedRole ? '当前查看' : '点击查看'}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
            <Title level={4} style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Avatar size={28} style={{ backgroundColor: selectedRoleObj?.color }}>{selectedRoleObj?.name[0]}</Avatar>
              {selectedRoleObj?.name}操作手册
              {currentRole === selectedRole && (
                <Tag color="green" style={{ marginLeft: 8 }}>当前角色</Tag>
              )}
            </Title>
            <Paragraph type="secondary" style={{ marginTop: 4 }}>
              {selectedRoleObj?.desc}
            </Paragraph>
            <Title level={5} style={{ marginTop: 16 }}>
              负责的功能（{roleManuals.length} 个）
            </Title>
            <List
              size="small"
              dataSource={roleManuals}
              renderItem={(m) => (
                <List.Item
                  style={{ cursor: 'pointer', padding: '10px 12px', borderRadius: 8 }}
                  onClick={() => { setSelectedPath(m.path); setView('func'); }}
                  actions={[<RightOutlined key="go" style={{ color: '#1890ff' }} />]}
                >
                  <List.Item.Meta
                    avatar={<Avatar size={28} style={{ backgroundColor: '#1890ff' }} icon={<BookOutlined />} />}
                    title={<span style={{ fontSize: 14 }}>{m.title}</span>}
                    description={<span style={{ fontSize: 12 }}>{m.module} · {m.flow[0]}</span>}
                  />
                </List.Item>
              )}
            />
            {activePathInRole && selectedRole === selectedRoleObj?.key && (
              <Button
                type="primary"
                ghost
                size="small"
                style={{ marginTop: 12 }}
                icon={<BookOutlined />}
                onClick={() => { setSelectedPath(activePathInRole); setView('func'); }}
              >
                查看当前功能完整手册
              </Button>
            )}
          </div>
        </div>
      )}

      {/* 全屏查看全局流程图 */}
      <Modal
        title={
          <span>
            <GlobalOutlined style={{ color: '#1890ff', marginRight: 8 }} />
            全局业务流程图
          </span>
        }
        open={flowFullscreen}
        onCancel={() => setFlowFullscreen(false)}
        footer={null}
        width="92%"
        style={{ top: 20, maxWidth: 1400 }}
        styles={{ body: { height: 'calc(100vh - 140px)', padding: 0 } }}
      >
        <GlobalFlowView currentRole={currentRole} fullscreen />
      </Modal>
    </Drawer>
  );
}
