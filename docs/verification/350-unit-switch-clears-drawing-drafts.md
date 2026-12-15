# No.350：部隊切替時の描画ドラフト残留

## 発見
部隊Aで移動のCtrl折れ線を作成途中に、部隊Bへ選択を切り替えると、選択ハンドラはrouteDraftとformationPreviewを処理していたが、routePolylineDraftを破棄していなかった。次のCtrlクリックが新しく選択した部隊ではなく、旧部隊Aの折れ線へ追加される可能性がある。routeEdit／自由ドラッグ状態も選択切替時に明示的に解除されていなかった。

## 修正
部隊選択ハンドラで、未確定routeDraftの取消に加え、routePolylineDraft・routeEdit・dragをnullへ戻し、cancelFormationPreview()でformationDrag・formationPolylineDraft・formationPreviewも破棄する。

## 検証
- [x] 部隊切替時にroutePolylineDraftを破棄：PASS
- [x] routeEdit／自由ドラッグ状態も破棄：PASS
- [x] 陣形ドラフト／プレビュー取消関数を呼ぶ：PASS
- [x] reset()の全ドラフト初期化を確認：PASS
- [x] setFormationMode()のドラフト初期化を確認：PASS
- [x] production callback extraction harness：3/3 PASS
- [x] inline script全体のV8構文コンパイル：PASS

## 限界
実ブラウザでAの折れ線途中にBボタンを押し、その後Bの折れ線を作る一連の操作は未実施。Canvas pointer captureが絡む実操作とWorker通信も未確認。

## 製品変更
Commit: `5e5dfc309d542f86f147c48adbcd4b2f1008eb38`

## 次工程
No.351では、陣形・移動の両方でCtrl折れ線を開始した部隊IDと現在選択中の部隊IDが一致していることを、開始・節点追加・確定の各段階で保証するか検証する。
