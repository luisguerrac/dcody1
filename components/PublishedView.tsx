import React, { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { PencilIcon, EraserIcon, DesktopIcon, TabletIcon, MobileIcon, MicrophoneIcon, LightbulbIcon, ExpandIcon, CollapseIcon } from './icons';
import { ImageState, translations } from '../App';
import { Suggestion } from '../services/geminiService';

declare const hljs: any;

type TFunction = (key: keyof typeof translations.en) => string;

interface GeneratedAppViewProps {
  title: string;
  code: string;
  onRefine: (annotationImage: ImageState | null) => void;
  refinementPrompt: string;
  setRefinementPrompt: (prompt: string) => void;
  isRefining: boolean;
  refinementError: string | null;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  isStreaming: boolean;
  suggestions: Suggestion[];
  isGeneratingSuggestions: boolean;
  onSuggestionClick: (prompt: string) => void;
  t: TFunction;
}

export const GeneratedAppView: React.FC<GeneratedAppViewProps> = ({
  title,
  code,
  onRefine,
  refinementPrompt,
  setRefinementPrompt,
  isRefining,
  refinementError,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
  isStreaming,
  suggestions,
  isGeneratingSuggestions,
  onSuggestionClick,
  t,
}) => {
  const [copyButtonText, setCopyButtonText] = useState(t('copyCode'));
  const previewRef = useRef<HTMLIFrameElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [isAnnotating, setIsAnnotating] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawing, setHasDrawing] = useState(false);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  
  const [isListening, setIsListening] = useState(false);
  const [isSpeechSupported, setIsSpeechSupported] = useState(false);
  const recognitionRef = useRef<any>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);


  const viewportConfig = {
    desktop: { width: '100%', height: '100%' },
    tablet: { width: '768px', height: '1024px' },
    mobile: { width: '375px', height: '812px' },
  };

  useEffect(() => {
    setCopyButtonText(t('copyCode'));
  }, [t]);
  
  // Speech Recognition Logic
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      setIsSpeechSupported(true);
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((result: any) => result[0])
          .map((result: any) => result.transcript)
          .join('');
        setRefinementPrompt(transcript);
      };

      recognition.onend = () => {
        setIsListening(false);
      };
      
      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, [setRefinementPrompt]);
  
  const toggleListening = () => {
    if (!recognitionRef.current) return;
    
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setRefinementPrompt('');
      recognitionRef.current.start();
      setIsListening(true);
    }
  };


  // Drawing logic
  const getMousePos = (canvas: HTMLCanvasElement, evt: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: evt.clientX - rect.left,
      y: evt.clientY - rect.top,
    };
  };

  const startDrawing = useCallback((e: MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas || !isAnnotating) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    const pos = getMousePos(canvas, e);
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }, [isAnnotating]);

  const draw = useCallback((e: MouseEvent) => {
    if (!isDrawing || !isAnnotating) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    
    const pos = getMousePos(canvas, e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    setHasDrawing(true);
  }, [isDrawing, isAnnotating]);

  const stopDrawing = useCallback(() => {
    setIsDrawing(false);
  }, []);

  const clearCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      setHasDrawing(false);
    }
  }, []);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const previewContainer = previewRef.current?.parentElement;
    if (canvas && previewContainer) {
      canvas.width = previewContainer.clientWidth;
      canvas.height = previewContainer.clientHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.strokeStyle = 'rgba(255, 0, 0, 0.7)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
      }
    }
  }, []);

  useEffect(() => {
    if (isAnnotating) {
      const timer = setTimeout(resizeCanvas, 350); // Wait for CSS transition
      window.addEventListener('resize', resizeCanvas);
      return () => {
        clearTimeout(timer);
        window.removeEventListener('resize', resizeCanvas);
      };
    }
  }, [isAnnotating, viewport, resizeCanvas]);


  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas && isAnnotating) {
      canvas.addEventListener('mousedown', startDrawing);
      canvas.addEventListener('mousemove', draw);
      canvas.addEventListener('mouseup', stopDrawing);
      canvas.addEventListener('mouseout', stopDrawing);
    }

    return () => {
      if (canvas) {
        canvas.removeEventListener('mousedown', startDrawing);
        canvas.removeEventListener('mousemove', draw);
        canvas.removeEventListener('mouseup', stopDrawing);
        canvas.removeEventListener('mouseout', stopDrawing);
      }
    };
  }, [isAnnotating, startDrawing, draw, stopDrawing]);

  const toggleAnnotateMode = () => {
    if (isAnnotating) {
      clearCanvas();
    }
    setIsAnnotating(!isAnnotating);
  };
  
  const handleRefineClick = () => {
    let annotationImage: ImageState | null = null;
    if (isAnnotating && hasDrawing && canvasRef.current) {
        const dataUrl = canvasRef.current.toDataURL('image/png');
        const base64String = dataUrl.split(',')[1];
        annotationImage = { data: base64String, mimeType: 'image/png' };
    }
    onRefine(annotationImage);
    if(isAnnotating) {
        toggleAnnotateMode();
    }
  };

  const highlightedCodeHtml = useMemo(() => {
    const escapeHtml = (unsafe: string): string => {
        if (!unsafe) return '';
        return unsafe
         .replace(/&/g, "&amp;")
         .replace(/</g, "&lt;")
         .replace(/>/g, "&gt;")
         .replace(/"/g, "&quot;")
         .replace(/'/g, "&#039;");
    };

    let content = '';
    if (isStreaming || !code) {
        content = escapeHtml(code);
    } else {
        try {
            content = hljs.highlight(code, { language: 'html' }).value;
        } catch (err) {
            let message = "An error occurred during syntax highlighting.";
            if (err instanceof Error) {
                message += ` Message: ${err.message}`;
            }
            console.error(message);
            content = escapeHtml(code);
        }
    }
    
    if (isStreaming) {
      content += '<span class="inline-block w-2 h-4 -mb-1 bg-white animate-blink"></span>';
    }
    
    return content;
  }, [code, isStreaming]);
  
  useEffect(() => {
    if (isStreaming) {
      const handler = setTimeout(() => {
        if(previewRef.current) {
          previewRef.current.srcdoc = code;
        }
      }, 200);
      return () => clearTimeout(handler);
    } else {
       if(previewRef.current) {
          previewRef.current.srcdoc = code;
       }
    }
  }, [code, isStreaming]);


  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(code).then(() => {
      setCopyButtonText(t('copied'));
      setTimeout(() => setCopyButtonText(t('copyCode')), 2000);
    }).catch(err => {
      console.error('Failed to copy code: ', err instanceof Error ? err.message : String(err));
      setCopyButtonText(t('copyFailed'));
      setTimeout(() => setCopyButtonText(t('copyCode')), 2000);
    });
  }, [code, t]);
  
  const handleDownload = useCallback(() => {
    if (!code) return;
    const blob = new Blob([code], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeTitle = (title.trim().toLowerCase().replace(/[\s_]+/g, '-') || 'generated-app').replace(/[^\w-]/g, '');
    a.href = url;
    a.download = `${safeTitle}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [code, title]);

  const canRefine = refinementPrompt.trim().length > 0 && !isRefining && !isStreaming;

  return (
    <div className="w-full h-full flex flex-col animate-fade-in">
      <h1 className={`text-2xl md:text-3xl font-extrabold tracking-tight text-gray-900 text-center p-4 flex-shrink-0 border-b ${isFullScreen ? 'hidden' : ''}`}>
        {title || t('generatedAppTitle')}
      </h1>

      <div className={`flex-grow flex flex-col md:flex-row gap-4 min-h-0 ${isFullScreen ? 'p-0' : 'p-4'}`}>
        {/* Left Panel: Controls & Code */}
        <div className={`w-full md:w-1/2 lg:w-5/12 flex flex-col gap-6 overflow-y-auto pr-2 pb-4 ${isFullScreen ? 'hidden' : 'flex'}`}>
          
          <section className="space-y-3">
              <div className="flex justify-between items-center">
                   <div className="flex items-center gap-3">
                      <h3 className="text-xl font-semibold">{t('refineApp')}</h3>
                      <button
                          onClick={toggleAnnotateMode}
                          disabled={isStreaming || isRefining}
                          className={`flex items-center gap-2 px-3 py-1 text-sm font-medium rounded-md transition-colors ${
                            isAnnotating
                              ? 'bg-blue-600 text-white hover:bg-blue-700'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          } disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed`}
                      >
                          <PencilIcon className="w-4 h-4" />
                          {isAnnotating ? t('cancel') : t('annotate')}
                      </button>
                  </div>
                  <div className="flex items-center gap-2">
                      <button onClick={onUndo} disabled={!canUndo || isStreaming} className="px-3 py-1 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors">{t('undo')}</button>
                      <button onClick={onRedo} disabled={!canRedo || isStreaming} className="px-3 py-1 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed transition-colors">{t('redo')}</button>
                  </div>
              </div>
              <div className="flex gap-2">
                  <div className="relative flex-grow">
                      <input
                          type="text"
                          value={refinementPrompt}
                          onChange={(e) => setRefinementPrompt(e.target.value)}
                          placeholder={ isListening ? t('listeningPlaceholder') : isAnnotating ? t('refinePlaceholderAnnotate') : t('refinePlaceholder')}
                          className="block w-full px-4 py-2 text-gray-900 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-gray-500 focus:border-gray-500 sm:text-sm pr-12"
                          disabled={isRefining || isStreaming || isListening}
                      />
                      {isSpeechSupported && (
                          <button
                              onClick={toggleListening}
                              className={`absolute top-1/2 right-2 -translate-y-1/2 p-2 rounded-full transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-gray-500 ${
                              isListening
                                  ? 'bg-red-500 text-white animate-pulse'
                                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                              }`}
                              aria-label={isListening ? t('stopListening') : t('startListening')}
                              title={isListening ? t('stopListening') : t('startListening')}
                          >
                              <MicrophoneIcon className="h-5 w-5" />
                          </button>
                      )}
                  </div>
                  <button
                      onClick={handleRefineClick}
                      disabled={!canRefine}
                      className="inline-flex items-center justify-center px-5 py-2 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gray-800 hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                  >
                      {isRefining ? t('refining') : t('refine')}
                  </button>
              </div>
              {refinementError && <p className="mt-2 text-sm text-red-600">{refinementError}</p>}
          </section>

          <section className="pt-4 space-y-3">
            <h3 className="text-lg font-semibold flex items-center gap-2 text-gray-800">
              <LightbulbIcon className="w-6 h-6 text-yellow-500" />
              {t('inspiration')}
            </h3>
            {isGeneratingSuggestions ? (
              <p className="text-gray-500 text-sm">{t('generatingIdeas')}</p>
            ) : suggestions.length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {suggestions.map((suggestion, index) => (
                  <button
                    key={index}
                    onClick={() => onSuggestionClick(suggestion.prompt)}
                    disabled={isRefining || isStreaming}
                    className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-gray-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    title={suggestion.prompt}
                  >
                    {suggestion.title}
                  </button>
                ))}
              </div>
            ) : (
               !isStreaming && <p className="text-gray-500 text-sm">{t('noSuggestions')}</p>
            )}
          </section>
        
          <section className="space-y-4 pt-4">
            <div className="flex justify-between items-center">
                <h2 className="text-xl font-semibold">{t('sourceCode')}</h2>
                <div className="flex items-center gap-2">
                    <button
                        onClick={handleCopy}
                        disabled={isStreaming}
                        className="px-3 py-1.5 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gray-600 hover:bg-gray-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                        {copyButtonText}
                    </button>
                    <button
                        onClick={handleDownload}
                        disabled={isStreaming}
                        className="px-3 py-1.5 border border-transparent text-sm font-medium rounded-md shadow-sm text-white bg-gray-800 hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
                    >
                        {t('downloadHtml')}
                    </button>
                </div>
            </div>
            <div className="bg-gray-900 rounded-lg overflow-hidden h-96">
              <pre className="text-sm h-full overflow-y-auto">
                <code
                  className="language-html h-full block"
                  dangerouslySetInnerHTML={{ __html: highlightedCodeHtml }}
                />
              </pre>
            </div>
          </section>
        </div>

        {/* Right Panel: Live Preview */}
        <div className={`flex flex-col gap-4 ${isFullScreen ? 'fixed inset-0 z-50 bg-white p-4' : 'w-full md:w-1/2 lg:w-7/12'}`}>
          <div className="flex justify-between items-center flex-wrap gap-2">
            <h2 className="text-xl font-semibold">{t('livePreview')}</h2>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-gray-200 rounded-lg">
                {(['desktop', 'tablet', 'mobile'] as const).map((key) => (
                  <button
                    key={key}
                    onClick={() => setViewport(key)}
                    className={`p-1.5 rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-gray-500 ${
                      viewport === key ? 'bg-white shadow-sm text-gray-800' : 'text-gray-500 hover:bg-white-60 hover:text-gray-700'
                    }`}
                    aria-label={t(`switchTo${key.charAt(0).toUpperCase() + key.slice(1)}` as keyof typeof translations.en)}
                    title={t(`switchTo${key.charAt(0).toUpperCase() + key.slice(1)}` as keyof typeof translations.en)}
                  >
                    {key === 'desktop' && <DesktopIcon className="w-5 h-5" />}
                    {key === 'tablet' && <TabletIcon className="w-5 h-5" />}
                    {key === 'mobile' && <MobileIcon className="w-5 h-5" />}
                  </button>
                ))}
              </div>
              <button
                onClick={() => setIsFullScreen(!isFullScreen)}
                className="p-2.5 rounded-lg bg-gray-200 text-gray-600 hover:bg-gray-300 hover:text-gray-800 transition-colors focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-gray-500"
                aria-label={isFullScreen ? t('exitFullScreen') : t('enterFullScreen')}
                title={isFullScreen ? t('exitFullScreen') : t('enterFullScreen')}
              >
                {isFullScreen ? <CollapseIcon className="w-5 h-5" /> : <ExpandIcon className="w-5 h-5" />}
              </button>
            </div>
          </div>
          
          <div className="flex-grow bg-gray-100 rounded-lg flex items-center justify-center p-4 min-h-[400px] md:min-h-0">
            <div
              className="relative bg-white rounded-md shadow-lg transition-all duration-300 ease-in-out flex-shrink-0"
              style={{
                width: viewportConfig[viewport].width,
                height: viewportConfig[viewport].height,
                maxWidth: '100%',
                maxHeight: '100%',
                overflow: 'hidden'
              }}
            >
              <iframe
                ref={previewRef}
                srcDoc={code}
                title={t('generatedAppTitle')}
                className="w-full h-full border-0"
                sandbox="allow-scripts allow-same-origin"
              />
              {isAnnotating && (
                <canvas
                  ref={canvasRef}
                  className="absolute top-0 left-0 w-full h-full cursor-crosshair"
                />
              )}
              {isAnnotating && (
                <div className="absolute top-2 right-2 flex flex-col gap-2">
                  <button 
                    onClick={clearCanvas}
                    className="p-2 bg-white-80 backdrop-blur-sm rounded-md shadow-md hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-gray-500"
                    aria-label={t('clearDrawing')}
                    title={t('clearDrawing')}
                  >
                    <EraserIcon className="w-5 h-5 text-gray-700"/>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};