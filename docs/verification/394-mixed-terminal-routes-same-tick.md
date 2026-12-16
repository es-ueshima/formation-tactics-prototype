# No.394：複数部隊の同一更新内における終端状態混在

## 目的

複数部隊の経路が同じscheduleに含まれるとき、自然完了・手動解除・敗走が同じ更新タイミングで混在しても、完了済み部隊を再計画へ戻さず、残存routeだけを扱えることを確認する。

## 追加した回帰ケース

1. A自然完了、B手動解除、C敗走を同じupdate前に設定。空Workerを追加起動せず、scheduleをinterruptedとして閉じ、繰り返しupdateでも終端情報が変わらないことを確認。
2. A自然完了、B手動解除、Cだけroute存続。自動再計画Workerへrouteを持つ部隊としてCだけが渡り、Worker成功後のschedule.routeIdsもCだけになることを確認。AのrouteCompletedAtは維持され、Bはrouteなしのまま。

## 判定・実装判断

- 製品コード変更なし。
- 現行のroutedFlags先行確認と、route／routeCompletedAtによる完了・解除判定、buildGlobalMoveInputのroute抽出で成立。
- Aの自然完了はrouteCompletedAtがstartElapsed以上であるため、残存routeの再計画に混入しない。
- A自然完了＋B手動解除＋C敗走の全経路終端ケースは、現行仕様では「全員敗走」ではないためreason=`route-removed`として記録される。rout専用reasonは全対象が敗走した場合に限る。この分類をテストで固定した。

## 検証

- No.355 browser workflow harnessへ2ケース追加。
- 統合HTML inline script構文：PASS
- movement Worker構文：PASS
- Playwright harness構文：PASS
- 追加した明示assertion：構文監査対象として確認済み。
- 実Chromium／実Worker E2E：未実施（この作業環境では起動していない）。

## 次工程

No.395では、混在状態の残存route再計画中にさらに部隊状態が変化した場合、旧Worker応答を無効化し、最新route集合だけを確定する競合を確認する。
