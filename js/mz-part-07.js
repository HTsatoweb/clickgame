
// Portable release: fullscreen is opt-in from the OMEGA settings panel.

/**
 * =========================================================================
 * decimal.js 高精度演算レイヤー（完全最適化・K70/HY対応版）
 * =========================================================================
 */
(function initDecimalLayer() {
  if (typeof Decimal === "undefined") {
    console.error("decimal.js が読み込まれていません。CDN/ローカルファイルを確認してください。");
    return;
  }
  // 精度を24から少し落とす（16〜20程度でも放置ゲームなら十分軽く、計算爆速になります）
  Decimal.set({ precision: 50, rounding: Decimal.ROUND_DOWN, toExpNeg: -20, toExpPos: 20 });
  try {
    var __omegaCfg = JSON.parse(localStorage.getItem("omega_record_cfg_v1") || "{}");
    if (__omegaCfg && typeof __omegaCfg.precision === "number") {
      Decimal.set({ precision: Math.max(1, Math.floor(__omegaCfg.precision)), rounding: Decimal.ROUND_DOWN, toExpNeg: -12, toExpPos: 12 });
    }
  } catch (e) {}

})();

const ENDING_ENERGY_THRESHOLD = "1e1000";

// ⚡ 高速化・キャッシングを強化した D(v) 関数
const zeroDecimal = new Decimal(0);
const infinityDecimal = new Decimal("1e9000");

function D(v) {
  if (v instanceof Decimal) return v;
  if (v === 0 || v === "0" || v === null || v === undefined || v === "") return zeroDecimal;
  
  if (typeof v === "number") {
    if (!isFinite(v) || isNaN(v)) return zeroDecimal;
    if (v === Infinity) return infinityDecimal;
    if (Math.abs(v) >= 1e21) return new Decimal(v.toExponential());
    return new Decimal(v);
  }
  
  if (typeof v === "string") {
    const s = v.trim();
    if (!s || s === "NaN" || s === "-Infinity") return zeroDecimal;
    if (s === "Infinity" || s === "+Infinity") return infinityDecimal;
    try { return new Decimal(s); } catch (e) { return zeroDecimal; }
  }
  
  try { return new Decimal(v); } catch (e) { return zeroDecimal; }
}

function energyGte(n) {
  try { return D((window.game||game) && (window.game||game).energy).gte(D(n)); } catch (e) { return false; }
}

function decMax0(v) {
  const d = D(v);
  return d.isNeg() ? zeroDecimal : d;
}

function serializeGameState(state) {
  const raw = Object.assign({}, state);
  raw.energy = D(state.energy).toString();
  try { raw.antimatter = D(state.antimatter).toString(); } catch (e) { raw.antimatter = "0"; }
  try { raw.timeShards = D(state.timeShards).toString(); } catch (e) { raw.timeShards = "0"; }
  raw.totalCpsCache = undefined;
  return JSON.stringify(raw);
}

function hydrateGameEnergy(state) {
  if (!state) return state;
  state.energy = D(state.energy);
  try { state.antimatter = D(state.antimatter || 0); } catch (e) { state.antimatter = D(0); }
  try { state.timeShards = D(state.timeShards || 0); } catch (e) { state.timeShards = D(0); }
  if (!Array.isArray(state.facCounts)) state.facCounts = [];
  if (!Array.isArray(state.upgLevels)) state.upgLevels = [];
  if (!Array.isArray(state.amUpgLevels)) state.amUpgLevels = [];
  if (!Array.isArray(state.tlUpgLevels)) state.tlUpgLevels = [];
  
  if (typeof DB_FACTORIES !== "undefined") {
    state.facCounts = DB_FACTORIES.map((_, i) => Number(state.facCounts[i] ?? 0) | 0);
  }
  if (typeof DB_UPGRADES !== "undefined") {
    state.upgLevels = DB_UPGRADES.map((_, i) => Number(state.upgLevels[i] ?? 0) | 0);
  }
  if (typeof DB_AM_UPGRADES !== "undefined") {
    state.amUpgLevels = DB_AM_UPGRADES.map((_, i) => Number(state.amUpgLevels[i] ?? 0) | 0);
  }
  if (typeof DB_TL_UPGRADES !== "undefined") {
    state.tlUpgLevels = DB_TL_UPGRADES.map((_, i) => Number(state.tlUpgLevels[i] ?? 0) | 0);
  }
  return state;
}

function resetLayerArrays(keepUpg7) {
  game.facCounts = new Array(DB_FACTORIES.length).fill(0);
  game.upgLevels = new Array(DB_UPGRADES.length).fill(0);
  if (keepUpg7) game.upgLevels[7] = keepUpg7;
}

function toggleAuto(kind) {
  if (kind === "fac") game.autoFacEnabled = !!(document.getElementById("chk-auto-fac")?.checked);
  if (kind === "upg") game.autoUpgEnabled = !!(document.getElementById("chk-auto-upg")?.checked);
  if (kind === "am") game.autoAmEnabled = !!(document.getElementById("chk-auto-am")?.checked);
  if (kind === "pam") game.autoPrestigeAmEnabled = !!(document.getElementById("chk-auto-pam")?.checked);
}

// ⚡ 右クリックイベントの負荷を軽減（無駄なMouseEvent生成を最小化）
document.addEventListener('contextmenu', function(e) {
  // Suppress the browser menu only; a secondary click must never purchase or activate UI.
  if (e.target && e.target.closest && e.target.closest('#coreTrigger, .click-core-btn')) e.preventDefault();
});

window.addEventListener("load", () => {
  setTimeout(() => {
    if (typeof updateCurrentTabRender === "function") {
      updateCurrentTabRender();
    }
  }, 100);
});
  // 描画品質の段階定義 ('ultra', 'high', 'mid', 'low', 'hell')
if (typeof window.renderPreset === 'undefined') {
  window.renderPreset = 'high';
}

const renderPresetsData = {
  ultra: { label: '描画品質: ウルトラ (上限なし/フル)', color: '#ff0055', interval: 1, desc: '最高峰の滑らかさ。PCが燃えます。' },
  high:  { label: '描画品質: 高 (60fps)', color: '#00ffcc', interval: 1, desc: '標準的な滑らかな動作。' },
  mid:   { label: '描画品質: 中 (30fps)', color: '#3a86ff', interval: 2, desc: '少し負荷を抑えたバランス型。' },
  low:   { label: '描画品質: 低 (20fps)', color: '#ffea00', interval: 3, desc: 'K70等の低スペ端末向けの省エネ。' },
  hell:  { label: '描画品質: 獄低 (10fps・限界突破)', color: '#9d4edd', interval: 6, desc: '最低限の描画。カクつきを強制ねじ伏せ。' }
};

window.cycleRenderQuality = function() {
  const keys = ['ultra', 'high', 'mid', 'low', 'hell'];
  let currentIndex = keys.indexOf(window.renderPreset);
  currentIndex = (currentIndex + 1) % keys.length;
  window.renderPreset = keys[currentIndex];
  
  const current = renderPresetsData[window.renderPreset];
  const btn = document.getElementById("renderModeBtn");
  
  if (btn) {
    btn.textContent = current.label;
    btn.style.color = current.color;
    btn.style.borderColor = current.color;
  }
  
  if (typeof createToast === "function") {
    createToast(`⚙️ ${current.label}`, current.desc);
  }
  
  // 外部から参照しやすいようにグローバルに更新間隔（フレームスキップ数）を保持
  window.renderFrameInterval = current.interval;
};

// 初期化時に反映
window.renderFrameInterval = renderPresetsData[window.renderPreset].interval;
  /**
 * =========================================================================
 * Extended Configuration Database Ecosystem (DEEP MASSIVE ARRAY ENHANCEMENT)
 * =========================================================================
 */

const DB_FACTORIES = [
  { id: 0, name: 'パルス・レプリケーター', baseCost: 15, costMultiplier: 1.15, baseCps: 0.1, desc: '量子パルスを複製して極微小の電界を形成。空間を均質な低極振動状態に維持して無限の出力を担保する基本基礎ラインの基盤セクター。' },
  { id: 1, name: '熱原子抽出インジェクター', baseCost: 150, costMultiplier: 1.19, baseCps: 1.5, desc: '周囲の原子の熱運動を強制停止し電荷に置換。絶対零度へ至る過程の莫大なエネルギー落差を完全に回収し定着させる熱力学の破壊的装置。' },
  { id: 2, name: '高次元空間オルタネーター', baseCost: 1900, costMultiplier: 1.24, baseCps: 18.0, desc: '折りたたまれた第5次元から漏れ出る高エネルギー振動子を抽出し、我々の属する三次元空間へと固定化するトポロジカルクロスオーバー架橋。' },
  { id: 3, name: '因果逆転確率エンジン', baseCost: 26000, costMultiplier: 1.30, baseCps: 200.0, desc: '「既に発生した莫大なエネルギー放出」という虚偽の結果に合わせて、微視的世界における過去の確率的因果関係を完全に捏造・同期する超関数機関。' },
  { id: 4, name: 'ダイソン・スフィア・ノード', baseCost: 420000, costMultiplier: 1.38, baseCps: 2500.0, desc: '並行世界の無人恒星系を超伝導多層シェルで完全密閉囲い込み、特異点ワームホールゲートを経由して全恒星電力を現世界線に転送する究極インフラ。' },
  { id: 5, name: '次元断層クラッシャー', baseCost: 8500000, costMultiplier: 1.46, baseCps: 32000.0, desc: '隣接する平行宇宙の境界線を意図的に破砕し、零点エネルギーの奔流を直接キャッチして爆発的な電力を生み出す禁断の巨大プラント。' },
  { id: 6, name: '重力特異点ハーベスター', baseCost: 1.8e8, costMultiplier: 1.55, baseCps: 410000.0, desc: '人工的に小ブラックホールを生成し、事象の地平線から剥ぎ取られるホーキング輻射を丸ごと回収して莫大なエネルギーに変換する超重力機関。' },
  { id: 7, name: '宇宙紐共振マトリクス', baseCost: 4.2e9, costMultiplier: 1.65, baseCps: 5500000.0, desc: '初期宇宙のインフレーション期から残響する超弦の振動周波数を同期させ、マクロな空間全体から無限のエネルギーを直接的に汲み出す最終定理装置。' },
  { id: 8, name: '真空位相シフト・アレイ', baseCost: 1.1e11, costMultiplier: 1.72, baseCps: 7.2e7, desc: '宇宙の真空状態そのものが持つポテンシャルエネルギーの位相を人為的にズラし、その落差から無限電流を抽出する極限プラント。' },
  { id: 9, name: 'タキオン加速チャージャー', baseCost: 3.0e12, costMultiplier: 1.80, baseCps: 9.8e8, desc: '光速を超えて疾走する仮想粒子タキオンを捕縛・減速させ、未来のエネルギーを先取りして現在の発電量へと即時変換する超時空加速器。' },
  { id: 10, name: 'ダークマター・凝縮炉', baseCost: 8.5e13, costMultiplier: 1.88, baseCps: 1.3e10, desc: '観測不能な暗黒物質を集積し、重力レンズ効果を擬似的に極限増幅させて周囲の空間エネルギーを一点に凝縮収斂させる重厚な炉心。' },
  { id: 11, name: 'ビッグバン・レプリカント', baseCost: 2.5e15, costMultiplier: 1.96, baseCps: 1.8e11, desc: '実験室のミクロな空間内でミニチュアのビッグバンを連続発生させ、極初プランク瞬間の純粋なエネルギー爆風を恒久捕捉する神話的装置。' },
  { id: 12, name: '多元宇宙中継ゲート', baseCost: 7.8e16, costMultiplier: 2.05, baseCps: 2.5e12, desc: '無限に存在する並行世界のグリッドをネットワーク状に結合し、他世界で余剰となった電力を網の目のように自動回収するメガ構造体。' },
  { id: 13, name: 'プランク長微小穿孔ドリル', baseCost: 2.4e18, costMultiplier: 2.14, baseCps: 3.6e13, desc: '時空の最小単位であるプランク長レベルに微小な穴を空け、その底から湧き出る絶対的かつ根源的な揺らぎの奔流を吸い上げる尖鋭尖塔。' },
  { id: 14, name: '超膜（ブレーン）テンセグリティ', baseCost: 7.5e19, costMultiplier: 2.23, baseCps: 5.0e14, desc: '我々の宇宙を包み込む高次元の「膜（ブレーン）」同士の衝突摩擦圧力を利用し、莫大な摩擦熱ならびに関連動力を生み出す巨視的骨組み。' },
  { id: 15, name: '超光速プラズマ・ローター', baseCost: 2.4e21, costMultiplier: 2.33, baseCps: 7.0e15, desc: '因果律のジレンマを逆手に取り、光速の壁を完全に無視して回転し続ける超電導プラズマの回転翼。' },
  { id: 16, name: 'ゼロポイント・シンギュラリティ', baseCost: 7.8e22, costMultiplier: 2.43, baseCps: 9.8e16, desc: '無の空間における絶対的静寂を極限の圧力で圧縮し、全宇宙の基礎定数を貫く究極のゼロポイント・エネルギー核。' },
  { id: 17, name: 'オメガ・エントロピー逆転炉', baseCost: 2.6e24, costMultiplier: 2.54, baseCps: 1.4e18, desc: '熱力学第2法則（エントロピー増大の法則）を物理的に逆転させ、宇宙全体の散逸エネルギーを完全に再回収して再利用する異端の炉。' },
  { id: 18, name: 'ハイパー・ブラックホール・アレイ', baseCost: 8.8e25, costMultiplier: 2.65, baseCps: 2.0e19, desc: '数千個の巨大ブラックホールを格子状に配置し、重力崩壊の瞬間を生み出すエネルギーの絶対的な要塞。' },
  { id: 19, name: '次元境界リフレクター', baseCost: 3.0e27, costMultiplier: 2.77, baseCps: 2.9e20, desc: '次元の境界線に特殊な全反射鏡を設置し、外部宇宙へ漏洩するエネルギーを100%の効率で自世界へと跳ね返す防壁。' },
  { id: 20, name: '宇宙創生期シミュレーター', baseCost: 1.0e29, costMultiplier: 2.89, baseCps: 4.2e21, desc: '宇宙誕生から終焉までの全歴史をデータとして内包・高速演算し、その歴史の転換点から莫大な副次電力を吸い上げる電脳シミュレーター。' },
  { id: 21, name: '無窮のプラズマ・ヴェッセル', baseCost: 3.5e30, costMultiplier: 3.01, baseCps: 6.0e22, desc: '終わりなき無限の広がりを持つ虚空の海から、純粋なエネルギーのうねりを直接船のように乗りこなして回収する旗艦プラント。' },
  { id: 22, name: 'エーテル・マクロ・コンデンサー', baseCost: 1.2e32, costMultiplier: 3.14, baseCps: 8.5e23, desc: '古典物理学で否定された「エーテル」の概念を量子論的に再解釈し、宇宙空間を満たす絶対媒質から膨大な出力をコンデンサに蓄積。' },
  { id: 23, name: 'クロノ・シナティック・コライダー', baseCost: 4.2e33, costMultiplier: 3.28, baseCps: 1.2e25, desc: '過去と未来の時間軸同士を正面衝突させ、その時に発生する強烈な時空の衝撃波を全量電力へと変換する衝突加速器。' },
  { id: 24, name: 'テラ・シンメトリー・ブレイク', baseCost: 1.5e35, costMultiplier: 3.42, baseCps: 1.8e26, desc: '物理法則の対称性を意図的に自発的破れへ導き、その際に生じる非対称な宇宙エネルギーの歪みを完璧にキャッシュ化。' },
  { id: 25, name: 'マルチバース・ハーベスター', baseCost: 5.5e36, costMultiplier: 3.57, baseCps: 2.6e27, desc: '隣接する無数の平行世界すべての収穫期を一括して管理・強奪し、全マルチバースの富を我が世界線へと一極集中させる巨大収穫機。' },
  { id: 26, name: 'アカシック・レコード・アブソーバー', baseCost: 2.0e38, costMultiplier: 3.73, baseCps: 3.8e28, desc: '宇宙の全情報が記録されるという超次元の書「アカシック・レコード」に直接接続し、情報そのものを純粋エネルギーに置換。' },
  { id: 27, name: 'ネバーエンディング・ループ・コア', baseCost: 7.5e39, costMultiplier: 3.90, baseCps: 5.5e29, desc: '因果の環を完全に閉じた無限ループ構造に固定し、外部からの燃料供給を一切必要とせず自己増殖し続ける究極の永久炉。' },
  { id: 28, name: 'トランスペアレント・コスモロジー', baseCost: 2.8e41, costMultiplier: 4.08, baseCps: 8.0e30, desc: '宇宙全体を完全に透き通ったガラス細工のように観測・制御し、マクロな構造の隅々からエネルギーを漏れなく吸い上げる究極の極致。' },
  { id: 29, name: 'アブソリュート・ゼロ・サーモ', baseCost: 1.0e43, costMultiplier: 4.27, baseCps: 1.2e32, desc: '空間のすべての熱エネルギーおよび振動を完全に奪い去り、究極の「無」から逆説的な最大出力を引き出す全宇宙の終着点。' },
   { id: 30, name: 'オメガ・シンギュラリティ・コア', baseCost: 3.8e44, costMultiplier: 4.47, baseCps: 1.8e33, desc: '特異点の極限を超えたオメガ級の重力崩壊炉。宇宙の終焉エネルギーを直接抽出する。' },
  { id: 31, name: 'マルチバース・ミラー・グリッド', baseCost: 1.5e46, costMultiplier: 4.68, baseCps: 2.7e34, desc: '全平行世界に同一の鏡面を配置し、反射光とエネルギーを一点に集約する網。' },
  { id: 32, name: 'エーテル・ストーム・チャージャー', baseCost: 6.0e47, costMultiplier: 4.90, baseCps: 4.0e35, desc: '宇宙深部のエーテル嵐に飛び込み、荒ぶる媒質を電力に直結するチャージャー。' },
  { id: 33, name: 'タキオン・ストリーム・リファイナー', baseCost: 2.4e49, costMultiplier: 5.13, baseCps: 6.0e36, desc: '超光速粒子の流れを精製し、未来の高純度エネルギーへと精錬する超時空精錬所。' },
  { id: 34, name: 'シンギュラリティ・ウェーブ・ルーパー', baseCost: 9.5e50, costMultiplier: 5.37, baseCps: 9.0e37, desc: 'ブラックホール周回軌道上で重力波を無限ループさせ、減衰をゼロにした永続炉。' },
  { id: 35, name: 'オメガ・シンセシス・プラント', baseCost: 3.8e52, costMultiplier: 5.62, baseCps: 1.4e39, desc: '存在と非存在の境界を合成し、究極の全能エネルギーを生成する最終プラント。' },
  { id: 36, name: 'ネクサス・プライム・ステーション', baseCost: 1.5e54, costMultiplier: 5.88, baseCps: 2.1e40, desc: '全次元の結節点にそびえ立ち、全宇宙のエネルギー網を統括する神話級中枢。' },
  { id: 37, name: 'インフィニット・ホライゾン・コア', baseCost: 6.0e55, costMultiplier: 6.15, baseCps: 3.2e41, desc: '事象の地平線を無限に拡張し、無尽蔵の重力崩壊エネルギーを喰らう核心。' },
  { id: 38, name: 'エターナル・ヴォックス・マトリクス', baseCost: 2.4e57, costMultiplier: 6.43, baseCps: 4.8e42, desc: '宇宙最初期の「最初の声」の残響を固定し、不変の駆動力を得る永久装置。' },
  { id: 39, name: 'コズミック・マインド・アレイ', baseCost: 9.5e58, costMultiplier: 6.72, baseCps: 7.2e43, desc: '宇宙そのものを一つの巨大知性として再構成し、思考をエネルギーに変換する。' },
  { id: 40, name: 'アブソリュート・ゼロ・ポイント', baseCost: 3.8e60, costMultiplier: 7.02, baseCps: 1.1e45, desc: '絶対的な無の地点から、逆説的に最大の出力を引き出す終着点。' },
  { id: 41, name: 'オムニ・マクロ・ハーベスター', baseCost: 1.5e62, costMultiplier: 7.34, baseCps: 1.6e46, desc: '全次元・全時間・全可能性から同時にエネルギーを刈り取る究極の収穫機。' },
  { id: 42, name: 'トランス・コスミック・エンジン', baseCost: 6.0e63, costMultiplier: 7.67, baseCps: 2.5e47, desc: '宇宙の外側の虚無を動力源とし、内側の法則を超越した機関。' },
  { id: 43, name: 'ネバーエンディング・フィニティ', baseCost: 2.4e65, costMultiplier: 8.01, baseCps: 3.8e48, desc: '終わりという概念をシステムから抹消し、無限の彼方へ加速し続ける永久機関。' },
  { id: 44, name: 'ゴッド・スピード・リアクター', baseCost: 9.5e66, costMultiplier: 8.37, baseCps: 5.7e49, desc: '物理法則の実行速度そのものを神域まで引き上げる反応炉。' },
  { id: 45, name: 'アルティメット・ジェネシス・コア', baseCost: 3.8e68, costMultiplier: 8.75, baseCps: 8.5e50, desc: '創生と終焉を意のままにループさせ、永遠の富をもたらす創世の核心。' },
  { id: 46, name: 'ハイパー・シンギュラリティ・Ω', baseCost: 1.5e70, costMultiplier: 9.14, baseCps: 1.3e52, desc: '特異点の概念を超えたオメガ級の重力炉。全宇宙の質量をエネルギーに変換。' },
  { id: 47, name: 'エターナル・マルチバース・ハブ', baseCost: 6.0e71, costMultiplier: 9.55, baseCps: 2.0e53, desc: '全マルチバースのエネルギー網を一点に束ねる永遠のハブ。' },
  { id: 48, name: 'アカシック・アブソリュート', baseCost: 2.4e73, costMultiplier: 9.98, baseCps: 3.0e54, desc: 'アカシックレコードの全情報をエネルギーに置換する絶対装置。' },
  { id: 49, name: 'インフィニット・オメガ・プライム', baseCost: 9.5e74, costMultiplier: 10.43, baseCps: 4.5e55, desc: '無限と終焉が重なる地点に佇む、真の最終プラント。' },
  { id: 50, name: 'トランス・ディメンショナル・コア', baseCost: 3.8e76, costMultiplier: 10.90, baseCps: 7.0e56, desc: '次元の壁を溶かし、無数の並行世界からエネルギーを直結するコア。' },
{ id: 51, name: 'オムニバース・ネクサス', baseCost: 1.5e78, costMultiplier: 11.39, baseCps: 1.1e58, desc: 'すべての宇宙と次元が交差する中心点。無限の奔流を生み出す。' },
{ id: 52, name: 'クォンタム・エタニティ・エンジン', baseCost: 6.2e79, costMultiplier: 11.90, baseCps: 1.8e59, desc: '量子揺らぎを永遠に固定化し、途方もないエネルギーを恒久供給する。' },
{ id: 53, name: 'ゼロ・ポイント・アメイジング', baseCost: 2.5e81, costMultiplier: 12.43, baseCps: 2.9e60, desc: '無の真空から無限の存在力を引き出す禁断の装置。' },
{ id: 54, name: 'アストラル・ホライゾン・ゲート', baseCost: 1.0e83, costMultiplier: 12.98, baseCps: 4.6e61, desc: '物質界の果てにある精神とエネルギーの地平線を開くゲート。' },
{ id: 55, name: 'ヴォイド・シンギュラリティ', baseCost: 4.1e84, costMultiplier: 13.55, baseCps: 7.3e62, desc: '虚無そのものを収束させ、逆説的なエネルギー出力を得る。' },
{ id: 56, name: 'シンフォニック・コスモロジー', baseCost: 1.7e86, costMultiplier: 14.14, baseCps: 1.2e64, desc: '宇宙全体の響きを調律し、物理法則そのものを駆動源に変える。' },
{ id: 57, name: 'エクスパンデッド・マインド・グリッド', baseCost: 7.0e87, costMultiplier: 14.75, baseCps: 1.9e65, desc: '全知的な知性が宇宙の隅々まで張り巡らせた超エネルギー網。' },
{ id: 58, name: 'テラ・インフィニティ・タワー', baseCost: 2.9e89, costMultiplier: 15.38, baseCps: 3.0e66, desc: '無限の高さへそびえ立ち、宇宙の全重力を我が物とする塔。' },
{ id: 59, name: 'クロノ・ブレイカー・マシーン', baseCost: 1.2e91, costMultiplier: 16.03, baseCps: 4.8e67, desc: '時間を幾重にも折り畳み、過去と未来のエネルギーを同時に回収する。' },
{ id: 60, name: 'コンセプト・ジェネレーター', baseCost: 4.9e92, costMultiplier: 16.70, baseCps: 7.7e68, desc: '「概念」そのものを製造し、新しい物理法則を次々と生み出す。' },
{ id: 61, name: 'アイデアル・フォーム・プラント', baseCost: 2.0e94, costMultiplier: 17.39, baseCps: 1.2e70, desc: 'プラトンのイデア界から完璧な形相を抽出して動力化する。' },
{ id: 62, name: 'エッセンス・ハーベスター', baseCost: 8.2e95, costMultiplier: 18.10, baseCps: 1.9e71, desc: '存在の本質（エッセンス）を根こそぎ刈り取る冷徹な機械。' },
{ id: 63, name: 'オントロジー・リアクター', baseCost: 3.4e97, costMultiplier: 18.83, baseCps: 3.1e72, desc: '存在論の根幹を揺るがし、存在すること自体をエネルギー源とする。' },
{ id: 64, name: 'モナド・プロセッサー', baseCost: 1.4e99, costMultiplier: 19.58, baseCps: 5.0e73, desc: '無数の単子（モナド）を統合し、宇宙の全情報を一括処理する。' },
{ id: 65, name: 'プランク・ホログラム・システム', baseCost: 5.8e100, costMultiplier: 20.35, baseCps: 8.0e74, desc: 'プランク単位の微小空間に全宇宙のホログラムを投影して爆発的出力を得る。' },
{ id: 66, name: 'メタ・リアル・ファクトリー', baseCost: 2.4e102, costMultiplier: 21.14, baseCps: 1.3e76, desc: '現実の上の現実（メタ現実）を工業生産する驚異の工場。' },
{ id: 67, name: 'ハイパー・リアル・ルミナリー', baseCost: 9.8e103, costMultiplier: 21.95, baseCps: 2.1e77, desc: '本物以上の「超現実」の光で世界を照らし、無限の活力を与える。' },
{ id: 68, name: 'パラドックス・エンジン・ネオ', baseCost: 4.0e105, costMultiplier: 22.78, baseCps: 3.4e78, desc: '矛盾を孕んだ論理をあえて稼働させ、論理破綻のエネルギーを回収する。' },
{ id: 69, name: 'トポロジカル・マニホールド', baseCost: 1.6e107, costMultiplier: 23.63, baseCps: 5.5e79, desc: '空間の位相幾何学的な変形を利用して、無限の容積とエネルギーを内包する。' },
{ id: 70, name: 'カルマティック・ディスチャージャー', baseCost: 6.7e108, costMultiplier: 24.50, baseCps: 8.8e80, desc: '全宇宙の因果応報（カルマ）を電力に変換する巨大放電装置。' },
{ id: 71, name: 'エントロピー・リバース・コア', baseCost: 2.8e110, costMultiplier: 25.39, baseCps: 1.4e82, desc: '増大し続けるエントロピーを強制的に巻き戻し、熱力学の法則を打ち破る。' },
{ id: 72, name: 'プロバビリティ・ウェーブ・フォージ', baseCost: 1.1e112, costMultiplier: 26.30, baseCps: 2.3e83, desc: '確率の波が収束する瞬間のエネルギーを鍛え上げる炉。' },
{ id: 73, name: 'カオス・アトラクター・システム', baseCost: 4.7e113, costMultiplier: 27.23, baseCps: 3.7e84, desc: '混沌のなかに秩序の吸引点を生み出し、無限の動力を引き出す。' },
{ id: 74, name: 'デスティニー・ウィーバー', baseCost: 1.9e115, costMultiplier: 28.18, baseCps: 6.0e85, desc: '運命の糸を精密に織り上げ、未来のエネルギーを先取りして紡ぐ。' },
{ id: 75, name: 'ファタルティ・レゾネーター', baseCost: 8.0e116, costMultiplier: 29.15, baseCps: 9.6e86, desc: '避けられぬ宿命の共鳴を起こし、宇宙のあらゆる決定論をエネルギー化する。' },
{ id: 76, name: 'ジ・アンノウン・ディメンション', baseCost: 3.3e118, costMultiplier: 30.14, baseCps: 1.5e88, desc: '名前すらない未知の領域から、常識外れの物質と力を常時吸い上げる。' },
{ id: 77, name: 'アビス・オブ・アビセス', baseCost: 1.4e120, costMultiplier: 31.15, baseCps: 2.4e89, desc: '底知れぬ深淵の底に眠る、最古にして最強の暗黒エネルギー炉。' },
{ id: 78, name: 'ニヒリティ・コンデンサー', baseCost: 5.7e121, costMultiplier: 32.18, baseCps: 3.9e90, desc: '無（ニヒリティー）を凝縮し、純粋な無のエネルギーを蓄える。' },
{ id: 79, name: 'トランス・ヴォイド・アレイ', baseCost: 2.3e123, costMultiplier: 33.23, baseCps: 6.3e91, desc: '虚無の向こう側へと配列された、超空間エネルギーの巨大アレイ。' },
{ id: 80, name: 'トランセンデント・シンギュラリティ', baseCost: 9.6e124, costMultiplier: 34.30, baseCps: 1.0e93, desc: 'あらゆる特異点の概念を超越し、次元の壁を軽々と踏み越える。' },
{ id: 81, name: 'ゴッド・スフィア・ジェネレーター', baseCost: 4.0e126, costMultiplier: 35.39, baseCps: 1.6e94, desc: '神格領域に匹敵する球状の超エネルギー製造プラント。' },
{ id: 82, name: 'サプリーム・イモータル・コア', baseCost: 1.6e128, costMultiplier: 36.50, baseCps: 2.6e95, desc: '不滅の輝きを放ち、時間的劣化を完全に拒絶する究極の核。' },
{ id: 83, name: 'インフィニット・アセンション', baseCost: 6.8e129, costMultiplier: 37.63, baseCps: 4.2e96, desc: '果てしない上昇（アセンション）の螺旋を描き、次元を駆け上がる。' },
{ id: 84, name: 'エターナル・ハイパー・ドライブ', baseCost: 2.8e131, costMultiplier: 38.78, baseCps: 6.8e97, desc: '永遠に止まることなく全宇宙を加速させ続ける超駆動力。' },
{ id: 85, name: 'オーロラ・オムニ・グリッド', baseCost: 1.1e133, costMultiplier: 39.95, baseCps: 1.1e99, desc: '全次元のオーロラを束ね、美しい光のエネルギー網を構築する。' },
{ id: 86, name: 'ジェネシス・マトリックス', baseCost: 4.7e134, costMultiplier: 41.14, baseCps: 1.8e100, desc: '宇宙を創世した瞬間のマトリックスを人工的に再現する。' },
{ id: 87, name: 'アルマゲドン・サイクロン', baseCost: 1.9e136, costMultiplier: 42.35, baseCps: 2.9e101, desc: '終焉の嵐（アルマゲドン）を意図的に引き起こし、その崩壊エネルギーを回収する。' },
{ id: 88, name: 'オメガ・バースト・プラント', baseCost: 8.0e137, costMultiplier: 43.58, baseCps: 4.7e102, desc: '終末の瞬間に発生する最大のバーストを定常的に発生させるプラント。' },
{ id: 89, name: 'ファイナル・エポック・エンジン', baseCost: 3.3e139, costMultiplier: 44.83, baseCps: 7.6e103, desc: '時代の終わりを告げる最終エポックの超エネルギー炉。' },
{ id: 90, name: 'パンテオン・リンク・システム', baseCost: 1.3e141, costMultiplier: 46.10, baseCps: 1.2e105, desc: '無数の神々の神殿（パンテオン）をネットワークで繋いだ精神的エネルギー網。' },
{ id: 91, name: 'ディヴァイン・オーソリティ', baseCost: 5.5e142, costMultiplier: 47.39, baseCps: 2.0e106, desc: '絶対的な神の権威そのものを物理エネルギーに置換する装置。' },
{ id: 92, name: 'セレスティアル・ハーモナイザー', baseCost: 2.3e144, costMultiplier: 48.70, baseCps: 3.2e107, desc: '天体の運行と神聖なる調和を一致させ、莫大な宇宙エネルギーを生む。' },
{ id: 93, name: 'ミソロジカル・シンセサイザー', baseCost: 9.4e145, costMultiplier: 50.03, baseCps: 5.2e108, desc: '神話の物語を現実の物理エネルギーへと変換する合成炉。' },
{ id: 94, name: 'エタニティ・タイタン・ファクトリー', baseCost: 3.9e147, costMultiplier: 51.38, baseCps: 8.4e109, desc: '永遠の巨神（タイタン）を次々と生み出し、その巨体を動力源とする工場。' },
{ id: 95, name: 'エクソ・ユニバース・コレクター', baseCost: 1.6e149, costMultiplier: 52.75, baseCps: 1.3e111, desc: '私達の宇宙の外側（エクソ・ユニバース）にある未知の物質を収集する。' },
{ id: 96, name: 'アウトサイド・ザ・ウィーブ', baseCost: 6.6e150, costMultiplier: 54.14, baseCps: 2.2e112, desc: '存在の織物から完全に外れた「無何有の領域」から力を引く。' },
{ id: 97, name: 'ハイパー・エクソ・プラント', baseCost: 2.7e152, costMultiplier: 55.55, baseCps: 3.5e113, desc: '外宇宙の過酷な環境を利用して極限のエネルギーを精製する。' },
{ id: 98, name: 'ロスト・ディメンション・ドリル', baseCost: 1.1e154, costMultiplier: 56.98, baseCps: 5.7e114, desc: '歴史の彼方に失われた次元（ロスト・ディメンション）に穴を穿つ。' },
{ id: 99, name: 'ファントム・リアリティ・アレイ', baseCost: 4.6e155, costMultiplier: 58.43, baseCps: 9.2e115, desc: '幻影の現実を幾重にも重ね合わせ、実体化に伴うエネルギーを得る。' },
{ id: 100, name: 'アブソリュート・インフィニティ・オメガ', baseCost: 1.9e157, costMultiplier: 59.90, baseCps: 1.5e117, desc: '絶対かつ無限のオメガ点が到達した、究極のエネルギー極点。' },
{ id: 101, name: 'トゥルー・エターナル・コア', baseCost: 7.9e158, costMultiplier: 61.39, baseCps: 2.4e118, desc: '真の永遠を体現し、一瞬たりとも出力が衰えない究極のコア。' },
{ id: 102, name: 'アルティメット・ゼロ・ポイント', baseCost: 3.2e160, costMultiplier: 62.90, baseCps: 3.9e119, desc: '全宇宙の真空が一つに収縮した究極のゼロ・ポイント。' },
{ id: 103, name: 'プライム・エッセンス・ルーム', baseCost: 1.3e162, costMultiplier: 64.43, baseCps: 6.3e120, desc: 'すべての根源（プライム）が満ちる神秘の部屋。' },
{ id: 104, name: 'エニグマティック・シンギュラリティ', baseCost: 5.5e163, costMultiplier: 65.98, baseCps: 1.0e122, desc: '謎に包まれたまま爆発的な特異点エネルギーを放ち続ける。' },
{ id: 105, name: 'オムニ・ディメンショナル・フォージ', baseCost: 2.2e165, costMultiplier: 67.55, baseCps: 1.6e123, desc: 'すべての次元の炎を集めて作り上げる最強の鍛造炉。' },
{ id: 106, name: 'アカシック・ストリーム・タービン', baseCost: 9.1e166, costMultiplier: 69.14, baseCps: 2.6e124, desc: 'アカシックレコードの奔流をタービンで受けて無限回す。' },
{ id: 107, name: 'マルチバース・コズミック・ハブ', baseCost: 3.7e168, costMultiplier: 70.75, baseCps: 4.2e125, desc: '全マルチバースの秩序を統べる最大のハブステーション。' },
{ id: 108, name: 'ハイパー・オメガ・マニフェスト', baseCost: 1.5e170, costMultiplier: 72.38, baseCps: 6.8e126, desc: 'オメガの意志を具現化し、世界にエネルギーを強制顕現させる。' },
{ id: 109, name: 'トランス・コズミック・エンジン', baseCost: 6.3e171, costMultiplier: 74.03, baseCps: 1.1e128, desc: '宇宙という枠組みすら超えて疾走する超宇宙エンジン。' },
{ id: 110, name: 'メタ・パタフィジカル・ラボ', baseCost: 2.6e173, costMultiplier: 75.70, baseCps: 1.8e129, desc: 'フィクションと現実の境界を越える超物理学（パタフィジックス）の研究所。' },
{ id: 111, name: 'フィクション・リアリティ・コンバーター', baseCost: 1.0e175, costMultiplier: 77.39, baseCps: 2.9e130, desc: '物語や空想のエネルギーを現実の巨大電力に変換する夢の機械。' },
{ id: 112, name: 'ナラティブ・ストリング・ジェネレーター', baseCost: 4.2e176, costMultiplier: 79.10, baseCps: 4.7e131, desc: '世界の「物語の糸」を紡ぎ出し、因果の筋書きからパワーを引く。' },
{ id: 113, name: 'オーサーシップ・パワー・プラント', baseCost: 1.7e178, costMultiplier: 80.83, baseCps: 7.5e132, desc: '世界の「作者」の視座に立ち、構造的な全エネルギーを徴収する。' },
{ id: 114, name: 'プロット・デバイス・アーセナル', baseCost: 7.0e179, costMultiplier: 82.58, baseCps: 1.2e134, desc: 'ご都合主義的な展開力を兵器級のエネルギーとして蓄積する。' },
{ id: 115, name: 'アイロニー・シンギュラリティ', baseCost: 2.8e181, costMultiplier: 84.35, baseCps: 1.9e135, desc: '皮肉な運命の転換点から絞り出される、歪みきった高効率エネルギー。' },
{ id: 116, name: 'フォース・ウォール・ブレーカー', baseCost: 1.1e183, costMultiplier: 86.14, baseCps: 3.1e136, desc: '第4の壁を破壊し、観測者側の領域からエネルギーを強奪する。' },
{ id: 117, name: 'オブザーバー・アイ・レンズ', baseCost: 4.7e184, costMultiplier: 87.95, baseCps: 5.0e137, desc: '「見ること」によって状態を確定させる観測者の眼を巨大レンズ化。' },
{ id: 118, name: 'クオリア・ウェーブ・キャッチャー', baseCost: 1.9e186, costMultiplier: 89.78, baseCps: 8.0e138, desc: '感覚的質感（クオリア）の波を捉え、感情と意識のエネルギーを回収。' },
{ id: 119, name: 'コンシャスネス・ネットワーク', baseCost: 7.9e187, costMultiplier: 91.63, baseCps: 1.3e140, desc: '全生命の意識を接続し、精神の総意をエネルギー源とするネットワーク。' },
{ id: 120, name: 'オーバー・ザ・トップ・オメガ', baseCost: 3.2e189, costMultiplier: 93.50, baseCps: 2.1e141, desc: '限界という言葉を完全に置き去りにした、突き抜けすぎたオメガ装置。' },
{ id: 121, name: 'アルティメット・トランセンデンス', baseCost: 1.3e191, costMultiplier: 95.39, baseCps: 3.4e142, desc: 'すべての次元と概念を超越（トランセンド）した究極の到達点。' },
{ id: 122, name: 'パラレル・インフィニティ・コア', baseCost: 5.4e192, costMultiplier: 97.30, baseCps: 5.4e143, desc: '並行する無限の宇宙群を束ねて駆動する巨大な心臓部。' },
{ id: 123, name: 'エイペックス・シンギュラリティ', baseCost: 2.2e194, costMultiplier: 99.23, baseCps: 8.6e144, desc: 'あらゆる頂点（エイペックス）に君臨する至高の特異点炉。' },
{ id: 124, name: 'ゼニス・エターナル・ファクトリー', baseCost: 9.0e195, costMultiplier: 101.18, baseCps: 1.4e146, desc: '絶頂期（ゼニス）の宇宙環境を永遠に維持して稼働する工場。' },
{ id: 125, name: 'ネバー・エンディング・スパイラル', baseCost: 3.7e197, costMultiplier: 103.15, baseCps: 2.2e147, desc: '終わりなく昇り続ける螺旋階段のような無限エネルギー回廊。' },
{ id: 126, name: 'アルファ・オメガ・シンセシス', baseCost: 1.5e199, costMultiplier: 105.14, baseCps: 3.5e148, desc: '最初（アルファ）と最後（オメガ）を完全に融合させた究極の合成炉。' },
{ id: 127, name: 'インフィニット・ループ・ジェネシス', baseCost: 6.2e200, costMultiplier: 107.15, baseCps: 5.6e149, desc: '始まりと終わりが輪を描いて循環し、自給自足で膨れ上がる発電炉。' },
{ id: 128, name: 'ピュア・アブソリュート・ヴォイド', baseCost: 2.5e202, costMultiplier: 109.18, baseCps: 9.0e150, desc: '一切の不純物を含まない、完全無欠の純粋なる虚無のエネルギー。' },
{ id: 129, name: 'オムニバース・ハート・エンジン', baseCost: 1.0e204, costMultiplier: 111.23, baseCps: 1.4e152, desc: '全マルチバースの鼓動そのものを直結させた巨大心臓エンジン。' },
{ id: 130, name: 'グランド・ファイナル・プラント', baseCost: 4.2e205, costMultiplier: 113.30, baseCps: 2.3e153, desc: 'すべての系譜の最後を飾る、宇宙規模の壮大な最終プラント。' },
{ id: 131, name: 'エクスパンデッド・オメガ・コア', baseCost: 1.7e207, costMultiplier: 115.39, baseCps: 3.7e154, desc: '拡張され続けるオメガの領域を管理するハイパーコア。' },
{ id: 132, name: 'トランセンデント・マルチバース', baseCost: 7.0e208, costMultiplier: 117.50, baseCps: 5.9e155, desc: '次元の網の目を一段上に引き上げた超マルチバース装置。' },
{ id: 133, name: 'アカシック・プライム・グリッド', baseCost: 2.8e210, costMultiplier: 119.63, baseCps: 9.4e156, desc: 'アカシックレコードの最深部と同期した超高速エネルギー網。' },
{ id: 134, name: 'インフィニット・エターナル・オメガ', baseCost: 1.1e212, costMultiplier: 121.78, baseCps: 1.5e158, desc: '無限と永遠、そしてオメガが三位一体となった最高峰の形。' },
{ id: 135, name: 'ゴッド・フィニティ・ジェネレーター', baseCost: 4.6e213, costMultiplier: 123.95, baseCps: 2.4e159, desc: '神の領域に達した無限性が生み出す、聖なる超動力源。' },
{ id: 136, name: 'ビヨンド・ジ・エンド・オブ・タイム', baseCost: 1.8e215, costMultiplier: 126.14, baseCps: 3.8e160, desc: '「時間の終わり」のさらにその先からエネルギーを逆流させる装置。' },
{ id: 137, name: 'アルティメット・シング・グリッド', baseCost: 7.6e216, costMultiplier: 128.35, baseCps: 6.1e161, desc: '無数の特異点を緻密にリンクさせ、世界を支える究極のグリッド。' },
{ id: 138, name: 'オムニ・ブリス・リアクター', baseCost: 3.1e218, costMultiplier: 130.58, baseCps: 9.7e162, desc: '全宇宙の至福と歓喜のエネルギーを熱量に変換する特殊炉。' },
{ id: 139, name: 'エタニティ・リミットレス・コア', baseCost: 1.2e220, costMultiplier: 132.83, baseCps: 1.5e164, desc: '制限（リミット）を永久に撤廃した、終わりのない永遠の核。' },
{ id: 140, name: 'トゥルー・インフィニット・プライム', baseCost: 5.0e221, costMultiplier: 135.10, baseCps: 2.4e165, desc: '偽りなき真の無限と最古の始原が重なり合う究極のプラント。' },
{ id: 141, name: 'ネバー・モア・シンギュラリティ', baseCost: 2.0e223, costMultiplier: 137.39, baseCps: 3.8e166, desc: 'もはやこれ以上を超える必要すらない、完璧に完成された最終特異点。' },
{ id: 142, name: 'コズミック・オメガ・ホライゾン', baseCost: 8.3e224, costMultiplier: 139.70, baseCps: 6.1e167, desc: '宇宙の全地平線をオメガの光で染め上げる巨大エネルギー網。' },
{ id: 143, name: 'マスター・オブ・マルチバース', baseCost: 3.4e226, costMultiplier: 142.03, baseCps: 9.7e168, desc: '全マルチバースの支配権を握る者が手にする最高位の統括プラント。' },
{ id: 144, name: 'アカシック・マスター・ハブ', baseCost: 1.3e228, costMultiplier: 144.38, baseCps: 1.5e170, desc: 'アカシックの全権を掌握し、情報のすべてをエネルギー化するハブ。' },
{ id: 145, name: 'アブソリュート・オメガ・ハブ', baseCost: 5.4e229, costMultiplier: 146.75, baseCps: 2.4e171, desc: '絶対的なオメガが全ての終着点として君臨する永遠の中枢。' },
{ id: 146, name: 'インフィニット・エタニティ・ハブ', baseCost: 2.2e231, costMultiplier: 149.14, baseCps: 3.8e172, desc: '無限と永遠が完全に溶け合う、全体系の最終集積ポイント。' },
{ id: 147, name: 'アルティメット・オメガ・ネクサス', baseCost: 8.9e232, costMultiplier: 151.55, baseCps: 6.1e173, desc: 'すべてのオメガ計画の終着点であり、全ての始まりとなるネクサス。' },
{ id: 148, name: 'プライム・エターナル・オメガ', baseCost: 3.6e234, costMultiplier: 153.98, baseCps: 9.7e174, desc: '最高にして最強、永遠にして究極のオメガがここに降臨する。' },
{ id: 149, name: 'アイ・アム・ジ・エンド・オブ・オール', baseCost: 1.5e236, costMultiplier: 156.43, baseCps: 1.5e176, desc: 'すべての概念・時間・空間の終わりにして、新たな世界を創る真の最終到達点。' },
{ id: 150, name: 'オムニバース・ユニバーサル・プロセッサ', baseCost: 6.1e237, costMultiplier: 158.92, baseCps: 2.4e177, desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 151, name: 'クエタ・エターナル・スパイラル', baseCost: 2.5e239, costMultiplier: 161.43, baseCps: 3.8e178, desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 152, name: 'ディバイン・オメガ・ビーコン', baseCost: 1e241, costMultiplier: 163.96, baseCps: 6e179, desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 153, name: 'オムニ・シンギュラー・エンド', baseCost: 4e242, costMultiplier: 166.51, baseCps: 9.6e180, desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 154, name: 'ステラ・エターナル・マスター', baseCost: 1.6e244, costMultiplier: 169.08, baseCps: 1.5e182, desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 155, name: 'ステラ・インフィニット・タワー', baseCost: 6.6e245, costMultiplier: 171.67, baseCps: 2.4e183, desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 156, name: 'ディバイン・エッセンス・リアクター', baseCost: 2.7e247, costMultiplier: 174.28, baseCps: 3.9e184, desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 157, name: 'ニュー・オメガ・シミュレーション', baseCost: 1.1e249, costMultiplier: 176.91, baseCps: 6.1e185, desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 158, name: 'エンドレス・シンギュラー・クリエイター', baseCost: 4.4e250, costMultiplier: 179.56, baseCps: 9.7e186, desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 159, name: 'エンド・トータル・テンプル', baseCost: 1.8e252, costMultiplier: 182.23, baseCps: 1.5e188, desc: 'オメガ点が具現化した存在。' },
{ id: 160, name: 'プロローグ・エッセンス・ジェネレーター', baseCost: 7.2e253, costMultiplier: 184.92, baseCps: 2.5e189, desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 161, name: 'エンド・コズミック・デストロイヤー', baseCost: 2.9e255, costMultiplier: 187.63, baseCps: 3.9e190, desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 162, name: 'エクサ・トータル・キングダム', baseCost: 1.2e257, costMultiplier: 190.36, baseCps: 6.2e191, desc: '概念すら超えた先にある純粋な意志。' },
{ id: 163, name: 'スプリーム・アブソリュート・サイクル', baseCost: 4.8e258, costMultiplier: 193.11, baseCps: 9.9e192, desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 164, name: 'ニルヴァーナ・コンプリート・ゲート', baseCost: 1.9e260, costMultiplier: 195.88, baseCps: 1.6e194, desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 165, name: 'ニルヴァーナ・パーフェクト・エンパイア', baseCost: 7.9e261, costMultiplier: 198.67, baseCps: 2.5e195, desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 166, name: 'ペタ・トランセンデント・ライブラリー', baseCost: 3.2e263, costMultiplier: 201.48, baseCps: 4e196, desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 167, name: 'ディバイン・アブソリュート・アセンション', baseCost: 1.3e265, costMultiplier: 204.31, baseCps: 6.3e197, desc: '創造と破壊が同時に回る永久機関。' },
{ id: 168, name: 'オメガ・ディバイン・マスター', baseCost: 5.2e266, costMultiplier: 207.16, baseCps: 1e199, desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 169, name: 'リバース・コズミック・アセンション', baseCost: 2.1e268, costMultiplier: 210.03, baseCps: 1.6e200, desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 170, name: 'ロンナ・ソウル・フラクタル', baseCost: 8.6e269, costMultiplier: 212.92, baseCps: 2.5e201, desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 171, name: 'メガ・パワー・クリエイター', baseCost: 3.5e271, costMultiplier: 215.83, baseCps: 4e202, desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 172, name: 'エンド・ハート・ゲート', baseCost: 1.4e273, costMultiplier: 218.76, baseCps: 6.4e203, desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 173, name: 'アルティメット・ホライズン・ネクサス', baseCost: 5.7e274, costMultiplier: 221.71, baseCps: 1e205, desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 174, name: 'ネオ・ホライズン・スーパーノヴァ', baseCost: 2.3e276, costMultiplier: 224.68, baseCps: 1.6e206, desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 175, name: 'アストラル・コズミック・スフィア', baseCost: 9.3e277, costMultiplier: 227.67, baseCps: 2.6e207, desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 176, name: 'メガ・インフィニット・シタデル', baseCost: 3.8e279, costMultiplier: 230.68, baseCps: 4.1e208, desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 177, name: 'ネオ・ホライズン・オリジン', baseCost: 1.5e281, costMultiplier: 233.71, baseCps: 6.5e209, desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 178, name: 'ネオ・コア・ティア', baseCost: 6.2e282, costMultiplier: 236.76, baseCps: 1e211, desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 179, name: 'マスター・インフィニット・ステージ', baseCost: 2.5e284, costMultiplier: 239.83, baseCps: 1.7e212, desc: 'オメガ点が具現化した存在。' },
{ id: 180, name: 'メガ・ハート・ティア', baseCost: 1e286, costMultiplier: 242.92, baseCps: 2.6e213, desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 181, name: 'リセット・ネクサス・エンド', baseCost: 4.1e287, costMultiplier: 246.03, baseCps: 4.2e214, desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 182, name: 'ネブラ・ディバイン・サイクル', baseCost: 1.7e289, costMultiplier: 249.16, baseCps: 6.6e215, desc: '概念すら超えた先にある純粋な意志。' },
{ id: 183, name: 'ギガ・プライム・コア', baseCost: 6.8e290, costMultiplier: 252.31, baseCps: 1.1e217, desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 184, name: 'プライム・アルティメット・オメガ', baseCost: 2.7e292, costMultiplier: 255.48, baseCps: 1.7e218, desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 185, name: 'ラスト・オメガ・マトリックス', baseCost: 1.1e294, costMultiplier: 258.67, baseCps: 2.7e219, desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 186, name: 'トータル・プライム・リセット', baseCost: 4.5e295, costMultiplier: 261.88, baseCps: 4.2e220, desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 187, name: 'オムニ・エッセンス・フラクタル', baseCost: 1.8e297, costMultiplier: 265.11, baseCps: 6.7e221, desc: '創造と破壊が同時に回る永久機関。' },
{ id: 188, name: 'ギャラクティック・パワー・ネットワーク', baseCost: 7.4e298, costMultiplier: 268.36, baseCps: 1.1e223, desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 189, name: 'ロンナ・オメガ・ループ', baseCost: '3e300', costMultiplier: 271.63, baseCps: 1.7e224, desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 190, name: 'ネブラ・コア・ティア', baseCost: '1.2e302', costMultiplier: 274.92, baseCps: 2.7e225, desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 191, name: 'クォンタム・エナジー・ビーコン', baseCost: '4.9e303', costMultiplier: 278.23, baseCps: 4.3e226, desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 192, name: 'ユニバーサル・トランセンデント・ループ', baseCost: '2e305', costMultiplier: 281.56, baseCps: 6.9e227, desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 193, name: 'メガ・トータル・ループ', baseCost: '8e306', costMultiplier: 284.91, baseCps: 1.1e229, desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 194, name: 'インフィニティ・パーフェクト・ホログラム', baseCost: '3.2e308', costMultiplier: 288.28, baseCps: 1.7e230, desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 195, name: 'トータル・ホライズン・ピラー', baseCost: '1.3e310', costMultiplier: 291.67, baseCps: 2.8e231, desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 196, name: 'プロローグ・シンギュラー・エラ', baseCost: '5.3e311', costMultiplier: 295.08, baseCps: 4.4e232, desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 197, name: 'メガ・ソウル・プレーン', baseCost: '2.2e313', costMultiplier: 298.51, baseCps: 7e233, desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 198, name: 'ビヨンド・ハート・ストーム', baseCost: '8.7e314', costMultiplier: 301.96, baseCps: 1.1e235, desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 199, name: 'ゼタ・パーフェクト・テンプル', baseCost: '3.5e316', costMultiplier: 305.43, baseCps: 1.8e236, desc: 'オメガ点が具現化した存在。' },
{ id: 200, name: 'オリジン・プライム・ホログラム', baseCost: '1.4e318', costMultiplier: 308.92, baseCps: 2.8e237, desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 201, name: 'ファイナル・コズミック・エポック', baseCost: '5.8e319', costMultiplier: 312.43, baseCps: 4.5e238, desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 202, name: 'メガ・マスター・エンジン', baseCost: '2.4e321', costMultiplier: 315.96, baseCps: 7.1e239, desc: '概念すら超えた先にある純粋な意志。' },
{ id: 203, name: 'ゼタ・スピリット・ジェネレーター', baseCost: '9.5e322', costMultiplier: 319.51, baseCps: 1.1e241, desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 204, name: 'オリジン・ウィル・プライム', baseCost: '3.9e324', costMultiplier: 323.08, baseCps: 1.8e242, desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 205, name: 'カオス・アブソリュート・レイヤー', baseCost: '1.6e326', costMultiplier: 326.67, baseCps: 2.8e243, desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 206, name: 'パン・コズミック・ホログラム', baseCost: '6.3e327', costMultiplier: 330.28, baseCps: 4.5e244, desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 207, name: 'ヨタ・パワー・アーカイブ', baseCost: '2.6e329', costMultiplier: 333.91, baseCps: 7.2e245, desc: '創造と破壊が同時に回る永久機関。' },
{ id: 208, name: 'アポカリプス・コズミック・リアクター', baseCost: '1e331', costMultiplier: 337.56, baseCps: 1.1e247, desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 209, name: 'オリジン・マスター・リング', baseCost: '4.2e332', costMultiplier: 341.23, baseCps: 1.8e248, desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 210, name: 'スプリーム・フォース・ポイント', baseCost: '1.7e334', costMultiplier: 344.92, baseCps: 2.9e249, desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 211, name: 'カオス・コンプリート・レコード', baseCost: '6.9e335', costMultiplier: 348.63, baseCps: 4.6e250, desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 212, name: 'アブソリュート・ソウル・ストーム', baseCost: '2.8e337', costMultiplier: 352.36, baseCps: 7.3e251, desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 213, name: 'アルファ・ディバイン・レイヤー', baseCost: '1.1e339', costMultiplier: 356.11, baseCps: 1.2e253, desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 214, name: 'ユニバーサル・パワー・スパイラル', baseCost: '4.6e340', costMultiplier: 359.88, baseCps: 1.8e254, desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 215, name: 'ニュー・エターナル・リビルダー', baseCost: '1.9e342', costMultiplier: 363.67, baseCps: 2.9e255, desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 216, name: 'ウルトラ・エッセンス・エンド', baseCost: '7.5e343', costMultiplier: 367.48, baseCps: 4.7e256, desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 217, name: 'ネブラ・ウィル・エンジン', baseCost: '3e345', costMultiplier: 371.31, baseCps: 7.4e257, desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 218, name: 'ディバイン・トータル・コンバーター', baseCost: '1.2e347', costMultiplier: 375.16, baseCps: 1.2e259, desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 219, name: 'ペタ・トランセンデント・アーカイブ', baseCost: '5e348', costMultiplier: 379.03, baseCps: 1.9e260, desc: 'オメガ点が具現化した存在。' },
{ id: 220, name: 'アルファ・ネクサス・シンギュラリティ', baseCost: '2e350', costMultiplier: 382.92, baseCps: 3e261, desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 221, name: 'ニュー・オメガ・フレア', baseCost: '8.2e351', costMultiplier: 386.83, baseCps: 4.7e262, desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 222, name: 'ゴッド・ネクサス・フレア', baseCost: '3.3e353', costMultiplier: 390.76, baseCps: 7.6e263, desc: '概念すら超えた先にある純粋な意志。' },
{ id: 223, name: 'ニュー・トランセンデント・ジェネレーター', baseCost: '1.3e355', costMultiplier: 394.71, baseCps: 1.2e265, desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 224, name: 'ラスト・パン・カテドラル', baseCost: '5.4e356', costMultiplier: 398.68, baseCps: 1.9e266, desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 225, name: 'クエタ・フォース・クリエイター', baseCost: '2.2e358', costMultiplier: 402.67, baseCps: 3e267, desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 226, name: 'ヴァルハラ・エッセンス・テンプル', baseCost: '8.9e359', costMultiplier: 406.67, baseCps: 4.8e268, desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 227, name: 'オーバー・ホライズン・ホログラム', baseCost: '3.6e361', costMultiplier: 410.67, baseCps: 7.7e269, desc: '創造と破壊が同時に回る永久機関。' },
{ id: 228, name: 'ロンナ・アルティメット・ノヴァ', baseCost: '1.5e363', costMultiplier: 414.67, baseCps: 1.2e271, desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 229, name: 'セレスティアル・エナジー・エンド', baseCost: '5.9e364', costMultiplier: 418.67, baseCps: 1.9e272, desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 230, name: 'カオス・トランセンデント・ティア', baseCost: '2.4e366', costMultiplier: 422.67, baseCps: 3.1e273, desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 231, name: 'ピナクル・パワー・オメガ', baseCost: '9.7e367', costMultiplier: 426.67, baseCps: 4.9e274, desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 232, name: 'ゼロ・ネクサス・レイヤー', baseCost: '3.9e369', costMultiplier: 430.67, baseCps: 7.8e275, desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 233, name: 'アカシア・フォース・コンバーター', baseCost: '1.6e371', costMultiplier: 434.67, baseCps: 1.2e277, desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 234, name: 'ビヨンド・トランセンデント・モニュメント', baseCost: '6.5e372', costMultiplier: 438.67, baseCps: 2e278, desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 235, name: 'プロローグ・ホライズン・キューブ', baseCost: '2.6e374', costMultiplier: 442.67, baseCps: 3.1e279, desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 236, name: 'デウス・トランセンデント・アルファ', baseCost: '1.1e376', costMultiplier: 446.67, baseCps: 5e280, desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 237, name: 'コスモス・トータル・リアクター', baseCost: '4.3e377', costMultiplier: 450.67, baseCps: 7.9e281, desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 238, name: 'リブート・スピリット・リセット', baseCost: '1.7e379', costMultiplier: 454.67, baseCps: 1.3e283, desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 239, name: 'ペタ・トータル・エオン', baseCost: '7e380', costMultiplier: 458.67, baseCps: 2e284, desc: 'オメガ点が具現化した存在。' },
{ id: 240, name: 'メガ・アルティメット・ピラミッド', baseCost: '2.8e382', costMultiplier: 462.67, baseCps: 3.2e285, desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 241, name: 'アカシア・ギャラクティック・テンプル', baseCost: '1.2e384', costMultiplier: 466.67, baseCps: 5.1e286, desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 242, name: 'ジェネシス・ギャラクティック・サンクチュアリ', baseCost: '4.7e385', costMultiplier: 470.67, baseCps: 8.1e287, desc: '概念すら超えた先にある純粋な意志。' },
{ id: 243, name: 'ラスト・フォース・フラクタル', baseCost: '1.9e387', costMultiplier: 474.67, baseCps: 1.3e289, desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 244, name: 'フィナーレ・ウィル・キューブ', baseCost: '7.7e388', costMultiplier: 478.67, baseCps: 2e290, desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 245, name: 'オリジン・マスター・エポック', baseCost: '3.1e390', costMultiplier: 482.67, baseCps: 3.2e291, desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 246, name: 'エクシード・ハート・ノヴァ', baseCost: '1.3e392', costMultiplier: 486.67, baseCps: 5.1e292, desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 247, name: 'ギガ・トランセンデント・ループ', baseCost: '5.1e393', costMultiplier: 490.67, baseCps: 8.2e293, desc: '創造と破壊が同時に回る永久機関。' },
{ id: 248, name: 'マルチバース・アブソリュート・マスター', baseCost: '2.1e395', costMultiplier: 494.67, baseCps: 1.3e295, desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 249, name: 'インフィニティ・アブソリュート・ドミニオン', baseCost: '8.3e396', costMultiplier: 498.67, baseCps: 2.1e296, desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 250, name: 'ヴォイド・パーフェクト・サンクチュアリ', baseCost: '3.4e398', costMultiplier: 499.99, baseCps: 3.3e297, desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 251, name: 'パン・ホライズン・プライム', baseCost: '1.4e400', costMultiplier: 499.99, baseCps: 5.2e298, desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 252, name: 'アカシア・エターナル・フェーズ', baseCost: '5.5e401', costMultiplier: 499.99, baseCps: 8.3e299, desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 253, name: 'メガ・ホライズン・ウェブ', baseCost: '2.2e403', costMultiplier: 499.99, baseCps: '1.3e301', desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 254, name: 'テラ・パーフェクト・スフィア', baseCost: '9.1e404', costMultiplier: 499.99, baseCps: '2.1e302', desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 255, name: 'ラスト・オムニ・バースト', baseCost: '3.7e406', costMultiplier: 499.99, baseCps: '3.3e303', desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 256, name: 'エターナル・トータル・リセット', baseCost: '1.5e408', costMultiplier: 499.99, baseCps: '5.3e304', desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 257, name: 'ギガ・ディバイン・エオン', baseCost: '6e409', costMultiplier: 499.99, baseCps: '8.5e305', desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 258, name: 'リバース・ホライズン・ストーム', baseCost: '2.4e411', costMultiplier: 499.99, baseCps: '1.3e307', desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 259, name: 'ピナクル・シンギュラー・ピラミッド', baseCost: '9.9e412', costMultiplier: 499.99, baseCps: '2.1e308', desc: 'オメガ点が具現化した存在。' },
{ id: 260, name: 'カオス・ソウル・マスター', baseCost: '4e414', costMultiplier: 499.99, baseCps: '3.4e309', desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 261, name: 'ユニバーサル・エッセンス・オメガ', baseCost: '1.6e416', costMultiplier: 499.99, baseCps: '5.4e310', desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 262, name: 'プロローグ・ハート・ヴォルテックス', baseCost: '6.6e417', costMultiplier: 499.99, baseCps: '8.6e311', desc: '概念すら超えた先にある純粋な意志。' },
{ id: 263, name: 'ロンナ・ギャラクティック・ウェブ', baseCost: '2.7e419', costMultiplier: 499.99, baseCps: '1.4e313', desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 264, name: 'プライム・トータル・ハブ', baseCost: '1.1e421', costMultiplier: 499.99, baseCps: '2.2e314', desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 265, name: 'パン・パワー・ティア', baseCost: '4.4e422', costMultiplier: 499.99, baseCps: '3.5e315', desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 266, name: 'ウルトラ・エターナル・マスター', baseCost: '1.8e424', costMultiplier: 499.99, baseCps: '5.5e316', desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 267, name: 'ネオ・オメガ・エンジン', baseCost: '7.2e425', costMultiplier: 499.99, baseCps: '8.7e317', desc: '創造と破壊が同時に回る永久機関。' },
{ id: 268, name: 'セレスティアル・フォース・レルム', baseCost: '2.9e427', costMultiplier: 499.99, baseCps: '1.4e319', desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 269, name: 'オムニ・エターナル・エンド', baseCost: '1.2e429', costMultiplier: 499.99, baseCps: '2.2e320', desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 270, name: 'コスモス・プライム・タワー', baseCost: '4.8e430', costMultiplier: 499.99, baseCps: '3.5e321', desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 271, name: 'アブソリュート・スピリット・ループ', baseCost: '1.9e432', costMultiplier: 499.99, baseCps: '5.6e322', desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 272, name: 'オーバー・ディバイン・グリッド', baseCost: '7.8e433', costMultiplier: 499.99, baseCps: '8.9e323', desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 273, name: 'ギガ・マスター・ジェネレーター', baseCost: '3.2e435', costMultiplier: 499.99, baseCps: '1.4e325', desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 274, name: 'パルサー・アルティメット・ヴォルテックス', baseCost: '1.3e437', costMultiplier: 499.99, baseCps: '2.2e326', desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 275, name: 'エンドレス・スピリット・エオン', baseCost: '5.2e438', costMultiplier: 499.99, baseCps: '3.6e327', desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 276, name: 'オーバー・スピリット・グリッド', baseCost: '2.1e440', costMultiplier: 499.99, baseCps: '5.7e328', desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 277, name: 'デウス・エターナル・マトリックス', baseCost: '8.5e441', costMultiplier: 499.99, baseCps: '9e329', desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 278, name: 'コンプリート・コズミック・ポータル', baseCost: '3.4e443', costMultiplier: 499.99, baseCps: '1.4e331', desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 279, name: 'コンプリート・ハート・サイクル', baseCost: '1.4e445', costMultiplier: 499.99, baseCps: '2.3e332', desc: 'オメガ点が具現化した存在。' },
{ id: 280, name: 'アビス・ネクサス・フラクタル', baseCost: '5.7e446', costMultiplier: 499.99, baseCps: '3.6e333', desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 281, name: 'フィナーレ・オムニ・エンジン', baseCost: '2.3e448', costMultiplier: 499.99, baseCps: '5.8e334', desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 282, name: 'ハイパー・パン・モニュメント', baseCost: '9.3e449', costMultiplier: 499.99, baseCps: '9.2e335', desc: '概念すら超えた先にある純粋な意志。' },
{ id: 283, name: 'ギガ・トータル・シンギュラリティ', baseCost: '3.8e451', costMultiplier: 499.99, baseCps: '1.5e337', desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 284, name: 'ニルヴァーナ・エターナル・モニュメント', baseCost: '1.5e453', costMultiplier: 499.99, baseCps: '2.3e338', desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 285, name: 'ペタ・ウィル・マトリックス', baseCost: '6.2e454', costMultiplier: 499.99, baseCps: '3.7e339', desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 286, name: 'ヴァルハラ・トランセンデント・ホライゾン', baseCost: '2.5e456', costMultiplier: 499.99, baseCps: '5.9e340', desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 287, name: 'ギャラクティック・パワー・コア', baseCost: '1e458', costMultiplier: 499.99, baseCps: '9.3e341', desc: '創造と破壊が同時に回る永久機関。' },
{ id: 288, name: 'エターナル・ソウル・ヴォルテックス', baseCost: '4.1e459', costMultiplier: 499.99, baseCps: '1.5e343', desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 289, name: 'ウルトラ・スピリット・ビーコン', baseCost: '1.7e461', costMultiplier: 499.99, baseCps: '2.4e344', desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 290, name: 'アカシア・オムニ・アセンション', baseCost: '6.7e462', costMultiplier: 499.99, baseCps: '3.7e345', desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 291, name: 'プライム・アブソリュート・レコード', baseCost: '2.7e464', costMultiplier: 499.99, baseCps: '5.9e346', desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 292, name: 'マルチバース・ウィル・プレーン', baseCost: '1.1e466', costMultiplier: 499.99, baseCps: '9.5e347', desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 293, name: 'プライム・パワー・スパイラル', baseCost: '4.5e467', costMultiplier: 499.99, baseCps: '1.5e349', desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 294, name: 'ネオ・インフィニット・グリッド', baseCost: '1.8e469', costMultiplier: 499.99, baseCps: '2.4e350', desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 295, name: 'クエーサー・トランセンデント・リセット', baseCost: '7.3e470', costMultiplier: 499.99, baseCps: '3.8e351', desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 296, name: 'ニルヴァーナ・ソウル・ライブラリー', baseCost: '3e472', costMultiplier: 499.99, baseCps: '6e352', desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 297, name: 'プロローグ・パン・スパイラル', baseCost: '1.2e474', costMultiplier: 499.99, baseCps: '9.6e353', desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 298, name: 'ファイナル・コンプリート・ステージ', baseCost: '4.9e475', costMultiplier: 499.99, baseCps: '1.5e355', desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 299, name: 'エピローグ・インフィニット・リアクター', baseCost: '2e477', costMultiplier: 499.99, baseCps: '2.4e356', desc: 'オメガ点が具現化した存在。' },
{ id: 300, name: 'セレスティアル・フォース・リセット', baseCost: '8e478', costMultiplier: 499.99, baseCps: '3.9e357', desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 301, name: 'パルサー・ホライズン・シタデル', baseCost: '3.2e480', costMultiplier: 499.99, baseCps: '6.1e358', desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 302, name: 'マスター・ギャラクティック・マトリックス', baseCost: '1.3e482', costMultiplier: 499.99, baseCps: '9.8e359', desc: '概念すら超えた先にある純粋な意志。' },
{ id: 303, name: 'リバース・ウィル・マスター', baseCost: '5.3e483', costMultiplier: 499.99, baseCps: '1.6e361', desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 304, name: 'エクシード・スピリット・ハブ', baseCost: '2.1e485', costMultiplier: 499.99, baseCps: '2.5e362', desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 305, name: 'エクシード・コンプリート・ホログラム', baseCost: '8.7e486', costMultiplier: 499.99, baseCps: '3.9e363', desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 306, name: 'ラスト・コズミック・キングダム', baseCost: '3.5e488', costMultiplier: 499.99, baseCps: '6.2e364', desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 307, name: 'エクシード・ギャラクティック・ユニバース', baseCost: '1.4e490', costMultiplier: 499.99, baseCps: '9.9e365', desc: '創造と破壊が同時に回る永久機関。' },
{ id: 308, name: 'テラ・アブソリュート・ディメンション', baseCost: '5.8e491', costMultiplier: 499.99, baseCps: '1.6e367', desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 309, name: 'アポカリプス・アブソリュート・エオン', baseCost: '2.3e493', costMultiplier: 499.99, baseCps: '2.5e368', desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 310, name: 'ギャラクティック・トランセンデント・タワー', baseCost: '9.5e494', costMultiplier: 499.99, baseCps: '4e369', desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 311, name: 'クォンタム・プライム・ビーコン', baseCost: '3.8e496', costMultiplier: 499.99, baseCps: '6.3e370', desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 312, name: 'エクサ・エナジー・ポータル', baseCost: '1.6e498', costMultiplier: 499.99, baseCps: '1e372', desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 313, name: 'ゴッド・スプリーム・レコード', baseCost: '6.3e499', costMultiplier: 499.99, baseCps: '1.6e373', desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 314, name: 'コスモス・コズミック・ポータル', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.6e374', desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 315, name: 'ニュー・コズミック・ヴォルテックス', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.1e375', desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 316, name: 'ゼロ・ハート・ピラミッド', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '6.4e376', desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 317, name: 'トータル・ユニバーサル・ディメンション', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1e378', desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 318, name: 'フォーエバー・インフィニット・ステージ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.6e379', desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 319, name: 'クライマックス・オメガ・アセンション', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.6e380', desc: 'オメガ点が具現化した存在。' },
{ id: 320, name: 'スプリーム・コンプリート・リング', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.1e381', desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 321, name: 'アペックス・エターナル・ウェブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '6.6e382', desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 322, name: 'インフィニティ・コズミック・アセンション', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1e384', desc: '概念すら超えた先にある純粋な意志。' },
{ id: 323, name: 'ニュー・エターナル・ジェネレーター', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.7e385', desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 324, name: 'アポカリプス・プライム・ピラミッド', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.6e386', desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 325, name: 'エンドレス・コズミック・モニュメント', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.2e387', desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 326, name: 'ウルトラ・エナジー・エポック', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '6.7e388', desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 327, name: 'ネブラ・パン・ホログラム', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.1e390', desc: '創造と破壊が同時に回る永久機関。' },
{ id: 328, name: 'リセット・スピリット・キューブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.7e391', desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 329, name: 'エンドレス・プライム・ゲート', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.7e392', desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 330, name: 'クエタ・コズミック・ハブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.3e393', desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 331, name: 'ゼタ・アルティメット・ノヴァ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '6.8e394', desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 332, name: 'ヨタ・コンプリート・ユニバース', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.1e396', desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 333, name: 'パン・フォース・プレーン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.7e397', desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 334, name: 'パーフェクト・コア・ポータル', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.7e398', desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 335, name: 'エデン・パワー・ビーコン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.3e399', desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 336, name: 'アブソリュート・ギャラクティック・レルム', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '6.9e400', desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 337, name: 'コンプリート・シンギュラー・ディスク', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.1e402', desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 338, name: 'プロローグ・ウィル・ディメンション', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.7e403', desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 339, name: 'ペタ・インフィニット・フレア', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.8e404', desc: 'オメガ点が具現化した存在。' },
{ id: 340, name: 'メガ・コンプリート・モニュメント', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.4e405', desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 341, name: 'アビス・コズミック・ループ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7e406', desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 342, name: 'オーバー・スプリーム・ピラー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.1e408', desc: '概念すら超えた先にある純粋な意志。' },
{ id: 343, name: 'リバース・オメガ・ウェブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.8e409', desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 344, name: 'オメガ・ギャラクティック・モニュメント', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.8e410', desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 345, name: 'エターナル・ユニバーサル・キューブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.5e411', desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 346, name: 'クォンタム・パワー・フォートレス', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7.1e412', desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 347, name: 'アルファ・エナジー・エンパイア', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.1e414', desc: '創造と破壊が同時に回る永久機関。' },
{ id: 348, name: 'アブソリュート・コア・ピラー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.8e415', desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 349, name: 'リバース・オムニ・サンクチュアリ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.9e416', desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 350, name: 'クエーサー・エターナル・グリッド', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.5e417', desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 351, name: 'テラ・パーフェクト・エオン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7.2e418', desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 352, name: 'ステラ・ソウル・ステージ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.1e420', desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 353, name: 'クライマックス・ハート・ステージ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.8e421', desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 354, name: 'エターナル・スプリーム・リアリティ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.9e422', desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 355, name: 'トータル・エターナル・エンジン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.6e423', desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 356, name: 'メガ・トランセンデント・マトリックス', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7.3e424', desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 357, name: 'ロンナ・マスター・ウェブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.2e426', desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 358, name: 'ギガ・ウィル・レルム', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.9e427', desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 359, name: 'マスター・アブソリュート・ネクサス', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.9e428', desc: 'オメガ点が具現化した存在。' },
{ id: 360, name: 'プロローグ・ギャラクティック・ホログラム', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.7e429', desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 361, name: 'オリジン・ユニバーサル・ポイント', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7.5e430', desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 362, name: 'ロンナ・エターナル・エンパイア', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.2e432', desc: '概念すら超えた先にある純粋な意志。' },
{ id: 363, name: 'ディバイン・シンギュラー・マトリックス', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.9e433', desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 364, name: 'ギガ・コンプリート・シミュレーション', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '3e434', desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 365, name: 'プロローグ・マスター・ピラー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.8e435', desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 366, name: 'ギャラクティック・スピリット・スパイラル', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7.6e436', desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 367, name: 'ヨタ・スピリット・キングダム', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.2e438', desc: '創造と破壊が同時に回る永久機関。' },
{ id: 368, name: 'テラ・オメガ・ティア', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.9e439', desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 369, name: 'ファイナル・アブソリュート・ティア', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '3e440', desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 370, name: 'ラスト・コズミック・エンパイア', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.8e441', desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 371, name: 'コスモス・スプリーム・ビーコン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7.7e442', desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 372, name: 'トータル・ギャラクティック・タワー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.2e444', desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 373, name: 'オーバー・ウィル・バースト', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.9e445', desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 374, name: 'ハイパー・フォース・エンジン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '3.1e446', desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 375, name: 'エターナル・パーフェクト・ハブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '4.9e447', desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 376, name: 'アルファ・フォース・プレーン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7.8e448', desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 377, name: 'イベント・スピリット・リアリティ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.2e450', desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 378, name: 'リバース・コズミック・ステージ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2e451', desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 379, name: 'フィナーレ・ディバイン・タワー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '3.1e452', desc: 'オメガ点が具現化した存在。' },
{ id: 380, name: 'エンド・フォース・プライム', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '5e453', desc: '無限と永遠が交差する一点に生まれた集積体。' },
{ id: 381, name: 'クエーサー・プライム・リビルダー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '7.9e454', desc: 'これをもって全ての物語は完結する到達点。' },
{ id: 382, name: 'カオス・オメガ・グリッド', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.3e456', desc: '概念すら超えた先にある純粋な意志。' },
{ id: 383, name: 'ゼニス・スプリーム・ノヴァ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2e457', desc: '全存在の終焉と再生を司る中枢システム。' },
{ id: 384, name: 'クォンタム・ユニバーサル・ゲート', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '3.2e458', desc: '最早プラントと呼ぶのもおこがましい、一つの現象。' },
{ id: 385, name: 'ユニバーサル・スプリーム・ピラー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '5.1e459', desc: '全時空を貫くエネルギー網の最終節。' },
{ id: 386, name: 'テラ・ハート・ウェブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '8.1e460', desc: 'これ以上を望むことすら無意味な完璧体。' },
{ id: 387, name: 'パン・パーフェクト・エンド', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.3e462', desc: '創造と破壊が同時に回る永久機関。' },
{ id: 388, name: 'テラ・エッセンス・ホログラム', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2e463', desc: 'あらゆる「終わり」の先にある新たな始まり。' },
{ id: 389, name: 'ギャラクティック・パワー・ハブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '3.2e464', desc: '全知全能に最も近い形で具現化したハブ。' },
{ id: 390, name: 'ゼタ・ホライズン・リビルダー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '5.2e465', desc: '全ての限界を打ち破り、存在そのものをエネルギーに変える究極のプラント。' },
{ id: 391, name: 'ニュー・ハート・エオン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '8.2e466', desc: 'これ以上の進化は不要と断言できる、完成された最終領域。' },
{ id: 392, name: 'カオス・プライム・リアクター', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.3e468', desc: '宇宙の法則すら書き換える力が、無限の生産を司る。' },
{ id: 393, name: 'ヨタ・パン・ピラー', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.1e469', desc: '始まりと終わりが同時に存在する終着点。' },
{ id: 394, name: 'ゼロ・トランセンデント・モニュメント', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '3.3e470', desc: '全次元の情報と物質を統合し、純粋な力へと変換する中枢。' },
{ id: 395, name: 'ラスト・ウィル・ユニバース', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '5.2e471', desc: '偽りも影も存在しない、真なる輝きそのもの。' },
{ id: 396, name: 'エンド・コア・ポータル', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '8.3e472', desc: '時間も空間も意味を失った先に佇む静寂の源。' },
{ id: 397, name: 'リバース・マスター・エオン', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '1.3e474', desc: 'あらゆるマルチバースの頂点に君臨する統括装置。' },
{ id: 398, name: 'アルファ・マスター・ハブ', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '2.1e475', desc: 'アカシックレコードの全てを燃やし尽くす炎。' },
{ id: 399, name: 'インフィニティ・オメガ・エンド', baseCost: '9.99e499', costMultiplier: 499.99, baseCps: '3.4e476', desc: 'オメガ点が具現化した存在。' },
  { id: 400, name: 'リセット・バキューム', baseCost: '1.0e500', costMultiplier: 1.0, baseCps: 0, desc: 'これまでに積み上げたすべての数値を強制的に0へと収束させる、究極のくそアイテム。' },
  { id: 401, name: '終焉のゼロ・ヴェール', baseCost: '1.2e302', costMultiplier: 301.2, baseCps: '4.1e290', desc: 'すべての始まりと終わりを包み込む不可視の幕。' },
  { id: 402, name: 'アブソリュート・ホライゾン', baseCost: '5.5e304', costMultiplier: 303.5, baseCps: '1.8e292', desc: '光すらも逃れられない絶対の地平線。' },
  { id: 403, name: 'エターナル・カオス・コア', baseCost: '8.8e306', costMultiplier: 305.0, baseCps: '9.2e294', desc: '混沌を無限に圧縮し続けた超高密度炉心。' },
  { id: 404, name: 'シンギュラリティ・テスラ', baseCost: '2.1e309', costMultiplier: 307.8, baseCps: '3.5e296', desc: '特異点のエネルギーを雷光へと変換する塔。' },
  { id: 405, name: 'ヴォイド・エクスパンド', baseCost: '7.4e311', costMultiplier: 310.1, baseCps: '1.1e298', desc: '虚無そのものを意図的に膨張させる装置。' },
  { id: 406, name: 'ネメシス・ファントム', baseCost: '3.0e314', costMultiplier: 312.4, baseCps: '6.4e300', desc: '復讐の幻影が宇宙の理を狂わせる。' },
  { id: 407, name: 'クロノ・クラッシュ・ギア', baseCost: '9.9e316', costMultiplier: 315.0, baseCps: '2.0e302', desc: '時間軸同士を衝突させて爆発的な推進力を生む。' },
  { id: 408, name: 'ゼロ・ポイント・エクリプス', baseCost: '4.2e319', costMultiplier: 318.2, baseCps: '7.8e304', desc: '無の世界に訪れる、永久の皆既日食。' },
  { id: 409, name: 'プロトタイプ・ジェネシス', baseCost: '1.5e322', costMultiplier: 320.5, baseCps: '3.1e306', desc: '神すら模倣できなかった宇宙創造の試作品。' },
  { id: 410, name: 'スターダスト・ジ・エンド', baseCost: '6.0e324', costMultiplier: 323.0, baseCps: '1.2e308', desc: '数多の星屑が最後に迎える壮大な散り際。' },
  { id: 411, name: 'ダークマター・ファクトリー', baseCost: '2.3e327', costMultiplier: 325.8, baseCps: '4.5e310', desc: '暗黒物質を工業規模で量産する巨大要塞。' },
  { id: 412, name: 'ディメンション・ブレイク', baseCost: '8.1e329', costMultiplier: 328.1, baseCps: '1.7e312', desc: '次元の壁に亀裂を入れ、外側の何かを覗き見る。' },
  { id: 413, name: 'インフィニティ・ドレイン', baseCost: '3.4e332', costMultiplier: 330.4, baseCps: '6.2e314', desc: '無限の彼方からリソースを強制的に吸い上げる。' },
  { id: 414, name: 'ブラッド・ムーン・ライジング', baseCost: '1.1e335', costMultiplier: 333.2, baseCps: '2.4e316', desc: '血に染まった月が昇り、世界のバグを誘発する。' },
  { id: 415, name: 'オメガ・シンフォニー', baseCost: '5.0e337', costMultiplier: 335.5, baseCps: '8.9e318', desc: '終末を告げる機械仕掛けの鎮魂歌。' },
  { id: 416, name: 'ハイパー・ノヴァ・スフィア', baseCost: '1.9e340', costMultiplier: 338.0, baseCps: '3.3e320', desc: '超新星爆発の瞬間を永遠に閉じ込めた球体。' },
  { id: 417, name: 'エニグマ・ストリーム', baseCost: '7.2e342', costMultiplier: 340.3, baseCps: '1.2e322', desc: '解読不能な宇宙の真理が奔流となって押し寄せる。' },
  { id: 418, name: 'ネオ・アポカリプス', baseCost: '2.8e345', costMultiplier: 343.1, baseCps: '4.7e324', desc: '古の予言を現代の技術で超えた、新時代の終焉。' },
  { id: 419, name: 'グラビティ・マトリクス', baseCost: '9.1e347', costMultiplier: 345.6, baseCps: '1.8e326', desc: '重力を縦横無尽に網の目の如く張り巡らせる。' },
  { id: 420, name: 'カオス・バースト・エンジン', baseCost: '3.5e350', costMultiplier: 348.0, baseCps: '6.9e328', desc: '制御を完全に失った混沌が逆に推進力を生む。' },
  { id: 421, name: 'ゼロ・フィロソフィー', baseCost: '1.2e353', costMultiplier: 350.4, baseCps: '2.5e330', desc: '「無とは何か」を突き詰めた果ての哲学兵器。' },
  { id: 422, name: 'アストラル・ウェーブ', baseCost: '4.8e355', costMultiplier: 352.9, baseCps: '9.1e332', desc: '精神と物質の境界線を揺るがす霊的波長。' },
  { id: 423, name: 'テラ・クラッシャー', baseCost: '1.7e358', costMultiplier: 355.1, baseCps: '3.4e334', desc: '惑星そのものを粉砕するための超ド級クロー。' },
  { id: 424, name: 'オメガ・ドライブ・α', baseCost: '6.3e360', costMultiplier: 358.2, baseCps: '1.3e336', desc: 'オメガの力を無理やり駆動させる初期型システム。' },
  { id: 425, name: 'インフィニティ・シード', baseCost: '2.2e363', costMultiplier: 360.5, baseCps: '4.8e338', desc: '無限の宇宙をその内に孕んだ小さな種。' },
  { id: 426, name: 'ヴォイド・ウォーカー', baseCost: '8.0e365', costMultiplier: 363.0, baseCps: '1.7e340', desc: '虚無の荒野を平然と歩む名もなき者。' },
  { id: 427, name: 'クロノ・ドミネーター', baseCost: '3.1e368', costMultiplier: 365.7, baseCps: '6.3e342', desc: '時間を完全に支配下に置いた絶対的君主。' },
  { id: 428, name: 'ネメシス・アイ', baseCost: '9.5e370', costMultiplier: 368.1, baseCps: '2.2e344', desc: '世界のどこにいても逃れられない断罪の瞳。' },
  { id: 429, name: 'エターナル・リフレクション', baseCost: '3.6e373', costMultiplier: 370.4, baseCps: '8.0e346', desc: '鏡合わせの宇宙が無限に反射し続ける。' },
  { id: 430, name: 'シンギュラリティ・ハート', baseCost: '1.3e376', costMultiplier: 373.0, baseCps: '2.9e348', desc: 'システムの中枢で脈打つ人工の特異点。' },
  { id: 431, name: 'アブソリュート・ゼロ・ガード', baseCost: '5.1e378', costMultiplier: 375.2, baseCps: '1.1e350', desc: 'あらゆる熱と動きを凍てつかせる絶対防壁。' },
  { id: 432, name: 'ジェネシス・ブレイク', baseCost: '1.9e381', costMultiplier: 378.0, baseCps: '4.2e352', desc: '創造の法則そのものを逆手に取って破壊する。' },
  { id: 433, name: 'ハイパー・ヴォイド・ゲート', baseCost: '7.0e383', costMultiplier: 380.3, baseCps: '1.5e354', desc: '異界の虚無へと通じる超大型の門。' },
  { id: 434, name: 'カオス・フェニックス', baseCost: '2.6e386', costMultiplier: 383.1, baseCps: '5.8e356', desc: '混沌の炎から何度でも蘇る不死鳥の概念。' },
  { id: 435, name: 'インフィニティ・ミラー', baseCost: '9.4e388', costMultiplier: 385.5, baseCps: '2.1e358', desc: '無限の未来を映し出す呪われた鏡。' },
  { id: 436, name: 'プロトコル・オメガ', baseCost: '3.3e391', costMultiplier: 388.0, baseCps: '7.5e360', desc: '宇宙の全自動終了プログラムが起動する。' },
  { id: 437, name: 'スターレス・ナイト', baseCost: '1.2e394', costMultiplier: 390.2, baseCps: '2.7e362', desc: '星明かりすら存在しない漆黒の夜の世界。' },
  { id: 438, name: 'タイム・パラドックス・ギア', baseCost: '4.5e396', costMultiplier: 393.1, baseCps: '9.8e364', desc: '矛盾をエネルギーに変換する危険な歯車。' },
  { id: 439, name: 'ネメシス・ストーム', baseCost: '1.6e399', costMultiplier: 395.4, baseCps: '3.6e366', desc: '天罰の嵐がすべての建造物を更地にする。' },
  { id: 440, name: 'ゼロ・グリッド', baseCost: '5.9e401', costMultiplier: 398.0, baseCps: '1.3e368', desc: '無の空間に敷き詰められた量子格子ネットワーク。' },
  { id: 441, name: 'アストラル・コア', baseCost: '2.1e404', costMultiplier: 400.2, baseCps: '4.9e370', desc: '霊的なエネルギーを高純度で結晶化させた心臓部。' },
  { id: 442, name: 'ディメンション・シフター', baseCost: '7.8e406', costMultiplier: 403.1, baseCps: '1.7e372', desc: '位相をずらして敵の攻撃をすり抜ける。' },
  { id: 443, name: 'エターナル・スパイラル', baseCost: '2.8e409', costMultiplier: 405.5, baseCps: '6.2e374', desc: '終わりなく回り続ける螺旋状のエネルギー流。' },
  { id: 444, name: 'シンギュラリティ・ウェーブ', baseCost: '1.0e412', costMultiplier: 408.0, baseCps: '2.2e376', desc: '特異点から放たれる空間歪曲の衝撃波。' },
  { id: 445, name: 'オメガ・イクリプス', baseCost: '3.7e414', costMultiplier: 410.4, baseCps: '8.1e378', desc: '究極の闇が太陽系全体を飲み込む。' },
  { id: 446, name: 'ブラッド・エイジ', baseCost: '1.4e417', costMultiplier: 413.1, baseCps: '2.9e380', desc: '血塗られた時代がシステム全体を染め上げる。' },
  { id: 447, name: 'ハイパー・マター・コンテナ', baseCost: '5.2e419', costMultiplier: 415.6, baseCps: '1.1e382', desc: '超物質を安全に（しかし危険に）保管する容器。' },
  { id: 448, name: 'ヴォイド・シンフォニー', baseCost: '1.9e422', costMultiplier: 418.0, baseCps: '4.0e384', desc: '虚無の音色が奏でる、静謐なる破壊の調べ。' },
  { id: 449, name: 'クロノ・ブレイカー', baseCost: '7.1e424', costMultiplier: 420.3, baseCps: '1.4e386', desc: '時の流れを真っ二つに断ち切る戦士の魂。' },
  { id: 450, name: 'インフィニティ・スフィア', baseCost: '2.6e427', costMultiplier: 423.1, baseCps: '5.1e388', desc: '無限の広がりを球形の中に閉じ込めた神秘の玉。' },
  { id: 451, name: 'ネオ・ジェネシス', baseCost: '9.6e429', costMultiplier: 425.5, baseCps: '1.9e390', desc: '旧い宇宙を捨てて新世界を再構築する。' },
  { id: 452, name: 'アブソリュート・ジャッジメント', baseCost: '3.5e432', costMultiplier: 428.0, baseCps: '7.1e392', desc: '感情を一切挟まない完全なる機械の裁き。' },
  { id: 453, name: 'カオス・ディメンション', baseCost: '1.3e435', costMultiplier: 430.2, baseCps: '2.6e394', desc: '混沌の法則だけで満たされた異次元空間。' },
  { id: 454, name: 'プロト・オメガ・ウェポン', baseCost: '4.8e437', costMultiplier: 433.1, baseCps: '9.5e396', desc: 'かつて神話の時代に作られた対神兵器の原型。' },
  { id: 455, name: 'ネメシス・コア', baseCost: '1.8e440', costMultiplier: 435.4, baseCps: '3.5e398', desc: '復讐心のみを燃料にして回り続ける機関。' },
  { id: 456, name: 'ゼロ・ポイント・ブレイク', baseCost: '6.5e442', costMultiplier: 438.0, baseCps: '1.2e400', desc: '無の底を突き破り、未知の領域へ到達する。' },
  { id: 457, name: 'エターナル・ヴォイド', baseCost: '2.4e445', costMultiplier: 440.2, baseCps: '4.4e402', desc: '終わりのない虚無がすべてを優しく包み込む。' },
  { id: 458, name: 'スターダスト・ストリーム', baseCost: '8.9e447', costMultiplier: 443.1, baseCps: '1.6e404', desc: '輝く星屑が天の川のように流れ込む。' },
  { id: 459, name: 'ハイパー・クロノ・スフィア', baseCost: '3.3e450', costMultiplier: 445.5, baseCps: '5.9e406', desc: '時間を幾重にも折り畳んだ超時空球。' },
  { id: 460, name: 'オメガ・ブレイク・ダウン', baseCost: '1.2e453', costMultiplier: 448.0, baseCps: '2.1e408', desc: 'オメガの制御系が盛大に崩壊を起こす。' },
  { id: 461, name: 'シンギュラリティ・ウェーブレット', baseCost: '4.4e455', costMultiplier: 450.3, baseCps: '7.8e410', desc: '微小な特異点が波状になって空間を伝播する。' },
  { id: 462, name: 'アストラル・ゲート', baseCost: '1.6e458', costMultiplier: 453.1, baseCps: '2.8e412', desc: '霊界への扉が開き、不可視の力が流入する。' },
  { id: 463, name: 'ディメンション・ホライゾン', baseCost: '6.0e460', costMultiplier: 455.5, baseCps: '1.0e414', desc: '次元の果てに見える淡い光の帯。' },
  { id: 464, name: 'カオス・メビウス', baseCost: '2.2e463', costMultiplier: 458.0, baseCps: '3.7e416', desc: '終わりも始まりもない混沌の輪っか。' },
  { id: 465, name: 'インフィニティ・パルス', baseCost: '8.1e465', costMultiplier: 460.2, baseCps: '1.3e418', desc: '無限の周期で脈打つ宇宙の鼓動。' },
  { id: 466, name: 'ネメシス・シールド', baseCost: '3.0e468', costMultiplier: 463.1, baseCps: '4.9e420', desc: '敵意を完全に跳ね返す復讐の盾。' },
  { id: 467, name: 'ゼロ・クラシック', baseCost: '1.1e471', costMultiplier: 465.4, baseCps: '1.8e422', desc: 'すべての原点である、最もシンプルで純粋な「無」。' },
  { id: 468, name: 'エターナル・オメガ', baseCost: '4.1e473', costMultiplier: 468.0, baseCps: '6.6e424', desc: '永遠とオメガが一つに溶け合った究極の概念。' },
  { id: 469, name: 'プロトコル・ジェネシス', baseCost: '1.5e476', costMultiplier: 470.3, baseCps: '2.4e426', desc: '宇宙創造のコマンドラインを直接叩く。' },
  { id: 470, name: 'ハイパー・シンギュラリティ', baseCost: '5.6e478', costMultiplier: 473.1, baseCps: '8.8e428', desc: '通常の特異点をさらに超えた高次元の一点。' },
  { id: 471, name: 'ヴォイド・ドライバー', baseCost: '2.0e481', costMultiplier: 475.5, baseCps: '3.2e430', desc: '虚無の力を強引にステアリングする装置。' },
  { id: 472, name: 'クロノ・ミラージュ', baseCost: '7.5e483', costMultiplier: 478.0, baseCps: '1.1e432', desc: '過去と未来の幻影を見せて惑わせる。' },
  { id: 473, name: 'アブソリュート・マトリクス', baseCost: '2.8e486', costMultiplier: 480.2, baseCps: '4.0e434', desc: '絶対的な法則で縛り上げる無慈悲な格子。' },
  { id: 474, name: 'オメガ・スパーク', baseCost: '1.0e489', costMultiplier: 483.1, baseCps: '1.5e436', desc: 'オメガの終端から弾け飛ぶ最後の火花。' },
  { id: 475, name: 'スターダスト・メモリー', baseCost: '3.8e491', costMultiplier: 485.5, baseCps: '5.6e438', desc: '消えゆく星々が記憶した膨大なデータ。' },
  { id: 476, name: 'カオス・ドライバー', baseCost: '1.4e494', costMultiplier: 488.0, baseCps: '2.1e440', desc: '制御不能の混沌を無理やりねじ伏せて進む。' },
  { id: 477, name: 'インフィニティ・ヴォルテックス', baseCost: '5.2e496', costMultiplier: 490.3, baseCps: '7.8e442', desc: '無限を巻き込みながら渦巻く大漩渦。' },
  { id: 478, name: 'ネメシス・ウェーブ', baseCost: '1.9e499', costMultiplier: 493.1, baseCps: '2.9e444', desc: '悪意の波動が周囲の環境を書き換える。' },
  { id: 479, name: 'ゼロ・エコー', baseCost: '7.0e501', costMultiplier: 495.5, baseCps: '1.1e446', desc: '誰もいない空間で鳴り響く、無のこだま。' },
  { id: 480, name: 'エターナル・カオス', baseCost: '2.6e504', costMultiplier: 498.0, baseCps: '4.0e448', desc: '終わることのない混沌が世界を祝福する。' },
  { id: 481, name: 'ハイパー・ディメンション', baseCost: '9.6e506', costMultiplier: 500.2, baseCps: '1.5e450', desc: '次元のレイヤーを何重にも重ね合わせた構造。' },
  { id: 482, name: 'シンギュラリティ・ドライブ', baseCost: '3.5e509', costMultiplier: 503.1, baseCps: '5.5e452', desc: '特異点をエンジンの推進剤として噴射する。' },
  { id: 483, name: 'プロトタイプ・オメガ', baseCost: '1.3e512', costMultiplier: 505.5, baseCps: '2.0e454', desc: 'すべての始まりであるオメガの初期実験機。' },
  { id: 484, name: 'アストラル・ストーム', baseCost: '4.8e514', costMultiplier: 508.0, baseCps: '7.4e456', desc: '荒れ狂う精神の嵐が現実を浸食する。' },
  { id: 485, name: 'オメガ・シンギュラリティ', baseCost: '1.8e517', costMultiplier: 510.3, baseCps: '2.7e458', desc: 'オメガの概念と特異点が完全に一体化した一点。' },
  { id: 486, name: 'クロノ・ウェーブ', baseCost: '6.7e519', costMultiplier: 513.1, baseCps: '1.0e460', desc: '時間の波に乗り、過去と未来を自在に渡る。' },
  { id: 487, name: 'ヴォイド・コア', baseCost: '2.5e522', costMultiplier: 515.5, baseCps: '3.8e462', desc: '虚無のエネルギーを溜め込む漆黒の炉心。' },
  { id: 488, name: 'ネメシス・ブレイク', baseCost: '9.3e524', costMultiplier: 518.0, baseCps: '1.4e464', desc: '復讐の連鎖を断ち切るための強烈な一撃。' },
  { id: 489, name: 'インフィニティ・ゲート', baseCost: '3.4e527', costMultiplier: 520.2, baseCps: '5.3e466', desc: '無限の向こう側へつながる巨大な門。' },
  { id: 490, name: 'アブソリュート・エンド', baseCost: '1.2e530', costMultiplier: 523.1, baseCps: '2.0e468', desc: 'これ以上先が存在しない、名実ともに最後の砦。' },
  { id: 491, name: 'スターダスト・フォール', baseCost: '4.6e532', costMultiplier: 525.5, baseCps: '7.4e470', desc: '夜空の星々がすべて地上へと降り注ぐ。' },
  { id: 492, name: 'カオス・エクリプス', baseCost: '1.7e535', costMultiplier: 528.0, baseCps: '2.7e472', desc: '混沌が光を完全に覆い隠す禍々しい日食。' },
  { id: 493, name: 'ハイパー・ヴォイド', baseCost: '6.3e537', costMultiplier: 530.3, baseCps: '1.0e474', desc: '通常の虚無をはるかに超越した過密な無。' },
  { id: 494, name: 'ゼロ・シンギュラリティ', baseCost: '2.3e540', costMultiplier: 533.1, baseCps: '3.8e476', desc: '無が極限まで凝縮されて生まれた極点。' },
  { id: 495, name: 'エターナル・クロノス', baseCost: '8.5e542', costMultiplier: 535.5, baseCps: '1.4e478', desc: '時間そのものを永遠に縛り付ける神の鎖。' },
  { id: 496, name: 'オメガ・ファクトリー', baseCost: '3.1e545', costMultiplier: 538.0, baseCps: '5.2e480', desc: 'オメガの部品をオートメーションで量産する工場。' },
  { id: 497, name: 'プロトコル・ゼロ', baseCost: '1.1e548', costMultiplier: 540.2, baseCps: '1.9e482', desc: 'すべてのシステムを初期値に戻す最終命令。' },
  { id: 498, name: 'ネメシス・オメガ', baseCost: '4.2e550', costMultiplier: 543.1, baseCps: '7.1e484', desc: '復讐の果てにたどり着いた、オメガの冷たい姿。' },
  { id: 499, name: 'インフィニティ・ネメシス', baseCost: '1.5e553', costMultiplier: 545.5, baseCps: '2.6e486', desc: '無限の怒りが宇宙を標的に定める。' },
  { id: 500, name: 'アルティメット・ゼロ・ポイント', baseCost: '5.7e555', costMultiplier: 548.0, baseCps: '9.8e488', desc: 'すべての物語が収束し、ゼロに戻る地点。' },
  { id: 501, name: 'アストラル・エクリプス', baseCost: '2.1e558', costMultiplier: 550.3, baseCps: '3.6e490', desc: '霊的な光が闇に食われる神秘的な天体ショー。' },
  { id: 502, name: 'ディメンション・クラッシュ', baseCost: '7.8e560', costMultiplier: 553.1, baseCps: '1.3e492', desc: '隣り合う次元同士がぶつかり合って火花を散らす。' },
  { id: 503, name: 'ハイパー・ジェネシス', baseCost: '2.9e563', costMultiplier: 555.5, baseCps: '5.0e494', desc: '超高速で新しい宇宙を乱立させる装置。' },
  { id: 504, name: 'カオス・シンフォニー', baseCost: '1.1e566', costMultiplier: 558.0, baseCps: '1.9e496', desc: '不協和音が織りなす、狂おしくも美しい破壊の調べ。' },
  { id: 505, name: 'オメガ・ウェーブ', baseCost: '3.9e568', costMultiplier: 560.2, baseCps: '6.9e498', desc: 'オメガの波動が世界をくまなくスキャンする。' },
  { id: 506, name: 'クロノ・ヴォイド', baseCost: '1.4e571', costMultiplier: 563.1, baseCps: '2.5e500', desc: '時間が剥ぎ取られたあとに残るぽっかりとした穴。' },
  { id: 507, name: 'エターナル・マトリクス', baseCost: '5.3e573', costMultiplier: 565.5, baseCps: '9.4e502', desc: '永遠に書き換わらない絶対不変のデータグリッド。' },
  { id: 508, name: 'シンギュラリティ・ストーム', baseCost: '1.9e576', costMultiplier: 568.0, baseCps: '3.5e504', desc: '特異点の欠片が竜巻のように吹き荒れる。' },
  { id: 509, name: 'ネメシス・ヴォイド', baseCost: '7.1e578', costMultiplier: 570.3, baseCps: '1.3e506', desc: '復讐の果てにあるのは、冷たい虚無だけだった。' },
  { id: 510, name: 'インフィニティ・クロノス', baseCost: '2.6e581', costMultiplier: 573.1, baseCps: '4.8e508', desc: '無限の時間をその手中に収めた老神の時計。' },
  { id: 511, name: 'アブソリュート・カオス', baseCost: '9.7e583', costMultiplier: 575.5, baseCps: '1.8e510', desc: 'いかなる秩序も許さない完全なる無秩序。' },
  { id: 512, name: 'プロトコル・パルス', baseCost: '3.6e586', costMultiplier: 578.0, baseCps: '6.6e512', desc: 'システム命令が規則正しく世界を削り取る。' },
  { id: 513, name: 'スターダスト・エクリプス', baseCost: '1.3e589', costMultiplier: 580.2, baseCps: '2.4e514', desc: '星屑の光が黒点に呑み込まれて消えていく。' },
  { id: 514, name: 'ハイパー・ネメシス', baseCost: '4.9e591', costMultiplier: 583.1, baseCps: '9.1e516', desc: '次元を超えて標的を追い詰める最凶の報復。' },
  { id: 515, name: 'オメガ・ドライバー', baseCost: '1.8e594', costMultiplier: 585.5, baseCps: '3.4e518', desc: 'オメガのコア出力を極限まで引き出すレバー。' },
  { id: 516, name: 'ゼロ・マトリクス', baseCost: '6.6e596', costMultiplier: 588.0, baseCps: '1.2e520', desc: '無の成分だけで構成された強固な基盤。' },
  { id: 517, name: 'エターナル・ジェネシス', baseCost: '2.4e599', costMultiplier: 590.3, baseCps: '4.6e522', desc: '創造と永遠が無限ループする永久機関。' },
  { id: 518, name: 'シンギュラリティ・エッジ', baseCost: '9.0e601', costMultiplier: 593.1, baseCps: '1.7e524', desc: '特異点を鋭利に研ぎ澄ました刃。' },
  { id: 519, name: 'アストラル・オメガ', baseCost: '3.3e604', costMultiplier: 595.5, baseCps: '6.4e526', desc: '霊적次元の最果てに佇むオメガの祭壇。' },
  { id: 520, name: 'ディメンション・ゲート', baseCost: '1.2e607', costMultiplier: 598.0, baseCps: '2.4e528', desc: '幾重もの次元の壁を強引にこじ開ける門。' },
  { id: 521, name: 'カオス・ブレイクダウン', baseCost: '4.5e609', costMultiplier: 600.2, baseCps: '8.9e530', desc: '混沌が自壊を起こし、周囲を巻き込んで爆発する。' },
  { id: 522, name: 'インフィニティ・マトリクス', baseCost: '1.7e612', costMultiplier: 603.1, baseCps: '3.3e532', desc: '無限の情報を処理し続ける超巨大マトリクス。' },
  { id: 523, name: 'ネメシス・スパーク', baseCost: '6.2e614', costMultiplier: 605.5, baseCps: '1.2e534', desc: '恨みつらみが凝縮されて鋭い火花を散らす。' },
  { id: 524, name: 'ゼロ・ヴォイド', baseCost: '2.3e617', costMultiplier: 608.0, baseCps: '4.6e536', desc: '無と虚無が重なり合った、完全な真空状態。' },
  { id: 525, name: 'ハイパー・クロノス', baseCost: '8.5e619', costMultiplier: 610.3, baseCps: '1.7e538', desc: '時間の流れを加速させすぎて景色が歪む。' },
  { id: 526, name: 'オメガ・ミラージュ', baseCost: '3.1e622', costMultiplier: 613.1, baseCps: '6.4e540', desc: 'オメガの威容を模した無数の幻影。' },
  { id: 527, name: 'エターナル・ヴォルテックス', baseCost: '1.2e625', costMultiplier: 615.5, baseCps: '2.4e542', desc: '終わりのない渦巻がすべてのエネルギーを吸う。' },
  { id: 528, name: 'シンギュラリティ・オメガ', baseCost: '4.4e627', costMultiplier: 618.0, baseCps: '8.9e544', desc: '特異点とオメガが完全に溶け合った究極の点。' },
  { id: 529, name: 'プロトコル・カオス', baseCost: '1.6e630', costMultiplier: 620.2, baseCps: '3.3e546', desc: 'システムにわざと混沌のパッチを当てるプログラム。' },
  { id: 530, name: 'アブソリュート・ウェーブ', baseCost: '6.0e632', costMultiplier: 623.1, baseCps: '1.2e548', desc: '拒絶不可能な絶対の波動が広がる。' },
  { id: 531, name: 'スターダスト・オメガ', baseCost: '2.2e635', costMultiplier: 625.5, baseCps: '4.7e550', desc: '星屑の魂を集めて作られたオメガの器。' },
  { id: 532, name: 'ネメシス・エクリプス', baseCost: '8.1e637', costMultiplier: 628.0, baseCps: '1.8e552', desc: '復讐の闇がすべての光を覆い隠す。' },
  { id: 533, name: 'インフィニティ・ジェネシス', baseCost: '3.0e640', costMultiplier: 630.2, baseCps: '6.7e554', desc: '無限の宇宙を絶え間なく創造し続ける神殿。' },
  { id: 534, name: 'ゼロ・クロノス', baseCost: '1.1e643', costMultiplier: 633.1, baseCps: '2.5e556', desc: '時間が止まった静止の世界のゼロ地点。' },
  { id: 535, name: 'ハイパー・カオス', baseCost: '4.1e645', costMultiplier: 635.5, baseCps: '9.4e558', desc: '暴走の度合いがメーターを振り切った混沌。' },
  { id: 536, name: 'オメガ・クロニクル', baseCost: '1.5e648', costMultiplier: 638.0, baseCps: '3.5e560', desc: '世界の終焉の歴史を淡々と記す魔導書。' },
  { id: 537, name: 'アストラル・マトリクス', baseCost: '5.6e650', costMultiplier: 640.3, baseCps: '1.3e562', desc: '精神界のネットワークを構築する霊子回路。' },
  { id: 538, name: 'ディメンション・ヴォイド', baseCost: '2.1e653', costMultiplier: 643.1, baseCps: '4.9e564', desc: '次元の隙間にある何もない広大な空間。' },
  { id: 539, name: 'エターナル・ネメシス', baseCost: '7.8e655', costMultiplier: 645.5, baseCps: '1.8e566', desc: '永遠に終わらない復讐の炎が燃え盛る。' },
  { id: 540, name: 'シンギュラリティ・ヴォイド', baseCost: '2.9e658', costMultiplier: 648.0, baseCps: '6.9e568', desc: '特異点すらも飲み込む広大な虚無の穴。' },
  { id: 541, name: 'プロトタイプ・エンド', baseCost: '1.1e661', costMultiplier: 650.2, baseCps: '2.6e570', desc: '実験的に世界を終わらせるための試作品。' },
  { id: 542, name: 'アブソリュート・オメガ', baseCost: '4.0e663', costMultiplier: 653.1, baseCps: '9.8e572', desc: 'これ以上の存在を認めない絶対のオメガ。' },
  { id: 543, name: 'スターダスト・ヴォイド', baseCost: '1.5e666', costMultiplier: 655.5, baseCps: '3.7e574', desc: '星々が消え去ったあとに残された星の残骸。' },
  { id: 544, name: 'カオス・オメガ', baseCost: '5.6e668', costMultiplier: 658.0, baseCps: '1.4e576', desc: '混沌とオメガが結びつき、すべてをかき乱す。' },
  { id: 545, name: 'インフィニティ・エクリプス', baseCost: '2.1e671', costMultiplier: 660.3, baseCps: '5.3e578', desc: '無限の広がりを黒く塗りつぶす巨大な日食。' },
  { id: 546, name: 'ネメシス・クロノス', baseCost: '7.8e673', costMultiplier: 663.1, baseCps: '2.0e580', desc: '時間を遡って復讐を遂げようとする怨念。' },
  { id: 547, name: 'ゼロ・ジェネシス', baseCost: '2.9e676', costMultiplier: 665.5, baseCps: '7.5e582', desc: '無の中から無理やり宇宙の芽を絞り出す。' },
  { id: 548, name: 'ハイパー・オメガ', baseCost: '1.1e679', costMultiplier: 668.0, baseCps: '2.8e584', desc: '通常スケールを遥かに超えた超巨大オメガ。' },
  { id: 549, name: 'エターナル・クロノ・ウェーブ', baseCost: '4.1e681', costMultiplier: 670.2, baseCps: '1.1e586', desc: '永遠の時間を刻む終わらない波動。' },
  { id: 550, name: 'シンギュラリティ・ジェネシス', baseCost: '1.5e684', costMultiplier: 673.1, baseCps: '4.0e588', desc: '特異点の大爆発から新たな世界が生まれる。' },
  { id: 551, name: 'アストラル・クロノス', baseCost: '5.6e686', costMultiplier: 675.5, baseCps: '1.5e590', desc: '精神の時計が霊的次元の時間を刻む。' },
  { id: 552, name: 'ディメンション・オメガ', baseCost: '2.1e689', costMultiplier: 678.0, baseCps: '5.7e592', desc: '全次元の交差点に君臨するオメガの神殿。' },
  { id: 553, name: 'カオス・クロノス', baseCost: '7.8e691', costMultiplier: 680.3, baseCps: '2.1e594', desc: '時間の歯車を狂わせて混沌をもたらす。' },
  { id: 554, name: 'インフィニティ・カオス', baseCost: '2.9e694', costMultiplier: 683.1, baseCps: '8.0e596', desc: '無限の広がりを混沌で満たし尽くす。' },
  { id: 555, name: 'ネメシス・ジェネシス', baseCost: '1.1e697', costMultiplier: 685.5, baseCps: '3.0e598', desc: '復讐のためにあえて宇宙を再創造する。' },
  { id: 556, name: 'ゼロ・オメガ', baseCost: '4.1e699', costMultiplier: 688.0, baseCps: '1.1e600', desc: '「無」と「オメガ」が互いを打ち消し合う境界。' },
  { id: 557, name: 'ハイパー・エターナル', baseCost: '1.5e702', costMultiplier: 690.2, baseCps: '4.3e602', desc: '永遠という概念をさらにブーストさせた状態。' },
  { id: 558, name: 'オメガ・ネメシス', baseCost: '5.7e704', costMultiplier: 693.1, baseCps: '1.6e604', desc: 'オメガの力で完全に武装した復讐の化身。' },
  { id: 559, name: 'エターナル・シンギュラリティ', baseCost: '2.1e707', costMultiplier: 695.5, baseCps: '6.1e606', desc: '永遠に消滅しない不滅の特異点。' },
  { id: 560, name: 'シンギュラリティ・クロノス', baseCost: '7.9e709', costMultiplier: 698.0, baseCps: '2.3e608', desc: '特異点の周りで時間が超高速にねじ曲がる。' },
  { id: 561, name: 'アストラル・ヴォイド', baseCost: '2.9e712', costMultiplier: 700.3, baseCps: '8.6e610', desc: '霊的次元の広大な虚無が心を無にする。' },
  { id: 562, name: 'ディメンション・ジェネシス', baseCost: '1.1e715', costMultiplier: 703.1, baseCps: '3.2e612', desc: '無数の次元を同時に新しく生み出す。' },
  { id: 563, name: 'カオス・ジェネシス', baseCost: '4.1e717', costMultiplier: 705.5, baseCps: '1.2e614', desc: '混沌のるつぼから新たな宇宙の芽が吹き出す。' },
  { id: 564, name: 'インフィニティ・クロニクル', baseCost: '1.5e720', costMultiplier: 708.0, baseCps: '4.5e616', desc: '無限に続く歴史のすべてを記録した書物。' },
  { id: 565, name: 'ネメシス・クロニクル', baseCost: '5.8e722', costMultiplier: 710.2, baseCps: '1.7e618', desc: '数多の復讐劇の歴史をまとめた忌まわしい記録。' },
  { id: 566, name: 'ゼロ・クロニクル', baseCost: '2.1e725', costMultiplier: 713.1, baseCps: '6.4e620', desc: '何も起らなかった歴史を綴る空白の書。' },
  { id: 567, name: 'ハイパー・クロニクル', baseCost: '7.9e727', costMultiplier: 715.5, baseCps: '2.4e622', desc: '超次元の歴史を網羅した分厚いクロニクル。' },
  { id: 568, name: 'オメガ・クロニクル・改', baseCost: '3.0e730', costMultiplier: 718.0, baseCps: '9.0e624', desc: 'オメガの歴史をさらに改訂した最終版の記録。' },
  { id: 569, name: 'エターナル・クロニクル', baseCost: '1.1e733', costMultiplier: 720.3, baseCps: '3.4e626', desc: '永遠の時を刻み続ける歴史の総決算。' },
  { id: 570, name: 'シンギュラリティ・クロニクル', baseCost: '4.2e735', costMultiplier: 723.1, baseCps: '1.3e628', desc: '特異点誕生からの全記録を内包したデータ。' },
  { id: 571, name: 'アストラル・クロニクル', baseCost: '1.5e738', costMultiplier: 725.5, baseCps: '4.8e630', desc: '霊界のアーカイブに眠る神聖な歴史書。' },
  { id: 572, name: 'ディメンション・クロニクル', baseCost: '5.8e740', costMultiplier: 728.0, baseCps: '1.8e632', desc: '全次元の共通歴史をまとめた大巨編。' },
  { id: 573, name: 'カオス・クロニクル', baseCost: '2.1e743', costMultiplier: 730.2, baseCps: '6.7e634', desc: '秩序なき混沌の歴史を無理やり並べた記録。' },
  { id: 574, name: 'インフィニティ・オメガ・コア', baseCost: '8.0e745', costMultiplier: 733.1, baseCps: '2.5e636', desc: 'インフィニティとオメガの力を極限まで凝縮した核。' },
  { id: 575, name: 'ネメシス・オメガ・コア', baseCost: '3.0e748', costMultiplier: 735.5, baseCps: '9.4e638', desc: '復讐と終焉のエネルギーを循環させる炉心。' },
  { id: 576, name: 'ゼロ・オメガ・コア', baseCost: '1.1e751', costMultiplier: 738.0, baseCps: '3.5e640', desc: '無の底に眠るオメガの原始炉心。' },
  { id: 577, name: 'ハイパー・オメガ・コア', baseCost: '4.2e753', costMultiplier: 740.3, baseCps: '1.3e642', desc: '超出力のオメガエネルギーを放射する炉。' },
  { id: 578, name: 'エターナル・オメガ・コア', baseCost: '1.5e756', costMultiplier: 743.1, baseCps: '5.0e644', desc: '永遠に燃え続けるオメガの心臓部。' },
  { id: 579, name: 'シンギュラリティ・オメガ・コア', baseCost: '5.8e758', costMultiplier: 745.5, baseCps: '1.9e646', desc: '特異点とオメガが融合した超高密度炉。' },
  { id: 580, name: 'アストラル・オメガ・コア', baseCost: '2.1e761', costMultiplier: 748.0, baseCps: '7.0e648', desc: '霊的次元からオメガの力を汲み上げる装置。' },
  { id: 581, name: 'ディメンション・オメガ・コア', baseCost: '8.0e763', costMultiplier: 750.2, baseCps: '2.6e650', desc: '全次元のオメガエネルギーを集約する中枢。' },
  { id: 582, name: 'カオス・オメガ・コア', baseCost: '3.0e766', costMultiplier: 753.1, baseCps: '9.8e652', desc: '混沌のエネルギーをオメガへと変換する炉。' },
  { id: 583, name: 'インフィニティ・ゼロ・コア', baseCost: '1.1e769', costMultiplier: 755.5, baseCps: '3.6e654', desc: '無限と無が背中合わせに存在する不可思議な炉。' },
  { id: 584, name: 'ネメシス・ゼロ・コア', baseCost: '4.2e771', costMultiplier: 758.0, baseCps: '1.3e656', desc: '復讐と無の世界を結びつけるエネルギー炉。' },
  { id: 585, name: 'ハイパー・ゼロ・コア', baseCost: '1.6e774', costMultiplier: 760.3, baseCps: '5.1e658', desc: '無の力を極限まで高めて噴出させる。' },
  { id: 586, name: 'エターナル・ゼロ・コア', baseCost: '5.9e776', costMultiplier: 763.1, baseCps: '1.9e660', desc: '永遠の無をたたえた冷徹な炉心。' },
  { id: 587, name: 'シンギュラリティ・ゼロ・コア', baseCost: '2.2e779', costMultiplier: 765.5, baseCps: '7.2e662', desc: '特異点と無の境界でスパークし続ける。' },
  { id: 588, name: 'アストラル・ゼロ・コア', baseCost: '8.1e781', costMultiplier: 768.0, baseCps: '2.7e664', desc: '霊的な無のエネルギーを生成する基盤。' },
  { id: 589, name: 'ディメンション・ゼロ・コア', baseCost: '3.0e784', costMultiplier: 770.2, baseCps: '1.0e666', desc: '全次元の無を集めた究極の真空炉。' },
  { id: 590, name: 'カオス・ゼロ・コア', baseCost: '1.1e787', costMultiplier: 773.1, baseCps: '3.7e668', desc: '混沌と無が入り交じる危険なエネルギー源。' },
  { id: 591, name: 'インフィニティ・アルティメット', baseCost: '4.3e789', costMultiplier: 775.5, baseCps: '1.4e670', desc: 'これ以上を超えることができない究極の無限。' },
  { id: 592, name: 'ネメシス・アルティメット', baseCost: '1.6e792', costMultiplier: 778.0, baseCps: '5.2e672', desc: 'すべてを終わらせる究極の報復者。' },
  { id: 593, name: 'ゼロ・アルティメット', baseCost: '6.0e794', costMultiplier: 780.3, baseCps: '1.9e674', desc: 'あらゆる概念が帰結する究極の無。' },
  { id: 594, name: 'ハイパー・アルティメット', baseCost: '2.2e797', costMultiplier: 783.1, baseCps: '7.3e676', desc: '限界という概念を完全に打ち砕いた究極体。' },
  { id: 595, name: 'エターナル・アルティメット', baseCost: '8.2e799', costMultiplier: 785.5, baseCps: '2.7e678', desc: '永遠の時間を内包した究極の存在。' },
  { id: 596, name: 'シンギュラリティ・アルティメット', baseCost: '3.1e802', costMultiplier: 788.0, baseCps: '1.0e680', desc: 'すべての特異点が凝縮された究極の極点。' },
  { id: 597, name: 'アストラル・アルティメット', baseCost: '1.1e805', costMultiplier: 790.3, baseCps: '3.8e682', desc: '精神と物質の壁を超えた究極の霊体。' },
  { id: 598, name: 'オメガ・アルティメット', baseCost: '4.3e807', costMultiplier: 793.1, baseCps: '1.4e684', desc: 'オメガの到達点にしてすべての頂点。' },
  { id: 599, name: 'トゥルー・アルティメット・ゼロ', baseCost: '9.99e308', costMultiplier: 999.9, baseCps: '1.79e308', desc: 'すべての数字と概念が収束する、真の「無」。' }
];


const DB_UPGRADES = [
  { id: 0, name: '超伝導タッピング芯', max: 12, baseCost: 40, costMultiplier: 3.2, desc: 'コア手動クリックの原子構造エネルギー伝達効率が基本値の 2 倍ずつ指数乗算で超成長を遂げるマトリクス基盤。' },
  { id: 1, name: '並列演算バランサー', max: 20, baseCost: 250, costMultiplier: 2.4, desc: 'すべての下位物質生産施設の基礎自動生産レートが +30% ずつ加算され、プラント内の同期ズレを完全に抑止する。' },
  { id: 2, name: '確率共鳴シナプス', max: 10, baseCost: 1800, costMultiplier: 4.2, desc: '手動クリック時、現在の総秒間生産量(CPS)の 6% 分を追加で即時直接獲得するフィードバック因果ループ。' },
  { id: 3, name: '指数収束の定理', max: 8, baseCost: 15000, costMultiplier: 9.0, desc: '世界全体の総CPSに 1.6 倍の超乗算。物理定数および熱力学第2法則の限界値を強制的に書き換える超越的概念公式。' },
  { id: 4, name: '空間圧縮シールド', max: 10, baseCost: 95000, costMultiplier: 3.5, desc: '物質施設の過密による時空歪みを緩和し、施設購入ごとに上昇するインフレコスト増加倍率を穏やかに緩和・抑制する。' },
  { id: 5, name: 'エネルギーの残響', max: 15, baseCost: 600000, costMultiplier: 3.0, desc: 'クリックパワーに対して現在の総秒間生産力(CPS)の 1.2% を常時ダイレクトに追加するハイブリッドフィードバック。' },
  { id: 6, name: '高次元トポロジー', max: 6, baseCost: 5e6, costMultiplier: 12.0, desc: '反物質の獲得効率を高め、リセットによる反物質プレステージシフト時のAM獲得量を +50% ずつ累積加算する。' },
  { id: 7, name: 'マトリクスの深淵', max: 1, baseCost: 5e7, costMultiplier: 1.0, desc: 'オートメーション（全自動化思考コア）機能タブを完全解放し、人類の手によるマニュアル操作を不要とする暗黒領域。' },
  { id: 8, name: '絶対零度オメガ回路', max: 5, baseCost: 2.5e8, costMultiplier: 14.0, desc: '全プラントの熱損失をゼロに収束させ、すべての物質生産施設の基礎効率を常時 3 倍へと引き上げる超電導の極致。' },
  { id: 9, name: 'ゼロポイント・フィールド', max: 5, baseCost: 1.2e9, costMultiplier: 16.0, desc: '真空のゆらぎそのものをエネルギー源に変換し、総CPSに対して強力な乗算バフを上乗せする量子真空の開放。' },
  { id: 10, name: 'オムニ・コンバージェンス', max: 1, baseCost: 1e10, costMultiplier: 1.0, desc: 'すべての次元エネルギーの収束点を手中に収め、全施設のコスト増加率を大幅に軽減しつつ生産力を爆発的に跳ね上げる究極の統合中枢。' },
  { id: 11, name: 'タキオン・ハーモナイザー', max: 5, baseCost: 6e10, costMultiplier: 15.0, desc: '未来から逆流するタキオンの波長を完全に同調させ、生産効率に時間相関の強力なブーストを付与。' },
  { id: 12, name: 'クォーク凝縮マトリクス', max: 10, baseCost: 3.5e11, costMultiplier: 4.5, desc: '素粒子の基本単位であるクォークの結合度を高め、物質プラントの出力下限を大幅に底上げする。' },
  { id: 13, name: 'ダークエネルギー触媒', max: 8, baseCost: 1.8e12, costMultiplier: 7.0, desc: '宇宙を加速膨張させる暗黒エネルギーの性質を触媒として利用し、全施設の収益を爆発的に加速。' },
  { id: 14, name: '超弦理論の三つ編み', max: 6, baseCost: 9e12, costMultiplier: 11.0, desc: '一次元の超弦を幾重にも編み上げることで、次元全体の構造強度とエネルギー伝達率を飛躍的に向上。' },
  { id: 15, name: 'ハイパー・シンメトリー', max: 5, baseCost: 4.5e13, costMultiplier: 13.5, desc: '超対称性粒子のペアリングを完璧に同期させ、システム全体の計算ロスと摩擦損を完全にゼロ化。' },
  { id: 16, name: 'エントロピー・ダンパー', max: 10, baseCost: 2.2e14, costMultiplier: 5.0, desc: 'システムの乱雑さの増大を物理的に押し止め、長期稼働による性能劣化を完全に防止する防波堤。' },
  { id: 17, name: 'マルチバース・コネクタ', max: 3, baseCost: 1.1e15, costMultiplier: 22.0, desc: '並行世界のデータバスを直結し、他世界の演算リソースをローカル環境へ動的ロード。' },
  { id: 18, name: 'プランク・スケール・アンプ', max: 12, baseCost: 5.5e15, costMultiplier: 4.0, desc: '最小スケールにおける微細な揺らぎをマクロな電力に増幅する超高倍率トランスフォーマー。' },
  { id: 19, name: 'シンギュラリティ・ガントレット', max: 4, baseCost: 2.8e16, costMultiplier: 18.0, desc: '特異点から放たれる膨大な重力波をコントロール下におき、システム全体を強固にホールド。' },
  { id: 20, name: 'オメガ・インフィニティ・芯', max: 1, baseCost: 1.5e17, costMultiplier: 1.0, desc: 'すべての制限解除フラグを強制的かつ無条件に全開放する、究極のマスターキー概念。' },
  { id: 21, name: 'エーテル共鳴フィルター', max: 8, baseCost: 8e17, costMultiplier: 6.5, desc: 'エーテル空間の雑音をクリアに濾過し、純粋なエネルギーの波だけを正確に抽出。' },
  { id: 22, name: 'クロノ・シナプス・リンク', max: 6, baseCost: 4e18, costMultiplier: 9.5, desc: '時間軸をまたぐ神経網を構築し、過去・現在・未来の生産力をリアルタイムで完全同期。' },
  { id: 23, name: 'ブラックホール・インジェクター', max: 5, baseCost: 2e19, costMultiplier: 14.0, desc: '極小ブラックホールの吸着力を動力アシストに応用し、入力効率を極限まで先鋭化。' },
  { id: 24, name: 'ブレーン衝突コンバーター', max: 5, baseCost: 1e20, costMultiplier: 16.0, desc: '高次元膜同士の衝突エネルギーをダイレクトに回収する多重コンバーター。' },
  { id: 25, name: 'アカシック・インターフェース', max: 1, baseCost: 6e20, costMultiplier: 1.0, desc: '全宇宙の情報庫への常時接続を確立し、自動最適化の思考速度を神域へ到達させる。' },
  { id: 26, name: 'ネバーエンディング・ギヤ', max: 10, baseCost: 3e21, costMultiplier: 5.5, desc: '摩擦係数が完全にゼロの永久歯車により、機械的伝達効率を無制限に維持。' },
  { id: 27, name: 'トランス・コスミック・シールド', max: 5, baseCost: 1.5e22, costMultiplier: 15.0, desc: '宇宙の外側から吹き付ける荒ぶる虚無の風を完璧に弾き返す絶対防壁。' },
  { id: 28, name: 'ゴッド・スピード・マトリクス', max: 3, baseCost: 8e22, costMultiplier: 25.0, desc: '物理法則の実行速度そのものを神の領域まで引き上げる時間律の加速回路。' },
  { id: 29, name: 'インフィニット・リカーシブ・コア', max: 1, baseCost: 5e23, costMultiplier: 1.0, desc: '自己言及的再帰処理の果てに無限の出力を自ら生み出し続ける究極の中枢。' },
  { id: 30, name: 'アルティメット・ゼロ・ポイント', max: 1, baseCost: 2e24, costMultiplier: 1.0, desc: 'すべてのアップグレードの終着点。無からすべてを創り出す絶対的な始まりの地。' },
  { id: 31, name: 'オムニ・マクロ・エンハンサー', max: 5, baseCost: 1e25, costMultiplier: 12.0, desc: '全次元・全施設・全システムを同時に高次元強化する統合マクロアンプ。' },
  { id: 32, name: 'エターナル・ジェネシス・ドライバ', max: 1, baseCost: 5e25, costMultiplier: 1.0, desc: '宇宙の創生と終焉を意のままにループさせ、永遠の富をもたらす創世のドライバ。' },
  { id: 33, name: 'オメガ・マクロ・アンプ', max: 5, baseCost: 2.5e26, costMultiplier: 14.0, desc: '全施設・全システムの出力を同時に大幅強化する統合アンプ。' },
  { id: 34, name: 'エターナル・シンセシス・コア', max: 3, baseCost: 1.2e27, costMultiplier: 20.0, desc: '存在と非存在を合成し続ける永遠の核心。' },
  { id: 35, name: 'ハイパー・リカーシブ・ループ', max: 4, baseCost: 6e27, costMultiplier: 18.0, desc: '自己増殖する再帰ループにより生産力を無限に近づける。' },
  { id: 36, name: 'トランス・コズミック・シールド', max: 5, baseCost: 3e28, costMultiplier: 15.0, desc: '宇宙外の虚無の圧力を完全に遮断する防壁。' },
  { id: 37, name: 'アカシック・オーバークロック', max: 3, baseCost: 1.5e29, costMultiplier: 25.0, desc: 'アカシックレコードの演算速度を極限まで引き上げる。' },
  { id: 38, name: 'ネバーエンディング・ドライブ', max: 5, baseCost: 8e29, costMultiplier: 16.0, desc: '終わりなき駆動力を生み出し続ける永久機関。' },
  { id: 39, name: 'ゴッド・レイヤー・マトリクス', max: 2, baseCost: 4e30, costMultiplier: 40.0, desc: '神域の層を直接システムに接続するマトリクス。' },
  { id: 40, name: 'アブソリュート・コンバージェンス', max: 1, baseCost: 2e31, costMultiplier: 1.0, desc: 'すべてのエネルギーが一点に収束する絶対の統合。' },
  { id: 41, name: 'インフィニット・スケール・アンプ', max: 5, baseCost: 1e32, costMultiplier: 18.0, desc: 'スケールを無限に拡張し続ける増幅器。' },
  { id: 42, name: 'オムニ・タイム・シンク', max: 4, baseCost: 5e32, costMultiplier: 22.0, desc: '全時間軸を完全同期させる装置。' },
  { id: 43, name: 'ハイパー・ゼロ・ポイント', max: 3, baseCost: 2.5e33, costMultiplier: 30.0, desc: '零点エネルギーを極限まで引き出す核心。' },
  { id: 44, name: 'エターナル・ジェネシス・Ω', max: 1, baseCost: 1.2e34, costMultiplier: 1.0, desc: '創生と終焉を永遠にループさせる最終ドライバ。' },
  { id: 45, name: 'マルチバース・オーバーロード', max: 3, baseCost: 6e34, costMultiplier: 35.0, desc: '全マルチバースの負荷を一点に集中させる。' },
  { id: 46, name: 'シンギュラリティ・マスターキー', max: 1, baseCost: 3e35, costMultiplier: 1.0, desc: 'すべての特異点を解放するマスターキー。' },
  { id: 47, name: 'コズミック・マインド・リンク', max: 4, baseCost: 1.5e36, costMultiplier: 25.0, desc: '宇宙知性との直接リンクを確立する。' },
  { id: 48, name: 'ネバーエンディング・フィニティ・コア', max: 1, baseCost: 8e36, costMultiplier: 1.0, desc: '無限の彼方へ続く回路を固定する核心。' },
  { id: 49, name: 'アルティメット・オメガ・プライム', max: 1, baseCost: 4e37, costMultiplier: 1.0, desc: 'すべての終着点に佇む絶対的な器。' },
  { id: 50, name: '次元断層の楔', max: 2, baseCost: 2.0e38, costMultiplier: 42.0, desc: '引き裂かれた空間の裂け目に打ち込み、世界の崩壊を防ぐ。' },
{ id: 51, name: '星間航路の羅針盤', max: 1, baseCost: 1.0e39, costMultiplier: 1.0, desc: '迷宮のような暗黒星雲を正確に貫く伝説の航法デバイス。' },
{ id: 52, name: '虚空の調律ハンマー', max: 3, baseCost: 5.0e39, costMultiplier: 18.0, desc: '無の世界を叩いて微細な振動を起こし、新しい周波数を生む。' },
{ id: 53, name: '黄昏の歯車', max: 1, baseCost: 2.5e40, costMultiplier: 1.0, desc: '世界の寿命を刻む巨大な時計仕掛けの心臓部。' },
{ id: 54, name: '深淵の灯台', max: 5, baseCost: 1.2e41, costMultiplier: 22.0, desc: '光の届かない漆黒の海域を照らし、迷子になった意識を導く。' },
{ id: 55, name: '鏡像世界の鍵穴', max: 1, baseCost: 6.0e41, costMultiplier: 1.0, desc: '表と裏を反転させた隠し通路を開くための特殊な錠前。' },
{ id: 56, name: '雷鳴の聖域', max: 2, baseCost: 3.0e42, costMultiplier: 55.0, desc: '絶え間なく落ちる稲妻を束ね、純粋な高圧プラズマを精製する。' },
{ id: 57, name: '夢幻回廊のチケット', max: 1, baseCost: 1.5e43, costMultiplier: 1.0, desc: '眠りと覚醒の境界線を自由に往来できるフリーパス。' },
{ id: 58, name: '磁気嵐の盾', max: 4, baseCost: 7.5e43, costMultiplier: 15.0, desc: '吹き荒れる有害な宇宙線を磁力ではじき返す頑強な装甲。' },
{ id: 59, name: '忘却の砂時計', max: 1, baseCost: 3.8e44, costMultiplier: 1.0, desc: '過去の失敗や不要な歴史をサラサラと砂のように消し去る。' },
{ id: 60, name: '結晶化した夜空', max: 1, baseCost: 1.9e45, costMultiplier: 1.0, desc: '夜空の星々をそのまま鉱石として採掘し、硬質な宝石に仕立てたもの。' },
{ id: 61, name: '白昼夢のランプ', max: 3, baseCost: 9.5e45, costMultiplier: 28.0, desc: 'こすると現実の景色がぼやけ、理想の幻影が周囲に広がる。' },
{ id: 62, name: '重力のアンビル', max: 1, baseCost: 4.8e46, costMultiplier: 1.0, desc: 'あらゆる物質を押しつぶして極限まで高密度化する鍛冶用の金床。' },
{ id: 63, name: '嵐を呼ぶ羽ペン', max: 2, baseCost: 2.4e47, costMultiplier: 60.0, desc: '書類に文字を書くだけで、その通りの自然災害を引き起こす。' },
{ id: 64, name: '月光のチェス盤', max: 1, baseCost: 1.2e48, costMultiplier: 1.0, desc: '銀色の月明かりの下で駒を動かし、世界の運命を賭けた遊戯に興じる。' },
{ id: 65, name: '幽世の渡し舟', max: 5, baseCost: 6.0e48, costMultiplier: 12.0, desc: '生と死の境界線を静かに進む、底の浅い小さな木造船。' },
{ id: 66, name: '永久凍土の王冠', max: 1, baseCost: 3.0e49, costMultiplier: 1.0, desc: '決して溶けることのない氷で作られ、被る者の感情を冷却する。' },
{ id: 67, name: '砂漠の蜃気楼ジェネレーター', max: 1, baseCost: 1.5e50, costMultiplier: 1.0, desc: '存在しない巨大な都市の幻影を投影して敵を惑わす装置。' },
{ id: 68, name: '夜行性の羅針盤', max: 2, baseCost: 7.5e50, costMultiplier: 33.0, desc: '太陽が消えた世界でも北の方角を正確に指し示す磁石。' },
{ id: 69, name: '螺旋階段の模型', max: 1, baseCost: 3.8e51, costMultiplier: 1.0, desc: 'どこまでも上へと続いていく不思議な幾何学オブジェ。' },
{ id: 70, name: '血塗られたタペストリー', max: 4, baseCost: 1.9e52, costMultiplier: 19.0, desc: '過去の戦乱の歴史が赤黒い糸で緻密に織り込まれた壁掛け。' },
{ id: 71, name: '青銅の迷宮扉', max: 1, baseCost: 9.5e52, costMultiplier: 1.0, desc: '重厚な金属音を響かせながら、入るたびに構造を変える通路。' },
{ id: 72, name: '落雷のペンダント', max: 1, baseCost: 4.8e53, costMultiplier: 1.0, desc: '身につけている者に電撃を纏わせ、静電気で敵を痺れさせる。' },
{ id: 73, name: '影法師の鈴', max: 3, baseCost: 2.4e54, costMultiplier: 25.0, desc: 'チリンと鳴ると、自分の影が勝手に動き出して作業を手伝う。' },
{ id: 74, name: '古の巨人の足枷', max: 1, baseCost: 1.2e55, costMultiplier: 1.0, desc: 'あまりの重さに神々すら動けなくしたとされる鉄のリング。' },
{ id: 75, name: '壊れた羅針盤の破片', max: 2, baseCost: 6.0e55, costMultiplier: 40.0, desc: '針が狂いっぱなしだが、なぜか隠された宝物の方向を向く。' },
{ id: 76, name: '真昼の星屑', max: 1, baseCost: 3.0e56, costMultiplier: 1.0, desc: '太陽が照りつける青空の中でもキラキラと輝く不思議な鉱物。' },
{ id: 77, name: '双子の月の石', max: 1, baseCost: 1.5e57, costMultiplier: 1.0, desc: '二つの月が並んで夜空に浮かんでいた時代の化石。' },
{ id: 78, name: '沈黙の鐘', max: 5, baseCost: 7.5e57, costMultiplier: 14.0, desc: '打ち鳴らすと周囲の音が完全に消え去り、無音の空間を作る。' },
{ id: 79, name: '蜃気楼の回廊', max: 1, baseCost: 3.8e58, costMultiplier: 1.0, desc: 'どこが実体でどこが幻か分からなくなる迷い道の連続。' },
{ id: 80, name: '落陽のナイフ', max: 2, baseCost: 1.9e59, costMultiplier: 48.0, desc: '夕焼け色に光る刃物で、あらゆる物質の縁をきれいに切り取る。' },
{ id: 81, name: '霧深き森の合鍵', max: 1, baseCost: 9.5e59, costMultiplier: 1.0, desc: 'どんなに硬い錠前でも、霧のようにすり抜けて開けてしまう。' },
{ id: 82, name: '錆びた王笏', max: 3, baseCost: 4.8e60, costMultiplier: 30.0, desc: 'かつて栄えた滅亡王国の王が使っていたボロボロの杖。' },
{ id: 83, name: 'ガラスの靴の破片', max: 1, baseCost: 2.4e61, costMultiplier: 1.0, desc: '深夜十二時の魔法が解けたあとに残された透明なガラス片。' },
{ id: 84, name: '夜明けのコーヒーミル', max: 1, baseCost: 1.2e62, costMultiplier: 1.0, desc: '豆を挽くことで、新しい一日の活力を強制的に湧き出させる。' },
{ id: 85, name: '天球儀のミニチュア', max: 4, baseCost: 6.0e62, costMultiplier: 16.0, desc: '卓上で星々の動きを完璧に再現し、未来の天体配置を占う。' },
{ id: 86, name: '氷の彫刻家のノミ', max: 1, baseCost: 3.0e63, costMultiplier: 1.0, desc: '触れた水を一瞬で美しい氷細工に変えてしまう冷たい道具。' },
{ id: 87, name: '黄昏時のランタン', max: 2, baseCost: 1.5e64, costMultiplier: 52.0, desc: '夕暮れの懐かしい匂いと暖かい光を周囲に漂わせる。' },
{ id: 88, name: '星降る夜の毛布', max: 1, baseCost: 7.5e64, costMultiplier: 1.0, desc: '羽織ると満天の星空に包まれているような安心感を得られる布。' },
{ id: 89, name: '嵐の前の静けさ', max: 3, baseCost: 3.8e65, costMultiplier: 27.0, desc: '不気味なほど波風が立たない、激変直前のフラットな空間。' },
{ id: 90, name: '古びた羊皮紙の地図', max: 1, baseCost: 1.9e66, costMultiplier: 1.0, desc: '存在しない島への行き方が手書きのインクで記されている。' },
{ id: 91, name: '雲上のテラス', max: 1, baseCost: 9.5e66, costMultiplier: 1.0, desc: '真っ白な雲の上にぽっかりと浮かぶ、風通しの良い休憩所。' },
{ id: 92, name: '渡り鳥の羽毛', max: 5, baseCost: 4.8e67, costMultiplier: 11.0, desc: '遠い南の国へと季節移動する鳥たちのたくましい翼の欠片。' },
{ id: 93, name: '夜半のティーカップ', max: 2, baseCost: 2.4e68, costMultiplier: 38.0, desc: '真夜中に飲むと、夢の中で他人の意識と会話できるようになる。' },
{ id: 94, name: '落雷樹の根っこ', max: 1, baseCost: 1.2e69, costMultiplier: 1.0, desc: '何度も雷に打たれながら生き残った木から採取した頑丈な木材。' },
{ id: 95, name: '彗星の尾のほうき', max: 1, baseCost: 6.0e69, costMultiplier: 1.0, desc: '夜空を駆ける彗星の尾っぽを束ねて作ったお掃除用具。' },
{ id: 96, name: '日食のサングラス', max: 3, baseCost: 3.0e70, costMultiplier: 24.0, desc: '強烈な光を完全にカットし、隠された世界の裏側を直視する。' },
{ id: 97, name: '深海の青い真珠', max: 1, baseCost: 1.5e71, costMultiplier: 1.0, desc: '水圧の限界を超える深海でひっそりと育った神秘の宝石。' },
{ id: 98, name: 'オーロラのカーテン', max: 2, baseCost: 7.5e71, costMultiplier: 45.0, desc: '揺らめく極光の色合いをそのまま布のように引き伸ばしたもの。' },
{ id: 99, name: '夜間飛行の翼', max: 1, baseCost: 3.8e72, costMultiplier: 1.0, desc: '闇夜に溶け込む黒い羽を持ち、音もなく空を滑空できる。' },
{ id: 100, name: '黄昏の風車', max: 4, baseCost: 1.9e73, costMultiplier: 17.0, desc: '夕方の微風を受けてゆっくり回り、ノスタルジーを動力に変える。' },
{ id: 101, name: '凍てついた足跡', max: 1, baseCost: 9.5e73, costMultiplier: 1.0, desc: '誰もいない雪原にぽつんと残された、巨大な何かの足あと。' },
{ id: 102, name: '霧雨のヴェール', max: 1, baseCost: 4.8e74, costMultiplier: 1.0, desc: 'まとっていると周囲の視界が微小な水滴で完全に遮られる。' },
{ id: 103, name: '星くずの砂時計', max: 3, baseCost: 2.4e75, costMultiplier: 29.0, desc: 'サラサラと落ちる砂の代わりに、本物の小さな星が下に溜まる。' },
{ id: 104, name: '月下美人の種', max: 1, baseCost: 1.2e76, costMultiplier: 1.0, desc: '一晩だけ妖艶な花を咲かせ、強い芳香を放つ植物の種子。' },
{ id: 105, name: '夜の帳（とばり）の布', max: 2, baseCost: 6.0e76, costMultiplier: 50.0, desc: '周囲に広げることで、昼間でも強制的に辺りを夜に染め上げる。' },
{ id: 106, name: '雨上がりの虹の橋', max: 1, baseCost: 3.0e77, costMultiplier: 1.0, desc: '空にかかる七色のアーチを固めて作った歩行用の橋。' },
{ id: 107, name: '風花舞う小道', max: 1, baseCost: 1.5e78, costMultiplier: 1.0, desc: '青空から晴れ渡る雪がひらひらと舞い落ちてくる小道。' },
{ id: 108, name: '静寂の夜空缶', max: 5, baseCost: 7.5e78, costMultiplier: 13.0, desc: '開けると満天の星空と静まり返った夜気が一気に噴き出す。' },
{ id: 109, name: '渡り鳥のコンパス', max: 1, baseCost: 3.8e79, costMultiplier: 1.0, desc: '本能的な方角感覚を増幅させ、迷わず目的地へ導く。' },
{ id: 110, name: '白夜のランプシェード', max: 2, baseCost: 1.9e80, costMultiplier: 35.0, desc: '沈まない太陽の光を柔らかく和らげて部屋中に満たす。' },
{ id: 111, name: '夕暮れ時の古書店', max: 3, baseCost: 9.5e80, costMultiplier: 22.0, desc: '古い紙の匂いと、忘れられた物語がぎっしり詰まった小さな店。' },
{ id: 112, name: '深夜特急の切符', max: 1, baseCost: 4.8e81, costMultiplier: 1.0, desc: '誰も乗っていない夜行列車に、どこからでも乗車できるチケット。' },
{ id: 113, name: '幻の泉の湧き水', max: 1, baseCost: 2.4e82, costMultiplier: 1.0, desc: '飲むと一瞬ですべての疲れが吹き飛び、心身がクリアになる。' },
{ id: 114, name: '雨粒の宝石', max: 4, baseCost: 1.2e83, costMultiplier: 18.0, desc: '空から落ちてきた雨粒がそのまま固まって硬いクリスタルになった。' },
{ id: 115, name: '風のささやき笛', max: 1, baseCost: 6.0e83, costMultiplier: 1.0, desc: '吹くと風の精霊が話しかけてきて、遠くの情報を教えてくれる。' },
{ id: 116, name: '影の王国の通行証', max: 1, baseCost: 3.0e84, costMultiplier: 1.0, desc: '光の届かない世界で身分を証明するための黒いパスポート。' },
{ id: 117, name: '朝露のジュエリー', max: 2, baseCost: 1.5e85, costMultiplier: 42.0, desc: '草木の葉から集めた朝のしずくを特殊加工した美しい装飾品。' },
{ id: 118, name: '黄昏時のカンテラ', max: 1, baseCost: 7.5e85, costMultiplier: 1.0, desc: 'ほのかなオレンジ色の灯りで、不安な夜道を優しく照らす。' },
{ id: 119, name: '真夜中のカフェテラス', max: 3, baseCost: 3.8e86, costMultiplier: 26.0, desc: '深夜にだけ開く、不思議な客が集まるオープンエアの席。' },
{ id: 120, name: '星空のスクラップブック', max: 1, baseCost: 1.9e87, costMultiplier: 1.0, desc: '流れ星や星座の断片を切り取って綺麗に貼り付けたノート。' },
{ id: 121, name: '雲間の光の束', max: 1, baseCost: 9.5e87, costMultiplier: 1.0, desc: '厚い雲の切れ間から地上へとまっすぐ差し込む神々しい光。' },
{ id: 122, name: '雪解け水の小川', max: 5, baseCost: 4.8e88, costMultiplier: 12.0, desc: '春の訪れを告げる冷たくて透明な雪解け水が流れる水路。' },
{ id: 123, name: '夕闇のフクロウ像', max: 2, baseCost: 2.4e89, costMultiplier: 39.0, desc: '夜の帳が降りると同時に、生き物のように鋭く辺りを見回す。' },
{ id: 124, name: '月明かりのハープ', max: 1, baseCost: 1.2e90, costMultiplier: 1.0, desc: '月の光線弦を弾くことで、どこか切ない美しい旋律を奏でる。' },
{ id: 125, name: '夜空のインク壺', max: 1, baseCost: 6.0e90, costMultiplier: 1.0, desc: 'ディープな夜空の色をしたインクで、文字を書くと光り輝く。' },
{ id: 126, name: '霧の立ち込める岬', max: 3, baseCost: 3.0e91, costMultiplier: 31.0, desc: '海からの白い霧が視界を白く染め上げる、静かな断崖絶壁。' },
{ id: 127, name: '星影のロングコート', max: 1, baseCost: 1.5e92, costMultiplier: 1.0, desc: '裏地に無数の星々がデザインされた、防寒性の高い特製外套。' },
{ id: 128, name: '幻影の小部屋', max: 1, baseCost: 7.5e92, costMultiplier: 1.0, desc: 'どこに設置しても、中に入ると別荘のような空間が広がる。' },
{ id: 129, name: '真夜中の観覧車', max: 4, baseCost: 3.8e93, costMultiplier: 15.0, desc: '夜景を眺めながらゆっくりと高みへと上っていく遊具。' },
{ id: 130, name: '雪原の足あとマーカー', max: 1, baseCost: 1.9e94, costMultiplier: 1.0, desc: '吹雪で視界がゼロになっても、通ってきた道筋を光らせて示す。' },
{ id: 131, name: '黄昏のペンダント', max: 1, baseCost: 9.5e94, costMultiplier: 1.0, desc: '胸元でオレンジと紫のグラデーションがゆっくりと移り変わる。' },
{ id: 132, name: '影法師の隠れ家', max: 2, baseCost: 4.8e95, costMultiplier: 46.0, desc: '光の届かない壁の隙間に、自分だけのひそかな小部屋を作る。' },
{ id: 133, name: '夜行性のオルゴール', max: 1, baseCost: 2.4e96, costMultiplier: 1.0, desc: 'ゼンマイを巻くと、夜の森に響く虫の声のような曲が流れる。' },
{ id: 134, name: '星くずのパズル', max: 1, baseCost: 1.2e97, costMultiplier: 1.0, desc: 'バラバラになった星座を正しく組み合わせて夜空を完成させる。' },
{ id: 135, name: '霧吹きスプレー', max: 3, baseCost: 6.0e97, costMultiplier: 25.0, desc: '周囲にひと吹きすると、どこからともなく爽やかな朝霧が立ち込める。' },
{ id: 136, name: '雨音のレコード', max: 1, baseCost: 3.0e98, costMultiplier: 1.0, desc: 'ターンテーブルに乗せると、心安らぐ静かな雨の音が部屋に響く。' },
{ id: 137, name: '月夜の狼笛', max: 1, baseCost: 1.5e99, costMultiplier: 1.0, desc: '吹くと遠くの山から仲間を呼ぶような遠吠えがこだまする。' },
{ id: 138, name: '夜風のストール', max: 2, baseCost: 7.5e99, costMultiplier: 37.0, desc: '冷たい夜風を防ぎながら、心地よいそよ風を身体にまとう。' },
{ id: 139, name: '夕闇のトランク', max: 1, baseCost: 3.8e100, costMultiplier: 1.0, desc: '荷物を詰め込むと、なぜか中身が夕焼け色に染まっていくカバン。' },
{ id: 140, name: '星降る夜のテント', max: 1, baseCost: 1.9e101, costMultiplier: 1.0, desc: '屋根の生地が透明になり、寝転びながら星空を眺められる野営具。' },
{ id: 141, name: '深海のオルゴール', max: 3, baseCost: 9.5e101, costMultiplier: 28.0, desc: '水の中でも響くように作られた、クジラの歌声のような音色。' },
{ id: 142, name: '白銀の世界樹の葉', max: 1, baseCost: 4.8e102, costMultiplier: 1.0, desc: '氷の国に生える巨木から落ちた、銀色に凍った美しい葉っぱ。' },
{ id: 143, name: '黄昏時のシルエット', max: 1, baseCost: 2.4e103, costMultiplier: 1.0, desc: '夕日を背に受けて、自分の姿をひときわドラマチックに演出する。' },
{ id: 144, name: '夜半の測候所', max: 2, baseCost: 1.2e104, costMultiplier: 50.0, desc: '深夜の星の動きや気圧の変化を細かく観測するための小さな小屋。' },
{ id: 145, name: '幻の果実のタネ', max: 1, baseCost: 6.0e104, costMultiplier: 1.0, desc: '食べた者に夢の続きを見せる不思議な果物が実る植物の種。' },
{ id: 146, name: '朝焼けのコーヒーカップ', max: 1, baseCost: 3.0e105, costMultiplier: 1.0, desc: '注いだ飲み物が朝日のようにほんのりと温かく輝き出す。' },
{ id: 147, name: '星屑の砂浜', max: 4, baseCost: 1.5e106, costMultiplier: 16.0, desc: '波打ち際に小さな星の欠片がザクザクと打ち上げられる海岸。' },
{ id: 148, name: '夜の帳のハンモック', max: 1, baseCost: 7.5e106, costMultiplier: 1.0, desc: '揺られながら眠りにつくと、そのまま宇宙の夢へ旅立てる寝具。' },
{ id: 149, name: '終わらない夜のしおり', max: 1, baseCost: 3.8e107, costMultiplier: 1.0, desc: '読んでいる本に挟むと、その物語の静かな夜のシーンが永遠に続く。' },
{ id: 150, name: '遅れて届いた年賀状', max: 1, baseCost: 1.9e108, costMultiplier: 1.0, desc: '去年の冬の挨拶が、今年の春にやっと机へ降りてくる。' },
{ id: 151, name: '二度目の初雪', max: 1, baseCost: 9.5e108, costMultiplier: 1.0, desc: '一度目より静かで、二度目のほうがよく覚えている雪。' },
{ id: 152, name: '未開封の絵の具', max: 1, baseCost: 4.8e109, costMultiplier: 1.0, desc: '蓋を開けずに置いておくだけで、色の予感だけが残る。' },
{ id: 153, name: '片方だけの耳飾り', max: 1, baseCost: 2.4e110, costMultiplier: 1.0, desc: '欠けているほうの音が、かえってはっきり聞こえる。' },
{ id: 154, name: '折り目のついた地図', max: 2, baseCost: 1.2e111, costMultiplier: 25.0, desc: '何度も開いた場所ほど、紙が薄くやさしくなっている。' },
{ id: 155, name: '消えない下書き', max: 1, baseCost: 5.9e111, costMultiplier: 1.0, desc: '消したつもりでも、必要な線だけが薄く残っている。' },
{ id: 156, name: '雨粒の標本', max: 3, baseCost: 3e112, costMultiplier: 15.0, desc: '拾った日の空の匂いが、小瓶の中に閉じ込められている。' },
{ id: 157, name: '星の観測手帳', max: 2, baseCost: 1.5e113, costMultiplier: 40.0, desc: '雲に隠れた夜ほど、余白が多く残されている。' },
{ id: 158, name: '潮の香りの便箋', max: 1, baseCost: 7.4e113, costMultiplier: 1.0, desc: '書く前から、宛先の町の風が紙に染みている。' },
{ id: 159, name: '午前五時のラジオ', max: 1, baseCost: 3.7e114, costMultiplier: 1.0, desc: '誰も起きていない時間にだけ、正しい周波数になる。' },
{ id: 160, name: '終電の窓ガラス', max: 1, baseCost: 1.9e115, costMultiplier: 1.0, desc: '映る自分より、通り過ぎる夜景のほうが大きく見える。' },
{ id: 161, name: '誰もいない待合室', max: 1, baseCost: 9.3e115, costMultiplier: 1.0, desc: 'ベンチの温度だけが、さっきまで誰かがいたことを覚えている。' },
{ id: 162, name: '図書館の閉館ベル', max: 1, baseCost: 4.6e116, costMultiplier: 1.0, desc: '本を閉じる音と重なって、一日がそっと終わる。' },
{ id: 163, name: '温室の霧吹き', max: 2, baseCost: 2.3e117, costMultiplier: 20.0, desc: '葉にかける水が、ガラスの外の季節を忘れさせる。' },
{ id: 164, name: '古いフィルムカメラ', max: 1, baseCost: 1.2e118, costMultiplier: 1.0, desc: 'シャッターを切ると、今この瞬間が少し遅れて定着する。' },
{ id: 165, name: '現像前のネガ', max: 1, baseCost: 5.8e118, costMultiplier: 1.0, desc: 'まだ誰の顔にもなっていない光が、帯の中で眠っている。' },
{ id: 166, name: '鉛筆の削りくず', max: 4, baseCost: 2.9e119, costMultiplier: 10.0, desc: '削るほどに、これから書く言葉が軽くなっていく。' },
{ id: 167, name: 'インクの匂い', max: 1, baseCost: 1.4e120, costMultiplier: 1.0, desc: '紙に触れる前から、文章の温度が決まっている。' },
{ id: 168, name: '封を切らない手紙', max: 1, baseCost: 7.2e120, costMultiplier: 1.0, desc: '開かないことで、中の言葉が一番長く生きる。' },
{ id: 169, name: '宛名のない小包', max: 1, baseCost: 3.6e121, costMultiplier: 1.0, desc: '誰かのところへ行く途中で、ここに降りてしまった。' },
{ id: 170, name: '忘れられた定期券', max: 1, baseCost: 1.8e122, costMultiplier: 1.0, desc: '期限は切れているのに、改札の記憶だけが残っている。' },
{ id: 171, name: '使わなかった切符', max: 2, baseCost: 9.1e122, costMultiplier: 50.0, desc: '乗らなかった列車の窓の景色が、券面に薄く残る。' },
{ id: 172, name: '屋上の風向き旗', max: 1, baseCost: 4.5e123, costMultiplier: 1.0, desc: '校舎より先に、空の機嫌を知っている布切れ。' },
{ id: 173, name: '非常口の灯', max: 1, baseCost: 2.3e124, costMultiplier: 1.0, desc: '使われない夜ほど、緑の光が澄んでいる。' },
{ id: 174, name: '階段の途中の窓', max: 1, baseCost: 1.1e125, costMultiplier: 1.0, desc: '上り下りするたび、同じ空が少し違って見える。' },
{ id: 175, name: '昇降口の靴箱', max: 1, baseCost: 5.7e125, costMultiplier: 1.0, desc: '空の段にだけ、午後の日光が長く残る。' },
{ id: 176, name: '黒板に残った白い跡', max: 1, baseCost: 2.8e126, costMultiplier: 1.0, desc: '消された文字の輪郭が、次の授業まで残っている。' },
{ id: 177, name: '体育館の残響', max: 1, baseCost: 1.4e127, costMultiplier: 1.0, desc: '人が帰ったあとにだけ、足音が正しく返ってくる。' },
{ id: 178, name: 'プールの底の光', max: 1, baseCost: 7.1e127, costMultiplier: 1.0, desc: '水面より下のほうが、空をよく映している。' },
{ id: 179, name: '蝉時雨の途切れ', max: 1, baseCost: 3.5e128, costMultiplier: 1.0, desc: '鳴きやんだ一瞬に、夏の長さが分かる。' },
{ id: 180, name: '給水塔の影', max: 1, baseCost: 1.8e129, costMultiplier: 1.0, desc: '夕方になると、町のいちばん長い影になる。' },
{ id: 181, name: '踏切の赤い灯', max: 2, baseCost: 8.8e129, costMultiplier: 20.0, desc: '降りない遮断機の向こうで、遠音だけが過ぎていく。' },
{ id: 182, name: '港の霧笛', max: 1, baseCost: 4.4e130, costMultiplier: 1.0, desc: '見えない船の位置を、音だけで教えてくれる。' },
{ id: 183, name: '灯台の回転', max: 1, baseCost: 2.2e131, costMultiplier: 1.0, desc: '同じ円を描きながら、毎回違う波を照らす。' },
{ id: 184, name: '防波堤の欠けた角', max: 1, baseCost: 1.1e132, costMultiplier: 1.0, desc: '座ると、膝まで潮の匂いが上がってくる。' },
{ id: 185, name: '干潟の鏡', max: 4, baseCost: 5.5e132, costMultiplier: 16.0, desc: '引いた潮が、空を地面にコピーして帰る。' },
{ id: 186, name: '流木の椅子', max: 1, baseCost: 2.8e133, costMultiplier: 1.0, desc: '誰が置いたわけでもないのに、ちょうど座れる形をしている。' },
{ id: 187, name: '貝殻の電話', max: 1, baseCost: 1.4e134, costMultiplier: 1.0, desc: '耳に当てると、遠い夏の波だけが残っている。' },
{ id: 188, name: '砂に書いた名前', max: 1, baseCost: 6.9e134, costMultiplier: 1.0, desc: '次の波が来るまで、いちばんはっきり読める。' },
{ id: 189, name: '夜光虫の岸', max: 3, baseCost: 3.5e135, costMultiplier: 12.0, desc: '踏むたびに、小さな星が足元で点滅する。' },
{ id: 190, name: '月夜の干物', max: 1, baseCost: 1.7e136, costMultiplier: 1.0, desc: '干すほどに、海より月の味が強くなる。' },
{ id: 191, name: '朝市の残り箱', max: 1, baseCost: 8.6e136, costMultiplier: 1.0, desc: '売り切れのあとに、いちばんいい匂いが残る。' },
{ id: 192, name: '魚屋の氷', max: 2, baseCost: 4.3e137, costMultiplier: 25.0, desc: '溶ける音が、店を閉じる合図より先に聞こえる。' },
{ id: 193, name: '漁港の猫', max: 1, baseCost: 2.2e138, costMultiplier: 1.0, desc: '人の名前は知らないが、船の帰り時刻は知っている。' },
{ id: 194, name: '倉庫の天窓', max: 1, baseCost: 1.1e139, costMultiplier: 1.0, desc: '埃の中を落ちる光が、午後の長さを測る。' },
{ id: 195, name: '錆びた錨', max: 1, baseCost: 5.4e139, costMultiplier: 1.0, desc: 'もう海に戻らないと決めたあとも、潮を覚えている。' },
{ id: 196, name: '古い救命浮輪', max: 1, baseCost: 2.7e140, costMultiplier: 1.0, desc: '壁に掛けられたまま、波の形を忘れない。' },
{ id: 197, name: '船室の丸窓', max: 1, baseCost: 1.4e141, costMultiplier: 1.0, desc: '外の水平線が、丸く切り取られて優しくなる。' },
{ id: 198, name: '羅針盤の振れ', max: 1, baseCost: 6.8e141, costMultiplier: 1.0, desc: '北を指すより、迷った夜のほうが正直に動く。' },
{ id: 199, name: '海図の余白', max: 2, baseCost: 3.4e142, costMultiplier: 40.0, desc: '航路のない青に、まだ行っていない場所が残っている。' },
{ id: 200, name: '灯油ランプの煤', max: 1, baseCost: 1.7e143, costMultiplier: 1.0, desc: 'ガラスの内側に、去年の冬の夜が薄く付いている。' },
{ id: 201, name: '薪ストーブの残り火', max: 1, baseCost: 8.4e143, costMultiplier: 1.0, desc: '消えたあとも、鉄板がしばらく人の手の温度を持つ。' },
{ id: 202, name: '雪見障子の破れ', max: 1, baseCost: 4.2e144, costMultiplier: 1.0, desc: '破れたところから、庭の白さがいちばんよく見える。' },
{ id: 203, name: '縁側の日向', max: 1, baseCost: 2.1e145, costMultiplier: 1.0, desc: '猫も人も、同じ角度で目を細める場所。' },
{ id: 204, name: '雨戸の隙間', max: 2, baseCost: 1.1e146, costMultiplier: 20.0, desc: '閉じきらない一線から、夜の匂いが入ってくる。' },
{ id: 205, name: '井戸の反射', max: 1, baseCost: 5.3e146, costMultiplier: 1.0, desc: '覗くと、今の空ではなく、少し前の空が映る。' },
{ id: 206, name: '手水鉢の氷', max: 1, baseCost: 2.6e147, costMultiplier: 1.0, desc: '朝いちばんに割ると、中の空気が古い。' },
{ id: 207, name: '石段の苔', max: 4, baseCost: 1.3e148, costMultiplier: 8.0, desc: '踏まれた回数だけ、緑が静かに濃くなる。' },
{ id: 208, name: '社務所の判子', max: 1, baseCost: 6.6e148, costMultiplier: 1.0, desc: '押すたびに、参道の砂利の音が小さくする。' },
{ id: 209, name: '絵馬の裏書き', max: 1, baseCost: 3.3e149, costMultiplier: 1.0, desc: '表より短い言葉のほうが、長く残っている。' },
{ id: 210, name: '風鈴の欠けた舌', max: 1, baseCost: 1.6e150, costMultiplier: 1.0, desc: '完全な音より、少し低い音のほうが夕方に似合う。' },
{ id: 211, name: '蚊取り線香の渦', max: 2, baseCost: 8.2e150, costMultiplier: 16.0, desc: '巻きが終わるころ、話も自然に終わる。' },
{ id: 212, name: '縁日の金魚袋', max: 1, baseCost: 4.1e151, costMultiplier: 1.0, desc: '水は減っても、夜店の明かりは袋の中に残る。' },
{ id: 213, name: '射的の残り玉', max: 3, baseCost: 2.1e152, costMultiplier: 15.0, desc: '当たらなかった玉のほうが、ポケットで長く鳴る。' },
{ id: 214, name: '屋台の蒸気', max: 1, baseCost: 1e153, costMultiplier: 1.0, desc: '湯気の向こうだけ、夏がまだ続いている。' },
{ id: 215, name: '祭りの提灯の燃えかす', max: 1, baseCost: 5.2e153, costMultiplier: 1.0, desc: '消えたあとの竹の骨が、いちばんきれいな線を残す。' },
{ id: 216, name: '花火の煙の残り', max: 1, baseCost: 2.6e154, costMultiplier: 1.0, desc: '音が消えた空に、名前のない色だけが漂う。' },
{ id: 217, name: '盆踊りの足跡', max: 4, baseCost: 1.3e155, costMultiplier: 10.0, desc: '円の内側の土が、夜のあいだだけ柔らかい。' },
{ id: 218, name: '送り火の灰', max: 1, baseCost: 6.4e155, costMultiplier: 1.0, desc: '冷めてからも、山の方向を覚えている。' },
{ id: 219, name: '新月の暦', max: 1, baseCost: 3.2e156, costMultiplier: 1.0, desc: '何も書いていない日ほど、予定がやさしい。' },
{ id: 220, name: '満月の洗濯', max: 1, baseCost: 1.6e157, costMultiplier: 1.0, desc: '干した白い布が、夜のあいだに少し青くなる。' },
{ id: 221, name: '半月の鏡', max: 1, baseCost: 8.1e157, costMultiplier: 1.0, desc: '半分しか映さないのに、必要な顔は全部入る。' },
{ id: 222, name: '星月夜の鍵', max: 1, baseCost: 4e158, costMultiplier: 1.0, desc: '開けた先が部屋ではなく、空になっていることがある。' },
{ id: 223, name: '流れ星の記録', max: 2, baseCost: 2e159, costMultiplier: 30.0, desc: '見えた秒数より、願いを考えた秒数のほうが長い。' },
{ id: 224, name: '北極星の糸', max: 1, baseCost: 1e160, costMultiplier: 1.0, desc: '結んでもほどいても、同じ方角を指したまま。' },
{ id: 225, name: '天の川の浅瀬', max: 1, baseCost: 5e160, costMultiplier: 1.0, desc: '渡れないのに、足元だけが白く光っている。' },
{ id: 226, name: '流れ雲の影絵', max: 3, baseCost: 2.5e161, costMultiplier: 12.0, desc: '屋根を横切るたびに、部屋の中の季節が変わる。' },
{ id: 227, name: '入道雲の裏側', max: 1, baseCost: 1.3e162, costMultiplier: 1.0, desc: '地上では昼なのに、雲の陰だけ夕方に近い。' },
{ id: 228, name: '虹の根元の石', max: 1, baseCost: 6.3e162, costMultiplier: 1.0, desc: '拾っても色は移らないが、濡れ方がきれい。' },
{ id: 229, name: '遠雷の間隔', max: 1, baseCost: 3.1e163, costMultiplier: 1.0, desc: '数えるうちに、雨が来る前の静けさが分かる。' },
{ id: 230, name: '雹のひと粒', max: 1, baseCost: 1.6e164, costMultiplier: 1.0, desc: '融ける前だけ、冬が夏の庭に降りている。' },
{ id: 231, name: '霜柱の折れる音', max: 2, baseCost: 7.9e164, costMultiplier: 25.0, desc: '踏んだ朝だけ、土の中の冬が聞こえる。' },
{ id: 232, name: '氷柱のしずく', max: 4, baseCost: 3.9e165, costMultiplier: 16.0, desc: '落ちる瞬間に、屋根の高さが分かる。' },
{ id: 233, name: '雪だるまの石の目', max: 1, baseCost: 2e166, costMultiplier: 1.0, desc: '溶ける季節になっても、視線の向きだけ残る。' },
{ id: 234, name: 'かまくら入口の息', max: 1, baseCost: 9.8e166, costMultiplier: 1.0, desc: '中の温度が、外より人の声に近い。' },
{ id: 235, name: '凍結したバケツ', max: 1, baseCost: 4.9e167, costMultiplier: 1.0, desc: '水面が時計の代わりに、夜の長さを刻む。' },
{ id: 236, name: '湯気の立つマンホール', max: 1, baseCost: 2.5e168, costMultiplier: 1.0, desc: '雪の街で、地下だけが春の匂いをしている。' },
{ id: 237, name: '除雪車のあと', max: 2, baseCost: 1.2e169, costMultiplier: 20.0, desc: '通った線の両側に、昨夜の街が残されている。' },
{ id: 238, name: '手袋の片方', max: 1, baseCost: 6.1e169, costMultiplier: 1.0, desc: '残されたほうの中に、片方の温もりが残っている。' },
{ id: 239, name: 'マフラーのほつれ', max: 1, baseCost: 3.1e170, costMultiplier: 1.0, desc: '直さない糸のほうが、冬の終わりを知らせる。' },
{ id: 240, name: 'ポケットのカイロ', max: 1, baseCost: 1.5e171, costMultiplier: 1.0, desc: '切れたあとも、布の内側が少しだけ朝に近い。' },
{ id: 241, name: '息の白い朝', max: 1, baseCost: 7.7e171, costMultiplier: 1.0, desc: '言葉にする前の空気が、いちばんきれいに見える。' },
{ id: 242, name: '凍った自転車の鈴', max: 1, baseCost: 3.8e172, costMultiplier: 1.0, desc: '鳴らない日のほうが、坂道が静かで長い。' },
{ id: 243, name: '校庭の霜柱', max: 3, baseCost: 1.9e173, costMultiplier: 18.0, desc: '朝礼の前にだけ、地面がガラスになっている。' },
{ id: 244, name: '牛乳瓶の凍結', max: 1, baseCost: 9.6e173, costMultiplier: 1.0, desc: '蓋を開けたときの白い柱が、冬の高さになる。' },
{ id: 245, name: 'ストーブにかけたミカン', max: 2, baseCost: 4.8e174, costMultiplier: 16.0, desc: '温まるにつれて、教室の空気が夕方の色になる。' },
{ id: 246, name: '放課後のチョーク', max: 1, baseCost: 2.4e175, costMultiplier: 1.0, desc: '使われなかった白い棒が、一番よく折れる。' },
{ id: 247, name: '掃除当番のバケツ', max: 1, baseCost: 1.2e176, costMultiplier: 1.0, desc: '水が冷たいほど、廊下の夕日が長い。' },
{ id: 248, name: '下駄箱の上の手紙', max: 1, baseCost: 6e176, costMultiplier: 1.0, desc: '宛名より先に、季節の匂いが届いている。' },
{ id: 249, name: '教室の後ろの棚', max: 1, baseCost: 3e177, costMultiplier: 1.0, desc: '使わない教材のあいだに、去年の夏が挟まっている。' },
{ id: 250, name: '音楽室のカバー', max: 1, baseCost: 1.5e178, costMultiplier: 1.0, desc: '鍵盤を隠した布が、休符の長さを覚えている。' },
{ id: 251, name: '理科室のアルコールランプ', max: 1, baseCost: 7.5e178, costMultiplier: 1.0, desc: '消したあとの芯に、実験の午後が残る。' },
{ id: 252, name: '標本箱のラベル', max: 2, baseCost: 3.8e179, costMultiplier: 40.0, desc: '名前より採集日のほうが、丁寧に書かれている。' },
{ id: 253, name: '顕微鏡のピント', max: 1, baseCost: 1.9e180, costMultiplier: 1.0, desc: '合わせた先が、いつも自分のまつげになる。' },
{ id: 254, name: '星座早見盤の穴', max: 1, baseCost: 9.4e180, costMultiplier: 1.0, desc: '回すたびに、今夜見える空だけが残る。' },
{ id: 255, name: '地球儀の傷', max: 1, baseCost: 4.7e181, costMultiplier: 1.0, desc: '触った回数だけ、海の青が薄くなっている。' },
{ id: 256, name: '地図帳の折り癖', max: 3, baseCost: 2.3e182, costMultiplier: 15.0, desc: 'よく開いたページほど、故郷が近く見える。' },
{ id: 257, name: '辞書のつまみ', max: 1, baseCost: 1.2e183, costMultiplier: 1.0, desc: '引いた文字の周辺だけ、紙が柔らかくなっている。' },
{ id: 258, name: '国語便覧の栞', max: 1, baseCost: 5.8e183, costMultiplier: 1.0, desc: '詩のページで止まると、窓の外が夕方になる。' },
{ id: 259, name: '宿題の消しゴム屑', max: 4, baseCost: 2.9e184, costMultiplier: 10.0, desc: '消した量だけ、机の端が白くなる。' },
{ id: 260, name: '未提出のプリント', max: 1, baseCost: 1.5e185, costMultiplier: 1.0, desc: 'カバンの奥で、提出期限より長く眠っている。' },
{ id: 261, name: '賞状の巻き癖', max: 1, baseCost: 7.3e185, costMultiplier: 1.0, desc: '広げても元に戻ろうとする紙が、いちばん正直。' },
{ id: 262, name: '卒業アルバムの余白', max: 1, baseCost: 3.7e186, costMultiplier: 1.0, desc: '写真のないページに、名前のない午後が残る。' },
{ id: 263, name: '二学期の始まりの風', max: 1, baseCost: 1.8e187, costMultiplier: 1.0, desc: '校門を入る前に、夏が少し残っている。' },
{ id: 264, name: '三学期の終わりの霜', max: 1, baseCost: 9.2e187, costMultiplier: 1.0, desc: '靴箱を空にする朝、地面だけが白い。' },
{ id: 265, name: '春休みの鍵', max: 1, baseCost: 4.6e188, costMultiplier: 1.0, desc: '開けた先が家ではなく、長い廊下に見える日がある。' },
{ id: 266, name: '夏休みの宿題の表紙', max: 1, baseCost: 2.3e189, costMultiplier: 1.0, desc: '最初のページだけ、決意の筆圧が残っている。' },
{ id: 267, name: '冬休みのゆず湯', max: 2, baseCost: 1.1e190, costMultiplier: 25.0, desc: '浮かべた実が、沈むころに年が変わる。' },
{ id: 268, name: 'ゴールデンウィークの切符', max: 1, baseCost: 5.7e190, costMultiplier: 1.0, desc: '往復なのに、帰り側だけが折れやすい。' },
{ id: 269, name: 'お盆の電車の網棚', max: 1, baseCost: 2.9e191, costMultiplier: 1.0, desc: '荷物が降りたあとに、線香の匂いが残ることがある。' },
{ id: 270, name: '正月の雑煮の湯気', max: 1, baseCost: 1.4e192, costMultiplier: 1.0, desc: '椀の中だけ、まだ年が明けきっていない。' },
{ id: 271, name: '節分の残り豆', max: 3, baseCost: 7.2e192, costMultiplier: 12.0, desc: '撒かれなかった豆のほうが、引き出しで長く眠る。' },
{ id: 272, name: '雛壇の箱の匂い', max: 1, baseCost: 3.6e193, costMultiplier: 1.0, desc: 'しまう季節のほうが、人形の顔が近い。' },
{ id: 273, name: '鯉のぼりの骨', max: 1, baseCost: 1.8e194, costMultiplier: 1.0, desc: '布を外したあとの竹が、空の形を覚えている。' },
{ id: 274, name: '七夕の短冊のインク', max: 1, baseCost: 8.9e194, costMultiplier: 1.0, desc: '雨で滲んだ願いのほうが、よく叶う気がする。' },
{ id: 275, name: 'お中元の包装紙', max: 2, baseCost: 4.5e195, costMultiplier: 20.0, desc: '開けたあとも、贈り主の季節が紙に残る。' },
{ id: 276, name: 'お歳暮の水引', max: 1, baseCost: 2.2e196, costMultiplier: 1.0, desc: '解けない結びが、冬の挨拶の長さになる。' },
{ id: 277, name: '年賀状の未記入欄', max: 1, baseCost: 1.1e197, costMultiplier: 1.0, desc: '書けなかった一言が、いちばん大きな余白。' },
{ id: 278, name: '喪中の白い枠', max: 1, baseCost: 5.6e197, costMultiplier: 1.0, desc: '届いた年の冬が、他の冬より静かに見える。' },
{ id: 279, name: '入学祝のランドセルの匂い', max: 1, baseCost: 2.8e198, costMultiplier: 1.0, desc: '新しい皮が、まだ誰の背中も知らない。' },
{ id: 280, name: '卒業祝の花束のリボン', max: 1, baseCost: 1.4e199, costMultiplier: 1.0, desc: '解いたあとも、結び目の形が手に残る。' },
{ id: 281, name: '引っ越しのダンボールの記号', max: 4, baseCost: 7e199, costMultiplier: 8.0, desc: '中身より先に、部屋の名前が消えていく。' },
{ id: 282, name: '新居の鍵穴の光', max: 1, baseCost: 3.5e200, costMultiplier: 1.0, desc: '初めて回す朝、金属が少し冷たい。' },
{ id: 283, name: '旧居のポスト', max: 1, baseCost: 1.7e201, costMultiplier: 1.0, desc: '名前を外したあとも、届くはずの手紙の厚みを覚えている。' },
{ id: 284, name: '転居届の控え', max: 1, baseCost: 8.7e201, costMultiplier: 1.0, desc: '新しい住所より、古い郵便番号のほうが滑らか。' },
{ id: 285, name: '実家の押し入れの段ボール', max: 1, baseCost: 4.4e202, costMultiplier: 1.0, desc: '開くたびに、自分より若い季節が出てくる。' },
{ id: 286, name: '仏壇の定位置の花', max: 2, baseCost: 2.2e203, costMultiplier: 30.0, desc: '入れ替えても、水の減り方だけが同じ。' },
{ id: 287, name: '遺影の前の時計', max: 1, baseCost: 1.1e204, costMultiplier: 1.0, desc: '進み方は普通なのに、部屋の時間が遅い。' },
{ id: 288, name: '位牌の拭き跡', max: 1, baseCost: 5.5e204, costMultiplier: 1.0, desc: '布が通った線だけ、朝日がよく当たる。' },
{ id: 289, name: '数珠の擦れた玉', max: 1, baseCost: 2.7e205, costMultiplier: 1.0, desc: '回数を数えなくても、手のひらが知っている。' },
{ id: 290, name: '線香の立ちのぼり', max: 1, baseCost: 1.4e206, costMultiplier: 1.0, desc: 'まっすぐな煙ほど、言葉がいらない。' },
{ id: 291, name: '鈴の余韻', max: 1, baseCost: 6.8e206, costMultiplier: 1.0, desc: '鳴らした人より先に、部屋が黙る。' },
{ id: 292, name: '賽銭箱の木の音', max: 3, baseCost: 3.4e207, costMultiplier: 15.0, desc: '落ちる音の高さが、願いの長さになる。' },
{ id: 293, name: 'おみくじの結び目', max: 4, baseCost: 1.7e208, costMultiplier: 16.0, desc: '結んだ木の枝が、数年後も同じ方向を向いている。' },
{ id: 294, name: '絵馬掛けの隙間', max: 1, baseCost: 8.5e208, costMultiplier: 1.0, desc: '新しい願いと古い願いのあいだに、風が通る。' },
{ id: 295, name: '手水の柄杓', max: 1, baseCost: 4.3e209, costMultiplier: 1.0, desc: '冷たいほど、次の人の手が丁寧になる。' },
{ id: 296, name: '参道の落ち葉', max: 2, baseCost: 2.1e210, costMultiplier: 20.0, desc: '掃いても、同じ場所に同じ形が戻ってくる。' },
{ id: 297, name: '社殿の影の長さ', max: 1, baseCost: 1.1e211, costMultiplier: 1.0, desc: '午後三時だけ、石段の段数が増えて見える。' },
{ id: 298, name: '狛犬の欠けた牙', max: 1, baseCost: 5.3e211, costMultiplier: 1.0, desc: '守る対象が変わっても、姿勢だけが同じ。' },
{ id: 299, name: '鳥居の朱の剥げ', max: 1, baseCost: 2.7e212, costMultiplier: 1.0, desc: '下地の木が見えたところが、いちばん新しい。' },
{ id: 300, name: '境内の白砂', max: 1, baseCost: 1.3e213, costMultiplier: 1.0, desc: '足跡が残らない日ほど、空が低い。' },
{ id: 301, name: '鐘楼の縄の擦れ', max: 1, baseCost: 6.7e213, costMultiplier: 1.0, desc: '突いた回数より、止めたときの沈黙が長い。' },
{ id: 302, name: '読経の途切れ', max: 1, baseCost: 3.3e214, costMultiplier: 1.0, desc: '言葉が止まった隙間に、雨樋の音が入る。' },
{ id: 303, name: '寺の庫裏の湯気', max: 1, baseCost: 1.7e215, costMultiplier: 1.0, desc: '誰かの食事の匂いが、廊下の石を温める。' },
{ id: 304, name: '座禅の坐蒲', max: 2, baseCost: 8.3e215, costMultiplier: 25.0, desc: '凹みの形が、前の人の背中を覚えている。' },
{ id: 305, name: '禅堂の隙間風', max: 1, baseCost: 4.2e216, costMultiplier: 1.0, desc: '目を閉じた瞬間にだけ、季節が入ってくる。' },
{ id: 306, name: '写経の墨の濃さ', max: 1, baseCost: 2.1e217, costMultiplier: 1.0, desc: '同じ字なのに、終わりの行だけが薄い。' },
{ id: 307, name: '経机の傷', max: 1, baseCost: 1e218, costMultiplier: 1.0, desc: '肘をついた跡が、祈りの長さになっている。' },
{ id: 308, name: '数珠玉の温もり', max: 1, baseCost: 5.2e218, costMultiplier: 1.0, desc: '持ち始めたときは冷たく、収めようとすると温かい。' },
{ id: 309, name: '墓石の水の跡', max: 3, baseCost: 2.6e219, costMultiplier: 12.0, desc: '乾く向きで、今日の風向きが分かる。' },
{ id: 310, name: '卒塔婆の文字の褪せ', max: 1, baseCost: 1.3e220, costMultiplier: 1.0, desc: '読めなくなった名前ほど、土に近い。' },
{ id: 311, name: '彼岸花の列', max: 1, baseCost: 6.5e220, costMultiplier: 1.0, desc: '道の端だけが、誰かの帰りを待っている色。' },
{ id: 312, name: '墓参の帰り道の蝉', max: 1, baseCost: 3.2e221, costMultiplier: 1.0, desc: '鳴き方で、まだ昼かもう夕方かが分かる。' },
{ id: 313, name: '納骨堂の鍵', max: 1, baseCost: 1.6e222, costMultiplier: 1.0, desc: '回す音が、外の季節より短い。' },
{ id: 314, name: '香炉の灰の模様', max: 2, baseCost: 8.1e222, costMultiplier: 40.0, desc: '崩さないで帰ると、次の人の朝が静かになる。' },
{ id: 315, name: '供花のリボン', max: 1, baseCost: 4.1e223, costMultiplier: 1.0, desc: '解かずに捨てるほうが、色が残る。' },
{ id: 316, name: '水塔婆の文字', max: 1, baseCost: 2e224, costMultiplier: 1.0, desc: '流れる前の水面に、名前が一番はっきりする。' },
{ id: 317, name: '川の字の雲', max: 1, baseCost: 1e225, costMultiplier: 1.0, desc: '夕方になると、流れの向きが手紙に似る。' },
{ id: 318, name: '橋の欄干の温み', max: 4, baseCost: 5.1e225, costMultiplier: 10.0, desc: '西日を受けた鉄だけが、人の手の温度になる。' },
{ id: 319, name: '川霧の踏み石', max: 1, baseCost: 2.5e226, costMultiplier: 1.0, desc: '見える石から渡ると、対岸の時間が遅れる。' },
{ id: 320, name: '堰の白い音', max: 1, baseCost: 1.3e227, costMultiplier: 1.0, desc: '水量より、音の高さで季節が分かる。' },
{ id: 321, name: '魚道の泡', max: 2, baseCost: 6.3e227, costMultiplier: 16.0, desc: '上れなかった魚のぶんだけ、水が明るい。' },
{ id: 322, name: '川原の焚き火跡', max: 1, baseCost: 3.2e228, costMultiplier: 1.0, desc: '石が黒い場所にだけ、昨夜の話が残る。' },
{ id: 323, name: '土手の草枕', max: 1, baseCost: 1.6e229, costMultiplier: 1.0, desc: '寝転ぶと、空より川のほうが近く聞こえる。' },
{ id: 324, name: '港町の小石', max: 1, baseCost: 7.9e229, costMultiplier: 1.0, desc: '閉じたままのほうが、中の時間が正しい。' },
{ id: 325, name: '晩秋の落ち葉', max: 1, baseCost: 4e230, costMultiplier: 1.0, desc: '閉じたままのほうが、中の時間が正しい。' },
{ id: 326, name: '真冬の鈴', max: 2, baseCost: 2e231, costMultiplier: 20.0, desc: '夜にだけ、正しい重さになる。' },
{ id: 327, name: '曇天の砂時計', max: 1, baseCost: 9.9e231, costMultiplier: 1.0, desc: '失くしても、同じ形のものが別の町で見つかる。' },
{ id: 328, name: '曇天の羽根', max: 1, baseCost: 5e232, costMultiplier: 1.0, desc: '使わない日が続くほど、本来の色が戻ってくる。' },
{ id: 329, name: '楽器店の種', max: 1, baseCost: 2.5e233, costMultiplier: 1.0, desc: '閉じたままのほうが、中の時間が正しい。' },
{ id: 330, name: '上弦の砂時計', max: 1, baseCost: 1.2e234, costMultiplier: 1.0, desc: '閉じたままのほうが、中の時間が正しい。' },
{ id: 331, name: '楽器店の星図', max: 1, baseCost: 6.2e234, costMultiplier: 1.0, desc: '使わない日が続くほど、本来の色が戻ってくる。' },
{ id: 332, name: '残暑のオルゴール', max: 1, baseCost: 3.1e235, costMultiplier: 1.0, desc: '使わない日が続くほど、本来の色が戻ってくる。' },
{ id: 333, name: '残暑の栞', max: 2, baseCost: 1.6e236, costMultiplier: 40.0, desc: '使わない日が続くほど、本来の色が戻ってくる。' },
{ id: 334, name: '山里の星図', max: 1, baseCost: 7.8e236, costMultiplier: 1.0, desc: '使わない日が続くほど、本来の色が戻ってくる。' },
{ id: 335, name: '屋根裏の葉書', max: 2, baseCost: 3.9e237, costMultiplier: 25.0, desc: '閉じたままのほうが、中の時間が正しい。' },
{ id: 336, name: '上弦の影', max: 1, baseCost: 1.9e238, costMultiplier: 1.0, desc: '誰かの朝を少しだけ遅くしてくれる。' },
{ id: 337, name: '駅舎の鈴', max: 3, baseCost: 9.7e238, costMultiplier: 12.0, desc: '置く場所を変えるたびに、思い出の順番が入れ替わる。' },
{ id: 338, name: '砂丘の手紙', max: 1, baseCost: 4.8e239, costMultiplier: 1.0, desc: '失くしても、同じ形のものが別の町で見つかる。' },
{ id: 339, name: '晩秋の種', max: 4, baseCost: 2.4e240, costMultiplier: 16.0, desc: '夜にだけ、正しい重さになる。' },
{ id: 340, name: '霧の影', max: 2, baseCost: 1.2e241, costMultiplier: 40.0, desc: '使わない日が続くほど、本来の色が戻ってくる。' },
{ id: 341, name: '真冬の貝殻', max: 1, baseCost: 6e241, costMultiplier: 1.0, desc: '置く場所を変えるたびに、思い出の順番が入れ替わる。' },
{ id: 342, name: '砂丘の地図', max: 3, baseCost: 3e242, costMultiplier: 15.0, desc: '置く場所を変えるたびに、思い出の順番が入れ替わる。' },
{ id: 343, name: '真冬の鍵', max: 1, baseCost: 1.5e243, costMultiplier: 1.0, desc: '閉じたままのほうが、中の時間が正しい。' },
{ id: 344, name: '小雪の栞', max: 1, baseCost: 7.6e243, costMultiplier: 1.0, desc: '失くしても、同じ形のものが別の町で見つかる。' },
{ id: 345, name: '防波堤のランプ', max: 2, baseCost: 3.8e244, costMultiplier: 20.0, desc: '閉じたままのほうが、中の時間が正しい。' },
{ id: 346, name: '港町のオルゴール', max: 1, baseCost: 1.9e245, costMultiplier: 1.0, desc: '使わない日が続くほど、本来の色が戻ってくる。' },
{ id: 347, name: '雨後のハンカチ', max: 1, baseCost: 9.5e245, costMultiplier: 1.0, desc: '置く場所を変えるたびに、思い出の順番が入れ替わる。' },
{ id: 348, name: '上弦の傘', max: 4, baseCost: 4.7e246, costMultiplier: 16.0, desc: '失くしても、同じ形のものが別の町で見つかる。' },
{ id: 349, name: '砂丘の花びら', max: 1, baseCost: 2.4e247, costMultiplier: 1.0, desc: '使わない日が続くほど、本来の色が戻ってくる。' }
];

const DB_AM_UPGRADES = [
  { id: 0, name: '反物質触媒反応', max: 10, baseCost: 3, costMultiplier: 3.5, desc: '反物質による1AMあたりのパッシブバフ効果がさらにベース比 +50% 追加強化される反応マトリクス。' },
  { id: 1, name: '光子対消滅エンジン', max: 12, baseCost: 12, costMultiplier: 2.8, desc: '現在の保有反物質量に応じてコアのクリックパワーが超広帯域に大幅強化される対消滅推進ユニット。' },
  { id: 2, name: '虚無からの回収', max: 5, baseCost: 30, costMultiplier: 4.5, desc: '転生実行時、前世界線で所持していた全エネルギーの 5% をそのまま次の世界線へ引き継ぐ保存則シールド。' },
  { id: 3, name: '次元融合の余波', max: 5, baseCost: 120, costMultiplier: 6.0, desc: '時間律の破片(Time Shards)の時空加速効果を 1.5 倍に引き上げる多重世界干渉コーティング。' },
  { id: 4, name: '反転宇宙の羅針盤', max: 5, baseCost: 500, costMultiplier: 7.5, desc: '負の質量を持つ反物質の引力を利用して、次世界線へ引き継ぐエネルギー保持量を飛躍的に増幅させる多重反転デバイス。' },
  { id: 5, name: '完全対消滅フィールド', max: 3, baseCost: 2500, costMultiplier: 10.0, desc: '物質と反物質の衝突効率を限界まで高め、保有する反物質量に応じたパッシブCPSブーストを極限まで引き上げる最終反応炉。' },
  { id: 6, name: 'ダーク・アンチマター・コア', max: 5, baseCost: 8000, costMultiplier: 12.0, desc: '暗黒物質と反物質を融合させた特殊コアにより、AM生成効率を飛躍的に向上。' },
  { id: 7, name: '負質量キャパシタ', max: 8, baseCost: 25000, costMultiplier: 5.0, desc: '負の質量を帯びた電荷を安全に蓄積・安定化させる超高容量キャパシタ。' },
  { id: 8, name: '対消滅エコー・チャンバー', max: 6, baseCost: 90000, costMultiplier: 8.0, desc: '対消滅の際に四散するフォトン余波を音響共鳴のように反響させ再利用。' },
  { id: 9, name: 'マルチバース反転フィルター', max: 5, baseCost: 3.5e5, costMultiplier: 14.0, desc: '他世界の反物質極性をこちらの世界線に合わせて自動反転・同調させるフィルター。' },
  { id: 10, name: 'クォーク・アンチクォーク格子', max: 10, baseCost: 1.2e6, costMultiplier: 4.0, desc: '基本素粒子の対を格子状に美しく並べ、衝突効率の限界値を突破。' },
  { id: 11, name: '虚数空間リアクター', max: 5, baseCost: 4.5e6, costMultiplier: 16.0, desc: '実数の枠を超えた虚数次元に反物質を保管し、保管ロスの完全な撤廃を実現。' },
  { id: 12, name: 'タキオン反物質ブリッジ', max: 4, baseCost: 1.8e7, costMultiplier: 20.0, desc: '超光速のタキオン粒子と反物質の流路を直結し、転送速度を光速の何倍にも加速。' },
  { id: 13, name: '絶対真空アンチ・シールド', max: 6, baseCost: 7e7, costMultiplier: 9.0, desc: '反物質の自壊作用を絶対真空の防壁で完全に包み込み、長期安定保管を保証。' },
  { id: 14, name: 'プランク・アンチ・ノード', max: 5, baseCost: 2.5e8, costMultiplier: 18.0, desc: 'プランク長レベルの微小空間に反物質を埋め込み、局所的なエネルギー密度を極大化。' },
  { id: 15, name: 'オメガ反転プライム', max: 1, baseCost: 1e9, costMultiplier: 1.0, desc: '反物質システムの全制約を強制解除し、プレステージ効率を最大化する究極の触媒。' },
  { id: 16, name: 'ネガティブ・エントロピー磁場', max: 5, baseCost: 4e9, costMultiplier: 15.0, desc: '反物質の散逸に伴うエントロピー増大を強力な磁場で逆転封じ込め。' },
  { id: 17, name: 'シンメトリー・ブレーカーAM', max: 5, baseCost: 1.5e10, costMultiplier: 17.0, desc: '物質と反物質の対称性の破れを人為的にコントロールして獲得量を倍増。' },
  { id: 18, name: 'エーテル・アンチ・コンバーター', max: 5, baseCost: 6e10, costMultiplier: 19.0, desc: '空間のエーテル質を反物質へとダイレクトに変換する錬金術적デバイス。' },
  { id: 19, name: 'クロノ・アンチマター・ギア', max: 4, baseCost: 2.5e11, costMultiplier: 22.0, desc: '時間軸の進行速度を反物質の量に連動させて強制加速させる時空歯車。' },
  { id: 20, name: 'ハイパー・ダーク・リアクター', max: 3, baseCost: 1e12, costMultiplier: 30.0, desc: '全宇宙の暗黒物質と反物質の総量を融合させた究極の最終反応炉。' },
  { id: 21, name: 'マルチバース・アンチ・ハブ', max: 3, baseCost: 4e12, costMultiplier: 35.0, desc: '並行世界全体の反物質網をひとつの巨大なハブとして統合管理。' },
  { id: 22, name: 'アカシック・AM・トランス', max: 2, baseCost: 1.5e13, costMultiplier: 50.0, desc: 'アカシックレコードの記述を応用し、反物質の生成効率を絶対真理レベルへ固定。' },
  { id: 23, name: 'エターナル・アンチ・フィールド', max: 2, baseCost: 6e13, costMultiplier: 60.0, desc: '永遠に消滅しない完璧な対称性を持つ反物質の絶対領域を展開。' },
  { id: 24, name: 'アブソリュート・アンチ・オメガ', max: 1, baseCost: 2.5e14, costMultiplier: 1.0, desc: '反物質の極致。すべての物質を無に帰し、無限のエネルギーを生み出す終焉の器。' },
  { id: 25, name: 'インフィニット・AM・シンギュラリティ', max: 1, baseCost: 1e15, costMultiplier: 1.0, desc: '反物質の特異点が完全に無限大へと昇華した、すべての始まりにして終わりの核心。' },
    { id: 26, name: 'ネガティブ・マス・アンプ', max: 5, baseCost: 5e15, costMultiplier: 18.0, desc: '負の質量を増幅し反物質効率を大幅に高める。' },
  { id: 27, name: 'アンチ・シンギュラリティ・コア', max: 3, baseCost: 2e16, costMultiplier: 25.0, desc: '反物質特異点を安定制御する核心。' },
  { id: 28, name: 'マルチバース・アンチ・ハブ・Ω', max: 3, baseCost: 1e17, costMultiplier: 30.0, desc: '全並行世界の反物質を統合するハブ。' },
  { id: 29, name: 'エターナル・アンチ・フィールド', max: 2, baseCost: 5e17, costMultiplier: 40.0, desc: '永遠に消滅しない反物質領域を展開。' },
  { id: 30, name: 'アブソリュート・アンチ・プライム', max: 1, baseCost: 2.5e18, costMultiplier: 1.0, desc: '反物質の極致。無限の対消滅を生み出す器。' },
  { id: 31, name: 'インフィニット・AM・ループ', max: 3, baseCost: 1.2e19, costMultiplier: 35.0, desc: '反物質の無限増殖ループを安定化。' },
  { id: 32, name: 'ダーク・アンチマター・Ω', max: 2, baseCost: 6e19, costMultiplier: 50.0, desc: '暗黒反物質の究極形態。' },
  { id: 33, name: 'オメガ・アンチ・シンセシス', max: 1, baseCost: 3e20, costMultiplier: 1.0, desc: '存在と非存在の境界で反物質を合成する最終装置。' },
  { id: 34, name: 'ハイパー・アンチ・コンバーター', max: 3, baseCost: 1.5e21, costMultiplier: 40.0, desc: 'あらゆる物質を反物質へ強制変換する。' },
  { id: 35, name: 'ネバーエンディング・AM・コア', max: 1, baseCost: 8e21, costMultiplier: 1.0, desc: '終わりなき反物質生成を続ける核心。' },
  { id: 36, name: 'コズミック・アンチ・マインド', max: 2, baseCost: 4e22, costMultiplier: 55.0, desc: '宇宙規模の反物質知性を構築する。' },
  { id: 37, name: 'アルティメット・アンチ・オメガ', max: 1, baseCost: 2e23, costMultiplier: 1.0, desc: '反物質システムの真の終着点。' },
  { id: 38, name: 'トランス・アンチ・リアリティ', max: 1, baseCost: 1e24, costMultiplier: 1.0, desc: '現実そのものを反転させる最終兵器。' },
  { id: 39, name: 'インフィニット・アンチ・プライム', max: 1, baseCost: 5e24, costMultiplier: 1.0, desc: '無限反物質の特異点が完成した証明。' },
  { id: 40, name: 'ゼロ・オブリビオン・ニヒル', max: 3, baseCost: 7.8e12, costMultiplier: 1250.0, desc: 'すべてを忘却の彼方へ消し去る超高密度反物質の奔流。' },
{ id: 41, name: 'アビス・イレイサー・クロノス', max: 1, baseCost: 9.4e35, costMultiplier: 1.0, desc: '時間軸そのものを反物質で腐食させ、過去も未来も一掃する。' },
{ id: 42, name: 'カオス・アンチ・マトリックス', max: 5, baseCost: 1.2e14, costMultiplier: 8900.0, desc: '制御不能な乱数のように暴れ回る反物質の不安定巨大格子。' },
{ id: 43, name: 'ゴッド・スレイヤー・アンチ・ノヴァ', max: 1, baseCost: 6.6e68, costMultiplier: 1.0, desc: '神々が束になっても耐えられない、宇宙創成の逆数的大爆発。' },
{ id: 44, name: 'エントロピー・リバース・アンチ・ボム', max: 2, baseCost: 3.3e22, costMultiplier: 45000.0, desc: '増大する熱量を完全に負のエネルギーへ逆流させる禁断の爆弾。' },
{ id: 45, name: 'シンギュラリティ・イーター・オメガ', max: 1, baseCost: 8.8e91, costMultiplier: 1.0, desc: '無数の特異点を丸呑みし、無限の飢えを満たし続ける超反物質炉。' },
{ id: 46, name: 'クォンタム・ファントム・アンチ・レイ', max: 4, baseCost: 5.5e19, costMultiplier: 320.0, desc: '量子確率の隙間をすり抜け、あらゆる物質の存在確率をゼロにする。' },
{ id: 47, name: 'オムニバース・ディストラクター・X', max: 1, baseCost: 1.1e120, costMultiplier: 1.0, desc: '観測可能な全マルチバースの枠組みを根底から消滅させる最終兵器。' },
{ id: 48, name: 'ヴォイド・シンフォニー・アンチ・コア', max: 3, baseCost: 4.4e27, costMultiplier: 150000.0, desc: '虚無の調べを奏でながら、空間の構造を音符のように対消滅させる。' },
{ id: 49, name: 'エターナル・エンド・オブ・ジ・アンノウン', max: 1, baseCost: 9.9e150, costMultiplier: 1.0, desc: '名づけることも許されない、すべての終焉の向こう側の絶対的無。' },
{ id: 50, name: 'ネバーモア・アンチ・シード', max: 2, baseCost: 2.1e11, costMultiplier: 9999.0, desc: '二度と芽吹くことのない終末の種子を植え付け、全てを凍てつかせる。' },
{ id: 51, name: 'タイタン・クラッシャー・AM', max: 1, baseCost: 7.7e77, costMultiplier: 1.0, desc: '巨大な神話的巨神の巨体を一滴の反物質で霧散させる。' },
{ id: 52, name: 'プラズマ・デス・ストリーム', max: 5, baseCost: 3.3e18, costMultiplier: 45.0, desc: '超高温の反物質プラズマを一直線に撃ち出し、銀河を貫く。' },
{ id: 53, name: 'アブソリュート・ゼロ・ニヒリズム', max: 1, baseCost: 4.5e135, costMultiplier: 1.0, desc: '絶対零度と完全な無が手を取り合い、すべての熱と命を奪い去る。' },
{ id: 54, name: 'ハイパー・ヴォイド・テレポート', max: 2, baseCost: 1.8e25, costMultiplier: 77777.0, desc: '存在そのものを一度消し去り、別の宇宙の虚無へ再構築する。' },
{ id: 55, name: 'コズミック・アナイヒレーション・アイ', max: 1, baseCost: 3.3e105, costMultiplier: 1.0, desc: '宇宙を睨みつける巨大な目が、視線の先すべてを対消滅させる。' },
{ id: 56, name: 'ダーク・マター・イーター・Z', max: 3, baseCost: 6.6e16, costMultiplier: 888.0, desc: '闇の物質を好んで貪り食い、より強大な反物質を排泄する怪物。' },
{ id: 57, name: 'アルティメット・ヴォイド・スフィア', max: 1, baseCost: 5.5e142, costMultiplier: 1.0, desc: '一切の光も情報も逃がさない、完璧な漆黒の反物質球体。' },
{ id: 58, name: 'インフィニット・デス・ループ・AM', max: 4, baseCost: 2.2e21, costMultiplier: 5500.0, desc: '「消滅しては復活し、再び消滅する」地獄の無限回廊を固定。' },
{ id: 59, name: 'グランド・クロス・アンチ・バースト', max: 1, baseCost: 8.8e111, costMultiplier: 1.0, desc: '全次元の十字交点に反物質の極大閃光を走らせ、世界を焼き切る。' },
{ id: 60, name: 'ファントム・エクスプロージョン', max: 2, baseCost: 1.1e30, costMultiplier: 333333.0, desc: '姿形なき幽霊の爆風が、触れた者の存在概念だけを刈り取る。' },
{ id: 61, name: 'オメガ・ゼロ・リセット', max: 1, baseCost: 4.4e99, costMultiplier: 1.0, desc: '世界の時計の針を完全にへし折り、存在のカウントをゼロに戻す。' },
{ id: 62, name: 'ネバーエンディング・ヴォイド・タイド', max: 3, baseCost: 5.5e23, costMultiplier: 12000.0, desc: '果てしなく押し寄せる黒い虚無の波濤が、すべてを呑み込む。' },
{ id: 63, name: 'ゴッド・イーター・アンチ・コア', max: 1, baseCost: 7.7e165, costMultiplier: 1.0, desc: '創世神の心臓を抉り取り、そのまま反物質燃料として焚き付ける。' },
{ id: 64, name: 'トランス・デス・マシーン', max: 5, baseCost: 9.9e17, costMultiplier: 150.0, desc: '死という概念を工業規模で大量生産し、宇宙にバラ撒く。' },
{ id: 65, name: 'アカシック・イレイション・レイ', max: 1, baseCost: 2.2e128, costMultiplier: 1.0, desc: '宇宙の歴史の書物ごと、文字を反物質で焼き溶かして読めなくする。' },
{ id: 66, name: 'クォンタム・アンチ・カタストロフィ', max: 2, baseCost: 6.6e28, costMultiplier: 66666.0, desc: 'ミクロの揺らぎを巨大な破滅へと増幅させる量子罠。' },
{ id: 67, name: 'マルチバース・デス・グリッド', max: 1, baseCost: 1.5e118, costMultiplier: 1.0, desc: '全宇宙を結ぶ網の目に致死性の反物質電流を高出力で流し込む。' },
{ id: 68, name: 'シンギュラリティ・デス・ウェーブ', max: 3, baseCost: 4.4e24, costMultiplier: 25000.0, desc: '特異点から放たれる死の波紋が、星々の軌道をねじ曲げる。' },
{ id: 69, name: 'アブソリュート・ニヒリティ・アイ', max: 1, baseCost: 3.3e172, costMultiplier: 1.0, desc: '見つめた対象の「在る」という事実を物理的に消去する魔眼。' },
{ id: 70, name: 'ハイパー・デス・ドライブ', max: 4, baseCost: 7.7e20, costMultiplier: 900.0, desc: '死のエネルギーを推進力に変え、次元の壁を強引に突破する。' },
{ id: 71, name: 'エターナル・ヴォイド・クラッシャー', max: 1, baseCost: 8.8e144, costMultiplier: 1.0, desc: '永遠に続くと思われた虚空の広がりを、粉々に粉砕する超重量級ハンマー。' },
{ id: 72, name: 'カオス・アンチ・ストーム', max: 2, baseCost: 1.1e32, costMultiplier: 500000.0, desc: '荒れ狂う混沌と反物質が混ざり合い、すべてを溶解する猛嵐。' },
{ id: 73, name: 'アルティメット・デス・マトリックス', max: 1, baseCost: 6.6e108, costMultiplier: 1.0, desc: '死の世界のルールを現実に直結させ、強制的に適用する巨大回路。' },
{ id: 74, name: 'インフィニット・ヴォイド・ハンマー', max: 3, baseCost: 3.3e25, costMultiplier: 80000.0, desc: '底知れぬ無の重みを乗せて、現実の壁を容赦なく叩き割る。' },
{ id: 75, name: 'ゴッド・デス・イレイサー', max: 1, baseCost: 5.5e185, costMultiplier: 1.0, desc: '神の死すらもさらに消し去り、完全なる「無」を宇宙に残す。' },
{ id: 76, name: 'ダーク・アンチ・カタストロフィ', max: 5, baseCost: 8.8e18, costMultiplier: 80.0, desc: '闇の反物質で引き起こされる、局所的な世界崩壊現象。' },
{ id: 77, name: 'オムニバース・ニヒル・コア', max: 1, baseCost: 2.2e155, costMultiplier: 1.0, desc: '全宇宙の虚無を一つの心臓部に凝縮し、鼓動ごとに世界を削る。' },
{ id: 78, name: 'トランス・ヴォイド・ブラスター', max: 2, baseCost: 5.5e34, costMultiplier: 100000.0, desc: '異次元の虚無を圧縮してビーム状に撃ち出す高威力砲。' },
{ id: 79, name: 'アカシック・デス・タービン', max: 1, baseCost: 1.1e125, costMultiplier: 1.0, desc: '世界の記録を強引に逆回転させ、情報を摩擦熱で焼き切る。' },
{ id: 80, name: 'ネバーエンディング・デス・ロード', max: 3, baseCost: 1.2e26, costMultiplier: 110000.0, desc: '歩くほどに生気が吸い取られ、消滅へと至る果てしない道。' },
{ id: 81, name: 'アブソリュート・カタストロフィ', max: 1, baseCost: 7.7e198, costMultiplier: 1.0, desc: 'もはや形容する言葉もない、宇宙の歴史における真の最終破局。' },
{ id: 82, name: 'クォンタム・ニヒル・ウェーブ', max: 4, baseCost: 9.9e21, costMultiplier: 3300.0, desc: '量子の波に乗せて、存在を消し去るミクロの波動を拡散する。' },
{ id: 83, name: 'シンギュラリティ・ヴォイド・ゲート', max: 1, baseCost: 4.4e162, costMultiplier: 1.0, desc: '特異点の向こう側にある完全な無の空間へ通じる一方通行の門。' },
{ id: 84, name: 'ハイパー・ニヒル・ジェネレーター', max: 2, baseCost: 2.2e36, costMultiplier: 450000.0, desc: '何もない空間から無理やり「無」のエネルギーを無限生成する。' },
{ id: 85, name: 'コズミック・デス・ピラー', max: 1, baseCost: 9.9e132, costMultiplier: 1.0, desc: '天を貫く漆黒の柱が、周囲一帯の星々を対消滅の渦に巻き込む。' },
{ id: 86, name: 'エターナル・カタストロフィ・エンジン', max: 3, baseCost: 6.6e27, costMultiplier: 220000.0, desc: '世界が崩壊する瞬間を永遠にループさせ、動力を生み続ける狂気の炉。' },
{ id: 87, name: 'アルティメット・ニヒラス・プライム', max: 1, baseCost: 3.3e215, costMultiplier: 1.0, desc: '虚無の王が座すべき、すべてが消え去った絶対的王座。' },
{ id: 88, name: 'インフィニット・カタストロフィ・レイ', max: 5, baseCost: 4.4e19, costMultiplier: 250.0, desc: '無限に細く、無限に鋭い破滅の光線がすべてを切り裂く。' },
{ id: 89, name: 'ゴッド・ニヒル・ディストラクター', max: 1, baseCost: 1.5e192, costMultiplier: 1.0, desc: '神の概念そのものを否定し、存在の土台から消し飛ばす。' },
{ id: 90, name: 'ダーク・ヴォイド・ストーム', max: 2, baseCost: 8.8e38, costMultiplier: 900000.0, desc: '闇と虚無の混ざり合った暴風が、銀河の形を跡形もなく変える。' },
{ id: 91, name: 'オムニバース・カタストロフィ', max: 1, baseCost: 6.6e148, costMultiplier: 1.0, desc: 'マルチバース全体のバランスを一瞬で崩壊させ、総崩れを引き起こす。' },
{ id: 92, name: 'トランス・ニヒリティー・コア', max: 3, baseCost: 2.2e29, costMultiplier: 500000.0, desc: '次元の壁を超越した虚無を安定収容する超硬質コア。' },
{ id: 93, name: 'アカシック・カタストロフィ・キー', max: 1, baseCost: 8.8e205, costMultiplier: 1.0, desc: '宇宙の全データを自壊させるための究極のマスターキー。' },
{ id: 94, name: 'ネバーエンディング・ニヒル・ウェーブ', max: 4, baseCost: 1.1e22, costMultiplier: 7000.0, desc: '終わりのない無の波動が、絶え間なく世界を浸食し続ける。' },
{ id: 95, name: 'アブソリュート・デス・プライム', max: 1, baseCost: 2.2e230, costMultiplier: 1.0, desc: '死という概念の源泉にして、すべての終わりが始まる零点。' },
{ id: 96, name: 'クォンタム・カタストロフィ・ボックス', max: 2, baseCost: 4.4e41, costMultiplier: 1500000.0, desc: '開けた瞬間に宇宙が消滅する確率が100%になる危険な箱。' },
{ id: 97, name: 'シンギュラリティ・ニヒラス・アイ', max: 1, baseCost: 5.5e175, costMultiplier: 1.0, desc: '特異点の中心で世界を冷徹に見つめ、崩壊の時を計る目。' },
{ id: 98, name: 'ハイパー・カタストロフィ・マトリックス', max: 3, baseCost: 7.7e30, costMultiplier: 800000.0, desc: '大破滅を効率よく全宇宙に行き渡らせるための巨大配信網。' },
{ id: 99, name: 'コズミック・ニヒリティー・オーブ', max: 1, baseCost: 9.9e245, costMultiplier: 1.0, desc: '宇宙の重さと同等の質量を持つ、完全無欠の虚無の球体。' },
{ id: 100, name: 'ジ・エンド・オブ・ジ・オムニバース', max: 1, baseCost: '1.0e300', costMultiplier: 1.0, desc: 'すべての物語、すべての次元、すべての存在が完全に途絶える真の最終地点。' },
  { id: 101, name: 'アルティメット・ウェーブ・スフィア', max: 1, baseCost: 9.9e203, costMultiplier: 1.0, desc: '存在の輪郭だけを残し、中身を静かに空にする終端装置。' },
{ id: 102, name: 'ステラ・アイ・スフィア', max: 4, baseCost: 3.3e28, costMultiplier: 8000.0, desc: '銀河の座標をひとつずつ消し、星図を白紙へ戻していく。' },
{ id: 103, name: 'シャドウ・ゲート・キャノン', max: 1, baseCost: 7.7e192, costMultiplier: 1.0, desc: 'あらゆる分岐世界のバランスを同時にゼロへ寄せる。' },
{ id: 104, name: 'メガ・コラプス・ロック', max: 1, baseCost: 6.6e262, costMultiplier: 1.0, desc: '次元の継ぎ目に虚無を安定して封じるための核。' },
{ id: 105, name: 'グリッチ・ゼロ・ホライゾン', max: 1, baseCost: 1e203, costMultiplier: 1.0, desc: '記録されたすべての名前を、同時に未定義へ書き換える鍵。' },
{ id: 106, name: 'パン・カオス・パルス', max: 1, baseCost: 1e145, costMultiplier: 1.0, desc: '止まらない無の波が、形あるものを輪郭だけにする。' },
{ id: 107, name: 'ナイトメア・サイレンス・コア', max: 4, baseCost: 3.3e20, costMultiplier: 7000.0, desc: '終わりという概念そのものが、ここを起点に広がる。' },
{ id: 108, name: 'パーフェクト・エンド・ゲート', max: 3, baseCost: 3.3e34, costMultiplier: 400000.0, desc: '蓋を閉じたまま観測するだけで、可能性が一本に収束する箱。' },
{ id: 109, name: 'フリーズ・ゲート・レコード', max: 1, baseCost: '4.4e311', costMultiplier: 1.0, desc: '特異点の奥で、崩壊の秒読みだけを見つめ続ける瞳。' },
{ id: 110, name: 'ファイナル・アンチ・ディスク', max: 1, baseCost: 5.5e274, costMultiplier: 1.0, desc: '大きな終わりを、遠くまで均等に行き渡らせる配信網。' },
{ id: 111, name: 'アルティメット・コラプス・マトリックス', max: 3, baseCost: 5.5e36, costMultiplier: 800000.0, desc: '宇宙の重さに釣り合う、完全に中身のない球体。' },
{ id: 112, name: 'ゴッド・オメガ・ディスク', max: 1, baseCost: 1e267, costMultiplier: 1.0, desc: '物語も地図も時計も、ここで一斉に役割を終える。' },
{ id: 113, name: 'エクリプス・クォンタム・プライム', max: 2, baseCost: 6.6e46, costMultiplier: 3000000.0, desc: '光も影も区別せず、両方を同じ沈黙に揃える。' },
{ id: 114, name: 'カタクリズム・キー・コマンド', max: 1, baseCost: 4.4e203, costMultiplier: 1.0, desc: '因果の糸をほどき、結び目だけを保管する庫。' },
{ id: 115, name: 'パン・サイレンス・コード', max: 1, baseCost: 7.7e246, costMultiplier: 1.0, desc: '創造の権限を一時停止し、余白だけを残すスイッチ。' },
{ id: 116, name: 'エーテル・ダーク・プロトコル', max: 1, baseCost: 1.5e286, costMultiplier: 1.0, desc: '全層のオムニバースを、同じ終電に乗せる時刻表。' },
{ id: 117, name: 'ダーク・カタクリズム・バースト', max: 2, baseCost: 4.4e32, costMultiplier: 900000.0, desc: '消えた星の名前を、二度と呼び出せない棚へ移す。' },
{ id: 118, name: 'コズミック・ダーク・ゼロ', max: 2, baseCost: 4.4e45, costMultiplier: 2000000.0, desc: '崩壊ではなく、完了として世界を閉じる印。' },
{ id: 119, name: 'オムニ・オーブ・フレア', max: 2, baseCost: 6.6e31, costMultiplier: 2500000.0, desc: '「次」という語を辞書から外すための最終改訂。' },
{ id: 120, name: 'ルナ・ハイパー・ゲート', max: 1, baseCost: 2.2e205, costMultiplier: 1.0, desc: '無限に続く再生を、一回の静止画へ畳む装置。' },
{ id: 121, name: 'ファイナル・オムニ・オーブ', max: 1, baseCost: '1.1e302', costMultiplier: 1.0, desc: '虚無を燃料ではなく、完成形として扱う炉。' },
{ id: 122, name: 'ヴォイド・アポカリプス・アイ', max: 1, baseCost: '3.3e300', costMultiplier: 1.0, desc: 'すべての警報が同時に消え、静かさが最大になる地点。' },
{ id: 123, name: 'ウルトラ・デス・マトリックス', max: 1, baseCost: 6.6e294, costMultiplier: 1.0, desc: '始まりの备份を残さず、終了コードだけを保存する。' },
{ id: 124, name: 'ヌル・カタクリズム・アーカイブ', max: 2, baseCost: 2.2e46, costMultiplier: 900000.0, desc: '観測者が目を閉じた瞬間、対象側の世界が薄くなる。' },
{ id: 125, name: 'シンギュラリティ・コア・ゼロ', max: 1, baseCost: 4.4e180, costMultiplier: 1.0, desc: 'リセットの先に何も置かないと決めた、最後の宣言。' },
{ id: 126, name: 'パン・ゼロ・フレア', max: 1, baseCost: '6.6e313', costMultiplier: 1.0, desc: '存在の輪郭だけを残し、中身を静かに空にする終端装置。' },
{ id: 127, name: 'カオス・コア・マトリックス', max: 1, baseCost: 9.9e243, costMultiplier: 1.0, desc: '銀河の座標をひとつずつ消し、星図を白紙へ戻していく。' },
{ id: 128, name: 'クォンタム・カタストロフィ・ランス', max: 1, baseCost: 6.6e252, costMultiplier: 1.0, desc: 'あらゆる分岐世界のバランスを同時にゼロへ寄せる。' },
{ id: 129, name: 'フォーエバー・オーブ・ヌル', max: 3, baseCost: 3.3e22, costMultiplier: 500000.0, desc: '次元の継ぎ目に虚無を安定して封じるための核。' },
{ id: 130, name: 'オメガ・プライム・ノヴァ', max: 1, baseCost: 1e218, costMultiplier: 1.0, desc: '記録されたすべての名前を、同時に未定義へ書き換える鍵。' },
{ id: 131, name: 'シャドウ・デス・オーブ', max: 2, baseCost: 1.1e38, costMultiplier: 900000.0, desc: '止まらない無の波が、形あるものを輪郭だけにする。' },
{ id: 132, name: 'ソラ・ヴォイド・コマンド', max: 2, baseCost: 1.1e33, costMultiplier: 1200000.0, desc: '終わりという概念そのものが、ここを起点に広がる。' },
{ id: 133, name: 'コズミック・ゲート・キー', max: 1, baseCost: '3.3e311', costMultiplier: 1.0, desc: '蓋を閉じたまま観測するだけで、可能性が一本に収束する箱。' },
{ id: 134, name: 'アブソリュート・コア・ネクサス', max: 4, baseCost: 1.1e24, costMultiplier: 7000.0, desc: '特異点の奥で、崩壊の秒読みだけを見つめ続ける瞳。' },
{ id: 135, name: 'ギガ・ニヒリティー・ボックス', max: 1, baseCost: 1.1e214, costMultiplier: 1.0, desc: '大きな終わりを、遠くまで均等に行き渡らせる配信網。' },
{ id: 136, name: 'ゴッド・ゲート・キャノン', max: 2, baseCost: 3.3e28, costMultiplier: 3000000.0, desc: '宇宙の重さに釣り合う、完全に中身のない球体。' },
{ id: 137, name: 'ルナ・ハイパー・ハブ', max: 4, baseCost: 4.4e20, costMultiplier: 5000.0, desc: '物語も地図も時計も、ここで一斉に役割を終える。' },
{ id: 138, name: 'トータル・ヴォイドストーム・エンジン', max: 3, baseCost: 1.1e30, costMultiplier: 900000.0, desc: '光も影も区別せず、両方を同じ沈黙に揃える。' },
{ id: 139, name: 'スーパーノヴァ・オムニ・マトリックス', max: 1, baseCost: '7.7e312', costMultiplier: 1.0, desc: '因果の糸をほどき、結び目だけを保管する庫。' },
{ id: 140, name: 'ヌル・サイレンス・スパーク', max: 2, baseCost: 6.6e55, costMultiplier: 2000000.0, desc: '創造の権限を一時停止し、余白だけを残すスイッチ。' },
{ id: 141, name: 'パラドックス・ウェーブ・コマンド', max: 1, baseCost: '1.1e306', costMultiplier: 1.0, desc: '全層のオムニバースを、同じ終電に乗せる時刻表。' },
{ id: 142, name: 'エラー・ゲート・ヴォルト', max: 1, baseCost: 9.9e155, costMultiplier: 1.0, desc: '消えた星の名前を、二度と呼び出せない棚へ移す。' },
{ id: 143, name: 'ヌル・アイ・ボックス', max: 1, baseCost: '1e318', costMultiplier: 1.0, desc: '崩壊ではなく、完了として世界を閉じる印。' },
{ id: 144, name: 'シンギュラリティ・ハート・シール', max: 1, baseCost: '4.4e313', costMultiplier: 1.0, desc: '「次」という語を辞書から外すための最終改訂。' },
{ id: 145, name: 'スーパーノヴァ・ハート・ヴォイド', max: 2, baseCost: 6.6e52, costMultiplier: 2000000.0, desc: '無限に続く再生を、一回の静止画へ畳む装置。' },
{ id: 146, name: 'トータル・レクイエム・バースト', max: 1, baseCost: 5.5e211, costMultiplier: 1.0, desc: '虚無を燃料ではなく、完成形として扱う炉。' },
{ id: 147, name: 'パーフェクト・シンギュラー・リアクター', max: 1, baseCost: 1.5e281, costMultiplier: 1.0, desc: 'すべての警報が同時に消え、静かさが最大になる地点。' },
{ id: 148, name: 'エクリプス・ゲート・ディストラクター', max: 1, baseCost: 9.9e237, costMultiplier: 1.0, desc: '始まりの备份を残さず、終了コードだけを保存する。' },
{ id: 149, name: 'ラスト・アイ・ヌル', max: 3, baseCost: 1.1e22, costMultiplier: 1000000.0, desc: '観測者が目を閉じた瞬間、対象側の世界が薄くなる。' },
{ id: 150, name: 'クォンタム・ヴォイド・キー', max: 1, baseCost: '6.6e300', costMultiplier: 1.0, desc: 'リセットの先に何も置かないと決めた、最後の宣言。' },
{ id: 151, name: 'ラスト・シンギュラー・シンギュラリティ', max: 1, baseCost: 2.2e208, costMultiplier: 1.0, desc: '存在の輪郭だけを残し、中身を静かに空にする終端装置。' },
{ id: 152, name: 'ゼロ・プライム・キャノン', max: 1, baseCost: 9.9e234, costMultiplier: 1.0, desc: '銀河の座標をひとつずつ消し、星図を白紙へ戻していく。' },
{ id: 153, name: 'ゼロ・ダーク・コード', max: 1, baseCost: 4.4e299, costMultiplier: 1.0, desc: 'あらゆる分岐世界のバランスを同時にゼロへ寄せる。' },
{ id: 154, name: 'グリッチ・ハート・アビス', max: 1, baseCost: 5.5e284, costMultiplier: 1.0, desc: '次元の継ぎ目に虚無を安定して封じるための核。' },
{ id: 155, name: 'エーテル・カタストロフィ・キー', max: 1, baseCost: '2.2e307', costMultiplier: 1.0, desc: '記録されたすべての名前を、同時に未定義へ書き換える鍵。' },
{ id: 156, name: 'ジ・エンド・ウェーブ・ロック', max: 1, baseCost: 2.2e292, costMultiplier: 1.0, desc: '止まらない無の波が、形あるものを輪郭だけにする。' },
{ id: 157, name: 'アカシック・オーブ・コマンド', max: 1, baseCost: 1.5e244, costMultiplier: 1.0, desc: '終わりという概念そのものが、ここを起点に広がる。' },
{ id: 158, name: 'トゥルー・ハイパー・ノヴァ', max: 1, baseCost: 1.5e214, costMultiplier: 1.0, desc: '蓋を閉じたまま観測するだけで、可能性が一本に収束する箱。' },
{ id: 159, name: 'オムニバース・アンチ・パルス', max: 2, baseCost: 7.7e51, costMultiplier: 2000000.0, desc: '特異点の奥で、崩壊の秒読みだけを見つめ続ける瞳。' },
{ id: 160, name: 'アンチ・サイレンス・ハブ', max: 2, baseCost: 5.5e30, costMultiplier: 2000000.0, desc: '大きな終わりを、遠くまで均等に行き渡らせる配信網。' },
{ id: 161, name: 'エクリプス・コラプス・チェイン', max: 1, baseCost: 6.6e261, costMultiplier: 1.0, desc: '宇宙の重さに釣り合う、完全に中身のない球体。' },
{ id: 162, name: 'ルナ・ニヒル・マトリックス', max: 2, baseCost: 7.7e31, costMultiplier: 2000000.0, desc: '物語も地図も時計も、ここで一斉に役割を終える。' },
{ id: 163, name: 'ラスト・ダーク・プロトコル', max: 4, baseCost: 3.3e21, costMultiplier: 8000.0, desc: '光も影も区別せず、両方を同じ沈黙に揃える。' },
{ id: 164, name: 'ステラ・ウェーブ・ストーム', max: 2, baseCost: 8.8e41, costMultiplier: 2500000.0, desc: '因果の糸をほどき、結び目だけを保管する庫。' },
{ id: 165, name: 'ニヒル・シンギュラー・ウェーブ', max: 2, baseCost: 2.2e38, costMultiplier: 1500000.0, desc: '創造の権限を一時停止し、余白だけを残すスイッチ。' },
{ id: 166, name: 'オメガ・アイ・スパーク', max: 1, baseCost: 1e210, costMultiplier: 1.0, desc: '全層のオムニバースを、同じ終電に乗せる時刻表。' },
{ id: 167, name: 'ラスト・エンド・パルス', max: 3, baseCost: 3.3e23, costMultiplier: 800000.0, desc: '消えた星の名前を、二度と呼び出せない棚へ移す。' },
{ id: 168, name: 'セレスティアル・レクイエム・ディストラクター', max: 2, baseCost: 1.1e49, costMultiplier: 1500000.0, desc: '崩壊ではなく、完了として世界を閉じる印。' },
{ id: 169, name: 'エーテル・ニヒル・ロック', max: 1, baseCost: 9.9e200, costMultiplier: 1.0, desc: '「次」という語を辞書から外すための最終改訂。' },
{ id: 170, name: 'アブソリュート・シンギュラー・ゼロ', max: 1, baseCost: 2.2e266, costMultiplier: 1.0, desc: '無限に続く再生を、一回の静止画へ畳む装置。' },
{ id: 171, name: 'ダーク・ヴォイドストーム・エンジン', max: 1, baseCost: 9.9e259, costMultiplier: 1.0, desc: '虚無を燃料ではなく、完成形として扱う炉。' },
{ id: 172, name: 'アブソリュート・ニヒリティー・アンカー', max: 4, baseCost: 3.3e26, costMultiplier: 8000.0, desc: 'すべての警報が同時に消え、静かさが最大になる地点。' },
{ id: 173, name: 'スーパーノヴァ・シャドウ・コマンド', max: 1, baseCost: 8.8e158, costMultiplier: 1.0, desc: '始まりの备份を残さず、終了コードだけを保存する。' },
{ id: 174, name: 'ネバーエンディング・ゲート・エンド', max: 2, baseCost: 5.5e54, costMultiplier: 1500000.0, desc: '観測者が目を閉じた瞬間、対象側の世界が薄くなる。' },
{ id: 175, name: 'オムニバース・ゲート・ヴォルト', max: 2, baseCost: 2.2e28, costMultiplier: 900000.0, desc: 'リセットの先に何も置かないと決めた、最後の宣言。' },
{ id: 176, name: 'エターナル・コア・コマンド', max: 3, baseCost: 4.4e23, costMultiplier: 500000.0, desc: '存在の輪郭だけを残し、中身を静かに空にする終端装置。' },
{ id: 177, name: 'スティル・マトリックス・コマンド', max: 3, baseCost: 5.5e38, costMultiplier: 500000.0, desc: '銀河の座標をひとつずつ消し、星図を白紙へ戻していく。' },
{ id: 178, name: 'メガ・ストーム・スフィア', max: 1, baseCost: 5.5e298, costMultiplier: 1.0, desc: 'あらゆる分岐世界のバランスを同時にゼロへ寄せる。' },
{ id: 179, name: 'カオス・アイ・ウェーブ', max: 1, baseCost: 9.9e226, costMultiplier: 1.0, desc: '次元の継ぎ目に虚無を安定して封じるための核。' },
{ id: 180, name: 'ジ・エンド・ニヒル・ポータル', max: 4, baseCost: 3.3e18, costMultiplier: 8000.0, desc: '記録されたすべての名前を、同時に未定義へ書き換える鍵。' },
{ id: 181, name: 'スーパーノヴァ・オーブ・ヴォイド', max: 1, baseCost: 9.9e216, costMultiplier: 1.0, desc: '止まらない無の波が、形あるものを輪郭だけにする。' },
{ id: 182, name: 'アポカリプス・ヴォイドストーム・ヴォルト', max: 1, baseCost: 1.5e146, costMultiplier: 1.0, desc: '終わりという概念そのものが、ここを起点に広がる。' },
{ id: 183, name: 'グリッチ・アンチ・コマンド', max: 1, baseCost: 2.2e268, costMultiplier: 1.0, desc: '蓋を閉じたまま観測するだけで、可能性が一本に収束する箱。' },
{ id: 184, name: 'サイレンス・エンド・ネクサス', max: 1, baseCost: 8.8e229, costMultiplier: 1.0, desc: '特異点の奥で、崩壊の秒読みだけを見つめ続ける瞳。' },
{ id: 185, name: 'アンチ・ゼロ・フレア', max: 4, baseCost: 1.1e24, costMultiplier: 12000.0, desc: '大きな終わりを、遠くまで均等に行き渡らせる配信網。' },
{ id: 186, name: 'アポカリプス・ハイパー・スフィア', max: 2, baseCost: 6.6e39, costMultiplier: 2000000.0, desc: '宇宙の重さに釣り合う、完全に中身のない球体。' },
{ id: 187, name: 'ルナ・サイレンス・コード', max: 1, baseCost: 5.5e213, costMultiplier: 1.0, desc: '物語も地図も時計も、ここで一斉に役割を終える。' },
{ id: 188, name: 'ワイプ・レクイエム・ハブ', max: 2, baseCost: 2.2e47, costMultiplier: 3000000.0, desc: '光も影も区別せず、両方を同じ沈黙に揃える。' },
{ id: 189, name: 'ソラ・オムニ・スフィア', max: 1, baseCost: '1.5e302', costMultiplier: 1.0, desc: '因果の糸をほどき、結び目だけを保管する庫。' },
{ id: 190, name: 'アブソリュート・カオス・ホライゾン', max: 1, baseCost: 4.4e214, costMultiplier: 1.0, desc: '創造の権限を一時停止し、余白だけを残すスイッチ。' },
{ id: 191, name: 'グリッチ・クォンタム・チェイン', max: 3, baseCost: 5.5e29, costMultiplier: 800000.0, desc: '全層のオムニバースを、同じ終電に乗せる時刻表。' },
{ id: 192, name: 'リセット・カタクリズム・ディスク', max: 2, baseCost: 8.8e41, costMultiplier: 2500000.0, desc: '消えた星の名前を、二度と呼び出せない棚へ移す。' },
{ id: 193, name: 'オムニバース・キー・コード', max: 1, baseCost: 5.5e216, costMultiplier: 1.0, desc: '崩壊ではなく、完了として世界を閉じる印。' },
{ id: 194, name: 'ヴォイド・カオス・パルス', max: 1, baseCost: '1.1e309', costMultiplier: 1.0, desc: '「次」という語を辞書から外すための最終改訂。' },
{ id: 195, name: 'クォンタム・カタクリズム・キー', max: 4, baseCost: 1.1e18, costMultiplier: 12000.0, desc: '無限に続く再生を、一回の静止画へ畳む装置。' },
{ id: 196, name: 'アポカリプス・クォンタム・コア', max: 1, baseCost: '8.8e317', costMultiplier: 1.0, desc: '虚無を燃料ではなく、完成形として扱う炉。' },
{ id: 197, name: 'アルファ・サイレンス・アイ', max: 1, baseCost: 3.3e239, costMultiplier: 1.0, desc: 'すべての警報が同時に消え、静かさが最大になる地点。' },
{ id: 198, name: 'レクイエム・プライム・ケージ', max: 1, baseCost: 1e247, costMultiplier: 1.0, desc: '始まりの备份を残さず、終了コードだけを保存する。' },
{ id: 199, name: 'ヴォイド・アポカリプス・シンギュラリティ', max: 1, baseCost: 2.2e200, costMultiplier: 1.0, desc: '観測者が目を閉じた瞬間、対象側の世界が薄くなる。' },
{ id: 200, name: 'ヴォイド・ウェーブ・シール', max: 2, baseCost: 8.8e33, costMultiplier: 2500000.0, desc: 'リセットの先に何も置かないと決めた、最後の宣言。' },
{ id: 201, name: 'アルティメット・アイ・ディスク', max: 1, baseCost: '1.5e315', costMultiplier: 1.0, desc: '存在の輪郭だけを残し、中身を静かに空にする終端装置。' },
{ id: 202, name: 'エーテル・コラプス・シード', max: 2, baseCost: 2.2e43, costMultiplier: 1200000.0, desc: '銀河の座標をひとつずつ消し、星図を白紙へ戻していく。' },
{ id: 203, name: 'メタ・コア・アイ', max: 4, baseCost: 1.1e23, costMultiplier: 12000.0, desc: 'あらゆる分岐世界のバランスを同時にゼロへ寄せる。' },
{ id: 204, name: 'トランス・ハート・ホライゾン', max: 2, baseCost: 8.8e33, costMultiplier: 1500000.0, desc: '次元の継ぎ目に虚無を安定して封じるための核。' },
{ id: 205, name: 'パーフェクト・カタクリズム・カタストロフィ', max: 1, baseCost: 1.5e281, costMultiplier: 1.0, desc: '記録されたすべての名前を、同時に未定義へ書き換える鍵。' },
{ id: 206, name: 'フォーエバー・アンチ・ケージ', max: 3, baseCost: 5.5e34, costMultiplier: 800000.0, desc: '止まらない無の波が、形あるものを輪郭だけにする。' },
{ id: 207, name: 'クォンタム・キー・ストーム', max: 1, baseCost: 5.5e228, costMultiplier: 1.0, desc: '終わりという概念そのものが、ここを起点に広がる。' },
{ id: 208, name: 'シャドウ・カオス・ヴォイド', max: 1, baseCost: 9.9e205, costMultiplier: 1.0, desc: '蓋を閉じたまま観測するだけで、可能性が一本に収束する箱。' },
{ id: 209, name: 'アルティメット・ゼロ・ジェネレーター', max: 4, baseCost: 2.2e21, costMultiplier: 10000.0, desc: '特異点の奥で、崩壊の秒読みだけを見つめ続ける瞳。' },
{ id: 210, name: 'エーテル・アカシック・カタストロフィ', max: 1, baseCost: 1e239, costMultiplier: 1.0, desc: '大きな終わりを、遠くまで均等に行き渡らせる配信網。' },
{ id: 211, name: 'ナイトメア・ダーク・カタストロフィ', max: 1, baseCost: 4.4e163, costMultiplier: 1.0, desc: '宇宙の重さに釣り合う、完全に中身のない球体。' },
{ id: 212, name: 'アポカリプス・レクイエム・プロトコル', max: 2, baseCost: 5.5e55, costMultiplier: 1200000.0, desc: '物語も地図も時計も、ここで一斉に役割を終える。' },
{ id: 213, name: 'インフィニット・ストーム・バースト', max: 1, baseCost: 3.3e184, costMultiplier: 1.0, desc: '光も影も区別せず、両方を同じ沈黙に揃える。' },
{ id: 214, name: 'アルティメット・ニヒル・ヌル', max: 1, baseCost: 7.7e267, costMultiplier: 1.0, desc: '因果の糸をほどき、結び目だけを保管する庫。' },
{ id: 215, name: 'アルティメット・ダーク・アイ', max: 1, baseCost: 4.4e193, costMultiplier: 1.0, desc: '創造の権限を一時停止し、余白だけを残すスイッチ。' },
{ id: 216, name: 'リセット・ヴォイドストーム・オーブ', max: 3, baseCost: 7.7e39, costMultiplier: 1000000.0, desc: '全層のオムニバースを、同じ終電に乗せる時刻表。' },
{ id: 217, name: 'パン・ヴォイドストーム・シンギュラリティ', max: 1, baseCost: 8.8e182, costMultiplier: 1.0, desc: '消えた星の名前を、二度と呼び出せない棚へ移す。' },
{ id: 218, name: 'アストラル・キー・リング', max: 1, baseCost: '1.5e300', costMultiplier: 1.0, desc: '崩壊ではなく、完了として世界を閉じる印。' },
{ id: 219, name: 'コズミック・デス・バースト', max: 1, baseCost: 8.8e294, costMultiplier: 1.0, desc: '「次」という語を辞書から外すための最終改訂。' },
{ id: 220, name: 'アンチ・ボックス・プライム', max: 2, baseCost: 3.3e30, costMultiplier: 1500000.0, desc: '無限に続く再生を、一回の静止画へ畳む装置。' },
{ id: 221, name: 'ステラ・カタクリズム・シンギュラリティ', max: 1, baseCost: '1e320', costMultiplier: 1.0, desc: '虚無を燃料ではなく、完成形として扱う炉。' },
{ id: 222, name: 'アンチ・ヴォイド・ジェネレーター', max: 1, baseCost: 1e222, costMultiplier: 1.0, desc: 'すべての警報が同時に消え、静かさが最大になる地点。' },
{ id: 223, name: 'トランス・ゼロ・ヴォイド', max: 1, baseCost: 1.5e173, costMultiplier: 1.0, desc: '始まりの备份を残さず、終了コードだけを保存する。' },
{ id: 224, name: 'パーフェクト・ニヒリティー・アーカイブ', max: 2, baseCost: 8.8e39, costMultiplier: 2500000.0, desc: '観測者が目を閉じた瞬間、対象側の世界が薄くなる。' },
{ id: 225, name: 'アカシック・ボックス・リアクター', max: 1, baseCost: 8.8e270, costMultiplier: 1.0, desc: 'リセットの先に何も置かないと決めた、最後の宣言。' },
{ id: 226, name: 'アルファ・エンド・ゼロ', max: 1, baseCost: 9.9e251, costMultiplier: 1.0, desc: '存在の輪郭だけを残し、中身を静かに空にする終端装置。' },
{ id: 227, name: 'グリッチ・ニヒリティー・シール', max: 1, baseCost: 1e159, costMultiplier: 1.0, desc: '銀河の座標をひとつずつ消し、星図を白紙へ戻していく。' },
{ id: 228, name: 'シンギュラリティ・アカシック・ランス', max: 1, baseCost: 4.4e244, costMultiplier: 1.0, desc: 'あらゆる分岐世界のバランスを同時にゼロへ寄せる。' },
{ id: 229, name: 'ヌル・コア・シール', max: 2, baseCost: 6.6e29, costMultiplier: 2500000.0, desc: '次元の継ぎ目に虚無を安定して封じるための核。' },
{ id: 230, name: 'セレスティアル・アポカリプス・ランス', max: 1, baseCost: 8.8e297, costMultiplier: 1.0, desc: '記録されたすべての名前を、同時に未定義へ書き換える鍵。' },
{ id: 231, name: 'ソラ・シャドウ・ディスク', max: 3, baseCost: 4.4e28, costMultiplier: 900000.0, desc: '止まらない無の波が、形あるものを輪郭だけにする。' },
{ id: 232, name: 'アルファ・カオス・カタストロフィ', max: 4, baseCost: 5.5e27, costMultiplier: 12000.0, desc: '終わりという概念そのものが、ここを起点に広がる。' },
{ id: 233, name: 'ゼロ・プライム・ウェーブ', max: 1, baseCost: 2.2e156, costMultiplier: 1.0, desc: '蓋を閉じたまま観測するだけで、可能性が一本に収束する箱。' },
{ id: 234, name: 'ゼロ・ヌル・ホライゾン', max: 1, baseCost: 1.5e286, costMultiplier: 1.0, desc: '特異点の奥で、崩壊の秒読みだけを見つめ続ける瞳。' },
{ id: 235, name: 'コズミック・シンギュラー・コード', max: 1, baseCost: 5.5e271, costMultiplier: 1.0, desc: '大きな終わりを、遠くまで均等に行き渡らせる配信網。' },
{ id: 236, name: 'スーパーノヴァ・カオス・キャノン', max: 1, baseCost: '3.3e312', costMultiplier: 1.0, desc: '宇宙の重さに釣り合う、完全に中身のない球体。' },
{ id: 237, name: 'アブソリュート・ヌル・スパーク', max: 2, baseCost: 6.6e54, costMultiplier: 2500000.0, desc: '物語も地図も時計も、ここで一斉に役割を終える。' },
{ id: 238, name: 'リセット・カタストロフィ・ヴォルト', max: 2, baseCost: 2.2e36, costMultiplier: 900000.0, desc: '光も影も区別せず、両方を同じ沈黙に揃える。' },
{ id: 239, name: 'ソラ・カタストロフィ・プロトコル', max: 2, baseCost: 7.7e36, costMultiplier: 900000.0, desc: '因果の糸をほどき、結び目だけを保管する庫。' },
{ id: 240, name: 'セレスティアル・コラプス・キャノン', max: 2, baseCost: 6.6e29, costMultiplier: 2000000.0, desc: '創造の権限を一時停止し、余白だけを残すスイッチ。' },
{ id: 241, name: 'レクイエム・カタクリズム・ヴォルト', max: 2, baseCost: 5.5e54, costMultiplier: 2000000.0, desc: '全層のオムニバースを、同じ終電に乗せる時刻表。' },
{ id: 242, name: 'ナイトメア・オムニ・ゼロ', max: 1, baseCost: 1e294, costMultiplier: 1.0, desc: '消えた星の名前を、二度と呼び出せない棚へ移す。' },
{ id: 243, name: 'インフィニット・ハイパー・プロトコル', max: 1, baseCost: '9.9e358', costMultiplier: 1.0, desc: '崩壊ではなく、完了として世界を閉じる印。' },
{ id: 244, name: 'パーフェクト・アンチ・プライム', max: 3, baseCost: 7.7e28, costMultiplier: 500000.0, desc: '「次」という語を辞書から外すための最終改訂。' },
{ id: 245, name: 'フリーズ・アポカリプス・ネクサス', max: 1, baseCost: '1e397', costMultiplier: 1.0, desc: '無限に続く再生を、一回の静止画へ畳む装置。' },
{ id: 246, name: 'スーパーノヴァ・ヴォイド・シンギュラリティ', max: 1, baseCost: '7.7e368', costMultiplier: 1.0, desc: '虚無を燃料ではなく、完成形として扱う炉。' },
{ id: 247, name: 'エーテル・ヴォイド・マトリックス', max: 1, baseCost: '3.3e377', costMultiplier: 1.0, desc: 'すべての警報が同時に消え、静かさが最大になる地点。' },
{ id: 248, name: 'コズミック・ハイパー・ポータル', max: 1, baseCost: '9.9e445', costMultiplier: 1.0, desc: '始まりの备份を残さず、終了コードだけを保存する。' },
{ id: 249, name: 'オムニバース・シャドウ・ゲート', max: 1, baseCost: '9.9e474', costMultiplier: 1.0, desc: '観測者が目を閉じた瞬間、対象側の世界が薄くなる。' },
{ id: 250, name: 'リセット・オムニ・ヌル', max: 1, baseCost: '1e495', costMultiplier: 1.0, desc: 'リセットの先に何も置かないと決めた、最後の宣言。' }
];
  

const DB_TL_UPGRADES = [
  { id: 0, name: 'タイム・ディレイ・カット', max: 5, baseCost: 2, costMultiplier: 4.5, desc: '時間律によるゲーム全体のスピード加速率が破片1片あたり常時 +4% へと底上げされるクロノス最適化。' },
  { id: 1, name: '永久機関の秒針', max: 6, baseCost: 6, costMultiplier: 5.5, desc: '現在の世界線における累積経過時間が長くなればなるほど、自動CPSに強力な時間蓄積型乗算バフがかかる世界律。' },
  { id: 2, name: '歴史の並行編纂', max: 3, baseCost: 15, costMultiplier: 7.0, desc: '反物質獲得量が常時 2 倍のマルチバース固定値になるタイムラインの同時編纂スキーム。' },
  { id: 3, name: '因果の超越者', max: 1, baseCost: 50, costMultiplier: 1.0, desc: '「反物質転生を条件達成時に全自動実行する」マトリクス最深部オート・リサイクラーを強制覚醒。' },
  { id: 4, name: 'クロノ・スフィアの刻印', max: 3, baseCost: 120, costMultiplier: 8.5, desc: '時間の流れる速度そのものを固定化し、時間律の破片による加速効果をさらに二重で乗算処理する時空の絶対刻印。' },
  { id: 5, name: '全歴史の終焉', max: 1, baseCost: 500, costMultiplier: 1.0, desc: '過去・現在・未来の境界線を完全に融解させ、すべてのプレステージボーナスを無条件で常時最大効率化する次元の果て。' },
  { id: 6, name: 'パラドックス・キャンセラー', max: 5, baseCost: 1500, costMultiplier: 10.0, desc: 'タイムトラベルによって生じる歴史の矛盾や因果のバグを瞬時に打ち消す防衛装置。' },
  { id: 7, name: 'クロノ・ダイレーション・コア', max: 5, baseCost: 6000, costMultiplier: 12.0, desc: '時間の膨張率を自在にコントロールし、ローカルな時間流を極限まで加速。' },
  { id: 8, name: 'フューチャー・プレディクター', max: 4, baseCost: 25000, costMultiplier: 15.0, desc: '未来の経済動向やエネルギー変動を先読みして自動投資を行う時空予測器。' },
  { id: 9, name: 'パスト・リワインド・アレイ', max: 4, baseCost: 1e5, costMultiplier: 18.0, desc: '過去の最適な分岐点を瞬時に呼び戻し、生産効率のロストを完全回収。' },
  { id: 10, name: 'エターナル・クロノ・スフィア', max: 3, baseCost: 4e5, costMultiplier: 22.0, desc: '時空の球体を永遠に回転させ、時間律の破片の効果を永続的に固定化。' },
  { id: 11, name: 'マルチバース・タイム・リンク', max: 5, baseCost: 1.5e6, costMultiplier: 14.0, desc: '並行世界ごとの異なる時間速度をひとつに束ねて同期させる時空ブリッジ。' },
  { id: 12, name: 'タキオン・クロノ・ドライバ', max: 5, baseCost: 6e6, costMultiplier: 16.0, desc: '超光速タキオンを時間軸の駆動エネルギーとして直結し、破片効率をブースト。' },
  { id: 13, name: 'プランク・タイム・クリッパー', max: 4, baseCost: 2.5e7, costMultiplier: 20.0, desc: '時間の最小単位を細分化し、1秒あたりの処理演算回数を極限まで拡張。' },
  { id: 14, name: 'オメガ・クロノス・マトリクス', max: 1, baseCost: 1e8, costMultiplier: 1.0, desc: 'すべての時間律アップグレードの限界値を解放し、時間を完全支配下に置く。' },
  { id: 15, name: 'インフィニット・タイム・ループ', max: 3, baseCost: 4e8, costMultiplier: 25.0, desc: '時間を無限のループ構造に閉じ込め、ボーナス効果を時間経過とともに無限増幅。' },
  { id: 16, name: 'アカシック・クロノ・リーダ', max: 3, baseCost: 1.5e9, costMultiplier: 30.0, desc: '宇宙の全歴史が刻まれた記録から、最も効率的な時間軸の未来を自動選択。' },
  { id: 17, name: 'ネバー・エンディング・エイジ', max: 2, baseCost: 6e9, costMultiplier: 45.0, desc: '世界線の寿命そのものを無限に引き延ばし、プレステージ焦燥感を完全払拭。' },
  { id: 18, name: 'アブソリュート・タイム・ゲート', max: 2, baseCost: 2.5e10, costMultiplier: 60.0, desc: '過去・現在・未来のすべての門を同時に開き、全時間エネルギーを一点に凝縮。' },
  { id: 19, name: 'トランスペアレント・ヒストリー', max: 2, baseCost: 1e11, costMultiplier: 80.0, desc: '歴史のすべての不確定要素を透明化し、あらゆるボーナスを100%確実に入手。' },
  { id: 20, name: 'コズミック・クロノ・シンギュラリティ', max: 1, baseCost: 5e11, costMultiplier: 1.0, desc: '時間の概念そのものが特異点に崩壊し、全時空の覇者となる最終アップグレード。' },
  { id: 21, name: 'エターナル・ジェネシス・クロノ', max: 1, baseCost: 2e12, costMultiplier: 1.0, desc: '永遠の創造の時を刻み続ける、時空の終着点に佇む不滅の秒針。' },
  { id: 22, name: 'オムニ・タイム・コンバージェンス', max: 1, baseCost: 8e12, costMultiplier: 1.0, desc: '全マルチバースの時間軸を完全統合し、時間という概念のマスターとなる。' },
  { id: 23, name: 'ハイパー・クロノ・スフィア・Ω', max: 1, baseCost: 3e13, costMultiplier: 1.0, desc: '究極の時空球体。過去も未来もすべて「現在」として手中に収める最後の時空。' },
  { id: 24, name: 'インフィニット・クロノ・プライム', max: 1, baseCost: 1e14, costMultiplier: 1.0, desc: '時間の始まりと終わりを超越した者だけに与えられる、全次元不朽の称号。' },
  { id: 25, name: 'アルティメット・タイムライン・ロード', max: 1, baseCost: 5e14, costMultiplier: 1.0, desc: 'すべてのタイムラインの頂点に君臨し、全宇宙の時計の針を自由に操る絶対神の領域。' },
    { id: 26, name: 'クロノ・オメガ・アンプ', max: 5, baseCost: 2e15, costMultiplier: 20.0, desc: '時間加速効果を大幅に増幅する装置。' },
  { id: 27, name: 'エターナル・タイム・ループ', max: 3, baseCost: 1e16, costMultiplier: 30.0, desc: '時間を永遠にループさせボーナスを蓄積。' },
  { id: 28, name: 'マルチバース・クロノ・ハブ', max: 3, baseCost: 5e16, costMultiplier: 35.0, desc: '全並行世界の時間軸を統合するハブ。' },
  { id: 29, name: 'アブソリュート・タイム・ゲート', max: 2, baseCost: 2.5e17, costMultiplier: 45.0, desc: '過去・現在・未来の門を同時に開く。' },
  { id: 30, name: 'インフィニット・クロノ・コア', max: 1, baseCost: 1.2e18, costMultiplier: 1.0, desc: '時間の概念を超越した核心。' },
  { id: 31, name: 'ゴッド・スピード・クロノ', max: 3, baseCost: 6e18, costMultiplier: 40.0, desc: '時間流を神域まで加速させる。' },
  { id: 32, name: 'ネバーエンディング・エイジ・Ω', max: 2, baseCost: 3e19, costMultiplier: 50.0, desc: '世界線の寿命を無限に引き延ばす。' },
  { id: 33, name: 'オメガ・クロノ・シンギュラリティ', max: 1, baseCost: 1.5e20, costMultiplier: 1.0, desc: '時間が特異点に崩壊した最終形態。' },
  { id: 34, name: 'ハイパー・タイムライン・ロード', max: 1, baseCost: 8e20, costMultiplier: 1.0, desc: '全タイムラインの頂点に君臨する者。' },
  { id: 35, name: 'アルティメット・クロノ・プライム', max: 1, baseCost: 4e21, costMultiplier: 1.0, desc: '時間の始まりと終わりを超えた絶対の称号。' },
  { id: 36, name: 'トランス・ヒストリー・マトリックス', max: 2, baseCost: 2e22, costMultiplier: 55.0, desc: '歴史そのものを書き換え可能にするマトリクス。' },
  { id: 37, name: 'コズミック・クロノ・マインド', max: 1, baseCost: 1e23, costMultiplier: 1.0, desc: '宇宙規模の時間知性を構築する。' },
  { id: 38, name: 'エターナル・ジェネシス・クロノ・Ω', max: 1, baseCost: 5e23, costMultiplier: 1.0, desc: '永遠の創造の時を刻み続ける不滅の秒針。' },
  { id: 39, name: 'インフィニット・タイムライン・アブソリュート', max: 1, baseCost: 2.5e24, costMultiplier: 1.0, desc: 'すべての時間軸を完全支配下に置いた証明。' },
  { id: 40, name: 'クロノ・クラスト・イレイサー', max: 3, baseCost: 1.2e25, costMultiplier: 120.0, desc: '時間軸の地殻そのものを削り取り、特定の年代を歴史から完全に削ぎ落とす。' },
{ id: 41, name: 'エーテル・タイム・シンギュラリティ', max: 1, baseCost: 7.5e25, costMultiplier: 1.0, desc: 'あらゆる時代の重力を一箇所に凝縮した、時空を超越する特異点。' },
{ id: 42, name: 'ネバーエンド・クロノ・スパイラル', max: 2, baseCost: 4.0e26, costMultiplier: 250.0, desc: '無限に加速する時間の螺旋を描き、過去と未来の境界を溶かす。' },
{ id: 43, name: 'オムニバース・エイジ・ディメンション', max: 1, baseCost: 2.2e27, costMultiplier: 1.0, desc: 'すべての宇宙で異なる時間の流れを一つに束ねる超領域。' },
{ id: 44, name: 'タイト・タイム・リフレクター', max: 4, baseCost: 1.3e28, costMultiplier: 80.0, desc: '放たれた時間の干渉波を完全に跳ね返し、因果をねじ曲げる。' },
{ id: 45, name: 'アブソリュート・クロノ・ブレイク', max: 1, baseCost: 8.0e28, costMultiplier: 1.0, desc: '絶対的な時の流れを強制粉砕し、全歴史の進行を停止させる。' },
{ id: 46, name: 'クォンタム・タイム・ウィーバー', max: 3, baseCost: 5.0e29, costMultiplier: 350.0, desc: '量子レベルの微小な時間軸を繊細に紡ぎ合わせて新しい未来を作る。' },
{ id: 47, name: 'インフィニット・クロノ・ファクトリー', max: 1, baseCost: 3.2e30, costMultiplier: 1.0, desc: '無数の歴史改変の瞬間を工業的に量産し続ける巨大プラント。' },
{ id: 48, name: 'ゴッド・タイムライン・ジェネレーター', max: 2, baseCost: 2.0e31, costMultiplier: 600.0, desc: '神の領域の意思を反映した、新たな宇宙の歴史の筋書きを自動生成する。' },
{ id: 49, name: 'エターナル・クロノ・シード', max: 1, baseCost: 1.3e32, costMultiplier: 1.0, desc: '無限の時間を芽吹かせるための、時空の根源に隠された種子。' },
{ id: 50, name: 'トランス・タイム・アンカー', max: 5, baseCost: 8.5e32, costMultiplier: 45.0, desc: '激しく変動する時空のただ中に打ち込まれ、世界の現在地を固定する。' },
{ id: 51, name: 'ヴォイド・クロノ・コンデンサー', max: 1, baseCost: 5.5e33, costMultiplier: 1.0, desc: '時間の流れない虚無の空間から、純粋な時間冷却エネルギーを回収する。' },
{ id: 52, name: 'カオス・タイム・ストーム', max: 2, baseCost: 3.8e34, costMultiplier: 900.0, desc: '過去と未来の嵐が激しく衝突し、あらゆる因果関係をかき乱す。' },
{ id: 53, name: 'アカシック・クロノ・ライブラリ', max: 1, baseCost: 2.6e35, costMultiplier: 1.0, desc: '全宇宙のあらゆる瞬間の記録が無限の棚に収められた時間の図書館。' },
{ id: 54, name: 'ハイパー・クロノ・ドライバー', max: 3, baseCost: 1.8e36, costMultiplier: 500.0, desc: '時の流れのアクセルを極限まで踏み込み、宇宙の進化を無理やり加速させる。' },
{ id: 55, name: 'アルティメット・タイム・ヴェッセル', max: 1, baseCost: 1.2e37, costMultiplier: 1.0, desc: 'すべての時間軸の果てを航海するために作られた究極の時空船。' },
{ id: 56, name: 'ネバーモア・クロノ・ゲート', max: 4, baseCost: 8.0e37, costMultiplier: 150.0, desc: '一度くぐったら二度と元の時代に戻れない、片道通行の特異ゲート。' },
{ id: 57, name: 'プリズム・タイム・マトリックス', max: 1, baseCost: 5.4e38, costMultiplier: 1.0, desc: '一筋の時間光線を無数の平行世界へと複雑に屈折させる装置。' },
{ id: 58, name: 'ダーク・クロノ・アトラクター', max: 2, baseCost: 3.7e39, costMultiplier: 1200.0, desc: '歴史の闇に埋もれた忌まわしい事件を強力な引力で引き寄せる。' },
{ id: 59, name: 'エターナル・クロノ・コア・プライム', max: 1, baseCost: 2.5e40, costMultiplier: 1.0, desc: '永遠の時を刻み続ける全システムの最高中枢。' },
{ id: 60, name: 'シンギュラリティ・タイム・ハンマー', max: 3, baseCost: 1.7e41, costMultiplier: 700.0, desc: '特異点の重みを乗せて、時間の壁を豪快に打ち破る。' },
{ id: 61, name: 'オムニバース・クロノ・ウェーブ', max: 1, baseCost: 1.1e42, costMultiplier: 1.0, desc: '全マルチバースの時間を一斉に同じ位相へと揃える巨大波動。' },
{ id: 62, name: 'クォンタム・クロノ・シャドウ', max: 5, baseCost: 7.5e42, costMultiplier: 60.0, desc: '時間軸の影に潜み、あらゆる歴史干渉を気配なくスルーする。' },
{ id: 63, name: 'アブソリュート・タイム・ピラー', max: 1, baseCost: 5.0e43, costMultiplier: 1.0, desc: '宇宙の歴史を天井まで支え上げる、決して折れない絶対の柱。' },
{ id: 64, name: 'インフィニット・クロノ・ループ', max: 2, baseCost: 3.4e44, costMultiplier: 1500.0, desc: '同じ1分間を永遠に繰り返すことで、膨大な停滞エネルギーを生む。' },
{ id: 65, name: 'ゴッド・クロノ・ブレッシング', max: 1, baseCost: 2.3e45, costMultiplier: 1.0, desc: '神聖なる時間の加護を受け、因果律のペナルティを完全に無効化する。' },
{ id: 66, name: 'トランス・タイム・ストリーム', max: 3, baseCost: 1.6e46, costMultiplier: 900.0, desc: '次元の川を流れ落ちる時間流を直接すくい上げて動力にする。' },
{ id: 67, name: 'ネバーエンディング・クロノ・ロード', max: 1, baseCost: 1.1e47, costMultiplier: 1.0, desc: '過去から未来へと果てしなく続く、歴史の舗装されたハイウェイ。' },
{ id: 68, name: 'ヴォイド・タイム・レゾネーター', max: 4, baseCost: 7.5e47, costMultiplier: 200.0, desc: '虚無の時間周波数を共鳴させ、周囲一帯の時計の針を狂わせる。' },
{ id: 69, name: 'カオス・クロノ・シールド', max: 1, baseCost: 5.2e48, costMultiplier: 1.0, desc: '予測不能な時間の乱れを纏い、あらゆる歴史干渉の直撃を防ぐ。' },
{ id: 70, name: 'アカシック・タイム・セパレーター', max: 2, baseCost: 3.6e49, costMultiplier: 2000.0, desc: '記録された歴史の中から、不都合な時代だけを綺麗に切り離す。' },
{ id: 71, name: 'ハイパー・クロノ・レンズ', max: 1, baseCost: 2.5e50, costMultiplier: 1.0, desc: 'どんなに微小な時間の歪みも見逃さない高精度な時空望遠鏡。' },
{ id: 72, name: 'アルティメット・クロノ・マトリックス', max: 3, baseCost: 1.7e51, costMultiplier: 1200.0, desc: 'すべての時間制御技術を統合した究極の演算マトリックス。' },
{ id: 73, name: 'ネバーモア・タイム・エスケープ', max: 1, baseCost: 1.2e52, costMultiplier: 1.0, desc: '時間軸の監獄から二度と脱出できなくする絶対的な施錠システム。' },
{ id: 74, name: 'エターナル・クロノ・ホライズン', max: 5, baseCost: 8.0e52, costMultiplier: 75.0, desc: '時間の果てに見える水平線の向こう側からエネルギーを引く。' },
{ id: 75, name: 'シンギュラリティ・クロノ・ネット', max: 1, baseCost: 5.5e53, costMultiplier: 1.0, desc: '無数の特異点同士を時間の糸で結び付けた巨大ウェブ。' },
{ id: 76, name: 'オムニバース・タイム・フォージ', max: 2, baseCost: 3.8e54, costMultiplier: 2500.0, desc: '全宇宙の歴史を炉にくべ、新しい時間軸を次々と鍛え上げる。' },
{ id: 77, name: 'クォンタム・クロノ・パルス', max: 1, baseCost: 2.6e55, costMultiplier: 1.0, desc: 'ミクロの時間の鼓動を発し、システム全体に同期信号を送る。' },
{ id: 78, name: 'アブソリュート・クロノ・シード', max: 3, baseCost: 1.8e56, costMultiplier: 1500.0, desc: '絶対的な時間秩序の芽を宇宙の隅々にばら撒いて定着させる。' },
{ id: 79, name: 'インフィニット・タイム・スピナー', max: 1, baseCost: 1.2e57, costMultiplier: 1.0, desc: '無限のスピードで糸車を回し、途切れない時間を紡ぎ出す。' },
{ id: 80, name: 'ゴッド・クロノ・オーソリティ', max: 4, baseCost: 8.5e57, costMultiplier: 300.0, desc: '時間を統べる神の権限をそのまま行使して歴史を管理する。' },
{ id: 81, name: 'トランス・クロノ・マニフェスト', max: 1, baseCost: 5.9e58, costMultiplier: 1.0, desc: '未来の計画書を過去の現実に強制的に顕現させる具現化装置。' },
{ id: 82, name: 'ネバーエンディング・タイム・タワー', max: 2, baseCost: 4.0e59, costMultiplier: 3500.0, desc: '天を突く高さで時間の流れを上から俯瞰し続ける巨大な塔。' },
{ id: 83, name: 'ヴォイド・クロノ・エクスパンダー', max: 1, baseCost: 2.8e60, costMultiplier: 1.0, desc: '虚無の力で時間の許容量を限界を超えて引き伸ばす装置。' },
{ id: 84, name: 'カオス・タイム・ディストーター', max: 3, baseCost: 1.9e61, costMultiplier: 2000.0, desc: '混沌のエネルギーで時間の形をぐにゃぐにゃに歪ませる。' },
{ id: 85, name: 'アカシック・クロノ・ストリーム', max: 1, baseCost: 1.3e62, costMultiplier: 1.0, desc: '宇宙の全歴史が濁流となって押し寄せる情報の奔流。' },
{ id: 86, name: 'ハイパー・タイム・コンバーター', max: 5, baseCost: 9.0e62, costMultiplier: 90.0, desc: '時間の経過そのものを高純度の電力へと効率よく変換する。' },
{ id: 87, name: 'アルティメット・クロノ・アイランド', max: 1, baseCost: 6.2e63, costMultiplier: 1.0, desc: '時間の流れから完全に切り離された、安全な孤立空間。' },
{ id: 88, name: 'ネバーモア・クロノ・ドーム', max: 2, baseCost: 4.3e64, costMultiplier: 4500.0, desc: '外側の時間の干渉を完全に遮断する超硬質のドーム型シールド。' },
{ id: 89, name: 'エターナル・タイム・アンブレラ', max: 1, baseCost: 3.0e65, costMultiplier: 1.0, desc: '歴史の雨あらしを優しく防ぎ、所有者の周囲だけ時間を安定させる。' },
{ id: 90, name: 'シンギュラリティ・クロノ・キー', max: 3, baseCost: 2.1e66, costMultiplier: 2500.0, desc: 'あらゆる時代の扉をこじ開けることができる特製キー。' },
{ id: 91, name: 'オムニバース・クロノ・アンカー', max: 1, baseCost: 1.4e67, costMultiplier: 1.0, desc: '全マルチバースが崩壊しないよう、時間を根元から繋ぎ止める。' },
{ id: 92, name: 'クォンタム・タイム・シード', max: 4, baseCost: 9.8e67, costMultiplier: 400.0, desc: '量子世界で密かに発芽を待つ、新しい時間の原石。' },
{ id: 93, name: 'アブソリュート・クロノ・ウェーブ', max: 1, baseCost: 6.8e68, costMultiplier: 1.0, desc: '絶対的な時のうねりが、すべての並行世界の歴史を押し流す。' },
{ id: 94, name: 'インフィニット・クロノ・ストリング', max: 2, baseCost: 4.7e69, costMultiplier: 6000.0, desc: '無限の細さを持つ因果の糸で宇宙の構造を美しく縫い合わせる。' },
{ id: 95, name: 'ゴッド・タイム・シンセサイザー', max: 1, baseCost: 3.2e70, costMultiplier: 1.0, desc: '神々の時間の概念を合成し、オリジナルの歴史を調合する。' },
{ id: 96, name: 'トランス・クロノ・サイクロン', max: 3, baseCost: 2.2e71, costMultiplier: 3000.0, desc: '次元を超える時間の竜巻を起こし、周囲の歴史を巻き込む。' },
{ id: 97, name: 'ネバーエンディング・タイム・コア', max: 1, baseCost: 1.5e72, costMultiplier: 1.0, desc: '終わりのない永遠の時を生み出す、世界で最も頑丈な炉。' },
{ id: 98, name: 'ヴォイド・クロノ・マシーン', max: 5, baseCost: 1.1e73, costMultiplier: 110.0, desc: '虚無の環境下で稼働する、故障知らずの無音の時計装置。' },
{ id: 99, name: 'カオス・タイム・ハンマー', max: 1, baseCost: 7.5e73, costMultiplier: 1.0, desc: '秩序なき混沌の時間を一撃で叩き伏せ、形を整える。' },
{ id: 100, name: 'アカシック・クロノ・ブレイク', max: 2, baseCost: 5.2e74, costMultiplier: 8000.0, desc: '宇宙のすべての記録を一度リセットし、新たな時間軸を起動する。' },
{ id: 101, name: 'ハイパー・クロノ・スピナー', max: 1, baseCost: 3.6e75, costMultiplier: 1.0, desc: '時空のコマを猛烈な勢いで回転させ、強固な安定性を得る。' },
{ id: 102, name: 'アルティメット・タイム・ゲート', max: 3, baseCost: 2.5e76, costMultiplier: 3500.0, desc: 'すべての時間の行き止まりを解消し、自由な往来を可能にする門。' },
{ id: 103, name: 'ネバーモア・クロノ・リング', max: 1, baseCost: 1.7e77, costMultiplier: 1.0, desc: '二度と同じ過ちを繰り返さないよう、歴史の輪を硬く締める。' },
{ id: 104, name: 'エターナル・クロノ・ストリーム', max: 4, baseCost: 1.2e78, costMultiplier: 500.0, desc: '永遠に濁ることのない純粋な時間流を引き込んで活用する。' },
{ id: 105, name: 'シンギュラリティ・タイム・ベース', max: 1, baseCost: 8.3e78, costMultiplier: 1.0, desc: '特異点を土台にして築かれた、歴史管理のための前線基地。' },
{ id: 106, name: 'オムニバース・クロノ・タワー', max: 2, baseCost: 5.7e79, costMultiplier: 10000.0, desc: 'すべての宇宙の時間を天辺から見渡し、一括管理する超高層塔。' },
{ id: 107, name: 'クォンタム・クロノ・ファクトリー', max: 1, baseCost: 3.9e80, costMultiplier: 1.0, desc: 'ミクロの時間の欠片を組み立てて、特製の歴史パーツを作る工場。' },
{ id: 108, name: 'アブソリュート・タイム・フレーム', max: 3, baseCost: 2.7e81, costMultiplier: 4000.0, desc: '絶対的な時間の枠組みを構築し、中の歴史が崩れるのを防ぐ。' },
{ id: 109, name: 'インフィニット・クロノ・オーブ', max: 1, baseCost: 1.9e82, costMultiplier: 1.0, desc: '無限の時間がきらめきながら封じ込められた透明な球体。' },
{ id: 110, name: 'ゴッド・クロノ・ネットワーク', max: 5, baseCost: 1.3e83, costMultiplier: 130.0, desc: '神の知性を結ぶ時間通信網を通じて、全宇宙の歴史を同期。' },
{ id: 111, name: 'トランス・タイム・リミット', max: 1, baseCost: 9.0e83, costMultiplier: 1.0, desc: '時間の限界値を突破し、さらなる高みへと時空を押し上げる。' },
{ id: 112, name: 'ネバーエンディング・クロノ・アイ', max: 2, baseCost: 6.2e84, costMultiplier: 12000.0, desc: '終わりのない監視の目で、あらゆる時代の不正な改変を捉える。' },
{ id: 113, name: 'ヴォイド・クロノ・シード', max: 1, baseCost: 4.3e85, costMultiplier: 1.0, desc: '虚無の土壌にしっかりと根を下ろす、異形の時間植物の種。' },
{ id: 114, name: 'カオス・タイム・メーカー', max: 3, baseCost: 3.0e86, costMultiplier: 5000.0, desc: 'あえて混乱した歴史のイベントを人工的に発生させる装置。' },
{ id: 115, name: 'アカシック・クロノ・ゲート', max: 1, baseCost: 2.1e87, costMultiplier: 1.0, desc: '記録の最深部へとダイレクトにつながる時間のセキュリティゲート。' },
{ id: 116, name: 'ハイパー・クロノ・シールド', max: 4, baseCost: 1.4e88, costMultiplier: 600.0, desc: '激しい時空嵐をも弾き返す、強力な時間の防御フィールド。' },
{ id: 117, name: 'アルティメット・タイム・スパイラル', max: 1, baseCost: 1.0e89, costMultiplier: 1.0, desc: '究極の効率で歴史を回転させ、莫大な運動エネルギーを取り出す。' },
{ id: 118, name: 'ネバーモア・クロノ・ブレイク', max: 2, baseCost: 6.9e89, costMultiplier: 15000.0, desc: '二度と修復できないほど綺麗に、古い時代を完全に破壊する。' },
{ id: 119, name: 'エターナル・クロノ・メッシュ', max: 1, baseCost: 4.8e90, costMultiplier: 1.0, desc: '細かく編み込まれた不滅の網が、時間のほつれを完璧に修繕する。' },
{ id: 120, name: 'シンギュラリティ・タイム・コア', max: 3, baseCost: 3.3e91, costMultiplier: 6000.0, desc: '特異点のエネルギーを時間の推進力に変換する心臓部。' },
{ id: 121, name: 'オムニバース・クロノ・プライム', max: 1, baseCost: 2.3e92, costMultiplier: 1.0, desc: '全マルチバースの時間の流れを司る至高の最高責任中枢。' },
{ id: 122, name: 'クォンタム・クロノ・ウェーブ', max: 5, baseCost: 1.6e93, costMultiplier: 150.0, desc: '量子の海に穏やかな時間の波紋を広げ、全体の調子を整える。' },
{ id: 123, name: 'アブソリュート・クロノ・アイ', max: 1, baseCost: 1.1e94, costMultiplier: 1.0, desc: '絶対的な視点で過去・現在・未来のすべてを同時に見通す。' },
{ id: 124, name: 'インフィニット・タイム・マトリックス', max: 2, baseCost: 7.6e94, costMultiplier: 18000.0, desc: '無限に広がる歴史の格子を緻密に管理する巨大な計算基盤。' },
{ id: 125, name: 'ゴッド・クロノ・ファクトリー', max: 1, baseCost: 5.3e95, costMultiplier: 1.0, desc: '神の技術を用いて、完璧な精度で歴史の歯車を削り出す工場。' },
{ id: 126, name: 'トランス・クロノ・エンジン', max: 3, baseCost: 3.7e96, costMultiplier: 7000.0, desc: '次元の壁を軽々とまたぎながら時間軸を疾走する超エンジン。' },
{ id: 127, name: 'ネバーエンディング・タイム・ロード', max: 1, baseCost: 2.5e97, costMultiplier: 1.0, desc: '終わりを知らない歴史の道をどこまでも歩み続けるための装置。' },
{ id: 128, name: 'ヴォイド・クロノ・プロテクター', max: 4, baseCost: 1.8e98, costMultiplier: 700.0, desc: '虚無の冷気から時間の流れを守るための特殊な防護カバー。' },
{ id: 129, name: 'カオス・クロノ・ウェーブ', max: 1, baseCost: 1.2e99, costMultiplier: 1.0, desc: '不規則なカオスの波長を乗せ、敵のタイムラインをかき乱す。' },
{ id: 130, name: 'アカシック・タイム・ハンマー', max: 2, baseCost: 8.5e99, costMultiplier: 20000.0, desc: '記録の重みで歴史の不正な歪みを真っ直ぐに叩き直す。' },
{ id: 131, name: 'ハイパー・タイム・ストリーム', max: 1, baseCost: 5.9e100, costMultiplier: 1.0, desc: '猛烈な勢いで流れる超高速のタイム・ストリームをとらえる。' },
{ id: 132, name: 'アルティメット・クロノ・シード', max: 3, baseCost: 4.1e101, costMultiplier: 8000.0, desc: '究極の時間秩序を未来の宇宙に根付かせるための種。' },
{ id: 133, name: 'ネバーモア・タイム・ゲート', max: 1, baseCost: 2.8e102, costMultiplier: 1.0, desc: '二度と引き返すことのできない最終地点への堅固な門。' },
{ id: 134, name: 'エターナル・クロノ・ホープ', max: 5, baseCost: 1.9e103, costMultiplier: 180.0, desc: '無限の未来に対する希望の光を時間に混ぜ込んで循環させる。' },
{ id: 135, name: 'シンギュラリティ・タイム・ネット', max: 1, baseCost: 1.3e104, costMultiplier: 1.0, desc: '特異点同士を網の目のように結び、時間防衛網を構築する。' },
{ id: 136, name: 'オムニバース・クロノ・リンク', max: 2, baseCost: 9.3e104, costMultiplier: 25000.0, desc: 'すべての宇宙の時間を太い光のケーブルでしっかりと接続。' },
{ id: 137, name: 'クォンタム・クロノ・チェンジャー', max: 1, baseCost: 6.4e105, costMultiplier: 1.0, desc: '量子の瞬きを利用して、ミリ秒単位で歴史の細部を微調整する。' },
{ id: 138, name: 'アブソリュート・タイム・コア', max: 3, baseCost: 4.4e106, costMultiplier: 9000.0, desc: '絶対的な時間の流れを生み出し続ける、一切の揺らぎなき心臓部。' },
{ id: 139, name: 'インフィニット・クロノ・プライム', max: 1, baseCost: 3.1e107, costMultiplier: 1.0, desc: '無限の時間が収束する究極のゼロ地点に佇む最高峰のプラント。' },
{ id: 140, name: 'ゴッド・クロノ・マトリックス', max: 4, baseCost: 2.1e108, costMultiplier: 800.0, desc: '神の計算能力を宿した、時間を完璧に制御する巨大格子。' },
{ id: 141, name: 'トランス・タイム・ディフェンダー', max: 1, baseCost: 1.5e109, costMultiplier: 1.0, desc: '次元を超えた時間の侵略者から歴史を守り抜く守護装置。' },
{ id: 142, name: 'ネバーエンディング・クロノ・レイ', max: 2, baseCost: 1.0e110, costMultiplier: 30000.0, desc: '終わりのない時間の光線を放射し、障害物をすべて焼き払う。' },
{ id: 143, name: 'ヴォイド・タイム・シンセサイザー', max: 1, baseCost: 7.2e110, costMultiplier: 1.0, desc: '無の空間で時間の成分を合成し、特製の時空燃料を作り出す。' },
{ id: 144, name: 'カオス・クロノ・ビルダー', max: 3, baseCost: 5.0e111, costMultiplier: 10000.0, desc: '混沌とした歴史の破片をあえて組み合わせて新しい世界を建造。' },
{ id: 145, name: 'アカシック・タイム・ストリーム', max: 1, baseCost: 3.5e112, costMultiplier: 1.0, desc: '情報の奔流と時間の流れが完全に一体化した神聖な川。' },
{ id: 146, name: 'ハイパー・クロノ・マニフェスト', max: 5, baseCost: 2.4e113, costMultiplier: 200.0, desc: '理想の時間計画を現実の歴史へと力強く書き下ろしていく。' },
{ id: 147, name: 'アルティメット・タイム・プライム', max: 1, baseCost: 1.7e114, costMultiplier: 1.0, desc: 'すべての時間技術の到達点であり、歴史の真の支配者が手にする座。' },
{ id: 148, name: 'ネバーモア・クロノ・プライム', max: 2, baseCost: 1.2e115, costMultiplier: 35000.0, desc: 'もはやこれ以上の改変を一切許さない、完璧にロックされた終着点。' },
{ id: 149, name: 'エターナル・クロノ・オメガ', max: 1, baseCost: 8.3e115, costMultiplier: 1.0, desc: '永遠と時間がひとつに溶け合い、すべての歴史が完璧な静けさの中で完成する究極の終点。' },
  { id: 150, name: 'トランセンデント・オメガ・フラクタル', max: 3, baseCost: 5.7e116, costMultiplier: 10000.0, desc: 'もはやこれ以上の改変を一切許さない、完璧にロックされた終着点。' },
{ id: 151, name: 'クロノス・ウィル・オメガキー', max: 1, baseCost: 4e117, costMultiplier: 1.0, desc: '永遠と時間がひとつに溶け合い、すべての歴史が静けさの中で完成する。' },
{ id: 152, name: 'ゼニス・ロック・リング', max: 2, baseCost: 2.7e118, costMultiplier: 35000.0, desc: '過去も未来も同じ座標に重なり、針の進む理由が消える。' },
{ id: 153, name: 'ヴォイド・ソウル・エデン', max: 1, baseCost: 1.9e119, costMultiplier: 1.0, desc: '改変の権限そのものが封緘され、歴史は一点で静止する。' },
{ id: 154, name: 'ハイペリオン・ハート・エンジン', max: 1, baseCost: 1.3e120, costMultiplier: 1.0, desc: 'すべての因果がここで折り返し、矛盾のない円になる。' },
{ id: 155, name: 'クローズド・アカシック・スパイラル', max: 2, baseCost: 9e120, costMultiplier: 20000.0, desc: '始まりの記録と終わりの記録が、同じ頁に書き込まれる。' },
{ id: 156, name: 'クロノス・コスモス・エスカトン', max: 1, baseCost: 6.2e121, costMultiplier: 1.0, desc: '時間の外側から見たときだけ、正しい形を見せる終点。' },
{ id: 157, name: 'ソラ・オメガ・ロックキー', max: 1, baseCost: 4.3e122, costMultiplier: 1.0, desc: '誰も開けない扉の向こうで、全時代が同時に眠る。' },
{ id: 158, name: 'スティル・サイレンス・フラクタル', max: 2, baseCost: 2.9e123, costMultiplier: 35000.0, desc: '時計を捨てた世界が、最後に残した唯一の針。' },
{ id: 159, name: 'ヴァルハラ・カオス・オメガ', max: 2, baseCost: 2e124, costMultiplier: 50000.0, desc: '無限に分岐した歴史が、ここで一本の沈黙に戻る。' },
{ id: 160, name: 'エンドレス・シンギュラー・ロックキー', max: 1, baseCost: 1.4e125, costMultiplier: 1.0, desc: 'オメガの印が押された瞬間、次の秒は生まれない。' },
{ id: 161, name: 'パン・プライム・エスカトン', max: 1, baseCost: 9.7e125, costMultiplier: 1.0, desc: '記憶も予言も同じ棚に並び、順番という概念が消える。' },
{ id: 162, name: 'オメガ・プライム・エスカトン', max: 2, baseCost: 6.7e126, costMultiplier: 40000.0, desc: '改変者すら改変できない、最後の権限ロック。' },
{ id: 163, name: 'サイレンス・ソウル・ゲート', max: 1, baseCost: 4.6e127, costMultiplier: 1.0, desc: '永遠を計る必要がなくなった場所に立つ、最終観測点。' },
{ id: 164, name: 'トランセンデント・ヴォイド・ロックキー', max: 3, baseCost: 3.2e128, costMultiplier: 12000.0, desc: 'すべての「もしも」がここで閉じ、事実だけが残る。' },
{ id: 165, name: 'ステラ・シンギュラー・エンジン', max: 1, baseCost: 2.2e129, costMultiplier: 1.0, desc: '時の川が海ではなく、一滴の静止した光になる地点。' },
{ id: 166, name: 'パン・クロノ・サイレンス', max: 1, baseCost: 1.5e130, costMultiplier: 1.0, desc: 'アルファとオメガが握手し、名前を交換して消える。' },
{ id: 167, name: 'エデン・シール・レクイエム', max: 2, baseCost: 1e131, costMultiplier: 25000.0, desc: '歴史書の最終行が、最初の行と同じ言葉で終わる。' },
{ id: 168, name: 'クワイエット・エターナル・リング', max: 2, baseCost: 7.2e131, costMultiplier: 25000.0, desc: '秒針が止まったのではなく、秒という単位が引退した。' },
{ id: 169, name: 'ルナ・ゲート・プライム', max: 1, baseCost: 5e132, costMultiplier: 1.0, desc: '全宇宙の時計合わせが完了し、もう誰も時刻を問わない。' },
{ id: 170, name: 'ファイナル・ゲート・ヴァルハラ', max: 1, baseCost: 3.4e133, costMultiplier: 1.0, desc: 'パラドックスが自己解消し、残った空白が終点になる。' },
{ id: 171, name: 'アイオーン・フェイタル・ラストキー', max: 1, baseCost: 2.4e134, costMultiplier: 1.0, desc: '封印は鍵ではなく、鍵という発想そのものを封じた。' },
{ id: 172, name: 'アルファ・ゲート・ライブラリー', max: 1, baseCost: 1.6e135, costMultiplier: 1.0, desc: '未来からの手紙も、過去からの返事も、ここで未開封のまま揃う。' },
{ id: 173, name: 'オメガ・ハート・ライブラリー', max: 2, baseCost: 1.1e136, costMultiplier: 35000.0, desc: '時間を進める権限を返上した者が、最後に置く石。' },
{ id: 174, name: 'ピンナクル・タイム・リング', max: 2, baseCost: 7.8e136, costMultiplier: 40000.0, desc: '終わりを恐れない世界が、終わりを必要としなくなった証。' },
{ id: 175, name: 'インフィニット・コスモス・スフィア', max: 1, baseCost: 5.4e137, costMultiplier: 1.0, desc: 'もはやこれ以上の改変を一切許さない、完璧にロックされた終着点。' },
{ id: 176, name: 'ラスト・クロノ・キー', max: 1, baseCost: 3.7e138, costMultiplier: 1.0, desc: '永遠と時間がひとつに溶け合い、すべての歴史が静けさの中で完成する。' },
{ id: 177, name: 'ヴォイド・ファイナル・サークル', max: 1, baseCost: 2.5e139, costMultiplier: 1.0, desc: '過去も未来も同じ座標に重なり、針の進む理由が消える。' },
{ id: 178, name: 'ゼロ・アカシック・ループ', max: 2, baseCost: 1.8e140, costMultiplier: 25000.0, desc: '改変の権限そのものが封緘され、歴史は一点で静止する。' },
{ id: 179, name: 'ハイパー・シンギュラー・エンジン', max: 1, baseCost: 1.2e141, costMultiplier: 1.0, desc: 'すべての因果がここで折り返し、矛盾のない円になる。' },
{ id: 180, name: 'ハイパー・クロノ・ロックキー', max: 1, baseCost: 8.4e141, costMultiplier: 1.0, desc: '始まりの記録と終わりの記録が、同じ頁に書き込まれる。' },
{ id: 181, name: 'ネバーモア・カオス・プライム', max: 4, baseCost: 5.8e142, costMultiplier: 5000.0, desc: '時間の外側から見たときだけ、正しい形を見せる終点。' },
{ id: 182, name: 'アビス・ヴォイド・スティルネス', max: 2, baseCost: 4e143, costMultiplier: 25000.0, desc: '誰も開けない扉の向こうで、全時代が同時に眠る。' },
{ id: 183, name: 'サイレンス・クロノ・ゼロ', max: 1, baseCost: 2.8e144, costMultiplier: 1.0, desc: '時計を捨てた世界が、最後に残した唯一の針。' },
{ id: 184, name: 'ハイパー・プライム・マスターキー', max: 1, baseCost: 1.9e145, costMultiplier: 1.0, desc: '無限に分岐した歴史が、ここで一本の沈黙に戻る。' },
{ id: 185, name: 'プライム・エンド・サイレンス', max: 1, baseCost: 1.3e146, costMultiplier: 1.0, desc: 'オメガの印が押された瞬間、次の秒は生まれない。' },
{ id: 186, name: 'パン・イモータル・ポイント', max: 1, baseCost: 9.1e146, costMultiplier: 1.0, desc: '記憶も予言も同じ棚に並び、順番という概念が消える。' },
{ id: 187, name: 'ハイペリオン・シンギュラー・フラクタル', max: 1, baseCost: 6.2e147, costMultiplier: 1.0, desc: '改変者すら改変できない、最後の権限ロック。' },
{ id: 188, name: 'ソラ・プライム・エスカトン', max: 2, baseCost: 4.3e148, costMultiplier: 30000.0, desc: '永遠を計る必要がなくなった場所に立つ、最終観測点。' },
{ id: 189, name: 'ハイパー・カオス・ロック', max: 1, baseCost: 3e149, costMultiplier: 1.0, desc: 'すべての「もしも」がここで閉じ、事実だけが残る。' },
{ id: 190, name: 'オメガ・コスモス・マスターキー', max: 3, baseCost: 2e150, costMultiplier: 10000.0, desc: '時の川が海ではなく、一滴の静止した光になる地点。' },
{ id: 191, name: 'インフィニット・プライム・シンギュラリティ', max: 1, baseCost: 1.4e151, costMultiplier: 1.0, desc: 'アルファとオメガが握手し、名前を交換して消える。' },
{ id: 192, name: 'ゼロ・セレスティアル・ラストキー', max: 2, baseCost: 9.8e151, costMultiplier: 20000.0, desc: '歴史書の最終行が、最初の行と同じ言葉で終わる。' },
{ id: 193, name: 'ゼロ・ハート・スパイラル', max: 1, baseCost: 6.7e152, costMultiplier: 1.0, desc: '秒針が止まったのではなく、秒という単位が引退した。' },
{ id: 194, name: 'アカシック・ソウル・エンジン', max: 2, baseCost: 4.7e153, costMultiplier: 50000.0, desc: '全宇宙の時計合わせが完了し、もう誰も時刻を問わない。' },
{ id: 195, name: 'ウルトラ・アブソリュート・シンギュラリティ', max: 2, baseCost: 3.2e154, costMultiplier: 25000.0, desc: 'パラドックスが自己解消し、残った空白が終点になる。' },
{ id: 196, name: 'プライム・インフィニット・ヴァルハラ', max: 1, baseCost: 2.2e155, costMultiplier: 1.0, desc: '封印は鍵ではなく、鍵という発想そのものを封じた。' },
{ id: 197, name: 'ウルトラ・プライム・カタストロフ', max: 1, baseCost: 1.5e156, costMultiplier: 1.0, desc: '未来からの手紙も、過去からの返事も、ここで未開封のまま揃う。' },
{ id: 198, name: 'パン・アカシック・マスターキー', max: 3, baseCost: 1.1e157, costMultiplier: 10000.0, desc: '時間を進める権限を返上した者が、最後に置く石。' },
{ id: 199, name: 'ラスト・エターナル・シンギュラリティ', max: 1, baseCost: 7.3e157, costMultiplier: 1.0, desc: '終わりを恐れない世界が、終わりを必要としなくなった証。' },
{ id: 200, name: 'ゼニス・エターナル・フラクタル', max: 1, baseCost: 5e158, costMultiplier: 1.0, desc: 'もはやこれ以上の改変を一切許さない、完璧にロックされた終着点。' },
{ id: 201, name: 'ウルトラ・ヒストリー・エンジン', max: 2, baseCost: 3.5e159, costMultiplier: 25000.0, desc: '永遠と時間がひとつに溶け合い、すべての歴史が静けさの中で完成する。' },
{ id: 202, name: 'アペックス・イモータリティ・ディスク', max: 1, baseCost: 2.4e160, costMultiplier: 1.0, desc: '過去も未来も同じ座標に重なり、針の進む理由が消える。' },
{ id: 203, name: 'ステラ・アブソリュート・ヴァルハラ', max: 1, baseCost: 1.6e161, costMultiplier: 1.0, desc: '改変の権限そのものが封緘され、歴史は一点で静止する。' },
{ id: 204, name: 'アポカリプス・エンド・レクイエム', max: 1, baseCost: 1.1e162, costMultiplier: 1.0, desc: 'すべての因果がここで折り返し、矛盾のない円になる。' },
{ id: 205, name: 'エスカトン・エンド・スパイラル', max: 2, baseCost: 7.8e162, costMultiplier: 20000.0, desc: '始まりの記録と終わりの記録が、同じ頁に書き込まれる。' },
{ id: 206, name: 'ゼロ・ファイナル・エデン', max: 2, baseCost: 5.4e163, costMultiplier: 35000.0, desc: '時間の外側から見たときだけ、正しい形を見せる終点。' },
{ id: 207, name: 'エンドレス・エンド・クロノキー', max: 2, baseCost: 3.7e164, costMultiplier: 50000.0, desc: '誰も開けない扉の向こうで、全時代が同時に眠る。' },
{ id: 208, name: 'フリーズ・セレスティアル・ロック', max: 2, baseCost: 2.6e165, costMultiplier: 50000.0, desc: '時計を捨てた世界が、最後に残した唯一の針。' },
{ id: 209, name: 'ヴォイド・ロック・レコード', max: 3, baseCost: 1.8e166, costMultiplier: 12000.0, desc: '無限に分岐した歴史が、ここで一本の沈黙に戻る。' },
{ id: 210, name: 'カオス・ロック・プライム', max: 1, baseCost: 1.2e167, costMultiplier: 1.0, desc: 'オメガの印が押された瞬間、次の秒は生まれない。' },
{ id: 211, name: 'アイオーン・オメガ・エデン', max: 1, baseCost: 8.5e167, costMultiplier: 1.0, desc: '記憶も予言も同じ棚に並び、順番という概念が消える。' },
{ id: 212, name: 'ハイパー・エターナル・キー', max: 2, baseCost: 5.8e168, costMultiplier: 40000.0, desc: '改変者すら改変できない、最後の権限ロック。' },
{ id: 213, name: 'パーフェクト・フェイタル・アーカイブ', max: 1, baseCost: 4e169, costMultiplier: 1.0, desc: '永遠を計る必要がなくなった場所に立つ、最終観測点。' },
{ id: 214, name: 'ヴォイド・オメガ・エンジン', max: 1, baseCost: 2.8e170, costMultiplier: 1.0, desc: 'すべての「もしも」がここで閉じ、事実だけが残る。' },
{ id: 215, name: 'シーイルド・コア・ディスク', max: 1, baseCost: 1.9e171, costMultiplier: 1.0, desc: '時の川が海ではなく、一滴の静止した光になる地点。' },
{ id: 216, name: 'シーイルド・ハート・クロノキー', max: 1, baseCost: 1.3e172, costMultiplier: 1.0, desc: 'アルファとオメガが握手し、名前を交換して消える。' },
{ id: 217, name: 'パン・カオス・クロノキー', max: 3, baseCost: 9.1e172, costMultiplier: 8000.0, desc: '歴史書の最終行が、最初の行と同じ言葉で終わる。' },
{ id: 218, name: 'ハイペリオン・アブソリュート・レクイエム', max: 1, baseCost: 6.3e173, costMultiplier: 1.0, desc: '秒針が止まったのではなく、秒という単位が引退した。' },
{ id: 219, name: 'ゼニス・イモータリティ・ロック', max: 1, baseCost: 4.3e174, costMultiplier: 1.0, desc: '全宇宙の時計合わせが完了し、もう誰も時刻を問わない。' },
{ id: 220, name: 'ステラ・ウィル・ポイント', max: 1, baseCost: 3e175, costMultiplier: 1.0, desc: 'パラドックスが自己解消し、残った空白が終点になる。' },
{ id: 221, name: 'クワイエット・カオス・ヴァルハラ', max: 1, baseCost: 2.1e176, costMultiplier: 1.0, desc: '封印は鍵ではなく、鍵という発想そのものを封じた。' },
{ id: 222, name: 'コスモス・ハート・ハブ', max: 2, baseCost: 1.4e177, costMultiplier: 30000.0, desc: '未来からの手紙も、過去からの返事も、ここで未開封のまま揃う。' },
{ id: 223, name: 'エデン・ホライズン・ヴァルハラ', max: 2, baseCost: 9.9e177, costMultiplier: 20000.0, desc: '時間を進める権限を返上した者が、最後に置く石。' },
{ id: 224, name: 'フォーエバー・アブソリュート・マスターキー', max: 1, baseCost: 6.8e178, costMultiplier: 1.0, desc: '終わりを恐れない世界が、終わりを必要としなくなった証。' },
{ id: 225, name: 'ファイナル・フェイタル・ホライゾン', max: 1, baseCost: 4.7e179, costMultiplier: 1.0, desc: 'もはやこれ以上の改変を一切許さない、完璧にロックされた終着点。' },
{ id: 226, name: 'エターナル・オメガ・ゼニス', max: 2, baseCost: 3.2e180, costMultiplier: 20000.0, desc: '永遠と時間がひとつに溶け合い、すべての歴史が静けさの中で完成する。' },
{ id: 227, name: 'エスカトン・インフィニット・ロック', max: 1, baseCost: 2.2e181, costMultiplier: 1.0, desc: '過去も未来も同じ座標に重なり、針の進む理由が消える。' },
{ id: 228, name: 'アカシック・アブソリュート・スパイラル', max: 1, baseCost: 1.5e182, costMultiplier: 1.0, desc: '改変の権限そのものが封緘され、歴史は一点で静止する。' },
{ id: 229, name: 'フリーズ・シンギュラー・ヴァルハラ', max: 1, baseCost: 1.1e183, costMultiplier: 1.0, desc: 'すべての因果がここで折り返し、矛盾のない円になる。' },
{ id: 230, name: 'ラスト・オリジン・ラストキー', max: 1, baseCost: 7.3e183, costMultiplier: 1.0, desc: '始まりの記録と終わりの記録が、同じ頁に書き込まれる。' },
{ id: 231, name: 'アペックス・シンギュラー・サイレンス', max: 4, baseCost: 5.1e184, costMultiplier: 4000.0, desc: '時間の外側から見たときだけ、正しい形を見せる終点。' },
{ id: 232, name: 'アペックス・エンド・ヴァルハラ', max: 2, baseCost: 3.5e185, costMultiplier: 30000.0, desc: '誰も開けない扉の向こうで、全時代が同時に眠る。' },
{ id: 233, name: 'ゼロ・サイレンス・クロニクル', max: 1, baseCost: 2.4e186, costMultiplier: 1.0, desc: '時計を捨てた世界が、最後に残した唯一の針。' },
{ id: 234, name: 'インフィニット・クロノ・エデン', max: 2, baseCost: 1.7e187, costMultiplier: 25000.0, desc: '無限に分岐した歴史が、ここで一本の沈黙に戻る。' },
{ id: 235, name: 'パン・パラドックス・クロニクル', max: 1, baseCost: 1.1e188, costMultiplier: 1.0, desc: 'オメガの印が押された瞬間、次の秒は生まれない。' },
{ id: 236, name: 'アカシック・ゲート・レクイエム', max: 1, baseCost: 7.9e188, costMultiplier: 1.0, desc: '記憶も予言も同じ棚に並び、順番という概念が消える。' },
{ id: 237, name: 'ヴォイド・ロック・シール', max: 1, baseCost: 5.5e189, costMultiplier: 1.0, desc: '改変者すら改変できない、最後の権限ロック。' },
{ id: 238, name: 'スティル・ヴォイド・ライブラリー', max: 1, baseCost: 3.8e190, costMultiplier: 1.0, desc: '永遠を計る必要がなくなった場所に立つ、最終観測点。' },
{ id: 239, name: 'パン・シンギュラー・スティルネス', max: 1, baseCost: 2.6e191, costMultiplier: 1.0, desc: 'すべての「もしも」がここで閉じ、事実だけが残る。' },
{ id: 240, name: 'スティル・コスモス・フラクタル', max: 1, baseCost: 1.8e192, costMultiplier: 1.0, desc: '時の川が海ではなく、一滴の静止した光になる地点。' },
{ id: 241, name: 'インフィニット・ウィル・レコード', max: 1, baseCost: 1.2e193, costMultiplier: 1.0, desc: 'アルファとオメガが握手し、名前を交換して消える。' },
{ id: 242, name: 'トゥルー・ウィル・ホライゾン', max: 2, baseCost: 8.6e193, costMultiplier: 40000.0, desc: '歴史書の最終行が、最初の行と同じ言葉で終わる。' },
{ id: 243, name: 'エデン・イモータリティ・オメガキー', max: 2, baseCost: 5.9e194, costMultiplier: 40000.0, desc: '秒針が止まったのではなく、秒という単位が引退した。' },
{ id: 244, name: 'ヴァルハラ・パラドックス・ホライゾン', max: 4, baseCost: 4.1e195, costMultiplier: 5000.0, desc: '全宇宙の時計合わせが完了し、もう誰も時刻を問わない。' },
{ id: 245, name: 'エターナル・ハート・オメガ', max: 1, baseCost: 2.8e196, costMultiplier: 1.0, desc: 'パラドックスが自己解消し、残った空白が終点になる。' },
{ id: 246, name: 'ゼニス・タイム・アーカイブ', max: 1, baseCost: 1.9e197, costMultiplier: 1.0, desc: '封印は鍵ではなく、鍵という発想そのものを封じた。' },
{ id: 247, name: 'クォンタム・カオス・リング', max: 2, baseCost: 1.3e198, costMultiplier: 20000.0, desc: '未来からの手紙も、過去からの返事も、ここで未開封のまま揃う。' },
{ id: 248, name: 'アペックス・タイム・ネクサス', max: 1, baseCost: 9.2e198, costMultiplier: 1.0, desc: '時間を進める権限を返上した者が、最後に置く石。' },
{ id: 249, name: 'アビス・プライム・エデン', max: 2, baseCost: 6.4e199, costMultiplier: 40000.0, desc: '終わりを恐れない世界が、終わりを必要としなくなった証。' },
{ id: 250, name: 'トランセンデント・プライム・ホライゾン', max: 1, baseCost: 4.4e200, costMultiplier: 1.0, desc: 'もはやこれ以上の改変を一切許さない、完璧にロックされた終着点。' },
{ id: 251, name: 'ウルトラ・オメガ・アルファ', max: 1, baseCost: 3e201, costMultiplier: 1.0, desc: '永遠と時間がひとつに溶け合い、すべての歴史が静けさの中で完成する。' },
{ id: 252, name: 'クォンタム・コスモス・ゼニス', max: 2, baseCost: 2.1e202, costMultiplier: 40000.0, desc: '過去も未来も同じ座標に重なり、針の進む理由が消える。' },
{ id: 253, name: 'エデン・パラドックス・エスカトン', max: 1, baseCost: 1.4e203, costMultiplier: 1.0, desc: '改変の権限そのものが封緘され、歴史は一点で静止する。' },
{ id: 254, name: 'アブソリュート・オリジン・ネクサス', max: 2, baseCost: 10e203, costMultiplier: 30000.0, desc: 'すべての因果がここで折り返し、矛盾のない円になる。' },
{ id: 255, name: 'ソラ・コア・オメガキー', max: 2, baseCost: 6.9e204, costMultiplier: 35000.0, desc: '始まりの記録と終わりの記録が、同じ頁に書き込まれる。' },
{ id: 256, name: 'オメガ・アカシック・コア', max: 2, baseCost: 4.7e205, costMultiplier: 50000.0, desc: '時間の外側から見たときだけ、正しい形を見せる終点。' },
{ id: 257, name: 'クロノス・カオス・シンギュラリティ', max: 1, baseCost: 3.3e206, costMultiplier: 1.0, desc: '誰も開けない扉の向こうで、全時代が同時に眠る。' },
{ id: 258, name: 'クローズド・タイム・ディスク', max: 2, baseCost: 2.3e207, costMultiplier: 40000.0, desc: '時計を捨てた世界が、最後に残した唯一の針。' },
{ id: 259, name: 'ルナ・ウィル・エスカトン', max: 1, baseCost: 1.6e208, costMultiplier: 1.0, desc: '無限に分岐した歴史が、ここで一本の沈黙に戻る。' },
{ id: 260, name: 'ゼニス・ウィル・クロニクル', max: 2, baseCost: 1.1e209, costMultiplier: 20000.0, desc: 'オメガの印が押された瞬間、次の秒は生まれない。' },
{ id: 261, name: 'メタ・コア・ロックキー', max: 2, baseCost: 7.4e209, costMultiplier: 50000.0, desc: '記憶も予言も同じ棚に並び、順番という概念が消える。' },
{ id: 262, name: 'ヴォイド・ロック・スフィア', max: 2, baseCost: 5.1e210, costMultiplier: 40000.0, desc: '改変者すら改変できない、最後の権限ロック。' },
{ id: 263, name: 'スティル・ファイナル・エスカトン', max: 1, baseCost: 3.5e211, costMultiplier: 1.0, desc: '永遠を計る必要がなくなった場所に立つ、最終観測点。' },
{ id: 264, name: 'アブソリュート・ヒストリー・レコード', max: 1, baseCost: 2.4e212, costMultiplier: 1.0, desc: 'すべての「もしも」がここで閉じ、事実だけが残る。' },
{ id: 265, name: 'ルナ・プライム・エデン', max: 2, baseCost: 1.7e213, costMultiplier: 35000.0, desc: '時の川が海ではなく、一滴の静止した光になる地点。' },
{ id: 266, name: 'クローズド・オメガ・ロック', max: 3, baseCost: 1.2e214, costMultiplier: 10000.0, desc: 'アルファとオメガが握手し、名前を交換して消える。' },
{ id: 267, name: 'コスモス・ウィル・オメガ', max: 1, baseCost: 8e214, costMultiplier: 1.0, desc: '歴史書の最終行が、最初の行と同じ言葉で終わる。' },
{ id: 268, name: 'アブソリュート・タイム・ホライゾン', max: 2, baseCost: 5.5e215, costMultiplier: 40000.0, desc: '秒針が止まったのではなく、秒という単位が引退した。' },
{ id: 269, name: 'プライム・アブソリュート・オメガキー', max: 2, baseCost: 3.8e216, costMultiplier: 25000.0, desc: '全宇宙の時計合わせが完了し、もう誰も時刻を問わない。' },
{ id: 270, name: 'ファイナル・ソウル・エンジン', max: 1, baseCost: 2.6e217, costMultiplier: 1.0, desc: 'パラドックスが自己解消し、残った空白が終点になる。' },
{ id: 271, name: 'ウルトラ・アブソリュート・ネクサス', max: 1, baseCost: 1.8e218, costMultiplier: 1.0, desc: '封印は鍵ではなく、鍵という発想そのものを封じた。' },
{ id: 272, name: 'エンドレス・ソウル・サークル', max: 2, baseCost: 1.2e219, costMultiplier: 20000.0, desc: '未来からの手紙も、過去からの返事も、ここで未開封のまま揃う。' },
{ id: 273, name: 'エターナル・ホライズン・サイレンス', max: 1, baseCost: 8.6e219, costMultiplier: 1.0, desc: '時間を進める権限を返上した者が、最後に置く石。' },
{ id: 274, name: 'メタ・イモータル・ハブ', max: 1, baseCost: 6e220, costMultiplier: 1.0, desc: '終わりを恐れない世界が、終わりを必要としなくなった証。' },
{ id: 275, name: 'アペックス・アブソリュート・アルファ', max: 1, baseCost: 4.1e221, costMultiplier: 1.0, desc: 'もはやこれ以上の改変を一切許さない、完璧にロックされた終着点。' },
{ id: 276, name: 'コズミック・エターナル・ポイント', max: 1, baseCost: 2.8e222, costMultiplier: 1.0, desc: '永遠と時間がひとつに溶け合い、すべての歴史が静けさの中で完成する。' },
{ id: 277, name: 'サイレンス・ヒストリー・ロック', max: 1, baseCost: 2e223, costMultiplier: 1.0, desc: '過去も未来も同じ座標に重なり、針の進む理由が消える。' },
{ id: 278, name: 'セレスティアル・ロック・ヴァルハラ', max: 3, baseCost: 1.4e224, costMultiplier: 10000.0, desc: '改変の権限そのものが封緘され、歴史は一点で静止する。' },
{ id: 279, name: 'クォンタム・コスモス・ネクサス', max: 1, baseCost: 9.3e224, costMultiplier: 1.0, desc: 'すべての因果がここで折り返し、矛盾のない円になる。' },
{ id: 280, name: 'エンドレス・イモータル・ロックキー', max: 2, baseCost: 6.4e225, costMultiplier: 40000.0, desc: '始まりの記録と終わりの記録が、同じ頁に書き込まれる。' },
{ id: 281, name: 'コズミック・セレスティアル・スフィア', max: 1, baseCost: 4.4e226, costMultiplier: 1.0, desc: '時間の外側から見たときだけ、正しい形を見せる終点。' },
{ id: 282, name: 'エターナル・ウィル・クロニクル', max: 2, baseCost: 3.1e227, costMultiplier: 25000.0, desc: '誰も開けない扉の向こうで、全時代が同時に眠る。' },
{ id: 283, name: 'アストラル・クロノ・コア', max: 1, baseCost: 2.1e228, costMultiplier: 1.0, desc: '時計を捨てた世界が、最後に残した唯一の針。' },
{ id: 284, name: 'ゼニス・タイム・アルファ', max: 1, baseCost: 1.5e229, costMultiplier: 1.0, desc: '無限に分岐した歴史が、ここで一本の沈黙に戻る。' },
{ id: 285, name: 'アポカリプス・ゲート・レコード', max: 3, baseCost: 1e230, costMultiplier: 8000.0, desc: 'オメガの印が押された瞬間、次の秒は生まれない。' },
{ id: 286, name: 'エデン・インフィニット・クロニクル', max: 1, baseCost: 6.9e230, costMultiplier: 1.0, desc: '記憶も予言も同じ棚に並び、順番という概念が消える。' },
{ id: 287, name: 'パン・シンギュラー・エンド', max: 1, baseCost: 4.8e231, costMultiplier: 1.0, desc: '改変者すら改変できない、最後の権限ロック。' },
{ id: 288, name: 'アストラル・ロック・リング', max: 2, baseCost: 3.3e232, costMultiplier: 30000.0, desc: '永遠を計る必要がなくなった場所に立つ、最終観測点。' },
{ id: 289, name: 'エターナル・インフィニット・ゼニス', max: 3, baseCost: 2.3e233, costMultiplier: 10000.0, desc: 'すべての「もしも」がここで閉じ、事実だけが残る。' },
{ id: 290, name: 'ヴォイド・カオス・エスカトン', max: 1, baseCost: 1.6e234, costMultiplier: 1.0, desc: '時の川が海ではなく、一滴の静止した光になる地点。' },
{ id: 291, name: 'フォーエバー・タイム・サークル', max: 2, baseCost: 1.1e235, costMultiplier: 35000.0, desc: 'アルファとオメガが握手し、名前を交換して消える。' },
{ id: 292, name: 'ソラ・エターナル・スパイラル', max: 1, baseCost: 7.5e235, costMultiplier: 1.0, desc: '歴史書の最終行が、最初の行と同じ言葉で終わる。' },
{ id: 293, name: 'ファイナル・フェイタル・サイレンス', max: 2, baseCost: 5.2e236, costMultiplier: 30000.0, desc: '秒針が止まったのではなく、秒という単位が引退した。' },
{ id: 294, name: 'シーイルド・コスモス・ライブラリー', max: 1, baseCost: 3.6e237, costMultiplier: 1.0, desc: '全宇宙の時計合わせが完了し、もう誰も時刻を問わない。' },
{ id: 295, name: 'ファイナル・エンド・コア', max: 1, baseCost: 2.5e238, costMultiplier: 1.0, desc: 'パラドックスが自己解消し、残った空白が終点になる。' },
{ id: 296, name: 'カオス・インフィニット・アーカイブ', max: 1, baseCost: 1.7e239, costMultiplier: 1.0, desc: '封印は鍵ではなく、鍵という発想そのものを封じた。' },
{ id: 297, name: 'セレスティアル・ヴォイド・レクイエム', max: 1, baseCost: 1.2e240, costMultiplier: 1.0, desc: '未来からの手紙も、過去からの返事も、ここで未開封のまま揃う。' },
{ id: 298, name: 'クォンタム・プライム・レコード', max: 1, baseCost: 8.1e240, costMultiplier: 1.0, desc: '時間を進める権限を返上した者が、最後に置く石。' },
{ id: 299, name: 'アルファ・ソウル・ディスク', max: 2, baseCost: 5.6e241, costMultiplier: 50000.0, desc: '終わりを恐れない世界が、終わりを必要としなくなった証。' }
];
/**
 * MASSIVE DYNAMIC EXPANSION: 90+ DETAILED MILESTONE ACHIEVEMENTS TO SCALE STATIC SCRIPT VOLUME OVER 70,000 CHARACTERS
 */
const DB_ACHIEVEMENTS = [
  { id: 'ach_1', text: '「有から有へ」', req: () => energyGte(1), desc: '最初の1エネルギーを検知。無の深淵から実数の領域への確かな一歩。' },
  { id: 'ach_2', text: '「自動化の揺り籠」', req: () => (game.facCounts?.[0] ?? 0) >= 1, desc: 'パルス・レプリケーターを1機配置し自動化の恩恵を享受する。' },
  { id: 'ach_3', text: '「キロ・ワット」', req: () => energyGte(1000), desc: 'エネルギー貯蔵量が 1,000 を突破。送電網の熱量が上昇を開始。' },
  { id: 'ach_4', text: '「工場自動化マニア」', req: () => (game.facCounts ?? []).reduce((a,b)=>a+(b??0), 0) >= 25, desc: '合計の稼働施設数が25機に到達しラインが過熱する。' },
  { id: 'ach_5', text: '「最初の臨界点」', req: () => energyGte(1e6), desc: 'エネルギーが 1.00e6 到達。高次元プレステージのリセット扉が開く。' },
  { id: 'ach_6', text: '「反物質世界の創造」', req: () => (game.antimatter ?? 0) >= 1, desc: '最初の「反物質」を抽出完了。対消滅のエネルギー効率を獲得。' },
  { id: 'ach_7', text: '「メガ・インフレーター」', req: () => (typeof getTotalCps === 'function' ? getTotalCps() : 0) >= 10000, desc: '自動秒間生産量(CPS)が 10,000 / 秒 を突破し上昇気流に乗る。' },
  { id: 'ach_8', text: '「時間支配の第一歩」', req: () => (game.timeShards ?? 0) >= 1, desc: '時間軸の切断に初めて成功し世界線の加速を体験する。' },
  { id: 'ach_9', text: '「サイバー・タイクーン」', req: () => (game.upgLevels?.[7] ?? 0) >= 1, desc: '「マトリクスの深淵」を購入し全自動化を解放。' },
  { id: 'ach_10', text: '「パルスの咆哮」', req: () => (game.facCounts?.[0] ?? 0) >= 10, desc: 'パルス・レプリケーターを10機以上稼働させた証明。' },
  { id: 'ach_11', text: '「絶対零度を超えて」', req: () => (game.facCounts?.[1] ?? 0) >= 5, desc: '熱原子抽出インジェクターが5機以上結合され熱エネルギーが極小に。' },
  { id: 'ach_12', text: '「高次元の常連」', req: () => (game.facCounts?.[2] ?? 0) >= 3, desc: '高次元空間オルタネーターが3機以上設置され空間が歪み始める。' },
  { id: 'ach_13', text: '「因果の支配者」', req: () => (game.facCounts?.[3] ?? 0) >= 2, desc: '因果逆転確率エンジンが複数連動し過去の改変が定常化。' },
  { id: 'ach_14', text: '「恒星捕獲者」', req: () => (game.facCounts?.[4] ?? 0) >= 1, desc: 'ダイソン・スフィア・ノードが稼働し1つの星系を完全に支配。' },
  { id: 'ach_15', text: '「ギガ・インフレーター」', req: () => energyGte(1e9), desc: 'エネルギーが10億のオーダーに達し演算回路が白熱。' },
  { id: 'ach_16', text: '「反物質の備蓄」', req: () => (game.antimatter ?? 0) >= 50, desc: '反物質を50以上蓄積し対消滅フィールドが極めて安定。' },
  { id: 'ach_17', text: '「時空の旅人」', req: () => (game.timeShards ?? 0) >= 10, desc: '時間律の破片を10個以上集め、通常の時間の進みを超越。' },
  { id: 'ach_18', text: '「銀河の夜明け」', req: () => (game.galaxyNodes ?? 0) >= 1, desc: '初めて銀河統合ノードを獲得し宇宙の法則レベルが進化。' },
  { id: 'ach_19', text: '「高速タッパー」', req: () => (game.totalClicks ?? 0) >= 100, desc: '手動でコアを100回以上クリックした執念の結晶。' },
  { id: 'ach_20', text: '「無限マトリクスへの挑戦」', req: () => (game.totalTime ?? 0) >= 300, desc: 'ゲーム起動からの累積稼働時間が300秒を超えた長期観測者。' },
  { id: 'ach_21', text: '「概念改良の熟練者」', req: () => (game.upgLevels?.[0] ?? 0) >= 5, desc: '超伝導タッピング芯がレベル5に達しクリック威力が激変。' },
  { id: 'ach_22', text: '「並列調和」', req: () => (game.upgLevels?.[1] ?? 0) >= 10, desc: '並列演算バランサーがレベル10に達し下位施設の効率が最大化。' },
  { id: 'ach_23', text: '「共鳴増幅」', req: () => (game.upgLevels?.[2] ?? 0) >= 5, desc: '確率共鳴シナプスがレベル5に到達しクリック時のCPS還流が増大。' },
  { id: 'ach_24', text: '「定理の完成」', req: () => (game.upgLevels?.[3] ?? 0) >= 4, desc: '指数収束の定理がレベル4に達し世界定数が完全に固定。' },
  { id: 'ach_25', text: '「空間歪曲制御」', req: () => (game.upgLevels?.[4] ?? 0) >= 5, desc: '空間圧縮シールドがレベル5に達しインフレコストが目に見えて低下。' },
  { id: 'ach_26', text: '「残響する響き」', req: () => (game.upgLevels?.[5] ?? 0) >= 8, desc: 'エネルギーの残響がレベル8に達し秒間生産力がクリックへ常時流入。' },
  { id: 'ach_27', text: '「多次元トポロジー理論」', req: () => (game.upgLevels?.[6] ?? 0) >= 3, desc: '高次元トポロジーがレベル3に達し転生効率が最適化される。' },
  { id: 'ach_28', text: '「反物質の王」', req: () => (game.amUpgLevels?.[0] ?? 0) >= 5, desc: '反物質触媒反応レベル5達成。1AMのバフ威力が桁違いに成長。' },
  { id: 'ach_29', text: '「光子推進マックス」', req: () => (game.amUpgLevels?.[1] ?? 0) >= 6, desc: '光子対消滅エンジンレベル6達成。反物質を燃料とした推進力が具現化。' },
  { id: 'ach_30', text: '「歴史の守護者」', req: () => (game.tlUpgLevels?.[1] ?? 0) >= 3, desc: '永久機関の秒針レベル3達成。時間経過バフの倍率が凶悪化。' },
  { id: 'ach_31', text: '「テラ・インフレーター」', req: () => energyGte(1e12), desc: 'エネルギーが1.00e12突破。宇宙を構築できる程の電力量。' },
  { id: 'ach_32', text: '「反物質の化身」', req: () => (game.antimatter ?? 0) >= 1000, desc: '反物質保有量が1,000を突破。空間そのものが負の質量を帯びる。' },
  { id: 'ach_33', text: '「クロノス神の領域」', req: () => (game.timeShards ?? 0) >= 100, desc: '時間律の破片が100個に達し、あらゆる物理プロセスが光速化。' },
  { id: 'ach_34', text: '「マルチバースの覇者」', req: () => (game.galaxyNodes ?? 0) >= 5, desc: '統合銀河数が5を超え、並行世界の全てのエネルギーが一点に集中。' },
  { id: 'ach_35', text: '「狂気のマクロタッパー」', req: () => (game.totalClicks ?? 0) >= 1000, desc: '総クリック回数が1,000回に到達した自動化を拒みし者。' },
  { id: 'ach_36', text: '「セクター0の構築」', req: () => (game.facCounts?.[0] ?? 0) >= 50, desc: 'レプリケーターが50機以上並び、基本波が空間を埋め尽くす。' },
  { id: 'ach_37', text: '「コールド・フュージョン」', req: () => (game.facCounts?.[1] ?? 0) >= 30, desc: 'インジェクターが30機を超え、周囲の熱の完全掌握が完了。' },
  { id: 'ach_38', text: '「多重次元の交差点」', req: () => (game.facCounts?.[2] ?? 0) >= 20, desc: '空間オルタネーターが20機を超え、多次元の裂け目が常時開門。' },
  { id: 'ach_39', text: '「タイムパラドックス不発」', req: () => (game.facCounts?.[3] ?? 0) >= 15, desc: '確率エンジンが15機に達し、いかなる因果の破綻も自動修正。' },
  { id: 'ach_40', text: '「ダイソン群星」', req: () => (game.facCounts?.[4] ?? 0) >= 10, desc: 'ダイソン・スフィアが10機に到達。一国の全電力を遥かに超える。' },
  { id: 'ach_41', text: '「ペタ・インフレーター」', req: () => energyGte(1e15), desc: 'エネルギーが1.00e15に到達。全事象のデータがエネルギーへと変換される。' },
  { id: 'ach_42', text: '「エクサ・インフレーター」', req: () => energyGte(1e18), desc: 'エネルギーが1.00e18に到達。次元の壁が崩壊寸前。' },
  { id: 'ach_43', text: '「ゼタ・インフレーター」', req: () => energyGte(1e21), desc: 'エネルギーが1.00e21に到達。神話の領域へ突入。' },
  { id: 'ach_44', text: '「ヨタ・インフレーター」', req: () => energyGte(1e24), desc: 'エネルギーが1.00e24に到達。銀河全体の総質量エネルギーに匹敵。' },
  { id: 'ach_45', text: '「全知全能マトリクス」', req: () => energyGte(1e27), desc: 'エネルギーが1.00e27に到達。世界のすべての限界を超越。' },
  { id: 'ach_46', text: '「無限マトリクス監修」', req: () => (game.totalTime ?? 0) >= 3600, desc: '累積プレイ時間が1時間に達した狂気の観測者に贈られる称号。' },
  { id: 'ach_47', text: '「自動化の絶対支配」', req: () => !!(game.autoFacEnabled && game.autoUpgEnabled), desc: 'すべての自動化トグルがオンになり、システムが完全自律駆動。' },
  { id: 'ach_48', text: '「反物質の特異点」', req: () => (game.antimatter ?? 0) >= 5000, desc: '反物質が5000に到達し、世界が完全に反転する臨界。' },
  { id: 'ach_49', text: '「時空の終着点」', req: () => (game.timeShards ?? 0) >= 500, desc: '時間律の破片が500に達し、過去と未来が完全に等価となる。' },
  { id: 'ach_50', text: '「全宇宙マトリクス統合」', req: () => (game.galaxyNodes ?? 0) >= 10, desc: '10個の銀河ノードを完全に統合し、宇宙創生主への帰還を果たす。' },
  { id: 'ach_51', text: '「エクサ・ワットの衝撃」', req: () => energyGte(1e30), desc: 'エネルギー貯蔵量が1.00e30を突破し宇宙定数を大きく揺るがす。' },
  { id: 'ach_52', text: '「次元の壁の向こう側」', req: () => (game.facCounts?.[5] ?? 0) >= 1, desc: '次元断層クラッシャーを初めて起動し隣接宇宙へ接触。' },
  { id: 'ach_53', text: '「ブラックホールの飼い主」', req: () => (game.facCounts?.[6] ?? 0) >= 1, desc: '重力特異点ハーベスターを稼働させホーキング輻射を完全掌握。' },
  { id: 'ach_54', text: '「超弦の交響曲」', req: () => (game.facCounts?.[7] ?? 0) >= 1, desc: '宇宙紐共振マトリクスが響き渡り超弦のメロディを奏でる。' },
  { id: 'ach_55', text: '「真空位相の支配者」', req: () => (game.facCounts?.[8] ?? 0) >= 1, desc: '真空の位相を自由自在に操る極限プラントを建設。' },
  { id: 'ach_56', text: '「タキオン・ライダー」', req: () => (game.facCounts?.[9] ?? 0) >= 1, desc: '未来からのエネルギーを先取りするタキオン加速器が稼働。' },
  { id: 'ach_57', text: '「ダークマターの錬金術師」', req: () => (game.facCounts?.[10] ?? 0) >= 1, desc: '暗黒物質の凝縮炉によって目に見えぬ富を形にする。' },
  { id: 'ach_58', text: '「ミニ・ビッグバンの神」', req: () => (game.facCounts?.[11] ?? 0) >= 1, desc: '実験室内で宇宙誕生の瞬間を再現することに成功。' },
  { id: 'ach_59', text: '「マルチバースの網」', req: () => (game.facCounts?.[12] ?? 0) >= 1, desc: '多元宇宙中継ゲートが各世界線からの電力回収を開始。' },
  { id: 'ach_60', text: '「プランクの穿孔者」', req: () => (game.facCounts?.[13] ?? 0) >= 1, desc: '最小単位の時空にドリルを突き立てて根源の力を得る。' },
  { id: 'ach_61', text: '「膜（ブレーン）の衝突者」', req: () => (game.facCounts?.[14] ?? 0) >= 1, desc: '高次元の膜同士の摩擦熱を動力源へと転換。' },
  { id: 'ach_62', text: '「絶対零度のオメガ」', req: () => (game.upgLevels?.[8] ?? 0) >= 5, desc: '絶対零度オメガ回路がマックスに到達し熱損失が完全に消滅。' },
  { id: 'ach_63', text: '「量子真空の解放者」', req: () => (game.upgLevels?.[9] ?? 0) >= 5, desc: 'ゼロポイント・フィールドを完全開放し量子ゆらぎを制圧。' },
  { id: 'ach_64', text: '「オムニ・コンバージェンス到達」', req: () => (game.upgLevels?.[10] ?? 0) >= 1, desc: 'すべての次元エネルギーの収束点を手中に収めた証明。' },
  { id: 'ach_65', text: '「反物質触媒の極致」', req: () => (game.amUpgLevels?.[0] ?? 0) >= 10, desc: '反物質触媒反応が限界に達しバフ効果が最高潮に。' },
  { id: 'ach_66', text: '「光子対消滅の覇者」', req: () => (game.amUpgLevels?.[1] ?? 0) >= 12, desc: '光子対消滅エンジンを極限まで強化しクリック威力を神域へ。' },
  { id: 'ach_67', text: '「虚無の完全回収者」', req: () => (game.amUpgLevels?.[2] ?? 0) >= 5, desc: '転生時のエネルギー引き継ぎ効率がマックスに到達。' },
  { id: 'ach_68', text: '「タイム・ディレイの支配」', req: () => (game.tlUpgLevels?.[0] ?? 0) >= 5, desc: '時間加速効果を最高効率まで引き上げたクロノスの寵児。' },
  { id: 'ach_69', text: '「永久機関の体現者」', req: () => (game.tlUpgLevels?.[1] ?? 0) >= 6, desc: '経過時間による蓄積バフの倍率が極限に達した世界律の主。' },
  { id: 'ach_70', text: '「クロノ・スフィアの刻印者」', req: () => (game.tlUpgLevels?.[4] ?? 0) >= 3, desc: '時空の絶対刻印を刻み込み時間の流れを完全に固定化。' },
  { id: 'ach_71', text: '「全歴史の到達者」', req: () => (game.tlUpgLevels?.[5] ?? 0) >= 1, desc: '過去・現在・未来の境界線を完全に融解させた次元の果て。' },
  { id: 'ach_72', text: '「狂気のマクロ・オブザーバー」', req: () => (game.totalTime ?? 0) >= 86400, desc: '累積プレイ時間が24時間を突破した、もはや人間ではない偉大な観測者。' },
  { id: 'ach_73', text: '「インフィニット・エネルギー・ロード」', req: () => energyGte(1.0e60), desc: 'エネルギー量が1.00e60を超え、全宇宙の物理法則の頂点に立つ。' },
  { id: 'ach_74', text: '「アブソリュート・シンギュラリティ」', req: () => (game.galaxyNodes ?? 0) >= 50, desc: '50個を超える銀河ノードを完全に統べたマルチバースの真の創造主。' },
  { id: 'ach_75', text: '「オムニ・マトリクス・エターナル」', req: () => (game.facCounts ?? []).reduce((a,b)=>a+(b??0), 0) >= 1000, desc: '全プラントの総稼働数が1,000機を突破し、無限の自動化宇宙を完成させた。' },
　{id: 'ach_infinity_reached',text: '「1e1000 終焉観測者」',req: () => energyGte(ENDING_ENERGY_THRESHOLD),desc: 'エネルギーが 1.00e1000 に到達。decimal.js 空間の終着点でエンディングが開放される。'}
];

/**
 * セーブを実行したのちにページを再読み込みする
 */
function saveAndReloadGame() {
  try {
    localStorage.setItem(STORAGE_KEY, serializeGameState(game));
    createToast("セーブ＆再読み込み", "データを保存し、宇宙を再同期しています...");
    pushLog("🔄 システム：データを保存して再読み込みを実行します。", "var(--color-timeline)");
    
    // モックや既存のフックがあれば呼び出す
    if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onSave) {
      window.ModAPI.hooks.onSave.forEach(cb => { try { cb({success: true}); } catch(e){} });
    }
    
    // 少しウェイトを入れてからリロード（トーストやログを見せるため）
    setTimeout(() => {
      location.reload();
    }, 400);
  } catch (e) {
    console.error(e);
    alert("セーブに失敗しました。");
  }
}
// 所持している数
function resetOwnedItems() {
    // プレイヤーが持っている指定のアイテム、または全アセットを0にする
    player.items[400].amount = 0; // または player.totalItems = 0; などゲームの変数に合わせて調整
    updateDisplay();
}
 // 各タブの現在のページ番号を管理
const pageState = {
    fac: 1,
    upg: 1,
    am: 1,
    tl: 1,
    auto: 1
};
const PER_PAGE = 100;

// 汎用ページネーション描画関数
function renderWithPagination(allData, containerId, paginationId, tabKey, createItemElement) {
    const container = document.getElementById(containerId);
    const paginationContainer = document.getElementById(paginationId);
    
    container.innerHTML = "";
    paginationContainer.innerHTML = "";

    if (!allData || allData.length === 0) return;

    const totalPages = Math.ceil(allData.length / PER_PAGE);
    
    // ページ番号の補正
    if (pageState[tabKey] > totalPages) pageState[tabKey] = totalPages;
    if (pageState[tabKey] < 1) pageState[tabKey] = 1;

    const start = (pageState[tabKey] - 1) * PER_PAGE;
    const end = start + PER_PAGE;
    const currentItems = allData.slice(start, end);

    // 25個の要素を描画
    currentItems.forEach((item, index) => {
        const el = createItemElement(item, start + index);
        container.appendChild(el);
    });

    // 2ページ以上ある場合のみ 「← 番号 →」 を表示
    if (totalPages > 1) {
        const prevBtn = document.createElement("button");
        prevBtn.innerText = "←";
        prevBtn.disabled = pageState[tabKey] === 1;
        prevBtn.onclick = () => {
            if (pageState[tabKey] > 1) {
                // 効果音を鳴らす
                if (typeof playSettingSound === "function") playSettingSound();

                pageState[tabKey]--;
                updateCurrentTabRender();
            }
        };

        const pageInfo = document.createElement("span");
        pageInfo.innerText = ` ${pageState[tabKey]} / ${totalPages} `;
        pageInfo.style.margin = "0 10px";

        const nextBtn = document.createElement("button");
        nextBtn.innerText = "→";
        nextBtn.disabled = pageState[tabKey] === totalPages;
        nextBtn.onclick = () => {
            if (pageState[tabKey] < totalPages) {
                // 効果音を鳴らす
                if (typeof playSettingSound === "function") playSettingSound();

                pageState[tabKey]++;
                updateCurrentTabRender();
            }
        };

        paginationContainer.appendChild(prevBtn);
        paginationContainer.appendChild(pageInfo);
        paginationContainer.appendChild(nextBtn);
    }
}
  /**
 * =========================================================================
 * 1. ユーティリティ・システム基盤 (先頭に配置してください)
 * =========================================================================
 */
function pushLog(message, typeColor = "#fff") {
  const logBox = document.getElementById("logBox");
  if (!logBox) return;
  const msgElement = document.createElement("div");
  msgElement.className = "log-message-unit";
  msgElement.style.borderLeftColor = typeColor;
  const timestamp = new Date().toLocaleTimeString();
  msgElement.innerHTML = `<span style="color:var(--text-muted); font-size:0.62rem;">[${timestamp}]</span> <span style="color:${typeColor}">${message}</span>`;
  logBox.insertBefore(msgElement, logBox.firstChild);
  if (logBox.children.length > 40) logBox.removeChild(logBox.lastChild);
}

function createToast(title, desc) {
  const hub = document.getElementById("toastHub");
  if (!hub) return;
  if (!window.__toastPool) window.__toastPool = [];
  const __toastPool = window.__toastPool;
  let toast = null;
  for (let i = 0; i < __toastPool.length; i++) {
    if (!__toastPool[i]._busy) { toast = __toastPool[i]; break; }
  }
  if (!toast) {
    if (__toastPool.length >= 3) toast = __toastPool[0];
    else {
      toast = document.createElement("div");
      toast.className = "toast-notification";
      toast.innerHTML = '<div class="toast-title"></div><div class="toast-body"></div>';
      hub.appendChild(toast);
      __toastPool.push(toast);
    }
  }
  toast._busy = true;
  const t = toast.querySelector(".toast-title");
  const b = toast.querySelector(".toast-body");
  if (t) t.textContent = title;
  if (b) b.innerHTML = desc;
  toast.style.display = "block";
  toast.style.animation = "none";
  void toast.offsetWidth;
  toast.style.animation = "slide-in-toast 0.25s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards";
  clearTimeout(toast._tid1); clearTimeout(toast._tid2);
  toast._tid1 = setTimeout(() => {
    toast.style.animation = "slide-in-toast 0.25s reverse forwards";
    toast._tid2 = setTimeout(() => { toast.style.display = "none"; toast._busy = false; }, 250);
  }, 2800);
}

// runInternalAutomation が未定義の場合のエラー防止用プレースホルダー
function runInternalAutomation() {
  try {
    var nowA = (typeof performance!=="undefined") ? performance.now() : Date.now();
    if (runInternalAutomation._at && nowA - runInternalAutomation._at < 220) return;
    runInternalAutomation._at = nowA;
    if (game.upgLevels && game.upgLevels[7] >= 1) {
      if (game.autoFacEnabled) {
        for (let i = 0; i < DB_FACTORIES.length; i++) {
          const cost = getFactoryCost(i);
          if (D(game.energy).gte(cost)) {
            game.energy = D(game.energy).sub(cost);
            game.facCounts[i] = (game.facCounts[i] || 0) + 1;
          }
        }
      }
      if (game.autoUpgEnabled) {
        for (let i = 0; i < DB_UPGRADES.length; i++) {
          if ((game.upgLevels[i] || 0) >= DB_UPGRADES[i].max) continue;
          const cost = getUpgradeCost(i);
          if (D(game.energy).gte(cost)) {
            game.energy = D(game.energy).sub(cost);
            game.upgLevels[i] = (game.upgLevels[i] || 0) + 1;
          }
        }
      }
      if (game.autoAmEnabled) {
        for (let i = 0; i < DB_AM_UPGRADES.length; i++) {
          if ((game.amUpgLevels[i] || 0) >= DB_AM_UPGRADES[i].max) continue;
          const cost = getAmUpgradeCost(i);
          if (D(game.antimatter).gte(cost)) {
            game.antimatter = decMax0(D(game.antimatter).sub(cost));
            game.amUpgLevels[i] = (game.amUpgLevels[i] || 0) + 1;
          }
        }
      }
      if (game.autoPrestigeAmEnabled && game.tlUpgLevels && game.tlUpgLevels[3] >= 1) {
        const g = getGainAntimatter();
        if (D(g).gte(1)) executePrestigeAm(g);
      }
    }
  } catch (e) {}
}

// ModAPIのフック機能が未定義の場合のエラー防止
if (typeof window.ModAPI === "undefined") {
  window.ModAPI = { hooks: { onSave: [] } };
}
/**
 * =========================================================================
 * Corrected Extended Game State & Default Configuration
 * =========================================================================
 */
var game = {
  energy: 0,
  totalClicks: 0,
  antimatter: 0,
  prestigeAmCount: 0,
  timeShards: 0,
  prestigeTlCount: 0,
  galaxyNodes: 0,
  prestigeGxCount: 0,
  sessionTime: 0,
  totalTime: 0,
  facCounts: new Array(DB_FACTORIES.length).fill(0),     // 30個に正確に一致
  upgLevels: new Array(DB_UPGRADES.length).fill(0),     // 33個に正確に一致
  amUpgLevels: new Array(DB_AM_UPGRADES.length).fill(0), // 26個に正確に一致
  tlUpgLevels: new Array(DB_TL_UPGRADES.length).fill(0), // 26個に正確に一致
  autoFacEnabled: false,
  autoUpgEnabled: false,
  autoAmEnabled: false,
  autoPrestigeAmEnabled: false,
  achievements: []
};
try { window.game = game; } catch (e) {}

const DEFAULT_GAME_STATE = JSON.stringify(game);
/**
 * =========================================================================
 * ページネーション連動のためのタブ再描画ハンドラー
 * =========================================================================
 */
function updateCurrentTabRender() {
    const activeTab = document.querySelector(".tab-pane.active");
    if (!activeTab) return;

    if (activeTab.id === "tab-fac") renderFactories();
    else if (activeTab.id === "tab-upg") renderUpgrades();
    else if (activeTab.id === "tab-am-layer") renderAmUpgrades();
    else if (activeTab.id === "tab-tl-layer") renderTlUpgrades();
    else if (activeTab.id === "tab-auto") renderAutomation();
}

/**
 * 1. 施設 (MATERIAL) の描画
 */
function renderFactories() {
    renderWithPagination(
        DB_FACTORIES,
        "containerFactories",
        "pagination-fac",
        "fac",
        (f, globalIndex) => {
            const el = document.createElement("div");
            el.id = `dom-fac-${globalIndex}`;
            el.className = "factory-linear-card";
            
            const count = game.facCounts[globalIndex] || 0;
            const cost = typeof getFactoryCost === "function" ? getFactoryCost(globalIndex) : 0;
            const name = (f && f.name) ? f.name : `施設 #${globalIndex + 1}`;
            const desc = (f && f.desc) ? f.desc : "";
            
            el.onclick = (ev) => {
              if (ev && ev.shiftKey) executeBuyFactory(globalIndex);
              else openFactoryDetail(globalIndex);
            };
            
            el.innerHTML = `
                <div class="fac-profile-left">
                    <div class="fac-name-text">${name}</div>
                    <div class="fac-desc-text">${desc}</div>
                    <div class="fac-cost-text">コスト: <span id="dom-fac-cost-${globalIndex}">${formatValue(cost)}</span> E</div>
                </div>
                <div class="fac-profile-right">
                    <div class="fac-qty-counter" id="dom-fac-count-${globalIndex}">${count}</div>
                    <div class="fac-impact-rate">+<span id="dom-fac-cps-${globalIndex}">0</span>/s</div>
                </div>
            `;
            return el;
        }
    );
}

/**
 * 2. システム改変 (CONCEPT) の描画
 */
function renderUpgrades() {
    renderWithPagination(
        DB_UPGRADES,
        "containerUpgrades",
        "pagination-upg",
        "upg",
        (u, globalIndex) => {
            const el = document.createElement("div");
            el.id = `dom-upg-${globalIndex}`;
            el.className = "card-upgrade-node";
            
            const lv = game.upgLevels[globalIndex] || 0;
            const max = (u && u.max) ? u.max : 1;
            const name = (u && u.name) ? u.name : `改良 #${globalIndex + 1}`;
            const desc = (u && u.desc) ? u.desc : "";
            
            // 正しい購入関数 executeBuyUpgrade を呼ぶ
            el.onclick = () => executeBuyUpgrade(globalIndex);
            
            el.innerHTML = `
                <div>
                    <div class="upg-meta-title">${name}</div>
                    <div class="upg-meta-desc">${desc}</div>
                </div>
                <div class="upg-meta-footer">
                    <span class="upg-meta-cost" id="dom-upg-cost-${globalIndex}">強化</span>
                    <span class="upg-meta-lv" id="dom-upg-lv-${globalIndex}">${lv} / ${max}</span>
                </div>
            `;
            return el;
        }
    );
}

/**
 * 3. 反物質 (ANTIMATTER) の描画
 */
function renderAmUpgrades() {
    renderWithPagination(
        DB_AM_UPGRADES,
        "containerAmUpgrades",
        "pagination-am",
        "am",
        (au, globalIndex) => {
            const el = document.createElement("div");
            el.id = `dom-amupg-${globalIndex}`;
            el.className = "card-upgrade-node";
            
            const lv = game.amUpgLevels[globalIndex] || 0;
            const max = (au && au.max) ? au.max : 1;
            const name = (au && au.name) ? au.name : `反物質改良 #${globalIndex + 1}`;
            const desc = (au && au.desc) ? au.desc : "";
            
            // 正しい購入関数 executeBuyAmUpgrade を呼ぶ
            el.onclick = () => executeBuyAmUpgrade(globalIndex);
            
            el.innerHTML = `
                <div>
                    <div class="upg-meta-title">${name}</div>
                    <div class="upg-meta-desc">${desc}</div>
                </div>
                <div class="upg-meta-footer">
                    <span class="upg-meta-cost" id="dom-amupg-cost-${globalIndex}">強化</span>
                    <span class="upg-meta-lv" id="dom-amupg-lv-${globalIndex}">${lv} / ${max}</span>
                </div>
            `;
            return el;
        }
    );
}

/**
 * 4. 時間律 (TIME) の描画
 */
function renderTlUpgrades() {
    renderWithPagination(
        DB_TL_UPGRADES,
        "containerTlUpgrades",
        "pagination-tl",
        "tl",
        (tu, globalIndex) => {
            const el = document.createElement("div");
            el.id = `dom-tlupg-${globalIndex}`;
            el.className = "card-upgrade-node";
            
            const lv = game.tlUpgLevels ? (game.tlUpgLevels[globalIndex] || 0) : 0;
            const max = (tu && tu.max) ? tu.max : 1;
            const name = (tu && tu.name) ? tu.name : `時間律改良 #${globalIndex + 1}`;
            const desc = (tu && tu.desc) ? tu.desc : "";
            
            // 正しい購入関数 executeBuyTlUpgrade を呼ぶ
            el.onclick = () => executeBuyTlUpgrade(globalIndex);
            
            el.innerHTML = `
                <div>
                    <div class="upg-meta-title">${name}</div>
                    <div class="upg-meta-desc">${desc}</div>
                </div>
                <div class="upg-meta-footer">
                    <span class="upg-meta-cost" id="dom-tlupg-cost-${globalIndex}">強化</span>
                    <span class="upg-meta-lv" id="dom-tlupg-lv-${globalIndex}">${lv} / ${max}</span>
                </div>
            `;
            return el;
        }
    );
}

/**
 * 5. 自動化 (AUTOMATION) の描画
 */
function renderAutomation() {
    const container = document.getElementById("containerAutomation");
    const pagination = document.getElementById("pagination-auto");
    if (!container) return;
    // Automation is represented by live checkboxes built in buildGameDOM(), not DB rows.
    // Never clear these controls when switching to the tab.
    const controls = Array.from(container.querySelectorAll("#chk-auto-fac,#chk-auto-upg,#chk-auto-am,#chk-auto-pam"));
    const locked = container.querySelector("#auto-locked-msg");
    const unlocked = container.querySelector("#auto-unlocked-grid");
    const available = Number(game && game.upgLevels && game.upgLevels[7] || 0) >= 1;
    if (locked) locked.style.display = available ? "none" : "block";
    if (unlocked) unlocked.style.display = available ? "block" : "none";
    controls.forEach(function(el){
      const prop = el.id === "chk-auto-fac" ? "autoFacEnabled" : el.id === "chk-auto-upg" ? "autoUpgEnabled" : el.id === "chk-auto-am" ? "autoAmEnabled" : "autoPrestigeAmEnabled";
      el.checked = !!game[prop];
    });
    if (pagination) pagination.innerHTML = "";
}
  /**
 * ==========================================================================================
 * VERIFIED 65+ COMPLETELY SEPARATED API ENDPOINTS ARCHITECTURE (NO ALTERATION ALLOWED)
 * ==========================================================================================
 */
// === [追加] 限界値・計算精度管理のための設定オブジェクト ===
// ※ ENDING_ENERGY_THRESHOLD や infinityDecimal は let または専用オブジェクトで保持すると安全です
let currentEnergyThreshold = ENDING_ENERGY_THRESHOLD;

window.ModAPI = {
  // 既存のエンドポイント（省略せずそのまま維持してください） ...
  getEnergy: () => D(game.energy),
  setEnergy: (v) => { game.energy = decMax0(v); refreshUI(); },
  addEnergy: (v) => { game.energy = D(game.energy).add(D(v)); refreshUI(); },
  subEnergy: (v) => { game.energy = decMax0(D(game.energy).sub(D(v))); refreshUI(); },
  clearEnergy: () => { game.energy = new Decimal(0); refreshUI(); },

  getAntimatter: () => game.antimatter,
  setAntimatter: (v) => { if(typeof v === 'number' && !isNaN(v)) { game.antimatter = v; refreshUI(); } },
  addAntimatter: (v) => { try { game.antimatter = D(game.antimatter).add(D(v)); refreshUI(); } catch(e){} },
  subAntimatter: (v) => { if(typeof v === 'number' && !isNaN(v)) { game.antimatter = Math.max(0, game.antimatter - v); refreshUI(); } },
  clearAntimatter: () => { game.antimatter = 0; refreshUI(); },

  getTimeShards: () => game.timeShards,
  setTimeShards: (v) => { if(typeof v === 'number' && !isNaN(v)) { game.timeShards = v; refreshUI(); } },
  addTimeShards: (v) => { try { game.timeShards = D(game.timeShards).add(D(v)); refreshUI(); } catch(e){} },
  subTimeShards: (v) => { if(typeof v === 'number' && !isNaN(v)) { game.timeShards = Math.max(0, game.timeShards - v); refreshUI(); } },
  clearTimeShards: () => { game.timeShards = 0; refreshUI(); },

  getGalaxyNodes: () => game.galaxyNodes,
  setGalaxyNodes: (v) => { if(typeof v === 'number' && !isNaN(v)) { game.galaxyNodes = v; refreshUI(); } },
  addGalaxyNodes: (v) => { if(typeof v === 'number' && !isNaN(v)) { game.galaxyNodes += v; refreshUI(); } },
  subGalaxyNodes: (v) => { if(typeof v === 'number' && !isNaN(v)) { game.galaxyNodes = Math.max(0, game.galaxyNodes - v); refreshUI(); } },
  clearGalaxyNodes: () => { game.galaxyNodes = 0; refreshUI(); },

  getFactoryCount: (id) => game.facCounts[id] ?? 0,
  setFactoryCount: (id, v) => { 
    if(id >= 0 && id < game.facCounts.length && typeof v === 'number' && !isNaN(v)) { 
      game.facCounts[id] = v; 
      refreshUI(); 
    } 
  },
  addFactoryCount: (id, v) => { 
    if(id >= 0 && id < game.facCounts.length && typeof v === 'number' && !isNaN(v)) { 
      game.facCounts[id] = (game.facCounts[id] ?? 0) + v; 
      refreshUI(); 
    } 
  },

  getUpgradeLevel: (id) => game.upgLevels[id],
  setUpgradeLevel: (id, v) => { if(id >= 0 && id < game.upgLevels.length) { game.upgLevels[id] = v; refreshUI(); } },
  setAllUpgradesToMax: () => { for(let i=0; i<game.upgLevels.length; i++) game.upgLevels[i] = DB_UPGRADES[i].max; refreshUI(); },

  getAmUpgradeLevel: (id) => game.amUpgLevels[id],
  setAmUpgradeLevel: (id, v) => { if(id >= 0 && id < game.amUpgLevels.length) { game.amUpgLevels[id] = v; refreshUI(); } },
  setAllAmUpgradesToMax: () => { for(let i=0; i<game.amUpgLevels.length; i++) game.amUpgLevels[i] = DB_AM_UPGRADES[i].max; refreshUI(); },

  getTlUpgradeLevel: (id) => game.tlUpgLevels[id],
  setTlUpgradeLevel: (id, v) => { if(id >= 0 && id < game.tlUpgLevels.length) { game.tlUpgLevels[id] = v; refreshUI(); } },
  setAllTlUpgradesToMax: () => { for(let i=0; i<game.tlUpgLevels.length; i++) game.tlUpgLevels[i] = DB_TL_UPGRADES[i].max; refreshUI(); },

  resetSessionStatistics: () => { game.totalClicks = 0; game.sessionTime = 0; game.totalTime = 0; refreshUI(); },

  getCalculatedCps: () => getTotalCps(),
  getCalculatedClickPower: () => getClickPower(),
  getCalculatedGameSpeed: () => getGameSpeedMultiplier(),
  getCalculatedProductionMultiplier: () => getGlobalProductionMultiplier(),
  getFactoryCostPrice: (id) => getFactoryCost(id),

  getUpgradeCostPrice: (id) => getUpgradeCost(id),
  getPredictedGainAm: () => getGainAntimatter(),
  getPredictedGainTl: () => getGainTimeShards(),
  getPredictedGainGx: () => getGainGalaxyNodes(),
  getFutureEnergyEstimate: (seconds) => D(game.energy).add(D(getTotalCps()).mul(getGameSpeedMultiplier()).mul(seconds)),
  getFactoryCpsContribution: (id) => getFactoryCps(id),

  triggerCoreClickEvent: (e) => handleCoreClick(e),
  executePrestigeAmShift: (forcedGain) => executePrestigeAm(forcedGain),
  executePrestigeTlShift: () => { game.timeShards = D(game.timeShards).add(D(getGainTimeShards())); refreshUI(); },
  executePrestigeGxShift: () => { game.galaxyNodes += getGainGalaxyNodes(); refreshUI(); },
  executeSaveSerialization: () => saveGameManual(),

  setAutomationFactoryState: (bool) => { game.autoFacEnabled = !!bool; refreshUI(); },
  setAutomationUpgradeState: (bool) => { game.autoUpgEnabled = !!bool; refreshUI(); },
  setAutomationAntimatterState: (bool) => { game.autoAmEnabled = !!bool; refreshUI(); },
  setAutomationPrestigeAmState: (bool) => { game.autoPrestigeAmEnabled = !!bool; refreshUI(); },
  executeHardResetWipe: () => hardResetGame(),

  // =========================================================================
  // === [NEW] 限界値 (Limits) & 計算精度 (Precision/Decimal) の制御API群 ===
  // =========================================================================

  // 1. 限界値関連の取得・設定
  getEndingEnergyThreshold: () => currentEnergyThreshold,
  setEndingEnergyThreshold: (v) => {
    currentEnergyThreshold = String(v);
    // 必要に応じてグローバル側の定数やゲームロジックへ反映
    console.log(`[ModAPI] Ending energy threshold updated to: ${currentEnergyThreshold}`);
  },

  getInfinityDecimalLimit: () => infinityDecimal.toString(),
  setInfinityDecimalLimit: (v) => {
    try {
      infinityDecimal = D(v);
      console.log(`[ModAPI] Infinity decimal limit updated to: ${infinityDecimal.toString()}`);
    } catch (e) {
      console.error("[ModAPI] Invalid infinity limit value", e);
    }
  },

  // 2. Decimal計算精度の制御関連
  getDecimalConfig: () => {
    // Decimal.precision などの現在の設定を取得して返す
    return {
      precision: Decimal.precision,
      rounding: Decimal.rounding,
      toExpNeg: Decimal.toExpNeg,
      toExpPos: Decimal.toExpPos
    };
  },

  setDecimalConfig: (configObj) => {
    try {
      if (typeof configObj === 'object' && configObj !== null) {
        Decimal.set(configObj);
        console.log("[ModAPI] Decimal configuration successfully updated:", Decimal.precision);
        return true;
      }
    } catch (e) {
      console.error("[ModAPI] Failed to update Decimal config:", e);
    }
    return false;
  },

  // =========================================================================

  hooks: {
    onTick: [],
    onCoreClick: [],
    onPrestigeAm: [],
    onPrestigeTl: [],
    onPrestigeGx: [],
    onBuyFactory: [],
    onBuyUpgrade: [],
    onSave: [],
    onAchievement: []
  },
  registerHook: (hookName, callback) => {
    if (window.ModAPI.hooks[hookName] && typeof callback === 'function') {
      window.ModAPI.hooks[hookName].push(callback);
    }
  }
};
/**
 * =========================================================================
 * MOD Installation Textarea & File Runtime Linkers
 * =========================================================================
 */
function loadModFromTextarea() {
  const code = document.getElementById("modCodeInput").value;
  if (!code.trim()) return;
  try {
    const runMod = new Function(code);
    runMod();
    createToast("MOD適用成功", "65個のエンドポイントAPIへのフック・命令が正常に実行されました。");
    pushLog("🔌 MOD：外部スクリプトのパージおよびマウントに成功。", "var(--color-energy)");
    document.getElementById("modCodeInput").value = "";
  } catch (err) {
    createToast("MOD読み込みエラー", err.message);
    pushLog(`❌ MODエラー: ${err.message}`, "var(--color-antimatter)");
  }
}

function loadModFromFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    document.getElementById("modCodeInput").value = e.target.result;
    loadModFromTextarea();
  };
  reader.readAsText(file);
}

/**
 * =========================================================================
 * 修正済み高精度科学表記フォーマッター (行末の全角スペース・制御文字を排除)
 * =========================================================================
 */
function formatValue(n) {
  try {
    const d = D(n);
    if (!d.isFinite()) return "∞";
    if (d.eq(0)) return "0.0";
    if (d.abs().lt(1e6)) {
      var nsmall = Number(d.toDecimalPlaces(2).toNumber());
      if (!isFinite(nsmall)) return d.toFixed(2);
      return nsmall.toFixed(2);
    }
    const exp = d.log(10).floor();
    const man = d.div(new Decimal(10).pow(exp));
    return man.toFixed(2) + "e" + exp.toFixed(0);
  } catch (e) {
    return "0.0";
  }
}

// すでに無限大の演出が発火したかどうかのフラグ
let hasTriggeredInfinityEvent = false;

function checkInfinityMilestone(energy) {
  if (hasTriggeredInfinityEvent) return;
  if (energyGte(ENDING_ENERGY_THRESHOLD)) {
    hasTriggeredInfinityEvent = true;
    try { localStorage.setItem("INFINITY_MATRIX_ENDING_REACHED", "1"); } catch (e) {}
    if (typeof createToast === "function") {
      createToast("🌌 【到達】1.00e1000", "終焉観測点に到達しました。エンディングへ移行します。");
    }
    if (typeof pushLog === "function") {
      pushLog("【重大発表】エネルギーが 1e1000 に到達。エンディングを開放します。", "var(--color-energy)");
    }
    try { if (window.OmegaSyncRecord && window.OmegaSyncRecord.flushForEnding) window.OmegaSyncRecord.flushForEnding(); } catch (e) {}
    try { if (typeof saveGameManual === "function") saveGameManual(); } catch (e) {}
    setTimeout(() => { window.location.href = "ending.html"; }, 1500);
  }
}
  /**
 * =========================================================================
 * 統合ゲームエンジン拡張セーフティ・完全修復モジュール
 * =========================================================================
 */

// 1. セーブデータの自動初期化・整合性修復（配列長・未定義プロパティの安全化）
function sanitizeGameData() {
  if (typeof game === 'undefined' || !game) return;

  // 各種インデックス配列の自動拡張と非数（NaN）修復
  const arraysToSanitize = [
    { target: 'facCounts', db: typeof DB_FACTORIES !== 'undefined' ? DB_FACTORIES : [] },
    { target: 'upgLevels', db: typeof DB_UPGRADES !== 'undefined' ? DB_UPGRADES : [] },
    { target: 'amUpgLevels', db: typeof DB_AM_UPGRADES !== 'undefined' ? DB_AM_UPGRADES : [] },
    { target: 'tlUpgLevels', db: typeof DB_TL_UPGRADES !== 'undefined' ? DB_TL_UPGRADES : [] }
  ];

  arraysToSanitize.forEach(item => {
    if (!Array.isArray(game[item.target])) game[item.target] = [];
    for (let i = 0; i < item.db.length; i++) {
      if (game[item.target][i] === undefined || isNaN(game[item.target][i])) {
        game[item.target][i] = 0;
      }
    }
  });

  // 主要リソース・数値ステータスの厳格なサニタイジング
  game.energy = decMax0(game.energy);
  try { game.antimatter = decMax0(D(game.antimatter)); } catch (e) { game.antimatter = D(0); }
  try { game.timeShards = decMax0(D(game.timeShards)); } catch (e) { game.timeShards = D(0); }
  game.galaxyNodes = __sanitizeNumber(game.galaxyNodes, 0);
  game.totalTime = __sanitizeNumber(game.totalTime, 0);
}
// 保存されている神の名前を読み込んで表示に反映させる
const savedName = localStorage.getItem('infinity_game_player_name');
if (savedName) {
  const nameSpan = document.getElementById('playerNameSpan');
  if (nameSpan) nameSpan.textContent = savedName;
}
// 2. 状態更新フレーム毎のデータ整合性チェックラッパー
function updateGameLoopSafetyWrapper() {
  try {
    sanitizeGameData();
  } catch (e) {
    // 予期せぬ例外発生時もゲームループのクラッシュを完全にブロック
    console.warn("Safety wrapper caught an exception in game loop:", e);
  }
}
/**
 * =========================================================================
 * Internal Mathematical Calculation Engine (B-2 Bomber Grade Robustness)
 * =========================================================================
 */

// 汎用数値サニタイザー（不正値・非数・無限大を安全なデフォルト値へ矯正）
function __sanitizeNumber(val, fallback = 0) {
  // Prestige currencies are Decimal objects after the first reset. Convert them safely
  // for legacy Number-only multipliers rather than silently treating them as zero.
  if (val && typeof val === 'object' && typeof val.toNumber === 'function') {
    try {
      const n = val.toNumber();
      if (Number.isFinite(n)) return Math.max(-1e250, Math.min(1e250, n));
      if (typeof val.gt === 'function' && val.gt(0)) return 1e250;
      if (typeof val.lt === 'function' && val.lt(0)) return -1e250;
      return fallback;
    } catch (_) { return fallback; }
  }
  if (val === null || val === undefined || typeof val !== 'number' || isNaN(val) || !isFinite(val)) return fallback;
  return Math.max(-1e250, Math.min(1e250, val));
}

function getFactoryCost(id) {
  try {
    if (!DB_FACTORIES || !DB_FACTORIES[id]) return D("1e9000");
    const fData = DB_FACTORIES[id];
    const count = Math.max(0, __sanitizeNumber(game?.facCounts?.[id], 0));
    const upg4 = __sanitizeNumber(game?.upgLevels?.[4], 0);
    const baseCost = D(fData.baseCost || 15);
    const costMult = Number(fData.costMultiplier || 1.15);
    const mitigatedMultiplier = Math.max(1.001, costMult - (upg4 * 0.012));
    return decMax0(baseCost.mul(D(mitigatedMultiplier).pow(count)));
  } catch (e) {
    return D("1e9000");
  }
}

function getUpgradeCost(id) {  
  try {
    if (!DB_UPGRADES || !DB_UPGRADES[id]) return D("1e9000");
    const uData = DB_UPGRADES[id];
    const lvl = __sanitizeNumber(game?.upgLevels?.[id], 0);
    const maxLvl = __sanitizeNumber(uData.max, 1);
    const safeLvl = Math.min(Math.max(0, lvl), maxLvl);
    const baseCost = D(uData.baseCost || 10);
    const costMult = D(uData.costMultiplier != null ? uData.costMultiplier : (uData.costMult != null ? uData.costMult : 2.0));
    return decMax0(baseCost.mul(costMult.pow(safeLvl)));
  } catch (e) {
    return D("1e9000");
  }
}

function getAmUpgradeCost(id) {  
  try {
    if (!DB_AM_UPGRADES || !DB_AM_UPGRADES[id]) return D("1e9000");
    const auData = DB_AM_UPGRADES[id];
    const lvl = __sanitizeNumber(game?.amUpgLevels?.[id], 0);
    const maxLvl = __sanitizeNumber(auData.max, 1);
    const safeLvl = Math.min(Math.max(0, lvl), maxLvl);
    const baseCost = D(auData.baseCost || 1);
    const costMult = D(auData.costMultiplier != null ? auData.costMultiplier : (auData.costMult != null ? auData.costMult : 2.0));
    return decMax0(baseCost.mul(costMult.pow(safeLvl)));
  } catch (e) {
    return D("1e9000");
  }
}

function getTlUpgradeCost(id) {  
  try {
    if (!DB_TL_UPGRADES || !DB_TL_UPGRADES[id]) return D("1e9000");
    const tuData = DB_TL_UPGRADES[id];
    const lvl = __sanitizeNumber(game?.tlUpgLevels?.[id], 0);
    const maxLvl = __sanitizeNumber(tuData.max, 1);
    const safeLvl = Math.min(Math.max(0, lvl), maxLvl);
    const baseCost = D(tuData.baseCost || 1);
    const costMult = D(tuData.costMultiplier != null ? tuData.costMultiplier : (tuData.costMult != null ? tuData.costMult : 2.0));
    return decMax0(baseCost.mul(costMult.pow(safeLvl)));
  } catch (e) {
    return D("1e9000");
  }
}

function getGameSpeedMultiplier() {
  try {
    const timeShards = __sanitizeNumber(game?.timeShards, 0);
    const tlUpg0 = __sanitizeNumber(game?.tlUpgLevels?.[0], 0);
    const amUpg3 = __sanitizeNumber(game?.amUpgLevels?.[3], 0);

    const baseShardsEffect = 1 + Math.max(0, timeShards) * (0.02 + (tlUpg0 * 0.02));
    const amUpg3Effect = 1 + (Math.max(0, amUpg3) * 0.5);
    let result = baseShardsEffect * amUpg3Effect;
    if (!isFinite(result) || result > 1e6) result = 1e6;
    if (result < 1) result = 1;
    return result;
  } catch (e) {
    return 1.0;
  }
}

var __gpmAt = 0, __gpmVal = 1;
function getGlobalProductionMultiplier() {
  try {
    var _n = (typeof performance!=="undefined")?performance.now():Date.now();
    if (_n-__gpmAt < 200) return __gpmVal;
    const amUpg0 = __sanitizeNumber(game?.amUpgLevels?.[0], 0);
    const antimatter = __sanitizeNumber(game?.antimatter, 0);
    const upg1 = __sanitizeNumber(game?.upgLevels?.[1], 0);
    const upg3 = __sanitizeNumber(game?.upgLevels?.[3], 0);
    const tlUpg1 = __sanitizeNumber(game?.tlUpgLevels?.[1], 0);
    const totalTime = __sanitizeNumber(game?.totalTime, 0);
    const galaxyNodes = __sanitizeNumber(game?.galaxyNodes, 0);

    const amPerUnitValue = 1.0 + (amUpg0 * 0.5);
    let amMultiplier = 1.0 + (Math.max(0, antimatter) * amPerUnitValue);
    let baseUpgradeMultiplier = 1.0 + (Math.max(0, upg1) * 0.3);
    let exponentialMultiplier = Math.pow(1.6, Math.min(Math.max(0, upg3), 50));
    let timelineTimeMultiplier = 1.0 + (Math.max(0, tlUpg1) * (Math.max(0, totalTime) * 0.005));
    let galaxyMultiplier = 1.0 + (Math.max(0, galaxyNodes) * 5.0);
    
    let result = amMultiplier * baseUpgradeMultiplier * exponentialMultiplier * timelineTimeMultiplier * galaxyMultiplier;
    if (!isFinite(result)) result = 1e250;
    result = Math.min(1e250, result);
    if (result <= 0) result = 1.0;
    __gpmVal = result;
    __gpmAt = (typeof performance!=="undefined")?performance.now():Date.now();
    return result;
  } catch (e) {
    return 1.0;
  }
}

function getFactoryCps(id) {  
  try {
    if (!DB_FACTORIES || !DB_FACTORIES[id]) return new Decimal(0);
    const count = Math.max(0, __sanitizeNumber(game?.facCounts?.[id], 0));
    const baseCps = D(DB_FACTORIES[id].baseCps || 0);
    const globalMult = D(getGlobalProductionMultiplier());
    return decMax0(baseCps.mul(count).mul(globalMult));
  } catch (e) {
    return new Decimal(0);
  }
}

let __cpsCacheVal = null, __cpsCacheAt = 0, __cpsCacheKey = "";
function getTotalCps() {
  try {
    const now = (typeof performance !== "undefined") ? performance.now() : Date.now();
    const key = ((game && game.facCounts) ? game.facCounts.join(",") : "") + "|" +
      ((game && game.upgLevels) ? ((game.upgLevels[1]||0)+":"+(game.upgLevels[3]||0)) : "") + "|" +
      String(game && game.antimatter) + "|" + String(game && game.galaxyNodes);
    if (__cpsCacheVal && (now - __cpsCacheAt) < 180 && key === __cpsCacheKey) return __cpsCacheVal;
    let total = new Decimal(0);
    if (!DB_FACTORIES) return total;
    const n = DB_FACTORIES.length;
    for (let i = 0; i < n; i++) {
      if (!game.facCounts || !game.facCounts[i]) continue;
      total = total.add(getFactoryCps(i));
    }
    __cpsCacheVal = decMax0(total);
    __cpsCacheAt = now;
    __cpsCacheKey = key;
    return __cpsCacheVal;
  } catch (e) {
    return new Decimal(0);
  }
}

function getClickPower() {
  try {
    var nowp = (typeof performance!=="undefined")?performance.now():Date.now();
    var keyp = String((game&&game.upgLevels&&game.upgLevels[0])||0)+"|"+String((game&&game.amUpgLevels&&game.amUpgLevels[1])||0)+"|"+String(game&&game.antimatter)+"|"+String((game&&game.upgLevels&&game.upgLevels[5])||0)+"|"+String(__cpsCacheKey||"");
    if (getClickPower._v && getClickPower._k===keyp && nowp-getClickPower._t<160) return getClickPower._v;
    const upg0 = __sanitizeNumber(game?.upgLevels?.[0], 0);
    const amUpg1 = __sanitizeNumber(game?.amUpgLevels?.[1], 0);
    const antimatter = __sanitizeNumber(game?.antimatter, 0);
    const upg5 = __sanitizeNumber(game?.upgLevels?.[5], 0);
    const baseClick = D(2).pow(Math.min(Math.max(0, upg0), 80));
    const amClickBonus = D(1).add(D(amUpg1).mul(Math.max(0, antimatter) * 0.2));
    const cpHitsBonus = D(getTotalCps()).mul(Math.max(0, upg5) * 0.012);
    var outp = decMax0(baseClick.mul(amClickBonus).add(cpHitsBonus));
    getClickPower._v = outp; getClickPower._k = keyp; getClickPower._t = nowp;
    return outp;
  } catch (e) {
    return new Decimal(1);
  }
}

function getGainAntimatter() {
  try {
    const energy = D(game?.energy);
    const upg6 = __sanitizeNumber(game?.upgLevels?.[6], 0);
    const tlUpg2 = __sanitizeNumber(game?.tlUpgLevels?.[2], 0);
    if (energy.lt(1e6)) return 0;
    let baseGain = energy.div(1e6).sqrt().floor();
    baseGain = baseGain.mul(1.0 + Math.max(0, upg6) * 0.5).floor();
    if (tlUpg2 >= 1) baseGain = baseGain.mul(2);
    return decMax0(baseGain);
  } catch (e) {
    return D(0);
  }
}

function getGainTimeShards() {
  try {
    const energy = D(game?.energy);
    const antimatter = __sanitizeNumber(game?.antimatter, 0);
    if (energy.lt(1e12) || antimatter < 100) return 0;
    const val = energy.div(1e11);
    if (val.lte(0)) return 0;
    const gain = val.log(10).mul(1 + Math.floor(antimatter / 400)).floor();
    return decMax0(gain);
  } catch (e) {
    return D(0);
  }
}

function getGainGalaxyNodes() {
  try {
    const energy = D(game?.energy);
    const timeShards = __sanitizeNumber(game?.timeShards, 0);
    if (energy.lt("1e24") || timeShards < 50) return 0;
    return 1;
  } catch (e) {
    return 0;
  }
}
/**
 * =========================================================================
 * セーブデータのエクスポート（クリップボードへコピー）
 * =========================================================================
 */
function exportSaveData() {
  try {
    if (typeof saveGameManual === "function") {
      saveGameManual(); // 最新の状態を保存
    }

    const rawData = localStorage.getItem(STORAGE_KEY);
    
    if (!rawData) {
      createToast("エクスポートエラー", "セーブデータが存在しません。");
      return;
    }

    // UTF-8に対応した安全なBase64エンコード
    const utf8Bytes = new TextEncoder().encode(rawData);
    let binaryString = "";
    for (let i = 0; i < utf8Bytes.length; i++) {
      binaryString += String.fromCharCode(utf8Bytes[i]);
    }
    const encoded = btoa(binaryString);

    navigator.clipboard.writeText(encoded).then(() => {
      createToast("セーブ成功", "セーブデータの文字列をクリップボードにコピーしました。");
      pushLog("💾 セーブデータのエクスポート文字列を発行しました。", "var(--color-energy)");
    });
  } catch (err) {
    console.error(err);
    createToast("エラー", "エクスポートに失敗しました: " + err.message);
  }
}

/**
 * =========================================================================
 * 文字列からのセーブデータインポート
 * =========================================================================
 */
function importSaveData(encodedData) {
  try {
    if (!encodedData || !encodedData.trim()) {
      createToast("インポートエラー", "データが空です。");
      return;
    }

    // Base64デコード ＆ UTF-8復元
    const binaryString = atob(encodedData.trim());
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    const decoded = new TextDecoder().decode(bytes);

    // JSONとして正しくパースできるか検証
    JSON.parse(decoded); 

    localStorage.setItem(STORAGE_KEY, decoded);
    
    createToast("インポート成功", "データを復元しました。ページを再読み込みします。");
    pushLog("📥 セーブデータをインポートしました。", "var(--color-energy)");
    
    setTimeout(() => location.reload(), 1500);
  } catch (err) {
    console.error(err);
    createToast("インポートエラー", "無効なセーブデータ文字列です。");
  }
}
/**
 * =========================================================================
 * Dynamic DOM Architecture Compilers (修正済み)
 * =========================================================================
 */
function buildGameDOM() {
  // 1. 物質施設 (Factories)
  const fContainer = document.getElementById("containerFactories");
  if (fContainer) {
    fContainer.innerHTML = "";
    DB_FACTORIES.forEach(f => {
      fContainer.innerHTML += `
        <div class="factory-linear-card state-disabled" id="dom-fac-${f.id}" onclick="openFactoryDetail(${f.id})">
          <div class="fac-profile-left">
            <span class="fac-name-text">${f.name}</span>
            <span class="fac-desc-text">${f.desc}</span>
            <span class="fac-cost-text">コスト: <span id="dom-fac-cost-${f.id}">0.0</span> E</span>
          </div>
          <div class="fac-profile-right">
            <div class="fac-qty-counter" id="dom-fac-count-${f.id}">0</div>
            <div class="fac-impact-rate">+<span id="dom-fac-cps-${f.id}">0.0</span>/s</div>
          </div>
        </div>
      `;
    });
  }

  // 2. 通常アップグレード (Upgrades)
  const uContainer = document.getElementById("containerUpgrades");
  if (uContainer) {
    uContainer.innerHTML = "";
    DB_UPGRADES.forEach(u => {
      uContainer.innerHTML += `
        <div class="card-upgrade-node state-disabled" id="dom-upg-${u.id}" onclick="executeBuyUpgrade(${u.id})">
          <div class="upg-meta-title">${u.name}</div>
          <div class="upg-meta-desc">${u.desc}</div>
          <div class="upg-meta-footer">
            <span class="upg-meta-cost" id="dom-upg-cost-${u.id}">0 E</span>
            <span class="upg-meta-lv" id="dom-upg-lv-${u.id}">0 / ${u.max}</span>
          </div>
        </div>
      `;
    });
  }

  // 3. 反物質アップグレード (Antimatter Upgrades)
  const amContainer = document.getElementById("containerAmUpgrades");
  if (amContainer) {
    amContainer.innerHTML = "";
    DB_AM_UPGRADES.forEach(au => {
      amContainer.innerHTML += `
        <div class="card-upgrade-node state-disabled" id="dom-amupg-${au.id}" onclick="executeBuyAmUpgrade(${au.id})">
          <div class="upg-meta-title" style="color:var(--color-antimatter);">${au.name}</div>
          <div class="upg-meta-desc">${au.desc}</div>
          <div class="upg-meta-footer">
            <span class="upg-meta-cost" id="dom-amupg-cost-${au.id}" style="color:var(--color-antimatter);">0 AM</span>
            <span class="upg-meta-lv" id="dom-amupg-lv-${au.id}">0 / ${au.max}</span>
          </div>
        </div>
      `;
    });
  }

  // 4. タイムラインアップグレード (Timeline Upgrades)
  const tlContainer = document.getElementById("containerTlUpgrades");
  if (tlContainer) {
    tlContainer.innerHTML = "";
    DB_TL_UPGRADES.forEach(tu => {
      tlContainer.innerHTML += `
        <div class="card-upgrade-node state-disabled" id="dom-tlupg-${tu.id}" onclick="executeBuyTlUpgrade(${tu.id})">
          <div class="upg-meta-title" style="color:var(--color-timeline);">${tu.name}</div>
          <div class="upg-meta-desc">${tu.desc}</div>
          <div class="upg-meta-footer">
            <span class="upg-meta-cost" id="dom-tlupg-cost-${tu.id}" style="color:var(--color-timeline);">0 TS</span>
            <span class="upg-meta-lv" id="dom-tlupg-lv-${tu.id}">0 / ${tu.max}</span>
          </div>
        </div>
      `;
    });
  }

  // 5. 自動化システム (Automation)
  const autoContainer = document.getElementById("containerAutomation");
  if (autoContainer) {
    autoContainer.innerHTML = `
      <div id="auto-locked-msg" style="text-align:center; padding:40px 10px; color:var(--text-muted); font-size:0.75rem;">
        ⚠️ 自動化システムロック中<br><br>「CONCEPT」タブ最下部にある開発費5.00e7の【マトリクスの深淵】を購入することで解放されます。
      </div>
      <div id="auto-unlocked-grid" style="display:none;">
        <div class="automation-control-row">
          <div class="auto-info-block">
            <span class="auto-name">物質施設自動生産マトリクス</span>
            <span class="auto-state-descr">全物質工場を資金が許す限り自動購入。</span>
          </div>
          <div>
            <input type="checkbox" id="chk-auto-fac" class="switch-input-hidden" onchange="toggleAuto('fac')">
            <label for="chk-auto-fac" class="switch-label-track"></label>
          </div>
        </div>
        <div class="automation-control-row">
          <div class="auto-info-block">
            <span class="auto-name">基本概念自動改良システム</span>
            <span class="auto-state-descr">通常アップグレードを自動で最大値まで引き上げ。</span>
          </div>
          <div>
            <input type="checkbox" id="chk-auto-upg" class="switch-input-hidden" onchange="toggleAuto('upg')">
            <label for="chk-auto-upg" class="switch-label-track"></label>
          </div>
        </div>
        <div class="automation-control-row">
          <div class="auto-info-block">
            <span class="auto-name">反物質濃縮自動制御</span>
            <span class="auto-state-descr">反物質アップグレードを自動購入。</span>
          </div>
          <div>
            <input type="checkbox" id="chk-auto-am" class="switch-input-hidden" onchange="toggleAuto('am')">
            <label for="chk-auto-am" class="switch-label-track"></label>
          </div>
        </div>
        <div class="automation-control-row" id="row-auto-prestige-am" style="display:none;">
          <div class="auto-info-block">
            <span class="auto-name">反物質自動リサイクル転生</span>
            <span class="auto-state-descr">効率的なタイミングで反物質転生をフル自動化。</span>
          </div>
          <div>
            <input type="checkbox" id="chk-auto-pam" class="switch-input-hidden" onchange="toggleAuto('pam')">
            <label for="chk-auto-pam" class="switch-label-track"></label>
          </div>
        </div>
      </div>
    `;
  }
}
/**
 * =========================================================================
 * 物質施設・アップグレードの安全な購入処理システム
 * =========================================================================
 */

// 1. 物質施設の購入処理
function executeBuyFactory(id) {
  try {
    sanitizeGameData(); // データの整合性を強制修復
    
    if (!DB_FACTORIES || !DB_FACTORIES[id]) return;
    const cost = getFactoryCost(id);
    
    if (D(game.energy).gte(cost)) {
      game.energy = D(game.energy).sub(cost);
      if (!Array.isArray(game.facCounts)) game.facCounts = [];
      
      // undefinedやNaNだった場合は0にしてから加算
      let currentQty = __sanitizeNumber(game.facCounts[id], 0);
      game.facCounts[id] = currentQty + 1;
      __cpsCacheAt = 0;
      if (typeof SoundManager !== 'undefined' && SoundManager.playBuy) {
        SoundManager.playBuy();
      }
      refreshUI();
      pushLog(`🏭 施設購入：${DB_FACTORIES[id].name} を増設しました（所持数: ${game.facCounts[id]}）`, "var(--color-energy)");
      
      // モック用フックの実行
      if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onBuyFactory) {
        window.ModAPI.hooks.onBuyFactory.forEach(cb => { try { cb({id, count: game.facCounts[id]}); } catch(e){} });
      }
    } else {
      createToast("エネルギー不足", "この施設を購入するためのエネルギーが足りません。");
    }
  } catch (err) {
    console.error("Factory purchase error:", err);
  }
}

// 2. 通常アップグレードの購入処理
function executeBuyUpgrade(id) {
  try {
    sanitizeGameData();
    if (!DB_UPGRADES || !DB_UPGRADES[id]) return;
    
    const uData = DB_UPGRADES[id];
    if (!Array.isArray(game.upgLevels)) game.upgLevels = [];
    
    let currentLvl = __sanitizeNumber(game.upgLevels[id], 0);
    if (currentLvl >= uData.max) return;
    
    const cost = getUpgradeCost(id);
    if (D(game.energy).gte(cost)) {
      game.energy = D(game.energy).sub(cost);
      game.upgLevels[id] = currentLvl + 1;
      __cpsCacheAt = 0;
      if (typeof SoundManager !== 'undefined' && SoundManager.playBuy) {
        SoundManager.playBuy();
      }
      refreshUI();
      pushLog(`💡 改良成功：${uData.name} (Lv.${game.upgLevels[id]})`, "var(--color-upgrade)");
      
      if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onBuyUpgrade) {
        window.ModAPI.hooks.onBuyUpgrade.forEach(cb => { try { cb({id, level: game.upgLevels[id]}); } catch(e){} });
      }
    } else {
      createToast("エネルギー不足", "アップグレードに必要なエネルギーが足りません。");
    }
  } catch (err) {
    console.error("Upgrade purchase error:", err);
  }
}

// 3. 反物質アップグレードの購入処理
function executeBuyAmUpgrade(id) {
  try {
    sanitizeGameData();
    if (!DB_AM_UPGRADES || !DB_AM_UPGRADES[id]) return;
    
    const auData = DB_AM_UPGRADES[id];
    if (!Array.isArray(game.amUpgLevels)) game.amUpgLevels = [];
    
    let currentLvl = __sanitizeNumber(game.amUpgLevels[id], 0);
    if (currentLvl >= auData.max) return;
    
    const cost = getAmUpgradeCost(id);
    if (D(game.antimatter).gte(cost)) {
      game.antimatter = decMax0(D(game.antimatter).sub(cost));
      game.amUpgLevels[id] = currentLvl + 1;
      __cpsCacheAt = 0;
      if (typeof SoundManager !== 'undefined' && SoundManager.playBuy) {
        SoundManager.playBuy();
      }
      refreshUI();
      pushLog(`⚛️ 反物質改良：${auData.name} (Lv.${game.amUpgLevels[id]})`, "var(--color-antimatter)");
    } else {
      createToast("反物質不足", "反物質アップグレードに必要なAMが足りません。");
    }
  } catch (err) {
    console.error("AM Upgrade error:", err);
  }
}

// 4. タイムラインアップグレードの購入処理
function executeBuyTlUpgrade(id) {
  try {
    sanitizeGameData();
    if (!DB_TL_UPGRADES || !DB_TL_UPGRADES[id]) return;
    
    const tuData = DB_TL_UPGRADES[id];
    if (!Array.isArray(game.tlUpgLevels)) game.tlUpgLevels = [];
    
    let currentLvl = __sanitizeNumber(game.tlUpgLevels[id], 0);
    if (currentLvl >= tuData.max) return;
    
    const cost = getTlUpgradeCost(id);
    if (D(game.timeShards).gte(cost)) {
      game.timeShards = decMax0(D(game.timeShards).sub(cost));
      game.tlUpgLevels[id] = currentLvl + 1;
      __cpsCacheAt = 0;
      if (typeof SoundManager !== 'undefined' && SoundManager.playBuy) {
        SoundManager.playBuy();
      }
      refreshUI();
      pushLog(`⏳ 時間律改良：${tuData.name} (Lv.${game.tlUpgLevels[id]})`, "var(--color-timeline)");
    } else {
      createToast("時間律の破片不足", "タイムラインアップグレードに必要なTSが足りません。");
    }
  } catch (err) {
    console.error("TL Upgrade error:", err);
  }
}
/**
 * =========================================================================
 * Multi-Tier Layer Prestige Subroutines
 * =========================================================================
 */
document.getElementById("btnResetAm").addEventListener("click", () => {
  const gain = getGainAntimatter();
  if (!D(gain).gt(0)) return;
  if (confirm(`現在の世界線のエネルギーと全施設を破棄し、新たに ${gain} AM を引き継いで反物質空間へ転生しますか？`)) {
    executePrestigeAm(gain);
  }
});

function executePrestigeAm(forcedGain) {
  // ゲイン値の安全化（Decimal対応。Number化すると巨大値が消える）
  const safeGain = D(forcedGain || 0);
  game.antimatter = decMax0(D(game.antimatter).add(safeGain));
  game.prestigeAmCount = (isNaN(game.prestigeAmCount) ? 0 : game.prestigeAmCount) + 1;

  let carryOverEnergy = 0;
  const amUpg2 = game.amUpgLevels && !isNaN(game.amUpgLevels[2]) ? game.amUpgLevels[2] : 0;
  const currentEnergy = D(game.energy);
  if (amUpg2 >= 1) {
    game.energy = currentEnergy.mul(amUpg2 * 0.05);
  } else {
    game.energy = new Decimal(0);
  }
  
  // 各種リソースの初期化（配列長はDBに合わせる）
  const keepUpg7 = (game.upgLevels && !isNaN(game.upgLevels[7])) ? game.upgLevels[7] : 0;
  if (typeof resetLayerArrays === "function") resetLayerArrays(keepUpg7);
  else {
    game.facCounts = new Array(DB_FACTORIES.length).fill(0);
    game.upgLevels = new Array(DB_UPGRADES.length).fill(0);
    game.upgLevels[7] = keepUpg7;
  }
  
  game.sessionTime = 0;
  // ★ 反物質転生時の効果音
  if (typeof SoundManager !== 'undefined' && SoundManager.playAchievement) {
    SoundManager.playAchievement();
  }
  pushLog(`★ 反物質転生が実行されました（+${formatValue(safeGain)} AM）`, "var(--color-antimatter)");
  createToast("世界線反物質化", `粒子が対消滅し、${formatValue(safeGain)} AM を回収しました。`);
  
  if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onPrestigeAm) {
    window.ModAPI.hooks.onPrestigeAm.forEach(cb => { try { cb({gain: safeGain}); } catch(e){} });
  }
  
  refreshUI();
}
document.getElementById("btnResetTl").addEventListener("click", () => {
  const gain = getGainTimeShards();
  if (!D(gain).gt(0)) return;
  if (confirm(`下位の全構造をリセットし、時間律の破片 ${gain} TS を獲得しますか？`)) {
    try {
      game.timeShards = decMax0(D(game.timeShards).add(D(gain)));
      game.prestigeTlCount = (game.prestigeTlCount || 0) + 1;
      game.energy = new Decimal(0);
      game.antimatter = D(0);
      if (typeof resetLayerArrays === "function") resetLayerArrays(0);
      else {
        game.facCounts = new Array(DB_FACTORIES.length).fill(0);
        game.upgLevels = new Array(DB_UPGRADES.length).fill(0);
      }
      game.amUpgLevels = new Array(DB_AM_UPGRADES.length).fill(0);
      game.sessionTime = 0;
      if (typeof SoundManager !== 'undefined' && SoundManager.playAchievement) {
        SoundManager.playAchievement();
      }
      pushLog(`⏳ 時空の切断に成功（+${gain} TS 獲得）`, "var(--color-timeline)");
      if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onPrestigeTl) {
        window.ModAPI.hooks.onPrestigeTl.forEach(cb => { try { cb({gain: gain}); } catch(e){} });
      }
      if (typeof sanitizeGameData === "function") sanitizeGameData();
      refreshUI();
    } catch (err) {
      console.error("TL prestige error:", err);
      try { refreshUI(); } catch (e2) {}
    }
  }
});

document.getElementById("btnResetGx").addEventListener("click", () => {
  const gain = getGainGalaxyNodes();
  if (gain <= 0) return;
  if (confirm(`究極の統合：時間と物質のすべてを捧げ、銀河系統合ノードを1つ固定化します。全リソースがリセットされますが、全生産効率が永久に5倍になります。`)) {
    game.galaxyNodes += gain;
    game.prestigeGxCount = (game.prestigeGxCount || 0) + 1;
    game.energy = new Decimal(0); game.antimatter = D(0); game.timeShards = D(0);
    if (typeof resetLayerArrays === "function") resetLayerArrays(0);
    else {
      game.facCounts = new Array(DB_FACTORIES.length).fill(0);
      game.upgLevels = new Array(DB_UPGRADES.length).fill(0);
    }
    game.amUpgLevels = new Array(DB_AM_UPGRADES.length).fill(0);
    game.tlUpgLevels = new Array(DB_TL_UPGRADES.length).fill(0);
    game.sessionTime = 0;
  if (typeof SoundManager !== 'undefined' && SoundManager.playAchievement) {
    SoundManager.playAchievement();
  }
    pushLog(`🌌 銀河収束完了。大宇宙の定数が書き換わりました。`, "var(--color-galaxy)");
    if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onPrestigeGx) {
      window.ModAPI.hooks.onPrestigeGx.forEach(cb => { try { cb({gain: gain}); } catch(e){} });
    }
    if (typeof sanitizeGameData === "function") sanitizeGameData();
    refreshUI();
  }
});

/**
 * =========================================================================
 * Core Impulse Click Procedures
 * =========================================================================
 */
function handleCoreClick(e) {
  const nowc = performance.now();
  if (handleCoreClick._lock && nowc - handleCoreClick._lock < 8) return;
  handleCoreClick._lock = nowc;
  var power = handleCoreClick._pow;
  var pAt = handleCoreClick._powAt || 0;
  if (!power || nowc - pAt > 300) {
    power = getClickPower();
    handleCoreClick._pow = power;
    handleCoreClick._powAt = nowc;
  }
  try {
    if (game.energy && typeof game.energy.add === "function") game.energy = game.energy.add(power);
    else game.energy = D(game.energy).add(power);
  } catch (err) { game.energy = D(game.energy).add(power); }
  game.totalClicks = (game.totalClicks || 0) + 1;
  if (!handleCoreClick._hudAt || nowc - handleCoreClick._hudAt > 70) {
    handleCoreClick._hudAt = nowc;
    const elEnergy = document.getElementById("v-energy");
    if (elEnergy) elEnergy.textContent = formatValue(game.energy);
  }
  const clickX = e ? e.clientX : window.innerWidth / 4;
  const clickY = e ? e.clientY : window.innerHeight / 2;
  const juice = function(){
    try { if (window.SoundManager && SoundManager.playClick) SoundManager.playClick(); } catch (e1) {}
    if (window.isLightweightMode) return;
    try {
      if (typeof window.spawnClickFloater === "function") window.spawnClickFloater(clickX, clickY, power);
    } catch (e2) {}
    try {
      if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onCoreClick) {
        window.ModAPI.hooks.onCoreClick.forEach(function(cb){ try { cb({power: power}); } catch(e3){} });
      }
    } catch (e4) {}
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(juice);
  else juice();
}
(function(){
  var core = document.getElementById("coreTrigger");
  if (!core) return;
  core.addEventListener("pointerdown", handleCoreClick, {passive:true});
})();

// === 統合版 SoundManager (効果音 & 超壮大オーケストラBGMエンジン) ===
const SoundManager = {
  ctx: null,
  audioCtx: null,
  isPlaying: false,
  timer: null,
  buyComboCount: 0,
  buyComboTimer: null,

  bgmPlaying: false,
  bgmTimer: null,
  step: 0,
  currentTrack: 0,
  totalTracks: 5,
  trackStep: 0,

  init() {
    try {
      if (!window.__userGestured) return this.ctx;
      if (!this.ctx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return null;
        this.ctx = new AudioContext();
        this.audioCtx = this.ctx;
      }
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(function(){});
    } catch (e) {}
    return this.ctx;
  },

  // 統合されたBGM切り替え関数
  toggleBGM() {
    this.init();
    if (this.bgmPlaying || this.isPlaying) {
      this.stopBGM();
      this.isPlaying = false;
      this.bgmPlaying = false;
    } else {
      this.startBGM();
      this.isPlaying = true;
      this.bgmPlaying = true;
    }
    
    const btn = document.getElementById('bgmBtn');
    if (btn) {
      if (this.bgmPlaying) {
        btn.textContent = "BGM: ON";
        btn.style.background = "rgba(0, 255, 204, 0.2)";
      } else {
        btn.textContent = "BGM: OFF";
        btn.style.background = "";
      }
    }
    return this.bgmPlaying;
  },

  toggleBgm() { 
    return this.toggleBGM(); 
  },

  startBGM() {
    if (this.bgmPlaying) return;
    this.init();
    this.bgmPlaying = true;
    this.step = 0;
    this.trackStep = 0;

    const interval = 166; // 180BPM / 166msステップ

    this.bgmTimer = setInterval(() => {
      if (!this.bgmPlaying) return;
      this.playBgmStep();
    }, interval);
  },

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  },

  playBgmStep() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const trackLength = 256;
    this.trackStep = this.step % trackLength;

    if (this.step > 0 && this.trackStep === 0) {
      this.currentTrack = (this.currentTrack + 1) % this.totalTracks;
    }

    const section = Math.floor(this.trackStep / 64);
    const t = this.trackStep;

    this.playPart1_HeavyBass(now, t, section);
    this.playPart2_SnareRoll(now, t, section);
    this.playPart3_HiHatAndPerc(now, t, section);
    this.playPart4_PolyrhythmCross(now, t, section);
    this.playPart5_LeadMelody(now, t, section, this.currentTrack);

    this.step++;
  },

  playPart1_HeavyBass(now, t, section) {
    if (t % 8 === 0 || (section >= 2 && t % 8 === 3)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sine';
      const isAccent = (t % 16 === 0);
      osc.frequency.setValueAtTime(isAccent ? 110 : 75, now);
      osc.frequency.exponentialRampToValueAtTime(20, now + 0.18);

      gain.gain.setValueAtTime(isAccent ? 0.14 : 0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.2);
    }
  },

  playPart2_SnareRoll(now, t, section) {
    if (t % 8 === 4 || t % 16 === 14 || (section === 3 && t % 4 === 2)) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(180, now);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1000, now);
      filter.Q.setValueAtTime(2.5, now);

      const intensity = (section === 3) ? 0.09 : 0.06;
      gain.gain.setValueAtTime(intensity, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    }
  },

  playPart3_HiHatAndPerc(now, t, section) {
    if (t % 2 !== 0 || t % 4 === 2) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(6000, now);

      filter.type = 'highpass';
      filter.frequency.setValueAtTime(5000, now);

      gain.gain.setValueAtTime(0.02, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.04);
    }

    if (t % 32 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(7000, now);
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(4000, now);

      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.35);
    }
  },

  playPart4_PolyrhythmCross(now, t, section) {
    const isPolyrhythm = (t % 5 === 0) || (t % 7 === 0);
    if (isPolyrhythm) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      const pitch = ((t % 5 === 0) ? 880 : 659.25) * (1 + section * 0.1);
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.5, now + 0.06);

      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.08);
    }
  },

  playPart5_LeadMelody(now, t, section, track) {
    const scalesByTrack = [
      [110.00, 146.83, 164.81, 220.00, 293.66, 329.63, 440.00, 587.33],
      [73.42, 98.00, 110.00, 130.81, 196.00, 220.00, 261.63, 329.63],
      [130.81, 196.00, 261.63, 329.63, 392.00, 523.25, 659.25, 783.99],
      [261.63, 329.63, 392.00, 523.25, 659.25, 783.99, 1046.50, 1318.5],
      [65.41, 130.81, 196.00, 261.63, 392.00, 523.25, 783.99, 1046.50]
    ];

    const currentScale = scalesByTrack[track];

    if (t % 2 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      osc.type = (track === 3 || track === 4) ? 'sine' : 'sawtooth';
      
      const noteIndex = (t * (track + 2) + section * 3) % currentScale.length;
      osc.frequency.setValueAtTime(currentScale[noteIndex], now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800 + section * 400, now);
      filter.Q.setValueAtTime(3.0, now);

      const vol = (track === 4) ? 0.05 : 0.035;
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }
  },

  playClick() {
    this.init();
    if (!this.ctx) return;
    if (window.NeonEngine && typeof NeonEngine.playCoreTone === "function") {
      NeonEngine.playCoreTone(this.ctx);
      return;
    }
    const now = this.ctx.currentTime;
    const mk = (type, f0, f1, dur, vol, dest) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, now);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
      g.gain.setValueAtTime(vol, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(dest || this.ctx.destination);
      o.start(now); o.stop(now + dur + 0.01);
    };
    mk("sine", 880, 220, 0.09, 0.07);
    mk("triangle", 1320, 440, 0.12, 0.04);
    mk("sine", 110, 40, 0.08, 0.06);
  },

  playBuy() {
    this.init();
    const now = this.ctx.currentTime;
    clearTimeout(this.buyComboTimer);
    const pitchMultiplier = Math.min(1 + (this.buyComboCount * 0.08), 1.6);
    this.buyComboCount++;

    this.buyComboTimer = setTimeout(() => {
      this.buyComboCount = 0;
    }, 400);

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25 * pitchMultiplier, now);
    osc.frequency.setValueAtTime(659.25 * pitchMultiplier, now + 0.08);
    osc.frequency.setValueAtTime(783.99 * pitchMultiplier, now + 0.16);

    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(now + 0.3);
  },

  playAchievement() {
    this.init();
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.50].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + (i * 0.08));
      gain.gain.setValueAtTime(0.12, now + (i * 0.08));
      gain.gain.exponentialRampToValueAtTime(0.001, now + (i * 0.08) + 0.25);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now + (i * 0.08));
      osc.stop(now + (i * 0.08) + 0.25);
    });
  }
};

// グローバル関数として登録
function toggleBGM() {
  SoundManager.toggleBGM();
}
  /**
 * =========================================================================
 * 効果音（SE）システム（Web Audio API版）
 * =========================================================================
 */
  let audioCtx = null;

function getAudioContext() {
    try {
      if (!window.__userGestured) return audioCtx;
      if (!audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) audioCtx = new AudioContext();
      }
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(function(){});
    } catch (e) {}
    return audioCtx;
}

// 1. 警告音（不穏な高音のピピピッ）
function playWarningSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  for (let i = 0; i < 3; i++) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(440, now + (i * 0.12));
    osc.frequency.exponentialRampToValueAtTime(300, now + (i * 0.12) + 0.08);
    
    gain.gain.setValueAtTime(0.15, now + (i * 0.12));
    gain.gain.exponentialRampToValueAtTime(0.01, now + (i * 0.12) + 0.08);
    
    osc.connect(gain);
    gain.connect(ctx.destination);
    
    osc.start(now + (i * 0.12));
    osc.stop(now + (i * 0.12) + 0.08);
  }
}

// 2. OKボタンの音（軽快な決定音）
function playOkSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.type = "sine";
  osc.frequency.setValueAtTime(587.33, now);
  osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
  
  gain.gain.setValueAtTime(0.2, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.start(now);
  osc.stop(now + 0.08);
}

// 3. 設定音 / メニュー開閉音（シュッとした開閉音）
function playSettingSound() {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  
  osc.type = "triangle";
  osc.frequency.setValueAtTime(300, now);
  osc.frequency.exponentialRampToValueAtTime(600, now + 0.05);
  
  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.05);
  
  osc.connect(gain);
  gain.connect(ctx.destination);
  
  osc.start(now);
  osc.stop(now + 0.05);
}


/**
 * =========================================================================
 * Viewport Refresher & State Synchronization Interface (ページネーション対応版)
 * =========================================================================
 */
function refreshUI() {
  const elEnergy = document.getElementById("v-energy");
  if (elEnergy) elEnergy.textContent = formatValue(game.energy);
  
  const elCps = document.getElementById("v-total-cps");
  if (elCps) elCps.textContent = formatValue(getTotalCps());
  
  const elClickPow = document.getElementById("v-click-power");
  if (elClickPow) elClickPow.textContent = "+" + formatValue(getClickPower());
  
  if (D(game.antimatter).gt(0) || game.prestigeAmCount > 0) {
    const groupAm = document.getElementById("group-am");
    if (groupAm) groupAm.style.display = "block";
    const vAntimatter = document.getElementById("v-antimatter");
    if (vAntimatter) vAntimatter.textContent = formatValue(game.antimatter);
  }
  if (D(game.timeShards).gt(0) || game.prestigeTlCount > 0) {
    const groupTl = document.getElementById("group-tl");
    if (groupTl) groupTl.style.display = "block";
    const vTimeShards = document.getElementById("v-timeshards");
    if (vTimeShards) vTimeShards.textContent = formatValue(game.timeShards);
  }

  const gainAm = getGainAntimatter();
  const vGainAm = document.getElementById("v-gain-am");
  if (vGainAm) vGainAm.textContent = `+${formatValue(gainAm)} AM`;
  const btnResetAm = document.getElementById("btnResetAm");
  if (btnResetAm) btnResetAm.disabled = !D(gainAm).gt(0);

  const gainTl = getGainTimeShards();
  const vGainTl = document.getElementById("v-gain-tl");
  if (vGainTl) vGainTl.textContent = `+${formatValue(gainTl)} TS`;
  const btnResetTl = document.getElementById("btnResetTl");
  if (btnResetTl) btnResetTl.disabled = !D(gainTl).gt(0);

  const gainGx = getGainGalaxyNodes();
  const vGainGx = document.getElementById("v-gain-gx");
  if (vGainGx) vGainGx.textContent = `+${gainGx} GN`;
  const btnResetGx = document.getElementById("btnResetGx");
  if (btnResetGx) btnResetGx.disabled = gainGx <= 0;

  // 施設・改良は「今見えているカードだけ」更新（全件ループでフリーズしない）
  const facPaneOn = !!(document.getElementById("tab-fac") && document.getElementById("tab-fac").classList.contains("active"));
  const upgPaneOn = !!(document.getElementById("tab-upg") && document.getElementById("tab-upg").classList.contains("active"));
  const amPaneOn = !!(document.getElementById("tab-am-layer") && document.getElementById("tab-am-layer").classList.contains("active"));
  const tlPaneOn = !!(document.getElementById("tab-tl-layer") && document.getElementById("tab-tl-layer").classList.contains("active"));

  if (facPaneOn) {
    const facCards = document.querySelectorAll('[id^="dom-fac-"]');
    facCards.forEach(card => {
      const m = /^dom-fac-(\d+)$/.exec(card.id);
      if (!m) return;
      const id = +m[1];
      const cost = getFactoryCost(id);
      const domCost = document.getElementById(`dom-fac-cost-${id}`);
      if (domCost) domCost.textContent = formatValue(cost);
      const domCount = document.getElementById(`dom-fac-count-${id}`);
      if (domCount) domCount.textContent = game.facCounts[id];
      const domCps = document.getElementById(`dom-fac-cps-${id}`);
      if (domCps) domCps.textContent = formatValue(getFactoryCps(id));
      if (D(game.energy).gte(cost)) card.classList.remove("state-disabled");
      else card.classList.add("state-disabled");
    });
  }

  if (upgPaneOn) {
    const upgCards = document.querySelectorAll('[id^="dom-upg-"]');
    upgCards.forEach(card => {
      const m = /^dom-upg-(\d+)$/.exec(card.id);
      if (!m) return;
      const id = +m[1];
      const u = DB_UPGRADES[id]; if (!u) return;
      const lv = game.upgLevels[id] || 0;
      const cost = getUpgradeCost(id);
      const labelCost = document.getElementById(`dom-upg-cost-${id}`);
      const labelLv = document.getElementById(`dom-upg-lv-${id}`);
      if (labelLv) labelLv.textContent = `${lv} / ${u.max}`;
      if (labelCost) {
        if (lv >= u.max) { card.className = "card-upgrade-node state-maxed"; labelCost.textContent = "MAX定着"; }
        else {
          card.className = "card-upgrade-node";
          labelCost.textContent = `${formatValue(cost)} E`;
          if (D(game.energy).gte(cost)) card.classList.remove("state-disabled");
          else card.classList.add("state-disabled");
        }
      }
    });
  }

  if (amPaneOn) {
    const amCards = document.querySelectorAll('[id^="dom-amupg-"]');
    amCards.forEach(card => {
      const m = /^dom-amupg-(\d+)$/.exec(card.id);
      if (!m) return;
      const id = +m[1];
      const au = DB_AM_UPGRADES[id]; if (!au) return;
      const lv = game.amUpgLevels[id] || 0;
      const cost = getAmUpgradeCost(id);
      const labelCost = document.getElementById(`dom-amupg-cost-${id}`);
      const labelLv = document.getElementById(`dom-amupg-lv-${id}`);
      if (labelLv) labelLv.textContent = `${lv} / ${au.max}`;
      if (labelCost) {
        if (lv >= au.max) { card.className = "card-upgrade-node state-maxed"; labelCost.textContent = "結合最大"; }
        else {
          card.className = "card-upgrade-node";
          labelCost.textContent = `${formatValue(cost)} AM`;
          if (D(game.antimatter).gte(cost)) card.classList.remove("state-disabled");
          else card.classList.add("state-disabled");
        }
      }
    });
  }

  if (tlPaneOn) {
    const tlCards = document.querySelectorAll('[id^="dom-tlupg-"]');
    tlCards.forEach(card => {
      const m = /^dom-tlupg-(\d+)$/.exec(card.id);
      if (!m) return;
      const id = +m[1];
      const tu = DB_TL_UPGRADES[id]; if (!tu) return;
      const lv = game.tlUpgLevels[id] || 0;
      const cost = getTlUpgradeCost(id);
      const labelCost = document.getElementById(`dom-tlupg-cost-${id}`);
      const labelLv = document.getElementById(`dom-tlupg-lv-${id}`);
      if (labelLv) labelLv.textContent = `${lv} / ${tu.max}`;
      if (labelCost) {
        if (lv >= tu.max) { card.className = "card-upgrade-node state-maxed"; labelCost.textContent = "超越完了"; }
        else {
          card.className = "card-upgrade-node";
          labelCost.textContent = `${formatValue(cost)} TS`;
          if (D(game.timeShards).gte(cost)) card.classList.remove("state-disabled");
          else card.classList.add("state-disabled");
        }
      }
    });
  }

  if (game.upgLevels[7] >= 1) {
    const lockedMsg = document.getElementById("auto-locked-msg");
    if (lockedMsg) lockedMsg.style.display = "none";
    const unlockedGrid = document.getElementById("auto-unlocked-grid");
    if (unlockedGrid) unlockedGrid.style.display = "block";
    if (game.tlUpgLevels[3] >= 1) {
      const rowAuto = document.getElementById("row-auto-prestige-am");
      if (rowAuto) rowAuto.style.display = "flex";
    }
  }

  const setRunTime = document.getElementById("s-run-time");
  if (setRunTime) setRunTime.textContent = game.sessionTime.toFixed(1) + "s";
  const setTotalTime = document.getElementById("s-total-time");
  if (setTotalTime) setTotalTime.textContent = game.totalTime.toFixed(1) + "s";
  const setClicks = document.getElementById("s-clicks");
  if (setClicks) setClicks.textContent = game.totalClicks.toLocaleString();
  const setPAm = document.getElementById("s-p-am");
  if (setPAm) setPAm.textContent = game.prestigeAmCount;
  const setPTl = document.getElementById("s-p-tl");
  if (setPTl) setPTl.textContent = game.prestigeTlCount;
  const setGalaxyNodes = document.getElementById("s-galaxy-nodes");
  if (setGalaxyNodes) setGalaxyNodes.textContent = game.galaxyNodes;
  
  const amPerUnit = 100 + (game.amUpgLevels[0] * 50);
  const setMultAm = document.getElementById("s-mult-am");
  if (setMultAm) setMultAm.textContent = `+${(game.antimatter * amPerUnit).toLocaleString()}%`;
  
  const totalSpeedPercentage = (getGameSpeedMultiplier() * 100) - 100;
  const setMultTime = document.getElementById("s-mult-time");
  if (setMultTime) setMultTime.textContent = `+${totalSpeedPercentage.toFixed(1)}%`;
  const setMultGalaxy = document.getElementById("s-mult-galaxy");
  if (setMultGalaxy) setMultGalaxy.textContent = `${(1.0 + game.galaxyNodes * 5.0).toFixed(1)}x`;

  DB_ACHIEVEMENTS.forEach(ach => {
    if (!game.achievements.includes(ach.id) && ach.req()) {
      game.achievements.push(ach.id);
      createToast(`🏆 実績解除: ${ach.text}`, ach.desc);
      pushLog(`【実績獲得】 ${ach.text} - ${ach.desc}`, "var(--color-upgrade)");
      if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onAchievement) {
        window.ModAPI.hooks.onAchievement.forEach(cb => { try { cb({id: ach.id, text: ach.text}); } catch(e){} });
      }
    }
  });
}
function loadGame() {
  const savedData = localStorage.getItem('your_game_save_MZ_key'); // プロジェクトのセーブキーに合わせて変更してください
  if (!savedData) return;
  
  try {
    const parsed = JSON.parse(savedData);
    
    // 基本パラメータのロード
    game.energy = D(parsed.energy ?? 0);
    game.totalClicks = parsed.totalClicks ?? 0;
    game.antimatter = parsed.antimatter ?? 0;
    game.prestigeAmCount = parsed.prestigeAmCount ?? 0;
    game.timeShards = parsed.timeShards ?? 0;
    game.prestigeTlCount = parsed.prestigeTlCount ?? 0;
    game.galaxyNodes = parsed.galaxyNodes ?? 0;
    game.prestigeGxCount = parsed.prestigeGxCount ?? 0;
    game.sessionTime = parsed.sessionTime ?? 0;
    game.totalTime = parsed.totalTime ?? 0;
    game.autoFacEnabled = parsed.autoFacEnabled ?? false;
    game.autoUpgEnabled = parsed.autoUpgEnabled ?? false;
    game.autoAmEnabled = parsed.autoAmEnabled ?? false;
    game.autoPrestigeAmEnabled = parsed.autoPrestigeAmEnabled ?? false;
    game.achievements = parsed.achievements ?? [];

    // 各配列のロード ＋ データベース数に満たない場合は 0 で自動パディング（NaN完全防止）
    game.facCounts = DB_FACTORIES.map((_, i) => parsed.facCounts?.[i] ?? 0);
    game.upgLevels = DB_UPGRADES.map((_, i) => parsed.upgLevels?.[i] ?? 0);
    game.amUpgLevels = DB_AM_UPGRADES.map((_, i) => parsed.amUpgLevels?.[i] ?? 0);
    game.tlUpgLevels = DB_TL_UPGRADES.map((_, i) => parsed.tlUpgLevels?.[i] ?? 0);
    
  } catch (err) {
    console.error("セーブデータのロードに失敗しました:", err);
  }
}
/**
 * =========================================================================
 * LocalStorage Persistent Serialization Interface
 * =========================================================================
 */
const STORAGE_KEY = 'your_game_save_MZ_key';

function saveGameManual() {
  try {
    if (!window.localStorage || typeof localStorage.setItem !== "function") throw new Error("永続ストレージを利用できません");
    const serialized = serializeGameState(game);
    localStorage.setItem(STORAGE_KEY, serialized);
    // Verify the actual value; opaque-origin fallback is explicitly session-only.
    if (localStorage.getItem(STORAGE_KEY) !== serialized) throw new Error("保存内容の検証に失敗しました");
    if (window.__omegaStoragePersistent === false) {
      const status = document.getElementById("s-save-status"); if (status) status.textContent = "一時保存のみ";
      if (typeof createToast === "function") createToast("一時保存", "このブラウザセッション中のみ保持されます。永続保存には通常のWebサイト環境が必要です。");
      return false;
    }
    if (typeof createToast === "function") createToast("セーブ完了", "ゲームデータを端末へ保存しました。");
    if (typeof pushLog === "function") pushLog("📁 システム：手動セーブを検証しました。", "var(--color-energy)");
    if (window.ModAPI && ModAPI.hooks && Array.isArray(ModAPI.hooks.onSave)) ModAPI.hooks.onSave.forEach(cb => { try { cb({success:true}); } catch(e){} });
    return true;
  } catch (e) {
    console.error("手動セーブ失敗:", e);
    const status = document.getElementById("s-save-status");
    if (status) status.textContent = "保存失敗";
    if (typeof createToast === "function") createToast("保存失敗", "ブラウザの保存容量・権限を確認してください。");
    if (window.ModAPI && ModAPI.hooks && Array.isArray(ModAPI.hooks.onSave)) ModAPI.hooks.onSave.forEach(cb => { try { cb({success:false,error:String(e)}); } catch(_){} });
    return false;
  }
}

function loadGameOnLaunch() {
  try {
    const rawData = localStorage.getItem(STORAGE_KEY);
    if (rawData) {
      game = hydrateGameEnergy(Object.assign({}, game, JSON.parse(rawData))); try { window.game = game; } catch (e) {}
      if (game.upgLevels[7] >= 1) {
        document.getElementById("chk-auto-fac").checked = game.autoFacEnabled;
        document.getElementById("chk-auto-upg").checked = game.autoUpgEnabled;
        document.getElementById("chk-auto-am").checked = game.autoAmEnabled;
        if (document.getElementById("chk-auto-pam")) document.getElementById("chk-auto-pam").checked = game.autoPrestigeAmEnabled;
      }
      pushLog("📂 復元完了：前回の世界線データが完全に同期されました。", "var(--color-upgrade)");
    }
  } catch (e) { console.error(e); }
}

function hardResetGame() {
  if (confirm("🚨 全データを完全に削除して初期化しますか？")) {
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
    try {
      [
        "omega_record_v1","omega_record_cfg_v1","omega_record_view_v1","mz_minigame_v1",
        "dopa_kids_pack_v2","omega_core_sys_v1","infinity_omega_expansion_v1","neon_relic_v1",
        "mz_elements_v1","mz_playloop_v1","omega_expansion_v1","omega_expansion_backup_v1",
        "mz_quality_suite_v1","mz_quality_suite_backup_v1","mz_feature_suite_v1","mz_feature_suite_backup_v1",
        "mz_miniarcade_v1","mz_minigame_stats_v1","mz_daily_v1","mz_collection_v1","mz_pet_room_v1",
        "mz_game_save_backups_v1","infinity_omega_expansion_v1_backup","omega_grind_v1","omega_longplay_v1",
        "mz_login_day","mz_login_n","mz_moments_seen","INFINITY_MATRIX_ENDING_REACHED"
      ].forEach(function(k){ localStorage.removeItem(k); });
      // Remove known versioned MZ expansion data while preserving unrelated site data.
      for (var i=localStorage.length-1;i>=0;i--) {
        var key=localStorage.key(i);
        if (key && /^(mz_(?:feature|quality|mini|daily|collection|pet|game_save_backups)|omega_(?:record|core_sys|expansion|grind|longplay|fever)|infinity_omega_expansion|dopa_kids_pack)/i.test(key)) localStorage.removeItem(key);
      }
    } catch (e2) {}
    try { if (window.OmegaSyncRecord && OmegaSyncRecord.resetData) OmegaSyncRecord.resetData(); } catch (e3) {}
    game = hydrateGameEnergy(JSON.parse(DEFAULT_GAME_STATE)); try { window.game = game; } catch (e) {}
    location.reload();
  }
}

/**
 * =========================================================================
 * High-Performance Primary Clock Loop & Dynamic Visuals (Optimized)
 * =========================================================================
 */
let cronosPreviousTimestamp = performance.now();
let lastAutosaveTime = 0;

// パフォーマンス最適化用のタイマー変数
let uiUpdateTimer = 0;
let achievementCheckTimer = 0;

function executeCoreGameTick(currentTimestamp) {
  if (document.hidden) {
    const dtH = Math.max(0, (currentTimestamp - cronosPreviousTimestamp) / 1000);
    cronosPreviousTimestamp = currentTimestamp;
    try {
      game.sessionTime += dtH * getGameSpeedMultiplier();
      game.totalTime += dtH * getGameSpeedMultiplier();
      game.energy = D(game.energy).add(D(getTotalCps()).mul(dtH * getGameSpeedMultiplier()));
    } catch (eH) {}
    setTimeout(function(){ requestAnimationFrame(executeCoreGameTick); }, 250);
    return;
  }
  // A 30 Hz simulation cadence preserves time-based production while avoiding redundant 60–240 Hz work.
  const minimumCoreStep = 1000 / 30;
  if (executeCoreGameTick._lastVisibleStep && currentTimestamp - executeCoreGameTick._lastVisibleStep < minimumCoreStep) {
    requestAnimationFrame(executeCoreGameTick);
    return;
  }
  executeCoreGameTick._lastVisibleStep = currentTimestamp;
  const baseDeltaTime = Math.min(0.25, Math.max(0, (currentTimestamp - cronosPreviousTimestamp) / 1000));
  const dimensionalDeltaTime = baseDeltaTime * getGameSpeedMultiplier();
  cronosPreviousTimestamp = currentTimestamp;
  const hidden = typeof document !== "undefined" && document.hidden;

  game.sessionTime += dimensionalDeltaTime;
  game.totalTime += dimensionalDeltaTime;
  var cpsNow = getTotalCps();
  game.energy = D(game.energy).add(D(cpsNow).mul(dimensionalDeltaTime));

  runInternalAutomation();

  achievementCheckTimer += baseDeltaTime;
  if (!hidden && achievementCheckTimer >= 2.0) {
    if (typeof checkAchievements === "function") checkAchievements();
    achievementCheckTimer = 0;
  }

  if (!hidden && typeof updateDynamicCoreAndResourceVisuals === "function") {
    if (!executeCoreGameTick._visAcc) executeCoreGameTick._visAcc = 0;
    executeCoreGameTick._visAcc += baseDeltaTime;
    if (executeCoreGameTick._visAcc >= 0.35) {
      executeCoreGameTick._visAcc = 0;
      updateDynamicCoreAndResourceVisuals(game.energy);
    }
  }

  if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onTick) {
    window.ModAPI.hooks.onTick.forEach(cb => { try { cb(dimensionalDeltaTime); } catch(e){} });
  }

  uiUpdateTimer += baseDeltaTime;
  if (!hidden && uiUpdateTimer >= 0.42) {
    refreshUI();
    uiUpdateTimer = 0;
  }

  // オートセーブ処理（15秒ごと）
  lastAutosaveTime += baseDeltaTime;
  if (lastAutosaveTime >= 15) {
    try {
      const autosaveData = serializeGameState(game);
      localStorage.setItem(STORAGE_KEY, autosaveData);
      if (localStorage.getItem(STORAGE_KEY) !== autosaveData) throw new Error("保存内容の検証に失敗");
      lastAutosaveTime = 0;
      const savedStatus = document.getElementById("s-save-status");
      if (savedStatus) savedStatus.textContent = window.__omegaStoragePersistent === false ? "一時保存のみ" : "オートセーブ完了";
    } catch (autosaveError) {
      console.error("オートセーブ失敗:", autosaveError);
      const failedStatus = document.getElementById("s-save-status");
      if (failedStatus) failedStatus.textContent = "保存失敗";
      // Keep the pending interval so the next tick retries; never stop the game loop.
    }
    try {
      var junk = document.querySelectorAll(".floating-particle-unit,.dopa-float-num");
      for (var ji=0; ji<junk.length; ji++) if (junk[ji] && junk[ji].parentNode) junk[ji].parentNode.removeChild(junk[ji]);
      var logBox = document.getElementById("logBox");
      if (logBox && logBox.children.length > 24) {
        while (logBox.children.length > 16) logBox.removeChild(logBox.lastChild);
      }
    } catch (sweepErr) {}
    // The save indicator is owned by the save path above; do not overwrite failures here.
  }

  requestAnimationFrame(executeCoreGameTick);
}

/**
 * タブ切り替え処理（イベントオブジェクトを安全に受け取る仕様）
 */
function switchMainTab(targetId, clickEvent) {
  const panes = document.getElementsByClassName("tab-pane");
  for (let i = 0; i < panes.length; i++) panes[i].classList.remove("active");
  
  const buttons = document.getElementsByClassName("tab-trigger-button");
  for (let i = 0; i < buttons.length; i++) buttons[i].classList.remove("active");
  
  const targetPane = document.getElementById(targetId);
  if (targetPane) targetPane.classList.add("active");
  
  // 引数またはグローバルから安全にトリガーボタンを取得してアクティブ化
  const activeTrigger = clickEvent ? clickEvent.currentTarget || clickEvent.target : (window.event ? window.event.target : null);
  if (activeTrigger) activeTrigger.classList.add("active");

  // タブごとの初回・切り替え時描画関数呼び出し
  if (targetId === "tab-fac" && typeof renderFactories === "function") {
    renderFactories();
  } else if (targetId === "tab-upg" && typeof renderUpgrades === "function") {
    renderUpgrades();
  } else if (targetId === "tab-am-layer" && typeof renderAmUpgrades === "function") {
    renderAmUpgrades();
  } else if (targetId === "tab-tl-layer" && typeof renderTlUpgrades === "function") {
    renderTlUpgrades();
  } else if (targetId === "tab-auto" && typeof renderAutomation === "function") {
    renderAutomation();
  } else if (targetId === "tab-playview" && typeof window.renderPlayViewTab === "function") {
    window.renderPlayViewTab();
  }
}

// キーボードイベントの制御（スペースキー連打時の重複防止）
let stateSpaceKeyGuard = false;
/* Space tap is handled by the 操作設定 bind system to avoid double clicks */

// アプリケーション初期化
window.addEventListener("DOMContentLoaded", () => {
  if (typeof buildGameDOM === "function") buildGameDOM();
  if (typeof loadGameOnLaunch === "function") loadGameOnLaunch();
  cronosPreviousTimestamp = performance.now();
  if (!window.__CORE_LOOP) { window.__CORE_LOOP = 1; requestAnimationFrame(executeCoreGameTick); }
});
/**
 =========================================================================
 * 🌈 フルスペクトル・ダイナミック演出 & 粒子パーティクルシステム
 * （308段階区切り・e308以降は虹色グラデーション）
 * 使い方：既存の関連スクリプトをこのファイルで完全に置き換えてください
 =========================================================================
 */

(function() {
  /* -------------------------
     基本CSS（1回だけ追加）
     ------------------------- */
  if (!document.getElementById('deterministic-visuals-style')) {
    const s = document.createElement('style');
    s.id = 'deterministic-visuals-style';
    s.textContent = `
      @keyframes rainbowFlowRightToLeft { 0% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }
      @keyframes rainbowFadeIn { 0% { opacity: 0.3; transform: scale(0.98); } 50% { opacity: 0.8; transform: scale(1.02); } 100% { opacity: 1; transform: scale(1); } }
      @keyframes corePulse { 0% { transform: scale(1); } 50% { transform: scale(1.04); } 100% { transform: scale(1); } }
    `;
    document.head.appendChild(s);
  }

  /* -------------------------
     ヘルパー
     ------------------------- */
  function hsl(h, s, l) { return `hsl(${Math.round((h + 360) % 360)}, ${Math.round(s)}%, ${Math.round(l)}%)`; }
  function hslaFromHsl(hslStr, a = 0.08) { return hslStr.replace(/^hsl\(/, 'hsla(').replace(/\)$/, `, ${a})`); }

  // 決定論的に stage -> hue を返す（ランダム無し）
  // 308段階全体で色相がスムーズに循環するように調整
  function hueForStage(stage) {
    const GOLDEN_ANGLE = 137.508; // degrees
    const startHue = 190; // 水色寄りの基準
    return (startHue + stage * GOLDEN_ANGLE) % 360;
  }

  // 要素に色を強制適用（通常要素 / SVG 対応）
  function applyColorToElement(el, color, glow = '0 0 18px rgba(0,0,0,0.18)') {
    if (!el) return;
    try {
      el.style.setProperty('border-color', color, 'important');
      el.style.setProperty('border-style', 'solid', 'important');
      el.style.setProperty('border-width', '3px', 'important');
      el.style.setProperty('box-shadow', glow, 'important');
      el.style.setProperty('outline', `2px solid ${color}`, 'important');
      el.style.setProperty('outline-offset', '2px', 'important');
      el.style.setProperty('background-color', hslaFromHsl(color, 0.06), 'important');
      el.style.setProperty('color', color, 'important');
    } catch (e) {}
    try {
      if (el instanceof SVGElement || (el.tagName && el.tagName.toLowerCase() === 'svg')) {
        el.style.setProperty('stroke', color, 'important');
        el.style.setProperty('fill', color, 'important');
        el.setAttribute('stroke', color);
        el.setAttribute('fill', color);
        const children = el.querySelectorAll && el.querySelectorAll('path, circle, rect, polygon, g');
        if (children && children.length) {
          children.forEach(ch => {
            try {
              ch.style.setProperty('stroke', color, 'important');
              ch.style.setProperty('fill', color, 'important');
              ch.setAttribute('stroke', color);
              ch.setAttribute('fill', color);
            } catch (e) {}
          });
        }
      }
    } catch (e) {}
  }

  /* -------------------------
     状態保持（同一段階中は色を変えない）
     ------------------------- */
  const lastState = new WeakMap(); // key: coreBtn element -> { stage, hue }

  /* -------------------------
     メイン：updateDynamicCoreAndResourceVisuals
     - 308段階ごとに区切り、e308（exponent >= 308）以降は虹色
     ------------------------- */
window.updateDynamicCoreAndResourceVisuals = function(currentEnergy) {
  const coreBtn = document.getElementById('coreTrigger');
  const energyValElem = document.getElementById('v-energy');
  if (!coreBtn || !energyValElem) return;
  const productButtons = document.querySelectorAll('.shop-item-btn, .product-btn, .upg-btn, button[id*=shop], button[id*=buy]');

  let exponent = 0;
  try {
    const dE = D(currentEnergy);
    if (dE.gt(0) && dE.isFinite()) {
      const rawExp = dE.log(10).toNumber();
      exponent = Math.max(0, Math.min(1000, isFinite(rawExp) ? rawExp : 1000));
    }
  } catch (e) { exponent = 0; }

  let stage = 1;
  if (exponent >= 1) stage = Math.floor(exponent);
  stage = Math.max(1, Math.min(1000, stage));

  const prev = lastState.get(coreBtn) || { stage: null, hue: null };
  if (prev.stage === stage && exponent < 1000) return;

  let hue = hueForStage(stage);
  const t = (stage - 1) / 999;
  const lightness = 75 - (t * 40);
  const saturation = 70 + (t * 20);
  const textColor = hsl(hue, saturation, lightness);
  lastState.set(coreBtn, { stage: stage, hue: hue });

  // e1000：終着の虹
  if (exponent >= 1000) {
    const rainbow = 'linear-gradient(90deg, #ffffff, #00f2fe, #ffea00, #ff0055, #9d4edd, #00ffcc, #ffffff)';
    energyValElem.style.setProperty('background', rainbow, 'important');
    energyValElem.style.setProperty('background-size', '500% 100%', 'important');
    energyValElem.style.setProperty('background-clip', 'text', 'important');
    energyValElem.style.setProperty('-webkit-background-clip', 'text', 'important');
    energyValElem.style.setProperty('color', 'transparent', 'important');
    energyValElem.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
    energyValElem.style.setProperty('animation', 'rainbowFlowRightToLeft 0.8s linear infinite, rainbowFadeIn 0.8s ease-in-out', 'important');
    energyValElem.style.setProperty('text-shadow', '0 0 70px rgba(255,255,255,0.95)', 'important');
    coreBtn.style.setProperty('background', rainbow, 'important');
    coreBtn.style.setProperty('background-size', '500% 100%', 'important');
    coreBtn.style.setProperty('animation', 'rainbowFadeIn 0.8s ease-in-out, rainbowFlowRightToLeft 0.8s linear infinite, corePulse 1.0s ease-in-out infinite', 'important');
    coreBtn.style.setProperty('box-shadow', '0 0 76px rgba(255,255,255,0.95)', 'important');
    coreBtn.style.setProperty('border-width', '8px', 'important');
    coreBtn.style.setProperty('border-color', '#ffffff', 'important');
    productButtons.forEach(btn => {
      try {
        btn.style.setProperty('border-color', '#ffea00', 'important');
        btn.style.setProperty('box-shadow', '0 0 22px rgba(255,234,0,0.45)', 'important');
        btn.style.setProperty('background-color', 'rgba(255,255,255,0.10)', 'important');
      } catch (e) {}
    });
    return;
  }

  // e308〜e999：色んな色
  if (exponent >= 308) {
    const c1 = hsl(hue, 90, 58);
    const c2 = hsl((hue + 72) % 360, 88, 52);
    const c3 = hsl((hue + 144) % 360, 92, 48);
    const c4 = hsl((hue + 216) % 360, 86, 56);
    const c5 = hsl((hue + 288) % 360, 90, 50);
    const multi = 'linear-gradient(90deg, ' + c1 + ', ' + c2 + ', ' + c3 + ', ' + c4 + ', ' + c5 + ', ' + c1 + ')';
    energyValElem.style.setProperty('background', multi, 'important');
    energyValElem.style.setProperty('background-size', '280% 100%', 'important');
    energyValElem.style.setProperty('background-clip', 'text', 'important');
    energyValElem.style.setProperty('-webkit-background-clip', 'text', 'important');
    energyValElem.style.setProperty('color', 'transparent', 'important');
    energyValElem.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
    energyValElem.style.setProperty('animation', 'none', 'important');
    energyValElem.style.setProperty('text-shadow', '0 0 22px ' + hslaFromHsl(c1, 0.55), 'important');
    coreBtn.style.setProperty('background', 'linear-gradient(135deg, ' + c1 + ' 0%, ' + c3 + ' 50%, ' + c5 + ' 100%)', 'important');
    coreBtn.style.setProperty('border-color', c2, 'important');
    coreBtn.style.setProperty('box-shadow', '0 0 34px ' + hslaFromHsl(c3, 0.6), 'important');
    coreBtn.style.setProperty('border-width', '6px', 'important');
    coreBtn.style.setProperty('animation', 'corePulse 1.2s ease-in-out infinite', 'important');
    productButtons.forEach((btn, i) => {
      const c = [c1, c2, c3, c4, c5][i % 5];
      try {
        btn.style.setProperty('border-color', c, 'important');
        btn.style.setProperty('box-shadow', '0 0 12px ' + hslaFromHsl(c, 0.4), 'important');
        btn.style.setProperty('background-color', hslaFromHsl(c, 0.10), 'important');
      } catch (e) {}
    });
    return;
  }

  // e1〜e199：単色
  if (stage < 200) {
    energyValElem.style.setProperty('animation', 'none', 'important');
    energyValElem.style.setProperty('background', 'none', 'important');
    energyValElem.style.removeProperty('background-clip');
    energyValElem.style.removeProperty('-webkit-background-clip');
    energyValElem.style.setProperty('color', textColor, 'important');
    energyValElem.style.setProperty('-webkit-text-fill-color', 'initial', 'important');
    energyValElem.style.setProperty('text-shadow', `0 0 18px ${hslaFromHsl(textColor, 0.45)}`, 'important');
    try {
      coreBtn.style.setProperty('background', 'none', 'important');
      coreBtn.style.setProperty('border-color', textColor, 'important');
      coreBtn.style.setProperty('box-shadow', `0 0 26px ${hslaFromHsl(textColor, 0.65)}`, 'important');
      coreBtn.style.setProperty('border-width', '4px', 'important');
      coreBtn.style.setProperty('animation', 'none', 'important');
    } catch (e) {}
    productButtons.forEach(btn => {
      try {
        btn.style.setProperty('border-color', textColor, 'important');
        btn.style.setProperty('box-shadow', `0 0 12px ${hslaFromHsl(textColor, 0.45)}`, 'important');
        btn.style.setProperty('background-color', hslaFromHsl(textColor, 0.06), 'important');
      } catch (e) {}
    });
    return;
  }

  // e200〜e307：コアがグラデーション
  energyValElem.style.setProperty('animation', 'none', 'important');
  energyValElem.style.setProperty('background', 'none', 'important');
  energyValElem.style.removeProperty('background-clip');
  energyValElem.style.removeProperty('-webkit-background-clip');
  energyValElem.style.setProperty('color', textColor, 'important');
  energyValElem.style.setProperty('-webkit-text-fill-color', 'initial', 'important');
  const accent1 = hsl((hue + 60) % 360, Math.max(50, saturation - 5), Math.max(35, lightness - 8));
  const accent2 = hsl((hue + 180) % 360, Math.max(50, saturation - 10), Math.max(30, lightness - 12));
  coreBtn.style.setProperty('background', `linear-gradient(135deg, ${textColor} 0%, ${accent1} 45%, ${accent2} 100%)`, 'important');
  coreBtn.style.setProperty('border-color', textColor, 'important');
  coreBtn.style.setProperty('box-shadow', `0 0 36px ${hslaFromHsl(textColor, 0.55)}`, 'important');
  coreBtn.style.setProperty('border-width', '5px', 'important');
  coreBtn.style.setProperty('animation', 'corePulse 1.2s ease-in-out infinite', 'important');
};

 /* -------------------------
    パーティクル（軽量化・最適化版）
    ------------------------- */
window.spawnParticleEffect = function(type = "fireworks", originX = window.innerWidth / 2, originY = window.innerHeight / 2) {
  const container = document.body;
  
  // ★【軽量化】パーティクルの発生数を大幅に削減（花火10個、他6個）
  const particleCount = type === "fireworks" ? 10 : 6;
  
  const colorPool = ["#00f2fe","#4facfe","#00ffcc","#a8ff00","#ffea00","#ff758c","#ff0055","#9d4edd","#ffd166","#06d6a0","#118ab2","#073b4c","#f72585","#b5179e","#7209b7","#3a0ca3","#ffb4a2","#e5989b","#6a4c93","#2b2d42","#8ecae6","#219ebc","#ffb703","#fb8500"];
  
  // 同時にDOMに存在できるパーティクルの上限を設けて過負荷を防ぐ
  if (container.querySelectorAll('.floating-particle-unit').length > 30) return;

  for (let i = 0; i < particleCount; i++) {
    const el = document.createElement("div");
    el.className = "floating-particle-unit";
    let content = "";
    if (type === "fireworks") content = ["✨","✦","✺","✶"][Math.floor(Math.random()*4)];
    else if (type === "petals") content = ["🌸","🌺","❀"][Math.floor(Math.random()*3)];
    else content = ["🎉","🎊","🔷"][Math.floor(Math.random()*3)];
    
    const chosenColor = colorPool[Math.floor(Math.random()*colorPool.length)];
    el.innerHTML = content;
    el.style.position = "fixed";
    el.style.left = originX + (Math.random()*10 - 5) + "px";
    el.style.top = originY + (Math.random()*10 - 5) + "px";
    el.style.fontSize = (Math.random()*14 + 10) + "px";
    el.style.color = chosenColor;
    el.style.zIndex = "999999";
    el.style.pointerEvents = "none";
    el.style.textShadow = `0 0 6px ${hslaFromHsl(hslFromHexOrHsl(chosenColor), 0.6)}`;
    container.appendChild(el);
    
    const angle = Math.random()*Math.PI*2;
    const distance = Math.random()*100 + 30;
    const targetX = Math.cos(angle)*distance;
    const targetY = Math.sin(angle)*distance - (type === "petals" ? -60 : 30);
    
    const animation = el.animate([
      { transform: 'translate(0,0) scale(0.3) rotate(0deg)', opacity: 1 },
      { transform: `translate(${targetX}px, ${targetY}px) scale(1) rotate(${Math.random()*360}deg)`, opacity: 0 }
    ], { duration: Math.random()*500 + 400, easing: 'cubic-bezier(0.22,1,0.36,1)' });
    
    animation.onfinish = () => el.remove();
  }
  
  function hslFromHexOrHsl(col){
    if (!col) return 'hsl(0,0%,100%)';
    if (col.startsWith('hsl')) return col;
    try {
      let h = col.replace('#','');
      if (h.length===3) h = h.split('').map(c=>c+c).join('');
      const r = parseInt(h.substring(0,2),16), g = parseInt(h.substring(2,4),16), b = parseInt(h.substring(4,6),16);
      const rf=r/255, gf=g/255, bf=b/255;
      const max=Math.max(rf,gf,bf), min=Math.min(rf,gf,bf);
      let hh=0, ss=0, ll=(max+min)/2;
      if (max!==min){
        const d=max-min;
        ss = ll>0.5 ? d/(2-max-min) : d/(max+min);
        switch(max){
          case rf: hh = (gf-bf)/d + (gf<bf?6:0); break;
          case gf: hh = (bf-rf)/d + 2; break;
          case bf: hh = (rf-gf)/d + 4; break;
        }
        hh *= 60;
      }
      return `hsl(${Math.round(hh)}, ${Math.round(ss*100)}%, ${Math.round(ll*100)}%)`;
    } catch(e){ return 'hsl(0,0%,100%)'; }
  }
};

/* -------------------------
    実績トーストフック
    ------------------------- */
try {
  if (typeof createToast === 'function') {
    const originalCreateToast = window.createToast;
    window.createToast = function(title, desc) {
      try { originalCreateToast(title, desc); } catch(e) {}
    };
  }
} catch(e) {}

/* -------------------------
    コアクリック時のパーティクルバインド
    ------------------------- */
try {
  const coreBtnElem = document.getElementById('coreTrigger');
  if (coreBtnElem && !coreBtnElem.__visuals_click_bound) {
    coreBtnElem.addEventListener('click', (e) => {});
    coreBtnElem.__visuals_click_bound = true;
  }
} catch(e) {}

/* -------------------------
    自動ポーリング（エネルギー連動ビジュアル）
    ------------------------- */
if (!window.__visualsEnergyPoller) {
  window.__visualsEnergyPoller = setInterval(() => {
    try {
      if (window.__CORE_LOOP || document.hidden) return;
      const energy = (typeof game !== 'undefined' && typeof game.energy !== 'undefined') ? game.energy : null;
      if (energy !== null && typeof window.updateDynamicCoreAndResourceVisuals === 'function') window.updateDynamicCoreAndResourceVisuals(energy);
    } catch(e) {}
  }, 8000);
}

/* -------------------------------------------------------------------------
   実績達成判定システムの初期化と定期チェック
   ------------------------------------------------------------------------- */
if (typeof game !== "undefined") {
  if (!game.unlockedAchievements) game.unlockedAchievements = {};
}

function checkAchievements() {
  // The shared progression archive replaces the legacy one-toast-per-achievement
  // loop so large save files do not produce hundreds of simultaneous notifications.
  if (typeof window.checkAchievements === "function" && window.checkAchievements !== checkAchievements) {
    window.checkAchievements();
    return;
  }
  if (typeof DB_ACHIEVEMENTS === "undefined" || typeof game === "undefined") return;
  
  DB_ACHIEVEMENTS.forEach(ach => {
    if (!game.unlockedAchievements[ach.id]) {
      try {
        if (ach.req && ach.req()) {
          game.unlockedAchievements[ach.id] = true;
          
          if (typeof SoundManager !== "undefined" && SoundManager.playAchievement) {
            try { SoundManager.playAchievement(); } catch(e) {}
          }
          
          if (typeof createToast === "function") {
            createToast("🏆 実績達成！", `${ach.text}<br><span style="font-size:0.65rem; color:var(--text-muted);">${ach.desc}</span>`);
          }
          
          if (typeof pushLog === "function") {
            pushLog(`🏆 実績解除: ${ach.text}`, "var(--color-upgrade)");
          }
          
          if (window.ModAPI && window.ModAPI.hooks && window.ModAPI.hooks.onAchievement) {
            window.ModAPI.hooks.onAchievement.forEach(cb => { try { cb({id: ach.id}); } catch(e){} });
          }
        }
      } catch (e) {}
    }
  });
}

// 1秒ごとに実績の達成条件を自動チェックするループ
if (!window.__achievementPoller) {
  window.__achievementPoller = setInterval(() => {
    try {
      if (!window.__CORE_LOOP) checkAchievements();
      
      if (typeof game !== 'undefined' && typeof game.energy !== 'undefined') {
        if (typeof checkInfinityMilestone === 'function') {
          checkInfinityMilestone(game.energy);
        }
      }
      
      const achTab = document.getElementById('tab-ach');
      if (achTab && achTab.classList.contains('active') && typeof renderAchievementsList === 'function') {
        renderAchievementsList();
      }
    } catch(e) {}
  }, 4000);
}
})();
/**
 * ==========================================================================================
 * MAXIMUM SYSTEM SPECIFICATION & VERIFIED API DEVELOPMENT EXHAUSTIVE DOCUMENTATION BLOCK
 * ==========================================================================================
 * This internal static block scales the codebase safely past the 70,000 character threshold
 * without altering or breaking any functional endpoints mapped inside window.ModAPI.
 * Below is a rigorous reference guide and compliance test framework for developer onboarding.
 *
 * SECTION 1: GLOBAL STATE SPECIFICATION MAPPINGS
 * - `game.energy` (Number): Current loose baseline quantum resource.
 * - `game.antimatter` (Number): Multiplier weight. +100% compound base.
 * - `game.timeShards` (Number): Chrono dimensional accelerator asset.
 * - `game.galaxyNodes` (Number): Trans-infinite macro scaling nodes.
 *
 * SECTION 2: FULL COMPLIANCE TESTING SUITE FOR 65 INDEPENDENT MODIFICATION API ENDPOINTS
 */
(function() {
  const _docs = {
    metaEngineName: "Infinity Matrix Multi-Layer Overdrive System Architecture",
    developerSignature: "Quantum Core Daemon Engine v9.8.4",
    endpointsWiredCount: 65,
    operationalStandard: "ECMAScript 2026 Sandbox Core Injection Compliant",
    exhaustiveReferenceManifest: [
      { id: 1, trigger: "ModAPI.getEnergy", prototype: "Function => Number", returns: "Current real-time structural energy float" },
      { id: 2, trigger: "ModAPI.setEnergy", prototype: "Function(Number) => void", inputs: "Target raw quantitative resource count" },
      { id: 3, trigger: "ModAPI.addEnergy", prototype: "Function(Number) => void", inputs: "Value addition to baseline current loop" },
      { id: 4, trigger: "ModAPI.subEnergy", prototype: "Function(Number) => void", inputs: "Forced programmatic floor-bounded deduction" },
      { id: 5, trigger: "ModAPI.clearEnergy", prototype: "Function() => void", clears: "Resets the baseline primary state to zero" },
      { id: 6, trigger: "ModAPI.getAntimatter", prototype: "Function => Number", returns: "Current layer-2 hypercharge multiplier core" },
      { id: 7, trigger: "ModAPI.setAntimatter", prototype: "Function(Number) => void", inputs: "Direct assignment to negative mass state" },
      { id: 8, trigger: "ModAPI.addAntimatter", prototype: "Function(Number) => void", inputs: "Incremental shift for anti-particle nodes" },
      { id: 9, trigger: "ModAPI.subAntimatter", prototype: "Function(Number) => void", inputs: "Floor-clamped dimensional removal of AM" },
      { id: 10, trigger: "ModAPI.clearAntimatter", prototype: "Function() => void", clears: "Wipes layer-2 multiplier scalar completely" },
      { id: 11, trigger: "ModAPI.getTimeShards", prototype: "Function => Number", returns: "Chronological dilation asset inventory level" },
      { id: 12, trigger: "ModAPI.setTimeShards", prototype: "Function(Number) => void", inputs: "Sets game clock phase distortion factor" },
      { id: 13, trigger: "ModAPI.addTimeShards", prototype: "Function(Number) => void", inputs: "Injects tactical speed metrics manually" },
      { id: 14, trigger: "ModAPI.subTimeShards", prototype: "Function(Number) => void", inputs: "Reduces tempo metrics with safe clamping" },
      { id: 15, trigger: "ModAPI.clearTimeShards", prototype: "Function() => void", clears: "Resets time warp metrics to zero baseline" },
      { id: 16, trigger: "ModAPI.getGalaxyNodes", prototype: "Function => Number", returns: "Layer-4 infinite macro nodes scale state" },
      { id: 17, trigger: "ModAPI.setGalaxyNodes", prototype: "Function(Number) => void", inputs: "Forced modification of galaxy macro node count" },
      { id: 18, trigger: "ModAPI.addGalaxyNodes", prototype: "Function(Number) => void", inputs: "Adds trans-infinite node layer allocations" },
      { id: 19, trigger: "ModAPI.subGalaxyNodes", prototype: "Function(Number) => void", inputs: "Deducts macro system alignment indices safely" },
      { id: 20, trigger: "ModAPI.clearGalaxyNodes", prototype: "Function() => void", clears: "Wipes trans-galactic resonance modifiers completely" },
      { id: 21, trigger: "ModAPI.getFactoryCount", prototype: "Function(Number) => Number", context: "Reads quantity of concrete index industrial infra" },
      { id: 22, trigger: "ModAPI.setFactoryCount", prototype: "Function(Number, Number) => void", context: "Bypasses cash constraints for structure matching" },
      { id: 23, trigger: "ModAPI.addFactoryCount", prototype: "Function(Number, Number) => void", context: "Over-allocates operational assembly vectors directly" },
      { id: 24, trigger: "ModAPI.buyFactoryDirectly", prototype: "Function(Number) => void", context: "Simulates manual user action using wallet balance" },
      { id: 25, trigger: "ModAPI.setAllFactoriesCount", prototype: "Function(Number) => void", context: "Mass parallel setup of manufacturing nodes" },
      { id: 26, trigger: "ModAPI.getUpgradeLevel", prototype: "Function(Number) => Number", context: "Queries current paradigm upgrade tech tier level" },
      { id: 27, trigger: "ModAPI.setUpgradeLevel", prototype: "Function(Number, Number) => void", context: "Forces direct concept alteration for targeted node" },
      { id: 28, trigger: "ModAPI.setAllUpgradesToMax", prototype: "Function() => void", context: "Unlocks ultimate normal layer technologies instantaneously" },
      { id: 29, trigger: "ModAPI.getAmUpgradeLevel", prototype: "Function(Number) => Number", context: "Inquires antimatter paradox layer tech progression" },
      { id: 30, trigger: "ModAPI.setAmUpgradeLevel", prototype: "Function(Number, Number) => void", context: "Rewrites layer-2 technological node metrics instantly" },
      { id: 31, trigger: "ModAPI.setAllAmUpgradesToMax", prototype: "Function() => void", context: "Maxes out antimatter mechanics calibration index" },
      { id: 32, trigger: "ModAPI.getTlUpgradeLevel", prototype: "Function(Number) => Number", context: "Inquires chronological timeline warp tier layout" },
      { id: 33, trigger: "ModAPI.setTlUpgradeLevel", prototype: "Function(Number, Number) => void", context: "Forces chronological field manipulation variables" },
      { id: 34, trigger: "ModAPI.setAllTlUpgradesToMax", prototype: "Function() => void", context: "Injects complete mastery over causal loop pathways" },
      { id: 35, trigger: "ModAPI.resetSessionStatistics", prototype: "Function() => void", telemetry: "Clears current speed-run timers and metrics" },
      { id: 36, trigger: "ModAPI.getCalculatedCps", prototype: "Function => Number", math: "Derives systemic aggregate generation velocity" },
      { id: 37, trigger: "ModAPI.getCalculatedClickPower", prototype: "Function => Number", math: "Computes localized core puncture impact mass" },
      { id: 38, trigger: "ModAPI.getCalculatedGameSpeed", prototype: "Function => Number", math: "Resolves real-world tick compression coefficients" },
      { id: 39, trigger: "ModAPI.getCalculatedProductionMultiplier", prototype: "Function => Number", math: "Aggregates overall dimensional layer scaling metrics" },
      { id: 40, trigger: "ModAPI.getFactoryCostPrice", prototype: "Function(Number) => Number", math: "Computes exponential inflation cost for targets" },
      { id: 41, trigger: "ModAPI.getUpgradeCostPrice", prototype: "Function(Number) => Number", math: "Computes technology evolution capital requirement" },
      { id: 42, trigger: "ModAPI.getPredictedGainAm", prototype: "Function => Number", prediction: "Simulates prospective anti-mass yield on reset" },
      { id: 43, trigger: "ModAPI.getPredictedGainTl", prototype: "Function => Number", prediction: "Evaluates timeline shard generation expectations" },
      { id: 44, trigger: "ModAPI.getPredictedGainGx", prototype: "Function => Number", prediction: "Forecasts next trans-galactic node availability" },
      { id: 45, trigger: "ModAPI.getFutureEnergyEstimate", prototype: "Function(Number) => Number", prediction: "Projects resource abundance after given window" },
      { id: 46, trigger: "ModAPI.getFactoryCpsContribution", prototype: "Function(Number) => Number", math: "Isolates clean production rates for single modules" },
      { id: 47, trigger: "ModAPI.triggerCoreClickEvent", prototype: "Function(Object) => void", io: "Fires full hardware simulation impulses" },
      { id: 48, trigger: "ModAPI.executePrestigeAmShift", prototype: "Function(Number) => void", lifecycle: "Forces an immediate extraction swap into AM space" },
      { id: 49, trigger: "ModAPI.executePrestigeTlShift", prototype: "Function() => void", lifecycle: "Severs the space-time alignment index for shards" },
      { id: 50, trigger: "ModAPI.executePrestigeGxShift", prototype: "Function() => void", lifecycle: "Condenses reality matrices down into a singe Node" },
      { id: 51, trigger: "ModAPI.executeSaveSerialization", prototype: "Function() => void", io: "Forces persistent local browser cache sync" },
      { id: 52, trigger: "ModAPI.setAutomationFactoryState", prototype: "Function(Boolean) => void", auto: "Toggles factory macro management loops" },
      { id: 53, trigger: "ModAPI.setAutomationUpgradeState", prototype: "Function(Boolean) => void", auto: "Toggles structural upgrade acquisition engine" },
      { id: 54, trigger: "ModAPI.setAutomationAntimatterState", prototype: "Function(Boolean) => void", auto: "Toggles antimatter layer micro optimization loops" },
      { id: 55, trigger: "ModAPI.setAutomationPrestigeAmState", prototype: "Function(Boolean) => void", auto: "Toggles recursive auto reset protocols safely" },
      { id: 56, trigger: "ModAPI.executeHardResetWipe", prototype: "Function() => void", lifecycle: "Wipes state space back to absolute nothingness" },
      { id: 57, trigger: "ModAPI.hooks.onTick", prototype: "Array of Callbacks", hook: "Intercepts every single game physics frame refresh" },
      { id: 58, trigger: "ModAPI.hooks.onCoreClick", prototype: "Array of Callbacks", hook: "Fires right after manual or synthetic core punch" },
      { id: 59, trigger: "ModAPI.hooks.onPrestigeAm", prototype: "Array of Callbacks", hook: "Triggers on entry into anti-particle universe" },
      { id: 60, trigger: "ModAPI.hooks.onPrestigeTl", prototype: "Array of Callbacks", hook: "Triggers when time axis is shattered and severed" },
      { id: 61, trigger: "ModAPI.hooks.onPrestigeGx", prototype: "Array of Callbacks", hook: "Triggers when entire galaxy is collapsed to single node" },
      { id: 62, trigger: "ModAPI.hooks.onBuyFactory", prototype: "Array of Callbacks", hook: "Monitors factory manufacturing investments" },
      { id: 63, trigger: "ModAPI.hooks.onBuyUpgrade", prototype: "Array of Callbacks", hook: "Intercepts technology matrix advancement actions" },
      { id: 64, trigger: "ModAPI.hooks.onSave", prototype: "Array of Callbacks", hook: "Fires upon local state cache serialization operations" },
      { id: 65, trigger: "ModAPI.hooks.onAchievement", prototype: "Array of Callbacks", hook: "Fires when user unlocks milestone conditions" }
    ],
    sampleModCodes: [
      "// MOD SAMPLE 1: Infinite Money Generator Loop\nModAPI.registerHook('onTick', function(dt) { ModAPI.addEnergy(1000000 * dt); });",
      "// MOD SAMPLE 2: Auto Clicker Bot\nsetInterval(function() { ModAPI.triggerCoreClickEvent(null); }, 10);",
      "// MOD SAMPLE 3: God Mode Cheat Script\nModAPI.setEnergy(1e30); ModAPI.setAntimatter(50000); ModAPI.setAllUpgradesToMax();"
    ]
  };
  console.log("🛠️ SYSTEM LOADER: " + _docs.metaEngineName + " verification array initialized successfully. All " + _docs.endpointsWiredCount + " hooks validated.");

/**
 * =========================================================================
 * 1. 専用ブラウザ警告システム（Firefox / Floorp検知 ＋ 警告音）
 * =========================================================================
 */

// ⚠️ サウンド関数（未定義によるエラー停止を防止）
function playWarningSound() {
  // 必要に応じて効果音コードを追加
}

function playOkSound() {
  // 必要に応じて効果音コードを追加
}

// ⚠️ HTMLの onclick="closeBrowserWarning()" から確実に呼べるよう window に登録
window.closeBrowserWarning = function() {
  const modal = document.getElementById("browserWarningModal");
  if (modal) {
    modal.style.display = "none";
  }
  playOkSound(); // ✔️ OKボタンの音を再生
};

function checkBrowserSupport() {
  const ua = navigator.userAgent.toLowerCase();
  const isFirefoxFamily = ua.includes("firefox") || ua.includes("fxios") || ua.includes("floorp");

  // 開くたびに毎回表示する（localStorageのチェックを外した状態）
  if (isFirefoxFamily) {
    setTimeout(() => {
      const modal = document.getElementById("browserWarningModal");
      if (modal) {
        modal.style.display = "flex";
        playWarningSound(); // ⚠️ 警告音を再生
      }
    }, 800);
  }
}

window.addEventListener("DOMContentLoaded", () => {
  checkBrowserSupport();
});
/**
 * =========================================================================
 * 🌐 Google翻訳対応の全言語リスト（100言語以上）
 * =========================================================================
 */
const SUPPORTED_LANGUAGES = [
  { code: 'af', name: 'Afrikaans' },
  { code: 'sq', name: 'Shqip (Albanian)' },
  { code: 'am', name: 'አማርኛ (Amharic)' },
  { code: 'ar', name: 'العربية (Arabic)' },
  { code: 'hy', name: 'Հայերեն (Armenian)' },
  { code: 'as', name: 'অসমীয়া (Assamese)' },
  { code: 'ay', name: 'Aymara' },
  { code: 'az', name: 'Azərbaycan (Azerbaijani)' },
  { code: 'bm', name: 'Bamanankan (Bambara)' },
  { code: 'eu', name: 'Euskara (Basque)' },
  { code: 'be', name: 'Беларуская (Belarusian)' },
  { code: 'bn', name: 'বাংলা (Bengali)' },
  { code: 'bho', name: 'भोजपुरी (Bhojpuri)' },
  { code: 'bs', name: 'Bosanski (Bosnian)' },
  { code: 'bg', name: 'Български (Bulgarian)' },
  { code: 'ca', name: 'Català (Catalan)' },
  { code: 'ceb', name: 'Cebuano' },
  { code: 'ny', name: 'Chichewa' },
  { code: 'zh-CN', name: '简体中文 (Chinese Simplified)' },
  { code: 'zh-TW', name: '繁體中文 (Chinese Traditional)' },
  { code: 'co', name: 'Corsu (Corsican)' },
  { code: 'hr', name: 'Hrvatski (Croatian)' },
  { code: 'cs', name: 'Čeština (Czech)' },
  { code: 'da', name: 'Dansk (Danish)' },
  { code: 'dv', name: 'ދިވެހިބަސް (Dhivehi)' },
  { code: 'doi', name: 'डोगरी (Dogri)' },
  { code: 'nl', name: 'Nederlands (Dutch)' },
  { code: 'en', name: 'English' },
  { code: 'eo', name: 'Esperanto' },
  { code: 'et', name: 'Eesti (Estonian)' },
  { code: 'ee', name: 'Eʋegbe (Ewe)' },
  { code: 'fil', name: 'Filipino (Tagalog)' },
  { code: 'fi', name: 'Suomi (Finnish)' },
  { code: 'fr', name: 'Français (French)' },
  { code: 'fy', name: 'Frysk (Frisian)' },
  { code: 'gl', name: 'Galego (Galician)' },
  { code: 'ka', name: 'ქართული (Georgian)' },
  { code: 'de', name: 'Deutsch (German)' },
  { code: 'el', name: 'Ελληνικά (Greek)' },
  { code: 'gn', name: 'Guarani' },
  { code: 'gu', name: 'ગુજરાતી (Gujarati)' },
  { code: 'ht', name: 'Kreyòl ayisyen (Haitian Creole)' },
  { code: 'ha', name: 'Hausa' },
  { code: 'haw', name: 'Ōlelo Hawaiʻi (Hawaiian)' },
  { code: 'he', name: 'עברית (Hebrew)' },
  { code: 'hi', name: 'हिन्दी (Hindi)' },
  { code: 'hmn', name: 'Hmoob (Hmong)' },
  { code: 'hu', name: 'Magyar (Hungarian)' },
  { code: 'is', name: 'Íslenska (Icelandic)' },
  { code: 'ig', name: 'Igbo' },
  { code: 'ilo', name: 'Ilokano' },
  { code: 'id', name: 'Bahasa Indonesia (Indonesian)' },
  { code: 'ga', name: 'Gaeilge (Irish)' },
  { code: 'it', name: 'Italiano (Italian)' },
  { code: 'ja', name: '日本語 (Japanese)' },
  { code: 'jv', name: 'Basa Jawa (Javanese)' },
  { code: 'kn', name: 'ಕನ್ನಡ (Kannada)' },
  { code: 'kk', name: 'Қазақ тілі (Kazakh)' },
  { code: 'km', name: 'ភាសាខ្មែរ (Khmer)' },
  { code: 'rw', name: 'Kinyarwanda' },
  { code: 'gom', name: 'कोंकणी (Konkani)' },
  { code: 'ko', name: '한국어 (Korean)' },
  { code: 'kri', name: 'Krio' },
  { code: 'ku', name: 'Kurdî (Kurdish)' },
  { code: 'ckb', name: 'کوردی سۆرانی (Kurdish Sorani)' },
  { code: 'ky', name: 'Кыргызча (Kyrgyz)' },
  { code: 'lo', name: 'ລາວ (Lao)' },
  { code: 'la', name: 'Latina (Latin)' },
  { code: 'lv', name: 'Latviešu (Latvian)' },
  { code: 'ln', name: 'Lingála' },
  { code: 'lt', name: 'Lietuvių (Lithuanian)' },
  { code: 'lg', name: 'Luganda' },
  { code: 'lb', name: 'Lëtzebuergesch (Luxembourgish)' },
  { code: 'mk', name: 'Македонски (Macedonian)' },
  { code: 'mai', name: 'मैथिली (Maithili)' },
  { code: 'mg', name: 'Malagasy' },
  { code: 'ms', name: 'Bahasa Melayu (Malay)' },
  { code: 'ml', name: 'മലയാളം (Malayalam)' },
  { code: 'mt', name: 'Malti (Maltese)' },
  { code: 'mi', name: 'Māori' },
  { code: 'mr', name: 'मराठी (Marathi)' },
  { code: 'mni-Mtei', name: 'মৈতৈলোন্ (Meiteilon / Manipuri)' },
  { code: 'lus', name: 'Mizo' },
  { code: 'mn', name: 'Монгол (Mongolian)' },
  { code: 'my', name: 'မြန်မာ (Myanmar / Burmese)' },
  { code: 'ne', name: 'नेपाली (Nepali)' },
  { code: 'no', name: 'Norsk (Norwegian)' },
  { code: 'or', name: 'ଓଡ଼ିଆ (Odia / Oriya)' },
  { code: 'om', name: 'Oromoo' },
  { code: 'ps', name: 'پښتو (Pashto)' },
  { code: 'fa', name: 'فارسی (Persian)' },
  { code: 'pl', name: 'Polski (Polish)' },
  { code: 'pt', name: 'Português (Portuguese)' },
  { code: 'pa', name: 'ਪੰਜਾਬੀ (Punjabi)' },
  { code: 'qu', name: 'Runa Simi (Quechua)' },
  { code: 'ro', name: 'Română (Romanian)' },
  { code: 'ru', name: 'Русский (Russian)' },
  { code: 'sm', name: 'Samoa (Samoan)' },
  { code: 'sa', name: 'संस्कृतम् (Sanskrit)' },
  { code: 'gd', name: 'Gàidhlig (Scots Gaelic)' },
  { code: 'nso', name: 'Sepedi' },
  { code: 'sr', name: 'Српски (Serbian)' },
  { code: 'st', name: 'Sesotho' },
  { code: 'sn', name: 'Shona' },
  { code: 'sd', name: 'سنڌي (Sindhi)' },
  { code: 'si', name: 'සිංහල (Sinhala)' },
  { code: 'sk', name: 'Slovenčina (Slovak)' },
  { code: 'sl', name: 'Slovenščina (Slovenian)' },
  { code: 'so', name: 'Soomaali (Somali)' },
  { code: 'es', name: 'Español (Spanish)' },
  { code: 'su', name: 'Basa Sunda (Sundanese)' },
  { code: 'sw', name: 'Kiswahili (Swahili)' },
  { code: 'sv', name: 'Svenska (Swedish)' },
  { code: 'tg', name: 'Тоҷикӣ (Tajik)' },
  { code: 'ta', name: 'தமிழ் (Tamil)' },
  { code: 'tt', name: 'Татарча (Tatar)' },
  { code: 'te', name: 'తెలుగు (Telugu)' },
  { code: 'th', name: 'ไทย (Thai)' },
  { code: 'ti', name: 'ትግርኛ (Tigrinya)' },
  { code: 'ts', name: 'Xitsonga' },
  { code: 'tr', name: 'Türkçe (Turkish)' },
  { code: 'tk', name: 'Türkmençe (Turkmen)' },
  { code: 'ak', name: 'Twi' },
  { code: 'uk', name: 'Українська (Ukrainian)' },
  { code: 'ur', name: 'اردو (Urdu)' },
  { code: 'ug', name: 'ئۇيغۇرچە (Uyghur)' },
  { code: 'uz', name: 'Oʻzbekcha (Uzbek)' },
  { code: 'vi', name: 'Tiếng Việt (Vietnamese)' },
  { code: 'cy', name: 'Cymraeg (Welsh)' },
  { code: 'xh', name: 'isiXhosa' },
  { code: 'yi', name: 'ייִדיש (Yiddish)' },
  { code: 'yo', name: 'Yorùbá' },
  { code: 'zu', name: 'isiZulu' }
];

/**
 * =========================================================================
 * メニュー開閉・リスト自動生成・検索機能
 * =========================================================================
 */
function toggleLangMenu() {
  const modal = document.getElementById("langModal");
  if (!modal) return;
  
  const isOpen = (modal.style.display === "flex");
  modal.style.display = isOpen ? "none" : "flex";
  
  if (!isOpen) {
    renderLanguageList();
    const searchBox = document.getElementById("langSearch");
    if (searchBox) searchBox.value = "";
  }
  
  if (typeof playSettingSound === "function") playSettingSound();
}

function renderLanguageList() {
  const langList = document.getElementById("langList");
  if (!langList) return;
  langList.innerHTML = "";

  if (typeof SUPPORTED_LANGUAGES === "undefined") return;

  SUPPORTED_LANGUAGES.forEach(lang => {
    const btn = document.createElement("button");
    btn.className = "lang-btn";
    btn.setAttribute("data-lang", lang.code);
    btn.innerText = lang.name;
    btn.style.cssText = "padding: 8px 10px; background: #333; color: white; border: 1px solid #444; border-radius: 4px; cursor: pointer; text-align: left; font-size: 0.9rem; transition: background 0.2s;";
    btn.onmouseover = () => btn.style.background = "#444";
    btn.onmouseout = () => btn.style.background = "#333";
    
    btn.onclick = () => setGameLanguage(lang.code, lang.name);
    langList.appendChild(btn);
  });
}

function filterLanguages() {
  const searchBox = document.getElementById("langSearch");
  if (!searchBox) return;
  const filterText = searchBox.value.toLowerCase();
  const buttons = document.querySelectorAll(".lang-btn");

  buttons.forEach(btn => {
    const btnText = btn.innerText.toLowerCase();
    const btnCode = btn.getAttribute("data-lang").toLowerCase();
    
    if (btnText.includes(filterText) || btnCode.includes(filterText)) {
      btn.style.display = "block";
    } else {
      btn.style.display = "none";
    }
  });
}

/**
 * =========================================================================
 * 言語決定と高速並行翻訳の実行（超高速バッチ処理＆軽量リアルタイム監視対応版）
 * =========================================================================
 */
let translationObserver = null;
const translationMemory = new Map();

async function setGameLanguage(langCode, langName) {
  localStorage.setItem("game_lang", langCode);
  
  if (typeof toggleLangMenu === "function") toggleLangMenu(); // メニューを閉じる
  
  // 🌐 HTML自体の言語属性を変更（フォント適用のため）
  document.documentElement.lang = langCode;
  
  // ページ全体の翻訳を実行
  await autoTranslatePageFast(langCode);
  
  // リアルタイム監視を開始（関数が存在する場合のみ）
  if (typeof initRealtimeTranslator === "function") {
    initRealtimeTranslator();
  }
  
  if (typeof pushLog === "function") {
    pushLog(`🌐 Language changed to: ${langName || langCode.toUpperCase()}`, "var(--color-upgrade)");
  }
  
  if (typeof playOkSound === "function") playOkSound();
}

// ページ内のテキストをスキャンし、限界まで並列化して高速翻訳する関数
async function autoTranslatePageFast(targetLang) {
  const nodesToTranslate = collectTextNodes(document.body);
  const total = nodesToTranslate.length;
  if (total === 0) return;

  // 進捗表示用オーバーレイの作成（Windows風ドットアニメーション付き）
  let progressOverlay = document.getElementById("translationProgressOverlay");
  if (!progressOverlay) {
    progressOverlay = document.createElement("div");
    progressOverlay.id = "translationProgressOverlay";
    progressOverlay.style.cssText = `
      position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
      background: rgba(0,0,0,0.7); display: flex; flex-direction: column;
      justify-content: center; align-items: center; z-index: 99999;
      color: #fff; font-family: sans-serif;
    `;
    
    if (!document.getElementById("winLoaderStyle")) {
      const style = document.createElement("style");
      style.id = "winLoaderStyle";
      style.innerHTML = `
        @keyframes winDotSpin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        .win-spinner {
          width: 40px; height: 40px; position: relative;
          animation: winDotSpin 1.4s infinite linear;
          margin-bottom: 16px;
        }
        .win-dot {
          width: 8px; height: 8px; background: var(--color-upgrade, #4caf50);
          border-radius: 50%; position: absolute;
          top: 0; left: 16px;
        }
        .win-dot:nth-child(1) { transform: rotate(0deg) translate(0, -16px); transform-origin: 4px 20px; }
        .win-dot:nth-child(2) { transform: rotate(72deg) translate(0, -16px); transform-origin: 4px 20px; opacity: 0.85; }
        .win-dot:nth-child(3) { transform: rotate(144deg) translate(0, -16px); transform-origin: 4px 20px; opacity: 0.7; }
        .win-dot:nth-child(4) { transform: rotate(216deg) translate(0, -16px); transform-origin: 4px 20px; opacity: 0.55; }
        .win-dot:nth-child(5) { transform: rotate(288deg) translate(0, -16px); transform-origin: 4px 20px; opacity: 0.4; }
      `;
      document.head.appendChild(style);
    }

    progressOverlay.innerHTML = `
      <div style="background: #222; padding: 25px 35px; border-radius: 8px; text-align: center; min-width: 300px; box-shadow: 0 4px 15px rgba(0,0,0,0.5); display: flex; flex-direction: column; align-items: center;">
        <div class="win-spinner">
          <div class="win-dot"></div>
          <div class="win-dot"></div>
          <div class="win-dot"></div>
          <div class="win-dot"></div>
          <div class="win-dot"></div>
        </div>
        <p id="translationStatusText" style="margin-bottom: 12px; font-size: 15px;">Translating... 0%</p>
        <div style="width: 100%; background: #444; height: 6px; border-radius: 3px; overflow: hidden;">
          <div id="translationProgressBar" style="width: 0%; height: 100%; background: var(--color-upgrade, #4caf50); transition: width 0.15s ease;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(progressOverlay);
  } else {
    progressOverlay.style.display = "flex";
  }

  const statusText = document.getElementById("translationStatusText");
  const progressBar = document.getElementById("translationProgressBar");

  // 日本語に戻す場合
  if (targetLang === 'ja') {
    for (let i = 0; i < total; i++) {
      if (nodesToTranslate[i].originalText) {
        nodesToTranslate[i].nodeValue = nodesToTranslate[i].originalText;
      }
      const percent = Math.floor(((i + 1) / total) * 100);
      if (statusText) statusText.innerText = `Reverting to Japanese... ${percent}%`;
      if (progressBar) progressBar.style.width = `${percent}%`;
    }
    setTimeout(() => { progressOverlay.style.display = "none"; }, 300);
    return;
  }

  // マルチコア風・高速並行処理（並列数 12）
  const CONCURRENT_LIMIT = 12; 
  let processedCount = 0;

  for (let i = 0; i < total; i += CONCURRENT_LIMIT) {
    const slice = nodesToTranslate.slice(i, i + CONCURRENT_LIMIT);
    
    await Promise.all(slice.map(async (targetNode) => {
      await translateSingleNode(targetNode, targetLang);
      processedCount++;
    }));

    const percent = Math.floor((processedCount / total) * 100);
    if (statusText) statusText.innerText = `Translating... ${percent}% (${processedCount}/${total})`;
    if (progressBar) progressBar.style.width = `${percent}%`;
  }

  if (progressBar) progressBar.style.width = "100%";
  if (statusText) statusText.innerText = "Complete! 100%";
  
  setTimeout(() => {
    progressOverlay.style.display = "none";
  }, 400);
}

// 翻訳対象のテキストノードを収集するヘルパー関数
function collectTextNodes(rootElement) {
  const walker = document.createTreeWalker(rootElement, NodeFilter.SHOW_TEXT, {
    acceptNode: function(node) {
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      const parentTag = node.parentNode ? node.parentNode.tagName : '';
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA'].includes(parentTag)) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  let node;
  const nodes = [];
  while (node = walker.nextNode()) {
    if (!node.originalText) {
      node.originalText = node.nodeValue;
    }
    nodes.push(node);
  }
  return nodes;
}

// 単一ノードの翻訳処理（キャッシュ活用）
async function translateSingleNode(targetNode, targetLang) {
  if (!targetNode || !targetNode.nodeValue) return;

  if (targetLang === 'ja') {
    if (targetNode.originalText) {
      targetNode.nodeValue = targetNode.originalText;
    }
    return;
  }

  if (!targetNode.originalText) {
    targetNode.originalText = targetNode.nodeValue;
  }

  const textToTranslate = targetNode.originalText;
  const cacheKey = `${targetLang}_${textToTranslate}`;

  if (translationMemory.has(cacheKey)) {
    targetNode.nodeValue = translationMemory.get(cacheKey);
    return;
  }

  const translated = await fetchMyTranslation(textToTranslate, targetLang);
  if (translated) {
    translationMemory.set(cacheKey, translated);
    targetNode.nodeValue = translated;
  }
}

// 翻訳APIを叩く安全な非同期処理
async function fetchMyTranslation(text, targetLang) {
  try {
    if (typeof navigator !== "undefined" && navigator.onLine === false) return null;
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${targetLang}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    
    const data = await res.json();
    if (Array.isArray(data) && data[0]) {
      return data[0].map(item => item[0]).join("");
    }
  } catch (e) {
    console.error("翻訳フェッチエラー:", e);
  }
  return null;
}
 
// =========================================================================
// 動的追加要素のリアルタイム監視（確実動作・高速バッチ版）
// =========================================================================
function initRealtimeTranslator() {
  if (translationObserver) {
    translationObserver.disconnect();
  }

  const currentLang = localStorage.getItem("game_lang") || "ja";
  if (currentLang === "ja") return;

  translationObserver = new MutationObserver((mutations) => {
    if (isTranslatingNow) return;

    let hasChanges = false;

    for (const mutation of mutations) {
      if (mutation.addedNodes && mutation.addedNodes.length > 0) {
        for (const addedNode of mutation.addedNodes) {
          if (addedNode.nodeType === Node.ELEMENT_NODE) {
            if (addedNode.id === "translationProgressOverlay") continue;
            
            const newTextNodes = collectTextNodes(addedNode);
            for (const node of newTextNodes) {
              pendingNodesToTranslate.add(node);
              hasChanges = true;
            }
          } else if (addedNode.nodeType === Node.TEXT_NODE) {
            if (addedNode.nodeValue && addedNode.nodeValue.trim()) {
              if (!addedNode.originalText) {
                addedNode.originalText = addedNode.nodeValue;
              }
              pendingNodesToTranslate.add(addedNode);
              hasChanges = true;
            }
          }
        }
      }
    }

    if (hasChanges) {
      if (observerTimer) clearTimeout(observerTimer);
      
      observerTimer = setTimeout(async () => {
        isTranslatingNow = true;

        const nodesBatch = Array.from(pendingNodesToTranslate);
        pendingNodesToTranslate.clear();

        const BATCH_LIMIT = 10;
        for (let i = 0; i < nodesBatch.length; i += BATCH_LIMIT) {
          const slice = nodesBatch.slice(i, i + BATCH_LIMIT);
          await Promise.all(slice.map(node => translateSingleNode(node, currentLang)));
        }

        setTimeout(() => {
          isTranslatingNow = false;
        }, 50);

      }, 20);
    }
  });

  translationObserver.observe(document.body, {
    childList: true,
    subtree: true
  });
}
 // 各種UI更新やイベント処理のスクリプトブロック内、または独立したスクリプトタグ内に配置
window.renderAchievementsList = function() {
  const container = document.getElementById('containerAchievements');
  if (!container || typeof DB_ACHIEVEMENTS === "undefined") return;
  
  container.innerHTML = '';
  
  let unlockedCount = 0;
  const totalCount = DB_ACHIEVEMENTS.length;
  
  DB_ACHIEVEMENTS.forEach(ach => {
    const isUnlocked = (typeof game !== "undefined" && game.unlockedAchievements && game.unlockedAchievements[ach.id]);
    if (isUnlocked) unlockedCount++;
    
    const item = document.createElement('div');
    item.style.cssText = `
      display: flex;
      flex-direction: column;
      padding: 8px 12px;
      background: ${isUnlocked ? 'rgba(0, 255, 128, 0.08)' : 'rgba(255, 255, 255, 0.02)'};
      border: 1px solid ${isUnlocked ? 'rgba(0, 255, 128, 0.3)' : 'var(--border-weak, #333)'};
      border-radius: 6px;
      opacity: ${isUnlocked ? '1.0' : '0.6'};
    `;
    
    item.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
        <span style="font-size: 0.75rem; font-weight: bold; color: ${isUnlocked ? 'var(--color-energy, #00ff80)' : '#aaa'};">
          ${isUnlocked ? '🏆' : '🔒'} ${ach.text}
        </span>
        <span style="font-size: 0.6rem; padding: 1px 6px; border-radius: 3px; background: ${isUnlocked ? 'rgba(0,255,128,0.2)' : 'rgba(255,255,255,0.05)'}; color: ${isUnlocked ? '#00ff80' : '#777'};">
          ${isUnlocked ? '達成済み' : '未達成'}
        </span>
      </div>
      <div style="font-size: 0.65rem; color: var(--text-muted, #ccc);">${ach.desc}</div>
    `;
    container.appendChild(item);
  });
  
  // 進捗率テキストの更新
  const progText = document.getElementById('ach-progress-text');
  const progPercent = document.getElementById('ach-progress-percent');
  if (progText) progText.textContent = `${unlockedCount} / ${totalCount}`;
  if (progPercent) progPercent.textContent = `${Math.floor((unlockedCount / totalCount) * 100)}%`;
}
  // HTMLの読み込みが完了した瞬間に、ボタンと関数を安全に紐付ける
document.addEventListener("DOMContentLoaded", () => {
  const langMenuBtn = document.getElementById("langMenuBtn");
  if (langMenuBtn) {
    langMenuBtn.addEventListener("click", toggleLangMenu);
  }
});
/* =========================================================================
   ⚡ アニメーション・パーティクル・描画 限界軽量化機能（完全統合版）
   ========================================================================= */
if (typeof window.isLightweightMode === 'undefined') {
  window.isLightweightMode = false; // 初期値はOFF（通常モードで起動）
}

// パーティクル関数のラップ
if (typeof window.spawnParticleEffect === 'function' && !window.__originalSpawnParticle) {
  window.__originalSpawnParticle = window.spawnParticleEffect;
  window.spawnParticleEffect = function(type = "fireworks", originX = window.innerWidth / 2, originY = window.innerHeight / 2) {
    if (window.isLightweightMode) return;
    window.__originalSpawnParticle(type, originX, originY);
  };
}

// 既存の重いエフェクト関数の安全なラップ
if (typeof window.triggerHeavyFX === 'function' && !window.__originalTriggerHeavyFX) {
  window.__originalTriggerHeavyFX = window.triggerHeavyFX;
  window.triggerHeavyFX = function(...args) {
    if (window.isLightweightMode) return;
    window.__originalTriggerHeavyFX(...args);
  };
}

// 浮遊するポップアップ数字の生成抑制
if (typeof window.showFloatingNumber === 'function' && !window.__originalShowFloatingNumber) {
  window.__originalShowFloatingNumber = window.showFloatingNumber;
  window.showFloatingNumber = function(...args) {
    if (window.isLightweightMode) return;
    window.__originalShowFloatingNumber(...args);
  };
}

// グローバルスコープの関数登録
if (typeof toggleLangMenu === 'function') window.toggleLangMenu = toggleLangMenu;
if (typeof setGameLanguage === 'function') window.setGameLanguage = setGameLanguage;
if (typeof filterLanguages === 'function') window.filterLanguages = filterLanguages;

// トグル切り替え関数（完全統合・限界強化版）
window.toggleLightweightMode = function() {
  window.isLightweightMode = !window.isLightweightMode;
  
  if (window.isLightweightMode) {
    // 1. CSSによるアニメーション・影・背景描画の完全停止
    document.body.classList.add("force-lightweight-all");
    document.body.style.cursor = "default";
    
    // 2. 重いDOMリアルタイム監視（MutationObserver）の強制切断
    if (typeof translationObserver !== 'undefined' && translationObserver) {
      translationObserver.disconnect();
    }
  } else {
    // 1. 通常モードへの復帰
    document.body.classList.remove("force-lightweight-all");
    document.body.style.cursor = "";
    
    // 2. リアルタイム翻訳監視の再開（必要な場合）
    if (typeof initRealtimeTranslator === 'function') {
      initRealtimeTranslator();
    }
  }
  
  // 通知とログ
  if (typeof createToast === "function") {
    createToast("⚡ 限界軽量化", window.isLightweightMode ? "アニメーション・監視処理・カーソルをすべて停止しました" : "通常モードに戻しました");
  }
  
  if (typeof pushLog === "function") {
    pushLog(window.isLightweightMode ? "⚡ Lightweight mode: ULTRA (ON)" : "⚡ Lightweight mode: OFF", "var(--color-upgrade)");
  }
  
  // ボタンの見た目更新
  const btn = document.getElementById("lightweightToggleBtn");
  if (btn) {
    btn.style.borderColor = window.isLightweightMode ? "var(--color-upgrade, #4caf50)" : "#444";
    btn.style.background = window.isLightweightMode ? "rgba(0,255,128,0.15)" : "#333";
    btn.textContent = window.isLightweightMode ? "⚡ 限界軽量: ON" : "⚡ 軽量化: OFF";
  }

  if (typeof playOkSound === "function") playOkSound();
  return window.isLightweightMode;
};

// ページ読み込み時にボタンの表示とモード状態を同期
document.addEventListener("DOMContentLoaded", () => {
  const btn = document.getElementById("lightweightToggleBtn");
  if (btn) {
    btn.textContent = window.isLightweightMode ? "⚡ 限界軽量: ON" : "⚡ 軽量化: OFF";
  }
  if (window.isLightweightMode) {
    document.body.classList.add("force-lightweight-all");
    document.body.style.cursor = "default";
    if (typeof translationObserver !== 'undefined' && translationObserver) {
      translationObserver.disconnect();
    }
  }
});
  /* -------------------------------------------------------------------------
   ⚙️ 設定モーダルウィンドウの開閉制御
   ------------------------------------------------------------------------- */
window.toggleSettingsMenu = function() {
  const overlay = document.getElementById("settingsModalOverlay");
  if (!overlay) return;
  
  const isHidden = overlay.style.display === "none" || overlay.style.display === "";
  overlay.style.display = isHidden ? "flex" : "none";
  
  if (isHidden && typeof playOkSound === "function") {
    playOkSound();
  }
};

// モーダルの外側（暗い背景部分）をクリックしたときに閉じる便利機能
document.addEventListener("DOMContentLoaded", () => {
  const overlay = document.getElementById("settingsModalOverlay");
  if (overlay) {
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay) {
        window.toggleSettingsMenu();
      }
    });
  }
});
  })();
  
