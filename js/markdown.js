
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

                const [target, label] = match[1]
                    .split("|")
                    .map(value => value.trim());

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
