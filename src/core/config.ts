// 画面に出る名前はここだけで決める。セーブや通信の識別には使わない。
export const APP_NAME = 'Craftory';
// 識別用。名前を変えてもここは変えない。
export const KEY = 'g2d';
export const TPS = 10; // 世界は1秒に10回進む
export const AWAY_MAX_MS = 8 * 3600 * 1000; // 留守の間に進む上限
// 世界の計算の決まりを変えたら増やす。番号が違う人どうしは、同じ世界を一緒に進めない
export const RULES = 5;
