# No.379 シナリオ読込・リセットによるユニット再生成と旧draft参照の隔離

## 目的

移動予約Workerがpending中にシナリオ読込またはリセットでユニットオブジェクトが再生成された場合、旧ユニット参照を持つrouteDraftが新しい同IDユニットへ誤適用されないことを確認する。旧Workerの遅延成功／エラー応答でdraftやscheduleが復活しないことも確認する。

## 既存実装の監査

- `reset()` は旧Workerをterminateし、task IDを進め、pending／schedule／routeDraftをクリアしてから新しいunits配列を生成する。
- `loadScenario()` はJSON検証後に旧Workerをterminateし、task IDを進め、pending／schedule／routeDraftをクリアしてから `units=data.units` で新しいユニットオブジェクトを採用する。
- Workerの成功／エラー応答はpending task IDと現在のglobalMoveTaskIdを照合するため、旧taskの応答は採用されない。
- `requestGlobalMoveSchedule()` はdraft.unitが現在のunits配列に含まれる同一オブジェクトであることを検証する。IDが同じだけの旧オブジェクトは受け付けない。

以上より、ゲームロジックの追加修正は不要。実際のオブジェクト同一性を検証できるよう、テストAPIに `getUnitRefForTest(id)` を追加した（検証用APIのみ）。

## 回帰ケース

1. AのdraftとBの確定routeでWorker予約中にシナリオ保存・読込。Aの旧／新オブジェクト参照が異なること、旧Worker停止、draft消去、Bの確定routeだけが新Worker入力に復元されることを確認。旧Workerの成功／エラーを遅延発火してもAのdraft／routeは復活せず、最新Worker完了後のscheduleはBのみ。
2. AのdraftでWorker予約中にreset。Aの旧／新オブジェクト参照が異なること、旧Worker停止、pending／draft／schedule／全routeがクリアされることを確認。旧Workerの成功／エラー後も旧状態が復活しない。

## 検証結果

- 統合HTML inline script 構文コンパイル：PASS
- 移動Worker 構文コンパイル：PASS
- Playwrightハーネス構文コンパイル：PASS
- ソース監査：10/10 PASS
- 実Chromium／実Worker E2E：未実施。ケースはPlaywrightハーネスへ追加済みであり、ブラウザ実行結果ではない。

## 変更ファイル

- `integrated-simulator.html`（テストAPIに実ユニット参照取得を追加。ゲーム挙動変更なし）
- `tests/browser/no355-formation-workflow.spec.mjs`

## 結論

シナリオ読込・リセットでは旧Workerと旧draftを無効化してからユニットを再生成する。draft所有者の検証もID一致だけでなくオブジェクト同一性を要求するため、旧draftが新しい同IDユニットへ誤適用されない。遅延した旧Worker応答も新しい状態を変更できない。
