# NT89 battle board

サイバーパンク TRPG「ネオ東京2089」の戦闘盤面を、claude.ai のチャット欄（インラインウィジェット）に描くための
依存なしのバニラ JS ライブラリ。

GM（Claude）は毎ターン **盤面 JSON ＋ 数行の呼び出しコード** だけを書けばよい。
描画エンジンは jsDelivr から読むので、見た目がターンごとにぶれず、チャットの量も 1 ターン 600 トークンほどで済む。

- グリッドマップ（地形・遮蔽・高所・危険地帯）と、ネット空間（ICE 戦）の層ノード図
- ユニット（PC / 味方 / 敵 / ICE / 中立、HP、装甲、状態異常）と行動順
- タップで「移動先・対象・行動」を選び、`sendPrompt()` でチャットに宣言を送る
- ダイスは振らない。判定はすべて GM

## 呼び出し

```html
<div id="nt-board"></div>
<script src="https://cdn.jsdelivr.net/gh/koga1029/nt89-board@v1.0.0/dist/battle.min.js"></script>
<script>NT89.render('#nt-board', { ...盤面JSON... })</script>
```

URL は必ず**タグ（`@v1.0.0`）かコミットで固定**する。ブランチ指定（`@main`）は jsDelivr のキャッシュが残り、
更新が反映されたりされなかったりする。

`NT89.render(描画先, 盤面)` の盤面は、オブジェクトでも JSON 文字列でもよい。

## 盤面 JSON（要約）

全部の仕様は [docs/spec.md](docs/spec.md)。

| キー | 意味 |
| --- | --- |
| `mode` | `"grid"`（既定）か `"net"` |
| `title` / `round` | 見出し / ラウンド数 |
| `map` | grid の地形。1 行 1 文字列。`.`床 `#`壁 `h`半遮蔽 `^`高所 `~`危険 `:`悪路 `+`扉 |
| `net` | net の層。`["入口", "ICE:番犬", ["分岐A", "分岐B"], "奥"]` |
| `units` | `{"name","side","at","hp","armor","move","status","you"}`。必須は name / side / at |
| `order` / `now` | 行動順（名前の配列）/ いま行動する人 |
| `acts` | 行動ボタンの並び |

- 座標は **列 A〜・行 1〜（上が 1）**。`"C4"`。
- side は `pc` `ally` `foe` `ice` `npc`。
- hp は `"18/25"`。0 以下で戦闘不能の見た目。
- **`you: true` の人だけ行動パネルが出る**（パーティ全員に付ければ全員操作できる）。
- 書き間違いがあっても描画は止めず、盤の下に赤い注意書きを出す。

## サンプル

### 1. 市街地の銃撃戦

```json
{
  "title": "歌舞伎町3丁目・裏路地",
  "round": 2,
  "map": ["##......", "#..hh...", "#.....+.", "...##.^^", "...##.^^", "~~..:..."],
  "units": [
    {"name": "ライム", "side": "pc", "at": "B6", "hp": "18/25", "armor": 3, "move": 4, "you": true},
    {"name": "ガンマ", "side": "ally", "at": "C6", "hp": "20/20", "armor": 2},
    {"name": "チンピラA", "side": "foe", "at": "F2", "hp": "8/12", "status": ["出血"]},
    {"name": "チンピラB", "side": "foe", "at": "E3", "hp": "12/12"},
    {"name": "ドローン", "side": "foe", "at": "H4", "hp": "5/5", "status": ["照準"]},
    {"name": "屋台の店主", "side": "npc", "at": "A3"}
  ],
  "order": ["ライム", "チンピラA", "ガンマ", "ドローン", "チンピラB"],
  "now": "ライム",
  "acts": ["射撃", "格闘", "ハック", "隠れる", "アイテム"]
}
```

### 2. ネット空間の ICE 戦

```json
{
  "mode": "net",
  "title": "経理サーバ（荒巻系列）",
  "round": 1,
  "net": ["入口", "ICE:番犬", ["カメラ制御", "ICE:迷路"], "データ庫"],
  "units": [
    {"name": "ライム", "side": "pc", "at": "2", "hp": "18/25", "move": 1, "you": true},
    {"name": "番犬", "side": "ice", "at": "2", "hp": "15/15", "status": ["追跡"]},
    {"name": "迷路", "side": "ice", "at": "3b", "hp": "20/20"}
  ],
  "order": ["番犬", "ライム"],
  "now": "ライム",
  "acts": ["攻撃プログラム", "解除", "潜伏", "切断"]
}
```

### 3. 屋上の待ち伏せ（2 人を操作・高所・戦闘不能）

```json
{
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
    {"name": "ライム", "side": "pc", "at": "C4", "hp": "9/25", "armor": 3, "move": 4, "you": true, "status": ["出血", "伏せ"]},
    {"name": "ジン", "side": "pc", "at": "D6", "hp": "22/22", "armor": 4, "move": 5, "you": true},
    {"name": "スナイパー", "side": "foe", "at": "B1", "hp": "14/14", "armor": 2, "status": ["照準"]},
    {"name": "警備1", "side": "foe", "at": "H2", "hp": "0/16"},
    {"name": "警備2", "side": "foe", "at": "J5", "hp": "11/16", "status": ["炎上"]},
    {"name": "人質", "side": "npc", "at": "I8", "status": ["拘束"]}
  ],
  "order": ["スナイパー", "ジン", "警備2", "ライム", "警備1"],
  "now": "ジン",
  "acts": ["射撃", "格闘", "ハック", "隠れる", "応急手当", "アイテム"]
}
```

## プレビュー

チャット側の CSS 変数を仮に定義したページで、ライト / ダークと 380px / 640px 幅を切り替えて確かめられる。
JSON を書き換えるとその場で描き直し、`sendPrompt` で送られた文は吹き出しで並ぶ。

```powershell
python -m http.server 8089 --directory nt89-board
```

`http://localhost:8089/preview/` を開く。`?dark=1` `?wide=1` `?min=1`（minify 版で見る）も使える。

## 構成

| パス | 中身 |
| --- | --- |
| `src/battle.js` | 本体（読める版。これを直す） |
| `dist/battle.min.js` | 配信する minify 版（`npm run build` で作る） |
| `dist/battle.js` | 配信用の読める版（同じく build で写す） |
| `preview/` | ローカル確認用のページとサンプル |
| `docs/spec.md` | 盤面 JSON の仕様 |
| `docs/gm-memo.md` | チャット側の GM（Claude）に渡す使い方メモ |

## ウィジェットの制約に合わせたこと

- 外部読み込みは jsDelivr の 1 本だけ。CSS は本体が `<style>` を 1 つ差し込む
- 色はすべてチャット側の CSS 変数（無い環境用の既定値つき）。ライト / ダークは自動で追従する
- グラデーション・影・ぼかし・グローなし。文字は 11px 以上、太さは 400 / 500 だけ
- `position: fixed`・入れ子のスクロールなし。高さは中身なり
- アイコンは Tabler Icons（outline）の `<i class="ti ti-…">`

## 更新して配信し直す

1. `src/battle.js` を直し、プレビューで確かめる
2. `src/battle.js` 冒頭と `package.json` の版を上げる（例: 1.0.1）
3. `npm run build`
4. コミットして、新しいタグ（`v1.0.1`）を打って push
5. GM 用メモの URL の `@v1.0.0` を新しいタグに書き換える

**一度打ったタグは付け直さない。**jsDelivr はタグの中身を長くキャッシュするので、同じ名前で中身を変えても届かない。

## ライセンス

MIT
