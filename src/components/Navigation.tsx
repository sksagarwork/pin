import React from 'react';
import { LayoutDashboard, UploadCloud, ListOrdered, History, Settings, HelpCircle, Terminal, Play, Pause, CircleDot } from 'lucide-react';
import { useScheduler } from '../context/SchedulerContext';

interface NavigationProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  showConsole: boolean;
  setShowConsole: (show: boolean) => void;
}

export function Navigation({ activeTab, setActiveTab, showConsole, setShowConsole }: NavigationProps) {
  const { schedulerState, queue, pauseScheduler, resumeScheduler } = useScheduler();

  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'upload', label: 'Upload Images', icon: UploadCloud },
    { id: 'queue', label: 'Upload Queue', icon: ListOrdered },
    { id: 'history', label: 'History Logs', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'about', label: 'Installation', icon: HelpCircle },
  ];

  const queuedCount = queue.filter(q => q.status === 'queued').length;

  return (
    <aside className="w-64 bg-[#0a0a0a] border-r border-[#1f1f1f] flex flex-col h-screen sticky top-0" id="sidebar-nav">
      {/* Brand Logo */}
      <div className="p-6 border-b border-[#1f1f1f] flex items-center gap-3">
        <div className="w-9 h-9 rounded-full bg-[#e60023] flex items-center justify-center shadow-lg shadow-[#e60023]/20">
          <svg viewBox="0 0 24 24" className="w-5 h-5 fill-white" xmlns="http://www.w3.org/2000/svg">
            <path d="M12 0a12 12 0 0 0-4.37 23.17c-.07-.63-.13-1.6.03-2.3.14-.6.93-3.97.93-3.97s-.24-.48-.24-1.18c0-1.1.64-1.92 1.43-1.92.67 0 1 .5 1 1.1 0 .68-.43 1.7-.66 2.64-.18.78.4 1.42 1.17 1.42 1.4 0 2.48-1.48 2.48-3.6 0-1.88-1.35-3.2-3.28-3.2-2.24 0-3.55 1.68-3.55 3.4 0 .68.26 1.4.59 1.8.06.08.07.15.05.23l-.22.9c-.04.14-.12.17-.27.1-1-.46-1.62-1.9-1.62-3.07 0-2.5 1.8-4.8 5.25-4.8 2.76 0 4.9 1.97 4.9 4.6 0 2.74-1.73 4.95-4.13 4.95-.8 0-1.56-.42-1.82-.9l-.5 1.9c-.18.68-.67 1.53-.99 2.06A12 12 0 1 0 12 0z" />
          </svg>
        </div>
        <div>
          <h1 className="text-sm font-bold text-white tracking-wider uppercase">Pin Randomizer</h1>
          <p className="text-[10px] text-[#737373] font-mono">CHROME EXTENSION</p>
        </div>
      </div>

      {/* Menu Options */}
      <nav className="flex-1 px-4 py-6 space-y-1.5 overflow-y-auto">
        {menuItems.map((item) => {
          const IconComponent = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              id={`nav-${item.id}`}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-all duration-150 group ${
                isActive
                  ? 'bg-[#1c1c1e] text-white shadow-inner border border-[#2c2c2e]'
                  : 'text-[#a3a3a3] hover:bg-[#121214] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-3">
                <IconComponent
                  className={`w-4 h-4 transition-transform group-hover:scale-105 ${
                    isActive ? 'text-[#e60023]' : 'text-[#737373] group-hover:text-white'
                  }`}
                />
                <span>{item.label}</span>
              </div>
              {item.id === 'queue' && queuedCount > 0 && (
                <span className="text-[10px] px-2 py-0.5 rounded-full font-mono bg-[#e60023]/20 text-[#ff4d6d] border border-[#e60023]/30">
                  {queuedCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Engine Control & Console Panel */}
      <div className="p-4 border-t border-[#1f1f1f] bg-[#070707] space-y-3">
        {/* Active Scheduler Widget */}
        {schedulerState.isActive && (
          <div className="p-3 bg-[#111111] rounded-xl border border-[#262626] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CircleDot className={`w-3.5 h-3.5 animate-pulse ${schedulerState.isPaused ? 'text-amber-500' : 'text-emerald-500'}`} />
              <div className="text-left">
                <p className="text-[11px] font-semibold text-white">
                  {schedulerState.isPaused ? 'Engine Paused' : 'Engine Running'}
                </p>
                <p className="text-[9px] font-mono text-[#a3a3a3]">{queuedCount} posts queued</p>
              </div>
            </div>
            {schedulerState.isPaused ? (
              <button
                onClick={resumeScheduler}
                id="sidebar-resume-btn"
                className="p-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 rounded-lg transition-colors"
                title="Resume Scheduling"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={pauseScheduler}
                id="sidebar-pause-btn"
                className="p-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-500 rounded-lg transition-colors"
                title="Pause Scheduling"
              >
                <Pause className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        )}

        {/* Toggle Simulated Extension Console */}
        <button
          onClick={() => setShowConsole(!showConsole)}
          id="btn-toggle-sandbox-console"
          className={`w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-all ${
            showConsole
              ? 'bg-[#e60023]/10 border-[#e60023]/30 text-[#e60023]'
              : 'bg-[#111] border-[#262626] text-[#a3a3a3] hover:border-[#404040] hover:text-white'
          }`}
        >
          <Terminal className="w-3.5 h-3.5" />
          <span>Sandbox Console</span>
        </button>
      </div>
    </aside>
  );
}
