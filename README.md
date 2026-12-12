# Blender Visual

**Orthographic design review for Blender in Codex.** Inspect a model from three fixed views, select components, annotate details and share a versioned reference with your agent. Windows first. [MIT](LICENSE).

在 Codex 里查看 Blender 正交三视图。顶视、正视和右视共用场景几何，各自独立缩放。用紧凑场景树、点选、框选和编号批注说明要改的位置。审阅操作不会切换 Blender 编辑模式或修改工程。

[下载 Windows 发布包](https://github.com/HSqure/blender-visual-codex-plugin/releases/latest) · [测试说明](TESTING.md) · [English quick start](#english-quick-start)

## Windows 安装

1. 准备 [Codex CLI](https://developers.openai.com/codex/cli/)、[uv](https://docs.astral.sh/uv/getting-started/installation/) 和 Python 3.11 或以上版本。请在 Blender 桌面版中单独安装 [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) 官方 Add-on，打开场景并连接到 `127.0.0.1:9876`。如果已连接，可直接沿用。
2. 从 Releases 下载 **blender-visual-codex-plugin-1.0.0-windows.zip**，解压到长期保留的目录。此包包含预构建渲染器。若选择 GitHub 自动生成的源码包或 Git 克隆，另需 Node.js 22 和 npm。
3. 在包含 `install.ps1` 的目录打开 PowerShell，运行以下命令。首次安装需要联网下载依赖。

```powershell
.\install.ps1
codex mcp list
```

4. 重启 Codex，在新对话中选择 **Blender Visual**，输入「打开 Blender 三视图」或「只查看集合 Assembly」。将 Assembly 换成实际集合名。如果宿主没有打开交互面板，双击 `review.cmd` 进入本地浏览器。关闭对应终端即可停止本地服务。

安装器注册本地市场 `blender-visual-local`，在插件配置里生成绝对路径。移动目录后请卸载并在新目录重新安装。此插件可与原版编辑插件并存。

## 操作

| 操作 | 方法 |
| --- | --- |
| 选取 | 单击对象或列表行，拖框批量选择可见对象。视口中 Shift 加选，Ctrl 减选 |
| 定位细小零件 | 搜索并选中，再按 F 或小键盘句点定位到当前视口 |
| 导航 | 滚轮围绕光标缩放，右键拖动平移。点百分比复位，右上角放大单个视口 |
| 可见性 | 眼睛仅影响查看器。隔离选中只显示目标，高亮选中保留灰色周边，全部恢复场景范围 |
| 设计反馈 | 使用框注或标点，填写设计意图。点附加到对话，或复制审阅引用后粘贴给 Codex |
| 更新 | 手动修改 Blender 后点刷新。Agent 可再次调用 `open_review` 通知已打开页面刷新 |

## MCP 接口

- `open_review(scopes=[], mode="isolate")` 读取当前可见几何。范围可用 `collection:Assembly`、`object:Panel`、`parent:Frame`，多项取并集。模式 `context` 对应「高亮选中」。
- `read_review(reference)` 回读三视图、局部图、编号、对象和中心像素世界坐标。仅在 `current=true` 时使用坐标。中心未命中则为空。截图版本变化后请重新标记。
- 其余工具供界面调用。宿主不支持 MCP Apps 时还可运行 `.venv\Scripts\python.exe fallback.py` 获取三视图路径，或在命令末尾追加 24 位审阅编号。

## 数据与限制

- 使用原版 Add-on 的脚本接口执行本项目随附的固定采集脚本。仅连接可信的本机 Blender，勿将原版脚本端口暴露到公网。此插件不提供任意代码执行工具。
- 实时显示需要 WebGL 2。Three.js 按需读取求值后的几何，缓存重复组件。初次快照仍遍历场景，单个超大网格未分块。无法使用 WebGL 时回退到图像预览。
- **实时视口和导出精度不同。** 保存的三视图与批注命中基于 768 × 768 快照。标注极小组件前请先隔离该组件扩大取景占比。当前主要支持对象模式下可转换为有面网格的对象。未展开所有实例类型。
- 工程路径、对象名、图片、批注等引用信息存入当前用户的 `~/.cache/blender-visual/9876/`。保存新引用时清理超过七天的引用 JSON。引用仅在同一用户和端口下有效。MCP 调用或附加操作会把相应内容提供给宿主。不要分享带令牌的本地查看器网址。
- 本项目独立开发，与 Blender Foundation、OpenAI 和 MCP for Blender 项目均无隶属关系。原版 Blender Add-on 另行安装，遵循其自身许可。Three.js 许可见 [第三方声明](THIRD_PARTY_NOTICES.md)。

## 卸载

```powershell
codex plugin remove blender-visual@blender-visual-local
codex plugin marketplace remove blender-visual-local
```

## English quick start

Install Codex CLI, uv, Python 3.11+ and the separate [MCP for Blender add-on](https://github.com/ahujasid/mcp-for-blender). Connect the add-on on localhost port 9876. Extract the [Windows release](https://github.com/HSqure/blender-visual-codex-plugin/releases/latest) to a permanent folder and run `.\install.ps1` there. Building from source also requires Node.js 22 with npm. Restart Codex, select Blender Visual in a new chat and ask it to open the Blender review. Run `review.cmd` for the local browser fallback. The interface is in Chinese. Use F to frame a selection. Isolate small parts before exporting annotations because saved references use fixed-resolution snapshots.
