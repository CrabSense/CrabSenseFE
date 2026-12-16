import { useCallback, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { Field } from "../../../components/rails/RailUi";
import useRailData from "../../../components/rails/useRailData";
import railService from "../../../services/railService";
import { kioskLabel } from "./railKiosk";
import { emptyRailFilters, filterRails } from "./railListFilters";

export function useRailListFilters(rails, areas) {
  const [filters, setFilters] = useState(emptyRailFilters);
  const areaKey = [...new Set(rails.filter(rail => rail.kioskId).map(rail => rail.farmingAreaId))]
    .filter(Boolean).sort().join(",");
  const loadKiosks = useCallback(async signal => {
    if (!areaKey) return [];
    const results = await Promise.allSettled(areaKey.split(",").map(area => railService.kiosks(area, signal)));
    return results.flatMap(result => result.status === "fulfilled" ? result.value : []);
  }, [areaKey]);
  const { data } = useRailData(loadKiosks, 60_000);
  const kiosks = useMemo(() => new Map((data || []).map(kiosk => [kiosk.id, kiosk])), [data]);
  const rows = useMemo(() => filterRails(rails, filters, kiosks), [rails, filters, kiosks]);
  const scopedRails = filters.area ? rails.filter(rail => rail.farmingAreaId === filters.area) : rails;
  const areaLabels = new Map(areas.map(area => [area.farmingAreaId, area.areaName]));
  for (const rail of rails) {
    if (!areaLabels.has(rail.farmingAreaId)) areaLabels.set(rail.farmingAreaId, rail.farmingAreaName || rail.farmingAreaId);
  }
  const controllers = [...new Set(scopedRails.map(rail => rail.controllerCode).filter(Boolean))].sort();
  const kioskOptions = [...new Set(scopedRails.map(rail => rail.kioskId).filter(Boolean))]
    .map(id => {
      const kiosk = kiosks.get(id);
      return [id, kiosk?.code ? kioskLabel(kiosk) : id];
    }).sort(([, a], [, b]) => a.localeCompare(b, "vi"));
  const change = (key, value) => setFilters(current => ({
    ...current, [key]: value, ...(key === "area" ? { controller: "", kiosk: "" } : {}),
  }));
  return { filters, rows, kiosks, areaLabels, controllers, kioskOptions, change, clear: () => setFilters(emptyRailFilters) };
}

export default function RailListFilterBar({ list, total }) {
  const { filters, rows, areaLabels, controllers, kioskOptions, change, clear } = list;
  return (
    <>
      <div className="rail-form">
        <Field label="Tìm kiếm"><input type="search" value={filters.search} onChange={event => change("search", event.target.value)} placeholder="Mã khung, bộ mạch, Kiosk…" /></Field>
        <Field label="Khu nuôi"><select value={filters.area} onChange={event => change("area", event.target.value)}>
          <option value="">Tất cả khu</option>
          {[...areaLabels].map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></Field>
        <Field label="Bộ mạch"><select value={filters.controller} onChange={event => change("controller", event.target.value)}>
          <option value="">Tất cả bộ mạch</option><option value="<unassigned>">Chưa gán mạch</option>
          {controllers.map(code => <option key={code} value={code}>{code}</option>)}
        </select></Field>
        <Field label="Kiosk"><select value={filters.kiosk} onChange={event => change("kiosk", event.target.value)}>
          <option value="">Tất cả Kiosk</option><option value="assigned">Đã ghép Kiosk</option><option value="unassigned">Chưa ghép Kiosk</option>
          {kioskOptions.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select></Field>
        <Field label="Kết nối"><select value={filters.connection} onChange={event => change("connection", event.target.value)}>
          <option value="">Tất cả kết nối</option><option value="online">Đang kết nối</option><option value="offline">Mất kết nối</option>
        </select></Field>
        <Field label="Trại dùng"><select value={filters.usage} onChange={event => change("usage", event.target.value)}>
          <option value="">Tất cả trạng thái</option><option value="enabled">Đang cho dùng</option><option value="locked">Đang khóa</option>
        </select></Field>
      </div>
      <div className="rail-actions">
        <span className="text-sm" aria-live="polite">{rows.length} / {total} khung</span>
        {Object.values(filters).some(Boolean) && <button type="button" className="rail-button" onClick={clear}>Bỏ bộ lọc</button>}
      </div>
    </>
  );
}
RailListFilterBar.propTypes = { list: PropTypes.object.isRequired, total: PropTypes.number.isRequired };
