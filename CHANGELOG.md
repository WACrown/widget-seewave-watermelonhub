# Changelog

## 0.2.4 - 2026-12-11

- 集市显示名称改为 `seewave-watermelonhub`。

## 0.2.3 - 2026-12-10

- 新应用图标：黑底 + 黄色正弦波，带柔和发光与细描边。
- 顶部品牌图标改为内联 SVG，颜色由 CSS 变量控制，切换黑白主题即时生效。
- 默认主题改为黑色。
- 复位改为单击回到数据初始状态（完整时间范围 + 自动适配），移除 `Shift + 复位`。
- README 界面预览改用 `preview.png`，移除 `images` 目录。

## 0.2.2 - 2026-12-10

- 「保存位置」改为「锁定 / 解锁」：锁定同时保存并固定 X 轴范围与各通道增益、位置。
- 锁定状态写入块属性（`lock: true`），重新打开挂件仍保持锁定。
- 锁定后隐藏所有按钮、数据信息与左侧控制条，只保留通道图例；画布禁止缩放/拖动/选区。
- 解锁后可继续编辑；复位恢复锁定时的保存值（含 X 轴），`Shift + 复位` 仍为自动适配。
- 数据按钮与锁定按钮改为图标。

## 0.2.1 - 2026-12-10

- 工具栏「在浏览器中打开」：按当前视图（X 范围 + 通道增益/位置）在新窗口打开。
- 数据源对话框补充 CSV 示例与单位说明。

## 0.2.0 - 2026-12-10

- Per-channel vertical gain (V/div) and position (div); fixed 8-division graticule.
- Removed Y-axis tick labels; per-channel V/div is shown in the legend.
- Channel selection by clicking a trace, the left zero marker, or the legend.
- Selected channel is ringed in the legend and drawn on top; exactly one channel is always selected.
- Legend click on an unselected channel selects it; on the selected channel toggles visibility.
- Move channels by dragging the left colored marker, or the `+` / `−` buttons in the left strip.
- `Shift`/`Ctrl` + wheel changes the selected channel's V/div; plain wheel still zooms time.
- Saved view stored in the block attribute `custom-seewave-view` (V/div and offset only).
- Reset restores the saved view and X axis; `Shift` + reset forces auto-fit.
- Double click reset removed; the strip buttons can be clicked rapidly without resetting. Reset is only on `↺`.
- Added an "open in browser" button: opens the current view in a new window (time range and per-channel gain/position are carried over via the URL).
- Range statistics moved into the top-right floating panel.
- Release package trimmed: `python build_package.py` now packs only runtime files plus the bazaar-required README (no screenshots, CHANGELOG or LICENSE in the zip).

## 0.1.0 - 2026-12-10

- Initial release.
- Multi-channel CSV waveform viewer for SiYuan widgets.
- Upload one CSV per widget, stored in `data/assets/<blockId>-seewave.csv`.
- Per-widget block attributes for asset association.
- Built-in fallback data when no CSV is associated.
- Frontend data format error state for invalid associated CSV files.
- Range selection statistics (time interval, per-channel max/min/average voltage).
- White theme; range statistics shown in a top-right floating panel without resizing the chart.
- Added a black/white theme toggle (moon/sun icon) in the toolbar, persisted in localStorage.
