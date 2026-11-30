(function (global) {
  function render(root) {
    const session = V3Store.getState().session;
    if (!session) {
      location.hash = "#/login";
      return;
    }

    const unbound = !session.totpBound;

    root.innerHTML = `
      <div class="login-page">
        <section class="login-brand">
          <div>
            <div class="product">二次验证</div>
            <p class="tagline">管理类角色进入写页前须完成二次验证</p>
          </div>
          <div class="meta">${session.email} · ${session.role}</div>
        </section>
        <section class="login-panel">
          <form class="login-card" id="totp-form">
            <h1>管理员二次验证</h1>
            ${
              unbound
                ? `<div class="form-banner error">该账号未绑定二次验证，无法进入管理写页。请改用已绑定账号。</div>
                   <button class="btn btn-block" type="button" id="back-login">返回登录</button>`
                : `<p class="sub">请输入验证码。体验环境固定码：<strong>123456</strong></p>
                   <div id="totp-banner" hidden class="form-banner error"></div>
                   <div class="field">
                     <label for="code">验证码</label>
                     <input id="code" name="code" inputmode="numeric" autocomplete="one-time-code" placeholder="123456" />
                   </div>
                   <button class="btn btn-primary btn-block" type="submit">验证并进入</button>
                   <button class="btn btn-block" type="button" id="back-login" style="margin-top:8px">退出登录</button>`
            }
          </form>
        </section>
      </div>
    `;

    root.querySelector("#back-login")?.addEventListener("click", () => {
      V3Store.logout();
      location.hash = "#/login";
    });

    if (unbound) return;

    const form = root.querySelector("#totp-form");
    const banner = root.querySelector("#totp-banner");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      banner.hidden = true;
      const result = V3Store.verifyTotp(form.code.value);
      if (!result.ok) {
        banner.hidden = false;
        banner.textContent = (global.V3UI && V3UI.userError(result)) || result.message || "验证失败";
        return;
      }
      location.hash = result.home || "#/home";
    });
  }

  global.V3Views = global.V3Views || {};
  global.V3Views.totp = { render };
})(window);
