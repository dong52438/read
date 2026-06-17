-- 题库隔离改造：modules 和 questions 表新增 user_id 字段
-- user_id 为 NULL 代表官方公共题库，有值代表对应用户个人私有题库

-- modules 表新增 user_id 字段
ALTER TABLE `modules` ADD COLUMN `user_id` INT DEFAULT NULL COMMENT '归属用户ID，NULL为官方公共模块，有值为用户个人私有模块' AFTER `description`;
ALTER TABLE `modules` ADD INDEX `idx_user_id` (`user_id`);

-- questions 表新增 user_id 字段
ALTER TABLE `questions` ADD COLUMN `user_id` INT DEFAULT NULL COMMENT '归属用户ID，NULL为官方公共题目，有值为用户个人私有题目' AFTER `created_by`;
ALTER TABLE `questions` ADD INDEX `idx_q_user_id` (`user_id`);
