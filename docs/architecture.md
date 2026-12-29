# 代码结构

没有构建和框架，全部是原生 ES modules。入口是 `site/index.html` → `gallery.mjs`。

```
输入                    判定                     画面和声音
room.mjs（手柄、徒手） ┐                       ┌ field.mjs、disc.mjs（圆屏）
wall.mjs（贴墙）       ┼→ panel.mjs → play.mjs ┼ feel.mjs（设置和音效）
play.mjs（键盘、触屏） ┘ 触点变成区   打一局    └ scene.mjs、cabinet.mjs（3D 场景）
                                       ↓
                                 live-judge.mjs（判定规则）

谱面 import.mjs → field.mjs（音符、画法、预览的自动打满）
                → chart.mjs（曲名、难度、变速、时长）
```

| 文件 | 负责什么 |
|---|---|
| `gallery.mjs` | 页面界面、选歌、导入、谱面预览、进出 VR |
| `scene.mjs` | 场景、相机、每帧的绘制 |
| `cabinet.mjs` | 双人机台的外形、盘面坐标，换 1P / 2P |
| `room.mjs` | VR 里的站位、手和手柄变成触点、面板操作 |
| `panel.mjs` | 触点落在哪些触摸区和按键 |
| `play.mjs` | 打一局：时钟、判定、计分、暂停、校正，以及圆屏画面 |
| `chart.mjs`、`field.mjs` | 两套谱面解析：前者读曲目信息、变速和时长，后者给判定内核。都先经过 `cleanSource` |
| `live-judge.mjs` | 判定。时间窗口在 `dx-rules.mjs`、`touch-window.mjs`，星星走区在 `slide-rules.mjs`，相邻 Touch 分组在 `touch.mjs` |
| `wall.mjs` | 贴墙：找墙、定位、徒手输入和面板；`wall-learning.mjs` 只试算，不改判定 |
| `passthrough.mjs` | 游戏厅、暗透视、全透视 |
| `scores.mjs`、`board.mjs` | 个人成绩，以及贴墙时看成绩的面板 |
| `bga.mjs` | 背景视频 |
| `edition.mjs` | 这个版本的名字和存储前缀。做自己的版本先改这里 |
| `pace.mjs` | 帧率跟不上时一档一档退 |
| `haptics.mjs` | 手柄震动：Quest 和其他头显的接口、力度下限 |
| `plain.mjs`、`bake.mjs` | 进 VR 时换便宜材质、合并零件 |
| `vendor/maiengine.mjs` | 打包好的判定内核，见 [tools/engine-bundle](../tools/engine-bundle/README.md) |

## 几个容易踩的坑

- **不要给模块加 `modulepreload`**：它会抢在 importmap 前面，第二次打开时整页白屏。
- **Worker 不认 importmap**：`song.mjs` 的依赖里不能出现 `three`。
- **改滑动判定时**，`tests/vr/slide` 和 `tests/vr/graze` 要一起看：放宽了不容易断，但会蹭到路过的星星。内核本来就允许跳过两个区，不要再补。
- **手没有实体表面挡着**：往回收 3 厘米就算抬手，否则伸进屏幕后连打不算。见 `room.mjs` 开头的常量。
