const path = require('path');
const fs = require('fs');
const dotenv = require('dotenv');

const rootEnvPath = path.join(__dirname, '../.env');
const localEnvPath = path.join(__dirname, '.env');
if (fs.existsSync(rootEnvPath)) dotenv.config({ path: rootEnvPath });
else if (fs.existsSync(localEnvPath)) dotenv.config({ path: localEnvPath });
else dotenv.config();

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { WaveFile } = require('wavefile');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);
const { GoogleGenerativeAI } = require("@google/generative-ai");
const { GoogleAIFileManager } = require("@google/generative-ai/server");
const { analyzeTextForensics } = require('./forensics/textAnalyzer');
const { analyzeImageForensics } = require('./forensics/imageAnalyzer');
const { runReverseSearch } = require('./forensics/reverseSearch');

const app = express();
const port = process.env.PORT || 8000;
const serverStartTime = Date.now();

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const uploadDir = path.join(__dirname, 'temp_uploads');
fs.mkdirSync(uploadDir, { recursive: true });
const upload = multer({
    dest: uploadDir,
    limits: { fileSize: 50 * 1024 * 1024 }
});

// Initialize Gemini Client with Round-Robin + Failover
let currentKeyIndex = 0;
function getConfiguredGeminiKeys() {
    return Object.keys(process.env)
        .filter(k => k.startsWith('GEMINI_API_KEY'))
        .sort()
        .map(k => process.env[k])
        .filter(key => key && key.trim() !== '' && !key.includes('your_'));
}

function getGeminiClients(offset = 0) {
    const geminiKeys = getConfiguredGeminiKeys();
    if (geminiKeys.length === 0) {
        throw new Error("No valid Gemini API keys found in environment");
    }

    const idx = (currentKeyIndex + offset) % geminiKeys.length;
    if (offset === 0) {
        currentKeyIndex = (currentKeyIndex + 1) % geminiKeys.length;
    }

    const key = geminiKeys[idx];
    return {
        genAI: new GoogleGenerativeAI(key),
        fileManager: new GoogleAIFileManager(key)
    };
}

const GEMINI_MODELS = ['gemini-3.5-flash', 'gemini-2.5-flash'];

async function withGeminiFailover(fn) {
    const keys = getConfiguredGeminiKeys();
    if (keys.length === 0) {
        throw new Error("No valid Gemini API keys found in environment");
    }
    let lastError;
    for (const modelName of GEMINI_MODELS) {
        for (let attempt = 0; attempt < keys.length; attempt++) {
            try {
                const clients = getGeminiClients(attempt);
                return await fn({ ...clients, modelName });
            } catch (err) {
                lastError = err;
                console.warn(`Gemini (${modelName}) attempt ${attempt + 1}/${keys.length} failed: ${err.message}`);
            }
        }
    }
    throw lastError;
}

async function analyzeAndFactCheckMedia(filepath, mediaType, forensicPrompt, mimeType, options = {}) {
    try {
        return await withGeminiFailover(async ({ genAI, fileManager, modelName }) => {
            console.log(`Uploading ${mediaType} (${mimeType}) to secure server using ${modelName}...`);
            const uploadResult = await fileManager.uploadFile(filepath, { mimeType });
            let mediaFile = await fileManager.getFile(uploadResult.file.name);

            while (mediaFile.state === "PROCESSING") {
                await new Promise(r => setTimeout(r, 2000));
                mediaFile = await fileManager.getFile(uploadResult.file.name);
            }

            if (mediaFile.state === "FAILED") {
                throw new Error("Server failed to process the media file.");
            }

            console.log("Running Forensic AI Analysis & Visual Context Extraction...");
            const forensicModel = genAI.getGenerativeModel({
                model: modelName,
                generationConfig: { responseMimeType: "application/json" }
            });

            const shouldReverseSearch = mediaType === "image" || mediaType === "video";
            const combinedPrompt = shouldReverseSearch
                ? `${forensicPrompt}

ADDITIONAL REQUIRED JSON FIELD ("visual_context") for reverse search:
Include a "visual_context" object in the exact same JSON response:
{
  "explanation": "...",
  "ai_probability": integer_between_0_and_100,
  "visual_context": {
    "scene_summary": "1-2 sentence description of what is actually shown in the ${mediaType}",
    "place_or_landmark": "Specific landmark, monument, building, venue, or city/country if identifiable, else empty string",
    "event_or_speech": "Specific news event, public speech, press briefing, match, or incident if identifiable, else empty string",
    "notable_people": ["Recognizable public figures or speakers if any"],
    "visible_text": "Legible banners, chyrons, signs, or logos if any, else empty string",
    "search_queries": ["1-2 targeted news/Wikipedia search queries for the identified subject, place, or event"]
  }
}`
                : forensicPrompt;

            const forensicResponse = await forensicModel.generateContent([
                { fileData: { mimeType: uploadResult.file.mimeType, fileUri: uploadResult.file.uri } },
                { text: combinedPrompt }
            ]);

            const parsedJson = JSON.parse(forensicResponse.response.text());
            const score = Math.max(0, Math.min(100, parseInt(parsedJson.ai_probability ?? parsedJson.trust_score ?? 0, 10)));
            const explanation = parsedJson.explanation || '';
            const isAi = score > 65;

            let verdict = "AI";
            if (score <= 35) verdict = "Real";
            else if (score <= 65) verdict = "Moderate";

            let reverseResult = { reverse_context: null, news_references: null };
            if (shouldReverseSearch) {
                reverseResult = await runReverseSearch(parsedJson.visual_context, {
                    gpsCoords: options.gpsCoords || null
                }).catch((err) => {
                    console.warn(`Reverse search warning: ${err.message}`);
                    return { reverse_context: null, news_references: [] };
                });
            }

            return {
                trust_score: score,
                verdict: verdict,
                explanation: explanation,
                is_ai_generated: isAi,
                heatmap_data: null,
                reverse_context: reverseResult?.reverse_context || null,
                news_references: reverseResult?.news_references || null
            };
        });
    } catch (error) {
        return {
            trust_score: 0,
            verdict: "Error",
            explanation: `Failed to analyze ${mediaType}: ${error.message}`,
            is_ai_generated: false,
            heatmap_data: null,
            reverse_context: null,
            news_references: null
        };
    }
}

async function processImage(filepath, originalName, mimeType = "image/jpeg") {
    return analyzeImageForensics(filepath, originalName, mimeType, analyzeAndFactCheckMedia);
}

async function processVideo(filepath, originalName, mimeType = "video/mp4") {
    const prompt = `You are a senior deepfake forensic analyst at TruthLens. Analyze the provided video and determine with high accuracy whether it is a deepfake, AI-generated video (Sora, Runway, Kling, Veo, HeyGen), or a genuine camera recording.

━━━ DEEPFAKE FORENSIC CHECKLIST ━━━
1. FACIAL BOUNDARY ARTIFACTS: Watch for flickering, warping, or blurry halos around the face, jawline, and hairlines.
2. BLINKING & OCULAR COHERENCE: Unnatural blinking cadence, asymmetrical catchlights, or static gaze.
3. AUDIO-VISUAL SYNC: Check whether lip shapes and micro-expressions align precisely with spoken phonemes.
4. SKIN TEXTURE & TEMPORAL FLICKER: Look for texture smoothing, morphing pores, or frame-to-frame shimmer.
5. PHYSICS & TEMPORAL CONTINUITY: Watch for morphing fingers, gravity/cloth anomalies, impossibly smooth camera motion, or garbled background signage.

━━━ CALIBRATED SCORING GUIDE ━━━
- 0 to 20  : Clearly genuine camera recording. Natural motion blur, consistent sensor grain, coherent biological markers.
- 21 to 35 : Likely real. Minor compression artifacts explainable by social media encoding.
- 36 to 65 : Moderate / Uncertain. Mixed signals or heavy compression without conclusive deepfake proof.
- 66 to 84 : Likely deepfake or AI-generated video. Multiple artifacts confirmed across checklist items.
- 85 to 100: Clearly synthetic / deepfake. Strong, undeniable temporal or anatomical artifacts confirmed.

Return a valid JSON object (0 = definitely real camera recording, 100 = definitely deepfake/AI) including:
{"explanation": "detailed forensic report citing timestamps and observed artifacts", "ai_probability": integer_between_0_and_100}`;

    const result = await analyzeAndFactCheckMedia(filepath, "video", prompt, mimeType);

    if (result.verdict === "Error") {
        result.explanation = `[API FALLBACK] Cloud video analysis unavailable (${result.explanation}). Deepfake temporal inspection requires multimodal cloud inference.`;
        result.trust_score = 50;
        result.is_ai_generated = false;
        result.verdict = "Moderate";
    }

    result.forensic_metrics = [
        { label: "Container MIME", value: mimeType, status: "normal" },
        { label: "Temporal Scan", value: result.verdict === "AI" ? "Anomalies Flagged" : "Coherent", status: result.verdict === "AI" ? "alert" : "normal" },
        { label: "Grounding Links", value: `${result.news_references?.length || 0} found`, status: "normal" },
        { label: "Engine", value: "Multimodal Frame + AV", status: "normal" }
    ];

    result.metadata = {
        filename: originalName || path.basename(filepath),
        detection_type: "video",
        status: "processed"
    };
    return result;
}

async function processAudio(filepath, originalName) {
    let targetFilepath = filepath;
    let tempWavPath = null;
    let audioForensics = "[SYSTEM ACOUSTIC CHECK: No local data extracted]\n";
    let heatmapB64 = null;

    let audioMeanRms = -1;
    let audioRmsVariance = -1;
    let audioMeanZcr = -1;
    let audioPauses = -1;

    try {
        tempWavPath = filepath + "_optimized.wav";
        await execPromise(`ffmpeg -i "${filepath}" -ar 16000 -ac 1 "${tempWavPath}" -y`);
        targetFilepath = tempWavPath;

        const specPath = filepath + "_spec.png";
        await execPromise(`ffmpeg -i "${targetFilepath}" -lavfi "showspectrumpic=s=1024x512:mode=separate:color=magma" "${specPath}" -y`);
        const specBuffer = fs.readFileSync(specPath);
        heatmapB64 = `data:image/png;base64,${specBuffer.toString('base64')}`;
        fs.unlinkSync(specPath);

        const wavData = fs.readFileSync(targetFilepath);
        const wav = new WaveFile(wavData);
        let samples = wav.getSamples(false, Int16Array);
        if (wav.fmt.numChannels > 1) {
            samples = samples[0];
        }

        let zcrCount = 0;
        let sumSq = 0;
        let lastSign = samples[0] > 0 ? 1 : (samples[0] < 0 ? -1 : 0);
        let pauses = 0;
        let pauseDuration = 0;

        // 20ms window RMS variance (320 samples at 16kHz)
        const frameSize = 320;
        const frameRmsValues = [];
        let frameSumSq = 0;
        let frameIdx = 0;

        for (let i = 0; i < samples.length; i++) {
            const val = samples[i] / 32768.0;
            sumSq += val * val;
            frameSumSq += val * val;
            frameIdx++;

            if (frameIdx === frameSize) {
                frameRmsValues.push(Math.sqrt(frameSumSq / frameSize));
                frameSumSq = 0;
                frameIdx = 0;
            }

            const sign = val > 0 ? 1 : (val < 0 ? -1 : 0);
            if (sign !== 0 && sign !== lastSign) {
                zcrCount++;
                lastSign = sign;
            }

            if (Math.abs(val) < 0.02) {
                pauseDuration++;
            } else {
                if (pauseDuration > 16000 * 0.3) {
                    pauses++;
                }
                pauseDuration = 0;
            }
        }

        audioMeanRms = Math.sqrt(sumSq / Math.max(1, samples.length));
        audioMeanZcr = zcrCount / Math.max(1, samples.length);
        audioPauses = pauses;

        if (frameRmsValues.length > 1) {
            const meanFrame = frameRmsValues.reduce((a, b) => a + b, 0) / frameRmsValues.length;
            audioRmsVariance =
                frameRmsValues.reduce((s, v) => s + Math.pow(v - meanFrame, 2), 0) /
                frameRmsValues.length;
        }

        audioForensics = `[SYSTEM ACOUSTIC METRICS]
- Dynamic Range (RMS Mean): ${audioMeanRms.toFixed(5)}
- Short-Term RMS Variance: ${audioRmsVariance >= 0 ? audioRmsVariance.toFixed(6) : 'N/A'} (Extremely flat loudness envelope indicates synthetic TTS/tone)
- Fricative Density (ZCR Mean): ${audioMeanZcr.toFixed(5)}
- Detected Natural Pauses/Breathing Gaps (>300ms): ${audioPauses}\n`;
    } catch (e) {
        console.error("Audio feature extraction failed:", e.message);
    }

    const prompt = `You are a senior acoustic forensic analyst at TruthLens.
Listen to this audio file and determine if it is AI-generated (ElevenLabs, VALL-E, PlayHT, Suno, synthetic tone) or a genuine human/natural recording.

${audioForensics}

━━━ FORENSIC CHECKLIST ━━━
1. BREATHING & PROSODY: Review "Detected Natural Pauses". Synthetic TTS often removes natural inhalations and micro-hesitations.
2. FREQUENCY ARTIFACTS: Listen for metallic/robotic resonance on fricatives ('S', 'T', 'P') or unnaturally pure harmonic tones.
3. EMOTIONAL & DYNAMIC VARIANCE: Check RMS Mean and Short-Term RMS Variance for robotic volume consistency.
4. ACOUSTIC ENVIRONMENT: Distinguish studio noise-cancellation from synthetic looping static or zero room acoustics.

━━━ CALIBRATED SCORING GUIDE ━━━
- 66 to 100 (AI): Synthetic voice artifacts, missing breaths with robotic cadence, or pure synthetic waveform.
- 0 to 35 (Real): Distinct natural gasps/breaths, organic prosody shifts, authentic room acoustics.
- 36 to 65 (Moderate): Clean studio/podcast recording without conclusive AI artifacts.

Return ONLY valid JSON (0 = definitely genuine human/natural audio, 100 = definitely AI-generated):
{"explanation": "detailed acoustic forensic report citing the Acoustic Metrics and timestamps", "ai_probability": integer_between_0_and_100}`;

    const result = await analyzeAndFactCheckMedia(targetFilepath, "audio", prompt, "audio/wav");

    if (tempWavPath && fs.existsSync(tempWavPath)) {
        try { fs.unlinkSync(tempWavPath); } catch (e) {}
    }

    if (result.verdict === "Error") {
        let localScore = 50;
        let localExp = `[LOCAL ACOUSTIC FALLBACK] Cloud inference failed (${result.explanation}). Local acoustic telemetry:\n`;

        if (audioPauses !== -1) {
            if (audioPauses <= 1) {
                localScore = 82;
                localExp += "- 0 or 1 natural breath pauses detected; consistent with synthetic TTS or continuous tone.\n";
            } else {
                localScore = 30;
                localExp += `- ${audioPauses} natural pauses/breaths detected; consistent with human speech.\n`;
            }
            if (audioMeanRms !== -1 && audioMeanRms < 0.01) {
                localScore += 10;
                localExp += "- Very low/flat dynamic RMS.\n";
            }
            localScore = Math.min(100, localScore);
        } else {
            localExp += "- Acoustic metrics unavailable (FFmpeg unavailable or unreadable audio).\n";
        }

        result.trust_score = localScore;
        result.is_ai_generated = localScore > 65;
        result.verdict = localScore > 65 ? "AI" : (localScore <= 35 ? "Real" : "Moderate");
        result.explanation = localExp;
    } else if (heatmapB64) {
        result.heatmap_data = { spectrogram_b64: heatmapB64 };
    }

    result.forensic_metrics = [
        { label: "RMS Mean", value: audioMeanRms >= 0 ? audioMeanRms.toFixed(4) : "N/A", status: "normal" },
        { label: "RMS Variance", value: audioRmsVariance >= 0 ? audioRmsVariance.toFixed(5) : "N/A", status: audioRmsVariance >= 0 && audioRmsVariance < 0.0005 ? "warning" : "normal" },
        { label: "ZCR Mean", value: audioMeanZcr >= 0 ? audioMeanZcr.toFixed(4) : "N/A", status: "normal" },
        { label: "Breath Pauses", value: audioPauses >= 0 ? `${audioPauses}` : "N/A", status: audioPauses === 0 || audioPauses === 1 ? "warning" : "normal" }
    ];

    result.metadata = {
        filename: originalName || path.basename(filepath),
        detection_type: "audio",
        status: "processed"
    };

    return result;
}

async function analyzeTextWithGemini(text) {
    return analyzeTextForensics(text, withGeminiFailover);
}

function formatVerificationResponse(result, fallbackMeta) {
    return {
        trust_score: result.trust_score ?? 0,
        is_ai_generated: Boolean(result.is_ai_generated),
        verdict: result.verdict || "Error",
        explanation: result.explanation || "Processing failed.",
        heatmap_data: result.heatmap_data || null,
        metadata: result.metadata || fallbackMeta,
        news_references: result.news_references || null,
        reverse_context: result.reverse_context || null,
        sentence_highlights: result.sentence_highlights || null,
        forensic_metrics: result.forensic_metrics || null
    };
}

app.get("/health", (req, res) => {
    const keysCount = getConfiguredGeminiKeys().length;
    res.json({
        status: "ok",
        message: "Truth Lens Backend is running smoothly.",
        uptime_seconds: Math.floor((Date.now() - serverStartTime) / 1000),
        model: "gemini-3.5-flash",
        api_keys_configured: keysCount,
        modalities: ["image", "video", "audio", "text"]
    });
});

app.post("/verify/upload", upload.single('file'), async (req, res) => {
    const detection_type = req.body.detection_type;
    const file = req.file;

    if (!file) {
        return res.status(400).json({ error: "No file uploaded." });
    }
    
    if (!["video", "image", "audio", "text"].includes(detection_type?.toLowerCase())) {
        fs.unlinkSync(file.path);
        return res.status(400).json({ error: "Invalid detection type." });
    }

    let result = {};
    try {
        if (detection_type.toLowerCase() === "image") {
            result = await processImage(file.path, file.originalname, file.mimetype || "image/jpeg");
        } else if (detection_type.toLowerCase() === "audio") {
            result = await processAudio(file.path, file.originalname);
        } else if (detection_type.toLowerCase() === "video") {
            result = await processVideo(file.path, file.originalname, file.mimetype || "video/mp4");
        } else if (detection_type.toLowerCase() === "text") {
            const textContent = fs.readFileSync(file.path, 'utf8');
            result = await analyzeTextWithGemini(textContent);
            if (result.verdict !== "Error") {
                result.metadata = {
                    filename: file.originalname,
                    detection_type: "text",
                    size: fs.statSync(file.path).size,
                    processing_message: "Success"
                };
            }
        }
    } catch (e) {
        result = {
            status: "error",
            trust_score: 0.0,
            is_ai_generated: false,
            verdict: "Error",
            explanation: `Server processing error: ${e.message}`,
            heatmap_data: null
        };
    } finally {
        if (fs.existsSync(file.path)) {
            try { fs.unlinkSync(file.path); } catch (e) {}
        }
    }

    res.json(formatVerificationResponse(result, {
        filename: file.originalname,
        detection_type: detection_type,
        status: result.status || "processed"
    }));
});

app.post("/verify/text", async (req, res) => {
    try {
        const text = (req.body.text || "").trim().substring(0, 15000);
        if (!text) {
            return res.status(400).json({ error: "Text input cannot be empty." });
        }
        const result = await analyzeTextWithGemini(text);

        res.json(formatVerificationResponse(result, {
            filename: "Pasted Text",
            detection_type: "text",
            source: "pasted_text",
            status: result.verdict !== "Error" ? "processed" : "error"
        }));
    } catch (e) {
        res.json({
            trust_score: 0.0,
            is_ai_generated: false,
            verdict: "Error",
            explanation: `Text processing error: ${e.message}`,
            heatmap_data: null,
            metadata: {
                detection_type: "text",
                source: "pasted_text",
                status: "error"
            },
            news_references: null
        });
    }
});

function isBlockedHost(hostname) {
    const h = hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1' || h.endsWith('.local')) return true;
    const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4) {
        const [, a, b] = ipv4.map(Number);
        if (a === 10 || a === 127 || a === 0) return true;
        if (a === 169 && b === 254) return true;
        if (a === 192 && b === 168) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
    }
    return false;
}

function extractReadableTextFromHtml(html) {
    return html
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&nbsp;/gi, ' ')
        .replace(/&amp;/gi, '&')
        .replace(/&lt;/gi, '<')
        .replace(/&gt;/gi, '>')
        .replace(/&quot;/gi, '"')
        .replace(/\s+/g, ' ')
        .trim();
}

app.post("/verify/url", async (req, res) => {
    let tempFilePath = null;
    try {
        const rawUrl = (req.body.url || "").trim();
        const requestedType = (req.body.detection_type || "auto").toLowerCase();

        let parsedUrl;
        try {
            parsedUrl = new URL(rawUrl);
        } catch {
            return res.status(400).json({ error: "Please enter a valid http:// or https:// URL." });
        }

        if (!['http:', 'https:'].includes(parsedUrl.protocol) || isBlockedHost(parsedUrl.hostname)) {
            return res.status(400).json({ error: "Unsupported or restricted URL host." });
        }

        const response = await fetch(parsedUrl.toString(), {
            signal: AbortSignal.timeout(20000),
            headers: { 'User-Agent': 'TruthLens-Forensics/1.0' }
        });

        if (!response.ok) {
            return res.status(400).json({ error: `Could not fetch URL (HTTP ${response.status}).` });
        }

        const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        const urlFilename = path.basename(parsedUrl.pathname) || parsedUrl.hostname;

        let detectedKind = requestedType;
        if (detectedKind === 'auto') {
            if (contentType.startsWith('image/')) detectedKind = 'image';
            else if (contentType.startsWith('video/')) detectedKind = 'video';
            else if (contentType.startsWith('audio/')) detectedKind = 'audio';
            else detectedKind = 'text';
        }

        if (detectedKind === 'text' || contentType.startsWith('text/') || contentType.includes('json') || contentType.includes('xml')) {
            if (requestedType !== 'auto' && requestedType !== 'text') {
                return res.status(400).json({ error: `URL returned web/text content (${contentType || 'html'}) instead of a direct ${requestedType} file.` });
            }
            const rawBody = await response.text();
            const cleanText = contentType === 'text/plain' ? rawBody.trim() : extractReadableTextFromHtml(rawBody);
            if (!cleanText || cleanText.length < 20) {
                return res.status(400).json({ error: "Could not extract enough readable text from this URL." });
            }
            const result = await analyzeTextWithGemini(cleanText.substring(0, 15000));
            return res.json(formatVerificationResponse(result, {
                filename: parsedUrl.hostname + (parsedUrl.pathname !== '/' ? parsedUrl.pathname : ''),
                detection_type: "text",
                source: "url",
                status: result.verdict !== "Error" ? "processed" : "error"
            }));
        }

        const arrayBuf = await response.arrayBuffer();
        if (arrayBuf.byteLength > 35 * 1024 * 1024) {
            return res.status(400).json({ error: "Remote media exceeds the 35 MB analysis limit." });
        }
        tempFilePath = path.join(uploadDir, `url_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
        fs.writeFileSync(tempFilePath, Buffer.from(arrayBuf));

        let result;
        if (detectedKind === 'image') {
            result = await processImage(tempFilePath, urlFilename, contentType || 'image/jpeg');
        } else if (detectedKind === 'video') {
            result = await processVideo(tempFilePath, urlFilename, contentType || 'video/mp4');
        } else if (detectedKind === 'audio') {
            result = await processAudio(tempFilePath, urlFilename);
        } else {
            return res.status(400).json({ error: "Unsupported media type from URL." });
        }

        return res.json(formatVerificationResponse(result, {
            filename: urlFilename,
            detection_type: detectedKind,
            status: "processed"
        }));
    } catch (e) {
        return res.status(500).json({ error: `URL verification failed: ${e.message}` });
    } finally {
        if (tempFilePath && fs.existsSync(tempFilePath)) {
            try { fs.unlinkSync(tempFilePath); } catch {}
        }
    }
});

app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: `Upload error: ${err.message}` });
    }
    next(err);
});

app.listen(port, () => {
    console.log(`Backend running on http://localhost:${port}`);
});
