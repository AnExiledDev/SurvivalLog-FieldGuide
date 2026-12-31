Name: Field Guide
Summary: The Survival Log Database inside the game. Hover an item, a map location or a Codex entry and press / to open its page in a window you can drag anywhere and resize from any edge. A HUD button opens it too, and the phone gets a Field Guide app. Download the whole site once to read it offline. Seven languages.

Description (BBCode):
[center][img]https://sldb.core-directive.com/media/save/1-save-safe.png[/img][/center]

Stop alt-tabbing to look things up. Field Guide puts the [url=https://sldb.core-directive.com/en/]Survival Log Database[/url] (items, crafting, maps, loot and more) in a window inside the game, right where you need it.

[size=5]Main features[/size]
[list]
[*][b]Look it up with /[/b]: hover an item in your backpack, on a trader's shelf or in a workbench (brewer, cooker, freezer and the rest), a location on the map, or an entry in the Survival Codex, and press [b]/[/b] to open its page.[/*]
[*][b]Put it where you want it[/b]: drag the window by its title bar and resize it from any edge or corner. It opens where you left it, at the size you left it.[/*]
[*][b]Text size[/b]: A- and A+ on the title bar make the text smaller or larger, and the window remembers your choice.[/*]
[*][b]UI size[/b]: Exiled's Toolkit's UI size setting makes everything in the window bigger or smaller. The window keeps the place and size you gave it. Field Guide's own UiScale setting can set a size for this mod alone.[/*]
[*][b]Window buttons[/b]: the buttons at the top right minimize the window to its title bar, maximize it to fill the screen, or close it.[/*]
[*][b]Book button on the HUD[/b]: a book button in the bottom-left tool column opens and closes the window.[/*]
[*][b]Phone app[/b]: your phone's home screen gets a Field Guide app with the site's phone layout. Minimize it, close it, or move its page to the large window.[/*]
[*][b]Offline copy[/b]: one button downloads the whole site (about 85 MB). After that the guide reads it from your PC with no internet. Updates only download the parts that changed.[/*]
[*][b]Search works[/b]: while the pointer is over the window, typing goes to the site's search and the game's hotkeys wait.[/*]
[/list]

[size=5]Hotkeys[/size]
[list]
[*][b]/[/b]: open the page for what the pointer is over, or open and close the window over anything else. Change it in the config.[/*]
[/list]

Works in English, Chinese, Korean, Japanese, Russian, French and Spanish. Korean, Japanese, Russian, French and Spanish are machine translations and need Exiled's Toolkit 0.47.0 or later (0.53.1 for Spanish). The game has no French pack, so to get French, pick it in the Toolkit's Language setting.

[size=5]Known issues[/size]
[list]
[*]Lookups work in the backpack, the trade screen, workbenches, the two maps and the Survival Codex. Other screens are coming.[/*]
[*]Without the offline copy, reading the site needs an internet connection.[/*]
[/list]

[center][img]https://sldb.core-directive.com/img/mods-banner.jpg[/img]
[size=4][url=https://www.nexusmods.com/survivallog/mods/73]Get Mod Manager[/url] to set up all your mods in game  |  [url=https://sldb.core-directive.com/en/]Open the Survival Log wiki[/url] for items, recipes and maps[/size][/center]

[size=5]Requirements[/size]
[list]
[*]Survival Log 1.3.25706. A game update can break it until the mod is updated.[/*]
[*][url=https://www.nexusmods.com/survivallog/mods/12]BepInEx for Survival Log[/url]. Install it first.[/*]
[*][url=https://www.nexusmods.com/survivallog/mods/61]Exiled's Toolkit[/url] 0.33.0 or newer. Field Guide does not load without it. It puts the phone app in the phone's dock with the game's apps, keeps the / key quiet while you type in a text box in any mod's window, and its UI size setting sizes what is in the window.[/*]
[*]Optional: [url=https://www.nexusmods.com/survivallog/mods/73]Mod Manager[/url]. With it, you can change every setting in game on its Mods screen and see what each one does, without opening the config file.[/*]
[/list]

[size=5]Installation[/size]
[list=1]
[*]Install [url=https://www.nexusmods.com/survivallog/mods/12]BepInEx[/url] [i](if no other mods were installed before, start the game once so BepInEx finishes setup, then quit)[/i].[/*]
[*]Download the zip from the Files tab.[/*]
[*]Extract it into the game folder (the folder with [font=Courier New]SurvivalLog.exe[/font]). The zip holds a BepInEx folder, so the DLL lands in the right place. When asked, merge the folders. The result should be:
[code]C:\Program Files (x86)\Steam\steamapps\common\Survival Log\BepInEx\plugins\FieldGuide.dll[/code][/*]
[/list]

[size=5]Uninstall[/size]
Delete [font=Courier New]FieldGuide.dll[/font] from the [font=Courier New]BepInEx\plugins[/font] folder. The offline copy is in [font=Courier New]BepInEx\FieldGuide[/font]. Delete that folder too to free the space.

[size=5]Configuration[/size]
You can change the hotkey, where pages come from (online, offline or automatic), the text size and the saved window place in game on Mod Manager's Mods screen, and changes there apply right away. You can also edit [font=Courier New]BepInEx\config\com.dev.survivallog.fieldguide.cfg[/font] while the game is closed. [url=https://github.com/AnExiledDev/SurvivalLog-FieldGuide/blob/main/CONFIG.md]CONFIG.md[/url] lists every setting, and the cfg file explains each one in English and Chinese.

[size=5]Feedback[/size]
Found a bug or have an idea? Come say hi in the [url=https://discord.gg/pDrQtqbZgb]unofficial modding Discord for Survival Log[/url], or post in this page's Posts tab. For bugs, please include [font=Courier New]BepInEx\LogOutput.log[/font] and [font=Courier New]BepInEx\field-guide.log[/font].
To reach me directly, message [b]exiled.dev[/b] on Discord. You can find me in the [url=https://discord.gg/pDrQtqbZgb]unofficial modding Discord[/url] and the [url=https://discord.gg/MZGg4gQAUe]official Survival Log Discord[/url]. I'm also on X as [url=https://x.com/AnExiledDev]@AnExiledDev[/url]. My mods are on the [url=https://steamcommunity.com/id/AnExiledDev/myworkshopfiles?appid=4164790]Steam Workshop[/url] too.

[size=5]Source and license[/size]
Open source under MIT: [url=https://github.com/AnExiledDev/SurvivalLog-FieldGuide]github.com/AnExiledDev/SurvivalLog-FieldGuide[/url]

[line]
[size=5]简体中文[/size]

查资料不用再切出游戏。Field Guide（野外指南）把[url=https://sldb.core-directive.com/zh/]生存日志数据库[/url]（物品、制作、地图、战利品等）放进游戏内的窗口里，随用随看。

[size=5]主要功能[/size]
[list]
[*][b]按 / 查询[/b]：把指针悬停在背包、交易货架或工作台（酿造台、灶台、冷柜等）里的物品、地图上的地点或生存图鉴里的条目上，按 [b]/[/b] 即可打开对应页面。[/*]
[*][b]想放哪就放哪[/b]：拖动标题栏移动窗口，拖动任意边缘或角落调整大小。下次打开时保持上次的位置和大小。[/*]
[*][b]文字大小[/b]：标题栏的 A- 和 A+ 可缩小或放大文字，窗口会记住你的选择。[/*]
[*][b]界面大小[/b]：可以用 Exiled's Toolkit 的界面大小设置放大或缩小窗口里的内容，窗口的位置和大小保持不变。还可以用 Field Guide 自己的 UiScale 设置单独调整本模组的大小。[/*]
[*][b]窗口按钮[/b]：右上角的按钮可把窗口最小化到标题栏、最大化铺满屏幕或关闭。[/*]
[*][b]HUD 书本按钮[/b]：左下角工具栏中的书本按钮可打开或关闭窗口。[/*]
[*][b]手机应用[/b]：手机主屏幕上会多出「野外指南」应用，显示网站的手机版布局。可最小化、关闭，或把当前页面移到大窗口中。[/*]
[*][b]离线版[/b]：一键下载整个网站（约 85 MB）。之后无需联网即可从本机浏览，更新时只下载有变化的部分。[/*]
[*][b]可以搜索[/b]：指针在窗口上时，键盘输入进入网站的搜索框，游戏快捷键暂停响应。[/*]
[/list]

[size=5]快捷键[/size]
[list]
[*][b]/[/b]：打开指针所指之物的页面；未指向任何物品时打开或关闭窗口。可在配置中修改。[/*]
[/list]

支持英文、中文、韩文、日文、俄文、法文和西班牙文。韩文、日文、俄文、法文和西班牙文是机器翻译，需要 Exiled's Toolkit 0.47.0 或更高版本（西班牙文需要 0.53.1）。游戏没有法语翻译包，想用法语请在 Toolkit 的「Language」设置中选择。

[size=5]已知问题[/size]
[list]
[*]目前可在背包、交易界面、工作台、两张地图和生存图鉴中查询，其他界面以后加入。[/*]
[*]未下载离线版时，浏览网站需要联网。[/*]
[/list]

[url=https://www.nexusmods.com/survivallog/mods/73]获取 Mod Manager[/url]，在游戏里设置所有模组。[url=https://sldb.core-directive.com/zh/]打开 Survival Log 维基[/url]，物品、配方、地图一查就有。

[size=5]前置要求[/size]
[list]
[*]Survival Log 1.3.25706。游戏更新后，在模组更新前可能无法使用。[/*]
[*][url=https://www.nexusmods.com/survivallog/mods/12]BepInEx for Survival Log[/url]，请先安装。[/*]
[*][url=https://www.nexusmods.com/survivallog/mods/61]Exiled's Toolkit[/url] 0.33.0 或更新版本。没有它本模组不会加载。它把手机应用和游戏原本的应用一起放在手机底部的程序栏里；在任何模组窗口的输入框里打字时，它让 / 键不起作用；它的界面大小设置还能调整窗口里内容的大小。[/*]
[*]可选：[url=https://www.nexusmods.com/survivallog/mods/73]Mod Manager[/url]。装了它，可以在游戏里它的「模组」界面修改每项设置，并看到每项的说明，不用打开配置文件。[/*]
[/list]

[size=5]安装[/size]
[list=1]
[*]安装 [url=https://www.nexusmods.com/survivallog/mods/12]BepInEx[/url]（[i]如果之前没有安装过其他模组，请先启动一次游戏让 BepInEx 完成初始化，然后退出[/i]）。[/*]
[*]从 Files 标签页下载压缩包。[/*]
[*]解压到游戏文件夹（[font=Courier New]SurvivalLog.exe[/font] 所在的文件夹），提示时选择合并文件夹。结果应为：
[code]C:\Program Files (x86)\Steam\steamapps\common\Survival Log\BepInEx\plugins\FieldGuide.dll[/code][/*]
[/list]

[size=5]卸载[/size]
删除 [font=Courier New]BepInEx\plugins[/font] 中的 [font=Courier New]FieldGuide.dll[/font]。离线版位于 [font=Courier New]BepInEx\FieldGuide[/font]，一并删除即可释放空间。

[size=5]配置[/size]
在游戏内 Mod Manager 的「模组」界面中可以修改快捷键、页面来源（在线、离线或自动）、文字大小和保存的窗口位置，改动会立即生效。也可以在游戏关闭时编辑 [font=Courier New]BepInEx\config\com.dev.survivallog.fieldguide.cfg[/font]。配置文件中每项设置都有中英文说明。

[size=5]反馈[/size]
发现问题或有想法？欢迎来 [url=https://discord.gg/pDrQtqbZgb]Survival Log 非官方模组 Discord[/url]，或在本页的 Posts 标签页留言。报告问题时请附上 [font=Courier New]BepInEx\LogOutput.log[/font] 和 [font=Courier New]BepInEx\field-guide.log[/font]。
想直接联系我，可以在 Discord 上给 [b]exiled.dev[/b] 发消息，我在 [url=https://discord.gg/pDrQtqbZgb]Survival Log 非官方模组 Discord[/url] 和 [url=https://discord.gg/MZGg4gQAUe]Survival Log 官方 Discord[/url] 里。也可以在 X 上找我：[url=https://x.com/AnExiledDev]@AnExiledDev[/url]。我的模组也发布在 [url=https://steamcommunity.com/id/AnExiledDev/myworkshopfiles?appid=4164790]Steam 创意工坊[/url]。

[size=5]源代码与许可[/size]
基于 MIT 许可开源：[url=https://github.com/AnExiledDev/SurvivalLog-FieldGuide]github.com/AnExiledDev/SurvivalLog-FieldGuide[/url]
