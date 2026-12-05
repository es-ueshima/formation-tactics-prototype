# No.250：マウス操作・再編・将軍ページの実ブラウザ確認

実施日：2026-12-05

## 目的

GitHub Pages上の主要独立ページをChromiumで開き、実際の表示・レイアウト・入力操作へ進めるか確認する。

## 対象

- `formation-operation-ui-test.html`
- `combat-reform-ui-test.html`
- `general-ai-battle-test.html`

## 実施環境・結果

- Chromium：`/usr/bin/chromium`
- Playwright Python APIからheadless Chromiumを起動。
- viewport：1365×900。
- 各GitHub Pages URLへ `domcontentloaded` で遷移を試行。
- 3ページすべてで `net::ERR_BLOCKED_BY_ADMINISTRATOR` が返り、HTMLを取得できなかった。

<badge color="warning">実ブラウザE2E未完了</badge>

## 判定

Chromiumの起動は成功したが、ページのロードが管理者ポリシーでブロックされた。したがって、実画面のレイアウト・マウス操作・pointercancel・Canvas描画の実ブラウザPASSは付与しない。

No.249で確認したJavaScript構文PASS、No.224の模擬DOM／Canvas 19シナリオPASSとは別の結果として扱う。

## 今後の再試行条件

- GitHub Pagesにアクセス可能なブラウザ環境、またはローカルへ実ファイルを配置できる環境を使う。
- 対象HTMLのBlob SHAを確認してから開く。
- 最低限、ライン追加、複数ライン配分、編集、サイズ変更、確定、移動経路作成、経路途中編集、取消しを操作する。
- 画面幅1365pxと800px以下を確認する。
- 操作後の状態とコンソールエラーを記録する。

## 次

ネットワーク制限を理由に検証全体を止めず、No.251以降のシミュレーション・コード検証を継続する。実ブラウザ試験はアクセス可能な環境が得られた時点で再開する。
