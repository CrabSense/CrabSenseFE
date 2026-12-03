import { canUseWeb } from "../constants/roles";

const IS_PAGES = import.meta.env.VITE_GITHUB_PAGES === "true";
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || (IS_PAGES ? "" : "http://localhost:5080/api")).replace(/\/+$/, "");

function requireApiBase() {
  if (!API_BASE_URL) {
    throw new Error("Backend API is not configured. Set VITE_API_BASE_URL in GitHub Actions and redeploy.");
  }
}

let refreshPromise = null;

const clearAuthStorage = () => {
  localStorage.removeItem("accessToken");
  localStorage.removeItem("refreshToken");
  localStorage.removeItem("expiresAt");
  localStorage.removeItem("user");
};

const saveAuthData = (data) => {
  if (!data) return;

  if (data.accessToken) {
    localStorage.setItem("accessToken", data.accessToken);
  }

  if (data.refreshToken) {
    localStorage.setItem("refreshToken", data.refreshToken);
  }

  if (data.expiresAt) {
    localStorage.setItem("expiresAt", data.expiresAt);
  }

  if (data.user) {
    localStorage.setItem("user", JSON.stringify(data.user));
  }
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
export const refreshAccessToken = async () => {
  requireApiBase();
  const refreshToken = localStorage.getItem("refreshToken");

  if (!refreshToken) {
    throw new Error("No refresh token available.");
  }

  // Nếu nhiều API cùng lúc đều bị 401,
  // chỉ gửi 1 refresh request.
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          refreshToken,
        }),
      });

      let result = null;

      try {
        result = await response.json();
      } catch {
        result = null;
      }

      if (!response.ok || !result?.success || !result?.data?.accessToken) {
        throw new Error(
          result?.message || "Session expired. Please sign in again.",
        );
      }

      if (!canUseWeb(result.data.user?.role)) {
        redirectToLogin();
        throw new Error("This role cannot use the Web application.");
      }
      saveAuthData(result.data);

      return result.data.accessToken;
    } catch (error) {
      clearAuthStorage();
      throw error;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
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
    const currentToken = localStorage.getItem("accessToken");

    let response = await makeRequest(currentToken);

    /*
     * Access token hết hạn:
     * 1. refresh token
     * 2. lấy access token mới
     * 3. retry request ban đầu đúng 1 lần
     */
    if (
      response.status === 401 &&
      !skipRefresh &&
      endpoint !== "/auth/login" &&
      endpoint !== "/auth/refresh"
    ) {
      try {
        const newAccessToken = await refreshAccessToken();

        response = await makeRequest(newAccessToken);
      } catch (refreshError) {
        redirectToLogin();
        throw refreshError;
      }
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
      if (response.status === 401) {
        redirectToLogin();
      }

      const error = new Error(message);
      error.status = response.status;
      throw error;
    }

    return result;
  } catch (error) {
    console.error(`API request failed: ${endpoint}`, error);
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
