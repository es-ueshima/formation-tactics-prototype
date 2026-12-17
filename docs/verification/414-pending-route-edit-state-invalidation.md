# No.414：移動中route再編集pending中の敗走・route解除とsnapshot再計画

日付：2026-12-17

## 目的

移動中routeの再編集予約中に対象外部隊のroute解除、または編集中部隊の敗走が発生した場合、pending Workerの状態snapshot差分を検知して最新状態へ再計画し、解除済みrouteや無効draftを復活させないことを確認する。

## 追加した検証

### A. 別部隊のroute解除

- B・Cのrouteを予約し、Cの移動中に新route draftを確定してWorker pendingへ移行。
- pending中にBの既存routeを解除し、updateGlobalMovementSchedule()でsnapshot差分を検出。
- 旧Workerをterminateし、Cの有効draftを含む最新状態で再計画。
- 旧Workerの遅延successを返しても最新pending／draft／scheduleを変更しない。
- 最新Worker success後はC-only scheduleとなり、B routeはnullのまま。Cには最新draft geometryだけを反映。

### B. 編集対象部隊の敗走

- Cの移動中に新route draftを確定してWorker pendingへ移行。
- pending中にCをrouted=trueかつroute=nullへ変更し、snapshot差分を検出。
- 敗走したCのdraftを破棄し、Worker pendingを終了。
- scheduleはinterrupted／rout-no-valid-routesへ収束し、completedAtを作らない。
- 旧Workerの遅延success後もCの敗走・routeなし・draftなし状態を維持。

## 結果

- 2ケースをNo.355 browser workflow harnessへ追加。
- 追加assertion：**46件**。
- 製品コード変更：なし。既存のsnapshot比較、draft有効性判定、Worker世代管理で成立。
- HTML inline script／Worker／Playwright harnessの構文チェックを実施。
- 実Chromium E2E：未実施（追加assertionの実行確認は未実施）。

## 次の検証：No.415

pending中に敗走・route解除が発生した後、残存部隊のrouteがある場合とない場合を分け、再計画のsuccess／failure後も最新route集合・draft・terminal metadataが一貫することを確認する。
