# No.338 陣形操作のpointercancel復元・再編中入力ガード

日付：2026-12-15  
状態：製品修正済み／production-source静的ハーネス7/7 PASS／実ブラウザE2E未完了

## 発見した問題

No.337で陣形スタンプ・折れ線描画を追加した後、既存プレビューを編集中にpointercancelが発生すると、キャンセル対象のドラッグだけでなく、ドラッグ開始前から存在していた未確定プレビュー全体まで破棄される経路があった。

具体例：
1. 四角スタンプを配置し、ホイールやハンドルで調整する。
2. 追加ラインまたは既存ライン編集を開始する。
3. OS操作・ポインタ捕捉解除などでpointercancelが発生する。
4. 元のスタンププレビューまで消える。

また、陣形の戦闘中再編が進行中かどうかを確認する前にCtrl折れ線分岐へ入るため、Ctrlクリックだけは再編中でも下書きを開始できる順序になっていた。

## 修正

対象：`integrated-simulator.html`

- formationPointerDown()の再編中ガードをCtrl折れ線処理より前へ移動。
- 陣形追加・既存ライン編集・サイズ変更の開始時に、操作前のライン形状（originalLines）と、既存プレビューの有無（hadPreview）を保存。
- pointercancel時は、既存プレビューがあれば操作前のラインへ戻してプレビューを再計算する。
- 操作開始時に既存プレビューがなかった場合は、今回の操作プレビューだけを取り消す。
- 移動折れ線・陣形折れ線のpointercancel処理は維持。

## 検証

現在のproduction sourceをGitHubから取得し、関数・イベントハンドラの実ソースに対して静的な局所ハーネスを実行。

| 検査 | 結果 |
|---|---|
| 再編中ガードがCtrl折れ線より前 | PASS |
| 追加ラインで操作前プレビューを保存 | PASS |
| 既存ライン編集で操作前プレビューを保存 | PASS |
| サイズ変更で操作前プレビューを保存 | PASS |
| pointercancelで既存プレビューを復元 | PASS |
| 元プレビューがない場合は今回のプレビューを取消 | PASS |
| 移動／陣形折れ線の取消処理を維持 | PASS |

**7/7 PASS。** さらに、production sourceからformationPointerDown()とpointercancel callbackを抽出し、mock state上で実関数を実行する動作ハーネスを追加。既存プレビューありの復元、既存プレビューなしの取消、再編中Ctrl入力拒否、点編集途中の復元を4/4 PASS。テスト：[no338-formation-pointercancel-rollback.test.mjs](../../tests/no338-formation-pointercancel-rollback.test.mjs)。実際のcanvas pointer eventを動かすChromium E2Eではなく、DOM／canvas外のproduction-function harnessである。操作中の描画・配置slot・確定処理の実ブラウザ確認は未完了。

## 次工程

1. Chromiumでスタンプ配置→サイズ変更→pointercancelを実操作し、元プレビューが維持されるか確認。
2. 既存プレビューあり／なしの両方で、追加ライン・ライン移動・点編集・8ハンドルresizeのpointercancelを確認。
3. 再編中にCtrlクリックしても折れ線下書きが開始されないことを確認。
4. Shift直線・Ctrl折れ線の確定／取消と、移動速度ホイール・routeDraft・globalMovePendingの競合を実ブラウザで確認。
5. 人間による初見プレイテストは引き続きスキップ。
