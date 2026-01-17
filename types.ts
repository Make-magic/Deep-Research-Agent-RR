
import { GenerateContentResponse } from "@google/genai";

export type { GenerateContentResponse };

export type ModelOption = 'gemini-3-flash-preview' | 'gemini-3-pro-preview' | 'custom' | string;
export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';
export type ApiProvider = 'google' | 'openai' | 'deepseek' | 'anthropic' | 'xai' | 'mistral' | 'custom';

export type CustomModel = {
  id: string;
  name: string;
  provider: ApiProvider;
  apiKey?: string;
  baseUrl?: string;
};

// --- Organizational Artifacts ---

export type TaskSpec = {
  original_query: string;
  core_intent: string;
  key_constraints: string[];
  forbidden_actions: string[];
  output_format_requirements: string;
  complexity_score: number; // 1-10
};

export type PlanStep = {
  id: string;
  step_number: number;
  description: string;
  assigned_role: string;
  role_description: string;
  input_dependencies: string[]; // output from which previous steps?
  temperature: number;
};

export type ExecutionPlan = {
  thought_process: string;
  steps: PlanStep[];
};

export type QAReport = {
  step_id: string;
  status: 'pass' | 'fail';
  score: number; // 0-100
  critique: string;
  suggestions?: string;
};

export type ExpertResult = {
  id: string; // ties to PlanStep.id
  role: string;
  description: string;
  temperature: number;
  prompt: string; // The specific prompt for this step
  status: 'pending' | 'thinking' | 'completed' | 'error' | 'reviewing';
  content?: string;
  thoughts?: string; 
  thoughtProcess?: string; 
  startTime?: number;
  endTime?: number;
  round?: number; 
  qa_report?: QAReport | null; // Result from the Inspector
  retry_count?: number;
};

export type AppState = 
  | 'idle' 
  | 'analyzing'      // Demands Analysis
  | 'planning'       // Strategic Planning
  | 'executing'      // Expert Working
  | 'quality_control'// Inspector Reviewing
  | 'delivering'     // Final Synthesis
  | 'completed';

export type AppConfig = {
  planningLevel: ThinkingLevel;
  expertLevel: ThinkingLevel;
  synthesisLevel: ThinkingLevel;
  customApiKey?: string;
  customBaseUrl?: string;
  enableCustomApi?: boolean;
  maxRetryAttempts: number; // Controls the QA loop limit (0-5)
  apiProvider?: ApiProvider;
  customModels?: CustomModel[];
};

export type MessageAttachment = {
  id: string;
  type: 'image';
  mimeType: string;
  data: string; // Base64 string
  url?: string; // For display
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'model';
  content: string;
  attachments?: MessageAttachment[];
  
  // Organizational Data (for Model messages)
  taskSpec?: TaskSpec | null;
  executionPlan?: ExecutionPlan | null;
  experts?: ExpertResult[]; // The execution log
  isThinking?: boolean;
  totalDuration?: number;
  synthesisThoughts?: string;
  analysis?: any; // Deprecated/Legacy
  deliveryPhase?: string; // New: To show which section is being written
};

export type ChatSession = {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: number;
  model: ModelOption;
};
