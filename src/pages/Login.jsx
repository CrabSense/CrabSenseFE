// 2026-12-03 00:50 (+07): icon tính năng: Activity, SlidersHorizontal, Thermometer, TrendingUp.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PropTypes from "prop-types";

import {
  ArrowRight,
  BarChart3,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Settings,
  ShieldCheck,
  Sprout,
  UserRound,
  X,
  CircleAlert,
} from "lucide-react";

import authService from "../services/authService";
import {
  homePathForRole,
  isFarmPortalRole,
  isSystemAdministratorRole,
} from "../constants/roles";
import useTranslation from "../hooks/useTranslation";
import LoginWaves, { LOGIN_WAVE_BASE } from "./LoginWaves";

const REMEMBERED_USERNAME_KEY = "crabsense.rememberedUsername";

const fontStyle = {
  fontFamily: '"Be Vietnam Pro", "Segoe UI", sans-serif',
};

const textGlow = {
  textShadow: "0 0 10px rgba(255,255,255,0.9), 0 0 18px rgba(255,255,255,0.55)",
};

function FeatureRow({ t }) {
  const items = [
    { icon: BarChart3, label: t("login.featureMonitor") },
    { icon: Settings, label: t("login.featureManage") },
    { icon: Sprout, label: t("login.featureEnvironment") },
    { icon: ShieldCheck, label: t("login.featureYield") },
  ];

  // 2026-12-03 00:45 (+07): tính năng thành 4 thẻ trắng có ô icon xanh nhạt thay vì 4 vòng tròn.
  return (
    <div className="mx-auto grid w-full min-w-0 max-w-[460px] grid-cols-2 gap-3 min-[1500px]:max-w-[580px] min-[1500px]:gap-4">
      {items.map(({ icon: Icon, label }) => (
        <div
          key={label}
          className="flex min-w-0 items-center gap-3 rounded-full border border-[#cfe6e0] bg-white/80 py-2 pl-2 pr-4 text-left shadow-[0_2px_8px_rgba(20,126,117,0.04)] min-[1500px]:py-3 min-[1500px]:pl-3"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#dff3ea] text-[#147e75] min-[1500px]:h-[54px] min-[1500px]:w-[54px]">
            <Icon size={24} strokeWidth={2.4} className="min-[1500px]:!h-[32px] min-[1500px]:!w-[32px]" aria-hidden="true" />
          </div>
          <p className="min-w-0 whitespace-pre-line text-[11.5px] font-medium leading-[1.3] text-[#153b56] min-[1500px]:text-[17px]">
            {label}
          </p>
        </div>
      ))}
    </div>
  );
}

FeatureRow.propTypes = {
  t: PropTypes.func.isRequired,
};

function BrandColumn({ t }) {
  return (
    <div className="flex w-full min-w-0 max-w-full flex-col gap-3 min-[1500px]:-translate-x-24 min-[1500px]:-translate-y-9 min-[960px]:h-full min-[960px]:min-h-0 min-[960px]:gap-2">
      <div className="min-[960px]:flex min-[960px]:min-h-0 min-[960px]:flex-[4] min-[960px]:items-end">
        <div className="grid w-full grid-cols-1 items-end min-[960px]:grid-cols-[2fr_7fr]">
          <span className="hidden min-[960px]:block" />
          <img
            src={import.meta.env.BASE_URL + "login/logo.png"}
            alt="CrabSense"
            className="mx-auto block h-[132px] w-auto max-w-full object-contain drop-shadow-[0_10px_24px_rgba(20,126,117,0.22)] min-[960px]:h-[190px] min-[1500px]:h-[228px]"
          />
        </div>
      </div>

      <div className="min-[960px]:flex min-[960px]:min-h-0 min-[960px]:flex-[5] min-[960px]:justify-center">
        <div className="grid w-full grid-cols-1 min-[960px]:grid-cols-[2fr_7fr]">
          <span className="hidden min-[960px]:block" />
          <div className="text-center">
            <h1
              className="bg-gradient-to-r from-[#3fa83f] via-[#147e75] to-[#0f6f86] bg-clip-text text-[40px] font-extrabold leading-[1.05] tracking-[-0.6px] text-transparent min-[960px]:text-[52px] min-[1500px]:text-[65px]"
            >
              CrabSense
            </h1>
            <p
              className="mt-2 max-w-full text-[11px] font-extrabold tracking-[0.3px] text-[#163A5C] min-[960px]:text-[16px] min-[960px]:tracking-[0.8px] min-[1500px]:text-[24px]"
              style={textGlow}
            >
              {t("login.farmTitle")}
            </p>
            <p
              className="mt-2 max-w-full text-[12px] font-medium text-[#5A6B75] min-[960px]:text-[14.5px] min-[1500px]:text-[21px]"
              style={textGlow}
            >
              {t("login.tagline")}
            </p>
            <div className="mx-auto mt-2 mb-[22px] h-[2.5px] w-[180px] rounded-sm bg-gradient-to-r from-[#147e75] to-[#147e75]/10" />
            <FeatureRow t={t} />
          </div>
        </div>
      </div>

    </div>
  );
}

BrandColumn.propTypes = {
  t: PropTypes.func.isRequired,
};

function Login() {
  const navigate = useNavigate();
  const { t, language } = useTranslation();
  const help = useRef(null);

  const usernameRef = useRef(null);
  const passwordRef = useRef(null);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorKey, setErrorKey] = useState("");
  const [apiError, setApiError] = useState("");

  useEffect(() => {
    const saved = localStorage.getItem(REMEMBERED_USERNAME_KEY);
    if (saved) {
      setUsername(saved);
      setRememberMe(true);
    }
  }, []);

  const clearError = () => {
    setErrorKey("");
    setApiError("");
  };

  const displayedError = errorKey ? t(errorKey) : apiError;
  const hasAuthError = Boolean(displayedError);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (loading) return;

    clearError();

    const trimmedUsername = username.trim();

    if (!trimmedUsername) {
      setErrorKey("login.requiredUsername");
      usernameRef.current?.focus();
      return;
    }

    if (!password.trim()) {
      setErrorKey("login.requiredPassword");
      passwordRef.current?.focus();
      return;
    }

    try {
      setLoading(true);

      const result = await authService.login(trimmedUsername, password);

      const role = result?.user?.role;
      if (!isFarmPortalRole(role) && !isSystemAdministratorRole(role)) {
        authService.clearAuth();
        setErrorKey("login.noAdminAccess");
        return;
      }

      if (rememberMe) {
        localStorage.setItem(REMEMBERED_USERNAME_KEY, trimmedUsername);
      } else {
        localStorage.removeItem(REMEMBERED_USERNAME_KEY);
      }

      navigate(homePathForRole(role), { replace: true });
    } catch (error) {
      const message =
        typeof error?.message === "string" ? error.message.trim() : "";

      setApiError(message || t("login.invalidCredentials"));
    } finally {
      setLoading(false);
    }
  };

  const fieldClass = [
    "h-[54px] w-full rounded-2xl border bg-[#F3F6F5] pl-11 pr-4 min-[1500px]:h-[64px] min-[1500px]:pl-14",
    "text-[14.5px] font-medium text-[#163A5C] min-[1500px]:text-[17px]",
    "placeholder:font-normal placeholder:text-[#8A9BA3]",
    "outline-none transition-colors",
    "disabled:cursor-not-allowed disabled:opacity-60",
    hasAuthError
      ? "border-[#FECACA] bg-[#FFF7F7] focus:border-[#F87171]"
      : "border-[#D0DDD6] focus:border-[#147e75]",
  ].join(" ");

  const card = (
    <div className="relative w-full min-w-0 max-w-[500px] min-[1500px]:max-w-[614px]">

      <div className="relative overflow-hidden rounded-[28px] border border-[#e1efeb] bg-white shadow-[0_20px_50px_rgba(22,72,80,0.10)]">

        <form
          onSubmit={handleSubmit}
          noValidate
          className="relative px-6 py-9 min-[640px]:px-11 min-[640px]:py-11 min-[1500px]:px-12 min-[1500px]:py-10"
        >
          <h2 className="text-center text-[26px] font-extrabold leading-tight text-[#153b56] min-[640px]:text-[32px] min-[1500px]:text-[38px]">
            {t("login.welcome")}
          </h2>
          <p className="mt-2 text-center text-[13px] leading-[1.4] text-[#5A6B75] min-[1500px]:text-[17px]">
            {t("login.description")}
          </p>
          <div className="mx-auto mt-4 flex h-[3px] w-[120px] overflow-hidden rounded-full bg-[#e4eeeb]" aria-hidden="true">
            <span className="mx-auto block w-1/2 rounded-full bg-[#147e75]" />
          </div>

          <label
            htmlFor="login-username"
            className="mt-6 block text-[12.5px] font-bold text-[#163A5C] min-[1500px]:mt-6 min-[1500px]:text-[16px]"
          >
            {t("login.username")}
          </label>
          <div className="relative mt-[7px]">
            <UserRound
              size={21}
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 min-[1500px]:left-4 min-[1500px]:!h-[28px] min-[1500px]:!w-[28px] ${hasAuthError ? "text-[#DC2626]" : "text-[#147e75]"
                }`}
            />
            <input
              ref={usernameRef}
              id="login-username"
              name="username"
              type="text"
              value={username}
              onChange={(event) => {
                setUsername(event.target.value);
                clearError();
              }}
              placeholder={t("login.usernamePlaceholder")}
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              disabled={loading}
              aria-invalid={hasAuthError}
              className={fieldClass}
            />
          </div>

          <label
            htmlFor="login-password"
            className="mt-3.5 block text-[12.5px] font-bold text-[#163A5C] min-[1500px]:mt-4 min-[1500px]:text-[16px]"
          >
            {t("login.password")}
          </label>
          <div className="relative mt-[7px]">
            <LockKeyhole
              size={21}
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 min-[1500px]:left-4 min-[1500px]:!h-[28px] min-[1500px]:!w-[28px] ${hasAuthError ? "text-[#DC2626]" : "text-[#147e75]"
                }`}
            />
            <input
              ref={passwordRef}
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                clearError();
              }}
              placeholder={t("login.passwordPlaceholder")}
              autoComplete="current-password"
              disabled={loading}
              aria-invalid={hasAuthError}
              className={`${fieldClass} pr-12`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              disabled={loading}
              aria-label={
                showPassword ? t("login.hidePassword") : t("login.showPassword")
              }
              aria-pressed={showPassword}
              className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#5f8f8a] hover:bg-black/5 disabled:opacity-50"
            >
              {showPassword ? <EyeOff size={20} className="min-[1500px]:!h-6 min-[1500px]:!w-6" /> : <Eye size={20} className="min-[1500px]:!h-6 min-[1500px]:!w-6" />}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            <label
              htmlFor="login-remember"
              className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-[#5A6B75] min-[1500px]:text-[15px]"
            >
              <input
                id="login-remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(event) => setRememberMe(event.target.checked)}
                className="h-[18px] w-[18px] shrink-0 accent-[#147e75]"
              />
              <span className="leading-snug">{t("login.rememberMe")}</span>
            </label>
            <button
              type="button"
              onClick={() => help.current.showModal()}
              className="shrink-0 text-[12.5px] font-semibold text-[#147e75] min-[1500px]:text-[15px]"
            >
              {t("login.forgotPassword")}
            </button>
            <dialog ref={help} aria-labelledby="help-title" className="m-auto max-w-md rounded-2xl p-6 text-slate-800 shadow-xl backdrop:bg-slate-900/40">
              <h2 id="help-title" className="text-lg font-bold">{t("login.forgotPassword")}</h2>
              <p className="my-4 text-sm leading-relaxed">
                {language === "en"
                  ? "Farm Administrators should contact a System Administrator. For a System Administrator account, contact the platform support team. Provide your username for identity verification. Never share your old password. Once you receive a new password privately, sign in and open Profile → Change password."
                  : "Quản trị viên trang trại liên hệ quản trị viên hệ thống. Nếu bạn là quản trị viên hệ thống, hãy liên hệ bộ phận phụ trách vận hành hệ thống. Cung cấp tên đăng nhập để xác minh danh tính. Không gửi mật khẩu cũ. Sau khi nhận mật khẩu mới qua kênh riêng, đăng nhập và chọn Hồ sơ → Đổi mật khẩu."}
              </p>
              <button type="button" className="rounded-xl bg-teal-700 px-4 py-2 text-white" onClick={() => help.current.close()}>
                {language === "en" ? "Close" : "Đóng"}
              </button>
            </dialog>
          </div>

          {displayedError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-[#FECACA] bg-[#FEF2F2] py-3 pr-1.5 pl-3"
            >
              <CircleAlert
                size={22}
                className="mt-px shrink-0 text-[#DC2626]"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13.5px] leading-[1.3] font-bold text-[#991B1B]">
                  {t("login.loginFailedTitle")}
                </p>
                <p className="mt-1 text-[12.5px] leading-[1.4] font-medium text-[#B91C1C]">
                  {displayedError}
                </p>
              </div>
              <button
                type="button"
                onClick={clearError}
                aria-label={t("login.dismissError")}
                className="flex h-7 w-7 shrink-0 items-center justify-center text-[#DC2626]"
              >
                <X size={18} />
              </button>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 flex h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-[15.5px] min-[1500px]:mt-5 min-[1500px]:h-[63px] min-[1500px]:text-[20px] font-bold text-white shadow-[0_5px_14px_rgba(20,126,117,0.25)] hover:brightness-95 transition disabled:cursor-not-allowed disabled:opacity-70"
            style={{
              background:
                "linear-gradient(90deg, #147e75 0%, #1c9b78 100%)",
            }}
          >
            {loading ? (
              <LoaderCircle size={24} className="animate-spin" aria-hidden="true" />
            ) : (
              <>
                {t("login.signIn")}
                <ArrowRight size={20} aria-hidden="true" />
              </>
            )}
          </button>

          <div className="mt-4 flex items-center gap-3">
            <span className="h-px flex-1 bg-[#D5DED8]" />
            <span className="text-[12px] text-[#8A9BA3] min-[1500px]:text-[15px]">{t("login.or")}</span>
            <span className="h-px flex-1 bg-[#D5DED8]" />
          </div>

          <p className="mt-3 text-center text-sm text-slate-600">
            {language === "en" ? "Contact your administrator to request an account." : "Liên hệ quản trị viên để được cấp tài khoản."}
          </p>
          <button
            type="button"
            onClick={() => navigate("/traceability/frozen-crab")}
            className="mt-3 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border border-[#b9cfc8] bg-[#edf6f3] px-3 py-2 text-center text-[13px] font-semibold text-[#147e75] hover:bg-[#e2f1ed]"
          >
            Khách hàng — Truy xuất cua đông lạnh
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <main
      className="relative isolate min-h-dvh w-full overflow-x-hidden overflow-y-auto bg-[#edf6f5] text-[#153b56]"
      style={{
        ...fontStyle,
        colorScheme: "light",
        // 2026-12-03 01:10 (+07): nền mint chuyển sắc, dải cong vẽ bằng SVG (không dùng ảnh, không chấm).
        backgroundColor: LOGIN_WAVE_BASE,
      }}
    >
      {/* 2026-12-03 01:05 (+07): bỏ ảnh nền và ảnh slogan do AI tạo; nền sáng phẳng giống System Admin. */}
      <LoginWaves />

      <div className="relative z-10 flex min-h-dvh w-full min-w-0 flex-col">
        <div className="box-border w-full min-w-0 flex-1 overflow-x-hidden px-5 py-4 min-[960px]:flex min-[960px]:items-center min-[960px]:px-7 min-[960px]:pr-10">
          <div className="mx-auto box-border flex w-full min-w-0 max-w-full flex-col items-center justify-center gap-5 min-[960px]:grid min-[960px]:h-full min-[960px]:max-w-[1280px] min-[1500px]:max-w-[1560px] min-[960px]:grid-cols-[12fr_10fr] min-[960px]:items-stretch min-[960px]:gap-3">
            <BrandColumn t={t} />
            <div className="flex w-full min-w-0 items-center justify-center py-2">
              {card}
            </div>
          </div>
        </div>

        <footer className="px-9 pt-1 pb-3.5">
          <div className="flex flex-col items-center gap-2 text-center min-[720px]:flex-row min-[720px]:text-left">
            <p
              className="text-[11.5px] font-semibold text-[#153b56] min-[720px]:flex-1 min-[1500px]:text-[14px]"
              style={textGlow}
            >
              {t("login.copyright")}
            </p>
            <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
              {["policy", "terms", "help", "contact"].map((key, index) => (
                <span key={key} className="flex items-center gap-4">
                  {index > 0 ? <span className="h-3 w-px bg-[#b7d3cc]" aria-hidden="true" /> : null}
                  <span className="text-[11.5px] font-semibold text-[#147e75] min-[1500px]:text-[14px]">{t(`login.${key}`)}</span>
                </span>
              ))}
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}

export default Login;
