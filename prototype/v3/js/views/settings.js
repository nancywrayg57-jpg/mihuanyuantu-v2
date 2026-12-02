(function (global) {
  let draft = null;
  let draftAccount = null;

  const settingsFields = [
    {
      key: "namingTemplate", id: "naming", label: "命名模板", action: "恢复默认", actionLabel: "恢复默认命名模板", max: 180,
      help: "用 SKU、平台和序号给成图命名。修改模板时，可以在下方查看文件名示例。可用占位符为 {sku}、{channel} 和 {index}。",
    },
    {
      key: "captureDate", id: "date", label: "拍摄日期", action: "恢复自动获取", actionLabel: "恢复自动获取拍摄日期",
      help: "选择要写入成图的拍摄日期。留空时，提交时从预设或真机样张自动获取。",
    },
    {
      key: "artist", id: "artist", label: "作者", action: "清空", actionLabel: "清空作者", max: 200,
      help: "填写后，作者信息将写入成图。留空时省略此项。",
    },
    {
      key: "copyright", id: "copyright", label: "版权声明", action: "清空", actionLabel: "清空版权声明", max: 300,
      help: "填写后，版权声明将写入成图。留空时省略此项。",
    },
  ];

  function fieldMarkup(field, value, dateLimit) {
    const id = `settings-${field.id}`;
    const escape = V3UI.escapeHtml;
    const hints = {
      namingTemplate: `<div class="settings-name-example" id="${id}-example">文件名示例 <code data-draft-filename aria-live="polite"></code></div>`,
      artist: '<small class="muted" data-missing="artist">可补填作者。</small>',
      copyright: '<small class="muted" data-missing="copyright">可补填版权声明。</small>',
    };
    return `<section class="settings-field field" aria-labelledby="${id}-label">
      <div class="section-title-with-help">
        <label id="${id}-label" for="${id}">${field.label}</label>
        ${V3UI.helpBtn(`${id}-help`, field.help, `${field.label}说明`)}
      </div>
      <div class="settings-field-controls">
        <input id="${id}" name="${field.key}" value="${escape(value)}"
          ${field.max ? `maxlength="${field.max}"` : `type="date" max="${dateLimit}"`}
          aria-describedby="${id}-error${field.id === "naming" ? ` ${id}-example` : ""}" />
        <button class="btn btn-sm" type="button" data-reset-setting="${field.key}"
          aria-label="${field.actionLabel}">${field.action}</button>
      </div>
      <small class="field-error" id="${id}-error" data-settings-error="${field.key}" aria-live="polite" hidden></small>
      ${hints[field.key] || ""}
    </section>`;
  }

  function render(root) {
    const session = V3Store.getState().session;
    const account = JSON.stringify([session?.tenantName, session?.email]);
    if (account !== draftAccount) {
      draft = null;
      draftAccount = account;
    }
    let saved = V3Store.getAccountSettings();
    const values = draft || saved;
    const dateLimit = V3Store.settingsDateLimit();
    root.innerHTML = `<div class="page">
      <div class="page-header"><h2>全局设置</h2></div>
      <div class="page-body">
        <form class="account-output-settings" novalidate>
          ${settingsFields.map((field) => fieldMarkup(field, values[field.key], dateLimit)).join("")}
          <div class="toolbar">
            <button class="btn btn-primary" type="submit">保存设置</button>
            <span role="status" class="muted" data-settings-status></span>
          </div>
        </form>
      </div>
    </div>`;
    V3UI.bindHelpTips(root);
    const form = root.querySelector("form");
    const status = form.querySelector("[data-settings-status]");
    const read = () => Object.fromEntries(new FormData(form));
    const example = form.querySelector("[data-draft-filename]");

    function showFieldError(key, message) {
      const hint = form.querySelector(`[data-settings-error="${key}"]`);
      hint.textContent = message;
      hint.hidden = !message;
      if (message) form.elements[key].setAttribute("aria-invalid", "true");
      else form.elements[key].removeAttribute("aria-invalid");
    }

    function updateForm() {
      const current = read();
      const naming = V3Store.resolveNamingTemplate(current.namingTemplate);
      showFieldError("namingTemplate", naming.message);
      example.parentElement.hidden = !naming.ok;
      example.textContent = naming.ok ? naming.filename : "";
      showFieldError("captureDate", current.captureDate > dateLimit ? "拍摄日期不能晚于今天" : "");
      form.querySelector('[data-missing="artist"]').hidden = !!current.artist.trim();
      form.querySelector('[data-missing="copyright"]').hidden = !!current.copyright.trim();
      const dirty = settingsFields.some(({ key }) => current[key] !== saved[key]);
      draft = dirty ? current : null;
    }

    function onEdit() {
      updateForm();
      status.textContent = "";
      status.classList.remove("field-error");
    }

    form.addEventListener("input", onEdit);
    form.querySelectorAll("[data-reset-setting]").forEach((button) => {
      button.onclick = () => {
        const key = button.dataset.resetSetting;
        form.elements[key].value = key === "namingTemplate" ? V3Store.DEFAULT_NAMING_TEMPLATE : "";
        onEdit();
      };
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const result = V3Store.saveAccountSettings(read());
      status.textContent = result.ok ? "设置已保存" : result.message;
      status.classList.toggle("field-error", !result.ok);
      if (result.ok) {
        saved = V3Store.getAccountSettings();
        for (const { key } of settingsFields) form.elements[key].value = saved[key];
        updateForm();
        V3App.toast("设置已保存", "ok");
      } else {
        form.querySelector('[aria-invalid="true"]')?.focus();
      }
    });
    updateForm();
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.settings = { render };
})(window);
