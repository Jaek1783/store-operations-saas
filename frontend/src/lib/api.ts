const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

export type SiteStack = "laravel" | "wordpress" | "nextjs" | "other";

export type MetricBlock = {
  score: number;
  status: string;
  issues: string[];
  data: Record<string, unknown>;
};

export type SiteMetric = {
  id: number;
  site_id: number;
  seo: MetricBlock | null;
  errors: MetricBlock | null;
  traffic: MetricBlock | null;
  overall_score: number;
  overall_status: string;
  checked_at: string;
};

export type Site = {
  id: number;
  name: string;
  url: string;
  stack: SiteStack | null;
  agent_url: string | null;
  has_api_token?: boolean;
  is_active: boolean;
  status: string;
  last_checked_at: string | null;
  latest_metric?: SiteMetric | null;
};

async function api<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}/api${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `HTTP ${res.status}`);
  }

  return res.json() as Promise<T>;
}

export function fetchSites() {
  return api<{ data: Site[] }>("/sites");
}

export function createSite(payload: {
  name: string;
  url: string;
  stack?: SiteStack;
}) {
  return api<{ data: Site; agent_credentials: SiteAgentCredentials }>("/sites", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function checkSite(id: number) {
  return api<{ data: Site; metric: SiteMetric }>(`/sites/${id}/check`, {
    method: "POST",
  });
}

export function deleteSite(id: number) {
  return api<{ message: string }>(`/sites/${id}`, { method: "DELETE" });
}

export function updateSite(id: number, payload: {
  name?: string;
  url?: string;
  stack?: SiteStack | null;
  is_active?: boolean;
}) {
  return api<{ data: Site }>(`/sites/${id}`, {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export function testSiteAgent(id: number) {
  return api<{ message: string; status: string; data?: Record<string, unknown> }>(
    `/sites/${id}/test-agent`,
    { method: "POST" }
  );
}

export type SiteAgentCredentials = {
  api_token: string;
  agent_url: string | null;
  suggested_agent_url: string | null;
  stack: SiteStack | null;
  agent_connected: boolean;
  plugin_hint: string | null;
};

export function fetchSiteAgentCredentials(id: number) {
  return api<{ data: SiteAgentCredentials }>(`/sites/${id}/agent-credentials`);
}

export function updateSiteAgentUrl(id: number, agent_url: string) {
  return api<{ data: SiteAgentCredentials }>(`/sites/${id}/agent-credentials`, {
    method: "PATCH",
    body: JSON.stringify({ agent_url }),
  });
}

export function fetchSiteConfigCredentials(id: number) {
  return api<{ data: { site_config_token: string; usage: string } }>(`/sites/${id}/site-config-credentials`);
}

export type RegisteredSiteIp = {
  id: number;
  ip_address: string;
  nickname: string;
  exclude_from_views: boolean;
  block_access: boolean;
  created_at?: string | null;
};

export type SiteAccessPolicy = {
  country_mode: "all" | "kr_only";
  show_full_ip: boolean;
  registered_ips: RegisteredSiteIp[];
  capabilities?: {
    country_restriction?: boolean;
    page_view_tracking?: boolean;
    registered_ip_policies?: boolean;
  };
};

export type SiteAccessAnalytics = {
  today_unique_views: number;
  today_total_hits: number;
  month_unique_views: number;
  month_total_hits: number;
  foreign_log_count?: number;
};

export type SiteAccessData = {
  policy: SiteAccessPolicy;
  analytics: SiteAccessAnalytics;
};

export function fetchSiteAccess(id: number) {
  return api<{ data: SiteAccessData }>(`/sites/${id}/access`);
}

export function updateSiteAccessPolicy(
  id: number,
  payload: { country_mode?: "all" | "kr_only"; show_full_ip?: boolean }
) {
  return api<{ data: SiteAccessPolicy }>(`/sites/${id}/access`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function createSiteAccessIp(
  id: number,
  payload: {
    ip_address: string;
    nickname: string;
    exclude_from_views?: boolean;
    block_access?: boolean;
  }
) {
  return api<{ data: RegisteredSiteIp }>(`/sites/${id}/access/ips`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateSiteAccessIpPolicy(
  siteId: number,
  ipId: number,
  payload: { exclude_from_views?: boolean; block_access?: boolean }
) {
  return api<{ data: RegisteredSiteIp }>(`/sites/${siteId}/access/ips/${ipId}/policy`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function deleteSiteAccessIp(siteId: number, ipId: number) {
  return api<{ ok: boolean }>(`/sites/${siteId}/access/ips/${ipId}`, {
    method: "DELETE",
  });
}

export function purgeSiteForeignIpLogs(siteId: number) {
  return api<{ ok: boolean; deleted: number }>(`/sites/${siteId}/access/foreign-ips`, {
    method: "DELETE",
  });
}

export type SiteLogItem = {
  label: string;
  value: string | string[];
  type?: "log_group" | "path" | "issue" | "client_error" | "client_error_dismissed" | "server_error";
  stack?: string | null;
  fingerprint?: string;
  title?: string;
  description?: string;
  occurred_at?: string | null;
};

export type SiteLogSection = {
  key: string;
  title: string;
  status: "ok" | "warning" | "error" | "unavailable";
  summary: string;
  items: SiteLogItem[];
};

export type SiteLogs = {
  site: {
    id: number;
    name: string;
    url: string;
    status: string;
    stack: SiteStack | null;
    last_checked_at: string | null;
  };
  agent_connected: boolean;
  sections: SiteLogSection[];
  fetched_at: string;
};

export function fetchSiteLogs(id: number, lines = 50) {
  return api<{ data: SiteLogs }>(`/sites/${id}/logs?lines=${lines}`);
}

export function dismissSiteLogItem(
  siteId: number,
  payload: {
    section: "error_logs" | "client_errors";
    fingerprint: string;
    title: string;
    description?: string | null;
    occurred_at?: string | null;
  }
) {
  return api<{ ok: boolean; data: Incident }>(`/sites/${siteId}/logs/dismiss`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

// Dashboard
export type DashboardSummary = {
  sites: { total: number; online: number; offline: number; degraded: number };
  avg_score: number | null;
  ssl_expiring: number;
  open_incidents: number;
  unread_notifications: number;
  upcoming_maintenance: number;
  contracts_expiring: number;
  recent_deployments: Deployment[];
  recent_backups: BackupRecord[];
};

export const fetchDashboard = () => api<{ data: DashboardSummary }>("/dashboard/summary");
export const fetchPing = () =>
  api<{ message: string; app: string; framework: string; time: string }>("/ping");

// Servers
export type Server = {
  id: number; name: string; host: string; type: string;
  status: string; region: string | null; notes: string | null;
};
export const fetchServers = () => api<{ data: Server[] }>("/servers");
export const createServer = (payload: Partial<Server>) =>
  api<{ data: Server }>("/servers", { method: "POST", body: JSON.stringify(payload) });
export const deleteServer = (id: number) =>
  api<{ message: string }>(`/servers/${id}`, { method: "DELETE" });

// Storage (R2)
export type StorageBucket = {
  id: number; site_id: number | null; name: string; provider: string;
  bucket_name: string; account_id: string | null; endpoint: string | null;
  public_url: string | null; notes: string | null; site?: Site | null;
};
export type StorageUsage = {
  source: string; payload_size: number | null; metadata_size: number | null;
  object_count: number | null; total_size: number | null; error: string | null;
  payload_size_human?: string; metadata_size_human?: string; total_size_human?: string;
};
export type StorageUsageSummary = {
  buckets: { bucket: StorageBucket; usage: StorageUsage }[];
  total_size: number; total_size_human: string; total_objects: number;
};

export const fetchStorageBuckets = () => api<{ data: StorageBucket[] }>("/storage-buckets");
export const fetchStorageUsageSummary = () =>
  api<{ data: StorageUsageSummary }>("/storage-buckets/usage-summary");
export const createStorageBucket = (payload: Partial<StorageBucket> & {
  access_key_id?: string; secret_access_key?: string;
}) => api<{ data: StorageBucket }>("/storage-buckets", {
  method: "POST", body: JSON.stringify(payload),
});
export const deleteStorageBucket = (id: number) =>
  api<{ message: string }>(`/storage-buckets/${id}`, { method: "DELETE" });

// Settings
export type AppSettings = Record<string, string> & {
  logo_url?: string | null;
  favicon_url?: string | null;
};

export const fetchSettings = () => api<{ data: AppSettings }>("/settings");
export const updateSettings = (settings: Record<string, string>) =>
  api<{ data: AppSettings }>("/settings", {
    method: "PUT", body: JSON.stringify({ settings }),
  });

export async function uploadBranding(files: { logo?: File; favicon?: File }) {
  const form = new FormData();
  if (files.logo) form.append("logo_image", files.logo);
  if (files.favicon) form.append("favicon", files.favicon);

  const res = await fetch(`${API_URL}/api/settings/branding`, {
    method: "POST",
    headers: { Accept: "application/json" },
    body: form,
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message ?? `HTTP ${res.status}`);
  }

  return res.json() as Promise<{ data: AppSettings }>;
}

// Shared types used by dashboard
export type Deployment = {
  id: number; site_id: number | null; version: string; environment: string;
  status: string; deployed_at: string | null; notes: string | null; site?: Site | null;
};
export type BackupRecord = {
  id: number; site_id: number | null; name: string; type: string;
  size: string | null; status: string; backed_up_at: string; site?: Site | null;
};

// Incidents
export type Incident = {
  id: number; site_id: number | null; title: string; description: string | null;
  severity: string; status: string; resolved_at: string | null;
  occurred_at: string | null; occurrence_number: number;
  site?: Site | null; created_at: string;
};
export const fetchIncidents = () => api<{ data: Incident[] }>("/incidents");
export const createIncident = (payload: Partial<Incident>) =>
  api<{ data: Incident }>("/incidents", { method: "POST", body: JSON.stringify(payload) });
export const updateIncident = (id: number, payload: Partial<Incident>) =>
  api<{ data: Incident }>(`/incidents/${id}`, { method: "PUT", body: JSON.stringify(payload) });
export const deleteIncident = (id: number) =>
  api<{ message: string }>(`/incidents/${id}`, { method: "DELETE" });

// Documents
export type Document = {
  id: number; title: string; category: string; content: string | null;
  url: string | null; version: string; created_at: string;
};
export const fetchDocuments = () => api<{ data: Document[] }>("/documents");
export const createDocument = (payload: Partial<Document>) =>
  api<{ data: Document }>("/documents", { method: "POST", body: JSON.stringify(payload) });
export const deleteDocument = (id: number) =>
  api<{ message: string }>(`/documents/${id}`, { method: "DELETE" });

// Operations
export type MaintenanceWindow = {
  id: number; title: string; description: string | null;
  starts_at: string; ends_at: string; status: string;
};
export type Runbook = { id: number; title: string; category: string; content: string; created_at: string };
export const fetchMaintenanceWindows = () => api<{ data: MaintenanceWindow[] }>("/maintenance-windows");
export const createMaintenanceWindow = (payload: Partial<MaintenanceWindow>) =>
  api<{ data: MaintenanceWindow }>("/maintenance-windows", { method: "POST", body: JSON.stringify(payload) });
export const deleteMaintenanceWindow = (id: number) =>
  api<{ message: string }>(`/maintenance-windows/${id}`, { method: "DELETE" });
export const fetchRunbooks = () => api<{ data: Runbook[] }>("/runbooks");
export const createRunbook = (payload: Partial<Runbook>) =>
  api<{ data: Runbook }>("/runbooks", { method: "POST", body: JSON.stringify(payload) });
export const deleteRunbook = (id: number) =>
  api<{ message: string }>(`/runbooks/${id}`, { method: "DELETE" });

// Costs
export type Contract = {
  id: number; name: string; vendor: string; amount: string | null; currency: string;
  starts_at: string; ends_at: string; renewal_alert_days: number; notes: string | null;
};
export const fetchContracts = () => api<{ data: Contract[] }>("/contracts");
export const createContract = (payload: Partial<Contract>) =>
  api<{ data: Contract }>("/contracts", { method: "POST", body: JSON.stringify(payload) });
export const deleteContract = (id: number) =>
  api<{ message: string }>(`/contracts/${id}`, { method: "DELETE" });

// Backups & Deployments
export const fetchBackupRecords = () => api<{ data: BackupRecord[] }>("/backup-records");
export const createBackupRecord = (payload: Partial<BackupRecord>) =>
  api<{ data: BackupRecord }>("/backup-records", { method: "POST", body: JSON.stringify(payload) });
export const deleteBackupRecord = (id: number) =>
  api<{ message: string }>(`/backup-records/${id}`, { method: "DELETE" });
export const fetchDeployments = () => api<{ data: Deployment[] }>("/deployments");
export const createDeployment = (payload: Partial<Deployment>) =>
  api<{ data: Deployment }>("/deployments", { method: "POST", body: JSON.stringify(payload) });
export const deleteDeployment = (id: number) =>
  api<{ message: string }>(`/deployments/${id}`, { method: "DELETE" });

// Users
export type AppUser = { id: number; name: string; email: string; role: string; created_at: string };
export const fetchUsers = () => api<{ data: AppUser[] }>("/users");
export const createUser = (payload: { name: string; email: string; password: string; role?: string }) =>
  api<{ data: AppUser }>("/users", { method: "POST", body: JSON.stringify(payload) });
export const deleteUser = (id: number) =>
  api<{ message: string }>(`/users/${id}`, { method: "DELETE" });

// Notifications
export type NotificationRule = {
  id: number; name: string; type: string; config: Record<string, unknown> | null; enabled: boolean;
};
export type AppNotification = {
  id: number | string; title: string; message: string; type: string;
  site_id: number | null; site?: Site | null; read_at: string | null;
  created_at: string; auto?: boolean;
};
export const fetchNotifications = () => api<{ data: AppNotification[] }>("/notifications");
export const markNotificationRead = (id: number) =>
  api<{ data: AppNotification }>(`/notifications/${id}/read`, { method: "PATCH" });
export const fetchNotificationRules = () => api<{ data: NotificationRule[] }>("/notification-rules");
export const toggleNotificationRule = (id: number, enabled: boolean) =>
  api<{ data: NotificationRule }>(`/notification-rules/${id}`, {
    method: "PUT", body: JSON.stringify({ enabled }),
  });

// PortOne
export type PortOnePaymentChannel = {
  name: string;
  code: string;
  has_channel_key: boolean;
};

export type PortOneStore = {
  id: number;
  name: string;
  store_id: string | null;
  sub_store_code: string | null;
  parent_id: number | null;
  api_base: string;
  environment: "test" | "live";
  site_id: number | null;
  is_default: boolean;
  is_main_store: boolean;
  is_sub_store: boolean;
  notes: string | null;
  has_channel_key: boolean;
  has_payment_channel_key: boolean;
  payment_channels_list: PortOnePaymentChannel[];
  payment_channels_count: number;
  has_identity_channel_key: boolean;
  has_identity_api_secret: boolean;
  has_rest_api_key: boolean;
  has_rest_api_secret: boolean;
  keys_complete: boolean;
  identity_keys_complete: boolean;
  site?: Site | null;
  parent?: PortOneStore | null;
  children?: PortOneStore[];
  created_at: string;
};

export const fetchPortOneStores = () => api<{ data: PortOneStore[] }>("/portone-stores");
export const createPortOneStore = (payload: {
  name?: string;
  store_id?: string;
  parent_id?: number;
  sub_store_code?: string;
  payment_channels?: { name: string; code: string; channel_key?: string }[];
  channel_key?: string;
  identity_channel_key?: string;
  identity_api_secret?: string;
  rest_api_key?: string;
  rest_api_secret?: string;
  api_base?: string;
  environment?: "test" | "live";
  site_id?: number | null;
  is_default?: boolean;
  notes?: string | null;
}) => api<{ data: PortOneStore }>("/portone-stores", {
  method: "POST", body: JSON.stringify(payload),
});
export const updatePortOneStore = (id: number, payload: Partial<{
  name: string;
  store_id: string;
  parent_id: number;
  sub_store_code: string;
  payment_channels: { name: string; code: string; channel_key?: string }[];
  channel_key: string;
  identity_channel_key: string;
  identity_api_secret: string;
  rest_api_key: string;
  rest_api_secret: string;
  api_base: string;
  environment: "test" | "live";
  site_id: number | null;
  is_default: boolean;
  notes: string | null;
}>) => api<{ data: PortOneStore }>(`/portone-stores/${id}`, {
  method: "PUT", body: JSON.stringify(payload),
});
export const deletePortOneStore = (id: number) =>
  api<{ message: string }>(`/portone-stores/${id}`, { method: "DELETE" });

