
import { useEffect, useCallback } from 'react';
import { useDeepThink } from './useDeepThink';
import { ChatMessage, MessageAttachment, AppConfig, ModelOption } from '../types';

interface SessionInterface {
  messages: ChatMessage[];
  currentSessionId: string | null;
  createNewSession: (msgs: ChatMessage[]) => string;
  updateCurrentSessionMessages: (msgs: ChatMessage[]) => void;
  setQuery: (q: string) => void;
}

interface OrchestratorProps {
  sessionManager: SessionInterface;
  selectedModel: ModelOption;
  config: AppConfig;
  onGenerationComplete: () => void; // Callback to UI (e.g., focus trigger)
}

export const useOrchestrator = ({ 
  sessionManager, 
  selectedModel, 
  config,
  onGenerationComplete 
}: OrchestratorProps) => {
  const { 
    appState, 
    taskSpec, 
    executionPlan, 
    experts, 
    finalOutput, 
    synthesisThoughts, 
    processStartTime, 
    processEndTime,
    deliveryPhase,
    runDynamicDeepThink, 
    stopDeepThink, 
    resetDeepThink 
  } = useDeepThink();

  const { 
    messages, 
    currentSessionId, 
    createNewSession, 
    updateCurrentSessionMessages,
    setQuery 
  } = sessionManager;

  // 1. Handle Run Trigger
  const handleRun = useCallback((queryText: string, attachments: MessageAttachment[] = []) => {
    if (!queryText.trim() && attachments.length === 0) return;
    
    // Create User Message
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: queryText,
      attachments: attachments
    };

    const newMessages = [...messages, userMsg];
    
    // Persist or Update Session
    if (!currentSessionId) {
      createNewSession(newMessages);
    } else {
      updateCurrentSessionMessages(newMessages);
    }

    // Start Engine
    runDynamicDeepThink(queryText, newMessages, selectedModel, config);
    setQuery('');
  }, [messages, currentSessionId, createNewSession, updateCurrentSessionMessages, runDynamicDeepThink, selectedModel, config, setQuery]);

  // 2. Handle Completion (The Effect)
  useEffect(() => {
    if (appState === 'completed') {
      const finalizedMessage: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'model',
        content: finalOutput,
        taskSpec: taskSpec,
        executionPlan: executionPlan,
        experts: experts,
        synthesisThoughts: synthesisThoughts,
        isThinking: false,
        totalDuration: (processStartTime && processEndTime) ? (processEndTime - processStartTime) : undefined,
        deliveryPhase: deliveryPhase
      };
      
      const newMessages = [...messages, finalizedMessage];
      
      if (currentSessionId) {
        updateCurrentSessionMessages(newMessages);
      } else {
        createNewSession(newMessages);
      }

      resetDeepThink();
      onGenerationComplete();
    }
  }, [appState, finalOutput, taskSpec, executionPlan, experts, synthesisThoughts, processStartTime, processEndTime, currentSessionId, messages, updateCurrentSessionMessages, createNewSession, resetDeepThink, onGenerationComplete, deliveryPhase]);

  // 3. Reset Logic (Wraps deepthink reset + UI needs)
  const handleReset = useCallback(() => {
    stopDeepThink();
    resetDeepThink();
  }, [stopDeepThink, resetDeepThink]);

  return {
    // Engine State
    appState,
    taskSpec,
    executionPlan,
    experts,
    finalOutput,
    processStartTime,
    processEndTime,
    deliveryPhase,
    
    // Actions
    handleRun,
    handleStop: stopDeepThink,
    handleReset
  };
};
