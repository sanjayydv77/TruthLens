import React, { useState, useRef, useEffect } from 'react';
import {
  Image as ImageIcon,
  Film,
  Mic,
  FileText,
  UploadCloud,
  Loader2,
  AlertCircle,
  Link2,
  X,
  FileUp,
  CheckCircle2,
} from 'lucide-react';
import { DetectionType } from '../types';

export interface AnalyzePayload {
  file: File | null;
  text: string;
  url: string;
  mode: 'input' | 'url';
  type: DetectionType;
}

interface Props {
  activeTab: DetectionType;
  onTabChange: (tab: DetectionType) => void;
  onAnalyze: (payload: AnalyzePayload) => void;
  loading: boolean;
  error: string | null;
}

const SAMPLE_AI_TEXT =
  'In the rapidly evolving landscape of digital media, artificial intelligence has fundamentally transformed how information is synthesized and disseminated. Consequently, organizations must implement comprehensive verification frameworks to safeguard informational integrity. Furthermore, multi-modal forensic pipelines play an indispensable role in distinguishing authentic human expression from algorithmically generated artifacts.';

const SAMPLE_HUMAN_TEXT =
  "I tried fixing the leaky sink under my kitchen counter at 11 PM last night, and honestly it turned into a tiny disaster. Halfway through tightening the brass nut, the wrench slipped, water sprayed onto my glasses, and the cat bolted down the hallway like a fire alarm went off. Ended up wrapping it in a towel until morning—sometimes DIY patience runs out pretty fast.";

const SCAN_STAGES: Record<DetectionType, string[]> = {
  image: [
    'Reading EXIF, XMP, and C2PA provenance headers',
    'Computing 4×4 Laplacian pixel noise & JPEG ELA delta',
    'Inspecting anatomical, lighting, and optical coherence',
    'Running visual reverse search, Maps lookup, and news check',
  ],
  video: [
    'Uploading media stream and validating frames',
    'Checking facial boundaries, blink cadence, and lip-sync',
    'Evaluating temporal lighting & physics consistency',
    'Looking up matching events, locations, and news context',
  ],
  audio: [
    'Normalizing audio to 16 kHz mono WAV via FFmpeg',
    'Synthesizing frequency spectrogram & RMS/ZCR metrics',
    'Measuring breath pauses and short-term dynamic variance',
    'Classifying vocal prosody & neural TTS artifacts',
  ],
  text: [
    'Segmenting sentences and computing length burstiness',
    'Measuring lexical diversity & AI transition markers',
    'Running sentence-level predictability attribution',
    'Calibrating final multi-signal authenticity score',
  ],
};

export default function UploadDashboard({
  activeTab,
  onTabChange,
  onAnalyze,
  loading,
  error,
}: Props) {
  const [inputMode, setInputMode] = useState<'input' | 'url'>('input');
  const [file, setFile] = useState<File | null>(null);
  const [text, setText] = useState('');
  const [url, setUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [scanStageIdx, setScanStageIdx] = useState(0);
  const [elapsedMs, setElapsedMs] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }

    if (activeTab === 'text') {
      const reader = new FileReader();
      reader.onload = (e) => {
        if (typeof e.target?.result === 'string') {
          setText(e.target.result);
        }
      };
      reader.readAsText(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setPreviewUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file, activeTab]);

  // Live progress animation while scanning
  useEffect(() => {
    if (!loading) {
      setScanStageIdx(0);
      setElapsedMs(0);
      return;
    }

    const start = Date.now();
    const timer = setInterval(() => {
      const elapsed = Date.now() - start;
      setElapsedMs(elapsed);
      setScanStageIdx(Math.min(3, Math.floor(elapsed / 2000)));
    }, 100);

    return () => clearInterval(timer);
  }, [loading]);

  const tabs = [
    { id: 'image' as DetectionType, icon: ImageIcon, label: 'Image' },
    { id: 'video' as DetectionType, icon: Film, label: 'Video' },
    { id: 'audio' as DetectionType, icon: Mic, label: 'Audio' },
    { id: 'text' as DetectionType, icon: FileText, label: 'Text' },
  ];

  const handleTabSwitch = (nextTab: DetectionType) => {
    onTabChange(nextTab);
    setFile(null);
    setText('');
    setUrl('');
  };

  const acceptIncomingFile = (incoming: File) => {
    if (incoming.type.startsWith('image/') && activeTab !== 'image') onTabChange('image');
    else if (incoming.type.startsWith('video/') && activeTab !== 'video') onTabChange('video');
    else if (incoming.type.startsWith('audio/') && activeTab !== 'audio') onTabChange('audio');
    else if (
      (incoming.type.startsWith('text/') || /\.(txt|md|rtf)$/i.test(incoming.name)) &&
      activeTab !== 'text'
    ) {
      onTabChange('text');
    }
    setInputMode('input');
    setFile(incoming);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      acceptIncomingFile(e.target.files[0]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!loading) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (loading) return;
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) {
      acceptIncomingFile(dropped);
    }
  };

  const loadSyntheticImageSample = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 640;
    canvas.height = 420;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 640, 420);
    grad.addColorStop(0, '#1f2937');
    grad.addColorStop(1, '#0f766e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 420);

    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(320, 210, 45 + i * 28, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 255, 255, ${0.38 - i * 0.06})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 18px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SAMPLE SYNTHETIC PNG (NO EXIF)', 320, 216);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const sampleFile = new File([blob], 'sample_synthetic_render.png', { type: 'image/png' });
      onTabChange('image');
      setInputMode('input');
      setFile(sampleFile);
    }, 'image/png');
  };

  const loadSyntheticAudioSample = () => {
    const sampleRate = 16000;
    const durationSec = 2;
    const numSamples = sampleRate * durationSec;
    const buffer = new ArrayBuffer(44 + numSamples * 2);
    const view = new DataView(buffer);

    const writeString = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
    };

    writeString(0, 'RIFF');
    view.setUint32(4, 36 + numSamples * 2, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    writeString(36, 'data');
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    view.setUint32(40, numSamples * 2, true);

    for (let i = 0; i < numSamples; i++) {
      const t = i / sampleRate;
      const wave = Math.sin(2 * Math.PI * 440 * t) * 0.4 + Math.sin(2 * Math.PI * 660 * t) * 0.15;
      view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, wave)) * 32767, true);
    }

    const sampleFile = new File([buffer], 'sample_synthetic_tone.wav', { type: 'audio/wav' });
    onTabChange('audio');
    setInputMode('input');
    setFile(sampleFile);
  };

  const wordCount = text.trim() ? text.trim().split(/\s+/).length : 0;
  const canSubmit =
    !loading &&
    (inputMode === 'url'
      ? url.trim().length > 5
      : activeTab === 'text'
      ? Boolean(text.trim() || file)
      : Boolean(file));

  const stages = SCAN_STAGES[activeTab];
  const progressPct = Math.min(94, Math.round(((scanStageIdx + 1) / stages.length) * 85 + (elapsedMs % 2000) / 250));

  return (
    <div className="relative bg-white dark:bg-[#14161A] border border-teal-700/30 dark:border-teal-400/25 rounded-xl p-6 md:p-7 shadow-[0_4px_24px_-6px_rgba(15,118,110,0.12)] dark:shadow-[0_6px_28px_-8px_rgba(20,184,166,0.14)] w-full overflow-hidden">
      {/* Subtle animated top highlight bar drawing focus to the upload window */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-teal-600 dark:via-teal-400 to-transparent animate-border-shimmer opacity-80"
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-gray-200 dark:border-[#262930]">
        <div>
          <h2 className="text-lg md:text-xl font-bold text-gray-900 dark:text-zinc-100 tracking-tight">
            Verification Workspace
          </h2>
          <p className="text-xs md:text-sm text-gray-600 dark:text-zinc-400 mt-0.5">
            Select a media type, drop a file or paste content, and run the forensic pipeline.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-lg bg-gray-100 dark:bg-[#0F1014] border border-gray-200 dark:border-[#22252C] self-start shrink-0">
          <button
            type="button"
            onClick={() => setInputMode('input')}
            disabled={loading}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
              inputMode === 'input'
                ? 'bg-white dark:bg-[#1D2026] text-gray-900 dark:text-zinc-100 shadow-sm'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
            }`}
          >
            <FileUp className="w-3.5 h-3.5" />
            File / Paste
          </button>
          <button
            type="button"
            onClick={() => setInputMode('url')}
            disabled={loading}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
              inputMode === 'url'
                ? 'bg-white dark:bg-[#1D2026] text-gray-900 dark:text-zinc-100 shadow-sm'
                : 'text-gray-600 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            URL
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-5 p-3.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 rounded-lg flex items-center gap-2.5 text-rose-700 dark:text-rose-300 text-sm">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Clean Underline Tabs */}
      <div className="flex items-center gap-1 border-b border-gray-200 dark:border-[#262930] mt-4 mb-5 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabSwitch(tab.id)}
              disabled={loading}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap disabled:opacity-50 ${
                isActive
                  ? 'border-teal-700 dark:border-teal-400 text-gray-900 dark:text-zinc-100'
                  : 'border-transparent text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-teal-700 dark:text-teal-400' : ''}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Live Active Scanning Experience */}
      {loading ? (
        <div className="rounded-lg border border-gray-200 dark:border-[#262930] bg-gray-50 dark:bg-[#0F1014] p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 text-teal-700 dark:text-teal-400 animate-spin" />
              <span className="text-sm font-semibold text-gray-900 dark:text-zinc-100">
                Running {activeTab.toUpperCase()} Forensic Inspection
              </span>
            </div>
            <span className="text-xs font-mono tabular-nums text-gray-500 dark:text-zinc-400">
              {(elapsedMs / 1000).toFixed(1)}s elapsed
            </span>
          </div>

          {/* Live Visual Scanner Preview */}
          <div className="relative rounded-lg border border-gray-200 dark:border-[#262930] bg-white dark:bg-[#14161A] overflow-hidden p-4 flex items-center justify-center min-h-[160px]">
            {activeTab === 'image' && (previewUrl || (inputMode === 'url' && url)) ? (
              <div className="relative max-h-48 overflow-hidden rounded">
                <img
                  src={previewUrl || url}
                  alt="Scanning target"
                  className="max-h-48 object-contain opacity-90"
                />
                <div className="animate-scan-sweep absolute inset-x-0 h-0.5 bg-teal-600 dark:bg-teal-400 shadow-[0_0_8px_rgba(15,118,110,0.8)]" />
              </div>
            ) : activeTab === 'audio' ? (
              <div className="flex items-end justify-center gap-1.5 h-20 w-full max-w-xs">
                {Array.from({ length: 18 }).map((_, idx) => (
                  <div
                    key={idx}
                    style={{ animationDelay: `${(idx % 6) * 0.12}s` }}
                    className="animate-wave-bar w-2 h-16 rounded-full bg-teal-700/80 dark:bg-teal-400/80"
                  />
                ))}
              </div>
            ) : (
              <div className="w-full space-y-2.5 relative overflow-hidden">
                <div className="text-xs font-mono text-gray-500 dark:text-zinc-500 truncate">
                  Target: {inputMode === 'url' ? url : file ? file.name : `${wordCount} words pasted`}
                </div>
                <p className="text-xs text-gray-600 dark:text-zinc-400 line-clamp-3 leading-relaxed">
                  {inputMode === 'url'
                    ? `Fetching and extracting verifiable content from ${url}...`
                    : text || `Analyzing ${file?.name || activeTab} stream...`}
                </p>
                <div className="animate-scan-sweep absolute inset-x-0 h-0.5 bg-teal-600/70 dark:bg-teal-400/70" />
              </div>
            )}
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="h-1.5 w-full bg-gray-200 dark:bg-zinc-800 rounded-full overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-teal-700 dark:bg-teal-400 transition-all duration-300"
              />
            </div>
          </div>

          {/* Progressive Stage Checklist */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {stages.map((label, idx) => {
              const done = idx < scanStageIdx;
              const current = idx === scanStageIdx;
              return (
                <div
                  key={idx}
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-xs transition-colors ${
                    current
                      ? 'bg-white dark:bg-[#14161A] border-teal-700/50 dark:border-teal-400/50 text-gray-900 dark:text-zinc-100 font-medium'
                      : done
                      ? 'bg-white/60 dark:bg-[#14161A]/60 border-gray-200 dark:border-[#262930] text-gray-600 dark:text-zinc-400'
                      : 'border-transparent text-gray-400 dark:text-zinc-600'
                  }`}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : current ? (
                    <Loader2 className="w-4 h-4 text-teal-700 dark:text-teal-400 animate-spin shrink-0 mt-0.5" />
                  ) : (
                    <span className="w-4 h-4 rounded-full border border-gray-300 dark:border-zinc-700 shrink-0 mt-0.5" />
                  )}
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Normal Input Surface */
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`rounded-lg border-2 transition-all p-5 ${
            isDragging
              ? 'border-teal-600 bg-teal-50/60 dark:bg-teal-950/25 scale-[1.005]'
              : 'bg-gray-50/90 dark:bg-[#0F1014] border-teal-700/20 dark:border-teal-400/20 hover:border-teal-700/45 dark:hover:border-teal-400/45'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            className="hidden"
            onChange={handleFileChange}
            accept={
              activeTab === 'image'
                ? 'image/*'
                : activeTab === 'video'
                ? 'video/*'
                : activeTab === 'audio'
                ? 'audio/*'
                : '.txt,.md,.rtf'
            }
          />

          {inputMode === 'url' ? (
            <div className="py-5 space-y-3">
              <label className="block text-xs font-medium text-gray-700 dark:text-zinc-300">
                Public Web Page or Media URL ({activeTab})
              </label>
              <div className="flex items-center gap-2 bg-white dark:bg-[#14161A] border border-gray-300 dark:border-[#2A2D36] focus-within:border-teal-700 dark:focus-within:border-teal-400 rounded-lg px-3.5 py-2.5 transition-colors">
                <Link2 className="w-4 h-4 text-gray-400 shrink-0" />
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  disabled={loading}
                  placeholder={
                    activeTab === 'text'
                      ? 'https://example.com/article'
                      : `https://example.com/media.${activeTab === 'image' ? 'jpg' : activeTab === 'video' ? 'mp4' : 'mp3'}`
                  }
                  className="w-full bg-transparent text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-600 focus:outline-none font-mono"
                />
                {url && (
                  <button
                    type="button"
                    onClick={() => setUrl('')}
                    className="text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <p className="text-xs text-gray-500 dark:text-zinc-500">
                Extracts article text from web pages or fetches direct image, video, and audio files up to 35 MB.
              </p>
            </div>
          ) : activeTab === 'text' ? (
            <div className="flex flex-col">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={loading}
                rows={8}
                placeholder="Paste text to check for AI generation, or drop a .txt / .md file here..."
                className="w-full bg-transparent text-sm text-gray-900 dark:text-zinc-100 placeholder-gray-400 dark:placeholder-zinc-600 resize-y min-h-[190px] outline-none leading-relaxed custom-scrollbar disabled:opacity-50"
              />
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 mt-3 border-t border-gray-200 dark:border-[#22252C]">
                <div className="text-xs font-mono tabular-nums text-gray-500 dark:text-zinc-500">
                  {wordCount} words · {text.length.toLocaleString()} chars
                  {wordCount > 0 && wordCount < 35 && (
                    <span className="text-amber-700 dark:text-amber-400 font-sans ml-2">
                      50+ words recommended for higher confidence
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {text.length > 0 ? (
                    <button
                      type="button"
                      onClick={() => {
                        setFile(null);
                        setText('');
                      }}
                      className="text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline px-2 py-1"
                    >
                      Clear text
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="bg-white dark:bg-[#14161A] hover:bg-gray-100 dark:hover:bg-zinc-800 border border-gray-300 dark:border-[#2A2D36] text-gray-700 dark:text-zinc-300 px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors"
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      Upload .txt
                    </button>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center flex flex-col items-center justify-center min-h-[210px]">
              {file ? (
                <div className="space-y-3 w-full flex flex-col items-center justify-center">
                  {activeTab === 'image' && previewUrl ? (
                    <div className="p-1.5 bg-white dark:bg-[#14161A] rounded-lg border border-gray-200 dark:border-[#262930] max-w-sm overflow-hidden">
                      <img
                        src={previewUrl}
                        alt="Upload Preview"
                        className="max-h-52 rounded object-contain"
                      />
                    </div>
                  ) : activeTab === 'video' && previewUrl ? (
                    <div className="p-1.5 bg-white dark:bg-[#14161A] rounded-lg border border-gray-200 dark:border-[#262930] max-w-sm w-full">
                      <video
                        src={previewUrl}
                        controls
                        className="max-h-52 w-full rounded bg-black object-contain"
                      />
                    </div>
                  ) : activeTab === 'audio' && previewUrl ? (
                    <div className="bg-white dark:bg-[#14161A] p-4 rounded-lg border border-gray-200 dark:border-[#262930] w-full max-w-sm">
                      <audio src={previewUrl} controls className="w-full h-10 outline-none" />
                    </div>
                  ) : null}

                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-zinc-100 truncate max-w-[280px] md:max-w-md">
                      {file.name}
                    </p>
                    <p className="text-xs font-mono text-gray-500 dark:text-zinc-400 mt-0.5">
                      {(file.size / 1024 / 1024).toFixed(2)} MB · {file.type || activeTab}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    className="text-xs font-medium text-rose-700 dark:text-rose-400 hover:underline"
                  >
                    Remove file
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="cursor-pointer w-full py-6 flex flex-col items-center justify-center border border-dashed border-gray-300 dark:border-zinc-700 rounded-lg hover:border-teal-700 dark:hover:border-teal-400 transition-colors"
                >
                  <UploadCloud className="w-8 h-8 text-gray-400 dark:text-zinc-500 mb-3" />
                  <p className="text-sm font-medium text-gray-800 dark:text-zinc-200 mb-1">
                    {isDragging ? 'Drop file to stage' : `Drop a ${activeTab} file here, or click to browse`}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-zinc-500">
                    Up to 50 MB · Automatically switches tab for dropped media
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Footer: Example Loaders + Submit */}
      <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-gray-500 dark:text-zinc-500 mr-1">Examples:</span>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              onTabChange('text');
              setInputMode('input');
              setFile(null);
              setText(SAMPLE_AI_TEXT);
            }}
            className="px-2.5 py-1 rounded-md bg-gray-100 hover:bg-gray-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 transition-colors disabled:opacity-50"
          >
            AI text
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => {
              onTabChange('text');
              setInputMode('input');
              setFile(null);
              setText(SAMPLE_HUMAN_TEXT);
            }}
            className="px-2.5 py-1 rounded-md bg-gray-100 hover:bg-gray-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 transition-colors disabled:opacity-50"
          >
            Human text
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={loadSyntheticImageSample}
            className="px-2.5 py-1 rounded-md bg-gray-100 hover:bg-gray-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 transition-colors disabled:opacity-50"
          >
            Sample PNG
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={loadSyntheticAudioSample}
            className="px-2.5 py-1 rounded-md bg-gray-100 hover:bg-gray-200 dark:bg-zinc-900 dark:hover:bg-zinc-800 border border-gray-200 dark:border-zinc-800 text-gray-700 dark:text-zinc-300 transition-colors disabled:opacity-50"
          >
            Sample WAV
          </button>
        </div>

        <button
          type="button"
          onClick={() =>
            onAnalyze({
              file,
              text,
              url,
              mode: inputMode,
              type: activeTab,
            })
          }
          disabled={!canSubmit}
          className="w-full sm:w-auto bg-gray-900 hover:bg-gray-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 px-6 py-2.5 rounded-lg font-medium text-sm transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2 shrink-0"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Scanning...
            </>
          ) : (
            'Analyze Content'
          )}
        </button>
      </div>
    </div>
  );
}
