import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { Box, Boxes, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { useDashboardQuery } from "../../../hooks/useDashboardRefresh";
import { getBoxes } from "../../../services/monitoringService";
import { boxFilters, boxStatus } from "../../../services/monitoringModel";
import SectionState from "../../dashboard/states/SectionState";
import { Badge } from "../LiveOverview";

export default function BoxMonitoringSection({ scope, filter, change, open, rememberCounts, term, setTerm }) {
  const { tr, areaId, areas, modern } = scope;
  const { page, rowId, state, search } = filter;
  const [options, setOptions] = useState([]);
  const pending = term.trim() !== search;
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => change(prev => ({ ...prev, page: 1, search: term.trim() })), 300);
    return () => clearTimeout(timer);
  }, [term, pending, change]);

  const query = useDashboardQuery("monitorBoxes", [areaId, modern, filter],
    signal => getBoxes(scope, filter, signal), { interval: 30000, enabled: !pending });
  const { data } = query;
  useEffect(() => {
    if (!data) return;
    setOptions(data.rowOptions);
    if (page > 1 && !data.items.length) change(prev => ({ ...prev, page: 1 }));
  }, [data, page, change]);

  // The previous API only provides maintenance totals on an unfiltered inventory page.
  const legacy = useDashboardQuery("monitorMaintenance", [areaId], signal =>
    getBoxes(scope, { page: 1, state: "maintenance" }, signal), { enabled: !modern, interval: 30000 });
  useEffect(() => {
    rememberCounts(legacy.data && !legacy.readOnly ? { maintenance: legacy.data.totalCount,
      code: legacy.data.totalCount === 1 ? legacy.data.items[0].code : null } : null);
  }, [legacy.data, legacy.readOnly, rememberCounts]);

  const pages = Math.ceil((data?.totalCount ?? 0)/5);
  const start = Math.max(1, Math.min(page-2, pages-4));
  const placeholder = tr("Tìm mã hộp, mã cua","Find box or crab");
  const update = fields => change({ ...filter, page:1, ...fields });
  return <section className="panel box-table" tabIndex={-1} id="monitor-boxes">
    <div className="bar"><h2><Boxes size={23}/>{tr("Giám sát hộp nuôi","Box monitoring")}</h2>
      {data && <span className="count">{data.totalCount} {tr("hộp","boxes")}</span>}
      <div className="filters">
        <label className="search"><Search size={17}/><input type="search" maxLength={80} value={term}
          placeholder={placeholder} aria-label={placeholder} onChange={e => setTerm(e.target.value)}/></label>
        <select aria-label={tr("Dãy nuôi","Row")} value={rowId} onChange={e => update({ rowId:e.target.value })}>
          <option value="">{tr("Tất cả dãy","All rows")}</option>
          {options.map(r => <option key={r.id} value={r.id}>{!areaId && areas.find(a => a.id === r.areaId)?.code+" · "}{r.name || r.code} ({r.code})</option>)}
        </select>
        <select aria-label={tr("Trạng thái hộp","Box status")} value={state} onChange={e => update({state:e.target.value})}>
          <option value="">{tr("Tất cả trạng thái","All states")}</option>
          {Object.entries(boxFilters).filter(([key]) => modern || !["review","alerts"].includes(key))
            .map(([key,label]) => <option key={key} value={key}>{tr(...label)}</option>)}
        </select>
        {(rowId || term || state) && <button className="link" onClick={() => {setTerm(""); update({rowId:"",search:"",state:""});}}>
          {tr("Đặt lại","Reset")}</button>}
      </div>
    </div>
    <SectionState query={pending ? { loading:true } : query}/>
    <div className="scroll"><table><thead><tr>
      <th>{tr("Hộp nuôi","Box")}</th><th>{tr("Dãy","Row")}</th><th>{tr("Mã cua","Crab")}</th>
      <th>{tr("Trạng thái","Status")}</th><th>{tr("Cảnh báo","Alerts")}</th><th aria-label={tr("Thao tác","Actions")}/>
    </tr></thead><tbody>
    {data?.items.map(b => {
      const status = boxStatus(b);
      const tone = { occupied:"blue", available:"good", maintenance:"hold", review:"bad", unavailable:"unknown" }[status];
      return <tr key={b.id}><th scope="row"><b><Box size={18} color="#56808b"/>{b.code}</b>
        {!areaId && <small>{areas.find(a => a.id === b.areaId)?.code}</small>}</th>
        <td title={b.rowCode}>{b.rowName || b.rowCode}</td>
        <td>{b.reviewReason ? "—" : b.currentCrab?.code || "—"}</td><td><Badge text={tr(...boxFilters[status])} tone={tone}/></td>
        <td>{b.boxAlertCount ?? "—"}</td>
        <td><button className="link" aria-label={tr("Chi tiết ","Details ")+b.code}
          onClick={() => open({type:"boxes",item:b,label:b.code})}>{tr("Chi tiết","Details")}<ChevronRight size={16}/></button></td></tr>;
    })}
    </tbody></table></div>
    {data && !data.items.length && <p className="empty">{tr("Không có hộp phù hợp.","No matching boxes.")}</p>}
    {!!data?.items.length && <div className="pages"><span>{tr("Hiển thị","Showing")} <b>{(page-1)*5+1}–{(page-1)*5+data.items.length}</b>
      {" "}{tr("trong","of")} <b>{data.totalCount}</b> {tr("hộp","boxes")}</span>
      <button disabled={page===1} aria-label={tr("Trang trước","Previous")} onClick={() => update({page:page-1})}><ChevronLeft size={16}/></button>
      {Array.from({length:Math.min(5,pages)},(_,i)=>start+i).map(n=><button key={n} className={page === n ? "chosen":""}
        aria-current={page===n ? "page":undefined} onClick={() => update({page:n})}>{n}</button>)}
      <button disabled={!data.hasMore} aria-label={tr("Trang sau","Next")} onClick={() => update({page:page+1})}><ChevronRight size={16}/></button>
    </div>}
  </section>;
}
BoxMonitoringSection.propTypes = {
  term: PropTypes.string.isRequired, setTerm: PropTypes.func.isRequired,
  scope: PropTypes.object.isRequired, filter: PropTypes.object.isRequired, change: PropTypes.func.isRequired,
  open: PropTypes.func.isRequired, rememberCounts: PropTypes.func.isRequired,
};
