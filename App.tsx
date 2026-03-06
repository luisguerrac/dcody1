import React, { useState, useCallback, useEffect } from 'react';
import { Header } from './components/Header';
import { Editor } from './components/Editor';
import { GeneratedAppView } from './components/PublishedView';
import { generateWebApp, refineWebApp, generateRefinementSuggestions, Suggestion } from './services/geminiService';

export interface ImageState {
  data: string;
  mimeType: string;
}

// A helper function to clean up the AI's response.
function cleanCodeResponse(text: string | null | undefined): string {
  // The model might return the code wrapped in markdown code fences.
  // We'll remove them if they exist.
  if (!text) {
    return '';
  }
  const cleanedText = text.replace(/^```html\s*|```$/g, '').trim();
  return cleanedText;
}

export type Locale = 'en' | 'es';

export const translations = {
  en: {
    // Header
    appName: 'DIDACTILY cody',
    new: 'New',

    // Editor
    appNamePlaceholder: 'My Awesome App',
    appDescriptionPlaceholder: 'Describe the web app you want to build...',
    listeningPlaceholder: 'Listening...',
    imagePlaceholder: 'Describe what to build from this image...',
    uploadImage: 'Upload an Image or Wireframe',
    tryExample: 'Or try an example:',
    generateApp: 'Generate App',
    generating: 'Generating...',
    imageSizeError: 'File is too large. Please select an image under 4MB.',
    micPermissionError: 'Microphone access was denied. Please allow microphone access in your browser settings to use this feature.',
    startListening: 'Start listening with microphone',
    stopListening: 'Stop listening',
    removeImage: 'Remove image',
    generateButtonLabel: 'Generate application',
    pomodoroTitle: 'Pomodoro Timer',
    todoTitle: 'Todo List App',
    calculatorTitle: 'Simple Calculator',

    // PublishedView
    generatedAppTitle: 'Generated App',
    livePreview: 'Live Preview',
    refineApp: 'Refine Your App',
    annotate: 'Annotate',
    cancel: 'Cancel',
    undo: 'Undo',
    redo: 'Redo',
    refinePlaceholderAnnotate: 'Describe the change for your drawing...',
    refinePlaceholder: 'Describe your changes...',
    refine: 'Refine',
    refining: 'Refining...',
    sourceCode: 'Source Code',
    copyCode: 'Copy Code',
    copied: 'Copied!',
    copyFailed: 'Failed to copy',
    downloadHtml: 'Download HTML',
    inspiration: 'Need inspiration? Try these next steps:',
    generatingIdeas: 'Generating ideas...',
    noSuggestions: 'No suggestions available at the moment. Try refining your app!',
    clearDrawing: 'Clear drawing',
    switchToDesktop: 'Switch to desktop view',
    switchToTablet: 'Switch to tablet view',
    switchToMobile: 'Switch to mobile view',
    enterFullScreen: 'Enter full screen',
    exitFullScreen: 'Exit full screen',

    // Errors
    generateError: 'Failed to generate the application. Please try again.',
    refineError: 'Failed to refine the application. Please try again.',
  },
  es: {
    // Header
    appName: 'DIDACTILY cody',
    new: 'Nuevo',
    
    // Editor
    appNamePlaceholder: 'Mi Aplicación Increíble',
    appDescriptionPlaceholder: 'Describe la aplicación web que quieres crear...',
    listeningPlaceholder: 'Escuchando...',
    imagePlaceholder: 'Describe qué construir a partir de esta imagen...',
    uploadImage: 'Sube una Imagen o Prototipo',
    tryExample: 'O prueba un ejemplo:',
    generateApp: 'Generar App',
    generating: 'Generando...',
    imageSizeError: 'El archivo es demasiado grande. Por favor, selecciona una imagen de menos de 4MB.',
    micPermissionError: 'Se denegó el acceso al micrófono. Por favor, permite el acceso al micrófono en la configuración de tu navegador para usar esta función.',
    startListening: 'Empezar a escuchar con el micrófono',
    stopListening: 'Dejar de escuchar',
    removeImage: 'Quitar imagen',
    generateButtonLabel: 'Generar aplicación',
    pomodoroTitle: 'Temporizador Pomodoro',
    todoTitle: 'Lista de Tareas',
    calculatorTitle: 'Calculadora Simple',

    // PublishedView
    generatedAppTitle: 'App Generada',
    livePreview: 'Vista Previa en Vivo',
    refineApp: 'Refina tu App',
    annotate: 'Anotar',
    cancel: 'Cancelar',
    undo: 'Deshacer',
    redo: 'Rehacer',
    refinePlaceholderAnnotate: 'Describe el cambio para tu dibujo...',
    refinePlaceholder: 'Describe tus cambios...',
    refine: 'Refinar',
    refining: 'Refinando...',
    sourceCode: 'Código Fuente',
    copyCode: 'Copiar Código',
    copied: '¡Copiado!',
    copyFailed: 'Fallo al copiar',
    downloadHtml: 'Descargar HTML',
    inspiration: '¿Necesitas inspiración? Prueba estos siguientes pasos:',
    generatingIdeas: 'Generando ideas...',
    noSuggestions: 'No hay sugerencias disponibles por el momento. ¡Intenta refinar tu app!',
    clearDrawing: 'Limpiar dibujo',
    switchToDesktop: 'Cambiar a vista de escritorio',
    switchToTablet: 'Cambiar a vista de tableta',
    switchToMobile: 'Cambiar a vista de móvil',
    enterFullScreen: 'Pantalla completa',
    exitFullScreen: 'Salir de pantalla completa',

    // Errors
    generateError: 'No se pudo generar la aplicación. Por favor, inténtalo de nuevo.',
    refineError: 'No se pudo refinar la aplicación. Por favor, inténtalo de nuevo.',
  }
};

const App: React.FC = () => {
  const [language, setLanguage] = useState<Locale>('en');
  const t = (key: keyof typeof translations.en) => translations[language][key] || translations['en'][key];

  const [title, setTitle] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [image, setImage] = useState<ImageState | null>(null);
  const [isGenerated, setIsGenerated] = useState<boolean>(false);
  
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [refinementPrompt, setRefinementPrompt] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [refinementError, setRefinementError] = useState<string | null>(null);

  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [isGeneratingSuggestions, setIsGeneratingSuggestions] = useState(false);
  
  const currentCode = history[historyIndex] ?? '';
  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;
  const isStreaming = isLoading || isRefining;

  useEffect(() => {
    // This effect runs when streaming stops to fetch suggestions
    if (!isStreaming && isGenerated && currentCode) {
      const fetchSuggestions = async () => {
        setIsGeneratingSuggestions(true);
        setSuggestions([]); // Clear old suggestions
        const newSuggestions = await generateRefinementSuggestions(content, currentCode);
        setSuggestions(newSuggestions);
        setIsGeneratingSuggestions(false);
      };
      fetchSuggestions();
    }
  }, [isStreaming, isGenerated, currentCode, content]);

  const handleGenerate = useCallback(async () => {
    if (!content.trim() && !image) return;

    setIsLoading(true);
    setError(null);
    const initialHistory = [''];
    setHistory(initialHistory);
    setHistoryIndex(0);
    setIsGenerated(true);

    try {
      await generateWebApp(content, image, (chunk) => {
        setHistory(currentHistory => {
            const newHistory = [...currentHistory];
            newHistory[0] = (newHistory[0] || '') + chunk;
            return newHistory;
        });
      });
      
      setHistory(currentHistory => {
        const newHistory = [...currentHistory];
        newHistory[0] = cleanCodeResponse(newHistory[0]);
        return newHistory;
      });

    } catch (err) {
      setError('generateError');
      console.error(err instanceof Error ? err.message : String(err));
    } finally {
      setIsLoading(false);
    }
  }, [content, image]);

  const handleRefine = useCallback(async (prompt: string, annotationImage: ImageState | null) => {
    if (!prompt.trim() || !currentCode) return;

    setIsRefining(true);
    setRefinementError(null);
    setSuggestions([]);
    
    const newHistory = [...history.slice(0, historyIndex + 1), ''];
    const newIndex = newHistory.length - 1;
    setHistory(newHistory);
    setHistoryIndex(newIndex);

    try {
      await refineWebApp(content, currentCode, prompt, annotationImage, (chunk) => {
         setHistory(currentHistory => {
            const latestHistory = [...currentHistory];
            latestHistory[newIndex] = (latestHistory[newIndex] || '') + chunk;
            return latestHistory;
        });
      });

      setHistory(currentHistory => {
        const latestHistory = [...currentHistory];
        latestHistory[newIndex] = cleanCodeResponse(latestHistory[newIndex]);
        return latestHistory;
      });
      setRefinementPrompt('');
    } catch (err) {
      setRefinementError('refineError');
      console.error(err instanceof Error ? err.message : String(err));
      // Revert history on failure using functional updates to avoid stale state
      setHistory(currentHistory => currentHistory.slice(0, -1));
      setHistoryIndex(currentIndex => currentIndex - 1);

    } finally {
      setIsRefining(false);
    }
  }, [currentCode, content, history, historyIndex]);
  
  const handleSuggestionClick = (prompt: string) => {
    setRefinementPrompt(prompt); // Update UI to show the prompt
    handleRefine(prompt, null);
  };

  const handleUndo = () => {
    if (canUndo) {
      setHistoryIndex(historyIndex - 1);
    }
  };

  const handleRedo = () => {
    if (canRedo) {
      setHistoryIndex(historyIndex - 1);
    }
  };

  const handleNewDocument = () => {
    setTitle('');
    setContent('');
    setImage(null);
    setIsGenerated(false);
    setError(null);
    setIsLoading(false);
    setRefinementPrompt('');
    setRefinementError(null);
    setIsRefining(false);
    setHistory([]);
    setHistoryIndex(-1);
    setSuggestions([]);
    setIsGeneratingSuggestions(false);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-white font-sans text-gray-900">
      <Header onNewDocument={handleNewDocument} language={language} setLanguage={setLanguage} t={t} />
      <main className="flex-grow pt-16 flex min-h-0">
        {isGenerated ? (
          <GeneratedAppView
            title={title}
            code={currentCode}
            onRefine={(annotation) => handleRefine(refinementPrompt, annotation)}
            refinementPrompt={refinementPrompt}
            setRefinementPrompt={setRefinementPrompt}
            isRefining={isRefining}
            refinementError={refinementError ? t(refinementError as keyof typeof translations.en) : null}
            onUndo={handleUndo}
            onRedo={handleRedo}
            canUndo={canUndo}
            canRedo={canRedo}
            isStreaming={isStreaming}
            suggestions={suggestions}
            isGeneratingSuggestions={isGeneratingSuggestions}
            onSuggestionClick={handleSuggestionClick}
            t={t}
          />
        ) : (
          <div className="w-full flex-grow flex items-center justify-center p-4">
            <Editor
              title={title}
              setTitle={setTitle}
              content={content}
              setContent={setContent}
              onGenerate={handleGenerate}
              isLoading={isLoading}
              error={error ? t(error as keyof typeof translations.en) : null}
              image={image}
              setImage={setImage}
              t={t}
            />
          </div>
        )}
      </main>
    </div>
  );
};

export default App;