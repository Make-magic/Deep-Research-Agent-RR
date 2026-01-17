
import { Users, Zap, Brain, Loader2, CheckCircle2, Clock, Search, FileText, LayoutList, ShieldCheck, Copy, Check, Thermometer, PenTool } from 'lucide-react';
import React, { useState, useEffect } from 'react';
import { AppState, TaskSpec, ExecutionPlan, ExpertResult } from '../types';
import ProcessNode from '../ProcessNode';
import ExpertCard from '../ExpertCard';

interface ProcessFlowProps {
  appState: AppState;
  taskSpec?: TaskSpec | null;
  executionPlan?: ExecutionPlan | null;
  managerAnalysis?: any; 
  experts: ExpertResult[];
  defaultExpanded?: boolean;
  processStartTime?: number | null;
  processEndTime?: number | null;
  deliveryPhase?: string;
}

const GlobalTimer = ({ start, end, appState }: { start: number | null | undefined, end: number | null | undefined, appState: AppState }) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    let interval: any;
    const isRunning = appState !== 'idle' && appState !== 'completed' && start;

    if (isRunning) {
      interval = setInterval(() => {
        setElapsed(Date.now() - (start || 0));
      }, 100);
    } else if ((appState === 'completed' || appState === 'idle') && start && end) {
      setElapsed(end - start);
    }

    return () => clearInterval(interval);
  }, [appState, start, end]);

  if (!start) return null;
  const seconds = (elapsed / 1000).toFixed(1);
  return (
    <div className="absolute right-0 top-0 flex items-center gap-1.5 bg-slate-800 text-slate-100 text-xs font-mono py-1 px-2 rounded-lg shadow-sm z-20">
      <Clock size={12} className="text-blue-400" />
      <span>{seconds}s</span>
    </div>
  );
};

const ProcessFlow = ({ appState, taskSpec, executionPlan, experts, defaultExpanded = true, processStartTime, processEndTime, deliveryPhase }: ProcessFlowProps) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);

  const isHistory = appState === 'completed' || (!processStartTime && experts.length > 0);
  
  const isAnalystDone = !!taskSpec;
  const isPlanDone = !!executionPlan;
  const isExecActive = appState === 'executing' || appState === 'quality_control';
  const isDelivering = appState === 'delivering';
  const isComplete = appState === 'completed';

  return (
    <div className="relative space-y-4 pt-4 w-full">
      <GlobalTimer start={processStartTime} end={processEndTime} appState={appState} />

      <div className="relative space-y-2">
        <div className={`absolute left-8 top-2 bottom-2 w-0.5 bg-slate-100 transition-opacity duration-300 ${isExpanded ? 'opacity-100' : 'opacity-0'}`} />

        {/* Node 1: Demands Analyst */}
        <ProcessNode 
          icon={Search} 
          title="Demands Analysis" 
          status={appState === 'analyzing' ? 'active' : (isAnalystDone ? 'completed' : 'idle')}
          isExpanded={isExpanded}
          onToggle={() => setIsExpanded(!isExpanded)}
        >
          {taskSpec ? (
            <div className="text-xs text-slate-600 space-y-2">
               <div className="p-2 bg-slate-50 border border-slate-200 rounded">
                 <span className="font-bold text-slate-700">Core Intent:</span> {taskSpec.core_intent}
               </div>
               <div className="flex gap-2 flex-wrap">
                 {taskSpec.key_constraints?.map((c, i) => (
                   <span key={i} className="px-2 py-1 bg-blue-50 text-blue-700 border border-blue-100 rounded text-[10px]">{c}</span>
                 ))}
               </div>
            </div>
          ) : (
             <div className="flex items-center gap-2 text-slate-500 text-sm">
               <Loader2 size={14} className="animate-spin" /> {appState === 'analyzing' ? 'Deconstructing request...' : 'Pending analysis...'}
             </div>
          )}
        </ProcessNode>

        {/* Node 2: Strategic Planning */}
        <ProcessNode 
          icon={LayoutList} 
          title="Strategic Planning" 
          status={appState === 'planning' ? 'active' : (isPlanDone ? 'completed' : 'idle')}
          isExpanded={isExpanded}
          onToggle={() => setIsExpanded(!isExpanded)}
        >
           {executionPlan ? (
             <div className="text-xs text-slate-600">
               <p className="italic mb-2 text-slate-500">"{executionPlan.thought_process}"</p>
               <div className="space-y-1">
                 {executionPlan.steps?.map((step) => (
                   <div key={step.step_number} className="flex items-center gap-2 p-1.5 rounded hover:bg-slate-50 border border-transparent hover:border-slate-100">
                     <span className="w-5 h-5 flex items-center justify-center bg-slate-200 text-slate-600 rounded-full text-[10px] font-bold shrink-0">{step.step_number}</span>
                     
                     <div className="flex-1 min-w-0 flex items-center gap-2 overflow-hidden">
                        <span className="font-medium text-slate-800 whitespace-nowrap">{step.assigned_role}</span>
                        <span className="text-slate-400 shrink-0">-</span>
                        <span className="truncate text-slate-500">{step.description}</span>
                     </div>

                     <div className="flex items-center gap-1 text-[10px] text-orange-600 bg-orange-50 px-1.5 py-0.5 rounded border border-orange-100 shrink-0" title={`Temperature: ${step.temperature}`}>
                        <Thermometer size={10} />
                        <span className="font-mono">{step.temperature.toFixed(1)}</span>
                     </div>
                   </div>
                 ))}
               </div>
             </div>
           ) : (
             <div className="flex items-center gap-2 text-slate-500 text-sm">
               {appState === 'planning' && <Loader2 size={14} className="animate-spin" />}
               <span>Waiting for analysis...</span>
             </div>
           )}
        </ProcessNode>

        {/* Node 3: Execution & QA */}
        {experts.length > 0 && (
          <ProcessNode 
            icon={Zap} 
            title="Execution & QA" 
            status={isExecActive ? 'active' : (experts.every(e => e.status === 'completed') ? 'completed' : 'idle')}
            isExpanded={isExpanded}
            onToggle={() => setIsExpanded(!isExpanded)}
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              {experts.map((expert) => (
                <ExpertCard key={expert.id} expert={expert} />
              ))}
            </div>
          </ProcessNode>
        )}

        {/* Node 4: Recursive Delivery */}
        <ProcessNode 
          icon={FileText} 
          title="Recursive Refinement" 
          status={isDelivering ? 'active' : (isComplete ? 'completed' : 'idle')}
          isExpanded={isExpanded}
          onToggle={() => setIsExpanded(!isExpanded)}
        >
          <div className="text-sm text-slate-600 pl-2">
              {isDelivering ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-purple-700 bg-purple-50 p-2 rounded-md border border-purple-100">
                    <PenTool className="animate-bounce" size={14} />
                    <span className="font-medium">{deliveryPhase || 'Initializing synthesis...'}</span>
                  </div>
                  {deliveryPhase?.includes('Critique') && (
                     <div className="text-xs text-slate-500 italic ml-6">
                       Comparing draft against expert facts...
                     </div>
                  )}
                </div>
              ) : (isComplete || isHistory ? (
                <div className="flex items-center gap-2 text-emerald-600">
                  <CheckCircle2 size={14} />
                  <span>Final report delivered successfully.</span>
                </div>
              ) : <span className="text-slate-400">Waiting for execution...</span>)}
            </div>
        </ProcessNode>
      </div>
    </div>
  );
};

export default ProcessFlow;
