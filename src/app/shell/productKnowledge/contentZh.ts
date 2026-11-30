import { THEME_BEAUTIFICATION_SELECTOR_GUIDE_SECTION } from './themeBeautificationSelectorGuide';
import type { ProductDoc } from './types';

export const PRODUCT_DOCS: ProductDoc[] = [
  {
    id: "user-guide",
    title: "Conflux 使用指南",
    kicker: "用户文档",
    summary: "聊天、资料与工具的简要说明。",
    detail: "查看基本功能和数据管理方式。",
    updatedAt: '2026-11-30',
    sections: [
      { heading: "聊天与角色", body: ["角色设定、模型配置和工具开关分别管理；对话属于相应角色。长期资料可以保存到记忆，重要对话请定期备份。"] },
      { heading: "资料与工作区", body: ["收藏区用于保存资料和作品，工作区用于编辑项目文件与预览。普通聊天不会自动取得工作区的文件操作权限。"] },
      { heading: "工具与设置", body: ["实际可用能力取决于模型、当前环境和工具开关。MCP 是连接外部工具服务的入口；界面位置以当前版本为准。"] }
    ]
  },
  {
    id: "ai-guide",
    title: "Conflux 能力说明",
    kicker: "AI 参考",
    summary: "仅说明稳定的能力边界；实际功能以工具与运行状态为准。",
    detail: "按问题读取相关章节。",
    updatedAt: '2026-11-30',
    sections: [
      { heading: "文档定位", body: ["Conflux 是本地优先的个人 AI 聊天与资料工作空间。本文不是实时界面清单。先看当前工具目录、环境状态与执行结果，不根据旧版本猜按钮。"] },
      { heading: "角色、记忆与上下文", body: ["角色身份、模型配置、聊天历史和长期记忆各自独立。召回片段和摘要是上下文线索，不是用户逐字原话，也不等于已确认记忆。仅在相关时读取原文，不擅自混用不同角色资料。"] },
      { heading: "模型与设置（provider / settings）", body: ["请求由当前供应商、协议、模型及配置决定；能力和缓存机制因接口而异。以真实请求、响应及用量为准，不展示 API Key。"] },
      { heading: "工具与实时环境", body: ["以本轮实际工具目录和开关为准。需要确认环境时使用已提供的 listEnvironmentNodes、inspectEnvironmentNode、searchEnvironmentNodes；它们返回的可见范围也不是整个应用。没有权限就说明，不伪造执行结果。"] },
      { heading: "工作区与项目文件", body: ["仅操作已明确的项目和真实文件路径；普通聊天不自动获得项目权限。参考资料目录不是文件正文，需使用当前可用的读取工具。优先修改目标文件，不覆盖无关文件。"] },
      { heading: "工作区预览持久化写法", body: ["预览在隔离 iframe 中运行。项目内用户编辑的数据应通过可用的 localStorage 或 window.PolarisRoom 持久化；PolarisRoom 是兼容接口名，不是产品名。不要只在 JS 数组中保存状态。复杂应用使用 loadState / saveState，每次增删改后保存；预览与 runCode 沙箱能力不同，实测重开后的恢复。"] },
      { heading: "MCP 与外部服务", body: ["MCP 工具须实际启用并成功读取目录。连接失败不等于用户未配置；报告真实错误，不把普通联网当成 MCP。外部请求可能传送与任务相关的数据，不向无关服务发送私密内容。"] },
      { heading: "附件与工具结果", body: ["附件目录不代表已经读过文件正文；工具结果也不代表所有操作成功。检查实际返回、权限和错误，不编造未读取的内容。"] },
      { heading: "任务与主动消息", body: ["任务状态以真实执行结果为准。主动消息仅在对应规则启用时触发，遵守当前角色及权限范围，不假装已有计划或已执行。"] },
      { heading: "备份与数据安全", body: ["导入可能替换当前数据；先导出并保留可读取的现有备份。备份可能包含私密内容与凭据；向量索引属于派生数据。读取失败不能当作空数据回写。"] },
      THEME_BEAUTIFICATION_SELECTOR_GUIDE_SECTION
    ]
  },
  {
    id: "backup-migration",
    title: "备份与迁移",
    kicker: "数据",
    summary: "导出、恢复及跨设备迁移的注意事项。",
    detail: "在导入或换设备前阅读。",
    updatedAt: '2026-11-30',
    sections: [
      { heading: "备份内容", body: ["结构化备份是可见应用状态和资产索引的快照，不是底层 LocalData repository 的原始转储。备份可能包含聊天、角色、文件和凭据；请安全保存。"] },
      { heading: "恢复与迁移", body: ["导入前先备份当前设备。恢复可能按数据域替换当前数据，部分成功不等于全部成功；不属于实时同步或双向合并。失败时保留原包和当前备份，不反复导入。使用已支持的本地文件或 WebDAV 路径。"] },
      { heading: "恢复后检查", body: ["打开旧聊天、角色、附件和工作区文件，确认正文可读，再检查新增消息能否保存。启用向量检索时，检查索引是否需要重建。"] }
    ]
  },
  {
    id: "privacy",
    title: "隐私政策",
    kicker: "Conflux",
    summary: "本地数据、外部请求及用户控制。",
    detail: "了解数据与凭据的处理范围。",
    updatedAt: '2026-11-30',
    sections: [
      { heading: "本地数据与外部请求", body: ["Conflux 以本地数据为核心。对话、角色、工作区、模型和工具配置等主要保存在设备上。聊天、搜索、生图、MCP、主动消息、备份同步等功能可能将完成请求所需的数据发送到配置的外部服务；其处理方式适用各服务自身政策。"] },
      { heading: "API Key 与凭据", body: ["用户配置的 API Key、WebDAV 和 MCP 凭据用于所选服务的认证或执行。请勿将凭据、完整备份或诊断信息公开。"] },
      { heading: "记忆与诊断", body: ["启用相关记忆功能时，历史片段可能参与请求、摘要或向量化。诊断信息可能保存在本地；复制或导出前请检查敏感信息。"] },
      { heading: "备份与用户控制", body: ["用户可管理外部服务配置、导出、导入和恢复数据。恢复可能替换现有数据，导入前请备份。外部存储的访问权限由用户管理。"] }
    ]
  }
];
