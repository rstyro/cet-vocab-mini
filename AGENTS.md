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
- **音标数据**：`src/data/words.json` 第二列是 DJ 英式 IPA（`ː` 长音、`ˈ` `ˌ` 重音），不接受 `ei`/`ai`/`əu` 这类 ASCII 简化写法。改词库后依次跑 `node scripts/normalize-phon.mjs --write`（规范化，可反复跑）和 `node scripts/build-phoneme-words.mjs`（重建 `src/data/phonemeWords.ts` 例词索引）。音标教学文案手写在 `src/data/phonemes.ts`，例词不要手写。**拼读闯关**（`src/pages/phonetic/quiz.vue`）的题全部由 `src/composables/usePhoneticQuiz.ts` 从词库现算，不新增音频；音标切分/音节/重音统一走 `src/utils/ipa.ts`，不要在各页面自己写符号表。答错的音素记进 `cet4-phonetic-v1` 的 `weak`，`study.vue` 用 `weakHint()` 在卡片上提示口型。**音标不配音，只播例词**：曾经用 eSpeak-NG 合成过 48 个单音（`src/static/phonemes/`），共振峰合成太机械，短元音和长元音、清浊对的音质差异会把人带偏，已整套删除（脚本、播放器 `src/utils/phonemeAudio.ts`、音频文件都没了）。音标馆详情页的试听按钮播的是词库里这个音的第一条例词，走 `src/utils/audio.ts` 的真人词音频；想恢复单音只能换真人录音或带商用授权的 IPA SSML（Azure），别再拿合成器凑。
- **小测与听写规则**：四选一答对不升记忆盒（`answer(file, 'good', now, 'quiz')`），答错按不认识处理；听写拼对按正常认识升级记忆盒（默认 `card` 来源），拼错按不认识进错词本。
- **样式**：背景 `#f6f5f1`、主色 `#1b5e4b`、强调色 `#f2d27a`。视觉语言（各页已统一，新页面照此写）：
  - 深色头图/页首横幅用 `linear-gradient(158deg, #174a3c 0%, #1b5e4b 52%, #2f7f66 100%)`，底角圆角 44rpx，右上角可叠一层金色径向光晕（`radial-gradient(..., rgba(242,210,122,.22), transparent 70%)`），数字用奶金色 `#f8ecd0`。
  - 卡片：白底 + `1rpx solid #ece8de` 边框 + 圆角 26–32rpx + 阴影 `0 12rpx 30rpx rgba(24,56,44,.05)`（大卡片 `0 18rpx 44rpx rgba(24,56,44,.07)`）；分隔线 `#f3f1ea`（虚线 `#ece9e0`）。
  - 主按钮/选中态：`linear-gradient(140deg, #1b5e4b 0%, #2b7a62 100%)` + 白字 + 圆角 24rpx + 阴影 `0 12rpx 26rpx rgba(27,94,75,.24)`；次按钮白底 + 同款边框 + 浅阴影。
  - 图标砖：64–84rpx，圆角 20–24rpx，薄荷渐变 `linear-gradient(160deg, #eff6f2 0%, #e3efe9 100%)`；强调砖用 `#f8e2a6 → #f2d27a`。
  - 胶囊/角标：小字 20rpx + 字重 600 + 字距 1rpx，浅底药丸（绿 `#eaf2ee`、金 `#fbf1de`、红 `#fbeeec`）。
  - 进度条：轨道 10rpx `#ece9e0`，填充主色渐变并给 `min-width: 12rpx`，避免 0 附近缩成一个点。
  - 文本层级：主文 `#1f2529` / `#262c31`，正文 `#303640`，次要 `#8a9298`，弱化 `#a8aeb3`；小标题加 1rpx 字距。
  - 空态：薄荷图标砖 + 36rpx 标题 + 24rpx 说明 + 主按钮，不再用裸图标。页面底部适配安全区。
- **图标**：一律用 wot-ui 的 `wd-icon`（`name` 取 `@wot-ui/ui` 自带的 iconfont 名，如 `headset` `edit` `play-circle` `refresh` `book` `image` `share-alt` `check-circle` `right` `close`），禁止新增 png 图标或拿 `◐ ⬆ ↺ ✕` 之类的字符当图标；尺寸走 `size`、颜色走 `color`，容器只负责布局。原来的 `src/static/images/icons/*.png` 已删除。底部原生 tabBar 只能用 png，保留 `src/static/images/tabbar/`。
- **常用校验**：`pnpm type-check`、`pnpm test`、`pnpm lint`、`pnpm build:mp-weixin`。
