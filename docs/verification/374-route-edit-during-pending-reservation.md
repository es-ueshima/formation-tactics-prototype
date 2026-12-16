# No.374 — 移動予約中の経路再編集・置換

## 目的

既存経路の再編集を、別の移動予約Workerがpendingの間に行った場合の状態整合性を確認する。旧Workerの成功／失敗応答が新経路を上書きしないこと、編集取消で元経路と予約が維持されること、到着マーカーが未確定編集では変化せず確定時に初期化されることを対象とする。

## 監査結果

### 発見した問題

1. Canvasのpointerdown先頭で `globalMovePending` があると即returnしていたため、予約中は既存経路をつかんで編集できなかった。
2. `commitRouteDraft()` も `globalMovePending` があるとreturnしていた。仮に別経路からdraftが作られても、pending中の置換確定ができない。
3. 到着マーカー `routeCompletedAt` はWorker成功時にしかクリアされず、経路置換を確定した時点で古い値が残り得た。

### 製品修正

- pending中でもCanvasの既存経路をつかんで編集できるよう、pointerdownの一律ブロックを除去。既存のrouteDraftがある場合の二重編集防止は維持。
- `commitRouteDraft()` はpendingの有無ではなくrouteDraftの有無で判定する。確定操作から `requestGlobalMoveSchedule()` を呼び、既存のpending Workerをterminateしてtask IDを更新し、新draftを含む最新経路で再予約する。
- 経路draftの確定時点で対象部隊の `routeCompletedAt` をnullへ戻す。編集プレビュー中は旧マーカーを維持し、確定操作後にのみ消去する。
- 旧Workerのonmessage／onerrorは既存task ID照合により破棄される。製品の既存stale-response guardを維持。

## 回帰テスト追加

`tests/browser/no355-formation-workflow.spec.mjs` に以下を追加。

1. 既存経路の予約Workerがpending中でも実Canvas pointer操作で経路編集draftを作成できる。
2. 編集draftの段階では到着マーカーを保持し、確定時に即時nullへ戻す。
3. pending中の編集確定で旧Workerをterminateし、新task IDのWorkerを開始する。
4. 旧Workerから遅れて成功応答とエラー応答の両方を送っても、新pending・既存routeを変更しない。
5. 最新Workerの成功応答だけが編集後のrouteを確定する。
6. pending中の編集draft取消では、既存routeを保持したまま旧Workerを停止し、元経路を再予約する。

## 検証

- HTML inline script 構文：PASS
- 移動Worker構文：PASS
- Playwrightハーネス構文：PASS
- ソース結線監査：PASS
- 実Chromium／実Worker E2E：未実施

構文検査とソース監査は実ブラウザでの操作成功を意味しない。ローカルPlaywrightシナリオは追加済みだが、この作業環境ではChromium E2Eを実行していない。

## 変更ファイル

- `integrated-simulator.html`
- `tests/browser/no355-formation-workflow.spec.mjs`
- `docs/verification/README.md`
- `docs/verification/MASTER-ROADMAP-2026-12-14.md`
