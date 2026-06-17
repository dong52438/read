-- 建议反馈表
CREATE TABLE IF NOT EXISTS `feedback` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '用户ID',
  `nickname` VARCHAR(50) DEFAULT '' COMMENT '用户昵称',
  `type` VARCHAR(20) DEFAULT '其他' COMMENT '建议类型',
  `title` VARCHAR(200) NOT NULL COMMENT '标题',
  `content` TEXT NOT NULL COMMENT '详细描述',
  `contact` VARCHAR(100) DEFAULT '' COMMENT '联系方式',
  `status` ENUM('pending', 'read', 'done') DEFAULT 'pending' COMMENT '状态',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_status` (`status`),
  INDEX `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='建议反馈表';
