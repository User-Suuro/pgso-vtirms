"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { CircleNotch, Crosshair, Minus, Plus } from "@phosphor-icons/react/dist/ssr";

export interface LeafletRouteCanvasProps {
  originCoords: [number, number];
  destCoords: [number, number];
  destLabel: string;
  hasSelectedTarget: boolean;
  routeCoords: [number, number][];
  isRealRoadRoute: boolean;
  isLoadingRoute?: boolean;
  onTileOffline?: () => void;
  className?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function createPinIcon(color: string, label: string): L.DivIcon {
  const safeLabel = escapeHtml(label.slice(0, 22).toUpperCase());
  return L.divIcon({
    className: "pgso-leaflet-pin",
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    html: `
      <div style="position:relative;width:16px;height:16px;">
        <div style="
          position:absolute;
          bottom:20px;
          left:50%;
          transform:translateX(-50%);
          background:${color};
          color:#ffffff;
          font-size:10px;
          font-weight:700;
          letter-spacing:0.02em;
          padding:2px 7px;
          border-radius:5px;
          white-space:nowrap;
          box-shadow:0 1px 4px rgba(15,23,42,0.22);
          border:1px solid rgba(255,255,255,0.85);
          pointer-events:none;
        ">${safeLabel}</div>
        <div style="
          width:16px;
          height:16px;
          border-radius:9999px;
          background:${color};
          border:2.5px solid #ffffff;
          box-shadow:0 1px 5px rgba(15,23,42,0.35);
        "></div>
      </div>
    `,
  });
}

export function LeafletRouteCanvas({
  originCoords,
  destCoords,
  destLabel,
  hasSelectedTarget,
  routeCoords,
  isRealRoadRoute,
  isLoadingRoute = false,
  onTileOffline,
  className = "size-full",
}: LeafletRouteCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const fitBoundsRef = useRef<() => void>(() => {});
  const onTileOfflineRef = useRef(onTileOffline);

  useEffect(() => {
    onTileOfflineRef.current = onTileOffline;
  }, [onTileOffline]);

  // Initialize Leaflet map once on mount
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: originCoords,
      zoom: 11,
      zoomControl: false,
      scrollWheelZoom: true,
      dragging: true,
      doubleClickZoom: true,
      attributionControl: false,
    });

    let loadedTiles = 0;
    let errorTiles = 0;

    const tileLayer = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
      crossOrigin: true,
    });

    tileLayer.on("tileload", () => {
      loadedTiles += 1;
    });

    tileLayer.on("tileerror", () => {
      errorTiles += 1;
      if (
        loadedTiles === 0 &&
        ((typeof navigator !== "undefined" && !navigator.onLine) || errorTiles >= 6)
      ) {
        onTileOfflineRef.current?.();
      }
    });

    tileLayer.addTo(map);

    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = group;

    // Ensure crisp sizing inside dynamic containers & modals
    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize({ animate: false });
    });
    resizeObserver.observe(el);

    const initTimer = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
      fitBoundsRef.current();
    }, 120);

    return () => {
      window.clearTimeout(initTimer);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update markers & highlighted road polyline whenever coordinates or route change
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Origin marker: Daet Capitol
    L.marker(originCoords, {
      icon: createPinIcon("#15803d", "DAET (CAPITOL)"),
      zIndexOffset: 200,
    })
      .bindPopup("<strong>Origin:</strong> Provincial Capitol Compound, Daet")
      .addTo(group);

    if (hasSelectedTarget) {
      // Only draw the highlighted polyline once real road geometry is loaded (no straight-line flash)
      if (isRealRoadRoute && routeCoords.length >= 2) {
        // Soft halo under highlighted route for strong contrast over map roads
        L.polyline(routeCoords, {
          color: "#93c5fd",
          weight: 9,
          opacity: 0.75,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(group);

        // Primary PGSO Royal Blue road route
        L.polyline(routeCoords, {
          color: "#1b3fa1",
          weight: 4.5,
          opacity: 0.98,
          lineCap: "round",
          lineJoin: "round",
        }).addTo(group);
      }

      // Destination marker
      L.marker(destCoords, {
        icon: createPinIcon("#1b3fa1", destLabel),
        zIndexOffset: 300,
      })
        .bindPopup(`<strong>Destination:</strong> ${escapeHtml(destLabel)}`)
        .addTo(group);
    }

    const fit = () => {
      if (!mapRef.current) return;
      if (hasSelectedTarget) {
        const bounds =
          isRealRoadRoute && routeCoords.length >= 2
            ? L.latLngBounds(routeCoords)
            : L.latLngBounds([originCoords, destCoords]);
        bounds.extend(originCoords);
        bounds.extend(destCoords);
        mapRef.current.fitBounds(bounds, {
          paddingTopLeft: [44, 48],
          paddingBottomRight: [44, 56],
          maxZoom: 14,
          animate: false,
        });
      } else {
        mapRef.current.setView(originCoords, 11, { animate: false });
      }
    };

    fitBoundsRef.current = fit;
    fit();
  }, [originCoords, destCoords, destLabel, hasSelectedTarget, routeCoords, isRealRoadRoute]);

  return (
    <div className={`relative ${className}`}>
      <div
        ref={containerRef}
        className="size-full z-0"
        aria-label="Interactive route map"
      />

      {/* Subtle OpenStreetMap Attribution + Route Loading Pill */}
      <div className="pointer-events-none absolute top-2 left-2 z-[450] flex items-center gap-2">
        <div className="rounded bg-card/85 backdrop-blur-xs px-1.5 py-0.5 text-[9px] text-muted-foreground border border-border/60">
          © OpenStreetMap
        </div>
        {isLoadingRoute && (
          <div className="rounded-md bg-card/95 backdrop-blur-xs px-2.5 py-1 text-[10px] font-semibold text-primary border border-border shadow-2xs inline-flex items-center gap-1.5">
            <CircleNotch className="size-3 animate-spin" />
            <span>Tracing road route...</span>
          </div>
        )}
      </div>

      {/* Minimal PGSO-styled Zoom & Recenter Controls */}
      <div className="absolute top-2.5 right-2.5 z-[450] flex flex-col gap-1">
        <button
          type="button"
          onClick={() => mapRef.current?.zoomIn()}
          title="Zoom in"
          aria-label="Zoom in"
          className="size-8 rounded-lg bg-card/95 backdrop-blur-xs border border-border text-foreground hover:bg-muted shadow-2xs flex items-center justify-center transition-colors cursor-pointer"
        >
          <Plus className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => mapRef.current?.zoomOut()}
          title="Zoom out"
          aria-label="Zoom out"
          className="size-8 rounded-lg bg-card/95 backdrop-blur-xs border border-border text-foreground hover:bg-muted shadow-2xs flex items-center justify-center transition-colors cursor-pointer"
        >
          <Minus className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={() => fitBoundsRef.current()}
          title="Recenter route"
          aria-label="Recenter route"
          className="size-8 rounded-lg bg-card/95 backdrop-blur-xs border border-border text-primary hover:bg-muted shadow-2xs flex items-center justify-center transition-colors cursor-pointer"
        >
          <Crosshair className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
