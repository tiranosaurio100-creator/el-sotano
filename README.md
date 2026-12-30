# El Sótano

> **This is a fan-made app, created only to share with other fans.** It's free, unofficial and not affiliated with the authors or publisher of The Binding of Isaac.

Guía de **The Binding of Isaac: Rebirth** y sus expansiones, en español y en inglés. Es un programa para Windows que funciona sin internet.

*[English below](#english)*

![Portada de El Sótano](docs/captura.png)

- Personajes, items, trinkets, consumibles, transformaciones, desafíos, logros y bestiario, con buscador y filtros.
- **Progreso de página:** añade tu partida y mira qué te falta, dónde sale cada item y cómo llevas las daily runs. El archivo se lee en tu ordenador y no se envía a ningún sitio.

## Descargar

1. Entra en [Releases](../../releases) y descarga `El-Sotano-…-windows.zip`.
2. Descomprime el archivo entero en una carpeta.
3. Abre `El Sotano.exe`.

Necesitas Windows 10 u 11 de 64 bits. El programa no está firmado, así que Windows puede avisar la primera vez. Si lo has descargado de esta página, pulsa **Más información** y luego **Ejecutar de todas formas**.

Para volver a la pantalla anterior, usa el menú **Navegar**, `Alt` + `←` o el botón lateral del ratón.

## Trabajar en el proyecto

Necesitas [Node.js](https://nodejs.org) 22.23.4 o posterior.

```sh
npm install
npm run dev     # abre la guía en http://localhost:4321
npm run check   # revisa los tipos
npm run app     # crea el programa y su .zip en release/ (solo en Windows)
```

- `src/data`: los datos de la guía.
- `src/i18n`: la traducción al inglés. Si falta un texto, `npm run build` falla y dice cuál.
- `scripts/importar-*.mjs`: vuelven a crear los datos y las imágenes a partir de los archivos extraídos del juego.
- `electron/main.mjs`: la ventana del programa.

Hecho con [Astro](https://astro.build) y [Electron](https://www.electronjs.org).

## Aviso

Proyecto de fans gratuito, no oficial y sin ánimo de lucro. No tiene relación con los autores ni la editora de The Binding of Isaac. Las imágenes, los nombres y los textos del juego pertenecen a sus dueños. Si eres uno de ellos y quieres que se retire algo, abre una [incidencia](../../issues).

---

## English

A guide to **The Binding of Isaac: Rebirth** and its expansions, in English and Spanish. It's a Windows program that works offline.

- Characters, items, trinkets, consumables, transformations, challenges, achievements and bestiary, with search and filters.
- **Save file progress:** add your save and see what's missing, where each item appears and how your daily runs are going. The file is read on your computer and never sent anywhere.

### Download

1. Go to [Releases](../../releases) and download `El-Sotano-…-windows.zip`.
2. Extract the whole file into a folder.
3. Open `El Sotano.exe`.

You need 64-bit Windows 10 or 11. The program isn't signed, so Windows may warn you the first time. If you downloaded it from this page, click **More info** and then **Run anyway**.

It opens in English unless your Windows is in Spanish. You can switch with the button at the top. To go back, use the **Go** menu, `Alt` + `←` or the side button on your mouse.

### Notice

Free, unofficial, non-profit fan project, not affiliated with the authors or publisher of The Binding of Isaac. The game's images, names and texts belong to their owners. If you are one of them and want something removed, open an [issue](../../issues).
