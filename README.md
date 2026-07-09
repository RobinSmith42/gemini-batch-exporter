# Gemini Batch Exporter
用于批量导出 Gemini 的 chrome 插件

这个仓库主要参考了 [Louisjo/gemini-chat-exporter](https://github.com/Louisjo/gemini-chat-exporter)，但这个插件因为 gemini 页面更新已经无法使用
## 特性
1. 稳定、批量导出
2. 支持导出 Json 和 Markdown 格式
3. 稳定的断点传输
仅支持导出文本
### 尚不支持
❌️ 图像等其他文件

## 安装

1. 下载扩展程序：

 - 克隆此代码仓库或下载 ZIP 压缩包

2. 在 Chrome 中加载：

 - 打开 Chrome 浏览器并前往 chrome://extensions/

 - 点击“加载已解压的扩展程序”（Load unpacked）

 - 选择 gemini-batch-exporter 文件夹

3. 固定扩展程序：

- 点击 Chrome 工具栏中的拼图图标（扩展程序图标）

- 找到“gemini-batch-exporter”并点击图钉图标以固定

## 使用

1. 进入 [gemini.google.com](https://gemini.google.com) 首页

2. 打开插件 
3. 选择导出格式
4. 加载所有会话标题（侧边栏会开始滚动，如果会话较多可能需要等待若干分钟）
![alt text](readme_img/image.png)
5. 加载完成后，点击开始/继续导出，会话记录会被导出至chrome 的下载页面
![alt text](readme_img/image-1.png)

## 浏览器支持
仅在 chrome 测试，理论上适用于 chrome 内核浏览器

## 可能遇到的问题
1. 中途断开或者关闭网页，再次点击开始/继续导出即可
2. 某些页面可能隐藏也侧边栏，导致流程无法继续，刷新页面，重新点击开始/继续导出即可
3. 可能和原插件一样，Gemini 页面接口更新导致无法使用
