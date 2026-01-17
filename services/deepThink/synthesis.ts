
import { ModelOption, ExpertResult, TaskSpec, MessageAttachment, GenerateContentResponse } from '../../types';
import { getDraftingPrompt, getCritiquePrompt, getFinalPolisherPrompt } from './prompts';
import { withRetry } from '../utils/retry';
import { generateContent, generateContentStream as generateOpenAIStream } from './openaiClient';

const isGoogleProvider = (ai: any): boolean => {
  return ai?.models?.generateContentStream !== undefined;
};

export const streamDeliveryManager = async (
  ai: any,
  model: ModelOption,
  taskSpec: TaskSpec,
  expertResults: ExpertResult[],
  attachments: MessageAttachment[],
  budget: number,
  signal: AbortSignal,
  onChunk: (text: string, thought: string, currentSection?: string) => void
): Promise<void> => {
  const isGoogle = isGoogleProvider(ai);

  // --- Phase 1: Drafting ---
  const draftingPrompt = getDraftingPrompt(taskSpec, expertResults);
  onChunk('', '', 'Phase 1: Generative Drafting...');
  
  let firstDraft = "";
  
  // We stream the draft so the user sees progress, but we might visually distinct it later or just append
  if (isGoogle) {
    const stream = await withRetry(() => ai.models.generateContentStream({
      model: model,
      contents: draftingPrompt,
      config: { thinkingConfig: { thinkingBudget: budget, includeThoughts: true } }
    }));
    for await (const chunk of (stream as any)) {
      if (signal.aborted) break;
      const c = chunk as GenerateContentResponse;
      if (c.candidates?.[0]?.content?.parts) {
        for (const part of c.candidates[0].content.parts) {
           if (part.text) {
             firstDraft += part.text;
             onChunk(part.text, '', 'Phase 1: Generative Drafting...');
           }
        }
      }
    }
  } else {
    const stream = generateOpenAIStream(ai, {
      model, content: draftingPrompt, thinkingConfig: { includeThoughts: true, thinkingBudget: budget }
    });
    for await (const chunk of (stream as any)) {
      if (signal.aborted) break;
      if (chunk.text) {
        firstDraft += chunk.text;
        onChunk(chunk.text, '', 'Phase 1: Generative Drafting...');
      }
    }
  }

  if (signal.aborted) return;

  // --- Phase 2: Critique (Refiner) ---
  // Run this silently (or show thinking) to generate the "Patch Instructions"
  onChunk('\n\n---\n\n', '', 'Phase 2: Critical Review...');
  
  const critiquePrompt = getCritiquePrompt(taskSpec, expertResults, firstDraft);
  let critique = "";

  try {
    if (isGoogle) {
      const resp = await withRetry(() => ai.models.generateContent({
        model: model,
        contents: critiquePrompt,
        config: { thinkingConfig: { thinkingBudget: 2048 } } // Lower budget for critique
      })) as GenerateContentResponse;
      critique = resp.text || "No critique generated.";
    } else {
      const resp = await generateContent(ai, {
        model, content: critiquePrompt, thinkingConfig: { includeThoughts: false, thinkingBudget: 1024 }
      });
      critique = resp.text;
    }
  } catch (e) {
    console.warn("Critique phase failed, proceeding with draft.", e);
    critique = "No issues found.";
  }

  if (signal.aborted) return;

  // --- Phase 3: Final Polish (Patching) ---
  const finalPrompt = getFinalPolisherPrompt(taskSpec, firstDraft, critique);
  onChunk('', '', 'Phase 3: Final Refinement & Patching...');
  
  let finalOutput = "";
  
  // Add a visual separator for the final version
  onChunk(`**Refinement Feedback:**\n> ${critique.replace(/\n/g, '\n> ')}\n\n**Final Polished Report:**\n\n`, '', 'Phase 3: Final Refinement & Patching...');

  if (isGoogle) {
    const stream = await withRetry(() => ai.models.generateContentStream({
      model: model,
      contents: finalPrompt,
      config: { thinkingConfig: { thinkingBudget: budget, includeThoughts: true } }
    }));
    for await (const chunk of (stream as any)) {
      if (signal.aborted) break;
      const c = chunk as GenerateContentResponse;
      if (c.candidates?.[0]?.content?.parts) {
        for (const part of c.candidates[0].content.parts) {
           if (part.text) {
             finalOutput += part.text;
             onChunk(part.text, '', 'Phase 3: Final Refinement & Patching...');
           }
        }
      }
    }
  } else {
    const stream = generateOpenAIStream(ai, {
      model, content: finalPrompt, thinkingConfig: { includeThoughts: true, thinkingBudget: budget }
    });
    for await (const chunk of (stream as any)) {
      if (signal.aborted) break;
      if (chunk.text) {
        finalOutput += chunk.text;
        onChunk(chunk.text, '', 'Phase 3: Final Refinement & Patching...');
      }
    }
  }
};
