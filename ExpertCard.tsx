
import React, { useState, useEffect } from 'react';
import { Bot, Loader2, CheckCircle2, BrainCircuit, MessageSquareText, Timer, Search, ShieldCheck, AlertTriangle, Copy, Check } from 'lucide-react';
import MarkdownRenderer from './components/MarkdownRenderer';
import { ExpertResult } from './types';

const TimeDisplay = ({ start, end, status }: { start?: number, end?: number, status: string }) => {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    let interval: any;
    if ((status === 'thinking' || status === 'reviewing') && start) {
      setElapsed(Date.now() - start);
      interval = setInterval(() => {
        setElapsed(Date.now() - start);
      }, 100);
    } else if (end && start) {
      setElapsed(end - start);
    } else {
      setElapsed(0);
    }
    return () => clearInterval(interval);
  }, [status, start, end]);

  if (!start) return null;
  const seconds = (elapsed / 1000).toFixed(1);
  return (
    <div className="flex items-center gap-1 text-[10px] font-mono font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
      <Timer size={10} />
      <span>{seconds}s</span>
    </div>
  );
};

const ExpertCard: React.FC<{ expert: ExpertResult }> = ({ expert }) => {
  const [view, setView] = useState<'thoughts' | 'output' | 'qa'>('output');
  const [copied, setCopied] = useState(false);
  
  const isThinking = expert.status === 'thinking';
  const isReviewing = expert.status === 'reviewing'; // QA Phase
  const isDone = expert.status === 'completed';
  const isPending = expert.status === 'pending';
  const isError = expert.status === 'error';

  useEffect(() => {
    if (isThinking && expert.thoughts && !expert.content) setView('thoughts');
    else if (expert.content && view === 'thoughts' && !expert.thoughts) setView('output');
    else if (isError && expert.qa_report) setView('qa');
  }, [expert.thoughts, expert.content, isThinking, isError]);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!expert.content) return;
    navigator.clipboard.writeText(expert.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`
      relative flex flex-col h-80 rounded-xl border transition-all duration-300 shadow-sm overflow-hidden
      ${isThinking ? 'border-blue-400 bg-white shadow-[0_0_15px_rgba(59,130,246,0.1)]' : ''}
      ${isReviewing ? 'border-purple-400 bg-purple-50/20' : ''}
      ${isDone ? 'border-emerald-400 bg-white' : ''}
      ${isPending ? 'border-slate-200 bg-slate-50/50' : ''}
      ${isError ? 'border-red-400 bg-red-50' : ''}
    `}>
      {/* Header */}
      <div className={`p-3 border-b flex items-start gap-3 
        ${isReviewing ? 'bg-purple-50 border-purple-100' : ''}
        ${isDone ? 'bg-emerald-50/30 border-emerald-100' : ''}
        ${isError ? 'bg-red-50 border-red-100' : 'bg-slate-50/50 border-slate-100'}
      `}>
        <div className={`mt-0.5 p-1.5 rounded-lg 
          ${isThinking ? 'bg-blue-100 text-blue-600' : ''}
          ${isReviewing ? 'bg-purple-100 text-purple-600' : ''}
          ${isError ? 'bg-red-100 text-red-600' : ''}
          ${isDone ? 'bg-emerald-100 text-emerald-600' : 'bg-slate-200 text-slate-600'}
        `}>
          {isReviewing ? <ShieldCheck size={18} /> : <Bot size={18} />}
        </div>
        
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-0.5">
            <h3 className="text-sm font-bold text-slate-800 leading-tight truncate">{expert.role}</h3>
            <div className="flex items-center gap-1.5">
              {expert.content && (
                <button
                  onClick={handleCopy}
                  className={`p-1 rounded-md transition-all duration-200 ${
                    copied 
                    ? 'text-emerald-600 bg-emerald-50' 
                    : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200'
                  }`}
                  title="Copy output"
                >
                  {copied ? <Check size={12} /> : <Copy size={12} />}
                </button>
              )}
              <TimeDisplay start={expert.startTime} end={expert.endTime} status={expert.status} />
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <p className="text-[10px] text-slate-500 truncate flex-1">{expert.description}</p>
            {isReviewing && <span className="text-[10px] font-bold text-purple-600 animate-pulse">Inspecting...</span>}
          </div>
        </div>

        <div className="flex-shrink-0 pt-0.5">
          {isThinking && <Loader2 size={16} className="animate-spin text-blue-600" />}
          {isReviewing && <Search size={16} className="animate-pulse text-purple-600" />}
          {isDone && <CheckCircle2 size={16} className="text-emerald-600" />}
          {isError && <AlertTriangle size={16} className="text-red-600" />}
        </div>
      </div>

      {/* Tabs */}
      {!isPending && (
        <div className="flex border-b border-slate-100 text-[10px] font-medium uppercase tracking-wider">
          <button onClick={() => setView('thoughts')} className={`flex-1 py-2 flex items-center justify-center gap-1.5 ${view === 'thoughts' ? 'bg-slate-100 text-slate-800 border-b-2 border-blue-500' : 'text-slate-400'}`}>
            <BrainCircuit size={12} /> Reasoning
          </button>
          <button onClick={() => setView('output')} className={`flex-1 py-2 flex items-center justify-center gap-1.5 ${view === 'output' ? 'bg-white text-slate-800 border-b-2 border-emerald-500' : 'text-slate-400'}`}>
            <MessageSquareText size={12} /> Output
          </button>
          {expert.qa_report && (
            <button onClick={() => setView('qa')} className={`flex-1 py-2 flex items-center justify-center gap-1.5 ${view === 'qa' ? 'bg-purple-50 text-purple-800 border-b-2 border-purple-500' : 'text-slate-400'}`}>
              <ShieldCheck size={12} /> QA Report
            </button>
          )}
        </div>
      )}
      
      {/* Content Area */}
      <div className="flex-1 overflow-y-auto p-4 custom-scrollbar bg-white">
        {isPending ? (
           <div className="h-full flex flex-col items-center justify-center text-slate-300">
             <Bot size={32} className="mb-2 opacity-50" />
             <span className="text-xs italic">Waiting for assignment...</span>
           </div>
        ) : (
          <>
            {view === 'thoughts' && (
              <div className="prose prose-xs max-w-none">
                {expert.thoughts ? <MarkdownRenderer content={expert.thoughts} className="text-slate-500 font-mono text-[11px]" /> : <span className="italic opacity-50 text-[11px]">Thinking...</span>}
              </div>
            )}
            
            {view === 'output' && (
              <div className="prose prose-sm max-w-none">
                {expert.content ? <MarkdownRenderer content={expert.content} className="text-slate-700 text-xs" /> : <span className="text-slate-400 italic text-[11px]">Generating output...</span>}
              </div>
            )}

            {view === 'qa' && expert.qa_report && (
              <div className="space-y-3">
                <div className={`p-2 rounded border text-xs font-bold flex justify-between ${expert.qa_report.status === 'pass' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                   <span>Status: {expert.qa_report.status.toUpperCase()}</span>
                   <span>Score: {expert.qa_report.score}/100</span>
                </div>
                <div className="text-xs text-slate-600">
                  <p className="font-bold mb-1">Critique:</p>
                  <p>{expert.qa_report.critique}</p>
                </div>
                {expert.qa_report.suggestions && (
                  <div className="text-xs text-slate-600 bg-slate-50 p-2 rounded">
                    <p className="font-bold mb-1">Suggestions:</p>
                    <p>{expert.qa_report.suggestions}</p>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ExpertCard;
