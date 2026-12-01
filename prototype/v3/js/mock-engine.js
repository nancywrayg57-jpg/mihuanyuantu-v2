/**
 * Simulated queues: CPU / GPU / MAX · Pro degrade · ST-005 · L1 free retry.
 */
(function (global) {
  const TICK_MS = 320;
  let timer = null;
  let runningBatchId = null;
  let paused = false;

  function pushTimeline(t, event, detail) {
    t.timeline = t.timeline || [];
    t.timeline.push({ at: new Date().toISOString(), event, detail: detail || "" });
  }

  function lampsStandard(skipWhiteBg) {
    return [
      {
        key: "white_bg",
        label: "白底四角",
        status: skipWhiteBg ? "warn" : "ok",
        detail: skipWhiteBg ? "已跳过白底锁定" : "RGB(255,255,255)",
      },
      { key: "size", label: "尺寸体积", status: "ok", detail: "< 3.00 MB" },
      { key: "exif_dqt", label: "EXIF-DQT", status: "ok", detail: "模板匹配" },
      {
        key: "exif_validate",
        label: "样张校验",
        status: "ok",
        detail: "exiftool -validate 0 Error",
      },
      { key: "l1", label: "L1 本地数学质检", status: "ok", detail: "通过" },
      { key: "l2", label: "L2 视觉复核", status: "ok", detail: "通过" },
      { key: "l3", label: "L3 外部双盲验真", status: "muted", detail: "本档未启用" },
    ];
  }

  function lampsPro(skipWhiteBg) {
    return [
      ...lampsStandard(skipWhiteBg).slice(0, 4),
      { key: "ssim", label: "SSIM/OCR", status: "ok", detail: "SSIM≥0.96 · OCR≥98%" },
      { key: "l2", label: "L2 视觉复核", status: "ok", detail: "通过" },
      { key: "l3", label: "L3 外部双盲验真", status: "muted", detail: "本档未启用" },
    ];
  }

  function lampsMax(scenario) {
    if (scenario === "full") {
      return [
        { key: "white_bg", label: "白底四角", status: "ok", detail: "RGB(255,255,255)" },
        { key: "l1", label: "L1 本地数学质检", status: "ok", detail: "通过" },
        { key: "l2", label: "L2 视觉复核", status: "ok", detail: "通过" },
        { key: "ext_a", label: "外部验真 A", status: "ok", detail: "0.91" },
        { key: "ext_b", label: "外部验真 B", status: "ok", detail: "0.88" },
        { key: "max", label: "L3 外部双盲", status: "ok", detail: "双通道通过" },
      ];
    }
    if (scenario === "single") {
      return [
        { key: "white_bg", label: "白底四角", status: "ok", detail: "RGB(255,255,255)" },
        { key: "l1", label: "L1 本地数学质检", status: "ok", detail: "通过" },
        { key: "l2", label: "L2 视觉复核", status: "ok", detail: "通过" },
        { key: "ext_a", label: "外部验真 A", status: "warn", detail: "超时未返回" },
        { key: "ext_b", label: "外部验真 B", status: "ok", detail: "0.87" },
        { key: "max", label: "L3 降级", status: "warn", detail: "单引擎降级 · 退 1 积分" },
      ];
    }
    return [
      { key: "white_bg", label: "白底四角", status: "ok", detail: "Pro 成图保留" },
      { key: "l1", label: "L1 本地数学质检", status: "ok", detail: "通过" },
      { key: "l2", label: "L2 视觉复核", status: "ok", detail: "通过" },
      { key: "ext_a", label: "外部验真 A", status: "danger", detail: "服务异常" },
      { key: "ext_b", label: "外部验真 B", status: "danger", detail: "超时未返回" },
      { key: "max", label: "L3 降级", status: "warn", detail: "双引擎超时 · 退 2 积分 · 保留 Pro" },
    ];
  }

  function lampsFail(code) {
    const detail =
      (global.V3UI && V3UI.userError && V3UI.userError(code)) ||
      (global.V3UI && V3UI.ERR_COPY && V3UI.ERR_COPY[code]) ||
      "未通过";
    return [
      { key: "white_bg", label: "白底四角", status: "muted", detail: "未执行" },
      { key: "l1", label: "L1 本地取证", status: "danger", detail },
      { key: "max", label: "MAX 验真", status: "muted", detail: "—" },
    ];
  }

  function stopTimerOnly() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function stop() {
    stopTimerOnly();
    runningBatchId = null;
    paused = false;
  }

  function finishSuccess(Store, b, t, lamps, consumeAmount) {
    const prepared = Store.prepareMockTaskOutput(t, b);
    if (!prepared.ok) {
      finishFail(Store, b, t, prepared.code, prepared.message);
      Store.recalcStats(b);
      Store.maybeFinalize(b);
      return false;
    }
    t.status = "SUCCESS";
    t.error = null;
    const sizeCheck = Store.outputSizeCheck(t, b);
    t.lamps = lamps.filter((lamp) => lamp.key !== "size");
    t.lamps.push({ key: "size", label: "尺寸体积", status: sizeCheck.pass === false ? "danger" : sizeCheck.pass == null ? "warn" : "ok", detail: sizeCheck.detail });
    if (t.creditState === "RESERVED") {
      const amt = consumeAmount != null ? consumeAmount : t.credit;
      const refund = Math.max(0, t.credit - amt);
      if (amt > 0) Store.consumeFrozen(amt);
      if (refund > 0) {
        const at = Store.releaseFrozen(refund, `差额退回积分 ${refund}`);
        t.releasedAt = at;
        Store.noteTaskRelease(b, t, at);
      }
      t.creditState = refund > 0 && amt === 0 ? "RELEASED" : "CONSUMED";
      if (amt > 0 && refund > 0) t.creditState = "PARTIAL_REFUND";
      t.consumedCredits = amt;
      t.refundedCredits = refund;
      if (Store.recordTaskCreditLedger) {
        if (amt > 0) {
          Store.recordTaskCreditLedger({
            type: "CONSUMED",
            amount: -amt,
            note: "任务消费",
            batchId: b.id,
            taskId: t.id,
            tier: b.tier,
          });
        }
        if (refund > 0) {
          Store.recordTaskCreditLedger({
            type: "RELEASED",
            amount: refund,
            note: "差额退回",
            batchId: b.id,
            taskId: t.id,
            tier: b.tier,
          });
        }
      }
    }
  }

  function finishFail(Store, b, t, code, message) {
    t.status = "FAILED";
    t.error = { code, message };
    t.lamps = lampsFail(code);
    pushTimeline(t, "FAILED", code);
    if (t.creditState === "RESERVED") {
      const at = Store.releaseFrozen(t.credit, `失败已退分 · ${code}`);
      t.creditState = "RELEASED";
      t.refundedCredits = t.credit;
      Store.noteTaskRelease(b, t, at);
      if (Store.recordTaskCreditLedger) {
        Store.recordTaskCreditLedger({
          type: "RELEASED",
          amount: t.credit,
          note: `失败退回 · ${code}`,
          batchId: b.id,
          taskId: t.id,
          tier: b.tier,
        });
      }
    }
  }

  function tick() {
    const Store = global.V3Store;
    if (!Store || !runningBatchId || paused) return;

    const batch = Store.getBatch(runningBatchId);
    if (!batch) {
      stop();
      return;
    }
    if (batch.sse === "disconnected" || batch.status === "PAUSED") {
      paused = true;
      return;
    }

    let task = batch.tasks.find((t) => t.status === "RUNNING");
    if (!task) {
      task = batch.tasks.find((t) => t.status === "QUEUED");
      if (task) {
        Store.updateBatch(runningBatchId, (b) => {
          const t = b.tasks.find((x) => x.id === task.id);
          t.status = "RUNNING";
          t.progress = 6;
          b.status = "RUNNING";
          pushTimeline(t, "DEQUEUE", b.queue || "q_isp_cpu");
          if (b.tier === "pro") pushTimeline(t, "GPU_QUEUE", "q_isp_gpu");
          if (b.tier === "max") pushTimeline(t, "MAX_QUEUE", "q_verify_max");
          Store.recalcStats(b);
        });
        return;
      }
      Store.updateBatch(runningBatchId, (b) => {
        Store.recalcStats(b);
        Store.maybeFinalize(b);
      });
      stop();
      return;
    }

    Store.updateBatch(runningBatchId, (b) => {
      const t = b.tasks.find((x) => x.id === task.id);
      if (!t || t.status !== "RUNNING") return;

      t.progress = Math.min(100, t.progress + 16 + Math.floor(Math.random() * 12));

      if (t.progress < 100) return;

      // —— L1 fail + free retry (G-08) ——
      if (t.l1Fail) {
        if (t.l1RetryCount < (t.l1MaxFreeRetry || 1)) {
          t.l1RetryCount += 1;
          t.progress = 20;
          t.status = "QUEUED";
          pushTimeline(t, "L1_FAIL", "本地取证失败");
          pushTimeline(t, "L1_FREE_RETRY", `免费重做 #${t.l1RetryCount}`);
          Store.recalcStats(b);
          return;
        }
        finishFail(Store, b, t, "L1_FORENSICS_FAILED", "L1 重做后仍失败");
        pushTimeline(t, "L1_FINAL_FAIL", "退分");
      } else if (t.ssimFail && (b.tier === "pro" || b.tier === "max")) {
        // G-09 fidelity gate
        if (t.ssimRetryCount < (t.ssimMaxFreeRetry || 1)) {
          t.ssimRetryCount += 1;
          t.progress = 25;
          t.status = "QUEUED";
          pushTimeline(t, "FIDELITY_FAIL", "SSIM/OCR 未达标");
          pushTimeline(t, "FIDELITY_RETRY", `免费重试 #${t.ssimRetryCount}`);
          Store.recalcStats(b);
          return;
        }
        finishFail(
          Store,
          b,
          t,
          "FIDELITY_GATE_FAILED",
          "图片保真检查未通过，系统已自动退回本次积分，可稍后重试"
        );
        pushTimeline(t, "FIDELITY_FINAL_FAIL", "阻断并退分");
        t.lamps = [
          { key: "ssim", label: "SSIM", status: "danger", detail: "< 0.96" },
          { key: "ocr", label: "OCR", status: "danger", detail: "< 98%" },
          { key: "max", label: "门禁", status: "danger", detail: "已阻断" },
        ];
      } else if (t.intendedFail) {
        finishFail(Store, b, t, t.intendedFail.code, t.intendedFail.message);
      } else if (b.tier === "pro" && t.forceProDegrade) {
        // degrade to standard billing: consume 1, refund 2
        t.degradeTo = "standard";
        pushTimeline(t, "GPU_BACKLOG", "排队超过阈值");
        pushTimeline(t, "DEGRADE_STANDARD", "降级 Standard · 退差额 2");
        if (finishSuccess(Store, b, t, lampsStandard(!!t.skipWhiteBg), 1) === false) return;
        t.lamps.push({
          key: "degrade",
          label: "Pro 降级",
          status: "warn",
          detail: "GPU 积压 → Standard · 退 2",
        });
        if (Store.saveTaskReport) Store.saveTaskReport(t, { tier: "standard" }, b);
      } else if (b.tier === "pro") {
        pushTimeline(t, "PRO_DONE", "GPU ISP + 保真门禁");
        if (finishSuccess(Store, b, t, lampsPro(!!t.skipWhiteBg), t.credit) === false) return;
        if (Store.saveTaskReport) Store.saveTaskReport(t, { tier: "pro" }, b);
      } else if (b.tier === "max") {
        const scenario = t.maxScenario || "full";
        if (scenario === "full") {
          pushTimeline(t, "MAX_DUAL_OK", "双盲通过 · 扣 5");
          if (finishSuccess(Store, b, t, lampsMax("full"), 5) === false) return;
        } else if (scenario === "single") {
          pushTimeline(t, "MAX_SINGLE_FAIL", "单引擎故障 · 退 1");
          if (finishSuccess(Store, b, t, lampsMax("single"), 4) === false) return;
        } else {
          pushTimeline(t, "MAX_DUAL_TIMEOUT", "双超时 · 保留 Pro · 退 2");
          t.resultThumb = t.resultThumb; // keep Pro-looking out
          if (finishSuccess(Store, b, t, lampsMax("dual"), 3) === false) return;
        }
        if (Store.saveTaskReport) Store.saveTaskReport(t, { scenario, tier: "max" }, b);
        else if (Store.saveMaxReport) Store.saveMaxReport(t, scenario, b);
      } else {
        pushTimeline(t, "STANDARD_DONE", "CPU ISP");
        if (finishSuccess(Store, b, t, lampsStandard(!!t.skipWhiteBg), t.credit) === false) return;
        if (Store.saveTaskReport) Store.saveTaskReport(t, { tier: "standard" }, b);
      }

      const done = b.tasks.filter((x) => ["SUCCESS", "FAILED", "EXCLUDED"].includes(x.status)).length;
      b.progress = Math.round((done / b.tasks.length) * 100);
      Store.recalcStats(b);
      Store.maybeFinalize(b);
    });

    const latest = Store.getBatch(runningBatchId);
    if (latest && ["SUCCESS", "PARTIAL", "FAILED"].includes(latest.status)) {
      stop();
    }
  }

  function start(batchId) {
    stopTimerOnly();
    runningBatchId = batchId;
    paused = false;
    const Store = global.V3Store;
    Store.updateBatch(batchId, (b) => {
      b.status = "RUNNING";
      b.sse = "connected";
    });
    timer = setInterval(tick, TICK_MS);
    tick();
  }

  function pause() {
    if (!runningBatchId) {
      const b = global.V3Store.getActiveBatch();
      if (b) runningBatchId = b.id;
    }
    if (!runningBatchId) return { ok: false, message: "无进行中批次" };
    paused = true;
    global.V3Store.setBatchSse(runningBatchId, "disconnected");
    return { ok: true, batchId: runningBatchId };
  }

  function resume(batchId) {
    const id = batchId || runningBatchId;
    if (!id) return { ok: false, message: "无批次可恢复" };
    const batch = global.V3Store.getBatch(id);
    if (!batch) return { ok: false, message: "批次不存在" };
    const hasPending = batch.tasks.some((t) => t.status === "QUEUED" || t.status === "RUNNING");
    if (!hasPending) return { ok: false, message: "无未完成子项" };
    runningBatchId = id;
    paused = false;
    global.V3Store.updateBatch(id, (b) => {
      b.sse = "connected";
      if (b.status === "PAUSED" || b.status === "QUEUED") b.status = "RUNNING";
    });
    stopTimerOnly();
    timer = setInterval(tick, TICK_MS);
    tick();
    return { ok: true, batchId: id };
  }

  function resumeIfNeeded() {
    const Store = global.V3Store;
    const batch = Store.getActiveBatch();
    if (!batch) return;
    if (batch.status === "PAUSED" || batch.sse === "disconnected") return;
    if (batch.status === "RUNNING" || batch.status === "QUEUED") {
      const hasPending = batch.tasks.some((t) => t.status === "QUEUED" || t.status === "RUNNING");
      if (hasPending) start(batch.id);
    }
  }

  global.V3MockEngine = {
    start,
    stop,
    pause,
    resume,
    resumeIfNeeded,
    isPaused: () => paused,
    currentBatchId: () => runningBatchId,
  };
})(window);
