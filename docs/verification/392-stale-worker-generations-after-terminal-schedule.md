# No.392：終端済みschedule後の新規予約と旧Worker世代の競合

## 目的
No.391で確認した「終端済みschedule後の新規予約分離」を、予約pending中の再予約と旧Workerの遅延応答まで拡張する。新しいscheduleの開始時刻・routeIds・終端メタデータは、最新Worker世代だけが確定できることを確認する。

## 変更
- 製品コード変更なし。既存の `globalMoveTaskId`、pendingのtaskId照合、旧Worker terminate、成功／失敗callbackの世代ガードで要件を満たす。
- `tests/browser/no355-formation-workflow.spec.mjs` に2シナリオを追加。

## 回帰シナリオ

### 1. complete後の再予約中に再予約し、旧success/errorを遅延送信
1. Aの移動予約を成功させ、自然完了扱いにしてscheduleをcompleteへ遷移。
2. running状態からAの新routeを予約し、Worker世代1をpendingにする。
3. B routeを追加して再予約し、世代1をterminate、世代2をpendingにする。
4. 世代1へ遅延successとerrorを両方送る。
5. pending taskIdと旧complete scheduleが不変で、再生状態もpending中のpausedのままであることを確認。
6. 世代2のsuccessだけでA/Bの新scheduleを確定し、旧completedAt／interruptedAt／reason／lastErrorを持たず、予約前のrunningを復元することを確認。

### 2. interrupted後の再予約中に再予約し、最新Workerをerrorにする
1. Aのscheduleを手動route解除でinterrupted／route-removedへ遷移。
2. B routeで世代1を予約し、C routeを追加して世代2へ再予約。
3. 世代1へ遅延successとerrorを送っても、世代2のpendingと旧interrupted scheduleが不変であることを確認。
4. 世代2のWorker errorで新予約をblocked／worker-errorとして閉じ、旧interruptedAt／reasonを継承しないことを確認。

## 検証結果
- 統合HTML inline script構文：PASS
- 移動Worker構文：PASS
- Playwright browser workflow harness構文：PASS
- ソース契約監査：12/12 PASS
- 実Chromium／実Worker E2E：未実施（この環境では実行していない）

## 監査項目
1. 再予約開始時にtask generationを更新する。
2. 旧pending Workerをterminateする。
3. success callbackがpending taskIdとglobal taskIdを照合する。
4. success payloadのtaskIdも照合する。
5. error callbackもpending taskIdとglobal taskIdを照合する。
6. 旧success／errorを両方送る回帰ケースがある。
7. 最新taskIdがpending中に維持されることをassertする。
8. 旧応答後もterminal scheduleがdeep-equalで不変。
9. 最新successで新route集合だけをscheduleへ反映。
10. 最新successで旧terminal metadataを継承しない。
11. 最新errorでcleanなworker-error blocked stateになる。
12. 初期running状態を最新successだけが復元する。

## 判定
No.391で確認した新規scheduleの初期化に加え、再予約中の旧Worker世代が新しいscheduleを上書きできないことをテスト契約に追加した。製品ロジックの追加修正は不要。次はNo.393で、最新Worker成功直後の経路完了／解除／敗走が、予約完了直後の状態更新と競合する境界を確認する。
