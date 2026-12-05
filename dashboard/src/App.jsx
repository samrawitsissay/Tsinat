
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Shield,
  LayoutDashboard,
  AlertTriangle,
  FileText,
  ChartNoAxesCombined,
  Settings,
  Search,
  Menu,
  ShieldCheck,
  ChevronRight,
  Filter,
  Eye,
  LockKeyhole,
  MessageSquareWarning,
  CheckCircle2,
  X,
  LogOut,
  Phone,
  RefreshCw,
  Inbox,
} from "lucide-react";
import Auth from "./components/Auth";
import { supabase } from "./lib/supabase";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const navigation = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Cases", icon: AlertTriangle },
  { name: "Evidence", icon: FileText },
  { name: "Analytics", icon: ChartNoAxesCombined },
  { name: "Settings", icon: Settings },
];

const CATEGORY_LABELS = {
  harassment: "Harassment",
  threat: "Threat of violence",
  sextortion: "Sextortion",
  stalking: "Stalking",
  doxxing: "Doxxing",
  gendered_hate: "Gender-based hate",
  impersonation: "Impersonation / scam",
};

const SEVERITY = {
  high: "High",
  concerning: "Medium",
  none: "Low",
};

const STATUSES = {
  new: "New",
  in_review: "In review",
  escalated: "Escalated to platform",
  referred: "Referred to partner",
  closed: "Closed",
};

const CONTACT_LABELS = {
  phone: "Phone / SMS",
  telegram: "Telegram",
  whatsapp: "WhatsApp",
  email: "Email",
};

const fmtDate = (iso) =>
  iso
    ? new Date(iso).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "";

const catLabel = (id) => CATEGORY_LABELS[id] ?? id;

// ---------------------------------------------------------------------------
// Supabase data
// ---------------------------------------------------------------------------

async function fetchCases(userId) {
  const staff = await supabase
    .from("staff")
    .select("user_id")
    .eq("user_id", userId)
    .maybeSingle();

  if (staff.error) {
    return {
      isStaff: false,
      cases: [],
      error: staff.error.message,
    };
  }

  if (!staff.data) {
    return {
      isStaff: false,
      cases: [],
      error: "",
    };
  }

  const { data, error } = await supabase
    .from("cases")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(1000);

  return {
    isStaff: true,
    cases: data ?? [],
    error: error?.message ?? "",
  };
}

function useCases(session) {
  const userId = session.user.id;

  const [state, setState] = useState({
    loading: true,
    isStaff: null,
    cases: [],
    error: "",
  });

  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true }));

    const result = await fetchCases(userId);

    setState({
      loading: false,
      ...result,
    });
  }, [userId]);

  useEffect(() => {
    let alive = true;

    async function load() {
      const result = await fetchCases(userId);

      if (alive) {
        setState({
          loading: false,
          ...result,
        });
      }
    }

    load();

    return () => {
      alive = false;
    };
  }, [userId]);

  const update = useCallback(async (id, patch) => {
    const { error } = await supabase
      .from("cases")
      .update(patch)
      .eq("id", id);

    if (error) {
      return error.message;
    }

    setState((current) => ({
      ...current,
      cases: current.cases.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      ),
    }));

    return null;
  }, []);

  return {
    ...state,
    reload,
    update,
  };
}

// ---------------------------------------------------------------------------
// Data calculations
// ---------------------------------------------------------------------------

function lastDays(cases, days = 7) {
  const output = [];

  for (let i = days - 1; i >= 0; i--) {
    const date = new Date();
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - i);

    const nextDate = new Date(date);
    nextDate.setDate(date.getDate() + 1);

    output.push({
      day:
        days > 7
          ? date.toLocaleDateString(undefined, {
              month: "short",
              day: "numeric",
            })
          : date.toLocaleDateString(undefined, {
              weekday: "short",
            }),
      cases: cases.filter((item) => {
        const created = new Date(item.created_at);
        return created >= date && created < nextDate;
      }).length,
    });
  }

  return output;
}

function categoryShares(cases) {
  const counts = {};

  for (const item of cases) {
    for (const id of item.categories ?? []) {
      counts[id] = (counts[id] ?? 0) + 1;
    }
  }

  const total =
    Object.values(counts).reduce((a, b) => a + b, 0) || 1;

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([id, count]) => [
      catLabel(id),
      Math.round((count / total) * 100),
      count,
    ]);
}

// ---------------------------------------------------------------------------
// Small components
// ---------------------------------------------------------------------------

function StatCard({ title, value, note, icon: Icon, color }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{title}</p>

        <div className={`rounded-xl p-2.5 ${color}`}>
          <Icon size={19} />
        </div>
      </div>

      <h3 className="mt-4 text-3xl font-bold tracking-tight">
        {value}
      </h3>

      <p className="mt-2 text-xs text-gray-400">{note}</p>
    </div>
  );
}

function SeverityBadge({ level }) {
  const styles = {
    high: "bg-red-50 text-red-700",
    concerning: "bg-amber-50 text-amber-700",
    none: "bg-blue-50 text-blue-700",
  };

  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
        styles[level] ?? "bg-gray-100 text-gray-600"
      }`}
    >
      {SEVERITY[level] ?? level ?? "Unknown"}
    </span>
  );
}

function StatusBadge({ status }) {
  const styles = {
    new: "bg-red-50 text-red-700",
    in_review: "bg-blue-50 text-blue-700",
    escalated: "bg-purple-50 text-purple-700",
    referred: "bg-amber-50 text-amber-700",
    closed: "bg-violet-50 text-violet-700",
  };

  return (
    <span
      className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${
        styles[status] ?? "bg-gray-100 text-gray-600"
      }`}
    >
      {STATUSES[status] ?? status ?? "Unknown"}
    </span>
  );
}

function Empty({ icon: Icon = Inbox, title, children }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
        <Icon size={26} />
      </div>

      <h3 className="font-semibold">{title}</h3>

      <div className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
        {children}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sidebar
// ---------------------------------------------------------------------------

function Sidebar({
  page,
  setPage,
  mobileOpen,
  setMobileOpen,
  newCount,
  email,
}) {
  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-gray-100 bg-white transition-transform lg:translate-x-0 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-20 items-center gap-3 border-b border-gray-100 px-6">
          <div className="rounded-xl bg-violet-600 p-2 text-white">
            <Shield size={22} />
          </div>

          <div>
            <h1 className="text-lg font-bold tracking-tight">
              SafeHer
            </h1>
            <p className="text-xs text-gray-400">
              Tsinat support team
            </p>
          </div>
        </div>

        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Workspace
          </p>

          <nav className="space-y-1">
            {navigation.map(({ name, icon: Icon }) => (
              <button
                key={name}
                onClick={() => {
                  setPage(name);
                  setMobileOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                  page === name
                    ? "bg-violet-50 text-violet-700"
                    : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"
                }`}
              >
                <Icon size={19} />

                {name}

                {name === "Cases" && newCount > 0 && (
                  <span className="ml-auto rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700">
                    {newCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto p-4">
          <div className="rounded-2xl bg-violet-50 p-4">
            <div className="mb-2 flex items-center gap-2 text-violet-800">
              <ShieldCheck size={18} />
              <span className="text-sm font-semibold">
                Handle with care
              </span>
            </div>

            <p className="text-xs leading-5 text-violet-800/70">
              Cases contain survivors' messages and contact details.
              Only contact someone the way they asked, and never share
              a case outside the team without their consent.
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3 border-t border-gray-100 pt-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-sm font-bold text-gray-600">
              {(email ?? "?")[0].toUpperCase()}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">
                {email}
              </p>
              <p className="text-xs text-gray-400">Staff account</p>
            </div>

            <button
              onClick={() => supabase.auth.signOut()}
              className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-gray-700"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

// ---------------------------------------------------------------------------
// Overview
// ---------------------------------------------------------------------------

function Overview({ cases, setPage, openCase }) {
  const high = cases.filter((item) => item.level === "high").length;
  const waiting = cases.filter((item) => item.status === "new").length;

  const wantContact = cases.filter(
    (item) =>
      item.status !== "closed" &&
      item.contact_method &&
      item.contact_method !== "none"
  ).length;

  const closed = cases.filter(
    (item) => item.status === "closed"
  ).length;

  const shares = categoryShares(cases).slice(0, 6);

  const colors = [
    "bg-red-500",
    "bg-orange-500",
    "bg-purple-500",
    "bg-blue-500",
    "bg-pink-500",
    "bg-gray-400",
  ];

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-gray-500">
          {new Date().toLocaleDateString(undefined, {
            dateStyle: "full",
          })}
        </p>

        <h2 className="mt-1 text-2xl font-bold tracking-tight">
          Cases overview
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Cases women chose to send from SafeHer for help.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Waiting for review"
          value={waiting}
          note="Status: New"
          icon={MessageSquareWarning}
          color="bg-red-50 text-red-600"
        />

        <StatCard
          title="High concern"
          value={high}
          note="All time"
          icon={AlertTriangle}
          color="bg-orange-50 text-orange-600"
        />

        <StatCard
          title="Asked to be contacted"
          value={wantContact}
          note="Open cases with contact details"
          icon={Phone}
          color="bg-violet-50 text-violet-600"
        />

        <StatCard
          title="Closed"
          value={closed}
          note={`Of ${cases.length} cases`}
          icon={CheckCircle2}
          color="bg-purple-50 text-purple-600"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 xl:col-span-2">
          <h3 className="font-semibold">New cases</h3>
          <p className="mt-1 text-xs text-gray-400">
            Last 7 days
          </p>

          <div className="mt-6 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={lastDays(cases)}>
                <defs>
                  <linearGradient
                    id="caseFill"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop
                      offset="0%"
                      stopColor="#7c3aed"
                      stopOpacity={0.2}
                    />
                    <stop
                      offset="100%"
                      stopColor="#7c3aed"
                      stopOpacity={0}
                    />
                  </linearGradient>
                </defs>

                <CartesianGrid
                  stroke="#f0f0f0"
                  strokeDasharray="4 4"
                  vertical={false}
                />

                <XAxis
                  dataKey="day"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#9ca3af", fontSize: 12 }}
                />

                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#9ca3af", fontSize: 12 }}
                />

                <Tooltip />

                <Area
                  type="monotone"
                  dataKey="cases"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  fill="url(#caseFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5">
          <h3 className="font-semibold">Types of abuse</h3>
          <p className="mt-1 text-xs text-gray-400">
            Share of categories across all cases
          </p>

          {shares.length === 0 ? (
            <p className="mt-6 text-sm text-gray-400">
              No cases yet.
            </p>
          ) : (
            <div className="mt-6 space-y-5">
              {shares.map(([name, percent, count], index) => (
                <div key={name}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-gray-600">{name}</span>

                    <span className="font-semibold">
                      {percent}%
                      <span className="font-normal text-gray-400">
                        {" "}({count})
                      </span>
                    </span>
                  </div>

                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={`h-full rounded-full ${colors[index]}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <CaseTable
        cases={cases.slice(0, 5)}
        compact
        onViewAll={() => setPage("Cases")}
        openCase={openCase}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Case table
// ---------------------------------------------------------------------------

function CaseTable({
  cases,
  compact = false,
  onViewAll,
  openCase,
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 p-5">
        <div>
          <h3 className="font-semibold">
            {compact ? "Latest cases" : "Cases"}
          </h3>

          <p className="mt-1 text-xs text-gray-400">
            Click a case to open it
          </p>
        </div>

        {compact && (
          <button
            onClick={onViewAll}
            className="flex items-center gap-1 text-sm font-medium text-violet-700 hover:text-violet-800"
          >
            View all <ChevronRight size={16} />
          </button>
        )}
      </div>

      {cases.length === 0 ? (
        <p className="p-6 text-sm text-gray-400">
          No cases to show.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
              <tr>
                <th className="px-5 py-3 font-medium">Case</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium">Platform</th>
                <th className="px-5 py-3 font-medium">Severity</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Received</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-100">
              {cases.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => openCase(item.id)}
                  className="cursor-pointer hover:bg-gray-50/70"
                >
                  <td className="max-w-xs px-5 py-4">
                    <p className="font-medium text-gray-800">
                      {item.reference}
                    </p>

                    <p className="mt-1 truncate text-xs text-gray-400">
                      {item.message
                        ? "Message shared by survivor"
                        : "(message not shared)"}
                    </p>
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    {(item.categories ?? []).map(catLabel).join(", ") || "—"}
                  </td>

                  <td className="px-5 py-4 text-gray-600">
                    {item.platform ?? "—"}
                  </td>

                  <td className="px-5 py-4">
                    <SeverityBadge level={item.level} />
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={item.status} />
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
                    {fmtDate(item.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Cases page
// ---------------------------------------------------------------------------

function CasesPage({ cases, openCase }) {
  const [status, setStatus] = useState("open");
  const [severity, setSeverity] = useState("All");
  const [search, setSearch] = useState("");

  const filtered = cases.filter((item) => {
    if (status === "open" && item.status === "closed") {
      return false;
    }

    if (
      status !== "open" &&
      status !== "all" &&
      item.status !== status
    ) {
      return false;
    }

    if (
      severity !== "All" &&
      SEVERITY[item.level] !== severity
    ) {
      return false;
    }

    const searchable = [
      item.reference,
      item.message,
      item.sender,
      item.platform,
      ...(item.categories ?? []).map(catLabel),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchable.includes(search.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Cases</h2>

        <p className="mt-1 text-sm text-gray-500">
          Review cases, contact survivors who asked for it, and
          escalate to platforms or partners.
        </p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 lg:flex-row">
        <div className="relative flex-1">
          <Search
            size={17}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by reference, message, account or platform…"
            className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-violet-500"
          />
        </div>

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
          aria-label="Status"
        >
          <option value="open">All open cases</option>
          <option value="all">All cases</option>

          {Object.entries(STATUSES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <div className="flex flex-wrap items-center gap-2">
          <Filter size={17} className="text-gray-400" />

          {["All", "High", "Medium", "Low"].map((item) => (
            <button
              key={item}
              onClick={() => setSeverity(item)}
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                severity === item
                  ? "bg-violet-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <CaseTable cases={filtered} openCase={openCase} />

      <p className="text-xs text-gray-400">
        {filtered.length} of {cases.length} cases shown.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Case details
// ---------------------------------------------------------------------------

function Field({ label, children }) {
  if (children == null || children === "") {
    return null;
  }

  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
        {label}
      </p>

      <div className="mt-1 text-sm text-gray-800">
        {children}
      </div>
    </div>
  );
}

function CaseDrawer({ c, onClose, update }) {
  const [status, setStatus] = useState(c.status);
  const [notes, setNotes] = useState(c.staff_notes ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const handleKey = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKey);

    return () => {
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  async function save() {
    setSaving(true);
    setMsg("");

    const error = await update(c.id, {
      status,
      staff_notes: notes.trim() || null,
    });

    setSaving(false);

    setMsg(error ? `Couldn't save: ${error}` : "Saved.");
  }

  const contact =
    c.contact_method && c.contact_method !== "none";

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/30"
      onClick={onClose}
    >
      <aside
        className="h-full w-full max-w-xl overflow-y-auto bg-white shadow-xl"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-label={`Case ${c.reference}`}
      >
        <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
          <div>
            <p className="text-xs text-gray-400">Case</p>
            <h3 className="text-lg font-bold tracking-wide">
              {c.reference}
            </h3>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge level={c.level} />
            <StatusBadge status={c.status} />

            {(c.categories ?? []).map((id) => (
              <span
                key={id}
                className="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-medium text-violet-700"
              >
                {catLabel(id)}
              </span>
            ))}
          </div>

          <Field label="Message">
            {c.message ? (
              <blockquote className="whitespace-pre-wrap rounded-r-lg border-l-4 border-red-400 bg-red-50/40 px-3 py-2">
                {c.message}
              </blockquote>
            ) : (
              <span className="text-gray-400">
                She chose not to share the message text.
              </span>
            )}
          </Field>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Platform">{c.platform}</Field>
            <Field label="Account that sent it">{c.sender}</Field>
            <Field label="Seen">{fmtDate(c.detected_at)}</Field>
            <Field label="Received by Tsinat">
              {fmtDate(c.created_at)}
            </Field>
          </div>

          <Field label="Link">
            {c.site_url && (
              <a
                href={c.site_url}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all text-violet-700 underline"
              >
                {c.site_url}
              </a>
            )}
          </Field>

          <Field label="Why SafeHer flagged it">
            {c.explanation}
          </Field>

          <div
            className={`rounded-xl p-4 ${
              contact ? "bg-violet-50" : "bg-gray-50"
            }`}
          >
            <p className="mb-2 flex items-center gap-2 text-sm font-semibold">
              <Phone size={16} />
              Contact
            </p>

            {contact ? (
              <div className="space-y-1 text-sm">
                <p>
                  <b>{CONTACT_LABELS[c.contact_method]}:</b>{" "}
                  {c.contact_value}
                </p>

                <p
                  className={
                    c.safe_to_call
                      ? "text-green-700"
                      : "font-semibold text-red-700"
                  }
                >
                  {c.safe_to_call
                    ? "Safe to call or leave a message."
                    : "Not confirmed safe to call. Message first, don't leave voicemails."}
                </p>

                {c.best_time && <p>Best time: {c.best_time}</p>}

                {c.preferred_language && (
                  <p>Language: {c.preferred_language}</p>
                )}
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                She asked not to be contacted.
                {c.preferred_language
                  ? ` Language: ${c.preferred_language}.`
                  : ""}
              </p>
            )}
          </div>

          <Field label="Her note">
            {c.user_note && (
              <p className="whitespace-pre-wrap">{c.user_note}</p>
            )}
          </Field>

          <div className="space-y-3 border-t border-gray-100 pt-5">
            <label
              className="block text-sm font-semibold"
              htmlFor="case-status"
            >
              Status
            </label>

            <select
              id="case-status"
              value={status}
              onChange={(event) => setStatus(event.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm"
            >
              {Object.entries(STATUSES).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>

            <label
              className="block text-sm font-semibold"
              htmlFor="case-notes"
            >
              Staff notes{" "}
              <span className="font-normal text-gray-400">
                (only visible to staff)
              </span>
            </label>

            <textarea
              id="case-notes"
              rows={5}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-violet-500"
              placeholder="Add internal case notes..."
            />

            <div className="flex items-center gap-3">
              <button
                onClick={save}
                disabled={saving}
                className="rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700 disabled:opacity-60"
              >
                {saving ? "Saving…" : "Save"}
              </button>

              {msg && (
                <span className="text-sm text-gray-500">
                  {msg}
                </span>
              )}
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Evidence
// ---------------------------------------------------------------------------

function EvidencePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Evidence</h2>

        <p className="mt-1 text-sm text-gray-500">
          Evidence stays on each woman's own device.
        </p>
      </div>

      <Empty
        icon={LockKeyhole}
        title="Evidence is kept by the survivor"
      >
        SafeHer saves evidence only on her own device. If she wants
        to share it, she can export the PDF from SafeHer settings
        and send it to you, or bring it to the police or a lawyer.
      </Empty>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

function AnalyticsPage({ cases }) {
  const byPlatform = {};

  for (const item of cases) {
    const platform = item.platform ?? "Unknown";

    byPlatform[platform] = (byPlatform[platform] ?? 0) + 1;
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Analytics</h2>

        <p className="mt-1 text-sm text-gray-500">
          Patterns across cases. Useful evidence for platform
          partnership applications and advocacy.
        </p>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5">
        <h3 className="font-semibold">
          Cases in the last 30 days
        </h3>

        <div className="mt-6 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={lastDays(cases, 30)}>
              <CartesianGrid
                stroke="#f0f0f0"
                strokeDasharray="4 4"
                vertical={false}
              />

              <XAxis
                dataKey="day"
                axisLine={false}
                tickLine={false}
              />

              <YAxis
                allowDecimals={false}
                axisLine={false}
                tickLine={false}
              />

              <Tooltip />

              <Area
                type="monotone"
                dataKey="cases"
                stroke="#7c3aed"
                fill="#ede9fe"
                strokeWidth={3}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-gray-100 bg-white p-5">
        <h3 className="font-semibold">By platform</h3>

        <ul className="mt-4 divide-y divide-gray-100 text-sm">
          {Object.entries(byPlatform)
            .sort((a, b) => b[1] - a[1])
            .map(([platform, count]) => (
              <li
                key={platform}
                className="flex justify-between py-2"
              >
                <span>{platform}</span>
                <b>{count}</b>
              </li>
            ))}

          {cases.length === 0 && (
            <li className="py-2 text-gray-400">
              No cases yet.
            </li>
          )}
        </ul>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>

        <p className="mt-1 text-sm text-gray-500">
          How access to cases works.
        </p>
      </div>

      <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white">
        <div className="flex gap-3 p-5">
          <LockKeyhole
            className="mt-0.5 shrink-0 text-violet-600"
            size={20}
          />

          <div>
            <h3 className="font-semibold">Who can see cases</h3>

            <p className="mt-1 text-sm text-gray-500">
              Only accounts in the <code>staff</code> table.
              Signing up is not enough. An admin adds staff in
              Supabase.
            </p>
          </div>
        </div>

        <div className="flex gap-3 p-5">
          <Eye
            className="mt-0.5 shrink-0 text-violet-600"
            size={20}
          />

          <div>
            <h3 className="font-semibold">What staff can change</h3>

            <p className="mt-1 text-sm text-gray-500">
              Status and staff notes. What the survivor sent can't
              be edited, so the record stays as she sent it.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

function Dashboard({ session }) {
  const [page, setPage] = useState("Overview");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openId, setOpenId] = useState(null);

  const {
    cases,
    loading,
    error,
    isStaff,
    reload,
    update,
  } = useCases(session);

  const open = useMemo(
    () => cases.find((item) => item.id === openId) ?? null,
    [cases, openId]
  );

  const newCount = cases.filter(
    (item) => item.status === "new"
  ).length;

  let content;

  if (loading) {
    content = (
      <div className="rounded-2xl border border-gray-100 bg-white p-8 text-sm text-gray-500">
        Loading cases...
      </div>
    );
  } else if (!isStaff) {
    content = (
      <Empty
        icon={LockKeyhole}
        title="Your account isn't on the staff list yet"
      >
        You're signed in as {session.user.email}, but only Tsinat
        staff can see cases. Ask an admin to add your account to
        the Supabase <code>staff</code> table.
      </Empty>
    );
  } else if (error) {
    content = (
      <Empty title="Couldn't load cases">
        <p>{error}</p>

        <button
          onClick={reload}
          className="mt-4 rounded-lg bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
        >
          Try again
        </button>
      </Empty>
    );
  } else {
    content = {
      Overview: (
        <Overview
          cases={cases}
          setPage={setPage}
          openCase={setOpenId}
        />
      ),

      Cases: (
        <CasesPage
          cases={cases}
          openCase={setOpenId}
        />
      ),

      Evidence: <EvidencePage />,

      Analytics: <AnalyticsPage cases={cases} />,

      Settings: <SettingsPage />,
    }[page];
  }

  return (
    <div className="min-h-screen bg-[#f7f8f7]">
      <Sidebar
        page={page}
        setPage={setPage}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
        newCount={newCount}
        email={session.user.email}
      />

      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-gray-100 bg-white/90 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>

            <div>
              <p className="text-xs text-gray-400">
                SafeHer / Tsinat support
              </p>

              <p className="text-sm font-semibold">{page}</p>
            </div>
          </div>

          <button
            onClick={reload}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-gray-100 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            <RefreshCw
              size={16}
              className={loading ? "animate-spin" : ""}
            />
            Refresh
          </button>
        </header>

        <main className="mx-auto max-w-[1500px] p-5 sm:p-8">
          {content}
        </main>

        <footer className="px-8 pb-7 text-center text-xs text-gray-400">
          SafeHer by Tsinat · Confidential: survivor information
        </footer>
      </div>

      {open && (
        <CaseDrawer
          key={open.id}
          c={open}
          onClose={() => setOpenId(null)}
          update={update}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// App authentication
// ---------------------------------------------------------------------------

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (error) {
        console.error("Could not get session:", error.message);
      }

      if (alive) {
        setSession(data?.session ?? null);
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession);
      setLoading(false);
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F5FC]">
        <p className="text-sm text-gray-500">
          Loading SafeHer...
        </p>
      </div>
    );
  }

  return session ? (
    <Dashboard session={session} />
  ) : (
    <Auth />
  );
}
