# No.337 マウス修飾描画・陣形スタンプ

日付：2026-12-15  
状態：初期実装済み／局所ハーネスPASS／実ブラウザ操作E2E未完了

## 実装

- 通常ドラッグは従来の自由線を維持。
- Shift＋ドラッグで移動経路・陣形追加ラインを始点と終点の直線に固定。
- Ctrl＋クリックで折れ線作成を開始し、複数節点を追加。移動は最初のCtrlクリックを味方兵士上で行い、その兵士スロットをanchor/pivotにする。
- ダブルクリックまたはEnterで確定、Esc／pointercancelで下書きを破棄。
- 四角・楔・円スタンプを陣形編集パネルに追加。
- スタンプは既存formationPreview／computeFormationLayoutのフローへ渡す。
- プレビュー中のホイールで全体拡縮。
- サイズ変更モードに四隅＋四辺の8ハンドルを表示。辺ハンドルは片軸、角ハンドルは縦横比維持で変形。
- reset／モード切替／pointercancelで折れ線下書きを破棄する。

## 検証

production-helper extraction／static integration harness（functions.exec V8）：9/9 PASS。
- 四角：平行ライン3本
- 楔：3点V字ライン3本
- 円：33点の閉じたポリライン3本
- wheel scale：幅・高さが拡大
- resize：角4＋辺4の8ハンドル
- スタンプボタン押下時にサイズ変更モードへ自動移行し、ホイール／ハンドル操作が直ちに有効
- Ctrl折れ線は未確定routeDraftを上書きしない
- 陣形ライン追加は現在のformationPreviewを引き継ぎ、編集中の他ラインを破棄しない
- Shift／Ctrl／ダブルクリック／Enter／Escの入力経路接続

テスト：[no337-mouse-drawing-stamps.test.js](../../tests/no337-mouse-drawing-stamps.test.js)  
結果：[no337-mouse-drawing-stamps-node-2026-12-15.json](data/no337-mouse-drawing-stamps-node-2026-12-15.json)

## 未完了・注意

- 実canvasのpointer eventを使うChromium E2Eは未実施。
- スタンプを配置したときの実際の兵士分布、配置確定、ホイールと既存移動速度ホイールの競合は実ブラウザで要確認。
- 全HTMLの構文チェックは親revisionでも同じUnexpected token ')'となるため、この作業の回帰判定には使っていない。今回の追加関数・イベントハンドラは個別に構文検査し、スタンプ生成は実関数抽出で実行した。

## 次工程

1. 実HTMLをChromiumへ読み込む経路を再確保し、Ctrl折れ線の開始・追加・確定・取消を実操作。
2. Shift直線の移動／陣形の両方を操作。
3. スタンプ配置後のslot分布と、辺／角ハンドル・ホイールを実操作。
4. 既存のrouteEdit、routeDraft、formationPreview、globalMovePendingとの競合を回帰確認。
