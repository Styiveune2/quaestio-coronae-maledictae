
/* ==========================================
   NEXUS RETROVERSI
   Qvaestio Coronae Maledictae
   v0.3.0
   ========================================== */

const WikiBacklinks = {

    extractTargets(source) {

        const pattern = /\[\[([^\[\]]+)\]\]/g;

        return Array.from(
            String(source || "").matchAll(pattern),
            match => match[1].split("|")[0].trim()
        );
    },

    async find(article, articles) {

        return articles

            .filter(item => item.id !== article.id)

            .filter(item => {

                const markdown = item.content || "";

                const infobox = JSON.stringify(
                    item.infobox || {}
                );

                const targets = this.extractTargets(
                    markdown + "\n" + infobox
                );

                return targets.some(target => {

                    const linkedArticle =
                        WikiMarkdown.findArticle(
                            target,
                            articles
                        );

                    return linkedArticle?.id === article.id;
                });
            })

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
