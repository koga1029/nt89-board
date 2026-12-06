// プレビュー用のサンプル盤面。README のサンプルと同じもの
window.NT89_SAMPLES = {
  '市街地の銃撃戦': {
    "title": "歌舞伎町3丁目・裏路地",
    "round": 2,
    "map": [
      "##......",
      "#..hh...",
      "#.....+.",
      "...##.^^",
      "...##.^^",
      "~~..:..."
    ],
    "units": [
      { "name": "ライム", "side": "pc", "at": "B6", "hp": "18/25", "armor": 3, "move": 4, "you": true },
      { "name": "ガンマ", "side": "ally", "at": "C6", "hp": "20/20", "armor": 2 },
      { "name": "チンピラA", "side": "foe", "at": "F2", "hp": "8/12", "dmg": 4, "status": ["出血"] },
      { "name": "チンピラB", "side": "foe", "at": "E3", "hp": "12/12", "from": "H3" },
      { "name": "ドローン", "side": "foe", "at": "H4", "hp": "5/5", "status": ["照準"] },
      { "name": "屋台の店主", "side": "npc", "at": "B3" }
    ],
    "items": [
      { "name": "弾薬箱", "at": "C2" },
      { "name": "救急キット", "at": "G6", "icon": "first-aid-kit" }
    ],
    "order": ["ライム", "チンピラA", "ガンマ", "ドローン", "チンピラB"],
    "now": "ライム",
    "acts": ["射撃", "格闘", "ハック", "隠れる", "拾う", "アイテム"]
  },

  'ネット空間のICE戦': {
    "mode": "net",
    "title": "経理サーバ（荒巻系列）",
    "round": 1,
    "net": [
      "入口",
      { "name": "外周パス", "kind": "関門", "dv": 13, "open": true },
      ["制御:カメラ制御", "データ:社員名簿"],
      { "name": "管理パス", "kind": "関門", "dv": 15 },
      { "name": "経理データ", "kind": "データ", "goal": true }
    ],
    "units": [
      { "name": "ライム", "side": "pc", "at": "2", "hp": "18/25", "dmg": 3, "move": 2, "you": true },
      { "name": "番犬", "side": "ice", "at": "2", "hp": "15/15", "status": ["追跡"] },
      { "name": "迷路", "side": "ice", "at": "4", "hp": "20/20" }
    ],
    "items": [
      { "name": "管理者パスワード", "at": "3b", "icon": "key" }
    ],
    "order": ["番犬", "ライム"],
    "now": "ライム",
    "acts": ["攻撃プログラム", "解除", "潜伏", "ハック", "切断"]
  },

  'GMの決まり（下水道）': {
    "title": "旧・地下鉄の排水路",
    "round": 1,
    "rules": {
      "terrain": {
        "w": { "name": "水路", "look": "rough", "walk": 2, "icon": "ripple", "warn": "水に入る（足音が立つ）" },
        "=": { "name": "鉄格子", "look": "wall", "icon": "fence", "sight": "通る" },
        "o": { "name": "配管", "look": "cover", "icon": "barrel" }
      },
      "cover": "line",
      "status": { "ずぶ濡れ": ["droplet", "accent"] }
    },
    "map": [
      "..........",
      "###==###..",
      "....o..o..",
      "wwwwwwwwww",
      "....o.....",
      ".........."
    ],
    "units": [
      { "name": "ライム", "side": "pc", "at": "D6", "hp": "20/25", "move": 4, "you": true, "status": ["ずぶ濡れ"] },
      { "name": "下水の番人", "side": "foe", "at": "I1", "hp": "14/14" },
      { "name": "ドローン", "side": "foe", "at": "D1", "hp": "5/5", "status": ["照準"] }
    ],
    "order": ["ライム", "下水の番人", "ドローン"],
    "now": "ライム",
    "acts": ["射撃", "格闘", "ハック", "隠れる"]
  },

  '屋上の待ち伏せ': {
    "title": "旧・新宿第七ビル 屋上",
    "round": 3,
    "map": [
      "^^^^......",
      "^^^^..h...",
      "....#.h...",
      "....#.....",
      "..h...::..",
      "..h...::..",
      "......##+#",
      "~~~......."
    ],
    "units": [
      { "name": "ライム", "side": "pc", "at": "C4", "hp": "9/25", "armor": 3, "move": 4, "you": true, "status": ["出血", "伏せ"] },
      { "name": "ジン", "side": "pc", "at": "D6", "hp": "22/22", "armor": 4, "move": 5, "you": true },
      { "name": "スナイパー", "side": "foe", "at": "B1", "hp": "14/14", "armor": 2, "status": ["照準"] },
      { "name": "警備1", "side": "foe", "at": "H2", "hp": "0/16", "dmg": 5 },
      { "name": "警備2", "side": "foe", "at": "J5", "hp": "11/16", "status": ["炎上"], "from": ["I7", "I6", "J6"] },
      { "name": "人質", "side": "npc", "at": "I8", "status": ["拘束"] }
    ],
    "items": [
      { "name": "時限爆弾", "at": "F3", "icon": "bomb" },
      { "name": "狙撃銃", "at": "B1", "icon": "crosshair" }
    ],
    "order": ["スナイパー", "ジン", "警備2", "ライム", "警備1"],
    "now": "ジン",
    "acts": ["射撃", "格闘", "ハック", "隠れる", "応急手当", "アイテム"]
  }
};
