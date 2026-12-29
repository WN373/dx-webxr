// 这个版本自己的名字。浏览器里存的东西都以 id 开头，不同版本互不影响。
// 想在这个播放器上做自己的版本，先改这里；其他模块不写死名字，方便两边同步。
export const NAME='dx-webxr',ID='dx-webxr';
export const slot=name=>ID+'-'+name;
