-- 为 question_mastery 表添加间隔复习字段
ALTER TABLE `question_mastery`
  ADD COLUMN `review_level` INT DEFAULT 0 COMMENT '复习等级(0-7)，对应艾宾浩斯间隔' AFTER `mastery`,
  ADD COLUMN `next_review_at` DATETIME NULL COMMENT '下次复习时间' AFTER `review_level`,
  ADD COLUMN `review_count` INT DEFAULT 0 COMMENT '累计复习次数' AFTER `next_review_at`,
  ADD COLUMN `last_review_at` DATETIME NULL COMMENT '上次复习时间' AFTER `review_count`;

-- 添加索引便于查询到期复习题目
ALTER TABLE `question_mastery`
  ADD INDEX `idx_next_review` (`user_id`, `next_review_at`);
