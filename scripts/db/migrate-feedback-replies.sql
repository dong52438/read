-- 反馈回复表（留言板回复功能）
CREATE TABLE IF NOT EXISTS `feedback_replies` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `feedback_id` INT NOT NULL COMMENT '关联反馈ID',
  `user_id` INT NOT NULL COMMENT '回复用户ID',
  `nickname` VARCHAR(50) DEFAULT '' COMMENT '回复用户昵称',
  `content` TEXT NOT NULL COMMENT '回复内容',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`feedback_id`) REFERENCES `feedback`(`id`) ON DELETE CASCADE,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_feedback` (`feedback_id`),
  INDEX `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='反馈回复表';
