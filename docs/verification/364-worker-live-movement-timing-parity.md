# No.364 — Worker予測と実移動進行の時間整合性

## 判定

**移動予測と実移動の基本更新式・刻み幅は一致。移動完了時の予約状態表示に不備があったため修正。**

Workerは1/60秒刻みで、経路の旋回・直進・最終角度への整列をシミュレートする。製品側の `moveBlue()` も同じ `FIXED_DT=1/60` を使い、同じ分岐順で進行する。予約開始時刻は `globalStartAt=elapsed+delay` とし、実更新側は `elapsed<=globalStartAt` の間は待機するため、Worker側のdelay適用と実移動開始のタイミングも対応する。

## 発見・修正

`updateGlobalMovementSchedule()` は全routeが消えた際に `active=false` だけを設定し、`status='scheduled'` のまま残していた。移動が終わっているのに状態が予約中に見えるため、以下を追加。

- `status='complete'`
- `completedAt=elapsed`
- ステータス表示を「移動完了」に更新
- 完了メッセージを一度だけ表示（active状態からの遷移時のみ）

製品修正コミット：`92379a6ba6b4319aed0d204e9597e7a4abcbb554`

## ブラウザ統合ハーネス

No.355〜363の既存シナリオの後に、Native Workerを復帰させる実Workerシナリオを追加。

1. A部隊だけに移動経路を設定し、実Workerで予約する。
2. Workerが返したdelayとduration、予約開始時刻を取得。
3. 実際の `moveBlue()` を固定tickで進め、routeがnullになる完了tickを記録。
4. 実移動時間とWorker予測durationの差が1 tick以内であることを検査。
5. 次tickでscheduleが `active=false` かつ `status='complete'` になることを検査。

## 検証状況

- 製品HTML inline script構文コンパイル：PASS
- Playwrightハーネス構文コンパイル：PASS
- ソース監査：WorkerとmoveBlueの1/60秒刻み・同一旋回／直進／settling分岐を確認
- 実Chromium／実Worker E2E：未実施（この環境からリポジトリをローカル実行環境へ配置できない制約を継続）
- 製品修正：移動完了状態の表示のみ。移動物理・経路計画の式は変更なし。

## 残作業

No.355〜364のPlaywright統合ハーネスをローカルChromiumで実行し、実Workerの予測時間とCanvas上の移動挙動を確認する。人間による初見プレイテストは対象外。
