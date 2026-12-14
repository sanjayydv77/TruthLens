import { useState, useEffect } from 'react';
import {
  ShieldAlert,
  BadgeCheck,
  Globe,
  ArrowLeft,
  ExternalLink,
  Volume2,
  VolumeX,
  Copy,
  Check,
  Clock,
  HelpCircle,
  MapPin,
  Newspaper,
  BookOpen,
  Calendar,
} from 'lucide-react';
import { VerificationResponse } from '../types';

export default function ResultsDashboard({
  result,
  onReset,
}: {
  result: VerificationResponse;
  onReset: () => void;
}) {
  const [showNews, setShowNews] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  const toggleSpeech = () => {
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    } else {
      const cleanText = result.explanation.replace(/\*\*/g, '');
      const textToRead = `Verdict: ${result.verdict}. AI probability: ${result.trust_score} percent. Forensic Report: ${cleanText}`;
      const utterance = new SpeechSynthesisUtterance(textToRead);
      utterance.pitch = 1.0;
      utterance.rate = 1.05;
      utterance.onend = () => setIsSpeaking(false);
      utterance.onerror = () => setIsSpeaking(false);
      window.speechSynthesis.speak(utterance);
      setIsSpeaking(true);
    }
  };

  const handleCopyReport = async () => {
    const summary = `TruthLens Report\nTarget: ${result.metadata?.filename || 'Pasted Text'}\nModality: ${result.metadata?.detection_type || 'Unknown'}\nVerdict: ${result.verdict} (${result.trust_score}% AI probability)\n\n${result.explanation}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures in restricted contexts
    }
  };

  const isReal = result.trust_score <= 35;
  const isModerate = result.trust_score > 35 && result.trust_score <= 65;

  const scoreColor = isReal
    ? 'text-emerald-700 dark:text-emerald-400'
    : isModerate
    ? 'text-amber-700 dark:text-amber-400'
    : 'text-rose-700 dark:text-rose-400';

  const badgeStyle = isReal
    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-300'
    : isModerate
    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-700 dark:text-amber-300'
    : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-900/60 text-rose-700 dark:text-rose-300';

  const radius = 48;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (result.trust_score / 100) * circumference;

  const formatExplanation = (text: string) => {
    const renderBold = (str: string) => {
      const parts = str.split(/(\*\*.*?\*\*)/g);
      return parts.map((part, i) =>
        part.startsWith('**') && part.endsWith('**') ? (
          <strong key={i} className="text-gray-900 dark:text-zinc-100 font-semibold">
            {part.slice(2, -2)}
          </strong>
        ) : (
          part
        )
      );
    };

    if (text.includes('\n') || text.includes('* ')) {
      return text.split('\n').map((line, i) => {
        const cleanLine = line.replace(/^[-*]\s*/, '').trim();
        if (!cleanLine) return null;
        return (
          <li key={i} className="text-sm text-gray-700 dark:text-zinc-300 leading-relaxed flex items-start gap-2">
            <span className="text-teal-700 dark:text-teal-400 mt-1.5 w-1.5 h-1.5 rounded-full bg-current shrink-0" />
            <span>{renderBold(cleanLine)}</span>
          </li>
        );
      });
    }

    const sentences = text
      .split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (sentences.length > 1) {
      return sentences.map((s, i) => (
        <li key={i} className="text-sm text-gray-700 dark:text-zinc-300 leading-relaxed flex items-start gap-2">
          <span className="text-teal-700 dark:text-teal-400 mt-1.5 w-1.5 h-1.5 rounded-full bg-current shrink-0" />
          <span>{renderBold(s)}</span>
        </li>
      ));
    }

    return <p className="text-sm text-gray-700 dark:text-zinc-300 leading-relaxed">{renderBold(text)}</p>;
  };

  return (
    <div className="space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onReset}
          className="inline-flex items-center gap-2 text-xs font-medium text-gray-700 dark:text-zinc-300 hover:text-gray-900 dark:hover:text-white bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] px-3.5 py-2 rounded-lg transition-colors shadow-sm"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          New Scan
        </button>

        <div className="flex items-center gap-2 text-xs font-mono text-gray-600 dark:text-zinc-400">
          <span className="px-2.5 py-1 rounded-md bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930]">
            {(result.metadata?.detection_type || 'unknown').toUpperCase()}
          </span>
          {typeof result.scan_duration_ms === 'number' && (
            <span className="px-2.5 py-1 rounded-md bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] inline-flex items-center gap-1.5 tabular-nums">
              <Clock className="w-3 h-3 text-gray-400" />
              {(result.scan_duration_ms / 1000).toFixed(2)}s
            </span>
          )}
        </div>
      </div>

      {/* Main Verdict Card */}
      <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-6 shadow-sm flex flex-col md:flex-row items-center gap-7">
        <div className="relative flex flex-col items-center justify-center shrink-0">
          <svg className="w-36 h-36 transform -rotate-90">
            <circle
              cx="72"
              cy="72"
              r={radius}
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              className="text-gray-100 dark:text-zinc-800"
            />
            <circle
              cx="72"
              cy="72"
              r={radius}
              stroke="currentColor"
              strokeWidth="8"
              fill="transparent"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className={`${scoreColor} transition-all duration-700`}
            />
          </svg>
          <div className="absolute flex flex-col items-center justify-center">
            <span className={`text-3xl font-bold font-mono tabular-nums ${scoreColor}`}>
              {result.trust_score}%
            </span>
            <span className="text-gray-500 dark:text-zinc-500 text-[10px] uppercase tracking-wider mt-0.5">
              AI Signal
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-3.5 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-semibold ${badgeStyle}`}
            >
              {isReal ? (
                <BadgeCheck className="w-4 h-4" />
              ) : isModerate ? (
                <HelpCircle className="w-4 h-4" />
              ) : (
                <ShieldAlert className="w-4 h-4" />
              )}
              Verdict: {result.verdict === 'Real' ? 'Likely Human / Real' : result.verdict === 'Moderate' ? 'Uncertain / Mixed' : 'Likely AI-Generated'}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCopyReport}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-gray-200 dark:border-[#262930] bg-gray-50 hover:bg-gray-100 dark:bg-[#0F1014] dark:hover:bg-zinc-800 text-xs font-medium text-gray-700 dark:text-zinc-300 transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={toggleSpeech}
                title={isSpeaking ? 'Stop reading' : 'Read summary aloud'}
                className="p-1.5 rounded-md border border-gray-200 dark:border-[#262930] bg-gray-50 hover:bg-gray-100 dark:bg-[#0F1014] dark:hover:bg-zinc-800 text-gray-700 dark:text-zinc-300 transition-colors"
              >
                {isSpeaking ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <h2 className="text-base font-semibold text-gray-900 dark:text-zinc-100 mb-2">
              Analysis Summary
            </h2>
            <ul className="bg-gray-50 dark:bg-[#0F1014] p-4 rounded-lg border border-gray-200/80 dark:border-[#22252C] space-y-2">
              {formatExplanation(result.explanation)}
            </ul>
          </div>
        </div>
      </div>

      {/* Extracted Signal Telemetry */}
      {result.forensic_metrics && result.forensic_metrics.length > 0 && (
        <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-700 dark:text-zinc-300 mb-3">
            Signal Breakdown
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {result.forensic_metrics.map((metric, idx) => (
              <div
                key={idx}
                className="bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] rounded-lg p-3"
              >
                <div className="text-[11px] text-gray-500 dark:text-zinc-500 mb-1">
                  {metric.label}
                </div>
                <div
                  className={`text-sm font-mono font-semibold tabular-nums truncate ${
                    metric.status === 'alert'
                      ? 'text-rose-700 dark:text-rose-400'
                      : metric.status === 'warning'
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {metric.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Sentence-Level AI Attribution */}
      {result.sentence_highlights && result.sentence_highlights.length > 0 && (
        <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-zinc-100">
              Sentence-Level Attribution
            </h3>
            <div className="flex items-center gap-3 text-xs text-gray-600 dark:text-zinc-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-200 dark:bg-rose-900/70 border border-rose-400/70" />
                High AI
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-200 dark:bg-amber-900/60 border border-amber-400/70" />
                Mixed
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-emerald-100 dark:bg-emerald-900/50 border border-emerald-400/50" />
                Human
              </span>
            </div>
          </div>

          <div className="bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] rounded-lg p-4 leading-8 text-sm">
            <p className="text-gray-800 dark:text-zinc-200">
              {result.sentence_highlights.map((s, idx) => {
                const style =
                  s.ai_probability > 65
                    ? 'bg-rose-100 dark:bg-rose-950/60 border-b-2 border-rose-500/70 text-rose-950 dark:text-rose-100'
                    : s.ai_probability > 35
                    ? 'bg-amber-100 dark:bg-amber-950/50 border-b-2 border-amber-500/70 text-amber-950 dark:text-amber-100'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 border-b border-emerald-500/40';
                return (
                  <span
                    key={idx}
                    title={`${s.ai_probability}% AI signal${s.reason ? ` — ${s.reason}` : ''}`}
                    className={`px-1 py-0.5 rounded mx-0.5 inline ${style}`}
                  >
                    {s.text}{' '}
                  </span>
                );
              })}
            </p>
          </div>
        </div>
      )}

      {/* Audio Spectrogram */}
      {result.heatmap_data?.spectrogram_b64 && (
        <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-zinc-100 mb-3">
            Audio Frequency Spectrogram
          </h3>
          <div className="rounded-lg overflow-hidden border border-gray-200 dark:border-[#262930] bg-black">
            <img
              src={result.heatmap_data.spectrogram_b64}
              alt="Audio Frequency Heatmap"
              className="w-full object-cover"
            />
          </div>
        </div>
      )}

      {/* Reverse Search: Identified Content, Location & News Articles */}
      {result.reverse_context && (
        <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#262930] pb-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-zinc-100">
              <Globe className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              Reverse Search &amp; Visual Context
            </h3>
            {result.reverse_context.search_query_used && (
              <span className="text-[11px] font-mono text-gray-500 dark:text-zinc-500 truncate max-w-[240px]">
                Query: {result.reverse_context.search_query_used}
              </span>
            )}
          </div>

          {result.reverse_context.summary && (
            <p className="text-sm text-gray-700 dark:text-zinc-300 leading-relaxed">
              {result.reverse_context.summary}
            </p>
          )}

          {(result.reverse_context.event_or_speech ||
            (result.reverse_context.notable_people && result.reverse_context.notable_people.length > 0) ||
            result.reverse_context.visible_text) && (
            <div className="flex flex-wrap gap-2 text-xs">
              {result.reverse_context.event_or_speech && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-900/60 text-teal-800 dark:text-teal-300 font-medium">
                  <Calendar className="w-3.5 h-3.5" />
                  Event: {result.reverse_context.event_or_speech}
                </span>
              )}
              {result.reverse_context.notable_people?.map((person, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-gray-800 dark:text-zinc-200"
                >
                  {person}
                </span>
              ))}
              {result.reverse_context.visible_text && (
                <span className="px-2.5 py-1 rounded-md bg-gray-100 dark:bg-zinc-900 border border-gray-200 dark:border-zinc-800 text-gray-600 dark:text-zinc-400 font-mono">
                  Text: &ldquo;{result.reverse_context.visible_text}&rdquo;
                </span>
              )}
            </div>
          )}

          {/* Location + Google Maps */}
          {result.reverse_context.location && (
            <div className="bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] rounded-lg p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                <div>
                  <div className="text-sm font-semibold text-gray-900 dark:text-zinc-100">
                    {result.reverse_context.location.place_name}
                  </div>
                  <div className="text-xs text-gray-600 dark:text-zinc-400 mt-0.5">
                    {result.reverse_context.location.address}
                  </div>
                  <div className="text-[11px] text-gray-500 dark:text-zinc-500 mt-1 font-mono">
                    Source: {result.reverse_context.location.source}
                    {result.reverse_context.location.coordinates &&
                      ` · ${result.reverse_context.location.coordinates.lat}, ${result.reverse_context.location.coordinates.lon}`}
                  </div>
                </div>
              </div>
              <a
                href={result.reverse_context.location.google_maps_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-gray-900 hover:bg-gray-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-950 text-xs font-medium shrink-0 transition-colors"
              >
                <MapPin className="w-3.5 h-3.5" />
                Open in Google Maps
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          )}

          {/* Wikipedia Background */}
          {result.reverse_context.wikipedia && (
            <div className="bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] rounded-lg p-4">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900 dark:text-zinc-100">
                  <BookOpen className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  {result.reverse_context.wikipedia.title}
                </span>
                <a
                  href={result.reverse_context.wikipedia.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline"
                >
                  Wikipedia <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <p className="text-xs text-gray-600 dark:text-zinc-400 leading-relaxed">
                {result.reverse_context.wikipedia.extract}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Grounding & News Articles */}
      {result.news_references && result.news_references.length > 0 && (
        <div className="bg-white dark:bg-[#14161A] border border-gray-200 dark:border-[#262930] rounded-xl p-5 shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-200 dark:border-[#262930] pb-3 mb-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-gray-900 dark:text-zinc-100">
              <Newspaper className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              Related Articles &amp; Coverage ({result.news_references.length})
            </h3>
            <button
              onClick={() => setShowNews(!showNews)}
              className="text-xs text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200"
            >
              {showNews ? 'Hide' : 'Show'}
            </button>
          </div>

          {showNews && (
            <div className="grid grid-cols-1 gap-2.5">
              {result.news_references.map((news, i) => (
                <a
                  href={news.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  key={i}
                  className="group block bg-gray-50 dark:bg-[#0F1014] border border-gray-200/80 dark:border-[#22252C] p-3.5 rounded-lg hover:border-teal-700/50 dark:hover:border-teal-400/50 transition-colors"
                >
                  <div className="flex justify-between items-center gap-2 mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-400">
                        {news.source}
                      </span>
                      {news.published_at && (
                        <span className="text-[11px] text-gray-400 dark:text-zinc-500">
                          {new Date(news.published_at).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-gray-400 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors shrink-0" />
                  </div>
                  <h4 className="text-sm text-gray-900 dark:text-zinc-100 font-medium mb-1">
                    {news.headline}
                  </h4>
                  <p className="text-xs text-gray-600 dark:text-zinc-400 leading-relaxed">
                    {news.relevance}
                  </p>
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex justify-between text-xs text-gray-500 dark:text-zinc-500 px-1">
        <span>Target: {result.metadata?.filename || 'Pasted Text'}</span>
        <span>TruthLens Verification Engine</span>
      </div>
    </div>
  );
}
