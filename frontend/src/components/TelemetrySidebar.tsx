import { Check, RefreshCw, AlertTriangle, ShieldCheck, HelpCircle, Server } from 'lucide-react';
import { BackendHealth, DetectionType, ScanHistoryItem } from '../types';

interface Props {
  activeTab: DetectionType;
  health: BackendHealth;
  onRefreshHealth: () => void;
  history: ScanHistoryItem[];
  onSelectHistoryItem: (item: ScanHistoryItem) => void;
}

const PIPELINES: Record<DetectionType, { title: string; steps: string[] }> = {
  image: {
    title: 'Image Inspection Pipeline',
    steps: [
      'EXIF, XMP, and C2PA provenance metadata parsing',
      'Spatial Laplacian noise & 4×4 grid uniformity check',
      'JPEG Error Level Analysis (ELA) compression delta',
      'Visual artifact inspection & web context grounding',
    ],
  },
  video: {
    title: 'Video Inspection Pipeline',
    steps: [
      'Facial boundary & temporal coherence scan',
      'Blink cadence & ocular reflection consistency',
      'Audio-visual lip synchronization check',
      'Motion physics & web context lookup',
    ],
  },
  audio: {
    title: 'Audio Inspection Pipeline',
    steps: [
      '16 kHz mono WAV normalization via FFmpeg',
      'Frequency spectrogram generation',
      'Short-term RMS variance, ZCR & breath-pause metrics',
      'Synthetic TTS & vocoder artifact classification',
    ],
  },
  text: {
    title: 'Text Inspection Pipeline',
    steps: [
      'Sentence-length burstiness (CV) measurement',
      'Windowed lexical diversity (TTR) & cliché scan',
      'Sentence-by-sentence AI attribution scoring',
      'Multi-signal calibrated verdict',
    ],
  },
};

export default function TelemetrySidebar({
  activeTab,
  health,
  onRefreshHealth,
  history,
  onSelectHistoryItem,
}: Props) {
  const totalScans = history.length;
  const aiCount = history.filter((h) => h.verdict === 'AI').length;
  const realCount = history.filter((h) => h.verdict === 'Real').length;
  const modCount = history.filter((h) => h.verdict === 'Moderate').length;
  const pipeline = PIPELINES[activeTab];

  return (
    <aside className="w-full flex flex-col gap-4">
      {/* Service Status */}
      <section className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-gray-500 dark:text-zinc-400" />
            <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-zinc-300">
              System Status
            </h3>
          </div>
          <button
            onClick={onRefreshHealth}
            title="Refresh backend status"
            className="p-1.5 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 dark:text-zinc-400 dark:hover:text-zinc-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] rounded-lg p-3">
            <dt className="text-gray-500 dark:text-zinc-500 mb-1">API</dt>
            <dd className="flex items-center gap-1.5 font-medium">
              <span
                className={`w-2 h-2 rounded-full ${
                  health.status === 'ok' ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-rose-600 dark:bg-rose-400'
                }`}
              />
              <span className={health.status === 'ok' ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-700 dark:text-rose-400'}>
                {health.status === 'ok' ? 'Operational' : 'Offline'}
              </span>
            </dd>
          </div>

          <div className="bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] rounded-lg p-3">
            <dt className="text-gray-500 dark:text-zinc-500 mb-1">Latency</dt>
            <dd className="font-mono font-medium tabular-nums text-gray-900 dark:text-zinc-100">
              {health.latencyMs !== null ? `${health.latencyMs} ms` : '—'}
            </dd>
          </div>

          <div className="bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] rounded-lg p-3 col-span-2 flex items-center justify-between">
            <div>
              <dt className="text-gray-500 dark:text-zinc-500 text-[11px]">Engine</dt>
              <dd className="font-mono text-gray-900 dark:text-zinc-200 font-medium">
                {health.model || 'gemini-3.5-flash'}
              </dd>
            </div>
            <div className="text-right">
              <dt className="text-gray-500 dark:text-zinc-500 text-[11px]">Key Pool</dt>
              <dd className="font-mono tabular-nums text-teal-700 dark:text-teal-400 font-medium">
                {health.apiKeysConfigured ?? '—'} ready
              </dd>
            </div>
          </div>
        </dl>
      </section>

      {/* Active Pipeline Checks */}
      <section className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-zinc-300 mb-3">
          {pipeline.title}
        </h3>
        <ul className="space-y-2.5">
          {pipeline.steps.map((step, idx) => (
            <li key={idx} className="flex items-start gap-2.5 text-xs text-gray-600 dark:text-zinc-400 leading-relaxed">
              <Check className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>{step}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Session Activity */}
      <section className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-zinc-300">
            Session History
          </h3>
          <span className="text-xs font-mono tabular-nums text-gray-500 dark:text-zinc-500">
            {totalScans} scans
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4 text-center">
          <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50 rounded-lg py-2 px-1">
            <div className="text-sm font-semibold font-mono tabular-nums text-rose-700 dark:text-rose-400">
              {aiCount}
            </div>
            <div className="text-[11px] text-rose-600/80 dark:text-rose-400/70">AI</div>
          </div>
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 rounded-lg py-2 px-1">
            <div className="text-sm font-semibold font-mono tabular-nums text-amber-700 dark:text-amber-400">
              {modCount}
            </div>
            <div className="text-[11px] text-amber-600/80 dark:text-amber-400/70">Mixed</div>
          </div>
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 rounded-lg py-2 px-1">
            <div className="text-sm font-semibold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {realCount}
            </div>
            <div className="text-[11px] text-emerald-600/80 dark:text-emerald-400/70">Human</div>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-gray-500 dark:text-zinc-500 bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] rounded-lg p-3.5 text-center">
            No scans yet. Your recent checks will appear here.
          </p>
        ) : (
          <div className="space-y-1.5">
            {history.slice(0, 4).map((item) => {
              const Icon =
                item.verdict === 'AI'
                  ? AlertTriangle
                  : item.verdict === 'Real'
                  ? ShieldCheck
                  : HelpCircle;
              const color =
                item.verdict === 'AI'
                  ? 'text-rose-600 dark:text-rose-400'
                  : item.verdict === 'Real'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400';

              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={!item.result}
                  onClick={() => item.result && onSelectHistoryItem(item)}
                  className="w-full text-left bg-gray-50 hover:bg-gray-100 dark:bg-[#0F1014] dark:hover:bg-zinc-900 border border-gray-200/80 dark:border-[#22252C] disabled:opacity-75 disabled:cursor-default rounded-lg px-3 py-2 transition-colors flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${color}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-gray-800 dark:text-zinc-200 truncate">
                        {item.filename}
                      </p>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-500">
                        {item.type.toUpperCase()} ·{' '}
                        {new Date(item.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </p>
                    </div>
                  </div>
                  <span className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${color}`}>
                    {item.score}%
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </aside>
  );
}
