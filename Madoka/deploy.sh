#!/bin/bash

# Madoka API Key 代理系统 - 自动部署脚本
# 使用方法: sudo bash deploy.sh

set -e

echo "==================================="
echo "Madoka API Proxy 部署脚本"
echo "==================================="
echo ""

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# 检查是否为 root 用户
if [ "$EUID" -ne 0 ]; then
    echo -e "${RED}错误: 请使用 sudo 运行此脚本${NC}"
    exit 1
fi

# 配置变量
APP_DIR="/var/www/madoka-proxy"
DB_NAME="madoka_proxy"
DB_USER="madoka_user"
DB_PASS=""
JWT_SECRET=""
DOMAIN=""

# 函数：打印步骤标题
print_step() {
    echo -e "\n${GREEN}=== $1 ===${NC}\n"
}

# 函数：打印信息
print_info() {
    echo -e "${YELLOW}ℹ $1${NC}"
}

# 函数：打印成功
print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

# 函数：打印错误
print_error() {
    echo -e "${RED}✗ $1${NC}"
}

# 函数：确认
confirm() {
    read -p "$1 (y/n): " -n 1 -r
    echo
    [[ $REPLY =~ ^[Yy]$ ]]
}

# 步骤 1: 系统更新
print_step "步骤 1: 更新系统"
if confirm "是否更新系统包？"; then
    if command -v apt-get &> /dev/null; then
        apt update && apt upgrade -y
    elif command -v yum &> /dev/null; then
        yum update -y
    fi
    print_success "系统已更新"
else
    print_info "跳过系统更新"
fi

# 步骤 2: 安装依赖
print_step "步骤 2: 安装系统依赖"
if command -v apt-get &> /dev/null; then
    apt install -y curl git nginx mysql-server python3-certbot-nginx
elif command -v yum &> /dev/null; then
    yum install -y curl git nginx mysql-server
fi
print_success "系统依赖已安装"

# 步骤 3: 安装 Node.js
print_step "步骤 3: 安装 Node.js 18.x"
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_18.x | bash -
    apt install -y nodejs
    print_success "Node.js 已安装"
else
    print_info "Node.js 已安装，跳过"
fi

# 步骤 4: 安装 PM2
print_step "步骤 4: 安装 PM2"
if ! command -v pm2 &> /dev/null; then
    npm install -g pm2
    print_success "PM2 已安装"
else
    print_info "PM2 已安装，跳过"
fi

# 步骤 5: 配置数据库
print_step "步骤 5: 配置数据库"

# 询问数据库密码
read -sp "请输入数据库密码: " DB_PASS
echo ""

# 创建数据库和用户
mysql -u root -p << EOF
CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASS}';
GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost';
FLUSH PRIVILEGES;
EOF

if [ $? -eq 0 ]; then
    print_success "数据库已创建"
else
    print_error "数据库创建失败"
    exit 1
fi

# 步骤 6: 创建项目目录
print_step "步骤 6: 创建项目目录"
mkdir -p $APP_DIR
print_success "项目目录已创建: $APP_DIR"

# 步骤 7: 复制项目文件
print_step "步骤 7: 复制项目文件"
if [ -d "./server.js" ]; then
    cp -r ./* $APP_DIR/
    print_success "项目文件已复制"
else
    print_error "未找到项目文件，请确保在项目根目录运行此脚本"
    exit 1
fi

# 步骤 8: 生成 JWT Secret
print_step "步骤 8: 生成 JWT Secret"
JWT_SECRET=$(node -e "console.log(require('crypto').randomBytes(32).toString('hex'))")
print_success "JWT Secret 已生成"

# 步骤 9: 创建 .env 文件
print_step "步骤 9: 创建环境配置文件"
cat > $APP_DIR/.env << EOF
PORT=3002
NODE_ENV=production
DB_HOST=localhost
DB_USER=${DB_USER}
DB_PASSWORD=${DB_PASS}
DB_NAME=${DB_NAME}
JWT_SECRET=${JWT_SECRET}
JWT_EXPIRES_IN=24h
EOF
print_success ".env 文件已创建"

# 步骤 10: 初始化数据库表
print_step "步骤 10: 初始化数据库表"
mysql -u ${DB_USER} -p${DB_PASS} ${DB_NAME} < $APP_DIR/database.sql
if [ $? -eq 0 ]; then
    print_success "数据库表已初始化"
else
    print_error "数据库表初始化失败"
    exit 1
fi

# 步骤 11: 安装 Node.js 依赖
print_step "步骤 11: 安装 Node.js 依赖"
cd $APP_DIR
npm install --production
if [ $? -eq 0 ]; then
    print_success "依赖已安装"
else
    print_error "依赖安装失败"
    exit 1
fi

# 步骤 12: 配置 Nginx
print_step "步骤 12: 配置 Nginx"
read -p "请输入域名 (例如: api.yourdomain.com): " DOMAIN

if [ -z "$DOMAIN" ]; then
    print_error "域名不能为空"
    exit 1
fi

# 创建 Nginx 配置
cat > /etc/nginx/sites-available/madoka-proxy << 'EOF'
server {
    listen 80;
    server_name ${DOMAIN};

    location / {
        proxy_pass http://localhost:3002;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
EOF

# 启用配置
ln -sf /etc/nginx/sites-available/madoka-proxy /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
print_success "Nginx 已配置"

# 步骤 13: 配置防火墙
print_step "步骤 13: 配置防火墙"
if command -v ufw &> /dev/null; then
    ufw allow 80/tcp
    ufw allow 443/tcp
    ufw allow 22/tcp
    print_success "防火墙规则已添加 (UFW)"
elif command -v firewall-cmd &> /dev/null; then
    firewall-cmd --permanent --add-service=http
    firewall-cmd --permanent --add-service=https
    firewall-cmd --permanent --add-service=ssh
    firewall-cmd --reload
    print_success "防火墙规则已添加 (firewalld)"
fi

# 步骤 14: 启动服务
print_step "步骤 14: 启动服务"
cd $APP_DIR
pm2 start server.js --name madoka-proxy
pm2 save
pm2 startup
print_success "服务已启动"

# 步骤 15: 创建备份脚本
print_step "步骤 15: 创建备份脚本"
cat > $APP_DIR/backup.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/var/backups/madoka"
DATE=$(date +%Y%m%d_%H%M%S)
mkdir -p $BACKUP_DIR
mysqldump -u ${DB_USER} -p${DB_PASS} ${DB_NAME} | gzip > $BACKUP_DIR/madoka_$DATE.sql.gz
find $BACKUP_DIR -name "madoka_*.sql.gz" -mtime +7 -delete
echo "Backup completed: madoka_$DATE.sql.gz"
EOF
chmod +x $APP_DIR/backup.sh
print_success "备份脚本已创建"

# 步骤 16: 配置定时备份
print_step "步骤 16: 配置定时备份"
(crontab -l 2>/dev/null; echo "0 2 * * * $APP_DIR/backup.sh") | crontab -
print_success "定时备份已配置"

# 完成
print_step "部署完成！"
echo ""
echo -e "${GREEN}===================================${NC}"
echo -e "${GREEN}部署成功！${NC}"
echo -e "${GREEN}===================================${NC}"
echo ""
echo "服务信息:"
echo "  - 应用目录: $APP_DIR"
echo "  - 服务名称: madoka-proxy"
echo "  - 端口: 3002"
echo "  - 域名: $DOMAIN"
echo ""
echo "常用命令:"
echo "  - 查看状态: pm2 status"
echo "  - 查看日志: pm2 logs madoka-proxy"
echo "  - 重启服务: pm2 restart madoka-proxy"
echo "  - 停止服务: pm2 stop madoka-proxy"
echo ""
echo "下一步:"
echo "  1. 配置 HTTPS: sudo certbot --nginx -d $DOMAIN"
echo "  2. 添加上游 API Key: 访问 http://$DOMAIN/admin/upstream-keys"
echo "  3. 测试 API: curl http://$DOMAIN/"
echo ""
echo -e "${YELLOW}重要提示:${NC}"
echo "  - 请定期备份数据库"
echo "  - 请监控服务日志"
echo "  - 请定期更新系统和依赖"
echo ""
