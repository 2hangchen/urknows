/**
 * HTTP 文档服务
 */
import * as http from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { URL } from 'url';
import { Logger } from '../utils/Logger';
import { EventEmitter } from '../utils/EventEmitter';

export class DocumentHttpServer extends EventEmitter {
  private server: http.Server | null = null;
  private port: number = 0;
  private outputDir: string = '';
  private watchInterval: NodeJS.Timeout | null = null;
  private lastModified: Map<string, number> = new Map();

  /**
   * 启动 HTTP 服务
   */
  async start(outputDir: string): Promise<number> {
    this.outputDir = outputDir;

    // 查找可用端口
    this.port = await this.findAvailablePort(8080, 8090);

    this.server = http.createServer((req, res) => {
      this.handleRequest(req, res);
    });

    return new Promise((resolve, reject) => {
      this.server!.listen(this.port, 'localhost', () => {
        Logger.info(`Document server started on http://localhost:${this.port}`);
        
        // 启动文件监控
        this.startFileWatcher();
        
        resolve(this.port);
      });

      this.server!.on('error', (err: NodeJS.ErrnoException) => {
        if (err.code === 'EADDRINUSE') {
          reject(new Error(`Port ${this.port} is already in use`));
        } else {
          reject(err);
        }
      });
    });
  }

  /**
   * 查找可用端口
   */
  private async findAvailablePort(start: number, end: number): Promise<number> {
    for (let port = start; port <= end; port++) {
      if (await this.isPortAvailable(port)) {
        return port;
      }
    }
    throw new Error(`No available port in range ${start}-${end}`);
  }

  /**
   * 检查端口是否可用
   */
  private async isPortAvailable(port: number): Promise<boolean> {
    return new Promise((resolve) => {
      const server = http.createServer();
      server.listen(port, () => {
        server.close(() => resolve(true));
      });
      server.on('error', () => resolve(false));
    });
  }

  /**
   * 处理请求
   */
  private handleRequest(req: http.IncomingMessage, res: http.ServerResponse): void {
    const url = new URL(req.url || '/', `http://${req.headers.host}`);
    const pathname = url.pathname;

    // API 路由
    if (pathname.startsWith('/api/')) {
      this.handleApiRequest(pathname, req, res);
      return;
    }

    // WebSocket 支持（用于自动刷新）
    if (pathname === '/ws' && req.headers.upgrade === 'websocket') {
      this.handleWebSocket(req, res);
      return;
    }

    // 搜索路由
    if (pathname === '/search') {
      this.handleSearchRequest(req, res);
      return;
    }

    // 静态文件路由
    this.handleStaticFile(pathname, res);
  }

  /**
   * 处理 API 请求
   */
  private handleApiRequest(
    pathname: string,
    req: http.IncomingMessage,
    res: http.ServerResponse
  ): void {
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (pathname === '/api/metadata') {
      const metadataPath = path.join(this.outputDir, 'metadata.json');
      if (fs.existsSync(metadataPath)) {
        try {
          const metadata = JSON.parse(fs.readFileSync(metadataPath, 'utf-8'));
          res.writeHead(200);
          res.end(JSON.stringify(metadata));
        } catch (error) {
          res.writeHead(500);
          res.end(JSON.stringify({ error: 'Failed to read metadata' }));
        }
      } else {
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Metadata not found' }));
      }
    } else if (pathname === '/api/module-tree') {
      const treePath = path.join(this.outputDir, 'module_tree.json');
      if (fs.existsSync(treePath)) {
        try {
          const tree = JSON.parse(fs.readFileSync(treePath, 'utf-8'));
          res.writeHead(200);
          res.end(JSON.stringify(tree));
        } catch (error) {
          res.writeHead(500);
          res.end(JSON.stringify({ error: 'Failed to read module tree' }));
        }
      } else {
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Module tree not found' }));
      }
    } else {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not found' }));
    }
  }

  /**
   * 处理静态文件请求
   */
  private handleStaticFile(pathname: string, res: http.ServerResponse): void {
    // 默认返回 index.html
    if (pathname === '/') {
      pathname = '/index.html';
    }

    const filePath = path.join(this.outputDir, pathname);

    // 安全检查：防止路径遍历
    const resolvedPath = path.resolve(filePath);
    const resolvedDir = path.resolve(this.outputDir);
    if (!resolvedPath.startsWith(resolvedDir)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (fs.existsSync(filePath)) {
      const ext = path.extname(filePath);
      const contentType = this.getContentType(ext);

      res.setHeader('Content-Type', contentType);
      res.writeHead(200);
      fs.createReadStream(filePath).pipe(res);
    } else {
      res.writeHead(404);
      res.end('Not found');
    }
  }

  /**
   * 获取内容类型
   */
  private getContentType(ext: string): string {
    const types: { [key: string]: string } = {
      '.html': 'text/html',
      '.md': 'text/markdown',
      '.json': 'application/json',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.svg': 'image/svg+xml'
    };
    return types[ext.toLowerCase()] || 'application/octet-stream';
  }

  /**
   * 停止服务
   */
  async stop(): Promise<void> {
    // 停止文件监控
    this.stopFileWatcher();
    
    return new Promise((resolve) => {
      if (this.server) {
        this.server.close(() => {
          Logger.info('Document server stopped');
          this.server = null;
          resolve();
        });
      } else {
        resolve();
      }
    });
  }

  /**
   * 启动文件监控（轮询方式）
   */
  private startFileWatcher(): void {
    // 每 2 秒检查一次文件变化
    this.watchInterval = setInterval(() => {
      this.checkFileChanges();
    }, 2000);
  }

  /**
   * 停止文件监控
   */
  private stopFileWatcher(): void {
    if (this.watchInterval) {
      clearInterval(this.watchInterval);
      this.watchInterval = null;
    }
    this.lastModified.clear();
  }

  /**
   * 检查文件变化
   */
  private async checkFileChanges(): Promise<void> {
    try {
      const fs = await import('fs/promises');
      const files = await this.getAllMarkdownFiles(this.outputDir);
      
      let hasChanges = false;
      
      for (const file of files) {
        try {
          const stats = await fs.stat(file);
          const lastModified = this.lastModified.get(file);
          
          if (lastModified && stats.mtimeMs > lastModified) {
            hasChanges = true;
          }
          
          this.lastModified.set(file, stats.mtimeMs);
        } catch (error) {
          // 忽略错误
        }
      }
      
      if (hasChanges) {
        this.emit('filesChanged');
        Logger.debug('Document files changed, notification sent');
      }
    } catch (error) {
      // 忽略错误
    }
  }

  /**
   * 获取服务 URL
   */
  getUrl(): string {
    return `http://localhost:${this.port}`;
  }

  /**
   * 检查服务是否运行
   */
  isRunning(): boolean {
    return this.server !== null;
  }

  /**
   * 处理搜索请求
   */
  private handleSearchRequest(req: http.IncomingMessage, res: http.ServerResponse): void {
    const url = new URL(req.url || '/', `http://${req.headers.host}`);
    const query = url.searchParams.get('q') || '';

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Access-Control-Allow-Origin', '*');

    if (!query) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: 'Query parameter "q" is required' }));
      return;
    }

    // 简单的文件搜索实现
    this.searchFiles(query)
      .then(results => {
        res.writeHead(200);
        res.end(JSON.stringify({ results }));
      })
      .catch(error => {
        res.writeHead(500);
        res.end(JSON.stringify({ error: error.message }));
      });
  }

  /**
   * 搜索文件
   */
  private async searchFiles(query: string): Promise<any[]> {
    const fs = await import('fs/promises');
    const path = await import('path');
    const results: any[] = [];

    try {
      const files = await this.getAllMarkdownFiles(this.outputDir);
      
      for (const file of files) {
        try {
          const content = await fs.readFile(file, 'utf-8');
          if (content.toLowerCase().includes(query.toLowerCase())) {
            const relativePath = path.relative(this.outputDir, file);
            results.push({
              file: relativePath,
              path: file,
              matches: this.findMatches(content, query)
            });
          }
        } catch (error) {
          // 忽略读取错误
        }
      }
    } catch (error) {
      Logger.error('Search error', error);
    }

    return results;
  }

  /**
   * 获取所有 Markdown 文件
   */
  private async getAllMarkdownFiles(dir: string): Promise<string[]> {
    const fs = await import('fs/promises');
    const path = await import('path');
    const files: string[] = [];

    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });
      
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        
        if (entry.isDirectory()) {
          const subFiles = await this.getAllMarkdownFiles(fullPath);
          files.push(...subFiles);
        } else if (entry.isFile() && entry.name.endsWith('.md')) {
          files.push(fullPath);
        }
      }
    } catch (error) {
      // 忽略错误
    }

    return files;
  }

  /**
   * 查找匹配内容
   */
  private findMatches(content: string, query: string): string[] {
    const matches: string[] = [];
    const lines = content.split('\n');
    const lowerQuery = query.toLowerCase();

    for (let i = 0; i < lines.length; i++) {
      if (lines[i].toLowerCase().includes(lowerQuery)) {
        matches.push(lines[i].trim());
        if (matches.length >= 5) {
          break; // 限制结果数量
        }
      }
    }

    return matches;
  }

  /**
   * 处理 WebSocket 连接（用于自动刷新）
   */
  private handleWebSocket(req: http.IncomingMessage, res: http.ServerResponse): void {
    // 简单的 WebSocket 实现（实际应该使用 ws 库）
    // 这里使用 Server-Sent Events (SSE) 作为替代方案
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    // 监听文件变化事件
    const onFilesChanged = () => {
      res.write('data: refresh\n\n');
    };

    this.on('filesChanged', onFilesChanged);

    // 定期发送心跳
    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 30000);

    // 清理
    req.on('close', () => {
      this.off('filesChanged', onFilesChanged);
      clearInterval(heartbeat);
    });
  }
}

