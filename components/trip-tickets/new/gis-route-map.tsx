"use client";

import { useMemo } from "react";
import { Compass } from "@phosphor-icons/react/dist/ssr";

interface MunicipalityNode {
  name: string;
  coords: [number, number];
  via: string;
  waypoints: [number, number][];
}

const DAET_CAPITOL_COORDS: [number, number] = [14.1122, 122.9553];

export const CAMARINES_NORTE_MUNICIPALITIES: MunicipalityNode[] = [
  {
    name: "Labo",
    coords: [14.1524, 122.8285],
    via: "via Daet-Labo Rd / Maharlika Hwy (AH26)",
    waypoints: [
      [14.1122, 122.9553],
      [14.135, 122.89],
      [14.1524, 122.8285],
    ],
  },
  {
    name: "Basud",
    coords: [14.0622, 122.9628],
    via: "via Maharlika Hwy (Southbound)",
    waypoints: [
      [14.1122, 122.9553],
      [14.085, 122.96],
      [14.0622, 122.9628],
    ],
  },
  {
    name: "Capalonga",
    coords: [14.331, 122.4925],
    via: "via Maharlika Hwy & Bagong Silang-Capalonga Rd",
    waypoints: [
      [14.1122, 122.9553],
      [14.1524, 122.8285],
      [14.22, 122.68],
      [14.331, 122.4925],
    ],
  },
  {
    name: "Jose Panganiban",
    coords: [14.2982, 122.6953],
    via: "via Maharlika Hwy & Talisay-Vinzons-JP Rd",
    waypoints: [
      [14.1122, 122.9553],
      [14.1524, 122.8285],
      [14.23, 122.75],
      [14.2982, 122.6953],
    ],
  },
  {
    name: "Mercedes",
    coords: [14.1084, 123.0125],
    via: "via Daet-Mercedes Provincial Rd",
    waypoints: [
      [14.1122, 122.9553],
      [14.11, 122.985],
      [14.1084, 123.0125],
    ],
  },
  {
    name: "Paracale",
    coords: [14.2801, 122.7884],
    via: "via Daet-Paracale Rd & Maharlika Hwy",
    waypoints: [
      [14.1122, 122.9553],
      [14.1524, 122.8285],
      [14.22, 122.81],
      [14.2801, 122.7884],
    ],
  },
  {
    name: "San Lorenzo Ruiz",
    coords: [14.1166, 122.875],
    via: "via Daet-San Lorenzo Ruiz Provincial Rd",
    waypoints: [
      [14.1122, 122.9553],
      [14.114, 122.91],
      [14.1166, 122.875],
    ],
  },
  {
    name: "San Vicente",
    coords: [14.1147, 122.8683],
    via: "via Daet-San Vicente Rd",
    waypoints: [
      [14.1122, 122.9553],
      [14.1135, 122.905],
      [14.1147, 122.8683],
    ],
  },
  {
    name: "Santa Elena",
    coords: [14.1732, 122.3912],
    via: "via Maharlika Highway (AH26)",
    waypoints: [
      [14.1122, 122.9553],
      [14.1524, 122.8285],
      [14.22, 122.65],
      [14.1732, 122.3912],
    ],
  },
  {
    name: "Talisay",
    coords: [14.1528, 122.9589],
    via: "via Daet-Talisay Road",
    waypoints: [
      [14.1122, 122.9553],
      [14.135, 122.957],
      [14.1528, 122.9589],
    ],
  },
  {
    name: "Vinzons",
    coords: [14.1804, 122.9082],
    via: "via Daet-Vinzons Provincial Rd",
    waypoints: [
      [14.1122, 122.9553],
      [14.145, 122.93],
      [14.1804, 122.9082],
    ],
  },
  {
    name: "Daet",
    coords: [14.1122, 122.9553],
    via: "within Provincial Capital District",
    waypoints: [
      [14.1122, 122.9553],
      [14.12, 122.95],
    ],
  },
];

function coordsToSvg(lat: number, lon: number): { x: number; y: number } {
  const clampedLon = Math.min(123.15, Math.max(122.25, lon));
  const clampedLat = Math.min(14.42, Math.max(14.0, lat));
  return {
    x: Math.round(((clampedLon - 122.25) / 0.9) * 700 + 50),
    y: Math.round(((14.42 - clampedLat) / 0.42) * 250 + 35),
  };
}

interface GisRouteMapProps {
  destinationName?: string;
  lat?: number;
  lon?: number;
  title?: string;
  subtitle?: string;
  heightClassName?: string;
}

export function GisRouteMap({
  destinationName = "",
  lat,
  lon,
  title = "GIS Route & Road Graph",
  subtitle,
  heightClassName = "h-56 sm:h-64",
}: GisRouteMapProps) {
  const resolved = useMemo(() => {
    const clean = destinationName.toLowerCase();
    const matched = CAMARINES_NORTE_MUNICIPALITIES.find((m) =>
      clean.includes(m.name.toLowerCase())
    );
    const destLat = lat ?? matched?.coords[0] ?? 14.1524;
    const destLon = lon ?? matched?.coords[1] ?? 122.8285;
    const label = matched?.name || destinationName.trim() || "Select Destination";
    const via = matched?.via || "via Maharlika Hwy / Provincial Road Network";
    const waypoints: [number, number][] =
      !lat && !lon && matched
        ? matched.waypoints
        : [DAET_CAPITOL_COORDS, [destLat, destLon]];

    return { destLat, destLon, label, via, waypoints, matched };
  }, [destinationName, lat, lon]);

  const originPt = coordsToSvg(DAET_CAPITOL_COORDS[0], DAET_CAPITOL_COORDS[1]);
  const destPt = coordsToSvg(resolved.destLat, resolved.destLon);
  const pathPoints = resolved.waypoints
    .map(([pLat, pLon]) => {
      const pt = coordsToSvg(pLat, pLon);
      return `${pt.x},${pt.y}`;
    })
    .join(" L ");

  const hasSelectedTarget = Boolean(
    destinationName.trim() || (lat !== undefined && lon !== undefined)
  );

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/5 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-primary/15 pb-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="size-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center shrink-0">
            <Compass className="size-4" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-foreground">{title}</span>
              <span className="font-mono text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded border border-primary/20">
                {resolved.destLat.toFixed(4)}° N, {resolved.destLon.toFixed(4)}° E
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground block truncate">
              {subtitle ||
                `Daet Capitol Base Compound → ${
                  hasSelectedTarget ? resolved.label : "Camarines Norte"
                }`}
            </span>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-md bg-background/80 border border-border text-primary text-[11px] font-semibold inline-flex items-center gap-1.5 shrink-0 self-start sm:self-auto">
          <span className="size-1.5 rounded-full bg-primary" />
          <span className="truncate max-w-60">{resolved.via}</span>
        </span>
      </div>

      <div
        className={`relative w-full ${heightClassName} rounded-lg overflow-hidden border border-border bg-slate-100 dark:bg-slate-900`}
      >
        <svg viewBox="0 0 800 320" className="size-full select-none">
          <defs>
            <pattern
              id="gis-grid-pattern"
              width="40"
              height="40"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#cbd5e1"
                strokeWidth="0.6"
                strokeDasharray="2 2"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="#f1f5f9" />
          <rect width="100%" height="100%" fill="url(#gis-grid-pattern)" />
          <path
            d="M 520,30 Q 640,60 760,110 L 760,20 L 520,20 Z"
            fill="#dbeafe"
            opacity="0.7"
          />
          <path
            d="M 120,185 L 240,90 L 400,110 L 505,200 L 605,220 L 610,255"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="3"
            strokeLinecap="round"
          />

          {CAMARINES_NORTE_MUNICIPALITIES.filter(
            (m) => m.name !== "Daet" && m.name !== resolved.matched?.name
          ).map((m) => {
            const pt = coordsToSvg(m.coords[0], m.coords[1]);
            return (
              <g key={m.name} opacity="0.6">
                <circle cx={pt.x} cy={pt.y} r="3.5" fill="#64748b" />
                <text
                  x={pt.x + 6}
                  y={pt.y + 3}
                  fontSize="9"
                  fontWeight="600"
                  fill="#475569"
                >
                  {m.name}
                </text>
              </g>
            );
          })}

          {hasSelectedTarget && (
            <>
              <path
                d={`M ${pathPoints}`}
                fill="none"
                stroke="#93c5fd"
                strokeWidth="8"
                strokeLinecap="round"
                opacity="0.75"
              />
              <path
                d={`M ${pathPoints}`}
                fill="none"
                stroke="#1d4ed8"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeDasharray="8 6"
              />
            </>
          )}

          {/* Origin: Daet Capitol */}
          <g transform={`translate(${originPt.x}, ${originPt.y})`}>
            <circle r="7" fill="#15803d" stroke="#ffffff" strokeWidth="2" />
            <rect x="-46" y="-28" width="92" height="18" rx="4" fill="#15803d" />
            <text
              x="0"
              y="-16"
              textAnchor="middle"
              fontSize="9"
              fontWeight="bold"
              fill="#ffffff"
            >
              DAET (CAPITOL)
            </text>
          </g>

          {/* Destination Marker */}
          {hasSelectedTarget && (
            <g transform={`translate(${destPt.x}, ${destPt.y})`}>
              <circle r="8" fill="#1d4ed8" stroke="#ffffff" strokeWidth="2" />
              <rect x="-50" y="-30" width="100" height="20" rx="4" fill="#1d4ed8" />
              <text
                x="0"
                y="-17"
                textAnchor="middle"
                fontSize="9"
                fontWeight="bold"
                fill="#ffffff"
              >
                {resolved.label.slice(0, 14).toUpperCase()}
              </text>
            </g>
          )}
        </svg>

        <div className="absolute bottom-2.5 left-2.5 bg-card/95 backdrop-blur-xs px-3 py-1.5 rounded-md border border-border shadow-2xs flex items-center gap-3 text-[11px] font-semibold text-foreground">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-emerald-600" />
            <span>Origin: Daet Capitol</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full bg-primary" />
            <span className="truncate max-w-36">
              Dest: {hasSelectedTarget ? resolved.label : "Select Destination"}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
}
