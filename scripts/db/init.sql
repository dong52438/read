-- 三端互联刷题系统 - 数据库初始化脚本
-- 包含所有迁移的完整表结构
-- 数据库名：刷题系统（UTF-8编码）

CREATE DATABASE IF NOT EXISTS `刷题系统` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE `刷题系统`;

-- ========== 用户表（users） ==========
CREATE TABLE IF NOT EXISTS `users` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `phone` VARCHAR(20) UNIQUE COMMENT '手机号',
  `email` VARCHAR(100) UNIQUE COMMENT '邮箱',
  `password` VARCHAR(255) NOT NULL COMMENT '加密后的密码',
  `nickname` VARCHAR(50) COMMENT '昵称',
  `avatar` VARCHAR(500) DEFAULT NULL COMMENT '头像URL',
  `role` ENUM('user', 'admin') DEFAULT 'user' COMMENT '角色：user-普通用户 admin-管理员',
  `status` ENUM('active', 'disabled') DEFAULT 'active' COMMENT '状态：active-正常 disabled-禁用',
  `study_time` INT DEFAULT 0 COMMENT '累计学习时长（秒）',
  `questions_answered` INT DEFAULT 0 COMMENT '累计答题数量',
  `cultivation_level` INT DEFAULT 0 COMMENT '修仙者等级（0=凡人，1-36=练气~大乘）',
  `cultivation_title` VARCHAR(20) DEFAULT '凡人' COMMENT '修仙者称号',
  `ai_api_key` VARCHAR(500) DEFAULT NULL COMMENT 'AI API Key（加密存储）',
  `ai_provider` VARCHAR(50) DEFAULT NULL COMMENT 'AI 服务商',
  `ai_base_url` VARCHAR(200) DEFAULT NULL COMMENT 'AI API 基础地址',
  `ai_model` VARCHAR(100) DEFAULT NULL COMMENT 'AI 模型名称',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
  `last_login` TIMESTAMP NULL COMMENT '最后登录时间',
  INDEX `idx_phone` (`phone`),
  INDEX `idx_email` (`email`),
  INDEX `idx_role` (`role`),
  INDEX `idx_cultivation_level` (`cultivation_level`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='用户表';

-- 预置管理员账号（手机号: 13800000000，密码: admin123）
INSERT IGNORE INTO `users` (`phone`, `password`, `nickname`, `role`, `status`) VALUES
('13800000000', '$2b$10$Tlz4/qhK3eIYxU06L0P8HOOZR1MWUR/tqBqJ8PXk.tQ5dZAPQ9kDa', '系统管理员', 'admin', 'active');

-- ========== 模块表（modules） ==========
CREATE TABLE IF NOT EXISTS `modules` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(100) NOT NULL COMMENT '模块名称',
  `description` TEXT COMMENT '模块简介',
  `user_id` INT DEFAULT NULL COMMENT '归属用户ID，NULL为官方公共模块，有值为用户个人私有模块',
  INDEX `idx_user_id` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='刷题模块表';

-- ========== 题目表（questions） ==========
CREATE TABLE IF NOT EXISTS `questions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `module_id` INT NOT NULL COMMENT '关联模块ID',
  `type` ENUM('choice', 'judge', 'essay') NOT NULL COMMENT '题型：choice-选择题 judge-判断题 essay-简答题',
  `content` TEXT NOT NULL COMMENT '题目内容',
  `options` JSON COMMENT '选择题选项（JSON格式）',
  `answer` TEXT NOT NULL COMMENT '标准答案',
  `file_path` VARCHAR(255) COMMENT '上传文件路径',
  `created_by` INT NULL COMMENT '创建者用户ID',
  `user_id` INT DEFAULT NULL COMMENT '归属用户ID，NULL为官方公共题目，有值为用户个人私有题目',
  `sort_order` INT DEFAULT 0 COMMENT '排序序号',
  `deleted_at` TIMESTAMP NULL COMMENT '软删除时间（回收站）',
  FOREIGN KEY (`module_id`) REFERENCES `modules`(`id`) ON DELETE CASCADE,
  INDEX `idx_q_user_id` (`user_id`),
  INDEX `idx_deleted_at` (`deleted_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='题目表';

-- ========== 答题记录表（answer_records） ==========
CREATE TABLE IF NOT EXISTS `answer_records` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '用户ID',
  `question_id` INT NOT NULL COMMENT '题目ID',
  `module_id` INT COMMENT '模块ID（冗余，便于统计）',
  `selected_answer` TEXT NOT NULL COMMENT '用户选择的答案',
  `is_correct` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否正确：0-错误 1-正确',
  `session_id` INT COMMENT '考试会话ID（可选）',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '答题时间',
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE,
  INDEX `idx_user_module` (`user_id`, `module_id`),
  INDEX `idx_user_question` (`user_id`, `question_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='答题记录表';

-- ========== 收藏表（favorites） ==========
CREATE TABLE IF NOT EXISTS `favorites` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '用户ID',
  `question_id` INT NOT NULL COMMENT '题目ID',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '收藏时间',
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_user_question` (`user_id`, `question_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='收藏表';

-- ========== 题目掌握度表（question_mastery） ==========
CREATE TABLE IF NOT EXISTS `question_mastery` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '用户ID',
  `question_id` INT NOT NULL COMMENT '题目ID',
  `mastery` ENUM('known','vague','unfamiliar','forgot') DEFAULT NULL COMMENT '掌握程度',
  `review_level` INT DEFAULT 0 COMMENT '复习等级(0-7)，对应艾宾浩斯间隔',
  `next_review_at` DATETIME NULL COMMENT '下次复习时间',
  `review_count` INT DEFAULT 0 COMMENT '累计复习次数',
  `last_review_at` DATETIME NULL COMMENT '上次复习时间',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_user_question` (`user_id`, `question_id`),
  INDEX `idx_next_review` (`user_id`, `next_review_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='题目掌握度表';

-- ========== 建议反馈表（feedback） ==========
CREATE TABLE IF NOT EXISTS `feedback` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '用户ID',
  `nickname` VARCHAR(50) DEFAULT '' COMMENT '用户昵称',
  `type` VARCHAR(20) DEFAULT '其他' COMMENT '建议类型',
  `title` VARCHAR(200) NOT NULL COMMENT '标题',
  `content` TEXT NOT NULL COMMENT '详细描述',
  `contact` VARCHAR(100) DEFAULT '' COMMENT '联系方式',
  `status` ENUM('pending', 'read', 'done') DEFAULT 'pending' COMMENT '状态',
  `is_pinned` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否置顶 0=否 1=是',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_status` (`status`),
  INDEX `idx_created` (`created_at`),
  INDEX `idx_pinned_created` (`is_pinned`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='建议反馈表';

-- ========== 反馈回复表（feedback_replies） ==========
CREATE TABLE IF NOT EXISTS `feedback_replies` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `feedback_id` INT NOT NULL COMMENT '关联反馈ID',
  `user_id` INT NOT NULL COMMENT '回复用户ID',
  `nickname` VARCHAR(50) DEFAULT '' COMMENT '回复用户昵称',
  `content` TEXT NOT NULL COMMENT '回复内容',
  `parent_reply_id` INT DEFAULT NULL COMMENT '被回复的回复ID（空=直接回复留言）',
  `parent_user_id` INT DEFAULT NULL COMMENT '被回复的用户ID',
  `parent_nickname` VARCHAR(50) DEFAULT '' COMMENT '被回复的用户昵称',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`feedback_id`) REFERENCES `feedback`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_feedback` (`feedback_id`),
  INDEX `idx_created` (`created_at`),
  INDEX `idx_parent` (`parent_reply_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='反馈回复表';

-- ========== 题目参考文件表（reference_files） ==========
CREATE TABLE IF NOT EXISTS `reference_files` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '上传用户ID',
  `original_name` VARCHAR(255) NOT NULL COMMENT '原始文件名',
  `stored_name` VARCHAR(255) NOT NULL COMMENT '存储文件名',
  `file_path` VARCHAR(500) NOT NULL COMMENT '文件路径',
  `file_size` INT DEFAULT 0 COMMENT '文件大小（字节）',
  `mime_type` VARCHAR(100) DEFAULT '' COMMENT '文件MIME类型',
  `description` VARCHAR(500) DEFAULT '' COMMENT '文件描述',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_user` (`user_id`),
  INDEX `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='题目参考文件表';

-- ========== 插入模块数据 ==========
INSERT IGNORE INTO `modules` (`id`, `name`, `description`) VALUES
(1, '计算机基础', '计算机基础知识选择题题库'),
(2, '英语语法', '英语判断简答题练习'),
(3, '数学运算', '数学运算练习题'),
(4, '软测基础题', '软件测试基础理论知识题库'),
(5, 'MySQL', 'MySQL数据库相关题目'),
(6, 'Linux', 'Linux操作系统相关题目'),
(7, 'Python', 'Python编程语言相关题目'),
(8, 'Selenium', 'Selenium自动化测试相关题目');

-- ========== 插入示例题目数据 ==========
INSERT IGNORE INTO `questions` (`id`, `module_id`, `type`, `content`, `options`, `answer`, `file_path`) VALUES
-- 计算机基础
(1, 1, 'choice', '计算机最小存储单位是？', '{"A": "bit", "B": "byte", "C": "MB", "D": "GB"}', 'A', NULL),
(2, 1, 'choice', '以下哪个是操作系统？', '{"A": "Word", "B": "Windows", "C": "Excel", "D": "Photoshop"}', 'B', NULL),
(3, 1, 'judge', 'CPU是计算机的中央处理器。', NULL, '正确', NULL),
-- 英语语法
(4, 2, 'judge', '英语中"apple"是水果。', NULL, '正确', NULL),
(5, 2, 'essay', '请简述一般过去时的用法。', NULL, '一般过去时表示过去某个时间发生的动作或存在的状态，动词用过去式形式。', NULL),
-- 数学运算
(6, 3, 'choice', '2 + 3 × 4 = ？', '{"A": "14", "B": "20", "C": "24", "D": "9"}', 'A', NULL),
-- 软测基础题
(7, 4, 'choice', '软件测试的目的是什么？', '{"A": "证明程序没有错误", "B": "发现程序中的错误", "C": "提高程序运行速度", "D": "优化程序界面"}', 'B', NULL),
(8, 4, 'choice', '以下哪个属于黑盒测试方法？', '{"A": "语句覆盖", "B": "判定覆盖", "C": "等价类划分", "D": "路径覆盖"}', 'C', NULL),
(9, 4, 'judge', '单元测试属于白盒测试。', NULL, '正确', NULL),
-- MySQL
(10, 5, 'choice', 'MySQL中，查询所有记录用哪个关键字？', '{"A": "SELECT", "B": "UPDATE", "C": "DELETE", "D": "INSERT"}', 'A', NULL),
(11, 5, 'choice', 'MySQL中，用于删除表的命令是？', '{"A": "DELETE TABLE", "B": "DROP TABLE", "C": "REMOVE TABLE", "D": "CLEAR TABLE"}', 'B', NULL),
(12, 5, 'judge', 'MySQL支持事务处理。', NULL, '正确', NULL),
-- Linux
(13, 6, 'choice', 'Linux中，查看当前目录下文件的命令是？', '{"A": "dir", "B": "ls", "C": "list", "D": "show"}', 'B', NULL),
(14, 6, 'choice', 'Linux中，创建目录的命令是？', '{"A": "mkdir", "B": "crdir", "C": "makedir", "D": "newdir"}', 'A', NULL),
(15, 6, 'judge', 'Linux中"rm -rf"命令可以删除非空目录。', NULL, '正确', NULL),
-- Python
(16, 7, 'choice', 'Python中，输出语句用哪个函数？', '{"A": "output()", "B": "print()", "C": "echo()", "D": "write()"}', 'B', NULL),
(17, 7, 'choice', 'Python中，列表用哪种符号表示？', '{"A": "()", "B": "[]", "C": "{}", "D": "<>"}', 'B', NULL),
(18, 7, 'essay', '请简述Python中列表和元组的区别。', NULL, '列表可变（可增删改），用[]表示；元组不可变，用()表示。', NULL),
-- Selenium
(19, 8, 'choice', 'Selenium中，定位元素的常用方法是什么？', '{"A": "findElement()", "B": "getElement()", "C": "locateElement()", "D": "searchElement()"}', 'A', NULL),
(20, 8, 'choice', 'Selenium支持哪种浏览器驱动？', '{"A": "ChromeDriver", "B": "IEdriver", "C": "FirefoxDriver", "D": "以上都是"}', 'D', NULL),
(21, 8, 'judge', 'Selenium只能用于Web自动化测试。', NULL, '正确', NULL);
