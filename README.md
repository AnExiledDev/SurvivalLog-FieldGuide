# Field Guide

A BepInEx mod for Survival Log. Read the [Survival Log Database](https://sldb.core-directive.com/en/) inside the game: items, crafting, maps and more, in a window you can put anywhere.

## What it does

- **Look things up with `/`:** hover an item in your backpack, on a trader's shelf or in a workbench (brewer, cooker, freezer and the rest), a location on the map, or an entry in the Survival Codex, and press `/` to open its page. In the Codex, `/` over the panel on the right opens the selected entry. Over nothing, `/` opens or closes the window.
- **A window you place yourself:** drag it by its title bar and resize it from any edge or corner. It opens where you left it, at the size you left it. `A-` and `A+` on the title bar make the text smaller or larger, with the size shown between them. The arrow goes back to the page you read before, and the house goes to the site's front page. The buttons at the top right minimize it to its title bar, maximize it to fill the screen, or close it.
- **UI size:** Exiled's Toolkit's UI size setting (`UiScale`) makes everything in the window bigger or smaller, and the window keeps the place and size you gave it. The book button and the phone app stay at the game's size. To size this mod on its own, set Field Guide's `UiScale` under Interface. At 0, the default, it follows the Toolkit.
- **Book button on the HUD:** a book button in the bottom-left tool column opens and closes the window.
- **Phone app:** the phone's home screen gets a Field Guide app that shows the site's phone layout. Its top bar minimizes it (it opens again on the same page), moves the page to the large window, or closes it. `Back` closes it too.
- **Offline copy:** the title bar offers `Download for offline` (about 85 MB). Once downloaded, the guide reads the copy on your PC, no internet needed. When the site changes it offers an update, which only downloads the parts that changed.
- **Follows the game's language:** English, Chinese, Korean, Japanese, Russian, French or Spanish. Korean, Japanese, Russian, French and Spanish are machine translations and need Exiled's Toolkit 0.47.0 or later (0.53.1 for Spanish). The game has no French pack, so to get French, pick it in the Toolkit's `Language` setting.

While the pointer is over the window or the phone app is open, typing goes to the guide (for the site's search) and the game's hotkeys wait.

## Requirements

- Survival Log 1.3.25706. It's built for this version, so a game update can break it until the mod is updated.
- [BepInEx for Survival Log](https://www.nexusmods.com/survivallog/mods/12). Install it first.
- An internet connection to read the site online or to download the offline copy.
- [Exiled's Toolkit](https://github.com/AnExiledDev/SurvivalLog-ExiledToolkit) 0.33.0 or newer. Field Guide does not load without it. It puts the phone app in the phone's dock with the game's apps, and keeps the `/` key quiet while you type in a text box in any mod's window. When the HUD has more than four tool buttons, it lays them out in columns of four. Its UI size setting also sizes what is in the window.
- Optional: Checklist. Its list of how to get a locked Codex entry ends with an `Open in Field Guide` link.
- Optional: [Mod Manager](https://www.nexusmods.com/survivallog/mods/73). With it, you can change every setting in game on its Mods screen and see what each one does, without opening the config file.

## Install

1. Install BepInEx. If no other mods were installed before, start the game once so BepInEx finishes setup, then quit.
2. Download `FieldGuide-x.y.z.zip` from the [latest release](https://github.com/AnExiledDev/SurvivalLog-FieldGuide/releases/latest) or from [Nexus Mods](https://www.nexusmods.com/survivallog/mods/94) and extract it into the game folder (the folder with `SurvivalLog.exe`), merging the folders. `FieldGuide.dll` ends up in `BepInEx\plugins\`.
3. Install Exiled's Toolkit. Download `ExiledToolkit-x.y.z.zip` from [its latest release](https://github.com/AnExiledDev/SurvivalLog-ExiledToolkit/releases/latest) or from [Nexus Mods](https://www.nexusmods.com/survivallog/mods/61), and extract it into the game folder (the folder with `SurvivalLog.exe`).

## Uninstall

Delete `FieldGuide.dll` from `BepInEx\plugins`. The offline copy is in `BepInEx\FieldGuide`. Delete that folder too to free the space.

## Configuration

See [CONFIG.md](CONFIG.md).

## Troubleshooting

The mod writes `BepInEx\field-guide.log`. A working install logs `===== Field Guide 0.5.1 started` when the game starts. If the book button never shows, check that line and look for errors in `BepInEx\LogOutput.log`. If a download fails, both logs say why. Press the button again and it carries on from where it stopped.

## Feedback

Found a bug or have an idea? Come say hi in the [unofficial modding Discord for Survival Log](https://discord.gg/pDrQtqbZgb). For bugs, please include `BepInEx\LogOutput.log` and `BepInEx\field-guide.log`.

To reach me directly, message `exiled.dev` on Discord. You can find me in the [unofficial modding Discord](https://discord.gg/pDrQtqbZgb) and the [official Survival Log Discord](https://discord.gg/MZGg4gQAUe). I'm also on X as [@AnExiledDev](https://x.com/AnExiledDev).

## Build

```
dotnet build src/FieldGuide -c Release -p:GameDir="C:/path/to/Survival Log"
dotnet test tests/FieldGuide.Tests
```

## License

MIT, by AnExiledDev. See [LICENSE](LICENSE).
