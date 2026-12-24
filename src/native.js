// Android app glue. Android's WebView has no Web Speech API, so narration goes
// through the phone's own text-to-speech engine. In a browser none of this runs.
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { TextToSpeech } from '@capacitor-community/text-to-speech';

export const isNative = Capacitor.isNativePlatform();

export function nativeSay(text) {
  TextToSpeech.speak({ text, lang: 'en-US', rate: 0.95, pitch: 1.15 }).catch(() => { /* no voice installed: text is still on screen */ });
}
export function nativeHush() { TextToSpeech.stop().catch(() => {}); }

/** The Android back button or gesture. `handler` returns false when there is nothing to go back from. */
export function onBack(handler) {
  if (isNative) App.addListener('backButton', () => { if (!handler()) App.minimizeApp(); });
}
