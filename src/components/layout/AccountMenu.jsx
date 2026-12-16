import { validPhone } from "../../utils/phone";
import { validNewPassword } from "../../utils/passwordPolicy";
import { useEffect, useRef, useState } from "react";
import { UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";
import authService from "../../services/authService";
import useTranslation from "../../hooks/useTranslation";
import { isSystemAdministratorRole } from "../../constants/roles";

export default function AccountMenu() {
  const dialog = useRef(null);
  const navigate = useNavigate();
  const { language } = useTranslation();
  const tr = (vi, en) => language === "en" ? en : vi;
  const [user, setUser] = useState(authService.getStoredUser);
  const [passwordMode, setPasswordMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const profile = tr("Hồ sơ", "Profile");
  const password = tr("Đổi mật khẩu", "Change password");
  const role = isSystemAdministratorRole(user?.role) ? "System Administrator" : "Farm Administrator";

  const [photo, setPhoto] = useState(null);
  useEffect(() => {
    let disposed = false;
    let url;
    setPhoto(null);
    if (user?.avatarUrl?.startsWith("/api/auth/me/avatar?")) {
      authService.getAvatar().then(blob => {
        if (disposed) return;
        url = URL.createObjectURL(blob);
        setPhoto(url);
      }).catch(() => { /* use initials while offline */ });
    }
    return () => {
      disposed = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [user?.id, user?.avatarUrl]);

  async function selectPhoto(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || busy) return;
    if (!file.size || file.size > 5 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError(tr("Chọn ảnh JPEG, PNG hoặc WebP tối đa 5 MB.", "Select a JPEG, PNG or WebP up to 5 MB."));
      return;
    }
    setError("");
    setBusy(true);
    try {
      setUser(await authService.uploadAvatar(file));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function open() {
    setBusy(true);
    setError("");
    setReady(false);
    setPasswordMode(false);
    dialog.current.showModal();
    try {
      setUser(await authService.getCurrentUser());
      setReady(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function save(event) {
    event.preventDefault();
    if (busy) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      if (passwordMode) {
        if (!validNewPassword(data.newPassword))
          throw new Error(tr("Tối thiểu 8 ký tự và tối đa 72 byte UTF-8.", "Use at least 8 characters and at most 72 UTF-8 bytes."));
        if (data.newPassword === data.currentPassword)
          throw new Error(tr("Mật khẩu mới phải khác mật khẩu hiện tại.", "Choose a different password."));
        if (data.newPassword !== data.confirm)
          throw new Error(tr("Mật khẩu xác nhận không khớp.", "Passwords do not match."));
        await authService.changePassword(data.currentPassword, data.newPassword);
        dialog.current.close();
        navigate("/login", { replace: true });
      } else {
        if (!data.fullName.trim()) throw new Error(tr("Nhập họ tên.", "Enter your full name."));
        if (!validPhone(data.phone))
          throw new Error(tr("Số điện thoại không hợp lệ. Ví dụ 0912345678.", "Invalid phone number. Example 0912345678."));
        setUser(await authService.updateProfile({
          fullName: data.fullName.trim(), email: data.email.trim(), phone: data.phone.trim(),
        }));
        dialog.current.close();
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const fields = passwordMode ? [
    ["currentPassword", tr("Mật khẩu hiện tại", "Current password"), "password", "current-password"],
    ["newPassword", tr("Mật khẩu mới", "New password"), "password", "new-password"],
    ["confirm", tr("Xác nhận mật khẩu", "Confirm password"), "password", "new-password"],
  ] : [
    ["fullName", tr("Họ tên", "Full name"), "text", "name"],
    ["email", "Email", "email", "email"],
    ["phone", tr("Điện thoại", "Phone"), "tel", "tel"],
  ];
  return (
    <>
      <button type="button" title={profile} aria-label={profile} onClick={open} className="flex items-center gap-2 border-l border-[#dcebe9] pl-3 text-left">
        <span className="grid h-9 w-9 place-items-center rounded-full bg-[#168b7e] text-white">{photo ? <img className="h-9 w-9 rounded-full object-cover" alt="" src={photo}/> : <UserRound size={19}/>}</span>
        <span className="hidden max-w-[150px] sm:block">
          <strong className="block truncate text-xs text-[#153b56]">{user?.fullName || user?.username}</strong>
          <span className="block text-[10px] text-[#66858d]">{role}</span>
        </span>
      </button>
      <dialog ref={dialog} aria-labelledby="account-heading" onCancel={e => { if (busy) e.preventDefault(); }}
        onClose={() => setReady(false)} className="m-auto w-full max-w-md rounded-2xl p-6 text-slate-800 shadow-xl backdrop:bg-slate-900/40">
        <h2 id="account-heading" className="text-xl font-bold">{passwordMode ? password : profile}</h2>
        <p className="mb-4 text-sm text-slate-500">{user?.username} · {role}</p>
        {ready && !passwordMode && <div className="mb-4 flex items-center gap-3">
          {photo && <img className="h-14 w-14 rounded-full" alt="" src={photo}/>}
          <div>
            <label className="cursor-pointer text-sm font-medium text-teal-700">
              {tr("Đổi ảnh đại diện", "Change profile photo")}
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy}
                className="block max-w-full text-xs" onChange={selectPhoto} />
            </label>
            <p className="text-xs text-slate-500">{tr("Tối đa 5 MB · Lưu ngay khi chọn", "Up to 5 MB · Saved immediately")}</p>
          </div>
        </div>}
        {ready && <form key={String(passwordMode)} onSubmit={save}>
          {fields.map(([name, label, type, autoComplete]) =>
            <label className="mb-3 block text-sm font-medium" key={name}>{label}
              <input className="mt-1 block w-full rounded-lg border border-slate-300 p-2" name={name} type={type}
                autoComplete={autoComplete} required={name !== "phone" && (name !== "email" || !!user.email)}
                minLength={name === "newPassword" ? 8 : undefined}
                defaultValue={passwordMode ? "" : user[name] || ""} disabled={busy}/>
            </label>)}
          {passwordMode && <p className="mb-3 text-sm">{tr("Đăng nhập lại sau khi đổi mật khẩu.", "Sign in again after changing your password.")}</p>}
          <div className="flex items-center justify-between">
            <button type="button" className="text-teal-700" disabled={busy} onClick={() => { setError(""); setPasswordMode(!passwordMode); }}>
              {passwordMode ? profile : password}
            </button>
            <button type="submit" disabled={busy} className="rounded-lg bg-teal-700 px-4 py-2 text-white">{tr("Lưu", "Save")}</button>
          </div>
        </form>}
        {busy && <p role="status">{tr("Đang xử lý…", "Please wait…")}</p>}
        {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        <button type="button" className="mt-4 text-sm" disabled={busy} onClick={() => dialog.current.close()}>{tr("Đóng", "Close")}</button>
      </dialog>
    </>
  );
}
