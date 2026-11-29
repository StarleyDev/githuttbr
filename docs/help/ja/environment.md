---
title: 環境チェック
category: はじめに
order: 6
summary: GitHuttBr が自身のインストール外で頼っているもの — git、LFS、ネイティブターミナル、git の credential helper、GitHub CLI、ファイル監視 — を 1 か所でチェックします。
keywords: git が見つからない spawn git ENOENT git インストール windows winget 環境 environment ドクター 診断 チェック git バージョン lfs node-pty ターミナル 基本シェル credential helper store gh github cli スコープ workflow inotify max_user_watches
source: d45b33690e6b180682456ffe9692a40c623d7064
---

# 環境チェック

リポジトリとはまったく関係のない失敗もあります。原因はマシンのほうです。プロファイルでの
サインインには古すぎる git、知らないうちに基本モードに落ちたターミナル、workflow ファイルを
push できない GitHub CLI のログイン。どれも後になって、別の作業の途中にあいまいなエラーと
して現れます。**設定 → 環境**(コマンドパレットの *Settings: Environment* でも可)は、
それらを先にチェックします。

[リポジトリのドクター](repo-settings.md) は別の問いに答えます。*このリポジトリ* が
`.githuttbr.json` の求めるとおりにここでビルドできるか、です。環境チェックはアプリ自体を
対象とし、どのリポジトリでも同じです。

![設定の環境チェック](../../screenshots/settings-environment.webp)

## git が見つからないとき

GitHuttBr はコンピューターにインストールされている git を使い、自前の git は同梱していません。`PATH` 上に git がないとすべての操作が失敗し、生のエラー `spawn git ENOENT` では理由がわかりません。そのためアプリは起動のたびに git を確認します。見つからなければ、ウィンドウ上部の赤い帯がそれを知らせます。帯には、プラットフォームに定番のインストールコマンドがある場合はそのコマンド (Windows では `winget install --id Git.Git -e`、macOS では `xcode-select --install`)、git のダウンロードページを開く **Git をダウンロード** ボタン、このページを開く **環境** ボタンが並びます。それでもトーストに出たエラーも同じように説明されます。

![git が見つからないときの上部の帯 (Windows)](../../screenshots/git-missing.webp)

フォルダーがなくなったリポジトリ (移動、名前の変更、削除をした、または接続されていないドライブにある) も、同じ生のエラーで失敗します。GitHuttBr は先にフォルダーを確認してそのことを伝えるので、フォルダーがないだけなのに git を再インストールすることはありません。

Windows でよくある原因は次のとおりです。

- Git for Windows が一度もインストールされていない。たとえば GitHub Desktop は、ほかのプログラムからは見えない専用の git を使っています。
- インストーラーで *Use Git from Git Bash only* が選ばれた。GitHuttBr はインストールフォルダー (後述) から git を見つけられますが、ほかのプログラムは見つけられません。直すには、インストーラーをもう一度実行し、サードパーティのソフトウェアからもコマンドラインで git を使えるようにするオプション (*Git from the command line and also from 3rd-party software*) を選んでください。
- GitHuttBr を開いたまま git をインストールした。

Windows のプログラムは起動したときの `PATH` を持ち続けます。そのため git をインストールしたら、帯の **再確認** を押してください。再起動は要りません。GitHuttBr は現在の `PATH` をレジストリから読み直し、Git のインストーラーが使うフォルダー (`Program Files\Git\cmd`、`AppData\Local\Programs\Git\cmd`、Scoop の `shims`) も探します。これで *Git Bash only* のインストールもカバーされます。git が見つかると、開いているリポジトリが再読み込みされます。その間に git がなくて操作が失敗した場合も、アプリは同じ検索を自動で行います。読み取りは 1 回だけやり直し、書き込みはあなたが実行し直せるように残します。

macOS と Linux では、**再確認** で見つかるのは起動時にすでに `PATH` にあったフォルダーの git だけです。Homebrew やシステムのパッケージマネージャーはそこにインストールします。それ以外の場所なら、アプリを再起動してください。システムがどの git を見つけるかは、新しいターミナルで `where git` (Windows) または `command -v git` (macOS、Linux) を実行すると確認できます。

## チェックする項目

| 行 | 緑の意味 | 黄または赤の意味 |
|----|----------|------------------|
| **Git** | git 2.31 以降が `PATH` にある | 2.31 より古い: [プロファイル](profiles.md)のアカウントが fetch と push でサインインできない。ない: git をインストールするまで何も動かない |
| **Git LFS** | `git lfs` がインストール済み | 未インストール。LFS にファイルを置くリポジトリだけが必要とする |
| **ターミナル** | ネイティブターミナルが読み込まれた | [ターミナル](terminal.md)が基本モードで動作: 色なし、サイズ変更なし、全画面プログラムなし |
| **Credential helper** | git に HTTPS パスワード用の helper がある — グローバル、または特定ホスト向け(`gh auth setup-git` が設定するもの) | helper がなく、GitHuttBr の外の git が毎回尋ねる。または平文で保存する `store`。[Credential helper](credentials.md) を参照 |
| **GitHub CLI** | `gh` が `workflow` スコープ付きでログイン済み | それなしでログイン: GitHub は `.github/workflows` を変更する push をすべて拒否する |
| **ファイル監視**(Linux) | inotify の上限が 65,536 以上 | 上限が低いと大きなリポジトリをいくつか開いただけで尽き、新しいフォルダーでステータスが更新されなくなる |

当てはまらない行は表示しません。インストールされていない、またはログインしていない
GitHub CLI と、macOS と Windows のファイル監視です。

## 見つかった問題の直し方

修正方法がある場合、行はそれをコピーボタン付きのコマンドとして示します。たとえば
`gh auth refresh -h github.com -s workflow` は足りないスコープを追加し、`sysctl` の 1 行が
inotify の上限を上げます。**このページ自身が何かを実行することはありません。** 修正の
なかには `sudo` が必要なものやグローバル設定を変えるものがあり、実行前に読むのはあなたの
役目です。実行したら **再確認** を押してください。

## 制限

- アプリ自身のプロセスから見えるものをチェックします。ターミナル内でだけ `PATH` を変える
  シェルのプロファイルがあると、両者が食い違うことがあります。
- GitHub CLI の行は `gh` 自身のログインを反映し、**設定 → 接続済みアカウント** で接続したアカウントでは
  ありません。両者は別の資格情報です。そちらで `workflow` スコープが足りない場合は、拒否
  された push として現れます。
- インストールされているものを報告します。何もインストールや更新はしません。
- `PATH` 以外では、標準のインストールフォルダーでしか git を探しません。GitHub Desktop の専用コピーやポータブル版は、そのフォルダーが `PATH` に入るまで見つかりません。
