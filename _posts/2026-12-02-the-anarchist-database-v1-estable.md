---
title: "Publicada la versión estable v1.0 de «The Anarchist Database», biblioteca offline verificada y motor local sin nube ni tokens"
date: 2026-12-02 07:00:00 +0100
tipo: "Noticia"
description: "Disponible la versión estable v1.0 bajo dominio público (CC0) para Windows, Apple (macOS), Linux y Android (.apk), acompañada del cartucho maestro verificado de 740 obras libres con sello SHA-256."
ia: true
---

El entorno de herramientas libres vinculado a este proyecto publica la **versión estable v1.0** de **The Anarchist Database**, un emulador de bibliotecas *offline*, imprenta criptográfica y agregador de prensa libertaria diseñado para funcionar íntegramente en local desde un teléfono móvil (**Android / Termux**) o desde cualquier ordenador de sobremesa (**Windows, Apple/macOS o Linux**), sin depender de servidores externos, rastreadores ni monedas especulativas (`TOKEN_ECONOMY = 0`).

La herramienta aplica arquitectura *Local-First* y verificación criptográfica **SHA-256** fragmento a fragmento para que cualquier persona, ateneo o colectivo pueda portar, auditar y replicar su propia biblioteca sin conexión a internet.

## Qué incorpora esta versión estable v1.0

* **Emulador de bibliotecas por cartuchos autocontenidos:** Permite intercambiar distintas bases temáticas en formato SQLite al instante (`.sqlite` o `.sqlite.gz` con descompresión automática) o fabricar colecciones propias desde cualquier carpeta de textos planos o Markdown, sellando cada párrafo con huella criptográfica SHA-256.
* **Cartucho Filosófico Limpio v1.0 (740 obras verificadas):** Reemplaza a las compilaciones preliminares con un corpus jurídicamente auditado de **740 obras en Dominio Público o bajo licencias Creative Commons**, estructurado en **5.022 capítulos reales** y **54.112 párrafos íntegros** (`50,5 MB` comprimido / `161 MB` final).
* **Consultor booleano sin sesgos algorítmicos e imprenta:** Ofrece búsqueda booleana FTS5 instantánea con orden aleatorio para evitar sesgos de visibilidad, filtro por idioma, índice alfabético y exportación completa lista para leer o imprimir.
* **Hemeroteca RSS sin relleno multimedia y motor de cálculo entero:** Sincroniza en paralelo medios y archivos libertarios filtrando publicidad y duplicados, e incluye el simulador de la tríada institucional (`TOKEN_ECONOMY = 0`).

## Descarga e instrucciones bajo Dominio Público (CC0)

Todo el código fuente, los manifiestos legibles por máquinas (`llms.txt`) y los scripts de generación de bibliotecas se entregan al **Dominio Público (CC0 1.0)** sin reserva de derechos.

El paquete descargable incluye lanzadores directos de doble clic para **Windows (`Arrancar_Windows.bat`)**, **Apple / macOS (`Arrancar_macOS.command`)** y **Linux / Android Termux (`arrancar_linux_termux.sh`)**:

* **[Descargar paquete multiplataforma — The Anarchist Database v1.0 Estable (.zip)](/descargas/the-anarchist-database-v1.0.zip)**
* **[Descargar Cartucho Filosófico Limpio v1.0 (`cerebro_filosofico_limpio.sqlite.gz`, 50,5 MB + SHA-256 en GitHub Releases)](https://github.com)** *(soltar el archivo `.sqlite.gz` dentro de `cartuchos/` y arrancar; se descomprime automáticamente y ocupa 161 MB finales)*
* **[Descargar App Nativa para Android (`app-debug.apk`) y auditar código fuente en GitHub](https://github.com)** *(código fuente completo en [`the-anarchist-database-apk`](https://github.com))*
