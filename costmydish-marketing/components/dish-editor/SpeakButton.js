'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { track } from '@/lib/analytics';
import { SPEECH_NOTE_KEY, speechClass, speechMessage, transcriptOf, withSpoken } from '@/lib/speech';

const never = () => () => {};
function noteSeen() {
  try {
    return window.localStorage.getItem(SPEECH_NOTE_KEY) === '1';
  } catch {
    return true;
  }
}

/**
 * Tap, talk, tap again to stop. The words appear in the box as they are heard; nothing is sent until the person presses
 * the main button. Hidden where the browser can't listen. value/onChange: the text of the box.
 */
export function SpeakButton({ value, onChange, disabled }) {
  const supported = useSyncExternalStore(never, () => Boolean(speechClass(window)), () => false);
  const [listening, setListening] = useState(false);
  const [message, setMessage] = useState('');
  const [note, setNote] = useState(false);
  const recognition = useRef(null);
  const latest = useRef(onChange);
  useEffect(() => { latest.current = onChange; }, [onChange]);
  useEffect(() => () => {
    if (recognition.current) recognition.current.onresult = null;
    recognition.current?.abort();
  }, []);
  // Filling in or leaving the box stops it
  useEffect(() => { if (disabled) recognition.current?.abort(); }, [disabled]);
  if (!supported) return null;

  function start() {
    const before = value;
    const listener = new (speechClass(window))();
    listener.lang = navigator.language || 'en-US';
    listener.continuous = true;
    listener.interimResults = true;
    listener.onresult = (event) => latest.current(withSpoken(before, transcriptOf(event.results)));
    listener.onerror = (event) => setMessage(speechMessage(event.error));
    listener.onend = () => {
      if (recognition.current === listener) recognition.current = null;
      setListening(false);
    };
    setMessage('');
    if (!noteSeen()) {
      setNote(true);
      try { window.localStorage.setItem(SPEECH_NOTE_KEY, '1'); } catch { /* shown again next time */ }
    }
    try {
      listener.start();
      recognition.current = listener;
      setListening(true);
      track('recipe_spoken');
    } catch {
      setMessage(speechMessage('failed'));
    }
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        aria-pressed={listening}
        disabled={disabled}
        onClick={() => (listening ? recognition.current?.stop() : start())}
        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold disabled:opacity-50 ${listening ? 'border-red-600 bg-red-50 text-red-700' : 'border-border bg-surface text-primary'}`}
      >
        {listening ? <span className="h-2.5 w-2.5 rounded-full bg-red-600 motion-safe:animate-pulse" aria-hidden /> : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" /></svg>
        )}
        {listening ? 'Stop' : 'Speak'}
      </button>
      <p role="status" className="text-xs leading-relaxed text-text-secondary">
        {listening ? <span className="mt-1 block font-semibold text-red-700">Listening. Say each amount and ingredient, then tap Stop.</span> : null}
        {note ? <span className="mt-1 block">Your browser may send the sound to its own speech service to turn it into words.</span> : null}
      </p>
      {message ? <p role="alert" className="mt-1 text-xs font-semibold text-red-600">{message}</p> : null}
    </div>
  );
}
