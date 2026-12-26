// Dictation only fills the existing input. Submitting text remains a separate user action.
type Recognizer = {
  lang: string;
  onresult: (event: { results: { 0: { 0: { transcript: string } } } }) => void;
  onerror: () => void;
  onend: () => void;
  start: () => void;
  abort: () => void;
};
export function dictate(set: (text: string) => void, done: (message: string) => void) {
  const browser = window as Window & {
    SpeechRecognition?: new () => Recognizer;
    webkitSpeechRecognition?: new () => Recognizer;
  };
  const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  if (!Speech) {
    done("Voice unavailable. Type your message.");
    return;
  }
  const mic = new Speech();
  mic.lang = "en-IN";
  let active = true;
  const finish = (message: string) => {
    if (active) done(message);
    active = false;
  };
  mic.onresult = (e) => {
    if (active) set(e.results[0][0].transcript.slice(0, 1200));
    finish("");
  };
  mic.onerror = () => finish("Could not hear you. Check microphone access or type.");
  mic.onend = () => finish("");
  try {
    mic.start();
  } catch {
    finish("Unable to start voice input.");
  }
  return () => {
    active = false;
    mic.abort();
  };
}
export function speak(text: string) {
  if (!window.speechSynthesis) return;
  speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(text);
  line.lang = "en-IN";
  speechSynthesis.speak(line);
}
