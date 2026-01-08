/**
 * 配置验证器
 */
import { UrknowsConfig } from '../types';

export class ConfigValidator {
  /**
   * 验证配置是否有效
   */
  static validate(config: Partial<UrknowsConfig>): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    // 验证 API Key
    if (!config.apiKey || config.apiKey.trim().length === 0) {
      errors.push('API Key 不能为空');
    }

    // 验证 Base URL
    if (!config.baseUrl || config.baseUrl.trim().length === 0) {
      errors.push('Base URL 不能为空');
    } else {
      try {
        new URL(config.baseUrl);
      } catch {
        errors.push('Base URL 格式无效');
      }
    }

    // 验证模型名称
    if (!config.model || config.model.trim().length === 0) {
      errors.push('模型名称不能为空');
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证 API Key 格式（基础检查）
   */
  static validateApiKey(apiKey: string): boolean {
    if (!apiKey || apiKey.trim().length === 0) {
      return false;
    }
    // 基础格式检查：至少包含一些字符
    return apiKey.trim().length >= 10;
  }

  /**
   * 验证 URL 格式
   */
  static validateUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 验证路径格式
   */
  static validatePath(inputPath: string): boolean {
    if (!inputPath || inputPath.trim().length === 0) {
      return false;
    }
    // 路径不能包含非法字符
    const invalidChars = /[<>:"|?*\x00-\x1f]/;
    return !invalidChars.test(inputPath);
  }
}

