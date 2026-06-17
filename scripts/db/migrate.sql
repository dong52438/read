-- 数据库迁移脚本 - 更新现有表结构
-- 在已有数据库上执行，添加新字段

USE `刷题系统`;

-- ========== 更新 users 表 ==========

-- 添加 role 字段
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `role` ENUM('user', 'admin') DEFAULT 'user' COMMENT '角色' AFTER `nickname`;

-- 添加 status 字段
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `status` ENUM('active', 'disabled') DEFAULT 'active' COMMENT '状态' AFTER `role`;

-- 添加 study_time 字段
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `study_time` INT DEFAULT 0 COMMENT '累计学习时长（秒）' AFTER `status`;

-- 添加索引
ALTER TABLE `users` ADD INDEX IF NOT EXISTS `idx_role` (`role`);

-- 如果旧表有 username 字段但没有 phone/email，添加它们
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `phone` VARCHAR(20) UNIQUE COMMENT '手机号' AFTER `id`;
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `email` VARCHAR(100) UNIQUE COMMENT '邮箱' AFTER `phone`;
ALTER TABLE `users` ADD INDEX IF NOT EXISTS `idx_phone` (`phone`);
ALTER TABLE `users` ADD INDEX IF NOT EXISTS `idx_email` (`email`);

-- ========== 更新 modules 表 ==========
ALTER TABLE `modules` ADD COLUMN IF NOT EXISTS `question_count` INT DEFAULT 0 COMMENT '题目数量' AFTER `description`;

-- ========== 更新 exam_sessions 表 ==========
ALTER TABLE `exam_sessions` ADD COLUMN IF NOT EXISTS `exam_name` VARCHAR(100) COMMENT '考试名称' AFTER `module_id`;
ALTER TABLE `exam_sessions` ADD COLUMN IF NOT EXISTS `time_limit` INT DEFAULT 0 COMMENT '考试时间限制（分钟）' AFTER `score`;
ALTER TABLE `exam_sessions` ADD COLUMN IF NOT EXISTS `start_time` TIMESTAMP NULL COMMENT '考试开始时间' AFTER `time_limit`;
ALTER TABLE `exam_sessions` ADD COLUMN IF NOT EXISTS `end_time` TIMESTAMP NULL COMMENT '考试结束时间' AFTER `start_time`;

-- ========== 新增表 ==========

-- 错题本表
CREATE TABLE IF NOT EXISTS `error_book` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '用户ID',
  `question_id` INT NOT NULL COMMENT '题目ID',
  `module_id` INT COMMENT '模块ID',
  `user_answer` TEXT COMMENT '用户错误答案',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '记录时间',
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE,
  UNIQUE KEY `uk_user_question` (`user_id`, `question_id`),
  INDEX `idx_user_module` (`user_id`, `module_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='错题本表';

-- 题目纠错表
CREATE TABLE IF NOT EXISTS `error_corrections` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '提交用户ID',
  `question_id` INT NOT NULL COMMENT '题目ID',
  `correction_content` TEXT NOT NULL COMMENT '纠错内容',
  `status` ENUM('pending', 'accepted', 'rejected') DEFAULT 'pending' COMMENT '处理状态',
  `admin_reply` TEXT COMMENT '管理员回复',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '提交时间',
  `processed_at` TIMESTAMP NULL COMMENT '处理时间',
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`question_id`) REFERENCES `questions`(`id`) ON DELETE CASCADE,
  INDEX `idx_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='题目纠错表';

-- 学习时长记录表
CREATE TABLE IF NOT EXISTS `study_sessions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '用户ID',
  `duration` INT NOT NULL DEFAULT 0 COMMENT '学习时长（秒）',
  `start_time` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '开始时间',
  `end_time` TIMESTAMP NULL COMMENT '结束时间',
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_user_time` (`user_id`, `start_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='学习时长记录表';

-- 练习会话表（支持进度保存）
CREATE TABLE IF NOT EXISTS `practice_sessions` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '用户ID',
  `module_id` INT NOT NULL COMMENT '模块ID',
  `practice_mode` ENUM('sequential', 'random', 'wrong', 'favorite', 'unanswered') NOT NULL COMMENT '练习模式',
  `current_index` INT DEFAULT 0 COMMENT '当前题目索引',
  `total_questions` INT DEFAULT 0 COMMENT '总题数',
  `completed_count` INT DEFAULT 0 COMMENT '已完成数',
  `status` ENUM('in_progress', 'completed') DEFAULT 'in_progress' COMMENT '状态',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`module_id`) REFERENCES `modules`(`id`) ON DELETE CASCADE,
  INDEX `idx_user_status` (`user_id`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='练习会话表';

-- ========== 插入管理员账号（如果不存在） ==========
INSERT IGNORE INTO `users` (`phone`, `password`, `nickname`, `role`, `status`) VALUES
('13800000000', '$2b$10$Tlz4/qhK3eIYxU06L0P8HOOZR1MWUR/tqBqJ8PXk.tQ5dZAPQ9kDa', '系统管理员', 'admin', 'active');

-- ========== 更新模块题目数量 ==========
UPDATE `modules` m SET `question_count` = (
  SELECT COUNT(*) FROM `questions` q WHERE q.module_id = m.id
);
