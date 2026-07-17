# ルナ君への公開引き継ぎ

このリポジトリは、静的HTML/CSS/JavaScriptの「しおりちゃんの音楽室」です。音源10曲と、元画像を残したWebP軽量版を同梱しています。曲データは `data/tracks.json`、音源・画像の基準URLは `config/site.json` に分離しています。

1. `data/tracks.json` に曲を追加
2. GitHubの `main` へpush
3. `.github/workflows/pages.yml` がGitHub Pagesへデプロイ
4. Digital Guideの「しおりアプリ」に公開URLを追加

Digital Guideへの登録例（実際のデータ構造に合わせて調整）:

```ts
{
  name: "しおりちゃんの音楽室",
  description: "島の音楽を聴こう♪",
  icon: "🎧",
  url: "https://masaka2-afk.github.io/shiori-music-player/"
}
```

注意: ブラウザの仕様上、最初の再生は必ず利用者のタップが必要です。音源は公開リポジトリに置くため、公開許諾済みのものだけを使用してください。
