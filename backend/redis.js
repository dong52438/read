const redis = require('redis');

let client = null;
let isConnected = false;

/**
 * 创建 Redis 客户端连接
 * 如果 Redis 不可用，系统自动降级为无缓存模式，不影响业务
 */
async function createClient() {
  try {
    const url = process.env.REDIS_URL || 'redis://localhost:6379';
    const password = process.env.REDIS_PASSWORD || undefined;

    client = redis.createClient({
      url,
      ...(password ? { password } : {})
    });

    client.on('error', (err) => {
      isConnected = false;
      console.warn('[Redis] 连接错误，系统将以无缓存模式运行:', err.message);
    });

    client.on('connect', () => {
      isConnected = true;
      console.log('[Redis] 已连接');
    });

    client.on('end', () => {
      isConnected = false;
      console.warn('[Redis] 连接已关闭');
    });

    await client.connect();
    isConnected = true;
  } catch (err) {
    isConnected = false;
    console.warn('[Redis] 无法连接，系统将以无缓存模式运行:', err.message);
  }
}

/**
 * 安全地获取缓存
 * Redis 不可用时返回 null，不抛出异常
 */
async function safeGet(key) {
  if (!isConnected || !client) return null;
  try {
    const value = await client.get(key);
    return value;
  } catch {
    return null;
  }
}

/**
 * 安全地设置缓存
 * @param {string} key - 缓存键
 * @param {string} value - 缓存值（JSON 字符串）
 * @param {number} ttl - 过期时间（秒），默认 3600（1小时）
 */
async function safeSet(key, value, ttl = 3600) {
  if (!isConnected || !client) return false;
  try {
    await client.set(key, value, { EX: ttl });
    return true;
  } catch {
    return false;
  }
}

/**
 * 安全地删除缓存
 */
async function safeDel(key) {
  if (!isConnected || !client) return false;
  try {
    await client.del(key);
    return true;
  } catch {
    return false;
  }
}

/**
 * 安全地批量删除匹配模式的缓存键
 * @param {string} pattern - 匹配模式，如 'modules:*'
 */
async function safeDelPattern(pattern) {
  if (!isConnected || !client) return false;
  try {
    const keys = await client.keys(pattern);
    if (keys.length > 0) {
      await client.del(keys);
    }
    return true;
  } catch {
    return false;
  }
}

module.exports = {
  createClient,
  safeGet,
  safeSet,
  safeDel,
  safeDelPattern,
  get isConnected() { return isConnected; }
};
