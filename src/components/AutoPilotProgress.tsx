import React from 'react';
import { useScheduler } from '../context/SchedulerContext';
import { Sparkles, RefreshCw, Calendar, CheckSquare, Layers } from 'lucide-react';

export function AutoPilotProgress() {
  const { isAutoPilotActive, autoPilotProgress } = useScheduler();

  if (!isAutoPilotActive || !autoPilotProgress) return null;

  const { current, total, step, message } = autoPilotProgress;
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;

  // Icons based on step
  const getStepIcon = () => {
    switch (step) {
      case 'generating_metadata':
        return <Sparkles className="w-8 h-8 text-[#e60023] animate-pulse" />;
      case 'compiling_queue':
        return <Calendar className="w-8 h-8 text-amber-400 animate-bounce" />;
      case 'starting_scheduler':
        return <Layers className="w-8 h-8 text-emerald-400 animate-spin" />;
      default:
        return <RefreshCw className="w-8 h-8 text-neutral-400 animate-spin" />;
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
      <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-8 max-w-md w-full space-y-6 text-center shadow-2xl">
        {/* Animated Icon Container */}
        <div className="w-16 h-16 bg-[#161619] border border-[#2a2a2d] rounded-2xl flex items-center justify-center mx-auto shadow-inner">
          {getStepIcon()}
        </div>

        {/* Title and Step */}
        <div className="space-y-1.5">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider">
            {step === 'generating_metadata' && 'Gemini AI Copywriting'}
            {step === 'compiling_queue' && 'Structuring Board Timelines'}
            {step === 'starting_scheduler' && 'Starting Automation Daemon'}
            {step === 'completed' && 'Campaign Activated!'}
          </h3>
          <p className="text-xs text-[#737373] leading-relaxed max-w-xs mx-auto">
            {message}
          </p>
        </div>

        {/* Progress Bar */}
        {step === 'generating_metadata' && (
          <div className="space-y-2">
            <div className="flex justify-between items-center text-[10px] font-mono font-bold text-[#737373]">
              <span>OPTIMIZING CAPTIONS</span>
              <span>{current} / {total} IMAGES ({pct}%)</span>
            </div>
            <div className="w-full bg-[#161619] h-2 rounded-full overflow-hidden border border-[#222]">
              <div 
                className="bg-gradient-to-r from-[#e60023] to-[#ad001a] h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        )}

        {step !== 'generating_metadata' && (
          <div className="flex justify-center items-center gap-2 py-1">
            <RefreshCw className="w-4 h-4 text-neutral-500 animate-spin" />
            <span className="text-[10px] font-mono font-bold text-[#737373] uppercase tracking-wider">
              Finalizing schedule blocks...
            </span>
          </div>
        )}

        {/* Footer info */}
        <div className="pt-2 border-t border-[#1a1a1c] flex items-center justify-center gap-2 text-[9px] text-[#555] font-mono uppercase">
          <CheckSquare className="w-3.5 h-3.5 text-emerald-500" />
          <span>Non-blocking background sync active</span>
        </div>
      </div>
    </div>
  );
}
