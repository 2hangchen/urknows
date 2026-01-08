/**
 * 配置管理器
 */
import * as vscode from 'vscode';
import { UrknowsConfig } from '../types';
import { ConfigStorage } from './ConfigStorage';
import { ConfigValidator } from './ConfigValidator';
import { PathUtils } from '../utils/PathUtils';
import { Logger } from '../utils/Logger';

export class ConfigManager {
  private context: vscode.ExtensionContext;
  private config: Partial<UrknowsConfig> = {};
  private static readonly PRESETS_KEY = 'urknows.presets';

  constructor(context: vscode.ExtensionContext) {
    this.context = context;
  }

  /**
   * 初始化配置管理器
   */
  async initialize(): Promise<void> {
    await this.loadConfig();
  }

  /**
   * 加载配置
   */
  async loadConfig(): Promise<Partial<UrknowsConfig>> {
    try {
      this.config = await ConfigStorage.loadConfig(this.context);

      Logger.info('Raw config loaded from storage', { 
        config: JSON.stringify(this.config),
        keys: Object.keys(this.config)
      });

      // 如果没有配置，使用默认值
      if (Object.keys(this.config).length === 0) {
        Logger.info('No config found, using defaults');
        this.config = ConfigStorage.getDefaultConfig();
      }

      // 确保配置对象包含所有必需字段
      if (!this.config.baseUrl) {
        this.config.baseUrl = 'https://api.anthropic.com';
      }
      if (!this.config.model) {
        this.config.model = 'claude-sonnet-4';
      }
      if (this.config.apiKey === undefined) {
        this.config.apiKey = '';
      }

      Logger.info('Configuration loaded and normalized', { 
        hasApiKey: !!this.config.apiKey, 
        baseUrl: this.config.baseUrl, 
        model: this.config.model,
        clusterModel: this.config.clusterModel,
        fullConfig: JSON.stringify(this.config)
      });
      return this.config;
    } catch (error) {
      Logger.error('Failed to load configuration', error);
      throw error;
    }
  }

  /**
   * 保存配置
   */
  async saveConfig(config: Partial<UrknowsConfig>): Promise<void> {
    try {
      // 验证配置
      const validation = ConfigValidator.validate(config as UrknowsConfig);
      if (!validation.valid) {
        throw new Error(`配置验证失败: ${validation.errors.join(', ')}`);
      }

      // 保存配置（移除路径信息，因为路径不在配置中）
      const configToSave = { ...config };
      delete (configToSave as any).inputPath;
      delete (configToSave as any).outputPath;

      await ConfigStorage.saveConfig(this.context, configToSave as UrknowsConfig);
      
      // 重新加载配置以确保数据一致性（包括从 SecretStorage 加载的 API Key）
      await this.loadConfig();

      Logger.info('Configuration saved', { 
        hasApiKey: !!this.config.apiKey, 
        baseUrl: this.config.baseUrl, 
        model: this.config.model 
      });
    } catch (error) {
      Logger.error('Failed to save configuration', error);
      throw error;
    }
  }

  /**
   * 获取当前配置
   */
  getConfig(): Partial<UrknowsConfig> {
    return { ...this.config };
  }

  /**
   * 更新配置（部分更新）
   */
  async updateConfig(updates: Partial<UrknowsConfig>): Promise<void> {
    // 合并当前配置和更新
    const newConfig = { ...this.config, ...updates };
    
    // 确保所有必需的配置项都有值
    if (!newConfig.baseUrl) {
      newConfig.baseUrl = 'https://api.anthropic.com';
    }
    if (!newConfig.model) {
      newConfig.model = 'claude-sonnet-4';
    }
    
    // 保存完整配置
    await this.saveConfig(newConfig);
  }

  /**
   * 验证配置
   */
  validateConfig(config?: Partial<UrknowsConfig>): { valid: boolean; errors: string[] } {
    const configToValidate = config || this.config;
    return ConfigValidator.validate(configToValidate as UrknowsConfig);
  }

  /**
   * 清除配置
   */
  async clearConfig(): Promise<void> {
    await ConfigStorage.clearConfig(this.context);
    const workspaceFolder = vscode.workspace.workspaceFolders?.[0];
    this.config = ConfigStorage.getDefaultConfig(workspaceFolder?.uri.fsPath);
    Logger.info('Configuration cleared');
  }

  /**
   * 获取预设列表
   */
  getPresets(): string[] {
    const presets = this.context.globalState.get<{ [key: string]: Partial<UrknowsConfig> }>(
      ConfigManager.PRESETS_KEY,
      {}
    );
    return Object.keys(presets);
  }

  /**
   * 保存预设
   */
  async savePreset(name: string, config: Partial<UrknowsConfig>): Promise<void> {
    const presets = this.context.globalState.get<{ [key: string]: Partial<UrknowsConfig> }>(
      ConfigManager.PRESETS_KEY,
      {}
    );
    presets[name] = config;
    await this.context.globalState.update(ConfigManager.PRESETS_KEY, presets);
    Logger.info(`Preset saved: ${name}`);
  }

  /**
   * 加载预设
   */
  loadPreset(name: string): Partial<UrknowsConfig> | undefined {
    const presets = this.context.globalState.get<{ [key: string]: Partial<UrknowsConfig> }>(
      ConfigManager.PRESETS_KEY,
      {}
    );
    return presets[name];
  }

  /**
   * 删除预设
   */
  async deletePreset(name: string): Promise<void> {
    const presets = this.context.globalState.get<{ [key: string]: Partial<UrknowsConfig> }>(
      ConfigManager.PRESETS_KEY,
      {}
    );
    delete presets[name];
    await this.context.globalState.update(ConfigManager.PRESETS_KEY, presets);
    Logger.info(`Preset deleted: ${name}`);
  }
}

