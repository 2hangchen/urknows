# urknows VSCode Extension

<div align="center">

![Version](https://img.shields.io/badge/version-0.1.0-blue.svg)
![License](https://img.shields.io/badge/license-MIT-green.svg)
![VSCode](https://img.shields.io/badge/VSCode-1.80+-007ACC?logo=visual-studio-code&logoColor=white)
![Cursor](https://img.shields.io/badge/Cursor-Supported-3A82F6?logo=cursor&logoColor=white)
![Qoder](https://img.shields.io/badge/Qoder-Supported-FF6B6B?logo=visual-studio-code&logoColor=white)

**AI 驱动的智能代码文档生成工具 - VSCode / Cursor / Qoder 插件版**

[功能特性](#-功能特性) • [安装](#-安装) • [快速开始](#-快速开始) • [使用指南](#-使用指南) • [开发](#-开发) • [贡献](#-贡献)

</div>

---

## 📖 简介

**UrKnows** 是一个强大的 AI 驱动代码文档生成工具，能够自动分析代码库并生成高质量的文档。

### 支持的编辑器

- ✅ **VSCode** - Visual Studio Code 1.80.0+
- ✅ **Cursor** - Cursor AI Editor（基于 VSCode，完全兼容）
- ✅ **Qoder** - Qoder Editor（基于 VSCode，完全兼容）
- **等其他基于VSCode的IDE**

### 核心优势

- 🎯 **零配置上手** - 可视化界面，无需记忆复杂命令行参数
- ⚡ **实时监控** - 后台任务执行，实时查看进度和状态
- 🌐 **内置预览** - 集成 HTTP 服务器，一键预览生成的文档
- 🤖 **AI 集成** - 支持导出为 Claude Skills 格式，无缝接入 AI 工作流
- 🎨 **现代 UI** - 精心设计的用户界面，提供流畅的交互体验

## ✨ 功能特性

### 🎛️ 可视化配置管理

- **图形化配置界面** - 直观的 Webview 界面，轻松配置所有参数
- **安全存储** - API Key 使用 VSCode SecretStorage 加密存储

### 📊 任务管理系统

- **后台执行** - 文档生成任务在后台运行，不阻塞编辑器
- **实时监控** - 实时查看任务进度、状态和日志输出
- **任务历史** - 自动保存最近 50 个任务的历史记录
- **任务重试** - 支持失败任务一键重试
- **统计信息** - 显示文件分析数、模块生成数、Token 使用量等统计

### 🌐 文档预览服务

- **内置 HTTP 服务器** - 自动启动本地 HTTP 服务器预览文档
- **自动端口分配** - 智能选择可用端口（8080-8090）
- **安全路径检查** - 防止路径遍历攻击
- **API 路由** - 提供 metadata 和 module-tree API
- **文档搜索** - 支持文档内容搜索功能

### 📦 Claude Skills 导出

- **格式转换** - 将生成的文档转换为 Claude Skills 规范格式
- **AI 优化** - 使用 LLM 自动优化 Skill 名称和描述
- **完整支持** - 生成 SKILL.md、OVERVIEW.md、MODULES.md 等完整文件结构
- **多位置导出** - 支持导出到项目目录或个人目录

### 🎨 现代化用户界面

- **活动栏集成** - 在编辑器活动栏提供专用视图
- **状态栏显示** - 底部状态栏快速访问入口
- **主页面板** - 整合所有功能的统一主页
- **任务视图** - 专门的任务监控和管理界面
- **响应式设计** - 适配不同屏幕尺寸

## 🚀 安装

### 从 OpenVSX 安装（推荐）

#### VSCode 安装

1. 打开 VSCode
2. 按 `Ctrl+Shift+X` (Windows/Linux) 或 `Cmd+Shift+X` (macOS) 打开扩展面板
3. 搜索 `UrKnows`
4. 点击 **安装** 按钮

#### Cursor 安装

1. 打开 Cursor
2. 按 `Ctrl+Shift+X` (Windows/Linux) 或 `Cmd+Shift+X` (macOS) 打开扩展面板
3. 搜索 `UrKnows`
4. 点击 **安装** 按钮

> **提示**: Cursor 完全兼容 VSCode 扩展，可以直接使用 OpenVSX 上的扩展。

#### Qoder 安装

1. 打开 Qoder
2. 按 `Ctrl+Shift+X` (Windows/Linux) 或 `Cmd+Shift+X` (macOS) 打开扩展面板
3. 搜索 `UrKnows`
4. 点击 **安装** 按钮

> **提示**: Qoder 基于 VSCode 架构，完全兼容 VSCode 扩展。

或者直接访问 [OpenVSX 页面](https://open-vsx.org/extension/urknows/urknows-vscode-extension) 进行安装。

### 手动安装

1. 从 [Releases](https://github.com/your-username/urknows-vscode-extension/releases) 下载 `.vsix` 文件
2. 在编辑器中按 `Ctrl+Shift+P` (或 `Cmd+Shift+P`) 打开命令面板
3. 输入 `Extensions: Install from VSIX...`
4. 选择下载的 `.vsix` 文件

### 系统要求

- **编辑器**: 
  - VSCode 1.80.0 或更高版本
  - Cursor（最新版本）
  - Qoder（最新版本）
- **操作系统**: Windows 10+, macOS 10.15+, Linux (主流发行版)
- **Node.js**: 16.0.0 或更高版本（仅开发时需要）

## 🎯 快速开始

### 1. 首次配置

安装插件后，首次使用需要配置 API 参数：

1. **打开配置界面**
   - 点击左侧活动栏的 **📚 UrKnows** 图标（VSCode / Cursor / Qoder）
   - 或按 `Ctrl+Shift+P` (Windows/Linux) 或 `Cmd+Shift+P` (macOS) 输入 `urknows: 打开配置`

2. **填写配置信息**
   - **API Key**: 您的 LLM API 密钥（如 Anthropic Claude API Key）
   - **Base URL**: API 基础 URL（默认: `https://api.anthropic.com`）
   - **模型名称**: 使用的模型名称（默认: `claude-sonnet-4`）
   - **输出目录**: 文档输出目录（默认: `./docs`）

3. **保存配置**
   - 点击"保存配置"按钮
   - 配置会自动保存并加密存储

### 2. 生成文档

配置完成后，可以开始生成文档：

1. **选择生成方式**
   - 在活动栏主页点击"生成文档"卡片
   - 或按 `Ctrl+Shift+P` (Windows/Linux) 或 `Cmd+Shift+P` (macOS) 输入 `UrKnows: 生成文档`
   - 或在资源管理器中右键文件夹选择"生成文档"

2. **监控进度**
   - 任务会在后台执行
   - 可以在"任务"视图中查看实时进度
   - 查看日志了解详细执行信息

3. **查看结果**
   - 生成完成后会显示输出目录
   - 点击"查看文档"预览生成的文档

### 3. 查看文档

生成文档后，可以立即预览：

1. 点击活动栏主页的"查看文档"卡片
2. 或按 `Ctrl+Shift+P` (Windows/Linux) 或 `Cmd+Shift+P` (macOS) 输入 `UrKnows: 查看文档`
3. 浏览器会自动打开文档预览页面

## 📚 使用指南

### 命令列表

| 命令 | 快捷键 | 描述 |
|------|--------|------|
| `urknows: 打开配置` | - | 打开配置界面 |
| `urknows: 生成文档` | - | 开始生成文档 |
| `urknows: 查看文档` | - | 预览生成的文档 |
| `urknows: 导出为 Claude Skills` | - | 导出为 Claude Skills 格式 |
| `urknows: 查看任务` | - | 打开任务监控面板 |
| `urknows: 打开主页` | - | 打开插件主页 |

### 配置预设

插件支持保存多个配置预设，方便在不同项目间切换：

1. 在配置界面填写配置
2. 点击"保存为预设"
3. 输入预设名称
4. 下次使用时选择"加载预设"即可

### 任务管理

在"任务"视图中可以：

- **查看所有任务** - 显示所有历史任务
- **查看任务详情** - 点击任务查看详细信息
- **重试失败任务** - 对失败的任务进行重试
- **查看日志** - 展开任务查看完整日志
- **查看统计** - 查看文件数、模块数、Token 使用量等

### Claude Skills 导出

将生成的文档导出为 Claude Skills 格式：

1. 确保已生成文档
2. 按 `Ctrl+Shift+P` 输入 `urknows: 导出为 Claude Skills`
3. 选择导出位置（项目目录或个人目录）
4. 等待转换完成
5. 转换后的文件会包含完整的 Claude Skills 规范结构


## 🛠️ 开发

### 环境准备

1. **安装 Node.js** (16.0.0+)
2. **安装 pnpm**
   ```bash
   npm install -g pnpm
   ```
   详细说明请参考 [PNPM_SETUP.md](./PNPM_SETUP.md)

3. **克隆仓库**
   ```bash
   git clone https://github.com/2hangchen/urknows.git
   cd urknows
   ```

### 开发流程

1. **安装依赖**
   ```bash
   pnpm install
   ```

2. **准备二进制文件**
   - 将 urknows 二进制文件放置到 `resources/urknows/` 目录
   - Windows: `urknows.exe`
   - Linux/macOS: `urknows`

3. **编译项目**
   ```bash
   pnpm run compile
   ```

4. **监听模式开发**
   ```bash
   pnpm run watch
   ```

5. **调试**
   - 按 `F5` 启动调试
   - 在新打开的 VSCode 窗口中测试功能

6. **打包**
   ```bash
   pnpm run package
   ```

### 项目结构

```
urknows-plugin/
├── src/                    # 源代码
│   ├── extension.ts       # 插件主入口
│   ├── config/           # 配置管理
│   ├── services/         # 核心服务
│   ├── ui/               # UI 组件
│   ├── utils/            # 工具类
│   └── types/            # 类型定义
├── media/                # Webview 静态资源
├── resources/            # 资源文件（二进制等）
├── out/                  # 编译输出（不提交）
└── package.json          # 项目配置
```

详细结构说明请参考 [PROJECT_STRUCTURE.md](./PROJECT_STRUCTURE.md)

### 调试技巧

- **查看日志**: `View > Output` 选择 "urknows" 通道
- **设置断点**: 在 TypeScript 源文件中设置断点
- **重新加载**: `Ctrl+Shift+P` → `Developer: Reload Window`

## 🤝 贡献

欢迎所有形式的贡献！

### 贡献方式

- 🐛 **报告 Bug** - 在 [Issues](https://github.com/2hangchen/urknows-vscode-extension/issues) 中报告问题
- 💡 **提出建议** - 分享您的想法和改进建议
- 📝 **改进文档** - 帮助完善文档
- 🔧 **提交代码** - 提交 Pull Request

### 开发规范

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

### 代码规范

- 使用 TypeScript 编写代码
- 遵循 ESLint 规则
- 添加适当的注释
- 编写测试（如果可能）

## 📄 许可证

本项目采用 [MIT License](./LICENSE) 许可证。

## 🙏 致谢

本项目在开发过程中借鉴了以下优秀项目的思路：

- **deepwiki** - 感谢 deepwiki 项目提供的代码分析和文档生成思路
- **codewiki** - 感谢 codewiki 项目提供的代码分析和文档生成思路

向这些优秀的开源项目及其贡献者表示诚挚的感谢！

## 📞 支持

- 📧 **问题反馈**: [GitHub Issues](https://github.com/2hangchen/urknows-vscode-extension/issues)
- 📖 **文档**: [项目文档](./docs)
- 💬 **讨论**: [GitHub Discussions](https://github.com/2hangchen/urknows-vscode-extension/discussions)

## ⭐ Star History

如果这个项目对您有帮助，请给我们一个 Star ⭐！

---

<div align="center">

**Made with ❤️ by the zhangchen**

[⬆ 回到顶部](#urknows-vscode-extension)

</div>
