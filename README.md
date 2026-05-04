# 储能路线综合评估测算网站

这是一个静态版储能评估网站，同事可以在电脑或手机浏览器中填写数据，查看实时评估结果，并通过浏览器打印功能导出 PDF。数据只保存在填写人自己的浏览器中，不上传到服务器。

## 本地运行

```powershell
npm install
npm run dev
```

打开终端提示的本地地址即可预览。

## 打包检查

```powershell
npm run build
npm run preview
```

## 部署到 Vercel

1. 将项目推送到 GitHub。
2. 在 Vercel 导入该仓库。
3. Framework Preset 选择 `Vite`。
4. Build Command 使用 `npm run build`。
5. Output Directory 使用 `dist`。
6. 部署完成后，把 Vercel 网址发给同事。

## 使用说明

- 页面会自动保存到当前浏览器，刷新后仍会保留填写内容。
- 点击“清空重填”会恢复默认值。
- 点击“导出 PDF”会打开系统打印窗口，选择“另存为 PDF”即可。
- 手机端也可以填写和导出，具体保存入口取决于手机浏览器和系统版本。
