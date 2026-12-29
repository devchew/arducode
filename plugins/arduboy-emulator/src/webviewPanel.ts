import * as vscode from "vscode";
import { CONFIG_FILE, GameFiles, getGameFiles, getWatchedPaths } from "./config";
import { readGameFiles } from "./firmwareLoader";
import { getPlayerWebviewHtml } from "./playerWebView";

export const VIEW_TYPE = "arduboyEmulator";

/** Builds write the .hex and the FX .bin one after the other: reload once for both. */
const RELOAD_DELAY_MS = 300;

export const webviewOptions = (
  context: vscode.ExtensionContext
): vscode.WebviewOptions => ({
  enableScripts: true,
  localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, "ardens")],
});

export class EmulatorPanel {
  private watchers: vscode.Disposable[] = [];
  private disposables: vscode.Disposable[] = [];
  private reloadTimer: NodeJS.Timeout | undefined;
  private ready = false;
  /** A file opened with "Open in Arduboy Emulator" instead of the one from arduboy.ini. */
  private override: GameFiles | undefined;

  constructor(
    readonly panel: vscode.WebviewPanel,
    private readonly context: vscode.ExtensionContext,
    private readonly onDispose: () => void
  ) {}

  async init() {
    const ardens = vscode.Uri.joinPath(this.context.extensionUri, "ardens");
    const webview = this.panel.webview;
    webview.options = webviewOptions(this.context);

    let version = "";
    try {
      version = new TextDecoder()
        .decode(await vscode.workspace.fs.readFile(vscode.Uri.joinPath(ardens, "VERSION")))
        .trim();
    } catch {}

    this.disposables.push(
      webview.onDidReceiveMessage(async (message) => {
        if (message?.command === "ready") {
          this.ready = true;
          await this.load();
        }
      }),
      this.panel.onDidDispose(() => this.dispose())
    );

    const configWatcher = vscode.workspace.createFileSystemWatcher(`**/${CONFIG_FILE}`);
    const onConfig = async () => {
      await this.watchGameFiles();
      this.scheduleReload();
    };
    configWatcher.onDidChange(onConfig);
    configWatcher.onDidCreate(onConfig);
    configWatcher.onDidDelete(onConfig);
    this.disposables.push(configWatcher);

    await this.watchGameFiles();

    webview.html = getPlayerWebviewHtml({
      webview,
      playerJsUri: webview.asWebviewUri(vscode.Uri.joinPath(ardens, "ArdensPlayer.js")),
      playerWasmUri: webview.asWebviewUri(vscode.Uri.joinPath(ardens, "ArdensPlayer.wasm")),
      version,
    });
  }

  /** Run a given program (a .hex or .arduboy), with the FX data from arduboy.ini for a .hex. */
  async openProgram(program: vscode.Uri) {
    const fromConfig = await getGameFiles();
    this.override = program.path.toLowerCase().endsWith(".arduboy")
      ? { program }
      : { program, fxData: fromConfig?.fxData, fxSave: fromConfig?.fxSave };
    await this.watchGameFiles();
    await this.load();
  }

  private async files(): Promise<GameFiles | null> {
    return this.override ?? (await getGameFiles());
  }

  private async watchGameFiles() {
    this.watchers.forEach((w) => w.dispose());
    this.watchers = [];

    const paths = this.override
      ? [this.override.program, this.override.fxData, this.override.fxSave].filter(
          (p): p is vscode.Uri => !!p
        )
      : await getWatchedPaths();

    for (const path of paths) {
      const dir = vscode.Uri.joinPath(path, "..");
      const name = path.path.split("/").pop() ?? "";
      const watcher = vscode.workspace.createFileSystemWatcher(
        new vscode.RelativePattern(dir, name)
      );
      watcher.onDidChange(() => this.scheduleReload());
      watcher.onDidCreate(() => this.scheduleReload());
      this.watchers.push(watcher);
    }
  }

  private scheduleReload() {
    if (this.reloadTimer) {
      clearTimeout(this.reloadTimer);
    }
    this.reloadTimer = setTimeout(async () => {
      this.reloadTimer = undefined;
      if (await this.load()) {
        vscode.window.setStatusBarMessage("$(sync) Arduboy Emulator: game reloaded", 3000);
      }
    }, RELOAD_DELAY_MS);
  }

  async load(): Promise<boolean> {
    if (!this.ready) {
      return false;
    }
    const files = await this.files();
    if (!files) {
      vscode.window.showErrorMessage("Arduboy Emulator: no workspace folder found");
      return false;
    }
    const data = await readGameFiles(files);
    if (!data) {
      return false;
    }
    const fx = data.some((f) => f.name === "fxdata.bin" && f.data.length > 0);
    const label = [
      vscode.workspace.asRelativePath(files.program),
      fx && files.fxData ? `FX: ${vscode.workspace.asRelativePath(files.fxData)}` : "",
    ]
      .filter(Boolean)
      .join(" · ");
    await this.panel.webview.postMessage({ command: "loadFiles", files: data, label });
    return true;
  }

  dispose() {
    if (this.reloadTimer) {
      clearTimeout(this.reloadTimer);
    }
    this.watchers.forEach((w) => w.dispose());
    this.disposables.forEach((d) => d.dispose());
    this.watchers = [];
    this.disposables = [];
    this.onDispose();
  }
}
