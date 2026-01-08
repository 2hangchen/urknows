/**
 * 配置界面控制器
 */
import * as vscode from 'vscode';
import * as path from 'path';
import { UrknowsConfig, WebviewMessage, ExtensionMessage } from '../types';
import { ConfigManager } from '../config/ConfigManager';
import { Logger } from '../utils/Logger';
import { loadHtmlTemplate } from '../utils/WebviewUtils';

export class ConfigWebview {
  private panel: vscode.WebviewPanel | undefined;
  private configManager: ConfigManager;
  private disposables: vscode.Disposable[] = [];

  constructor(configManager: ConfigManager) {
    this.configManager = configManager;
  }

  /**
   * 创建或显示配置面板
   */
  createOrShow(context: vscode.ExtensionContext): void {
    const column = vscode.window.activeTextEditor
      ? vscode.window.activeTextEditor.viewColumn
      : undefined;

    if (this.panel) {
      this.panel.reveal(column);
      // 如果面板已存在，延迟发送配置以确保前端消息监听器已准备好
      // 延迟时间较长，确保前端已完全加载
      setTimeout(() => {
        this.loadConfig();
      }, 800);
      return;
    }

    // 创建新的面板
    this.panel = vscode.window.createWebviewPanel(
      'urknowsConfig',
      'urknows 配置',
      column || vscode.ViewColumn.One,
      {
        enableScripts: true,
        localResourceRoots: [
          vscode.Uri.file(path.join(context.extensionPath, 'media'))
        ]
      }
    );

    // 先设置消息监听器，再设置 HTML（确保消息不会丢失）
    this.panel.webview.onDidReceiveMessage(
      async (message: any) => {
        Logger.info('Webview message received', { 
          rawMessage: JSON.stringify(message),
          messageType: typeof message,
          messageKeys: Object.keys(message || {})
        });
        
        // 处理消息格式：确保消息格式正确
        if (!message || typeof message !== 'object') {
          Logger.error('Invalid message format: message is not an object', { 
            message,
            messageType: typeof message,
            messageString: JSON.stringify(message)
          });
          return;
        }
        
        // 检查消息格式：如果 type 是对象，可能是消息被错误包装了
        let actualMessage = message;
        if (message.type && typeof message.type === 'object') {
          // 消息被错误地嵌套了，尝试提取实际消息
          Logger.debug('Message type is object, attempting to extract actual message', { 
            originalMessage: JSON.stringify(message)
          });
          actualMessage = message.type;
        }
        
        // 检查是否是 ExtensionMessage（从扩展发送到 webview 的消息，不应该在这里处理）
        // 这些消息应该被前端接收，而不是后端
        if (typeof actualMessage.type === 'string' && 
            (actualMessage.type === 'configLoaded' || actualMessage.type === 'presetsLoaded' || 
             actualMessage.type === 'taskUpdated' || actualMessage.type === 'docGenerated' || 
             actualMessage.type === 'error' || actualMessage.type === 'progress')) {
          Logger.debug('Received ExtensionMessage in webview message handler (this is normal, message is for frontend)', { 
            type: actualMessage.type 
          });
          return;
        }
        
        // 处理 WebviewMessage（从 webview 发送到扩展的消息）
        let webviewMessage: WebviewMessage;
        if (typeof actualMessage.type === 'string') {
          webviewMessage = actualMessage as WebviewMessage;
        } else {
          Logger.error('Invalid message format: type is not a string', { 
            message: actualMessage,
            messageType: typeof actualMessage,
            messageString: JSON.stringify(actualMessage),
            messageKeys: Object.keys(actualMessage || {})
          });
          return;
        }
        
        try {
          await this.handleMessage(webviewMessage);
        } catch (error) {
          Logger.error('Error handling webview message', error);
        }
      },
      null,
      this.disposables
    );

    // 设置初始内容
    try {
      const html = this.getHtmlForWebview(this.panel.webview, context);
      Logger.info('HTML template loaded successfully', { 
        htmlLength: html.length,
        hasHtmlTag: html.includes('<html'),
        hasBodyTag: html.includes('<body'),
        hasScriptTag: html.includes('<script'),
        hasCommonJs: html.includes('common.js')
      });
      
      if (!html || html.length === 0) {
        throw new Error('HTML template is empty');
      }
      
      this.panel.webview.html = html;
      Logger.info('HTML content set to webview successfully');
    } catch (error) {
      Logger.error('Failed to load HTML template', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      // 设置一个简单的错误页面，确保页面能显示
      this.panel.webview.html = `
        <!DOCTYPE html>
        <html lang="zh-CN">
        <head>
          <meta charset="UTF-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>urknows 配置 - 错误</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              padding: 20px;
              max-width: 600px;
              margin: 0 auto;
            }
            h1 { color: #f44336; }
            pre { background: #f5f5f5; padding: 10px; border-radius: 4px; overflow-x: auto; }
          </style>
        </head>
        <body>
          <h1>加载配置页面失败</h1>
          <p>错误信息: ${errorMessage}</p>
          <p>请检查控制台日志获取更多信息。</p>
          <p>如果问题持续，请尝试重新加载窗口或重启 VSCode。</p>
          <pre>${error instanceof Error ? error.stack : String(error)}</pre>
        </body>
        </html>
      `;
    }
    
    Logger.info('ConfigWebview panel created and message listener registered');
    Logger.info('Waiting for frontend to request config via loadConfig message');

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

    // 不再主动发送配置，等待前端在 DOMContentLoaded 时发送 loadConfig 请求
    // 这样可以确保前端消息监听器已准备好接收消息
  }

  /**
   * 处理来自 Webview 的消息
   */
  private async handleMessage(message: WebviewMessage): Promise<void> {
    Logger.info('Received message from webview', { 
      type: message.type, 
      hasData: !!message.data,
      message: JSON.stringify(message)
    });
    
    try {
      switch (message.type) {
        case 'loadConfig':
          Logger.info('Handling loadConfig message');
          await this.loadConfig();
          Logger.info('loadConfig completed');
          break;

        case 'saveConfig':
          await this.saveConfig(message.data);
          break;

        case 'importConfig':
          await this.importConfig();
          break;

        case 'loadPresets':
          await this.loadPresets();
          break;

        case 'savePreset':
          await this.savePreset(message.data);
          break;

        case 'loadPreset':
          await this.loadPreset(message.data);
          break;

        case 'deletePreset':
          await this.deletePreset(message.data);
          break;

        default:
          Logger.warn(`Unknown message type: ${message.type}`);
      }
    } catch (error) {
      Logger.error('Error in handleMessage', error);
      throw error;
    }
  }

  /**
   * 加载配置
   */
  private async loadConfig(): Promise<void> {
    if (!this.panel) {
      return;
    }

    try {
      // 重新从存储加载配置
      await this.configManager.loadConfig();
      const config = this.configManager.getConfig();
      
      Logger.info('Loading config to webview', { 
        hasApiKey: !!config.apiKey, 
        baseUrl: config.baseUrl, 
        model: config.model,
        clusterModel: config.clusterModel,
        fullConfig: JSON.stringify(config)
      });
      
      // 确保配置对象不为空
      if (!config || Object.keys(config).length === 0) {
        Logger.warn('Config is empty, using defaults');
        const defaultConfig = {
          apiKey: '',
          baseUrl: 'https://api.anthropic.com',
          model: 'claude-sonnet-4'
        };
        const message: ExtensionMessage = {
          type: 'configLoaded',
          data: defaultConfig
        };
        this.panel.webview.postMessage(message);
        return;
      }
      
      const message: ExtensionMessage = {
        type: 'configLoaded',
        data: config
      };

      Logger.info('Sending config message to webview', {
        messageType: message.type,
        configKeys: Object.keys(config),
        configBaseUrl: config.baseUrl,
        configModel: config.model,
        hasApiKey: !!config.apiKey,
        messageString: JSON.stringify(message)
      });
      
      try {
        this.panel.webview.postMessage(message);
        Logger.info('Config message sent to webview successfully', {
          messageType: message.type,
          hasData: !!message.data
        });
      } catch (error) {
        Logger.error('Failed to post message to webview', error);
      }
    } catch (error) {
      Logger.error('Failed to load config to webview', error);
      // 即使出错也发送空配置，避免界面卡住
      if (this.panel) {
        const message: ExtensionMessage = {
          type: 'configLoaded',
          data: {
            apiKey: '',
            baseUrl: 'https://api.anthropic.com',
            model: 'claude-sonnet-4'
          }
        };
        this.panel.webview.postMessage(message);
      }
    }
  }

  /**
   * 保存配置
   */
  private async saveConfig(config: Partial<UrknowsConfig>): Promise<void> {
    try {
      Logger.info('Saving config', { 
        hasApiKey: !!config.apiKey, 
        baseUrl: config.baseUrl, 
        model: config.model 
      });
      
      await this.configManager.saveConfig(config);
      
      // 重新加载配置以确保获取最新值
      await this.configManager.loadConfig();
      
      const savedConfig = this.configManager.getConfig();
      Logger.info('Config saved successfully', { 
        hasApiKey: !!savedConfig.apiKey, 
        baseUrl: savedConfig.baseUrl, 
        model: savedConfig.model 
      });
      
      // 通知 Webview 配置已保存
      if (this.panel) {
        const message: ExtensionMessage = {
          type: 'configLoaded',
          data: savedConfig
        };
        this.panel.webview.postMessage(message);
      }
      
      vscode.window.showInformationMessage('配置已保存');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`保存配置失败: ${errorMessage}`);
      Logger.error('Failed to save config', error);
      
      // 通知 Webview 保存失败，但仍加载当前配置
      if (this.panel) {
        await this.configManager.loadConfig();
        const message: ExtensionMessage = {
          type: 'configLoaded',
          data: this.configManager.getConfig()
        };
        this.panel.webview.postMessage(message);
      }
    }
  }

  /**
   * 获取 Webview HTML 内容
   */
  private getHtmlForWebview(webview: vscode.Webview, context: vscode.ExtensionContext): string {
    return loadHtmlTemplate(webview, context, 'config');
  }

  /**
   * 导入配置（从 ~/.urknows/config.json）
   * 注意：现在配置直接使用该文件，此方法主要用于重新加载
   */
  private async importConfig(): Promise<void> {
    try {
      // 重新加载配置（从文件读取）
      await this.configManager.loadConfig();
      await this.loadConfig();
      
      vscode.window.showInformationMessage('配置已从 ~/.urknows/config.json 重新加载');
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`重新加载配置失败: ${errorMessage}`);
      Logger.error('Failed to reload config', error);
    }
  }

  /**
   * 加载预设列表
   */
  private async loadPresets(): Promise<void> {
    if (!this.panel) {
      return;
    }

    const presetNames = this.configManager.getPresets();
    const presets = presetNames.map(name => ({
      name,
      config: this.configManager.loadPreset(name)
    }));

    const message: ExtensionMessage = {
      type: 'presetsLoaded',
      data: presets
    };

    this.panel.webview.postMessage(message);
  }

  /**
   * 保存预设
   */
  private async savePreset(data: { name: string; config: Partial<UrknowsConfig> }): Promise<void> {
    try {
      await this.configManager.savePreset(data.name, data.config);
      vscode.window.showInformationMessage(`预设 "${data.name}" 已保存`);
      await this.loadPresets();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`保存预设失败: ${errorMessage}`);
      Logger.error('Failed to save preset', error);
    }
  }

  /**
   * 加载预设
   */
  private async loadPreset(data: { name: string }): Promise<void> {
    try {
      const preset = this.configManager.loadPreset(data.name);
      if (preset) {
        await this.configManager.updateConfig(preset);
        vscode.window.showInformationMessage(`预设 "${data.name}" 已加载`);
        await this.loadConfig();
      } else {
        vscode.window.showWarningMessage(`预设 "${data.name}" 不存在`);
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`加载预设失败: ${errorMessage}`);
      Logger.error('Failed to load preset', error);
    }
  }

  /**
   * 删除预设
   */
  private async deletePreset(data: { name: string }): Promise<void> {
    try {
      await this.configManager.deletePreset(data.name);
      vscode.window.showInformationMessage(`预设 "${data.name}" 已删除`);
      await this.loadPresets();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      vscode.window.showErrorMessage(`删除预设失败: ${errorMessage}`);
      Logger.error('Failed to delete preset', error);
    }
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

