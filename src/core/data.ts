// 材料、道具、機械、目標の一覧。後の時代はここに足す。計算の仕組みは sim.ts にある。
export type Item = 'stone' | 'twig' | 'vine' | 'flake' | 'log' | 'plank' | 'gear' | 'clay' | 'brick';
export type Tool = 'axe' | 'hammer' | 'basket';
export type Cost = Partial<Record<Item, number>>;

export const ITEMS: Record<Item, { name: string; from: string }> = {
  stone: { name: '石', from: '足もとの石ころ、岩場' },
  twig: { name: '枝', from: '地面に落ちている' },
  vine: { name: 'つる', from: '草むら' },
  flake: { name: '石のかけら', from: '石を割って作る' },
  log: { name: '丸太', from: '石おので木を切る' },
  plank: { name: '板', from: '丸太から作る' },
  gear: { name: '木の歯車', from: '板から作る' },
  clay: { name: '粘土', from: '川岸の赤茶色の地面' },
  brick: { name: 'レンガ', from: '粘土を焼く' },
};
export const ITEM_IDS = Object.keys(ITEMS) as Item[];
export const TOOLS: Record<Tool, { name: string }> = { axe: { name: '石おの' }, hammer: { name: '石づち' }, basket: { name: '背負いかご' } };

// 地面
export const T = { grass: 0, water: 1, shallow: 2, sand: 3, clay: 4, rock: 5 } as const;

// 地面にある物。番号は地図の中で使う
export interface ObjDef { name: string; hits: number; give: Cost; tool?: Tool; regrow: number; solid?: boolean; need?: string }
export const O = { none: 0, pebble: 1, twig: 2, vine: 3, tree: 4, boulder: 5 } as const;
export const OBJS: Record<number, ObjDef> = {
  1: { name: '石ころ', hits: 1, give: { stone: 1 }, regrow: 900 },
  2: { name: '枝', hits: 1, give: { twig: 1 }, regrow: 900 },
  3: { name: '草むら', hits: 1, give: { vine: 1 }, regrow: 900 },
  4: { name: '木', hits: 4, give: { log: 3, twig: 1 }, tool: 'axe', regrow: 3000, solid: true, need: '素手では切れません。石おのが必要です' },
  5: { name: '大きな岩', hits: 3, give: { stone: 4 }, tool: 'hammer', regrow: 1800, solid: true, need: '素手では割れません。石づちが必要です' },
};
export const BAG = 20, BAG_BASKET = 50;

export interface Recipe { name: string; cost: Cost; item?: Item; n?: number; tool?: Tool; note: string }
export const RECIPES: Record<string, Recipe> = {
  flake: { name: '石のかけら', cost: { stone: 1 }, item: 'flake', n: 1, note: '石どうしをぶつけて割る' },
  axe: { name: '石おの', cost: { flake: 2, twig: 2, vine: 2 }, tool: 'axe', note: '木を切れるようになる' },
  hammer: { name: '石づち', cost: { stone: 4, twig: 2, vine: 2 }, tool: 'hammer', note: '岩場の大きな岩を割れるようになる' },
  basket: { name: '背負いかご', cost: { vine: 10, twig: 6 }, tool: 'basket', note: '1種類につき50個まで持てるようになる' },
  plank: { name: '板', cost: { log: 1 }, item: 'plank', n: 2, note: '丸太を割って平らにする' },
  gear: { name: '木の歯車', cost: { plank: 2 }, item: 'gear', n: 1, note: '力を伝える部品' },
};

export type Kind = 'burner' | 'store' | 'source' | 'shaft' | 'maker' | 'belt' | 'bridge' | 'site';
export interface BuildDef {
  name: string; kind: Kind; w: number; h: number; cost: Cost; note: string;
  on?: 'water' | 'rock' | 'clay'; // 置ける地面。書かなければ陸のどこでも
  power?: number;  // source が出す力、maker が使う力
  item?: Item;     // maker が作る物
  time?: number;   // 1個にかかる時間
  capIn?: number; capOut?: number; cap?: number; fuelCap?: number;
  needs?: Cost;    // site に運び込む材料
  walk?: boolean;
  batch?: number; // burner が一度に焼く数
  up?: { cost: Cost; set: Partial<BuildDef>; note: string }[]; // 強化。レベル2、レベル3の順
}
export const FUEL: Partial<Record<Item, number>> = { twig: 1, log: 5 };
export const BAKE: { from: Item; to: Item } = { from: 'clay', to: 'brick' };

export const BUILDS: Record<string, BuildDef> = {
  fire: { name: 'たき火', kind: 'burner', w: 1, h: 1, cost: { stone: 4, twig: 4 }, time: 70, capIn: 2, capOut: 2, fuelCap: 4, note: '粘土を焼ける。一度に2つまで' },
  kiln: { name: 'かまど', kind: 'burner', w: 2, h: 2, cost: { stone: 10, clay: 8, brick: 4 }, time: 30, capIn: 30, capOut: 60, fuelCap: 60, batch: 1, up: [{ cost: { stone: 80, brick: 24 }, set: { time: 15, capIn: 200, capOut: 200, fuelCap: 400 }, note: '焼く速さが2倍' }, { cost: { stone: 600, brick: 100, gear: 10 }, set: { time: 15, batch: 2, capIn: 1000, capOut: 1000, fuelCap: 2000 }, note: '焼く速さが4倍' }],
    note: '燃料と粘土を入れておけば、勝手に焼き続ける' },
  store: { name: '倉庫', kind: 'store', w: 2, h: 2, cost: { log: 8, brick: 6 }, cap: 5000, up: [{ cost: { stone: 150, plank: 20, brick: 16 }, set: { cap: 50000 }, note: '1種類につき5万個まで' }, { cost: { stone: 1500, plank: 60, gear: 16, brick: 60 }, set: { cap: 600000 }, note: '1種類につき60万個まで' }],
    note: '1種類につき5,000個までしまえる。中の材料は、作る時と建てる時に使える' },
  wheel: { name: '水車', kind: 'source', w: 2, h: 2, on: 'water', power: 2, cost: { plank: 10, log: 4, gear: 2 }, up: [{ cost: { stone: 40, plank: 16, gear: 4 }, set: { power: 4 }, note: '機械4台分の力' }, { cost: { stone: 400, plank: 50, gear: 16 }, set: { power: 8 }, note: '機械8台分の力' }],
    note: '川岸の水の上に置く。機械2台分の力を出す' },
  crusher: { name: '石割り機', kind: 'maker', w: 2, h: 2, on: 'rock', power: 1, item: 'stone', time: 20, capOut: 10, cost: { plank: 6, gear: 2, brick: 6 }, up: [{ cost: { stone: 60, plank: 8, gear: 3, brick: 8 }, set: { time: 10, capOut: 40 }, note: '割る速さが2倍' }, { cost: { stone: 500, plank: 24, gear: 10, brick: 30 }, set: { time: 5, capOut: 160 }, note: '割る速さが4倍' }],
    note: '岩場に置く。力が届くと、石を割り続ける' },
  shaft: { name: '木の軸', kind: 'shaft', w: 1, h: 1, walk: true, cost: { plank: 1 }, note: '水車の力を機械に伝える。なぞって引く' },
  belt: { name: '木のベルト', kind: 'belt', w: 1, h: 1, walk: true, cost: { plank: 1 }, time: 5, up: [{ cost: { stone: 5, plank: 1 }, set: { time: 2 }, note: '運ぶ速さが2倍' }, { cost: { stone: 30, gear: 1 }, set: { time: 1 }, note: '運ぶ速さが3倍' }],
    note: '物をのせて運ぶ。なぞって引く' },
  digger: { name: '粘土ほり機', kind: 'maker', w: 2, h: 2, on: 'clay', power: 1, item: 'clay', time: 30, capOut: 10, cost: { plank: 6, gear: 2, brick: 4 }, up: [{ cost: { stone: 60, plank: 8, gear: 3, brick: 8 }, set: { time: 15, capOut: 40 }, note: '掘る速さが2倍' }, { cost: { stone: 500, plank: 24, gear: 10, brick: 30 }, set: { time: 7.5, capOut: 160 }, note: '掘る速さが4倍' }],
    note: '粘土の地面に置く。力が届くと、粘土を掘り続ける' },
  bridge: { name: '木の橋', kind: 'bridge', w: 1, h: 1, on: 'water', walk: true, cost: { log: 1 }, note: '川の上を歩けるようになる。なぞって引く' },
  bigwheel: { name: '大水車', kind: 'site', w: 3, h: 3, on: 'water', power: 10, cost: { log: 4 }, needs: { stone: 200, plank: 40, brick: 40, gear: 10 }, up: [{ cost: { stone: 1000, plank: 80, gear: 30, brick: 80 }, set: { power: 20 }, note: '機械20台分の力' }, { cost: { stone: 6000, plank: 200, gear: 80, brick: 250 }, set: { power: 40 }, note: '機械40台分の力' }],
    note: '材料をみんなで運び込んで完成させる。機械10台分の力を出す' },
};
// レベルごとの数字を先に作っておく
const EFF: Record<string, BuildDef[]> = {};
for (const [k, d] of Object.entries(BUILDS)) { EFF[k] = [d]; for (const u of d.up || []) EFF[k].push({ ...EFF[k][EFF[k].length - 1], ...u.set }); }
export const defOf = (m: { b: string; lv?: number }): BuildDef => EFF[m.b][(m.lv || 1) - 1] || EFF[m.b][EFF[m.b].length - 1];
export const LINE = new Set(['shaft', 'belt', 'bridge']); // なぞって引く物

export type Mark = { obj: number } | { terr: number } | { build: string };
export interface Goal {
  id: string; problem: string; todo: string; hint: string;
  count: { s: string; n: number };     // 世界の記録 stats[s] が n に届いたら達成
  make?: string; build?: string;       // 目標の帯に材料を並べる物
  unlock?: string[];                   // この目標が始まった時に使えるようになる物
  mark?: Mark; got: string;
}
// 困りごと → 技術で解く → 次の困りごと
export const GOALS: Goal[] = [
  { id: 'stone', problem: '何も持っていない。使えるのは両手だけ。', todo: '石ころを3つ拾う', hint: '地面をなぞると歩き、石ころを触ると拾います。', count: { s: 'got.stone', n: 3 }, mark: { obj: 1 }, got: '石を手に入れた' },
  { id: 'axe', problem: '大きな木は、素手では切れない。', todo: '石おのを作る', hint: '石は「作る」で割って、かけらにします。枝とつるは地面で集めます。', count: { s: 'made.axe', n: 1 }, make: 'axe', unlock: ['flake', 'axe'], got: '木を切れるようになった' },
  { id: 'log', problem: '枝だけでは、大きな物を作れない。', todo: '木を切って、丸太を6本集める', hint: '木を触ると切ります。押し続けると、近くの木も続けて切ります。', count: { s: 'got.log', n: 6 }, mark: { obj: 4 }, got: '丸太がそろった' },
  { id: 'fire', problem: '川岸の粘土は、ぬれるとくずれてしまう。', todo: 'たき火を置く', hint: '「建てる」で選び、置く場所を触って「決定」を押します。', count: { s: 'built.fire', n: 1 }, build: 'fire', unlock: ['fire'], got: '火を手に入れた' },
  { id: 'brick', problem: '火で焼けば、粘土は水に負けなくなるはず。', todo: 'たき火で粘土を焼き、レンガを4つ作る', hint: '川岸の赤茶色の地面で粘土を集め、たき火を触って粘土と枝を入れます。', count: { s: 'got.brick', n: 4 }, mark: { terr: 4 }, got: '水に強いレンガができた' },
  { id: 'kiln', problem: 'たき火は2つずつしか焼けず、そばを離れられない。', todo: 'かまどを作る', hint: 'かまどは燃料を入れておけば、離れていても焼き続けます。', count: { s: 'built.kiln', n: 1 }, build: 'kiln', unlock: ['kiln', 'basket'], got: '離れていても焼けるようになった' },
  { id: 'store', problem: '持ち物がすぐいっぱいになる。', todo: '倉庫を作る', hint: 'かまどでレンガを焼きながら、丸太を集めます。', count: { s: 'built.store', n: 1 }, build: 'store', unlock: ['store'], got: '材料をためておけるようになった' },
  { id: 'rock', problem: '落ちている石ころだけでは、もう足りない。', todo: '石づちを作り、岩場で石を16個割る', hint: '石づちを作ったら、灰色の岩場にある大きな岩を触ります。', count: { s: 'mined.stone', n: 16 }, make: 'hammer', unlock: ['hammer'], mark: { obj: 5 }, got: '石をたくさん取れるようになった' },
  { id: 'wheel', problem: '割っても割っても石が足りない。手も疲れた。でも、川はずっと流れている。', todo: '川に水車を置く', hint: '丸太から板を、板から歯車を作ります。水車は岩場の近くの川岸がおすすめです。', count: { s: 'built.wheel', n: 1 }, build: 'wheel', unlock: ['plank', 'gear', 'wheel'], got: '川の力を手に入れた' },
  { id: 'crusher', problem: '水車は回っているのに、まだ誰の役にも立っていない。', todo: '岩場に石割り機を置く', hint: '石割り機は灰色の岩場にだけ置けます。', count: { s: 'built.crusher', n: 1 }, build: 'crusher', unlock: ['crusher'], got: '石を割る機械ができた' },
  { id: 'shaft', problem: '水車の力が、石割り機まで届いていない。', todo: '木の軸で、水車と石割り機をつなぐ', hint: '「建てる」で木の軸を選び、水車から石割り機までなぞります。', count: { s: 'auto.stone', n: 1 }, build: 'shaft', unlock: ['shaft'], got: '機械が石を割り始めた' },
  { id: 'belt', problem: '石割り機の中に石がたまると、止まってしまう。', todo: 'ベルトで倉庫へ、石を10個運ぶ', hint: '石割り機から倉庫までなぞります。倉庫が遠ければ、近くにもう1つ建てます。', count: { s: 'stored.stone', n: 10 }, build: 'belt', unlock: ['belt'], got: '手を離しても、石が増えていく！' },
  { id: 'big', problem: '機械を増やしたいのに、水車の力が足りない。', todo: '大水車を完成させる', hint: '川に土台を置き、材料を運び込みます。装置を触ると、強化もできるようになりました。', count: { s: 'done.bigwheel', n: 1 }, build: 'bigwheel', unlock: ['digger', 'bridge', 'bigwheel', 'upgrade'], got: '大水車が回り始めた！' },
  // ここから下は後から足した目標。前のセーブの続きから始まるように、順番は変えずに後ろへ足す
  { id: 'up', problem: '材料はたまるのに、機械はまだゆっくり。', todo: '装置を1つ強化する', hint: '石割り機や倉庫を触って「強化する」を押します。', count: { s: 'up.any', n: 1 }, got: '装置が強くなった' },
  { id: 'upstore', problem: '機械が速くなると、倉庫がすぐいっぱいになる。', todo: '倉庫をレベル2にする', hint: '倉庫を触って「強化する」を押します。1種類につき5万個まで入ります。', count: { s: 'up.store', n: 1 }, got: '留守の間の分も、しまえるようになった' },
  { id: 'lv3', problem: 'もっと速く、もっとたくさん作りたい。', todo: 'レベル3の装置を3つ作る', hint: '機械を速くしたら、ベルトも触って強化すると、運ぶ所でつまりません。', count: { s: 'up.lv3', n: 3 }, got: '大きな工場になった！' },
];
