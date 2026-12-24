# dsh-novel-free

[![npm version](https://img.shields.io/npm/v/dsh-novel-free.svg?style=flat-square&label=npm&color=orange)](https://www.npmjs.com/package/dsh-novel-free)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg?style=flat-square)](https://github.com/DrizzleGig/dsh-novel-free/blob/main/LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/DrizzleGig/dsh-novel-free.svg?style=social)](https://github.com/DrizzleGig/dsh-novel-free/stargazers)

**DSH 右侧栏的「找书 / 链接整理」插件。** 输入书名、作者或主角名，聚合公开网页上的小说入口，按最终平台去重，过滤死链与动漫、漫画、视频、百科等无关内容。只整理链接，不抓正文、不做阅读器。

> 找一本书，别再把搜索结果翻到眼花。  
> 它帮你汇总各平台线索、合并重复入口，顺手筛掉死链和无关内容，把找书时间留给阅读。

> 当前版本：**0.3.7**。市场已收录。已发布版本见 [npm 版本列表](https://www.npmjs.com/package/dsh-novel-free?activeTab=versions)。
> 本版修复与已知限制见 [CHANGELOG](./CHANGELOG.md#037)。

## 它解决什么

| 常见找书 | dsh-novel-free |
|---|---|
| 开十几个标签页反复搜 | 按书名搜索，或根据作者、主角名选书 |
| 满屏动漫、漫画、视频、百科 | 默认过滤，可切换显示 |
| 同一入口重复跳转 | 按最终平台合并，保留原始来源 |
| 不知道链接是否失效 | 区分可打开/访问受限/未验证/死链 |

**边界：只聚合公开搜索链接并跳转，不抓取、不存储任何小说正文。**

## 为什么用它

想找一本小说，却要在多个网站之间反复搜索、辨认和排除无关结果？

这个工具帮你把公开网页上的小说入口集中起来：识别最终平台、合并重复入口、标出可打开/访问受限/未验证等状态，让你先看值得打开的链接，而不是一堆搜索结果。

## 安装

npm 包名：`dsh-novel-free`。

```bash
npm install dsh-novel-free
```

- **npm（推荐）**：上面的命令安装已发布版本。
- **本地 link（开发）**：把本目录通过 DSH 的本地插件 link 接入宿主，按 DSH 插件加载流程启用。

DSH 右栏插件；详细说明见 `docs/DETAIL.md`。

## 快速上手

1. 打开 DSH 右侧边栏，点「找书」。已有对话也可以点会话顶栏的「找书」。
2. 输入书名后按回车或点「搜索」。只记得人名时，展开「作者 / 主角」，书名留空，选中候选作品后点「用这本」。
3. 按结果类型查看入口。点「打开」跳转，点「复制线索」复制当前来源，点「更多」重查或屏蔽。
4. 已有网址可用「粘贴」批量检查。「历史」能重开最近结果，「设置」可恢复屏蔽、管理平台或更改底色。

## 主要功能

- **多维搜索**支持书名、作者和主角名。只填作者或主角名时，先列出最多 5 本候选作品。
- **平台管理**：「设置」中可勾选屏蔽 10 个常用平台；支持自定义平台与给已有平台补充域名。
  - 内置：起点、晋江、番茄、七猫、QQ阅读、微信读书、纵横、17K、刺猬猫、SF。
- **智能整理**：按最终平台去重，合并重复入口，识别并过滤失效链接及动漫、漫画、视频、百科等无关内容。
- **结果筛选**：官方、第三方、未验证、资料、媒体、网盘、已过滤分类查看；未验证结果自动沉底。
- **链接状态**：区分可打开、登录墙、访问受限、付费、限流、外部、未知、死链、未验证；403/超时不会被直接判成死链。
- **搜索管理**支持分批查看结果，搜索和粘贴检查均显示进度，可在最终保存前取消。
- **链接管理**：支持重新检查、粘贴 URL、导出 Markdown/JSON、查看历史。
- **界面设置**：24 种侧栏底色、自定义取色器、恢复默认；设置持久化。

## 用线索辅助 AI 核对

- 只填主角名时，优先展示标题或摘要提及该名字的候选。名字相同也可能是不同作品，选书前先看来源和摘要。
- 「复制线索」复制单条结果的检索条件、页面标题、平台、访问状态和最终链接。复制后自行选择是否粘贴给 AI。插件不会把内容自动发到会话。分享前请检查网址中是否带有私人参数。
- 可以请 AI 分开列出能从线索确认的事实、还需核对的内容和下一步检索词。不要根据可打开状态推断剧情、授权或作品归属。
- 整次搜索可从「导出」选择 Markdown 或 JSON，文件写入当前工作区的 `.dsh-novel-free/exports/`。

## 结果可信度

- **官方**：最终落地页识别为内置平台（起点、晋江等）；不代表平台对本插件授权或背书。
- **第三方**：非内置平台，可能可读也可能失效；请自行判断内容与授权。
- **未验证**：探测超时或无法确认。HTTP 401/403 标为访问受限。浏览器可能仍能打开，**不等于死链**。
- **已过滤**包含书名明确不符的落地页、死链、资料、媒体和黑名单命中，默认不占主列表。
- 死链过滤只说明**链接可达性探测结果**，不代表内容真实性、合法性或平台授权。
- 不抓取正文；需要阅读请前往对应站点，遵守站点规则。

## 功能边界

本工具只负责寻找和整理**公开网页链接**。

- 不抓取小说正文。
- 不提供小说阅读器。
- 不破解付费内容或登录限制。
- 不绕过网站访问权限、验证码或 DRM。
- 不保证搜索结果始终有效；第三方站点是否可访问、是否授权，由用户自行判断。
- 未验证表示探测失败/超时/反爬，不代表链接一定失效；死链只用于 404/410 或页面明确不存在。

## 隐私与数据

- 搜索关键词会提交给 DSH 当前配置的公开搜索服务，以获取搜索结果。
- 本插件只读取链接页面的标题/跳转/状态等元数据，不保存正文。
- 搜索历史、设置、平台/域名黑名单、缓存保存在工作区的 `.dsh-novel-free/` 目录；可在该目录查看或清理。
- 不收集账号密码、支付信息，不要求登录第三方站点。
- 具体搜索服务的数据处理方式取决于 DSH 宿主与对应搜索服务。

## 兼容性

- DSH 插件（Host tools + 右栏 client）。
- Node.js >= 20。
- 仅整理公开链接，不依赖付费平台授权，也不代表任何平台对本插件的背书。

## 开发与验证

```bash
npm run check
npm run release:check
npm pack --dry-run
```

可选的 Edge 回归测试见 [侧栏测试说明](docs/DETAIL.md#侧栏回归测试)。真实截图和 npm 发布状态以发布记录为准。

## 和其他小说工具的区别

- free 找书/整理公开链接；comment 是 AI 读者，给章节 1–5 星和章评/段评。
- 一个找书，一个评书；free 不抓正文、不做阅读器，也不替代 comment 的读者反馈。
- **选型页**：<https://drizzlegig.github.io/dsh-novel-kit/>

## 相关文档

- 详细说明：[docs/DETAIL.md](docs/DETAIL.md)
- 市场简介：[docs/MARKET.md](docs/MARKET.md)
- 变更记录：[CHANGELOG.md](CHANGELOG.md)
- 问题反馈：[GitHub Issues](https://github.com/DrizzleGig/dsh-novel-free/issues)

## 共同作者

[@MiyueWinter](https://github.com/MiyueWinter)

## 喜欢它？

如果「找书」帮你少开了几个标签页，欢迎在 [GitHub](https://github.com/DrizzleGig/dsh-novel-free) 点亮 ⭐，也欢迎提 [Issue](https://github.com/DrizzleGig/dsh-novel-free/issues) 或 [PR](https://github.com/DrizzleGig/dsh-novel-free/pulls)。

## 许可证

MIT License，见 [LICENSE](./LICENSE)。
