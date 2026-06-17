-- 题目参考 - 文件上传表
CREATE TABLE IF NOT EXISTS `reference_files` (
  `id` INT AUTO_INCREMENT PRIMARY KEY,
  `user_id` INT NOT NULL COMMENT '上传用户ID',
  `original_name` VARCHAR(255) NOT NULL COMMENT '原始文件名',
  `stored_name` VARCHAR(255) NOT NULL COMMENT '存储文件名',
  `file_path` VARCHAR(500) NOT NULL COMMENT '文件路径',
  `file_size` INT DEFAULT 0 COMMENT '文件大小（字节）',
  `mime_type` VARCHAR(100) DEFAULT '' COMMENT '文件MIME类型',
  `description` VARCHAR(500) DEFAULT '' COMMENT '文件描述',
  `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
  INDEX `idx_user` (`user_id`),
  INDEX `idx_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COMMENT='题目参考文件表';
