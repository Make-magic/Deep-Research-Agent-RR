
import { useState, useCallback, useEffect } from 'react';

export const useUI = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  
  // A counter used to trigger focus on the input field programmatically
  const [focusTrigger, setFocusTrigger] = useState(0);

  const toggleSidebar = useCallback(() => setIsSidebarOpen(prev => !prev), []);
  const toggleSettings = useCallback(() => setIsSettingsOpen(prev => !prev), []);
  
  const triggerFocus = useCallback(() => {
    setFocusTrigger(prev => prev + 1);
  }, []);

  // Auto-close sidebar on mobile on initial load
  useEffect(() => {
    if (window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  }, []);

  return {
    isSidebarOpen,
    setIsSidebarOpen,
    toggleSidebar,
    isSettingsOpen,
    setIsSettingsOpen,
    toggleSettings,
    focusTrigger,
    triggerFocus
  };
};
