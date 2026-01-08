/**
 * urknows VSCode Extension 主入口
 */
import * as vscode from 'vscode';
import * as path from 'path';
import { ConfigManager } from './config/ConfigManager';
import { TaskManager } from './services/TaskManager';
import { UrknowsExecutor } from './services/UrknowsExecutor';
import { DocumentHttpServer } from './services/HttpServer';
import { ClaudeSkillsConverter } from './services/ClaudeSkillsConverter';
import { ConfigUI } from './ui/ConfigUI';
import { TaskMonitor } from './ui/TaskMonitor';
import { DocumentViewer } from './ui/DocumentViewer';
import { MainWebview } from './ui/MainWebview';
import { MainViewProvider } from './ui/MainViewProvider';
import { DocumentManager } from './services/DocumentManager';
import { Logger } from './utils/Logger';
import { BinaryManager } from './utils/BinaryManager';
import { UrknowsConfig, TaskConfig } from './types';

let context: vscode.ExtensionContext;
let configManager: ConfigManager;
let taskManager: TaskManager;
let urknowsExecutor: UrknowsExecutor;
let configUI: ConfigUI;
let taskMonitor: TaskMonitor;
let documentViewer: DocumentViewer;
let documentManager: DocumentManager;
let mainWebview: MainWebview;
let mainViewProvider: MainViewProvider;

/**
 * 激活扩展
 */
export async function activate(extensionContext: vscode.ExtensionContext) {
  context = extensionContext;
  Logger.initialize('urknows');
  Logger.info('urknows extension is now active!');

  // 初始化管理器
  configManager = new ConfigManager(context);
  await configManager.initialize();

  taskManager = new TaskManager();
  urknowsExecutor = new UrknowsExecutor(taskManager);
  configUI = new ConfigUI(configManager);
  taskMonitor = new TaskMonitor(taskManager);
  
  // 监听配置变化，更新状态栏
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration(async (e) => {
      if (e.affectsConfiguration('urknows')) {
        await configManager.loadConfig();
        configUI.updateStatusBar();
      }
    })
  );
  documentViewer = new DocumentViewer();
  documentManager = new DocumentManager(taskManager);
  mainWebview = new MainWebview(configManager, taskManager);
  
  // 注册主视图提供者
  mainViewProvider = new MainViewProvider(taskManager, configManager);
  context.subscriptions.push(
    vscode.window.createTreeView('urknowsMain', {
      treeDataProvider: mainViewProvider
    })
  );
  context.subscriptions.push(
    vscode.window.createTreeView('urknowsTasks', {
      treeDataProvider: mainViewProvider
    })
  );

  // 检查二进制文件
  const binaryExists = await BinaryManager.binaryExists();
  if (!binaryExists) {
    vscode.window.showWarningMessage(
      'urknows 二进制文件未找到。请确保已正确安装插件。'
    );
    Logger.warn('urknows binary not found');
  }

  // 创建主页状态栏项（保留原有的）
  const mainStatusBarItem = vscode.window.createStatusBarItem(
    vscode.StatusBarAlignment.Right,
    100
  );
  mainStatusBarItem.text = '$(book) urknows';
  mainStatusBarItem.tooltip = 'urknows - 代码文档生成工具\n点击打开主页';
  mainStatusBarItem.command = 'urknows.openMain';
  mainStatusBarItem.show();
  context.subscriptions.push(mainStatusBarItem);
  
  // 配置 UI 的状态栏项由 ConfigUI 自己管理
  context.subscriptions.push(configUI);

  // 注册命令
  const commands = [
    vscode.commands.registerCommand('urknows.openConfig', () => {
      configUI.showConfigMenu();
    }),
    
    vscode.commands.registerCommand('urknows.configure', () => {
      configUI.showConfigMenu();
    }),

    vscode.commands.registerCommand('urknows.generateDoc', async () => {
      await handleGenerateDoc();
    }),

    vscode.commands.registerCommand('urknows.viewDocs', async () => {
      await handleViewDocs();
    }),

    vscode.commands.registerCommand('urknows.exportSkills', async () => {
      await handleExportSkills();
    }),

    vscode.commands.registerCommand('urknows.viewTasks', () => {
      taskMonitor.createOrShow(context);
    }),

    vscode.commands.registerCommand('urknows.openMain', () => {
      mainWebview.createOrShow(context);
    }),

    vscode.commands.registerCommand('urknows.viewTaskDetail', (taskId: string) => {
      const task = taskManager.getTask(taskId);
      if (task) {
        taskMonitor.createOrShow(context);
      }
    }),

    vscode.commands.registerCommand('urknows.retryTask', (taskId: string) => {
      const newTask = taskManager.retryTask(taskId);
      if (newTask) {
        vscode.commands.executeCommand('urknows.generateDoc');
      }
    })
  ];

  commands.forEach(command => context.subscriptions.push(command));

  // 注册清理函数
  context.subscriptions.push({
    dispose: () => {
      Logger.dispose();
      documentViewer.stopServer();
    }
  });
}

/**
 * 处理生成文档命令
 */
async function handleGenerateDoc(inputPath?: string): Promise<void> {
  try {
    // 获取配置
    const config = configManager.getConfig();
    const validation = configManager.validateConfig(config);

    if (!validation.valid) {
      vscode.window.showErrorMessage(
        `配置无效: ${validation.errors.join(', ')}\n请先配置 urknows。`,
        '配置'
      ).then(selection => {
        if (selection === '配置') {
          configUI.showConfigMenu();
        }
      });
      return;
    }

    // 选择输入目录
    let selectedInputPath: string | undefined = inputPath;
    
    if (!selectedInputPath) {
      // 让用户选择目录
      const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
      const defaultUri = workspaceFolder?.uri || vscode.Uri.file(process.cwd());
      
      const selectedFolders = await vscode.window.showOpenDialog({
        canSelectFiles: false,
        canSelectFolders: true,
        canSelectMany: false,
        openLabel: '选择要生成文档的目录',
        defaultUri: defaultUri
      });

      if (!selectedFolders || selectedFolders.length === 0) {
        return; // 用户取消
      }

      selectedInputPath = selectedFolders[0].fsPath;
    }

    // 选择输出目录
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    const defaultUri = workspaceFolder?.uri || vscode.Uri.file(process.cwd());
    
    const selectedFolders = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: '选择文档输出目录',
      defaultUri: defaultUri
    });

    if (!selectedFolders || selectedFolders.length === 0) {
      return; // 用户取消
    }

    const outputPath = selectedFolders[0].fsPath;

    // 创建任务
    const task = taskManager.createTask(
      `生成文档 - ${path.basename(selectedInputPath)} - ${new Date().toLocaleString()}`
    );
    task.status = 'running' as any;

    // 打开任务监控
    taskMonitor.createOrShow(context);

    // 执行生成
    const fullConfig: TaskConfig = {
      ...config,
      inputPath: selectedInputPath,
      outputPath: outputPath
    } as TaskConfig;

    urknowsExecutor
      .execute(fullConfig, task.id, progressInfo => {
        // 进度更新已在 TaskManager 中处理
        // 尝试从进度信息中提取统计信息
        if (progressInfo.message) {
          const filesMatch = progressInfo.message.match(/(\d+)\s*个文件/);
          const modulesMatch = progressInfo.message.match(/(\d+)\s*个模块/);
          
          if (filesMatch || modulesMatch) {
            taskManager.updateStatistics(task.id, {
              filesAnalyzed: filesMatch ? parseInt(filesMatch[1]) : undefined,
              modulesGenerated: modulesMatch ? parseInt(modulesMatch[1]) : undefined
            });
          }
        }
      })
      .then(result => {
        if (result.success) {
          // 更新最终统计信息
          taskManager.updateStatistics(task.id, {
            duration: Date.now() - task.startTime
          });
          
          taskManager.completeTask(task.id, true, result.outputPath);
          vscode.window.showInformationMessage(
            `文档生成成功！输出目录: ${result.outputPath}`
          );
        } else {
          taskManager.completeTask(task.id, false, undefined, result.error);
          vscode.window.showErrorMessage(`文档生成失败: ${result.error}`);
        }
      })
      .catch(error => {
        const errorMessage = error instanceof Error ? error.message : String(error);
        taskManager.completeTask(task.id, false, undefined, errorMessage);
        vscode.window.showErrorMessage(`文档生成失败: ${errorMessage}`);
      });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    Logger.error('Failed to generate doc', error);
    vscode.window.showErrorMessage(`生成文档失败: ${errorMessage}`);
  }
}

/**
 * 处理查看文档命令
 */
async function handleViewDocs(docPath?: string): Promise<void> {
  try {
    let selectedPath: string | undefined = docPath;

    if (!selectedPath) {
      // 获取所有文档
      const documents = await documentManager.getAllDocuments();

      if (documents.length === 0) {
        vscode.window.showInformationMessage('暂无已生成的文档');
        return;
      }

      // 让用户选择文档
      const items = documents.map(doc => ({
        label: doc.name,
        description: doc.path,
        detail: doc.taskName ? `任务: ${doc.taskName}` : undefined,
        value: doc.path
      }));

      const selected = await vscode.window.showQuickPick(items, {
        placeHolder: '选择要预览的文档',
        matchOnDescription: true
      });

      if (!selected) {
        return; // 用户取消
      }

      selectedPath = selected.value;
    }

    // 验证文档路径
    const isValid = await documentManager.validateDocument(selectedPath);
    if (!isValid) {
      vscode.window.showErrorMessage('文档目录无效或不存在');
      return;
    }

    await documentViewer.viewDocument(selectedPath);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    Logger.error('Failed to view docs', error);
    vscode.window.showErrorMessage(`查看文档失败: ${errorMessage}`);
  }
}

/**
 * 处理导出 Skills 命令
 */
async function handleExportSkills(): Promise<void> {
  try {
    // 获取配置
    const config = configManager.getConfig();
    const validation = configManager.validateConfig(config);

    if (!validation.valid) {
      vscode.window.showErrorMessage(
        `配置无效: ${validation.errors.join(', ')}\n请先配置 urknows。`,
        '配置'
      ).then(selection => {
        if (selection === '配置') {
          configUI.showConfigMenu();
        }
      });
      return;
    }

    // 让用户选择文档目录
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    const defaultUri = workspaceFolder?.uri || vscode.Uri.file(process.cwd());
    
    const selectedFolders = await vscode.window.showOpenDialog({
      canSelectFiles: false,
      canSelectFolders: true,
      canSelectMany: false,
      openLabel: '选择文档目录',
      defaultUri: defaultUri
    });

    if (!selectedFolders || selectedFolders.length === 0) {
      return; // 用户取消
    }

    const outputPath = selectedFolders[0].fsPath;

    // 选择输出位置
    const outputType = await vscode.window.showQuickPick(
      [
        { label: '项目目录 (.claude/skills/)', value: 'project' },
        { label: '个人目录 (~/.claude/skills/)', value: 'personal' }
      ],
      { placeHolder: '选择输出位置' }
    );

    if (!outputType) {
      return;
    }

    let skillsOutputDir: string;

    if (outputType.value === 'project') {
      skillsOutputDir = workspaceFolder
        ? `${workspaceFolder.uri.fsPath}/.claude/skills`
        : './.claude/skills';
    } else {
      const homeDir = process.env.HOME || process.env.USERPROFILE || '';
      skillsOutputDir = `${homeDir}/.claude/skills`;
    }

    // 执行转换
    const converter = new ClaudeSkillsConverter(config as UrknowsConfig, {
      includeOverview: true,
      includeModules: true,
      outputType: outputType.value as 'project' | 'personal'
    });

    vscode.window.withProgress(
      {
        location: vscode.ProgressLocation.Notification,
        title: '正在转换为 Claude Skills...',
        cancellable: false
      },
      async () => {
        const result = await converter.convert(outputPath, skillsOutputDir);

        if (result.success) {
          vscode.window.showInformationMessage(
            `Claude Skill 已导出: ${result.skillPath}`
          );
        } else {
          vscode.window.showErrorMessage(`导出失败: ${result.error}`);
        }
      }
    );
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    Logger.error('Failed to export skills', error);
    vscode.window.showErrorMessage(`导出 Skills 失败: ${errorMessage}`);
  }
}

/**
 * 停用扩展
 */
export function deactivate() {
  Logger.info('urknows extension is now deactivated');
  documentViewer.stopServer();
}

