/**
 * 主视图提供者 - 活动栏视图
 */
import * as vscode from 'vscode';
import { Task, TaskStatus } from '../types';
import { TaskManager } from '../services/TaskManager';
import { ConfigManager } from '../config/ConfigManager';

export class MainViewProvider implements vscode.TreeDataProvider<TreeItem> {
  private _onDidChangeTreeData: vscode.EventEmitter<TreeItem | undefined | null | void> = new vscode.EventEmitter<TreeItem | undefined | null | void>();
  readonly onDidChangeTreeData: vscode.Event<TreeItem | undefined | null | void> = this._onDidChangeTreeData.event;

  constructor(
    private taskManager: TaskManager,
    private configManager: ConfigManager
  ) {
    // 监听任务变化
    this.taskManager.on('taskCreated', () => this.refresh());
    this.taskManager.on('taskUpdated', () => this.refresh());
    this.taskManager.on('taskCompleted', () => this.refresh());
  }

  refresh(): void {
    this._onDidChangeTreeData.fire();
  }

  getTreeItem(element: TreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: TreeItem): Thenable<TreeItem[]> {
    if (!element) {
      // 根节点
      return Promise.resolve([
        new TreeItem('主页', 'home', vscode.TreeItemCollapsibleState.None, {
          command: 'urknows.openMain',
          title: '打开主页'
        }, undefined, new vscode.ThemeIcon('home')),
        new TreeItem('配置', 'config', vscode.TreeItemCollapsibleState.None, {
          command: 'urknows.openConfig',
          title: '打开配置'
        }, undefined, new vscode.ThemeIcon('settings-gear')),
        new TreeItem('任务', 'tasks', vscode.TreeItemCollapsibleState.Collapsed, undefined, undefined, new vscode.ThemeIcon('list-unordered')),
        new TreeItem('文档', 'docs', vscode.TreeItemCollapsibleState.None, {
          command: 'urknows.viewDocs',
          title: '查看文档'
        }, undefined, new vscode.ThemeIcon('book')),
        new TreeItem('导出 Skills', 'skills', vscode.TreeItemCollapsibleState.None, {
          command: 'urknows.exportSkills',
          title: '导出 Skills'
        }, undefined, new vscode.ThemeIcon('package'))
      ]);
    }

    if (element.contextValue === 'tasks') {
      // 任务列表
      const tasks = this.taskManager.getAllTasks();
      if (tasks.length === 0) {
        return Promise.resolve([
          new TreeItem('暂无任务', 'empty', vscode.TreeItemCollapsibleState.None)
        ]);
      }

      return Promise.resolve(
        tasks.map(task => {
          const icon = this.getTaskIcon(task.status);
          return new TreeItem(
            task.name,
            'task',
            vscode.TreeItemCollapsibleState.None,
            {
              command: 'urknows.viewTaskDetail',
              title: '查看任务详情',
              arguments: [task.id]
            },
            task.status,
            icon
          );
        })
      );
    }

    return Promise.resolve([]);
  }

  private getTaskIcon(status: TaskStatus): vscode.ThemeIcon {
    switch (status) {
      case TaskStatus.RUNNING:
        return new vscode.ThemeIcon('sync', new vscode.ThemeColor('charts.blue'));
      case TaskStatus.SUCCESS:
        return new vscode.ThemeIcon('check', new vscode.ThemeColor('charts.green'));
      case TaskStatus.FAILED:
        return new vscode.ThemeIcon('error', new vscode.ThemeColor('charts.red'));
      case TaskStatus.CANCELLED:
        return new vscode.ThemeIcon('circle-slash', new vscode.ThemeColor('charts.grey'));
      default:
        return new vscode.ThemeIcon('clock');
    }
  }
}

class TreeItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly contextValue: string,
    public readonly collapsibleState: vscode.TreeItemCollapsibleState,
    public readonly command?: vscode.Command,
    public readonly status?: string,
    public readonly iconPath?: vscode.ThemeIcon | vscode.Uri | { light: vscode.Uri; dark: vscode.Uri }
  ) {
    super(label, collapsibleState);

    this.tooltip = label;
    this.contextValue = contextValue;
    this.iconPath = iconPath;

    if (status) {
      this.description = status;
    }
  }
}

