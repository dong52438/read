# 三端互联刷题系统 - 完整扩展实施计划

## 现有系统分析

### 已有功能
| 模块 | 状态 | 说明 |
|------|------|------|
| 用户认证 | ✅ 已完成 | 手机号/邮箱+密码注册登录，JWT 7天有效期 |
| 模块管理 | ⚠️ 基础 | 仅GET列表，无CRUD |
| 题目管理 | ⚠️ 基础 | 仅GET列表+POST新增，无编辑/删除/搜索 |
| 答题记录 | ✅ 已完成 | 单题/批量提交、历史、统计、进度 |
| 收藏功能 | ✅ 已完成 | 收藏/取消、列表、检查状态 |
| 考试模式 | ✅ 已完成 | 随机抽题、提交评分、历史详情 |
| 错题本 | ❌ 未实现 | - |
| 管理员系统 | ❌ 未实现 | - |
| 批量导入 | ❌ 未实现 | - |
| 全局搜索 | ❌ 未实现 | - |
| 题目纠错 | ❌ 未实现 | - |
| 离线刷题 | ❌ 未实现 | - |
| 性能安全 | ❌ 未实现 | - |

### 已有数据库表
- `modules` - 模块表
- `questions` - 题目表
- `users` - 用户表（phone/email/password/nickname/last_login）
- `answer_records` - 答题记录表
- `favorites` - 收藏表
- `exam_sessions` - 考试会话表

---

## 实施阶段（共14个Phase）

### Phase 1: 数据库扩展
**新增表：**
- `error_book` - 错题本表
- `error_corrections` - 题目纠错表
- `study_sessions` - 学习时长记录表
- `practice_sessions` - 练习会话表（支持进度保存）

**修改表：**
- `users` - 添加 `role` 字段（admin/user）、`status` 字段（active/disabled）、`study_time` 字段
- `modules` - 添加 `question_count` 冗余字段
- `exam_sessions` - 添加 `exam_name`、`time_limit`、`start_time`、`end_time` 字段

### Phase 2: 后端 - 管理员系统
**新增文件：**
- `backend/middleware/admin.js` - 管理员权限中间件
- `backend/routes/admin/users.js` - 用户管理API
- `backend/routes/admin/stats.js` - 系统统计API

**API端点：**
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/admin/users` | 用户列表（分页/搜索） |
| PUT | `/api/admin/users/:id/status` | 禁用/启用用户 |
| PUT | `/api/admin/users/:id/reset-password` | 重置用户密码 |
| GET | `/api/admin/stats/overview` | 系统总览统计 |
| GET | `/api/admin/stats/modules` | 各模块题目统计 |
| GET | `/api/admin/stats/leaderboard` | 做题量排行榜 |

### Phase 3: 后端 - 增强模块/题目CRUD
**修改文件：**
- `backend/routes/modules.js` - 添加CRUD + 搜索 + 统计
- `backend/routes/questions.js` - 添加编辑/删除/批量/搜索/导出/导入

**新增API端点：**
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/modules` | 新增模块 |
| PUT | `/api/modules/:id` | 编辑模块 |
| DELETE | `/api/modules/:id` | 删除模块 |
| DELETE | `/api/modules/batch` | 批量删除模块 |
| GET | `/api/modules/search` | 搜索模块 |
| PUT | `/api/questions/:id` | 编辑题目 |
| DELETE | `/api/questions/:id` | 删除题目 |
| DELETE | `/api/questions/batch` | 批量删除题目 |
| GET | `/api/questions/search` | 搜索题目 |
| GET | `/api/questions/export` | 导出Excel |
| POST | `/api/questions/import` | 批量导入 |
| POST | `/api/modules/import-standard` | 导入软测标准模块 |

### Phase 4: 后端 - 错题本/纠错/学习时长
**新增文件：**
- `backend/routes/error-book.js` - 错题本API
- `backend/routes/corrections.js` - 题目纠错API
- `backend/routes/study.js` - 学习时长API

**API端点：**
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/error-book` | 错题列表（分页/按模块） |
| DELETE | `/api/error-book/:id` | 删除错题 |
| DELETE | `/api/error-book/clear` | 清空错题本 |
| POST | `/api/corrections` | 提交纠错 |
| GET | `/api/corrections` | 纠错列表（管理员） |
| PUT | `/api/corrections/:id` | 处理纠错 |
| POST | `/api/study/start` | 开始学习计时 |
| POST | `/api/study/stop` | 停止学习计时 |
| GET | `/api/study/total` | 获取累计学习时长 |

### Phase 5: 后端 - 增强考试系统
**修改文件：**
- `backend/routes/exam.js` - 添加管理员创建考试、考试详情增强

**新增API端点：**
| 方法 | 路径 | 说明 |
|------|------|------|
| POST | `/api/exam/create` | 管理员创建考试 |
| GET | `/api/exam/list` | 考试列表（管理员） |
| PUT | `/api/exam/:id` | 编辑考试 |
| DELETE | `/api/exam/:id` | 删除考试 |
| POST | `/api/exam/:id/join` | 用户参加考试 |

### Phase 6: 后端 - 全局搜索/安全
**新增文件：**
- `backend/routes/search.js` - 全局搜索API
- `backend/middleware/rate-limit.js` - 请求频率限制
- `backend/middleware/sanitize.js` - 输入过滤

**API端点：**
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/search` | 全局搜索题目 |

### Phase 7: 后端 - 练习模式增强
**修改文件：**
- `backend/routes/answers.js` - 添加练习模式API

**新增API端点：**
| 方法 | 路径 | 说明 |
|------|------|------|
| GET | `/api/practice/sequential` | 顺序刷题 |
| GET | `/api/practice/random` | 随机刷题 |
| GET | `/api/practice/wrong` | 错题重练 |
| GET | `/api/practice/favorite` | 收藏刷题 |
| GET | `/api/practice/unanswered` | 未做题刷题 |
| POST | `/api/practice/save-progress` | 保存答题进度 |
| GET | `/api/practice/progress/:module_id` | 获取答题进度 |

### Phase 8-12: 前端/Flutter页面
详见各Phase的具体文件清单。

### Phase 13: 安全与性能
- express-rate-limit 请求频率限制
- xss 输入过滤
- helmet HTTP安全头
- 数据库索引优化
- 前端请求缓存

### Phase 14: 部署文档
- Windows/Linux部署步骤
- 数据库备份脚本
- 日志查看方法
- 常见问题排查

---

## 系统架构图

```mermaid
graph TB
    subgraph 客户端
        Web[Web管理端 + 用户端]
        APP[Flutter APP]
        MP[微信小程序]
    end
    
    subgraph 后端服务
        API[Express API Server]
        Auth[JWT认证中间件]
        Admin[管理员权限中间件]
        RateLimit[请求频率限制]
        Sanitize[输入过滤]
    end
    
    subgraph 数据层
        MySQL[(MySQL数据库)]
        Uploads[文件存储]
    end
    
    Web --> API
    APP --> API
    MP --> API
    
    API --> Auth
    API --> Admin
    API --> RateLimit
    API --> Sanitize
    
    API --> MySQL
    API --> Uploads
```

## 数据库ER图

```mermaid
erDiagram
    users ||--o{ answer_records : has
    users ||--o{ favorites : has
    users ||--o{ error_book : has
    users ||--o{ exam_sessions : has
    users ||--o{ study_sessions : has
    users ||--o{ error_corrections : submits
    
    modules ||--o{ questions : contains
    modules ||--o{ exam_sessions : belongs_to
    
    questions ||--o{ answer_records : answered_in
    questions ||--o{ favorites : favorited_in
    questions ||--o{ error_book : wrong_in
    questions ||--o{ error_corrections : corrected_in
    
    exam_sessions ||--o{ answer_records : contains
    
    users {
        int id PK
        varchar phone UK
        varchar email UK
        varchar password
        varchar nickname
        enum role
        enum status
        int study_time
        timestamp created_at
        timestamp last_login
    }
    
    modules {
        int id PK
        varchar name
        text description
        int question_count
    }
    
    questions {
        int id PK
        int module_id FK
        enum type
        text content
        json options
        text answer
        varchar file_path
    }
    
    answer_records {
        int id PK
        int user_id FK
        int question_id FK
        int module_id
        text selected_answer
        tinyint is_correct
        int session_id
        timestamp created_at
    }
    
    favorites {
        int id PK
        int user_id FK
        int question_id FK
        timestamp created_at
    }
    
    error_book {
        int id PK
        int user_id FK
        int question_id FK
        int module_id
        text user_answer
        timestamp created_at
    }
    
    exam_sessions {
        int id PK
        int user_id FK
        int module_id FK
        varchar exam_name
        enum status
        int total_questions
        int correct_count
        int score
        int time_limit
        timestamp start_time
        timestamp end_time
        timestamp created_at
        timestamp completed_at
    }
    
    error_corrections {
        int id PK
        int user_id FK
        int question_id FK
        text correction_content
        enum status
        text admin_reply
        timestamp created_at
        timestamp processed_at
    }
    
    study_sessions {
        int id PK
        int user_id FK
        int duration
        timestamp start_time
        timestamp end_time
    }
```

## 文件变更清单

### 新增文件（后端）
```
backend/middleware/admin.js
backend/middleware/rate-limit.js
backend/middleware/sanitize.js
backend/routes/admin/users.js
backend/routes/admin/stats.js
backend/routes/error-book.js
backend/routes/corrections.js
backend/routes/study.js
backend/routes/search.js
backend/routes/practice.js
backend/utils/excel.js
backend/utils/parser.js
```

### 修改文件（后端）
```
backend/init.sql          - 新增表 + 修改users/modules/exam_sessions
backend/app.js            - 注册新路由 + 中间件
backend/routes/modules.js - 增强CRUD
backend/routes/questions.js - 增强CRUD + 导入导出
backend/routes/exam.js    - 管理员创建考试
backend/routes/answers.js - 练习模式
backend/package.json      - 新增依赖
```

### 新增文件（前端）
```
frontend/src/views/admin/AdminModulesView.vue
frontend/src/views/admin/AdminQuestionsView.vue
frontend/src/views/admin/AdminUsersView.vue
frontend/src/views/admin/AdminStatsView.vue
frontend/src/views/admin/AdminExamsView.vue
frontend/src/views/PersonalCenterView.vue
frontend/src/views/ErrorBookView.vue
frontend/src/views/PracticeView.vue
frontend/src/views/SearchView.vue
frontend/src/views/ExamListView.vue
```

### 修改文件（前端）
```
frontend/src/api/index.js
frontend/src/router/index.js
frontend/src/App.vue
frontend/src/views/ModulesView.vue
frontend/src/views/QuestionsView.vue
frontend/src/views/ExamView.vue
frontend/src/views/LoginView.vue
```

### 新增文件（Flutter）
```
flutter_app/lib/pages/personal_center_page.dart
flutter_app/lib/pages/error_book_page.dart
flutter_app/lib/pages/search_page.dart
flutter_app/lib/pages/practice_page.dart
```

### 修改文件（Flutter）
```
flutter_app/lib/main.dart
flutter_app/lib/pages/home_page.dart
flutter_app/lib/pages/modules_page.dart
flutter_app/lib/pages/questions_page.dart
flutter_app/lib/pages/exam_page.dart
flutter_app/lib/services/api_config.dart
```

### 新增文件（文档）
```
plans/deployment.md
plans/backup.sh
plans/backup.bat
```
