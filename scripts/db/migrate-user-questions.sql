-- 为题目表添加创建者字段
ALTER TABLE `questions` ADD COLUMN `created_by` INT NULL COMMENT '创建者用户ID' AFTER `file_path`;
ALTER TABLE `questions` ADD FOREIGN KEY (`created_by`) REFERENCES `users`(`id`) ON DELETE SET NULL;
