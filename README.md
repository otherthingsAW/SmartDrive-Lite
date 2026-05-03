# SmartDrive-Lite

一个轻量级云盘管理控制台，支持文件上传、标签化管理、自动清理规则等功能。

## 技术栈

### 后端
- **Python**: 3.8+
- **Web Framework**: Flask 3.0
- **ORM**: SQLAlchemy
- **数据库**: SQLite (可配置为其他关系型数据库)

### 前端
- **React**: 18.2
- **构建工具**: Vite 5.0
- **UI 组件库**: Ant Design 5.0
- **HTTP 客户端**: Axios

## 项目结构

```
SmartDrive-Lite/
├── backend/                    # 后端代码
│   ├── app.py                  # Flask 应用入口
│   ├── config.py               # 配置文件
│   ├── models.py               # 数据库模型
│   ├── requirements.txt        # Python 依赖
│   ├── pytest.ini              # pytest 配置
│   └── tests/                  # 单元测试
│       ├── __init__.py
│       └── test_api.py         # API 测试
├── frontend/                   # 前端代码
│   ├── index.html              # HTML 入口
│   ├── vite.config.js          # Vite 配置
│   ├── package.json            # Node.js 依赖
│   └── src/
│       ├── main.jsx            # React 入口
│       ├── App.jsx             # 主应用组件
│       ├── index.css           # 全局样式
│       ├── api/
│       │   └── index.js        # API 服务
│       └── components/         # React 组件
│           ├── FileList.jsx    # 文件列表（瀑布流）
│           ├── FileUpload.jsx  # 文件上传
│           ├── StorageInfo.jsx # 存储信息展示
│           ├── TagManager.jsx  # 标签管理
│           └── Settings.jsx    # 设置页面
├── .gitignore
└── README.md
```

## 核心功能

### 文件管理
- **文件上传**: 支持多种文件格式，单个文件最大 500MB
- **元数据修改**: 支持修改文件名、描述、标签
- **物理删除**: 彻底删除文件及元数据
- **搜索功能**: 按文件名、描述搜索文件

### 动态标签管理
- **多对多关联**: 文件与标签之间的多对多关系
- **标签创建/编辑/删除**: 完整的标签 CRUD 操作
- **按标签过滤**: 支持通过标签筛选文件
- **自定义颜色**: 为标签设置自定义颜色

### 用户设置
- **存储配额**: 设置最大存储空间（GB）
- **自动清理**: 启用后自动删除超过指定天数的文件
- **清理规则**: 可配置自动清理的时间阈值

### 查询优化
- **分页查询**: 支持传统的分页方式
- **游标查询**: 支持瀑布流场景的游标查询
- **标签过滤**: 按一个或多个标签过滤文件
- **搜索查询**: 全文搜索文件名和描述

## 安装和运行

### 后端安装

```bash
cd backend

# 创建虚拟环境（推荐）
python -m venv venv

# Windows 激活虚拟环境
venv\Scripts\activate

# 安装依赖
pip install -r requirements.txt

# 运行应用
python app.py
```

后端服务将在 `http://localhost:5000` 启动。

### 前端安装

```bash
cd frontend

# 安装依赖
npm install

# 开发模式运行
npm run dev
```

前端应用将在 `http://localhost:3000` 启动，并自动代理 API 请求到后端。

## 运行测试

### 后端测试

```bash
cd backend

# 确保虚拟环境已激活
pytest -v

# 或者查看详细的测试覆盖率
pytest -v --cov=.
```

测试覆盖了以下场景：
- 标签的创建、读取、更新、删除
- 文件的上传、读取、更新、删除
- 文件与标签的多对多关联
- 分页查询和游标查询
- 标签过滤和搜索功能
- 存储配额验证
- 自动清理设置
- 边界情况和错误处理

## API 接口文档

### 文件接口

#### 上传文件
```
POST /api/files
Content-Type: multipart/form-data

参数：
- file: 文件对象
- tags: 标签列表（可选，可重复）

响应：
{
  "message": "File uploaded successfully",
  "file": { ... }
}
```

#### 获取文件列表（分页）
```
GET /api/files?page=1&per_page=20&tag_ids=1,2&search=文档

参数：
- page: 页码（默认 1）
- per_page: 每页数量（默认 20）
- tag_ids: 标签 ID 列表（可选，可重复）
- search: 搜索关键词（可选）

响应：
{
  "files": [...],
  "page": 1,
  "per_page": 20,
  "total": 100,
  "pages": 5,
  "has_next": true,
  "has_prev": false
}
```

#### 获取文件列表（游标）
```
GET /api/files?cursor=2024-01-01T00:00:00&per_page=20

参数：
- cursor: 游标（上一次查询返回的 next_cursor）
- per_page: 每次获取数量

响应：
{
  "files": [...],
  "next_cursor": "2024-01-02T00:00:00",
  "has_more": true
}
```

#### 获取单个文件
```
GET /api/files/:id
```

#### 更新文件
```
PUT /api/files/:id
Content-Type: application/json

参数：
- name: 新文件名（可选）
- description: 描述（可选）
- tags: 标签列表（可选）
```

#### 删除文件
```
DELETE /api/files/:id
```

### 标签接口

#### 获取所有标签
```
GET /api/tags
```

#### 创建标签
```
POST /api/tags
Content-Type: application/json

参数：
- name: 标签名称
- color: 标签颜色（默认 #3498db）
```

#### 更新标签
```
PUT /api/tags/:id
Content-Type: application/json

参数：
- name: 新名称（可选）
- color: 新颜色（可选）
```

#### 删除标签
```
DELETE /api/tags/:id
```

### 设置接口

#### 获取设置
```
GET /api/settings

响应：
{
  "settings": {
    "storage_quota_gb": 10,
    "auto_cleanup_days": 30,
    "auto_cleanup_enabled": false,
    ...
  },
  "storage_usage_bytes": 104857600,
  "storage_usage_gb": 0.1
}
```

#### 更新设置
```
PUT /api/settings
Content-Type: application/json

参数：
- storage_quota_gb: 存储配额（GB）
- auto_cleanup_enabled: 是否启用自动清理
- auto_cleanup_days: 自动清理天数（启用时必需）
```

#### 获取存储信息
```
GET /api/storage

响应：
{
  "used_bytes": 104857600,
  "used_gb": 0.1,
  "quota_bytes": 10737418240,
  "quota_gb": 10,
  "available_bytes": 10632560640,
  "available_gb": 9.9,
  "file_count": 5,
  "auto_cleanup_enabled": false,
  "auto_cleanup_days": null
}
```

## 数据库模型

### File（文件）
- `id`: 主键
- `name`: 显示名称
- `original_name`: 原始文件名
- `file_path`: 物理存储路径
- `file_size`: 文件大小（字节）
- `file_type`: 文件类型分类
- `mime_type`: MIME 类型
- `description`: 描述
- `upload_date`: 上传时间
- `last_modified`: 最后修改时间
- `expiration_date`: 过期时间（可选）
- `is_deleted`: 软删除标记

### Tag（标签）
- `id`: 主键
- `name`: 标签名称（唯一）
- `color`: 标签颜色
- `created_at`: 创建时间

### UserSettings（用户设置）
- `id`: 主键
- `storage_quota_gb`: 存储配额（GB）
- `auto_cleanup_days`: 自动清理天数
- `auto_cleanup_enabled`: 是否启用自动清理
- `last_updated`: 最后更新时间

### file_tags（关联表）
多对多关系表，连接 File 和 Tag

## 注意事项

1. **文件存储**: 默认情况下，文件存储在 `backend/uploads/` 目录下
2. **数据库**: 使用 SQLite，数据库文件为 `backend/smartdrive.db`
3. **文件大小限制**: 单个文件最大 500MB，可在 `config.py` 中修改
4. **支持的文件类型**: 可在 `config.py` 中的 `ALLOWED_EXTENSIONS` 配置

## 生产环境部署建议

1. **数据库**: 迁移到 PostgreSQL 或 MySQL
2. **文件存储**: 使用云存储服务（如 AWS S3、阿里云 OSS）
3. **反向代理**: 使用 Nginx 作为反向代理
4. **HTTPS**: 配置 SSL 证书
5. **CORS**: 根据实际域名配置 CORS 策略
6. **SECRET_KEY**: 设置强随机的 SECRET_KEY

## 许可证

MIT License
