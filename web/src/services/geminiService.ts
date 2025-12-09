import { GoogleGenAI, Type, Schema } from "@google/genai";
import { AIParsedProduct, AIStockCount } from "../types";
import { Preferences } from '@capacitor/preferences';
import { Capacitor } from '@capacitor/core';

// Get API key from environment or Capacitor Preferences
const getApiKey = async (): Promise<string> => {
  if (Capacitor.isNativePlatform()) {
    // On native, try to get from Preferences first, then fallback to env
    const { value } = await Preferences.get({ key: 'GEMINI_API_KEY' });
    return value || process.env.API_KEY || process.env.GEMINI_API_KEY || '';
  } else {
    // On web, use environment variable
    return process.env.API_KEY || process.env.GEMINI_API_KEY || '';
  }
};

// Initialize Gemini Client - will be set when API key is available
let ai: GoogleGenAI | null = null;

const initializeAI = async () => {
  if (!ai) {
    const apiKey = await getApiKey();
    if (!apiKey) {
      throw new Error("Gemini API key is not configured. Please set GEMINI_API_KEY in environment variables or in app settings.");
    }
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
};

const MODEL_VISION = 'gemini-2.5-flash'; 

/**
 * Generates product details from an image (Base64) or description.
 */
export const generateProductDetails = async (imageBase64: string): Promise<AIParsedProduct> => {
  const client = await initializeAI();
  
  if (!client) {
    throw new Error("API Key is missing");
  }

  const responseSchema: Schema = {
    type: Type.OBJECT,
    properties: {
      name: { type: Type.STRING, description: "A concise, commercial product name" },
      description: { type: Type.STRING, description: "A short, engaging marketing description (max 2 sentences)" },
      category: { type: Type.STRING, description: "General category (e.g., Electronics, Grocery, Apparel)" },
      suggestedPrice: { type: Type.NUMBER, description: "A realistic estimated price in USD based on the item appearance" },
      suggestedStock: { type: Type.INTEGER, description: "The number of identical items visible in the image. Count all instances of the same product. If only one item is shown, return 1. If multiple items are visible, count them all." },
    },
    required: ["name", "description", "category", "suggestedPrice", "suggestedStock"],
  };

  try {
    const response = await client.models.generateContent({
      model: MODEL_VISION,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: imageBase64
            }
          },
          {
            text: "Analyze this image and provide product details for a Point of Sale system. Count how many identical items are visible in the image and include that as the stock quantity. If you see multiple units of the same product, count them all. If only one item is shown, the quantity should be 1."
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.4 // Lower temperature for more factual results
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    return JSON.parse(text) as AIParsedProduct;
  } catch (error) {
    console.error("Gemini Product Gen Error:", error);
    throw error;
  }
};

/**
 * Counts items in an image using Computer Vision capabilities of Gemini.
 */
export const countInventoryItems = async (imageBase64: string, productName?: string): Promise<AIStockCount> => {
  const client = await initializeAI();
  
  if (!client) {
    throw new Error("API Key is missing");
  }

  const responseSchema: Schema = {
    type: Type.OBJECT,
    properties: {
      count: { type: Type.INTEGER, description: "The total number of identical items visible" },
      confidence: { type: Type.NUMBER, description: "Confidence score between 0 and 1" },
    },
    required: ["count", "confidence"],
  };

  // Enhanced prompt for better accuracy
  const prompt = productName 
    ? `You are an expert inventory auditor. Count the exact number of '${productName}' items visible in this image. Ignore background items or dissimilar objects. Be precise. Return the count and a confidence score.`
    : `You are an expert inventory auditor. Count the number of identical distinct items in this image. Return the count.`;

  try {
    const response = await client.models.generateContent({
      model: MODEL_VISION,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: imageBase64
            }
          },
          {
            text: prompt
          }
        ]
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: responseSchema,
        temperature: 0.2 // Low temperature for high precision
      }
    });

    const text = response.text;
    if (!text) throw new Error("No response from AI");
    return JSON.parse(text) as AIStockCount;
  } catch (error) {
    console.error("Gemini Counting Error:", error);
    throw error;
  }
};