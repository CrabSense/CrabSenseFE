// 2026-11-30 00:24 (+07): M02 chi tiết khung ray và các thẻ M03, M04, M05, M07, M08.
import { useCallback, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Activity, ArrowLeft, CalendarClock, Camera, History, Pencil, Ruler, Trash2 } from "lucide-react";
import { SystemPage, SystemState } from "../../components/system/SystemChrome";
import railService from "../../services/railService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ConfirmModal, Pill } from "../../components/rails/RailUi";
import { formatMm, railState } from "../../components/rails/railModel";
import RailForm from "./rails/RailForm";
import StatusTab from "./rails/StatusTab";
import ControlTab from "./rails/ControlTab";
import CalibrationTab from "./rails/CalibrationTab";
import SettingsTab from "./rails/SettingsTab";
import HistoryTab from "./rails/HistoryTab";

const TABS = [
  ["status", "Trạng thái", Activity, StatusTab],
  ["control", "Lịch và điều khiển", CalendarClock, ControlTab],
  ["calibration", "Hiệu chuẩn", Ruler, CalibrationTab],
  ["settings", "Cài đặt chụp", Camera, SettingsTab],
  ["history", "Lịch sử chụp", History, HistoryTab],
];

export default function RailDetail() {
  const { railId } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const load = useCallback(async signal => {
    const [rail, slots, rails, areas] = await Promise.all([
      railService.status(railId, signal), railService.slots(railId, signal),
      railService.list(signal), railService.systemAreas(signal),
    ]);
    return { rail, slots, rails, areas };
  }, [railId]);
  // Khung đang chạy thì làm mới nhanh hơn.
  const { data, loading, error, loadedAt, reload } = useRailData(load, value => (value?.rail?.currentKind ? 3000 : 10000));
  const [dialog, setDialog] = useState("");
  const remove = useRailAction();

  const rail = data?.rail;
  const tab = TABS.find(item => item[0] === params.get("tab")) || TABS[0];
  const Content = tab[3];
  const areaName = data?.areas.find(area => area.farmingAreaId === rail?.farmingAreaId)?.areaName;
  const state = railState(rail);

  const confirmDelete = async () => {
    if (await remove.run(() => railService.remove(railId))) navigate("/system/rails", { replace: true });
  };

  return (
    <SystemPage
      title={rail ? "Khung ray " + rail.code : "Chi tiết khung ray"}
      // 2026-11-30 00:51 (+07): khung mới đăng ký ghi rõ chưa đặt giới hạn thay vì 0 mm.
      description={rail ? [
        areaName || "Khu chưa rõ",
        rail.maxX > 0 ? "Giới hạn X " + formatMm(rail.maxX) + " mm, Z " + formatMm(rail.maxZ) + " mm" : "Chưa đặt giới hạn",
        rail.tiers + " tầng × " + rail.columns + " cột",
      ].join(" · ") : undefined}
      actions={<>
        <Link to="/system/rails" className="rail-button"><ArrowLeft size={16} aria-hidden="true" />Danh sách</Link>
        <button type="button" className="rail-button" onClick={() => setDialog("edit")} disabled={!rail}><Pencil size={16} aria-hidden="true" />Sửa, ghép Kiosk</button>
        <button type="button" className="rail-button rail-button-danger" onClick={() => { remove.clear(); setDialog("delete"); }} disabled={!rail}><Trash2 size={16} aria-hidden="true" />Xóa</button>
      </>}
    >
      <SystemState loading={loading} error={data ? "" : error} onRetry={reload}>
        {data && (
          <div className="rail-stack">
            {error && <p role="alert" className="rail-alert">Chưa làm mới được: {error}</p>}
            <div className="rail-actions">
              <Pill tone={state.tone}>{state.label}</Pill>
              {rail.schedulePaused && <Pill tone="warn">Lịch đang dừng</Pill>}
              {rail.gap && <Pill tone="warn">Có hụt ảnh</Pill>}
              {!rail.kioskId && <Pill tone="warn">Chưa ghép Kiosk</Pill>}
            </div>
            <div>
              <nav className="rail-tabs" aria-label="Chức năng của khung ray">
                {TABS.map(([id, label, Icon]) => (
                  <button key={id} type="button" aria-current={tab[0] === id ? "page" : undefined} onClick={() => setParams({ tab: id }, { replace: true })}>
                    <Icon size={16} aria-hidden="true" />{label}
                  </button>
                ))}
              </nav>
              <Content key={railId + tab[0]} rail={rail} slots={data.slots} reload={reload} loadedAt={loadedAt} />
            </div>
          </div>
        )}
      </SystemState>
      {dialog === "edit" && data && (
        <RailForm rail={rail} rails={data.rails} areas={data.areas} onClose={() => setDialog("")}
          onSaved={() => { setDialog(""); reload(); }} />
      )}
      {dialog === "delete" && rail && (
        <ConfirmModal title={"Xóa khung ray " + rail.code + "?"} confirmLabel="Xóa khung" danger busy={remove.busy} error={remove.error}
          onClose={() => setDialog("")} onConfirm={confirmDelete}>
          Chỉ xóa được khung chưa có lịch sử chụp và đang không chạy việc. Các ô, lịch của khung sẽ bị xóa theo.
        </ConfirmModal>
      )}
    </SystemPage>
  );
}
