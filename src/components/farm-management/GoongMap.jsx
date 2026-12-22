import { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import { Map as LibreMap, Marker, NavigationControl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Layers, Maximize, RefreshCw } from "lucide-react";
import useTranslation from "@/hooks/useTranslation";
import { areaStatus, statusColors } from "@/lib/farmMap";

const tilesKey = import.meta.env.VITE_GOONG_MAPTILES_KEY?.trim();
const vietnam = [[101.5, 8.1], [110.2, 23.6]];
const empty = [];
const tools = "inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-[#153b56] shadow-sm hover:bg-teal-50";

function pinElement(group, selected) {
  const button = document.createElement("button");
  button.type = "button";
  const names = group.areas.map(area => area.name).join(" · ");
  button.title = names;
  button.setAttribute("aria-label", names);
  button.setAttribute("aria-pressed", String(selected));
  button.className = "group cursor-pointer outline-offset-4";
  const dot = document.createElement("span");
  const states = group.areas.map(areaStatus);
  const state = ["alert", "watch", "normal", "closed"].find(key => states.includes(key));
  dot.style.backgroundColor = statusColors[state];
  dot.className = "flex size-9 -rotate-45 items-center justify-center rounded-full rounded-bl-[5px] border-[3px] border-white text-[13px] font-bold text-white shadow-[0_3px_10px_#082e4c60] transition-transform group-hover:scale-110"
    + (selected ? " scale-110 ring-4 ring-teal-800/30" : "");
  const center = document.createElement("span");
  center.className = group.areas.length > 1 ? "rotate-45" : "size-3 rounded-full bg-white";
  if (group.areas.length > 1) center.textContent = String(group.areas.length);
  dot.append(center);
  button.append(dot);
  return button;
}

function fit(map, groups, duration) {
  if (groups.length === 1) {
    map.easeTo({ center: groups[0].point, zoom: 16, duration });
    return;
  }
  const points = groups.length ? groups.map(g => g.point) : vietnam;
  const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
  map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]],
    { padding: { top: 80, bottom: 54, left: 45, right: 45 }, maxZoom: 17, duration });
}

export default function GoongMap({ groups = empty, selectedId, onSelect, point, onMove, disabled = false }) {
  const { t } = useTranslation();
  const container = useRef(null);
  const [map, setMap] = useState(null);
  const [satellite, setSatellite] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const picker = Boolean(onMove);
  const active = groups.find(g => g.areas.some(area => area.id === selectedId));
  const latitude = point?.latitude, longitude = point?.longitude;

  useEffect(() => {
    if (!tilesKey) return;
    let instance;
    let alive = true;
    let observer;
    const style = satellite ? "goong_satellite" : "goong_map_web";
    const timeout = setTimeout(() => { if (alive) setError(true); }, 18000);
    try {
      instance = new LibreMap({
        container: container.current, center: [106.1, 16], zoom: 4,
        style: `https://tiles.goong.io/assets/${style}.json?api_key=${encodeURIComponent(tilesKey)}`,
        renderWorldCopies: false, dragRotate: false, pitchWithRotate: false,
        attributionControl: { compact: true, customAttribution: "© Goong" },
      });
      instance.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
      instance.on("error", () => {
        if (alive && !instance.getStyle()?.layers?.length) setError(true);
      });
      instance.once("load", () => {
        clearTimeout(timeout);
        if (alive) setError(false);
      });
      observer = new ResizeObserver(() => instance.resize());
      observer.observe(container.current);
      setMap(instance);
    } catch {
      setError(true);
    }
    return () => {
      alive = false;
      clearTimeout(timeout);
      observer?.disconnect();
      instance?.remove();
      setMap(null);
    };
  }, [satellite, attempt]);

  useEffect(() => {
    if (!map || picker) return;
    const markers = groups.map(group => {
      const button = pinElement(group, active === group);
      button.onclick = event => {
        event.stopPropagation();
        const i = group.areas.findIndex(a => a.id === selectedId);
        onSelect(group.areas[(i + 1) % group.areas.length].id);
      };
      return new Marker({ element: button, anchor: "bottom", offset: [0, -5] })
        .setLngLat(group.point).addTo(map);
    });
    return () => markers.forEach(marker => marker.remove());
  }, [map, picker, groups, active, selectedId, onSelect]);

  useEffect(() => {
    if (!map || picker) return;
    if (active) map.easeTo({ center: active.point, zoom: Math.max(map.getZoom(), 15), duration: 480 });
    else fit(map, groups, 0);
  }, [map, active, groups, picker]);

  useEffect(() => {
    if (!map || !picker) return;
    const place = ({ lngLat }) => {
      if (!disabled) onMove({ latitude: lngLat.lat, longitude: lngLat.lng });
    };
    let marker;
    if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
      const center = [longitude, latitude];
      map.jumpTo({ center, zoom: Math.max(16, map.getZoom()) });
      marker = new Marker({ draggable: !disabled, color: "#087e72" }).setLngLat(center).addTo(map);
      marker.on("dragend", () => place({ lngLat: marker.getLngLat() }));
    } else fit(map, [], 0);
    map.on("click", place);
    return () => { marker?.remove(); map.off("click", place); };
  }, [map, picker, latitude, longitude, onMove, disabled]);

  return (
    <div className="relative isolate h-full w-full overflow-hidden bg-[#edf4f4]" aria-label={t("farmMap.title")}>
      <div ref={container} className="h-full w-full" />
      {(!tilesKey || error) && (
        <div role="alert" className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-[#eff6f6] p-5 text-center text-sm text-slate-700">
          {t("farmMap.tileError")}
          {tilesKey && <button type="button" className={tools} onClick={() => { setError(false); setAttempt(v => v + 1); }}>
            <RefreshCw size={14}/>{t("farmMap.retry")}
          </button>}
        </div>
      )}
      {tilesKey && <div className="absolute left-3 top-3 flex items-center gap-2">
        <button type="button" className={tools} onClick={() => { setError(false); setSatellite(v => !v); }}>
          <Layers size={15}/>{t(satellite ? "farmMap.map" : "farmMap.satellite")}
        </button>
        {!picker && map && <button type="button" className={tools} onClick={() => { onSelect(null); fit(map, groups, 350); }}>
          <Maximize size={14}/>{t("farmMap.fit")}
        </button>}
      </div>}
    </div>
  );
}

GoongMap.propTypes = {
  groups: PropTypes.array, selectedId: PropTypes.string, onSelect: PropTypes.func,
  point: PropTypes.object, onMove: PropTypes.func, disabled: PropTypes.bool,
};
