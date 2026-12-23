/**
 * Talking instead of typing, with the browser's own speech recognition. No server of ours is involved; some browsers
 * send the audio to their maker's speech service, which the button says the first time.
 */
export const SPEECH_NOTE_KEY = 'cmd-speech-note:v1';

export function speechClass(scope = globalThis) {
  // Browsers that have it still refuse it outside https and localhost
  if (scope.isSecureContext === false) return null;
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

const MESSAGES = {
  'not-allowed': 'The microphone is blocked. Allow it for this site in your browser, or type instead.',
  'service-not-allowed': 'The microphone is blocked. Allow it for this site in your browser, or type instead.',
  'audio-capture': 'We couldn’t find a microphone. Plug one in, or type instead.',
  'no-speech': 'We didn’t hear anything. Tap Speak and try again.',
  network: 'Speaking needs an internet connection. Try again, or type instead.',
  'language-not-supported': 'Your browser can’t listen in this language. Please type instead.',
};
/** '' when the person stopped it themselves. */
export const speechMessage = (code) => (code === 'aborted' ? '' : MESSAGES[code] ?? 'That didn’t work. Try again, or type instead.');

/** The text of a recognition result list: every phrase, final or still changing. */
export function transcriptOf(results) {
  return Array.from(results, (result) => result[0]?.transcript.trim() ?? '').filter(Boolean).join(' ');
}

/** What was in the box before, with the spoken words after it. */
export const withSpoken = (before, spoken) => (!spoken ? before : !before.trim() ? spoken : `${before.replace(/[ \t]+$/, '')}${/\n$/.test(before) ? '' : /\n/.test(before) ? '\n' : ' '}${spoken}`);
