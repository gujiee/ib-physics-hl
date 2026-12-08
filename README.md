# IB Physics HL 网页题库

在线地址：**https://gujiee.github.io/ib-physics-hl/**

纯静态站点（HTML + CSS + JS + KaTeX），不需要服务器和数据库，手机、平板、教室电脑都能直接打开。

## 内容

- **139 道题**，来自 7 套 IB Physics HL 试卷（2019-11、2022-11、2023-05、2023-11 的 Paper 1/2/3）
- 选择题（101 道）逐题转录为 LaTeX；Paper 2/3 结构化大题（38 道）采用**原卷页面图 + 官方评分细则图**
- 12 个知识点、难度 1–5 档，可按知识点/难度筛选、关键词搜索
- 每题一个网页，作答后立即判定并展开中文解析（含错因诊断）
- `quiz.html`：自适应测验——从难度 3 开始，全对升档（4×2 → 5×1），答错按薄弱考点降档补漏（2×4 → 1×5），最后给出薄弱点报告

## 目录

| 路径 | 内容 |
| --- | --- |
| `index.html` | 题库首页（筛选、搜索、卡片列表） |
| `quiz.html` | 自适应测验 |
| `q/p1-2019n2-q01.html` | 单个题目页（139 个） |
| `assets/` | 样式、脚本、KaTeX 0.16.22（离线渲染公式） |
| `404.html` | 子路径安全的 404 页 |
| `.nojekyll` | 关闭 Jekyll 处理 |

## 更新方式

站点由本地项目 `questionbank/`（PDF → 数据 → 构建）生成，本仓库只放构建产物：

```powershell
cd questionbank
python tools\build_publish.py          # 重新生成 publish/
.\发布到GitHub.ps1                      # 提交并推送到本仓库
```

推送后 GitHub Pages 会在 1 分钟内自动刷新。

## 版权

题目、选项、图表与评分细则版权归 **International Baccalaureate Organization** 所有。
本站仅用于个人教学与练习，请勿商用或二次分发。若权利人提出要求，仓库会立即下线。
