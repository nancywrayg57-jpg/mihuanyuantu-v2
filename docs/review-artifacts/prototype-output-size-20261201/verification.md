# V3 原型：平台目标尺寸与处理报告一致性验证

- 日期：2026-12-01（Asia/Shanghai）
- 授权：管理员“按修正方向实施”；仅修改原型，正式业务代码仍暂停。
- 开发机：`hbs@192.168.89.128`
- 目录：`/home/hbs/hbs-projects/mihuanyuantu-v2`
- 预览：<http://192.168.89.128:8765/index.html?v=20261201-size2>
- 交付形态：开发机未提交的原型工作区修正；未提交、推送、合并或发布业务代码。

## 修正内容

1. 提交批次时按所选 `recipeId` 冻结规格快照；目标宽高、版本、体积上限不随之后编辑/删除规格而变化。
2. 模拟处理结果单独记录 `outputImage`；成图 EXIF 的 `ExifImageWidth/Height`、`ImageWidth/Height` 与目标尺寸一致，保留源样张参数。
3. 页面、JSON 和 PDF 文本统一使用成图尺寸；同时展示目标尺寸及“原型模拟”。不再用相机样张分辨率冒充成图尺寸。
4. 尺寸、EXIF 尺寸、实际文件体积存在不一致时不显示通过；未测量文件体积或缺少旧批次规格/输出记录时为待核验。
5. 报告弹窗、审图详情、缓存旧报告统一兼容；快速查看的尺寸灯和 L1 汇总读取同一报告结论。
6. 无效目标尺寸在冻结积分前拒绝；缺规格快照的旧排队任务安全失败并释放冻结积分。

## 文件范围

- `prototype/v3/js/store-fulldemo.js`
- `prototype/v3/js/mock-engine.js`
- `prototype/v3/js/ui-helpers.js`
- `prototype/v3/js/views/review.js`
- `prototype/v3/index.html`（对应脚本缓存版本）
- `prototype/v3/tests/output-size.test.cjs`

既有暂存区和其他原型改动保留。业务目录 `aojuai-main/` 对开发机当前 HEAD 的 diff 为空。

## 返修与验证

- 第1轮 / 上限3轮：补齐普通 EXIF 宽高标签校验及旧报告详情入口兼容；9项回归通过。
- 第2轮 / 上限3轮：实际浏览器发现侧栏 L1 仍显示“通过”，改为与报告同步；新增缓存灯状态回归。
- 本地及开发机 `node --test prototype/v3/tests/output-size.test.cjs`：**10/10 通过**。
- 开发机 Node：`v22.22.1`。
- 开发机 `git diff --check`：通过。
- 开发机 `git diff --quiet HEAD -- aojuai-main`：通过，正式业务目录无改动。
- 原始测试输出：`remote-regression.txt`。
- 写入前逐文件核对 SHA-256，备份第1轮状态后更新；保留既有暂存内容。
- 第2轮备份：`/tmp/mihuanyuantu-size-round2-20261201T111117Z`；首次修正前的既有文件快照另保存在本机会话临时目录 `mihuanyuantu-prototype-size-fix-20261201/before/`。

## 实际浏览器证据

通过开发机 HTTP 预览、原型演示账号、示例 URL 条目验证，未调用真实图片处理后端：

| 场景 | 观察结果 |
| --- | --- |
| Amazon 新批次 | 报告 `RPT-20261201-9JR5`，目标/成图/EXIF 分辨率均为 `2000×2000` |
| 已缓存 Amazon 报告刷新后进入详情 | 报告 ID 保留，快速查看 L1 与完整报告均为“待核验” |
| Temu 新批次 | 报告 `RPT-20261201-9U3D`，目标/成图均为 `1200×1200` |
| 尺寸 / 体积 | 明确显示“模拟成图”“实际文件体积未测量”，不显示该项已通过 |
| 桌面报告与详情 | 可正常打开，截图在本会话浏览器工具输出中 |
| 390×844 视口 | 报告弹窗可查看、可滚动；主工作台为存量桌面布局，窄屏拥挤，不标为移动适配通过 |
| 控制台 | 本次浏览器会话未捕获 error 日志 |

## 验证边界与存量差异

- 本次只修正前端原型的尺寸数据链、兼容及展示。没有对真实 JPEG/PNG 执行缩放、编码、EXIF 回读或文件体积测量；不代表正式图片处理业务完成或通过验收。
- Temu 原型演示规格目前体积上限为 **5 MB**，现行 PRD `US-001` 验收口径为 **<3 MB**；本次未调整该存量规则。该演示常量不得作为正式业务验收政策。
- 海外节点任务延期口径不变；本次未测海外节点或真实检测。
- 单一总积分、账号级偏好决策不变；未派发下一业务 Issue，正式业务代码改动仍暂停。

<Handoff_State>
Target: 管理员 / 后续原型维护者
Completed: 开发机原型尺寸与报告一致性修正；第2轮收敛；10项回归及两个规格实际页面验证完成
Artifacts: 本报告、同目录 remote-regression.txt、prototype/v3/tests/output-size.test.cjs、开发机工作区修正
Context: 仅原型模拟；业务代码暂停；Temu体积上限及窄屏主布局为存量待处理项；不得将本记录解释为正式业务/里程碑验收
</Handoff_State>
