# No.395：混在終端後の残存route再計画中に発生する状態変化

## 目的

No.394で確認した「A自然完了＋B手動解除＋Cだけ残存」の再計画中に、さらにroute集合が変化した場合、古いWorkerの応答が最新の移動指示を上書きしないことを確認する。

## 追加した回帰ケース

1. A自然完了・B手動解除後、Cだけを対象に再計画Workerを起動する。
2. 再計画中にCのrouteを解除し、Bへ新しいrouteを追加する。
3. Cだけを含む旧Workerがsuccessを返すと、movement snapshotの差分を検出して旧Workerを無効化し、最新状態のBだけを対象に新Workerを起動する。
4. 旧Workerから遅れてerror callbackを発生させても、最新pending・scheduleを変更しない。
5. 最新WorkerのsuccessだけがBのscheduleを確定し、Aの自然完了markerとCのroute解除状態を維持する。

## 判定・実装判断

- 製品コード変更なし。
- pending開始時のmovement snapshot、Worker callbackのtaskId世代確認、状態差分時の最新状態再計画で成立。
- 最新Workerへ渡すrouteはBのみ。Aは自然完了、Cは解除済みのため再投入されない。
- 旧Workerのsuccess後に発生した旧Worker error callbackは、最新pendingのtaskIdと一致しないため無効。

## 検証

- No.355 browser workflow harnessへ1ケース追加。
- No.395追加assertion：18件
- 統合HTML inline script構文：PASS
- movement Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium／実Worker E2E：未実施（この作業環境では起動していない）。

## 次工程

No.396では、混在終端状態からの再計画で最新Workerが失敗した場合、古いscheduleの完了・中断metadataや終了済みrouteが復活せず、安全なblocked状態に収束することを確認する。
