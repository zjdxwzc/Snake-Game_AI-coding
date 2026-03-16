# 像素贪吃蛇（带增强效果）

这是一个纯前端的像素风贪吃蛇小游戏，包含：

- **穿墙模式**（从另一侧出现）
- **多种随机增益/减益糖果**（加速、减速、变长、缩短、反向控制）
- **可爱像素风蛇与水果**
- **可暂停 + 游戏结束提示**
- **简单 8bit 星舰穿越风格背景音乐**

## 运行方式

1. 打开 `index.html` 即可在浏览器中运行。
2. 使用方向键 / WASD 控制移动。
3. 空格：暂停/继续，死亡后按空格重开。

## 结构说明

- `index.html`：游戏界面与 UI
- `script.js`：游戏逻辑与渲染

---

如果要把它上传到 GitHub：

```bash
cd "C:/Users/pc/OneDrive/Desktop"
git init
git add .
git commit -m "Initial commit: pixel snake game"
# 在 GitHub 上创建一个新仓库，然后复制远程地址
git remote add origin <YOUR_GIT_URL>
git push -u origin main
```

如果还没安装 Git，可以先从 https://git-scm.com/ 下载并安装。
