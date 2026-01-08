/**
 * 配置 UI - 使用 VSCode 原生 UI 组件
 */
import * as vscode from 'vscode';
import { ConfigManager } from '../config/ConfigManager';
import { UrknowsConfig } from '../types';
import { Logger } from '../utils/Logger';

export class ConfigUI {
  private statusBarItem: vscode.StatusBarItem;
  private configManager: ConfigManager;

  constructor(configManager: ConfigManager) {
    this.configManager = configManager;
    
    // 创建状态栏项（显示在右下角）
    this.statusBarItem = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      200
    );
    this.statusBarItem.command = 'urknows.configure';
    this.updateStatusBar();
  }

  /**
   * 显示配置菜单
   */
  async showConfigMenu(): Promise<void> {
    const config = this.configManager.getConfig();
    const validation = this.configManager.validateConfig(config);

    const items: vscode.QuickPickItem[] = [
      {
        label: '$(key) 设置 API Key',
        description: config.apiKey ? '已设置' : '未设置',
        detail: config.apiKey ? `当前: ${config.apiKey.substring(0, 8)}...` : '点击设置 API Key'
      },
      {
        label: '$(globe) 设置 Base URL',
        description: config.baseUrl || '未设置',
        detail: config.baseUrl || '点击设置 API Base URL'
      },
      {
        label: '$(code) 设置模型',
        description: config.model || '未设置',
        detail: config.model || '点击设置模型名称'
      },
      {
        label: '$(check) 验证配置',
        description: validation.valid ? '配置有效' : '配置无效',
        detail: validation.valid ? '所有配置项已正确设置' : validation.errors.join(', ')
      },
      {
        label: '$(sync) 从 urknows 加载配置',
        description: '从 ~/.urknows/config.json 重新加载',
        detail: '从 urknows 配置文件同步配置'
      },
      {
        label: '$(settings) 打开设置文件',
        description: '在编辑器中打开 settings.json',
        detail: '手动编辑 VSCode 设置'
      }
    ];

    const selected = await vscode.window.showQuickPick(items, {
      placeHolder: '选择配置操作',
      matchOnDescription: true,
      matchOnDetail: true
    });

    if (!selected) {
      return;
    }

    switch (selected.label) {
      case '$(key) 设置 API Key':
        await this.setApiKey();
        break;
      case '$(globe) 设置 Base URL':
        await this.setBaseUrl();
        break;
      case '$(code) 设置模型':
        await this.setModel();
        break;
      case '$(check) 验证配置':
        await this.validateConfig();
        break;
      case '$(sync) 从 urknows 加载配置':
        await this.loadFromUrknows();
        break;
      case '$(settings) 打开设置文件':
        await this.openSettings();
        break;
    }
  }

  /**
   * 设置 API Key
   */
  private async setApiKey(): Promise<void> {
    const currentConfig = this.configManager.getConfig();
    const currentValue = currentConfig.apiKey ? '***' + currentConfig.apiKey.slice(-4) : '';

    const input = await vscode.window.showInputBox({
      title: '设置 API Key',
      prompt: '请输入 LLM API Key',
      value: currentValue,
      password: true,
      ignoreFocusOut: true,
      validateInput: (value) => {
        if (!value || value.trim().length === 0) {
          return 'API Key 不能为空';
        }
        if (value.length < 10) {
          return 'API Key 长度至少为 10 个字符';
        }
        return null;
      }
    });

    if (input === undefined) {
      return; // 用户取消
    }

    try {
      // 显示保存进度
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: '正在保存 API Key...',
          cancellable: false
        },
        async () => {
          await this.configManager.updateConfig({ apiKey: input.trim() });
          // 等待配置真正保存完成后再更新状态栏
          await this.configManager.loadConfig();
          this.updateStatusBar();
        }
      );
      vscode.window.showInformationMessage('API Key 已保存');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`保存 API Key 失败: ${errorMessage}`);
      Logger.error('Failed to save API Key', error);
      // 即使失败也更新状态栏以反映当前状态
      this.updateStatusBar();
    }
  }

  /**
   * 设置 Base URL
   */
  private async setBaseUrl(): Promise<void> {
    const currentConfig = this.configManager.getConfig();
    const items: vscode.QuickPickItem[] = [
      {
        label: 'Anthropic',
        description: 'https://api.anthropic.com',
        detail: 'Claude API (默认)'
      },
      {
        label: 'OpenAI',
        description: 'https://api.openai.com/v1',
        detail: 'OpenAI API'
      },
      {
        label: '自定义',
        description: '输入自定义 URL',
        detail: '使用其他 API 服务'
      }
    ];

    const selected = await vscode.window.showQuickPick(items, {
      placeHolder: '选择或输入 Base URL',
      matchOnDescription: true
    });

    if (!selected) {
      return;
    }

    let baseUrl: string | undefined;

    if (selected.label === '自定义') {
      const input = await vscode.window.showInputBox({
        title: '设置 Base URL',
        prompt: '请输入 API Base URL',
        value: currentConfig.baseUrl || 'https://api.anthropic.com',
        ignoreFocusOut: true,
        validateInput: (value) => {
          if (!value || value.trim().length === 0) {
            return 'Base URL 不能为空';
          }
          try {
            new URL(value);
            return null;
          } catch {
            return '请输入有效的 URL';
          }
        }
      });

      if (input === undefined) {
        return;
      }
      baseUrl = input.trim();
    } else {
      baseUrl = selected.description;
    }

    try {
      // 显示保存进度
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: '正在保存 Base URL...',
          cancellable: false
        },
        async () => {
          await this.configManager.updateConfig({ baseUrl });
          // 等待配置真正保存完成后再更新状态栏
          await this.configManager.loadConfig();
          this.updateStatusBar();
        }
      );
      vscode.window.showInformationMessage(`Base URL 已设置为: ${baseUrl}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`保存 Base URL 失败: ${errorMessage}`);
      Logger.error('Failed to save Base URL', error);
      // 即使失败也更新状态栏以反映当前状态
      this.updateStatusBar();
    }
  }

  /**
   * 设置模型
   */
  private async setModel(): Promise<void> {
    const currentConfig = this.configManager.getConfig();
    const items: vscode.QuickPickItem[] = [
      {
        label: 'claude-sonnet-4',
        description: 'Claude Sonnet 4 (推荐)',
        detail: 'Anthropic 最新模型'
      },
      {
        label: 'claude-opus-4',
        description: 'Claude Opus 4',
        detail: 'Anthropic 最强模型'
      },
      {
        label: 'gpt-4',
        description: 'GPT-4',
        detail: 'OpenAI GPT-4'
      },
      {
        label: 'gpt-4-turbo',
        description: 'GPT-4 Turbo',
        detail: 'OpenAI GPT-4 Turbo'
      },
      {
        label: '自定义',
        description: '输入自定义模型名称',
        detail: '使用其他模型'
      }
    ];

    const selected = await vscode.window.showQuickPick(items, {
      placeHolder: '选择或输入模型名称',
      matchOnDescription: true
    });

    if (!selected) {
      return;
    }

    let model: string | undefined;

    if (selected.label === '自定义') {
      const input = await vscode.window.showInputBox({
        title: '设置模型',
        prompt: '请输入模型名称',
        value: currentConfig.model || 'claude-sonnet-4',
        ignoreFocusOut: true,
        validateInput: (value) => {
          if (!value || value.trim().length === 0) {
            return '模型名称不能为空';
          }
          return null;
        }
      });

      if (input === undefined) {
        return;
      }
      model = input.trim();
    } else {
      model = selected.label;
    }

    try {
      // 显示保存进度
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: '正在保存模型...',
          cancellable: false
        },
        async () => {
          await this.configManager.updateConfig({ model });
          // 等待配置真正保存完成后再更新状态栏
          await this.configManager.loadConfig();
          this.updateStatusBar();
        }
      );
      vscode.window.showInformationMessage(`模型已设置为: ${model}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`保存模型失败: ${errorMessage}`);
      Logger.error('Failed to save model', error);
      // 即使失败也更新状态栏以反映当前状态
      this.updateStatusBar();
    }
  }

  /**
   * 验证配置
   */
  private async validateConfig(): Promise<void> {
    const config = this.configManager.getConfig();
    const validation = this.configManager.validateConfig(config);

    if (validation.valid) {
      vscode.window.showInformationMessage(
        '✓ 配置有效！所有配置项已正确设置。',
        '查看配置'
      ).then(selection => {
        if (selection === '查看配置') {
          this.showConfigInfo();
        }
      });
    } else {
      vscode.window.showErrorMessage(
        `配置无效: ${validation.errors.join(', ')}`,
        '修复配置'
      ).then(selection => {
        if (selection === '修复配置') {
          this.showConfigMenu();
        }
      });
    }
  }

  /**
   * 显示配置信息
   */
  private async showConfigInfo(): Promise<void> {
    const config = this.configManager.getConfig();
    const maskedApiKey = config.apiKey ? '***' + config.apiKey.slice(-4) : '未设置';

    const info = [
      `API Key: ${maskedApiKey}`,
      `Base URL: ${config.baseUrl || '未设置'}`,
      `模型: ${config.model || '未设置'}`
    ].join('\n');

    vscode.window.showInformationMessage(info);
  }

  /**
   * 从 urknows 加载配置
   */
  private async loadFromUrknows(): Promise<void> {
    try {
      await vscode.window.withProgress(
        {
          location: vscode.ProgressLocation.Notification,
          title: '正在从 urknows 加载配置...',
          cancellable: false
        },
        async () => {
          await this.configManager.loadConfig();
          this.updateStatusBar();
        }
      );

      vscode.window.showInformationMessage('配置已从 urknows 同步');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`加载配置失败: ${errorMessage}`);
      Logger.error('Failed to load config from urknows', error);
    }
  }

  /**
   * 打开设置文件
   */
  private async openSettings(): Promise<void> {
    await vscode.commands.executeCommand('workbench.action.openSettings', '@ext:urknows.urknows-vscode-extension');
  }

  /**
   * 更新状态栏
   */
  updateStatusBar(): void {
    const config = this.configManager.getConfig();
    const validation = this.configManager.validateConfig(config);

    if (validation.valid) {
      this.statusBarItem.text = '$(check) urknows';
      this.statusBarItem.tooltip = `urknows 已配置\n模型: ${config.model}\nBase URL: ${config.baseUrl}\n点击配置`;
      this.statusBarItem.backgroundColor = undefined;
    } else {
      this.statusBarItem.text = '$(alert) urknows';
      this.statusBarItem.tooltip = `urknows 未配置\n${validation.errors.join(', ')}\n点击配置`;
      this.statusBarItem.backgroundColor = new vscode.ThemeColor('statusBarItem.warningBackground');
    }

    this.statusBarItem.show();
  }

  /**
   * 释放资源
   */
  dispose(): void {
    this.statusBarItem.dispose();
  }
}

