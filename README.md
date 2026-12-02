# Polaris theme engine — independent extraction

从 Conflux 的清理前版本提取的 Polaris 参数化 CSS 生成器。算法、选择器目录和原有测试保留；不包含聊天客户端、模型调用、个人数据、原创皮肤或 API 配置。运行生成器不需要 API 密钥，也不消耗模型 Token。

## 使用

Node.js 24：

```bash
npm install
npm run typecheck
npm test
npm run --silent generate -- 210 3 0 -3 1 > theme.css
```

五个参数依次为色相、色彩丰富度、情绪张力、材质倾向、随机种子。`src/index.ts` 提供整体生成、预览、局部调整和 CSS 序列化接口。

输出 CSS 仍使用 Polaris 的选择器；移植到其他界面需要适配选择器，不是通用即插即用皮肤。此分支是源码提取，不是新开发的可视化产品。

## 来源与许可

源自 [Aevella/polaris-local-first](https://github.com/Aevella/polaris-local-first)，提取自 [Conflux 清理前提交 f1279d3](https://github.com/yorixiro/conflux/commit/f1279d31f67f9b2ae24d4622d1ea63acee533386)。保留原有 AGPL-3.0-only 许可证及源码归属。此次修改仅为独立运行所需的类型、序列化接口和命令行入口。

独立迁移时只导出本分支的当前文件树（例如 git archive），在新目录重新 git init。不要直接推送此分支的全部祖先历史，因为它仍继承 Conflux 原仓库历史。
