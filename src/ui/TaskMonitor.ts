/**
 * 任务监控界面控制器
 */
import * as vscode from 'vscode';
import * as path from 'path';
import { Task, WebviewMessage, ExtensionMessage } from '../types';
import { TaskManager } from '../services/TaskManager';
import { Logger } from '../utils/Logger';
import { loadHtmlTemplate } from '../utils/WebviewUtils';

export class TaskMonitor {
  private panel: vscode.WebviewPanel | undefined;
  private taskManager: TaskManager;
  private disposables: vscode.Disposable[] = [];
  private context: vscode.ExtensionContext | undefined;

  constructor(taskManager: TaskManager) {
    this.taskManager = taskManager;

    // 监听任务事件
    this.taskManager.on('taskCreated', () => this.refresh());
    this.taskManager.on('taskUpdated', () => this.refresh());
    this.taskManager.on('taskCompleted', () => this.refresh());
  }

  /**
   * 创建或显示任务监控面板
   */
  createOrShow(context: vscode.ExtensionContext): void {
    this.context = context;
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    if (this.panel) {
      this.panel.reveal(column);
      return;
    }

    this.panel = vscode.window.createWebviewPanel(
      'urknowsTasks',
      'urknows 任务监控',
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.file(path.join(context.extensionPath, 'media'))
        ]
      }
    );

    this.panel.webview.html = this.getHtmlForWebview(this.panel.webview, context);

    this.panel.webview.onDidReceiveMessage(
      async (message: WebviewMessage) => {
        await this.handleMessage(message);
      },
      null,
      this.disposables
    );

    this.panel.onDidDispose(
      () => {
        this.panel = undefined;
        this.disposables.forEach(d => d.dispose());
        this.disposables = [];
      },
      null,
      this.disposables
    );

    this.refresh();
  }

  /**
   * 处理消息
   */
  private async handleMessage(message: WebviewMessage): Promise<void> {
    switch (message.type) {
      case 'cancelTask':
        await this.cancelTask(message.data.taskId);
        break;
      case 'retryTask':
        await this.retryTask(message.data.taskId);
        break;
      case 'viewLogs':
        await this.viewLogs(message.data.taskId);
        break;
      case 'viewResult':
        await this.viewResult(message.data.taskId);
        break;
      case 'deleteTask':
        await this.deleteTask(message.data.taskId);
        break;
      case 'loadTasks':
        this.refresh();
        break;
      default:
        Logger.warn(`Unknown message type: ${message.type}`);
    }
  }

  /**
   * 取消任务
   */
  private async cancelTask(taskId: string): Promise<void> {
    this.taskManager.cancelTask(taskId);
    this.refresh();
  }

  /**
   * 重试任务
   */
  private async retryTask(taskId: string): Promise<void> {
    const newTask = this.taskManager.retryTask(taskId);
    if (newTask) {
      vscode.window.showInformationMessage('任务已添加到重试队列');
      // 触发重新执行（需要在 extension.ts 中处理）
      vscode.commands.executeCommand('urknows.generateDoc');
    } else {
      vscode.window.showWarningMessage('无法重试该任务');
    }
    this.refresh();
  }

  /**
   * 查看日志
   */
  private async viewLogs(taskId: string): Promise<void> {
    const task = this.taskManager.getTask(taskId);
    if (!task || !this.context) {
      return;
    }

    // 创建日志查看面板
    const panel = vscode.window.createWebviewPanel(
      'urknowsLogs',
      `日志 - ${task.name}`,
      vscode.ViewColumn.Two,
      {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.file(path.join(this.context.extensionPath, 'media'))
        ]
      }
    );

    // 使用外部 HTML 模板
    const html = loadHtmlTemplate(panel.webview, this.context, 'logs');
    panel.webview.html = html;

    // 发送日志数据
    setTimeout(() => {
      const message: ExtensionMessage = {
        type: 'logsLoaded',
        data: task.logs
      };
      panel.webview.postMessage(message);
    }, 100);
  }

  /**
   * 查看结果
   */
  private async viewResult(taskId: string): Promise<void> {
    const task = this.taskManager.getTask(taskId);
    if (!task || !task.outputPath) {
      vscode.window.showWarningMessage('该任务没有输出路径');
      return;
    }

    // 打开输出目录
    const uri = vscode.Uri.file(task.outputPath);
    vscode.commands.executeCommand('revealInExplorer', uri);
  }

  /**
   * 删除任务
   */
  private async deleteTask(taskId: string): Promise<void> {
    this.taskManager.deleteTask(taskId);
    this.refresh();
  }

  /**
   * 刷新任务列表
   */
  private refresh(): void {
    if (!this.panel) {
      return;
    }

    const tasks = this.taskManager.getAllTasks();
    const message: ExtensionMessage = {
      type: 'taskUpdated',
      data: tasks
    };

    this.panel.webview.postMessage(message);
  }

  /**
   * 获取 Webview HTML
   */
  private getHtmlForWebview(webview: vscode.Webview, context: vscode.ExtensionContext): string {
    return loadHtmlTemplate(webview, context, 'tasks');
  }

  dispose(): void {
    if (this.panel) {
      this.panel.dispose();
    }
    this.disposables.forEach(d => d.dispose());
  }
}

