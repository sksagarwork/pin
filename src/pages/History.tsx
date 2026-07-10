import React, { useState } from 'react';
import { useScheduler } from '../context/SchedulerContext';
import { Search, Download, Trash2, Calendar, CheckCircle2, XCircle, AlertCircle, FileText } from 'lucide-react';

export function HistoryPage() {
  const { history, clearHistory } = useScheduler();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'failed'>('all');

  // Filter history logs
  const filteredHistory = history.filter(item => {
    const matchesSearch = 
      item.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      item.board.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.imageName.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesStatus = statusFilter === 'all' || item.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Client-Side CSV Export trigger
  const handleExportCSV = () => {
    if (history.length === 0) return;

    const headers = ['ID', 'Pin Title', 'Pinterest Board', 'Destination Link', 'Image Filename', 'Scheduled Time', 'Published Time', 'Status', 'Error Message'];
    
    const rows = history.map(item => [
      item.id,
      `"${item.title.replace(/"/g, '""')}"`,
      `"${item.board.replace(/"/g, '""')}"`,
      `"${item.destinationUrl.replace(/"/g, '""')}"`,
      `"${item.imageName.replace(/"/g, '""')}"`,
      new Date(item.scheduledTime).toISOString(),
      new Date(item.uploadedTime).toISOString(),
      item.status,
      `"${(item.errorMessage || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.join(','))].join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `pinterest_upload_history_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-fade-in" id="history-page">
      {/* Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white">Upload Logs & History</h2>
          <p className="text-xs text-[#888]">Audit trail of all published and failed Pinterest scheduling tasks.</p>
        </div>
        
        {history.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCSV}
              id="btn-export-csv"
              className="flex items-center gap-2 px-3 py-2 bg-[#1c1c1f] hover:bg-[#2c2c2f] text-white border border-[#2a2a2c] text-xs font-semibold rounded-xl transition"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              onClick={clearHistory}
              id="btn-clear-history"
              className="flex items-center gap-2 px-3 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 border border-red-500/20 text-xs font-semibold rounded-xl transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All Logs
            </button>
          </div>
        )}
      </div>

      {/* Filters Area */}
      <div className="flex flex-col md:flex-row gap-3 p-4 bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#555]" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search logs by Pin title, board name, or filename..."
            className="w-full bg-[#121214] border border-[#222] rounded-xl pl-10 pr-4 py-2 text-xs text-white focus:outline-none focus:border-[#444] font-medium"
          />
        </div>

        <div className="flex gap-1.5 shrink-0">
          {(['all', 'completed', 'failed'] as const).map(f => (
            <button
              key={f}
              onClick={() => setStatusFilter(f)}
              id={`history-filter-${f}`}
              className={`px-3.5 py-1.5 rounded-xl text-[10px] font-bold uppercase tracking-wider transition ${
                statusFilter === f
                  ? 'bg-white text-black font-extrabold'
                  : 'text-[#888] hover:bg-[#121214] hover:text-white'
              }`}
            >
              {f} ({
                f === 'all' 
                  ? history.length 
                  : history.filter(h => h.status === f).length
              })
            </button>
          ))}
        </div>
      </div>

      {/* Main Table Visualizer */}
      <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#101012] border-b border-[#1f1f21] text-[#737373] font-bold uppercase tracking-wider text-[10px]">
                <th className="p-4">Publish Date / Time</th>
                <th className="p-4">Asset Name</th>
                <th className="p-4">Pin Title / Target Board</th>
                <th className="p-4">Result</th>
                <th className="p-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#18181a]">
              {filteredHistory.length > 0 ? (
                filteredHistory.map((item) => {
                  const dateObj = new Date(item.uploadedTime);
                  const timeStr = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  const dateStr = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
                  
                  return (
                    <tr key={item.id} className="hover:bg-[#121214] transition-colors">
                      {/* Date Time */}
                      <td className="p-4 whitespace-nowrap font-mono text-[10px] text-[#a3a3a3]">
                        <div>{dateStr}</div>
                        <div className="text-[9px] text-[#737373] mt-0.5">{timeStr}</div>
                      </td>

                      {/* Filename */}
                      <td className="p-4 whitespace-nowrap font-medium text-white max-w-[150px] truncate">
                        {item.imageName}
                      </td>

                      {/* Title & Board */}
                      <td className="p-4 max-w-xs md:max-w-md">
                        <div className="font-bold text-white truncate">{item.title || 'Untitled Pin'}</div>
                        <div className="text-[10px] text-[#737373] mt-0.5">
                          Board: <span className="text-red-400 font-medium">#{item.board}</span>
                        </div>
                      </td>

                      {/* Status Badge */}
                      <td className="p-4 whitespace-nowrap">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          item.status === 'completed'
                            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                            : 'bg-red-500/10 text-red-400 border-red-500/20'
                        }`}>
                          {item.status === 'completed' ? (
                            <>
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Success</span>
                            </>
                          ) : (
                            <>
                              <XCircle className="w-3 h-3" />
                              <span>Failed</span>
                            </>
                          )}
                        </span>
                      </td>

                      {/* Additional Details (Duration or Error Logs) */}
                      <td className="p-4 text-right whitespace-nowrap">
                        {item.status === 'completed' ? (
                          <span className="text-[10px] text-[#737373] font-mono">
                            Duration: {((item.durationMs || 0) / 1000).toFixed(1)}s
                          </span>
                        ) : (
                          <span className="text-[10px] text-red-400 font-mono flex items-center gap-1 justify-end max-w-[180px] truncate" title={item.errorMessage}>
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            {item.errorMessage || 'Unknown Error'}
                          </span>
                        )}
                      </td>

                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="p-16 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <FileText className="w-8 h-8 text-[#262626] mb-3" />
                      <p className="text-xs font-bold text-[#888]">No Upload Logs Located</p>
                      <p className="text-[10px] text-[#737373] max-w-xs mt-1">
                        Any completed or failed scheduling tasks will register here.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
