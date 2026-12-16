# No.373 — 同一時刻の再予約・シナリオ時間巻き戻し監査

## 結論

**追加回帰ケース・局所検証完了。製品ロジック変更なし。実Chromium E2E未実施。**

No.371〜372で導入した到着マーカーの扱いを、同じelapsed時刻内の再予約とシナリオ読込による時間巻き戻しの観点で監査した。現行製品コードでは、新しいWorker予約の成功時に対象routeの routeCompletedAt を null に戻し、startElapsed を新しい予約時点で記録する。また、シナリオ読込は旧Workerを停止し、task IDを更新してpending／scheduleを破棄し、到着マーカーを初期化する。このため製品コードの追加修正は不要と判断した。

## 追加・修正した回帰テスト

1. **同一elapsed時刻の新規予約**
   - 旧到着マーカーを現在のelapsedと同じ値に設定。
   - 同じelapsedのまま新しい経路を予約。
   - Worker成功後にマーカーがnullへ戻ることを確認。
   - 新経路を手動解除した場合、旧マーカーを根拠にcompleteにならず route-removed 中断になることを確認。
   - No.372の手動解除ケースがマーカー値を正しく取得・assertするよう修正。

2. **シナリオ読込による時間巻き戻しとWorker競合**
   - elapsedを進めてシナリオ保存。
   - その後、移動予約Workerをpendingにしたままさらに時間を進める。
   - 保存済みシナリオを読み込み、過去のelapsedへ戻す。
   - 読込前のWorkerへ遅延成功応答を返す。
   - 旧Worker停止、pending解除、schedule null維持、全マーカーnull、elapsed維持を検査。

## 検証結果

- 統合HTML inline script V8構文コンパイル：PASS
- 3つのWorkerスクリプト構文コンパイル：PASS 3/3
- Playwrightハーネス構文コンパイル：PASS
- ソース契約監査：PASS 8/8
  - 新予約時マーカー初期化
  - 到着時刻と予約開始時刻の比較
  - シナリオ読込時のWorker停止・task ID更新
  - シナリオ読込時のschedule／pending破棄
  - 時刻・マーカー初期化
  - 同一elapsedの旧マーカーケース
  - 時間巻き戻し後の古いWorker応答ケース
  - 手動解除時のマーカーassert
- 実Chromium／実Worker E2E：未実施
- 人間による初見プレイテスト：対象外

## 変更ファイル

- tests/browser/no355-formation-workflow.spec.mjs
- docs/verification/README.md
- docs/verification/MASTER-ROADMAP-2026-12-14.md

製品HTML／Workerの変更はなし。

## 次工程

No.374では、予約中に経路を再編集・置換した際、古い経路の到着マーカーや旧Worker応答が新しい経路へ影響しないことを監査する。特にrouteDraft確定前後、Worker成功・失敗、pending中の再編集キャンセルを検査する。
