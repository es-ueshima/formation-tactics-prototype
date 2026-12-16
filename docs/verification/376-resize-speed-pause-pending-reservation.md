# No.376 — リサイズ・速度変更・一時停止と移動予約Workerの競合

## 結論

**現行の移動予約フローは、画面リサイズと移動速度／旋回速度変更で古いWorkerを無効化し、最新状態を再予約する。手動一時停止／再開は予約中にロックされ、予約前の再生状態をWorker完了後に復元する。**

No.376では製品ロジックの追加修正は不要と判断した。回帰テスト用に `window.__generalBattleTest.resize` を公開し、Playwrightハーネスへ3ケースを追加した。

## 監査結果

### 1. Canvasリサイズ

- `resize()` は旧・新Canvas寸法比 `sx/sy` を計算し、部隊位置・兵士スロット・陣形線・確定済みrouteのpivot／pointsを同じ比率で変換する。
- 未確定routeDraftとrouteEditの座標も変換する。
- pending中のWorkerがあればterminateし、task IDを更新して古い応答を無効化する。
- pending draftがあればそのdraftを引き継いで再予約。確定済みrouteが対象なら変換後のrouteから再予約する。
- 回帰テストではCanvas幅1.25倍・高さ1.2倍を与え、route座標の同比率変換、旧Worker停止、新pending taskを確認する。

### 2. 移動速度・旋回速度

- Worker入力生成時に現在の `moveSpeed`／`turnSpeed` と将軍・兵種補正を読み取る。
- スライダーの変更確定時、pending中なら既存draftを引き継いで `forceInvalidate` 付きで再予約する。
- 連続変更では旧Workerを順次terminateし、最新Worker入力だけが現在の速度値を持つ。
- 追加テストでは移動速度100、旋回速度0.6へ連続変更し、最初と中間のWorker停止、3番目のWorker入力値を確認する。

### 3. 一時停止・再開

- 予約開始時に `wasRunning` を保存し、予約中はシミュレーションを停止する。
- pending中に「再生」を押しても再開を拒否する。
- Worker成功／失敗後、予約開始前に再生中だった場合だけ再開する。開始前に停止中なら停止状態を維持する。
- 追加テストでは、再生中から予約→pending中の再生拒否→Worker成功後の自動再開→手動停止／再開を確認する。

## 変更ファイル

- `integrated-simulator.html`：テストAPIへ `resize` を追加。製品動作ロジックは変更なし。
- `tests/browser/no355-formation-workflow.spec.mjs`：リサイズ、速度変更、pause/resumeの3回帰ケースを追加。

## 検証

- 統合HTML inline script：V8構文コンパイル PASS
- 移動Worker：V8構文コンパイル PASS
- Playwrightハーネス：V8構文コンパイル PASS
- ソース契約監査：11/11 PASS（resize公開、旧Worker無効化、座標変換、draft／確定route再予約、最新速度入力、速度変更時再予約、pending中の再生ロック、再生状態復元、3つの回帰ケース）。
- **実Chromium／実WorkerのPlaywright実行は未実施。** したがって今回のPASSは構文・ソース監査であり、ブラウザE2Eの成功を意味しない。

## 次工程

No.377では、予約中の部隊状態変化（敗走・route消失）とリサイズ／速度変更が同時に発生した場合の再予約優先順位、draft所有者の維持、古いWorker応答の破棄をまとめて監査する。
