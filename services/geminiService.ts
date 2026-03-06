import { GoogleGenAI, Type } from "@google/genai";

const apiKey = (import.meta as any).env?.VITE_GEMINI_API_KEY || (process as any).env?.GEMINI_API_KEY || (process as any).env?.API_KEY;
const ai = new GoogleGenAI({ apiKey: apiKey || "" });

interface ImageInput {
  data: string;
  mimeType: string;
}

export interface Suggestion {
  title: string;
  prompt: string;
}

const commonConfig = {
    temperature: 0.1,
    maxOutputTokens: 8000,
    thinkingConfig: { thinkingBudget: 1000 },
};

export async function generateWebApp(
  description: string, 
  image: ImageInput | null,
  onStream: (chunk: string) => void
): Promise<void> {
  if (!description.trim() && !image) {
    throw new Error("Description or image must be provided.");
  }

  const prompt = `
    You are an expert, world-class web developer and software architect. Your task is to create a complete, self-contained, single-file web application based on the user's description ${image ? "and the provided image" : ""}. The user's description may be in a language other than English. You should be able to understand it and generate the appropriate web application.

    Instructions:
    1.  Generate a single HTML file containing all HTML, CSS, and JavaScript.
    2.  Use modern, clean, and responsive design. You may use Tailwind CSS via CDN (<script src="https://cdn.tailwindcss.com"></script>) for styling, or write high-quality custom CSS in a <style> tag.
    3.  Write robust, modern JavaScript (ES6+). Use proper state management, event delegation, and modular functions. Handle edge cases and errors gracefully.
    4.  You may include popular external libraries via CDN (e.g., Chart.js, D3, Lodash, FontAwesome, React/ReactDOM via CDN) if they are necessary to fulfill the user's request for a complex application.
    5.  The final output should be ONLY the raw HTML code for the file. Do not include any explanations, comments, or markdown formatting outside of the HTML code itself.
    ${image ? "6. The provided image is a wireframe, mockup, or screenshot. Use it as a strong visual reference for the layout, color scheme, and components of the web app. The user's text description provides additional details or overrides." : ""}
    
    User's Description:
    ---
    ${description || (image ? "Build a web app that looks like the provided image." : "")}
    ---

    Generate the HTML code now:
  `;

  try {
    let stream;

    if (image) {
      const imagePart = {
        inlineData: {
          mimeType: image.mimeType,
          data: image.data,
        },
      };
      const textPart = { text: prompt };
      
      stream = await ai.models.generateContentStream({
        model: 'gemini-2.0-flash',
        contents: { parts: [textPart, imagePart] },
        config: commonConfig
      });

    } else {
      stream = await ai.models.generateContentStream({
        model: 'gemini-2.0-flash',
        contents: prompt,
        config: commonConfig
      });
    }
    
    for await (const chunk of stream) {
        onStream(chunk.text);
    }

  } catch (error) {
    console.error("Error generating web app:", error instanceof Error ? error.message : String(error));
    throw new Error("Could not generate the application code at this time.");
  }
}


export async function refineWebApp(
  originalDescription: string,
  currentCode: string,
  refinementRequest: string,
  annotationImage: ImageInput | null,
  onStream: (chunk: string) => void
): Promise<void> {
  if (!refinementRequest.trim()) {
    throw new Error("Refinement request cannot be empty.");
  }

  const prompt = `
    You are an expert, world-class web developer and software architect. Your task is to modify an existing web application based on a user's request, ensuring the code remains robust and scalable.
    You will be given the original user description, the current HTML code, and a new request for modification, ${annotationImage ? "and a visual annotation from the user" : ""}. The user's refinement request may be in a language other than English. Please interpret it correctly to modify the code.
    
    Instructions:
    1.  Modify the provided HTML code to incorporate the user's refinement request. Implement complex logic and UI changes as needed.
    ${annotationImage ? "2. The user has provided a drawing on a transparent canvas overlaid on the app. This drawing highlights the specific area they want to change. Use their text prompt in conjunction with this visual cue to understand and apply the modification accurately." : ""}
    3.  Maintain the single-file, self-contained structure (HTML, inline CSS/Tailwind, inline JS).
    4.  Ensure the refined code is complete, functional, and free of syntax errors. Do not break existing functionality unless requested.
    5.  The final output should be ONLY the new, raw HTML code for the file. Do not include any explanations, comments, or markdown formatting outside of the HTML code itself.

    Original User Description:
    ---
    ${originalDescription}
    ---

    Current HTML Code:
    ---
    ${currentCode}
    ---

    User's Refinement Request:
    ---
    ${refinementRequest}
    ---

    Generate the new, modified HTML code now:
  `;

  try {
    let stream;
    if (annotationImage) {
        const imagePart = {
            inlineData: {
                mimeType: annotationImage.mimeType,
                data: annotationImage.data,
            },
        };
        const textPart = { text: prompt };
        stream = await ai.models.generateContentStream({
            model: 'gemini-2.0-flash',
            contents: { parts: [textPart, imagePart] },
            config: commonConfig
        });
    } else {
        stream = await ai.models.generateContentStream({
            model: 'gemini-2.0-flash',
            contents: prompt,
            config: commonConfig
        });
    }
    
    for await (const chunk of stream) {
        onStream(chunk.text);
    }

  } catch (error) {
    console.error("Error refining web app:", error instanceof Error ? error.message : String(error));
    throw new Error("Could not refine the application code at this time.");
  }
}

export async function generateRefinementSuggestions(
  description: string,
  code: string
): Promise<Suggestion[]> {
  const prompt = `
    Based on the following web application's original description and current code, please suggest 3 to 4 high-impact features or improvements a user might want to implement next.

    For each suggestion, provide a short, user-facing title (e.g., "Add Dark Mode") and a detailed, ready-to-use prompt for another AI to execute the change (e.g., "Implement a dark mode toggle button in the top right corner. Clicking it should switch between a light and dark color scheme for the entire application. Persist the user's preference in local storage.").

    Return your answer as a JSON array of objects, where each object has a "title" and a "prompt" key.

    Original Description:
    ---
    ${description}
    ---

    Current Code:
    ---
    ${code}
    ---
  `;

  try {
    const response = await ai.models.generateContent({
      model: "gemini-1.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: {
                type: Type.STRING,
                description: "Short, user-facing title for the suggestion button."
              },
              prompt: {
                type: Type.STRING,
                description: "A detailed prompt for an AI to execute the change."
              },
            },
            required: ["title", "prompt"],
          },
        },
      },
    });
    
    const jsonText = response.text.trim();
    if (!jsonText) {
        return [];
    }
    const result = JSON.parse(jsonText);
    // Ensure the result is an array before returning
    return Array.isArray(result) ? result : [];
    
  } catch (error) {
    console.error("Error generating refinement suggestions:", error instanceof Error ? error.message : String(error));
    // Don't throw, just return empty array so the app doesn't break
    return [];
  }
}
