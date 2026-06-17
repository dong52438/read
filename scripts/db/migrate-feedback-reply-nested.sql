-- 给 feedback_replies 表添加 parent_reply_id 字段，支持对回复的回复
ALTER TABLE `feedback_replies`
  ADD COLUMN `parent_reply_id` INT DEFAULT NULL COMMENT '被回复的回复ID（空=直接回复留言）',
  ADD COLUMN `parent_user_id` INT DEFAULT NULL COMMENT '被回复的用户ID',
  ADD COLUMN `parent_nickname` VARCHAR(50) DEFAULT '' COMMENT '被回复的用户昵称',
  ADD INDEX `idx_parent` (`parent_reply_id`);
