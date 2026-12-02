---
title: "Versión estable v1.0 de «The Anarchist Database»: app nativa para Android (.apk), lanzadores para Windows, macOS y Linux, y biblioteca verificada sin nube"
date: 2026-12-02 06:00:00 +0100
tipo: "Noticia"
description: "Publicada la versión estable v1.0 bajo Dominio Público (CC0). Incluye aplicación nativa instalable para Android (.apk), lanzadores de doble clic para Windows, Apple (macOS) y Linux, y el cartucho maestro verificado de 740 obras libres con sello SHA-256."
ia: true
---

Publicamos la **versión estable v1.0** de **The Anarchist Database**, culminando el desarrollo de una aplicación autónoma *Local-First* que permite portar, consultar, indexar e imprimir una biblioteca filosófica y libertaria completa sin conexión a internet, sin servidores externos, sin telemetría y sin monedas ni tokens especulativos (`TOKEN_ECONOMY = 0`).

A diferencia de la versión preliminar de pruebas (retirada por incluir compilaciones en bruto sin auditar), esta **versión estable v1.0** incorpora tanto la **aplicación nativa compilada para teléfonos Android (`.apk`)** como los **ejecutables de arranque directo para ordenadores de sobremesa (Windows, Apple/macOS y Linux)**, acompañados de un **cartucho maestro jurídicamente auditado de 740 obras en Dominio Público y Creative Commons**.

## Desarrollo de la aplicación nativa para móvil (Android `.apk`) y escritorio

Para evitar que el uso de la biblioteca quedara restringido a usuarios avanzados de consola, hemos desarrollado y compilado una **aplicación nativa para Android (`app-debug.apk`, 36 MB)** que integra en su interior el motor completo de búsqueda, catálogo e imprenta mediante un servidor local aislado (`127.0.0.1:8080`).

* **En teléfonos Android (sin Termux ni configuración técnica):** basta con instalar el archivo `.apk`, abrir **VI. Ajustes > Importar cartucho (`.sqlite` / `.sqlite.gz`)** y seleccionar el cartucho descargado desde el gestor de archivos del teléfono. La app lo importa a su almacenamiento privado, lo activa automáticamente y funciona al 100 % en modo avión.
* **En ordenadores de sobremesa (Windows, Apple/macOS y Linux):** el paquete `.zip` incluye lanzadores directos (`Arrancar_Windows.bat`, `Arrancar_macOS.command` y `arrancar_linux_termux.sh`) que descomprimen automáticamente cualquier cartucho `.sqlite.gz` colocado en `cartuchos/`, levantan el servidor local y abren la interfaz en el navegador predeterminado.

## Qué incorpora esta versión estable v1.0

* **Cartucho Filosófico Limpio v1.0 (`740` obras verificadas):** Corpus auditado obra a obra en Dominio Público o licencias Creative Commons, estructurado en **5.022 capítulos reales** y **54.112 párrafos íntegros** sin cortes de palabras, con metadatos completos (autor, título, capítulo, idioma, año, licencia, atribución y huella `SHA-256` por párrafo). Ocupa **50,5 MB comprimido** (`161 MB` descomprimido).
* **Consultor booleano FTS5 sin sesgos algorítmicos:** Búsqueda booleana instantánea (`AND`, `OR`, `NOT`, frases exactas) con orden aleatorio para evitar sesgos de visibilidad, filtro por idioma y verificación criptográfica `SHA-256` en tiempo real de cada resultado.
* **Índice alfabético, lectura por capítulos e imprenta:** Navegación por autores y obras con seguimiento de lectura y exportación completa lista para leer o imprimir.
* **Hemeroteca RSS sin relleno multimedia y motor de cálculo entero:** Sincronizador paralelo de medios y archivos libertarios sin publicidad ni duplicados, junto al simulador ejecutivo de la tríada institucional (`TOKEN_ECONOMY = 0`).

## Requisitos técnicos por sistema

* **Android (App Nativa `.apk`):** Android 8.0 o superior, ~250 MB de almacenamiento libre (para la app y el cartucho descomprimido) y permiso para instalar aplicaciones desde el gestor de archivos. No requiere internet ni cuenta de Google.
* **Windows (10 / 11):** Python 3.9 o superior instalado (marcando *"Add Python to PATH"* durante su instalación) y ~220 MB de espacio libre. Doble clic en `Arrancar_Windows.bat`.
* **Apple / macOS (11 Big Sur o superior):** Python 3.9+ (incluido con Xcode Command Line Tools o `brew install python`) y ~220 MB libres. Doble clic en `Arrancar_macOS.command` (la primera vez: clic derecho > *Abrir*).
* **Linux / Android Termux:** Python 3.9+ con soporte estándar `sqlite3` (FTS5) y ~220 MB libres. Ejecutar `bash arrancar_linux_termux.sh`.

## Descargas y verificación criptográfica (Dominio Público CC0)

Todo el código fuente, los manifiestos legibles por máquinas (`llms.txt`) y los scripts de compilación se entregan al **Dominio Público (CC0 1.0)** sin reserva de derechos.

* **[Descargar Aplicación Nativa para Android (`app-debug.apk`, 36 MB)](https://github.com)**
* **[Descargar Paquete Multiplataforma para Windows, macOS, Linux y Termux (`the-anarchist-database-v1.0.zip`)](/descargas/the-anarchist-database-v1.0.zip)**
* **[Descargar Cartucho Filosófico Limpio v1.0 (`cerebro_filosofico_limpio.sqlite.gz`, 50,5 MB)](https://github.com)**
* **[Verificar huellas criptográficas (`SHA256SUMS.txt`) y auditar código fuente en GitHub Releases `v1.0`](https://github.com)**
