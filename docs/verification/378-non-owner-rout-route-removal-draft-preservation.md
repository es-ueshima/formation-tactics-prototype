# No.378 draft owner以外の敗走・経路解除とWorkerエラー時のdraft維持

## 目的

移動予約中にdraft所有部隊A以外の部隊Bが敗走、または経路解除された場合、Aが有効である限りAの未確定draftを維持する。状態変化前のWorkerが遅れてエラーを返しても、古い状態へ戻したりdraftを失ったりしないことを確認する。

## 発見した不具合

`requestGlobalMoveSchedule()` のWorker `onerror` は、予約時スナップショットと現在状態に差があった場合、`requestGlobalMoveSchedule(null,true)` を呼んでいた。これは最新状態で再予約するものの、pendingが保持していたdraftを引き継がない。draft owner自身は健在でも、別部隊の敗走・経路解除だけでdraftが消失する。

## 修正

Worker `onerror` の状態差分分岐を `replanLatestGlobalMove(pending)` に統一。既存の成功応答と同じく、pendingのdraft ownerが現存・青軍・未敗走ならdraftを保持して再予約する。ownerが無効なら同関数内でdraftを破棄するため、No.377の安全性も維持する。task ID／pending照合は従来どおり先に行い、古いWorkerのエラーは現行pendingに触れない。

## 回帰ケース

1. Aをdraft owner、Bを確定routeとして予約中にBが敗走。旧Workerのonerror後、旧Worker停止・A draft維持・B route除外・新Worker入力にA draftが含まれることを確認。新Worker成功後はA routeだけが確定し、draftが消える。
2. 同じ構成でBのrouteを手動解除。旧Workerのonerror後もA draftを維持し、B routeを新Worker入力から除外。新Worker成功後はA routeだけが確定する。

## 検証結果

- 統合HTML inline script 構文コンパイル：PASS
- 移動Worker 構文コンパイル：PASS
- Playwrightハーネス構文コンパイル：PASS
- ソース監査：7/7 PASS（onerror再計画経路、draft owner検証、状態スナップショット、敗走部隊の除外、task ID照合、敗走ケース、手動解除ケース）
- 実Chromium／実Worker E2E：未実施。今回追加したPlaywrightケースはハーネスへ追加済みだが、ブラウザ実行結果ではない。

## 変更ファイル

- `integrated-simulator.html`
- `tests/browser/no355-formation-workflow.spec.mjs`

## 結論

draft所有部隊以外の状態変化でWorkerが失敗しても、有効なdraftは失われない。再予約入力には最新の有効routeとdraftだけが含まれ、敗走・経路解除された部隊の古いrouteは復活しない。
