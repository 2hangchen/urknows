/**
 * 路径工具类
 */
import * as path from 'path';
import * as vscode from 'vscode';

export class PathUtils {
  /**
   * 解析路径（支持 ~ 和相对路径）
   */
  static resolvePath(inputPath: string, basePath?: string): string {
    if (!inputPath) {
      return '';
    }

    // 处理 ~ 路径
    if (inputPath.startsWith('~')) {
      const homeDir = process.env.HOME || process.env.USERPROFILE || '';
      return path.join(homeDir, inputPath.slice(1));
    }

    // 如果是绝对路径，直接返回
    if (path.isAbsolute(inputPath)) {
      return inputPath;
    }

    // 相对路径，基于工作区根目录或指定基础路径
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    const base = basePath || workspaceFolder?.uri.fsPath || process.cwd();
    return path.resolve(base, inputPath);
  }

  /**
   * 规范化路径（统一使用正斜杠或反斜杠）
   */
  static normalizePath(inputPath: string): string {
    return path.normalize(inputPath);
  }

  /**
   * 确保目录存在
   */
  static async ensureDir(dirPath: string): Promise<void> {
    const fs = await import('fs/promises');
    try {
      await fs.mkdir(dirPath, { recursive: true });
    } catch (error) {
      throw new Error(`Failed to create directory: ${dirPath}`);
    }
  }

  /**
   * 检查路径是否存在
   */
  static async pathExists(filePath: string): Promise<boolean> {
    const fs = await import('fs/promises');
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取相对于工作区的路径
   */
  static getRelativePath(absolutePath: string): string {
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    if (!workspaceFolder) {
      return absolutePath;
    }

    const workspacePath = workspaceFolder.uri.fsPath;
    if (absolutePath.startsWith(workspacePath)) {
      return path.relative(workspacePath, absolutePath);
    }

    return absolutePath;
  }
}

