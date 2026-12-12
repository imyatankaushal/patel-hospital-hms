import os
from datetime import date
from typing import Optional
import pymysql
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

app = FastAPI(title="Patel Hospital HMS API v2.5")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

_db_conn = None

def get_db_connection():
    global _db_conn
    try:
        if _db_conn is not None:
            _db_conn.ping(reconnect=True)
            return _db_conn
    except Exception:
        _db_conn = None

    db_host = os.getenv("DB_HOST", "127.0.0.1")
    ssl_config = {"ssl": {}} if db_host not in ("127.0.0.1", "localhost") else None

    _db_conn = pymysql.connect(
        host=db_host,
        port=int(os.getenv("DB_PORT", 3307)),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "patel_hms_v2"),
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
        ssl=ssl_config
    )
    return _db_conn


# ==================== PYDANTIC SCHEMAS ====================

class LoginRequest(BaseModel):
    email: str
    password: str

class DoctorCreate(BaseModel):
    name: str
    department: str
    qualification: str
    consultation_fee: int
    timing: str

class DoctorStatusUpdate(BaseModel):
    status: str

class AppointmentCreate(BaseModel):
    patient_name: str
    age: int
    gender: str
    phone: str
    department: str
    doctor_id: int
    symptoms: Optional[str] = ""

class AppointmentConsultUpdate(BaseModel):
    status: str
    diagnosis: Optional[str] = ""
    medicines: Optional[str] = ""
    follow_up_date: Optional[str] = ""
    lab_charges: Optional[int] = 0

class BedAssign(BaseModel):
    patient_name: str

class BedRelease(BaseModel):
    days_admitted: int = 1

class InvoiceStatusUpdate(BaseModel):
    payment_status: str


# ==================== HEALTH & FAST BOOTSTRAP ====================

@app.get("/")
@app.get("/health")
def health_check():
    return {"status": "online", "service": "Patel Hospital HMS API"}


@app.get("/bootstrap")
def get_all_dashboard_data():
    conn = get_db_connection()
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

        dept_map = {}
        day_map = {}
        for a in appointments:
            dept = a.get("department") or "General"
            dept_map[dept] = dept_map.get(dept, 0) + 1
            vdate = a.get("visit_date")
            if vdate:
                day_str = vdate.strftime("%d %b") if hasattr(vdate, "strftime") else str(vdate)
                day_map[day_str] = day_map.get(day_str, 0) + 1

        dept_breakdown = [{"department": k, "patients": v} for k, v in dept_map.items()]
        daily_trend = [{"day": k, "visits": v} for k, v in list(day_map.items())[:7]]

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
                    "beds_total": len(beds),
                },
                "department_chart": dept_breakdown,
                "daily_trend": daily_trend,
            },
            "appointments": appointments,
            "doctors": doctors,
            "patients": patients,
            "beds": beds,
            "invoices": invoices,
        }


# ==================== AUTHENTICATION ====================

@app.post("/auth/login")
def login(req: LoginRequest):
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute(
            "SELECT id, full_name, email, role FROM users WHERE email=%s AND password=%s",
            (req.email, req.password),
        )
        user = cursor.fetchone()
        if not user:
            raise HTTPException(status_code=401, detail="Invalid email or password")
        return user


# ==================== DOCTORS ====================

@app.get("/doctors")
def get_doctors():
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("SELECT * FROM doctors ORDER BY id ASC")
        return cursor.fetchall()


@app.post("/doctors")
def add_doctor(doc: DoctorCreate):
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute(
            """INSERT INTO doctors (name, department, qualification, consultation_fee, timing, status)
               VALUES (%s, %s, %s, %s, %s, 'Available')""",
            (doc.name, doc.department, doc.qualification, doc.consultation_fee, doc.timing),
        )
        return {"message": "Doctor added successfully"}


@app.put("/doctors/{doc_id}/status")
def update_doctor_status(doc_id: int, req: DoctorStatusUpdate):
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("UPDATE doctors SET status=%s WHERE id=%s", (req.status, doc_id))
        return {"message": "Doctor status updated"}


# ==================== PATIENTS ====================

@app.get("/patients")
def get_patients():
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("SELECT * FROM patients ORDER BY id DESC")
        return cursor.fetchall()


# ==================== OPD APPOINTMENTS & DIGITAL RX ====================

@app.get("/appointments")
def get_appointments():
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("SELECT * FROM appointments ORDER BY id DESC")
        return cursor.fetchall()


@app.post("/appointments")
def create_appointment(apt: AppointmentCreate):
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("SELECT name, consultation_fee FROM doctors WHERE id=%s", (apt.doctor_id,))
        doc = cursor.fetchone()
        if not doc:
            raise HTTPException(status_code=404, detail="Selected doctor not found")

        cursor.execute("SELECT id FROM patients WHERE phone=%s", (apt.phone,))
        existing_patient = cursor.fetchone()
        if not existing_patient:
            cursor.execute(
                "INSERT INTO patients (patient_name, age, gender, phone) VALUES (%s, %s, %s, %s)",
                (apt.patient_name, apt.age, apt.gender, apt.phone),
            )

        cursor.execute(
            """INSERT INTO appointments
               (patient_name, age, gender, phone, department, doctor_id, doctor_name, symptoms, status, visit_date)
               VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'Waiting', %s)""",
            (
                apt.patient_name,
                apt.age,
                apt.gender,
                apt.phone,
                apt.department,
                apt.doctor_id,
                doc["name"],
                apt.symptoms,
                date.today(),
            ),
        )
        apt_id = cursor.lastrowid

        fee = int(doc["consultation_fee"])
        cursor.execute(
            """INSERT INTO invoices
               (appointment_id, patient_name, doctor_name, consultation_fee, lab_charges, total_amount, payment_status)
               VALUES (%s, %s, %s, %s, 0, %s, 'Pending')""",
            (apt_id, apt.patient_name, doc["name"], fee, fee),
        )
        return {"message": "OPD Token booked and invoice generated", "token_id": apt_id}


@app.put("/appointments/{apt_id}")
def update_appointment(apt_id: int, req: AppointmentConsultUpdate):
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute(
            """UPDATE appointments
               SET status=%s, diagnosis=%s, medicines=%s, follow_up_date=%s
               WHERE id=%s""",
            (req.status, req.diagnosis, req.medicines, req.follow_up_date, apt_id),
        )

        if req.lab_charges and req.lab_charges > 0:
            cursor.execute("SELECT consultation_fee FROM invoices WHERE appointment_id=%s", (apt_id,))
            inv = cursor.fetchone()
            if inv:
                new_total = int(inv["consultation_fee"]) + int(req.lab_charges)
                cursor.execute(
                    "UPDATE invoices SET lab_charges=%s, total_amount=%s WHERE appointment_id=%s",
                    (req.lab_charges, new_total, apt_id),
                )
        return {"message": "Consultation & Rx updated"}


# ==================== IPD WARDS & BEDS ====================

@app.get("/beds")
def get_beds():
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("SELECT * FROM beds ORDER BY id ASC")
        return cursor.fetchall()


@app.put("/beds/{bed_id}/assign")
def assign_bed(bed_id: int, req: BedAssign):
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute(
            "UPDATE beds SET patient_name=%s, status='Occupied' WHERE id=%s",
            (req.patient_name, bed_id),
        )
        return {"message": "Patient admitted to bed"}


@app.put("/beds/{bed_id}/release")
def release_bed(bed_id: int, req: BedRelease):
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("SELECT * FROM beds WHERE id=%s", (bed_id,))
        bed = cursor.fetchone()
        if not bed:
            raise HTTPException(status_code=404, detail="Bed not found")

        if bed["patient_name"]:
            stay_cost = int(bed["daily_charge"]) * max(1, req.days_admitted)
            cursor.execute(
                """INSERT INTO invoices
                   (appointment_id, patient_name, doctor_name, consultation_fee, lab_charges, total_amount, payment_status)
                   VALUES (NULL, %s, %s, %s, 0, %s, 'Pending')""",
                (
                    bed["patient_name"],
                    f"IPD Ward ({bed['bed_number']} • {req.days_admitted}d)",
                    stay_cost,
                    stay_cost,
                ),
            )

        cursor.execute("UPDATE beds SET patient_name='', status='Available' WHERE id=%s", (bed_id,))
        return {"message": "Patient discharged & IPD invoice generated"}


# ==================== BILLING & INVOICES ====================

@app.get("/invoices")
def get_invoices():
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("SELECT * FROM invoices ORDER BY id DESC")
        return cursor.fetchall()


@app.put("/invoices/{inv_id}/status")
def update_invoice_status(inv_id: int, req: InvoiceStatusUpdate):
    conn = get_db_connection()
    with conn.cursor() as cursor:
        cursor.execute("UPDATE invoices SET payment_status=%s WHERE id=%s", (req.payment_status, inv_id))
        return {"message": "Payment status updated"}