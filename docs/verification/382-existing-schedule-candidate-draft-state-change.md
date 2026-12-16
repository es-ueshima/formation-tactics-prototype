# No.382：既存schedule中の候補draft予約と既存部隊の状態変化

## 目的

Aの移動scheduleが有効な状態でBの候補draftを予約している最中に、Aの経路解除・敗走・自然到着が発生した場合を検証する。古いWorker応答で状態が巻き戻らず、Bのdraftが失われず、Aの状態をB候補のschedule完了と誤認しないことを確認する。

## 結果

**製品コード変更なし。** 既存の状態スナップショット・再計画・完了判定で要件を満たすことを確認した。

1. **Aの手動経路解除＋候補Workerの遅延成功**
   - Aの既存scheduleを作成後、Bのdraftをpendingにする。
   - Aのrouteを手動解除してから候補Workerの成功応答を返す。
   - 古いWorkerは無効化され、Bのdraftを維持した新WorkerがBだけを入力として受け取る。
   - 新Worker成功後はscheduleがBのみとなり、Aのrouteはnull、Bのrouteが確定する。

2. **Aの敗走＋候補Workerの遅延エラー**
   - Aの既存schedule中にBのdraftをpendingにし、Aを敗走状態にする。
   - 古いWorkerのエラー応答で再計画され、Bのdraftは維持される。新Worker入力からAは除外される。
   - 新Worker成功後はBのみがscheduledとなり、Aの敗走状態は維持される。

3. **Aの自然到着＋候補B pending**
   - Aのrouteを自然到着マーカー付きで解除し、pending中にschedule更新を呼ぶ。
   - pending中は完了判定へ進まず、状態差分を検知してB draftを含む再計画へ進む。
   - 古いA-only scheduleは再計画中にcompleteへ変わらない。
   - 新Worker成功後はBのみが新scheduleとなり、Aの到着マーカーはAの状態として残る。

## 監査した既存ロジック

- movement snapshotはA/B/CのroutedとhasRouteを保持し、どちらかが変化すれば古い予約結果を採用しない。
- Worker成功・エラーの両方で状態差分を検知した場合、replanLatestGlobalMove(pending)へ統一して再計画する。
- pending中のupdateGlobalMovementSchedule()は完了判定を行わず、状態差分の検査だけを行う。
- 再計画時は有効なdraft ownerを維持し、敗走部隊や経路解除済み部隊を入力から除外する。
- 新Worker成功時にdraftを確定し、現存する非敗走routeだけでscheduleを再構築する。
- 到着マーカーがないroute消失は自然完了と認めない。

## 検証

- Playwrightハーネスへ回帰ケース3件を追加。
- HTML inline script構文：PASS
- Worker構文：PASS
- Playwrightハーネス構文：PASS
- ソース監査：14/14 PASS
- 実Chromium／実Worker E2E：未実施（今回の確認範囲外）

## 変更ファイル

- tests/browser/no355-formation-workflow.spec.mjs：No.382ケース3件追加
- 製品HTML／Worker：変更なし
