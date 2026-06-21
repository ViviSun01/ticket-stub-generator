# 票根排版工具 (Ticket Stub Generator)

一个用于生成精美票根/纪念卡排版的 Web 工具。支持上传照片、自定义文字、二维码，并提供丰富的排版控制选项。

![票根排版工具](https://img.shields.io/badge/Next.js-16-black?style=flat-square&logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss)

## 功能特性

### 排版控制
- **网格布局**：自由调整列数(2-6)、行数(1-5)、票根宽高
- **照片区域**：固定百分比高度(30%-80%)，`object-cover` 填充，不受图片尺寸影响
- **二维码**：独立显示在照片下方，大小可调(4%-20%)，与照片间距可调
- **圆角与间距**：票根圆角、网格间距精细控制

### 文字排版（三种模式）
- **竖排**：传统从右到左竖排文字
- **网格**：文字字符按网格均匀分布
- **随机**：字符以随机位置和角度散落

每行文字（第一行、第二行、署名）可独立选择排版方式。

### 文字精细调整
- 编号大小：8-80px
- 文字大小：6-48px
- 行距：1.0-3.0
- 字间距：-2px ~ 10px
- 水平/垂直偏移：-20px ~ 20px
- 支持多行换行输入（按 Enter 换行）

### 样式自定义
- 画布背景色、票根底色
- 文字颜色、强调色
- 编号字体与文字字体可分别选择
- 支持上传自定义字体文件（.ttf/.otf/.woff/.woff2）

### 全局/独立模式
- 全局调整：修改所有票根的统一样式
- 独立调整：每个票根可单独覆盖样式参数

### 导出
- **导出画布**：将整个网格导出为高清 PNG
- **批量导出单张**：每张票根单独导出，打包为 ZIP 下载

## 快速开始

```bash
# 安装依赖
pnpm install

# 开发模式
pnpm dev

# 构建
pnpm build

# 生产启动
pnpm start
```

## 技术栈

- **Framework**: Next.js 16 (App Router)
- **Core**: React 19 + TypeScript 5
- **Styling**: Tailwind CSS 4
- **UI Components**: shadcn/ui
- **Export**: html-to-image
- **ZIP Export**: jszip

## 使用指南

1. 上传照片到各个票根（支持批量上传自动分配）
2. 输入文字内容（支持换行）
3. 上传二维码图片
4. 调整排版参数（大小、间距、颜色、字体等）
5. 导出为 PNG 或 ZIP

## 设计灵感

黑胶唱片店的手写票根墙——白色票根钉在深色背景板上，每张都是一段独立的记忆片段。

## License

MIT
