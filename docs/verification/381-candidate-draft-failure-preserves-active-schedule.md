# No.381 既存schedule中の候補draft失敗・Workerエラー・取消

## 目的
有効な既存移動schedule（A）を維持したまま、新規候補draft（B）の予約検査が失敗、またはWorkerエラーになった場合の状態境界を確認する。候補draftを取り消した後、既存経路だけで再予約されることも検証する。

## 監査結果
既存製品コードで次の契約を満たすことを確認したため、製品コード変更は不要。
- 候補draftの衝突結果は、既存scheduleがactiveかつforceInvalidateでない場合、schedule全体をblockedにせず `candidate-blocked` として既存routeIdsを維持する。
- 候補draftのWorker onerrorでは既存schedule／既存routeの開始時刻を変更しない。
- どちらの失敗でもdraftを残し、確定・取消ボタンを復帰し、予約前のrunning状態を戻す。
- draft取消時は古いWorker/taskを無効化し、候補Bを破棄したうえで既存Aだけを再予約する。
- 再予約が成功するまでは既存scheduleを保持し、成功後にAのみのscheduleへ更新する。

## 追加した回帰シナリオ
1. Aの既存scheduleを確定後、B候補を追加しWorkerから `ok:false`（no-safe-order）を返す。Aのroute開始時刻・routeIdsが維持され、scheduleはcandidate-blocked、B draftは編集可能。
2. そのB draftを取消。新Worker入力にAだけが含まれ、成功後のscheduleもAのみ。
3. Aの既存scheduleを確定後、B候補のWorkerをonerrorにする。Aのschedule・開始時刻は維持され、B draftは取消可能。
4. そのB draftを取消。新Worker入力にAだけが含まれ、成功後のscheduleもAのみ。

## 検証結果
- HTML inline script構文：PASS
- movement Worker構文：PASS
- Playwrightハーネス構文：PASS
- ソース結線監査：14/14 PASS
- 実Chromium／実Worker E2E：未実施（このターンでは構文コンパイルとソース監査まで）

## 変更ファイル
- `tests/browser/no355-formation-workflow.spec.mjs`：候補衝突・Workerエラー・取消後再予約の2ケースを追加
- 製品コード：変更なし（既存処理で要件を満たすことを確認）

## 次工程
No.382では、既存scheduleがある状態で候補draftを予約中に、既存部隊のrouteが手動解除／敗走／到着した場合の再計画を確認する。候補draftを誤って既存scheduleへ混ぜたり、古いscheduleを完了扱いにしたりしないことを重点検証する。
