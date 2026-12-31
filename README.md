# Campus Photo Kit｜校园影像归档助手

为高校全媒体中心、摄影社团和校园活动记录者设计的轻量照片归档工具。

活动拍完之后，照片常常散落在不同摄影师的相机和手机里，文件名混乱、尺寸不统一，交给新媒体同学发布时还要逐张改名和压缩。Campus Photo Kit 把这一步变成一次拖拽：**批量重命名、调整尺寸、压缩、加水印，并导出 ZIP、联系表和清单。**

> **隐私优先：所有处理都在浏览器本地完成，照片不会上传到服务器。**

在线使用：<https://dhx-frame.github.io/campus-photo-kit/>
仓库：<https://github.com/dhx-frame/campus-photo-kit>

## 功能（v0.2）

- 拖拽或批量选择 JPG、PNG、WebP 照片
- 按可编辑模板自动重命名，默认 `{date}-{event}-{photographer}-{seq}`，支持 `{seq:2}` 两位序号
- **水印实时预览**：选好照片后立刻看到加水印效果，可切换照片；水印文字、位置（四角/居中）、大小、透明度实时更新，预览与导出一致
- 记住上次设置，下次打开不用重填（保存在浏览器本地）
- 照片列表拖拽排序，或用上移/下移按钮调整顺序
- 重复文件自动拦截，非图片文件自动忽略并提示
- 按文件名或文件修改时间排序
- 导出尺寸预设：
  - 原始尺寸
  - 归档长边 2560 px
  - 公众号封面 900 × 383
  - 小红书 1080 × 1440
  - 抖音封面 1080 × 1920
  - 方形 1080 × 1080
- 完整保留画面，或居中裁切填满目标尺寸
- JPEG / WebP / PNG 导出与质量调节
- 文字水印（位置、大小、透明度可调）
- 自动生成照片联系表 `contact-sheet.jpg`
- 自动生成归档清单 `manifest.csv`
- 导出进度条；单张失败自动跳过并列出文件名，其余照常导出
- 一次下载完整 ZIP，无需安装软件、无第三方依赖
- 内置示例图，没有照片时也能先体验流程

导出时会重新编码图片，因此 EXIF 等元数据不会保留。原始照片请另行备份。

## 快速开始

直接用浏览器打开 `index.html` 即可使用。

如果希望通过本地服务器预览：

```bash
npm start
```

然后访问 <http://localhost:4173>。

运行测试：

```bash
npm test
```

## 发布到 GitHub Pages

1. 将本项目推送到 GitHub 公开仓库。
2. 打开仓库的 **Settings → Pages**。
3. 在 **Build and deployment** 中选择 **Deploy from a branch**。
4. 分支选择 `main`，目录选择 `/ (root)` 并保存。

## 项目结构

```text
.
├── index.html              # 页面入口
├── src/
│   ├── app.js              # 照片选择、处理与导出
│   ├── styles.css          # 页面样式
│   └── utils.js            # 命名、尺寸、CSV 与 ZIP 工具
├── tests/
│   └── utils.test.mjs      # 工具函数测试
├── CONTRIBUTING.md
├── CHANGELOG.md
└── LICENSE
```

## 路线图

- [ ] 按拍摄时间读取并排序（EXIF）
- [ ] 摄影师名单与多套活动模板保存
- [ ] 重复照片检测
- [ ] 活动照片交付页与选片标记
- [ ] 英文界面
- [ ] 可安装的 PWA / 离线使用

## 参与贡献

欢迎提交 Issue 和 Pull Request，尤其是：

- 真实校园拍摄归档流程中的问题
- 不同浏览器和手机上的兼容性反馈
- 新的平台尺寸预设
- 无障碍和移动端体验改进

请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

## English Summary

Campus Photo Kit is a dependency-free, privacy-first web tool for campus media centers and photography clubs. It batch-renames, resizes, compresses, and watermarks event photos entirely in the browser, then exports a ZIP archive with a contact sheet and CSV manifest. Photos are never uploaded.

## License

[MIT](LICENSE) © 2026 dhx-frame
