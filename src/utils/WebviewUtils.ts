/**
 * Webview 工具函数
 */
import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';

/**
 * 获取 Webview 资源 URI
 */
export function getWebviewResourceUri(
  webview: vscode.Webview,
  context: vscode.ExtensionContext,
  relativePath: string
): vscode.Uri {
  const filePath = path.join(context.extensionPath, 'media', 'webview', relativePath);
  return webview.asWebviewUri(vscode.Uri.file(filePath));
}

/**
 * 读取 HTML 文件并替换占位符
 */
export function loadHtmlTemplate(
  webview: vscode.Webview,
  context: vscode.ExtensionContext,
  templateName: string,
  replacements: Record<string, string> = {}
): string {
  const templatePath = path.join(context.extensionPath, 'media', 'webview', `${templateName}.html`);
  
  try {
    let html = fs.readFileSync(templatePath, 'utf-8');
    
    // 替换 CSS 和 JS 路径
    const cssUri = getWebviewResourceUri(webview, context, 'styles/main.css');
    const jsUri = getWebviewResourceUri(webview, context, 'scripts/common.js');
    
    html = html.replace(/\{\{CSS_URI\}\}/g, cssUri.toString());
    html = html.replace(/\{\{JS_URI\}\}/g, jsUri.toString());
    
    // 替换其他占位符
    Object.entries(replacements).forEach(([key, value]) => {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
      html = html.replace(regex, value);
    });
    
    return html;
  } catch (error) {
    console.error(`Failed to load HTML template: ${templateName}`, error);
    throw error;
  }
}




