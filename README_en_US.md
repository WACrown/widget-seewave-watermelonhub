# widget-seewave-watermelonhub

A multi-channel waveform viewer widget for SiYuan.

## Screenshots

Light theme:

![Light theme](images/preview-light.png)

Dark theme:

![Dark theme](images/preview-dark.png)

## Features

- Display up to 6 channels from a CSV file
- Fixed 8-division vertical graticule; no Y-axis numbers
- Per-channel vertical gain (V/div) and position (div), shown in the legend
- Select a channel by clicking a trace, the colored zero marker, or the legend
- Drag the colored marker to move a channel; use the `+` / `−` buttons in the left strip for fine steps
- `Shift`/`Ctrl` + wheel changes the selected channel's V/div; plain wheel zooms time
- Left-drag for a time range; the top-right panel shows Δt, per-channel max / min / average
- Lock / unlock saves and freezes the whole view (X range + per-channel gain and position). While locked, all buttons, data info and left controls are hidden; only the channel legend remains. The lock state is stored in the block attribute.
- Reset restores the locked view (X range included); `Shift` + reset forces auto-fit
- Black/white theme toggle and a 90% fullscreen overlay
- Upload one CSV per widget; the file is stored in `data/assets/<blockId>-seewave.csv`
- Built-in fallback data and a clear data-format-error state

## CSV format

```csv
TIME,CH1,CH2,CH3,CH4,CH5,CH6
-0.002,0,1,2,3,4,5
-0.001,0.1,1.1,2.1,3.1,4.1,5.1
```

- `TIME` and at least one `CH1`–`CH6` column are required
- Missing channels are hidden
- `CHx Peak Detect` and other columns are ignored
- Full Tek CSV files with metadata preamble are supported

See `README.md` for Chinese documentation.
