
/* ==========================================
   ARS SCRIBENDI
   Instrumenta Scribendi
   ========================================== */

const WikiEditorTools = {

    textarea: null,
    preview: null,
    articles: [],
    mode: "source",

    history: [],
    historyIndex: -1,
    restoring: false,

    previewTimer: null,

    async init() {

        const profile = await WikiAuth.getProfile();

        if (profile?.role !== "admin") return;

        this.textarea =
            document.getElementById("article-content");

        this.preview =
            document.getElementById("editor-preview");

        if (!this.textarea || !this.preview) return;

        this.recordHistory();

        this.bindToolbar();
        this.bindModes();
        this.bindKeyboard();

        this.textarea.addEventListener("input", () => {

            if (!this.restoring) {

                this.recordHistory();

            }

            this.schedulePreview();

        });

        try {

            this.articles =
                await WikiRepository.getArticles();

        } catch (error) {

            console.error(
                "Impossible de charger les liens wiki :",
                error
            );

        }

        this.updatePreview();

    },

    /* ======================================
       MODES DE REDACTION
       ====================================== */

    bindModes() {

        document.querySelectorAll(".editor-mode")
            .forEach(button => {

                button.addEventListener("click", () => {

                    this.setMode(button.dataset.mode);

                });

            });

    },

    
setMode(mode) {

    if (
        !["source", "split", "preview", "visual"]
            .includes(mode)
    ) {

        return;

    }

    if (mode === this.mode) return;

    if (this.mode === "visual") {

        if (!WikiVisualEditor.leave()) return;

    }

    if (mode === "visual") {

        if (!WikiVisualEditor.enter()) return;

    }

    this.mode = mode;

    const workspace =
        document.getElementById("editor-workspace");

    workspace.className =
        "editor-workspace mode-" + mode;

    document.getElementById("editor-source-panel")
        .hidden =
            mode === "preview" ||
            mode === "visual";

    document.getElementById("editor-preview-panel")
        .hidden =
            mode === "source" ||
            mode === "visual";

    document.getElementById("editor-visual-panel")
        .hidden = mode !== "visual";

    document.getElementById("editor-toolbar")
        .hidden =
            mode === "preview" ||
            mode === "visual";

    document.querySelectorAll(".editor-mode")
        .forEach(button => {

            const active =
                button.dataset.mode === mode;

            button.classList.toggle(
                "active",
                active
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );

        });

    if (mode === "split" || mode === "preview") {

        this.updatePreview();

    }

    if (mode === "visual") {

        WikiVisualEditor.surface.focus();

    }

},


    /* ======================================
       BARRE D'OUTILS
       ====================================== */

    bindToolbar() {

        document.querySelectorAll("[data-tool]")
            .forEach(button => {

                button.addEventListener(
                    "mousedown",
                    event => event.preventDefault()
                );

                button.addEventListener("click", () => {

                    this.execute(button.dataset.tool);

                });

            });

    },

    execute(tool) {

        switch (tool) {

            case "bold":
                this.wrap("**", "**", "Texte en gras");
                break;

            case "italic":
                this.wrap("*", "*", "Texte en italique");
                break;

            case "strike":
                this.wrap("~~", "~~", "Texte barré");
                break;

            case "h2":
                this.prefixLines("## ", "Titre de section");
                break;

            case "h3":
                this.prefixLines("### ", "Sous-section");
                break;

            case "list":
                this.prefixLines("- ", "Élément");
                break;

            case "numbered":
                this.prefixLines(
                    index => (index + 1) + ". ",
                    "Élément"
                );
                break;

            case "quote":
                this.prefixLines("> ", "Citation");
                break;

            case "wikilink":
                this.insertWikiLink();
                break;

            case "external":
                this.insertExternalLink();
                break;

            case "media":
               this.insertMedia();
                break;

            case "gallery":
              this.insertGallery();
               break;

            case "table":
                this.insertTable();
                break;

            case "rule":
                this.insert("\n\n---\n\n");
                break;

            case "undo":
                this.undo();
                break;

            case "redo":
                this.redo();
                break;

        }

    },

    getSelection() {

        return {

            start: this.textarea.selectionStart,

            end: this.textarea.selectionEnd,

            text: this.textarea.value.substring(
                this.textarea.selectionStart,
                this.textarea.selectionEnd
            )

        };

    },

    replaceRange(start, end, value,
                 selectionStart, selectionEnd) {

        const scroll = this.textarea.scrollTop;

        this.textarea.setRangeText(
            value,
            start,
            end,
            "end"
        );

        this.textarea.focus();

        if (selectionStart !== undefined) {

            this.textarea.setSelectionRange(
                selectionStart,
                selectionEnd
            );

        }

        this.textarea.scrollTop = scroll;

        this.textarea.dispatchEvent(
            new Event("input", {
                bubbles: true
            })
        );

    },

    insert(value) {

        const selection = this.getSelection();

        this.replaceRange(
            selection.start,
            selection.end,
            value
        );

    },

    wrap(before, after, placeholder) {

        const selection = this.getSelection();

        const text = selection.text || placeholder;

        this.replaceRange(

            selection.start,
            selection.end,

            before + text + after,

            selection.start + before.length,

            selection.start +
                before.length +
                text.length

        );

    },

    prefixLines(prefix, placeholder) {

        const selection = this.getSelection();

        const value = this.textarea.value;

        const start = value.lastIndexOf(
            "\n",
            selection.start - 1
        ) + 1;

        const effectiveEnd =
            selection.end > selection.start &&
            value[selection.end - 1] === "\n"
                ? selection.end - 1
                : selection.end;

        let end = value.indexOf(
            "\n",
            effectiveEnd
        );

        if (end === -1) {

            end = value.length;

        }

        const text =
            value.substring(start, end) || placeholder;

        const result = text
            .split("\n")
            .map((line, index) => {

                const currentPrefix =
                    typeof prefix === "function"
                        ? prefix(index)
                        : prefix;

                return currentPrefix + line;

            })
            .join("\n");

        this.replaceRange(
            start,
            end,
            result
        );

    },

    /* ======================================
       LIENS ENCYCLOPEDIQUES
       ====================================== */

    insertWikiLink() {

        const selection = this.getSelection();

        const target = window.prompt(

            "Titre de l'article encyclopédique :",

            selection.text

        );

        if (!target?.trim()) return;

        if (/[\[\]|\r\n]/.test(target)) {

            window.alert(
                "Le titre contient des caractères incompatibles."
            );

            return;

        }

        const label = window.prompt(

            "Texte affiché du lien (facultatif) :",

            selection.text || target.trim()

        );

        if (label === null) return;

        if (/[\[\]|\r\n]/.test(label)) {

            window.alert(
                "Le texte du lien contient des caractères incompatibles."
            );

            return;

        }

        const link = label.trim() &&
            label.trim() !== target.trim()

            ? "[[" + target.trim() +
              "|" + label.trim() + "]]"

            : "[[" + target.trim() + "]]";

        this.replaceRange(
            selection.start,
            selection.end,
            link
        );

    },

insertGallery() {

    const selection = this.getSelection();

    const existing = WikiGalleryEditor.parse(
        selection.text
    );

    WikiGalleryEditor.open(syntax => {

        const value = existing
            ? syntax
            : "\n\n" + syntax + "\n\n";

        this.replaceRange(
            selection.start,
            selection.end,
            value
        );

    }, existing || []);

},

insertMedia() {

    WikiMediaPicker.open((value, media) => {

        const id = value.slice(6);

        const dialog = document.createElement("dialog");

        dialog.className = "media-layout-dialog";

        dialog.innerHTML = `
            <h2>DISPOSITIO</h2>

            <img class="layout-preview" hidden>

            <form>

                <label for="layout-caption">
                    Légende
                </label>

                <input type="text"
                       id="layout-caption">

                <label for="layout-align">
                    Alignement
                </label>

                <select id="layout-align">

                    <option value="left">
                        À gauche
                    </option>

                    <option value="center" selected>
                        Au centre
                    </option>

                    <option value="right">
                        À droite
                    </option>

                </select>

                <label for="layout-size">
                    Dimensions
                </label>

                <select id="layout-size">

                    <option value="small">
                        Miniature — 180 px
                    </option>

                    <option value="medium" selected>
                        Moyenne — 320 px
                    </option>

                    <option value="large">
                        Grande — 500 px
                    </option>

                    <option value="full">
                        Pleine largeur
                    </option>

                </select>

                <button type="submit">
                    INSÉRER L'ILLUSTRATION
                </button>

                <button type="button"
                        id="layout-cancel">
                    Annuler
                </button>

            </form>
        `;

        document.body.appendChild(dialog);

        const preview = dialog.querySelector(
            ".layout-preview"
        );

        const caption = dialog.querySelector(
            "#layout-caption"
        );

        const alignment = dialog.querySelector(
            "#layout-align"
        );

        const size = dialog.querySelector(
            "#layout-size"
        );

        caption.value = media.title;

        dialog.showModal();

        WikiMedia.mount(preview, id)
            .catch(console.error);

        dialog.querySelector("#layout-cancel")
            .onclick = () => {

                dialog.close();
            };

        dialog.addEventListener("close", () => {

            WikiMedia.release(preview);

            dialog.remove();
        });

        dialog.querySelector("form")
            .addEventListener("submit", event => {

                event.preventDefault();

                const safeCaption = caption.value
                    .replace(/[\[\]|]/g, "")
                    .replace(/\s+/g, " ")
                    .trim();

                const syntax =
                    "[[Media:" +
                    id + "|" +
                    safeCaption + "|" +
                    alignment.value + "|" +
                    size.value +
                    "]]";

                dialog.close();

                this.insert(
                    "\n\n" + syntax + "\n\n"
                );
            });
    });
},

    insertExternalLink() {

        const selection = this.getSelection();

        const address = window.prompt(
            "Adresse du lien externe :",
            "https://"
        );

        if (!address) return;

        let url;

        try {

            url = new URL(address);

            if (!["https:", "http:"].includes(url.protocol)) {

                throw new Error("Protocole non autorisé.");

            }

        } catch {

            window.alert(
                "Adresse HTTP ou HTTPS invalide."
            );

            return;

        }

        const label = window.prompt(

            "Texte affiché :",

            selection.text || "Source"

        );

        if (label === null) return;

        const safeLabel = (label || "Source")
            .replace(/\\/g, "\\\\")
            .replace(/\[/g, "\\[")
            .replace(/\]/g, "\\]")
            .replace(/[\r\n]/g, " ");

        const safeURL = url.href
            .replace(/\(/g, "%28")
            .replace(/\)/g, "%29");

        this.replaceRange(

            selection.start,
            selection.end,

            "[" + safeLabel + "](" + safeURL + ")"

        );

    },

    /* ======================================
       TABLEAUX
       ====================================== */

    insertTable() {

        const columnInput = window.prompt(
            "Nombre de colonnes (1 à 8) :",
            "3"
        );

        if (columnInput === null) return;

        const rowInput = window.prompt(
            "Nombre de lignes hors en-tête (1 à 20) :",
            "3"
        );

        if (rowInput === null) return;

        const columns = Number(columnInput);
        const rows = Number(rowInput);

        if (

            !Number.isInteger(columns) ||
            !Number.isInteger(rows) ||
            columns < 1 ||
            columns > 8 ||
            rows < 1 ||
            rows > 20

        ) {

            window.alert(
                "Dimensions du tableau invalides."
            );

            return;

        }

        const header = "| " +

            Array.from(
                { length: columns },
                (_, index) => "Colonne " + (index + 1)
            ).join(" | ") +

            " |";

        const separator = "| " +

            Array(columns)
                .fill("---")
                .join(" | ") +

            " |";

        const row = "| " +

            Array(columns)
                .fill(" ")
                .join(" | ") +

            " |";

        const table = [

            header,
            separator,
            ...Array(rows).fill(row)

        ].join("\n");

        this.insert("\n\n" + table + "\n\n");

    },

    /* ======================================
       PREVISUALISATION
       ====================================== */

    schedulePreview() {

        clearTimeout(this.previewTimer);

        if (
             this.mode !== "split" &&
             this.mode !== "preview"
        ) return;

        this.previewTimer = setTimeout(() => {

            this.updatePreview();

        }, 200);

    },

    updatePreview() {

        if (!this.textarea.value.trim()) {

            this.preview.textContent =
                "L'aperçu de ton article apparaîtra ici.";

            return;

        }

        try {

            this.preview.innerHTML = WikiMarkdown.render(

                this.textarea.value,

                this.articles

            );

            // Aucun chargement d'image externe
            // ni navigation depuis l'aperçu.

            this.preview.querySelectorAll("img")
                .forEach(img => {

                    const placeholder =
                        document.createElement("span");

                    placeholder.textContent =
                        "[Illustration : " +
                        (img.alt || "image") +
                        "]";

                    img.replaceWith(placeholder);

                });

            WikiMedia.hydrate(this.preview);
            this.preview.querySelectorAll("a")
                .forEach(link => {

                    link.removeAttribute("href");

                    link.style.cursor = "default";

                });

        } catch (error) {

            console.error(error);

            this.preview.textContent =
                "Impossible de générer l'aperçu.";

        }

    },

    /* ======================================
       HISTORIQUE LOCAL DE REDACTION
       ====================================== */

    recordHistory() {

        const value = this.textarea.value;

        if (this.history[this.historyIndex] === value) {

            return;

        }

        this.history = this.history.slice(
            0,
            this.historyIndex + 1
        );

        this.history.push(value);

        if (this.history.length > 100) {

            this.history.shift();

        }

        this.historyIndex =
            this.history.length - 1;

        this.updateHistoryButtons();

    },

    restoreHistory() {

        this.restoring = true;

        this.textarea.value =
            this.history[this.historyIndex];

        this.textarea.focus();

        this.textarea.dispatchEvent(
            new Event("input", {
                bubbles: true
            })
        );

        this.restoring = false;

        this.updateHistoryButtons();

    },

    undo() {

        if (this.historyIndex <= 0) return;

        this.historyIndex--;

        this.restoreHistory();

    },

    redo() {

        if (this.historyIndex >= this.history.length - 1) {

            return;

        }

        this.historyIndex++;

        this.restoreHistory();

    },

    updateHistoryButtons() {

        document.querySelector('[data-tool="undo"]')
            .disabled = this.historyIndex <= 0;

        document.querySelector('[data-tool="redo"]')
            .disabled =
                this.historyIndex >= this.history.length - 1;

    },

    /* ======================================
       RACCOURCIS CLAVIER
       ====================================== */

    bindKeyboard() {

        this.textarea.addEventListener(
            "keydown",
            event => {

                if (!(event.ctrlKey || event.metaKey)) {

                    return;

                }

                const key = event.key.toLowerCase();

                const shortcuts = {

                    b: "bold",
                    i: "italic",
                    k: "wikilink",
                    z: event.shiftKey ? "redo" : "undo",
                    y: "redo"

                };

                if (shortcuts[key]) {

                    event.preventDefault();

                    this.execute(shortcuts[key]);

                }

            }
        );

    }

};

document.addEventListener("DOMContentLoaded", () => {

    WikiEditorTools.init().catch(error => {

        console.error(
            "Erreur Ars Scribendi :",
            error
        );

    });

});

