/**
 * Project-authored Web Audio synthesizer pool (zero stock libraries).
 * Includes:
 * - 988 Hz sine elevator bell (exact WarehouseWar bell)
 * - Sword audio (whoosh, clash, bullet slice)
 * - PP-41 BURIA, KS-23 VOSTOK, pistol, and car side-gun foley
 * - Gore / stomp / head bash / choke / throw impacts
 * - Vacuum-sealed hover engine hum + ASMR cockpit foley + city EDM market music
 */
export class MobWarAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private hoverOsc: OscillatorNode | null = null;
  private hoverGain: GainNode | null = null;
  private edmNextStepTime = 0;
  private edmStep = 0;
  private edmActive = false;
  private edmVolume = 0;
  private edmMuffled = false;

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.42;
        this.master.connect(this.ctx.destination);

        const len = this.ctx.sampleRate * 2;
        const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
        this.noiseBuf = buf;
      } catch {
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  /** Exact 988 Hz sine elevator arrival bell (matches warehouse elevator). */
  public playElevatorBell(): void {
    this.unlock();
    if (!this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(988, t0);
    g.gain.setValueAtTime(0.14, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + 0.88);
    osc.onended = () => {
      try {
        osc.disconnect();
        g.disconnect();
      } catch {
        // ignore
      }
    };
  }

  public playGunshot(kind: 'buria' | 'vostok' | 'pistol' | 'car_gun', muffled = false): void {
    this.unlock();
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const t0 = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = muffled ? 'lowpass' : 'bandpass';
    const dur = kind === 'vostok' ? 0.34 : kind === 'buria' ? 0.09 : 0.14;
    filt.frequency.setValueAtTime(
      muffled ? 280 : kind === 'vostok' ? 520 : kind === 'buria' ? 1450 : 1100,
      t0,
    );
    if (!muffled) {
      filt.Q.value = kind === 'vostok' ? 0.9 : 1.4;
    }

    const g = this.ctx.createGain();
    const peak = kind === 'vostok' ? 0.65 : kind === 'car_gun' ? 0.32 : 0.38;
    g.gain.setValueAtTime(peak, t0);
    g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);

    // Low punch oscillator
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(kind === 'vostok' ? 115 : 175, t0);
    osc.frequency.exponentialRampToValueAtTime(34, t0 + (kind === 'vostok' ? 0.22 : 0.08));
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(kind === 'vostok' ? 0.55 : 0.25, t0);
    og.gain.exponentialRampToValueAtTime(0.001, t0 + (kind === 'vostok' ? 0.24 : 0.09));
    osc.connect(og);
    og.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + (kind === 'vostok' ? 0.26 : 0.1));
  }

  public playSwordWhoosh(heavy = false): void {
    this.unlock();
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = heavy ? 3.2 : 4.2;
    filter.frequency.setValueAtTime(heavy ? 320 : 520, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 1200 : 1850, now + 0.07);
    filter.frequency.exponentialRampToValueAtTime(250, now + 0.2);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(heavy ? 0.48 : 0.32, now + 0.048);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.23);
  }

  public playBulletSlice(): void {
    this.unlock();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    for (const freq of [2450, 4120, 6380]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.16, now + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.28);
    }
  }

  public playGoreImpact(kind: 'stomp' | 'bash' | 'punch' | 'knife' | 'throw' | 'dismember'): void {
    this.unlock();
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const t0 = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const startF = kind === 'stomp' || kind === 'bash' ? 145 : kind === 'knife' ? 420 : 190;
    osc.frequency.setValueAtTime(startF, t0);
    osc.frequency.exponentialRampToValueAtTime(28, t0 + 0.16);

    const og = this.ctx.createGain();
    og.gain.setValueAtTime(kind === 'stomp' ? 0.62 : 0.44, t0);
    og.gain.exponentialRampToValueAtTime(0.001, t0 + 0.18);
    osc.connect(og);
    og.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.19);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(kind === 'knife' ? 1800 : 720, t0);
    bp.Q.value = 1.6;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.32, t0);
    ng.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.master);
    src.start(t0);
    src.stop(t0 + 0.13);
  }

  public playCockpitFoley(kind: 'switch' | 'gear_clunk' | 'steam' | 'leather'): void {
    this.unlock();
    if (!this.ctx || !this.master || !this.noiseBuf) return;
    const t0 = this.ctx.currentTime;
    if (kind === 'steam') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2200, t0);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.09, t0 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.72);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.master);
      src.start(t0);
      src.stop(t0 + 0.75);
      return;
    }
    const osc = this.ctx.createOscillator();
    osc.type = kind === 'gear_clunk' ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(kind === 'gear_clunk' ? 185 : kind === 'switch' ? 920 : 340, t0);
    osc.frequency.exponentialRampToValueAtTime(kind === 'gear_clunk' ? 68 : 240, t0 + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(kind === 'leather' ? 0.025 : 0.05, t0);
    g.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.05);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + 0.055);
  }

  public updateHoverHum(active: boolean, speed01: number, alt01: number, muffled: boolean): void {
    if (!active) {
      if (this.hoverGain && this.ctx) {
        this.hoverGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }
    if (!this.ctx || !this.master) return;
    if (!this.hoverOsc || !this.hoverGain) {
      this.hoverOsc = this.ctx.createOscillator();
      this.hoverOsc.type = 'sawtooth';
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 180;
      this.hoverGain = this.ctx.createGain();
      this.hoverGain.gain.value = 0;
      this.hoverOsc.connect(lp);
      lp.connect(this.hoverGain);
      this.hoverGain.connect(this.master);
      this.hoverOsc.start();
    }
    const freq = 52 + speed01 * 56 + alt01 * 28;
    this.hoverOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.06);
    this.hoverGain.gain.setTargetAtTime(muffled ? 0.055 : 0.09, this.ctx.currentTime, 0.08);
  }

  public updateCityEdm(active: boolean, volume01: number, muffled: boolean): void {
    this.edmActive = active;
    this.edmVolume = Math.max(0, Math.min(1, volume01));
    this.edmMuffled = muffled;
    if (!this.edmActive || !this.ctx || !this.master || this.edmVolume <= 0.01) return;

    const now = this.ctx.currentTime;
    if (this.edmNextStepTime < now) this.edmNextStepTime = now + 0.02;
    const stepDur = 0.125; // 120 BPM 16th-note pulse
    const bassNotes = [55, 55, 65.41, 73.42, 55, 55, 82.41, 73.42];
    const leadNotes = [220, 261.63, 329.63, 293.66, 220, 392, 329.63, 261.63];

    while (this.edmNextStepTime < now + 0.18) {
      const t = this.edmNextStepTime;
      const step = this.edmStep % 16;
      const vol = this.edmVolume * (this.edmMuffled ? 0.12 : 0.24);

      if (step % 4 === 0) {
        const k = this.ctx.createOscillator();
        k.type = 'sine';
        k.frequency.setValueAtTime(115, t);
        k.frequency.exponentialRampToValueAtTime(42, t + 0.09);
        const kg = this.ctx.createGain();
        kg.gain.setValueAtTime(vol * 1.1, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        k.connect(kg);
        kg.connect(this.master);
        k.start(t);
        k.stop(t + 0.12);
      }

      const b = this.ctx.createOscillator();
      b.type = 'sawtooth';
      b.frequency.setValueAtTime(bassNotes[step % bassNotes.length], t);
      const blp = this.ctx.createBiquadFilter();
      blp.type = 'lowpass';
      blp.frequency.value = this.edmMuffled ? 260 : 680;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(vol * 0.48, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      b.connect(blp);
      blp.connect(bg);
      bg.connect(this.master);
      b.start(t);
      b.stop(t + 0.11);

      if (!this.edmMuffled && step % 2 === 0) {
        const l = this.ctx.createOscillator();
        l.type = 'triangle';
        l.frequency.setValueAtTime(leadNotes[(step >> 1) % leadNotes.length], t);
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(vol * 0.3, t);
        lg.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
        l.connect(lg);
        lg.connect(this.master);
        l.start(t);
        l.stop(t + 0.12);
      }

      this.edmStep++;
      this.edmNextStepTime += stepDur;
    }
  }
}

export const mobAudio = new MobWarAudio();
