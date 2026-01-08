/**
 * 主页面控制器 - 整合所有功能的入口页面
 */
import * as vscode from 'vscode';
import * as path from 'path';
import { UrknowsConfig, WebviewMessage, ExtensionMessage } from '../types';
import { ConfigManager } from '../config/ConfigManager';
import { TaskManager } from '../services/TaskManager';
import { Logger } from '../utils/Logger';
import { loadHtmlTemplate } from '../utils/WebviewUtils';

export class MainWebview {
  private panel: vscode.WebviewPanel | undefined;
  private configManager: ConfigManager;
  private taskManager: TaskManager;
  private disposables: vscode.Disposable[] = [];

  constructor(configManager: ConfigManager, taskManager: TaskManager) {
    this.configManager = configManager;
    this.taskManager = taskManager;

    // 监听任务变化
    this.taskManager.on('taskCreated', () => this.refreshTasks());
    this.taskManager.on('taskUpdated', () => this.refreshTasks());
    this.taskManager.on('taskCompleted', () => this.refreshTasks());
  }

  /**
   * 创建或显示主页面
   */
  createOrShow(context: vscode.ExtensionContext): void {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    if (this.panel) {
      this.panel.reveal(column);
      return;
    }

    // 创建新的面板
    this.panel = vscode.window.createWebviewPanel(
      'urknowsMain',
      'urknows - 主页',
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.file(path.join(context.extensionPath, 'media'))
        ],
        retainContextWhenHidden: true
      }
    );

    // 设置初始内容
    this.panel.webview.html = this.getHtmlForWebview(this.panel.webview, context);

    // 处理消息
    this.panel.webview.onDidReceiveMessage(
      async (message: WebviewMessage) => {
        await this.handleMessage(message);
      },
      null,
      this.disposables
    );

    // 面板关闭时清理
    this.panel.onDidDispose(
      () => {
        this.panel = undefined;
        this.disposables.forEach(d => d.dispose());
        this.disposables = [];
      },
      null,
      this.disposables
    );

    // 加载初始数据（异步执行，不阻塞面板创建）
    // 使用 setTimeout 确保面板完全初始化后再加载数据
    setTimeout(() => {
      this.loadInitialData().catch(error => {
        Logger.error('Failed to load initial data', error);
        // 即使失败，也发送一个空配置，避免前端一直等待
        if (this.panel) {
          this.panel.webview.postMessage({
            type: 'configLoaded',
            data: {
              config: this.configManager.getConfig(),
              tasks: [],
              runningTasks: [],
              historyTasks: [],
              stats: {
                totalTasks: 0,
                runningCount: 0,
                successCount: 0,
                failedCount: 0
              }
            }
          });
        }
      });
    }, 100); // 延迟100ms，确保webview完全初始化
  }

  /**
   * 处理来自 Webview 的消息
   */
  private async handleMessage(message: WebviewMessage): Promise<void> {
    switch (message.type) {
      case 'openConfig':
        vscode.commands.executeCommand('urknows.openConfig');
        break;

      case 'generateDoc':
        vscode.commands.executeCommand('urknows.generateDoc');
        break;

      case 'viewDocs':
        vscode.commands.executeCommand('urknows.viewDocs');
        break;

      case 'exportSkills':
        vscode.commands.executeCommand('urknows.exportSkills');
        break;

      case 'viewTasks':
        vscode.commands.executeCommand('urknows.viewTasks');
        break;

      case 'viewTaskDetail':
        if (message.data?.taskId) {
          await this.viewTaskDetail(message.data.taskId);
        }
        break;

      case 'retryTask':
        if (message.data?.taskId) {
          const newTask = this.taskManager.retryTask(message.data.taskId);
          if (newTask) {
            vscode.commands.executeCommand('urknows.generateDoc');
          }
        }
        break;

      case 'cancelTask':
        if (message.data?.taskId) {
          this.taskManager.cancelTask(message.data.taskId);
        }
        break;

      case 'loadData':
        await this.loadInitialData();
        break;

      default:
        Logger.warn(`Unknown message type: ${message.type}`);
    }
  }

  /**
   * 查看任务详情
   */
  private async viewTaskDetail(taskId: string): Promise<void> {
    const task = this.taskManager.getTask(taskId);
    if (!task) {
      return;
    }

    // 打开任务监控面板
    vscode.commands.executeCommand('urknows.viewTasks');
  }

  /**
   * 加载初始数据
   * 优化：先快速发送缓存的配置，然后异步加载最新配置并更新
   */
  private async loadInitialData(): Promise<void> {
    if (!this.panel) {
      return;
    }

    // 第一步：快速发送缓存的配置（同步操作，很快）
    const cachedConfig = this.configManager.getConfig();
    const tasks = this.taskManager.getAllTasks();
    const runningTasks = this.taskManager.getRunningTasks();
    const historyTasks = this.taskManager.getHistoryTasks();

    const initialMessage: ExtensionMessage = {
      type: 'configLoaded',
      data: {
        config: cachedConfig,
        tasks,
        runningTasks,
        historyTasks,
        stats: {
          totalTasks: tasks.length,
          runningCount: runningTasks.length,
          successCount: historyTasks.filter(t => t.status === 'success').length,
          failedCount: historyTasks.filter(t => t.status === 'failed').length
        }
      }
    };

    this.panel.webview.postMessage(initialMessage);
    Logger.info('Initial data (cached) sent to webview');

    // 第二步：异步加载最新配置（如果配置已加载，这个操作会很快完成）
    // 使用超时机制，避免长时间等待
    try {
      const loadConfigWithTimeout = Promise.race([
        this.configManager.loadConfig(),
        new Promise<Partial<UrknowsConfig>>((resolve) => {
          setTimeout(() => {
            Logger.warn('Config loading timeout, using cached config');
            resolve(this.configManager.getConfig());
          }, 500); // 500ms超时，更快响应
        })
      ]);

      const freshConfig = await loadConfigWithTimeout;
      
      // 如果配置有更新，再次发送
      if (this.panel && JSON.stringify(freshConfig) !== JSON.stringify(cachedConfig)) {
        const updatedMessage: ExtensionMessage = {
          type: 'configLoaded',
          data: {
            config: freshConfig,
            tasks: this.taskManager.getAllTasks(),
            runningTasks: this.taskManager.getRunningTasks(),
            historyTasks: this.taskManager.getHistoryTasks(),
            stats: {
              totalTasks: this.taskManager.getAllTasks().length,
              runningCount: this.taskManager.getRunningTasks().length,
              successCount: this.taskManager.getHistoryTasks().filter(t => t.status === 'success').length,
              failedCount: this.taskManager.getHistoryTasks().filter(t => t.status === 'failed').length
            }
          }
        };
        this.panel.webview.postMessage(updatedMessage);
        Logger.info('Config updated and sent to webview');
      }
    } catch (error) {
      Logger.error('Failed to load fresh config in loadInitialData', error);
      // 已发送缓存的配置，不影响用户体验
    }
  }

  /**
   * 刷新任务列表
   */
  private refreshTasks(): void {
    if (!this.panel) {
      return;
    }

    const tasks = this.taskManager.getAllTasks();
    const runningTasks = this.taskManager.getRunningTasks();
    const historyTasks = this.taskManager.getHistoryTasks();

    const message: ExtensionMessage = {
      type: 'taskUpdated',
      data: {
        tasks,
        runningTasks,
        historyTasks,
        stats: {
          totalTasks: tasks.length,
          runningCount: runningTasks.length,
          successCount: historyTasks.filter(t => t.status === 'success').length,
          failedCount: historyTasks.filter(t => t.status === 'failed').length
        }
      }
    };

    this.panel.webview.postMessage(message);
  }

  /**
   * 获取 Webview HTML 内容
   */
  private getHtmlForWebview(webview: vscode.Webview, context: vscode.ExtensionContext): string {
    return loadHtmlTemplate(webview, context, 'main');
  }

  /**
   * 释放资源
   */
  dispose(): void {
    if (this.panel) {
      this.panel.dispose();
    }
    this.disposables.forEach(d => d.dispose());
  }
}

