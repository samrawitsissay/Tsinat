import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Shield, LayoutDashboard, AlertTriangle, FileText,
  ChartNoAxesCombined, Settings, Search, Menu,
  ShieldCheck, ChevronRight, Filter, Eye, LockKeyhole,
  MessageSquareWarning, CheckCircle2, X, LogOut, Phone, RefreshCw, Inbox,
} from "lucide-react";
import Auth from "./components/Auth";
import { supabase } from "./lib/supabase";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";

// Cases come from SafeHer's "Get help from Tsinat" form (see supabase/schema.sql).
// Only accounts listed in public.staff can read them.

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
const SEVERITY = { high: "High", concerning: "Medium", none: "Low" };
const STATUSES = {
  new: "New",
  in_review: "In review",
  escalated: "Escalated to platform",
  referred: "Referred to partner",
  closed: "Closed",
};
const CONTACT_LABELS = { phone: "Phone / SMS", telegram: "Telegram", whatsapp: "WhatsApp", email: "Email" };

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");
const catLabel = (id) => CATEGORY_LABELS[id] ?? id;

// ---------------------------------------------------------------------------
// Data
// ---------------------------------------------------------------------------

async function fetchCases(userId) {
  const staff = await supabase.from("staff").select("user_id").eq("user_id", userId).maybeSingle();
  if (staff.error) return { isStaff: true, cases: [], error: staff.error.message }; // network or server problem
  if (!staff.data) return { isStaff: false, cases: [], error: "" };
  const { data, error } = await supabase.from("cases").select("*").order("created_at", { ascending: false }).limit(1000);
  return { isStaff: true, cases: data ?? [], error: error ? error.message : "" };
}

function useCases(session) {
  const [state, setState] = useState({ loading: true, isStaff: null, cases: [], error: "" });
  const userId = session.user.id;

  useEffect(() => {
    let alive = true;
    fetchCases(userId).then((r) => alive && setState({ loading: false, ...r }));
    return () => { alive = false; };
  }, [userId]);

  const reload = useCallback(() => {
    setState((s) => ({ ...s, loading: true }));
    fetchCases(userId).then((r) => setState({ loading: false, ...r }));
  }, [userId]);

  const update = useCallback(async (id, patch) => {
    const { error } = await supabase.from("cases").update(patch).eq("id", id);
    if (error) return error.message;
    setState((s) => ({ ...s, cases: s.cases.map((c) => (c.id === id ? { ...c, ...patch } : c)) }));
    return null;
  }, []);

  return { ...state, reload, update };
}

function lastDays(cases, days = 7) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - i);
    const next = new Date(d);
    next.setDate(d.getDate() + 1);
    out.push({
      day: d.toLocaleDateString(undefined, { weekday: "short" }),
      cases: cases.filter((c) => { const t = new Date(c.created_at); return t >= d && t < next; }).length,
    });
  }
  return out;
}

function categoryShares(cases) {
  const counts = {};
  for (const c of cases) for (const id of c.categories ?? []) counts[id] = (counts[id] ?? 0) + 1;
  const total = Object.values(counts).reduce((a, b) => a + b, 0) || 1;
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([id, n]) => [catLabel(id), Math.round((n / total) * 100), n]);
}

// ---------------------------------------------------------------------------
// Small components
// ---------------------------------------------------------------------------

function StatCard({ title, value, note, icon: Icon, color }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{title}</p>
        <div className={`rounded-xl p-2.5 ${color}`}><Icon size={19} /></div>
      </div>
      <h3 className="mt-4 text-3xl font-bold tracking-tight">{value}</h3>
      <p className="mt-2 text-xs text-gray-400">{note}</p>
    </div>
  );
}

function SeverityBadge({ severity }) {
  const styles = {
    High: 'bg-red-50 text-red-700',
    Medium: 'bg-amber-50 text-amber-700',
    Low: 'bg-blue-50 text-blue-700',
  }

  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${styles[severity]}`}>
      {severity}
    </span>
  )
}

function StatusBadge({ status }) {
  const styles = {
    new: "bg-red-50 text-red-700",
    in_review: "bg-blue-50 text-blue-700",
    escalated: "bg-purple-50 text-purple-700",
    referred: "bg-amber-50 text-amber-700",
    closed: "bg-violet-50 text-violet-700",
  };
  return <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${styles[status] ?? ""}`}>{STATUSES[status] ?? status}</span>;
}

function Empty({ icon: Icon = Inbox, title, children }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-purple-600"><Icon size={26} /></div>
      <h3 className="font-semibold">{title}</h3>
      <div className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

function Sidebar({ page, setPage, mobileOpen, setMobileOpen, newCount, email }) {
  return (
    <>
      {mobileOpen && (
        <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-30 bg-black/30 lg:hidden" />
      )}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-gray-100 bg-white transition-transform lg:translate-x-0 ${mobileOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-20 items-center gap-3 border-b border-gray-100 px-6">
          <div className="rounded-xl bg-violet-600 p-2 text-white"><Shield size={22} /></div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">SafeHer</h1>
            <p className="text-xs text-gray-400">Tsinat support team</p>
          </div>
        </div>
        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">Workspace</p>
          <nav className="space-y-1">
            {navigation.map(({ name, icon: Icon }) => (
              <button
                key={name}
                onClick={() => { setPage(name); setMobileOpen(false); }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${page === name ? "bg-violet-50 text-violet-700" : "text-gray-500 hover:bg-gray-50 hover:text-gray-900"}`}
              >
                <Icon size={19} />
                {name}
                {name === "Cases" && newCount > 0 && (
                  <span className="ml-auto rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700">{newCount}</span>
                )}
              </button>
            ))}
          </nav>
        </div>
        <div className="mt-auto p-4">
          <div className="rounded-2xl bg-violet-50 p-4">
            <div className="mb-2 flex items-center gap-2 text-violet-800">
              <ShieldCheck size={18} />
              <span className="text-sm font-semibold">Handle with care</span>
            </div>
            <p className="text-xs leading-5 text-violet-800/70">
              Cases contain survivors' messages and contact details. Only contact someone the way they asked, and never share a case outside the team without their consent.
            </p>
          </div>
          <div className="mt-4 flex items-center gap-3 border-t border-gray-100 pt-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-sm font-bold text-gray-600">
              {(email ?? "?")[0].toUpperCase()}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{email}</p>
              <p className="text-xs text-gray-400">Staff account</p>
            </div>
            <button onClick={() => supabase.auth.signOut()} className="rounded-lg p-2 text-gray-400 hover:bg-gray-50 hover:text-gray-700" aria-label="Sign out" title="Sign out">
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

function Overview({ setPage }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-gray-500">{new Date().toLocaleDateString(undefined, { dateStyle: "full" })}</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight">Cases overview</h2>
        <p className="mt-1 text-sm text-gray-500">Cases women chose to send from SafeHer for help.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total incidents"
          value="27"
          change="+12%"
          icon={MessageSquareWarning}
          color="bg-blue-50 text-blue-600"
          trend="up"
        />
        <StatCard
          title="High-risk alerts"
          value="8"
          change="+4%"
          icon={AlertTriangle}
          color="bg-red-50 text-red-600"
          trend="up"
        />
        <StatCard
          title="Reviewed"
          value="19"
          change="+8%"
          icon={Eye}
          color="bg-violet-50 text-violet-600"
          trend="down"
        />
        <StatCard
          title="Evidence saved"
          value="12"
          change="+2"
          icon={FileText}
          color="bg-purple-50 text-purple-600"
          trend="down"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 xl:col-span-2">
          <h3 className="font-semibold">New cases</h3>
          <p className="mt-1 text-xs text-gray-400">Last 7 days</p>
          <div className="mt-6 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={lastDays(cases)}>
                <defs>
                  <linearGradient id="caseFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#f0f0f0" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: "#9ca3af", fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="cases" stroke="#7c3aed" strokeWidth={2.5} fill="url(#caseFill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5">
          <h3 className="font-semibold">Types of abuse</h3>
          <p className="mt-1 text-xs text-gray-400">Share of categories across all cases</p>
          {shares.length === 0 ? (
            <p className="mt-6 text-sm text-gray-400">No cases yet.</p>
          ) : (
            <div className="mt-6 space-y-5">
              {shares.map(([name, percent, n], i) => (
                <div key={name}>
                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-gray-600">{name}</span>
                    <span className="font-semibold">{percent}% <span className="font-normal text-gray-400">({n})</span></span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div className={`h-full rounded-full ${colors[i]}`} style={{ width: `${percent}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <IncidentTable incidents={sampleIncidents.slice(0, 4)} compact onViewAll={() => setPage('Incidents')} />
    </div>
  );
}

function CaseTable({ cases, compact = false, onViewAll, openCase }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 p-5">
        <div>
          <h3 className="font-semibold">{compact ? "Latest cases" : "Cases"}</h3>
          <p className="mt-1 text-xs text-gray-400">Click a case to open it</p>
        </div>
        {compact && (
          <button onClick={onViewAll} className="flex items-center gap-1 text-sm font-medium text-violet-700 hover:text-violet-800">
            View all <ChevronRight size={16} />
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-400">
            <tr>
              <th className="px-5 py-3 font-medium">Incident</th>
              <th className="px-5 py-3 font-medium">Category</th>
              <th className="px-5 py-3 font-medium">Platform</th>
              <th className="px-5 py-3 font-medium">Severity</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {incidents.map((incident) => (
              <tr key={incident.id} className="hover:bg-gray-50/70">
                <td className="max-w-xs px-5 py-4">
                  <p className="font-medium text-gray-800">{incident.id}</p>
                  <p className="mt-1 truncate text-xs text-gray-400">{incident.message}</p>
                </td>
                <td className="px-5 py-4 text-gray-600">{incident.category}</td>
                <td className="px-5 py-4 text-gray-600">{incident.platform}</td>
                <td className="px-5 py-4"><SeverityBadge severity={incident.severity} /></td>
                <td className="px-5 py-4"><StatusBadge status={incident.status} /></td>
                <td className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">{incident.date}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function IncidentsPage() {
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')

  const filtered = sampleIncidents.filter((incident) => {
    const matchesFilter = filter === 'All' || incident.severity === filter
    const matchesSearch = `${incident.id} ${incident.message} ${incident.category} ${incident.platform}`
      .toLowerCase()
      .includes(search.toLowerCase())
    return matchesFilter && matchesSearch
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Cases</h2>
        <p className="mt-1 text-sm text-gray-500">Review cases, contact survivors who asked for it, and escalate to platforms or partners.</p>
      </div>
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 lg:flex-row">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by reference, message, account or platform…"
            className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-violet-500"
          />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="rounded-xl border border-gray-200 px-3 py-2.5 text-sm" aria-label="Status">
          <option value="open">All open cases</option>
          <option value="all">All cases</option>
          {Object.entries(STATUSES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <div className="flex items-center gap-2">
          <Filter size={17} className="text-gray-400" />
          {['All', 'High', 'Medium', 'Low'].map((item) => (
            <button
              key={item}
              onClick={() => setSeverity(item)}
              className={`rounded-lg px-3 py-2 text-xs font-medium ${severity === item ? "bg-violet-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <IncidentTable incidents={filtered} />
      <p className="text-xs text-gray-400">{filtered.length} sample incidents displayed.</p>
    </div>
  );
}

function EvidencePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Evidence</h2>
        <p className="mt-1 text-sm text-gray-500">Evidence stays on each woman's own device.</p>
      </div>
      <Empty icon={LockKeyhole} title="Evidence is kept by the survivor">
        SafeHer saves evidence only on her own device. If she wants to share it, she can export the PDF from SafeHer settings and send it to you, or bring it to the police or a lawyer.
      </Empty>
    </div>
  );
}

function AnalyticsPage({ cases }) {
  const byPlatform = {};
  for (const c of cases) byPlatform[c.platform ?? "Unknown"] = (byPlatform[c.platform ?? "Unknown"] ?? 0) + 1;
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Analytics</h2>
        <p className="mt-1 text-sm text-gray-500">Patterns across cases. Useful evidence for platform partnership applications and advocacy.</p>
      </div>
      <div className="rounded-2xl border border-gray-100 bg-white p-5">
        <h3 className="font-semibold">Cases in the last 30 days</h3>
        <div className="mt-6 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={lastDays(cases, 30)}>
              <CartesianGrid stroke="#f0f0f0" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="day" axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
              <Tooltip />
              <Area type="monotone" dataKey="cases" stroke="#7c3aed" fill="#ede9fe" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="rounded-2xl border border-gray-100 bg-white p-5">
        <h3 className="font-semibold">By platform</h3>
        <ul className="mt-4 divide-y divide-gray-100 text-sm">
          {Object.entries(byPlatform).sort((a, b) => b[1] - a[1]).map(([p, n]) => (
            <li key={p} className="flex justify-between py-2"><span>{p}</span><b>{n}</b></li>
          ))}
          {cases.length === 0 && <li className="py-2 text-gray-400">No cases yet.</li>}
        </ul>
      </div>
    </div>
  );
}

function SettingsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="mt-1 text-sm text-gray-500">How access to cases works.</p>
      </div>
      <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white">
        <div className="flex gap-3 p-5">
          <LockKeyhole className="mt-0.5 shrink-0 text-violet-600" size={20} />
          <div>
            <h3 className="font-semibold">Who can see cases</h3>
            <p className="mt-1 text-sm text-gray-500">Only accounts in the <code>staff</code> table. Signing up is not enough. An admin adds staff in Supabase (instructions at the end of <code>supabase/schema.sql</code>).</p>
          </div>
        </div>
        <div className="flex gap-3 p-5">
          <Eye className="mt-0.5 shrink-0 text-violet-600" size={20} />
          <div>
            <h3 className="font-semibold">What staff can change</h3>
            <p className="mt-1 text-sm text-gray-500">Status, assignment and staff notes. What the survivor sent can't be edited, so the record stays as she sent it.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Dashboard() {
  const [page, setPage] = useState('Overview')
  const [mobileOpen, setMobileOpen] = useState(false)

  const pageContent = {
    Overview: <Overview setPage={setPage} />,
    Incidents: <IncidentsPage />,
    Evidence: <EvidencePage />,
    Analytics: <AnalyticsPage />,
    Settings: <SettingsPage />,
  }

  return (
    <div className="min-h-screen bg-[#f7f8f7]">
      <Sidebar page={page} setPage={setPage} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} newCount={newCount} email={session.user.email} />
      <div className="min-h-screen lg:pl-64">
        <header className="sticky top-0 z-20 flex h-20 items-center justify-between border-b border-gray-100 bg-white/90 px-5 backdrop-blur sm:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden" aria-label="Open navigation">
              <Menu size={21} />
            </button>
            <div>
              <p className="text-xs text-gray-400">SafeHer / Tsinat support</p>
              <p className="text-sm font-semibold">{page}</p>
            </div>
          </div>
          <button onClick={reload} className="flex items-center gap-2 rounded-xl border border-gray-100 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50">
            <RefreshCw size={16} /> Refresh
          </button>
        </header>

        <main className="mx-auto max-w-[1500px] p-5 sm:p-8">
          {pageContent[page]}
        </main>

        <footer className="px-8 pb-7 text-center text-xs text-gray-400">
          SafeHer · Digital safety and awareness
        </footer>
      </div>
      {open && <CaseDrawer key={open.id} c={open} onClose={() => setOpenId(null)} update={update} />}
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center bg-[#F7F5FC]">Loading SafeHer...</div>;
  }
  return session ? <Dashboard session={session} /> : <Auth />;
}
