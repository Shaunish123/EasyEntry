import { useEffect, useState, useRef } from "react";
import { fetchVehicleLogs, fetchEmployeeLogs, deleteLog, deleteAllLogs, loginAdmin } from "../services/dbService";
import { Download, Car, Users, RefreshCw, ArrowLeft, AlertTriangle, Trash2, QrCode, Save, History, Activity, LogOut, ShieldCheck, Lock } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { QRCodeCanvas } from "qrcode.react";
import toast, { Toaster } from 'react-hot-toast';

export default function AdminLogin() {
  // AUTH STATE
  const [token, setToken] = useState(localStorage.getItem('token'));
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  
  // DASHBOARD STATE
  const [activeTab, setActiveTab] = useState("live");
  const [dataContext, setDataContext] = useState("vehicles");
  const [vehicleData, setVehicleData] = useState([]);
  const [employeeData, setEmployeeData] = useState([]);
  const [loading, setLoading] = useState(false);
  
  // QR STATE
  const [qrForm, setQrForm] = useState({ id: "", name: "", dept: "" });
  const qrRef = useRef();

  // --- EFFECT: LOAD DATA IF LOGGED IN ---
  useEffect(() => {
    if (token && activeTab !== 'qr') {
      loadData();
    }
  }, [token, activeTab]);

  const loadData = async () => {
    setLoading(true);
    const vLogs = await fetchVehicleLogs();
    const eLogs = await fetchEmployeeLogs();
    setVehicleData(vLogs);
    setEmployeeData(eLogs);
    setLoading(false);
  };

  // --- LOGIN LOGIC ---
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    const result = await loginAdmin(loginForm.username, loginForm.password);
    
    if (result.success) {
      setToken(result.token); // This switches the UI to Dashboard
    } else {
      setError(result.message);
    }
  };

  const handleLogout = () => {
    if(window.confirm("Log out of Admin Console?")) {
      localStorage.removeItem('token');
      setToken(null);
      setLoginForm({ username: '', password: '' });
    }
  };

  // --- DASHBOARD ACTIONS ---
  const handleDelete = async (id) => {
    if (!window.confirm("Delete this record permanently?")) return;
    const result = await deleteLog(id, dataContext);
    if (result.success) {
      toast.success('Record deleted successfully');
      loadData();
    } else {
      toast.error('Failed to delete record');
    }
  };

  const handleClearAll = async () => {
    const code = prompt(`⚠️ DANGER ZONE\n\nType "DELETE" to wipe ALL ${dataContext} history permanently:`);
    if (code === "DELETE") {
      const result = await deleteAllLogs(dataContext);
      if (result.success) {
        toast.success(`All ${dataContext} logs cleared successfully!`, { duration: 4000 });
        loadData();
      } else {
        toast.error('Failed to clear logs');
      }
    }
  };

  const downloadQR = () => {
    const canvas = qrRef.current.querySelector("canvas");
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = `QR_${qrForm.id}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success(`QR code saved: ${qrForm.id}`, { duration: 3000 });
  };

  const downloadCSV = () => {
    const data = dataContext === "vehicles" ? vehicleData : employeeData;
    if (data.length === 0) {
      toast.error("No data available to export");
      return;
    }
    
    // Helper function to escape CSV fields (handles commas, quotes, newlines)
    const escapeCSV = (field) => {
      if (field === null || field === undefined) return "-";
      const str = String(field);
      // If field contains comma, quote, or newline, wrap in quotes and escape existing quotes
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };
    
    // Generate report date in DD-MM-YYYY format
    const today = new Date();
    const reportDate = `${String(today.getDate()).padStart(2, '0')}-${String(today.getMonth() + 1).padStart(2, '0')}-${today.getFullYear()}`;
    
    let csvContent;
    let filename;
    
    if (dataContext === "employees") {
      filename = `Employee Report ${reportDate}.csv`;
      
      // Table headers only
      csvContent = "Employee ID,Employee Name,Time In,Time Out,Total Time,Created On,Department\n";
      
      // Data rows
      const rows = data.map(row => {
        const entryTime = new Date(row.entry_time);
        const exitTime = row.exit_time ? new Date(row.exit_time) : null;
        
        // Calculate total time
        let totalTime = "-";
        if (exitTime) {
          const diffMs = exitTime - entryTime;
          const hours = Math.floor(diffMs / (1000 * 60 * 60));
          const minutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));
          totalTime = `${hours}h ${minutes}m`;
        }
        
        return [
          escapeCSV(row.employee_id),
          escapeCSV(row.name),
          escapeCSV(entryTime.toLocaleString()),
          exitTime ? escapeCSV(exitTime.toLocaleString()) : "-",
          escapeCSV(totalTime),
          escapeCSV(new Date(row.created_at).toLocaleDateString()),
          escapeCSV(row.dept)
        ].join(",");
      }).join("\n");
      
      csvContent += rows;
    } else {
      filename = `Vehicle Report ${reportDate}.csv`;
      
      // Table headers only
      csvContent = "Plate Number,Status,Entry Time,Exit Time,Created On\n";
      
      // Data rows
      const rows = data.map(row => {
        const entryTime = new Date(row.entry_time);
        const exitTime = row.exit_time ? new Date(row.exit_time) : null;
        
        return [
          escapeCSV(row.plate_number),
          escapeCSV(row.status),
          escapeCSV(entryTime.toLocaleString()),
          exitTime ? escapeCSV(exitTime.toLocaleString()) : "-",
          escapeCSV(new Date(row.created_at).toLocaleDateString())
        ].join(",");
      }).join("\n");
      
      csvContent += rows;
    }
    
    // Use Blob for better encoding support
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    toast.success(`CSV exported: ${filename}`, { duration: 3000 });
  };

  // --- VIEW 1: LOGIN FORM (If no token) ---
  if (!token) {
    return (
      <div className="min-h-screen bg-iris-deep flex flex-col items-center justify-center p-6">
        <div className="bg-iris-sage p-8 rounded-2xl shadow-2xl w-full max-w-md border border-iris-moss/20">
          <div className="text-center mb-8">
            <div className="bg-iris-purple w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4 shadow-lg">
              <ShieldCheck size={32} className="text-black" />
            </div>
            <h1 className="text-2xl font-bold text-black">Admin Access</h1>
            <p className="text-black/60">Secure Gateway</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-bold text-black mb-1">Username</label>
              <input 
                type="text" 
                className="w-full p-3 rounded-lg bg-white/50 border border-iris-moss/30 focus:border-iris-purple focus:ring-2 focus:ring-iris-purple/50 outline-none transition text-black"
                value={loginForm.username}
                onChange={e => setLoginForm({...loginForm, username: e.target.value})}
                placeholder="admin"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-black mb-1">Password</label>
              <input 
                type="password" 
                className="w-full p-3 rounded-lg bg-white/50 border border-iris-moss/30 focus:border-iris-purple focus:ring-2 focus:ring-iris-purple/50 outline-none transition text-black"
                value={loginForm.password}
                onChange={e => setLoginForm({...loginForm, password: e.target.value})}
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="bg-red-100 text-red-600 p-3 rounded-lg text-sm font-bold flex items-center gap-2">
                <AlertTriangle size={16} /> {error}
              </div>
            )}

            <button type="submit" className="w-full bg-iris-purple hover:bg-iris-purple/90 text-black font-bold py-3 rounded-lg shadow-lg transition flex items-center justify-center gap-2">
              <Lock size={18} /> Login
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link to="/" className="text-sm text-black/50 hover:text-black hover:underline flex items-center justify-center gap-1">
              <ArrowLeft size={14} /> Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // --- VIEW 2: DASHBOARD (If token exists) ---
  const isToday = (d) => new Date(d).toDateString() === new Date().toDateString();
  const getFilteredData = () => {
    const raw = dataContext === "vehicles" ? vehicleData : employeeData;
    return activeTab === "live" ? raw.filter(r => isToday(r.entry_time)) : raw.filter(r => !isToday(r.entry_time));
  };

  return (
    <div className="min-h-screen bg-iris-deep pb-12 overflow-x-hidden">
      {/* Header */}
      <div className="p-3 sm:p-6 flex justify-between items-center border-b border-iris-moss/30 bg-iris-purple/50 backdrop-blur-sm sticky top-0 z-50 gap-2">
        <div className="flex items-center gap-2 sm:gap-4 min-w-0 flex-1">
          <Link to="/" className="p-1.5 sm:p-2 rounded-full hover:bg-urban-slate/10 flex-shrink-0">
            <ArrowLeft size={18} className="sm:w-5 sm:h-5" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold text-black truncate">Admin</h1>
            <p className="text-xs text-black/60 font-mono hidden sm:block">SECURE SESSION ACTIVE</p>
          </div>
        </div>
        
        <div className="flex gap-1 sm:gap-2 items-center flex-shrink-0">
          {activeTab !== 'qr' && (
            <>
              <button onClick={loadData} className="p-2 sm:p-2.5 bg-iris-moss/30 hover:bg-iris-moss/50 rounded-lg text-black transition">
                <RefreshCw size={16} className="sm:w-[18px] sm:h-[18px]" />
              </button>
              <button onClick={downloadCSV} className="hidden sm:flex items-center gap-2 px-4 py-2.5 bg-iris-purple text-black rounded-lg hover:bg-iris-purple/90 transition text-sm font-medium">
                <Download size={18} /> Export CSV
              </button>
              <button onClick={downloadCSV} className="flex sm:hidden p-2 bg-iris-purple text-black rounded-lg hover:bg-iris-purple/90 transition">
                <Download size={16} />
              </button>
            </>
          )}
          <button onClick={handleLogout} className="hidden sm:flex items-center gap-2 px-4 py-2.5 bg-red-500/10 text-red-900 border border-red-900/20 rounded-lg hover:bg-red-500/20 transition text-sm font-bold">
            <LogOut size={18} /> Logout
          </button>
          <button onClick={handleLogout} className="flex sm:hidden p-2 bg-red-500/10 text-red-900 border border-red-900/20 rounded-lg hover:bg-red-500/20 transition">
            <LogOut size={16} />
          </button>
        </div>
      </div>

      {/* Main Tabs */}
      <div className="px-3 sm:px-6 pt-4 sm:pt-6 pb-3 sm:pb-4 flex gap-2 sm:gap-3 border-b border-iris-moss/20 overflow-x-auto scrollbar-hide">
        <button onClick={() => setActiveTab("live")} className={`flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-lg font-medium transition whitespace-nowrap text-sm sm:text-base ${activeTab === "live" ? "bg-iris-purple text-black shadow-md" : "text-black/70 hover:bg-iris-moss/30"}`}>
          <Activity size={16} className="sm:w-[18px] sm:h-[18px]" /> Live
        </button>
        <button onClick={() => setActiveTab("history")} className={`flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-lg font-medium transition whitespace-nowrap text-sm sm:text-base ${activeTab === "history" ? "bg-iris-purple text-black shadow-md" : "text-black/70 hover:bg-iris-moss/30"}`}>
          <History size={16} className="sm:w-[18px] sm:h-[18px]" /> History
        </button>
        <button onClick={() => setActiveTab("qr")} className={`flex items-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 rounded-lg font-medium transition whitespace-nowrap text-sm sm:text-base ${activeTab === "qr" ? "bg-iris-purple text-black shadow-md" : "text-black/70 hover:bg-iris-moss/30"}`}>
          <QrCode size={16} className="sm:w-[18px] sm:h-[18px]" /> QR Pass
        </button>
      </div>

      {/* Content Area */}
      <div className="p-3 sm:p-6">
        <div className="max-w-7xl mx-auto bg-iris-sage rounded-xl sm:rounded-2xl border border-iris-moss/20 min-h-[400px] sm:min-h-[500px] p-4 sm:p-6 shadow-xl overflow-hidden">
          
          {/* QR VIEW */}
          {activeTab === 'qr' && (
            <div className="flex flex-col md:flex-row gap-6 sm:gap-12 animate-in">
              <div className="flex-1 space-y-4 sm:space-y-6">
                <h2 className="text-xl sm:text-2xl font-bold text-black">New Employee Pass</h2>
                <div className="space-y-3 sm:space-y-4">
                  <input type="text" placeholder="ID (e.g. EMP001)" className="w-full p-3 rounded-lg bg-white border-none shadow-sm focus:ring-2 focus:ring-iris-purple text-sm sm:text-base" value={qrForm.id} onChange={e => setQrForm({...qrForm, id: e.target.value})} />
                  <input type="text" placeholder="Name" className="w-full p-3 rounded-lg bg-white border-none shadow-sm focus:ring-2 focus:ring-iris-purple text-sm sm:text-base" value={qrForm.name} onChange={e => setQrForm({...qrForm, name: e.target.value})} />
                  <input type="text" placeholder="Dept" className="w-full p-3 rounded-lg bg-white border-none shadow-sm focus:ring-2 focus:ring-iris-purple text-sm sm:text-base" value={qrForm.dept} onChange={e => setQrForm({...qrForm, dept: e.target.value})} />
                </div>
              </div>
              <div className="flex-1 flex flex-col items-center justify-center bg-white/20 rounded-xl sm:rounded-2xl p-6 sm:p-8 border-2 border-dashed border-black/10">
                {qrForm.id ? (
                  <div ref={qrRef} className="text-center">
                    <div className="bg-white p-6 sm:p-8 rounded-xl inline-block shadow-lg">
                      <QRCodeCanvas 
                        value={JSON.stringify({id: qrForm.id, n: qrForm.name, d: qrForm.dept})} 
                        size={180} 
                        level="L" 
                        includeMargin={true}
                        marginSize={4}
                        className="sm:w-[200px] sm:h-[200px]"
                      />
                    </div>
                    <p className="font-bold mt-3 sm:mt-4 text-sm sm:text-base">{qrForm.name}</p>
                    <button onClick={downloadQR} className="mt-3 sm:mt-4 bg-black text-white px-5 sm:px-6 py-2 rounded-lg flex gap-2 mx-auto text-sm sm:text-base"><Save size={16} className="sm:w-[18px] sm:h-[18px]"/> Save</button>
                  </div>
                ) : <p className="text-black/40 text-sm sm:text-base">Enter details to generate</p>}
              </div>
            </div>
          )}

          {/* TABLE VIEW */}
          {activeTab !== 'qr' && (
            <>
              <div className="flex flex-col sm:flex-row justify-between gap-3 sm:gap-0 mb-4 sm:mb-6">
                <div className="flex bg-white/20 p-1 rounded-lg w-full sm:w-auto">
                  <button onClick={() => setDataContext("vehicles")} className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-md font-bold transition text-sm ${dataContext === "vehicles" ? "bg-iris-purple text-black shadow" : "text-black/60"}`}><Car size={14} className="inline mr-1 sm:mr-2 sm:w-4 sm:h-4"/> Vehicles</button>
                  <button onClick={() => setDataContext("employees")} className={`flex-1 sm:flex-none px-3 sm:px-4 py-2 rounded-md font-bold transition text-sm ${dataContext === "employees" ? "bg-iris-purple text-black shadow" : "text-black/60"}`}><Users size={14} className="inline mr-1 sm:mr-2 sm:w-4 sm:h-4"/> Employees</button>
                </div>
                {activeTab === 'history' && <button onClick={handleClearAll} className="text-red-700 hover:bg-red-100 px-4 py-2 rounded-lg font-bold border border-red-200 text-sm w-full sm:w-auto"><Trash2 size={14} className="inline mr-1 sm:mr-2 sm:w-4 sm:h-4"/> Clear History</button>}
              </div>

              <div className="overflow-x-auto -mx-4 sm:mx-0 px-4 sm:px-0">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead className="border-b border-black/10">
                    <tr>
                      <th className="p-2 sm:p-4 text-black/60 text-xs sm:text-sm">Identifier</th>
                      <th className="p-2 sm:p-4 text-black/60 text-xs sm:text-sm">Status</th>
                      <th className="p-2 sm:p-4 text-black/60 text-xs sm:text-sm">Entry Time</th>
                      <th className="p-2 sm:p-4 text-black/60 text-xs sm:text-sm">Details</th>
                      <th className="p-2 sm:p-4 text-right text-black/60 text-xs sm:text-sm">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-black/5">
                    {getFilteredData().map((row, i) => (
                      <tr key={i} className="hover:bg-white/10">
                        <td className="p-2 sm:p-4 font-bold text-xs sm:text-sm">{dataContext === 'vehicles' ? row.plate_number : row.name}</td>
                        <td className="p-2 sm:p-4"><span className="bg-white/40 px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-xs font-bold">{row.status}</span></td>
                        <td className="p-2 sm:p-4 text-xs sm:text-sm opacity-80 whitespace-nowrap">{new Date(row.entry_time).toLocaleString()}</td>
                        <td className="p-2 sm:p-4 text-xs sm:text-sm opacity-80">{dataContext === 'employees' && row.exit_time ? `${((new Date(row.exit_time) - new Date(row.entry_time))/(1000*60*60)).toFixed(1)}h` : '-'}</td>
                        <td className="p-2 sm:p-4 text-right"><button onClick={() => handleDelete(row.id)} className="text-black/20 hover:text-red-600 p-1"><Trash2 size={16} className="sm:w-[18px] sm:h-[18px]"/></button></td>
                      </tr>
                    ))}
                    {getFilteredData().length === 0 && <tr><td colSpan="5" className="p-6 sm:p-8 text-center opacity-50 text-sm">No records found.</td></tr>}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      </div>
      
      {/* Toast Notifications */}
      <Toaster 
        position="top-center"
        toastOptions={{
          duration: 3000,
          style: {
            background: '#82AB7D',
            color: '#000',
            fontWeight: '500',
            padding: '16px',
            borderRadius: '12px',
            border: '2px solid #6A6B4E',
          },
          success: {
            iconTheme: {
              primary: '#22c55e',
              secondary: '#fff',
            },
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#fff',
            },
          },
        }}
      />
    </div>
  );
}