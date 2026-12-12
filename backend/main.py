import os
import csv
import io
from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
import pymysql

app = FastAPI(title="Patel Hospital HMS v2.5 API", version="2.5.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db_connection():
    db_host = os.getenv("DB_HOST", "127.0.0.1")
    ssl_config = {"ssl": {}} if db_host != "127.0.0.1" else None

    return pymysql.connect(
        host=db_host,
        port=int(os.getenv("DB_PORT", 3307)),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "patel_hms_v2"),
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
        ssl=ssl_config
    )

# ================= PYDANTIC SCHEMAS =================

class LoginRequest(BaseModel):
    email: str
    password: str

class DoctorCreate(BaseModel):
    name: str
    department: str
    qualification: str
    consultation_fee: int = 500
    timing: str = "10:00 AM - 04:00 PM"
    status: str = "Available"

class DoctorStatusUpdate(BaseModel):
    status: str

class PatientCreate(BaseModel):
    patient_name: str
    age: int
    gender: str
    blood_group: str = "O+"
    phone: str
    city: str = "Jalandhar"

class AppointmentCreate(BaseModel):
    patient_name: str = Field(..., min_length=2)
    age: int = Field(..., gt=0, le=120)
    gender: str
    phone: str = Field(..., min_length=10)
    department: str
    doctor_id: Optional[int] = None
    doctor_name: str
    symptoms: Optional[str] = ""

class StatusUpdate(BaseModel):
    status: str

class PrescriptionUpdate(BaseModel):
    diagnosis: str
    medicines: str
    follow_up_date: Optional[str] = ""

class BedUpdate(BaseModel):
    status: str
    patient_name: Optional[str] = ""

class InvoiceCreate(BaseModel):
    appointment_id: Optional[int] = None
    patient_name: str
    doctor_name: str
    consultation_fee: int
    lab_charges: int = 0
    payment_status: str = "Paid"

class InvoiceStatusUpdate(BaseModel):
    payment_status: str

# ================= 1. AUTHENTICATION =================

@app.post("/auth/login")
def login(creds: LoginRequest):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                "SELECT id, full_name, email, role FROM users WHERE email = %s AND password = %s",
                (creds.email, creds.password)
            )
            user = cursor.fetchone()
            if not user:
                raise HTTPException(status_code=401, detail="Invalid email or password")
            return {
                "token": f"patel-hms-jwt-{user['id']}-{user['role'].lower()}",
                "user": user
            }
    finally:
        conn.close()

# ================= 2. ANALYTICS & GRAPHS =================
@app.get("/bootstrap")
def get_all_dashboard_data():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM doctors ORDER BY id ASC")
            doctors = cursor.fetchall()

            cursor.execute("SELECT * FROM patients ORDER BY id DESC")
            patients = cursor.fetchall()

            cursor.execute("SELECT * FROM appointments ORDER BY id DESC")
            appointments = cursor.fetchall()

            cursor.execute("SELECT * FROM beds ORDER BY id ASC")
            beds = cursor.fetchall()

            cursor.execute("SELECT * FROM invoices ORDER BY id DESC")
            invoices = cursor.fetchall()

            cursor.execute("SELECT department, COUNT(*) AS patients FROM appointments GROUP BY department")
            dept_breakdown = cursor.fetchall()

            cursor.execute("""
                SELECT DATE_FORMAT(visit_date, '%d %b') AS day, COUNT(*) AS visits
                FROM appointments GROUP BY visit_date ORDER BY visit_date ASC LIMIT 7
            """)
            daily_trend = cursor.fetchall()

            total_revenue = sum(int(i["total_amount"]) for i in invoices if i["payment_status"] == "Paid")
            occupied_beds = sum(1 for b in beds if b["status"] == "Occupied")

            return {
                "analytics": {
                    "kpis": {
                        "total_appointments": len(appointments),
                        "waiting": sum(1 for a in appointments if a["status"] == "Waiting"),
                        "consulting": sum(1 for a in appointments if a["status"] == "In Consultation"),
                        "completed": sum(1 for a in appointments if a["status"] == "Completed"),
                        "active_doctors": sum(1 for d in doctors if d["status"] == "Available"),
                        "total_patients": len(patients),
                        "total_revenue": total_revenue,
                        "beds_occupied": occupied_beds,
                        "beds_total": len(beds)
                    },
                    "department_chart": dept_breakdown,
                    "daily_trend": daily_trend
                },
                "appointments": appointments,
                "doctors": doctors,
                "patients": patients,
                "beds": beds,
                "invoices": invoices
            }
    finally:
        conn.close()

@app.get("/analytics/summary")
def get_analytics():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) AS count FROM appointments")
            total_appointments = cursor.fetchone()["count"]

            cursor.execute("SELECT COUNT(*) AS count FROM appointments WHERE status = 'Waiting'")
            waiting_count = cursor.fetchone()["count"]

            cursor.execute("SELECT COUNT(*) AS count FROM appointments WHERE status = 'In Consultation'")
            consulting_count = cursor.fetchone()["count"]

            cursor.execute("SELECT COUNT(*) AS count FROM appointments WHERE status = 'Completed'")
            completed_count = cursor.fetchone()["count"]

            cursor.execute("SELECT COUNT(*) AS count FROM doctors WHERE status = 'Available'")
            active_doctors = cursor.fetchone()["count"]

            cursor.execute("SELECT COUNT(*) AS count FROM patients")
            total_patients = cursor.fetchone()["count"]

            cursor.execute("SELECT COALESCE(SUM(total_amount), 0) AS revenue FROM invoices WHERE payment_status = 'Paid'")
            total_revenue = cursor.fetchone()["revenue"]

            cursor.execute("SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'Occupied' THEN 1 ELSE 0 END) AS occupied FROM beds")
            bed_stats = cursor.fetchone()

            cursor.execute("SELECT department, COUNT(*) AS patients FROM appointments GROUP BY department")
            dept_breakdown = cursor.fetchall()

            cursor.execute("""
                SELECT DATE_FORMAT(visit_date, '%d %b') AS day, COUNT(*) AS visits
                FROM appointments
                GROUP BY visit_date
                ORDER BY visit_date ASC
                LIMIT 7
            """)
            daily_trend = cursor.fetchall()

            return {
                "kpis": {
                    "total_appointments": total_appointments,
                    "waiting": waiting_count,
                    "consulting": consulting_count,
                    "completed": completed_count,
                    "active_doctors": active_doctors,
                    "total_patients": total_patients,
                    "total_revenue": int(total_revenue),
                    "beds_occupied": int(bed_stats["occupied"] or 0),
                    "beds_total": int(bed_stats["total"] or 0)
                },
                "department_chart": dept_breakdown,
                "daily_trend": daily_trend
            }
    finally:
        conn.close()

# ================= 3. DOCTORS MANAGEMENT =================

@app.get("/doctors")
def get_doctors(department: Optional[str] = None):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            if department:
                cursor.execute("SELECT * FROM doctors WHERE department = %s ORDER BY id ASC", (department,))
            else:
                cursor.execute("SELECT * FROM doctors ORDER BY id ASC")
            return cursor.fetchall()
    finally:
        conn.close()

@app.post("/doctors")
def add_doctor(doc: DoctorCreate):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO doctors (name, department, qualification, consultation_fee, timing, status)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (doc.name, doc.department, doc.qualification, doc.consultation_fee, doc.timing, doc.status)
            )
            return {"message": "Doctor added successfully", "id": cursor.lastrowid}
    finally:
        conn.close()

@app.patch("/doctors/{doctor_id}")
def update_doctor_status(doctor_id: int, payload: DoctorStatusUpdate):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE doctors SET status = %s WHERE id = %s", (payload.status, doctor_id))
            return {"message": "Doctor status updated"}
    finally:
        conn.close()

# ================= 4. PATIENTS DIRECTORY =================

@app.get("/patients")
def get_patients():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM patients ORDER BY id DESC")
            return cursor.fetchall()
    finally:
        conn.close()

@app.post("/patients")
def add_patient(pat: PatientCreate):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO patients (patient_name, age, gender, blood_group, phone, city)
                VALUES (%s, %s, %s, %s, %s, %s)
                """,
                (pat.patient_name, pat.age, pat.gender, pat.blood_group, pat.phone, pat.city)
            )
            return {"message": "Patient registered", "id": cursor.lastrowid}
    finally:
        conn.close()

# ================= 5. OPD APPOINTMENTS, RX & AUTO-BILLING =================

@app.get("/appointments")
def get_appointments():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM appointments ORDER BY id DESC")
            return cursor.fetchall()
    finally:
        conn.close()

@app.post("/appointments")
def create_appointment(apt: AppointmentCreate):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO appointments (patient_name, age, gender, phone, department, doctor_id, doctor_name, symptoms)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (apt.patient_name, apt.age, apt.gender, apt.phone, apt.department, apt.doctor_id, apt.doctor_name, apt.symptoms)
            )
            new_id = cursor.lastrowid

            # Auto-add patient to directory if phone not exists
            cursor.execute("SELECT id FROM patients WHERE phone = %s", (apt.phone,))
            if not cursor.fetchone():
                cursor.execute(
                    "INSERT INTO patients (patient_name, age, gender, phone) VALUES (%s, %s, %s, %s)",
                    (apt.patient_name, apt.age, apt.gender, apt.phone)
                )

            # Auto-generate OPD Consultation Invoice from Doctor's Fee
            cursor.execute("SELECT consultation_fee FROM doctors WHERE name = %s LIMIT 1", (apt.doctor_name,))
            doc_row = cursor.fetchone()
            fee = int(doc_row["consultation_fee"]) if doc_row else 500
            cursor.execute(
                """
                INSERT INTO invoices (appointment_id, patient_name, doctor_name, consultation_fee, lab_charges, total_amount, payment_status)
                VALUES (%s, %s, %s, %s, 0, %s, 'Paid')
                """,
                (new_id, apt.patient_name, apt.doctor_name, fee, fee)
            )

            return {"message": "Appointment booked & OPD invoice generated", "id": new_id}
    finally:
        conn.close()

@app.patch("/appointments/{appointment_id}")
def update_appointment_status(appointment_id: int, payload: StatusUpdate):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE appointments SET status = %s WHERE id = %s", (payload.status, appointment_id))
            return {"message": "Status updated"}
    finally:
        conn.close()

@app.patch("/appointments/{appointment_id}/prescription")
def save_prescription(appointment_id: int, rx: PrescriptionUpdate):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                UPDATE appointments
                SET diagnosis = %s, medicines = %s, follow_up_date = %s, status = 'Completed'
                WHERE id = %s
                """,
                (rx.diagnosis, rx.medicines, rx.follow_up_date, appointment_id)
            )
            return {"message": "Prescription saved & consultation completed"}
    finally:
        conn.close()

@app.delete("/appointments/{appointment_id}")
def delete_appointment(appointment_id: int):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("DELETE FROM appointments WHERE id = %s", (appointment_id,))
            return {"message": "Appointment deleted"}
    finally:
        conn.close()

@app.get("/appointments/export")
def export_appointments_csv():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id, patient_name, age, gender, phone, department, doctor_name, symptoms, diagnosis, status, visit_date FROM appointments ORDER BY id ASC")
            rows = cursor.fetchall()

        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["Token", "Patient Name", "Age", "Gender", "Phone", "Department", "Doctor", "Symptoms", "Diagnosis", "Status", "Visit Date"])
        for r in rows:
            writer.writerow([
                f"OPD-{str(r['id']).zfill(3)}",
                r["patient_name"], r["age"], r["gender"], r["phone"],
                r["department"], r["doctor_name"], r["symptoms"], r["diagnosis"] or "", r["status"], str(r["visit_date"])
            ])
        output.seek(0)
        return StreamingResponse(
            iter([output.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=patel_hospital_opd_report.csv"}
        )
    finally:
        conn.close()

# ================= 6. IPD WARDS, BEDS & AUTO-DISCHARGE BILLING =================

@app.get("/beds")
def get_beds():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM beds ORDER BY id ASC")
            return cursor.fetchall()
    finally:
        conn.close()

@app.patch("/beds/{bed_id}")
def update_bed(bed_id: int, payload: BedUpdate):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT bed_number, ward_type, daily_charge, patient_name, status FROM beds WHERE id = %s", (bed_id,))
            existing_bed = cursor.fetchone()

            if existing_bed and existing_bed["status"] == "Occupied" and payload.status == "Cleaning":
                admitted_patient = existing_bed["patient_name"] or "IPD Patient"
                charge = int(existing_bed["daily_charge"])
                cursor.execute(
                    """
                    INSERT INTO invoices (patient_name, doctor_name, consultation_fee, lab_charges, total_amount, payment_status)
                    VALUES (%s, %s, %s, 0, %s, 'Paid')
                    """,
                    (admitted_patient, f"IPD Ward ({existing_bed['bed_number']})", charge, charge)
                )

            cursor.execute(
                "UPDATE beds SET status = %s, patient_name = %s WHERE id = %s",
                (payload.status, payload.patient_name or "", bed_id)
            )
            return {"message": "Bed status updated"}
    finally:
        conn.close()

# ================= 7. BILLING & INVOICES =================

@app.get("/invoices")
def get_invoices():
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM invoices ORDER BY id DESC")
            return cursor.fetchall()
    finally:
        conn.close()

@app.post("/invoices")
def create_invoice(inv: InvoiceCreate):
    total = inv.consultation_fee + inv.lab_charges
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute(
                """
                INSERT INTO invoices (appointment_id, patient_name, doctor_name, consultation_fee, lab_charges, total_amount, payment_status)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                """,
                (inv.appointment_id, inv.patient_name, inv.doctor_name, inv.consultation_fee, inv.lab_charges, total, inv.payment_status)
            )
            return {"message": "Invoice created", "id": cursor.lastrowid}
    finally:
        conn.close()

@app.patch("/invoices/{invoice_id}")
def update_invoice_status(invoice_id: int, payload: InvoiceStatusUpdate):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("UPDATE invoices SET payment_status = %s WHERE id = %s", (payload.payment_status, invoice_id))
            return {"message": "Invoice updated"}
    finally:
        conn.close()