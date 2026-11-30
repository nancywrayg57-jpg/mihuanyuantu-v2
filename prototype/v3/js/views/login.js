(function (global) {
  function render(root) {
    const accounts = V3Store.DEMO_ACCOUNTS || [];
    root.innerHTML = `
      <div class="login-page">
        <section class="login-brand">
          <div>
            <div class="product">蜜獾原图</div>
            <p class="tagline">跨境商品视觉 · 合规出图工作台</p>
          </div>
          <div class="meta">卖家工作台 · 账户订阅 · 开放 API · 运营后台</div>
        </section>
        <section class="login-panel">
          <form class="login-card" id="login-form" novalidate>
            <h1>登录</h1>
            <p class="sub">使用企业账号登录。平台管理员需完成二次验证。</p>
            <div id="login-banner" hidden class="form-banner error"></div>
            <div class="field">
              <label for="acct">体验账号（快捷填入）</label>
              <select id="acct">
                <option value="">— 手动输入 —</option>
                ${accounts
                  .map(
                    (a) =>
                      `<option value="${a.email}">${a.displayName} · ${a.email}</option>`
                  )
                  .join("")}
              </select>
            </div>
            <div class="field">
              <label for="email">账号</label>
              <input id="email" name="email" type="email" autocomplete="username" placeholder="you@company.com" />
            </div>
            <div class="field">
              <label for="password">密码</label>
              <input id="password" name="password" type="password" autocomplete="current-password" value="" />
            </div>
            <div class="field-error" id="login-field-error"></div>
            <button class="btn btn-primary btn-block" type="submit">登录</button>
            <button class="btn btn-block" type="button" id="show-register" style="margin-top:8px">注册新租户</button>
            <div class="login-hint">
              体验环境统一密码 Demo@2026；管理员二次验证码 123456<br />
              旧版体验登录方式已失效，请使用上方体验账号登录
            </div>
          </form>
          <form class="login-card" id="reg-form" hidden novalidate>
            <h1>注册</h1>
            <p class="sub">新户校验通过后发放体验额度 10 Standard + 2 Pro；同设备不可重复领取。</p>
            <div id="reg-banner" hidden class="form-banner error"></div>
            <div class="field">
              <label for="reg-email">工作邮箱</label>
              <input id="reg-email" type="email" autocomplete="username" />
            </div>
            <div class="field">
              <label for="reg-pass">密码（≥8 位）</label>
              <input id="reg-pass" type="password" autocomplete="new-password" />
            </div>
            <button class="btn btn-primary btn-block" type="submit">创建账户并发放体验包</button>
            <button class="btn btn-block" type="button" id="back-login" style="margin-top:8px">返回登录</button>
          </form>
        </section>
      </div>
    `;

    const form = root.querySelector("#login-form");
    const reg = root.querySelector("#reg-form");
    const banner = root.querySelector("#login-banner");
    const fieldError = root.querySelector("#login-field-error");
    const acct = root.querySelector("#acct");

    root.querySelector("#show-register").onclick = () => {
      form.hidden = true;
      reg.hidden = false;
    };
    root.querySelector("#back-login").onclick = () => {
      reg.hidden = true;
      form.hidden = false;
    };

    acct.addEventListener("change", () => {
      if (!acct.value) return;
      form.email.value = acct.value;
      form.password.value = "Demo@2026";
    });

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      banner.hidden = true;
      fieldError.textContent = "";
      const loginFn = V3Store.loginWithSeedCheck || V3Store.login;
      const result = loginFn(form.email.value, form.password.value);
      if (!result.ok) {
        banner.hidden = false;
        banner.textContent = (global.V3UI && V3UI.userError(result)) || result.message || "登录失败";
        fieldError.textContent = result.code === "VALIDATION_ERROR" ? "账号与密码均为必填" : "";
        return;
      }
      if (!result.totpBound && V3Store.isStaff(result.role)) {
        location.hash = "#/totp";
        return;
      }
      if (result.needsTotp) {
        location.hash = "#/totp";
        return;
      }
      location.hash = result.home || "#/studio";
    });

    reg.addEventListener("submit", (e) => {
      e.preventDefault();
      const rb = root.querySelector("#reg-banner");
      rb.hidden = true;
      const r = V3Store.registerAccount(
        root.querySelector("#reg-email").value,
        root.querySelector("#reg-pass").value
      );
      if (!r.ok) {
        rb.hidden = false;
        rb.className = "form-banner error";
        rb.textContent = (global.V3UI && V3UI.userError(r)) || r.message;
        return;
      }
      rb.hidden = false;
      rb.className = "form-banner ok";
      rb.textContent = `注册成功 · 已发放体验 ${r.trial.standard}+${r.trial.pro}，请登录`;
      form.email.value = r.email;
      form.password.value = root.querySelector("#reg-pass").value;
      setTimeout(() => {
        reg.hidden = true;
        form.hidden = false;
      }, 800);
    });
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.login = { render };
})(window);
