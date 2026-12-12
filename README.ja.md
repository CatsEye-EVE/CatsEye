# Cat's Eye

**See New Eden Differently.**

One map. Every route. Your entire New Eden.<br>
A free, comprehensive mapping and navigation platform for EVE Online. Built by a capsuleer, for capsuleers.

[English](README.md) · [한국어](README.ko.md) · 日本語 · [Русский](README.ru.md) · [Deutsch](README.de.md) · [Español](README.es.md) · [Français](README.fr.md)

![Cat's Eye](assets/banner.jpg)

EVE Online のための無料のマップ兼ナビゲーションツールです。マップ、ルート探索、道中の危険度、キャピタルのジャンプ計画、
ワームホールの近道、相場が一つの画面でつながっています。ルートを引くとその道のゲートキャンプやローミングギャングも
表示されます。ジャンプルートはドックできるシステムを優先します。テーラやターナーを通る近道があれば知らせ、運送の前には
5つのハブの相場を並べて比べられます。

| Web版 | デスクトップアプリ |
|---|---|
| **[catseye-eve.github.io/CatsEye](https://catseye-eve.github.io/CatsEye/)** | **[最新リリース](../../releases/latest)** |
| インストール不要。キルメールの集計は3時間ごとに作り直します。 | Windows 10/11、macOS 12以降、Linux x64。90日分のキルメールを PC で読み込み、オフラインでも開けます。 |

ログインは任意です。自分の資産以外は、ログインしなくてもすべての機能をそのまま使えます。作者のサーバーは通らず、個人情報も受け取りません。
ログインした場合、トークンはこの端末にだけ保存され、Fenris とだけやり取りします。詳しくは[ログイン](https://catseye-eve.github.io/CatsEye/guide-ja.html#login)と[プライバシー](#プライバシー)へ。

![Demo](assets/demo-ja.gif)

## 使い方の例

2026年12月2日(水)17時ごろ(日本時間)にマップが出した数字のまま、3つの例を載せます。リンクを開くと同じ画面が
今のデータで表示されます。

### ジタからアマメイクへ

最短ルートは12ジャンプで、うち2回がテーラ経由でした。フォーレントのシグネチャ SAI-210 から入り、テーラの中で
JAO-735 にワープして、エイスターの QOF-456 に出ます。ハイセク中心の安全ルートは27ジャンプでした。
[このルートを開く](https://catseye-eve.github.io/CatsEye/#route=30000142-30002537)

アマメイクにキャンプはありませんでした。それでもソーラーシステム情報では、この時間帯はふだん12キルほど出る
場所です。赤い表示がなくても、先に偵察してから通るのが安全です。

<p><img src="assets/guide/route-en.webp" width="300" alt="ジタからテーラ経由でアマメイクへのルート"> <img src="assets/guide/kills-en.webp" width="300" alt="アマメイクのキルの時間帯"></p>

### 艦載機母艦でジタからVFK-IVへ

艦載機母艦はハイセクからジャンプできないので、まずアウネネンまでゲート6つで移動します。そこから最少ジャンプは2回・13.3光年
ですが、ステーションのない中継地が1か所あります。ステーション経由は3回・13.5光年で、すべての中継地でドック
できます。[このジャンプルートを開く](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=cap&j=5)(艦載機母艦、ジャンプドライブ較正5)

ジャンプドライブ搭載型輸送艦ならジタから直接ジャンプし、アウネネンとイイタンマダンを経由して3回・22.9光年です。
[輸送艦のルートを開く](https://catseye-eve.github.io/CatsEye/#route=30000142-30002904&s=jf&j=5)

### Mobile Depot をジタからアマーへ

ジタで1,494,000で買い、アマーで売り注文にすると(1日141個)、手数料を引いて1億1,391万ISKでした。ジャンプドライブ
搭載型輸送艦なら6ジャンプで1ジャンプあたり1,899万です。深宇宙用特化型輸送艦でハイセクだけを通ると34ジャンプで、
1ジャンプあたり約335万です。表の計算方法は[ガイド](https://catseye-eve.github.io/CatsEye/guide-ja.html#haul)にあります。

<img src="assets/guide/haul-en.webp" width="640" alt="Mobile Depot をジタから各ハブへ運んだときのジャンプあたり利益">

## 機能一覧

| 機能 | 内容 |
|---|---|
| [マップ](https://catseye-eve.github.io/CatsEye/guide-ja.html#modes) | セキュリティ、領有権、連合、ファクションウォーフェア、キルに加わったパイロット数、直近1時間、CRAB ビーコンで色分け |
| [ワームホールチェーン](https://catseye-eve.github.io/CatsEye/guide-ja.html#chain) | アルファ版。ログイン後のジャンプからチェーンを記録、シグネチャ、スタティック、エフェクト別の色、固定、ホーム、自分で付けた名前、チェーンを通るルート、ルームで共有、ドラッグで複数を選んで一度に固定・削除、色マーク、質量の減少・危険とEOL・スーパーEOLの表示、見えない整列グリッド |
| [ルート](https://catseye-eve.github.io/CatsEye/guide-ja.html#route) | 最短・安全ルート、経由地を最短順に、システム・コンステレーション・リージョン・ロー・ヌル単位の回避、ターナー・テーラの近道、目的地をテーラに |
| [ゲートキャンプ](https://catseye-eve.github.io/CatsEye/guide-ja.html#camps) | zKillboard のライブキルフィードで、ロー・ヌルはゲートキャンプ、ハイセクはガンクを確認。今起きている所はマップ全体で赤。ブックマークした所は通知も |
| [ライブキル](https://catseye-eve.github.io/CatsEye/guide-ja.html#live) | 直近1時間のプレイヤーキルをすべて地図に表示。進行中の戦闘は双方の陣営まで、ローミングギャングは通った道まで描き、ルートの近くにいれば警告 |
| [追跡](https://catseye-eve.github.io/CatsEye/guide-ja.html#track) | キャラクター・コーポ・アライアンスがキルメールに出たら通知。ブラウザ、アプリ、Discordチャンネルで受け取れます |
| [ローカル偵察](https://catseye-eve.github.io/CatsEye/guide-ja.html#intel) | ローカルを貼り付けると、アライアンス・コーポごとにまとめ、そのグループがよくキルしている場所と、ランサー攻城艦に乗る人・ジャンプドライブ搭載型輸送艦をキルした人を表示。そのキルメールへのリンク付きで、結果はリンクで共有できます |
| [戦闘分析](https://catseye-eve.github.io/CatsEye/guide-ja.html#pvp) | 自分のゲームログを端末の中で読みます。双方向のダメージ、DPS、誰が誰を拘束したか、武器、命中の質、リペア |
| [Dスキャン分析](https://catseye-eve.github.io/CatsEye/guide-ja.html#dscan) | Dスキャンを貼り付けると距離の帯と艦種ごとにまとめ、ゲームの艦種アイコンを付けます。キャピタル・バブル・サイノ・隠密艦は別に警告します。リンクを送ると、開いた人も同じまとめを見られます |
| [キャピタルジャンプ](https://catseye-eve.github.io/CatsEye/guide-ja.html#jump) | 光年、艦種とスキル別の射程、ステーション優先のジャンプルート |
| [システムカード](https://catseye-eve.github.io/CatsEye/guide-ja.html#system) | 惑星、NPC ステーションとサービス、ミッションエージェント、キルの多い時間帯、領有権の指数、Dotlan・zKillboard・EveWho へのリンク |
| [エージェントファインダー](https://catseye-eve.github.io/CatsEye/guide-ja.html#agents) | レベル・勢力・部門で近いエージェントを探し、マップに人数を表示、LP の使い道、勢力ごとの最寄りNPCステーション |
| [ファクションウォーフェア](https://catseye-eve.github.io/CatsEye/guide-ja.html#modes) | 占領ファクション、交戦中のシステム、勝利ポイントの変化、戦線の状況と義勇軍コーポ、海賊の反乱 |
| [相場](https://catseye-eve.github.io/CatsEye/guide-ja.html#market) | 市場動向(ジタ売値の24時間急騰・急落、場中の約定急増、出来高急増、無機物指数、ISK総量、ジタ市場のヒートマップ)、5ハブの比較、板、価格履歴、手数料を引いたマージン、ジャンプあたり利益 |
| [自分の資産](https://catseye-eve.github.io/CatsEye/guide-ja.html#assets) | ログインすると総資産の推定額と日ごとの推移、資産の構成を示し、資産をアイテム別・場所別にFenrisの平均価格で整理します。売り注文の品と買い注文のエスクローも資産に含みます。アセットセーフティの物は一番上にまとめます。マーケット取引履歴、ソーラーシステムごとの資産額レイヤー、ワームホールの資産の枠、契約の画面もあります |
| [一緒に描く](https://catseye-eve.github.io/CatsEye/guide-ja.html#draw) | マップ上の描画ツールと FC 向けの暗号化共有ルーム |
| [ログイン](https://catseye-eve.github.io/CatsEye/guide-ja.html#login) | キャラクターの位置、艦船、スキル、ジャンプ疲労、キルメール、注文、資産、ウォレット、契約を読み込み、ルートをゲームのオートパイロットへ送ります。自分の資産以外はログインなしでも使えます |
| [ガイド](https://catseye-eve.github.io/CatsEye/guide-ja.html) | 各機能を実例つきで順に説明。マップ上部の **?** ボタンから開けます |

対応言語は日本語、英語、韓国語、ロシア語、ドイツ語、スペイン語、フランス語です。最初はブラウザの言語が7つのどれかならその言語で、
それ以外は英語で開きます。右上の地球儀メニューで変えると、次回もその言語で開きます。

## プライバシー

| 送り先 | 内容 | いつ |
|---|---|---|
| ESI、EVE-Scout、EVE Ref、zKillboard、Fuzzwork、このリポジトリ | 公開ゲームデータの取得 | 開いたときと更新のとき |
| ESI（Fenris） | ローカル偵察に貼り付けたキャラクター名 | 「確認」を押したときだけ |
| zKillboard | ローカル偵察のキャラクターID（60人まで） | ランサー・ジャンプ輸送艦の確認を押したときだけ |
| Fenris eveonline.com | 海賊の反乱状況の取得 | デスクトップアプリのみ、開いたときと更新のとき。Web版はサイト生成時の値を使用 |
| 公開 MQTT 中継サーバー | 接続人数用のランダムな番号1つ、30秒ごと。3分ごとに同じ番号に画面の言語、Cat's Eyeのバージョン、ウェブかアプリかを付けてもう一度 | ページを開いている間。人数表示を押すと止められる |
| 公開 MQTT 中継サーバー | 自分の描画（暗号化） | 共有ルームに入っている間だけ |
| 公開 MQTT 中継サーバー | 自分のチェーン（暗号化）：星系、つながり、シグネチャ、付けた名前 | 共有ルームで「ルームで共有」をオンにしている間だけ |
| CCP の画像サーバー（images.evetech.net） | 艦船の画像とアライアンス・コーポのマークの要求 | Dスキャン分析やローカル偵察が結果を表示するとき |
| GitHub（raw.githubusercontent.com）、だめならこのサイト | バナーとお知らせの一覧と画像の取得 | 開いたときと15分ごと |
| このサイト（GitHub Pages） | パッチノートのファイルの取得 | パッチノートを初めて開いたとき |
| このサイト（GitHub Pages） | 相場ヒートマップのファイルの取得 | 相場タブを開いたとき |
| ESI (Fenris) | 追跡に入れた名前(IDを調べるため) | 追跡を押したときだけ |
| 自分の Discord ウェブフック | 通知の文面(タイトル、システム、リンク) | 自分のウェブフックURLを入れた後、ページかアプリを開いている間だけ |
| Web3Forms（api.web3forms.com）経由で evecatseye@gmail.com | 報告の本文と種類、キャラクター名とID、Cat's Eyeのバージョン、画面の言語、ウェブかアプリか、ブラウザ | 不具合報告で送信を押したときだけ |
| どこにも送らない | 戦闘分析で開いたゲームログ、Dスキャン分析に貼り付けた内容、自分の資産の1日ごとの合計 | 端末の中で読み、保存するだけ |
| Fenris (login.eveonline.com、esi.evetech.net) | ログインと、許可したキャラクター情報([ログイン](https://catseye-eve.github.io/CatsEye/guide-ja.html#login)参照) | ログインした後だけ |

設定、ブックマーク、保存したルート、描画、チェーンはこの端末にだけ残ります。Web版はプログラムのファイルと最後のデータもブラウザに
保存するので、次に開くときは変わったファイルだけを取り、ネットがなくても開けます。

## ダウンロードと更新

| | Web版 | デスクトップアプリ |
|---|---|---|
| キルメールの集計 | 3時間ごとに作り直す | PC で90日分を読み込む。初回は約220MB で数分、その後は新しい日だけ |
| リアルタイムのデータ | 開いたとき、その後は各ソースが許す範囲で5分ごと（テーラ・ターナーは5分ごと、ESI は1時間ごと）、更新ボタン | 同じ。キルメールは30分ごと |
| オフライン | 最後に開いた状態で開く。回線が遅いときは4秒後に保存した画面を先に表示 | 最後の状態で開く。約50MB（`%APPDATA%\CatsEye`、macOS は `~/Library/Application Support/CatsEye`、Linux は `~/.config/CatsEye`） |
| インストール | ブラウザのメニューから「アプリをインストール」、スマホは「ホーム画面に追加」 | インストール不要の exe、dmg、deb、AppImage |
| 通信 | ブラウザ | Chrome と同じ経路なので OS のプロキシや証明書の設定がそのまま使われる |

Windows: [Releases](../../releases/latest) から `CatsEye-<バージョン>.exe` を落として実行するだけです。
Web版の上にあるアプリのメニューから Windows・macOS・Linux を選んで落とすこともできます。ウイルス対策ソフトが exe を止める場合は zip を落として
展開し、`CatsEye.exe` を実行してください。まだコード署名がないので、初回は SmartScreen が警告を出すかも
しれません。「詳細情報」から「実行」を押してください。リリースごとにファイルの SHA256 を載せています
（PowerShell: `Get-FileHash CatsEye-<バージョン>.exe`）。実行前に virustotal.com で調べることもできます。
2.7.0 からはリリースのファイルを GitHub Actions がこのリポジトリのソースからビルドし、署名付きのビルド証明を付けています
（`gh attestation verify CatsEye-<バージョン>.exe --repo CatsEye-EVE/CatsEye`）。
バージョンは左上の名前の横に出て、新しいバージョンが出るとそこで知らせます。

Mac: macOS 12以降(Apple シリコン、Intel とも)で `CatsEye-<バージョン>-mac.dmg` を開き、CatsEye をアプリケーション
フォルダへドラッグします。Apple の公証を受けていないため、初回は起動が止められます。システム設定 → プライバシーと
セキュリティで「このまま開く」を押すか、ターミナルで `xattr -dr com.apple.quarantine /Applications/CatsEye.app` を実行してください。

Linux x64: Ubuntu・Debian は `CatsEye-<バージョン>-linux-amd64.deb` をインストール(`sudo apt install ./CatsEye-<バージョン>-linux-amd64.deb`、
起動は `catseye`)、その他のディストリビューションは `CatsEye-<バージョン>-linux-x86_64.AppImage` に実行権限を付けて(`chmod +x`)
起動します。Ubuntu 24.04 以降は .deb を使ってください。Chromium のサンドボックスに必要な AppArmor プロファイルも入ります。
Mac と Linux のファイルの SHA256 は `SHA256SUMS-mac.txt` と `SHA256SUMS-linux.txt` にあります。

右上の表示がマップの新しさを示します（LIVE、または何分前・何時間前）。押すとサーバー時刻（EVE）と接続中のプレイヤー数に加えて、データごとに何時時点か、どこから取るか、どのくらいの間隔で取るかが出ます。連合リストは5分ごとに再確認し、リスト自体を直したときに日付が変わります。ESI の毎日のメンテナンス（11:00 UTC、
日本時間 20:00）などで取得に失敗したときは、前のデータのまま何が失敗したかを表示します。

リアルタイムのデータは各サーバーのキャッシュ時間を守ります（EVE-Scout 5分、ESI 最大1時間）。その間の更新では
何も送らず、過ぎたあとは変更があるかだけを確かめます。

## データの出典

| 出典 | 使い道 |
|---|---|
| ESI（Fenris） | 領有権、ファクションウォーフェア、直近1時間、マーケットの注文と履歴、スターゲート、キャラクターの所属、コーポとアライアンスの名前とティッカー |
| Fenris eveonline.com | 海賊の反乱（腐敗・鎮圧ステージ、勝利条件） |
| Fenris の静的データ | マップ、名前、NPC ステーション、エージェント |
| Fenris の画像サーバー | アイテムアイコン |
| EVE Ref | 日ごとのキルメールアーカイブ |
| zKillboard | ゲートキャンプ、ガンク、義勇軍の交戦、キルの時間帯、ローカルのグループがよくキルする場所、ローカルのパイロットのランサー・ジャンプ輸送艦の記録 |
| EVE-Scout | ターナー・テーラの接続とシグ（許可を得て使用） |
| Fuzzwork | ハブ相場の集計 |
| Electus Matari のポクヴェン入場マニュアル | C729 出口の候補 |
| EVE University wiki | ポクヴェンの特徴 |
| anoik.is | ワームホールのスタティック |
| verite.space（StarFleetCommander 作成） | 中核アライアンスを毎日合わせる連合マップ |

皆さんに感謝します。

## ビルド

```
cd desktop-map
npm ci
npm run dist          # release/CatsEye-<バージョン>.exe と -win.zip
```

マップデータ: `python3 tools/killers.py fetch CACHE` のあと
`python3 tools/build_map.py --sde eve-online-static-data-latest-jsonl.zip --killers CACHE`。
`map.html` はブラウザでそのまま開けます。

## ライセンス

All rights reserved。Cat's Eye のダウンロード、実行、ここでのコードの閲覧は自由です。改変、他の
プロジェクトへの流用、別の場所への再公開には Enso Mighty の許可が必要です。詳しくは
[LICENSE](LICENSE) をご覧ください。

## 作者

<img src="app/enso.webp" alt="Enso Mighty" width="96" height="96">

作者は **Enso Mighty** です。役に立ったら、ゲーム内で ISK の寄付やバグ・要望のメールを送ってください。
連絡先: [evecatseye@gmail.com](mailto:evecatseye@gmail.com)

EVE Online and the EVE logo are the registered trademarks of CCP hf. All rights are reserved worldwide.
All other trademarks are the property of their respective owners. EVE Online, the EVE logo, EVE and all
associated logos and designs are the intellectual property of CCP hf. Fenris Creations(旧 CCP Games)とは関係のないファン制作ツールです。
