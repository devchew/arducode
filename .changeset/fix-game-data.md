---
"arduboy-emulator": patch
---

Fix: games did not run, because the program and FX data reached the emulator empty. The emulator's messages now go to the *Arduboy Emulator* output channel (*Arduboy: Show Arduboy Emulator Output*). *Open in Arduboy Emulator* on a `.hex` loads the `fxdata.bin` next to it (it used to take only the FX data of `hex_path`, so an FX game opened directly stayed black), and works without a workspace folder.
