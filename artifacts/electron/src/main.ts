import { app, BrowserWindow, shell, Menu, dialog, utilityProcess, ipcMain } from "electron";
import type { UtilityProcess } from "electron";
import path from "path";
import { createServer } from "net";
import http from "http";

const SERVER_PORT_BASE = 17380;
const isDev = process.env["NODE_ENV"] === "development";

let mainWindow: BrowserWindow | null = null;
let serverProcess: UtilityProcess | null = null;

// ─── Find a free port ─────────────────────────────────────────────────────
function findFreePort(start: number): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer();
    server.listen(start, () => {
      const addr = server.address() as any;
      server.close(() => resolve(addr.port));
    });
    server.on("error", () => resolve(findFreePort(start + 1)));
  });
}

// ─── Wait for server to be ready ─────────────────────────────────────────
function waitForServer(port: number, retries = 50): Promise<void> {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    function check() {
      attempts++;
      const req = http.get(`http://127.0.0.1:${port}/api/healthz`, (res) => {
        if (res.statusCode === 200) resolve();
        else retry();
      });
      req.on("error", retry);
      req.setTimeout(800, () => { req.destroy(); retry(); });
    }
    function retry() {
      if (attempts >= retries) { reject(new Error("Server timeout")); return; }
      setTimeout(check, 300);
    }
    setTimeout(check, 400);
  });
}

// ─── Resolve paths ────────────────────────────────────────────────────────
function getResourcesPath(): string {
  // In packaged app, resources are in process.resourcesPath
  // In dev, relative to this file's directory
  if (app.isPackaged) return process.resourcesPath;
  // __dirname in CJS = dist/ when bundled
  return path.join(__dirname, "..");
}

// ─── Start server process ─────────────────────────────────────────────────
function startServer(port: number): void {
  const resourcesPath = getResourcesPath();
  const serverScript = app.isPackaged
    ? path.join(resourcesPath, "server.cjs")
    : path.join(__dirname, "server.cjs");

  const webPath = app.isPackaged
    ? path.join(resourcesPath, "web")
    : path.join(__dirname, "..", "web");

  const dbPath = path.join(app.getPath("userData"), "vexon-studio.db");

  console.log("[main] server:", serverScript);
  console.log("[main] web:", webPath);
  console.log("[main] db:", dbPath);

  serverProcess = utilityProcess.fork(serverScript, [], {
    env: {
      ...process.env,
      PORT: String(port),
      DB_PATH: dbPath,
      WEB_PATH: webPath,
      NODE_ENV: "production",
    },
    stdio: "pipe",
  });

  serverProcess.stdout?.on("data", (d: Buffer) => console.log("[server]", d.toString().trim()));
  serverProcess.stderr?.on("data", (d: Buffer) => console.error("[server-err]", d.toString().trim()));
  serverProcess.on("exit", (code: number | null) => console.log("[server] exited:", code));
}

// ─── Create BrowserWindow ─────────────────────────────────────────────────
async function createWindow(port: number) {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: "Vexon Studio Management",
    backgroundColor: "#09090b",
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      nodeIntegration: false,
      contextIsolation: true,
    },
    show: false,
  });

  // Loading splash
  mainWindow.loadURL(
    "data:text/html," + encodeURIComponent(`<!DOCTYPE html><html><head><style>
      *{margin:0;padding:0;box-sizing:border-box}
      body{background:#09090b;color:#f59e0b;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;flex-direction:column;gap:16px}
      h1{font-size:2.5rem;font-weight:900;letter-spacing:-2px}
      p{color:#52525b;font-size:.9rem}
      .dot{display:inline-block;animation:blink 1.2s infinite}
      .dot:nth-child(2){animation-delay:.2s}
      .dot:nth-child(3){animation-delay:.4s}
      @keyframes blink{0%,80%,100%{opacity:.2}40%{opacity:1}}
    </style></head><body>
      <h1>VEXON</h1>
      <p>Starting studio management<span class="dot">.</span><span class="dot">.</span><span class="dot">.</span></p>
    </body></html>`)
  );
  mainWindow.show();

  // Set application menu
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: "Vexon Studio",
      submenu: [
        { label: "About", click: () => dialog.showMessageBox({ type: "info", title: "Vexon Studio", message: "Vexon Studio Management v1.0.0", detail: "A professional photography & videography\nstudio management system.\n\n© 2026 Vexon Studios", buttons: ["OK"] }) },
        { type: "separator" },
        { label: "Quit", accelerator: "CmdOrCtrl+Q", click: () => app.quit() },
      ],
    },
    {
      label: "View",
      submenu: [
        { label: "Reload", accelerator: "CmdOrCtrl+R", click: () => mainWindow?.reload() },
        { label: "Developer Tools", accelerator: "F12", click: () => mainWindow?.webContents.toggleDevTools() },
        { type: "separator" },
        { label: "Zoom In", accelerator: "CmdOrCtrl+Plus", click: () => { if (mainWindow) mainWindow.webContents.setZoomFactor(Math.min(2, mainWindow.webContents.getZoomFactor() + 0.1)); } },
        { label: "Zoom Out", accelerator: "CmdOrCtrl+-", click: () => { if (mainWindow) mainWindow.webContents.setZoomFactor(Math.max(0.5, mainWindow.webContents.getZoomFactor() - 0.1)); } },
        { label: "Reset Zoom", accelerator: "CmdOrCtrl+0", click: () => mainWindow?.webContents.setZoomFactor(1) },
        { type: "separator" },
        { label: "Full Screen", accelerator: "F11", click: () => mainWindow?.setFullScreen(!mainWindow?.isFullScreen()) },
      ],
    },
    {
      label: "Go",
      submenu: [
        { label: "Dashboard", click: () => mainWindow?.loadURL(`http://127.0.0.1:${port}/`) },
        { label: "Orders", click: () => mainWindow?.loadURL(`http://127.0.0.1:${port}/orders`) },
        { label: "Clients", click: () => mainWindow?.loadURL(`http://127.0.0.1:${port}/clients`) },
        { label: "Calendar", click: () => mainWindow?.loadURL(`http://127.0.0.1:${port}/calendar`) },
        { label: "Budget", click: () => mainWindow?.loadURL(`http://127.0.0.1:${port}/budget`) },
        { label: "Reports", click: () => mainWindow?.loadURL(`http://127.0.0.1:${port}/reports`) },
      ],
    },
  ]));

  try {
    console.log("[main] waiting for server...");
    await waitForServer(port);
    console.log("[main] server ready, loading app");
    await mainWindow.loadURL(`http://127.0.0.1:${port}/`);
  } catch (err) {
    console.error("[main] failed:", err);
    dialog.showErrorBox("Startup Error", "The server failed to start. Please restart Vexon Studio.");
  }

  // Open external http/https links in browser; allow about:blank popups (used for print dialogs)
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url === "about:blank" || url === "") return { action: "allow" };
    if (url.startsWith("http://") || url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });

  mainWindow.on("maximize", () => mainWindow?.webContents.send("window:maximized"));
  mainWindow.on("unmaximize", () => mainWindow?.webContents.send("window:unmaximized"));
  mainWindow.on("closed", () => { mainWindow = null; });
}

// ─── Single instance lock ──────────────────────────────────────────────────
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });
}

// ─── Window control IPC ───────────────────────────────────────────────────
ipcMain.handle("window:minimize", () => mainWindow?.minimize());
ipcMain.handle("window:maximize", () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.handle("window:close", () => mainWindow?.close());
ipcMain.handle("window:isMaximized", () => mainWindow?.isMaximized() ?? false);

// ─── App lifecycle ────────────────────────────────────────────────────────
app.whenReady().then(async () => {
  const port = await findFreePort(SERVER_PORT_BASE);
  console.log("[main] using port", port);
  startServer(port);
  await createWindow(port);

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(port);
  });
});

app.on("window-all-closed", () => {
  if (serverProcess) { serverProcess.kill(); serverProcess = null; }
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  if (serverProcess) { serverProcess.kill(); serverProcess = null; }
});
