(function () {
  const shell = document.getElementById('shell');
  const btnMenu = document.getElementById('btnMenu');
  const btnSidebarCollapse = document.getElementById('btnSidebarCollapse');
  const langSelect = document.getElementById('langSelect');
  const themeSelect = document.getElementById('themeSelect');
  const globalSearch = document.getElementById('globalSearch');
  const formPill = document.getElementById('formPill');
  const welcomeName = document.getElementById('welcomeName');
  const btnSetName = document.getElementById('btnSetName');
  const helpBox = document.getElementById('helpBox');

  const THEME_KEY = 'ihcTheme';
  function prefersDark() {
    try {
      return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    } catch {
      return false;
    }
  }

  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
  }

  function isMobile() {
    return window.matchMedia('(max-width: 820px)').matches;
  }

  function closeSidebarMobile() {
    document.body.classList.remove('sidebarOpen');
  }

  function toggleSidebarMobile() {
    document.body.classList.toggle('sidebarOpen');
  }

  function toggleSidebarCollapseDesktop() {
    if (!shell) return;
    shell.classList.toggle('sidebarCollapsed');
    const collapsed = shell.classList.contains('sidebarCollapsed');
    localStorage.setItem('ihcSidebarCollapsed', collapsed ? '1' : '0');
    window.dispatchEvent(new CustomEvent('ihc:layout')); // allow map to resize
  }

  function applySavedState() {
    if (!shell) return;
    const collapsed = localStorage.getItem('ihcSidebarCollapsed') === '1';
    if (collapsed) shell.classList.add('sidebarCollapsed');

    const savedLang = localStorage.getItem('ihcLang');
    if (savedLang && langSelect) {
      langSelect.value = savedLang;
    }

    const savedTheme = localStorage.getItem(THEME_KEY);
    const theme = savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : prefersDark() ? 'dark' : 'light';
    if (themeSelect) themeSelect.value = theme;
    applyTheme(theme);

    const name = localStorage.getItem('ihcUserName') || '';
    if (welcomeName) welcomeName.textContent = name || 'Usuario';
  }

  const dict = {
    es: {
      systemName: 'Predicción de Tráfico con IA',
      systemTagline: 'Planificador de rutas con tráfico en vivo',
      currentFormLabel: 'Estás en',
      welcomeTitle: 'Bienvenido/a',
      welcomeSub: 'Escribe tu ruta y mira sugerencias por hora de salida.',
      newsTitle: 'Novedades',
      news1: 'Chat: describe tu viaje en lenguaje natural.',
      news2: 'Soporte Google/Azure (según PROVIDER).',
      helpTitle: 'Ayuda contextual',
      helpDefault:
        'Tip: puedes escribir coordenadas "lat,lon" si el geocoding falla.\n' +
        'Ej: Origen: -1.045,-80.658; Destino: -0.9527693,-80.7454409',
      navShortcuts: 'Atajos',
      navForms: 'Formularios',
      navDashboard: 'Panel general',
      navPredict: 'Planificador de rutas',
      navChat: 'Chat',
      navMap: 'Mapa',
      navSupport: 'Soporte y contacto',
      a11yFloatingLabel: 'Accesibilidad',
      navContext: 'Submenús',
      subForm: 'Formulario',
      subChat: 'Asistente conversacional',
      subMap: 'Ver mapa',
      supportHint: 'Ayuda y canales',
      supportTitle: 'Mesa de ayuda',
      supportTipsTitle: 'Consejos rápidos',
      supportTip1: 'Usa lugares conocidos o coordenadas si falla el geocoding.',
      supportTip2: 'Si el mapa se ve vacío, prueba acercar/alejar o recargar.',
      a11yHint: 'Usabilidad y carga cognitiva',
      a11yText:
        'Navega con teclado (Tab/Shift+Tab). Los controles muestran foco visible. Usa el menú para saltar entre secciones.',
      a11yText2:
        'Recomendación: mantén una sola tarea a la vez (Primero origen/destino, luego hora), para reducir errores.',
      footerInstitutionTitle: 'Información institucional',
      footerInstitutionText: 'Sistema de predicción de viajes con tráfico.',
      footerSupportTitle: 'Soporte / contacto',
      footerPolicyTitle: 'Política de usos',
      footerTerms: 'Términos',
      footerPrivacy: 'Privacidad',
      themeLight: 'Claro',
      themeDark: 'Oscuro',
      searchPlaceholder: 'Buscar en el menú…',
      setName: 'Cambiar nombre',
      // Accesibilidad Auditiva
      a11yAuditoryTitle: 'Accesibilidad Auditiva',
      a11yVisualAlerts: 'Alertas visuales en lugar de sonidos',
      a11yVisualAlertsDesc: 'Las notificaciones mostrarán alertas visuales en pantalla',
      a11yVideoDemo: 'Demostración de video con subtítulos',
      a11yVideoPlay: '▶ Reproducir',
      a11yVideoStop: '⏹ Detener',
      a11yVideoSubtitles: '📝 Subtítulos On/Off',
      a11yTranscription: 'Transcripción de audio en tiempo real',
      a11yStartListening: '🎤 Iniciar escucha',
      a11yStopListening: '⏹ Detener',
      a11yTranscriptionPlaceholder: 'La transcripción aparecerá aquí...',
      a11ySignLanguage: 'Intérprete de lengua de señas',
      a11yAvatarReady: 'Avatar listo para interpretar',
      a11yInterpretWelcome: 'Interpretar "Bienvenido"',
      a11yInterpretRoute: 'Interpretar "Planificar ruta"',
      a11yInterpretHelp: 'Interpretar "Ayuda"',
      a11yAudioControl: 'Control de audio global',
      a11yPauseAll: '⏸ Pausar todo el audio',
      a11yStopAll: '⏹ Detener todo el audio',
      a11yAudioStatus: 'Estado: Sin audio activo',
      // Accesibilidad Visual
      a11yVisualTitle: 'Accesibilidad Visual',
      a11yThemeControl: 'Tema y contraste',
      a11yHighContrast: 'Alto contraste',
      a11yHighContrastDesc: 'Mejora la legibilidad con colores de alto contraste',
      a11yTextSize: 'Tamaño del texto',
      a11yDecrease: '- Reducir',
      a11yIncrease: '+ Aumentar',
      a11yReset: '↻ Restablecer',
      a11yFontType: 'Tipo de fuente',
      a11yFontDefault: 'Predeterminada',
      a11yCustomColors: 'Colores personalizados',
      a11yTextColor: 'Color de texto:',
      a11yBgColor: 'Color de fondo:',
      a11yResetColors: 'Restablecer colores',
      a11yNarrator: 'Narrador integrado (Texto a voz)',
      a11yEnableNarrator: 'Activar narrador automático',
      a11yNarratorDesc: 'Lee automáticamente el texto al pasar el cursor',
      a11yNarratorSpeed: 'Velocidad:',
      a11yNarratorVoice: 'Voz:',
      a11yReadText: '🔊 Leer texto',
      a11yStopReading: '⏹ Detener lectura',
      a11yLinkHighlight: 'Resaltado de enlaces y foco',
      a11yEnhancedFocus: 'Foco visible mejorado',
      a11yUnderlineLinks: 'Resaltar elementos interactivos',
      a11ySpacing: 'Espaciado de texto',
      a11yLetterSpacing: 'Espacio entre letras:',
      a11yLineHeight: 'Altura de línea:',
      a11yResetSpacing: 'Restablecer espaciado',
      // Accesibilidad Motriz
      a11yMotorTitle: 'Accesibilidad Motriz',
      a11yKeyboardNav: 'Navegación por teclado',
      a11yTabDesc: 'Navegar entre elementos',
      a11yShiftTabDesc: 'Navegar atrás',
      a11yEnterDesc: 'Activar elemento',
      a11yEscDesc: 'Cerrar/Cancelar',
      a11ySpaceDesc: 'Activar botón/checkbox',
      a11yShowKeyboardHints: 'Mostrar ayuda de navegación',
      a11yLargeButtons: 'Botones grandes',
      a11yEnableLargeButtons: 'Activar botones grandes',
      a11yLargeButtonsDesc: 'Aumenta el tamaño de todos los botones para facilitar el clic',
      a11yButtonSize: 'Tamaño de botones:',
      a11yKeyboardShortcuts: 'Atajos de teclado personalizados',
      a11yShortcutDashboard: 'Ir al panel:',
      a11yShortcutPredict: 'Planificador de rutas:',
      a11yShortcutChat: 'Chat:',
      a11yShortcutMap: 'Mapa:',
      a11yShortcutAccessibility: 'Accesibilidad:',
      a11yShortcutHelp: 'Mostrar ayuda:',
      a11yEnableShortcuts: 'Activar atajos de teclado',
      a11yVoiceControl: 'Control por voz / Dictado',
      a11yEnableVoiceControl: 'Activar control por voz',
      a11yVoiceControlDesc: 'Di comandos para navegar por la aplicación',
      a11yVoiceCommands: 'Comandos disponibles:',
      a11yVoiceStatusOff: 'Control por voz: Desactivado',
      a11yAutoScrollBlock: 'Control de desplazamiento automático',
      a11yBlockAutoScroll: 'Bloquear desplazamiento automático',
      a11yBlockAutoPlay: 'Bloquear reproducción automática',
      a11yReduceMotion: 'Reducir animaciones',
      a11yClickArea: 'Zona de clic extendida',
      a11yEnableExtendedClick: 'Activar zonas de clic más grandes',
      a11yExtendedClickDesc: 'Facilita hacer clic en elementos pequeños',
    },
    en: {
      systemName: 'AI Traffic Prediction',
      systemTagline: 'Route planning with live traffic',
      currentFormLabel: 'You are in',
      welcomeTitle: 'Welcome',
      welcomeSub: 'Enter your route and see time-based suggestions.',
      newsTitle: 'What’s new',
      news1: 'Chat: describe your trip in natural language.',
      news2: 'Google/Azure support (via PROVIDER).',
      helpTitle: 'Contextual help',
      helpDefault:
        'Tip: you can enter coordinates as "lat,lon" if geocoding fails.\n' +
        'Example: Origin: -1.045,-80.658; Destination: -0.9527693,-80.7454409',
      navShortcuts: 'Shortcuts',
      navForms: 'Forms',
      navDashboard: 'Overview',
      navPredict: 'Route planner',
      navChat: 'Chat',
      navMap: 'Map',
      navSupport: 'Support & contact',
      a11yFloatingLabel: 'Accessibility',
      navContext: 'Submenus',
      subForm: 'Form',
      subChat: 'Conversational assistant',
      subMap: 'View map',
      supportHint: 'Help channels',
      supportTitle: 'Help desk',
      supportTipsTitle: 'Quick tips',
      supportTip1: 'Use well-known places or coordinates if geocoding fails.',
      supportTip2: 'If the map looks empty, zoom in/out or refresh.',
      a11yHint: 'Usability and cognitive load',
      a11yText:
        'Use keyboard navigation (Tab/Shift+Tab). Controls show a visible focus ring. Use the menu to jump between sections.',
      a11yText2:
        'Recommendation: do one task at a time (Origin/Destination first, then time) to reduce errors.',
      footerInstitutionTitle: 'Institutional information',
      footerInstitutionText: 'Traffic-aware trip estimates.',
      footerSupportTitle: 'Support / contact',
      footerPolicyTitle: 'Usage policy',
      footerTerms: 'Terms',
      footerPrivacy: 'Privacy',
      themeLight: 'Light',
      themeDark: 'Dark',
      searchPlaceholder: 'Search menu…',
      setName: 'Change name',
      // Auditory Accessibility
      a11yAuditoryTitle: 'Auditory Accessibility',
      a11yVisualAlerts: 'Visual alerts instead of sounds',
      a11yVisualAlertsDesc: 'Notifications will display visual alerts on screen',
      a11yVideoDemo: 'Video demonstration with subtitles',
      a11yVideoPlay: '▶ Play',
      a11yVideoStop: '⏹ Stop',
      a11yVideoSubtitles: '📝 Subtitles On/Off',
      a11yTranscription: 'Real-time audio transcription',
      a11yStartListening: '🎤 Start listening',
      a11yStopListening: '⏹ Stop',
      a11yTranscriptionPlaceholder: 'Transcription will appear here...',
      a11ySignLanguage: 'Sign language interpreter',
      a11yAvatarReady: 'Avatar ready to interpret',
      a11yInterpretWelcome: 'Interpret "Welcome"',
      a11yInterpretRoute: 'Interpret "Plan route"',
      a11yInterpretHelp: 'Interpret "Help"',
      a11yAudioControl: 'Global audio control',
      a11yPauseAll: '⏸ Pause all audio',
      a11yStopAll: '⏹ Stop all audio',
      a11yAudioStatus: 'Status: No active audio',
      // Visual Accessibility
      a11yVisualTitle: 'Visual Accessibility',
      a11yThemeControl: 'Theme and contrast',
      a11yHighContrast: 'High contrast',
      a11yHighContrastDesc: 'Improves readability with high contrast colors',
      a11yTextSize: 'Text size',
      a11yDecrease: '- Decrease',
      a11yIncrease: '+ Increase',
      a11yReset: '↻ Reset',
      a11yFontType: 'Font type',
      a11yFontDefault: 'Default',
      a11yCustomColors: 'Custom colors',
      a11yTextColor: 'Text color:',
      a11yBgColor: 'Background color:',
      a11yResetColors: 'Reset colors',
      a11yNarrator: 'Integrated narrator (Text to speech)',
      a11yEnableNarrator: 'Enable automatic narrator',
      a11yNarratorDesc: 'Automatically reads text on hover',
      a11yNarratorSpeed: 'Speed:',
      a11yNarratorVoice: 'Voice:',
      a11yReadText: '🔊 Read text',
      a11yStopReading: '⏹ Stop reading',
      a11yLinkHighlight: 'Link and focus highlighting',
      a11yEnhancedFocus: 'Enhanced visible focus',
      a11yUnderlineLinks: 'Highlight interactive elements',
      a11ySpacing: 'Text spacing',
      a11yLetterSpacing: 'Letter spacing:',
      a11yLineHeight: 'Line height:',
      a11yResetSpacing: 'Reset spacing',
      // Motor Accessibility
      a11yMotorTitle: 'Motor Accessibility',
      a11yKeyboardNav: 'Keyboard navigation',
      a11yTabDesc: 'Navigate between elements',
      a11yShiftTabDesc: 'Navigate backwards',
      a11yEnterDesc: 'Activate element',
      a11yEscDesc: 'Close/Cancel',
      a11ySpaceDesc: 'Activate button/checkbox',
      a11yShowKeyboardHints: 'Show navigation help',
      a11yLargeButtons: 'Large buttons',
      a11yEnableLargeButtons: 'Enable large buttons',
      a11yLargeButtonsDesc: 'Increases the size of all buttons for easier clicking',
      a11yButtonSize: 'Button size:',
      a11yKeyboardShortcuts: 'Custom keyboard shortcuts',
      a11yShortcutDashboard: 'Go to dashboard:',
      a11yShortcutPredict: 'Route planner:',
      a11yShortcutChat: 'Chat:',
      a11yShortcutMap: 'Map:',
      a11yShortcutAccessibility: 'Accessibility:',
      a11yShortcutHelp: 'Show help:',
      a11yEnableShortcuts: 'Enable keyboard shortcuts',
      a11yVoiceControl: 'Voice control / Dictation',
      a11yEnableVoiceControl: 'Enable voice control',
      a11yVoiceControlDesc: 'Say commands to navigate the application',
      a11yVoiceCommands: 'Available commands:',
      a11yVoiceStatusOff: 'Voice control: Disabled',
      a11yAutoScrollBlock: 'Auto-scroll control',
      a11yBlockAutoScroll: 'Block auto-scroll',
      a11yBlockAutoPlay: 'Block auto-play',
      a11yReduceMotion: 'Reduce animations',
      a11yClickArea: 'Extended click area',
      a11yEnableExtendedClick: 'Enable larger click areas',
      a11yExtendedClickDesc: 'Makes it easier to click on small elements',
    },
  };

  function t(key) {
    const lang = (langSelect && langSelect.value) || 'es';
    return dict[lang]?.[key] ?? dict.es[key] ?? '';
  }

  function applyI18n() {
    const nodes = document.querySelectorAll('[data-i18n]');
    for (const el of nodes) {
      const key = el.getAttribute('data-i18n');
      if (!key) continue;
      el.textContent = t(key);
    }

    const ph = document.querySelectorAll('[data-i18n-placeholder]');
    for (const el of ph) {
      const key = el.getAttribute('data-i18n-placeholder');
      if (!key) continue;
      el.setAttribute('placeholder', t(key));
    }

    if (formPill) formPill.textContent = t('currentFormLabel');
    if (helpBox) helpBox.textContent = t('helpDefault');
  }

  function setActiveForm(formId) {
    // Highlight nav
    const items = document.querySelectorAll('[data-nav]');
    for (const i of items) i.classList.remove('active');
    const active = document.querySelector(`[data-nav="${formId}"]`);
    if (active) active.classList.add('active');

    if (formPill) {
      const label =
        formId === 'dashboard'
          ? t('navDashboard')
          : formId === 'chat'
            ? t('navChat')
            : formId === 'map'
              ? t('navMap')
              : formId === 'support'
                ? t('navSupport')
                : formId === 'accessibility'
                  ? t('navAccessibility')
                  : t('navPredict');
      formPill.textContent = `${t('currentFormLabel')}: ${label}`;
    }

    if (helpBox) {
      if (formId === 'chat') {
        helpBox.textContent =
          (langSelect?.value || 'es') === 'en'
            ? 'Try: "I am at Montecristi and I want to go to ULEAM tomorrow at 2pm" (Spanish also works).'
            : 'Prueba: “Estoy en Montecristi y quiero ir a ULEAM mañana a las 14:00”.';
      } else if (formId === 'predict') {
        helpBox.textContent =
          (langSelect?.value || 'es') === 'en'
            ? 'You can leave departAt empty to use current time. ISO is supported.'
            : 'Puedes dejar departAt vacío para usar la hora actual. También acepta ISO.';
      } else if (formId === 'support') {
        helpBox.textContent =
          (langSelect?.value || 'es') === 'en'
            ? 'If something fails, share the exact route text and the time you used.'
            : 'Si algo falla, comparte el texto exacto de la ruta y la hora usada.';
      } else if (formId === 'accessibility') {
        helpBox.textContent =
          (langSelect?.value || 'es') === 'en'
            ? 'Use keyboard navigation and clear labels to reduce errors.'
            : 'Usa navegación por teclado y etiquetas claras para reducir errores.';
      } else {
        helpBox.textContent = t('helpDefault');
      }
    }

    const target = document.getElementById(`section-${formId}`);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });

    if (isMobile()) closeSidebarMobile();
  }

  function wireNav() {
    document.addEventListener('click', (e) => {
      const el = e.target.closest('[data-nav]');
      if (!el) return;
      const id = el.getAttribute('data-nav');
      if (!id) return;
      setActiveForm(id);
    });
  }

  function wireSearch() {
    if (!globalSearch) return;
    globalSearch.addEventListener('input', () => {
      const q = globalSearch.value.trim().toLowerCase();
      const items = document.querySelectorAll('.navItem[data-nav]');
      for (const item of items) {
        const text = (item.textContent || '').toLowerCase();
        item.style.display = !q || text.includes(q) ? '' : 'none';
      }
    });
  }

  function wireName() {
    if (!btnSetName) return;
    btnSetName.addEventListener('click', () => {
      const current = localStorage.getItem('ihcUserName') || '';
      const next = prompt('Tu nombre:', current);
      if (next == null) return;
      localStorage.setItem('ihcUserName', next.trim());
      if (welcomeName) welcomeName.textContent = next.trim() || 'Usuario';
    });
  }

  if (btnMenu) {
    btnMenu.addEventListener('click', () => {
      if (isMobile()) {
        toggleSidebarMobile();
      } else {
        toggleSidebarCollapseDesktop();
      }
    });
  }

  if (btnSidebarCollapse) {
    btnSidebarCollapse.addEventListener('click', () => {
      toggleSidebarCollapseDesktop();
    });
  }

  // Click outside overlay closes sidebar
  document.addEventListener('click', (e) => {
    if (!isMobile()) return;
    if (!document.body.classList.contains('sidebarOpen')) return;
    const sidebar = document.getElementById('sidebar');
    const menuBtn = document.getElementById('btnMenu');
    if (sidebar && sidebar.contains(e.target)) return;
    if (menuBtn && menuBtn.contains(e.target)) return;
    closeSidebarMobile();
  });

  if (langSelect) {
    langSelect.addEventListener('change', () => {
      localStorage.setItem('ihcLang', langSelect.value);
      applyI18n();
    });
  }

  if (themeSelect) {
    themeSelect.addEventListener('change', () => {
      const next = themeSelect.value === 'dark' ? 'dark' : 'light';
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
      window.dispatchEvent(new CustomEvent('ihc:layout'));
    });
  }

  applySavedState();
  applyI18n();
  wireNav();
  wireSearch();
  wireName();

  // Exponer setActiveForm globalmente para el botón flotante
  window.setActiveForm = setActiveForm;

  // Default active form
  setActiveForm('dashboard');
})();
