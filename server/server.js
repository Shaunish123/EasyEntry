import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { body, validationResult } from 'express-validator';
import { authenticateToken } from './middleware/authMiddleware.js';

const app = express();

// ====== SECURITY VALIDATION ======
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    console.error('❌ SECURITY ERROR: JWT_SECRET must be at least 32 characters');
    process.exit(1);
}

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    console.error('❌ SECURITY ERROR: Missing Supabase credentials');
    process.exit(1);
}

// ====== SECURITY MIDDLEWARE ======
// Helmet for secure headers (relaxed for internal network)
app.use(helmet({
    contentSecurityPolicy: false, // Disabled for internal use
    crossOriginEmbedderPolicy: false
}));

// ====== LOCAL DEVELOPMENT MODE ======
// Permissive CORS for local testing
app.use(cors());

// ====== PRODUCTION MODE (Uncomment for office deployment) ======
// CORS - Restricted to internal office network
/*
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'http://127.0.0.1:5173',
    'http://127.0.0.1:3000',
    // Add your office server IPs/domains here:
    // 'http://192.168.1.100:5173',
    // 'http://office-server.local:5173'
];

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl)
        if (!origin) return callback(null, true);
        
        if (allowedOrigins.indexOf(origin) === -1) {
            console.warn('⚠️ CORS blocked origin:', origin);
            return callback(new Error('CORS policy: Origin not allowed'), false);
        }
        return callback(null, true);
    },
    credentials: true
}));
*/

app.use(express.json({ limit: '10mb' })); // Limit request body size

// Rate limiting for auth endpoints
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // 5 attempts per window
    message: { error: 'Too many login attempts. Please try again after 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
});

// General API rate limiter
const apiLimiter = rateLimit({
    windowMs: 1 * 60 * 1000, // 1 minute
    max: 100, // 100 requests per minute per IP
    message: { error: 'Too many requests. Please slow down.' }
});

// init supabase

const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

// ROUTES

// Health Checka nd test Connection

app.get("/", async(req, res) => {
    try{
        const {data, error} = await supabase.from('employees').select('*').limit(1);
        if(error) throw error;
        res.json({message: "easyEntry API is LIVE", dbStatus: "Connected"});
    }catch(err){
        res.status(500).json({ error: err.message});
    }
});



// LAZY REGISTRATION LOGIC --> This means that if an employee registers then
//   1. if its their first time, create an account for them
//   2. if they already have an account, just log them in


// employee overtime logic
// --- STREAM A: EMPLOYEE OVERTIME LOGIC ---

app.post('/api/scan', [
    // Input validation middleware
    body('id').trim().notEmpty().isLength({ min: 1, max: 50 }).escape()
        .withMessage('Employee ID must be 1-50 characters'),
    body('name').trim().notEmpty().isLength({ min: 1, max: 100 }).escape()
        .withMessage('Name must be 1-100 characters'),
    body('dept').optional().trim().isLength({ max: 100 }).escape()
        .withMessage('Department must not exceed 100 characters'),
    body('is_manual').optional().isBoolean()
        .withMessage('is_manual must be boolean')
], async (req, res) => {
    // Check validation results
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Invalid input data', details: errors.array() });
    }

    // 1. EXTRACT: Get data + "is_manual" flag
    const { id, name, dept, is_manual } = req.body;

    try {
        // --- STEP 1: LAZY REGISTRATION ---
        const { error: empError } = await supabase
            .from('employees')
            .upsert({ 
                id: id, 
                full_name: name, 
                department: dept 
            }, { onConflict: 'id' });

        if (empError) throw empError; 

        // --- STEP 2: CHECK STATUS ---
        const { data: openSession, error: sessionError } = await supabase
            .from('attendance_logs')
            .select('*')
            .eq('employee_id', id)
            .eq('status', 'INSIDE')
            .maybeSingle();

        if (sessionError) throw sessionError;

        // --- STEP 3: THE DECISION ---
        if (openSession) {
            // SCENARIO: EXIT (Stop Overtime)
            
            const exitTime = new Date();
            const entryTime = new Date(openSession.entry_time);
            
            // --- UPDATED OVERTIME CALCULATOR ---
            const durationMs = exitTime - entryTime;
            const durationHours = durationMs / (1000 * 60 * 60); // Convert ms to hours (e.g., 3.6)
            
            // LOGIC CHANGE: Round to nearest. 
            // < 3.5 becomes 3. >= 3.5 becomes 4.
            const roundedHours = Math.round(durationHours); 

            // Database Update
            const { data: exitLog, error: exitError } = await supabase
                .from('attendance_logs')
                .update({ 
                    exit_time: exitTime.toISOString(), 
                    status: 'COMPLETED'
                })
                .eq('id', openSession.id)
                .select()
                .single();

            if (exitError) throw exitError;

            return res.json({ 
                message: `Overtime Stopped: ${name}`, 
                type: 'EXIT', 
                time: exitLog.exit_time,
                hours_worked: roundedHours, 
                exact_duration: durationHours.toFixed(2) + " hrs"
            });

        } else {
            // SCENARIO: ENTRY (Start Overtime)

            const { data: entryLog, error: entryError } = await supabase
                .from('attendance_logs')
                .insert({ 
                    employee_id: id, 
                    status: 'INSIDE', 
                    entry_time: new Date().toISOString()
                })
                .select()
                .single();

            if (entryError) throw entryError;

            return res.json({ 
                message: `Overtime Started: ${name}`, 
                type: 'ENTRY', 
                time: entryLog.entry_time,
                method: is_manual ? "MANUAL" : "SCAN"
            });
        }

    } catch (err) {
        console.error("Employee Scan Error:", err.message);
        res.status(500).json({ error: "Server error processing employee scan" });
    }
});


// Vehicle parking logic by ANPR

app.post('/api/vehicle-scan', [
    body('plate_number').trim().notEmpty()
        .isLength({ min: 4, max: 15 })
        .matches(/^[A-Z0-9]+$/)
        .withMessage('Plate number must be 4-15 alphanumeric characters')
], async (req, res) =>{
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Invalid plate number format', details: errors.array() });
    }

    const {plate_number} = req.body;

    try{
        // check if car is inside or not

        const { data: parkedCar, error: searchError } = await supabase
            .from('vehicle_logs')
            .select('*')
            .eq('plate_number', plate_number)
            .eq('status', 'INSIDE')
            .maybeSingle();

        if (searchError) throw searchError;

        if(parkedCar){
            // is INSIDE
            const { error: exitError } = await supabase
                .from('vehicle_logs')
                .update({ 
                    status: 'LEFT', 
                    exit_time: new Date().toISOString() 
                })
                .eq('id', parkedCar.id);
                
            if (exitError) throw exitError;

            return res.json({ 
                message: `Vehicle ${plate_number} has Left`, 
                type: 'EXIT' 
            });
        } else {
            // is OUTSIDE
            // SCENARIO: Car is NOT inside -> It is ENTERING.
            const { error: entryError } = await supabase
                .from('vehicle_logs')
                .insert({ 
                    plate_number: plate_number, 
                    status: 'INSIDE', 
                    entry_time: new Date().toISOString() 
                });

            if (entryError) throw entryError;

            return res.json({ 
                message: `Vehicle ${plate_number} Parked`, 
                type: 'ENTRY' 
            });
        }
    } catch (err) {
        console.error("Vehicle Log Error:", err.message);
        res.status(500).json({ error: "Server error processing vehicle" });
    }
});

// --- NEW: FETCH LOGS FOR ADMIN DASHBOARD ---

// 1. Get Vehicle History
app.get('/api/logs/vehicles', async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('vehicle_logs')
      .select('*')
      .order('entry_time', { ascending: false }) // Newest first
      .limit(50); // Limit to last 50 for now

    if (error) throw error;
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Get Employee History
app.get('/api/logs/employees', async (req, res) => {
  try {
    // We join with the 'employees' table to get the name, not just ID
    const { data, error } = await supabase
      .from('attendance_logs')
      .select(`
        *,
        employees ( full_name, department )
      `)
      .order('entry_time', { ascending: false })
      .limit(50);

    if (error) throw error;
    
    // Flatten the data for easier frontend use
    const flatData = data.map(log => ({
      ...log,
      name: log.employees?.full_name || 'Unknown',
      dept: log.employees?.department || 'N/A'
    }));

    res.json(flatData);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- AUTHENTICATION ROUTES ---

app.post('/api/auth/login', loginLimiter, [
  body('username').trim().notEmpty().isLength({ min: 3, max: 50 }).escape()
    .withMessage('Username must be 3-50 characters'),
  body('password').notEmpty().isLength({ min: 8, max: 100 })
    .withMessage('Password must be 8-100 characters')
], async (req, res) => {
  // Validate input
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: 'Invalid credentials' }); // Don't reveal details
  }

  const { username, password } = req.body;

  try {
    // 2. Find the user in the 'admins' table
    const { data: user, error } = await supabase
      .from('admins')
      .select('*')
      .eq('username', username)
      .single(); // We expect only one admin with this username

    if (error || !user) {
      // Security Tip: Don't say "User not found", just say "Invalid credentials"
      // so hackers don't know which usernames exist.
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // 3. Compare the Password with the Hash
    // bcrypt.compare(PLAINTEXT, HASH) -> Returns true/false
    const isMatch = await bcrypt.compare(password, user.password_hash);

    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    // 4. Generate the JWT Token (The "Digital Passport")
    // We sign it with your SECRET KEY from .env
    const token = jwt.sign(
      { id: user.id, username: user.username }, // Payload (Data inside the passport)
      process.env.JWT_SECRET,                  // The Secret Stamp
      { expiresIn: '12h' }                     // Expiration (12 hours)
    );

    // 5. Send the Token to the Frontend
    res.json({ 
      success: true, 
      token: token, 
      user: { username: user.username } 
    });

  } catch (err) {
    console.error("Login Error:", err.message);
    res.status(500).json({ error: "An internal error occurred. Please try again later." });
  }
});



// --- DELETE ROUTES ---

// 1. Delete Vehicle Log
app.delete('/api/logs/vehicles/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const { error } = await supabase
      .from('vehicle_logs')
      .delete()
      .eq('id', id);

    if (error) throw error;
    res.json({ success: true, message: "Vehicle log deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Delete Employee Log
app.delete('/api/logs/employees/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  try {
    const { error } = await supabase
      .from('attendance_logs')
      .delete()
      .eq('id', id);

    if (error) throw error;
    res.json({ success: true, message: "Employee log deleted" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- DELETE ALL LOGS (CLEAR HISTORY) ---

// 1. Clear All Vehicle Logs
app.delete('/api/logs/vehicles', authenticateToken, async (req, res) => {
  try {
    // FIX: We delete everything where entry_time is after 1970.
    // This effectively selects ALL rows without causing a UUID error.
    const { error } = await supabase
      .from('vehicle_logs')
      .delete()
      .gt('entry_time', '1970-01-01T00:00:00Z'); 

    if (error) throw error;
    res.json({ success: true, message: "All Vehicle Logs Cleared" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 2. Clear All Employee Logs
app.delete('/api/logs/employees', authenticateToken, async (req, res) => {
  try {
    const { error } = await supabase
      .from('attendance_logs')
      .delete()
      .gt('entry_time', '1970-01-01T00:00:00Z');

    if (error) throw error;
    res.json({ success: true, message: "All Employee Logs Cleared" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


// Apply general rate limiting to all API routes
app.use('/api/', apiLimiter);

const PORT = process.env.PORT || 5000;
app.listen(PORT, ()=>{
    console.log('\n🚀 ===== EasyEntry Server Started =====');
    console.log(`📍 Server: http://localhost:${PORT}`);
    console.log(`🔒 Security: ENABLED`);
    console.log(`🌐 CORS: DEVELOPMENT MODE (All origins allowed)`);
    console.log(`⚡ Rate Limiting: Active`);
    console.log(`🛡️  Environment: ${process.env.NODE_ENV || 'development'}`);
    console.log('⚠️  NOTE: Switch to production CORS before deployment!');
    console.log('======================================\n');
});