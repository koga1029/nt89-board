/*! NT89 battle board v1.1.0 | ネオ東京2089 戦闘盤面 | MIT License */
(function (root) {
  'use strict';

  var VERSION = '1.1.0';
  var MAX_SIDE = 10;
  var LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  // 地形の記号。walk = 入るのにかかる移動力（0 は通れない）
  var TERRAIN = {
    '.': { name: '床', cls: 'floor', walk: 1 },
    '#': { name: '壁', cls: 'wall', walk: 0 },
    'h': { name: '半遮蔽', cls: 'cover', walk: 0, icon: 'barrier-block' },
    '^': { name: '高所', cls: 'high', walk: 1, icon: 'triangle' },
    '~': { name: '危険', cls: 'hazard', walk: 1, icon: 'alert-triangle' },
    ':': { name: '悪路', cls: 'rough', walk: 2, icon: 'dots' },
    '+': { name: '扉', cls: 'door', walk: 1, icon: 'door' }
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
    net: ['攻撃', '解除', '潜伏', '切断']
  };

  var CSS = [
    '.nt89{--tp:var(--text-primary,#1d1d1f);--ts:var(--text-secondary,#55565a);--tm:var(--text-muted,#8a8b90);--s1:var(--surface-1,#fff);--s2:var(--surface-2,#f3f3f1);--bgn:var(--bg-neutral,#e9e9e6);--bd:var(--border,rgba(0,0,0,.12));--bds:var(--border-strong,rgba(0,0,0,.28));--bgd:var(--bg-danger,#fdecec);--td:var(--text-danger,#b3261e);--bgs:var(--bg-success,#e7f5ea);--tsu:var(--text-success,#1f7a3a);--bgw:var(--bg-warning,#fdf4dd);--tw:var(--text-warning,#94600a);--bga:var(--bg-accent,#e8eeff);--ta:var(--text-accent,#2f5bd3);--rad:var(--radius,8px);--mono:var(--font-mono,ui-monospace,Menlo,Consolas,monospace);font-family:var(--font-sans,system-ui,-apple-system,sans-serif);font-size:13px;line-height:1.45;font-weight:400;color:var(--tp);display:flex;flex-direction:column;gap:10px;text-align:left;-webkit-tap-highlight-color:transparent}',
    '.nt89 *{box-sizing:border-box}',
    '.nt89 button{font:inherit;color:inherit;background:none;border:0;margin:0;padding:0;cursor:pointer;text-align:inherit}',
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
    '.nt89 .nt-round{font-family:var(--mono);font-size:12px;font-weight:400;color:var(--ts);border:1px solid var(--bd);border-radius:999px;padding:1px 8px;white-space:nowrap}',
    '.nt89 .nt-order{display:flex;flex-wrap:wrap;align-items:center;gap:4px}',
    '.nt89 .nt-k{font-size:11px;color:var(--tm);margin-right:2px;white-space:nowrap}',
    '.nt89 .nt-oc{display:inline-flex;align-items:center;gap:4px;font-size:12px;padding:2px 8px;border-radius:999px;border:1px solid var(--bd);color:var(--ts);white-space:nowrap}',
    '.nt89 .nt-oc.now{border-color:var(--fg);background:var(--bg);color:var(--fg);font-weight:500}',
    '.nt89 .nt-oc.down{opacity:.45;text-decoration:line-through}',
    '.nt89 .nt-sep{color:var(--tm);font-size:11px}',
    '.nt89 .nt-dot{display:inline-block;width:8px;height:8px;border-radius:50%;flex:none;background:var(--fg,var(--tm))}',
    // 盤
    '.nt89 .nt-board{background:var(--s1);border:1px solid var(--bd);border-radius:var(--rad);padding:4px}',
    '.nt89 .nt-grid{display:grid;gap:2px;margin:0 auto;width:100%}',
    '.nt89 .nt-sw{width:15px;height:15px;border-radius:3px;display:inline-flex;align-items:center;justify-content:center;background:var(--s2)}',
    '.nt89 .nt-cell{position:relative;aspect-ratio:1/1;min-width:0;border-radius:4px;background:var(--s2);display:flex;flex-wrap:wrap;align-items:center;align-content:center;justify-content:center;gap:1px;cursor:pointer;overflow:hidden}',
    '.nt89 .t-wall{background:var(--tm);cursor:default}',
    '.nt89 .t-cover{background:var(--s1);border:1.5px solid var(--bds)}',
    '.nt89 .t-high{background:var(--bgw)}',
    '.nt89 .t-hazard{background:var(--bgd)}',
    '.nt89 .t-rough{background:var(--bgn)}',
    '.nt89 .nt-ti{font-size:16px;color:var(--tm)}',
    '.nt89 .nt-ti.corner{position:absolute;top:2px;right:2px;font-size:11px}',
    '.nt89 .t-high .nt-ti{color:var(--tw)}',
    '.nt89 .t-hazard .nt-ti{color:var(--td)}',
    '.nt89 .t-floor.reach,.nt89 .t-door.reach,.nt89 .t-rough.reach{background:var(--bga)}',
    '.nt89 .t-high.reach,.nt89 .t-hazard.reach{outline:1.5px dashed var(--ta);outline-offset:-2px}',
    '.nt89 .nt-cell.sel{outline:2px solid var(--ta);outline-offset:-2px}',
    '.nt89 .nt-cell.tgt{outline:2px solid var(--td);outline-offset:-2px}',
    '.nt89 .nt-cell>.nt-mk{font-size:15px;color:var(--td)}',
    '.nt89 .nt-tok{position:relative;z-index:1;width:74%;aspect-ratio:1/1;border-radius:50%;border:1.5px solid var(--fg);background:var(--bg);color:var(--fg);font-size:11px;font-weight:500;line-height:1;display:inline-flex;align-items:center;justify-content:center;white-space:nowrap;overflow:hidden;letter-spacing:-.04em}',
    '.nt89 .multi .nt-tok{width:46%}',
    '.nt89 .nt-tok.me{border-width:2.5px;outline:2px solid var(--ta);outline-offset:1px}',
    '.nt89 .nt-tok.tgt{outline:2px solid var(--td);outline-offset:1px}',
    '.nt89 .nt-tok.ghost{opacity:.6;border-style:dashed;outline:0}',
    '.nt89 .nt-tok.down{opacity:.4;text-decoration:line-through}',
    '.nt89 .nt-cell.from{outline:1.5px dashed var(--bds);outline-offset:-3px}',
    '.nt89 .nt-cell.hit{outline:2px solid var(--tw);outline-offset:-2px}',
    '.nt89 .nt-cell.hit.blk{outline-color:var(--td)}',
    '.nt89 .nt-item{position:relative;z-index:1;width:62%;aspect-ratio:1/1;border-radius:5px;border:1.5px solid var(--tw);background:var(--bgw);color:var(--tw);display:inline-flex;align-items:center;justify-content:center;font-size:15px}',
    '.nt89 .multi .nt-item{width:46%;font-size:12px}',
    '.nt89 .nt-item.tgt{outline:2px solid var(--td);outline-offset:1px}',
    '.nt89 .nt-toks .nt-item{width:28px;font-size:14px}',
    '.nt89 .nt-icorner{position:absolute;left:2px;bottom:2px;font-size:11px;color:var(--tw)}',
    '.nt89 .nt-gwrap{position:relative;margin:0 auto;width:100%}',
    '.nt89 .nt-over{position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:2;overflow:visible}',
    '.nt89 .nt-over polyline,.nt89 .nt-over line{stroke-linecap:round;stroke-linejoin:round}',
    '.nt89 .nt-trail{stroke:var(--fg);stroke-width:2;stroke-dasharray:2 5;opacity:.75}',
    '.nt89 .nt-path{stroke:var(--ta);stroke-width:3;opacity:.7}',
    '.nt89 .nt-los{stroke-width:2}',
    '.nt89 .nt-los.clear{stroke:var(--tsu)}',
    '.nt89 .nt-los.half{stroke:var(--tw)}',
    '.nt89 .nt-los.blocked{stroke:var(--td);stroke-dasharray:5 4}',
    '.nt89 .nt-legend{display:flex;flex-wrap:wrap;gap:4px 10px;margin-top:6px;padding:0 4px 2px;font-size:11px;color:var(--ts)}',
    '.nt89 .nt-lg{display:inline-flex;align-items:center;gap:4px}',
    '.nt89 .nt-sw .nt-ti,.nt89 .nt-sw .nt-ti.corner{position:static;font-size:11px}',
    // ネット空間
    '.nt89 .nt-net{display:flex;flex-direction:column;max-width:460px;margin:0 auto}',
    '.nt89 .nt-layer{display:grid;gap:8px}',
    '.nt89 .nt-node{border:1px solid var(--bds);background:var(--s2);border-radius:6px;padding:6px 7px;min-height:52px;min-width:0;cursor:pointer;display:flex;flex-direction:column;gap:5px}',
    '.nt89 .nt-node.ice{border-color:var(--td);background:var(--bgd)}',
    '.nt89 .nt-node.reach{border-style:dashed;border-color:var(--ta)}',
    '.nt89 .nt-node.reach:not(.ice){background:var(--bga)}',
    '.nt89 .nt-node.sel{outline:2px solid var(--ta);outline-offset:1px}',
    '.nt89 .nt-node.tgt{outline:2px solid var(--td);outline-offset:1px}',
    '.nt89 .nt-nh{display:flex;align-items:center;gap:4px;font-size:12px;min-width:0}',
    '.nt89 .nt-nh .ti{font-size:14px;color:var(--ts)}',
    '.nt89 .ice .nt-nh .ti,.nt89 .nt-ntag{color:var(--td)}',
    '.nt89 .nt-ntag{font-size:11px;font-weight:500}',
    '.nt89 .nt-nl{flex:1;min-width:0;overflow-wrap:anywhere}',
    '.nt89 .nt-nid{font-size:11px;color:var(--tm);font-family:var(--mono)}',
    '.nt89 .nt-toks{display:flex;flex-wrap:wrap;gap:4px}',
    '.nt89 .nt-toks .nt-tok{width:28px}',
    '.nt89 .nt-link{display:block;width:100%;height:14px}',
    '.nt89 .nt-link line{stroke:var(--bds);stroke-width:1.5}',
    // 行動パネル
    '.nt89 .nt-panel{border:1px solid var(--bd);border-radius:var(--rad);background:var(--s1);padding:10px;display:flex;flex-direction:column;gap:8px}',
    '.nt89 .nt-row{display:flex;flex-wrap:wrap;align-items:center;gap:6px}',
    '.nt89 .nt-actor{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-weight:500}',
    '.nt89 .nt-sub{font-size:12px;color:var(--ts);font-weight:400}',
    '.nt89 .nt-chip{display:inline-flex;align-items:center;gap:4px;min-height:32px;padding:5px 12px;border-radius:999px;border:1px solid var(--bd);background:var(--s1);color:var(--tp);font-size:13px;white-space:nowrap}',
    '.nt89 .nt-chip.on{background:var(--bga);border-color:var(--ta);color:var(--ta);font-weight:500}',
    '.nt89 .nt-seg{display:inline-flex;border:1px solid var(--bd);border-radius:999px;overflow:hidden}',
    '.nt89 .nt-seg .nt-chip{border:0;border-radius:0}',
    '.nt89 .nt-note{display:block;width:100%;font:inherit;font-size:16px;color:var(--tp);background:var(--s2);border:1px solid var(--bd);border-radius:6px;padding:6px 9px;outline:none}',
    '.nt89 .nt-note:focus{border-color:var(--ta)}',
    '.nt89 .nt-pv{background:var(--s2);border-radius:6px;padding:8px 10px;min-height:38px;overflow-wrap:anywhere}',
    '.nt89 .nt-hint{font-size:12px;color:var(--tm)}',
    '.nt89 .nt-det{display:flex;flex-direction:column;gap:1px;margin-top:4px;font-size:12px;color:var(--ts)}',
    '.nt89 .nt-chip.tgt{border-color:var(--td);background:var(--bgd);color:var(--td)}',
    '.nt89 .nt-items .nt-chip{font-size:12px;min-height:28px;padding:3px 10px}',
    '.nt89 .nt-sent{font-size:12px;color:var(--tsu)}',
    '.nt89 .nt-btns{display:flex;justify-content:flex-end;gap:6px}',
    '.nt89 .nt-btn{display:inline-flex;align-items:center;gap:5px;min-height:34px;padding:6px 14px;border-radius:999px;border:1px solid var(--bd);font-size:13px}',
    '.nt89 .nt-btn.go{background:var(--ta);border-color:var(--ta);color:var(--s1);font-weight:500}',
    '.nt89 .nt-btn:disabled{opacity:.4;cursor:default}',
    // ユニット一覧
    '.nt89 .nt-units{display:flex;flex-direction:column;gap:2px}',
    '.nt89 .nt-u{display:grid;grid-template-columns:minmax(0,7.5em) minmax(0,1fr) auto;align-items:center;gap:3px 8px;width:100%;padding:6px;border-radius:6px}',
    '.nt89 .nt-u.tgt{background:var(--bgd)}',
    '.nt89 .nt-u.down{opacity:.5}',
    '.nt89 .nt-un{display:flex;align-items:center;gap:5px;min-width:0;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    '.nt89 .nt-un .ti{font-size:12px;color:var(--ta)}',
    '.nt89 .nt-hp{display:flex;align-items:center;gap:6px;min-width:0}',
    '.nt89 .nt-bar{flex:1;min-width:30px;height:6px;border-radius:3px;background:var(--bgn);overflow:hidden}',
    '.nt89 .nt-bar>span{display:block;height:100%;border-radius:3px}',
    '.nt89 .lv-ok{background:var(--tsu)}',
    '.nt89 .lv-mid{background:var(--tw)}',
    '.nt89 .lv-low{background:var(--td)}',
    '.nt89 .nt-hpn{font-family:var(--mono);font-size:12px;color:var(--ts);white-space:nowrap}',
    '.nt89 .nt-meta{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--tm);font-family:var(--mono);white-space:nowrap}',
    '.nt89 .nt-sts{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:4px}',
    '.nt89 .nt-st{display:inline-flex;align-items:center;gap:3px;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--bg,var(--bgn));color:var(--fg,var(--ts))}',
    // 注意書き
    '.nt89 .nt-warn{background:var(--bgd);color:var(--td);border-radius:6px;padding:7px 9px;font-size:11px;display:flex;flex-direction:column;gap:2px}',
    '.nt89 .nt-fatal{background:var(--bgd);color:var(--td);border-radius:6px;padding:9px 11px;font-size:13px}'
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
    if (m.mode === 'grid') readMap(d, m);
    else readNet(d, m);
    readUnits(d, m);
    readItems(d, m);
    readOrder(d, m);
    m.acts = list(d.acts).map(String);
    if (!m.acts.length) m.acts = DEFAULT_ACTS[m.mode].concat(m.items.length ? ['拾う'] : []);
    return m;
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
        if (!TERRAIN[c]) { unknown[c] = true; c = '.'; }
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
      return names.map(function (nm, ni) {
        nm = String(nm);
        var ice = /^ICE\s*[:：]/i.test(nm);
        var node = {
          id: String(li + 1) + (names.length > 1 ? 'abcdefghij'.charAt(ni) : ''),
          name: nm,
          label: ice ? nm.replace(/^ICE\s*[:：]\s*/i, '') : nm,
          ice: ice,
          layer: li
        };
        m.nodes.push(node);
        m.nodeById[node.id] = node;
        return node;
      });
    });
  }

  function findNode(m, at) {
    if (at == null) return null;
    var s = half(at).trim();
    var low = s.toLowerCase();
    if (m.nodeById[low]) return m.nodeById[low];
    for (var i = 0; i < m.nodes.length; i++) {
      var n = m.nodes[i];
      if (n.name === s || n.label === s) return n;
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
      if (u.pos && !TERRAIN[m.cells[u.pos.y][u.pos.x]].walk) W.push(name + ' が通れないマス（' + u.place + '）にいます');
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

  function blocks(o, u) {
    if (o.down) return false;
    return o.team === 'npc' || o.team !== u.team;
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
        if (!TERRAIN[ch].walk) continue;
        var o = occ[coord(x, y)];
        if (o && blocks(o, u)) continue;
        var j = y * m.w + x;
        var c = cost[b] + TERRAIN[ch].walk * 1000 + (ch === '~' ? 1 : 0);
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

  function reachNet(m, u) {
    if (u.move == null || !u.place) return null;
    var hostile = {};
    m.units.forEach(function (o) { if (o !== u && o.place && blocks(o, u)) hostile[o.place] = true; });
    var dist = {};
    dist[u.place] = 0;
    var q = [u.place];
    while (q.length) {
      var id = q.shift();
      if (id !== u.place && hostile[id]) continue; // 敵のいるノードには入れるが、その先へは抜けられない
      var layer = m.nodeById[id].layer;
      [layer - 1, layer + 1].forEach(function (li) {
        (m.layers[li] || []).forEach(function (n) {
          if (dist[n.id] == null && dist[id] + 1 <= u.move) {
            dist[n.id] = dist[id] + 1;
            q.push(n.id);
          }
        });
      });
    }
    delete dist[u.place];
    return dist;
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
      if (m.cells[c.y][c.x] === '#') {
        res.kind = 'blocked';
        res.why = [coord(c.x, c.y) + 'の壁'];
        res.hits = [coord(c.x, c.y)];
        return res;
      }
    }
    for (i = 0; i < ln.corners.length; i++) {
      var k = ln.corners[i];
      if (m.cells[k[0].y][k[0].x] === '#' && m.cells[k[1].y][k[1].x] === '#') {
        res.kind = 'blocked';
        res.hits = [coord(k[0].x, k[0].y), coord(k[1].x, k[1].y)];
        res.why = [res.hits.join('と') + 'の壁の角'];
        return res;
      }
    }
    // 高所から高所でない相手を撃つと、半遮蔽（h）は効かない
    var overCover = m.cells[from.y][from.x] === '^' && m.cells[to.y][to.x] !== '^';
    ln.cells.forEach(function (c) {
      var key = coord(c.x, c.y);
      if (m.cells[c.y][c.x] === 'h' && !overCover && Math.abs(c.x - to.x) <= 1 && Math.abs(c.y - to.y) <= 1) {
        res.why.push(key + 'の遮蔽物');
        res.hits.push(key);
      }
      others.forEach(function (o) {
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

  // ---------------------------------------------------------------- 画面

  function Board(el, m) {
    this.el = el;
    this.m = m;
    var now = m.now ? m.byName[m.now] : null;
    var mine = m.units.filter(function (u) { return u.you; });
    this.mine = mine;
    this.actor = now && now.you ? now : (mine[0] || null);
    this.reset();
    var self = this;
    el.onclick = function (e) { self.click(e); };
    el.oninput = function (e) {
      if (!e.target.classList || !e.target.classList.contains('nt-note')) return;
      self.note = e.target.value;
      self.sent = false;
      self.refresh();
    };
  }

  Board.prototype.reset = function () {
    var m = this.m;
    this.move = null;
    this.target = null; // { unit: u } / { item: it } / { place: 'C4' }
    this.act = null;
    this.note = '';
    this.pick = 'move';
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
    var out = [];
    var path = this.movePath();
    if (path) {
      var m = this.m;
      var hazard = path.slice(1).some(function (p) { return m.cells[p.y][p.x] === '~'; });
      out.push('経路：' + path.map(function (p) { return coord(p.x, p.y); }).join('→') + (hazard ? '（危険地帯を通る）' : ''));
    } else if (this.move && this.m.mode === 'grid' && this.walk) {
      out.push('経路：なし（歩いてはたどり着けない）');
    }
    var own = this.ownSight();
    if (own) out.push('射線：' + sightText(own, true));
    var foe = this.enemySight();
    if (foe) out.push('敵からの射線：' + foe);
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
    if (d.cmd === 'send') { this.send(); return; }
    if (d.cmd === 'clear') { this.reset(); this.draw(); return; }
    if (d.actor != null) {
      this.actor = m.units[Number(d.actor)];
      this.reset();
      this.draw();
      return;
    }
    if (d.pick) {
      this.pick = d.pick;
    } else if (d.act != null) {
      var a = this.acts()[Number(d.act)];
      this.act = this.act === a ? null : a;
    } else if (d.unit != null) {
      this.tapUnit(m.units[Number(d.unit)]);
    } else if (d.item != null) {
      var it = m.items[Number(d.item)];
      this.target = this.isTargetItem(it) ? null : { item: it };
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
      return;
    }
    if (key === this.actor.place) { this.move = null; return; }
    if (m.mode === 'grid') {
      var p = parseCoord(key, m);
      if (!TERRAIN[m.cells[p.y][p.x]].walk) {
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
    this.draw();
  };

  Board.prototype.draw = function () {
    var m = this.m;
    var h = [];
    h.push('<div class="nt89">');
    h.push(this.headHtml());
    h.push(this.orderHtml());
    h.push('<div class="nt-board">' + (m.mode === 'grid' ? this.gridHtml() + this.legendHtml() : this.netHtml()) + '</div>');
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
  };

  // 補足の入力中は、プレビューと送信ボタンだけを書き換える（入力欄のフォーカスを奪わない）
  Board.prototype.refresh = function () {
    var pv = this.el.querySelector('.nt-pv');
    if (pv) pv.innerHTML = this.previewHtml();
    var go = this.el.querySelector('[data-cmd="send"]');
    if (go) go.disabled = !this.canSend();
  };

  Board.prototype.headHtml = function () {
    var m = this.m;
    var now = m.now ? m.byName[m.now] : null;
    return '<div class="nt-head"><i class="ti ti-' + (m.mode === 'net' ? 'network' : 'swords') + '"></i>' +
      '<span class="nt-title">' + (m.mode === 'net' ? 'NET　' : '') + esc(m.title) + '</span>' +
      (now && now.you ? '<span class="nt-badge">' + esc(now.name) + 'の手番</span>' : '') +
      (m.round ? '<span class="nt-round">R' + esc(m.round) + '</span>' : '') + '</div>';
  };

  Board.prototype.orderHtml = function () {
    var m = this.m;
    if (!m.order.length) return '';
    var parts = m.order.map(function (n, k) {
      var u = m.byName[n];
      var now = n === m.now;
      return (k ? '<span class="nt-sep">›</span>' : '') +
        '<span class="nt-oc' + (now ? ' now' : '') + (u && u.down ? ' down' : '') + (u ? ' c-' + u.color : '') + '">' +
        (now ? '<i class="ti ti-player-play"></i>' : '<span class="nt-dot"></span>') + esc(n) + '</span>';
    });
    return '<div class="nt-order"><span class="nt-k">行動順</span>' + parts.join('') + '</div>';
  };

  Board.prototype.tokHtml = function (u, ghost) {
    var cls = 'nt-tok c-' + u.color;
    if (ghost) return '<span class="' + cls + ' ghost">' + esc(u.mark) + '</span>';
    if (u === this.actor) cls += ' me';
    if (this.isTargetUnit(u)) cls += ' tgt';
    if (u.down) cls += ' down';
    return '<button type="button" class="' + cls + '" data-unit="' + u.i + '" title="' + esc(u.name) + '" aria-label="' + esc(u.name) + '">' + esc(u.mark) + '</button>';
  };

  Board.prototype.unitsAt = function (key) {
    return this.m.units.filter(function (u) { return u.place === key; });
  };

  Board.prototype.gridHtml = function () {
    var m = this.m;
    var h = [];
    // 描くたびに 1 回だけ数える（マスごとに数え直さない）
    this.sightNow = this.ownSight();
    this.fromCells = {};
    var self = this;
    m.units.forEach(function (u) { if (u.from) self.fromCells[coord(u.from[0].x, u.from[0].y)] = true; });
    // 座標の目盛りは出さない（盤を広く取るため）。座標は送る文とタップしたマスの title に出る
    h.push('<div class="nt-gwrap" style="max-width:' + (m.w * 56) + 'px">');
    h.push('<div class="nt-grid" style="grid-template-columns:repeat(' + m.w + ',minmax(0,1fr))">');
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

  // 盤の上に重ねる線: 前のターンの跡・宣言中の移動の経路・射線
  Board.prototype.overlaySvg = function () {
    var m = this.m;
    var self = this;
    var parts = [];
    var NS = ' fill="none" vector-effect="non-scaling-stroke"';
    var pts = function (arr) {
      return arr.map(function (p) { return (p.x + 0.5) + ',' + (p.y + 0.5); }).join(' ');
    };
    m.units.forEach(function (u) {
      var tr = self.trail(u);
      if (tr && tr.length > 1) parts.push('<polyline class="nt-trail c-' + u.color + '" points="' + pts(tr) + '"' + NS + '/>');
    });
    var path = this.movePath();
    if (path && path.length > 1) parts.push('<polyline class="nt-path" points="' + pts(path) + '"' + NS + '/>');
    var s = this.sightNow;
    if (s) {
      var a = this.posOf(this.actor);
      var b = this.targetPos();
      parts.push('<line class="nt-los ' + s.kind + '" x1="' + (a.x + 0.5) + '" y1="' + (a.y + 0.5) + '" x2="' + (b.x + 0.5) + '" y2="' + (b.y + 0.5) + '"' + NS + '/>');
    }
    if (!parts.length) return '';
    return '<svg class="nt-over" viewBox="0 0 ' + m.w + ' ' + m.h + '" preserveAspectRatio="none" aria-hidden="true">' + parts.join('') + '</svg>';
  };

  Board.prototype.itemsAt = function (key) {
    return this.m.items.filter(function (it) { return it.place === key; });
  };

  Board.prototype.itemHtml = function (it) {
    return '<button type="button" class="nt-item' + (this.isTargetItem(it) ? ' tgt' : '') + '" data-item="' + it.i + '" title="' + esc(it.name) + '" aria-label="' + esc(it.name) + '"><i class="ti ti-' + esc(it.icon) + '"></i></button>';
  };

  Board.prototype.cellHtml = function (x, y) {
    var m = this.m;
    var self = this;
    var key = coord(x, y);
    var t = TERRAIN[m.cells[y][x]];
    var us = this.unitsAt(key);
    var its = this.itemsAt(key);
    var ghost = this.actor && this.move === key;
    var n = us.length + (ghost ? 1 : 0);
    var s = this.sightNow;
    var cls = 'nt-cell t-' + t.cls;
    if ((n || its.length) > 1) cls += ' multi';
    if (this.reach && this.reach[key] != null) cls += ' reach';
    if (this.move === key) cls += ' sel';
    if (this.isTargetPlace(key)) cls += ' tgt';
    if (this.fromCells[key] && !n) cls += ' from';
    if (s && s.hits.indexOf(key) >= 0) cls += ' hit' + (s.kind === 'blocked' ? ' blk' : '');
    var inner = '';
    if (t.icon) inner += '<i class="ti ti-' + t.icon + ' nt-ti' + (t.walk ? ' corner' : '') + '"></i>';
    // 人がいるマスの物は隅の小さな印だけ（下の一覧からタップできる）
    if (n) inner += its.length ? '<i class="ti ti-' + esc(its[0].icon) + ' nt-icorner"></i>' : '';
    else inner += its.map(function (it) { return self.itemHtml(it); }).join('');
    inner += us.map(function (u) { return self.tokHtml(u); }).join('');
    if (ghost) inner += this.tokHtml(this.actor, true);
    if (this.isTargetPlace(key) && !n && !its.length) inner += '<i class="ti ti-crosshair nt-mk"></i>';
    return '<div class="' + cls + '" data-cell="' + key + '" title="' + key + ' ' + t.name + '">' + inner + '</div>';
  };

  Board.prototype.legendHtml = function () {
    var m = this.m;
    var used = {};
    m.cells.forEach(function (r) { r.forEach(function (c) { used[c] = true; }); });
    var items = Object.keys(TERRAIN).filter(function (c) { return c !== '.' && used[c]; }).map(function (c) {
      var t = TERRAIN[c];
      return '<span class="nt-lg"><span class="nt-sw t-' + t.cls + '">' + (t.icon ? '<i class="ti ti-' + t.icon + ' nt-ti"></i>' : '') + '</span>' + t.name + '</span>';
    });
    if (this.reach) items.push('<span class="nt-lg"><span class="nt-sw" style="background:var(--bga)"></span>移動できる範囲</span>');
    return items.length ? '<div class="nt-legend">' + items.join('') + '</div>' : '';
  };

  Board.prototype.netHtml = function () {
    var self = this;
    var m = this.m;
    var h = ['<div class="nt-net">'];
    m.layers.forEach(function (L, li) {
      if (li) h.push(linkSvg(m.layers[li - 1].length, L.length));
      h.push('<div class="nt-layer" style="grid-template-columns:repeat(' + L.length + ',minmax(0,1fr))">');
      L.forEach(function (n) { h.push(self.nodeHtml(n)); });
      h.push('</div>');
    });
    h.push('</div>');
    return h.join('');
  };

  Board.prototype.nodeHtml = function (n) {
    var self = this;
    var cls = 'nt-node' + (n.ice ? ' ice' : '');
    if (this.reach && this.reach[n.id] != null) cls += ' reach';
    if (this.move === n.id) cls += ' sel';
    if (this.isTargetPlace(n.id)) cls += ' tgt';
    var icon = n.ice ? 'shield-lock' : (n.layer === 0 ? 'door-enter' : 'server');
    var toks = this.unitsAt(n.id).map(function (u) { return self.tokHtml(u); }).join('') +
      this.itemsAt(n.id).map(function (it) { return self.itemHtml(it); }).join('');
    if (this.actor && this.move === n.id) toks += this.tokHtml(this.actor, true);
    if (this.isTargetPlace(n.id)) toks += '<i class="ti ti-crosshair nt-mk" style="color:var(--td);font-size:15px"></i>';
    return '<div class="' + cls + '" data-node="' + n.id + '">' +
      '<div class="nt-nh"><i class="ti ti-' + icon + '"></i>' + (n.ice ? '<span class="nt-ntag">ICE</span>' : '') +
      '<span class="nt-nl">' + esc(n.label) + '</span><span class="nt-nid">' + n.id + '</span></div>' +
      (toks ? '<div class="nt-toks">' + toks + '</div>' : '') + '</div>';
  };

  // 上の層の全ノードと下の層の全ノードをつなぐ線
  function linkSvg(a, b) {
    var xs = [];
    var lines = [];
    var i;
    for (i = 0; i < a; i++) { xs.push((i + 0.5) / a * 100); lines.push([xs[xs.length - 1], 0, xs[xs.length - 1], 7]); }
    for (i = 0; i < b; i++) { xs.push((i + 0.5) / b * 100); lines.push([xs[xs.length - 1], 7, xs[xs.length - 1], 14]); }
    var lo = Math.min.apply(null, xs);
    var hi = Math.max.apply(null, xs);
    if (hi > lo) lines.push([lo, 7, hi, 7]);
    return '<svg class="nt-link" viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden="true">' + lines.map(function (l) {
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

  Board.prototype.previewHtml = function () {
    var d = this.declaration();
    var h = '';
    if (this.needAct()) {
      h = '<span class="nt-hint">行動を選んでください（対象：' + esc(this.targetName()) + '）</span>';
    } else if (d) {
      h = esc(d);
    } else {
      h = '<span class="nt-hint">' + (this.m.mode === 'grid' ? 'マス' : 'ノード') + 'をタップで移動先、相手や物をタップで対象。行動を選んで送信</span>';
    }
    if (d || this.target || this.move) {
      var det = this.details();
      if (det.length) h += '<div class="nt-det">' + det.map(function (l) { return '<span>' + esc(l) + '</span>'; }).join('') + '</div>';
    }
    if (this.move && this.reach && this.reach[this.move] == null) {
      h += '<div class="nt-hint"><i class="ti ti-alert-circle"></i> 移動力の外です（判定は GM）</div>';
    }
    if (this.sent) h += '<div class="nt-sent"><i class="ti ti-check"></i> 送信しました</div>';
    return h;
  };

  Board.prototype.panelHtml = function () {
    var u = this.actor;
    if (!u) return '';
    var self = this;
    var m = this.m;
    var h = ['<div class="nt-panel">'];
    if (this.mine.length > 1) {
      h.push('<div class="nt-row"><span class="nt-k">操作</span>' + this.mine.map(function (o) {
        return '<button type="button" class="nt-chip' + (o === u ? ' on' : '') + '" data-actor="' + o.i + '">' + esc(o.name) + '</button>';
      }).join('') + '</div>');
    }
    var sub = [];
    if (u.place) sub.push(m.mode === 'grid' ? u.place : this.placeName(u.place));
    if (u.move != null) sub.push('移動 ' + u.move);
    h.push('<div class="nt-actor c-' + u.color + '"><span class="nt-dot"></span>' + esc(u.name) +
      (sub.length ? '<span class="nt-sub">' + esc(sub.join(' ・ ')) + '</span>' : '') +
      (m.now === u.name ? '<span class="nt-badge">手番</span>' : '') + '</div>');
    h.push('<div class="nt-row"><span class="nt-k">タップで</span><span class="nt-seg">' +
      '<button type="button" class="nt-chip' + (this.pick === 'move' ? ' on' : '') + '" data-pick="move"><i class="ti ti-map-pin"></i>移動先</button>' +
      '<button type="button" class="nt-chip' + (this.pick === 'target' ? ' on' : '') + '" data-pick="target"><i class="ti ti-crosshair"></i>対象</button>' +
      '</span></div>');
    h.push('<div class="nt-row">' + this.acts().map(function (a, k) {
      return '<button type="button" class="nt-chip' + (self.act === a ? ' on' : '') + '" data-act="' + k + '">' + esc(a) + '</button>';
    }).join('') + '</div>');
    h.push('<input class="nt-note" type="text" placeholder="補足（任意）　例：頭を狙う" value="' + esc(this.note) + '">');
    h.push('<div class="nt-pv">' + this.previewHtml() + '</div>');
    h.push('<div class="nt-btns"><button type="button" class="nt-btn" data-cmd="clear"><i class="ti ti-arrow-back-up"></i>取り消し</button>' +
      '<button type="button" class="nt-btn go" data-cmd="send"' + (this.canSend() ? '' : ' disabled') + '><i class="ti ti-send"></i>送信</button></div>');
    h.push('</div>');
    return h.join('');
  };

  Board.prototype.unitsHtml = function () {
    var self = this;
    var m = this.m;
    if (!m.units.length) return '';
    return '<div class="nt-units">' + m.units.map(function (u) {
      var cls = 'nt-u c-' + u.color + (u.down ? ' down' : '') + (self.isTargetUnit(u) ? ' tgt' : '');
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
      if (u.armor != null) meta.push('<span><i class="ti ti-shield"></i> ' + u.armor + '</span>');
      var st = u.status.slice();
      if (u.down && st.indexOf('戦闘不能') < 0) st.unshift('戦闘不能');
      var sts = st.length ? '<span class="nt-sts">' + st.map(function (s) {
        var k = STATUS[s];
        if (s === '戦闘不能') k = ['x', 'danger'];
        return '<span class="nt-st' + (k ? ' c-' + k[1] : '') + '">' + (k ? '<i class="ti ti-' + k[0] + '"></i>' : '') + esc(s) + '</span>';
      }).join('') + '</span>' : '';
      return '<button type="button" class="' + cls + '" data-unit="' + u.i + '">' +
        '<span class="nt-un"><span class="nt-dot"></span>' + esc(u.name) + (u.you ? '<i class="ti ti-user"></i>' : '') + '</span>' +
        hp + '<span class="nt-meta">' + meta.join('') + '</span>' + sts + '</button>';
    }).join('') + '</div>';
  };

  Board.prototype.itemsHtml = function () {
    var self = this;
    var m = this.m;
    if (!m.items.length) return '';
    return '<div class="nt-row nt-items"><span class="nt-k">アイテム</span>' + m.items.map(function (it) {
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
      el.innerHTML = '<div class="nt89"><div class="nt-fatal"><i class="ti ti-alert-triangle"></i> 盤面データを読めません：' + esc(e.message) + '</div></div>';
      return null;
    }
    var b = new Board(el, m);
    b.draw();
    return b;
  }

  root.NT89 = { version: VERSION, render: render, parse: normalize };
})(typeof window !== 'undefined' ? window : this);
