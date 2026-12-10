# Changelog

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
