# AGENTS.md

面向 AI 编码助手和本仓库贡献者的工作约定。

## 硬性规则：每个页面都必须支持分享

新增或修改任何页面（`src/pages/**/*.vue`）时，必须同时满足以下要求：

1. **声明分享钩子**：从 `@dcloudio/uni-app` 显式导入并调用 `onShareAppMessage`（转发给好友）和 `onShareTimeline`（分享到朋友圈）。两者都要返回适合当前页面内容的中文 `title`；带状态参数的页面在 `path` / `query` 中保留参数。
2. **不要额外加文字分享按钮**：微信小程序右上角胶囊「···」自带转发/分享，页面顶部栏不要再放「分享」文字按钮。分享卡片入口（`pages/share/share`）和小测/学习结算页的「分享成绩」这类结果操作按钮可以保留。
3. **路径可落地**：分享路径必须是 `src/pages.json` 中已注册的页面；页面 `name` 与 `src/utils/router.ts` 的 `ROUTE_NAMES` 保持同步（`tests/router.test.ts` 会校验）。
4. **标题贴合状态**：分享标题和卡片内容要反映页面当前状态，例如小测正确率、已学词数、连续打卡天数、当前单词或错词数量。
5. **分享卡片统一入口**：卡片类分享统一走 `pages/share/share`（打卡卡片 / 单词卡片，支持保存图片和转发好友），不要在业务页面里重复绘制海报。

新增页面检查清单：

- [ ] 在 `src/pages.json` 注册页面并设置 `name`
- [ ] 在 `src/utils/router.ts` 的 `ROUTE_NAMES` 加入同名路由
- [ ] 声明 `onShareAppMessage` 和 `onShareTimeline`
- [ ] 不在顶部栏放多余的文字分享按钮
- [ ] 运行 `pnpm type-check`、`pnpm test`、`pnpm lint`

## 项目约定

- **纯本地，无后端**：不接入后端接口或云开发，学习数据全部存 `uni.setStorageSync`（`cet4-progress-v2`、`cet4-plan-v1`、`cet4-day-v1`、`cet4-stat-v1`、`cet4-backup-v1`、`cet4-audio-v1`、`cet4-phonetic-v1` 等）。
- **目标平台**：微信小程序（`mp-weixin`）为主，H5 仅用于本地预览和 UI 验证。
- **组件**：新交互优先使用已安装的 wot-ui（`wd-*` 组件，easycom 自动注册）；功能入口就近放在对应 tab 页卡片内。
- **音频**：统一使用 `src/utils/audio.ts` 的全局单例（InnerAudioContext）。语速设置存 `cet4-audio-v1`，可选 0.8x / 1.0x / 1.25x / 1.5x；页面隐藏或卸载时调用 `stopWord()`，卸载时再调用 `destroyAudio()`。
- **音标数据**：`src/data/words.json` 第二列是 DJ 英式 IPA（`ː` 长音、`ˈ` `ˌ` 重音），不接受 `ei`/`ai`/`əu` 这类 ASCII 简化写法。改词库后依次跑 `node scripts/normalize-phon.mjs --write`（规范化，可反复跑）和 `node scripts/build-phoneme-words.mjs`（重建 `src/data/phonemeWords.ts` 例词索引）。音标教学文案手写在 `src/data/phonemes.ts`，例词不要手写。**拼读闯关**（`src/pages/phonetic/quiz.vue`）的题全部由 `src/composables/usePhoneticQuiz.ts` 从词库现算，不新增音频；音标切分/音节/重音统一走 `src/utils/ipa.ts`，不要在各页面自己写符号表。答错的音素记进 `cet4-phonetic-v1` 的 `weak`，`study.vue` 用 `weakHint()` 在卡片上提示口型。**音素单音**（`src/static/phonemes/*.mp3`，48 个共约 94KB，在主包）由 `scripts/build-phoneme-audio.mjs` 用 eSpeak-NG 合成，不手写、不联网；播放统一走 `src/utils/phonemeAudio.ts`，和单词的 `src/utils/audio.ts` 是两条通道，同一页面两者都用时先 `stop` 另一个。
- **小测与听写规则**：四选一答对不升记忆盒（`answer(file, 'good', now, 'quiz')`），答错按不认识处理；听写拼对按正常认识升级记忆盒（默认 `card` 来源），拼错按不认识进错词本。
- **样式**：背景 `#f6f5f1`、主色 `#1b5e4b`、强调色 `#f2d27a`，卡片白底 + `#e6e3da` 边框；页面底部适配安全区。
- **常用校验**：`pnpm type-check`、`pnpm test`、`pnpm lint`、`pnpm build:mp-weixin`。
