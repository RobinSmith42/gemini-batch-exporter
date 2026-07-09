# Gemini Chat Exporter

一个功能强大的 Chrome Extension，用于导出所有 Gemini 聊天记录，支持断点续传和手动管理导出状态。

## ✨ 核心功能

### 📋 会话导出状态管理
- 分两个列表显示：已导出会话、未导出会话
- 手动选择会话并批量标记导出状态
- 支持全选/取消全选
- 实时显示选择数量

### 🤖 自动化批量导出
- 一键自动导出所有未导出的会话
- 支持断点续传 - 页面刷新后可继续未完成的导出
- 自动跳过已标记的会话
- 每个会话保存为独立的 Markdown 文件
- 文件自动保存到 `Downloads/gemini-export/` 子文件夹

### 💾 断点续传
- 自动保存导出进度到浏览器 storage
- 支持手动暂停和继续
- 页面崩溃或刷新后可继续导出
- 清除记录功能可重新开始

## 🚀 安装方法

1. 下载本文件夹（`gemini-scroll-extension`）
2. 打开 Chrome 浏览器
3. 进入扩展管理页面：`chrome://extensions/`
4. 开启"开发者模式"（右上角）
5. 点击"加载已解压的扩展程序"
6. 选择 `gemini-scroll-extension` 文件夹

## 📖 使用方法

### 基本流程

1. **打开 Gemini 页面**：https://gemini.google.com/app
2. **点击扩展图标**，打开插件窗口
3. **点击"加载会话列表"**，获取所有会话并分类显示
4. **手动标记已导出的会话**（如果之前已导出部分会话）
5. **点击"开始/继续导出"**，自动导出所有未导出的会话

### 手动标记流程

如果您已经导出了部分会话（例如前56个）：

1. 点击"🔄 加载会话列表"
2. 在"未导出会话"列表中勾选已导出的会话
3. 点击"✅ 批量标记为已导出"
4. 点击"🚀 开始/继续导出"，自动从下一个未导出的会话开始

### 断点续传

- 导出过程中点击"⏸ 暂停导出"可暂停
- 刷新页面后，点击"🚀 开始/继续导出"继续未完成的导出
- 点击"🗑 清除已导出记录"可重置所有进度

## 📁 文件保存

- **保存位置**：`Downloads/gemini-export/`
- **文件格式**：Markdown (.md)
- **文件名**：`{会话标题}-{日期}.md`

每个文件包含：
- 会话标题和 URL
- 导出时间和消息数量
- 完整的对话记录（用户消息 + Gemini 回复）

## 🔧 技术特点

- **Manifest V3**：使用最新的 Chrome Extension 标准
- **自动滚动加载**：通过滚动加载完整对话历史
- **消息去重**：自动过滤重复的连续消息
- **存储优化**：使用 chrome.storage.local 保存进度
- **下载 API**：使用 chrome.downloads 自动保存文件

## 📋 文件结构

```
gemini-scroll-extension/
├── manifest.json       # Extension 配置文件
├── content.js          # 内容脚本（核心导出逻辑）
├── popup.html          # Popup UI界面
├── popup.js            # Popup UI逻辑
├── styles.css          # UI样式
└── README.md           # 说明文档
```

## 🐛 故障排除

**问题：点击按钮没有反应**
- 确保当前页面是 gemini.google.com
- 刷新 Gemini 页面后重试
- 检查浏览器控制台（F12）查看错误信息

**问题：下载失败**
- 检查浏览器是否阻止了下载
- 确保 Downloads 文件夹可写
- 查看控制台的错误日志

**问题：会话列表加载不完整**
- 点击"清除已导出记录"重置进度
- 刷新 Gemini 页面后重新加载

## 📊 数据说明

### 存储的数据

插件使用 `chrome.storage.local` 存储以下数据：

- `geminiExportRecords`：已导出的会话记录数组
- `geminiExportPaused`：是否暂停导出
- `geminiLastExportTime`：最后导出时间

### 导出记录格式

```javascript
{
  url: 'https://gemini.google.com/app/xxx',
  title: '会话标题',
  messageCount: 20,      // 消息数量
  exportTime: '2026-07-08T10:30:00Z',
  manuallyMarked: true   // 是否手动标记
}
```

## 📝 更新日志

### v1.0.0 (2026-07-08)
- ✅ 正式发布版本
- ✅ 会话导出状态管理功能
- ✅ 批量标记已导出/未导出
- ✅ 自动化批量导出
- ✅ 断点续传支持
- ✅ 文件保存到子文件夹

## 📄 许可证

MIT License

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！