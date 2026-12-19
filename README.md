# 班管管 · App 版（EXP）

将 `E:\微信小程序·班管管` 的微信小程序完整重构为可独立运行的跨平台 App：前端使用 **Expo SDK 58 + React Native + TypeScript**，后端将原先的 32 个微信云函数迁移为随项目提供的 **Node.js + SQLite 自托管 API**。

老师可以管理班级与学生、布置/批改作业、录入与发布成绩、查看四类统计图表、写点评、维护课程表并发送大屏广播；学生可以提交作业、查看成绩与趋势、回复点评并管理自己的班级资料。

## 功能概览

### 老师端

- **数据看板**：班级人数、均分、优秀率、及格率，柱状图 / 折线图 / 饼图 / 雷达图，全部按真实成绩和试卷满分实时计算
- **班级管理**：学生名单、搜索与成绩筛选、复制名单、最近均分、学生档案、写点评、移出学生、邀请码、教师团队审核 / 移出 / 转让、退班申请审批、多班切换
- **布置作业**：学科、标题、要求、截止日期，查看已交 / 迟交进度；提交详情支持未交名单复制、图文查看、0–100 打分与评语、撤回作业
- **发布成绩**：新建考试、自定义科目、100/120/150/200 分制、录入 / 清空单科成绩、发布与撤回、删除空考试（班主任）
- **成绩录入**：逐人录入、批量粘贴（学号+分数或纯分数）、复制 TSV 成绩表、导出并分享成绩单 PDF
- **学生档案**：作业完成统计、已发布考试记录、成绩趋势、最近点评，可直接写点评
- **课程表**：周一至周五 × 8 节，老师点格编辑、长按清空、自动保存；学生端只读
- **大屏广播**：找人通知与自定义内容，发送到大屏；同班大屏自动轮询并使用设备语音播报
- **我的**：资料编辑、邀请码、班级切换、退出 / 解散空班、主题与服务器设置

### 学生端

- **我的作业**：全部 / 待完成 / 已提交筛选、今日与明日截止提醒、文字 + 最多 3 张图片提交、迟交标记、查看老师批改分数与评语
- **我的成绩**：历次已发布考试切换、总分 / 均分 / 班级排名、各科成绩柱状图、单科班级均分与排名、成绩趋势折线图
- **老师点评**：时间线查看点评，回复老师或修改自己的回复
- **我的**：班级排名 / 待交作业 / 收到点评统计、邀请码入班、申请退班与撤销、课程表、资料编辑

### 通用能力

- 注册 / 登录：账号恢复码代替微信 openid，无需手机号与密码，支持跨设备恢复账号
- 演示账号：登录页一键体验老师端 / 学生端，并自动生成完整演示数据
- 深色模式：跟随系统 / 深色 / 浅色，立即生效并持久化
- 大屏端：无需注册，凭班级邀请码绑定；5 秒轮询并逐步退避到 30 秒，页面失焦自动停止
- 隐私保护：保持原有班级隔离、角色校验、字段白名单、邀请码限流、广播限流等服务端规则

## 技术架构

```text
┌─────────────────────────────┐
│ Expo React Native App       │
│ React Navigation · SVG 图表  │
│ Expo ImagePicker / Print    │
│ Expo Speech（大屏语音）       │
└──────────────┬──────────────┘
               │ HTTPS/HTTP JSON + Bearer Token
               ▼
┌─────────────────────────────┐
│ server/ · Node.js HTTP API  │
│ 32 个业务 action + 上传接口  │
│ 服务端角色校验 / 班级隔离     │
└──────────────┬──────────────┘
               │ node:sqlite（同步事务）
               ▼
┌─────────────────────────────┐
│ SQLite 数据库 + uploads/     │
│ server/data/（默认持久化目录）│
└─────────────────────────────┘
```

- App：Expo SDK 58、React 19.3、React Native 0.88、TypeScript 6、React Navigation 7
- 图表：`react-native-svg` 纯组件绘制，无第三方图表库
- 后端：Node.js 原生 `http` + `node:sqlite`，无需安装 Express 或数据库服务
- 测试：Node.js 内置测试运行器 + 10 组端到端 API 测试

## 目录结构

```text
.
├── App.tsx                         # Provider 与导航入口
├── app.json                        # Expo 配置、图标、权限与本地 HTTP 配置
├── assets/                         # App 图标 / Android 自适应图标
├── scripts/
│   ├── dev.js                      # 同时启动 API 与 Expo
│   └── generate-icons.js           # 零依赖生成应用图标
├── server/
│   ├── index.js                    # API 服务入口
│   ├── app.js                      # 路由、上传、鉴权与 action 分发
│   ├── db.js                       # SQLite 表结构与初始化
│   ├── account.js / classes.js     # 账号、班级、教师团队、课程表、退班
│   ├── homework.js / exams.js      # 作业与考试统计
│   ├── reviews.js / broadcasts.js  # 点评与广播
│   ├── auth.js / demo.js           # 会话、恢复码、演示数据
│   └── tests/api.test.js           # 端到端 API 测试
├── src/
│   ├── api/                        # API 客户端与类型
│   ├── components/                 # 页面壳、卡片、表单、图表、弹窗、底部导航
│   ├── context/                    # Auth / Theme / Toast
│   ├── hooks/                      # 表单离开保护
│   ├── navigation/                 # 路由类型与原生栈导航
│   ├── screens/                    # 老师端 / 学生端 / 通用页面
│   ├── utils/                      # 常量、格式化、日期与 HTML 转义
│   ├── theme.ts / themeContext.tsx # 明暗主题
│   └── ...
├── docs/MIGRATION.md               # 页面/云函数/数据库逐项迁移对照
├── .env.example
├── package.json
└── tsconfig.json
```

## 快速开始

### 环境要求

- Node.js **22.5+**（推荐 Node.js 24；后端使用内置 `node:sqlite`）
- npm 10+
- 手机端推荐安装与 SDK 58 匹配的 Expo Go，或使用 `npx expo run:android` / EAS Build 生成安装包

### 1. 安装依赖

```powershell
npm install
```

### 2. 启动 API 服务

```powershell
npm run server
```

默认监听 `0.0.0.0:8787`，健康检查地址为 `http://127.0.0.1:8787/api/health`。首次运行会自动创建 `server/data/banguanguan.sqlite` 和 `server/data/uploads/`。

### 3. 启动 App

另开一个终端：

```powershell
npm start
```

也可以用一条命令同时启动后端和 Expo：

```powershell
npm run dev
```

### 4. 连接 API

- **Android 模拟器**：默认使用 `http://10.0.2.2:8787`
- **iOS 模拟器**：默认使用 `http://127.0.0.1:8787`
- **真机 / Expo Go**：手机与电脑连接同一 Wi-Fi，在项目根目录创建 `.env` 并填写电脑局域网 IP：

```dotenv
EXPO_PUBLIC_API_URL=http://192.168.1.20:8787
```

也可以在 App 欢迎页或登录页点击「服务器设置」直接填写并测试地址，无需重新打包。Windows 首次启动 API 时，请允许防火墙放行 8787 端口。

## 演示账号

开发模式（或 `EXPO_PUBLIC_ENABLE_DEMO=1`）下，登录页提供「以所选身份体验登录」：

- 老师：`李明老师`，恢复码 `BG-DEMO-2026`，班级 `高三(2)班`，邀请码 `DEMO26`
- 学生：`陈小雨`，恢复码 `BG-STUD-2026`，学号 `01`

首次点击体验登录会写入 5 位学生、2 场考试、3 份作业及提交批改、3 条点评和 1 条广播。删除演示班级后再次体验登录会自动重建演示数据；删除 `server/data/` 可完全恢复初始状态。

## 配置项

| 位置 | 变量 | 默认值 | 说明 |
|---|---|---|---|
| `.env` | `EXPO_PUBLIC_API_URL` | 模拟器自动地址 | App 连接的 API 地址 |
| `.env` | `EXPO_PUBLIC_ENABLE_DEMO` | 开发模式显示 | `1` 显示演示登录，`0` 隐藏 |
| `.env` / 环境变量 | `PORT` | `8787` | API 端口 |
| `.env` / 环境变量 | `HOST` | `0.0.0.0` | API 监听地址 |
| `.env` / 环境变量 | `DB_PATH` | `server/data/banguanguan.sqlite` | SQLite 文件路径 |
| `.env` / 环境变量 | `UPLOAD_DIR` | `server/data/uploads` | 作业图片目录 |
| `.env` / 环境变量 | `REQUIRE_TEACHER_APPROVAL` | `0` | 设为 `1` 时仅 `verifiedTeacher=1` 的老师可建班 |

## 测试与验证

```powershell
npm test
```

该命令依次执行：

1. `npm run test:server`：10 组端到端 API 测试，覆盖身份不可提权、班级隔离、教师审核、多班切换、作业迟交 / 批改 / 撤回、150 分制与成绩统计、删除考试保护、点评回复权限、邀请码限流、广播隔离与限流、课程表规整、退班审批与解散、图片上传与演示数据恢复
2. `npm run typecheck`：TypeScript 严格模式检查

生产 Bundle 验证：

```powershell
npx expo export --platform android --output-dir dist
npx expo export --platform ios --output-dir dist-ios
```

## 与小程序版的主要差异

1. **运行形态**：`wx.cloud.callFunction` 改为 `POST /api/invoke`，`wx.cloud.uploadFile` 改为 `POST /api/upload`，图片通过 `/uploads/<file>` 访问
2. **身份体系**：微信 openid 自动登录改为「设备访客会话 + 账号恢复码」；服务端继续以账号标识为唯一键，并保留首次注册角色锁定规则
3. **界面实现**：WXML / WXSS 改为 React Native 组件与主题色系统；Canvas 手绘图表改为 `react-native-svg`
4. **大屏语音**：原百度翻译 TTS 云函数改为设备端 `expo-speech`，无需第三方接口与音频缓存；后端保留 `tts` action 兼容返回
5. **成绩单导出**：原 Canvas 生成多张长图改为生成排版完整的 PDF 并通过系统分享面板导出
6. **课程表方向修正**：后端继续存储 `5 × 8`（行 = 周一至周五，列 = 第 1–8 节）；App 按「8 节 × 5 天」展示，修复了原页面 5 个表头对应 8 列格子的错位
7. **图片提交**：App 需要相册权限，隐私政策已同步更新；数据库只接受服务端上传接口返回的 `/uploads/...` 路径
8. **本地开发 HTTP**：`app.json` 为本地调试放开了 Android cleartext 与 iOS ATS；正式发布请改为 HTTPS

详细逐项对照见 [docs/MIGRATION.md](docs/MIGRATION.md)。

## 生产部署建议

- 在 API 前放置 Nginx / Caddy 反向代理并启用 HTTPS，App 使用 `https://` 地址
- 设置 `REQUIRE_TEACHER_APPROVAL=1` 并按需在 `users.verifiedTeacher` 中审批建班老师
- 定期备份 `server/data/banguanguan.sqlite` 与 `server/data/uploads/`
- 将 `EXPO_PUBLIC_ENABLE_DEMO=0` 后执行正式构建
- 账号恢复码等同于登录凭证，请提醒用户妥善保管；对外部署时建议在反向代理层为 `/api/invoke` 增加按 IP 的限流
- 原信任模型仍是「班级邀请码内的可信协作」：任何自注册老师都可以创建自己的班级，但无法读取其他班级数据

## 已知限制

- 不包含微信授权登录与微信云开发数据自动导入；需要把已有 CloudBase 数据迁移到 SQLite 时可参考迁移文档中的字段映射
- 后端必须独立运行，App 离线时只保留设备端设置与主题，不支持离线业务读写
- 大屏广播为前台轮询（5–30 秒），不是 WebSocket / 系统推送；App 切到后台后系统可能暂停计时器
- 图片采用 Base64 JSON 上传，便于零依赖后端解析；单张限制 4MB，最多 3 张
- 未实现自动化 UI 点击测试；已通过后端端到端测试、TypeScript 检查与 Expo 生产打包验证

## 许可证

本仓库沿用根目录 [LICENSE](LICENSE) 的 GNU GPL v3；原小程序代码为 MIT 许可，与本项目 GPL v3 兼容。

 Copyright (C) 2026 刘睦辰

 This program is free software: you can redistribute it and/or modify
 it under the terms of the GNU General Public License as published by
 the Free Software Foundation, either version 3 of the License, or
 (at your option) any later version.

 This program is distributed in the hope that it will be useful,
 but WITHOUT ANY WARRANTY; without even the implied warranty of
 MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 GNU General Public License for more details.

 You should have received a copy of the GNU General Public License/ along with this program.  If not, see <https://www.gnu.org/licenses/>.
