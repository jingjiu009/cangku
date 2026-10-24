import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { TABLES, DEFAULTS } from './defaults.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// 确保 data 目录存在（本地 JSON 降级模式用）
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

// ===== 数据层：有 Supabase 环境变量则用云数据库，否则降级本地 JSON 文件 =====
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_INSTANCE_ID = process.env.SUPABASE_INSTANCE_ID;
const wantSupabase = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY && SUPABASE_INSTANCE_ID);

// 生成 ID
function genId(prefix = '') {
  return prefix + Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// Supabase 实现
async function createSupabaseLayer() {
  const { createClient } = await import('@supabase/supabase-js');
  const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { 'X-Instance-ID': SUPABASE_INSTANCE_ID } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const readTable = async (name) => {
    const { data, error } = await supabase.from('app_data').select('items').eq('table_name', name).maybeSingle();
    if (error) throw error;
    return data ? (data.items ?? []) : [];
  };
  const writeTable = async (name, items) => {
    const { error } = await supabase.from('app_data').upsert(
      { table_name: name, items, updated_at: new Date().toISOString() },
      { onConflict: 'table_name' }
    );
    if (error) throw error;
  };
  const readAll = async () => {
    const { data, error } = await supabase.from('app_data').select('table_name, items');
    if (error) throw error;
    const result = {};
    for (const row of data ?? []) result[row.table_name] = row.items ?? [];
    return result;
  };
  const ensureSeeded = async () => {
    const existing = await readAll();
    for (const table of TABLES) {
      if (!(table in existing)) {
        await writeTable(table, DEFAULTS[table] || []);
        console.log(`[seed] 已写入初始数据: ${table}`);
      }
    }
  };
  return { readTable, writeTable, readAll, ensureSeeded, mode: 'supabase' };
}

// 本地 JSON 文件实现（原逻辑，保留本地开发体验）
function createJsonLayer() {
  const readJson = (name) => {
    const file = path.join(DATA_DIR, `${name}.json`);
    if (!fs.existsSync(file)) return [];
    try { return JSON.parse(fs.readFileSync(file, 'utf-8')); } catch { return []; }
  };
  const writeJson = (name, data) => {
    fs.writeFileSync(path.join(DATA_DIR, `${name}.json`), JSON.stringify(data, null, 2), 'utf-8');
  };
  return {
    readTable: async (name) => readJson(name),
    writeTable: async (name, items) => writeJson(name, items),
    readAll: async () => {
      const result = {};
      for (const table of TABLES) result[table] = readJson(table);
      return result;
    },
    ensureSeeded: async () => {
      for (const table of TABLES) {
        const file = path.join(DATA_DIR, `${table}.json`);
        if (!fs.existsSync(file)) writeJson(table, DEFAULTS[table] || []);
      }
    },
    mode: 'json',
  };
}

// 选择数据层（Supabase 优先，加载失败或无配置则降级 JSON）
let layer;
if (wantSupabase) {
  try {
    layer = await createSupabaseLayer();
    console.log('[数据层] 使用 Supabase 云数据库');
  } catch (e) {
    console.warn('[数据层] Supabase 不可用，降级本地 JSON 文件:', e.message);
    layer = createJsonLayer();
  }
} else {
  layer = createJsonLayer();
  console.log('[数据层] 未配置 Supabase 环境变量，使用本地 JSON 文件');
}
const { readTable, writeTable, readAll, ensureSeeded, mode } = layer;

// ===== API 路由 =====
app.get('/api/health', (_req, res) => res.json({ ok: true, mode }));

app.get('/api/genId', (req, res) => {
  const prefix = req.query.prefix || '';
  res.json({ id: genId(prefix) });
});

// 获取所有数据（前端初始化用）
app.get('/api/init', async (_req, res) => {
  try {
    await ensureSeeded();
    res.json(await readAll());
  } catch (e) {
    console.error('[/api/init]', e.message);
    res.status(500).json({ error: e.message });
  }
});

// 获取列表
app.get('/api/:table', async (req, res) => {
  try { res.json(await readTable(req.params.table)); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// 新增单条
app.post('/api/:table', async (req, res) => {
  try {
    const { table } = req.params;
    const data = await readTable(table);
    const item = req.body;
    if (!item.id) item.id = genId(table.substring(0, 3).toUpperCase());
    data.push(item);
    await writeTable(table, data);
    res.json(item);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 批量保存（替换整表）
app.put('/api/:table', async (req, res) => {
  try { await writeTable(req.params.table, req.body); res.json({ success: true }); }
  catch (e) { res.status(500).json({ error: e.message }); }
});

// 更新单条
app.put('/api/:table/:id', async (req, res) => {
  try {
    const { table, id } = req.params;
    const data = await readTable(table);
    const idx = data.findIndex((item) => item.id === id);
    if (idx === -1) return res.status(404).json({ error: '未找到' });
    data[idx] = { ...data[idx], ...req.body };
    await writeTable(table, data);
    res.json(data[idx]);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// 删除单条
app.delete('/api/:table/:id', async (req, res) => {
  try {
    const { table, id } = req.params;
    const data = await readTable(table);
    await writeTable(table, data.filter((item) => item.id !== id));
    res.json({ success: true });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ===== 静态文件托管（生产环境：vite build 产物在项目根 dist/）=====
const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get(/^\/(?!api).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// ===== 启动 =====
const PORT = Number(process.env.PORT) || 3001;
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, async () => {
  console.log(`后端服务已启动: http://${HOST}:${PORT}`);
  console.log(`数据目录: ${DATA_DIR} (模式: ${mode})`);
  try { await ensureSeeded(); console.log('[seed] 数据初始化检查完成'); }
  catch (e) { console.error('[seed] 初始化失败:', e.message); }
});
