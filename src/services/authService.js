import { canUseWeb } from "../constants/roles.js";
import fetchAPI, { currentSessionId, refreshAccessToken, accessToken, cookieMode, webOptions, useLegacySessionIfMissing, saveAuthData, clearAuthStorage } from "./api.js";

function captureSession() {
  const id = currentSessionId();
  const owner = authService.getStoredUser()?.id;
  return () => !!owner && id === currentSessionId() && authService.getStoredUser()?.id === owner;
}

function storeProfile(isCurrent, user) {
  if (!isCurrent()) throw new Error("Session changed.");
  const owner = authService.getStoredUser();
  if (user?.id !== owner.id || user.role !== owner.role || !canUseWeb(user.role) || user.isActive === false) {
    clearAuthStorage();
    throw new Error("Invalid account or access revoked.");
  }
  localStorage.setItem("user", JSON.stringify(user));
  return user;
}

const authService = {
  login: async (username, password) => {
    if (!username?.trim() || !password?.trim()) throw new Error("Credentials required.");
    const signIn = () => fetchAPI(
      cookieMode ? "/auth/web/login" : "/auth/login",
      {
        ...webOptions(),
        method: "POST",
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      },
      {
        skipAuth: true,
        skipRefresh: true,
      },
    );

    const response = await signIn().catch(error => {
      if (!useLegacySessionIfMissing(error.status)) throw error;
      return signIn();
    });
    if (!response?.success || !response?.data) {
      throw new Error(response?.message || "Login failed.");
    }

    const { accessToken, refreshToken, user } = response.data;

    if (!accessToken?.trim() || (!cookieMode && !refreshToken?.trim()) || !user?.id || user.isActive === false) {
      authService.clearAuth();
      throw new Error("Invalid login response.");
    }
    if (!canUseWeb(user?.role)) {
      authService.clearAuth();
      throw new Error("Web is only available to System Admin and Farm Admin.");
    }

    saveAuthData(response.data);
    return response.data;
  },

  getCurrentUser: async () => {
    const isCurrent = captureSession();
    const response = await fetchAPI("/auth/me");

    if (!response?.success) {
      throw new Error(response?.message || "Unable to get current user.");
    }

    return storeProfile(isCurrent, response.data);
  },

  getAvatar: () => fetchAPI("/auth/me/avatar", { cache: "no-store" },
    { responseType: "image", maxBytes: 1024 * 1024 }),

  uploadAvatar: async file => {
    const isCurrent = captureSession();
    const body = new FormData();
    body.append("file", file);
    const result = await fetchAPI("/auth/me/avatar", { method: "POST", body });
    if (!result?.success) {
      throw new Error("Unable to update the profile photo.");
    }
    return storeProfile(isCurrent, result.data);
  },

  updateProfile: async ({ fullName, email, phone }) => {
    const isCurrent = captureSession();
    const response = await fetchAPI("/auth/me", {
      method: "PUT",
      body: JSON.stringify({ fullName, email, phone }),
    });
    if (!response?.success || !response.data?.id) {
      throw new Error(response?.message || "Unable to update profile.");
    }
    return storeProfile(isCurrent, response.data);
  },

  changePassword: async (currentPassword, newPassword) => {
    const isCurrent = captureSession();
    const response = await fetchAPI("/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!response?.success) throw new Error(response?.message || "Password change failed.");
    if (!isCurrent()) throw new Error("Session changed.");
    authService.clearAuth();
  },

  refreshSession: async () => {
    return refreshAccessToken();
  },

  logout: async () => {
    const id = currentSessionId();
    try {
      await fetchAPI(cookieMode ? "/auth/web/logout" : "/auth/logout", {
        ...webOptions(),
        method: "POST",
      });
    } finally {
      if (id === currentSessionId()) authService.clearAuth();
    }
  },

  clearAuth: clearAuthStorage,

  restore: async () => {
    // Drop plaintext credentials left by earlier versions.
    for (const key of ["accessToken", "refreshToken", "expiresAt"]) localStorage.removeItem(key);
    if (cookieMode && authService.getStoredUser()) {
      try { await refreshAccessToken(true); } catch { clearAuthStorage(); }
    } else {
      clearAuthStorage();
    }
  },

  getStoredUser: () => {
    const user = localStorage.getItem("user");

    if (!user) {
      return null;
    }

    try {
      const parsed = JSON.parse(user);
      if (!canUseWeb(parsed?.role) || parsed.isActive === false) {
        authService.clearAuth();
        return null;
      }
      return parsed;
    } catch {
      authService.clearAuth();
      return null;
    }
  },

  getAccessToken: accessToken,
  isAuthenticated: () => Boolean(accessToken()),
};

export default authService;
