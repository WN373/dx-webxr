# 在头显里调试本机的版本

WebXR 只在 HTTPS 或 `localhost` 上可用，所以要用数据线把头显的 `localhost` 转到电脑上。

1. 在头显上打开开发者模式和 USB 调试，接上数据线，在头显里点同意。
2. 电脑上装好 [adb](https://developer.android.com/tools/adb)，确认能看到设备：

   ```sh
   adb devices
   ```

3. 启动网站，转发端口：

   ```sh
   npm run dev
   adb reverse tcp:8932 tcp:8932
   ```

4. 在头显的浏览器里打开 `http://localhost:8932/`，点“进入 VR”。
5. 想看控制台，在电脑的 Chrome 里打开 `chrome://inspect/#devices`。

每次重新插线后，都要再运行一次 `adb reverse`。

## 发布前在真机上看一遍

模拟测试看不出下面这些：

- 打一首高密度的谱，看结算最下面的帧率和漏键原因。
- 手柄和徒手各试一次连打和划星星。
- 坐着、站着各进一次，看机台位置。
- 按键和屏幕的震动分不分得清。
- 透视能不能正常进出，三种背景能不能切换。
- 贴墙：扫描定位和手动定位各试一次，看盘面稳不稳、连打漏不漏。
