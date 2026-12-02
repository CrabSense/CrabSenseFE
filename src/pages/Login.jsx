// 2026-12-03 00:50 (+07): icon tính năng: Activity, SlidersHorizontal, Thermometer, TrendingUp.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import PropTypes from "prop-types";

import {
  Activity,
  ArrowRight,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  SlidersHorizontal,
  Thermometer,
  TrendingUp,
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

const REMEMBERED_USERNAME_KEY = "crabsense.rememberedUsername";

const fontStyle = {
  fontFamily: '"Be Vietnam Pro", "Segoe UI", sans-serif',
};

const textGlow = {
  textShadow: "0 0 10px rgba(255,255,255,0.9), 0 0 18px rgba(255,255,255,0.55)",
};

function FeatureRow({ t }) {
  const items = [
    { icon: Activity, label: t("login.featureMonitor") },
    { icon: SlidersHorizontal, label: t("login.featureManage") },
    { icon: Thermometer, label: t("login.featureEnvironment") },
    { icon: TrendingUp, label: t("login.featureYield") },
  ];

  // 2026-12-03 00:45 (+07): tính năng thành 4 thẻ trắng có ô icon xanh nhạt thay vì 4 vòng tròn.
  return (
    <div className="mx-auto grid w-full min-w-0 max-w-[460px] grid-cols-2 gap-3 min-[1500px]:max-w-[580px] min-[1500px]:gap-4">
      {items.map(({ icon: Icon, label }) => (
        <div
          key={label}
          className="flex min-w-0 items-center gap-3 rounded-full border border-[#d3e8e1] bg-white/85 py-2 pl-2 pr-4 text-left shadow-[0_4px_14px_rgba(20,126,117,0.07)] min-[1500px]:py-3 min-[1500px]:pl-3"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#dff3ea] text-[#147e75] min-[1500px]:h-12 min-[1500px]:w-12">
            <Icon size={20} strokeWidth={2} aria-hidden="true" />
          </div>
          <p className="min-w-0 whitespace-pre-line text-[11.5px] font-semibold leading-[1.3] text-[#153b56] min-[1500px]:text-[15px]">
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
    <div className="flex w-full min-w-0 max-w-full flex-col gap-3 min-[960px]:h-full min-[960px]:min-h-0 min-[960px]:gap-2">
      <div className="min-[960px]:flex min-[960px]:min-h-0 min-[960px]:flex-[4] min-[960px]:items-end">
        <div className="grid w-full grid-cols-1 items-end min-[960px]:grid-cols-[2fr_7fr]">
          <span className="hidden min-[960px]:block" />
          <img
            src={import.meta.env.BASE_URL + "login/logo.png"}
            alt="CrabSense"
            className="mx-auto block h-[132px] w-auto max-w-full object-contain drop-shadow-[0_10px_24px_rgba(20,126,117,0.22)] min-[960px]:h-[190px] min-[1500px]:h-[250px]"
          />
        </div>
      </div>

      <div className="min-[960px]:flex min-[960px]:min-h-0 min-[960px]:flex-[5] min-[960px]:justify-center">
        <div className="grid w-full grid-cols-1 min-[960px]:grid-cols-[2fr_7fr]">
          <span className="hidden min-[960px]:block" />
          <div className="text-center">
            <h1
              className="bg-gradient-to-r from-[#3fa83f] via-[#147e75] to-[#0f6f86] bg-clip-text text-[40px] font-extrabold leading-[1.05] tracking-[-0.6px] text-transparent min-[960px]:text-[52px] min-[1500px]:text-[68px]"
            >
              CrabSense
            </h1>
            <p
              className="mt-2 max-w-full text-[11px] font-extrabold tracking-[0.3px] text-[#163A5C] min-[960px]:text-[16px] min-[960px]:tracking-[0.8px] min-[1500px]:text-[22px]"
              style={textGlow}
            >
              {t("login.farmTitle")}
            </p>
            <p
              className="mt-2 max-w-full text-[12px] font-medium text-[#5A6B75] min-[960px]:text-[14.5px] min-[1500px]:text-[20px]"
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
  const { t } = useTranslation();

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

    if (!password) {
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
      console.error("Login failed:", error);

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
    <div className="relative w-full min-w-0 max-w-[500px] min-[1500px]:max-w-[620px]">

      <div className="relative overflow-hidden rounded-[28px] border border-[#e1efeb] bg-white shadow-[0_20px_50px_rgba(22,72,80,0.10)]">

        <form
          onSubmit={handleSubmit}
          noValidate
          className="relative px-6 py-9 min-[640px]:px-11 min-[640px]:py-11 min-[1500px]:px-14 min-[1500px]:py-14"
        >
          <h2 className="text-center text-[26px] font-extrabold leading-tight text-[#153b56] min-[640px]:text-[32px] min-[1500px]:text-[42px]">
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
            className="mt-6 block text-[12.5px] font-bold text-[#163A5C] min-[1500px]:mt-8 min-[1500px]:text-[16px]"
          >
            {t("login.username")}
          </label>
          <div className="relative mt-[7px]">
            <UserRound
              size={21}
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 ${
                hasAuthError ? "text-[#DC2626]" : "text-[#147e75]"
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
            className="mt-3.5 block text-[12.5px] font-bold text-[#163A5C] min-[1500px]:mt-5 min-[1500px]:text-[16px]"
          >
            {t("login.password")}
          </label>
          <div className="relative mt-[7px]">
            <LockKeyhole
              size={21}
              aria-hidden="true"
              className={`pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 ${
                hasAuthError ? "text-[#DC2626]" : "text-[#147e75]"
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
              className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-[#8A9BA3] hover:bg-black/5 disabled:opacity-50"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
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
              className="shrink-0 text-[12.5px] font-semibold text-[#147e75] min-[1500px]:text-[15px]"
            >
              {t("login.forgotPassword")}
            </button>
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
            className="mt-5 flex h-[56px] w-full items-center justify-center gap-2 rounded-2xl text-[15.5px] min-[1500px]:mt-6 min-[1500px]:h-[66px] min-[1500px]:text-[20px] font-bold text-white shadow-[0_5px_14px_rgba(20,126,117,0.25)] hover:brightness-95 transition disabled:cursor-not-allowed disabled:opacity-70"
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

          <button
            type="button"
            className="mt-3.5 flex min-h-12 w-full items-center justify-center gap-1.5 rounded-2xl border border-[#b9cfc8] bg-white px-3 py-2 text-center text-[13px] font-semibold text-[#153b56] min-[1500px]:mt-4 min-[1500px]:min-h-[60px] min-[1500px]:text-[16px]"
          >
            {t("login.register")}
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
        backgroundImage: "linear-gradient(180deg, #f4fbf9 0%, #eaf6f3 55%, #e3f3ee 100%)",
      }}
    >
      {/* 2026-12-03 01:05 (+07): bỏ ảnh nền và ảnh slogan do AI tạo; nền sáng phẳng giống System Admin. */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <defs>
          <linearGradient id="lg-wave-a" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#a9e2d0" />
            <stop offset="1" stopColor="#d8f1e8" />
          </linearGradient>
          <linearGradient id="lg-wave-b" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#9fdcc8" />
            <stop offset="1" stopColor="#c9ece0" />
          </linearGradient>
        </defs>
        {/* 2026-12-03 01:25 (+07): sóng uốn lượn rõ hơn: biên độ lớn, nhiều lớp, thêm đường mảnh chạy theo sóng. */}
        <path d="M0 0 H640 C560 120 420 120 320 210 C220 300 260 400 140 470 C80 505 30 500 0 520 Z" fill="url(#lg-wave-a)" opacity="0.7" />
        <path d="M0 0 H430 C380 90 270 90 190 160 C110 230 120 300 0 360 Z" fill="#8fd6c0" opacity="0.45" />
        <path d="M0 130 C120 90 210 170 330 120 C450 70 520 10 640 0" fill="none" stroke="#ffffff" strokeWidth="3" opacity="0.7" />
        <path d="M0 450 C180 360 330 520 560 520 C800 520 960 360 1180 420 C1300 452 1380 520 1440 470 V900 H0 Z" fill="url(#lg-wave-b)" opacity="0.6" />
        <path d="M0 600 C200 520 380 700 640 690 C900 680 1040 520 1260 580 C1350 605 1400 650 1440 630 V900 H0 Z" fill="#a6dfcc" opacity="0.75" />
        <path d="M0 720 C240 650 420 800 700 790 C960 780 1120 680 1300 720 C1370 735 1410 760 1440 750 V900 H0 Z" fill="#8fd3bd" opacity="0.8" />
        <path d="M0 640 C200 560 380 740 640 730 C900 720 1040 560 1260 620 C1350 645 1400 690 1440 670" fill="none" stroke="#ffffff" strokeWidth="3" opacity="0.65" />
        <path d="M0 770 C240 700 420 850 700 840 C960 830 1120 730 1300 770 C1370 785 1410 810 1440 800" fill="none" stroke="#ffffff" strokeWidth="2.5" opacity="0.55" />
        <path d="M1440 90 C1340 170 1280 250 1130 270 C1260 300 1380 280 1440 230 Z" fill="#bfe8da" opacity="0.55" />
      </svg>

      <div className="relative z-10 flex min-h-dvh w-full min-w-0 flex-col">
        <div className="box-border w-full min-w-0 flex-1 overflow-x-hidden px-5 py-4 min-[960px]:flex min-[960px]:items-center min-[960px]:px-7 min-[960px]:pr-10">
          <div className="mx-auto box-border flex w-full min-w-0 max-w-full flex-col items-center justify-center gap-5 min-[960px]:grid min-[960px]:h-full min-[960px]:max-w-[1280px] min-[960px]:grid-cols-[12fr_10fr] min-[960px]:items-stretch min-[960px]:gap-3">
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
