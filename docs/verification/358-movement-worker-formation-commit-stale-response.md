# No.358：移動予約Workerと陣形確定・古い応答の競合検証

日付：2026-12-15  
対象：`integrated-simulator.html`、`tests/browser/no355-formation-workflow.spec.mjs`  
区分：M1ブラウザ統合ハーネス拡張／M4移動・再編競合監査

## 目的

移動経路の時間予約Workerが処理中の間に陣形配置が確定され、Workerが計算したslot座標と実際の配置がずれる競合を検証する。また、予約を上書きした際に古いWorker応答が新しい予約状態を壊さないことを検証する。

## 現行実装の監査

- `confirmFormationPreview()` は `globalMovePending` 中の配置確定を拒否する。
- `previewFormationLines()` も予約中の新規プレビュー生成を拒否する。
- `requestGlobalMoveSchedule()` の応答処理は、pending task ID・現在のtask ID・Worker応答task IDの3点を照合する。
- 新規予約時は既存Workerをterminateし、task IDを更新する。古いWorkerの遅延応答は応答ハンドラ内で無視される。
- 移動Workerには `onerror` と起動時の `catch` があり、失敗時はpendingを解除し、未確定経路を保持する／既存経路を安全停止する分岐がある。
- 以上の挙動に新たな製品ロジック変更は不要と判断。ブラウザ統合ハーネス用に、陣形ラインと予約pending情報の読み取り専用テストAPIを追加した。

## 変更

1. `window.__generalBattleTest.getFormationLines(id)` を追加。既存の陣形ラインをcloneして返す読み取り専用API。
2. `window.__generalBattleTest.getGlobalMovePending()` を追加。taskId／wasRunning／hasDraftのみを返す読み取り専用API。
3. No.355 Playwrightハーネスに以下を追加。
   - 既存陣形プレビューを保持したまま、実CanvasのShiftドラッグで移動経路draftを作成。
   - 移動予約をpendingにし、陣形確定を呼んでもpreviewと陣形データが変更されないことを確認。
   - Worker成功応答後にpendingが解除され、routeDraftが確定し、scheduleがscheduledになることを確認。
   - Workerを制御可能なfake Workerへ差し替え、予約を連続上書き。
   - terminate済み旧Workerから遅延応答を送っても、新しいpending taskが維持されることを確認。

## 検証結果

- 統合HTML inline script全体：V8構文コンパイル PASS。
- Playwrightハーネス：top-level awaitを含む非同期関数として構文コンパイル PASS。
- source audit：pending中の陣形確定ガード、Worker onerror、task ID三重照合、読み取り専用テストAPI、2つのブラウザシナリオ結線を確認。
- 実Chromium E2E：未実施。GitHub上の対象ファイルを実行コンテナへ配置できていないため。fake Workerを使う予約競合シナリオはハーネスへ追加済みだが、実行済みPASSとは扱わない。
- 実Workerの予約成功／衝突／onerror実通信も未実施。

## 残課題

- No.355〜358のPlaywright一連シナリオをローカルChromiumで実行する。
- fake Workerシナリオに加え、実Workerで予約成功・no-safe-order・Worker errorを確認する。
- 予約完了後の再生開始、予約中キャンセル、予約上書き時の実時間状態復元を同一ブラウザセッションで通す。

## 次工程

No.359では、実ブラウザを実行できない状態でも進められるM4の静的状態遷移監査を継続し、予約キャンセル／上書き／再予約／速度変更時のpendingと既存経路の保持契約を確認する。ブラウザ実行は別途継続する。
