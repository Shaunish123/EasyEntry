import os
import traceback
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from ultralytics import YOLO
from paddleocr import PaddleOCR
import cv2
import numpy as np

app = FastAPI()

# ====== LOCAL DEVELOPMENT MODE ======
# Permissive CORS for local testing
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all origins for development
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ====== PRODUCTION MODE (Uncomment for office deployment) ======
# CORS - Restricted to internal office network
"""
allowed_origins = [
    "http://localhost:5173",
    "http://localhost:3000",
    "http://localhost:5000",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:3000",
    "http://127.0.0.1:5000",
    # Add your office server IPs here:
    # "http://192.168.1.100:5173",
    # "http://office-server.local:5173"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,  # Restricted list
    allow_credentials=True,
    allow_methods=["POST", "GET"],  # Only needed methods
    allow_headers=["*"],
)
"""

# Security Configuration
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB limit
ALLOWED_MIME_TYPES = {
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp'
}

print("🚀 Starting AI Service (DEVELOPMENT MODE)...")
print("⚠️  CORS: All origins allowed (for local testing)")
print("⚠️  Switch to production CORS before deployment!")

# --- LOAD MODELS ---
try:
    # 1. Initialize Paddle (Angle Classification enabled HERE)
    reader = PaddleOCR(use_angle_cls=True, lang='en')
    
    # 2. Initialize YOLO
    model_path = "plate_model.pt"
    if not os.path.exists(model_path):
        print("⚠️ Custom model not found, using generic YOLOv8n")
        model = YOLO("yolov8n.pt")
    else:
        print("✅ Custom Plate Model Loaded")
        model = YOLO(model_path)
except Exception as e:
    print(f"CRITICAL ERROR LOADING MODELS: {e}")

@app.post("/read-plate")
async def read_plate(file: UploadFile = File(...)):
    # ====== SECURITY VALIDATION ======
    # 1. Validate MIME type
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400, 
            detail=f"Invalid file type. Allowed: {', '.join(ALLOWED_MIME_TYPES)}"
        )
    
    # 2. Read file with size limit
    contents = await file.read()
    file_size = len(contents)
    
    if file_size == 0:
        raise HTTPException(status_code=400, detail="Empty file received")
    
    if file_size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400, 
            detail=f"File too large. Maximum size: {MAX_FILE_SIZE / 1024 / 1024}MB"
        )
    
    # 3. Validate filename (prevent path traversal)
    if file.filename and (".." in file.filename or "/" in file.filename or "\\" in file.filename):
        raise HTTPException(status_code=400, detail="Invalid filename")
    
    try:
        # ====== IMAGE PROCESSING ======
        # Save debug image (optional - can be disabled in production)
        if os.getenv("SAVE_DEBUG_IMAGES", "false").lower() == "true":
            with open("debug_received_image.jpg", "wb") as f:
                f.write(contents)
            print("📸 Saved debug image to ai-service/debug_received_image.jpg")

        nparr = np.frombuffer(contents, np.uint8)
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        
        if image is None:
            return {"success": False, "message": "Could not decode image"}

        # Run YOLO
        results = model(image, conf=0.25, verbose=False)
        
        best_text = ""
        max_conf = 0.0
        
        for result in results:
            for box in result.boxes:
                # Crop Logic
                x1, y1, x2, y2 = map(int, box.xyxy[0])
                h, w, _ = image.shape
                y1, y2 = max(0, y1-5), min(h, y2+5)
                x1, x2 = max(0, x1-5), min(w, x2+5)
                
                crop = image[y1:y2, x1:x2]
                if crop.size == 0: continue

                # --- 1. RUN OCR (FIXED: Removed cls=True) ---
                ocr_result = reader.ocr(crop)
                
                if not ocr_result:
                    continue

                # --- 2. PARSE RESULTS (FIXED: Handle Dict vs List) ---
                
                # Check 1: Is the result a list containing a Dictionary? (New Version)
                # Structure: [{'rec_texts': ['UP14...'], 'rec_scores': [0.99]}]
                if isinstance(ocr_result, list) and len(ocr_result) > 0 and isinstance(ocr_result[0], dict):
                    data = ocr_result[0]
                    texts = data.get('rec_texts', [])
                    scores = data.get('rec_scores', [])
                    
                    # Loop through the extracted lists directly
                    for i in range(len(texts)):
                        text_detected = texts[i]
                        confidence = scores[i]
                        
                        # Process Text
                        clean_text = "".join(e for e in text_detected if e.isalnum()).upper()
                        if clean_text.startswith("IND") and len(clean_text) > 3:
                            clean_text = clean_text[3:]
                        
                        if len(clean_text) > 4 and confidence > max_conf:
                            best_text = clean_text
                            max_conf = confidence

                # Check 2: Is the result a list of lists? (Old Version)
                # Structure: [ [[box], ['UP14...', 0.99]] ]
                elif isinstance(ocr_result, list):
                    # Flatten if nested
                    lines = ocr_result[0] if (len(ocr_result) > 0 and isinstance(ocr_result[0], list)) else ocr_result
                    
                    for line in lines:
                        if isinstance(line, (list, tuple)) and len(line) >= 2:
                            text_detected = line[1][0]
                            confidence = line[1][1]
                            
                            # Process Text
                            clean_text = "".join(e for e in text_detected if e.isalnum()).upper()
                            if clean_text.startswith("IND") and len(clean_text) > 3:
                                clean_text = clean_text[3:]

                            if len(clean_text) > 4 and confidence > max_conf:
                                best_text = clean_text
                                max_conf = confidence

        if best_text:
            return {"success": True, "plate_number": best_text, "confidence": float(max_conf)}
        else:
            return {"success": False, "message": "No clear plate found"}

    except Exception as e:
        print(f"❌ Server Error: {e}")
        traceback.print_exc()
        raise HTTPException(
            status_code=500, 
            detail="Failed to process image. Please try again."
        )