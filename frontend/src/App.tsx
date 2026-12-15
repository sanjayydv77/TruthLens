import { useEffect, useState } from 'react';
import { Sun, Moon, FileSearch, Camera, Activity, Globe2 } from 'lucide-react';
import UploadDashboard, { AnalyzePayload } from './components/UploadDashboard';
import TelemetrySidebar from './components/TelemetrySidebar';
import ResultsDashboard from './components/ResultsDashboard';
import UserProfile from './components/UserProfile';
import WelcomeScreen from './components/WelcomeScreen';
import {
  VerificationResponse,
  DetectionType,
  ScanHistoryItem,
  BackendHealth,
} from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<DetectionType>('image');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VerificationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('truth_lens_theme');
    return saved === 'light' ? 'light' : 'dark';
  });

  const [history, setHistory] = useState<ScanHistoryItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('truth_lens_history') || '[]');
    } catch {
      return [];
    }
  });
  const [health, setHealth] = useState<BackendHealth>({
    status: 'offline',
    latencyMs: null,
  });

  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000';

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('truth_lens_theme', theme);
  }, [theme]);

  const checkHealth = async () => {
    const start = performance.now();
    try {
      const res = await fetch(`${apiBaseUrl}/health`);
      if (!res.ok) throw new Error('Health check failed');
      const data = await res.json();
      setHealth({
        status: data.status === 'ok' ? 'ok' : 'offline',
        latencyMs: Math.round(performance.now() - start),
        model: data.model,
        uptimeSeconds: data.uptime_seconds,
        apiKeysConfigured: data.api_keys_configured,
      });
    } catch {
      setHealth({ status: 'offline', latencyMs: null });
    }
  };

  useEffect(() => {
    checkHealth();
  }, []);

  const persistHistory = (next: ScanHistoryItem[]) => {
    setHistory(next);
    try {
      localStorage.setItem('truth_lens_history', JSON.stringify(next));
    } catch {
      const trimmed = next.slice(0, 15).map((item) => ({ ...item, result: undefined }));
      localStorage.setItem('truth_lens_history', JSON.stringify(trimmed));
    }
  };

  const handleAnalyze = async (payload: AnalyzePayload) => {
    setLoading(true);
    setError(null);
    setResult(null);
    const startedAt = performance.now();

    try {
      let response: Response;

      if (payload.mode === 'url') {
        response = await fetch(`${apiBaseUrl}/verify/url`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: payload.url.trim(), detection_type: payload.type }),
        });
      } else if (payload.type === 'text' && !payload.file) {
        response = await fetch(`${apiBaseUrl}/verify/text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: payload.text }),
        });
      } else {
        if (!payload.file) throw new Error('Please select or drop a file to analyze.');
        const formData = new FormData();
        formData.append('file', payload.file);
        formData.append('detection_type', payload.type);

        response = await fetch(`${apiBaseUrl}/verify/upload`, {
          method: 'POST',
          body: formData,
        });
      }

      if (!response.ok) {
        const errBody = await response.json().catch(() => null);
        throw new Error(errBody?.error || `Server Error: ${response.status} - Could not process media.`);
      }

      const data: VerificationResponse = await response.json();
      const durationMs = Math.round(performance.now() - startedAt);
      const enriched: VerificationResponse = { ...data, scan_duration_ms: durationMs };
      setResult(enriched);

      const label =
        payload.mode === 'url'
          ? payload.url.replace(/^https?:\/\//, '').slice(0, 36)
          : payload.file
          ? payload.file.name
          : payload.text.trim().slice(0, 32) + '...';

      const compactResult: VerificationResponse = {
        ...enriched,
        heatmap_data: null,
      };

      const historyItem: ScanHistoryItem = {
        id: Date.now(),
        filename: label,
        type: (data.metadata?.detection_type as DetectionType) || payload.type,
        date: new Date().toISOString(),
        verdict: data.verdict,
        score: data.trust_score,
        result: compactResult,
      };

      persistHistory([historyItem, ...history].slice(0, 30));
    } catch (err: any) {
      setError(err.message || 'Unable to connect to the TruthLens backend.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FB] dark:bg-[#0D0E11] text-gray-900 dark:text-zinc-100 font-sans transition-colors">
      <WelcomeScreen />

      {/* Clean Company Header with Full-Width Green Heartbeat Lifeline */}
      <header className="border-b border-gray-200 dark:border-[#262930] bg-white/95 dark:bg-[#14161A]/95 backdrop-blur-sm sticky top-0 z-[100] relative overflow-hidden">
        {/* Full-width Left-to-Right Green ECG Heartbeat Lifeline */}
        <svg
          viewBox="0 0 1200 40"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="absolute inset-0 w-full h-full pointer-events-none"
        >
          {health.status === 'ok' ? (
            <>
              <polyline
                points="0,20 150,20 175,20 185,12 195,28 205,5 215,34 225,16 235,20 420,20 445,20 455,11 465,29 475,4 485,35 495,15 505,20 710,20 735,20 745,12 755,28 765,5 775,34 785,16 795,20 980,20 1005,20 1015,11 1025,29 1035,4 1045,35 1055,15 1065,20 1200,20"
                fill="none"
                stroke="rgba(16,185,129,0.20)"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <polyline
                points="0,20 150,20 175,20 185,12 195,28 205,5 215,34 225,16 235,20 420,20 445,20 455,11 465,29 475,4 485,35 495,15 505,20 710,20 735,20 745,12 755,28 765,5 775,34 785,16 795,20 980,20 1005,20 1015,11 1025,29 1035,4 1045,35 1055,15 1065,20 1200,20"
                fill="none"
                stroke="#10B981"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="animate-ecg-line"
              />
            </>
          ) : (
            <line
              x1="0"
              y1="20"
              x2="1200"
              y2="20"
              stroke="rgba(244,63,94,0.35)"
              strokeWidth="1.5"
              strokeDasharray="6 6"
            />
          )}
        </svg>

        <div className="max-w-6xl mx-auto px-4 md:px-6 h-14 flex items-center justify-between relative z-10">
          <button
            type="button"
            onClick={() => setResult(null)}
            className="flex items-center gap-2.5 text-left bg-white/85 dark:bg-[#14161A]/85 px-2.5 py-1 rounded-lg backdrop-blur-sm"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-6 h-6 text-teal-700 dark:text-teal-400"
              stroke="currentColor"
              strokeWidth="2"
            >
              <circle cx="12" cy="12" r="9" />
              <circle cx="12" cy="12" r="3" fill="currentColor" />
            </svg>
            <span className="text-base font-bold tracking-tight text-gray-900 dark:text-zinc-100">
              TruthLens
            </span>
          </button>

          <div className="flex items-center gap-2.5">
            <div className="hidden sm:flex items-center gap-2 text-xs px-2.5 py-1 rounded-md bg-white/95 dark:bg-[#0F1014]/95 border border-gray-200 dark:border-[#22252C] text-gray-700 dark:text-zinc-300 shadow-xs">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  health.status === 'ok' ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                }`}
              />
              <span className="font-medium">
                {health.status === 'ok' ? 'API Operational' : 'API Offline'}
              </span>
              {health.latencyMs !== null && (
                <span className="font-mono text-gray-400 dark:text-zinc-500 border-l border-gray-300 dark:border-zinc-700 pl-2">
                  {health.latencyMs}ms
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              aria-label="Toggle color theme"
              title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="w-9 h-9 rounded-lg border border-gray-200 dark:border-[#262930] bg-white dark:bg-[#14161A] flex items-center justify-center text-gray-600 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <UserProfile
              history={history}
              onClearHistory={() => persistHistory([])}
              onSelectHistoryItem={(item) => {
                if (item.result) setResult(item.result);
              }}
            />
          </div>
        </div>
      </header>

      {/* Editorial Hero Strip (shown on home workspace) */}
      {!result && (
        <section className="relative border-b border-gray-200 dark:border-[#262930] overflow-hidden bg-[#ECEFF3] dark:bg-[#111318]">
          <img
            src="/hero-lens.jpg"
            alt=""
            aria-hidden="true"
            loading="eager"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover object-right opacity-85 dark:opacity-25 pointer-events-none select-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#F8F9FB] via-[#F8F9FB]/92 to-transparent dark:from-[#0D0E11] dark:via-[#0D0E11]/90 dark:to-[#0D0E11]/40 pointer-events-none" />

          <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 md:py-10 relative z-10">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-medium text-teal-800 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/50 border border-teal-200/80 dark:border-teal-900/60 px-2.5 py-1 rounded-md mb-3">
                Digital Media &amp; Content Forensics
              </div>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-gray-900 dark:text-zinc-100 tracking-tight leading-tight">
                Verify authenticity across images, video, audio, and text.
              </h1>
              <p className="text-sm md:text-base text-gray-600 dark:text-zinc-400 mt-3 leading-relaxed">
                Combines EXIF provenance, Error Level Analysis, sentence-level stylometry, and acoustic signal inspection with live reverse search, Google Maps location, and news verification.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-4 md:px-6 py-7 space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 w-full space-y-5">
            {!result ? (
              <>
                <UploadDashboard
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  onAnalyze={handleAnalyze}
                  loading={loading}
                  error={error}
                />

                {/* Calibration Scale & Supported Format Matrix (balances left column with sidebar) */}
                <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-zinc-300">
                      Calibrated Confidence Thresholds
                    </h3>
                    <span className="text-[11px] font-mono text-gray-500 dark:text-zinc-500">
                      Multi-Signal Fusion
                    </span>
                  </div>

                  {/* Visual 3-zone scale bar */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-lg p-3 bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/50">
                      <div className="flex items-center justify-between font-mono font-semibold text-emerald-700 dark:text-emerald-400 mb-1">
                        <span>0–35%</span>
                        <span>Real</span>
                      </div>
                      <p className="text-[11px] text-gray-600 dark:text-zinc-400 leading-snug">
                        Natural variance, intact camera optics, or human prosody.
                      </p>
                    </div>

                    <div className="rounded-lg p-3 bg-amber-50/80 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-900/50">
                      <div className="flex items-center justify-between font-mono font-semibold text-amber-700 dark:text-amber-400 mb-1">
                        <span>36–65%</span>
                        <span>Mixed</span>
                      </div>
                      <p className="text-[11px] text-gray-600 dark:text-zinc-400 leading-snug">
                        Social compression, stripped EXIF, or studio polish.
                      </p>
                    </div>

                    <div className="rounded-lg p-3 bg-rose-50/80 dark:bg-rose-950/25 border border-rose-200/80 dark:border-rose-900/50">
                      <div className="flex items-center justify-between font-mono font-semibold text-rose-700 dark:text-rose-400 mb-1">
                        <span>66–100%</span>
                        <span>AI</span>
                      </div>
                      <p className="text-[11px] text-gray-600 dark:text-zinc-400 leading-snug">
                        Synthetic artifacts, AI metadata, or uniform LLM cadence.
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-200 dark:border-[#262930] flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500 dark:text-zinc-400">
                    <span>Supported: JPG, PNG, WEBP, MP4, WEBM, MP3, WAV, TXT, URL</span>
                    <span className="font-mono">Max Upload: 50 MB · Text: 15,000 chars</span>
                  </div>
                </div>
              </>
            ) : (
              <ResultsDashboard result={result} onReset={() => setResult(null)} />
            )}
          </div>

          <div className="lg:col-span-4 w-full lg:sticky lg:top-20">
            <TelemetrySidebar
              activeTab={activeTab}
              health={health}
              onRefreshHealth={checkHealth}
              history={history}
              onSelectHistoryItem={(item) => {
                if (item.result) setResult(item.result);
              }}
            />
          </div>
        </div>

        {/* Capabilities Strip on Home Screen */}
        {!result && (
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            {[
              {
                icon: FileSearch,
                title: 'Sentence-Level Text Check',
                desc: 'Measures burstiness, lexical diversity, and highlights AI-written sentences individually.',
              },
              {
                icon: Camera,
                title: 'Image Provenance & ELA',
                desc: 'Inspects EXIF/XMP/C2PA manifests, 4×4 spatial noise variance, and JPEG recompression delta.',
              },
              {
                icon: Activity,
                title: 'Acoustic Voice Forensics',
                desc: 'Generates frequency spectrograms and analyzes RMS dynamic variance, ZCR, and breath pauses.',
              },
              {
                icon: Globe2,
                title: 'Live Reverse Context',
                desc: 'Identifies landmarks, public events, GPS locations on Google Maps, and related news coverage.',
              },
            ].map((card, idx) => {
              const Icon = card.icon;
              return (
                <div
                  key={idx}
                  className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-4 shadow-sm"
                >
                  <div className="w-8 h-8 rounded-lg bg-gray-100 dark:bg-[#0F1014] border border-gray-200 dark:border-[#22252C] flex items-center justify-center mb-3">
                    <Icon className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-gray-900 dark:text-zinc-100 mb-1">
                    {card.title}
                  </h3>
                  <p className="text-xs text-gray-600 dark:text-zinc-400 leading-relaxed">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </section>
        )}
      </main>

      {/* Footer with Developer Intro (Sanjay Yadav) & Optical Aperture Backdrop */}
      <footer className="relative overflow-hidden border-t border-gray-200 dark:border-[#262930] bg-[#ECEFF3] dark:bg-[#111318] mt-12">
        <img
          src="/footer-aperture.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover object-right opacity-75 dark:opacity-20 pointer-events-none select-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#FFFFFF]/95 via-[#FFFFFF]/88 to-[#FFFFFF]/55 dark:from-[#14161A]/95 dark:via-[#14161A]/88 dark:to-[#14161A]/65 pointer-events-none" />

        <div className="max-w-6xl mx-auto px-4 md:px-6 py-8 space-y-6 relative z-10">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="w-12 h-12 rounded-xl bg-teal-700 dark:bg-teal-600 text-white font-bold text-base flex items-center justify-center shrink-0 tracking-tight">
                SY
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-bold text-gray-900 dark:text-zinc-100">
                    Sanjay Yadav
                  </h4>
                  <span className="text-xs font-medium px-2 py-0.5 rounded-md bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-300 border border-teal-200/80 dark:border-teal-900/60">
                    Development Lead · MERN &amp; AI Developer
                  </span>
                </div>
                <p className="text-xs md:text-sm text-gray-600 dark:text-zinc-400 leading-relaxed">
                  B.Tech. CSE (2023–27) at AITR, Indore (RGPV Bhopal). Building scalable React, TypeScript, and Node.js applications with a focus on performance, clean UI/UX, and practical AI verification systems.
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[11px] text-gray-600 dark:text-zinc-400">
                  <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-[#0F1014] border border-gray-200 dark:border-[#22252C]">
                    National Finalist · India Innovates 2026
                  </span>
                  <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-[#0F1014] border border-gray-200 dark:border-[#22252C]">
                    State Finalist · Ujjain Mahakumbh Hackathon 2025
                  </span>
                  <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-[#0F1014] border border-gray-200 dark:border-[#22252C]">
                    Best UI/UX · PRAYATNA 3.0
                  </span>
                  <span className="px-2 py-0.5 rounded bg-gray-100 dark:bg-[#0F1014] border border-gray-200 dark:border-[#22252C]">
                    Oracle OCI 2025 AI Associate
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-3 shrink-0">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <a
                  href="https://github.com/sanjuydv77"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#262930] hover:border-teal-700 dark:hover:border-teal-400 text-gray-700 dark:text-zinc-300 font-medium transition-colors"
                >
                  GitHub
                </a>
                <a
                  href="https://www.linkedin.com/in/sanjuydv7"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#262930] hover:border-teal-700 dark:hover:border-teal-400 text-gray-700 dark:text-zinc-300 font-medium transition-colors"
                >
                  LinkedIn
                </a>
                <a
                  href="mailto:sanjuydv5357@gmail.com"
                  className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-[#262930] hover:border-teal-700 dark:hover:border-teal-400 text-gray-700 dark:text-zinc-300 font-medium transition-colors"
                >
                  Email
                </a>
              </div>
              <div className="text-[11px] font-mono text-gray-500 dark:text-zinc-500">
                React · TypeScript · Node.js · Express · Tailwind · Gemini
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200 dark:border-[#262930] flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500 dark:text-zinc-500">
            <span>TruthLens — Deepfake &amp; AI-Generated Content Verification Platform</span>
            <span className="font-mono">© {new Date().getFullYear()} Sanjay Yadav · Indore, India</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
