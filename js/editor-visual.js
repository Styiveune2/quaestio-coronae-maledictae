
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

this.converter.addRule("wikiGallery", {

    filter: node => {

        return node.nodeName === "SPAN" &&
            node.hasAttribute("data-wiki-gallery");

    },

    replacement: (content, node) => {

        const syntax = node.dataset.wikiGallery;

        const items = WikiGalleryEditor.parse(syntax);

        if (!items) {

            throw new Error(
                "Référence de galerie invalide."
            );

        }

        return "\n\n" + syntax + "\n\n";

    }

});

        this.converter.addRule("wikiMedia", {

    filter: node => {

        return node.nodeName === "SPAN" &&
            node.hasAttribute("data-wiki-media");
    },

    replacement: (content, node) => {

        const id = node.dataset.wikiMedia;

        const caption = node.dataset.caption || "";

        const alignment = node.dataset.align || "center";

        const size = node.dataset.size || "medium";

        if (
            !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
            /[\[\]|\r\n]/.test(caption)
        ) {

            throw new Error(
                "Référence d'illustration invalide."
            );
        }

        return "\n\n[[Media:" +
            id + "|" +
            caption + "|" +
            alignment + "|" +
            size + "]]\n\n";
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
                "contenteditable",
                "data-wiki-target",
                "data-wiki-media",
                "data-wiki-gallery",
                "data-caption",
                "data-align",
                "data-size"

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
        const references =
    this.textarea.value.match(/\[\[Media:/gi) || [];

const blocks =
    this.surface.querySelectorAll(".visual-media");

if (references.length !== blocks.length) {

    this.surface.replaceChildren();

    alert(
        "Certaines illustrations ne peuvent pas être " +
        "converties. Utilise le mode source."
    );

    return false;
}

const galleryReferences =
    this.textarea.value.match(/\[\[Gallery:/gi) || [];

const galleryBlocks =
    this.surface.querySelectorAll(".visual-gallery");

if (galleryReferences.length !== galleryBlocks.length) {

    this.surface.replaceChildren();

    alert(
        "Certaines galeries ne peuvent pas être converties. " +
        "Utilise le mode source."
    );

    return false;

}

this.refreshVisualMedia();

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

/* ======================================
   PINACOTHECA — AFFICHAGE VISUEL
   ====================================== */

createVisualGallery(syntax) {

    const items = WikiGalleryEditor.parse(syntax);

    if (!items) return null;

    const block = document.createElement("span");

    block.className = "wiki-gallery visual-gallery";

    block.contentEditable = "false";

    block.dataset.wikiGallery = syntax;

    block.title = "Double-cliquer pour modifier la galerie";

    for (const item of items) {

        const card = document.createElement("span");

        card.className = "wiki-media gallery-item";

        const label = document.createElement("span");

        label.className = "wiki-media-caption";

        label.textContent =
            item.caption || "Illustration";

        card.appendChild(label);

        block.appendChild(card);

    }

    return block;

},

refreshVisualGalleries() {

    for (const img of WikiMedia.images.keys()) {

        if (!img.isConnected) {

            WikiMedia.release(img);

        }

    }

    this.surface.querySelectorAll(".visual-gallery")
        .forEach(block => {

            const items = WikiGalleryEditor.parse(
                block.dataset.wikiGallery
            );

            if (!items) return;

            const cards = block.querySelectorAll(
                ".gallery-item"
            );

            cards.forEach((card, index) => {

                if (card.querySelector("img")) return;

                const item = items[index];

                if (!item) return;

                const img = document.createElement("img");

                img.hidden = true;

                card.prepend(img);

                WikiMedia.mount(img, item.id)
                    .catch(error => {

                        console.warn(
                            "Illustration inaccessible :",
                            error
                        );

                    });

            });

        });

},

createVisualMedia(id, caption = "", alignment = "center", size = "medium") {

    const block = document.createElement("span");

    block.className = "wiki-media visual-media";

    block.contentEditable = "false";

    block.dataset.wikiMedia = id;

    block.dataset.caption = caption;

    block.dataset.align =
        ["left", "center", "right"].includes(alignment)
            ? alignment
            : "center";

    block.dataset.size =
        ["small", "medium", "large", "full"].includes(size)
            ? size
            : "medium";

    block.title = "Double-cliquer pour modifier";

    const label = document.createElement("span");

    label.className = "wiki-media-caption";

    label.textContent = caption || "Illustration";

    block.appendChild(label);

    return block;

},

refreshVisualMedia() {

    for (const img of WikiMedia.images.keys()) {

        if (!img.isConnected) {

            WikiMedia.release(img);
        }
    }

    this.surface.querySelectorAll(".visual-media")
        .forEach(block => {

            if (block.querySelector("img")) return;

            const img = document.createElement("img");

            img.hidden = true;

            block.prepend(img);

            WikiMedia.mount(
                img,
                block.dataset.wikiMedia
            ).catch(error => {

                console.warn(
                    "Illustration inaccessible :",
                    error
                );
            });
        });
this.refreshVisualGalleries();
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

                const [target, label, alignment, size] =
    match[1].split("|").map(
        value => value.trim()
    );

if (/^Gallery:/i.test(target)) {

    const gallery = this.createVisualGallery(match[0]);

    if (gallery) {

        fragment.append(gallery);

    } else {

        fragment.append(match[0]);

    }

} else if (/^Media:/i.test(target)) {

    const id = target.slice(6);

    const valid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

    if (valid) {

        fragment.append(
            this.createVisualMedia(
                id,
                label || "",
                alignment,
                size
            )
        );

    } else {

        fragment.append(match[0]);
    }

} else {

    fragment.append(
        this.createWikiLink(target, label)
    );
}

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

            const expected =
    this.surface.querySelectorAll("[data-wiki-media]").length;

const actual =
    (markdown.match(/\[\[Media:/gi) || []).length;

if (expected !== actual) {

    throw new Error(
        "La conversion risque de perdre une illustration."
    );
}   
const expectedGalleries = [...this.surface.querySelectorAll(
    "[data-wiki-gallery]"
)].map(block => block.dataset.wikiGallery);

const actualGalleries =
    markdown.match(/\[\[Gallery:[^\[\]\r\n]+\]\]/gi) || [];

if (
    expectedGalleries.length !== actualGalleries.length ||
    expectedGalleries.some(
        (syntax, index) => syntax !== actualGalleries[index]
    )
) {

    throw new Error(
        "La conversion risque d'altérer une galerie."
    );

}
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
            
            case "media":
                this.insertMedia();
                break;

            case "gallery":
                this.insertGallery();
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
   INSERTION ET MODIFICATION DES GALERIES
   ====================================== */

insertGallery(existing = null) {

    const initial = existing
        ? WikiGalleryEditor.parse(
            existing.dataset.wikiGallery
        )
        : [];

    if (!initial) {

        alert("Galerie invalide.");

        return;

    }

    WikiGalleryEditor.open(syntax => {

        if (!this.active) return;

        const gallery =
            this.createVisualGallery(syntax);

        if (!gallery) return;

        if (existing) {

            if (!this.surface.contains(existing)) return;

            existing.replaceWith(gallery);

            this.savedRange = null;

            this.markChanged();

        } else {

            this.insertHTML(
                gallery.outerHTML + "<p><br></p>"
            );

        }

        this.refreshVisualMedia();

    }, initial);

},

insertMedia() {

    WikiMediaPicker.open((value, media) => {

        if (!this.active) return;

        this.openMediaSettings(
            value.slice(6),
            media.title
        );
    });

},

openMediaSettings(id, title, existing = null) {

    const dialog = document.createElement("dialog");

    dialog.className = "media-layout-dialog";

    dialog.innerHTML = `
        <h2>DISPOSITIO</h2>

        <img class="layout-preview" hidden>

        <form>

            <label>Légende</label>

            <input id="visual-media-caption"
                   type="text">

            <label>Alignement</label>

            <select id="visual-media-align">
                <option value="left">Gauche</option>
                <option value="center">Centre</option>
                <option value="right">Droite</option>
            </select>

            <label>Dimensions</label>

            <select id="visual-media-size">
                <option value="small">Miniature</option>
                <option value="medium">Moyenne</option>
                <option value="large">Grande</option>
                <option value="full">Pleine largeur</option>
            </select>

            <button type="button" id="visual-media-replace">
                Changer l'image
            </button>

            <button type="submit">
                VALIDER
            </button>

            <button type="button"
                    id="visual-media-remove"
                    hidden>
                Retirer l'illustration
            </button>

            <button type="button"
                    id="visual-media-cancel">
                Annuler
            </button>

        </form>
    `;

    document.body.appendChild(dialog);

    const preview =
        dialog.querySelector(".layout-preview");

    const caption =
        dialog.querySelector("#visual-media-caption");

    const alignment =
        dialog.querySelector("#visual-media-align");

    const size =
        dialog.querySelector("#visual-media-size");

    const remove =
        dialog.querySelector("#visual-media-remove");

    caption.value =
        existing?.dataset.caption ?? title;

    alignment.value =
        existing?.dataset.align || "center";

    size.value =
        existing?.dataset.size || "medium";

    remove.hidden = !existing;

    dialog.showModal();

    WikiMedia.mount(preview, id)
        .catch(console.error);

    dialog.querySelector("#visual-media-replace")
        .onclick = () => {

            WikiMediaPicker.open((value, media) => {

                if (!dialog.open) return;

                id = value.slice(6);

                WikiMedia.mount(preview, id)
                    .catch(console.error);
            });
        };

    dialog.querySelector("#visual-media-cancel")
        .onclick = () => {

            dialog.close();
        };

    remove.onclick = () => {

        if (!existing?.isConnected) return;

        existing.querySelectorAll("img")
            .forEach(img => WikiMedia.release(img));

        existing.remove();

        dialog.close();

        this.markChanged();
    };

    dialog.addEventListener("close", () => {

        WikiMedia.release(preview);

        dialog.remove();
    });

    dialog.querySelector("form")
        .addEventListener("submit", event => {

            event.preventDefault();

            if (!this.active) return;

            const safeCaption = caption.value
                .replace(/[\[\]|]/g, "")
                .replace(/\s+/g, " ")
                .trim();

            const block = this.createVisualMedia(
                id,
                safeCaption,
                alignment.value,
                size.value
            );

            dialog.close();

            if (existing?.isConnected) {

                existing.querySelectorAll("img")
                    .forEach(img => WikiMedia.release(img));

                existing.replaceWith(block);

                this.markChanged();

            } else if (!existing) {

                this.insertHTML(
                    block.outerHTML + "<p><br></p>"
                );
            }

            this.refreshVisualMedia();
        });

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

this.surface.addEventListener("dblclick", event => {

    if (!this.active) return;

    const gallery = event.target.closest(".visual-gallery");

    if (gallery) {

        event.preventDefault();

        this.insertGallery(gallery);

        return;

    }

    const block = event.target.closest(".visual-media");

    if (!block || !this.active) return;

    event.preventDefault();

    this.openMediaSettings(

        block.dataset.wikiMedia,

        block.dataset.caption || "",

        block

    );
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
