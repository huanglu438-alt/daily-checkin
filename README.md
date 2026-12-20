# IELTS Studio 14.0

[正式版](https://huanglu438-alt.github.io/daily-checkin/) · GitHub Pages · iPhone Safari / 主屏幕

学习日在北京时间 10:00 切换。可在首页启用七天计划。正式站使用原路径、daily-checkin-v1 和原 IndexedDB 媒体库。升级时先在本机 snapshots 保存 upgrade:14.0，包含旧 localStorage、原数据库快照和语言。附件保留在原键下。发生存储错误时保留旧记录并停止保存。避免同时在旧标签页编辑。

Profile 支持完整 ZIP、JSON 和增量恢复。请将完整 ZIP 存到文件或 iCloud Drive。备份包含私密信息，请勿提交到 GitHub。其他来源的存储不会自动跨站迁移。导入先核对预览，合并后可回滚。若需恢复升级前的记录，请使用 Profile 的恢复升级前记录按钮。

GitHub Pages 只发布 index.html、studio.js、sw.js、manifest.webmanifest 和 icon.svg。ChatGPT 直连尚未在正式站启用。connection/ 保留独立的私有 Sites 服务及设备确认流程。可手动粘贴整理后的词汇、题库和练习反馈。

## Release and recovery

Run the tests listed in .github/workflows/verify.yml. Historical OCR test scripts were written for v13 only. No paid API or Supabase configuration is required.

Pre-release main: 91b3403453fef1754139c3782554ffffb3f64fe7. Keep all site origins, service worker scope and storage names intact. For rollback, prefer a forward fix retaining the v14 data reader. Before any downgrade export a complete ZIP. The pre-release shell cannot display newer study archives. Never reset browser storage.