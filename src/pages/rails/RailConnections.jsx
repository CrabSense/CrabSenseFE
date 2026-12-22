import { useCallback, useState } from "react";
import PropTypes from "prop-types";
import { Cable, CheckCircle2, Cpu, Monitor, RefreshCw } from "lucide-react";
import railService from "../../services/railService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, Field, Pill, RailModal } from "../../components/rails/RailUi";
import { formatWhen } from "../../components/rails/railModel";
import { kioskPayload, linkLabel, visibleConnections } from "../../components/rails/connectionModel";

function Badge({ state }) {
  const view = linkLabel(state);
  return <Pill tone={view.tone}>{view.label}</Pill>;
}
Badge.propTypes = { state: PropTypes.string };

export function ConnectionOverview({ rails, activeId, areaName, onChoose, links }) {
  const items = visibleConnections(rails, links.error ? null : links.data);
  if (!items.length) return null;
  const online = items.filter(item => item.link?.online).length;
  return <section className="mt-4 border-t border-slate-100 pt-3" aria-label="Kết nối thanh ray">
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="text-sm font-semibold text-[#153b56]">Kết nối thanh ray</h2>
        <span className="text-sm text-[#526f79]">{links.error ? "Chưa cập nhật" : links.data
          ? online + "/" + items.length + " ray trực tuyến" : "Đang kiểm tra…"}</span>
      </div>
      <button type="button" className="rail-button" onClick={links.reload} disabled={links.loading}>
        <RefreshCw size={15}/> Làm mới</button>
    </div>
    <ActionMessage error={links.error}/>
    <div className="grid max-h-64 gap-2 overflow-auto" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 280px), 1fr))" }}>
      {items.map(({ rail, link }) => <button type="button" key={rail.id} aria-pressed={rail.id === activeId}
        onClick={() => onChoose(rail.id)} className={"flex min-w-0 flex-col gap-1.5 rounded-xl border p-3 text-left transition-colors " +
          (rail.id === activeId ? "border-teal-600 bg-teal-50" : "border-slate-200 bg-white hover:border-teal-400")}>
        <span className="flex w-full flex-wrap items-center justify-between gap-1">
          <strong className="break-all text-sm text-[#153b56]">{rail.code}</strong>
          <Badge state={link?.state}/>
        </span>
        <span className="break-all text-xs text-[#526f79]">
          {[areaName(rail.farmingAreaId), link?.controllerCode, link?.kioskCode].filter(Boolean).join(" · ")}
        </span>
      </button>)}
    </div>
    <p className="rail-note mt-2">Tự cập nhật mỗi 10 giây khi mở trang{links.loadedAt && " · Lần cuối " + formatWhen(links.loadedAt)}</p>
  </section>;
}
ConnectionOverview.propTypes = {
  rails: PropTypes.array.isRequired, activeId: PropTypes.string, areaName: PropTypes.func.isRequired,
  onChoose: PropTypes.func.isRequired, links: PropTypes.object.isRequired,
};

function KioskDialog({ rail, link, onClose, onSaved }) {
  const [choice, setChoice] = useState("");
  const [mac, setMac] = useState("");
  const load = useCallback(signal => railService.kioskOptions(rail.id, signal), [rail.id]);
  const { data, loading, error, reload } = useRailData(load);
  const action = useRailAction();
  const target = data?.find(k => k.id === choice) || (data?.length === 1 ? data[0] : null);
  const needBoard = link.state === "NoBoard";
  const submit = event => {
    event.preventDefault();
    if (!target || action.busy || loading || error || (needBoard && !mac.trim())) return;
    action.run(async () => {
      await railService.connectKiosk(rail.id, kioskPayload(link, target.id, mac));
      onSaved("Đã liên kết " + link.controllerCode + " với " + target.code + ".");
    });
  };
  return <RailModal title={needBoard ? "Gán mạch cho controller" : "Kết nối Kiosk"} onClose={onClose} busy={action.busy}>
    <form className="space-y-4" onSubmit={submit}>
      <div className="rounded-xl bg-teal-50 p-3 text-sm font-semibold text-teal-900">{rail.code} · {link.controllerCode}</div>
      <div className="rail-form">
        <Field label="Kiosk cùng khu">
          <select value={target?.id || ""} onChange={e => { setChoice(e.target.value); action.clear(); }}
            disabled={loading || action.busy || !!error || !data?.length} required>
            <option value="">{loading ? "Đang tìm Kiosk…" : "Chọn Kiosk"}</option>
            {data?.map(k => <option value={k.id} key={k.id}>{[k.code, k.name, linkLabel(k.status).label].filter(Boolean).join(" · ")}</option>)}
          </select>
        </Field>
        {target && link.needsMac && <Field label={"Địa chỉ MAC của mạch" + (needBoard ? "" : " (có thể bổ sung sau)")}
          hint="Dùng MAC Wi-Fi trên mạch RailCam. Sau khi mạch đăng ký với Kiosk, bạn cần duyệt mạch.">
          <input value={mac} disabled={action.busy} required={needBoard} maxLength={17}
            placeholder="10:20:30:40:AA:BB" autoComplete="off"
            onChange={e => { setMac(e.target.value); action.clear(); }}/>
        </Field>}
      </div>
      {target && target.status !== "Online" && <p className="rail-warning">Kiosk chưa báo tín hiệu ổn định. Bạn có thể lưu liên kết và kiểm tra khi Kiosk trực tuyến.</p>}
      {!loading && !error && !data?.length && <p className="rail-note">Chưa có Kiosk phù hợp. Hãy kiểm tra Kiosk đã được kích hoạt trong khu này.</p>}
      <ActionMessage error={error || action.error}/>
      <div className="flex flex-wrap justify-between gap-2">
        <button type="button" className="rail-button" onClick={() => { action.clear(); setChoice(""); reload(); }}
          disabled={action.busy || loading}>Làm mới</button>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="rail-button" onClick={onClose} disabled={action.busy}>Hủy</button>
          <button className="rail-button rail-button-primary" disabled={!target || loading || !!error || action.busy || (needBoard && !mac.trim())}>
            {action.busy ? "Đang lưu…" : needBoard ? "Gán mạch" : "Xác nhận kết nối"}</button>
        </div>
      </div>
    </form>
  </RailModal>;
}
KioskDialog.propTypes = {
  rail: PropTypes.object.isRequired, link: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired, onSaved: PropTypes.func.isRequired,
};

const guidance = {
  Unlinked: "Chọn Kiosk đã kích hoạt trong khu để nhận tín hiệu từ mạch.",
  Mismatch: "Kiosk của ray và controller chưa khớp. Kiểm tra liên kết trước khi vận hành.",
  NoBoard: "Gán địa chỉ MAC của mạch để Kiosk nhận diện đúng controller.",
  Unprovisioned: "Cho mạch kết nối Wi-Fi và đăng ký với đúng Kiosk. Sau đó duyệt mạch tại đây.",
  Waiting: "Đang chờ Kiosk nhận tín hiệu đầu tiên từ controller.",
  Offline: "Kiểm tra nguồn điện và kết nối của mạch với Kiosk.",
  KioskOffline: "Kiểm tra máy chạy Kiosk và kết nối của máy tới máy chủ.",
  KioskUnavailable: "Kiosk chưa kích hoạt hoặc đã bị thu hồi. Kiểm tra lại Kiosk của khu.",
};

export function RailLink({ rail, onChange }) {
  const [dialog, setDialog] = useState(null);
  const [notice, setNotice] = useState("");
  const action = useRailAction();
  const link = rail.connection;
  if (!link) return null;
  const close = () => { setDialog(null); action.clear(); };
  const saved = message => { close(); setNotice(message); onChange(); };
  const devices = [
    [Monitor, "Kiosk", link.kioskCode, link.kioskStatus, link.kioskSeenAt],
    [Cpu, "Controller", link.controllerCode, link.controllerStatus, link.controllerSeenAt],
  ];
  return <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="grid flex-1 gap-3 sm:grid-cols-2">
        {devices.map(([Icon, name, code, state, seen]) => <div className="min-w-0" key={name}>
          <div className="flex flex-wrap items-center gap-2 text-sm text-[#153b56]">
            <Icon size={16} aria-hidden="true"/><strong className="break-all">{name}{code && " · " + code}</strong>
            <Badge state={state}/>
          </div>
          <span className="rail-note">{seen ? "Tín hiệu cuối " + formatWhen(seen) : "Chưa nhận tín hiệu"}</span>
        </div>)}
      </div>
      {link.canLink && <button className="rail-button rail-button-primary" type="button" onClick={() => { setNotice(""); setDialog(link); }}>
        <Cable size={16}/>{link.state === "NoBoard" ? "Gán mạch" : link.state === "Mismatch" ? "Đồng bộ Kiosk" : "Kết nối Kiosk"}</button>}
      {link.canApprove && <button className="rail-button rail-button-primary" type="button" onClick={() => { setNotice(""); setDialog(link); }}>
        <CheckCircle2 size={16}/> Duyệt mạch</button>}
    </div>
    {guidance[link.state] && <p className="rail-note">{guidance[link.state]}</p>}
    <ActionMessage notice={notice}/>
    {dialog && !dialog.canApprove && <KioskDialog rail={rail} link={dialog} onClose={close} onSaved={saved}/>}
    {dialog?.canApprove && <RailModal title="Duyệt mạch" busy={action.busy} onClose={close}>
      <p className="text-sm">Xác nhận cho phép {dialog.controllerCode} kết nối qua {dialog.kioskCode} để báo trạng thái của {rail.code}?</p>
      <ActionMessage error={action.error}/>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button type="button" className="rail-button" disabled={action.busy} onClick={close}>Hủy</button>
        <button type="button" className="rail-button rail-button-primary"
          disabled={action.busy || !link.canApprove || link.kioskId !== dialog.kioskId || link.controllerDeviceId !== dialog.controllerDeviceId}
          onClick={() => action.run(async () => {
            await railService.approveController(dialog.controllerDeviceId);
            saved("Đã duyệt " + dialog.controllerCode + ".");
          })}>Xác nhận duyệt</button>
      </div>
    </RailModal>}
  </div>;
}
RailLink.propTypes = { rail: PropTypes.object.isRequired, onChange: PropTypes.func.isRequired };
