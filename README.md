# 答题系统

一个前后端分离的答题活动系统，支持普通用户答题和管理员题目管理功能。

## 技术栈

### 后端
- **FastAPI** - 现代化的 Python Web 框架
- **SQLite** - 轻量级数据库
- **JWT** - 管理员身份认证

### 前端
- **React** - 用户界面库
- **Tailwind CSS** - 实用优先的 CSS 框架
- **Vite** - 快速的前端构建工具
- **React Router** - 路由管理

## 功能特性

### 普通用户功能（无需登录）
- ✅ 首页按后台选定的“当前官网活动”动态展示
- ✅ 每场官网活动拥有固定链接，主页切换后旧链接继续有效
- ✅ 浏览所有题目
- ✅ 按类型筛选题目（演唱会/Vlog/通用）
- ✅ 在线答题并即时查看结果
- ✅ 查看参考资源链接
- ✅ 题目导航（上一题/下一题）

### 管理员功能（需要登录）
- ✅ 管理员登录认证
- ✅ Access Token（1 天）+ Refresh Token（30 天）自动续期
- ✅ RBAC 角色权限管理（账号 → 角色 → 权限）
- ✅ 可按角色分别授予题目管理、账号权限、主页活动管理和现场答题权限
- ✅ 答题活动管理（草稿、开始、暂停切换、结束）
- ✅ 官网活动管理（复制、编辑、预览、设为主页、归档）
- ✅ 每场活动独立选择题目，并保存每道题的独立随机/隐藏统计
- ✅ 查看题目统计信息
- ✅ 创建新题目
- ✅ 编辑现有题目
- ✅ 删除题目
- ✅ 完整的 CRUD 操作
- ✅ **Excel 批量导入导出** - 支持批量创建、更新题目（详见 [Excel 格式说明](docs/EXCEL_FORMAT.md)）
- ✅ **装柜规划** - 单柜 3D 自动排柜（从柜内到柜门逐面堆叠，同一位置高优先级优先，末端最多 5 列按高/大件在下重排，最后整柜向柜内压紧，余货才侧放，最多 1000 个纸箱）、本地保存、PDF/Excel 导出（登录后台即可使用，详见 [装柜规划说明](docs/CONTAINER_LOADING.md)）

## 项目结构

```
feiyinluguo2/
├── .env.example             # 根目录环境变量模板
├── backend/                 # 后端目录
│   ├── main.py             # FastAPI 主应用
│   ├── models.py           # Pydantic 数据模型
│   ├── database.py         # 数据库操作
│   ├── auth.py             # JWT 认证
│   ├── questions.json      # 题目数据（可选）
│   ├── requirements.txt    # Python 依赖
│   └── quiz.db            # SQLite 数据库（自动生成）
│
└── frontend/               # 前端目录
    ├── src/
    │   ├── pages/
    │   │   ├── QuizPage.jsx          # 答题页面
    │   │   ├── AdminLogin.jsx        # 管理员登录
    │   │   └── AdminDashboard.jsx    # 管理员控制台
    │   ├── App.jsx                   # 主应用组件
    │   ├── api.js                    # API 请求封装
    │   ├── main.jsx                  # 入口文件
    │   └── index.css                 # 全局样式
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── tailwind.config.js
```

## 快速开始

### 环境要求
- Python 3.8+
- Node.js 16+
- npm 或 yarn

### 后端启动

1. 在项目根目录创建本地环境文件（首次运行）：
```bash
cp .env.example .env
```

2. 进入后端目录：
```bash
cd backend
```

3. 安装 Python 依赖：
```bash
pip install -r requirements.txt
```

4. 启动后端服务：
```bash
python main.py
```

后端将在 `http://localhost:8000` 运行

### 前端启动

1. 进入前端目录：
```bash
cd frontend
```

2. 安装依赖：
```bash
npm install
```

3. 启动开发服务器：
```bash
npm run dev
```

前端将在 `http://localhost:3000` 运行

## API 接口文档

### 公开接口

#### 获取所有题目（不含答案）
```
GET /api/questions
```

#### 获取单个题目（不含答案）
```
GET /api/questions/{question_id}
```

#### 提交答案
```
POST /api/answer
Body: {
  "question_id": "string",
  "answer": "string"
}
```

### 管理员接口（需要 Bearer Token）

#### 管理员登录
```
POST /api/admin/login
Body: {
  "username": "string",
  "password": "string"
}
```

登录成功会同时返回 `access_token` 和 `refresh_token`。业务接口只接受 Access Token；Access Token 有效期为 1 天，Refresh Token 有效期为 30 天。

#### 刷新双 Token
```
POST /api/admin/refresh
Body: {
  "refresh_token": "string"
}
```

Refresh Token 每次使用后都会轮换，旧 Token 不能重复使用。

#### 账号与权限管理（需要 `accounts.manage`）
```
GET    /api/admin/users
POST   /api/admin/users
PATCH  /api/admin/users/{admin_id}
PUT    /api/admin/users/{admin_id}/password
DELETE /api/admin/users/{admin_id}
```

默认角色包括 `super_admin`、`question_admin` 和 `quiz_operator`，也可以创建自定义角色。权限管理接口位于 `/api/admin/access/roles` 和 `/api/admin/access/permissions`。超级管理员角色作为系统恢复入口，始终拥有全部权限。

#### 答题活动（需要 `questions.manage`）
```
GET    /api/admin/activities
POST   /api/admin/activities
GET    /api/admin/activities/{activity_id}
PUT    /api/admin/activities/{activity_id}
DELETE /api/admin/activities/{activity_id}
POST   /api/admin/activities/{activity_id}/start
POST   /api/admin/activities/{activity_id}/pause
POST   /api/admin/activities/{activity_id}/end
```

同一时间只能有一个进行中的活动。开始另一个活动会自动暂停当前活动，切回时会继续使用原活动统计；活动结束后只读。现场答题页面通过 `GET /api/quiz/active-activity` 自动跟随当前活动，原有随机、隐藏、倒计时和答案判断逻辑保持不变。

#### 官网活动（公开读取；后台管理需要 `homepage.manage`）

公开接口：

```
GET /api/site-events
GET /api/site-events/current
GET /api/site-events/{slug}
```

管理接口：

```
GET    /api/admin/site-events
POST   /api/admin/site-events
PUT    /api/admin/site-events/{id}
POST   /api/admin/site-events/{id}/duplicate
POST   /api/admin/site-events/{id}/activate
POST   /api/admin/site-events/{id}/archive
DELETE /api/admin/site-events/{id}
```

根路径 `/` 始终展示后台选定的官网活动，首页不会向访客显示活动切换控件；每场已发布或归档活动仍可通过 `/events/{slug}` 独立访问。推荐在后台复制上一场活动，修改文案和物料后预览，再一键设为主页。详见 [官网活动管理说明](docs/HOMEPAGE_EVENTS.md)。

#### 获取所有题目（含答案）
```
GET /api/admin/questions
```

#### 创建题目
```
POST /api/admin/questions
Body: {
  "question": "string",
  "answer": "string",
  "resources": ["url1", "url2"],
  "tag": "concert" | "vlog" | "common"
}
```

#### 更新题目
```
PUT /api/admin/questions/{question_id}
Body: {
  "question": "string",
  "answer": "string",
  "resources": ["url1", "url2"],
  "tag": "concert" | "vlog" | "common"
}
```

#### 删除题目
```
DELETE /api/admin/questions/{question_id}
```

## 题目数据格式

```json
{
  "id": "unique_question_id",
  "question": "题目内容",
  "answer": "正确答案",
  "resources": ["参考资源URL1", "参考资源URL2"],
  "tag": "concert" | "vlog" | "common"
}
```

## 数据导入

如果 `backend/questions.json` 文件存在，系统会在首次启动时自动导入题目数据到数据库。

## 生产部署建议

当前生产环境的自动部署、数据持久化和回滚流程请参考 [生产部署文档](docs/DEPLOYMENT.md)。

1. **设置 JWT 密钥**: 在项目根目录 `.env` 中设置足够长的 `SECRET_KEY`
2. **维护管理员账号**: 使用现有超级管理员登录后台，通过“人员管理”创建和维护账号
3. **配置 CORS**: 在 `backend/main.py` 中指定允许的前端域名
4. **使用环境变量**: 将敏感配置移至环境变量
5. **使用生产级数据库**: 考虑使用 PostgreSQL 或 MySQL
6. **使用反向代理**: 配置 Nginx 作为反向代理

## 开发说明

### 添加新功能
- 后端：在 `main.py` 中添加新的路由
- 前端：在 `src/pages` 中创建新页面组件

### 修改样式
项目使用 Tailwind CSS，直接在组件中使用 utility classes。

## 许可证

MIT License

## 联系方式

如有问题，请提交 Issue。
