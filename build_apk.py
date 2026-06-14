"""
MemoPro PWA → APK 打包工具
============================
使用 PWABuilder 在线服务将 PWA 打包为 Android APK。

使用步骤:
  1. 确保 memopro_pwa 目录下有完整的 PWA 文件
  2. 运行: python build_apk.py
  3. 脚本会启动本地服务器，并打开 PWABuilder
  4. 在 PWABuilder 中输入本地服务器 URL
  5. 下载生成的 APK

或者，将整个 memopro_pwa 目录部署到任何静态托管服务
（如 GitHub Pages、Vercel、Netlify），然后在 PWABuilder 中输入公开 URL。
"""

import os
import sys
import zipfile
import http.server
import socketserver
import webbrowser
import threading
import json
import shutil

PWA_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_DIR = os.path.join(PWA_DIR, 'output')
PORT = 8888

def create_release_zip():
    """创建发布用的 ZIP 包"""
    os.makedirs(OUTPUT_DIR, exist_ok=True)
    zip_path = os.path.join(OUTPUT_DIR, 'memopro_pwa.zip')
    
    with zipfile.ZipFile(zip_path, 'w', zipfile.ZIP_DEFLATED) as zf:
        for root, dirs, files in os.walk(PWA_DIR):
            # 排除 output 目录
            dirs[:] = [d for d in dirs if d not in ('output', '__pycache__', '.git')]
            for file in files:
                if file.endswith('.py') and file != 'build_apk.py':
                    continue
                filepath = os.path.join(root, file)
                arcname = os.path.relpath(filepath, PWA_DIR)
                zf.write(filepath, arcname)
    
    print(f'[OK] Release ZIP: {zip_path}')
    return zip_path

def start_server():
    """启动本地 HTTP 服务器"""
    os.chdir(PWA_DIR)
    handler = http.server.SimpleHTTPRequestHandler
    
    with socketserver.TCPServer(("", PORT), handler) as httpd:
        print(f'[OK] Local server: http://localhost:{PORT}')
        print(f'[>>] Open this URL in PWABuilder to generate APK')
        httpd.serve_forever()

def main():
    print('=' * 50)
    print('  MemoPro PWA → APK Builder')
    print('=' * 50)
    print()
    
    # 检查必需文件
    required = ['index.html', 'manifest.json', 'sw.js', 'css/style.css', 'js/app.js']
    missing = [f for f in required if not os.path.exists(os.path.join(PWA_DIR, f))]
    if missing:
        print('[ERROR] Missing files:')
        for f in missing:
            print(f'  - {f}')
        sys.exit(1)
    
    # 创建 ZIP 包
    create_release_zip()
    
    print()
    print('=' * 50)
    print('  如何生成 APK:')
    print('=' * 50)
    print()
    print('  方法一 (推荐): 在线 PWABuilder')
    print('  1. 打开 https://www.pwabuilder.com/')
    print('  2. 输入你的 PWA URL (需公网可访问)')
    print('  3. 点击 "Package for Stores"')
    print('  4. 选择 Android → 下载 APK')
    print()
    print('  方法二: 使用本地服务器 + ngrok')
    print('  1. 安装 ngrok: https://ngrok.com/')
    print('  2. 运行: ngrok http 8888')
    print('  3. 将 ngrok 提供的 URL 输入 PWABuilder')
    print()
    print('  方法三: 部署到 GitHub Pages')
    print('  1. 将 memopro_pwa 目录推到 GitHub')
    print('  2. 开启 GitHub Pages')
    print('  3. 将 Pages URL 输入 PWABuilder')
    print()
    
    # 启动本地服务器
    print(f'Starting local server on port {PORT}...')
    print(f'Visit: http://localhost:{PORT}')
    print('Press Ctrl+C to stop')
    print()
    
    try:
        start_server()
    except KeyboardInterrupt:
        print('\nServer stopped.')

if __name__ == '__main__':
    main()
