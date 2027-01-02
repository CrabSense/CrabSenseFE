import PropTypes from "prop-types";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { frozenCapacityNotices, markFrozenCapacityNoticeRead } from "../services/frozenCapacityNotices";
import { Plus, Pencil, RefreshCw, Snowflake, Trash2, Layers, Gauge } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import PageReveal from "@/components/ui/PageReveal";
import useSelectedArea from "../hooks/useSelectedArea";
import fetchAPI from "../services/api";

const binsPerPage = 10;

function Occupancy({ occupied, capacity }) {
  return (
    <div className="flex min-w-28 items-center gap-2">
      <progress aria-label="Chỗ đã chiếm" className={`h-2 w-full ${capacity > 0 && occupied >= capacity ? "accent-amber-600" : "accent-primary"}`}
        value={Math.min(occupied, capacity)} max={Math.max(capacity, 1)} />
      <span className="shrink-0 text-sm font-medium tabular-nums">{occupied}/{capacity}</span>
    </div>
  );
}

Occupancy.propTypes = {
  occupied: PropTypes.number.isRequired,
  capacity: PropTypes.number.isRequired,
};

const selectStyle = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";

async function cabinetRequest(areaId, path = "", options = {}) {
  const query = new URLSearchParams({ farmingAreaId: areaId });
  const response = await fetchAPI(`/frozen-cabinets${path}?${query}`, options);
  if (!response?.success) {
    throw new Error(response?.message || "Không thể xử lý cấu hình tủ đông.");
  }
  return response.data;
}

function cabinetDeleteError(failure, isBin) {
  const item = isBin ? "ngăn đông" : "tủ đông";
  const status = failure.status;

  if (status >= 400 && status < 500 && typeof failure.detail === "string" && failure.detail.trim()) {
    return failure.detail.trim();
  }

  switch (status) {
    case 401:
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
    case 403:
      return `Tài khoản không có quyền xóa ${item} trong khu này.`;
    case 404:
      return `Không tìm thấy ${item}. Hãy tải lại danh sách để kiểm tra.`;
    case 405:
      return `Máy chủ hiện không hỗ trợ thao tác xóa ${item}. Hãy liên hệ quản trị hệ thống để kiểm tra phiên bản Backend hoặc cấu hình máy chủ.`;
    case 409:
      return `Không thể xóa ${item} vì dữ liệu đang xung đột. Hãy tải lại danh sách và kiểm tra tồn kho, chỗ giữ hoặc lịch sử nhập/xuất.`;
    default:
      return `Không thể xóa ${item}. Hãy thử lại hoặc liên hệ quản trị hệ thống nếu lỗi tiếp diễn.`;
  }
}
function ConfigurationEditor({ areaId, editor, close, onSaved }) {
  const { cabinet, bin, isBin, deleting } = editor;
  const row = isBin ? bin : cabinet;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    setSaving(true);
    setError("");
    try {
      const path = isBin ? `/${cabinet.id}/bins/${bin.id}` : `/${cabinet.id}`;
      await cabinetRequest(areaId, path, { method: "DELETE" });
      onSaved();
    } catch (failure) {
      setError(cabinetDeleteError(failure, isBin));
      setSaving(false);
    }
  }

  if (deleting) {
    return (
      <Dialog open onOpenChange={open => { if (!open && !saving) close(); }}>
        <DialogContent showCloseButton={!saving} className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{isBin ? "Xóa ngăn đông?" : "Xóa tủ đông?"}</DialogTitle>
            <DialogDescription>
              {isBin ? `${cabinet.name} · ${bin.name}` : cabinet.name}
              {!isBin && " và toàn bộ ngăn trong tủ."}
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Chỉ xóa được khi không còn cua, chỗ đã giữ hoặc lịch sử nhập/xuất.
          </p>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={close}>Đóng</Button>
            <Button variant="destructive" disabled={saving} onClick={remove}>
              {saving ? "Đang xóa…" : "Xác nhận xóa"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  async function submit(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    const priority = Number(form.get("priority"));
    const capacity = Number(form.get("capacity"));
    const binCount = Number(form.get("binCount"));

    if (!name || !Number.isInteger(priority) ||
      ((isBin || !row) && (!Number.isInteger(capacity) || capacity < 1)) ||
      (!isBin && !row && (!Number.isInteger(binCount) || binCount < 1 || binCount > 1000))) {
      setError("Kiểm tra tên, thứ tự, số ngăn và sức chứa.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const parent = isBin ? `/${cabinet.id}/bins` : "";
      await cabinetRequest(areaId, parent + (row ? `/${row.id}` : ""), {
        method: row ? "PUT" : "POST",
        body: JSON.stringify({
          name,
          priority,
          active: form.get("active") === "on",
          ...(isBin ? { capacity } : row ? {} : { binCount, binCapacity: capacity }),
        }),
      });
      onSaved();
    } catch (failure) {
      setError(failure.message);
      setSaving(false);
    }
  }

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) close(); }}>
      <DialogContent showCloseButton={!saving} className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{isBin ? "Cấu hình ngăn đông" : "Cấu hình tủ đông"}</DialogTitle>
          <DialogDescription>{isBin ? cabinet.name : "Thiết lập tủ đông của khu đang chọn."}</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          <fieldset disabled={saving} className="grid gap-4">
            <label className="grid gap-1.5">Tên {isBin ? "ngăn" : "tủ"}
              <Input name="name" required maxLength={80} defaultValue={row?.name} />
            </label>
            <label className="grid gap-1.5">Thứ tự lấp đầy
              <Input name="priority" type="number" step="1" required defaultValue={row?.priority ?? 0} />
            </label>
            {!isBin && !row && (
              <label className="grid gap-1.5">Số lượng ngăn
                <Input name="binCount" type="number" min="1" max="1000" step="1" required />
              </label>
            )}
            {(isBin || !row) && (
              <>
                <label className="grid gap-1.5">{isBin ? "Sức chứa (con)" : "Sức chứa mỗi ngăn (con)"}
                  <Input name="capacity" type="number" min="1" step="1" required defaultValue={bin?.capacity} />
                </label>
                <p className="text-sm text-muted-foreground">Hệ thống tự phân theo lô, loại và size cua. Ngăn đã trống có thể nhận nhóm cua khác.</p>
              </>
            )}
            <label className="flex items-center gap-2">
              <input name="active" type="checkbox" defaultChecked={row?.active ?? true} />
              Đang sử dụng
            </label>
          </fieldset>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={close}>Đóng</Button>
            <Button type="submit" disabled={saving}>{saving ? "Đang lưu…" : "Lưu"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

ConfigurationEditor.propTypes = {
  areaId: PropTypes.string.isRequired,
  editor: PropTypes.shape({
    cabinet: PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      priority: PropTypes.number.isRequired,
      active: PropTypes.bool.isRequired,
    }),
    bin: PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string.isRequired,
      priority: PropTypes.number.isRequired,
      active: PropTypes.bool.isRequired,
      grade: PropTypes.string,
      capacity: PropTypes.number.isRequired,
    }),
    isBin: PropTypes.bool.isRequired,
    deleting: PropTypes.bool,
  }).isRequired,
  close: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
};

function AreaCabinets({ areaId }) {
  const [cabinetData, setCabinetData] = useState({ loading: true, rows: [], error: "" });
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState(null);
  const [selectedCabinetId, setSelectedCabinetId] = useState(null);
  const [binPage, setBinPage] = useState(1);
  const [notices, setNotices] = useState([]);
  const [noticeError, setNoticeError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    frozenCapacityNotices(controller.signal)
      .then(rows => {
        if (!controller.signal.aborted) setNotices(rows.filter(row => row.targetAreaId === areaId));
      })
      .catch(error => {
        if (!controller.signal.aborted) setNoticeError(error.message);
      });
    return () => controller.abort();
  }, [areaId, revision]);

  async function markNoticeRead(id) {
    try {
      await markFrozenCapacityNoticeRead(id);
      setNotices(rows => rows.filter(row => row.id !== id));
      window.dispatchEvent(new Event("frozen-capacity-notices-changed"));
    } catch (error) {
      setNoticeError(error.message);
    }
  }
  const reload = () => {
    setCabinetData(current => ({ ...current, loading: true, error: "" }));
    setRevision(value => value + 1);
  };

  useEffect(() => {
    const controller = new AbortController();
    cabinetRequest(areaId, "", { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) {
          setCabinetData({ loading: false, rows: data.cabinets, error: "" });
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setCabinetData({ loading: false, rows: [], error: error.message });
        }
      });
    return () => controller.abort();
  }, [areaId, revision]);

  const cabinet = selectedCabinetId === null && cabinetData.rows.length === 1
    ? cabinetData.rows[0]
    : cabinetData.rows.find(row => row.id === selectedCabinetId);
  const allBins = cabinetData.rows.flatMap(row => row.bins);
  const activeCabinets = cabinetData.rows.filter(row => row.active).length;
  const activeBins = allBins.filter(bin => bin.active).length;
  const totalOccupied = allBins.reduce((sum, bin) => sum + bin.occupied, 0);
  const totalCapacity = allBins.reduce((sum, bin) => sum + bin.capacity, 0);
  const freeSlots = cabinetData.rows.filter(row => row.active).flatMap(row => row.bins)
    .filter(bin => bin.active).reduce((sum, bin) => sum + Math.max(0, bin.capacity - bin.occupied), 0);
  const pageCount = Math.max(1, Math.ceil((cabinet?.bins.length ?? 0) / binsPerPage));
  const currentPage = Math.min(binPage, pageCount);
  const firstBin = (currentPage - 1) * binsPerPage;
  const visibleBins = cabinet?.bins.slice(firstBin, firstBin + binsPerPage) ?? [];

  return (
    <>
      <section aria-label="Danh sách tủ đông" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-4 sm:p-5">
        <h2 className="text-lg font-semibold">Danh sách tủ đông</h2>
        <div className="flex flex-wrap gap-2">
        <Button onClick={() => setEditor({ isBin: false })}><Plus aria-hidden="true" /> Thêm tủ đông</Button>
        <Button variant="outline" disabled={cabinetData.loading} onClick={reload}><RefreshCw aria-hidden="true" /> Tải lại</Button>
        </div>
      </section>
      {notices.map(notice => (
        <section key={notice.id} className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
          <h2 className="font-semibold">{notice.title}</h2>
          <p className="mt-1 text-sm">{notice.body}</p>
          <Button variant="ghost" size="sm" onClick={() => markNoticeRead(notice.id)}>Đánh dấu đã đọc</Button>
        </section>
      ))}
      {noticeError && <p role="alert" className="text-destructive">{noticeError}</p>}
      {cabinetData.loading && <p role="status">Đang tải tủ đông…</p>}
      {cabinetData.error && <p role="alert" className="text-destructive">{cabinetData.error}</p>}
      {!cabinetData.loading && !cabinetData.error && !cabinetData.rows.length && <p>Khu này chưa có tủ đông.</p>}
      {!cabinetData.loading && !cabinetData.error && cabinetData.rows.length > 0 && (
        <>
          <dl className="grid gap-3 sm:grid-cols-3">
            {[
              ["Tủ đông", Snowflake, "bg-primary/10 text-primary", cabinetData.rows.length, [["Đang sử dụng", activeCabinets], ["Đã ngừng", cabinetData.rows.length - activeCabinets]]],
              ["Ngăn đông", Layers, "bg-sky-50 text-sky-700", allBins.length, [["Đang sử dụng", activeBins], ["Đã ngừng", allBins.length - activeBins]]],
              ["Chỗ đã chiếm", Gauge, "bg-amber-50 text-amber-700", `${totalOccupied}/${totalCapacity}`, [["Còn trống trong ngăn đang dùng", freeSlots]]],
            ].map(([label, Icon, accent, value, breakdown]) => (
              <div key={label} className="rounded-2xl border bg-card px-5 py-4">
                <dt className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <span className={`grid size-8 place-items-center rounded-lg ${accent}`}><Icon size={17} aria-hidden="true" /></span>
                  {label}
                </dt>
                <dd className="mt-1 text-2xl font-semibold tabular-nums">{value}</dd>
                <dd className="mt-3 space-y-1 border-t pt-2 text-sm text-muted-foreground">
                  {breakdown.map(([caption, count]) => (
                    <div key={caption} className="flex justify-between gap-3">
                      <span>{caption}</span><span className="font-medium tabular-nums text-foreground">{count}</span>
                    </div>
                  ))}
                </dd>
              </div>
            ))}
          </dl>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {cabinetData.rows.map(row => {
              const occupied = row.bins.reduce((sum, bin) => sum + bin.occupied, 0);
              const capacity = row.bins.reduce((sum, bin) => sum + bin.capacity, 0);
              const selected = row.id === cabinet?.id;
              return (
                <article key={row.id} className={`flex flex-col overflow-hidden rounded-2xl border bg-card ${selected ? "border-primary ring-1 ring-primary/20" : ""}`}>
                  <button type="button" aria-expanded={selected} aria-controls={selected ? "frozen-bin-details" : undefined}
                    className="flex flex-1 flex-col gap-3 p-5 text-left hover:bg-muted/40 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                    onClick={() => {
                      setSelectedCabinetId(selected ? false : row.id);
                      setBinPage(1);
                    }}>
                    <div className="flex w-full flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold">{row.name}</span>
                      <Badge variant="outline" className={row.active ? "border-primary/20 bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}>{row.active ? "Đang sử dụng" : "Đã ngừng sử dụng"}</Badge>
                    </div>
                    <span className="text-sm text-muted-foreground">Thứ tự {row.priority}</span>
                    <div className="w-full rounded-xl border bg-muted/30 p-3 text-sm">
                      <span className="block font-medium">{row.bins.length} ngăn</span>
                      <span className="mt-2 block text-muted-foreground">Chỗ đã chiếm</span>
                      <Occupancy occupied={occupied} capacity={capacity} />
                    </div>
                    <span className="text-sm font-semibold text-primary">{selected ? "Ẩn danh sách ngăn" : "Xem danh sách ngăn"}</span>
                  </button>
                  <footer className="flex flex-wrap gap-1 border-t bg-muted/20 p-3">
                    <Button variant="ghost" size="sm" onClick={() => setEditor({ cabinet: row, isBin: false })}><Pencil aria-hidden="true" /> Sửa tủ</Button>
                    <Button variant="ghost" size="sm" onClick={() => setEditor({ cabinet: row, isBin: true })}><Plus aria-hidden="true" /> Thêm ngăn</Button>
                    <Button variant="ghost" size="sm" className="text-destructive"
                      disabled={occupied > 0}
                      onClick={() => setEditor({ cabinet: row, isBin: false, deleting: true })}>
                      <Trash2 aria-hidden="true" /> Xóa tủ
                    </Button>
                  </footer>
                </article>
              );
            })}
          </div>
        </>
      )}
      {cabinet && !cabinetData.error && (
        <section id="frozen-bin-details" aria-labelledby="frozen-bin-title" className="min-w-0 overflow-hidden rounded-2xl border bg-card">
          <h2 id="frozen-bin-title" className="border-b px-5 py-4 text-lg font-semibold">Ngăn đông · {cabinet.name}</h2>
          {cabinet.bins.length === 0 ? (
            <p className="p-5 text-sm text-muted-foreground">Tủ này chưa có ngăn.</p>
          ) : (
            <>
            <Table aria-label={`Danh sách ngăn của ${cabinet.name}`}>
              <TableHeader className="bg-muted/30">
                <TableRow>
                  <TableHead scope="col" className="pl-5">Ngăn</TableHead>
                  <TableHead scope="col">Cua và lô cấp đông</TableHead>
                  <TableHead scope="col">Chỗ đã chiếm</TableHead>
                  <TableHead scope="col">Thứ tự lấp đầy</TableHead>
                  <TableHead scope="col">Trạng thái</TableHead>
                  <TableHead scope="col" className="pr-5 text-right">Thao tác</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleBins.map(bin => (
                  <TableRow key={bin.id}>
                    <TableCell className="pl-5 font-medium">{bin.name}</TableCell>
                    <TableCell>{bin.occupied === 0 ? "Trống" : [
                      bin.isSoftshell == null ? null : bin.isSoftshell ? "Cua lột" : "Cua thịt",
                      bin.grade && "Size " + bin.grade, bin.lotCode,
                    ].filter(Boolean).join(" · ") || "Có cua hoặc chỗ đã giữ"}</TableCell>
                    <TableCell><Occupancy occupied={bin.occupied} capacity={bin.capacity} /></TableCell>
                    <TableCell className="tabular-nums">{bin.priority}</TableCell>
                    <TableCell><Badge variant="secondary">{bin.active ? "Đang sử dụng" : "Đã ngừng sử dụng"}</Badge></TableCell>
                    <TableCell className="pr-5">
                      <div className="flex justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setEditor({ cabinet, bin, isBin: true })}>Sửa ngăn</Button>
                        <Button variant="ghost" size="sm" className="text-destructive" disabled={bin.occupied > 0}
                          onClick={() => setEditor({ cabinet, bin, isBin: true, deleting: true })}>
                          <Trash2 aria-hidden="true" /> Xóa ngăn
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
              <nav aria-label="Phân trang ngăn đông" className="flex flex-wrap items-center justify-between gap-2 border-t px-5 py-3 text-sm">
                <span className="text-muted-foreground">Hiển thị {firstBin + 1}–{firstBin + visibleBins.length} / {cabinet.bins.length} ngăn</span>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" disabled={currentPage <= 1} onClick={() => setBinPage(currentPage - 1)}>Trước</Button>
                  <span className="tabular-nums" aria-live="polite">{currentPage}/{pageCount}</span>
                  <Button variant="outline" size="sm" disabled={currentPage >= pageCount} onClick={() => setBinPage(currentPage + 1)}>Sau</Button>
                </div>
              </nav>
            </>
          )}
        </section>
      )}
      {editor && <ConfigurationEditor areaId={areaId} editor={editor}
        close={() => setEditor(null)}
        onSaved={() => { setEditor(null); reload(); }} />}
    </>
  );
}

AreaCabinets.propTypes = { areaId: PropTypes.string.isRequired };

export default function FrozenCabinetManagement() {
  const { areas, areasLoading, areasError, reloadAreas, selectedArea, setSelectedAreaId } = useSelectedArea();
  const [search, setSearch] = useSearchParams();
  const linkedArea = areas.find(item => item.id === search.get("area"));
  const area = linkedArea ?? selectedArea ?? (areas.length === 1 ? areas[0] : null);
  function changeArea(event) {
    setSelectedAreaId(event.target.value);
    if (search.has("area")) setSearch({}, { replace: true });
  }
  return (
    <PageReveal>
      <main className="mx-auto w-full min-w-0 max-w-[1600px] space-y-6">
        <section className="flex min-w-0 flex-wrap items-end justify-between gap-5 rounded-2xl border bg-card p-5 sm:p-6">
          <div className="min-w-0">
            <Badge variant="outline" className="mb-3 gap-1.5 border-primary/20 bg-primary/5 text-primary">
              <Snowflake aria-hidden="true" /> Kho đông lạnh
            </Badge>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">Quản lý tủ đông</h1>
            <p className="mt-2 text-sm text-muted-foreground">Theo dõi sức chứa và cấu hình tủ, ngăn đông theo khu nuôi.</p>
          </div>
        <label className="grid w-full gap-1.5 text-sm font-medium sm:w-64">
          Khu nuôi
          <select className={selectStyle} value={area?.id ?? ""} disabled={areasLoading || !!areasError}
            onChange={changeArea}>
            <option value="" disabled>Chọn khu để cấu hình</option>
            {areas.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        </section>
        {areasLoading && <p role="status">Đang tải khu nuôi…</p>}
        {areasError && <div role="alert"><p>Không tải được khu nuôi.</p><Button variant="outline" onClick={reloadAreas}>Thử lại</Button></div>}
        {!areasLoading && !areasError && area && <AreaCabinets key={area.id} areaId={area.id} />}
      </main>
    </PageReveal>
  );
}
