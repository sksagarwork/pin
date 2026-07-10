import React, { useEffect, useRef } from 'react';
import { useScheduler } from '../context/SchedulerContext';
import { Terminal, X, RefreshCw, Layers, ShieldCheck, Play, ArrowRight, Chrome } from 'lucide-react';

interface ExtensionConsoleProps {
  onClose: () => void;
}

export function ExtensionConsole({ onClose }: ExtensionConsoleProps) {
  const { 
    isSimulating, activeSimulationPin, simulationLogLines, 
    clearSimulationLogs, logs, schedulerState 
  } = useScheduler();

  const terminalEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll terminal logs to bottom on changes
  useEffect(() => {
    terminalEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [simulationLogLines]);

  return (
    <div className="w-80 bg-[#0d0d10] border-l border-[#1f1f21] flex flex-col h-screen sticky top-0 shadow-2xl shrink-0" id="extension-console-panel">
      {/* Header */}
      <div className="p-4 border-b border-[#1f1f21] flex items-center justify-between bg-[#08080a]">
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-[#e60023]" />
          <span className="text-xs font-bold text-white uppercase tracking-wider">Sandbox extension console</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 text-[#737373] hover:text-white rounded-lg transition"
          title="Hide Console"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main content body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        
        {/* Active Simulation Status / Virtual Tab Visualizer */}
        {isSimulating && activeSimulationPin ? (
          <div className="p-4 bg-[#e60023]/5 border border-[#e60023]/20 rounded-2xl space-y-4">
            
            {/* Virtual Browser Tab Header */}
            <div className="flex items-center justify-between border-b border-[#222] pb-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Chrome className="w-3.5 h-3.5 text-red-500 animate-spin shrink-0" />
                <span className="text-[10px] font-mono text-white truncate">pinterest.com/pin-creation-tool</span>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-bold border border-emerald-500/20">
                ACTIVE
              </span>
            </div>

            {/* Simulated Pinterest automation card */}
            <div className="space-y-2.5 text-left bg-[#111] p-3 rounded-xl border border-[#222]">
              <p className="text-[9px] font-bold text-[#737373] uppercase tracking-wider">Virtual Form Auto-Fill</p>
              
              <div className="space-y-1.5 text-[10.5px]">
                <div className="flex justify-between">
                  <span className="text-[#888]">Injected Asset:</span>
                  <span className="text-white truncate max-w-[120px] font-mono font-medium">{activeSimulationPin.imageName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#888]">Title:</span>
                  <span className="text-white truncate max-w-[120px]">{activeSimulationPin.title || 'Draft Title'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#888]">Target Board:</span>
                  <span className="text-red-400 font-bold">#{activeSimulationPin.board}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#888]">Link:</span>
                  <span className="text-white truncate max-w-[120px] font-mono">{activeSimulationPin.destinationUrl}</span>
                </div>
              </div>

              {/* Progress Line */}
              <div className="pt-2">
                <div className="w-full bg-[#222] rounded-full h-1 relative overflow-hidden">
                  <div className="bg-[#e60023] h-full rounded-full animate-progress" style={{ width: '85%' }} />
                </div>
                <p className="text-[8px] text-[#737373] font-semibold text-right mt-1 font-mono">Filling form inputs...</p>
              </div>
            </div>

          </div>
        ) : (
          <div className="p-4 bg-[#111113] border border-[#222] rounded-2xl text-center space-y-2 text-[#737373]">
            <Layers className="w-6 h-6 text-[#222] mx-auto mb-1" />
            <p className="text-xs font-bold text-white">No Active Automation Sessions</p>
            <p className="text-[10px] text-[#737373] leading-relaxed max-w-xs mx-auto">
              {schedulerState.isActive && !schedulerState.isPaused
                ? 'Listening for scheduled alarms. Console will open once a post time arrives.'
                : 'Scheduler is inactive. Launch an active upload queue to engage the sandbox worker.'}
            </p>
          </div>
        )}

        {/* Console logs */}
        <div className="flex-1 flex flex-col space-y-2 text-left">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-bold text-[#888] uppercase tracking-wider">Under-The-Hood Logs</span>
            {simulationLogLines.length > 0 && (
              <button
                onClick={clearSimulationLogs}
                className="text-[9px] text-[#e60023] hover:underline font-bold"
              >
                Clear Screen
              </button>
            )}
          </div>

          {/* Code IDE Output screen */}
          <div className="bg-black border border-[#1f1f21] rounded-xl p-3.5 font-mono text-[10px] text-emerald-400 min-h-[300px] max-h-[400px] overflow-y-auto space-y-2 leading-relaxed">
            {simulationLogLines.map((line, idx) => (
              <div key={idx} className="border-b border-[#111] pb-1 font-medium">
                {line}
              </div>
            ))}
            {simulationLogLines.length === 0 && (
              <div className="text-[#555] italic text-center pt-24">
                Console is idle.<br />Waiting for background triggers...
              </div>
            )}
            <div ref={terminalEndRef} />
          </div>
        </div>

      </div>
    </div>
  );
}
