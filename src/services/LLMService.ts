/**
 * LLM 服务 - 用于调用 LLM API 进行优化等操作
 */
import { UrknowsConfig } from '../types';
import { Logger } from '../utils/Logger';

export class LLMService {
  /**
   * 调用 LLM API 优化描述
   */
  static async optimizeDescription(
    description: string,
    config: UrknowsConfig
  ): Promise<string> {
    const prompt = `请优化以下 Claude Skill 的描述，使其更清晰、具体，帮助 Claude 准确判断何时使用这个 Skill：

原始描述：
${description}

要求：
1. 长度控制在 200-1024 字符之间
2. 明确说明 Skill 的功能和使用场景
3. 包含用户可能提到的关键术语（如：代码、模块、API、文档等）
4. 使用简洁、专业的语言
5. 突出代码库的主要特点和用途

优化后的描述：`;

    try {
      const response = await this.callLLM(config, prompt);
      const optimized = response.trim();
      
      // 确保不超过 1024 字符
      return optimized.substring(0, 1024);
    } catch (error) {
      Logger.error('Failed to optimize description with LLM', error);
      // 如果 LLM 调用失败，返回原始描述
      return description;
    }
  }

  /**
   * 调用 LLM API
   */
  private static async callLLM(config: UrknowsConfig, prompt: string): Promise<string> {
    // 根据 baseUrl 判断使用哪个 API
    const baseUrl = config.baseUrl.toLowerCase();
    
    if (baseUrl.includes('anthropic') || baseUrl.includes('claude')) {
      return await this.callAnthropicAPI(config, prompt);
    } else if (baseUrl.includes('openai') || baseUrl.includes('api.openai.com')) {
      return await this.callOpenAIAPI(config, prompt);
    } else {
      // 默认尝试 OpenAI 兼容格式
      return await this.callOpenAICompatibleAPI(config, prompt);
    }
  }

  /**
   * 调用 Anthropic Claude API
   */
  private static async callAnthropicAPI(config: UrknowsConfig, prompt: string): Promise<string> {
    const response = await fetch(config.baseUrl + '/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: config.model,
        max_tokens: 1024,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ]
      })
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.statusText}`);
    }

    const data = await response.json() as { content?: Array<{ text?: string }> };
    return data.content?.[0]?.text || '';
  }

  /**
   * 调用 OpenAI API
   */
  private static async callOpenAIAPI(config: UrknowsConfig, prompt: string): Promise<string> {
    const response = await fetch(config.baseUrl + '/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${config.apiKey}`
      },
      body: JSON.stringify({
        model: config.model,
        messages: [
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 1024
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content || '';
  }

  /**
   * 调用 OpenAI 兼容 API
   */
  private static async callOpenAICompatibleAPI(
    config: UrknowsConfig,
    prompt: string
  ): Promise<string> {
    // 尝试 OpenAI 兼容格式
    return await this.callOpenAIAPI(config, prompt);
  }
}

