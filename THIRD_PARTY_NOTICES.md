# 第三方代码与素材来源

本项目自写的代码用 [MIT](LICENSE)。`site/vendor/` 里是第三方代码，各自的许可全文就放在旁边。

| 项目 | 版本 | 许可 | 用途 | 许可全文 |
|---|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js) | 0.182.0 | MIT | 3D 画面和 WebXR | `site/vendor/LICENSE-three.txt` |
| [fflate](https://github.com/101arrowz/fflate) | 0.8.2 | MIT | 解压谱包 | `site/vendor/LICENSE-fflate.txt` |
| [wmai](https://github.com/AdingApkgg/wm) | `b71c722` | MIT | 判定内核 | `site/vendor/LICENSE-maiengine.txt` |
| [maimai-chart-engine](https://github.com/Lxns-Network/maimai-prober-frontend) | 随 wmai | MIT | 音符和星星的画法 | 同上 |
| [maimai-prober-frontend](https://github.com/Lxns-Network/maimai-prober-frontend) 的音效 | `c51d089` | MIT | 判定音和正解音 | `site/vendor/lxns-sounds/LICENSE` |
| [simai_flutter](https://github.com/Project-Fukakai/simai_flutter) | 只用规则 | MIT | 判定窗口和感应区几何 | 同上 |
| [ts-pattern](https://github.com/gvergnaud/ts-pattern) | 5.9.2 | MIT | 随画法引擎打包 | 同上 |

开发时才用、不随网站发布：[playwright-core](https://github.com/microsoft/playwright)、[iwer](https://github.com/meta-quest/immersive-web-emulation-runtime)。

## 素材

仓库里没有歌曲、模型文件或字体文件。以下内容都由代码现场生成，随代码用 MIT：

- 机台和场景（`site/cabinet.mjs`、`site/scene.mjs`）：外形和尺寸参考公开的实机照片，用代码重画，不含官方标识和贴图
- 曲目《霓虹节拍》（`site/song.mjs`）、校正用的小曲（`site/calib.mjs`）
- 触碰声（`site/feel.mjs`）

`docs/images/preview.webp` 是功能演示，画面里的曲目和谱面版权归原权利人所有，不随本仓库的许可授权。

## 已知的来源说明

- 判定音和正解音（`site/vendor/lxns-sounds/*.wav`）原样取自上面的上游仓库，按它的 MIT 许可使用。上游没有说明录音最初的来源，我们也没有确认。如果你是权利人并认为不妥，请开 issue，核实后会替换。
- 判定的时间窗口参考 [MaiMuriDX 的公开研究](https://github.com/Minepig/MaiMuriDX/blob/master/docs/开发笔记.md)，代码是自己写的。
- 星星箭头的坐标表来自上游 maimai-chart-engine。它的[提交记录](https://github.com/Lxns-Network/maimai-prober-frontend/commit/0c11630dab238c4757131821e20f566f9806303a)提到早期版本用过真机数据生成，后来又逐形状重算过。这里按上游的 MIT 许可使用。

## 商标

这是非官方的爱好者项目，与 SEGA、华立等公司无关，也未获得它们的授权或认可。maimai、舞萌 DX 等名称和商标归各自权利人所有，文中只用来说明兼容性和依赖来源。
