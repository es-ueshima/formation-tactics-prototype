# No.384：連続再計画中の再生状態保持

## 目的
複数世代の移動予約Workerが重なった際、最初の予約開始時点の再生状態（running / paused）が保持され、古いWorkerの成功・失敗や取消が再生状態を誤って変更しないことを確認する。

## 監査結果
`requestGlobalMoveSchedule` は予約中の `globalMovePending.wasRunning` を次世代へ引き継ぐ。再計画中の一時停止状態だけを根拠に再生状態を上書きしない。最新Workerの成功・失敗・起動例外は保持した `wasRunning` に従って復元し、task ID照合で古い応答を無効化する。取消は取消時点の予約状態を使う。製品コード変更は不要と判断した。

## 回帰テスト
- [x] 初期running → A経路解除 → 古いWorker成功で再計画 → 最新Worker成功：runningへ復元、B経路のみ確定
- [x] 初期paused → A経路解除 → 古いWorker失敗で再計画 → 最新Worker成功：pausedを維持
- [x] 初期running → 最新Worker失敗：runningへ復元、B draftを編集可能な状態で保持
- [x] 初期paused → B draft取消 → 古いWorker成功・失敗：paused維持、経路・予約の復活なし

## 判定
4シナリオをNo.355 browser workflow harnessへ追加。統合HTML inline script・Worker・Playwright harnessの構文検査はすべてPASS。再生状態の継承・復元・世代無効化・取消を含むソース監査10/10 PASS。実Chromium E2Eは未実行。

## 次
No.385：候補draft置換・競合失敗・Worker起動例外・リサイズ時の再生状態保持を横断確認する。
