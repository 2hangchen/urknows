/**
 * 任务管理器
 */
import * as crypto from 'crypto';
import { Task, TaskStatus, LogEntry, LogLevel } from '../types';
import { EventEmitter } from '../utils/EventEmitter';
import { Logger } from '../utils/Logger';

export class TaskManager extends EventEmitter {
  private tasks: Map<string, Task> = new Map();
  private readonly MAX_HISTORY = 50;

  /**
   * 创建新任务
   */
  createTask(name: string): Task {
    const task: Task = {
      id: crypto.randomUUID(),
      name,
      status: TaskStatus.PENDING,
      progress: 0,
      currentStage: '初始化',
      startTime: Date.now(),
      logs: []
    };

    this.tasks.set(task.id, task);
    this.emit('taskCreated', task);
    Logger.info(`Task created: ${task.id} - ${task.name}`);

    return task;
  }

  /**
   * 更新任务进度
   */
  updateProgress(taskId: string, progress: number, stage?: string, message?: string): void {
    const task = this.tasks.get(taskId);
    if (!task) {
      Logger.warn(`Task not found: ${taskId}`);
      return;
    }

    task.progress = Math.max(0, Math.min(100, progress));
    if (stage) {
      task.currentStage = stage;
    }

    if (message) {
      this.addLog(taskId, 'info', message, stage);
    }

    this.emit('taskUpdated', task);
  }

  /**
   * 添加日志
   */
  addLog(taskId: string, level: LogLevel, message: string, stage?: string): void {
    const task = this.tasks.get(taskId);
    if (!task) {
      return;
    }

    const logEntry: LogEntry = {
      timestamp: Date.now(),
      level,
      message,
      stage: stage || task.currentStage
    };

    task.logs.push(logEntry);

    // 限制日志数量
    if (task.logs.length > 1000) {
      task.logs = task.logs.slice(-1000);
    }

    this.emit('taskLog', task, logEntry);
  }

  /**
   * 完成任务
   */
  completeTask(taskId: string, success: boolean, outputPath?: string, error?: string): void {
    const task = this.tasks.get(taskId);
    if (!task) {
      return;
    }

    task.status = success ? TaskStatus.SUCCESS : TaskStatus.FAILED;
    task.progress = 100;
    task.endTime = Date.now();
    task.outputPath = outputPath;
    task.error = error;

    if (error) {
      this.addLog(taskId, 'error', error);
    }

    this.emit('taskCompleted', task);
    Logger.info(`Task completed: ${task.id} - ${task.name} - ${success ? 'SUCCESS' : 'FAILED'}`);

    // 清理旧任务
    this.cleanupOldTasks();
  }

  /**
   * 取消任务
   */
  cancelTask(taskId: string): void {
    const task = this.tasks.get(taskId);
    if (!task) {
      return;
    }

    task.status = TaskStatus.CANCELLED;
    task.endTime = Date.now();
    this.addLog(taskId, 'info', '任务已取消');

    this.emit('taskCancelled', task);
    Logger.info(`Task cancelled: ${task.id} - ${task.name}`);
  }

  /**
   * 获取任务
   */
  getTask(taskId: string): Task | undefined {
    return this.tasks.get(taskId);
  }

  /**
   * 获取所有任务
   */
  getAllTasks(): Task[] {
    return Array.from(this.tasks.values());
  }

  /**
   * 获取运行中的任务
   */
  getRunningTasks(): Task[] {
    return Array.from(this.tasks.values()).filter(
      task => task.status === TaskStatus.RUNNING || task.status === TaskStatus.PENDING
    );
  }

  /**
   * 获取历史任务
   */
  getHistoryTasks(): Task[] {
    return Array.from(this.tasks.values())
      .filter(task => task.status !== TaskStatus.RUNNING && task.status !== TaskStatus.PENDING)
      .sort((a, b) => (b.endTime || 0) - (a.endTime || 0));
  }

  /**
   * 清理旧任务
   */
  private cleanupOldTasks(): void {
    const historyTasks = this.getHistoryTasks();
    if (historyTasks.length > this.MAX_HISTORY) {
      const tasksToRemove = historyTasks.slice(this.MAX_HISTORY);
      tasksToRemove.forEach(task => {
        this.tasks.delete(task.id);
      });
      Logger.info(`Cleaned up ${tasksToRemove.length} old tasks`);
    }
  }

  /**
   * 删除任务
   */
  deleteTask(taskId: string): void {
    const task = this.tasks.get(taskId);
    if (task && task.status !== TaskStatus.RUNNING) {
      this.tasks.delete(taskId);
      this.emit('taskDeleted', taskId);
      Logger.info(`Task deleted: ${taskId}`);
    }
  }

  /**
   * 重试任务（创建新任务并复制配置）
   */
  retryTask(taskId: string): Task | undefined {
    const oldTask = this.tasks.get(taskId);
    if (!oldTask || oldTask.status === TaskStatus.RUNNING) {
      return undefined;
    }

    // 创建新任务
    const newTask = this.createTask(`${oldTask.name} (重试)`);
    newTask.status = TaskStatus.PENDING;
    
    // 复制输出路径（如果存在）
    if (oldTask.outputPath) {
      newTask.outputPath = oldTask.outputPath;
    }

    this.emit('taskRetried', oldTask, newTask);
    Logger.info(`Task retried: ${oldTask.id} -> ${newTask.id}`);
    
    return newTask;
  }

  /**
   * 更新统计信息
   */
  updateStatistics(taskId: string, statistics: Partial<Task['statistics']>): void {
    const task = this.tasks.get(taskId);
    if (!task) {
      return;
    }

    if (!task.statistics) {
      task.statistics = {
        filesAnalyzed: 0,
        modulesGenerated: 0,
        tokensUsed: 0,
        duration: 0
      };
    }

    Object.assign(task.statistics, statistics);
    
    // 计算持续时间
    if (task.startTime && task.endTime) {
      task.statistics.duration = task.endTime - task.startTime;
    } else if (task.startTime) {
      task.statistics.duration = Date.now() - task.startTime;
    }

    this.emit('taskUpdated', task);
  }
}

