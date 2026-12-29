/**
 * The small "tick" a vendor feels and hears when they confirm an item: a short vibration (Android
 * browsers; iPhone browsers have none, so it silently does nothing there) and a soft click made
 * with the Web Audio API, so there is no sound file to load. Always called from a tap, which is
 * what browsers require before they let a page make a sound.
 */
let audio: AudioContext | null = null

export function tickFeedback(): void {
  try {
    navigator.vibrate?.(25)
  } catch {
    // Vibration is a nicety; never let it break the check.
  }
  try {
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctx) return
    audio ??= new Ctx()
    if (audio.state === 'suspended') void audio.resume()
    const osc = audio.createOscillator()
    const gain = audio.createGain()
    osc.type = 'sine'
    osc.frequency.value = 880
    gain.gain.setValueAtTime(0.0001, audio.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.12, audio.currentTime + 0.01)
    gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.12)
    osc.connect(gain).connect(audio.destination)
    osc.start()
    osc.stop(audio.currentTime + 0.13)
  } catch {
    // No audio available: fine.
  }
}
