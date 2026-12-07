/**
 * Portafolio script
 * - Muestra perfil y proyectos del usuario autenticado en BackOffice
 * - Si no hay sesión, usa `personal.json` como fallback
 * - Asume que `../services.js` está incluido y provee: getProjects(), getUser(), isAuthenticated()
 */

// escapeHtml() y safeUrl() vienen de ../services.js

function renderProjects(projects) {
  const container = document.getElementById('projectsContainer');
  if (!container) return;

  if (!projects || projects.length === 0) {
    container.innerHTML = '<p class="no-projects">No hay proyectos para mostrar.</p>';
    return;
  }

  container.innerHTML = projects
    .map(project => {
      // soportar ambas estructuras: { title, description, technologies, repository, images[] }
      // o la variante en español desde personal.json: { titulo, descripcion, tecnologias, repositorio, imagen }
      const rawImg = (project.images && project.images[0]) || project.imagen || project.image || '';
      const img = safeUrl(rawImg, { allowDataImage: true });
      // Logos/ilustraciones: mostrar completas (contain) sobre un fondo de color en vez de recortarlas
      const contain = project.imagenAjuste === 'contain';
      const bg = /^#[0-9a-f]{3,8}$/i.test(project.imagenFondo || '') ? project.imagenFondo : '';
      const title = project.title || project.titulo || 'Sin título';
      const description = project.description || project.descripcion || '';
      const techArray = project.technologies || project.tecnologias || [];
      const repo = safeUrl(project.repository || project.repositorio || project.repo || '');
      const demo = safeUrl(project.demo || '');

      const techs = techArray && techArray.length
        ? `<div class="project-technologies">${techArray.map(t=>`<span class="tech-badge">${escapeHtml(t)}</span>`).join('')}</div>`
        : '';

      const repoBtn = repo ? `<a href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer" class="btn-link btn-repo">🔗 Repositorio</a>` : '';
      const demoBtn = demo ? `<a href="${escapeHtml(demo)}" target="_blank" rel="noopener noreferrer" class="btn-link btn-demo">🌐 Demo</a>` : '';

      return `
        <div class="project-card">
          ${img ? `<div class="project-image${contain ? ' is-contain' : ''}"${contain && bg ? ` style="background:${bg}"` : ''}><img src="${escapeHtml(img)}" alt="${escapeHtml(title)}" loading="lazy"></div>` : `<div class="project-image"><span>📁</span></div>`}
          <div class="project-content">
            <h3>${escapeHtml(title)}</h3>
            <p>${escapeHtml(description)}</p>
            ${techs}
            <div class="project-links">${repoBtn}${demoBtn}</div>
          </div>
        </div>
      `;
    })
    .join('');
}

function applyProfileToDOM(data) {
  // elementos esperados en index.html
  const fotoEl = document.getElementById('fotoPerfil');
  const nombreEl = document.getElementById('nombrePerfil');
  const puestoEl = document.getElementById('puestoPerfil');
  const bioEl = document.getElementById('bioPerfil');
  const githubEl = document.getElementById('githubLink');
  const linkedinEl = document.getElementById('linkedinLink');
  const emailEl = document.getElementById('emailLink');

  if (fotoEl) {
    fotoEl.src = data.foto || data.fotoperfil || data.photo || data.avatar || 'fotoperfil.jpg';
    // if image fails to load, fallback to default
    fotoEl.onerror = function () {
      if (this.src && !this.dataset._fallback) {
        this.dataset._fallback = '1';
        this.src = 'fotoperfil.jpg';
      }
    };
  }
  if (nombreEl) nombreEl.textContent = data.nombre || data.name || data.username || '';
  if (puestoEl) puestoEl.textContent = data.puesto || data.title || data.role || '';
  if (bioEl) bioEl.textContent = data.bio || data.description || '';

  // Mostrar cada enlace solo si hay un valor válido; si no, ocultarlo
  function setLink(el, href) {
    if (!el) return;
    if (href) {
      el.href = href;
      el.style.display = '';
    } else {
      el.removeAttribute('href');
      el.style.display = 'none';
    }
  }
  setLink(githubEl, safeUrl(data.github || data.githubUrl || data.github_link || ''));
  setLink(linkedinEl, safeUrl(data.linkedin || data.linkedinUrl || data.linkedin_link || ''));
  const mail = data.email || data.correo || '';
  setLink(emailEl, mail ? `mailto:${encodeURIComponent(mail).replace(/%40/g, '@')}` : '');
}

async function loadFallbackPersonal() {
  try {
    // First try: embedded JSON in the page (helps when opening via file://)
    const embedded = document.getElementById('personalJsonData');
    if (embedded && embedded.textContent && embedded.textContent.trim()) {
      try {
        const data = JSON.parse(embedded.textContent);
        return { projects: data.proyectos || data.projects || [], profile: data };
      } catch (e) {
        console.warn('Embedded personalJsonData found but JSON parse failed', e);
        // fall through to fetch
      }
    }

    // Fallback: try fetch from same folder
    const res = await fetch('./personal.json');
    if (!res.ok) {
      console.warn('Fetch personal.json not ok', res.status);
      return { projects: [], profile: {} };
    }
    const text = await res.text();
    const data = text ? JSON.parse(text) : null;
    if (!data) return { projects: [], profile: {} };
    return { projects: data.proyectos || data.projects || [], profile: data };
  } catch (err) {
    console.warn('No se pudo leer personal.json', err);
    return { projects: [], profile: {} };
  }
}

// Cargar página: preferir datos desde BackOffice si hay sesión
document.addEventListener('DOMContentLoaded', async () => {
  // 1) profile from local user if available
  let profileFromUser = null;
  try {
    if (typeof getUser === 'function') {
      profileFromUser = getUser();
    } else if (localStorage.getItem('user')) {
      profileFromUser = JSON.parse(localStorage.getItem('user'));
    }
  } catch (err) {
    console.warn('Error leyendo usuario desde localStorage', err);
  }

  // 2) projects: if authenticated, fetch from API (BackOffice); else fallback to personal.json
  // El perfil (bio, puesto, conocimientos, links) siempre sale de personal.json,
  // con o sin sesión. La sesión solo cambia el origen de los proyectos.
  const fallback = await loadFallbackPersonal();
  let projects = fallback.projects || [];

  if (typeof isAuthenticated === 'function' && isAuthenticated() && typeof getProjects === 'function') {
    try {
      const apiProjects = await getProjects();
      if (Array.isArray(apiProjects) && apiProjects.length > 0) {
        // La API no guarda cómo ajustar la imagen: se toma de personal.json si el repositorio coincide
        const meta = new Map((fallback.projects || []).map(p => [String(p.repositorio || '').toLowerCase(), p]));
        projects = apiProjects.map(p => {
          const m = meta.get(String(p.repository || '').toLowerCase());
          return m ? Object.assign({}, p, { imagenAjuste: m.imagenAjuste, imagenFondo: m.imagenFondo }) : p;
        });
      }
    } catch (err) {
      console.error('Error obteniendo proyectos desde API, usando personal.json:', err);
    }
  }

  // Merge profile: personal.json es la base; del usuario de sesión solo tomamos el email
  // (el objeto user de la API trae campos como name/title que pisarían los del perfil)
  const mergedProfile = Object.assign({}, fallback.profile || {});
  if (profileFromUser && profileFromUser.email && !mergedProfile.email) {
    mergedProfile.email = profileFromUser.email;
  }
  // Debugging logs: print profiles to console to help identify missing fields
  try {
    console.log('Portafolio: profileFromUser =', profileFromUser);
    console.log('Portafolio: fallback.profile =', fallback.profile);
    console.log('Portafolio: mergedProfile =', mergedProfile);
  } catch (e) {
    // ignore
  }
  applyProfileToDOM(mergedProfile);
  renderProjects(projects);

  // Fill debug panel (if present) with readable JSON
  try {
    const showDebug = new URLSearchParams(window.location.search).get('debug') === '1';
    const debugPanel = document.getElementById('debugPanel');
    const debugEl = document.getElementById('debugContent');
    if (!showDebug && debugPanel) {
      debugPanel.style.display = 'none';
    }
    if (showDebug && debugEl) {
      const out = {
        profileFromUser: profileFromUser || null,
        fallbackProfile: fallback.profile || null,
        mergedProfile: mergedProfile || null,
        projects: projects || []
      };
      debugEl.textContent = JSON.stringify(out, null, 2);
      const closeBtn = document.getElementById('debugClose');
      if (closeBtn) {
        closeBtn.addEventListener('click', function () {
          if (debugPanel) debugPanel.style.display = 'none';
        });
      }
    }
  } catch (err) {
    // ignore
  }

  // Conocimientos: personal.json los guarda en `conocimientos` (se aceptan alias por compatibilidad)
  const conocimientosContainer = document.getElementById('conocimientosContainer');
  const techs = mergedProfile.conocimientos || mergedProfile.tecnologias || mergedProfile.technologies || [];
  if (conocimientosContainer) {
    conocimientosContainer.innerHTML = techs.length
      ? techs.map(t => `<div class="tech-item"><i class="fas fa-code"></i><p>${escapeHtml(t)}</p></div>`).join('')
      : '<p style="color: #9ca3af; text-align:center;">No hay conocimientos listados.</p>';
  }

  // Contact form handling (simple, client-side)
  const contactForm = document.getElementById('contactForm');
  if (contactForm) {
    contactForm.addEventListener('submit', function (e) {
      e.preventDefault();
      const name = document.getElementById('contactName').value.trim();
      const email = document.getElementById('contactEmail').value.trim();
      const message = document.getElementById('contactMessage').value.trim();
      const out = document.getElementById('contactFeedback');
      if (!name || !email || !message) {
        if (out) { out.textContent = 'Completa todos los campos.'; out.className = 'search-message error'; }
        return;
      }
      // Simple feedback — no backend configured here
      if (out) { out.textContent = 'Mensaje enviado. Gracias!'; out.className = 'search-message success'; }
      contactForm.reset();
    });
  }
});
