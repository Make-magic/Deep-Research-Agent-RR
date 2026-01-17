
import React from 'react';
import { useUI } from './hooks/useUI';
import { useSessionManager } from './hooks/useSessionManager';
import { useOrchestrator } from './hooks/useOrchestrator';

import SettingsModal from './SettingsModal';
import Header from './components/Header';
import ChatInput from './components/InputSection';
import Sidebar from './components/Sidebar';
import ChatArea from './components/ChatArea';

const App = () => {
  // 1. UI State
  const { 
    isSidebarOpen, setIsSidebarOpen, toggleSidebar,
    isSettingsOpen, setIsSettingsOpen,
    focusTrigger, triggerFocus 
  } = useUI();

  // 2. Data & Session Management
  const {
    config, setConfig,
    selectedModel, setSelectedModel,
    sessions, currentSessionId, setCurrentSessionId,
    messages, query, setQuery,
    clearActiveSession, deleteSession,
    createNewSession, updateCurrentSessionMessages 
  } = useSessionManager();

  // 3. AI Orchestration
  const {
    appState,
    taskSpec,
    executionPlan,
    experts,
    finalOutput,
    processStartTime,
    processEndTime,
    deliveryPhase,
    handleRun,
    handleStop,
    handleReset
  } = useOrchestrator({
    sessionManager: {
      messages,
      currentSessionId,
      createNewSession,
      updateCurrentSessionMessages,
      setQuery
    },
    selectedModel,
    config,
    onGenerationComplete: triggerFocus
  });

  // --- Wrapper Handlers ---

  const onNewChat = () => {
    handleReset(); // Reset DeepThink engine
    clearActiveSession(); // Clear UI session state
    triggerFocus();
    if (window.innerWidth < 1024) setIsSidebarOpen(false);
  };

  const onSelectSession = (id: string) => {
    handleReset();
    setCurrentSessionId(id);
    triggerFocus();
    if (window.innerWidth < 1024) setIsSidebarOpen(false);
  };

  const onDeleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    deleteSession(id);
  };

  return (
    <div className="flex flex-col h-screen bg-white text-slate-800 font-sans selection:bg-blue-100 selection:text-blue-900">
      
      <SettingsModal 
        isOpen={isSettingsOpen} 
        onClose={() => setIsSettingsOpen(false)}
        config={config}
        setConfig={setConfig}
        model={selectedModel}
      />

      <Header
        selectedModel={selectedModel}
        setSelectedModel={setSelectedModel}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onToggleSidebar={toggleSidebar}
        onNewChat={onNewChat}
        config={config}
      />

      <div className="flex flex-1 overflow-hidden relative">
        <Sidebar 
          isOpen={isSidebarOpen}
          onClose={() => setIsSidebarOpen(false)}
          sessions={sessions}
          currentSessionId={currentSessionId}
          onSelectSession={onSelectSession}
          onNewChat={onNewChat}
          onDeleteSession={onDeleteSession}
        />

        <main className="flex-1 flex flex-col min-w-0 bg-white relative">
          <ChatArea 
            messages={messages}
            appState={appState}
            taskSpec={taskSpec}
            executionPlan={executionPlan}
            experts={experts}
            finalOutput={finalOutput}
            processStartTime={processStartTime}
            processEndTime={processEndTime}
            deliveryPhase={deliveryPhase}
          />

          <div className="absolute bottom-0 left-0 right-0 z-20 pointer-events-none p-4 pb-6 flex justify-center bg-gradient-to-t from-white via-white/80 to-transparent">
            <div className="pointer-events-auto w-full max-w-4xl">
              <ChatInput 
                query={query} 
                setQuery={setQuery} 
                onRun={(attachments) => handleRun(query, attachments)} 
                onStop={handleStop}
                appState={appState} 
                focusTrigger={focusTrigger}
              />
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

export default App;
