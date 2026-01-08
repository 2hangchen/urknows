/**
 * 日志工具类
 */
import * as vscode from 'vscode';

export class Logger {
  private static outputChannel: vscode.OutputChannel;

  static initialize(channelName: string = 'urknows') {
    this.outputChannel = vscode.window.createOutputChannel(channelName);
  }

  static info(message: string, ...args: any[]) {
    const timestamp = new Date().toISOString();
    const logMessage = `[INFO] [${timestamp}] ${message}`;
    console.log(logMessage, ...args);
    this.outputChannel?.appendLine(logMessage);
  }

  static warn(message: string, ...args: any[]) {
    const timestamp = new Date().toISOString();
    const logMessage = `[WARN] [${timestamp}] ${message}`;
    console.warn(logMessage, ...args);
    this.outputChannel?.appendLine(logMessage);
  }

  static error(message: string, ...args: any[]) {
    const timestamp = new Date().toISOString();
    const logMessage = `[ERROR] [${timestamp}] ${message}`;
    console.error(logMessage, ...args);
    this.outputChannel?.appendLine(logMessage);
  }

  static debug(message: string, ...args: any[]) {
    const timestamp = new Date().toISOString();
    const logMessage = `[DEBUG] [${timestamp}] ${message}`;
    console.debug(logMessage, ...args);
    this.outputChannel?.appendLine(logMessage);
  }

  static show() {
    this.outputChannel?.show();
  }

  static dispose() {
    this.outputChannel?.dispose();
  }
}

