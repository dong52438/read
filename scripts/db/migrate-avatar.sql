-- 用户表新增头像字段
ALTER TABLE `users` ADD COLUMN `avatar` VARCHAR(500) DEFAULT NULL COMMENT '头像URL' AFTER `nickname`;
