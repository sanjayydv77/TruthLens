export type DetectionType = 'image' | 'video' | 'audio' | 'text';

export interface NewsReference {
  source: string;
  headline: string;
  url: string;
  relevance: string;
  published_at?: string;
}

export interface ReverseLocation {
  place_name: string;
  address: string;
  coordinates: { lat: number; lon: number } | null;
  google_maps_url: string;
  source: string;
}

export interface ReverseContext {
  summary: string | null;
  event_or_speech: string | null;
  notable_people: string[];
  visible_text: string | null;
  location: ReverseLocation | null;
  wikipedia: { title: string; extract: string; url: string } | null;
  search_query_used: string | null;
}

export interface SentenceHighlight {
  text: string;
  ai_probability: number;
  reason?: string;
}

export interface ForensicMetric {
  label: string;
  value: string;
  status?: 'normal' | 'warning' | 'alert';
}

export interface VerificationResponse {
  trust_score: number;
  is_ai_generated: boolean;
  verdict: 'AI' | 'Moderate' | 'Real' | 'Error';
  explanation: string;
  heatmap_data: { spectrogram_b64: string } | null;
  metadata: {
    filename: string;
    detection_type: string;
    status: string;
    source?: string;
    size?: number;
  };
  news_references: NewsReference[] | null;
  reverse_context?: ReverseContext | null;
  sentence_highlights?: SentenceHighlight[] | null;
  forensic_metrics?: ForensicMetric[] | null;
  scan_duration_ms?: number;
}

export interface ScanHistoryItem {
  id: number;
  filename: string;
  type: DetectionType;
  date: string;
  verdict: VerificationResponse['verdict'];
  score: number;
  result?: VerificationResponse;
}

export interface BackendHealth {
  status: 'ok' | 'offline';
  latencyMs: number | null;
  model?: string;
  uptimeSeconds?: number;
  apiKeysConfigured?: number;
}
