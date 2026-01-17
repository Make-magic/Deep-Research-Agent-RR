
import { useCallback, useState } from 'react';
import { getAI, getAIProvider, findCustomModel } from '../api';
import { getThinkingBudget } from '../config';
import { AppConfig, ModelOption, ExpertResult, ChatMessage, MessageAttachment, PlanStep, TaskSpec } from '../types';

import { executeDemandsAnalysis } from '../services/deepThink/analyst';
import { executeStrategicPlanning } from '../services/deepThink/planner';
import { executeQualityAssurance } from '../services/deepThink/inspector';
import { streamExpertResponse } from '../services/deepThink/expert';
import { streamDeliveryManager } from '../services/deepThink/synthesis';
import { useDeepThinkState } from './useDeepThinkState';

export const useDeepThink = () => {
  const {
    appState, setAppState,
    taskSpec, setTaskSpec,
    executionPlan, setExecutionPlan,
    experts, expertsDataRef,
    finalOutput, setFinalOutput,
    synthesisThoughts, setSynthesisThoughts,
    processStartTime, setProcessStartTime,
    processEndTime, setProcessEndTime,
    abortControllerRef,
    resetDeepThink,
    stopDeepThink,
    updateExpertAt,
    setInitialExperts,
    appendExperts
  } = useDeepThinkState();

  const [deliveryPhase, setDeliveryPhase] = useState<string>('');

  const runExpertLifecycle = async (
    expertIndex: number,
    ai: any,
    model: ModelOption,
    context: string,
    attachments: MessageAttachment[],
    budget: number,
    signal: AbortSignal,
    currentTaskSpec: TaskSpec
  ): Promise<void> => {
    if (signal.aborted) return;

    updateExpertAt(expertIndex, { status: 'thinking', startTime: Date.now() });
    const currentExpert = expertsDataRef.current[expertIndex];

    try {
      let fullContent = "";
      let fullThoughts = "";

      await streamExpertResponse(
        ai,
        model,
        currentExpert,
        currentTaskSpec,
        context,
        attachments,
        budget,
        signal,
        (textChunk, thoughtChunk) => {
          fullContent += textChunk;
          fullThoughts += thoughtChunk;
          updateExpertAt(expertIndex, { thoughts: fullThoughts, content: fullContent });
        }
      );
      
      updateExpertAt(expertIndex, { status: 'completed', endTime: Date.now() });

    } catch (error) {
       console.error(`Expert ${currentExpert.role} error:`, error);
       if (!signal.aborted) {
           updateExpertAt(expertIndex, { status: 'error', content: "Failed to generate response.", endTime: Date.now() });
       }
    }
  };

  const runDynamicDeepThink = async (
    query: string, 
    history: ChatMessage[],
    model: ModelOption, 
    config: AppConfig
  ) => {
    if (!query.trim() && (!history.length || !history[history.length - 1].attachments?.length)) return;

    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    resetDeepThink();
    setDeliveryPhase('');
    setAppState('analyzing');
    setProcessStartTime(Date.now());
    
    const customModelConfig = findCustomModel(model, config.customModels);
    const provider = customModelConfig?.provider || getAIProvider(model);

    const ai = getAI({
      provider,
      apiKey: customModelConfig?.apiKey || config.customApiKey,
      baseUrl: customModelConfig?.baseUrl || config.customBaseUrl
    });

    try {
      const lastMessage = history[history.length - 1];
      const currentAttachments = lastMessage.role === 'user' ? (lastMessage.attachments || []) : [];
      const recentHistory = history.slice(0, -1).slice(-5).map(msg => 
        `${msg.role === 'user' ? 'User' : 'Model'}: ${msg.content}`
      ).join('\n');

      const generatedTaskSpec = await executeDemandsAnalysis(
        ai, model, query, recentHistory, currentAttachments,
        getThinkingBudget(config.planningLevel, model)
      );
      if (signal.aborted) return;
      setTaskSpec(generatedTaskSpec);

      setAppState('planning');
      const generatedPlan = await executeStrategicPlanning(
        ai, model, generatedTaskSpec,
        getThinkingBudget(config.planningLevel, model)
      );
      if (signal.aborted) return;
      setExecutionPlan(generatedPlan);

      const pendingExperts: ExpertResult[] = generatedPlan.steps.map((step, idx) => ({
        id: `step-${idx}`,
        role: step.assigned_role,
        description: step.role_description,
        temperature: step.temperature,
        prompt: step.description,
        status: 'pending',
        retry_count: 0
      }));
      
      setInitialExperts(pendingExperts);
      setAppState('executing');

      for (let i = 0; i < pendingExperts.length; i++) {
        if (signal.aborted) return;

        let passedQA = false;
        let retryCount = 0;
        const MAX_RETRIES = config.maxRetryAttempts !== undefined ? config.maxRetryAttempts : 2;

        while (!passedQA) {
           if (signal.aborted) return;
           
           const currentStepConfig = generatedPlan.steps[i];
           const requiredDeps = currentStepConfig.input_dependencies || [];

           const executionContext = expertsDataRef.current
              .slice(0, i)
              .filter(e => {
                  const isDependency = requiredDeps.includes(e.id);
                  const isQualityPass = e.qa_report?.status === 'pass' || !e.qa_report; 
                  return isDependency && isQualityPass;
              })
              .map(e => `<step id="${e.id}" role="${e.role}">\n${e.content}\n</step>`)
              .join('\n\n');

           if (retryCount > 0) {
              const prevAttempt = expertsDataRef.current[i];
              const retryPayload = `
<original_task>
${pendingExperts[i].prompt}
</original_task>

<previous_attempt_context>
<previous_content>
${prevAttempt.content}
</previous_content>

<qa_feedback>
Status: ${prevAttempt.qa_report?.status.toUpperCase()}
Score: ${prevAttempt.qa_report?.score}
Critique: ${prevAttempt.qa_report?.critique}
Suggestions: ${prevAttempt.qa_report?.suggestions}
</qa_feedback>
</previous_attempt_context>

<retry_instruction>
Your previous attempt failed Quality Assurance.
Strictly follow the QA Suggestions to fix the issues in the Previous Content.
Output the complete, corrected version.
</retry_instruction>
`;
              updateExpertAt(i, {
                status: 'pending',
                prompt: retryPayload,
                thoughts: '',
                content: ''
              });
              await new Promise(r => setTimeout(r, 800)); 
           }

           setAppState('executing');
           await runExpertLifecycle(
             i, ai, model, executionContext, 
             currentAttachments, 
             getThinkingBudget(config.expertLevel, model), 
             signal,
             generatedTaskSpec
           );

           if (signal.aborted) return;

           setAppState('quality_control');
           updateExpertAt(i, { status: 'reviewing' });
           
           const currentExp = expertsDataRef.current[i];
           const qaReport = await executeQualityAssurance(
             ai, model, generatedTaskSpec, generatedPlan.steps[i], currentExp.content || "",
             getThinkingBudget('low', model)
           );

           if (signal.aborted) return;

           updateExpertAt(i, { qa_report: qaReport, retry_count: retryCount });

           if (qaReport.status === 'pass') {
             passedQA = true;
             updateExpertAt(i, { status: 'completed' });
           } else {
             if (retryCount < MAX_RETRIES) {
               retryCount++;
               updateExpertAt(i, { status: 'error' });
               await new Promise(r => setTimeout(r, 1500)); 
             } else {
               passedQA = true; 
               updateExpertAt(i, { status: 'error' });
             }
           }
        }
      }

      setAppState('delivering');
      let fullFinalText = '';
      let fullFinalThoughts = '';

      await streamDeliveryManager(
        ai, model, generatedTaskSpec, expertsDataRef.current,
        currentAttachments,
        getThinkingBudget(config.synthesisLevel, model), signal,
        (textChunk, thoughtChunk, sectionName) => {
            fullFinalText += textChunk;
            fullFinalThoughts += thoughtChunk;
            if (sectionName) setDeliveryPhase(sectionName);
            setFinalOutput(fullFinalText);
            setSynthesisThoughts(fullFinalThoughts);
        }
      );

      if (!signal.aborted) {
        setAppState('completed');
        setProcessEndTime(Date.now());
      }

    } catch (e: any) {
      if (!signal.aborted) {
        console.error(e);
        setAppState('idle');
        setProcessEndTime(Date.now());
      }
    } finally {
       abortControllerRef.current = null;
    }
  };

  return {
    appState, taskSpec, executionPlan, experts, finalOutput, synthesisThoughts,
    runDynamicDeepThink, stopDeepThink, resetDeepThink, processStartTime, processEndTime, deliveryPhase
  };
};
