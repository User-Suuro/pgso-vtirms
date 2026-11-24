import { db } from "@/db";
import { geoLocations, geoRoutes, type GeoLocation } from "@/db/schema";
import { like, or, sql, desc, eq, asc } from "drizzle-orm";

export interface GeoLocationItem {
  id: string | number;
  name: string;
  fullAddress: string;
  municipality: string;
  province: string;
  lat: number;
  lon: number;
  type: string;
  isLocalPreset?: boolean;
  fromDatabase?: boolean;
}

// Authoritative Provincial Government of Camarines Norte landmarks and regional sites
export const AUTHORITATIVE_PRELOADED_LOCATIONS: Array<{
  name: string;
  fullAddress: string;
  municipality: string;
  province: string;
  latitude: string;
  longitude: string;
  locationType: string;
}> = [
  // 1. Central Provincial Seat & PGSO Motorpool
  {
    name: "Provincial Capitol Compound, Daet",
    fullAddress: "Provincial Capitol Complex, F. Pimentel Ave, Daet, Camarines Norte",
    municipality: "Daet",
    province: "Camarines Norte",
    latitude: "14.1166",
    longitude: "122.9553",
    locationType: "government",
  },
  {
    name: "PGSO Motorpool & Pool Depot, Daet",
    fullAddress: "Provincial General Services Office Motorpool, Capitol Compound, Daet, Camarines Norte",
    municipality: "Daet",
    province: "Camarines Norte",
    latitude: "14.1172",
    longitude: "122.9548",
    locationType: "depot",
  },
  {
    name: "Camarines Norte Agro-Sports Center, Daet",
    fullAddress: "Agro-Sports Center Complex, Daet, Camarines Norte",
    municipality: "Daet",
    province: "Camarines Norte",
    latitude: "14.1145",
    longitude: "122.9538",
    locationType: "sports",
  },
  {
    name: "Daet Municipal Hall & Poblacion",
    fullAddress: "Daet Municipal Hall, J. Lukban St, Daet, Camarines Norte",
    municipality: "Daet",
    province: "Camarines Norte",
    latitude: "14.1122",
    longitude: "122.9567",
    locationType: "government",
  },
  {
    name: "Bagasbas Beach Tourism Complex, Daet",
    fullAddress: "Bagasbas Beach Boulevard, Barangay Bagasbas, Daet, Camarines Norte",
    municipality: "Daet",
    province: "Camarines Norte",
    latitude: "14.1356",
    longitude: "122.9912",
    locationType: "tourism",
  },

  // 2. Provincial Healthcare & District Hospitals
  {
    name: "Camarines Norte Provincial Hospital (CNPH), Labo/Daet",
    fullAddress: "Camarines Norte Provincial Hospital, Barangay Bagasbas / Maharlika Hwy, Camarines Norte",
    municipality: "Daet",
    province: "Camarines Norte",
    latitude: "14.1524",
    longitude: "122.8285",
    locationType: "hospital",
  },
  {
    name: "Labo District Hospital / RHU",
    fullAddress: "Labo District Hospital, Talabatay, Labo, Camarines Norte",
    municipality: "Labo",
    province: "Camarines Norte",
    latitude: "14.1589",
    longitude: "122.8256",
    locationType: "hospital",
  },
  {
    name: "Capalonga Medicare Community Hospital & RHU",
    fullAddress: "Capalonga Medicare Hospital, Poblacion, Capalonga, Camarines Norte",
    municipality: "Capalonga",
    province: "Camarines Norte",
    latitude: "14.3310",
    longitude: "122.4925",
    locationType: "hospital",
  },
  {
    name: "Mercedes Medicare Community Hospital",
    fullAddress: "Mercedes Medicare Hospital, Barangay San Roque, Mercedes, Camarines Norte",
    municipality: "Mercedes",
    province: "Camarines Norte",
    latitude: "14.1062",
    longitude: "123.0118",
    locationType: "hospital",
  },

  // 3. All Municipal Halls & Town Centers of Camarines Norte
  {
    name: "Labo Municipal Hall & Public Plaza",
    fullAddress: "Labo Municipal Hall, Maharlika Highway, Poblacion, Labo, Camarines Norte",
    municipality: "Labo",
    province: "Camarines Norte",
    latitude: "14.1568",
    longitude: "122.8306",
    locationType: "government",
  },
  {
    name: "Capalonga Municipal Hall & Shrine",
    fullAddress: "Capalonga Municipal Hall, Poblacion, Capalonga, Camarines Norte",
    municipality: "Capalonga",
    province: "Camarines Norte",
    latitude: "14.3315",
    longitude: "122.4932",
    locationType: "government",
  },
  {
    name: "Jose Panganiban Municipal Hall",
    fullAddress: "Municipal Hall, Barangay Poblacion, Jose Panganiban, Camarines Norte",
    municipality: "Jose Panganiban",
    province: "Camarines Norte",
    latitude: "14.2982",
    longitude: "122.6953",
    locationType: "government",
  },
  {
    name: "Jose Panganiban Port & Industrial Terminal",
    fullAddress: "Port of Jose Panganiban, Osmeña, Jose Panganiban, Camarines Norte",
    municipality: "Jose Panganiban",
    province: "Camarines Norte",
    latitude: "14.2934",
    longitude: "122.6892",
    locationType: "port",
  },
  {
    name: "Paracale Municipal Hall",
    fullAddress: "Municipal Hall, Poblacion, Paracale, Camarines Norte",
    municipality: "Paracale",
    province: "Camarines Norte",
    latitude: "14.2801",
    longitude: "122.7884",
    locationType: "government",
  },
  {
    name: "Basud Municipal Hall & Rural Center",
    fullAddress: "Municipal Hall, Maharlika Highway, Poblacion, Basud, Camarines Norte",
    municipality: "Basud",
    province: "Camarines Norte",
    latitude: "14.0622",
    longitude: "122.9628",
    locationType: "government",
  },
  {
    name: "Mercedes Fish Port & Municipal Hall",
    fullAddress: "Mercedes Fish Port Complex, Poblacion, Mercedes, Camarines Norte",
    municipality: "Mercedes",
    province: "Camarines Norte",
    latitude: "14.1084",
    longitude: "123.0125",
    locationType: "port",
  },
  {
    name: "Vinzons Municipal Hall & Port",
    fullAddress: "Municipal Hall, Poblacion, Vinzons, Camarines Norte",
    municipality: "Vinzons",
    province: "Camarines Norte",
    latitude: "14.1804",
    longitude: "122.9082",
    locationType: "government",
  },
  {
    name: "San Vicente Municipal Hall",
    fullAddress: "Municipal Hall, Poblacion, San Vicente, Camarines Norte",
    municipality: "San Vicente",
    province: "Camarines Norte",
    latitude: "14.1075",
    longitude: "122.8681",
    locationType: "government",
  },
  {
    name: "Talisay Municipal Hall",
    fullAddress: "Municipal Hall, Poblacion, Talisay, Camarines Norte",
    municipality: "Talisay",
    province: "Camarines Norte",
    latitude: "14.1378",
    longitude: "122.9234",
    locationType: "government",
  },
  {
    name: "San Lorenzo Ruiz Municipal Hall",
    fullAddress: "Municipal Hall, Barangay Matacong, San Lorenzo Ruiz, Camarines Norte",
    municipality: "San Lorenzo Ruiz",
    province: "Camarines Norte",
    latitude: "14.0754",
    longitude: "122.8712",
    locationType: "government",
  },
  {
    name: "Santa Elena Municipal Hall",
    fullAddress: "Municipal Hall, Maharlika Highway, Poblacion, Santa Elena, Camarines Norte",
    municipality: "Santa Elena",
    province: "Camarines Norte",
    latitude: "14.1732",
    longitude: "122.3912",
    locationType: "government",
  },

  // 4. Regional Destinations (Frequently Travelled Official Trips)
  {
    name: "Bicol Medical Center (BMC), Naga City",
    fullAddress: "Bicol Medical Center, Panganiban Drive, Concepcion Pequeña, Naga City, Camarines Sur",
    municipality: "Naga City",
    province: "Camarines Sur",
    latitude: "13.6218",
    longitude: "123.1814",
    locationType: "hospital",
  },
  {
    name: "Camarines Sur Provincial Capitol, Pili",
    fullAddress: "Provincial Capitol Complex, Cadlan, Pili, Camarines Sur",
    municipality: "Pili",
    province: "Camarines Sur",
    latitude: "13.5855",
    longitude: "123.2562",
    locationType: "government",
  },
  {
    name: "Regional Government Center, Rawis, Legazpi City",
    fullAddress: "Regional Government Center, Rawis, Legazpi City, Albay",
    municipality: "Legazpi City",
    province: "Albay",
    latitude: "13.1554",
    longitude: "123.7438",
    locationType: "government",
  },
  {
    name: "National Government Center, Metro Manila",
    fullAddress: "National Government Center, Diliman, Quezon City / Manila, NCR",
    municipality: "Quezon City",
    province: "Metro Manila",
    latitude: "14.6507",
    longitude: "121.0503",
    locationType: "government",
  },
  {
    name: "Camarines Norte State College (CNSC) Main Campus, Daet",
    fullAddress: "F. Pimentel Avenue, Barangay II, Daet, Camarines Norte",
    municipality: "Daet",
    province: "Camarines Norte",
    latitude: "14.1155",
    longitude: "122.9559",
    locationType: "education",
  },
  {
    name: "Daet Central Terminal & Public Market",
    fullAddress: "Camambugan / Central Market District, Daet, Camarines Norte",
    municipality: "Daet",
    province: "Camarines Norte",
    latitude: "14.1098",
    longitude: "122.9512",
    locationType: "transport",
  },
  {
    name: "Calaguas Gateway Port (Minaogan), Vinzons",
    fullAddress: "Barangay Minaogan Fish & Passenger Port, Vinzons, Camarines Norte",
    municipality: "Vinzons",
    province: "Camarines Norte",
    latitude: "14.1912",
    longitude: "122.9195",
    locationType: "port",
  },
  {
    name: "Tulay na Lupa Reservoir & Watershed, Labo",
    fullAddress: "Barangay Tulay na Lupa, Labo, Camarines Norte",
    municipality: "Labo",
    province: "Camarines Norte",
    latitude: "14.1294",
    longitude: "122.7895",
    locationType: "landmark",
  },
  {
    name: "Sipocot Municipal Hall, Camarines Sur",
    fullAddress: "Maharlika Highway, Sipocot, Camarines Sur",
    municipality: "Sipocot",
    province: "Camarines Sur",
    latitude: "13.7712",
    longitude: "122.9765",
    locationType: "government",
  },
  {
    name: "Naga City Hall & Centro District",
    fullAddress: "J. Miranda Avenue, Concepcion Pequeña, Naga City, Camarines Sur",
    municipality: "Naga City",
    province: "Camarines Sur",
    latitude: "13.6245",
    longitude: "123.1872",
    locationType: "government",
  },
  {
    name: "Naga Airport, Pili, Camarines Sur",
    fullAddress: "Naga Airport Complex, San Jose, Pili, Camarines Sur",
    municipality: "Pili",
    province: "Camarines Sur",
    latitude: "13.5849",
    longitude: "123.2704",
    locationType: "airport",
  },
  {
    name: "Bicol International Airport (BIA), Daraga, Albay",
    fullAddress: "Bicol International Airport, Alobo, Daraga, Albay",
    municipality: "Daraga",
    province: "Albay",
    latitude: "13.1122",
    longitude: "123.6768",
    locationType: "airport",
  },
  {
    name: "Iriga City Hall, Camarines Sur",
    fullAddress: "San Nicolas, Iriga City, Camarines Sur",
    municipality: "Iriga City",
    province: "Camarines Sur",
    latitude: "13.4215",
    longitude: "123.4119",
    locationType: "government",
  },
  {
    name: "Sorsogon Provincial Capitol, Sorsogon City",
    fullAddress: "Capitol Compound, Burabod, Sorsogon City, Sorsogon",
    municipality: "Sorsogon City",
    province: "Sorsogon",
    latitude: "12.9742",
    longitude: "124.0058",
    locationType: "government",
  },
  {
    name: "Lucena City Provincial Capitol, Quezon",
    fullAddress: "Quezon Provincial Capitol Compound, Lucena City, Quezon",
    municipality: "Lucena City",
    province: "Quezon",
    latitude: "13.9314",
    longitude: "121.6172",
    locationType: "government",
  },
  {
    name: "GSIS Head Office & Financial Center, Pasay City",
    fullAddress: "Financial Center, Roxas Boulevard, Pasay City, Metro Manila",
    municipality: "Pasay City",
    province: "Metro Manila",
    latitude: "14.5471",
    longitude: "120.9882",
    locationType: "government",
  },
];

let isPreloadInitialized = false;

/**
 * Ensures authoritative provincial landmarks exist in the database.
 * Syncs any newly added preset locations without duplicating existing entries.
 */
export async function ensurePreloadedLocations(): Promise<void> {
  if (isPreloadInitialized) return;

  try {
    const existingRows = await db
      .select({ normalizedName: geoLocations.normalizedName })
      .from(geoLocations);

    const existingSet = new Set(existingRows.map((r) => r.normalizedName));

    for (const loc of AUTHORITATIVE_PRELOADED_LOCATIONS) {
      const norm = loc.name.toLowerCase().trim();
      if (!existingSet.has(norm)) {
        await db.insert(geoLocations).values({
          name: loc.name,
          normalizedName: norm,
          fullAddress: loc.fullAddress,
          municipality: loc.municipality,
          province: loc.province,
          latitude: loc.latitude,
          longitude: loc.longitude,
          locationType: loc.locationType,
          isPreloaded: true,
          searchCount: 10,
        });
        existingSet.add(norm);
      }
    }
    isPreloadInitialized = true;
  } catch (err) {
    console.warn("Failed to check or initialize preloaded locations:", err);
  }
}

/**
 * Searches the local database for existing cached locations.
 * Returns up to `limit` records matching the query.
 */
export async function searchDatabaseLocations(
  query: string,
  limit: number = 15
): Promise<GeoLocationItem[]> {
  await ensurePreloadedLocations();

  const q = query.trim().toLowerCase();
  if (!q) {
    // Return most frequently searched & preloaded municipal centers
    const rows = await db
      .select()
      .from(geoLocations)
      .orderBy(desc(geoLocations.isPreloaded), desc(geoLocations.searchCount), asc(geoLocations.name))
      .limit(limit);

    return rows.map(formatLocationRow);
  }

  const searchPattern = `%${q}%`;

  const rows = await db
    .select()
    .from(geoLocations)
    .where(
      or(
        like(geoLocations.name, searchPattern),
        like(geoLocations.normalizedName, searchPattern),
        like(geoLocations.fullAddress, searchPattern),
        like(geoLocations.municipality, searchPattern)
      )
    )
    .orderBy(desc(geoLocations.isPreloaded), desc(geoLocations.searchCount), asc(geoLocations.name))
    .limit(limit);

  return rows.map(formatLocationRow);
}

/**
 * Stores a newly discovered location from OpenStreetMap into the database.
 * If already present, increments the search count.
 */
export async function saveLocationToDatabase(item: {
  name: string;
  fullAddress: string;
  municipality: string;
  province: string;
  latitude: number | string;
  longitude: number | string;
  locationType?: string;
}): Promise<void> {
  const norm = item.name.toLowerCase().trim();
  const latStr = String(item.latitude);
  const lonStr = String(item.longitude);

  try {
    const existing = await db
      .select({ id: geoLocations.id, searchCount: geoLocations.searchCount })
      .from(geoLocations)
      .where(
        or(
          eq(geoLocations.normalizedName, norm),
          eq(geoLocations.name, item.name)
        )
      )
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(geoLocations)
        .set({
          searchCount: (existing[0].searchCount || 0) + 1,
          updatedAt: new Date(),
        })
        .where(eq(geoLocations.id, existing[0].id));
    } else {
      await db.insert(geoLocations).values({
        name: item.name,
        normalizedName: norm,
        fullAddress: item.fullAddress,
        municipality: item.municipality || "Bicol",
        province: item.province || "Philippines",
        latitude: latStr,
        longitude: lonStr,
        locationType: item.locationType || "location",
        isPreloaded: false,
        searchCount: 1,
      });
    }
  } catch (err) {
    console.warn("Could not cache location into database:", err);
  }
}

/**
 * Checks if a route distance calculation is already cached in the database.
 */
export async function getCachedRoute(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number
): Promise<{
  distanceKm: number;
  durationMinutes: number;
  calculationMethod: string;
} | null> {
  const routeKey = makeRouteKey(originLat, originLon, destLat, destLon);

  try {
    const rows = await db
      .select()
      .from(geoRoutes)
      .where(eq(geoRoutes.routeKey, routeKey))
      .limit(1);

    if (rows.length > 0) {
      const match = rows[0];
      // Increment hit count asynchronously
      db.update(geoRoutes)
        .set({ hitCount: (match.hitCount || 0) + 1, updatedAt: new Date() })
        .where(eq(geoRoutes.id, match.id))
        .catch(() => {});

      return {
        distanceKm: parseFloat(match.distanceKm),
        durationMinutes: match.durationMinutes,
        calculationMethod: `${match.calculationMethod}_cached`,
      };
    }
  } catch (err) {
    console.warn("Failed to query cached route:", err);
  }

  return null;
}

/**
 * Caches a driving route distance calculation in the database.
 */
export async function saveRouteToDatabase(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number,
  distanceKm: number,
  durationMinutes: number,
  calculationMethod: string,
  originName?: string,
  destinationName?: string
): Promise<void> {
  const routeKey = makeRouteKey(originLat, originLon, destLat, destLon);

  try {
    const existing = await db
      .select({ id: geoRoutes.id, hitCount: geoRoutes.hitCount })
      .from(geoRoutes)
      .where(eq(geoRoutes.routeKey, routeKey))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(geoRoutes)
        .set({
          distanceKm: distanceKm.toFixed(1),
          durationMinutes,
          calculationMethod,
          hitCount: (existing[0].hitCount || 0) + 1,
          updatedAt: new Date(),
        })
        .where(eq(geoRoutes.id, existing[0].id));
    } else {
      await db.insert(geoRoutes).values({
        routeKey,
        originName: originName || "Origin",
        destinationName: destinationName || "Destination",
        distanceKm: distanceKm.toFixed(1),
        durationMinutes,
        calculationMethod,
        hitCount: 1,
      });
    }
  } catch (err) {
    console.warn("Could not cache route into database:", err);
  }
}

function makeRouteKey(lat1: number, lon1: number, lat2: number, lon2: number): string {
  // Round to 3 decimal places (~110 meters) for solid cache clustering
  return `${lat1.toFixed(3)},${lon1.toFixed(3)}:${lat2.toFixed(3)},${lon2.toFixed(3)}`;
}

function formatLocationRow(row: GeoLocation): GeoLocationItem {
  return {
    id: `db-${row.id}`,
    name: row.name,
    fullAddress: row.fullAddress,
    municipality: row.municipality,
    province: row.province,
    lat: parseFloat(row.latitude) || 0,
    lon: parseFloat(row.longitude) || 0,
    type: row.locationType || "location",
    isLocalPreset: Boolean(row.isPreloaded),
    fromDatabase: true,
  };
}
