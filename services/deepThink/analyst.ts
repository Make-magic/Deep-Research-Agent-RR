
import { Type } from "@google/genai";
import { ModelOption, TaskSpec, MessageAttachment } from '../../types';
import { cleanJsonString } from '../../utils';
import { ANALYST_SYSTEM_PROMPT } from './prompts';
import { withRetry } from '../utils/retry';
import { generateContent as generateOpenAIContent } from './openaiClient';

const isGoogleProvider = (ai: any): boolean => {
  return ai?.models?.generateContent !== undefined;
};

export const executeDemandsAnalysis = async (
  ai: any,
  model: ModelOption,
  query: string,
  historyContext: string,
  attachments: MessageAttachment[],
  budget: number
): Promise<TaskSpec> => {
  const isGoogle = isGoogleProvider(ai);
  const prompt = `Context:\n${historyContext}\n\nCurrent User Query: "${query}"`;

  if (isGoogle) {
    const schema = {
      type: Type.OBJECT,
      properties: {
        original_query: { type: Type.STRING },
        core_intent: { type: Type.STRING },
        key_constraints: { type: Type.ARRAY, items: { type: Type.STRING } },
        forbidden_actions: { type: Type.ARRAY, items: { type: Type.STRING } },
        output_format_requirements: { type: Type.STRING },
        complexity_score: { type: Type.INTEGER }
      },
      required: ["core_intent", "key_constraints", "output_format_requirements"]
    };

    const contents: any = {
      role: 'user',
      parts: [{ text: prompt }]
    };

    if (attachments.length > 0) {
      attachments.forEach(att => {
        contents.parts.push({
          inlineData: { mimeType: att.mimeType, data: att.data }
        });
      });
    }

    try {
      const resp = await withRetry(() => ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: ANALYST_SYSTEM_PROMPT,
          responseMimeType: "application/json",
          responseSchema: schema,
          thinkingConfig: { includeThoughts: true, thinkingBudget: budget }
        }
      }));

      const text = (resp as any).text || '{}';
      return JSON.parse(cleanJsonString(text)) as TaskSpec;
    } catch (e) {
      console.error("Analyst Error:", e);
      // Fallback spec
      return {
        original_query: query,
        core_intent: query,
        key_constraints: [],
        forbidden_actions: [],
        output_format_requirements: "Markdown",
        complexity_score: 5
      };
    }
  } else {
    // OpenAI Implementation
    let contentPayload: any = prompt;
    if (attachments.length > 0) {
       contentPayload = [{ type: 'text', text: prompt }];
       attachments.forEach(att => {
         contentPayload.push({
            type: 'image_url',
            image_url: { url: `data:${att.mimeType};base64,${att.data}` }
         });
       });
    }

    const response = await generateOpenAIContent(ai, {
      model,
      systemInstruction: ANALYST_SYSTEM_PROMPT,
      content: contentPayload,
      temperature: 0.4,
      responseFormat: 'json_object',
      thinkingConfig: { includeThoughts: true, thinkingBudget: budget }
    });

    return JSON.parse(cleanJsonString(response.text)) as TaskSpec;
  }
};
