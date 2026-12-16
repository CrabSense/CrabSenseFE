import { useAccountPage } from "../../hooks/useAccountPage";
import { AccountPagination } from "../../components/AccountPagination";
import { validNewPassword } from "../../utils/passwordPolicy";
import { useCallback, useEffect, useRef, useState } from "react";
import { DataTable, KpiGrid, Panel, SystemPage, SystemState } from "../../components/system/SystemChrome";
import { farmUsersApi } from "../../services/farmUsersApi";

const roles = { SystemAdministrator: "System Admin", FarmAdministrator: "Farm Admin", FarmManager: "Farm Manager", FarmStaff: "Farm Staff" };
const field = "h-10 rounded-lg border border-[#dcebe8] bg-white px-3 text-sm";
const primary = "rounded-lg bg-[#147e75] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50";
const emptyForm = { username: "", email: "", fullName: "", password: "" };

export default function SystemUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionError, setActionError] = useState("");
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("");
  const [mode, setMode] = useState("");
  const [selected, setSelected] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const dialog = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await farmUsersApi.list();
      if (!Array.isArray(data)) throw new Error("Dữ liệu tài khoản không hợp lệ.");
      setUsers(data);
    } catch (err) {
      setError(err.message || "Không tải được tài khoản.");
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (mode && !dialog.current.open) dialog.current.showModal();
    if (!mode && dialog.current.open) dialog.current.close();
  }, [mode]);

  const open = (nextMode, user = null) => {
    setActionError("");
    setNotice("");
    setSelected(user);
    setForm(emptyForm);
    setMode(nextMode);
  };
  const close = () => {
    if (busy) return;
    setMode("");
    setForm(emptyForm);
    setSelected(null);
    setActionError("");
  };
  const submit = async (event) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setActionError("");
    try {
      if ((mode === "create" || mode === "reset") && !validNewPassword(form.password)) {
        throw new Error("Mật khẩu phải có ít nhất 8 ký tự và tối đa 72 byte UTF-8.");
      }
      if (mode === "create") {
        const { username, email, fullName, password } = form;
        if (!username.trim() || !fullName.trim()) throw new Error("Vui lòng nhập đầy đủ thông tin.");
        await farmUsersApi.createFarmAdministrator({ username: username.trim(), email: email.trim(), fullName: fullName.trim(), password });
      } else if (mode === "reset") {
        await farmUsersApi.resetPassword(selected.id, form.password);
      } else if (mode === "status") {
        await farmUsersApi.setStatus(selected.id, !selected.isActive);
      }
      setMode("");
      setForm(emptyForm);
      setSelected(null);
      setNotice("Thao tác thành công.");
      await load();
    } catch (err) {
      setActionError(err.message || "Thao tác thất bại.");
    } finally { setBusy(false); }
  };
  const filtered = users.filter(user =>
    (!role || user.role === role) &&
    (!status || String(user.isActive) === status) &&
    [user.username, user.fullName, user.email, user.userCode].some(value =>
      String(value ?? "").toLowerCase().includes(search.trim().toLowerCase())));
  const page = useAccountPage(filtered, [search, role, status]);
  const count = key => users.filter(user => user.role === key).length;
  return (
    <SystemPage title="Quản lý tài khoản" description="Quản lý người dùng toàn hệ thống. Chỉ tạo tài khoản Farm Admin."
      actions={<button className={primary} disabled={busy || loading || Boolean(error)} onClick={() => open("create")}>+ Tạo Farm Admin</button>}>
      {notice && <p role="status" className="mb-3 text-sm text-[#147e75]">{notice}</p>}
      <SystemState loading={loading} error={error} onRetry={load}>
        <div className="space-y-4">
          <KpiGrid items={[{ label: "Tổng tài khoản", value: users.length }, { label: "Farm Admin", value: count("FarmAdministrator") }, { label: "Farm Manager", value: count("FarmManager") }, { label: "Farm Staff", value: count("FarmStaff") }]} />
          <Panel title="Danh sách tài khoản">
            <div className="my-3 flex flex-wrap gap-2">
              <input className={field} aria-label="Tìm kiếm tài khoản" placeholder="Tên, email, mã tài khoản" value={search} onChange={e => setSearch(e.target.value)} />
              <select className={field} aria-label="Vai trò" value={role} onChange={e => setRole(e.target.value)}><option value="">Tất cả vai trò</option>{Object.entries(roles).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
              <select className={field} aria-label="Trạng thái" value={status} onChange={e => setStatus(e.target.value)}><option value="">Tất cả trạng thái</option><option value="true">Hoạt động</option><option value="false">Đã khóa</option></select>
              <button className={field} onClick={load} disabled={busy}>Làm mới</button>
            </div>
            <DataTable rows={page.rows} empty="Không tìm thấy tài khoản." columns={[
              { key: "userCode", label: "Mã", render: u => u.userCode || "—" },
              { key: "username", label: "Username" }, { key: "fullName", label: "Họ tên" }, { key: "email", label: "Email" },
              { key: "role", label: "Vai trò", render: u => roles[u.role] || u.role },
              { key: "isActive", label: "Trạng thái", render: u => u.isActive ? "Hoạt động" : "Đã khóa" },
              { key: "actions", label: "Thao tác", render: u => <div className="flex flex-wrap gap-3">
                <button className="text-[#147e75]" disabled={busy} onClick={() => open("detail", u)}>Chi tiết</button>
                {u.role !== "SystemAdministrator" && <><button className="text-[#147e75]" disabled={busy} onClick={() => open("status", u)}>{u.isActive ? "Khóa" : "Mở khóa"}</button><button className="text-[#147e75]" disabled={busy} onClick={() => open("reset", u)}>Đặt lại mật khẩu</button></>}
              </div> }
            ]} />
            <AccountPagination page={page} />
          </Panel>
        </div>
      </SystemState>
      <dialog ref={dialog} onCancel={e => { e.preventDefault(); close(); }} className="m-auto w-[min(92vw,480px)] rounded-xl border border-[#dcebe8] bg-white p-6 text-[#153b56] backdrop:bg-black/40" aria-labelledby="system-user-dialog-title">
        <h2 id="system-user-dialog-title" className="mb-4 text-lg font-bold">{({ create: "Tạo Farm Admin", detail: "Chi tiết tài khoản", reset: "Đặt lại mật khẩu", status: "Xác nhận trạng thái" })[mode]}</h2>
        <form onSubmit={submit} className="space-y-3">
          {mode === "create" && <><p className="text-sm">Vai trò: Farm Admin. Người dùng tự tạo khu nuôi sau khi đăng nhập.</p>{[["fullName", "Họ tên"], ["username", "Username"], ["email", "Email"]].map(([key, label]) => <label key={key} className="grid gap-1 text-sm">{label}<input required className={field} type={key === "email" ? "email" : "text"} value={form[key]} onChange={e => setForm(prev => ({ ...prev, [key]: e.target.value }))} disabled={busy} /></label>)}</>}
          {(mode === "create" || mode === "reset") && <label className="grid gap-1 text-sm">Mật khẩu mới (ít nhất 8 ký tự)<input required minLength={8} type="password" autoComplete="new-password" className={field} value={form.password} onChange={e => setForm(prev => ({ ...prev, password: e.target.value }))} disabled={busy} /></label>}
          {mode === "reset" && <p className="text-sm">Đặt lại mật khẩu cho {selected?.username}.</p>}
          {mode === "status" && <p className="text-sm">Xác nhận {selected?.isActive ? "khóa" : "mở khóa"} tài khoản {selected?.username}?</p>}
          {mode === "detail" && <dl className="space-y-2 text-sm">{[["Mã", selected?.userCode], ["Username", selected?.username], ["Họ tên", selected?.fullName], ["Email", selected?.email], ["Vai trò", roles[selected?.role]], ["Trạng thái", selected?.isActive ? "Hoạt động" : "Đã khóa"], ["Số khu được gán", selected?.farmingAreaIds?.length ?? (selected?.farmingAreaId ? 1 : 0)]].map(([label, value]) => <div key={label} className="flex justify-between gap-3"><dt>{label}</dt><dd className="break-all font-medium">{value ?? "—"}</dd></div>)}</dl>}
          {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
          <div className="flex justify-end gap-2"><button type="button" className={field} disabled={busy} onClick={close}>{mode === "detail" ? "Đóng" : "Hủy"}</button>{mode !== "detail" && <button type="submit" className={primary} disabled={busy}>{busy ? "Đang xử lý..." : "Xác nhận"}</button>}</div>
        </form>
      </dialog>
    </SystemPage>
  );
}
