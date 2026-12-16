// 2026-11-30 00:24 (+07): M01 danh sách khung ray của Quản trị hệ thống.
// 2026-12-01 10:27 (+07): bộ mạch gõ bằng mã; báo khi đăng ký xong mà chưa nối được AI.
// 2026-11-30 23:52 (+07): chỉ còn thêm, nối thiết bị, cho trại dùng hoặc khóa, gỡ. Việc của trại nằm ở trang quản trị viên trại.
import { useCallback, useMemo, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { DataTable, KpiGrid, Panel, SystemPage, SystemState } from "../../components/system/SystemChrome";
import railService from "../../services/railService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Pill } from "../../components/rails/RailUi";
import { formatWhen } from "../../components/rails/railModel";
import RailForm from "./rails/RailForm";
import RailListFilterBar, { useRailListFilters } from "./rails/RailListFilterBar";
import { kioskLabel } from "./rails/railKiosk";

export default function RailList() {
  const load = useCallback(async signal => {
    const [rails, areas] = await Promise.all([railService.platformList(signal), railService.systemAreas(signal)]);
    return { rails, areas };
  }, []);
  const { data, loading, error, reload } = useRailData(load, 10000);
  const action = useRailAction(reload);
  const [dialog, setDialog] = useState(null);
  const [warning, setWarning] = useState("");
  const [formNotice, setFormNotice] = useState("");

  const rails = useMemo(() => data?.rails || [], [data]);
  const filtered = useRailListFilters(rails, data?.areas || []);
  const open = (kind, rail) => { action.clear(); setWarning(""); setFormNotice(""); setDialog({ kind, rail }); };
  const close = () => setDialog(null);
  const confirm = async (task, notice) => { if (await action.run(task, notice)) close(); };

  const columns = [
    { key: "code", label: "Mã khung", render: rail => <strong>{rail.code}</strong> },
    { key: "area", label: "Khu", render: rail => rail.farmingAreaName || "—" },
    { key: "device", label: "Bộ mạch", render: rail => rail.controllerCode || "Chưa gắn bộ mạch" },
    { key: "kiosk", label: "Kiosk", render: rail => {
      const kiosk = filtered.kiosks.get(rail.kioskId);
      return kiosk?.code ? kioskLabel(kiosk) : rail.kioskId ? "Đã ghép" : <Pill tone="warn">Chưa ghép</Pill>;
    } },
    { key: "online", label: "Kết nối", render: rail => (
      <span className="rail-actions">
        <Pill tone={rail.online ? "ok" : "neutral"}>{rail.online ? "Đang kết nối" : "Mất kết nối"}</Pill>
        {!rail.online && rail.lastSeenAt && <small>Thấy lần cuối {formatWhen(rail.lastSeenAt)}</small>}
      </span>
    ) },
    { key: "enabled", label: "Trại dùng", render: rail => <Pill tone={rail.enabled ? "ok" : "bad"}>{rail.enabled ? "Đang cho dùng" : "Đang khóa"}</Pill> },
    { key: "actions", label: "Thao tác", render: rail => (
      <span className="rail-actions">
        <button type="button" className="rail-button" aria-label={"Sửa khung " + rail.code} onClick={() => open("edit", rail)}>Sửa</button>
        <button type="button" className="rail-button" aria-label={(rail.enabled ? "Khóa khung " : "Cho dùng khung ") + rail.code}
          disabled={!rail.enabled && !rail.controllerDeviceId} title={!rail.controllerDeviceId ? "Gắn bộ mạch trước khi cho dùng khung." : undefined}
          onClick={() => open("toggle", rail)}>{rail.enabled ? "Khóa" : "Cho dùng"}</button>
      </span>
    ) },
  ];
  const target = dialog?.rail;

  return (
    <SystemPage
      title="Khung ray camera"
      description="Thêm khung vào trại bằng mã bộ mạch, ghép Kiosk, cho trại dùng hoặc tạm khóa. Trại tự thiết lập và vận hành khung."
      actions={<>
        <button type="button" className="rail-button" onClick={reload}><RefreshCw size={16} aria-hidden="true" />Làm mới</button>
        <button type="button" className="rail-button rail-button-primary" onClick={() => open("add")} disabled={!data}><Plus size={16} aria-hidden="true" />Đăng ký khung</button>
      </>}
    >
      <SystemState loading={loading} error={data ? "" : error} onRetry={reload}>
        <div className="rail-stack">
          {data && error && <p role="alert" className="rail-alert">Chưa làm mới được: {error}</p>}
          <KpiGrid items={[
            { label: "Tổng số khung", value: rails.length },
            { label: "Đang cho dùng", value: rails.filter(rail => rail.enabled).length },
            { label: "Đang khóa", value: rails.filter(rail => !rail.enabled).length },
            { label: "Mất kết nối", value: rails.filter(rail => !rail.online).length },
          ]} />
          <Panel title="Danh sách khung ray">
            <div className="rail-stack">
              <RailListFilterBar list={filtered} total={rails.length} />
              <ActionMessage error={dialog ? "" : action.error} notice={formNotice || action.notice} />
              {warning && <p role="alert" className="rail-warning">{warning}</p>}
              <DataTable columns={columns} rows={filtered.rows} empty={rails.length ? "Không có khung phù hợp." : "Chưa có khung ray. Bấm Đăng ký khung để thêm."} />
            </div>
          </Panel>
        </div>
      </SystemState>
      {(dialog?.kind === "add" || dialog?.kind === "edit") && data && (
        <RailForm rail={target} rails={rails} areas={data.areas} onClose={close} onSaved={(warningMessage, notice) => { close(); setWarning(warningMessage || ""); setFormNotice(notice || ""); reload(); }} />
      )}
      {dialog?.kind === "toggle" && (
        <ConfirmModal title={(target.enabled ? "Khóa khung ray " : "Cho dùng khung ray ") + target.code + "?"}
          confirmLabel={target.enabled ? "Khóa" : "Cho dùng"} danger={target.enabled} busy={action.busy} error={action.error} onClose={close}
          onConfirm={() => confirm(() => railService.setEnabled(target.id, !target.enabled),
            target.enabled ? "Đã khóa khung " + target.code + "." : "Đã cho trại dùng khung " + target.code + ".")}>
          {target.enabled
            ? "Việc đang chạy và yêu cầu chụp đang chờ bị hủy. Trại không điều khiển, không chụp được cho tới khi bạn cho dùng lại. Lịch sử vẫn giữ. Cần dừng động cơ ngay thì vẫn phải ngắt nguồn."
            : "Trại thiết lập và vận hành được khung này trở lại."}
        </ConfirmModal>
      )}
    </SystemPage>
  );
}
