/**
 * 二进制文件管理器
 */
import * as path from 'path';
import * as fs from 'fs';
import { Logger } from './Logger';

export class BinaryManager {
  private static readonly BINARY_DIR = path.join(__dirname, '../../resources/urknows');

  /**
   * 获取二进制文件路径
   */
  static getBinaryPath(): string {
    const platform = process.platform;
    const arch = process.arch;

    let binaryName: string;

    if (platform === 'win32') {
      binaryName = 'urknows.exe';
    } else if (platform === 'darwin') {
      if (arch === 'arm64') {
        binaryName = 'urknows-darwin-arm64';
      } else {
        binaryName = 'urknows';
      }
    } else {
      binaryName = 'urknows';
    }

    const binaryPath = path.join(this.BINARY_DIR, binaryName);
    return binaryPath;
  }

  /**
   * 检查二进制文件是否存在
   */
  static async binaryExists(): Promise<boolean> {
    const binaryPath = this.getBinaryPath();
    try {
      await fs.promises.access(binaryPath, fs.constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 验证二进制文件完整性
   */
  static async validateBinary(): Promise<boolean> {
    const exists = await this.binaryExists();
    if (!exists) {
      Logger.warn(`Binary not found at: ${this.getBinaryPath()}`);
      return false;
    }

    // 检查文件是否可执行（在 Unix 系统上）
    if (process.platform !== 'win32') {
      try {
        const stats = await fs.promises.stat(this.getBinaryPath());
        // 检查是否有执行权限
        const mode = stats.mode;
        const isExecutable = (mode & parseInt('111', 8)) !== 0;
        if (!isExecutable) {
          Logger.warn('Binary file is not executable');
          return false;
        }
      } catch (error) {
        Logger.error('Failed to check binary permissions', error);
        return false;
      }
    }

    return true;
  }

  /**
   * 获取二进制文件信息
   */
  static async getBinaryInfo(): Promise<{ path: string; exists: boolean; size?: number }> {
    const binaryPath = this.getBinaryPath();
    const exists = await this.binaryExists();

    if (!exists) {
      return { path: binaryPath, exists: false };
    }

    try {
      const stats = await fs.promises.stat(binaryPath);
      return {
        path: binaryPath,
        exists: true,
        size: stats.size
      };
    } catch (error) {
      Logger.error('Failed to get binary info', error);
      return { path: binaryPath, exists: true };
    }
  }
}

