/**
 * Web Audio API audible emergency alarm for the 10-second verification countdown.
 * Uses a crisp dual-tone sonar/pulse chime that escalates in tempo and pitch
 * during the final 3 seconds.
 */

class AlarmAudioController {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private urgent = false;

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    delay: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playPulse = (): void => {
    if (!this.ctx) return;
    if (this.urgent) {
      // Final 3s: rapid, sharp triple-ping alert
      this.playTone(1174.66, 1396.91, 0.11, 0.0, 'triangle', 0.22); // D6 -> F6
      this.playTone(1396.91, 1567.98, 0.11, 0.14, 'sine', 0.2);    // F6 -> G6
      this.playTone(1567.98, 1760.0, 0.14, 0.28, 'triangle', 0.22); // G6 -> A6
    } else {
      // Normal phase: clean dual-tone emergency sonar pulse
      this.playTone(880, 1174.66, 0.16, 0.0, 'triangle', 0.18);   // A5 -> D6
      this.playTone(587.33, 659.25, 0.22, 0.18, 'sine', 0.15);    // D5 -> E5
    }
  };

  start(): void {
    this.stop();
    this.urgent = false;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.playPulse();
      this.timer = window.setInterval(this.playPulse, 950);
    } catch {
      // Browser may block autoplay audio if not user-initiated
    }
  }

  setUrgent(isUrgent: boolean): void {
    if (this.urgent === isUrgent || !this.ctx) return;
    this.urgent = isUrgent;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
    }
    this.playPulse();
    this.timer = window.setInterval(this.playPulse, isUrgent ? 520 : 950);
  }

  stop(): void {
    this.urgent = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

export const alarmAudio = new AlarmAudioController();
