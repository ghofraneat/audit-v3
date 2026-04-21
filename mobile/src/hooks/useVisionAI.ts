import { useState } from 'react';
import api from '../api';

export function useVisionAI() {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const analyzeImage = async (base64Image: string) => {
    setIsAnalyzing(true);
    try {
      // Points to the backend endpoint which securely holds the Gemini key
      const response = await api.post('/vision/analyze', { image: base64Image });
      setResult(response.data.analysis);
      return response.data.analysis;
    } catch (error) {
      console.error('Vision analysis failed:', error);
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  return { analyzeImage, isAnalyzing, result };
}
