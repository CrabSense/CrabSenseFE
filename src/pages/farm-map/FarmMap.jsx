import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Box, ChevronRight, LocateFixed, MapPin, MapPinOff, Pencil, RefreshCw, Search, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import GoongMap from "@/components/farm-management/GoongMap";
import AreaFormModal from "@/components/farm-management/areas/AreaFormModal";
import useTranslation from "@/hooks/useTranslation";
import useSelectedArea from "@/hooks/useSelectedArea";
import farmManagementService from "@/services/farmManagementService";
import { areaAddress, areaStatus, hasCoordinates, markerGroups, statusColors } from "@/lib/farmMap";

const searchText = text => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("đ", "d");
const action = "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors disabled:opacity-60";

export default function FarmMap() {
  const { t, language } = useTranslation();
  const { setSelectedAreaId, reloadAreas } = useSelectedArea();
  const navigate = useNavigate();
  const [areas, setAreas] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [editArea, setEditArea] = useState(null);
  const [query, setQuery] = useState("");
  const [unlocated, setUnlocated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const row = useRef(null);

  // Fetch all assigned areas even when the header is focused on a single area.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    farmManagementService.getAreaMap(controller.signal)
      .then(data => { if (!controller.signal.aborted) setAreas(data); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [revision]);

  const groups = useMemo(() => markerGroups(areas), [areas]);
  const geoCount = areas.filter(hasCoordinates).length;
  const filtered = areas.filter(area => {
    if (unlocated && hasCoordinates(area)) return false;
    return searchText([area.code, area.name, areaAddress(area)].join(" ")).includes(searchText(query.trim()));
  });
  const activeGroup = groups.find(g => g.areas.some(a => a.id === selectedId));
  const selectPin = useCallback(id => {
    setUnlocated(false);
    setQuery("");
    setSelectedId(id);
  }, []);

  useEffect(() => {
    if (selectedId) row.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  function changeFilter(next) {
    setUnlocated(next);
    setSelectedId(null);
  }

  async function saved(area) {
    selectPin(area.id);
    setAreas(list => list.map(item => item.id === area.id ? area : item));
    setRevision(value => value + 1);
    await reloadAreas();
  }

  return (
    <section className="space-y-4 text-[#153b56]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-[#dbf2ed] p-2.5 text-[#0d786e]"><MapPin size={21} /></div>
          <div>
            <h1 className="text-xl font-semibold tracking-tight">{t("farmMap.title")}</h1>
            <p className="mt-0.5 text-xs text-[#537182]" aria-live="polite">
              {loading ? "…" : `${geoCount}/${areas.length} ${t("farmMap.titleCount")}`}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setRevision(v => v + 1)} disabled={loading}
          className={`${action} border border-[#d5e6e4] bg-white hover:bg-[#eef8f6]`}>
          <RefreshCw className={loading ? "animate-spin" : ""} size={15} />{t("farmMap.refresh")}
        </button>
      </div>

      {failed && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{t("farmMap.error")}</p>}
      <div className="grid overflow-hidden rounded-2xl border border-[#d8e6e9] bg-white shadow-sm lg:h-[clamp(560px,calc(100dvh-190px),1040px)] lg:grid-cols-[minmax(305px,30%)_minmax(0,1fr)]">
        <aside className="flex min-h-0 min-w-0 flex-col lg:border-r lg:border-[#d8e6e9]">
          <div className="space-y-3 border-b border-[#e4edef] p-4">
            <label className="flex h-10 items-center gap-2 rounded-xl border border-[#d8e6e9] bg-[#f9fbfb] px-3 focus-within:border-teal-600">
              <Search className="shrink-0 text-[#638191]" size={17} />
              <input type="search" aria-label={t("farmMap.search")} value={query}
                onChange={e => { setQuery(e.target.value); setSelectedId(null); }}
                className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-[#6d8795]"
                placeholder={t("farmMap.search")} />
            </label>
            <div className="flex flex-wrap items-center gap-1.5">
              {[false, true].map(missing => (
                <button key={String(missing)} type="button" aria-pressed={missing === unlocated}
                  onClick={() => changeFilter(missing)}
                  className={`rounded-full px-2.5 py-1.5 text-xs font-medium ${missing === unlocated
                    ? "bg-[#0f766e] text-white" : "bg-[#f0f5f6] text-[#527082] hover:bg-teal-50"}`}>
                  {t(missing ? "farmMap.unlocated" : "farmMap.all")} · {missing ? areas.length - geoCount : areas.length}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 divide-y divide-[#e4edef] overflow-y-auto max-lg:max-h-[64dvh]">
            {loading && !areas.length && <div className="animate-pulse space-y-3 p-4">
              {[1, 2, 3].map(n => <div key={n} className="h-16 rounded-xl bg-[#edf4f4]" />)}
            </div>}
            {!loading && !failed && !filtered.length && <div className="p-8 text-center text-sm text-[#638191]">
              <p>{t(areas.length ? "farmMap.noResult" : "farmMap.empty")}</p>
              {!areas.length && <Link className="mt-3 inline-block text-teal-700 underline" to="/farm-management">{t("farmMap.goTo")}</Link>}
            </div>}
            {filtered.map(area => {
              const selected = area.id === selectedId;
              const status = areaStatus(area);
              const located = hasCoordinates(area);
              return (
                <article key={area.id} ref={selected ? row : null} className={selected ? "bg-[#f0faf7] shadow-[inset_3px_0_#0f8177]" : ""}>
                  <button type="button" aria-expanded={selected} onClick={() => setSelectedId(selected ? null : area.id)}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left hover:bg-[#ecf7f580]">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: statusColors[status] }}/>
                        <span className="truncate text-sm font-semibold">{area.name}</span>
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-[#627d8a]">
                        {area.code} <span>·</span> {t(`farmMap.${status}`)}
                        {!located && <span className="inline-flex items-center gap-1 text-[#9d671b]"><MapPinOff size={12}/>{t("farmMap.unlocated")}</span>}
                      </span>
                      <span className={`mt-1 block break-words text-xs leading-5 text-[#527082] ${selected ? "" : "truncate"}`}>
                        {areaAddress(area) || t("farmMap.noAddress")}
                      </span>
                    </span>
                    {selected ? <X size={15}/> : <ChevronRight size={15} className="text-[#73909b]" />}
                  </button>
                  {selected && <div className="space-y-3 px-4 pb-4">
                    {located && <p className="flex items-center gap-1.5 text-xs tabular-nums text-[#106a62]">
                      <LocateFixed size={14}/>{area.latitude.toFixed(6)}, {area.longitude.toFixed(6)}
                    </p>}
                    {activeGroup?.areas.length > 1 && <div className="flex flex-wrap items-center gap-1 text-xs">
                      <span>{activeGroup.areas.length} {t("farmMap.same")}</span>
                      {activeGroup.areas.map(other => <button key={other.id} type="button" disabled={other.id === area.id}
                        onClick={() => selectPin(other.id)} className="rounded-md bg-white px-1.5 py-1 text-teal-700 disabled:bg-teal-700 disabled:text-white">{other.code}</button>)}
                    </div>}
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-[#d8eae6] bg-white p-3 text-xs">
                      {[["size", area.areaSquareMeters == null ? "—" : area.areaSquareMeters.toLocaleString(language) + " m²"],
                        ["rows", area.rowCount], ["boxes", area.boxCount], ["crabs", area.crabCount]].map(([key, value]) =>
                        <div key={key}><dt className="text-[#627d8a]">{t(`farmMap.${key}`)}</dt><dd className="font-semibold tabular-nums">{value ?? 0}</dd></div>)}
                    </dl>
                    {area.isActive && <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setEditArea(area)} className={`${action} border border-[#bfddd9] bg-white text-teal-800`}>
                        <Pencil size={13}/>{t(located ? "farmMap.edit" : "farmMap.add")}
                      </button>
                      <button type="button" onClick={() => { setSelectedAreaId(area.id); navigate("/simulation-3d"); }}
                        className={`${action} bg-[#0f766e] text-white hover:bg-[#10655e]`}>
                        <Box size={15}/>{t("farmMap.view3D")}
                      </button>
                    </div>}
                  </div>}
                </article>
              );
            })}
          </div>
        </aside>

        <div className="relative order-first flex min-h-0 min-w-0 flex-col lg:order-last">
          <div className="relative h-[44dvh] min-h-[290px] lg:h-auto lg:flex-1">
            <GoongMap groups={groups} selectedId={selectedId} onSelect={selectPin}/>
            {!loading && !failed && !groups.length && <p className="pointer-events-none absolute inset-x-4 bottom-9 mx-auto w-fit max-w-[75%] rounded-xl bg-white/95 p-3 text-center text-xs text-[#436371] shadow">
              {t("farmMap.noPins")}
            </p>}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[#d8e6e9] px-4 py-3 text-xs text-[#486777]">
            {Object.entries(statusColors).map(([key, color]) => <span className="flex items-center gap-1.5" key={key}>
              <span className="size-2.5 rounded-full" style={{ backgroundColor: color }}/>{t(`farmMap.${key}`)}
            </span>)}
          </div>
        </div>
      </div>
      {editArea && <AreaFormModal open area={editArea} onClose={() => setEditArea(null)} onSuccess={saved}/>}
    </section>
  );
}
