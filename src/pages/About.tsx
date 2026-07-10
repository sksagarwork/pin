import React from 'react';
import { 
  HelpCircle, CheckCircle, Info, Download, Terminal, Settings2, Play, Chrome, Folder, 
  ArrowRight, ShieldCheck, Heart 
} from 'lucide-react';

export function AboutPage() {
  const steps = [
    {
      index: '01',
      title: 'Assemble Directory',
      icon: Folder,
      description: 'Create a new, empty folder on your computer named "Pinterest Random Scheduler".'
    },
    {
      index: '02',
      title: 'Place Code Files',
      icon: Terminal,
      description: 'Navigate to Settings, copy the files (manifest.json, background.js, content.js), and save them inside your new folder.'
    },
    {
      index: '03',
      title: 'Configure Chrome Developer Mode',
      icon: Chrome,
      description: 'Open a new Google Chrome window, navigate to "chrome://extensions", and enable the "Developer mode" toggle in the top-right corner.'
    },
    {
      index: '04',
      title: 'Load Unpacked Extension',
      icon: Download,
      description: 'Click the "Load unpacked" button in the top-left corner, select your "Pinterest Random Scheduler" folder, and you are active!'
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in text-left max-w-4xl mx-auto" id="about-page">
      
      {/* Hero Header */}
      <div className="p-8 bg-gradient-to-br from-[#111] to-[#070707] border border-[#1f1f21] rounded-3xl relative overflow-hidden">
        <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none">
          <HelpCircle className="w-48 h-48 text-white" />
        </div>

        <span className="text-[10px] font-bold text-[#e60023] uppercase tracking-widest bg-[#e60023]/10 px-3 py-1 rounded-full border border-[#e60023]/20">
          User Manual & Guide
        </span>
        <h2 className="text-2xl font-extrabold text-white mt-4">Pinterest Random Scheduler</h2>
        <p className="text-sm text-[#888] mt-2 max-w-xl leading-relaxed">
          Our specialized Chrome Extension algorithm generates organic-feeling random timestamps within permitted windows, avoiding automated detection bots while building high-converting Pinterest boards.
        </p>
      </div>

      {/* Grid Steps */}
      <div className="space-y-4">
        <h3 className="text-sm font-bold text-white uppercase tracking-wider">Chrome Developer Installation Guide</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {steps.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.index} className="p-5 bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl flex items-start gap-4 hover:border-[#333] transition-all">
                <div className="w-10 h-10 rounded-xl bg-[#141416] border border-[#222] text-[#e60023] font-bold flex items-center justify-center shrink-0 text-sm font-mono shadow-md">
                  {step.index}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">{step.title}</h4>
                  <p className="text-[11px] text-[#737373] mt-1.5 leading-relaxed">{step.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Extension Capabilities & Benefits */}
      <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6 space-y-4">
        <h3 className="text-xs font-bold text-white uppercase tracking-wider pb-3 border-b border-[#222]">Core Capabilities</h3>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500" /> Humanized Spacing
            </h4>
            <p className="text-[10.5px] text-[#737373] leading-relaxed">
              Splits timespans into sub-segments with random minute offsets to emulate authentic manual browsing.
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Terminal className="w-4 h-4 text-[#e60023]" /> Background Workers
            </h4>
            <p className="text-[10.5px] text-[#737373] leading-relaxed">
              Utilizes Chrome Alarms and Service Workers to process posts in the background without locking your screen.
            </p>
          </div>

          <div className="space-y-1.5">
            <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
              <Info className="w-4 h-4 text-sky-400" /> Local Storage Protection
            </h4>
            <p className="text-[10.5px] text-[#737373] leading-relaxed">
              Uses high-efficiency IndexedDB browser databases to safeguard uploaded images against cache wipes.
            </p>
          </div>
        </div>
      </div>

      {/* Footer support */}
      <div className="flex items-center justify-between p-4 bg-[#111] border border-[#222] rounded-2xl">
        <span className="text-[10.5px] text-[#737373] flex items-center gap-1">
          Made with <Heart className="w-3 h-3 text-[#e60023] fill-[#e60023]" /> for expert marketers.
        </span>
        <span className="text-[10px] text-[#737373] font-mono">
          Extension Version: 1.0.0 (Manifest V3)
        </span>
      </div>

    </div>
  );
}
