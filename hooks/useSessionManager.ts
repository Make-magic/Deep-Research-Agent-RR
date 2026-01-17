
import { useState, useEffect, useCallback } from 'react';
import { ModelOption, AppConfig, ChatMessage } from '../types';
import { STORAGE_KEYS, DEFAULT_CONFIG, getValidThinkingLevels } from '../config';
import { useChatSessions } from './useChatSessions';
import { setInterceptorUrl } from '../interceptor';

export const useSessionManager = () => {
  // 1. Configuration State
  const [config, setConfig] = useState<AppConfig>(() => {
    const cached = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (cached) {
      try {
        return { ...DEFAULT_CONFIG, ...JSON.parse(cached) };
      } catch (e) {
        return DEFAULT_CONFIG;
      }
    }
    return DEFAULT_CONFIG;
  });

  const [selectedModel, setSelectedModel] = useState<ModelOption>(() => {
    const cached = localStorage.getItem(STORAGE_KEYS.MODEL);
    return (cached as ModelOption) || 'gemini-3-flash-preview';
  });

  // 2. Underlying Storage
  const { 
    sessions, 
    currentSessionId, 
    setCurrentSessionId,
    createSession, 
    updateSessionMessages, 
    deleteSession: deleteSessionFromStorage,
    getSession,
    clearCurrentSession
  } = useChatSessions();

  // 3. Active Session State
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [query, setQuery] = useState('');

  // --- Effects ---

  // Persistence: Config
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(config));
  }, [config]);

  // Persistence: Model
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MODEL, selectedModel);
  }, [selectedModel]);

  // Persistence: Session ID
  useEffect(() => {
    const cachedSessionId = localStorage.getItem(STORAGE_KEYS.SESSION_ID);
    if (cachedSessionId && sessions.some(s => s.id === cachedSessionId)) {
      setCurrentSessionId(cachedSessionId);
    }
  }, [sessions, setCurrentSessionId]);

  useEffect(() => {
    if (currentSessionId) {
      localStorage.setItem(STORAGE_KEYS.SESSION_ID, currentSessionId);
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION_ID);
    }
  }, [currentSessionId]);

  // Interceptor Sync
  useEffect(() => {
    if (config.enableCustomApi && config.customBaseUrl) {
      setInterceptorUrl(config.customBaseUrl);
    } else {
      setInterceptorUrl(null);
    }
    return () => setInterceptorUrl(null);
  }, [config.enableCustomApi, config.customBaseUrl]);

  // Model Constraints Logic
  useEffect(() => {
    const validLevels = getValidThinkingLevels(selectedModel);
    setConfig(prev => {
      const newPlanning = validLevels.includes(prev.planningLevel) ? prev.planningLevel : 'low';
      const newExpert = validLevels.includes(prev.expertLevel) ? prev.expertLevel : 'low';
      const newSynthesis = validLevels.includes(prev.synthesisLevel) ? prev.synthesisLevel : 'high';
      
      if (newPlanning !== prev.planningLevel || newExpert !== prev.expertLevel || newSynthesis !== prev.synthesisLevel) {
        return {
          ...prev,
          planningLevel: newPlanning as any,
          expertLevel: newExpert as any,
          synthesisLevel: newSynthesis as any,
        };
      }
      return prev;
    });
  }, [selectedModel]);

  // Sync Active Messages with Current Session
  useEffect(() => {
    if (currentSessionId) {
      const session = getSession(currentSessionId);
      if (session) {
        setMessages(session.messages);
        // Only update model if session has one recorded, otherwise keep current selection
        if (session.model) {
            setSelectedModel(session.model);
        }
      }
    } else {
      setMessages([]);
    }
  }, [currentSessionId, getSession]);

  // --- Actions ---

  const addMessage = useCallback((msg: ChatMessage) => {
    setMessages(prev => {
        const next = [...prev, msg];
        
        // Sync to storage
        if (currentSessionId) {
            updateSessionMessages(currentSessionId, next);
        } else {
            // Note: If no session ID, we usually create one. 
            // This case handles optimistic updates before creation if needed, 
            // though createSession typically handles the first batch.
        }
        return next;
    });
  }, [currentSessionId, updateSessionMessages]);

  const createNewSession = useCallback((initialMessages: ChatMessage[]) => {
      const newId = createSession(initialMessages, selectedModel);
      setMessages(initialMessages);
      return newId;
  }, [createSession, selectedModel]);

  const updateCurrentSessionMessages = useCallback((newMessages: ChatMessage[]) => {
      if (currentSessionId) {
          updateSessionMessages(currentSessionId, newMessages);
          setMessages(newMessages);
      }
  }, [currentSessionId, updateSessionMessages]);

  const clearActiveSession = useCallback(() => {
    setCurrentSessionId(null);
    setMessages([]);
    setQuery('');
  }, [setCurrentSessionId]);

  const deleteSession = useCallback((id: string) => {
    deleteSessionFromStorage(id);
    if (currentSessionId === id) {
      clearActiveSession();
    }
  }, [deleteSessionFromStorage, currentSessionId, clearActiveSession]);

  return {
    // Config Data
    config, setConfig,
    selectedModel, setSelectedModel,
    
    // Session Data
    sessions,
    currentSessionId,
    setCurrentSessionId,
    
    // Active Chat State
    messages,
    query, setQuery,

    // Actions
    addMessage,
    createNewSession,
    updateCurrentSessionMessages,
    clearActiveSession,
    deleteSession
  };
};
