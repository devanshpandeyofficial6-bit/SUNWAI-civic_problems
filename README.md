# SUNWAI — Closing the Accountability Gap in Civic Reporting
> *"Because you deserve an answer."*

🏆 **Hackathon Submission**
- **Theme**: Smart Cities & Public Services
- **Problem Statement**: Citizens need a simple tool to report civic issues with real-time status updates.
- **Team Name**: **GIT BASH**
- **Members**: Devansh Pandey & Lakshya Agnihotri
- **College Name & Code**: Maharana Pratap Engineering College (046)

---

## 🌟 The Core Problem: The Black Box in Civic Tech
Previous civic-tech initiatives failed by solving only one half of the equation: either building a pretty citizen app that dumped reports into an unmonitored inbox, or building an internal municipal dashboard disconnected from ground reality.

1. **Citizen Trust Erosion**: No clear channel, no visibility into progress, and resolutions are self-certified by the department without independent checks.
2. **Municipal Operational Paralysis**: Manual triage for every incoming report, inefficient 1-to-1 dispatch, and no automated SLA enforcement.
3. **SUNWAI's Closed-Loop Solution**: Turning raw citizen input into structured municipal action, and certifying closure **strictly through citizen verification** via **The Trust Loop**.

---

## 🚀 Key Features & Architectural Matrix

| Feature Dimension | Typical Complaint Apps | SUNWAI Platform |
|---|---|---|
| **Issue Categorization** | Manual Entry | **AI-Assisted Zero-Touch Triage** (94%+ confidence, severity tagging) |
| **Duplicate Handling** | Manual Sorting | **50m Spatial Proximity Clustering** + Upvote prompt |
| **Resolution Proof** | Department Self-Certified | **Citizen Photo-Verified** (**The Trust Loop**) |
| **SLA Tracking** | Silent Failures | **Auto-Escalation Protocol** to Senior Officials (flashing red alert) |
| **Worker Interface** | One-Size-Fits-All Web App | **Custom Low-Bandwidth Mobile UI** (Large touch targets, strictly 2 actions) |
| **Dispatch Efficiency** | 1-to-1 Isolated Work Orders | **200m Geo-Clustered Batch Dispatch** (~62% field travel time saved) |
| **Accountability** | Opaque Bureaucratic Records | **Live Ward Civic Health Scoreboard** + 1-Click Exportable Monthly PDF |
| **Accessibility** | English Only, Complex Forms | **Full Hindi/English Toggle**, Font Scaler (A-/A/A+), High Contrast Mode |

---

## ⚡ 1-Second Quick Run

The platform runs out-of-the-box with zero build steps or package installations:

### Option A: Full REST API Server (Recommended)
```bash
node server.js
```
Open your browser at:
- 🌐 **Citizen Portal**: `http://localhost:3000/`
- 📝 **Report an Issue (30s Capture)**: `http://localhost:3000/report.html`
- 📍 **Public Live Track & GIS Map**: `http://localhost:3000/track.html`
- 🏛️ **Municipal Head Dashboard**: `http://localhost:3000/admin-dashboard.html`
- 🚚 **Dispatch Team Route Hub**: `http://localhost:3000/dispatch.html`
- 📱 **Field Worker Mobile Interface**: `http://localhost:3000/fieldworker.html`

### Option B: Python Simple Server
```bash
python -m http.server 8000
```
Open `http://localhost:8000`.

---

## 🎬 3-Minute Hackathon Demo Script for Judges

1. **Step 1: The Citizen Experience (`index.html` & `report.html`)**
   - Show the bilingual **Hindi/English toggle** and accessibility suite.
   - Go to `report.html`: Upload or drop a photo. Show the **AI Zero-Touch Triage** immediately detecting category (e.g. *Pothole 94.2% Confidence*), auto-routing to *Roads Department*, and extracting GPS ward boundaries without requiring login.
   - Show the **50m Spatial Proximity Alert**: If an issue exists within 50m, SUNWAI prompts the citizen to *Upvote* instead of cluttering municipal queues.

2. **Step 2: Dispatch & Route Optimization (`dispatch.html`)**
   - Switch to the **Dispatch Team Hub**. Show the **Crew Roster** and the **Geo-Clustered Batch Dispatch** engine: 5 nearby complaints consolidated into 1 optimized route, cutting ~62% of field vehicle travel time.

3. **Step 3: Field Crew Execution (`fieldworker.html`)**
   - Toggle the **Mobile Phone Preview**. Show the on-road high-contrast interface.
   - Tap *"Mark In-Progress"* and then *"Upload Proof Photo & Mark Resolved"*.

4. **Step 4: The Trust Loop & Civic Health Score (`index.html` & `admin-dashboard.html`)**
   - Return to the portal or tracking page: Open `#SNW-4459` (Overflowing bin).
   - Show **The Trust Loop Modal**: The citizen sees Before vs After photos.
   - Click *"Confirm Resolution"* -> Case permanently closed, boosting the ward's Civic Health Score.
   - Or click *"Dispute"* -> Case auto-reopens and flashes red on the Municipal Head Dashboard!
   - Show the **Municipal Head Dashboard**: Real-time Civic Health Score chart, Ward ranking table, 7-day predictive hotspot forecast, and 1-click **Export Monthly Accountability Report (PDF)**.

---

## 👥 Authors
- **Devansh Pandey**
- **Lakshya Agnihotri**
- **Team GIT BASH** — Maharana Pratap Engineering College (046)
