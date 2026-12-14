const AI_PHRASES = [
  'in conclusion',
  'furthermore',
  'moreover',
  'consequently',
  'it is important to note',
  'it is worth noting',
  'plays a crucial role',
  'plays an indispensable role',
  'rapidly evolving landscape',
  'in today\'s digital age',
  'delve into',
  'testament to',
  'comprehensive framework',
  'multifaceted',
  'foster innovation',
  'underscore the importance',
  'paramount importance',
  'seamlessly integrate',
  'pivotal role',
  'navigating the complexities',
];

function splitSentences(text) {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return [];
  const raw = normalized.split(/(?<=[.!?])\s+(?=[A-Z0-9"'(\[])/);
  return raw.map((s) => s.trim()).filter((s) => s.length > 0);
}

function computeStylometry(text) {
  const sentences = splitSentences(text);
  const words = text.toLowerCase().match(/[a-z0-9']+/g) || [];
  const wordCount = words.length;

  const sentenceLengths = sentences.map((s) => (s.match(/[a-z0-9']+/g) || []).length);
  const avgSentenceLen =
    sentenceLengths.length > 0
      ? sentenceLengths.reduce((a, b) => a + b, 0) / sentenceLengths.length
      : 0;

  let variance = 0;
  if (sentenceLengths.length > 1) {
    variance =
      sentenceLengths.reduce((sum, len) => sum + Math.pow(len - avgSentenceLen, 2), 0) /
      sentenceLengths.length;
  }
  const stdDev = Math.sqrt(variance);
  const burstinessCV = avgSentenceLen > 0 ? stdDev / avgSentenceLen : 0;

  // Type-Token Ratio (normalized for length using 100-word windows when long)
  let ttr = 0;
  if (wordCount > 0) {
    if (wordCount <= 120) {
      ttr = new Set(words).size / wordCount;
    } else {
      const windowSize = 100;
      let windowSum = 0;
      let windows = 0;
      for (let i = 0; i <= wordCount - windowSize; i += 50) {
        const slice = words.slice(i, i + windowSize);
        windowSum += new Set(slice).size / windowSize;
        windows++;
      }
      ttr = windows > 0 ? windowSum / windows : new Set(words).size / wordCount;
    }
  }

  const lower = text.toLowerCase();
  const matchedPhrases = AI_PHRASES.filter((phrase) => lower.includes(phrase));
  const contractions = (text.match(/\b[a-z]+'[a-z]{1,2}\b/gi) || []).length;
  const contractionRate = wordCount > 0 ? (contractions / wordCount) * 100 : 0;

  // Heuristic sub-score (0 = human-like, 100 = AI-like)
  let heuristicScore = 50;
  if (sentences.length >= 3) {
    if (burstinessCV < 0.28) heuristicScore += 18;
    else if (burstinessCV < 0.4) heuristicScore += 8;
    else if (burstinessCV > 0.55) heuristicScore -= 18;
  }

  if (matchedPhrases.length >= 3) heuristicScore += 22;
  else if (matchedPhrases.length >= 1) heuristicScore += 10 * matchedPhrases.length;

  if (wordCount >= 40) {
    if (contractionRate === 0) heuristicScore += 8;
    else if (contractionRate >= 1.5) heuristicScore -= 12;
  }

  if (avgSentenceLen >= 18 && avgSentenceLen <= 28 && sentences.length >= 3) {
    heuristicScore += 6;
  }

  heuristicScore = Math.max(5, Math.min(95, Math.round(heuristicScore)));

  return {
    sentences,
    wordCount,
    avgSentenceLen: Number(avgSentenceLen.toFixed(1)),
    burstinessCV: Number(burstinessCV.toFixed(2)),
    lexicalDiversity: Number(ttr.toFixed(2)),
    matchedPhrases,
    contractionRate: Number(contractionRate.toFixed(2)),
    heuristicScore,
  };
}

async function queryHuggingFaceDetector(text) {
  const hfKey = process.env.HUGGINGFACE_API_KEY;
  if (!hfKey || hfKey.includes('your_') || text.length < 40) return null;

  try {
    const res = await fetch(
      'https://router.huggingface.co/hf-inference/models/openai-community/roberta-base-openai-detector',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ inputs: text.slice(0, 1800) }),
        signal: AbortSignal.timeout(4500),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const candidates = Array.isArray(data?.[0]) ? data[0] : Array.isArray(data) ? data : [];
    const fakeEntry = candidates.find((c) => /fake|ai|generated|label_1/i.test(c?.label || ''));
    if (fakeEntry && typeof fakeEntry.score === 'number') {
      return Math.round(fakeEntry.score * 100);
    }
    return null;
  } catch {
    return null;
  }
}

async function analyzeTextForensics(text, withGeminiFailover) {
  const stats = computeStylometry(text);
  const sentenceListForPrompt = stats.sentences
    .slice(0, 40)
    .map((s, idx) => `[${idx}] ${s}`)
    .join('\n');

  const hfPromise = queryHuggingFaceDetector(text);

  const prompt = `You are a senior computational linguist and AI text forensics analyst at TruthLens.
Analyze the provided text using BOTH the computed stylometric measurements and deep semantic/perplexity inspection.

━━━ COMPUTED STYLOMETRIC SIGNALS ━━━
- Word Count: ${stats.wordCount}
- Sentence Count: ${stats.sentences.length}
- Mean Sentence Length: ${stats.avgSentenceLen} words
- Burstiness (Coefficient of Variation of sentence lengths): ${stats.burstinessCV} (<0.32 indicates uniform LLM cadence; >0.50 indicates organic human variance)
- Lexical Diversity (Windowed TTR): ${stats.lexicalDiversity}
- Contraction Rate: ${stats.contractionRate}% (0% in conversational prose can signal LLM polish; natural contractions suggest human authorship)
- AI Transition/Cliché Hits (${stats.matchedPhrases.length}): ${stats.matchedPhrases.join(', ') || 'None'}

━━━ CALIBRATION RULES ━━━
1. Do NOT falsely accuse concise, well-edited human writing just because it is grammatical. Look for authentic human quirks, personal specificity, uneven rhythm, idioms, and lived details.
2. Flag AI text when you observe low perplexity (highly predictable next-token phrasing), uniform clause rhythm, generic hedging/transitions ("Furthermore", "Consequently", "landscape", "comprehensive"), and lack of concrete personal voice.
3. For very short inputs (< 30 words), avoid extreme 0 or 100 scores unless unmistakable; keep uncertainty transparent.
4. Evaluate EVERY indexed sentence below individually so the user gets sentence-level attribution.

Indexed Sentences:
${sentenceListForPrompt}

Return ONLY valid JSON with this exact schema (NOTE: higher ai_probability = MORE likely AI-generated; 0 = definitely human, 100 = definitely AI):
{
  "ai_probability": integer_between_0_and_100,
  "explanation": "Concise, evidence-backed forensic report referencing burstiness, phrasing predictability, and concrete markers found.",
  "sentence_scores": [
    { "index": 0, "ai_probability": integer_0_to_100, "reason": "short 4-10 word reason" }
  ]
}`;

  try {
    const [geminiResult, hfScore] = await Promise.all([
      withGeminiFailover(async ({ genAI, modelName }) => {
        const forensicModel = genAI.getGenerativeModel({
          model: modelName || 'gemini-3.5-flash',
          generationConfig: { responseMimeType: 'application/json' },
        });
        const response = await forensicModel.generateContent(prompt);
        return JSON.parse(response.response.text());
      }),
      hfPromise,
    ]);

    const geminiScore = Math.max(
      0,
      Math.min(100, parseInt(geminiResult.ai_probability ?? geminiResult.trust_score ?? 50, 10))
    );

    // Weighted ensemble calibration
    let finalScore;
    if (hfScore !== null) {
      finalScore = Math.round(geminiScore * 0.65 + stats.heuristicScore * 0.15 + hfScore * 0.2);
    } else {
      finalScore = Math.round(geminiScore * 0.8 + stats.heuristicScore * 0.2);
    }

    // Guardrail for ultra-short text (< 20 words) to prevent wild false positives
    if (stats.wordCount < 20 && finalScore > 82) {
      finalScore = Math.min(finalScore, 78);
    }

    const isAi = finalScore > 65;
    let verdict = 'AI';
    if (finalScore <= 35) verdict = 'Real';
    else if (finalScore <= 65) verdict = 'Moderate';

    const scoreMap = new Map();
    if (Array.isArray(geminiResult.sentence_scores)) {
      for (const item of geminiResult.sentence_scores) {
        if (typeof item?.index === 'number') {
          scoreMap.set(item.index, {
            ai_probability: Math.max(0, Math.min(100, parseInt(item.ai_probability ?? finalScore, 10))),
            reason: String(item.reason || ''),
          });
        }
      }
    }

    const sentenceHighlights = stats.sentences.slice(0, 40).map((sentenceText, idx) => {
      const scored = scoreMap.get(idx);
      return {
        text: sentenceText,
        ai_probability: scored ? scored.ai_probability : finalScore,
        reason: scored?.reason || 'Evaluated against document stylometric baseline',
      };
    });

    const forensicMetrics = [
      {
        label: 'Burstiness (CV)',
        value: `${stats.burstinessCV}`,
        status: stats.burstinessCV < 0.3 ? 'alert' : stats.burstinessCV < 0.45 ? 'warning' : 'normal',
      },
      {
        label: 'Lexical Diversity',
        value: `${Math.round(stats.lexicalDiversity * 100)}%`,
        status: stats.lexicalDiversity < 0.55 ? 'warning' : 'normal',
      },
      {
        label: 'AI Phrase Hits',
        value: `${stats.matchedPhrases.length}`,
        status: stats.matchedPhrases.length >= 2 ? 'alert' : stats.matchedPhrases.length === 1 ? 'warning' : 'normal',
      },
      {
        label: hfScore !== null ? 'RoBERTa + Gemini' : 'Word Count',
        value: hfScore !== null ? `${hfScore}% / ${geminiScore}%` : `${stats.wordCount} words`,
        status: hfScore !== null && hfScore > 65 ? 'alert' : 'normal',
      },
    ];

    return {
      trust_score: finalScore,
      verdict,
      explanation: geminiResult.explanation || 'Forensic text analysis completed.',
      is_ai_generated: isAi,
      heatmap_data: null,
      sentence_highlights: sentenceHighlights,
      forensic_metrics: forensicMetrics,
    };
  } catch (error) {
    const fallbackScore = stats.heuristicScore;
    const verdict = fallbackScore > 65 ? 'AI' : fallbackScore <= 35 ? 'Real' : 'Moderate';
    return {
      trust_score: fallbackScore,
      verdict,
      explanation: `[LOCAL STYLOMETRY FALLBACK] Gemini API unavailable (${error.message}). Scored using local burstiness (CV ${stats.burstinessCV}), lexical diversity (${stats.lexicalDiversity}), and AI cliché markers (${stats.matchedPhrases.length}).`,
      is_ai_generated: fallbackScore > 65,
      heatmap_data: null,
      sentence_highlights: stats.sentences.map((s) => ({
        text: s,
        ai_probability: fallbackScore,
        reason: 'Local stylometric fallback estimate',
      })),
      forensic_metrics: [
        { label: 'Burstiness (CV)', value: `${stats.burstinessCV}`, status: stats.burstinessCV < 0.3 ? 'alert' : 'normal' },
        { label: 'Lexical Diversity', value: `${Math.round(stats.lexicalDiversity * 100)}%`, status: 'normal' },
        { label: 'AI Phrase Hits', value: `${stats.matchedPhrases.length}`, status: stats.matchedPhrases.length > 0 ? 'warning' : 'normal' },
        { label: 'Word Count', value: `${stats.wordCount} words`, status: 'normal' },
      ],
    };
  }
}

module.exports = { analyzeTextForensics };
