import React, { useState, useEffect } from 'react';
import { useScheduler } from '../context/SchedulerContext';
import { 
  Calendar, CheckCircle2, XCircle, Clock, Image, TrendingUp, AlertCircle, 
  ArrowRight, Play, Pause, Shield, ShieldCheck, Lock, Check, ExternalLink, 
  X, RefreshCw, Key, HelpCircle 
} from 'lucide-react';
import { DbImagePreview } from '../components/DbImagePreview';

export function Dashboard() {
  const { 
    queue, history, schedulerState, resumeScheduler, pauseScheduler,
    pinterestAccount, setPinterestAccountData 
  } = useScheduler();
  const [countdownStr, setCountdownStr] = useState<string>('-- : -- : --');
  const [nextPinTitle, setNextPinTitle] = useState<string | null>(null);

  // Pinterest Scope Checkboxes
  const [scopes, setScopes] = useState<Record<string, boolean>>({
    'boards:read': true,
    'boards:write': true,
    'pins:read': true,
    'pins:write': true,
    'user_accounts:read': true,
  });

  // Chrome Extension Browser Permissions Checkboxes
  const [extPermissions, setExtPermissions] = useState<Record<string, boolean>>({
    'storage': true,
    'alarms': true,
    'activeTab': true,
    'scripting': true,
    'notifications': true,
  });

  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authStep, setAuthStep] = useState<'initial' | 'requesting' | 'granted'>('initial');
  const [isRevoking, setIsRevoking] = useState(false);

  // Stats Calculations
  const totalImagesCount = queue.length + history.length;
  const queuedCount = queue.filter(q => q.status === 'queued').length;
  const uploadingCount = queue.filter(q => q.status === 'uploading').length;
  
  const startOfToday = new Date().setHours(0, 0, 0, 0);
  const postedToday = history.filter(h => h.status === 'completed' && h.uploadedTime >= startOfToday).length;
  const totalCompleted = history.filter(h => h.status === 'completed').length;
  const totalFailed = history.filter(h => h.status === 'failed').length;

  const totalProcessed = totalCompleted + totalFailed;
  const successRate = totalProcessed > 0 ? Math.round((totalCompleted / totalProcessed) * 100) : 100;

  // Next upload countdown logic
  useEffect(() => {
    const queuedItems = queue.filter(q => q.status === 'queued');
    if (queuedItems.length === 0 || !schedulerState.isActive || schedulerState.isPaused) {
      setCountdownStr('-- : -- : --');
      setNextPinTitle(null);
      return;
    }

    // Find chronologically closest future queued item
    const sortedQueued = [...queuedItems].sort((a, b) => a.scheduledTime - b.scheduledTime);
    const nextItem = sortedQueued[0];
    setNextPinTitle(nextItem.title);

    const updateTimer = () => {
      const now = Date.now();
      const diff = nextItem.scheduledTime - now;

      if (diff <= 0) {
        setCountdownStr('Publishing now...');
      } else {
        const hours = Math.floor(diff / (1000 * 60 * 60));
        const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
        const secs = Math.floor((diff % (1000 * 60)) / 1000);

        const hStr = hours.toString().padStart(2, '0');
        const mStr = mins.toString().padStart(2, '0');
        const sStr = secs.toString().padStart(2, '0');

        setCountdownStr(`${hStr}:${mStr}:${sStr}`);
      }
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [queue, schedulerState]);

  // Visual Progress Ring Data
  const totalSlots = queue.length + history.length;
  const completedSlots = history.length;
  const percentageCompleted = totalSlots > 0 ? Math.round((completedSlots / totalSlots) * 100) : 0;
  
  const radius = 50;
  const stroke = 8;
  const normalizedRadius = radius - stroke * 2;
  const circumference = normalizedRadius * 2 * Math.PI;
  const strokeDashoffset = circumference - (percentageCompleted / 100) * circumference;

  // Format upcoming schedule for timeline (first 6 queued items)
  const upcomingQueue = [...queue.filter(q => q.status === 'queued')]
    .sort((a, b) => a.scheduledTime - b.scheduledTime)
    .slice(0, 6);

  // Format recent history (first 5 logs)
  const recentHistory = history.slice(0, 5);

  return (
    <div className="space-y-8 animate-fade-in" id="dashboard-page">
      {/* Top Banner with Clock Control */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 p-6 bg-[#111111] border border-[#222] rounded-2xl">
        <div>
          <h2 className="text-xl font-bold text-white">Scheduling Overview</h2>
          <p className="text-sm text-[#888]">Live stats and countdown control for automated Pinterest publishing.</p>
        </div>
        
        {schedulerState.isActive && (
          <div className="flex items-center gap-3">
            <span className={`px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 ${
              schedulerState.isPaused 
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
            }`}>
              <span className={`w-2 h-2 rounded-full ${schedulerState.isPaused ? 'bg-amber-500' : 'bg-emerald-500 animate-pulse'}`} />
              {schedulerState.isPaused ? 'Scheduler Paused' : 'Scheduler Active'}
            </span>
            {schedulerState.isPaused ? (
              <button
                onClick={resumeScheduler}
                id="dashboard-resume-btn"
                className="flex items-center gap-2 px-4 py-2 bg-[#e60023] hover:bg-[#ad001a] text-white text-xs font-semibold rounded-xl transition"
              >
                <Play className="w-3.5 h-3.5" />
                Resume Scheduler
              </button>
            ) : (
              <button
                onClick={pauseScheduler}
                id="dashboard-pause-btn"
                className="flex items-center gap-2 px-4 py-2 bg-[#222] hover:bg-[#333] border border-[#333] text-white text-xs font-semibold rounded-xl transition"
              >
                <Pause className="w-3.5 h-3.5" />
                Pause Scheduler
              </button>
            )}
          </div>
        )}
      </div>

      {/* Pinterest Account Link & Permissions Configuration Panel */}
      <div className="bg-[#0b0b0d] border border-neutral-800 rounded-2xl p-6 relative overflow-hidden text-left" id="pinterest-integration-block">
        <div className="absolute top-0 right-0 p-6 opacity-[0.02] pointer-events-none">
          <RefreshCw className="w-24 h-24 text-white animate-spin" style={{ animationDuration: '12s' }} />
        </div>
        
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center pb-4 mb-5 border-b border-[#222] gap-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#e60023]" />
              <span>Pinterest Extension & Permissions Hub</span>
            </h3>
            <p className="text-xs text-[#737373] mt-1">Connect your account and select specific OAuth API scopes and WebExtension permissions for automatic background publishing.</p>
          </div>
          
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${
              pinterestAccount.connected 
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400' 
                : 'bg-red-500/15 border-red-500/30 text-red-400'
            }`}>
              {pinterestAccount.connected ? '✓ Extension Connected' : '✗ Disconnected'}
            </span>
            {pinterestAccount.connected && (
              <span className="text-[10px] font-mono bg-[#161619] border border-neutral-800 px-2.5 py-1 rounded-full text-neutral-400">
                Scopes Active: {Object.values(scopes).filter(Boolean).length + Object.values(extPermissions).filter(Boolean).length}/10
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Status & Action trigger column */}
          <div className="lg:col-span-4 bg-[#111113] border border-[#222] p-5 rounded-xl flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-[#1c1c1f] border border-[#333] flex items-center justify-center overflow-hidden shrink-0">
                  {pinterestAccount.profileUrl ? (
                    <img src={pinterestAccount.profileUrl} alt="profile" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="text-base font-bold text-neutral-400">P</span>
                  )}
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Pinterest Business Profile</h4>
                  <p className="text-[10px] text-[#737373] mt-0.5">
                    {pinterestAccount.connected ? `@${pinterestAccount.username}` : 'No authorized account detected.'}
                  </p>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-[#1e1e21]">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-neutral-400">Extension Match Host</span>
                  <span className="font-mono text-[9px] text-[#888] bg-[#1c1c1f] px-1.5 py-0.5 rounded">*.pinterest.com</span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-neutral-400">Extension ID</span>
                  <span className="font-mono text-[9px] text-[#888]">df18390d-1c83-476f...</span>
                </div>
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-neutral-400">Injection Engine</span>
                  <span className={`font-semibold text-[10px] ${pinterestAccount.connected ? 'text-emerald-400' : 'text-neutral-500'}`}>
                    {pinterestAccount.connected ? 'Active & Ready ✓' : 'Standby'}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-2">
              {pinterestAccount.connected ? (
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => {
                      setAuthStep('initial');
                      setIsAuthModalOpen(true);
                    }}
                    type="button"
                    className="w-full py-2.5 bg-[#1a1a1c] hover:bg-[#252528] text-white text-xs font-bold rounded-lg border border-[#2d2d30] transition flex items-center justify-center gap-1.5"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Update Scope Settings</span>
                  </button>
                  <button
                    onClick={async () => {
                      setIsRevoking(true);
                      await new Promise(r => setTimeout(r, 600));
                      await setPinterestAccountData({ connected: false, username: null, profileUrl: null, boards: [] });
                      setIsRevoking(false);
                    }}
                    disabled={isRevoking}
                    type="button"
                    className="w-full py-2 bg-red-950/10 hover:bg-red-950/20 text-red-400 hover:text-red-300 text-[10px] font-bold rounded-lg border border-red-950/20 transition flex items-center justify-center gap-1.5"
                  >
                    Disconnect Profile
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => {
                    setAuthStep('initial');
                    setIsAuthModalOpen(true);
                  }}
                  type="button"
                  className="w-full py-3 bg-[#e60023] hover:bg-[#ad001a] text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 shadow-lg hover:shadow-[#e60023]/20"
                >
                  <ExternalLink className="w-4 h-4" />
                  <span>Connect Pinterest Account</span>
                </button>
              )}
            </div>
          </div>

          {/* Interactive Checkboxes Column */}
          <div className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Pinterest API Scopes */}
            <div className="p-4 bg-[#111113] border border-[#222] rounded-xl space-y-3">
              <h4 className="text-[10px] font-bold text-[#888] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-[#1e1e21]">
                <Key className="w-3.5 h-3.5 text-[#e60023]" />
                <span>Pinterest API Scopes (All Permissions)</span>
              </h4>
              <div className="space-y-2">
                {[
                  { key: 'boards:read', label: 'boards:read', desc: 'Read active board folders and configuration layouts' },
                  { key: 'boards:write', label: 'boards:write', desc: 'Generate and organize custom boards on your account' },
                  { key: 'pins:read', label: 'pins:read', desc: 'Read engagement metadata and scheduled logs' },
                  { key: 'pins:write', label: 'pins:write', desc: 'Directly publish and post high-fidelity pins' },
                  { key: 'user_accounts:read', label: 'user_accounts:read', desc: 'Access profile info, name and username settings' },
                ].map(item => (
                  <label key={item.key} className="flex items-start gap-3 p-1.5 hover:bg-[#1a1a1c] rounded-lg transition cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scopes[item.key as keyof typeof scopes]}
                      onChange={(e) => setScopes(prev => ({ ...prev, [item.key]: e.target.checked }))}
                      className="mt-0.5 rounded border-[#333] text-[#e60023] focus:ring-[#e60023] bg-[#121214] w-3.5 h-3.5"
                    />
                    <div>
                      <div className="text-[10.5px] font-mono font-bold text-white flex items-center gap-1.5">
                        {item.label}
                        {scopes[item.key as keyof typeof scopes] ? (
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 rounded font-sans font-bold">GRANTED</span>
                        ) : (
                          <span className="text-[8px] bg-neutral-800 text-[#737373] px-1 rounded font-sans font-bold">OMITTED</span>
                        )}
                      </div>
                      <p className="text-[9px] text-[#737373] mt-0.5 leading-normal">{item.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Chrome Extension capabilities */}
            <div className="p-4 bg-[#111113] border border-[#222] rounded-xl space-y-3">
              <h4 className="text-[10px] font-bold text-[#888] uppercase tracking-wider flex items-center gap-1.5 pb-2 border-b border-[#1e1e21]">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>WebExtension API Capabilities</span>
              </h4>
              <div className="space-y-2">
                {[
                  { key: 'storage', label: 'storage', desc: 'Persists active scheduling databases in local extension storage' },
                  { key: 'alarms', label: 'alarms', desc: 'Sparks background listeners at exact randomized timers' },
                  { key: 'activeTab', label: 'activeTab', desc: 'Injects DOM manipulation codes inside active Pinterest windows' },
                  { key: 'scripting', label: 'scripting', desc: 'Automates keystrokes and button clicks safely' },
                  { key: 'notifications', label: 'notifications', desc: 'Fires desktop operating system popups on pin publication' },
                ].map(item => (
                  <label key={item.key} className="flex items-start gap-3 p-1.5 hover:bg-[#1a1a1c] rounded-lg transition cursor-pointer">
                    <input
                      type="checkbox"
                      checked={extPermissions[item.key as keyof typeof extPermissions]}
                      onChange={(e) => setExtPermissions(prev => ({ ...prev, [item.key]: e.target.checked }))}
                      className="mt-0.5 rounded border-[#333] text-emerald-500 focus:ring-emerald-500 bg-[#121214] w-3.5 h-3.5"
                    />
                    <div>
                      <div className="text-[10.5px] font-mono font-bold text-white flex items-center gap-1.5">
                        {item.label}
                        {extPermissions[item.key as keyof typeof extPermissions] ? (
                          <span className="text-[8px] bg-emerald-500/10 text-emerald-400 px-1 rounded font-sans font-bold">AUTHORIZED</span>
                        ) : (
                          <span className="text-[8px] bg-neutral-800 text-[#737373] px-1 rounded font-sans font-bold">DISABLED</span>
                        )}
                      </div>
                      <p className="text-[9px] text-[#737373] mt-0.5 leading-normal">{item.desc}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Grid of KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Total Images */}
        <div className="bg-[#0f0f11] border border-[#1f1f21] rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-[#888] uppercase tracking-wider">Total Images</span>
            <div className="p-2 rounded-lg bg-[#222]/50 text-white"><Image className="w-4 h-4" /></div>
          </div>
          <div className="text-3xl font-bold text-white font-mono">{totalImagesCount}</div>
          <p className="text-[10px] text-[#737373] mt-2">Wired in local IndexedDB</p>
        </div>

        {/* Queued */}
        <div className="bg-[#0f0f11] border border-[#1f1f21] rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-[#888] uppercase tracking-wider">Queued Posts</span>
            <div className="p-2 rounded-lg bg-[#e60023]/10 text-[#e60023]"><Clock className="w-4 h-4" /></div>
          </div>
          <div className="text-3xl font-bold text-white font-mono">{queuedCount}</div>
          <p className="text-[10px] text-[#737373] mt-2">{uploadingCount} actively uploading</p>
        </div>

        {/* Uploaded Today */}
        <div className="bg-[#0f0f11] border border-[#1f1f21] rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-[#888] uppercase tracking-wider">Posted Today</span>
            <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400"><CheckCircle2 className="w-4 h-4" /></div>
          </div>
          <div className="text-3xl font-bold text-white font-mono">{postedToday}</div>
          <p className="text-[10px] text-[#737373] mt-2">{totalCompleted} total successes</p>
        </div>

        {/* Failed */}
        <div className="bg-[#0f0f11] border border-[#1f1f21] rounded-2xl p-5 relative overflow-hidden group">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-[#888] uppercase tracking-wider">Failed Runs</span>
            <div className="p-2 rounded-lg bg-red-500/10 text-red-400"><XCircle className="w-4 h-4" /></div>
          </div>
          <div className="text-3xl font-bold text-[#f87171] font-mono">{totalFailed}</div>
          <p className="text-[10px] text-[#737373] mt-2">Logged in history console</p>
        </div>

        {/* Success Rate */}
        <div className="bg-[#0f0f11] border border-[#1f1f21] rounded-2xl p-5 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs font-semibold text-[#888] uppercase tracking-wider">Success Rate</span>
            <div className="p-2 rounded-lg bg-[#222]/50 text-[#ff4d6d]"><TrendingUp className="w-4 h-4" /></div>
          </div>
          <div className="text-3xl font-bold text-white font-mono">{successRate}%</div>
          <p className="text-[10px] text-[#737373] mt-2">Average posting yield</p>
        </div>
      </div>

      {/* Main Layout: Left Countdown & Progress, Right Random Schedule Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Countdown Clock & Progress Ring */}
        <div className="lg:col-span-1 space-y-6">
          
          {/* Next Upload Countdown Card */}
          <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-5 pointer-events-none">
              <Clock className="w-24 h-24 text-white" />
            </div>

            <span className="text-xs font-bold text-[#888] tracking-widest uppercase mb-2">Next Scheduled Upload</span>
            <div className="text-4xl font-extrabold font-mono text-white tracking-widest mb-3 bg-[#16161a] border border-[#2c2c35] px-6 py-4 rounded-2xl w-full">
              {countdownStr}
            </div>

            {nextPinTitle ? (
              <div className="w-full">
                <p className="text-[11px] text-[#737373] uppercase tracking-wider font-semibold">Scheduled Title</p>
                <p className="text-xs text-white truncate max-w-xs font-medium mt-0.5">"{nextPinTitle}"</p>
              </div>
            ) : (
              <p className="text-xs text-[#737373]">
                {!schedulerState.isActive 
                  ? 'Scheduler is inactive. Go to Queue to activate!' 
                  : schedulerState.isPaused 
                    ? 'Engine is paused. Resume to run countdown.' 
                    : 'No pending scheduled uploads left.'}
              </p>
            )}
          </div>

          {/* Progress Ring Card */}
          <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6 flex items-center justify-between">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white">Queue Completion</h3>
              <p className="text-xs text-[#737373]">Total schedule progress</p>
              <div className="pt-2">
                <span className="text-2xl font-mono font-bold text-white">{completedSlots}</span>
                <span className="text-xs text-[#737373]"> / {totalSlots} pins</span>
              </div>
            </div>

            {/* Circular Progress SVG */}
            <div className="relative flex items-center justify-center">
              <svg height={radius * 2} width={radius * 2}>
                <circle
                  stroke="#1c1c1f"
                  fill="transparent"
                  strokeWidth={stroke}
                  r={normalizedRadius}
                  cx={radius}
                  cy={radius}
                />
                <circle
                  stroke="#e60023"
                  fill="transparent"
                  strokeWidth={stroke}
                  strokeDasharray={circumference + ' ' + circumference}
                  style={{ strokeDashoffset }}
                  strokeLinecap="round"
                  r={normalizedRadius}
                  cx={radius}
                  cy={radius}
                  className="transition-all duration-500 -rotate-90 origin-center"
                />
              </svg>
              <div className="absolute font-mono text-xs font-bold text-white">
                {percentageCompleted}%
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Timeline & Random Schedule Distribution */}
        <div className="lg:col-span-2 space-y-6">
          <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-sm font-bold text-white">Upcoming Timeline</h3>
                <p className="text-xs text-[#737373]">Random spacing & natural publication timeslots</p>
              </div>
              <Calendar className="w-4 h-4 text-[#737373]" />
            </div>

            {upcomingQueue.length > 0 ? (
              <div className="relative border-l border-[#222] ml-4 pl-6 space-y-6">
                {upcomingQueue.map((item, idx) => {
                  const scheduledDate = new Date(item.scheduledTime);
                  const formattedTime = scheduledDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  const formattedDate = scheduledDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
                  
                  return (
                    <div key={item.id} className="relative group">
                      {/* Timeline Dot */}
                      <span className="absolute -left-[31px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#e60023] ring-4 ring-[#0c0c0e] group-hover:scale-125 transition-transform" />
                      
                      {/* Card Content */}
                      <div className="p-4 bg-[#141416] border border-[#222] rounded-xl hover:border-[#333] transition-all flex items-start gap-4">
                        {/* Thumbnail Placeholder / Preview if we have cache */}
                        <div className="w-11 h-11 bg-[#222] rounded-lg overflow-hidden shrink-0 border border-[#333] flex items-center justify-center">
                          <DbImagePreview id={item.imageId} className="w-full h-full object-cover" />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span className="text-[10px] font-mono font-bold text-red-400 bg-red-400/10 px-1.5 py-0.5 rounded">
                              {formattedTime}
                            </span>
                            <span className="text-[10px] text-[#737373]">{formattedDate}</span>
                          </div>
                          <h4 className="text-xs font-bold text-white truncate">{item.title || 'Untitled Pin'}</h4>
                          <p className="text-[10px] text-[#737373] truncate">Board: <span className="text-[#a3a3a3] font-medium">{item.board}</span></p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <Calendar className="w-8 h-8 text-[#262626] mb-3" />
                <p className="text-xs font-semibold text-[#888]">No Scheduled Posts Found</p>
                <p className="text-[11px] text-[#737373] max-w-xs mt-1">
                  Upload images, then define a posting window to populate your random schedule timeline.
                </p>
              </div>
            )}
          </div>
        </div>

      </div>

      {/* Bottom Area: Recent Activity Log */}
      <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6">
        <h3 className="text-sm font-bold text-white mb-4">Recent Scheduler Actions</h3>
        
        {recentHistory.length > 0 ? (
          <div className="space-y-3">
            {recentHistory.map((item) => (
              <div key={item.id} className="flex items-center justify-between p-3.5 bg-[#121214] border border-[#222] rounded-xl text-xs">
                <div className="flex items-center gap-3">
                  {item.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                  )}
                  <div>
                    <p className="font-bold text-white">
                      {item.status === 'completed' ? 'Successfully Posted Pin' : 'Posting Failed'}
                    </p>
                    <p className="text-[10px] text-[#737373] mt-0.5">
                      "{item.title}" &rarr; <span className="text-[#a3a3a3]">{item.board}</span>
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <p className="font-mono text-[10px] text-white">
                    {new Date(item.uploadedTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  <p className="text-[9px] text-[#737373] mt-0.5">
                    {item.errorMessage ? `${item.errorMessage.substring(0, 30)}...` : `Duration: ${(item.durationMs || 0) / 1000}s`}
                  </p>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center py-6 text-center text-[#737373]">
            <AlertCircle className="w-6 h-6 text-[#222] mb-2" />
            <span className="text-[11px]">No recent uploads recorded yet. Actions will populate once the active scheduler triggers posts.</span>
          </div>
        )}
      </div>

      {/* Interactive Pinterest OAuth Permission Request Dialog */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#111114] border border-[#2c2c30] rounded-2xl max-w-md w-full overflow-hidden shadow-2xl text-left">
            {/* Header with Pinterest brand */}
            <div className="p-5 bg-gradient-to-b from-[#e60023]/10 to-transparent border-b border-[#222] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-[#e60023] flex items-center justify-center text-white text-lg font-bold font-sans">
                  P
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Pinterest Developer Center</h4>
                  <p className="text-[10px] text-[#737373] mt-0.5">Authorization & WebExtension Sync</p>
                </div>
              </div>
              <button 
                onClick={() => setIsAuthModalOpen(false)}
                className="p-1 rounded-lg hover:bg-neutral-800 text-neutral-400 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {authStep === 'initial' && (
              <div className="p-6 space-y-4">
                <div className="space-y-1.5">
                  <h5 className="text-xs font-bold text-white">Review Requesting Permissions</h5>
                  <p className="text-[11px] text-[#888] leading-relaxed">
                    The local Pinterest Scheduler Chrome Extension is requesting connection to your account profile to automate pins scheduling and publications based on your selected configurations:
                  </p>
                </div>

                <div className="bg-[#0b0b0d] border border-[#1e1e21] rounded-xl p-4 space-y-3 max-h-48 overflow-y-auto">
                  <p className="text-[9.5px] font-bold uppercase tracking-wider text-[#e60023]">API Scopes Requested:</p>
                  <ul className="space-y-1.5">
                    {Object.entries(scopes).filter(([_, val]) => val).map(([key]) => (
                      <li key={key} className="text-[10px] text-neutral-300 flex items-center gap-1.5 font-mono">
                        <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                        <span>{key}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="pt-2 border-t border-[#1e1e21] mt-2">
                    <p className="text-[9.5px] font-bold uppercase tracking-wider text-emerald-400">Extension Host Privileges:</p>
                    <ul className="space-y-1.5 mt-1.5 font-mono">
                      {Object.entries(extPermissions).filter(([_, val]) => val).map(([key]) => (
                        <li key={key} className="text-[10px] text-neutral-300 flex items-center gap-1.5">
                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                          <span>{key}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="text-[9.5px] text-[#737373] leading-normal flex items-start gap-1.5 bg-[#18181b] p-3 rounded-lg border border-neutral-800/40">
                  <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>
                    No passwords or personal credentials are sent or stored in external servers. Data remains completely encrypted inside Chrome's secure storage runtime container.
                  </span>
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => setIsAuthModalOpen(false)}
                    className="flex-1 py-2 bg-[#18181b] hover:bg-neutral-800 text-[#a3a3a3] hover:text-white border border-[#2c2c2f] rounded-xl text-xs font-bold transition"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={async () => {
                      setAuthStep('requesting');
                      // Simulate a professional secure linkage progress
                      await new Promise(r => setTimeout(r, 1200));
                      // Update account data to linked
                      await setPinterestAccountData({
                        connected: true,
                        username: "sidsondesign",
                        profileUrl: "https://i.pravatar.cc/100?img=47",
                        boards: ["Inspiration", "Web Design", "Cozy Aesthetic", "Room Layouts", "Daily Outfits", "Travel Goals"]
                      });
                      setAuthStep('granted');
                    }}
                    className="flex-1 py-2 bg-[#e60023] hover:bg-[#ad001a] text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-md shadow-[#e60023]/10"
                  >
                    <Shield className="w-4 h-4" />
                    <span>Agree & Authorize</span>
                  </button>
                </div>
              </div>
            )}

            {authStep === 'requesting' && (
              <div className="p-8 flex flex-col items-center justify-center text-center space-y-4">
                <RefreshCw className="w-8 h-8 text-[#e60023] animate-spin" />
                <div>
                  <h5 className="text-xs font-bold text-white">Establishing Secure Sandbox Handshake...</h5>
                  <p className="text-[10px] text-[#737373] mt-1">Connecting to Pinterest API endpoint & validating extension manifest permissions...</p>
                </div>
                <div className="w-full bg-[#1c1c1f] rounded-full h-1.5 overflow-hidden">
                  <div className="bg-[#e60023] h-1.5 rounded-full animate-pulse" style={{ width: '70%' }}></div>
                </div>
              </div>
            )}

            {authStep === 'granted' && (
              <div className="p-6 text-center space-y-4">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
                  <Check className="w-6 h-6" />
                </div>
                <div>
                  <h5 className="text-xs font-bold text-white">Pinterest Extension Connected Successfully!</h5>
                  <p className="text-[10px] text-[#737373] mt-1">
                    Your authorization token is saved. 6 default Pinterest boards imported successfully.
                  </p>
                </div>

                <div className="p-3.5 bg-[#0b0b0d] border border-[#1e1e21] rounded-xl text-left space-y-1">
                  <div className="text-[10px] text-neutral-400 flex justify-between">
                    <span>Authorized Account:</span>
                    <span className="font-bold text-white">@sidsondesign</span>
                  </div>
                  <div className="text-[10px] text-neutral-400 flex justify-between">
                    <span>Active Pinterest Boards:</span>
                    <span className="font-bold text-white">6 Boards Active</span>
                  </div>
                  <div className="text-[10px] text-neutral-400 flex justify-between">
                    <span>Permissions Profile:</span>
                    <span className="text-emerald-400 font-semibold">Protected & Active ✓</span>
                  </div>
                </div>

                <button
                  onClick={() => setIsAuthModalOpen(false)}
                  className="w-full py-2 bg-[#e60023] hover:bg-[#ad001a] text-white rounded-xl text-xs font-bold transition shadow-lg"
                >
                  Return to Dashboard
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
