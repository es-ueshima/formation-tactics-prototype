# No.355 ブラウザ統合テスト実行環境

## 目的
陣形操作を、関数単位ではなく実Chromium上のDOM・Canvas Pointer Events・localStorageを通して連続検証するための再現可能なテスト入口を追加する。人間の初見プレイテストとは別の、自動ブラウザ検証である。

## 追加物
- `tests/browser/no355-formation-workflow.spec.mjs`
  - Node標準HTTPサーバーでリポジトリルートを配信
  - Playwright Chromiumで統合シミュレーターを起動
  - 四角／楔／円スタンプのプレビュー・確定・取消
  - プリセット保存・呼び出し・取消とlocalStorage確認
  - 実Canvas上のCtrl折れ線入力＋Enter確定
  - 実Canvas上のShiftドラッグ直線入力
  - pageerrorの監視
- 外部依存はPlaywrightのみ。GitHub ActionsやActionsの無料枠は使用しない。

## ローカル実行
リポジトリのルートで次を実行する。

```sh
npm install --no-save playwright
npx playwright install chromium
node tests/browser/no355-formation-workflow.spec.mjs
```

## 検証状態
この作業環境ではChromium実行バイナリ／Playwrightの利用可能性を確認できないため、テストコードと配信・実行手順を追加した段階。実ブラウザでの実行結果は未取得。したがってNo.355は「ブラウザE2E実行環境の追加」までであり、統合ブラウザE2E完了とは判定しない。

## 次の作業
ローカルChromiumで本スクリプトを実行し、初回失敗を修正する。その後、移動折れ線と陣形編集の競合、globalMovePending中の確定拒否、Worker予約応答までシナリオを拡張する。
