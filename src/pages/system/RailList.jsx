// 2026-11-30 00:24 (+07): M01 danh sách khung ray của Quản trị hệ thống.
// 2026-12-01 10:27 (+07): bộ mạch gõ bằng mã; báo khi đăng ký xong mà chưa nối được AI.
// 2026-11-30 23:52 (+07): chỉ còn thêm, nối thiết bị, cho trại dùng hoặc khóa, gỡ. Việc của trại nằm ở trang quản trị viên trại.
import { useCallback, useMemo, useState } from "react";
import { Plus, RefreshCw } from "lucide-react";
import { DataTable, KpiGrid, Panel, SystemPage, SystemState } from "../../components/system/SystemChrome";
import railService from "../../services/railService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field, Pill } from "../../components/rails/RailUi";
import { formatWhen } from "../../components/rails/railModel";
import RailForm from "./rails/RailForm";

const FILTERS = [
  ["", "Tất cả", () => true],
  ["enabled", "Đang cho dùng", rail => rail.enabled],
  ["locked", "Đang khóa", rail => !rail.enabled],
  ["offline", "Mất kết nối", rail => !rail.online],
];

export default function RailList() {
  const load = useCallback(async signal => {
    const [rails, areas] = await Promise.all([railService.platformList(signal), railService.systemAreas(signal)]);
    return { rails, areas };
  }, []);
  const { data, loading, error, reload } = useRailData(load, 10000);
  const action = useRailAction(reload);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [dialog, setDialog] = useState(null);
  const [warning, setWarning] = useState("");

  const rails = useMemo(() => data?.rails || [], [data]);
  const rows = useMemo(() => {
    const text = search.trim().toLocaleLowerCase("vi");
    const match = FILTERS.find(item => item[0] === filter)?.[2] || (() => true);
    return rails.filter(rail => match(rail) &&
      (!text || (rail.code + " " + rail.farmingAreaName + " " + rail.controllerCode).toLocaleLowerCase("vi").includes(text)));
  }, [rails, search, filter]);
  const open = (kind, rail) => { action.clear(); setWarning(""); setDialog({ kind, rail }); };
  const close = () => setDialog(null);
  const confirm = async (task, notice) => { if (await action.run(task, notice)) close(); };

  const columns = [
    { key: "code", label: "Mã khung", render: rail => <strong>{rail.code}</strong> },
    { key: "area", label: "Khu", render: rail => rail.farmingAreaName || "—" },
    { key: "device", label: "Bộ mạch", render: rail => rail.controllerCode || "—" },
    { key: "kiosk", label: "Kiosk", render: rail => (rail.kioskId ? "Đã ghép" : <Pill tone="warn">Chưa ghép</Pill>) },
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
          onClick={() => open("toggle", rail)}>{rail.enabled ? "Khóa" : "Cho dùng"}</button>
        <button type="button" className="rail-button rail-button-danger" aria-label={"Gỡ khung " + rail.code} onClick={() => open("delete", rail)}>Gỡ</button>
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
              <div className="rail-form">
                <Field label="Tìm theo mã, khu hoặc thiết bị"><input type="search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Ví dụ RAY-A" /></Field>
                <Field label="Lọc">
                  <select value={filter} onChange={e => setFilter(e.target.value)}>
                    {FILTERS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </Field>
              </div>
              <ActionMessage error={dialog ? "" : action.error} notice={action.notice} />
              {warning && <p role="alert" className="rail-warning">{warning}</p>}
              <DataTable columns={columns} rows={rows} empty={rails.length ? "Không có khung phù hợp." : "Chưa có khung ray. Bấm Đăng ký khung để thêm."} />
            </div>
          </Panel>
        </div>
      </SystemState>
      {(dialog?.kind === "add" || dialog?.kind === "edit") && data && (
        <RailForm rail={target} rails={rails} areas={data.areas} onClose={close} onSaved={message => { close(); setWarning(message || ""); reload(); }} />
      )}
      {dialog?.kind === "toggle" && (
        <ConfirmModal title={(target.enabled ? "Khóa khung ray " : "Cho dùng khung ray ") + target.code + "?"}
          confirmLabel={target.enabled ? "Khóa khung" : "Cho dùng"} danger={target.enabled} busy={action.busy} error={action.error} onClose={close}
          onConfirm={() => confirm(() => railService.setEnabled(target.id, !target.enabled),
            target.enabled ? "Đã khóa khung " + target.code + "." : "Đã cho trại dùng khung " + target.code + ".")}>
          {target.enabled
            ? "Việc đang chạy và yêu cầu chụp đang chờ bị hủy. Trại không điều khiển, không chụp được cho tới khi bạn cho dùng lại. Lịch sử vẫn giữ. Cần dừng động cơ ngay thì vẫn phải ngắt nguồn."
            : "Trại thiết lập và vận hành được khung này trở lại."}
        </ConfirmModal>
      )}
      {dialog?.kind === "delete" && (
        <ConfirmModal title={"Gỡ khung ray " + target.code + "?"} confirmLabel="Gỡ khung" danger busy={action.busy} error={action.error} onClose={close}
          onConfirm={() => confirm(() => railService.remove(target.id), "Đã gỡ khung " + target.code + ".")}>
          Chỉ gỡ được khung chưa có lịch sử chụp và đang không chạy việc. Các ô, lịch của khung sẽ bị xóa theo. Khung đã có lịch sử thì dùng nút Khóa.
        </ConfirmModal>
      )}
    </SystemPage>
  );
}
