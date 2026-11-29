"use client";

import { useEffect, useRef, useState } from "react";
import { Compass, Layers, MapPin, Radio, Satellite, SlidersHorizontal, X } from "lucide-react";
import type { AreaSummary } from "@/lib/types";
import { useTheme } from "@/components/ThemeContext";

interface CambridgeBayMapProps {
  areas: AreaSummary[];
  selectedArea: string | null;
  onSelectArea: (areaCode: string | null) => void;
}

type BasemapStyle = "satellite" | "light" | "dark";

const TOWN_CHARS: [number, number] = [-105.0597, 69.1169];
const STUDY_CENTER: [number, number] = [-104.93, 69.086];

const SCHEMATIC_PLOT_OFFSETS_M: Record<string, [number, number]> = {
  C1: [-340, 310],
  R1: [-110, 310],
  R2: [120, 310],
  R3: [350, 310],
  C2: [-340, 0],
  R4: [-110, 0],
  R5: [120, 0],
  R6: [350, 0],
  C3: [-225, -310],
  R7: [20, -310],
  R8: [265, -310],
};

function metersToLngLat(center: [number, number], dxM: number, dyM: number): [number, number] {
  const latRad = (center[1] * Math.PI) / 180;
  const dLat = dyM / 111320;
  const dLng = dxM / (111320 * Math.cos(latRad));
  return [center[0] + dLng, center[1] + dLat];
}

function makeCirclePolygon(
  center: [number, number],
  radiusM: number,
  steps = 40
): [number, number][] {
  const coords: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const angle = (i / steps) * Math.PI * 2;
    coords.push(metersToLngLat(center, Math.cos(angle) * radiusM, Math.sin(angle) * radiusM));
  }
  return coords;
}

function buildBasemapSpec(style: BasemapStyle): import("maplibre-gl").StyleSpecification {
  if (style === "satellite") {
    return {
      version: 8 as const,
      sources: {
        basemap: {
          type: "raster" as const,
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
          attribution: "Tiles © Esri, Maxar, Earthstar Geographics",
        },
      },
      layers: [
        {
          id: "basemap-layer",
          type: "raster" as const,
          source: "basemap",
          minzoom: 0,
          maxzoom: 19,
        },
      ],
    };
  }

  const baseUrl =
    style === "dark"
      ? "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
      : "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}";
  const refUrl =
    style === "dark"
      ? "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}"
      : "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}";

  return {
    version: 8 as const,
    sources: {
      basemap: {
        type: "raster" as const,
        tiles: [baseUrl],
        tileSize: 256,
        attribution: "Tiles © Esri, HERE, Garmin, OpenStreetMap contributors",
      },
      "basemap-labels": {
        type: "raster" as const,
        tiles: [refUrl],
        tileSize: 256,
      },
    },
    layers: [
      {
        id: "basemap-layer",
        type: "raster" as const,
        source: "basemap",
        minzoom: 0,
        maxzoom: 16,
      },
      {
        id: "basemap-labels-layer",
        type: "raster" as const,
        source: "basemap-labels",
        minzoom: 0,
        maxzoom: 16,
      },
    ],
  };
}

function buildOverlayGeoJSON(areas: AreaSummary[]) {
  const half = 500;
  const sw = metersToLngLat(STUDY_CENTER, -half, -half);
  const se = metersToLngLat(STUDY_CENTER, half, -half);
  const ne = metersToLngLat(STUDY_CENTER, half, half);
  const nw = metersToLngLat(STUDY_CENTER, -half, half);

  const studyBox = {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        properties: { name: "Cambridge Bay 1×1 km Study Grid" },
        geometry: {
          type: "Polygon" as const,
          coordinates: [[sw, se, ne, nw, sw]],
        },
      },
    ],
  };

  const mapColor = (group: string) => {
    switch (group) {
      case "Control":
        return "#64748b";
      case "Flood-Dec":
        return "#e5482b";
      case "Flood-Jan":
        return "#0075eb";
      case "Flood-DF":
        return "#7c3aed";
      case "Flood-JF":
        return "#00b4d8";
      default:
        return "#0075eb";
    }
  };

  const plotPolygons = {
    type: "FeatureCollection" as const,
    features: areas.map((a) => {
      const [dx, dy] = SCHEMATIC_PLOT_OFFSETS_M[a.area] ?? [0, 0];
      const center = metersToLngLat(STUDY_CENTER, dx, dy);
      return {
        type: "Feature" as const,
        properties: {
          area: a.area,
          treatment_group: a.treatment_group,
          label: a.label,
          color: mapColor(a.treatment_group),
          may_mean: a.may_matched_mean_cm ?? 0,
          may_n: a.may_matched_n,
          simba_file: a.simba_file ?? "",
          has_simba: Boolean(a.simba_file),
        },
        geometry: {
          type: "Polygon" as const,
          coordinates: [makeCirclePolygon(center, 100)],
        },
      };
    }),
  };

  const plotCenters = {
    type: "FeatureCollection" as const,
    features: areas.map((a) => {
      const [dx, dy] = SCHEMATIC_PLOT_OFFSETS_M[a.area] ?? [0, 0];
      const center = metersToLngLat(STUDY_CENTER, dx, dy);
      return {
        type: "Feature" as const,
        properties: {
          area: a.area,
          treatment_group: a.treatment_group,
          color: mapColor(a.treatment_group),
          has_simba: Boolean(a.simba_file),
        },
        geometry: {
          type: "Point" as const,
          coordinates: center,
        },
      };
    }),
  };

  const townRef = {
    type: "FeatureCollection" as const,
    features: [
      {
        type: "Feature" as const,
        properties: {
          title: "Cambridge Bay · CHARS & EHTO",
        },
        geometry: {
          type: "Point" as const,
          coordinates: TOWN_CHARS,
        },
      },
    ],
  };

  return { studyBox, plotPolygons, plotCenters, townRef };
}

export default function CambridgeBayMap({
  areas,
  selectedArea,
  onSelectArea,
}: CambridgeBayMapProps) {
  const { theme } = useTheme();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("maplibre-gl").Map | null>(null);
  const [basemap, setBasemap] = useState<BasemapStyle>("satellite");
  const [showGrid, setShowGrid] = useState(true);
  const [showSimbaRings, setShowSimbaRings] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);

  useEffect(() => {
    setBasemap((prev) =>
      prev === "satellite" ? "satellite" : theme === "dark" ? "dark" : "light"
    );
  }, [theme]);

  useEffect(() => {
    let mounted = true;
    let mapInstance: import("maplibre-gl").Map | null = null;

    async function initMap() {
      if (!containerRef.current) return;
      const maplibregl = (await import("maplibre-gl")).default;
      if (!mounted || !containerRef.current) return;

      const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const overlays = buildOverlayGeoJSON(areas);

      mapInstance = new maplibregl.Map({
        container: containerRef.current,
        style: buildBasemapSpec(basemap),
        center: STUDY_CENTER,
        zoom: 13.6,
        keyboard: true,
        attributionControl: false,
      });

      mapInstance.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
      mapInstance.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
      mapInstance.addControl(
        new maplibregl.ScaleControl({ maxWidth: 110, unit: "metric" }),
        "bottom-right"
      );

      mapInstance.on("load", () => {
        if (!mapInstance || !mounted) return;

        mapInstance.addSource("study-box", { type: "geojson", data: overlays.studyBox });
        mapInstance.addSource("plot-polygons", { type: "geojson", data: overlays.plotPolygons });
        mapInstance.addSource("plot-centers", { type: "geojson", data: overlays.plotCenters });
        mapInstance.addSource("town-ref", { type: "geojson", data: overlays.townRef });

        mapInstance.addLayer({
          id: "study-box-fill",
          type: "fill",
          source: "study-box",
          paint: { "fill-color": "#0075eb", "fill-opacity": 0.1 },
        });

        mapInstance.addLayer({
          id: "study-box-outline",
          type: "line",
          source: "study-box",
          paint: {
            "line-color": basemap === "light" ? "#003087" : "#ffffff",
            "line-width": 2,
            "line-dasharray": [4, 3],
          },
        });

        mapInstance.addLayer({
          id: "plot-fills",
          type: "fill",
          source: "plot-polygons",
          paint: { "fill-color": ["get", "color"], "fill-opacity": 0.55 },
        });

        mapInstance.addLayer({
          id: "plot-outlines",
          type: "line",
          source: "plot-polygons",
          paint: { "line-color": "#ffffff", "line-width": 1.8 },
        });

        mapInstance.addLayer({
          id: "plot-selected-outline",
          type: "line",
          source: "plot-polygons",
          filter: ["==", ["get", "area"], selectedArea ?? ""],
          paint: { "line-color": "#f7c948", "line-width": 4 },
        });

        mapInstance.addLayer({
          id: "simba-rings",
          type: "circle",
          source: "plot-centers",
          filter: ["==", ["get", "has_simba"], true],
          paint: {
            "circle-radius": 14,
            "circle-color": "rgba(0,0,0,0)",
            "circle-stroke-color": "#f7c948",
            "circle-stroke-width": 2.4,
          },
        });

        mapInstance.addLayer({
          id: "plot-center-dots",
          type: "circle",
          source: "plot-centers",
          paint: {
            "circle-radius": 5,
            "circle-color": "#ffffff",
            "circle-stroke-color": ["get", "color"],
            "circle-stroke-width": 2.5,
          },
        });

        mapInstance.addLayer({
          id: "town-dot",
          type: "circle",
          source: "town-ref",
          paint: {
            "circle-radius": 7,
            "circle-color": "#e5482b",
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2.5,
          },
        });

        const popup = new maplibregl.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 12,
        });

        mapInstance.on("mouseenter", "plot-fills", () => {
          if (mapInstance) mapInstance.getCanvas().style.cursor = "pointer";
        });

        mapInstance.on("mouseleave", "plot-fills", () => {
          if (mapInstance) mapInstance.getCanvas().style.cursor = "";
          popup.remove();
        });

        mapInstance.on("mousemove", "plot-fills", (e) => {
          if (!mapInstance || !e.features?.length) return;
          const props = e.features[0].properties as Record<string, string | number | boolean>;

          const el = document.createElement("div");
          el.className = "space-y-1 text-xs";

          const title = document.createElement("div");
          title.className = "font-display font-bold text-sm";
          title.textContent = `Plot ${props.area} · ${props.treatment_group}`;
          el.appendChild(title);

          const stat = document.createElement("div");
          stat.className = "font-mono tabular-nums";
          stat.textContent = `May mean: ${Number(props.may_mean).toFixed(1)} cm (n=${props.may_n})`;
          el.appendChild(stat);

          if (props.simba_file) {
            const simba = document.createElement("div");
            simba.className = "font-mono";
            simba.style.color = "#0075eb";
            simba.textContent = `SIMBA: ${props.simba_file}`;
            el.appendChild(simba);
          }

          popup.setLngLat(e.lngLat).setDOMContent(el).addTo(mapInstance);
        });

        mapInstance.on("click", "plot-fills", (e) => {
          if (!e.features?.length) return;
          const code = String(e.features[0].properties?.area ?? "");
          if (code) onSelectArea(code);
        });

        mapInstance.on("click", "town-dot", (e) => {
          if (!mapInstance) return;
          const el = document.createElement("div");
          el.className = "text-xs space-y-0.5";
          const h = document.createElement("div");
          h.className = "font-display font-bold";
          h.textContent = "Cambridge Bay · CHARS & EHTO";
          const p = document.createElement("div");
          p.textContent = "Inuit co-research hub (~7 km NW of study site)";
          el.append(h, p);
          new maplibregl.Popup({ offset: 10 }).setLngLat(e.lngLat).setDOMContent(el).addTo(mapInstance);
        });

        mapRef.current = mapInstance;
        setMapReady(true);

        if (prefersReducedMotion) {
          mapInstance.jumpTo({ center: STUDY_CENTER, zoom: 13.6 });
        }
      });
    }

    void initMap();

    return () => {
      mounted = false;
      setMapReady(false);
      mapRef.current = null;
      if (mapInstance) mapInstance.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    if (map.getLayer("plot-selected-outline")) {
      map.setFilter("plot-selected-outline", ["==", ["get", "area"], selectedArea ?? ""]);
    }
    if (map.getLayer("study-box-fill")) {
      map.setLayoutProperty("study-box-fill", "visibility", showGrid ? "visible" : "none");
      map.setLayoutProperty("study-box-outline", "visibility", showGrid ? "visible" : "none");
    }
    if (map.getLayer("simba-rings")) {
      map.setLayoutProperty("simba-rings", "visibility", showSimbaRings ? "visible" : "none");
    }
  }, [selectedArea, showGrid, showSimbaRings, mapReady]);

  const flyTo = (center: [number, number], zoom: number) => {
    const map = mapRef.current;
    if (!map) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) map.jumpTo({ center, zoom });
    else map.flyTo({ center, zoom, duration: 900 });
  };

  return (
    <div className="space-y-3 sm:space-y-0">
      <div className="relative w-full h-[380px] sm:h-[540px] lg:h-[600px] rounded-[24px] overflow-hidden media-frame shadow-[var(--shadow-card)] bg-[#0b1524]">
        <div ref={containerRef} className="w-full h-full" />

        {/* Mobile Toggle Button for Map Controls (keeps map unobstructed on phones) */}
        <button
          type="button"
          onClick={() => setMobileControlsOpen((o) => !o)}
          aria-expanded={mobileControlsOpen}
          className="sm:hidden absolute top-3 left-3 z-20 hud-glass !rounded-full h-10 px-3.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-transform duration-150 ease-[var(--ease-out)] active:scale-[0.96] cursor-pointer"
        >
          {mobileControlsOpen ? (
            <>
              <X className="w-3.5 h-3.5" strokeWidth={2} />
              <span>Close</span>
            </>
          ) : (
            <>
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--accent-blue)]" strokeWidth={1.75} />
              <span>Map layers</span>
            </>
          )}
        </button>

        {/* Top-Left Floating Pill Controls (always visible on sm+, toggleable on mobile) */}
        <div
          className={`${
            mobileControlsOpen ? "block" : "hidden"
          } sm:block absolute top-14 sm:top-4 left-3 sm:left-4 z-10 hud-glass p-3 space-y-2.5 w-[236px] sm:w-auto sm:max-w-[248px]`}
        >
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
            <Satellite className="w-3.5 h-3.5 text-[var(--accent-blue)]" strokeWidth={1.75} />
            <span>Map style</span>
          </div>
          <div className="grid grid-cols-3 gap-1 bg-[var(--bg-elevated)] p-1 rounded-full">
            {(["satellite", "light", "dark"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBasemap(mode)}
                className={`px-2 py-1.5 rounded-full text-[11px] font-medium capitalize cursor-pointer transition-[background-color,color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] ${
                  basemap === mode
                    ? "bg-[var(--ink-primary)] text-[var(--bg-surface)] shadow-sm"
                    : "text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="pt-1.5 border-t border-[var(--border-hairline)] flex flex-col gap-1.5 text-xs">
            <label className="flex items-center gap-2 min-h-[28px] cursor-pointer text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                checked={showGrid}
                onChange={(e) => setShowGrid(e.target.checked)}
                className="accent-[var(--accent-blue)]"
              />
              <Layers className="w-3.5 h-3.5 text-[var(--accent-blue)]" strokeWidth={1.75} />
              <span>1 × 1 km grid</span>
            </label>
            <label className="flex items-center gap-2 min-h-[28px] cursor-pointer text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                checked={showSimbaRings}
                onChange={(e) => setShowSimbaRings(e.target.checked)}
                className="accent-[var(--accent-amber)]"
              />
              <Radio className="w-3.5 h-3.5 text-[var(--accent-amber)]" strokeWidth={1.75} />
              <span>SIMBA buoys</span>
            </label>
          </div>

          <div className="pt-1.5 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                flyTo(STUDY_CENTER, 13.6);
                setMobileControlsOpen(false);
              }}
              className="flex items-center justify-center gap-1 min-h-[34px] rounded-full text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:bg-[var(--bg-inset)] transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] cursor-pointer"
            >
              <Compass className="w-3 h-3 text-[var(--accent-blue)]" strokeWidth={1.75} />
              <span>Study grid</span>
            </button>
            <button
              type="button"
              onClick={() => {
                flyTo([-104.99, 69.102], 11.2);
                setMobileControlsOpen(false);
              }}
              className="flex items-center justify-center gap-1 min-h-[34px] rounded-full text-[11px] font-medium bg-[var(--bg-elevated)] text-[var(--ink-primary)] hover:bg-[var(--bg-inset)] transition-[background-color,transform] duration-150 ease-[var(--ease-out)] active:scale-[0.96] cursor-pointer"
            >
              <MapPin className="w-3 h-3 text-[var(--accent-signal)]" strokeWidth={1.75} />
              <span>Full bay</span>
            </button>
          </div>
        </div>

        {/* Bottom-Left Floating Legend on Tablet/Desktop (sm+) */}
        <div className="hidden sm:block absolute bottom-4 left-4 z-10 hud-glass px-4 py-3 max-w-[340px] space-y-2">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-medium">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#64748b]" /> Control
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#e5482b]" /> Flood-Dec
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#0075eb]" /> Flood-Jan
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" /> Flood-DF
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#00b4d8]" /> Flood-JF
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border-2 border-[#f7c948]" /> SIMBA
            </span>
          </div>
          <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
            Anchored at <span className="font-mono text-[var(--ink-secondary)] tabular-nums">69.1°N, 105°W</span>.
            Internal positions of the 11 circular plots are schematic because the public CSVs omit
            per-borehole GPS.
          </p>
        </div>
      </div>

      {/* Compact Below-Map Legend on Mobile (< sm) so the map canvas stays clean */}
      <div className="sm:hidden hud-panel px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] font-medium">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#64748b]" /> Control
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#e5482b]" /> Flood-Dec
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0075eb]" /> Flood-Jan
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#7c3aed]" /> Flood-DF
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00b4d8]" /> Flood-JF
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#f7c948]" /> SIMBA
          </span>
        </div>
        <p className="text-[11px] text-[var(--ink-muted)] leading-snug">
          Anchored at <span className="font-mono text-[var(--ink-secondary)] tabular-nums">69.1°N, 105°W</span>.
          Plot positions are schematic (public CSVs omit per-borehole GPS).
        </p>
      </div>
    </div>
  );
}
