/**
 * 文档查看器控制器
 */
import * as vscode from 'vscode';
import { DocumentHttpServer } from '../services/HttpServer';
import { Logger } from '../utils/Logger';

export class DocumentViewer {
  private server: DocumentHttpServer | null = null;
  private currentOutputPath: string | null = null;

  /**
   * 查看文档
   */
  async viewDocument(outputPath: string): Promise<void> {
    try {
      // 如果服务器已运行且路径相同，直接打开
      if (this.server && this.server.isRunning() && this.currentOutputPath === outputPath) {
        const url = this.server.getUrl();
        vscode.env.openExternal(vscode.Uri.parse(url));
        return;
      }

      // 停止旧服务器
      if (this.server) {
        await this.server.stop();
      }

      // 启动新服务器
      this.server = new DocumentHttpServer();
      const port = await this.server.start(outputPath);
      this.currentOutputPath = outputPath;

      const url = `http://localhost:${port}`;
      Logger.info(`Document server started at ${url}`);

      // 在浏览器中打开
      vscode.env.openExternal(vscode.Uri.parse(url));
      vscode.window.showInformationMessage(`文档服务器已启动: ${url}`);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      Logger.error('Failed to start document server', error);
      vscode.window.showErrorMessage(`启动文档服务器失败: ${errorMessage}`);
    }
  }

  /**
   * 停止文档服务器
   */
  async stopServer(): Promise<void> {
    if (this.server) {
      await this.server.stop();
      this.server = null;
      this.currentOutputPath = null;
      Logger.info('Document server stopped');
    }
  }

  /**
   * 获取服务器 URL
   */
  getServerUrl(): string | null {
    if (this.server && this.server.isRunning()) {
      return this.server.getUrl();
    }
    return null;
  }
}

