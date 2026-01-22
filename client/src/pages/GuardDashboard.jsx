import { useState, useRef, useCallback, useEffect } from "react";
import Webcam from "react-webcam";
import jsQR from "jsqr"; 
import { Camera, RefreshCw, CheckCircle, ArrowLeft, Loader2, Edit2, QrCode } from "lucide-react"; 
import { Link } from "react-router-dom";
import toast, { Toaster } from 'react-hot-toast';
import { analyzeImage } from "../services/aiService"; 
import { dataURItoBlob } from "../utils/imageUtils"; 
import { logVehicleEntry, logEmployeeEntry } from "../services/dbService";

export default function GuardDashboard() {
  const [image, setImage] = useState(null);
  const [loading, setLoading] = useState(false);
  
  // 'result' holds AI data (Confidence, etc.)
  const [result, setResult] = useState(null);
  
  // 'plateText' is the editable text box value (Used for both Cars & QR)
  const [plateText, setPlateText] = useState(""); 
  
  // 'qrResult' is non-null ONLY if we scanned a QR code
  const [qrResult, setQrResult] = useState(null);

  const webcamRef = useRef(null);

  // --- 1. THE AUTO-SCANNER LOGIC (QR WATCHER) ---
  useEffect(() => {
    // Only scan if we are in "Camera Mode" (no captured image yet)
    if (image) return;

    const interval = setInterval(() => {
      if (webcamRef.current && webcamRef.current.video) {
        const video = webcamRef.current.video;
        
        // Ensure video is ready
        if (video.readyState === 4) {
          // Create a virtual canvas to read pixel data
          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          
          // Get raw pixel data
          const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
          
          // Scan for QR
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert",
          });

          if (code) {
            console.log("QR Found:", code.data);
            
            // A. Beep (Feedback)
            const audio = new Audio("https://actions.google.com/sounds/v1/alarms/beep_short.ogg");
            audio.play().catch(e => console.log("Audio play failed")); 

            // B. Lock the screen (Capture the frame)
            capture(); 
            
            // C. Set the State
            setQrResult(code.data); // Mark as QR Scan
            setPlateText(code.data); // Pre-fill the input box
            setResult({ confidence: 1.0 }); // Dummy confidence
          }
        }
      }
    }, 500); // Check every 500ms

    return () => clearInterval(interval); 
  }, [image]); 

  const capture = useCallback(() => {
    const imageSrc = webcamRef.current.getScreenshot();
    setImage(imageSrc);
    setResult(null);
    setQrResult(null); // Reset mode
    setPlateText(""); 
  }, [webcamRef]);

  const retake = () => {
    setImage(null);
    setResult(null);
    setQrResult(null);
    setLoading(false);
    setPlateText("");
  };

  const submitToAI = async () => {
    if (!image) return;
    setLoading(true);

    const blob = dataURItoBlob(image);
    const response = await analyzeImage(blob);

    setLoading(false);

    if (response.success) {
      setResult(response);
      setPlateText(response.plate_number);
      toast.success('Plate detected successfully!');
    } else {
      toast.error("AI Error: " + response.message);
    }
  };

  // --- 2. THE UPDATED CONFIRMATION LOGIC ---
  const handleConfirm = async () => {
    // Safety check: Don't submit empty text
    if (!plateText) return;

    let response;

    // DECISION: Which Backend Route do we call?
    if (qrResult) {
       // CASE A: It is an Employee (QR)
       // We pass the raw text. The service will try to parse it as JSON or use it as ID.
       console.log("Submitting Employee Log...");
       response = await logEmployeeEntry(plateText);
    } else {
       // CASE B: It is a Vehicle (AI)
       console.log("Submitting Vehicle Log...");
       response = await logVehicleEntry(plateText);
    }

    // FEEDBACK: Handle the server response
    if (response.type === 'ERROR') {
      // Failure
      toast.error(response.message, { duration: 4000 });
    } else {
      // Success!
      // Your backend returns messages like "Overtime Started" or "Vehicle Parked"
      if (response.hours_worked) {
        toast.success(
          `${response.message}\n🕒 Duration: ${response.exact_duration}`,
          { duration: 5000, style: { whiteSpace: 'pre-line' } }
        );
      } else {
        toast.success(response.message, { duration: 4000 });
      }
      retake(); // Reset screen for the next person/car
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-iris-deep">
      {/* Header - Compact on mobile, overlay style */}
      <div className="p-2 sm:p-4 flex items-center justify-between border-b border-iris-moss/30 bg-iris-sage/20 backdrop-blur-sm md:relative md:z-10">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link to="/" className="p-1.5 sm:p-2 rounded-full hover:bg-iris-moss/20 text-iris-text">
            <ArrowLeft size={18} className="sm:w-5 sm:h-5" />
          </Link>
          <div>
            <h1 className="text-sm sm:text-lg font-bold text-iris-text">Scanner</h1>
            <p className="text-xs text-iris-text/70 hidden sm:block">Active Monitoring</p>
          </div>
        </div>
      </div>

      {/* Main Content - Full screen on mobile */}
      <div className="flex-1 flex flex-col items-center justify-start sm:justify-center p-0 sm:p-6 overflow-auto">
        
        {image ? (
          <div className="w-full max-w-lg space-y-4 sm:space-y-6 px-3 py-4 sm:px-0">
            <img 
              src={image} 
              alt="Captured" 
              className="w-full rounded-xl sm:rounded-2xl border-2 shadow-xl border-iris-purple/50 max-h-[60vh] object-contain"
            />
            
            {(result || qrResult) && (
              <div className="p-4 sm:p-6 border rounded-xl sm:rounded-2xl bg-iris-sage border-iris-moss/30 animate-in space-y-3 sm:space-y-4">
                <div className="flex justify-between items-center">
                  <p className="text-sm font-medium text-iris-text flex items-center gap-2">
                    {qrResult ? <><QrCode size={16}/> QR CODE DETECTED</> : "PLATE DETECTED"}
                  </p>
                  {!qrResult && (
                    <span className="text-xs font-bold text-iris-text bg-iris-purple/30 px-3 py-1 rounded-full">
                      {(result?.confidence * 100).toFixed(0)}%
                    </span>
                  )}
                </div>
                
                <div className="relative">
                  <input
                    type="text"
                    value={plateText}
                    onChange={(e) => setPlateText(e.target.value.toUpperCase())}
                    className="w-full bg-white text-iris-text text-center text-2xl sm:text-3xl font-mono font-bold border-2 border-iris-moss/30 rounded-xl p-3 sm:p-4 focus:border-iris-purple focus:outline-none tracking-wider uppercase"
                  />
                  <Edit2 className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 text-iris-text/50 pointer-events-none" size={18} />
                </div>
                
                <p className="text-center text-xs text-iris-text">
                  {qrResult ? "Verified Pass" : "Tap to edit if needed"}
                </p>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full sm:max-w-lg relative overflow-hidden bg-black" style={{ height: 'calc(75vh - 60px)' }}>
            <div className="relative w-full h-full flex items-center justify-center">
              <Webcam
                audio={false}
                ref={webcamRef}
                screenshotFormat="image/jpeg"
                className="w-full h-full object-cover sm:rounded-2xl"
                videoConstraints={{ 
                  facingMode: "environment",
                  aspectRatio: 1,
                  width: 1080,
                  height: 1080
                }}
                screenshotQuality={1}
              />
              {/* Scanning overlay with center focus box */}
              <div className="absolute inset-0 pointer-events-none">
                {/* Top overlay */}
                <div className="absolute top-0 left-0 right-0 h-[15%] bg-black/50"></div>
                {/* Bottom overlay */}
                <div className="absolute bottom-0 left-0 right-0 h-[15%] bg-black/50"></div>
                {/* Left overlay */}
                <div className="absolute top-[15%] bottom-[15%] left-0 w-[10%] sm:w-[5%] bg-black/50"></div>
                {/* Right overlay */}
                <div className="absolute top-[15%] bottom-[15%] right-0 w-[10%] sm:w-[5%] bg-black/50"></div>
                
                {/* Center scanning area with border */}
                <div className="absolute top-[15%] bottom-[15%] left-[10%] right-[10%] sm:left-[5%] sm:right-[5%] border-2 border-iris-purple rounded-2xl">
                  {/* Corner markers */}
                  <div className="absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 border-white rounded-tl-xl"></div>
                  <div className="absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 border-white rounded-tr-xl"></div>
                  <div className="absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 border-white rounded-bl-xl"></div>
                  <div className="absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 border-white rounded-br-xl"></div>
                  {/* Scanning line */}
                  <div className="w-full h-1 bg-gradient-to-r from-transparent via-iris-purple to-transparent absolute top-1/2 animate-pulse shadow-lg shadow-iris-purple/50"></div>
                </div>
              </div>
              <p className="absolute bottom-6 w-full text-center text-sm text-white bg-gradient-to-t from-black/80 to-transparent py-4 backdrop-blur-sm font-medium">
                📱 Point at QR code or license plate
              </p>
            </div>
          </div>
        )}

      </div>

      {/* Controls - Fixed bottom on mobile */}
      <div className="p-3 sm:p-6 border-t border-iris-moss/30 bg-iris-sage/90 backdrop-blur-md shadow-lg sm:shadow-none">
        <div className="max-w-lg mx-auto flex gap-2 sm:gap-4">
          
          {image ? (
            <>
              <button 
                onClick={retake}
                disabled={loading}
                className="flex-1 py-3 sm:py-4 bg-iris-moss/30 hover:bg-iris-moss/50 rounded-lg sm:rounded-xl font-medium flex items-center justify-center gap-2 disabled:opacity-50 text-iris-text text-sm sm:text-base"
              >
                <RefreshCw size={18} className="sm:w-5 sm:h-5" /> <span className="hidden xs:inline">Retake</span><span className="xs:hidden">↻</span>
              </button>
              
              {!result && !qrResult ? (
                <button 
                  onClick={submitToAI}
                  disabled={loading}
                  className="flex-1 py-3 sm:py-4 bg-iris-purple text-white rounded-lg sm:rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-iris-purple/90 disabled:opacity-50 text-sm sm:text-base"
                >
                  {loading ? <Loader2 className="animate-spin" size={18} /> : <CheckCircle size={18} />} 
                  <span className="sm:inline">{loading ? "Analyzing..." : "Analyze"}</span>
                </button>
              ) : (
                <button 
                  onClick={handleConfirm}
                  className="flex-1 py-3 sm:py-4 bg-iris-purple text-white rounded-lg sm:rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-iris-purple/90 text-sm sm:text-base"
                >
                  <CheckCircle size={18} /> Confirm
                </button>
              )}
            </>
          ) : (
            <button 
              onClick={capture}
              className="w-full py-3 sm:py-4 bg-iris-purple text-white rounded-lg sm:rounded-xl font-medium flex items-center justify-center gap-2 hover:bg-iris-purple/90 active:scale-95 transition-transform text-sm sm:text-base"
            >
              <Camera size={20} className="sm:w-6 sm:h-6" /> Capture
            </button>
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