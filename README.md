# Formation Tactics Prototype

陣形ゲームの操作・戦闘検証用ブラウザプロトタイプです。

## 公開方法（GitHub Pages / Actions不使用）

1. Repository の Settings → Pages を開く
2. Build and deployment の Source を Deploy from a branch にする
3. Branch を main、Folder を /(root) にして Save
4. 数分後、次のURLで公開されます  
   https://es-ueshima.github.io/formation-tactics-prototype/

GitHub Actions の workflow は使用しません。main ブランチへのコミットが公開内容に反映されます。

## 操作（v0.1）

- 部隊の丸をクリックして選択
- B：陣形を描く：戦場をドラッグして前列の線を指定
- 移動経路：選択部隊の移動先までドラッグ
- 移動経路上の黄色い点をドラッグすると経路を編集
- 幅スライダーで陣形の兵士密度・幅を調整
- 一時停止 / 再開、リセット

## 現在の検証範囲

この版は操作確認用です。敵AI、接触、押し合い、戦線変形、士気・敗走などの戦闘ロジックはまだ実装していません。
