# Arduboy Emulator

Run Arduboy and **Arduboy FX** games inside VS Code, reloaded after every build.
Powered by the [Ardens](https://github.com/tiberiusbrown/Ardens) emulator (bundled version: see `ardens/VERSION`).

## How to use

- Run **Arduboy: Open Arduboy Emulator** from the command palette (`Ctrl+Shift+P` / `Cmd+Shift+P`).
  The emulator loads the game set in `arduboy.ini` (or the default path).
- A `.arduboy` file opens in the emulator: double-click it and the game runs in its tab
  (and reloads when the file changes). `arduboy.ini` does not apply to it.
- Or right-click a `.hex` / `.arduboy` file in the explorer: **Open in Arduboy Emulator**
  (in the emulator panel). A `.hex` gets the `fxdata.bin` next to it, or else the FX data `arduboy.ini` gives.
- A new build (the `.hex` or the FX data changing) reloads the game. **Arduboy: Reload Game in Arduboy Emulator** does it by hand.
- Files dropped on the emulator screen load as in Ardens (`.hex`, `.arduboy`, FX `.bin`).

| Arduboy | Keys |
| --- | --- |
| D-Pad | arrow keys |
| A | `A`, `Z` |
| B | `S`, `X`, `B` |

## Configuration: `arduboy.ini`

An `arduboy.ini` in the workspace root says what to run. **Arduboy: Generate Arduboy Emulator Config** writes one (or adds the missing keys to yours).

```ini
# the program: a .hex, or a .arduboy package
hex_path=build/MyGame.hex

# Arduboy FX: the FX flash data built by fxdata-build.py
fx_data_path=build/fxdata.bin

# only when the save data is a separate file (fx_data_path then points at fxdata-data.bin)
# fx_save_path=build/fxdata-save.bin
```

| Key | Default when not set |
| --- | --- |
| `hex_path` | `.pio/build/arduboy/firmware.hex` |
| `fx_data_path` | `fxdata.bin` next to the program, then `fxdata/fxdata.bin`, then `fxdata.bin`: the first that exists. None: no FX data. |
| `fx_save_path` | none |

Paths are relative to the workspace root, or absolute. A `.arduboy` package carries its own FX data and save, so the `fx_*` keys are ignored for it.

More examples:

```ini
# PlatformIO with another environment
hex_path=.pio/build/leonardo/firmware.hex

# Arduino IDE / arduino-cli
hex_path=build/arduino.avr.leonardo/firmware.hex

# a packaged game
hex_path=dist/my-game.arduboy
```

## Development

From the repository root:

```bash
pnpm install
pnpm build      # type-check and bundle
pnpm package    # plugins/arduboy-emulator/arduboy-emulator-<version>.vsix
code --install-extension plugins/arduboy-emulator/arduboy-emulator-*.vsix
```

`F5` in VS Code starts an Extension Development Host with the extension.

### Updating Ardens

`pnpm --filter arduboy-emulator update-emulator [tag]` replaces `ardens/` with the
WebAssembly player (`Ardens_web_wasm.zip`) of a [release](https://github.com/tiberiusbrown/Ardens/releases)
(default: the latest). The *Update emulator* workflow does this every day and opens a pull request.
