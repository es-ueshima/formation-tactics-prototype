# No.273：標的切替時の速度履歴リセット

日付：2026-12-14  
対象：No.267独立射撃ハーネス（監査時blob SHA `2431bfc00754304841ddf56e3540e6099e84fc6e`）  
区分：射撃モデルの履歴管理検証。製品コード未変更。

## 1. 発見

No.267の独立射撃ハーネスは、速度履歴を `attacker.id + "|" + target.id` で保持する。これは標的ごとの履歴を分けるが、射手がA→B→Aと切り替えた場合、Aの古い履歴がMap内に残り、復帰時に再利用される。

現行の履歴取得部分：

```js
function observeVelocity(attacker,target,t){const key=attacker.id+"|"+target.id;let h=history.get(key);if(!h){h={samples:[],v:{x:0,y:0}};history.set(key,h)}h.samples.push({x:target.x,y:target.y,t});while(h.samples.length>2&&t-h.samples[0].t>.5)h.samples.shift();if(h.samples.length>1){const a=h.samples[0],b=h.samples[h.samples.length-1],d=b.t-a.t;if(d>0)h.v={x:(b.x-a.x)/d,y:(b.y-a.y)/d};}return h.v;}
 function applyMe
```

標的Aを追跡していた時の速度を、いったんBへ切り替えた後にAへ戻った瞬間の予測に混ぜると、Aの未観測期間をまたいだ誤った速度が算出され得る。

## 2. 候補ルール

射手ごとに現在の標的IDを保持する。標的IDが変わったら、その射手の古い標的履歴を全て破棄し、新標的の初回観測を速度0として開始する。同じ標的を継続追跡している間だけ履歴窓を維持する。

## 3. 検査結果

履歴窓0.5秒の仮条件で、A継続→Bへ切替→Aへ復帰→Aの新規観測を検証。**4/4 PASS**。

| 検査 | 結果 |
|---|---|
| 同じ標的を追跡中は速度履歴を継続 | PASS |
| AからBへの切替で履歴を初期化 | PASS |
| BからAへ戻ってもAの古い履歴を再利用しない | PASS |
| 切替後の新しい観測だけで速度を再計算 | PASS |

GitHub mainから取得した独立テストページのJavaScriptをV8＋DOMモックで実行。実Chromium統合E2Eではない。

## 4. 判断

- 標的別Mapだけでは不十分。標的を離れた時点で、その射手の過去履歴を破棄する。
- 標的切替直後の初回観測は速度0。少なくとも次の観測が得られるまで古い速度を使わない。
- 射手ごとに現在標的を1つだけ保持する設計にすれば、履歴の残存と再利用を避けやすい。
- この履歴管理はNo.267の独立射撃ハーネス上の改善案。統合HTMLに個別矢の速度履歴が接続されたわけではない。

**製品コード・製品値は未変更。**

テストページ：[No.273 標的切替時の速度履歴リセット](../../no273-target-switch-velocity-reset.html)  
結果JSON：[No.273データ](data/no299-target-switch-v43.json)

## 5. 次工程

1. No.271/272の遮蔽slotId・同時解決ルールに、標的切替後の予測着弾点を接続する。
2. 標的が途中で敗走・死亡した場合の切替と飛翔中矢の扱いを確認する。
3. その後、独立射撃モデルを統合HTMLへ接続する前に、混成3対3の複数標的・支援・区画損耗の統合契約を確定する。
