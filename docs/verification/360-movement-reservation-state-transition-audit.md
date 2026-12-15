# No.360：移動予約キャンセル・再予約・パラメータ変更の状態遷移監査

日付：2026-12-15  
対象：`integrated-simulator.html`、`tests/browser/no355-formation-workflow.spec.mjs`  
区分：M4移動・再編の状態遷移監査

## 目的

予約キャンセル、予約上書き、速度／旋回速度／兵種／将軍変更が、pending Worker・未確定routeDraft・既存route・再生状態をどう扱うかを監査する。

## 監査結果

| 操作 | pending Worker | 未確定draft | 既存route | 再生状態 |
|---|---|---|---|---|
| routeDraft取消 | terminate＋task ID更新＋pending解除 | 破棄 | 維持。残存routeがあれば再予約 | pending開始前に再生中なら復元 |
| pending中の速度変更確定 | 旧Workerを停止し、新条件で再予約 | pending draftを引き継ぐ | 再予約 | pendingが保持していた再生状態を引き継ぐ |
| pending中の旋回速度変更確定 | 同上 | 同上 | 同上 | 同上 |
| pending中の兵種変更 | 同上。forceInvalidate=true | 同上 | 新しい兵種条件で再予約 | 同上 |
| pending中の自軍将軍変更 | 同上。forceInvalidate=true | 同上 | 新しい将軍条件で再予約 | 同上 |
| pending中の再予約入力が空 | No.359で旧Worker停止・pending解除 | draftがあれば保持し操作ボタン復元 | 経路なしならschedule解除 | 旧pendingが保持していた再生状態を復元 |

## 検証

実際の `cancelRouteDraft()` をソースから抽出し、3状態で実行した。

1. pending＋draft＋既存routeなし：Worker停止、pending／draft解除、ボタン無効化、再生状態復元。PASS。
2. pending＋draft＋既存routeあり：上記に加え、残存routeの再予約要求を1回発行。PASS。
3. pendingなし＋draftあり：安全にdraftを破棄し、ボタンを無効化。PASS。

加えて、moveSpeed／turnSpeed／troopType／playerGeneralの4変更イベントがpending中のdraftを引き継いで再予約することをsource auditで確認。統合HTML inline scriptとPlaywrightハーネスの構文コンパイルもPASS。

Playwrightには「実Canvasで移動draftを作成→再生状態をtrueにする→予約pendingで停止→取消→pendingとdraft解除、再生状態復元」のブラウザシナリオを追加した。実Chromium実行は未実施。

## 判断

現時点で追加の製品コード修正は不要。No.359で修正した空経路早期returnも含め、主要なキャンセル／再予約経路は局所ハーネス上で一貫している。ただし、速度・兵種・将軍変更と実Worker応答の組合せは実ブラウザで未確認。

## 次工程

No.361では、Worker成功／no-safe-order／onerrorの各結果と、pending中にキャンセル・再予約・パラメータ変更が連続した場合の結果整合性を引き続き検証する。実ブラウザE2Eは未完了のまま別ゲートとして維持する。
