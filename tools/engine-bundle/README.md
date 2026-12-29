# 重新打包判定内核

`site/vendor/maiengine.mjs` 是把 [wmai](https://github.com/AdingApkgg/wm)（MIT）的盘面渲染器和判定内核打成的一个文件。平时不用动它；只有想跟进上游、或者要多导出几个函数时才需要重新打包。

## 步骤

在这个目录里：

```sh
git clone https://github.com/AdingApkgg/wm upstream
git -C upstream checkout b71c7229175cd46a65a09bb3a7af10e6116463c0
npm ci
npm run check   # 核对：打出来的和仓库里的逐字节相同
npm run build   # 写到 site/vendor/maiengine.mjs
```

`upstream/` 不进仓库。上游源码放在别处时，用环境变量 `WM_DIR` 指过去。

仓库里现有的文件（153,586 字节）就是用上面这个提交、`esbuild` 0.28.2 和 `ts-pattern` 5.9.2 打出来的，2026-12-24 核对过逐字节相同。上游只需要源码，不用安装它自己的依赖。

## 改了上游什么

只有一处：上游的 `MainRenderer.ts` 用 `{ alpha: false }` 建立画布，盘面背后总是不透明的。这里换成 `{ alpha: true }`，圆屏以外的四角才会是透明的。补丁在 `build.mjs` 里，打包时替换，不改 `upstream/` 里的文件；上游哪天改了那一行，打包会直接报错。

## 换上游版本

1. 在 `upstream/` 里切到新的提交，运行 `npm run build`。
2. 把新的提交号写进 `build.mjs` 的 `COMMIT` 和本文件。
3. 回到仓库根目录运行 `npm test`。
4. 核对 `site/vendor/LICENSE-maiengine.txt` 里的版权说明是否仍然完整。

`entry.ts` 列出了打包进来的全部入口，网站要用新的函数就加在那里。
