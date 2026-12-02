(function (global) {
  const appRoot = () => document.getElementById("app");

  function toast(message, type) {
    let host = document.querySelector(".toast-host");
    if (!host) {
      host = document.createElement("div");
      host.className = "toast-host";
      document.body.appendChild(host);
    }
    const el = document.createElement("div");
    el.className = `toast ${type || ""}`;
    el.textContent = message;
    host.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function parseRoute() {
    const hash = location.hash || "#/login";
    const path = hash.replace(/^#/, "") || "/login";
    const parts = path.split("/").filter(Boolean);
    const routeKey =
      parts[0] === "admin" && parts[1] ? `admin/${parts[1]}` : parts[0] || "login";
    return { parts, path, routeKey };
  }

  function requireAuth() {
    return !!V3Store.getState().session;
  }

  function renderForbidden(main, access) {
    main.innerHTML = `
      <div class="page">
        <div class="page-header">
          <div><h2>无权限</h2></div>
        </div>
        <div class="page-body">
          <div class="form-banner error">${(global.V3UI && V3UI.userError(access)) || access.message || "禁止访问"}</div>
          <button class="btn btn-primary" type="button" id="go-home">返回首页</button>
        </div>
      </div>`;
    main.querySelector("#go-home").onclick = () => {
      const s = V3Store.getState().session;
      location.hash = (s && V3Store.ROLE_HOME[s.role]) || "#/login";
    };
  }

  function navItem(route, label, opts) {
    const { routeKey, parts } = parseRoute();
    const active =
      routeKey === route ||
      (route === "batch" && parts[0] === "batch") ||
      (route === "library" && (routeKey === "library" || parts[0] === "review"));
    const locked = opts && opts.locked;
    return `<button type="button" class="nav-item ${active ? "active" : ""} ${locked ? "locked" : ""}" data-nav="${route}" ${locked ? "data-locked=1" : ""}>${label}${locked ? " · 锁定" : ""}</button>`;
  }

  function renderShell(mainHtml) {
    const state = V3Store.getState();
    const session = state.session;
    const avail = V3Store.availableCredits();
    const nav = V3Store.navForRole(session.role, session);
    const showCredits = session.role === "rp_merchant";

    const flatNav = Array.isArray(nav) && nav.length && nav[0] && nav[0].items
      ? nav.flatMap((sec) => sec.items || [])
      : nav || [];
    const navHtml = flatNav
      .map((it) => navItem(it.route, it.label, { locked: it.locked }))
      .join("");

    return `
      <div class="app-shell">
        <header class="topbar">
          <div class="topbar-brand">
            蜜獾原图
            <span class="badge">V3</span>
          </div>
          <div class="topbar-right">
            ${
              showCredits
                ? `<div class="credit-chip" title="积分">
                    <span>可用 <span class="avail">${avail}</span></span>
                    <span>预冻 <span class="frozen">${state.credits.frozen}</span></span>
                  </div>`
                : `<span class="pill pill-muted">${(global.V3UI && V3UI.roleLabel(session.role)) || session.role}</span>`
            }
            <div class="user-menu" id="user-menu">
              <button type="button" class="avatar-btn" id="avatar-btn" aria-haspopup="true" aria-expanded="false" title="账户菜单">
                <span class="avatar-circle" aria-hidden="true"></span>
              </button>
              <div class="user-menu-dropdown" id="user-menu-dd" hidden>
                ${showCredits ? `<button type="button" class="user-menu-item" id="menu-tickets">我的工单</button>` : ""}
                ${showCredits ? `<button type="button" class="user-menu-item" id="menu-billing">充值</button>` : ""}
                <button type="button" class="user-menu-item" id="menu-logout">退出</button>
              </div>
            </div>
            <span class="topbar-user">${session.displayName} · ${session.tenantName}</span>
          </div>
        </header>
        <nav class="sidebar">
          ${navHtml}
          <button type="button" class="nav-item" id="reset-demo" style="margin-top:auto">重置本地数据</button>
        </nav>
        <main class="main" id="main">${mainHtml}</main>
      </div>`;
  }

  function bindShell() {
    const menu = document.getElementById("user-menu");
    const btn = document.getElementById("avatar-btn");
    const dd = document.getElementById("user-menu-dd");
    if (btn && dd) {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const open = dd.hasAttribute("hidden");
        if (open) {
          dd.removeAttribute("hidden");
          btn.setAttribute("aria-expanded", "true");
        } else {
          dd.setAttribute("hidden", "");
          btn.setAttribute("aria-expanded", "false");
        }
      });
      document.addEventListener(
        "click",
        () => {
          dd.setAttribute("hidden", "");
          btn.setAttribute("aria-expanded", "false");
        },
        { once: true }
      );
    }
    document.getElementById("menu-tickets")?.addEventListener("click", () => {
      location.hash = "#/tickets";
    });
    document.getElementById("menu-billing")?.addEventListener("click", () => {
      location.hash = "#/billing";
    });
    document.getElementById("menu-logout")?.addEventListener("click", () => {
      V3UI.confirmAction({
        title: "退出登录",
        message: "将结束当前会话，返回登录页。",
        confirmText: "退出",
        onConfirm: () => {
          V3Store.logout();
          location.hash = "#/login";
        },
      });
    });
    document.getElementById("reset-demo")?.addEventListener("click", () => {
      V3UI.confirmAction({
        title: "重置本地数据",
        message: "将清空本机业务数据。当前登录会话保留；管理员需重新完成二次验证。",
        confirmText: "重置",
        danger: true,
        onConfirm: () => {
          V3MockEngine.stop();
          V3Store.resetDemoData();
          toast("已重置本地数据", "ok");
          const s = V3Store.getState().session;
          if (s && V3Store.isStaff(s.role)) location.hash = "#/totp";
          else location.hash = (s && V3Store.ROLE_HOME[s.role]) || "#/home";
          render();
        },
      });
    });
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", () => {
        if (el.getAttribute("data-locked")) {
          toast("该能力尚未开放", "error");
          return;
        }
        const route = el.getAttribute("data-nav");
        if (route === "batch") {
          const b = V3Store.getActiveBatch();
          location.hash = b ? `#/batch/${b.id}` : "#/batch";
        } else {
          location.hash = `#/${route}`;
        }
      });
    });
  }

  function mountPage(main, routeKey, parts) {
    if (routeKey === "home") V3Views.home.render(main);
    else if (routeKey === "studio") V3Views.studio.render(main);
    else if (routeKey === "settings") V3Views.settings.render(main);
    else if (routeKey === "batch" || parts[0] === "batch") V3Views.batch.render(main, parts[1]);
    else if (routeKey === "review" || parts[0] === "review") {
      const batchId = parts[1] || (V3Store.getActiveBatch() && V3Store.getActiveBatch().id);
      global.__v3LibraryFocus = batchId
        ? { batchId, tab: "result" }
        : { tab: "all" };
      location.hash = "#/library";
      return;
    }     else if (routeKey === "library") V3Views.library.render(main);
    else if (routeKey === "tickets") V3Views.myTickets.render(main);
    else if (routeKey === "billing") V3Views.billing.render(main);
    else if (routeKey === "team") V3Views.team.render(main);
    else if (routeKey === "developers") V3Views.developers.render(main);
    else if (routeKey === "admin/recipes") V3Views.adminRecipes.render(main);
    else if (routeKey === "admin/orders") V3Views.adminOrders.render(main);
    else if (routeKey === "admin/appeals") V3Views.adminAppeals.render(main);
    else if (routeKey === "admin/system") V3Views.adminSystem.render(main);
    else if (routeKey === "admin/security") {
      location.hash = "#/admin/system";
      return;
    } else if (routeKey === "integrations") {
      main.innerHTML = `<div class="page"><div class="page-header"><div><h2>页面已下线</h2></div></div><div class="page-body"><p class="muted">「渠道与导入」已移除。本地上传、URL 导入与 API 拉取仍在工作台。</p><button class="btn btn-primary" type="button" id="go-home2">返回首页</button></div></div>`;
      main.querySelector("#go-home2").onclick = () => (location.hash = "#/home");
    } else {
      main.innerHTML = `<div class="page"><div class="page-header"><div><h2>未找到页面</h2></div></div></div>`;
    }
  }

  function render() {
    const root = appRoot();
    const { parts, routeKey } = parseRoute();
    const page = parts[0] || "login";
    const session = V3Store.getState().session;

    if (page !== "login" && !requireAuth()) {
      location.hash = "#/login";
      return;
    }

    if (page === "login") {
      if (session) {
        if (V3Store.isStaff(session.role) && (!session.totpBound || !session.totpVerified)) {
          location.hash = "#/totp";
          return;
        }
        location.hash = V3Store.ROLE_HOME[session.role] || "#/home";
        return;
      }
      V3Views.login.render(root);
      return;
    }

    if (page === "totp") {
      V3Views.totp.render(root);
      return;
    }

    if (session && V3Store.isStaff(session.role)) {
      if (!session.totpBound || !session.totpVerified) {
        location.hash = "#/totp";
        return;
      }
    }

    root.innerHTML = renderShell('<div class="page"><div class="page-body muted">加载中…</div></div>');
    bindShell();
    const main = document.getElementById("main");

    // 原型偏离 · 管理员授权：监控大盘并入首页
    if (routeKey === "admin/monitor") {
      location.hash = "#/home";
      return;
    }

    const access = V3Store.canAccess(routeKey, session);
    if (!access.ok) {
      renderForbidden(main, access);
      return;
    }

    mountPage(main, routeKey, parts);
  }

  function boot() {
    let renderTimer = null;
    V3Store.subscribe(() => {
      const { parts } = parseRoute();
      if ((parts[0] || "login") === "login" || parts[0] === "totp") return;
      const availEl = document.querySelector(".credit-chip .avail");
      const frozenEl = document.querySelector(".credit-chip .frozen");
      if (availEl) availEl.textContent = String(V3Store.availableCredits());
      if (frozenEl) frozenEl.textContent = String(V3Store.getState().credits.frozen);
      if (renderTimer) return;
      renderTimer = setTimeout(() => {
        renderTimer = null;
        render();
      }, 120);
    });

    window.addEventListener("hashchange", render);
    if (!location.hash) location.hash = "#/login";
    render();
    V3MockEngine.resumeIfNeeded();
  }

  global.V3App = { render, toast, boot };
  document.addEventListener("DOMContentLoaded", boot);
})(window);
