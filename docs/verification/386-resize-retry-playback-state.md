# No.386：連続リサイズ・既存経路・paused・Worker再試行

## 目的
No.385のリサイズ修正が、連続リサイズやdraftのない既存経路にも適用されること、初期pausedを変化させないこと、Worker起動例外後の再試行でも初期状態を保つことを確認する。

## 回帰テスト
- [x] 初期runningのB draftを連続2回リサイズ：旧Workerを順に無効化し、最新Worker成功後runningへ復帰
- [x] draftなし・A既存経路・初期pausedでリサイズ：最新Worker成功後もpausedを維持
- [x] 初期runningでWorker constructor例外：draftとrunningを保持
- [x] 起動例外後に再試行：wasRunning=trueを引き継ぎ、成功後runningへ復帰してdraft確定

## 判定
No.385で追加したresize時のwasRunning退避・復元で上記の状態遷移をカバーできる。製品コードの追加変更は不要と判断。統合HTML inline script・Worker・Playwright harnessの構文検査はすべてPASS。resize時の状態退避・draft/既存経路別復元・Worker世代照合・起動例外後の再試行を含むソース監査10/10 PASS。実Chromium E2Eは未実行。

## 次
No.387：連続リサイズ中に古いWorkerのsuccess/errorが割り込む順序、draft取消・既存経路の継続／中断と再生状態の組合せを検証する。
