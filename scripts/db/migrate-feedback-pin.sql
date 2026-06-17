-- 留言板置顶功能：添加 is_pinned 字段
ALTER TABLE `feedback`
  ADD COLUMN `is_pinned` TINYINT(1) NOT NULL DEFAULT 0 COMMENT '是否置顶 0=否 1=是' AFTER `status`,
  ADD INDEX `idx_pinned_created` (`is_pinned`, `created_at`);
