# arduboy-emulator

## 0.1.0

### Minor Changes

- c793ce6: Bundle Ardens v0.25.16 (the WebAssembly player: faster and smaller than the old asm.js one). Arduboy FX games: `fx_data_path` (default `fxdata/fxdata.bin` or `fxdata.bin`) and `fx_save_path` in `arduboy.ini` are loaded after the program and reloaded on every build, and `hex_path` can point at a `.arduboy` package. *Open in Arduboy Emulator* on a `.hex` / `.arduboy` in the explorer, *Reload Game* command. The emulator now comes back after VS Code restarts, and keeps running while its tab is hidden.
