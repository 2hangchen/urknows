/**
 * 错误处理工具
 */
import * as vscode from 'vscode';
import { Logger } from './Logger';

export enum ErrorType {
  CONFIGURATION_ERROR = 'ConfigurationError',
  EXECUTION_ERROR = 'ExecutionError',
  NETWORK_ERROR = 'NetworkError',
  FILE_SYSTEM_ERROR = 'FileSystemError',
  VALIDATION_ERROR = 'ValidationError',
  BINARY_ERROR = 'BinaryError'
}

export class UrknowsExtensionError extends Error {
  constructor(
    public type: ErrorType,
    public message: string,
    public details?: any,
    public recoverable: boolean = false
  ) {
    super(message);
    this.name = 'UrknowsExtensionError';
  }
}

export class ErrorHandler {
  /**
   * 处理错误并显示用户友好的消息
   */
  static handleError(error: unknown, context?: string): void {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorType = this.classifyError(error);

    Logger.error(`Error in ${context || 'unknown context'}:`, error);

    // 根据错误类型显示不同的消息
    switch (errorType) {
      case ErrorType.CONFIGURATION_ERROR:
        this.showConfigurationError(errorMessage);
        break;
      case ErrorType.NETWORK_ERROR:
        this.showNetworkError(errorMessage);
        break;
      case ErrorType.FILE_SYSTEM_ERROR:
        this.showFileSystemError(errorMessage);
        break;
      case ErrorType.BINARY_ERROR:
        this.showBinaryError(errorMessage);
        break;
      default:
        this.showGenericError(errorMessage);
    }
  }

  /**
   * 分类错误
   */
  private static classifyError(error: unknown): ErrorType {
    if (error instanceof UrknowsExtensionError) {
      return error.type;
    }

    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorString = errorMessage.toLowerCase();

    if (errorString.includes('config') || errorString.includes('配置')) {
      return ErrorType.CONFIGURATION_ERROR;
    }
    if (errorString.includes('network') || errorString.includes('连接') || errorString.includes('timeout')) {
      return ErrorType.NETWORK_ERROR;
    }
    if (errorString.includes('file') || errorString.includes('path') || errorString.includes('permission')) {
      return ErrorType.FILE_SYSTEM_ERROR;
    }
    if (errorString.includes('binary') || errorString.includes('executable') || errorString.includes('二进制')) {
      return ErrorType.BINARY_ERROR;
    }

    return ErrorType.EXECUTION_ERROR;
  }

  /**
   * 显示配置错误
   */
  private static showConfigurationError(message: string): void {
    vscode.window.showErrorMessage(
      `配置错误: ${message}\n请检查配置设置。`,
      '打开配置'
    ).then(selection => {
      if (selection === '打开配置') {
        vscode.commands.executeCommand('urknows.openConfig');
      }
    });
  }

  /**
   * 显示网络错误
   */
  private static showNetworkError(message: string): void {
    vscode.window.showErrorMessage(
      `网络错误: ${message}\n请检查网络连接和 API 配置。`,
      '重试',
      '检查配置'
    ).then(selection => {
      if (selection === '检查配置') {
        vscode.commands.executeCommand('urknows.openConfig');
      }
    });
  }

  /**
   * 显示文件系统错误
   */
  private static showFileSystemError(message: string): void {
    vscode.window.showErrorMessage(
      `文件系统错误: ${message}\n请检查文件路径和权限。`
    );
  }

  /**
   * 显示二进制错误
   */
  private static showBinaryError(message: string): void {
    vscode.window.showErrorMessage(
      `urknows 二进制文件错误: ${message}\n请确保已正确安装插件。`
    );
  }

  /**
   * 显示通用错误
   */
  private static showGenericError(message: string): void {
    vscode.window.showErrorMessage(
      `发生错误: ${message}\n请查看输出面板获取详细信息。`,
      '查看日志'
    ).then(selection => {
      if (selection === '查看日志') {
        Logger.show();
      }
    });
  }

  /**
   * 获取错误恢复建议
   */
  static getRecoverySuggestions(error: unknown): string[] {
    const errorType = this.classifyError(error);
    const suggestions: string[] = [];

    switch (errorType) {
      case ErrorType.CONFIGURATION_ERROR:
        suggestions.push('检查 API Key 是否正确');
        suggestions.push('验证 Base URL 格式');
        suggestions.push('确认模型名称有效');
        break;
      case ErrorType.NETWORK_ERROR:
        suggestions.push('检查网络连接');
        suggestions.push('验证 API 端点可访问');
        suggestions.push('检查防火墙设置');
        break;
      case ErrorType.FILE_SYSTEM_ERROR:
        suggestions.push('检查文件路径是否存在');
        suggestions.push('验证文件权限');
        suggestions.push('确保有足够的磁盘空间');
        break;
      case ErrorType.BINARY_ERROR:
        suggestions.push('重新安装插件');
        suggestions.push('检查二进制文件完整性');
        break;
    }

    return suggestions;
  }
}

