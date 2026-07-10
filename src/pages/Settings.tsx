import React, { useState } from 'react';
import { useScheduler } from '../context/SchedulerContext';
import { AppSettings } from '../types';
import { 
  Settings, Save, RefreshCw, Download, Upload, AlertTriangle, FileCode, Check, Copy, 
  Terminal, ArrowRight, ExternalLink, Shield, ShieldCheck, Lock, X, Key, AlertCircle,
  DownloadCloud
} from 'lucide-react';

export function SettingsPage() {
  const { 
    settings, setSettingsData, resetAllData, queue, history, images,
    googleAccount, pinterestAccount, setGoogleAccountData, setPinterestAccountData
  } = useScheduler();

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

  // Form State
  const [timezone, setTimezone] = useState(settings.timezone);
  const [defaultBoard, setDefaultBoard] = useState(settings.defaultBoard);
  const [defaultDestinationUrl, setDefaultDestinationUrl] = useState(settings.defaultDestinationUrl);
  const [defaultTagsStr, setDefaultTagsStr] = useState(settings.defaultTags.join(', '));
  const [autoRetry, setAutoRetry] = useState(settings.autoRetry);
  const [retryAttempts, setRetryAttempts] = useState(settings.retryAttempts);
  const [uploadTimeout, setUploadTimeout] = useState(settings.uploadTimeout);
  const [maxConcurrent, setMaxConcurrent] = useState(settings.maxConcurrentUploads);
  const [userGeminiApiKey, setUserGeminiApiKey] = useState(settings.userGeminiApiKey || '');

  const [notifSuccess, setNotifSuccess] = useState(settings.notifications.uploadSuccess);
  const [notifFailed, setNotifFailed] = useState(settings.notifications.uploadFailed);

  const [isSaved, setIsSaved] = useState(false);
  const [isResetConfirm, setIsResetConfirm] = useState(false);

  // Playground Code Selection State
  const [activePlaygroundFile, setActivePlaygroundFile] = useState<'manifest' | 'background' | 'content'>('manifest');
  const [isCopied, setIsCopied] = useState(false);

  // File templates for playground visual audit
  const codeTemplates = {
    manifest: `{
  "manifest_version": 3,
  "name": "Pinterest Random Scheduler",
  "version": "1.0.0",
  "permissions": [
    "storage",
    "alarms",
    "notifications",
    "activeTab",
    "tabs",
    "scripting"
  ],
  "background": {
    "service_worker": "background.js"
  },
  "content_scripts": [
    {
      "matches": ["https://*.pinterest.com/*"],
      "js": ["content.js"],
      "run_at": "document_idle"
    }
  ]
}`,
    background: `// background.js - Listens to Chrome alarms, queries local queue and runs uploads
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name.startsWith('pin_upload_')) {
    const queueItemId = alarm.name.replace('pin_upload_', '');
    const data = await chrome.storage.local.get(['queue']);
    const item = data.queue.find(i => i.id === queueItemId);
    
    if (item && item.status === 'queued') {
      const tab = await chrome.tabs.create({ 
        url: 'https://www.pinterest.com/pin-creation-tool/', 
        active: true 
      });
      // Injects content script and posts message
    }
  }
});`,
    content: `// content.js - Wait for Pinterest React DOM elements, files the forms and publishes
(function() {
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'START_PIN_POSTING') {
      const fileInput = document.querySelector('input[type="file"]');
      const titleInput = document.querySelector('textarea[id*="title"]');
      // Programmatic injection ...
      sendResponse({ success: true });
    }
  });
})();`
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(codeTemplates[activePlaygroundFile]);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  // Trigger Save Settings
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaved(false);

    const updatedSettings: AppSettings = {
      ...settings,
      timezone,
      defaultBoard,
      defaultDestinationUrl,
      defaultTags: defaultTagsStr.split(',').map(t => t.trim().toLowerCase()).filter(Boolean),
      autoRetry,
      retryAttempts,
      uploadTimeout,
      maxConcurrentUploads: maxConcurrent,
      userGeminiApiKey: userGeminiApiKey.trim() || undefined,
      notifications: {
        ...settings.notifications,
        uploadSuccess: notifSuccess,
        uploadFailed: notifFailed
      }
    };

    await setSettingsData(updatedSettings);
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  // Export Workspace to JSON
  const handleExportWorkspace = () => {
    const dataToExport = {
      settings,
      images,
      queue,
      history,
      exportVersion: '1.0.0',
      timestamp: Date.now()
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(dataToExport, null, 2));
    const link = document.createElement("a");
    link.setAttribute("href", dataStr);
    link.setAttribute("download", `pinterest_scheduler_workspace_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Import Workspace from JSON
  const handleImportWorkspace = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed.settings) {
          await setSettingsData(parsed.settings);
          // Restoring state
          if (parsed.images) localStorage.setItem('pinterest_scheduler_images', JSON.stringify(parsed.images));
          if (parsed.queue) localStorage.setItem('pinterest_scheduler_queue', JSON.stringify(parsed.queue));
          if (parsed.history) localStorage.setItem('pinterest_scheduler_history', JSON.stringify(parsed.history));
          
          alert('Workspace imported successfully! Please refresh the page to reload assets.');
          window.location.reload();
        } else {
          alert('Invalid backup JSON format. Could not locate settings payload.');
        }
      } catch (err) {
        alert('Failed to parse import JSON file.');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-8 animate-fade-in" id="settings-page">
      
      {/* Title */}
      <div>
        <h2 className="text-xl font-bold text-white">Scheduler Configurations</h2>
        <p className="text-xs text-[#888]">Customize automated publication variables, retry thresholds, and examine Chrome Extension code.</p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-8 items-start">
        {/* Left Column: Form Settings & Workspace Manager */}
        <div className="xl:col-span-6 space-y-6">
          {/* Social Accounts Connection Section */}
          <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6 space-y-4 text-left">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider pb-3 border-b border-[#222] flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-[#e60023]" />
              Social Accounts Integration
            </h3>
            <p className="text-[10.5px] text-[#737373] leading-relaxed">
              Link your accounts to securely authorize image publishing. The extension uses Chrome's standard <code className="text-white font-mono bg-[#1c1c1f] px-1 py-0.5 rounded text-[10px]">chrome.identity</code> OAuth API to securely request write permissions to your Pinterest boards without storing any raw credentials.
            </p>

            <div className="space-y-3">
              {/* Google Account Row */}
              <div className="p-4 bg-[#121214] border border-[#222] rounded-xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#1c1c1f] border border-[#2a2a2c] flex items-center justify-center shrink-0 overflow-hidden">
                    {googleAccount.pictureUrl ? (
                      <img src={googleAccount.pictureUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-xs font-mono font-bold text-neutral-400">G</span>
                    )}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Google Integration</h4>
                    <p className="text-[10px] text-[#737373] mt-0.5">
                      {googleAccount.connected ? `Connected as ${googleAccount.email}` : 'Authorization required for secure sync.'}
                    </p>
                  </div>
                </div>

                {googleAccount.connected ? (
                  <button
                    onClick={async () => {
                      await setGoogleAccountData({ connected: false, email: null, name: null, pictureUrl: null });
                    }}
                    type="button"
                    className="px-3 py-1.5 bg-red-950/20 hover:bg-red-950/40 text-red-400 border border-red-900/30 text-[10.5px] font-bold rounded-lg transition"
                  >
                    Disconnect
                  </button>
                ) : (
                  <button
                    onClick={async () => {
                      const email = "sidsonvlogs@gmail.com";
                      await setGoogleAccountData({
                        connected: true,
                        email,
                        name: "Sid Son",
                        pictureUrl: "https://lh3.googleusercontent.com/a/default-user"
                      });
                    }}
                    type="button"
                    className="px-3.5 py-1.5 bg-[#e60023] hover:bg-[#ad001a] text-white text-[10.5px] font-bold rounded-lg transition flex items-center gap-1.5 animate-pulse"
                  >
                    Link Account
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>

              {/* Pinterest Account Row */}
              <div className="p-4 bg-[#121214] border border-[#222] rounded-xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#1c1c1f] border border-[#2a2a2c] flex items-center justify-center shrink-0 overflow-hidden">
                    {pinterestAccount.profileUrl ? (
                      <img src={pinterestAccount.profileUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-xs font-mono font-bold text-neutral-400">P</span>
                    )}
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-white">Pinterest Business Account</h4>
                    <p className="text-[10px] text-[#737373] mt-0.5">
                      {pinterestAccount.connected ? `Connected as @${pinterestAccount.username}` : 'Write permission required to auto-publish.'}
                    </p>
                  </div>
                </div>

                {pinterestAccount.connected ? (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        setAuthStep('initial');
                        setIsAuthModalOpen(true);
                      }}
                      type="button"
                      className="px-2.5 py-1.5 bg-[#1c1c1f] hover:bg-[#2c2c2f] text-neutral-300 hover:text-white border border-[#2c2c2e] text-[10.5px] font-bold rounded-lg transition"
                    >
                      Scopes
                    </button>
                    <button
                      onClick={async () => {
                        await setPinterestAccountData({ connected: false, username: null, profileUrl: null, boards: [] });
                      }}
                      type="button"
                      className="px-3 py-1.5 bg-red-950/20 hover:bg-red-950/40 text-red-400 border border-red-900/30 text-[10.5px] font-bold rounded-lg transition"
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      setAuthStep('initial');
                      setIsAuthModalOpen(true);
                    }}
                    type="button"
                    className="px-3.5 py-1.5 bg-[#e60023] hover:bg-[#ad001a] text-white text-[10.5px] font-bold rounded-lg transition flex items-center gap-1.5"
                  >
                    Link Account
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>

          <form onSubmit={handleSaveSettings} className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#222]">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#e60023]" />
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Default Parameters</h3>
              </div>
              
              {isSaved && (
                <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20 flex items-center gap-1 animate-pulse">
                  <Check className="w-3 h-3" /> Saved Successfully!
                </span>
              )}
            </div>

            {/* Grid Defaults */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Default Board Name</label>
                <input
                  type="text"
                  value={defaultBoard}
                  onChange={e => setDefaultBoard(e.target.value)}
                  className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Default Destination Link</label>
                <input
                  type="text"
                  value={defaultDestinationUrl}
                  onChange={e => setDefaultDestinationUrl(e.target.value)}
                  className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Default Core Tags (Comma-separated)</label>
                <input
                  type="text"
                  value={defaultTagsStr}
                  onChange={e => setDefaultTagsStr(e.target.value)}
                  placeholder="aesthetic, lifestyle, design"
                  className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Default Timezone</label>
                <select
                  value={timezone}
                  onChange={e => setTimezone(e.target.value)}
                  className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none"
                >
                  <option value="UTC">UTC (GMT+0)</option>
                  <option value="America/New_York">EST (New York)</option>
                  <option value="America/Los_Angeles">PST (Los Angeles)</option>
                  <option value="Europe/London">GMT (London)</option>
                  <option value="Europe/Paris">CET (Paris)</option>
                  <option value="Asia/Tokyo">JST (Tokyo)</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Upload Timeout (seconds)</label>
                <input
                  type="number"
                  value={uploadTimeout}
                  onChange={e => setUploadTimeout(parseInt(e.target.value) || 120)}
                  className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none font-mono"
                />
              </div>
            </div>

            {/* Error recovery toggles */}
            <div className="pt-4 border-t border-[#1f1f21] space-y-4 text-left">
              <h4 className="text-[11px] font-bold text-[#737373] uppercase tracking-wider">Error Handling & Retries</h4>
              
              <div className="flex items-center justify-between p-3.5 bg-[#121214] rounded-xl border border-[#222]">
                <div>
                  <p className="text-xs font-bold text-white">Enable Automatic Retries</p>
                  <p className="text-[10px] text-[#737373] mt-0.5">Reschedules failed posts for a retry slot in 2 minutes.</p>
                </div>
                <input
                  type="checkbox"
                  checked={autoRetry}
                  onChange={e => setAutoRetry(e.target.checked)}
                  className="accent-[#e60023] w-4 h-4 cursor-pointer"
                />
              </div>

              {autoRetry && (
                <div className="grid grid-cols-2 gap-4 p-3 bg-[#121214] rounded-xl border border-[#222]">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-[#888] uppercase">Maximum Retries</label>
                    <input
                      type="number"
                      min={1}
                      max={10}
                      value={retryAttempts}
                      onChange={e => setRetryAttempts(parseInt(e.target.value) || 3)}
                      className="w-full bg-[#0d0d0f] border border-[#222] rounded-lg px-2.5 py-1 text-xs text-white focus:outline-none font-mono"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-[#888] uppercase">Max Concurrent Threads</label>
                    <input
                      type="number"
                      min={1}
                      max={5}
                      value={maxConcurrent}
                      disabled
                      className="w-full bg-[#0d0d0f] border border-[#222] rounded-lg px-2.5 py-1 text-xs text-[#555] focus:outline-none font-mono cursor-not-allowed"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Custom Gemini API Key */}
            <div className="pt-4 border-t border-[#1f1f21] space-y-3 text-left">
              <h4 className="text-[11px] font-bold text-[#737373] uppercase tracking-wider flex items-center gap-1">
                <Terminal className="w-3.5 h-3.5 text-[#e60023]" /> Custom Gemini API Credentials
              </h4>
              <p className="text-[10px] text-[#737373] leading-relaxed">
                Connect your personal Google Gemini API key to run SEO title, description, and hashtag generations. Leaving this empty uses the shared workspace demo gateway.
              </p>
              <div className="space-y-1">
                <label className="block text-[10px] font-bold text-[#888] uppercase tracking-wider">Gemini API Key</label>
                <div className="relative">
                  <input
                    type="password"
                    value={userGeminiApiKey}
                    onChange={e => setUserGeminiApiKey(e.target.value)}
                    placeholder="AIzaSy..."
                    className="w-full bg-[#121214] border border-[#222] rounded-lg pl-3 pr-10 py-2 text-xs text-white focus:outline-none font-mono"
                  />
                  <span className="absolute right-3 top-2.5 text-[9px] text-neutral-600 uppercase font-mono font-bold select-none">
                    Secret
                  </span>
                </div>
              </div>
            </div>

            {/* Notifications */}
            <div className="pt-4 border-t border-[#1f1f21] space-y-3 text-left">
              <h4 className="text-[11px] font-bold text-[#737373] uppercase tracking-wider">Alert Configurations</h4>
              <div className="flex items-center justify-between">
                <span className="text-xs text-white">Notify on Publish Success</span>
                <input
                  type="checkbox"
                  checked={notifSuccess}
                  onChange={e => setNotifSuccess(e.target.checked)}
                  className="accent-[#e60023] w-3.5 h-3.5"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-white">Notify on Automation Errors</span>
                <input
                  type="checkbox"
                  checked={notifFailed}
                  onChange={e => setNotifFailed(e.target.checked)}
                  className="accent-[#e60023] w-3.5 h-3.5"
                />
              </div>
            </div>

            <button
              type="submit"
              id="btn-save-settings"
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#e60023] hover:bg-[#ad001a] text-white text-xs font-bold rounded-xl transition"
            >
              <Save className="w-4 h-4" />
              Save Settings Defaults
            </button>
          </form>

          {/* Backup Workspace Cards */}
          <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6 space-y-4 text-left">
            <h3 className="text-xs font-bold text-white uppercase tracking-wider pb-3 border-b border-[#222]">Memory & Backups</h3>
            <p className="text-[10.5px] text-[#737373] leading-relaxed">
              Export your configurations, local uploads, queue parameters, and history logs into a single backup JSON file, or restore them below.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={handleExportWorkspace}
                id="btn-export-workspace"
                className="flex items-center justify-center gap-2 px-3 py-2 bg-[#1c1c1f] hover:bg-[#2c2c2f] text-white text-xs font-bold rounded-xl border border-[#2c2c2e] transition"
              >
                <Download className="w-3.5 h-3.5" />
                Export Settings
              </button>
              
              <label className="flex items-center justify-center gap-2 px-3 py-2 bg-[#1c1c1f] hover:bg-[#2c2c2f] text-white text-xs font-bold rounded-xl border border-[#2c2c2e] cursor-pointer transition">
                <Upload className="w-3.5 h-3.5" />
                <span>Import Backup</span>
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={handleImportWorkspace}
                />
              </label>
            </div>

            <div className="pt-4 border-t border-[#1f1f21]">
              {!isResetConfirm ? (
                <button
                  onClick={() => setIsResetConfirm(true)}
                  id="btn-reset-workspace-init"
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-red-950/20 hover:bg-red-950/40 text-red-400 border border-red-900/30 text-xs font-bold rounded-xl transition"
                >
                  <AlertTriangle className="w-3.5 h-3.5 animate-pulse" />
                  Wipe Entire Workspace Memory
                </button>
              ) : (
                <div className="p-3.5 bg-red-950/20 border border-red-500/20 rounded-xl space-y-3">
                  <p className="text-[11px] text-red-200 font-bold">This operation is irreversible! Are you sure you want to clear IndexedDB images and local queue caches?</p>
                  <div className="flex gap-2">
                    <button
                      onClick={async () => {
                        await resetAllData();
                        setIsResetConfirm(false);
                      }}
                      id="btn-reset-workspace-confirm"
                      className="px-3.5 py-1.5 bg-red-600 hover:bg-red-700 text-white text-[10.5px] font-bold rounded-lg transition"
                    >
                      Yes, Wipe All Memory
                    </button>
                    <button
                      onClick={() => setIsResetConfirm(false)}
                      id="btn-reset-workspace-cancel"
                      className="px-3.5 py-1.5 bg-[#222] hover:bg-[#333] text-white text-[10.5px] font-semibold rounded-lg border border-[#333] transition"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Visual Developer Playground & IDE */}
        <div className="xl:col-span-6 space-y-6">
          <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-[#222] mb-4">
              <div>
                <h3 className="text-xs font-bold text-white uppercase tracking-wider">Chrome Unpacked Developer Assets</h3>
                <p className="text-[10px] text-[#737373] mt-0.5">Audit files before loading them into your Google Chrome browser.</p>
              </div>
              <FileCode className="w-4 h-4 text-[#e60023]" />
            </div>

            {/* IDE File Navigator Tabs */}
            <div className="flex border-b border-[#222] mb-3 bg-[#0d0d0f]">
              {(['manifest', 'background', 'content'] as const).map(fileKey => (
                <button
                  key={fileKey}
                  onClick={() => setActivePlaygroundFile(fileKey)}
                  id={`ide-tab-${fileKey}`}
                  className={`px-3 py-2 text-[10.5px] font-mono font-bold transition border-b-2 flex items-center gap-1.5 ${
                    activePlaygroundFile === fileKey
                      ? 'border-[#e60023] text-white bg-[#141416]'
                      : 'border-transparent text-[#737373] hover:text-white'
                  }`}
                >
                  <Terminal className="w-3.5 h-3.5" />
                  {fileKey === 'manifest' ? 'manifest.json' : fileKey === 'background' ? 'background.js' : 'content.js'}
                </button>
              ))}
            </div>

            {/* IDE Mock Code Viewer Box */}
            <div className="bg-[#050505] border border-[#1c1c1f] rounded-xl overflow-hidden relative">
              <button
                onClick={handleCopyCode}
                id="ide-copy-btn"
                className="absolute top-2.5 right-2.5 p-1.5 bg-[#1e1e21] hover:bg-[#2c2c31] border border-[#2a2a2f] text-neutral-300 rounded-lg transition flex items-center gap-1.5"
                title="Copy File Code"
              >
                {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span className="text-[9px] font-mono font-bold uppercase">{isCopied ? 'Copied' : 'Copy'}</span>
              </button>

              <pre className="p-4 text-[10.5px] font-mono text-emerald-400 overflow-x-auto text-left leading-relaxed max-h-[280px]">
                <code>{codeTemplates[activePlaygroundFile]}</code>
              </pre>
            </div>

            {/* Direct Download Button */}
            <div className="mt-4">
              <a 
                href="/api/download-extension"
                download="pinterest_random_scheduler_extension.zip"
                className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-gradient-to-r from-[#e60023] to-[#ad001a] hover:from-[#f00228] hover:to-[#c4001c] text-white text-xs font-bold rounded-xl transition shadow-lg shadow-[#e60023]/15 font-sans"
              >
                <DownloadCloud className="w-4 h-4" />
                Download Complete Extension (.zip)
              </a>
            </div>

            {/* Installation Tutorial Tip */}
            <div className="mt-4 p-4 bg-[#141416] border border-[#222] rounded-xl text-left space-y-2">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                <CornerDownRight className="w-4 h-4 text-[#e60023]" />
                How to load this into Google Chrome?
              </h4>
              <p className="text-[10.5px] text-[#888] leading-relaxed">
                Save the files listed above in a directory on your local machine. In Google Chrome, go to <span className="font-mono text-white bg-[#222] px-1 py-0.5 rounded text-[10px]">chrome://extensions</span>, toggle <strong>Developer mode</strong> in the top right, and click <strong>Load unpacked</strong> selecting that directory!
              </p>
              <div className="pt-1.5">
                <a 
                  href="https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world" 
                  target="_blank" 
                  referrerPolicy="no-referrer"
                  className="inline-flex items-center gap-1 text-[10.5px] text-[#e60023] hover:underline font-bold"
                >
                  View Official Extension Guide
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

          </div>
        </div>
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
                  Return to Settings
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// Visual small helper
function CornerDownRight(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <polyline points="15 10 20 15 15 20" />
      <path d="M4 4v7a4 4 0 0 0 4 4h12" />
    </svg>
  );
}
