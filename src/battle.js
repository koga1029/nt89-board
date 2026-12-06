/*! NT89 battle board v1.5.0 | ネオ東京2089 戦闘盤面 | MIT License */
(function (root) {
  'use strict';

  var VERSION = '1.5.0';
  var MAX_SIDE = 10;
  var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // 地形の記号。walk = 入るのにかかる移動力（0 は通れない）、sight = 射線（clear 通る / cover 半遮蔽 / block 遮る）、
  // high = 高所（高所から撃つと半遮蔽が効かない）、warn = 経路がここを通るときに添える注意。
  // GM は盤面 JSON の rules.terrain で、記号ごとに上書きしたり新しい記号を足したりできる
  var TERRAIN = {
    '.': { name: '床', cls: 'floor', walk: 1, sight: 'clear' },
    '#': { name: '壁', cls: 'wall', walk: 0, sight: 'block' },
    'h': { name: '半遮蔽', thing: '遮蔽物', cls: 'cover', walk: 0, sight: 'cover', icon: 'barrier-block' },
    '^': { name: '高所', cls: 'high', walk: 1, sight: 'clear', high: true, icon: 'triangle' },
    '~': { name: '危険', cls: 'hazard', walk: 1, sight: 'clear', warn: '危険地帯を通る', icon: 'alert-triangle' },
    ':': { name: '悪路', cls: 'rough', walk: 2, sight: 'clear', icon: 'dots' },
    '+': { name: '扉', cls: 'door', walk: 1, sight: 'clear', icon: 'door' }
  };

  // 地形の見た目（rules.terrain の look に書ける名前）。つながる見た目はひとかたまりに描く
  var LOOKS = { floor: '床', wall: '壁', cover: '半遮蔽', high: '高所', hazard: '危険', rough: '悪路', door: '扉' };
  var MERGE_LOOK = { wall: 1, high: 1, hazard: 1, rough: 1 };
  var SIGHT_WORDS = { clear: 'clear', cover: 'cover', block: 'block', '通る': 'clear', '半遮蔽': 'cover', '遮る': 'block', '遮られる': 'block' };

  // ネットのノードの種類。文字列のノードは「関門:外周パス」のように頭に付けて選ぶ。
  // holds = 閉じているあいだ（open が無いあいだ）その先の層へ進めない。GM は rules.kinds で上書き・追加できる
  var KINDS = {
    '関門': { icon: 'lock', openIcon: 'lock-open', color: 'neutral', holds: true },
    'データ': { icon: 'file-database', color: 'accent' },
    '制御': { icon: 'adjustments-horizontal', color: 'accent' }
  };
  var KIND_ALIAS = { gate: '関門', password: '関門', 'パス': '関門', 'パスワード': '関門', file: 'データ', data: 'データ', 'ファイル': 'データ', control: '制御', ctrl: '制御' };
  var COLORS = { accent: 1, success: 1, warning: 1, danger: 1, neutral: 1 };

  // 盤の決まり。GM は rules に同じ名前で書けば上書きできる
  var RULES = {
    cover: 'adjacent',     // 半遮蔽が効く場所。adjacent = 撃たれる側の隣だけ / line = 射線上のどこでも
    unitsCover: true,      // 射線上の人を半遮蔽にする
    highOverCover: true,   // 高所から高所でない相手を撃つと半遮蔽が効かない
    blockFoes: true,       // 敵と中立のいるマスは通り抜けられない
    iceHolds: true,        // net: 敵（ICE）のいるノードには入れるが、その先へは抜けられない
    escape: true           // net: 敵と同じノードから動くには振り切る判定が要り、動けるのは隣のノードまで
  };

  // 陣営。team が違う相手と中立は通り抜けられない
  var SIDES = {
    pc: { name: 'PC', color: 'accent', team: 'us' },
    ally: { name: '味方', color: 'success', team: 'us' },
    foe: { name: '敵', color: 'danger', team: 'them' },
    ice: { name: 'ICE', color: 'warning', team: 'them' },
    npc: { name: '中立', color: 'neutral', team: 'npc' }
  };

  // 名前を知っている状態異常にはアイコンと色を付ける。知らないものは文字だけ
  var STATUS = {
    '出血': ['droplet', 'danger'],
    '炎上': ['flame', 'danger'],
    '毒': ['skull', 'danger'],
    '感電': ['bolt', 'danger'],
    '重傷': ['first-aid-kit', 'danger'],
    'スタン': ['zzz', 'warning'],
    '気絶': ['zzz', 'warning'],
    '拘束': ['lock', 'warning'],
    '混乱': ['question-mark', 'warning'],
    '追跡': ['radar', 'warning'],
    '照準': ['crosshair', 'warning'],
    'ジャミング': ['wifi-off', 'warning'],
    '隠密': ['eye-off', 'accent'],
    '伏せ': ['arrow-down', 'accent'],
    '遮蔽': ['shield-half', 'accent'],
    '強化': ['arrow-up', 'success']
  };

  var DEFAULT_ACTS = {
    grid: ['射撃', '格闘', 'ハック', '隠れる', 'アイテム'],
    net: ['攻撃', '解除', '潜伏', 'ハック', '切断']
  };

  var CSS = [
    '.nt89{--tp:var(--text-primary,#1d1d1f);--ts:var(--text-secondary,#55565a);--tm:var(--text-muted,#8a8b90);--s1:var(--surface-1,#fff);--s2:var(--surface-2,#f3f3f1);--bgn:var(--bg-neutral,#e9e9e6);--bd:var(--border,rgba(0,0,0,.12));--bds:var(--border-strong,rgba(0,0,0,.28));--bgd:var(--bg-danger,#fdecec);--td:var(--text-danger,#b3261e);--bgs:var(--bg-success,#e7f5ea);--tsu:var(--text-success,#1f7a3a);--bgw:var(--bg-warning,#fdf4dd);--tw:var(--text-warning,#94600a);--bga:var(--bg-accent,#e8eeff);--ta:var(--text-accent,#2f5bd3);--rad:var(--radius,8px);--mono:var(--font-mono,ui-monospace,Menlo,Consolas,monospace);font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:13px;line-height:1.45;font-weight:400;color:var(--tp);display:flex;flex-direction:column;gap:10px;text-align:left;-webkit-tap-highlight-color:transparent}',
    '.nt89 *{box-sizing:border-box}',
    '.nt89 button{font:inherit;color:inherit;background:none;border:0;margin:0;padding:0;cursor:pointer;text-align:inherit}',
    '.nt89 button:focus-visible,.nt89 [role=button]:focus-visible,.nt89 summary:focus-visible{outline:2px solid var(--ta);outline-offset:2px}',
    '.nt89 .ti{line-height:1}',
    '.nt89 .c-accent{--fg:var(--ta);--bg:var(--bga)}',
    '.nt89 .c-success{--fg:var(--tsu);--bg:var(--bgs)}',
    '.nt89 .c-danger{--fg:var(--td);--bg:var(--bgd)}',
    '.nt89 .c-warning{--fg:var(--tw);--bg:var(--bgw)}',
    '.nt89 .c-neutral{--fg:var(--ts);--bg:var(--bgn)}',
    // 見出しと行動順
    '.nt89 .nt-head{display:flex;align-items:center;gap:6px;font-size:14px;font-weight:500}',
    '.nt89 .nt-head>.ti{font-size:17px;color:var(--ts)}',
    '.nt89 .nt-title{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.nt89 .nt-badge{font-size:11px;font-weight:500;padding:2px 8px;border-radius:999px;background:var(--bga);color:var(--ta);white-space:nowrap}',
    '.nt89 .nt-round{font-family:var(--mono);font-size:12px;color:var(--ts);border:1px solid var(--bd);border-radius:999px;padding:1px 8px;white-space:nowrap}',
    '.nt89 .nt-k{font-size:11px;color:var(--tm);white-space:nowrap}',
    '.nt89 .nt-order{display:flex;flex-wrap:wrap;align-items:center;gap:2px}',
    '.nt89 .nt-order>.nt-k{margin-right:6px}',
    '.nt89 .nt-oc{display:inline-flex;align-items:center;gap:6px;padding:2px;border-radius:999px;font-size:12px;white-space:nowrap}',
    '.nt89 .nt-oc.now{padding-right:10px;background:var(--bg);color:var(--fg);font-weight:500}',
    '.nt89 .nt-oc.down{opacity:.45}',
    '.nt89 .nt-sep{font-size:11px;color:var(--tm)}',
    '.nt89 .nt-dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex:none;background:var(--fg,var(--tm))}',
    // 小さなコマ（行動順・一覧・操作する人）。味方と中立は丸、敵は角の丸い四角
    '.nt89 .nt-mt{display:inline-flex;align-items:center;justify-content:center;flex:none;width:26px;height:26px;border-radius:50%;border:1.5px solid var(--fg);background:var(--bg);color:var(--fg);font-size:11px;font-weight:500;line-height:1;letter-spacing:-.05em;white-space:nowrap;overflow:hidden}',
    '.nt89 .nt-mt.them{border-radius:7px}',
    '.nt89 .nt-mt.down{border-style:dashed;opacity:.55}',
    // 盤
    '.nt89 .nt-board{background:var(--s1);border:1px solid var(--bd);border-radius:var(--rad);padding:4px}',
    '.nt89 .nt-sw{width:16px;height:16px;flex:none;border:0 solid transparent;border-radius:4px;background:var(--s2);display:inline-flex;align-items:center;justify-content:center}',
    '.nt89 .nt-gwrap{position:relative;margin:0 auto;width:100%;isolation:isolate}',
    '.nt89 .nt-grid{display:grid;gap:2px;width:100%;min-height:0}',
    '.nt89 .nt-cell{position:relative;min-width:0;min-height:0;border:0 solid transparent;border-radius:4px;background:var(--s2);display:flex;flex-wrap:wrap;align-items:center;align-content:center;justify-content:center;gap:1px;cursor:pointer}',
    '.nt89 .t-wall{background:var(--tm)}',
    '.nt89 .see{background:var(--bgn);border:1.5px solid var(--tm)}',
    '.nt89 .t-high{background:var(--bgw);border-color:var(--tw);border-width:1.5px 1.5px 4px}',
    '.nt89 .t-hazard{background:var(--bgd);border:1.5px dashed var(--td)}',
    '.nt89 .t-rough{background:var(--bgn)}',
    '.nt89 .t-floor.reach,.nt89 .t-door.reach{background:var(--bga)}',
    // つながった地形（壁・高所・危険・悪路）は右と下のすき間を埋めて、ひとかたまりに描く
    '.nt89 .mn{border-top-width:0;border-top-left-radius:0;border-top-right-radius:0}',
    '.nt89 .ms{border-bottom-width:0;border-bottom-left-radius:0;border-bottom-right-radius:0;margin-bottom:-2px}',
    '.nt89 .mw{border-left-width:0;border-top-left-radius:0;border-bottom-left-radius:0}',
    '.nt89 .me{border-right-width:0;border-top-right-radius:0;border-bottom-right-radius:0;margin-right:-2px}',
    '.nt89 .nt-cell>*{position:relative}',
    '.nt89 .nt-ti{font-size:16px;color:var(--tm)}',
    '.nt89 .nt-cell>.nt-ti.corner{position:absolute;top:2px;right:2px;font-size:11px}',
    '.nt89 .t-high .nt-ti{color:var(--tw)}',
    '.nt89 .t-wall .nt-ti{color:var(--s1)}',
    '.nt89 .t-wall.see .nt-ti{color:var(--ts)}',
    '.nt89 .t-hazard .nt-ti{color:var(--td)}',
    '.nt89 .nt-blk{width:66%;aspect-ratio:1/1;border-radius:4px;background:var(--bgn);border:1.5px solid var(--bds);border-bottom-width:4px;display:inline-flex;align-items:center;justify-content:center;color:var(--ts);font-size:13px}',
    '.nt89 .nt-cell.reach.empty::after{content:"";position:absolute;left:41%;top:41%;width:18%;height:18%;border-radius:50%;background:var(--ta);opacity:.5}',
    '@media (hover:hover){.nt89 .nt-cell:hover{outline:1.5px solid var(--bds);outline-offset:-2px}.nt89 .nt-node:hover{border-color:var(--ta)}.nt89 .nt-act:hover,.nt89 .nt-slot:hover{border-color:var(--ta)}.nt89 .nt-u:hover{background:var(--s2)}}',
    '.nt89 .nt-cell.sel{outline:2px solid var(--ta);outline-offset:-2px}',
    '.nt89 .nt-cell.tgt{outline:2px solid var(--td);outline-offset:-2px}',
    '.nt89 .nt-cell.from{outline:1.5px dashed var(--bds);outline-offset:-3px}',
    '.nt89 .nt-cell.hit{outline:2px solid var(--tw);outline-offset:-2px}',
    '.nt89 .nt-cell.hit.blk{outline-color:var(--td)}',
    '.nt89 .nt-cell>.nt-mk{z-index:3;font-size:16px;color:var(--td)}',
    // コマ。縁が HP の残り
    '.nt89 .nt-tok{position:relative;z-index:2;width:74%;aspect-ratio:1/1;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:var(--fg);font-size:11px;font-weight:500;line-height:1;letter-spacing:-.05em;white-space:nowrap}',
    '.nt89 .nt-tok.them{border-radius:26%}',
    '.nt89 .multi .nt-tok{width:46%}',
    '.nt89 .nt-ring{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible}',
    '.nt89 .nt-ring .bg{fill:var(--bg);stroke:var(--fg);stroke-opacity:.25;stroke-width:3}',
    '.nt89 .nt-ring .hp{fill:none;stroke:var(--fg);stroke-width:3}',
    '.nt89 .nt-tm{position:relative}',
    '.nt89 .nt-tok.me{outline:2px solid var(--ta);outline-offset:2px}',
    '.nt89 .nt-tok.tgt{outline:2px solid var(--td);outline-offset:2px}',
    '.nt89 .nt-tok.ghost{opacity:.7}',
    '.nt89 .nt-tok.ghost .bg{stroke-dasharray:3 3;stroke-opacity:1;stroke-width:2;fill-opacity:.6}',
    '.nt89 .nt-tok.down{opacity:.45}',
    '.nt89 .nt-tok.down .bg{stroke-dasharray:3 3}',
    // マスの隅の小さな印（左上 = 射線、右下 = 状態、左下 = 足もとの物）
    '.nt89 .nt-cell>.nt-cb{position:absolute;z-index:3;width:15px;height:15px;border-radius:50%;background:var(--s1);display:inline-flex;align-items:center;justify-content:center;font-size:11px}',
    '.nt89 .nt-cb{color:var(--fg)}',
    '.nt89 .nt-cb.tl{top:1px;left:1px}',
    '.nt89 .nt-cb.br{bottom:1px;right:1px}',
    '.nt89 .nt-cb.bl{bottom:1px;left:1px}',
    '.nt89 .los-clear{color:var(--tsu)}',
    '.nt89 .los-half{color:var(--tw)}',
    '.nt89 .los-blocked{color:var(--tm)}',
    '.nt89 .nt-item{position:relative;z-index:2;width:60%;aspect-ratio:1/1;border-radius:5px;border:1.5px solid var(--tw);background:var(--bgw);color:var(--tw);display:inline-flex;align-items:center;justify-content:center;font-size:15px}',
    '.nt89 .multi .nt-item{width:46%;font-size:12px}',
    '.nt89 .nt-item.tgt{outline:2px solid var(--td);outline-offset:1px}',
    '.nt89 .nt-over{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:1;overflow:visible}',
    '.nt89 .nt-over polyline,.nt89 .nt-over line{stroke-linecap:round;stroke-linejoin:round}',
    '.nt89 .nt-trail{stroke:var(--fg);stroke-width:2;stroke-dasharray:2 5;opacity:.75}',
    '.nt89 .nt-path{stroke:var(--ta);stroke-width:3;opacity:.7}',
    '.nt89 .nt-los{stroke-width:2}',
    '.nt89 .nt-los.clear{stroke:var(--tsu)}',
    '.nt89 .nt-los.half{stroke:var(--tw)}',
    '.nt89 .nt-los.blocked{stroke:var(--td);stroke-dasharray:5 4}',
    '.nt89 .nt-legend{display:flex;flex-wrap:wrap;align-items:center;gap:4px 12px;margin-top:6px;padding:0 4px 2px;font-size:11px;color:var(--ts)}',
    '.nt89 .nt-lg{display:inline-flex;align-items:center;gap:4px}',
    '.nt89 .nt-lg>.ti{font-size:13px}',
    '.nt89 .nt-sw .nt-ti{font-size:11px}',
    '.nt89 .nt-sw.t-high{border-width:1.5px 1.5px 3.5px}',
    '.nt89 .nt-sw.sw-cover{background:var(--bgn);border:1.5px solid var(--bds);border-bottom-width:3.5px}',
    '.nt89 .nt-sw.sw-reach{background:var(--bga)}',
    '.nt89 .nt-sw.sw-reach::after{content:"";width:6px;height:6px;border-radius:50%;background:var(--ta);opacity:.5}',
    // ネット空間
    '.nt89 .nt-net{position:relative;display:flex;flex-direction:column;max-width:460px;margin:0 auto;padding:2px}',
    '.nt89 .nt-layer{display:grid;gap:8px}',
    '.nt89 .nt-node{position:relative;border:1px solid var(--bds);background:var(--s2);border-radius:6px;padding:6px 7px;min-height:54px;min-width:0;cursor:pointer;display:flex;flex-direction:column;gap:5px}',
    '.nt89 .nt-node.ice{border-color:var(--tw);background:var(--bgw)}',
    '.nt89 .nt-node.reach{border-style:dashed;border-color:var(--ta)}',
    '.nt89 .nt-node.reach:not(.ice){background:var(--bga)}',
    '.nt89 .nt-node.sel{outline:2px solid var(--ta);outline-offset:1px}',
    '.nt89 .nt-node.tgt{outline:2px solid var(--td);outline-offset:1px}',
    '.nt89 .nt-nh{display:flex;align-items:center;gap:4px;font-size:12px;min-width:0}',
    '.nt89 .nt-nh .ti{font-size:14px;color:var(--ts)}',
    '.nt89 .nt-node.shut{border-bottom-width:4px}',
    '.nt89 .nt-node.goal:not(.ice):not(.reach){border-color:var(--tsu)}',
    '.nt89 .nt-sw.sw-node{border:1px solid var(--bds)}',
    '.nt89 .nt-sw.sw-ice{background:var(--bgw);border:1px solid var(--tw)}',
    '.nt89 .nt-sw.sw-shut{border-bottom-width:4px}',
    '.nt89 .nt-sw.sw-goal{border:1px solid var(--tsu)}',
    '.nt89 .nt-sw.sw-goal .nt-ti{color:var(--tsu)}',
    '.nt89 .nt-sw.sw-nreach{background:var(--bga);border:1px dashed var(--ta)}',
    '.nt89 .nt-lg>.c-accent,.nt89 .nt-lg>.c-success,.nt89 .nt-lg>.c-warning,.nt89 .nt-lg>.c-danger,.nt89 .nt-lg>.c-neutral{color:var(--fg)}',
    '.nt89 .nt-nh .nt-ki{color:var(--fg)}',
    '.nt89 .nt-nh .nt-goal{color:var(--tsu)}',
    '.nt89 .nt-ndv{font-size:11px;font-weight:500;color:var(--ts);border:1px solid var(--bds);border-radius:4px;padding:0 3px;line-height:1.3}',
    '.nt89 .nt-nl{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.nt89 .nt-nid{font-size:11px;color:var(--tm);font-family:var(--mono)}',
    '.nt89 .nt-toks{display:flex;flex-wrap:wrap;align-items:center;gap:5px}',
    '.nt89 .nt-toks .nt-tok{width:30px}',
    '.nt89 .nt-toks .nt-item{width:28px;font-size:14px}',
    '.nt89 .nt-toks>.nt-mk{font-size:16px;color:var(--td)}',
    '.nt89 .nt-link{display:block;width:100%;height:16px}',
    '.nt89 .nt-link line{stroke:var(--bds);stroke-width:1.5}',
    // 行動パネル
    '.nt89 .nt-panel{border:1px solid var(--bd);border-radius:var(--rad);background:var(--s1);padding:10px;display:flex;flex-direction:column;gap:8px}',
    '.nt89 .nt-top{display:flex;align-items:center;gap:8px}',
    '.nt89 .nt-actor{flex:1;min-width:0;display:flex;align-items:center;gap:8px}',
    '.nt89 .nt-an{min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:0 8px;font-weight:500}',
    '.nt89 .nt-who{flex:1;min-width:0;display:flex;flex-wrap:wrap;gap:6px}',
    '.nt89 .nt-sub{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--ts);font-weight:400}',
    '.nt89 .nt-chip{display:inline-flex;align-items:center;gap:6px;min-height:32px;padding:2px 12px 2px 2px;border-radius:999px;border:1px solid var(--bd);background:var(--s1);color:var(--tp);font-size:13px;white-space:nowrap}',
    '.nt89 .nt-chip.on{background:var(--bga);border-color:var(--ta);color:var(--ta);font-weight:500}',
    '.nt89 .nt-chip.tgt{border-color:var(--td);background:var(--bgd);color:var(--td)}',
    '.nt89 .nt-slots{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}',
    '.nt89 .nt-slot{position:relative;display:flex;flex-direction:column;justify-content:center;gap:2px;min-width:0;min-height:46px;padding:5px 8px;border:1px dashed var(--bds);border-radius:6px;background:var(--s1)}',
    '.nt89 .nt-slot.set{border-style:solid;background:var(--s2)}',
    '.nt89 .nt-slot.on{border-style:solid;border-color:var(--ta);background:var(--bga)}',
    '.nt89 .nt-slot.need{border-style:solid;border-color:var(--tw);background:var(--bgw)}',
    '.nt89 .nt-sl{display:flex;align-items:center;gap:3px;font-size:11px;color:var(--tm)}',
    '.nt89 .nt-slot.on .nt-sl,.nt89 .nt-slot.on .nt-sv.ph{color:var(--ta)}',
    '.nt89 .nt-slot.need .nt-sl,.nt89 .nt-slot.need .nt-sv.ph{color:var(--tw)}',
    '.nt89 .nt-sv{display:flex;align-items:center;gap:4px;min-width:0;padding-right:16px;font-size:13px;font-weight:500;white-space:nowrap}',
    '.nt89 .nt-sv .ti{font-size:13px;color:var(--ts)}',
    '.nt89 .nt-svt{min-width:0;overflow:hidden;text-overflow:ellipsis}',
    '.nt89 .nt-sv.ph{font-size:12px;font-weight:400;color:var(--tm)}',
    '.nt89 .nt-sc{flex:none;font-family:var(--mono);font-size:11px;font-weight:400;color:var(--ts)}',
    '.nt89 .nt-sc.over{color:var(--tw)}',
    '.nt89 .nt-x{position:absolute;top:2px;right:2px;width:24px;height:24px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;color:var(--tm);font-size:13px;cursor:pointer}',
    '.nt89 .nt-info{display:flex;flex-direction:column;gap:5px}',
    '.nt89 .nt-ir{display:flex;align-items:baseline;gap:8px}',
    '.nt89 .nt-ir>.nt-k{flex:none;width:3.4em}',
    '.nt89 .nt-iv{flex:1;min-width:0;display:flex;flex-wrap:wrap;align-items:center;gap:4px 8px;font-size:12px;color:var(--ts)}',
    '.nt89 .nt-tag{display:inline-flex;align-items:center;gap:3px;padding:2px 8px 2px 6px;border-radius:999px;background:var(--bg);color:var(--fg);font-size:12px;font-weight:500;white-space:nowrap}',
    '.nt89 .nt-tag .ti{font-size:13px}',
    '.nt89 .nt-acts{display:grid;grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:6px}',
    '.nt89 .nt-act{display:flex;align-items:center;justify-content:center;gap:5px;min-width:0;min-height:38px;padding:5px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--s1);font-size:13px}',
    '.nt89 .nt-act>span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.nt89 .nt-act .ti{font-size:16px;color:var(--ts)}',
    '.nt89 .nt-act.on{background:var(--bga);border-color:var(--ta);color:var(--ta);font-weight:500}',
    '.nt89 .nt-act.on .ti{color:var(--ta)}',
    '.nt89 .nt-pv{border-left:3px solid var(--ta);border-radius:0 6px 6px 0;background:var(--s2);padding:7px 10px;overflow-wrap:anywhere}',
    '.nt89 .nt-say{font-weight:500}',
    '.nt89 .nt-hint{font-size:12px;color:var(--tm)}',
    '.nt89 .nt-more{margin-top:3px;font-size:12px;color:var(--ts)}',
    '.nt89 .nt-more summary{display:inline-flex;align-items:center;gap:3px;cursor:pointer;list-style:none;font-size:11px;color:var(--tm)}',
    '.nt89 .nt-more summary::-webkit-details-marker{display:none}',
    '.nt89 .nt-more[open] summary .ti{transform:rotate(90deg)}',
    '.nt89 .nt-det{display:flex;flex-direction:column;gap:2px;margin-top:4px}',
    '.nt89 .nt-sent{margin-top:4px;font-size:12px;color:var(--tsu)}',
    '.nt89 .nt-send{display:flex;gap:6px}',
    '.nt89 .nt-note{flex:1;min-width:0;display:block;width:100%;font:inherit;font-size:16px;color:var(--tp);background:var(--s2);border:1px solid var(--bd);border-radius:6px;padding:6px 9px;outline:none}',
    '.nt89 .nt-note:focus{border-color:var(--ta)}',
    '.nt89 .nt-btn{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:40px;padding:6px 14px;border-radius:6px;border:1px solid var(--bd);font-size:13px;white-space:nowrap}',
    '.nt89 .nt-btn.go{background:var(--ta);border-color:var(--ta);color:var(--s1);font-weight:500;padding:6px 18px}',
    '.nt89 .nt-btn.sm{min-height:30px;padding:3px 10px;font-size:12px;color:var(--ts)}',
    '.nt89 .nt-btn:disabled{opacity:.4;cursor:default}',
    // ユニット一覧
    '.nt89 .nt-units{display:flex;flex-direction:column;border:1px solid var(--bd);border-radius:var(--rad);background:var(--s1);overflow:hidden}',
    '.nt89 .nt-u{display:grid;grid-template-columns:26px minmax(0,1fr) minmax(0,1.15fr) 4.4em;align-items:center;gap:3px 8px;width:100%;padding:5px 10px;border-top:1px solid var(--bd)}',
    '.nt89 .nt-u:first-child{border-top:0}',
    '.nt89 .nt-u.grp{border-top-color:var(--bds)}',
    '.nt89 .nt-u.now{background:var(--s2)}',
    '.nt89 .nt-u.tgt{background:var(--bgd)}',
    '.nt89 .nt-u.down{opacity:.5}',
    '.nt89 .nt-un{display:flex;align-items:center;gap:4px;min-width:0}',
    '.nt89 .nt-unn{min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '.nt89 .nt-un .ti{flex:none;font-size:12px;color:var(--ta)}',
    '.nt89 .nt-hp{display:flex;align-items:center;gap:6px;min-width:0}',
    '.nt89 .nt-bar{flex:1;min-width:30px;height:6px;border-radius:3px;background:var(--bgn);overflow:hidden}',
    '.nt89 .nt-bar>span{display:block;height:100%;border-radius:3px}',
    '.nt89 .lv-ok{background:var(--tsu)}',
    '.nt89 .lv-mid{background:var(--tw)}',
    '.nt89 .lv-low{background:var(--td)}',
    '.nt89 .nt-hpn{font-family:var(--mono);font-size:12px;color:var(--ts);white-space:nowrap}',
    '.nt89 .nt-meta{display:flex;align-items:center;justify-content:flex-end;gap:6px;font-size:11px;color:var(--tm);font-family:var(--mono);white-space:nowrap}',
    '.nt89 .nt-sts{grid-column:2/-1;display:flex;flex-wrap:wrap;gap:4px}',
    '.nt89 .nt-st{display:inline-flex;align-items:center;gap:3px;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--bg,var(--bgn));color:var(--fg,var(--ts))}',
    '.nt89 .nt-items{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
    '.nt89 .nt-items .nt-chip{min-height:30px;padding:3px 10px;font-size:12px}',
    '.nt89 .nt-items .nt-chip .ti{color:var(--tw)}',
    '.nt89 .nt-items .nt-chip.tgt .ti{color:inherit}',
    // 注意書き
    '.nt89 .nt-warn{background:var(--bgd);color:var(--td);border-radius:6px;padding:7px 9px;font-size:11px;display:flex;flex-direction:column;gap:2px}',
    '.nt89 .nt-fatal{background:var(--bgd);color:var(--td);border-radius:6px;padding:9px 11px;font-size:13px}',
    // 演出。最初に描いたとき（.intro）と、選び直した直後（.fresh）にだけ 1 回動く。ネットの線だけはゆっくり流れ続ける
    '@keyframes nt-pop{from{transform:scale(.4);opacity:0}}',
    '@keyframes nt-rise{from{transform:translateY(6px);opacity:0}}',
    '@keyframes nt-draw{from{stroke-dasharray:var(--len);stroke-dashoffset:var(--len)}to{stroke-dasharray:var(--len);stroke-dashoffset:0}}',
    '@keyframes nt-hp{from{stroke-dasharray:var(--hp0)}}',
    '@keyframes nt-lock{from{outline-offset:9px;outline-color:transparent}}',
    '@keyframes nt-float{0%{opacity:0;transform:translate(-50%,2px)}15%{opacity:1;transform:translate(-50%,-3px)}75%{opacity:1;transform:translate(-50%,-6px)}100%{opacity:0;transform:translate(-50%,-14px)}}',
    '@keyframes nt-flow{to{stroke-dashoffset:-10}}',
    '.nt89.intro .nt-board,.nt89.intro .nt-panel{animation:nt-rise .35s ease-out backwards}',
    '.nt89.intro .nt-panel{animation-delay:.1s}',
    '.nt89.intro .nt-round{animation:nt-pop .3s .25s cubic-bezier(.3,1.5,.6,1) backwards}',
    '.nt89.intro .nt-tok{animation:nt-pop .32s cubic-bezier(.3,1.5,.6,1) backwards;animation-delay:var(--d,0ms)}',
    '.nt89.intro .nt-layer,.nt89.intro .nt-link{animation:nt-rise .3s ease-out backwards;animation-delay:calc(var(--li,0) * 90ms)}',
    '.nt89 .nt-ring .hpa{animation:nt-hp .7s ease-in-out backwards;animation-delay:calc(var(--d,0ms) + .35s)}',
    '.nt89 .nt-fl{position:absolute;left:50%;top:-7px;z-index:4;font-size:12px;font-weight:500;line-height:1;letter-spacing:0;padding:2px 4px;border-radius:4px;background:var(--s1);color:var(--fg);border:1px solid var(--fg);pointer-events:none;opacity:0;animation:nt-float 1.7s ease-out backwards;animation-delay:calc(var(--d,0ms) + .35s)}',
    '.nt89 .nt-tok.ghost.fresh{animation:nt-pop .25s cubic-bezier(.3,1.5,.6,1) backwards}',
    '.nt89 .tgt.fresh{animation:nt-lock .3s ease-out backwards}',
    '.nt89 .nt-path.fresh,.nt89 .nt-los.fresh{animation:nt-draw .3s ease-out backwards}',
    '.nt89 .nt-pop{display:inline-block;animation:nt-pop .3s cubic-bezier(.3,1.5,.6,1) backwards}',
    '.nt89 .nt-link line{stroke-dasharray:4 3;animation:nt-flow 1.8s linear infinite}',
    '.nt89 .nt-runner{fill:var(--fg)}',
    // ネット風（net のときだけ）: 走査線・照準の角・ICE の乱れ・見出しのカーソル。文字の復号は decode()
    '@keyframes nt-scan{0%{top:0;opacity:0}12%{opacity:.7}88%{opacity:.7}100%{top:100%;opacity:0}}',
    '@keyframes nt-br1{from{transform:translate(-6px,-6px);opacity:0}}',
    '@keyframes nt-br2{from{transform:translate(6px,6px);opacity:0}}',
    '@keyframes nt-glitch{0%,90%,100%{transform:none;clip-path:none}91%{transform:translateX(-2px);clip-path:inset(0 0 55% 0)}93%{transform:translateX(2px);clip-path:inset(40% 0 0 0)}95%{transform:translateX(-1px);clip-path:inset(20% 0 30% 0)}96%{transform:none;clip-path:none}}',
    '@keyframes nt-blink{0%{opacity:1}50%{opacity:0}}',
    '.nt89 .nt-scan{position:absolute;left:0;right:0;top:0;height:2px;background:var(--ta);opacity:0;pointer-events:none;z-index:5;animation:nt-scan .9s .15s ease-in-out}',
    '.nt89 .nt-node.sel::before,.nt89 .nt-node.sel::after,.nt89 .nt-node.tgt::before,.nt89 .nt-node.tgt::after{content:"";position:absolute;width:9px;height:9px;border:0 solid var(--ta);pointer-events:none}',
    '.nt89 .nt-node.tgt::before,.nt89 .nt-node.tgt::after{border-color:var(--td)}',
    '.nt89 .nt-node::before{left:-6px;top:-6px;border-top-width:2px!important;border-left-width:2px!important}',
    '.nt89 .nt-node::after{right:-6px;bottom:-6px;border-bottom-width:2px!important;border-right-width:2px!important}',
    '.nt89 .nt-node.snap::before{animation:nt-br1 .28s ease-out backwards}',
    '.nt89 .nt-node.snap::after{animation:nt-br2 .28s ease-out backwards}',
    '.nt89 .nt-node.ice .nt-nl{animation:nt-glitch 5s steps(1,end) infinite;animation-delay:calc(var(--li,0) * -1.7s)}',
    '.nt89 .nt-title.net::after{content:"_";margin-left:2px;opacity:0}',
    '.nt89.intro .nt-title.net::after{animation:nt-blink .5s steps(1,end) 6}',
    '@media (prefers-reduced-motion:reduce){.nt89 *,.nt89 *::before,.nt89 *::after{animation:none!important}}'
  ].join('\n');

  // ---------------------------------------------------------------- 小道具

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function list(x) {
    if (Array.isArray(x)) return x;
    if (x == null || x === '') return [];
    return [x];
  }

  function num(x) {
    if (x == null || x === '') return null;
    var n = Number(half(String(x)));
    return isFinite(n) ? n : null;
  }

  function chars(s) {
    return Array.from ? Array.from(s) : String(s).split('');
  }

  // 全角の英数字を半角に（GM が「Ｃ４」と書いても通るように）
  function half(s) {
    return String(s).replace(/[Ａ-Ｚａ-ｚ０-９／]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    });
  }

  function coord(x, y) {
    return LETTERS.charAt(x) + (y + 1);
  }

  function parseCoord(s, m) {
    var r = /^([A-Za-z])\s*(\d{1,2})$/.exec(half(s == null ? '' : s).trim());
    if (!r) return null;
    var x = LETTERS.indexOf(r[1].toUpperCase());
    var y = Number(r[2]) - 1;
    if (x < 0 || y < 0 || x >= m.w || y >= m.h) return null;
    return { x: x, y: y, key: coord(x, y) };
  }

  function parseHp(v, name, W) {
    if (v == null || v === '') return null;
    if (Array.isArray(v)) v = v.join('/');
    var r = /^(-?\d+)\s*(?:\/\s*(\d+))?$/.exec(half(v).trim());
    if (!r) {
      W.push(name + ' の hp "' + v + '" が読めません（"18/25" の形で書きます）');
      return null;
    }
    return { cur: Number(r[1]), max: r[2] != null ? Number(r[2]) : null };
  }

  // コマに出す字。「チンピラA」→「チA」、「ドローン」→「ド」
  function autoMark(name) {
    var cs = chars(name);
    if (cs.length <= 2) return name;
    var last = half(cs[cs.length - 1]);
    var prev = half(cs[cs.length - 2]);
    if (/^[A-Z0-9]$/.test(last) && !/^[A-Za-z]$/.test(prev)) return cs[0] + last;
    return cs[0];
  }

  // ---------------------------------------------------------------- 読み込み

  function normalize(d) {
    var W = [];
    var m = { warn: W, units: [], byName: {} };
    if (d.mode != null && d.mode !== 'grid' && d.mode !== 'net') {
      W.push('mode は "grid" か "net" です（"' + d.mode + '" は grid として描きました）');
    }
    m.mode = d.mode === 'net' ? 'net' : 'grid';
    m.title = d.title != null ? String(d.title) : (m.mode === 'net' ? 'ネット空間' : '戦闘');
    m.round = d.round != null && d.round !== '' ? String(d.round) : null;
    readRules(d, m);
    if (m.mode === 'grid') readMap(d, m);
    else readNet(d, m);
    readUnits(d, m);
    readItems(d, m);
    readOrder(d, m);
    m.acts = list(d.acts).map(String);
    if (!m.acts.length) m.acts = DEFAULT_ACTS[m.mode].concat(m.items.length ? ['拾う'] : []);
    return m;
  }

  // GM の決まり（rules）。書かなかったところは既定のまま
  function readRules(d, m) {
    var W = m.warn;
    var r = d.rules;
    var isObj = function (x) { return x && typeof x === 'object' && !Array.isArray(x); };
    m.rules = {};
    m.terrain = {};
    m.kinds = {};
    m.status = {};
    Object.keys(RULES).forEach(function (k) { m.rules[k] = RULES[k]; });
    Object.keys(TERRAIN).forEach(function (c) { m.terrain[c] = copy(TERRAIN[c]); });
    Object.keys(KINDS).forEach(function (k) { m.kinds[k] = copy(KINDS[k]); m.kinds[k].name = k; });
    Object.keys(STATUS).forEach(function (k) { m.status[k] = STATUS[k]; });
    if (r == null) return;
    if (!isObj(r)) { W.push('rules はオブジェクト（{...}）で書きます'); return; }
    Object.keys(r).forEach(function (k) {
      var v = r[k];
      if (k === 'terrain' || k === 'kinds' || k === 'status') {
        if (!isObj(v)) { W.push('rules.' + k + ' はオブジェクト（{...}）で書きます'); return; }
        Object.keys(v).forEach(function (name) {
          if (k === 'terrain') readTerrainRule(m, name, v[name]);
          else if (k === 'kinds') readKindRule(m, name, v[name]);
          else readStatusRule(m, name, v[name]);
        });
      } else if (k === 'cover') {
        if (v === 'adjacent' || v === 'line') m.rules.cover = v;
        else W.push('rules.cover は "adjacent"（撃たれる側の隣だけ）か "line"（射線上のどこでも）です');
      } else if (RULES.hasOwnProperty(k)) {
        if (typeof v === 'boolean') m.rules[k] = v;
        else W.push('rules.' + k + ' は true か false です');
      } else if (k.charAt(0) !== '_') {
        W.push('rules の「' + k + '」は知らない決まりです（読み飛ばしました）');
      }
    });
  }

  function copy(o) {
    var c = {};
    Object.keys(o).forEach(function (k) { c[k] = o[k]; });
    return c;
  }

  function readTerrainRule(m, c, v) {
    var W = m.warn;
    if (chars(c).length !== 1) { W.push('rules.terrain の記号は 1 文字です（"' + c + '"）'); return; }
    if (!v || typeof v !== 'object') { W.push('rules.terrain["' + c + '"] はオブジェクトで書きます'); return; }
    var base = m.terrain[c];
    var t = base ? copy(base) : { name: c, cls: 'floor', walk: 1, sight: 'clear' };
    if (v.look != null) {
      if (LOOKS[v.look]) {
        t.cls = v.look;
        if (!base) {
          // 新しい記号は、見た目の元になった地形の性質を引き継ぐ（書いた項目で上書き）
          var proto = null;
          Object.keys(TERRAIN).forEach(function (k) { if (!proto && TERRAIN[k].cls === v.look) proto = TERRAIN[k]; });
          if (proto) { t = copy(proto); t.name = c; }
        }
      } else {
        W.push('rules.terrain["' + c + '"].look は ' + Object.keys(LOOKS).join(' / ') + ' のどれかです');
      }
    }
    if (v.name != null) { t.name = String(v.name); delete t.thing; }
    if (v.icon !== undefined) t.icon = v.icon ? String(v.icon) : null;
    if (v.walk != null) {
      var w = Number(v.walk);
      if (isFinite(w) && w >= 0) t.walk = Math.floor(w);
      else W.push('rules.terrain["' + c + '"].walk は 0 以上の数です（0 は通れない）');
    }
    if (v.sight != null) {
      if (SIGHT_WORDS[v.sight]) t.sight = SIGHT_WORDS[v.sight];
      else W.push('rules.terrain["' + c + '"].sight は "通る" "半遮蔽" "遮る" のどれかです');
    }
    if (v.high != null) t.high = !!v.high;
    if (v.warn !== undefined) t.warn = v.warn ? String(v.warn) : null;
    m.terrain[c] = t;
  }

  function kindKey(m, s) {
    if (s == null) return null;
    s = String(s).trim();
    if (m.kinds[s]) return s;
    var a = KIND_ALIAS[s] || KIND_ALIAS[s.toLowerCase()];
    return a && m.kinds[a] ? a : null;
  }

  function readKindRule(m, name, v) {
    var W = m.warn;
    if (!v || typeof v !== 'object') { W.push('rules.kinds["' + name + '"] はオブジェクトで書きます'); return; }
    var key = kindKey(m, name) || String(name);
    var k = m.kinds[key] ? copy(m.kinds[key]) : { name: key, icon: 'server', color: 'neutral' };
    if (v.icon != null) k.icon = String(v.icon);
    if (v.openIcon != null) k.openIcon = String(v.openIcon);
    if (v.color != null) {
      if (COLORS[v.color]) k.color = v.color;
      else W.push('rules.kinds["' + name + '"].color は accent / success / warning / danger / neutral のどれかです');
    }
    if (v.holds != null) k.holds = !!v.holds;
    m.kinds[key] = k;
  }

  function readStatusRule(m, name, v) {
    var icon = null;
    var color = 'warning';
    if (Array.isArray(v)) { icon = v[0]; color = v[1] || color; }
    else if (v && typeof v === 'object') { icon = v.icon; color = v.color || color; }
    else if (typeof v === 'string') icon = v;
    if (!COLORS[color]) {
      m.warn.push('rules.status["' + name + '"] の色は accent / success / warning / danger / neutral のどれかです');
      color = 'warning';
    }
    m.status[name] = icon ? [String(icon), color] : null;
  }

  function readMap(d, m) {
    var W = m.warn;
    var rows = list(d.map).map(function (r) { return String(r); });
    if (!rows.length) {
      W.push('map がありません。8×6 の床として描きました');
      rows = ['........', '........', '........', '........', '........', '........'];
    }
    var w = 0;
    rows.forEach(function (r) { w = Math.max(w, r.length); });
    w = Math.min(w, LETTERS.length);
    if (w > MAX_SIDE || rows.length > MAX_SIDE) {
      W.push('盤は 10×10 までを想定しています（いまは ' + w + '×' + rows.length + '）。マスが小さくなります');
    }
    var unknown = {};
    m.cells = rows.map(function (r, y) {
      if (r.length !== w) W.push((y + 1) + '行目の長さが ' + r.length + ' 文字です（ほかは ' + w + '）。足りない分は床にしました');
      var out = [];
      for (var x = 0; x < w; x++) {
        var c = r.charAt(x) || '.';
        if (!m.terrain[c]) { unknown[c] = true; c = '.'; }
        out.push(c);
      }
      return out;
    });
    Object.keys(unknown).forEach(function (c) {
      W.push('知らない地形記号 "' + c + '" は床として描きました');
    });
    m.w = w;
    m.h = rows.length;
  }

  function readNet(d, m) {
    var layers = list(d.net);
    if (!layers.length) {
      m.warn.push('net がありません。「入口」だけを描きました');
      layers = ['入口'];
    }
    m.nodes = [];
    m.nodeById = {};
    m.layers = layers.map(function (L, li) {
      var names = Array.isArray(L) ? L : [L];
      return names.map(function (raw, ni) {
        var node = readNode(m, raw);
        node.id = String(li + 1) + (names.length > 1 ? 'abcdefghij'.charAt(ni) : '');
        node.layer = li;
        m.nodes.push(node);
        m.nodeById[node.id] = node;
        return node;
      });
    });
    list(d.goal).forEach(function (g) {
      var n = findNode(m, g);
      if (n) n.goal = true;
      else m.warn.push('goal の「' + g + '」は net にありません');
    });
  }

  // ノード 1 つ。"名前" / "関門:名前"（頭に種類）/ {"name","kind","dv","open","goal","holds","note"}
  function readNode(m, raw) {
    var n = { name: '', raw: '', kind: null, dv: null, open: false, goal: false, holds: null, note: '' };
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      n.name = String(raw.name != null ? raw.name : '');
      n.raw = n.name;
      if (raw.kind != null && raw.kind !== '') {
        n.kind = kindKey(m, raw.kind);
        if (!n.kind) m.warn.push('ノード「' + n.name + '」の kind「' + raw.kind + '」は知らない種類です（rules.kinds で足せます）');
      }
      if (raw.dv != null && raw.dv !== '') n.dv = String(raw.dv);
      n.open = !!raw.open;
      n.goal = !!raw.goal;
      if (raw.holds != null) n.holds = !!raw.holds;
      if (raw.note != null) n.note = String(raw.note);
    } else {
      var s = String(raw);
      n.raw = s;
      n.name = s;
      var mt = /^([^:：]+)\s*[:：]\s*(.+)$/.exec(s);
      if (mt) {
        var k = kindKey(m, mt[1]);
        if (k) { n.kind = k; n.name = mt[2]; }
        // 1.2 までの「ICE:番犬」。いまは ICE のコマがいるかどうかで色が付くので、頭の ICE: は外すだけ
        else if (/^ice$/i.test(mt[1].trim())) n.name = mt[2];
      }
    }
    if (!n.name) n.name = '？';
    n.label = n.name;
    if (n.holds == null) n.holds = !!(n.kind && m.kinds[n.kind].holds);
    return n;
  }

  // 閉じていて、その先の層へ進めないノード
  function shut(n) {
    return n.holds && !n.open;
  }

  function findNode(m, at) {
    if (at == null) return null;
    var s = half(at).trim();
    var low = s.toLowerCase();
    if (m.nodeById[low]) return m.nodeById[low];
    for (var i = 0; i < m.nodes.length; i++) {
      var n = m.nodes[i];
      if (n.name === s || n.raw === s) return n;
    }
    return null;
  }

  function readUnits(d, m) {
    var W = m.warn;
    list(d.units).forEach(function (r, i) {
      if (!r || typeof r !== 'object' || Array.isArray(r)) {
        W.push('units の ' + (i + 1) + ' 番目が {…} の形ではありません');
        return;
      }
      var name = r.name != null && r.name !== '' ? String(r.name) : '';
      if (!name) {
        name = '？' + (i + 1);
        W.push('units の ' + (i + 1) + ' 番目に name がありません');
      }
      if (m.byName[name]) W.push('名前「' + name + '」が重複しています（行動順と対象は最初の 1 体を指します）');
      var side = String(r.side == null ? '' : r.side).toLowerCase();
      if (!SIDES[side]) {
        W.push(name + ' の side "' + (r.side == null ? '' : r.side) + '" は pc / ally / foe / npc / ice のどれかです（中立として描きました）');
        side = 'npc';
      }
      var u = {
        i: m.units.length,
        name: name,
        side: side,
        color: SIDES[side].color,
        team: SIDES[side].team,
        you: r.you === true,
        hp: parseHp(r.hp, name, W),
        armor: num(r.armor),
        move: num(r.move),
        dmg: num(r.dmg) > 0 ? num(r.dmg) : null,   // このターンに受けたダメージ（演出だけ。hp は減らしたあとの値を書く）
        heal: num(r.heal) > 0 ? num(r.heal) : null, // このターンに回復した量（同上）
        status: list(r.status).map(String),
        acts: r.acts ? list(r.acts).map(String) : null,
        mark: r.mark != null && r.mark !== '' ? chars(String(r.mark)).slice(0, 2).join('') : autoMark(name),
        place: null,
        pos: null
      };
      u.down = !!(u.hp && u.hp.cur <= 0);
      var pl = placeOf(m, r.at, name);
      u.pos = pl.pos;
      u.place = pl.place;
      if (u.pos && !m.terrain[m.cells[u.pos.y][u.pos.x]].walk) W.push(name + ' が通れないマス（' + u.place + '）にいます');
      // 前のターンの移動の跡。"F2"（出発点だけ。道は最短で引く）か ["F2","F3","E3"]（通った順）
      if (m.mode === 'grid' && u.pos && r.from != null && r.from !== '') {
        var pts = list(r.from).map(function (s) { return parseCoord(s, m); });
        if (pts.some(function (p) { return !p; })) W.push(name + ' の from "' + list(r.from).join(', ') + '" が盤の上にありません');
        else u.from = pts;
      }
      m.units.push(u);
      if (!m.byName[name]) m.byName[name] = u;
    });
  }

  function placeOf(m, at, name) {
    var raw = at == null ? '' : at;
    if (m.mode === 'grid') {
      var p = parseCoord(at, m);
      if (p) return { pos: p, place: p.key };
      m.warn.push(name + ' の at "' + raw + '" が盤の上にありません（A1〜' + coord(m.w - 1, m.h - 1) + '）');
    } else {
      var n = findNode(m, at);
      if (n) return { pos: null, place: n.id };
      m.warn.push(name + ' の at "' + raw + '" に当たるノードがありません（1, 2, 3a のように書きます）');
    }
    return { pos: null, place: null };
  }

  // 床に落ちている物。通れて、射線も遮らない。タップすると対象になる
  function readItems(d, m) {
    m.items = [];
    list(d.items).forEach(function (r, i) {
      if (!r || typeof r !== 'object' || Array.isArray(r)) {
        m.warn.push('items の ' + (i + 1) + ' 番目が {…} の形ではありません');
        return;
      }
      var name = r.name != null && r.name !== '' ? String(r.name) : 'アイテム';
      var pl = placeOf(m, r.at, name);
      m.items.push({
        i: m.items.length,
        name: name,
        icon: r.icon ? String(r.icon).replace(/^ti-/, '') : 'package',
        pos: pl.pos,
        place: pl.place
      });
    });
  }

  function readOrder(d, m) {
    var o = d.order;
    if (typeof o === 'string') o = o.split(/\s*[>＞,、]\s*/);
    m.order = list(o).map(String).filter(function (s) { return s !== ''; });
    m.order.forEach(function (n) {
      if (!m.byName[n]) m.warn.push('行動順の「' + n + '」は units にいません');
    });
    m.now = d.now != null && d.now !== '' ? String(d.now) : (m.order[0] || null);
    if (m.now && !m.byName[m.now]) m.warn.push('now の「' + m.now + '」は units にいません');
  }

  // ---------------------------------------------------------------- 移動できる範囲

  function blocks(m, o, u) {
    if (o.down || !m.rules.blockFoes) return false;
    return o.team === 'npc' || o.team !== u.team;
  }

  // net で行く手をふさぐ相手（敵の陣営で、倒れていない人）
  function hostileTo(o, u) {
    return !o.down && o !== u && o.team !== 'npc' && o.team !== u.team;
  }

  // start から各マスへの道のり（上下左右）。cost は「移動力 × 1000 + 危険地帯を踏んだ数」なので、
  // 同じ移動力で行けるなら危険地帯を避ける道を選ぶ。u を渡すと、通り抜けられない人を避ける
  function walk(m, u, start) {
    var occ = {};
    if (u) m.units.forEach(function (o) { if (o !== u && o.pos && !o.down) occ[o.place] = o; });
    var n = m.w * m.h;
    var cost = [];
    var prev = [];
    var done = [];
    cost[start.y * m.w + start.x] = 0;
    var steps = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (;;) {
      var b = -1;
      for (var i = 0; i < n; i++) {
        if (cost[i] != null && !done[i] && (b < 0 || cost[i] < cost[b])) b = i;
      }
      if (b < 0) break;
      done[b] = true;
      var bx = b % m.w;
      var by = (b - bx) / m.w;
      for (var s = 0; s < 4; s++) {
        var x = bx + steps[s][0];
        var y = by + steps[s][1];
        if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue;
        var ch = m.cells[y][x];
        var t = m.terrain[ch];
        if (!t.walk) continue;
        var o = occ[coord(x, y)];
        if (o && blocks(m, o, u)) continue;
        var j = y * m.w + x;
        var c = cost[b] + t.walk * 1000 + (t.warn ? 1 : 0);
        if (cost[j] == null || c < cost[j]) {
          cost[j] = c;
          prev[j] = b;
        }
      }
    }
    return { cost: cost, prev: prev, w: m.w };
  }

  // walk() の結果から goal までの道（出発点を含む）。たどり着けなければ null
  function pathTo(wk, goal) {
    var j = goal.y * wk.w + goal.x;
    if (wk.cost[j] == null) return null;
    var out = [];
    while (j != null) {
      out.unshift({ x: j % wk.w, y: Math.floor(j / wk.w) });
      j = wk.prev[j];
    }
    return out;
  }

  function reachGrid(m, u, wk) {
    if (u.move == null || !u.pos) return null;
    var taken = {};
    m.units.forEach(function (o) { if (o !== u && o.pos && !o.down) taken[o.place] = true; });
    var dist = {};
    for (var j = 0; j < wk.cost.length; j++) {
      if (wk.cost[j] == null) continue;
      var steps = Math.floor(wk.cost[j] / 1000);
      var k = coord(j % m.w, Math.floor(j / m.w));
      if (steps > 0 && steps <= u.move && !taken[k]) dist[k] = steps;
    }
    return dist;
  }

  // ノードごとの、u の行く手をふさぐ相手
  function hostilesByNode(m, u) {
    var h = {};
    m.units.forEach(function (o) {
      if (o.place && hostileTo(o, u)) (h[o.place] = h[o.place] || []).push(o);
    });
    return h;
  }

  // 隣の層のノード。閉じたノード（関門）からは奥の層へ進めない（open がいつ付くかは GM が決める）
  function netNext(m, n, free) {
    var out = [];
    [n.layer - 1, n.layer + 1].forEach(function (li) {
      if (!free && li > n.layer && shut(n)) return;
      (m.layers[li] || []).forEach(function (x) { out.push(x); });
    });
    return out;
  }

  function reachNet(m, u) {
    if (u.move == null || !u.place || !m.nodeById[u.place]) return null;
    var R = m.rules;
    var hostile = hostilesByNode(m, u);
    var max = u.move;
    if (R.escape && hostile[u.place]) max = Math.min(max, 1); // 振り切れるのは隣のノードまで
    var dist = {};
    dist[u.place] = 0;
    var q = [u.place];
    while (q.length) {
      var id = q.shift();
      if (id !== u.place && R.iceHolds && hostile[id]) continue; // 敵のいるノードには入れるが、その先へは抜けられない
      netNext(m, m.nodeById[id], false).forEach(function (n) {
        if (dist[n.id] == null && dist[id] + 1 <= max) {
          dist[n.id] = dist[id] + 1;
          q.push(n.id);
        }
      });
    }
    delete dist[u.place];
    return dist;
  }

  // from から to までのノードの並び（決まりを無視した最短）。行けなければ null
  function netRoute(m, from, to) {
    var prev = {};
    prev[from] = from;
    var q = [from];
    while (q.length) {
      var id = q.shift();
      if (id === to) break;
      netNext(m, m.nodeById[id], true).forEach(function (n) {
        if (prev[n.id] == null) { prev[n.id] = id; q.push(n.id); }
      });
    }
    if (prev[to] == null) return null;
    var out = [m.nodeById[to]];
    for (var k = to; k !== from; k = prev[k]) out.unshift(m.nodeById[prev[k]]);
    return out;
  }

  // ノードの説明（「関門・難易度15・閉じている・ゴール」）。何も無ければ空
  function nodeFacts(m, n) {
    var out = [];
    if (n.kind) out.push(n.kind);
    if (n.dv) out.push('難易度' + n.dv);
    if (n.holds) out.push(n.open ? '開いている' : '閉じている');
    if (n.goal) out.push('ゴール');
    if (n.note) out.push(n.note);
    return out;
  }

  // ---------------------------------------------------------------- 射線

  var SIGHT_NAME = { clear: '通る', half: '半遮蔽', blocked: '遮られる' };

  // 2 マスの中心を結ぶ線が中を通るマス（両端は除く）と、ちょうど角を通る点
  function lineCells(a, b) {
    var ax = a.x + 0.5, ay = a.y + 0.5;
    var dx = b.x - a.x, dy = b.y - a.y;
    var x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x);
    var y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y);
    var cells = [];
    var corners = [];
    var x, y;
    for (y = y0; y <= y1; y++) {
      for (x = x0; x <= x1; x++) {
        if ((x === a.x && y === a.y) || (x === b.x && y === b.y)) continue;
        // 線分をマスの四角で切り取り、長さが残れば中を通っている（角に触れるだけなら 0）
        var t0 = 0, t1 = 1, ok = true;
        var pq = [[-dx, ax - x], [dx, x + 1 - ax], [-dy, ay - y], [dy, y + 1 - ay]];
        for (var i = 0; i < 4 && ok; i++) {
          var p = pq[i][0], q = pq[i][1];
          if (p === 0) { if (q < 0) ok = false; continue; }
          var r = q / p;
          if (p < 0) { if (r > t0) t0 = r; } else if (r < t1) t1 = r;
        }
        if (ok && t1 - t0 > 1e-9) cells.push({ x: x, y: y });
      }
    }
    // 格子点を通るか（整数で判定するため座標を 2 倍にする）
    var Ax = 2 * a.x + 1, Ay = 2 * a.y + 1, Dx = 2 * dx, Dy = 2 * dy;
    for (y = y0 + 1; y <= y1; y++) {
      for (x = x0 + 1; x <= x1; x++) {
        if (Dx * (2 * y - Ay) - Dy * (2 * x - Ax) !== 0) continue;
        // 線が通る対角とは逆の 2 マスが、角の両脇
        corners.push(dx * dy > 0 ? [{ x: x, y: y - 1 }, { x: x - 1, y: y }] : [{ x: x - 1, y: y - 1 }, { x: x, y: y }]);
      }
    }
    return { cells: cells, corners: corners };
  }

  // from から to への射線。others は射線上で半遮蔽になりうる人（撃つ側と撃たれる側は除く）
  function sight(m, from, to, others) {
    var res = { kind: 'clear', why: [], hits: [], dist: Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)) };
    var ln = lineCells(from, to);
    var i, c;
    for (i = 0; i < ln.cells.length; i++) {
      c = ln.cells[i];
      if (m.terrain[m.cells[c.y][c.x]].sight === 'block') {
        res.kind = 'blocked';
        res.why = [coord(c.x, c.y) + 'の' + m.terrain[m.cells[c.y][c.x]].name];
        res.hits = [coord(c.x, c.y)];
        return res;
      }
    }
    for (i = 0; i < ln.corners.length; i++) {
      var k = ln.corners[i];
      var t0 = m.terrain[m.cells[k[0].y][k[0].x]];
      var t1 = m.terrain[m.cells[k[1].y][k[1].x]];
      if (t0.sight === 'block' && t1.sight === 'block') {
        res.kind = 'blocked';
        res.hits = [coord(k[0].x, k[0].y), coord(k[1].x, k[1].y)];
        res.why = [res.hits.join('と') + 'の' + (t0.name === t1.name ? t0.name : t0.name + '・' + t1.name) + 'の角'];
        return res;
      }
    }
    // 高所から高所でない相手を撃つと、半遮蔽は効かない（rules.highOverCover）
    var R = m.rules;
    var overCover = R.highOverCover && m.terrain[m.cells[from.y][from.x]].high && !m.terrain[m.cells[to.y][to.x]].high;
    ln.cells.forEach(function (c) {
      var key = coord(c.x, c.y);
      var near = R.cover === 'line' || (Math.abs(c.x - to.x) <= 1 && Math.abs(c.y - to.y) <= 1);
      if (m.terrain[m.cells[c.y][c.x]].sight === 'cover' && !overCover && near) {
        var tc = m.terrain[m.cells[c.y][c.x]];
        res.why.push(key + 'の' + (tc.thing || tc.name));
        res.hits.push(key);
      }
      if (R.unitsCover) others.forEach(function (o) {
        if (o.pos.x === c.x && o.pos.y === c.y) {
          res.why.push(o.name + 'が射線上');
          res.hits.push(key);
        }
      });
    });
    if (res.why.length) res.kind = 'half';
    return res;
  }

  function sightText(s, withWhy) {
    var w = withWhy && s.why.length ? '（' + s.why.join('、') + '）' : '';
    return SIGHT_NAME[s.kind] + w + (s.kind === 'blocked' ? '' : '・距離' + s.dist);
  }

  function infoBox(rows) {
    if (!rows.length) return '';
    return '<div class="nt-info">' + rows.map(function (r) {
      return '<div class="nt-ir"><span class="nt-k">' + r[0] + '</span><span class="nt-iv">' + r[1] + '</span></div>';
    }).join('') + '</div>';
  }

  // 地形の見た目のクラス。射線の通る壁（鉄格子など）は明るく描いて、ふつうの壁と分ける
  function terrClass(t) {
    return 't-' + t.cls + (t.cls === 'wall' && t.sight !== 'block' ? ' see' : '');
  }

  function nodeIcon(m, n) {
    var k = n.kind ? m.kinds[n.kind] : null;
    if (k) return n.holds && n.open && k.openIcon ? k.openIcon : k.icon;
    return n.layer === 0 ? 'door-enter' : 'server';
  }

  function names(us) {
    return us.map(function (o) { return o.name; }).join('・');
  }

  // ---------------------------------------------------------------- 画面

  // 経路が通る地形の注意（危険地帯など。出発点は数えない）
  function pathWarns(m, path) {
    var out = [];
    path.slice(1).forEach(function (p) {
      var w = m.terrain[m.cells[p.y][p.x]].warn;
      if (w && out.indexOf(w) < 0) out.push(w);
    });
    return out;
  }

  // 射線の印。盤の敵のコマの左上と、行動パネルに出す
  var LOS_ICON = { clear: 'eye', half: 'shield-half', blocked: 'eye-off' };

  // 行動ボタンのアイコン。名前に含まれる語で選ぶ（どれにも当たらなければ文字だけ）
  var ACT_ICONS = [
    [/射撃|撃つ|狙撃|狙う/, 'crosshair'],
    [/格闘|殴|斬|蹴|近接/, 'sword'],
    [/ハック|侵入|クラック/, 'terminal-2'],
    [/隠れ|潜伏|隠密|伏せ/, 'eye-off'],
    [/拾|回収|奪/, 'hand-grab'],
    [/手当|治療|回復/, 'first-aid-kit'],
    [/投げ|投擲|グレネード|爆/, 'bomb'],
    [/解除|解錠/, 'lock-open'],
    [/切断|離脱|ログアウト/, 'plug-connected-x'],
    [/逃げ|撤退|走/, 'run'],
    [/待機|様子見/, 'hourglass'],
    [/防御|守|かば/, 'shield'],
    [/話|説得|交渉|威圧|脅/, 'message-circle'],
    [/調べ|探|スキャン|偵察/, 'search'],
    [/装填|リロード/, 'refresh'],
    [/攻撃/, 'bolt'],
    [/アイテム|道具|使う/, 'backpack']
  ];

  function actIcon(a) {
    for (var i = 0; i < ACT_ICONS.length; i++) if (ACT_ICONS[i][0].test(a)) return ACT_ICONS[i][1];
    return '';
  }

  // コマの縁は HP の残り。味方と中立は丸、敵は角の丸い四角（色だけに頼らないため）
  var RING_O = 2 * Math.PI * 16.5;
  var RING_S = 4 * 15 + 2 * Math.PI * 9;
  var TRAIL_MS = 750; // 前のターンの移動を再生する長さ

  function hpRate(u) {
    if (!u.hp) return 1;
    if (u.hp.cur <= 0) return 0;
    return u.hp.max ? Math.max(0, Math.min(1, u.hp.cur / u.hp.max)) : 1;
  }

  // intro が真なら、このターンの増減（dmg / heal）の前の HP から今の HP へ縁が動く
  // このターンの増減の前の HP の割合。増減が書かれていなければ null
  function hpBefore(u) {
    if (!u.hp || !u.hp.max || (!u.dmg && !u.heal)) return null;
    var before = Math.max(0, u.hp.cur) + (u.dmg || 0) - (u.heal || 0);
    return Math.max(0, Math.min(1, before / u.hp.max));
  }

  function ringSvg(u, ghost, intro) {
    var sq = u.team === 'them';
    var shape = sq ? 'rect x="1.5" y="1.5" width="33" height="33" rx="9"' : 'circle cx="18" cy="18" r="16.5"';
    var len = sq ? RING_S : RING_O;
    var r = ghost ? 0 : hpRate(u);
    var r0 = intro && !ghost ? hpBefore(u) : null;
    var dash = function (x) { return (x * len).toFixed(1) + ' ' + len.toFixed(1); };
    var arc = '';
    if (r0 != null) {
      arc = '<' + shape + ' class="hp hpa"' + (sq ? '' : ' transform="rotate(-90 18 18)"') +
        ' stroke-dasharray="' + dash(r) + '" style="--hp0:' + dash(r0) + '"/>';
    } else if (r > 0) {
      arc = '<' + shape + ' class="hp"' + (sq ? '' : ' transform="rotate(-90 18 18)"') +
        (r < 1 ? ' stroke-dasharray="' + dash(r) + '"' : '') + '/>';
    }
    return '<svg class="nt-ring" viewBox="0 0 36 36" aria-hidden="true"><' + shape + ' class="bg"/>' + arc + '</svg>';
  }

  // 行動順・一覧・操作する人に出す小さなコマ
  function miniTok(u) {
    return '<span class="nt-mt c-' + u.color + (u.team === 'them' ? ' them' : '') + (u.down ? ' down' : '') + '" aria-hidden="true">' + esc(u.mark) + '</span>';
  }

  function unitLabel(u) {
    var s = u.name;
    if (u.hp) s += '　HP ' + u.hp.cur + (u.hp.max != null ? '/' + u.hp.max : '') + (u.dmg ? '（−' + u.dmg + '）' : u.heal ? '（+' + u.heal + '）' : '');
    if (u.down) s += '　戦闘不能';
    if (u.status.length) s += '　' + u.status.join('・');
    return s;
  }

  // コマの右下に出す状態の印（知っている状態異常の最初の 1 つ）
  function statusMark(u, S) {
    if (u.down) return ['x', 'danger', '戦闘不能'];
    for (var i = 0; i < u.status.length; i++) {
      var k = S[u.status[i]];
      if (k) return [k[0], k[1], u.status[i]];
    }
    return null;
  }

  function same(m, x, y, c) {
    return x >= 0 && y >= 0 && x < m.w && y < m.h && m.cells[y][x] === c;
  }

  function isNote(t) {
    return !!(t && t.classList && t.classList.contains('nt-note'));
  }

  function Board(el, m) {
    this.el = el;
    this.m = m;
    var now = m.now ? m.byName[m.now] : null;
    var mine = m.units.filter(function (u) { return u.you; });
    this.mine = mine;
    this.actor = now && now.you ? now : (mine[0] || null);
    this.more = false;
    this.reset();
    var self = this;
    el.onclick = function (e) { self.click(e); };
    el.oninput = function (e) {
      if (!isNote(e.target)) return;
      self.note = e.target.value;
      self.sent = false;
      self.refresh();
    };
    // 補足の欄で Enter を押すと送る（かな漢字の変換を確定する Enter は除く）
    el.onkeydown = function (e) {
      if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229 || !isNote(e.target)) return;
      e.preventDefault();
      self.send();
    };
  }

  Board.prototype.reset = function () {
    var m = this.m;
    this.move = null;
    this.target = null; // { unit: u } / { item: it } / { place: 'C4' }
    this.act = null;
    this.note = '';
    this.pick = 'move'; // 'target' のあいだは、マスをタップすると対象になる（1 回だけ）
    this.sent = false;
    var u = this.actor;
    this.walk = u && m.mode === 'grid' && u.pos ? walk(m, u, u.pos) : null;
    this.reach = !u ? null : (m.mode === 'grid' ? (this.walk ? reachGrid(m, u, this.walk) : null) : reachNet(m, u));
  };

  // 宣言どおりに動いたあとの位置（移動先を選んでいれば、操作中の人だけそこにいるとみなす）
  Board.prototype.posOf = function (u) {
    if (u === this.actor && this.move && this.m.mode === 'grid') return parseCoord(this.move, this.m);
    return u.pos;
  };

  Board.prototype.movePath = function () {
    if (!this.move || !this.walk) return null;
    return pathTo(this.walk, parseCoord(this.move, this.m));
  };

  // 移動先までにかかる移動力（grid は地形の移動力の合計、net は層の数）
  Board.prototype.moveCost = function () {
    var u = this.actor;
    var m = this.m;
    if (!this.move || !u) return null;
    var c;
    if (m.mode === 'grid') {
      if (!this.walk) return null;
      var p = parseCoord(this.move, m);
      var raw = this.walk.cost[p.y * m.w + p.x];
      if (raw == null) return { text: '道なし', over: true };
      c = Math.floor(raw / 1000);
    } else if (this.reach && this.reach[this.move] != null) {
      c = this.reach[this.move];
    } else {
      return u.move != null ? { text: '範囲外', over: true } : null;
    }
    if (u.move == null) return { text: String(c), over: false };
    return { text: c + '/' + u.move, over: c > u.move };
  };

  Board.prototype.targetName = function () {
    var t = this.target;
    if (!t) return '';
    if (t.unit) return t.unit.name;
    if (t.item) return t.item.name;
    return this.placeName(t.place);
  };

  Board.prototype.targetPos = function () {
    var t = this.target;
    if (!t || this.m.mode !== 'grid') return null;
    if (t.unit) return this.posOf(t.unit);
    if (t.item) return t.item.pos;
    return parseCoord(t.place, this.m);
  };

  // 操作中の人から対象への射線
  Board.prototype.ownSight = function () {
    var from = this.actor ? this.posOf(this.actor) : null;
    var to = this.targetPos();
    if (!from || !to) return null;
    return sight(this.m, from, to, this.others([this.actor, this.target.unit]));
  };

  // 射線上で半遮蔽になりうる人（生きていて盤の上にいる人。except は除く）
  Board.prototype.others = function (except) {
    var self = this;
    return this.m.units.filter(function (o) {
      return except.indexOf(o) < 0 && !o.down && self.posOf(o);
    }).map(function (o) { return { name: o.name, pos: self.posOf(o) }; });
  };

  // 敵（foe / ice）から味方（pc / ally）への射線。宣言どおりに動いたあとの位置で数える
  Board.prototype.enemySight = function () {
    var self = this;
    var m = this.m;
    if (m.mode !== 'grid') return '';
    var alive = function (team) {
      return m.units.filter(function (u) { return u.team === team && !u.down && self.posOf(u); });
    };
    var us = alive('us');
    var them = alive('them');
    if (!us.length || !them.length) return '';
    return them.map(function (f) {
      return f.name + '→' + us.map(function (t) {
        var s = sight(m, self.posOf(f), self.posOf(t), self.others([f, t]));
        return t.name + '(' + sightText(s, false) + ')';
      }).join(' ');
    }).join('／');
  };

  // 敵それぞれから操作中の人への射線（移動先を選んでいれば、そこにいるとみなす）
  Board.prototype.threats = function () {
    var self = this;
    var m = this.m;
    var me = this.actor;
    var at = me && m.mode === 'grid' ? this.posOf(me) : null;
    if (!at) return [];
    return m.units.filter(function (f) { return f.team === 'them' && !f.down && f.pos; }).map(function (f) {
      return { u: f, s: sight(m, f.pos, at, self.others([f, me])) };
    });
  };

  // 宣言の 1 行目（「ライム：C4へ移動してチンピラAを射撃」）
  Board.prototype.declaration = function () {
    var u = this.actor;
    if (!u) return '';
    var a = this.act;
    var tg = this.targetName();
    var mv = this.move ? this.placeName(this.move) : '';
    var s = '';
    if (mv) s += mv + 'へ移動' + (a ? 'して' : '');
    if (a) s += (tg ? tg + 'を' : '') + a;
    else if (mv && tg) s += '（対象：' + tg + '）';
    var note = this.note.trim();
    if (note) s += s ? '（' + note + '）' : note;
    return s ? u.name + '：' + s : '';
  };

  // 宣言の 2 行目から。GM は盤を見られないので、経路と射線は文で渡す
  Board.prototype.details = function () {
    if (this.m.mode === 'net') return this.netDetails();
    var out = [];
    var path = this.movePath();
    if (path) {
      var m = this.m;
      var warns = pathWarns(m, path);
      out.push('経路：' + path.map(function (p) { return coord(p.x, p.y); }).join('→') + (warns.length ? '（' + warns.join('・') + '）' : ''));
    } else if (this.move && this.m.mode === 'grid' && this.walk) {
      out.push('経路：なし（歩いてはたどり着けない）');
    }
    var own = this.ownSight();
    if (own) out.push('射線：' + sightText(own, true));
    var foe = this.enemySight();
    if (foe) out.push('敵からの射線：' + foe);
    return out;
  };

  // net：移動の経路と、そこで起きること（振り切り・足止め・閉じた関門・移動力）
  Board.prototype.netCheck = function () {
    var m = this.m;
    var u = this.actor;
    if (m.mode !== 'net' || !u || !u.place || !this.move || !m.nodeById[u.place]) return null;
    var route = netRoute(m, u.place, this.move);
    if (!route) return { route: null, issues: ['道がない'] };
    var R = m.rules;
    var H = hostilesByNode(m, u);
    var issues = [];
    var steps = route.length - 1;
    if (R.escape && H[u.place]) {
      issues.push(names(H[u.place]) + 'を振り切る判定が要る');
      if (steps > 1) issues.push('振り切って動けるのは隣のノードまで');
    }
    route.forEach(function (n, i) {
      if (i > 0 && i < steps && R.iceHolds && H[n.id]) issues.push(n.name + 'で' + names(H[n.id]) + 'に止められる');
      var nx = route[i + 1];
      if (nx && nx.layer > n.layer && shut(n)) issues.push(n.name + 'が閉じている' + (n.dv ? '（難易度' + n.dv + '）' : ''));
    });
    if (u.move != null && steps > u.move) issues.push('移動力の外');
    return { route: route, issues: issues };
  };

  // net：いる（行く）ノードと、対象のノードの説明
  Board.prototype.netNodes = function () {
    var m = this.m;
    var u = this.actor;
    var out = [];
    var here = m.nodeById[this.move || (u && u.place)];
    if (here) out.push(here);
    var t = this.target && this.target.place ? m.nodeById[this.target.place] : null;
    if (t && t !== here) out.push(t);
    return out.filter(function (n) { return nodeFacts(m, n).length; });
  };

  Board.prototype.netDetails = function () {
    var m = this.m;
    var u = this.actor;
    var out = [];
    var ck = this.netCheck();
    if (ck) {
      out.push('経路：' + (ck.route ? ck.route.map(function (n) { return n.name; }).join('→') : 'なし') +
        (ck.issues.length ? '（' + ck.issues.join('・') + '）' : ''));
    }
    var ns = this.netNodes();
    if (ns.length) out.push('ノード：' + ns.map(function (n) { return n.name + '（' + nodeFacts(m, n).join('・') + '）'; }).join('／'));
    var here = this.move || u.place;
    var H = u ? hostilesByNode(m, u) : {};
    if (here && H[here]) {
      out.push('同じノードの敵：' + H[here].map(function (o) {
        return o.name + (o.hp ? '(' + o.hp.cur + (o.hp.max != null ? '/' + o.hp.max : '') + ')' : '');
      }).join(' '));
    }
    return out;
  };

  Board.prototype.text = function () {
    var d = this.declaration();
    return d ? [d].concat(this.details()).join('\n') : '';
  };

  Board.prototype.acts = function () {
    return (this.actor && this.actor.acts) || this.m.acts;
  };

  Board.prototype.placeName = function (key) {
    if (this.m.mode === 'grid') return key;
    var n = this.m.nodeById[key];
    return n ? n.name : key;
  };

  // 画面に出す場所の名前（ノードは名前。grid は座標）
  Board.prototype.placeLabel = function (key) {
    if (this.m.mode === 'grid') return key;
    var n = this.m.nodeById[key];
    return n ? n.label : key;
  };

  Board.prototype.isTargetUnit = function (u) {
    return !!(this.target && this.target.unit === u);
  };

  Board.prototype.isTargetPlace = function (key) {
    return !!(this.target && this.target.place === key);
  };

  Board.prototype.isTargetItem = function (it) {
    return !!(this.target && this.target.item === it);
  };

  Board.prototype.click = function (e) {
    var b = e.target.closest ? e.target.closest('[data-cmd],[data-act],[data-actor],[data-pick],[data-unit],[data-item],[data-cell],[data-node]') : null;
    if (!b || !this.el.contains(b) || !this.actor) return;
    var d = b.dataset;
    var m = this.m;
    var c = d.cmd;
    if (c === 'send') { this.send(); return; }
    if (c === 'clear') { this.reset(); this.draw(); return; }
    if (d.actor != null) {
      this.actor = m.units[Number(d.actor)];
      this.reset();
      this.draw();
      return;
    }
    if (c === 'unmove') {
      this.move = null;
    } else if (c === 'untarget') {
      this.target = null;
      this.pick = 'move';
    } else if (c === 'unact') {
      this.act = null;
    } else if (d.pick) {
      this.pick = this.pick === d.pick ? 'move' : d.pick;
    } else if (d.act != null) {
      var a = this.acts()[Number(d.act)];
      this.act = this.act === a ? null : a;
    } else if (d.unit != null) {
      this.tapUnit(m.units[Number(d.unit)]);
      this.pick = 'move';
    } else if (d.item != null) {
      var it = m.items[Number(d.item)];
      this.target = this.isTargetItem(it) ? null : { item: it };
      this.pick = 'move';
    } else {
      this.tapPlace(d.cell || d.node);
    }
    this.sent = false;
    this.draw();
  };

  Board.prototype.tapUnit = function (u) {
    if (u === this.actor) { this.move = null; return; }
    this.target = this.isTargetUnit(u) ? null : { unit: u };
  };

  Board.prototype.tapPlace = function (key) {
    var m = this.m;
    var self = this;
    if (this.pick === 'target') {
      this.target = this.isTargetPlace(key) ? null : { place: key };
      this.pick = 'move';
      return;
    }
    if (key === this.actor.place) { this.move = null; return; }
    if (m.mode === 'grid') {
      var p = parseCoord(key, m);
      if (!m.terrain[m.cells[p.y][p.x]].walk) {
        this.target = this.isTargetPlace(key) ? null : { place: key };
        return;
      }
      var there = m.units.filter(function (o) { return o.place === key && o !== self.actor && !o.down; });
      if (there.length) { this.tapUnit(there[0]); return; }
    }
    this.move = this.move === key ? null : key;
  };

  Board.prototype.send = function () {
    var t = this.text();
    if (!t || !this.canSend()) return;
    if (typeof root.sendPrompt === 'function') root.sendPrompt(t);
    else if (root.console) root.console.log('[NT89] sendPrompt がありません：' + t);
    this.sent = true;
    this.justSent = true;
    this.draw();
  };

  Board.prototype.draw = function () {
    var m = this.m;
    this.keepMore();
    this.prep();
    // 演出。intro は最初に描いたときだけ、move / target は選び直した直後の 1 回だけ
    var tk = this.targetKey();
    this.fx = {
      intro: !this.drawn,
      move: !!this.move && this.move !== this.lastMove,
      target: !!tk && tk !== this.lastTarget,
      sent: !!this.justSent,
      calm: !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)
    };
    var h = [];
    h.push('<div class="nt89' + (this.fx.intro ? ' intro' : '') + '">');
    h.push(this.headHtml());
    h.push(this.orderHtml());
    h.push('<div class="nt-board">' + (m.mode === 'grid' ? this.gridHtml() + this.legendHtml() : this.netHtml() + this.netLegendHtml()) + '</div>');
    h.push(this.panelHtml());
    h.push(this.unitsHtml());
    h.push(this.itemsHtml());
    if (m.warn.length) {
      h.push('<div class="nt-warn">' + m.warn.map(function (w) {
        return '<span><i class="ti ti-alert-triangle"></i> ' + esc(w) + '</span>';
      }).join('') + '</div>');
    }
    h.push('</div>');
    this.el.innerHTML = h.join('');
    if (!this.fx.calm) {
      this.drawLines();
      decode(this.el);
    }
    this.drawn = true;
    this.lastMove = this.move;
    this.lastTarget = tk;
    this.justSent = false;
  };

  // 選び直した経路と射線を、出発点から引く。線の太さを画面に合わせている（non-scaling-stroke）ので、
  // 点線の長さも画面の px で数える。描いたあとで線の長さを測って、その px で引く
  Board.prototype.drawLines = function () {
    [].forEach.call(this.el.querySelectorAll('.nt-over .draw'), function (ln) {
      var ctm = ln.getScreenCTM && ln.getScreenCTM();
      if (!ctm || !ln.getTotalLength) return;
      var px = ln.getTotalLength() * Math.sqrt(Math.abs(ctm.a * ctm.d));
      if (!(px > 0)) return;
      ln.style.setProperty('--len', px.toFixed(1) + 'px');
      ln.classList.add('fresh');
    });
  };

  // 文字の復号（net の演出）。data-dec の付いた文字を、ばらばらの文字から左から順に本来の文字へ戻す。
  // data-dec の値は始めるまでの ms。描き直されて要素が消えたら止める
  var DEC_ASCII = '0123456789ABCDEF#%&*<>/';
  var DEC_WIDE = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';
  var DEC_MS = 420;

  function decode(root0) {
    var els = [].slice.call(root0.querySelectorAll('[data-dec]'));
    if (!els.length || typeof requestAnimationFrame !== 'function') return;
    var jobs = els.map(function (el) {
      return { el: el, text: chars(el.textContent), delay: Number(el.getAttribute('data-dec')) || 0 };
    });
    var t0 = null;
    var noise = function (c, k) {
      if (c === ' ' || c === '　') return c;
      var set = c.charCodeAt(0) < 0x80 ? DEC_ASCII : DEC_WIDE;
      return set.charAt((c.charCodeAt(0) * 7 + k * 13) % set.length);
    };
    var step = function (now) {
      if (t0 == null) t0 = now;
      var t = now - t0;
      var k = Math.floor(t / 55); // 文字の入れ替わりは 55ms ごと（毎フレームだと読めないほど速い）
      var live = false;
      jobs.forEach(function (j) {
        if (!j.el.isConnected || j.done) return;
        var len = j.text.length;
        var shown = Math.floor((t - j.delay) / DEC_MS * len);
        if (shown >= len) {
          j.el.textContent = j.text.join('');
          j.done = true;
          return;
        }
        live = true;
        j.el.textContent = j.text.map(function (c, i) { return i < shown ? c : noise(c, k + i); }).join('');
      });
      if (live) requestAnimationFrame(step);
    };
    jobs.forEach(function (j) { j.el.textContent = j.text.map(function (c, i) { return noise(c, i); }).join(''); });
    requestAnimationFrame(step);
  }

  Board.prototype.targetKey = function () {
    var t = this.target;
    if (!t) return null;
    return t.unit ? 'u' + t.unit.i : t.item ? 'i' + t.item.i : 'p' + t.place;
  };

  // 「GM に添える行」を開いていたら、描き直しても開いたままにする
  Board.prototype.keepMore = function () {
    var d = this.el.querySelector('.nt-more');
    if (d) this.more = d.open;
  };

  // 描くたびに 1 回だけ数える（マスごとに数え直さない）
  Board.prototype.prep = function () {
    var self = this;
    var m = this.m;
    var grid = m.mode === 'grid';
    this.sightNow = grid ? this.ownSight() : null;
    this.fromCells = {};
    this.losOf = {};
    this.iconAt = {};
    if (!grid) return;
    m.units.forEach(function (u) { if (u.from) self.fromCells[coord(u.from[0].x, u.from[0].y)] = true; });
    this.placeIcons();
    var a = this.actor ? this.posOf(this.actor) : null;
    if (!a) return;
    m.units.forEach(function (u) {
      if (u.team === 'them' && !u.down && u.pos) self.losOf[u.i] = sight(m, a, u.pos, self.others([self.actor, u])).kind;
    });
  };

  // 地形の印は、つながったかたまりごとに 1 つだけ。人も物もいないマスのうち、いちばん上の右端に出す
  // （コマと重ならないように。扉のようにつながらない地形は、空いているマスごとに出す）
  Board.prototype.placeIcons = function () {
    var m = this.m;
    var busy = {};
    var seen = {};
    m.units.forEach(function (u) { if (u.pos) busy[u.place] = true; });
    m.items.forEach(function (it) { if (it.pos) busy[it.place] = true; });
    if (this.move) busy[this.move] = true;
    for (var y = 0; y < m.h; y++) {
      for (var x = 0; x < m.w; x++) {
        var ch = m.cells[y][x];
        var key = coord(x, y);
        var tr = m.terrain[ch];
        // 通れない地形の印は、半遮蔽の箱（cellHtml）が持つ。壁の見た目だけはかたまりの角に出す
        if (!tr.icon || (!tr.walk && tr.cls !== 'wall') || seen[key]) continue;
        if (!MERGE_LOOK[tr.cls]) {
          if (!busy[key]) this.iconAt[key] = true;
          continue;
        }
        var best = null;
        var stack = [[x, y]];
        seen[key] = true;
        while (stack.length) {
          var p = stack.pop();
          var k = coord(p[0], p[1]);
          if (!busy[k] && (!best || p[1] < best[1] || (p[1] === best[1] && p[0] > best[0]))) best = p;
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) {
            var nx = p[0] + d[0];
            var ny = p[1] + d[1];
            if (same(m, nx, ny, ch) && !seen[coord(nx, ny)]) {
              seen[coord(nx, ny)] = true;
              stack.push([nx, ny]);
            }
          });
        }
        if (best) this.iconAt[coord(best[0], best[1])] = true;
      }
    }
  };

  // 補足の入力中は、プレビューとボタンだけを書き換える（入力欄のフォーカスを奪わない）
  Board.prototype.refresh = function () {
    this.keepMore();
    var pv = this.el.querySelector('.nt-pv');
    if (pv) pv.innerHTML = this.previewHtml();
    var go = this.el.querySelector('[data-cmd="send"]');
    if (go) {
      go.disabled = !this.canSend();
      go.innerHTML = this.sendLabel();
    }
    var cl = this.el.querySelector('[data-cmd="clear"]');
    if (cl) cl.disabled = !this.dirty();
  };

  Board.prototype.dirty = function () {
    return !!(this.move || this.target || this.act || this.note.trim() || this.pick !== 'move');
  };

  Board.prototype.headHtml = function () {
    var m = this.m;
    return '<div class="nt-head"><i class="ti ti-' + (m.mode === 'net' ? 'network' : 'swords') + '"></i>' +
      '<span class="nt-title' + (m.mode === 'net' ? ' net' : '') + '"' + (m.mode === 'net' && this.fx.intro ? ' data-dec="0"' : '') + '>' +
      (m.mode === 'net' ? 'NET　' : '') + esc(m.title) + '</span>' +
      (m.round ? '<span class="nt-round">R' + esc(m.round) + '</span>' : '') + '</div>';
  };

  // 行動順は小さなコマで並べ、いまの人だけ名前を出す。タップすると対象になる
  Board.prototype.orderHtml = function () {
    var m = this.m;
    if (!m.order.length) return '';
    var parts = m.order.map(function (n, k) {
      var u = m.byName[n];
      var now = n === m.now;
      var sep = k ? '<i class="ti ti-chevron-right nt-sep"></i>' : '';
      if (!u) return sep + '<span class="nt-oc">' + esc(n) + '</span>';
      return sep + '<button type="button" class="nt-oc' + (now ? ' now c-' + u.color : '') + (u.down ? ' down' : '') +
        '" data-unit="' + u.i + '" title="' + esc(unitLabel(u)) + '"' + (now ? '' : ' aria-label="' + esc(u.name) + '"') + '>' +
        miniTok(u) + (now ? esc(u.name) : '') + '</button>';
    });
    return '<div class="nt-order"><span class="nt-k">行動順</span>' + parts.join('') + '</div>';
  };

  Board.prototype.tokHtml = function (u, ghost) {
    var fx = this.fx;
    var cls = 'nt-tok c-' + u.color + (u.team === 'them' ? ' them' : '');
    var inner = ringSvg(u, ghost, fx.intro) + '<span class="nt-tm">' + esc(u.mark) + '</span>';
    if (ghost) return '<span class="' + cls + ' ghost' + (fx.move ? ' fresh' : '') + '" aria-hidden="true">' + inner + '</span>';
    if (u === this.actor) cls += ' me';
    if (this.isTargetUnit(u)) cls += ' tgt' + (fx.target ? ' fresh' : '');
    if (u.down) cls += ' down';
    // 登場の順番。前のターンに動いた人は、跡をたどり終えてから着く
    var style = '';
    if (fx.intro) {
      style = ' style="--d:' + (this.trail(u) && this.m.mode === 'grid' ? TRAIL_MS : 80 + u.i * 45) + 'ms"';
      if (u.dmg) inner += '<span class="nt-fl c-danger" aria-hidden="true">−' + u.dmg + '</span>';
      else if (u.heal) inner += '<span class="nt-fl c-success" aria-hidden="true">+' + u.heal + '</span>';
    }
    var label = esc(unitLabel(u));
    return '<button type="button" class="' + cls + '" data-unit="' + u.i + '" title="' + label + '" aria-label="' + label + '"' + style + '>' + inner + '</button>';
  };

  Board.prototype.unitsAt = function (key) {
    return this.m.units.filter(function (u) { return u.place === key; });
  };

  Board.prototype.gridHtml = function () {
    var m = this.m;
    var h = [];
    // 座標の目盛りは出さない（盤を広く取るため）。座標は送る文とマスの title に出る。
    // マスの縦横はそろえるので、盤の縦横比を決めて行と列を 1fr で割る（つながった地形がすき間へはみ出せるように）
    h.push('<div class="nt-gwrap" style="max-width:' + (m.w * 56) + 'px">');
    h.push('<div class="nt-grid" style="grid-template-columns:repeat(' + m.w + ',minmax(0,1fr));grid-template-rows:repeat(' + m.h + ',minmax(0,1fr));aspect-ratio:' + m.w + '/' + m.h + '">');
    for (var y = 0; y < m.h; y++) {
      for (var x = 0; x < m.w; x++) h.push(this.cellHtml(x, y));
    }
    h.push('</div>');
    h.push(this.overlaySvg());
    h.push('</div>');
    return h.join('');
  };

  // 前のターンの移動の跡（GM が from を書いたときだけ）
  Board.prototype.trail = function (u) {
    if (!u.from || !u.pos) return null;
    if (u.from.length > 1) return u.from.concat([u.pos]);
    return pathTo(walk(this.m, null, u.from[0]), u.pos) || [u.from[0], u.pos];
  };

  // 盤の上に重ねる線: 前のターンの跡・宣言中の移動の経路・射線（コマの下に描く）
  Board.prototype.overlaySvg = function () {
    var m = this.m;
    var self = this;
    var parts = [];
    var NS = ' fill="none" vector-effect="non-scaling-stroke"';
    var pts = function (arr) {
      return arr.map(function (p) { return (p.x + 0.5) + ',' + (p.y + 0.5); }).join(' ');
    };
    var fx = this.fx;
    m.units.forEach(function (u) {
      var tr = self.trail(u);
      if (!tr || tr.length < 2) return;
      parts.push('<polyline class="nt-trail c-' + u.color + '" points="' + pts(tr) + '"' + NS + '/>');
      // 最初に描いたときだけ、前のターンの動きを点でたどって見せる
      if (fx.intro && !fx.calm) {
        parts.push('<circle class="nt-runner c-' + u.color + '" r="0.13" cx="0" cy="0" opacity="0">' +
          '<animateMotion dur="' + TRAIL_MS + 'ms" begin="0.15s" fill="freeze" path="M' + pts(tr).replace(/ /g, ' L') + '"/>' +
          '<set attributeName="opacity" to="1" begin="0.15s"/>' +
          '<animate attributeName="opacity" from="1" to="0" begin="' + (TRAIL_MS + 150) + 'ms" dur="250ms" fill="freeze"/></circle>');
      }
    });
    var path = this.movePath();
    if (path && path.length > 1) parts.push('<polyline class="nt-path' + (fx.move ? ' draw' : '') + '" points="' + pts(path) + '"' + NS + '/>');
    var s = this.sightNow;
    if (s) {
      var a = this.posOf(this.actor);
      var b = this.targetPos();
      parts.push('<line class="nt-los ' + s.kind + (fx.target || fx.move ? ' draw' : '') + '" x1="' + (a.x + 0.5) + '" y1="' + (a.y + 0.5) + '" x2="' + (b.x + 0.5) + '" y2="' + (b.y + 0.5) + '"' + NS + '/>');
    }
    if (!parts.length) return '';
    return '<svg class="nt-over" viewBox="0 0 ' + m.w + ' ' + m.h + '" preserveAspectRatio="none" aria-hidden="true">' + parts.join('') + '</svg>';
  };

  Board.prototype.itemsAt = function (key) {
    return this.m.items.filter(function (it) { return it.place === key; });
  };

  Board.prototype.itemHtml = function (it) {
    return '<button type="button" class="nt-item' + (this.isTargetItem(it) ? ' tgt' + (this.fx.target ? ' fresh' : '') : '') + '" data-item="' + it.i + '" title="' + esc(it.name) + '" aria-label="' + esc(it.name) + '"><i class="ti ti-' + esc(it.icon) + '"></i></button>';
  };

  Board.prototype.cellHtml = function (x, y) {
    var m = this.m;
    var self = this;
    var key = coord(x, y);
    var ch = m.cells[y][x];
    var t = m.terrain[ch];
    var us = this.unitsAt(key);
    var its = this.itemsAt(key);
    var ghost = !!(this.actor && this.move === key);
    var n = us.length + (ghost ? 1 : 0);
    var s = this.sightNow;
    var steps = this.reach ? this.reach[key] : null;
    var cls = 'nt-cell ' + terrClass(t);
    if (MERGE_LOOK[t.cls]) {
      if (same(m, x, y - 1, ch)) cls += ' mn';
      if (same(m, x + 1, y, ch)) cls += ' me';
      if (same(m, x, y + 1, ch)) cls += ' ms';
      if (same(m, x - 1, y, ch)) cls += ' mw';
    }
    if ((n || its.length) > 1) cls += ' multi';
    if (steps != null) cls += ' reach' + (n || its.length ? '' : ' empty');
    if (this.move === key) cls += ' sel';
    if (this.isTargetPlace(key)) cls += ' tgt' + (this.fx.target ? ' fresh' : '');
    if (this.fromCells[key] && !n) cls += ' from';
    if (s && s.hits.indexOf(key) >= 0) cls += ' hit' + (s.kind === 'blocked' ? ' blk' : '');
    var inner = '';
    // 地形の印。半遮蔽はマスの中の箱、つながる地形はかたまりの右上の角にだけ
    if (t.icon && !t.walk && t.cls !== 'wall') inner += '<span class="nt-blk"><i class="ti ti-' + t.icon + '"></i></span>';
    else if (t.icon && this.iconAt[key]) inner += '<i class="ti ti-' + t.icon + ' nt-ti corner"></i>';
    // 人がいるマスの物は左下の小さな印だけ（下の一覧からタップできる）
    if (n && its.length) inner += '<span class="nt-cb bl c-warning" title="' + esc(its.map(function (it) { return it.name; }).join('、')) + '"><i class="ti ti-' + esc(its[0].icon) + '"></i></span>';
    else if (!n) inner += its.map(function (it) { return self.itemHtml(it); }).join('');
    inner += us.map(function (u) { return self.tokHtml(u); }).join('');
    if (ghost) inner += this.tokHtml(this.actor, true);
    var lone = us.length === 1 && !ghost ? us[0] : null;
    if (lone) {
      var los = this.losOf[lone.i];
      if (los) inner += '<span class="nt-cb tl los-' + los + '" title="' + esc(this.actor.name + 'からの射線：' + SIGHT_NAME[los]) + '"><i class="ti ti-' + LOS_ICON[los] + '"></i></span>';
      var sm = statusMark(lone, m.status);
      if (sm) inner += '<span class="nt-cb br c-' + sm[1] + '" title="' + esc(sm[2]) + '"><i class="ti ti-' + sm[0] + '"></i></span>';
    }
    if (this.isTargetPlace(key) && !n && !its.length && (t.walk || t.sight === 'block')) inner += '<i class="ti ti-crosshair nt-mk' + (this.fx.target ? ' nt-pop' : '') + '"></i>';
    var tip = key + ' ' + t.name + (steps != null ? '（移動 ' + steps + '）' : '');
    return '<div class="' + cls + '" data-cell="' + key + '" title="' + esc(tip) + '">' + inner + '</div>';
  };

  Board.prototype.legendHtml = function () {
    var m = this.m;
    var used = {};
    m.cells.forEach(function (r) { r.forEach(function (c) { used[c] = true; }); });
    var out = Object.keys(m.terrain).filter(function (c) { return c !== '.' && used[c]; }).map(function (c) {
      var t = m.terrain[c];
      var sw = t.cls === 'cover' && !t.walk ? '<span class="nt-sw sw-cover"></span>' :
        '<span class="nt-sw ' + terrClass(t) + '">' + (t.icon ? '<i class="ti ti-' + t.icon + ' nt-ti"></i>' : '') + '</span>';
      return '<span class="nt-lg">' + sw + t.name + '</span>';
    });
    if (this.reach) out.push('<span class="nt-lg"><span class="nt-sw sw-reach"></span>移動できる範囲</span>');
    if (Object.keys(this.losOf).length) {
      out.push('<span class="nt-lg">' + esc(this.actor.name) + 'から：' + ['clear', 'half', 'blocked'].map(function (k) {
        return '<i class="ti ti-' + LOS_ICON[k] + ' los-' + k + '"></i>' + SIGHT_NAME[k];
      }).join(' ') + '</span>');
    }
    return out.length ? '<div class="nt-legend">' + out.join('') + '</div>' : '';
  };

  // net の凡例。盤に出ているものだけ
  Board.prototype.netLegendHtml = function () {
    var m = this.m;
    var out = [];
    var seen = {};
    m.nodes.forEach(function (n) {
      if (!n.kind || seen[n.kind]) return;
      seen[n.kind] = true;
      out.push('<span class="nt-lg"><i class="ti ti-' + esc(m.kinds[n.kind].icon) + ' c-' + m.kinds[n.kind].color + '"></i>' + esc(n.kind) + '</span>');
    });
    var any = function (f) { return m.nodes.some(f); };
    if (any(function (n) { return shut(n); })) out.push('<span class="nt-lg"><span class="nt-sw sw-node sw-shut"></span>閉じている（先へ進めない）</span>');
    if (any(function (n) { return n.dv; })) out.push('<span class="nt-lg"><span class="nt-ndv">15</span>難易度</span>');
    if (any(function (n) { return n.goal; })) out.push('<span class="nt-lg"><span class="nt-sw sw-goal"><i class="ti ti-flag nt-ti"></i></span>ゴール</span>');
    if (m.units.some(function (u) { return u.team === 'them' && !u.down && u.place; })) {
      out.push('<span class="nt-lg"><span class="nt-sw sw-ice"></span>敵がいる' + (m.rules.iceHolds ? '（先へ抜けられない）' : '') + '</span>');
    }
    if (this.reach) out.push('<span class="nt-lg"><span class="nt-sw sw-nreach"></span>移動できる</span>');
    return out.length ? '<div class="nt-legend">' + out.join('') + '</div>' : '';
  };

  Board.prototype.netHtml = function () {
    var self = this;
    var m = this.m;
    var h = ['<div class="nt-net">'];
    // 盤が出たとき、上から下へ走査線が 1 本通る
    if (this.fx.intro && !this.fx.calm) h.push('<span class="nt-scan" aria-hidden="true"></span>');
    m.layers.forEach(function (L, li) {
      if (li) h.push(linkSvg(m.layers[li - 1].length, L.length, li));
      h.push('<div class="nt-layer" style="grid-template-columns:repeat(' + L.length + ',minmax(0,1fr));--li:' + li + '">');
      L.forEach(function (n) { h.push(self.nodeHtml(n)); });
      h.push('</div>');
    });
    h.push('</div>');
    return h.join('');
  };

  Board.prototype.nodeHtml = function (n) {
    var self = this;
    var m = this.m;
    var foes = this.unitsAt(n.id).filter(function (o) { return o.team === 'them' && !o.down; });
    var cls = 'nt-node' + (foes.length ? ' ice' : '') + (shut(n) ? ' shut' : '') + (n.goal ? ' goal' : '');
    if (this.reach && this.reach[n.id] != null) cls += ' reach';
    if (this.move === n.id) cls += ' sel';
    if (this.isTargetPlace(n.id)) cls += ' tgt' + (this.fx.target ? ' fresh' : '');
    // 選び直したノードは、照準の角が締まり、名前が復号される
    var snap = (this.fx.move && this.move === n.id) || (this.fx.target && this.isTargetPlace(n.id));
    if (snap) cls += ' snap';
    var dec = this.fx.intro ? 150 + n.layer * 90 : snap ? 0 : -1;
    var k = n.kind ? m.kinds[n.kind] : null;
    var toks = this.unitsAt(n.id).map(function (u) { return self.tokHtml(u); }).join('') +
      this.itemsAt(n.id).map(function (it) { return self.itemHtml(it); }).join('');
    if (this.actor && this.move === n.id) toks += this.tokHtml(this.actor, true);
    if (this.isTargetPlace(n.id)) toks += '<i class="ti ti-crosshair nt-mk' + (this.fx.target ? ' nt-pop' : '') + '"></i>';
    var facts = nodeFacts(m, n);
    var tip = n.name + (facts.length ? '（' + facts.join('・') + '）' : '') + (foes.length ? '　敵：' + names(foes) : '');
    return '<div class="' + cls + '" data-node="' + n.id + '" title="' + esc(tip) + '">' +
      '<div class="nt-nh"><i class="ti ti-' + esc(nodeIcon(m, n)) + (k ? ' c-' + k.color + ' nt-ki' : '') + '"></i>' +
      '<span class="nt-nl"' + (dec >= 0 ? ' data-dec="' + dec + '"' : '') + '>' + esc(n.label) + '</span>' +
      (n.dv ? '<span class="nt-ndv" title="難易度">' + esc(n.dv) + '</span>' : '') +
      (n.goal ? '<i class="ti ti-flag nt-goal" title="ゴール"></i>' : '') +
      '<span class="nt-nid">' + n.id + '</span></div>' +
      (toks ? '<div class="nt-toks">' + toks + '</div>' : '') + '</div>';
  };

  // 上の層の全ノードと下の層の全ノードをつなぐ線
  function linkSvg(a, b, li) {
    var xs = [];
    var lines = [];
    var i;
    for (i = 0; i < a; i++) { xs.push((i + 0.5) / a * 100); lines.push([xs[xs.length - 1], 0, xs[xs.length - 1], 8]); }
    for (i = 0; i < b; i++) { xs.push((i + 0.5) / b * 100); lines.push([xs[xs.length - 1], 8, xs[xs.length - 1], 16]); }
    var lo = Math.min.apply(null, xs);
    var hi = Math.max.apply(null, xs);
    if (hi > lo) lines.push([lo, 8, hi, 8]);
    return '<svg class="nt-link" style="--li:' + li + '" viewBox="0 0 100 16" preserveAspectRatio="none" aria-hidden="true">' + lines.map(function (l) {
      return '<line x1="' + l[0] + '" y1="' + l[1] + '" x2="' + l[2] + '" y2="' + l[3] + '" vector-effect="non-scaling-stroke"/>';
    }).join('') + '</svg>';
  }

  // 対象だけ選んで行動がまだ（何をするか分からないので送らせない）
  Board.prototype.needAct = function () {
    return !!(this.target && !this.act && !this.move && !this.note.trim());
  };

  Board.prototype.canSend = function () {
    return !!this.declaration() && !this.sent && !this.needAct();
  };

  Board.prototype.sendLabel = function () {
    return this.sent ? '<i class="ti ti-check' + (this.fx && this.fx.sent ? ' nt-pop' : '') + '"></i>送信済み' : '<i class="ti ti-send"></i>送信';
  };

  Board.prototype.previewHtml = function () {
    var d = this.declaration();
    var h;
    if (this.needAct()) {
      h = '<span class="nt-hint">行動を選んでください（対象：' + esc(this.targetName()) + '）</span>';
    } else if (d) {
      h = '<div class="nt-say">' + esc(d) + '</div>';
      var det = this.details();
      if (det.length) {
        h += '<details class="nt-more"' + (this.more ? ' open' : '') + '><summary><i class="ti ti-chevron-right"></i>GM に添える行（' + det.length + '）</summary>' +
          '<div class="nt-det">' + det.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('') + '</div></details>';
      }
    } else {
      h = '<span class="nt-hint">' + (this.m.mode === 'grid' ? 'マス' : 'ノード') + 'や相手をタップして選ぶと、送る文がここに出ます</span>';
    }
    if (this.sent) h += '<div class="nt-sent"><i class="ti ti-check"></i> チャットに送りました</div>';
    return h;
  };

  // 移動・対象・行動の 3 つの枠。選んだものと、消すための × が出る
  Board.prototype.slotsHtml = function () {
    var m = this.m;
    var grid = m.mode === 'grid';
    var x = function (cmd, what) {
      return '<span class="nt-x" data-cmd="' + cmd + '" role="button" aria-label="' + what + 'を消す"><i class="ti ti-x"></i></span>';
    };
    var ph = function (s) { return '<span class="nt-sv ph">' + s + '</span>'; };
    var tapCell = grid ? 'マスをタップ' : 'ノードをタップ';
    var mv = ph(tapCell);
    if (this.move) {
      var cost = this.moveCost();
      mv = '<span class="nt-sv"><span class="nt-svt">' + esc(this.placeLabel(this.move)) + '</span>' +
        (cost ? '<span class="nt-sc' + (cost.over ? ' over' : '') + '">' + esc(cost.text) + '</span>' : '') + '</span>' + x('unmove', '移動先');
    }
    var t = this.target;
    var tg;
    if (t) {
      var lead = t.unit ? '<span class="nt-dot c-' + t.unit.color + '"></span>' : '<i class="ti ti-' + (t.item ? esc(t.item.icon) : 'crosshair') + '"></i>';
      tg = '<span class="nt-sv">' + lead + '<span class="nt-svt">' + esc(this.targetName()) + '</span></span>' + x('untarget', '対象');
    } else {
      tg = ph(this.pick === 'target' ? tapCell : '相手・物をタップ');
    }
    var need = this.needAct();
    var ac = this.act ? '<span class="nt-sv"><span class="nt-svt">' + esc(this.act) + '</span></span>' + x('unact', '行動') : ph(need ? '選んでください' : '下から選ぶ');
    var onT = this.pick === 'target';
    return '<div class="nt-slots">' +
      '<button type="button" class="nt-slot' + (this.move ? ' set' : '') + '" data-pick="move"><span class="nt-sl"><i class="ti ti-map-pin"></i>移動</span>' + mv + '</button>' +
      '<button type="button" class="nt-slot' + (t ? ' set' : '') + (onT ? ' on' : '') + '" data-pick="target" aria-pressed="' + onT + '" title="押してからマスをタップすると、そのマスが対象になる"><span class="nt-sl"><i class="ti ti-crosshair"></i>対象</span>' + tg + '</button>' +
      '<div class="nt-slot' + (this.act ? ' set' : '') + (need ? ' need' : '') + '"><span class="nt-sl"><i class="ti ti-bolt"></i>行動</span>' + ac + '</div>' +
      '</div>';
  };

  // 射線と経路の注意。宣言どおりに動いたあとの位置で数える
  Board.prototype.infoHtml = function () {
    var m = this.m;
    var me = this.actor;
    if (!me) return '';
    if (m.mode === 'net') return infoBox(this.netRows());
    var rows = [];
    var path = this.movePath();
    var warn = [];
    if (this.move && this.walk && !path) {
      warn.push('歩いてはたどり着けない');
    } else {
      if (path) warn = warn.concat(pathWarns(m, path));
      if (this.move && this.reach && this.reach[this.move] == null) warn.push('移動力の外（判定は GM）');
    }
    if (warn.length) rows.push(['経路', '<span class="nt-tag c-warning"><i class="ti ti-alert-triangle"></i>' + esc(warn.join('・')) + '</span>']);
    var s = this.sightNow;
    if (s) {
      var col = { clear: 'success', half: 'warning', blocked: 'danger' }[s.kind];
      var why = s.why.join('、') + (s.kind === 'blocked' ? '' : (s.why.length ? '・' : '') + '距離' + s.dist);
      rows.push(['射線', '<span class="nt-tag c-' + col + '"><i class="ti ti-' + LOS_ICON[s.kind] + '"></i>' + SIGHT_NAME[s.kind] + '</span><span>' + esc(why) + '</span>']);
    }
    var th = this.threats();
    if (th.length) {
      var risk = { clear: 'danger', half: 'warning', blocked: 'neutral' };
      rows.push(['敵から', th.map(function (o) {
        return '<span class="nt-tag c-' + risk[o.s.kind] + '" title="' + esc(o.u.name + '→' + me.name + '：' + sightText(o.s, true)) + '">' +
          '<i class="ti ti-' + LOS_ICON[o.s.kind] + '"></i>' + esc(o.u.name) + '</span>';
      }).join('')]);
    }
    return infoBox(rows);
  };

  // net：経路の注意・ノードの説明・同じノードの敵
  Board.prototype.netRows = function () {
    var m = this.m;
    var me = this.actor;
    var rows = [];
    var ck = this.netCheck();
    if (ck && ck.issues.length) {
      rows.push(['経路', ck.issues.map(function (w) {
        return '<span class="nt-tag c-warning"><i class="ti ti-alert-triangle"></i>' + esc(w) + '</span>';
      }).join('')]);
    }
    this.netNodes().forEach(function (n) {
      var k = n.kind ? m.kinds[n.kind] : null;
      var tags = [];
      if (k) tags.push('<span class="nt-tag c-' + k.color + '"><i class="ti ti-' + esc(nodeIcon(m, n)) + '"></i>' + esc(n.kind + (n.dv ? ' ' + n.dv : '')) + '</span>');
      if (n.holds) tags.push('<span class="nt-tag c-' + (n.open ? 'success' : 'warning') + '">' + (n.open ? '開いている' : '閉じている') + '</span>');
      if (n.goal) tags.push('<span class="nt-tag c-success"><i class="ti ti-flag"></i>ゴール</span>');
      if (n.note) tags.push('<span>' + esc(n.note) + '</span>');
      if (tags.length) rows.push(['ノード', '<span>' + esc(n.name) + '</span>' + tags.join('')]);
    });
    var here = this.move || me.place;
    var H = hostilesByNode(m, me);
    if (here && H[here]) {
      rows.push(['同じ所', H[here].map(function (o) {
        return '<span class="nt-tag c-' + o.color + '">' + esc(o.name) + '</span>';
      }).join('')]);
    }
    return rows;
  };

  Board.prototype.panelHtml = function () {
    var u = this.actor;
    if (!u) return '';
    var self = this;
    var m = this.m;
    var h = ['<div class="nt-panel">'];
    var sub = [];
    if (u.place) sub.push(this.placeLabel(u.place));
    if (u.move != null) sub.push('移動 ' + u.move);
    var subHtml = '<span class="nt-sub">' + esc(sub.join('・')) + (m.now === u.name ? '<span class="nt-badge">手番</span>' : '') + '</span>';
    var clear = '<button type="button" class="nt-btn sm" data-cmd="clear"' + (this.dirty() ? '' : ' disabled') + '><i class="ti ti-arrow-back-up"></i>取り消し</button>';
    if (this.mine.length > 1) {
      h.push('<div class="nt-top"><div class="nt-who">' + this.mine.map(function (o) {
        return '<button type="button" class="nt-chip' + (o === u ? ' on' : '') + '" data-actor="' + o.i + '" aria-pressed="' + (o === u) + '">' + miniTok(o) + esc(o.name) + '</button>';
      }).join('') + '</div>' + clear + '</div>');
      h.push(subHtml);
    } else {
      h.push('<div class="nt-top"><div class="nt-actor">' + miniTok(u) + '<span class="nt-an"><span>' + esc(u.name) + '</span>' + subHtml + '</span></div>' + clear + '</div>');
    }
    h.push(this.slotsHtml());
    h.push(this.infoHtml());
    h.push('<div class="nt-acts">' + this.acts().map(function (a, k) {
      var ic = actIcon(a);
      var on = self.act === a;
      return '<button type="button" class="nt-act' + (on ? ' on' : '') + '" data-act="' + k + '" aria-pressed="' + on + '">' +
        (ic ? '<i class="ti ti-' + ic + '"></i>' : '') + '<span>' + esc(a) + '</span></button>';
    }).join('') + '</div>');
    h.push('<div class="nt-pv">' + this.previewHtml() + '</div>');
    h.push('<div class="nt-send"><input class="nt-note" type="text" placeholder="補足（任意）例：頭を狙う" aria-label="補足" value="' + esc(this.note) + '">' +
      '<button type="button" class="nt-btn go" data-cmd="send"' + (this.canSend() ? '' : ' disabled') + '>' + this.sendLabel() + '</button></div>');
    h.push('</div>');
    return h.join('');
  };

  // ユニット一覧。味方・敵・中立の順にまとめる（同じ陣営の中は JSON の順）
  Board.prototype.unitsHtml = function () {
    var self = this;
    var m = this.m;
    if (!m.units.length) return '';
    var rank = { us: 0, them: 1, npc: 2 };
    var sorted = m.units.slice().sort(function (a, b) { return rank[a.team] - rank[b.team] || a.i - b.i; });
    var last = null;
    return '<div class="nt-units">' + sorted.map(function (u) {
      var now = m.now === u.name;
      var cls = 'nt-u' + (u.down ? ' down' : '') + (now ? ' now' : '') + (self.isTargetUnit(u) ? ' tgt' : '') + (last && last !== u.team ? ' grp' : '');
      last = u.team;
      var hp = '<span class="nt-hp"><span class="nt-hpn">—</span></span>';
      if (u.hp) {
        var bar = '';
        if (u.hp.max) {
          var r = Math.max(0, Math.min(1, u.hp.cur / u.hp.max));
          bar = '<span class="nt-bar"><span class="' + (r > 0.5 ? 'lv-ok' : r > 0.25 ? 'lv-mid' : 'lv-low') + '" style="width:' + Math.round(r * 100) + '%"></span></span>';
        }
        hp = '<span class="nt-hp">' + bar + '<span class="nt-hpn">' + u.hp.cur + (u.hp.max != null ? '/' + u.hp.max : '') + '</span></span>';
      }
      var meta = [];
      if (u.place) meta.push('<span>' + esc(u.place) + '</span>');
      if (u.armor != null) meta.push('<span title="装甲"><i class="ti ti-shield"></i> ' + u.armor + '</span>');
      var st = u.status.slice();
      if (u.down && st.indexOf('戦闘不能') < 0) st.unshift('戦闘不能');
      var sts = st.length ? '<span class="nt-sts">' + st.map(function (s) {
        var k = m.status[s];
        if (s === '戦闘不能') k = ['x', 'danger'];
        return '<span class="nt-st' + (k ? ' c-' + k[1] : '') + '">' + (k ? '<i class="ti ti-' + k[0] + '"></i>' : '') + esc(s) + '</span>';
      }).join('') + '</span>' : '';
      var flags = (u.you ? '<i class="ti ti-user" title="操作できる"></i>' : '') + (now ? '<i class="ti ti-player-play" title="手番"></i>' : '');
      return '<button type="button" class="' + cls + '" data-unit="' + u.i + '" title="' + esc(unitLabel(u)) + '">' + miniTok(u) +
        '<span class="nt-un"><span class="nt-unn">' + esc(u.name) + '</span>' + flags + '</span>' +
        hp + '<span class="nt-meta">' + meta.join('') + '</span>' + sts + '</button>';
    }).join('') + '</div>';
  };

  Board.prototype.itemsHtml = function () {
    var self = this;
    var m = this.m;
    if (!m.items.length) return '';
    return '<div class="nt-items"><span class="nt-k">アイテム</span>' + m.items.map(function (it) {
      return '<button type="button" class="nt-chip' + (self.isTargetItem(it) ? ' tgt' : '') + '" data-item="' + it.i + '">' +
        '<i class="ti ti-' + esc(it.icon) + '"></i>' + esc(it.name) +
        (it.place ? '<span class="nt-sub">' + esc(m.mode === 'grid' ? it.place : self.placeName(it.place)) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  };

  // ---------------------------------------------------------------- 入口

  function injectCss(el) {
    var doc = el.ownerDocument || document;
    var id = 'nt89-css-' + VERSION;
    if (doc.getElementById(id)) return;
    var st = doc.createElement('style');
    st.id = id;
    st.textContent = CSS;
    (doc.head || el).appendChild(st);
  }

  function render(target, data) {
    var el = typeof target === 'string' ? document.querySelector(target) : target;
    if (!el) throw new Error('NT89: 描画先が見つかりません: ' + target);
    injectCss(el);
    var m;
    try {
      if (typeof data === 'string') data = JSON.parse(data);
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('盤面は {…} の形で渡します');
      m = normalize(data);
    } catch (e) {
      el.onclick = null;
      el.oninput = null;
      el.onkeydown = null;
      el.innerHTML = '<div class="nt89"><div class="nt-fatal"><i class="ti ti-alert-triangle"></i> 盤面データを読めません：' + esc(e.message) + '</div></div>';
      return null;
    }
    var b = new Board(el, m);
    b.draw();
    return b;
  }

  root.NT89 = { version: VERSION, render: render, parse: normalize };
})(typeof window !== 'undefined' ? window : this);
