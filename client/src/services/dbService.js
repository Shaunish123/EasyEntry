import axios from 'axios';

const API_URL = 'http://localhost:5000/api'; 

// --- HELPER: GET AUTH HEADER ---
// This grabs the token from storage and formats it for the backend
const getAuthHeaders = () => {
  const token = localStorage.getItem('token');
  return {
    headers: { Authorization: `Bearer ${token}` }
  };
};

// --- 1. LOGIN ADMIN (NEW) ---
export const loginAdmin = async (username, password) => {
  try {
    const response = await axios.post(`${API_URL}/auth/login`, { username, password });
    if (response.data.token) {
      // Save the token to the browser's local storage
      localStorage.setItem('token', response.data.token);
    }
    return response.data;
  } catch (error) {
    console.error("Login Error:", error);
    return { 
      success: false, 
      message: error.response?.data?.error || "Login Failed" 
    };
  }
};

// --- 2. LOG VEHICLE ENTRY ---
export const logVehicleEntry = async (plateNumber) => {
  try {
    const response = await axios.post(`${API_URL}/vehicle-scan`, { plate_number: plateNumber });
    return response.data;
  } catch (error) {
    return { message: error.response?.data?.error || "Server Error", type: "ERROR" };
  }
};

// --- 3. LOG EMPLOYEE ENTRY ---
export const logEmployeeEntry = async (qrData) => {
  try {
    let payload = {};
    try {
      const parsed = JSON.parse(qrData);
      payload = {
        id: parsed.id || parsed, 
        name: parsed.n || parsed.name || "Unknown", 
        dept: parsed.d || parsed.dept || "General"  
      };
    } catch (e) {
      payload = { id: qrData, name: "Unknown", dept: "General" };
    }

    const response = await axios.post(`${API_URL}/scan`, { ...payload, is_manual: false });
    return response.data;
  } catch (error) {
    return { message: error.response?.data?.error || "Server Error", type: "ERROR" };
  }
};

// --- 4. FETCH LOGS (Public for now) ---
export const fetchVehicleLogs = async () => {
  try { return (await axios.get(`${API_URL}/logs/vehicles`)).data; } 
  catch (e) { return []; }
};

export const fetchEmployeeLogs = async () => {
  try { return (await axios.get(`${API_URL}/logs/employees`)).data; } 
  catch (e) { return []; }
};

// --- 5. DELETE SINGLE RECORD (SECURED) ---
export const deleteLog = async (id, type) => {
  try {
    // We pass getAuthHeaders() as the second/third argument
    await axios.delete(`${API_URL}/logs/${type}/${id}`, getAuthHeaders());
    return { success: true };
  } catch (error) {
    console.error("Delete Error:", error);
    // If token is expired (401), kick them out
    if (error.response && error.response.status === 401) {
      alert("Session expired. Please login again.");
      localStorage.removeItem('token');
      window.location.reload();
    }
    return { success: false, message: "Failed to delete" };
  }
};

// --- 6. DELETE ALL RECORDS (SECURED) ---
export const deleteAllLogs = async (type) => {
  try {
    await axios.delete(`${API_URL}/logs/${type}`, getAuthHeaders());
    return { success: true };
  } catch (error) {
    console.error("Delete All Error:", error);
    if (error.response && error.response.status === 401) {
      alert("Session expired. Please login again.");
      localStorage.removeItem('token');
      window.location.reload();
    }
    return { success: false, message: "Failed to clear logs" };
  }
};