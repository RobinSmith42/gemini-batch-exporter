# Gemini Scroll Tester Extension

这是一个用于测试 Gemini 页面滚动方法并导出聊天标题的 Chrome Extension。

## 功能

- 测试 Sidebar（侧边栏）的多种滚动方法
- 测试 Chat 窗口的多种滚动方法
- 显示滚动容器的详细信息
- 检测页面上所有可滚动的元素
- **获取所有聊天标题并保存到本地文件**

## 安装方法

1. 打开 Chrome 浏览器
2. 进入扩展管理页面：`chrome://extensions/`
3. 开启"开发者模式"（右上角）
4. 点击"加载已解压的扩展程序"
5. 选择 `gemini-scroll-extension` 目录

## 使用方法

1. 打开 Gemini 页面：https://gemini.google.com/app
2. 点击浏览器工具栏中的扩展图标
3. 在弹出的窗口中点击各个测试按钮
4. 观察页面滚动效果
5. 查看结果反馈（✅ 成功 / ❌ 失败）

## 测试的滚动方法

### Sidebar 滚动方法
1. **scrollTop** - 直接设置 scrollTop 属性（向下/向上） ✅ 已确认有效
2. **scrollIntoView** - 使用 scrollIntoView API
3. **wheel event** - 模拟滚轮事件
4. **keyboard** - 模拟键盘按键（End/Home）
5. **scrollTo** - 使用 scrollTo 方法

### Chat 窗口滚动方法
1. **scrollTop** - 直接设置 scrollTop 属性（向下/向上） ✅ 已确认有效
2. **scrollIntoView** - 滚动到底部/顶部元素
3. **wheel event** - 模拟滚轮事件
4. **keyboard** - 模拟键盘按键（End/Home）
5. **scrollBy** - 使用 scrollBy 方法
6. **smooth scroll** - 使用 requestAnimationFrame 实现平滑滚动

## 获取聊天标题功能

### 使用步骤
1. 点击 "📋 获取所有聊天标题" 按钮
2. 扩展会自动滚动侧边栏加载所有聊天
3. 提取所有聊天的真实标题（不是网页 ID）
4. 在结果区域显示标题列表
5. 点击 "💾 保存到本地文件" 按钮
6. 标题将保存为 TXT 格式文件（例如：`gemini-chat-titles-2024-01-15.txt`）

### 保存格式
```
Gemini Chat Titles Export
导出时间: 2024-01-15 10:30:00
总数: 50 个聊天

============================================================

1. 关于机器学习的讨论
   URL: https://gemini.google.com/app/xxx

2. Python 编程问题
   URL: https://gemini.google.com/app/yyy

...
```

## 查看详细信息

- 点击"显示容器信息"按钮查看当前滚动容器的详细信息
- 点击"检测所有滚动容器"按钮查看页面上所有可滚动的元素

## 调试

打开 Chrome DevTools (F12)，在 Console 中查看详细的执行日志。

## 文件结构

```
gemini-scroll-extension/
├── manifest.json       # Extension 配置文件
├── content.js          # 内容脚本（核心滚动逻辑）
├── popup.html          # Popup UI界面
├── popup.js            # Popup UI逻辑
├── styles.css          # UI样式
└── README.md           # 说明文档
```

## 更新日志

### v1.0.1
- ✅ 新增：获取所有聊天标题功能
- ✅ 新增：保存标题到本地 TXT 文件
- ✅ 改进：使用 scrollTop 方法滚动侧边栏加载所有聊天
- ✅ 改进：提取真实的 Gemini 标题（不是网页 ID）

### v1.0.0
- 初始版本
- 测试 13 种滚动方法
- 确认 scrollTop 方法有效