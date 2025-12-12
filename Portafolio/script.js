/**
 * Portafolio script
 * - Muestra perfil y proyectos del usuario autenticado en BackOffice
 * - Si no hay sesión, usa `personal.json` como fallback
 * - Asume que `../services.js` está incluido y provee: getProjects(), getUser(), isAuthenticated()
 */

// Escapar para seguridad
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}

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
      const img = (project.images && project.images[0]) || project.imagen || project.image || project.images || '';
      const title = project.title || project.titulo || 'Sin título';
      const description = project.description || project.descripcion || '';
      const techArray = project.technologies || project.tecnologias || [];
      const repo = project.repository || project.repositorio || project.repo || '';

      const techs = techArray && techArray.length
        ? `<div class="project-technologies">${techArray.map(t=>`<span class="tech-badge">${escapeHtml(t)}</span>`).join('')}</div>`
        : '';

      const repoBtn = repo ? `<a href="${escapeHtml(repo)}" target="_blank" rel="noopener noreferrer" class="btn-link btn-repo">🔗 Repositorio</a>` : '';

      return `
        <div class="project-card">
          ${img ? `<div class="project-image"><img src="${img}" alt="${escapeHtml(title)}"></div>` : `<div class="project-image"><span>📁</span></div>`}
          <div class="project-content">
            <h3>${escapeHtml(title)}</h3>
            <p>${escapeHtml(description)}</p>
            ${techs}
            <div class="project-links">${repoBtn}</div>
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

  if (githubEl) githubEl.href = data.github || data.githubUrl || data.github_link || '#';
  if (linkedinEl) linkedinEl.href = data.linkedin || data.linkedinUrl || data.linkedin_link || '#';
  if (emailEl) emailEl.href = data.email ? `mailto:${data.email}` : (data.correo ? `mailto:${data.correo}` : '#');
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
  let projects = [];
  let fallback = { projects: [], profile: {} };

  if (typeof isAuthenticated === 'function' && isAuthenticated()) {
    try {
      if (typeof getProjects === 'function') {
        projects = await getProjects();
      }
    } catch (err) {
      console.error('Error obteniendo proyectos desde API:', err);
      // try fallback
      fallback = await loadFallbackPersonal();
      projects = fallback.projects || [];
    }
  } else {
    fallback = await loadFallbackPersonal();
    projects = fallback.projects || [];
  }

  // Merge profile: use fallback values and let profileFromUser override only provided fields
  const mergedProfile = Object.assign({}, fallback.profile || {}, profileFromUser || {});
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

  // Conocimientos: renderizar si vienen de mergedProfile.tecnologias o fallback
  const conocimientosContainer = document.getElementById('conocimientosContainer');
  const techs = mergedProfile.tecnologias || mergedProfile.tecnology || mergedProfile.technologies || [];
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
      const out = document.getElementById('contactMessage');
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
