"use client";

import { useEffect, useRef, useState } from "react";
import { Compass, Layers, MapPin, Radio, Satellite } from "lucide-react";
import type { AreaSummary } from "@/lib/types";
import { useTheme } from "@/components/ThemeContext";

interface CambridgeBayMapProps {
  areas: AreaSummary[];
  selectedArea: string | null;
  onSelectArea: (areaCode: string | null) => void;
}

type BasemapStyle = "dark" | "satellite" | "light";

// Verified Cambridge Bay coordinates (Blanchard-Wrigglesworth et al. 2026: 69.1°N, 105°W, ~7 km SE of town)
const TOWN_CHARS: [number, number] = [-105.0597, 69.1169];
const STUDY_CENTER: [number, number] = [-104.93, 69.086];

// Schematic relative offsets (meters from 1x1 km study center) for the 11 circular plots (r = 100 m)
// Public Zenodo CSVs do not include per-plot GPS coordinates; layout is explicitly marked schematic.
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

function buildBasemapSpec(style: BasemapStyle) {
  const tileSources: Record<BasemapStyle, { tiles: string[]; attribution: string }> = {
    dark: {
      tiles: [
        "https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
        "https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png",
      ],
      attribution: "© OpenStreetMap contributors · © CARTO",
    },
    light: {
      tiles: [
        "https://a.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png",
        "https://b.basemaps.cartocdn.com/light_all/{z}/{x}/{y}@2x.png",
      ],
      attribution: "© OpenStreetMap contributors · © CARTO",
    },
    satellite: {
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      attribution: "Tiles © Esri — Maxar, Earthstar Geographics, Arctic imagery",
    },
  };

  const chosen = tileSources[style];
  return {
    version: 8 as const,
    sources: {
      basemap: {
        type: "raster" as const,
        tiles: chosen.tiles,
        tileSize: 256,
        attribution: chosen.attribution,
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
          color: a.treatment_group === "Control" ? "#94a3b8" : a.color,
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
          color: a.treatment_group === "Control" ? "#94a3b8" : a.color,
          may_mean_label:
            a.may_matched_mean_cm !== null ? `${a.area}\n${a.may_matched_mean_cm.toFixed(0)}cm` : a.area,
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
          subtitle: "~7 km NW of study grid (69.12°N, 105.06°W)",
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
  const [basemap, setBasemap] = useState<BasemapStyle>("dark");
  const [showGrid, setShowGrid] = useState(true);
  const [showSimbaRings, setShowSimbaRings] = useState(true);
  const [mapReady, setMapReady] = useState(false);

  // Sync default basemap when theme toggles unless user explicitly picked satellite
  useEffect(() => {
    setBasemap((prev) => (prev === "satellite" ? "satellite" : theme === "light" ? "light" : "dark"));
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
      mapInstance.addControl(new maplibregl.ScaleControl({ maxWidth: 110, unit: "metric" }), "bottom-right");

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
          paint: {
            "fill-color": "#00c4d1",
            "fill-opacity": 0.06,
          },
        });

        mapInstance.addLayer({
          id: "study-box-outline",
          type: "line",
          source: "study-box",
          paint: {
            "line-color": "#00c4d1",
            "line-width": 1.6,
            "line-dasharray": [4, 3],
          },
        });

        mapInstance.addLayer({
          id: "plot-fills",
          type: "fill",
          source: "plot-polygons",
          paint: {
            "fill-color": ["get", "color"],
            "fill-opacity": 0.42,
          },
        });

        mapInstance.addLayer({
          id: "plot-outlines",
          type: "line",
          source: "plot-polygons",
          paint: {
            "line-color": ["get", "color"],
            "line-width": 2,
          },
        });

        mapInstance.addLayer({
          id: "plot-selected-outline",
          type: "line",
          source: "plot-polygons",
          filter: ["==", ["get", "area"], selectedArea ?? ""],
          paint: {
            "line-color": "#f7d354",
            "line-width": 3.5,
          },
        });

        mapInstance.addLayer({
          id: "simba-rings",
          type: "circle",
          source: "plot-centers",
          filter: ["==", ["get", "has_simba"], true],
          paint: {
            "circle-radius": 14,
            "circle-color": "rgba(0, 0, 0, 0)",
            "circle-stroke-color": "#f7d354",
            "circle-stroke-width": 2,
            "circle-stroke-opacity": 0.9,
          },
        });

        mapInstance.addLayer({
          id: "plot-center-dots",
          type: "circle",
          source: "plot-centers",
          paint: {
            "circle-radius": 5,
            "circle-color": "#eef2f6",
            "circle-stroke-color": ["get", "color"],
            "circle-stroke-width": 2,
          },
        });

        mapInstance.addLayer({
          id: "town-dot",
          type: "circle",
          source: "town-ref",
          paint: {
            "circle-radius": 6,
            "circle-color": "#f5592b",
            "circle-stroke-color": "#ffffff",
            "circle-stroke-width": 2,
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

          // Safe DOM popup construction (never raw HTML string injection)
          const el = document.createElement("div");
          el.className = "space-y-1 text-xs font-mono";

          const title = document.createElement("div");
          title.className = "font-semibold text-sm";
          title.textContent = `Plot ${props.area} · ${props.treatment_group}`;
          el.appendChild(title);

          const stat = document.createElement("div");
          stat.textContent = `May mean: ${Number(props.may_mean).toFixed(1)} cm (n=${props.may_n})`;
          el.appendChild(stat);

          if (props.simba_file) {
            const simba = document.createElement("div");
            simba.style.color = "#f7d354";
            simba.textContent = `SIMBA: ${props.simba_file}`;
            el.appendChild(simba);
          }

          const hint = document.createElement("div");
          hint.style.opacity = "0.7";
          hint.textContent = "Click plot to inspect telemetry";
          el.appendChild(hint);

          popup.setLngLat(e.lngLat).setDOMContent(el).addTo(mapInstance);
        });

        mapInstance.on("click", "plot-fills", (e) => {
          if (!e.features?.length) return;
          const code = String(e.features[0].properties?.area ?? "");
          if (code) {
            onSelectArea(code);
          }
        });

        mapInstance.on("click", "town-dot", (e) => {
          if (!mapInstance) return;
          const el = document.createElement("div");
          el.className = "text-xs font-mono space-y-0.5";
          const h = document.createElement("div");
          h.className = "font-semibold";
          h.textContent = "Cambridge Bay · CHARS & EHTO";
          const p = document.createElement("div");
          p.textContent = "Inuit co-research partner hub (~7 km NW of study site)";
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
    // Re-init map cleanly when basemap changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [basemap]);

  // Update selection highlight & layer visibility without rebuilding the map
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
    if (reduced) {
      map.jumpTo({ center, zoom });
    } else {
      map.flyTo({ center, zoom, duration: 900 });
    }
  };

  return (
    <div className="relative w-full h-[540px] lg:h-[600px] rounded-[10px] overflow-hidden border border-[var(--border-hairline)] bg-[#0b1118]">
      <div ref={containerRef} className="w-full h-full" />

      {/* Top-Left Floating HUD: Basemap & Layer Controls (NASA Worldview / Kepler style) */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-2 max-w-[240px]">
        <div className="hud-glass p-2.5 space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-mono text-[var(--ink-secondary)]">
            <Satellite className="w-3.5 h-3.5 text-[var(--accent-ice)]" />
            <span>BASEMAP</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(["dark", "satellite", "light"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setBasemap(mode)}
                className={`px-2 py-1 rounded text-[11px] font-mono capitalize cursor-pointer transition-colors ${
                  basemap === mode
                    ? "bg-[var(--accent-ice)] text-[#0a1016] font-semibold"
                    : "bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <div className="pt-1.5 border-t border-[var(--border-hairline)] flex flex-col gap-1.5 text-[11px]">
            <label className="flex items-center gap-2 cursor-pointer text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                checked={showGrid}
                onChange={(e) => setShowGrid(e.target.checked)}
                className="accent-[var(--accent-ice)]"
              />
              <Layers className="w-3 h-3 text-[var(--accent-ice)]" />
              <span>1 × 1 km study grid</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-[var(--ink-secondary)]">
              <input
                type="checkbox"
                checked={showSimbaRings}
                onChange={(e) => setShowSimbaRings(e.target.checked)}
                className="accent-[var(--accent-amber)]"
              />
              <Radio className="w-3 h-3 text-[var(--accent-amber)]" />
              <span>SIMBA buoy rings</span>
            </label>
          </div>

          <div className="pt-1.5 border-t border-[var(--border-hairline)] grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => flyTo(STUDY_CENTER, 13.6)}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded text-[10px] font-mono bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <Compass className="w-3 h-3 text-[var(--accent-ice)]" />
              Study grid
            </button>
            <button
              type="button"
              onClick={() => flyTo([-104.99, 69.102], 11.2)}
              className="flex items-center justify-center gap-1 px-2 py-1 rounded text-[10px] font-mono bg-[var(--bg-elevated)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <MapPin className="w-3 h-3 text-[var(--accent-signal)]" />
              Full bay
            </button>
          </div>
        </div>
      </div>

      {/* Bottom-Left Floating Legend + Honest Schematic Disclaimer */}
      <div className="absolute bottom-3 left-3 z-10 hud-glass px-3 py-2.5 max-w-[320px] space-y-2">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#94a3b8]" /> Control
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#f5592b]" /> Flood-Dec
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#008fa1]" /> Flood-Jan
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#6b46c1]" /> Flood-DF
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#00c4d1]" /> Flood-JF
          </span>
          <span className="flex items-center gap-1.5 text-[var(--accent-amber)]">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-[#f7d354]" /> SIMBA
          </span>
        </div>
        <p className="text-[10px] text-[var(--ink-muted)] leading-snug">
          Site anchored at <span className="font-mono text-[var(--ink-secondary)]">69.1°N, 105°W</span>{" "}
          (eastern Cambridge Bay). Internal positions of the 11 circular plots (r = 100 m) are
          schematic because public Zenodo CSVs omit per-borehole GPS coordinates.
        </p>
      </div>
    </div>
  );
}
