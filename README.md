# Sistema de Predicción de Tráfico con IA

Sistema web de predicción de tráfico con integración de Azure Maps y Google Maps, diseñado con enfoque en accesibilidad (WCAG 2.1 AA).

## Características

- 🗺️ Predicción de tráfico en tiempo real
- 🌐 Integración con Azure Maps y Google Maps
- ♿ Accesibilidad completa (visual, auditiva, motriz)
- 🌍 Soporte multiidioma (ES/EN)
- 🎨 Temas claro/oscuro
- 🗣️ Control por voz
- ⌨️ Navegación por teclado completa

## Tecnologías

- **Backend**: Node.js + Express.js
- **Frontend**: HTML5, CSS3, JavaScript vanilla
- **APIs**: Azure Maps, Google Maps Platform
- **Mapas**: Leaflet + OpenStreetMap

## Instalación

```bash
# Clonar repositorio
git clone https://github.com/Luis-M25/ProyectoUsabilidadyAccesibilidad.git
cd ProyectoUsabilidadyAccesibilidad

# Instalar dependencias
npm install

# Configurar variables de entorno
cp .env.example .env
# Editar .env con tus API keys de Azure Maps y Google Maps

# Ejecutar servidor
npm start
```

## Uso

Accede a `http://localhost:3000` en tu navegador.

### Funcionalidades principales:
- **Dashboard**: Panel de control e información
- **Predicción de Rutas**: Calcula rutas con tiempos de tráfico
- **Chat IA**: Interacción en lenguaje natural
- **Mapa Interactivo**: Visualización de rutas
- **Accesibilidad**: Configuración completa de preferencias

## Accesibilidad

Cumple con WCAG 2.1 nivel AA:
- **Visual**: Alto contraste, ajuste de texto, narrador
- **Auditiva**: Alertas visuales, subtítulos
- **Motriz**: Navegación teclado, control voz, botones grandes

## Autores

- Mendoza Zambrano Luis Andrés
- Zambrano Vera Orley Antonio

## Licencia

MIT
