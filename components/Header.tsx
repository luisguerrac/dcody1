import React from 'react';
import { Locale, translations } from '../App';

type TFunction = (key: keyof typeof translations.en) => string;

interface HeaderProps {
  onNewDocument: () => void;
  language: Locale;
  setLanguage: (lang: Locale) => void;
  t: TFunction;
}

export const Header: React.FC<HeaderProps> = ({ onNewDocument, language, setLanguage, t }) => {
  return (
    <header className="fixed top-0 left-0 right-0 bg-white-80 backdrop-blur-sm z-10 border-b">
      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          <button onClick={onNewDocument} className="font-extrabold text-xl tracking-tight focus:outline-none">
            {t('appName')}
          </button>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
              <button 
                onClick={() => setLanguage('en')} 
                className={`px-2 py-0.5 text-sm font-semibold rounded-md transition-colors ${language === 'en' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-800'}`}
              >
                EN
              </button>
              <button 
                onClick={() => setLanguage('es')} 
                className={`px-2 py-0.5 text-sm font-semibold rounded-md transition-colors ${language === 'es' ? 'bg-white shadow-sm text-gray-900' : 'text-gray-600 hover:text-gray-800'}`}
              >
                ES
              </button>
            </div>
            <button
              onClick={onNewDocument}
              className="text-base font-medium text-gray-700 hover:text-gray-900 focus:outline-none focus:underline"
              aria-label="Create new document"
            >
              {t('new')}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
