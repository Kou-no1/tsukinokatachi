# 月のかたちシミュレーター

[月のかたちシミュレーターを開く](https://manabitane.jp/tsukinokatachi/)

小学6年理科「月と太陽」の実験教材。月の位置と太陽の方向を変えて、地球から見た月の形を調べられます。「今夜の月」は端末時計をもとに、その日の日本時間20時の月を計算します。

初めて使うときは「満月にしてみる」を押し、次の半月と見くらべます。手順を先に見たいときは、画面上の「使い方を動画で見る」から字幕付きの実演を再生できます。

## 中学3年の発展「金星の満ち欠け」

金星と地球の軌道を、太陽を中心とする同じ平面上の二つの円で表した模型です。金星の位置を動かし、地球に近い側では大きく細く、遠い側では小さく丸く見える様子を同じ倍率で比べられます。[金星のシミュレーターを開く](https://manabitane.jp/tsukinokatachi/venus.html)

## 開き方

学校の端末では、上の公開リンクを通信できる状態で開きます。画面上部に「オフラインで使えます」と出れば、同じブラウザー・同じURLから通信を切って開き直せます。

手元で試すには、このフォルダーで `node tools/serve.mjs` を実行し、ブラウザーで [ローカル教材](http://127.0.0.1:8000/) を開きます。配布ファイルを編集した後は `node tools/precache.mjs` でオフライン保存用の版とファイル一覧を更新します。

`main` にプッシュすると、GitHub Actions が `node --test` でテストを実行し、成功するとオフライン保存用の一覧を再生成して `dist` の内容を GitHub Pages に公開します。

## 教材と素材

- [仕様書](docs/spec.md) ／ [設計書・検証条件](docs/design.md)
- 月面画像はNASAの色地図を地球側から正射投影したものです。クレジットは NASA's Scientific Visualization Studio。[CGI Moon Kit](https://svs.gsfc.nasa.gov/4720/)
- 天文計算には Astronomy Engine 2.1.19 を同梱しています。MITライセンスは配布ファイルの冒頭にあります。[Astronomy Engine](https://github.com/cosinekitty/astronomy)
