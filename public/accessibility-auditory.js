// Accesibilidad Auditiva - Gestión de características para usuarios con discapacidad auditiva

(function () {
  'use strict';

  // Estado global
  let visualAlertsEnabled = true;
  let recognition = null;
  let isTranscribing = false;
  let audioElements = [];

  // Elementos del DOM
  const visualAlertsToggle = document.getElementById('visualAlertsToggle');
  const demoVideo = document.getElementById('demoVideo');
  const videoPlayPause = document.getElementById('videoPlayPause');
  const videoStop = document.getElementById('videoStop');
  const toggleSubtitles = document.getElementById('toggleSubtitles');
  const startTranscription = document.getElementById('startTranscription');
  const stopTranscription = document.getElementById('stopTranscription');
  const transcriptionOutput = document.getElementById('transcriptionOutput');
  const signLanguageAvatar = document.getElementById('signLanguageAvatar');
  const signLanguageText = document.getElementById('signLanguageText');
  const interpretWelcome = document.getElementById('interpretWelcome');
  const interpretRoute = document.getElementById('interpretRoute');
  const interpretHelp = document.getElementById('interpretHelp');
  const pauseAllAudio = document.getElementById('pauseAllAudio');
  const stopAllAudio = document.getElementById('stopAllAudio');

  // ===== ALERTAS VISUALES =====
  function showVisualAlert(title, message, duration = 4000) {
    if (!visualAlertsEnabled) return;

    const alert = document.createElement('div');
    alert.className = 'visual-alert';
    alert.innerHTML = `
      <div class="visual-alert-content">
        <div class="visual-alert-title">${title}</div>
        <div class="visual-alert-message">${message}</div>
      </div>
      <button class="visual-alert-close" aria-label="Cerrar">×</button>
    `;

    document.body.appendChild(alert);

    const closeBtn = alert.querySelector('.visual-alert-close');
    closeBtn.addEventListener('click', () => {
      alert.remove();
    });

    setTimeout(() => {
      if (alert.parentElement) {
        alert.style.opacity = '0';
        alert.style.transform = 'translateX(400px)';
        setTimeout(() => alert.remove(), 300);
      }
    }, duration);
  }

  // Toggle de alertas visuales
  if (visualAlertsToggle) {
    visualAlertsToggle.addEventListener('change', (e) => {
      visualAlertsEnabled = e.target.checked;
      showVisualAlert(
        '✓ Configuración actualizada',
        visualAlertsEnabled 
          ? 'Alertas visuales activadas' 
          : 'Alertas visuales desactivadas',
        2000
      );
    });
  }

  // ===== CONTROL DE VIDEO CON SUBTÍTULOS =====
  if (demoVideo && videoPlayPause && videoStop && toggleSubtitles) {
    // Play/Pause
    videoPlayPause.addEventListener('click', () => {
      if (demoVideo.paused) {
        demoVideo.play();
        videoPlayPause.textContent = '⏸ Pausar';
        showVisualAlert('▶ Video', 'Reproducción iniciada');
      } else {
        demoVideo.pause();
        videoPlayPause.textContent = '▶ Reproducir';
        showVisualAlert('⏸ Video', 'Reproducción pausada');
      }
    });

    // Stop
    videoStop.addEventListener('click', () => {
      demoVideo.pause();
      demoVideo.currentTime = 0;
      videoPlayPause.textContent = '▶ Reproducir';
      showVisualAlert('⏹ Video', 'Video detenido');
    });

    // Toggle subtitles
    toggleSubtitles.addEventListener('click', () => {
      const tracks = demoVideo.textTracks;
      if (tracks.length > 0) {
        const track = tracks[0];
        if (track.mode === 'showing') {
          track.mode = 'hidden';
          toggleSubtitles.textContent = '📝 Activar subtítulos';
          showVisualAlert('Subtítulos', 'Subtítulos desactivados');
        } else {
          track.mode = 'showing';
          toggleSubtitles.textContent = '📝 Desactivar subtítulos';
          showVisualAlert('Subtítulos', 'Subtítulos activados');
        }
      }
    });

    // Actualizar botón cuando el video termina
    demoVideo.addEventListener('ended', () => {
      videoPlayPause.textContent = '▶ Reproducir';
      showVisualAlert('✓ Video', 'Reproducción completada');
    });

    // Activar subtítulos por defecto
    demoVideo.addEventListener('loadedmetadata', () => {
      const tracks = demoVideo.textTracks;
      if (tracks.length > 0) {
        tracks[0].mode = 'showing';
      }
    });
  }

  // ===== TRANSCRIPCIÓN DE AUDIO =====
  function initSpeechRecognition() {
    // Verificar soporte del navegador
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      if (transcriptionOutput) {
        transcriptionOutput.textContent = '⚠ Tu navegador no soporta reconocimiento de voz.\n' +
          'Prueba con Chrome, Edge o Safari.';
      }
      if (startTranscription) {
        startTranscription.disabled = true;
      }
      return false;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'es-ES';

    let finalTranscriptFull = '';

    recognition.onstart = () => {
      console.log('Reconocimiento iniciado');
      isTranscribing = true;
      transcriptionOutput.classList.add('active');
      transcriptionOutput.textContent = '🎤 Escuchando...\n';
      finalTranscriptFull = '';
      startTranscription.disabled = true;
      stopTranscription.disabled = false;
      showVisualAlert('🎤 Transcripción', 'Escuchando audio...');
    };

    recognition.onresult = (event) => {
      let interimTranscript = '';

      // Procesar solo los nuevos resultados
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          // Agregar al texto final completo
          finalTranscriptFull += transcript + '\n';
        } else {
          // Resultados intermedios (mientras hablas)
          interimTranscript += transcript;
        }
      }

      // Mostrar texto final + texto intermedio
      let displayText = finalTranscriptFull;
      if (interimTranscript) {
        displayText += '... ' + interimTranscript;
      }
      
      transcriptionOutput.textContent = displayText;
      transcriptionOutput.scrollTop = transcriptionOutput.scrollHeight;
    };

    recognition.onerror = (event) => {
      console.error('Error de reconocimiento:', event.error);
      if (event.error === 'no-speech') {
        showVisualAlert('⚠ Transcripción', 'No se detectó audio. Intenta hablar más cerca del micrófono.');
      } else if (event.error === 'not-allowed') {
        showVisualAlert('⚠ Permisos', 'Permiso de micrófono denegado. Permite el acceso en la configuración.');
      } else if (event.error === 'network') {
        showVisualAlert('⚠ Error de Red', 'La transcripción requiere conexión a internet. Verifica tu conexión y vuelve a intentar.');
        transcriptionOutput.textContent = '⚠ ERROR: La transcripción de voz requiere conexión a internet.\n\n' +
          'La Web Speech API de Chrome/Edge envía el audio a servidores de Google para procesarlo.\n\n' +
          'Soluciones:\n' +
          '1. Verifica que tienes conexión a internet\n' +
          '2. Intenta recargar la página (F5)\n' +
          '3. Prueba con otro navegador\n' +
          '4. Verifica que no haya un firewall bloqueando la conexión';
      } else {
        showVisualAlert('⚠ Error', 'Error en la transcripción: ' + event.error);
        transcriptionOutput.textContent = '⚠ Error: ' + event.error + '\n\nRevisa la consola para más detalles.';
      }
    };

    recognition.onend = () => {
      console.log('Reconocimiento finalizado');
      isTranscribing = false;
      transcriptionOutput.classList.remove('active');
      startTranscription.disabled = false;
      stopTranscription.disabled = true;
      
      if (transcriptionOutput.textContent.trim() === '🎤 Escuchando...' || 
          transcriptionOutput.textContent.trim() === '🎤 Preparando micrófono...\n\nHabla ahora...' ||
          transcriptionOutput.textContent.trim() === '') {
        transcriptionOutput.textContent = 'No se detectó ningún audio.\nIntenta de nuevo.';
      }
    };

    return true;
  }

  if (startTranscription && stopTranscription) {
    const speechSupported = initSpeechRecognition();

    startTranscription.addEventListener('click', async () => {
      if (!recognition) {
        showVisualAlert('⚠ Error', 'El reconocimiento de voz no está disponible');
        return;
      }

      if (isTranscribing) {
        console.log('Ya está transcribiendo, ignorando clic');
        showVisualAlert('ℹ Info', 'La transcripción ya está activa');
        return;
      }

      // Verificar conexión a internet
      if (!navigator.onLine) {
        showVisualAlert('⚠ Sin Internet', 'No hay conexión a internet. La transcripción no funcionará.');
        transcriptionOutput.textContent = '⚠ Sin conexión a internet.\n\nLa transcripción de voz requiere internet activo.';
        return;
      }

      try {
        // Asegurarse de que no hay una sesión anterior
        try {
          recognition.abort();
        } catch (e) {
          // Ignorar error si no hay nada que abortar
        }

        // Pequeño delay para asegurar que la sesión anterior terminó
        await new Promise(resolve => setTimeout(resolve, 100));

        transcriptionOutput.textContent = '🎤 Preparando micrófono...\n\nHabla ahora...';
        recognition.start();
      } catch (error) {
        console.error('Error al iniciar reconocimiento:', error);
        isTranscribing = false;
        startTranscription.disabled = false;
        stopTranscription.disabled = true;
        
        if (error.message.includes('already started')) {
          showVisualAlert('⚠ Error', 'Ya hay una transcripción activa. Espera un momento e intenta de nuevo.');
          transcriptionOutput.textContent = '⚠ Ya hay una transcripción en proceso.\n\nEspera unos segundos y vuelve a intentar.';
        } else {
          showVisualAlert('⚠ Error', 'No se pudo iniciar la transcripción: ' + error.message);
          transcriptionOutput.textContent = '⚠ Error al iniciar.\n\n' + error.message;
        }
      }
    });

    stopTranscription.addEventListener('click', () => {
      if (recognition && isTranscribing) {
        recognition.stop();
        showVisualAlert('⏹ Transcripción', 'Transcripción detenida');
      }
    });
  }

  // ===== AVATAR DE LENGUA DE SEÑAS =====
  const signLanguageMessages = {
    welcome: {
      es: 'Bienvenido al sistema de predicción de tráfico',
      en: 'Welcome to the traffic prediction system',
      animation: 'signing'
    },
    route: {
      es: 'Planifica tu ruta ingresando origen y destino',
      en: 'Plan your route by entering origin and destination',
      animation: 'signing'
    },
    help: {
      es: '¿Necesitas ayuda? Contacta con soporte',
      en: 'Need help? Contact support',
      animation: 'signing'
    }
  };

  function interpretSign(messageKey) {
    const message = signLanguageMessages[messageKey];
    if (!message) return;

    const avatarFigure = signLanguageAvatar.querySelector('.avatar-figure');
    const lang = document.getElementById('langSelect')?.value || 'es';
    
    // Animación del avatar
    avatarFigure.classList.add('signing');
    signLanguageText.textContent = message[lang] || message.es;

    // Simular interpretación con cambios de emoji
    const signs = ['👋', '✋', '👆', '👍', '🤝', '👏', '👤'];
    let signIndex = 0;
    
    const signInterval = setInterval(() => {
      avatarFigure.textContent = signs[signIndex % signs.length];
      signIndex++;
    }, 300);

    showVisualAlert('🤟 Intérprete', 'Interpretando en lengua de señas...');

    setTimeout(() => {
      clearInterval(signInterval);
      avatarFigure.textContent = '👤';
      avatarFigure.classList.remove('signing');
      showVisualAlert('✓ Interpretación', 'Interpretación completada');
    }, 2500);
  }

  if (interpretWelcome) {
    interpretWelcome.addEventListener('click', () => interpretSign('welcome'));
  }
  if (interpretRoute) {
    interpretRoute.addEventListener('click', () => interpretSign('route'));
  }
  if (interpretHelp) {
    interpretHelp.addEventListener('click', () => interpretSign('help'));
  }

  // ===== CONTROL DE AUDIO GLOBAL =====
  function getAllAudioElements() {
    audioElements = Array.from(document.querySelectorAll('audio, video'));
    return audioElements;
  }

  if (pauseAllAudio) {
    pauseAllAudio.addEventListener('click', () => {
      const elements = getAllAudioElements();
      let pausedCount = 0;
      
      elements.forEach(el => {
        if (!el.paused) {
          el.pause();
          pausedCount++;
        }
      });

      if (pausedCount > 0) {
        showVisualAlert('⏸ Audio', `${pausedCount} elemento(s) de audio pausado(s)`);
      } else {
        showVisualAlert('ℹ Audio', 'No hay audio reproduciéndose actualmente');
      }
    });
  }

  if (stopAllAudio) {
    stopAllAudio.addEventListener('click', () => {
      const elements = getAllAudioElements();
      let stoppedCount = 0;
      
      elements.forEach(el => {
        if (!el.paused || el.currentTime > 0) {
          el.pause();
          el.currentTime = 0;
          stoppedCount++;
        }
      });

      // Detener también la transcripción si está activa
      if (recognition && isTranscribing) {
        recognition.stop();
        stoppedCount++;
      }

      if (stoppedCount > 0) {
        showVisualAlert('⏹ Audio', `${stoppedCount} elemento(s) detenido(s)`);
      } else {
        showVisualAlert('ℹ Audio', 'No hay audio para detener');
      }
    });
  }

  // ===== NOTIFICACIONES DE EJEMPLO =====
  // Demostrar alertas visuales cuando se carga la sección
  document.addEventListener('DOMContentLoaded', () => {
    const navItems = document.querySelectorAll('[data-nav="accessibility"]');
    navItems.forEach(item => {
      item.addEventListener('click', () => {
        setTimeout(() => {
          if (visualAlertsEnabled) {
            showVisualAlert(
              '♿ Accesibilidad Auditiva',
              'Características de accesibilidad auditiva activadas',
              3000
            );
          }
        }, 500);
      });
    });
  });

  // Exponer funciones globales para uso externo
  window.a11yAuditory = {
    showVisualAlert,
    getAllAudioElements,
    isTranscribing: () => isTranscribing,
    interpretSign
  };

  console.log('✓ Módulo de Accesibilidad Auditiva cargado correctamente');
})();
