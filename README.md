# Blender Visual for Codex

**简体中文** · [English](README.en.md) · [下载 Windows 预构建包](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip) · [版本与校验值](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.1.0)

## 1.2 开发版 · Blender 和 Plasticity

上方下载链接对应已发布的 1.1.0。使用本页描述的四视口版本，请从当前源码目录运行 `.\install.ps1` 并重启 Codex。需要 Node.js 22、npm、uv、Python 3.11+ 和 Codex CLI。两个建模软件可以单独使用。

- **Blender** 沿用下文的 Add-on。输入「打开 Blender 四视图」。
- **Plasticity** 使用 [PlasticityMCP](https://github.com/ozymandi/PlasticityMCP) 的原生连接，实测 26.1.3。在 Codex 的 `config.toml` 中配置 `[mcp_servers.plasticity]`，`command` 指向 Node.js，`args` 的第一项是已编译的 `mcp-server/dist/index.js` 绝对路径，使用 `--catalog=full`。通过上游 `native_launch` 启动并用 `native_connect` 确认连接。保持一个目标窗口打开，输入「打开 Plasticity 四视图」。也可以运行 `.venv\Scripts\python.exe viewer.py --source plasticity`。查看器只连接已有实例。
- **布局** 顶视、轴测、正视、右视共用右侧列表。拖动分隔条改变宽度。双击组件让四个视口各自聚焦。鼠标移入视口后按 F 或滚轮只操作该视口。
- **投影** 右下角切换正交和透视。实体模式共用 Three.js 渲染和拾取。透视用于观察，切回正交后添加框注和标点。检查图和审阅引用始终使用正交投影。
- **工程线稿** Plasticity 在右下角另有实体与工程线稿开关。线稿使用原生 SVG，支持隐藏线，限 Solid。实体模式读取 Solid 和 Sheet 的毫米三角网格，去掉共面三角形的对角线。边线来自离散网格，无法等同于所有原生 CAD 拓扑。每个实体单独导出到临时目录，大装配首次读取可能较慢。生成快照需要 OpenGL 3.3。
- **更新** 查看器每 3 秒检查信号，页面隐藏时暂停。Plasticity 还检查历史和实体摘要，忙碌时等待。摘要相同的几何变化可以手动刷新。断开时保留上次画面。自动更新保留范围、隐藏、选中、场景树、平移、缩放和当前视口。过期批注的文字保留在本页历史里，重新标注后才能提交新坐标。

![Plasticity 实体模式实测，右侧组件列表和右下角投影、工程线稿开关](docs/plasticity-zh.png)

### Agent 什么时候调用哪个工具

| 意图 | 工具 | 是否打开界面 |
| --- | --- | --- |
| 用户明确要求打开 | `open_review` | 仅首次打开 |
| Agent 自检 | `inspect_review` | 否，返回四张 PNG 和场景信息 |
| 完成一批修改或用户要求刷新 | `refresh_review` | 否，只写刷新信号 |
| 读取旧批注 | `read_review` | 否，先确认 `current=true` |

默认来源是 `blender`。Plasticity 使用 `source="plasticity"`，可用 `body_ids=[1, 2]` 指定检查对象。刷新仅传来源，由各页面自行保留范围。检查和刷新均不会启动浏览器。

## Blender 安装与操作（截图来自 1.1.0）

在 Blender 里打开场景，在三视图里框出细节，再让 Codex 对着同一个零件、同一处标记回答问题。默认只读，查看和批注不会改动 Blender 工程。

![实测截图，正视图放大到 448%，其余两视图保留整体位置](docs/review-zh.png)

*Windows 实测，Blender 5.2.5 连接本地查看器。选中 `CP.Ear-1` 并点击「高亮选中」，三个视口同步高亮，只有正视图放大。*

## 先弄清两个插件怎么配合

| 安装位置 | 要装什么 | 用途 |
| --- | --- | --- |
| Blender | [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) 的 [addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py) | 在本机提供场景读取接口 |
| Codex | [Blender Visual 预构建包](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip) | 读取场景，显示三视图，把选中对象和编号批注交给 Codex |

**只想查看和批注，装好这两项就够了。** 已经使用 MCP for Blender 的用户可以直接复用正在运行的连接。若还要让 Codex 修改模型，按[上游说明](https://github.com/ahujasid/mcp-for-blender#quickstart)另外配置编辑工具。建议先让 Codex 说明计划，确认后再改。

## 1. 在 Blender 里启动连接

1. [下载实测版本的 addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py)。如果浏览器显示源码，按 `Ctrl+S` 保存为 `addon.py`，检查扩展名没有变成 `.txt`。也可以从[上游文件页](https://github.com/ahujasid/mcp-for-blender/blob/7bb410676253997ff174edc08a460f7e49baeeea/addon.py)点 **Download raw file**。
2. 打开 Blender 的 **编辑 → 偏好设置 → 插件**，点击右上角下拉菜单，选 **从磁盘安装（Install from Disk）**。选择刚才保存的 `addon.py`，搜索并启用 **MCP for Blender**。
3. 打开工程，或先用默认立方体试一下。在 3D 视口按 `N` 展开侧栏，找到 **MCP for Blender**。如果显示 **Not connected**，点 **Connect to MCP server**。看到 **Connected on 127.0.0.1:9876** 即可。保持 Blender 打开。

这个端口可以执行脚本，请只允许本机访问。上游是独立的第三方项目，使用其自身许可。我们的 ZIP 不包含上游插件。

## 2. 安装 Codex 端（Windows）

准备 [Codex CLI](https://developers.openai.com/codex/cli/)、[uv](https://docs.astral.sh/uv/getting-started/installation/) 和 Python 3.11+。[下载 Windows ZIP](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip)，解压到长期保留的目录。在有 `install.ps1` 的文件夹打开 PowerShell，运行

```powershell
.\install.ps1
codex mcp list
```

首次安装需要联网。看到 `blender-visual` 后重启 Codex。预构建包自带 Three.js 渲染器，只有 Git 克隆或 GitHub 自动生成的源码包需要 Node.js 22 和 npm。

安装器注册本地市场 `blender-visual-local`，插件配置会记录当前目录的绝对路径。移动目录前请先卸载。查看器默认跟随浏览器语言，右上角 **EN / 中文** 可随时切换。

## 3. 试一次完整审阅

1. 在 Codex 新对话里选择 **Blender Visual**，输入「打开 Blender 三视图」。如果没有交互面板，双击安装目录中的 `review.cmd`，即可用浏览器完成相同的审阅。关闭对应终端可停止服务。
2. 在视口或场景树里选中零件，把鼠标移入正视图，按 `F` 定位。点击 **框注**，拖出矩形，在右边填写设计意图。也可以用 **标点** 指出一个位置。
3. 点击 **附加到对话**。如果按钮显示 **复制审阅引用**，点击后把引用粘贴给同一台电脑上的 Codex，再输入下方的问题。

> 请读取这次审阅，告诉我 1 号框对应哪个零件。要增加顶部间隙，同时保持销轴位置不动，可以怎么改？先给方案。

![在正视图圈出顶部间隙，右侧显示编号和设计要求](docs/note-zh.png)

4. 在 Blender 中修改后点 **刷新**，或告诉 Codex「刷新刚才的三视图」。场景版本变化后请重新标注。

## 操作

| 操作 | 方法 |
| --- | --- |
| 选取 | 单击对象或列表行，拖框批量选择可见对象。视口中 Shift 加选，Ctrl 减选 |
| 定位细小零件 | 双击列表组件聚焦所有视口，F 或小键盘句点聚焦当前视口 |
| 导航 | 滚轮围绕光标缩放，右键拖动平移。点百分比复位，右上角放大单个视口 |
| 可见性 | 眼睛仅影响查看器。隔离选中只显示目标，高亮选中保留灰色周边，全部恢复场景范围 |
| 设计反馈 | 使用框注或标点，填写设计意图。点附加到对话，或复制审阅引用后粘贴给 Codex |
| 更新 | 手动修改 Blender 后点刷新。Agent 调用 `refresh_review` 通知已打开页面刷新 |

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

[MIT 许可](LICENSE) · [测试说明](TESTING.md)
