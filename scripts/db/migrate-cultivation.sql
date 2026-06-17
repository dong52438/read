-- 修仙者等级系统 - 数据库迁移脚本
-- 给 users 表添加 cultivation_level 字段

ALTER TABLE `users`
  ADD COLUMN `cultivation_level` INT DEFAULT 0 COMMENT '修仙者等级（0=凡人，1-36=练气~大乘）',
  ADD COLUMN `cultivation_title` VARCHAR(20) DEFAULT '凡人' COMMENT '修仙者称号',
  ADD INDEX `idx_cultivation_level` (`cultivation_level`);
