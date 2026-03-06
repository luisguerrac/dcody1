import React, { useRef, useEffect, useState } from 'react';
import { UploadIcon, TrashIcon, MicrophoneIcon } from './icons';
import { ImageState, translations } from '../App';

type TFunction = (key: keyof typeof translations.en) => string;

interface EditorProps {
  title: string;
  setTitle: (title: string) => void;
  content: string;
  setContent: (content: string) => void;
  onGenerate: () => void;
  isLoading: boolean;
  error: string | null;
  image: ImageState | null;
  setImage: (image: ImageState | null) => void;
  t: TFunction;
}

const AutoResizingTextarea: React.FC<{
  value: string;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  placeholder: string;
  className?: string;
  disabled?: boolean;
}> = ({ value, onChange, placeholder, className, disabled }) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [value]);

  return (
    <textarea
      ref={textareaRef}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
      className={className}
      rows={3}
      aria-label="App Description"
      disabled={disabled}
    />
  );
};

const examplePrompts = [
    {
        titleKey: "pomodoroTitle" as keyof typeof translations.en,
        description: "A minimalist Pomodoro timer. It should have a timer display (25:00), a start button, a pause button, and a reset button. When the timer finishes, it should play a notification sound and automatically start a 5-minute break timer. The background should change color to indicate work or break sessions."
    },
    {
        titleKey: "todoTitle" as keyof typeof translations.en,
        description: "A simple to-do list application. It should have an input field to add new tasks and a button to submit. Tasks should appear in a list below. Each task in the list should have a checkbox to mark it as complete and a delete button to remove it. Completed tasks should be styled differently (e.g., strikethrough)."
    },
    {
        titleKey: "calculatorTitle" as keyof typeof translations.en,
        description: "A basic calculator with buttons for numbers 0-9, addition, subtraction, multiplication, division, an equals sign, and a clear button. It should have a display at the top to show the current input and the result. The layout should be a standard calculator grid."
    }
];

export const Editor: React.FC<EditorProps> = ({
  title,
  setTitle,
  content,
  setContent,
  onGenerate,
  isLoading,
  error,
  image,
  setImage,
  t,
}) => {
  const canGenerate = (content.trim().length > 0 || image) && !isLoading;
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isListening, setIsListening] = useState(false);
  const [isSpeechSupported, setIsSpeechSupported] = useState(false);
  const recognitionRef = useRef<any>(null);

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
        setContent(transcript);
      };

      recognition.onend = () => {
        setIsListening(false);
      };
      
      recognition.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          alert(t('micPermissionError'));
        }
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, [setContent, t]);
  
  const toggleListening = () => {
    if (!recognitionRef.current) return;
    
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      setContent('');
      recognitionRef.current.start();
      setIsListening(true);
    }
  };


  const handleExampleClick = (example: typeof examplePrompts[0]) => {
    setTitle(t(example.titleKey));
    setContent(example.description);
    setImage(null);
  };

  const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 4 * 1024 * 1024) { // 4MB limit
        alert(t('imageSizeError'));
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        const result = reader.result as string;
        const base64String = result.split(',')[1];
        setImage({ data: base64String, mimeType: file.type });
      };
      reader.readAsDataURL(file);
    }
  };
  
  const triggerFileSelect = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="w-full max-w-2xl mx-auto animate-fade-in">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder={t('appNamePlaceholder')}
        className="w-full text-3xl md:text-4xl font-extrabold tracking-tight text-gray-900 bg-transparent border-none focus:ring-0 focus:outline-none p-0 mb-6"
        aria-label="App Name"
      />
      <div className="relative w-full">
        <AutoResizingTextarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            isListening 
              ? t('listeningPlaceholder')
              : image 
                ? t('imagePlaceholder')
                : t('appDescriptionPlaceholder')
          }
          className="w-full text-xl text-gray-800 leading-relaxed bg-transparent border-none focus:ring-0 focus:outline-none p-0 pr-12 resize-none overflow-hidden"
          disabled={isListening}
        />
        {isSpeechSupported && (
          <button
            onClick={toggleListening}
            className={`absolute bottom-0 right-0 p-2 rounded-full transition-all duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 ${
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
      
      <div className="mt-6">
        {image ? (
          <div className="relative group">
            <img 
              src={`data:${image.mimeType};base64,${image.data}`} 
              alt="Preview" 
              className="rounded-lg object-contain max-h-60 w-full border"
            />
            <button 
              onClick={() => setImage(null)}
              className="absolute top-2 right-2 p-1.5 bg-black-50 text-white rounded-full opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
              aria-label={t('removeImage')}
            >
              <TrashIcon className="h-5 w-5" />
            </button>
          </div>
        ) : (
          <div>
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleImageUpload}
              className="hidden"
              accept="image/png, image/jpeg, image/webp"
            />
            <button
              onClick={triggerFileSelect}
              className="w-full flex justify-center items-center gap-2 px-4 py-3 border-2 border-dashed border-gray-300 rounded-md text-sm font-medium text-gray-500 hover:border-gray-400 hover:text-gray-600 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-colors"
            >
              <UploadIcon className="h-5 w-5" />
              {t('uploadImage')}
            </button>
          </div>
        )}
      </div>

      <div className="mt-8 space-y-3">
        <p className="text-sm text-gray-500">{t('tryExample')}</p>
        <div className="flex flex-wrap gap-2">
            {examplePrompts.map((prompt) => (
                <button
                    key={prompt.titleKey}
                    onClick={() => handleExampleClick(prompt)}
                    className="px-3 py-1 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-400 transition-colors"
                >
                    {t(prompt.titleKey)}
                </button>
            ))}
        </div>
      </div>

      {error && (
        <div className="mt-4 text-red-600" role="alert">
          <p>{error}</p>
        </div>
       )}

      {(content.trim().length > 0 || image) && (
        <div className="mt-12 flex justify-end">
          <button
            onClick={onGenerate}
            disabled={!canGenerate}
            className="inline-flex items-center justify-center px-6 py-3 border border-transparent text-base font-medium rounded-md shadow-sm text-white bg-gray-900 hover:bg-gray-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-gray-500 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
            aria-label={t('generateButtonLabel')}
            aria-disabled={!canGenerate}
          >
            {isLoading ? t('generating') : t('generateApp')}
          </button>
        </div>
      )}
    </div>
  );
};
