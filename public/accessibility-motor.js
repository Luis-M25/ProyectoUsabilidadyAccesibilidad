// Accesibilidad Motriz - Gestión de características para usuarios con discapacidad motriz

(function () {
  'use strict';

  // Estado global
  let keyboardShortcutsEnabled = true;
  let voiceControlEnabled = false;
  let voiceControlRecognition = null;

  // Elementos del DOM
  const keyboardNavigationHelper = document.getElementById('keyboardNavigationHelper');
  const largeButtonsToggle = document.getElementById('largeButtonsToggle');
  const buttonSizeSlider = document.getElementById('buttonSizeSlider');
  const buttonSizeValue = document.getElementById('buttonSizeValue');
  const keyboardShortcutsEnabledToggle = document.getElementById('keyboardShortcutsEnabled');
  const voiceControlEnabledToggle = document.getElementById('voiceControlEnabled');
  const voiceControlStatus = document.getElementById('voiceControlStatus');
  const blockAutoScrollToggle = document.getElementById('blockAutoScrollToggle');
  const blockAutoPlayToggle = document.getElementById('blockAutoPlayToggle');
  const reduceMotionToggle = document.getElementById('reduceMotionToggle');
  const extendedClickAreaToggle = document.getElementById('extendedClickAreaToggle');

  // ===== AYUDA DE NAVEGACIÓN POR TECLADO =====
  if (keyboardNavigationHelper) {
    const savedHelper = localStorage.getItem('ihcKeyboardHelper') !== 'false';
    keyboardNavigationHelper.checked = savedHelper;

    keyboardNavigationHelper.addEventListener('change', (e) => {
      localStorage.setItem('ihcKeyboardHelper', e.target.checked);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '⌨️ Navegación',
          e.target.checked ? 'Ayuda de teclado activada' : 'Ayuda de teclado desactivada'
        );
      }
    });
  }

  // Mejorar navegación por teclado - indicador visual
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Tab') {
      document.body.classList.add('keyboard-navigating');
    }
  });

  document.addEventListener('mousedown', () => {
    document.body.classList.remove('keyboard-navigating');
  });

  // ===== BOTONES GRANDES =====
  function applyButtonSize(size) {
    const scale = size / 100;
    document.documentElement.style.setProperty('--button-scale', scale);
    if (buttonSizeValue) {
      buttonSizeValue.textContent = `${size}%`;
    }
    localStorage.setItem('ihcButtonSize', size);
  }

  if (largeButtonsToggle) {
    const savedLargeButtons = localStorage.getItem('ihcLargeButtons') === 'true';
    largeButtonsToggle.checked = savedLargeButtons;
    if (savedLargeButtons) {
      document.documentElement.classList.add('large-buttons');
    }

    largeButtonsToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      document.documentElement.classList.toggle('large-buttons', enabled);
      localStorage.setItem('ihcLargeButtons', enabled);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '🖱️ Botones',
          enabled ? 'Botones grandes activados' : 'Botones normales'
        );
      }
    });
  }

  if (buttonSizeSlider) {
    const savedSize = localStorage.getItem('ihcButtonSize') || '100';
    buttonSizeSlider.value = savedSize;
    applyButtonSize(parseInt(savedSize));

    buttonSizeSlider.addEventListener('input', (e) => {
      applyButtonSize(parseInt(e.target.value));
    });
  }

  // ===== ATAJOS DE TECLADO =====
  const shortcuts = {
    'Alt+1': () => navigateToSection('dashboard'),
    'Alt+2': () => navigateToSection('predict'),
    'Alt+3': () => navigateToSection('chat'),
    'Alt+4': () => navigateToSection('map'),
    'Alt+a': () => navigateToSection('accessibility'),
    'Alt+A': () => navigateToSection('accessibility'),
    'Alt+h': () => showShortcutsHelp(),
    'Alt+H': () => showShortcutsHelp(),
  };

  function navigateToSection(sectionId) {
    const navItem = document.querySelector(`[data-nav="${sectionId}"]`);
    if (navItem) {
      navItem.click();
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('⌨️ Navegación', `Ir a: ${navItem.textContent.trim()}`);
      }
    }
  }

  function showShortcutsHelp() {
    if (window.a11yAuditory) {
      window.a11yAuditory.showVisualAlert(
        '⌨️ Atajos de Teclado',
        'Alt+1: Panel | Alt+2: Rutas | Alt+3: Chat | Alt+4: Mapa | Alt+A: Accesibilidad',
        6000
      );
    }
  }

  document.addEventListener('keydown', (e) => {
    if (!keyboardShortcutsEnabled) return;

    const key = [];
    if (e.altKey) key.push('Alt');
    if (e.ctrlKey) key.push('Ctrl');
    if (e.shiftKey) key.push('Shift');
    if (e.key !== 'Alt' && e.key !== 'Control' && e.key !== 'Shift') {
      key.push(e.key);
    }

    const shortcut = key.join('+');
    if (shortcuts[shortcut]) {
      e.preventDefault();
      shortcuts[shortcut]();
    }

    // Esc para cerrar modales o cancelar
    if (e.key === 'Escape') {
      // Cerrar sidebar en móvil
      if (document.body.classList.contains('sidebarOpen')) {
        document.body.classList.remove('sidebarOpen');
      }
    }
  });

  if (keyboardShortcutsEnabledToggle) {
    const savedShortcuts = localStorage.getItem('ihcKeyboardShortcuts') !== 'false';
    keyboardShortcutsEnabledToggle.checked = savedShortcuts;
    keyboardShortcutsEnabled = savedShortcuts;

    keyboardShortcutsEnabledToggle.addEventListener('change', (e) => {
      keyboardShortcutsEnabled = e.target.checked;
      localStorage.setItem('ihcKeyboardShortcuts', keyboardShortcutsEnabled);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '⌨️ Atajos',
          keyboardShortcutsEnabled ? 'Atajos de teclado activados' : 'Atajos de teclado desactivados'
        );
      }
    });
  }

  // ===== CONTROL POR VOZ =====
  function initVoiceControl() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      if (voiceControlEnabledToggle) {
        voiceControlEnabledToggle.disabled = true;
      }
      if (voiceControlStatus) {
        voiceControlStatus.textContent = '⚠ Control por voz no disponible en este navegador';
      }
      return false;
    }

    voiceControlRecognition = new SpeechRecognition();
    voiceControlRecognition.continuous = true;
    voiceControlRecognition.interimResults = false;
    voiceControlRecognition.lang = 'es-ES';

    voiceControlRecognition.onstart = () => {
      voiceControlEnabled = true;
      if (voiceControlStatus) {
        voiceControlStatus.textContent = '🎤 Control por voz: Escuchando comandos...';
        voiceControlStatus.classList.add('voice-active');
      }
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert('🎤 Control por Voz', 'Escuchando comandos...');
      }
    };

    voiceControlRecognition.onresult = (event) => {
      const result = event.results[event.results.length - 1];
      if (result.isFinal) {
        const command = result[0].transcript.toLowerCase().trim();
        console.log('Comando de voz:', command);
        processVoiceCommand(command);
      }
    };

    voiceControlRecognition.onerror = (event) => {
      console.error('Error en control por voz:', event.error);
      if (event.error === 'no-speech') {
        // Reintentar automáticamente
        setTimeout(() => {
          if (voiceControlEnabled) {
            try {
              voiceControlRecognition.start();
            } catch (e) {
              console.log('No se pudo reiniciar control por voz');
            }
          }
        }, 1000);
      }
    };

    voiceControlRecognition.onend = () => {
      // Reiniciar automáticamente si sigue activado
      if (voiceControlEnabled && voiceControlEnabledToggle.checked) {
        setTimeout(() => {
          try {
            voiceControlRecognition.start();
          } catch (e) {
            console.log('No se pudo reiniciar control por voz');
          }
        }, 500);
      } else {
        if (voiceControlStatus) {
          voiceControlStatus.textContent = 'Control por voz: Desactivado';
          voiceControlStatus.classList.remove('voice-active');
        }
      }
    };

    return true;
  }

  function processVoiceCommand(command) {
    const commands = {
      'ir al panel': () => navigateToSection('dashboard'),
      'go to dashboard': () => navigateToSection('dashboard'),
      'abrir planificador': () => navigateToSection('predict'),
      'open planner': () => navigateToSection('predict'),
      'abrir chat': () => navigateToSection('chat'),
      'open chat': () => navigateToSection('chat'),
      'mostrar mapa': () => navigateToSection('map'),
      'show map': () => navigateToSection('map'),
      'ir a accesibilidad': () => navigateToSection('accessibility'),
      'go to accessibility': () => navigateToSection('accessibility'),
      'aumentar texto': () => window.a11yVisual && window.a11yVisual.applyTextSize(110),
      'increase text': () => window.a11yVisual && window.a11yVisual.applyTextSize(110),
      'reducir texto': () => window.a11yVisual && window.a11yVisual.applyTextSize(90),
      'decrease text': () => window.a11yVisual && window.a11yVisual.applyTextSize(90),
    };

    // Buscar comando exacto o parcial
    for (const [key, action] of Object.entries(commands)) {
      if (command.includes(key)) {
        action();
        if (window.a11yAuditory) {
          window.a11yAuditory.showVisualAlert('✓ Comando', `Ejecutando: ${key}`);
        }
        return;
      }
    }

    // Comando no reconocido
    if (window.a11yAuditory) {
      window.a11yAuditory.showVisualAlert('❓ Comando', 'Comando no reconocido: ' + command);
    }
  }

  if (voiceControlEnabledToggle) {
    const voiceSupported = initVoiceControl();

    voiceControlEnabledToggle.addEventListener('change', (e) => {
      if (!voiceControlRecognition) return;

      if (e.target.checked) {
        try {
          voiceControlRecognition.start();
        } catch (error) {
          console.error('Error al iniciar control por voz:', error);
          e.target.checked = false;
          if (window.a11yAuditory) {
            window.a11yAuditory.showVisualAlert('⚠ Error', 'No se pudo iniciar el control por voz');
          }
        }
      } else {
        voiceControlEnabled = false;
        try {
          voiceControlRecognition.stop();
        } catch (error) {
          console.log('Error al detener control por voz');
        }
        if (voiceControlStatus) {
          voiceControlStatus.textContent = 'Control por voz: Desactivado';
          voiceControlStatus.classList.remove('voice-active');
        }
      }
    });
  }

  // ===== BLOQUEO DE DESPLAZAMIENTO AUTOMÁTICO =====
  if (blockAutoScrollToggle) {
    const savedBlockScroll = localStorage.getItem('ihcBlockAutoScroll') === 'true';
    blockAutoScrollToggle.checked = savedBlockScroll;

    blockAutoScrollToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      localStorage.setItem('ihcBlockAutoScroll', enabled);
      
      if (enabled) {
        // Deshabilitar smooth scroll
        document.documentElement.style.scrollBehavior = 'auto';
      } else {
        document.documentElement.style.scrollBehavior = 'smooth';
      }

      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '📜 Desplazamiento',
          enabled ? 'Desplazamiento automático bloqueado' : 'Desplazamiento automático permitido'
        );
      }
    });

    if (savedBlockScroll) {
      document.documentElement.style.scrollBehavior = 'auto';
    }
  }

  // ===== BLOQUEO DE REPRODUCCIÓN AUTOMÁTICA =====
  if (blockAutoPlayToggle) {
    const savedBlockAutoPlay = localStorage.getItem('ihcBlockAutoPlay') === 'true';
    blockAutoPlayToggle.checked = savedBlockAutoPlay;

    blockAutoPlayToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      localStorage.setItem('ihcBlockAutoPlay', enabled);

      // Pausar todos los videos/audios
      if (enabled) {
        document.querySelectorAll('video, audio').forEach(media => {
          media.autoplay = false;
          if (!media.paused) {
            media.pause();
          }
        });
      }

      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '▶️ Reproducción',
          enabled ? 'Reproducción automática bloqueada' : 'Reproducción automática permitida'
        );
      }
    });

    // Observar nuevos elementos multimedia
    if (savedBlockAutoPlay) {
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          mutation.addedNodes.forEach((node) => {
            if (node.tagName === 'VIDEO' || node.tagName === 'AUDIO') {
              node.autoplay = false;
            }
          });
        });
      });
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }

  // ===== REDUCIR ANIMACIONES =====
  if (reduceMotionToggle) {
    const savedReduceMotion = localStorage.getItem('ihcReduceMotion') === 'true';
    reduceMotionToggle.checked = savedReduceMotion;
    if (savedReduceMotion) {
      document.documentElement.classList.add('reduce-motion');
    }

    reduceMotionToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      document.documentElement.classList.toggle('reduce-motion', enabled);
      localStorage.setItem('ihcReduceMotion', enabled);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '🎬 Animaciones',
          enabled ? 'Animaciones reducidas' : 'Animaciones normales'
        );
      }
    });
  }

  // ===== ZONA DE CLIC EXTENDIDA =====
  if (extendedClickAreaToggle) {
    const savedExtended = localStorage.getItem('ihcExtendedClickArea') === 'true';
    extendedClickAreaToggle.checked = savedExtended;
    if (savedExtended) {
      document.documentElement.classList.add('extended-click-area');
    }

    extendedClickAreaToggle.addEventListener('change', (e) => {
      const enabled = e.target.checked;
      document.documentElement.classList.toggle('extended-click-area', enabled);
      localStorage.setItem('ihcExtendedClickArea', enabled);
      if (window.a11yAuditory) {
        window.a11yAuditory.showVisualAlert(
          '🖱️ Zona de Clic',
          enabled ? 'Zonas de clic extendidas' : 'Zonas de clic normales'
        );
      }
    });
  }

  // Exponer funciones globales
  window.a11yMotor = {
    navigateToSection,
    processVoiceCommand,
    applyButtonSize
  };

  console.log('✓ Módulo de Accesibilidad Motriz cargado correctamente');
})();
