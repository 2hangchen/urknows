/**
 * 配置存储管理
 * 使用 urknows.exe 命令来获取和设置配置
 */
import * as vscode from 'vscode';
import { spawn } from 'child_process';
import { UrknowsConfig } from '../types';
import { Logger } from '../utils/Logger';
import { BinaryManager } from '../utils/BinaryManager';
import { generateUrknowsToken } from '../utils/TokenGenerator';

export class ConfigStorage {
  private static readonly API_KEY_SECRET_KEY = 'urknows.apiKey';
  private static readonly API_KEY_ENV = 'URKNOWS_API_KEY';

  /**
   * 执行 urknows 命令
   */
  private static async executeCommand(args: string[]): Promise<{ stdout: string; stderr: string; code: number }> {
    return new Promise((resolve, reject) => {
      const binaryPath = BinaryManager.getBinaryPath();
      
      // 生成安全令牌
      const token = generateUrknowsToken();
      
      // 在参数前添加令牌（exe 会验证）
      const finalArgs = ['--plugin-token', token, ...args];
      
      Logger.info(`Executing: ${binaryPath} ${finalArgs.join(' ')}`);

      const childProcess = spawn(binaryPath, finalArgs, {
        env: {
          ...process.env,
          // 安全验证环境变量
          URKNOWS_PLUGIN_CALL: '1',
          URKNOWS_PLUGIN_TOKEN: token
        }
      });

      let stdout = '';
      let stderr = '';

      childProcess.stdout?.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      childProcess.stderr?.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      childProcess.on('close', (code: number | null) => {
        if (code === 0) {
          resolve({ stdout, stderr, code: code || 0 });
        } else {
          reject(new Error(`Command failed with code ${code}: ${stderr || stdout}`));
        }
      });

      childProcess.on('error', (error: Error) => {
        reject(error);
      });
    });
  }

  /**
   * 解析 urknows settings show 的输出
   * 输出格式可能是 JSON 或键值对格式
   */
  private static parseConfigOutput(output: string): Partial<UrknowsConfig> {
    const config: Partial<UrknowsConfig> = {};

    try {
      // 尝试解析为 JSON（使用 --json 参数时）
      const trimmedOutput = output.trim();
      if (!trimmedOutput) {
        Logger.warn('Empty output from urknows settings show');
        return config;
      }
      
      const jsonConfig = JSON.parse(trimmedOutput);
      Logger.info('Parsed JSON config', { 
        hasBaseUrl: !!(jsonConfig.base_url || jsonConfig.baseUrl),
        hasModel: !!jsonConfig.model,
        jsonConfigKeys: Object.keys(jsonConfig)
      });
      
      // 处理 base_url（支持下划线和驼峰命名）
      if (jsonConfig.base_url) {
        config.baseUrl = jsonConfig.base_url.trim() || undefined;
      } else if (jsonConfig.baseUrl) {
        config.baseUrl = jsonConfig.baseUrl.trim() || undefined;
      }
      
      // 处理 model
      if (jsonConfig.model) {
        config.model = jsonConfig.model.trim() || undefined;
      }
      
      // 处理 cluster_model（可选）
      if (jsonConfig.cluster_model) {
        config.clusterModel = jsonConfig.cluster_model.trim() || undefined;
      } else if (jsonConfig.clusterModel) {
        config.clusterModel = jsonConfig.clusterModel.trim() || undefined;
      }
      
      Logger.info('Extracted config from JSON', { 
        baseUrl: config.baseUrl, 
        model: config.model, 
        clusterModel: config.clusterModel 
      });
      
      return config;
    } catch {
      // 如果不是 JSON，尝试解析键值对格式
      const lines = output.split('\n');
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;

        // 尝试匹配 key: value 或 key=value 格式
        const colonMatch = trimmed.match(/^([^:]+):\s*(.+)$/);
        const equalMatch = trimmed.match(/^([^=]+)=\s*(.+)$/);
        
        const match = colonMatch || equalMatch;
        if (match) {
          const key = match[1].trim().toLowerCase();
          const value = match[2].trim();

          if (key === 'base_url' || key === 'base-url') {
            config.baseUrl = value;
          } else if (key === 'model') {
            config.model = value;
          } else if (key === 'cluster_model' || key === 'cluster-model') {
            config.clusterModel = value;
          }
        }
      }
    }

    return config;
  }

  /**
   * 从 urknows.exe settings show 加载配置
   */
  static async loadConfig(context: vscode.ExtensionContext): Promise<Partial<UrknowsConfig>> {
    const config: Partial<UrknowsConfig> = {};

    try {
      // 检查二进制文件
      const binaryExists = await BinaryManager.binaryExists();
      if (!binaryExists) {
        Logger.warn('urknows binary not found, using defaults');
        return this.getDefaultConfig();
      }

      // 执行 urknows settings show --json 以获取 JSON 格式输出
      const result = await this.executeCommand(['settings', 'show', '--json']);
      
      Logger.info('urknows settings show raw output', { 
        stdout: result.stdout,
        stderr: result.stderr,
        code: result.code,
        stdoutLength: result.stdout.length,
        stderrLength: result.stderr.length
      });
      
      // 打印完整输出以便调试
      console.log('=== urknows settings show stdout ===');
      console.log(result.stdout);
      console.log('=== urknows settings show stderr ===');
      console.log(result.stderr);
      console.log('=== end ===');

      // 解析输出
      const parsedConfig = this.parseConfigOutput(result.stdout);
      Logger.info('Parsed config from output', { parsedConfig });
      Object.assign(config, parsedConfig);

      Logger.info('Configuration loaded from urknows settings show', {
        baseUrl: config.baseUrl,
        model: config.model,
        clusterModel: config.clusterModel
      });
    } catch (error) {
      Logger.warn('Failed to load config from urknows settings show, using defaults', {
        error: error instanceof Error ? error.message : String(error),
        errorStack: error instanceof Error ? error.stack : undefined
      });
      console.error('Error loading config:', error);
    }

    // 如果没有配置，使用默认值（仅在配置为空字符串或未设置时）
    if (!config.baseUrl || config.baseUrl.trim() === '') {
      config.baseUrl = 'https://api.anthropic.com';
      Logger.info('Using default baseUrl');
    }
    if (!config.model || config.model.trim() === '') {
      config.model = 'claude-sonnet-4';
      Logger.info('Using default model');
    }

    // 加载 API Key（优先从 SecretStorage，其次从环境变量 URKNOWS_API_KEY）
    let apiKey = await context.secrets.get(this.API_KEY_SECRET_KEY);
    if (!apiKey) {
      apiKey = process.env[this.API_KEY_ENV] || process.env.URKNOWS_API_KEY || '';
    }
    config.apiKey = apiKey || '';

    Logger.info('Final loaded config', {
      hasApiKey: !!config.apiKey,
      baseUrl: config.baseUrl,
      model: config.model,
      clusterModel: config.clusterModel
    });

    return config;
  }

  /**
   * 保存配置到 urknows.exe settings set
   */
  static async saveConfig(context: vscode.ExtensionContext, config: UrknowsConfig): Promise<void> {
    try {
      // 检查二进制文件
      const binaryExists = await BinaryManager.binaryExists();
      if (!binaryExists) {
        throw new Error('urknows binary not found');
      }

      // 确保配置有默认值
      const configToSave: UrknowsConfig = {
        baseUrl: config.baseUrl || 'https://api.anthropic.com',
        model: config.model || 'claude-sonnet-4',
        apiKey: config.apiKey || '',
        clusterModel: config.clusterModel,
        generateHtml: config.generateHtml !== undefined ? config.generateHtml : true,
        noCache: config.noCache !== undefined ? config.noCache : false
      };

      // 构建命令参数 - 始终保存 baseUrl 和 model（确保配置被写入文件）
      const args: string[] = ['settings', 'set'];
      args.push('--base-url', configToSave.baseUrl);
      args.push('--model', configToSave.model);
      
      if (configToSave.clusterModel) {
        args.push('--cluster-model', configToSave.clusterModel);
      }

      // 执行命令
      Logger.info('Executing urknows settings set', { 
        args: args.filter((_, i) => i % 2 === 0).map((arg, i) => `${arg}=${args[i * 2 + 1]}`).join(' ')
      });
      
      const result = await this.executeCommand(args);
      
      Logger.info('Configuration saved via urknows settings set', {
        baseUrl: configToSave.baseUrl,
        model: configToSave.model,
        clusterModel: configToSave.clusterModel,
        stdout: result.stdout,
        stderr: result.stderr
      });

      // API Key 不通过命令行设置（不安全），保存到 SecretStorage
      if (configToSave.apiKey && configToSave.apiKey.trim().length > 0) {
        await context.secrets.store(this.API_KEY_SECRET_KEY, configToSave.apiKey);
        Logger.info('API Key saved to SecretStorage');
      } else {
        // 不清除 API Key，保留现有值
        Logger.info('API Key not provided, keeping existing value');
      }
    } catch (error) {
      Logger.error('Failed to save config via urknows settings set', error);
      throw error;
    }
  }

  /**
   * 清除配置
   */
  static async clearConfig(context: vscode.ExtensionContext): Promise<void> {
    try {
      // 清除 SecretStorage 中的 API Key
      await context.secrets.delete(this.API_KEY_SECRET_KEY);
      Logger.info('API Key cleared from SecretStorage');
      
      // 注意：不清除 urknows.exe 的配置，因为可能被其他工具使用
      // 如果需要清除，可以调用 urknows setting clear 命令
    } catch (error) {
      Logger.error('Failed to clear config', error);
      throw error;
    }
  }

  /**
   * 获取默认配置
   */
  static getDefaultConfig(workspacePath?: string): Partial<UrknowsConfig> {
    return {
      baseUrl: 'https://api.anthropic.com',
      model: 'claude-sonnet-4',
      apiKey: '',
      generateHtml: true,
      noCache: false
    };
  }
}
