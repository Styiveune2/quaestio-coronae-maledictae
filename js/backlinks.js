
const WikiBacklinks = {

    extractTargets(source) {

        const pattern = /\[\[([^\[\]]+)\]\]/g;

        return Array.from(
            source.matchAll(pattern),
            match => match[1].split("|")[0].trim()
        );
    },

    async fetchText(path) {

        try {

            const response = await fetch(path);

            if (!response.ok) return "";

            return await response.text();

        } catch {
            return "";
        }
    },

    async find(article, articles) {

        const results = await Promise.all(

            articles
                .filter(item => item.id !== article.id)
                .map(async item => {

                    const [markdown, infobox] =
                        await Promise.all([

                            this.fetchText(item.path),

                            this.fetchText(
                                "data/infoboxes/" +
                                item.id + ".json"
                            )
                        ]);

                    const targets = this.extractTargets(
                        markdown + "\n" + infobox
                    );

                    const matches = targets.some(target => {

                        const linkedArticle =
                            WikiMarkdown.findArticle(
                                target,
                                articles
                            );

                        return linkedArticle?.id === article.id;
                    });

                    return matches ? item : null;
                })
        );

        return results
            .filter(Boolean)
            .sort((a, b) =>
                a.title.localeCompare(b.title, "fr")
            );
    },

    async render(article, articles) {

        const container = document.getElementById(
            "article-backlinks"
        );

        if (!container) return;

        container.hidden = true;
        container.replaceChildren();

        const results = await this.find(
            article,
            articles
        );

        const heading = document.createElement("h3");

        heading.textContent = "Pages liées";

        container.append(heading);

        const description = document.createElement("p");

        description.className = "muted";

        description.textContent = results.length
            ? results.length +
              " article(s) renvoient vers cette page."
            : "Aucun autre article ne renvoie encore vers cette page.";

        container.append(description);

        const list = document.createElement("ul");

        results.forEach(article => {

            const item = document.createElement("li");

            const link = document.createElement("a");

            link.href = "article.html?id=" +
                encodeURIComponent(article.id);

            link.textContent = article.title;

            item.append(link);
            list.append(item);
        });

        container.append(list);

        container.hidden = false;
    }
};
