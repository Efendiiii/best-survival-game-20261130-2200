// All sound is synthesized with WebAudio — no audio files, no network.
// A chop, a pickup blip, a wolf's growl, a hurt thud, a dawn chime.
export function createAudio() {
  let ctx = null;
  let enabled = true;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') void ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (!ac || !enabled) return;
    try {
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
      osc.connect(g).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch {
      // Sound is garnish; a failure here must never stop the game.
    }
  }

  return {
    unlock() { ensure(); },
    toggle() { enabled = !enabled; return enabled; },
    get on() { return enabled; },
    chop() { tone(180, 0.09, 'square', 0.12, 90); },
    pickup() { tone(660, 0.12, 'sine', 0.14, 990); },
    build() { tone(220, 0.16, 'triangle', 0.16, 330); tone(440, 0.2, 'sine', 0.1, 660); },
    hurt() { tone(140, 0.25, 'sawtooth', 0.2, 60); },
    growl() { tone(70, 0.6, 'sawtooth', 0.1, 45); },
    eat() { tone(520, 0.1, 'sine', 0.12, 700); },
    dawn() { tone(523, 0.4, 'sine', 0.1); tone(784, 0.5, 'sine', 0.08); },
    night() { tone(196, 0.7, 'triangle', 0.12, 130); },
    over() { tone(330, 0.5, 'triangle', 0.14, 110); tone(220, 0.9, 'triangle', 0.12, 55); },
  };
}
