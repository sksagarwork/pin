import React, { useState } from 'react';
import { useScheduler } from '../context/SchedulerContext';
import { schedulerEngine } from '../services/scheduler';
import { 
  Calendar, Clock, Settings2, Sparkles, AlertCircle, Play, Pause, Square, Trash2, 
  HelpCircle, ChevronRight, CheckCircle2, XCircle, ArrowRight, CornerDownRight, 
  RefreshCw, SkipForward, Ban 
} from 'lucide-react';
import { QueueItemStatus } from '../types';
import { DbImagePreview } from '../components/DbImagePreview';

export function QueuePage() {
  const { 
    images, queue, setQueueList, schedulerState, scheduleConfig,
    startScheduler, stopScheduler, pauseScheduler, resumeScheduler, 
    cancelQueueItem, retryQueueItem, skipQueueItem,
    runAutoPilotWorkflow, isAutoPilotActive
  } = useScheduler();

  // Schedule Parameters Form State
  const todayStr = new Date().toISOString().split('T')[0];
  const nextWeekStr = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  
  const [startDate, setStartDate] = useState(scheduleConfig?.startDate || todayStr);
  const [endDate, setEndDate] = useState(scheduleConfig?.endDate || nextWeekStr);
  const [startTime, setStartTime] = useState(scheduleConfig?.startTime || '09:00');
  const [endTime, setEndTime] = useState(scheduleConfig?.endTime || '18:00');
  const [uploadsCount, setUploadsCount] = useState<number>(scheduleConfig?.uploadsCount || 10);
  const [timezone, setTimezone] = useState(scheduleConfig?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');

  // Filter queue state
  const [activeFilter, setActiveFilter] = useState<'all' | QueueItemStatus>('all');

  const [formError, setFormError] = useState<string | null>(null);

  // Trigger Schedule Generation
  const handleGenerateSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (images.length === 0) {
      setFormError('You must upload at least one image in the "Upload Images" page before scheduling.');
      return;
    }

    // Check for non-AI optimized images
    const nonAiImages = images.filter(img => !img.metadata.isAiGenerated);
    if (nonAiImages.length > 0) {
      setFormError(`AI Metadata Required: There are ${nonAiImages.length} images that have not been optimized by Gemini AI. Pinterest requires professional titles, rich SEO descriptions, and alt tags. Please return to the "Upload Images" tab and click "AI Generate" for each image before compilation.`);
      return;
    }

    const start = new Date(`${startDate}T${startTime}`);
    const end = new Date(`${endDate}T${endTime}`);

    if (end.getTime() <= start.getTime()) {
      setFormError('The end date/time must be strictly after the start date/time.');
      return;
    }

    if (uploadsCount <= 0) {
      setFormError('You must request at least 1 upload slot.');
      return;
    }

    // Generate random schedule items using our pure algorithm
    const config = { startDate, endDate, startTime, endTime, timezone, uploadsCount };
    const randomizedQueue = schedulerEngine.generateRandomSchedule(config, images);

    await setQueueList(randomizedQueue);
    await startScheduler(config);
  };

  // Filter Queue Items
  const filteredQueue = queue.filter(item => {
    if (activeFilter === 'all') return true;
    return item.status === activeFilter;
  });

  const getStatusColor = (status: QueueItemStatus) => {
    switch (status) {
      case 'queued': return 'bg-[#1c1c1f] text-neutral-400 border-[#2a2a2c]';
      case 'uploading': return 'bg-[#e60023]/10 text-[#e60023] border-[#e60023]/20';
      case 'completed': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'failed': return 'bg-red-500/10 text-red-400 border-red-500/20';
      case 'skipped': return 'bg-[#222] text-[#737373] border-[#333]';
      default: return 'bg-neutral-800 text-neutral-400';
    }
  };

  return (
    <div className="space-y-8 animate-fade-in" id="queue-page">
      
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-white">Upload Queue & Auto Scheduler</h2>
        <p className="text-xs text-[#888]">Configure your daily active timeline. Our system distributes posts within human boundaries.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Form Configuration */}
        <form onSubmit={handleGenerateSchedule} className="lg:col-span-4 bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 pb-3 border-b border-[#222]">
            <Settings2 className="w-4 h-4 text-[#e60023]" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">Scheduler Rules</h3>
          </div>

          {formError && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-[11px] leading-relaxed flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {images.length > 0 && images.some(img => !img.metadata.isAiGenerated) && (
            <div className="p-4 bg-[#e60023]/5 border border-[#e60023]/20 text-neutral-200 rounded-xl text-[11px] leading-relaxed space-y-2.5 text-left">
              <div className="flex gap-2 items-center text-white font-bold text-xs uppercase tracking-wider">
                <Sparkles className="w-4 h-4 text-[#e60023] shrink-0" />
                <span>Auto-Pilot Campaign Recommendation</span>
              </div>
              <p className="text-[10px] text-neutral-400 leading-normal">
                You have assets that haven't been optimized by Gemini. Pinterest requires search-optimized metadata for visibility. Let Gemini write captions and schedule everything in one click!
              </p>
              <button
                type="button"
                onClick={() => runAutoPilotWorkflow({ startDate, endDate, startTime, endTime, timezone, uploadsCount })}
                disabled={isAutoPilotActive}
                className="w-full flex items-center justify-center gap-1.5 px-3.5 py-2.5 bg-[#e60023] hover:bg-[#ad001a] text-white text-[10.5px] font-bold rounded-lg transition shadow-md active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Run One-Click Auto-Pilot Campaign</span>
              </button>
            </div>
          )}

          {/* Start and End Date */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Active Period Dates</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={startDate}
                onChange={e => setStartDate(e.target.value)}
                className="bg-[#121214] border border-[#222] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
              />
              <input
                type="date"
                value={endDate}
                onChange={e => setEndDate(e.target.value)}
                className="bg-[#121214] border border-[#222] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
              />
            </div>
          </div>

          {/* Start and End Hours */}
          <div className="space-y-1">
            <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Permitted Posting Window</label>
            <div className="grid grid-cols-2 gap-2">
              <div className="relative">
                <input
                  type="time"
                  value={startTime}
                  onChange={e => setStartTime(e.target.value)}
                  className="w-full bg-[#121214] border border-[#222] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                />
              </div>
              <div className="relative">
                <input
                  type="time"
                  value={endTime}
                  onChange={e => setEndTime(e.target.value)}
                  className="w-full bg-[#121214] border border-[#222] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                />
              </div>
            </div>
            <p className="text-[9.5px] text-[#737373]">Times outside this range are avoided to simulate standard waking slots.</p>
          </div>

          {/* Timezone and Upload Slots Count */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Total Uploads</label>
              <input
                type="number"
                min={1}
                max={500}
                value={uploadsCount}
                onChange={e => setUploadsCount(Math.max(1, parseInt(e.target.value) || 0))}
                className="w-full bg-[#121214] border border-[#222] rounded-lg px-2.5 py-1.5 text-xs text-white font-mono focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Timezone</label>
              <select
                value={timezone}
                onChange={e => setTimezone(e.target.value)}
                className="w-full bg-[#121214] border border-[#222] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
              >
                <option value="UTC">UTC (GMT+0)</option>
                <option value="America/New_York">EST (New York)</option>
                <option value="America/Los_Angeles">PST (Los Angeles)</option>
                <option value="Europe/London">GMT (London)</option>
                <option value="Europe/Paris">CET (Paris)</option>
                <option value="Asia/Tokyo">JST (Tokyo)</option>
                <option value="Asia/Kolkata">IST (India)</option>
              </select>
            </div>
          </div>

          {/* Action Trigger */}
          <div className="pt-4 border-t border-[#1f1f21] space-y-2">
            <button
              type="submit"
              id="btn-generate-schedule"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#e60023] hover:bg-[#ad001a] text-white text-xs font-bold rounded-xl transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Compile Random Schedule
            </button>
            
            {schedulerState.isActive && (
              <button
                type="button"
                onClick={stopScheduler}
                id="btn-stop-scheduler"
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#1a1a1c] hover:bg-[#2c2c2f] text-[#f87171] border border-red-900/20 text-xs font-semibold rounded-xl transition"
              >
                <Square className="w-3 h-3" />
                Stop & Wipe Active Alarms
              </button>
            )}
          </div>
        </form>

        {/* Right Column: Queue Queue Visualizer */}
        <div className="lg:col-span-8 space-y-4">
          
          {/* Header Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 bg-[#0a0a0c] border border-[#1f1f21] rounded-2xl">
            {/* Filter Tabs */}
            <div className="flex flex-wrap gap-1">
              {(['all', 'queued', 'uploading', 'completed', 'failed', 'skipped'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setActiveFilter(f)}
                  id={`queue-filter-${f}`}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                    activeFilter === f
                      ? 'bg-white text-black'
                      : 'text-[#888] hover:bg-[#121214] hover:text-white'
                  }`}
                >
                  {f} ({
                    f === 'all' 
                      ? queue.length 
                      : queue.filter(q => q.status === f).length
                  })
                </button>
              ))}
            </div>
          </div>

          {/* Queue Cards list */}
          <div className="space-y-3 max-h-[600px] overflow-y-auto pr-1">
            {filteredQueue.length > 0 ? (
              filteredQueue.map((item, index) => {
                const isSelected = item.status === 'uploading';
                const dateObj = new Date(item.scheduledTime);
                const formatTime = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const formatDate = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
                
                return (
                  <div
                    key={item.id}
                    className={`p-4 bg-[#0c0c0e] border rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                      isSelected 
                        ? 'border-[#e60023] ring-1 ring-[#e60023]/20 shadow-lg shadow-[#e60023]/5' 
                        : 'border-[#222] hover:border-[#333]'
                    }`}
                  >
                    <div className="flex items-start gap-4 min-w-0">
                      {/* Thumbnail cache visualizer */}
                      <div className="w-12 h-12 bg-[#1a1a1c] border border-[#2c2c2e] rounded-lg overflow-hidden shrink-0 flex items-center justify-center">
                        <DbImagePreview id={item.imageId} className="w-full h-full object-cover" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-mono text-[10px] font-bold text-red-400 bg-red-400/5 border border-red-400/10 px-2 py-0.5 rounded">
                            {formatDate} @ {formatTime}
                          </span>
                          <span className={`text-[9px] px-2 py-0.5 font-bold uppercase tracking-widest rounded border ${getStatusColor(item.status)}`}>
                            {item.status}
                          </span>
                        </div>
                        <h4 className="text-xs font-bold text-white truncate max-w-xs md:max-w-md">{item.title || 'Untitled Pin'}</h4>
                        <p className="text-[10px] text-[#737373] truncate mt-0.5">
                          Board: <span className="text-[#a3a3a3] font-semibold">{item.board}</span> &bull; Link: <span className="text-[#a3a3a3] truncate">{item.destinationUrl}</span>
                        </p>
                        {item.errorMessage && (
                          <p className="text-[9.5px] text-red-400 font-mono mt-1 flex items-start gap-1 leading-normal max-w-md">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span>Error: {item.errorMessage}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Action Controls per Row */}
                    <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                      {item.status === 'queued' && (
                        <>
                          <button
                            onClick={() => skipQueueItem(item.id)}
                            id={`queue-skip-${item.id}`}
                            className="p-1.5 bg-[#1c1c1f] hover:bg-[#2c2c2f] text-[#888] hover:text-white rounded-lg border border-[#2a2a2c] transition-colors"
                            title="Skip / Hold Post"
                          >
                            <SkipForward className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => cancelQueueItem(item.id)}
                            id={`queue-cancel-${item.id}`}
                            className="p-1.5 bg-[#1c1c1f] hover:bg-red-500/10 text-[#737373] hover:text-red-400 rounded-lg border border-[#2a2a2c] transition-colors"
                            title="Cancel Post"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {(item.status === 'failed' || item.status === 'skipped' || item.status === 'completed') && (
                        <button
                          onClick={() => retryQueueItem(item.id)}
                          id={`queue-retry-${item.id}`}
                          className="flex items-center gap-1 px-3 py-1.5 bg-[#1c1c1f] hover:bg-[#2a2a2d] text-white rounded-lg text-[10px] font-semibold border border-[#2c2c2f] transition"
                        >
                          <RefreshCw className="w-3 h-3" />
                          <span>Queue Retry</span>
                        </button>
                      )}

                      {item.status === 'uploading' && (
                        <span className="flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono text-amber-400 font-bold bg-amber-400/5 rounded-lg border border-amber-400/20">
                          <RefreshCw className="w-3 h-3 animate-spin" />
                          <span>Uploading...</span>
                        </span>
                      )}
                    </div>

                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center py-20 bg-[#0c0c0e] border border-[#222] rounded-2xl text-center">
                <Calendar className="w-10 h-10 text-[#262626] mb-3" />
                <p className="text-xs font-bold text-[#888]">Queue is Empty</p>
                <p className="text-[10px] text-[#737373] max-w-xs mt-1">
                  Define your schedule parameters in the left panel to populate the active queue.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
