import { NextRequest, NextResponse } from "next/server";
import { getCachedRoute, saveRouteToDatabase } from "@/lib/geo-service";

// Default Provincial Seat: Provincial Capitol Compound, Daet, Camarines Norte
const DAET_CAPITOL_LAT = 14.1166;
const DAET_CAPITOL_LON = 122.9553;
const DEFAULT_ORIGIN_NAME = "PGSO Provincial Capitol Compound, Daet, Camarines Norte";

// Average fuel consumption for provincial government vehicles (L300, Hilux, Innova, Coaster): ~8.5 km/liter
const KM_PER_LITER = 8.5;

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatDuration(minutes: number): string {
  if (minutes < 60) {
    return `${Math.max(1, Math.round(minutes))} mins`;
  }
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  return mins > 0 ? `${hrs} hr ${mins} mins` : `${hrs} hr`;
}

// Provider 1: Project OSRM Primary Public Server
async function fetchOsrmPrimary(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number
): Promise<{ distanceKm: number; durationMinutes: number } | null> {
  try {
    const url = `http://router.project-osrm.org/route/v1/driving/${originLon},${originLat};${destLon},${destLat}?overview=false`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data.code === "Ok" && data.routes && data.routes[0]) {
        return {
          distanceKm: Math.round((data.routes[0].distance / 1000) * 10) / 10,
          durationMinutes: Math.round(data.routes[0].duration / 60),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

// Provider 2: OpenStreetMap Germany Public Routing Mirror
async function fetchOsmDeMirror(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number
): Promise<{ distanceKm: number; durationMinutes: number } | null> {
  try {
    const url = `https://routing.openstreetmap.de/routed-car/route/v1/driving/${originLon},${originLat};${destLon},${destLat}?overview=false`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data.code === "Ok" && data.routes && data.routes[0]) {
        return {
          distanceKm: Math.round((data.routes[0].distance / 1000) * 10) / 10,
          durationMinutes: Math.round(data.routes[0].duration / 60),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

// Provider 3: LocationIQ Directions API (If LOCATIONIQ_API_KEY is configured in .env.local)
async function fetchLocationIqRoute(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number,
  apiKey: string
): Promise<{ distanceKm: number; durationMinutes: number } | null> {
  try {
    const url = `https://us1.locationiq.com/v1/directions/driving/${originLon},${originLat};${destLon},${destLat}?key=${encodeURIComponent(
      apiKey
    )}&overview=false`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);

    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      if (data.code === "Ok" && data.routes && data.routes[0]) {
        return {
          distanceKm: Math.round((data.routes[0].distance / 1000) * 10) / 10,
          durationMinutes: Math.round(data.routes[0].duration / 60),
        };
      }
    }
    return null;
  } catch {
    return null;
  }
}

import { z } from "zod";

const distanceQuerySchema = z.object({
  destLat: z.coerce
    .number({ message: "Destination latitude must be a valid number" })
    .min(-90, { message: "Latitude must be between -90 and 90" })
    .max(90, { message: "Latitude must be between -90 and 90" }),
  destLon: z.coerce
    .number({ message: "Destination longitude must be a valid number" })
    .min(-180, { message: "Longitude must be between -180 and 180" })
    .max(180, { message: "Longitude must be between -180 and 180" }),
  destName: z.string().trim().default("Selected Destination"),
  originLat: z.coerce
    .number({ message: "Origin latitude must be a valid number" })
    .min(-90)
    .max(90)
    .optional(),
  originLon: z.coerce
    .number({ message: "Origin longitude must be a valid number" })
    .min(-180)
    .max(180)
    .optional(),
  originName: z.string().trim().default(DEFAULT_ORIGIN_NAME),
  forceProvider: z.enum(["osm_de", "terrain", "osrm"]).optional(),
});

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);

  const rawParams = {
    destLat: searchParams.get("destLat") || searchParams.get("lat"),
    destLon: searchParams.get("destLon") || searchParams.get("lon"),
    destName: searchParams.get("destName") || undefined,
    originLat: searchParams.get("originLat") || undefined,
    originLon: searchParams.get("originLon") || undefined,
    originName: searchParams.get("originName") || undefined,
    forceProvider: searchParams.get("forceProvider")?.toLowerCase() || undefined,
  };

  const parseResult = distanceQuerySchema.safeParse(rawParams);
  if (!parseResult.success) {
    return NextResponse.json(
      {
        success: false,
        error: parseResult.error.issues[0]?.message || "Invalid distance query parameters",
      },
      { status: 400 }
    );
  }

  const {
    destLat,
    destLon,
    destName,
    originLat = DAET_CAPITOL_LAT,
    originLon = DAET_CAPITOL_LON,
    originName,
    forceProvider,
  } = parseResult.data;

  // 1. Check local database cached routes first (unless forceProvider is specified)
  // Saves external network calls, tokens, and responds in <5ms
  if (!forceProvider) {
    let cachedRoute = null;
    try {
      cachedRoute = await getCachedRoute(originLat, originLon, destLat, destLon);
    } catch (err) {
      console.warn("Cached route lookup warning:", err);
    }

    if (cachedRoute) {
      const distanceKm = cachedRoute.distanceKm;
      const durationMinutes = cachedRoute.durationMinutes;
      const roundTripKm = Math.round(distanceKm * 2 * 10) / 10;
      const estimatedFuelOneWay = Math.round((distanceKm / KM_PER_LITER) * 10) / 10;
      const estimatedFuelRoundTrip = Math.round((roundTripKm / KM_PER_LITER) * 10) / 10;

      return NextResponse.json({
        success: true,
        origin: { name: originName, lat: originLat, lon: originLon },
        destination: { name: destName, lat: destLat, lon: destLon },
        distanceKm,
        roundTripKm,
        durationMinutes,
        durationFormatted: formatDuration(durationMinutes),
        estimatedFuelLiters: {
          oneWay: estimatedFuelOneWay,
          roundTrip: estimatedFuelRoundTrip,
          recommended: estimatedFuelRoundTrip,
        },
        calculationMethod: cachedRoute.calculationMethod,
        fromDatabase: true,
      });
    }
  }

  // 2. Cascading Multi-Provider Routing Engine
  let distanceKm: number | null = null;
  let durationMinutes: number | null = null;
  let calculationMethod = "osrm_driving";

  if (forceProvider === "osm_de") {
    const mirrorResult = await fetchOsmDeMirror(originLat, originLon, destLat, destLon);
    if (mirrorResult) {
      distanceKm = mirrorResult.distanceKm;
      durationMinutes = mirrorResult.durationMinutes;
      calculationMethod = "osm_de_mirror";
    }
  } else if (forceProvider === "terrain") {
    // Force topographic calculation
    distanceKm = null;
    durationMinutes = null;
  } else {
    // Tier 1: Project OSRM Primary Server
    const primaryResult = await fetchOsrmPrimary(originLat, originLon, destLat, destLon);
    if (primaryResult) {
      distanceKm = primaryResult.distanceKm;
      durationMinutes = primaryResult.durationMinutes;
      calculationMethod = "osrm_primary";
    }

    // Tier 2: OpenStreetMap DE Routing Mirror (Fallback if primary OSRM fails or times out)
    if (distanceKm === null) {
      const mirrorResult = await fetchOsmDeMirror(originLat, originLon, destLat, destLon);
      if (mirrorResult) {
        distanceKm = mirrorResult.distanceKm;
        durationMinutes = mirrorResult.durationMinutes;
        calculationMethod = "osm_de_mirror";
      }
    }

    // Tier 3: LocationIQ Directions API (Fallback if API key configured)
    const locationIqKey = process.env.LOCATIONIQ_API_KEY;
    if (distanceKm === null && locationIqKey) {
      const liqResult = await fetchLocationIqRoute(originLat, originLon, destLat, destLon, locationIqKey);
      if (liqResult) {
        distanceKm = liqResult.distanceKm;
        durationMinutes = liqResult.durationMinutes;
        calculationMethod = "locationiq_driving";
      }
    }
  }

  // Tier 4: Autonomous Mathematical Topographic Engine (100% Offline Resilience Fallback)
  // Activated if all external servers are offline, unreachable, or rate-limited.
  if (distanceKm === null || durationMinutes === null) {
    const straightLine = haversineDistanceKm(originLat, originLon, destLat, destLon);
    // Road winding/terrain multiplier for Philippine national and provincial highways is ~1.28
    distanceKm = Math.max(1, Math.round(straightLine * 1.28 * 10) / 10);
    // Average provincial convoy driving speed: ~50 km/h
    durationMinutes = Math.round((distanceKm / 50) * 60);
    calculationMethod = "terrain_estimated";
  }

  // 3. Save newly calculated route to database cache for instant future reuse
  saveRouteToDatabase(
    originLat,
    originLon,
    destLat,
    destLon,
    distanceKm,
    durationMinutes,
    calculationMethod,
    originName,
    destName
  ).catch(() => {});

  const roundTripKm = Math.round(distanceKm * 2 * 10) / 10;
  const estimatedFuelOneWay = Math.round((distanceKm / KM_PER_LITER) * 10) / 10;
  const estimatedFuelRoundTrip = Math.round((roundTripKm / KM_PER_LITER) * 10) / 10;

  return NextResponse.json({
    success: true,
    origin: { name: originName, lat: originLat, lon: originLon },
    destination: { name: destName, lat: destLat, lon: destLon },
    distanceKm,
    roundTripKm,
    durationMinutes,
    durationFormatted: formatDuration(durationMinutes),
    estimatedFuelLiters: {
      oneWay: estimatedFuelOneWay,
      roundTrip: estimatedFuelRoundTrip,
      recommended: estimatedFuelRoundTrip,
    },
    calculationMethod,
    fromDatabase: false,
  });
}
