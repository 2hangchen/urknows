/**
 * 文档管理器 - 管理所有已生成的文档
 */
import * as vscode from 'vscode';
import * as fs from 'fs/promises';
import * as path from 'path';
import { TaskManager } from './TaskManager';
import { Logger } from '../utils/Logger';

export interface DocumentInfo {
  path: string;
  name: string;
  taskId?: string;
  taskName?: string;
  generatedAt?: number;
  metadata?: {
    repoPath?: string;
    timestamp?: number;
    commitId?: string;
  };
}

export class DocumentManager {
  constructor(private taskManager: TaskManager) {}

  /**
   * 获取所有已生成的文档
   */
  async getAllDocuments(): Promise<DocumentInfo[]> {
    const documents: DocumentInfo[] = [];
    const seenPaths = new Set<string>();

    // 从任务中获取文档路径
    const tasks = this.taskManager.getAllTasks();
    for (const task of tasks) {
      if (task.status === 'success' && task.outputPath) {
        const normalizedPath = path.normalize(task.outputPath);
        if (!seenPaths.has(normalizedPath)) {
          seenPaths.add(normalizedPath);
          
          // 检查目录是否存在
          try {
            await fs.access(normalizedPath);
            
            const metadata = await this.loadMetadata(normalizedPath);
            documents.push({
              path: normalizedPath,
              name: this.getDocumentName(normalizedPath, metadata),
              taskId: task.id,
              taskName: task.name,
              generatedAt: task.endTime || task.startTime,
              metadata: metadata
            });
          } catch (error) {
            // 目录不存在，跳过
            Logger.warn(`Document directory not found: ${normalizedPath}`);
          }
        }
      }
    }

    // 按生成时间排序（最新的在前）
    documents.sort((a, b) => (b.generatedAt || 0) - (a.generatedAt || 0));

    return documents;
  }

  /**
   * 加载文档元数据
   */
  private async loadMetadata(docPath: string): Promise<DocumentInfo['metadata'] | undefined> {
    try {
      const metadataPath = path.join(docPath, 'metadata.json');
      const content = await fs.readFile(metadataPath, 'utf-8');
      const metadata = JSON.parse(content);
      
      return {
        repoPath: metadata.generation_info?.repo_path,
        timestamp: metadata.generation_info?.timestamp,
        commitId: metadata.generation_info?.commit_id
      };
    } catch (error) {
      // 元数据文件不存在或解析失败
      return undefined;
    }
  }

  /**
   * 获取文档显示名称
   */
  private getDocumentName(docPath: string, metadata?: DocumentInfo['metadata']): string {
    if (metadata?.repoPath) {
      return path.basename(metadata.repoPath);
    }
    
    // 尝试从路径推断名称
    const dirName = path.basename(docPath);
    if (dirName !== 'docs' && dirName !== 'documentation') {
      return dirName;
    }
    
    // 使用父目录名称
    const parentDir = path.basename(path.dirname(docPath));
    return parentDir || '文档';
  }

  /**
   * 验证文档目录是否有效
   */
  async validateDocument(docPath: string): Promise<boolean> {
    try {
      // 检查目录是否存在
      const stat = await fs.stat(docPath);
      if (!stat.isDirectory()) {
        return false;
      }

      // 检查是否有必要的文件（至少有一个 .md 文件或 overview.md）
      const entries = await fs.readdir(docPath);
      const hasMarkdown = entries.some(entry => entry.endsWith('.md'));
      
      return hasMarkdown;
    } catch (error) {
      return false;
    }
  }
}

