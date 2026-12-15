# No.363 — 移動再予約時のWorker入力・旧スケジュール非継承

## 判定

**製品コードの追加修正は不要。Worker入力は再予約ごとに最新状態から再構築される。** 速度・旋回速度は各unit入力の `moveSpeed`／`turnSpeed`、兵種・将軍の補正は `moveMod`／`turnMod` としてWorkerへ渡され、Worker側でその値を使用する。

## 監査結果

- `buildGlobalMoveInput()` は呼び出しごとに現在の移動速度・旋回速度、選択部隊の兵種補正、将軍補正を読み直す。
- `requestGlobalMoveSchedule()` はpending中の再予約時に旧Workerをterminateし、task IDを更新してから入力を再構築する。
- 兵種／将軍変更ハンドラはpending中のdraftを引き継ぎ、`forceInvalidate=true` で再予約する。速度／旋回速度変更も同じく再予約する。
- Workerはunitごとの `moveSpeed`／`turnSpeed`／`moveMod`／`turnMod` を読み、移動ステップと旋回ステップの計算に利用する。
- Workerへの新規入力は経路・部隊状態・速度パラメータであり、前回scheduleの `delays`／`durations`／`end` は入力に含まれない。
- 成功応答では `globalMoveSchedule` を応答値で再構築するため、前回の遅延・所要時間を引き継がない。

## 追加した連続変更シナリオ

Playwrightブラウザ統合ハーネスに以下を追加。

1. 初期値（移動速度72／旋回速度1.25／歩兵／攻勢型）でWorker入力を取得。
2. 旧scheduleに遅延[2,3,4]・所要時間[8,9,10]・終了14秒を設定。
3. pending中に移動速度95 → 旋回速度0.75 → 軽騎兵 → 守勢型の順で変更。
4. 各段階のWorker入力値、旧Workerのterminate、新task IDを検査。
5. 最終入力の補正値が移動1.215／旋回1.008となることを検査。
6. 新しい応答（遅延[4,5,6]・所要時間[11,12,13]・終了19秒）でscheduleが完全に置き換わり、pendingが解除されることを検査。
7. Worker入力に前回scheduleの遅延・所要時間が含まれないことを検査。

## 検証

- 製品HTML inline script構文コンパイル：PASS
- Playwrightハーネス構文コンパイル：PASS
- source audit：5/5 PASS
- 実Chromium／実Worker E2E：未実施（既存のローカル実行環境制約を継続）
- 製品ロジック変更：なし。テストハーネスと検証記録のみ更新。

## 残作業

ローカルChromiumでNo.355〜363の統合ハーネスを実行し、実DOMイベント・Worker通信・Canvas操作のE2E結果を取得する。人間による初見プレイテストは対象外。
