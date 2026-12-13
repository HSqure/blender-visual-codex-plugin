# Blender Visual 发布流程

仅在用户明确要求正式发版时执行以下流程。纯文档更新只同步双语 README 和用户要求的相关文档或截图，直接提交并推送。不得因此修改版本号、增加版本记录、重新构建或替换预构建包、创建标签或发布 GitHub Release。

每次正式发版都要在同一轮完成双语 README、版本更新说明、Windows 预构建包和 GitHub Release 的上线。只推送源码或只创建标签，都属于未完成的发布。

## 准备版本

1. 拉取并合并原仓库最新改动，保留云端文档的写法和已有历史。检查工作区、最近的标签及 GitHub Latest。
2. 选用尚未发布的版本号。同步更新插件的 `plugins/blender-visual/.codex-plugin/plugin.json`、`package.json`、`package-lock.json`、`pyproject.toml` 和 `uv.lock`。需要替换已发布包时递增版本号，保留旧包和校验值。
3. 同步编辑 `README.md` 和 `README.en.md`。顶部保留语言切换、版本化的 Windows ZIP 直链和 Release 链接。简介单独成节，随后用 Markdown 表格列出版本和更新内容，最新版本在前，保留旧记录。每行版本号链接到对应 Release。
4. 对照当前界面核对安装、使用示例和限制。检查 Blender、Plasticity 和批注三组中英文截图。界面或示例变化时用实际查看器重拍对应的 `docs/review-*.png`、`docs/plasticity-*.png` 和 `docs/note-*.png`。使用可公开的模型，检查语言、选中状态、图注及隐私信息。

## 构建和发布

1. 检查双语链接、图片路径、版本号和 `git diff --check`。运行与本次变更相关的测试。用 `npm ci` 和 `npm run build` 构建 `dist/geometry.js`。
2. 提交最终文档和源码，记录完整提交 SHA。用 `git archive` 从该提交导出 ZIP，再按原路径加入刚构建的 `dist/geometry.js`。包名为 `blender-visual-codex-plugin-X.Y.Z-windows.zip`。保留隐藏的市场和插件清单，确保解压根目录有 `install.ps1`。排除本地生成的 `.mcp.json`、环境、缓存、凭据及上游插件源码。
3. 检查 ZIP 完整性和包内文件。用 `Get-FileHash -Algorithm SHA256` 生成 `SHA256SUMS.txt`，每行写入小写摘要、两个空格和文件名。包内任何文件变化后重新打包并计算摘要。
4. 推送到原仓库，使用同一提交创建 `vX.Y.Z` 标签和 GitHub Release。发布说明用中英文概述本版变化、安装方式和必要的兼容性提示。上传 Windows ZIP 和 `SHA256SUMS.txt`，正式发布并设为 Latest。
5. 核对远端 main、标签和发布提交，确认 Latest 指向新版本。通过 README 直链下载 ZIP，比对本地与下载文件的 SHA256，并检查校验文件和双语截图可访问。

完成后提供仓库、Release 和预构建包直链，说明验证范围。遇到阻塞时列出已上线和未上线的部分，修复后继续同一轮发布。
