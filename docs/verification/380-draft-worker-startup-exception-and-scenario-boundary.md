# No.380 draft予約のWorker生成・送信例外とシナリオ境界

## 目的
未確定draftの移動予約中にWorker生成またはpostMessageが同期例外を投げた場合、pending・Worker参照・draft UI・再生状態が一貫して復旧するかを確認する。さらに、失敗直後のシナリオ読込／リセットが失敗前の状態を残さないことを検証する。

## 発見と修正
- `requestGlobalMoveSchedule()` の `try/catch` はWorker生成例外を捕捉していたが、Worker生成後の `postMessage()` 例外では `globalMoveWorker` が参照されたまま残り得た。
- catch節の先頭で `cancelGlobalMoveWorker()` を実行するよう修正。Workerが生成済みならterminateして参照を破棄し、生成前の例外なら安全にno-opとなる。
- 既存のcatch処理によりpending解除、draft保持、確定／取消ボタン復元、予約前の再生状態復帰、必要時の安全停止が行われることを確認した。

## 回帰シナリオ
1. Worker constructorが例外を投げる。pendingはnull、draftは編集可能、commit/cancelボタンは復帰し、予約前にrunningだった状態へ戻る。
2. 上記失敗後にシナリオ読込。draft／pending／route／scheduleが新しい読込状態へ残留しない。
3. Worker生成後のpostMessageが例外を投げる。生成済みWorkerがterminateされ、pending解除・draft保持・再生復帰・UI復元が行われる。
4. 上記失敗後にreset。pending／draft／route／scheduleがすべて新規試合状態へクリアされる。

## 検証結果
- HTML inline script構文：PASS
- movement Worker構文：PASS
- Playwrightハーネス構文：PASS
- ソース結線監査：12/12 PASS
- 実Chromium／実Worker E2E：未実施（このターンでは構文コンパイルとソース監査まで）

## 変更ファイル
- `integrated-simulator.html`：同期例外catchでWorkerをterminate／参照解除
- `tests/browser/no355-formation-workflow.spec.mjs`：constructor例外・postMessage例外・load/reset境界の2シナリオ追加

## 次工程
No.381では、既存scheduleがある状態で候補draftの予約が失敗／Workerエラーとなった場合に、既存経路・schedule・再生状態が意図どおり維持され、draft取消後に古い候補状態が残らないかを検証する。
