import { defineConfig, loadEnv } from "vite";
import uni from "@dcloudio/vite-plugin-uni";
import fs from "node:fs";
import nodePath from "node:path";

/**
 * 把 src/audio-1 … src/audio-8 里的 mp3 原样搬进产物的 audio-N/assets/。
 * uni 编译器只处理被页面引用的资源，不会把分包目录下的二进制文件复制过去，
 * 这里自己补一步，保证 8 个音频分包在微信开发者工具里真实存在。
 */
const AUDIO_PACKAGE_COUNT = 8;

function copyAudioPackages() {
  const outDir =
    process.env.UNI_OUTPUT_DIR || nodePath.resolve(process.cwd(), "dist/build/mp-weixin");
  let total = 0;
  for (let i = 1; i <= AUDIO_PACKAGE_COUNT; i++) {
    const from = nodePath.resolve(process.cwd(), `src/audio-${i}/assets`);
    if (!fs.existsSync(from)) continue;
    const to = nodePath.join(outDir, `audio-${i}`, "assets");
    fs.mkdirSync(to, { recursive: true });
    const files = fs.readdirSync(from);
    for (const name of files) {
      const src = nodePath.join(from, name);
      const dst = nodePath.join(to, name);
      const srcStat = fs.statSync(src);
      if (fs.existsSync(dst) && fs.statSync(dst).size === srcStat.size) continue;
      fs.copyFileSync(src, dst);
    }
    total += files.length;
  }
  console.log(`[copy-audio] ${total} 个 mp3 -> ${outDir}`);
}

function audioSubpackagePlugin() {
  return {
    name: "uni-copy-audio-subpackages",
    apply: "build" as const,
    buildStart() {
      copyAudioPackages();
    },
    closeBundle() {
      copyAudioPackages();
    },
  };
}

/**
 * H5 本地预览时把 /audio-N/assets/xxx.mp3 映射到 src/audio-N/assets/xxx.mp3，
 * 否则开发服务器会回退成 index.html，浏览器音频报 NotSupportedError。
 */
function audioDevServerPlugin() {
  return {
    name: "uni-serve-audio-dev",
    apply: "serve" as const,
    configureServer(server: any) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        const pathname = decodeURIComponent((req.url || "").split("?")[0]);
        const matched = /^\/audio-(\d+)\/assets\/([^/]+)$/.exec(pathname);
        if (!matched) return next();
        const root = nodePath.resolve(process.cwd(), `src/audio-${matched[1]}`, "assets");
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
      audioSubpackagePlugin(),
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
