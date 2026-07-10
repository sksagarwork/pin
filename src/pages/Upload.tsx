import React, { useState, useRef } from 'react';
import { useScheduler } from '../context/SchedulerContext';
import { PinterestImage, ImageMetadata } from '../types';
import { saveImageFile, deleteImageFile } from '../storage/indexedDb';
import { 
  Upload, Image as ImageIcon, Trash2, Edit2, Copy, ArrowUp, ArrowDown, Sparkles, 
  CheckCircle, ChevronRight, X, AlertCircle, RefreshCw, Key, Clock, Shuffle,
  Share2, Compass, Search, Check, CheckSquare, Square, DownloadCloud, Globe
} from 'lucide-react';
import { generateAIMetadata } from '../services/aiMetadata';
import { DbImagePreview } from '../components/DbImagePreview';

export function UploadPage() {
  const { 
    images, setImagesList, settings, googleAccount, pinterestAccount,
    runAutoPilotWorkflow, isAutoPilotActive, setSettingsData, scheduleConfig 
  } = useScheduler();
  const [selectedImageId, setSelectedImageId] = useState<string | null>(null);
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiError, setAiError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Randomize Posting Option
  const [randomMode, setRandomMode] = useState<'all_day' | 'waking' | 'custom'>('all_day');
  const [apiKeyInput, setApiKeyInput] = useState(settings.userGeminiApiKey || '');

  const handleApiKeyChange = async (val: string) => {
    setApiKeyInput(val);
    await setSettingsData({
      ...settings,
      userGeminiApiKey: val.trim() || undefined
    });
  };

  // Web import state
  const [uploadTab, setUploadTab] = useState<'local' | 'web' | 'social'>('local');
  const [webUrl, setWebUrl] = useState('');
  const [isWebFetching, setIsWebFetching] = useState(false);
  const [webError, setWebError] = useState<string | null>(null);

  // Social scraper states
  const [socialUrl, setSocialUrl] = useState('');
  const [isSocialFetching, setIsSocialFetching] = useState(false);
  const [socialError, setSocialError] = useState<string | null>(null);
  const [scrapedResults, setScrapedResults] = useState<any[]>([]);
  const [selectedScrapedIds, setSelectedScrapedIds] = useState<string[]>([]);
  const [isAddingScraped, setIsAddingScraped] = useState(false);

  const selectedImage = images.find(img => img.id === selectedImageId) || images[0];

  // Limit check
  const isLimitReached = images.length >= 20;

  // Handle image files selection
  const handleFiles = async (files: FileList) => {
    if (isLimitReached) return;

    const remainingSlots = 20 - images.length;
    const filesToProcess = Array.from(files).slice(0, remainingSlots);

    const newImages: PinterestImage[] = [];

    for (const file of filesToProcess) {
      if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(file.type)) {
        continue;
      }

      const id = Math.random().toString(36).substring(2, 11);
      
      // Convert to base64 URL
      const dataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(file);
      });

      // Save file payload to IndexedDB
      await saveImageFile(id, dataUrl);

      // Create model metadata
      const initialMetadata: ImageMetadata = {
        title: file.name.split('.')[0].replace(/[-_]/g, ' ').substring(0, 95),
        description: `Stunning layout from ${file.name}. Save this pin for inspiration! #aesthetic #inspiration`,
        altText: `A photographic layout of ${file.name.split('.')[0]}`,
        destinationUrl: settings.defaultDestinationUrl || 'https://pinterest.com',
        board: settings.defaultBoard || 'Inspiration',
        tags: [...settings.defaultTags],
        isAiGenerated: false
      };

      newImages.push({
        id,
        name: file.name,
        size: file.size,
        type: file.type,
        metadata: initialMetadata,
        createdAt: Date.now()
      });
    }

    if (newImages.length > 0) {
      const updatedList = [...images, ...newImages];
      await setImagesList(updatedList);
      if (!selectedImageId) {
        setSelectedImageId(newImages[0].id);
      }
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      handleFiles(e.target.files);
    }
  };

  // Reordering helpers (Up / Down)
  const moveImage = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= images.length) return;

    const reordered = [...images];
    const temp = reordered[index];
    reordered[index] = reordered[targetIndex];
    reordered[targetIndex] = temp;

    await setImagesList(reordered);
  };

  // Duplicate Image Metadata
  const duplicateImage = async (img: PinterestImage) => {
    if (isLimitReached) return;

    const id = Math.random().toString(36).substring(2, 11);
    
    // Retrieve base64 payload from IndexedDB
    const db = await import('../storage/indexedDb');
    const fileData = await db.getImageFile(img.id);
    if (fileData) {
      await db.saveImageFile(id, fileData);
    }

    const copy: PinterestImage = {
      ...img,
      id,
      name: `Copy of ${img.name}`,
      createdAt: Date.now()
    };

    const updated = [...images, copy];
    await setImagesList(updated);
    setSelectedImageId(id);
  };

  // Delete Image
  const deleteImageItem = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = images.filter(img => img.id !== id);
    await setImagesList(updated);
    await deleteImageFile(id);

    if (selectedImageId === id) {
      setSelectedImageId(updated.length > 0 ? updated[0].id : null);
    }
  };

  // Handle Web URL Ingestion
  const handleWebImport = async () => {
    if (isLimitReached) return;
    if (!webUrl.trim()) {
      setWebError('Please enter a valid image URL');
      return;
    }
    setWebError(null);
    setIsWebFetching(true);

    try {
      const res = await fetch('/api/fetch-web-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: webUrl.trim() }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `HTTP error ${res.status}`);
      }

      const { dataUrl, contentType } = await res.json();
      const id = Math.random().toString(36).substring(2, 11);

      // Save file payload to IndexedDB
      await saveImageFile(id, dataUrl);

      // Extract a nice filename from URL or default to 'Web Import'
      let name = 'web_image.jpg';
      try {
        const urlObj = new URL(webUrl.trim());
        const pathname = urlObj.pathname;
        const lastPart = pathname.substring(pathname.lastIndexOf('/') + 1);
        if (lastPart && lastPart.includes('.')) {
          name = lastPart;
        }
      } catch (e) {
        // use default
      }

      const initialMetadata: ImageMetadata = {
        title: name.split('.')[0].replace(/[-_]/g, ' ').substring(0, 95),
        description: `Visual inspiration saved from the web. Save this pin for inspiration! #aesthetic #inspiration`,
        altText: `A visual layout of ${name.split('.')[0]}`,
        destinationUrl: webUrl.trim(),
        board: settings.defaultBoard || 'Inspiration',
        tags: [...settings.defaultTags],
        isAiGenerated: false
      };

      const newImage: PinterestImage = {
        id,
        name,
        size: Math.round((dataUrl.length * 3) / 4), // Approximate size in bytes from base64
        type: contentType || 'image/jpeg',
        metadata: initialMetadata,
        createdAt: Date.now()
      };

      const updatedList = [...images, newImage];
      await setImagesList(updatedList);
      setSelectedImageId(id);
      setWebUrl('');
      setWebError(null);
    } catch (err: any) {
      console.error('Web image import error:', err);
      setWebError(err.message || 'Failed to download web image. Ensure the link is direct and active.');
    } finally {
      setIsWebFetching(false);
    }
  };

  // Social Scraper integration handlers
  const handleSocialScrape = async () => {
    if (!socialUrl.trim()) {
      setSocialError('Please enter a Threads profile or Subreddit URL/name');
      return;
    }
    setSocialError(null);
    setIsSocialFetching(true);
    setScrapedResults([]);
    setSelectedScrapedIds([]);

    try {
      const res = await fetch('/api/scrape-social-images', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: socialUrl.trim() }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with status ${res.status}`);
      }

      const data = await res.json();
      if (data.results && data.results.length > 0) {
        setScrapedResults(data.results);
        // Autoselect all by default
        setSelectedScrapedIds(data.results.map((r: any) => r.id));
      } else {
        setSocialError('No image assets were discovered on this page.');
      }
    } catch (err: any) {
      console.error('Social scraper error:', err);
      setSocialError(err.message || 'Failed to analyze social feed. Make sure the link is correct.');
    } finally {
      setIsSocialFetching(false);
    }
  };

  const toggleScrapedSelection = (id: string) => {
    setSelectedScrapedIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const importSelectedSocialImages = async () => {
    if (selectedScrapedIds.length === 0) return;
    if (images.length + selectedScrapedIds.length > 20) {
      setSocialError(`Limit alert: You can only have a maximum of 20 images. Selecting these would exceed that limit.`);
      return;
    }
    setIsAddingScraped(true);
    setSocialError(null);

    const itemsToImport = scrapedResults.filter(r => selectedScrapedIds.includes(r.id));
    const newImages: PinterestImage[] = [];

    for (const item of itemsToImport) {
      try {
        const res = await fetch('/api/fetch-web-image', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: item.url }),
        });

        if (!res.ok) continue;

        const { dataUrl, contentType } = await res.json();
        const id = Math.random().toString(36).substring(2, 11);

        // Save base64 data to IndexedDB
        await saveImageFile(id, dataUrl);

        // Prepopulate clean metadata matching the scraped post title
        const initialMetadata: ImageMetadata = {
          title: item.title.substring(0, 95),
          description: `${item.title}. Discovered via @${item.author} on ${item.sourceType}. #aesthetic #inspiration #curated`,
          altText: `A photographic composition: ${item.title}`,
          destinationUrl: item.sourceUrl || 'https://pinterest.com',
          board: settings.defaultBoard || 'Inspiration',
          tags: [...settings.defaultTags, item.sourceType, 'aesthetic'],
          isAiGenerated: false
        };

        newImages.push({
          id,
          name: `${item.sourceType}_${item.id}.jpg`,
          size: Math.round((dataUrl.length * 3) / 4),
          type: contentType || 'image/jpeg',
          metadata: initialMetadata,
          createdAt: Date.now()
        });
      } catch (err) {
        console.error(`Failed to import individual asset ${item.url}:`, err);
      }
    }

    if (newImages.length > 0) {
      const updatedList = [...images, ...newImages];
      await setImagesList(updatedList);
      setSelectedImageId(newImages[0].id);
      setScrapedResults([]);
      setSelectedScrapedIds([]);
      setSocialUrl('');
    } else {
      setSocialError('Failed to download any of the selected image assets.');
    }
    setIsAddingScraped(false);
  };

  // Update specific field of active metadata
  const handleMetaFieldChange = async (field: keyof ImageMetadata, value: any) => {
    if (!selectedImage) return;
    const updatedMeta = { ...selectedImage.metadata, [field]: value };
    const updated = images.map(img => img.id === selectedImage.id ? { ...img, metadata: updatedMeta } : img);
    await setImagesList(updated);
  };

  // Chip tags handling
  const [tagInput, setTagInput] = useState('');
  const addTag = () => {
    if (!selectedImage || !tagInput.trim()) return;
    const cleanTag = tagInput.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    if (cleanTag && !selectedImage.metadata.tags.includes(cleanTag)) {
      const updatedTags = [...selectedImage.metadata.tags, cleanTag];
      handleMetaFieldChange('tags', updatedTags);
    }
    setTagInput('');
  };

  const removeTag = (tagToRemove: string) => {
    if (!selectedImage) return;
    const updatedTags = selectedImage.metadata.tags.filter(t => t !== tagToRemove);
    handleMetaFieldChange('tags', updatedTags);
  };

  // Bulk Apply to All Other Uploads
  const applyMetaToAll = async (field: 'destinationUrl' | 'board' | 'tags') => {
    if (!selectedImage) return;
    const valueToApply = selectedImage.metadata[field];
    const updated = images.map(img => ({
      ...img,
      metadata: {
        ...img.metadata,
        [field]: valueToApply
      }
    }));
    await setImagesList(updated);
  };

  // Generate AI Metadata via Gemini
  const handleAIGeneration = async () => {
    if (!selectedImage) return;
    setIsAiGenerating(true);
    setAiError(null);

    try {
      const contextPrompt = aiPrompt.trim() || selectedImage.metadata.title;
      const response = await generateAIMetadata(contextPrompt, selectedImage.name, settings.userGeminiApiKey);
      
      const updatedMeta: ImageMetadata = {
        title: response.title,
        description: response.description,
        altText: response.altText,
        destinationUrl: selectedImage.metadata.destinationUrl,
        board: selectedImage.metadata.board,
        tags: response.tags,
        isAiGenerated: true // Mark as AI optimized!
      };

      const updated = images.map(img => img.id === selectedImage.id ? { ...img, metadata: updatedMeta } : img);
      await setImagesList(updated);
      setAiPrompt('');
    } catch (err: any) {
      setAiError(err.message || 'Gemini API call timed out.');
    } finally {
      setIsAiGenerating(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in" id="upload-page">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-xl font-bold text-white">Upload Images & Edit SEO</h2>
          <p className="text-xs text-[#888]">Import up to 20 media assets and optimize metadata with Gemini AI.</p>
        </div>
        <span className="text-xs font-mono px-3 py-1 bg-[#1a1a1c] border border-[#262628] rounded-xl text-[#a3a3a3]">
          Limit: <strong className="text-white">{images.length}</strong> / 20 Assets
        </span>
      </div>

      {/* ⚡ One-Click Auto-Pilot Campaign banner */}
      <div className="bg-gradient-to-r from-[#e60023]/10 to-[#ad001a]/5 border border-[#e60023]/30 rounded-2xl p-6 space-y-6 shadow-lg">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl text-left">
            <div className="flex items-center gap-2">
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#e60023] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#e60023]"></span>
              </span>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1">
                ⚡ One-Click Auto-Pilot Campaign Scheduler
              </h3>
            </div>
            <p className="text-xs text-[#d1d1d6] leading-relaxed">
              Skip all manual click-work! Upload your images, then let <strong className="text-white font-semibold">Gemini AI</strong> bulk-write optimized Pinterest captions & hashtags, compile your daily active timeline, and start automatically publishing them in the background.
            </p>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[10px] font-mono px-2.5 py-1 bg-[#1a1a1c]/80 border border-[#262628]/40 rounded-lg text-[#a3a3a3]">
              Active Batch: <strong className="text-white font-bold">{images.length}</strong> Assets
            </span>
          </div>
        </div>

        {/* Configurations Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-[#e60023]/10">
          {/* Column 1: API Key Ingestion */}
          <div className="space-y-2 text-left">
            <label className="text-[10px] font-bold text-[#888] uppercase tracking-wider flex items-center gap-1.5">
              <Key className="w-3.5 h-3.5 text-[#e60023]" />
              <span>Attach Your Gemini API Key (Optional)</span>
            </label>
            <div className="relative">
              <input
                type="password"
                value={apiKeyInput}
                onChange={e => handleApiKeyChange(e.target.value)}
                placeholder="Paste personal API key (starts with AIzaSy...)"
                className="w-full bg-[#121214] border border-[#222] rounded-lg pl-3 pr-24 py-2 text-xs text-white focus:outline-none focus:border-[#e60023] font-mono"
              />
              <span className="absolute right-3 top-2 text-[9px] text-[#737373] uppercase font-mono font-bold select-none bg-[#1a1a1c] px-1.5 py-0.5 rounded border border-[#2d2d30]">
                {apiKeyInput ? "Connected ✓" : "Demo Key"}
              </span>
            </div>
            <p className="text-[9.5px] text-[#737373] leading-normal">
              Attaching your personal credentials avoids rate limits. Left blank, the system uses our high-fidelity workspace fallback engine.
            </p>
          </div>

          {/* Column 2: Randomization Rules */}
          <div className="space-y-2 text-left">
            <label className="text-[10px] font-bold text-[#888] uppercase tracking-wider flex items-center gap-1.5">
              <Shuffle className="w-3.5 h-3.5 text-[#e60023]" />
              <span>Randomized Posting Frequency</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setRandomMode('all_day')}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition ${
                  randomMode === 'all_day'
                    ? 'bg-[#e60023]/10 border-[#e60023] text-white'
                    : 'bg-[#121214] border-[#222] text-[#737373] hover:text-white'
                }`}
              >
                🎲 All Day (24h)
              </button>
              <button
                type="button"
                onClick={() => setRandomMode('waking')}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition ${
                  randomMode === 'waking'
                    ? 'bg-[#e60023]/10 border-[#e60023] text-white'
                    : 'bg-[#121214] border-[#222] text-[#737373] hover:text-white'
                }`}
              >
                🌅 Waking (9am-6pm)
              </button>
              <button
                type="button"
                onClick={() => setRandomMode('custom')}
                className={`py-1.5 px-2 rounded-lg text-[10px] font-bold border transition ${
                  randomMode === 'custom'
                    ? 'bg-[#e60023]/10 border-[#e60023] text-white'
                    : 'bg-[#121214] border-[#222] text-[#737373] hover:text-white'
                }`}
              >
                🔧 Custom Period
              </button>
            </div>
            <p className="text-[9.5px] text-[#737373] leading-normal h-6">
              {randomMode === 'all_day' && "Posts are spread out randomly across the entire day (12:00 AM - 11:59 PM)."}
              {randomMode === 'waking' && "Posts are spread out randomly between waking hours (9:00 AM - 6:00 PM)."}
              {randomMode === 'custom' && "Uses custom start/end ranges and parameters defined on the Queue settings panel."}
            </p>
          </div>
        </div>

        {/* Launch Button Trigger */}
        <div className="pt-4 border-t border-[#e60023]/10 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-[10px] text-neutral-400 text-left">
            <Clock className="w-3.5 h-3.5 text-[#e60023] shrink-0" />
            <span>
              All {images.length} images will be published at <strong className="text-white">random times of day</strong> according to your selection.
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              if (randomMode === 'all_day') {
                runAutoPilotWorkflow({ startTime: '00:00', endTime: '23:59' });
              } else if (randomMode === 'waking') {
                runAutoPilotWorkflow({ startTime: '09:00', endTime: '18:00' });
              } else {
                runAutoPilotWorkflow();
              }
            }}
            disabled={images.length === 0 || isAutoPilotActive}
            className="w-full sm:w-auto px-6 py-3 bg-[#e60023] hover:bg-[#ad001a] disabled:bg-[#1a1a1c] disabled:text-[#555] disabled:border disabled:border-[#222] text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 shadow-md hover:shadow-[#e60023]/20 active:scale-95 shrink-0"
          >
            <Sparkles className="w-4 h-4 animate-pulse" />
            <span>Direct Upload & Auto-Schedule All ({images.length} Pins)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Hand: Upload Zone & Image Cards List */}
        <div className="xl:col-span-5 space-y-4">
          
          {/* Ingest Tabs */}
          <div className="flex gap-1 bg-[#0c0c0e] p-1 rounded-xl border border-[#1f1f21]">
            <button
              onClick={() => setUploadTab('local')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                uploadTab === 'local' ? 'bg-[#1c1c1e] text-white border border-[#2a2a2c]' : 'text-[#737373] hover:text-white'
              }`}
            >
              Upload Local
            </button>
            <button
              onClick={() => setUploadTab('web')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                uploadTab === 'web' ? 'bg-[#1c1c1e] text-white border border-[#2a2a2c]' : 'text-[#737373] hover:text-white'
              }`}
            >
              Add from URL
            </button>
            <button
              onClick={() => setUploadTab('social')}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all ${
                uploadTab === 'social' ? 'bg-[#1c1c1e] text-white border border-[#2a2a2c]' : 'text-[#737373] hover:text-white'
              }`}
            >
              Threads & Reddit
            </button>
          </div>

          {/* Web URL Ingestion Block */}
          {uploadTab === 'web' && !isLimitReached && (
            <div className="p-5 bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                <ImageIcon className="w-4 h-4 text-[#e60023]" />
                <span>Import image from direct URL</span>
              </div>
              <p className="text-[10.5px] text-[#737373] leading-normal">
                Enter any direct, public image address (JPEG, PNG, WEBP) to download and queue it.
              </p>
              <div className="space-y-2">
                <input
                  type="url"
                  value={webUrl}
                  onChange={e => setWebUrl(e.target.value)}
                  placeholder="https://example.com/aesthetic-image.jpg"
                  className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#e60023]"
                />
                <button
                  type="button"
                  onClick={handleWebImport}
                  disabled={isWebFetching}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#e60023] hover:bg-[#ad001a] disabled:bg-[#4d0b13] text-white text-xs font-bold rounded-xl transition"
                >
                  {isWebFetching ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Downloading from Web...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Fetch & Import Image</span>
                    </>
                  )}
                </button>
              </div>
              {webError && (
                <div className="p-2.5 bg-red-500/10 border border-red-500/20 text-red-400 rounded-lg text-[10px] leading-normal flex items-start gap-1.5 font-mono">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{webError}</span>
                </div>
              )}
            </div>
          )}

          {/* Threads & Reddit Social Scraper Block */}
          {uploadTab === 'social' && !isLimitReached && (
            <div className="p-5 bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl space-y-4">
              <div className="space-y-1 text-left">
                <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
                  <Globe className="w-4 h-4 text-[#e60023]" />
                  <span>Threads & Reddit Hub Scraper</span>
                </div>
                <p className="text-[10.5px] text-[#737373] leading-relaxed">
                  Extract aesthetic imagery directly from active public subreddits or Threads creators instantly to compile high-performing Pin batches.
                </p>
              </div>

              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={socialUrl}
                    onChange={e => setSocialUrl(e.target.value)}
                    placeholder="Subreddit (e.g. r/cozyplaces) or Threads (e.g. @creatives)"
                    className="flex-1 bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#e60023]"
                    onKeyDown={e => { if (e.key === 'Enter') handleSocialScrape(); }}
                  />
                  <button
                    type="button"
                    onClick={handleSocialScrape}
                    disabled={isSocialFetching}
                    className="px-4 py-2 bg-[#e60023] hover:bg-[#ad001a] disabled:bg-[#3d0b13] text-white text-xs font-bold rounded-xl transition flex items-center gap-1.5"
                  >
                    {isSocialFetching ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Search className="w-3.5 h-3.5" />
                    )}
                    <span>Scan</span>
                  </button>
                </div>

                {/* Suggestions Quick Chips */}
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {[
                    { label: 'r/cozyplaces', val: 'r/cozyplaces' },
                    { label: 'r/minimalism', val: 'r/minimalism' },
                    { label: 'r/designporn', val: 'r/designporn' },
                    { label: '@zuck', val: '@zuck' },
                    { label: '@nasa', val: '@nasa' }
                  ].map(chip => (
                    <button
                      key={chip.val}
                      type="button"
                      onClick={() => {
                        setSocialUrl(chip.val);
                      }}
                      className="px-2 py-1 text-[9px] bg-[#161619] hover:bg-[#202024] border border-neutral-800 text-neutral-400 hover:text-white rounded-md transition font-mono"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {socialError && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 text-red-400 rounded-xl text-[10px] leading-normal flex items-start gap-2 font-mono">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{socialError}</span>
                </div>
              )}

              {/* Scraped bento-grid results */}
              {scrapedResults.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-[#1e1e21]">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-neutral-400 font-medium">
                      Found <strong className="text-white">{scrapedResults.length}</strong> items in feed.
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedScrapedIds(scrapedResults.map(r => r.id))}
                        className="text-[#e60023] hover:underline"
                      >
                        Select All
                      </button>
                      <span className="text-neutral-600">|</span>
                      <button
                        type="button"
                        onClick={() => setSelectedScrapedIds([])}
                        className="text-neutral-400 hover:text-white"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* Scraped Items Grid */}
                  <div className="grid grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1 bg-[#08080a] p-2 rounded-xl border border-neutral-950">
                    {scrapedResults.map(item => {
                      const isSelected = selectedScrapedIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => toggleScrapedSelection(item.id)}
                          className={`relative group aspect-[4/5] rounded-lg overflow-hidden border cursor-pointer transition ${
                            isSelected 
                              ? 'border-[#e60023] ring-1 ring-[#e60023]' 
                              : 'border-neutral-800 opacity-60 hover:opacity-100 hover:border-neutral-600'
                          }`}
                        >
                          <img
                            src={item.url}
                            alt={item.title}
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                            loading="lazy"
                          />
                          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black via-black/70 to-transparent p-2 text-left">
                            <p className="text-[9px] text-white font-bold line-clamp-1 leading-tight">
                              {item.title}
                            </p>
                            <div className="flex items-center justify-between mt-1">
                              <span className="text-[7.5px] text-neutral-400 font-mono">
                                @{item.author}
                              </span>
                              <span className={`text-[7px] uppercase tracking-wider px-1 rounded font-bold ${
                                item.sourceType === 'reddit' 
                                  ? 'bg-[#ff4500]/20 text-[#ff4500] border border-[#ff4500]/30' 
                                  : 'bg-white/10 text-white border border-white/20'
                              }`}>
                                {item.sourceType}
                              </span>
                            </div>
                          </div>

                          {/* Checkbox overlay indicator */}
                          <div className={`absolute top-2 right-2 w-4 h-4 rounded flex items-center justify-center transition ${
                            isSelected ? 'bg-[#e60023] text-white' : 'bg-black/40 border border-white/20 text-transparent'
                          }`}>
                            <Check className="w-3 h-3 stroke-[3px]" />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Batch Action button */}
                  <button
                    type="button"
                    onClick={importSelectedSocialImages}
                    disabled={selectedScrapedIds.length === 0 || isAddingScraped}
                    className="w-full py-2.5 bg-gradient-to-r from-[#e60023] to-[#ad001a] text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-1.5 shadow-md disabled:from-neutral-800 disabled:to-neutral-900 disabled:text-neutral-500 disabled:shadow-none"
                  >
                    {isAddingScraped ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Downloading & Initializing...</span>
                      </>
                    ) : (
                      <>
                        <DownloadCloud className="w-4 h-4" />
                        <span>Import to Assets ({selectedScrapedIds.length} Items)</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* File Drag and Drop Card */}
          {uploadTab === 'local' && !isLimitReached && (
            <div
              onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                isDragOver 
                  ? 'border-[#e60023] bg-[#e60023]/5' 
                  : 'border-[#262626] bg-[#0c0c0e] hover:border-[#404040]'
              }`}
            >
              <input
                type="file"
                ref={fileInputRef}
                multiple
                accept="image/png, image/jpeg, image/jpg, image/webp"
                className="hidden"
                onChange={handleFileChange}
              />
              <Upload className="w-8 h-8 text-[#737373] mx-auto mb-2" />
              <p className="text-xs font-semibold text-white">Drag & drop image files here</p>
              <p className="text-[10px] text-[#737373] mt-1">Supports PNG, JPG, JPEG, WEBP</p>
            </div>
          )}

          {/* List of ingested images */}
          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {images.map((img, idx) => {
              const isSelected = selectedImageId === img.id || (!selectedImageId && idx === 0);
              const formattedSize = (img.size / 1024 / 1024).toFixed(2);
              
              return (
                <div
                  key={img.id}
                  onClick={() => setSelectedImageId(img.id)}
                  className={`p-3 bg-[#0c0c0e] border rounded-xl flex items-center justify-between gap-3 cursor-pointer transition-all ${
                    isSelected ? 'border-[#e60023] ring-1 ring-[#e60023]/30' : 'border-[#222] hover:border-[#333]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {/* Visual Thumbnail preview with status indicator */}
                    <div className="w-12 h-12 bg-[#1e1e1e] border border-[#2a2a2c] rounded-lg overflow-hidden shrink-0 flex items-center justify-center relative">
                      <DbImagePreview id={img.id} className="w-full h-full object-cover" />
                      {img.metadata.isAiGenerated ? (
                        <div className="absolute bottom-0 right-0 bg-emerald-500 w-3.5 h-3.5 rounded-tl-lg flex items-center justify-center border-t border-l border-[#0c0c0e]" title="AI Optimized">
                          <CheckCircle className="w-2.5 h-2.5 text-white" />
                        </div>
                      ) : (
                        <div className="absolute bottom-0 right-0 bg-[#e60023] w-3.5 h-3.5 rounded-tl-lg flex items-center justify-center border-t border-l border-[#0c0c0e]" title="AI metadata optimization required">
                          <AlertCircle className="w-2.5 h-2.5 text-white" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate max-w-[140px] md:max-w-xs">{img.name}</p>
                      <p className="text-[10px] text-[#737373] font-mono">{formattedSize} MB</p>
                    </div>
                  </div>

                  {/* Actions (Reorder/Duplicate/Delete) */}
                  <div className="flex items-center gap-1.5" onClick={e => e.stopPropagation()}>
                    <button
                      onClick={() => moveImage(idx, 'up')}
                      disabled={idx === 0}
                      className="p-1 text-[#555] hover:text-white disabled:opacity-20 transition"
                      title="Move Up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => moveImage(idx, 'down')}
                      disabled={idx === images.length - 1}
                      className="p-1 text-[#555] hover:text-white disabled:opacity-20 transition"
                      title="Move Down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => duplicateImage(img)}
                      className="p-1 text-[#737373] hover:text-white transition"
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => deleteImageItem(img.id, e)}
                      className="p-1 text-[#737373] hover:text-red-500 transition"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {images.length === 0 && (
              <div className="flex flex-col items-center justify-center py-16 bg-[#0c0c0e] border border-[#222] rounded-2xl text-center">
                <ImageIcon className="w-8 h-8 text-[#262626] mb-3" />
                <p className="text-xs font-bold text-[#888]">No Images Ingested</p>
                <p className="text-[10px] text-[#737373] max-w-xs mt-1">Upload images above to optimize Pinterest metadata.</p>
              </div>
            )}
          </div>

          {images.length > 0 && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  if (randomMode === 'all_day') {
                    runAutoPilotWorkflow({ startTime: '00:00', endTime: '23:59' });
                  } else if (randomMode === 'waking') {
                    runAutoPilotWorkflow({ startTime: '09:00', endTime: '18:00' });
                  } else {
                    runAutoPilotWorkflow();
                  }
                }}
                disabled={isAutoPilotActive}
                className="w-full flex items-center justify-center gap-2 px-4 py-3.5 bg-[#e60023] hover:bg-[#ad001a] disabled:bg-[#1a1a1c] disabled:text-[#555] disabled:border disabled:border-[#222] text-white text-xs font-bold rounded-xl transition shadow-lg active:scale-95"
              >
                <Sparkles className="w-4 h-4" />
                <span>Upload & Schedule All ({images.length} Pins) at Random Times</span>
              </button>
            </div>
          )}
        </div>

        {/* Right Hand: Detailed Metadata Editor */}
        <div className="xl:col-span-7">
          {selectedImage ? (
            <div className="bg-[#0c0c0e] border border-[#1f1f21] rounded-2xl p-6 space-y-6">
              
              <div className="flex justify-between items-start gap-4 pb-4 border-b border-[#222]">
                <div>
                  <h3 className="text-sm font-bold text-white truncate max-w-sm">Editing: "{selectedImage.name}"</h3>
                  <p className="text-[11px] text-[#737373]">Changes are auto-saved to local memory.</p>
                </div>
              </div>

              {/* Connected Accounts Warning Banner */}
              {(!googleAccount.connected || !pinterestAccount.connected) && (
                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 p-4 rounded-xl text-xs flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Account Connection Required</span>
                    <p className="mt-0.5 text-[11px] text-amber-400/80 leading-normal">
                      Connect both Google and Pinterest accounts in the <strong className="text-white underline">Settings</strong> panel to run the background Chrome scheduler extension.
                    </p>
                  </div>
                </div>
              )}

              {/* Large Image Visual SEO Preview Panel */}
              <div className="relative h-48 bg-[#161618] rounded-xl overflow-hidden border border-[#222] flex items-center justify-center">
                <DbImagePreview id={selectedImage.id} className="w-full h-full object-cover" />
                <div className="absolute top-3 left-3 bg-black/75 backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] font-mono border border-white/10 text-white/90">
                  {selectedImage.name} ({(selectedImage.size / 1024 / 1024).toFixed(2)} MB)
                </div>
                {selectedImage.metadata.isAiGenerated ? (
                  <div className="absolute top-3 right-3 bg-emerald-500/90 text-white backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] font-semibold border border-emerald-400/20 flex items-center gap-1 shadow-md">
                    <CheckCircle className="w-3 h-3" />
                    <span>AI Optimized</span>
                  </div>
                ) : (
                  <div className="absolute top-3 right-3 bg-[#e60023]/90 text-white backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] font-semibold border border-red-400/20 flex items-center gap-1 shadow-md animate-pulse">
                    <AlertCircle className="w-3 h-3" />
                    <span>AI Generation Required</span>
                  </div>
                )}
              </div>

              {/* Gemini AI Copywriter Assist Section */}
              <div className="bg-[#e60023]/5 border border-[#e60023]/20 rounded-xl p-4 space-y-3 relative overflow-hidden">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#e60023]" />
                  <h4 className="text-xs font-bold text-white">Gemini AI Pinterest Assistant</h4>
                </div>
                <p className="text-[10.5px] text-[#888] leading-relaxed">
                  Provide descriptive focus terms and let our Gemini LLM model generate Pinterest-optimized titles, hashtags, description copy, and SEO alt texts instantly.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={aiPrompt}
                    onChange={e => setAiPrompt(e.target.value)}
                    placeholder="e.g. cozy scandinavian living room design, warm beige style"
                    className="flex-1 bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#e60023] font-medium"
                    onKeyDown={e => e.key === 'Enter' && handleAIGeneration()}
                  />
                  <button
                    onClick={handleAIGeneration}
                    disabled={isAiGenerating}
                    id="btn-gemini-generate"
                    className="px-4 py-2 bg-[#e60023] hover:bg-[#ad001a] disabled:bg-[#4d0b13] text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shrink-0 transition"
                  >
                    {isAiGenerating ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    {isAiGenerating ? 'Generating...' : 'AI Generate'}
                  </button>
                </div>
                {aiError && (
                  <p className="text-[10px] text-red-400 font-mono mt-1 flex items-center gap-1">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    {aiError}
                  </p>
                )}
              </div>

              {/* General Form Inputs */}
              <div className="space-y-4 text-left">
                {/* Board Selection */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#888] uppercase mb-1.5 tracking-wider">Pinterest Board</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={selectedImage.metadata.board}
                        onChange={e => handleMetaFieldChange('board', e.target.value)}
                        placeholder="e.g. Design Inspiration"
                        className="flex-1 bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#444]"
                      />
                      <button
                        onClick={() => applyMetaToAll('board')}
                        className="px-2.5 bg-[#1f1f1f] hover:bg-[#2f2f2f] text-[#ccc] border border-[#262626] rounded-lg text-[10px] font-semibold transition"
                        title="Bulk apply board to all uploaded images"
                      >
                        Apply All
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10.5px] font-bold text-[#888] uppercase mb-1.5 tracking-wider">Destination URL</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={selectedImage.metadata.destinationUrl}
                        onChange={e => handleMetaFieldChange('destinationUrl', e.target.value)}
                        placeholder="https://..."
                        className="flex-1 bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#444]"
                      />
                      <button
                        onClick={() => applyMetaToAll('destinationUrl')}
                        className="px-2.5 bg-[#1f1f1f] hover:bg-[#2f2f2f] text-[#ccc] border border-[#262626] rounded-lg text-[10px] font-semibold transition"
                        title="Bulk apply URL to all uploaded images"
                      >
                        Apply All
                      </button>
                    </div>
                  </div>
                </div>

                {/* Title */}
                <div>
                  <div className="flex justify-between text-[10.5px] font-bold text-[#888] uppercase mb-1.5 tracking-wider">
                    <label>Pin Title</label>
                    <span className="font-mono text-[9px]">{selectedImage.metadata.title.length} / 100</span>
                  </div>
                  <input
                    type="text"
                    value={selectedImage.metadata.title}
                    onChange={e => handleMetaFieldChange('title', e.target.value.substring(0, 100))}
                    placeholder="Enter catchy headline"
                    className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#444]"
                  />
                </div>

                {/* Description */}
                <div>
                  <div className="flex justify-between text-[10.5px] font-bold text-[#888] uppercase mb-1.5 tracking-wider">
                    <label>Description (Rich, with hashtags)</label>
                    <span className="font-mono text-[9px]">{selectedImage.metadata.description.length} / 500</span>
                  </div>
                  <textarea
                    rows={4}
                    value={selectedImage.metadata.description}
                    onChange={e => handleMetaFieldChange('description', e.target.value.substring(0, 500))}
                    placeholder="Describe this Pin... Add #hashtags naturally"
                    className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2.5 text-xs text-white focus:outline-none focus:border-[#444] resize-none"
                  />
                </div>

                {/* Alt Text & Tags */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <div className="flex justify-between text-[10.5px] font-bold text-[#888] uppercase mb-1.5 tracking-wider">
                      <label>Alt Text (For Screenreaders)</label>
                      <span className="font-mono text-[9px]">{selectedImage.metadata.altText.length} / 100</span>
                    </div>
                    <input
                      type="text"
                      value={selectedImage.metadata.altText}
                      onChange={e => handleMetaFieldChange('altText', e.target.value.substring(0, 100))}
                      placeholder="Describe visual components..."
                      className="w-full bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#444]"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between text-[10.5px] font-bold text-[#888] uppercase mb-1.5 tracking-wider">
                      <label>Categorization Tags</label>
                      <button
                        onClick={() => applyMetaToAll('tags')}
                        className="text-[9px] text-[#e60023] hover:underline normal-case font-bold"
                      >
                        Apply To All
                      </button>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={tagInput}
                        onChange={e => setTagInput(e.target.value)}
                        placeholder="Add tag and click +"
                        className="flex-1 bg-[#121214] border border-[#222] rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-[#444]"
                        onKeyDown={e => e.key === 'Enter' && addTag()}
                      />
                      <button
                        onClick={addTag}
                        className="px-3 bg-[#1c1c1f] hover:bg-[#2c2c2f] border border-[#333] text-white rounded-lg text-xs font-bold transition"
                      >
                        +
                      </button>
                    </div>

                    {/* Tags Chip display */}
                    <div className="flex flex-wrap gap-1 mt-2.5">
                      {selectedImage.metadata.tags.map(tag => (
                        <span
                          key={tag}
                          className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] bg-[#1a1a1c] text-[#a3a3a3] border border-[#2a2a2c]"
                        >
                          #{tag}
                          <button
                            onClick={() => removeTag(tag)}
                            className="text-[#666] hover:text-[#fff] font-bold"
                          >
                            &times;
                          </button>
                        </span>
                      ))}
                      {selectedImage.metadata.tags.length === 0 && (
                        <span className="text-[10px] text-[#555] italic">No tags added yet.</span>
                      )}
                    </div>
                  </div>
                </div>

              </div>

            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 bg-[#0c0c0e] border border-[#222] rounded-2xl text-center text-[#737373]">
              <AlertCircle className="w-8 h-8 text-[#262626] mb-3" />
              <p className="text-xs font-bold text-[#888]">Editor Suspended</p>
              <p className="text-[10px] text-[#737373] mt-1">Ingest at least one image file on the left hand menu to trigger form editing.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
