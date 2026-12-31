import * as vscode from "vscode";
import { GameFiles } from "./config";

/**
 * One call of Ardens' `load_file(param, filename, data)`. Ardens picks the
 * file type by the name's extension: `.hex` program, `.arduboy` package,
 * `.bin` FX data (or FX save with param `save`).
 */
export type EmulatorFile = {
  param: "file" | "save";
  name: string;
  data: Uint8Array;
};

const basename = (uri: vscode.Uri) => uri.path.split("/").pop() ?? "";

const read = async (uri: vscode.Uri, what: string, required: boolean) => {
  try {
    // a plain Uint8Array: readFile gives a Node Buffer, which postMessage
    // would send as { type: "Buffer", data: [...] } (its toJSON)
    return new Uint8Array(await vscode.workspace.fs.readFile(uri));
  } catch (error) {
    const path = vscode.workspace.asRelativePath(uri);
    const message = `Arduboy Emulator: could not read the ${what} ${path}`;
    if (required) {
      vscode.window.showErrorMessage(`${message}. Build the game, or set its path in arduboy.ini.`);
    } else {
      vscode.window.showWarningMessage(`${message}: running without it.`);
    }
    return undefined;
  }
};

/**
 * The files to hand to the emulator, in order: the program first, then the FX
 * data and FX save. A `.hex` is always followed by FX data and FX save (empty
 * ones when there are none), so FX data from a game loaded before does not
 * stay behind.
 */
export const readGameFiles = async (
  files: GameFiles
): Promise<EmulatorFile[] | undefined> => {
  const program = await read(files.program, "program", true);
  if (!program) {
    return undefined;
  }
  const name = basename(files.program);
  const result: EmulatorFile[] = [{ param: "file", name, data: program }];
  if (name.toLowerCase().endsWith(".arduboy")) {
    return result;
  }

  const fxData = files.fxData && (await read(files.fxData, "FX data", false));
  result.push({ param: "file", name: "fxdata.bin", data: fxData ?? new Uint8Array() });

  const fxSave = files.fxSave && (await read(files.fxSave, "FX save", false));
  result.push({ param: "save", name: "fxsave.bin", data: fxSave ?? new Uint8Array() });

  return result;
};
