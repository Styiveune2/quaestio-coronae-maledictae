
const WikiMarkdown = {

    normalize(value) {
        return String(value)
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .trim()
            .replace(/\s+/g, " ");
    },

    escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    },

    findArticle(title, articles) {
        const target = this.normalize(title);

        return articles.find(article => {
            const names = [
                article.title,
                article.id,
                ...(article.aliases || [])
            ];

            return names.some(
                name => this.normalize(name) === target
            );
        });
    },

    renderLinks(container, articles) {
        const walker = document.createTreeWalker(
            container,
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
            const fragment = document.createDocumentFragment();

            let lastIndex = 0;
            let match;

            while ((match = pattern.exec(source)) !== null) {

                fragment.append(
                    source.slice(lastIndex, match.index)
                );

                const [target, label, alignment, size] = match[1]
                    .split("|")
                    .map(value => value.trim());

/* ======================================
   PINACOTHECA
   Galeries d'illustrations
   ====================================== */

if (/^Gallery:/i.test(target)) {

    const values = match[1]
        .trim()
        .slice(8)
        .split("|")
        .map(value => value.trim());

    const validId =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    const gallery = document.createElement("span");

    gallery.className = "wiki-gallery";

    gallery.setAttribute("role", "group");

    gallery.setAttribute(
        "aria-label",
        "Galerie d'illustrations"
    );

    try {

        if (
            values.length < 4 ||
            values.length > 40 ||
            values.length % 2 !== 0
        ) {

            throw new Error("Galerie invalide.");

        }

        for (let i = 0; i < values.length; i += 2) {

            const id = values[i];

            const caption =
                decodeURIComponent(values[i + 1]);

            if (!validId.test(id)) {

                throw new Error("Média invalide.");

            }

            const item = document.createElement("span");

            item.className = "wiki-media gallery-item";

            item.dataset.wikiMedia = id;

            item.dataset.caption = caption;

            item.dataset.align = "center";

            item.dataset.size = "full";

            item.textContent =
                "Chargement de l'illustration...";

            gallery.appendChild(item);

        }

        fragment.append(gallery);

    } catch (error) {

        fragment.append("[Galerie invalide]");

        console.error("PINACOTHECA :", error);

    }

    lastIndex = pattern.lastIndex;

    continue;

}

/* Illustration provenant de Mediatheca */

if (/^Media:/i.test(target)) {

    const id = target.slice(6).trim();

    const validId =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (validId.test(id)) {

        const media = document.createElement("span");

        media.className = "wiki-media";

        media.dataset.wikiMedia = id;

        media.dataset.caption = label || "";

        media.dataset.align =
            ["left", "center", "right"].includes(alignment)
                 ? alignment
                 : "center";

        media.dataset.size =
            ["small", "medium", "large", "full"].includes(size)
                 ? size
                 : "medium";

        media.textContent =
            "Chargement de l'illustration...";

        fragment.append(media);

    } else {

        fragment.append("[Illustration invalide]");
    }

    lastIndex = pattern.lastIndex;

    continue;
}

                const article = this.findArticle(
                    target,
                    articles
                );

                const link = document.createElement("a");

                link.textContent = label || target;
                link.className = "wiki-link";

                if (article) {
                    link.href = "article.html?id=" +
                        encodeURIComponent(article.id);

                    link.title = article.title;
                } else {
                    link.href = "article.html?missing=" +
                        encodeURIComponent(target);

                    link.classList.add("missing-link");
                    link.title = target +
                        " — Article non créé";
                }

                fragment.append(link);

                lastIndex = pattern.lastIndex;
            }

            if (lastIndex > 0) {
                fragment.append(source.slice(lastIndex));
                node.replaceWith(fragment);
            }
        });
    },

    render(markdown, articles) {
        const container = document.createElement("div");

        container.innerHTML = DOMPurify.sanitize(
            marked.parse(markdown, {
                gfm: true
            })
        );

        this.renderLinks(container, articles);

        return container.innerHTML;
    }
};
