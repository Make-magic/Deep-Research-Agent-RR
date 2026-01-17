
import React from 'react';
import { RefreshCw, Hash } from 'lucide-react';
import { AppConfig, ModelOption } from '../../types';
import { getValidThinkingLevels } from '../../config';
import LevelSelect from './LevelSelect';

interface ThinkingSectionProps {
  config: AppConfig;
  setConfig: (c: AppConfig) => void;
  model: ModelOption;
}

const ThinkingSection = ({ config, setConfig, model }: ThinkingSectionProps) => {
  const validLevels = getValidThinkingLevels(model);

  return (
    <div className="border-t border-slate-100 pt-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Thinking Process</h3>
      </div>
       
       <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-lg space-y-3">
          <div className="flex items-center gap-2 mb-1">
             <RefreshCw size={16} className="text-indigo-600" />
             <div>
                <p className="text-sm font-medium text-indigo-900">Iterative Refinement (QA Loop)</p>
                <p className="text-[10px] text-indigo-600/80">If QA fails, how many times should the expert retry?</p>
             </div>
          </div>
          
          <div className="flex items-center gap-3">
             <div className="relative flex-1">
               <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                 <Hash size={14} className="text-indigo-400" />
               </div>
               <input 
                  type="number" 
                  min="0" 
                  max="5"
                  value={config.maxRetryAttempts ?? 2} 
                  onChange={(e) => setConfig({ ...config, maxRetryAttempts: Math.min(5, Math.max(0, parseInt(e.target.value) || 0)) })}
                  className="pl-8 w-full bg-white border border-indigo-200 text-indigo-900 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2"
               />
             </div>
             <span className="text-xs font-bold text-indigo-600 whitespace-nowrap">
               Max Retries
             </span>
          </div>
       </div>

      <LevelSelect 
        label="Manager: Planning Strategy" 
        value={config.planningLevel} 
        validLevels={validLevels}
        onChange={(v) => setConfig({ ...config, planningLevel: v })}
        desc="Controls the depth of initial query analysis and expert delegation."
      />
      
      <LevelSelect 
        label="Experts: Execution Depth" 
        value={config.expertLevel} 
        validLevels={validLevels}
        onChange={(v) => setConfig({ ...config, expertLevel: v })}
        desc="Determines how deeply each expert persona thinks about their specific task."
      />
      
      <LevelSelect 
        label="Manager: Final Synthesis" 
        value={config.synthesisLevel} 
        validLevels={validLevels}
        onChange={(v) => setConfig({ ...config, synthesisLevel: v })}
        desc="Controls the reasoning effort for aggregating results into the final answer."
      />
    </div>
  );
};

export default ThinkingSection;
