import * as vscode from "vscode";

export const CONFIG_FILE = "arduboy.ini";

const DEFAULT_HEX_PATH = ".pio/build/arduboy/firmware.hex";

/** FX data files looked for (after fxdata.bin next to the program) when arduboy.ini sets no `fx_data_path`. */
const DEFAULT_FX_DATA_PATHS = ["fxdata/fxdata.bin", "fxdata.bin"];

/** The default FX data candidates: fxdata.bin next to the program, then the ones above. */
const defaultFxDataCandidates = (root: vscode.Uri, program: vscode.Uri) => {
  const seen = new Set<string>();
  return [
    vscode.Uri.joinPath(program, "..", "fxdata.bin"),
    ...DEFAULT_FX_DATA_PATHS.map((p) => vscode.Uri.joinPath(root, p)),
  ].filter((uri) => !seen.has(uri.toString()) && !!seen.add(uri.toString()));
};

export type ArduboyConfig = {
  /** `hex_path`: the program, a `.hex`, or a `.arduboy` package (which carries its own FX data). */
  hexPath?: string;
  /** `fx_data_path`: FX flash data (`fxdata.bin` / `fxdata-data.bin`). */
  fxDataPath?: string;
  /** `fx_save_path`: FX save data (`fxdata-save.bin`), when it is not part of the FX data file. */
  fxSavePath?: string;
};

/** What the emulator loads, in this order. */
export type GameFiles = {
  program: vscode.Uri;
  fxData?: vscode.Uri;
  fxSave?: vscode.Uri;
};

const workspaceRoot = () => vscode.workspace.workspaceFolders?.[0]?.uri;

const resolvePath = (root: vscode.Uri, path: string) =>
  /^([a-zA-Z]:[\\/]|\/)/.test(path)
    ? vscode.Uri.file(path)
    : vscode.Uri.joinPath(root, path);

const exists = async (uri: vscode.Uri) => {
  try {
    await vscode.workspace.fs.stat(uri);
    return true;
  } catch {
    return false;
  }
};

export const parseConfig = (text: string): ArduboyConfig => {
  const config: ArduboyConfig = {};
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (line === "" || line.startsWith("#") || line.startsWith(";")) {
      continue;
    }
    const eq = line.indexOf("=");
    if (eq < 0) {
      continue;
    }
    const key = line.slice(0, eq).trim().toLowerCase();
    const value = line.slice(eq + 1).trim();
    if (!value) {
      continue;
    }
    switch (key) {
      case "hex_path":
        config.hexPath = value;
        break;
      case "fx_data_path":
      case "fxdata_path":
        config.fxDataPath = value;
        break;
      case "fx_save_path":
      case "fxsave_path":
        config.fxSavePath = value;
        break;
    }
  }
  return config;
};

export const readArduboyConfig = async (): Promise<ArduboyConfig> => {
  const root = workspaceRoot();
  if (!root) {
    return {};
  }
  try {
    const data = await vscode.workspace.fs.readFile(
      vscode.Uri.joinPath(root, CONFIG_FILE)
    );
    return parseConfig(new TextDecoder().decode(data));
  } catch {
    return {};
  }
};

type GamePlan = {
  program: vscode.Uri;
  /** FX data candidates, the first that exists is loaded (one only when it comes from fx_data_path). */
  fxData: vscode.Uri[];
  /** fx_data_path set for this program: load it, and report it when it is missing. */
  fxDataConfigured?: boolean;
  /** fx_save_path: goes with the configured FX data only. */
  fxSave?: vscode.Uri;
};

const isArduboyPackage = (uri: vscode.Uri) => uri.path.toLowerCase().endsWith(".arduboy");

/**
 * What to run. Without `program`: the program from `hex_path` (default
 * .pio/build/arduboy/firmware.hex), FX data from `fx_data_path` (default
 * fxdata.bin next to the program, fxdata/fxdata.bin or fxdata.bin, the first
 * that exists), FX save from `fx_save_path`.
 *
 * With `program` (a file opened directly): that file, with fxdata.bin next
 * to it first, then the FX data arduboy.ini would give. Works without a
 * workspace folder too. A `.arduboy` package is always loaded on its own.
 */
const planGame = async (program?: vscode.Uri): Promise<GamePlan | null> => {
  const root = workspaceRoot();
  if (!root && !program) {
    return null;
  }
  const config = root ? await readArduboyConfig() : {};
  const fromConfig = root ? resolvePath(root, config.hexPath ?? DEFAULT_HEX_PATH) : undefined;
  const target = program ?? fromConfig!;
  if (isArduboyPackage(target)) {
    return { program: target, fxData: [] };
  }

  const configFx = root && config.fxDataPath ? resolvePath(root, config.fxDataPath) : undefined;
  const configSave = root && config.fxSavePath ? resolvePath(root, config.fxSavePath) : undefined;
  const isConfigProgram = !!fromConfig && fromConfig.toString() === target.toString();

  if (isConfigProgram) {
    return configFx
      ? { program: target, fxData: [configFx], fxDataConfigured: true, fxSave: configSave }
      : { program: target, fxData: defaultFxDataCandidates(root!, target) };
  }

  // a file opened directly: its own fxdata.bin wins over what arduboy.ini says
  const nextToIt = vscode.Uri.joinPath(target, "..", "fxdata.bin");
  const rest = configFx ? [configFx] : root ? defaultFxDataCandidates(root, target) : [];
  const seen = new Set<string>();
  const fxData = [nextToIt, ...rest].filter(
    (uri) => !seen.has(uri.toString()) && !!seen.add(uri.toString())
  );
  return { program: target, fxData, fxSave: configFx ? configSave : undefined };
};

export const getGameFiles = async (program?: vscode.Uri): Promise<GameFiles | null> => {
  const plan = await planGame(program);
  if (!plan) {
    return null;
  }
  if (plan.fxDataConfigured) {
    return { program: plan.program, fxData: plan.fxData[0], fxSave: plan.fxSave };
  }
  let fxData: vscode.Uri | undefined;
  for (const uri of plan.fxData) {
    if (await exists(uri)) {
      fxData = uri;
      break;
    }
  }
  // fx_save_path only goes with the fx_data_path it was written for
  const fxSave =
    fxData && plan.fxSave && fxData.toString() === plan.fxData[plan.fxData.length - 1].toString()
      ? plan.fxSave
      : undefined;
  return { program: plan.program, fxData, fxSave };
};

/** Every path whose change should reload the game (configured or default ones, existing or not). */
export const getWatchedPaths = async (program?: vscode.Uri): Promise<vscode.Uri[]> => {
  const plan = await planGame(program);
  if (!plan) {
    return [];
  }
  return [plan.program, ...plan.fxData, ...(plan.fxSave ? [plan.fxSave] : [])];
};

export const detectHexPath = async (): Promise<string> => {
  const root = workspaceRoot();
  if (!root) {
    return DEFAULT_HEX_PATH;
  }
  if (await exists(vscode.Uri.joinPath(root, "platformio.ini"))) {
    return DEFAULT_HEX_PATH;
  }
  try {
    const stat = await vscode.workspace.fs.stat(vscode.Uri.joinPath(root, "build"));
    if (stat.type === vscode.FileType.Directory) {
      return "build/firmware.hex";
    }
  } catch {}
  return DEFAULT_HEX_PATH;
};

const detectFxDataPath = async (hexPath: string): Promise<string | undefined> => {
  const root = workspaceRoot();
  if (!root) {
    return undefined;
  }
  for (const uri of defaultFxDataCandidates(root, resolvePath(root, hexPath))) {
    if (await exists(uri)) {
      return vscode.workspace.asRelativePath(uri, false);
    }
  }
  return undefined;
};

const defaultConfigText = (hexPath: string, fxDataPath?: string) => `# Arduboy Emulator Configuration
#
# Paths are relative to the workspace root (or absolute).

# The program: a .hex, or a .arduboy package (a .arduboy carries its own
# FX data, so the fx_* keys below are ignored for it).
# Default: .pio/build/arduboy/firmware.hex
hex_path=${hexPath}

# FX flash data (Arduboy FX games), as written by fxdata-build.py.
# Default: fxdata.bin next to the program, fxdata/fxdata.bin or fxdata.bin,
# the first that exists.
${fxDataPath ? "" : "# "}fx_data_path=${fxDataPath ?? "fxdata/fxdata.bin"}

# FX save data, only when it is a separate file (fxdata-save.bin) and
# fx_data_path points at fxdata-data.bin.
# fx_save_path=fxdata/fxdata-save.bin

# Example configurations:
#
# For a different PlatformIO environment:
# hex_path=.pio/build/leonardo/firmware.hex
#
# For Arduino IDE / arduino-cli builds:
# hex_path=build/arduino.avr.leonardo/firmware.hex
#
# For a packaged game:
# hex_path=dist/my-game.arduboy
`;

export const generateDefaultConfig = async (): Promise<void> => {
  const root = workspaceRoot();
  if (!root) {
    vscode.window.showErrorMessage("No workspace folder found");
    return;
  }
  const configPath = vscode.Uri.joinPath(root, CONFIG_FILE);
  const open = async () =>
    vscode.window.showTextDocument(
      await vscode.workspace.openTextDocument(configPath)
    );

  try {
    let existingText: string | undefined;
    try {
      existingText = new TextDecoder().decode(
        await vscode.workspace.fs.readFile(configPath)
      );
    } catch {}

    if (existingText === undefined) {
      const hexPath = await detectHexPath();
      const text = defaultConfigText(hexPath, await detectFxDataPath(hexPath));
      await vscode.workspace.fs.writeFile(configPath, new TextEncoder().encode(text));
      vscode.window.showInformationMessage(`Created ${CONFIG_FILE}`);
      await open();
      return;
    }

    const config = parseConfig(existingText);
    const additions: string[] = [];
    if (!config.hexPath) {
      additions.push(`# Default emulator hex path\nhex_path=${await detectHexPath()}`);
    }
    if (!config.fxDataPath && !config.hexPath?.toLowerCase().endsWith(".arduboy")) {
      const fx = await detectFxDataPath(config.hexPath ?? (await detectHexPath()));
      additions.push(
        `# FX flash data (Arduboy FX games)\n${fx ? "" : "# "}fx_data_path=${fx ?? "fxdata/fxdata.bin"}`
      );
    }
    if (additions.length > 0) {
      const sep = existingText.length > 0 && !existingText.endsWith("\n") ? "\n" : "";
      await vscode.workspace.fs.writeFile(
        configPath,
        new TextEncoder().encode(`${existingText}${sep}\n${additions.join("\n\n")}\n`)
      );
      vscode.window.showInformationMessage(`Added missing settings to ${CONFIG_FILE}`);
    } else {
      vscode.window.showInformationMessage(`${CONFIG_FILE} is already complete`);
    }
    await open();
  } catch (error) {
    vscode.window.showErrorMessage(`Failed to generate config file: ${error}`);
  }
};
