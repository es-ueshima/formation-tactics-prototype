# No.375 — 経路編集取消・部隊切替と予約状態の整合性

## 目的

No.374で予約中の経路再編集を許可したため、編集途中のpointercancel、編集draft確定後の部隊切替が既存routeとWorker予約に与える影響を確認する。

## 監査結果

- `pointercancel` は `routeEdit` を破棄し、編集中のdraftPointsをunit.routeへ反映しない。既存routeは変更されない。
- routeEdit中はまだrouteDraftが作られていないため、pointercancelでglobalMovePendingを解除する必要はない。現在のWorkerは元の確定済みrouteに対する予約なので、そのまま有効である。
- 部隊選択イベントはrouteDraftがある場合に `cancelRouteDraft()` を呼ぶ。旧Workerをterminateし、task IDを更新し、draftを破棄した後、確定済みrouteだけで再予約する。
- routeDraftがないrouteEditだけの状態で部隊を切り替えた場合はrouteEditを破棄し、元routeと現在の予約を維持する。

現行製品ロジックで契約を満たすため、製品コード変更は不要と判断した。

## 回帰テスト追加

`tests/browser/no355-formation-workflow.spec.mjs` に実Canvasイベントを使ったケースを追加。

1. Worker予約pending中に経路をつかみ、pointercancelを発火。routeEdit／routeDraftが消え、確定済みrouteが不変で、pending task IDとWorkerが維持されること。
2. Worker予約pending中にAの経路編集draftを作り、Bへ部隊切替。Aのdraftが破棄され、Aの確定済みrouteを維持したまま旧Workerをterminateし、新しいtask IDで確定済みrouteだけを再予約すること。
3. 新Workerの成功後にpendingが解消すること。

## 検証

- HTML inline script 構文：PASS
- 移動Worker構文：PASS
- Playwrightハーネス構文：PASS
- ソース結線監査：PASS
- 実Chromium／実Worker E2E：未実施

実ブラウザでのイベント実行結果ではなく、構文検査とソース監査、およびPlaywrightシナリオ追加の結果である。

## 変更ファイル

- `tests/browser/no355-formation-workflow.spec.mjs`
- `docs/verification/README.md`
- `docs/verification/MASTER-ROADMAP-2026-12-14.md`

製品コード変更なし。
