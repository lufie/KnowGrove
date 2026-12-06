# KnowGrove

[English](https://github.com/lufie/KnowGrove/blob/main/README.md) · [简体中文](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.zh-CN.md) · [繁體中文](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.zh-TW.md) · **日本語** · [한국어](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.ko.md) · [Deutsch](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.de.md) · [Français](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.fr.md) · [Español](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.es.md) · [Português (Brasil)](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.pt-BR.md) · [Русский](https://github.com/lufie/KnowGrove/blob/main/docs/locales/README.ru.md)

KnowGrove は、収集した資料を整理しきれない人のための、ローカルファーストな Obsidian ナレッジワークフローです。原資料を Vault に保ち、構造を抽出し、トピックや根拠へ結び付け、再利用できる成果へ変えます。

[Obsidian にインストール](https://community.obsidian.md/plugins/knowgrove) · リンクを貼り付ければノートとして保存できます。AI の設定は不要です。

現在のソースバージョン：`2.9.4`

## 資料から成果までを一つの流れで

| 収集 | 処理 | 整理 | 作成 |
| --- | --- | --- | --- |
| 記事、リンク、ローカル音声・動画、録音、画像を保存します。 | Web 本文を抽出し、画像を構造化 Markdown に変換し、音声・動画を文字起こしします。 | あとで読む、プロパティ、トピック、コメント、ブロック参照、根拠をまとめます。 | 選んだ資料からアウトライン、レポート、長文、媒体別原稿を作成します。 |

Vault が常に唯一の正本です。KnowGrove はクライアント側のテレメトリを収集せず、選択したローカルツールまたは互換プロバイダーだけが対象コンテンツを処理します。

## 主な機能

- **あとで読む**：受信トレイを一元化し、未読／既読を切り替え、文末まで読んだノートを自動で既読にできます。
- **ブラウザー／モバイル取り込み**：記事、動画、リンク、短い音声メモを Vault に保存します。
- **Mac で Markdown をダブルクリック**：設定でこの機能を有効にすると、開くためのアプリをバックグラウンドで導入し、`.md` と `.markdown` を Obsidian に関連付けてシステム結果を確認します。macOS が自動変更を拒否した場合だけ一度確認を表示し、その後ユーザーが選んだ別の既定アプリを勝手に取り戻しません。
- **コンテンツ処理**：記事内の画像を保持し、動画では字幕を優先します。字幕がない場合はローカル音声認識を使用します。
- **AI画像テキスト化**：1枚またはノート内の全画像を変換し、表や構造化テキストを元画像の直下に保存します。バックグラウンドで実際の処理段階を表示し、安全なキャンセルと結果位置への移動に対応します。
- **Wordライクなライブプレビュー編集**：見出し、リスト、タスク、画像、コードブロック、表の書式を保ったまま編集できます。選択範囲の空行削除では GFM 表の境界を保持・修復し、ライブプレビューと閲覧表示の両方で表を維持します。
- **高速で復旧可能な取り込み**：ブラウザー取り込みは重い処理キューに入る前に、開ける最小 Markdown を作成して読み戻します。AI やメディア処理はバックグラウンドで続行します。
- **長文ナビゲーション**：見出し一覧の先頭と末尾に到達でき、ファイル位置ボタンを常に表示しながら本文のスクロール操作を妨げません。
- **プロパティ管理**：種類、ライフサイクル状態、分野、トピック、追跡可能な出典情報を一つの簡潔な規格で管理します。移行はプレビューして確認し、未知のプロパティやユーザー本文を上書きしません。
- **トピックと調査**：すべてのトピックと関連資料を検索し、分野、トピック、調査課題を整理します。
- **コメントとブロック参照**：選択範囲にコメントし、Obsidian 標準のブロック埋め込みで再利用します。
- **根拠に基づく執筆**：選択した資料からアウトライン、レポート、長文、媒体別原稿を作成します。
- **安全な添付ファイル整理**：以前参照されていた添付ファイルだけを追跡し、最後の参照が消えたときに確認してから Obsidian のゴミ箱へ移動します。

## 言語とデータ

表示言語は Obsidian の設定に従います。ノート名、パス、コメント、分野、トピック、プロパティ値、frontmatter、Base、Markdown 本文は翻訳も変更もされません。

## インストール

Obsidian の **設定 → コミュニティプラグイン → 閲覧** で KnowGrove を検索してインストールできます。

手動の場合は、最新の GitHub Release から `main.js`、`manifest.json`、`styles.css` をダウンロードし、`<vault>/.obsidian/plugins/knowgrove/` に配置して Obsidian を再読み込みします。他のユーザーの `data.json` はコピーしないでください。

初回はリーディングリストにリンクを貼り付けて保存します。保存直後にノートを開いたり、左側の KnowGrove から見つけたりできます。要約や文字起こしを使うときに必要な設定が表示されます。

## 開発に参加する

- KnowGrove が役に立ったら、[GitHub のリポジトリ](https://github.com/lufie/KnowGrove)に Star を付けていただけるとうれしいです。ほかの方に紹介する際は、[Obsidian のインストールページ](https://community.obsidian.md/plugins/knowgrove)を共有できます。
- 改善のアイデアや不具合は [GitHub Issues](https://github.com/lufie/KnowGrove/issues) にお寄せください。不具合の場合は、何をしようとしたか、どんな手順で再現するかを書いていただけると助かります。
- [プラグインをフォーク](https://github.com/lufie/KnowGrove/fork)して、自分用の機能を加えることもできます。翻訳や修正、新機能を共有したい方は、ローカルで動作を確認してプルリクエストをお送りください。[開発手順](https://github.com/lufie/KnowGrove#development)

詳しくは [プライバシー](../../PRIVACY.md)、[セキュリティ](../../SECURITY.md)、[MIT ライセンス](../../LICENSE)をご覧ください。
