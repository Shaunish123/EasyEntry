# 🛡️ EasyEntry - Smart Access Control System

[![Security](https://img.shields.io/badge/Security-Hardened-green)]()
[![License](https://img.shields.io/badge/License-Internal%20Use-blue)]()

Modern, AI-powered access control system for employee overtime tracking and vehicle management via ANPR and QR scanning.

---

## 🎯 Features

### 🚗 Vehicle Management (ANPR)
- **AI-Powered License Plate Recognition** using YOLOv8 + PaddleOCR
- Real-time camera feed with auto-capture
- Entry/Exit tracking with timestamps
- 95% accuracy on standard plates
- Manual override for edge cases

### 👤 Employee Overtime Tracking
- **Automatic QR Code Scanning** (scans every 500ms)
- Lazy registration (auto-creates employee on first scan)
- Smart duration calculation (rounded to nearest hour)
- Entry/Exit logging with precise timestamps
- Generate custom QR passes for employees

### 🔐 Admin Dashboard
- **Secure JWT Authentication**
- Live view (today's entries)
- Historical data with filtering
- CSV export with proper formatting
- Individual record deletion
- Bulk delete with confirmation
- QR code generator

### 🎨 User Experience
- Beautiful Three.js hyperspeed background
- Dark/Light mode toggle
- Fully responsive (mobile-first)
- Real-time toast notifications
- Scanning overlay with animations
- Iris Garden color palette

---

## 🏗️ Architecture

```
┌─────────────────┐
│  React Client   │ ← Vite, TailwindCSS, Three.js
│   (Port 5173)   │
└────────┬────────┘
         │
         ├─────────────┐
         │             │
┌────────▼────────┐   │
│  Express API    │   │
│  (Port 5000)    │   │
│  - Auth (JWT)   │   │
│  - CRUD Ops     │   │
└────────┬────────┘   │
         │            │
┌────────▼────────┐  │
│   Supabase DB   │  │
│   (PostgreSQL)  │  │
└─────────────────┘  │
                     │
         ┌───────────▼──────────┐
         │   FastAPI AI Service │
         │     (Port 8000)      │
         │  - YOLOv8            │
         │  - PaddleOCR         │
         └──────────────────────┘
```

---

## 📦 Tech Stack

### Frontend
- React 19 + Vite
- React Router DOM
- TailwindCSS
- Three.js (Hyperspeed animation)
- Axios
- React Webcam
- QRCode.react
- React Hot Toast

### Backend
- Node.js + Express.js
- Supabase (PostgreSQL)
- JWT Authentication
- bcryptjs
- **Security:** Helmet, Express Rate Limit, Express Validator

### AI Service
- FastAPI
- YOLOv8 (License plate detection)
- PaddleOCR (Text recognition)
- OpenCV
- NumPy

---

## 🚀 Quick Start

See [QUICK_START.md](QUICK_START.md) for step-by-step setup.

### Prerequisites
- Node.js 18+
- Python 3.9+
- Supabase account
- Webcam/camera

### Installation
```bash
# Clone repository
git clone <your-repo>
cd EasyEntry

# Install dependencies
cd server && npm install
cd ../client && npm install
cd ../ai-service && pip install -r requirements.txt

# Setup environment
cd ../server
cp .env.example .env
# Edit .env with your Supabase credentials

# Create admin user
node seedAdmin.js

# Start services (3 terminals)
# Terminal 1
cd server && node server.js

# Terminal 2
cd ai-service && uvicorn main:app --reload

# Terminal 3
cd client && npm run dev
```

Access at: `http://localhost:5173`

---

## 🏢 Production Deployment (Office Network)

See [DEPLOYMENT.md](DEPLOYMENT.md) for complete guide.

### Key Steps:
1. Install PM2 process manager
2. Configure CORS for office IPs
3. Build optimized client
4. Setup Windows Service / systemd
5. Configure firewall rules

---

## 🔒 Security Features

**All Critical Security Protocols Implemented** ✅

See [SECURITY_IMPLEMENTATION.md](SECURITY_IMPLEMENTATION.md) for details.

- ✅ **CORS Protection:** Whitelist of office IPs only
- ✅ **Rate Limiting:** 5 login attempts / 15 min
- ✅ **Input Validation:** All endpoints sanitized
- ✅ **File Upload Security:** Size limits, type checking
- ✅ **JWT Validation:** 32-char minimum secret
- ✅ **Secure Headers:** Helmet.js protection
- ✅ **Error Sanitization:** No internal details leaked
- ✅ **Environment Checks:** Validates on startup

**Hardened for internal office network deployment.**

---

## 📊 Database Schema

### Tables:

**employees**
- `id` (text, PK)
- `full_name` (text)
- `department` (text)

**attendance_logs**
- `id` (UUID, PK)
- `employee_id` (FK → employees)
- `entry_time` (timestamp)
- `exit_time` (timestamp)
- `status` (INSIDE | COMPLETED)

**vehicle_logs**
- `id` (UUID, PK)
- `plate_number` (text)
- `entry_time` (timestamp)
- `exit_time` (timestamp)
- `status` (INSIDE | LEFT)

**admins**
- `id` (UUID, PK)
- `username` (text, unique)
- `password_hash` (text)

---

## 🎨 Design System

See [COLOR_GUIDE.md](COLOR_GUIDE.md) for complete palette.

**Iris Garden Theme:**
- Deep Purple: `#692475` (Background)
- Sage Green: `#82AB7D` (Cards)
- Lavender: `#A47DAB` (Accents)
- Moss: `#6A6B4E` (Secondary)

---

## 📸 Screenshots

*(Add screenshots here)*

### Landing Page
Three.js hyperspeed animation with Guard/Admin access cards

### Guard Dashboard
Live camera feed with QR auto-scanner and plate recognition

### Admin Console
Live data, historical logs, CSV export, QR generator

---

## 🛣️ Roadmap

### Current Version: 1.0
- ✅ Core ANPR functionality
- ✅ QR-based employee tracking
- ✅ Admin dashboard
- ✅ Security hardening
- ✅ CSV export

### Future Enhancements:
- [ ] Search/filter functionality
- [ ] Date range picker
- [ ] Email notifications
- [ ] Real-time WebSocket updates
- [ ] Mobile app (React Native)
- [ ] Multi-tenant support
- [ ] PDF reports
- [ ] Analytics dashboard

---

## 📝 API Endpoints

### Public
- `GET /` - Health check

### Authentication
- `POST /api/auth/login` - Admin login

### Employee Routes
- `POST /api/scan` - Employee entry/exit
- `GET /api/logs/employees` - Fetch logs

### Vehicle Routes
- `POST /api/vehicle-scan` - Vehicle entry/exit
- `GET /api/logs/vehicles` - Fetch logs

### Protected (JWT Required)
- `DELETE /api/logs/employees/:id`
- `DELETE /api/logs/vehicles/:id`
- `DELETE /api/logs/employees` (Clear all)
- `DELETE /api/logs/vehicles` (Clear all)

### AI Service
- `POST /read-plate` - Analyze plate image

---

## 🧪 Testing

### Manual Testing Checklist:
- [ ] QR code scans automatically
- [ ] License plate detected by AI
- [ ] Employee entry/exit logged correctly
- [ ] Overtime hours calculated properly
- [ ] Admin can login
- [ ] CSV export works
- [ ] Delete operations require confirmation
- [ ] Rate limiting blocks 6th login attempt
- [ ] Invalid inputs rejected

---

## 🐛 Troubleshooting

### Common Issues:

**"CORS policy" error:**
- Add client IP to `allowedOrigins` in `server.js` and `main.py`

**Camera not working:**
- Chrome/Edge required
- Allow camera permissions
- Check camera not in use

**AI not detecting plates:**
- Ensure good lighting
- Check `plate_model.pt` exists
- Verify Python service running

**Database connection failed:**
- Verify Supabase credentials in `.env`
- Check internet connection

---

## 🤝 Contributing

This is an internal project. For feature requests or bug reports, contact the development team.

---

## 📄 License

Internal Use Only - Not for public distribution.

---

## 👤 Author

**Shaun**
- GitHub: [@Shaunish123](https://github.com/Shaunish123)

---

## 🙏 Acknowledgments

- **YOLOv8** by Ultralytics
- **PaddleOCR** by PaddlePaddle
- **Three.js** community
- **Supabase** team

---

## 📞 Support

For technical support:
1. Check [QUICK_START.md](QUICK_START.md)
2. Review [DEPLOYMENT.md](DEPLOYMENT.md)
3. See [SECURITY_IMPLEMENTATION.md](SECURITY_IMPLEMENTATION.md)
4. Contact system administrator

---

**Built with ❤️ for seamless access control**
