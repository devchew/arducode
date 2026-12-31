# arduboy-emulator

## 0.2.0

### Minor Changes

- abb4e92: `.arduboy` files open in the emulator: double-click one in the explorer and the game runs in its editor tab (and reloads when the file changes). *Open With… → Text Editor* still shows the file itself.

### Patch Changes

- abb4e92: Fix: games did not run, because the program and FX data reached the emulator empty. The emulator's messages now go to the *Arduboy Emulator* output channel (*Arduboy: Show Arduboy Emulator Output*). *Open in Arduboy Emulator* on a `.hex` loads the `fxdata.bin` next to it (it used to take only the FX data of `hex_path`, so an FX game opened directly stayed black), and works without a workspace folder.

## 0.1.0

### Minor Changes

- c793ce6: Bundle Ardens v0.25.16 (the WebAssembly player: faster and smaller than the old asm.js one). Arduboy FX games: `fx_data_path` (default `fxdata/fxdata.bin` or `fxdata.bin`) and `fx_save_path` in `arduboy.ini` are loaded after the program and reloaded on every build, and `hex_path` can point at a `.arduboy` package. *Open in Arduboy Emulator* on a `.hex` / `.arduboy` in the explorer, *Reload Game* command. The emulator now comes back after VS Code restarts, and keeps running while its tab is hidden.
