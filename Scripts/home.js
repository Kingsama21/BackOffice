// Home page script
document.addEventListener('DOMContentLoaded', function () {
  // Proteger acceso y cargar proyectos
  async function initHome() {
    // Proteger acceso: si no hay token, redirigir a Login
    if (!isAuthenticated()) {
      console.log('No autenticado. Redirigiendo a Login...');
      setTimeout(() => {
        window.location.href = 'Login.html';
      }, 500);
      return;
    }

    // Obtener usuario y saludar
    const user = getUser();
    if (user && user.name) {
      const el = document.getElementById('userGreeting');
      if (el) el.textContent = `Hola, ${user.name}`;
    } else {
      const el = document.getElementById('userGreeting');
      if (el) el.textContent = 'Hola, usuario autenticado';
    }

    // Cargar proyectos
    await loadProjects();
  }

  /**
   * Cargar y mostrar proyectos del usuario
   */
  async function loadProjects() {
    try {
      const projects = await getProjects();
      const container = document.getElementById('projectsList');

      if (!projects || projects.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: #9ca3af;">No tienes ningun proyecto. Crea uno para empezar.</p>';
        return;
      }

      // Todo dato que viene de la API se escapa: se muestra como texto, nunca como HTML
      container.innerHTML = projects.map(project => {
        const img = safeUrl(project.images && project.images[0], { allowDataImage: true });
        const repo = safeUrl(project.repository);
        const techs = Array.isArray(project.technologies) ? project.technologies : [];
        const id = escapeHtml(project._id);
        return `
        <div class="project-card">
          ${img ? `
            <div class="project-image">
              <img src="${escapeHtml(img)}" alt="${escapeHtml(project.title)} preview">
            </div>
          ` : ''}
          <div class="project-content">
            <h3>${escapeHtml(project.title)}</h3>
            <p>${escapeHtml(project.description)}</p>
            ${techs.length > 0 ? `<div class="project-technologies">${techs.map(t => `<span class="tech-badge">${escapeHtml(t)}</span>`).join('')}</div>` : ''}
            ${repo ? `<p style="margin-top:0.5rem;"><a href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer" style="color: #2b6cb0; text-decoration: none;">Ver repositorio</a></p>` : ''}
            <div style="display: flex; gap: 0.5rem; margin-top:0.75rem;">
              <button type="button" data-action="edit" data-id="${id}" class="btn" style="padding: 0.5rem 1rem; font-size: 0.9rem;">✏️ Editar</button>
              <button type="button" data-action="delete" data-id="${id}" data-title="${escapeHtml(project.title)}" class="btn btn-outline" style="padding: 0.5rem 1rem; font-size: 0.9rem;">🗑️ Eliminar</button>
            </div>
          </div>
        </div>
      `;
      }).join('');
    } catch (error) {
      console.error(error);
      const el = document.getElementById('projectsList');
      if (el) el.innerHTML = `<p style="color: red;">Error al cargar proyectos: ${escapeHtml(error.message)}</p>`;
    }
  }

  // Delegación de eventos para Editar/Eliminar (sin onclick inline)
  const projectsListEl = document.getElementById('projectsList');
  if (projectsListEl) {
    projectsListEl.addEventListener('click', function (e) {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = btn.dataset.id;
      if (btn.dataset.action === 'edit') editProject(id);
      else if (btn.dataset.action === 'delete') deleteProjectConfirm(id, btn.dataset.title);
    });
  }

  // Mostrar formulario para nuevo proyecto
  const newBtn = document.getElementById('newProjectBtn');
  if (newBtn) {
    newBtn.addEventListener('click', function () {
      document.getElementById('projectFormContainer').style.display = 'block';
      document.getElementById('formTitle').textContent = 'Agregar Nuevo Proyecto';
      document.getElementById('projectForm').reset();
      document.getElementById('projectId').value = '';
      // reset image preview state
      clearImagePreview();
      document.getElementById('projectForm').scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Image inputs and preview handling
  const imageUrlInput = document.getElementById('projectImageUrl');
  const imageFileInput = document.getElementById('projectImageFile');
  const imagePreviewContainer = document.getElementById('imagePreviewContainer');
  const imagePreviewEl = document.getElementById('imagePreview');
  const changeImageBtn = document.getElementById('changeImageBtn');

  // selected image data stored globally on window for simplicity
  window.__selectedImageData = null;

  function showImagePreview(src) {
    if (!imagePreviewContainer || !imagePreviewEl) return;
    const safeSrc = safeUrl(src, { allowDataImage: true });
    imagePreviewEl.textContent = '';
    if (!safeSrc) {
      window.__selectedImageData = null;
      imagePreviewContainer.style.display = 'none';
      return;
    }
    const imgEl = document.createElement('img');
    imgEl.src = safeSrc;
    imgEl.alt = 'preview';
    imgEl.style.cssText = 'max-width:100%;border-radius:6px;';
    imagePreviewEl.appendChild(imgEl);
    imagePreviewContainer.style.display = 'block';
    // keep selected data
    window.__selectedImageData = src;
  }

  function clearImagePreview() {
    if (!imagePreviewContainer || !imagePreviewEl) return;
    imagePreviewEl.innerHTML = '';
    imagePreviewContainer.style.display = 'none';
    window.__selectedImageData = null;
    if (changeImageBtn) changeImageBtn.style.display = 'none';
    if (imageUrlInput) imageUrlInput.value = '';
    if (imageFileInput) imageFileInput.value = '';
  }

  if (imageUrlInput) {
    imageUrlInput.addEventListener('input', function () {
      const v = (this.value || '').trim();
      if (!v) {
        // if there is no url and no file selected, clear
        if (!window.__selectedImageData) clearImagePreview();
        return;
      }
      showImagePreview(v);
    });
  }

  if (imageFileInput) {
    imageFileInput.addEventListener('change', function () {
      const file = this.files && this.files[0];
      if (!file) return;
      const maxSize = 2 * 1024 * 1024; // 2MB
      if (file.size > maxSize) {
        alert('El archivo es demasiado grande. Máximo 2MB.');
        this.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = function (ev) {
        const dataUrl = ev.target.result;
        showImagePreview(dataUrl);
      };
      reader.readAsDataURL(file);
    });
  }

  if (changeImageBtn) {
    changeImageBtn.addEventListener('click', function () {
      // allow user to pick a new image
      clearImagePreview();
      // show inputs already visible; focus file input
      if (imageFileInput) imageFileInput.focus();
    });
  }

  // Cancelar formulario
  const cancelBtn = document.getElementById('cancelBtn');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', function () {
      document.getElementById('projectFormContainer').style.display = 'none';
      document.getElementById('projectForm').reset();
    });
  }

  // Guardar proyecto (crear o actualizar)
  const form = document.getElementById('projectForm');
  if (form) {
    form.addEventListener('submit', async function (e) {
      e.preventDefault();

      const title = document.getElementById('projectTitle').value.trim();
      const description = document.getElementById('projectDesc').value.trim();
      const technologies = document.getElementById('projectTech').value
        .split(',')
        .map(t => t.trim())
        .filter(t => t);
      const repository = document.getElementById('projectRepo').value.trim();
      const projectId = document.getElementById('projectId').value;

      const projectData = {
        title,
        description,
        technologies,
        repository: repository || undefined,
        images: [],
      };

      // include image if was selected (dataURL or remote URL)
      if (window.__selectedImageData) {
        projectData.images = [window.__selectedImageData];
      }

      try {
        if (projectId) {
          // Actualizar proyecto existente
          await updateProject(projectId, projectData);
          alert('Proyecto actualizado exitosamente');
        } else {
          // Crear nuevo proyecto
          await createProject(projectData);
          alert('Proyecto creado exitosamente');
        }

        // Limpiar y recargar
        document.getElementById('projectFormContainer').style.display = 'none';
        document.getElementById('projectForm').reset();
        await loadProjects();
      } catch (error) {
        alert(`Error: ${error.message}`);
        console.error(error);
      }
    });
  }

  // Editar proyecto (función global usada por botones dinàmicos)
  window.editProject = async function (projectId) {
    try {
      const project = await getProjectById(projectId);

      // Llenar formulario con datos del proyecto
      document.getElementById('projectTitle').value = project.title;
      document.getElementById('projectDesc').value = project.description;
      document.getElementById('projectTech').value = (project.technologies || []).join(', ');
      document.getElementById('projectRepo').value = project.repository || '';
      document.getElementById('projectId').value = projectId;

      // prefill image preview if exists
      if (project.images && project.images.length > 0 && project.images[0]) {
        showImagePreview(project.images[0]);
        // when editing, set selectedImageData to current image so it remains unless changed
        window.__selectedImageData = project.images[0];
        // show change button so user can replace
        const changeBtn = document.getElementById('changeImageBtn');
        if (changeBtn) changeBtn.style.display = 'inline-block';
      } else {
        clearImagePreview();
      }

      // Mostrar formulario
      document.getElementById('formTitle').textContent = 'Editar Proyecto';
      document.getElementById('projectFormContainer').style.display = 'block';
      document.getElementById('projectForm').scrollIntoView({ behavior: 'smooth' });
    } catch (error) {
      alert(`Error al cargar proyecto: ${error.message}`);
      console.error(error);
    }
  };

  // Confirmar y eliminar proyecto
  window.deleteProjectConfirm = async function (projectId, title) {
    if (!confirm(`¿Estás seguro de que deseas eliminar "${title}"?`)) {
      return;
    }

    try {
      await deleteProject(projectId);
      alert('Proyecto eliminado exitosamente');
      await loadProjects();
    } catch (error) {
      alert(`Error al eliminar: ${error.message}`);
      console.error(error);
    }
  };

  // Importar a la API los proyectos de GitHub (Scripts/github-projects.js) que aún no existan.
  // Se hace con la sesión del usuario: no se pide ni se guarda ninguna credencial.
  const importBtn = document.getElementById('importGithubBtn');
  const importStatus = document.getElementById('importStatus');
  if (importBtn) {
    importBtn.addEventListener('click', async function () {
      const seed = Array.isArray(window.GITHUB_PROJECTS) ? window.GITHUB_PROJECTS : [];
      if (!seed.length) {
        alert('No hay proyectos de GitHub configurados en Scripts/github-projects.js');
        return;
      }

      const say = (msg) => { importStatus.style.display = 'block'; importStatus.textContent = msg; };
      importBtn.disabled = true;
      try {
        // Evitar duplicados: se compara por repositorio (o por título si no hay repositorio)
        const existing = (await getProjects()) || [];
        const norm = (s) => String(s || '').trim().toLowerCase().replace(/\.git$|\/$/g, '');
        const haveRepos = new Set(existing.map(p => norm(p.repository)).filter(Boolean));
        const haveTitles = new Set(existing.map(p => norm(p.title)));
        const pending = seed.filter(p => !haveRepos.has(norm(p.repository)) && !haveTitles.has(norm(p.title)));

        if (!pending.length) {
          say('Ya tienes todos tus proyectos de GitHub en el BackOffice. No hay nada que importar.');
          return;
        }
        if (!confirm(`Se agregarán ${pending.length} proyecto(s) de GitHub a tu cuenta:\n\n• ${pending.map(p => p.title).join('\n• ')}\n\n¿Continuar?`)) {
          return;
        }

        const failed = [];
        let done = 0;
        for (const p of pending) {
          say(`Importando ${done + 1} de ${pending.length}: ${p.title}…`);
          try {
            await createProject(p);
            done++;
          } catch (err) {
            console.error('Import error', p.title, err);
            failed.push(`${p.title} (${err.message})`);
          }
        }

        say(failed.length
          ? `Importados ${done} de ${pending.length}. Fallaron: ${failed.join('; ')}`
          : `Listo: se importaron ${done} proyecto(s).`);
        await loadProjects();
      } catch (error) {
        alert(`Error al importar: ${error.message}`);
        console.error(error);
      } finally {
        importBtn.disabled = false;
      }
    });
  }

  // Logout
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
      logout();
      window.location.replace('Login.html');
    });
  }

  // Inicializar cuando cargue la página
  initHome();
});
