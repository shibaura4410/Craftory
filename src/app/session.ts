// 世界を進める係。操作は必ずここを通す。親は順番を付けて進め、友だちには同じ順番を配る
import { TPS } from '../core/config';
import { away, AwayResult } from '../core/away';
import { Cmd, Ev, Sim, World } from '../core/sim';
import type { Party } from './party';
import { LocalStore, SaveFile } from './save';

export type Out = Cmd extends infer C ? (C extends { p: string } ? Omit<C, 'p'> : never) : never;
export class Session {
  sim: Sim; queue: Cmd[] = []; events: Ev[] = []; acc = 0; epoch: number; lastSave = 0; paused = false;
  awayInfo: AwayResult | null = null; party: Party | null = null; shared = false; savedAt = 0;
  constructor(public id: string, world: World, public me: string, public store: LocalStore, epoch = 1) { this.sim = new Sim(world); this.epoch = epoch; }
  send(c: Out) { const x = { ...(c as object), p: this.me } as Cmd; if (this.party) this.party.send(x); else this.queue.push(x); }
  // 描く前に毎回呼ぶ。進んだ割合(0〜1)を返す
  update(dt: number): number {
    if (this.paused) return 0; const guest = this.party?.role === 'guest';
    if (guest) this.party!.follow(dt);
    else { this.acc += Math.min(dt, 1) * TPS; while (this.acc >= 1) { this.acc -= 1; const c = this.queue; this.queue = []; this.sim.step(c); this.party?.stepped(c); } }
    if (this.sim.events.length) { this.events.push(...this.sim.events); this.sim.events = []; }
    if (Date.now() - this.lastSave > 20000) this.save();
    return this.acc;
  }
  file(): SaveFile { return { v: 1, id: this.id, epoch: this.epoch, at: this.savedAt, shared: this.shared, world: this.sim.w }; }
  // 友だちの世界をまだ受け取っていない時は、空の世界を保存しない
  save() { if (this.party && !this.party.has) return false; this.lastSave = this.savedAt = Date.now(); return this.store.saveNow(this.file()); }
  // ほかの世界に合わせる前に、今の世界を控えに残す
  backup() { this.store.backupNow({ ...this.file(), at: this.savedAt || Date.now() }); }
  // 誰も遊んでいなかった時間の分を、1回だけまとめて進める
  catchUp(since: number) {
    const ms = Date.now() - since; if (ms < 5000) return;
    const r = away(this.sim, ms); this.events.push(...this.sim.events); this.sim.events = [];
    if (ms >= 60000 && r.gain.length) this.awayInfo = r;
    this.save();
  }
}
