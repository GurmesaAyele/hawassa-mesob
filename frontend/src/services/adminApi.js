import { API_CONFIG } from "../config/api";

const API_BASE_URL = API_CONFIG.BASE_URL;
const API_ROOT = `${API_BASE_URL}/api`;

export const ADMIN_TOKEN_KEY = "mesob_admin_token";

export function getAdminToken() {
  try {
    return localStorage.getItem(ADMIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAdminToken(token) {
  try {
    if (token) {
      localStorage.setItem(ADMIN_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
    }
  } catch {
    // Ignore storage quota or access errors
  }
}

export function assetUrl(path) {
  if (!path) return "";
  return /^https?:\/\//i.test(path) ? path : `${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

async function request(path, options = {}, { dispatchUnauthorized = true } = {}) {
  let response;

  try {
    const isFormData = options.body instanceof FormData;
    const token = getAdminToken();
    const headers = {
      ...(options.body && !isFormData ? { "Content-Type": "application/json" } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    };

    response = await fetch(`${API_ROOT}${path}`, {
      ...options,
      credentials: "include",
      headers,
    });
  } catch {
    throw new Error(`Cannot connect to the API at ${API_ROOT}. Check that the backend is running.`);
  }

  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(payload?.error || payload?.message || `Request failed (${response.status}).`);
    error.status = response.status;
    if (response.status === 401 && !["/auth/login"].includes(path)) {
      setAdminToken(null);
    }
    if (dispatchUnauthorized && response.status === 401 && !["/auth/login", "/auth/me", "/auth/logout"].includes(path)) {
      window.dispatchEvent(new Event("admin:unauthorized"));
    }
    throw error;
  }

  return payload;
}

async function list(path, requestPolicy) {
  const result = await request(`${path}?raw=true&includeInactive=true&limit=50`, {}, requestPolicy);
  if (!Array.isArray(result?.data)) {
    throw new Error("The API returned an unexpected list response.");
  }
  return result.data;
}

export const adminApi = {
  login: async (credentials) => {
    const result = await request("/auth/login", {
      method: "POST",
      body: JSON.stringify(credentials),
    });
    if (result?.token) {
      setAdminToken(result.token);
    }
    return result;
  },
  me: () => request("/auth/me"),
  logout: async () => {
    try {
      return await request("/auth/logout", { method: "POST" });
    } finally {
      setAdminToken(null);
    }
  },
  institutions: () => list("/institutions"),
  services: () => list("/services"),
  messages: () => request("/contact/messages"),
  updateMessage: (id, isReviewed) => request(`/contact/messages/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify({ isReviewed }),
  }),
  siteSettings: () => request("/map"),
  updateSiteSettings: (settings) => request("/map", {
    method: "PUT",
    body: JSON.stringify(settings),
  }),
  news: () => list("/news", { dispatchUnauthorized: false }),
  announcements: () => list("/announcements", { dispatchUnauthorized: false }),
  videos: () => list("/videos", { dispatchUnauthorized: false }),
  gallery: () => list("/gallery", { dispatchUnauthorized: false }),
  createGallery: (data) => request("/gallery", {
    method: "POST",
    body: data instanceof FormData ? data : JSON.stringify(data),
  }),
  updateGallery: (id, data) => request(`/gallery/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: data instanceof FormData ? data : JSON.stringify(data),
  }),
  deleteGallery: (id) => request(`/gallery/${encodeURIComponent(id)}`, { method: "DELETE" }),
  createInstitution: (data) => request("/institutions", {
    method: "POST",
    body: data instanceof FormData ? data : JSON.stringify(data),
  }),
  updateInstitution: (id, data) => request(`/institutions/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: data instanceof FormData ? data : JSON.stringify(data),
  }),
  deactivateInstitution: (id) => request(`/institutions/${encodeURIComponent(id)}`, { method: "DELETE" }),
  deleteInstitution: (id) => request(`/institutions/${encodeURIComponent(id)}?permanent=true`, { method: "DELETE" }),
  createService: (data) => request("/services", { method: "POST", body: JSON.stringify(data) }),
  updateService: (id, data) => request(`/services/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  }),
  deactivateService: (id) => request(`/services/${encodeURIComponent(id)}`, { method: "DELETE" }),
  createNews: (data) => request("/news", { method: "POST", body: JSON.stringify(data) }),
  updateNews: (id, data) => request(`/news/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  }),
  deleteNews: (id) => request(`/news/${encodeURIComponent(id)}`, { method: "DELETE" }),
  createAnnouncement: (data) => request("/announcements", { method: "POST", body: JSON.stringify(data) }),
  updateAnnouncement: (id, data) => request(`/announcements/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  }),
  deleteAnnouncement: (id) => request(`/announcements/${encodeURIComponent(id)}`, { method: "DELETE" }),
  createVideo: (data) => request("/videos", { method: "POST", body: JSON.stringify(data) }),
  updateVideo: (id, data) => request(`/videos/${encodeURIComponent(id)}`, {
    method: "PUT",
    body: JSON.stringify(data),
  }),
  deleteVideo: (id) => request(`/videos/${encodeURIComponent(id)}`, { method: "DELETE" }),
  vipTickets: {
    list: (params = {}) => {
      const search = new URLSearchParams();
      if (params.page) search.set("page", params.page);
      if (params.limit) search.set("limit", params.limit);
      if (params.status && params.status !== "all") search.set("status", params.status);
      if (params.lifecycleStatus && params.lifecycleStatus !== "all") search.set("lifecycleStatus", params.lifecycleStatus);
      if (params.search) search.set("search", params.search);
      if (params.refOnly) search.set("refOnly", "true");
      if (params.institutionId && params.institutionId !== "all") search.set("institutionId", params.institutionId);
      const query = search.toString();
      return request(`/admin/vip-tickets${query ? `?${query}` : ""}`);
    },
    getSettings: () => request("/admin/vip-tickets/settings"),
    updateSettings: (data) => request("/admin/vip-tickets/settings", {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
    updateServiceStatus: (id, status, notes = "", serviceId = null) => {
      const endpoint = serviceId
        ? `/admin/vip-tickets/${encodeURIComponent(id)}/services/${encodeURIComponent(serviceId)}/status`
        : `/admin/vip-tickets/${encodeURIComponent(id)}/service-status`;
      return request(endpoint, {
        method: "PATCH",
        body: JSON.stringify({ status, notes }),
      });
    },
    getById: (id) => request(`/admin/vip-tickets/${encodeURIComponent(id)}`),
  },
  staff: {
    list: (params = {}) => {
      const search = new URLSearchParams();
      if (params.page) search.set("page", params.page);
      if (params.limit) search.set("limit", params.limit);
      if (params.institutionId && params.institutionId !== "all") search.set("institutionId", params.institutionId);
      if (params.search) search.set("search", params.search);
      if (params.status && params.status !== "all") search.set("status", params.status);
      const query = search.toString();
      return request(`/admin/staff${query ? `?${query}` : ""}`);
    },
    getById: (id) => request(`/admin/staff/${encodeURIComponent(id)}`),
    create: (data) => request("/admin/staff", {
      method: "POST",
      body: JSON.stringify(data),
    }),
    update: (id, data) => request(`/admin/staff/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
    delete: (id) => request(`/admin/staff/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  },
  changePassword: (data) => request("/auth/change-password", {
    method: "PUT",
    body: JSON.stringify(data),
  }),
  requestPasswordReset: (data) => request("/auth/reset-request", {
    method: "POST",
    body: JSON.stringify(data),
  }),
  resetRequests: {
    list: (params = {}) => {
      const search = new URLSearchParams();
      if (params.status && params.status !== "all") search.set("status", params.status);
      if (params.search) search.set("search", params.search);
      const query = search.toString();
      return request(`/admin/reset-requests${query ? `?${query}` : ""}`);
    },
    approve: (id, tempPassword = null) => request(`/admin/reset-requests/${encodeURIComponent(id)}/approve`, {
      method: "PATCH",
      body: JSON.stringify({ tempPassword }),
    }),
    reject: (id, rejectionReason = "") => request(`/admin/reset-requests/${encodeURIComponent(id)}/reject`, {
      method: "PATCH",
      body: JSON.stringify({ rejectionReason }),
    }),
    delete: (id) => request(`/admin/reset-requests/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),
  },
};