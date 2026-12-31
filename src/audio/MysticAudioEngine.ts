import {cooNotes,nextTake,takeUrls,WING_URL,type Mood} from './SquikyCall.ts';
/**
 * ARCANA RTX — Procedural 3D Spatial Audio Engine (Web Audio API HRTF)
 * Synthesizes realistic tactile card rustles on velvet, crisp card flips, riffle shuffle cascades,
 * subtle candle hearth ambience, and mystical celestial chimes on Carte Bleue / Solar reveals.
 */

export class MysticAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientGain: GainNode | null = null;
  private enabled = true;
  private rainEnabled=false;
  private rainTimer?:ReturnType<typeof setTimeout>;
  public setRainSound(on:boolean):void{
    this.rainEnabled=on;
    if(this.rainTimer!==undefined)clearTimeout(this.rainTimer);
    this.rainTimer=undefined;
    if(!on)return;
    // Before the first tap there is no sound yet: the loop simply waits for it.
    this.ensureContext();
    const tap=()=>{
      const ctx=this.ctx;
      if(!this.enabled||!this.rainEnabled)return;
      if(ctx?.state==='running'&&this.ambientGain&&this.noiseBuffer&&!document.hidden){
        const src=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),g=ctx.createGain();
        const now=ctx.currentTime;
        src.buffer=this.noiseBuffer;
        bp.type='bandpass';bp.frequency.value=1650+Math.random()*2450;bp.Q.value=4.5;
        g.gain.setValueAtTime(.0001,now);
        g.gain.exponentialRampToValueAtTime(.075+Math.random()*.09,now+.002);
        g.gain.exponentialRampToValueAtTime(.0001,now+.048);
        src.connect(bp).connect(g).connect(this.ambientGain);
        src.start(now,Math.random()*.7,.05);
      }
      this.rainTimer=setTimeout(tap,85+Math.random()**2*420);
    };
    tap();
  }
  private coos: Record<Mood, (AudioBuffer | null)[]> = { song: [], calm: [] };
  private wing: AudioBuffer | null = null;
  /** Settled once every bird recording is decoded, or known to be missing. */
  private birdReady: Promise<unknown> | null = null;
  private birdLoaded = false;
  private readonly birdFiles = new Map<string, Promise<ArrayBuffer | null>>();

  /** Fetches her voice before the first tap, so that her first call is real. */
  public preloadBird(): void {
    for (const url of [...takeUrls.song, WING_URL, ...takeUrls.calm]) {
      if (!this.birdFiles.has(url)) this.birdFiles.set(url, fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(on: boolean): void {
    this.enabled = on;
    if(this.rainEnabled)this.setRainSound(true);
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(on ? 0.045 : 0.0001, this.ctx.currentTime, 0.2);
    }
  }

  /** To call on every tap: the first one opens the sound, later ones bring it
   * back after a phone call or a locked screen. */
  public wake(): void { this.ensureContext(); }

  /** Nothing plays, and no battery is spent, while the game is out of sight. */
  public setAway(away: boolean): void {
    if (!this.ctx) return;
    if (away) void this.ctx.suspend(); else if (this.enabled) void this.ctx.resume();
  }

  /** Null while the browser holds the sound back. Its clock stands still then:
   * everything scheduled would pile up and burst out on the first tap. */
  private ensureContext(): AudioContext | null {
    if (!this.enabled || globalThis.document?.hidden) return null;
    const touch = globalThis.navigator?.userActivation;
    if (!this.ctx) {
      if (touch && !touch.hasBeenActive) return null;
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.startSubtleAmbience(this.ctx);
      this.loadBird(this.ctx);
    }
    if (this.ctx.state !== 'running') {
      void this.ctx.resume();
      if (touch && !touch.isActive) return null;
    }
    return this.ctx;
  }

  /** A missing file only means the synthetic call stays in use. */
  private loadBird(ctx: AudioContext): void {
    this.preloadBird();
    const decode = async (url: string) => {
      const data = await this.birdFiles.get(url);
      return data ? ctx.decodeAudioData(data).catch(() => null) : null;
    };
    const jobs = (['song', 'calm'] as const).flatMap((mood) =>
      takeUrls[mood].map(async (url, i) => { this.coos[mood][i] = await decode(url); }));
    jobs.push(decode(WING_URL).then((buffer) => { this.wing = buffer; }));
    this.birdReady = Promise.all(jobs).then(() => { this.birdLoaded = true; });
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.2;
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish paper texture noise
      last = last * 0.72 + white * 0.28;
      data[i] = last * 2.2;
    }
    return buf;
  }

  private startSubtleAmbience(ctx: AudioContext): void {
    // Leave quiet gaps between wood pops. Continuous low noise masks the bird.
    const master = ctx.createGain();
    master.gain.value = 0.055;
    master.connect(ctx.destination);
    this.ambientGain = master;

    // Periodic gentle hearth fire crackles
    const scheduleCrackle = () => {
      if (this.ctx?.state === 'running' && this.enabled && this.noiseBuffer && this.ambientGain) {
        const now = this.ctx.currentTime;
        const pop = this.ctx.createBufferSource();
        pop.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1400 + Math.random() * 2400;
        bp.Q.value = 2.8;
        const pg = this.ctx.createGain();
        pg.gain.setValueAtTime(0.0001, now);
        pg.gain.exponentialRampToValueAtTime(0.18 + Math.random() * 0.22, now + 0.004);
        pg.gain.exponentialRampToValueAtTime(0.0001, now + 0.025 + Math.random() * 0.03);
        pop.connect(bp);
        bp.connect(pg);
        pg.connect(this.ambientGain);
        pop.start(now, Math.random() * 0.8, 0.06);
      }
      setTimeout(scheduleCrackle, 180 + Math.random() * 680);
    };
    setTimeout(scheduleCrackle, 400);
  }

  /** The very first call may come a moment before the files are decoded. */
  private whenBirdReady(play: () => void): void {
    if (this.birdLoaded || !this.birdReady) { play(); return; }
    let done = false;
    const once = () => { if (!done) { done = true; play(); } };
    void this.birdReady.then(once);
    setTimeout(once, 1200);
  }

  private playBird(ctx: AudioContext, buffer: AudioBuffer, volume: number, pos: [number, number, number], delay: number, rate = 1): void {
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.value = volume;
    source.connect(gain).connect(this.createPanner(ctx, pos));
    source.start(ctx.currentTime + delay);
  }

  /** One wing clap, recorded with her voice. */
  public playWingClap(pos: [number, number, number] = [0, 0.14, -0.35], delay = 0, strength = 1): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.whenBirdReady(() => { if (this.wing) this.playBird(ctx, this.wing, 0.3 * strength, pos, delay, 0.94 + Math.random() * 0.12); });
  }

  /**
   * Squiky's own coo by default, a different take each time. Synthetic
   * three-syllable purr only when the recordings cannot be loaded.
   */
  public playPigeonCoo(pos: [number, number, number] = [0, 0.14, -0.35], mood: Mood = 'song', delay = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.whenBirdReady(() => {
      const take = this.coos[mood][nextTake(mood, takeUrls[mood].map((_, i) => !!this.coos[mood][i]))];
      if (take) this.playBird(ctx, take, mood === 'song' ? 0.36 : 0.26, pos, delay);
      else this.synthCoo(ctx, pos);
    });
  }

  private synthCoo(ctx: AudioContext, pos: [number, number, number]): void {
    const now = ctx.currentTime;
    const panner = this.createPanner(ctx, pos);
    for (const s of cooNotes) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(s.fStart, now + s.offset);
      osc.frequency.exponentialRampToValueAtTime(s.fPeak, now + s.offset + s.dur * 0.45);
      osc.frequency.exponentialRampToValueAtTime(s.fStart * 0.92, now + s.offset + s.dur);

      // Soft throat vibrato (authentic pigeon coo warble ~26 Hz)
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 26;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 14;
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now + s.offset);
      g.gain.exponentialRampToValueAtTime(0.048, now + s.offset + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + s.offset + s.dur);

      osc.connect(g);
      g.connect(panner);
      osc.start(now + s.offset);
      lfo.start(now + s.offset);
      osc.stop(now + s.offset + s.dur + 0.02);
      lfo.stop(now + s.offset + s.dur + 0.02);
    }
  }

  private createPanner(ctx: AudioContext, pos: [number, number, number]): PannerNode {
    const panner = ctx.createPanner();
    panner.panningModel = 'HRTF';
    panner.distanceModel = 'inverse';
    panner.refDistance = 0.6;
    panner.positionX.value = pos[0];
    panner.positionY.value = pos[1];
    panner.positionZ.value = pos[2];
    panner.connect(ctx.destination);
    return panner;
  }

  /** Short filtered transients for the test scene, pending field recordings. */
  public playContact(kind:'foot'|'bill',pos:[number,number,number]):void{
    const ctx=this.ensureContext();
    if(!ctx||!this.noiseBuffer)return;
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    const bill=kind==='bill',now=ctx.currentTime,duration=bill?.043:.073;
    source.buffer=this.noiseBuffer;
    filter.type='bandpass';
    filter.frequency.value=(bill?2400:710)*(.94+Math.random()*.12);
    filter.Q.value=bill?3.2:.85;
    gain.gain.setValueAtTime(.0001,now);
    gain.gain.exponentialRampToValueAtTime(bill?.14:.053,now+(bill?.002:.008));
    gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    source.connect(filter).connect(gain).connect(this.createPanner(ctx,pos));
    source.start(now,Math.random()*.7,duration);
  }

  public playHoverRustle(pos: [number, number, number] = [0, 0, 0]): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.95 + Math.random() * 0.14;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 + Math.random() * 500;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.06, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.createPanner(ctx, pos));
    src.start(now);
    src.stop(now + 0.09);
  }

  public playCardSlide(pos: [number, number, number] = [0, 0, 0]): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.14);
    filter.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.createPanner(ctx, pos));
    src.start(now);
    src.stop(now + 0.24);
  }

  public playCardFlip(pos: [number, number, number] = [0, 0, 0], isSpecial = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    // Crisp parchment snap
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 1200;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.22, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.createPanner(ctx, pos));
    src.start(now);
    src.stop(now + 0.12);

    if (isSpecial) {
      this.playMysticChime(pos);
    }
  }

  public playRiffleShuffle(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    // Rapid cascade of 14 crisp card ticks
    for (let i = 0; i < 14; i++) {
      setTimeout(() => {
        this.playHoverRustle([(i - 7) * 0.015, 0.02, 0.1]);
      }, i * 34);
    }
  }

  public playMysticChime(pos: [number, number, number] = [0, 0.05, 0]): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const panner = this.createPanner(ctx, pos);
    const notes = [523.25, 659.25, 783.99, 1046.5]; // Luminous C major shimmer

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      const t0 = now + idx * 0.055;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.055 / (idx + 1), t0 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
      osc.connect(g);
      g.connect(panner);
      osc.start(t0);
      osc.stop(t0 + 1.45);
    });
  }
}
