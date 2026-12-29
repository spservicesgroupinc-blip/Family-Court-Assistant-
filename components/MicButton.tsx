import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';

type Props = { value: string; onText: (text: string) => void; onError: (message: string) => void };

const Speech = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

/** Talk to text. Words land in the message box for review and are never sent automatically. */
export default function MicButton({ value, onText, onError }: Props) {
  const [listening, setListening] = useState(false);
  const active = useRef<any>(null);
  const spoken = useRef('');

  // Typing, sending or clearing the box ends dictation so late results cannot overwrite it.
  useEffect(() => {
    if (active.current && value !== spoken.current) active.current.abort();
  }, [value]);
  useEffect(() => () => active.current?.abort(), []);

  if (!Speech) return null;

  const toggle = () => {
    if (active.current) {
      active.current.stop();
      return;
    }
    if (!sessionStorage.getItem('voiceNotice')) {
      const agreed = window.confirm(
        'Talk to text uses your browser’s speech service, which may send your voice to its provider. Make sure no one can overhear you. Turn on the microphone?',
      );
      if (!agreed) return;
      sessionStorage.setItem('voiceNotice', '1');
    }
    const recognition = new Speech();
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    const before = value.trim() ? value.trimEnd() + ' ' : '';
    spoken.current = value;
    let ended = false;
    recognition.onresult = (event: any) => {
      if (ended || active.current !== recognition) return;
      const words = Array.from(event.results as ArrayLike<any>, (r) => r[0].transcript).join('');
      spoken.current = before + words.trimStart();
      onText(spoken.current);
    };
    recognition.onerror = (event: any) => {
      if (event.error === 'aborted') ended = true;
      else if (event.error === 'not-allowed')
        onError('Microphone access is off. Allow it in your browser, or type instead.');
      else if (event.error !== 'no-speech') onError('Talk to text stopped. Try again, or type instead.');
    };
    recognition.onend = () => {
      if (active.current === recognition) active.current = null;
      setListening(false);
    };
    active.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      active.current = null;
      onError('Talk to text could not start. Try again, or type instead.');
    }
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={listening}
      aria-label={listening ? 'Stop talk to text' : 'Talk to text'}
      title={listening ? 'Stop talk to text' : 'Talk to text'}
      className={`min-h-11 min-w-11 inline-flex items-center justify-center gap-2 px-3 rounded-full text-sm font-semibold transition-colors shrink-0 cursor-pointer ${
        listening ? 'bg-brass-100 text-brass-900' : 'text-legal-700 hover:bg-legal-50'
      }`}
    >
      {listening ? (
        <Square className="w-4 h-4" fill="currentColor" aria-hidden="true" />
      ) : (
        <Mic className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
      )}
      {listening && <span>Listening</span>}
    </button>
  );
}
