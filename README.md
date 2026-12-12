# Blender Visual for Codex

**简体中文** · [English](README.en.md) · [下载 Windows 预构建包](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip) · [版本与校验值](https://github.com/HSqure/blender-visual-codex-plugin/releases/tag/v1.1.0)

Blender Visual 为 Codex 提供了一个用于审阅 Blender 场景的交互式三视图界面。可以在视图中选中零件，对模型的局部结构进行标注，并将这些信息附加到 Codex 对话中，方便讨论具体的设计细节。整个审阅过程以只读方式访问 Blender 场景。

![实测截图，正视图放大到 448%，其余两视图保留整体位置](docs/review-zh.png)

*Windows 下连接 Blender 5.2.5 的实际运行效果。选中的 `CP.Ear-1` 在三个视口中同步高亮，正视图单独放大至 448%。*

## 插件组成

| 安装位置 | 插件 | 用途 |
| --- | --- | --- |
| Blender | [MCP for Blender](https://github.com/ahujasid/mcp-for-blender) 的 [addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py) | 提供访问 Blender 场景的本地接口 |
| Codex | [Blender Visual 预构建包](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip) | 提供三视图查看器，并将对象选择和批注信息传递给 Codex |

Blender Visual 基于原版 MCP for Blender 开发，可以直接复用已有的 MCP for Blender 连接。如果还需要通过 Codex 编辑模型，可以参考[上游说明](https://github.com/ahujasid/mcp-for-blender#quickstart)配置相应的编辑工具。

## 1. 配置 Blender

1. [下载实测版本的 addon.py](https://raw.githubusercontent.com/ahujasid/mcp-for-blender/7bb410676253997ff174edc08a460f7e49baeeea/addon.py)。如果浏览器直接打开了源码页面，可以通过 `Ctrl+S` 将其保存为 `addon.py`，注意文件扩展名应为 `.py`。也可以在[上游文件页](https://github.com/ahujasid/mcp-for-blender/blob/7bb410676253997ff174edc08a460f7e49baeeea/addon.py)点击 **Download raw file** 下载。
2. 在 Blender 中打开 **编辑 → 偏好设置 → 插件**，通过右上角下拉菜单中的 **从磁盘安装（Install from Disk）** 安装刚才下载的 `addon.py`，然后搜索并启用 **MCP for Blender**。
3. 打开需要审阅的工程，在 3D 视口中按 `N` 展开侧栏，找到 **MCP for Blender** 面板。如果当前状态为 **Not connected**，点击 **Connect to MCP server**，连接成功后会显示 **Connected on 127.0.0.1:9876**。使用查看器期间需要保持 Blender 运行。

MCP for Blender 的服务端口具有脚本执行权限，应当仅供本机访问。其插件需要单独安装，Blender Visual 的发行包中未包含这部分源码。

## 2. 安装 Codex 插件（Windows）

安装前需要准备 [Codex CLI](https://developers.openai.com/codex/cli/)、[uv](https://docs.astral.sh/uv/getting-started/installation/) 和 Python 3.11+。

[下载 Windows ZIP](https://github.com/HSqure/blender-visual-codex-plugin/releases/download/v1.1.0/blender-visual-codex-plugin-1.1.0-windows.zip)，解压至插件的安装目录，在 `install.ps1` 所在目录打开 PowerShell 并执行：

```powershell
.\install.ps1
codex mcp list
```

首次安装需要联网，在 MCP 列表中看到 `blender-visual` 后重启 Codex 即可。预构建包已经包含编译好的 Three.js 渲染器，如果通过 Git 克隆源码或使用 GitHub 自动生成的源码包进行安装，则需要额外准备 Node.js 22 和 npm。

安装脚本会注册名为 `blender-visual-local` 的本地插件市场，并在配置中记录安装目录的绝对路径。如果需要更换安装位置，请先卸载后重新安装。

查看器默认使用浏览器的语言设置，也可以通过界面右上角的 **EN / 中文** 切换语言。

## 3. 使用方法

1. 在 Codex 中新建对话并选择 **Blender Visual** 插件，输入「打开 Blender 三视图」。如果当前客户端没有显示交互面板，也可以双击安装目录下的 `review.cmd`，通过浏览器使用查看器。关闭其对应的终端窗口即可停止服务。
2. 在视口或场景树中选中需要审阅的零件，将鼠标移至正视图并按 `F` 定位。通过 **框注** 工具选取需要讨论的区域，在右侧面板填写设计意图。如果只需要指出某个具体位置，可以使用 **标点** 工具。
3. 完成标注后点击 **附加到对话**。如果当前界面显示的是 **复制审阅引用**，则需要将复制的引用粘贴到本机的 Codex 对话中，再提出具体的设计问题，例如：

> 请读取这次审阅，告诉我 1 号框对应的是哪个零件。如果要增加顶部间隙，同时保持销轴位置不变，有哪些修改方案？

![在正视图圈出顶部间隙，右侧显示编号和设计要求](docs/note-zh.png)

4. 在 Blender 中完成修改后，可以通过查看器中的 **刷新** 按钮更新场景，也可以直接让 Codex 刷新当前三视图。由于批注与采集时的场景版本关联，更新场景后需要重新标注。

## 查看器操作

| 操作 | 方法 |
| --- | --- |
| 选取 | 在视口或场景树中单击对象，也可以通过拖框批量选择可见对象。在视口中使用 Shift 加选，Ctrl 减选 |
| 定位细小零件 | 通过搜索找到并选中对象后，按 F 或小键盘句点，将当前视口定位至该对象 |
| 导航 | 使用滚轮以光标位置为中心缩放，按住右键拖动视图。点击缩放百分比可复位视图，也可以通过右上角的按钮单独放大当前视口 |
| 可见性 | 眼睛图标控制对象在查看器中的可见性。「隔离选中」仅显示选中的对象，「高亮选中」会将周围对象以灰色显示，「全部」用于恢复场景范围 |
| 设计反馈 | 通过框注或标点添加批注并填写设计意图，完成后将其附加到对话，或复制审阅引用并粘贴至 Codex |
| 更新 | 在 Blender 中修改场景后，可以手动刷新查看器，Agent 也可以再次调用 `open_review` 更新已打开的页面 |

## MCP 接口

- `open_review(scopes=[], mode="isolate")` 用于读取当前可见的场景几何。`scopes` 支持通过 `collection:Assembly` 指定集合、通过 `object:Panel` 指定对象，或通过 `parent:Frame` 指定父级对象。传入多个范围时取其并集。将模式设置为 `context` 时，对应查看器中的「高亮选中」。
- `read_review(reference)` 用于读取指定审阅记录中的三视图和局部截图，以及批注编号、关联对象和批注中心像素所对应的世界坐标。世界坐标仅在 `current=true` 时有效，如果中心像素未命中模型表面，则返回空值。截图版本更新后需要重新标注。
- 其余接口主要供查看器内部调用。如果宿主暂不支持 MCP Apps，也可以通过 `.venv\Scripts\python.exe fallback.py` 获取三视图的文件路径，或在命令末尾追加 24 位审阅编号来读取指定记录。

## 实现与限制

Blender Visual 通过原版 Add-on 提供的脚本接口运行本项目随附的固定场景采集脚本，采集过程仅访问本机 Blender，不向 Codex 提供任意代码执行接口。原版 Add-on 的服务端口应保留在本地网络回环地址。

实时查看器基于 Three.js 和 WebGL 2 实现，按需读取 Blender 求值后的几何数据，并对重复组件进行缓存。目前首次采集仍需遍历场景，单个大型网格也尚未实现分块加载。如果运行环境不支持 WebGL，则使用图像预览作为替代。

导出的三视图和批注命中检测使用 768 × 768 的场景快照，其精度独立于实时视口的显示分辨率。因此，在标注尺寸较小的零件时，建议先隔离该对象，使其在快照中占据更大的面积。目前主要支持对象模式下能够转换为有面网格的对象，部分实例类型尚未支持展开。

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
