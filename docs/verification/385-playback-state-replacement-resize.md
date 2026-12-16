# No.385：候補置換・競合・Worker例外・リサイズ時の再生状態

## 目的
候補draftの置換、予約競合、Worker起動例外、リサイズによるWorker再生成で、最初の予約開始時点のrunning / pausedが維持されることを確認する。

## 発見と修正
リサイズ処理は予約中Workerを破棄して再予約するが、破棄前の `globalMovePending.wasRunning` を引き継いでいなかった。予約開始時にrunningだった場合でも、再生成Workerへpaused状態が渡り、成功後も停止したままになる可能性があった。
- `resize()` で `pendingWasRunning` を退避
- draftまたは既存経路の再予約直前に元のrunning状態を復元し、`requestGlobalMoveSchedule` に正しい状態を取得させる
- 初期pausedの場合は従来どおりpausedを維持

## 回帰テスト
- [x] 初期running → B候補からC候補へ置換 → 最新Worker成功：Cだけ確定、runningへ復帰
- [x] 初期running → 候補draftの競合失敗：runningへ復帰、draftを編集可能なまま保持
- [x] 初期running → Worker constructor例外：runningへ復帰、draftを保持
- [x] 初期running → 予約中リサイズ → 新Worker成功：runningへ復帰、変換済みdraftを確定

## 判定
リサイズ時の再生状態引継ぎ不備を修正し、4シナリオをNo.355 browser workflow harnessへ追加。統合HTML inline script・Worker・Playwright harnessの構文検査はすべてPASS。リサイズの状態退避・再予約前復元・draft置換・競合失敗・起動例外・Worker世代照合を含むソース監査11/11 PASS。実Chromium E2Eは未実行。

## 次
No.386：予約中の連続リサイズ、draftなし既存経路、初期paused、Worker起動例外後の再試行を確認する。
