
import { useEffect, useState } from "react";
import {
  Shield, LayoutDashboard, AlertTriangle, FileText,
  ChartNoAxesCombined, Settings, Search, Bell, Menu,
  ArrowUpRight, ArrowDownRight, ShieldCheck, Clock3,
  ChevronRight, Filter, Download, Eye, LockKeyhole,
  MessageSquareWarning, Globe, CheckCircle2, X
} from 'lucide-react'
import Auth from "./components/Auth";
import { supabase } from "./lib/supabase";
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer
} from 'recharts'

const navigation = [
  { name: 'Overview', icon: LayoutDashboard },
  { name: 'Incidents', icon: AlertTriangle },
  { name: 'Evidence', icon: FileText },
  { name: 'Analytics', icon: ChartNoAxesCombined },
  { name: 'Settings', icon: Settings },
]

const sampleIncidents = [
  {
    id: 'SH-001',
    message: 'You better watch your back. I know where you live.',
    category: 'Threat',
    platform: 'Instagram',
    severity: 'High',
    date: 'Dec 05, 2026',
    status: 'New',
  },
  {
    id: 'SH-002',
    message: 'Stop messaging me. I am not interested.',
    category: 'Harassment',
    platform: 'Facebook',
    severity: 'Medium',
    date: 'Dec 05, 2026',
    status: 'Reviewed',
  },
  {
    id: 'SH-003',
    message: 'Send me those private pictures or else.',
    category: 'Sextortion',
    platform: 'Instagram',
    severity: 'High',
    date: 'Dec 04, 2026',
    status: 'New',
  },
  {
    id: 'SH-004',
    message: 'I will keep contacting you until you answer.',
    category: 'Stalking',
    platform: 'WhatsApp',
    severity: 'Medium',
    date: 'Dec 03, 2026',
    status: 'Reviewed',
  },
  {
    id: 'SH-005',
    message: 'Someone created an account pretending to be me.',
    category: 'Impersonation',
    platform: 'Instagram',
    severity: 'Low',
    date: 'Dec 02, 2026',
    status: 'Resolved',
  },
]

const chartData = [
  { day: 'Mon', incidents: 3 },
  { day: 'Tue', incidents: 5 },
  { day: 'Wed', incidents: 2 },
  { day: 'Thu', incidents: 7 },
  { day: 'Fri', incidents: 4 },
  { day: 'Sat', incidents: 8 },
  { day: 'Sun', incidents: 5 },
]

function StatCard({ title, value, change, icon: Icon, color, trend }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-500">{title}</p>
        <div className={`rounded-xl p-2.5 ${color}`}>
          <Icon size={19} />
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between">
        <h3 className="text-3xl font-bold tracking-tight">{value}</h3>
        <span className={`flex items-center gap-1 text-xs font-medium ${
          trend === 'up' ? 'text-red-600' : 'text-violet-600'
        }`}>
          {trend === 'up'
            ? <ArrowUpRight size={14} />
            : <ArrowDownRight size={14} />}
          {change}
        </span>
      </div>
      <p className="mt-2 text-xs text-gray-400">Compared with last week</p>
    </div>
  )
}

function SeverityBadge({ severity }) {
const styles = {
  Critical: 'bg-red-100 text-red-800',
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
    New: 'bg-red-50 text-red-700',
    Reviewed: 'bg-blue-50 text-blue-700',
    Resolved: 'bg-violet-50 text-violet-700',
  }

  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${styles[status]}`}>
      {status}
    </span>
  )
}

function Sidebar({ page, setPage, mobileOpen, setMobileOpen }) {
  return (
    <>
      {mobileOpen && (
        <button
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-black/30 lg:hidden"
        />
      )}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-gray-100 bg-white transition-transform lg:translate-x-0 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      }`}>
        <div className="flex h-20 items-center gap-3 border-b border-gray-100 px-6">
          <div className="rounded-xl bg-violet-600 p-2 text-white">
            <Shield size={22} />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">SafeHer</h1>
            <p className="text-xs text-gray-400">Your digital safety space</p>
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
                  setPage(name)
                  setMobileOpen(false)
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition ${
                  page === name
                    ? 'bg-violet-50 text-violet-700'
                    : 'text-gray-500 hover:bg-gray-50 hover:text-gray-900'
                }`}
              >
                <Icon size={19} />
                {name}
                {name === 'Incidents' && (
                  <span className="ml-auto rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700">
                    5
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
              <span className="text-sm font-semibold">Stay protected</span>
            </div>
            <p className="text-xs leading-5 text-violet-800/70">
              SafeHer helps you recognize and manage harmful online interactions.
            </p>
          </div>

          <div className="mt-4 flex items-center gap-3 border-t border-gray-100 pt-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 text-sm font-bold text-gray-600">
              S
            </div>
            <div>
              <p className="text-sm font-semibold">SafeHer User</p>
              <p className="text-xs text-gray-400">Personal account</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}

function Overview({ setPage, incidents }) {
  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-gray-500">Saturday, December 5, 2026</p>
        <h2 className="mt-1 text-2xl font-bold tracking-tight">Your safety overview</h2>
        <p className="mt-1 text-sm text-gray-500">
          Here's what's happening with your online safety.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
  <StatCard
    title="Total incidents"
    value={incidents.length}
    change="All time"
    icon={MessageSquareWarning}
    color="bg-blue-50 text-blue-600"
    trend="down"
  />
  <StatCard
    title="High-risk alerts"
    value={incidents.filter(i => ['High', 'Critical'].includes(i.severity)).length}
    change="High and critical"
    icon={AlertTriangle}
    color="bg-red-50 text-red-600"
    trend="up"
  />
  <StatCard
    title="Reviewed"
    value={incidents.filter(i => i.status === 'Reviewed').length}
    change="Reviewed incidents"
    icon={Eye}
    color="bg-violet-50 text-violet-600"
    trend="down"
  />
  <StatCard
    title="Evidence saved"
    value={incidents.filter(i => i.evidence_saved).length}
    change="Saved evidence"
    icon={FileText}
    color="bg-purple-50 text-purple-600"
    trend="down"
  />
</div>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-gray-100 bg-white p-5 xl:col-span-2">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="font-semibold">Incident activity</h3>
              <p className="mt-1 text-xs text-gray-400">Sample incidents over the last 7 days</p>
            </div>
            <span className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
              Last 7 days
            </span>
          </div>

          <div className="mt-6 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="incidentFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#059669" stopOpacity={0.2} />
                    <stop offset="100%" stopColor="#059669" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#f0f0f0" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <YAxis allowDecimals={false} axisLine={false} tickLine={false} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="incidents"
                  stroke="#059669"
                  strokeWidth={2.5}
                  fill="url(#incidentFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-5">
          <h3 className="font-semibold">Incident categories</h3>
          <p className="mt-1 text-xs text-gray-400">Sample category breakdown</p>

          <div className="mt-6 space-y-5">
            {[
              ['Harassment', 35, 'bg-red-500'],
              ['Threats', 25, 'bg-orange-500'],
              ['Sextortion', 20, 'bg-purple-500'],
              ['Stalking', 12, 'bg-blue-500'],
              ['Other', 8, 'bg-gray-400'],
            ].map(([name, percent, color]) => (
              <div key={name}>
                <div className="mb-2 flex justify-between text-sm">
                  <span className="text-gray-600">{name}</span>
                  <span className="font-semibold">{percent}%</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                  <div className={`h-full rounded-full ${color}`} style={{ width: `${percent}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

     <IncidentTable
  incidents={incidents.slice(0, 4)}
  compact
  onViewAll={() => setPage('Incidents')}
/>
    </div>
  )
}

function IncidentTable({ incidents, compact = false, onViewAll }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white">
      <div className="flex items-center justify-between border-b border-gray-100 p-5">
        <div>
          <h3 className="font-semibold">Recent incidents</h3>
          <p className="mt-1 text-xs text-gray-400">Messages flagged by SafeHer</p>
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
  {incidents.length === 0 ? (
    <tr>
      <td colSpan="6" className="px-5 py-12 text-center">
        <Shield size={28} className="mx-auto mb-3 text-gray-300" />
        <p className="font-medium text-gray-600">No incidents yet</p>
        <p className="mt-1 text-xs text-gray-400">
          Incidents detected by SafeHer will appear here.
        </p>
      </td>
    </tr>
  ) : (
    incidents.map((incident) => (
      <tr key={incident.id} className="hover:bg-gray-50/70">
        <td className="max-w-xs px-5 py-4">
          <p className="font-medium text-gray-800">
            {incident.id.slice(0, 8).toUpperCase()}
          </p>
          <p className="mt-1 truncate text-xs text-gray-400">
            Message content kept private
          </p>
        </td>
        <td className="px-5 py-4 text-gray-600">{incident.category}</td>
        <td className="px-5 py-4 text-gray-600">{incident.platform}</td>
        <td className="px-5 py-4">
          <SeverityBadge severity={incident.severity} />
        </td>
        <td className="px-5 py-4">
          <StatusBadge status={incident.status} />
        </td>
        <td className="whitespace-nowrap px-5 py-4 text-xs text-gray-500">
          {incident.date}
        </td>
      </tr>
    ))
  )}
</tbody>
        </table>
      </div>
    </div>
  )
}

function IncidentsPage({ incidents }) {
  const [filter, setFilter] = useState('All')
  const [search, setSearch] = useState('')

  const filtered = incidents.filter((incident) => {
    const matchesFilter = filter === 'All' || incident.severity === filter
    const matchesSearch = `${incident.id} ${incident.message} ${incident.category} ${incident.platform}`
      .toLowerCase()
      .includes(search.toLowerCase())
    return matchesFilter && matchesSearch
  })

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Incidents</h2>
        <p className="mt-1 text-sm text-gray-500">Review and manage detected harmful interactions.</p>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-gray-100 bg-white p-4 sm:flex-row">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search incidents..."
            className="w-full rounded-xl border border-gray-200 py-2.5 pl-10 pr-3 text-sm outline-none focus:border-violet-500"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={17} className="text-gray-400" />
         {['All', 'Critical', 'High', 'Medium', 'Low'].map((item) => (
            <button
              key={item}
              onClick={() => setFilter(item)}
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                filter === item
                  ? 'bg-violet-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <IncidentTable incidents={filtered} />
      <p className="text-xs text-gray-400">
  {filtered.length} incidents displayed.
</p>
    </div>
  )
}

function EvidencePage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Evidence</h2>
        <p className="mt-1 text-sm text-gray-500">Manage evidence you have chosen to preserve.</p>
      </div>
      <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-50 text-purple-600">
          <LockKeyhole size={26} />
        </div>
        <h3 className="font-semibold">Your evidence space</h3>
        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-gray-500">
          Evidence storage will be connected in a later phase. Only items you explicitly choose to save should appear here.
        </p>
      </div>
    </div>
  )
}

function AnalyticsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Analytics</h2>
        <p className="mt-1 text-sm text-gray-500">Understand your incident patterns over time.</p>
      </div>
      <div className="rounded-2xl border border-gray-100 bg-white p-5">
        <h3 className="font-semibold">Weekly incident trend</h3>
        <p className="mt-1 text-xs text-gray-400">Illustrative data for the dashboard preview</p>
        <div className="mt-6 h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid stroke="#f0f0f0" strokeDasharray="4 4" vertical={false} />
              <XAxis dataKey="day" axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} axisLine={false} tickLine={false} />
              <Tooltip />
              <Area type="monotone" dataKey="incidents" stroke="#059669" fill="#d1fae5" strokeWidth={3} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  )
}

function SettingsPage() {
  const [notifications, setNotifications] = useState(true)
  const [sync, setSync] = useState(false)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Settings</h2>
        <p className="mt-1 text-sm text-gray-500">Manage your SafeHer preferences.</p>
      </div>

      <div className="divide-y divide-gray-100 rounded-2xl border border-gray-100 bg-white">
        <div className="p-5">
          <div className="flex items-center gap-3">
            <Bell className="text-violet-600" size={20} />
            <div>
              <h3 className="font-semibold">Notifications</h3>
              <p className="text-xs text-gray-400">Receive alerts about detected incidents.</p>
            </div>
            <button
              onClick={() => setNotifications(!notifications)}
              className={`ml-auto h-6 w-11 rounded-full p-1 transition ${notifications ? 'bg-violet-600' : 'bg-gray-300'}`}
              aria-label="Toggle notifications"
            >
              <span className={`block h-4 w-4 rounded-full bg-white transition ${notifications ? 'translate-x-5' : ''}`} />
            </button>
          </div>
        </div>

        <div className="p-5">
          <div className="flex items-center gap-3">
            <Globe className="text-violet-600" size={20} />
            <div>
              <h3 className="font-semibold">Incident synchronization</h3>
              <p className="text-xs text-gray-400">Allow selected incident metadata to sync to your account.</p>
            </div>
            <button
              onClick={() => setSync(!sync)}
              className={`ml-auto h-6 w-11 rounded-full p-1 transition ${sync ? 'bg-violet-600' : 'bg-gray-300'}`}
              aria-label="Toggle synchronization"
            >
              <span className={`block h-4 w-4 rounded-full bg-white transition ${sync ? 'translate-x-5' : ''}`} />
            </button>
          </div>
          {sync && (
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-800">
              This is only a local interface preview. Synchronization is not active until the backend is connected.
            </p>
          )}
        </div>

        <div className="p-5">
          <div className="flex items-center gap-3">
            <LockKeyhole className="text-violet-600" size={20} />
            <div>
              <h3 className="font-semibold">Privacy</h3>
              <p className="text-xs text-gray-400">Review what information SafeHer stores and synchronizes.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}


function Dashboard() {
  const [page, setPage] = useState('Overview');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [incidents, setIncidents] = useState([]);
  const [incidentsLoading, setIncidentsLoading] = useState(true);
  const [incidentsError, setIncidentsError] = useState("");

  useEffect(() => {
    async function loadIncidents() {
      setIncidentsLoading(true);
      setIncidentsError("");

      const { data, error } = await supabase
        .from("incidents")
        .select(
          "id, platform, category, severity, status, source, evidence_saved, created_at"
        )
        .order("created_at", { ascending: false });
        console.log("Supabase response:", { data, error });

      if (error) {
        console.error("Failed to load incidents:", error);
        setIncidentsError(error.message);
        setIncidentsLoading(false);
        return;
      }

      const formattedIncidents = data.map((incident) => ({
        ...incident,
        severity:
          incident.severity.charAt(0).toUpperCase() +
          incident.severity.slice(1),
        status:
          incident.status === "active"
            ? "New"
            : incident.status.charAt(0).toUpperCase() +
              incident.status.slice(1),
        date: new Date(incident.created_at).toLocaleDateString(),
        message: "Private message content is not synchronized.",
      }));

      setIncidents(formattedIncidents);
      console.log("SafeHer incidents loaded:", formattedIncidents.length);
      setIncidentsLoading(false);
    }

    loadIncidents();
  }, []);

const pageContent = {
  Overview: <Overview setPage={setPage} incidents={incidents} />,
  Incidents: <IncidentsPage incidents={incidents} />,
  Evidence: <EvidencePage />,
  Analytics: <AnalyticsPage />,
  Settings: <SettingsPage />,
}
  return (
    <div className="min-h-screen bg-[#f7f8f7]">
      <Sidebar
        page={page}
        setPage={setPage}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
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
              <p className="text-xs text-gray-400">SafeHer / Workspace</p>
              <p className="text-sm font-semibold">{page}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-2 rounded-full bg-violet-50 px-3 py-2 text-xs font-medium text-violet-700 sm:flex">
              <span className="h-2 w-2 rounded-full bg-violet-500" />
              Dashboard preview
            </div>
            <button className="relative rounded-xl border border-gray-100 p-2.5 text-gray-500 hover:bg-gray-50" aria-label="Notifications">
              <Bell size={18} />
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] p-5 sm:p-8">
         {incidentsLoading && (
  <p className="mb-4 text-sm text-gray-500">
    Loading your incidents...
  </p>
)}

{incidentsError && (
  <p className="mb-4 rounded-xl bg-red-50 p-4 text-sm text-red-700">
    Could not load incidents: {incidentsError}
  </p>
)}

{pageContent[page]}
        </main>

        <footer className="px-8 pb-7 text-center text-xs text-gray-400">
          SafeHer · Digital safety and awareness
        </footer>
      </div>
    </div>
  )
}
export default function App() {
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F5FC]">
        Loading SafeHer...
      </div>
    );
  }

  return session ? <Dashboard /> : <Auth />;
}