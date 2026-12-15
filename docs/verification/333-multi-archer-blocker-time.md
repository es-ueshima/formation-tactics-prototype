# No.333：複数弓兵によるfriendly fire blocker損耗速度（2026-12-15）

## 目的

No.332で測定した1射手時のblocker死亡時間を基準に、同じblockerを複数の弓兵が同時に射線へ入れた場合、friendly-fire損耗がどの程度速くなるか確認する。

## 結果

**Node.js v22.16.0：2/2 PASS。**

| 弓兵数 | blocker row0死亡まで | 時間 |
|---:|---:|---:|
| 1 | 11,575 tick | 192.9秒 |
| 2 | 5,788 tick | 96.5秒 |
| 3 | 3,859 tick | 64.3秒 |

- 2射手は1射手の約1/2、3射手は約1/3の時間でblockerを排除。
- 各tickで全弓兵のfriendlyFire incidentを先に作り、同じtick内で順にapplyFriendlyFireDamage()を適用。

## 判断

- 複数弓兵を同じ射線へ配置すると、blocker排除までの時間はほぼ射手数に反比例する。
- これは同じ射線・固定配置での損耗速度であり、戦場での弓兵配置・射線・敵の移動を含まない。
- 同一tickに複数incidentが同じblockerを参照するため、前のincidentでslotが死亡した場合、後続incidentはapplySectionDamage()の通常のoverflow配分に従う。今回の条件では死亡後の射線は次tickで開き、死亡時間の測定は成立。
- 製品コード変更なし。

## 制約

- buildAttackResolution/applyFriendlyFireDamage/applySectionDamageをNode harnessへ転記。
- 敵味方の移動、実update(dt)、実AI、Canvas/Workerは含まない。

## 次工程

1. 同一tickに同じblockerへ複数incidentが重なる時のoverflowが、射線外の後列へ損害を与えるかを個別に確認する。
2. 必要なら「射線blockerへの損害は該当slotで止める」仕様を検討する。
3. 人間による初見プレイテストは行わない。

**結論：** 1〜3射手でblocker排除時間は192.9／96.5／64.3秒。射手数にほぼ反比例して短縮。2/2 PASS。


## No.334修正後の回帰再確認（2026-12-15）

Node.js 2/2 PASS。1／2／3射手で11,575／5,788／3,859tickを再確認。 No.334のblocker slot残HPcap・stale incident無視を組み込んだテストハーネスで再実行。製品コードの追加変更なし。
