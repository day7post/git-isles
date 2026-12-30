[![码屿实拍，环绕灯塔的九座岛屿是这个仓库本身](day.webp)](https://day7post.github.io/git-isles/?lang=zh)

# 码屿 · GitIsles

**把一个 Git 仓库变成可以逛的群岛。** 目录是岛屿，文件是房子。拖动时间轴，就能看见一个项目怎样从最初的几栋小屋长成一座海港。

[**打开中文演示 ↗**](https://day7post.github.io/git-isles/?lang=zh) · [English](../README.md) · [二维海图](https://day7post.github.io/git-isles/?view=chart&lang=zh) · [快照格式](format.md) · [构建记录](https://github.com/day7post/git-isles/actions/workflows/pages.yml)

## 第一次出航

打开页面，眼前的岛屿就是你正在阅读的这个仓库。每次发布，构建程序都会重新从 Git 提取历史。把底部时间轴拉到最左边，按空格，看项目一点点长出来。

1. 按 **/** 搜索 `app/main.ts`。点开文件，轻触柱状图中的任意一根，就能跳到那次快照。
2. 点岛名进入目录。屋顶颜色表示文件类型，楼层随字节数按对数增长。
3. 按 **N** 等灯塔亮起，按 **H** 收起工具栏，按 **Esc** 恢复。选好角度后，用相机按钮保存一张 PNG 明信片。

[![码屿的夜晚，灯塔扫过亮灯的房屋](night.webp)](voyage.webp)

[观看昼夜环绕实录 · 动态 WebP](voyage.webp) · [查看手机端文件详情](phone.webp)

**换个天气。** 按 **W** 在晴朗、海雨和初雪之间切换，按 **N** 点亮灯塔。积雪只盖住屋脊，仍能看出屋顶代表的文件类型。试试 [雨中航行](https://day7post.github.io/git-isles/?weather=rain&lang=zh) 或 [海港雪夜](https://day7post.github.io/git-isles/?weather=snow&night=1&lang=zh)。

## 带上你的项目

| 入口 | 能看到什么 |
| --- | --- |
| 打开项目，填写 `owner/repo` | 公开仓库的当前目录树。勾选近期历史可读取最多 8 个快照。 |
| 拖入文件夹或标准 UTF-8 ZIP | 本地生成一帧。文件不会上传，压缩包无需解压。 |
| 拖入 `.isles.json` | 回放最多 64 帧的项目历史，断网也能用。 |
| 更多选项 → 下载离线版 | 单个 HTML 文件，内含渲染器、字体和示例，双击即可打开。 |

想回顾更长的历史，可以在码屿源码目录里运行下面的命令。只需 Node.js 24 及以上版本和 Git，无需安装 npm 依赖。

```sh
node tools/snapshot.mjs /path/to/your/repository voyage.isles.json 32
```

命令会沿第一父提交链读取已提交的路径和大小。私有仓库、断网或 GitHub 匿名接口限流时，都可以直接使用本地副本。网页无需令牌。**分享前请检查项目名和路径**，明信片上也会显示项目名。

### GitHub 限流时

页面会按 GitHub 返回的时间提示何时可以重试。临时断线时只会重试中断的那一次请求。单帧可以直接下载 ZIP。要带上历史，也可以在码屿源码目录通过本机已登录的 [GitHub CLI](https://cli.github.com/manual/gh_api) 获取。

```sh
node tools/public.mjs day7post/git-isles voyage.isles.json --recent
```

把输出文件拖进地图即可。这个一次性命令会先确认仓库公开，再通过本机 `gh` 会话读取数据。无需开启服务或在网页填写令牌。省略 `--recent` 则只取最新目录树。详见 [GitHub 限流说明](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)。

## 怎样读这张图

- **地址固定。** 在同一个视图中，历史里出现过的路径共同决定布局。文件消失又重现，房子仍会落回原处。进入子目录或切换横竖屏时会重新布局。
- **小岛合并。** 超过 12 个分组，小目录会共用最后一座岛。每座岛最多 28 栋建筑，多余文件按路径分组，仍可逐一搜索。
- **对比任意两个快照。** 点时间轴上方的提交编号，选择起点和终点，也可以用中间的双箭头交换它们。面板会列出新增、移除、大小变化和字节净变化。相同字节数的编辑不可见，重命名按一次移除和一次新增计算。
- **兼容二维海图。** 没有 WebGL2 时，浏览器会用 Canvas 绘制同一份数据。时间轴、搜索和导出都可用。地图会遵循系统的减少动态效果设置。

拖动旋转，滚轮或双指捏合缩放，按住 Shift 拖动或双指平移。键盘可用方向键旋转，**+ / −** 缩放，**[ / ]** 逐帧查看，**R** 重置视角，**?** 查看帮助。

### 换个视角

按 **M** 在三维群岛和二维海图之间切换，手里的文件和历史位置都会保留。两种视图使用完全相同的海岸线。图中虚线是船队的航线，它沿群岛外缘铺开，和码头保持距离。即便显卡上下文中断，也能在海图上继续浏览。

[![同一份仓库的二维海图，白色虚线标出船队航道](chart.webp)](https://day7post.github.io/git-isles/?view=chart&lang=zh)

## 本地开发

```sh
git clone https://github.com/day7post/git-isles.git
cd git-isles
npm ci --ignore-scripts
npm run dev
```

浏览器打开 [localhost:5188](http://127.0.0.1:5188/)。运行 `npm run build` 会生成 `dist/index.html`。示例的历史范围取决于克隆深度。

| 检查项 | 命令 |
| --- | --- |
| 类型与属性测试 | `npm run check`、`npm test` |
| 构建后的浏览器交互 | `npm run smoke`，默认用 Playwright Chromium，也可设置环境变量 `BROWSER` 为 `chrome` 或 `msedge` |
| 查询基准、浏览器帧率 | `npm run bench`、`npm run profile` |
| 生产包体积对照 | `node tools/build.mjs --audit` |

从 [sources](../sources) 读入数据，[atlas](../atlas) 分配地址与统计变化，[world](../world) 批量绘制地形和建筑，[app](../app) 负责界面。两个渲染器共用相机投影。

[工程笔记](engineering.md) 记录了岛屿布局和航线的数学推导、边界问题与性能测试方法。

[MIT 许可证](../LICENSE) · 使用 [Three.js](https://threejs.org/) 和 [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans)。HTML 内附第三方许可声明。
