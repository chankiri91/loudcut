# LoudCut

ブラウザだけで動画のハイライトを自動抽出するWebアプリ。

長い動画（2時間+）から「盛り上がった場所」を音量解析 + 音声分類AIで検出し、切り出してつなげます。サーバー不要、アップロード不要。

## 仕組み

```
Stage 1: RMS音量解析（高速）→ 音が大きい区間を候補として検出
Stage 2: YAMNet音声分類（ML）→ 候補区間を拍手・笑い声・歓声で分類
  → イベントなしの区間（BGM/ノイズ）は自動除外
```

## 機能

- 動画ファイルをドラッグ&ドロップで読み込み
- 音量ベースのハイライト自動検出
- YAMNet（Google MediaPipe）による音声イベント分類
  - 拍手 / 笑い声 / 歓声 / 叫び声 など521種を検出
- 波形表示 + ハイライト区間のビジュアル表示
- パラメータ調整（しきい値、最小区間長、マージ距離、前後余白）
- 区間の手動ON/OFF
- FFmpegによる動画カット & 結合 → MP4ダウンロード
- すべてブラウザ内で完結（FFmpeg.wasm + MediaPipe WASM）

## 技術スタック

| カテゴリ | 技術 |
|---------|------|
| フレームワーク | React 18 + TypeScript |
| ビルド | Vite |
| UI | Tailwind CSS v4 |
| 動画処理 | FFmpeg.wasm (0.12.x) |
| 音声解析 | Web Audio API → RMS計算 |
| 音声分類 | MediaPipe Audio Classifier + YAMNet |
| 状態管理 | Zustand |
| 波形描画 | Canvas API（自前実装） |

## セットアップ

```bash
git clone git@github.com:chankiri91/loudcut.git
cd loudcut
npm install
```

FFmpeg.wasm と MediaPipe のバイナリを `public/` に配置:

```bash
mkdir -p public/ffmpeg public/mediapipe

# FFmpeg core (ESM版)
cp node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js public/ffmpeg/
cp node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm public/ffmpeg/

# MediaPipe WASM
cp node_modules/@mediapipe/tasks-audio/wasm/* public/mediapipe/
```

> **Note**: `public/ffmpeg/ffmpeg-worker.js` はFFmpegの内部Workerを
> スタンドアロンESMに書き直したカスタムファイルです。
> `importScripts()` が module worker で使えない問題を回避するために必要です。
> このファイルはリポジトリに含まれています。

開発サーバー起動:

```bash
npm run dev
```

`http://localhost:5173/` で開きます。

### なぜ手動コピーが必要？

FFmpeg.wasmはWeb Worker内部で `importScripts()` や `import()` でコアファイルを読み込みます。Viteのモジュールバンドルを経由するとWorkerのURL解決が壊れるため、`public/` に直接配置して静的ファイルとして配信しています。

## ビルド

```bash
npm run build
```

`dist/` に出力されます。

### デプロイ時の注意

ホスティング先で以下のHTTPヘッダが**必須**です:

```
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: require-corp
```

FFmpeg.wasmが `SharedArrayBuffer` を使用するため、これらがないと動作しません。

## 制限事項

- **Safari非対応**（SharedArrayBufferの制限）
- **モバイル非対応**（メモリ不足でクラッシュする可能性）
- 推奨最大ファイルサイズ: 2GB
- 対応フォーマット: MP4, WebM, MOV, MKV

## ライセンス

MIT
