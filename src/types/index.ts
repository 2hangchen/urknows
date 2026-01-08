/**
 * urknows VSCode Extension 类型定义
 */

// 配置相关类型
export interface UrknowsConfig {
  // API 配置（必需）
  apiKey: string;
  baseUrl: string;
  model: string;
  clusterModel?: string;

  // 其他选项
  generateHtml?: boolean;
  noCache?: boolean;
}

// 任务执行配置（包含路径信息）
export interface TaskConfig extends UrknowsConfig {
  inputPath: string;
  outputPath: string;
}

// 任务状态枚举
export enum TaskStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
  CANCELLED = 'cancelled'
}

// 日志级别
export type LogLevel = 'info' | 'warn' | 'error' | 'debug';

// 日志条目
export interface LogEntry {
  timestamp: number;
  level: LogLevel;
  message: string;
  stage?: string;
}

// 任务接口
export interface Task {
  id: string;
  name: string;
  status: TaskStatus;
  progress: number;
  currentStage: string;
  startTime: number;
  endTime?: number;
  outputPath?: string;
  error?: string;
  logs: LogEntry[];
  statistics?: {
    filesAnalyzed: number;
    modulesGenerated: number;
    tokensUsed: number;
    duration: number;
  };
}

// 执行结果
export interface ExecutionResult {
  success: boolean;
  output?: string;
  outputPath?: string;
  error?: string;
  code?: number;
}

// 进度信息
export interface ProgressInfo {
  stage: string;
  progress: number;
  message: string;
}

// Webview 消息类型
export interface ExtensionMessage {
  type: 'configLoaded' | 'taskUpdated' | 'docGenerated' | 'error' | 'progress' | 'presetsLoaded' | 
        'inputPathSelected' | 'outputPathSelected' | 'logsLoaded';
  data: any;
}

export interface WebviewMessage {
  type: 'saveConfig' | 'startGeneration' | 'cancelTask' | 'exportSkills' | 'loadConfig' | 
        'importConfig' | 'loadPresets' | 'savePreset' | 'loadPreset' | 'deletePreset' |
        'retryTask' | 'viewLogs' | 'viewResult' | 'deleteTask' |
        'openConfig' | 'generateDoc' | 'viewDocs' | 'viewTasks' | 'viewTaskDetail' | 'loadData' |
        'browseInputPath' | 'browseOutputPath' | 'loadTasks';
  data: any;
}

// Claude Skills 相关类型
export interface ConversionConfig {
  includeOverview?: boolean;
  includeModules?: boolean;
  includeReference?: boolean;
  allowedTools?: string[];
  optimizeWithLLM?: boolean;
  optimizeDescription?: boolean;
  moduleFilter?: (moduleName: string) => boolean;
  maxModules?: number;
  outputType?: 'project' | 'personal';
}

export interface ConversionResult {
  success: boolean;
  skillPath?: string;
  skillName?: string;
  error?: string;
}

// 元数据接口
export interface Metadata {
  generation_info: {
    repo_path: string;
    timestamp: string;
    commit_id?: string;
  };
  repository_name?: string;
  repository_url?: string;
}

// 模块树接口
export interface ModuleTree {
  [moduleName: string]: {
    files?: string[];
    dependencies?: string[];
  };
}

