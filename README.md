# Dario Daily（达选）

Daily quotes from Dario Amodei — built with an unofficial Anthropic-inspired aesthetic, mood-matched Dario stickers, community reflections, and one-tap vertical share cards.

> Unofficial fan tribute. Not affiliated with Anthropic.

## 快速替换你的素材

1. **语录数据**：将 DeepSeek 生成的 JSON 直接覆盖到 `src/data/quotes.json`。
2. **Dario 表情包**：将生图软件生成的 6 张透明底 PNG 放入 `public/stickers/`：
   - `optimistic.png`（眼里有光达）
   - `worried.png`（扶额忧虑达）
   - `geek.png`（推眼镜达）
   - `calm.png`（温和坚定达）
   - `shrug.png`（无奈摊手达）
   - `visionary.png`（画大饼达）

## 本地运行

```bash
pnpm install
pnpm dev
```

本地开发无后端时，评论与 Dario 表情贴纸会自动降级为 `localStorage` 预览模式。

## 部署到 Cloudflare Pages + D1

1. 在 Cloudflare Dashboard 连接 GitHub 仓库 `feolhn/dario-daily`：
   - Build command: `pnpm build`
   - Build output directory: `dist`
2. 创建一个 Cloudflare D1 数据库（如 `dario-daily-db`），执行 `schema.sql` 建表：
   ```bash
   npx wrangler d1 execute dario-daily-db --remote --file=./schema.sql
   ```
3. 在 Cloudflare Pages 项目的 **Settings → Bindings** 添加 D1 绑定，Variable name 填 `DB`，重新部署即可自动切换为全站云端评论与贴纸同步。
