const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const exifr = require('exifr');

const AI_META_REGEX =
  /midjourney|dall-e|dalle|openai|stable diffusion|automatic1111|comfyui|invokeai|novelai|firefly|imagen|flux|trainedalgorithmicmedia|generative|bing image creator|ideogram|leonardo\.ai/i;

const GENERATIVE_DIMS = new Set([
  '512x512',
  '768x768',
  '1024x1024',
  '1024x1792',
  '1792x1024',
  '896x1152',
  '1152x896',
  '832x1216',
  '1216x832',
  '1344x768',
  '768x1344',
  '1408x768',
  '768x1408',
]);

async function computePixelAndElaSignals(filepath) {
  const image = sharp(filepath);
  const meta = await image.metadata();
  const width = meta.width || 0;
  const height = meta.height || 0;
  const dimKey = `${width}x${height}`;
  const isGenerativeResolution = GENERATIVE_DIMS.has(dimKey);

  // Resize normalized copy for fast, consistent Laplacian & ELA computation
  const targetWidth = Math.min(width || 512, 512);
  const { data: gray, info: grayInfo } = await sharp(filepath)
    .resize({ width: targetWidth, withoutEnlargement: true })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w = grayInfo.width;
  const h = grayInfo.height;
  let sum = 0;
  let sumSq = 0;
  let count = 0;

  // 4x4 grid block variances to measure spatial noise uniformity
  const gridCols = 4;
  const gridRows = 4;
  const blockSum = new Float64Array(gridCols * gridRows);
  const blockSumSq = new Float64Array(gridCols * gridRows);
  const blockCount = new Uint32Array(gridCols * gridRows);

  for (let y = 1; y < h - 1; y++) {
    const by = Math.min(gridRows - 1, Math.floor((y * gridRows) / h));
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = gray[i - 1] + gray[i + 1] + gray[i - w] + gray[i + w] - 4 * gray[i];
      sum += lap;
      sumSq += lap * lap;
      count++;

      const bx = Math.min(gridCols - 1, Math.floor((x * gridCols) / w));
      const bIdx = by * gridCols + bx;
      blockSum[bIdx] += lap;
      blockSumSq[bIdx] += lap * lap;
      blockCount[bIdx]++;
    }
  }

  const mean = count > 0 ? sum / count : 0;
  const globalVariance = count > 0 ? sumSq / count - mean * mean : 0;

  const blockVars = [];
  for (let b = 0; b < gridCols * gridRows; b++) {
    if (blockCount[b] > 0) {
      const bm = blockSum[b] / blockCount[b];
      blockVars.push(Math.max(0, blockSumSq[b] / blockCount[b] - bm * bm));
    }
  }
  const avgBlockVar =
    blockVars.length > 0 ? blockVars.reduce((a, b) => a + b, 0) / blockVars.length : 0;
  const blockVarStd =
    blockVars.length > 1
      ? Math.sqrt(
          blockVars.reduce((s, v) => s + Math.pow(v - avgBlockVar, 2), 0) / blockVars.length
        )
      : 0;
  const spatialNoiseCV = avgBlockVar > 0 ? blockVarStd / avgBlockVar : 0;

  // ELA Approximation: re-compress normalized RGB at JPEG Q90 and measure pixel delta
  const { data: origRgb, info: rgbInfo } = await sharp(filepath)
    .resize({ width: targetWidth, withoutEnlargement: true })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const recompressedJpeg = await sharp(origRgb, {
    raw: { width: rgbInfo.width, height: rgbInfo.height, channels: 3 },
  })
    .jpeg({ quality: 90 })
    .toBuffer();

  const { data: recompRgb } = await sharp(recompressedJpeg)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  let elaSum = 0;
  let elaSq = 0;
  const len = Math.min(origRgb.length, recompRgb.length);
  for (let i = 0; i < len; i++) {
    const diff = Math.abs(origRgb[i] - recompRgb[i]);
    elaSum += diff;
    elaSq += diff * diff;
  }
  const elaMean = len > 0 ? elaSum / len : 0;
  const elaStd = len > 0 ? Math.sqrt(Math.max(0, elaSq / len - elaMean * elaMean)) : 0;

  return {
    width,
    height,
    format: meta.format || 'unknown',
    isGenerativeResolution,
    globalVariance: Number(globalVariance.toFixed(2)),
    spatialNoiseCV: Number(spatialNoiseCV.toFixed(2)),
    elaMean: Number(elaMean.toFixed(2)),
    elaStd: Number(elaStd.toFixed(2)),
  };
}

async function inspectMetadataAndProvenance(filepath) {
  let foundHardware = false;
  let hasAiSoftware = false;
  let hasC2pa = false;
  let hardwareSummary = 'None';
  let gpsCoords = null;
  const tagsFound = [];

  try {
    const [exif, gps] = await Promise.all([
      exifr.parse(filepath, {
        tiff: true,
        exif: true,
        xmp: true,
        iptc: true,
        icc: false,
      }),
      exifr.gps(filepath).catch(() => null),
    ]);

    if (gps && typeof gps.latitude === 'number' && typeof gps.longitude === 'number') {
      gpsCoords = { latitude: gps.latitude, longitude: gps.longitude };
      tagsFound.push(`EXIF GPS: ${gps.latitude.toFixed(4)}, ${gps.longitude.toFixed(4)}`);
    }

    if (exif) {
      const hardwareFields = ['Make', 'Model', 'LensModel', 'ExposureTime', 'FNumber', 'ISO', 'FocalLength'];
      const presentHw = [];
      for (const f of hardwareFields) {
        if (exif[f] !== undefined && exif[f] !== null) {
          presentHw.push(`${f}=${exif[f]}`);
          if (f === 'Make' || f === 'Model' || f === 'LensModel') foundHardware = true;
        }
      }
      if (presentHw.length > 0) {
        hardwareSummary = [exif.Make, exif.Model].filter(Boolean).join(' ') || presentHw[0];
        tagsFound.push(`Camera tags: ${presentHw.slice(0, 4).join(', ')}`);
      }

      const serialized = JSON.stringify(exif);
      if (AI_META_REGEX.test(serialized)) {
        hasAiSoftware = true;
        tagsFound.push('Explicit AI generator tag detected in EXIF/XMP');
      }
    }
  } catch {
    // Non-fatal: many social/PNG files lack EXIF
  }

  // Raw header/chunk scan for C2PA JUMBF manifests or PNG Stable Diffusion/ComfyUI chunks
  try {
    const fd = fs.openSync(filepath, 'r');
    const stat = fs.fstatSync(fd);
    const readSize = Math.min(stat.size, 256 * 1024);
    const buf = Buffer.alloc(readSize);
    fs.readSync(fd, buf, 0, readSize, 0);
    fs.closeSync(fd);

    const ascii = buf.toString('latin1');
    if (/c2pa|jumb|contentauth/i.test(ascii)) {
      hasC2pa = true;
      tagsFound.push('C2PA Content Credentials manifest marker present');
    }
    if (AI_META_REGEX.test(ascii)) {
      hasAiSoftware = true;
      tagsFound.push('AI workflow/prompt metadata embedded in file chunks');
    }
  } catch {
    // Ignore file scan errors
  }

  return { foundHardware, hasAiSoftware, hasC2pa, hardwareSummary, gpsCoords, tagsFound };
}

async function queryHuggingFaceImageDetector(filepath) {
  const hfKey = process.env.HUGGINGFACE_API_KEY;
  if (!hfKey || hfKey.includes('your_')) return null;

  try {
    const imgBuf = await sharp(filepath)
      .resize({ width: 512, withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toBuffer();

    const res = await fetch(
      'https://router.huggingface.co/hf-inference/models/umm-maybe/AI-image-detector',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfKey}`,
          'Content-Type': 'image/jpeg',
        },
        body: imgBuf,
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const list = Array.isArray(data) ? data : [];
    const aiEntry = list.find((item) => /artificial|ai|fake/i.test(item?.label || ''));
    if (aiEntry && typeof aiEntry.score === 'number') {
      return Math.round(aiEntry.score * 100);
    }
    return null;
  } catch {
    return null;
  }
}

async function analyzeImageForensics(
  filepath,
  originalName,
  mimeType,
  analyzeAndFactCheckMedia
) {
  let pixelSignals = {
    width: 0,
    height: 0,
    format: 'unknown',
    isGenerativeResolution: false,
    globalVariance: -1,
    spatialNoiseCV: -1,
    elaMean: -1,
    elaStd: -1,
  };
  let metaSignals = {
    foundHardware: false,
    hasAiSoftware: false,
    hasC2pa: false,
    hardwareSummary: 'None',
    tagsFound: [],
  };

  try {
    [pixelSignals, metaSignals] = await Promise.all([
      computePixelAndElaSignals(filepath).catch(() => pixelSignals),
      inspectMetadataAndProvenance(filepath),
    ]);
  } catch {
    // Continue with defaults
  }

  const hfPromise = queryHuggingFaceImageDetector(filepath);

  const forensicReportBlock = [
    '[SYSTEM PIXEL, ELA & PROVENANCE TELEMETRY]',
    `- Dimensions: ${pixelSignals.width}x${pixelSignals.height} (${pixelSignals.format})${
      pixelSignals.isGenerativeResolution ? ' [Matches common Diffusion native resolution]' : ''
    }`,
    `- Laplacian Noise Variance: ${pixelSignals.globalVariance} | Spatial Grid CV: ${pixelSignals.spatialNoiseCV}`,
    `- ELA Compression Delta: mean=${pixelSignals.elaMean}, std=${pixelSignals.elaStd}`,
    `- Camera Hardware EXIF: ${metaSignals.foundHardware ? metaSignals.hardwareSummary : 'None (note: WhatsApp/social platforms strip EXIF)'}`,
    `- Explicit AI Metadata/Chunks: ${metaSignals.hasAiSoftware ? 'DETECTED' : 'Not found'}`,
    `- C2PA Content Credentials: ${metaSignals.hasC2pa ? 'Marker detected' : 'None'}`,
    metaSignals.tagsFound.length ? `- Metadata Notes: ${metaSignals.tagsFound.join(' | ')}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const prompt = `You are a senior digital image forensics analyst at TruthLens.
Determine whether this image is AI-generated/synthesized or a genuine real-world photograph.

${forensicReportBlock}

━━━ MULTI-LAYER FORENSIC CHECKLIST ━━━
1. WATERMARKS & PROVENANCE: Check corners/edges for AI platform marks (Gemini sparkle, DALL-E squares, Midjourney/Bing/Grok marks) and respect any explicit AI metadata detected above.
2. ANATOMICAL & STRUCTURAL COHERENCE: Inspect fingers, hands, teeth, ears, hair strand continuity, eye catchlights/pupils, fabric folds, and eyeglasses symmetry.
3. TEXT & SYMBOLS: Check background signs, labels, license plates, or UI text for garbled/warped glyphs.
4. LIGHTING, PHYSICS & OPTICS: Inspect shadows, specular reflections, perspective lines, and whether bokeh/depth-of-field matches physical optics vs synthetic smooth diffusion.
5. SKIN & MICRO-TEXTURE: Look for waxy/plastic airbrushed skin, overly symmetric pores, or repeating GAN/diffusion textures, while distinguishing genuine social-media JPEG compression from AI synthesis.

━━━ CALIBRATED SCORING GUIDE ━━━
- 70 to 100 (AI Generated): Clear visual AI artifacts (anatomy, garbled text, impossible reflections, synthetic diffusion sheen), AI watermark, OR explicit AI metadata. (Watermark is NOT required to score >70 when visual/forensic proof is strong.)
- 36 to 69 (Moderate / Uncertain): Heavily compressed/reposted image without EXIF and without clear visual proof either way, OR heavily retouched photography.
- 0 to 35 (Real Photograph): Genuine physical camera EXIF OR unmistakable optical realism, natural sensor noise, coherent micro-details, and zero generative artifacts.

Return a valid JSON object (NOTE: 0 = definitely real camera photo, 100 = definitely AI-generated) including:
{"explanation": "Detailed forensic report referencing specific visual evidence and the pixel/metadata telemetry above.", "ai_probability": integer_between_0_and_100}`;

  const [geminiMediaResult, hfAiScore] = await Promise.all([
    analyzeAndFactCheckMedia(filepath, 'image', prompt, mimeType || 'image/jpeg', {
      gpsCoords: metaSignals.gpsCoords,
    }),
    hfPromise,
  ]);

  let finalResult = geminiMediaResult;

  if (finalResult.verdict === 'Error') {
    let localScore = 50;
    const reasons = [`[LOCAL FORENSICS FALLBACK] Cloud analysis unavailable (${finalResult.explanation}).`];

    if (metaSignals.hasAiSoftware) {
      localScore = 95;
      reasons.push('Explicit AI generator metadata/chunk detected.');
    } else if (metaSignals.foundHardware) {
      localScore = 20;
      reasons.push(`Camera hardware EXIF verified (${metaSignals.hardwareSummary}).`);
    } else {
      if (pixelSignals.isGenerativeResolution) {
        localScore += 15;
        reasons.push(`Native generative resolution (${pixelSignals.width}x${pixelSignals.height}).`);
      }
      if (pixelSignals.globalVariance !== -1 && pixelSignals.globalVariance < 80) {
        localScore += 15;
        reasons.push('Very low Laplacian noise variance (smooth synthetic or compressed surface).');
      }
      if (hfAiScore !== null) {
        localScore = Math.round(localScore * 0.4 + hfAiScore * 0.6);
        reasons.push(`Auxiliary CNN image detector score: ${hfAiScore}%.`);
      }
    }

    localScore = Math.max(0, Math.min(100, localScore));
    finalResult.trust_score = localScore;
    finalResult.is_ai_generated = localScore > 65;
    finalResult.verdict = localScore > 65 ? 'AI' : localScore <= 35 ? 'Real' : 'Moderate';
    finalResult.explanation = reasons.join(' ');
  } else {
    // Fuse deterministic hard metadata/CNN evidence when available
    let calibrated = finalResult.trust_score;
    if (metaSignals.hasAiSoftware) {
      calibrated = Math.max(calibrated, 92);
    } else if (hfAiScore !== null) {
      calibrated = Math.round(calibrated * 0.8 + hfAiScore * 0.2);
    }
    calibrated = Math.max(0, Math.min(100, calibrated));
    finalResult.trust_score = calibrated;
    finalResult.is_ai_generated = calibrated > 65;
    finalResult.verdict = calibrated > 65 ? 'AI' : calibrated <= 35 ? 'Real' : 'Moderate';
  }

  finalResult.forensic_metrics = [
    {
      label: 'Camera EXIF',
      value: metaSignals.foundHardware ? metaSignals.hardwareSummary : 'None',
      status: metaSignals.foundHardware ? 'normal' : 'warning',
    },
    {
      label: 'Noise Variance',
      value: pixelSignals.globalVariance >= 0 ? `${pixelSignals.globalVariance}` : 'N/A',
      status:
        pixelSignals.globalVariance >= 0 && pixelSignals.globalVariance < 80
          ? 'warning'
          : 'normal',
    },
    {
      label: 'ELA Delta',
      value: pixelSignals.elaMean >= 0 ? `${pixelSignals.elaMean} (±${pixelSignals.elaStd})` : 'N/A',
      status: 'normal',
    },
    {
      label: hfAiScore !== null ? 'CNN Auxiliary' : 'Resolution',
      value:
        hfAiScore !== null
          ? `${hfAiScore}% AI`
          : pixelSignals.width
          ? `${pixelSignals.width}x${pixelSignals.height}`
          : 'Unknown',
      status:
        metaSignals.hasAiSoftware || (hfAiScore !== null && hfAiScore > 65)
          ? 'alert'
          : pixelSignals.isGenerativeResolution
          ? 'warning'
          : 'normal',
    },
  ];

  finalResult.metadata = {
    filename: originalName || path.basename(filepath),
    detection_type: 'image',
    status: 'processed',
  };

  return finalResult;
}

module.exports = { analyzeImageForensics };
