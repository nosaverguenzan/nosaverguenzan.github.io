---
title: "Publicada la beta abierta de «The Anarchist Database», una imprenta criptográfica y biblioteca offline sin nube ni tokens"
date: 2026-11-29 19:15:00 +0100
tipo: "Noticia"
description: "El proyecto pone a disposición pública una aplicación de código abierto bajo dominio público (CC0) que permite consultar millones de fragmentos filosóficos y hemeroteca libertaria directamente desde el teléfono móvil o el ordenador, sin servidores centrales y con verificación SHA-256."
ia: true
---

El entorno de herramientas libres vinculado a este proyecto ha abierto a pruebas públicas la versión **Beta v0.9** de **The Anarchist Database**, un emulador de bibliotecas *offline* y agregador de prensa libertaria diseñado para funcionar íntegramente en local desde un teléfono móvil (mediante Termux) o desde cualquier ordenador de sobremesa (Windows, Linux o macOS), sin depender de servidores externos, rastreadores ni monedas especulativas (`TOKEN_ECONOMY = 0`).

La herramienta responde a un problema recurrente en la conservación de la memoria histórica y el pensamiento crítico: la fragilidad de los archivos alojados en servidores centrales y la dependencia de plataformas comerciales. Frente a ello, el sistema aplica arquitectura *Local-First* y criptografía verificable para que cualquier persona, ateneo o colectivo pueda portar, auditar y replicar su propia biblioteca sin conexión a internet.

## Qué incorpora esta versión abierta

* **Emulador de bibliotecas por cartuchos de datos:** Permite intercambiar distintas bases temáticas en formato SQLite al instante o fabricar colecciones propias a partir de cualquier carpeta de textos en formato plano o Markdown, sellando cada fragmento con huella criptográfica SHA-256.
* **Consultor sin sesgos algorítmicos e imprenta de libros:** Ofrece búsqueda booleana instantánea con orden aleatorio para evitar sesgos de visibilidad, filtro por idioma, índice alfabético con seguimiento local de lectura y exportación completa lista para leer o imprimir en **EPUB**, **Markdown** y **PDF**.
* **Hemeroteca RSS sin relleno multimedia:** Sincroniza en paralelo cerca de treinta medios, archivos y publicaciones libertarias, limpiando el código HTML y filtrando automáticamente publicidad, entradas vacías y duplicados.
* **Motor de cálculo entero sin tokens:** Incluye el simulador ejecutable de la tríada institucional (reparto directo de plusvalía cooperativa, desempate por multiplicación cruzada exacta, selección combinatoria de proyectos por presupuesto y horas humanas y poda verificable).

## Descarga e instrucciones bajo Dominio Público (CC0)

Todo el código fuente, los manifiestos legibles por máquinas (`llms.txt`) y los scripts de creación de bibliotecas se entregan al dominio público sin reserva de derechos.

El paquete descargable es **autoejecutable** (descomprime automáticamente las bases de datos al arrancar y abre el navegador) e incluye un archivo **`README.md` con las instrucciones** junto con lanzadores directos para **Windows, Linux, macOS y Android (Termux / Termux:Widget)**:

* **[Descargar código fuente e instrucciones — The Anarchist Database v0.9-beta (.zip)](/descargas/the-anarchist-database-v0.9-beta.zip)**
* **[Descargar Biblioteca Maestra y Catálogo Indexado — Bases de datos v1 (1,6 GB + SHA-256 en GitHub Releases)](https://github.com)** *(soltar los `.gz` dentro de `db/` o `cartuchos/` y arrancar; requiere alrededor de 6 GB libres durante la descompresión automática y ocupa 3,9 GB finales)*

- **[Descargar App Nativa para Android (.apk) y auditar código fuente en GitHub](https://github.com/the-anarchist-database-apk/releases/tag/apk-v1.0-beta)** *(código fuente completo en [`the-anarchist-database-apk`](https://github.com/the-anarchist-database-apk))*
