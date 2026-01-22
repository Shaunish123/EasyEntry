import axios from 'axios';

// The address of your Python Brain
const API_URL = 'http://localhost:8000';

export const analyzeImage = async (imageBlob) => {
  // 1. Create the "Envelope"
  const formData = new FormData();
  
  // 2. Put the image inside. 
  // 'file' must match the name in your Python code: read_plate(file: UploadFile...)
  formData.append('file', imageBlob, 'captured_plate.jpg');

  try {
    // 3. Send the Mail
    const response = await axios.post(`${API_URL}/read-plate`, formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });

    // 4. Return the Answer (The JSON data)
    return response.data;
  } catch (error) {
    console.error("AI Service Error:", error);
    return { success: false, message: "Failed to connect to AI" };
  }
};