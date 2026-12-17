# No.400：blocked再試行の取消・部隊切替後における再予約失敗

日付：2026-12-17

## 目的

No.399で確認したblocked状態からの再試行について、draft取消または部隊切替後に再予約された既存routeがさらにWorker失敗した場合の収束を確認する。候補draftや古いblocked metadataが復活せず、最新の既存route集合だけが未予約状態で保持されることを対象とする。

## 検証ケース

### A. draft取消後のreplacement Worker失敗

1. Bの既存routeを予約し、初回Workerを失敗させてblocked／worker-errorへ遷移。
2. Bの新規draftを確定し、candidate Workerを起動。
3. draftを取消し、candidate Workerを無効化。既存B routeだけのreplacement Workerを起動。
4. replacement Workerを失敗させる。
5. その後candidate Workerから遅延successを返し、最新状態への干渉がないことを確認。

### B. 部隊切替後のreplacement Worker失敗

1. Bの既存routeを予約し、初回Workerを失敗させてblocked／worker-errorへ遷移。
2. Bの新規draftを確定し、candidate Workerを起動。
3. 選択部隊をCへ切り替え、draftを破棄。既存B routeだけのreplacement Workerを起動。
4. replacement Workerを失敗させる。
5. candidate Workerの遅延successを返し、選択C・Bの既存route・blocked状態が維持されることを確認。

## 合格条件

- candidate Workerは取消／切替時にterminateされる。
- replacement Worker失敗後、pendingはnull。
- scheduleはactive=false、status=blocked、reason=worker-error、routeIds=[]。
- completedAt／interruptedAtを持たない。
- 既存B routeオブジェクトは維持され、globalStartAtはInfinityとなる。
- draftはnullであり、candidateの遅延successはscheduleやrouteを変更しない。
- 部隊切替ケースでは選択部隊Cを維持する。

## 結果

2ケース・37 assertionをNo.355 browser workflow harnessへ追加。すべての合格条件をテストコード上で検査する構成とした。

製品コード変更なし。既存のWorker task generation guard、取消／部隊切替時の再予約、Worker error処理で要件を満たす。

## 検査範囲と制約

- HTML inline script構文：PASS（1 script）
- global movement Worker構文：PASS
- Playwright harness構文：PASS
- 実Chromium E2E：未実施
