# Theme Coordinate Engine

从 Conflux 中抽离的 Polaris 参数化 CSS 生成器源码。保留原来的色彩、渐变、材质、纹理和区域生成算法及相关测试，不依赖聊天请求、模型 API 或客户端数据。

## 运行

```sh
npm install
npm run build
npm test
```

```js
const { buildThemeCoordinateGlobalTheme, serializeThemeCoordinateGeneratedPatch } = require('./dist');
const result = buildThemeCoordinateGlobalTheme({ targets: 'all', hue: 260, hueCount: 2, emotion: 0, meaning: -2 });
console.log(serializeThemeCoordinateGeneratedPatch(result.generatedPatch));
```

生成的 CSS 仍使用原 Polaris 的选择器约定，适配其他网站时需要调整选择器。此快照提供生成库，不包含独立可视化编辑器。尚未运行独立构建和测试。

## 来源及许可

来源：[Aevella/polaris-local-first](https://github.com/Aevella/polaris-local-first)，经 Conflux 修改。抽取自 [Conflux f1279d3](https://github.com/yorixiro/conflux/commit/f1279d31f67f9b2ae24d4622d1ea63acee533386)。保留 AGPL-3.0-only 许可证及源文件中的原有声明；新增内容为抽离入口、最小类型定义、构建配置与说明。

此分支仅用于源码交接。新建独立仓库时使用 git archive 导出当前树，再 git init，避免把 Conflux 的完整历史带入新仓库。
