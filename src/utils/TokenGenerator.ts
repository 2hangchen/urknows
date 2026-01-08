/**
 * urknows 令牌生成器
 * 
 * 用于生成验证令牌，确保只有插件可以调用编译后的 urknows.exe
 */

import * as crypto from 'crypto';

/**
 * 密钥（必须与 urknows/app/security.py 中的 _SECRET_KEY 保持一致）
 * 
 * 注意：这是编译时密钥，实际使用时应该从配置文件读取
 */
const SECRET_KEY = 'urknows_plugin_2024_secure_key_v1.0';

/**
 * 生成 urknows 验证令牌
 * 
 * 使用 HMAC-SHA256 算法，基于时间窗口（5分钟）生成令牌
 * 
 * @param timestamp 可选的时间戳（默认使用当前时间窗口）
 * @returns 十六进制编码的 HMAC-SHA256 令牌
 */
export function generateUrknowsToken(timestamp?: number): string {
  // 5分钟时间窗口（与 Python 端保持一致）
  if (timestamp === undefined) {
    timestamp = Math.floor(Date.now() / 1000 / 300);
  }
  
  const message = `urknows_plugin_${timestamp}`;
  const hmac = crypto.createHmac('sha256', SECRET_KEY);
  hmac.update(message);
  return hmac.digest('hex');
}

/**
 * 验证令牌是否有效（用于测试）
 * 
 * @param token 要验证的令牌
 * @returns 是否有效
 */
export function validateToken(token: string): boolean {
  // 检查当前时间窗口和前后一个时间窗口（允许时钟偏差）
  const currentWindow = Math.floor(Date.now() / 1000 / 300);
  
  for (let offset = -1; offset <= 1; offset++) {
    const expectedToken = generateUrknowsToken(currentWindow + offset);
    if (crypto.timingSafeEqual(
      Buffer.from(token, 'hex'),
      Buffer.from(expectedToken, 'hex')
    )) {
      return true;
    }
  }
  
  return false;
}

