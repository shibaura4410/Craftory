// 材料、道具、機械、目標の一覧。後の時代はここに足す。計算の仕組みは sim.ts にある。
export type Item = 'stone' | 'twig' | 'vine' | 'flake' | 'log' | 'plank' | 'gear' | 'clay' | 'brick' | 'charcoal' | 'cuore' | 'tinore' | 'copper' | 'bronze' | 'ironore' | 'iron' | 'coal' | 'pipe' | 'part';
export type Tool = 'axe' | 'hammer' | 'basket' | 'pick' | 'cart';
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
  charcoal: { name: '木炭', from: '丸太を炭焼きがまで焼く' },
  cuore: { name: '銅鉱石', from: '緑色の岩場' },
  tinore: { name: 'すず鉱石', from: '白い岩場' },
  copper: { name: '銅', from: '銅鉱石をとかす' },
  bronze: { name: '青銅', from: '銅とすずをとかして混ぜる' },
  ironore: { name: '鉄鉱石', from: '赤い岩場' },
  iron: { name: '鉄', from: '鉄鉱石をとかす' },
  coal: { name: '石炭', from: '黒い岩場' },
  pipe: { name: 'パイプ', from: '鉄から作る' },
  part: { name: '機械の部品', from: '鉄と青銅から作る' },
};
export const ITEM_IDS = Object.keys(ITEMS) as Item[];
export const TOOLS: Record<Tool, { name: string }> = { axe: { name: '石おの' }, hammer: { name: '石づち' }, basket: { name: '背負いかご' }, pick: { name: '青銅のつるはし' }, cart: { name: '手おし車' } };

// 地面
export const T = { grass: 0, water: 1, shallow: 2, sand: 3, clay: 4, rock: 5, copper: 6, tin: 7, iron: 8, coal: 9 } as const;

export const ORE: Record<number, Item> = { 6: 'cuore', 7: 'tinore', 8: 'ironore', 9: 'coal' }; // 鉱石の地面で、ほり機が掘る物

// 地面にある物。番号は地図の中で使う
export interface ObjDef { name: string; hits: number; give: Cost; tool?: Tool; regrow: number; solid?: boolean; need?: string }
export const O = { none: 0, pebble: 1, twig: 2, vine: 3, tree: 4, boulder: 5, copper: 6, tin: 7, iron: 8, coal: 9 } as const;
export const OBJS: Record<number, ObjDef> = {
  1: { name: '石ころ', hits: 1, give: { stone: 1 }, regrow: 900 },
  2: { name: '枝', hits: 1, give: { twig: 1 }, regrow: 900 },
  3: { name: '草むら', hits: 1, give: { vine: 1 }, regrow: 900 },
  4: { name: '木', hits: 4, give: { log: 3, twig: 1 }, tool: 'axe', regrow: 3000, solid: true, need: '素手では切れません。石おのが必要です' },
  5: { name: '大きな岩', hits: 3, give: { stone: 4 }, tool: 'hammer', regrow: 1800, solid: true, need: '素手では割れません。石づちが必要です' },
  6: { name: '銅の岩', hits: 3, give: { cuore: 2 }, tool: 'hammer', regrow: 1800, solid: true, need: '素手では割れません。石づちが必要です' },
  7: { name: 'すずの岩', hits: 3, give: { tinore: 2 }, tool: 'hammer', regrow: 1800, solid: true, need: '素手では割れません。石づちが必要です' },
  8: { name: '鉄の岩', hits: 3, give: { ironore: 2 }, tool: 'pick', regrow: 1800, solid: true, need: '石づちでは割れません。青銅のつるはしが必要です' },
  9: { name: '石炭の岩', hits: 3, give: { coal: 3 }, tool: 'pick', regrow: 1800, solid: true, need: '石づちでは割れません。青銅のつるはしが必要です' },
};
export const BAG = 20, BAG_BASKET = 50, BAG_CART = 300;

export interface Recipe { name: string; cost: Cost; item?: Item; n?: number; tool?: Tool; note: string }
export const RECIPES: Record<string, Recipe> = {
  flake: { name: '石のかけら', cost: { stone: 1 }, item: 'flake', n: 1, note: '石どうしをぶつけて割る' },
  axe: { name: '石おの', cost: { flake: 2, twig: 2, vine: 2 }, tool: 'axe', note: '木を切れるようになる' },
  hammer: { name: '石づち', cost: { stone: 4, twig: 2, vine: 2 }, tool: 'hammer', note: '岩場の大きな岩を割れるようになる' },
  basket: { name: '背負いかご', cost: { vine: 10, twig: 6 }, tool: 'basket', note: '1種類につき50個まで持てるようになる' },
  plank: { name: '板', cost: { log: 1 }, item: 'plank', n: 2, note: '丸太を割って平らにする' },
  gear: { name: '木の歯車', cost: { plank: 2 }, item: 'gear', n: 1, note: '力を伝える部品' },
  pick: { name: '青銅のつるはし', cost: { bronze: 8, plank: 4 }, tool: 'pick', note: '鉄の岩を割れて、どの岩も1回で割れるようになる' },
  part: { name: '機械の部品', cost: { iron: 2, bronze: 1 }, item: 'part', n: 2, note: '強い力に耐える、金属の歯車と軸' },
  pipe: { name: 'パイプ', cost: { iron: 1 }, item: 'pipe', n: 2, note: '水を通す。蒸気機関に水を届ける' },
  cart: { name: '手おし車', cost: { bronze: 6, plank: 30, gear: 8 }, tool: 'cart', note: '1種類につき300個まで持てるようになる' },
};

export type Kind = 'burner' | 'store' | 'source' | 'shaft' | 'maker' | 'belt' | 'bridge' | 'site' | 'smelt' | 'bellows' | 'steam' | 'pipe' | 'rail' | 'station' | 'split' | 'sort' | 'under' | 'outlet';
export interface BuildDef {
  name: string; kind: Kind; w: number; h: number; cost: Cost; note: string;
  on?: 'water' | 'rock' | 'clay' | 'ore' | 'wood'; // 置ける地面。書かなければ陸のどこでも
  power?: number;  // source が出す力、maker が使う力
  item?: Item;     // maker が作る物
  time?: number;   // 1個にかかる時間
  capIn?: number; capOut?: number; cap?: number; fuelCap?: number;
  needs?: Cost;    // site に運び込む材料
  walk?: boolean;
  batch?: number; // burner が一度に焼く数
  from?: Item; to?: Item; self?: boolean; // burner が焼く物とできる物。self は燃料がいらない
  melts?: string[]; speed?: number;       // smelt がとかせる物と、速さの倍率
  into?: string;                          // site が完成した時に変わる建物
  deep?: boolean;                         // 動いているポンプの近くでだけ掘れる
  reach?: number;                         // 地下ベルトがくぐれるマスの数
  hide?: boolean;                         // 「建てる」には出さない
  up?: { cost: Cost; set: Partial<BuildDef>; note: string }[]; // 強化。レベル2、レベル3の順
}
export const FUEL: Partial<Record<Item, number>> = { twig: 1, log: 5, charcoal: 10, coal: 20 };
export const DRY = 9, WET = 3; // ポンプが水をぬける広さと、1台で水を送れる蒸気機関の数
export const AIR_MAX = 600, AIR_PUMP = 50; // 炉に送った風。手で1回押すと5秒ぶん

// 炉でとかす物
export interface Melt { name: string; cost: Cost; to: Item; n: number; time: number; lv?: number }
export const MELTS: Record<string, Melt> = {
  copper: { name: '銅', cost: { cuore: 2, charcoal: 1 }, to: 'copper', n: 2, time: 60 },
  bronze: { name: '青銅', cost: { copper: 3, tinore: 1, charcoal: 1 }, to: 'bronze', n: 4, time: 80 },
  iron: { name: '鉄', cost: { ironore: 2, charcoal: 2 }, to: 'iron', n: 2, time: 80, lv: 2 },
  ironc: { name: '鉄（石炭で）', cost: { ironore: 2, coal: 2 }, to: 'iron', n: 2, time: 80, lv: 2 },
  part: { name: '機械の部品', cost: { iron: 2, bronze: 1 }, to: 'part', n: 2, time: 40 },
  pipe: { name: 'パイプ', cost: { iron: 1 }, to: 'pipe', n: 2, time: 30 },
};
export const BAKE: { from: Item; to: Item } = { from: 'clay', to: 'brick' };

// ベルトの仲間の強化は、どれも同じ費用にする。ベルトから分岐などへ置きかえても、強化の分が増えも減りもしない
const BELT_UP = (a: Partial<BuildDef> = {}, b: Partial<BuildDef> = {}, x = '', y = ''): BuildDef['up'] => [{ cost: { stone: 5, plank: 1 }, set: { time: 2, ...a }, note: '運ぶ速さが2倍' + x }, { cost: { stone: 30, gear: 1 }, set: { time: 1, ...b }, note: '運ぶ速さが3倍' + y }];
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
  belt: { name: '木のベルト', kind: 'belt', w: 1, h: 1, walk: true, cost: { plank: 1 }, time: 5, up: BELT_UP(),
    note: '物をのせて運ぶ。なぞって引く' },
  split: { name: '分岐', kind: 'split', w: 1, h: 1, walk: true, cost: { plank: 3, gear: 1 }, time: 5, up: BELT_UP(),
    note: 'ベルトの途中に置く。来た物を、つながった先へ1つずつ順番に分ける。詰まった先は飛ばす' },
  under: { name: '地下ベルト', kind: 'under', w: 1, h: 1, walk: true, cost: { plank: 3, stone: 4 }, time: 5, reach: 3, up: BELT_UP({ reach: 7 }, { reach: 15 }, '、7マスくぐれる', '、15マスくぐれる'),
    note: '入り口から出口までなぞる。間にあるベルトや建物、川の下をくぐる' },
  digger: { name: '粘土ほり機', kind: 'maker', w: 2, h: 2, on: 'clay', power: 1, item: 'clay', time: 30, capOut: 10, cost: { plank: 6, gear: 2, brick: 4 }, up: [{ cost: { stone: 60, plank: 8, gear: 3, brick: 8 }, set: { time: 15, capOut: 40 }, note: '掘る速さが2倍' }, { cost: { stone: 500, plank: 24, gear: 10, brick: 30 }, set: { time: 7.5, capOut: 160 }, note: '掘る速さが4倍' }],
    note: '粘土の地面に置く。力が届くと、粘土を掘り続ける' },
  bridge: { name: '木の橋', kind: 'bridge', w: 1, h: 1, on: 'water', walk: true, cost: { log: 1 }, note: '川の上を歩けるようになる。なぞって引く' },
  bigwheel: { name: '大水車', kind: 'site', w: 3, h: 3, on: 'water', power: 10, cost: { log: 4 }, needs: { stone: 200, plank: 40, brick: 40, gear: 10 }, up: [{ cost: { stone: 1000, plank: 80, gear: 30, brick: 80 }, set: { power: 20 }, note: '機械20台分の力' }, { cost: { stone: 6000, plank: 200, gear: 80, brick: 250 }, set: { power: 40 }, note: '機械40台分の力' }],
    note: '材料をみんなで運び込んで完成させる。機械10台分の力を出す' },
};
Object.assign(BUILDS, {
  pit: { name: '炭焼きがま', kind: 'burner', w: 2, h: 2, cost: { stone: 60, clay: 20, brick: 20 }, from: 'log', to: 'charcoal', self: true, time: 30, capIn: 50, capOut: 50, up: [{ cost: { stone: 300, brick: 60, bronze: 6 }, set: { time: 15, capIn: 500, capOut: 500 }, note: '焼く速さが2倍' }, { cost: { stone: 1200, brick: 150, iron: 12 }, set: { time: 15, batch: 2, capIn: 3000, capOut: 3000 }, note: '焼く速さが4倍' }],
    note: '丸太を入れると、燃料なしで木炭になる' },
  furnace: { name: '炉', kind: 'smelt', w: 2, h: 2, cost: { stone: 100, brick: 40, clay: 20 }, melts: ['copper', 'bronze', 'iron'], speed: 1, capIn: 60, capOut: 40, up: [{ cost: { stone: 300, brick: 60, bronze: 20 }, set: { speed: 2, capIn: 600, capOut: 400 }, note: 'とかす速さが2倍になり、鉄もとかせる' }, { cost: { stone: 1200, brick: 150, iron: 24 }, set: { speed: 4, capIn: 4000, capOut: 3000 }, note: 'とかす速さが4倍' }],
    note: '木炭と風の力で、鉱石をとかす。風は、ふいごで送る' },
  sort: { name: '仕分け', kind: 'sort', w: 1, h: 1, walk: true, cost: { plank: 4, gear: 1, bronze: 1 }, time: 5, up: BELT_UP(),
    note: 'ベルトの途中に置く。選んだ素材だけを横へ出し、ほかはまっすぐ流す' },
  outlet: { name: '倉庫の出口', kind: 'outlet', w: 1, h: 1, walk: true, cost: { plank: 6, gear: 2, bronze: 2 }, time: 5, up: BELT_UP(),
    note: '倉庫にくっつけて置く。選んだ素材を、ベルトやとなりの機械へ出し続ける' },
  bellows: { name: '水車ふいご', kind: 'bellows', w: 2, h: 2, power: 1, cost: { plank: 20, gear: 6, copper: 4 }, note: '炉のとなりに置く。水車の力が届くと、風を送り続ける' },
  miner: { name: '鉱石ほり機', kind: 'maker', w: 2, h: 2, on: 'ore', power: 2, time: 30, capOut: 20, cost: { plank: 20, gear: 8, bronze: 8 }, up: [{ cost: { stone: 300, gear: 8, bronze: 12 }, set: { time: 15, capOut: 80 }, note: '掘る速さが2倍' }, { cost: { stone: 1200, gear: 20, iron: 12 }, set: { time: 7.5, capOut: 320 }, note: '掘る速さが4倍' }],
    note: '銅、すず、鉄の岩場に置く。力が届くと、その鉱石を掘り続ける' },
  logger: { name: '水車のこぎり', kind: 'maker', w: 2, h: 2, on: 'wood', power: 2, item: 'log', time: 30, capOut: 20, cost: { plank: 24, gear: 8, bronze: 8 }, up: [{ cost: { stone: 300, gear: 8, bronze: 12 }, set: { time: 15, capOut: 80 }, note: '切る速さが2倍' }, { cost: { stone: 1200, gear: 20, iron: 12 }, set: { time: 7.5, capOut: 320 }, note: '切る速さが4倍' }],
    note: '森の中に置く。力が届くと、丸太を切り出し続ける' },
  blast: { name: '大きな製鉄炉', kind: 'site', w: 3, h: 3, cost: { stone: 100 }, needs: { stone: 2000, brick: 200, bronze: 40, iron: 40 }, into: 'blaston', note: '材料をみんなで運び込んで完成させる。炉8台分の速さで鉄を作る' },
  blaston: { name: '大きな製鉄炉', kind: 'smelt', w: 3, h: 3, hide: true, power: 4, cost: { stone: 100 }, needs: { stone: 2000, brick: 200, bronze: 40, iron: 40 }, melts: ['iron', 'ironc'], speed: 8, capIn: 8000, capOut: 8000, note: '水車の力で風を送り、炉8台分の速さで鉄を作る' },
  // ---- 石炭と蒸気 ----
  pump: { name: '蒸気ポンプ', kind: 'steam', w: 2, h: 2, on: 'ore', time: 600, capIn: 100, cost: { iron: 16, part: 4, brick: 30 }, note: '岩場に置き、石炭で動く。まわりの地下の水をくみ上げ、蒸気機関3台分の水を送る' },
  engine: { name: '蒸気機関', kind: 'steam', w: 3, h: 2, power: 16, time: 200, capIn: 100, cost: { iron: 24, part: 8, copper: 8, brick: 30 }, up: [{ cost: { iron: 60, part: 20, copper: 20 }, set: { power: 32, capIn: 400 }, note: '機械32台分の力' }, { cost: { iron: 200, part: 60, copper: 50 }, set: { power: 64, capIn: 1000 }, note: '機械64台分の力' }],
    note: '川がなくても、石炭と水で機械16台分の力を出す。木の軸で機械につなぐ' },
  pipe: { name: 'パイプ', kind: 'pipe', w: 1, h: 1, walk: true, cost: { pipe: 1 }, note: 'ポンプの水を蒸気機関に届ける。なぞって引く' },
  deep: { name: '採掘機', kind: 'maker', w: 3, h: 3, on: 'ore', deep: true, power: 6, time: 4, capOut: 100, cost: { iron: 30, part: 12, plank: 20 }, up: [{ cost: { iron: 80, part: 30, stone: 500 }, set: { time: 2, capOut: 400 }, note: '掘る速さが2倍' }, { cost: { iron: 240, part: 80, stone: 2000 }, set: { time: 1, capOut: 1600 }, note: '掘る速さが4倍' }],
    note: '動いているポンプの近くの岩場に置く。鉱石ほり機の7倍の速さで、深い所から掘る' },
  station: { name: '駅', kind: 'station', w: 2, h: 2, cost: { iron: 8, part: 2, plank: 16 }, cap: 200, speed: 6, batch: 4, capIn: 2000, capOut: 2000, up: [{ cost: { iron: 40, part: 12, plank: 40 }, set: { cap: 600, speed: 10, batch: 10, capIn: 6000, capOut: 6000 }, note: '1回に600個、速さは約2倍' }, { cost: { iron: 160, part: 40, plank: 120 }, set: { cap: 2000, speed: 16, batch: 24, capIn: 20000, capOut: 20000 }, note: '1回に2,000個、速さは約3倍' }],
    note: '線路でつなぐと、機関車が積む駅から降ろす駅へ運ぶ' },
  rail: { name: '線路', kind: 'rail', w: 1, h: 1, walk: true, cost: { iron: 1, plank: 1 }, note: '駅と駅をつなぐ。川の上にも引ける。なぞって引く' },
  works: { name: '蒸気の工場', kind: 'site', w: 4, h: 4, cost: { stone: 200 }, needs: { stone: 3000, brick: 200, iron: 100, pipe: 40, part: 40 }, into: 'workson', note: '材料をみんなで運び込んで完成させる。部品とパイプを自動で作る' },
  workson: { name: '蒸気の工場', kind: 'smelt', w: 4, h: 4, hide: true, power: 12, cost: { stone: 200 }, needs: { stone: 3000, brick: 200, iron: 100, pipe: 40, part: 40 }, melts: ['part', 'pipe'], speed: 8, capIn: 8000, capOut: 8000, note: '蒸気の力で、部品とパイプを作り続ける' },
} as Record<string, BuildDef>);
// レベルごとの数字を先に作っておく
const EFF: Record<string, BuildDef[]> = {};
for (const [k, d] of Object.entries(BUILDS)) { EFF[k] = [d]; for (const u of d.up || []) EFF[k].push({ ...EFF[k][EFF[k].length - 1], ...u.set }); }
export const defOf = (m: { b: string; lv?: number }): BuildDef => EFF[m.b][(m.lv || 1) - 1] || EFF[m.b][EFF[m.b].length - 1];
export const BELTS = new Set(['belt', 'split', 'under', 'sort', 'outlet']); // 物をのせて運ぶ部品
export const LINE = new Set(['under', 'shaft', 'belt', 'bridge', 'pipe', 'rail']); // なぞって引く物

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
  { id: 'big', problem: '機械を増やしたいのに、水車の力が足りない。', todo: '大水車を完成させる', hint: '川に土台を置き、材料を運び込みます。装置を触ると、強化もできるようになりました。', count: { s: 'done.bigwheel', n: 1 }, build: 'bigwheel', unlock: ['digger', 'bridge', 'bigwheel', 'upgrade', 'split', 'under'], got: '大水車が回り始めた！' },
  // ここから下は後から足した目標。前のセーブの続きから始まるように、順番は変えずに後ろへ足す
  { id: 'up', problem: '材料はたまるのに、機械はまだゆっくり。', todo: '装置を1つ強化する', hint: '石割り機や倉庫を触って「強化する」を押します。', count: { s: 'up.any', n: 1 }, got: '装置が強くなった' },
  { id: 'upstore', problem: '機械が速くなると、倉庫がすぐいっぱいになる。', todo: '倉庫をレベル2にする', hint: '倉庫を触って「強化する」を押します。1種類につき5万個まで入ります。', count: { s: 'up.store', n: 1 }, got: '留守の間の分も、しまえるようになった' },
  { id: 'lv3', problem: 'もっと速く、もっとたくさん作りたい。', todo: 'レベル3の装置を3つ作る', hint: '機械を速くしたら、ベルトも触って強化すると、運ぶ所でつまりません。', count: { s: 'up.lv3', n: 3 }, got: '大きな工場になった！' },
  { id: 'cuore', problem: '木と石の機械は、これ以上強くならない。', todo: '緑色の岩から、銅鉱石を10個集める', hint: '世界が広がりました。右上の「地図」に、鉱石の場所が出ています。', count: { s: 'got.cuore', n: 10 }, mark: { obj: 6 }, got: '緑色の石を手に入れた' },
  { id: 'charcoal', problem: 'まきの火では、この石はとけない。', todo: '炭焼きがまを作り、木炭を8個焼く', hint: '丸太をむし焼きにした木炭は、まきよりずっと熱く燃えます。', count: { s: 'got.charcoal', n: 8 }, build: 'pit', unlock: ['pit'], got: 'もっと熱い火を手に入れた' },
  { id: 'copper', problem: '木炭の火でも、まだ少し足りない。風を送れば……。', todo: '炉を作り、銅を6個とかす', hint: '炉に銅鉱石と木炭を入れ、「ふいごを押す」で風を送ります。', count: { s: 'got.copper', n: 6 }, build: 'furnace', unlock: ['furnace'], got: '初めての金属、銅ができた！' },
  { id: 'tinore', problem: '銅の道具は、やわらかくてすぐ曲がる。', todo: '白い岩から、すず鉱石を6個集める', hint: '白い岩場は、大きな川の向こうにあります。浅瀬か橋で渡れます。', count: { s: 'got.tinore', n: 6 }, mark: { obj: 7 }, got: 'まぜる金属が見つかった' },
  { id: 'bronze', problem: '銅にすずを少し混ぜると、かたくなるらしい。', todo: '炉で青銅を12個作る', hint: '炉を触って「青銅」を選び、銅、すず鉱石、木炭を入れます。', count: { s: 'got.bronze', n: 12 }, got: 'かたくて曲がらない、青銅ができた！' },
  { id: 'bellows', problem: 'ふいごを押し続けて、腕が動かない。でも、川は休まず流れている。', todo: '炉のとなりに水車ふいごを置き、水車の力を届ける', hint: '炉にくっつけて置き、水車から木の軸でつなぎます。', count: { s: 'auto.air', n: 300 }, build: 'bellows', unlock: ['bellows', 'sort', 'outlet'], got: '水車が、休まず風を送り始めた' },
  { id: 'pick', problem: '赤い岩は、石づちでは傷もつかない。', todo: '青銅のつるはしを作る', hint: '炉で作った青銅を使います。手おし車も作れるようになりました。', count: { s: 'made.pick', n: 1 }, make: 'pick', unlock: ['pick', 'cart'], got: 'どんな岩も割れるようになった' },
  { id: 'miner', problem: '鉱石を取りに行くたびに、工場から離れてしまう。', todo: '鉱石ほり機を置き、鉱石を20個掘る', hint: '鉱石の岩場に置き、近くの小川に水車を置いて、軸でつなぎます。', count: { s: 'auto.ore', n: 20 }, build: 'miner', unlock: ['miner'], got: '機械が鉱石を掘り始めた' },
  { id: 'logger', problem: '木炭を焼く丸太が、いくらあっても足りない。', todo: '水車のこぎりを置き、丸太を20本切る', hint: '木が多い森の中で、水車の力が届く所に置きます。', count: { s: 'auto.log', n: 20 }, build: 'logger', unlock: ['logger'], got: '木も機械が切ってくれるようになった' },
  { id: 'iron', problem: 'すずは少ししか取れず、青銅をたくさん作れない。', todo: '炉をレベル2に強化し、鉄を10個作る', hint: '赤い岩場の鉄鉱石は、強い炉でだけとけます。炉を触って強化し、「鉄」を選びます。', count: { s: 'got.iron', n: 10 }, got: '鉄を手に入れた！' },
  { id: 'blast', problem: '小さな炉では、鉄が少しずつしかできない。', todo: '大きな製鉄炉を完成させる', hint: '土台を置き、材料を運び込みます。機械を強化しながら集めましょう。', count: { s: 'done.blast', n: 1 }, build: 'blast', unlock: ['blast'], got: '大きな製鉄炉に火が入った！' },
  { id: 'coal', problem: '製鉄炉が木炭をどんどん食べて、森の木が追いつかない。', todo: '黒い岩から、石炭を20個集める', hint: '「地図」に、黒い岩場が出ています。石炭は、大きな製鉄炉で木炭のかわりに使えます。', count: { s: 'got.coal', n: 20 }, mark: { obj: 9 }, got: '木よりずっと長く燃える石を見つけた' },
  { id: 'part', problem: '木の歯車は、強い力をかけると割れてしまう。', todo: '機械の部品を10個作る', hint: '鉄と青銅から作ります。このあとの機械は、どれもこの部品で動きます。', count: { s: 'got.part', n: 10 }, make: 'part', unlock: ['part'], got: '金属の部品を作れるようになった' },
  { id: 'pump', problem: '地面の下には、まだたくさんの石炭がある。でも、掘ると水がわいてくる。', todo: '黒い岩場に蒸気ポンプを置き、石炭を入れて動かす', hint: '石炭で湯をわかし、蒸気の力で地下の水をくみ上げます。', count: { s: 'auto.water', n: 100 }, build: 'pump', unlock: ['pump'], got: '地下の水をくみ出せるようになった' },
  { id: 'engine', problem: '川から遠い岩場には、水車の力が届かない。', todo: 'ポンプの近くに蒸気機関を置き、水と石炭を届けて動かす', hint: 'ポンプにくっつけると、水が届き、石炭も分け合います。離れている時は、パイプでつなぎます。', count: { s: 'auto.steam', n: 100 }, build: 'engine', unlock: ['engine', 'pipe'], got: 'どこでも使える力を手に入れた！' },
  { id: 'deep', problem: '鉱石ほり機では、浅い所しか掘れない。', todo: '採掘機を置き、深い所から100個掘る', hint: '蒸気機関から木の軸でつなぎます。石炭の岩場でポンプや蒸気機関にくっつけると、掘った石炭がそのまま入ります。', count: { s: 'auto.deep', n: 100 }, build: 'deep', unlock: ['deep'], got: '深い所から、どんどん掘れるようになった' },
  { id: 'rail', problem: '石炭は山ほど掘れるのに、工場まで運ぶのが間に合わない。', todo: '駅を2つ置いて線路でつなぎ、100個運ぶ', hint: '1つ目が積む駅、2つ目が降ろす駅です。線路がつながると、機関車が走り出します。', count: { s: 'rail.moved', n: 100 }, build: 'station', unlock: ['station', 'rail'], got: '機関車が走り出した！' },
  { id: 'works', problem: '部品もパイプも、手で作っていては追いつかない。', todo: '蒸気の工場を完成させる', hint: '土台を置き、材料を運び込みます。採掘機と製鉄炉を鉄道でつなぐと、早く集まります。', count: { s: 'done.works', n: 1 }, build: 'works', unlock: ['works'], got: '蒸気の工場が動き始めた！' },
];
