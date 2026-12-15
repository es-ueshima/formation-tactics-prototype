# No.357 移動描画と陣形編集の相互排他ブラウザテスト追加

## 目的
No.355/356の陣形側ブラウザシナリオに、移動経路の実Canvas入力と、移動途中状態からの陣形編集ロック・部隊切替時の下書き破棄を追加する。

## 変更
- `integrated-simulator.html`
  - ブラウザテストAPIに `getRoutePolylineDraftInfo()` を追加。移動Ctrl折れ線の所有部隊IDと節点を読み取るだけの観測APIで、ゲーム挙動は変更しない。
- `tests/browser/no355-formation-workflow.spec.mjs`
  - 実兵士slotをCtrlクリックして移動折れ線を開始し、Ctrlクリック追加・Enter確定でrouteDraftになることを検査。
  - routeDraft中に四角スタンプを呼んでも陣形編集モードへ移行せず、移動routeDraftも消えないことを検査。
  - 未確定の移動Ctrl折れ線中に部隊を切り替えると、旧部隊所有の折れ線下書きが破棄されることを検査。
  - 実兵士slotからShiftドラッグし、移動経路プレビューが生成・取消できることを検査。

## 検証
- 製品HTML内のinline JavaScript：functions.exec V8構文コンパイル PASS。
- Playwrightテストスクリプト：import行を除き、ES module固有のimport.meta.urlを検査用文字列へ置換したV8構文コンパイル PASS。
- 追加した5項目のソース結線監査：5/5 PASS。
- 実行環境の確認：`/usr/bin/chromium` が存在し、Python Playwrightもimport可能。Node.js Playwright packageは未導入。
- ただし、GitHub上の対象HTML・Worker群をこの実行コンテナへ取得できていないため、Chromium実行は未実施。したがって本件はブラウザE2E PASSではなく、実行シナリオ追加と構文・ソース監査まで。

## 次工程
No.358で、Worker予約中の状態を実ブラウザで再現し、陣形確定拒否・予約完了後の操作復帰・古い応答の破棄を検査する。Worker実通信が必要なため、リポジトリ一式をローカル実行環境へ配置できる状態を先に整える。人間による初見プレイテストは対象外。
