// 2026-11-30 00:24 (+07): M01 danh sách khung ray của Quản trị hệ thống.
// 2026-12-01 10:27 (+07): bộ mạch gõ bằng mã; báo khi đăng ký xong mà chưa nối được AI.
// 2026-11-30 23:52 (+07): chỉ còn thêm, nối thiết bị, cho trại dùng hoặc khóa, gỡ. Việc của trại nằm ở trang quản trị viên trại.
// 2026-12-01 13:45 (+07): chỉ còn xem danh sách và cho trại dùng hoặc khóa; thêm, đổi controller, gỡ khung do quản trị viên trại làm.
import { useCallback, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { DataTable, KpiGrid, Panel, SystemPage, SystemState } from "../../components/system/SystemChrome";
import railService from "../../services/railService";
import useRailData, { useRailAction } from "../../components/rails/useRailData";
import { ActionMessage, ConfirmModal, Field, Pill } from "../../components/rails/RailUi";
import { formatWhen } from "../../components/rails/railModel";

const FILTERS = [
  ["", "Tất cả", () => true],
  ["enabled", "Đang cho dùng", rail => rail.enabled],
  ["locked", "Đang khóa", rail => !rail.enabled],
  ["offline", "Mất kết nối", rail => !rail.online],
];

export default function RailList() {
  const load = useCallback(async signal => ({ rails: await railService.platformList(signal) }), []);
  const { data, loading, error, reload } = useRailData(load, 10000);
  const action = useRailAction(reload);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [dialog, setDialog] = useState(null);

  const rails = useMemo(() => data?.rails || [], [data]);
  const rows = useMemo(() => {
    const text = search.trim().toLocaleLowerCase("vi");
    const match = FILTERS.find(item => item[0] === filter)?.[2] || (() => true);
    return rails.filter(rail => match(rail) &&
      (!text || (rail.code + " " + rail.farmingAreaName + " " + rail.controllerCode).toLocaleLowerCase("vi").includes(text)));
  }, [rails, search, filter]);
  const open = rail => { action.clear(); setDialog(rail); };
  const close = () => setDialog(null);
  const confirm = async (task, notice) => { if (await action.run(task, notice)) close(); };

  const columns = [
    { key: "code", label: "Mã khung", render: rail => <strong>{rail.code}</strong> },
    { key: "area", label: "Khu", render: rail => rail.farmingAreaName || "—" },
    { key: "device", label: "Controller", render: rail => rail.controllerCode || "—" },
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
        <button type="button" className="rail-button" aria-label={(rail.enabled ? "Khóa khung " : "Cho dùng khung ") + rail.code}
          onClick={() => open(rail)}>{rail.enabled ? "Khóa" : "Cho dùng"}</button>
      </span>
    ) },
  ];
  const target = dialog;

  return (
    <SystemPage
      title="Khung ray camera"
      description="Cho trại dùng khung hoặc tạm khóa. Quản trị viên trại tự thêm khung, chọn controller, thiết lập và vận hành."
      actions={<button type="button" className="rail-button" onClick={reload}><RefreshCw size={16} aria-hidden="true" />Làm mới</button>}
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
              <DataTable columns={columns} rows={rows} empty={rails.length ? "Không có khung phù hợp." : "Chưa có khung ray. Quản trị viên trại thêm khung ở trang Khung ray camera."} />
            </div>
          </Panel>
        </div>
      </SystemState>
      {target && (
        <ConfirmModal title={(target.enabled ? "Khóa khung ray " : "Cho dùng khung ray ") + target.code + "?"}
          confirmLabel={target.enabled ? "Khóa khung" : "Cho dùng"} danger={target.enabled} busy={action.busy} error={action.error} onClose={close}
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
