
/**
 * @deprecated
 * This hook has been split into:
 * - useUI.ts
 * - useSessionManager.ts
 * - useOrchestrator.ts
 * 
 * Please do not use this file in new components.
 */
export const useAppLogic = () => {
    throw new Error("useAppLogic is deprecated. Use useUI, useSessionManager, and useOrchestrator instead.");
};
