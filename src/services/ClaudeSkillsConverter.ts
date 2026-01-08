/**
 * Claude Skills 转换器
 */
import * as fs from 'fs';
import * as path from 'path';
import yaml from 'js-yaml';
import { UrknowsConfig, ConversionConfig, ConversionResult, Metadata, ModuleTree } from '../types';
import { PathUtils } from '../utils/PathUtils';
import { Logger } from '../utils/Logger';

export class ClaudeSkillsConverter {
  constructor(
    private config: UrknowsConfig,
    private conversionConfig: ConversionConfig = {}
  ) {
    // 设置默认值
    this.conversionConfig = {
      includeOverview: true,
      includeModules: true,
      includeReference: false,
      optimizeWithLLM: false,
      optimizeDescription: false,
      outputType: 'project',
      ...conversionConfig
    };
  }

  /**
   * 执行完整的转换流程
   */
  async convert(docsDir: string, outputDir: string): Promise<ConversionResult> {
    try {
      // 1. 数据提取
      const metadata = await this.loadMetadata(docsDir);
      const moduleTree = await this.loadModuleTree(docsDir);
      const overview = await this.loadOverview(docsDir);
      const modules = await this.loadModuleDocs(docsDir, moduleTree);

      // 2. 生成 Skill 名称和描述
      const skillName = this.generateSkillName(metadata);
      let description = this.generateDescription(overview, metadata, moduleTree);

      // 3. LLM 优化描述（如果启用）
      if (this.conversionConfig.optimizeWithLLM && this.conversionConfig.optimizeDescription) {
        description = await this.optimizeDescription(description);
      }

      // 4. 创建 Skill 目录
      const resolvedOutputDir = PathUtils.resolvePath(outputDir);
      await PathUtils.ensureDir(resolvedOutputDir);
      const skillDir = path.join(resolvedOutputDir, skillName);
      await PathUtils.ensureDir(skillDir);

      // 5. 生成 SKILL.md
      const skillMarkdown = await this.generateSkillMarkdown(
        skillName,
        description,
        overview,
        modules,
        moduleTree
      );
      const skillPath = path.join(skillDir, 'SKILL.md');
      await fs.promises.writeFile(skillPath, skillMarkdown, 'utf-8');

      // 6. 生成支持文件
      if (this.conversionConfig.includeOverview) {
        await this.generateOverviewFile(overview, skillDir);
      }

      if (this.conversionConfig.includeModules && modules.size > 0) {
        await this.generateModulesIndex(moduleTree, modules, skillDir);
        await this.generateModuleFiles(modules, skillDir);
      }

      Logger.info(`Claude Skill created: ${skillDir}`);

      return {
        success: true,
        skillPath: skillDir,
        skillName: skillName
      };
    } catch (error) {
      Logger.error('Failed to convert to Claude Skills', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * 加载元数据
   */
  private async loadMetadata(docsDir: string): Promise<Metadata> {
    const metadataPath = path.join(docsDir, 'metadata.json');
    if (!(await PathUtils.pathExists(metadataPath))) {
      throw new Error('metadata.json not found');
    }

    const content = await fs.promises.readFile(metadataPath, 'utf-8');
    return JSON.parse(content);
  }

  /**
   * 加载模块树
   */
  private async loadModuleTree(docsDir: string): Promise<ModuleTree> {
    const treePath = path.join(docsDir, 'module_tree.json');
    if (!(await PathUtils.pathExists(treePath))) {
      throw new Error('module_tree.json not found');
    }

    const content = await fs.promises.readFile(treePath, 'utf-8');
    return JSON.parse(content);
  }

  /**
   * 加载概览文档
   */
  private async loadOverview(docsDir: string): Promise<string> {
    const overviewPath = path.join(docsDir, 'overview.md');
    if (await PathUtils.pathExists(overviewPath)) {
      return await fs.promises.readFile(overviewPath, 'utf-8');
    }
    return 'No overview available.';
  }

  /**
   * 加载模块文档
   */
  private async loadModuleDocs(
    docsDir: string,
    moduleTree: ModuleTree
  ): Promise<Map<string, string>> {
    const modules = new Map<string, string>();

    for (const moduleName of Object.keys(moduleTree)) {
      // 应用模块过滤
      if (this.conversionConfig.moduleFilter && !this.conversionConfig.moduleFilter(moduleName)) {
        continue;
      }

      const moduleFile = path.join(docsDir, `${moduleName}.md`);
      if (await PathUtils.pathExists(moduleFile)) {
        const content = await fs.promises.readFile(moduleFile, 'utf-8');
        modules.set(moduleName, content);
      }
    }

    // 限制模块数量
    if (this.conversionConfig.maxModules && modules.size > this.conversionConfig.maxModules) {
      const entries = Array.from(modules.entries()).slice(0, this.conversionConfig.maxModules);
      modules.clear();
      entries.forEach(([key, value]) => modules.set(key, value));
    }

    return modules;
  }

  /**
   * 生成 Skill 名称
   */
  private generateSkillName(metadata: Metadata): string {
    const repoPath = metadata.generation_info?.repo_path || '';
    const projectName = path.basename(repoPath) || 'code-documentation';

    const name = projectName
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 64);

    return name || 'code-documentation';
  }

  /**
   * 生成描述
   */
  private generateDescription(
    overview: string,
    metadata: Metadata,
    moduleTree: ModuleTree
  ): string {
    const projectName = path.basename(metadata.generation_info?.repo_path || 'project');
    const languages = this.extractLanguages(metadata);
    const moduleCount = Object.keys(moduleTree).length;

    const description =
      `Provides comprehensive documentation for ${projectName} codebase. ` +
      `Use when you need to understand the code structure, module organization, ` +
      `API references, or implementation details. ` +
      (languages.length > 0 ? `Supports ${languages.join(', ')} code. ` : '') +
      `Contains ${moduleCount} modules with detailed documentation. ` +
      `Generated by urknows documentation generator.`;

    return description.substring(0, 1024);
  }

  /**
   * 提取语言信息
   */
  private extractLanguages(metadata: Metadata): string[] {
    // 从元数据中提取语言信息（如果存在）
    // 这里简化处理，实际应该从 metadata 中读取
    return ['Python', 'TypeScript', 'JavaScript'];
  }

  /**
   * 生成 SKILL.md
   */
  private async generateSkillMarkdown(
    skillName: string,
    description: string,
    overview: string,
    modules: Map<string, string>,
    moduleTree: ModuleTree
  ): Promise<string> {
    const frontmatter: any = {
      name: skillName,
      description: description
    };

    if (this.conversionConfig.allowedTools && this.conversionConfig.allowedTools.length > 0) {
      frontmatter['allowed-tools'] = this.conversionConfig.allowedTools.join(', ');
    }

    const frontmatterYaml = yaml.dump(frontmatter);

    // 提取模块描述
    const moduleDescriptions = Array.from(modules.entries())
      .slice(0, 10)
      .map(([name, content]) => {
        const desc = this.extractModuleDescription(content);
        return `- **${name}**: ${desc}`;
      })
      .join('\n');

    const markdown = `---
${frontmatterYaml}---

# ${skillName}

## Overview

${overview.substring(0, 2000)}${overview.length > 2000 ? '...' : ''}

${overview.length > 2000 ? '\n[See OVERVIEW.md for full details](OVERVIEW.md)' : ''}

## Available Modules

This Skill provides documentation for the following modules:

${moduleDescriptions}

${modules.size > 10 ? '\n[See MODULES.md for complete module list](MODULES.md)' : ''}

## Instructions

When using this Skill, Claude should:

1. **Understand the codebase structure**: Refer to the overview and module documentation to understand the overall architecture
2. **Navigate modules**: Use module-specific documentation to understand individual components
3. **Find relevant code**: Use the documentation to locate relevant files and functions
4. **Answer questions**: Provide accurate answers based on the generated documentation

## Examples

### Example 1: Understanding Module Structure

**User**: "What modules does this codebase have?"

**Claude**: [Uses Skill to list all modules with their descriptions]

### Example 2: Finding Implementation Details

**User**: "How does the core processor work?"

**Claude**: [Uses Skill to find and explain the core processor module]

### Example 3: API Reference

**User**: "What are the main API functions in the cmd module?"

**Claude**: [Uses Skill to find API documentation in the cmd module]

## Reference Files

- [OVERVIEW.md](OVERVIEW.md) - Complete project overview
- [MODULES.md](MODULES.md) - Module index and cross-references
${this.conversionConfig.includeReference ? '- [REFERENCE.md](REFERENCE.md) - Detailed API reference' : ''}

## Generated Information

- **Generator**: urknows
- **Generated at**: ${new Date().toISOString()}
- **Total modules**: ${Object.keys(moduleTree).length}
`;

    return markdown;
  }

  /**
   * 提取模块描述
   */
  private extractModuleDescription(content: string): string {
    // 提取第一段或前200个字符
    const lines = content.split('\n');
    for (const line of lines) {
      if (line.trim().length > 20 && !line.startsWith('#')) {
        return line.trim().substring(0, 200);
      }
    }
    return 'Module documentation';
  }

  /**
   * 生成 OVERVIEW.md
   */
  private async generateOverviewFile(overview: string, skillDir: string): Promise<void> {
    const overviewPath = path.join(skillDir, 'OVERVIEW.md');
    await fs.promises.writeFile(overviewPath, overview, 'utf-8');
  }

  /**
   * 生成 MODULES.md
   */
  private async generateModulesIndex(
    moduleTree: ModuleTree,
    modules: Map<string, string>,
    skillDir: string
  ): Promise<void> {
    let content = '# Module Index\n\n';

    for (const [moduleName, moduleData] of Object.entries(moduleTree)) {
      if (!modules.has(moduleName)) {
        continue;
      }

      const description = this.extractModuleDescription(modules.get(moduleName)!);
      const fileCount = moduleData.files?.length || 0;

      content += `## ${moduleName}\n\n`;
      content += `${description}\n\n`;
      content += `- **Files**: ${fileCount}\n`;
      if (moduleData.dependencies && moduleData.dependencies.length > 0) {
        content += `- **Dependencies**: ${moduleData.dependencies.join(', ')}\n`;
      }
      content += `- **Documentation**: [${moduleName}.md](modules/${moduleName}.md)\n\n`;
    }

    const modulesPath = path.join(skillDir, 'MODULES.md');
    await fs.promises.writeFile(modulesPath, content, 'utf-8');
  }

  /**
   * 生成模块文档文件
   */
  private async generateModuleFiles(modules: Map<string, string>, skillDir: string): Promise<void> {
    const modulesDir = path.join(skillDir, 'modules');
    await PathUtils.ensureDir(modulesDir);

    for (const [moduleName, content] of modules.entries()) {
      const modulePath = path.join(modulesDir, `${moduleName}.md`);
      await fs.promises.writeFile(modulePath, content, 'utf-8');
    }
  }

  /**
   * 使用 LLM 优化描述
   */
  private async optimizeDescription(description: string): Promise<string> {
    const { LLMService } = await import('./LLMService');
    return await LLMService.optimizeDescription(description, this.config);
  }
}

