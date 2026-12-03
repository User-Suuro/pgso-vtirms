import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const DAET_CAPITOL_LAT = 14.1166;
const DAET_CAPITOL_LON = 122.9553;

const querySchema = z.object({
  originLat: z.coerce.number().min(-90).max(90).default(DAET_CAPITOL_LAT),
  originLon: z.coerce.number().min(-180).max(180).default(DAET_CAPITOL_LON),
  destLat: z.coerce.number().min(-90).max(90),
  destLon: z.coerce.number().min(-180).max(180),
});

interface CachedGeometry {
  coordinates: [number, number][]; // [lat, lon][]
  distanceKm: number;
  durationMinutes: number;
  provider: string;
  cachedAt: number;
}

const routeGeometryCache = new Map<string, CachedGeometry>();
const MAX_CACHE_ENTRIES = 120;

function makeCacheKey(oLat: number, oLon: number, dLat: number, dLon: number): string {
  return `${oLat.toFixed(4)},${oLon.toFixed(4)}->${dLat.toFixed(4)},${dLon.toFixed(4)}`;
}

async function fetchOsrmGeometry(
  baseUrl: string,
  provider: string,
  oLat: number,
  oLon: number,
  dLat: number,
  dLon: number
): Promise<Omit<CachedGeometry, "cachedAt"> | null> {
  try {
    const url = `${baseUrl}/${oLon},${oLat};${dLon},${dLat}?overview=full&geometries=geojson`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);

    if (!res.ok) return null;
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates?: [number, number][] };
      }>;
    };

    const route = data.routes?.[0];
    const geoCoords = route?.geometry?.coordinates;
    if (data.code !== "Ok" || !route || !Array.isArray(geoCoords) || geoCoords.length < 2) {
      return null;
    }

    // GeoJSON returns [lon, lat]; Leaflet expects [lat, lon]
    const coordinates: [number, number][] = geoCoords.map(([lon, lat]) => [lat, lon]);
    return {
      coordinates,
      distanceKm: Math.round((route.distance / 1000) * 10) / 10,
      durationMinutes: Math.round(route.duration / 60),
      provider,
    };
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const parsed = querySchema.safeParse({
    originLat: searchParams.get("originLat") ?? DAET_CAPITOL_LAT,
    originLon: searchParams.get("originLon") ?? DAET_CAPITOL_LON,
    destLat: searchParams.get("destLat") ?? searchParams.get("lat"),
    destLon: searchParams.get("destLon") ?? searchParams.get("lon"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      { success: false, error: "Invalid route coordinates" },
      { status: 400 }
    );
  }

  const { originLat, originLon, destLat, destLon } = parsed.data;
  const key = makeCacheKey(originLat, originLon, destLat, destLon);
  const cached = routeGeometryCache.get(key);
  if (cached) {
    return NextResponse.json({
      success: true,
      ...cached,
      fromCache: true,
    });
  }

  const result =
    (await fetchOsrmGeometry(
      "https://router.project-osrm.org/route/v1/driving",
      "osrm_primary",
      originLat,
      originLon,
      destLat,
      destLon
    )) ??
    (await fetchOsrmGeometry(
      "https://routing.openstreetmap.de/routed-car/route/v1/driving",
      "osm_de_mirror",
      originLat,
      originLon,
      destLat,
      destLon
    ));

  if (!result) {
    return NextResponse.json({
      success: false,
      coordinates: [
        [originLat, originLon],
        [destLat, destLon],
      ],
      provider: "fallback_direct",
    });
  }

  if (routeGeometryCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = routeGeometryCache.keys().next().value;
    if (firstKey) routeGeometryCache.delete(firstKey);
  }
  routeGeometryCache.set(key, { ...result, cachedAt: Date.now() });

  return NextResponse.json({
    success: true,
    ...result,
    fromCache: false,
  });
}
