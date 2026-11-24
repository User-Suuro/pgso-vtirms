import { NextRequest, NextResponse } from "next/server";
import {
  searchDatabaseLocations,
  saveLocationToDatabase,
  type GeoLocationItem,
} from "@/lib/geo-service";

export type GeoLocationResult = GeoLocationItem;

// In-memory instant cache for frequent search queries
const searchCache = new Map<string, { timestamp: number; data: GeoLocationResult[]; source: string }>();
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

interface NominatimApiResponseItem {
  place_id?: number | string;
  name?: string;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  address?: {
    city?: string;
    town?: string;
    municipality?: string;
    village?: string;
    suburb?: string;
    state?: string;
    province?: string;
    region?: string;
  };
}

interface PhotonApiResponseFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number | string;
    name?: string;
    city?: string;
    town?: string;
    district?: string;
    county?: string;
    locality?: string;
    state?: string;
    countrycode?: string;
    country?: string;
    street?: string;
    type?: string;
    osm_value?: string;
  };
}

interface OpenMeteoApiResponseItem {
  id?: number | string;
  name?: string;
  country_code?: string;
  country?: string;
  admin1?: string;
  admin2?: string;
  admin3?: string;
  latitude: number;
  longitude: number;
}

interface LocationIqApiResponseItem {
  place_id?: number | string;
  display_name: string;
  lat: string;
  lon: string;
  type?: string;
  address?: {
    city?: string;
    town?: string;
    municipality?: string;
    state?: string;
  };
}

// Provider 1: OpenStreetMap Nominatim
async function searchNominatim(query: string): Promise<GeoLocationResult[]> {
  try {
    const searchQuery = query.toLowerCase().includes("philippines") ? query : `${query}, Philippines`;
    const nominatimUrl = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      searchQuery
    )}&format=json&addressdetails=1&limit=12&countrycodes=ph`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(nominatimUrl, {
      headers: {
        "User-Agent": "PGSO-VTIRMS/1.0 (pgso-vtirms@camarinesnorte.gov.ph)",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return [];

    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return (data as NominatimApiResponseItem[]).map((item) => {
      const addr = item.address || {};
      const municipality =
        addr.city || addr.town || addr.municipality || addr.village || addr.suburb || "Bicol";
      const province = addr.state || addr.province || addr.region || "Camarines Norte";
      const name = item.name || item.display_name.split(",")[0] || query;

      return {
        id: `osm-${item.place_id || Math.random().toString(36).substring(7)}`,
        name,
        fullAddress: item.display_name,
        municipality,
        province,
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
        type: item.type || "location",
        isLocalPreset: false,
        fromDatabase: false,
      };
    });
  } catch {
    return [];
  }
}

// Provider 2: Photon by Komoot (Free OpenStreetMap-powered geocoder with local coordinate bias)
async function searchPhoton(query: string): Promise<GeoLocationResult[]> {
  try {
    // Geographic bias centered on Camarines Norte: 14.1166° N, 122.9553° E
    const photonUrl = `https://photon.komoot.io/api/?q=${encodeURIComponent(
      query
    )}&lat=14.1166&lon=122.9553&limit=12&lang=en`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(photonUrl, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return [];

    const data = await res.json();
    if (!data || !Array.isArray(data.features)) return [];

    return (data.features as PhotonApiResponseFeature[])
      .filter((f) => {
        const p = f.properties || {};
        const countryCode = (p.countrycode || "").toUpperCase();
        const country = (p.country || "").toLowerCase();
        return countryCode === "PH" || country.includes("philippines");
      })
      .map((f) => {
        const p = f.properties || {};
        const coords = f.geometry?.coordinates || [122.9553, 14.1166];
        const lon = coords[0];
        const lat = coords[1];
        const name = p.name || query;
        const municipality =
          p.city || p.town || p.district || p.county || p.locality || p.state || "Camarines Norte";
        const province = p.state || "Camarines Norte";
        const fullAddress = [p.name, p.street, municipality, province, "Philippines"]
          .filter(Boolean)
          .join(", ");

        return {
          id: `photon-${p.osm_id || Math.random().toString(36).substring(7)}`,
          name,
          fullAddress,
          municipality,
          province,
          lat,
          lon,
          type: p.type || p.osm_value || "landmark",
          isLocalPreset: false,
          fromDatabase: false,
        };
      });
  } catch {
    return [];
  }
}

// Provider 3: Open-Meteo Geocoding API (Fast, free, no API key required, 10,000 queries/day)
async function searchOpenMeteo(query: string): Promise<GeoLocationResult[]> {
  try {
    const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
      query
    )}&count=6&language=en&format=json`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return [];

    const data = await res.json();
    if (!data || !Array.isArray(data.results)) return [];

    return (data.results as OpenMeteoApiResponseItem[])
      .filter((r) => r.country_code === "PH" || (r.country || "").toLowerCase().includes("philippines"))
      .map((r) => {
        const name = r.name || query;
        const municipality =
          r.admin3?.replace(/^Municipality of /i, "") ||
          r.admin2?.replace(/^Province of /i, "") ||
          "Camarines Norte";
        const province = r.admin2?.replace(/^Province of /i, "") || r.admin1 || "Camarines Norte";
        const fullAddress = [name, municipality, province, "Philippines"].filter(Boolean).join(", ");

        return {
          id: `openmeteo-${r.id || Math.random().toString(36).substring(7)}`,
          name,
          fullAddress,
          municipality,
          province,
          lat: r.latitude,
          lon: r.longitude,
          type: "administrative",
          isLocalPreset: false,
          fromDatabase: false,
        };
      });
  } catch {
    return [];
  }
}

// Provider 4: LocationIQ (Activated if LOCATIONIQ_API_KEY environment variable is set)
async function searchLocationIQ(query: string, apiKey: string): Promise<GeoLocationResult[]> {
  try {
    const url = `https://us1.locationiq.com/v1/search?key=${encodeURIComponent(
      apiKey
    )}&q=${encodeURIComponent(query)}&format=json&countrycodes=ph&limit=6`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!res.ok) return [];

    const data = await res.json();
    if (!Array.isArray(data)) return [];

    return (data as LocationIqApiResponseItem[]).map((item) => {
      const addr = item.address || {};
      const municipality = addr.city || addr.town || addr.municipality || "Camarines Norte";
      const province = addr.state || "Camarines Norte";
      const name = item.display_name.split(",")[0] || query;

      return {
        id: `locationiq-${item.place_id || Math.random().toString(36).substring(7)}`,
        name,
        fullAddress: item.display_name,
        municipality,
        province,
        lat: parseFloat(item.lat),
        lon: parseFloat(item.lon),
        type: item.type || "location",
        isLocalPreset: false,
        fromDatabase: false,
      };
    });
  } catch {
    return [];
  }
}

import { z } from "zod";

const geoSearchSchema = z.object({
  q: z.string().default("").transform((val) => val.trim()),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parseResult = geoSearchSchema.safeParse({
    q: searchParams.get("q") ?? "",
  });

  if (!parseResult.success) {
    return NextResponse.json(
      { success: false, error: "Invalid search query parameter" },
      { status: 400 }
    );
  }

  const query = parseResult.data.q;
  const queryLower = query.toLowerCase();

  // 1. Fast in-memory check (0ms)
  const cached = searchCache.get(queryLower);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return NextResponse.json({
      success: true,
      query,
      results: cached.data,
      source: cached.source,
    });
  }

  // 2. Query Local Database first (Preloaded + Previously Cached Locations)
  let dbResults: GeoLocationResult[] = [];
  try {
    dbResults = await searchDatabaseLocations(query, query ? 12 : 16);
  } catch (err) {
    console.warn("Database geo search warning:", err);
  }

  // If query is empty (focus state) or 1 char, return curated provincial & regional destinations immediately
  if (!query || query.length < 2 || dbResults.length >= 12) {
    searchCache.set(queryLower, { timestamp: Date.now(), data: dbResults, source: "database" });
    return NextResponse.json({
      success: true,
      query,
      results: dbResults,
      source: "database",
      cachedCount: dbResults.length,
    });
  }

  // 3. Cascading Multi-Provider External Fallback Engine (merges with local DB results)
  const forceProvider = searchParams.get("forceProvider")?.toLowerCase();
  let externalResults: GeoLocationResult[] = [];
  let successfulProvider = "database";

  if (forceProvider === "photon") {
    externalResults = await searchPhoton(query);
    successfulProvider = "photon";
  } else if (forceProvider === "open_meteo") {
    externalResults = await searchOpenMeteo(query);
    successfulProvider = "open_meteo";
  } else if (forceProvider === "nominatim") {
    externalResults = await searchNominatim(query);
    successfulProvider = "nominatim";
  } else {
    // Tier 1 + 2 in parallel for broader Philippinebarangay, landmark, and street coverage
    const [nominatimHits, photonHits] = await Promise.all([
      searchNominatim(query),
      searchPhoton(query),
    ]);
    externalResults = [...photonHits, ...nominatimHits];
    if (photonHits.length > 0 && nominatimHits.length > 0) {
      successfulProvider = "nominatim+photon";
    } else if (nominatimHits.length > 0) {
      successfulProvider = "nominatim";
    } else if (photonHits.length > 0) {
      successfulProvider = "photon";
    }

    // Tier 3: Open-Meteo Geocoding fallback
    if (externalResults.length === 0) {
      externalResults = await searchOpenMeteo(query);
      if (externalResults.length > 0) {
        successfulProvider = "open_meteo";
      }
    }

    // Tier 4: LocationIQ (If user provided an API key in .env.local)
    const locationIqKey = process.env.LOCATIONIQ_API_KEY;
    if (externalResults.length === 0 && locationIqKey) {
      externalResults = await searchLocationIQ(query, locationIqKey);
      if (externalResults.length > 0) {
        successfulProvider = "locationiq";
      }
    }
  }

  // Asynchronously save any newly discovered external locations into the local database
  // so they are cached permanently for all future requests
  if (externalResults.length > 0) {
    externalResults.forEach((loc) => {
      saveLocationToDatabase({
        name: loc.name,
        fullAddress: loc.fullAddress,
        municipality: loc.municipality,
        province: loc.province,
        latitude: loc.lat,
        longitude: loc.lon,
        locationType: loc.type,
      }).catch(() => {});
    });
  }

  // Merge & deduplicate results (database items take precedence over external results)
  const combinedMap = new Map<string, GeoLocationResult>();
  dbResults.forEach((r) => {
    const key = `${r.name.toLowerCase().trim()}::${(r.municipality || "").toLowerCase().trim()}`;
    combinedMap.set(key, r);
  });
  externalResults.forEach((r) => {
    const key = `${r.name.toLowerCase().trim()}::${(r.municipality || "").toLowerCase().trim()}`;
    if (!combinedMap.has(key)) {
      combinedMap.set(key, r);
    }
  });

  const finalResults = Array.from(combinedMap.values()).slice(0, 16);
  const finalSource = dbResults.length > 0 && externalResults.length > 0 ? "hybrid" : successfulProvider;

  // Store in memory cache
  searchCache.set(queryLower, { timestamp: Date.now(), data: finalResults, source: finalSource });

  return NextResponse.json({
    success: true,
    query,
    results: finalResults,
    source: finalSource,
    activeProvider: successfulProvider,
  });
}
