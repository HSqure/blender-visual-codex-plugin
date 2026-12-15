# Blender Visual for Codex

**简体中文** · [English](README.en.md) · [Windows 预构建包（1.4.0）](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.4.0/blender-visual-codex-plugin-1.4.0-windows.zip) · [版本与校验值](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.4.0)

## 简介

Blender Visual 在 Codex 中显示 Blender 和 Plasticity 模型的顶视图、正视图、右视图和轴测图。选中零件后，可以在视图中框出需要讨论的区域，将零件名称和批注一起发给 Codex。查看器以只读方式访问模型。

## 版本更新

| 版本 | 更新内容 |
| --- | --- |
| [1.4.0](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.4.0) | 工程线稿先显示快速预览，再逐个视口加载原生矢量图。线稿按缩放比例增减细节（LOD），大装配改用压缩分块传输，避免整包返回时超时。 |
| [1.3.0](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.3.0) | Plasticity 支持参考网格和工程分组，实体视图增加冷暖光、原生边线和紫色选中高亮。大网格分块加载，修复切换失败后重试目标错误、同一模型重复采集时批注误过期的问题。 |
| [1.2.0](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.2.0) | 支持 Plasticity 和工程线稿，增加轴测图、透视切换和右侧组件列表。双击零件可在四个视口中定位。Codex 可在后台检查模型并刷新现有窗口。 |

## 界面预览

### Blender

在组件列表中选中 `01A · Split ankle cup`，四个视口会用橙色高亮机械足的踝座。下方的 Plasticity 示例使用同一套零件。

![Blender 四视图中的机械足和踝座](docs/review-zh.png)

### Plasticity

下图是一个由 27 个实体组成的机械足。展开右侧的「踝座」文件夹，选中 `01A · Split ankle cup`，轴测图中对应的零件会变成紫色。放大后可以看清杯口的倒角和内壁边线。

![Plasticity 轴测视图中选中的踝座及右侧组件树](docs/plasticity-zh.png)

双击列表中的零件，四个视口会分别定位。滚轮只缩放鼠标所在的视口。

![Plasticity 机械足四视图及六个工程分组](docs/plasticity-four-zh.png)

### 工程线稿

打开右下角的「工程线稿」后，查看器先用已加载的几何显示快速预览。下图关闭了隐藏线。原生线稿就绪后，各视口的「预览」会换成毫米尺寸。

![机械足的工程线稿快速预览，隐藏线已关闭](docs/plasticity-drawing-zh.png)

放大一个视口，可以看到更多短边和小孔，其他视口的细节保持不变。查看器会复用已经收到的矢量数据，缩放时无需重新出图。

## 插件组成

| 安装位置 | 插件 | 用途 |
| --- | --- | --- |
| Blender | [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) 的 [addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py) | 提供访问 Blender 场景的本地接口 |
| Plasticity | [PlasticityMCP](https://github.com/ozymandi/PlasticityMCP) | 读取实体、曲面和参考网格，导出工程线稿 |
| Codex | Blender Visual | 显示模型，并将对象选择和批注信息传递给 Codex |

根据使用的建模软件配置相应的接口即可。如果已经在使用 MCP for Blender，可以直接复用已有连接。通过 Codex 编辑模型需要单独配置相应的编辑工具。

## 1. 配置建模软件

### Blender

1. [下载实测版本的 addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py)。如果浏览器直接打开了源码页面，可以通过 `Ctrl+S` 将其保存为 `addon.py`，注意文件扩展名应为 `.py`。也可以在[上游文件页](https://github.com/ahujasid/mcp-for-blender/blob/7bb410676253997ff174edc08a460f7e49baeeea/addon.py)点击 **Download raw file** 下载。
2. 在 Blender 中打开 **编辑 → 偏好设置 → 插件**，通过右上角下拉菜单中的 **从磁盘安装（Install from Disk）** 安装刚才下载的 `addon.py`，然后搜索并启用 **MCP for Blender**。
3. 打开需要审阅的工程，在 3D 视口中按 `N` 展开侧栏，找到 **MCP for Blender** 面板。如果当前状态为 **Not connected**，点击 **Connect to MCP server**，连接成功后会显示 **Connected on 127.0.0.1:9876**。使用查看器期间需要保持 Blender 运行。

MCP for Blender 的服务端口具有脚本执行权限，应当仅供本机访问。其插件需要单独安装，Blender Visual 的发行包中未包含这部分源码。

### Plasticity

按照 [PlasticityMCP 的说明](https://github.com/ozymandi/PlasticityMCP)编译服务端，在 Codex 的 `config.toml` 中配置 `[mcp_servers.plasticity]`。`command` 指向 Node.js，`args` 的第一项为编译后 `mcp-server/dist/index.js` 的绝对路径，第二项为 `--catalog=full`。

通过 PlasticityMCP 的 `native_launch` 启动 Plasticity，再使用 `native_connect` 确认连接。查看器会连接到已运行的实例，使用期间请保持目标工程窗口打开。

## 2. 安装 Codex 插件（Windows）

安装前需要准备 [Codex CLI](https://developers.openai.com/codex/cli/)、[uv](https://docs.astral.sh/uv/getting-started/installation/) 和 Python 3.11+。

下载并解压 [Windows 预构建包](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.4.0/blender-visual-codex-plugin-1.4.0-windows.zip)，在包含 `install.ps1` 的目录中打开 PowerShell。也可以克隆本仓库或[下载当前源码](https://github.com/HSqure/blender-visual-codex-plugin/archive/refs/heads/main.zip)后解压，源码安装还需要 Node.js 22 和 npm。两种安装方式均执行以下命令。

```powershell
.\install.ps1
codex mcp list
```

首次安装需要联网下载依赖。在 MCP 列表中看到 `blender-visual` 后重启 Codex 即可。

安装脚本会注册名为 `blender-visual-local` 的本地插件市场，并在配置中记录安装目录的绝对路径。如果需要更换安装位置，请先卸载后重新安装。

查看器默认使用浏览器的语言设置，也可以通过界面右上角的 **EN / 中文** 切换语言。

## 3. 使用方法

1. 在 Codex 中新建对话并选择 **Blender Visual** 插件，输入「打开 Blender 四视图」或「打开 Plasticity 四视图」。如果当前客户端没有显示交互面板，也可以双击安装目录下的 `review.cmd`，通过浏览器使用查看器，在左上角选择数据源。关闭其对应的终端窗口即可停止服务。
2. 在视口或场景树中选中需要审阅的零件，将鼠标移至正视图并按 `F` 定位。通过 **框注** 工具选取需要讨论的区域，在右侧面板填写设计意图。如果只需要指出某个具体位置，可以使用 **标点** 工具。
3. 完成标注后点击 **附加到对话**。如果当前界面显示的是 **复制审阅引用**，则需要将复制的引用粘贴到本机的 Codex 对话中，再提出具体的设计问题，例如：

> 请看 1 号框。如果加大踝座杯口的圆角，哪些位置需要检查装配间隙？

![在正视图框选踝座杯口，右侧注明加大杯口圆角](docs/note-zh.png)

4. 模型修改后，可以点击 **刷新** 或让 Codex 更新当前视图。场景版本变化后，原批注的文字保留在右侧历史记录中，并标记为已过期。如需引用新的位置，请重新标注。

## 查看器操作

| 操作 | 方法 |
| --- | --- |
| 选取 | 在视口或场景树中单击对象，也可以通过拖框批量选择可见对象。在视口中使用 Shift 加选，Ctrl 减选 |
| 定位零件 | 双击组件列表中的对象，四个视口分别按各自的投影范围缩放。按 F 或小键盘句点只定位当前视口 |
| 组件列表 | 拖动分隔条调整宽度。Plasticity 的实体按工程分组显示，导入的参考网格统一放在查看器的 `Reference Mesh` 组内，不改变工程结构 |
| 投影 | 在右下角切换正交和透视。框注和标点使用正交投影 |
| 工程线稿 | 在 Plasticity 模式下，通过右下角的开关切换实体和工程线稿。线稿可单独控制隐藏线的显示 |
| 导航 | 使用滚轮以光标位置为中心缩放，按住右键拖动视图。点击缩放百分比可复位视图，也可以通过右上角的按钮单独放大当前视口 |
| 可见性 | 眼睛图标控制对象在查看器中的可见性。「隔离选中」仅显示选中的对象，「高亮选中」会将周围对象以灰色显示，「全部」用于恢复场景范围 |
| 设计反馈 | 通过框注或标点添加批注并填写设计意图，完成后将其附加到对话，或复制审阅引用并粘贴至 Codex |
| 更新 | 刷新时保留审阅范围、选中对象、可见性和各视口的取景。Plasticity 支持自动检测模型变化 |

## MCP 接口

- `open_review` 用于在用户要求查看模型时打开交互界面。
- `inspect_review` 返回场景信息和四张正交投影图，供 Agent 检查建模结果。调用时不会打开或激活审阅窗口。
- `refresh_review` 在完成一批修改后通知已打开的页面更新。该接口只写入刷新信号，不采集几何数据，各页面仍按原来的范围读取模型。

以上接口默认使用 Blender。使用 Plasticity 时传入 `source="plasticity"`。打开或检查模型时，可以通过 `body_ids=[1, 2]` 指定 Plasticity 实体。Blender 的 `scopes` 支持 `collection:Assembly`、`object:Panel` 和 `parent:Frame`，多个范围取并集。`mode="context"` 对应查看器中的「高亮选中」。

- `read_review(reference)` 用于读取指定审阅记录中的四视图和局部截图，以及批注编号、关联对象和批注中心像素所对应的世界坐标。世界坐标仅在 `current=true` 时有效，如果中心像素未命中模型表面，则返回空值。截图版本更新后需要重新标注。
- 其余接口主要供查看器内部调用。如果宿主暂不支持 MCP Apps，也可以通过 `.venv\Scripts\python.exe fallback.py` 获取四视图的文件路径，或在命令末尾追加 24 位审阅编号来读取指定记录。

## 实现与限制

Blender Visual 通过原版 Add-on 提供的脚本接口运行本项目随附的固定场景采集脚本，采集过程仅访问本机 Blender，不向 Codex 提供任意代码执行接口。原版 Add-on 的服务端口应保留在本地网络回环地址。

实测版本为 Plasticity 26.1.3。实体模式支持 Solid、Sheet 和 Reference Mesh，单位为毫米。查看器通过 PlasticityMCP 的 `dist/native/core.js` 读取曲面法线、边线和参考网格。缺少原生曲面数据时，实体和曲面可回退至 STL，部分边线可能缺失。参考网格需要原生接口。工程线稿仅支持 Solid，实体快照需要 OpenGL 3.3。

查看器每 3 秒检查一次刷新信号，页面隐藏时暂停。Plasticity 还会检查操作历史和实体信息。如果修改没有改变这些信息，可以手动刷新。连接中断时保留上次成功读取的画面。

实时查看器基于 Three.js 和 WebGL 2 实现，按需读取 Blender 求值后的几何数据，并对重复组件进行缓存。目前首次采集仍需遍历场景，单个大型网格也尚未实现分块加载。如果运行环境不支持 WebGL，则使用图像预览作为替代。

导出的四视图和批注命中检测使用 768 × 768 的场景快照，其精度独立于实时视口的显示分辨率。因此，在标注尺寸较小的零件时，建议先隔离该对象，使其在快照中占据更大的面积。目前主要支持对象模式下能够转换为有面网格的对象，部分实例类型尚未支持展开。

## 本地数据

工程路径和对象名称，以及审阅截图、批注等信息均保存在当前用户的 `~/.cache/blender-visual/9876/` 目录下。每次保存新的审阅引用时，会清理超过七天的引用 JSON 文件。

审阅引用的有效范围为同一系统用户及服务端口。通过 MCP 读取审阅记录或将其附加到对话时，相应的数据会传递给宿主客户端。查看器网址包含本地访问令牌，请勿对外分享。

## 卸载

```powershell
codex plugin remove blender-visual@blender-visual-local
codex plugin marketplace remove blender-visual-local
```

## 开源许可

本项目为独立开发的第三方插件，与 Blender Foundation、OpenAI 及 MCP for Blender 项目无隶属关系。

MCP for Blender 需要单独安装，并遵循其自身的开源许可。Three.js 的许可信息见 [第三方声明](THIRD_PARTY_NOTICES.md)。

[MIT 许可](LICENSE) · [测试说明](TESTING.md)
