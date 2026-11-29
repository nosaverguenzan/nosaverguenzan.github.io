---
title: "Publicada la beta abierta de «The Anarchist Database», una imprenta criptográfica y biblioteca offline sin nube ni tokens"
date: 2026-11-29 19:15:00 +0100
tipo: "Noticia"
description: "El proyecto pone a disposición pública una aplicación de código abierto bajo dominio público (CC0) que permite consultar millones de fragmentos filosóficos y hemeroteca libertaria directamente desde el teléfono móvil, sin servidores centrales y con verificación SHA-256."
ia: true
---

El entorno de herramientas libres vinculado a este proyecto ha abierto a pruebas públicas la versión **Beta v0.9** de **The Anarchist Database**, un emulador de bibliotecas *offline* y agregador de prensa libertaria diseñado para funcionar íntegramente en local desde un teléfono móvil (mediante Termux) o cualquier ordenador, sin depender de servidores externos, rastreadores ni monedas especulativas (`TOKEN_ECONOMY = 0`).

La herramienta responde a un problema recurrente en la conservación de la memoria histórica y el pensamiento crítico: la fragilidad de los archivos alojados en servidores centrales y la dependencia de plataformas comerciales. Frente a ello, el sistema aplica arquitectura *Local-First* y criptografía verificable para que cualquier persona, ateneo o colectivo pueda portar, auditar y replicar su propia biblioteca sin conexión a internet.

## Qué incorpora esta versión abierta

* **Emulador de bibliotecas por cartuchos (`.sqlite` + `SHA-256`):** Permite intercambiar distintas bases temáticas al instante o fabricar cartuchos propios a partir de cualquier carpeta de textos (`.txt` o `.md`), sellando cada fragmento con huella criptográfica SHA-256.
* **Consultor sin sesgos algorítmicos e imprenta de libros:** Ofrece búsqueda booleana instantánea con orden aleatorio para evitar sesgos de visibilidad, filtro por idioma, índice alfabético con seguimiento local de lectura y exportación completa lista para leer o imprimir en **EPUB**, **Markdown** y **PDF**.
* **Hemeroteca RSS sin relleno multimedia:** Sincroniza en paralelo cerca de treinta medios, archivos y publicaciones libertarias, limpiando el código HTML y filtrando automáticamente publicidad, entradas vacías y duplicados.
* **Motor de cálculo entero (`INT_ONLY`) sin tokens:** Incluye el simulador ejecutable de la tríada institucional (reparto directo de plusvalía cooperativa, desempate por multiplicación cruzada exacta, selección combinatoria de proyectos por presupuesto y horas humanas y poda verificable `O(1)`).

## Código fuente bajo Dominio Público (CC0)

Todo el código fuente, los manifiestos legibles por máquinas (`llms.txt`) y los scripts de generación de cartuchos se entregan al dominio público sin reserva de derechos. **Una vez descargado el paquete, lee el archivo `README.md` incluido en su interior para seguir las instrucciones paso a paso de instalación y arranque** (en Windows, Linux, macOS o Android mediante Termux):

* **[Descargar código fuente — The Anarchist Database v0.9-beta (.zip)](/descargas/the-anarchist-database-v0.9-beta.zip)**
* **[Descargar Biblioteca Maestra y Catálogo Indexado — Cartuchos Offline v1 (1,6 GB + SHA-256 en GitHub Releases)](https://github.com)** *(requiere ~6 GB libres para descargar y descomprimir con `gunzip` en `db/` o `cartuchos/`; ocupa 3,9 GB finales)*
