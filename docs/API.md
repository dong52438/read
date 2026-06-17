# 刷题系统 API 接口文档

> 基础地址：`http://localhost:3000/api`
>
> 认证方式：JWT Token，在请求头中携带 `Authorization: Bearer <token>`

---

## 目录

1. [认证模块](#1-认证模块)
2. [模块管理](#2-模块管理)
3. [题目管理](#3-题目管理)
4. [答题记录](#4-答题记录)
5. [熟练度系统](#5-熟练度系统)
6. [考试系统](#6-考试系统)
7. [收藏系统](#7-收藏系统)
8. [留言板](#8-留言板)
9. [AI 导入题目](#9-ai-导入题目)
10. [参考资料](#10-参考资料)
11. [管理后台](#11-管理后台)

---

## 1. 认证模块

### 1.1 注册

```
POST /api/auth/register
```

**认证：** 无

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `account` | string | 是 | 手机号或邮箱 |
| `password` | string | 是 | 密码 |
| `nickname` | string | 否 | 昵称 |

**响应示例：**

```json
{
  "code": 200,
  "message": "注册成功",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": 1,
      "nickname": "测试用户",
      "account": "138****1234",
      "avatar": null,
      "role": "user"
    }
  }
}
```

---

### 1.2 登录

```
POST /api/auth/login
```

**认证：** 无

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `account` | string | 是 | 手机号或邮箱 |
| `password` | string | 是 | 密码 |

**限制：** 连续 5 次登录失败后锁定 15 分钟。

**响应示例：**

```json
{
  "code": 200,
  "message": "登录成功",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIs...",
    "user": {
      "id": 1,
      "nickname": "测试用户",
      "account": "138****1234",
      "avatar": null,
      "role": "user"
    }
  }
}
```

---

### 1.3 获取用户信息

```
GET /api/auth/profile
```

**认证：** 必需（`authMiddleware`）

**响应示例：**

```json
{
  "code": 200,
  "data": {
    "id": 1,
    "nickname": "测试用户",
    "account": "138****1234",
    "avatar": null,
    "role": "user",
    "created_at": "2026-01-01T00:00:00.000Z",
    "cultivation": {
      "level": 1,
      "title": "练气期",
      "sub_title": "练气一层",
      "questions_answered": 0,
      "next_level_questions": 10,
      "progress": 0
    }
  }
}
```

> **注意：** `cultivation` 字段为修炼等级系统，根据答题数量自动计算。

---

### 1.4 更新用户信息

```
PUT /api/auth/profile
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `nickname` | string | 否 | 新昵称 |
| `avatar` | string | 否 | 头像 URL |

---

### 1.5 上传头像

```
POST /api/auth/avatar
```

**认证：** 必需（`authMiddleware`）

**请求体：** `multipart/form-data`

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `avatar` | file | 是 | 头像文件（jpg/png/gif/webp，最大 2MB） |

---

### 1.6 修改密码

```
PUT /api/auth/password
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `oldPassword` | string | 是 | 旧密码 |
| `newPassword` | string | 是 | 新密码 |

---

### 1.7 获取 AI 配置

```
GET /api/auth/ai-config
```

**认证：** 必需（`authMiddleware`）

**响应：** 返回 AI 配置（API Key 已脱敏，仅显示前 4 位和后 4 位）。

---

### 1.8 保存 AI 配置

```
PUT /api/auth/ai-config
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `apiKey` | string | 是 | OpenAI API Key（AES-256-CBC 加密存储） |
| `baseURL` | string | 否 | 自定义 API 地址 |

---

## 2. 模块管理

### 2.1 获取模块列表

```
GET /api/modules
```

**认证：** 可选（`optionalAuth`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `scope` | string | 否 | 范围：`official`（官方）、`mine`（我的）、`all`（全部，默认） |

**响应示例：**

```json
{
  "code": 200,
  "data": [
    {
      "id": 1,
      "name": "MySQL 基础",
      "description": "MySQL 基础知识",
      "group_name": "数据库",
      "question_count": 42,
      "user_id": null,
      "created_at": "2026-01-01T00:00:00.000Z"
    }
  ]
}
```

> **注意：** `question_count` 已排除软删除的题目（`deleted_at IS NULL`）。结果按 `group_name, id` 升序排列。

---

### 2.2 创建模块

```
POST /api/modules
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `name` | string | 是 | 模块名称 |
| `description` | string | 否 | 模块描述 |
| `group_name` | string | 否 | 分组名称（用于前端分组展示） |

> **注意：** 管理员创建的模块为官方模块（`user_id = null`），普通用户创建的为个人模块（`user_id = 当前用户`）。

---

### 2.3 更新模块

```
PUT /api/modules/:id
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `name` | string | 否 | 模块名称 |
| `description` | string | 否 | 模块描述 |
| `group_name` | string | 否 | 分组名称 |

---

### 2.4 删除模块

```
DELETE /api/modules/:id
```

**认证：** 必需（`authMiddleware`）

> **注意：** 级联删除该模块下的所有题目。

---

## 3. 题目管理

### 3.1 获取题目列表

```
GET /api/questions
```

**认证：** 可选（`optionalAuth`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `module_id` | int | 否 | 按模块筛选 |
| `type` | string | 否 | 题目类型：`single`（单选）、`multiple`（多选）、`judge`（判断）、`fill`（填空） |
| `scope` | string | 否 | 范围：`official`（官方）、`mine`（我的）、`all`（全部，默认） |
| `keyword` | string | 否 | 搜索关键词 |
| `searchField` | string | 否 | 搜索字段：`question`（题目内容）、`answer`（答案）、`all`（全部，默认） |
| `page` | int | 否 | 页码（默认 1） |
| `page_size` | int | 否 | 每页数量（默认 20） |

> **注意：** 已软删除的题目不会出现在列表中。官方题目的第一页会缓存 10 分钟（Redis）。

**响应示例：**

```json
{
  "code": 200,
  "data": {
    "questions": [
      {
        "id": 1,
        "module_id": 1,
        "question": "MySQL 中什么是索引？",
        "type": "single",
        "options": "A. 一种数据结构|B. 一种查询|C. 一种表|D. 一种约束",
        "answer": "A",
        "analysis": "索引是一种数据结构...",
        "module_name": "MySQL 基础"
      }
    ],
    "total": 100,
    "page": 1,
    "page_size": 20
  }
}
```

---

### 3.2 创建题目

```
POST /api/questions
```

**认证：** 必需（`authMiddleware`）

**请求体：** `multipart/form-data`

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `module_id` | int | 是 | 所属模块 ID |
| `question` | string | 是 | 题目内容 |
| `type` | string | 是 | 题目类型 |
| `options` | string | 否 | 选项（用 `|` 分隔） |
| `answer` | string | 是 | 正确答案 |
| `analysis` | string | 否 | 解析 |
| `file` | file | 否 | 附件文件 |

> **注意：** 管理员创建的题目为官方题目（`user_id = null`），普通用户创建的为个人题目（`user_id = 当前用户`）。

---

### 3.3 更新题目

```
PUT /api/questions/:id
```

**认证：** 必需（`authMiddleware`）

**请求体：** `multipart/form-data`（参数同创建）

---

### 3.4 删除题目（软删除）

```
DELETE /api/questions/:id
```

**认证：** 必需（`authMiddleware`）

> **注意：** 软删除，设置 `deleted_at = NOW()`，题目进入回收站。

---

### 3.5 批量删除题目

```
DELETE /api/questions/batch
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `ids` | array | 是 | 题目 ID 数组 |

---

### 3.6 获取回收站列表

```
GET /api/questions/trash
```

**认证：** 必需（`authMiddleware`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `page` | int | 否 | 页码（默认 1） |
| `page_size` | int | 否 | 每页数量（默认 20） |

---

### 3.7 恢复题目

```
POST /api/questions/trash/restore
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `ids` | array | 是 | 要恢复的题目 ID 数组 |

---

### 3.8 永久删除题目

```
DELETE /api/questions/trash/permanent
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `ids` | array | 是 | 要永久删除的题目 ID 数组 |

---

### 3.9 自动清理回收站

```
POST /api/questions/trash/clean
```

**认证：** 必需（`authMiddleware`）

> **说明：** 自动删除回收站中超过 10 天的题目。

---

### 3.10 批量移动题目

```
PUT /api/questions/batch/move
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `ids` | array | 是 | 题目 ID 数组 |
| `target_module_id` | int | 是 | 目标模块 ID |

---

## 4. 答题记录

### 4.1 提交单题答案

```
POST /api/answers/submit
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `question_id` | int | 是 | 题目 ID |
| `user_answer` | string | 是 | 用户答案 |
| `is_correct` | boolean | 是 | 是否正确 |
| `module_id` | int | 是 | 模块 ID |

---

### 4.2 批量提交答案（考试模式）

```
POST /api/answers/batch-submit
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `records` | array | 是 | 答题记录数组 |
| `records[].question_id` | int | 是 | 题目 ID |
| `records[].user_answer` | string | 是 | 用户答案 |
| `records[].is_correct` | boolean | 是 | 是否正确 |
| `records[].module_id` | int | 是 | 模块 ID |

---

### 4.3 答题历史

```
GET /api/answers/history
```

**认证：** 必需（`authMiddleware`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `module_id` | int | 否 | 按模块筛选 |
| `page` | int | 否 | 页码（默认 1） |
| `page_size` | int | 否 | 每页数量（默认 20） |

---

### 4.4 答题统计

```
GET /api/answers/stats
```

**认证：** 必需（`authMiddleware`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `module_id` | int | 否 | 按模块筛选 |

**响应示例：**

```json
{
  "code": 200,
  "data": {
    "overall": {
      "total": 100,
      "correct": 80,
      "accuracy": "80.00%"
    },
    "modules": [
      {
        "module_id": 1,
        "module_name": "MySQL 基础",
        "total": 50,
        "correct": 40,
        "accuracy": "80.00%"
      }
    ]
  }
}
```

---

### 4.5 学习进度

```
GET /api/answers/progress
```

**认证：** 必需（`authMiddleware`）

**响应示例：**

```json
{
  "code": 200,
  "data": [
    {
      "module_id": 1,
      "module_name": "MySQL 基础",
      "total_questions": 42,
      "answered": 30,
      "progress": 71.43
    }
  ]
}
```

> **注意：** `total_questions` 已排除软删除的题目。

---

### 4.6 排行榜

```
GET /api/answers/leaderboard
```

**认证：** 可选（`optionalAuth`）

**响应示例：**

```json
{
  "code": 200,
  "data": [
    {
      "rank": 1,
      "user_id": 1,
      "nickname": "学霸",
      "avatar": null,
      "total_answers": 500,
      "correct_answers": 450,
      "accuracy": "90.00%",
      "is_me": true
    }
  ]
}
```

> **说明：** 返回前 20 名用户，按答题总数降序排列。`is_me` 标记当前登录用户。

---

## 5. 熟练度系统

### 5.1 保存熟练度

```
POST /api/mastery/save
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `question_id` | int | 是 | 题目 ID |
| `mastery` | string | 是 | 熟练度：`known`（掌握）、`vague`（模糊）、`unfamiliar`（不熟）、`forgot`（忘记） |
| `module_id` | int | 是 | 模块 ID |

**复习间隔规则：**

| 等级 | 说明 | 下次复习间隔 |
|------|------|-------------|
| 0 | 初始 | — |
| 1 | 第 1 次复习 | 1 天 |
| 2 | 第 2 次复习 | 2 天 |
| 3 | 第 3 次复习 | 4 天 |
| 4 | 第 4 次复习 | 7 天 |
| 5 | 第 5 次复习 | 15 天 |
| 6 | 第 6 次复习 | 30 天 |
| 7 | 已掌握 | 不再复习 |

> **注意：** 评价为 `known` 时升级，评价为 `vague`/`unfamiliar`/`forgot` 时重置为等级 1。

---

### 5.2 批量保存熟练度

```
POST /api/mastery/batch-save
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `records` | array | 是 | 熟练度记录数组（格式同单条保存） |

---

### 5.3 获取熟练度列表

```
GET /api/mastery
```

**认证：** 必需（`authMiddleware`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `module_id` | int | 否 | 按模块筛选 |
| `mastery` | string | 否 | 按熟练度筛选 |

---

### 5.4 熟练度统计

```
GET /api/mastery/stats
```

**认证：** 必需（`authMiddleware`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `module_id` | int | 否 | 按模块筛选 |

**响应示例：**

```json
{
  "code": 200,
  "data": {
    "known": 30,
    "vague": 10,
    "unfamiliar": 5,
    "forgot": 2
  }
}
```

---

### 5.5 获取待复习题目

```
GET /api/mastery/review
```

**认证：** 必需（`authMiddleware`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `module_id` | int | 否 | 按模块筛选 |

> **说明：** 返回 `next_review_at <= NOW()` 且 `review_level < 7` 的题目。

---

### 5.6 复习概览统计

```
GET /api/mastery/review-stats
```

**认证：** 必需（`authMiddleware`）

**响应示例：**

```json
{
  "code": 200,
  "data": {
    "due_count": 15,
    "today_count": 8,
    "level_distribution": {
      "0": 5,
      "1": 3,
      "2": 2
    }
  }
}
```

---

### 5.7 各模块熟练度统计

```
GET /api/mastery/module-stats
```

**认证：** 必需（`authMiddleware`）

**响应示例：**

```json
{
  "code": 200,
  "data": [
    {
      "module_id": 1,
      "module_name": "MySQL 基础",
      "total_questions": 42,
      "known": 20,
      "vague": 5,
      "unfamiliar": 3,
      "forgot": 1
    }
  ]
}
```

> **注意：** `total_questions` 已排除软删除的题目。

---

## 6. 考试系统

### 6.1 开始考试

```
POST /api/exam/start
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `module_id` | int | 是 | 模块 ID |
| `count` | int | 否 | 题目数量（默认 10，最大 50） |

> **说明：** 从指定模块随机抽取题目，题目 ID 列表会缓存到 Redis 用于提交时校验。

**响应示例：**

```json
{
  "code": 200,
  "data": {
    "session_id": 1,
    "questions": [
      {
        "id": 1,
        "question": "MySQL 中什么是索引？",
        "type": "single",
        "options": ["A. 一种数据结构", "B. 一种查询", "C. 一种表", "D. 一种约束"]
      }
    ]
  }
}
```

> **注意：** 返回的题目不包含答案。

---

### 6.2 提交考试

```
POST /api/exam/submit
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `session_id` | int | 是 | 考试会话 ID |
| `answers` | array | 是 | 答案数组 |
| `answers[].question_id` | int | 是 | 题目 ID |
| `answers[].user_answer` | string | 是 | 用户答案 |

> **说明：** 自动批改，计算得分和正确率，创建答题记录。

---

### 6.3 考试历史

```
GET /api/exam/history
```

**认证：** 必需（`authMiddleware`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `page` | int | 否 | 页码（默认 1） |
| `page_size` | int | 否 | 每页数量（默认 20） |

---

### 6.4 考试详情

```
GET /api/exam/session/:id
```

**认证：** 必需（`authMiddleware`）

> **说明：** 返回考试会话详情，包含每道题的答题记录。

---

### 6.5 更新考试会话

```
PUT /api/exam/session/:id
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `score` | int | 否 | 分数 |
| `correct_count` | int | 否 | 正确数 |
| `status` | string | 否 | 状态 |

---

## 7. 收藏系统

### 7.1 切换收藏状态

```
POST /api/favorites/toggle
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `question_id` | int | 是 | 题目 ID |

> **说明：** 已收藏则取消收藏，未收藏则添加收藏。

---

### 7.2 收藏列表

```
GET /api/favorites
```

**认证：** 必需（`authMiddleware`）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `page` | int | 否 | 页码（默认 1） |
| `page_size` | int | 否 | 每页数量（默认 20） |

---

### 7.3 检查收藏状态

```
GET /api/favorites/check/:question_id
```

**认证：** 必需（`authMiddleware`）

---

## 8. 留言板

### 8.1 发布留言

```
POST /api/feedback
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `content` | string | 是 | 留言内容 |

---

### 8.2 获取留言列表

```
GET /api/feedback
```

**认证：** 可选（`optionalAuth`）

> **说明：** 置顶留言优先显示，每条留言包含嵌套回复。最多返回 200 条。手机号脱敏显示（如 `138****1234`）。

---

### 8.3 回复留言

```
POST /api/feedback/:id/reply
```

**认证：** 必需（`authMiddleware`）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `content` | string | 是 | 回复内容 |
| `parent_id` | int | 否 | 父回复 ID（支持嵌套回复） |

---

### 8.4 删除留言

```
DELETE /api/feedback/:id
```

**认证：** 必需（`authMiddleware`）

> **说明：** 仅留言作者或管理员可删除。

---

### 8.5 删除回复

```
DELETE /api/feedback/reply/:replyId
```

**认证：** 必需（`authMiddleware`）

> **说明：** 仅回复作者或管理员可删除。

---

### 8.6 置顶/取消置顶留言

```
PUT /api/feedback/:id/pin
```

**认证：** 必需（`adminMiddleware`，仅管理员）

---

## 9. AI 导入题目

### 9.1 导入题目（AI 生成）

```
POST /api/questions/import
```

**认证：** 必需（`authMiddleware`）

**请求体：** `multipart/form-data`

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `file` | file | 是 | 文档文件（PDF/DOCX/TXT，最大 20MB） |
| `module_id` | int | 是 | 目标模块 ID |
| `count` | int | 否 | 期望生成题目数量（默认 5） |
| `difficulty` | string | 否 | 难度：`easy`、`medium`、`hard`（默认 `medium`） |
| `types` | string | 否 | 题目类型，逗号分隔（默认 `single,multiple,judge,fill`） |

> **说明：** 使用 OpenAI 从文档中提取内容并生成题目。首次调用返回预览（不保存），确认后再次调用相同参数即可保存到数据库。

**响应示例（预览）：**

```json
{
  "code": 200,
  "data": {
    "preview": true,
    "questions": [
      {
        "question": "MySQL 中什么是索引？",
        "type": "single",
        "options": "A. 一种数据结构|B. 一种查询|C. 一种表|D. 一种约束",
        "answer": "A",
        "analysis": "索引是一种数据结构..."
      }
    ],
    "message": "以上为AI生成的题目预览，确认无误后请再次调用相同接口保存"
  }
}
```

---

## 10. 参考资料

### 10.1 上传参考资料

```
POST /api/reference/upload
```

**认证：** 必需（`adminMiddleware`，仅管理员）

**请求体：** `multipart/form-data`

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `file` | file | 是 | 文件（最大 50MB） |
| `title` | string | 否 | 标题 |

---

### 10.2 获取参考资料列表

```
GET /api/reference
```

**认证：** 可选（`optionalAuth`）

---

### 10.3 删除参考资料

```
DELETE /api/reference/:id
```

**认证：** 必需（`authMiddleware`）

> **说明：** 仅上传者或管理员可删除。

---

### 10.4 预览参考资料

```
GET /api/reference/preview/:id
```

**认证：** 可选（`optionalAuth`）

> **说明：** DOCX 文件转换为 HTML，TXT 直接返回文本，PDF/图片返回文件 URL。

---

## 11. 管理后台

### 11.1 系统概览统计

```
GET /api/admin/stats/overview
```

**认证：** 必需（`adminMiddleware`，仅管理员）

**响应示例：**

```json
{
  "code": 200,
  "data": {
    "total_users": 100,
    "total_questions": 500,
    "total_modules": 20,
    "today_answers": 50,
    "today_new_users": 3
  }
}
```

> **注意：** `total_questions` 已排除软删除的题目。

---

### 11.2 各模块题目统计

```
GET /api/admin/stats/modules
```

**认证：** 必需（`adminMiddleware`，仅管理员）

> **注意：** 已排除软删除的题目。

---

### 11.3 用户列表

```
GET /api/admin/users
```

**认证：** 必需（`adminMiddleware`，仅管理员）

**查询参数：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `keyword` | string | 否 | 搜索关键词（昵称或账号） |
| `page` | int | 否 | 页码（默认 1） |
| `page_size` | int | 否 | 每页数量（默认 20） |

---

### 11.4 启用/禁用用户

```
PUT /api/admin/users/:id/status
```

**认证：** 必需（`adminMiddleware`，仅管理员）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `status` | int | 是 | 状态：`1`（启用）、`0`（禁用） |

---

### 11.5 重置用户密码

```
PUT /api/admin/users/:id/reset-password
```

**认证：** 必需（`adminMiddleware`，仅管理员）

**请求体：**

| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| `newPassword` | string | 是 | 新密码 |

---

## 附录

### 通用响应格式

```json
// 成功
{
  "code": 200,
  "message": "操作成功",
  "data": { ... }
}

// 错误
{
  "code": 400,
  "message": "错误描述"
}
```

### HTTP 状态码说明

| 状态码 | 说明 |
|--------|------|
| 200 | 成功 |
| 400 | 请求参数错误 |
| 401 | 未认证或 Token 无效 |
| 403 | 无权限 |
| 404 | 资源不存在 |
| 429 | 请求过于频繁（登录锁定） |
| 500 | 服务器内部错误 |

### 中间件说明

| 中间件 | 说明 |
|--------|------|
| `optionalAuth` | 可选认证，有 Token 则解析用户信息，无 Token 也可访问 |
| `authMiddleware` | 必需认证，需在请求头携带有效 Token |
| `adminMiddleware` | 管理员权限，需用户角色为 `admin` |

### 修炼等级系统

| 等级 | 称号 | 所需答题数 |
|------|------|-----------|
| 0 | 凡人 | 0 |
| 1 | 练气期·练气一层 | 10 |
| 2 | 练气期·练气二层 | 30 |
| 3 | 练气期·练气三层 | 60 |
| 4 | 筑基期·筑基初期 | 100 |
| 5 | 筑基期·筑基中期 | 150 |
| 6 | 筑基期·筑基后期 | 210 |
| 7 | 金丹期·金丹初期 | 280 |
| 8 | 金丹期·金丹中期 | 360 |
| 9 | 金丹期·金丹后期 | 450 |
| 10+ | 元婴期·元婴初期起 | 每级 +100 |
