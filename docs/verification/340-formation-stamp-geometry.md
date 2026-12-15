# No.340：陣形スタンプ生成・拡縮・ライン選択のproduction helper検証

**日付:** 2026-12-15  
**対象:** `integrated-simulator.html` の `createFormationStamp` / `scaleFormationLines` / `nearestFormationLine` / `formationBounds`

## 検証内容

実装済みproduction関数をテスト側で抽出し、依存する部隊・回転・描画preview・距離関数だけをstub化して実行。

- 四角スタンプ：3本の平行ラインを生成
- 楔スタンプ：3本のV字折れ線を生成
- 円スタンプ：3重の閉じた33点ポリラインを生成
- 拡縮：陣形中心を維持し、倍率どおり外接範囲を拡大
- ライン選択：折れ線の各segmentから最短距離のsegmentを特定

## 結果

**production helper抽出ハーネス：5/5 PASS**

この結果はスタンプ形状データと補助幾何関数の局所検証。DOM/canvas上での実描画、兵士slotへの配置、操作感、実ブラウザE2Eを証明するものではない。

## 残課題

- Chromium実画面で各スタンプを適用し、兵士slotの配置・密度・区画分布を確認
- 8方向ハンドルのドラッグで縦横比・中心・境界clampを確認
- Shift直線／Ctrl折れ線のpointer操作を確認
- 保存・再読込したプリセットの形状・向き・配置を確認
