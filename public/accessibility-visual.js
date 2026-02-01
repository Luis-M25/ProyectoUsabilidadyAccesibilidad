// Accesibilidad Visual - Gestión de características para usuarios con discapacidad visual

(function () {
  'use strict';

  // Estado global
  let currentTextSize = 100;
  let currentFont = 'default';
  let narratorEnabled = false;
  let speechSynthesis = window.speechSynthesis;
  let currentUtterance = null;

  // Elementos del DOM
  const highContrastToggle = document.getElementById('highContrastToggle');
  const decreaseTextSize = document.getElementById('decreaseTextSize');
  const increaseTextSize = document.getElementById('increaseTextSize');
  const resetTextSize = document.getElementById('resetTextSize');
  const currentTextSizeDisplay = document.getElementById('currentTextSize');
  const fontButtons = document.querySelectorAll('.font-btn');
  const fontPreview = document.getElementById('fontPreview');
  const textColorPicker = document.getElementById('textColorPicker');
  const bgColorPicker = document.getElementById('bgColorPicker');
  const resetColors = document.getElementById('resetColors');
  const narratorEnabledToggle = document.getElementById('narratorEnabled');
  const narratorSpeed = document.getElementById('narratorSpeed');
  const speedValue = document.getElementById('speedValue');
  const narratorVoice = document.getElementById('narratorVoice');
  const narratorTestText = document.getElementById('narratorTestText');
  const narratorTest = document.getElementById('narratorTest');
  const narratorStop = document.getElementById('narratorStop');
  const enhancedFocusToggle = document.getElementById('enhancedFocusToggle');
  const underlineLinksToggle = document.getElementById('underlineLinksToggle');
  const letterSpacing = document.getElementById('letterSpacing');
  const letterSpacingValue = document.getElementById('letterSpacingValue');
  const lineHeight = document.getElementById('lineHeight');
  const lineHeightValue = document.getElementById('lineHeightValue');
  const resetSpacing = document.getElementById('resetSpacing');

  // ===== ALTO CONTRASTE =====
  if (highContrastToggle) {
    const savedContrast = localStorage.getItem('ihcHighContrast') === 'true';
    highContrastToggle.checked = savedContrast;
    if (savedContrast) {
      document.documentElement.classList.add('high-contrast');
    }

    highContrastToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      document.documentElement.classList.toggle('high-contrast', enabled);
      localStorage.setItem('ihcHighContrast', enabled);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '♿ Alto Contraste',
          enabled ? 'Modo de alto contraste activado' : 'Modo de alto contraste desactivado'
        );
      }
    });
  }

  // ===== TAMAÑO DE TEXTO =====
  function applyTextSize(size) {
    currentTextSize = Math.max(75, Math.min(200, size));
    document.documentElement.style.fontSize = `${currentTextSize}%`;
    if (currentTextSizeDisplay) {
      currentTextSizeDisplay.textContent = `${currentTextSize}%`;
    }
    localStorage.setItem('ihcTextSize', currentTextSize);
  }

  const savedTextSize = localStorage.getItem('ihcTextSize');
  if (savedTextSize) {
    applyTextSize(parseInt(savedTextSize));
  }

  if (decreaseTextSize) {
    decreaseTextSize.addEventListener('click', () => {
      applyTextSize(currentTextSize - 10);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🔤 Texto', `Tamaño: ${currentTextSize}%`);
      }
    });
  }

  if (increaseTextSize) {
    increaseTextSize.addEventListener('click', () => {
      applyTextSize(currentTextSize + 10);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🔤 Texto', `Tamaño: ${currentTextSize}%`);
      }
    });
  }

  if (resetTextSize) {
    resetTextSize.addEventListener('click', () => {
      applyTextSize(100);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🔤 Texto', 'Tamaño restablecido a 100%');
      }
    });
  }

  // ===== TIPO DE FUENTE =====
  const fontMap = {
    default: 'Inter, system-ui, sans-serif',
    arial: 'Arial, sans-serif',
    verdana: 'Verdana, sans-serif',
    comic: '"Comic Sans MS", "Comic Sans", cursive',
    opendyslexic: '"OpenDyslexic", sans-serif'
  };

  function applyFont(fontKey) {
    currentFont = fontKey;
    const fontFamily = fontMap[fontKey] || fontMap.default;
    // Aplicar a TODA la página
    document.documentElement.style.setProperty('--font-sans', fontFamily);
    document.body.style.fontFamily = fontFamily;
    
    fontButtons.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.font === fontKey);
    });

    if (fontPreview) {
      fontPreview.style.fontFamily = fontFamily;
    }

    localStorage.setItem('ihcFont', fontKey);
  }

  const savedFont = localStorage.getItem('ihcFont');
  if (savedFont) {
    applyFont(savedFont);
  }

  fontButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const font = btn.dataset.font;
      applyFont(font);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🔤 Fuente', `Fuente cambiada a: ${btn.textContent}`);
      }
    });
  });

  // ===== COLORES PERSONALIZADOS =====
  function applyCustomColors(textColor, bgColor) {
    if (textColor) {
      document.documentElement.style.setProperty('--text-primary', textColor);
      document.documentElement.style.setProperty('--text-secondary', textColor);
      document.body.style.color = textColor;
      localStorage.setItem('ihcTextColor', textColor);
    }
    if (bgColor) {
      document.documentElement.style.setProperty('--bg-app', bgColor);
      document.documentElement.style.setProperty('--bg-card', bgColor);
      document.documentElement.style.setProperty('--bg-elevated', bgColor);
      document.body.style.backgroundColor = bgColor;
      localStorage.setItem('ihcBgColor', bgColor);
    }
  }

  const savedTextColor = localStorage.getItem('ihcTextColor');
  const savedBgColor = localStorage.getItem('ihcBgColor');
  
  if (savedTextColor && textColorPicker) {
    textColorPicker.value = savedTextColor;
    applyCustomColors(savedTextColor, null);
  }
  if (savedBgColor && bgColorPicker) {
    bgColorPicker.value = savedBgColor;
    applyCustomColors(null, savedBgColor);
  }

  if (textColorPicker) {
    textColorPicker.addEventListener('change', (e) => {
      applyCustomColors(e.target.value, null);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🎨 Color', 'Color de texto actualizado');
      }
    });
  }

  if (bgColorPicker) {
    bgColorPicker.addEventListener('change', (e) => {
      applyCustomColors(null, e.target.value);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🎨 Color', 'Color de fondo actualizado');
      }
    });
  }

  if (resetColors) {
    resetColors.addEventListener('click', () => {
      document.documentElement.style.removeProperty('--text-primary');
      document.documentElement.style.removeProperty('--text-secondary');
      document.documentElement.style.removeProperty('--bg-app');
      document.documentElement.style.removeProperty('--bg-card');
      document.documentElement.style.removeProperty('--bg-elevated');
      document.body.style.color = '';
      document.body.style.backgroundColor = '';
      localStorage.removeItem('ihcTextColor');
      localStorage.removeItem('ihcBgColor');
      if (textColorPicker) textColorPicker.value = '#1f2937';
      if (bgColorPicker) bgColorPicker.value = '#f8fafc';
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🎨 Color', 'Colores restablecidos');
      }
    });
  }

  // ===== NARRADOR (TEXTO A VOZ) =====
  function loadVoices() {
    const voices = speechSynthesis.getVoices();
    if (narratorVoice && voices.length > 0) {
      narratorVoice.innerHTML = '';
      
      // Filtrar voces en español primero
      const spanishVoices = voices.filter(v => v.lang.startsWith('es'));
      const otherVoices = voices.filter(v => !v.lang.startsWith('es'));
      
      [...spanishVoices, ...otherVoices].forEach((voice, index) => {
        const option = document.createElement('option');
        option.value = index;
        option.textContent = `${voice.name} (${voice.lang})`;
        if (voice.lang.startsWith('es')) {
          option.textContent += ' ⭐';
        }
        narratorVoice.appendChild(option);
      });

      // Seleccionar primera voz en español si existe
      if (spanishVoices.length > 0) {
        const savedVoice = localStorage.getItem('ihcNarratorVoice');
        if (savedVoice) {
          narratorVoice.value = savedVoice;
        }
      }
    }
  }

  // Cargar voces (puede tardar en algunos navegadores)
  if (speechSynthesis) {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  }

  function speak(text, interrupt = true) {
    if (!speechSynthesis) {
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('⚠ Narrador', 'Tu navegador no soporta síntesis de voz');
      }
      return;
    }

    if (!text || text.trim() === '') return;

    if (interrupt && speechSynthesis.speaking) {
      speechSynthesis.cancel();
    }

    // Pequeño delay para evitar problemas con cancel
    setTimeout(() => {
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = speechSynthesis.getVoices();
      
      if (narratorVoice && narratorVoice.value && voices.length > 0) {
        const voiceIndex = parseInt(narratorVoice.value);
        if (voices[voiceIndex]) {
          utterance.voice = voices[voiceIndex];
        }
      }
      
      if (narratorSpeed) {
        utterance.rate = parseFloat(narratorSpeed.value);
      }

      utterance.onstart = () => {
        currentUtterance = utterance;
      };

      utterance.onend = () => {
        currentUtterance = null;
      };

      utterance.onerror = (event) => {
        console.error('Error en síntesis de voz:', event);
        currentUtterance = null;
        // No mostrar alerta en errores de interrupted (es normal)
        if (event.error !== 'interrupted' && event.error !== 'canceled') {
          if (window.a11yAuditory) {
            window.a11yAuditory.showVisualAlert('⚠ Narrador', 'Error al leer el texto: ' + event.error);
          }
        }
      };

      try {
        speechSynthesis.speak(utterance);
      } catch (error) {
        console.error('Error al hablar:', error);
      }
    }, interrupt ? 100 : 0);
  }

  if (narratorSpeed && speedValue) {
    narratorSpeed.addEventListener('input', (e) => {
      const speed = parseFloat(e.target.value);
      speedValue.textContent = `${speed.toFixed(1)}x`;
      localStorage.setItem('ihcNarratorSpeed', speed);
    });

    const savedSpeed = localStorage.getItem('ihcNarratorSpeed');
    if (savedSpeed) {
      narratorSpeed.value = savedSpeed;
      speedValue.textContent = `${parseFloat(savedSpeed).toFixed(1)}x`;
    }
  }

  if (narratorVoice) {
    narratorVoice.addEventListener('change', (e) => {
      localStorage.setItem('ihcNarratorVoice', e.target.value);
    });
  }

  if (narratorTest && narratorTestText) {
    narratorTest.addEventListener('click', () => {
      const text = narratorTestText.value.trim();
      if (!text) {
        narratorTestText.value = 'Bienvenido al sistema de predicción de tráfico. Esta es una prueba del narrador.';
      }
      speak(narratorTestText.value);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🔊 Narrador', 'Leyendo texto...');
      }
    });
  }

  if (narratorStop) {
    narratorStop.addEventListener('click', () => {
      if (speechSynthesis) {
        try {
          speechSynthesis.cancel();
          currentUtterance = null;
          if (window.a11yAuditory) {
            window.a11yAuditory.showVisualAlert('⏹ Narrador', 'Lectura detenida');
          }
        } catch (error) {
          console.error('Error al detener:', error);
        }
      }
    });
  }

  // Narrador automático al pasar el cursor
  if (narratorEnabledToggle) {
    const savedNarrator = localStorage.getItem('ihcNarratorEnabled') === 'true';
    narratorEnabledToggle.checked = savedNarrator;
    narratorEnabled = savedNarrator;

    narratorEnabledToggle.addEventListener('change', (e) => {
      narratorEnabled = e.target.checked;
      localStorage.setItem('ihcNarratorEnabled', narratorEnabled);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '🔊 Narrador',
          narratorEnabled ? 'Narrador automático activado' : 'Narrador automático desactivado'
        );
      }
    });
  }

  // Leer elementos al hacer hover (solo si está activado)
  let lastHoveredElement = null;
  let hoverTimeout = null;

  document.addEventListener('mouseover', (e) => {
    if (!narratorEnabled) return;
    
    const target = e.target;
    
    // Evitar leer el mismo elemento múltiples veces
    if (target === lastHoveredElement) return;
    
    // Limpiar timeout anterior
    if (hoverTimeout) {
      clearTimeout(hoverTimeout);
    }

    // Delay pequeño para evitar lectura excesiva al mover rápido el cursor
    hoverTimeout = setTimeout(() => {
      let textToRead = '';
      let prefix = '';

      // Elementos interactivos con descripción
      if (target.tagName === 'BUTTON') {
        prefix = 'Botón: ';
        textToRead = target.textContent || target.getAttribute('aria-label') || '';
      } else if (target.tagName === 'A') {
        prefix = 'Enlace: ';
        textToRead = target.textContent || target.getAttribute('aria-label') || target.href || '';
      } else if (target.tagName === 'H1') {
        prefix = 'Título principal: ';
        textToRead = target.textContent;
      } else if (target.tagName === 'H2') {
        prefix = 'Título: ';
        textToRead = target.textContent;
      } else if (target.tagName === 'H3' || target.tagName === 'H4' || target.tagName === 'H5' || target.tagName === 'H6') {
        prefix = 'Subtítulo: ';
        textToRead = target.textContent;
      } else if (target.tagName === 'INPUT') {
        if (target.type === 'checkbox') {
          prefix = target.checked ? 'Casilla marcada: ' : 'Casilla desmarcada: ';
        } else if (target.type === 'radio') {
          prefix = 'Opción: ';
        } else {
          prefix = 'Campo de entrada: ';
        }
        textToRead = target.getAttribute('placeholder') || target.getAttribute('aria-label') || target.value || '';
      } else if (target.tagName === 'SELECT') {
        prefix = 'Selector: ';
        textToRead = target.options[target.selectedIndex]?.text || '';
      } else if (target.tagName === 'TEXTAREA') {
        prefix = 'Área de texto: ';
        textToRead = target.getAttribute('placeholder') || target.value || '';
      } else if (target.tagName === 'LABEL') {
        textToRead = target.textContent;
      } else if (target.tagName === 'P') {
        textToRead = target.textContent;
      } else if (target.tagName === 'SPAN') {
        // Solo leer spans con texto directo (no contenedores)
        textToRead = target.textContent;
      } else if (target.tagName === 'DIV') {
        // Leer divs con poco texto (probablemente son elementos de UI)
        const text = target.textContent || '';
        if (text.length > 0 && text.length < 150 && !target.querySelector('div, p, span')) {
          textToRead = text;
        }
      } else if (target.tagName === 'LI') {
        prefix = 'Elemento de lista: ';
        textToRead = target.textContent;
      } else if (target.tagName === 'TD' || target.tagName === 'TH') {
        prefix = target.tagName === 'TH' ? 'Encabezado: ' : 'Celda: ';
        textToRead = target.textContent;
      } else if (target.classList.contains('navItem')) {
        prefix = 'Menú: ';
        textToRead = target.textContent;
      } else if (target.classList.contains('card')) {
        // Leer el título de las cards
        const header = target.querySelector('h2, h3, h4');
        if (header) {
          prefix = 'Tarjeta: ';
          textToRead = header.textContent;
        }
      } else if (target.classList.contains('muted')) {
        textToRead = target.textContent;
      } else {
        // Para cualquier otro elemento con texto
        const text = target.textContent || '';
        // Solo leer si tiene poco texto y no tiene hijos complejos
        if (text.length > 0 && text.length < 100 && target.children.length === 0) {
          textToRead = text;
        }
      }

      // Limpiar texto (eliminar saltos de línea múltiples, espacios extras)
      textToRead = textToRead.replace(/\s+/g, ' ').trim();

      if (textToRead && textToRead.length > 0) {
        // Limitar longitud para evitar textos demasiado largos
        if (textToRead.length > 300) {
          textToRead = textToRead.substring(0, 300) + '...';
        }
        speak(prefix + textToRead, true);
        lastHoveredElement = target;
      }
    }, 200); // Reducido a 200ms para mayor respuesta
  });

  // Limpiar cuando el cursor sale del documento
  document.addEventListener('mouseout', (e) => {
    if (!e.relatedTarget || e.relatedTarget.nodeName === 'HTML') {
      lastHoveredElement = null;
    }
  });

  // ===== RESALTADO DE ENLACES Y FOCO =====
  if (enhancedFocusToggle) {
    const savedFocus = localStorage.getItem('ihcEnhancedFocus') !== 'false'; // Por defecto true
    enhancedFocusToggle.checked = savedFocus;
    if (savedFocus) {
      document.documentElement.classList.add('enhanced-focus');
    }

    enhancedFocusToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      document.documentElement.classList.toggle('enhanced-focus', enabled);
      localStorage.setItem('ihcEnhancedFocus', enabled);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('👁 Foco', enabled ? 'Foco mejorado activado' : 'Foco mejorado desactivado');
      }
    });
  }

  if (underlineLinksToggle) {
    const savedUnderline = localStorage.getItem('ihcUnderlineLinks') === 'true';
    underlineLinksToggle.checked = savedUnderline;
    if (savedUnderline) {
      document.documentElement.classList.add('underline-links');
    }

    underlineLinksToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      document.documentElement.classList.toggle('underline-links', enabled);
      localStorage.setItem('ihcUnderlineLinks', enabled);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '🔗 Elementos interactivos', 
          enabled ? 'Enlaces y botones resaltados' : 'Resaltado desactivado'
        );
      }
    });
  }

  // ===== ESPACIADO =====
  function applyLetterSpacing(value) {
    document.documentElement.style.setProperty('--letter-spacing-custom', `${value}px`);
    if (letterSpacingValue) {
      letterSpacingValue.textContent = `${value}px`;
    }
    localStorage.setItem('ihcLetterSpacing', value);
  }

  function applyLineHeight(value) {
    document.documentElement.style.setProperty('--line-height-custom', value);
    if (lineHeightValue) {
      lineHeightValue.textContent = value;
    }
    localStorage.setItem('ihcLineHeight', value);
  }

  const savedLetterSpacing = localStorage.getItem('ihcLetterSpacing');
  const savedLineHeight = localStorage.getItem('ihcLineHeight');

  if (savedLetterSpacing) {
    letterSpacing.value = savedLetterSpacing;
    applyLetterSpacing(savedLetterSpacing);
  }
  if (savedLineHeight) {
    lineHeight.value = savedLineHeight;
    applyLineHeight(savedLineHeight);
  }

  if (letterSpacing) {
    letterSpacing.addEventListener('input', (e) => {
      applyLetterSpacing(e.target.value);
    });
  }

  if (lineHeight) {
    lineHeight.addEventListener('input', (e) => {
      applyLineHeight(e.target.value);
    });
  }

  if (resetSpacing) {
    resetSpacing.addEventListener('click', () => {
      if (letterSpacing) {
        letterSpacing.value = 0;
        applyLetterSpacing(0);
      }
      if (lineHeight) {
        lineHeight.value = 1.5;
        applyLineHeight(1.5);
      }
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('📏 Espaciado', 'Espaciado restablecido');
      }
    });
  }

  // Aplicar espaciado personalizado a TODA la página
  const style = document.createElement('style');
  style.textContent = `
    body, p, div, span, label, li, td, th, a, button, input, textarea, select {
      letter-spacing: var(--letter-spacing-custom, 0) !important;
      line-height: var(--line-height-custom, 1.5) !important;
    }
  `;
  document.head.appendChild(style);

  // Exponer funciones globales
  window.a11yVisual = {
    speak,
    stopSpeaking: () => speechSynthesis && speechSynthesis.cancel(),
    applyTextSize,
    applyFont,
    applyCustomColors
  };

  console.log('✓ Módulo de Accesibilidad Visual cargado correctamente');
})();
