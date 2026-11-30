import type { ProductDocId, ProductDocTranslation } from './types';

export const EN_PRODUCT_DOC_TRANSLATIONS: Partial<Record<ProductDocId, ProductDocTranslation>> = {
  "user-guide": {
    title: "Conflux User Guide",
    kicker: "User guide",
    summary: "A short guide to chats, materials and tools.",
    detail: "Core features and data management.",
    sections: [
      { heading: "Chats and characters", body: ["Character identity, provider configuration and tool switches are managed separately. Conversations belong to their character. Save important material to memory and back up important chats."] },
      { heading: "Materials and workspaces", body: ["The collection holds materials and creations; workspaces are for editing and previewing project files. Ordinary chats do not automatically obtain workspace file access."] },
      { heading: "Tools and settings", body: ["Available capabilities depend on the model, current environment and enabled tools. MCP connects external tool services. Refer to the current app for actual navigation."] }
    ]
  },
  "ai-guide": {
    title: "Conflux Capability Guide",
    kicker: "AI reference",
    summary: "Stable capability boundaries; use actual tools and runtime state for current facts.",
    detail: "Read relevant chapters on demand.",
    sections: [
      { heading: "Document purpose", body: ["Conflux is a local-first personal AI chat and materials workspace. This is not a live UI inventory. Use current tool definitions, environment state and execution results; do not guess buttons from old versions."] },
      { heading: "Characters, memory and context", body: ["Character identity, provider configuration, chat history and long-term memory are separate. Recall excerpts and summaries are context clues, not verbatim user statements or confirmed memories. Read originals when relevant and respect character ownership."] },
      { heading: "Models and settings (provider / settings)", body: ["Requests depend on the configured provider, protocol and model. Capabilities and caching vary. Use actual requests, responses and usage reports; do not expose API keys."] },
      { heading: "Tools and live environment", body: ["Use only the current enabled tool catalog. When available, listEnvironmentNodes, inspectEnvironmentNode and searchEnvironmentNodes describe the visible environment, not the entire app. Report missing access and real errors."] },
      { heading: "Workspaces and project files", body: ["Use the explicitly selected project and real file paths. Ordinary chats do not automatically gain workspace access. A reference directory is not the full text; read through available tools. Modify the target without overwriting unrelated files."] },
      { heading: "How to persist workspace preview state", body: ["Previews run in an isolated iframe. Persist user-edited project state through available localStorage or window.PolarisRoom; PolarisRoom is the compatibility API name. Do not keep state only in JS arrays. Use loadState / saveState for complex apps and save after changes; preview and runCode sandbox capabilities differ. Verify reopening."] },
      { heading: "MCP and external services", body: ["MCP tools must be enabled and their catalog successfully loaded. A failed connection does not imply no configuration. Report actual errors and distinguish ordinary web access from MCP. Send only task-relevant data to external services."] },
      { heading: "Attachments and tool results", body: ["A file listing does not mean the body was read; a tool response does not mean every operation succeeded. Inspect actual results, access and errors."] },
      { heading: "Tasks and proactive messages", body: ["Task status follows actual execution. Proactive messages run only under enabled rules and within the current character and permissions. Do not claim unscheduled or unexecuted actions."] },
      { heading: "Backups and data safety", body: ["Imports may replace existing data. Export and retain a readable backup first. Backups may contain private material and credentials; vector indexes are derived data. Never write back empty data after a failed read."] },
      { heading: "Theme beautification selectors", body: ["Use actual surfaces or DOM inspection from the current theme tools instead of guessing from historical selector lists. Theme CSS changes the UI, including avatar frames, not uploaded image pixels. Preserve layout, scrolling, interaction and character data."] }
    ]
  },
  "backup-migration": {
    title: "Backup and Migration",
    kicker: "Data",
    summary: "Notes on export, restore and device migration.",
    detail: "Read before importing or changing devices.",
    sections: [
      { heading: "What a backup contains", body: ["A structured backup is a snapshot of visible app state and asset indexes, not a raw LocalData repository dump. It may include chats, characters, files and credentials; store it securely."] },
      { heading: "Restore and migration", body: ["Export current data before importing. Restore may replace data by domain; partial success is not full success. It is not live sync or a two-way merge. Preserve the original package and backup on failure. Use supported local files or WebDAV paths."] },
      { heading: "Checks after restore", body: ["Open old chats, characters, attachments and workspace files; confirm their contents are readable and new messages persist. Check whether vector indexes need rebuilding if enabled."] }
    ]
  },
  "privacy": {
    title: "Privacy Policy",
    kicker: "Conflux",
    summary: "Local data, external requests and user control.",
    detail: "How data and credentials are handled.",
    sections: [
      { heading: "Local data and external requests", body: ["Conflux is local-first. Chats, characters, workspaces, model and tool configuration are primarily stored on the device. Chat, web search, image generation, MCP, proactive messages and backup sync may send required data to configured external services, subject to their own policies."] },
      { heading: "API keys and credentials", body: ["Configured API keys, WebDAV and MCP credentials authenticate or execute selected services. Do not disclose credentials, full backups or diagnostic information."] },
      { heading: "Memory and diagnostics", body: ["When related memory features are enabled, historical excerpts may be used in requests, summarization or embeddings. Diagnostics may be stored locally; review sensitive information before copying or exporting."] },
      { heading: "Backups and user control", body: ["Users can manage external service configuration, export, import and restore data. Restore may replace existing data; back up first. Users manage access to external storage."] }
    ]
  }
};
