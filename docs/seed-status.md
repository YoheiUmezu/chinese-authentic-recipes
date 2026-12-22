# シード状況（候補 URL の存在確認結果）

- 確認日: 2026-12-23
- 方法: WebSearch で得た URL を `scripts/check-seeds.mjs` が **curl で HTTP ステータス・転送先・サイズ・robots.txt だけ**確認（本文は保存せず破棄、ブラウザ・VPN は不使用、同一ホスト 2 秒間隔）。
- **確認はこの Mac の通常回線から**行いました。米国 VPN 出口経由ではありません。**中国本土のサイト（meishichina / xiachufang / douguo / xinshipu / sohu 等）は米国出口から不安定、または別の判定になる可能性**があります（本土サイトは国外 IP にボット対策・地域制限を掛けることがあります）。実収集時は `COLLECT_LIMIT=3` の試行で再確認してください。
- 台湾（icook.tw・food.ltn.com.tw）・Wikipedia/Wikibooks/Wikisource・香港系は、今回の確認では応答が安定していました。
- ステータス: **valid** = 採用（seeds.txt で有効）/ **blocked** = 403・429・ボット検証・robots 禁止・タイムアウト・消滅・ソフト404 の疑い（コメントアウト）/ **filtered** = 到達可だが簡易版等で正統派フィルタ該当（コメントアウト）/ **non-recipe** = 到達可だがレシピ本文ではない（コメントアウト）。

## 地域別件数

| 地域 | 有効（採用） | ブロック | 正統派フィルタ該当 | 非レシピ | 候補合計 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 北部 (north) | 22 | 27 | 0 | 5 | 54 |
| 南部 (south) | 43 | 18 | 3 | 21 | 85 |
| 西部 (west) | 29 | 15 | 0 | 3 | 47 |
| 東部 (east) | 34 | 25 | 0 | 4 | 63 |
| **合計** | 128 | 85 | 3 | 33 | 249 |

## ホスト別の傾向

| ホスト | 採用 | 非採用 | 主な理由 |
| --- | ---: | ---: | --- |
| collection.news | 0 | 3 | HTTP 403（ボット対策/アクセス制限の可能性） |
| cook1cook.com | 5 | 0 |  |
| food.ltn.com.tw | 10 | 0 |  |
| global.hk01.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| gs.ctrip.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| guide.michelin.com | 0 | 3 | 本文が極小 |
| health.tvbs.com.tw | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| health.udn.com | 0 | 2 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| home.meishichina.com | 0 | 15 | HTTP 403（ボット対策/アクセス制限の可能性） |
| icook.tw | 71 | 0 |  |
| ja.wikibooks.org | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| kuomama.blogspot.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| m.bjnews.com.cn | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| m.maigoo.com | 0 | 2 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| m.meishichina.com | 0 | 3 | HTTP 403（ボット対策/アクセス制限の可能性） |
| m.sohu.com | 0 | 1 | robots.txt が User-agent:* でこのパスを Disallow |
| m.thepaper.cn | 0 | 2 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| m.voc.com.cn | 0 | 3 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| m.xiachufang.com | 0 | 31 | ログイン/検証/エラーページへ転送 / HTTP 429（ボット対策/アクセス制限の可能性） |
| madewithlau.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| news.tvbs.com.tw | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| std.stheadline.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| supertaste.tvbs.com.tw | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| uptogo.com.tw | 0 | 1 | HTTP 403（ボット対策/アクセス制限の可能性） |
| www.163.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.bowtie.com.hk | 0 | 2 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.chinanews.com.cn | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.christinesrecipes.com | 6 | 0 |  |
| www.douguo.com | 0 | 2 | HTTP 403（ボット対策/アクセス制限の可能性） |
| www.epochtimes.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.hakkaonline.com | 0 | 1 | タイムアウト/接続失敗 |
| www.huxiu.com | 0 | 1 | HTTP 405 |
| www.ihchina.cn | 1 | 0 |  |
| www.meishichina.com | 0 | 1 | HTTP 403（ボット対策/アクセス制限の可能性） |
| www.mirrormedia.mg | 0 | 3 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.news.cn | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.orientalcuisine.my | 0 | 1 | HTTP 403（ボット対策/アクセス制限の可能性） |
| www.ourchinastory.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.peopleapp.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.sohu.com | 0 | 1 | robots.txt が User-agent:* でこのパスを Disallow |
| www.stheadline.com | 0 | 5 | 正統派フィルタ該当（簡易/快手/改良 等のタイトル・URL） / レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.thenewslens.com | 0 | 1 | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| www.umami.recipes | 1 | 0 |  |
| www.visitbeijing.com.cn | 2 | 2 | タイムアウト/接続失敗 (curl: (60) SSL certificate proble |
| www.xiachufang.com | 0 | 1 | ログイン/検証/エラーページへ転送 |
| www.xinshipu.com | 0 | 18 | HTTP 403（ボット対策/アクセス制限の可能性） |
| zh.wikibooks.org | 15 | 0 |  |
| zh.wikipedia.org | 16 | 0 |  |
| zh.wikisource.org | 1 | 0 |  |

## 北部 (north)

| 料理 | URL | ステータス | 理由 |
| --- | --- | --- | --- |
| 北京烤鸭 | https://home.meishichina.com/recipe-13692.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 北京烤鴨 | https://icook.tw/recipes/182351 | valid (200) | HTTP 200 |
| 北京烤鴨 | https://icook.tw/recipes/358035 | valid (200) | HTTP 200 |
| 葱烧海参 | https://m.xiachufang.com/recipe/16207/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 葱烧海参 | https://www.peopleapp.com/rmharticle/30021974539 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 蔥燒海參 | https://icook.tw/recipes/335884 | valid (200) | HTTP 200 |
| 蔥燒海參 | https://icook.tw/recipes/368322 | valid (200) | HTTP 200 |
| 刀削麵 | https://icook.tw/recipes/315925 | valid (200) | HTTP 200 |
| 德州扒鸡 | https://www.xinshipu.com/zuofa/59501 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 地三鮮 | https://icook.tw/recipes/72476 | valid (200) | HTTP 200 |
| 东北小鸡炖蘑菇 | https://home.meishichina.com/recipe-53577.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 东北正宗锅包肉 | https://www.xinshipu.com/zuofa/16964 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 東北地三鮮 | https://food.ltn.com.tw/article/1660 | valid (200) | HTTP 200 |
| 東北酸菜白肉鍋 | https://icook.tw/recipes/184446 | valid (200) | HTTP 200 |
| 狗不理包子 | https://www.thenewslens.com/article/86641 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 狗不理包子 | https://www.visitbeijing.com.cn/article/4EY8AWfgmCq | blocked | タイムアウト/接続失敗 (curl: (60) SSL certificate problem: certificate has expired
More details here: h) |
| 锅包肉 | https://m.xiachufang.com/recipe/106918201/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 锅包肉 | https://www.xinshipu.com/zuofa/65763 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 河南烩面 | https://m.bjnews.com.cn/detail/1738373880168955.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 河南羊肉烩面 | https://m.xiachufang.com/recipe/102186621/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 煎饼果子 | https://icook.tw/recipes/277233 | valid (200) | HTTP 200 |
| 焦圈 | https://www.xinshipu.com/zuofa/62755 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 九转大肠 | https://home.meishichina.com/recipe-27731.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 九转大肠 | https://m.xiachufang.com/recipe/106697908/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 九转大肠 | https://www.douguo.com/cookbook/1112898.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 烤鸭技艺 | https://www.visitbeijing.com.cn/article/4Nly8R5MDhp | valid (200) | HTTP 200 |
| 老北京炸酱面 | https://www.visitbeijing.com.cn/article/47QmSbf3unw | valid (200) | HTTP 200 |
| 老北京炸酱面 | https://www.visitbeijing.com.cn/article/47QoLAmOhCr | blocked | タイムアウト/接続失敗 (curl: (60) SSL certificate problem: certificate has expired
More details here: h) |
| 老北京炸醬麵 | https://icook.tw/recipes/385677 | valid (200) | HTTP 200 |
| 木須刀削麵 | https://icook.tw/recipes/187878 | valid (200) | HTTP 200 |
| 内蒙古传统手把羊肉 | https://m.xiachufang.com/recipe/103494763/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 全聚德挂炉烤鸭 | https://www.news.cn/culture/20250317/6823f3136a1f43c0871056fbdadcdd87/c.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 山西刀削面 | https://m.thepaper.cn/baijiahao_19599195 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 山西莜面饺子 | https://www.xinshipu.com/zuofa/279208 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 手把羊肉 | https://home.meishichina.com/recipe-310781.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 手抓肉 | https://zh.wikipedia.org/zh-cn/手抓肉 | valid (200) | HTTP 200 |
| 酸菜白肉(杀猪菜) | https://m.xiachufang.com/recipe/17883/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 酸菜白肉鍋 | https://food.ltn.com.tw/article/5143 | valid (200) | HTTP 200 |
| 糖醋鍋包肉 | https://icook.tw/recipes/482788 | valid (200) | HTTP 200 |
| 糖醋黄河鲤 | https://www.meishichina.com/Eat/RMenu/200802/31534.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 糖醋黄河鲤鱼 | https://www.douguo.com/cookbook/2076166.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 糖醋黄河鲤鱼 | https://www.xinshipu.com/zuofa/60909 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 糖醋鲤鱼 | https://www.xinshipu.com/zuofa/225411 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 糖醋鲤鱼（专业版） | https://m.xiachufang.com/recipe/103674564/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 天津煎餅果子之油條 | https://icook.tw/recipes/232395 | valid (200) | HTTP 200 |
| 小鸡炖蘑菇 | https://www.xinshipu.com/zuofa/88897 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 小雞燉蘑菇 | https://icook.tw/recipes/87839 | valid (200) | HTTP 200 |
| 油爆肚头 | https://www.xinshipu.com/zuofa/101292 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 莜面栲栳栳 | https://www.xinshipu.com/zuofa/154732 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 炸醬麵 | https://food.ltn.com.tw/article/11436 | valid (200) | HTTP 200 |
| 炸醬麵 | https://icook.tw/recipes/26219 | valid (200) | HTTP 200 |
| 炸醬麵 | https://icook.tw/recipes/290947 | valid (200) | HTTP 200 |
| 炸醬麵（老北京） | https://icook.tw/recipes/411863 | valid (200) | HTTP 200 |
| 正宗北京烤鸭 | https://m.xiachufang.com/recipe/100624391/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |

## 南部 (south)

| 料理 | URL | ステータス | 理由 |
| --- | --- | --- | --- |
| 白切鸡 | https://m.xiachufang.com/recipe/184997/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 白切鸡 | https://zh.wikipedia.org/zh-hans/白切雞 | valid (200) | HTTP 200 |
| 白切雞 | https://madewithlau.com/recipes/white-cut-chicken | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 白切雞 | https://www.bowtie.com.hk/blog/zh/營養貼士/白切雞飯/ | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 白切雞 | https://www.umami.recipes/zh-Hant/recipe/9lPFCuyzjLWlxYlAzI7A | valid (200) | HTTP 200 |
| 白斬雞 | https://icook.tw/recipes/496189 | valid (200) | HTTP 200 |
| 白斬雞 | https://kuomama.blogspot.com/2018/06/poached-chicken-ingredients-whole-free.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 煲仔饭/肠粉 | https://m.xiachufang.com/recipe/103781413/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 煲仔饭/肠粉 | https://m.xiachufang.com/recipe/104181798/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 煲仔饭甜豉油 | https://zh.wikibooks.org/zh/食谱/煲仔饭甜豉油 | valid (200) | HTTP 200 |
| 煲仔飯 | https://www.stheadline.com/food/3532017/煲仔飯食譜5款煲仔飯零失敗食譜-臘味手剁牛肉餅薑汁滑菇雞粒潮式香芋肉粒古法窩蛋章魚雞粒識煮食譜 | filtered (200) | 正統派フィルタ該当（簡易/快手/改良 等のタイトル・URL） |
| 叉燒 | https://guide.michelin.com/tw/zh_TW/article/dining-out/cantonese-bbq-pork-char-siu | blocked (202) | 本文が極小 (0 B): ボット対策の検証画面/ソフト404の疑い |
| 叉燒 | https://www.stheadline.com/food/3334380/蜜汁叉燒簡易食譜5招祕訣在家自制叉燒-材料及步驟超簡單-識煮食譜 | filtered (200) | 正統派フィルタ該当（簡易/快手/改良 等のタイトル・URL） |
| 叉燒 | https://zh.wikipedia.org/zh-hant/叉燒 | valid (200) | HTTP 200 |
| 肠粉 | https://zh.wikipedia.org/zh-hans/腸粉 | valid (200) | HTTP 200 |
| 潮汕卤水鹅/牛肉火锅 | https://www.stheadline.com/zh-hans/travel/3367555/汕头美食推介202510大老字号餐厅攻略-必吃牛肉火锅卤水鹅打冷生腌-高铁三日两夜旅游好去处 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 潮汕滷水 | https://www.mirrormedia.mg/story/20200828food004 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 潮汕牛肉丸 | https://www.163.com/dy/article/L3G29N9R0556LTMA.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 陳皮清蒸立魚 | https://www.christinesrecipes.com/2013/07/steamed-bream-with-dried-mandarin-peel.html | valid (200) | HTTP 200 |
| 豉油雞【省醬油版】 | https://www.christinesrecipes.com/2009/07/soy-sauce-chicken.html | valid (200) | HTTP 200 |
| 豉汁蒸鯧魚 | https://www.christinesrecipes.com/2013/01/steamed-pomfret-with-black-bean-sauce.html | valid (200) | HTTP 200 |
| 剁椒鱼头 | https://m.maigoo.com/citiao/152622.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 剁椒鱼头 | https://m.voc.com.cn/xhn/news/202606/32892935.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 剁椒鱼头 | https://m.xiachufang.com/recipe/202964/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 剁椒鱼头 | https://m.xiachufang.com/recipe/264816 | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 剁椒鱼头 | https://zh.wikipedia.org/zh-cn/剁椒鱼头 | valid (200) | HTTP 200 |
| 剁椒魚頭 | https://icook.tw/recipes/392763 | valid (200) | HTTP 200 |
| 剁椒魚頭 | https://supertaste.tvbs.com.tw/food/317567 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 剁椒魚頭 | https://www.mirrormedia.mg/story/20210511food002 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 剁椒魚頭 | https://zh.wikibooks.org/zh-tw/食谱/剁椒鱼头 | valid (200) | HTTP 200 |
| 干炒牛河 | https://global.hk01.com/教煮/60382707/干炒牛河食谱-河粉不黐底做法15分钟完成-3大秘诀惹味干身零难度 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 干炒牛河 | https://www.epochtimes.com/gb/10/9/7/n3018350.htm | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 干炒牛河 | https://zh.wikipedia.org/zh-hans/乾炒牛河 | valid (200) | HTTP 200 |
| 港式叉燒 | https://icook.tw/recipes/393985 | valid (200) | HTTP 200 |
| 港式叉燒肉 | https://icook.tw/recipes/457461 | valid (200) | HTTP 200 |
| 港式腸粉 | https://icook.tw/recipes/305997 | valid (200) | HTTP 200 |
| 港式豉油雞 | https://icook.tw/recipes/452962 | valid (200) | HTTP 200 |
| 港式臘味煲仔飯 | https://icook.tw/recipes/313631 | valid (200) | HTTP 200 |
| 港式蘿蔔糕 | https://icook.tw/recipes/184190 | valid (200) | HTTP 200 |
| 港式蜜汁叉燒肉 | https://icook.tw/recipes/395448 | valid (200) | HTTP 200 |
| 港式乾炒牛河 | https://icook.tw/recipes/166512 | valid (200) | HTTP 200 |
| 咕噜肉 | https://zh.wikibooks.org/zh-cn/食譜/咕嚕肉 | valid (200) | HTTP 200 |
| 咕嚕肉 | https://icook.tw/recipes/292651 | valid (200) | HTTP 200 |
| 古法豉油雞 | https://collection.news/appledaily/articles/7BVFNSGYDFFJDKPKEVD6MY4VSE | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 海南雞飯 | https://icook.tw/recipes/400108 | valid (200) | HTTP 200 |
| 家傳白斬雞 | https://icook.tw/recipes/166392 | valid (200) | HTTP 200 |
| 薑葱切雞髀 | https://collection.news/appledaily/articles/4DDPCK4BV2AICGKEAFJQNUVLNY | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 經典港式煲仔飯 | https://icook.tw/recipes/424482 | valid (200) | HTTP 200 |
| 客家福菜燜豆腐 | https://icook.tw/recipes/424630 | valid (200) | HTTP 200 |
| 客家煎釀豆腐 | https://icook.tw/recipes/227550 | valid (200) | HTTP 200 |
| 客家酿豆腐 | https://www.orientalcuisine.my/?p=37765 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 客家酿豆腐 | https://zh.wikipedia.org/zh-sg/客家酿豆腐 | valid (200) | HTTP 200 |
| 客家小炒 | https://icook.tw/recipes/274657 | valid (200) | HTTP 200 |
| 客家鹽焗雞 | https://www.hakkaonline.com/article-1493-1.html | blocked | タイムアウト/接続失敗 (curl: (92) HTTP/2 stream 1 was not closed cleanly: PROTOCOL_ERROR (err 1)) |
| 扣肉 | https://zh.wikipedia.org/zh-cn/扣肉 | valid (200) | HTTP 200 |
| 臘味煲仔飯 | https://guide.michelin.com/tw/zh_TW/taipei-region/taipei/article/dining-in/cny-recipe-cured-meat-claypot-rice-three-coins | blocked (202) | 本文が極小 (0 B): ボット対策の検証画面/ソフト404の疑い |
| 臘味煲仔飯 | https://www.stheadline.com/food/3307327/ | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 老火汤 | https://m.xiachufang.com/category/1020867/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 老火湯 | https://health.tvbs.com.tw/nutrition/306450 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 柳州螺蛳粉 | https://www.sohu.com/a/225659697_455433 | blocked | robots.txt が User-agent:* でこのパスを Disallow |
| 螺蛳粉 | https://m.xiachufang.com/recipe/104409293/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 玫瑰豉油雞 | https://icook.tw/recipes/294095 | valid (200) | HTTP 200 |
| 玫瑰豉油雞 | https://std.stheadline.com/supplement/article/2495773/副刊-飲食街-識煮食譜-人氣名廚葉世昌教煮家常菜-玫瑰豉油雞-嫩滑入味富酒香 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 梅菜扣肉 | https://cook1cook.com/recipe/53694 | valid (200) | HTTP 200（1 回転送） |
| 梅菜扣肉 | https://health.udn.com/health/story/6036/6328413 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 梅菜扣肉 | https://icook.tw/recipes/188211 | valid (200) | HTTP 200 |
| 梅菜扣肉 | https://icook.tw/recipes/306699 | valid (200) | HTTP 200 |
| 梅菜扣肉 | https://zh.wikibooks.org/zh-cn/食谱/梅菜扣肉 | valid (200) | HTTP 200 |
| 嫩滑白切雞(薑蓉) | https://cook1cook.com/recipe/34553 | valid (200) | HTTP 200（1 回転送） |
| 牛肉丸 | https://zh.wikipedia.org/zh-hant/牛肉丸 | valid (200) | HTTP 200 |
| 乾炒牛河 | https://cook1cook.com/recipe/32425 | valid (200) | HTTP 200（1 回転送） |
| 乾炒牛河 | https://icook.tw/recipes/309541 | valid (200) | HTTP 200 |
| 沙薑蒸雞 | https://guide.michelin.com/mo/zh_HK/macau-region/macau/article/dining-in/recipe_steamed_chicken_sand_ginger_run_chef_hung_chi_kwong | blocked (202) | 本文が極小 (0 B): ボット対策の検証画面/ソフト404の疑い |
| 燒鵝 | https://www.bowtie.com.hk/blog/zh/營養貼士/燒鵝飯/ | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 燒鵝 | https://www.stheadline.com/food/3369571/中國會燒味部主管郭錦文師傅-燒味達人鑽研新配方-6招貼士教煮簡易版飛天燒鵝食譜香港情味 | filtered (200) | 正統派フィルタ該当（簡易/快手/改良 等のタイトル・URL） |
| 艇仔粥 | https://zh.wikipedia.org/wiki/艇仔粥 | valid (200) | HTTP 200 |
| 文昌鸡 | https://gs.ctrip.com/html5/you/travels/61/3962982.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 文昌鸡 | https://ja.wikibooks.org/wiki/料理本/文昌鶏 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 文昌鸡 | https://m.maigoo.com/citiao/152503.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 小炒黄牛肉 | https://m.voc.com.cn/xhn/news/202503/28245252.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 小炒黄牛肉 | https://m.xiachufang.com/recipe/106907674/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 鹽焗雞 | https://icook.tw/recipes/230793 | valid (200) | HTTP 200 |
| 鹽焗雞 | https://uptogo.com.tw/?p=1119817 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 鹽焗雞 | https://zh.wikipedia.org/zh-tw/盐焗鸡 | valid (200) | HTTP 200 |
| 鹽焗雞中翼 | https://collection.news/appledaily/articles/63HQZCSDRXN3SEOBAHUWYBPJDU | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |

## 西部 (west)

| 料理 | URL | ステータス | 理由 |
| --- | --- | --- | --- |
| 擔擔麵 | https://www.christinesrecipes.com/2013/03/dandan-noodles.html | valid (200) | HTTP 200 |
| 夫妻肺片 | https://m.xiachufang.com/recipe/107671472/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 夫妻肺片 | https://m.xiachufang.com/recipe/13705/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 夫妻肺片 | https://zh.wikibooks.org/zh-cn/食谱/夫妻肺片 | valid (200) | HTTP 200 |
| 宫保鸡丁 | https://home.meishichina.com/recipe-23212.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 宫保鸡丁 | https://zh.wikibooks.org/wiki/食谱/宫保鸡丁 | valid (200) | HTTP 200 |
| 宮保雞丁 | https://icook.tw/recipes/219960 | valid (200) | HTTP 200 |
| 宮保雞丁 | https://icook.tw/recipes/394141 | valid (200) | HTTP 200 |
| 宮保雞丁 | https://zh.wikibooks.org/zh-hk/食谱/宫保鸡丁 | valid (200) | HTTP 200 |
| 过桥米线 | https://icook.tw/recipes/16509 | valid (200) | HTTP 200 |
| 过桥米线 | https://www.ourchinastory.com/zh/2807 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 過橋米線 | https://news.tvbs.com.tw/travel/2024395 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 回锅肉 | https://m.xiachufang.com/recipe/107639607/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 回鍋肉 | https://icook.tw/recipes/250405 | valid (200) | HTTP 200 |
| 回鍋肉 | https://icook.tw/recipes/429972 | valid (200) | HTTP 200 |
| 烤包子 | https://www.xinshipu.com/zuofa/67614 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 口水雞 | https://icook.tw/recipes/459506 | valid (200) | HTTP 200 |
| 兰州牛肉面 | https://m.thepaper.cn/baijiahao_15204824 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 兰州牛肉面 | https://zh.wikipedia.org/zh-hans/兰州牛肉面 | valid (200) | HTTP 200 |
| 麻婆豆腐 | https://food.ltn.com.tw/article/7095 | valid (200) | HTTP 200 |
| 麻婆豆腐 | https://home.meishichina.com/recipe-401638.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 麻婆豆腐 | https://home.meishichina.com/recipe-7533.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 麻婆豆腐 | https://icook.tw/recipes/244129 | valid (200) | HTTP 200 |
| 麻婆豆腐 | https://icook.tw/recipes/357929 | valid (200) | HTTP 200 |
| 麻婆豆腐 | https://m.meishichina.com/recipe/291747/ | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 麻婆豆腐 | https://www.christinesrecipes.com/2010/01/mapo-tofu.html | valid (200) | HTTP 200 |
| 泡馍 | https://zh.wikipedia.org/zh-cn/泡馍 | valid (200) | HTTP 200 |
| 陕西biangbiang面 | https://m.xiachufang.com/recipe/106237499/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 陝西肉夾饃 | https://icook.tw/recipes/262791 | valid (200) | HTTP 200 |
| 手抓饭 | https://m.xiachufang.com/recipe/100624759/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 水煮牛肉 | https://food.ltn.com.tw/article/10145 | valid (200) | HTTP 200 |
| 水煮牛肉 | https://icook.tw/recipes/318091 | valid (200) | HTTP 200 |
| 水煮牛肉 | https://www.xinshipu.com/zuofa/66248 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 四川擔擔麵 | https://icook.tw/recipes/167632 | valid (200) | HTTP 200 |
| 四川麻辣毛血旺 | https://icook.tw/recipes/405937 | valid (200) | HTTP 200 |
| 酸菜魚 | https://food.ltn.com.tw/article/12571 | valid (200) | HTTP 200 |
| 蒜泥白肉 | https://food.ltn.com.tw/article/4195 | valid (200) | HTTP 200 |
| 新疆大盘鸡 | https://m.xiachufang.com/recipe/103758144/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 新疆大盘鸡 | https://m.xiachufang.com/recipe/104242390/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 新疆大盤雞 | https://icook.tw/recipes/306017 | valid (200) | HTTP 200 |
| 羊肉泡馍 | https://home.meishichina.com/recipe-596489.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 羊肉泡馍 | https://m.xiachufang.com/recipe/101667814/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 羊肉泡饃 | https://icook.tw/recipes/287189 | valid (200) | HTTP 200 |
| 魚香肉絲 | https://icook.tw/recipes/104918 | valid (200) | HTTP 200 |
| 魚香肉絲 | https://zh.wikibooks.org/zh-hk/食谱/鱼香肉丝 | valid (200) | HTTP 200 |
| 重慶小麵 | https://food.ltn.com.tw/article/10985 | valid (200) | HTTP 200 |
| 重慶小麵 | https://icook.tw/recipes/467506 | valid (200) | HTTP 200 |

## 東部 (east)

| 料理 | URL | ステータス | 理由 |
| --- | --- | --- | --- |
| 本帮红烧肉 | https://home.meishichina.com/recipe-149511.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 本帮红烧肉 | https://home.meishichina.com/recipe-61584.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 本帮红烧肉 | https://m.xiachufang.com/recipe/101859298/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 臭鳜鱼 | https://www.huxiu.com/article/580024.html | blocked (405) | HTTP 405 |
| 脆皮蚵仔煎 | https://food.ltn.com.tw/article/12034 | valid (200) | HTTP 200 |
| 大煮干丝 | https://home.meishichina.com/recipe-66012.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 大煮干丝 | https://m.meishichina.com/recipe/29416/ | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 东坡肉 | https://zh.wikipedia.org/zh-hans/东坡肉 | valid (200) | HTTP 200 |
| 东坡肘子 | https://home.meishichina.com/recipe-151617.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 东坡肘子 | https://m.meishichina.com/blog/123496/ | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 东坡肘子 | https://m.xiachufang.com/recipe/255803/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 东坡肘子 | https://www.xinshipu.com/zuofa/224023 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 東坡肉 | https://cook1cook.com/recipe/55204 | valid (200) | HTTP 200（1 回転送） |
| 東坡肉 | https://zh.wikibooks.org/wiki/食譜/東坡肉 | valid (200) | HTTP 200 |
| 佛跳墙 | https://www.chinanews.com.cn/sh/2022/08-23/9834543.shtml | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 佛跳墙 | https://www.ihchina.cn/Article/Index/detail?id=14668 | valid (200) | HTTP 200 |
| 佛跳墙 | https://zh.wikibooks.org/wiki/食谱/佛跳墙 | valid (200) | HTTP 200 |
| 佛跳牆 | https://icook.tw/recipes/185075 | valid (200) | HTTP 200 |
| 佛跳牆 | https://icook.tw/recipes/453689 | valid (200) | HTTP 200 |
| 蚵仔煎 | https://cook1cook.com/recipe/19007 | valid (200) | HTTP 200（1 回転送） |
| 蚵仔煎 | https://icook.tw/recipes/257829 | valid (200) | HTTP 200 |
| 蚵仔煎 | https://icook.tw/recipes/432546 | valid (200) | HTTP 200 |
| 蚵仔煎 | https://zh.wikibooks.org/zh-tw/食譜/蚵仔煎 | valid (200) | HTTP 200 |
| 红烧狮子头 | https://zh.wikibooks.org/zh-cn/食谱/紅燒獅子頭 | valid (200) | HTTP 200 |
| 紅燒牛肉麵 | https://icook.tw/recipes/346116 | valid (200) | HTTP 200 |
| 紅燒肉 | https://icook.tw/recipes/454121 | valid (200) | HTTP 200 |
| 紅燒獅子頭 | https://www.christinesrecipes.com/2014/01/lions-head-meatballs.html | valid (200) | HTTP 200 |
| 湖北排骨藕汤 | https://www.xiachufang.com/recipe/1071373/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 徽州臭鳜鱼 | https://m.sohu.com/a/978070774_122593872/ | blocked | robots.txt が User-agent:* でこのパスを Disallow |
| 經典蚵仔煎 | https://food.ltn.com.tw/article/338 | valid (200) | HTTP 200 |
| 老上海紅燒肉 | https://icook.tw/recipes/288813 | valid (200) | HTTP 200 |
| 龙井虾仁 | https://home.meishichina.com/recipe-30166.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 龙井虾仁 | https://home.meishichina.com/recipe-632.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 滷牛腱牛肉麵 | https://icook.tw/recipes/109236 | valid (200) | HTTP 200 |
| 滷肉飯 | https://icook.tw/recipes/277925 | valid (200) | HTTP 200 |
| 滷肉飯 | https://icook.tw/recipes/344500 | valid (200) | HTTP 200 |
| 滷肉飯 | https://icook.tw/recipes/391516 | valid (200) | HTTP 200 |
| 滷肉飯(肉燥飯) | https://icook.tw/recipes/267360 | valid (200) | HTTP 200 |
| 毛氏红烧肉 | https://m.voc.com.cn/xhn/news/202603/31684470.html | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 毛氏红烧肉 | https://m.xiachufang.com/recipe/117259/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 毛氏红烧肉 | https://m.xiachufang.com/recipe/46460/ | blocked (200) | ログイン/検証/エラーページへ転送 (/auth/humancheck_captcha/) |
| 毛氏紅燒肉 | https://health.udn.com/health/story/6036/3317001 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 毛氏紅燒肉 | https://www.mirrormedia.mg/story/20210609food006 | non-recipe (200) | レシピ本文のあるページではない（ニュース/観光/栄養コラム/英語・日本語ページ等） |
| 毛式紅燒肉 | https://icook.tw/recipes/212270 | valid (200) | HTTP 200 |
| 排骨藕汤 | https://home.meishichina.com/recipe-15408.html | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 清炖狮子头 | https://www.xinshipu.com/zuofa/34497 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 熱乾麵 | https://zh.wikibooks.org/zh-hk/食谱/热干面 | valid (200) | HTTP 200 |
| 三杯鸡 | https://zh.wikibooks.org/zh-hans/食譜/三杯雞 | valid (200) | HTTP 200 |
| 三杯鸡 | https://zh.wikipedia.org/zh-tw/三杯 | valid (200) | HTTP 200 |
| 三杯雞 | https://icook.tw/recipes/161587 | valid (200) | HTTP 200 |
| 三杯雞 | https://icook.tw/recipes/388770 | valid (200) | HTTP 200 |
| 三杯雞 | https://icook.tw/recipes/405443 | valid (200) | HTTP 200 |
| 三杯雞 | https://icook.tw/recipes/405842 | valid (200) | HTTP 200 |
| 砂锅腌笃鲜 | https://www.xinshipu.com/zuofa/695154 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 狮子头 | https://zh.wikipedia.org/zh-hans/狮子头_(菜肴) | valid (200) | HTTP 200 |
| 随园食单(第四节) | https://zh.wikisource.org/zh-hans/隨園食單/第四節 | valid (200) | HTTP 200 |
| 武汉热干面 | https://m.xiachufang.com/recipe/104259587/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 西湖醋鱼 | https://m.xiachufang.com/recipe/103762979/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 西湖醋魚 | https://zh.wikibooks.org/wiki/食谱/西湖醋鱼 | valid (200) | HTTP 200 |
| 西湖龙井虾仁 | https://m.xiachufang.com/recipe/106415345/ | blocked (429) | HTTP 429（ボット対策/アクセス制限の可能性） |
| 腌笃鲜 | https://www.xinshipu.com/zuofa/35004 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 扬州狮子头 | https://www.xinshipu.com/zuofa/146144 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
| 正宗西湖醋鱼 | https://www.xinshipu.com/zuofa/116732 | blocked (403) | HTTP 403（ボット対策/アクセス制限の可能性） |
