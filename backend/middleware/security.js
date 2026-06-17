/**
 * 安全中间件 - 登录限流与账号锁定
 * 使用内存存储，服务重启后重置（生产环境建议用 Redis）
 */

// 登录失败记录 { 'ip:account': { count, lastFail, lockedUntil } }
const failRecords = new Map();

// 清理过期记录（每10分钟）
setInterval(() => {
  const now = Date.now();
  for (const [key, record] of failRecords) {
    // 清理超过1小时的记录
    if (now - record.lastFail > 3600000) {
      failRecords.delete(key);
    }
  }
}, 600000);

const MAX_FAIL_COUNT = 5;        // 最大失败次数
const LOCK_DURATION = 15 * 60 * 1000;  // 锁定时长15分钟
const FAIL_WINDOW = 15 * 60 * 1000;    // 失败计数窗口15分钟

/**
 * 检查账号是否被锁定
 */
function checkAccountLock(req, res, next) {
  const { account } = req.body;
  if (!account) return next();

  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const key = `${ip}:${account}`;
  const record = failRecords.get(key);

  if (!record) return next();

  const now = Date.now();

  // 检查是否在锁定期
  if (record.lockedUntil && now < record.lockedUntil) {
    const remainMinutes = Math.ceil((record.lockedUntil - now) / 60000);
    return res.status(429).json({
      code: 429,
      message: `账号已锁定，请 ${remainMinutes} 分钟后再试`
    });
  }

  // 锁定期已过，重置计数
  if (record.lockedUntil && now >= record.lockedUntil) {
    failRecords.delete(key);
  }

  next();
}

/**
 * 记录登录失败
 */
function recordLoginFail(ip, account) {
  const key = `${ip}:${account}`;
  const now = Date.now();
  let record = failRecords.get(key);

  if (!record) {
    record = { count: 0, lastFail: 0, lockedUntil: null };
    failRecords.set(key, record);
  }

  // 如果上次失败超过窗口期，重置计数
  if (now - record.lastFail > FAIL_WINDOW) {
    record.count = 0;
  }

  record.count++;
  record.lastFail = now;

  // 超过最大失败次数，锁定账号
  if (record.count >= MAX_FAIL_COUNT) {
    record.lockedUntil = now + LOCK_DURATION;
    console.warn(`[安全] 账号 ${account} 因连续 ${MAX_FAIL_COUNT} 次登录失败被锁定，IP: ${ip}`);
  }

  return record;
}

/**
 * 登录成功后清除失败记录
 */
function clearLoginFail(ip, account) {
  const key = `${ip}:${account}`;
  failRecords.delete(key);
}

/**
 * 获取登录失败信息（用于前端提示剩余次数）
 */
function getFailInfo(ip, account) {
  const key = `${ip}:${account}`;
  const record = failRecords.get(key);
  if (!record) return null;

  const now = Date.now();
  if (record.lockedUntil && now < record.lockedUntil) {
    return { locked: true, remainMinutes: Math.ceil((record.lockedUntil - now) / 60000) };
  }
  if (record.count > 0 && now - record.lastFail <= FAIL_WINDOW) {
    return { locked: false, failCount: record.count, maxFails: MAX_FAIL_COUNT };
  }
  return null;
}

module.exports = {
  checkAccountLock,
  recordLoginFail,
  clearLoginFail,
  getFailInfo,
  MAX_FAIL_COUNT
};
