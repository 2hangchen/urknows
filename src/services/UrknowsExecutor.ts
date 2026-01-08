/**
 * urknows 执行器
 */
import { spawn, ChildProcess } from 'child_process';
import * as path from 'path';
import { UrknowsConfig, TaskConfig, ExecutionResult, ProgressInfo } from '../types';
import { BinaryManager } from '../utils/BinaryManager';
import { Logger } from '../utils/Logger';
import { TaskManager } from './TaskManager';
import { generateUrknowsToken } from '../utils/TokenGenerator';

export class UrknowsExecutor {
  private taskManager: TaskManager;
  private currentProcess: ChildProcess | null = null;

  constructor(taskManager: TaskManager) {
    this.taskManager = taskManager;
  }

  /**
   * 执行 urknows 命令
   */
  async execute(
    config: TaskConfig,
    taskId: string,
    onProgress?: (info: ProgressInfo) => void,
    onLog?: (level: string, message: string) => void
  ): Promise<ExecutionResult> {
    return new Promise((resolve, reject) => {
      // 检查二进制文件
      BinaryManager.validateBinary().then(isValid => {
        if (!isValid) {
          const error = 'urknows 二进制文件不存在或无效';
          Logger.error(error);
          reject({ success: false, error });
          return;
        }

        const binaryPath = BinaryManager.getBinaryPath();
        const args = this.buildArgs(config);

        // 生成安全令牌
        const token = generateUrknowsToken();
        
        // 在参数前添加令牌（exe 会验证）
        args.unshift('--plugin-token', token);

        Logger.info(`Executing: ${binaryPath} ${args.join(' ')}`);

        // 启动进程
        this.currentProcess = spawn(binaryPath, args, {
          cwd: config.inputPath,
          env: {
            ...process.env,
            // 安全验证环境变量
            URKNOWS_PLUGIN_CALL: '1',
            URKNOWS_PLUGIN_TOKEN: token,
            // 设置 API 配置环境变量（如果 urknows 支持）
            URKNOWS_API_KEY: config.apiKey,
            URKNOWS_BASE_URL: config.baseUrl,
            URKNOWS_MODEL: config.model
          }
        });

        let stdout = '';
        let stderr = '';

        // 解析进度信息
        const progressParser = new ProgressParser();

        // 处理 stdout
        this.currentProcess.stdout?.on('data', (data: Buffer) => {
          const output = data.toString();
          stdout += output;
          Logger.debug(`urknows stdout: ${output}`);

          // 解析进度
          const progressInfo = progressParser.parseOutput(output);
          if (progressInfo) {
            this.taskManager.updateProgress(
              taskId,
              progressInfo.progress,
              progressInfo.stage,
              progressInfo.message
            );
            onProgress?.(progressInfo);
          }

          // 记录日志
          onLog?.('info', output);
          this.taskManager.addLog(taskId, 'info', output.trim());
        });

        // 处理 stderr
        this.currentProcess.stderr?.on('data', (data: Buffer) => {
          const error = data.toString();
          stderr += error;
          Logger.error(`urknows stderr: ${error}`);

          onLog?.('error', error);
          this.taskManager.addLog(taskId, 'error', error.trim());
        });

        // 进程关闭
        this.currentProcess.on('close', (code) => {
          this.currentProcess = null;

          if (code === 0) {
            Logger.info('urknows execution completed successfully');
            resolve({
              success: true,
              output: stdout,
              outputPath: config.outputPath
            });
          } else {
            const error = stderr || `Process exited with code ${code}`;
            Logger.error(`urknows execution failed: ${error}`);
            reject({
              success: false,
              error,
              code
            });
          }
        });

        // 进程错误
        this.currentProcess.on('error', (error) => {
          this.currentProcess = null;
          const errorMessage = error.message || 'Failed to start urknows process';
          Logger.error(`urknows process error: ${errorMessage}`);
          reject({
            success: false,
            error: errorMessage
          });
        });
      });
    });
  }

  /**
   * 构建命令行参数
   */
  private buildArgs(config: TaskConfig): string[] {
    const args: string[] = ['doc'];

    // 输入目录（如果指定）
    if (config.inputPath) {
      args.push('--input', config.inputPath);
    }

    // 输出目录
    if (config.outputPath) {
      args.push('--output', config.outputPath);
    }

    // 其他选项
    if (config.noCache) {
      args.push('--no-cache');
    }

    // 注意：API 配置通过环境变量或配置文件传递
    // urknows 使用 ~/.urknows/config.json 存储配置

    return args;
  }

  /**
   * 取消当前执行
   */
  cancel(): void {
    if (this.currentProcess) {
      Logger.info('Cancelling urknows process');
      this.currentProcess.kill();
      this.currentProcess = null;
    }
  }
}

/**
 * 进度解析器
 */
class ProgressParser {
  private stages = [
    'Repository Validation',
    'Dependency Analysis',
    'Module Clustering',
    'Documentation Generation',
    'HTML Generation'
  ];

  private currentStage = 0;
  private stageProgress = 0;

  parseOutput(output: string): ProgressInfo | null {
    // 解析阶段信息
    const stageMatch = output.match(/步骤\s*(\d+)\/(\d+):\s*(.+)/);
    if (stageMatch) {
      this.currentStage = parseInt(stageMatch[1]) - 1;
      const stageName = stageMatch[3];
      this.stageProgress = 0;
    }

    // 解析进度百分比
    const progressMatch = output.match(/(\d+(?:\.\d+)?)%/);
    if (progressMatch) {
      this.stageProgress = parseFloat(progressMatch[1]);
    }

    // 计算总体进度
    const totalProgress =
      (this.currentStage / this.stages.length) * 100 +
      this.stageProgress / this.stages.length;

    return {
      stage: this.stages[this.currentStage] || 'Unknown',
      progress: Math.min(100, totalProgress),
      message: output.trim()
    };
  }
}

