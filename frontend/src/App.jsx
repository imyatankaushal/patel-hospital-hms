import { useState, useEffect } from "react";
import {
  LayoutDashboard,
  CalendarPlus,
  Stethoscope,
  Users,
  Receipt,
  BedDouble,
  LogOut,
  Activity,
  IndianRupee,
  Clock,
  CheckCircle2,
  Printer,
  Download,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Sparkles,
  HeartPulse,
  Lock,
  FileText,
  X,
  Eye
} from "lucide-react";
import {
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid
} from "recharts";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const DEPT_COLORS = {
  "General Medicine": { bg: "#e0f2fe", text: "#0369a1", bar: "#0284c7", border: "#38bdf8" },
  Cardiology: { bg: "#ffe4e6", text: "#be123c", bar: "#e11d48", border: "#fb7185" },
  Oncology: { bg: "#f3e8ff", text: "#7e22ce", bar: "#9333ea", border: "#c084fc" },
  Orthopedics: { bg: "#fef3c7", text: "#b45309", bar: "#d97706", border: "#fbbf24" },
  Pediatrics: { bg: "#dcfce7", text: "#15803d", bar: "#16a34a", border: "#4ade80" },
  Neurology: { bg: "#e0e7ff", text: "#4338ca", bar: "#4f46e5", border: "#818cf8" }
};

export default function App() {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("hms_user");
    return saved ? JSON.parse(saved) : null;
  });

  const isAdmin = user?.role === "Admin";

  // Login State
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Navigation & Data States
  const [activeTab, setActiveTab] = useState("dashboard");
  const [analytics, setAnalytics] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [beds, setBeds] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");

  // Modals State
  const [rxModalApt, setRxModalApt] = useState(null);
  const [rxForm, setRxForm] = useState({ diagnosis: "", medicines: "", follow_up_date: "After 7 Days" });
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [admitModalBed, setAdmitModalBed] = useState(null);
  const [admitPatientName, setAdmitPatientName] = useState("");

  // Forms State
  const [opdForm, setOpdForm] = useState({
    patient_name: "",
    age: "",
    gender: "Male",
    phone: "",
    department: "General Medicine",
    doctor_name: "Dr. Maniraj",
    symptoms: ""
  });

  const [docForm, setDocForm] = useState({
    name: "",
    department: "General Medicine",
    qualification: "",
    consultation_fee: 500,
    timing: "10:00 AM - 04:00 PM"
  });

  const [invForm, setInvForm] = useState({
    patient_name: "",
    doctor_name: "Dr. Maniraj",
    consultation_fee: 500,
    lab_charges: 0,
    payment_status: "Paid"
  });

  const departments = [
    "General Medicine",
    "Cardiology",
    "Oncology",
    "Orthopedics",
    "Pediatrics",
    "Neurology"
  ];

  // Fetch All Data
  const loadAllData = async () => {
    try {
      const [anaRes, aptRes, docRes, patRes, bedRes, invRes] = await Promise.all([
        fetch(`${API_URL}/analytics/summary`),
        fetch(`${API_URL}/appointments`),
        fetch(`${API_URL}/doctors`),
        fetch(`${API_URL}/patients`),
        fetch(`${API_URL}/beds`),
        fetch(`${API_URL}/invoices`)
      ]);

      if (anaRes.ok) setAnalytics(await anaRes.json());
      if (aptRes.ok) setAppointments(await aptRes.json());
      if (docRes.ok) setDoctors(await docRes.json());
      if (patRes.ok) setPatients(await patRes.json());
      if (bedRes.ok) setBeds(await bedRes.json());
      if (invRes.ok) setInvoices(await invRes.json());
    } catch (err) {
      console.error("Failed to fetch HMS data:", err);
    }
  };

  useEffect(() => {
    if (user) {
      setActiveTab(user.role === "Admin" ? "dashboard" : "opd");
      loadAllData();
    }
  }, [user]);

  // Login Handler
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Login failed");

      localStorage.setItem("hms_user", JSON.stringify(data.user));
      localStorage.setItem("hms_token", data.token);
      setUser(data.user);
    } catch (err) {
      setLoginError(err.message);
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("hms_user");
    localStorage.removeItem("hms_token");
    setUser(null);
  };

  // OPD Booking
  const handleBookOpd = async (e) => {
    e.preventDefault();
    const selectedDoc = doctors.find((d) => d.name === opdForm.doctor_name);
    const res = await fetch(`${API_URL}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...opdForm,
        age: parseInt(opdForm.age, 10),
        doctor_id: selectedDoc ? selectedDoc.id : null
      })
    });
    if (res.ok) {
      setOpdForm({
        patient_name: "",
        age: "",
        gender: "Male",
        phone: "",
        department: "General Medicine",
        doctor_name: "Dr. Maniraj",
        symptoms: ""
      });
      loadAllData();
    }
  };

  const handleStatusChange = async (id, status) => {
    await fetch(`${API_URL}/appointments/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status })
    });
    loadAllData();
  };

  const handleDeleteOpd = async (id) => {
    await fetch(`${API_URL}/appointments/${id}`, { method: "DELETE" });
    loadAllData();
  };

  // Digital Prescription Modal Handlers
  const openRxModal = (apt) => {
    setRxModalApt(apt);
    setRxForm({
      diagnosis: apt.diagnosis || "",
      medicines: apt.medicines || "",
      follow_up_date: apt.follow_up_date || "After 7 Days"
    });
  };

  const handleSavePrescription = async (e) => {
    e.preventDefault();
    if (!rxModalApt) return;
    await fetch(`${API_URL}/appointments/${rxModalApt.id}/prescription`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rxForm)
    });
    setRxModalApt(null);
    loadAllData();
  };

  // IPD Bed Management Handlers
  const handleAdmitBed = async (e) => {
    e.preventDefault();
    if (!admitModalBed || !admitPatientName.trim()) return;
    await fetch(`${API_URL}/beds/${admitModalBed.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "Occupied", patient_name: admitPatientName.trim() })
    });
    setAdmitModalBed(null);
    setAdmitPatientName("");
    loadAllData();
  };

  const handleBedAction = async (bed, nextStatus) => {
    await fetch(`${API_URL}/beds/${bed.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus, patient_name: "" })
    });
    loadAllData();
  };

  // Add Doctor (Admin Only)
  const handleAddDoctor = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API_URL}/doctors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...docForm,
        consultation_fee: parseInt(docForm.consultation_fee, 10)
      })
    });
    if (res.ok) {
      setDocForm({
        name: "",
        department: "General Medicine",
        qualification: "",
        consultation_fee: 500,
        timing: "10:00 AM - 04:00 PM"
      });
      loadAllData();
    }
  };

  const toggleDoctorStatus = async (doc) => {
    const nextStatus = doc.status === "Available" ? "On Leave" : "Available";
    await fetch(`${API_URL}/doctors/${doc.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus })
    });
    loadAllData();
  };

  // Create Invoice
  const handleCreateInvoice = async (e) => {
    e.preventDefault();
    const res = await fetch(`${API_URL}/invoices`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...invForm,
        consultation_fee: parseInt(invForm.consultation_fee, 10),
        lab_charges: parseInt(invForm.lab_charges || 0, 10)
      })
    });
    if (res.ok) {
      setInvForm({
        patient_name: "",
        doctor_name: "Dr. Maniraj",
        consultation_fee: 500,
        lab_charges: 0,
        payment_status: "Paid"
      });
      loadAllData();
    }
  };

  const toggleInvoicePaid = async (inv) => {
    const next = inv.payment_status === "Paid" ? "Pending" : "Paid";
    await fetch(`${API_URL}/invoices/${inv.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_status: next })
    });
    loadAllData();
  };

  // Print Receipt / Rx Helper
  const printReceipt = (title, rows, rxSection = null) => {
    const win = window.open("", "_blank", "width=480,height=640");
    win.document.write(`
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 26px; color: #0f172a; }
            .head { text-align: center; border-bottom: 2px solid #0284c7; padding-bottom: 10px; margin-bottom: 16px; }
            .row { display: flex; justify-content: space-between; margin: 9px 0; font-size: 14px; border-bottom: 1px dashed #e2e8f0; padding-bottom: 5px; }
            .rx-box { margin-top: 16px; padding: 14px; background: #f8fafc; border-left: 4px solid #0284c7; font-size: 13.5px; white-space: pre-line; }
            .foot { margin-top: 26px; text-align: center; font-size: 12px; color: #64748b; }
          </style>
        </head>
        <body>
          <div class="head">
            <h2 style="margin:0;color:#0284c7;">Patel Hospital — Jalandhar</h2>
            <p style="margin:4px 0 0;font-size:13px;">${title}</p>
          </div>
          ${rows.map(([k, v]) => `<div class="row"><strong>${k}:</strong><span>${v}</span></div>`).join("")}
          ${rxSection ? `<div class="rx-box"><strong>Rx / Prescribed Medicines:</strong><br/>${rxSection}</div>` : ""}
          <div class="foot">Computer Generated Hospital Record • Thank You</div>
          <script>window.onload = () => window.print();</script>
        </body>
      </html>
    `);
    win.document.close();
  };

  // ==================== LOGIN SCREEN ====================
  if (!user) {
    return (
      <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #090d16 0%, #1e1b4b 45%, #0369a1 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px", fontFamily: "system-ui, sans-serif" }}>
        <div style={{ backgroundColor: "rgba(255, 255, 255, 0.97)", width: "100%", maxWidth: "430px", borderRadius: "20px", padding: "34px", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.45)", border: "1px solid rgba(255,255,255,0.3)" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", marginBottom: "10px" }}>
            <div style={{ background: "linear-gradient(135deg, #0284c7, #6366f1)", color: "white", padding: "12px", borderRadius: "14px", boxShadow: "0 8px 16px rgba(99, 102, 241, 0.35)" }}>
              <HeartPulse size={26} />
            </div>
            <div>
              <h1 style={{ margin: 0, fontSize: "21px", color: "#0f172a", fontWeight: "800" }}>Patel Hospital HMS</h1>
              <p style={{ margin: 0, fontSize: "12px", color: "#6366f1", fontWeight: "600" }}>Enterprise Healthcare ERP v2.5</p>
            </div>
          </div>

          <p style={{ fontSize: "13px", color: "#475569", margin: "16px 0 22px", lineHeight: "1.5" }}>
            Sign in with <strong>Admin</strong> (Full Analytics & Doctors Control) or <strong>Receptionist</strong> (OPD, Wards & Billing Desk) credentials.
          </p>

          {loginError && (
            <div style={{ backgroundColor: "#ffe4e6", color: "#be123c", padding: "10px 12px", borderRadius: "10px", fontSize: "13px", marginBottom: "14px", fontWeight: "500" }}>
              {loginError}
            </div>
          )}

          <form onSubmit={handleLogin}>
            <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "6px" }}>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@patelhospital.com"
              style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: "14px" }}
              required
            />

            <label style={{ display: "block", fontSize: "12px", fontWeight: "700", color: "#334155", marginBottom: "6px" }}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: "20px" }}
              required
            />

            <button
              type="submit"
              disabled={loggingIn}
              style={{ width: "100%", background: "linear-gradient(135deg, #0284c7 0%, #4f46e5 100%)", color: "white", border: "none", padding: "13px", borderRadius: "10px", fontWeight: "700", fontSize: "14px", cursor: "pointer", boxShadow: "0 10px 20px -5px rgba(79, 70, 229, 0.45)" }}
            >
              {loggingIn ? "Authenticating..." : "Sign In to Dashboard"}
            </button>
          </form>

          <div style={{ marginTop: "24px", paddingTop: "18px", borderTop: "1px solid #e2e8f0" }}>
            <div style={{ fontSize: "11px", fontWeight: "700", color: "#64748b", textTransform: "uppercase", marginBottom: "10px", display: "flex", alignItems: "center", gap: "5px" }}>
              <ShieldCheck size={14} color="#6366f1" /> Quick Demo Access (Role-Based Login)
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
              <button
                type="button"
                onClick={() => { setEmail("admin@patelhospital.com"); setPassword("Admin@123"); }}
                style={{ padding: "9px", fontSize: "12px", borderRadius: "8px", border: "1px solid #c7d2fe", backgroundColor: "#eef2ff", cursor: "pointer", fontWeight: "700", color: "#4338ca" }}
              >
                Fill Admin (Full Access)
              </button>
              <button
                type="button"
                onClick={() => { setEmail("staff@patelhospital.com"); setPassword("Staff@123"); }}
                style={{ padding: "9px", fontSize: "12px", borderRadius: "8px", border: "1px solid #bae6fd", backgroundColor: "#f0f9ff", cursor: "pointer", fontWeight: "700", color: "#0369a1" }}
              >
                Fill Staff (OPD Desk)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ==================== MAIN DASHBOARD SHELL ====================
  const filteredAppointments = appointments.filter(
    (a) =>
      a.patient_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.phone.includes(searchTerm) ||
      `opd-${String(a.id).padStart(3, "0")}`.includes(searchTerm.toLowerCase())
  );

  const allNavItems = [
    { id: "dashboard", label: "Analytics & Overview", icon: LayoutDashboard, gradient: "linear-gradient(135deg, #0284c7, #38bdf8)", accent: "#38bdf8", adminOnly: true },
    { id: "opd", label: "OPD Queue & Rx", icon: CalendarPlus, gradient: "linear-gradient(135deg, #e11d48, #fb7185)", accent: "#fb7185", adminOnly: false },
    { id: "beds", label: "IPD Wards & Beds", icon: BedDouble, gradient: "linear-gradient(135deg, #0891b2, #22d3ee)", accent: "#22d3ee", adminOnly: false },
    { id: "doctors", label: "Doctors & Schedules", icon: Stethoscope, gradient: "linear-gradient(135deg, #7c3aed, #a78bfa)", accent: "#a78bfa", adminOnly: false },
    { id: "patients", label: "Patients 360° Directory", icon: Users, gradient: "linear-gradient(135deg, #d97706, #fbbf24)", accent: "#fbbf24", adminOnly: false },
    { id: "billing", label: "Billing & Invoices", icon: Receipt, gradient: "linear-gradient(135deg, #059669, #34d399)", accent: "#34d399", adminOnly: false }
  ];

  const navItems = allNavItems.filter((item) => !item.adminOnly || isAdmin);
  const activeNav = navItems.find((n) => n.id === activeTab) || navItems[0];

  return (
    <div style={{ display: "flex", minHeight: "100vh", backgroundColor: "#f4f7fe", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* LEFT SIDEBAR */}
      <aside style={{ width: "260px", background: "linear-gradient(180deg, #0b1120 0%, #111827 100%)", color: "white", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "22px 16px", flexShrink: 0, boxShadow: "4px 0 20px rgba(0,0,0,0.08)" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "12px", padding: "0 8px 22px", borderBottom: "1px solid rgba(255,255,255,0.08)" }}>
            <div style={{ background: "linear-gradient(135deg, #06b6d4, #6366f1)", padding: "10px", borderRadius: "12px", boxShadow: "0 4px 12px rgba(6,182,212,0.4)" }}>
              <Activity size={22} color="white" />
            </div>
            <div>
              <div style={{ fontWeight: "800", fontSize: "16px", letterSpacing: "0.2px" }}>Patel Hospital</div>
              <div style={{ fontSize: "11px", color: "#38bdf8", fontWeight: "600" }}>HMS Enterprise v2.5</div>
            </div>
          </div>

          <nav style={{ marginTop: "22px", display: "flex", flexDirection: "column", gap: "8px" }}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "12px",
                    padding: "12px 14px",
                    borderRadius: "12px",
                    border: "none",
                    background: active ? item.gradient : "transparent",
                    color: active ? "white" : "#94a3b8",
                    fontWeight: active ? "700" : "500",
                    fontSize: "13.5px",
                    cursor: "pointer",
                    textAlign: "left",
                    boxShadow: active ? "0 8px 16px -4px rgba(0,0,0,0.35)" : "none",
                    transition: "all 0.2s ease"
                  }}
                >
                  <Icon size={18} color={active ? "white" : item.accent} />
                  {item.label}
                </button>
              );
            })}
          </nav>

          {!isAdmin && (
            <div style={{ marginTop: "20px", padding: "12px", borderRadius: "10px", backgroundColor: "rgba(251, 191, 36, 0.1)", border: "1px solid rgba(251, 191, 36, 0.25)", fontSize: "11.5px", color: "#fcd34d", lineHeight: "1.4" }}>
              <Lock size={13} style={{ verticalAlign: "middle", marginRight: "5px" }} />
              <strong>Staff Mode:</strong> Revenue analytics & adding new doctors are restricted to Admin.
            </div>
          )}
        </div>

        <div style={{ borderTop: "1px solid rgba(255,255,255,0.08)", paddingTop: "16px" }}>
          <div style={{ backgroundColor: "rgba(255,255,255,0.04)", padding: "12px", borderRadius: "12px", marginBottom: "12px" }}>
            <div style={{ fontSize: "13px", fontWeight: "700", color: "#f8fafc" }}>{user.full_name}</div>
            <div style={{ fontSize: "11px", color: isAdmin ? "#34d399" : "#38bdf8", fontWeight: "600", marginTop: "2px" }}>● {user.role} • Active Session</div>
          </div>
          <button
            onClick={handleLogout}
            style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: "8px", padding: "10px", borderRadius: "10px", border: "1px solid rgba(244,63,94,0.35)", backgroundColor: "rgba(244,63,94,0.12)", color: "#fb7185", fontWeight: "700", fontSize: "13px", cursor: "pointer" }}
          >
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* RIGHT MAIN CONTENT */}
      <main style={{ flex: 1, padding: "26px 32px", overflowY: "auto" }}>
        {/* TOP HEADER BANNER */}
        <div style={{ background: "white", padding: "18px 24px", borderRadius: "16px", display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", boxShadow: "0 4px 20px rgba(15, 23, 42, 0.04)", borderLeft: `5px solid ${activeNav.accent}` }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <h1 style={{ margin: 0, fontSize: "22px", color: "#0f172a", fontWeight: "800" }}>
                {activeNav.label}
              </h1>
              <span style={{ backgroundColor: isAdmin ? "#eef2ff" : "#e0f2fe", color: isAdmin ? "#4f46e5" : "#0369a1", fontSize: "11px", fontWeight: "700", padding: "3px 10px", borderRadius: "20px", display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <Sparkles size={12} /> {user.role} View
              </span>
            </div>
            <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#64748b" }}>
              Patel Hospital, Civil Lines, Jalandhar • Real-Time Hospital Operations
            </p>
          </div>
          <a
            href={`${API_URL}/appointments/export`}
            style={{ display: "flex", alignItems: "center", gap: "8px", background: "linear-gradient(135deg, #0f4c81 0%, #0284c7 100%)", color: "white", padding: "11px 18px", borderRadius: "10px", textDecoration: "none", fontSize: "13px", fontWeight: "700", boxShadow: "0 6px 14px rgba(2, 132, 199, 0.25)" }}
          >
            <Download size={16} /> Export OPD CSV
          </a>
        </div>

        {/* ================= TAB 1: ANALYTICS & GRAPHS (ADMIN ONLY) ================= */}
        {activeTab === "dashboard" && isAdmin && analytics && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "18px", marginBottom: "24px" }}>
              <KpiCard
                title="Total OPD Visits"
                value={analytics.kpis.total_appointments}
                sub={`${analytics.kpis.waiting} waiting in queue`}
                icon={Users}
                gradient="linear-gradient(135deg, #0284c7 0%, #3b82f6 100%)"
              />
              <KpiCard
                title="Total Revenue (Paid)"
                value={`₹${analytics.kpis.total_revenue.toLocaleString()}`}
                sub="OPD + Diagnostics Billing"
                icon={IndianRupee}
                gradient="linear-gradient(135deg, #059669 0%, #10b981 100%)"
              />
              <KpiCard
                title="IPD Bed Occupancy"
                value={`${analytics.kpis.beds_occupied} / ${analytics.kpis.beds_total}`}
                sub="ICU, Private & General Wards"
                icon={BedDouble}
                gradient="linear-gradient(135deg, #7c3aed 0%, #9333ea 100%)"
              />
              <KpiCard
                title="Active Specialists"
                value={analytics.kpis.active_doctors}
                sub={`${analytics.kpis.completed} consults completed`}
                icon={CheckCircle2}
                gradient="linear-gradient(135deg, #ea580c 0%, #f59e0b 100%)"
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "20px", marginBottom: "24px" }}>
              <div style={cardStyle}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <h3 style={{ margin: 0, fontSize: "15.5px", color: "#0f172a", fontWeight: "700" }}>Department-Wise Patient Load</h3>
                  <span style={{ fontSize: "11px", fontWeight: "700", color: "#6366f1", backgroundColor: "#eef2ff", padding: "3px 8px", borderRadius: "6px" }}>Multi-Specialty</span>
                </div>
                <div style={{ width: "100%", height: "265px" }}>
                  <ResponsiveContainer>
                    <BarChart data={analytics.department_chart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="department" tick={{ fontSize: 11, fill: "#475569", fontWeight: 600 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
                      <Tooltip contentStyle={{ borderRadius: "10px", border: "none", boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }} />
                      <Bar dataKey="patients" radius={[8, 8, 0, 0]}>
                        {analytics.department_chart.map((entry, idx) => (
                          <Cell key={idx} fill={DEPT_COLORS[entry.department]?.bar || "#4f46e5"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div style={cardStyle}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <h3 style={{ margin: 0, fontSize: "15.5px", color: "#0f172a", fontWeight: "700" }}>Daily OPD Footfall Trend</h3>
                  <span style={{ fontSize: "11px", fontWeight: "700", color: "#059669", backgroundColor: "#dcfce7", padding: "3px 8px", borderRadius: "6px" }}>7-Day Growth</span>
                </div>
                <div style={{ width: "100%", height: "265px" }}>
                  <ResponsiveContainer>
                    <AreaChart data={analytics.daily_trend}>
                      <defs>
                        <linearGradient id="visitGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.45} />
                          <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.05} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="day" tick={{ fontSize: 12, fill: "#475569", fontWeight: 600 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: "#64748b" }} />
                      <Tooltip contentStyle={{ borderRadius: "10px", border: "none", boxShadow: "0 10px 25px rgba(0,0,0,0.1)" }} />
                      <Area type="monotone" dataKey="visits" stroke="#7c3aed" fill="url(#visitGrad)" strokeWidth={3} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div style={cardStyle}>
              <h3 style={{ margin: "0 0 14px", fontSize: "15.5px", color: "#0f172a", fontWeight: "700" }}>Recent OPD Activity</h3>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px", textAlign: "left" }}>
                <thead style={{ backgroundColor: "#f8fafc", color: "#475569" }}>
                  <tr>
                    <th style={thStyle}>Token</th>
                    <th style={thStyle}>Patient</th>
                    <th style={thStyle}>Department</th>
                    <th style={thStyle}>Doctor</th>
                    <th style={thStyle}>Diagnosis</th>
                    <th style={thStyle}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.slice(0, 5).map((a) => (
                    <tr key={a.id} style={{ borderTop: "1px solid #f1f5f9" }}>
                      <td style={{ ...tdStyle, fontWeight: "800", color: "#4f46e5" }}>OPD-{String(a.id).padStart(3, "0")}</td>
                      <td style={{ ...tdStyle, fontWeight: "600" }}>{a.patient_name} ({a.age}y)</td>
                      <td style={tdStyle}><DeptBadge dept={a.department} /></td>
                      <td style={tdStyle}>{a.doctor_name}</td>
                      <td style={tdStyle}>{a.diagnosis || a.symptoms || "—"}</td>
                      <td style={tdStyle}><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 2: OPD QUEUE & DIGITAL PRESCRIPTION ================= */}
        {activeTab === "opd" && (
          <div>
            <div style={{ ...cardStyle, marginBottom: "20px", borderTop: "4px solid #e11d48" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: "15.5px", fontWeight: "700" }}>Book New OPD Token</h3>
              <form onSubmit={handleBookOpd}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginBottom: "12px" }}>
                  <input placeholder="Patient Name" value={opdForm.patient_name} onChange={(e) => setOpdForm({ ...opdForm, patient_name: e.target.value })} style={inputStyle} required />
                  <input type="number" placeholder="Age" value={opdForm.age} onChange={(e) => setOpdForm({ ...opdForm, age: e.target.value })} style={inputStyle} required />
                  <select value={opdForm.gender} onChange={(e) => setOpdForm({ ...opdForm, gender: e.target.value })} style={inputStyle}>
                    <option>Male</option><option>Female</option><option>Other</option>
                  </select>
                  <input placeholder="Phone (10 digits)" value={opdForm.phone} onChange={(e) => setOpdForm({ ...opdForm, phone: e.target.value })} style={inputStyle} required />
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 2fr", gap: "12px", marginBottom: "14px" }}>
                  <select
                    value={opdForm.department}
                    onChange={(e) => {
                      const dept = e.target.value;
                      const firstDoc = doctors.find((d) => d.department === dept);
                      setOpdForm({ ...opdForm, department: dept, doctor_name: firstDoc ? firstDoc.name : "" });
                    }}
                    style={inputStyle}
                  >
                    {departments.map((d) => <option key={d}>{d}</option>)}
                  </select>
                  <select value={opdForm.doctor_name} onChange={(e) => setOpdForm({ ...opdForm, doctor_name: e.target.value })} style={inputStyle}>
                    {doctors.filter((d) => d.department === opdForm.department).map((d) => (
                      <option key={d.id} value={d.name}>{d.name}</option>
                    ))}
                  </select>
                  <input placeholder="Symptoms / Chief Complaint (e.g. Fever, Chest pain)" value={opdForm.symptoms} onChange={(e) => setOpdForm({ ...opdForm, symptoms: e.target.value })} style={inputStyle} />
                </div>
                <button type="submit" style={{ ...btnPrimary, background: "linear-gradient(135deg, #e11d48 0%, #f43f5e 100%)" }}>
                  <Plus size={16} /> Generate OPD Token
                </button>
              </form>
            </div>

            <div style={{ marginBottom: "14px", position: "relative" }}>
              <Search size={16} style={{ position: "absolute", left: "14px", top: "13px", color: "#64748b" }} />
              <input
                placeholder="Search by Token (OPD-001), Patient Name, or Phone..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ ...inputStyle, width: "100%", boxSizing: "border-box", paddingLeft: "38px", backgroundColor: "white" }}
              />
            </div>

            <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px", textAlign: "left" }}>
                <thead style={{ backgroundColor: "#f8fafc", color: "#334155", borderBottom: "2px solid #e2e8f0" }}>
                  <tr>
                    <th style={thStyle}>Token</th>
                    <th style={thStyle}>Patient</th>
                    <th style={thStyle}>Department & Doctor</th>
                    <th style={thStyle}>Symptoms / Diagnosis</th>
                    <th style={thStyle}>Status</th>
                    <th style={thStyle}>Rx & Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((a) => (
                    <tr key={a.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ ...tdStyle, fontWeight: "800", color: "#e11d48" }}>OPD-{String(a.id).padStart(3, "0")}</td>
                      <td style={tdStyle}>
                        <strong>{a.patient_name}</strong>
                        <div style={{ fontSize: "12px", color: "#64748b" }}>{a.age} Yrs • {a.gender} • {a.phone}</div>
                      </td>
                      <td style={tdStyle}>
                        <div style={{ fontWeight: "600", marginBottom: "3px" }}>{a.doctor_name}</div>
                        <DeptBadge dept={a.department} />
                      </td>
                      <td style={tdStyle}>
                        <div>{a.symptoms || "—"}</div>
                        {a.diagnosis && (
                          <div style={{ fontSize: "12px", color: "#059669", fontWeight: "700", marginTop: "2px" }}>
                            Dx: {a.diagnosis}
                          </div>
                        )}
                      </td>
                      <td style={tdStyle}>
                        <select
                          value={a.status}
                          onChange={(e) => handleStatusChange(a.id, e.target.value)}
                          style={{
                            padding: "5px 8px",
                            borderRadius: "8px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12px",
                            fontWeight: "700",
                            backgroundColor: a.status === "Completed" ? "#dcfce7" : a.status === "In Consultation" ? "#dbeafe" : "#fef3c7",
                            color: a.status === "Completed" ? "#166534" : a.status === "In Consultation" ? "#1e40af" : "#92400e"
                          }}
                        >
                          <option>Waiting</option>
                          <option>In Consultation</option>
                          <option>Completed</option>
                        </select>
                      </td>
                      <td style={tdStyle}>
                        <button
                          onClick={() => openRxModal(a)}
                          style={{ background: "linear-gradient(135deg, #7c3aed, #6366f1)", color: "white", border: "none", padding: "6px 10px", borderRadius: "7px", fontSize: "12px", fontWeight: "600", cursor: "pointer", marginRight: "6px" }}
                        >
                          <FileText size={13} /> Rx
                        </button>
                        <button
                          onClick={() =>
                            printReceipt(
                              `OPD Consultation & Rx — OPD-${String(a.id).padStart(3, "0")}`,
                              [
                                ["Token Number", `OPD-${String(a.id).padStart(3, "0")}`],
                                ["Patient Name", `${a.patient_name} (${a.age} Yrs / ${a.gender})`],
                                ["Department", a.department],
                                ["Doctor", a.doctor_name],
                                ["Symptoms", a.symptoms || "N/A"],
                                ["Diagnosis", a.diagnosis || "Pending Evaluation"],
                                ["Follow-Up", a.follow_up_date || "As Needed"]
                              ],
                              a.medicines || null
                            )
                          }
                          style={{ background: "linear-gradient(135deg, #0284c7, #0ea5e9)", color: "white", border: "none", padding: "6px 10px", borderRadius: "7px", fontSize: "12px", fontWeight: "600", cursor: "pointer", marginRight: "6px" }}
                        >
                          <Printer size={13} /> Print
                        </button>
                        {isAdmin && (
                          <button onClick={() => handleDeleteOpd(a.id)} title="Admin Delete Record" style={{ backgroundColor: "#ffe4e6", color: "#be123c", border: "none", padding: "6px 8px", borderRadius: "7px", cursor: "pointer" }}>
                            <Trash2 size={13} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= TAB 3: IPD WARDS & BEDS ================= */}
        {activeTab === "beds" && (
          <div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "16px", marginBottom: "22px" }}>
              {["ICU", "Private Room", "General Ward"].map((ward) => {
                const wardBeds = beds.filter((b) => b.ward_type === ward);
                const avail = wardBeds.filter((b) => b.status === "Available").length;
                return (
                  <div key={ward} style={{ ...cardStyle, borderLeft: "4px solid #0891b2" }}>
                    <div style={{ fontSize: "13px", color: "#64748b", fontWeight: "700" }}>{ward}</div>
                    <div style={{ fontSize: "24px", fontWeight: "800", color: "#0f172a", margin: "6px 0" }}>
                      {avail} <span style={{ fontSize: "14px", fontWeight: "600", color: "#059669" }}>Available</span> / {wardBeds.length} Total
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
              {beds.map((bed) => {
                const isOccupied = bed.status === "Occupied";
                const isCleaning = bed.status === "Cleaning";
                const borderCol = isOccupied ? "#e11d48" : isCleaning ? "#d97706" : "#10b981";
                const badgeBg = isOccupied ? "#ffe4e6" : isCleaning ? "#fef3c7" : "#dcfce7";
                const badgeFg = isOccupied ? "#be123c" : isCleaning ? "#92400e" : "#166534";

                return (
                  <div key={bed.id} style={{ ...cardStyle, borderTop: `4px solid ${borderCol}`, display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                    <div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" }}>
                        <span style={{ fontWeight: "800", fontSize: "16px", color: "#0f172a" }}>{bed.bed_number}</span>
                        <span style={{ backgroundColor: badgeBg, color: badgeFg, padding: "3px 9px", borderRadius: "20px", fontSize: "11px", fontWeight: "700" }}>
                          {bed.status}
                        </span>
                      </div>
                      <div style={{ fontSize: "12px", color: "#0891b2", fontWeight: "700" }}>{bed.ward_type} • ₹{bed.daily_charge}/day</div>
                      <div style={{ marginTop: "12px", padding: "8px 10px", borderRadius: "8px", backgroundColor: "#f8fafc", fontSize: "13px", color: isOccupied ? "#0f172a" : "#94a3b8", fontWeight: isOccupied ? "700" : "500" }}>
                        {isOccupied ? `Patient: ${bed.patient_name}` : "No Patient Assigned"}
                      </div>
                    </div>

                    <div style={{ marginTop: "14px" }}>
                      {bed.status === "Available" && (
                        <button
                          onClick={() => { setAdmitModalBed(bed); setAdmitPatientName(""); }}
                          style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "none", background: "linear-gradient(135deg, #0891b2, #0284c7)", color: "white", fontWeight: "700", fontSize: "12.5px", cursor: "pointer" }}
                        >
                          + Admit Patient
                        </button>
                      )}
                      {isOccupied && (
                        <button
                          onClick={() => handleBedAction(bed, "Cleaning")}
                          style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1px solid #fecdd3", backgroundColor: "#fff1f2", color: "#be123c", fontWeight: "700", fontSize: "12.5px", cursor: "pointer" }}
                        >
                          Discharge Patient
                        </button>
                      )}
                      {isCleaning && (
                        <button
                          onClick={() => handleBedAction(bed, "Available")}
                          style={{ width: "100%", padding: "8px", borderRadius: "8px", border: "1px solid #fde68a", backgroundColor: "#fffbeb", color: "#b45309", fontWeight: "700", fontSize: "12.5px", cursor: "pointer" }}
                        >
                          Mark Sanitized & Ready
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 4: DOCTORS & SCHEDULES ================= */}
        {activeTab === "doctors" && (
          <div>
            {isAdmin && (
              <div style={{ ...cardStyle, marginBottom: "20px", borderTop: "4px solid #7c3aed" }}>
                <h3 style={{ margin: "0 0 14px", fontSize: "15.5px", fontWeight: "700" }}>Add Specialist Doctor (Admin Only)</h3>
                <form onSubmit={handleAddDoctor} style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr 1fr 0.8fr 1.2fr auto", gap: "10px" }}>
                  <input placeholder="Doctor Name (e.g. Dr. R.K. Malhotra)" value={docForm.name} onChange={(e) => setDocForm({ ...docForm, name: e.target.value })} style={inputStyle} required />
                  <select value={docForm.department} onChange={(e) => setDocForm({ ...docForm, department: e.target.value })} style={inputStyle}>
                    {departments.map((d) => <option key={d}>{d}</option>)}
                  </select>
                  <input placeholder="Qualification (MD / DM)" value={docForm.qualification} onChange={(e) => setDocForm({ ...docForm, qualification: e.target.value })} style={inputStyle} required />
                  <input type="number" placeholder="Fee (₹)" value={docForm.consultation_fee} onChange={(e) => setDocForm({ ...docForm, consultation_fee: e.target.value })} style={inputStyle} required />
                  <input placeholder="OPD Timing" value={docForm.timing} onChange={(e) => setDocForm({ ...docForm, timing: e.target.value })} style={inputStyle} required />
                  <button type="submit" style={{ ...btnPrimary, background: "linear-gradient(135deg, #7c3aed 0%, #9333ea 100%)" }}>
                    <Plus size={16} /> Add
                  </button>
                </form>
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "18px" }}>
              {doctors.map((doc) => {
                const theme = DEPT_COLORS[doc.department] || DEPT_COLORS["General Medicine"];
                return (
                  <div key={doc.id} style={{ ...cardStyle, borderTop: `4px solid ${theme.bar}`, position: "relative" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                      <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                        <div style={{ width: "42px", height: "42px", borderRadius: "12px", backgroundColor: theme.bg, color: theme.text, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "800", fontSize: "15px" }}>
                          {doc.name.replace("Dr. ", "").slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <h4 style={{ margin: 0, fontSize: "15.5px", color: "#0f172a", fontWeight: "700" }}>{doc.name}</h4>
                          <div style={{ fontSize: "12px", color: theme.text, fontWeight: "700", marginTop: "2px" }}>{doc.department} • {doc.qualification}</div>
                        </div>
                      </div>
                      <span style={{ padding: "4px 10px", borderRadius: "20px", fontSize: "11px", fontWeight: "700", backgroundColor: doc.status === "Available" ? "#dcfce7" : "#ffe4e6", color: doc.status === "Available" ? "#166534" : "#be123c" }}>
                        {doc.status}
                      </span>
                    </div>
                    <div style={{ margin: "16px 0", fontSize: "13px", color: "#475569", display: "flex", flexDirection: "column", gap: "6px", backgroundColor: "#f8fafc", padding: "10px 12px", borderRadius: "10px" }}>
                      <div><Clock size={13} color={theme.bar} style={{ verticalAlign: "middle", marginRight: "6px" }} />{doc.timing}</div>
                      <div><IndianRupee size={13} color="#059669" style={{ verticalAlign: "middle", marginRight: "6px" }} />Consultation Fee: <strong style={{ color: "#0f172a" }}>₹{doc.consultation_fee}</strong></div>
                    </div>
                    <button
                      onClick={() => toggleDoctorStatus(doc)}
                      style={{ width: "100%", padding: "9px", borderRadius: "8px", border: `1px solid ${theme.border}`, backgroundColor: theme.bg, cursor: "pointer", fontSize: "12.5px", fontWeight: "700", color: theme.text }}
                    >
                      Switch to {doc.status === "Available" ? "On Leave" : "Available"}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* ================= TAB 5: PATIENTS 360 DIRECTORY ================= */}
        {activeTab === "patients" && (
          <div style={{ ...cardStyle, padding: 0, overflow: "hidden", borderTop: "4px solid #d97706" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px", textAlign: "left" }}>
              <thead style={{ backgroundColor: "#fffbeb", color: "#92400e", borderBottom: "2px solid #fde68a" }}>
                <tr>
                  <th style={thStyle}>Patient ID</th>
                  <th style={thStyle}>Full Name</th>
                  <th style={thStyle}>Age / Gender</th>
                  <th style={thStyle}>Blood Group</th>
                  <th style={thStyle}>Phone</th>
                  <th style={thStyle}>City</th>
                  <th style={thStyle}>360° Record</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                    <td style={{ ...tdStyle, fontWeight: "800", color: "#d97706" }}>PT-{String(p.id).padStart(4, "0")}</td>
                    <td style={{ ...tdStyle, fontWeight: "700", color: "#0f172a" }}>{p.patient_name}</td>
                    <td style={tdStyle}>{p.age} Yrs • {p.gender}</td>
                    <td style={tdStyle}><span style={{ backgroundColor: "#ffe4e6", color: "#be123c", padding: "4px 10px", borderRadius: "20px", fontWeight: "800", fontSize: "12px" }}>{p.blood_group}</span></td>
                    <td style={tdStyle}>{p.phone}</td>
                    <td style={tdStyle}><span style={{ backgroundColor: "#e0f2fe", color: "#0369a1", padding: "3px 9px", borderRadius: "6px", fontSize: "12px", fontWeight: "600" }}>{p.city}</span></td>
                    <td style={tdStyle}>
                      <button
                        onClick={() => setSelectedPatient(p)}
                        style={{ backgroundColor: "#fef3c7", color: "#b45309", border: "1px solid #fcd34d", padding: "5px 10px", borderRadius: "7px", fontSize: "12px", fontWeight: "700", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "5px" }}
                      >
                        <Eye size={13} /> View History
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* ================= TAB 6: BILLING & INVOICES ================= */}
        {activeTab === "billing" && (
          <div>
            <div style={{ ...cardStyle, marginBottom: "20px", borderTop: "4px solid #059669" }}>
              <h3 style={{ margin: "0 0 14px", fontSize: "15.5px", fontWeight: "700" }}>Generate Patient Invoice</h3>
              <form onSubmit={handleCreateInvoice} style={{ display: "grid", gridTemplateColumns: "1.5fr 1.2fr 0.8fr 0.8fr 1fr auto", gap: "10px" }}>
                <input placeholder="Patient Name" value={invForm.patient_name} onChange={(e) => setInvForm({ ...invForm, patient_name: e.target.value })} style={inputStyle} required />
                <select value={invForm.doctor_name} onChange={(e) => setInvForm({ ...invForm, doctor_name: e.target.value })} style={inputStyle}>
                  {doctors.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}
                </select>
                <input type="number" placeholder="OPD Fee (₹)" value={invForm.consultation_fee} onChange={(e) => setInvForm({ ...invForm, consultation_fee: e.target.value })} style={inputStyle} required />
                <input type="number" placeholder="Lab Charges (₹)" value={invForm.lab_charges} onChange={(e) => setInvForm({ ...invForm, lab_charges: e.target.value })} style={inputStyle} />
                <select value={invForm.payment_status} onChange={(e) => setInvForm({ ...invForm, payment_status: e.target.value })} style={inputStyle}>
                  <option value="Paid">Paid</option>
                  <option value="Pending">Pending</option>
                </select>
                <button type="submit" style={{ ...btnPrimary, background: "linear-gradient(135deg, #059669 0%, #10b981 100%)" }}>
                  <Plus size={16} /> Create Bill
                </button>
              </form>
            </div>

            <div style={{ ...cardStyle, padding: 0, overflow: "hidden" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13.5px", textAlign: "left" }}>
                <thead style={{ backgroundColor: "#ecfdf5", color: "#065f46", borderBottom: "2px solid #a7f3d0" }}>
                  <tr>
                    <th style={thStyle}>Invoice #</th>
                    <th style={thStyle}>Patient</th>
                    <th style={thStyle}>Doctor</th>
                    <th style={thStyle}>OPD Fee</th>
                    <th style={thStyle}>Lab Charges</th>
                    <th style={thStyle}>Total Amount</th>
                    <th style={thStyle}>Payment</th>
                    <th style={thStyle}>Receipt</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id} style={{ borderBottom: "1px solid #f1f5f9" }}>
                      <td style={{ ...tdStyle, fontWeight: "800", color: "#059669" }}>INV-{String(inv.id).padStart(4, "0")}</td>
                      <td style={{ ...tdStyle, fontWeight: "700" }}>{inv.patient_name}</td>
                      <td style={tdStyle}>{inv.doctor_name}</td>
                      <td style={tdStyle}>₹{inv.consultation_fee}</td>
                      <td style={tdStyle}>₹{inv.lab_charges}</td>
                      <td style={{ ...tdStyle, fontWeight: "800", color: "#0f172a" }}>₹{inv.total_amount}</td>
                      <td style={tdStyle}>
                        <button
                          onClick={() => toggleInvoicePaid(inv)}
                          style={{
                            padding: "5px 12px",
                            borderRadius: "20px",
                            border: "none",
                            fontWeight: "700",
                            fontSize: "12px",
                            cursor: "pointer",
                            backgroundColor: inv.payment_status === "Paid" ? "#dcfce7" : "#fef3c7",
                            color: inv.payment_status === "Paid" ? "#166534" : "#92400e"
                          }}
                        >
                          {inv.payment_status}
                        </button>
                      </td>
                      <td style={tdStyle}>
                        <button
                          onClick={() => printReceipt(`Tax Invoice — INV-${String(inv.id).padStart(4, "0")}`, [
                            ["Invoice ID", `INV-${String(inv.id).padStart(4, "0")}`],
                            ["Patient Name", inv.patient_name],
                            ["Consulting Doctor", inv.doctor_name],
                            ["Consultation Fee", `₹${inv.consultation_fee}`],
                            ["Lab / Diagnostics", `₹${inv.lab_charges}`],
                            ["Total Paid", `₹${inv.total_amount}`],
                            ["Payment Status", inv.payment_status]
                          ])}
                          style={{ background: "linear-gradient(135deg, #059669, #0284c7)", color: "white", border: "none", padding: "6px 12px", borderRadius: "7px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                        >
                          <Printer size={13} /> Print Bill
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* ==================== MODAL 1: DIGITAL PRESCRIPTION (RX) ==================== */}
      {rxModalApt && (
        <div style={modalBackdrop}>
          <div style={modalBox}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h3 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>
                Digital Prescription — {rxModalApt.patient_name}
              </h3>
              <button onClick={() => setRxModalApt(null)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={20} color="#64748b" />
              </button>
            </div>
            <p style={{ fontSize: "12.5px", color: "#64748b", margin: "0 0 14px" }}>
              Doctor: <strong>{rxModalApt.doctor_name}</strong> ({rxModalApt.department}) • Symptoms: {rxModalApt.symptoms || "N/A"}
            </p>
            <form onSubmit={handleSavePrescription}>
              <label style={labelStyle}>Clinical Diagnosis</label>
              <input
                placeholder="e.g. Acute Viral Fever / Hypertension"
                value={rxForm.diagnosis}
                onChange={(e) => setRxForm({ ...rxForm, diagnosis: e.target.value })}
                style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: "12px" }}
                required
              />
              <label style={labelStyle}>Rx Medicines & Dosage</label>
              <textarea
                rows={4}
                placeholder={"1. Tab. Paracetamol 650mg (1-0-1 after food)\n2. Cap. Pantoprazole 40mg (1-0-0 empty stomach)"}
                value={rxForm.medicines}
                onChange={(e) => setRxForm({ ...rxForm, medicines: e.target.value })}
                style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: "12px", fontFamily: "inherit" }}
                required
              />
              <label style={labelStyle}>Next Follow-up</label>
              <input
                placeholder="e.g. After 7 Days"
                value={rxForm.follow_up_date}
                onChange={(e) => setRxForm({ ...rxForm, follow_up_date: e.target.value })}
                style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: "16px" }}
              />
              <button type="submit" style={{ ...btnPrimary, width: "100%", justifyContent: "center", background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }}>
                Save Rx & Mark Completed
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 2: ADMIT PATIENT TO BED ==================== */}
      {admitModalBed && (
        <div style={modalBackdrop}>
          <div style={modalBox}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h3 style={{ margin: 0, fontSize: "17px", color: "#0f172a" }}>
                Admit Patient to {admitModalBed.bed_number} ({admitModalBed.ward_type})
              </h3>
              <button onClick={() => setAdmitModalBed(null)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={20} color="#64748b" />
              </button>
            </div>
            <form onSubmit={handleAdmitBed}>
              <label style={labelStyle}>Patient Full Name</label>
              <input
                placeholder="Enter admitted patient name"
                value={admitPatientName}
                onChange={(e) => setAdmitPatientName(e.target.value)}
                style={{ ...inputStyle, width: "100%", boxSizing: "border-box", marginBottom: "16px" }}
                required
              />
              <button type="submit" style={{ ...btnPrimary, width: "100%", justifyContent: "center", background: "linear-gradient(135deg, #0891b2, #0284c7)" }}>
                Confirm Admission (₹{admitModalBed.daily_charge}/day)
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== MODAL 3: PATIENT 360° HISTORY ==================== */}
      {selectedPatient && (
        <div style={modalBackdrop}>
          <div style={{ ...modalBox, maxWidth: "560px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <div>
                <h3 style={{ margin: 0, fontSize: "18px", color: "#0f172a" }}>{selectedPatient.patient_name}</h3>
                <div style={{ fontSize: "12.5px", color: "#64748b" }}>
                  PT-{String(selectedPatient.id).padStart(4, "0")} • {selectedPatient.age} Yrs ({selectedPatient.gender}) • Blood: <strong>{selectedPatient.blood_group}</strong>
                </div>
              </div>
              <button onClick={() => setSelectedPatient(null)} style={{ background: "none", border: "none", cursor: "pointer" }}>
                <X size={20} color="#64748b" />
              </button>
            </div>

            <h4 style={{ fontSize: "13.5px", color: "#0f4c81", margin: "14px 0 8px" }}>OPD Visits & Prescriptions</h4>
            {appointments.filter((a) => a.patient_name.toLowerCase() === selectedPatient.patient_name.toLowerCase()).length === 0 ? (
              <p style={{ fontSize: "13px", color: "#64748b" }}>No OPD consultations recorded yet.</p>
            ) : (
              appointments
                .filter((a) => a.patient_name.toLowerCase() === selectedPatient.patient_name.toLowerCase())
                .map((visit) => (
                  <div key={visit.id} style={{ padding: "10px 12px", borderRadius: "10px", backgroundColor: "#f8fafc", border: "1px solid #e2e8f0", marginBottom: "8px", fontSize: "13px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontWeight: "700" }}>
                      <span>{visit.doctor_name} ({visit.department})</span>
                      <StatusBadge status={visit.status} />
                    </div>
                    <div style={{ color: "#475569", marginTop: "4px" }}>Diagnosis: <strong>{visit.diagnosis || "Pending"}</strong></div>
                    {visit.medicines && <div style={{ color: "#0f172a", marginTop: "4px", whiteSpace: "pre-line", fontSize: "12px" }}>{visit.medicines}</div>}
                  </div>
                ))
            )}

            <h4 style={{ fontSize: "13.5px", color: "#059669", margin: "14px 0 8px" }}>Billing History</h4>
            {invoices.filter((i) => i.patient_name.toLowerCase() === selectedPatient.patient_name.toLowerCase()).length === 0 ? (
              <p style={{ fontSize: "13px", color: "#64748b" }}>No invoices generated yet.</p>
            ) : (
              invoices
                .filter((i) => i.patient_name.toLowerCase() === selectedPatient.patient_name.toLowerCase())
                .map((inv) => (
                  <div key={inv.id} style={{ display: "flex", justifyContent: "space-between", padding: "8px 12px", borderRadius: "8px", backgroundColor: "#ecfdf5", marginBottom: "6px", fontSize: "13px" }}>
                    <span>INV-{String(inv.id).padStart(4, "0")} • {inv.doctor_name}</span>
                    <strong>₹{inv.total_amount} ({inv.payment_status})</strong>
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ title, value, sub, icon: Icon, gradient }) {
  return (
    <div style={{ background: gradient, color: "white", padding: "20px", borderRadius: "16px", boxShadow: "0 10px 20px -5px rgba(15, 23, 42, 0.15)" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span style={{ fontSize: "13px", opacity: 0.9, fontWeight: "600" }}>{title}</span>
        <div style={{ backgroundColor: "rgba(255,255,255,0.2)", padding: "8px", borderRadius: "10px" }}>
          <Icon size={18} color="white" />
        </div>
      </div>
      <div style={{ fontSize: "28px", fontWeight: "800", margin: "10px 0 4px" }}>{value}</div>
      <div style={{ fontSize: "12px", opacity: 0.85 }}>{sub}</div>
    </div>
  );
}

function DeptBadge({ dept }) {
  const theme = DEPT_COLORS[dept] || { bg: "#f1f5f9", text: "#334155" };
  return (
    <span style={{ backgroundColor: theme.bg, color: theme.text, padding: "4px 9px", borderRadius: "6px", fontSize: "11.5px", fontWeight: "700" }}>
      {dept}
    </span>
  );
}

function StatusBadge({ status }) {
  const map = {
    Completed: { bg: "#dcfce7", fg: "#166534" },
    "In Consultation": { bg: "#dbeafe", fg: "#1e40af" },
    Waiting: { bg: "#fef3c7", fg: "#92400e" }
  };
  const s = map[status] || map.Waiting;
  return (
    <span style={{ backgroundColor: s.bg, color: s.fg, padding: "4px 10px", borderRadius: "20px", fontSize: "11.5px", fontWeight: "700" }}>
      {status}
    </span>
  );
}

const cardStyle = {
  backgroundColor: "white",
  padding: "20px",
  borderRadius: "16px",
  boxShadow: "0 4px 20px rgba(15, 23, 42, 0.04)"
};

const inputStyle = {
  padding: "10px 12px",
  borderRadius: "9px",
  border: "1px solid #cbd5e1",
  fontSize: "13.5px",
  outline: "none"
};

const labelStyle = {
  display: "block",
  fontSize: "12px",
  fontWeight: "700",
  color: "#334155",
  marginBottom: "5px"
};

const btnPrimary = {
  display: "inline-flex",
  alignItems: "center",
  gap: "6px",
  color: "white",
  border: "none",
  padding: "10px 18px",
  borderRadius: "9px",
  fontWeight: "700",
  fontSize: "13.5px",
  cursor: "pointer"
};

const modalBackdrop = {
  position: "fixed",
  inset: 0,
  backgroundColor: "rgba(15, 23, 42, 0.55)",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "20px",
  zIndex: 50
};

const modalBox = {
  backgroundColor: "white",
  width: "100%",
  maxWidth: "460px",
  borderRadius: "16px",
  padding: "24px",
  boxShadow: "0 20px 40px rgba(0,0,0,0.25)"
};

const thStyle = { padding: "12px 14px", fontSize: "12.5px", fontWeight: "700" };
const tdStyle = { padding: "12px 14px" };