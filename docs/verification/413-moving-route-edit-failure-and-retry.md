# No.413：移動中route再編集の予約失敗・draft保持・再試行

日付：2026-12-17

## 目的
移動中の部隊に新しいrouteを描き直して確定した際、Worker error／no-safe-orderで予約に失敗した場合の既存route、draft、再試行の状態遷移を確認する。

## 追加した検証
No.355 browser workflow harnessに2ケース・81 assertionを追加。

### A. Worker error
1. Cの既存routeを予約し、実際に移動させる。
2. 移動中に別routeをdraftとして確定し、予約pending中は一時停止することを確認。
3. Worker error後、scheduleがblocked／worker-error／routeIds=[]となり、旧routeはglobalStartAt=Infinityで停止することを確認。
4. 編集draftは保持され、completedAt／interruptedAtを生成しないことを確認。
5. draft取消でdraftだけを消し、旧routeを再予約するWorkerが起動することを確認。
6. 旧route再予約成功後、別のdraftを作成・確定し、最新routeだけがscheduledとなり自然完了することを確認。

### B. no-safe-order
1. Cの既存routeを予約し、実際に移動させる。
2. 移動中に新routeをdraftとして確定し、Workerをno-safe-orderで失敗させる。
3. 既存scheduleはcandidate-blockedとして維持され、旧routeのgeometry／開始時刻が保持され、simulationが再開することを確認。
4. 旧routeが移動を継続することを確認。
5. draftを再編集して再確定し、新Worker successで最新routeへ置き換わることを確認。
6. 最新routeが実移動し、自然完了することを確認。

## 結果
- No.355 browser workflow harnessに2ケース・81 assertionを追加。
- 製品コード変更なし。既存のcandidate-blocked／worker-error分岐とWorker世代管理で状態が成立することを確認するテストを追加。
- HTML inline script／Worker／Playwright harnessの構文チェック：PASS。
- 実Chromium E2E：未実施。81 assertionのブラウザ実行結果は未確認。

## 次の検証：No.414
移動中routeの再編集pending中に、部隊の敗走・route解除・部隊状態変化が発生した場合、pending Workerのstate snapshot検知と再計画が正しく働き、無効routeや旧draftを復活させないことを確認する。
