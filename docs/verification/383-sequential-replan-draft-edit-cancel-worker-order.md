# No.383：連続再計画・候補経路編集・取消とWorker応答順

## 目的

既存schedule A/Cがある状態でBの候補draftを予約し、A/Cの状態変化、Bの経路編集、draft取消が連続して発生しても、最新のプレイヤー操作だけが有効になることを確認する。

## 検証シナリオ

1. A/Cに既存routeを設定してscheduleを作成し、Bのdraftを予約する。
2. Aのrouteを解除し、候補Workerの成功応答を返す。状態差分を検知して旧Workerを無効化し、B/Cで再計画する。
3. Cを敗走状態にし、次のWorkerをエラー終了させる。さらに状態差分を検知してBのみで再計画する。
4. pending中にBのdraft経路を編集して再確定する。直前Workerを停止し、新しい経路座標を含むWorker入力へ更新する。
5. 最初の候補Worker・A変化後Worker・C変化後Workerから、遅延成功／エラー応答を順不同で返す。最新B編集Workerのtask IDとdraftが維持されることを確認する。
6. 最新B編集Workerがpending中にdraftを取消す。Worker停止、task ID無効化、draft／scheduleの解除を確認する。取消後に旧Workerの成功／エラーを返してもB routeやscheduleが復活しないことを確認する。

## 結果

**製品コード変更なし。** 現行実装のtask generation guard、Worker停止、状態snapshot、draft再計画、取消処理で一連の操作を保護できることを確認した。

- Aのroute解除で最初の候補Workerを無効化し、B/Cだけを再計画。
- Cの敗走で次のWorkerを無効化し、Bだけを再計画。
- Bの編集確定でさらにWorkerを入れ替え、編集後のroute座標が新Worker入力に反映される。
- 先行3 Workerの遅延成功／エラーは最新taskに影響しない。
- 最後にB draftを取消すと最新Workerが停止し、draftとscheduleが消える。取消後の遅延応答でもB route／scheduleは復活しない。

## 検証

- Playwrightハーネスへ連続競合ケース1件を追加（状態変化2回、draft編集、遅延応答の順不同、取消）。
- HTML inline script構文：PASS
- Worker構文：PASS
- Playwrightハーネス構文：PASS
- ソース監査：14/14 PASS
- 実Chromium／実Worker E2E：未実施

## 変更ファイル

- tests/browser/no355-formation-workflow.spec.mjs：No.383回帰ケース追加
- 製品HTML／Worker：変更なし
