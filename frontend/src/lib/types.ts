// Response shapes of the FastAPI backend (see backend/app/schemas/models.py).

export interface Link {
  code: string;
  long_url: string;
  title?: string | null;
  owner_id: string;
  disabled: boolean;
  created_at: string;
  click_count: number;
  last_clicked_at?: string | null;
}

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

export interface CountItem {
  label: string;
  count: number;
}

export interface LinkStats {
  link: Link;
  days: number;
  totals: { clicks: number; uniques: number; bots: number };
  timeseries: { date: string; clicks: number; uniques: number }[];
  countries: CountItem[];
  referrers: CountItem[];
  devices: CountItem[];
  browsers: CountItem[];
  os: CountItem[];
  recent_clicks: {
    ts: string;
    country: string;
    city: string;
    referrer: string;
    device: string;
    browser: string;
    os: string;
  }[];
}

export type Role = "user" | "admin";
export type UserStatus = "active" | "banned";

export interface User {
  id: string;
  email?: string | null;
  name?: string | null;
  image?: string | null;
  role: Role;
  status: UserStatus;
  created_at: string;
  last_login_at?: string | null;
}

export interface Overview {
  days: number;
  totals: { users: number; links: number };
  window: { clicks: number; links_created: number; users_created: number };
  timeseries: { date: string; clicks: number; links_created: number; users_created: number }[];
}

/** Result of a server action: either data or a message the UI can display. */
export type ActionResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
