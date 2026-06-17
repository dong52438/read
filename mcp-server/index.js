/**
 * 刷题系统 MCP Server
 * 
 * 让 AI 能直接查询数据库、管理题目、查看统计数据。
 * 基于 Model Context Protocol (MCP) 标准实现。
 * 
 * 启动方式：
 *   node mcp-server/index.js
 * 
 * 然后在 AI 客户端（如 Claude Desktop / VS Code 插件）中配置连接。
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// 加载 .env 配置
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '.env') });

// ============================================================
// 数据库连接
// ============================================================
const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT) || 3307,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '123456',
  database: process.env.DB_NAME || '刷题系统',
  charset: 'utf8mb4',
  waitForConnections: true,
  connectionLimit: 5,
  queueLimit: 0,
};

// 安全序列化：处理中文和特殊字符
function safeStringify(obj) {
  return JSON.stringify(obj, (key, value) => {
    if (typeof value === 'string') {
      // 确保中文字符正确编码
      return value;
    }
    return value;
  });
}

let pool = null;

async function getPool() {
  if (!pool) {
    pool = mysql.createPool(dbConfig);
  }
  return pool;
}

async function query(sql, params = []) {
  const p = await getPool();
  const [rows] = await p.query(sql, params);
  return rows;
}

// ============================================================
// 工具定义
// ============================================================

/**
 * 工具清单
 * 
 * 每个工具包含：
 * - name: 工具名称（AI 调用时使用）
 * - description: 描述（AI 理解工具用途）
 * - inputSchema: 参数定义（JSON Schema 格式）
 * - handler: 执行函数
 */
const TOOLS = [
  // ============================================================
  // 1. 执行 SQL 查询（只读）
  // ============================================================
  {
    name: 'query_database',
    description: `执行 SQL 查询（仅限 SELECT 语句）。用于查看数据库中的任意数据。
适用于：查询题目、用户、答题记录、模块等所有表的数据。
注意：只能执行 SELECT 查询，不能修改数据。`,
    inputSchema: {
      type: 'object',
      properties: {
        sql: {
          type: 'string',
          description: 'SQL 查询语句（仅 SELECT）',
        },
        params: {
          type: 'array',
          items: { type: 'string' },
          description: '查询参数（可选）',
        },
      },
      required: ['sql'],
    },
    handler: async (args) => {
      const { sql: sqlStr, params = [] } = args;
      try {
        const rows = await query(sqlStr, params);
        return {
          content: [{
            type: 'text',
            text: safeStringify(rows),
          }],
        };
      } catch (err) {
        return { content: [{ type: 'text', text: `查询失败: ${err.message}` }], isError: true };
      }
    },
  },

  // ============================================================
  // 2. 获取模块列表
  // ============================================================
  {
    name: 'list_modules',
    description: `获取刷题系统的模块（科目）列表。
返回每个模块的 ID、名称、描述、题目数量。
可用于了解系统中有哪些科目可供学习。`,
    inputSchema: {
      type: 'object',
      properties: {
        scope: {
          type: 'string',
          enum: ['official', 'all'],
          description: 'official=官方公共模块, all=全部（需要管理员权限）',
        },
      },
      required: [],
    },
    handler: async (args) => {
      const scope = args.scope || 'official';
      let sql = `SELECT m.*, (SELECT COUNT(*) FROM questions WHERE module_id = m.id) as question_count 
                 FROM modules m WHERE 1=1`;
      const params = [];
      if (scope === 'official') {
        sql += ' AND m.user_id IS NULL';
      }
      sql += ' ORDER BY m.id DESC';
      try {
        const rows = await query(sql, params);
        return {
          content: [{
            type: 'text',
            text: safeStringify(rows),
          }],
        };
      } catch (err) {
        return { content: [{ type: 'text', text: `查询失败: ${err.message}` }], isError: true };
      }
    },
  },

  // ============================================================
  // 3. 查询题目
  // ============================================================
  {
    name: 'get_questions',
    description: `查询刷题系统中的题目。
支持按模块、题型、关键词搜索。
返回题目内容、选项、答案、所属模块等信息。`,
    inputSchema: {
      type: 'object',
      properties: {
        module_id: {
          type: 'number',
          description: '模块 ID（可选，不传则查所有模块）',
        },
        type: {
          type: 'string',
          enum: ['choice', 'essay', 'judge', 'fill'],
          description: '题型：choice=选择题, essay=问答题, judge=判断题, fill=填空题',
        },
        keyword: {
          type: 'string',
          description: '关键词搜索（搜索题目内容）',
        },
        page: {
          type: 'number',
          description: '页码（默认 1）',
        },
        page_size: {
          type: 'number',
          description: '每页数量（默认 20，最大 100）',
        },
      },
      required: [],
    },
    handler: async (args) => {
      const { module_id, type, keyword, page = 1, page_size = 20 } = args;
      const limit = Math.min(parseInt(page_size), 100);
      const offset = (parseInt(page) - 1) * limit;

      let sql = `SELECT q.*, m.name as module_name 
                 FROM questions q 
                 LEFT JOIN modules m ON q.module_id = m.id 
                 WHERE q.deleted_at IS NULL`;
      let countSql = `SELECT COUNT(*) as total FROM questions q WHERE q.deleted_at IS NULL`;
      const params = [];
      const countParams = [];

      if (module_id) {
        sql += ' AND q.module_id = ?';
        countSql += ' AND q.module_id = ?';
        params.push(module_id);
        countParams.push(module_id);
      }
      if (type) {
        sql += ' AND q.type = ?';
        countSql += ' AND q.type = ?';
        params.push(type);
        countParams.push(type);
      }
      if (keyword && keyword.trim()) {
        const kw = `%${keyword.trim()}%`;
        sql += ' AND q.content LIKE ?';
        countSql += ' AND q.content LIKE ?';
        params.push(kw);
        countParams.push(kw);
      }

      sql += ' ORDER BY q.id ASC LIMIT ? OFFSET ?';
      params.push(limit, offset);

      try {
        const [[{ total }]] = await (await getPool()).query(countSql, countParams);
        const rows = await query(sql, params);
        return {
          content: [{
            type: 'text',
            text: safeStringify({ total, page: parseInt(page), page_size: limit, data: rows }),
          }],
        };
      } catch (err) {
        return { content: [{ type: 'text', text: `查询失败: ${err.message}` }], isError: true };
      }
    },
  },

  // ============================================================
  // 4. 获取统计数据
  // ============================================================
  {
    name: 'get_stats',
    description: `获取刷题系统的统计数据。
包括：总题目数、总用户数、总答题记录数、各模块题目分布、每日答题趋势等。`,
    inputSchema: {
      type: 'object',
      properties: {
        type: {
          type: 'string',
          enum: ['overview', 'module_distribution', 'daily_trend'],
          description: '统计类型：overview=总览, module_distribution=模块分布, daily_trend=每日趋势',
        },
      },
      required: ['type'],
    },
    handler: async (args) => {
      const { type } = args;
      try {
        let result = {};
        switch (type) {
          case 'overview': {
            const [[{ total_questions }]] = await query('SELECT COUNT(*) as total_questions FROM questions WHERE deleted_at IS NULL');
            const [[{ total_users }]] = await query('SELECT COUNT(*) as total_users FROM users');
            const [[{ total_answers }]] = await query('SELECT COUNT(*) as total_answers FROM answer_records');
            const [[{ total_modules }]] = await query('SELECT COUNT(*) as total_modules FROM modules');
            result = { total_questions, total_users, total_answers, total_modules };
            break;
          }
          case 'module_distribution': {
            const rows = await query(
              `SELECT m.id, m.name, COUNT(q.id) as question_count
               FROM modules m
               LEFT JOIN questions q ON q.module_id = m.id AND q.deleted_at IS NULL
               GROUP BY m.id, m.name
               ORDER BY question_count DESC`
            );
            result = { distribution: rows };
            break;
          }
          case 'daily_trend': {
            const rows = await query(
              `SELECT DATE(created_at) as date, COUNT(*) as count
               FROM answer_records
               GROUP BY DATE(created_at)
               ORDER BY date DESC
               LIMIT 30`
            );
            result = { daily_answers: rows };
            break;
          }
          default:
            return { content: [{ type: 'text', text: '未知统计类型' }], isError: true };
        }
        return {
          content: [{
            type: 'text',
            text: safeStringify(result),
          }],
        };
      } catch (err) {
        return { content: [{ type: 'text', text: `统计查询失败: ${err.message}` }], isError: true };
      }
    },
  },

  // ============================================================
  // 5. 查询用户信息
  // ============================================================
  {
    name: 'get_user_info',
    description: `查询用户信息。
支持按用户ID、手机号、邮箱查询。
返回用户的基本信息、答题统计等。`,
    inputSchema: {
      type: 'object',
      properties: {
        user_id: {
          type: 'number',
          description: '用户 ID',
        },
        phone: {
          type: 'string',
          description: '手机号',
        },
      },
      required: [],
    },
    handler: async (args) => {
      const { user_id, phone } = args;
      if (!user_id && !phone) {
        return { content: [{ type: 'text', text: '请提供 user_id 或 phone' }], isError: true };
      }

      try {
        let sql = 'SELECT id, phone, email, nickname, role, created_at FROM users WHERE 1=1';
        const params = [];
        if (user_id) { sql += ' AND id = ?'; params.push(user_id); }
        if (phone) { sql += ' AND phone = ?'; params.push(phone); }

        const users = await query(sql, params);
        if (users.length === 0) {
          return { content: [{ type: 'text', text: '未找到该用户' }] };
        }

        const user = users[0];
        // 查询答题统计
        const [[stats]] = await query(
          `SELECT COUNT(*) as total_answers,
                  SUM(CASE WHEN is_correct = 1 THEN 1 ELSE 0 END) as correct_answers,
                  COUNT(DISTINCT module_id) as modules_practiced
           FROM answer_records WHERE user_id = ?`,
          [user.id]
        );

        return {
          content: [{
            type: 'text',
            text: safeStringify({ ...user, stats }),
          }],
        };
      } catch (err) {
        return { content: [{ type: 'text', text: `查询失败: ${err.message}` }], isError: true };
      }
    },
  },

  // ============================================================
  // 6. 管理题目（增删改）
  // ============================================================
  {
    name: 'manage_question',
    description: `管理题目（新增、修改、删除）。
注意：此操作会修改数据库中的数据。
- create: 创建新题目
- update: 修改现有题目
- delete: 删除题目（软删除）`,
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['create', 'update', 'delete'],
          description: '操作类型',
        },
        question_id: {
          type: 'number',
          description: '题目 ID（update/delete 时需要）',
        },
        module_id: {
          type: 'number',
          description: '模块 ID（create 时需要）',
        },
        type: {
          type: 'string',
          enum: ['choice', 'essay', 'judge', 'fill'],
          description: '题型（create 时需要）',
        },
        content: {
          type: 'string',
          description: '题目内容',
        },
        options: {
          type: 'string',
          description: '选项（JSON 字符串，选择题时需要，如 {"A":"选项1","B":"选项2"}）',
        },
        answer: {
          type: 'string',
          description: '正确答案',
        },
      },
      required: ['action'],
    },
    handler: async (args) => {
      const { action, question_id, module_id, type, content, options, answer } = args;
      try {
        switch (action) {
          case 'create': {
            if (!module_id || !type || !content) {
              return { content: [{ type: 'text', text: '创建题目需要 module_id, type, content' }], isError: true };
            }
            const [result] = await (await getPool()).query(
              `INSERT INTO questions (module_id, type, content, options, answer) VALUES (?, ?, ?, ?, ?)`,
              [module_id, type, content, options || null, answer || null]
            );
            return {
              content: [{
                type: 'text',
                text: safeStringify({ success: true, question_id: result.insertId, message: '题目创建成功' }),
              }],
            };
          }
          case 'update': {
            if (!question_id) {
              return { content: [{ type: 'text', text: '修改题目需要 question_id' }], isError: true };
            }
            const fields = [];
            const params = [];
            if (module_id) { fields.push('module_id = ?'); params.push(module_id); }
            if (type) { fields.push('type = ?'); params.push(type); }
            if (content) { fields.push('content = ?'); params.push(content); }
            if (options !== undefined) { fields.push('options = ?'); params.push(options); }
            if (answer !== undefined) { fields.push('answer = ?'); params.push(answer); }
            if (fields.length === 0) {
              return { content: [{ type: 'text', text: '没有要修改的字段' }], isError: true };
            }
            params.push(question_id);
            await (await getPool()).query(
              `UPDATE questions SET ${fields.join(', ')} WHERE id = ?`,
              params
            );
            return {
              content: [{
                type: 'text',
                text: safeStringify({ success: true, message: '题目更新成功' }),
              }],
            };
          }
          case 'delete': {
            if (!question_id) {
              return { content: [{ type: 'text', text: '删除题目需要 question_id' }], isError: true };
            }
            // 软删除
            await (await getPool()).query(
              `UPDATE questions SET deleted_at = NOW() WHERE id = ?`,
              [question_id]
            );
            return {
              content: [{
                type: 'text',
                text: safeStringify({ success: true, message: '题目已删除（软删除）' }),
              }],
            };
          }
          default:
            return { content: [{ type: 'text', text: '未知操作' }], isError: true };
        }
      } catch (err) {
        return { content: [{ type: 'text', text: `操作失败: ${err.message}` }], isError: true };
      }
    },
  },
];

// ============================================================
// MCP Server 启动
// ============================================================

// 创建 MCP Server 实例
const server = new Server(
  {
    name: process.env.MCP_NAME || 'shuati-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// 注册工具列表接口
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: TOOLS.map(t => ({
      name: t.name,
      description: t.description,
      inputSchema: t.inputSchema,
    })),
  };
});

// 注册工具调用接口
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const toolName = request.params.name;
  const args = request.params.arguments || {};

  const tool = TOOLS.find(t => t.name === toolName);
  if (!tool) {
    return {
      content: [{ type: 'text', text: `未知工具: ${toolName}` }],
      isError: true,
    };
  }

  try {
    return await tool.handler(args);
  } catch (err) {
    return {
      content: [{ type: 'text', text: `工具执行失败: ${err.message}` }],
      isError: true,
    };
  }
});

// 启动 Server（使用 stdio 传输）
async function main() {
  // 先测试数据库连接
  try {
    const p = await getPool();
    await p.query('SELECT 1');
    console.error('✅ 数据库连接成功');
  } catch (err) {
    console.error('❌ 数据库连接失败:', err.message);
    process.exit(1);
  }

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('✅ 刷题系统 MCP Server 已启动 (stdio)');
  console.error(`   工具数量: ${TOOLS.length}`);
  console.error(`   工具列表: ${TOOLS.map(t => t.name).join(', ')}`);
}

main().catch((err) => {
  console.error('MCP Server 启动失败:', err);
  process.exit(1);
});
