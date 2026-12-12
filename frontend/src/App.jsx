import React, { useState, useEffect } from "react";
import {
  Activity, Users, Calendar, BedDouble, Stethoscope, Receipt,
  LogOut, Plus, CheckCircle2, Clock, FileText, Printer, Search,
  Download, ShieldCheck, UserCheck, Building2, TrendingUp
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  AreaChart, Area, CartesianGrid
} from "recharts";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export default function App() {
  const [user, setUser] = useState(null);
  const [email, setEmail] = useState("admin@patelhospital.com");
  const [password, setPassword] = useState("Admin@123");
  const [loginError, setLoginError] = useState("");
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [activeTab, setActiveTab] = useState("dashboard");
  const [analytics, setAnalytics] = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [patients, setPatients] = useState([]);
  const [beds, setBeds] = useState([]);
  const [invoices, setInvoices] = useState([]);

  // Filters & Modals
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedRxApt, setSelectedRxApt] = useState(null);
  const [printRxApt, setPrintRxApt] = useState(null);
  const [printInvoice, setPrintInvoice] = useState(null);
  const [showDoctorModal, setShowDoctorModal] = useState(false);
  const [selectedBed, setSelectedBed] = useState(null);
  const [admitPatientName, setAdmitPatientName] = useState("");

  // Booking Form State
  const [bookingForm, setBookingForm] = useState({
    patient_name: "", age: "", gender: "Male", phone: "",
    department: "General Medicine", doctor_id: "", symptoms: ""
  });

  // Consultation Form State
  const [consultForm, setConsultForm] = useState({
    status: "Completed", diagnosis: "", medicines: "", follow_up_date: "After 7 Days", lab_charges: 0
  });

  // Doctor Form State
  const [doctorForm, setDoctorForm] = useState({
    name: "", department: "Cardiology", qualification: "", consultation_fee: 700, timing: "10:00 AM - 04:00 PM"
  });

  // Fast Single-Call Bootstrap with Automatic Fallback
  const loadAllData = async () => {
    setSyncing(true);
    try {
      const bootRes = await fetch(`${API_URL}/bootstrap`);
      if (bootRes.ok) {
        const data = await bootRes.json();
        setAnalytics(data.analytics);
        setAppointments(data.appointments || []);
        setDoctors(data.doctors || []);
        setPatients(data.patients || []);
        setBeds(data.beds || []);
        setInvoices(data.invoices || []);
        setSyncing(false);
        return;
      }

      // Fallback if /bootstrap is still deploying
      const [aptRes, docRes, patRes, bedRes, invRes] = await Promise.all([
        fetch(`${API_URL}/appointments`),
        fetch(`${API_URL}/doctors`),
        fetch(`${API_URL}/patients`),
        fetch(`${API_URL}/beds`),
        fetch(`${API_URL}/invoices`),
      ]);
      if (aptRes.ok) setAppointments(await aptRes.json());
      if (docRes.ok) setDoctors(await docRes.json());
      if (patRes.ok) setPatients(await patRes.json());
      if (bedRes.ok) setBeds(await bedRes.json());
      if (invRes.ok) setInvoices(await invRes.json());
    } catch (err) {
      console.error("Failed to fetch HMS data:", err);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (user) {
      setActiveTab(user.role === "Admin" ? "dashboard" : "opd");
      loadAllData();
    }
  }, [user]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setLoginError("");
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Login failed");
      setUser(data);
    } catch (err) {
      setLoginError(err.message || "Backend server waking up—please click Sign In again.");
    } finally {
      setLoading(false);
    }
  };

  const handleBookToken = async (e) => {
    e.preventDefault();
    const chosenDocId = bookingForm.doctor_id || doctors[0]?.id;
    const chosenDoc = doctors.find((d) => String(d.id) === String(chosenDocId));
    await fetch(`${API_URL}/appointments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...bookingForm,
        age: Number(bookingForm.age),
        doctor_id: Number(chosenDocId),
        department: chosenDoc ? chosenDoc.department : bookingForm.department
      })
    });
    setShowBookingModal(false);
    setBookingForm({
      patient_name: "", age: "", gender: "Male", phone: "",
      department: "General Medicine", doctor_id: "", symptoms: ""
    });
    loadAllData();
  };

  const openConsultModal = (apt) => {
    setSelectedRxApt(apt);
    setConsultForm({
      status: apt.status === "Waiting" ? "Completed" : apt.status,
      diagnosis: apt.diagnosis || "",
      medicines: apt.medicines || "1. Tab. Paracetamol 650mg (1-0-1)\n2. Cap. Pantoprazole 40mg (1-0-0)",
      follow_up_date: apt.follow_up_date || "After 7 Days",
      lab_charges: 0
    });
  };

  const handleSaveConsult = async (e) => {
    e.preventDefault();
    await fetch(`${API_URL}/appointments/${selectedRxApt.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...consultForm, lab_charges: Number(consultForm.lab_charges) })
    });
    setSelectedRxApt(null);
    loadAllData();
  };

  const handleQuickStatus = async (apt, newStatus) => {
    await fetch(`${API_URL}/appointments/${apt.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: newStatus,
        diagnosis: apt.diagnosis || "",
        medicines: apt.medicines || "",
        follow_up_date: apt.follow_up_date || "",
        lab_charges: 0
      })
    });
    loadAllData();
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    await fetch(`${API_URL}/doctors`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...doctorForm, consultation_fee: Number(doctorForm.consultation_fee) })
    });
    setShowDoctorModal(false);
    setDoctorForm({ name: "", department: "Cardiology", qualification: "", consultation_fee: 700, timing: "10:00 AM - 04:00 PM" });
    loadAllData();
  };

  const toggleDoctorStatus = async (doc) => {
    const nextStatus = doc.status === "Available" ? "On Leave" : "Available";
    await fetch(`${API_URL}/doctors/${doc.id}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus })
    });
    loadAllData();
  };

  const handleAdmitBed = async (e) => {
    e.preventDefault();
    if (!admitPatientName.trim()) return;
    await fetch(`${API_URL}/beds/${selectedBed.id}/assign`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ patient_name: admitPatientName })
    });
    setSelectedBed(null);
    setAdmitPatientName("");
    loadAllData();
  };

  const handleDischargeBed = async (bed) => {
    const daysInput = window.prompt(`Discharge ${bed.patient_name} from ${bed.bed_number}.\nEnter number of days admitted:`, "2");
    if (daysInput === null) return;
    await fetch(`${API_URL}/beds/${bed.id}/release`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ days_admitted: Number(daysInput) || 1 })
    });
    loadAllData();
  };

  const handleMarkPaid = async (invId) => {
    await fetch(`${API_URL}/invoices/${invId}/status`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payment_status: "Paid" })
    });
    loadAllData();
  };

  const exportAppointmentsCSV = () => {
    const headers = ["Token", "Patient Name", "Age", "Gender", "Phone", "Department", "Doctor", "Diagnosis", "Status"];
    const rows = appointments.map((a) => [
      `OPD-${a.id}`, `"${a.patient_name}"`, a.age, a.gender, a.phone, `"${a.department}"`, `"${a.doctor_name}"`, `"${a.diagnosis || ""}"`, a.status
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Patel_Hospital_OPD_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
  };

  // ==================== LOGIN SCREEN ====================
  if (!user) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="login-brand">
            <div className="brand-icon"><Activity size={28} /></div>
            <div>
              <h1>Patel Hospital HMS</h1>
              <p>Enterprise Healthcare ERP v2.5</p>
            </div>
          </div>

          <p className="login-subtitle">
            Sign in with <strong>Admin</strong> (Full Analytics & Doctors Control) or <strong>Receptionist</strong> (OPD, Wards & Billing Desk) credentials.
          </p>

          {loginError && <div className="error-banner">{loginError}</div>}

          <form onSubmit={handleLogin} className="login-form">
            <label>Email Address</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />

            <label>Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />

            <button type="submit" className="btn-primary full-btn" disabled={loading}>
              {loading ? "Connecting to Cloud DB..." : "Sign In to Dashboard"}
            </button>
          </form>

          <div className="demo-box">
            <span>QUICK DEMO ACCESS (ROLE-BASED LOGIN)</span>
            <div className="demo-buttons">
              <button
                type="button"
                className="btn-demo admin"
                onClick={() => { setEmail("admin@patelhospital.com"); setPassword("Admin@123"); }}
              >
                <ShieldCheck size={15} /> Fill Admin (Full Access)
              </button>
              <button
                type="button"
                className="btn-demo staff"
                onClick={() => { setEmail("staff@patelhospital.com"); setPassword("Staff@123"); }}
              >
                <UserCheck size={15} /> Fill Staff (OPD Desk)
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Filtered Appointments
  const filteredAppointments = appointments.filter((a) => {
    const matchesSearch =
      a.patient_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.doctor_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      a.phone.includes(searchTerm);
    const matchesStatus = statusFilter === "All" || a.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const totalRevenue = invoices.filter((i) => i.payment_status === "Paid").reduce((acc, i) => acc + Number(i.total_amount), 0);
  const pendingRevenue = invoices.filter((i) => i.payment_status === "Pending").reduce((acc, i) => acc + Number(i.total_amount), 0);

  return (
    <div className="hms-shell">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="brand-icon"><Activity size={24} /></div>
          <div>
            <h2>Patel Hospital</h2>
            <span>HMS Enterprise v2.5</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          {user.role === "Admin" && (
            <button className={activeTab === "dashboard" ? "active" : ""} onClick={() => setActiveTab("dashboard")}>
              <TrendingUp size={18} /> Analytics & Overview
            </button>
          )}
          <button className={activeTab === "opd" ? "active" : ""} onClick={() => setActiveTab("opd")}>
            <Calendar size={18} /> OPD Queue & Rx
          </button>
          <button className={activeTab === "ipd" ? "active" : ""} onClick={() => setActiveTab("ipd")}>
            <BedDouble size={18} /> IPD Wards & Beds
          </button>
          <button className={activeTab === "doctors" ? "active" : ""} onClick={() => setActiveTab("doctors")}>
            <Stethoscope size={18} /> Doctors & Schedules
          </button>
          <button className={activeTab === "patients" ? "active" : ""} onClick={() => setActiveTab("patients")}>
            <Users size={18} /> Patients 360° Directory
          </button>
          <button className={activeTab === "billing" ? "active" : ""} onClick={() => setActiveTab("billing")}>
            <Receipt size={18} /> Billing & Invoices
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="user-badge">
            <strong>{user.full_name}</strong>
            <span>• {user.role} • {syncing ? "Syncing..." : "Active Session"}</span>
          </div>
          <button className="btn-logout" onClick={() => setUser(null)}>
            <LogOut size={16} /> Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-area">
        <header className="topbar">
          <div>
            <h1>
              {activeTab === "dashboard" && "Analytics & Overview"}
              {activeTab === "opd" && "OPD Queue & Digital Rx"}
              {activeTab === "ipd" && "IPD Wards & Beds"}
              {activeTab === "doctors" && "Doctors & Schedules"}
              {activeTab === "patients" && "Patients 360° Directory"}
              {activeTab === "billing" && "Billing & Invoices"}
              <span className="role-pill">{user.role} View</span>
              {syncing && <span className="role-pill" style={{ background: "#dbeafe", color: "#1d4ed8" }}>Syncing DB...</span>}
            </h1>
            <p>Patel Hospital, Civil Lines, Jalandhar • Real-Time Hospital Operations</p>
          </div>
          <div className="topbar-actions">
            <button className="btn-outline" onClick={exportAppointmentsCSV}>
              <Download size={16} /> Export OPD CSV
            </button>
            <button className="btn-primary" onClick={() => setShowBookingModal(true)}>
              <Plus size={16} /> Book OPD Token
            </button>
          </div>
        </header>

        {/* TAB 1: ANALYTICS (ADMIN ONLY) */}
        {activeTab === "dashboard" && user.role === "Admin" && (
          <div className="tab-content">
            <div className="kpi-grid">
              <div className="kpi-card blue">
                <span>Total OPD Visits</span>
                <h3>{appointments.length}</h3>
                <small>{appointments.filter((a) => a.status === "Waiting").length} Waiting • {appointments.filter((a) => a.status === "Completed").length} Completed</small>
              </div>
              <div className="kpi-card green">
                <span>Collected Revenue</span>
                <h3>₹{totalRevenue.toLocaleString()}</h3>
                <small>₹{pendingRevenue.toLocaleString()} Pending Invoices</small>
              </div>
              <div className="kpi-card purple">
                <span>IPD Bed Occupancy</span>
                <h3>{beds.filter((b) => b.status === "Occupied").length} / {beds.length}</h3>
                <small>{beds.filter((b) => b.status === "Available").length} Beds Ready for Admission</small>
              </div>
              <div className="kpi-card amber">
                <span>Active Specialists</span>
                <h3>{doctors.filter((d) => d.status === "Available").length} / {doctors.length}</h3>
                <small>{patients.length} Registered Patients</small>
              </div>
            </div>

            {analytics && (
              <div className="charts-grid">
                <div className="panel-card">
                  <h3>Department-Wise Patient Load</h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={analytics.department_chart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="department" fontSize={12} />
                      <YAxis allowDecimals={false} fontSize={12} />
                      <Tooltip />
                      <Bar dataKey="patients" fill="#2563eb" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="panel-card">
                  <h3>Daily OPD Footfall Trend</h3>
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={analytics.daily_trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="day" fontSize={12} />
                      <YAxis allowDecimals={false} fontSize={12} />
                      <Tooltip />
                      <Area type="monotone" dataKey="visits" stroke="#0d9488" fill="#ccfbf1" strokeWidth={2} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: OPD QUEUE & DIGITAL RX */}
        {activeTab === "opd" && (
          <div className="tab-content">
            <div className="toolbar">
              <div className="search-box">
                <Search size={16} />
                <input
                  placeholder="Search patient, doctor, or phone..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="filter-pills">
                {["All", "Waiting", "In Consultation", "Completed"].map((st) => (
                  <button
                    key={st}
                    className={statusFilter === st ? "pill active" : "pill"}
                    onClick={() => setStatusFilter(st)}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="panel-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Token</th>
                    <th>Patient Details</th>
                    <th>Consultant & Dept</th>
                    <th>Clinical Notes / Diagnosis</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAppointments.map((apt) => (
                    <tr key={apt.id}>
                      <td><strong>OPD-{apt.id}</strong></td>
                      <td>
                        <strong>{apt.patient_name}</strong>
                        <div className="sub-text">{apt.age}y • {apt.gender} • {apt.phone}</div>
                      </td>
                      <td>
                        <strong>{apt.doctor_name}</strong>
                        <div className="sub-text">{apt.department}</div>
                      </td>
                      <td>
                        {apt.diagnosis ? (
                          <span className="diag-tag">{apt.diagnosis}</span>
                        ) : (
                          <span className="sub-text">{apt.symptoms || "Routine Checkup"}</span>
                        )}
                      </td>
                      <td>
                        <span className={`status-badge ${apt.status.toLowerCase().replace(" ", "-")}`}>
                          {apt.status}
                        </span>
                      </td>
                      <td className="action-cell">
                        {apt.status === "Waiting" && (
                          <button className="btn-sm info" onClick={() => handleQuickStatus(apt, "In Consultation")}>
                            Call In
                          </button>
                        )}
                        <button className="btn-sm primary" onClick={() => openConsultModal(apt)}>
                          <FileText size={14} /> Write Rx
                        </button>
                        {apt.diagnosis && (
                          <button className="btn-sm outline" onClick={() => setPrintRxApt(apt)}>
                            <Printer size={14} /> Print Rx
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

        {/* TAB 3: IPD WARDS & BEDS */}
        {activeTab === "ipd" && (
          <div className="tab-content">
            <div className="kpi-grid three">
              {["ICU", "Private Room", "General Ward"].map((ward) => {
                const wardBeds = beds.filter((b) => b.ward_type === ward);
                const avail = wardBeds.filter((b) => b.status === "Available").length;
                return (
                  <div className="kpi-card" key={ward}>
                    <span>{ward}</span>
                    <h3>{avail} <small style={{ color: "#16a34a" }}>Available</small> / {wardBeds.length} Total</h3>
                  </div>
                );
              })}
            </div>

            <div className="beds-grid">
              {beds.map((bed) => (
                <div key={bed.id} className={`bed-card ${bed.status.toLowerCase()}`}>
                  <div className="bed-top">
                    <strong>{bed.bed_number}</strong>
                    <span className={`status-badge ${bed.status.toLowerCase()}`}>{bed.status}</span>
                  </div>
                  <div className="bed-meta">{bed.ward_type} • ₹{bed.daily_charge}/day</div>
                  <div className="bed-patient">
                    {bed.patient_name ? `Patient: ${bed.patient_name}` : "Ready for Admission"}
                  </div>
                  <div className="bed-actions">
                    {bed.status !== "Occupied" ? (
                      <button className="btn-sm primary full-btn" onClick={() => setSelectedBed(bed)}>
                        Admit Patient
                      </button>
                    ) : (
                      <button className="btn-sm danger full-btn" onClick={() => handleDischargeBed(bed)}>
                        Discharge & Bill
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: DOCTORS & SCHEDULES */}
        {activeTab === "doctors" && (
          <div className="tab-content">
            {user.role === "Admin" && (
              <div style={{ marginBottom: "16px", display: "flex", justifyContent: "flex-end" }}>
                <button className="btn-primary" onClick={() => setShowDoctorModal(true)}>
                  <Plus size={16} /> Add Specialist Doctor
                </button>
              </div>
            )}

            <div className="doctors-grid">
              {doctors.map((doc) => (
                <div className="doctor-card" key={doc.id}>
                  <div className="doc-header">
                    <div>
                      <h3>{doc.name}</h3>
                      <span className="dept-chip">{doc.department}</span>
                    </div>
                    <span className={`status-badge ${doc.status === "Available" ? "completed" : "waiting"}`}>
                      {doc.status}
                    </span>
                  </div>
                  <p className="sub-text">{doc.qualification}</p>
                  <div className="doc-footer">
                    <span><Clock size={14} /> {doc.timing}</span>
                    <strong>₹{doc.consultation_fee} Fee</strong>
                  </div>
                  {user.role === "Admin" && (
                    <button className="btn-outline full-btn" style={{ marginTop: "12px" }} onClick={() => toggleDoctorStatus(doc)}>
                      Toggle Availability
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: PATIENTS DIRECTORY */}
        {activeTab === "patients" && (
          <div className="tab-content">
            <div className="panel-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>UHID</th>
                    <th>Patient Name</th>
                    <th>Age / Gender</th>
                    <th>Blood Group</th>
                    <th>Phone</th>
                    <th>City</th>
                  </tr>
                </thead>
                <tbody>
                  {patients.map((p) => (
                    <tr key={p.id}>
                      <td><strong>UHID-{1000 + p.id}</strong></td>
                      <td><strong>{p.patient_name}</strong></td>
                      <td>{p.age} yrs • {p.gender}</td>
                      <td><span className="blood-badge">{p.blood_group || "O+"}</span></td>
                      <td>{p.phone}</td>
                      <td>{p.city || "Jalandhar"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 6: BILLING & INVOICES */}
        {activeTab === "billing" && (
          <div className="tab-content">
            <div className="panel-card">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice #</th>
                    <th>Patient</th>
                    <th>Service / Doctor</th>
                    <th>Base Fee</th>
                    <th>Lab / Extras</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={inv.id}>
                      <td><strong>INV-{202600 + inv.id}</strong></td>
                      <td><strong>{inv.patient_name}</strong></td>
                      <td>{inv.doctor_name}</td>
                      <td>₹{inv.consultation_fee}</td>
                      <td>₹{inv.lab_charges}</td>
                      <td><strong>₹{inv.total_amount}</strong></td>
                      <td>
                        <span className={`status-badge ${inv.payment_status === "Paid" ? "completed" : "waiting"}`}>
                          {inv.payment_status}
                        </span>
                      </td>
                      <td className="action-cell">
                        {inv.payment_status === "Pending" && (
                          <button className="btn-sm primary" onClick={() => handleMarkPaid(inv.id)}>
                            <CheckCircle2 size={14} /> Collect Cash/UPI
                          </button>
                        )}
                        <button className="btn-sm outline" onClick={() => setPrintInvoice(inv)}>
                          <Printer size={14} /> Receipt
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

      {/* MODAL 1: BOOK OPD TOKEN */}
      {showBookingModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Book New OPD Appointment</h3>
            <form onSubmit={handleBookToken} className="modal-form">
              <input placeholder="Patient Full Name" required value={bookingForm.patient_name}
                onChange={(e) => setBookingForm({ ...bookingForm, patient_name: e.target.value })} />
              <div className="row-2">
                <input type="number" placeholder="Age" required value={bookingForm.age}
                  onChange={(e) => setBookingForm({ ...bookingForm, age: e.target.value })} />
                <select value={bookingForm.gender} onChange={(e) => setBookingForm({ ...bookingForm, gender: e.target.value })}>
                  <option>Male</option><option>Female</option><option>Other</option>
                </select>
              </div>
              <input placeholder="Mobile Number" required value={bookingForm.phone}
                onChange={(e) => setBookingForm({ ...bookingForm, phone: e.target.value })} />
              <select value={bookingForm.doctor_id} onChange={(e) => setBookingForm({ ...bookingForm, doctor_id: e.target.value })}>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.department} - ₹{d.consultation_fee})</option>
                ))}
              </select>
              <input placeholder="Chief Symptoms (e.g., Fever, Knee pain)" value={bookingForm.symptoms}
                onChange={(e) => setBookingForm({ ...bookingForm, symptoms: e.target.value })} />
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={() => setShowBookingModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Generate Token & Bill</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: DIGITAL RX */}
      {selectedRxApt && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Digital Consultation & Rx — {selectedRxApt.patient_name}</h3>
            <form onSubmit={handleSaveConsult} className="modal-form">
              <label>Clinical Diagnosis</label>
              <input required value={consultForm.diagnosis}
                onChange={(e) => setConsultForm({ ...consultForm, diagnosis: e.target.value })} />
              <label>Prescribed Medicines (Dosage)</label>
              <textarea rows="4" required value={consultForm.medicines}
                onChange={(e) => setConsultForm({ ...consultForm, medicines: e.target.value })} />
              <div className="row-2">
                <div>
                  <label>Follow-Up Advice</label>
                  <input value={consultForm.follow_up_date}
                    onChange={(e) => setConsultForm({ ...consultForm, follow_up_date: e.target.value })} />
                </div>
                <div>
                  <label>Lab / Diagnostics Fee (₹)</label>
                  <input type="number" value={consultForm.lab_charges}
                    onChange={(e) => setConsultForm({ ...consultForm, lab_charges: e.target.value })} />
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={() => setSelectedRxApt(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Rx & Complete</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PRINTABLE RX SLIP */}
      {printRxApt && (
        <div className="modal-backdrop">
          <div className="modal-card print-sheet">
            <div className="print-header">
              <Building2 size={28} color="#2563eb" />
              <div>
                <h2>PATEL HOSPITAL & SUPER SPECIALITY CENTRE</h2>
                <p>Civil Lines, Jalandhar, Punjab • Helpline: +91-181-2244556</p>
              </div>
            </div>
            <hr />
            <div className="print-meta">
              <span><strong>Patient:</strong> {printRxApt.patient_name} ({printRxApt.age}y/{printRxApt.gender})</span>
              <span><strong>Token:</strong> OPD-{printRxApt.id}</span>
              <span><strong>Consultant:</strong> {printRxApt.doctor_name} ({printRxApt.department})</span>
              <span><strong>Date:</strong> {new Date().toLocaleDateString()}</span>
            </div>
            <div className="rx-body">
              <p><strong>Diagnosis:</strong> {printRxApt.diagnosis}</p>
              <h4>℞ Prescribed Medications:</h4>
              <pre>{printRxApt.medicines}</pre>
              <p><strong>Follow-Up:</strong> {printRxApt.follow_up_date}</p>
            </div>
            <div className="modal-actions no-print">
              <button className="btn-outline" onClick={() => setPrintRxApt(null)}>Close</button>
              <button className="btn-primary" onClick={() => window.print()}><Printer size={16} /> Print Prescription</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: PRINTABLE INVOICE */}
      {printInvoice && (
        <div className="modal-backdrop">
          <div className="modal-card print-sheet">
            <div className="print-header">
              <Building2 size={28} color="#0d9488" />
              <div>
                <h2>PATEL HOSPITAL — OFFICIAL TAX RECEIPT</h2>
                <p>Civil Lines, Jalandhar • GSTIN: 03AAACP1234F1Z5</p>
              </div>
            </div>
            <hr />
            <div className="print-meta">
              <span><strong>Receipt #:</strong> INV-{202600 + printInvoice.id}</span>
              <span><strong>Status:</strong> {printInvoice.payment_status}</span>
              <span><strong>Patient:</strong> {printInvoice.patient_name}</span>
              <span><strong>Service:</strong> {printInvoice.doctor_name}</span>
            </div>
            <div className="rx-body">
              <p>Consultation / Ward Charges: <strong>₹{printInvoice.consultation_fee}</strong></p>
              <p>Lab & Diagnostics Charges: <strong>₹{printInvoice.lab_charges}</strong></p>
              <hr />
              <h3>Grand Total Paid: ₹{printInvoice.total_amount}</h3>
            </div>
            <div className="modal-actions no-print">
              <button className="btn-outline" onClick={() => setPrintInvoice(null)}>Close</button>
              <button className="btn-primary" onClick={() => window.print()}><Printer size={16} /> Print Receipt</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: ADD DOCTOR */}
      {showDoctorModal && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Add New Specialist Doctor</h3>
            <form onSubmit={handleAddDoctor} className="modal-form">
              <input placeholder="Doctor Name (e.g., Dr. Aman Gill)" required value={doctorForm.name}
                onChange={(e) => setDoctorForm({ ...doctorForm, name: e.target.value })} />
              <input placeholder="Department (e.g., Dermatology)" required value={doctorForm.department}
                onChange={(e) => setDoctorForm({ ...doctorForm, department: e.target.value })} />
              <input placeholder="Qualification (e.g., MD, DM)" required value={doctorForm.qualification}
                onChange={(e) => setDoctorForm({ ...doctorForm, qualification: e.target.value })} />
              <input type="number" placeholder="Consultation Fee (₹)" required value={doctorForm.consultation_fee}
                onChange={(e) => setDoctorForm({ ...doctorForm, consultation_fee: e.target.value })} />
              <input placeholder="OPD Timing" required value={doctorForm.timing}
                onChange={(e) => setDoctorForm({ ...doctorForm, timing: e.target.value })} />
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={() => setShowDoctorModal(false)}>Cancel</button>
                <button type="submit" className="btn-primary">Save Doctor</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 6: ADMIT PATIENT TO BED */}
      {selectedBed && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <h3>Admit Patient to {selectedBed.bed_number} ({selectedBed.ward_type})</h3>
            <form onSubmit={handleAdmitBed} className="modal-form">
              <input placeholder="Enter Patient Full Name" required value={admitPatientName}
                onChange={(e) => setAdmitPatientName(e.target.value)} />
              <div className="modal-actions">
                <button type="button" className="btn-outline" onClick={() => setSelectedBed(null)}>Cancel</button>
                <button type="submit" className="btn-primary">Confirm Admission</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}