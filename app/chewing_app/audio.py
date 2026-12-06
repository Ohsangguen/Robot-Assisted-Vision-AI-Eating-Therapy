"""
Non-blocking audio: Korean TTS (Windows SAPI 'Heami' via pyttsx3) + short synthesized sounds.

say(text, key, min_interval): speaks `text`, but the same `key` is never repeated faster than
min_interval seconds, and the queue is kept short so prompts don't pile up.
"""
from __future__ import annotations

import queue
import subprocess
import threading
import time

import numpy as np

try:
    import sounddevice as sd
except Exception:            # pragma: no cover
    sd = None


def _tone(freqs, dur, sr=22050, decay=6.0, vol=0.5):
    t = np.linspace(0, dur, int(sr * dur), endpoint=False)
    y = np.zeros_like(t)
    for i, f in enumerate(freqs):
        seg = (t >= i * dur / len(freqs)) & (t < (i + 1) * dur / len(freqs))
        tt = t[seg] - i * dur / len(freqs)
        y[seg] = np.sin(2 * np.pi * f * tt) * np.exp(-decay * tt)
    return (vol * y).astype(np.float32)


SOUNDS = {
    'chew': _tone([520, 390], 0.12, decay=14.0, vol=0.45),                 # soft "nyam" pop
    'ok': _tone([523, 659, 784], 0.45, decay=5.0, vol=0.5),                # rising chime
    'great': _tone([523, 659, 784, 1047, 784, 1047], 0.9, decay=4.0, vol=0.55),
    'slow': _tone([440, 440], 0.35, decay=6.0, vol=0.4),
}


class Audio:
    def __init__(self, enabled: bool = True, voice_hint: str = 'Heami', rate: int = 165):
        self.enabled = enabled
        self._last = {}
        self._q: 'queue.Queue[str]' = queue.Queue(maxsize=2)
        self._engine_ok = False
        self._voice_hint, self._rate = voice_hint, rate
        self._th = threading.Thread(target=self._tts_loop, daemon=True)
        self._th.start()
        self._sr = 22050
        self._clips = {}; self._voice_until = 0.0
        self.voice_dir = __import__('pathlib').Path(__file__).resolve().parent / 'voice'

    # ---------------- TTS ----------------
    def _tts_loop(self):
        engine = None
        try:
            import pyttsx3
            engine = pyttsx3.init()
            for v in engine.getProperty('voices'):
                if self._voice_hint.lower() in v.name.lower():
                    engine.setProperty('voice', v.id)
                    break
            engine.setProperty('rate', self._rate)
            self._engine_ok = True
        except Exception as e:
            print('[audio] pyttsx3 unavailable, falling back to PowerShell SAPI:', e)
        while True:
            text = self._q.get()
            if text is None:
                break
            try:
                if engine is not None:
                    engine.say(text)
                    engine.runAndWait()
                else:
                    ps = ("Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; "
                          "try{$s.SelectVoice('Microsoft Heami Desktop')}catch{}; $s.Rate=0; $s.Speak('%s')" % text.replace("'", ""))
                    subprocess.run(['powershell', '-NoProfile', '-Command', ps], capture_output=True, timeout=15)
            except Exception as e:
                print('[audio] tts failed:', e)

    def _clip(self, key):
        """voice/<key>.wav (16-bit PCM) as (samples, rate), or None.  Looked up once per key."""
        if key not in self._clips:
            self._clips[key] = None; f = self.voice_dir / f'{key}.wav'
            if f.exists():
                try:
                    import wave
                    with wave.open(str(f), 'rb') as w:
                        y = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0
                        if w.getnchannels() > 1:
                            y = y.reshape(-1, w.getnchannels()).mean(1)
                        self._clips[key] = (y, w.getframerate())
                except Exception as e:
                    print('[audio] cannot read', f.name, e)
        return self._clips[key]

    def say(self, text: str, key: str = None, min_interval: float = 0.0, flush: bool = False):
        if not self.enabled:
            return
        key = key or text
        now = time.time()
        if now - self._last.get(key, -1e9) < min_interval:
            return
        self._last[key] = now
        clip = self._clip(key.split(':', 1)[-1]) if sd is not None else None
        if clip is not None:                             # a recorded voice: play it, and keep the chew pops from cutting it off
            if now < self._voice_until and not flush:
                return
            try:
                sd.play(clip[0], clip[1], blocking=False); self._voice_until = now + len(clip[0]) / clip[1]
            except Exception as e:
                print('[audio] play failed:', e)
            return
        if flush:
            while not self._q.empty():
                try:
                    self._q.get_nowait()
                except queue.Empty:
                    break
        try:
            self._q.put_nowait(text)
        except queue.Full:
            pass

    # ---------------- short sounds ----------------
    def play(self, name: str):
        if not self.enabled or sd is None or name not in SOUNDS or time.time() < self._voice_until:
            return
        try:
            sd.play(SOUNDS[name], self._sr, blocking=False)
        except Exception as e:
            print('[audio] play failed:', e)

    def close(self):
        try:
            self._q.put_nowait(None)
        except Exception:
            pass
