// 2026-12-01 14:22 (+07): quản trị viên trại tự đăng ký Kiosk (laptop) và duyệt controller của khu mình.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PropTypes from "prop-types";
import { Laptop, Plus, RefreshCw } from "lucide-react";

import systemAdminService from "../services/systemAdminService";
import useSelectedArea from "../hooks/useSelectedArea";
import useRailData, { useRailAction } from "../components/rails/useRailData";
import { LINK_STATUS, isRailBoard } from "../components/ras/relayModel";

const panel = "rounded-xl border border-[#24382A] bg-[#0D1510] p-5";
const field =
  "w-full rounded-lg border border-[#38513B] bg-[#050806] px-3 py-2 text-sm text-[#F4F7F4] " +
  "outline-none focus:border-[#77FF00] disabled:opacity-50";
const button =
  "inline-flex items-center justify-center gap-2 rounded-lg border border-[#38513B] px-3 py-2 text-sm " +
  "text-[#E3ECE4] hover:border-[#77FF00] disabled:cursor-not-allowed disabled:opacity-40";
const primary =
  "inline-flex items-center justify-center gap-2 rounded-lg bg-[#77FF00] px-4 py-2 text-sm font-semibold " +
  "text-[#050806] hover:bg-[#63E600] disabled:cursor-not-allowed disabled:opacity-40";
const muted = "text-sm text-[#91A394]";

const KIOSK_STATUS = {
  Created: "Mới tạo, chờ nhập mã",
  Provisioning: "Chờ nhập mã",
  Online: "Đã đăng ký",
  Offline: "Mất kết nối",
  Revoked: "Đã thu hồi",
};
const EDGE_STATE = { Pending: "Chờ duyệt", Approved: "Đã duyệt", Online: "Đã duyệt", Rejected: "Bị từ chối", Revoked: "Đã thu hồi" };

const when = (value) => (value ? new Date(value).toLocaleString("vi-VN") : "—");

function KioskCode({ kiosk }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.floor((Date.parse(kiosk.provisioningExpiresAt) - now) / 1000);
  if (!kiosk.provisioningCode || !(left > 0)) return null;
  return (
    <div className="mt-3 rounded-lg border border-[#77FF00]/40 bg-[#77FF00]/5 p-3">
      <p className="text-xs text-[#91A394]">Mã đăng ký · còn {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}</p>
      <p className="select-all font-mono text-2xl font-semibold tracking-widest text-[#77FF00]">{kiosk.provisioningCode}</p>
    </div>
  );
}

KioskCode.propTypes = { kiosk: PropTypes.object.isRequired };

export default function FarmKiosks() {
  const { areas = [], selectedAreaId } = useSelectedArea();
  const [areaId, setAreaId] = useState(selectedAreaId || "");
  const [name, setName] = useState("");

  useEffect(() => { setAreaId(selectedAreaId || ""); }, [selectedAreaId]);

  const load = useCallback(
    async (signal) => {
      if (!areaId) return { kiosks: [], controllers: [] };
      const [kiosks, controllers] = await Promise.all([
        systemAdminService.getKiosks(areaId, signal),
        systemAdminService.getEdgeControllers(areaId, signal),
      ]);
      return { kiosks, controllers };
    },
    [areaId],
  );
  const { data, loading, error: loadError, reload } = useRailData(load, 10000);
  const { busy, run, clear, error, notice } = useRailAction(reload);

  const ask = (question, task, done) => {
    if (window.confirm(question)) run(task, done);
  };

  const create = async (event) => {
    event.preventDefault();
    if (!areaId) return;
    if (await run(() => systemAdminService.createKiosk({ farmingAreaId: areaId, name: name.trim() || null }), "Đã tạo Kiosk. Nhập mã đăng ký bên dưới vào laptop.")) setName("");
  };

  const kiosks = data?.kiosks || [];
  const controllers = data?.controllers || [];

  return (
    <main className="mx-auto max-w-[1500px] space-y-5 text-[#F4F7F4]">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-3 text-2xl font-semibold">
            <Laptop size={26} className="text-[#77FF00]" /> Kiosk và controller
          </h1>
          <p className={"mt-2 " + muted}>Đăng ký laptop chạy CrabSenseKiosk và duyệt controller của khu nuôi.</p>
        </div>
        <button type="button" className={button} disabled={!areaId || busy} onClick={() => { clear(); reload(); }}>
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} /> Làm mới
        </button>
      </header>

      <section className={panel}>
        <ol className={"list-decimal space-y-1 pl-5 " + muted}>
          <li>Tạo Kiosk để lấy mã đăng ký (dùng trong 10 phút).</li>
          <li>Trên laptop, chạy start-kiosk.bat, nhập địa chỉ máy chủ và mã đăng ký.</li>
          <li>
            Controller hiện ra bên dưới. Controller khung ray thì chọn ở trang{" "}
            <Link className="text-[#77FF00] underline" to="/rail-setup">Khung ray camera</Link>; controller khác bấm Duyệt rồi cài relay ở trang{" "}
            <Link className="text-[#77FF00] underline" to="/ras-management">Quản lý RAS</Link>.
          </li>
        </ol>
        <form onSubmit={create} className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <label className="block space-y-1 text-sm">
            <span>Khu nuôi</span>
            <select className={field} value={areaId} disabled={busy} onChange={(event) => { setAreaId(event.target.value); clear(); }}>
              <option value="">Chọn khu nuôi</option>
              {areas.map((area) => <option key={area.id} value={area.id}>{area.code} — {area.name}</option>)}
            </select>
          </label>
          <label className="block space-y-1 text-sm">
            <span>Tên Kiosk (không bắt buộc)</span>
            <input className={field} maxLength={100} value={name} disabled={busy} placeholder="Laptop nhà nuôi" onChange={(event) => setName(event.target.value)} />
          </label>
          <div className="flex items-end">
            <button type="submit" className={primary} disabled={!areaId || busy}><Plus size={16} /> Tạo Kiosk</button>
          </div>
        </form>
      </section>

      {(error || loadError) && <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/5 p-4 text-sm text-red-400">{error || loadError}</div>}
      {notice && <div role="status" className="rounded-lg border border-[#77FF00]/40 bg-[#77FF00]/5 p-4 text-sm text-[#77FF00]">{notice}</div>}

      {!areaId ? (
        <section className={panel}>Hãy chọn khu nuôi.</section>
      ) : !data ? (
        <section className={panel}>{loading ? "Đang tải…" : "Không có dữ liệu."}</section>
      ) : (
        <>
          <section className={panel}>
            <h2 className="mb-4 text-lg font-semibold">Kiosk</h2>
            {!kiosks.length && <p className={muted}>Khu này chưa có Kiosk.</p>}
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {kiosks.map((kiosk) => {
                const revoked = kiosk.status === "Revoked";
                const linked = controllers.some((item) => item.kioskId === kiosk.id);
                return (
                  <article key={kiosk.id} className="rounded-xl border border-[#38513B] bg-[#071009] p-4">
                    <h3 className="font-semibold">{kiosk.name || kiosk.code}</h3>
                    <p className={"mt-1 " + muted}>{kiosk.code} · {KIOSK_STATUS[kiosk.status] || kiosk.status}</p>
                    <p className={muted}>Địa chỉ trong mạng: {kiosk.lanIp || "—"}</p>
                    <p className={muted}>Liên lạc lần cuối: {when(kiosk.lastSeenAt)}</p>
                    <KioskCode kiosk={kiosk} />
                    <div className="mt-3 flex flex-wrap gap-2">
                      {!revoked && (
                        <>
                          <button type="button" className={button} disabled={busy}
                            onClick={() => ask("Cấp mã mới? Mã cũ sẽ hết dùng được.", () => systemAdminService.issueKioskCode(kiosk.id), "Đã cấp mã mới.")}>
                            Cấp mã mới
                          </button>
                          <button type="button" className={button + " text-red-400"} disabled={busy}
                            onClick={() => ask("Thu hồi Kiosk " + kiosk.code + "? Kiosk và các controller đi kèm sẽ mất quyền kết nối.", () => systemAdminService.revokeKiosk(kiosk.id), "Đã thu hồi Kiosk.")}>
                            Thu hồi
                          </button>
                        </>
                      )}
                      {revoked && (
                        <button type="button" className={button + " text-red-400"} disabled={busy || linked}
                          title={linked ? "Còn controller gắn với Kiosk này." : undefined}
                          onClick={() => ask("Xóa Kiosk " + kiosk.code + "?", () => systemAdminService.deleteKiosk(kiosk.id), "Đã xóa Kiosk.")}>
                          Xóa
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          <section className={panel}>
            <h2 className="mb-4 text-lg font-semibold">Controller</h2>
            {!controllers.length ? (
              <p className={muted}>Chưa có controller nào tự đăng ký qua Kiosk.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-[#91A394]">
                    <tr>{["Controller", "Kiosk", "Địa chỉ", "Đăng ký", "Kết nối", "Liên lạc lần cuối", ""].map((title, index) => <th key={index} className="p-2 font-medium">{title}</th>)}</tr>
                  </thead>
                  <tbody>
                    {controllers.map((item) => {
                      const rail = isRailBoard(item.deviceCode);
                      const canApprove = item.edgeState === "Rejected" || (!rail && item.edgeState === "Pending");
                      const canReject = ["Pending", "Approved", "Online"].includes(item.edgeState);
                      return (
                        <tr key={item.id} className="border-t border-[#24382A]">
                          <td className="p-2">{item.deviceCode}{rail ? " · khung ray" : ""}</td>
                          <td className="p-2">{item.kioskCode || "—"}</td>
                          <td className="p-2">{item.ipAddress || "—"}</td>
                          <td className="p-2">{EDGE_STATE[item.edgeState] || item.edgeState}</td>
                          <td className="p-2">{LINK_STATUS[item.linkStatus] || "—"}</td>
                          <td className="p-2">{when(item.lastSeenAt)}</td>
                          <td className="p-2">
                            <div className="flex flex-wrap gap-2">
                              {canApprove && (
                                <button type="button" className={button} disabled={busy}
                                  onClick={() => ask("Duyệt controller " + item.deviceCode + "? Duyệt không bật thiết bị điện nào.", () => systemAdminService.approveEdgeController(item.id), "Đã duyệt controller.")}>
                                  {item.edgeState === "Rejected" ? "Duyệt lại" : "Duyệt"}
                                </button>
                              )}
                              {canReject && (
                                <button type="button" className={button + " text-red-400"} disabled={busy}
                                  onClick={() => ask("Từ chối controller " + item.deviceCode + "? Controller mất quyền kết nối; đây không phải lệnh tắt thiết bị.", () => systemAdminService.rejectEdgeController(item.id), "Đã từ chối controller.")}>
                                  Từ chối
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
