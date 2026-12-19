(() => {
  const API_BASE = (window.APP_CONFIG && window.APP_CONFIG.apiBase) || "https://golang-api-09-bearer.onrender.com";

  // Estado da sessão mantido apenas em memória (nunca em localStorage).
  let accessToken = "";
  let currentUser = null;
  let lastCarros = [];

  const els = {
    status: document.getElementById("status"),
    apiLink: document.getElementById("api-link"),

    // Auth
    authLoggedOut: document.getElementById("auth-logged-out"),
    authLoggedIn: document.getElementById("auth-logged-in"),
    formLogin: document.getElementById("form-login"),
    loginUsername: document.getElementById("login-username"),
    loginPassword: document.getElementById("login-password"),
    btnTogglePass: document.getElementById("btn-toggle-pass"),
    btnLogin: document.getElementById("btn-login"),
    btnLogout: document.getElementById("btn-logout"),
    sessionUsername: document.getElementById("session-username"),
    sessionRole: document.getElementById("session-role"),

    // Carros
    lista: document.getElementById("lista-carros"),
    tmplCarros: document.getElementById("tmpl-carros"),
    formFilter: document.getElementById("form-filter"),
    filtroMarca: document.getElementById("filtro-marca"),
    btnLimparFiltro: document.getElementById("btn-limpar-filtro"),
    btnRefresh: document.getElementById("btn-refresh"),
    carWriteHint: document.getElementById("car-write-hint"),
    formCarro: document.getElementById("form-carro"),
    formTitle: document.getElementById("form-title"),
    carroId: document.getElementById("carro-id"),
    marca: document.getElementById("marca"),
    modelo: document.getElementById("modelo"),
    ano: document.getElementById("ano"),
    btnSalvar: document.getElementById("btn-salvar"),
    btnCancelar: document.getElementById("btn-cancelar"),

    // Minha conta (não-admin)
    sectionAccount: document.getElementById("section-account"),
    formChangePassword: document.getElementById("form-change-password"),
    currentPassword: document.getElementById("current-password"),
    changeNewPassword: document.getElementById("change-new-password"),
    confirmNewPassword: document.getElementById("confirm-new-password"),
    btnChangePassword: document.getElementById("btn-change-password"),

    // Admin
    adminResetBox: document.getElementById("admin-reset-box"),
    btnReset: document.getElementById("btn-reset"),
    sectionAdminUsers: document.getElementById("section-admin-users"),
    btnRefreshUsers: document.getElementById("btn-refresh-users"),
    formCreateUser: document.getElementById("form-create-user"),
    newUsername: document.getElementById("new-username"),
    newPassword: document.getElementById("new-password"),
    newRole: document.getElementById("new-role"),
    listaUsers: document.getElementById("lista-users"),
    tmplUsers: document.getElementById("tmpl-users")
  };

  if (els.apiLink) {
    els.apiLink.href = `${API_BASE}/docs`;
  }

  function canWriteCars() {
    return Boolean(currentUser && (currentUser.role === "editor" || currentUser.role === "admin"));
  }

  function isAdmin() {
    return Boolean(currentUser && currentUser.role === "admin");
  }

  function showStatus(message, type = "info") {
    const styles = {
      idle: "border-white/10 bg-white/5 text-slate-400",
      info: "border-sky-400/30 bg-sky-500/10 text-sky-100",
      ok: "border-emerald-400/30 bg-emerald-500/10 text-emerald-100",
      err: "border-red-400/30 bg-red-500/10 text-red-100"
    };
    els.status.className = `mb-6 min-h-[52px] rounded-2xl border px-4 py-3 text-sm ${styles[type] || styles.info}`;
    els.status.textContent = message;
  }

  function clearStatus() {
    showStatus("Aguardando ação…", "idle");
  }

  function clearSession(reasonMessage) {
    accessToken = "";
    currentUser = null;
    modoCriacao();
    els.formChangePassword.reset();
    renderUsers([]);
    syncAuthUI();
    renderLista(lastCarros);
    if (reasonMessage) {
      showStatus(reasonMessage, "err");
    }
  }

  function syncAuthUI() {
    const logged = Boolean(accessToken && currentUser);
    els.authLoggedOut.classList.toggle("invisible", logged);
    els.authLoggedOut.classList.toggle("pointer-events-none", logged);
    els.authLoggedOut.setAttribute("aria-hidden", String(logged));
    els.authLoggedOut.inert = logged;

    els.authLoggedIn.classList.toggle("invisible", !logged);
    els.authLoggedIn.classList.toggle("pointer-events-none", !logged);
    els.authLoggedIn.setAttribute("aria-hidden", String(!logged));
    els.authLoggedIn.inert = !logged;

    if (logged) {
      els.sessionUsername.textContent = currentUser.username;
      els.sessionRole.textContent = currentUser.role;
    }

    const writeAllowed = canWriteCars();
    els.carWriteHint.innerHTML = writeAllowed
      ? 'Escrita liberada para o perfil atual (<code class="text-slate-200">' + currentUser.role + '</code>).'
      : 'Faça login como <code class="text-slate-200">editor</code> ou <code class="text-slate-200">admin</code> para criar, editar ou excluir carros.';
    els.marca.disabled = !writeAllowed;
    els.modelo.disabled = !writeAllowed;
    els.ano.disabled = !writeAllowed;
    els.btnSalvar.disabled = !writeAllowed;

    const admin = isAdmin();
    els.adminResetBox.classList.toggle("hidden", !admin);
    els.sectionAdminUsers.classList.toggle("hidden", !admin);
    els.sectionAccount.classList.toggle("hidden", !(logged && !admin));
  }

  async function apiFetch(path, options = {}) {
    const headers = Object.assign({}, options.headers || {});
    if (options.withAuth && accessToken) {
      headers["Authorization"] = `Bearer ${accessToken}`;
    }
    if (options.body && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    let response;
    try {
      response = await fetch(`${API_BASE}${path}`, {
        method: options.method || "GET",
        headers,
        body: options.body || undefined
      });
    } catch (_) {
      throw new Error(
        `Falha de rede/CORS ao falar com ${API_BASE}. Verifique se a API está ativa e se esta origem consta em ALLOWED_ORIGINS.`
      );
    }

    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch (_) {
        data = { raw: text };
      }
    }

    if (!response.ok) {
      const msg =
        (data && (data.erro || data.mensagem || data.raw)) ||
        `Erro HTTP ${response.status}`;

      // Se uma rota protegida retornar 401 por token inválido/expirado ou conta inativa, encerra a sessão local.
      const isSessionFailure = !options.keepSessionOn401 || msg.includes("Bearer") || msg.includes("inativo");
      if (response.status === 401 && options.withAuth && isSessionFailure) {
        clearSession(`${msg} Faça login novamente.`);
      }

      const error = new Error(msg);
      error.status = response.status;
      throw error;
    }

    return data;
  }

  function renderLista(carros) {
    lastCarros = Array.isArray(carros) ? carros : [];
    const writeAllowed = canWriteCars();
    const viewCarros = lastCarros.map((c) => Object.assign({}, c, { canWrite: writeAllowed }));
    els.lista.innerHTML = Mustache.render(els.tmplCarros.innerHTML, { carros: viewCarros });
  }

  function renderUsers(users) {
    const viewUsers = (Array.isArray(users) ? users : []).map((u) => ({
      id: u.id,
      username: u.username,
      role: u.role,
      active: Boolean(u.active)
    }));
    els.listaUsers.innerHTML = Mustache.render(els.tmplUsers.innerHTML, { users: viewUsers });
    els.listaUsers.querySelectorAll(".select-user-role").forEach((sel) => {
      if (sel.dataset.role) sel.value = sel.dataset.role;
    });
  }

  async function carregarLista(silent = false) {
    if (!silent) clearStatus();
    els.btnRefresh.disabled = true;
    els.btnRefresh.textContent = "Carregando…";
    try {
      const marca = (els.filtroMarca.value || "").trim();
      const qs = marca ? `?marca=${encodeURIComponent(marca)}` : "";
      const data = await apiFetch(`/carros${qs}`);
      renderLista(data);
      if (!silent) {
        showStatus(
          marca
            ? `Filtro aplicado: marca = "${marca}" (${lastCarros.length} item(ns)).`
            : `Lista atualizada (${lastCarros.length} carro(s)).`,
          "ok"
        );
      }
    } catch (err) {
      renderLista([]);
      showStatus(err.message, "err");
    } finally {
      els.btnRefresh.disabled = false;
      els.btnRefresh.textContent = "Atualizar";
    }
  }

  async function carregarUsuarios(silent = false) {
    if (!isAdmin()) return;
    els.btnRefreshUsers.disabled = true;
    try {
      const users = await apiFetch("/admin/users", { withAuth: true });
      renderUsers(users);
      if (!silent) {
        showStatus(`Lista de utilizadores atualizada (${(users || []).length}).`, "ok");
      }
    } catch (err) {
      showStatus(err.message, "err");
    } finally {
      els.btnRefreshUsers.disabled = false;
    }
  }

  function modoCriacao() {
    els.formTitle.textContent = "Novo carro";
    els.btnSalvar.textContent = "Criar";
    els.carroId.value = "";
    els.formCarro.reset();
    els.btnCancelar.classList.add("hidden");
  }

  function modoEdicao(carro) {
    if (!canWriteCars()) return;
    els.formTitle.textContent = `Editar carro #${carro.id}`;
    els.btnSalvar.textContent = "Salvar (PUT)";
    els.carroId.value = String(carro.id);
    els.marca.value = carro.marca;
    els.modelo.value = carro.modelo;
    els.ano.value = String(carro.ano);
    els.btnCancelar.classList.remove("hidden");
    els.marca.focus();
  }

  // --- Eventos de autenticação ---

  els.btnTogglePass.addEventListener("click", () => {
    const showing = els.loginPassword.type === "text";
    els.loginPassword.type = showing ? "password" : "text";
    els.btnTogglePass.textContent = showing ? "Ver" : "Ocultar";
  });

  els.formLogin.addEventListener("submit", async (e) => {
    e.preventDefault();
    els.btnLogin.disabled = true;
    els.btnLogin.textContent = "Entrando…";
    try {
      const data = await apiFetch("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          username: els.loginUsername.value.trim(),
          password: els.loginPassword.value
        })
      });
      accessToken = data.access_token || "";
      currentUser = data.user || null;
      els.formLogin.reset();
      els.loginPassword.type = "password";
      els.btnTogglePass.textContent = "Ver";

      syncAuthUI();
      renderLista(lastCarros);
      showStatus(`Autenticado como ${currentUser.username} (${currentUser.role}).`, "ok");

      if (isAdmin()) {
        await carregarUsuarios(true);
      }
    } catch (err) {
      showStatus(err.message, "err");
    } finally {
      els.btnLogin.disabled = false;
      els.btnLogin.textContent = "Entrar";
    }
  });

  els.btnLogout.addEventListener("click", () => {
    clearSession();
    showStatus("Sessão encerrada.", "info");
  });

  // --- Evento de alteração da própria senha (não-admin) ---

  els.formChangePassword.addEventListener("submit", async (e) => {
    e.preventDefault();
    const currentPassword = els.currentPassword.value;
    const newPassword = els.changeNewPassword.value;
    const confirmPassword = els.confirmNewPassword.value;

    if (newPassword !== confirmPassword) {
      showStatus("A confirmação não coincide com a nova senha.", "err");
      return;
    }

    els.btnChangePassword.disabled = true;
    els.btnChangePassword.textContent = "Alterando…";
    try {
      const res = await apiFetch("/auth/change-password", {
        method: "POST",
        withAuth: true,
        keepSessionOn401: true,
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword
        })
      });
      els.formChangePassword.reset();
      showStatus((res && res.mensagem) || "Senha alterada com sucesso.", "ok");
    } catch (err) {
      showStatus(err.message, "err");
    } finally {
      els.btnChangePassword.disabled = false;
      els.btnChangePassword.textContent = "Alterar senha";
    }
  });

  // --- Eventos de carros ---

  els.btnRefresh.addEventListener("click", () => carregarLista(false));

  els.formFilter.addEventListener("submit", (e) => {
    e.preventDefault();
    carregarLista(false);
  });

  els.btnLimparFiltro.addEventListener("click", () => {
    els.filtroMarca.value = "";
    carregarLista(false);
  });

  els.formCarro.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!canWriteCars()) {
      showStatus("Faça login como editor ou admin para salvar alterações.", "err");
      return;
    }

    const payload = {
      marca: els.marca.value.trim(),
      modelo: els.modelo.value.trim(),
      ano: Number(els.ano.value)
    };
    const id = els.carroId.value.trim();

    try {
      if (id) {
        await apiFetch(`/carros/${id}`, {
          method: "PUT",
          withAuth: true,
          body: JSON.stringify(payload)
        });
        showStatus(`Carro #${id} atualizado.`, "ok");
      } else {
        const created = await apiFetch("/carros", {
          method: "POST",
          withAuth: true,
          body: JSON.stringify(payload)
        });
        showStatus(`Carro criado (id ${created && created.id ? created.id : "?"}).`, "ok");
      }
      modoCriacao();
      await carregarLista(true);
    } catch (err) {
      showStatus(err.message, "err");
    }
  });

  els.btnCancelar.addEventListener("click", modoCriacao);

  els.lista.addEventListener("click", async (e) => {
    const editBtn = e.target.closest(".btn-editar");
    const delBtn = e.target.closest(".btn-excluir");

    if (editBtn) {
      modoEdicao({
        id: Number(editBtn.dataset.id),
        marca: editBtn.dataset.marca,
        modelo: editBtn.dataset.modelo,
        ano: Number(editBtn.dataset.ano)
      });
      return;
    }

    if (delBtn) {
      const id = delBtn.dataset.id;
      if (!window.confirm(`Excluir o carro #${id}?`)) return;
      try {
        await apiFetch(`/carros/${id}`, { method: "DELETE", withAuth: true });
        showStatus(`Carro #${id} excluído.`, "ok");
        if (els.carroId.value === String(id)) modoCriacao();
        await carregarLista(true);
      } catch (err) {
        showStatus(err.message, "err");
      }
    }
  });

  // --- Eventos de administração (Admin) ---

  els.btnReset.addEventListener("click", async () => {
    if (!window.confirm("Restaurar somente a tabela lista_carros a partir do backup?")) return;
    try {
      const data = await apiFetch("/reset", { method: "POST", withAuth: true });
      showStatus((data && data.mensagem) || "Tabela lista_carros restaurada.", "ok");
      modoCriacao();
      await carregarLista(true);
    } catch (err) {
      showStatus(err.message, "err");
    }
  });

  els.btnRefreshUsers.addEventListener("click", () => carregarUsuarios(false));

  els.formCreateUser.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      const created = await apiFetch("/admin/users", {
        method: "POST",
        withAuth: true,
        body: JSON.stringify({
          username: els.newUsername.value.trim(),
          password: els.newPassword.value,
          role: els.newRole.value
        })
      });
      els.formCreateUser.reset();
      els.newRole.value = "editor";
      showStatus(`Utilizador "${created.username}" (${created.role}) criado.`, "ok");
      await carregarUsuarios(true);
    } catch (err) {
      showStatus(err.message, "err");
    }
  });

  els.listaUsers.addEventListener("change", async (e) => {
    const select = e.target.closest(".select-user-role");
    if (!select) return;

    const id = select.dataset.id;
    const role = select.value;
    try {
      const updated = await apiFetch(`/admin/users/${id}/role`, {
        method: "PATCH",
        withAuth: true,
        body: JSON.stringify({ role })
      });
      showStatus(`Perfil de "${updated.username}" alterado para ${updated.role}.`, "ok");
      await carregarUsuarios(true);
    } catch (err) {
      showStatus(err.message, "err");
      await carregarUsuarios(true);
    }
  });

  els.listaUsers.addEventListener("click", async (e) => {
    const statusBtn = e.target.closest(".btn-toggle-status");
    const resetBtn = e.target.closest(".btn-reset-pass");

    if (statusBtn) {
      const id = statusBtn.dataset.id;
      const currentlyActive = statusBtn.dataset.active === "true";
      const nextActive = !currentlyActive;
      const actionLabel = nextActive ? "ativar" : "desativar";
      if (!window.confirm(`Deseja ${actionLabel} o utilizador #${id}?`)) return;

      try {
        const updated = await apiFetch(`/admin/users/${id}/status`, {
          method: "PATCH",
          withAuth: true,
          body: JSON.stringify({ active: nextActive })
        });
        showStatus(
          `Utilizador "${updated.username}" ${updated.active ? "ativado" : "desativado"}.`,
          "ok"
        );
        await carregarUsuarios(true);
      } catch (err) {
        showStatus(err.message, "err");
      }
      return;
    }

    if (resetBtn) {
      const id = resetBtn.dataset.id;
      const username = resetBtn.dataset.username;
      const newPassword = window.prompt(`Nova senha para "${username}" (mínimo 8 caracteres):`);
      if (newPassword === null) return;

      try {
        const res = await apiFetch(`/admin/users/${id}/reset-password`, {
          method: "POST",
          withAuth: true,
          body: JSON.stringify({ new_password: newPassword })
        });
        showStatus((res && res.mensagem) || `Senha de "${username}" redefinida.`, "ok");
      } catch (err) {
        showStatus(err.message, "err");
      }
    }
  });

  // HTMX: injeta Authorization: Bearer automaticamente se houver sessão ativa.
  document.body.addEventListener("htmx:configRequest", (event) => {
    if (accessToken) {
      event.detail.headers["Authorization"] = `Bearer ${accessToken}`;
    }
  });

  syncAuthUI();
  carregarLista(false);
})();
