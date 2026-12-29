# 参与开发

欢迎提问题和改动。

## 提问题

判定或手感的问题，请写清：头显型号、手柄还是徒手、坐着还是站着、哪种音符，以及结算画面最下面两行（帧率和漏键原因）。

## 改代码

1. `npm run dev`，打开 <http://localhost:8932/>。
2. 改 `site/` 里的文件，刷新就能看到。先看 [代码结构](docs/architecture.md)。
3. 跑测试：

   ```sh
   npm run test:unit    # 几秒，不需要浏览器
   npm run test:vr      # 假头显和模拟手势，约两分钟
   npm run test:page    # 完整页面，约两分钟
   ```

   只跑一个文件：`node scripts/test.mjs tests/vr/hits.test.mjs`。测试会依次运行，不要同时开几份，抢处理器会让计时的测试变得不准。

## 不收这些内容

- 商业歌曲、谱面和谱包，包括测试用的。测试需要的谱面在 `tests/helpers/fixtures.mjs` 里现场生成。
- 从游戏里提取的音效、图片、模型，以及厂商的商标。
- 来源或许可说不清的新素材。

提交的代码按 [MIT](LICENSE) 授权。
