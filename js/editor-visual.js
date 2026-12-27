
/* ==========================================
   ARS SCRIBENDI
   Editor Visualis
   ========================================== */

const WikiVisualEditor = {

    surface: null,
    textarea: null,
    converter: null,
    savedRange: null,

    active: false,
    syncing: false,
    changed: false,

    async init() {

        const profile = await WikiAuth.getProfile();

        if (profile?.role !== "admin") return;

        this.surface =
            document.getElementById("editor-visual");

        this.textarea =
            document.getElementById("article-content");

        if (!this.surface || !this.textarea) return;

        this.configureConverter();
        this.bindToolbar();
        this.bindEvents();

    },

    /* ======================================
       CONVERSION HTML VERS MARKDOWN
       ====================================== */

    configureConverter() {

        this.converter = new TurndownService({

            headingStyle: "atx",
            bulletListMarker: "-",
            codeBlockStyle: "fenced",
            emDelimiter: "*",
            strongDelimiter: "**",
            hr: "---"

        });

        this.converter.use(
            turndownPluginGfm.gfm
        );

        this.converter.addRule("wikiLinks", {

            filter: node => {

                return node.nodeName === "A" &&
                    node.hasAttribute("data-wiki-target");

            },

            replacement: (content, node) => {

                const target =
                    node.getAttribute("data-wiki-target");

                const label =
                    node.textContent.trim();

                if (!target ||
                    /[\[\]|\r\n]/.test(target) ||
                    /[\[\]|\r\n]/.test(label)) {

                    return content;

                }

                if (label === target) {

                    return "[[" + target + "]]";

                }

                return "[[" + target +
                    "|" + label + "]]";

            }

        });

    },

    /* ======================================
       NETTOYAGE DU HTML
       ====================================== */

    sanitize(html) {

        return DOMPurify.sanitize(html, {

            ALLOWED_TAGS: [

                "p", "div", "br",
                "strong", "b", "em", "i",
                "s", "del", "strike",
                "h1", "h2", "h3",
                "h4", "h5", "h6",
                "ul", "ol", "li",
                "blockquote",
                "a", "hr",
                "pre", "code",
                "table", "thead", "tbody",
                "tfoot", "tr", "th", "td",
                "span"

            ],

            ALLOWED_ATTR: [

                "href",
                "title",
                "class",
                "data-wiki-target"

            ],

            ALLOW_DATA_ATTR: false

        });

    },

    /* ======================================
       OUVERTURE DU MODE VISUEL
       ====================================== */

    enter() {

        if (!this.converter) {

            alert("L'éditeur visuel est encore en cours de chargement.");

            return false;

        }

        // Les images et le HTML brut ne sont pas
        // encore pris en charge en mode visuel.

        if (
            /!\[[^\]]*\]/.test(this.textarea.value) ||
            /\[\[Media:/i.test(this.textarea.value) ||
            /<\s*\/?\s*[a-zA-Z][^>]*>/.test(
                this.textarea.value
            )
        ) {

            alert(
                "Ce contenu contient des images ou du HTML. " +
                "Utilise le code source pour les conserver."
            );

            return false;

        }

        const html = marked.parse(

            this.textarea.value,

            { gfm: true }

        );

        this.surface.innerHTML =
            this.sanitize(html);

        this.renderWikiLinks();

        this.active = true;
        this.changed = false;
        this.savedRange = null;

        document.getElementById("visual-sync-status")
            .textContent = "Mode visuel actif";

        return true;

    },

    leave() {

        if (!this.active) return true;

        if (this.changed && !this.sync()) {

            return false;

        }

        this.active = false;
        this.savedRange = null;

        return true;

    },

    /* ======================================
       LIENS ENCYCLOPEDIQUES
       ====================================== */

    createWikiLink(target, label) {

        const link = document.createElement("a");

        link.dataset.wikiTarget = target;

        link.textContent = label || target;

        link.className = "wiki-link";

        const article = WikiMarkdown.findArticle(

            target,

            WikiEditorTools.articles

        );

        if (article) {

            link.href =
                "article.html?id=" +
                encodeURIComponent(article.id);

            link.title = article.title;

        } else {

            link.href =
                "article.html?missing=" +
                encodeURIComponent(target);

            link.classList.add("missing-link");

            link.title = target + " — Article non créé";

        }

        return link;

    },

    renderWikiLinks() {

        const walker = document.createTreeWalker(

            this.surface,

            NodeFilter.SHOW_TEXT

        );

        const nodes = [];

        while (walker.nextNode()) {

            const node = walker.currentNode;

            if (!node.parentElement.closest("pre, code, a")) {

                nodes.push(node);

            }

        }

        nodes.forEach(node => {

            const pattern = /\[\[([^\[\]]+)\]\]/g;

            const source = node.textContent;

            const fragment =
                document.createDocumentFragment();

            let lastIndex = 0;
            let match;

            while ((match = pattern.exec(source)) !== null) {

                fragment.append(
                    source.slice(lastIndex, match.index)
                );

                const [target, label] =
                    match[1].split("|").map(
                        value => value.trim()
                    );

                fragment.append(
                    this.createWikiLink(target, label)
                );

                lastIndex = pattern.lastIndex;

            }

            if (lastIndex > 0) {

                fragment.append(
                    source.slice(lastIndex)
                );

                node.replaceWith(fragment);

            }

        });

    },

    /* ======================================
       SYNCHRONISATION
       ====================================== */

    sync() {

        if (!this.active || this.syncing) return true;

        this.syncing = true;

        try {

            const cleanHTML =
                this.sanitize(this.surface.innerHTML);

            const markdown =
                this.converter.turndown(cleanHTML);

            this.textarea.value = markdown;

            this.textarea.dispatchEvent(

                new Event("input", {

                    bubbles: true

                })

            );

            document.getElementById("visual-sync-status")
                .textContent = "Markdown synchronisé";

            return true;

        } catch (error) {

            console.error(
                "Erreur de synchronisation :",
                error
            );

            document.getElementById("visual-sync-status")
                .textContent = "Erreur de synchronisation";

            return false;

        } finally {

            this.syncing = false;

        }

    },

    markChanged() {

        this.changed = true;

        WikiEditor.dirty = true;

        return this.sync();

    },

    /* ======================================
       SELECTION DU TEXTE
       ====================================== */

    saveSelection() {

        if (!this.active) return;

        const selection = window.getSelection();

        if (!selection || !selection.rangeCount) return;

        const range = selection.getRangeAt(0);

        if (
            this.surface.contains(range.startContainer) &&
            this.surface.contains(range.endContainer)
        ) {

            this.savedRange = range.cloneRange();

        }

    },

    restoreSelection() {

        this.surface.focus();

        const selection = window.getSelection();

        if (!selection) return;

        selection.removeAllRanges();

        if (
            this.savedRange &&
            this.surface.contains(
                this.savedRange.startContainer
            ) &&
            this.surface.contains(
                this.savedRange.endContainer
            )
        ) {

            selection.addRange(this.savedRange);

        } else {

            const range = document.createRange();

            range.selectNodeContents(this.surface);

            range.collapse(false);

            selection.addRange(range);

        }

    },

    getSelectedText() {

        return this.savedRange?.toString() || "";

    },

    /* ======================================
       BARRE D'OUTILS VISUELLE
       ====================================== */

    bindToolbar() {

        document.querySelectorAll(
            "[data-visual-command], [data-visual-action]"
        ).forEach(button => {

            button.addEventListener("mousedown", event => {

                event.preventDefault();

                this.saveSelection();

            });

            button.addEventListener("click", () => {

                if (!this.active) return;

                if (button.dataset.visualCommand) {

                    this.execute(

                        button.dataset.visualCommand,

                        button.dataset.value || null

                    );

                } else {

                    this.executeAction(
                        button.dataset.visualAction
                    );

                }

            });

        });

    },

    execute(command, value = null) {

        this.restoreSelection();

        try {

            document.execCommand(

                command,

                false,

                value

            );

            this.saveSelection();

            this.markChanged();

        } catch (error) {

            console.error(error);

            alert(
                "Cette commande n'est pas prise en charge " +
                "par ton navigateur."
            );

        }

    },

    executeAction(action) {

        switch (action) {

            case "wikilink":
                this.insertWikiLink();
                break;

            case "external":
                this.insertExternalLink();
                break;

            case "table":
                this.insertTable();
                break;

        }

    },

    insertHTML(html) {

        this.restoreSelection();

        document.execCommand(

            "insertHTML",

            false,

            this.sanitize(html)

        );

        this.saveSelection();

        this.markChanged();

    },

    /* ======================================
       INSERTION DE LIENS
       ====================================== */

    insertWikiLink() {

        const selected = this.getSelectedText();

        const target = window.prompt(

            "Titre de l'article :",

            selected

        );

        if (!target?.trim()) return;

        if (/[\[\]|\r\n]/.test(target)) {

            alert("Titre invalide.");

            return;

        }

        const label = window.prompt(

            "Texte affiché :",

            selected || target.trim()

        );

        if (label === null) return;

        if (/[\[\]|\r\n]/.test(label)) {

            alert("Texte du lien invalide.");

            return;

        }

        const link = this.createWikiLink(

            target.trim(),

            label.trim()

        );

        this.insertHTML(link.outerHTML);

    },

    insertExternalLink() {

        const selected = this.getSelectedText();

        const address = window.prompt(

            "Adresse du lien externe :",

            "https://"

        );

        if (!address) return;

        let url;

        try {

            url = new URL(address);

            if (!["http:", "https:"].includes(url.protocol)) {

                throw new Error("Protocole invalide.");

            }

        } catch {

            alert("Adresse HTTP ou HTTPS invalide.");

            return;

        }

        const label = window.prompt(

            "Texte affiché :",

            selected || "Source"

        );

        if (label === null) return;

        const link = document.createElement("a");

        link.href = url.href;

        link.textContent = label || url.href;

        this.insertHTML(link.outerHTML);

    },

    /* ======================================
       INSERTION DE TABLEAUX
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

            alert("Dimensions invalides.");

            return;

        }

        const table = document.createElement("table");

        const header = table.createTHead().insertRow();

        for (let column = 0; column < columns; column++) {

            const cell = document.createElement("th");

            cell.textContent = "Colonne " + (column + 1);

            header.append(cell);

        }

        const body = table.createTBody();

        for (let row = 0; row < rows; row++) {

            const line = body.insertRow();

            for (let column = 0; column < columns; column++) {

                line.insertCell().textContent = "Valeur";

            }

        }

        this.insertHTML(

            table.outerHTML + "<p><br></p>"

        );

    },

    /* ======================================
       EVENEMENTS
       ====================================== */

    bindEvents() {

        document.addEventListener("selectionchange", () => {

            this.saveSelection();

        });

        this.surface.addEventListener("input", () => {

            this.markChanged();

        });

        // Le collage est volontairement limité
        // au texte brut pour cette première version.

        this.surface.addEventListener("paste", event => {

            event.preventDefault();

            const text = event.clipboardData
                ?.getData("text/plain") || "";

            document.execCommand(

                "insertText",

                false,

                text

            );

            this.markChanged();

        });

        // Les fichiers glissés-déposés seront
        // pris en charge dans Mediatheca.

        this.surface.addEventListener("drop", event => {

            event.preventDefault();

        });

        // Un clic sur un lien ne doit pas
        // interrompre la rédaction.

        this.surface.addEventListener("click", event => {

            if (event.target.closest("a")) {

                event.preventDefault();

            }

        });

        this.surface.addEventListener("auxclick", event => {

            if (event.target.closest("a")) {

                event.preventDefault();

            }

        });

        this.surface.addEventListener("keydown", event => {

            if (!(event.ctrlKey || event.metaKey)) return;

            if (event.key.toLowerCase() === "k") {

                event.preventDefault();

                this.saveSelection();

                this.insertWikiLink();

            }

        });

        // Dernière vérification avant sauvegarde.

        document.getElementById("article-form")
            .addEventListener("submit", event => {

                if (
                    this.active &&
                    this.changed &&
                    !this.sync()
                ) {

                    event.preventDefault();

                    event.stopImmediatePropagation();

                    alert(
                        "Enregistrement interrompu : " +
                        "la conversion Markdown a échoué."
                    );

                }

            }, true);

    }

};

document.addEventListener("DOMContentLoaded", () => {

    WikiVisualEditor.init().catch(error => {

        console.error(
            "Erreur Editor Visualis :",
            error
        );

    });

});
