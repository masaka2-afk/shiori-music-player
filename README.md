# しおりちゃんの音楽室

安芸灘しおりと、とびしま海道の景色を一緒に楽しむ静的ミュージックプレイヤーです。全27曲を「安芸灘しおり」10曲、「不思議な絵巻1」12曲、「不思議な絵巻2」13曲から選べます。両巻に共通する8曲は「すべての曲」に一度だけ並びます。絵巻の音源は、公開中の絵巻サイトから再生します。

## 主な機能

- 再生・一時停止・前後の曲・シーク・音量
- シャッフル、全曲リピート、1曲リピート
- 曲一覧から直接再生
- 曲ごとのジャケット切り替え、フェード、緩やかなズーム、テーマカラー
- Media Session対応（対応ブラウザではロック画面・通知欄から操作）
- 前回の曲・再生位置・音量を端末内に保存
- `?track=shiokaze-no-yoru` のようなURLから特定の曲を直接表示
- `?album=2` で『絵巻2』の13曲を表示。アルバム内の曲を指定する場合は `?album=2&track=emaki-ohayo` のように併用できます。
- PWA（ホーム画面への追加）、キーボード操作、レスポンシブ表示
- 音源・画像の読み込み失敗時の表示と、初回操作前の自動再生なし

## ディレクトリ構成

```text
.
├─ app.js                       # 画面と再生処理
├─ data/tracks.json             # 曲・アルバム・プレイリストのカタログ
├─ config/site.json             # カタログパス、音源／画像の基準URL、保存設定
├─ assets/audio/                # 現在のMP3
├─ assets/images/               # 元画像（削除しない）
├─ assets/images/optimized/     # WebP軽量版（画面で使用）
├─ manifest.webmanifest         # PWA設定
└─ sw.js                        # オフライン対応用のService Worker
```

## ローカル確認

ファイルを直接開かず、リポジトリのルートでHTTPサーバーを起動してください。

```bash
python3 -m http.server 8080
```

ブラウザで `http://localhost:8080/` を開きます。Node.jsやビルドツールは不要です。

## 新曲の追加方法

1. 音源を `assets/audio/` に追加する（または後述の外部URLを設定する）。
2. ジャケットの元画像を `assets/images/` に保存し、画面用のWebPを `assets/images/optimized/` に作成する。元画像は残します。
3. `data/tracks.json` の `tracks` 配列へ1件追加する。最低限 `id`, `title`, `audio`, `cover`, `order`, `published` を設定し、`version`, `artist`, `albumId`, `duration`, `themeColors`, `objectPosition`, `location` なども登録できます。
4. `id` はURL指定に使える英数字のスラッグにします。例: `?track=new-song-id`

`published` を `false` にするとデータを残したまま非公開にできます。歌詞は必要な曲だけ `lyrics` フィールドを追加し、舞台情報は `location.spotId`、`location.name`、`location.digitalGuideUrl` を使って後からDigital Guideと接続できます。アルバムや季節別プレイリストは、同じJSONの `albums` と `playlists` に追加できます。

通常のアルバムでは曲の `albumId` と `order` を使います。複数のアルバムで同じ曲を使う場合は、絵巻2のようにアルバムの `trackIds` に収録する全曲のIDを曲順どおりに並べます。公開時には `index.html` のCSSとJS、`app.js` の曲目取得、`sw.js` の `RELEASE` を同じ新しい版名に更新します。

## 音源を外部ストレージ／CDNへ移す場合

`config/site.json` の `assetBaseUrl.audio` を、末尾 `/` 付きの外部基準URLへ変更します。

```json
{
  "assetBaseUrl": {
    "audio": "https://cdn.example.com/shiori/audio/",
    "covers": "assets/images/optimized/",
    "coverFallbacks": "assets/images/"
  }
}
```

各曲の `audio` を完全URL（`https://...`）にすれば、基準URLを使わず曲単位で切り替えることもできます。外部ストレージ側では、GitHub Pagesからの読み込みを許可するCORS設定が必要です。今回、外部サービスの契約や導入はしていません。

## GitHub Pages

`.github/workflows/pages.yml` による静的配信です。`main` へpushするとGitHub ActionsがPagesへデプロイします。相対URLで構成しているため、`https://<account>.github.io/<repository>/` のサブパスでも動作します。

## 注意

ブラウザの仕様上、最初の再生は必ず利用者のタップ／クリックが必要です。公開リポジトリに置く音源は、公開許諾済みのものだけを使用してください。
