import { defineConfig, loadEnv } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import fs from "node:fs";
import nodePath from "node:path";

/**
 * 兜底同步分包音频：
 * 正式构建时 uni-app 会自动复制 subPackages.root 下的 static/**，
 * 但 dev 监听模式对新增/移动后的 static 目录不一定及时复制，导致开发者工具里
 * 出现 readFile:fail no such file or directory /audio-N/static/audio/xxx.mp3。
 */
function syncAudioStaticPlugin() {
  const AUDIO_PACKAGE_COUNT = 8;
  let outDir = "";
  function sync() {
    if (!outDir || !outDir.includes("mp-weixin")) return;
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
  return {
    name: "uni-sync-audio-static",
    configResolved(config: any) {
      outDir = nodePath.resolve(config.root, config.build.outDir);
    },
    buildStart() {
      sync();
    },
    closeBundle() {
      sync();
    },
  };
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
      syncAudioStaticPlugin(),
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
