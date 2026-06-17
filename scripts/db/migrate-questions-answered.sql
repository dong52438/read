-- 给 users 表添加 questions_answered 字段
ALTER TABLE `users`
  ADD COLUMN `questions_answered` INT DEFAULT 0 COMMENT '累计答题数量' AFTER `study_time`;

-- 从 answer_records 表初始化已有用户的答题数量
UPDATE `users` u
SET u.`questions_answered` = (
  SELECT COUNT(*) FROM `answer_records` ar WHERE ar.`user_id` = u.`id`
);
