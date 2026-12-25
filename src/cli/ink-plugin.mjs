/**
 * ink-plugin.mjs — tres correcciones a ink 5 al empaquetar (C33.08, C33.09, C35.07)
 *
 * No modifica node_modules. Si ink cambia ese código, el build falla y avisa.
 *
 * 1. output.js: decide las columnas de un carácter con `value.length > 1`. Acierta
 *    con 💭 y falla con ❓ ✅ ⚡ ✨ ⭐ (1 unidad UTF-16, 2 columnas): la línea sale
 *    más ancha que la terminal y cada fotograma deja una fila repetida. Se usa
 *    `string-width`, que ese archivo ya importa.
 * 2. ink.js: si el bloque vivo alcanza el alto de la terminal, borra la pantalla y
 *    el historial, y pierde la cuenta de líneas. En su lugar se dibuja solo la
 *    parte inferior, que es la única visible.
 * 3. ink.js: al estrechar la ventana, la terminal parte las líneas anchas y ink borra
 *    menos de las que hay: una copia del campo de texto por cada paso. Si cambia el
 *    ancho (o el bloque vivo ya no cabe) se deja de dibujar hasta que el tamaño se
 *    estabiliza, se limpia todo y se avisa con "ink:resized" para repintar (root.tsx).
 *    Se borra también el historial de la terminal: ahí quedan copias de lo ya impreso.
 */

import fs from "node:fs"

const PATCHES = [
	{
		file: "output.js",
		from: "character.fullWidth || character.value.length > 1",
		to: "character.fullWidth || stringWidth(character.value) > 1",
	},
	{
		file: "ink.js",
		from: `        if (this.isUnmounted) {
            return;
        }
        const { output, outputHeight`,
		to: `        if (this.isUnmounted || this.__resizing) {
            return;
        }
        const { output, outputHeight`,
	},
	{
		file: "ink.js",
		from: "const { output, outputHeight, staticOutput } = render(this.rootNode);",
		to: `let { output, outputHeight, staticOutput } = render(this.rootNode);
        const __rows = this.options.stdout.rows;
        if (!this.options.debug && __rows > 1 && outputHeight >= __rows) {
            output = output.split('\\n').slice(-(__rows - 1)).join('\\n');
            outputHeight = __rows - 1;
        }
        this.__height = outputHeight;`,
	},
	{
		file: "ink.js",
		from: `    resized = () => {
        this.calculateLayout();
        this.onRender();
    };`,
		to: `    __columns = process.stdout.columns;
    resized = () => {
        const { stdout } = this.options;
        if (stdout.columns !== this.__columns || this.__height >= stdout.rows) this.__resizing = true;
        this.__columns = stdout.columns;
        clearTimeout(this.__resizeTimer);
        this.__resizeTimer = setTimeout(() => {
            if (this.isUnmounted) return;
            const cleared = !!this.__resizing;
            if (cleared) {
                this.log.clear();
                stdout.write("\\x1b[2J\\x1b[3J\\x1b[H");
                this.lastOutput = this.fullStaticOutput = "";
                this.__resizing = false;
            }
            stdout.emit("ink:resized", cleared);
            this.calculateLayout();
            this.onRender();
        }, 120);
    };`,
	},
]

export const inkPlugin = {
	name: "ink-fixes",
	setup(build) {
		const applied = new Set()
		build.onLoad({ filter: /[\\/]ink[\\/]build[\\/](output|ink)\.js$/ }, (args) => {
			let contents = fs.readFileSync(args.path, "utf8")
			// En orden: cada uno se busca en el resultado del anterior.
			for (const patch of PATCHES.filter((p) => args.path.endsWith(p.file))) {
				if (!contents.includes(patch.from)) {
					return { errors: [{ text: `ink cambió ${patch.file}: revisar ink-plugin.mjs` }] }
				}
				applied.add(patch)
				contents = contents.replace(patch.from, () => patch.to)
			}
			return { contents, loader: "js" }
		})
		build.onEnd(() =>
			applied.size === PATCHES.length ? undefined : { errors: [{ text: "ink-plugin no se aplicó completo" }] },
		)
	},
}
