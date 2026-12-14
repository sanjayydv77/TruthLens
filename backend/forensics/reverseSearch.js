const GEO_USER_AGENT = 'TruthLens-Forensics/2.0 (https://github.com/sanjayydv77/TruthLens)';

function decodeXmlEntities(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

async function fetchGoogleNewsRss(query) {
  if (!query || query.trim().length < 2) return [];
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query.trim())}&hl=en&gl=US&ceid=US:en`;
    const res = await fetch(url, {
      signal: AbortSignal.timeout(4500),
      headers: { 'User-Agent': GEO_USER_AGENT },
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [];
    const itemRegex = /<item>([\s\S]*?)<\/item>/g;
    let match;
    while ((match = itemRegex.exec(xml)) !== null && items.length < 4) {
      const block = match[1];
      const rawTitle = decodeXmlEntities(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || '');
      const link = decodeXmlEntities(block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '');
      const pubDate = decodeXmlEntities(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '');
      const sourceTag = decodeXmlEntities(
        block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || ''
      );

      if (!link || !rawTitle) continue;
      let cleanTitle = rawTitle;
      let source = sourceTag || 'News Article';
      if (sourceTag && cleanTitle.endsWith(` - ${sourceTag}`)) {
        cleanTitle = cleanTitle.slice(0, -(` - ${sourceTag}`.length)).trim();
      } else if (!sourceTag && rawTitle.includes(' - ')) {
        const lastDash = rawTitle.lastIndexOf(' - ');
        source = rawTitle.slice(lastDash + 3).trim();
        cleanTitle = rawTitle.slice(0, lastDash).trim();
      }

      items.push({
        source,
        headline: cleanTitle,
        url: link,
        published_at: pubDate || undefined,
        relevance: `News coverage related to "${query.trim()}"`,
      });
    }
    return items;
  } catch {
    return [];
  }
}

async function fetchWikipediaSummary(query) {
  if (!query || query.trim().length < 2) return null;
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query.trim()
    )}&srlimit=1&format=json`;
    const searchRes = await fetch(searchUrl, {
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': GEO_USER_AGENT },
    });
    if (!searchRes.ok) return null;
    const searchData = await searchRes.json();
    const topTitle = searchData?.query?.search?.[0]?.title;
    if (!topTitle) return null;

    const summaryUrl = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      topTitle.replace(/ /g, '_')
    )}`;
    const sumRes = await fetch(summaryUrl, {
      signal: AbortSignal.timeout(4000),
      headers: { 'User-Agent': GEO_USER_AGENT },
    });
    if (!sumRes.ok) return null;
    const sumData = await sumRes.json();
    if (!sumData?.extract) return null;

    return {
      title: sumData.title || topTitle,
      extract: sumData.extract,
      url:
        sumData.content_urls?.desktop?.page ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(topTitle.replace(/ /g, '_'))}`,
    };
  } catch {
    return null;
  }
}

async function geocodePlaceOrGps(placeName, gpsCoords) {
  if (
    gpsCoords &&
    typeof gpsCoords.latitude === 'number' &&
    typeof gpsCoords.longitude === 'number'
  ) {
    const lat = Number(gpsCoords.latitude.toFixed(6));
    const lon = Number(gpsCoords.longitude.toFixed(6));
    const mapsUrl = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
    let displayName = `${lat}, ${lon}`;
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json`,
        {
          signal: AbortSignal.timeout(3500),
          headers: { 'User-Agent': GEO_USER_AGENT },
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.display_name) displayName = data.display_name;
      }
    } catch {
      // Keep raw coordinates if reverse geocode times out
    }
    return {
      place_name: placeName || displayName,
      address: displayName,
      coordinates: { lat, lon },
      google_maps_url: mapsUrl,
      source: 'EXIF GPS Metadata',
    };
  }

  if (!placeName || placeName.trim().length < 2) return null;

  const fallbackMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    placeName.trim()
  )}`;
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
        placeName.trim()
      )}&format=json&limit=1`,
      {
        signal: AbortSignal.timeout(3500),
        headers: { 'User-Agent': GEO_USER_AGENT },
      }
    );
    if (res.ok) {
      const results = await res.json();
      const first = Array.isArray(results) ? results[0] : null;
      if (first?.lat && first?.lon) {
        const lat = Number(Number(first.lat).toFixed(6));
        const lon = Number(Number(first.lon).toFixed(6));
        return {
          place_name: placeName.trim(),
          address: first.display_name || placeName.trim(),
          coordinates: { lat, lon },
          google_maps_url: `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`,
          source: 'Visual Landmark Recognition',
        };
      }
    }
  } catch {
    // Use name-based Google Maps search URL
  }

  return {
    place_name: placeName.trim(),
    address: placeName.trim(),
    coordinates: null,
    google_maps_url: fallbackMapsUrl,
    source: 'Visual Landmark Recognition',
  };
}

async function runReverseSearch(preExtractedIntel, options = {}) {
  const { gpsCoords = null } = options;

  const parsed = preExtractedIntel && typeof preExtractedIntel === 'object' ? preExtractedIntel : {};
  const visualIntel = {
    scene_summary: String(parsed.scene_summary || '').trim(),
    place_or_landmark: String(parsed.place_or_landmark || '').trim(),
    event_or_speech: String(parsed.event_or_speech || '').trim(),
    notable_people: Array.isArray(parsed.notable_people)
      ? parsed.notable_people.map(String).filter(Boolean).slice(0, 5)
      : [],
    visible_text: String(parsed.visible_text || '').trim(),
    search_queries: Array.isArray(parsed.search_queries)
      ? parsed.search_queries.map(String).filter(Boolean).slice(0, 2)
      : [],
  };

  const primaryQuery =
    visualIntel.search_queries[0] ||
    visualIntel.event_or_speech ||
    [visualIntel.notable_people[0], visualIntel.place_or_landmark].filter(Boolean).join(' ') ||
    visualIntel.place_or_landmark;

  const secondaryQuery =
    visualIntel.search_queries[1] && visualIntel.search_queries[1] !== primaryQuery
      ? visualIntel.search_queries[1]
      : visualIntel.place_or_landmark && visualIntel.place_or_landmark !== primaryQuery
      ? visualIntel.place_or_landmark
      : '';

  const wikiQuery =
    visualIntel.event_or_speech ||
    visualIntel.place_or_landmark ||
    visualIntel.notable_people[0] ||
    '';

  const [geoResult, news1, news2, wikiResult] = await Promise.all([
    geocodePlaceOrGps(visualIntel.place_or_landmark, gpsCoords),
    fetchGoogleNewsRss(primaryQuery),
    fetchGoogleNewsRss(secondaryQuery),
    fetchWikipediaSummary(wikiQuery),
  ]);

  // Deduplicate news articles by URL/headline
  const seenUrls = new Set();
  const newsReferences = [];
  for (const item of [...news1, ...news2]) {
    if (!seenUrls.has(item.url) && newsReferences.length < 5) {
      seenUrls.add(item.url);
      newsReferences.push(item);
    }
  }

  // Include Wikipedia reference if matched and room available
  if (wikiResult && !seenUrls.has(wikiResult.url)) {
    newsReferences.unshift({
      source: 'Wikipedia',
      headline: wikiResult.title,
      url: wikiResult.url,
      relevance: wikiResult.extract.slice(0, 200) + (wikiResult.extract.length > 200 ? '...' : ''),
    });
  }

  const reverseContext = {
    summary: visualIntel.scene_summary || null,
    event_or_speech: visualIntel.event_or_speech || null,
    notable_people: visualIntel.notable_people,
    visible_text: visualIntel.visible_text || null,
    location: geoResult,
    wikipedia: wikiResult,
    search_query_used: primaryQuery || null,
  };

  return {
    reverse_context: reverseContext,
    news_references: newsReferences.slice(0, 5),
  };
}

module.exports = { runReverseSearch };
