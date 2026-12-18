import { defineConfig, loadEnv } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import fs from "node:fs";
import nodePath from "node:path";

/** 音频分包数量，跟着 src/audio-1 … audio-N 的目录来 */
const AUDIO_PACKAGE_COUNT = 8;
/** 分包入口文件名（相对分包根目录） */
const PACKAGE_ENTRY = "player.js";

function isWeixinDir(outDir: string) {
  return outDir.includes("mp-weixin");
}

/**
 * 把 src/audio-N/static/audio 的 mp3 同步进产物。
 * 正式构建 uni-app 会自动复制 subPackages.root 下的 static/**，
 * 但 dev 监听模式不会，所以这里自己补；按文件大小跳过已存在的，重复执行不拖时间。
 */
function syncAudioStatic(outDir: string) {
  for (let i = 1; i <= AUDIO_PACKAGE_COUNT; i++) {
    const from = nodePath.resolve(process.cwd(), `src/audio-${i}/static/audio`);
    if (!fs.existsSync(from)) continue;
    const to = nodePath.join(outDir, `audio-${i}`, "static", "audio");
    fs.mkdirSync(to, { recursive: true });
    for (const name of fs.readdirSync(from)) {
      const src = nodePath.join(from, name);
      const dst = nodePath.join(to, name);
      if (fs.existsSync(dst) && fs.statSync(dst).size === fs.statSync(src).size) continue;
      fs.copyFileSync(src, dst);
    }
  }
}

function readJson(file: string): any {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/** 内容没变就不落盘，避免 dev 监听里反复写文件 */
function writeJsonIfChanged(file: string, json: unknown) {
  const next = `${JSON.stringify(json, null, 2)}\n`;
  const prev = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
  if (prev === next) return false;
  fs.writeFileSync(file, next);
  return true;
}

/**
 * 写 dev / build 都要有的产物：分包入口 player.js、app.json 的 entry、project.config.json 的上传设置。
 * 少了任何一样，真机就会出现「开发者工具有声音、手机没声音」。
 */
function writeAudioArtifacts(outDir: string) {
  for (let i = 1; i <= AUDIO_PACKAGE_COUNT; i++) writePackageEntry(outDir, i);
  patchAppJson(outDir);
  patchProjectConfig(outDir);
}

/**
 * src/utils/audio.ts 里用 ../audio-N/player.js 做分包异步化引用，
 * 相对路径依赖「本文件产物落在主包 utils/audio.js」这个事实。产物布局变了就得报警，不然真机静默失效。
 */
function audioEntryPathIntact(outDir: string): boolean | null {
  const main = nodePath.join(outDir, "utils", "audio.js");
  if (!fs.existsSync(main)) return null;
  try {
    return fs.readFileSync(main, "utf8").includes("audio-1/player.js");
  } catch {
    return null;
  }
}

/**
 * 音频分包产物插件（dev 和 build 都跑）：
 * 1. 同步 mp3 到产物；
 * 2. 生成 player.js 并在 app.json 里挂 "entry"——分包注入时先执行它（官方：loadSubpackage 下载完会自动执行代码）；
 * 3. project.config.json 里固定 ignoreUploadUnusedFiles: false，
 *    否则预览/上传时「上传时过滤无依赖文件」会把运行时拼路径的 mp3 当无用文件剔掉，真机包里根本没有音频。
 *
 * dev 产物的 app.json / project.config.json 是 uni-app 边编译边写的，buildStart 时可能还不存在，
 * 所以 configureServer 里挂一个低频轮询：产物出现后补齐，并持续校正（改 pages.json 会让 app.json 被重写）。
 */
function audioPackagePlugin() {
  let outDir = "";
  let pathChecked = false;
  function tick() {
    if (!outDir || !isWeixinDir(outDir)) return;
    writeAudioArtifacts(outDir);
  }
  function checkEntryPath() {
    if (pathChecked) return;
    const intact = audioEntryPathIntact(outDir);
    if (intact === null) return;
    pathChecked = true;
    if (!intact) {
      console.warn(
        "[audio-package] 主包 utils/audio.js 里没找到 ../audio-N/player.js，" +
          "分包异步化会失效；检查 src/utils/audio.ts 的 injectSubpackage 是否还被编译进来"
      );
    }
  }
  return {
    name: "uni-audio-package",
    configResolved(config: any) {
      outDir = nodePath.resolve(config.root, config.build.outDir);
    },
    buildStart() {
      if (!outDir || !isWeixinDir(outDir)) return;
      syncAudioStatic(outDir);
    },
    // dev 下 uni-app 会先把产物目录清空再写，编译一结束就补一次，别等轮询
    buildEnd() {
      tick();
    },
    closeBundle() {
      if (!outDir || !isWeixinDir(outDir)) return;
      syncAudioStatic(outDir);
      tick();
      checkEntryPath();
    },
    configureServer(server: any) {
      if (!outDir || !isWeixinDir(outDir)) return;
      // 首次进入 dev，uni-app 还没写出 app.json，先补 mp3；之后每 1.2s 校正一次产物
      syncAudioStatic(outDir);
      const timer = setInterval(tick, 1200);
      timer.unref?.();
      server.httpServer?.on("close", () => clearInterval(timer));
    },
  };
}

/**
 * 生成 audio-N 分包入口脚本（subPackages[].entry）。
 *
 * 为什么必须有它：小程序「引用原则」规定主包不能用分包资源，主包把 InnerAudioContext.src
 * 指到 /audio-N/static/audio/x.mp3 时，开发者工具放行、真机静默失败（还不报 onError）。
 * 分包自己读本包资源是合法的，所以：
 *   1. 入口在分包注入时创建播放器（LoadSubpackage 下载完会自动执行代码）；
 *   2. 播放前把本包 mp3 复制到 USER_DATA_PATH（wxfile:// 路径，任何包都能播，不受跨包限制）；
 *   3. 复制失败才退回包内路径，再失败由主包换源重试。
 * 三态挂在 globalThis.__cet4Audio[N]，主包读它决定音源优先级、页面状态条也读它。
 */
function writePackageEntry(outDir: string, pkg: number) {
  const dir = nodePath.join(outDir, `audio-${pkg}`);
  if (!fs.existsSync(dir)) return;
  const source = `// 由 vite.config.ts 生成，勿手改：audio-${pkg} 分包入口
(function () {
  var PKG = ${pkg}
  var g = typeof globalThis !== "undefined" ? globalThis : this
  if (!g) return
  g.__cet4Audio = g.__cet4Audio || {}
  // state：ready 入口已执行且能读到本包音频 / missing 入口执行了但资源不可见 / error 入口执行失败
  var entry = { state: "error", src: "" }
  g.__cet4Audio[PKG] = entry

  var api = typeof wx !== "undefined" ? wx : null
  if (!api || typeof api.createInnerAudioContext !== "function") return

  // 静音键：属性式设置基础库 2.3.0 起失效，必须走全局选项；主包也会调一次，这里再兜一次
  try {
    if (typeof api.setInnerAudioOption === "function") {
      api.setInnerAudioOption({ obeyMuteSwitch: false, mixWithOther: false })
    }
  } catch (e) {}

  var fsm = null
  try { fsm = api.getFileSystemManager ? api.getFileSystemManager() : null } catch (e) { fsm = null }

  var pkgDir = "/audio-" + PKG + "/static/audio"
  var userRoot = api.env && api.env.USER_DATA_PATH ? api.env.USER_DATA_PATH : ""
  var userDir = userRoot ? userRoot + "/cet4-audio-" + PKG : ""

  try {
    if (fsm && typeof fsm.readdirSync === "function") {
      fsm.readdirSync(pkgDir)
      entry.state = "ready"
    } else {
      entry.state = "missing"
    }
  } catch (e) {
    entry.state = "missing"
  }

  // file -> 落地后的 wxfile:// 路径；同一进程内只算一次，已经落过盘不再复制
  var landed = {}

  /** 把本包 mp3 落到 USER_DATA_PATH，返回可播路径；失败返回空串 */
  function localOf(file) {
    if (!fsm || !userDir) return ""
    if (landed[file]) return landed[file]
    var dest = userDir + "/" + file
    try {
      if (fsm.statSync(dest).size > 0) { landed[file] = dest; return dest }
    } catch (e) {}
    try { fsm.mkdirSync(userDir, true) } catch (e) {}
    try {
      fsm.copyFileSync(pkgDir + "/" + file, dest)
    } catch (e) {
      try { fsm.writeFileSync(dest, fsm.readFileSync(pkgDir + "/" + file)) } catch (e2) { return "" }
    }
    landed[file] = dest
    return dest
  }

  var audio = null
  var handlers = null
  var pendingStart = false
  var timer = null
  var rate = 1

  function start() {
    if (!pendingStart || !audio) return
    pendingStart = false
    if (timer) { clearTimeout(timer); timer = null }
    try { audio.play() } catch (e) {}
  }

  /** 包内播放器按需创建：dispose 掉了也能重建，不会因为卸载页面就只剩一条被禁的代码包路径 */
  function ensureAudio() {
    if (audio) return audio
    try {
      audio = api.createInnerAudioContext()
      audio.loop = false
      audio.volume = 1
      try { audio.obeyMuteSwitch = false } catch (e) {}
      if (typeof audio.onCanplay === "function") audio.onCanplay(start)
      if (typeof audio.onPlay === "function") {
        audio.onPlay(function () { if (handlers && handlers.onPlay) handlers.onPlay() })
      }
      if (typeof audio.onEnded === "function") {
        audio.onEnded(function () { if (handlers && handlers.onEnded) handlers.onEnded() })
      }
      if (typeof audio.onError === "function") {
        audio.onError(function (err) { if (handlers && handlers.onError) handlers.onError(err) })
      }
    } catch (e) {
      audio = null
      entry.state = "error"
    }
    return audio
  }

  /** 播本包的一个音频：优先 wxfile:// 落地文件，否则退回包内路径 */
  entry.play = function (file, next, nextRate) {
    handlers = next || null
    pendingStart = true
    if (timer) { clearTimeout(timer); timer = null }
    if (typeof nextRate === "number" && nextRate > 0) rate = nextRate
    if (!ensureAudio()) {
      if (handlers && handlers.onError) handlers.onError({ errMsg: "createInnerAudioContext:fail" })
      return
    }
    try { audio.stop() } catch (e) {}
    var local = localOf(file)
    var src = local || (pkgDir + "/" + file)
    entry.src = src
    try { audio.playbackRate = rate } catch (e) {}
    audio.src = src
    // 竞速：onCanplay 一到就播，2.4KB 的文件一般更快；120ms 兜底避免个别机型不触发 onCanplay
    timer = setTimeout(start, 120)
  }

  /** 提前创建播放器（首次 createInnerAudioContext + setInnerAudioOption 有几百毫秒开销） */
  entry.warm = function () {
    ensureAudio()
  }

  // 预落盘队列：空闲时分小批搬，别跟首播抢 IO
  var preloadQueue = []
  var preloadTimer = null

  entry.preload = function (files) {
    if (!fsm || !userDir || !files || !files.length) return
    for (var i = 0; i < files.length; i++) {
      var f = files[i]
      if (f && !landed[f] && preloadQueue.indexOf(f) < 0) preloadQueue.push(f)
    }
    if (preloadTimer) return
    preloadTimer = setTimeout(function step() {
      preloadTimer = null
      var batch = preloadQueue.splice(0, 6)
      for (var j = 0; j < batch.length; j++) localOf(batch[j])
      if (preloadQueue.length) preloadTimer = setTimeout(step, 16)
    }, 16)
  }

  entry.stop = function () {
    handlers = null
    pendingStart = false
    if (timer) { clearTimeout(timer); timer = null }
    try { audio.stop() } catch (e) {}
  }

  entry.dispose = function () {
    entry.stop()
    if (audio) {
      try { audio.stop(); audio.destroy() } catch (e) {}
    }
    audio = null
  }

  // 分包异步化（主包 require.async 进来）时，模块返回值就是入口本身；
  // 万一两边不共享 globalThis，主包靠这个兜住
  try { if (typeof module !== "undefined" && module) module.exports = entry } catch (e) {}
})()
`;
  const file = nodePath.join(dir, PACKAGE_ENTRY);
  if (fs.existsSync(file) && fs.readFileSync(file, "utf8") === source) return;
  fs.writeFileSync(file, source);
}

/** 给 8 个音频分包补上 entry 字段（微信「分包入口文件」，分包注入时执行） */
function patchAppJson(outDir: string) {
  const file = nodePath.join(outDir, "app.json");
  if (!fs.existsSync(file)) return;
  const json = readJson(file);
  if (!json) return;
  const list = json.subPackages ?? json.subpackages ?? [];
  let changed = false;
  list.forEach((item: { root?: string; entry?: string }) => {
    if (item.root && /^audio-\d+$/.test(item.root) && item.entry !== PACKAGE_ENTRY) {
      item.entry = PACKAGE_ENTRY;
      changed = true;
    }
  });
  if (changed) writeJsonIfChanged(file, json);
}

/**
 * dev 产物的 project.config.json 不带 manifest 里的 ignoreUploadUnusedFiles，
 * 于是「上传时过滤无依赖文件」按默认开启，预览/真机调试时 mp3 会被剔除。
 * 这里补上；project.private.config.json 优先级更高，存在的话一起改。
 */
function patchProjectConfig(outDir: string) {
  for (const name of ["project.config.json", "project.private.config.json"]) {
    const file = nodePath.join(outDir, name);
    if (!fs.existsSync(file)) continue;
    const json = readJson(file);
    if (!json) continue;
    json.setting = json.setting || {};
    if (json.setting.ignoreUploadUnusedFiles === false) continue;
    json.setting.ignoreUploadUnusedFiles = false;
    writeJsonIfChanged(file, json);
  }
}

/**
 * H5 本地预览时把 /audio-N/static/audio/xxx.mp3 映射到 src/audio-N/static/audio/xxx.mp3，
 * 否则开发服务器会回退成 index.html，浏览器音频报 NotSupportedError。
 */
function audioDevServerPlugin() {
  return {
    name: "uni-serve-audio-dev",
    apply: "serve" as const,
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        const pathname = decodeURIComponent((req.url || "").split("?")[0]);
        const matched = /^\/audio-(\d+)\/static\/audio\/([^/]+)$/.exec(pathname);
        if (!matched) return next();
        const root = nodePath.resolve(process.cwd(), `src/audio-${matched[1]}`, "static/audio");
        const file = nodePath.resolve(root, matched[2]);
        if (
          !file.startsWith(root + nodePath.sep) ||
          !fs.existsSync(file) ||
          !fs.statSync(file).isFile()
        ) {
          return next();
        }
        const stat = fs.statSync(file);
        res.setHeader("Content-Type", "audio/mpeg");
        res.setHeader("Accept-Ranges", "bytes");
        const range = req.headers?.range as string | undefined;
        if (range) {
          const m = /^bytes=(\d*)-(\d*)$/.exec(range);
          if (m) {
            const start = m[1] ? Number(m[1]) : 0;
            const end = m[2] ? Math.min(Number(m[2]), stat.size - 1) : stat.size - 1;
            if (start <= end && start < stat.size) {
              res.statusCode = 206;
              res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
              res.setHeader("Content-Length", end - start + 1);
              fs.createReadStream(file, { start, end }).pipe(res);
              return;
            }
          }
        }
        res.setHeader("Content-Length", stat.size);
        fs.createReadStream(file).pipe(res);
      });
    },
  };
}

export default async ({ mode }: { mode: string }) => {
  const env = loadEnv(mode, process.cwd(), "");
  // 动态导入 ESM 模块
  const AutoImport = await import("unplugin-auto-import/vite").then(m => m.default || m);
  const Components = await import("unplugin-vue-components/vite").then(m => m.default || m);
  const path = await import("path").then(m => m.default || m);

  return defineConfig({
    plugins: [
      uni(),
      audioPackagePlugin(),
      audioDevServerPlugin(),
      AutoImport({
        imports: [
          "vue",
          {
            "@dcloudio/uni-app": [
              "onLoad",
              "onShow",
              "onReady",
              "onHide",
              "onUnload",
              "onPullDownRefresh",
              "onReachBottom",
              "onShareAppMessage",
              "onPageScroll",
              "onTabItemTap",
            ],
          },
          {
            "@/utils/router": ["navigateTo", "redirectTo", "switchTab", "reLaunch", "navigateBack"],
          },
        ],
        dts: "src/auto-imports.d.ts",
        dtsMode: "overwrite",
        eslintrc: {
          enabled: true,
          filepath: "./.eslintrc-auto-import.json",
        },
      }),
      Components({
        dirs: ["src/components"],
        resolvers: [
          (name: string) => {
            if (name.startsWith("c-")) {
              return {
                name: "default",
                from: path.resolve(__dirname, `src/components/${name}.vue`),
                sideEffects: null,
              };
            }
          },
        ],
        dts: "src/components.d.ts",
        deep: true,
        extensions: ["vue"],
      }),
    ],
    define: {
      // 真机日志里一眼看出跑的是哪次构建，排查"用的是旧包"最省事
      __AUDIO_BUILD__: JSON.stringify(
        `${new Date().toISOString().slice(0, 19).replace("T", " ")}`
      ),
    },
    css: {
      preprocessorOptions: {
        scss: {
          api: 'modern-compiler',
           // 静默 import 和 legacy-js-api 弃用警告
          silenceDeprecations: ['import','legacy-js-api'],
        }
      }
    },
    server: env.VITE_PROXY_TARGET
      ? {
          proxy: {
            "/app": {
              target: env.VITE_PROXY_TARGET,
              changeOrigin: true,
            },
          },
        }
      : undefined,
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "src"),
      },
    }
  });
};
