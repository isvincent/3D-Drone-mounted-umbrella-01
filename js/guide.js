// 語音導覽：瀏覽器語音合成，預設臺灣中文（zh-TW）；沒有臺灣語音時改用字幕，不會改用其他口音
const syn = window.speechSynthesis;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tag = v => v.lang.replace(/_/g, '-').toLowerCase();
const isTW = v => /^(zh|cmn)(-hant)?-tw/.test(tag(v)) || /taiwan|臺灣|台灣/i.test(v.name);
// 蘋果系統附帶的機器人聲音不適合導覽，排到最後
const ROBOT = /eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i;
const score = v => (/hsiaochen|曉臻/i.test(v.name) ? 6 : 0) + (/natural|online|premium|enhanced/i.test(v.name) ? 3 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/mei-?jia|美佳|hanhan|yating/i.test(v.name) ? 1 : 0) - (ROBOT.test(v.name) ? 9 : 0);
export class Guide {
  constructor(o) {
    Object.assign(this, o); this.voice = null; this.rate = 1; this.mute = false; this.token = 0; this.paused = false; this.list = null; this.load();
    syn?.addEventListener?.('voiceschanged', () => this.load()); addEventListener('online', () => this.load()); addEventListener('offline', () => this.load());
  }
  load() {
    // 離線時，雲端語音唸不出來，只留下裝置內建的
    this.voices = (syn?.getVoices() || []).filter(v => isTW(v) && (navigator.onLine !== false || v.localService)).sort((a, b) => score(b) - score(a));
    let saved; try { saved = localStorage.getItem('du-voice'); } catch { } this.voice = this.voices.find(v => v.name === saved) || this.voices[0] || null; this.onVoices?.(this.voices, this.voice);
  }
  pick(name) { this.voice = this.voices.find(v => v.name === name) || this.voice; try { localStorage.setItem('du-voice', name); } catch { } }
  /** iOS 需要在點擊當下先發聲一次，之後才允許自動朗讀 */
  unlock() { if (this.un || !syn) return; this.un = true; const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'zh-TW'; if (this.voice) u.voice = this.voice; syn.speak(u); }
  async wait(ms, tk) { let t = 0; while (t < ms && tk === this.token) { await sleep(60); if (!this.paused) t += 60; } }
  utter(s, pitch = 1) { const u = new SpeechSynthesisUtterance(s); u.voice = this.voice; u.lang = this.voice.lang.replace('_', '-') || 'zh-TW'; u.rate = this.rate; u.pitch = pitch; this._u = u; syn.speak(u); return u; }
  /** 逐句朗讀；暫停後會從同一句重新開始 */
  async speak(text, tk = this.token) {
    this.onSpeak?.(true);
    for (const s of text.match(/[^。！？]+[。！？]?/g) || [text]) {
      if (tk !== this.token) break; this.onSentence?.(s); const est = s.length * 215 / this.rate + 350;
      for (let again = true; again && tk === this.token;) {
        again = false; while (this.paused && tk === this.token) await sleep(60); if (tk !== this.token) break;
        if (!syn || this.mute || !this.voice) { await this.wait(est, tk); break; }
        let done = false, t = 0; const t0 = performance.now(), u = this.utter(s); u.onend = u.onerror = () => done = true;
        while (!done && tk === this.token && !this.mute && !this.paused && t < est * 2.4 + 3500) { await sleep(50); t += 50; }
        if (this.paused) { again = true; continue; } if (!done) syn.cancel();
        // 語音引擎沒有真的出聲就結束時，補足閱讀字幕的時間
        const used = performance.now() - t0; if (done && used < est * .35 && tk === this.token) await this.wait(est - used, tk);
      }
    }
    if (tk === this.token) this.onSpeak?.(false);
  }
  /** 單次朗讀（人物對話、零件解說），不影響導覽 */
  once(text, pitch = 1) { if (this.list || this.mute || !syn || !this.voice) return; syn.cancel(); this.onSpeak?.(true); const u = this.utter(text, pitch); u.onend = u.onerror = () => { if (!this.list) this.onSpeak?.(false); }; }
  hush() { if (!this.list && syn) { syn.cancel(); this.onSpeak?.(false); } }
  stop() { this.token++; this.paused = false; syn?.cancel(); this.onSpeak?.(false); this.list = null; this.onStop?.(); }
  pause(v = !this.paused) { this.paused = v; if (v) syn?.cancel(); return v; }
  go(d) { if (this.list) this.run(this.list, Math.max(0, Math.min(this.list.length - 1, this.i + d))); }
  async run(list, i = 0) {
    const tk = ++this.token; syn?.cancel(); this.paused = false; this.list = list; await sleep(80);
    for (this.i = i; this.i < list.length; this.i++) {
      if (tk !== this.token) return; const st = list[this.i]; this.onStep?.(st, this.i, list.length); st.act?.();
      await this.speak(st.say, tk); let g = 0; while (tk === this.token && st.until && !st.until() && g < 24000) { await sleep(100); if (!this.paused) g += 100; } await this.wait(st.hold || 500, tk);
    }
    if (tk === this.token) { this.list = null; this.onDone?.(); }
  }
}
