# widget-seewave-watermelonhub

Seewave 多通道波形挂件，用于在思源笔记中查看 CSV 示波器数据。

## 界面预览

白色主题：选择区间后右上角显示 Δt 与每通道统计，左侧彩色标记是通道的 0V 位置。

![白色主题](images/preview-light.png)

黑色主题：悬停查看某时刻各通道电压，通道可独立调整增益与垂直位置。

![黑色主题](images/preview-dark.png)

## 功能

- 最多同时显示 6 个通道：CH1～CH6，CSV 中没有对应列时不显示
- 固定 8 格纵向栅格，不再显示 Y 轴数值；每通道独立增益（V/div）与垂直位置
- 图例显示每通道的 V/div，例如 `● CH1 500.0 mV/div`
- 通道始终有一个选中项，选中的图例带描边，曲线画在最上层
- 选择通道：点击波形曲线、左侧彩色箭头，或点击图例
- 移动通道：上下拖动左侧箭头；或用条带顶部的 `＋` / 底部的 `−` 微调（0.25 格 / 次，可长按连发）
- 电压缩放：`Shift` / `Ctrl` + 滚轮，作用于选中通道；或点工具栏 `Y − / +`
- 时间缩放：普通滚轮，或点工具栏 `t − / +`
- 区间统计：左键拖动选择时间区间，右上角浮窗显示 Δt 与每通道最大 / 最小 / 平均电压；左键单击取消
- 悬停查看该时刻电压，不锁定
- `↺` 复位：恢复锁定时的保存值（X 轴范围 + 通道增益与位置）；`Shift + ↺` 强制恢复自动适配
- 「锁定 / 解锁」：锁定后保存并固定当前视图（X 轴范围 + 各通道增益与位置），同时隐藏所有按钮、数据信息与左侧控制条，只保留通道图例；锁定状态会写入块属性，重新打开仍保持
- 在浏览器中打开：新窗口按当前视图（X 时间范围 + 各通道增益与位置）放大查看
- 黑色 / 白色主题切换（月亮 / 太阳图标），主题记录在 localStorage

## 颜色

| 通道 | 浅色主题 | 深色主题 |
|---|---|---|
| CH1 | 琥珀 | 黄色 |
| CH2 | 青蓝 | 青色 |
| CH3 | 紫 | 紫 |
| CH4 | 绿 | 绿 |
| CH5 | 橙 | 橙 |
| CH6 | 品红 | 粉 |

## 数据存储

每个挂件实例只关联一份 CSV，使用挂件所在块的 ID 作为唯一标识：

- 资源文件：`data/assets/<blockId>-seewave.csv`
- 块属性：
  - `custom-seewave-asset`：`assets/<blockId>-seewave.csv`
  - `custom-seewave-name`：上传时的原始文件名
  - `custom-data-assets`：同一资源路径，便于思源识别关联资源
  - `custom-seewave-view`：锁定时保存的完整视图，JSON，例如
    ```json
    {"v":2,"lock":true,"x":[-0.001,0.004],"ch":{"1":{"vpd":0.5,"off":0},"2":{"vpd":1,"off":0.5}}}
    ```
    `x` 是锁定时的时间范围（秒），`vpd` 是 V/div，`off` 是垂直偏移（单位：格），`lock` 表示是否处于锁定状态

上传新文件会覆盖当前挂件关联的 CSV。点击「使用内置数据」会清除数据关联并回到内置数据；位置属性独立保留。

默认无数据或没有块 ID（例如独立预览）时显示内置数据（当前内置数据来自 `T0003ALL.CSV` 的 CH1/CH2）。如果关联的 CSV 格式错误或无法解析，页面会显示「数据格式错误」。

## CSV 格式

只读取以下列头：

```csv
TIME,CH1,CH2,CH3,CH4,CH5,CH6
-0.002,0,1,2,3,4,5
-0.001,0.1,1.1,2.1,3.1,4.1,5.1
0,0.2,1.2,2.2,3.2,4.2,5.2
```

说明：

- `TIME` 和至少一个 `CH1`～`CH6` 列必须存在
- **单位**：`TIME` 为秒（s），必须按秒填写；`CH1～CH6` 为伏特（V）
- 支持科学计数法，如 `1.6e-07`、`-2.5e-03`
- 列顺序不限，缺失的通道自动隐藏
- `CH1 Peak Detect` 等其它列会自动忽略
- 支持完整 Tek CSV（包含 `Model`、`Sample Interval` 等前缀元数据行）
- 支持逗号、Tab、分号分隔
- 时间列使用 CSV 中的实际时间值

## 安装 / 开发

将整个 `widget-seewave-watermelonhub` 文件夹放到思源工作空间的 `data/widgets/` 下，然后在笔记中通过 `/挂件` 选择「Seewave 波形挂件」。

本挂件是纯静态 HTML/JS，无需构建：

- `index.html`：挂件界面与样式
- `app.js`：解析、绘制、交互、思源 API 对接
- `builtin-data.js`：内置兜底 CSV
- `widget.json`：挂件元信息

发布包用 `python build_package.py` 生成，只包含运行所需文件和集市要求的 `README`，不含仓库里的截图与 CHANGELOG：

```
widget.json  index.html  app.js  builtin-data.js
icon.png     preview.png README.md README_en_US.md
```

独立调试时，如果不通过思源打开，会因为没有挂件块 ID 而显示内置数据，上传与保存功能不可用。联调时可以在 URL 中附加 `?blockId=<blockId>` 模拟挂件块。

## 依赖的思源 API

- `POST /api/attr/getBlockAttrs`
- `POST /api/attr/setBlockAttrs`
- `POST /api/file/getFile`
- `POST /api/file/putFile`

## License

MIT
