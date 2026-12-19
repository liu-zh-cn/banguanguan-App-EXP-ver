# 微信小程序 → App 版迁移对照

本文记录 `E:\微信小程序·班管管` 到当前 Expo App + 自托管 API 的逐项重构映射。

## 1. 页面映射（23 / 23）

| 原小程序页面 | App 页面 | 说明 |
|---|---|---|
| `pages/index/index` | `src/screens/WelcomeScreen.tsx` | 身份入口、登录注册、大屏入口、服务器设置 |
| `pages/login/login` | `src/screens/LoginScreen.tsx` | 账号恢复码登录、演示账号登录 |
| `pages/register/register` | `src/screens/RegisterScreen.tsx` | 角色选择、资料、邀请码、协议确认、恢复码展示 |
| `pages/edit-profile/edit-profile` | `src/screens/EditProfileScreen.tsx` | 分角色字段、字段白名单、离开保护 |
| `pages/setting/setting` | `src/screens/SettingsScreen.tsx` | 账号、主题、服务器、缓存、协议、退出 |
| `pages/privacy/privacy` | `src/screens/PrivacyScreen.tsx` | 隐私政策与用户协议，文本已适配 App 与自托管存储 |
| `pages/create-class/create-class` | `src/screens/CreateClassScreen.tsx` | 建班、我的班级切换、教师申请加入 |
| `pages/timetable/timetable` | `src/screens/TimetableScreen.tsx` | 5 天 × 8 节、编辑 / 清空 / 单飞自动保存 |
| `pages/screen/screen` | `src/screens/ScreenBroadcastScreen.tsx` | 邀请码绑定、5–30 秒退避轮询、设备语音播报 |
| `pages/teacher/stats/stats` | `src/screens/teacher/TeacherStatsScreen.tsx` | 四指标、四类图表、快捷入口 |
| `pages/teacher/class/class` | `src/screens/teacher/TeacherClassScreen.tsx` | 名单、搜索、筛选、教师团队、审核、退班审批、邀请码 |
| `pages/teacher/student-profile/student-profile` | `src/screens/teacher/TeacherStudentProfileScreen.tsx` | 作业完成、考试记录、趋势、点评、写点评 |
| `pages/teacher/homework-assign/homework-assign` | `src/screens/teacher/TeacherHomeworkAssignScreen.tsx` | 布置表单、进度、详情入口、撤回 |
| `pages/teacher/homework-submissions/homework-submissions` | `src/screens/teacher/TeacherHomeworkSubmissionsScreen.tsx` | 未交名单、图片预览、批改面板 |
| `pages/teacher/score-publish/score-publish` | `src/screens/teacher/TeacherScorePublishScreen.tsx` | 分制、建考试、发布 / 撤回、删除空考试 |
| `pages/teacher/score-input/score-input` | `src/screens/teacher/TeacherScoreInputScreen.tsx` | 单科录入、批量粘贴、复制 TSV、PDF 导出 |
| `pages/teacher/broadcast/broadcast` | `src/screens/teacher/TeacherBroadcastScreen.tsx` | 找人通知、自定义广播、本地历史 |
| `pages/teacher/reviews/reviews` | `src/screens/teacher/TeacherReviewsScreen.tsx` | 发出的点评与学生回复 |
| `pages/teacher/mine/mine` | `src/screens/teacher/TeacherMineScreen.tsx` | 统计、菜单、邀请码、退出 / 解散 |
| `pages/student/homework/homework` | `src/screens/student/StudentHomeworkScreen.tsx` | 截止提醒、筛选、图文提交、批改结果 |
| `pages/student/score/score` | `src/screens/student/StudentScoreScreen.tsx` | 考试切换、总分排名、图表、明细、趋势 |
| `pages/student/review/review` | `src/screens/student/StudentReviewScreen.tsx` | 点评时间线、回复 / 修改回复 |
| `pages/student/mine/mine` | `src/screens/student/StudentMineScreen.tsx` | 三项统计、入班 / 退班、课程表、编辑、设置 |

公共组件映射：

| 原组件 | App 实现 |
|---|---|
| `components/bottom-nav` | `src/components/BottomNav.tsx` |
| `components/chart`（Canvas） | `src/components/Charts.tsx`（`react-native-svg`） |
| `app.wxss` CSS 变量 / 深色模式 | `src/theme.ts`、`src/themeContext.tsx`、`src/components/ui.tsx` |
| `utils/guard.js` | `src/hooks/useUnsavedChangesGuard.ts` |
| `utils/constants.js` / `format.js` | `src/utils/constants.ts` / `format.ts` |

## 2. 云函数映射（32 / 32）

统一调用协议：`POST /api/invoke`，请求体 `{ "name": "actionName", "data": { ... } }`，需要登录的 action 携带 `Authorization: Bearer <token>`。

| 原云函数 | API action / 实现 | 备注 |
|---|---|---|
| `login` | `auth.guest`、`login`、`loginWithCode`（`server/auth.js`） | 保留服务端账号标识语义，替换为 Bearer 会话 |
| `register` | `register`（`server/account.js`） | 保留学生角色不可提权、已有角色不改写规则 |
| `updateProfile` | `updateProfile`（`server/account.js`） | 保留角色字段白名单与老师改名同步班级名 |
| `myClass` | `myClass`（`server/account.js`） | 保留学生脱敏、教师团队、待审、退班、多班列表 |
| `createClass` | `createClass`（`server/classes.js`） | 唯一邀请码、最多 10 班、可选教师审核闸门 |
| `joinClass` | `joinClass`（`server/classes.js`） | 邀请码限流、老师不可被降级、切班清统计缓存 |
| `applyJoinClass` | `applyJoinClass`（`server/classes.js`） | 单待审申请、10 班上限、邀请码限流 |
| `manageTeachers` | `manageTeachers`（`server/classes.js`） | approve / reject / remove / transfer，仅当前班班主任 |
| `switchClass` | `switchClass`（`server/classes.js`） | 只允许 `classIds` 中的班级 |
| `saveTimetable` | `saveTimetable`（`server/classes.js`） | 固定 5×8、单格 10 字、仅老师 |
| `quitClass` | `quitClass`（`server/classes.js`） | leave / cancel / approveQuit / rejectQuit / kick / dissolve |
| `getClassByCode` | `getClassByCode`（`server/classes.js`） | 只读解析、邀请码限流 |
| `assignHomework` | `assignHomework`（`server/homework.js`） | 标题 100 字、要求 2000 字 |
| `listHomework` | `listHomework`（`server/homework.js`） | 老师进度 / 提交详情，学生状态 / 批改 / 迟交 |
| `submitHomework` | `submitHomework`（`server/homework.js`） | 最多 3 图、只收 `/uploads/`、首次提交决定迟交 |
| `deleteHomework` | `deleteHomework`（`server/homework.js`） | 事务中同时删除提交记录 |
| `gradeHomework` | `gradeHomework`（`server/homework.js`） | 0–100 取整，可清空撤销，评语 200 字 |
| `studentProfile` | `studentProfile`（`server/homework.js`） | 最近 10 场成绩、本班作业统计、最近 10 条点评 |
| `createExam` | `createExam`（`server/exams.js`） | 满分 1–1000、科目去重、默认六科、缓存失效 |
| `deleteExam` | `deleteExam`（`server/exams.js`） | 仅班主任、未发布、无有效成绩 |
| `listExams` | `listExams`（`server/exams.js`） | 学生仅见已发布；老师含均分、分数条数、是否可删 |
| `getExamScores` | `getExamScores`（`server/exams.js`） | 仅本班老师 |
| `inputScores` | `inputScores`（`server/exams.js`） | 白名单学生、科目与满分校验、空值清除 |
| `setExamPublished` | `setExamPublished`（`server/exams.js`） | 仅本班老师，发布 / 撤回 |
| `myScores` | `myScores`（`server/exams.js`） | 当前在班学生统计、单科均分 / 排名、最近 8 场趋势 |
| `classStats` | `classStats`（`server/exams.js`） | 30 秒内存缓存、50 场考试、四项概览、四图数据 |
| `addReview` | `addReview`（`server/reviews.js`） | 500 字、类型白名单、仅本班学生 |
| `listReviews` | `listReviews`（`server/reviews.js`） | 老师看我写的，学生看我收到的，白名单字段 |
| `replyReview` | `replyReview`（`server/reviews.js`） | 只能回复本人点评，200 字上限 |
| `sendBroadcast` | `sendBroadcast`（`server/broadcasts.js`） | 按发送者当前班、每分钟 6 条限流 |
| `getBroadcast` | `getBroadcast`（`server/broadcasts.js`） | 按邀请码取最近一条、错误限流、成功清计数 |
| `tts` | `tts` 兼容 action + App 端 `expo-speech` | 大屏直接调用系统中文 TTS，不再依赖百度接口 |

图片上传：`POST /api/upload`（JSON：`mimeType` + `dataBase64`），返回 `/uploads/<random>.<ext>`；静态访问：`GET /uploads/<file>`。

## 3. 数据表映射

| 原 CloudBase 集合 | SQLite 表 | 关键约束 / 说明 |
|---|---|---|
| （微信身份） | `identities`、`sessions` | 访客与用户账号标识、恢复码、Bearer 会话 |
| `users` | `users` | `openid` 唯一，`classIds` 存 JSON，保留申请 / 退班字段 |
| `classes` | `classes` | `inviteCode` 唯一，`timetable` 存 5×8 JSON |
| `homeworks` | `homeworks` | 按 `classId + ts` 建索引 |
| `submissions` | `submissions` | `(homeworkId, studentOpenid)` 唯一 |
| `exams` | `exams` | `subjects` 存 JSON，`published` 为 0/1 |
| `scores` | `scores` | `(examId, studentOpenid)` 唯一，`scores` 存 JSON |
| `reviews` | `reviews` | 包含学生回复 `reply` / `replyTs` |
| `broadcasts` | `broadcasts` | 按 `classId + ts` 建索引 |
| `code_fails` | `code_fails` | 同一账号 10 分钟错 5 次锁 15 分钟 |
| `rate_limits` | `rate_limits` | `scope + openid + 分钟桶` 作为主键 |
| `tts_cache` | 不再需要 | 改为设备端 TTS |
| `class_stats` | 进程内 `Map`（30 秒 TTL） | 写成绩 / 建删考试 / 转班时立即失效 |

服务端没有开放直接数据库访问，App 只能经 `/api/invoke` 读写，因此保留了原项目「所有集合仅服务端可读写」的隔离模型。

## 4. 保留的业务规则

- 身份以服务端 `users` 为准；客户端传入的 `role`、`openid`、`classId` 不会修改权限归属
- 已完成注册的学生永远保持学生，不能通过再次注册或修改资料提权
- 教师加入已有班级必须由班主任同意；同意前读不到该班学生、成绩、作业、点评
- 多老师模型中 `classIds` 是成员资格、`classId` 是当前班级；所有老师接口只作用于当前班级
- 仅班主任可审核 / 移出教师、转让班主任、删除空考试；其他教学操作本班老师权限一致
- 学生仅能读取本人成绩、作业提交和点评；老师只能读取当前班数据
- 学生退班需要班主任审批；老师退班立即生效；班主任必须先转让或解散空班
- 解散班级要求无学生、无其他老师、无考试、无作业，并清理悬空申请
- 邀请码 10 分钟内错 5 次锁 15 分钟；广播每分钟最多 6 条
- 成绩录入只接受本班学生和考试已建科目，分数必须在 `0..fullScore` 内；空值清除
- 发布成绩前学生看不到；已发布或有成绩的考试不能删除；删除/撤回操作均校验角色和班级
- 作业首次提交时间决定迟交标记，后续修改保留首次迟交状态；老师撤回作业级联删除提交
- 文本长度上限：姓名 50/200、作业标题 100、作业要求/提交 2000、点评 500、回复 200、广播 200、课程单元格 10

## 5. 有意调整

| 事项 | 小程序版 | App 版 |
|---|---|---|
| 身份 | 微信 openid | 匿名访客标识 + `BG-XXXX-XXXX` 恢复码 + Bearer 会话 |
| 后端部署 | 微信云开发 | `server/` Node.js + SQLite，可本机或任意服务器运行 |
| 图片 | 云存储 `cloud://` | `/api/upload` 上传到 `server/data/uploads/` |
| 语音 | 百度 TTS 云函数 + 云存储音频 | 设备端 `expo-speech` 中文播报 |
| 成绩单 | Canvas 长图 | `expo-print` 生成 PDF + 系统分享 |
| 课程表 UI | 数据 5×8，页面表头与列数不一致 | 明确按 5 天 × 8 节存储与展示，交互方向一致 |
| 图表 | Canvas 手绘 | `react-native-svg` 声明式绘制 |
| 表单离开保护 | `wx.enableAlertBeforeUnload` | React Navigation `beforeRemove` + 确认弹窗 |

## 6. 可选的 CloudBase 数据迁移路径

若需要把旧小程序数据导入 App 后端，可按以下顺序处理（当前未包含自动导入脚本）：

1. 从 CloudBase 导出 `classes`，把 `_id` 映射为 `id`，`studentCount` 忽略，`expectedCount` 保留
2. 导出 `users`，把 `_id` 映射为 `id`；若希望原用户继续登录，需要为每个用户生成 `identities.recoveryCode`
3. 按原 `_id` 导出 `homeworks`、`exams`、`reviews`、`broadcasts`，JSON 数组字段直接序列化
4. 导出 `submissions` / `scores`，把云存储图片 `fileID` 下载后重新上传到 `/api/upload` 并替换为 `/uploads/...`
5. 时间戳保持毫秒整数，`published` / `late` / `verifiedTeacher` 转成 0/1

## Copyright

 Copyright (C) 2026 刘睦辰

 This program is free software: you can redistribute it and/or modify
 it under the terms of the GNU General Public License as published by
 the Free Software Foundation, either version 3 of the License, or
 (at your option) any later version.

 This program is distributed in the hope that it will be useful,
 but WITHOUT ANY WARRANTY; without even the implied warranty of
 MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 GNU General Public License for more details.

 You should have received a copy of the GNU General Public License
 along with this program.  If not, see <https://www.gnu.org/licenses/>.