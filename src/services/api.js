import { canUseWeb } from "../constants/roles.js";

const IS_PAGES = import.meta.env?.VITE_GITHUB_PAGES === "true";
const env = import.meta.env?.VITE_APP_ENV || "compatibility";
const strict = ["staging", "production"].includes(env);
const API_BASE_URL = (import.meta.env?.VITE_API_BASE_URL ||
  (IS_PAGES || strict ? "" : "http://localhost:5080/api")).replace(/\/+$/, "");

export let cookieMode = /^https:\/\//i.test(API_BASE_URL) ||
  (API_BASE_URL.startsWith("/") && globalThis.location?.protocol === "https:");
export const webOptions = () => cookieMode
  ? { credentials: "include", headers: { "X-CrabSense-Web": "1" } } : {};

export function useLegacySessionIfMissing(status) {
  // Only a missing endpoint on a pre-upgrade VPS can trigger compatibility.
  if (env !== "compatibility" || !cookieMode || status !== 404) return false;
  cookieMode = false;
  return true;
}
function requireApiBase() {
  if (!API_BASE_URL || !["compatibility","development","staging","production"].includes(env))
    throw new Error("Invalid API environment or missing VITE_API_BASE_URL.");
  const api = new URL(API_BASE_URL, globalThis.location?.origin || "http://localhost");
  if ((strict && (!cookieMode || api.protocol !== "https:")) ||
      !["https:", "http:"].includes(api.protocol) || api.username || api.password || api.search || api.hash)
    throw new Error("Invalid API origin. Staging and production require HTTPS.");
}

const refreshRequests = new Map();
let access = null;
let refresh = null;
let generation = 0;
// Stable across token rotation, invalidated on logout or a new login.
let sessionId = 0;
export const currentSessionId = () => sessionId;
export const accessToken = () => access;
export const clearAuthStorage = () => {
  sessionId++;
  generation++;
  access = refresh = null;
  for (const key of ["accessToken", "refreshToken", "expiresAt", "user"]) localStorage.removeItem(key);
};

export const saveAuthData = (data, rotating = false) => {
  if (!rotating) sessionId++;
  generation++;
  access = data.accessToken;
  refresh = cookieMode ? null : data.refreshToken;
  localStorage.setItem("user", JSON.stringify(data.user));
};

const redirectToLogin = () => {
  clearAuthStorage();

  if (IS_PAGES) {
    if (window.location.hash !== "#/login") {
      window.location.replace(import.meta.env.BASE_URL + "#/login");
    }
  } else if (window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
};

// Dùng fetch trực tiếp ở đây để tránh:
// fetchAPI -> refresh -> fetchAPI -> refresh -> ...
export const refreshAccessToken = async (restoring = false) => {
  requireApiBase();
  const epoch = generation;
  if (!cookieMode && !refresh) throw new Error("No session available.");
  if (refreshRequests.has(epoch)) return refreshRequests.get(epoch);
  const refreshPromise = (async () => {
    try {
      const response = await fetch(API_BASE_URL + (cookieMode ? "/auth/web/refresh" : "/auth/refresh"), {
        method: "POST",
        ...webOptions(),
        headers: { "Content-Type": "application/json", ...webOptions().headers },
        body: JSON.stringify(cookieMode ? {} : { refreshToken: refresh }),
      });

      let result = null;

      try {
        result = await response.json();
      } catch {
        result = null;
      }

      // A late response must not overwrite a later login or undo logout.
      if (generation !== epoch) {
        throw new Error("Session changed.");
      }
      if (!response.ok || !result?.success || !result?.data?.accessToken?.trim() ||
          (!cookieMode && !result.data.refreshToken?.trim())) {
        throw new Error(
          result?.message || "Session expired. Please sign in again.",
        );
      }

      if (!canUseWeb(result.data.user?.role) || result.data.user.isActive === false) {
        throw new Error("This role cannot use the Web application.");
      }
      const owner = JSON.parse(localStorage.getItem("user") || "null");
      if (!owner?.id || owner.id !== result.data.user.id) throw new Error("Session changed.");
      saveAuthData(result.data, true);

      return result.data.accessToken;
    } catch (error) {
      if (generation === epoch && !restoring) redirectToLogin();
      throw error;
    }
  })();

  refreshRequests.set(epoch, refreshPromise);
  try {
    return await refreshPromise;
  } finally {
    refreshRequests.delete(epoch);
  }
};

const fetchAPI = async (endpoint, options = {}, configOptions = {}) => {
  const { skipAuth = false, skipRefresh = false, responseType = "json", maxBytes = 0 } = configOptions;

  requireApiBase();
  const url = `${API_BASE_URL}${endpoint}`;

  const makeRequest = async (token = null) => {
    const headers = {
      "Content-Type": "application/json",
      ...options.headers,
    };

    if (!skipAuth && token) {
      headers.Authorization = `Bearer ${token}`;
    }
    // 2026-12-03 19:10 (+07): gửi tệp (FormData) thì để trình duyệt tự đặt Content-Type kèm boundary.
    if (typeof FormData !== "undefined" && options.body instanceof FormData) {
      delete headers["Content-Type"];
    }

    return fetch(url, {
      ...options,
      headers,
    });
  };

  try {
    let currentToken = accessToken();

    let response = await makeRequest(currentToken);

    // Read-only calls may fail briefly while the VPS database pool is busy.
    // Retry once; never repeat a write or a cancelled request.
    if ((options.method || "GET").toUpperCase() === "GET" &&
        responseType === "json" && response.status === 500 && !options.signal?.aborted) {
      await response.body?.cancel();
      await new Promise(resolve => setTimeout(resolve, 350));
      if (options.signal?.aborted) throw new DOMException("Aborted", "AbortError");
      response = await makeRequest(currentToken);
    }

    /*
     * Access token hết hạn:
     * 1. refresh token
     * 2. lấy access token mới
     * 3. retry request ban đầu đúng 1 lần
     */
    if (
      response.status === 401 &&
      !skipAuth && !skipRefresh &&
      endpoint !== "/auth/login" &&
      endpoint !== "/auth/refresh"
    ) {
      if (currentToken !== accessToken()) {
        throw new Error("Session changed.");
      }
      if (!cookieMode && !refresh) {
        redirectToLogin();
        throw new Error("Session expired.");
      }
      currentToken = await refreshAccessToken();
      if (currentToken !== accessToken()) {
        throw new Error("Session changed.");
      }
      response = await makeRequest(currentToken);
    }

    if (response.ok && (responseType === "blob" || responseType === "csv" || responseType === "image")) {
      const type = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (responseType === "csv" ? type !== "text/csv" : responseType === "image" ? !["image/jpeg","image/png"].includes(type) : (!type.startsWith("video/") && type !== "application/octet-stream")) {
        await response.body?.cancel();
        throw new Error("API không trả nội dung tải xuống hợp lệ.");
      }
      const length = Number(response.headers.get("content-length") || 0);
      if (maxBytes && length > maxBytes) {
        await response.body?.cancel();
        throw new Error("Tệp vượt giới hạn tải trên trình duyệt.");
      }
      if (!response.body) throw new Error("Trình duyệt không hỗ trợ đọc tệp.");
      const reader = response.body.getReader();
      const chunks = [];
      let received = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          received += value.byteLength;
          if (maxBytes && received > maxBytes) {
            await reader.cancel();
            throw new Error("Tệp vượt giới hạn tải trên trình duyệt.");
          }
          chunks.push(value);
        }
      } finally { reader.releaseLock(); }
      if (!received || (length > 0 && received !== length)) throw new Error("Nội dung tệp chưa đầy đủ.");
      return new Blob(chunks, { type });
    }

    let result = null;

    try {
      result = await response.json();
    } catch {
      result = null;
    }

    if (!response.ok) {
      const message =
        result?.message ||
        result?.title ||
        `Request failed with status ${response.status}`;

      // Retry rồi mà vẫn 401
      if (response.status === 401 && !skipAuth && currentToken === accessToken()) {
        redirectToLogin();
      }

      const error = new Error(message);
      error.status = response.status;
      error.detail = result?.detail || result?.message;
      throw error;
    }

    return result;
  } catch (error) {
    // React cancels pending reads when a view changes or an effect restarts.
    const cancelled = options.signal?.aborted && error.name === "AbortError";
    if (import.meta.env?.DEV && !cancelled) console.error("API request failed", error.status ?? "network");
    throw error;
  }
};

// Dedicated scoped read: pinned bearer, no refresh/retry/redirect/cache.
export async function fetchQualifiedAreaLive(area,token,signal) {
  requireApiBase();
  const response=await fetch(API_BASE_URL+"/iot/live?"+new URLSearchParams({farmingAreaId:area}),{
    method:"GET",signal,cache:"no-store",redirect:"error",credentials:"omit",
    headers:{Authorization:"Bearer "+token,Accept:"application/json"},
  });
  if(response.status!==200)throw new Error("Không xác minh được dữ liệu nước.");
  const body=await response.json();
  if(body?.success!==true||!Array.isArray(body.data))throw new Error("Invalid scoped live envelope");
  return body.data;
}

// Giữ compatibility với Monitoring.jsx hiện tại
export const waterQualityAPI = {
  getLatestData: () => fetchAPI("/water-quality/latest"),

  getHistoricalData: (startDate, endDate) =>
    fetchAPI(`/water-quality/history?start=${startDate}&end=${endDate}`),

  getParameterData: (parameter) =>
    fetchAPI(`/water-quality/parameter/${parameter}`),
};

export default fetchAPI;
